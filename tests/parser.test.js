import { describe, expect, it } from 'vitest';
import {
  isSafeHttpUrl,
  parseMessageTokens,
  renderTokensToFragment,
} from '../src/shared/parser.js';

describe('isSafeHttpUrl', () => {
  it('accepts http and https URLs and rejects unsafe or malformed protocols', () => {
    expect(isSafeHttpUrl('https://cdn.7tv.app/emote/123/2x.webp')).toBe(true);
    expect(isSafeHttpUrl('http://example.com/icon.png')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:image/png;base64,AAAA')).toBe(false);
    expect(isSafeHttpUrl('not a url')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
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
});
