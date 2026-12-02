const RAINBOW_STOPS =
  '#ff4d4d, #facc15, #4ade80, #38bdf8, #a855f7, #ec4899, #ff4d4d';

function buildFlowGradient(colors, angleDeg = 90) {
  const c1 = colors[0] || '#ffffff';
  const c2 = colors[1] || '#38bdf8';
  const c3 = colors[2];
  const loopStops = c3
    ? `${c1}, ${c2}, ${c3}, ${c2}, ${c1}`
    : `${c1}, ${c2}, ${c1}`;
  return `linear-gradient(${angleDeg}deg, ${loopStops})`;
}

function buildStaticGradient(colors, angleDeg = 90) {
  const stops = colors.filter(Boolean).join(', ');
  return `linear-gradient(${angleDeg}deg, ${stops})`;
}

export function resolveBorderPadding(placement, widthPx) {
  const w = `${widthPx}px`;
  switch (placement) {
    case 'all':
      return w;
    case 'top':
      return `${w} 0 0 0`;
    case 'bottom':
      return `0 0 ${w} 0`;
    case 'top-bottom':
    default:
      return `${w} 0`;
  }
}

function applySurfacePaint(style, paint) {
  const colors = paint.colors || ['#38BDF8', '#818CF8'];
  style.backgroundImage = 'none';
  style.backgroundColor = 'transparent';
  style.backgroundSize = '100% 100%';
  style.animation = 'none';

  switch (paint.mode) {
    case 'gradient':
      style.backgroundImage = buildStaticGradient(colors, paint.angleDeg);
      break;
    case 'flowing':
      style.backgroundImage = buildFlowGradient(colors, paint.angleDeg);
      style.backgroundSize = '200% 200%';
      style.animation = `ticker-bg-flow ${paint.speedSec}s linear infinite`;
      break;
    case 'pulse':
      style.setProperty('--bar-c1', colors[0]);
      style.setProperty('--bar-c2', colors[1] || colors[0]);
      style.animation = `ticker-bg-pulse ${paint.speedSec}s ease-in-out infinite`;
      break;
    case 'rainbow':
      style.backgroundImage = `linear-gradient(90deg, ${RAINBOW_STOPS})`;
      style.backgroundSize = '200% 100%';
      style.animation = `ticker-bg-flow ${paint.speedSec}s linear infinite`;
      break;
    case 'solid':
    default:
      style.backgroundColor = colors[0];
      break;
  }
}

export function syncBarBorderElement(viewportEl, barBorder) {
  const doc = viewportEl.ownerDocument || document;
  let borderEl = viewportEl.querySelector(':scope > .ticker-border-layer');
  if (!barBorder?.enabled) {
    if (borderEl) borderEl.style.display = 'none';
    return;
  }
  if (!borderEl) {
    borderEl = doc.createElement('div');
    borderEl.className = 'ticker-border-layer';
    viewportEl.appendChild(borderEl);
  }
  borderEl.style.display = 'block';
  borderEl.style.padding = resolveBorderPadding(barBorder.placement, barBorder.widthPx);
  applySurfacePaint(borderEl.style, barBorder.paint);
}

function computeTextFillRules(fill, animations) {
  const colors = fill?.colors || ['#FFFFFF', '#38BDF8'];
  const rules = { color: colors[0], bgImage: 'none', bgSize: '100% 100%', clipText: false };

  if (fill?.mode === 'gradient') {
    rules.bgImage = buildStaticGradient(colors, fill.angleDeg);
    rules.clipText = true;
  } else if (fill?.mode === 'flowing') {
    rules.bgImage = buildFlowGradient(colors, fill.angleDeg);
    rules.bgSize = '200% 200%';
    rules.clipText = true;
    animations.push(`ticker-bg-flow ${fill.speedSec}s linear infinite`);
  } else if (fill?.mode === 'rainbow') {
    rules.bgImage = `linear-gradient(90deg, ${RAINBOW_STOPS})`;
    rules.bgSize = '200% 100%';
    rules.clipText = true;
    animations.push(`ticker-bg-flow ${fill.speedSec}s linear infinite`);
  } else if (fill?.mode === 'pulse') {
    animations.push(`ticker-fill-pulse ${fill.speedSec}s ease-in-out infinite`);
  }
  return rules;
}

export function applyMessagePaintStyles(el, messageItem, outlineWidthPx) {
  const fill = messageItem.fill || { mode: 'solid', colors: ['#FFFFFF', '#38BDF8'], speedSec: 4 };
  const outline = messageItem.outline || { enabled: true, mode: 'solid', colors: ['#000000'], speedSec: 4 };
  const animations = [];
  const fillRules = computeTextFillRules(fill, animations);
  const s = el.style;

  s.color = fillRules.color;
  s.setProperty('--fill-c1', fill.colors?.[0] || '#FFFFFF');
  s.setProperty('--fill-c2', fill.colors?.[1] || fill.colors?.[0] || '#38BDF8');

  if (fillRules.clipText) {
    el.classList.add('is-clipped-fill');
    s.backgroundImage = fillRules.bgImage;
    s.backgroundSize = fillRules.bgSize;
  }

  const strokePx = outline.enabled && outlineWidthPx > 0 ? `${outlineWidthPx}px` : '0px';
  const strokeColor = outline.colors?.[0] || '#000000';
  s.webkitTextStroke = `${strokePx} ${strokeColor}`;

  if (outline.enabled && outlineWidthPx > 0) {
    if (outline.mode === 'pulse') {
      s.setProperty('--stroke-c1', strokeColor);
      s.setProperty('--stroke-c2', outline.colors?.[1] || strokeColor);
      animations.push(`ticker-stroke-pulse ${outline.speedSec}s ease-in-out infinite`);
    } else if (outline.mode === 'rainbow') {
      animations.push(`ticker-rainbow-stroke ${outline.speedSec}s linear infinite`);
    }
  }

  if (animations.length > 0) {
    s.animation = animations.join(', ');
  }
}
