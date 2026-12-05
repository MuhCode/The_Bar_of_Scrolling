import { useEffect, useState } from 'react';
import { Tv, Wand2, X } from 'lucide-react';

export function ObsConnectModal({ onClose }) {
  const [port, setPort] = useState('4455');
  const [password, setPassword] = useState('');
  const [autoHint, setAutoHint] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const api = window?.desktopApi;
    if (!api?.getObsConfig) return undefined;
    let active = true;
    api.getObsConfig().then((cfg) => {
      if (!active || !cfg) return;
      if (cfg.port) setPort(String(cfg.port));
      if (typeof cfg.password === 'string') setPassword(cfg.password);
      if (cfg.detected && cfg.obsEnabled === false) {
        setAutoHint('OBS WebSocket was detected on your PC but is currently disabled in OBS.');
      } else if (cfg.detected) {
        setAutoHint('Auto-detected your OBS WebSocket settings from this PC.');
      }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const handleConnect = async (e) => {
    e.preventDefault();
    const api = window?.desktopApi;
    if (!api?.addToObs) {
      setStatus({ kind: 'err', message: '1-click OBS setup is available inside the Windows desktop app.' });
      return;
    }

    setIsBusy(true);
    setStatus(null);
    try {
      const res = await api.addToObs({ port: Number(port) || 4455, password });
      if (res?.ok) {
        const verb = res.created ? 'Created' : 'Updated';
        setStatus({
          kind: 'ok',
          message: `${verb} "${res.sourceName}" (1920x80) in OBS scene "${res.sceneName}".`,
        });
      } else {
        setStatus({ kind: 'err', message: res?.error || 'Failed to add scroll bar to OBS.' });
      }
    } catch (err) {
      setStatus({ kind: 'err', message: err?.message || 'Unexpected OBS connection error.' });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-labelledby="obs-connect-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-card">
        <header className="modal-header">
          <h2 id="obs-connect-title" className="modal-title">
            <span className="field-row-tight">
              <Tv size={18} />
              <span>Add Scroll Bar to OBS (1-Click)</span>
            </span>
          </h2>
          <button type="button" className="btn btn-icon btn-sm" aria-label="Close" onClick={() => onClose?.()}>
            <X size={16} />
          </button>
        </header>

        <form className="modal-body" onSubmit={handleConnect}>
          <section className="modal-section">
            <h3 className="modal-section-title">Quick OBS Setup (Once)</h3>
            <span className="field-hint">1. Open <strong>OBS Studio 28+</strong> and go to <strong>Tools &rarr; WebSocket Server Settings</strong>.</span>
            <span className="field-hint">2. Turn on <strong>Enable WebSocket server</strong> (default port <code className="readout-mono">4455</code>).</span>
            <span className="field-hint">3. Click <strong>Add / Update Scroll Bar in OBS</strong> below. It adds a <code className="readout-mono">1920x80</code> Local File source to your current scene (you can resize it anytime in OBS Properties—for example <code className="readout-mono">1280x60</code> for 720p, <code className="readout-mono">2560x100</code> for 1440p, or <code className="readout-mono">1920x160+</code> for extra-large text).</span>
            {autoHint && <span className="field-hint" style={{ color: 'var(--accent)' }}>{autoHint}</span>}
          </section>

          <section className="modal-section">
            <div className="field-row">
              <div className="field-col" style={{ flex: 1 }}>
                <label className="field-label" htmlFor="obs-ws-port">OBS WebSocket Port</label>
                <input id="obs-ws-port" type="number" className="input-number readout-mono" value={port} onChange={(e) => setPort(e.target.value)} />
              </div>
              <div className="field-col" style={{ flex: 2 }}>
                <label className="field-label" htmlFor="obs-ws-pass">Server Password (if enabled)</label>
                <input id="obs-ws-pass" type="password" className="input-text" placeholder="Leave blank if authentication is off" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            </div>

            {status && (
              <div className={`modal-status ${status.kind === 'ok' ? 'is-ok' : 'is-err'}`} role={status.kind === 'ok' ? 'status' : 'alert'}>
                {status.message}
              </div>
            )}

            <div className="field-row">
              <span className="field-hint">Points OBS directly to your local <code className="readout-mono">scrollbar.html</code> file.</span>
              <button type="submit" className="btn btn-primary" disabled={isBusy}>
                <Wand2 size={16} />
                <span>{isBusy ? 'Connecting...' : 'Add / Update Scroll Bar in OBS'}</span>
              </button>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
}
