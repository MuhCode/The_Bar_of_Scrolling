import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Lock, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { parseMessageTokens } from '../../shared/parser.js';
import { createDefaultMessage } from '../../shared/schema.js';
import { stripMarkupToPlainText } from '../richTextModel.js';
import { Accordion } from './Accordion.jsx';

function reorderMessages(list, fromIdx, toIdx) {
  if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) return list;
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

function hasRichMarkup(text) {
  return parseMessageTokens(text).some((token) => token.type !== 'text');
}

function buildSwatchBackground(fill) {
  if (!fill) return '#e4e4e7';
  if (fill.mode === 'rainbow') return 'linear-gradient(90deg, #ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7)';
  if (fill.mode === 'solid') return fill.colors?.[0] || '#e4e4e7';
  return `linear-gradient(90deg, ${fill.colors?.[0] || '#e4e4e7'}, ${fill.colors?.[1] || '#38bdf8'})`;
}

function PlaybackModeHeader({ randomize, onToggleRandomize }) {
  return (
    <div className="field-col" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border-subtle)' }}>
      <div className="field-row">
        <span className="field-label">Message Order</span>
        <div className="segmented" role="group" aria-label="Message Order">
          <button type="button" className={`segmented-btn ${!randomize ? 'is-active' : ''}`} onClick={() => onToggleRandomize(false)}>In List Order</button>
          <button type="button" className={`segmented-btn ${randomize ? 'is-active' : ''}`} onClick={() => onToggleRandomize(true)}>Shuffle</button>
        </div>
      </div>
      <span className="field-hint">
        {randomize
          ? 'Mixes up your messages randomly without repeating the same one twice in a row. Pinned messages still show up right on time.'
          : 'Plays your messages from top to bottom in the order listed below.'}
      </span>
    </div>
  );
}

function MessageRowActions({ index, total, onEdit, onMove, onDelete }) {
  return (
    <div className="field-row-tight">
      <button type="button" className="btn btn-sm" onClick={onEdit}><SlidersHorizontal size={14} /> Edit</button>
      <button type="button" className="btn btn-icon btn-sm" title="Move Up" disabled={index === 0} onClick={() => onMove(index - 1)}><ArrowUp size={14} /></button>
      <button type="button" className="btn btn-icon btn-sm" title="Move Down" disabled={index === total - 1} onClick={() => onMove(index + 1)}><ArrowDown size={14} /></button>
      <button type="button" className="btn btn-icon btn-sm btn-danger" title="Delete Message" onClick={onDelete}><Trash2 size={14} /></button>
    </div>
  );
}

function InlineMessageTextInput({ initialText, index, onCommit, onCancel }) {
  const [draft, setDraft] = useState(initialText);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onCommit(draft);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <input
      ref={inputRef}
      type="text"
      aria-label={`Inline edit message ${index + 1}`}
      className="msg-row-inline-input"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => onCommit(draft)}
      onKeyDown={handleKeyDown}
    />
  );
}

function MessageRowItem({ msg, index, total, isEditingInline, onStartInline, onCommitInline, onCancelInline, onPatch, onEdit, onMove, onDelete, onDragStart, onDropAt }) {
  const swatchStyle = { width: 12, height: 12, borderRadius: 4, flexShrink: 0, background: buildSwatchBackground(msg.fill), border: '1px solid var(--border-strong)' };
  const isRich = hasRichMarkup(msg.text);

  return (
    <div className={`msg-row ${msg.enabled ? '' : 'is-disabled'}`} onDragOver={(e) => e.preventDefault()} onDrop={() => onDropAt(index)}>
      <span draggable onDragStart={() => onDragStart(index)} title="Drag to reorder" style={{ cursor: 'grab', display: 'inline-flex', color: 'var(--text-muted)' }}>
        <GripVertical size={16} />
      </span>
      <input type="checkbox" aria-label={`Enable message ${index + 1}`} checked={msg.enabled} onChange={(e) => onPatch({ enabled: e.target.checked })} />
      <span title={`Color style: ${msg.fill?.mode || 'solid'}`} style={swatchStyle} />
      {isEditingInline ? (
        <InlineMessageTextInput initialText={msg.text} index={index} onCommit={onCommitInline} onCancel={onCancelInline} />
      ) : (
        <button
          type="button"
          className="msg-row-preview"
          title={isRich ? 'Contains formatting or emotes — click Edit to modify' : 'Click to edit text inline'}
          onClick={isRich ? onEdit : onStartInline}
        >
          {stripMarkupToPlainText(msg.text).trim() || '(Empty message)'}
        </button>
      )}
      {isRich && (
        <span className="tag-chip msg-row-rich-badge" title="Formatted message — use Edit button to change styles or emotes">
          <Lock size={11} /> Formatted
        </span>
      )}
      {msg.cadenceEvery >= 2 && <span className="tag-chip readout-mono">Every {msg.cadenceEvery}</span>}
      {(!msg.cadenceEvery || msg.cadenceEvery < 2) && msg.weight > 1 && (
        <span className="tag-chip readout-mono">Weight {msg.weight}x</span>
      )}
      <MessageRowActions index={index} total={total} onEdit={onEdit} onMove={onMove} onDelete={onDelete} />
    </div>
  );
}

export function MessageList({ messages, randomizeMessages, defaultColor, onToggleRandomize, onChangeMessages, onSelectMessage }) {
  const [dragIdx, setDragIdx] = useState(null);
  const [inlineEditId, setInlineEditId] = useState(null);
  const enabledCount = messages.filter((m) => m.enabled).length;
  const patchMsg = (id, patch) => onChangeMessages(messages.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const handleDrop = (to) => { if (dragIdx !== null) { onChangeMessages(reorderMessages(messages, dragIdx, to)); setDragIdx(null); } };

  const handleAdd = () => {
    const fresh = createDefaultMessage('New scroll bar message', defaultColor);
    onChangeMessages([...messages, fresh]);
    setInlineEditId(fresh.id);
  };

  return (
    <Accordion title="Messages" defaultOpen={true} badge={`${enabledCount} active`}>
      <PlaybackModeHeader randomize={randomizeMessages} onToggleRandomize={onToggleRandomize} />
      <div className="field-group">
        {messages.map((msg, idx) => (
          <MessageRowItem
            key={msg.id}
            msg={msg}
            index={idx}
            total={messages.length}
            isEditingInline={inlineEditId === msg.id}
            onStartInline={() => setInlineEditId(msg.id)}
            onCommitInline={(nextText) => {
              patchMsg(msg.id, { text: nextText });
              setInlineEditId(null);
            }}
            onCancelInline={() => setInlineEditId(null)}
            onPatch={(p) => patchMsg(msg.id, p)}
            onEdit={() => onSelectMessage(msg.id)}
            onMove={(to) => onChangeMessages(reorderMessages(messages, idx, to))}
            onDelete={() => onChangeMessages(messages.filter((m) => m.id !== msg.id))}
            onDragStart={setDragIdx}
            onDropAt={handleDrop}
          />
        ))}
      </div>
      <button type="button" className="btn" style={{ width: '100%' }} onClick={handleAdd}><Plus size={16} /> Add New Message</button>
    </Accordion>
  );
}
