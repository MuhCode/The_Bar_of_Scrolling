import { useRef, useState } from 'react';
import { Bold, Highlighter, Italic, Palette, Smile } from 'lucide-react';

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

function ColorSwatchAction({ label, buttonTitle, color, onColor, onApply, children }) {
  return (
    <>
      <input
        type="color"
        aria-label={label}
        className="input-color"
        style={{ width: 22, height: 24 }}
        value={color}
        onChange={(e) => onColor(e.target.value)}
      />
      <button type="button" className="btn btn-icon" title={buttonTitle} onClick={onApply}>
        {children}
      </button>
    </>
  );
}

function RichTextToolbar({ inlineColor, pillColor, onInlineColor, onPillColor, onWrap, onEmoteClick }) {
  return (
    <div className="rte-toolbar">
      <button type="button" className="btn btn-icon" title="Bold (**)" onClick={() => onWrap('**', '**')}>
        <Bold size={13} />
      </button>
      <button type="button" className="btn btn-icon" title="Italic (*)" onClick={() => onWrap('*', '*')}>
        <Italic size={13} />
      </button>
      <ColorSwatchAction label="Inline Text Color" buttonTitle="Wrap Inline Color" color={inlineColor} onColor={onInlineColor} onApply={() => onWrap(`[color:${inlineColor}]`, '[/color]')}>
        <Palette size={13} />
      </ColorSwatchAction>
      <ColorSwatchAction label="Highlight Pill Color" buttonTitle="Wrap Highlight Pill" color={pillColor} onColor={onPillColor} onApply={() => onWrap(`[bg:${pillColor}]`, '[/bg]')}>
        <Highlighter size={13} />
      </ColorSwatchAction>
      {onEmoteClick && (
        <button type="button" className="btn" style={{ padding: '3px 7px', fontSize: 11 }} onClick={onEmoteClick}>
          <Smile size={13} /> Emote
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
        rows={2}
        value={value}
        placeholder="Enter scrolling message..."
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
