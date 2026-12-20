/**
 * Pure playful dodge & copy logic for Pink Dream's Welcome Sound Gate.
 * Kept DOM-free so bounds safety and progression are unit-testable.
 */

export interface BoxBounds {
  width: number;
  height: number;
}

export interface DodgePosition {
  x: number;
  y: number;
}

export interface DodgeReaction {
  noLabel: string;
  whisper: string;
  yesScale: number;
}

const NO_LABELS = [
  'Không vào',
  'Ơ kìa, đừng mà...',
  'Đừng đuổi nữa nè',
  'Bấm hụt rồi nha',
  'Vẫn không chịu hả?',
  'Đầu hàng đi mà',
  'Không cho trốn đâu ♡',
] as const;

const WHISPER_LINES = [
  '',
  'Thế giới nhỏ buồn lắm đó, bấm nút hồng đi mà ♡',
  'Nút này biết chạy đấy, không bắt được đâu~',
  'Ở trong có bất ngờ xinh lắm, vào xem với tớ nha!',
  'Đừng bấm hụt nữa nè, nút hồng ở ngay kia kìa~',
  'Nút hồng lớn lên rồi đó, chạm nhẹ một cái thôi ♡',
  'Chịu thua rồi đúng không? Vào thôi nào~',
] as const;

export function shouldShowWelcomeGate(search: string): boolean {
  const params = new URLSearchParams(search);
  if (params.get('gate') === '1') return true;
  if (params.get('stage') || params.get('t') !== null) return false;
  return true;
}

export function getDodgeReaction(dodgeCount: number): DodgeReaction {
  const safeCount = Math.max(0, Math.floor(dodgeCount));
  if (safeCount === 0) {
    return {
      noLabel: NO_LABELS[0],
      whisper: WHISPER_LINES[0],
      yesScale: 1,
    };
  }

  const labelIndex = 1 + ((safeCount - 1) % (NO_LABELS.length - 1));
  const whisperIndex = 1 + ((safeCount - 1) % (WHISPER_LINES.length - 1));
  // Gently grow the primary button as the viewer plays chase, capped tastefully
  const yesScale = Math.min(1.16, Number((1 + Math.min(safeCount, 6) * 0.026).toFixed(3)));

  return {
    noLabel: NO_LABELS[labelIndex],
    whisper: WHISPER_LINES[whisperIndex],
    yesScale,
  };
}

/**
 * Picks a playful new offset inside the dedicated runaway arena so the
 * "Không vào" button never clips outside the card or overlaps the resting center.
 * Coordinates are relative to the arena's top-left corner.
 */
export function pickSafeDodgePosition(params: {
  arena: BoxBounds;
  button: BoxBounds;
  current: DodgePosition;
  avoidTopZonePx?: number;
  rng?: () => number;
}): DodgePosition {
  const { arena, button, current, avoidTopZonePx = 0, rng = Math.random } = params;
  const pad = 6;
  const minX = pad;
  const maxX = Math.max(minX, arena.width - button.width - pad);
  const minY = Math.min(
    Math.max(pad, avoidTopZonePx),
    Math.max(pad, arena.height - button.height - pad),
  );
  const maxY = Math.max(minY, arena.height - button.height - pad);

  const rangeX = maxX - minX;
  const rangeY = maxY - minY;
  if (rangeX < 1 && rangeY < 1) {
    return { x: minX, y: minY };
  }

  const minJump = Math.min(Math.max(rangeX, rangeY) * 0.48, 120);
  let best: DodgePosition = { x: maxX - (current.x - minX), y: maxY - (current.y - minY) };
  let bestDist = -1;

  for (let i = 0; i < 14; i += 1) {
    const candX = minX + rng() * rangeX;
    const candY = minY + rng() * rangeY;
    const dist = Math.hypot(candX - current.x, candY - current.y);
    if (dist >= minJump) {
      return {
        x: Math.round(candX),
        y: Math.round(candY),
      };
    }
    if (dist > bestDist) {
      bestDist = dist;
      best = { x: Math.round(candX), y: Math.round(candY) };
    }
  }

  return best;
}
