import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { sanitizeHexColor } from '../../shared/schema.js';
import { hexToHsv, hsvToHex } from '../colorMath.js';

const DEFAULT_SWATCHES = Object.freeze([
  '#E4E4E7',
  '#38BDF8',
  '#3B82F6',
  '#22C55E',
  '#FACC15',
  '#F97316',
  '#EF4444',
  '#A855F7',
  '#18181B',
]);

function ShadeSaturationPad({ hsv, onDragShade }) {
  const padRef = useRef(null);
  const draggingRef = useRef(false);

  const updateFromPointer = (e) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const s = Math.round(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * 100);
    const v = Math.round((1 - Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))) * 100);
    onDragShade(s, v);
  };

  return (
    <div
      ref={padRef}
      role="slider"
      aria-label="Color Shade and Brightness"
      aria-valuenow={Math.round(hsv.v)}
      tabIndex={0}
      className="cp-shade-pad"
      style={{ backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}
      onPointerDown={(e) => {
        e.preventDefault();
        draggingRef.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        updateFromPointer(e);
      }}
      onPointerMove={(e) => { if (draggingRef.current) updateFromPointer(e); }}
      onPointerUp={() => { draggingRef.current = false; }}
      onPointerCancel={() => { draggingRef.current = false; }}
      onLostPointerCapture={() => { draggingRef.current = false; }}
    >
      <div className="cp-shade-white" />
      <div className="cp-shade-dark" />
      <span className="cp-thumb" style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%` }} />
    </div>
  );
}

function DrawerSwatchesAndHex({ title, swatches, previewHex, hexDraft, onPickSwatch, onHexInput, onHexCommit }) {
  return (
    <div className="field-row" style={{ flexWrap: 'wrap' }}>
      <div className="rte-swatch-group">
        {swatches.map((hex) => (
          <button key={hex} type="button" className="rte-dot" title={hex} style={{ background: hex }} onClick={() => onPickSwatch(hex)} />
        ))}
      </div>
      <div className="field-row-tight">
        <span className="cp-preview-chip" style={{ background: previewHex }} />
        <input type="text" aria-label={`${title} Hex`} className="input-text readout-mono cp-hex-input" value={hexDraft} maxLength={7} onChange={(e) => onHexInput(e.target.value)} onBlur={onHexCommit} onKeyDown={(e) => { if (e.key === 'Enter') onHexCommit(); }} />
      </div>
    </div>
  );
}

export function InlineColorDrawer({ title = 'Choose Color', value = '#38BDF8', swatches = DEFAULT_SWATCHES, onChange, onClose }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hexDraft, setHexDraft] = useState(() => value.toUpperCase());

  useEffect(() => {
    if (sanitizeHexColor(value, '').toUpperCase() !== hsvToHex(hsv.h, hsv.s, hsv.v)) {
      setHsv(hexToHsv(value));
      setHexDraft(value.toUpperCase());
    }
  }, [value]);

  const applyHsv = (nextHsv) => {
    setHsv(nextHsv);
    const hex = hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v);
    setHexDraft(hex);
    onChange(hex);
  };
  const handleHexInput = (raw) => {
    setHexDraft(raw);
    const valid = sanitizeHexColor(raw, '');
    if (valid && valid.length === 7) { setHsv(hexToHsv(valid)); onChange(valid.toUpperCase()); }
  };
  const handleHexCommit = () => {
    const valid = sanitizeHexColor(hexDraft, '');
    if (valid) {
      const nextHsv = hexToHsv(valid);
      const fullHex = hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v);
      setHsv(nextHsv);
      setHexDraft(fullHex);
      onChange(fullHex);
    } else {
      setHexDraft(hsvToHex(hsv.h, hsv.s, hsv.v));
    }
  };
  const preventFocusSteal = (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); };

  return (
    <div className="cp-drawer" onMouseDown={preventFocusSteal}>
      <div className="field-row">
        <span className="field-label">{title}</span>
        {onClose && <button type="button" className="btn btn-sm" onClick={onClose}><Check size={14} /> Done</button>}
      </div>
      <ShadeSaturationPad hsv={hsv} onDragShade={(s, v) => applyHsv({ ...hsv, s, v })} />
      <input type="range" aria-label="Hue Slider" className="cp-hue-slider" min={0} max={360} value={Math.round(hsv.h)} onChange={(e) => applyHsv({ ...hsv, h: Number(e.target.value) })} />
      <DrawerSwatchesAndHex title={title} swatches={swatches} previewHex={hsvToHex(hsv.h, hsv.s, hsv.v)} hexDraft={hexDraft} onPickSwatch={(hex) => applyHsv(hexToHsv(hex))} onHexInput={handleHexInput} onHexCommit={handleHexCommit} />
    </div>
  );
}

export function ColorFieldButton({ label, ariaLabel, value, disabled = false, onChange }) {
  const [open, setOpen] = useState(false);
  const safeHex = (sanitizeHexColor(value, '#38BDF8') || '#38BDF8').toUpperCase();

  return (
    <div className={`cp-field-wrap ${open ? 'is-open' : ''}`}>
      <button type="button" aria-label={ariaLabel || label} disabled={disabled} className={`input-color-labeled ${open ? 'btn-active-tab' : ''}`} onClick={() => setOpen((v) => !v)}>
        <span className="cp-preview-chip" style={{ background: safeHex }} />
        {label && <span>{label}</span>}
        <span className="readout-mono">{safeHex}</span>
      </button>
      {open && !disabled && <InlineColorDrawer title={label || ariaLabel || 'Color'} value={safeHex} onChange={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}
