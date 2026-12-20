/**
 * Single-instance dual-track background music controller for Pink Dream.
 *
 * Key guarantees:
 * - Boots eagerly via a shared singleton before particle engine initialization.
 * - Immediately attempts unmuted playback of the main track when assets load.
 * - On browsers blocking cold autoplay (notably iPhone 16 Safari), listens on
 *   `window` in capture phase (`pointerdown`, `touchend`, `click`, `keydown`),
 *   calling both `audio.play()` and `AudioContext.resume()` synchronously inside
 *   the very first user gesture with zero timeout or async gap.
 * - Never polls `play()` in a loop, never fires overlapping `play()` calls,
 *   never fights user/system pause (Control Center, AirPods, Lock Screen).
 * - Detects read-only `HTMLMediaElement.volume` (iOS Safari) and performs an
 *   instant zero-overlap handoff so two tracks never play simultaneously.
 * - Preserves the exact music files, playlist order, volume levels, and zero UI.
 */

import {
  type AudioPlaybackState,
  classifyPlayError,
  computeCrossfadeMode,
  nextPlaylistIndex,
  resolveAudioAssetUrl,
  shouldMarkSystemPause,
  shouldResumeOnForeground,
  shouldRetryAfterMediaEvent,
} from './audioPolicy';

export type MusicTrackId = 'main' | 'studio';

interface TrackChannel {
  id: MusicTrackId;
  el: HTMLAudioElement;
  fadeRafId: number;
  hasStarted: boolean;
  inFlightPlay: boolean;
  internalPause: boolean;
  pausedWhileHidden: boolean;
  loadFailed: boolean;
  lastError: string | null;
}

export interface AudioDiagnostics {
  state: AudioPlaybackState;
  activeTrack: MusicTrackId;
  canAdjustVolume: boolean;
  mainSrc: string;
  studioSrc: string;
  studioIndex: number;
  mainPaused: boolean;
  studioPaused: boolean;
  mainError: string | null;
  studioError: string | null;
  sfxContextState: AudioContextState | 'none';
}

const TRACK_VOLUMES = {
  intro: 0.72,
  world: 0.72,
  envelope: 0.68,
  letter: 0.64,
  farewell: 0.66,
  studio: 0.52,
} as const;

const GESTURE_EVENTS: ReadonlyArray<keyof WindowEventMap> = [
  'pointerdown',
  'touchend',
  'click',
  'keydown',
];

function getViteBaseUrl(): string {
  try {
    const meta = import.meta as ImportMeta & { env?: { BASE_URL?: string } };
    return meta.env?.BASE_URL ?? '/';
  } catch {
    return '/';
  }
}

/**
 * Tests whether `HTMLMediaElement.volume` is writable in this browser.
 * On iOS Safari (iPhone/iPad), volume is hardware-controlled and stays at 1.0.
 */
function detectWritableVolume(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probe = document.createElement('audio');
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.05;
  } catch {
    return false;
  }
}

function describeMediaError(err: MediaError | null): string | null {
  if (!err) return null;
  const codeMap: Record<number, string> = {
    1: 'MEDIA_ERR_ABORTED',
    2: 'MEDIA_ERR_NETWORK',
    3: 'MEDIA_ERR_DECODE',
    4: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
  };
  const label = codeMap[err.code] ?? `MEDIA_ERR_${err.code}`;
  return err.message ? `${label}: ${err.message}` : label;
}

let sharedSoundscape: DreamSoundscape | null = null;

export class DreamSoundscape {
  private mainSrc: string;
  private studioPlaylist: string[];
  private studioIndex = 0;
  private channels: Record<MusicTrackId, TrackChannel> | null = null;
  private activeTrack: MusicTrackId = 'main';
  private sceneMood = 'spark';
  private state: AudioPlaybackState = 'idle';
  private canAdjustVolume = true;
  private sfxUnlocked = false;
  private disposed = false;
  private unlockCleanup: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private pageShowHandler: (() => void) | null = null;
  private onlineHandler: (() => void) | null = null;
  private sfxCtx: AudioContext | null = null;
  private loggedErrors = new Set<string>();

  constructor(
    mainSrc = '/assets/aistudio/__u_3e42f55d.mp3',
    studioSrc: string | readonly string[] = [
      '/assets/aistudio/nh_c_c_y_th_ng_4d2a11f3.mp3',
      '/assets/aistudio/snaptik.vn_7463442890061024533_7b6ca148.mp3',
    ],
  ) {
    const baseUrl = getViteBaseUrl();
    this.mainSrc = resolveAudioAssetUrl(mainSrc, baseUrl);
    const list = Array.isArray(studioSrc) ? studioSrc.filter(Boolean) : [studioSrc];
    const resolved = list.map((src) => resolveAudioAssetUrl(src, baseUrl));
    this.studioPlaylist =
      resolved.length > 0
        ? resolved
        : [resolveAudioAssetUrl('/assets/aistudio/nh_c_c_y_th_ng_4d2a11f3.mp3', baseUrl)];
  }

  private setState(next: AudioPlaybackState): void {
    this.state = next;
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.audioState = next;
    }
  }

  private logErrorOnce(key: string, message: string): void {
    if (this.loggedErrors.has(key)) return;
    this.loggedErrors.add(key);
    console.warn(`[PinkDream Audio] ${message}`);
  }

  private getTargetVolume(track: MusicTrackId): number {
    if (track === 'studio') return TRACK_VOLUMES.studio;
    if (this.sceneMood === 'letter') return TRACK_VOLUMES.letter;
    if (this.sceneMood === 'farewell') return TRACK_VOLUMES.farewell;
    if (this.sceneMood === 'envelope' || this.sceneMood === 'opening') {
      return TRACK_VOLUMES.envelope;
    }
    return TRACK_VOLUMES.world;
  }

  private setElementVolume(el: HTMLAudioElement, volume: number): void {
    if (!this.canAdjustVolume) return;
    try {
      el.volume = Math.max(0, Math.min(1, volume));
    } catch {
      // Ignore read-only volume implementations
    }
  }

  private createChannel(
    id: MusicTrackId,
    src: string,
    startVolume: number,
    shouldLoop: boolean,
  ): TrackChannel {
    const el = document.createElement('audio');
    el.src = src;
    el.loop = shouldLoop;
    el.autoplay = id === 'main';
    // Prioritize main track bandwidth on mobile; warm studio once main starts playing.
    el.preload = id === 'main' ? 'auto' : 'none';
    el.muted = false;
    this.setElementVolume(el, startVolume);
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-music-track', id);
    el.className = 'hidden';

    const ch: TrackChannel = {
      id,
      el,
      fadeRafId: 0,
      hasStarted: false,
      inFlightPlay: false,
      internalPause: false,
      pausedWhileHidden: false,
      loadFailed: false,
      lastError: null,
    };

    // Attempt once when media becomes ready only if not blocked or paused by system
    const onReady = () => {
      if (this.disposed || this.activeTrack !== id) return;
      if (shouldRetryAfterMediaEvent(this.state, el.readyState, !el.paused && ch.hasStarted)) {
        this.startChannelPlay(ch, this.getTargetVolume(id), false);
      }
    };
    el.addEventListener('loadeddata', onReady);
    el.addEventListener('canplay', onReady);

    // Track true active playback — never claim playing before browser confirms it
    el.addEventListener('playing', () => {
      if (this.disposed || this.activeTrack !== id) return;
      ch.hasStarted = true;
      ch.loadFailed = false;
      ch.lastError = null;
      ch.pausedWhileHidden = false;
      this.setState('playing');
      this.removeUnlockListeners();

      // Quietly warm the studio track only after main track is already streaming smoothly
      if (id === 'main' && this.channels?.studio && this.channels.studio.el.preload === 'none') {
        this.channels.studio.el.preload = 'metadata';
      }
    });

    // Respect explicit user/system pauses (Control Center, AirPods, Lock Screen, browser UI)
    el.addEventListener('pause', () => {
      if (this.disposed) return;
      if (ch.internalPause) {
        ch.internalPause = false;
        return;
      }
      if (this.activeTrack !== id) return;
      if (document.hidden) {
        ch.pausedWhileHidden = ch.hasStarted;
        return;
      }
      if (
        shouldMarkSystemPause({
          disposed: this.disposed,
          hidden: document.hidden,
          internalPause: ch.internalPause,
          isActiveTrack: this.activeTrack === id,
          hasStartedPlaying: ch.hasStarted,
        })
      ) {
        this.setState('paused_by_system');
      }
    });

    el.addEventListener('error', () => {
      const reason = describeMediaError(el.error) ?? 'UNKNOWN_MEDIA_ERROR';
      ch.loadFailed = true;
      ch.lastError = reason;
      ch.inFlightPlay = false;
      if (this.activeTrack === id) {
        this.setState('error');
      }
      this.logErrorOnce(
        `${id}:${el.getAttribute('src') ?? src}:${reason}`,
        `Failed to load "${id}" track (${el.getAttribute('src') ?? src}) — ${reason}`,
      );
    });

    el.addEventListener('stalled', () => {
      if (this.activeTrack === id && el.paused && this.state === 'playing') {
        this.setState('loading');
      }
    });

    // Seamless looping playlist for Tree Studio (new song -> old song -> repeat)
    if (id === 'studio' && !shouldLoop) {
      el.addEventListener('ended', () => {
        if (this.disposed || this.activeTrack !== 'studio' || this.studioPlaylist.length === 0) {
          return;
        }
        this.studioIndex = nextPlaylistIndex(this.studioIndex, this.studioPlaylist.length);
        const nextSrc = this.studioPlaylist[this.studioIndex];
        ch.el.src = nextSrc;
        ch.el.load();
        ch.hasStarted = false;
        ch.loadFailed = false;
        this.startChannelPlay(ch, this.getTargetVolume('studio'), false);
      });
    }

    document.body.appendChild(el);
    return ch;
  }

  public init(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (this.channels) return;
    this.disposed = false;
    this.canAdjustVolume = detectWritableVolume();
    this.studioIndex = 0;

    const studioShouldLoop = this.studioPlaylist.length <= 1;
    this.setState('loading');

    this.channels = {
      main: this.createChannel('main', this.mainSrc, TRACK_VOLUMES.world, true),
      studio: this.createChannel('studio', this.studioPlaylist[0], 0, studioShouldLoop),
    };

    // Resume gracefully ONLY when returning from background/lock screen where WE were playing
    const tryForegroundResume = () => {
      if (!this.channels || this.disposed) return;
      const ch = this.channels[this.activeTrack];
      if (
        shouldResumeOnForeground({
          disposed: this.disposed,
          hidden: document.hidden,
          pausedWhileHidden: ch.pausedWhileHidden,
          state: this.state,
          elPaused: ch.el.paused,
        })
      ) {
        ch.pausedWhileHidden = false;
        this.startChannelPlay(ch, this.getTargetVolume(this.activeTrack), false);
      }
    };

    this.visibilityHandler = () => {
      if (document.hidden) {
        const ch = this.channels?.[this.activeTrack];
        if (ch && !ch.el.paused && ch.hasStarted) {
          ch.pausedWhileHidden = true;
        }
        return;
      }
      tryForegroundResume();
    };

    this.pageShowHandler = () => {
      tryForegroundResume();
    };

    // Recover once when network connectivity returns after a failed audio fetch
    this.onlineHandler = () => {
      if (!this.channels || this.disposed) return;
      const ch = this.channels[this.activeTrack];
      if (ch.loadFailed && this.state !== 'paused_by_system') {
        ch.loadFailed = false;
        ch.lastError = null;
        this.setState('loading');
        ch.el.load();
        this.startChannelPlay(ch, this.getTargetVolume(this.activeTrack), false);
      }
    };

    document.addEventListener('visibilitychange', this.visibilityHandler);
    window.addEventListener('pageshow', this.pageShowHandler);
    window.addEventListener('online', this.onlineHandler);

    // 1. Register capture-phase first-gesture listeners BEFORE/WITH initial play()
    //    so Safari/iOS never misses the earliest tap or click.
    this.attachUnlockListeners();

    // 2. Immediately attempt unmuted autoplay — zero timeout, zero animation wait.
    this.startChannelPlay(this.channels.main, this.getTargetVolume('main'), false);
  }

  private pauseChannelInternal(ch: TrackChannel): void {
    this.cancelChannelFade(ch);
    ch.pausedWhileHidden = false;
    if (!ch.el.paused) {
      ch.internalPause = true;
      ch.el.pause();
    }
  }

  /**
   * Calls `el.play()` strictly synchronously without awaiting anything beforehand
   * (critical for iOS Safari user activation), guarded against concurrent calls.
   */
  private startChannelPlay(ch: TrackChannel, goalVol: number, withFadeIn: boolean): void {
    if (this.disposed) return;
    if (!ch.el.paused && ch.hasStarted) {
      if (withFadeIn && this.canAdjustVolume) {
        this.fadeChannel(ch, goalVol, 700);
      } else {
        this.setElementVolume(ch.el, goalVol);
      }
      return;
    }
    if (ch.inFlightPlay) return;

    this.cancelChannelFade(ch);
    ch.el.muted = false;
    ch.internalPause = false;

    if (withFadeIn && this.canAdjustVolume) {
      this.setElementVolume(ch.el, 0);
    } else {
      this.setElementVolume(ch.el, goalVol);
    }

    let playPromise: Promise<void> | undefined;
    try {
      playPromise = ch.el.play();
    } catch (err) {
      this.handlePlayRejection(ch, err);
      return;
    }

    if (playPromise === undefined) {
      ch.hasStarted = true;
      this.setState('playing');
      this.removeUnlockListeners();
      if (withFadeIn && this.canAdjustVolume) {
        this.fadeChannel(ch, goalVol, 780);
      }
      return;
    }

    ch.inFlightPlay = true;
    playPromise
      .then(() => {
        ch.inFlightPlay = false;
        if (this.disposed || this.activeTrack !== ch.id) {
          this.pauseChannelInternal(ch);
          return;
        }
        ch.hasStarted = true;
        ch.loadFailed = false;
        ch.lastError = null;
        this.setState('playing');
        this.removeUnlockListeners();
        if (withFadeIn && this.canAdjustVolume) {
          this.fadeChannel(ch, goalVol, 780);
        }
      })
      .catch((err) => {
        ch.inFlightPlay = false;
        this.handlePlayRejection(ch, err);
      });
  }

  private handlePlayRejection(ch: TrackChannel, err: unknown): void {
    if (this.disposed || this.activeTrack !== ch.id) return;
    const kind = classifyPlayError(err);

    if (kind === 'blocked') {
      // Browser policy requires a user gesture (typical on iPhone Safari / cold Chrome).
      // Keep capture-phase listeners ready and stop any automatic retry.
      this.setState('blocked');
      this.attachUnlockListeners();
      return;
    }

    if (kind === 'not_supported') {
      ch.loadFailed = true;
      ch.lastError = err instanceof Error ? err.message : 'NotSupportedError';
      this.setState('error');
      this.logErrorOnce(
        `${ch.id}:not_supported:${ch.el.getAttribute('src') ?? ''}`,
        `Browser cannot play "${ch.id}" source (${ch.el.getAttribute('src') ?? ''}) — ${ch.lastError}`,
      );
      return;
    }

    // AbortError happens innocently when switching tracks or pausing during load.
    if (kind !== 'aborted' && this.state === 'loading') {
      this.setState('blocked');
    }
  }

  private attachUnlockListeners(): void {
    if (this.unlockCleanup || typeof window === 'undefined') return;

    const onGesture = () => {
      if (this.disposed || !this.channels) return;

      // 1. Unlock and resume Web Audio SFX context synchronously in the same gesture
      this.unlockAndResumeSfxContext();

      // 2. If the user deliberately paused from Lock Screen / Control Center, do not override
      if (this.state === 'paused_by_system') {
        this.removeUnlockListeners();
        return;
      }

      const active = this.channels[this.activeTrack];
      if (!active.el.paused && active.hasStarted) {
        this.removeUnlockListeners();
        return;
      }

      // 3. Call audio.play() synchronously directly inside the gesture event handler
      //    (no await, no setTimeout, no fetch before play).
      if (active.loadFailed && active.el.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
        active.loadFailed = false;
        active.el.load();
      }
      this.startChannelPlay(active, this.getTargetVolume(this.activeTrack), false);
    };

    GESTURE_EVENTS.forEach((evt) => {
      window.addEventListener(evt, onGesture, { passive: true, capture: true });
    });

    this.unlockCleanup = () => {
      GESTURE_EVENTS.forEach((evt) => {
        window.removeEventListener(evt, onGesture, { capture: true });
      });
    };
  }

  private removeUnlockListeners(): void {
    if (this.unlockCleanup) {
      this.unlockCleanup();
      this.unlockCleanup = null;
    }
  }

  private cancelChannelFade(ch: TrackChannel): void {
    if (ch.fadeRafId) {
      window.cancelAnimationFrame(ch.fadeRafId);
      ch.fadeRafId = 0;
    }
  }

  private fadeChannel(
    ch: TrackChannel,
    goal: number,
    durationMs: number,
    onDone?: () => void,
  ): void {
    this.cancelChannelFade(ch);
    if (!this.canAdjustVolume) {
      onDone?.();
      return;
    }

    const startVol = ch.el.volume;
    const startTs = performance.now();
    const clampedGoal = Math.max(0, Math.min(1, goal));

    const step = (now: number) => {
      if (!this.channels || this.disposed) return;
      const t = Math.min(1, (now - startTs) / Math.max(80, durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      this.setElementVolume(ch.el, startVol + (clampedGoal - startVol) * eased);
      if (t < 1) {
        ch.fadeRafId = window.requestAnimationFrame(step);
      } else {
        ch.fadeRafId = 0;
        onDone?.();
      }
    };

    ch.fadeRafId = window.requestAnimationFrame(step);
  }

  /**
   * Switches seamlessly between Track 1 (`main`) and Tree Studio playlist (`studio`).
   * On desktop/Android where `el.volume` works, crossfades gently.
   * On iOS Safari where `el.volume` is read-only, hands off instantly so two tracks
   * never overlap at full volume.
   */
  public setActiveTrack(nextTrack: MusicTrackId): void {
    if (this.disposed) return;
    if (this.activeTrack === nextTrack) {
      const current = this.channels?.[nextTrack];
      if (current && !current.el.paused && current.hasStarted) return;
    }

    const prevTrack = this.activeTrack;
    this.activeTrack = nextTrack;
    if (!this.channels) return;

    const incoming = this.channels[nextTrack];
    const outgoing = this.channels[prevTrack];

    if (nextTrack === 'studio') {
      // Always start Tree Studio from the first song in the playlist (new -> old -> loop)
      this.studioIndex = 0;
      const firstSrc = this.studioPlaylist[0];
      if (firstSrc && incoming.el.getAttribute('src') !== firstSrc) {
        incoming.el.src = firstSrc;
        incoming.el.load();
      }
      incoming.el.preload = 'auto';
      if (incoming.el.readyState >= 1) {
        try {
          incoming.el.currentTime = 0;
        } catch {
          // Ignore seek error if stream is not seekable yet
        }
      }
    }

    const mode = computeCrossfadeMode(this.canAdjustVolume);
    if (prevTrack !== nextTrack) {
      if (mode === 'instant') {
        // Zero-overlap handoff for iPhone/iPad Safari
        this.pauseChannelInternal(outgoing);
      } else {
        this.fadeChannel(outgoing, 0, 720, () => {
          if (this.activeTrack !== prevTrack) {
            this.pauseChannelInternal(outgoing);
          }
        });
      }
    }

    // Call play() synchronously inside the invoking click handler when entering/exiting Studio
    incoming.loadFailed = false;
    this.startChannelPlay(incoming, this.getTargetVolume(nextTrack), mode === 'fade');
  }

  public setSceneMood(stage: string): void {
    this.sceneMood = stage;
    if (!this.channels || this.disposed) return;
    if (this.activeTrack === 'main' && this.canAdjustVolume) {
      const mainCh = this.channels.main;
      if (mainCh.hasStarted && !mainCh.el.paused) {
        this.fadeChannel(mainCh, this.getTargetVolume('main'), 700);
      }
    }
  }

  private unlockAndResumeSfxContext(): void {
    this.sfxUnlocked = true;
    if (typeof window === 'undefined') return;
    try {
      if (!this.sfxCtx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtor) {
          this.sfxCtx = new AudioCtor();
        }
      }
      if (this.sfxCtx && this.sfxCtx.state === 'suspended') {
        // Synchronous resume call directly inside the user gesture handler (iOS Safari requirement)
        void this.sfxCtx.resume();
      }
    } catch {
      this.sfxCtx = null;
    }
  }

  /** Delicate sparkle chime on ornament placement / envelope opening / gift unlock. */
  public playSparkleChime(freq = 1046.5): void {
    if (!this.sfxUnlocked || !this.sfxCtx || this.sfxCtx.state !== 'running') return;
    try {
      const now = this.sfxCtx.currentTime;
      const osc = this.sfxCtx.createOscillator();
      const gain = this.sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.024, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      osc.connect(gain);
      gain.connect(this.sfxCtx.destination);
      osc.start(now);
      osc.stop(now + 0.9);
    } catch {
      // Non-fatal SFX guard
    }
  }

  public playEnvelopeOpenChord(): void {
    if (!this.sfxUnlocked) return;
    const notes = [622.25, 783.99, 932.33, 1244.51];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playSparkleChime(f), idx * 95);
    });
  }

  public getDiagnostics(): AudioDiagnostics {
    return {
      state: this.state,
      activeTrack: this.activeTrack,
      canAdjustVolume: this.canAdjustVolume,
      mainSrc: this.mainSrc,
      studioSrc: this.studioPlaylist[this.studioIndex] ?? '',
      studioIndex: this.studioIndex,
      mainPaused: this.channels?.main.el.paused ?? true,
      studioPaused: this.channels?.studio.el.paused ?? true,
      mainError: this.channels?.main.lastError ?? null,
      studioError: this.channels?.studio.lastError ?? null,
      sfxContextState: this.sfxCtx ? this.sfxCtx.state : 'none',
    };
  }

  /**
   * Synchronously unlocks the Web Audio SFX context and starts the active music track
   * directly inside a user tap/click handler (ideal for the Welcome Sound Gate on iOS Safari).
   */
  public unlockAndStartFromGesture(): void {
    if (this.disposed) return;
    this.unlockAndResumeSfxContext();
    if (!this.channels) {
      this.init();
      return;
    }
    if (this.state === 'paused_by_system') {
      this.setState('loading');
    }
    const active = this.channels[this.activeTrack];
    if (!active.el.paused && active.hasStarted) {
      this.removeUnlockListeners();
      return;
    }
    if (active.loadFailed && active.el.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
      active.loadFailed = false;
      active.el.load();
    }
    this.startChannelPlay(active, this.getTargetVolume(this.activeTrack), false);
  }

  public dispose(): void {
    this.disposed = true;
    this.removeUnlockListeners();
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.pageShowHandler) {
      window.removeEventListener('pageshow', this.pageShowHandler);
      this.pageShowHandler = null;
    }
    if (this.onlineHandler) {
      window.removeEventListener('online', this.onlineHandler);
      this.onlineHandler = null;
    }
    if (this.channels) {
      (Object.values(this.channels) as TrackChannel[]).forEach((ch) => {
        this.cancelChannelFade(ch);
        ch.internalPause = true;
        ch.el.pause();
        ch.el.removeAttribute('src');
        ch.el.load();
        ch.el.remove();
      });
      this.channels = null;
    }
    if (this.sfxCtx) {
      void this.sfxCtx.close();
      this.sfxCtx = null;
    }
    if (sharedSoundscape === this) {
      sharedSoundscape = null;
    }
  }
}

/**
 * Returns the single shared DreamSoundscape instance for the entire app lifetime.
 * Ensures audio starts immediately on entry and never creates duplicate audio elements
 * across re-renders, scene changes, letter open/close, Tree Studio, or replay.
 */
export function getSharedDreamSoundscape(
  mainSrc: string,
  studioSrc: string | readonly string[],
): DreamSoundscape {
  if (!sharedSoundscape) {
    sharedSoundscape = new DreamSoundscape(mainSrc, studioSrc);
  }
  return sharedSoundscape;
}
