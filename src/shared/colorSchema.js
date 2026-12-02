const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export const FILL_MODES = Object.freeze([
  'solid',
  'gradient',
  'flowing',
  'pulse',
  'rainbow',
]);

export const OUTLINE_MODES = Object.freeze(['solid', 'pulse', 'rainbow']);

export const BORDER_PLACEMENTS = Object.freeze([
  'all',
  'top-bottom',
  'top',
  'bottom',
]);

function isObj(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function clamp(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(Math.max(value, min), max);
}

export function cleanHex(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function sanitizeColorList(rawColors, fallbackColors) {
  if (!Array.isArray(rawColors) || rawColors.length === 0) {
    return [...fallbackColors];
  }
  const cleaned = rawColors
    .slice(0, 3)
    .map((c, idx) => cleanHex(c, fallbackColors[idx] || fallbackColors[0]));
  while (cleaned.length < 2) {
    cleaned.push(fallbackColors[cleaned.length] || cleaned[0]);
  }
  return cleaned;
}

export function createDefaultPaint(primary = '#FFFFFF', secondary = '#38BDF8') {
  return {
    mode: 'solid',
    colors: [primary, secondary],
    angleDeg: 90,
    speedSec: 4,
  };
}

export function createDefaultOutline(primary = '#000000', secondary = '#38BDF8') {
  return {
    enabled: true,
    mode: 'solid',
    colors: [primary, secondary],
    speedSec: 4,
  };
}

export function createDefaultBarBorder() {
  return {
    enabled: false,
    placement: 'top-bottom',
    widthPx: 2,
    paint: createDefaultPaint('#38BDF8', '#818CF8'),
  };
}

export function validatePaint(raw, fallbackPrimary = '#FFFFFF', fallbackSecondary = '#38BDF8') {
  const defaults = createDefaultPaint(fallbackPrimary, fallbackSecondary);
  if (!isObj(raw)) {
    return defaults;
  }
  const mode = FILL_MODES.includes(raw.mode) ? raw.mode : defaults.mode;
  return {
    mode,
    colors: sanitizeColorList(raw.colors, defaults.colors),
    angleDeg: clamp(raw.angleDeg, 0, 360, defaults.angleDeg),
    speedSec: clamp(raw.speedSec, 0.5, 20, defaults.speedSec),
  };
}

export function validateOutline(raw, fallbackEnabled = true, fallbackPrimary = '#000000') {
  const defaults = createDefaultOutline(fallbackPrimary, '#38BDF8');
  defaults.enabled = fallbackEnabled;
  if (!isObj(raw)) {
    return defaults;
  }
  const mode = OUTLINE_MODES.includes(raw.mode) ? raw.mode : defaults.mode;
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : defaults.enabled,
    mode,
    colors: sanitizeColorList(raw.colors, defaults.colors),
    speedSec: clamp(raw.speedSec, 0.5, 20, defaults.speedSec),
  };
}

export function validateBarBorder(raw) {
  const defaults = createDefaultBarBorder();
  if (!isObj(raw)) {
    return defaults;
  }
  const placement = BORDER_PLACEMENTS.includes(raw.placement)
    ? raw.placement
    : defaults.placement;

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : defaults.enabled,
    placement,
    widthPx: clamp(raw.widthPx, 1, 12, defaults.widthPx),
    paint: validatePaint(raw.paint, '#38BDF8', '#818CF8'),
  };
}
