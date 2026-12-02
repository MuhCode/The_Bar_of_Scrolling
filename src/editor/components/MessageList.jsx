import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Accordion } from './Accordion.jsx';
import { RichTextEditor } from './RichTextEditor.jsx';

function reorderMessages(list, fromIdx, toIdx) {
  if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

function createBlankMessage() {
  const rand = Math.random().toString(36).slice(2, 7);
  return {
    id: `msg_${Date.now()}_${rand}`,
    text: 'New ticker message',
    color: '',
    enabled: true,
  };
}

function MessageCardHeader({
  msg,
  index,
  total,
  defaultColor,
  onPatch,
  onMove,
  onDelete,
  onDragStart,
}) {
  return (
    <div className="message-card-header">
      <div className="field-row" style={{ gap: 6 }}>
        <span
          draggable
          onDragStart={onDragStart}
          title="Drag to reorder"
          style={{ cursor: 'grab', display: 'inline-flex', color: 'var(--text-muted)' }}
        >
          <GripVertical size={14} />
        </span>
        <label className="field-row" style={{ gap: 5 }}>
          <input
            type="checkbox"
            aria-label={`Enable message ${index + 1}`}
            checked={msg.enabled}
            onChange={(e) => onPatch({ enabled: e.target.checked })}
          />
          <span className="field-label">#{index + 1}</span>
        </label>
      </div>

      <div className="field-row" style={{ gap: 4 }}>
        <input
          type="color"
          aria-label={`Message ${index + 1} color override`}
          className="input-color"
          style={{ width: 24, height: 24 }}
          value={msg.color || defaultColor}
          onChange={(e) => onPatch({ color: e.target.value })}
        />
        {msg.color && (
          <button
            type="button"
            className="btn btn-icon"
            title="Reset to default color"
            onClick={() => onPatch({ color: '' })}
          >
            <RotateCcw size={12} />
          </button>
        )}
        <button
          type="button"
          className="btn btn-icon"
          title="Move Up"
          disabled={index === 0}
          onClick={() => onMove(index - 1)}
        >
          <ArrowUp size={13} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          title="Move Down"
          disabled={index === total - 1}
          onClick={() => onMove(index + 1)}
        >
          <ArrowDown size={13} />
        </button>
        <button type="button" className="btn btn-icon btn-danger" title="Delete Message" onClick={onDelete}>
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

function MessageCardItem({
  msg,
  index,
  total,
  defaultColor,
  onPatch,
  onMove,
  onDelete,
  onDragStart,
  onDropAt,
  onRequestEmotePicker,
}) {
  return (
    <div
      className={`message-card ${msg.enabled ? '' : 'is-disabled'}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => onDropAt(index)}
    >
      <MessageCardHeader
        msg={msg}
        index={index}
        total={total}
        defaultColor={defaultColor}
        onPatch={onPatch}
        onMove={onMove}
        onDelete={onDelete}
        onDragStart={() => onDragStart(index)}
      />
      <RichTextEditor
        value={msg.text}
        onChange={(text) => onPatch({ text })}
        onRequestEmotePicker={onRequestEmotePicker}
      />
    </div>
  );
}

export function MessageList({
  messages,
  defaultColor,
  onChangeMessages,
  onRequestEmotePicker,
}) {
  const [dragIdx, setDragIdx] = useState(null);
  const enabledCount = messages.filter((m) => m.enabled).length;

  const patchMessage = (id, patch) =>
    onChangeMessages(messages.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const handleDrop = (targetIdx) => {
    if (dragIdx !== null) {
      onChangeMessages(reorderMessages(messages, dragIdx, targetIdx));
      setDragIdx(null);
    }
  };

  return (
    <Accordion title="Messages" defaultOpen={true} badge={`${enabledCount}/${messages.length}`}>
      {messages.map((msg, idx) => (
        <MessageCardItem
          key={msg.id}
          msg={msg}
          index={idx}
          total={messages.length}
          defaultColor={defaultColor}
          onPatch={(patch) => patchMessage(msg.id, patch)}
          onMove={(toIdx) => onChangeMessages(reorderMessages(messages, idx, toIdx))}
          onDelete={() => onChangeMessages(messages.filter((m) => m.id !== msg.id))}
          onDragStart={setDragIdx}
          onDropAt={handleDrop}
          onRequestEmotePicker={onRequestEmotePicker}
        />
      ))}

      <button
        type="button"
        className="btn"
        style={{ width: '100%' }}
        onClick={() => onChangeMessages([...messages, createBlankMessage()])}
      >
        <Plus size={14} /> Add Message
      </button>
    </Accordion>
  );
}
