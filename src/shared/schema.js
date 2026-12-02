export const SCHEMA_VERSION = 1;

export const CURATED_GOOGLE_FONTS = Object.freeze([
  'Inter',
  'Montserrat',
  'Fredoka',
  'Poppins',
  'Roboto',
  'Open Sans',
  'Oswald',
  'Bebas Neue',
  'Space Grotesk',
  'JetBrains Mono',
  'Bangers',
  'Nunito',
]);

const BOUNDS = Object.freeze({
  speedPxPerSec: { min: 10, max: 400 },
  fontSizePx: { min: 12, max: 120 },
  fontWeight: { min: 300, max: 900 },
  opacity: { min: 0, max: 1 },
  paddingY: { min: 0, max: 48 },
  borderRadiusPx: { min: 0, max: 100 },
  spacingPx: { min: 4, max: 200 },
  outlineWidthPx: { min: 0, max: 8 },
});

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const RGBA_COLOR_RE =
  /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function clampNumber(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(Math.max(value, min), max);
}

export function sanitizeHexColor(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export function sanitizeShadowColor(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  if (HEX_COLOR_RE.test(trimmed) || RGBA_COLOR_RE.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function sanitizeNonEmptyString(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function createUniqueId(prefix) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function createDefaultProfile(name = 'General') {
  const safeName = sanitizeNonEmptyString(name, 'General');
  return {
    id: createUniqueId('prof'),
    name: safeName,
    updatedAt: Date.now(),
    speedPxPerSec: 90,
    direction: 'rtl',
    font: {
      family: 'Inter',
      sizePx: 32,
      weight: 700,
      defaultColor: '#FFFFFF',
    },
    readability: {
      outlineEnabled: true,
      outlineColor: '#000000',
      outlineWidthPx: 2,
      shadowEnabled: true,
      shadowColor: 'rgba(0, 0, 0, 0.75)',
    },
    background: {
      enabled: true,
      color: '#18181B',
      opacity: 0.8,
      paddingY: 10,
      borderRadiusPx: 0,
    },
    separator: {
      text: '★',
      color: '#38BDF8',
      spacingPx: 32,
    },
    messages: [
      {
        id: createUniqueId('msg'),
        text: 'Welcome to the stream! Follow for live notifications.',
        color: '',
        enabled: true,
      },
      {
        id: createUniqueId('msg'),
        text: 'Join the community Discord: **!discord**',
        color: '',
        enabled: true,
      },
    ],
  };
}

export function createDefaultAppState() {
  const defaultProfile = createDefaultProfile('General');
  return {
    version: SCHEMA_VERSION,
    activeProfileId: defaultProfile.id,
    profiles: [defaultProfile],
  };
}

function validateFont(rawFont, defaults) {
  const src = isPlainObject(rawFont) ? rawFont : {};
  return {
    family: sanitizeNonEmptyString(src.family, defaults.family),
    sizePx: clampNumber(
      src.sizePx,
      BOUNDS.fontSizePx.min,
      BOUNDS.fontSizePx.max,
      defaults.sizePx,
    ),
    weight: clampNumber(
      src.weight,
      BOUNDS.fontWeight.min,
      BOUNDS.fontWeight.max,
      defaults.weight,
    ),
    defaultColor: sanitizeHexColor(src.defaultColor, defaults.defaultColor),
  };
}

function validateReadability(rawReadability, defaults) {
  const src = isPlainObject(rawReadability) ? rawReadability : {};
  return {
    outlineEnabled:
      typeof src.outlineEnabled === 'boolean'
        ? src.outlineEnabled
        : defaults.outlineEnabled,
    outlineColor: sanitizeHexColor(src.outlineColor, defaults.outlineColor),
    outlineWidthPx: clampNumber(
      src.outlineWidthPx,
      BOUNDS.outlineWidthPx.min,
      BOUNDS.outlineWidthPx.max,
      defaults.outlineWidthPx,
    ),
    shadowEnabled:
      typeof src.shadowEnabled === 'boolean'
        ? src.shadowEnabled
        : defaults.shadowEnabled,
    shadowColor: sanitizeShadowColor(src.shadowColor, defaults.shadowColor),
  };
}

function validateBackground(rawBackground, defaults) {
  const src = isPlainObject(rawBackground) ? rawBackground : {};
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : defaults.enabled,
    color: sanitizeHexColor(src.color, defaults.color),
    opacity: clampNumber(
      src.opacity,
      BOUNDS.opacity.min,
      BOUNDS.opacity.max,
      defaults.opacity,
    ),
    paddingY: clampNumber(
      src.paddingY,
      BOUNDS.paddingY.min,
      BOUNDS.paddingY.max,
      defaults.paddingY,
    ),
    borderRadiusPx: clampNumber(
      src.borderRadiusPx,
      BOUNDS.borderRadiusPx.min,
      BOUNDS.borderRadiusPx.max,
      defaults.borderRadiusPx,
    ),
  };
}

function validateSeparator(rawSeparator, defaults) {
  const src = isPlainObject(rawSeparator) ? rawSeparator : {};
  return {
    text: typeof src.text === 'string' ? src.text : defaults.text,
    color: sanitizeHexColor(src.color, defaults.color),
    spacingPx: clampNumber(
      src.spacingPx,
      BOUNDS.spacingPx.min,
      BOUNDS.spacingPx.max,
      defaults.spacingPx,
    ),
  };
}

function validateSingleMessage(rawMsg, index) {
  const src = isPlainObject(rawMsg) ? rawMsg : {};
  const fallbackId = `msg_${index + 1}`;
  const color =
    typeof src.color === 'string' && src.color.trim() !== ''
      ? sanitizeHexColor(src.color, '')
      : '';
  return {
    id: sanitizeNonEmptyString(src.id, fallbackId),
    text: typeof src.text === 'string' ? src.text : '',
    color,
    enabled: typeof src.enabled === 'boolean' ? src.enabled : true,
  };
}

function validateMessages(rawMessages, fallbackMessages) {
  if (!Array.isArray(rawMessages)) {
    return fallbackMessages;
  }
  return rawMessages.map((item, idx) => validateSingleMessage(item, idx));
}

export function validateProfile(raw) {
  const defaults = createDefaultProfile();
  if (!isPlainObject(raw)) {
    return defaults;
  }

  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? raw.updatedAt
      : defaults.updatedAt;

  return {
    id: sanitizeNonEmptyString(raw.id, defaults.id),
    name: sanitizeNonEmptyString(raw.name, defaults.name),
    updatedAt,
    speedPxPerSec: clampNumber(
      raw.speedPxPerSec,
      BOUNDS.speedPxPerSec.min,
      BOUNDS.speedPxPerSec.max,
      defaults.speedPxPerSec,
    ),
    direction: raw.direction === 'ltr' ? 'ltr' : 'rtl',
    font: validateFont(raw.font, defaults.font),
    readability: validateReadability(raw.readability, defaults.readability),
    background: validateBackground(raw.background, defaults.background),
    separator: validateSeparator(raw.separator, defaults.separator),
    messages: validateMessages(raw.messages, defaults.messages),
  };
}

export function validateAppState(raw) {
  if (!isPlainObject(raw)) {
    return createDefaultAppState();
  }

  const rawProfiles = Array.isArray(raw.profiles) ? raw.profiles : [];
  const validProfiles = rawProfiles
    .filter((item) => isPlainObject(item))
    .map((item) => validateProfile(item));

  const profiles =
    validProfiles.length > 0 ? validProfiles : [createDefaultProfile('General')];

  const hasActiveMatch = profiles.some((p) => p.id === raw.activeProfileId);
  const activeProfileId = hasActiveMatch ? raw.activeProfileId : profiles[0].id;

  return {
    version: SCHEMA_VERSION,
    activeProfileId,
    profiles,
  };
}
