import React, { useState } from 'react';
import { X, Server, CheckCircle2, AlertCircle, RotateCcw, Loader2 } from 'lucide-react';
import {
  checkHealth,
  getBackendUrl,
  getDefaultBackendUrl,
  resetBackendUrl,
  setBackendUrl,
} from '../lib/api';

export default function ServerSettingsModal({ onClose, onSaved }) {
  const [url, setUrl] = useState(getBackendUrl());
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState(null);

  const testConnection = async (targetUrl = url) => {
    setTesting(true);
    setStatus(null);
    try {
      await checkHealth(targetUrl);
      setStatus({ ok: true, text: 'Connected to TorrentFlow backend.' });
    } catch (err) {
      setStatus({ ok: false, text: err.message || 'Could not reach backend.' });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    const saved = setBackendUrl(url);
    onSaved?.(saved);
    onClose();
  };

  const handleReset = () => {
    const def = resetBackendUrl();
    setUrl(def);
    setStatus(null);
    onSaved?.(def);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title">
            <Server size={18} />
            <h3>Server Settings</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="modal-body">
          <p className="modal-desc">
            Configure your TorrentFlow backend URL. Saved in your browser&apos;s{' '}
            <code>localStorage</code> (overrides <code>VITE_BACKEND_URL</code>).
          </p>

          <label className="field">
            <span>Backend URL</span>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={getDefaultBackendUrl()}
              required
            />
          </label>

          {status && (
            <div className={`status-banner ${status.ok ? 'ok' : 'err'}`}>
              {status.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{status.text}</span>
            </div>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn-glass"
              onClick={() => testConnection(url)}
              disabled={testing || !url.trim()}
            >
              {testing ? <Loader2 size={15} className="spin" /> : null}
              Test Connection
            </button>

            <button
              type="button"
              className="btn-glass"
              onClick={handleReset}
              title="Reset to VITE_BACKEND_URL"
            >
              <RotateCcw size={14} />
              Reset
            </button>

            <button type="submit" className="btn-primary">
              Save &amp; Apply
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

