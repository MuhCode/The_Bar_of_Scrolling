import { describe, expect, it } from 'vitest';
import {
  CURATED_GOOGLE_FONTS,
  SCHEMA_VERSION,
  createDefaultAppState,
  createDefaultProfile,
  validateAppState,
  validateProfile,
} from '../src/shared/schema.js';

describe('schema defaults', () => {
  it('creates a valid default profile with starter messages and curated fonts', () => {
    expect(CURATED_GOOGLE_FONTS).toHaveLength(12);
    const profile = createDefaultProfile('Starting Soon');
    expect(profile.id).toMatch(/^prof_/);
    expect(profile.name).toBe('Starting Soon');
    expect(profile.direction).toBe('rtl');
    expect(profile.messages).toHaveLength(2);
  });

  it('creates a default app state pointing to the initial profile', () => {
    const state = createDefaultAppState();
    expect(state.version).toBe(SCHEMA_VERSION);
    expect(state.profiles).toHaveLength(1);
    expect(state.activeProfileId).toBe(state.profiles[0].id);
  });
});

describe('validateProfile', () => {
  it('recovers gracefully from null, undefined, and primitive inputs', () => {
    for (const invalid of [null, undefined, 'bad', 42, []]) {
      const validated = validateProfile(invalid);
      expect(validated.speedPxPerSec).toBe(90);
      expect(validated.font.family).toBe('Inter');
      expect(validated.messages.length).toBeGreaterThan(0);
    }
  });

  it('clamps out-of-range numeric properties to configured limits', () => {
    const validated = validateProfile({
      speedPxPerSec: -50,
      font: { sizePx: 999, weight: 100 },
      readability: { outlineWidthPx: 40 },
      background: { opacity: 5, paddingY: -10, borderRadiusPx: 500 },
      separator: { spacingPx: 0 },
    });

    expect(validated.speedPxPerSec).toBe(10);
    expect(validated.font.sizePx).toBe(120);
    expect(validated.font.weight).toBe(300);
    expect(validated.readability.outlineWidthPx).toBe(8);
    expect(validated.background.opacity).toBe(1);
    expect(validated.background.paddingY).toBe(0);
    expect(validated.background.borderRadiusPx).toBe(100);
    expect(validated.separator.spacingPx).toBe(4);
  });

  it('normalizes direction and validates hex and rgba shadow colors', () => {
    const valid = validateProfile({
      direction: 'ltr',
      font: { defaultColor: '#abc' },
      readability: {
        outlineColor: 'not-a-color',
        shadowColor: 'rgba(15, 23, 42, 0.85)',
      },
    });
    expect(valid.direction).toBe('ltr');
    expect(valid.font.defaultColor).toBe('#abc');
    expect(valid.readability.outlineColor).toBe('#000000');
    expect(valid.readability.shadowColor).toBe('rgba(15, 23, 42, 0.85)');

    const invalidShadow = validateProfile({
      direction: 'diagonal',
      readability: { shadowColor: 'javascript:alert(1)' },
    });
    expect(invalidShadow.direction).toBe('rtl');
    expect(invalidShadow.readability.shadowColor).toBe('rgba(0, 0, 0, 0.75)');
  });

  it('preserves empty message arrays and sanitizes malformed message items', () => {
    const emptyMsgs = validateProfile({ messages: [] });
    expect(emptyMsgs.messages).toEqual([]);

    const mixedMsgs = validateProfile({
      messages: [
        { id: 'm1', text: 'Hello', color: '#FF00AA', enabled: false },
        { id: '', text: 123, color: 'bad-hex', enabled: 'yes' },
      ],
    });
    expect(mixedMsgs.messages).toEqual([
      { id: 'm1', text: 'Hello', color: '#FF00AA', enabled: false },
      { id: 'msg_2', text: '', color: '', enabled: true },
    ]);
  });
});

describe('validateAppState', () => {
  it('ensures at least one valid profile and repairs broken activeProfileId', () => {
    const fallbackState = validateAppState({
      version: 99,
      activeProfileId: 'missing_id',
      profiles: [],
    });
    expect(fallbackState.version).toBe(SCHEMA_VERSION);
    expect(fallbackState.profiles).toHaveLength(1);
    expect(fallbackState.activeProfileId).toBe(fallbackState.profiles[0].id);

    const customState = validateAppState({
      activeProfileId: 'missing',
      profiles: [
        { id: 'p_one', name: 'One' },
        { id: 'p_two', name: 'Two' },
      ],
    });
    expect(customState.activeProfileId).toBe('p_one');
    expect(customState.profiles).toHaveLength(2);
  });
});
