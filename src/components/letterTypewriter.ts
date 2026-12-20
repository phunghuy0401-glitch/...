/**
 * Pure sequential typewriter slicer and natural cadence timer for Pink Dream's letter.
 * Uses Unicode code-point slicing (`Array.from`) so Vietnamese diacritics and `♡`
 * never split mid-character.
 */

export interface TypewriterSegment {
  id: string;
  chars: string[];
  pauseAfterMs: number;
}

export interface TypewriterFrame {
  visibleTextById: Record<string, string>;
  activeSegmentId: string | null;
  done: boolean;
  totalChars: number;
  shownChars: number;
}

const BASE_CHAR_MS = 26;
const COMMA_PAUSE_MS = 95;
const SENTENCE_PAUSE_MS = 210;
const SEGMENT_BREAK_MS = 240;

export function buildTypewriterSegments(config: {
  greeting: string;
  paragraphs: readonly string[];
  highlightLine?: string;
  closing: string;
  signature?: string;
}): TypewriterSegment[] {
  const segments: TypewriterSegment[] = [];

  if (config.greeting) {
    segments.push({
      id: 'greeting',
      chars: Array.from(config.greeting),
      pauseAfterMs: SEGMENT_BREAK_MS + 100,
    });
  }

  config.paragraphs.forEach((p, idx) => {
    segments.push({
      id: `p-${idx}`,
      chars: Array.from(p),
      pauseAfterMs: SEGMENT_BREAK_MS,
    });
  });

  if (config.highlightLine) {
    segments.push({
      id: 'highlight',
      chars: Array.from(config.highlightLine),
      pauseAfterMs: SEGMENT_BREAK_MS + 140,
    });
  }

  if (config.closing) {
    segments.push({
      id: 'closing',
      chars: Array.from(config.closing),
      pauseAfterMs: config.signature ? 180 : 0,
    });
  }

  if (config.signature) {
    segments.push({
      id: 'signature',
      chars: Array.from(config.signature),
      pauseAfterMs: 0,
    });
  }

  return segments;
}

export function getTotalTypewriterChars(segments: readonly TypewriterSegment[]): number {
  let total = 0;
  for (const seg of segments) {
    total += seg.chars.length;
  }
  return total;
}

/**
 * Slices each segment cleanly based on how many characters have been revealed so far.
 */
export function resolveTypewriterFrame(
  segments: readonly TypewriterSegment[],
  shownCharsInput: number,
): TypewriterFrame {
  const totalChars = getTotalTypewriterChars(segments);
  const shownChars = Math.max(0, Math.min(totalChars, Math.floor(shownCharsInput)));
  const visibleTextById: Record<string, string> = {};
  let remaining = shownChars;
  let activeSegmentId: string | null = null;

  for (const seg of segments) {
    const len = seg.chars.length;
    if (remaining <= 0) {
      visibleTextById[seg.id] = '';
    } else if (remaining >= len) {
      visibleTextById[seg.id] = seg.chars.join('');
      remaining -= len;
    } else {
      visibleTextById[seg.id] = seg.chars.slice(0, remaining).join('');
      activeSegmentId = seg.id;
      remaining = 0;
    }
  }

  const done = shownChars >= totalChars;
  if (!done && activeSegmentId === null) {
    // Boundary right before starting a new segment
    for (const seg of segments) {
      if ((visibleTextById[seg.id] ?? '').length === 0 && seg.chars.length > 0) {
        activeSegmentId = seg.id;
        break;
      }
    }
  }

  return {
    visibleTextById,
    activeSegmentId: done ? null : activeSegmentId,
    done,
    totalChars,
    shownChars,
  };
}

/**
 * Computes natural typing delay (in ms) after revealing character `justShownCount`.
 * Adds gentle breath pauses at commas, sentence endings, and paragraph breaks.
 */
export function getNextTypewriterDelayMs(
  segments: readonly TypewriterSegment[],
  justShownCount: number,
): number {
  if (justShownCount <= 0) return BASE_CHAR_MS;
  let cursor = justShownCount;

  for (const seg of segments) {
    const len = seg.chars.length;
    if (cursor < len) {
      const ch = seg.chars[cursor - 1];
      if (ch === ',' || ch === ';') return BASE_CHAR_MS + COMMA_PAUSE_MS;
      if (ch === '.' || ch === '!' || ch === '?' || ch === '…') {
        return BASE_CHAR_MS + SENTENCE_PAUSE_MS;
      }
      if (ch === ' ') return Math.max(12, BASE_CHAR_MS - 10);
      return BASE_CHAR_MS;
    }
    if (cursor === len) {
      return BASE_CHAR_MS + seg.pauseAfterMs;
    }
    cursor -= len;
  }

  return BASE_CHAR_MS;
}
