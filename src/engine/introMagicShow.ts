import type { RoomComposition } from './christmasScene';
import {
  type Vec2,
  clamp01,
  createRng,
  easeInOutSine,
  easeOutCubic,
  lerp,
  smoothstep,
} from './math';

/**
 * Master timing marks for the parallel light-show moments woven into the EXISTING opening duration.
 * Total world-ready timeline (14.3s) and auto-envelope time (22.5s) remain completely unchanged.
 */
export const INTRO_MAGIC_MARKS = {
  // 1. Symmetrical particle snowflakes forming & dissolving in the awakening dark sky
  SNOWFLAKE_START: 0.75,
  SNOWFLAKE_END: 3.9,

  // 2. Constellation dots + hairline links + shooting star across upper sky
  CONSTELLATION_START: 1.85,
  CONSTELLATION_END: 5.5,
  SHOOTING_STAR_START: 3.05,
  SHOOTING_STAR_END: 4.35,

  // 3. Particle-drawn Christmas gift box blooming softly & dispersing into tree sparks
  GIFT_SHOW_START: 4.35,
  GIFT_SHOW_END: 7.25,

  // 4. Delicate wreath with bow & berry accents appearing harmoniously above hearth zone
  WREATH_SHOW_START: 5.55,
  WREATH_SHOW_END: 8.65,

  // 5. Small particle heart forming & dissolving right before Merry Christmas writes in
  SMALL_HEART_START: 9.75,
  SMALL_HEART_END: 12.15,

  // 6. Soft perimeter light sweep introducing "trangg" & her real portrait (never covers face)
  PORTRAIT_INTRO_START: 7.0,
  PORTRAIT_INTRO_END: 8.5,
  PORTRAIT_ECHO_START: 11.75,
  PORTRAIT_ECHO_END: 12.9,

  // FINAL MAGIC MOMENT — The Giant Light Heart (finishes cleanly right before ?stage=world 15.8s!)
  GIANT_HEART_START: 12.55,
  GIANT_HEART_APPROACH_END: 13.1,
  GIANT_HEART_DRAW_END: 14.42,
  GIANT_HEART_FLASH_END: 14.84,
  GIANT_HEART_END: 15.72,
} as const;

export interface MagicPoint extends Vec2 {
  color: string;
  size: number;
  phase: number;
}

export interface SnowflakeShow {
  cx: number;
  cy: number;
  radius: number;
  startAt: number;
  endAt: number;
  color: string;
  rot: number;
  points: MagicPoint[];
}

export interface ConstellationEdge {
  from: number;
  to: number;
  appearAt: number;
}

export interface ConstellationShow {
  stars: Array<Vec2 & { size: number; color: string; appearAt: number; phase: number }>;
  edges: ConstellationEdge[];
}

export interface IntroMagicLayout {
  snowflakes: SnowflakeShow[];
  constellation: ConstellationShow;
  shootingStar: { from: Vec2; control: Vec2; to: Vec2 };
  giftBox: { cx: number; cy: number; size: number; points: MagicPoint[] };
  wreath: { cx: number; cy: number; radius: number; points: MagicPoint[] };
  smallHeart: { cx: number; cy: number; scale: number; points: MagicPoint[] };
  giantHeart: {
    cx: number;
    cy: number;
    scale: number;
    outline: Vec2[];
    dissolveSeeds: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      phase: number;
      driftDelay: number;
    }>;
  };
}

/**
 * Exact balanced parametric heart curve centered at (0, 0).
 * Normalized height spans approximately [-12, +17] (~29 units); width spans [-16, +16] (~32 units).
 */
export function sampleHeartPoint(u: number, scale: number, cx: number, cy: number): Vec2 {
  const sinU = Math.sin(u);
  const hx = 16 * sinU * sinU * sinU;
  const hy = -(
    13 * Math.cos(u) -
    5 * Math.cos(2 * u) -
    2 * Math.cos(3 * u) -
    Math.cos(4 * u)
  );
  // Shift slightly up by 2.2 units so visual mass centers cleanly around (cx, cy)
  return {
    x: cx + hx * scale,
    y: cy + (hy - 2.2) * scale,
  };
}

/**
 * Samples a symmetrical 6-fold dendritic crystal snowflake into crisp luminous dots.
 */
export function buildSnowflakePoints(
  cx: number,
  cy: number,
  radius: number,
  color: string,
  rotOffset = 0,
  detail: 'full' | 'compact' = 'full',
): MagicPoint[] {
  const pts: MagicPoint[] = [];
  const mainSteps = detail === 'full' ? 7 : 5;

  // Center jewel
  pts.push({ x: cx, y: cy, color: '#fffbfd', size: 2.8, phase: 0 });

  for (let arm = 0; arm < 6; arm++) {
    const ang = rotOffset + (arm * Math.PI) / 3;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const perpX = -sinA;
    const perpY = cosA;

    for (let s = 1; s <= mainSteps; s++) {
      const f = s / mainSteps;
      const dist = f * radius;
      pts.push({
        x: cx + cosA * dist,
        y: cy + sinA * dist,
        color: s === mainSteps ? '#ffe8b8' : color,
        size: s === mainSteps ? 2.1 : 1.7,
        phase: arm * 0.7 + f * 2.2,
      });
    }

    // Two symmetric chevron branches on each arm for unmistakable snowflake silhouette
    const branches = detail === 'full' ? [0.46, 0.72] : [0.58];
    for (const bf of branches) {
      const bx = cx + cosA * radius * bf;
      const by = cy + sinA * radius * bf;
      const branchLen = radius * (bf < 0.6 ? 0.34 : 0.24);
      const branchSteps = detail === 'full' ? 3 : 2;
      for (const side of [-1, 1]) {
        for (let b = 1; b <= branchSteps; b++) {
          const u = b / branchSteps;
          const forward = u * branchLen * 0.56;
          const outward = side * u * branchLen * 0.82;
          pts.push({
            x: bx + cosA * forward + perpX * outward,
            y: by + sinA * forward + perpY * outward,
            color: b === branchSteps ? '#fff8fd' : color,
            size: 1.5,
            phase: arm * 0.6 + bf * 3 + b * 0.2,
          });
        }
      }
    }
  }

  return pts;
}

/**
 * Builds crisp outline + ribbon + bow particle coordinates for a floating Christmas gift box.
 */
function buildGiftBoxMagicPoints(cx: number, cy: number, size: number): MagicPoint[] {
  const pts: MagicPoint[] = [];
  const half = size * 0.5;
  const lidH = size * 0.24;
  const boxTop = cy - half + lidH;
  const boxBot = cy + half;
  const boxLeft = cx - half;
  const boxRight = cx + half;

  const pushLine = (x0: number, y0: number, x1: number, y1: number, n: number, color: string, sz = 2.0) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push({
        x: lerp(x0, x1, t),
        y: lerp(y0, y1, t),
        color,
        size: sz,
        phase: (pts.length * 0.17) % (Math.PI * 2),
      });
    }
  };

  // Gift body outer contour (rose-blush & pearl)
  pushLine(boxLeft, boxTop, boxRight, boxTop, 10, '#ffb8d8');
  pushLine(boxRight, boxTop, boxRight, boxBot, 10, '#ff9ec8');
  pushLine(boxRight, boxBot, boxLeft, boxBot, 10, '#ffb8d8');
  pushLine(boxLeft, boxBot, boxLeft, boxTop, 10, '#ff9ec8');

  // Slightly wider gift lid
  const lidPad = size * 0.08;
  const lidTop = cy - half;
  pushLine(boxLeft - lidPad, lidTop, boxRight + lidPad, lidTop, 11, '#fff8fc', 2.2);
  pushLine(boxRight + lidPad, lidTop, boxRight + lidPad, boxTop, 3, '#ffd8eb', 2.0);
  pushLine(boxLeft - lidPad, lidTop, boxLeft - lidPad, boxTop, 3, '#ffd8eb', 2.0);

  // Champagne-gold vertical & horizontal satin ribbons
  pushLine(cx, lidTop, cx, boxBot, 12, '#ffe494', 2.3);
  pushLine(boxLeft, (boxTop + boxBot) * 0.52, boxRight, (boxTop + boxBot) * 0.52, 10, '#ffe494', 2.1);

  // Symmetrical bow loops on top
  const loopSteps = 12;
  for (const dir of [-1, 1]) {
    for (let i = 0; i <= loopSteps; i++) {
      const ang = (i / loopSteps) * Math.PI * 2;
      const lx = cx + dir * size * 0.19 + Math.cos(ang) * size * 0.17;
      const ly = lidTop - size * 0.13 + Math.sin(ang) * size * 0.1;
      pts.push({
        x: lx,
        y: ly,
        color: i % 3 === 0 ? '#fff9e6' : '#ffe494',
        size: 1.9,
        phase: ang + dir,
      });
    }
  }

  return pts;
}

/**
 * Builds a refined circular Christmas wreath with bow & tiny berry accents.
 */
function buildWreathMagicPoints(cx: number, cy: number, radius: number): MagicPoint[] {
  const pts: MagicPoint[] = [];
  const ringCount = 34;

  // Dual delicate concentric evergreen/pearl-gold rings
  for (let i = 0; i < ringCount; i++) {
    const ang = (i / ringCount) * Math.PI * 2 - Math.PI / 2;
    const wave = Math.sin(ang * 12) * radius * 0.08;
    const rOuter = radius + wave;
    const rInner = radius * 0.72 - wave * 0.5;
    pts.push({
      x: cx + Math.cos(ang) * rOuter,
      y: cy + Math.sin(ang) * rOuter,
      color: i % 5 === 0 ? '#fff8fc' : i % 2 === 0 ? '#3eb87a' : '#28935f',
      size: i % 5 === 0 ? 2.1 : 2.0,
      phase: ang,
    });
    if (i % 2 === 0) {
      pts.push({
        x: cx + Math.cos(ang) * rInner,
        y: cy + Math.sin(ang) * rInner,
        color: i % 4 === 0 ? '#ffe494' : '#7ae0ad',
        size: 1.6,
        phase: ang + 0.5,
      });
    }
  }

  // Subtle holly berry accent triplets around the circle
  for (let b = 0; b < 6; b++) {
    const ang = (b / 6) * Math.PI * 2 + 0.3;
    const bx = cx + Math.cos(ang) * radius * 0.87;
    const by = cy + Math.sin(ang) * radius * 0.87;
    pts.push({ x: bx, y: by, color: '#ff5276', size: 2.5, phase: b });
  }

  // Delicate pastel-rose bow & ribbon tails perched at the bottom of the wreath
  const bowY = cy + radius * 0.94;
  for (const dir of [-1, 1]) {
    for (let i = 0; i <= 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      pts.push({
        x: cx + dir * radius * 0.25 + Math.cos(a) * radius * 0.22,
        y: bowY + Math.sin(a) * radius * 0.13,
        color: '#ff6d99',
        size: 2.0,
        phase: a,
      });
    }
    for (let t = 1; t <= 5; t++) {
      pts.push({
        x: cx + dir * radius * (0.06 + t * 0.045),
        y: bowY + t * radius * 0.085,
        color: t === 5 ? '#ffe494' : '#ff8fb3',
        size: 1.8,
        phase: t * 0.4,
      });
    }
  }

  return pts;
}

/**
 * Computes all deterministic positions & point geometry for the opening magic shows
 * and the Giant Light Heart finale, balanced cleanly for both desktop and mobile.
 */
export function buildIntroMagicLayout(comp: RoomComposition): IntroMagicLayout {
  const { width, height, isMobile } = comp;
  const detail: 'full' | 'compact' = isMobile ? 'compact' : 'full';
  const rng = createRng(20261225);

  // 1. Three balanced symmetrical snowflakes orbiting the awakening spark
  const snowflakes: SnowflakeShow[] = [
    {
      cx: width * (isMobile ? 0.24 : 0.26),
      cy: height * (isMobile ? 0.27 : 0.28),
      radius: isMobile ? 28 : 42,
      startAt: INTRO_MAGIC_MARKS.SNOWFLAKE_START,
      endAt: INTRO_MAGIC_MARKS.SNOWFLAKE_END - 0.35,
      color: '#fff8fd',
      rot: 0.15,
      points: [],
    },
    {
      cx: width * (isMobile ? 0.76 : 0.74),
      cy: height * (isMobile ? 0.25 : 0.26),
      radius: isMobile ? 25 : 38,
      startAt: INTRO_MAGIC_MARKS.SNOWFLAKE_START + 0.35,
      endAt: INTRO_MAGIC_MARKS.SNOWFLAKE_END - 0.1,
      color: '#ffc8e2',
      rot: -0.25,
      points: [],
    },
    {
      cx: width * (isMobile ? 0.52 : 0.5),
      cy: height * (isMobile ? 0.18 : 0.21),
      radius: isMobile ? 20 : 30,
      startAt: INTRO_MAGIC_MARKS.SNOWFLAKE_START + 0.65,
      endAt: INTRO_MAGIC_MARKS.SNOWFLAKE_END,
      color: '#ffe8b8',
      rot: 0.52,
      points: [],
    },
  ];
  for (const sf of snowflakes) {
    sf.points = buildSnowflakePoints(sf.cx, sf.cy, sf.radius, sf.color, sf.rot, detail);
  }

  // 2. Upper-sky 7-star constellation with delicate connecting lines
  const starDefs = [
    { fx: isMobile ? 0.12 : 0.16, fy: 0.15, sz: 3.1, c: '#fff8fc' },
    { fx: isMobile ? 0.27 : 0.25, fy: 0.1, sz: 2.8, c: '#ffe494' },
    { fx: isMobile ? 0.43 : 0.36, fy: 0.13, sz: 3.3, c: '#fff8fc' },
    { fx: isMobile ? 0.54 : 0.48, fy: 0.08, sz: 2.6, c: '#ffc4e0' },
    { fx: isMobile ? 0.68 : 0.61, fy: 0.12, sz: 3.4, c: '#ffe494' },
    { fx: isMobile ? 0.81 : 0.74, fy: 0.09, sz: 2.7, c: '#fff8fc' },
    { fx: isMobile ? 0.9 : 0.84, fy: 0.16, sz: 3.0, c: '#ffc4e0' },
  ];
  const constellation: ConstellationShow = {
    stars: starDefs.map((s, idx) => ({
      x: width * s.fx,
      y: height * s.fy,
      size: s.sz,
      color: s.c,
      appearAt: INTRO_MAGIC_MARKS.CONSTELLATION_START + idx * 0.16,
      phase: idx * 1.1,
    })),
    edges: [
      { from: 0, to: 1, appearAt: INTRO_MAGIC_MARKS.CONSTELLATION_START + 0.2 },
      { from: 1, to: 2, appearAt: INTRO_MAGIC_MARKS.CONSTELLATION_START + 0.38 },
      { from: 2, to: 3, appearAt: INTRO_MAGIC_MARKS.CONSTELLATION_START + 0.56 },
      { from: 3, to: 4, appearAt: INTRO_MAGIC_MARKS.CONSTELLATION_START + 0.74 },
      { from: 4, to: 5, appearAt: INTRO_MAGIC_MARKS.CONSTELLATION_START + 0.92 },
      { from: 5, to: 6, appearAt: INTRO_MAGIC_MARKS.CONSTELLATION_START + 1.1 },
    ],
  };

  // Shooting star sweeping smoothly across the upper night sky
  const shootingStar = {
    from: { x: width * 0.08, y: height * 0.11 },
    control: { x: width * 0.48, y: height * 0.03 },
    to: { x: width * 0.94, y: height * 0.26 },
  };

  // 3. Particle Christmas Gift Box in open right foreground (before tree fills in)
  const giftCx = comp.starPos.x;
  const giftCy = comp.treeBaseY - comp.treeH * 0.38;
  const giftSize = isMobile ? 64 : 88;
  const giftBox = {
    cx: giftCx,
    cy: giftCy,
    size: giftSize,
    points: buildGiftBoxMagicPoints(giftCx, giftCy, giftSize),
  };

  // 4. Delicate Wreath with bow above the mantel zone
  const wreathCx = comp.wreathPos.x;
  const wreathCy = comp.wreathPos.y;
  const wreathRadius = Math.max(24, comp.wreathR * 1.15);
  const wreath = {
    cx: wreathCx,
    cy: wreathCy,
    radius: wreathRadius,
    points: buildWreathMagicPoints(wreathCx, wreathCy, wreathRadius),
  };

  // 5. Small particle heart floating in the center space right before Merry Christmas writes out
  const smallCx = isMobile ? width * 0.5 : (comp.fireplaceCenterX + comp.starPos.x) * 0.5;
  const smallCy = isMobile ? height * 0.38 : height * 0.36;
  const smallScale = isMobile ? 2.5 : 3.4;
  const smallPoints: MagicPoint[] = [];
  const smallCount = isMobile ? 38 : 54;
  for (let i = 0; i < smallCount; i++) {
    const u = (i / smallCount) * Math.PI * 2;
    const pt = sampleHeartPoint(u, smallScale, smallCx, smallCy);
    smallPoints.push({
      x: pt.x,
      y: pt.y,
      color: i % 3 === 0 ? '#fff8fc' : i % 3 === 1 ? '#ffb8d8' : '#ffe494',
      size: i % 4 === 0 ? 2.4 : 1.9,
      phase: u,
    });
  }

  // 6. FINAL MAGIC MOMENT — Giant Light Heart balanced cleanly below Merry Christmas & right of portrait
  const giantCx = width * (isMobile ? 0.5 : 0.52);
  const giantCy = height * (isMobile ? 0.525 : 0.53);
  const giantScale = isMobile
    ? Math.min((width * 0.78) / 32, (height * 0.44) / 29)
    : Math.min((width * 0.48) / 32, (height * 0.61) / 29);

  const outlineCount = isMobile ? 120 : 180;
  const outline: Vec2[] = [];
  for (let i = 0; i <= outlineCount; i++) {
    const u = (i / outlineCount) * Math.PI * 2;
    outline.push(sampleHeartPoint(u, giantScale, giantCx, giantCy));
  }

  // Deterministic luminous particles that break off and drift skyward when the giant heart dissolves
  const dissolveCount = isMobile ? 76 : 128;
  const palette = ['#fffbfd', '#ffb8d8', '#ffe49c', '#ffd6ea', '#ffffff'];
  const dissolveSeeds = Array.from({ length: dissolveCount }, (_, i) => {
    const u = (i / dissolveCount) * Math.PI * 2 + (rng() - 0.5) * 0.06;
    const pt = sampleHeartPoint(u, giantScale, giantCx, giantCy);
    const dx = pt.x - giantCx;
    const outDir = dx === 0 ? (rng() - 0.5) : dx / Math.max(20, Math.abs(dx));
    return {
      x: pt.x + (rng() - 0.5) * 4,
      y: pt.y + (rng() - 0.5) * 4,
      vx: outDir * (14 + rng() * 34) + (rng() - 0.5) * 18,
      vy: -(28 + rng() * 68),
      size: 1.5 + rng() * 2.2,
      color: palette[i % palette.length],
      phase: rng() * Math.PI * 2,
      driftDelay: rng() * 0.24,
    };
  });

  return {
    snowflakes,
    constellation,
    shootingStar,
    giftBox,
    wreath,
    smallHeart: { cx: smallCx, cy: smallCy, scale: smallScale, points: smallPoints },
    giantHeart: { cx: giantCx, cy: giantCy, scale: giantScale, outline, dissolveSeeds },
  };
}

// Precomputed 240-step smooth C1 cumulative progress lookup table implementing:
// Fast launch -> slow right curve -> fast diagonal -> slow bottom tip -> surging rise -> gentle close
const RHYTHM_SAMPLES = 240;
const RHYTHM_SPEED_LUT = new Float32Array(RHYTHM_SAMPLES + 1);
const RHYTHM_PROGRESS_LUT = new Float32Array(RHYTHM_SAMPLES + 1);

function rawHeartBeatSpeed(t: number): number {
  const g = (center: number, width: number, amp: number) => {
    const d = (t - center) / width;
    return amp * Math.exp(-d * d);
  };
  // Base calm glide + deliberate fast beats (0.09, 0.41, 0.74) & poised gentle dips (0.25, 0.56, 0.96)
  return (
    0.34 +
    g(0.08, 0.085, 1.38) + // 1. Fast surprise launch
    g(0.41, 0.095, 1.48) + // 3. Energetic straight right sweep
    g(0.75, 0.115, 1.66) - // 5. Exhilarating upward surge
    g(0.25, 0.075, 0.12) - // 2. Soft curve pause
    g(0.56, 0.07, 0.14) - // 4. Poised bottom-tip breath
    g(0.98, 0.09, 0.18) // 6. Gentle artist's finish
  );
}

(() => {
  let maxSpd = 0;
  let accum = 0;
  RHYTHM_PROGRESS_LUT[0] = 0;
  for (let i = 0; i <= RHYTHM_SAMPLES; i++) {
    const t = i / RHYTHM_SAMPLES;
    const spd = Math.max(0.16, rawHeartBeatSpeed(t));
    RHYTHM_SPEED_LUT[i] = spd;
    if (spd > maxSpd) maxSpd = spd;
    if (i > 0) {
      accum += (RHYTHM_SPEED_LUT[i - 1] + spd) * 0.5;
      RHYTHM_PROGRESS_LUT[i] = accum;
    }
  }
  const total = Math.max(1e-6, accum);
  for (let i = 0; i <= RHYTHM_SAMPLES; i++) {
    RHYTHM_PROGRESS_LUT[i] /= total;
    RHYTHM_SPEED_LUT[i] = clamp01((RHYTHM_SPEED_LUT[i] - 0.16) / Math.max(1e-6, maxSpd - 0.16));
  }
})();

/**
 * Evaluates the artistic rhythmic timing of the single light stroke along the Giant Heart.
 * Returns monotonic outline progress [0..1], normalized instantaneous speed [0..1],
 * and dynamic trailing tail length [0.055..0.26] proportional to speed.
 */
export function evaluateHeartDrawRhythm(tNorm: number): {
  progress: number;
  speed: number;
  tailFraction: number;
} {
  const clamped = clamp01(tNorm);
  const f = clamped * RHYTHM_SAMPLES;
  const i0 = Math.min(RHYTHM_SAMPLES, Math.floor(f));
  const i1 = Math.min(RHYTHM_SAMPLES, i0 + 1);
  const frac = f - i0;
  const progress = lerp(RHYTHM_PROGRESS_LUT[i0], RHYTHM_PROGRESS_LUT[i1], frac);
  const speed = lerp(RHYTHM_SPEED_LUT[i0], RHYTHM_SPEED_LUT[i1], frac);
  // Short, delicate tail when slowing; long, dramatic streaming tail when surging
  const tailFraction = lerp(0.055, 0.25, easeInOutSine(speed));
  return { progress, speed, tailFraction };
}

/**
 * Pure helper computing the Giant Light Heart animation phase at any elapsed second.
 */
export function resolveGiantHeartPhase(elapsed: number): {
  active: boolean;
  phase: 'idle' | 'approach' | 'draw' | 'flash' | 'dissolve' | 'done';
  approachProgress: number;
  drawProgress: number;
  drawSpeed: number;
  tailFraction: number;
  flashStrength: number;
  dissolveProgress: number;
} {
  const M = INTRO_MAGIC_MARKS;
  if (elapsed < M.GIANT_HEART_START) {
    return {
      active: false,
      phase: 'idle',
      approachProgress: 0,
      drawProgress: 0,
      drawSpeed: 0,
      tailFraction: 0.06,
      flashStrength: 0,
      dissolveProgress: 0,
    };
  }
  if (elapsed > M.GIANT_HEART_END) {
    return {
      active: false,
      phase: 'done',
      approachProgress: 1,
      drawProgress: 1,
      drawSpeed: 0,
      tailFraction: 0.06,
      flashStrength: 0,
      dissolveProgress: 1,
    };
  }

  if (elapsed < M.GIANT_HEART_APPROACH_END) {
    return {
      active: true,
      phase: 'approach',
      approachProgress: easeOutCubic(
        clamp01((elapsed - M.GIANT_HEART_START) / (M.GIANT_HEART_APPROACH_END - M.GIANT_HEART_START)),
      ),
      drawProgress: 0,
      drawSpeed: 0.9,
      tailFraction: 0.22,
      flashStrength: 0,
      dissolveProgress: 0,
    };
  }

  if (elapsed < M.GIANT_HEART_DRAW_END) {
    const tNorm = clamp01(
      (elapsed - M.GIANT_HEART_APPROACH_END) /
        (M.GIANT_HEART_DRAW_END - M.GIANT_HEART_APPROACH_END),
    );
    const rhythm = evaluateHeartDrawRhythm(tNorm);
    return {
      active: true,
      phase: 'draw',
      approachProgress: 1,
      drawProgress: rhythm.progress,
      drawSpeed: rhythm.speed,
      tailFraction: rhythm.tailFraction,
      flashStrength: 0,
      dissolveProgress: 0,
    };
  }

  if (elapsed < M.GIANT_HEART_FLASH_END) {
    const f = clamp01(
      (elapsed - M.GIANT_HEART_DRAW_END) / (M.GIANT_HEART_FLASH_END - M.GIANT_HEART_DRAW_END),
    );
    return {
      active: true,
      phase: 'flash',
      approachProgress: 1,
      drawProgress: 1,
      drawSpeed: 0.25,
      tailFraction: 0.06,
      flashStrength: Math.sin(f * Math.PI),
      dissolveProgress: 0,
    };
  }

  const d = clamp01(
    (elapsed - M.GIANT_HEART_FLASH_END) / (M.GIANT_HEART_END - M.GIANT_HEART_FLASH_END),
  );
  return {
    active: true,
    phase: 'dissolve',
    approachProgress: 1,
    drawProgress: 1,
    drawSpeed: 0,
    tailFraction: 0.05,
    flashStrength: Math.max(0, 1 - smoothstep(0, 0.35, d)) * 0.4,
    dissolveProgress: d,
  };
}
