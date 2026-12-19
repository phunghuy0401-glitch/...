import { useEffect, useState } from 'react';
import { computeRoomComposition } from '../engine/christmasScene';
import type { TimelineSnapshot } from '../engine/timeline';

interface TranggPortraitProps {
  snapshot: TimelineSnapshot;
  label: string;
  imageSrc: string;
}

/**
 * Replaces the old pixel window frame with a crisp, romantic centerpiece:
 * soft lowercase "trangg" above her real unblurred framed portrait.
 */
export function TranggPortrait({
  snapshot,
  label,
  imageSrc,
}: TranggPortraitProps) {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Appears naturally right as the guiding spark visits this side of the room (t >= 7.0s)
  const revealRaw = Math.max(0, Math.min(1, (snapshot.elapsed - 6.95) / 1.05));
  const stageFade =
    snapshot.stage === 'envelope' || snapshot.stage === 'opening'
      ? Math.max(0.18, 1 - snapshot.recedeFactor)
      : snapshot.stage === 'letter'
        ? 0.08
        : snapshot.stage === 'farewell'
          ? 0.28
          : 1;

  const opacity = revealRaw * stageFade;
  if (opacity <= 0.01) return null;

  const comp = computeRoomComposition(viewport.width, viewport.height);
  const slot = comp.windowRect;
  if (!slot) return null;

  // Center portrait harmoniously inside the old window zone with generous proportions
  const isMobile = comp.isMobile;
  const centerX = slot.x + slot.w * 0.5;
  const frameW = isMobile
    ? Math.max(82, Math.min(104, slot.w * 1.48))
    : Math.max(158, Math.min(204, slot.w * 1.02));
  const frameH = isMobile ? Math.round(frameW * 1.06) : Math.round(frameW * 1.12);
  const topY = isMobile
    ? Math.max(comp.greetingY + 34, slot.y - 4)
    : slot.y - 2;

  return (
    <div
      aria-label={`Chân dung ${label}`}
      style={{
        left: `${centerX}px`,
        top: `${topY}px`,
        width: `${frameW + 24}px`,
        opacity,
        transform: `translate(-50%, ${Math.round((1 - revealRaw) * 10)}px)`,
      }}
      className="pointer-events-none fixed z-[5] flex flex-col items-center transition-opacity duration-500 ease-out"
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

      {/* Framed real portrait — zero blur, exact aspect ratio, zero particles over face */}
      <div className="relative">
        {/* Soft warm halo strictly behind the portrait frame */}
        <div
          aria-hidden="true"
          className="absolute -inset-4 rounded-[28px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 206, 228, 0.28) 0%, rgba(255, 226, 184, 0.12) 48%, rgba(255, 196, 222, 0) 74%)',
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

        <div
          style={{
            width: `${frameW}px`,
            height: `${frameH}px`,
          }}
          className={`relative overflow-hidden border border-[#ffe4ec]/80 bg-[#2c1434] shadow-[0_14px_38px_-10px_rgba(12,4,22,0.82),0_0_24px_rgba(255,212,232,0.22)] ${
            isMobile ? 'rounded-2xl p-[3px]' : 'rounded-[22px] p-[4px]'
          }`}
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
      </div>
    </div>
  );
}
