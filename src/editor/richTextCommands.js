import { parseMessageTokens } from '../shared/parser.js';
import {
  mergeAdjacentRuns,
  populateEditorDom,
  runsToMarkup,
  serializeEditorDom,
  tokensToFlatRuns,
} from './richTextModel.js';

function isInsideEditor(editorEl, node) {
  return Boolean(editorEl && node && (node === editorEl || editorEl.contains(node)));
}

function measureOffsetToPoint(root, targetNode, targetOffset) {
  let total = 0;
  let found = false;

  const walk = (node) => {
    if (found) return;
    if (node === targetNode) {
      if (node.nodeType === 3) {
        total += (node.textContent || '').slice(0, targetOffset).replace(/\u200B/g, '').length;
      } else {
        for (let i = 0; i < targetOffset; i += 1) walk(node.childNodes[i]);
      }
      found = true;
      return;
    }
    if (node.nodeType === 3) {
      total += (node.textContent || '').replace(/\u200B/g, '').length;
    } else if (node.nodeType === 1 && node.tagName.toUpperCase() === 'IMG') {
      total += 1;
    } else if (node.nodeType === 1) {
      for (const child of node.childNodes) walk(child);
    }
  };

  walk(root);
  return total;
}

export function getEditorSelectionOffsets(editorEl) {
  const sel = window.getSelection?.();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!isInsideEditor(editorEl, range.commonAncestorContainer)) return null;
  const start = measureOffsetToPoint(editorEl, range.startContainer, range.startOffset);
  const end = measureOffsetToPoint(editorEl, range.endContainer, range.endOffset);
  return start <= end ? { start, end } : { start: end, end: start };
}

function locateDomPoint(editorEl, charOffset) {
  let remaining = Math.max(0, charOffset);
  let fallbackNode = editorEl;
  let fallbackIdx = editorEl.childNodes.length;

  const search = (node) => {
    if (node.nodeType === 3) {
      const raw = node.textContent || '';
      const cleanLen = raw.replace(/\u200B/g, '').length;
      if (remaining <= cleanLen) {
        let seen = 0;
        let rawIdx = 0;
        while (rawIdx < raw.length && seen < remaining) {
          if (raw[rawIdx] !== '\u200B') seen += 1;
          rawIdx += 1;
        }
        return { node, offset: rawIdx };
      }
      remaining -= cleanLen;
      fallbackNode = node;
      fallbackIdx = raw.length;
      return null;
    }
    if (node.nodeType === 1 && node.tagName.toUpperCase() === 'IMG') {
      const parent = node.parentNode;
      const idx = Array.prototype.indexOf.call(parent.childNodes, node);
      if (remaining === 0) return { node: parent, offset: idx };
      remaining -= 1;
      if (remaining === 0) return { node: parent, offset: idx + 1 };
      return null;
    }
    for (const child of node.childNodes) {
      const hit = search(child);
      if (hit) return hit;
    }
    return null;
  };

  return search(editorEl) || { node: fallbackNode, offset: fallbackIdx };
}

export function restoreEditorSelectionOffsets(editorEl, start, end) {
  if (!editorEl || !window.getSelection) return null;
  const doc = editorEl.ownerDocument || document;
  const p1 = locateDomPoint(editorEl, start);
  const p2 = locateDomPoint(editorEl, end);
  const range = doc.createRange();
  range.setStart(p1.node, p1.offset);
  range.setEnd(p2.node, p2.offset);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  return range;
}

function splitRunsAtOffsets(runs, start, end) {
  const sliced = [];
  let cursor = 0;

  for (const run of runs) {
    const len = run.kind === 'emote' ? 1 : run.text.length;
    const runStart = cursor;
    const runEnd = cursor + len;
    cursor = runEnd;

    if (run.kind === 'emote' || runEnd <= start || runStart >= end) {
      sliced.push({ ...run, inRange: runStart >= start && runEnd <= end });
      continue;
    }
    const cut1 = Math.max(0, start - runStart);
    const cut2 = Math.min(len, end - runStart);
    if (cut1 > 0) sliced.push({ ...run, text: run.text.slice(0, cut1), inRange: false });
    if (cut2 > cut1) sliced.push({ ...run, text: run.text.slice(cut1, cut2), inRange: true });
    if (cut2 < len) sliced.push({ ...run, text: run.text.slice(cut2), inRange: false });
  }
  return sliced;
}

export function formatMarkupRange(markup, start, end, mutator) {
  if (end <= start) return markup;
  const baseRuns = mergeAdjacentRuns(tokensToFlatRuns(parseMessageTokens(markup || '')));
  const pieces = splitRunsAtOffsets(baseRuns, start, end);
  const selectedTextRuns = pieces.filter((r) => r.inRange && r.kind === 'text');
  const nextRuns = pieces.map((piece) => {
    const clean = { ...piece };
    delete clean.inRange;
    if (!piece.inRange || piece.kind !== 'text') return clean;
    return mutator(clean, selectedTextRuns);
  });
  return runsToMarkup(nextRuns);
}

function resolveRangeOffsets(editorEl, savedRangeOrOffsets) {
  if (
    savedRangeOrOffsets &&
    typeof savedRangeOrOffsets.start === 'number' &&
    typeof savedRangeOrOffsets.end === 'number'
  ) {
    return savedRangeOrOffsets;
  }
  if (savedRangeOrOffsets && typeof savedRangeOrOffsets.startOffset === 'number') {
    const start = measureOffsetToPoint(
      editorEl,
      savedRangeOrOffsets.startContainer,
      savedRangeOrOffsets.startOffset,
    );
    const end = measureOffsetToPoint(
      editorEl,
      savedRangeOrOffsets.endContainer,
      savedRangeOrOffsets.endOffset,
    );
    return { start, end };
  }
  return getEditorSelectionOffsets(editorEl);
}

function applyAndRefreshDom(editorEl, savedSel, mutator) {
  const offsets = resolveRangeOffsets(editorEl, savedSel);
  if (!offsets || offsets.end <= offsets.start) return null;
  const currentMarkup = serializeEditorDom(editorEl);
  const nextMarkup = formatMarkupRange(currentMarkup, offsets.start, offsets.end, mutator);
  populateEditorDom(editorEl, nextMarkup);
  restoreEditorSelectionOffsets(editorEl, offsets.start, offsets.end);
  return offsets;
}

export function toggleBoldOrItalic(editorEl, savedSel, tagType) {
  const key = tagType === 'bold' ? 'bold' : 'italic';
  return applyAndRefreshDom(editorEl, savedSel, (run, allSelected) => {
    const allHaveIt = allSelected.every((r) => Boolean(r[key]));
    return { ...run, [key]: !allHaveIt };
  });
}

export function applyColorOrHighlightRange(editorEl, savedSel, kind, hex) {
  const key = kind === 'color' ? 'color' : 'bg';
  return applyAndRefreshDom(editorEl, savedSel, (run) => ({
    ...run,
    [key]: hex.toUpperCase(),
  }));
}

export function clearFormattingInRange(editorEl, savedSel) {
  return applyAndRefreshDom(editorEl, savedSel, (run) => ({
    ...run,
    bold: false,
    italic: false,
    color: '',
    bg: '',
  }));
}

function measureRunsLength(runs) {
  let total = 0;
  for (const run of runs) {
    total += run.kind === 'emote' ? 1 : run.text.length;
  }
  return total;
}

function spliceRunsAtRange(baseRuns, start, end, insertedRuns) {
  const out = [];
  let cursor = 0;
  let inserted = false;

  for (const run of baseRuns) {
    const len = run.kind === 'emote' ? 1 : run.text.length;
    const runStart = cursor;
    const runEnd = cursor + len;
    cursor = runEnd;

    if (!inserted && runStart >= start) {
      out.push(...insertedRuns);
      inserted = true;
    }
    if (runEnd <= start || runStart >= end) {
      out.push({ ...run });
      continue;
    }
    if (run.kind === 'text') {
      const pre = run.text.slice(0, Math.max(0, start - runStart));
      const post = run.text.slice(Math.min(len, end - runStart));
      if (pre) out.push({ ...run, text: pre });
      if (!inserted) {
        out.push(...insertedRuns);
        inserted = true;
      }
      if (post) out.push({ ...run, text: post });
    } else if (!inserted) {
      out.push(...insertedRuns);
      inserted = true;
    }
  }

  if (!inserted) out.push(...insertedRuns);
  return out;
}

export function insertRunsAtSelection(editorEl, savedSel, insertedRuns) {
  if (!editorEl || !insertedRuns || insertedRuns.length === 0) return null;
  const baseRuns = mergeAdjacentRuns(
    tokensToFlatRuns(parseMessageTokens(serializeEditorDom(editorEl))),
  );
  const totalLen = measureRunsLength(baseRuns);
  const rawOffsets = resolveRangeOffsets(editorEl, savedSel);
  const start = rawOffsets ? Math.min(Math.max(0, rawOffsets.start), totalLen) : totalLen;
  const end = rawOffsets ? Math.min(Math.max(start, rawOffsets.end), totalLen) : totalLen;

  const nextRuns = spliceRunsAtRange(baseRuns, start, end, insertedRuns);
  const nextMarkup = runsToMarkup(nextRuns);
  populateEditorDom(editorEl, nextMarkup);
  const nextPos = start + measureRunsLength(insertedRuns);
  restoreEditorSelectionOffsets(editorEl, nextPos, nextPos);
  return { start: nextPos, end: nextPos };
}

export function insertEmoteAtSelection(editorEl, savedSel, emoteMarkup) {
  const parsedRuns = tokensToFlatRuns(parseMessageTokens(emoteMarkup || ''));
  return insertRunsAtSelection(editorEl, savedSel, parsedRuns);
}

export function insertPlainTextInEditor(editorEl, savedSel, plainText) {
  if (!editorEl || !plainText) return null;
  if (typeof document.execCommand === 'function') {
    const inserted = document.execCommand('insertText', false, plainText);
    if (inserted) return getEditorSelectionOffsets(editorEl);
  }
  const textRun = { kind: 'text', text: plainText, bold: false, italic: false, color: '', bg: '' };
  return insertRunsAtSelection(editorEl, savedSel, [textRun]);
}
