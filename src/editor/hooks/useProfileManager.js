import { useCallback, useEffect, useRef, useState } from 'react';
import { validateProfile } from '../../shared/schema.js';
import { loadAppState, saveAppState, saveLiveProfile } from '../../shared/storage.js';
import {
  areProfilesEqual,
  createProfileEntry,
  deleteProfileEntry,
  duplicateProfileEntry,
  upsertProfileInState,
} from '../profileActions.js';

const SYNC_CHANNEL = 'obs-ticker-sync';
const AUTO_PUSH_DELAY_MS = 600;
const TOAST_DURATION_MS = 1800;

function resolveInitialBundle() {
  const state = loadAppState();
  const active =
    state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
  return { state, active };
}

function useBroadcastSync(lastPushedProfile) {
  const channelRef = useRef(null);
  const latestRef = useRef(lastPushedProfile);
  latestRef.current = lastPushedProfile;

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    let ch = null;
    try {
      ch = new BroadcastChannel(SYNC_CHANNEL);
      channelRef.current = ch;
      ch.addEventListener('message', (e) => {
        if (e.data?.type === 'REQUEST_ACTIVE_PROFILE') {
          ch.postMessage({ type: 'PUSH_PROFILE', payload: latestRef.current, timestamp: Date.now() });
        }
      });
    } catch (err) {
      console.warn('[editor] BroadcastChannel unavailable:', err);
    }
    return () => { ch?.close(); channelRef.current = null; };
  }, []);

  return useCallback((stamped) => {
    try {
      channelRef.current?.postMessage({ type: 'PUSH_PROFILE', payload: stamped, timestamp: stamped.updatedAt });
    } catch (err) {
      console.warn('[editor] Failed to broadcast PUSH_PROFILE:', err);
    }
  }, []);
}

function useCrudHandlers(appState, draftProfile, applyTransition) {
  const handleCreateProfile = useCallback(
    (name) => {
      const res = createProfileEntry(appState, draftProfile, name);
      applyTransition(res.nextState, res.nextDraft);
    },
    [appState, draftProfile, applyTransition],
  );

  const handleDuplicateProfile = useCallback(() => {
    const res = duplicateProfileEntry(appState, draftProfile);
    applyTransition(res.nextState, res.nextDraft);
  }, [appState, draftProfile, applyTransition]);

  const handleRenameProfile = useCallback(
    (newName) => {
      const trimmed = typeof newName === 'string' ? newName.trim() : '';
      if (!trimmed) return;
      const renamed = validateProfile({ ...draftProfile, name: trimmed });
      applyTransition(upsertProfileInState(appState, renamed), renamed);
    },
    [appState, draftProfile, applyTransition],
  );

  const handleDeleteProfile = useCallback(() => {
    const res = deleteProfileEntry(appState, draftProfile.id);
    if (res) applyTransition(res.nextState, res.nextDraft);
  }, [appState, draftProfile.id, applyTransition]);

  return { handleCreateProfile, handleDuplicateProfile, handleRenameProfile, handleDeleteProfile };
}

function usePushEffects({ autoPush, isDirty, toastText, setToastText, onAutoPush }) {
  useEffect(() => {
    if (!toastText) return undefined;
    const timer = setTimeout(() => setToastText(''), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toastText, setToastText]);

  useEffect(() => {
    if (!autoPush || !isDirty) return undefined;
    const timer = setTimeout(onAutoPush, AUTO_PUSH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [autoPush, isDirty, onAutoPush]);
}

function useProfileNavigation(appState, draftProfile, pushTargetLive, applyTransition) {
  const handleSwitchProfile = useCallback(
    (id, pushNow = false) => {
      const saved = upsertProfileInState(appState, draftProfile);
      const target = saved.profiles.find((p) => p.id === id);
      if (!target) return;
      const nextState = { ...saved, activeProfileId: target.id };
      if (pushNow) pushTargetLive(target, nextState);
      else applyTransition(nextState, target);
    },
    [appState, draftProfile, pushTargetLive, applyTransition],
  );

  const replaceAppState = useCallback(
    (next) => {
      const active = next.profiles.find((p) => p.id === next.activeProfileId) || next.profiles[0];
      applyTransition(next, active);
    },
    [applyTransition],
  );

  return { handleSwitchProfile, replaceAppState };
}

export function useProfileManager() {
  const [{ state: initState, active: initActive }] = useState(resolveInitialBundle);
  const [appState, setAppState] = useState(initState);
  const [draftProfile, setDraftProfile] = useState(initActive);
  const [lastPushed, setLastPushed] = useState(initActive);
  const [autoPush, setAutoPush] = useState(false);
  const [toastText, setToastText] = useState('');

  const postPush = useBroadcastSync(lastPushed);
  const isDirty = !areProfilesEqual(draftProfile, lastPushed);
  const applyTransition = useCallback((nextState, nextDraft) => {
    setAppState(nextState); setDraftProfile(nextDraft); saveAppState(nextState);
  }, []);

  const pushTargetLive = useCallback((target, baseState) => {
    const stamped = validateProfile({ ...target, updatedAt: Date.now() });
    applyTransition(upsertProfileInState(baseState, stamped), stamped);
    setLastPushed(stamped); saveLiveProfile(stamped); postPush(stamped); setToastText('Live');
  }, [applyTransition, postPush]);

  const handlePushLive = useCallback(() => pushTargetLive(draftProfile, appState), [pushTargetLive, draftProfile, appState]);
  usePushEffects({ autoPush, isDirty, toastText, setToastText, onAutoPush: handlePushLive });
  const crud = useCrudHandlers(appState, draftProfile, applyTransition);
  const nav = useProfileNavigation(appState, draftProfile, pushTargetLive, applyTransition);

  return {
    appState, draftProfile, setDraftProfile, liveProfileId: lastPushed.id,
    isDirty, autoPush, setAutoPush, toastText, handlePushLive, ...crud, ...nav,
  };
}
