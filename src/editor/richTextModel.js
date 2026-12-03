import { isSafeHttpUrl, parseMessageTokens, sanitizeEmoteAlt } from '../shared/parser.js';
import { sanitizeHexColor } from '../shared/schema.js';

export function wrapTextSelection(text, start, end, prefix, suffix = prefix) {
  const selected = text.slice(start, end);
  const nextText = `${text.slice(0, start)}${prefix}${selected}${suffix}${text.slice(end)}`;
  return { nextText, nextStart: start + prefix.length, nextEnd: end + prefix.length };
}

export function insertTextAtCursor(text, start, end, snippet) {
  const nextText = `${text.slice(0, start)}${snippet}${text.slice(end)}`;
  const cursor = start + snippet.length;
  return { nextText, nextStart: cursor, nextEnd: cursor };
}

export function cssColorToHex(rawColor) {
  if (typeof rawColor !== 'string' || !rawColor.trim()) return '';
  const directHex = sanitizeHexColor(rawColor.trim(), '');
  if (directHex) return directHex.toUpperCase();

  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(rawColor.trim());
  if (!rgbMatch) return '';
  const toHex = (n) => Math.min(255, Number(n)).toString(16).padStart(2, '0');
  return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`.toUpperCase();
}

const DEFAULT_STYLE = Object.freeze({ bold: false, italic: false, color: '', bg: '' });

export function tokensToFlatRuns(tokens, inherited = DEFAULT_STYLE, out = []) {
  for (const token of tokens || []) {
    if (!token || typeof token !== 'object') continue;
    if (token.type === 'emote' && isSafeHttpUrl(token.value)) {
      out.push({ kind: 'emote', value: token.value, alt: token.alt || '' });
      continue;
    }
    if (token.type === 'text') {
      if (token.value) out.push({ kind: 'text', text: token.value, ...inherited });
      continue;
    }
    const nextStyle = {
      bold: inherited.bold || token.type === 'bold',
      italic: inherited.italic || token.type === 'italic',
      color: token.type === 'color' ? sanitizeHexColor(token.color, inherited.color) : inherited.color,
      bg: token.type === 'bg' ? sanitizeHexColor(token.color, inherited.bg) : inherited.bg,
    };
    tokensToFlatRuns(token.children || [], nextStyle, out);
  }
  return out;
}

export function mergeAdjacentRuns(runs) {
  const merged = [];
  for (const run of runs) {
    if (run.kind === 'emote') {
      merged.push(run);
      continue;
    }
    if (!run.text) continue;
    const prev = merged[merged.length - 1];
    const sameStyle =
      prev &&
      prev.kind === 'text' &&
      prev.bold === run.bold &&
      prev.italic === run.italic &&
      prev.color === run.color &&
      prev.bg === run.bg;
    if (sameStyle) prev.text += run.text;
    else merged.push({ ...run });
  }
  return merged;
}

export function runsToMarkup(runs) {
  let out = '';
  for (const run of mergeAdjacentRuns(runs)) {
    if (run.kind === 'emote') {
      const safeAlt = sanitizeEmoteAlt(run.alt);
      out += safeAlt ? `[emote:${safeAlt}|${run.value}]` : `[emote:${run.value}]`;
      continue;
    }
    let seg = run.text;
    if (run.italic) seg = `*${seg}*`;
    if (run.bold) seg = `**${seg}**`;
    if (run.bg) seg = `[bg:${run.bg}]${seg}[/bg]`;
    if (run.color) seg = `[color:${run.color}]${seg}[/color]`;
    out += seg;
  }
  return out;
}

function createRunDomNode(run, doc) {
  if (run.kind === 'emote') {
    const img = doc.createElement('img');
    img.className = 'rte-emote';
    img.dataset.rtEmote = '1';
    img.src = run.value;
    img.alt = sanitizeEmoteAlt(run.alt);
    if (img.alt) img.title = img.alt;
    img.contentEditable = 'false';
    return img;
  }

  let node = doc.createTextNode(run.text);
  if (run.italic) { const em = doc.createElement('em'); em.appendChild(node); node = em; }
  if (run.bold) { const st = doc.createElement('strong'); st.appendChild(node); node = st; }
  if (run.bg || run.color) {
    const span = doc.createElement('span');
    if (run.bg) {
      span.className = 'rte-pill';
      span.dataset.rtBg = run.bg;
      span.style.backgroundColor = run.bg;
    }
    if (run.color) {
      span.dataset.rtColor = run.color;
      span.style.color = run.color;
    }
    span.appendChild(node);
    node = span;
  }
  return node;
}

export function populateEditorDom(editorEl, markup) {
  const doc = editorEl.ownerDocument || document;
  editorEl.replaceChildren();
  const runs = mergeAdjacentRuns(tokensToFlatRuns(parseMessageTokens(markup || '')));
  for (const run of runs) {
    editorEl.appendChild(createRunDomNode(run, doc));
  }
}

function collectDomRuns(nodeList, inherited = DEFAULT_STYLE, out = []) {
  for (const node of nodeList) {
    if (node.nodeType === 3) {
      const txt = (node.textContent || '').replace(/\u200B/g, '');
      if (txt) out.push({ kind: 'text', text: txt, ...inherited });
      continue;
    }
    if (node.nodeType !== 1) continue;
    const tag = node.tagName.toUpperCase();
    if (tag === 'BR') { out.push({ kind: 'text', text: ' ', ...inherited }); continue; }
    if (tag === 'IMG') {
      const src = node.getAttribute('src') || '';
      if (isSafeHttpUrl(src)) out.push({ kind: 'emote', value: src, alt: (node.getAttribute('alt') || '').trim() });
      continue;
    }
    const fg = node.dataset?.rtColor || cssColorToHex(node.style?.color) || inherited.color;
    const bg = node.dataset?.rtBg || cssColorToHex(node.style?.backgroundColor) || inherited.bg;
    const next = {
      bold: inherited.bold || tag === 'STRONG' || tag === 'B' || Number(node.style?.fontWeight) >= 600,
      italic: inherited.italic || tag === 'EM' || tag === 'I' || node.style?.fontStyle === 'italic',
      color: fg,
      bg,
    };
    collectDomRuns(node.childNodes, next, out);
  }
  return out;
}

export function serializeEditorDom(editorEl) {
  if (!editorEl) return '';
  return runsToMarkup(collectDomRuns(editorEl.childNodes));
}

export function stripMarkupToPlainText(markup) {
  if (typeof markup !== 'string' || !markup) return '';
  return tokensToFlatRuns(parseMessageTokens(markup))
    .map((run) => (run.kind === 'emote' ? `:${run.alt || 'emote'}:` : run.text))
    .join('');
}
