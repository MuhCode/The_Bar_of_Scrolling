import { afterEach, describe, expect, it, vi } from 'vitest';
import { startConfigPolling } from '../src/ticker/main.js';
import { createDefaultProfile } from '../src/shared/schema.js';

describe('Zero-server config.js polling', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete window.OBS_TICKER_CONFIG;
  });

  it('polls config.js via script tag and triggers updateProfile only when updatedAt advances', () => {
    vi.useFakeTimers();
    const initial = { ...createDefaultProfile('Initial'), updatedAt: 100 };
    window.OBS_TICKER_CONFIG = initial;

    const engine = { updateProfile: vi.fn() };
    const stop = startConfigPolling(engine, document, window, 1500);

    // Tick 1: updatedAt unchanged -> no updateProfile call
    vi.advanceTimersByTime(1500);
    let script = document.head.querySelector('script[src^="./config.js?t="]');
    expect(script).not.toBeNull();
    script.onload();
    expect(engine.updateProfile).not.toHaveBeenCalled();
    expect(document.head.querySelector('script[src^="./config.js?t="]')).toBeNull();

    // Tick 2: updatedAt increased -> updateProfile called once
    vi.advanceTimersByTime(1500);
    script = document.head.querySelector('script[src^="./config.js?t="]');
    window.OBS_TICKER_CONFIG = { ...createDefaultProfile('Updated Live'), updatedAt: 250 };
    script.onload();
    expect(engine.updateProfile).toHaveBeenCalledTimes(1);
    expect(engine.updateProfile.mock.calls[0][0].name).toBe('Updated Live');

    stop();
  });
});
