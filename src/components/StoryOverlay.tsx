import { RotateCcw } from 'lucide-react';
import type { LetterConfig } from '../letter';
import type { TimelineSnapshot } from '../engine/timeline';

interface StoryOverlayProps {
  snapshot: TimelineSnapshot;
  config: LetterConfig;
  onInviteEnvelope: () => void;
  onReplay: () => void;
}

export function StoryOverlay({
  snapshot,
  config,
  onInviteEnvelope,
  onReplay,
}: StoryOverlayProps) {
  const { stage, activeCaption, showWorldInvitation } = snapshot;
  const canShowInvitation = showWorldInvitation;
  const showReplay = stage === 'world' || stage === 'envelope' || stage === 'letter';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top quiet corner — audio toggle completely removed per request; only subtle replay stays */}
      <div
        className="flex items-center justify-end gap-2 px-4 sm:px-6"
        style={{
          paddingTop: 'max(0.85rem, env(safe-area-inset-top))',
        }}
      >
        {showReplay && (
          <button
            type="button"
            onClick={onReplay}
            aria-label="Xem lại từ đốm sáng đầu tiên"
            title="Xem lại từ đầu"
            className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full text-[#fff4fa]/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe8c2]"
          >
            <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
        )}
      </div>

      {/* Bottom single petite invitation ("Mở lá thư nhỏ") when the Christmas room is ready */}
      <div
        className="relative flex flex-col items-center px-6 text-center"
        style={{
          paddingTop: '2.25rem',
          paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
          background:
            activeCaption || canShowInvitation
              ? 'linear-gradient(to top, rgba(36, 16, 46, 0.54) 0%, rgba(36, 16, 46, 0.2) 55%, rgba(36, 16, 46, 0) 100%)'
              : 'none',
        }}
      >
        {activeCaption && (
          <div
            className="max-w-lg px-4 py-1.5 transition-opacity duration-300"
            style={{
              opacity: activeCaption.opacity,
            }}
          >
            <p className="font-editorial text-[22px] font-medium italic leading-snug text-[#ffffff] drop-shadow-[0_2px_12px_rgba(26,10,32,0.75)] sm:text-[28px] [text-wrap:balance]">
              {activeCaption.caption.primary}
            </p>
            {activeCaption.caption.secondary && (
              <p className="mt-1.5 text-[13px] font-normal tracking-[0.03em] text-[#fff1f7] drop-shadow-[0_1px_10px_rgba(26,10,32,0.75)] sm:text-sm">
                {activeCaption.caption.secondary}
              </p>
            )}
          </div>
        )}

        {canShowInvitation && !activeCaption && (
          <button
            type="button"
            data-testid="open-letter-invite"
            onClick={onInviteEnvelope}
            className="whisper-fade pointer-events-auto group relative inline-flex min-h-[44px] items-center gap-2.5 overflow-hidden rounded-full border border-[#ffe4ec]/45 bg-[#3e1e46]/45 px-5 py-2 text-[13.5px] font-normal tracking-[0.04em] text-[#fff8fc] shadow-[0_8px_28px_rgba(28,10,38,0.45),0_0_20px_rgba(255,212,232,0.22)] backdrop-blur-md transition-all duration-300 hover:border-[#ffe8c8]/80 hover:bg-[#52285a]/58 hover:shadow-[0_10px_32px_rgba(28,10,38,0.5),0_0_28px_rgba(255,222,238,0.42)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffe8c2]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(255,232,214,0.22) 0%, rgba(255,196,224,0) 70%)',
              }}
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="relative h-3.5 w-3.5 shrink-0 text-[#ffe6b4] transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110"
              fill="currentColor"
            >
              <path d="M10 1.5 L11.7 8.3 L18.5 10 L11.7 11.7 L10 18.5 L8.3 11.7 L1.5 10 L8.3 8.3 Z" />
            </svg>
            <span className="relative whitespace-nowrap">{config.worldInvitation}</span>
          </button>
        )}
      </div>
    </div>
  );
}
