import { createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hexToHsv, hsvToHex } from '../src/editor/colorMath.js';
import { InlineColorDrawer } from '../src/editor/components/ColorPicker.jsx';
import {
  applyColorOrHighlightRange,
  clearFormattingInRange,
  insertEmoteAtSelection,
  toggleBoldOrItalic,
} from '../src/editor/richTextCommands.js';
import {
  populateEditorDom,
  serializeEditorDom,
  stripMarkupToPlainText,
} from '../src/editor/richTextModel.js';
import { parseMessageTokens, renderTokensToFragment } from '../src/shared/parser.js';

describe('Visual Rich Text, Multi-Colors & Custom Color Picker', () => {
  afterEach(() => {
    cleanup();
  });

  it('round-trips bold, italic, word color, highlight pill, and emotes cleanly', () => {
    const raw =
      'Join **!discord** or grab [color:#FACC15][bg:#2563EB]**merch**[/bg][/color] [emote:Pog|https://cdn.7tv.app/emote/1/2x.webp]';
    const editorEl = document.createElement('div');
    populateEditorDom(editorEl, raw);

    expect(editorEl.textContent).toBe('Join !discord or grab merch ');
    expect(editorEl.querySelectorAll('strong')).toHaveLength(2);
    expect(editorEl.querySelector('.rte-pill')?.textContent).toBe('merch');
    expect(serializeEditorDom(editorEl)).toBe(raw);
    expect(stripMarkupToPlainText(raw)).toBe('Join !discord or grab merch :Pog:');
  });

  it('replaces colors without stacking when re-coloring the same word repeatedly', () => {
    const editorEl = document.createElement('div');
    document.body.appendChild(editorEl);
    populateEditorDom(editorEl, 'Subscribe today');

    let sel = { start: 0, end: 9 };
    sel = applyColorOrHighlightRange(editorEl, sel, 'color', '#38BDF8');
    sel = applyColorOrHighlightRange(editorEl, sel, 'color', '#FACC15');
    sel = applyColorOrHighlightRange(editorEl, sel, 'color', '#EF4444');

    // Must have exactly ONE [color:...] tag, never stacked tags
    expect(serializeEditorDom(editorEl)).toBe('[color:#EF4444]Subscribe[/color] today');

    sel = toggleBoldOrItalic(editorEl, sel, 'bold');
    sel = applyColorOrHighlightRange(editorEl, sel, 'bg', '#2563EB');
    expect(serializeEditorDom(editorEl)).toBe(
      '[color:#EF4444][bg:#2563EB]**Subscribe**[/bg][/color] today',
    );

    clearFormattingInRange(editorEl, sel);
    expect(serializeEditorDom(editorEl)).toBe('Subscribe today');
    editorEl.remove();
  });

  it('supports multiple distinct colored words within a single message cleanly', () => {
    const editorEl = document.createElement('div');
    document.body.appendChild(editorEl);
    populateEditorDom(editorEl, 'Red Green Blue');

    applyColorOrHighlightRange(editorEl, { start: 0, end: 3 }, 'color', '#EF4444');
    applyColorOrHighlightRange(editorEl, { start: 4, end: 9 }, 'color', '#22C55E');
    applyColorOrHighlightRange(editorEl, { start: 10, end: 14 }, 'color', '#3B82F6');

    const markup = serializeEditorDom(editorEl);
    expect(markup).toBe(
      '[color:#EF4444]Red[/color] [color:#22C55E]Green[/color] [color:#3B82F6]Blue[/color]',
    );

    const rendered = document.createElement('div');
    rendered.appendChild(renderTokensToFragment(parseMessageTokens(markup), document));
    const coloredSpans = rendered.querySelectorAll('.ticker-inline-color');
    expect(coloredSpans).toHaveLength(3);
    expect(coloredSpans[0].textContent).toBe('Red');
    expect(coloredSpans[1].textContent).toBe('Green');
    expect(coloredSpans[2].textContent).toBe('Blue');
    editorEl.remove();
  });

  it('converts HSV <-> Hex accurately and keeps custom drawer open while dragging Hue', () => {
    const hsv = hexToHsv('#3B82F6');
    expect(hsvToHex(hsv.h, hsv.s, hsv.v)).toBe('#3B82F6');

    const onChange = vi.fn();
    const onClose = vi.fn();
    render(
      createElement(InlineColorDrawer, {
        title: 'Selected Word Color',
        value: '#38BDF8',
        onChange,
        onClose,
      }),
    );

    const hueSlider = screen.getByLabelText('Hue Slider');
    fireEvent.change(hueSlider, { target: { value: '120' } });
    fireEvent.change(hueSlider, { target: { value: '280' } });

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('round-trips combined bold+italic and inserts emotes at cursor inside colored text without corrupting tags', () => {
    const editorEl = document.createElement('div');
    document.body.appendChild(editorEl);
    populateEditorDom(editorEl, 'Subscribe now');

    let sel = { start: 0, end: 9 };
    sel = toggleBoldOrItalic(editorEl, sel, 'bold');
    sel = toggleBoldOrItalic(editorEl, sel, 'italic');
    const boldItalicMarkup = serializeEditorDom(editorEl);
    expect(boldItalicMarkup).toBe('***Subscribe*** now');

    // Repopulate to verify ***Subscribe*** parses back without literal asterisks
    populateEditorDom(editorEl, boldItalicMarkup);
    expect(editorEl.textContent).toBe('Subscribe now');
    expect(editorEl.querySelector('strong em')?.textContent).toBe('Subscribe');
    expect(stripMarkupToPlainText(boldItalicMarkup)).toBe('Subscribe now');

    // Insert emote right in the middle of a colored span (offset 6 of "Hello world")
    populateEditorDom(editorEl, '[color:#38BDF8]Hello world[/color]');
    const afterEmote = insertEmoteAtSelection(
      editorEl,
      { start: 6, end: 6 },
      '[emote:catJAM|https://cdn.7tv.app/emote/123/2x.webp]',
    );
    expect(afterEmote).toEqual({ start: 7, end: 7 });
    expect(serializeEditorDom(editorEl)).toBe(
      '[color:#38BDF8]Hello [/color][emote:catJAM|https://cdn.7tv.app/emote/123/2x.webp][color:#38BDF8]world[/color]',
    );
    editorEl.remove();
  });
});
