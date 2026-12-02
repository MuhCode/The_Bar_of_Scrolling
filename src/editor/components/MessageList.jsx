import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { createDefaultMessage } from '../../shared/schema.js';
import { Accordion } from './Accordion.jsx';

function reorderMessages(list, fromIdx, toIdx) {
  if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) return list;
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

function buildSwatchBackground(fill) {
  if (!fill) return '#ffffff';
  if (fill.mode === 'rainbow') {
    return 'linear-gradient(90deg, #ff4d4d, #facc15, #4ade80, #38bdf8, #a855f7)';
  }
  if (fill.mode === 'solid') return fill.colors?.[0] || '#ffffff';
  return `linear-gradient(90deg, ${fill.colors?.[0] || '#fff'}, ${fill.colors?.[1] || '#38bdf8'})`;
}

function PlaybackModeHeader({ randomize, onToggleRandomize }) {
  return (
    <div className="field-col" style={{ paddingBottom: 6, borderBottom: '1px solid var(--border-subtle)' }}>
      <div className="field-row">
        <span className="field-label">Playback Order</span>
        <div className="segmented" role="group" aria-label="Playback Order">
          <button
            type="button"
            className={`segmented-btn ${!randomize ? 'is-active' : ''}`}
            onClick={() => onToggleRandomize(false)}
          >
            In Order
          </button>
          <button
            type="button"
            className={`segmented-btn ${randomize ? 'is-active' : ''}`}
            onClick={() => onToggleRandomize(true)}
          >
            Shuffle
          </button>
        </div>
      </div>
      <span className="field-hint">
        {randomize
          ? 'Shuffles standard messages with no back-to-back repeats; "Every N" items still fire on schedule.'
          : 'Plays messages top-to-bottom; "Every N" items still fire on their exact interval.'}
      </span>
    </div>
  );
}

function MessageRowActions({ index, total, onEdit, onMove, onDelete }) {
  return (
    <div className="field-row" style={{ gap: 3 }}>
      <button type="button" className="btn btn-sm" onClick={onEdit}>
        <SlidersHorizontal size={12} /> Edit
      </button>
      <button type="button" className="btn btn-icon btn-sm" title="Move Up" disabled={index === 0} onClick={() => onMove(index - 1)}>
        <ArrowUp size={12} />
      </button>
      <button type="button" className="btn btn-icon btn-sm" title="Move Down" disabled={index === total - 1} onClick={() => onMove(index + 1)}>
        <ArrowDown size={12} />
      </button>
      <button type="button" className="btn btn-icon btn-sm btn-danger" title="Delete Message" onClick={onDelete}>
        <Trash2 size={12} />
      </button>
    </div>
  );
}

function MessageRowItem({ msg, index, total, onPatch, onEdit, onMove, onDelete, onDragStart, onDropAt }) {
  return (
    <div
      className={`msg-row ${msg.enabled ? '' : 'is-disabled'}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => onDropAt(index)}
    >
      <span
        draggable
        onDragStart={() => onDragStart(index)}
        title="Drag to reorder"
        style={{ cursor: 'grab', display: 'inline-flex', color: 'var(--text-muted)' }}
      >
        <GripVertical size={13} />
      </span>
      <input
        type="checkbox"
        aria-label={`Enable message ${index + 1}`}
        checked={msg.enabled}
        onChange={(e) => onPatch({ enabled: e.target.checked })}
      />
      <span
        title={`Fill: ${msg.fill?.mode || 'solid'}`}
        style={{
          width: 10,
          height: 10,
          borderRadius: 2,
          flexShrink: 0,
          background: buildSwatchBackground(msg.fill),
          border: '1px solid rgba(255,255,255,0.25)',
        }}
      />
      <button type="button" className="msg-row-preview" onClick={onEdit}>
        {msg.text.trim() || '(Empty message)'}
      </button>
      {msg.cadenceEvery >= 2 && <span className="tag-chip">Every {msg.cadenceEvery}</span>}
      <MessageRowActions index={index} total={total} onEdit={onEdit} onMove={onMove} onDelete={onDelete} />
    </div>
  );
}

export function MessageList({
  messages,
  randomizeMessages,
  defaultColor,
  onToggleRandomize,
  onChangeMessages,
  onSelectMessage,
}) {
  const [dragIdx, setDragIdx] = useState(null);
  const enabledCount = messages.filter((m) => m.enabled).length;
  const patchMsg = (id, patch) =>
    onChangeMessages(messages.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const handleDrop = (targetIdx) => {
    if (dragIdx === null) return;
    onChangeMessages(reorderMessages(messages, dragIdx, targetIdx));
    setDragIdx(null);
  };

  const handleAdd = () => {
    const fresh = createDefaultMessage('New ticker message', defaultColor);
    onChangeMessages([...messages, fresh]);
    onSelectMessage(fresh.id);
  };

  return (
    <Accordion title="Messages" defaultOpen={true} badge={`${enabledCount}/${messages.length}`}>
      <PlaybackModeHeader randomize={randomizeMessages} onToggleRandomize={onToggleRandomize} />
      {messages.map((msg, idx) => (
        <MessageRowItem
          key={msg.id}
          msg={msg}
          index={idx}
          total={messages.length}
          onPatch={(patch) => patchMsg(msg.id, patch)}
          onEdit={() => onSelectMessage(msg.id)}
          onMove={(to) => onChangeMessages(reorderMessages(messages, idx, to))}
          onDelete={() => onChangeMessages(messages.filter((m) => m.id !== msg.id))}
          onDragStart={setDragIdx}
          onDropAt={handleDrop}
        />
      ))}
      <button type="button" className="btn" style={{ width: '100%' }} onClick={handleAdd}>
        <Plus size={13} /> Add Message
      </button>
    </Accordion>
  );
}
