import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { computePreviewHeightPx } from './PreviewBar.jsx';

const BACKDROPS = Object.freeze([
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'checker', label: 'Grid' },
]);

export function buildSingleMessageProfile(draftProfile, message) {
  const safeText = message.text.trim() || '(Type message text to preview...)';
  return {
    ...draftProfile,
    randomizeMessages: false,
    messages: [
      {
        ...message,
        text: safeText,
        enabled: true,
        cadenceEvery: 0,
      },
    ],
  };
}

function SampleToolbar({ index, backdrop, collapsed, onBackdrop, onToggleCollapse }) {
  return (
    <div className="preview-toolbar">
      <span>Message #{index + 1} Only &middot; Looping Preview</span>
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
          title={collapsed ? 'Show Message Preview' : 'Hide Message Preview'}
          onClick={onToggleCollapse}
        >
          {collapsed ? <Eye size={13} /> : <EyeOff size={13} />}
        </button>
      </div>
    </div>
  );
}

export function MessageSampleBox({ draftProfile, message, index }) {
  const [backdrop, setBackdrop] = useState('dark');
  const [collapsed, setCollapsed] = useState(false);
  const iframeRef = useRef(null);
  const stageHeight = computePreviewHeightPx(draftProfile);
  const isolated = useMemo(() => buildSingleMessageProfile(draftProfile, message), [draftProfile, message]);
  const postSample = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'PREVIEW_PROFILE', payload: isolated }, '*');
  }, [isolated]);

  useEffect(() => {
    if (!collapsed) postSample();
  }, [collapsed, postSample]);

  return (
    <section className="preview-card" aria-label="Selected Message Sample">
      <SampleToolbar index={index} backdrop={backdrop} collapsed={collapsed} onBackdrop={setBackdrop} onToggleCollapse={() => setCollapsed((v) => !v)} />
      {!collapsed && (
        <div className={`preview-stage backdrop-${backdrop}`} style={{ height: `${stageHeight}px` }}>
          <iframe ref={iframeRef} src="./ticker.html?preview=1" title={`Message ${index + 1} Loop Preview`} className="preview-iframe" onLoad={postSample} />
        </div>
      )}
    </section>
  );
}
