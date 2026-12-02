import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/editor/App.jsx';
import { wrapTextSelection } from '../src/editor/components/RichTextEditor.jsx';
import { STORAGE_KEY_LIVE } from '../src/shared/storage.js';

describe('Editor UI & Profile Management', () => {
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

  it('renders synced LIVE state, marks UNPUSHED on draft edit, and persists on Push Live', () => {
    render(<App />);
    expect(screen.getByText('LIVE')).not.toBeNull();

    const textareas = screen.getAllByLabelText('Message Text');
    fireEvent.change(textareas[0], { target: { value: 'Updated live banner!' } });

    expect(screen.getByText('UNPUSHED')).not.toBeNull();

    const pushBtn = screen.getByRole('button', { name: /^Push Live/i });
    fireEvent.click(pushBtn);

    expect(screen.getByText('LIVE')).not.toBeNull();
    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY_LIVE));
    expect(persisted.messages[0].text).toBe('Updated live banner!');
  });

  it('creates, switches, and prevents deleting the final remaining profile', () => {
    render(<App />);
    const deleteBtn = screen.getByTitle('Delete Profile');
    expect(deleteBtn.disabled).toBe(true);

    fireEvent.click(screen.getByTitle('Duplicate Profile'));
    expect(deleteBtn.disabled).toBe(false);

    const select = screen.getByLabelText('Active Profile');
    expect(select.options).toHaveLength(2);
  });
});
