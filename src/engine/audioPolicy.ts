/**
 * Pure audio policy helpers for Pink Dream's background music engine.
 * Kept DOM-free so every decision rule is deterministic and unit-testable.
 */

export type AudioPlaybackState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'blocked'
  | 'paused_by_system'
  | 'error';

export type PlayErrorKind = 'blocked' | 'aborted' | 'not_supported' | 'unknown';

export type CrossfadeMode = 'fade' | 'instant';

/**
 * Resolves a static asset path against Vite's BASE_URL without altering standard
 * root-relative paths when BASE_URL is "/". Leaves full URLs untouched.
 */
export function resolveAudioAssetUrl(src: string, baseUrl = '/'): string {
  const trimmed = src.trim();
  if (!trimmed) return trimmed;
  if (/^(https?:)?\/\//i.test(trimmed) || /^(blob:|data:)/i.test(trimmed)) {
    return trimmed;
  }

  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  if (normalizedBase === '/') {
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }

  const relative = trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
  return `${normalizedBase}${relative}`;
}

/**
 * Classifies HTMLMediaElement.play() rejection errors accurately across
 * Desktop Chrome, Safari, iOS Safari, and Android Chrome.
 */
export function classifyPlayError(err: unknown): PlayErrorKind {
  if (!err || typeof err !== 'object') {
    return 'unknown';
  }
  const name = (err as { name?: unknown }).name;
  if (name === 'NotAllowedError') return 'blocked';
  if (name === 'AbortError') return 'aborted';
  if (name === 'NotSupportedError') return 'not_supported';
  return 'unknown';
}

/**
 * Decides whether a media readiness event (`canplay` / `loadeddata`) should
 * make a single playback attempt. Never retries if autoplay is blocked or if
 * the user/system explicitly paused playback.
 */
export function shouldRetryAfterMediaEvent(
  state: AudioPlaybackState,
  readyState: number,
  isPlaying: boolean,
): boolean {
  if (isPlaying) return false;
  if (readyState < 2) return false;
  return state === 'idle' || state === 'loading';
}

/**
 * Distinguishes internal transitions / backgrounding from intentional
 * user or system pause (Lock Screen, Control Center, AirPods, browser button).
 */
export function shouldMarkSystemPause(ctx: {
  disposed: boolean;
  hidden: boolean;
  internalPause: boolean;
  isActiveTrack: boolean;
  hasStartedPlaying: boolean;
}): boolean {
  if (ctx.disposed) return false;
  if (!ctx.isActiveTrack) return false;
  if (ctx.internalPause) return false;
  if (ctx.hidden) return false;
  return ctx.hasStartedPlaying;
}

/**
 * Determines whether returning to the foreground should resume playback.
 * Never resumes over an explicit user/system pause.
 */
export function shouldResumeOnForeground(ctx: {
  disposed: boolean;
  hidden: boolean;
  pausedWhileHidden: boolean;
  state: AudioPlaybackState;
  elPaused: boolean;
}): boolean {
  if (ctx.disposed || ctx.hidden) return false;
  if (!ctx.elPaused) return false;
  if (ctx.state === 'paused_by_system' || ctx.state === 'blocked' || ctx.state === 'error') {
    return false;
  }
  return ctx.pausedWhileHidden;
}

/**
 * On iOS Safari (iPhone / iPad), HTMLMediaElement.volume is read-only (always 1.0).
 * Attempting a software volume crossfade there plays BOTH tracks loudly at once.
 * Switching to an instant handoff guarantees zero overlapping songs on iPhone.
 */
export function computeCrossfadeMode(canAdjustVolume: boolean): CrossfadeMode {
  return canAdjustVolume ? 'fade' : 'instant';
}

/**
 * Advances cleanly through a looping playlist.
 */
export function nextPlaylistIndex(currentIndex: number, length: number): number {
  if (length <= 0) return 0;
  return ((currentIndex + 1) % length + length) % length;
}
