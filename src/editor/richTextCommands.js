function isInsideEditor(editorEl, node) {
  return Boolean(editorEl && node && (node === editorEl || editorEl.contains(node)));
}

export function getValidEditorRange(editorEl, fallbackRange = null) {
  const sel = window.getSelection?.();
  if (sel && sel.rangeCount > 0) {
    const live = sel.getRangeAt(0);
    if (isInsideEditor(editorEl, live.commonAncestorContainer)) {
      return live;
    }
  }
  if (fallbackRange && isInsideEditor(editorEl, fallbackRange.commonAncestorContainer)) {
    return fallbackRange;
  }
  return null;
}

export function restoreSelectionRange(range) {
  if (!range || !window.getSelection) return;
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function stripConflictingFormatting(fragment, attrToClear) {
  const selector = attrToClear === 'rtColor' ? '[data-rt-color]' : '[data-rt-bg]';
  for (const el of Array.from(fragment.querySelectorAll(selector))) {
    if (attrToClear === 'rtColor') {
      delete el.dataset.rtColor;
      el.style.color = '';
    } else {
      delete el.dataset.rtBg;
      el.classList.remove('rte-pill');
      el.style.backgroundColor = '';
    }
    if (!el.dataset.rtColor && !el.dataset.rtBg && !el.getAttribute('class')) {
      el.replaceWith(...el.childNodes);
    }
  }
}

export function toggleBoldOrItalic(editorEl, savedRange, tagType) {
  const range = getValidEditorRange(editorEl, savedRange);
  if (!range || range.collapsed) return null;
  restoreSelectionRange(range);

  const cmd = tagType === 'bold' ? 'bold' : 'italic';
  if (typeof document.execCommand === 'function') {
    try {
      if (document.execCommand(cmd, false, null)) {
        return getValidEditorRange(editorEl, null);
      }
    } catch {
      // Fallback to DOM range wrapping below
    }
  }

  const doc = editorEl.ownerDocument || document;
  const tagName = tagType === 'bold' ? 'strong' : 'em';
  const parentEl = range.commonAncestorContainer.parentElement;
  const existing = parentEl?.closest?.(tagName);
  if (existing && editorEl.contains(existing)) {
    const kids = Array.from(existing.childNodes);
    existing.replaceWith(...kids);
    const next = doc.createRange();
    if (kids.length > 0) {
      next.setStartBefore(kids[0]);
      next.setEndAfter(kids[kids.length - 1]);
    }
    restoreSelectionRange(next);
    return next;
  }

  const wrapper = doc.createElement(tagName);
  wrapper.appendChild(range.extractContents());
  range.insertNode(wrapper);
  const next = doc.createRange();
  next.selectNodeContents(wrapper);
  restoreSelectionRange(next);
  return next;
}

export function applyColorOrHighlightRange(editorEl, savedRange, kind, hex) {
  const range = getValidEditorRange(editorEl, savedRange);
  if (!range || range.collapsed) return null;

  const doc = editorEl.ownerDocument || document;
  const contents = range.extractContents();
  stripConflictingFormatting(contents, kind === 'color' ? 'rtColor' : 'rtBg');

  const span = doc.createElement('span');
  if (kind === 'color') {
    span.dataset.rtColor = hex;
    span.style.color = hex;
  } else {
    span.className = 'rte-pill';
    span.dataset.rtBg = hex;
    span.style.backgroundColor = hex;
  }

  span.appendChild(contents);
  range.insertNode(span);
  const next = doc.createRange();
  next.selectNodeContents(span);
  restoreSelectionRange(next);
  return next;
}

function flattenFragmentToPlain(node, doc, outFrag) {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) {
      outFrag.appendChild(doc.createTextNode(child.textContent || ''));
    } else if (child.nodeType === 1 && child.tagName.toUpperCase() === 'IMG') {
      outFrag.appendChild(child.cloneNode(true));
    } else if (child.nodeType === 1) {
      flattenFragmentToPlain(child, doc, outFrag);
    }
  }
}

function unwrapStyledAncestorsIfFull(editorEl, range) {
  let node = range.commonAncestorContainer;
  if (node.nodeType === 3) node = node.parentElement;
  while (node && node !== editorEl && editorEl.contains(node)) {
    const parent = node.parentElement;
    const tag = node.tagName?.toUpperCase();
    const isStyled =
      tag === 'STRONG' || tag === 'B' || tag === 'EM' || tag === 'I' || tag === 'SPAN';
    if (isStyled && node.textContent === range.toString()) {
      const first = node.firstChild;
      const last = node.lastChild;
      node.replaceWith(...node.childNodes);
      if (first && last) {
        range.setStartBefore(first);
        range.setEndAfter(last);
      }
    }
    node = parent;
  }
}

export function clearFormattingInRange(editorEl, savedRange) {
  const range = getValidEditorRange(editorEl, savedRange);
  if (!range || range.collapsed) return null;

  const doc = editorEl.ownerDocument || document;
  unwrapStyledAncestorsIfFull(editorEl, range);

  const extracted = range.extractContents();
  const cleanFrag = doc.createDocumentFragment();
  flattenFragmentToPlain(extracted, doc, cleanFrag);
  const insertedNodes = Array.from(cleanFrag.childNodes);
  range.insertNode(cleanFrag);

  if (insertedNodes.length > 0) {
    const next = doc.createRange();
    next.setStartBefore(insertedNodes[0]);
    next.setEndAfter(insertedNodes[insertedNodes.length - 1]);
    restoreSelectionRange(next);
    return next;
  }
  return null;
}

export function computeFloatingAnchor(editorEl, wrapEl) {
  const sel = window.getSelection?.();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!isInsideEditor(editorEl, range.commonAncestorContainer)) return null;

  const rect = range.getBoundingClientRect();
  const wrapRect = wrapEl.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    return { top: 4, left: 8 };
  }
  const rawLeft = rect.left - wrapRect.left + rect.width / 2;
  const clampedLeft = Math.max(120, Math.min(wrapRect.width - 120, rawLeft));
  const top = Math.max(4, rect.top - wrapRect.top - 42);
  return { top, left: clampedLeft };
}
