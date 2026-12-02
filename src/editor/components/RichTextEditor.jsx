import { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, Palette, Smile } from 'lucide-react';
import {
  applyColorOrHighlightRange,
  clearFormattingInRange,
  getValidEditorRange,
  toggleBoldOrItalic,
} from '../richTextCommands.js';
import {
  insertTextAtCursor,
  populateEditorDom,
  serializeEditorDom,
  wrapTextSelection,
} from '../richTextModel.js';

export { insertTextAtCursor, wrapTextSelection };

const TEXT_SWATCHES = Object.freeze(['#E4E4E7', '#38BDF8', '#FACC15', '#4ADE80', '#FB7185', '#C084FC']);
const PILL_SWATCHES = Object.freeze(['#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#27272A']);

function SwatchRow({ swatches, customHex, onCustomHex, onPick }) {
  return (
    <div className="rte-swatch-group">
      {swatches.map((hex) => (
        <button key={hex} type="button" className="rte-dot" title={hex} style={{ background: hex }} onClick={() => onPick(hex)} />
      ))}
      <input
        type="color"
        aria-label="Custom Color"
        className="input-color"
        value={customHex}
        onChange={(e) => { onCustomHex(e.target.value); onPick(e.target.value); }}
      />
    </div>
  );
}

function FormatActionButtons({ activeMenu, setActiveMenu, actions, onEmote }) {
  const preventBlur = (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); };
  const [customFg, setCustomFg] = useState('#38BDF8');
  const [customBg, setCustomBg] = useState('#2563EB');

  return (
    <div className="rte-toolbar" onMouseDown={preventBlur}>
      <button type="button" className="btn btn-sm" title="Bold (Ctrl+B)" onClick={actions.bold}><strong>B</strong> Bold</button>
      <button type="button" className="btn btn-sm" title="Italic (Ctrl+I)" onClick={actions.italic}><em>I</em> Italic</button>
      <div className="rte-popover-group">
        <button type="button" className={`btn btn-sm ${activeMenu === 'fg' ? 'btn-active-tab' : ''}`} onClick={() => setActiveMenu(activeMenu === 'fg' ? null : 'fg')}>
          <Palette size={14} /> Word Color
        </button>
        {activeMenu === 'fg' && (
          <div className="rte-palette-popover">
            <SwatchRow swatches={TEXT_SWATCHES} customHex={customFg} onCustomHex={setCustomFg} onPick={(hex) => { actions.color(hex); setActiveMenu(null); }} />
          </div>
        )}
      </div>
      <div className="rte-popover-group">
        <button type="button" className={`btn btn-sm ${activeMenu === 'bg' ? 'btn-active-tab' : ''}`} onClick={() => setActiveMenu(activeMenu === 'bg' ? null : 'bg')}>
          <Highlighter size={14} /> Highlight
        </button>
        {activeMenu === 'bg' && (
          <div className="rte-palette-popover">
            <SwatchRow swatches={PILL_SWATCHES} customHex={customBg} onCustomHex={setCustomBg} onPick={(hex) => { actions.bg(hex); setActiveMenu(null); }} />
          </div>
        )}
      </div>
      <button type="button" className="btn btn-sm" title="Remove formatting from selected words" onClick={actions.clear}>
        <Eraser size={14} /> Clear
      </button>
      {onEmote && <button type="button" className="btn btn-sm" onClick={onEmote}><Smile size={14} /> Emote</button>}
    </div>
  );
}

function useVisualEditorController(value, onChange) {
  const editorRef = useRef(null);
  const lastMarkupRef = useRef(null);
  const savedRangeRef = useRef(null);

  useEffect(() => {
    if (!editorRef.current || value === lastMarkupRef.current) return;
    populateEditorDom(editorRef.current, value);
    lastMarkupRef.current = value;
  }, [value]);

  const syncToParent = useCallback(() => {
    if (!editorRef.current) return;
    lastMarkupRef.current = serializeEditorDom(editorRef.current);
    onChange(lastMarkupRef.current);
  }, [onChange]);

  const rememberSelection = useCallback(() => {
    const live = editorRef.current ? getValidEditorRange(editorRef.current, null) : null;
    if (live && !live.collapsed) {
      savedRangeRef.current = live.cloneRange();
    }
  }, []);

  const runCmd = (fn) => {
    const next = fn(editorRef.current, savedRangeRef.current);
    if (next) savedRangeRef.current = next.cloneRange();
    syncToParent();
  };

  return { editorRef, lastMarkupRef, syncToParent, rememberSelection, runCmd };
}

function bindEditorKeyboardAndPaste(ctrl) {
  const onKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.execCommand?.('insertText', false, ' ');
      ctrl.syncToParent();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      ctrl.runCmd((el, r) => toggleBoldOrItalic(el, r, 'bold'));
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'i' || e.key === 'I')) {
      e.preventDefault();
      ctrl.runCmd((el, r) => toggleBoldOrItalic(el, r, 'italic'));
    }
  };
  const onPaste = (e) => {
    e.preventDefault();
    const plain = (e.clipboardData?.getData('text/plain') || '').replace(/[\r\n]+/g, ' ');
    document.execCommand?.('insertText', false, plain);
    ctrl.syncToParent();
  };
  return { onKeyDown, onPaste };
}

export function RichTextEditor({ value, onChange, onRequestEmotePicker }) {
  const [topMenu, setTopMenu] = useState(null);
  const ctrl = useVisualEditorController(value, onChange);
  const { onKeyDown, onPaste } = bindEditorKeyboardAndPaste(ctrl);
  const actions = {
    bold: () => ctrl.runCmd((el, r) => toggleBoldOrItalic(el, r, 'bold')),
    italic: () => ctrl.runCmd((el, r) => toggleBoldOrItalic(el, r, 'italic')),
    color: (hex) => ctrl.runCmd((el, r) => applyColorOrHighlightRange(el, r, 'color', hex)),
    bg: (hex) => ctrl.runCmd((el, r) => applyColorOrHighlightRange(el, r, 'bg', hex)),
    clear: () => ctrl.runCmd(clearFormattingInRange),
  };
  const handleEmote = () => onRequestEmotePicker?.((tag) => {
    const next = `${ctrl.lastMarkupRef.current || ''}${tag}`;
    ctrl.lastMarkupRef.current = null;
    onChange(next);
  });

  return (
    <div className="rte-visual-wrap">
      <FormatActionButtons activeMenu={topMenu} setActiveMenu={setTopMenu} actions={actions} onEmote={onRequestEmotePicker ? handleEmote : null} />
      <div ref={ctrl.editorRef} role="textbox" aria-label="Message Text" contentEditable suppressContentEditableWarning className="rte-visual-box" data-placeholder="Type your message here... Select words and use the buttons above to style them." onInput={ctrl.syncToParent} onKeyUp={ctrl.rememberSelection} onMouseUp={ctrl.rememberSelection} onKeyDown={onKeyDown} onPaste={onPaste} />
    </div>
  );
}
