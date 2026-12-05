import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmotePicker } from '../src/editor/components/EmotePicker.jsx';

describe('Offline EmotePicker', () => {
  afterEach(() => {
    cleanup();
  });

  it('defaults to Local Image File tab with no 7TV/BTTV online search', () => {
    render(<EmotePicker onSelect={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByText(/7TV/i)).toBeNull();
    expect(screen.queryByText(/BTTV/i)).toBeNull();
    expect(screen.getByRole('tab', { name: /Local Image File/i })).not.toBeNull();
    expect(screen.getByRole('tab', { name: /Direct Image URL/i })).not.toBeNull();
  });

  it('allows switching to Direct Image URL tab and validates http/https URLs', () => {
    render(<EmotePicker onSelect={vi.fn()} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('tab', { name: /Direct Image URL/i }));

    const urlInput = screen.getByLabelText('Image URL');
    fireEvent.change(urlInput, { target: { value: 'javascript:alert(1)' } });
    expect(screen.getByText(/must use http:\/\/ or https:\/\//i)).not.toBeNull();
  });
});
