const PAINT_MODES = Object.freeze([
  { id: 'solid', label: 'Solid', hint: 'Single flat color.' },
  { id: 'gradient', label: 'Gradient', hint: 'Static multi-color blend at a fixed angle.' },
  { id: 'flowing', label: 'Flowing', hint: 'Colors glide smoothly across in a continuous loop.' },
  { id: 'pulse', label: 'Pulse', hint: 'Crossfades smoothly back and forth between two colors.' },
  { id: 'rainbow', label: 'Rainbow', hint: 'Continuous full-spectrum RGB color shift.' },
]);

const OUTLINE_MODE_ITEMS = Object.freeze([
  { id: 'solid', label: 'Solid', hint: 'Single crisp edge stroke color.' },
  { id: 'pulse', label: 'Pulse', hint: 'Pulses smoothly between two stroke colors.' },
  { id: 'rainbow', label: 'Rainbow', hint: 'Cycles letter outline through RGB spectrum.' },
]);

function LabeledColorInput({ label, value, onChange }) {
  return (
    <label className="input-color-labeled">
      <input
        type="color"
        aria-label={label}
        className="input-color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span>{label}</span>
    </label>
  );
}

function PaintColorSwatches({ mode, colors, onUpdateColors }) {
  if (mode === 'rainbow') return null;
  const c1 = colors[0] || '#FFFFFF';
  const c2 = colors[1] || '#38BDF8';
  const c3 = colors[2] || '';
  const showSecond = mode !== 'solid';
  const canUseThird = mode === 'gradient' || mode === 'flowing';

  const setIdx = (idx, hex) => {
    const next = [...colors];
    next[idx] = hex;
    onUpdateColors(next);
  };

  return (
    <div className="preset-row">
      <LabeledColorInput label="Color 1" value={c1} onChange={(v) => setIdx(0, v)} />
      {showSecond && (
        <LabeledColorInput label="Color 2" value={c2} onChange={(v) => setIdx(1, v)} />
      )}
      {canUseThird && c3 && (
        <>
          <LabeledColorInput label="Color 3" value={c3} onChange={(v) => setIdx(2, v)} />
          <button type="button" className="btn btn-sm" onClick={() => onUpdateColors([c1, c2])}>
            Remove 3rd
          </button>
        </>
      )}
      {canUseThird && !c3 && (
        <button type="button" className="btn btn-sm" onClick={() => onUpdateColors([c1, c2, '#A855F7'])}>
          + 3rd Color
        </button>
      )}
    </div>
  );
}

function PaintMotionSliders({ paint, onChange }) {
  const showAngle = paint.mode === 'gradient' || paint.mode === 'flowing';
  const showSpeed = paint.mode === 'flowing' || paint.mode === 'pulse' || paint.mode === 'rainbow';

  return (
    <>
      {showAngle && (
        <div className="field-col">
          <div className="field-row">
            <span className="field-label">Gradient Angle</span>
            <span>{paint.angleDeg}&deg;</span>
          </div>
          <input
            type="range"
            aria-label="Gradient Angle"
            className="input-range"
            min={0}
            max={360}
            value={paint.angleDeg}
            onChange={(e) => onChange({ ...paint, angleDeg: Number(e.target.value) })}
          />
        </div>
      )}
      {showSpeed && (
        <div className="field-col">
          <div className="field-row">
            <span className="field-label">Shift Cycle Duration (lower = faster)</span>
            <span>{paint.speedSec}s</span>
          </div>
          <input
            type="range"
            aria-label="Shift Cycle Duration"
            className="input-range"
            min={0.5}
            max={15}
            step={0.5}
            value={paint.speedSec}
            onChange={(e) => onChange({ ...paint, speedSec: Number(e.target.value) })}
          />
        </div>
      )}
    </>
  );
}

export function PaintEditorFields({ paint, onChange }) {
  const activeMeta = PAINT_MODES.find((m) => m.id === paint.mode) || PAINT_MODES[0];

  return (
    <div className="field-col" style={{ gap: 8 }}>
      <div className="segmented" role="group" aria-label="Color Mode">
        {PAINT_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`segmented-btn ${paint.mode === m.id ? 'is-active' : ''}`}
            onClick={() => onChange({ ...paint, mode: m.id })}
          >
            {m.label}
          </button>
        ))}
      </div>
      <span className="field-hint">{activeMeta.hint}</span>
      <PaintColorSwatches
        mode={paint.mode}
        colors={paint.colors}
        onUpdateColors={(colors) => onChange({ ...paint, colors })}
      />
      <PaintMotionSliders paint={paint} onChange={onChange} />
    </div>
  );
}

function OutlineActiveControls({ outline, onChange }) {
  const activeMeta = OUTLINE_MODE_ITEMS.find((m) => m.id === outline.mode) || OUTLINE_MODE_ITEMS[0];
  const c1 = outline.colors?.[0] || '#000000';
  const c2 = outline.colors?.[1] || '#38BDF8';
  const needsSpeed = outline.mode === 'pulse' || outline.mode === 'rainbow';

  return (
    <div className="field-col" style={{ gap: 8 }}>
      <div className="segmented" role="group" aria-label="Outline Mode">
        {OUTLINE_MODE_ITEMS.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`segmented-btn ${outline.mode === m.id ? 'is-active' : ''}`}
            onClick={() => onChange({ ...outline, mode: m.id })}
          >
            {m.label}
          </button>
        ))}
      </div>
      <span className="field-hint">{activeMeta.hint}</span>
      {outline.mode !== 'rainbow' && (
        <div className="preset-row">
          <LabeledColorInput
            label="Border Color 1"
            value={c1}
            onChange={(hex) => onChange({ ...outline, colors: [hex, c2] })}
          />
          {outline.mode === 'pulse' && (
            <LabeledColorInput
              label="Border Color 2"
              value={c2}
              onChange={(hex) => onChange({ ...outline, colors: [c1, hex] })}
            />
          )}
        </div>
      )}
      {needsSpeed && (
        <div className="field-col">
          <div className="field-row">
            <span className="field-label">Outline Shift Duration</span>
            <span>{outline.speedSec}s</span>
          </div>
          <input
            type="range"
            aria-label="Outline Shift Duration"
            className="input-range"
            min={0.5}
            max={15}
            step={0.5}
            value={outline.speedSec}
            onChange={(e) => onChange({ ...outline, speedSec: Number(e.target.value) })}
          />
        </div>
      )}
    </div>
  );
}

export function OutlineEditorFields({ outline, globalWidthPx, onChange }) {
  return (
    <div className="field-col" style={{ gap: 8 }}>
      <div className="field-row">
        <label className="field-row" style={{ gap: 6, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={outline.enabled}
            onChange={(e) => onChange({ ...outline, enabled: e.target.checked })}
          />
          <span>Enable Letter Border (Outline)</span>
        </label>
        <span className="field-hint">Global width: {globalWidthPx}px</span>
      </div>
      {outline.enabled && <OutlineActiveControls outline={outline} onChange={onChange} />}
    </div>
  );
}
