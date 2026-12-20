import { useEffect, useRef, useState, type FormEvent } from 'react';
import { computeRoomComposition } from '../engine/christmasScene';
import { easeOutCubic } from '../engine/math';
import type { TimelineSnapshot } from '../engine/timeline';

interface TranggPortraitProps {
  snapshot: TimelineSnapshot;
  label: string;
  imageSrc: string;
  password: string;
  onUnlock?: (center: { x: number; y: number }) => void;
}

/**
 * Handcrafted pastel-pink Christmas gift box SVG with satin champagne-gold ribbon,
 * lush layered bow, delicate holly accent, and subtle pearl sheen.
 */
function PinkChristmasGiftSvg() {
  return (
    <svg
      viewBox="0 0 180 200"
      className="block h-full w-full drop-shadow-[0_14px_26px_rgba(12,4,24,0.62)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="giftBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffd8ea" />
          <stop offset="48%" stopColor="#f59dc4" />
          <stop offset="100%" stopColor="#d96a9f" />
        </linearGradient>
        <linearGradient id="giftLidGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffeaf4" />
          <stop offset="52%" stopColor="#f8b2d2" />
          <stop offset="100%" stopColor="#e27eae" />
        </linearGradient>
        <linearGradient id="giftRibbonGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff7df" />
          <stop offset="45%" stopColor="#f8d88a" />
          <stop offset="100%" stopColor="#d8a24a" />
        </linearGradient>
        <linearGradient id="giftRibbonVert" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#d7a048" />
          <stop offset="28%" stopColor="#ffe7a8" />
          <stop offset="55%" stopColor="#fff7e2" />
          <stop offset="82%" stopColor="#f4cc72" />
          <stop offset="100%" stopColor="#cf9640" />
        </linearGradient>
        <linearGradient id="giftBowLoop" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff6de" />
          <stop offset="45%" stopColor="#f7cf78" />
          <stop offset="100%" stopColor="#c98e3b" />
        </linearGradient>
        <linearGradient id="giftSheen" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft grounded floor shadow */}
      <ellipse cx="90" cy="186" rx="58" ry="7" fill="rgba(16, 4, 24, 0.36)" />

      {/* Gift Box Main Body */}
      <rect x="22" y="76" width="136" height="106" rx="14" fill="url(#giftBodyGrad)" />
      {/* Subtle inner highlight frame */}
      <rect
        x="24"
        y="78"
        width="132"
        height="102"
        rx="12"
        fill="none"
        stroke="rgba(255,248,252,0.42)"
        strokeWidth="1.2"
      />
      {/* Left diagonal satin sheen */}
      <path d="M22 90 Q58 84 86 76 L22 140 Z" fill="url(#giftSheen)" />

      {/* Delicate snowflake watermark dots on pink wrapping paper */}
      <g fill="rgba(255,250,253,0.45)">
        <circle cx="48" cy="108" r="2.1" />
        <circle cx="56" cy="160" r="1.7" />
        <circle cx="42" cy="144" r="1.5" />
        <circle cx="132" cy="114" r="1.9" />
        <circle cx="138" cy="158" r="2.1" />
        <circle cx="122" cy="142" r="1.4" />
      </g>
      {/* Tiny subtle embossed snowflake stars */}
      <g stroke="rgba(255,250,253,0.52)" strokeWidth="1.3" strokeLinecap="round">
        <path d="M46 122 L46 132 M41 127 L51 127 M42.5 123.5 L49.5 130.5 M49.5 123.5 L42.5 130.5" />
        <path d="M134 128 L134 136 M130 132 L138 132 M131.2 129.2 L136.8 134.8 M136.8 129.2 L131.2 134.8" />
      </g>

      {/* Horizontal satin gold ribbon across body */}
      <rect x="22" y="118" width="136" height="20" fill="url(#giftRibbonGold)" />
      <line x1="22" y1="120.5" x2="158" y2="120.5" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
      <line x1="22" y1="135.5" x2="158" y2="135.5" stroke="rgba(166,112,38,0.38)" strokeWidth="1" />

      {/* Vertical satin gold ribbon down center of body */}
      <rect x="78" y="76" width="24" height="106" fill="url(#giftRibbonVert)" />
      <line x1="80.5" y1="76" x2="80.5" y2="182" stroke="rgba(255,255,255,0.52)" strokeWidth="1" />
      <line x1="99.5" y1="76" x2="99.5" y2="182" stroke="rgba(166,112,38,0.38)" strokeWidth="1" />

      {/* Subtle shadow directly under the overhanging lid */}
      <rect x="22" y="76" width="136" height="10" fill="rgba(128, 38, 82, 0.24)" />

      {/* Gift Box Beveled Lid */}
      <rect x="14" y="48" width="152" height="32" rx="9" fill="url(#giftLidGrad)" />
      <rect
        x="15.5"
        y="49.5"
        width="149"
        height="29"
        rx="8"
        fill="none"
        stroke="rgba(255,248,252,0.52)"
        strokeWidth="1.2"
      />
      {/* Vertical ribbon wrapping cleanly over the lid */}
      <rect x="77" y="48" width="26" height="32" fill="url(#giftRibbonVert)" />
      <line x1="79.5" y1="48" x2="79.5" y2="80" stroke="rgba(255,255,255,0.58)" strokeWidth="1" />
      <line x1="100.5" y1="48" x2="100.5" y2="80" stroke="rgba(166,112,38,0.4)" strokeWidth="1" />

      {/* Sculpted Layered Satin Bow + Flowing Tails */}
      <g className="gift-bow-shimmer">
        {/* Flowing ribbon tails draping over lid front */}
        <path
          d="M84 52 C74 62 60 72 52 88 L64 84 L68 94 C74 78 82 64 88 54 Z"
          fill="url(#giftBowLoop)"
          stroke="rgba(255,248,224,0.48)"
          strokeWidth="0.9"
        />
        <path
          d="M96 52 C106 62 120 72 128 88 L116 84 L112 94 C106 78 98 64 92 54 Z"
          fill="url(#giftBowLoop)"
          stroke="rgba(255,248,224,0.48)"
          strokeWidth="0.9"
        />

        {/* Back bow loops */}
        <path
          d="M88 46 C64 14 26 22 36 46 C42 60 72 54 88 50 Z"
          fill="url(#giftBowLoop)"
          stroke="rgba(255,248,228,0.6)"
          strokeWidth="1.1"
        />
        <path
          d="M92 46 C116 14 154 22 144 46 C138 60 108 54 92 50 Z"
          fill="url(#giftBowLoop)"
          stroke="rgba(255,248,228,0.6)"
          strokeWidth="1.1"
        />
        {/* Inner shadow folds inside bow loops */}
        <path
          d="M82 46 C64 30 44 34 48 44 C52 50 70 49 82 47 Z"
          fill="rgba(182, 114, 34, 0.28)"
        />
        <path
          d="M98 46 C116 30 136 34 132 44 C128 50 110 49 98 47 Z"
          fill="rgba(182, 114, 34, 0.28)"
        />

        {/* Subtle festive holly leaves tucked softly behind knot */}
        <path
          d="M78 44 C69 40 63 45 62 50 C68 51 74 49 79 46 Z"
          fill="#2d8f62"
          opacity="0.92"
        />
        <path
          d="M102 44 C111 40 117 45 118 50 C112 51 106 49 101 46 Z"
          fill="#2d8f62"
          opacity="0.92"
        />

        {/* Center satin bow knot */}
        <rect
          x="79"
          y="36"
          width="22"
          height="20"
          rx="8"
          fill="url(#giftRibbonGold)"
          stroke="#fff8e8"
          strokeWidth="1.2"
        />
        {/* Tiny crimson berry cluster accent on knot */}
        <circle cx="87.5" cy="49" r="2.6" fill="#df3d64" />
        <circle cx="92.5" cy="49" r="2.6" fill="#df3d64" />
        <circle cx="90" cy="45" r="2.6" fill="#ff5a7e" />
      </g>

      {/* Delicate Christmas tag ribbon peeking off right edge */}
      <g transform="translate(120, 128) rotate(12)">
        <line x1="-2" y1="-2" x2="8" y2="6" stroke="#ffe5a3" strokeWidth="1.2" />
        <rect
          x="6"
          y="4"
          width="22"
          height="14"
          rx="4"
          fill="#fff8fc"
          stroke="#f3bcd5"
          strokeWidth="1"
        />
        <path
          d="M17 8.2 L17.9 10.6 L20.4 11.4 L17.9 12.2 L17 14.6 L16.1 12.2 L13.6 11.4 L16.1 10.6 Z"
          fill="#e27eae"
        />
      </g>
    </svg>
  );
}

/**
 * Replaces the old pixel window frame with a wrapped Pink Christmas Gift Box
 * bearing "trangg". Clicking it opens a delicate password modal; entering
 * the exact secret code (522011) unwraps the box and reveals her unblurred real portrait.
 */
export function TranggPortrait({
  snapshot,
  label,
  imageSrc,
  password,
  onUnlock,
}: TranggPortraitProps) {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [unlocked, setUnlocked] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
        setErrorMsg(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [modalOpen]);

  const revealRaw = Math.max(0, Math.min(1, (snapshot.elapsed - 6.95) / 1.05));
  const revealEased = easeOutCubic(revealRaw);
  const stageFade =
    snapshot.stage === 'envelope' || snapshot.stage === 'opening'
      ? Math.max(0.16, 1 - snapshot.recedeFactor)
      : snapshot.stage === 'letter'
        ? 0.08
        : snapshot.stage === 'farewell'
          ? 0.28
          : 1;

  const opacity = revealEased * stageFade;
  if (opacity <= 0.01) return null;

  const comp = computeRoomComposition(viewport.width, viewport.height);
  const slot = comp.windowRect;
  if (!slot) return null;

  const isMobile = comp.isMobile;
  const centerX = slot.x + slot.w * 0.5;
  const frameW = isMobile
    ? Math.max(82, Math.min(104, slot.w * 1.48))
    : Math.max(158, Math.min(204, slot.w * 1.02));
  const frameH = isMobile ? Math.round(frameW * 1.06) : Math.round(frameW * 1.12);
  const topY = isMobile
    ? Math.max(comp.greetingY + 34, slot.y - 4)
    : slot.y - 2;

  const canClickGift =
    !unlocked && (snapshot.stage === 'drawing' || snapshot.stage === 'world' || snapshot.stage === 'farewell');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = pin.trim();
    if (cleaned === password) {
      setErrorMsg(null);
      setModalOpen(false);
      setUnlocked(true);
      setJustUnlocked(true);
      setPin('');
      onUnlock?.({ x: centerX, y: topY + (isMobile ? 28 : 46) + frameH * 0.5 });
      window.setTimeout(() => setJustUnlocked(false), 900);
      return;
    }

    setErrorMsg('Chưa đúng mật khẩu rồi, thử lại nhé ♡');
    setShakeKey((k) => k + 1);
    inputRef.current?.select();
  };

  return (
    <>
      <div
        aria-label={unlocked ? `Chân dung ${label}` : `Hộp quà hồng của ${label}`}
        style={{
          left: `${centerX}px`,
          top: `${topY}px`,
          width: `${frameW + 24}px`,
          opacity,
          transform: `translate(-50%, ${Math.round((1 - revealEased) * 14)}px) scale(${0.93 + revealEased * 0.07})`,
        }}
        className="pointer-events-none fixed z-[6] flex flex-col items-center transition-opacity duration-500 ease-out"
      >
        {/* Romantic champagne-pearl lowercase label */}
        <span
          className={`font-handwriting select-none leading-none tracking-[0.02em] text-[#fff6fa] ${
            isMobile ? 'mb-1.5 text-[22px]' : 'mb-2.5 text-[38px]'
          }`}
          style={{
            textShadow:
              '0 0 18px rgba(255, 198, 224, 0.72), 0 0 6px rgba(255, 232, 196, 0.55), 0 2px 10px rgba(20, 6, 28, 0.75)',
          }}
        >
          {label}
        </span>

        {/* Wrapped Pink Christmas Gift Box (before password) OR Real Unblurred Portrait (after unlock) */}
        <div className="relative">
          {/* Soft warm halo strictly behind the box/portrait */}
          <div
            aria-hidden="true"
            className="absolute -inset-4 rounded-[28px]"
            style={{
              background: unlocked
                ? 'radial-gradient(circle, rgba(255, 206, 228, 0.28) 0%, rgba(255, 226, 184, 0.12) 48%, rgba(255, 196, 222, 0) 74%)'
                : 'radial-gradient(circle, rgba(255, 184, 218, 0.36) 0%, rgba(255, 226, 174, 0.18) 48%, rgba(255, 196, 222, 0) 74%)',
            }}
          />

          {/* Tiny delicate twinkling corner stars outside the frame */}
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className={`farewell-star-twinkle absolute -left-3 -top-2.5 text-[#ffe8b4] ${
              isMobile ? 'h-3 w-3' : 'h-4 w-4'
            }`}
            fill="currentColor"
          >
            <path d="M10 1.5 L11.7 8.3 L18.5 10 L11.7 11.7 L10 18.5 L8.3 11.7 L1.5 10 L8.3 8.3 Z" />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className={`farewell-star-twinkle absolute -bottom-2 -right-3 text-[#ffc6e0] ${
              isMobile ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'
            }`}
            style={{ animationDelay: '1.1s' }}
            fill="currentColor"
          >
            <path d="M10 1.5 L11.7 8.3 L18.5 10 L11.7 11.7 L10 18.5 L8.3 11.7 L1.5 10 L8.3 8.3 Z" />
          </svg>

          {!unlocked ? (
            <button
              type="button"
              data-testid="portrait-gift-button"
              aria-label={`Mở hộp quà của ${label}`}
              onClick={() => {
                if (canClickGift) {
                  setErrorMsg(null);
                  setModalOpen(true);
                }
              }}
              style={{
                width: `${frameW}px`,
                height: `${frameH}px`,
              }}
              className={`group relative block border-0 bg-transparent p-0 focus:outline-none ${
                canClickGift
                  ? 'pointer-events-auto cursor-pointer transition-transform duration-300 ease-out hover:scale-[1.06] active:scale-[0.97]'
                  : 'pointer-events-none'
              }`}
            >
              <div className="gift-box-float h-full w-full">
                <PinkChristmasGiftSvg />
              </div>
              <span
                className={`block w-full text-center font-medium tracking-[0.02em] text-[#ffeaf4]/95 transition-opacity duration-300 ${
                  isMobile ? 'mt-0.5 text-[10.5px]' : 'mt-1.5 text-[12px]'
                }`}
                style={{
                  textShadow: '0 1px 8px rgba(18, 6, 28, 0.9), 0 0 12px rgba(255, 196, 224, 0.45)',
                }}
              >
                Chạm để mở quà
              </span>
            </button>
          ) : (
            <div
              data-testid="portrait-unlocked-frame"
              style={{
                width: `${frameW}px`,
                height: `${frameH}px`,
              }}
              className={`relative overflow-hidden border border-[#ffe4ec]/80 bg-[#2c1434] shadow-[0_14px_38px_-10px_rgba(12,4,22,0.82),0_0_24px_rgba(255,212,232,0.22)] ${
                isMobile ? 'rounded-2xl p-[3px]' : 'rounded-[22px] p-[4px]'
              } ${justUnlocked ? 'portrait-reveal-bloom' : ''}`}
            >
              <div className={`h-full w-full overflow-hidden ${isMobile ? 'rounded-[13px]' : 'rounded-[18px]'}`}>
                <img
                  src={imageSrc}
                  alt={label}
                  loading="eager"
                  decoding="async"
                  className="block h-full w-full object-cover object-[54%_38%]"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dreamy velvet-plum password modal for unlocking the pink gift box */}
      {modalOpen && !unlocked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Nhập mật khẩu mở hộp quà"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0514]/70 px-4 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setModalOpen(false);
              setErrorMsg(null);
            }
          }}
        >
          <div
            key={shakeKey}
            className={`studio-modal-enter relative w-full max-w-[348px] overflow-hidden rounded-[26px] border border-[#ffd8ea]/35 bg-[#23102b]/95 p-6 text-center shadow-[0_28px_70px_-14px_rgba(0,0,0,0.8),0_0_40px_rgba(255,180,214,0.16)] ${
              errorMsg ? 'password-shake' : ''
            }`}
          >
            {/* Subtle warm top glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 0%, rgba(255, 198, 224, 0.24) 0%, rgba(255, 198, 224, 0) 75%)',
              }}
            />

            <button
              type="button"
              aria-label="Đóng"
              onClick={() => {
                setModalOpen(false);
                setErrorMsg(null);
              }}
              className="absolute right-3.5 top-3.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#fce8f2]/80 transition hover:bg-white/15 hover:text-white"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>

            <div className="relative mx-auto mb-2.5 h-16 w-16">
              <PinkChristmasGiftSvg />
            </div>

            <h2 className="font-editorial text-[26px] font-semibold leading-tight text-[#fff7fb]">
              Món quà nhỏ cho {label}
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#f2d6e4]/85">
              Nhập mật khẩu để mở gói quà hồng nhé
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div className="relative">
                <input
                  ref={inputRef}
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={12}
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="• • • • • •"
                  aria-label="Mật khẩu mở quà"
                  className="w-full rounded-2xl border border-[#ffd6e8]/35 bg-[#15081b]/80 px-4 py-3 pr-11 text-center text-[19px] font-semibold tracking-[0.28em] text-[#fff8fc] placeholder-[#d7b2c6]/45 outline-none transition focus:border-[#ffb6d8]/80 focus:shadow-[0_0_0_3px_rgba(255,182,216,0.18)]"
                />
                <button
                  type="button"
                  aria-label={showPin ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setShowPin((v) => !v)}
                  className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#f0cfe0]/75 transition hover:bg-white/10 hover:text-white"
                >
                  {showPin ? (
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>

              {errorMsg && (
                <p
                  data-testid="portrait-password-error"
                  className="text-[12.5px] font-medium text-[#ff9ec0]"
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                data-testid="portrait-unlock-submit"
                className="w-full cursor-pointer rounded-full bg-gradient-to-r from-[#ffafd2] via-[#ffc3de] to-[#ffe1a6] px-5 py-2.5 text-[14.5px] font-semibold text-[#311329] shadow-[0_10px_28px_-8px_rgba(255,175,210,0.65)] transition hover:brightness-105 active:scale-[0.98]"
              >
                Mở quà
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
