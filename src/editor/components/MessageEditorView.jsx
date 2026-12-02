import { ArrowLeft, Trash2 } from 'lucide-react';
import { OutlineEditorFields, PaintEditorFields } from './PaintControls.jsx';
import { RichTextEditor } from './RichTextEditor.jsx';

function SectionBanner({ tag, title, description }) {
  return (
    <div className="field-col" style={{ gap: 2 }}>
      <div className="field-row" style={{ justifyContent: 'flex-start', gap: 6 }}>
        <span className="tag-chip">{tag}</span>
        <strong style={{ fontSize: 12.5 }}>{title}</strong>
      </div>
      <span className="field-hint">{description}</span>
    </div>
  );
}

function CadenceScheduleSection({ cadenceEvery, onChangeCadence }) {
  const isPinned = cadenceEvery >= 2;

  return (
    <div className="inspector-section">
      <SectionBanner
        tag="Schedule Rule"
        title="When This Message Plays"
        description="Keep in the standard rotation/shuffle pool, or pin it to appear every Nth message."
      />
      <div className="field-row">
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${!isPinned ? 'is-active' : ''}`}
            onClick={() => onChangeCadence(0)}
          >
            Standard Pool
          </button>
          <button
            type="button"
            className={`segmented-btn ${isPinned ? 'is-active' : ''}`}
            onClick={() => onChangeCadence(3)}
          >
            Every N Messages
          </button>
        </div>

        {isPinned && (
          <div className="field-row" style={{ gap: 6 }}>
            <span className="field-label">Every</span>
            <input
              type="number"
              aria-label="Repeat Every N Messages"
              className="input-number"
              style={{ width: 64 }}
              min={2}
              max={50}
              value={cadenceEvery}
              onChange={(e) => onChangeCadence(Math.max(2, Number(e.target.value) || 2))}
            />
            <span className="field-label">msgs</span>
          </div>
        )}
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
      <div className="inspector-topbar">
        <button type="button" className="btn btn-sm" onClick={onBack}>
          <ArrowLeft size={13} /> Back to Messages
        </button>
        <strong>Message #{index + 1}</strong>
        <div className="field-row" style={{ gap: 6 }}>
          <label className="field-row" style={{ gap: 5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={message.enabled}
              onChange={(e) => onPatchMessage({ enabled: e.target.checked })}
            />
            <span>Enabled</span>
          </label>
          <button
            type="button"
            className="btn btn-icon btn-sm btn-danger"
            title="Delete this message"
            onClick={onDeleteMessage}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="inspector-section">
        <SectionBanner
          tag="Text Content"
          title="Message Copy & Inline Tags"
          description="Highlight specific words below and click a toolbar tag to bold, recolor, or box just those words."
        />
        <RichTextEditor
          value={message.text}
          onChange={(text) => onPatchMessage({ text })}
          onRequestEmotePicker={onRequestEmotePicker}
        />
      </div>

      <CadenceScheduleSection
        cadenceEvery={message.cadenceEvery}
        onChangeCadence={(cadenceEvery) => onPatchMessage({ cadenceEvery })}
      />

      <div className="inspector-section">
        <SectionBanner
          tag="Text Fill"
          title="Inside Letter Color"
          description="Sets the main fill color, static gradient, or animated color shift across this message."
        />
        <PaintEditorFields
          paint={message.fill}
          onChange={(fill) => onPatchMessage({ fill })}
        />
      </div>

      <div className="inspector-section">
        <SectionBanner
          tag="Text Border"
          title="Letter Outline Color"
          description="Sets this message's edge stroke color or color pulse. Stroke thickness stays shared in Global Readability."
        />
        <OutlineEditorFields
          outline={message.outline}
          globalWidthPx={globalOutlineWidthPx}
          onChange={(outline) => onPatchMessage({ outline })}
        />
      </div>
    </section>
  );
}
