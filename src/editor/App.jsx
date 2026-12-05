import { useEffect, useState } from 'react';
import { Download, Radio, RefreshCw, Save, Tv } from 'lucide-react';
import { EmotePicker } from './components/EmotePicker.jsx';
import { ExportModal } from './components/ExportModal.jsx';
import { MessageEditorView } from './components/MessageEditorView.jsx';
import { MessageList } from './components/MessageList.jsx';
import { MessageSampleBox } from './components/MessageSampleBox.jsx';
import { ObsConnectModal } from './components/ObsConnectModal.jsx';
import { PreviewBar } from './components/PreviewBar.jsx';
import { ProfileBar } from './components/ProfileBar.jsx';
import { StylePanel } from './components/StylePanel.jsx';
import { useProfileManager } from './hooks/useProfileManager.js';

function useDesktopUpdater() {
  const [updateInfo, setUpdateInfo] = useState({ state: 'idle' });

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window?.desktopApi : null;
    if (!api?.onUpdateStatus) return undefined;
    return api.onUpdateStatus((payload) => {
      if (payload?.state) setUpdateInfo(payload);
    });
  }, []);

  const check = async () => {
    const res = await window?.desktopApi?.checkForUpdates?.();
    if (res && !res.ok && res.reason) {
      setUpdateInfo({ state: 'error', message: res.reason });
    }
  };

  return {
    updateInfo,
    hasDesktopUpdater: Boolean(typeof window !== 'undefined' && window?.desktopApi?.checkForUpdates),
    check,
    download: () => window?.desktopApi?.downloadUpdate?.(),
    install: () => window?.desktopApi?.installUpdate?.(),
  };
}

function UpdateStatusRow({ updater }) {
  if (!updater.hasDesktopUpdater) return null;
  const { state, version, percent, message } = updater.updateInfo;

  return (
    <div className="field-row" style={{ paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
      <span className="field-hint">
        {state === 'checking' && 'Checking for updates...'}
        {state === 'not-available' && 'You are on the latest version.'}
        {state === 'available' && `Update v${version} is available (user data is preserved).`}
        {state === 'downloading' && `Downloading update... ${percent || 0}%`}
        {state === 'downloaded' && `Update v${version} ready to install.`}
        {state === 'error' && (message || 'Update check unavailable offline.')}
        {state === 'idle' && 'App updates preserve your profiles & OBS setup.'}
      </span>
      {state === 'available' ? (
        <button type="button" className="btn btn-sm btn-primary" onClick={updater.download}>
          <Download size={14} /><span>Download Update</span>
        </button>
      ) : state === 'downloaded' ? (
        <button type="button" className="btn btn-sm btn-primary" onClick={updater.install}>
          <RefreshCw size={14} /><span>Restart &amp; Update</span>
        </button>
      ) : (
        <button type="button" className="btn btn-sm" disabled={state === 'checking' || state === 'downloading'} onClick={updater.check}>
          <RefreshCw size={14} /><span>Check Updates</span>
        </button>
      )}
    </div>
  );
}

function ObsSetupHintCard({ updater, onOpenObs, onOpenExport }) {
  return (
    <aside className="setup-hint-card">
      <div className="field-row">
        <strong style={{ color: 'var(--text-primary)' }}>OBS Local Overlay</strong>
        <div className="field-row-tight">
          <button type="button" className="btn btn-sm btn-primary" onClick={onOpenObs}>
            <Tv size={14} />
            <span>Add to OBS</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={onOpenExport}>Save / Export</button>
        </div>
      </div>
      <div>1. Click <strong>Add to OBS</strong> to auto-create the <span className="readout-mono">1920 x 80</span> local Browser Source in your current scene.</div>
      <div>2. Click <strong>Push Live</strong> below to update your stream overlay without refreshing OBS.</div>
      <UpdateStatusRow updater={updater} />
    </aside>
  );
}

function ActionFooter({ isDirty, hasUnsavedChanges, toastText, onSaveDraft, onPushLive }) {
  return (
    <footer className="action-footer">
      <div className="field-row-tight">
        <span className="footer-status">
          {hasUnsavedChanges
            ? 'Unsaved draft changes'
            : isDirty
              ? 'Draft saved — push when ready'
              : 'Stream overlay is up to date'}
        </span>
        {toastText && <span className="toast-badge">{toastText}</span>}
      </div>
      <div className="field-row-tight">
        <button type="button" className="btn" disabled={!hasUnsavedChanges} onClick={onSaveDraft}>
          <Save size={16} />
          <span>{hasUnsavedChanges ? 'Save Draft' : 'Saved'}</span>
        </button>
        <button type="button" className="btn btn-primary" onClick={onPushLive}>
          <Radio size={16} />
          <span>{isDirty ? 'Push Live • Unpushed' : 'Push Live'}</span>
        </button>
      </div>
    </footer>
  );
}

function LeftControlsColumn({ draftProfile, activeMsg, activeIdx, onSelectMsg, onChangeProfile, onOpenEmote }) {
  const messages = draftProfile.messages;

  if (activeMsg) {
    const patchActive = (p) => onChangeProfile({ ...draftProfile, messages: messages.map((m) => (m.id === activeMsg.id ? { ...m, ...p } : m)) });
    const deleteActive = () => { onChangeProfile({ ...draftProfile, messages: messages.filter((m) => m.id !== activeMsg.id) }); onSelectMsg(null); };
    return (
      <MessageEditorView message={activeMsg} index={activeIdx} globalOutlineWidthPx={draftProfile.readability.outlineWidthPx} onPatchMessage={patchActive} onDeleteMessage={deleteActive} onBack={() => onSelectMsg(null)} onRequestEmotePicker={onOpenEmote} />
    );
  }

  return (
    <>
      <MessageList messages={messages} randomizeMessages={draftProfile.randomizeMessages} defaultColor={draftProfile.font.defaultColor} onToggleRandomize={(randomizeMessages) => onChangeProfile({ ...draftProfile, randomizeMessages })} onChangeMessages={(next) => onChangeProfile({ ...draftProfile, messages: next })} onSelectMessage={onSelectMsg} />
      <StylePanel draftProfile={draftProfile} onChangeProfile={onChangeProfile} />
    </>
  );
}

const defaultEmotePicker = (props) => <EmotePicker {...props} />;
const defaultExportModal = (props) => <ExportModal {...props} />;

export function App({
  renderEmotePicker = defaultEmotePicker,
  renderExportModal = defaultExportModal,
}) {
  const mgr = useProfileManager();
  const updater = useDesktopUpdater();
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const [emoteCb, setEmoteCb] = useState(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isObsOpen, setIsObsOpen] = useState(false);

  useEffect(() => { setSelectedMsgId(null); }, [mgr.draftProfile.id]);

  useEffect(() => {
    if (!mgr.hasUnsavedChanges) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [mgr.hasUnsavedChanges]);

  const activeIdx = mgr.draftProfile.messages.findIndex((m) => m.id === selectedMsgId);
  const activeMsg = activeIdx >= 0 ? mgr.draftProfile.messages[activeIdx] : null;

  return (
    <div className="editor-shell">
      <ProfileBar profiles={mgr.appState.profiles} activeProfile={mgr.draftProfile} liveProfileId={mgr.liveProfileId} isDirty={mgr.isDirty} onSwitchProfile={mgr.handleSwitchProfile} onCreateProfile={mgr.handleCreateProfile} onDuplicateProfile={mgr.handleDuplicateProfile} onRenameProfile={mgr.handleRenameProfile} onDeleteProfile={mgr.handleDeleteProfile} onOpenExport={() => setIsExportOpen(true)} />
      <main className="editor-workspace">
        <div className="editor-controls-col">
          <LeftControlsColumn draftProfile={mgr.draftProfile} activeMsg={activeMsg} activeIdx={activeIdx} onSelectMsg={setSelectedMsgId} onChangeProfile={mgr.setDraftProfile} onOpenEmote={renderEmotePicker ? (cb) => setEmoteCb(() => cb) : null} />
        </div>
        <div className="editor-preview-col">
          <PreviewBar draftProfile={mgr.draftProfile} />
          {activeMsg && <MessageSampleBox draftProfile={mgr.draftProfile} message={activeMsg} index={activeIdx} />}
          <ObsSetupHintCard updater={updater} onOpenObs={() => setIsObsOpen(true)} onOpenExport={() => setIsExportOpen(true)} />
        </div>
      </main>
      <ActionFooter
        isDirty={mgr.isDirty}
        hasUnsavedChanges={mgr.hasUnsavedChanges}
        toastText={mgr.toastText}
        onSaveDraft={mgr.handleSaveDraft}
        onPushLive={mgr.handlePushLive}
      />
      {emoteCb && renderEmotePicker?.({ onSelect: (t) => { emoteCb(t); setEmoteCb(null); }, onClose: () => setEmoteCb(null) })}
      {isExportOpen && renderExportModal?.({ appState: mgr.appState, draftProfile: mgr.draftProfile, onImportState: mgr.replaceAppState, onClose: () => setIsExportOpen(false) })}
      {isObsOpen && <ObsConnectModal onClose={() => setIsObsOpen(false)} />}
    </div>
  );
}
