import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileCode2, Link2, Upload, Wand2, X } from 'lucide-react';
import { generateObsLuaScript } from '../../shared/obsLuaTemplate.js';
import {
  createDefaultAppState,
  validateAppState,
  validateProfile,
} from '../../shared/schema.js';
import {
  MAX_SAFE_URL_LENGTH,
  encodeProfileToHash,
  generateConfigJsContent,
} from '../../shared/storage.js';
import { upsertProfileInState } from '../profileActions.js';

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Resolves the live ticker overlay URL relative to the current editor location
 * so file:// and subpath deployments (e.g. GitHub Pages) work reliably.
 */
export function resolveEditorDockUrl() {
  if (typeof window === 'undefined') {
    return './index.html';
  }
  const clean = new URL(window.location.href);
  clean.search = '';
  clean.hash = '';
  return clean.href;
}

export function resolveLiveTickerUrl() {
  return typeof window !== 'undefined'
    ? new URL('./ticker.html', window.location.href).href
    : './ticker.html';
}

/**
 * Converts a profile name into a safe lowercase filename slug.
 */
export function sanitizeProfileFilename(name) {
  const raw = typeof name === 'string' ? name : '';
  const slug = raw
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return slug || 'profile';
}

/**
 * Strictly discriminates between an AppState backup JSON, a single Profile JSON,
 * and malformed or unrelated payloads so invalid objects never become silent defaults.
 */
export function parseImportedJsonPayload(rawJsonText, currentAppState) {
  let parsed;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Invalid JSON file.' };
  }

  if (Array.isArray(parsed.profiles)) {
    if (parsed.profiles.length === 0) {
      return { ok: false, error: 'Backup file contains no profiles.' };
    }
    const nextState = validateAppState(parsed);
    return {
      ok: true,
      nextState,
      summary: `Imported ${nextState.profiles.length} profile(s).`,
    };
  }

  if (typeof parsed.name === 'string' && Array.isArray(parsed.messages)) {
    const validated = validateProfile(parsed);
    const baseState =
      isPlainObject(currentAppState) && Array.isArray(currentAppState.profiles)
        ? currentAppState
        : createDefaultAppState();
    const nextState = upsertProfileInState(baseState, validated);
    return {
      ok: true,
      nextState,
      summary: `Imported profile "${validated.name}".`,
    };
  }

  return {
    ok: false,
    error: 'Unrecognized JSON format. Expected an OBS Ticker profile or backup file.',
  };
}

async function copyTextToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback when Clipboard API is restricted.
    }
  }

  if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      return document.execCommand('copy');
    } finally {
      textarea.remove();
    }
  }

  return false;
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }

  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    URL.revokeObjectURL?.(objectUrl);
  }
}

function readUploadedFileText(file) {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error || new Error('Unable to read file.'));
    reader.readAsText(file);
  });
}

function UrlCopyRow({ label, url, hint, isCopied, onCopy, headerRight = null }) {
  return (
    <div className="field-col">
      <div className="field-row">
        <span className="field-label">{label}</span>
        {headerRight}
      </div>
      <div className="modal-url-box">
        <span className="modal-url-text" title={url}>
          {url}
        </span>
        <button
          type="button"
          className="btn btn-sm"
          style={isCopied ? { color: 'var(--live-green)', borderColor: 'var(--live-green)' } : undefined}
          aria-label={`Copy ${label}`}
          onClick={onCopy}
        >
          {isCopied ? <Check size={16} /> : <Copy size={16} />}
          <span>{isCopied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <span className="field-hint">{hint}</span>
    </div>
  );
}

function BrowserUrlsSection({ draftProfile, copiedKey, onCopyUrl, onDownloadLua }) {
  const editorDockUrl = resolveEditorDockUrl();
  const liveTickerUrl = resolveLiveTickerUrl();
  const snapshotUrl = useMemo(
    () => `${liveTickerUrl}${encodeProfileToHash(draftProfile)}`,
    [liveTickerUrl, draftProfile],
  );
  const isOverLimit = snapshotUrl.length > MAX_SAFE_URL_LENGTH;

  return (
    <section className="modal-section" aria-label="OBS Browser Source URLs">
      <div className="modal-section-header">
        <h3 className="modal-section-title">OBS Quick Setup Wizard</h3>
        <button
          type="button"
          className="btn btn-sm"
          title="Download OBS Tools -> Scripts auto-creator"
          onClick={() => onDownloadLua(liveTickerUrl)}
        >
          <Wand2 size={16} />
          <span>Download OBS Auto-Setup (.lua)</span>
        </button>
      </div>

      <UrlCopyRow
        label="Step 1 — OBS Custom Browser Dock URL (Editor)"
        url={editorDockUrl}
        hint="In OBS: Docks -> Custom Browser Docks -> paste this URL to dock the control panel."
        isCopied={copiedKey === 'dock'}
        onCopy={() => onCopyUrl('dock', editorDockUrl)}
      />

      <UrlCopyRow
        label="Step 2 — Live-Synced Overlay URL (Browser Source)"
        url={liveTickerUrl}
        hint="In OBS: Sources -> + -> Browser (1920 x 80) -> paste this URL (or run the .lua script above)."
        isCopied={copiedKey === 'live'}
        onCopy={() => onCopyUrl('live', liveTickerUrl)}
        headerRight={
          <span className="field-row-tight readout-mono">
            <Link2 size={14} />
            <span>1920 x 80</span>
          </span>
        }
      />

      <UrlCopyRow
        label="Optional — Portable Snapshot URL"
        url={snapshotUrl}
        hint="Embeds the current draft directly in the #cfg= hash for standalone Browser Sources without localStorage sharing."
        isCopied={copiedKey === 'snapshot'}
        onCopy={() => onCopyUrl('snapshot', snapshotUrl)}
        headerRight={
          <span className="readout-mono">
            {snapshotUrl.length} / {MAX_SAFE_URL_LENGTH} chars
          </span>
        }
      />

      {isOverLimit && (
        <div className="modal-status is-warn" role="status">
          Snapshot URL exceeds {MAX_SAFE_URL_LENGTH} characters and may be truncated by OBS or browsers. Use the Live-Synced Overlay URL, JSON backup, or offline config.js instead.
        </div>
      )}
    </section>
  );
}

function BackupRestoreSection({ appState, draftProfile, importStatus, onExportAll, onExportActive, onImportFile }) {
  const fileInputRef = useRef(null);
  const activeSlug = sanitizeProfileFilename(draftProfile?.name);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    await onImportFile(file);
  };

  return (
    <section className="modal-section" aria-label="Profile Backup and Restore">
      <div className="modal-section-header">
        <h3 className="modal-section-title">Profile Backup &amp; Restore (JSON)</h3>
        <span className="readout-mono">{appState.profiles.length} profile(s)</span>
      </div>

      <div className="preset-row">
        <button type="button" className="btn btn-sm" onClick={onExportAll}>
          <Download size={16} />
          <span>Export All Profiles (.json)</span>
        </button>

        <button
          type="button"
          className="btn btn-sm"
          title={`Download ${activeSlug}.json`}
          onClick={onExportActive}
        >
          <Download size={16} />
          <span>Export Active Profile (.json)</span>
        </button>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={16} />
          <span>Import Profile(s) (.json)</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Import JSON File"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
      </div>

      <span className="field-hint">
        Importing a single profile merges it into your existing list; importing a full backup replaces all profiles.
      </span>

      {importStatus && (
        <div
          className={`modal-status ${importStatus.kind === 'ok' ? 'is-ok' : 'is-err'}`}
          role={importStatus.kind === 'ok' ? 'status' : 'alert'}
        >
          {importStatus.message}
        </div>
      )}
    </section>
  );
}

function OfflineConfigSection({ onDownloadConfig }) {
  return (
    <section className="modal-section" aria-label="Offline Local Mode">
      <div className="modal-section-header">
        <h3 className="modal-section-title">Offline Local Mode (config.js)</h3>
        <button type="button" className="btn btn-sm" onClick={onDownloadConfig}>
          <FileCode2 size={16} />
          <span>Download config.js</span>
        </button>
      </div>

      <div className="field-col">
        <span className="field-hint">
          <strong>Instant Live Offline:</strong> Double-click <code className="readout-mono">Start-Offline-Live.bat</code> in the offline bundle folder so Push Live syncs immediately without exporting files.
        </span>
        <span className="field-hint">
          <strong>Pure Static File Mode:</strong> Place <code className="readout-mono">config.js</code> next to <code className="readout-mono">ticker.html</code> and click <strong>Refresh cache of current page</strong> in OBS.
        </span>
      </div>
    </section>
  );
}

export function ExportModal({ appState, draftProfile, onImportState, onClose }) {
  const [copiedKey, setCopiedKey] = useState(null);
  const [importStatus, setImportStatus] = useState(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, [onClose]);

  const handleCopyUrl = async (key, text) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) {
      return;
    }
    setCopiedKey(key);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  const handleExportAll = () => {
    const validated = validateAppState(appState);
    downloadTextFile(
      'obs-ticker-profiles.json',
      `${JSON.stringify(validated, null, 2)}\n`,
      'application/json;charset=utf-8',
    );
  };

  const handleExportActive = () => {
    const validated = validateProfile(draftProfile);
    const slug = sanitizeProfileFilename(validated.name);
    downloadTextFile(
      `${slug}.json`,
      `${JSON.stringify(validated, null, 2)}\n`,
      'application/json;charset=utf-8',
    );
  };

  const handleImportFile = async (file) => {
    try {
      const rawText = await readUploadedFileText(file);
      const result = parseImportedJsonPayload(rawText, appState);
      if (!result.ok) {
        setImportStatus({ kind: 'err', message: result.error });
        return;
      }
      onImportState?.(result.nextState);
      setImportStatus({ kind: 'ok', message: result.summary });
    } catch {
      setImportStatus({ kind: 'err', message: 'Unable to read the selected file.' });
    }
  };

  const handleDownloadConfig = () => {
    downloadTextFile(
      'config.js',
      generateConfigJsContent(draftProfile),
      'application/javascript;charset=utf-8',
    );
  };

  const handleDownloadLua = (targetUrl) => {
    downloadTextFile(
      'obs-ticker-setup.lua',
      generateObsLuaScript(targetUrl),
      'text/plain;charset=utf-8',
    );
  };

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div className="modal-card">
        <header className="modal-header">
          <h2 id="export-modal-title" className="modal-title">
            Export &amp; OBS Links
          </h2>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            aria-label="Close"
            title="Close"
            onClick={() => onClose?.()}
          >
            <X size={16} />
          </button>
        </header>

        <div className="modal-body">
          <BrowserUrlsSection
            draftProfile={draftProfile}
            copiedKey={copiedKey}
            onCopyUrl={handleCopyUrl}
            onDownloadLua={handleDownloadLua}
          />

          <BackupRestoreSection
            appState={appState}
            draftProfile={draftProfile}
            importStatus={importStatus}
            onExportAll={handleExportAll}
            onExportActive={handleExportActive}
            onImportFile={handleImportFile}
          />

          <OfflineConfigSection onDownloadConfig={handleDownloadConfig} />
        </div>
      </div>
    </div>
  );
}
