/**
 * Single-instance romantic Christmas background music controller.
 *
 * Plays a real full-length instrumental audio file (`musicSrc`, e.g. `/audio/romantic-christmas.mp3`)
 * continuously across the entire experience (spark -> world -> envelope -> letter -> tree studio -> replay).
 *
 * - Attempts unmuted autoplay immediately on mount.
 * - If the browser blocks autoplay, gracefully starts playback on the very first user interaction
 *   (tap, click, or keypress) without showing any popup or requiring a dedicated audio button.
 * - Never stacks duplicate instances on replay or scene transitions.
 * - Gently adapts volume per scene and pauses cleanly when the tab is hidden.
 *
 * Also handles optional subtle UI chime sounds (placement sparkle / envelope opening) only after
 * user interaction unlocks Web Audio — never generating fake looping background music.
 */

export class DreamSoundscape {
  private audioEl: HTMLAudioElement | null = null;
  private musicSrc: string;
  private hasRealTrack = false;
  private unlocked = false;
  private started = false;
  private targetVolume = 0.34;
  private fadeRafId = 0;
  private unlockCleanup: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;

  // Lightweight SFX context exclusively for tiny UI sparkle chimes (NOT background music)
  private sfxCtx: AudioContext | null = null;

  constructor(musicSrc = '/audio/romantic-christmas.mp3') {
    this.musicSrc = musicSrc;
  }

  public init(): void {
    if (typeof window === 'undefined') return;
    if (this.audioEl) return;

    const el = new Audio();
    el.src = this.musicSrc;
    el.loop = true;
    el.preload = 'auto';
    el.muted = false;
    el.volume = 0;

    // Gracefully mark track availability without spamming console errors when asset isn't added yet
    const handleCanPlay = () => {
      this.hasRealTrack = true;
    };
    const handleError = () => {
      this.hasRealTrack = false;
    };

    el.addEventListener('canplaythrough', handleCanPlay, { once: true });
    el.addEventListener('loadedmetadata', handleCanPlay, { once: true });
    el.addEventListener('error', handleError, { once: true });

    this.audioEl = el;

    // Pause gently when tab is hidden; resume when viewer returns
    this.visibilityHandler = () => {
      if (!this.audioEl) return;
      if (document.hidden) {
        if (!this.audioEl.paused) {
          this.audioEl.pause();
        }
      } else if (this.started && this.hasRealTrack) {
        void this.tryPlayTrack();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);

    // 1. Actively try unmuted autoplay right away
    void this.tryPlayTrack();

    // 2. Attach one-shot first-interaction unlock in case autoplay policy blocks initial playback
    this.attachFirstInteractionUnlock();
  }

  private attachFirstInteractionUnlock(): void {
    if (this.unlockCleanup) return;

    const onFirstGesture = () => {
      this.unlocked = true;
      this.ensureSfxContext();
      void this.tryPlayTrack();
      if (this.unlockCleanup) {
        this.unlockCleanup();
        this.unlockCleanup = null;
      }
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'touchstart', 'keydown'];
    events.forEach((evt) => {
      window.addEventListener(evt, onFirstGesture, { passive: true, once: true });
    });

    this.unlockCleanup = () => {
      events.forEach((evt) => {
        window.removeEventListener(evt, onFirstGesture);
      });
    };
  }

  private async tryPlayTrack(): Promise<void> {
    const el = this.audioEl;
    if (!el || document.hidden) return;
    if (!el.paused && this.started) return;

    try {
      el.muted = false;
      const playPromise = el.play();
      if (playPromise !== undefined) {
        await playPromise;
      }
      this.hasRealTrack = true;
      this.started = true;
      this.fadeTo(this.targetVolume, 1600);
    } catch {
      // Autoplay blocked or audio file missing — fail silently and wait for first gesture
    }
  }

  public setSceneMood(stage: string): void {
    // Subtle, seamless volume contour across the emotional arc without ever interrupting playback
    if (stage === 'letter') {
      this.targetVolume = 0.24;
    } else if (stage === 'farewell') {
      this.targetVolume = 0.28;
    } else {
      this.targetVolume = 0.34;
    }

    if (this.started && this.audioEl && !this.audioEl.paused) {
      this.fadeTo(this.targetVolume, 900);
    }
  }

  private fadeTo(goal: number, durationMs: number): void {
    const el = this.audioEl;
    if (!el) return;
    if (this.fadeRafId) {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = 0;
    }

    const startVol = el.volume;
    const startTs = performance.now();
    const clampedGoal = Math.max(0, Math.min(1, goal));

    const step = (now: number) => {
      if (!this.audioEl) return;
      const t = Math.min(1, (now - startTs) / Math.max(100, durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      this.audioEl.volume = startVol + (clampedGoal - startVol) * eased;
      if (t < 1) {
        this.fadeRafId = window.requestAnimationFrame(step);
      } else {
        this.fadeRafId = 0;
      }
    };

    this.fadeRafId = window.requestAnimationFrame(step);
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

  /** Tiny delicate sparkle chime on ornament placement / envelope opening (subtle SFX only). */
  public playSparkleChime(freq = 1046.5): void {
    if (!this.unlocked || !this.sfxCtx || this.sfxCtx.state === 'suspended') return;
    try {
      const now = this.sfxCtx.currentTime;
      const osc = this.sfxCtx.createOscillator();
      const gain = this.sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.014);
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
    if (this.fadeRafId) {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = 0;
    }
    if (this.unlockCleanup) {
      this.unlockCleanup();
      this.unlockCleanup = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
      this.audioEl = null;
    }
    if (this.sfxCtx) {
      void this.sfxCtx.close();
      this.sfxCtx = null;
    }
  }
}
