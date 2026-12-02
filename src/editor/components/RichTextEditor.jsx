import { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, Palette, Smile } from 'lucide-react';
import {
  applyColorOrHighlightRange,
  clearFormattingInRange,
  computeFloatingAnchor,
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

const TEXT_SWATCHES = Object.freeze(['#FFFFFF', '#38BDF8', '#FACC15', '#4ADE80', '#FB7185', '#C084FC']);
const PILL_SWATCHES = Object.freeze(['#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#0F172A']);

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
      <button type="button" className="btn btn-sm" title="Bold (Ctrl+B)" onClick={actions.bold}><strong>B</strong></button>
      <button type="button" className="btn btn-sm" title="Italic (Ctrl+I)" onClick={actions.italic}><em>I</em></button>
      <div className="rte-popover-group">
        <button type="button" className={`btn btn-sm ${activeMenu === 'fg' ? 'btn-primary' : ''}`} onClick={() => setActiveMenu(activeMenu === 'fg' ? null : 'fg')}>
          <Palette size={12} /> Word Color
        </button>
        {activeMenu === 'fg' && (
          <div className="rte-palette-popover">
            <SwatchRow swatches={TEXT_SWATCHES} customHex={customFg} onCustomHex={setCustomFg} onPick={(hex) => { actions.color(hex); setActiveMenu(null); }} />
          </div>
        )}
      </div>
      <div className="rte-popover-group">
        <button type="button" className={`btn btn-sm ${activeMenu === 'bg' ? 'btn-primary' : ''}`} onClick={() => setActiveMenu(activeMenu === 'bg' ? null : 'bg')}>
          <Highlighter size={12} /> Highlight
        </button>
        {activeMenu === 'bg' && (
          <div className="rte-palette-popover">
            <SwatchRow swatches={PILL_SWATCHES} customHex={customBg} onCustomHex={setCustomBg} onPick={(hex) => { actions.bg(hex); setActiveMenu(null); }} />
          </div>
        )}
      </div>
      <button type="button" className="btn btn-sm" title="Remove formatting from selected words" onClick={actions.clear}>
        <Eraser size={12} /> Clear
      </button>
      {onEmote && <button type="button" className="btn btn-sm" onClick={onEmote}><Smile size={12} /> Emote</button>}
    </div>
  );
}

function FloatingSelectionBar({ anchor, actions }) {
  const [mode, setMode] = useState(null);
  const [fg, setFg] = useState('#38BDF8');
  const [bg, setBg] = useState('#2563EB');
  if (!anchor) return null;
  const preventBlur = (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); };

  return (
    <div className="rte-floating-bar" role="toolbar" aria-label="Quick Selection Styles" style={{ top: `${anchor.top}px`, left: `${anchor.left}px` }} onMouseDown={preventBlur}>
      <button type="button" className="btn btn-sm" onClick={actions.bold}><strong>B</strong></button>
      <button type="button" className="btn btn-sm" onClick={actions.italic}><em>I</em></button>
      <span className="rte-divider" />
      <button type="button" className={`btn btn-sm ${mode === 'fg' ? 'btn-primary' : ''}`} onClick={() => setMode(mode === 'fg' ? null : 'fg')}><Palette size={12} /> Color</button>
      <button type="button" className={`btn btn-sm ${mode === 'bg' ? 'btn-primary' : ''}`} onClick={() => setMode(mode === 'bg' ? null : 'bg')}><Highlighter size={12} /> Pill</button>
      <button type="button" className="btn btn-sm" title="Clear formatting" onClick={actions.clear}><Eraser size={12} /></button>
      {mode === 'fg' && <SwatchRow swatches={TEXT_SWATCHES} customHex={fg} onCustomHex={setFg} onPick={actions.color} />}
      {mode === 'bg' && <SwatchRow swatches={PILL_SWATCHES} customHex={bg} onCustomHex={setBg} onPick={actions.bg} />}
    </div>
  );
}

function useVisualEditorController(value, onChange) {
  const wrapRef = useRef(null);
  const editorRef = useRef(null);
  const lastMarkupRef = useRef(null);
  const savedRangeRef = useRef(null);
  const [anchor, setAnchor] = useState(null);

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

  const refreshSelection = useCallback(() => {
    const live = editorRef.current ? getValidEditorRange(editorRef.current, null) : null;
    if (live && !live.collapsed && wrapRef.current) {
      savedRangeRef.current = live.cloneRange();
      setAnchor(computeFloatingAnchor(editorRef.current, wrapRef.current));
    } else setAnchor(null);
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', refreshSelection);
    return () => document.removeEventListener('selectionchange', refreshSelection);
  }, [refreshSelection]);
  const runCmd = (fn) => {
    const next = fn(editorRef.current, savedRangeRef.current);
    if (next) savedRangeRef.current = next.cloneRange();
    syncToParent();
    refreshSelection();
  };
  return { wrapRef, editorRef, lastMarkupRef, anchor, syncToParent, refreshSelection, runCmd };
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
    <div ref={ctrl.wrapRef} className="rte-visual-wrap">
      <FloatingSelectionBar anchor={ctrl.anchor} actions={actions} />
      <FormatActionButtons activeMenu={topMenu} setActiveMenu={setTopMenu} actions={actions} onEmote={onRequestEmotePicker ? handleEmote : null} />
      <div ref={ctrl.editorRef} role="textbox" aria-label="Message Text" contentEditable suppressContentEditableWarning className="rte-visual-box" data-placeholder="Type your message here... Highlight any word to bold, color, or highlight it." onInput={ctrl.syncToParent} onKeyUp={ctrl.refreshSelection} onMouseUp={ctrl.refreshSelection} onKeyDown={onKeyDown} onPaste={onPaste} />
      <span className="field-hint">Highlight any words to pop up quick colors &amp; pill highlights, or press Ctrl+B / Ctrl+I.</span>
    </div>
  );
}
