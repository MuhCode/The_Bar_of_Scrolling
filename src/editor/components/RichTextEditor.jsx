import { useRef, useState } from 'react';
import { Smile } from 'lucide-react';

export function wrapTextSelection(text, start, end, prefix, suffix = prefix) {
  const selected = text.slice(start, end);
  const nextText = `${text.slice(0, start)}${prefix}${selected}${suffix}${text.slice(end)}`;
  return {
    nextText,
    nextStart: start + prefix.length,
    nextEnd: end + prefix.length,
  };
}

export function insertTextAtCursor(text, start, end, snippet) {
  const nextText = `${text.slice(0, start)}${snippet}${text.slice(end)}`;
  const cursor = start + snippet.length;
  return { nextText, nextStart: cursor, nextEnd: cursor };
}

function LabeledColorTagButton({ label, color, onColor, onApply }) {
  return (
    <div className="input-color-labeled">
      <input
        type="color"
        aria-label={`${label} Swatch`}
        className="input-color"
        value={color}
        onChange={(e) => onColor(e.target.value)}
      />
      <button type="button" className="btn btn-sm" onClick={onApply}>
        {label}
      </button>
    </div>
  );
}

function RichTextToolbar({ inlineColor, pillColor, onInlineColor, onPillColor, onWrap, onEmoteClick }) {
  return (
    <div className="rte-toolbar">
      <button type="button" className="btn btn-sm" onClick={() => onWrap('**', '**')}>
        <strong>B</strong> Bold
      </button>
      <button type="button" className="btn btn-sm" onClick={() => onWrap('*', '*')}>
        <em>I</em> Italic
      </button>
      <LabeledColorTagButton
        label="Word Color"
        color={inlineColor}
        onColor={onInlineColor}
        onApply={() => onWrap(`[color:${inlineColor}]`, '[/color]')}
      />
      <LabeledColorTagButton
        label="Highlight Box"
        color={pillColor}
        onColor={onPillColor}
        onApply={() => onWrap(`[bg:${pillColor}]`, '[/bg]')}
      />
      {onEmoteClick && (
        <button type="button" className="btn btn-sm" onClick={onEmoteClick}>
          <Smile size={12} /> Insert Emote
        </button>
      )}
    </div>
  );
}

function useSelectionActions(textareaRef, value, onChange, onRequestEmotePicker) {
  const commitEdit = ({ nextText, nextStart, nextEnd }) => {
    onChange(nextText);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextStart, nextEnd);
    });
  };
  const offsets = () => {
    const el = textareaRef.current;
    return [el ? el.selectionStart : value.length, el ? el.selectionEnd : value.length];
  };
  return {
    handleWrap: (pre, suf) => commitEdit(wrapTextSelection(value, ...offsets(), pre, suf)),
    handleEmote: () => {
      const [s, e] = offsets();
      onRequestEmotePicker?.((tag) => commitEdit(insertTextAtCursor(value, s, e, tag)));
    },
  };
}

export function RichTextEditor({ value, onChange, onRequestEmotePicker }) {
  const textareaRef = useRef(null);
  const [inlineColor, setInlineColor] = useState('#38BDF8');
  const [pillColor, setPillColor] = useState('#2563EB');
  const { handleWrap, handleEmote } = useSelectionActions(
    textareaRef,
    value,
    onChange,
    onRequestEmotePicker,
  );

  return (
    <div className="field-col">
      <RichTextToolbar
        inlineColor={inlineColor}
        pillColor={pillColor}
        onInlineColor={setInlineColor}
        onPillColor={setPillColor}
        onWrap={handleWrap}
        onEmoteClick={onRequestEmotePicker ? handleEmote : null}
      />
      <textarea
        ref={textareaRef}
        aria-label="Message Text"
        className="rte-textarea"
        rows={3}
        value={value}
        placeholder="Type message text... Select words above to wrap in Bold, Word Color, or Highlight Box."
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
