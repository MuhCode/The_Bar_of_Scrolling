import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OBS_SOURCE_HEIGHT,
  OBS_SOURCE_NAME,
  OBS_SOURCE_WIDTH,
  buildObsBrowserSourceSettings,
  upsertTickerSourceInObs,
} from '../electron/obsConnector.js';
import { ObsConnectModal } from '../src/editor/components/ObsConnectModal.jsx';

describe('electron/obsConnector & ObsConnectModal', () => {
  afterEach(() => {
    cleanup();
    delete window.desktopApi;
  });

  it('builds 1920x80 local_file Browser Source settings', () => {
    const settings = buildObsBrowserSourceSettings('C:\\AppData\\ticker.html');
    expect(settings).toEqual({
      is_local_file: true,
      local_file: 'C:\\AppData\\ticker.html',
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

    const res = await upsertTickerSourceInObs({
      port: 4455,
      tickerHtmlPath: 'C:\\AppData\\ticker.html',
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

    const res = await upsertTickerSourceInObs({
      port: 4455,
      tickerHtmlPath: 'C:\\AppData\\ticker.html',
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

    const res = await upsertTickerSourceInObs({
      tickerHtmlPath: 'C:\\AppData\\ticker.html',
      obsClient: mockObs,
    });

    expect(res.ok).toBe(false);
    expect(res.error).toContain('Make sure OBS Studio is open');
  });

  it('submits port/password through desktopApi.addToObs in ObsConnectModal', async () => {
    window.desktopApi = {
      addToObs: vi.fn().mockResolvedValue({
        ok: true,
        created: true,
        sceneName: 'Gaming',
        sourceName: OBS_SOURCE_NAME,
      }),
    };

    render(<ObsConnectModal onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('OBS WebSocket Port'), { target: { value: '4456' } });
    fireEvent.change(screen.getByLabelText('Server Password (if enabled)'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: /Add \/ Update Ticker in OBS/i }));

    await waitFor(() => {
      expect(window.desktopApi.addToObs).toHaveBeenCalledWith({ port: 4456, password: 'secret' });
      expect(screen.getByText(/Created "The Bar of Scrolling" \(1920x80\) in OBS scene "Gaming"/i)).not.toBeNull();
    });
  });
});
