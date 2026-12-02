import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { parseMessageTokens, renderTokensToFragment } from '../../shared/parser.js';
import { applyMessagePaintStyles } from '../../ticker/paintCss.js';
import { applyProfileStylesToViewport } from '../../ticker/tickerStyles.js';
import { computePreviewHeightPx } from './PreviewBar.jsx';

const BACKDROPS = Object.freeze([
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'checker', label: 'Grid' },
]);

function SampleToolbar({ index, backdrop, collapsed, onBackdrop, onToggleCollapse }) {
  return (
    <div className="preview-toolbar">
      <span>Message #{index + 1} Sample &middot; Still Close-Up</span>
      <div className="field-row" style={{ gap: 4 }}>
        {!collapsed && (
          <div className="segmented">
            {BACKDROPS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`segmented-btn ${backdrop === item.id ? 'is-active' : ''}`}
                onClick={() => onBackdrop(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className="btn btn-icon btn-sm"
          title={collapsed ? 'Show Message Sample' : 'Hide Message Sample'}
          onClick={onToggleCollapse}
        >
          {collapsed ? <Eye size={13} /> : <EyeOff size={13} />}
        </button>
      </div>
    </div>
  );
}

function renderSampleDom(viewportEl, trackEl, draftProfile, message) {
  applyProfileStylesToViewport(viewportEl, draftProfile);
  trackEl.replaceChildren();

  if (!message.text.trim()) {
    const emptySpan = document.createElement('span');
    emptySpan.className = 'message-sample-empty';
    emptySpan.textContent = 'Type message text to see a live sample here...';
    trackEl.appendChild(emptySpan);
    return;
  }

  const contentSpan = document.createElement('span');
  contentSpan.className = 'ticker-msg-content';
  applyMessagePaintStyles(
    contentSpan,
    message,
    draftProfile.readability.outlineWidthPx,
  );
  const tokens = parseMessageTokens(message.text);
  contentSpan.appendChild(renderTokensToFragment(tokens, document));
  trackEl.appendChild(contentSpan);
}

export function MessageSampleBox({ draftProfile, message, index }) {
  const [backdrop, setBackdrop] = useState('dark');
  const [collapsed, setCollapsed] = useState(false);
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const stageHeight = computePreviewHeightPx(draftProfile);

  useEffect(() => {
    if (collapsed || !viewportRef.current || !trackRef.current) return;
    renderSampleDom(viewportRef.current, trackRef.current, draftProfile, message);
  }, [collapsed, draftProfile, message]);

  return (
    <section className="preview-card" aria-label="Selected Message Sample">
      <SampleToolbar
        index={index}
        backdrop={backdrop}
        collapsed={collapsed}
        onBackdrop={setBackdrop}
        onToggleCollapse={() => setCollapsed((v) => !v)}
      />
      {!collapsed && (
        <div
          className={`message-sample-stage preview-stage backdrop-${backdrop}`}
          style={{ height: `${stageHeight}px` }}
        >
          <div ref={viewportRef} className="message-sample-viewport">
            <div ref={trackRef} className="message-sample-track" />
          </div>
        </div>
      )}
    </section>
  );
}
