import { CURATED_GOOGLE_FONTS } from '../../shared/schema.js';
import { Accordion } from './Accordion.jsx';
import { PaintEditorFields } from './PaintControls.jsx';

const SEPARATOR_PRESETS = Object.freeze(['•', '★', '|', '◆', '//']);
const FONT_WEIGHTS = Object.freeze([400, 500, 600, 700, 800, 900]);
const BORDER_EDGES = Object.freeze([
  { id: 'top-bottom', label: 'Top & Bottom' },
  { id: 'all', label: 'All 4 Sides' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
]);

function RangeControl({ label, value, min, max, step = 1, unit = '', onChange }) {
  return (
    <div className="field-col">
      <div className="field-row">
        <span className="field-label">{label}</span>
        <span>{`${value}${unit}`}</span>
      </div>
      <input
        type="range"
        aria-label={label}
        className="input-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

function FontFamilyField({ family, onUpdateFont }) {
  const isCurated = CURATED_GOOGLE_FONTS.includes(family);
  const handleSelect = (val) =>
    onUpdateFont({ family: val === '__custom__' ? 'Segoe UI' : val });

  return (
    <div className="field-col">
      <span className="field-label">Font Family</span>
      <select
        aria-label="Font Family"
        className="input-select"
        value={isCurated ? family : '__custom__'}
        onChange={(e) => handleSelect(e.target.value)}
      >
        {CURATED_GOOGLE_FONTS.map((n) => (
          <option key={n} value={n}>{n}</option>
        ))}
        <option value="__custom__">Custom System Font...</option>
      </select>
      {!isCurated && (
        <input
          type="text"
          aria-label="Custom Font Name"
          className="input-text"
          value={family}
          placeholder="e.g. Segoe UI, Impact"
          onChange={(e) => onUpdateFont({ family: e.target.value })}
        />
      )}
    </div>
  );
}

function TypographySection({ font, onUpdateFont }) {
  return (
    <Accordion title="Typography" defaultOpen={false}>
      <FontFamilyField family={font.family} onUpdateFont={onUpdateFont} />
      <RangeControl label="Font Size" value={font.sizePx} min={12} max={120} unit="px" onChange={(sizePx) => onUpdateFont({ sizePx })} />
      <div className="field-row">
        <span className="field-label">Font Weight</span>
        <select aria-label="Font Weight" className="input-select" style={{ width: 96 }} value={font.weight} onChange={(e) => onUpdateFont({ weight: Number(e.target.value) })}>
          {FONT_WEIGHTS.map((w) => (
            <option key={w} value={w}>{w}</option>
          ))}
        </select>
        <label className="input-color-labeled" title="Default fill color for newly added messages">
          <input type="color" aria-label="Default Text Color" className="input-color" value={font.defaultColor} onChange={(e) => onUpdateFont({ defaultColor: e.target.value })} />
          <span>New Msg Fill</span>
        </label>
      </div>
    </Accordion>
  );
}

function BarBackgroundSection({ background, onUpdateBg }) {
  return (
    <Accordion title="Scroll Bar Background" defaultOpen={false}>
      <div className="field-row">
        <label className="field-row" style={{ gap: 6, cursor: 'pointer' }}>
          <input type="checkbox" checked={background.enabled} onChange={(e) => onUpdateBg({ enabled: e.target.checked })} />
          <span>Show Background Bar</span>
        </label>
        <label className="input-color-labeled">
          <input type="color" aria-label="Background Color" className="input-color" value={background.color} disabled={!background.enabled} onChange={(e) => onUpdateBg({ color: e.target.value })} />
          <span>Bar Color</span>
        </label>
      </div>
      {background.enabled && (
        <>
          <RangeControl label="Bar Opacity" value={Math.round(background.opacity * 100)} min={0} max={100} unit="%" onChange={(pct) => onUpdateBg({ opacity: pct / 100 })} />
          <RangeControl label="Vertical Padding" value={background.paddingY} min={0} max={48} unit="px" onChange={(paddingY) => onUpdateBg({ paddingY })} />
          <RangeControl label="Corner Radius" value={background.borderRadiusPx} min={0} max={48} unit="px" onChange={(borderRadiusPx) => onUpdateBg({ borderRadiusPx })} />
        </>
      )}
    </Accordion>
  );
}

function BarBorderSection({ barBorder, onUpdateBorder }) {
  return (
    <Accordion title="Scroll Bar Border" defaultOpen={false}>
      <label className="field-row" style={{ justifyContent: 'flex-start', gap: 6, cursor: 'pointer' }}>
        <input type="checkbox" checked={barBorder.enabled} onChange={(e) => onUpdateBorder({ enabled: e.target.checked })} />
        <span>Enable Whole-Bar Border</span>
      </label>
      {barBorder.enabled && (
        <>
          <div className="field-col">
            <span className="field-label">Border Edges</span>
            <div className="segmented" role="group" aria-label="Border Edges">
              {BORDER_EDGES.map((edge) => (
                <button key={edge.id} type="button" className={`segmented-btn ${barBorder.placement === edge.id ? 'is-active' : ''}`} onClick={() => onUpdateBorder({ placement: edge.id })}>
                  {edge.label}
                </button>
              ))}
            </div>
          </div>
          <RangeControl label="Border Thickness" value={barBorder.widthPx} min={1} max={12} unit="px" onChange={(widthPx) => onUpdateBorder({ widthPx })} />
          <PaintEditorFields paint={barBorder.paint} onChange={(paint) => onUpdateBorder({ paint })} />
        </>
      )}
    </Accordion>
  );
}

function GlobalReadabilitySection({ readability, onUpdateReadability }) {
  return (
    <Accordion title="Universal Readability" defaultOpen={false}>
      <RangeControl label="Universal Letter Outline Width" value={readability.outlineWidthPx} min={0} max={8} unit="px" onChange={(outlineWidthPx) => onUpdateReadability({ outlineWidthPx })} />
      <span className="field-hint">
        Outline on/off and outline colors are customized per message inside each message&apos;s Edit screen.
      </span>
      <label className="field-row" style={{ justifyContent: 'flex-start', gap: 6, cursor: 'pointer' }}>
        <input type="checkbox" checked={readability.shadowEnabled} onChange={(e) => onUpdateReadability({ shadowEnabled: e.target.checked })} />
        <span>Enable Drop Shadow</span>
      </label>
    </Accordion>
  );
}

function SeparatorPlaybackSection({ separator, speedPxPerSec, direction, onUpdateSeparator, onUpdateRoot }) {
  return (
    <Accordion title="Separator & Speed" defaultOpen={false}>
      <div className="field-row">
        <input type="text" aria-label="Separator Symbol" className="input-text" value={separator.text} onChange={(e) => onUpdateSeparator({ text: e.target.value })} />
        <label className="input-color-labeled">
          <input type="color" aria-label="Separator Color" className="input-color" value={separator.color} onChange={(e) => onUpdateSeparator({ color: e.target.value })} />
          <span>Color</span>
        </label>
      </div>
      <div className="preset-row">
        {SEPARATOR_PRESETS.map((sym) => (
          <button key={sym} type="button" className={`btn btn-sm ${separator.text === sym ? 'btn-primary' : ''}`} onClick={() => onUpdateSeparator({ text: sym })}>
            {sym}
          </button>
        ))}
      </div>
      <RangeControl label="Separator Spacing" value={separator.spacingPx} min={4} max={200} unit="px" onChange={(spacingPx) => onUpdateSeparator({ spacingPx })} />
      <RangeControl label="Scroll Speed" value={speedPxPerSec} min={10} max={400} unit=" px/s" onChange={(next) => onUpdateRoot({ speedPxPerSec: next })} />
      <div className="field-row">
        <span className="field-label">Scroll Direction</span>
        <div className="segmented">
          {['rtl', 'ltr'].map((dir) => (
            <button key={dir} type="button" className={`segmented-btn ${direction === dir ? 'is-active' : ''}`} onClick={() => onUpdateRoot({ direction: dir })}>
              {dir.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </Accordion>
  );
}

export function StylePanel({ draftProfile, onChangeProfile }) {
  const updateSection = (key, patch) =>
    onChangeProfile({ ...draftProfile, [key]: { ...draftProfile[key], ...patch } });

  return (
    <>
      <TypographySection font={draftProfile.font} onUpdateFont={(p) => updateSection('font', p)} />
      <BarBackgroundSection background={draftProfile.background} onUpdateBg={(p) => updateSection('background', p)} />
      <BarBorderSection barBorder={draftProfile.barBorder} onUpdateBorder={(p) => updateSection('barBorder', p)} />
      <GlobalReadabilitySection readability={draftProfile.readability} onUpdateReadability={(p) => updateSection('readability', p)} />
      <SeparatorPlaybackSection
        separator={draftProfile.separator}
        speedPxPerSec={draftProfile.speedPxPerSec}
        direction={draftProfile.direction}
        onUpdateSeparator={(p) => updateSection('separator', p)}
        onUpdateRoot={(p) => onChangeProfile({ ...draftProfile, ...p })}
      />
    </>
  );
}
