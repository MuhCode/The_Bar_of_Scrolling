import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/editor/App.jsx';
import { buildSingleMessageProfile } from '../src/editor/components/MessageSampleBox.jsx';
import { computePreviewHeightPx } from '../src/editor/components/PreviewBar.jsx';
import { wrapTextSelection } from '../src/editor/components/RichTextEditor.jsx';
import { STORAGE_KEY_LIVE } from '../src/shared/storage.js';

describe('Editor UI, Drill-Down Message Editor & Preview Scaling', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('wraps selected text offsets accurately in RichTextEditor helper', () => {
    const res = wrapTextSelection('Join !discord today', 5, 13, '**', '**');
    expect(res.nextText).toBe('Join **!discord** today');
    expect(res.nextStart).toBe(7);
    expect(res.nextEnd).toBe(15);
  });

  it('scales Draft Preview height proportionally with font size and border thickness', () => {
    const smallHeight = computePreviewHeightPx({
      font: { sizePx: 20 },
      background: { enabled: true, paddingY: 8 },
      barBorder: { enabled: false, widthPx: 2 },
    });
    const largeHeight = computePreviewHeightPx({
      font: { sizePx: 96 },
      background: { enabled: true, paddingY: 16 },
      barBorder: { enabled: true, widthPx: 6 },
    });
    expect(largeHeight).toBeGreaterThan(smallHeight + 100);
  });

  it('excludes Auto-Push, opens Single-Message Editor drill-down, edits cadence/paint, and pushes live', () => {
    render(<App />);
    expect(screen.queryByText(/Auto-Push/i)).toBeNull();
    expect(screen.queryByTitle(/1-Click Switch/i)).toBeNull();
    expect(screen.getByText('LIVE')).not.toBeNull();

    // Toggle Shuffle mode in MessageList
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    expect(screen.getByText('UNPUSHED')).not.toBeNull();

    expect(screen.queryByLabelText('Selected Message Sample')).toBeNull();

    // Open Single-Message Editor for first message
    const editButtons = screen.getAllByRole('button', { name: /Edit/i });
    fireEvent.click(editButtons[0]);

    // Both the main scrolling ticker preview AND the isolated 1-message looping preview must be visible
    expect(screen.getByLabelText('Live Preview')).not.toBeNull();
    const sampleBox = screen.getByLabelText('Selected Message Sample');
    expect(sampleBox).not.toBeNull();
    expect(screen.getByTitle('Message 1 Loop Preview').getAttribute('src')).toContain('preview=1');

    expect(screen.getByLabelText('Single Message Editor')).not.toBeNull();
    expect(screen.getByText('Letter Color')).not.toBeNull();
    expect(screen.getByText('Letter Outline')).not.toBeNull();
    expect(screen.getByText('Repeat Timing')).not.toBeNull();

    // Set message cadence to Pin Every Few Messages (defaults to Every 3)
    fireEvent.click(screen.getByRole('button', { name: 'Pin Every Few Messages' }));

    // Edit message copy in the visual editor and verify single-message profile builder isolates only that message
    const visualBox = screen.getByLabelText('Message Text');
    visualBox.textContent = 'Follow on Twitch!';
    fireEvent.input(visualBox);
    const isolated = buildSingleMessageProfile(
      { separator: { text: '★' }, randomizeMessages: true, messages: [{}, {}] },
      { id: 'm1', text: 'Follow on Twitch!', enabled: false, cadenceEvery: 3 },
    );
    expect(isolated.messages).toHaveLength(1);
    expect(isolated.messages[0].text).toBe('Follow on Twitch!');
    expect(isolated.messages[0].enabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Back to Messages/i }));
    expect(screen.queryByLabelText('Selected Message Sample')).toBeNull();

    expect(screen.getByText('Every 3')).not.toBeNull();

    // Push Live manually
    const pushBtn = screen.getByRole('button', { name: /^Push Live/i });
    fireEvent.click(pushBtn);

    expect(screen.getByText('LIVE')).not.toBeNull();
    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY_LIVE));
    expect(persisted.randomizeMessages).toBe(true);
    expect(persisted.messages[0].text).toBe('Follow on Twitch!');
    expect(persisted.messages[0].cadenceEvery).toBe(3);
  });

  it('duplicates profiles and prevents deleting the final remaining profile', () => {
    render(<App />);
    const deleteBtn = screen.getByTitle('Delete Profile');
    expect(deleteBtn.disabled).toBe(true);

    fireEvent.click(screen.getByTitle('Duplicate Profile'));
    expect(deleteBtn.disabled).toBe(false);

    const select = screen.getByLabelText('Active Profile');
    expect(select.options).toHaveLength(2);
  });

  it('preserves UNPUSHED status across editor reloads when draft differs from STORAGE_KEY_LIVE', () => {
    const firstRender = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Push Live/i }));
    expect(screen.getByText('LIVE')).not.toBeNull();

    // Duplicate profile (modifies AppState activeProfileId without pushing live)
    fireEvent.click(screen.getByTitle('Duplicate Profile'));
    expect(screen.getByText('UNPUSHED')).not.toBeNull();
    firstRender.unmount();

    // Simulate reopening OBS Dock / reloading editor
    render(<App />);
    expect(screen.getByText('UNPUSHED')).not.toBeNull();
  });

  it('opens ExportModal and EmotePicker from default App wiring and inserts emote into message', () => {
    render(<App />);

    // Open Backup & Export modal via ProfileBar Share button
    fireEvent.click(screen.getByTitle('OBS Links & Export'));
    expect(screen.getByRole('dialog', { name: /Backup & Export/i })).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: /Backup & Export/i })).toBeNull();

    // Open Single-Message Editor -> click Emote toolbar button -> insert Direct Image URL emote
    fireEvent.click(screen.getAllByRole('button', { name: /Edit/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /Emote/i }));
    expect(screen.getByRole('dialog', { name: 'Insert Image' })).not.toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Direct Image URL/i }));
    fireEvent.change(screen.getByLabelText('Image URL'), {
      target: { value: 'https://example.com/emote.webp' },
    });
    fireEvent.change(screen.getByLabelText('Alt Label (optional)'), {
      target: { value: 'catJAM' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Insert Image' }));

    // Modal closes and message now contains the inserted emote img
    expect(screen.queryByRole('dialog', { name: 'Insert Image' })).toBeNull();
    const editorBox = screen.getByLabelText('Message Text');
    expect(editorBox.querySelector('img.rte-emote')?.getAttribute('alt')).toBe('catJAM');
  });

  it('adds new message inline without leaving base list, edits plain text inline, and supports Save Draft vs Push Live', () => {
    render(<App />);

    // Add New Message stays on base list and auto-focuses inline input
    fireEvent.click(screen.getByRole('button', { name: /Add New Message/i }));
    expect(screen.queryByLabelText('Single Message Editor')).toBeNull();
    const newInline = screen.getByLabelText('Inline edit message 3');
    expect(document.activeElement).toBe(newInline);

    fireEvent.change(newInline, { target: { value: 'Inline stream update!' } });
    fireEvent.keyDown(newInline, { key: 'Enter' });
    expect(screen.getByText('Inline stream update!')).not.toBeNull();

    // Save Draft persists locally without pushing live
    const saveBtn = screen.getByRole('button', { name: /Save Draft/i });
    expect(saveBtn.disabled).toBe(false);
    fireEvent.click(saveBtn);
    expect(screen.getByText('Draft Saved')).not.toBeNull();
    expect(screen.getByText('UNPUSHED')).not.toBeNull();

    // Rich-formatted message shows Formatted badge and directs to Edit instead of inline input
    fireEvent.click(screen.getAllByRole('button', { name: /Edit/i })[0]);
    const editorBox = screen.getByLabelText('Message Text');
    editorBox.textContent = '**Bold** message';
    fireEvent.input(editorBox);
    fireEvent.click(screen.getByRole('button', { name: /Back to Messages/i }));

    expect(screen.getAllByText('Formatted').length).toBeGreaterThanOrEqual(1);
  });
});
