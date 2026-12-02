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
  it('creates a valid default profile with per-message fill/outline and barBorder', () => {
    expect(CURATED_GOOGLE_FONTS).toHaveLength(12);
    const profile = createDefaultProfile('Starting Soon');
    expect(profile.id).toMatch(/^prof_/);
    expect(profile.randomizeMessages).toBe(false);
    expect(profile.barBorder.enabled).toBe(false);
    expect(profile.barBorder.placement).toBe('top-bottom');
    expect(profile.messages[0].fill.mode).toBe('solid');
    expect(profile.messages[0].outline.enabled).toBe(true);
    expect(profile.messages[0].cadenceEvery).toBe(0);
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

  it('clamps numeric bounds including universal outlineWidthPx and barBorder width', () => {
    const validated = validateProfile({
      speedPxPerSec: -50,
      font: { sizePx: 999, weight: 100 },
      readability: { outlineWidthPx: 40 },
      background: { opacity: 5, paddingY: -10, borderRadiusPx: 500 },
      barBorder: { enabled: true, placement: 'invalid', widthPx: 99, paint: { mode: 'flowing', speedSec: 0.1 } },
      separator: { spacingPx: 0 },
    });

    expect(validated.speedPxPerSec).toBe(10);
    expect(validated.font.sizePx).toBe(120);
    expect(validated.font.weight).toBe(300);
    expect(validated.readability.outlineWidthPx).toBe(8);
    expect(validated.barBorder.placement).toBe('top-bottom');
    expect(validated.barBorder.widthPx).toBe(12);
    expect(validated.barBorder.paint.mode).toBe('flowing');
    expect(validated.barBorder.paint.speedSec).toBe(0.5);
  });

  it('migrates legacy per-message color and validates gradient/shifting modes and cadence', () => {
    const migrated = validateProfile({
      randomizeMessages: true,
      readability: { outlineEnabled: false, outlineColor: '#112233', shadowColor: 'rgba(15, 23, 42, 0.85)' },
      messages: [
        { id: 'm1', text: 'Promo', color: '#FF00AA', cadenceEvery: 3, enabled: true },
        {
          id: 'm2',
          text: 'Shifting',
          cadenceEvery: 1, // < 2 normalizes to 0 (pool)
          fill: { mode: 'rainbow', colors: ['#111111'], speedSec: 6 },
          outline: { enabled: true, mode: 'pulse', colors: ['#000000', '#38BDF8'], speedSec: 3 },
        },
      ],
    });

    expect(migrated.randomizeMessages).toBe(true);
    expect(migrated.messages[0].fill.colors[0]).toBe('#FF00AA');
    expect(migrated.messages[0].outline.enabled).toBe(false);
    expect(migrated.messages[0].outline.colors[0]).toBe('#112233');
    expect(migrated.messages[0].cadenceEvery).toBe(3);

    expect(migrated.messages[1].cadenceEvery).toBe(0);
    expect(migrated.messages[1].fill.mode).toBe('rainbow');
    expect(migrated.messages[1].outline.mode).toBe('pulse');
  });
});

describe('validateAppState', () => {
  it('ensures at least one valid profile and repairs broken activeProfileId', () => {
    const fallbackState = validateAppState({ version: 99, activeProfileId: 'missing', profiles: [] });
    expect(fallbackState.profiles).toHaveLength(1);
    expect(fallbackState.activeProfileId).toBe(fallbackState.profiles[0].id);
  });
});
