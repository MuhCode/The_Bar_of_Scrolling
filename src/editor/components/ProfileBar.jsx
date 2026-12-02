import { useState } from 'react';
import { Check, Copy, Pencil, Plus, Share2, Trash2, X, Zap } from 'lucide-react';

function InlineNamePrompt({ initialValue, placeholder, onSubmit, onCancel }) {
  const [value, setValue] = useState(initialValue);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && value.trim()) onSubmit(value.trim());
    if (e.key === 'Escape') onCancel();
  };

  return (
    <div className="field-row" style={{ width: '100%' }}>
      <input
        type="text"
        className="input-text"
        value={value}
        placeholder={placeholder}
        autoFocus
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <button
        type="button"
        className="btn btn-icon btn-primary"
        title="Confirm"
        onClick={() => value.trim() && onSubmit(value.trim())}
      >
        <Check size={14} />
      </button>
      <button type="button" className="btn btn-icon" title="Cancel" onClick={onCancel}>
        <X size={14} />
      </button>
    </div>
  );
}

function ProfileActionButtons({
  canDelete,
  onStartCreate,
  onDuplicate,
  onStartRename,
  onDelete,
  onOpenExport,
}) {
  return (
    <div className="field-row" style={{ gap: 4 }}>
      <button type="button" className="btn btn-icon" title="New Profile" onClick={onStartCreate}>
        <Plus size={14} />
      </button>
      <button type="button" className="btn btn-icon" title="Duplicate Profile" onClick={onDuplicate}>
        <Copy size={14} />
      </button>
      <button type="button" className="btn btn-icon" title="Rename Profile" onClick={onStartRename}>
        <Pencil size={14} />
      </button>
      <button
        type="button"
        className="btn btn-icon btn-danger"
        title="Delete Profile"
        disabled={!canDelete}
        onClick={onDelete}
      >
        <Trash2 size={14} />
      </button>
      <button type="button" className="btn btn-icon" title="OBS Links & Export" onClick={onOpenExport}>
        <Share2 size={14} />
      </button>
    </div>
  );
}

export function ProfileBar({
  profiles,
  activeProfile,
  liveProfileId,
  isDirty,
  onSwitchProfile,
  onCreateProfile,
  onDuplicateProfile,
  onRenameProfile,
  onDeleteProfile,
  onOpenExport,
}) {
  const [promptMode, setPromptMode] = useState(null);
  const [instantSwitch, setInstantSwitch] = useState(false);
  const isSynced = !isDirty && activeProfile.id === liveProfileId;

  const handlePromptConfirm = (text) => {
    if (promptMode === 'create') onCreateProfile(text);
    if (promptMode === 'rename') onRenameProfile(text);
    setPromptMode(null);
  };

  return (
    <header className="profile-bar">
      <select
        aria-label="Active Profile"
        className="profile-select"
        value={activeProfile.id}
        onChange={(e) => onSwitchProfile(e.target.value, instantSwitch)}
      >
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} {p.id === liveProfileId ? '• LIVE' : ''}
          </option>
        ))}
      </select>

      <button
        type="button"
        className={`btn btn-icon ${instantSwitch ? 'btn-primary' : ''}`}
        title="1-Click Switch & Push Live"
        aria-pressed={instantSwitch}
        onClick={() => setInstantSwitch((v) => !v)}
      >
        <Zap size={14} />
      </button>

      <span className={`status-pill ${isSynced ? 'is-live' : 'is-dirty'}`}>
        <span className="status-dot" />
        {isSynced ? 'LIVE' : 'UNPUSHED'}
      </span>

      <ProfileActionButtons
        canDelete={profiles.length > 1}
        onStartCreate={() => setPromptMode('create')}
        onDuplicate={onDuplicateProfile}
        onStartRename={() => setPromptMode('rename')}
        onDelete={onDeleteProfile}
        onOpenExport={onOpenExport}
      />

      {promptMode && (
        <InlineNamePrompt
          initialValue={promptMode === 'rename' ? activeProfile.name : ''}
          placeholder={promptMode === 'create' ? 'New profile name...' : 'Rename profile...'}
          onSubmit={handlePromptConfirm}
          onCancel={() => setPromptMode(null)}
        />
      )}
    </header>
  );
}
