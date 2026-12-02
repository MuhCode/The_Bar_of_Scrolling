import { CURATED_GOOGLE_FONTS } from '../../shared/schema.js';
import { Accordion } from './Accordion.jsx';
import { PaintEditorFields } from './PaintControls.jsx';

const SEPARATOR_PRESETS = Object.freeze(['•', '★', '|', '◆', '//']);
const BORDER_EDGES = Object.freeze([
  { id: 'top-bottom', label: 'Top & Bottom' },
  { id: 'all', label: 'All 4 Sides' },
  { id: 'top', label: 'Top Only' },
  { id: 'bottom', label: 'Bottom Only' },
]);
const WEIGHT_LABELS = Object.freeze([
  { value: 400, label: 'Normal' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semi-Bold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'Extra Bold' },
  { value: 900, label: 'Heavy' },
]);

function RangeControl({ label, value, min, max, step = 1, unit = '', onChange }) {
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

function FontFamilyField({ family, onUpdateFont }) {
  const isCurated = CURATED_GOOGLE_FONTS.includes(family);
  const handleSelect = (val) => onUpdateFont({ family: val === '__custom__' ? 'Segoe UI' : val });

  return (
    <div className="field-col">
      <span className="field-label">Font Style</span>
      <select aria-label="Font Family" className="input-select" value={isCurated ? family : '__custom__'} onChange={(e) => handleSelect(e.target.value)}>
        {CURATED_GOOGLE_FONTS.map((n) => (
          <option key={n} value={n}>{n}</option>
        ))}
        <option value="__custom__">Use a Font Installed on My PC...</option>
      </select>
      {!isCurated && (
        <input type="text" aria-label="Custom Font Name" className="input-text" value={family} placeholder="Type font name (e.g. Segoe UI, Impact)" onChange={(e) => onUpdateFont({ family: e.target.value })} />
      )}
    </div>
  );
}

function TypographySection({ font, onUpdateFont }) {
  return (
    <Accordion title="Font & Text Size" defaultOpen={false}>
      <FontFamilyField family={font.family} onUpdateFont={onUpdateFont} />
      <RangeControl label="Text Size" value={font.sizePx} min={12} max={120} unit="px" onChange={(sizePx) => onUpdateFont({ sizePx })} />
      <div className="field-col">
        <span className="field-label">Boldness</span>
        <select aria-label="Font Weight" className="input-select" value={font.weight} onChange={(e) => onUpdateFont({ weight: Number(e.target.value) })}>
          {WEIGHT_LABELS.map((w) => (
            <option key={w.value} value={w.value}>{w.label}</option>
          ))}
        </select>
      </div>
      <div className="field-row">
        <span className="field-label">Default Color for New Messages</span>
        <label className="input-color-labeled">
          <input type="color" aria-label="Default Text Color" className="input-color" value={font.defaultColor} onChange={(e) => onUpdateFont({ defaultColor: e.target.value })} />
          <span className="readout-mono">{font.defaultColor.toUpperCase()}</span>
        </label>
      </div>
    </Accordion>
  );
}

function BarBackgroundSection({ background, onUpdateBg }) {
  return (
    <Accordion title="Bar Background" defaultOpen={false}>
      <div className="field-row">
        <label className="field-row-tight" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={background.enabled} onChange={(e) => onUpdateBg({ enabled: e.target.checked })} />
          <span>Show Background Strip</span>
        </label>
        <label className="input-color-labeled">
          <input type="color" aria-label="Background Color" className="input-color" value={background.color} disabled={!background.enabled} onChange={(e) => onUpdateBg({ color: e.target.value })} />
          <span className="readout-mono">{background.color.toUpperCase()}</span>
        </label>
      </div>
      {background.enabled && (
        <div className="field-group">
          <RangeControl label="Background Solidness" value={Math.round(background.opacity * 100)} min={0} max={100} unit="%" onChange={(pct) => onUpdateBg({ opacity: pct / 100 })} />
          <RangeControl label="Top & Bottom Space" value={background.paddingY} min={0} max={48} unit="px" onChange={(paddingY) => onUpdateBg({ paddingY })} />
          <RangeControl label="Rounded Corners" value={background.borderRadiusPx} min={0} max={48} unit="px" onChange={(borderRadiusPx) => onUpdateBg({ borderRadiusPx })} />
        </div>
      )}
    </Accordion>
  );
}

function BarBorderSection({ barBorder, onUpdateBorder }) {
  return (
    <Accordion title="Bar Border & Color Effects" defaultOpen={false}>
      <label className="field-row-tight" style={{ cursor: 'pointer' }}>
        <input type="checkbox" checked={barBorder.enabled} onChange={(e) => onUpdateBorder({ enabled: e.target.checked })} />
        <span>Add Border Around the Whole Bar</span>
      </label>
      {barBorder.enabled && (
        <div className="field-group">
          <div className="field-col">
            <span className="field-label">Where Border Appears</span>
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
        </div>
      )}
    </Accordion>
  );
}

function GlobalReadabilitySection({ readability, onUpdateReadability }) {
  return (
    <Accordion title="Outline Thickness & Shadow" defaultOpen={false}>
      <RangeControl label="Letter Outline Thickness (All Messages)" value={readability.outlineWidthPx} min={0} max={8} unit="px" onChange={(outlineWidthPx) => onUpdateReadability({ outlineWidthPx })} />
      <span className="field-hint">
        Controls how thick letter borders are across the whole bar. To change a message&apos;s outline color, click Edit on that message.
      </span>
      <label className="field-row-tight" style={{ cursor: 'pointer' }}>
        <input type="checkbox" checked={readability.shadowEnabled} onChange={(e) => onUpdateReadability({ shadowEnabled: e.target.checked })} />
        <span>Add Soft Drop Shadow Behind Text</span>
      </label>
    </Accordion>
  );
}

function SeparatorPlaybackSection({ separator, speedPxPerSec, direction, onUpdateSeparator, onUpdateRoot }) {
  return (
    <Accordion title="Divider Icon & Scroll Speed" defaultOpen={false}>
      <div className="field-col">
        <span className="field-label">Divider Icon Between Messages</span>
        <div className="field-row">
          <input type="text" aria-label="Separator Symbol" className="input-text" value={separator.text} placeholder="Symbol between messages" onChange={(e) => onUpdateSeparator({ text: e.target.value })} />
          <label className="input-color-labeled">
            <input type="color" aria-label="Separator Color" className="input-color" value={separator.color} onChange={(e) => onUpdateSeparator({ color: e.target.value })} />
            <span className="readout-mono">{separator.color.toUpperCase()}</span>
          </label>
        </div>
        <div className="preset-row">
          {SEPARATOR_PRESETS.map((sym) => (
            <button key={sym} type="button" className={`btn btn-sm ${separator.text === sym ? 'btn-active-tab' : ''}`} onClick={() => onUpdateSeparator({ text: sym })}>
              {sym}
            </button>
          ))}
        </div>
      </div>
      <RangeControl label="Space Around Divider Icon" value={separator.spacingPx} min={4} max={200} unit="px" onChange={(spacingPx) => onUpdateSeparator({ spacingPx })} />
      <RangeControl label="Scrolling Speed" value={speedPxPerSec} min={10} max={400} unit=" px/s" onChange={(next) => onUpdateRoot({ speedPxPerSec: next })} />
      <div className="field-col">
        <span className="field-label">Scroll Direction</span>
        <div className="segmented">
          <button type="button" className={`segmented-btn ${direction === 'rtl' ? 'is-active' : ''}`} onClick={() => onUpdateRoot({ direction: 'rtl' })}>
            &larr; Right to Left
          </button>
          <button type="button" className={`segmented-btn ${direction === 'ltr' ? 'is-active' : ''}`} onClick={() => onUpdateRoot({ direction: 'ltr' })}>
            Left to Right &rarr;
          </button>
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
