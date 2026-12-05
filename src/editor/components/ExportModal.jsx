import { useEffect, useRef, useState } from 'react';
import { Download, FileCode2, Upload, X } from 'lucide-react';
import {
  createDefaultAppState,
  validateAppState,
  validateProfile,
} from '../../shared/schema.js';
import { generateConfigJsContent } from '../../shared/storage.js';
import { upsertProfileInState } from '../profileActions.js';

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function sanitizeProfileFilename(name) {
  const raw = typeof name === 'string' ? name : '';
  const slug = raw
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return slug || 'profile';
}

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
    error: 'Unrecognized JSON format. Expected a Scroll Bar profile or backup file.',
  };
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

async function saveFileToPc(filename, content, mimeType, setStatus) {
  const api = typeof window !== 'undefined' ? window?.desktopApi : null;
  if (api?.saveFileDialog) {
    const res = await api.saveFileDialog(filename, content);
    if (!res?.canceled && res?.filePath) {
      setStatus?.({ kind: 'ok', message: `Saved to ${res.filePath}` });
    }
    return;
  }
  downloadTextFile(filename, content, mimeType);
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

function BackupRestoreSection({ appState, draftProfile, importStatus, onExportAll, onExportActive, onImportFile }) {
  const fileInputRef = useRef(null);
  const activeSlug = sanitizeProfileFilename(draftProfile?.name);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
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
        <h3 className="modal-section-title">Offline Scroll Bar Config (config.js)</h3>
        <button type="button" className="btn btn-sm" onClick={onDownloadConfig}>
          <FileCode2 size={16} />
          <span>Download config.js</span>
        </button>
      </div>

      <span className="field-hint">
        In the desktop app, <strong>Push Live</strong> writes <code className="readout-mono">config.js</code> automatically for OBS. You can also export a standalone copy here.
      </span>
    </section>
  );
}

export function ExportModal({ appState, draftProfile, onImportState, onClose }) {
  const [importStatus, setImportStatus] = useState(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleExportAll = () => {
    const validated = validateAppState(appState);
    saveFileToPc(
      'obs-ticker-profiles.json',
      `${JSON.stringify(validated, null, 2)}\n`,
      'application/json;charset=utf-8',
      setImportStatus,
    );
  };

  const handleExportActive = () => {
    const validated = validateProfile(draftProfile);
    const slug = sanitizeProfileFilename(validated.name);
    saveFileToPc(
      `${slug}.json`,
      `${JSON.stringify(validated, null, 2)}\n`,
      'application/json;charset=utf-8',
      setImportStatus,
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
    saveFileToPc(
      'config.js',
      generateConfigJsContent(draftProfile),
      'application/javascript;charset=utf-8',
      setImportStatus,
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
            Backup &amp; Export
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
