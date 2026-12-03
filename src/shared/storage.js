import LZString from 'lz-string';
import {
  createDefaultAppState,
  createDefaultProfile,
  validateAppState,
  validateProfile,
} from './schema.js';

const { compressToEncodedURIComponent, decompressFromEncodedURIComponent } = LZString;

export const STORAGE_KEY_STATE = 'obs_ticker_app_state_v1';
export const STORAGE_KEY_LIVE = 'obs_ticker_live_profile_v1';
export const MAX_SAFE_URL_LENGTH = 8000;

const HASH_PREFIX = '#cfg=';
const RAW_HASH_PREFIX = 'cfg=';

function isObjectRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readStorageItem(key) {
  try {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(key);
  } catch (err) {
    console.warn(`[storage] Unable to read localStorage key "${key}":`, err);
    return null;
  }
}

function writeStorageItem(key, serialized) {
  try {
    if (typeof localStorage === 'undefined') {
      return false;
    }
    localStorage.setItem(key, serialized);
    return true;
  } catch (err) {
    console.warn(`[storage] Unable to write localStorage key "${key}":`, err);
    return false;
  }
}

function parseStoredJson(raw, contextLabel) {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`[storage] Invalid JSON in ${contextLabel}:`, err);
    return null;
  }
}

export function loadAppState() {
  const raw = readStorageItem(STORAGE_KEY_STATE);
  const parsed = parseStoredJson(raw, STORAGE_KEY_STATE);
  if (!isObjectRecord(parsed)) {
    return createDefaultAppState();
  }
  return validateAppState(parsed);
}

export function saveAppState(state) {
  const validated = validateAppState(state);
  return writeStorageItem(STORAGE_KEY_STATE, JSON.stringify(validated));
}

export function encodeProfileToHash(profile) {
  const validated = validateProfile(profile);
  const compressed = compressToEncodedURIComponent(JSON.stringify(validated));
  return `${HASH_PREFIX}${compressed}`;
}

export function decodeProfileFromHash(hash) {
  const target =
    typeof hash === 'string'
      ? hash.trim()
      : typeof window !== 'undefined'
        ? window.location.hash
        : '';

  let encoded = '';
  if (target.startsWith(HASH_PREFIX)) {
    encoded = target.slice(HASH_PREFIX.length);
  } else if (target.startsWith(RAW_HASH_PREFIX)) {
    encoded = target.slice(RAW_HASH_PREFIX.length);
  }

  if (!encoded) {
    return null;
  }

  const jsonStr = decompressFromEncodedURIComponent(encoded);
  const parsed = parseStoredJson(jsonStr, 'URL #cfg hash');
  if (!isObjectRecord(parsed)) {
    return null;
  }
  return validateProfile(parsed);
}

export function saveLiveProfile(profile) {
  const validated = validateProfile(profile);
  return writeStorageItem(STORAGE_KEY_LIVE, JSON.stringify(validated));
}

export function readStoredLiveProfile() {
  const rawLive = readStorageItem(STORAGE_KEY_LIVE);
  const parsedLive = parseStoredJson(rawLive, STORAGE_KEY_LIVE);
  return isObjectRecord(parsedLive) ? validateProfile(parsedLive) : null;
}

export function loadLiveProfile() {
  if (typeof window !== 'undefined') {
    const hashProfile = decodeProfileFromHash(window.location.hash);
    if (hashProfile) {
      return hashProfile;
    }

    if (isObjectRecord(window.OBS_TICKER_CONFIG)) {
      return validateProfile(window.OBS_TICKER_CONFIG);
    }
  }

  return readStoredLiveProfile() || createDefaultProfile('General');
}

export function generateConfigJsContent(profile) {
  const validated = validateProfile(profile);
  const prettyJson = JSON.stringify(validated, null, 2);
  return [
    '// Offline configuration for The_Bar_of_Scrolling (ticker.html)',
    '// Place this file next to ticker.html and refresh the OBS Browser Source cache.',
    `window.OBS_TICKER_CONFIG = ${prettyJson};`,
    '',
  ].join('\n');
}
