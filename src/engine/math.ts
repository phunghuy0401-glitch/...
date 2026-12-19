export interface Vec2 {
  x: number;
  y: number;
}

export interface TimedWaypoint {
  t: number;
  x: number;
  y: number;
}

export interface QualityProfile {
  tier: 'low' | 'mobile' | 'desktop';
  /** Multiplier applied to procedural shape particle counts (0.45 - 1.0) */
  density: number;
  /** Ambient drifting snowflakes & glowing petals */
  ambientSnowCount: number;
  /** Soft foreground bokeh petals/sparkles */
  foregroundBokehCount: number;
  /** Distant sky stars */
  skyStarCount: number;
  /** Max pixel ratio cap to protect mobile GPU/battery */
  maxDpr: number;
  /** Whether continuous glow halos are full strength */
  richGlow: boolean;
  /** Reduced motion flag */
  reducedMotion: boolean;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

export function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

export function easeOutQuart(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u * u;
}

export function easeOutBack(t: number, overshoot = 1.45): number {
  const c3 = overshoot + 1;
  const u = clamp01(t) - 1;
  return 1 + c3 * u * u * u + overshoot * u * u;
}

/** Deterministic PRNG (Mulberry32) so particle layouts stay balanced and reproducible */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Evaluates a Catmull-Rom spline along time-stamped 2D waypoints.
 * Inspired directly by the smooth magical spark flight path in noel.mp4.
 */
export function evaluateCatmullRom(
  waypoints: readonly TimedWaypoint[],
  time: number,
): Vec2 {
  const count = waypoints.length;
  if (count === 0) return { x: 0.5, y: 0.5 };
  if (count === 1 || time <= waypoints[0].t) {
    return { x: waypoints[0].x, y: waypoints[0].y };
  }
  const last = waypoints[count - 1];
  if (time >= last.t) {
    return { x: last.x, y: last.y };
  }

  let seg = 0;
  for (let i = 0; i < count - 1; i++) {
    if (time >= waypoints[i].t && time <= waypoints[i + 1].t) {
      seg = i;
      break;
    }
  }

  const p0 = waypoints[Math.max(0, seg - 1)];
  const p1 = waypoints[seg];
  const p2 = waypoints[seg + 1];
  const p3 = waypoints[Math.min(count - 1, seg + 2)];

  const span = p2.t - p1.t;
  const u = span > 0 ? clamp01((time - p1.t) / span) : 0;
  const u2 = u * u;
  const u3 = u2 * u;

  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * u +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);

  const y =
    0.5 *
    (2 * p1.y +
      (-p0.y + p2.y) * u +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3);

  return { x, y };
}

/** Evaluates a cubic Bézier curve at parameter t in [0, 1] */
export function cubicBezier(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  t: number,
): Vec2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

/** Adaptive performance profile for desktop, mobile, low-power, and reduced motion */
export function computeQualityProfile(params: {
  width: number;
  height: number;
  hardwareConcurrency?: number;
  devicePixelRatio?: number;
  reducedMotion?: boolean;
}): QualityProfile {
  const {
    width,
    height,
    hardwareConcurrency = 4,
    devicePixelRatio = 1,
    reducedMotion = false,
  } = params;

  const isPortraitOrSmall = width < 768 || width * height < 520_000;
  const isLowPower = hardwareConcurrency <= 2;

  if (reducedMotion) {
    return {
      tier: 'low',
      density: 0.55,
      ambientSnowCount: 36,
      foregroundBokehCount: 10,
      skyStarCount: 45,
      maxDpr: Math.min(devicePixelRatio, 1.5),
      richGlow: true,
      reducedMotion: true,
    };
  }

  if (isLowPower || (isPortraitOrSmall && width < 420)) {
    return {
      tier: 'mobile',
      density: 0.62,
      ambientSnowCount: 58,
      foregroundBokehCount: 14,
      skyStarCount: 65,
      maxDpr: Math.min(devicePixelRatio, 1.75),
      richGlow: true,
      reducedMotion: false,
    };
  }

  if (isPortraitOrSmall) {
    return {
      tier: 'mobile',
      density: 0.74,
      ambientSnowCount: 72,
      foregroundBokehCount: 18,
      skyStarCount: 80,
      maxDpr: Math.min(devicePixelRatio, 2),
      richGlow: true,
      reducedMotion: false,
    };
  }

  return {
    tier: 'desktop',
    density: 1.0,
    ambientSnowCount: 115,
    foregroundBokehCount: 26,
    skyStarCount: 115,
    maxDpr: Math.min(devicePixelRatio, 2),
    richGlow: true,
    reducedMotion: false,
  };
}
