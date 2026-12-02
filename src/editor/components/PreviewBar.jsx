import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const BACKDROPS = Object.freeze([
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'checker', label: 'Grid' },
]);

export function computePreviewHeightPx(profile) {
  const fontPx = profile?.font?.sizePx || 32;
  const vPad = profile?.background?.enabled ? (profile.background.paddingY || 0) * 2 : 12;
  const borderPad = profile?.barBorder?.enabled ? (profile.barBorder.widthPx || 0) * 2 : 0;
  return Math.max(48, Math.round(fontPx * 1.48 + vPad + borderPad + 10));
}

function PreviewToolbar({ fontPx, speed, backdrop, collapsed, onBackdrop, onToggleCollapse }) {
  return (
    <div className="preview-toolbar">
      <span>Draft Preview &middot; {fontPx}px &middot; {speed} px/s</span>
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
          title={collapsed ? 'Show Preview' : 'Hide Preview'}
          onClick={onToggleCollapse}
        >
          {collapsed ? <Eye size={13} /> : <EyeOff size={13} />}
        </button>
      </div>
    </div>
  );
}

export function PreviewBar({ draftProfile }) {
  const [backdrop, setBackdrop] = useState('dark');
  const [collapsed, setCollapsed] = useState(false);
  const iframeRef = useRef(null);
  const stageHeight = computePreviewHeightPx(draftProfile);

  const postDraft = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'PREVIEW_PROFILE', payload: draftProfile },
      '*',
    );
  }, [draftProfile]);

  useEffect(() => {
    if (!collapsed) postDraft();
  }, [collapsed, postDraft]);

  return (
    <section className="preview-card" aria-label="Live Preview">
      <PreviewToolbar
        fontPx={draftProfile.font.sizePx}
        speed={draftProfile.speedPxPerSec}
        backdrop={backdrop}
        collapsed={collapsed}
        onBackdrop={setBackdrop}
        onToggleCollapse={() => setCollapsed((v) => !v)}
      />
      {!collapsed && (
        <div
          className={`preview-stage backdrop-${backdrop}`}
          style={{ height: `${stageHeight}px` }}
        >
          <iframe
            ref={iframeRef}
            src="./ticker.html"
            title="Live Ticker Preview"
            className="preview-iframe"
            onLoad={postDraft}
          />
        </div>
      )}
    </section>
  );
}
