import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  Subtitles,
  Gauge,
  Download,
  Share2,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { resolveMediaUrl } from '../lib/api';
import { formatTime, srtToVtt } from '../lib/format';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function CinemaPlayer({ movie, shareKey }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const seekBarRef = useRef(null);
  const playBtnRef = useRef(null);
  const hlsRef = useRef(null);
  const hideTimerRef = useRef(null);
  const osdTimerRef = useRef(null);

  const primarySrc = useMemo(() => {
    if (movie?.directUrl) return resolveMediaUrl(movie.directUrl);
    if (movie?.source?.src) return resolveMediaUrl(movie.source.src);
    return '';
  }, [movie]);

  const fallbackSrc = useMemo(() => {
    if (movie?.directUrl && movie?.source?.src) {
      return resolveMediaUrl(movie.source.src);
    }
    return '';
  }, [movie]);

  const [activeSrc, setActiveSrc] = useState(primarySrc);
  const [usedFallback, setUsedFallback] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showSubMenu, setShowSubMenu] = useState(false);
  const [activeSub, setActiveSub] = useState(-1);
  const [convertedSubs, setConvertedSubs] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverX, setHoverX] = useState(0);
  const [playerError, setPlayerError] = useState('');
  const [copied, setCopied] = useState(false);
  const [osdText, setOsdText] = useState('');

  const showOsd = useCallback((text) => {
    setOsdText(text);
    if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
    osdTimerRef.current = setTimeout(() => setOsdText(''), 1200);
  }, []);

  useEffect(() => {
    setActiveSrc(primarySrc);
    setUsedFallback(false);
    setPlayerError('');
    setCurrentTime(0);
    setDuration(0);
    setPlaying(false);
  }, [primarySrc]);

  useEffect(() => {
    let cancelled = false;
    const blobUrls = [];

    async function prepareSubtitles() {
      const raw = Array.isArray(movie?.subtitles) ? movie.subtitles : [];
      const prepared = await Promise.all(
        raw.map(async (sub, idx) => {
          const url = resolveMediaUrl(sub.src || sub.url || '');
          const label = sub.label || sub.lang || `Subtitle ${idx + 1}`;
          const lang = sub.srclang || sub.lang || 'en';
          if (/\.srt(\?|$)/i.test(url)) {
            try {
              const res = await fetch(url);
              const text = await res.text();
              const vttBlob = new Blob([srtToVtt(text)], { type: 'text/vtt' });
              const blobUrl = URL.createObjectURL(vttBlob);
              blobUrls.push(blobUrl);
              return { label, lang, src: blobUrl };
            } catch {
              return { label, lang, src: url };
            }
          }
          return { label, lang, src: url };
        })
      );
      if (!cancelled) {
        setConvertedSubs(prepared);
        setActiveSub(-1);
      }
    }

    prepareSubtitles();
    return () => {
      cancelled = true;
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [movie]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeSrc) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHls =
      /\.m3u8(\?|$)/i.test(activeSrc) ||
      /mpegurl/i.test(movie?.source?.type || '');

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(activeSrc);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          if (!usedFallback && fallbackSrc && activeSrc !== fallbackSrc) {
            setUsedFallback(true);
            setActiveSrc(fallbackSrc);
          } else {
            setPlayerError('Unable to load HLS stream.');
          }
        }
      });
    } else {
      video.src = activeSrc;
      video.load();
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeSrc, fallbackSrc, usedFallback, movie?.source?.type]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].mode = i === activeSub ? 'showing' : 'disabled';
    }
  }, [activeSub, convertedSubs]);

  const scheduleHide = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setControlsVisible(false);
        setShowSpeedMenu(false);
        setShowSubMenu(false);
      }
    }, 2800);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
      showOsd('Play');
    } else {
      video.pause();
      showOsd('Pause');
    }
    scheduleHide();
  }, [scheduleHide, showOsd]);

  const skip = useCallback(
    (delta) => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta));
      showOsd(delta > 0 ? `+${delta}s` : `${delta}s`);
      scheduleHide();
    },
    [scheduleHide, showOsd]
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
    showOsd(video.muted ? 'Muted' : `Volume ${Math.round((video.volume || 0) * 100)}%`);
    scheduleHide();
  }, [scheduleHide, showOsd]);

  const changeVolume = useCallback(
    (val) => {
      const video = videoRef.current;
      if (!video) return;
      const next = Math.max(0, Math.min(1, Number(val)));
      video.volume = next;
      video.muted = next === 0;
      setVolume(next);
      setMuted(next === 0);
      showOsd(next === 0 ? 'Muted' : `Volume ${Math.round(next * 100)}%`);
      scheduleHide();
    },
    [scheduleHide, showOsd]
  );

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
    scheduleHide();
  }, [scheduleHide]);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
      }
    } catch {}
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard & Fire TV / Android TV remote control handler
  useEffect(() => {
    const getControlButtons = () => {
      if (!controlsRef.current) return [];
      return Array.from(
        controlsRef.current.querySelectorAll('.controls-row button.ctrl-btn')
      ).filter((el) => !el.disabled && el.offsetParent !== null);
    };

    const onKeyDown = (e) => {
      const active = document.activeElement;
      const tag = active?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key;
      const keyLower = key.toLowerCase();
      const inControls = Boolean(controlsRef.current?.contains(active));
      const onSeekBar = active === seekBarRef.current;

      // Dedicated TV / Fire TV remote media keys
      if (key === 'MediaPlayPause') {
        e.preventDefault();
        togglePlay();
        return;
      }
      if (key === 'MediaPlay') {
        e.preventDefault();
        if (videoRef.current?.paused) togglePlay();
        return;
      }
      if (key === 'MediaPause') {
        e.preventDefault();
        if (videoRef.current && !videoRef.current.paused) togglePlay();
        return;
      }
      if (key === 'MediaStop') {
        e.preventDefault();
        if (videoRef.current) {
          videoRef.current.pause();
          videoRef.current.currentTime = 0;
          showOsd('Stopped');
          setControlsVisible(true);
        }
        return;
      }
      if (key === 'MediaFastForward' || key === 'MediaTrackNext') {
        e.preventDefault();
        skip(15);
        return;
      }
      if (key === 'MediaRewind' || key === 'MediaTrackPrevious') {
        e.preventDefault();
        skip(-15);
        return;
      }

      // Standard keyboard shortcuts
      if (e.code === 'Space' || keyLower === 'k') {
        e.preventDefault();
        togglePlay();
        return;
      }
      if (keyLower === 'f') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (keyLower === 'm') {
        e.preventDefault();
        toggleMute();
        return;
      }

      // Back / Escape on Fire TV remote
      if (key === 'Escape' || key === 'Backspace' || key === 'BrowserBack') {
        if (showSpeedMenu || showSubMenu) {
          e.preventDefault();
          setShowSpeedMenu(false);
          setShowSubMenu(false);
          return;
        }
        if (inControls && playing) {
          e.preventDefault();
          active?.blur?.();
          setControlsVisible(false);
          return;
        }
        return;
      }

      // D-pad navigation when inside player controls
      if (inControls) {
        scheduleHide();
        const btns = getControlButtons();
        const idx = btns.indexOf(active);

        if (key === 'ArrowRight') {
          e.preventDefault();
          if (onSeekBar) {
            skip(10);
          } else if (idx >= 0 && idx < btns.length - 1) {
            btns[idx + 1].focus();
          }
          return;
        }
        if (key === 'ArrowLeft') {
          e.preventDefault();
          if (onSeekBar) {
            skip(-10);
          } else if (idx > 0) {
            btns[idx - 1].focus();
          }
          return;
        }
        if (key === 'ArrowUp') {
          e.preventDefault();
          if (!onSeekBar && seekBarRef.current) {
            seekBarRef.current.focus();
          } else {
            active?.blur?.();
          }
          return;
        }
        if (key === 'ArrowDown') {
          e.preventDefault();
          if (onSeekBar && playBtnRef.current) {
            playBtnRef.current.focus();
          } else if (!onSeekBar && playing) {
            active?.blur?.();
            setControlsVisible(false);
          }
          return;
        }
        if (key === 'Enter' || key === 'Select') {
          if (onSeekBar) {
            e.preventDefault();
            togglePlay();
          }
          // For buttons, let native click fire on Enter
          return;
        }
      }

      // D-pad shortcuts when watching (controls not focused)
      if (key === 'ArrowRight') {
        e.preventDefault();
        skip(10);
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        skip(-10);
      } else if (key === 'ArrowUp') {
        e.preventDefault();
        scheduleHide();
        seekBarRef.current?.focus();
      } else if (key === 'ArrowDown') {
        e.preventDefault();
        scheduleHide();
        playBtnRef.current?.focus();
      } else if (key === 'Enter' || key === 'Select') {
        // If focus is not on another page button/link, toggle play/pause
        if (tag !== 'BUTTON' && tag !== 'A') {
          e.preventDefault();
          togglePlay();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    togglePlay,
    toggleFullscreen,
    toggleMute,
    skip,
    scheduleHide,
    showOsd,
    showSpeedMenu,
    showSubMenu,
    playing,
  ]);

  const handleVideoError = () => {
    if (!usedFallback && fallbackSrc && activeSrc !== fallbackSrc) {
      setUsedFallback(true);
      setActiveSrc(fallbackSrc);
      setPlayerError('');
    } else {
      setPlayerError('Could not play this video stream. Try downloading or checking server settings.');
    }
  };

  const handleSeek = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (videoRef.current && duration > 0) {
      videoRef.current.currentTime = ratio * duration;
    }
  };

  const handleSeekHover = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverX(ratio * 100);
    setHoverTime(ratio * (duration || 0));
  };

  const copyShareLink = async () => {
    const key = shareKey || movie?.accessKey;
    const url = key
      ? `${window.location.origin}/watch/${encodeURIComponent(key)}`
      : window.location.href;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;

  return (
    <div className="player-block">
      <div
        ref={containerRef}
        className={`cinema-player ${controlsVisible || !playing ? 'show-controls' : ''}`}
        onMouseMove={scheduleHide}
        onMouseLeave={() => playing && setControlsVisible(false)}
      >
        <video
          ref={videoRef}
          playsInline
          preload="metadata"
          crossOrigin="anonymous"
          onClick={togglePlay}
          onDoubleClick={toggleFullscreen}
          onPlay={() => {
            setPlaying(true);
            scheduleHide();
          }}
          onPause={() => {
            setPlaying(false);
            setControlsVisible(true);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onProgress={(e) => {
            const v = e.currentTarget;
            if (v.buffered.length > 0) {
              setBuffered(v.buffered.end(v.buffered.length - 1));
            }
          }}
          onError={handleVideoError}
        >
          {convertedSubs.map((sub, i) => (
            <track
              key={`${sub.label}-${i}`}
              kind="subtitles"
              src={sub.src}
              srcLang={sub.lang}
              label={sub.label}
            />
          ))}
        </video>

        {playerError && (
          <div className="player-error-overlay">
            <AlertTriangle size={34} />
            <p>{playerError}</p>
          </div>
        )}

        {!playing && !playerError && (
          <button
            type="button"
            className="center-play-btn"
            onClick={togglePlay}
            aria-label="Play video"
          >
            <Play size={34} fill="currentColor" />
          </button>
        )}

        {osdText && <div className="tv-osd">{osdText}</div>}

        <div className="player-controls" ref={controlsRef}>
          <div
            ref={seekBarRef}
            tabIndex={0}
            role="slider"
            aria-label="Seek video"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration || 0)}
            aria-valuenow={Math.round(currentTime || 0)}
            className="seek-bar"
            onClick={handleSeek}
            onMouseMove={handleSeekHover}
            onMouseLeave={() => setHoverTime(null)}
          >
            <div className="seek-track">
              <div className="seek-buffered" style={{ width: `${bufferedPct}%` }} />
              <div className="seek-fill" style={{ width: `${progressPct}%` }} />
            </div>
            {hoverTime !== null && (
              <div className="seek-tooltip" style={{ left: `${hoverX}%` }}>
                {formatTime(hoverTime)}
              </div>
            )}
          </div>

          <div className="controls-row">
            <div className="controls-left">
              <button
                ref={playBtnRef}
                type="button"
                className="ctrl-btn"
                onClick={togglePlay}
                title="Play / Pause (Space / OK)"
              >
                {playing ? <Pause size={19} /> : <Play size={19} />}
              </button>
              <button type="button" className="ctrl-btn" onClick={() => skip(-10)} title="Back 10s (←)">
                <RotateCcw size={18} />
                <span className="skip-num">10</span>
              </button>
              <button type="button" className="ctrl-btn" onClick={() => skip(10)} title="Forward 10s (→)">
                <RotateCw size={18} />
                <span className="skip-num">10</span>
              </button>

              <div className="volume-group">
                <button type="button" className="ctrl-btn" onClick={toggleMute} title="Mute (M)">
                  {muted || volume === 0 ? <VolumeX size={19} /> : <Volume2 size={19} />}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={muted ? 0 : volume}
                  onChange={(e) => changeVolume(e.target.value)}
                  className="volume-slider"
                  aria-label="Volume"
                />
              </div>

              <span className="time-readout">
                {formatTime(currentTime)} <i>/</i> {formatTime(duration)}
              </span>
            </div>

            <div className="controls-right">
              {convertedSubs.length > 0 && (
                <div className="menu-anchor">
                  <button
                    type="button"
                    className={`ctrl-btn ${activeSub >= 0 ? 'active-ctrl' : ''}`}
                    onClick={() => {
                      setShowSubMenu((v) => !v);
                      setShowSpeedMenu(false);
                    }}
                    title="Subtitles"
                  >
                    <Subtitles size={18} />
                  </button>
                  {showSubMenu && (
                    <div className="ctrl-popover">
                      <button
                        type="button"
                        className={activeSub === -1 ? 'selected' : ''}
                        onClick={() => {
                          setActiveSub(-1);
                          setShowSubMenu(false);
                        }}
                      >
                        Off
                      </button>
                      {convertedSubs.map((sub, i) => (
                        <button
                          key={i}
                          type="button"
                          className={activeSub === i ? 'selected' : ''}
                          onClick={() => {
                            setActiveSub(i);
                            setShowSubMenu(false);
                          }}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="menu-anchor">
                <button
                  type="button"
                  className="ctrl-btn speed-btn"
                  onClick={() => {
                    setShowSpeedMenu((v) => !v);
                    setShowSubMenu(false);
                  }}
                  title="Playback speed"
                >
                  <Gauge size={17} />
                  <span>{speed}x</span>
                </button>
                {showSpeedMenu && (
                  <div className="ctrl-popover">
                    {SPEEDS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={speed === s ? 'selected' : ''}
                        onClick={() => {
                          setSpeed(s);
                          if (videoRef.current) videoRef.current.playbackRate = s;
                          setShowSpeedMenu(false);
                        }}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button type="button" className="ctrl-btn" onClick={togglePiP} title="Picture in Picture">
                <PictureInPicture2 size={18} />
              </button>
              <button type="button" className="ctrl-btn" onClick={toggleFullscreen} title="Fullscreen (F)">
                {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="player-actions-bar">
        <div className="stream-badge">
          <span className={`dot ${usedFallback ? 'warn' : 'ok'}`} />
          {usedFallback
            ? 'Streaming via Backend Proxy (Fallback)'
            : movie?.directUrl
              ? 'Direct B2 Stream'
              : 'Backend Signed Stream'}
        </div>

        <div className="action-buttons">
          {(shareKey || movie?.accessKey) && (
            <button type="button" className="btn-glass" onClick={copyShareLink}>
              {copied ? <Check size={15} /> : <Share2 size={15} />}
              {copied ? 'Link Copied' : 'Copy Share Link'}
            </button>
          )}
          {activeSrc && (
            <a
              className="btn-glass"
              href={activeSrc}
              download={movie?.filename || movie?.title || 'movie.mp4'}
              target="_blank"
              rel="noreferrer"
            >
              <Download size={15} />
              Download
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
