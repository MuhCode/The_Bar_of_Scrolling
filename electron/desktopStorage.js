import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDefaultAppState, validateAppState, validateProfile } from '../src/shared/schema.js';
import { generateConfigJsContent } from '../src/shared/storage.js';

export function resolveAppDataPaths(userDataDir) {
  return {
    dir: userDataDir,
    profilesPath: join(userDataDir, 'profiles.json'),
    scrollbarHtmlPath: join(userDataDir, 'scrollbar.html'),
    configJsPath: join(userDataDir, 'config.js'),
    obsSettingsPath: join(userDataDir, 'obs-settings.json'),
  };
}

function writeAtomic(targetPath, content) {
  const tmpPath = `${targetPath}.tmp`;
  writeFileSync(tmpPath, content, 'utf8');
  renameSync(tmpPath, targetPath);
}

export function writeProfilesFileAtomic(profilesPath, appState) {
  const validated = validateAppState(appState);
  writeAtomic(profilesPath, `${JSON.stringify(validated, null, 2)}\n`);
  return validated;
}

export function writeConfigJsAtomic(configJsPath, profile) {
  const validated = validateProfile(profile);
  writeAtomic(configJsPath, generateConfigJsContent(validated));
  return validated;
}

export function readProfilesFile(profilesPath) {
  if (!existsSync(profilesPath)) return null;
  try {
    const raw = JSON.parse(readFileSync(profilesPath, 'utf8'));
    return validateAppState(raw);
  } catch {
    return null;
  }
}

export function readLiveConfigFile(configJsPath) {
  if (!existsSync(configJsPath)) return null;
  try {
    const raw = readFileSync(configJsPath, 'utf8');
    const prefix = 'window.OBS_TICKER_CONFIG = ';
    const start = raw.indexOf(prefix);
    if (start === -1) return null;
    const jsonPart = raw.slice(start + prefix.length).trim().replace(/;\s*$/, '');
    return validateProfile(JSON.parse(jsonPart));
  } catch {
    return null;
  }
}

export function readObsSettings(obsSettingsPath) {
  if (!existsSync(obsSettingsPath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(obsSettingsPath, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      port: Number(parsed.port) || 4455,
      password: typeof parsed.password === 'string' ? parsed.password : '',
    };
  } catch {
    return null;
  }
}

export function writeObsSettingsAtomic(obsSettingsPath, settings) {
  const safe = {
    port: Number(settings?.port) || 4455,
    password: typeof settings?.password === 'string' ? settings.password : '',
  };
  writeAtomic(obsSettingsPath, `${JSON.stringify(safe, null, 2)}\n`);
  return safe;
}

export function ensureProvisioned(paths, bundledScrollbarHtmlPath) {
  mkdirSync(paths.dir, { recursive: true });

  if (bundledScrollbarHtmlPath && existsSync(bundledScrollbarHtmlPath)) {
    copyFileSync(bundledScrollbarHtmlPath, paths.scrollbarHtmlPath);
  }

  let appState = readProfilesFile(paths.profilesPath);
  if (!appState) {
    appState = createDefaultAppState();
    writeProfilesFileAtomic(paths.profilesPath, appState);
  }

  let liveProfile = readLiveConfigFile(paths.configJsPath);
  if (!liveProfile) {
    liveProfile = appState.profiles.find((p) => p.id === appState.activeProfileId) || appState.profiles[0];
    writeConfigJsAtomic(paths.configJsPath, liveProfile);
  }

  return { appState, liveProfile };
}
