import { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, Palette, Smile } from 'lucide-react';
import {
  applyColorOrHighlightRange,
  clearFormattingInRange,
  getEditorSelectionOffsets,
  toggleBoldOrItalic,
} from '../richTextCommands.js';
import {
  insertTextAtCursor,
  populateEditorDom,
  serializeEditorDom,
  wrapTextSelection,
} from '../richTextModel.js';
import { InlineColorDrawer } from './ColorPicker.jsx';

export { insertTextAtCursor, wrapTextSelection };

const TEXT_SWATCHES = Object.freeze(['#E4E4E7', '#38BDF8', '#FACC15', '#4ADE80', '#FB7185', '#C084FC']);
const PILL_SWATCHES = Object.freeze(['#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#27272A']);

function FormatToolbarRow({ activeMenu, setActiveMenu, onBold, onItalic, onClear, onEmote }) {
  const preventBlur = (e) => e.preventDefault();

  return (
    <div className="rte-toolbar" onMouseDown={preventBlur}>
      <button type="button" className="btn btn-sm" title="Bold (Ctrl+B)" onClick={onBold}>
        <strong>B</strong> Bold
      </button>
      <button type="button" className="btn btn-sm" title="Italic (Ctrl+I)" onClick={onItalic}>
        <em>I</em> Italic
      </button>
      <button
        type="button"
        className={`btn btn-sm ${activeMenu === 'fg' ? 'btn-active-tab' : ''}`}
        onClick={() => setActiveMenu(activeMenu === 'fg' ? null : 'fg')}
      >
        <Palette size={14} /> Word Color
      </button>
      <button
        type="button"
        className={`btn btn-sm ${activeMenu === 'bg' ? 'btn-active-tab' : ''}`}
        onClick={() => setActiveMenu(activeMenu === 'bg' ? null : 'bg')}
      >
        <Highlighter size={14} /> Highlight
      </button>
      <button type="button" className="btn btn-sm" title="Remove formatting from selected words" onClick={onClear}>
        <Eraser size={14} /> Clear
      </button>
      {onEmote && (
        <button type="button" className="btn btn-sm" onClick={onEmote}>
          <Smile size={14} /> Emote
        </button>
      )}
    </div>
  );
}

function useVisualEditorController(value, onChange) {
  const editorRef = useRef(null);
  const lastMarkupRef = useRef(null);
  const savedOffsetsRef = useRef(null);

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

  const captureSelection = useCallback(() => {
    if (!editorRef.current) return;
    const offsets = getEditorSelectionOffsets(editorRef.current);
    if (offsets && offsets.end > offsets.start) {
      savedOffsetsRef.current = offsets;
    }
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', captureSelection);
    return () => document.removeEventListener('selectionchange', captureSelection);
  }, [captureSelection]);

  const runCmd = (fn) => {
    const next = fn(editorRef.current, savedOffsetsRef.current);
    if (next) savedOffsetsRef.current = next;
    syncToParent();
  };

  return { editorRef, lastMarkupRef, syncToParent, captureSelection, runCmd };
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
      ctrl.runCmd((el, sel) => toggleBoldOrItalic(el, sel, 'bold'));
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'i' || e.key === 'I')) {
      e.preventDefault();
      ctrl.runCmd((el, sel) => toggleBoldOrItalic(el, sel, 'italic'));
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
  const [activeMenu, setActiveMenu] = useState(null);
  const [fgColor, setFgColor] = useState('#38BDF8');
  const [bgColor, setBgColor] = useState('#2563EB');
  const ctrl = useVisualEditorController(value, onChange);
  const { onKeyDown, onPaste } = bindEditorKeyboardAndPaste(ctrl);

  const handleEmote = () => onRequestEmotePicker?.((tag) => {
    const next = `${ctrl.lastMarkupRef.current || ''}${tag}`;
    ctrl.lastMarkupRef.current = null;
    onChange(next);
  });

  return (
    <div className="rte-visual-wrap">
      <FormatToolbarRow
        activeMenu={activeMenu}
        setActiveMenu={setActiveMenu}
        onBold={() => ctrl.runCmd((el, s) => toggleBoldOrItalic(el, s, 'bold'))}
        onItalic={() => ctrl.runCmd((el, s) => toggleBoldOrItalic(el, s, 'italic'))}
        onClear={() => ctrl.runCmd(clearFormattingInRange)}
        onEmote={onRequestEmotePicker ? handleEmote : null}
      />
      {activeMenu === 'fg' && (
        <InlineColorDrawer title="Selected Word Color" value={fgColor} swatches={TEXT_SWATCHES} onChange={(hex) => { setFgColor(hex); ctrl.runCmd((el, s) => applyColorOrHighlightRange(el, s, 'color', hex)); }} onClose={() => setActiveMenu(null)} />
      )}
      {activeMenu === 'bg' && (
        <InlineColorDrawer title="Selected Highlight Pill" value={bgColor} swatches={PILL_SWATCHES} onChange={(hex) => { setBgColor(hex); ctrl.runCmd((el, s) => applyColorOrHighlightRange(el, s, 'bg', hex)); }} onClose={() => setActiveMenu(null)} />
      )}
      <div ref={ctrl.editorRef} role="textbox" aria-label="Message Text" contentEditable suppressContentEditableWarning className="rte-visual-box" data-placeholder="Type your message here... Select words and use the buttons above to style them." onInput={ctrl.syncToParent} onKeyUp={ctrl.captureSelection} onMouseUp={ctrl.captureSelection} onKeyDown={onKeyDown} onPaste={onPaste} />
    </div>
  );
}
