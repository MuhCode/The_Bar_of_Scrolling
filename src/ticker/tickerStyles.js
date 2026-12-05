import { isSafeEmoteSource, parseMessageTokens, renderTokensToFragment } from '../shared/parser.js';
import { syncBarBorderElement } from './paintCss.js';

export function hexToRgba(hex, opacity) {
  const clean = typeof hex === 'string' ? hex.trim().replace(/^#/, '') : '000000';
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);

  const intVal = Number.parseInt(expanded, 16);
  const r = Number.isNaN(intVal) ? 0 : (intVal >> 16) & 255;
  const g = Number.isNaN(intVal) ? 0 : (intVal >> 8) & 255;
  const b = Number.isNaN(intVal) ? 0 : intVal & 255;
  const safeAlpha = Math.min(Math.max(Number(opacity) || 0, 0), 1);

  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
}

export function ensureLocalFontsReady(doc = document, onFontLoad = null) {
  if (typeof onFontLoad !== 'function' || !doc) return;
  if (doc.fonts?.ready) {
    doc.fonts.ready.then(onFontLoad);
  } else {
    onFontLoad();
  }
}

export function applyProfileStylesToViewport(viewportEl, profile, onFontLoad = null) {
  if (!viewportEl || !profile) {
    return;
  }

  const { font, readability, background, barBorder } = profile;
  const escapedFamily = font.family.replace(/["\\]/g, '');
  const style = viewportEl.style;

  style.setProperty(
    '--ticker-font-family',
    `"${escapedFamily} Variable", "${escapedFamily}", system-ui, -apple-system, sans-serif`,
  );
  style.setProperty('--ticker-font-size', `${font.sizePx}px`);
  style.setProperty('--ticker-font-weight', String(font.weight));
  style.setProperty('--ticker-text-color', font.defaultColor);

  const shadowVal = readability.shadowEnabled
    ? `drop-shadow(0 2px 4px ${readability.shadowColor})`
    : 'none';
  style.setProperty('--ticker-drop-shadow', shadowVal);

  style.backgroundColor = background.enabled
    ? hexToRgba(background.color, background.opacity)
    : 'transparent';
  style.padding = `${background.paddingY}px 0`;
  style.borderRadius = `${background.borderRadiusPx}px`;

  syncBarBorderElement(viewportEl, barBorder);
  ensureLocalFontsReady(viewportEl.ownerDocument, onFontLoad);
}

export function measureElementWidth(el) {
  return el.getBoundingClientRect().width;
}

export function setItemTransform(el, x) {
  el.style.transform = `translate3d(${x}px, -50%, 0)`;
}

export function createSeparatorNode(doc, separator) {
  const sep = doc.createElement('span');
  sep.className = 'ticker-separator';
  sep.style.color = separator.color;
  sep.style.margin = `0 ${separator.spacingPx}px`;

  const rawText = typeof separator.text === 'string' ? separator.text : '';
  const trimmed = rawText.trim();
  const normalized =
    isSafeEmoteSource(trimmed) && !trimmed.startsWith('[emote:')
      ? `[emote:divider|${trimmed}]`
      : rawText;

  sep.appendChild(renderTokensToFragment(parseMessageTokens(normalized), doc));
  return sep;
}
