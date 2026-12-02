import { describe, expect, it } from 'vitest';
import {
  applyColorOrHighlightRange,
  clearFormattingInRange,
  toggleBoldOrItalic,
} from '../src/editor/richTextCommands.js';
import {
  populateEditorDom,
  serializeEditorDom,
  stripMarkupToPlainText,
} from '../src/editor/richTextModel.js';

describe('Visual Rich Text Model & Formatting Commands', () => {
  it('round-trips bold, italic, word color, highlight pill, and emotes without showing raw tags', () => {
    const raw =
      'Join **!discord** or grab [bg:#2563EB][color:#FACC15]*merch*[/color][/bg] [emote:Pog|https://cdn.7tv.app/emote/1/2x.webp]';
    const editorEl = document.createElement('div');
    populateEditorDom(editorEl, raw);

    // Visual DOM must show clean human text without ** or [color] brackets
    expect(editorEl.textContent).toBe('Join !discord or grab merch ');
    expect(editorEl.querySelector('strong')?.textContent).toBe('!discord');
    expect(editorEl.querySelector('.rte-pill')?.textContent).toBe('merch');
    expect(editorEl.querySelector('img.rte-emote')).not.toBeNull();

    // Serializes back cleanly to canonical markup
    expect(serializeEditorDom(editorEl)).toBe(raw);
    expect(stripMarkupToPlainText(raw)).toBe('Join !discord or grab merch :Pog:');
  });

  it('applies bold, word color, highlight pill, and clears formatting cleanly on selected ranges', () => {
    const editorEl = document.createElement('div');
    document.body.appendChild(editorEl);
    populateEditorDom(editorEl, 'Subscribe today');

    const textNode = editorEl.firstChild;
    const range = document.createRange();
    range.setStart(textNode, 0);
    range.setEnd(textNode, 9); // "Subscribe"

    const boldRange = toggleBoldOrItalic(editorEl, range, 'bold');
    expect(serializeEditorDom(editorEl)).toBe('**Subscribe** today');

    const colorRange = applyColorOrHighlightRange(editorEl, boldRange, 'color', '#38BDF8');
    expect(serializeEditorDom(editorEl)).toBe('**[color:#38BDF8]Subscribe[/color]** today');

    const pillRange = applyColorOrHighlightRange(editorEl, colorRange, 'bg', '#2563EB');
    expect(serializeEditorDom(editorEl)).toBe(
      '**[color:#38BDF8][bg:#2563EB]Subscribe[/bg][/color]** today',
    );

    clearFormattingInRange(editorEl, pillRange);
    expect(serializeEditorDom(editorEl)).toBe('Subscribe today');
    editorEl.remove();
  });
});
