const PAINT_MODES = Object.freeze([
  { id: 'solid', label: 'Solid', hint: 'One clean, steady color.' },
  { id: 'gradient', label: 'Blend', hint: 'Smooth color blend between 2 or 3 colors.' },
  { id: 'flowing', label: 'Flowing', hint: 'Your colors glide smoothly across in a loop.' },
  { id: 'pulse', label: 'Fade', hint: 'Gently fades back and forth between two colors.' },
  { id: 'rainbow', label: 'Rainbow', hint: 'Cycles continuously through all rainbow colors.' },
]);

const OUTLINE_MODE_ITEMS = Object.freeze([
  { id: 'solid', label: 'Solid', hint: 'One steady outline color around letters.' },
  { id: 'pulse', label: 'Fade', hint: 'Gently fades back and forth between two outline colors.' },
  { id: 'rainbow', label: 'Rainbow', hint: 'Cycles the letter outline through rainbow colors.' },
]);

function LabeledColorInput({ label, value, onChange }) {
  return (
    <label className="input-color-labeled">
      <input type="color" aria-label={label} className="input-color" value={value} onChange={(e) => onChange(e.target.value)} />
      <span>{label}</span>
      <span className="readout-mono">{value.toUpperCase()}</span>
    </label>
  );
}

function SliderField({ label, value, min, max, step = 1, unit = '', onChange }) {
  return (
    <div className="field-col">
      <div className="field-row">
        <span className="field-label">{label}</span>
        <span className="readout-mono">{`${value}${unit}`}</span>
      </div>
      <input type="range" aria-label={label} className="input-range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function PaintColorSwatches({ mode, colors, onUpdateColors }) {
  if (mode === 'rainbow') return null;
  const [c1 = '#FFFFFF', c2 = '#38BDF8', c3 = ''] = colors;
  const canUseThird = mode === 'gradient' || mode === 'flowing';
  const setIdx = (idx, hex) => { const next = [...colors]; next[idx] = hex; onUpdateColors(next); };

  return (
    <div className="preset-row">
      <LabeledColorInput label="Color 1" value={c1} onChange={(v) => setIdx(0, v)} />
      {mode !== 'solid' && <LabeledColorInput label="Color 2" value={c2} onChange={(v) => setIdx(1, v)} />}
      {canUseThird && c3 && (
        <>
          <LabeledColorInput label="Color 3" value={c3} onChange={(v) => setIdx(2, v)} />
          <button type="button" className="btn btn-sm" onClick={() => onUpdateColors([c1, c2])}>Remove 3rd</button>
        </>
      )}
      {canUseThird && !c3 && (
        <button type="button" className="btn btn-sm" onClick={() => onUpdateColors([c1, c2, '#A855F7'])}>+ Add 3rd Color</button>
      )}
    </div>
  );
}

function PaintMotionSliders({ paint, onChange }) {
  const showAngle = paint.mode === 'gradient' || paint.mode === 'flowing';
  const showSpeed = paint.mode === 'flowing' || paint.mode === 'pulse' || paint.mode === 'rainbow';

  return (
    <>
      {showAngle && <SliderField label="Blend Direction" value={paint.angleDeg} min={0} max={360} unit="°" onChange={(angleDeg) => onChange({ ...paint, angleDeg })} />}
      {showSpeed && <SliderField label="Animation Speed (lower = faster)" value={paint.speedSec} min={0.5} max={15} step={0.5} unit="s" onChange={(speedSec) => onChange({ ...paint, speedSec })} />}
    </>
  );
}

export function PaintEditorFields({ paint, onChange }) {
  const activeMeta = PAINT_MODES.find((m) => m.id === paint.mode) || PAINT_MODES[0];
  return (
    <div className="field-group">
      <div className="segmented" role="group" aria-label="Color Mode">
        {PAINT_MODES.map((m) => (
          <button key={m.id} type="button" className={`segmented-btn ${paint.mode === m.id ? 'is-active' : ''}`} onClick={() => onChange({ ...paint, mode: m.id })}>
            {m.label}
          </button>
        ))}
      </div>
      <span className="field-hint">{activeMeta.hint}</span>
      <PaintColorSwatches mode={paint.mode} colors={paint.colors} onUpdateColors={(colors) => onChange({ ...paint, colors })} />
      <PaintMotionSliders paint={paint} onChange={onChange} />
    </div>
  );
}

function OutlineActiveControls({ outline, onChange }) {
  const activeMeta = OUTLINE_MODE_ITEMS.find((m) => m.id === outline.mode) || OUTLINE_MODE_ITEMS[0];
  const [c1 = '#000000', c2 = '#38BDF8'] = outline.colors || [];
  const needsSpeed = outline.mode === 'pulse' || outline.mode === 'rainbow';

  return (
    <div className="field-group">
      <div className="segmented" role="group" aria-label="Outline Mode">
        {OUTLINE_MODE_ITEMS.map((m) => (
          <button key={m.id} type="button" className={`segmented-btn ${outline.mode === m.id ? 'is-active' : ''}`} onClick={() => onChange({ ...outline, mode: m.id })}>
            {m.label}
          </button>
        ))}
      </div>
      <span className="field-hint">{activeMeta.hint}</span>
      {outline.mode !== 'rainbow' && (
        <div className="preset-row">
          <LabeledColorInput label="Outline 1" value={c1} onChange={(hex) => onChange({ ...outline, colors: [hex, c2] })} />
          {outline.mode === 'pulse' && <LabeledColorInput label="Outline 2" value={c2} onChange={(hex) => onChange({ ...outline, colors: [c1, hex] })} />}
        </div>
      )}
      {needsSpeed && <SliderField label="Outline Animation Speed (lower = faster)" value={outline.speedSec} min={0.5} max={15} step={0.5} unit="s" onChange={(speedSec) => onChange({ ...outline, speedSec })} />}
    </div>
  );
}

export function OutlineEditorFields({ outline, globalWidthPx, onChange }) {
  return (
    <div className="field-group">
      <div className="field-row">
        <label className="field-row-tight" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={outline.enabled} onChange={(e) => onChange({ ...outline, enabled: e.target.checked })} />
          <span>Show Outline Around Letters</span>
        </label>
        <span className="readout-mono">Width: {globalWidthPx}px</span>
      </div>
      {outline.enabled && <OutlineActiveControls outline={outline} onChange={onChange} />}
    </div>
  );
}
