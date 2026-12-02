import { useState } from 'react';
import { Radio } from 'lucide-react';
import { MessageList } from './components/MessageList.jsx';
import { PreviewBar } from './components/PreviewBar.jsx';
import { ProfileBar } from './components/ProfileBar.jsx';
import { StylePanel } from './components/StylePanel.jsx';
import { useProfileManager } from './hooks/useProfileManager.js';

function ObsSetupHintCard({ onOpenExport }) {
  const tickerUrl =
    typeof window !== 'undefined'
      ? new URL('./ticker.html', window.location.href).href
      : './ticker.html';

  return (
    <aside className="setup-hint-card">
      <div className="field-row" style={{ marginBottom: 6 }}>
        <strong style={{ color: 'var(--text-primary)' }}>OBS Quick Setup</strong>
        {onOpenExport && (
          <button type="button" className="btn" onClick={onOpenExport}>
            Export &amp; Links
          </button>
        )}
      </div>
      <div>
        1. Add <strong>Browser Source</strong> (`1920 x 80`) pointing to{' '}
        <code>{tickerUrl}</code>
      </div>
      <div>
        2. Dock this editor via <strong>Docks &rarr; Custom Browser Docks</strong> and click{' '}
        <strong>Push Live</strong>.
      </div>
    </aside>
  );
}

function ActionFooter({ isDirty, autoPush, toastText, onAutoPush, onPushLive }) {
  return (
    <footer className="action-footer">
      <div className="field-row" style={{ gap: 10 }}>
        <label className="field-row" style={{ gap: 6, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={autoPush}
            onChange={(e) => onAutoPush(e.target.checked)}
          />
          <span>Auto-Push</span>
        </label>
        {toastText && <span className="toast-badge">✓ {toastText}</span>}
      </div>

      <button type="button" className="btn btn-primary" onClick={onPushLive}>
        <Radio size={14} />
        <span>{isDirty ? 'Push Live • Unsaved' : 'Push Live'}</span>
      </button>
    </footer>
  );
}

export function App({ renderEmotePicker = null, renderExportModal = null }) {
  const mgr = useProfileManager();
  const [emoteCallback, setEmoteCallback] = useState(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  const updateMessages = (messages) =>
    mgr.setDraftProfile({ ...mgr.draftProfile, messages });

  return (
    <div className="editor-shell">
      <ProfileBar
        profiles={mgr.appState.profiles}
        activeProfile={mgr.draftProfile}
        liveProfileId={mgr.liveProfileId}
        isDirty={mgr.isDirty}
        onSwitchProfile={mgr.handleSwitchProfile}
        onCreateProfile={mgr.handleCreateProfile}
        onDuplicateProfile={mgr.handleDuplicateProfile}
        onRenameProfile={mgr.handleRenameProfile}
        onDeleteProfile={mgr.handleDeleteProfile}
        onOpenExport={() => setIsExportOpen(true)}
      />

      <main className="editor-workspace">
        <div className="editor-controls-col">
          <MessageList
            messages={mgr.draftProfile.messages}
            defaultColor={mgr.draftProfile.font.defaultColor}
            onChangeMessages={updateMessages}
            onRequestEmotePicker={
              renderEmotePicker ? (cb) => setEmoteCallback(() => cb) : null
            }
          />
          <StylePanel
            draftProfile={mgr.draftProfile}
            onChangeProfile={mgr.setDraftProfile}
          />
        </div>

        <div className="editor-preview-col">
          <PreviewBar draftProfile={mgr.draftProfile} />
          <ObsSetupHintCard onOpenExport={() => setIsExportOpen(true)} />
        </div>
      </main>

      <ActionFooter
        isDirty={mgr.isDirty}
        autoPush={mgr.autoPush}
        toastText={mgr.toastText}
        onAutoPush={mgr.setAutoPush}
        onPushLive={mgr.handlePushLive}
      />

      {emoteCallback &&
        renderEmotePicker?.({
          onSelect: (tag) => {
            emoteCallback(tag);
            setEmoteCallback(null);
          },
          onClose: () => setEmoteCallback(null),
        })}

      {isExportOpen &&
        renderExportModal?.({
          appState: mgr.appState,
          draftProfile: mgr.draftProfile,
          onImportState: mgr.replaceAppState,
          onClose: () => setIsExportOpen(false),
        })}
    </div>
  );
}
