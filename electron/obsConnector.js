import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import OBSWebSocket from 'obs-websocket-js';

export const DEFAULT_OBS_PORT = 4455;
export const OBS_SOURCE_NAME = 'The Bar of Scrolling';
export const OBS_SOURCE_WIDTH = 1920;
export const OBS_SOURCE_HEIGHT = 80;

export function detectObsWebSocketConfig(appDataRoot = process.env.APPDATA || '') {
  if (!appDataRoot) return { detected: false };
  const cfgPath = join(appDataRoot, 'obs-studio', 'plugin_config', 'obs-websocket', 'config.json');
  if (!existsSync(cfgPath)) return { detected: false };
  try {
    const raw = JSON.parse(readFileSync(cfgPath, 'utf8'));
    return {
      detected: true,
      enabled: Boolean(raw?.server_enabled),
      port: Number(raw?.server_port) || DEFAULT_OBS_PORT,
      authRequired: Boolean(raw?.auth_required),
      password: typeof raw?.server_password === 'string' ? raw.server_password : '',
    };
  } catch {
    return { detected: false };
  }
}

export function buildObsBrowserSourceSettings(scrollbarHtmlPath) {
  return {
    is_local_file: true,
    local_file: scrollbarHtmlPath,
    width: OBS_SOURCE_WIDTH,
    height: OBS_SOURCE_HEIGHT,
    shutdown: false,
    restart_when_active: false,
  };
}

function formatObsError(err) {
  const msg = String(err?.message || err || 'Unknown OBS error');
  if (msg.includes('ECONNREFUSED') || msg.includes('Failed to connect')) {
    return 'Could not connect to OBS. Make sure OBS Studio is open and Tools -> WebSocket Server Settings is enabled.';
  }
  if (msg.toLowerCase().includes('authentication')) {
    return 'OBS WebSocket password was rejected. Check your Server Password in OBS WebSocket Server Settings.';
  }
  return msg;
}

async function ensureSourceInScene(obs, sceneName, sourceName, inputSettings) {
  try {
    await obs.call('GetInputSettings', { inputName: sourceName });
    await obs.call('SetInputSettings', {
      inputName: sourceName,
      inputSettings,
      overlay: true,
    });
    try {
      await obs.call('GetSceneItemId', { sceneName, sourceName });
    } catch {
      await obs.call('CreateSceneItem', { sceneName, sourceName, sceneItemEnabled: true });
    }
    return false;
  } catch {
    await obs.call('CreateInput', {
      sceneName,
      inputName: sourceName,
      inputKind: 'browser_source',
      inputSettings,
      sceneItemEnabled: true,
    });
    return true;
  }
}

export async function upsertScrollBarSourceInObs({
  port = DEFAULT_OBS_PORT,
  password = '',
  scrollbarHtmlPath,
  obsClient = null,
}) {
  if (!scrollbarHtmlPath) {
    return { ok: false, error: 'Missing local scrollbar.html path.' };
  }

  const obs = obsClient || new OBSWebSocket();
  const safePort = Number(port) || DEFAULT_OBS_PORT;
  const url = `ws://127.0.0.1:${safePort}`;

  try {
    await obs.connect(url, password || undefined);
    const { currentProgramSceneName } = await obs.call('GetCurrentProgramScene');
    const settings = buildObsBrowserSourceSettings(scrollbarHtmlPath);
    const created = await ensureSourceInScene(
      obs,
      currentProgramSceneName,
      OBS_SOURCE_NAME,
      settings,
    );
    return {
      ok: true,
      created,
      sceneName: currentProgramSceneName,
      sourceName: OBS_SOURCE_NAME,
    };
  } catch (err) {
    return { ok: false, error: formatObsError(err) };
  } finally {
    try {
      await obs.disconnect();
    } catch {
      // Ignore disconnect errors if connection never opened
    }
  }
}
