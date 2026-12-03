import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ExportModal,
  parseImportedJsonPayload,
  resolveEditorDockUrl,
  sanitizeProfileFilename,
} from '../src/editor/components/ExportModal.jsx';
import { generateObsLuaScript } from '../src/shared/obsLuaTemplate.js';
import { createDefaultMessage, createDefaultProfile } from '../src/shared/schema.js';
import { MAX_SAFE_URL_LENGTH, decodeProfileFromHash } from '../src/shared/storage.js';

function buildFixtureState() {
  const mainProfile = {
    ...createDefaultProfile('Main Stream'),
    id: 'prof_main',
  };
  const raidProfile = {
    ...createDefaultProfile('Raid Alert! / 2026'),
    id: 'prof_raid',
  };
  return {
    version: 1,
    activeProfileId: mainProfile.id,
    profiles: [mainProfile, raidProfile],
  };
}

function buildOversizedProfile() {
  const base = createDefaultProfile('Huge Profile');
  const messages = [];
  for (let i = 0; i < 260; i += 1) {
    const entropy = `${i.toString(36)}_${Math.sin(i + 1).toString(36).slice(2)}_${(i * 7919).toString(36)}`;
    messages.push(
      createDefaultMessage(
        `Segment ${i} ${entropy} announcement with distinct payload ${i * 31337} and **bold** tags`,
      ),
    );
  }
  return { ...base, messages };
}

describe('ExportModal & Import Discrimination', () => {
  let originalCreateObjectURL;
  let originalRevokeObjectURL;
  let originalAnchorClick;
  let originalClipboard;
  let capturedDownloads;

  beforeEach(() => {
    capturedDownloads = [];
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    originalAnchorClick = HTMLAnchorElement.prototype.click;
    originalClipboard = navigator.clipboard;

    URL.createObjectURL = vi.fn((blob) => {
      capturedDownloads.push({ blob, url: `blob:mock-${capturedDownloads.length + 1}` });
      return `blob:mock-${capturedDownloads.length}`;
    });
    URL.revokeObjectURL = vi.fn();

    HTMLAnchorElement.prototype.click = vi.fn(function onAnchorClick() {
      const latest = capturedDownloads[capturedDownloads.length - 1];
      if (latest) {
        latest.download = this.download;
        latest.href = this.href;
      }
    });

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    cleanup();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    HTMLAnchorElement.prototype.click = originalAnchorClick;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: originalClipboard,
    });
    vi.restoreAllMocks();
  });

  it('generates Live-Synced and Portable #cfg= Snapshot URLs and copies them cleanly', async () => {
    const appState = buildFixtureState();
    const draftProfile = appState.profiles[0];

    render(
      <ExportModal
        appState={appState}
        draftProfile={draftProfile}
        onImportState={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const expectedDock = resolveEditorDockUrl();
    const expectedBase = new URL('./ticker.html', window.location.href).href;
    expect(screen.getByTitle(expectedDock)).not.toBeNull();
    expect(screen.getByTitle(expectedBase)).not.toBeNull();

    const snapshotEl = document.querySelectorAll('.modal-url-text')[2];
    const snapshotUrl = snapshotEl.textContent;
    expect(snapshotUrl.startsWith(`${expectedBase}#cfg=`)).toBe(true);

    const decoded = decodeProfileFromHash(snapshotUrl.slice(expectedBase.length));
    expect(decoded.name).toBe('Main Stream');
    expect(screen.getByText(`${snapshotUrl.length} / ${MAX_SAFE_URL_LENGTH} chars`)).not.toBeNull();
    expect(document.querySelector('.modal-status.is-warn')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Copy Optional — Portable Snapshot URL' }));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(snapshotUrl);
      expect(screen.getByText('Copied')).not.toBeNull();
    });
  });

  it('renders a warning banner when Portable Snapshot URL exceeds MAX_SAFE_URL_LENGTH (8000 chars)', () => {
    const oversized = buildOversizedProfile();
    const appState = {
      version: 1,
      activeProfileId: oversized.id,
      profiles: [oversized],
    };

    render(
      <ExportModal
        appState={appState}
        draftProfile={oversized}
        onImportState={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const warnBanner = document.querySelector('.modal-status.is-warn');
    expect(warnBanner).not.toBeNull();
    expect(warnBanner.textContent).toContain('8000');
  });

  it('discriminates AppState, single Profile merges, and invalid JSON payloads in parseImportedJsonPayload', () => {
    const currentState = buildFixtureState();

    // (a) Full AppState JSON
    const backupPayload = JSON.stringify({
      version: 1,
      activeProfileId: 'prof_backup',
      profiles: [{ ...createDefaultProfile('Backup Set'), id: 'prof_backup' }],
    });
    const fullRes = parseImportedJsonPayload(backupPayload, currentState);
    expect(fullRes.ok).toBe(true);
    expect(fullRes.nextState.profiles).toHaveLength(1);
    expect(fullRes.nextState.profiles[0].name).toBe('Backup Set');

    // (b) Single Profile JSON merges into existing appState without wiping existing profiles
    const singleProfilePayload = JSON.stringify({
      id: 'prof_imported',
      name: 'Guest Co-Stream',
      messages: [createDefaultMessage('Welcome guest!')],
    });
    const singleRes = parseImportedJsonPayload(singleProfilePayload, currentState);
    expect(singleRes.ok).toBe(true);
    expect(singleRes.nextState.profiles).toHaveLength(3);
    expect(singleRes.nextState.profiles.map((p) => p.id)).toEqual([
      'prof_main',
      'prof_raid',
      'prof_imported',
    ]);
    expect(singleRes.nextState.activeProfileId).toBe('prof_imported');

    // (c) Rejects empty object {}, non-objects, and malformed JSON
    expect(parseImportedJsonPayload('{}', currentState)).toEqual({
      ok: false,
      error: 'Unrecognized JSON format. Expected an OBS Ticker profile or backup file.',
    });
    expect(parseImportedJsonPayload('{"unrelated": 123}', currentState).ok).toBe(false);
    expect(parseImportedJsonPayload('[]', currentState)).toEqual({
      ok: false,
      error: 'Invalid JSON file.',
    });
    expect(parseImportedJsonPayload('{bad json', currentState)).toEqual({
      ok: false,
      error: 'Invalid JSON file.',
    });
  });

  it('imports valid AppState/Profile JSON via file input and rejects {} without calling onImportState', async () => {
    const appState = buildFixtureState();
    const onImportState = vi.fn();

    render(
      <ExportModal
        appState={appState}
        draftProfile={appState.profiles[0]}
        onImportState={onImportState}
        onClose={vi.fn()}
      />,
    );

    const fileInput = screen.getByLabelText('Import JSON File');

    // Reject {}
    const badFile = new File(['{}'], 'empty.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    await waitFor(() => {
      const errBanner = document.querySelector('.modal-status.is-err');
      expect(errBanner).not.toBeNull();
      expect(errBanner.textContent).toContain('Unrecognized JSON format');
    });
    expect(onImportState).not.toHaveBeenCalled();

    // Accept single profile merge
    const singleProfileFile = new File(
      [
        JSON.stringify({
          id: 'prof_subathon',
          name: 'Subathon',
          messages: [createDefaultMessage('Timer active!')],
        }),
      ],
      'subathon.json',
      { type: 'application/json' },
    );
    fireEvent.change(fileInput, { target: { files: [singleProfileFile] } });
    await waitFor(() => {
      expect(onImportState).toHaveBeenCalledTimes(1);
      const okBanner = document.querySelector('.modal-status.is-ok');
      expect(okBanner).not.toBeNull();
      expect(okBanner.textContent).toContain('Subathon');
    });
    const merged = onImportState.mock.calls[0][0];
    expect(merged.profiles).toHaveLength(3);
    expect(merged.profiles.map((p) => p.id)).toContain('prof_raid');
    expect(merged.activeProfileId).toBe('prof_subathon');

    // Accept full AppState JSON
    const fullStateFile = new File(
      [
        JSON.stringify({
          version: 1,
          activeProfileId: 'prof_only',
          profiles: [{ ...createDefaultProfile('Only'), id: 'prof_only' }],
        }),
      ],
      'backup.json',
      { type: 'application/json' },
    );
    fireEvent.change(fileInput, { target: { files: [fullStateFile] } });
    await waitFor(() => {
      expect(onImportState).toHaveBeenCalledTimes(2);
    });
    expect(onImportState.mock.calls[1][0].profiles).toHaveLength(1);
    expect(onImportState.mock.calls[1][0].profiles[0].id).toBe('prof_only');
  });

  it('downloads config.js, all profiles JSON, and sanitized profile slug JSON while revoking object URLs', async () => {
    expect(sanitizeProfileFilename('My Stream: Main / 2026!')).toBe('my-stream-main-2026');
    expect(sanitizeProfileFilename('!!!///')).toBe('profile');

    const appState = buildFixtureState();
    const specialProfile = appState.profiles[1]; // 'Raid Alert! / 2026'

    render(
      <ExportModal
        appState={appState}
        draftProfile={specialProfile}
        onImportState={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Export All Profiles (.json)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export Active Profile (.json)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download config.js' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download OBS Auto-Setup (.lua)' }));

    expect(capturedDownloads).toHaveLength(4);
    expect(capturedDownloads[0].download).toBe('obs-ticker-profiles.json');
    expect(capturedDownloads[1].download).toBe('raid-alert-2026.json');
    expect(capturedDownloads[2].download).toBe('config.js');
    expect(capturedDownloads[3].download).toBe('obs-ticker-setup.lua');
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(4);

    const configText = await capturedDownloads[2].blob.text();
    expect(configText).toContain('window.OBS_TICKER_CONFIG =');
    expect(configText).toContain('Raid Alert! / 2026');

    const luaText = await capturedDownloads[3].blob.text();
    expect(luaText).toContain('obs = obslua');
    expect(luaText).toContain('1920');
    expect(generateObsLuaScript('')).toContain('script_path() .. "ticker.html"');
  });

  it('closes on Escape key and backdrop scrim click without closing when clicking inside modal card', () => {
    const appState = buildFixtureState();
    const onClose = vi.fn();

    render(
      <ExportModal
        appState={appState}
        draftProfile={appState.profiles[0]}
        onImportState={vi.fn()}
        onClose={onClose}
      />,
    );

    fireEvent.click(document.querySelector('.modal-card'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.modal-scrim'));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
