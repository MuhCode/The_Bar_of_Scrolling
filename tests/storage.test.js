import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultProfile } from '../src/shared/schema.js';
import {
  STORAGE_KEY_LIVE,
  STORAGE_KEY_STATE,
  decodeProfileFromHash,
  encodeProfileToHash,
  generateConfigJsContent,
  loadAppState,
  loadLiveProfile,
  saveAppState,
  saveLiveProfile,
} from '../src/shared/storage.js';

describe('storage module', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
    delete window.OBS_TICKER_CONFIG;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('saves and loads validated AppState from localStorage', () => {
    const profile = createDefaultProfile('BRB Scene');
    const saved = saveAppState({
      version: 1,
      activeProfileId: profile.id,
      profiles: [profile],
    });
    expect(saved).toBe(true);

    const loaded = loadAppState();
    expect(loaded.activeProfileId).toBe(profile.id);
    expect(loaded.profiles[0].name).toBe('BRB Scene');
  });

  it('falls back to default AppState when localStorage contains corrupt JSON or throws', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem(STORAGE_KEY_STATE, '{broken-json');

    const recovered = loadAppState();
    expect(recovered.profiles).toHaveLength(1);
    expect(warnSpy).toHaveBeenCalled();

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const blockedFallback = loadAppState();
    expect(blockedFallback.profiles).toHaveLength(1);
  });

  it('round-trips profile encoding and decoding through #cfg= LZ hash', () => {
    const profile = createDefaultProfile('Raid Alert');
    profile.speedPxPerSec = 145;
    const hash = encodeProfileToHash(profile);

    expect(hash.startsWith('#cfg=')).toBe(true);
    const decoded = decodeProfileFromHash(hash);
    expect(decoded.name).toBe('Raid Alert');
    expect(decoded.speedPxPerSec).toBe(145);

    expect(decodeProfileFromHash('')).toBeNull();
    expect(decodeProfileFromHash('#cfg=!!!corrupt!!!')).toBeNull();
  });

  it('resolves loadLiveProfile in strict 4-tier priority order', () => {
    const defaultResolved = loadLiveProfile();
    expect(defaultResolved.name).toBe('General');

    const storedProfile = createDefaultProfile('From LocalStorage');
    saveLiveProfile(storedProfile);
    expect(loadLiveProfile().name).toBe('From LocalStorage');

    window.OBS_TICKER_CONFIG = createDefaultProfile('From ConfigJS');
    expect(loadLiveProfile().name).toBe('From ConfigJS');

    const hashProfile = createDefaultProfile('From URL Hash');
    window.location.hash = encodeProfileToHash(hashProfile);
    expect(loadLiveProfile().name).toBe('From URL Hash');
  });

  it('generates valid human-commented window.OBS_TICKER_CONFIG script content', () => {
    const profile = createDefaultProfile('Offline Stream');
    const jsContent = generateConfigJsContent(profile);

    expect(jsContent).toContain('window.OBS_TICKER_CONFIG = {');
    expect(jsContent).toContain('"name": "Offline Stream"');
    expect(localStorage.getItem(STORAGE_KEY_LIVE)).toBeNull();
  });
});
