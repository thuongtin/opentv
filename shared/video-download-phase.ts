const VIDEO_DOWNLOAD_RE = /opendesign\s+video\s+download/i;

type VideoErrorRecord = {
  phase?: unknown;
  message?: unknown;
  body?: unknown;
};

function isVideoDownloadRecord(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const record = value as VideoErrorRecord;
  if (record.phase === 'download') return true;
  if (typeof record.message === 'string' && VIDEO_DOWNLOAD_RE.test(record.message)) return true;
  return isVideoDownloadRecord(record.body);
}

export function isOpenDesignVideoDownloadError(value: unknown): boolean {
  if (typeof value === 'string') return VIDEO_DOWNLOAD_RE.test(value);
  return isVideoDownloadRecord(value);
}
