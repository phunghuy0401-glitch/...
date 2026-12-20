import { useCallback, useEffect, useRef, useState } from 'react';
import { EnvelopeLetter, type LetterRect } from './components/EnvelopeLetter';
import { StoryOverlay } from './components/StoryOverlay';
import { TranggPortrait } from './components/TranggPortrait';
import { WelcomeSoundGate } from './components/WelcomeSoundGate';
import { shouldShowWelcomeGate } from './components/welcomeGateLogic';
import { type DreamSoundscape, getSharedDreamSoundscape } from './engine/audio';
import { PinkDreamWorldEngine } from './engine/particleWorld';
import {
  TIMELINE_MARKS,
  type InteractiveStage,
  type TimelineSnapshot,
  parseInitialQueryOverrides,
  resolveTimelineSnapshot,
} from './engine/timeline';
import { LETTER_CONFIG } from './letter';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PinkDreamWorldEngine | null>(null);
  const soundRef = useRef<DreamSoundscape | null>(null);

  // Mutable animation clock refs (never trigger 60Hz React renders)
  const initialQuery = useRef(
    typeof window !== 'undefined'
      ? parseInitialQueryOverrides(window.location.search)
      : {
          initialElapsed: 0,
          initialInteractiveStage: 'auto' as InteractiveStage,
          autoAdvance: true,
        },
  );

  const elapsedRef = useRef<number>(initialQuery.current.initialElapsed);
  const interactiveStageRef = useRef<InteractiveStage>(
    initialQuery.current.initialInteractiveStage,
  );
  const stageEnteredAtRef = useRef<number>(
    initialQuery.current.initialInteractiveStage === 'auto'
      ? 0
      : Math.max(0, initialQuery.current.initialElapsed - 2),
  );
  const initialGateOpen = useRef<boolean>(
    typeof window !== 'undefined' ? shouldShowWelcomeGate(window.location.search) : true,
  );
  const gateOpenRef = useRef<boolean>(initialGateOpen.current);
  const [gateOpen, setGateOpen] = useState<boolean>(initialGateOpen.current);

  const autoAdvanceRef = useRef<boolean>(false);
  const openTimerRef = useRef<number | null>(null);
  const inviteTimerRef = useRef<number | null>(null);
  const replayGuardRef = useRef<boolean>(false);

  const [uiSnapshot, setUiSnapshot] = useState<TimelineSnapshot>(() =>
    resolveTimelineSnapshot({
      elapsed: initialQuery.current.initialElapsed,
      interactiveStage: initialQuery.current.initialInteractiveStage,
      stageEnteredAt: stageEnteredAtRef.current,
      captions: LETTER_CONFIG.storyCaptions,
      autoAdvanceToEnvelope: initialQuery.current.autoAdvance,
    }),
  );

  const syncUiSnapshot = useCallback((next: TimelineSnapshot) => {
    setUiSnapshot((prev) => {
      const sameStage = prev.stage === next.stage;
      const sameInvite = prev.showWorldInvitation === next.showWorldInvitation;
      const prevCapId = prev.activeCaption?.caption.id ?? null;
      const nextCapId = next.activeCaption?.caption.id ?? null;
      const prevOp = prev.activeCaption ? Math.round(prev.activeCaption.opacity * 20) : 0;
      const nextOp = next.activeCaption ? Math.round(next.activeCaption.opacity * 20) : 0;

      if (sameStage && sameInvite && prevCapId === nextCapId && prevOp === nextOp) {
        return prev;
      }
      return next;
    });
  }, []);

  // Gently contour music volume per scene without ever interrupting or resetting playback
  useEffect(() => {
    soundRef.current?.setSceneMood(uiSnapshot.stage);
  }, [uiSnapshot.stage]);

  const handleStudioVisibilityChange = useCallback((isOpen: boolean) => {
    soundRef.current?.setActiveTrack(isOpen ? 'studio' : 'main');
  }, []);

  const handleEnterFromGate = useCallback(() => {
    // Synchronously unlock both HTMLAudio music & Web Audio SFX inside the real user gesture
    soundRef.current?.unlockAndStartFromGesture();
    soundRef.current?.playEnvelopeOpenChord();

    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.5;
    engineRef.current?.spawnBurst(cx, cy, 30, '#ffd4e8');
    engineRef.current?.spawnBurst(cx, cy, 16, '#ffe4a0');

    gateOpenRef.current = false;
    setGateOpen(false);
  }, []);

  const handlePlayfulGateTouch = useCallback(() => {
    soundRef.current?.unlockAndStartFromGesture();
  }, []);

  const handleInviteEnvelope = useCallback(() => {
    interactiveStageRef.current = 'envelope';
    stageEnteredAtRef.current = elapsedRef.current;
    autoAdvanceRef.current = false;

    const layout = engineRef.current?.getLayout();
    if (layout) {
      engineRef.current?.spawnBurst(
        layout.envelopeCenter.x,
        layout.envelopeCenter.y,
        24,
        '#ffe48a',
      );
    }
    soundRef.current?.playSparkleChime(932.33);

    syncUiSnapshot(
      resolveTimelineSnapshot({
        elapsed: elapsedRef.current,
        interactiveStage: 'envelope',
        stageEnteredAt: stageEnteredAtRef.current,
        captions: LETTER_CONFIG.storyCaptions,
        autoAdvanceToEnvelope: false,
      }),
    );
  }, [syncUiSnapshot]);

  const handleOpenEnvelope = useCallback(() => {
    if (
      interactiveStageRef.current === 'opening' ||
      interactiveStageRef.current === 'letter' ||
      interactiveStageRef.current === 'farewell'
    ) {
      return;
    }

    interactiveStageRef.current = 'opening';
    stageEnteredAtRef.current = elapsedRef.current;

    const layout = engineRef.current?.getLayout();
    if (layout) {
      engineRef.current?.spawnBurst(
        layout.envelopeCenter.x,
        layout.envelopeCenter.y - 12,
        34,
        '#ffb8d8',
      );
    }
    soundRef.current?.playEnvelopeOpenChord();

    syncUiSnapshot(
      resolveTimelineSnapshot({
        elapsed: elapsedRef.current,
        interactiveStage: 'opening',
        stageEnteredAt: stageEnteredAtRef.current,
        captions: LETTER_CONFIG.storyCaptions,
        autoAdvanceToEnvelope: false,
      }),
    );

    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const delayMs = reducedMotion ? 260 : Math.round(TIMELINE_MARKS.OPENING_DURATION * 1000);

    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      interactiveStageRef.current = 'letter';
      stageEnteredAtRef.current = elapsedRef.current;
      syncUiSnapshot(
        resolveTimelineSnapshot({
          elapsed: elapsedRef.current,
          interactiveStage: 'letter',
          stageEnteredAt: stageEnteredAtRef.current,
          captions: LETTER_CONFIG.storyCaptions,
          autoAdvanceToEnvelope: false,
        }),
      );
    }, delayMs);
  }, [syncUiSnapshot]);

  const handleLetterEdgeSparkles = useCallback((rect: LetterRect) => {
    engineRef.current?.spawnLetterEdgeSparkles(rect);
  }, []);

  const handleLetterDissolve = useCallback((rect: LetterRect) => {
    engineRef.current?.spawnLetterDissolve(rect);
    soundRef.current?.playSparkleChime(880);
  }, []);

  const handleLetterFinished = useCallback(() => {
    if (interactiveStageRef.current !== 'letter') return;
    interactiveStageRef.current = 'farewell';
    stageEnteredAtRef.current = elapsedRef.current;
    autoAdvanceRef.current = false;

    syncUiSnapshot(
      resolveTimelineSnapshot({
        elapsed: elapsedRef.current,
        interactiveStage: 'farewell',
        stageEnteredAt: stageEnteredAtRef.current,
        captions: LETTER_CONFIG.storyCaptions,
        autoAdvanceToEnvelope: false,
      }),
    );
  }, [syncUiSnapshot]);

  const handleReplay = useCallback(() => {
    if (replayGuardRef.current) return;
    replayGuardRef.current = true;

    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (inviteTimerRef.current !== null) {
      window.clearTimeout(inviteTimerRef.current);
      inviteTimerRef.current = null;
    }

    // Genuine full restart on the existing single particle engine instance (no reload, no duplicates)
    engineRef.current?.resetExperience();
    elapsedRef.current = 0;
    interactiveStageRef.current = 'auto';
    stageEnteredAtRef.current = 0;
    autoAdvanceRef.current = false;
    soundRef.current?.playSparkleChime(622.25);

    syncUiSnapshot(
      resolveTimelineSnapshot({
        elapsed: 0,
        interactiveStage: 'auto',
        stageEnteredAt: 0,
        captions: LETTER_CONFIG.storyCaptions,
        autoAdvanceToEnvelope: false,
      }),
    );

    window.setTimeout(() => {
      replayGuardRef.current = false;
    }, 450);
  }, [syncUiSnapshot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const soundscape = getSharedDreamSoundscape(
      LETTER_CONFIG.musicSrc,
      LETTER_CONFIG.studioMusicPlaylist,
    );
    soundscape.init();
    soundRef.current = soundscape;

    const engine = new PinkDreamWorldEngine(canvas, LETTER_CONFIG.skyGreeting);
    engineRef.current = engine;

    // Once web fonts finish loading, re-sample the particle greeting so Cormorant Garamond is crisp
    let fontCancelled = false;
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        if (!fontCancelled) {
          engine.rebuildGreetingParticles();
        }
      });
    }

    const handleResize = () => {
      engine.resize(window.innerWidth, window.innerHeight);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      engine.setPointerNormalized(nx, ny);

      // Gentle interactive sparkle trail when exploring the sky
      if (
        interactiveStageRef.current === 'auto' ||
        interactiveStageRef.current === 'envelope' ||
        interactiveStageRef.current === 'farewell'
      ) {
        engine.spawnInteractiveTrail(e.clientX, e.clientY);
      }
    };

    const handleCanvasPointerDown = (e: PointerEvent) => {
      // Only spawn sky sparkle bursts when tapping directly on the canvas background
      if (e.target !== canvas) return;
      engine.spawnBurst(e.clientX, e.clientY, 15);
      soundRef.current?.playSparkleChime(1046.5 + Math.random() * 220);

      // Tapping during the quiet opening spark gently nudges it awake if user is eager
      if (interactiveStageRef.current === 'auto' && elapsedRef.current < 1.4) {
        elapsedRef.current = 1.65;
      }
    };

    let rafId = 0;
    let pacingTimer: number | null = null;
    let lastTs = performance.now();
    let isPaused = document.hidden;
    let disposed = false;

    const scheduleNext = (renderMs: number, stage: string, elapsed: number) => {
      if (disposed) return;
      const calmMode =
        gateOpenRef.current ||
        stage === 'letter' ||
        stage === 'envelope' ||
        stage === 'farewell' ||
        (stage === 'world' && elapsed > 15.8);
      if (calmMode || renderMs > 8) {
        const restMs = calmMode
          ? Math.max(28, Math.round(renderMs * 1.1))
          : Math.min(48, Math.max(14, Math.round(renderMs * 0.85)));
        pacingTimer = window.setTimeout(() => {
          pacingTimer = null;
          if (!disposed) {
            rafId = window.requestAnimationFrame(tick);
          }
        }, restMs);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      isPaused = document.hidden;
      if (!isPaused) {
        lastTs = performance.now();
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      if (isPaused) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(0.06, Math.max(0.001, rawDt));

      // Hold the intro clock cleanly at t=0 while the Welcome Sound Gate is open
      // so the viewer never misses the opening spark and music starts in sync.
      if (!gateOpenRef.current) {
        elapsedRef.current += dt;
      }

      const snapshot = resolveTimelineSnapshot({
        elapsed: elapsedRef.current,
        interactiveStage: interactiveStageRef.current,
        stageEnteredAt: stageEnteredAtRef.current,
        captions: LETTER_CONFIG.storyCaptions,
        autoAdvanceToEnvelope: autoAdvanceRef.current,
      });

      // Sync automatic envelope trigger cleanly
      if (interactiveStageRef.current === 'auto' && snapshot.stage === 'envelope') {
        interactiveStageRef.current = 'envelope';
        stageEnteredAtRef.current = TIMELINE_MARKS.AUTO_ENVELOPE;
      }

      const t0 = performance.now();
      engine.render({
        elapsed: snapshot.elapsed,
        dt,
        recedeFactor: snapshot.recedeFactor,
        convergenceFactor: snapshot.convergenceFactor,
        stage: snapshot.stage,
      });
      const renderMs = performance.now() - t0;

      syncUiSnapshot(snapshot);
      scheduleNext(renderMs, snapshot.stage, snapshot.elapsed);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    canvas.addEventListener('pointerdown', handleCanvasPointerDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      fontCancelled = true;
      window.cancelAnimationFrame(rafId);
      if (pacingTimer !== null) {
        window.clearTimeout(pacingTimer);
      }
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
      if (inviteTimerRef.current !== null) {
        window.clearTimeout(inviteTimerRef.current);
      }
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      soundRef.current?.dispose();
      engineRef.current = null;
    };
  }, [syncUiSnapshot]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden" data-stage={uiSnapshot.stage}>
      {/* Full-bleed layered Pink Dream particle world */}
      <canvas
        ref={canvasRef}
        data-testid="pink-dream-canvas"
        aria-label="Thế giới cổ tích Giáng sinh màu hồng pastel được vẽ nên từ những hạt sáng"
        className="fixed inset-0 block h-full w-full"
      />

      {/* Whisper-soft plum edge vignette keeping visual focus serene and uncluttered */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[2]"
        style={{
          background:
            'radial-gradient(ellipse 84% 80% at 50% 48%, rgba(12, 4, 22, 0) 56%, rgba(10, 3, 20, 0.34) 100%)',
        }}
      />

      {/* Crisp lowercase "trangg" + pink Christmas gift box unlocking her unblurred real portrait */}
      <TranggPortrait
        snapshot={uiSnapshot}
        label={LETTER_CONFIG.portraitLabel}
        imageSrc={LETTER_CONFIG.portraitSrc}
        password={LETTER_CONFIG.portraitGiftPassword}
        onUnlock={(center) => {
          engineRef.current?.spawnBurst(center.x, center.y, 38, '#ffd2e8');
          engineRef.current?.spawnBurst(center.x, center.y, 20, '#ffe49c');
          soundRef.current?.playEnvelopeOpenChord();
          if (inviteTimerRef.current !== null) {
            window.clearTimeout(inviteTimerRef.current);
          }
          inviteTimerRef.current = window.setTimeout(() => {
            inviteTimerRef.current = null;
            if (interactiveStageRef.current === 'auto') {
              handleInviteEnvelope();
            }
          }, 1450);
        }}
      />

      {/* Minimal quiet replay button & single "Mở lá thư nhỏ" invitation (always available manually; never auto-opens while gift is locked) */}
      <StoryOverlay
        snapshot={uiSnapshot}
        config={LETTER_CONFIG}
        onInviteEnvelope={handleInviteEnvelope}
        onReplay={handleReplay}
      />

      {/* Floating pearl-and-blush wax-sealed envelope, opened cotton-paper letter & serene farewell */}
      <EnvelopeLetter
        stage={uiSnapshot.stage}
        config={LETTER_CONFIG}
        onOpenEnvelope={handleOpenEnvelope}
        onLetterEdgeSparkles={handleLetterEdgeSparkles}
        onLetterDissolve={handleLetterDissolve}
        onLetterFinished={handleLetterFinished}
        onReplayExperience={handleReplay}
        onPlayChime={(freq) => soundRef.current?.playSparkleChime(freq ?? 987.77)}
        onStudioVisibilityChange={handleStudioVisibilityChange}
      />

      {/* Romantic Welcome Sound Gate popup on normal entry (skips ?stage=/?t= deep links & replay) */}
      <WelcomeSoundGate
        open={gateOpen}
        onEnter={handleEnterFromGate}
        onPlayfulTouch={handlePlayfulGateTouch}
      />
    </main>
  );
}
