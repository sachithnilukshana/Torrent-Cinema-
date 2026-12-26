export function formatBytes(bytes) {
  const val = Number(bytes || 0);
  if (!val) return '—';
  if (val >= 1024 ** 3) return `${(val / 1024 ** 3).toFixed(2)} GB`;
  if (val >= 1024 ** 2) return `${(val / 1024 ** 2).toFixed(1)} MB`;
  if (val >= 1024) return `${(val / 1024).toFixed(0)} KB`;
  return `${val} B`;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function srtToVtt(srtText) {
  const normalized = String(srtText || '')
    .replace(/\r+/g, '')
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return `WEBVTT\n\n${normalized}`;
}

