import '../shared/fonts.css';
import './ticker.css';
import { validateProfile } from '../shared/schema.js';
import {
  STORAGE_KEY_LIVE,
  decodeProfileFromHash,
  loadLiveProfile,
} from '../shared/storage.js';
import { TickerEngine } from './TickerEngine.js';

export const SYNC_CHANNEL_NAME = 'obs-ticker-sync';
export const CONFIG_POLL_INTERVAL_MS = 1500;

export function startConfigPolling(engine, doc = document, win = window, intervalMs = CONFIG_POLL_INTERVAL_MS) {
  if (!doc?.head || !win) return null;
  let lastSeenUpdatedAt = Number(win.OBS_TICKER_CONFIG?.updatedAt) || 0;

  const timer = win.setInterval(() => {
    if (decodeProfileFromHash(win.location.hash)) return;
    const script = doc.createElement('script');
    script.src = `./config.js?t=${Date.now()}`;
    script.onload = () => {
      script.remove();
      const cfg = win.OBS_TICKER_CONFIG;
      if (!cfg || typeof cfg !== 'object') return;
      const nextUpdatedAt = Number(cfg.updatedAt) || 0;
      if (nextUpdatedAt > lastSeenUpdatedAt) {
        lastSeenUpdatedAt = nextUpdatedAt;
        engine.updateProfile(validateProfile(cfg));
      }
    };
    script.onerror = () => script.remove();
    doc.head.appendChild(script);
  }, intervalMs);

  return () => win.clearInterval(timer);
}

function isIframePreviewMode() {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('preview') === '1';
}

function connectBroadcastSync(engine) {
  if (typeof BroadcastChannel === 'undefined') {
    return null;
  }

  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.addEventListener('message', (event) => {
      if (decodeProfileFromHash(window.location.hash)) return;
      if (event.data?.type === 'PUSH_PROFILE' && event.data.payload) {
        engine.updateProfile(validateProfile(event.data.payload));
      }
    });

    const hasStaticOverride =
      Boolean(decodeProfileFromHash(window.location.hash)) ||
      Boolean(window.OBS_TICKER_CONFIG && typeof window.OBS_TICKER_CONFIG === 'object');
    if (!hasStaticOverride) {
      channel.postMessage({ type: 'REQUEST_ACTIVE_PROFILE' });
    }
    return channel;
  } catch (err) {
    console.warn('[ticker] BroadcastChannel unavailable in this context:', err);
    return null;
  }
}

function handleStorageSync(event, engine) {
  if (decodeProfileFromHash(window.location.hash)) {
    return;
  }
  if (event.key !== STORAGE_KEY_LIVE || !event.newValue) {
    return;
  }
  try {
    const parsed = JSON.parse(event.newValue);
    engine.updateProfile(validateProfile(parsed));
  } catch (err) {
    console.warn('[ticker] Ignored malformed storage sync payload:', err);
  }
}

function attachWindowSyncListeners(engine, previewOnly) {
  window.addEventListener('message', (event) => {
    if (event.data?.type === 'PREVIEW_PROFILE' && event.data.payload) {
      engine.updateProfile(validateProfile(event.data.payload), { immediate: true });
    }
  });

  if (previewOnly) {
    return;
  }

  window.addEventListener('storage', (event) => {
    handleStorageSync(event, engine);
  });

  window.addEventListener('hashchange', () => {
    const nextProfile =
      decodeProfileFromHash(window.location.hash) || loadLiveProfile();
    engine.updateProfile(nextProfile);
  });
}

export function bootTicker(doc = document) {
  const viewportEl = doc.getElementById('ticker-viewport');
  const trackEl = doc.getElementById('ticker-track');
  if (!viewportEl || !trackEl) {
    console.error('[ticker] Missing #ticker-viewport or #ticker-track element.');
    return null;
  }

  const previewOnly = isIframePreviewMode();
  const engine = new TickerEngine({
    viewportEl,
    trackEl,
    profile: loadLiveProfile(),
  });

  if (!previewOnly) {
    connectBroadcastSync(engine);
    startConfigPolling(engine, doc, doc.defaultView || window);
  }
  attachWindowSyncListeners(engine, previewOnly);
  engine.start();
  return engine;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => bootTicker(), {
      once: true,
    });
  } else {
    bootTicker();
  }
}
