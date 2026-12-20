import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LetterConfig } from '../letter';
import type { ExperienceStage } from '../engine/timeline';
import {
  buildTypewriterSegments,
  getNextTypewriterDelayMs,
  getTotalTypewriterChars,
  resolveTypewriterFrame,
} from './letterTypewriter';
import { ChristmasTreeStudio } from './studio/ChristmasTreeStudio';
import { TreeInviteModal } from './studio/TreeInviteModal';

export interface LetterRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface EnvelopeLetterProps {
  stage: ExperienceStage;
  config: LetterConfig;
  onOpenEnvelope: () => void;
  onLetterEdgeSparkles: (rect: LetterRect) => void;
  onLetterDissolve: (rect: LetterRect) => void;
  onLetterFinished: () => void;
  onReplayExperience: () => void;
  onPlayChime?: (freq?: number) => void;
  onStudioVisibilityChange?: (isOpen: boolean) => void;
}

type LetterClosingPhase = 'reading' | 'glowing' | 'dissolving';
type StudioOverlayMode = 'none' | 'invite' | 'studio';

const EDGE_SPARKS = [
  { left: '8%', top: '14%', delay: '0s', size: 6 },
  { left: '92%', top: '18%', delay: '0.45s', size: 5 },
  { left: '5%', top: '52%', delay: '0.9s', size: 5 },
  { left: '95%', top: '48%', delay: '0.25s', size: 6 },
  { left: '14%', top: '86%', delay: '0.65s', size: 6 },
  { left: '86%', top: '84%', delay: '1.1s', size: 5 },
  { left: '50%', top: '94%', delay: '0.35s', size: 7 },
  { left: '34%', top: '6%', delay: '0.8s', size: 5 },
];

export function EnvelopeLetter({
  stage,
  config,
  onOpenEnvelope,
  onLetterEdgeSparkles,
  onLetterDissolve,
  onLetterFinished,
  onReplayExperience,
  onPlayChime,
  onStudioVisibilityChange,
}: EnvelopeLetterProps) {
  const [letterVisible, setLetterVisible] = useState(false);
  const [closingPhase, setClosingPhase] = useState<LetterClosingPhase>('reading');
  const [farewellStep, setFarewellStep] = useState(0);
  const [replayLocked, setReplayLocked] = useState(false);
  // Separate overlay state so the opened <article> letter NEVER unmounts or loses scroll position
  const [overlayMode, setOverlayMode] = useState<StudioOverlayMode>('none');
  const [shownChars, setShownChars] = useState(0);

  const typewriterSegments = useMemo(
    () =>
      buildTypewriterSegments({
        greeting: config.greeting,
        paragraphs: config.paragraphs,
        highlightLine: config.highlightLine,
        closing: config.closing,
        signature: config.signature,
      }),
    [config.greeting, config.paragraphs, config.highlightLine, config.closing, config.signature],
  );
  const totalTypewriterChars = useMemo(
    () => getTotalTypewriterChars(typewriterSegments),
    [typewriterSegments],
  );
  const typewriterFrame = useMemo(
    () => resolveTypewriterFrame(typewriterSegments, shownChars),
    [typewriterSegments, shownChars],
  );

  const articleRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const closingStartedRef = useRef(false);
  const studioOpenRef = useRef(false);
  const savedScrollTopRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const edgeIntervalRef = useRef<number | null>(null);
  const typeTimerRef = useRef<number | null>(null);
  const userScrolledUpRef = useRef(false);

  const isEnvelopeVisible = stage === 'envelope' || stage === 'opening';
  const isOpening = stage === 'opening';
  const isLetterOpen = stage === 'letter';
  const isFarewell = stage === 'farewell';

  const clearAllLocalTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (edgeIntervalRef.current !== null) {
      window.clearInterval(edgeIntervalRef.current);
      edgeIntervalRef.current = null;
    }
  }, []);

  const getArticleRect = useCallback((): LetterRect => {
    const el = articleRef.current;
    if (!el) {
      const w = Math.min(window.innerWidth * 0.88, 560);
      const h = Math.min(window.innerHeight * 0.78, 620);
      return {
        left: (window.innerWidth - w) * 0.5,
        top: (window.innerHeight - h) * 0.5,
        width: w,
        height: h,
      };
    }
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }, []);

  const openOverlayPreservingScroll = useCallback(
    (target: Exclude<StudioOverlayMode, 'none'>) => {
      if (scrollRef.current) {
        savedScrollTopRef.current = scrollRef.current.scrollTop;
      }
      if (target === 'studio' && !studioOpenRef.current) {
        studioOpenRef.current = true;
        onStudioVisibilityChange?.(true);
      }
      onPlayChime?.(target === 'invite' ? 880 : 1046.5);
      setOverlayMode(target);
    },
    [onPlayChime, onStudioVisibilityChange],
  );

  const handleCloseOverlayToLetter = useCallback(() => {
    setOverlayMode('none');
    if (studioOpenRef.current) {
      studioOpenRef.current = false;
      onStudioVisibilityChange?.(false);
    }
    // Restore exact letter scroll position without remounting or re-animating the letter
    window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = savedScrollTopRef.current;
      }
    });
  }, [onStudioVisibilityChange]);

  const handleStartStudioFromInvite = useCallback(() => {
    if (!studioOpenRef.current) {
      studioOpenRef.current = true;
      onStudioVisibilityChange?.(true);
    }
    onPlayChime?.(1046.5);
    setOverlayMode('studio');
  }, [onPlayChime, onStudioVisibilityChange]);

  const beginGentleClosingSequence = useCallback(
    (initialDelayMs: number) => {
      if (closingStartedRef.current) return;
      closingStartedRef.current = true;

      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const glowDuration = reducedMotion ? 700 : 2100;
      const dissolveDuration = reducedMotion ? 450 : 1250;

      const tGlow = window.setTimeout(() => {
        setClosingPhase('glowing');
        onLetterEdgeSparkles(getArticleRect());

        if (!reducedMotion) {
          edgeIntervalRef.current = window.setInterval(() => {
            onLetterEdgeSparkles(getArticleRect());
          }, 520);
        }

        const tDissolve = window.setTimeout(() => {
          if (edgeIntervalRef.current !== null) {
            window.clearInterval(edgeIntervalRef.current);
            edgeIntervalRef.current = null;
          }
          setClosingPhase('dissolving');
          onLetterDissolve(getArticleRect());

          const tFinish = window.setTimeout(() => {
            onLetterFinished();
          }, dissolveDuration);
          timersRef.current.push(tFinish);
        }, glowDuration);
        timersRef.current.push(tDissolve);
      }, initialDelayMs);

      timersRef.current.push(tGlow);
    },
    [getArticleRect, onLetterDissolve, onLetterEdgeSparkles, onLetterFinished],
  );

  const clearTypeTimer = useCallback(() => {
    if (typeTimerRef.current !== null) {
      window.clearTimeout(typeTimerRef.current);
      typeTimerRef.current = null;
    }
  }, []);

  const revealFullLetterImmediately = useCallback(() => {
    clearTypeTimer();
    setShownChars(totalTypewriterChars);
  }, [clearTypeTimer, totalTypewriterChars]);

  // Manage letter entrance ONLY — NEVER auto-close, dissolve, or interrupt reading with timers!
  useEffect(() => {
    if (!isLetterOpen) {
      clearAllLocalTimers();
      clearTypeTimer();
      closingStartedRef.current = false;
      savedScrollTopRef.current = 0;
      userScrolledUpRef.current = false;
      setOverlayMode('none');
      if (studioOpenRef.current) {
        studioOpenRef.current = false;
        onStudioVisibilityChange?.(false);
      }
      setLetterVisible(false);
      setShownChars(0);
      setClosingPhase('reading');
      return;
    }

    closingStartedRef.current = false;
    userScrolledUpRef.current = false;
    setClosingPhase('reading');
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setShownChars(totalTypewriterChars);
    } else {
      setShownChars(0);
    }
    const raf = window.requestAnimationFrame(() => {
      setLetterVisible(true);
    });

    return () => {
      window.cancelAnimationFrame(raf);
      clearAllLocalTimers();
      clearTypeTimer();
    };
  }, [isLetterOpen, totalTypewriterChars, clearAllLocalTimers, clearTypeTimer, onStudioVisibilityChange]);

  // Sequential fountain-pen / typewriter cadence while letter is open (pauses cleanly when overlay opens)
  useEffect(() => {
    if (!isLetterOpen || !letterVisible) return;
    if (overlayMode !== 'none') return;
    if (shownChars >= totalTypewriterChars) return;

    const delayMs =
      shownChars === 0
        ? 360
        : getNextTypewriterDelayMs(typewriterSegments, shownChars);

    typeTimerRef.current = window.setTimeout(() => {
      typeTimerRef.current = null;
      setShownChars((prev) => Math.min(totalTypewriterChars, prev + 1));
    }, delayMs);

    return clearTypeTimer;
  }, [isLetterOpen, letterVisible, overlayMode, shownChars, totalTypewriterChars, typewriterSegments, clearTypeTimer]);

  // Gently follow the typing line downwards unless the reader manually scrolled up
  useEffect(() => {
    if (!isLetterOpen || overlayMode !== 'none' || typewriterFrame.done) return;
    const scroller = scrollRef.current;
    if (!scroller || userScrolledUpRef.current) return;
    const distanceFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (distanceFromBottom < 140) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [isLetterOpen, overlayMode, shownChars, typewriterFrame.done]);

  // Manage poetic staggered entrance for the Farewell scene
  useEffect(() => {
    if (!isFarewell) {
      setFarewellStep(0);
      setReplayLocked(false);
      return;
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setFarewellStep(3);
      return;
    }

    setFarewellStep(0);
    const t1 = window.setTimeout(() => setFarewellStep(1), 160);
    const t2 = window.setTimeout(() => setFarewellStep(2), 950);
    const t3 = window.setTimeout(() => setFarewellStep(3), 1750);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isFarewell]);

  const handleFarewellReplayClick = useCallback(() => {
    if (replayLocked) return;
    setReplayLocked(true);
    onReplayExperience();
  }, [replayLocked, onReplayExperience]);

  if (!isEnvelopeVisible && !isLetterOpen && !isFarewell) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center px-4"
      style={{
        paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* FLOATING WAX-SEALED PEARL & BLUSH ENVELOPE */}
      {isEnvelopeVisible && (
        <div
          className={`flex flex-col items-center text-center transition-all duration-700 ease-out ${
            isOpening ? 'scale-[1.03]' : 'scale-100'
          }`}
        >
          <div className="envelope-scene relative">
            {/* Soft warm halo behind the floating envelope */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-16 rounded-full transition-opacity duration-700"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,222,235,0.42) 0%, rgba(255,232,196,0.18) 38%, rgba(255,204,224,0) 70%)',
                opacity: isOpening ? 0.95 : 0.76,
              }}
            />

            <button
              type="button"
              onClick={onOpenEnvelope}
              disabled={isOpening}
              aria-label={config.envelopeActionHint}
              className="group relative block w-[min(84vw,336px)] aspect-[1.46/1] cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#ffe8c2] disabled:cursor-default"
            >
              <div className={`relative h-full w-full ${isOpening ? '' : 'envelope-float'}`}>
                {/* Back interior lining of the envelope */}
                <div
                  className="absolute inset-0 overflow-hidden rounded-xl shadow-[0_24px_65px_-14px_rgba(32,12,38,0.68),0_0_32px_rgba(255,214,230,0.24)]"
                  style={{
                    background:
                      'linear-gradient(160deg, #f5d6e2 0%, #edd0de 48%, #e4bfd1 100%)',
                    border: '1px solid rgba(244, 214, 186, 0.65)',
                  }}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 340 230"
                    className="h-full w-full opacity-35"
                  >
                    <path
                      d="M24 24 L316 24 L316 206 L24 206 Z"
                      fill="none"
                      stroke="#d9a58c"
                      strokeWidth="0.9"
                      strokeDasharray="3 4"
                    />
                    <circle cx="170" cy="72" r="22" fill="none" stroke="#e4b7a2" strokeWidth="0.8" />
                    <path
                      d="M170 46 L173 68 L195 72 L173 76 L170 98 L167 76 L145 72 L167 68 Z"
                      fill="#fff7fa"
                      opacity="0.7"
                    />
                  </svg>
                </div>

                {/* Sliding Ivory Letter Paper peeking out as the flap opens */}
                <div
                  aria-hidden="true"
                  className={`envelope-card-peek letter-paper-surface absolute inset-x-4 bottom-3 top-3 rounded-lg border border-[#ead4c6]/80 px-5 py-4 text-left shadow-md ${
                    isOpening
                      ? '-translate-y-24 scale-[1.03] opacity-100'
                      : 'translate-y-0 scale-100 opacity-95 group-hover:-translate-y-1.5'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-center gap-2">
                    <span className="h-px w-7 bg-[#d8b4a0]/60" />
                    <span className="h-1.5 w-1.5 rotate-45 bg-[#dca8b8]" />
                    <span className="h-px w-7 bg-[#d8b4a0]/60" />
                  </div>
                  <p className="font-editorial text-sm italic text-[#6d495f]">
                    {config.greeting}
                  </p>
                  <div className="mt-2 space-y-1.5 opacity-45">
                    <div className="h-1.5 w-11/12 rounded-full bg-[#b98ea2]" />
                    <div className="h-1.5 w-9/12 rounded-full bg-[#b98ea2]" />
                    <div className="h-1.5 w-10/12 rounded-full bg-[#b98ea2]" />
                  </div>
                </div>

                {/* Front Envelope Pocket */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 340 232"
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full rounded-xl"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="envSideLeft" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fff7fa" />
                      <stop offset="100%" stopColor="#f6dce7" />
                    </linearGradient>
                    <linearGradient id="envSideRight" x1="100%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#fff8fb" />
                      <stop offset="100%" stopColor="#f4d8e4" />
                    </linearGradient>
                    <linearGradient id="envBottomFold" x1="50%" y1="0%" x2="50%" y2="100%">
                      <stop offset="0%" stopColor="#fffbfd" />
                      <stop offset="100%" stopColor="#f9e6ee" />
                    </linearGradient>
                  </defs>
                  <polygon points="0,0 174,122 0,232" fill="url(#envSideLeft)" />
                  <polygon points="340,0 166,122 340,232" fill="url(#envSideRight)" />
                  <polygon points="0,232 152,114 188,114 340,232" fill="url(#envBottomFold)" />
                  <polyline
                    points="0,232 152,114 188,114 340,232"
                    fill="none"
                    stroke="rgba(216, 173, 146, 0.5)"
                    strokeWidth="1.2"
                  />
                  <rect
                    x="1"
                    y="1"
                    width="338"
                    height="230"
                    rx="11"
                    fill="none"
                    stroke="rgba(235, 198, 170, 0.72)"
                    strokeWidth="1.4"
                  />
                </svg>

                {/* Top Triangular Envelope Flap */}
                <div
                  aria-hidden="true"
                  className={`envelope-flap pointer-events-none absolute inset-x-0 top-0 z-20 h-[58%] ${
                    isOpening ? 'envelope-flap-open' : ''
                  }`}
                >
                  <svg viewBox="0 0 340 135" className="h-full w-full" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="envTopFlap" x1="50%" y1="0%" x2="50%" y2="100%">
                        <stop offset="0%" stopColor="#fffafc" />
                        <stop offset="100%" stopColor="#f8e1ec" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M2,2 L338,2 L182,124 Q170,133 158,124 Z"
                      fill="url(#envTopFlap)"
                      stroke="rgba(226, 184, 156, 0.78)"
                      strokeWidth="1.35"
                    />
                    <path
                      d="M24,10 L170,114 L316,10"
                      fill="none"
                      stroke="rgba(220, 174, 152, 0.45)"
                      strokeWidth="0.9"
                    />
                  </svg>

                  {/* Embossed Blush & Champagne Wax Seal */}
                  <div
                    className={`absolute left-1/2 bottom-0 flex h-12 w-12 -translate-x-1/2 translate-y-1/3 items-center justify-center rounded-full transition-all duration-500 ${
                      isOpening
                        ? 'scale-125 opacity-0'
                        : 'scale-100 opacity-100 group-hover:scale-108'
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle at 34% 30%, #ffd8e6 0%, #e796b2 55%, #c56f8e 100%)',
                      boxShadow:
                        '0 5px 16px rgba(96, 38, 66, 0.32), inset 0 1px 2px rgba(255, 248, 252, 0.75)',
                      border: '1.5px solid rgba(255, 228, 206, 0.7)',
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 text-[#fff6fa] drop-shadow-sm"
                      fill="currentColor"
                    >
                      <path d="M12 2.5 L14 9.2 L20.5 11.2 L14 13.2 L12 19.8 L10 13.2 L3.5 11.2 L10 9.2 Z" />
                    </svg>
                  </div>
                </div>
              </div>
            </button>
          </div>

          {/* Whispered poetic caption & tap cue beneath the floating envelope */}
          <div
            className={`mt-9 max-w-sm px-2 transition-opacity duration-500 ${
              isOpening ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <p className="font-editorial text-xl italic leading-relaxed text-[#fff6fb] drop-shadow-[0_2px_12px_rgba(32,12,38,0.55)] sm:text-2xl [text-wrap:balance]">
              {config.envelopeWhisper}
            </p>
            <button
              type="button"
              onClick={onOpenEnvelope}
              className="whisper-fade mt-4 inline-flex min-h-[44px] items-center justify-center px-5 py-2 text-xs font-normal tracking-[0.16em] text-[#ffe8c8] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffe8c2]"
            >
              {config.envelopeActionHint}
            </button>
          </div>
        </div>
      )}

      {/* OPENED COTTON-TEXTURED LETTER READING VIEW WITH GENTLE CLOSING MAGIC */}
      {isLetterOpen && (
        <div className="relative flex w-full max-w-[560px] items-center justify-center">
          {/* Tiny luminous sparkles rising softly around the letter margins once the reader reaches the end */}
          {closingPhase !== 'reading' && (
            <div aria-hidden="true" className="pointer-events-none absolute -inset-6 z-30">
              {EDGE_SPARKS.map((sp, i) => (
                <span
                  key={i}
                  className="letter-edge-spark absolute rounded-full"
                  style={{
                    left: sp.left,
                    top: sp.top,
                    width: sp.size,
                    height: sp.size,
                    animationDelay: sp.delay,
                    background:
                      i % 2 === 0
                        ? 'radial-gradient(circle, #ffffff 0%, #ffe4a8 50%, rgba(255,228,168,0) 100%)'
                        : 'radial-gradient(circle, #ffffff 0%, #ffc2df 55%, rgba(255,194,223,0) 100%)',
                    boxShadow: '0 0 10px rgba(255, 224, 212, 0.85)',
                  }}
                />
              ))}
            </div>
          )}

          <article
            ref={articleRef}
            aria-label="Lá thư từ Pink Dream"
            data-closing-phase={closingPhase}
            className={`letter-paper-surface relative flex max-h-[min(86dvh,760px)] w-full flex-col overflow-hidden rounded-2xl transition-all ease-out ${
              closingPhase === 'dissolving'
                ? 'duration-[1200ms] -translate-y-7 scale-[0.94] opacity-0'
                : closingPhase === 'glowing'
                  ? 'duration-1000 translate-y-0 scale-[1.01] opacity-100'
                  : letterVisible
                    ? 'duration-700 translate-y-0 scale-100 opacity-100'
                    : 'duration-700 translate-y-8 scale-[0.96] opacity-0'
            }`}
            style={{
              border:
                closingPhase !== 'reading'
                  ? '1px solid rgba(255, 222, 206, 0.92)'
                  : '1px solid rgba(232, 198, 178, 0.72)',
              boxShadow:
                closingPhase !== 'reading'
                  ? '0 30px 90px -16px rgba(24,8,30,0.68), 0 0 68px rgba(255,214,226,0.48), 0 0 28px rgba(255,232,196,0.42)'
                  : '0 30px 90px -16px rgba(24,8,30,0.72), 0 0 48px rgba(255,212,228,0.22)',
            }}
          >
            {/* Soft champagne-pink glow wash gently spreading across the paper surface */}
            {closingPhase !== 'reading' && (
              <div
                aria-hidden="true"
                className="letter-champagne-wash pointer-events-none absolute inset-0 z-20 rounded-2xl"
                style={{
                  background:
                    'radial-gradient(circle at 50% 62%, rgba(255, 228, 216, 0.34) 0%, rgba(255, 206, 226, 0.22) 55%, rgba(255, 240, 234, 0.14) 100%)',
                }}
              />
            )}

            {/* Subtle inner rose-gold stationery hairline border */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#e3c2b8]/45 sm:inset-3.5"
            />

            {/* Scrollable letter body with generous mobile-friendly breathing room */}
            <div
              ref={scrollRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
                userScrolledUpRef.current = dist > 96;
              }}
              className="letter-scroll relative z-10 overflow-y-auto px-6 py-6 sm:px-10 sm:py-8"
            >
              {/* Minimal delicate celestial ornament at top of stationery */}
              <div className="mb-4 flex flex-col items-center text-center sm:mb-5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 20"
                  className="h-4 w-24 text-[#d496aa]"
                >
                  <line
                    x1="6"
                    y1="10"
                    x2="46"
                    y2="10"
                    stroke="currentColor"
                    strokeWidth="0.8"
                    opacity="0.55"
                  />
                  <path
                    d="M60 2 L62 8 L68 10 L62 12 L60 18 L58 12 L52 10 L58 8 Z"
                    fill="currentColor"
                  />
                  <line
                    x1="74"
                    y1="10"
                    x2="114"
                    y2="10"
                    stroke="currentColor"
                    strokeWidth="0.8"
                    opacity="0.55"
                  />
                </svg>
                <p className="mt-1.5 text-xs font-normal tracking-[0.08em] text-[#8d6479]">
                  {config.letterKicker}
                </p>
              </div>

              {/* Greeting (typed softly like a typewriter) */}
              <h1
                aria-label={config.greeting}
                className="font-editorial min-h-[1.35em] text-2xl font-medium italic text-[#3a2234] sm:text-[28px]"
              >
                {typewriterFrame.visibleTextById.greeting ?? ''}
                {typewriterFrame.activeSegmentId === 'greeting' && (
                  <span aria-hidden="true" className="typewriter-caret" />
                )}
              </h1>

              {/* Personal letter paragraphs typed sequentially with natural breath pauses */}
              <div className="mt-3.5 space-y-3 text-[14.5px] leading-[1.76] text-[#452b3e] sm:mt-4 sm:space-y-3.5 sm:text-[15.5px] sm:leading-[1.8]">
                {config.paragraphs.map((paragraph, idx) => {
                  const id = `p-${idx}`;
                  const text = typewriterFrame.visibleTextById[id] ?? '';
                  const isActive = typewriterFrame.activeSegmentId === id;
                  if (!text && !isActive) return null;
                  return (
                    <p key={idx} aria-label={paragraph}>
                      {text}
                      {isActive && <span aria-hidden="true" className="typewriter-caret" />}
                    </p>
                  );
                })}

                {config.highlightLine &&
                  ((typewriterFrame.visibleTextById.highlight ?? '').length > 0 ||
                    typewriterFrame.activeSegmentId === 'highlight') && (
                    <p
                      aria-label={config.highlightLine}
                      className="pt-1 font-semibold leading-[1.7] text-[#3a1d32]"
                    >
                      {typewriterFrame.visibleTextById.highlight ?? ''}
                      {typewriterFrame.activeSegmentId === 'highlight' && (
                        <span aria-hidden="true" className="typewriter-caret" />
                      )}
                    </p>
                  )}
              </div>

              {/* Heartfelt closing line */}
              {((typewriterFrame.visibleTextById.closing ?? '').length > 0 ||
                typewriterFrame.activeSegmentId === 'closing') && (
                <div className="mt-5 border-t border-[#e8cfd9]/70 pt-4 text-right sm:mt-6 sm:pt-5">
                  <p
                    aria-label={config.closing}
                    className="font-editorial text-lg font-medium italic text-[#6d3e59] sm:text-xl"
                  >
                    {typewriterFrame.visibleTextById.closing ?? ''}
                    {typewriterFrame.activeSegmentId === 'closing' && (
                      <span aria-hidden="true" className="typewriter-caret" />
                    )}
                  </p>
                  {config.signature &&
                    ((typewriterFrame.visibleTextById.signature ?? '').length > 0 ||
                      typewriterFrame.activeSegmentId === 'signature') && (
                      <p className="font-handwriting mt-0.5 text-2xl text-[#4a283f] sm:text-[26px]">
                        {typewriterFrame.visibleTextById.signature ?? ''}
                        {typewriterFrame.activeSegmentId === 'signature' && (
                          <span aria-hidden="true" className="typewriter-caret" />
                        )}
                      </p>
                    )}
                </div>
              )}

              {/* Quiet unobtrusive skip option while typing (disappears completely when done) */}
              {!typewriterFrame.done && (
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    data-testid="letter-reveal-all"
                    onClick={revealFullLetterImmediately}
                    className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-full px-4 py-1 text-[12px] font-medium text-[#9f6a82] underline-offset-4 transition-colors hover:bg-[#fceaf2]/70 hover:text-[#6e3a56] hover:underline"
                  >
                    Hiện hết thư
                  </button>
                </div>
              )}

              {/* Persistent Christmas Tree Studio re-entry fades in smoothly once letter finishes */}
              <div
                className={`mt-6 flex flex-col items-center gap-2.5 rounded-xl border border-[#ebc6d6]/75 bg-[#fff2f7]/80 px-4 py-4 text-center transition-all duration-700 ease-out sm:mt-7 ${
                  typewriterFrame.done
                    ? 'translate-y-0 opacity-100'
                    : 'pointer-events-none hidden translate-y-2 opacity-0'
                }`}
              >
                <p className="text-[13.5px] font-medium text-[#5a3249] sm:text-[14px]">
                  Cây thông nhỏ của cậu vẫn đang chờ được trang trí.
                </p>
                <button
                  type="button"
                  onClick={() => openOverlayPreservingScroll('studio')}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full bg-gradient-to-r from-[#ff96c5] via-[#ff7db6] to-[#f4a4c0] px-6 py-2 text-[13.5px] font-semibold text-[#2a0e24] shadow-[0_8px_20px_-6px_rgba(232,102,162,0.5)] transition-all hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c97c9b]"
                >
                  Trang trí cây thông
                </button>
              </div>

              {/* Delicate celestial end-flourish to gently close the letter into Farewell if desired */}
              {typewriterFrame.done && (
                <div className="mt-5 flex justify-center pb-1">
                  <button
                    type="button"
                    onClick={() => beginGentleClosingSequence(180)}
                    aria-label="Khép lại lá thư dịu dàng"
                    className="group inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#d496aa]/75 transition-all duration-500 hover:scale-110 hover:text-[#c47490] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c97c9b]"
                  >
                    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
                      <path d="M10 1.5 L11.7 8.3 L18.5 10 L11.7 11.7 L10 18.5 L8.3 11.7 L1.5 10 L8.3 8.3 Z" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </article>

          {/* Layered Surprise Invitation & Tree Studio Overlays (letter stays mounted beneath) */}
          <TreeInviteModal
            open={overlayMode === 'invite'}
            onStartDecorating={handleStartStudioFromInvite}
            onLater={handleCloseOverlayToLetter}
          />
          <ChristmasTreeStudio
            open={overlayMode === 'studio'}
            onCloseToLetter={handleCloseOverlayToLetter}
            onPlayChime={onPlayChime}
          />
        </div>
      )}

      {/* SERENE FAREWELL SCENE — THE LAST LITTLE MAGIC */}
      {isFarewell && (
        <section
          aria-label="Lời chào tạm biệt"
          className="relative flex max-w-md flex-col items-center px-4 text-center"
        >
          {/* Delicate twinkling star constellation above the farewell message */}
          <div
            aria-hidden="true"
            className={`mb-6 flex items-center gap-4 transition-all duration-1000 ease-out ${
              farewellStep >= 1 ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
            }`}
          >
            <svg
              viewBox="0 0 16 16"
              className="farewell-star-twinkle h-2.5 w-2.5 text-[#ffd2e6]"
              style={{ animationDelay: '0.6s' }}
              fill="currentColor"
            >
              <path d="M8 1 L9.3 6.7 L15 8 L9.3 9.3 L8 15 L6.7 9.3 L1 8 L6.7 6.7 Z" />
            </svg>
            <svg
              viewBox="0 0 24 24"
              className="farewell-star-twinkle h-5 w-5 text-[#ffe7b0] drop-shadow-[0_0_12px_rgba(255,230,176,0.7)]"
              fill="currentColor"
            >
              <path d="M12 1.5 L14.1 9.9 L22.5 12 L14.1 14.1 L12 22.5 L9.9 14.1 L1.5 12 L9.9 9.9 Z" />
            </svg>
            <svg
              viewBox="0 0 16 16"
              className="farewell-star-twinkle h-2.5 w-2.5 text-[#ffd2e6]"
              style={{ animationDelay: '1.2s' }}
              fill="currentColor"
            >
              <path d="M8 1 L9.3 6.7 L15 8 L9.3 9.3 L8 15 L6.7 9.3 L1 8 L6.7 6.7 Z" />
            </svg>
          </div>

          {/* Primary poetic farewell line */}
          <h2
            className={`font-editorial text-[26px] font-medium italic leading-snug text-[#fff9fc] drop-shadow-[0_3px_18px_rgba(24,8,34,0.75)] transition-all duration-1000 ease-out sm:text-[34px] [text-wrap:balance] ${
              farewellStep >= 1 ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
            }`}
          >
            {config.farewellPrimary}
          </h2>

          {/* Gentle secondary wish */}
          <p
            className={`mt-3.5 max-w-sm text-[14px] font-normal leading-relaxed tracking-[0.02em] text-[#fce3ef]/92 drop-shadow-[0_2px_12px_rgba(24,8,34,0.72)] transition-all duration-1000 ease-out sm:text-[15px] [text-wrap:balance] ${
              farewellStep >= 2 ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
            }`}
          >
            {config.farewellSecondary}
          </p>

          {/* Single petite, luminous replay button — appears only after the farewell message settles */}
          <div
            className={`mt-9 transition-all duration-1000 ease-out ${
              farewellStep >= 3
                ? 'pointer-events-auto translate-y-0 opacity-100'
                : 'pointer-events-none translate-y-3 opacity-0'
            }`}
          >
            <button
              type="button"
              onClick={handleFarewellReplayClick}
              disabled={replayLocked || farewellStep < 3}
              className="group relative inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#ffe4ec]/45 bg-[#3c1e46]/42 px-5 py-2 text-[13.5px] font-normal tracking-[0.04em] text-[#fff8fc] shadow-[0_8px_28px_rgba(24,8,34,0.45),0_0_22px_rgba(255,212,232,0.2)] backdrop-blur-md transition-all duration-300 hover:border-[#ffe8c8]/80 hover:bg-[#52285a]/58 hover:shadow-[0_10px_32px_rgba(24,8,34,0.5),0_0_28px_rgba(255,222,238,0.4)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffe8c2] disabled:cursor-default"
            >
              <span className="whitespace-nowrap">{config.replayAgainLabel}</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
