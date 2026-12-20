import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getDodgeReaction,
  pickSafeDodgePosition,
  type DodgePosition,
} from './welcomeGateLogic';

interface WelcomeSoundGateProps {
  open: boolean;
  onEnter: () => void;
  onPlayfulTouch?: () => void;
}

/**
 * Handcrafted pastel-pink glowing music bell & tiny floating notes emblem
 * matching Pink Dream's romantic velvet-plum and champagne-gold palette.
 */
function GlowingMusicEmblem() {
  return (
    <div className="relative mx-auto flex h-24 w-24 items-center justify-center" aria-hidden="true">
      {/* Soft warm pearl-pink halo */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 198, 224, 0.42) 0%, rgba(255, 224, 174, 0.2) 48%, rgba(255, 198, 224, 0) 76%)',
        }}
      />

      {/* Tiny drifting music notes around the emblem */}
      <svg
        viewBox="0 0 24 24"
        className="welcome-note-drift absolute -left-1 top-3 h-4 w-4 text-[#ffe4a8]"
        fill="currentColor"
      >
        <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="welcome-note-drift absolute -right-0.5 top-5 h-3.5 w-3.5 text-[#ffc0de]"
        style={{ animationDelay: '0.9s' }}
        fill="currentColor"
      >
        <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" />
      </svg>
      <svg
        viewBox="0 0 20 20"
        className="farewell-star-twinkle absolute bottom-2 left-1 h-3 w-3 text-[#fff3fb]"
        style={{ animationDelay: '0.4s' }}
        fill="currentColor"
      >
        <path d="M10 1.5 L11.7 8.3 L18.5 10 L11.7 11.7 L10 18.5 L8.3 11.7 L1.5 10 L8.3 8.3 Z" />
      </svg>

      {/* Main satin bell / speaker-heart emblem */}
      <div className="welcome-bell-float relative flex h-16 w-16 items-center justify-center rounded-full border border-[#ffe4ec]/65 bg-gradient-to-br from-[#ffdff0]/35 via-[#f6a9cc]/25 to-[#ffe2a6]/25 shadow-[0_12px_30px_-8px_rgba(255,178,214,0.55),inset_0_1px_1px_rgba(255,255,255,0.55)]">
        <svg viewBox="0 0 36 36" className="h-9 w-9" fill="none">
          <defs>
            <linearGradient id="welcomeBellGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff9fc" />
              <stop offset="55%" stopColor="#ffc8e2" />
              <stop offset="100%" stopColor="#ffe2a8" />
            </linearGradient>
          </defs>
          {/* Sound waves */}
          <path
            d="M25.5 12.5a7.5 7.5 0 0 1 0 11"
            stroke="#ffe4b0"
            strokeWidth="1.9"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M28.8 9.2a12 12 0 0 1 0 17.6"
            stroke="#ffc4e0"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.65"
          />
          {/* Speaker body */}
          <path
            d="M6.5 14.2h4.7l6.1-5.1c.9-.7 2.2-.1 2.2 1v15.8c0 1.1-1.3 1.7-2.2 1l-6.1-5.1H6.5c-1 0-1.8-.8-1.8-1.8v-4c0-1 .8-1.8 1.8-1.8Z"
            fill="url(#welcomeBellGrad)"
          />
          {/* Tiny heart dot tucked on speaker */}
          <path
            d="M14.3 17.2c.6-.8 1.9-.6 2 .4.1.9-1.1 1.7-2 2.4-.9-.7-2.1-1.5-2-2.4.1-1 1.4-1.2 2-.4Z"
            fill="#d95c94"
            opacity="0.88"
          />
        </svg>
      </div>
    </div>
  );
}

/**
 * Heartfelt Welcome Sound Gate popup displayed immediately on entry.
 *
 * Ensures the viewer turns off silent mode & raises volume, and captures a
 * genuine user tap ("Vào thế giới nhỏ ♡" — or even chasing the playful runaway
 * "Không vào" button!) to unlock audio synchronously on iPhone 16 Safari,
 * Chrome, Android, and desktop browsers before the intro animation starts.
 */
export function WelcomeSoundGate({
  open,
  onEnter,
  onPlayfulTouch,
}: WelcomeSoundGateProps) {
  const [exiting, setExiting] = useState(false);
  const [hidden, setHidden] = useState(!open);
  const [dodgeCount, setDodgeCount] = useState(0);
  const [dodgePos, setDodgePos] = useState<DodgePosition | null>(null);
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const noBtnRef = useRef<HTMLButtonElement | null>(null);
  const enteredRef = useRef(false);

  useEffect(() => {
    if (open) {
      enteredRef.current = false;
      setExiting(false);
      setHidden(false);
    }
  }, [open]);

  const dodgeButton = useCallback(() => {
    if (exiting || enteredRef.current) return;
    // Also let a playful tap gently unlock audio right away inside this gesture
    onPlayfulTouch?.();

    const arenaEl = arenaRef.current;
    const btnEl = noBtnRef.current;
    const arenaWidth = arenaEl ? arenaEl.clientWidth : 300;
    const arenaHeight = arenaEl ? arenaEl.clientHeight : 96;
    const btnWidth = btnEl ? btnEl.offsetWidth : 128;
    const btnHeight = btnEl ? btnEl.offsetHeight : 42;

    const current: DodgePosition = dodgePos ?? {
      x: Math.max(6, (arenaWidth - btnWidth) * 0.5),
      y: 8,
    };

    const next = pickSafeDodgePosition({
      arena: { width: arenaWidth, height: arenaHeight },
      button: { width: btnWidth, height: btnHeight },
      current,
      avoidTopZonePx: 6,
    });

    setDodgePos(next);
    setDodgeCount((c) => c + 1);
  }, [dodgePos, exiting, onPlayfulTouch]);

  const handleEnterClick = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    // Fire audio unlock synchronously inside this tap/click gesture BEFORE animation!
    onEnter();
    setExiting(true);
    window.setTimeout(() => {
      setHidden(true);
    }, 460);
  }, [onEnter]);

  if (hidden && !open) return null;

  const reaction = getDodgeReaction(dodgeCount);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thông báo bật âm thanh trước khi vào thế giới nhỏ"
      data-testid="welcome-sound-gate"
      className={`fixed inset-0 z-40 flex items-center justify-center px-4 py-6 transition-opacity duration-500 ease-out ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 88% 80% at 50% 42%, rgba(56, 20, 68, 0.56) 0%, rgba(16, 5, 24, 0.84) 100%)',
      }}
    >
      <div
        className={`relative w-full max-w-[440px] overflow-hidden rounded-[30px] border border-[#ffd8ea]/42 bg-[#25102f]/94 px-6 pb-6 pt-7 text-center shadow-[0_32px_90px_-16px_rgba(8,2,14,0.88),0_0_52px_rgba(255,182,216,0.2)] transition-all duration-500 ease-out sm:px-9 sm:pb-7 sm:pt-8 ${
          exiting ? 'scale-[1.05] opacity-0' : 'studio-modal-enter scale-100 opacity-100'
        }`}
      >
        {/* Warm champagne-pink upper satin glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36"
          style={{
            background:
              'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(255, 198, 224, 0.28) 0%, rgba(255, 226, 174, 0.1) 48%, rgba(255, 198, 224, 0) 78%)',
          }}
        />

        {/* Delicate inner hairline border */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 rounded-[22px] border border-[#ffe6f0]/14"
        />

        <div className="relative z-10">
          <GlowingMusicEmblem />

          <p className="mt-1 text-[11.5px] font-medium uppercase tracking-[0.2em] text-[#ffd7e8]/80">
            Một món quà nhỏ trước khi bắt đầu
          </p>

          <h1 className="font-editorial mt-2 text-[31px] font-semibold italic leading-[1.15] text-[#fff8fc] drop-shadow-[0_2px_14px_rgba(255,190,220,0.35)] sm:text-[36px]">
            Bật chút âm thanh nhé...
          </h1>

          <p className="mx-auto mt-3 max-w-[336px] text-[14.5px] leading-[1.68] text-[#f5dde9]/92 sm:text-[15px]">
            Cậu hãy tắt chế độ im lặng và tăng âm lượng vừa đủ nghe nha. Có một giai điệu dịu dàng
            đang chờ được vang lên cùng cậu trong thế giới nhỏ này đấy ♡
          </p>

          <p className="mx-auto mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#ffe2c2]/22 bg-[#3c1b46]/55 px-3.5 py-1 text-[11.5px] text-[#ffe9c8]/92">
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 5 5.5 8H3v4h2.5L9 15V5Z" />
              <path d="M13 7.5a3.6 3.6 0 0 1 0 5" />
              <path d="M15.4 5.2a7 7 0 0 1 0 9.6" />
            </svg>
            <span>Dùng iPhone nhớ gạt nút im lặng nhé</span>
          </p>

          {/* Primary steady action button — gently grows more tempting when user chases "Không vào" */}
          <div className="mt-6 flex flex-col items-center">
            <button
              type="button"
              data-testid="welcome-enter-btn"
              onClick={handleEnterClick}
              style={{
                transform: `scale(${reaction.yesScale})`,
              }}
              className="group relative inline-flex min-h-[50px] w-full max-w-[260px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ffadd2] via-[#ffc5df] to-[#ffe4aa] px-7 py-3 text-[15.5px] font-semibold tracking-[0.02em] text-[#2e1127] shadow-[0_14px_34px_-10px_rgba(255,172,210,0.75),0_0_24px_rgba(255,212,232,0.32)] transition-all duration-300 ease-out hover:brightness-105 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffe8c2]"
            >
              <span>Vào thế giới nhỏ ♡</span>
            </button>
          </div>

          {/* Dedicated playful runaway arena strictly below the main button so it never overlaps */}
          <div
            ref={arenaRef}
            data-testid="welcome-runaway-arena"
            className="relative mx-auto mt-3 h-[92px] w-full max-w-[360px] overflow-hidden"
          >
            <button
              ref={noBtnRef}
              type="button"
              data-testid="welcome-no-btn"
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') dodgeButton();
              }}
              onPointerDown={(e) => {
                e.preventDefault();
                dodgeButton();
              }}
              onClick={(e) => {
                e.preventDefault();
                dodgeButton();
              }}
              style={
                dodgePos
                  ? {
                      left: `${dodgePos.x}px`,
                      top: `${dodgePos.y}px`,
                      transform: 'translate(0, 0)',
                    }
                  : {
                      left: '50%',
                      top: '12px',
                      transform: 'translate(-50%, 0)',
                    }
              }
              className="absolute inline-flex min-h-[40px] cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-full border border-[#ffd8ea]/28 bg-[#3a1a45]/60 px-5 py-2 text-[13px] font-medium text-[#f0d2e2]/88 shadow-[0_6px_18px_-8px_rgba(0,0,0,0.55)] backdrop-blur-sm transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:border-[#ffd8ea]/50 hover:text-white"
            >
              {reaction.noLabel}
            </button>
          </div>

          {/* Cute pouting reaction whisper placed cleanly below the arena (zero overlap) */}
          <p
            data-testid="welcome-pout-whisper"
            className={`mt-1 min-h-[20px] text-center text-[12.5px] font-medium text-[#ffd6e8]/95 transition-opacity duration-300 ${
              reaction.whisper ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              textShadow: '0 1px 10px rgba(20, 6, 28, 0.85)',
            }}
          >
            {reaction.whisper || ' '}
          </p>
        </div>
      </div>
    </div>
  );
}
