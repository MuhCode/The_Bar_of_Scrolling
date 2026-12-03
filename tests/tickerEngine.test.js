import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultProfile } from '../src/shared/schema.js';
import { TickerEngine } from '../src/ticker/TickerEngine.js';

function createFixtureDom(viewportWidth = 1000) {
  const viewportEl = document.createElement('div');
  Object.defineProperty(viewportEl, 'clientWidth', {
    value: viewportWidth,
    configurable: true,
  });
  const trackEl = document.createElement('div');
  viewportEl.appendChild(trackEl);
  document.body.appendChild(viewportEl);
  return { viewportEl, trackEl };
}

describe('TickerEngine', () => {
  let widthMock;

  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    widthMock = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => ({
        width: 300,
        height: 40,
        top: 0,
        left: 0,
        right: 300,
        bottom: 40,
      }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('spawns enough items into activeQueue to fill viewport plus buffer', () => {
    const { viewportEl, trackEl } = createFixtureDom(1000);
    const profile = createDefaultProfile('Stream');
    const engine = new TickerEngine({
      viewportEl,
      trackEl,
      profile,
      maxQueuedBufferPx: 400,
    });

    // RTL starts at x = 1000 and spawns until rightmostEdge >= 1400 (2 items: 1000..1300, 1300..1600)
    expect(engine.activeQueue).toHaveLength(2);
    expect(engine.activeQueue[0].x).toBe(1000);
    expect(engine.activeQueue[1].x).toBe(1300);
    expect(trackEl.querySelectorAll('.ticker-item')).toHaveLength(2);
    engine.destroy();
  });

  it('advances x proportionally to speedPxPerSec * dt and clamps lag spikes at 0.1s', () => {
    const { viewportEl, trackEl } = createFixtureDom(1000);
    const profile = createDefaultProfile('Speed Test');
    profile.speedPxPerSec = 100;

    const engine = new TickerEngine({ viewportEl, trackEl, profile });
    const startX = engine.activeQueue[0].x;

    // Initial frame establishes baseline timestamp (dt = 0)
    engine.tick(1000);
    expect(engine.activeQueue[0].x).toBe(startX);

    // 50ms frame -> dx = -100 * 0.05 = -5px
    engine.tick(1050);
    expect(engine.activeQueue[0].x).toBeCloseTo(startX - 5, 5);

    // 5000ms lag spike -> clamped to 0.1s -> dx = -100 * 0.1 = -10px
    engine.tick(6050);
    expect(engine.activeQueue[0].x).toBeCloseTo(startX - 15, 5);
    engine.destroy();
  });

  it('despawns items from DOM once trailing edge exits past -50px', () => {
    const { viewportEl, trackEl } = createFixtureDom(600);
    const profile = createDefaultProfile('Despawn Test');
    profile.speedPxPerSec = 200;

    const engine = new TickerEngine({ viewportEl, trackEl, profile });
    const firstEl = engine.activeQueue[0].el;
    engine.activeQueue[0].x = -345; // trailing edge = -45 (not yet < -50)
    engine.tick(0);
    engine.tick(100); // moves -20px -> x = -365, trailing edge = -65 < -50

    expect(firstEl.isConnected).toBe(false);
    expect(engine.activeQueue[0].el).not.toBe(firstEl);
    engine.destroy();
  });

  it('hot-swaps waitingQueue while preserving activeQueue and reflows on width growth', () => {
    const { viewportEl, trackEl } = createFixtureDom(1000);
    const profile = createDefaultProfile('Initial');
    const engine = new TickerEngine({ viewportEl, trackEl, profile });

    const existingActiveItems = [...engine.activeQueue];
    const updated = createDefaultProfile('Swapped');
    updated.font.sizePx = 64;
    updated.messages = [
      { id: 'new_1', text: 'Brand new alert!', color: '#FF0055', enabled: true },
    ];

    // Simulate wider glyph measurement on larger font size
    widthMock.mockImplementation(() => ({
      width: 500,
      height: 64,
      top: 0,
      left: 0,
      right: 500,
      bottom: 64,
    }));

    engine.updateProfile(updated);

    expect(engine.activeQueue[0].el).toBe(existingActiveItems[0].el);
    expect(engine.activeQueue[0].x).toBe(1000);
    expect(engine.activeQueue[1].x).toBe(1500);
    expect(engine.waitingQueue[0].id).toBe('new_1');
    engine.destroy();
  });

  it('reverses activeQueue cleanly when direction flips between rtl and ltr', () => {
    const { viewportEl, trackEl } = createFixtureDom(1000);
    const profile = createDefaultProfile('Flip');
    const engine = new TickerEngine({ viewportEl, trackEl, profile });

    const firstRtl = engine.activeQueue[0];
    const secondRtl = engine.activeQueue[1];

    const ltrProfile = { ...profile, direction: 'ltr' };
    engine.updateProfile(ltrProfile);

    expect(engine.activeQueue[0]).toBe(secondRtl);
    expect(engine.activeQueue[engine.activeQueue.length - 1]).not.toBe(secondRtl);
    engine.destroy();
  });

  it('caps activeQueue at 30 items on 0-width unmeasured elements without hanging', () => {
    widthMock.mockImplementation(() => ({
      width: 0,
      height: 0,
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    }));
    const { viewportEl, trackEl } = createFixtureDom(3840);
    const engine = new TickerEngine({
      viewportEl,
      trackEl,
      profile: createDefaultProfile('ZeroWidth'),
    });

    expect(engine.activeQueue).toHaveLength(30);
    engine.destroy();
  });

  it('renders barBorder overlay and per-message gradient/shifting fill and outline styles', () => {
    const { viewportEl, trackEl } = createFixtureDom(1000);
    const profile = createDefaultProfile('Styled');
    profile.barBorder = {
      enabled: true,
      placement: 'top-bottom',
      widthPx: 3,
      paint: { mode: 'flowing', colors: ['#38BDF8', '#A855F7'], angleDeg: 90, speedSec: 4 },
    };
    profile.messages[0].fill = {
      mode: 'flowing',
      colors: ['#FF4D4D', '#FACC15'],
      angleDeg: 90,
      speedSec: 3,
    };
    profile.messages[0].outline = {
      enabled: true,
      mode: 'pulse',
      colors: ['#000000', '#38BDF8'],
      speedSec: 2,
    };

    const engine = new TickerEngine({ viewportEl, trackEl, profile });
    const borderLayer = viewportEl.querySelector('.ticker-border-layer');
    expect(borderLayer).not.toBeNull();
    expect(borderLayer.style.padding).toBe('3px 0px');
    expect(borderLayer.style.animation).toContain('ticker-bg-flow');

    const firstMsgSpan = trackEl.querySelector('.ticker-msg-content');
    expect(firstMsgSpan.classList.contains('is-clipped-fill')).toBe(true);
    expect(firstMsgSpan.style.animation).toContain('ticker-bg-flow');
    expect(firstMsgSpan.style.animation).toContain('ticker-stroke-pulse');
    engine.destroy();
  });

  it('reflows activeQueue when an emote image fails to load and swaps to text fallback', () => {
    const { viewportEl, trackEl } = createFixtureDom(1000);
    const profile = createDefaultProfile('Emote Fallback');
    profile.messages = [
      {
        id: 'em_1',
        text: 'Hype [emote:KEKW|https://cdn.7tv.app/emote/broken/2x.webp]',
        enabled: true,
      },
    ];

    const engine = new TickerEngine({ viewportEl, trackEl, profile });
    const firstEmoteImg = trackEl.querySelector('img.ticker-emote');
    expect(firstEmoteImg).not.toBeNull();

    // Simulate fallback text expanding item width from 300px to 420px on image error
    widthMock.mockImplementation(() => ({
      width: 420,
      height: 40,
      top: 0,
      left: 0,
      right: 420,
      bottom: 40,
    }));

    firstEmoteImg.dispatchEvent(new Event('error'));
    expect(engine.activeQueue[1].x).toBe(1420);
    engine.destroy();
  });
});
