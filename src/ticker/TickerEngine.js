import { parseMessageTokens, renderTokensToFragment } from '../shared/parser.js';
import { validateProfile } from '../shared/schema.js';
import { MessageScheduler } from './messageScheduler.js';
import { applyMessagePaintStyles } from './paintCss.js';
import {
  applyProfileStylesToViewport,
  createSeparatorNode,
  measureElementWidth,
  setItemTransform,
} from './tickerStyles.js';

const DEFAULT_BUFFER_PX = 400;
const MAX_ACTIVE_ITEMS = 30;
const DESPAWN_MARGIN_PX = 50;
const MAX_DELTA_SEC = 0.1;
const FALLBACK_VIEWPORT_WIDTH = 1920;

export class TickerEngine {
  constructor({
    viewportEl,
    trackEl,
    profile,
    maxQueuedBufferPx = DEFAULT_BUFFER_PX,
    rng = Math.random,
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
    this.scheduler = new MessageScheduler(this.liveProfile, rng);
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
    applyProfileStylesToViewport(this.viewportEl, profile, () => {
      if (this.isRunning) this.reflowActiveQueue();
    });
  }

  refillWaitingQueue() {
    if (!this.scheduler.hasMessages()) {
      this.waitingQueue = [];
      return;
    }
    const batchSize = Math.max(1, this.scheduler.allEnabled.length);
    this.waitingQueue = Array.from({ length: batchSize }, () =>
      this.scheduler.nextMessage(),
    ).filter(Boolean);
  }

  buildItemElement(messageItem) {
    const doc = this.trackEl?.ownerDocument || document;
    const itemEl = doc.createElement('div');
    itemEl.className = 'ticker-item';

    const contentSpan = doc.createElement('span');
    contentSpan.className = 'ticker-msg-content';
    applyMessagePaintStyles(
      contentSpan,
      messageItem,
      this.liveProfile.readability.outlineWidthPx,
    );

    const tokens = parseMessageTokens(messageItem.text);
    contentSpan.appendChild(renderTokensToFragment(tokens, doc));
    itemEl.appendChild(contentSpan);

    for (const img of itemEl.querySelectorAll('img.ticker-emote')) {
      const onSettled = () => this.reflowActiveQueue();
      img.addEventListener('load', onSettled, { once: true });
      img.addEventListener('error', onSettled, { once: true });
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

  _spawnRtl(viewportWidth, emptyStartX = viewportWidth) {
    const last = this.activeQueue[this.activeQueue.length - 1];
    let rightmostEdge = last ? last.x + last.width : emptyStartX;

    while (
      rightmostEdge < viewportWidth + this.maxQueuedBufferPx &&
      this.activeQueue.length < MAX_ACTIVE_ITEMS
    ) {
      const msg = this._popNextWaitingMessage();
      if (!msg) break;
      const el = this.buildItemElement(msg);
      this.trackEl.appendChild(el);
      const width = measureElementWidth(el);
      const x = rightmostEdge;
      setItemTransform(el, x);
      this.activeQueue.push({ id: `item_${++this.spawnSeq}`, el, width, x });
      rightmostEdge = x + width;
    }
  }

  _spawnLtr(emptyStartEdge = 0) {
    const last = this.activeQueue[this.activeQueue.length - 1];
    let leftmostEdge = last ? last.x : emptyStartEdge;

    while (
      leftmostEdge > -this.maxQueuedBufferPx &&
      this.activeQueue.length < MAX_ACTIVE_ITEMS
    ) {
      const msg = this._popNextWaitingMessage();
      if (!msg) break;
      const el = this.buildItemElement(msg);
      this.trackEl.appendChild(el);
      const width = measureElementWidth(el);
      const x = leftmostEdge - width;
      setItemTransform(el, x);
      this.activeQueue.push({ id: `item_${++this.spawnSeq}`, el, width, x });
      leftmostEdge = x;
    }
  }

  spawnNextIfNeeded(emptyStartOverride) {
    if (!this.trackEl || !this.scheduler.hasMessages()) {
      return;
    }
    if (this.liveProfile.direction === 'ltr') {
      this._spawnLtr(emptyStartOverride ?? 0);
      return;
    }
    const vw = this.getViewportWidth();
    this._spawnRtl(vw, emptyStartOverride ?? vw);
  }

  reflowActiveQueue() {
    if (this.activeQueue.length === 0) return;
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
    this.spawnNextIfNeeded();
  }

  _despawnExitedItems(viewportWidth) {
    const isLtr = this.liveProfile.direction === 'ltr';
    while (this.activeQueue.length > 0) {
      const lead = this.activeQueue[0];
      const exited = isLtr
        ? lead.x > viewportWidth + DESPAWN_MARGIN_PX
        : lead.x + lead.width < -DESPAWN_MARGIN_PX;
      if (!exited) break;
      lead.el.remove();
      this.activeQueue.shift();
    }
  }

  tick(timestamp) {
    const dt =
      this.lastTimestamp === null
        ? 0
        : Math.min(Math.max((timestamp - this.lastTimestamp) / 1000, 0), MAX_DELTA_SEC);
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

  updateProfile(newProfile, { immediate = false } = {}) {
    const validated = validateProfile(newProfile);
    const flipped = validated.direction !== this.liveProfile.direction;
    let anchorEdge;

    if (immediate) {
      const lead = this.activeQueue[0];
      if (lead && !flipped) {
        anchorEdge = validated.direction === 'ltr' ? lead.x + lead.width : lead.x;
      } else {
        anchorEdge = validated.direction === 'ltr' ? this.getViewportWidth() - 24 : 24;
      }
      for (const item of this.activeQueue) item.el.remove();
      this.activeQueue = [];
    } else if (flipped) {
      this.activeQueue.reverse();
    }

    this.liveProfile = validated;
    this.scheduler.configure(validated);
    this.waitingQueue = [];
    this.refillWaitingQueue();
    this.applyGlobalStyles(validated);
    this.reflowActiveQueue();
    this.spawnNextIfNeeded(anchorEdge);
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
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = null;
    const doc = this.viewportEl?.ownerDocument || document;
    doc.addEventListener('visibilitychange', this._boundVisibility);

    if (typeof ResizeObserver !== 'undefined' && this.viewportEl) {
      this.resizeObserver = new ResizeObserver(() => this.spawnNextIfNeeded());
      this.resizeObserver.observe(this.viewportEl);
    }

    doc.fonts?.ready?.then(() => {
      if (this.isRunning) this.reflowActiveQueue();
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
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    for (const item of this.activeQueue) {
      item.el.remove();
    }
    this.activeQueue = [];
    this.waitingQueue = [];
  }
}
