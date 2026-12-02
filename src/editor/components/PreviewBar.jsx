import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const BACKDROPS = Object.freeze([
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'checker', label: 'Grid' },
]);

function PreviewToolbar({ backdrop, collapsed, onBackdrop, onToggleCollapse }) {
  return (
    <div className="preview-toolbar">
      <span>Draft Preview</span>
      <div className="field-row" style={{ gap: 4 }}>
        {!collapsed &&
          BACKDROPS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`btn ${backdrop === item.id ? 'btn-primary' : ''}`}
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={() => onBackdrop(item.id)}
            >
              {item.label}
            </button>
          ))}
        <button
          type="button"
          className="btn btn-icon"
          title={collapsed ? 'Show Preview' : 'Hide Preview'}
          onClick={onToggleCollapse}
        >
          {collapsed ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
      </div>
    </div>
  );
}

export function PreviewBar({ draftProfile }) {
  const [backdrop, setBackdrop] = useState('dark');
  const [collapsed, setCollapsed] = useState(false);
  const iframeRef = useRef(null);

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
        backdrop={backdrop}
        collapsed={collapsed}
        onBackdrop={setBackdrop}
        onToggleCollapse={() => setCollapsed((v) => !v)}
      />
      {!collapsed && (
        <div className={`preview-stage backdrop-${backdrop}`}>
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
