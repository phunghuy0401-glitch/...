import { useEffect } from 'react';
import { X } from 'lucide-react';
import { getTreeTheme } from '../../studio/catalog';
import { OrnamentSvg, StudioTreeSvg } from './OrnamentSvg';

interface TreeInviteModalProps {
  open: boolean;
  onStartDecorating: () => void;
  onLater: () => void;
}

const FLOATING_SPARKS = [
  { left: '10%', top: '16%', size: 6, delay: '0s' },
  { left: '84%', top: '14%', size: 5, delay: '0.6s' },
  { left: '8%', top: '66%', size: 5, delay: '1.1s' },
  { left: '91%', top: '64%', size: 6.5, delay: '0.35s' },
  { left: '50%', top: '6%', size: 5, delay: '0.9s' },
];

export function TreeInviteModal({
  open,
  onStartDecorating,
  onLater,
}: TreeInviteModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onLater();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onLater]);

  if (!open) return null;

  const theme = getTreeTheme('pink-dream');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tree-invite-title"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Dimmed dreamy backdrop — letter remains mounted and intact beneath */}
      <div
        aria-hidden="true"
        onClick={onLater}
        className="absolute inset-0 bg-[#14081c]/70 backdrop-blur-md transition-opacity duration-300"
      />

      {/* Spacious Pink Christmas Gift Invitation Card */}
      <div
        className="studio-modal-enter relative flex w-full max-w-[540px] flex-col items-center overflow-hidden rounded-[26px] border border-[#ffd8e6]/45 px-6 pb-7 pt-6 text-center shadow-[0_32px_90px_-14px_rgba(12,4,22,0.85),0_0_60px_rgba(255,176,214,0.28)] sm:px-10 sm:pb-9 sm:pt-8"
        style={{
          background:
            'radial-gradient(circle at 50% 24%, rgba(124, 52, 98, 0.94) 0%, rgba(56, 22, 60, 0.96) 58%, rgba(28, 12, 36, 0.98) 100%)',
        }}
      >
        {/* Top-right quiet dismiss */}
        <button
          type="button"
          onClick={onLater}
          aria-label="Đóng lời mời"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#f8d8e8]/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe8c2]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Soft ambient sparkle dots */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {FLOATING_SPARKS.map((sp, i) => (
            <span
              key={i}
              className="farewell-star-twinkle absolute rounded-full"
              style={{
                left: sp.left,
                top: sp.top,
                width: sp.size,
                height: sp.size,
                animationDelay: sp.delay,
                background: i % 2 === 0 ? '#ffe7a8' : '#ffb8d8',
                boxShadow: '0 0 12px rgba(255, 222, 210, 0.85)',
              }}
            />
          ))}
        </div>

        {/* Illustrated mini Christmas tree with gently floating custom ornaments */}
        <div className="relative mb-3 flex h-[205px] w-[190px] items-center justify-center sm:mb-4 sm:h-[235px] sm:w-[215px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,198,226,0.34) 0%, rgba(255,222,168,0.12) 48%, rgba(255,198,226,0) 72%)',
            }}
          />
          <div className="relative h-full w-full">
            <StudioTreeSvg theme={theme} garlandStyle="warm" />
            <div className="absolute left-1/2 top-[13%] h-10 w-10 -translate-x-1/2 -translate-y-1/2">
              <OrnamentSvg id="star-gold" />
            </div>
            <div className="studio-float-slow absolute left-[35%] top-[44%] h-7 w-7 -translate-x-1/2 -translate-y-1/2">
              <OrnamentSvg id="bauble-pink" />
            </div>
            <div
              className="studio-float-slow absolute left-[64%] top-[54%] h-7 w-7 -translate-x-1/2 -translate-y-1/2"
              style={{ animationDelay: '0.8s' }}
            >
              <OrnamentSvg id="bauble-gold" />
            </div>
            <div
              className="studio-float-slow absolute left-[46%] top-[69%] h-8 w-8 -translate-x-1/2 -translate-y-1/2"
              style={{ animationDelay: '1.4s' }}
            >
              <OrnamentSvg id="bow-red" />
            </div>
          </div>
          {/* Floating accent ornaments drifting nearby */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-6 top-10 h-9 w-9 opacity-90"
          >
            <OrnamentSvg id="snowflake" />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 top-14 h-9 w-9 opacity-95"
          >
            <OrnamentSvg id="gift" />
          </div>
        </div>

        {/* Exact required title & invitation copy */}
        <h2
          id="tree-invite-title"
          className="font-editorial text-[22px] font-semibold leading-tight tracking-[0.02em] text-[#fff6fa] sm:text-[26px] [text-wrap:balance]"
        >
          TRANG TRÍ CÂY THÔNG VÀ GỬI ẢNH CHO TỚ
        </h2>

        <p className="mt-3 max-w-[420px] text-[14.5px] leading-relaxed text-[#fae1ee] sm:text-[15.5px] [text-wrap:balance]">
          Giờ đến lượt cậu tạo nên một điều thật đặc biệt. Hãy tự tay trang trí cây thông theo cách cậu thích nhé!
        </p>

        <p className="font-editorial mt-2 text-base italic text-[#ffe6be] sm:text-lg">
          Một cây thông nhỏ, mang dấu ấn của riêng cậu.
        </p>

        {/* Exactly 2 actions */}
        <div className="mt-6 flex w-full flex-col gap-2.5 sm:mt-7 sm:flex-row sm:justify-center sm:gap-3">
          <button
            type="button"
            onClick={onStartDecorating}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-gradient-to-r from-[#ff96c5] via-[#ff7db6] to-[#f4a4c0] px-7 py-3 text-[14.5px] font-semibold tracking-[0.01em] text-[#2b0f26] shadow-[0_12px_28px_-6px_rgba(255,126,184,0.6),inset_0_1px_1px_rgba(255,255,255,0.65)] transition-all duration-200 hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe8c2] sm:w-auto"
          >
            Bắt đầu trang trí
          </button>

          <button
            type="button"
            onClick={onLater}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full border border-[#ffd8e8]/35 bg-white/6 px-6 py-3 text-[14px] font-medium text-[#fae3ee] transition-colors hover:bg-white/12 hover:text-white active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe8c2] sm:w-auto"
          >
            Để lát nữa
          </button>
        </div>
      </div>
    </div>
  );
}
