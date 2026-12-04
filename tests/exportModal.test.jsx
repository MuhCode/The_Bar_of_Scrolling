import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ExportModal,
  parseImportedJsonPayload,
  sanitizeProfileFilename,
} from '../src/editor/components/ExportModal.jsx';
import { createDefaultMessage, createDefaultProfile } from '../src/shared/schema.js';

function buildFixtureState() {
  const mainProfile = {
    ...createDefaultProfile('Main Stream'),
    id: 'prof_main',
  };
  const raidProfile = {
    ...createDefaultProfile('Raid Alert! / 2026'),
    id: 'prof_raid',
  };
  return {
    version: 1,
    activeProfileId: mainProfile.id,
    profiles: [mainProfile, raidProfile],
  };
}

describe('ExportModal & Import Discrimination', () => {
  let originalCreateObjectURL;
  let originalRevokeObjectURL;
  let originalAnchorClick;
  let capturedDownloads;

  beforeEach(() => {
    capturedDownloads = [];
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    originalAnchorClick = HTMLAnchorElement.prototype.click;

    URL.createObjectURL = vi.fn((blob) => {
      capturedDownloads.push({ blob, url: `blob:mock-${capturedDownloads.length + 1}` });
      return `blob:mock-${capturedDownloads.length}`;
    });
    URL.revokeObjectURL = vi.fn();

    HTMLAnchorElement.prototype.click = vi.fn(function onAnchorClick() {
      const latest = capturedDownloads[capturedDownloads.length - 1];
      if (latest) {
        latest.download = this.download;
        latest.href = this.href;
      }
    });
  });

  afterEach(() => {
    cleanup();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    HTMLAnchorElement.prototype.click = originalAnchorClick;
    vi.restoreAllMocks();
  });

  it('excludes online OBS Dock URLs and Lua auto-setup links', () => {
    const appState = buildFixtureState();
    render(
      <ExportModal
        appState={appState}
        draftProfile={appState.profiles[0]}
        onImportState={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Custom Browser Dock/i)).toBeNull();
    expect(screen.queryByText(/Download OBS Auto-Setup/i)).toBeNull();
    expect(screen.queryByText(/Portable Snapshot URL/i)).toBeNull();
  });

  it('discriminates AppState, single Profile merges, and invalid JSON payloads in parseImportedJsonPayload', () => {
    const currentState = buildFixtureState();

    const backupPayload = JSON.stringify({
      version: 1,
      activeProfileId: 'prof_backup',
      profiles: [{ ...createDefaultProfile('Backup Set'), id: 'prof_backup' }],
    });
    const fullRes = parseImportedJsonPayload(backupPayload, currentState);
    expect(fullRes.ok).toBe(true);
    expect(fullRes.nextState.profiles).toHaveLength(1);
    expect(fullRes.nextState.profiles[0].name).toBe('Backup Set');

    const singleProfilePayload = JSON.stringify({
      id: 'prof_imported',
      name: 'Guest Co-Stream',
      messages: [createDefaultMessage('Welcome guest!')],
    });
    const singleRes = parseImportedJsonPayload(singleProfilePayload, currentState);
    expect(singleRes.ok).toBe(true);
    expect(singleRes.nextState.profiles).toHaveLength(3);
    expect(singleRes.nextState.profiles.map((p) => p.id)).toEqual([
      'prof_main',
      'prof_raid',
      'prof_imported',
    ]);
    expect(singleRes.nextState.activeProfileId).toBe('prof_imported');

    expect(parseImportedJsonPayload('{}', currentState)).toEqual({
      ok: false,
      error: 'Unrecognized JSON format. Expected an OBS Ticker profile or backup file.',
    });
    expect(parseImportedJsonPayload('{"unrelated": 123}', currentState).ok).toBe(false);
    expect(parseImportedJsonPayload('[]', currentState)).toEqual({
      ok: false,
      error: 'Invalid JSON file.',
    });
    expect(parseImportedJsonPayload('{bad json', currentState)).toEqual({
      ok: false,
      error: 'Invalid JSON file.',
    });
  });

  it('imports valid AppState/Profile JSON via file input and rejects {} without calling onImportState', async () => {
    const appState = buildFixtureState();
    const onImportState = vi.fn();

    render(
      <ExportModal
        appState={appState}
        draftProfile={appState.profiles[0]}
        onImportState={onImportState}
        onClose={vi.fn()}
      />,
    );

    const fileInput = screen.getByLabelText('Import JSON File');

    const badFile = new File(['{}'], 'empty.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    await waitFor(() => {
      const errBanner = document.querySelector('.modal-status.is-err');
      expect(errBanner).not.toBeNull();
      expect(errBanner.textContent).toContain('Unrecognized JSON format');
    });
    expect(onImportState).not.toHaveBeenCalled();

    const singleProfileFile = new File(
      [
        JSON.stringify({
          id: 'prof_subathon',
          name: 'Subathon',
          messages: [createDefaultMessage('Timer active!')],
        }),
      ],
      'subathon.json',
      { type: 'application/json' },
    );
    fireEvent.change(fileInput, { target: { files: [singleProfileFile] } });
    await waitFor(() => {
      expect(onImportState).toHaveBeenCalledTimes(1);
      const okBanner = document.querySelector('.modal-status.is-ok');
      expect(okBanner).not.toBeNull();
      expect(okBanner.textContent).toContain('Subathon');
    });

    const fullStateFile = new File(
      [
        JSON.stringify({
          version: 1,
          activeProfileId: 'prof_only',
          profiles: [{ ...createDefaultProfile('Only'), id: 'prof_only' }],
        }),
      ],
      'backup.json',
      { type: 'application/json' },
    );
    fireEvent.change(fileInput, { target: { files: [fullStateFile] } });
    await waitFor(() => {
      expect(onImportState).toHaveBeenCalledTimes(2);
    });
    expect(onImportState.mock.calls[1][0].profiles).toHaveLength(1);
    expect(onImportState.mock.calls[1][0].profiles[0].id).toBe('prof_only');
  });

  it('downloads config.js, all profiles JSON, and sanitized profile slug JSON while revoking object URLs', async () => {
    expect(sanitizeProfileFilename('My Stream: Main / 2026!')).toBe('my-stream-main-2026');
    expect(sanitizeProfileFilename('!!!///')).toBe('profile');

    const appState = buildFixtureState();
    const specialProfile = appState.profiles[1];

    render(
      <ExportModal
        appState={appState}
        draftProfile={specialProfile}
        onImportState={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Export All Profiles (.json)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export Active Profile (.json)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download config.js' }));

    expect(capturedDownloads).toHaveLength(3);
    expect(capturedDownloads[0].download).toBe('obs-ticker-profiles.json');
    expect(capturedDownloads[1].download).toBe('raid-alert-2026.json');
    expect(capturedDownloads[2].download).toBe('config.js');
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(3);

    const configText = await capturedDownloads[2].blob.text();
    expect(configText).toContain('window.OBS_TICKER_CONFIG =');
    expect(configText).toContain('Raid Alert! / 2026');
  });

  it('closes on Escape key and backdrop scrim click without closing when clicking inside modal card', () => {
    const appState = buildFixtureState();
    const onClose = vi.fn();

    render(
      <ExportModal
        appState={appState}
        draftProfile={appState.profiles[0]}
        onImportState={vi.fn()}
        onClose={onClose}
      />,
    );

    fireEvent.click(document.querySelector('.modal-card'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.modal-scrim'));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
