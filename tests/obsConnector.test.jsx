import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OBS_SOURCE_HEIGHT,
  OBS_SOURCE_NAME,
  OBS_SOURCE_WIDTH,
  buildObsBrowserSourceSettings,
  detectObsWebSocketConfig,
  upsertScrollBarSourceInObs,
} from '../electron/obsConnector.js';
import { ObsConnectModal } from '../src/editor/components/ObsConnectModal.jsx';

describe('electron/obsConnector & ObsConnectModal', () => {
  const tempDirs = [];

  afterEach(() => {
    cleanup();
    delete window.desktopApi;
    while (tempDirs.length > 0) {
      rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  it('detects OBS WebSocket config from APPDATA obs-studio folder', () => {
    const root = mkdtempSync(join(tmpdir(), 'obs-cfg-'));
    tempDirs.push(root);
    const wsDir = join(root, 'obs-studio', 'plugin_config', 'obs-websocket');
    mkdirSync(wsDir, { recursive: true });
    writeFileSync(
      join(wsDir, 'config.json'),
      JSON.stringify({ server_enabled: true, server_port: 4457, auth_required: true, server_password: 'abc' }),
      'utf8',
    );

    expect(detectObsWebSocketConfig(root)).toEqual({
      detected: true,
      enabled: true,
      port: 4457,
      authRequired: true,
      password: 'abc',
    });
  });

  it('builds 1920x80 local_file Browser Source settings', () => {
    const settings = buildObsBrowserSourceSettings('C:\\AppData\\scrollbar.html');
    expect(settings).toEqual({
      is_local_file: true,
      local_file: 'C:\\AppData\\scrollbar.html',
      width: OBS_SOURCE_WIDTH,
      height: OBS_SOURCE_HEIGHT,
      shutdown: false,
      restart_when_active: false,
    });
  });

  it('creates a new browser_source in OBS when none exists', async () => {
    const calls = [];
    const mockObs = {
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn().mockResolvedValue(undefined),
      call: vi.fn(async (method, params) => {
        calls.push({ method, params });
        if (method === 'GetCurrentProgramScene') return { currentProgramSceneName: 'Main Scene' };
        if (method === 'GetInputSettings') throw new Error('Input not found');
        return {};
      }),
    };

    const res = await upsertScrollBarSourceInObs({
      port: 4455,
      scrollbarHtmlPath: 'C:\\AppData\\scrollbar.html',
      obsClient: mockObs,
    });

    expect(res).toEqual({
      ok: true,
      created: true,
      sceneName: 'Main Scene',
      sourceName: OBS_SOURCE_NAME,
    });
    expect(calls.some((c) => c.method === 'CreateInput' && c.params.inputKind === 'browser_source')).toBe(true);
    expect(mockObs.disconnect).toHaveBeenCalledTimes(1);
  });

  it('updates an existing browser_source and adds scene item if missing from current scene', async () => {
    const calls = [];
    const mockObs = {
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn().mockResolvedValue(undefined),
      call: vi.fn(async (method, params) => {
        calls.push({ method, params });
        if (method === 'GetCurrentProgramScene') return { currentProgramSceneName: 'BRB Scene' };
        if (method === 'GetInputSettings') return { inputSettings: {} };
        if (method === 'GetSceneItemId') throw new Error('Not in scene');
        return {};
      }),
    };

    const res = await upsertScrollBarSourceInObs({
      port: 4455,
      scrollbarHtmlPath: 'C:\\AppData\\scrollbar.html',
      obsClient: mockObs,
    });

    expect(res).toEqual({
      ok: true,
      created: false,
      sceneName: 'BRB Scene',
      sourceName: OBS_SOURCE_NAME,
    });
    expect(calls.some((c) => c.method === 'SetInputSettings')).toBe(true);
    expect(calls.some((c) => c.method === 'CreateSceneItem' && c.params.sceneName === 'BRB Scene')).toBe(true);
  });

  it('returns friendly error when OBS is unreachable', async () => {
    const mockObs = {
      connect: vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:4455')),
      disconnect: vi.fn().mockResolvedValue(undefined),
    };

    const res = await upsertScrollBarSourceInObs({
      scrollbarHtmlPath: 'C:\\AppData\\scrollbar.html',
      obsClient: mockObs,
    });

    expect(res.ok).toBe(false);
    expect(res.error).toContain('Make sure OBS Studio is open');
  });

  it('auto-populates from getObsConfig and submits through desktopApi.addToObs', async () => {
    window.desktopApi = {
      getObsConfig: vi.fn().mockResolvedValue({ port: 4459, password: 'auto', detected: true, obsEnabled: true }),
      addToObs: vi.fn().mockResolvedValue({
        ok: true,
        created: true,
        sceneName: 'Gaming',
        sourceName: OBS_SOURCE_NAME,
      }),
    };

    render(<ObsConnectModal onClose={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByLabelText('OBS WebSocket Port').value).toBe('4459');
      expect(screen.getByText(/Auto-detected your OBS WebSocket settings/i)).not.toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: /Add \/ Update Scroll Bar in OBS/i }));

    await waitFor(() => {
      expect(window.desktopApi.addToObs).toHaveBeenCalledWith({ port: 4459, password: 'auto' });
      expect(screen.getByText(/Created "The Bar of Scrolling" \(1920x80\) in OBS scene "Gaming"/i)).not.toBeNull();
    });
  });
});
