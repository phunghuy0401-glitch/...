/**
 * Single-instance dual-track background music controller.
 *
 * - `main` track starts IMMEDIATELY on entry at full balanced volume (zero fade-in delay,
 *   no pause button, no mute button, no waiting screen) and loops continuously across
 *   intro -> world -> envelope -> letter -> farewell -> replay.
 * - `studio` track seamlessly takes over the instant the viewer opens "Trang trí cây thông",
 *   and loops continuously until returning to the letter.
 * - Aggressively retries autoplay across mount, media ready events, focus, short bounded
 *   polling, and any user micro-interaction so browsers that block cold unmuted autoplay
 *   start playback the absolute earliest millisecond permitted.
 */

export type MusicTrackId = 'main' | 'studio';

interface TrackChannel {
  id: MusicTrackId;
  el: HTMLAudioElement;
  fadeRafId: number;
  isPlaying: boolean;
}

const TRACK_VOLUMES = {
  intro: 0.72,
  world: 0.72,
  envelope: 0.68,
  letter: 0.64,
  farewell: 0.66,
  studio: 0.52,
} as const;

export class DreamSoundscape {
  private mainSrc: string;
  private studioPlaylist: string[];
  private studioIndex = 0;
  private channels: Record<MusicTrackId, TrackChannel> | null = null;
  private activeTrack: MusicTrackId = 'main';
  private sceneMood = 'spark';
  private unlocked = false;
  private disposed = false;
  private unlockCleanup: (() => void) | null = null;
  private retryTimer: number | null = null;
  private visibilityHandler: (() => void) | null = null;
  private focusHandler: (() => void) | null = null;
  private sfxCtx: AudioContext | null = null;

  constructor(
    mainSrc = '/assets/aistudio/__u_3e42f55d.mp3',
    studioSrc: string | readonly string[] = [
      '/assets/aistudio/nh_c_c_y_th_ng_4d2a11f3.mp3',
      '/assets/aistudio/snaptik.vn_7463442890061024533_7b6ca148.mp3',
    ],
  ) {
    this.mainSrc = mainSrc;
    const list = Array.isArray(studioSrc) ? studioSrc.filter(Boolean) : [studioSrc];
    this.studioPlaylist =
      list.length > 0 ? list : ['/assets/aistudio/nh_c_c_y_th_ng_4d2a11f3.mp3'];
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
    el.preload = 'auto';
    el.muted = false;
    el.volume = startVolume;
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-music-track', id);
    el.className = 'hidden';

    // Immediately re-attempt playback as soon as metadata/frames are ready
    const onReady = () => {
      if (this.disposed || this.activeTrack !== id) return;
      if (el.paused) {
        void this.playImmediate(this.channels?.[id] ?? null, this.getTargetVolume(id));
      }
    };
    el.addEventListener('canplay', onReady);
    el.addEventListener('loadeddata', onReady);

    // If the active track is ever paused externally (not via tab hide or track switch), resume it
    el.addEventListener('pause', () => {
      if (this.disposed || document.hidden || this.activeTrack !== id) return;
      const ch = this.channels?.[id];
      if (ch && ch.isPlaying) {
        window.setTimeout(() => {
          if (!this.disposed && !document.hidden && this.activeTrack === id && el.paused) {
            void this.playImmediate(ch, this.getTargetVolume(id));
          }
        }, 120);
      }
    });

    // When a studio playlist track ends, advance seamlessly to the next song and loop the playlist
    if (id === 'studio' && !shouldLoop) {
      el.addEventListener('ended', () => {
        if (this.disposed || this.activeTrack !== 'studio' || this.studioPlaylist.length === 0) {
          return;
        }
        this.studioIndex = (this.studioIndex + 1) % this.studioPlaylist.length;
        const nextSrc = this.studioPlaylist[this.studioIndex];
        const ch = this.channels?.studio;
        if (!ch) return;
        ch.el.src = nextSrc;
        ch.el.currentTime = 0;
        ch.el.load();
        void this.playImmediate(ch, this.getTargetVolume('studio'));
      });
    }

    document.body.appendChild(el);

    return {
      id,
      el,
      fadeRafId: 0,
      isPlaying: false,
    };
  }

  public init(): void {
    if (typeof window === 'undefined') return;
    if (this.channels) return;
    this.disposed = false;

    // Start Track 1 immediately at full balanced volume (zero silent ramp delay)
    const studioShouldLoop = this.studioPlaylist.length <= 1;
    this.studioIndex = 0;
    this.channels = {
      main: this.createChannel('main', this.mainSrc, TRACK_VOLUMES.world, true),
      studio: this.createChannel(
        'studio',
        this.studioPlaylist[0],
        0,
        studioShouldLoop,
      ),
    };

    // Resume active track seamlessly whenever returning to the tab or window
    this.visibilityHandler = () => {
      if (!this.channels || document.hidden) return;
      const current = this.channels[this.activeTrack];
      if (current.el.paused) {
        void this.playImmediate(current, this.getTargetVolume(this.activeTrack));
      }
    };
    this.focusHandler = () => {
      if (!this.channels || document.hidden) return;
      const current = this.channels[this.activeTrack];
      if (current.el.paused) {
        void this.playImmediate(current, this.getTargetVolume(this.activeTrack));
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    window.addEventListener('focus', this.focusHandler);
    window.addEventListener('pageshow', this.focusHandler);

    // 1. Fire immediate autoplay right away with zero delay
    void this.tryStartActiveTrack();

    // 2. Short bounded retry loop in case media stream or browser policy yields after mount
    let attempts = 0;
    this.retryTimer = window.setInterval(() => {
      attempts += 1;
      if (this.disposed || !this.channels) {
        this.clearRetryTimer();
        return;
      }
      const current = this.channels[this.activeTrack];
      if (!current.el.paused && current.isPlaying) {
        this.clearRetryTimer();
        return;
      }
      if (!document.hidden) {
        void this.tryStartActiveTrack();
      }
      if (attempts >= 20) {
        this.clearRetryTimer();
      }
    }, 500);

    // 3. Fallback unlock on the very first micro-interaction of any kind
    this.attachFirstInteractionUnlock();
  }

  private clearRetryTimer(): void {
    if (this.retryTimer !== null) {
      window.clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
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

  private attachFirstInteractionUnlock(): void {
    if (this.unlockCleanup) return;

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'click',
      'touchstart',
      'touchend',
      'keydown',
      'pointermove',
      'wheel',
      'scroll',
    ];

    const onGesture = () => {
      this.unlocked = true;
      this.ensureSfxContext();

      void this.tryStartActiveTrack().then((ok) => {
        if (ok && this.unlockCleanup) {
          this.unlockCleanup();
          this.unlockCleanup = null;
          this.clearRetryTimer();
        }
      });
    };

    events.forEach((evt) => {
      window.addEventListener(evt, onGesture, { passive: true, capture: true });
    });

    this.unlockCleanup = () => {
      events.forEach((evt) => {
        window.removeEventListener(evt, onGesture, { capture: true });
      });
    };
  }

  private async tryStartActiveTrack(): Promise<boolean> {
    if (!this.channels || this.disposed) return false;
    const ch = this.channels[this.activeTrack];
    if (!ch.el.paused && ch.isPlaying) {
      return true;
    }
    return this.playImmediate(ch, this.getTargetVolume(this.activeTrack));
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
    const startVol = ch.el.volume;
    const startTs = performance.now();
    const clampedGoal = Math.max(0, Math.min(1, goal));

    const step = (now: number) => {
      if (!this.channels || this.disposed) return;
      const t = Math.min(1, (now - startTs) / Math.max(80, durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      ch.el.volume = Math.max(0, Math.min(1, startVol + (clampedGoal - startVol) * eased));
      if (t < 1) {
        ch.fadeRafId = window.requestAnimationFrame(step);
      } else {
        ch.fadeRafId = 0;
        onDone?.();
      }
    };

    ch.fadeRafId = window.requestAnimationFrame(step);
  }

  private async playImmediate(ch: TrackChannel | null, goalVol: number): Promise<boolean> {
    if (!ch || this.disposed) return false;
    try {
      this.cancelChannelFade(ch);
      ch.el.muted = false;
      ch.el.volume = Math.max(0, Math.min(1, goalVol));
      const p = ch.el.play();
      if (p !== undefined) {
        await p;
      }
      if (this.activeTrack !== ch.id || this.disposed) {
        ch.el.pause();
        ch.isPlaying = false;
        return false;
      }
      ch.isPlaying = true;
      return true;
    } catch {
      return false;
    }
  }

  private async playAndFadeIn(
    ch: TrackChannel,
    goalVol: number,
    fadeMs: number,
  ): Promise<boolean> {
    try {
      ch.el.muted = false;
      const p = ch.el.play();
      if (p !== undefined) {
        await p;
      }
      if (this.activeTrack !== ch.id || this.disposed) {
        ch.el.pause();
        ch.isPlaying = false;
        return false;
      }
      ch.isPlaying = true;
      this.fadeChannel(ch, goalVol, fadeMs);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Smoothly crossfades between Track 1 (`main`) and Tree Studio Track 2 (`studio`).
   */
  public setActiveTrack(nextTrack: MusicTrackId): void {
    if (this.activeTrack === nextTrack && this.channels?.[nextTrack].isPlaying) {
      return;
    }
    const prevTrack = this.activeTrack;
    this.activeTrack = nextTrack;
    if (!this.channels) return;

    const incoming = this.channels[nextTrack];
    const outgoing = this.channels[prevTrack];

    if (nextTrack === 'studio') {
      // Always start Tree Studio from the first song in the playlist (new song -> then old song -> repeat)
      this.studioIndex = 0;
      const firstSrc = this.studioPlaylist[0];
      if (firstSrc && incoming.el.getAttribute('src') !== firstSrc) {
        incoming.el.src = firstSrc;
        incoming.el.load();
      }
      try {
        incoming.el.currentTime = 0;
      } catch {
        // Ignore seek error before metadata loads
      }
    }

    if (prevTrack !== nextTrack) {
      this.fadeChannel(outgoing, 0, 720, () => {
        if (this.activeTrack !== prevTrack && !outgoing.el.paused) {
          outgoing.el.pause();
          outgoing.isPlaying = false;
        }
      });
    }

    void this.playAndFadeIn(incoming, this.getTargetVolume(nextTrack), 780);
  }

  public setSceneMood(stage: string): void {
    this.sceneMood = stage;
    if (!this.channels) return;
    if (this.activeTrack === 'main') {
      const mainCh = this.channels.main;
      if (mainCh.isPlaying && !mainCh.el.paused) {
        this.fadeChannel(mainCh, this.getTargetVolume('main'), 700);
      }
    }
  }

  private ensureSfxContext(): void {
    if (this.sfxCtx || typeof window === 'undefined') return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtor) {
        this.sfxCtx = new AudioCtor();
      }
    } catch {
      this.sfxCtx = null;
    }
  }

  /** Delicate sparkle chime on ornament placement / envelope opening / gift unlock. */
  public playSparkleChime(freq = 1046.5): void {
    if (!this.unlocked || !this.sfxCtx || this.sfxCtx.state === 'suspended') return;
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
    if (!this.unlocked) return;
    const notes = [622.25, 783.99, 932.33, 1244.51];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playSparkleChime(f), idx * 95);
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.clearRetryTimer();
    if (this.unlockCleanup) {
      this.unlockCleanup();
      this.unlockCleanup = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.focusHandler) {
      window.removeEventListener('focus', this.focusHandler);
      window.removeEventListener('pageshow', this.focusHandler);
      this.focusHandler = null;
    }
    if (this.channels) {
      (Object.values(this.channels) as TrackChannel[]).forEach((ch) => {
        this.cancelChannelFade(ch);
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
  }
}
