import { parseMessageTokens, renderTokensToFragment } from '../shared/parser.js';
import { validateProfile } from '../shared/schema.js';
import { applyProfileStylesToViewport } from './tickerStyles.js';

const DEFAULT_BUFFER_PX = 400;
const MAX_ACTIVE_ITEMS = 30;
const DESPAWN_MARGIN_PX = 50;
const MAX_DELTA_SEC = 0.1;
const FALLBACK_VIEWPORT_WIDTH = 1920;

function getEnabledMessages(profile) {
  return profile.messages.filter(
    (msg) => msg.enabled && msg.text.trim().length > 0,
  );
}

function measureElementWidth(el) {
  return el.getBoundingClientRect().width;
}

function setItemTransform(el, x) {
  el.style.transform = `translate3d(${x}px, -50%, 0)`;
}

function createSeparatorNode(doc, separator) {
  const sep = doc.createElement('span');
  sep.className = 'ticker-separator';
  sep.textContent = separator.text;
  sep.style.color = separator.color;
  sep.style.margin = `0 ${separator.spacingPx}px`;
  return sep;
}

export class TickerEngine {
  constructor({
    viewportEl,
    trackEl,
    profile,
    maxQueuedBufferPx = DEFAULT_BUFFER_PX,
  }) {
    this.viewportEl = viewportEl;
    this.trackEl = trackEl;
    this.maxQueuedBufferPx = maxQueuedBufferPx;
    this.activeQueue = [];
    this.waitingQueue = [];
    this.rafId = null;
    this.lastTimestamp = null;
    this.isRunning = false;
    this.isPaused = false;
    this.spawnSeq = 0;
    this.resizeObserver = null;

    this._boundTick = (ts) => this.tick(ts);
    this._boundVisibility = () => this._handleVisibilityChange();

    this.liveProfile = validateProfile(profile);
    this.applyGlobalStyles(this.liveProfile);
    this.refillWaitingQueue();
    this.spawnNextIfNeeded();
  }

  getViewportWidth() {
    if (this.viewportEl && this.viewportEl.clientWidth > 0) {
      return this.viewportEl.clientWidth;
    }
    if (typeof window !== 'undefined' && window.innerWidth > 0) {
      return window.innerWidth;
    }
    return FALLBACK_VIEWPORT_WIDTH;
  }

  applyGlobalStyles(profile) {
    applyProfileStylesToViewport(this.viewportEl, profile);
  }

  refillWaitingQueue() {
    this.waitingQueue = [...getEnabledMessages(this.liveProfile)];
  }

  buildItemElement(messageItem) {
    const doc = this.trackEl?.ownerDocument || document;
    const itemEl = doc.createElement('div');
    itemEl.className = 'ticker-item';
    if (messageItem.color) {
      itemEl.style.color = messageItem.color;
    }

    const tokens = parseMessageTokens(messageItem.text);
    itemEl.appendChild(renderTokensToFragment(tokens, doc));

    const emoteImgs = itemEl.querySelectorAll('img.ticker-emote');
    for (const img of emoteImgs) {
      img.addEventListener('load', () => this.reflowActiveQueue(), {
        once: true,
      });
    }

    itemEl.appendChild(createSeparatorNode(doc, this.liveProfile.separator));
    return itemEl;
  }

  _popNextWaitingMessage() {
    if (this.waitingQueue.length === 0) {
      this.refillWaitingQueue();
    }
    return this.waitingQueue.shift() || null;
  }

  _spawnRtl(viewportWidth) {
    const last = this.activeQueue[this.activeQueue.length - 1];
    let rightmostEdge = last ? last.x + last.width : viewportWidth;

    while (
      rightmostEdge < viewportWidth + this.maxQueuedBufferPx &&
      this.activeQueue.length < MAX_ACTIVE_ITEMS
    ) {
      const msg = this._popNextWaitingMessage();
      if (!msg) {
        break;
      }
      const el = this.buildItemElement(msg);
      this.trackEl.appendChild(el);
      const width = measureElementWidth(el);
      const x = rightmostEdge;
      setItemTransform(el, x);
      this.activeQueue.push({ id: `item_${++this.spawnSeq}`, el, width, x });
      rightmostEdge = x + width;
    }
  }

  _spawnLtr() {
    const last = this.activeQueue[this.activeQueue.length - 1];
    let leftmostEdge = last ? last.x : 0;

    while (
      leftmostEdge > -this.maxQueuedBufferPx &&
      this.activeQueue.length < MAX_ACTIVE_ITEMS
    ) {
      const msg = this._popNextWaitingMessage();
      if (!msg) {
        break;
      }
      const el = this.buildItemElement(msg);
      this.trackEl.appendChild(el);
      const width = measureElementWidth(el);
      const x = leftmostEdge - width;
      setItemTransform(el, x);
      this.activeQueue.push({ id: `item_${++this.spawnSeq}`, el, width, x });
      leftmostEdge = x;
    }
  }

  spawnNextIfNeeded() {
    if (!this.trackEl || getEnabledMessages(this.liveProfile).length === 0) {
      return;
    }
    if (this.liveProfile.direction === 'ltr') {
      this._spawnLtr();
      return;
    }
    this._spawnRtl(this.getViewportWidth());
  }

  reflowActiveQueue() {
    if (this.activeQueue.length === 0) {
      return;
    }
    const isLtr = this.liveProfile.direction === 'ltr';
    const first = this.activeQueue[0];
    first.width = measureElementWidth(first.el);
    setItemTransform(first.el, first.x);

    for (let i = 1; i < this.activeQueue.length; i += 1) {
      const prev = this.activeQueue[i - 1];
      const curr = this.activeQueue[i];
      curr.width = measureElementWidth(curr.el);
      curr.x = isLtr ? prev.x - curr.width : prev.x + prev.width;
      setItemTransform(curr.el, curr.x);
    }
  }

  _despawnExitedItems(viewportWidth) {
    const isLtr = this.liveProfile.direction === 'ltr';
    while (this.activeQueue.length > 0) {
      const lead = this.activeQueue[0];
      const exited = isLtr
        ? lead.x > viewportWidth + DESPAWN_MARGIN_PX
        : lead.x + lead.width < -DESPAWN_MARGIN_PX;
      if (!exited) {
        break;
      }
      lead.el.remove();
      this.activeQueue.shift();
    }
  }

  tick(timestamp) {
    const dt =
      this.lastTimestamp === null
        ? 0
        : Math.min(
            Math.max((timestamp - this.lastTimestamp) / 1000, 0),
            MAX_DELTA_SEC,
          );
    this.lastTimestamp = timestamp;

    const sign = this.liveProfile.direction === 'ltr' ? 1 : -1;
    const dx = sign * this.liveProfile.speedPxPerSec * dt;

    for (const item of this.activeQueue) {
      item.x += dx;
      setItemTransform(item.el, item.x);
    }

    this._despawnExitedItems(this.getViewportWidth());
    this.spawnNextIfNeeded();

    if (this.isRunning && !this.isPaused) {
      this.rafId = requestAnimationFrame(this._boundTick);
    }
  }

  updateProfile(newProfile) {
    const validated = validateProfile(newProfile);
    if (validated.direction !== this.liveProfile.direction) {
      this.activeQueue.reverse();
    }
    this.liveProfile = validated;
    this.waitingQueue = [];
    this.refillWaitingQueue();
    this.applyGlobalStyles(validated);
    this.reflowActiveQueue();
    this.spawnNextIfNeeded();
  }

  _handleVisibilityChange() {
    const doc = this.viewportEl?.ownerDocument || document;
    if (doc.hidden) {
      this.isPaused = true;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.lastTimestamp = null;
      return;
    }

    if (this.isPaused) {
      this.isPaused = false;
      this.lastTimestamp = null;
      if (this.isRunning && this.rafId === null) {
        this.rafId = requestAnimationFrame(this._boundTick);
      }
    }
  }

  start() {
    if (this.isRunning) {
      return;
    }
    this.isRunning = true;
    this.lastTimestamp = null;
    const doc = this.viewportEl?.ownerDocument || document;
    doc.addEventListener('visibilitychange', this._boundVisibility);

    if (typeof ResizeObserver !== 'undefined' && this.viewportEl) {
      this.resizeObserver = new ResizeObserver(() => this.spawnNextIfNeeded());
      this.resizeObserver.observe(this.viewportEl);
    }

    doc.fonts?.ready?.then(() => {
      if (this.isRunning) {
        this.reflowActiveQueue();
      }
    });

    this.rafId = requestAnimationFrame(this._boundTick);
  }

  stop() {
    this.isRunning = false;
    this.lastTimestamp = null;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    const doc = this.viewportEl?.ownerDocument || document;
    doc.removeEventListener('visibilitychange', this._boundVisibility);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    for (const item of this.activeQueue) {
      item.el.remove();
    }
    this.activeQueue = [];
    this.waitingQueue = [];
  }
}
