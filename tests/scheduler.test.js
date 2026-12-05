import { describe, expect, it } from 'vitest';
import { createDefaultMessage, createDefaultProfile } from '../src/shared/schema.js';
import { MessageScheduler } from '../src/ticker/messageScheduler.js';

describe('MessageScheduler', () => {
  it('injects cadence messages on exact slot intervals while shuffling pool without back-to-back repeats', () => {
    const profile = createDefaultProfile('Schedule Test');
    profile.randomizeMessages = true;
    profile.messages = [
      { ...createDefaultMessage('Pool A'), id: 'a' },
      { ...createDefaultMessage('Pool B'), id: 'b' },
      { ...createDefaultMessage('Pool C'), id: 'c' },
      { ...createDefaultMessage('Discord Every 3'), id: 'promo', cadenceEvery: 3 },
    ];

    let seed = 0.42;
    const deterministicRng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const scheduler = new MessageScheduler(profile, deterministicRng);
    const drawn = Array.from({ length: 12 }, () => scheduler.nextMessage().id);

    // Every 3rd message (index 2, 5, 8, 11) must be 'promo'
    expect(drawn[2]).toBe('promo');
    expect(drawn[5]).toBe('promo');
    expect(drawn[8]).toBe('promo');
    expect(drawn[11]).toBe('promo');

    // Pool draws (excluding 'promo') must never repeat back-to-back
    const poolOnly = drawn.filter((id) => id !== 'promo');
    for (let i = 1; i < poolOnly.length; i += 1) {
      expect(poolOnly[i]).not.toBe(poolOnly[i - 1]);
    }
  });

  it('cycles sequentially when randomizeMessages is false', () => {
    const profile = createDefaultProfile('Sequential');
    profile.randomizeMessages = false;
    profile.messages = [
      { ...createDefaultMessage('First'), id: 'm1' },
      { ...createDefaultMessage('Second'), id: 'm2' },
    ];

    const scheduler = new MessageScheduler(profile);
    const ids = Array.from({ length: 4 }, () => scheduler.nextMessage().id);
    expect(ids).toEqual(['m1', 'm2', 'm1', 'm2']);
  });

  it('draws weighted messages proportionally in shuffle bags', () => {
    const profile = createDefaultProfile('Weighted');
    profile.randomizeMessages = true;
    profile.messages = [
      { ...createDefaultMessage('Heavy'), id: 'heavy', weight: 4 },
      { ...createDefaultMessage('Light A'), id: 'light1', weight: 1 },
      { ...createDefaultMessage('Light B'), id: 'light2', weight: 1 },
    ];

    let seed = 0.71;
    const deterministicRng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const scheduler = new MessageScheduler(profile, deterministicRng);
    // 1 full weighted bag = 4 + 1 + 1 = 6 draws
    const draws = Array.from({ length: 12 }, () => scheduler.nextMessage().id);
    const heavyCount = draws.filter((id) => id === 'heavy').length;
    const light1Count = draws.filter((id) => id === 'light1').length;
    const light2Count = draws.filter((id) => id === 'light2').length;

    expect(heavyCount).toBe(8);
    expect(light1Count).toBe(2);
    expect(light2Count).toBe(2);
  });
});
