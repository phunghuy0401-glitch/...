import type { StoryCaption } from '../letter';
import { clamp01, smoothstep } from './math';

export type ExperienceStage =
  | 'spark'
  | 'awakening'
  | 'drawing'
  | 'world'
  | 'envelope'
  | 'opening'
  | 'letter'
  | 'farewell';

export type InteractiveStage = 'auto' | 'envelope' | 'opening' | 'letter' | 'farewell';

export interface TimelineSnapshot {
  stage: ExperienceStage;
  elapsed: number;
  /** 0 = full fairytale world, 1 = softened twilight backdrop behind envelope/letter */
  recedeFactor: number;
  /** 0..1 glow progress for the guiding spark converging into the envelope */
  convergenceFactor: number;
  /** Whether the gentle invitation button in the living world should be visible */
  showWorldInvitation: boolean;
  /** Currently active poetic caption (if any) with smooth alpha */
  activeCaption: { caption: StoryCaption; opacity: number } | null;
}

export const TIMELINE_MARKS = {
  AWAKENING_START: 2.2,
  DRAWING_START: 4.6,
  GREETING_START: 11.8,
  WORLD_READY: 14.3,
  INVITATION_SHOW: 15.2,
  AUTO_ENVELOPE: 22.5,
  CONVERGENCE_DURATION: 1.5,
  OPENING_DURATION: 1.18,
} as const;

/**
 * Pure stage resolver combining automatic elapsed timeline with interactive stage overrides.
 */
export function resolveTimelineSnapshot(params: {
  elapsed: number;
  interactiveStage: InteractiveStage;
  stageEnteredAt: number;
  captions: readonly StoryCaption[];
  autoAdvanceToEnvelope?: boolean;
}): TimelineSnapshot {
  const {
    elapsed,
    interactiveStage,
    stageEnteredAt,
    captions,
    autoAdvanceToEnvelope = false,
  } = params;

  let stage: ExperienceStage;
  let recedeFactor = 0;
  let convergenceFactor = 0;

  if (interactiveStage === 'envelope') {
    stage = 'envelope';
    const since = Math.max(0, elapsed - stageEnteredAt);
    convergenceFactor = smoothstep(0, TIMELINE_MARKS.CONVERGENCE_DURATION, since);
    recedeFactor = smoothstep(0.15, 1.35, since) * 0.72;
  } else if (interactiveStage === 'opening') {
    stage = 'opening';
    const since = Math.max(0, elapsed - stageEnteredAt);
    convergenceFactor = 1;
    recedeFactor = 0.72 + smoothstep(0, TIMELINE_MARKS.OPENING_DURATION, since) * 0.28;
  } else if (interactiveStage === 'letter') {
    stage = 'letter';
    convergenceFactor = 1;
    recedeFactor = 1;
  } else if (interactiveStage === 'farewell') {
    stage = 'farewell';
    const since = Math.max(0, elapsed - stageEnteredAt);
    convergenceFactor = Math.max(0, 1 - smoothstep(0, 1.8, since));
    // Soft serene Christmas twilight — dimly reveals the living room & stars behind the farewell
    recedeFactor = 0.78;
  } else {
    // Automatic cinematic progression
    if (elapsed < TIMELINE_MARKS.AWAKENING_START) {
      stage = 'spark';
    } else if (elapsed < TIMELINE_MARKS.DRAWING_START) {
      stage = 'awakening';
    } else if (elapsed < TIMELINE_MARKS.GREETING_START) {
      stage = 'drawing';
    } else if (!autoAdvanceToEnvelope || elapsed < TIMELINE_MARKS.AUTO_ENVELOPE) {
      stage = 'world';
    } else {
      stage = 'envelope';
      const since = elapsed - TIMELINE_MARKS.AUTO_ENVELOPE;
      convergenceFactor = smoothstep(0, TIMELINE_MARKS.CONVERGENCE_DURATION, since);
      recedeFactor = smoothstep(0.15, 1.35, since) * 0.72;
    }
  }

  const showWorldInvitation =
    stage === 'world' && elapsed >= TIMELINE_MARKS.INVITATION_SHOW;

  // Resolve poetic caption fade-in / fade-out during the story sequence
  let activeCaption: { caption: StoryCaption; opacity: number } | null = null;
  if (
    stage !== 'envelope' &&
    stage !== 'opening' &&
    stage !== 'letter' &&
    stage !== 'farewell'
  ) {
    for (const cap of captions) {
      if (elapsed >= cap.startSec && elapsed <= cap.endSec) {
        const fadeIn = smoothstep(cap.startSec, cap.startSec + 0.65, elapsed);
        const fadeOut = 1 - smoothstep(cap.endSec - 0.65, cap.endSec, elapsed);
        const opacity = clamp01(Math.min(fadeIn, fadeOut));
        if (opacity > 0.01) {
          activeCaption = { caption: cap, opacity };
        }
        break;
      }
    }
  }

  return {
    stage,
    elapsed,
    recedeFactor,
    convergenceFactor,
    showWorldInvitation,
    activeCaption,
  };
}

/**
 * Parses optional URL query params (`?stage=world|envelope|letter|farewell` or `?t=15`)
 * for instant jump inspection without altering the default automatic journey.
 */
export function parseInitialQueryOverrides(search: string): {
  initialElapsed: number;
  initialInteractiveStage: InteractiveStage;
  autoAdvance: boolean;
} {
  const params = new URLSearchParams(search);
  const stageParam = params.get('stage');
  const timeParam = params.get('t');

  // Never auto-open the envelope on a timer; users must unlock the gift box and click the letter button
  const autoAdvance = false;

  if (stageParam === 'farewell') {
    return {
      initialElapsed: 24,
      initialInteractiveStage: 'farewell',
      autoAdvance: false,
    };
  }
  if (stageParam === 'letter') {
    return {
      initialElapsed: 18,
      initialInteractiveStage: 'letter',
      autoAdvance,
    };
  }
  if (stageParam === 'envelope') {
    return {
      initialElapsed: 18,
      initialInteractiveStage: 'envelope',
      autoAdvance,
    };
  }
  if (stageParam === 'world') {
    return {
      initialElapsed: 15.8,
      initialInteractiveStage: 'auto',
      autoAdvance: false,
    };
  }
  if (stageParam === 'drawing') {
    return {
      initialElapsed: 8.6,
      initialInteractiveStage: 'auto',
      autoAdvance,
    };
  }
  if (timeParam !== null) {
    const parsed = Number(timeParam);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return {
        initialElapsed: parsed,
        initialInteractiveStage: 'auto',
        autoAdvance,
      };
    }
  }

  return {
    initialElapsed: 0,
    initialInteractiveStage: 'auto',
    autoAdvance,
  };
}
