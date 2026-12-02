import { CURATED_GOOGLE_FONTS } from '../../shared/schema.js';
import { Accordion } from './Accordion.jsx';

const SEPARATOR_PRESETS = Object.freeze(['★', '•', '|', '◆', '//']);
const FONT_WEIGHTS = Object.freeze([400, 500, 600, 700, 800, 900]);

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

function ToggleColorRow({ label, checked, color, colorLabel, onToggle, onColor }) {
  return (
    <div className="field-row">
      <label className="field-row" style={{ gap: 6 }}>
        <input type="checkbox" checked={checked} onChange={(e) => onToggle(e.target.checked)} />
        <span>{label}</span>
      </label>
      <input
        type="color"
        aria-label={colorLabel}
        className="input-color"
        value={color}
        disabled={!checked}
        onChange={(e) => onColor(e.target.value)}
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
    <Accordion title="Typography & Colors" defaultOpen={false}>
      <FontFamilyField family={font.family} onUpdateFont={onUpdateFont} />
      <RangeControl
        label="Font Size"
        value={font.sizePx}
        min={12}
        max={120}
        unit="px"
        onChange={(sizePx) => onUpdateFont({ sizePx })}
      />
      <div className="field-row">
        <span className="field-label">Font Weight</span>
        <select
          aria-label="Font Weight"
          className="input-select"
          style={{ width: 110 }}
          value={font.weight}
          onChange={(e) => onUpdateFont({ weight: Number(e.target.value) })}
        >
          {FONT_WEIGHTS.map((w) => (
            <option key={w} value={w}>{w}</option>
          ))}
        </select>
        <span className="field-label">Color</span>
        <input
          type="color"
          aria-label="Default Text Color"
          className="input-color"
          value={font.defaultColor}
          onChange={(e) => onUpdateFont({ defaultColor: e.target.value })}
        />
      </div>
    </Accordion>
  );
}

function BarFields({ background, onUpdateBg }) {
  return (
    <>
      <ToggleColorRow
        label="Background Bar"
        checked={background.enabled}
        color={background.color}
        colorLabel="Background Color"
        onToggle={(enabled) => onUpdateBg({ enabled })}
        onColor={(color) => onUpdateBg({ color })}
      />
      {background.enabled && (
        <>
          <RangeControl
            label="Bar Opacity"
            value={Math.round(background.opacity * 100)}
            min={0}
            max={100}
            unit="%"
            onChange={(pct) => onUpdateBg({ opacity: pct / 100 })}
          />
          <RangeControl
            label="Vertical Padding"
            value={background.paddingY}
            min={0}
            max={48}
            unit="px"
            onChange={(paddingY) => onUpdateBg({ paddingY })}
          />
          <RangeControl
            label="Corner Radius"
            value={background.borderRadiusPx}
            min={0}
            max={48}
            unit="px"
            onChange={(borderRadiusPx) => onUpdateBg({ borderRadiusPx })}
          />
        </>
      )}
    </>
  );
}

function ReadabilityFields({ readability, onUpdateReadability }) {
  return (
    <>
      <ToggleColorRow
        label="Text Outline"
        checked={readability.outlineEnabled}
        color={readability.outlineColor}
        colorLabel="Outline Color"
        onToggle={(outlineEnabled) => onUpdateReadability({ outlineEnabled })}
        onColor={(outlineColor) => onUpdateReadability({ outlineColor })}
      />
      {readability.outlineEnabled && (
        <RangeControl
          label="Outline Width"
          value={readability.outlineWidthPx}
          min={0}
          max={8}
          unit="px"
          onChange={(outlineWidthPx) => onUpdateReadability({ outlineWidthPx })}
        />
      )}
      <label className="field-row" style={{ justifyContent: 'flex-start', gap: 6 }}>
        <input
          type="checkbox"
          checked={readability.shadowEnabled}
          onChange={(e) => onUpdateReadability({ shadowEnabled: e.target.checked })}
        />
        <span>Drop Shadow</span>
      </label>
    </>
  );
}

function SeparatorFields({ separator, onUpdateSeparator }) {
  return (
    <>
      <div className="field-row">
        <input
          type="text"
          aria-label="Separator Symbol"
          className="input-text"
          value={separator.text}
          onChange={(e) => onUpdateSeparator({ text: e.target.value })}
        />
        <input
          type="color"
          aria-label="Separator Color"
          className="input-color"
          value={separator.color}
          onChange={(e) => onUpdateSeparator({ color: e.target.value })}
        />
      </div>
      <div className="preset-row">
        {SEPARATOR_PRESETS.map((sym) => (
          <button
            key={sym}
            type="button"
            className={`btn ${separator.text === sym ? 'btn-primary' : ''}`}
            style={{ padding: '2px 8px' }}
            onClick={() => onUpdateSeparator({ text: sym })}
          >
            {sym}
          </button>
        ))}
      </div>
      <RangeControl
        label="Separator Spacing"
        value={separator.spacingPx}
        min={4}
        max={200}
        unit="px"
        onChange={(spacingPx) => onUpdateSeparator({ spacingPx })}
      />
    </>
  );
}

function PlaybackFields({ speedPxPerSec, direction, onUpdateRoot }) {
  return (
    <>
      <RangeControl
        label="Scroll Speed"
        value={speedPxPerSec}
        min={10}
        max={400}
        unit=" px/s"
        onChange={(next) => onUpdateRoot({ speedPxPerSec: next })}
      />
      <div className="field-row">
        <span className="field-label">Scroll Direction</span>
        <div className="field-row" style={{ gap: 4 }}>
          {['rtl', 'ltr'].map((dir) => (
            <button
              key={dir}
              type="button"
              className={`btn ${direction === dir ? 'btn-primary' : ''}`}
              onClick={() => onUpdateRoot({ direction: dir })}
            >
              {dir.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

export function StylePanel({ draftProfile, onChangeProfile }) {
  const updateSection = (key, patch) =>
    onChangeProfile({ ...draftProfile, [key]: { ...draftProfile[key], ...patch } });

  return (
    <>
      <TypographySection
        font={draftProfile.font}
        onUpdateFont={(patch) => updateSection('font', patch)}
      />
      <Accordion title="Readability & Bar" defaultOpen={false}>
        <BarFields
          background={draftProfile.background}
          onUpdateBg={(patch) => updateSection('background', patch)}
        />
        <ReadabilityFields
          readability={draftProfile.readability}
          onUpdateReadability={(patch) => updateSection('readability', patch)}
        />
      </Accordion>
      <Accordion title="Separator & Playback" defaultOpen={false}>
        <SeparatorFields
          separator={draftProfile.separator}
          onUpdateSeparator={(patch) => updateSection('separator', patch)}
        />
        <PlaybackFields
          speedPxPerSec={draftProfile.speedPxPerSec}
          direction={draftProfile.direction}
          onUpdateRoot={(patch) => onChangeProfile({ ...draftProfile, ...patch })}
        />
      </Accordion>
    </>
  );
}
