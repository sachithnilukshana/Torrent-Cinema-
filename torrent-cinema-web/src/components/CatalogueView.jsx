import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Play,
  Pencil,
  RefreshCw,
  Film,
  HardDrive,
  Calendar,
  Hash,
  X,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import {
  fetchMovieByHash,
  fetchMoviePlayback,
  fetchMovies,
  updateMovieMetadata,
} from '../lib/api';
import { formatBytes, formatDate } from '../lib/format';
import CinemaPlayer from './CinemaPlayer';

const INFOHASH_REGEX = /^[a-f0-9]{40}$/i;

export default function CatalogueView({ token, onRequireLogin }) {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [hashResult, setHashResult] = useState(null);
  const [hashBusy, setHashBusy] = useState(false);

  const [activePlayback, setActivePlayback] = useState(null);
  const [playbackLoading, setPlaybackLoading] = useState(false);

  const [editingMovie, setEditingMovie] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', year: '', rating: '', runtime: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadCatalogue = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchMovies(token);
      setMovies(Array.isArray(data.movies) ? data.movies : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        onRequireLogin?.();
      }
      setError(err.message || 'Failed to load catalogue.');
    } finally {
      setLoading(false);
    }
  }, [token, onRequireLogin]);

  useEffect(() => {
    loadCatalogue();
  }, [loadCatalogue]);

  useEffect(() => {
    const clean = query.trim();
    if (!token || !INFOHASH_REGEX.test(clean)) {
      setHashResult(null);
      return;
    }

    let cancelled = false;
    setHashBusy(true);
    fetchMovieByHash(clean, token)
      .then((res) => {
        if (!cancelled) setHashResult(res);
      })
      .catch((err) => {
        if (!cancelled) setHashResult({ state: 'error', error: err.message });
      })
      .finally(() => {
        if (!cancelled) setHashBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, token]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || INFOHASH_REGEX.test(q)) return movies;
    return movies.filter(
      (m) =>
        String(m.title || '').toLowerCase().includes(q) ||
        String(m.filename || '').toLowerCase().includes(q) ||
        String(m.accessKey || '').toLowerCase().includes(q)
    );
  }, [movies, query]);

  const openPlayback = async (movieItem) => {
    setPlaybackLoading(true);
    setError('');
    try {
      const pb = await fetchMoviePlayback(movieItem.id, token);
      setActivePlayback({
        ...movieItem,
        ...pb,
      });
    } catch (err) {
      setError(err.message || 'Could not load playback stream.');
    } finally {
      setPlaybackLoading(false);
    }
  };

  const openEditor = (m) => {
    setEditingMovie(m);
    setEditForm({
      title: m.title || '',
      year: m.year ?? '',
      rating: m.rating ?? '',
      runtime: m.runtime ?? '',
    });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editingMovie) return;
    setSavingEdit(true);
    try {
      const payload = {
        title: editForm.title.trim(),
        ...(editForm.year !== '' ? { year: Number(editForm.year) } : {}),
        ...(editForm.rating !== '' ? { rating: String(editForm.rating) } : {}),
        ...(editForm.runtime !== '' ? { runtime: Number(editForm.runtime) } : {}),
      };
      await updateMovieMetadata(editingMovie.id, payload, token);
      setEditingMovie(null);
      loadCatalogue();
    } catch (err) {
      setError(err.message || 'Could not update metadata.');
    } finally {
      setSavingEdit(false);
    }
  };

  if (!token) {
    return (
      <section className="catalogue-empty">
        <Film size={42} />
        <h2>Admin Sign-In Required</h2>
        <p>Sign in with your TorrentFlow administrator credentials to browse the catalogue.</p>
        <button type="button" className="btn-primary" onClick={onRequireLogin}>
          Sign In to Catalogue
        </button>
      </section>
    );
  }

  return (
    <section className="catalogue-page">
      <div className="catalogue-header">
        <div>
          <div className="eyebrow">ADMIN CATALOGUE</div>
          <h1>Movie Library</h1>
        </div>

        <div className="catalogue-controls">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title or paste 40-char infoHash…"
            />
            {query && (
              <button type="button" className="icon-btn" onClick={() => setQuery('')}>
                <X size={14} />
              </button>
            )}
          </div>
          <button type="button" className="btn-glass" onClick={loadCatalogue} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="status-banner err">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {hashBusy && (
        <div className="hash-banner">
          <Loader2 size={16} className="spin" />
          <span>Checking torrent infoHash…</span>
        </div>
      )}

      {hashResult && !hashBusy && (
        <div className={`hash-banner ${hashResult.state || ''}`}>
          <Hash size={16} />
          <div className="hash-details">
            <strong>
              Hash Lookup: {String(hashResult.state || 'unknown').toUpperCase()}
            </strong>
            {hashResult.movie && (
              <span>
                {hashResult.movie.title} · {formatBytes(hashResult.movie.size)}
              </span>
            )}
            {hashResult.upload && (
              <span>
                Upload status: {hashResult.upload.status || hashResult.state}
                {hashResult.upload.progress !== undefined
                  ? ` (${Math.round(hashResult.upload.progress)}%)`
                  : ''}
              </span>
            )}
            {hashResult.error && <span>{hashResult.error}</span>}
          </div>
          {hashResult.state === 'playable' && hashResult.movie && (
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => openPlayback(hashResult.movie)}
            >
              <Play size={14} fill="currentColor" />
              Play
            </button>
          )}
        </div>
      )}

      {activePlayback && (
        <div className="catalogue-player-wrap">
          <div className="stage-top">
            <div>
              <span className="eyebrow">NOW PLAYING</span>
              <h2>{activePlayback.title}</h2>
            </div>
            <button
              type="button"
              className="btn-glass"
              onClick={() => setActivePlayback(null)}
            >
              <X size={15} />
              Close Player
            </button>
          </div>
          <CinemaPlayer movie={activePlayback} shareKey={activePlayback.accessKey} />
        </div>
      )}

      {playbackLoading && (
        <div className="hash-banner">
          <Loader2 size={16} className="spin" />
          <span>Loading playback stream…</span>
        </div>
      )}

      <div className="movie-grid">
        {filtered.map((m) => (
          <article className="movie-card" key={m.id}>
            <div className="movie-poster" onClick={() => openPlayback(m)}>
              <Film size={32} />
              <div className="poster-overlay">
                <span className="play-circle">
                  <Play size={22} fill="currentColor" />
                </span>
              </div>
              {m.accessKey && <span className="key-chip">{m.accessKey}</span>}
            </div>

            <div className="movie-card-body">
              <h3 title={m.title}>{m.title || m.filename || 'Untitled'}</h3>
              <div className="movie-card-meta">
                <span>
                  <HardDrive size={12} /> {formatBytes(m.size ?? m.fileSize)}
                </span>
                <span>
                  <Calendar size={12} /> {formatDate(m.uploadedAt || m.createdAt)}
                </span>
              </div>
              {(m.year || m.rating || m.runtime) && (
                <div className="movie-tags">
                  {m.year && <span>{m.year}</span>}
                  {m.rating && <span>{m.rating}</span>}
                  {m.runtime && <span>{m.runtime} min</span>}
                </div>
              )}

              <div className="movie-card-actions">
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() => openPlayback(m)}
                >
                  <Play size={14} fill="currentColor" />
                  Play
                </button>
                <button
                  type="button"
                  className="btn-glass btn-sm"
                  onClick={() => openEditor(m)}
                  title="Edit metadata"
                >
                  <Pencil size={14} />
                  Edit
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {!loading && filtered.length === 0 && (
        <div className="catalogue-empty">
          <CheckCircle2 size={32} />
          <p>No movies match your search.</p>
        </div>
      )}

      {editingMovie && (
        <div className="modal-backdrop" onClick={() => setEditingMovie(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="modal-title">
                <Pencil size={17} />
                <h3>Edit Movie Metadata</h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setEditingMovie(null)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveEdit} className="modal-body">
              <label className="field">
                <span>Title</span>
                <input
                  value={editForm.title}
                  onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                  required
                />
              </label>
              <div className="field-row">
                <label className="field">
                  <span>Year</span>
                  <input
                    type="number"
                    value={editForm.year}
                    onChange={(e) => setEditForm((f) => ({ ...f, year: e.target.value }))}
                    placeholder="2026"
                  />
                </label>
                <label className="field">
                  <span>Rating</span>
                  <input
                    value={editForm.rating}
                    onChange={(e) => setEditForm((f) => ({ ...f, rating: e.target.value }))}
                    placeholder="PG-13"
                  />
                </label>
                <label className="field">
                  <span>Runtime (min)</span>
                  <input
                    type="number"
                    value={editForm.runtime}
                    onChange={(e) => setEditForm((f) => ({ ...f, runtime: e.target.value }))}
                    placeholder="128"
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-glass"
                  onClick={() => setEditingMovie(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
