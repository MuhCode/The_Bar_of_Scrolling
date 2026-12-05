import { sanitizeHexColor } from './schema.js';

const BRACKET_OPEN_RE = /^\[(color|bg):(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})\]/;
const EMOTE_TAG_RE = /^\[emote:([^\]]+)\]/;

export function sanitizeEmoteAlt(alt) {
  if (typeof alt !== 'string') {
    return '';
  }
  return alt.replace(/[[\]|\r\n]+/g, '').trim();
}

export function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || url.trim().length === 0) {
    return false;
  }
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeEmoteSource(src) {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  return isSafeHttpUrl(trimmed) || SAFE_DATA_IMAGE_RE.test(trimmed);
}

function appendPlainText(tokens, text) {
  if (text.length === 0) {
    return;
  }
  const prev = tokens[tokens.length - 1];
  if (prev && prev.type === 'text') {
    prev.value += text;
    return;
  }
  tokens.push({ type: 'text', value: text });
}

function matchEmoteToken(input, pos) {
  const match = EMOTE_TAG_RE.exec(input.slice(pos));
  if (!match) {
    return null;
  }
  const rawPayload = match[1];
  const pipeIdx = rawPayload.indexOf('|');
  const alt = pipeIdx >= 0 ? rawPayload.slice(0, pipeIdx).trim() : '';
  const rawUrl = pipeIdx >= 0 ? rawPayload.slice(pipeIdx + 1).trim() : rawPayload.trim();

  if (!isSafeEmoteSource(rawUrl)) {
    return null;
  }

  return {
    token: { type: 'emote', value: rawUrl, alt },
    nextIndex: pos + match[0].length,
  };
}

function findBalancedBracketClose(input, tagType, startPos) {
  const openPrefix = `[${tagType}:`;
  const closeTag = `[/${tagType}]`;
  let depth = 1;
  let idx = startPos;

  while (idx < input.length) {
    if (input.startsWith(closeTag, idx)) {
      depth -= 1;
      if (depth === 0) return idx;
      idx += closeTag.length;
      continue;
    }
    if (input.startsWith(openPrefix, idx)) {
      const nextBracket = input.indexOf(']', idx + openPrefix.length);
      if (nextBracket !== -1) {
        depth += 1;
        idx = nextBracket + 1;
        continue;
      }
    }
    idx += 1;
  }
  return -1;
}

function matchBracketToken(input, pos) {
  const openMatch = BRACKET_OPEN_RE.exec(input.slice(pos));
  if (!openMatch) {
    return null;
  }
  const tagType = openMatch[1];
  const color = openMatch[2];
  const contentStart = pos + openMatch[0].length;
  const closeTag = `[/${tagType}]`;
  const closeIdx = findBalancedBracketClose(input, tagType, contentStart);
  if (closeIdx === -1) {
    return null;
  }

  const innerValue = input.slice(contentStart, closeIdx);
  return {
    token: {
      type: tagType,
      color,
      value: innerValue,
      children: parseMessageTokens(innerValue),
    },
    nextIndex: closeIdx + closeTag.length,
  };
}

function findItalicClose(input, startPos) {
  let inBold = false;
  let idx = startPos;
  while (idx < input.length) {
    if (input.startsWith('**', idx)) {
      inBold = !inBold;
      idx += 2;
      continue;
    }
    if (!inBold && input[idx] === '*') {
      return idx;
    }
    idx += 1;
  }
  return -1;
}

function matchBoldOrItalicToken(input, pos) {
  if (input.startsWith('**', pos)) {
    let closeIdx = input.indexOf('**', pos + 2);
    if (closeIdx <= pos + 2) {
      return null;
    }
    if (input[closeIdx + 2] === '*' && input.slice(pos + 2, closeIdx).includes('*')) {
      closeIdx += 1;
    }
    const innerValue = input.slice(pos + 2, closeIdx);
    return {
      token: {
        type: 'bold',
        value: innerValue,
        children: parseMessageTokens(innerValue),
      },
      nextIndex: closeIdx + 2,
    };
  }

  if (input[pos] === '*') {
    const closeIdx = findItalicClose(input, pos + 1);
    if (closeIdx <= pos + 1) {
      return null;
    }
    const innerValue = input.slice(pos + 1, closeIdx);
    return {
      token: {
        type: 'italic',
        value: innerValue,
        children: parseMessageTokens(innerValue),
      },
      nextIndex: closeIdx + 1,
    };
  }

  return null;
}

function matchInlineToken(input, pos) {
  const ch = input[pos];
  if (ch !== '[' && ch !== '*') {
    return null;
  }
  return (
    matchEmoteToken(input, pos) ||
    matchBracketToken(input, pos) ||
    matchBoldOrItalicToken(input, pos)
  );
}

export function parseMessageTokens(input) {
  if (typeof input !== 'string' || input.length === 0) {
    return [];
  }

  const tokens = [];
  let pos = 0;

  while (pos < input.length) {
    const matched = matchInlineToken(input, pos);
    if (matched) {
      tokens.push(matched.token);
      pos = matched.nextIndex;
      continue;
    }

    const step = input.startsWith('**', pos) ? 2 : 1;
    appendPlainText(tokens, input.slice(pos, pos + step));
    pos += step;
  }

  return tokens;
}

function createEmoteElement(token, doc) {
  const altText = typeof token.alt === 'string' ? token.alt : '';
  if (!isSafeEmoteSource(token.value)) {
    return doc.createTextNode(altText);
  }

  const img = doc.createElement('img');
  img.className = 'ticker-emote';
  img.src = token.value.trim();
  img.alt = altText;
  img.loading = 'eager';
  img.decoding = 'async';
  img.onerror = () => {
    const fallback = doc.createElement('span');
    fallback.className = 'ticker-emote-fallback';
    fallback.textContent = altText;
    if (img.parentNode) {
      img.parentNode.replaceChild(fallback, img);
    }
  };
  return img;
}

function renderChildContent(token, doc) {
  if (Array.isArray(token.children)) {
    return renderTokensToFragment(token.children, doc);
  }
  return doc.createTextNode(typeof token.value === 'string' ? token.value : '');
}

function createColorElement(token, doc) {
  const span = doc.createElement('span');
  span.className = 'ticker-inline-color';
  const safeColor = sanitizeHexColor(token.color, '');
  if (safeColor) {
    span.style.color = safeColor;
    span.style.webkitTextFillColor = safeColor;
  }
  span.appendChild(renderChildContent(token, doc));
  return span;
}

function createBgPillElement(token, doc) {
  const pill = doc.createElement('span');
  pill.className = 'ticker-bg-pill';
  const safeBg = sanitizeHexColor(token.color, '');
  if (safeBg) {
    pill.style.backgroundColor = safeBg;
  }
  pill.appendChild(renderChildContent(token, doc));
  return pill;
}

function renderSingleToken(token, doc) {
  if (!token || typeof token !== 'object') {
    return doc.createTextNode('');
  }

  switch (token.type) {
    case 'bold': {
      const strong = doc.createElement('strong');
      strong.appendChild(renderChildContent(token, doc));
      return strong;
    }
    case 'italic': {
      const em = doc.createElement('em');
      em.appendChild(renderChildContent(token, doc));
      return em;
    }
    case 'color':
      return createColorElement(token, doc);
    case 'bg':
      return createBgPillElement(token, doc);
    case 'emote':
      return createEmoteElement(token, doc);
    case 'text':
    default:
      return doc.createTextNode(typeof token.value === 'string' ? token.value : '');
  }
}

export function renderTokensToFragment(tokens, doc = document) {
  const fragment = doc.createDocumentFragment();
  if (!Array.isArray(tokens)) {
    return fragment;
  }

  for (const token of tokens) {
    fragment.appendChild(renderSingleToken(token, doc));
  }

  return fragment;
}
