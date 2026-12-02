import { isSafeHttpUrl, parseMessageTokens } from '../shared/parser.js';
import { sanitizeHexColor } from '../shared/schema.js';

export function wrapTextSelection(text, start, end, prefix, suffix = prefix) {
  const selected = text.slice(start, end);
  const nextText = `${text.slice(0, start)}${prefix}${selected}${suffix}${text.slice(end)}`;
  return {
    nextText,
    nextStart: start + prefix.length,
    nextEnd: end + prefix.length,
  };
}

export function insertTextAtCursor(text, start, end, snippet) {
  const nextText = `${text.slice(0, start)}${snippet}${text.slice(end)}`;
  const cursor = start + snippet.length;
  return { nextText, nextStart: cursor, nextEnd: cursor };
}

export function cssColorToHex(rawColor) {
  if (typeof rawColor !== 'string' || !rawColor.trim()) return '';
  const directHex = sanitizeHexColor(rawColor.trim(), '');
  if (directHex) return directHex;

  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(
    rawColor.trim(),
  );
  if (!rgbMatch) return '';
  const toHex = (n) => Math.min(255, Number(n)).toString(16).padStart(2, '0');
  return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`.toUpperCase();
}

function createVisualEmoteImg(token, doc) {
  const img = doc.createElement('img');
  img.className = 'rte-emote';
  img.dataset.rtEmote = '1';
  img.src = token.value;
  img.alt = token.alt || '';
  img.contentEditable = 'false';
  return img;
}

function buildVisualNode(token, doc) {
  if (!token || typeof token !== 'object') return doc.createTextNode('');
  const appendKids = (el) => {
    for (const child of token.children || []) el.appendChild(buildVisualNode(child, doc));
    return el;
  };

  if (token.type === 'bold') return appendKids(doc.createElement('strong'));
  if (token.type === 'italic') return appendKids(doc.createElement('em'));
  if (token.type === 'color') {
    const span = doc.createElement('span');
    const hex = sanitizeHexColor(token.color, '#38BDF8');
    span.dataset.rtColor = hex;
    span.style.color = hex;
    return appendKids(span);
  }
  if (token.type === 'bg') {
    const pill = doc.createElement('span');
    const hex = sanitizeHexColor(token.color, '#2563EB');
    pill.className = 'rte-pill';
    pill.dataset.rtBg = hex;
    pill.style.backgroundColor = hex;
    return appendKids(pill);
  }
  if (token.type === 'emote' && isSafeHttpUrl(token.value)) {
    return createVisualEmoteImg(token, doc);
  }
  return doc.createTextNode(token.value || '');
}

export function populateEditorDom(editorEl, markup) {
  const doc = editorEl.ownerDocument || document;
  editorEl.replaceChildren();
  const tokens = parseMessageTokens(markup || '');
  for (const token of tokens) {
    editorEl.appendChild(buildVisualNode(token, doc));
  }
}

function wrapElementSerialization(el, innerText) {
  let result = innerText;
  const tag = el.tagName.toUpperCase();
  const bgHex = el.dataset?.rtBg || cssColorToHex(el.style?.backgroundColor);
  const fgHex =
    el.dataset?.rtColor ||
    cssColorToHex(el.style?.color) ||
    cssColorToHex(el.getAttribute?.('color'));

  if (fgHex) result = `[color:${fgHex}]${result}[/color]`;
  if (bgHex) result = `[bg:${bgHex}]${result}[/bg]`;
  if (tag === 'EM' || tag === 'I' || el.style?.fontStyle === 'italic') {
    result = `*${result}*`;
  }
  if (tag === 'STRONG' || tag === 'B' || Number(el.style?.fontWeight) >= 600) {
    result = `**${result}**`;
  }
  return result;
}

function serializeNode(node) {
  if (node.nodeType === 3) {
    return (node.textContent || '').replace(/\u200B/g, '');
  }
  if (node.nodeType !== 1) return '';

  const tag = node.tagName.toUpperCase();
  if (tag === 'BR') return ' ';
  if (tag === 'IMG') {
    const src = node.getAttribute('src') || '';
    if (!isSafeHttpUrl(src)) return '';
    const alt = (node.getAttribute('alt') || '').trim();
    return alt ? `[emote:${alt}|${src}]` : `[emote:${src}]`;
  }

  const inner = serializeChildList(node.childNodes);
  if (!inner) return '';
  return wrapElementSerialization(node, inner);
}

function serializeChildList(nodeList) {
  let out = '';
  for (const child of nodeList) {
    out += serializeNode(child);
  }
  return out;
}

export function serializeEditorDom(editorEl) {
  if (!editorEl) return '';
  return serializeChildList(editorEl.childNodes);
}

export function stripMarkupToPlainText(markup) {
  if (typeof markup !== 'string' || !markup) return '';
  return markup
    .replace(/\[emote:([^|\]]+)\|[^\]]+\]/g, ':$1:')
    .replace(/\[emote:[^\]]+\]/g, ':emote:')
    .replace(/\[\/?(?:color|bg)(?::[^\]]+)?\]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1');
}
