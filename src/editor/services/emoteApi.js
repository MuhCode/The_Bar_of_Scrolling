const DEFAULT_TIMEOUT_MS = 8000;
const IVR_USER_ENDPOINT = 'https://api.ivr.fi/v2/twitch/user';
const SEVENTV_GLOBAL_ENDPOINT = 'https://7tv.io/v3/emote-sets/global';
const SEVENTV_CHANNEL_BASE = 'https://7tv.io/v3/users/twitch/';
const BTTV_GLOBAL_ENDPOINT = 'https://api.betterttv.net/3/cached/emotes/global';
const BTTV_CHANNEL_BASE = 'https://api.betterttv.net/3/cached/users/twitch/';

const channelEmoteCache = new Map();
let globalEmoteCache = null;

/**
 * Fetches JSON from a URL with an AbortController timeout whose timer is always cleared.
 */
export async function fetchJsonWithTimeout(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      const err = new Error(`HTTP ${response.status || 'error'} from ${url}`);
      err.status = response.status;
      throw err;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function normalize7TVEmote(emote) {
  const assetId = emote.data?.id || emote.id;
  return {
    id: String(emote.id),
    name: emote.name,
    url: `https://cdn.7tv.app/emote/${assetId}/2x.webp`,
    provider: '7tv',
  };
}

function normalizeBTTVEmote(emote) {
  return {
    id: String(emote.id),
    name: emote.code ?? emote.name,
    url: `https://cdn.betterttv.net/emote/${emote.id}/2x`,
    provider: 'bttv',
  };
}

function dedupeByProviderAndId(emotes) {
  const seen = new Set();
  const unique = [];
  for (const emote of emotes) {
    if (!emote || !emote.id || !emote.name) continue;
    const key = `${emote.provider}:${emote.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(emote);
  }
  return unique;
}

function collectProviderResults(settled, labels) {
  const merged = [];
  const errors = [];
  settled.forEach((result, idx) => {
    if (result.status === 'fulfilled') {
      merged.push(...result.value);
    } else {
      const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
      errors.push(`${labels[idx]}: ${reason}`);
    }
  });
  return { emotes: dedupeByProviderAndId(merged), errors };
}

/**
 * Resolves a Twitch login name to `{ id, displayName }` via api.ivr.fi.
 */
export async function resolveTwitchUserId(username) {
  const clean = typeof username === 'string' ? username.trim() : '';
  if (!clean) {
    throw new Error('Twitch username is required.');
  }
  const data = await fetchJsonWithTimeout(`${IVR_USER_ENDPOINT}?login=${encodeURIComponent(clean)}`);
  const user = Array.isArray(data) ? data[0] : data;
  if (!user || !user.id) {
    throw new Error(`Twitch user "${clean}" was not found.`);
  }
  return {
    id: String(user.id),
    displayName: user.displayName || user.login || clean,
  };
}

/**
 * Fetches 7TV global emotes.
 */
export async function fetch7TVGlobalEmotes() {
  const data = await fetchJsonWithTimeout(SEVENTV_GLOBAL_ENDPOINT);
  return (data?.emotes ?? []).filter((e) => e && e.id && e.name).map(normalize7TVEmote);
}

/**
 * Fetches 7TV channel emotes for a numeric Twitch user ID; returns [] on 404 or null set.
 */
export async function fetch7TVChannelEmotes(twitchId) {
  try {
    const data = await fetchJsonWithTimeout(`${SEVENTV_CHANNEL_BASE}${encodeURIComponent(twitchId)}`);
    const emotes = data?.emote_set?.emotes;
    if (!Array.isArray(emotes)) return [];
    return emotes.filter((e) => e && e.id && e.name).map(normalize7TVEmote);
  } catch (err) {
    if (err?.status === 404) return [];
    throw err;
  }
}

/**
 * Fetches BTTV global emotes.
 */
export async function fetchBTTVGlobalEmotes() {
  const data = await fetchJsonWithTimeout(BTTV_GLOBAL_ENDPOINT);
  const list = Array.isArray(data) ? data : [];
  return list.filter((e) => e && e.id && (e.code ?? e.name)).map(normalizeBTTVEmote);
}

/**
 * Fetches BTTV channel and shared emotes for a Twitch user ID; returns [] on 404.
 */
export async function fetchBTTVChannelEmotes(twitchId) {
  try {
    const data = await fetchJsonWithTimeout(`${BTTV_CHANNEL_BASE}${encodeURIComponent(twitchId)}`);
    const combined = [...(data?.channelEmotes ?? []), ...(data?.sharedEmotes ?? [])];
    return combined.filter((e) => e && e.id && (e.code ?? e.name)).map(normalizeBTTVEmote);
  } catch (err) {
    if (err?.status === 404) return [];
    throw err;
  }
}

/**
 * Fetches and caches global 7TV and BTTV emotes in parallel.
 */
export async function fetchGlobalEmotes() {
  if (globalEmoteCache) {
    return globalEmoteCache;
  }
  const settled = await Promise.allSettled([fetch7TVGlobalEmotes(), fetchBTTVGlobalEmotes()]);
  const result = collectProviderResults(settled, ['7TV', 'BTTV']);
  if (result.emotes.length > 0) {
    globalEmoteCache = result;
  }
  return result;
}

/**
 * Fetches and caches 7TV and BTTV emotes for a Twitch channel when at least one provider succeeds.
 */
export async function fetchAllChannelEmotes(username) {
  const key = typeof username === 'string' ? username.trim().toLowerCase() : '';
  if (!key) {
    throw new Error('Twitch username is required.');
  }
  if (channelEmoteCache.has(key)) {
    return channelEmoteCache.get(key);
  }

  const user = await resolveTwitchUserId(username);
  const settled = await Promise.allSettled([
    fetch7TVChannelEmotes(user.id),
    fetchBTTVChannelEmotes(user.id),
  ]);
  const result = collectProviderResults(settled, ['7TV', 'BTTV']);

  if (settled.some((r) => r.status === 'fulfilled')) {
    channelEmoteCache.set(key, result);
  }
  return result;
}

/**
 * Clears in-memory global and channel emote caches.
 */
export function clearEmoteCache() {
  channelEmoteCache.clear();
  globalEmoteCache = null;
}
