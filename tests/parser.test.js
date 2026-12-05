import { describe, expect, it } from 'vitest';
import {
  isSafeEmoteSource,
  isSafeHttpUrl,
  parseMessageTokens,
  renderTokensToFragment,
  sanitizeEmoteAlt,
} from '../src/shared/parser.js';
import { createSeparatorNode } from '../src/ticker/tickerStyles.js';

describe('isSafeHttpUrl & isSafeEmoteSource', () => {
  it('accepts http and https URLs and rejects unsafe or malformed protocols', () => {
    expect(isSafeHttpUrl('https://cdn.7tv.app/emote/123/2x.webp')).toBe(true);
    expect(isSafeHttpUrl('http://example.com/icon.png')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:image/png;base64,AAAA')).toBe(false);
    expect(isSafeHttpUrl('not a url')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
  });

  it('accepts safe base64 image data URIs for offline emotes and rejects html/script URIs', () => {
    expect(isSafeEmoteSource('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeEmoteSource('data:image/webp;base64,UklGRg==')).toBe(true);
    expect(isSafeEmoteSource('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
    expect(isSafeEmoteSource('javascript:alert(1)')).toBe(false);
  });
});

describe('parseMessageTokens', () => {
  it('parses bold, italic, color, bg pill, and emote syntax', () => {
    const input =
      'Hello **world** *chat* [color:#38BDF8]blue[/color] [bg:#18181B]badge[/bg] [emote:Pog|https://cdn.7tv.app/emote/1/2x.webp]';
    const tokens = parseMessageTokens(input);

    expect(tokens.map((t) => t.type)).toEqual([
      'text',
      'bold',
      'text',
      'italic',
      'text',
      'color',
      'text',
      'bg',
      'text',
      'emote',
    ]);
    expect(tokens[5].color).toBe('#38BDF8');
    expect(tokens[9]).toEqual({
      type: 'emote',
      alt: 'Pog',
      value: 'https://cdn.7tv.app/emote/1/2x.webp',
    });
  });

  it('supports nested inline tags cleanly', () => {
    const tokens = parseMessageTokens('[color:#fff]Join **!discord** now[/color]');
    expect(tokens).toHaveLength(1);
    expect(tokens[0].type).toBe('color');
    expect(tokens[0].children.map((c) => c.type)).toEqual(['text', 'bold', 'text']);
    expect(tokens[0].children[1].value).toBe('!discord');
  });

  it('supports combined bold+italic (***text***) and nested bold/italic spans cleanly', () => {
    const both = parseMessageTokens('Hype ***!sub*** now');
    const div = document.createElement('div');
    div.appendChild(renderTokensToFragment(both, document));
    expect(div.querySelector('strong em')?.textContent).toBe('!sub');
    expect(div.textContent).toBe('Hype !sub now');

    const nestedItalicInBold = parseMessageTokens('**bold and *italic***');
    const div2 = document.createElement('div');
    div2.appendChild(renderTokensToFragment(nestedItalicInBold, document));
    expect(div2.querySelector('strong')?.textContent).toBe('bold and italic');
    expect(div2.querySelector('strong em')?.textContent).toBe('italic');

    const nestedBoldInItalic = parseMessageTokens('*italic and **bold***');
    const div3 = document.createElement('div');
    div3.appendChild(renderTokensToFragment(nestedBoldInItalic, document));
    expect(div3.querySelector('em')?.textContent).toBe('italic and bold');
    expect(div3.querySelector('em strong')?.textContent).toBe('bold');

    expect(sanitizeEmoteAlt('cat|JAM[1]')).toBe('catJAM1');
  });

  it('treats unclosed tags and unsafe emote URLs as plain text', () => {
    const unclosed = parseMessageTokens('Hello **unclosed and [color:#fff]still open');
    expect(unclosed).toEqual([
      { type: 'text', value: 'Hello **unclosed and [color:#fff]still open' },
    ]);

    const unsafeEmote = parseMessageTokens('[emote:Bad|javascript:alert(1)]');
    expect(unsafeEmote).toEqual([
      { type: 'text', value: '[emote:Bad|javascript:alert(1)]' },
    ]);
  });
});

describe('renderTokensToFragment', () => {
  it('renders raw HTML payloads strictly as inert text nodes (zero XSS)', () => {
    const xssPayload = '<img src=x onerror=alert(1)><script>window.pwn=1</script>';
    const tokens = parseMessageTokens(xssPayload);
    const container = document.createElement('div');
    container.appendChild(renderTokensToFragment(tokens, document));

    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(container.querySelectorAll('script')).toHaveLength(0);
    expect(container.textContent).toBe(xssPayload);
  });

  it('renders formatting elements and replaces broken emote images with alt fallback', () => {
    const tokens = parseMessageTokens(
      '**Live** [bg:#222]NEW[/bg] [emote:KEKW|https://cdn.7tv.app/emote/abc/2x.webp]',
    );
    const container = document.createElement('div');
    container.appendChild(renderTokensToFragment(tokens, document));

    expect(container.querySelector('strong')?.textContent).toBe('Live');
    const pill = container.querySelector('.ticker-bg-pill');
    expect(pill?.textContent).toBe('NEW');

    const img = container.querySelector('img.ticker-emote');
    expect(img).not.toBeNull();
    expect(img.getAttribute('alt')).toBe('KEKW');

    img.onerror();
    expect(container.querySelector('img.ticker-emote')).toBeNull();
    expect(container.querySelector('.ticker-emote-fallback')?.textContent).toBe('KEKW');
  });

  it('renders [emote:...] tags and direct image URLs inside separator dividers', () => {
    const emoteSep = createSeparatorNode(document, {
      text: '[emote:star|data:image/png;base64,iVBORw0KGgo=]',
      color: '#FFFFFF',
      spacingPx: 24,
    });
    expect(emoteSep.querySelector('img.ticker-emote')?.getAttribute('alt')).toBe('star');

    const urlSep = createSeparatorNode(document, {
      text: 'https://example.com/divider.webp',
      color: '#FFFFFF',
      spacingPx: 24,
    });
    expect(urlSep.querySelector('img.ticker-emote')?.getAttribute('src')).toBe('https://example.com/divider.webp');

    const textSep = createSeparatorNode(document, {
      text: '•',
      color: '#FFFFFF',
      spacingPx: 24,
    });
    expect(textSep.textContent).toBe('•');
    expect(textSep.querySelector('img')).toBeNull();
  });
});
