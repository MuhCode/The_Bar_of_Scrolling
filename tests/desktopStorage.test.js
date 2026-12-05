import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ensureProvisioned,
  readLiveConfigFile,
  readObsSettings,
  readProfilesFile,
  resolveAppDataPaths,
  writeConfigJsAtomic,
  writeObsSettingsAtomic,
  writeProfilesFileAtomic,
} from '../electron/desktopStorage.js';
import { createDefaultAppState, createDefaultProfile } from '../src/shared/schema.js';

describe('electron/desktopStorage', () => {
  const tempDirs = [];

  function makeTempDir() {
    const dir = mkdtempSync(join(tmpdir(), 'tbos-test-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  it('provisions scrollbar.html, profiles.json, and config.js into userData dir', () => {
    const dir = makeTempDir();
    const bundledScrollbar = join(dir, 'bundled-scrollbar.html');
    writeFileSync(bundledScrollbar, '<html><body>scrollbar</body></html>', 'utf8');

    const appDataDir = join(dir, 'AppData');
    const paths = resolveAppDataPaths(appDataDir);
    const { appState, liveProfile } = ensureProvisioned(paths, bundledScrollbar);

    expect(readFileSync(paths.scrollbarHtmlPath, 'utf8')).toContain('scrollbar');
    expect(appState.profiles.length).toBeGreaterThanOrEqual(1);
    expect(liveProfile.id).toBe(appState.activeProfileId);
    expect(readProfilesFile(paths.profilesPath)?.activeProfileId).toBe(appState.activeProfileId);
    expect(readLiveConfigFile(paths.configJsPath)?.id).toBe(liveProfile.id);
  });

  it('writes profiles.json, config.js, and obs-settings.json atomically and reads them back', () => {
    const dir = makeTempDir();
    const paths = resolveAppDataPaths(dir);

    const state = createDefaultAppState();
    state.profiles[0].name = 'Stream Night';
    writeProfilesFileAtomic(paths.profilesPath, state);
    expect(readProfilesFile(paths.profilesPath).profiles[0].name).toBe('Stream Night');

    const live = createDefaultProfile('Live Set');
    live.updatedAt = 999999;
    writeConfigJsAtomic(paths.configJsPath, live);
    const readBack = readLiveConfigFile(paths.configJsPath);
    expect(readBack.name).toBe('Live Set');
    expect(readBack.updatedAt).toBe(999999);

    writeObsSettingsAtomic(paths.obsSettingsPath, { port: 4458, password: 'pw' });
    expect(readObsSettings(paths.obsSettingsPath)).toEqual({ port: 4458, password: 'pw' });
  });
});
