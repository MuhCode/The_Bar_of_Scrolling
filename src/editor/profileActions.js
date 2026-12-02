import {
  createDefaultProfile,
  validateAppState,
  validateProfile,
} from '../shared/schema.js';

export function areProfilesEqual(left, right) {
  if (!left || !right) {
    return false;
  }
  const normalizedLeft = { ...left, updatedAt: 0 };
  const normalizedRight = { ...right, updatedAt: 0 };
  return JSON.stringify(normalizedLeft) === JSON.stringify(normalizedRight);
}

export function upsertProfileInState(appState, profile) {
  const validated = validateProfile(profile);
  const exists = appState.profiles.some((p) => p.id === validated.id);
  const profiles = exists
    ? appState.profiles.map((p) => (p.id === validated.id ? validated : p))
    : [...appState.profiles, validated];

  return validateAppState({
    ...appState,
    activeProfileId: validated.id,
    profiles,
  });
}

export function createProfileEntry(appState, currentDraft, name = 'New Profile') {
  const savedCurrent = upsertProfileInState(appState, currentDraft);
  const fresh = createDefaultProfile(name);
  const nextState = validateAppState({
    ...savedCurrent,
    activeProfileId: fresh.id,
    profiles: [...savedCurrent.profiles, fresh],
  });
  return { nextState, nextDraft: fresh };
}

export function duplicateProfileEntry(appState, currentDraft) {
  const savedCurrent = upsertProfileInState(appState, currentDraft);
  const freshId = createDefaultProfile().id;
  const copy = validateProfile({
    ...currentDraft,
    id: freshId,
    name: `${currentDraft.name} (Copy)`,
    updatedAt: Date.now(),
  });
  const nextState = validateAppState({
    ...savedCurrent,
    activeProfileId: copy.id,
    profiles: [...savedCurrent.profiles, copy],
  });
  return { nextState, nextDraft: copy };
}

export function deleteProfileEntry(appState, targetId) {
  if (appState.profiles.length <= 1) {
    return null;
  }
  const remaining = appState.profiles.filter((p) => p.id !== targetId);
  if (remaining.length === 0) {
    return null;
  }
  const nextDraft = remaining[0];
  const nextState = validateAppState({
    ...appState,
    activeProfileId: nextDraft.id,
    profiles: remaining,
  });
  return { nextState, nextDraft };
}
