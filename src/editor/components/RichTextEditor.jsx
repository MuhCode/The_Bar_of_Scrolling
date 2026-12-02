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

function RichTextToolbar({
  inlineColor,
  pillColor,
  onInlineColor,
  onPillColor,
  onWrap,
  onEmoteClick,
}) {
  return (
    <div className="rte-toolbar">
      <button type="button" className="btn btn-icon" title="Bold (**)" onClick={() => onWrap('**', '**')}>
        <Bold size={13} />
      </button>
      <button type="button" className="btn btn-icon" title="Italic (*)" onClick={() => onWrap('*', '*')}>
        <Italic size={13} />
      </button>
      <input
        type="color"
        aria-label="Inline Text Color"
        className="input-color"
        style={{ width: 22, height: 24 }}
        value={inlineColor}
        onChange={(e) => onInlineColor(e.target.value)}
      />
      <button
        type="button"
        className="btn btn-icon"
        title="Wrap Inline Color"
        onClick={() => onWrap(`[color:${inlineColor}]`, '[/color]')}
      >
        <Palette size={13} />
      </button>
      <input
        type="color"
        aria-label="Highlight Pill Color"
        className="input-color"
        style={{ width: 22, height: 24 }}
        value={pillColor}
        onChange={(e) => onPillColor(e.target.value)}
      />
      <button
        type="button"
        className="btn btn-icon"
        title="Wrap Highlight Pill"
        onClick={() => onWrap(`[bg:${pillColor}]`, '[/bg]')}
      >
        <Highlighter size={13} />
      </button>
      {onEmoteClick && (
        <button type="button" className="btn" style={{ padding: '3px 7px', fontSize: 11 }} onClick={onEmoteClick}>
          <Smile size={13} /> Emote
        </button>
      )}
    </div>
  );
}

export function RichTextEditor({ value, onChange, onRequestEmotePicker }) {
  const textareaRef = useRef(null);
  const [inlineColor, setInlineColor] = useState('#38BDF8');
  const [pillColor, setPillColor] = useState('#2563EB');

  const commitEdit = ({ nextText, nextStart, nextEnd }) => {
    onChange(nextText);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextStart, nextEnd);
    });
  };

  const handleWrap = (prefix, suffix) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    commitEdit(wrapTextSelection(value, start, end, prefix, suffix));
  };

  const handleOpenEmote = () => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    onRequestEmotePicker?.((emoteTag) =>
      commitEdit(insertTextAtCursor(value, start, end, emoteTag)),
    );
  };

  return (
    <div className="field-col">
      <RichTextToolbar
        inlineColor={inlineColor}
        pillColor={pillColor}
        onInlineColor={setInlineColor}
        onPillColor={setPillColor}
        onWrap={handleWrap}
        onEmoteClick={onRequestEmotePicker ? handleOpenEmote : null}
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
