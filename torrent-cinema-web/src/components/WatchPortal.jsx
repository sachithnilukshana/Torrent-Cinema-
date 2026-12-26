import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Play,
  KeyRound,
  HardDrive,
  User,
  Calendar,
  Film,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { watchByAccessKey } from '../lib/api';
import { formatBytes, formatDate } from '../lib/format';
import CinemaPlayer from './CinemaPlayer';

export default function WatchPortal() {
  const { accessKey: routeKey } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialKey = routeKey || searchParams.get('key') || '';
  const [keyInput, setKeyInput] = useState(initialKey);
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadMovie = useCallback(async (key) => {
    const clean = String(key || '').trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const data = await watchByAccessKey(clean);
      if (!data?.movie) {
        throw new Error('Movie not found for this access key.');
      }
      setMovie(data.movie);
    } catch (err) {
      setMovie(null);
      setError(err.message || 'Invalid or expired access key.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialKey) {
      setKeyInput(initialKey);
      loadMovie(initialKey);
    }
  }, [initialKey, loadMovie]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = keyInput.trim();
    if (!clean) return;
    navigate(`/watch/${encodeURIComponent(clean)}`);
  };

  const resetView = () => {
    setMovie(null);
    setError('');
    setKeyInput('');
    navigate('/');
  };

  if (movie) {
    return (
      <section className="watch-stage">
        <div className="stage-top">
          <button type="button" className="btn-glass" onClick={resetView}>
            <ArrowLeft size={15} />
            Enter another key
          </button>
          <span className="access-pill">
            <KeyRound size={13} />
            {movie.accessKey || keyInput}
          </span>
        </div>

        <CinemaPlayer movie={movie} shareKey={movie.accessKey || keyInput} />

        <div className="movie-meta-card">
          <div>
            <div className="eyebrow">PRIVATE SCREENING</div>
            <h1>{movie.title || movie.filename || 'Untitled Movie'}</h1>
            {movie.filename && movie.title && (
              <p className="filename-sub">{movie.filename}</p>
            )}
          </div>

          <div className="meta-pills">
            <div className="meta-item">
              <HardDrive size={15} />
              <span>{formatBytes(movie.size)}</span>
            </div>
            <div className="meta-item">
              <User size={15} />
              <span>{movie.uploadedBy?.displayName || 'TorrentFlow'}</span>
            </div>
            <div className="meta-item">
              <Calendar size={15} />
              <span>{formatDate(movie.uploadedAt)}</span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="portal-hero">
      <div className="hero-glow" />
      <div className="portal-card">
        <div className="portal-badge">
          <Film size={15} />
          <span>TORRENT CINEMA · PRIVATE SCREENING</span>
        </div>

        <h1>
          Watch anything,
          <span> instantly.</span>
        </h1>
        <p className="portal-sub">
          Paste your Movie Access Key (e.g. <code>TF-XXXXXX</code>) or open a shared
          screening link to stream directly in cinema quality.
        </p>

        <form className="key-form" onSubmit={handleSubmit}>
          <div className="key-input-wrap">
            <KeyRound size={18} className="key-icon" />
            <input
              type="text"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Enter Access Key (e.g. TF-A1B2C3)"
              autoFocus
              required
            />
          </div>
          <button type="submit" className="btn-primary btn-lg" disabled={loading || !keyInput.trim()}>
            {loading ? <Loader2 size={18} className="spin" /> : <Play size={18} fill="currentColor" />}
            {loading ? 'Unlocking…' : 'Watch Now'}
          </button>
        </form>

        {error && (
          <div className="status-banner err">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="portal-hints">
          <span>Supports direct links:</span>
          <code>/?key=TF-XXXXXX</code>
          <code>/watch/TF-XXXXXX</code>
        </div>
      </div>
    </section>
  );
}

