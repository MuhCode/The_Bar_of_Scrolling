import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Link2, Upload, X } from 'lucide-react';
import { isSafeEmoteSource, isSafeHttpUrl, sanitizeEmoteAlt } from '../../shared/parser.js';

function buildEmoteTag(alt, src) {
  const safeAlt = sanitizeEmoteAlt(alt);
  return safeAlt ? `[emote:${safeAlt}|${src}]` : `[emote:${src}]`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function LocalImageTab({ onInsertImage }) {
  const fileRef = useRef(null);
  const [dataUrl, setDataUrl] = useState('');
  const [alt, setAlt] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const result = await readFileAsDataUrl(file);
      if (!isSafeEmoteSource(result)) {
        setErrorMsg('Unsupported image format. Choose a PNG, JPG, GIF, WebP, or SVG file.');
        setDataUrl('');
        return;
      }
      setDataUrl(result);
      if (!alt.trim()) {
        setAlt(file.name.replace(/\.[^.]+$/, ''));
      }
    } catch {
      setErrorMsg('Unable to read the selected image file.');
      setDataUrl('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSafeEmoteSource(dataUrl)) {
      onInsertImage(alt, dataUrl);
    }
  };

  return (
    <form className="modal-section" onSubmit={handleSubmit}>
      <div className="field-row">
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          <Upload size={16} />
          <span>Choose Image File...</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".png,.jpg,.jpeg,.gif,.webp,.svg,image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
          aria-label="Choose Image File"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <span className="field-hint">Embedded offline directly inside your message.</span>
      </div>

      <div className="field-col">
        <label className="field-label" htmlFor="emote-local-alt">
          Alt Label (optional)
        </label>
        <input
          id="emote-local-alt"
          type="text"
          className="input-text"
          placeholder="e.g. hype"
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
        />
      </div>

      <div className="emote-preview-well">
        {dataUrl ? (
          <img className="emote-thumb" src={dataUrl} alt={sanitizeEmoteAlt(alt) || 'Image preview'} />
        ) : (
          <span className="field-hint">Select a PNG, JPG, GIF, WebP, or SVG image from your PC.</span>
        )}
      </div>

      {errorMsg && <div className="modal-status is-err">{errorMsg}</div>}

      <div className="field-row">
        <span className="field-hint">Works 100% offline with zero internet required.</span>
        <button type="submit" className="btn btn-primary" disabled={!dataUrl}>
          Insert Image
        </button>
      </div>
    </form>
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
          Insert Image
        </button>
      </div>
    </form>
  );
}

/**
 * Modal dialog for inserting a local image file or direct image URL as an inline emote.
 */
export function EmotePicker({ onSelect, onClose }) {
  const [activeTab, setActiveTab] = useState('local');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSelectTag = (name, src) => {
    if (!isSafeEmoteSource(src)) return;
    onSelect?.(buildEmoteTag(name, src.trim()));
  };

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-label="Insert Image"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">Insert Image / Emote</h2>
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
          <div className="segmented" role="tablist" aria-label="Image source modes">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'local'}
              className={`segmented-btn ${activeTab === 'local' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('local')}
            >
              <span className="field-row-tight">
                <ImagePlus size={14} />
                <span>Local Image File</span>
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
          {activeTab === 'local' ? (
            <LocalImageTab onInsertImage={handleSelectTag} />
          ) : (
            <DirectUrlTab onInsertUrl={handleSelectTag} />
          )}
        </div>
      </div>
    </div>
  );
}
