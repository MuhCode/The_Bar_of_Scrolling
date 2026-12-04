import { useEffect, useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { OutlineEditorFields, PaintEditorFields } from './PaintControls.jsx';
import { RichTextEditor } from './RichTextEditor.jsx';

function SectionBanner({ tag, title, description }) {
  return (
    <div className="field-col">
      <div className="field-row-tight">
        <span className="tag-chip">{tag}</span>
        <strong style={{ fontSize: 14 }}>{title}</strong>
      </div>
      <span className="field-hint">{description}</span>
    </div>
  );
}

function InspectorHeaderBar({ index, enabled, onToggleEnabled, onBack, onDelete }) {
  return (
    <div className="inspector-topbar">
      <button type="button" className="btn btn-sm" onClick={onBack}>
        <ArrowLeft size={16} /> Back to Messages
      </button>
      <strong className="field-row-tight">
        <span>Editing Message</span>
        <span className="readout-mono">#{index + 1}</span>
      </strong>
      <div className="field-row-tight">
        <label className="field-row-tight" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={enabled} onChange={(e) => onToggleEnabled(e.target.checked)} />
          <span>Show on Stream</span>
        </label>
        <button type="button" className="btn btn-icon btn-sm btn-danger" title="Delete this message" onClick={onDelete}>
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

function ShuffleWeightControl({ weight, onChangeWeight }) {
  const safeWeight = Math.max(1, Math.min(10, Math.round(Number(weight) || 1)));
  return (
    <div className="field-col" style={{ paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
      <div className="field-row">
        <span className="field-label">Shuffle Weight</span>
        <span className="readout-mono">{safeWeight}x</span>
      </div>
      <input
        type="range"
        aria-label="Shuffle Weight"
        className="input-range"
        min={1}
        max={10}
        step={1}
        value={safeWeight}
        onChange={(e) => onChangeWeight(Number(e.target.value))}
      />
      <span className="field-hint">
        When Shuffle is enabled, higher weight makes this message appear more often in the mix (e.g. 3x = three times as often).
      </span>
    </div>
  );
}

function CadenceScheduleSection({ cadenceEvery, weight, onChangeCadence, onChangeWeight }) {
  const isPinned = cadenceEvery >= 2;
  const [draft, setDraft] = useState(() => String(isPinned ? cadenceEvery : 3));

  useEffect(() => {
    if (cadenceEvery >= 2) setDraft(String(cadenceEvery));
  }, [cadenceEvery]);

  const handleInput = (raw) => {
    setDraft(raw);
    const num = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(num) && num >= 2 && num <= 50) {
      onChangeCadence(Math.round(num));
    }
  };
  const handleBlur = () => {
    const clamped = Math.min(50, Math.max(2, Math.round(Number(draft) || 2)));
    setDraft(String(clamped));
    onChangeCadence(clamped);
  };

  return (
    <div className="inspector-section">
      <SectionBanner
        tag="Repeat Timing"
        title="How Often This Message Shows Up"
        description="Leave in normal rotation, or pin this message so it pops up every few messages (great for Discord or sponsor reminders)."
      />
      <div className="field-group">
        <div className="segmented">
          <button type="button" className={`segmented-btn ${!isPinned ? 'is-active' : ''}`} onClick={() => onChangeCadence(0)}>Normal Rotation</button>
          <button type="button" className={`segmented-btn ${isPinned ? 'is-active' : ''}`} onClick={() => onChangeCadence(3)}>Pin Every Few Messages</button>
        </div>
        {isPinned && (
          <div className="field-row-tight">
            <span className="field-label">Show every</span>
            <input type="number" aria-label="Repeat Every N Messages" className="input-number readout-mono" style={{ width: 64 }} min={2} max={50} value={draft} onChange={(e) => handleInput(e.target.value)} onBlur={handleBlur} />
            <span className="field-label">messages</span>
          </div>
        )}
        {!isPinned && <ShuffleWeightControl weight={weight} onChangeWeight={onChangeWeight} />}
      </div>
    </div>
  );
}

export function MessageEditorView({
  message,
  index,
  globalOutlineWidthPx,
  onPatchMessage,
  onDeleteMessage,
  onBack,
  onRequestEmotePicker,
}) {
  return (
    <section className="inspector-panel" aria-label="Single Message Editor">
      <InspectorHeaderBar index={index} enabled={message.enabled} onToggleEnabled={(enabled) => onPatchMessage({ enabled })} onBack={onBack} onDelete={onDeleteMessage} />
      <div className="inspector-section">
        <SectionBanner
          tag="Message Text"
          title="What This Message Says"
          description="Type naturally below—no code tags needed. Select any words and use the buttons right above the box to bold, color, or highlight them."
        />
        <RichTextEditor value={message.text} onChange={(text) => onPatchMessage({ text })} onRequestEmotePicker={onRequestEmotePicker} />
      </div>
      <CadenceScheduleSection
        cadenceEvery={message.cadenceEvery}
        weight={message.weight}
        onChangeCadence={(cadenceEvery) => onPatchMessage({ cadenceEvery })}
        onChangeWeight={(weight) => onPatchMessage({ weight })}
      />
      <div className="inspector-section">
        <SectionBanner
          tag="Letter Color"
          title="Main Text Color"
          description="Changes the color inside the letters for this message—choose one solid color, a blend, or a moving color effect."
        />
        <PaintEditorFields paint={message.fill} onChange={(fill) => onPatchMessage({ fill })} />
      </div>
      <div className="inspector-section">
        <SectionBanner
          tag="Letter Outline"
          title="Border Around Letters"
          description="Adds a border around each letter so it stays readable over bright games. (Outline thickness is shared across all messages.)"
        />
        <OutlineEditorFields outline={message.outline} globalWidthPx={globalOutlineWidthPx} onChange={(outline) => onPatchMessage({ outline })} />
      </div>
    </section>
  );
}
