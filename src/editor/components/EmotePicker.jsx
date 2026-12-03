import { useEffect, useMemo, useState } from 'react';
import { Link2, Search, Smile, X } from 'lucide-react';
import { isSafeHttpUrl, sanitizeEmoteAlt } from '../../shared/parser.js';
import { fetchAllChannelEmotes, fetchGlobalEmotes } from '../services/emoteApi.js';

const LAST_CHANNEL_KEY = 'obs_ticker_last_channel_v1';
const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: '7tv', label: '7TV' },
  { id: 'bttv', label: 'BTTV' },
  { id: 'global', label: 'Global' },
];

function readSavedChannel() {
  try {
    return localStorage.getItem(LAST_CHANNEL_KEY) || '';
  } catch {
    return '';
  }
}

function writeSavedChannel(name) {
  try {
    localStorage.setItem(LAST_CHANNEL_KEY, name);
  } catch {
    // Ignore storage restrictions in sandboxed file:/// contexts
  }
}

function buildEmoteTag(alt, url) {
  const safeAlt = sanitizeEmoteAlt(alt);
  return safeAlt ? `[emote:${safeAlt}|${url}]` : `[emote:${url}]`;
}

function mergeUniqueEmotes(channelEmotes, globalEmotes) {
  const seen = new Set();
  const merged = [];
  for (const emote of [...channelEmotes, ...globalEmotes]) {
    const key = `${emote.provider}:${emote.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(emote);
  }
  return merged;
}

function EmoteLookupTab({ onSelectEmote }) {
  const [channelInput, setChannelInput] = useState(readSavedChannel);
  const [channelEmotes, setChannelEmotes] = useState([]);
  const [globalEmotes, setGlobalEmotes] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState('all');
  const [isLoadingChannel, setIsLoadingChannel] = useState(false);
  const [isLoadingGlobal, setIsLoadingGlobal] = useState(true);
  const [statusMessage, setStatusMessage] = useState(null);

  useEffect(() => {
    let active = true;
    fetchGlobalEmotes()
      .then(({ emotes, errors }) => {
        if (!active) return;
        setGlobalEmotes(emotes);
        if (errors.length > 0 && emotes.length === 0) {
          setStatusMessage({ tone: 'is-err', text: errors.join(' | ') });
        }
      })
      .catch((err) => {
        if (!active) return;
        setStatusMessage({ tone: 'is-err', text: err.message });
      })
      .finally(() => {
        if (active) setIsLoadingGlobal(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLoadChannel = async (e) => {
    e.preventDefault();
    const trimmed = channelInput.trim();
    if (!trimmed) {
      setStatusMessage({ tone: 'is-err', text: 'Enter a Twitch channel username.' });
      return;
    }

    setIsLoadingChannel(true);
    setStatusMessage(null);
    writeSavedChannel(trimmed);

    try {
      const { emotes, errors } = await fetchAllChannelEmotes(trimmed);
      setChannelEmotes(emotes);
      if (errors.length > 0) {
        setStatusMessage({ tone: emotes.length > 0 ? 'is-warn' : 'is-err', text: errors.join(' | ') });
      } else if (emotes.length === 0) {
        setStatusMessage({ tone: 'is-warn', text: `No 7TV or BTTV emotes found for "${trimmed}".` });
      }
    } catch (err) {
      setChannelEmotes([]);
      setStatusMessage({ tone: 'is-err', text: err.message });
    } finally {
      setIsLoadingChannel(false);
    }
  };

  const filteredEmotes = useMemo(() => {
    const pool =
      providerFilter === 'global'
        ? globalEmotes
        : mergeUniqueEmotes(channelEmotes, globalEmotes).filter(
            (emote) => providerFilter === 'all' || emote.provider === providerFilter,
          );
    const query = searchQuery.trim().toLowerCase();
    return query ? pool.filter((emote) => emote.name.toLowerCase().includes(query)) : pool;
  }, [channelEmotes, globalEmotes, providerFilter, searchQuery]);

  return (
    <>
      <form className="modal-section" onSubmit={handleLoadChannel}>
        <label className="field-label" htmlFor="emote-channel-input">
          Twitch Channel
        </label>
        <div className="field-row">
          <input
            id="emote-channel-input"
            type="text"
            className="input-text"
            placeholder="e.g. xqc, shroud, lirik"
            value={channelInput}
            onChange={(e) => setChannelInput(e.target.value)}
          />
          <button type="submit" className="btn" disabled={isLoadingChannel}>
            {isLoadingChannel ? 'Loading...' : 'Load Channel'}
          </button>
        </div>
      </form>

      <div className="field-group">
        <div className="field-row">
          <div className="segmented" role="group" aria-label="Emote source filter">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`segmented-btn ${providerFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => setProviderFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="readout-mono">{filteredEmotes.length} emotes</span>
        </div>

        <div className="field-row">
          <Search size={16} aria-hidden="true" />
          <input
            type="text"
            className="input-text"
            aria-label="Filter emotes"
            placeholder="Search emotes by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {statusMessage && <div className={`modal-status ${statusMessage.tone}`}>{statusMessage.text}</div>}

      {filteredEmotes.length > 0 ? (
        <div className="emote-grid" role="list" aria-label="Available emotes">
          {filteredEmotes.map((emote) => (
            <button
              key={`${emote.provider}:${emote.id}`}
              type="button"
              className="emote-cell"
              title={`${emote.name} (${emote.provider.toUpperCase()})`}
              onClick={() => onSelectEmote(emote.name, emote.url)}
            >
              <img className="emote-thumb" src={emote.url} alt={emote.name} loading="lazy" />
              <span className="emote-label">{emote.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="emote-empty-state">
          {isLoadingGlobal || isLoadingChannel ? 'Loading emotes...' : 'No matching emotes found.'}
        </div>
      )}
    </>
  );
}

function DirectUrlTab({ onInsertUrl }) {
  const [url, setUrl] = useState('');
  const [alt, setAlt] = useState('');
  const [imgError, setImgError] = useState(false);

  const trimmedUrl = url.trim();
  const hasInput = trimmedUrl.length > 0;
  const isValidUrl = isSafeHttpUrl(trimmedUrl);
  const canInsert = isValidUrl && !imgError;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (canInsert) {
      onInsertUrl(alt, trimmedUrl);
    }
  };

  return (
    <form className="modal-section" onSubmit={handleSubmit}>
      <div className="field-col">
        <label className="field-label" htmlFor="emote-direct-url">
          Image URL
        </label>
        <input
          id="emote-direct-url"
          type="url"
          className="input-text"
          placeholder="https://example.com/emote.webp"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setImgError(false);
          }}
        />
      </div>

      <div className="field-col">
        <label className="field-label" htmlFor="emote-direct-alt">
          Alt Label (optional)
        </label>
        <input
          id="emote-direct-alt"
          type="text"
          className="input-text"
          placeholder="e.g. hype"
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
        />
      </div>

      <div className="emote-preview-well">
        {isValidUrl && !imgError ? (
          <img
            className="emote-thumb"
            src={trimmedUrl}
            alt={sanitizeEmoteAlt(alt) || 'Emote preview'}
            onLoad={() => setImgError(false)}
            onError={() => setImgError(true)}
          />
        ) : (
          <span className="field-hint">
            {isValidUrl && imgError
              ? 'Preview unavailable for this URL.'
              : 'Enter an http:// or https:// image URL to preview.'}
          </span>
        )}
      </div>

      {hasInput && !isValidUrl && (
        <div className="modal-status is-err">Image URL must use http:// or https:// protocol.</div>
      )}
      {isValidUrl && imgError && (
        <div className="modal-status is-err">Unable to load image from this URL.</div>
      )}

      <div className="field-row">
        <span className="field-hint">Supports PNG, WebP, GIF, and SVG links.</span>
        <button type="submit" className="btn btn-primary" disabled={!canInsert}>
          Insert Emote
        </button>
      </div>
    </form>
  );
}

/**
 * Modal dialog for looking up 7TV/BTTV emotes or inserting a direct image URL.
 */
export function EmotePicker({ onSelect, onClose }) {
  const [activeTab, setActiveTab] = useState('lookup');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSelectTag = (name, url) => {
    if (!isSafeHttpUrl(url)) return;
    onSelect?.(buildEmoteTag(name, url.trim()));
  };

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-label="Emote Picker"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">Insert Emote</h2>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            aria-label="Close Emote Picker"
            onClick={() => onClose?.()}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-tabs-bar">
          <div className="segmented" role="tablist" aria-label="Emote picker modes">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lookup'}
              className={`segmented-btn ${activeTab === 'lookup' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('lookup')}
            >
              <span className="field-row-tight">
                <Smile size={14} />
                <span>7TV &amp; BTTV Lookup</span>
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'url'}
              className={`segmented-btn ${activeTab === 'url' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('url')}
            >
              <span className="field-row-tight">
                <Link2 size={14} />
                <span>Direct Image URL</span>
              </span>
            </button>
          </div>
        </div>

        <div className="modal-body">
          {activeTab === 'lookup' ? (
            <EmoteLookupTab onSelectEmote={handleSelectTag} />
          ) : (
            <DirectUrlTab onInsertUrl={handleSelectTag} />
          )}
        </div>
      </div>
    </div>
  );
}
