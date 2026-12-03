import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';
import { EmotePicker } from './components/EmotePicker.jsx';
import { ExportModal } from './components/ExportModal.jsx';
import { MessageEditorView } from './components/MessageEditorView.jsx';
import { MessageList } from './components/MessageList.jsx';
import { MessageSampleBox } from './components/MessageSampleBox.jsx';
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
      <div className="field-row">
        <strong style={{ color: 'var(--text-primary)' }}>OBS Quick Setup</strong>
        <button type="button" className="btn btn-sm" onClick={onOpenExport}>Export &amp; Links</button>
      </div>
      <div>1. Add <strong>Browser Source</strong> (<span className="readout-mono">1920 x 80</span>) pointing to <code className="readout-mono">{tickerUrl}</code></div>
      <div>2. Dock this editor via <strong>Docks &rarr; Custom Browser Docks</strong> and click <strong>Push Live</strong>.</div>
    </aside>
  );
}

function ActionFooter({ isDirty, toastText, onPushLive }) {
  return (
    <footer className="action-footer">
      <div className="field-row-tight">
        <span className="footer-status">
          {isDirty ? 'Draft modified — push when ready' : 'Stream overlay is up to date'}
        </span>
        {toastText && <span className="toast-badge">{toastText}</span>}
      </div>
      <button type="button" className="btn btn-primary" onClick={onPushLive}>
        <Radio size={16} />
        <span>{isDirty ? 'Push Live • Unsaved' : 'Push Live'}</span>
      </button>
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
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const [emoteCb, setEmoteCb] = useState(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  useEffect(() => { setSelectedMsgId(null); }, [mgr.draftProfile.id]);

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
          <ObsSetupHintCard onOpenExport={() => setIsExportOpen(true)} />
        </div>
      </main>
      <ActionFooter isDirty={mgr.isDirty} toastText={mgr.toastText} onPushLive={mgr.handlePushLive} />
      {emoteCb && renderEmotePicker?.({ onSelect: (t) => { emoteCb(t); setEmoteCb(null); }, onClose: () => setEmoteCb(null) })}
      {isExportOpen && renderExportModal?.({ appState: mgr.appState, draftProfile: mgr.draftProfile, onImportState: mgr.replaceAppState, onClose: () => setIsExportOpen(false) })}
    </div>
  );
}
