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
        className="btn btn-icon btn-active-tab"
        title="Confirm"
        onClick={() => value.trim() && onSubmit(value.trim())}
      >
        <Check size={16} />
      </button>
      <button type="button" className="btn btn-icon" title="Cancel" onClick={onCancel}>
        <X size={16} />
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
    <div className="profile-actions-group">
      <button type="button" className="btn btn-icon" title="New Profile" onClick={onStartCreate}>
        <Plus size={16} />
      </button>
      <button type="button" className="btn btn-icon" title="Duplicate Profile" onClick={onDuplicate}>
        <Copy size={16} />
      </button>
      <button type="button" className="btn btn-icon" title="Rename Profile" onClick={onStartRename}>
        <Pencil size={16} />
      </button>
      <button
        type="button"
        className="btn btn-icon btn-danger"
        title="Delete Profile"
        disabled={!canDelete}
        onClick={onDelete}
      >
        <Trash2 size={16} />
      </button>
      <button type="button" className="btn btn-icon" title="OBS Links & Export" onClick={onOpenExport}>
        <Share2 size={16} />
      </button>
    </div>
  );
}

function ProfileSelectControls({
  profiles,
  activeId,
  liveProfileId,
  instantSwitch,
  isSynced,
  onSwitch,
  onToggleInstant,
}) {
  return (
    <div className="profile-primary-group">
      <select
        aria-label="Active Profile"
        className="profile-select"
        value={activeId}
        onChange={(e) => onSwitch(e.target.value, instantSwitch)}
      >
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} {p.id === liveProfileId ? '• LIVE' : ''}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={`btn btn-icon ${instantSwitch ? 'btn-active-tab' : ''}`}
        title="1-Click Switch & Push Live"
        aria-pressed={instantSwitch}
        onClick={onToggleInstant}
      >
        <Zap size={16} />
      </button>
      <span className={`status-pill ${isSynced ? 'is-live' : 'is-dirty'}`}>
        <span className="status-dot" />
        {isSynced ? 'LIVE' : 'UNPUSHED'}
      </span>
    </div>
  );
}

export function ProfileBar(props) {
  const [promptMode, setPromptMode] = useState(null);
  const [instantSwitch, setInstantSwitch] = useState(false);
  const isSynced = !props.isDirty && props.activeProfile.id === props.liveProfileId;
  const handleConfirm = (text) => {
    (promptMode === 'create' ? props.onCreateProfile : props.onRenameProfile)(text);
    setPromptMode(null);
  };

  return (
    <header className="profile-bar">
      <ProfileSelectControls
        profiles={props.profiles}
        activeId={props.activeProfile.id}
        liveProfileId={props.liveProfileId}
        instantSwitch={instantSwitch}
        isSynced={isSynced}
        onSwitch={props.onSwitchProfile}
        onToggleInstant={() => setInstantSwitch((v) => !v)}
      />
      <ProfileActionButtons
        canDelete={props.profiles.length > 1}
        onStartCreate={() => setPromptMode('create')}
        onDuplicate={props.onDuplicateProfile}
        onStartRename={() => setPromptMode('rename')}
        onDelete={props.onDeleteProfile}
        onOpenExport={props.onOpenExport}
      />
      {promptMode && (
        <InlineNamePrompt
          initialValue={promptMode === 'rename' ? props.activeProfile.name : ''}
          placeholder={promptMode === 'create' ? 'New profile name...' : 'Rename profile...'}
          onSubmit={handleConfirm}
          onCancel={() => setPromptMode(null)}
        />
      )}
    </header>
  );
}
