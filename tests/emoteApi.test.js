import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmotePicker } from '../src/editor/components/EmotePicker.jsx';
import {
  clearEmoteCache,
  fetch7TVChannelEmotes,
  fetchAllChannelEmotes,
  fetchGlobalEmotes,
  resolveTwitchUserId,
} from '../src/editor/services/emoteApi.js';

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    json: async () => body,
  };
}

describe('emoteApi service & EmotePicker component', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    clearEmoteCache();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
  });

  describe('resolveTwitchUserId', () => {
    it('resolves real api.ivr.fi array payload [{ id, displayName }]', async () => {
      global.fetch = vi.fn().mockResolvedValueOnce(
        jsonResponse([{ id: '71092938', login: 'xqc', displayName: 'xQc' }]),
      );

      const user = await resolveTwitchUserId('  xqc ');
      expect(user).toEqual({ id: '71092938', displayName: 'xQc' });
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.ivr.fi/v2/twitch/user?login=xqc',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });

    it('supports plain object payload { id, displayName }', async () => {
      global.fetch = vi.fn().mockResolvedValueOnce(
        jsonResponse({ id: 12345, displayName: 'Streamer' }),
      );

      const user = await resolveTwitchUserId('streamer');
      expect(user).toEqual({ id: '12345', displayName: 'Streamer' });
    });

    it('throws descriptive error on empty array [] from IVR', async () => {
      global.fetch = vi.fn().mockResolvedValueOnce(jsonResponse([]));
      await expect(resolveTwitchUserId('unknown_user_404')).rejects.toThrow(/not found/i);
    });

    it('throws descriptive error on empty or whitespace input', async () => {
      global.fetch = vi.fn();
      await expect(resolveTwitchUserId('   ')).rejects.toThrow(/required/i);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('7TV & BTTV normalization, partial failure, and caching', () => {
    it('handles null 7TV emote_set and 404 cleanly', async () => {
      global.fetch = vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ id: 'u1', emote_set: null }))
        .mockResolvedValueOnce(jsonResponse({}, { ok: false, status: 404 }));

      await expect(fetch7TVChannelEmotes('111')).resolves.toEqual([]);
      await expect(fetch7TVChannelEmotes('222')).resolves.toEqual([]);
    });

    it('handles partial failure (7TV succeeds with data.id, BTTV fails), maps BTTV code, caches hits, and clears cache', async () => {
      const fetchMock = vi.fn(async (url) => {
        if (url.includes('api.ivr.fi')) {
          return jsonResponse([{ id: '999', login: 'catstreamer', displayName: 'CatStreamer' }]);
        }
        if (url.includes('7tv.io/v3/users/twitch/999')) {
          return jsonResponse({
            emote_set: {
              emotes: [
                { id: 'set-entry-1', name: 'catJAM', data: { id: '01F78888880000000000000001' } },
                { id: 'set-entry-1', name: 'catJAM', data: { id: '01F78888880000000000000001' } },
              ],
            },
          });
        }
        if (url.includes('betterttv.net/3/cached/users/twitch/999')) {
          throw new Error('BTTV network timeout');
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      global.fetch = fetchMock;

      const first = await fetchAllChannelEmotes('CatStreamer');
      expect(first.emotes).toEqual([
        {
          id: 'set-entry-1',
          name: 'catJAM',
          url: 'https://cdn.7tv.app/emote/01F78888880000000000000001/2x.webp',
          provider: '7tv',
        },
      ]);
      expect(first.errors).toHaveLength(1);
      expect(first.errors[0]).toMatch(/BTTV/i);
      expect(fetchMock).toHaveBeenCalledTimes(3);

      // Second call (different casing) hits in-memory Map cache without calling fetch again
      const cached = await fetchAllChannelEmotes('  catstreamer  ');
      expect(cached).toEqual(first);
      expect(fetchMock).toHaveBeenCalledTimes(3);

      // After clearing cache, fetch runs again and merges BTTV emote.code items too
      clearEmoteCache();
      fetchMock.mockImplementation(async (url) => {
        if (url.includes('api.ivr.fi')) {
          return jsonResponse([{ id: '999', login: 'catstreamer', displayName: 'CatStreamer' }]);
        }
        if (url.includes('7tv.io/v3/users/twitch/999')) {
          return jsonResponse({
            emote_set: {
              emotes: [{ id: '7tv1', name: 'catJAM', data: { id: 'asset7tv1' } }],
            },
          });
        }
        if (url.includes('betterttv.net/3/cached/users/twitch/999')) {
          return jsonResponse({
            channelEmotes: [{ id: 'bttv1', code: 'catJAM' }],
            sharedEmotes: [{ id: 'bttv2', code: 'KEKW' }],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      });

      const refreshed = await fetchAllChannelEmotes('catstreamer');
      expect(refreshed.errors).toEqual([]);
      expect(refreshed.emotes).toEqual([
        {
          id: '7tv1',
          name: 'catJAM',
          url: 'https://cdn.7tv.app/emote/asset7tv1/2x.webp',
          provider: '7tv',
        },
        {
          id: 'bttv1',
          name: 'catJAM',
          url: 'https://cdn.betterttv.net/emote/bttv1/2x',
          provider: 'bttv',
        },
        {
          id: 'bttv2',
          name: 'KEKW',
          url: 'https://cdn.betterttv.net/emote/bttv2/2x',
          provider: 'bttv',
        },
      ]);
    });

    it('does not cache total provider failure', async () => {
      const fetchMock = vi.fn(async (url) => {
        if (url.includes('api.ivr.fi')) {
          return jsonResponse([{ id: '555', displayName: 'OfflineTest' }]);
        }
        throw new Error('Offline');
      });
      global.fetch = fetchMock;

      const failed = await fetchAllChannelEmotes('offlinetest');
      expect(failed.emotes).toEqual([]);
      expect(failed.errors).toHaveLength(2);
      expect(fetchMock).toHaveBeenCalledTimes(3);

      await fetchAllChannelEmotes('offlinetest');
      expect(fetchMock).toHaveBeenCalledTimes(6);
    });

    it('fetches and caches global emotes across 7TV and BTTV', async () => {
      const fetchMock = vi.fn(async (url) => {
        if (url.includes('7tv.io/v3/emote-sets/global')) {
          return jsonResponse({
            emotes: [{ id: 'g7', name: 'EZ', data: { id: 'g7asset' } }],
          });
        }
        if (url.includes('betterttv.net/3/cached/emotes/global')) {
          return jsonResponse([{ id: 'gb1', code: 'PogTasty' }]);
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      global.fetch = fetchMock;

      const res1 = await fetchGlobalEmotes();
      const res2 = await fetchGlobalEmotes();
      expect(res1.emotes).toHaveLength(2);
      expect(res2).toEqual(res1);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('EmotePicker modal', () => {
    it('loads global & channel emotes, filters, and emits [emote:catJAM|...] on click', async () => {
      global.fetch = vi.fn(async (url) => {
        if (url.includes('7tv.io/v3/emote-sets/global')) {
          return jsonResponse({
            emotes: [{ id: 'g1', name: 'Clap', data: { id: 'g1asset' } }],
          });
        }
        if (url.includes('betterttv.net/3/cached/emotes/global')) {
          return jsonResponse([{ id: 'g2', code: 'monkaS' }]);
        }
        if (url.includes('api.ivr.fi')) {
          return jsonResponse([{ id: '42', login: 'streamer', displayName: 'Streamer' }]);
        }
        if (url.includes('7tv.io/v3/users/twitch/42')) {
          return jsonResponse({
            emote_set: {
              emotes: [{ id: 'c1', name: 'catJAM', data: { id: 'catAsset' } }],
            },
          });
        }
        if (url.includes('betterttv.net/3/cached/users/twitch/42')) {
          return jsonResponse({ channelEmotes: [], sharedEmotes: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      });

      const onSelect = vi.fn();
      const onClose = vi.fn();
      render(createElement(EmotePicker, { onSelect, onClose }));

      // Both tabs are rendered
      expect(screen.getByRole('tab', { name: /7TV & BTTV Lookup/i })).not.toBeNull();
      expect(screen.getByRole('tab', { name: /Direct Image URL/i })).not.toBeNull();

      // Global emotes load automatically
      await waitFor(() => {
        expect(screen.getByText('Clap')).not.toBeNull();
        expect(screen.getByText('monkaS')).not.toBeNull();
      });

      // Load channel emotes
      fireEvent.change(screen.getByLabelText('Twitch Channel'), { target: { value: 'streamer' } });
      fireEvent.click(screen.getByRole('button', { name: 'Load Channel' }));

      await waitFor(() => {
        expect(screen.getByText('catJAM')).not.toBeNull();
      });
      expect(localStorage.getItem('obs_ticker_last_channel_v1')).toBe('streamer');
      expect(screen.getByText('3 emotes')).not.toBeNull();

      // Filter by Global pill
      fireEvent.click(screen.getByRole('button', { name: 'Global' }));
      expect(screen.queryByText('catJAM')).toBeNull();
      expect(screen.getByText('Clap')).not.toBeNull();

      // Filter back to All and search
      fireEvent.click(screen.getByRole('button', { name: 'All' }));
      fireEvent.change(screen.getByLabelText('Filter emotes'), { target: { value: 'cat' } });
      expect(screen.getByText('1 emotes')).not.toBeNull();

      // Click emote cell
      fireEvent.click(screen.getByTitle('catJAM (7TV)'));
      expect(onSelect).toHaveBeenCalledWith('[emote:catJAM|https://cdn.7tv.app/emote/catAsset/2x.webp]');

      // Escape closes modal
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('validates Direct Image URL, tracks image load errors, and inserts valid emote markup', async () => {
      global.fetch = vi.fn(async () => jsonResponse({ emotes: [] }));

      const onSelect = vi.fn();
      const onClose = vi.fn();
      render(createElement(EmotePicker, { onSelect, onClose }));

      fireEvent.click(screen.getByRole('tab', { name: /Direct Image URL/i }));

      const urlInput = screen.getByLabelText('Image URL');
      const altInput = screen.getByLabelText('Alt Label (optional)');
      const insertBtn = screen.getByRole('button', { name: 'Insert Emote' });

      expect(insertBtn.disabled).toBe(true);

      // Unsafe protocol rejected
      fireEvent.change(urlInput, { target: { value: 'javascript:alert(1)' } });
      expect(screen.getByText(/Image URL must use http:\/\/ or https:\/\/ protocol/i)).not.toBeNull();
      expect(insertBtn.disabled).toBe(true);

      // Valid URL enables preview and handles broken image onError
      fireEvent.change(urlInput, { target: { value: 'https://cdn.example.com/broken.png' } });
      const previewImg = screen.getByAltText('Emote preview');
      fireEvent.error(previewImg);
      expect(screen.getByText(/Unable to load image/i)).not.toBeNull();
      expect(insertBtn.disabled).toBe(true);

      // Updating URL clears error state and allows insertion with sanitized alt
      fireEvent.change(urlInput, { target: { value: 'https://cdn.example.com/hype.webp' } });
      fireEvent.change(altInput, { target: { value: 'hy[pe]|!' } });
      expect(insertBtn.disabled).toBe(false);

      fireEvent.click(insertBtn);
      expect(onSelect).toHaveBeenCalledWith('[emote:hype!|https://cdn.example.com/hype.webp]');

      // Clicking backdrop closes modal
      fireEvent.click(screen.getByRole('dialog', { name: 'Emote Picker' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
