import {
  type TimedWaypoint,
  type Vec2,
  clamp01,
  createRng,
  lerp,
} from './math';

export type ObjectMotionKind = 'rise' | 'sweep' | 'drop' | 'spin' | 'pop' | 'hop' | 'letter';

export type SweepDirection = 'up' | 'down' | 'right' | 'radial';

export interface SceneDot {
  /** Destination coordinates in viewport CSS pixels */
  tx: number;
  ty: number;
  /** Object anchor center (used for rise/pop/spin/drop entrance animation) */
  ax: number;
  ay: number;
  /** Pre-formatted crisp RGB color string */
  color: string;
  /** Base dot size in CSS px */
  size: number;
  /** Exact second when this dot begins materializing */
  appearAt: number;
  /** Entrance motion style */
  motion: ObjectMotionKind;
  /** Object start time (for coordinated object-level bounce/spin/drop) */
  objStart: number;
  /** Approximate time when this object finishes materializing (triggers subtle light wave) */
  completeAt: number;
  /** Semantic group for live animations (twinkle, flicker, convergence) */
  group:
    | 'window'
    | 'fireplace'
    | 'garland'
    | 'stocking'
    | 'wreath'
    | 'candle'
    | 'rug'
    | 'cat'
    | 'tree'
    | 'gift'
    | 'greeting';
  /** Twinkle/shimmer phase */
  phase: number;
  /** Whether dot is a bright light accent (fairy bulb / ornament / star) */
  isLight: boolean;
  /** Whether dot lies along an object's outer silhouette edge for sharper readability */
  isEdge: boolean;
  /** Subtle depth opacity multiplier (keeps secondary fills calm while contours pop) */
  weight: number;
}

export interface TreeBulb {
  x: number;
  y: number;
  color: string;
  appearAt: number;
  phase: number;
  size: number;
  kind: 'bauble' | 'fairy' | 'wreath';
  /** Alternating wave index so lights twinkle in graceful staggered rhythms */
  waveGroup: number;
}

export interface FlameAnchor {
  x: number;
  y: number;
  appearAt: number;
  scale: number;
  kind: 'hearth' | 'candle';
}

export interface RoomComposition {
  width: number;
  height: number;
  isMobile: boolean;
  /** Virtual room bounding box in viewport CSS pixels */
  roomLeft: number;
  roomTop: number;
  roomW: number;
  roomH: number;
  /** Key landmark positions in viewport CSS pixels */
  sparkOrigin: Vec2;
  hearthFirePos: Vec2;
  mantelY: number;
  fireplaceCenterX: number;
  fireplaceW: number;
  fireplaceH: number;
  wreathPos: Vec2;
  wreathR: number;
  starPos: Vec2;
  treeBaseY: number;
  treeH: number;
  treeHalfW: number;
  windowRect: { x: number; y: number; w: number; h: number } | null;
  greetingY: number;
  greetingW: number;
  envelopeCenter: Vec2;
}

export interface BuiltChristmasWorld {
  composition: RoomComposition;
  dots: SceneDot[];
  bulbs: TreeBulb[];
  flames: FlameAnchor[];
  sparkPath: TimedWaypoint[];
  /** Gentle light ribbon paths draped across the tree tiers & garland for traveling glints */
  lightRibbons: Vec2[][];
}

/**
 * Computes crisp, balanced, non-overlapping room proportions for both desktop (1440x900)
 * and mobile portrait (390x844) so every iconic Christmas element reads immediately.
 */
export function computeRoomComposition(width: number, height: number): RoomComposition {
  const safeW = Math.max(320, width);
  const safeH = Math.max(480, height);
  const isMobile = safeW < 768 || safeH / safeW > 1.15;

  if (isMobile) {
    const roomW = Math.min(safeW * 0.94, 420);
    const roomH = Math.min(safeH * 0.69, 570);
    const roomLeft = (safeW - roomW) * 0.5;
    const roomTop = safeH * 0.155;

    const fireplaceW = roomW * 0.48;
    const fireplaceH = roomH * 0.43;
    const fireplaceCenterX = roomLeft + roomW * 0.285;
    const floorY = roomTop + roomH * 0.875;
    const mantelY = floorY - fireplaceH;

    const treeH = roomH * 0.62;
    const treeHalfW = roomW * 0.235;
    const treeX = roomLeft + roomW * 0.76;
    const starPos = { x: treeX, y: floorY - treeH };

    return {
      width: safeW,
      height: safeH,
      isMobile: true,
      roomLeft,
      roomTop,
      roomW,
      roomH,
      sparkOrigin: { x: safeW * 0.5, y: safeH * 0.52 },
      hearthFirePos: { x: fireplaceCenterX, y: floorY - fireplaceH * 0.24 },
      mantelY,
      fireplaceCenterX,
      fireplaceW,
      fireplaceH,
      wreathPos: { x: fireplaceCenterX, y: mantelY - roomH * 0.128 },
      wreathR: Math.max(25, Math.min(34, roomW * 0.086)),
      starPos,
      treeBaseY: floorY,
      treeH,
      treeHalfW,
      windowRect: {
        x: roomLeft + roomW * 0.02,
        y: roomTop + roomH * 0.03,
        w: roomW * 0.175,
        h: roomH * 0.175,
      },
      greetingY: safeH * 0.112,
      greetingW: safeW * 0.88,
      envelopeCenter: { x: safeW * 0.5, y: safeH * 0.5 },
    };
  }

  // Desktop 16:10 / 16:9 cozy panoramic Pink Christmas room
  const roomW = Math.min(safeW * 0.85, 1160);
  const roomH = Math.min(safeH * 0.73, 660);
  const roomLeft = (safeW - roomW) * 0.5;
  const roomTop = safeH * 0.17;
  const floorY = roomTop + roomH * 0.88;

  const fireplaceW = roomW * 0.355;
  const fireplaceH = roomH * 0.51;
  const fireplaceCenterX = roomLeft + roomW * 0.455;
  const mantelY = floorY - fireplaceH;

  const treeH = roomH * 0.71;
  const treeHalfW = roomW * 0.165;
  const treeX = roomLeft + roomW * 0.825;
  const starPos = { x: treeX, y: floorY - treeH };

  return {
    width: safeW,
    height: safeH,
    isMobile: false,
    roomLeft,
    roomTop,
    roomW,
    roomH,
    sparkOrigin: { x: fireplaceCenterX, y: floorY - fireplaceH * 0.26 },
    hearthFirePos: { x: fireplaceCenterX, y: floorY - fireplaceH * 0.24 },
    mantelY,
    fireplaceCenterX,
    fireplaceW,
    fireplaceH,
    wreathPos: { x: fireplaceCenterX, y: mantelY - roomH * 0.165 },
    wreathR: Math.max(38, Math.min(56, roomH * 0.088)),
    starPos,
    treeBaseY: floorY,
    treeH,
    treeHalfW,
    windowRect: {
      x: roomLeft + roomW * 0.035,
      y: roomTop + roomH * 0.12,
      w: roomW * 0.17,
      h: roomH * 0.33,
    },
    greetingY: safeH * 0.1,
    greetingW: Math.min(safeW * 0.68, 760),
    envelopeCenter: { x: safeW * 0.5, y: safeH * 0.5 },
  };
}

/**
 * Smooth Catmull-Rom flight path where the spark wakes in the dark and visits
 * each Christmas object right as it lights up and materializes!
 */
export function buildRoomSparkPath(comp: RoomComposition): TimedWaypoint[] {
  const {
    hearthFirePos,
    mantelY,
    fireplaceCenterX,
    fireplaceW,
    wreathPos,
    starPos,
    treeBaseY,
    treeHalfW,
    windowRect,
    greetingY,
    greetingW,
    width,
    height,
    isMobile,
  } = comp;

  const greetLeft = width * 0.5 - greetingW * 0.42;
  const greetRight = width * 0.5 + greetingW * 0.42;
  // Route the spark gracefully outside the right rim of the portrait frame — never across her face
  const portraitEdge = windowRect
    ? {
        x: windowRect.x + windowRect.w + (isMobile ? 18 : 26),
        y: windowRect.y + windowRect.h * 0.58,
      }
    : { x: width * 0.28, y: height * 0.35 };

  return [
    // 1. Quiet dark space — single breathing spark awakens
    { t: 0.0, x: width * 0.5, y: height * 0.52 },
    { t: 1.5, x: width * 0.5, y: height * 0.5 },
    { t: 2.1, x: width * 0.46, y: height * 0.46 },

    // 2. Spark leaps into the hearth, igniting the fireplace!
    { t: 2.65, x: hearthFirePos.x, y: hearthFirePos.y },
    { t: 3.4, x: fireplaceCenterX - fireplaceW * 0.34, y: mantelY },
    { t: 4.1, x: fireplaceCenterX + fireplaceW * 0.34, y: mantelY },

    // 3. Spark sweeps the stockings & spins the wreath with its berry bow!
    { t: 4.8, x: fireplaceCenterX - fireplaceW * 0.24, y: mantelY + 34 },
    { t: 5.5, x: fireplaceCenterX + fireplaceW * 0.24, y: mantelY + 34 },
    { t: 6.15, x: wreathPos.x, y: wreathPos.y },

    // 4. Spark lights the mantel candles & glides politely outside trangg's frame + cozy rug/cat
    { t: 6.85, x: fireplaceCenterX - fireplaceW * 0.42, y: mantelY - 26 },
    { t: 7.45, x: portraitEdge.x, y: portraitEdge.y },
    { t: 8.05, x: fireplaceCenterX - fireplaceW * 0.28, y: treeBaseY + 12 },

    // 5. Spark zooms to the Christmas Tree — lights up the Star and spirals down the pine boughs!
    { t: 8.7, x: starPos.x, y: starPos.y },
    { t: 9.4, x: starPos.x + treeHalfW * 0.48, y: lerp(starPos.y, treeBaseY, 0.34) },
    { t: 10.1, x: starPos.x - treeHalfW * 0.72, y: lerp(starPos.y, treeBaseY, 0.64) },
    { t: 10.8, x: starPos.x + treeHalfW * 0.85, y: lerp(starPos.y, treeBaseY, 0.88) },
    { t: 11.4, x: starPos.x - treeHalfW * 0.15, y: treeBaseY - 12 },

    // 6. Spark dances across the night sky writing crisp "Merry Christmas"
    { t: 12.0, x: greetLeft, y: greetingY + 4 },
    { t: 12.85, x: lerp(greetLeft, greetRight, 0.38), y: greetingY - 8 },
    { t: 13.6, x: lerp(greetLeft, greetRight, 0.74), y: greetingY + 5 },
    { t: 14.3, x: greetRight, y: greetingY - 3 },

    // 7. Spark glides back down gracefully to hover as the invitation star
    { t: 15.2, x: starPos.x, y: starPos.y },
    { t: 16.2, x: width * 0.5, y: height * (isMobile ? 0.84 : 0.83) },
  ];
}

/**
 * Contour-aware pixel-particle sampler:
 * Paints a sculpted vector object onto an offscreen canvas, detects outer silhouette edges
 * vs interior fill pixels, and produces structured mosaic particles with sharper contour definition
 * and varied interior density for sculptural depth.
 */
function sampleLayerToDots(params: {
  width: number;
  height: number;
  step: number;
  offsetX: number;
  offsetY: number;
  anchorX: number;
  anchorY: number;
  objStart: number;
  sweepDur: number;
  direction: SweepDirection;
  motion: ObjectMotionKind;
  group: SceneDot['group'];
  dotSize: number;
  /** Optional 0..1 fill density for interior dots (edges always kept at 100% clarity) */
  interiorDensity?: number;
  /** Optional base opacity weight to keep secondary areas calm */
  baseWeight?: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  rng: () => number;
  lightDetector?: (r: number, g: number, b: number) => boolean;
}): SceneDot[] {
  if (typeof document === 'undefined') return [];

  const {
    width,
    height,
    step,
    offsetX,
    offsetY,
    anchorX,
    anchorY,
    objStart,
    sweepDur,
    direction,
    motion,
    group,
    dotSize,
    interiorDensity = 1.0,
    baseWeight = 1.0,
    draw,
    rng,
    lightDetector,
  } = params;

  const w = Math.max(12, Math.ceil(width));
  const h = Math.max(12, Math.ceil(height));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  draw(ctx, w, h);

  const img = ctx.getImageData(0, 0, w, h).data;
  const dots: SceneDot[] = [];
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxRad = Math.hypot(cx, cy) || 1;
  const completeAt = objStart + sweepDur + 0.14;

  const alphaAt = (px: number, py: number): number => {
    if (px < 0 || py < 0 || px >= w || py >= h) return 0;
    return img[(py * w + px) * 4 + 3];
  };

  for (let y = Math.floor(step * 0.5); y < h; y += step) {
    for (let x = Math.floor(step * 0.5); x < w; x += step) {
      const idx = (y * w + x) * 4;
      const a = img[idx + 3];
      if (a < 88) continue;

      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];

      // Contour detection: any sampled dot neighboring a transparent pixel is a crisp silhouette edge
      const isEdge =
        alphaAt(x - step, y) < 88 ||
        alphaAt(x + step, y) < 88 ||
        alphaAt(x, y - step) < 88 ||
        alphaAt(x, y + step) < 88;

      const isLight = lightDetector ? lightDetector(r, g, b) : false;

      // Interior dots can vary subtly in density/size while edges & highlights remain crisp
      if (!isEdge && !isLight && interiorDensity < 0.99 && rng() > interiorDensity) {
        continue;
      }

      let frac = 0;
      if (direction === 'up') {
        frac = 1 - y / h;
      } else if (direction === 'down') {
        frac = y / h;
      } else if (direction === 'right') {
        frac = x / w;
      } else {
        frac = Math.hypot(x - cx, y - cy) / maxRad;
      }

      const sizeFactor = isLight
        ? 1.18
        : isEdge
          ? 1.1
          : 0.84 + rng() * 0.18;

      const weight = isLight
        ? 1.0
        : isEdge
          ? Math.min(1, baseWeight * 1.08)
          : baseWeight * (0.86 + rng() * 0.14);

      dots.push({
        tx: offsetX + x,
        ty: offsetY + y,
        ax: anchorX,
        ay: anchorY,
        color: `rgb(${r},${g},${b})`,
        size: dotSize * sizeFactor,
        appearAt: objStart + clamp01(frac) * sweepDur + rng() * 0.07,
        motion,
        objStart,
        completeAt,
        group,
        phase: rng() * Math.PI * 2,
        isLight,
        isEdge,
        weight,
      });
    }
  }

  return dots;
}

/**
 * Pure non-DOM fallback metadata builder (used by unit tests in Node where document is absent)
 * combined with high-art contour-aware pixel-particle construction in the browser.
 */
export function buildChristmasWorld(
  width: number,
  height: number,
  greetingText: string,
  density = 1.0,
): BuiltChristmasWorld {
  const comp = computeRoomComposition(width, height);
  const sparkPath = buildRoomSparkPath(comp);
  const rng = createRng(20261225);

  const dots: SceneDot[] = [];
  const bulbs: TreeBulb[] = [];
  const flames: FlameAnchor[] = [];
  const lightRibbons: Vec2[][] = [];

  // Tiered sampling steps: finer hero grid for iconic silhouettes (tree, wreath, gifts, stockings, candles)
  // and slightly calmer architectural grid for broad background surfaces (brick surround, window).
  const archStep = comp.isMobile
    ? Math.max(5, Math.round(5.4 / Math.max(0.82, density)))
    : Math.max(6, Math.round(7.2 / Math.max(0.85, density)));
  const heroStep = comp.isMobile
    ? Math.max(4, Math.round(4.2 / Math.max(0.85, density)))
    : Math.max(5, Math.round(5.6 / Math.max(0.88, density)));

  const archDotSize = comp.isMobile ? 2.95 : 4.15;
  const heroDotSize = comp.isMobile ? 2.55 : 3.55;

  const {
    fireplaceCenterX,
    fireplaceW,
    fireplaceH,
    mantelY,
    wreathPos,
    wreathR,
    starPos,
    treeBaseY,
    treeH,
    treeHalfW,
    windowRect,
    greetingY,
    greetingW,
    isMobile,
  } = comp;

  const floorY = treeBaseY;

  // =========================================================================
  // 1. ARCHITECTURAL ROSE-BRICK FIREPLACE & STONE HEARTH (objStart: 2.55s)
  // =========================================================================
  const fpPad = 26;
  const fpLeft = fireplaceCenterX - fireplaceW * 0.5 - fpPad;
  const fpTop = mantelY - 16;
  const fpCanvasW = fireplaceW + fpPad * 2;
  const fpCanvasH = fireplaceH + 38;

  dots.push(
    ...sampleLayerToDots({
      width: fpCanvasW,
      height: fpCanvasH,
      step: archStep,
      offsetX: fpLeft,
      offsetY: fpTop,
      anchorX: fireplaceCenterX,
      anchorY: floorY,
      objStart: 2.55,
      sweepDur: 1.05,
      direction: 'up',
      motion: 'rise',
      group: 'fireplace',
      dotSize: archDotSize * 1.04,
      interiorDensity: 0.96,
      baseWeight: 0.98,
      rng,
      draw: (ctx, w) => {
        const mx = fpPad;
        const mw = fireplaceW;
        const my = 16;
        const mh = fireplaceH;

        // Warm mortar base behind brick courses
        ctx.fillStyle = '#ad5064';
        ctx.fillRect(mx + 6, my + 12, mw - 12, mh - 12);

        // Staggered warm rose-terracotta brick courses cleanly clipped inside the surround
        ctx.save();
        ctx.beginPath();
        ctx.rect(mx + 6, my + 12, mw - 12, mh - 12);
        ctx.clip();
        const brickH = Math.max(9, Math.round(mh / 14));
        const brickW = Math.max(18, Math.round(mw / 7));
        for (let row = 0; row * brickH < mh - 10; row++) {
          const y = my + 14 + row * brickH;
          const offset = row % 2 === 0 ? 0 : brickW * 0.5;
          for (let x = mx + 4 - offset; x < mx + mw - 4; x += brickW) {
            const shade = (row * 7 + Math.round(x)) % 3;
            ctx.fillStyle =
              shade === 0 ? '#e27c84' : shade === 1 ? '#cb6172' : '#f09798';
            ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 3);
          }
        }
        // Subtle vertical pilasters framing left & right edges of the fireplace
        ctx.fillStyle = 'rgba(255, 232, 238, 0.26)';
        ctx.fillRect(mx + 6, my + 14, isMobile ? 5 : 8, mh - 16);
        ctx.fillRect(mx + mw - (isMobile ? 11 : 14), my + 14, isMobile ? 5 : 8, mh - 16);
        ctx.restore();

        // Deep arched dark firebox cutout so the flickering hearth fire pops with dramatic contrast
        const archW = mw * 0.54;
        const archH = mh * 0.62;
        const archLeft = w * 0.5 - archW * 0.5;
        const archBot = my + mh;
        const archTop = archBot - archH;

        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.moveTo(archLeft, archBot + 2);
        ctx.lineTo(archLeft, archTop + archW * 0.36);
        ctx.quadraticCurveTo(archLeft, archTop, w * 0.5, archTop);
        ctx.quadraticCurveTo(archLeft + archW, archTop, archLeft + archW, archTop + archW * 0.36);
        ctx.lineTo(archLeft + archW, archBot + 2);
        ctx.closePath();
        ctx.fill();

        // Sculpted pearl-champagne stone arch molding around firebox
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = '#ffe2e8';
        ctx.lineWidth = isMobile ? 5 : 7;
        ctx.beginPath();
        ctx.moveTo(archLeft, archBot);
        ctx.lineTo(archLeft, archTop + archW * 0.36);
        ctx.quadraticCurveTo(archLeft, archTop, w * 0.5, archTop);
        ctx.quadraticCurveTo(archLeft + archW, archTop, archLeft + archW, archTop + archW * 0.36);
        ctx.lineTo(archLeft + archW, archBot);
        ctx.stroke();

        // Architectural stepped mantelpiece shelf (crisp highlight cap + warm blush frieze)
        const capH = isMobile ? 9 : 13;
        ctx.fillStyle = '#fff0f3';
        ctx.fillRect(mx - 12, my - 2, mw + 24, capH);
        ctx.fillStyle = '#e7a9ba';
        ctx.fillRect(mx - 5, my + capH - 2, mw + 10, isMobile ? 6 : 8);

        // Raised hearth stone plinth at floor level
        ctx.fillStyle = '#fce0e8';
        ctx.fillRect(mx - 16, my + mh - 4, mw + 32, isMobile ? 9 : 13);
        ctx.fillStyle = '#d998ad';
        ctx.fillRect(mx - 12, my + mh + (isMobile ? 5 : 9), mw + 24, isMobile ? 4 : 5);

        // Crossed firewood logs & glowing ember bed inside firebox
        ctx.save();
        ctx.translate(w * 0.5, archBot - 11);
        ctx.rotate(-0.12);
        ctx.fillStyle = '#7e3f3a';
        ctx.fillRect(-archW * 0.3, -4, archW * 0.6, 8);
        ctx.rotate(0.24);
        ctx.fillStyle = '#9c5247';
        ctx.fillRect(-archW * 0.26, -5, archW * 0.52, 7);
        ctx.restore();
        // Warm glowing ember strip right along base of logs
        ctx.fillStyle = '#ff9955';
        ctx.fillRect(w * 0.5 - archW * 0.22, archBot - 7, archW * 0.44, 4);
      },
    }),
  );

  // Hearth live fire anchor (rendered with soft organic glowing flames + mosaic core!)
  flames.push({
    x: fireplaceCenterX,
    y: floorY - 12,
    appearAt: 2.75,
    scale: isMobile ? 0.74 : 1.0,
    kind: 'hearth',
  });

  // =========================================================================
  // 2. EVERGREEN PINE MANTEL GARLAND + ALTERNATING FAIRY LIGHTS (objStart: 3.55s)
  // =========================================================================
  const garlW = fireplaceW + 30;
  const garlH = isMobile ? 32 : 42;
  const mantelRibbon: Vec2[] = [];

  dots.push(
    ...sampleLayerToDots({
      width: garlW,
      height: garlH,
      step: heroStep,
      offsetX: fireplaceCenterX - garlW * 0.5,
      offsetY: mantelY + (isMobile ? 5 : 9),
      anchorX: fireplaceCenterX,
      anchorY: mantelY + 12,
      objStart: 3.55,
      sweepDur: 0.9,
      direction: 'right',
      motion: 'sweep',
      group: 'garland',
      dotSize: heroDotSize,
      rng,
      lightDetector: (r, g, b) => r > 235 && (g > 180 || b > 190),
      draw: (ctx, w, h) => {
        const swags = 4;
        // Deep pine shadow base swag
        ctx.strokeStyle = '#186a3d';
        ctx.lineWidth = isMobile ? 9 : 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < swags; i++) {
          const x0 = 10 + ((w - 20) * i) / swags;
          const x1 = 10 + ((w - 20) * (i + 1)) / swags;
          const xm = (x0 + x1) * 0.5;
          if (i === 0) ctx.moveTo(x0, 7);
          ctx.quadraticCurveTo(xm, h - 7, x1, 7);
        }
        ctx.stroke();

        // Bright spruce pine highlight
        ctx.strokeStyle = '#38b56c';
        ctx.lineWidth = isMobile ? 4 : 5;
        ctx.stroke();

        // Alternating festive fairy bulbs painted onto the mantel garland canvas
        const bulbCols = ['#ffe566', '#ff476c', '#ffb0d8', '#8ae8ff'];
        const bulbCount = isMobile ? 9 : 13;
        for (let i = 0; i < bulbCount; i++) {
          const u = (i + 0.5) / bulbCount;
          const bx = 12 + u * (w - 24);
          const localSwag = (u * swags) % 1;
          const by = 8 + Math.sin(localSwag * Math.PI) * (h - 18);
          ctx.fillStyle = bulbCols[i % bulbCols.length];
          ctx.beginPath();
          ctx.arc(bx, by, isMobile ? 3.5 : 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    }),
  );

  // Pure-math mantel garland ribbon & twinkling fairy light anchors
  {
    const swags = 4;
    const garlOffX = fireplaceCenterX - garlW * 0.5;
    const garlOffY = mantelY + (isMobile ? 5 : 9);
    const ribbonPts = 18;
    for (let k = 0; k <= ribbonPts; k++) {
      const u = k / ribbonPts;
      const bx = 10 + u * (garlW - 20);
      const localSwag = (u * swags) % 1;
      const by = 7 + Math.sin(localSwag * Math.PI) * (garlH - 17);
      mantelRibbon.push({ x: garlOffX + bx, y: garlOffY + by });
    }
    lightRibbons.push(mantelRibbon);

    const bulbCols = ['#ffe566', '#ff476c', '#ffb0d8', '#8ae8ff'];
    const bulbCount = isMobile ? 9 : 13;
    for (let i = 0; i < bulbCount; i++) {
      const u = (i + 0.5) / bulbCount;
      const bx = 12 + u * (garlW - 24);
      const localSwag = (u * swags) % 1;
      const by = 8 + Math.sin(localSwag * Math.PI) * (garlH - 18);
      bulbs.push({
        x: garlOffX + bx,
        y: garlOffY + by,
        color: bulbCols[i % bulbCols.length],
        appearAt: 3.65 + u * 0.85,
        phase: i * 1.15,
        size: isMobile ? 3.2 : 3.9,
        kind: 'fairy',
        waveGroup: i % 3,
      });
    }
  }

  // =========================================================================
  // 3. COLORFUL ICONIC CHRISTMAS STOCKINGS (objStart: 4.55s)
  // =========================================================================
  const stockingSpecs = isMobile
    ? [
        { frac: -0.31, body: '#ea2f52', shadow: '#b31b38', stripe: '#ffe68c', heel: '#fffaff' },
        { frac: 0.0, body: '#239e5a', shadow: '#14693a', stripe: '#ffe999', heel: '#fffaff' },
        { frac: 0.31, body: '#ff6cae', shadow: '#cf3c7d', stripe: '#ffffff', heel: '#fffaff' },
      ]
    : [
        { frac: -0.34, body: '#ea2f52', shadow: '#b31b38', stripe: '#ffd966', heel: '#fffaff' },
        { frac: -0.115, body: '#239e5a', shadow: '#14693a', stripe: '#fff7fb', heel: '#fffaff' },
        { frac: 0.115, body: '#ff6cae', shadow: '#cf3c7d', stripe: '#ffffff', heel: '#fffaff' },
        { frac: 0.34, body: '#ea2f52', shadow: '#b31b38', stripe: '#ffc6e0', heel: '#fffaff' },
      ];

  const stockW = isMobile ? 44 : 64;
  const stockH = isMobile ? 62 : 88;
  const stockStep = Math.max(3, heroStep - 1);

  stockingSpecs.forEach((spec, idx) => {
    const sx = fireplaceCenterX + spec.frac * fireplaceW;
    const sy = mantelY + (isMobile ? 25 : 35);
    const start = 4.55 + idx * 0.24;

    dots.push(
      ...sampleLayerToDots({
        width: stockW,
        height: stockH,
        step: stockStep,
        offsetX: sx - stockW * 0.44,
        offsetY: sy,
        anchorX: sx,
        anchorY: sy,
        objStart: start,
        sweepDur: 0.35,
        direction: 'down',
        motion: 'drop',
        group: 'stocking',
        dotSize: heroDotSize * 1.18,
        baseWeight: 1.0,
        rng,
        draw: (ctx, w, h) => {
          const legX = w * 0.16;
          const legW = w * 0.43;
          const legY = h * 0.14;
          const legH = h * 0.61;
          const footCx = legX + legW * 0.8;
          const footCy = h * 0.77;
          const footRx = w * 0.36;
          const footRy = h * 0.18;

          // Subtle tiny hanging loop connecting cleanly toward the garland above
          ctx.strokeStyle = '#ffe59c';
          ctx.lineWidth = isMobile ? 2.2 : 2.8;
          ctx.beginPath();
          ctx.moveTo(legX + 4, 2);
          ctx.lineTo(legX + 4, legY + 2);
          ctx.stroke();

          // Dark plum separation outline so stockings pop distinctly against the rose-brick hearth
          ctx.strokeStyle = '#240c20';
          ctx.lineWidth = isMobile ? 2.8 : 3.6;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.roundRect(legX, legY, legW, legH, 6);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(footCx, footCy, footRx, footRy, -0.1, 0, Math.PI * 2);
          ctx.stroke();

          // Stocking leg + sculpted boot foot fill
          ctx.fillStyle = spec.body;
          ctx.beginPath();
          ctx.roundRect(legX, legY, legW, legH, 6);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(footCx, footCy, footRx, footRy, -0.1, 0, Math.PI * 2);
          ctx.fill();

          // Subtle right-side shadow fold for cozy knit volume
          ctx.fillStyle = spec.shadow;
          ctx.fillRect(legX + legW * 0.74, legY + h * 0.14, legW * 0.24, legH - h * 0.24);

          // Crisp bold knit stripes
          if (spec.stripe) {
            const stripeH = isMobile ? 5.2 : 6.8;
            ctx.fillStyle = spec.stripe;
            ctx.fillRect(legX + 1, h * 0.36, legW - 2, stripeH);
            ctx.fillRect(legX + 1, h * 0.54, legW - 2, stripeH);
          }

          // Bright contrast heel patch & crisp rounded toe cap
          ctx.fillStyle = spec.heel;
          ctx.beginPath();
          ctx.arc(legX + 4, h * 0.76, h * 0.115, -Math.PI * 0.55, Math.PI * 0.55);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(footCx + footRx * 0.55, footCy - 1, h * 0.135, 0, Math.PI * 2);
          ctx.fill();

          // Fluffy snow-white top fur cuff with dark outline edge
          const cuffX = legX - (isMobile ? 5 : 7);
          const cuffY = h * 0.06;
          const cuffW = legW + (isMobile ? 10 : 14);
          const cuffH = h * 0.2;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#240c20';
          ctx.lineWidth = isMobile ? 2.2 : 2.8;
          ctx.beginPath();
          ctx.roundRect(cuffX, cuffY, cuffW, cuffH, 6);
          ctx.fill();
          ctx.stroke();

          // Soft scalloped fur tufts across the cuff bottom
          const puffs = 3;
          ctx.fillStyle = '#fff9fc';
          for (let p = 0; p < puffs; p++) {
            const px = cuffX + ((p + 0.5) / puffs) * cuffW;
            ctx.beginPath();
            ctx.arc(px, cuffY + cuffH - 1, cuffW * 0.17, 0, Math.PI * 2);
            ctx.fill();
          }
        },
      }),
    );
  });

  // =========================================================================
  // 4. SCULPTED EVERGREEN WREATH WITH LEAF CLUSTERS & RIBBON BOW (objStart: 5.85s)
  // =========================================================================
  const wreathBox = Math.ceil(wreathR * 2.75);
  dots.push(
    ...sampleLayerToDots({
      width: wreathBox,
      height: wreathBox,
      step: heroStep,
      offsetX: wreathPos.x - wreathBox * 0.5,
      offsetY: wreathPos.y - wreathBox * 0.5,
      anchorX: wreathPos.x,
      anchorY: wreathPos.y,
      objStart: 5.85,
      sweepDur: 0.68,
      direction: 'radial',
      motion: 'spin',
      group: 'wreath',
      dotSize: heroDotSize * 1.02,
      rng,
      lightDetector: (r, g, b) => r > 238 && g > 195,
      draw: (ctx, w, h) => {
        const cx = w * 0.5;
        const cy = h * 0.46;
        const ringR = wreathR * 0.84;

        // 16 sculpted radial evergreen pine leaf clusters arranged smoothly along the circular arc
        const leafCount = 16;
        for (let i = 0; i < leafCount; i++) {
          const ang = (i / leafCount) * Math.PI * 2;
          const lx = cx + Math.cos(ang) * ringR;
          const ly = cy + Math.sin(ang) * ringR;

          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(ang + Math.PI * 0.5);

          // Deep pine base frond
          ctx.fillStyle = i % 2 === 0 ? '#166a3c' : '#1f8049';
          ctx.beginPath();
          ctx.ellipse(0, 0, wreathR * 0.34, wreathR * 0.19, 0.18, 0, Math.PI * 2);
          ctx.fill();

          // Bright spruce outer leaf highlight
          ctx.fillStyle = '#38b86d';
          ctx.beginPath();
          ctx.ellipse(2, -1.5, wreathR * 0.22, wreathR * 0.11, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Delicate frosted champagne-pink highlights & holly berries tucked into the pine arc
        const berryCount = 10;
        for (let i = 0; i < berryCount; i++) {
          const ang = (i / berryCount) * Math.PI * 2 - Math.PI * 0.5;
          // Leave clean space at very bottom for the bow
          if (Math.abs(ang - Math.PI * 0.5) < 0.38) continue;
          const bx = cx + Math.cos(ang) * ringR;
          const by = cy + Math.sin(ang) * ringR;
          const isGold = i % 3 === 0;
          ctx.fillStyle = isGold ? '#ffe885' : i % 3 === 1 ? '#ff385c' : '#ffb8dc';
          ctx.beginPath();
          ctx.arc(bx, by, isMobile ? 3.1 : 4.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Sculpted Berry-Red & Blush-Rose Ribbon Bow at bottom of wreath!
        const bowY = cy + ringR * 0.96;
        // Flowing ribbon swallowtail ends
        ctx.fillStyle = '#d9264b';
        ctx.beginPath();
        ctx.moveTo(cx - wreathR * 0.1, bowY + 2);
        ctx.lineTo(cx - wreathR * 0.36, bowY + wreathR * 0.52);
        ctx.lineTo(cx - wreathR * 0.14, bowY + wreathR * 0.45);
        ctx.lineTo(cx - wreathR * 0.02, bowY + 6);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx + wreathR * 0.1, bowY + 2);
        ctx.lineTo(cx + wreathR * 0.36, bowY + wreathR * 0.52);
        ctx.lineTo(cx + wreathR * 0.14, bowY + wreathR * 0.45);
        ctx.lineTo(cx + wreathR * 0.02, bowY + 6);
        ctx.closePath();
        ctx.fill();

        // Sculpted left & right bow loops
        ctx.fillStyle = '#f4345b';
        ctx.beginPath();
        ctx.ellipse(cx - wreathR * 0.36, bowY - 1, wreathR * 0.36, wreathR * 0.21, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx + wreathR * 0.36, bowY - 1, wreathR * 0.36, wreathR * 0.21, 0.22, 0, Math.PI * 2);
        ctx.fill();

        // Blush-pink satin sheen inside bow loops
        ctx.fillStyle = '#ff85a8';
        ctx.beginPath();
        ctx.ellipse(cx - wreathR * 0.34, bowY - 2, wreathR * 0.18, wreathR * 0.09, -0.22, 0, Math.PI * 2);
        ctx.ellipse(cx + wreathR * 0.34, bowY - 2, wreathR * 0.18, wreathR * 0.09, 0.22, 0, Math.PI * 2);
        ctx.fill();

        // Satin center knot
        ctx.fillStyle = '#ff5e84';
        ctx.beginPath();
        ctx.arc(cx, bowY, wreathR * 0.16, 0, Math.PI * 2);
        ctx.fill();
      },
    }),
  );

  // Subtle twinkling fairy sparks nestled around the circular pine wreath
  {
    const ringR = wreathR * 0.84;
    const wreathCenterY = wreathPos.y - wreathBox * 0.04;
    const berryCount = 10;
    for (let i = 0; i < berryCount; i++) {
      const ang = (i / berryCount) * Math.PI * 2 - Math.PI * 0.5;
      if (Math.abs(ang - Math.PI * 0.5) < 0.38 || i % 2 !== 0) continue;
      bulbs.push({
        x: wreathPos.x + Math.cos(ang) * ringR,
        y: wreathCenterY + Math.sin(ang) * ringR,
        color: i % 3 === 0 ? '#ffe885' : '#ffb8dc',
        appearAt: 6.15 + (i / berryCount) * 0.4,
        phase: i * 1.4,
        size: isMobile ? 2.4 : 3.1,
        kind: 'wreath',
        waveGroup: i % 3,
      });
    }
  }

  // =========================================================================
  // 5. SCULPTED MANTEL CANDLES WITH HOLDERS & WICKS (objStart: 6.65s)
  // =========================================================================
  const candlePositions = [
    fireplaceCenterX - fireplaceW * 0.43,
    fireplaceCenterX + fireplaceW * 0.43,
  ];
  const candleH = isMobile ? 30 : 44;
  const candleW = isMobile ? 14 : 18;

  candlePositions.forEach((cx, idx) => {
    const start = 6.65 + idx * 0.2;
    dots.push(
      ...sampleLayerToDots({
        width: candleW + 14,
        height: candleH + 10,
        step: heroStep,
        offsetX: cx - (candleW + 14) * 0.5,
        offsetY: mantelY - candleH - 3,
        anchorX: cx,
        anchorY: mantelY,
        objStart: start,
        sweepDur: 0.32,
        direction: 'up',
        motion: 'pop',
        group: 'candle',
        dotSize: heroDotSize * 1.12,
        baseWeight: 1.0,
        rng,
        draw: (ctx, w, h) => {
          // Subtle dark backing edge so candles stand sharply off the twilight background
          ctx.strokeStyle = '#240c20';
          ctx.lineWidth = isMobile ? 2 : 2.5;
          ctx.strokeRect(2, h - 6, w - 4, 4.5);

          // Champagne-gold candlestick saucer & stem
          ctx.fillStyle = '#f4c772';
          ctx.fillRect(2, h - 6, w - 4, 4.5);
          ctx.fillStyle = '#ffe09b';
          ctx.fillRect(5, h - 10, w - 10, 4);

          // Sculpted pearl-ivory wax body with blush shading & crisp edge
          const bodyW = w - 12;
          const bodyX = 6;
          ctx.fillStyle = '#ffebf2';
          ctx.fillRect(bodyX, 7, bodyW, h - 17);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bodyX, 7, bodyW * 0.58, h - 17);

          // Melted wax drip highlight on top rim
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(bodyX - 1, 6, bodyW + 2, 5, 2.5);
          ctx.fill();
          ctx.fillRect(bodyX + bodyW - 4, 10, 3, 7);

          // Visible dark wick tip leading up into the flame
          ctx.fillStyle = '#5c3042';
          ctx.fillRect(w * 0.5 - 1, 1, 2, 5);
        },
      }),
    );
    flames.push({
      x: cx,
      y: mantelY - candleH - 3,
      appearAt: start + 0.22,
      scale: isMobile ? 0.78 : 0.98,
      kind: 'candle',
    });
  });

  // =========================================================================
  // 6. TRANGG PORTRAIT SLOT (replaces pixel window with crisp real portrait)
  // =========================================================================
  // Intentionally no dot-matrix square sampled here; TranggPortrait.tsx renders
  // the luminous lowercase "trangg" title and unblurred framed real portrait.

  // =========================================================================
  // 7. COZY FESTIVE RUG & SLEEPING LITTLE CAT BY THE FIRE (objStart: 7.75s)
  // =========================================================================
  const rugW = fireplaceW * 1.18;
  const rugH = isMobile ? 28 : 42;
  dots.push(
    ...sampleLayerToDots({
      width: rugW,
      height: rugH,
      step: archStep,
      offsetX: fireplaceCenterX - rugW * 0.5,
      offsetY: floorY + (isMobile ? 4 : 8),
      anchorX: fireplaceCenterX,
      anchorY: floorY + rugH * 0.5,
      objStart: 7.75,
      sweepDur: 0.55,
      direction: 'radial',
      motion: 'sweep',
      group: 'rug',
      dotSize: archDotSize * 0.98,
      interiorDensity: 0.94,
      baseWeight: 0.96,
      rng,
      draw: (ctx, w, h) => {
        ctx.fillStyle = '#c8345c';
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.5, w * 0.48, h * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd4e6';
        ctx.lineWidth = isMobile ? 3.5 : 4.5;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.5, w * 0.38, h * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      },
    }),
  );

  if (!isMobile) {
    const catW = 64;
    const catH = 42;
    const catX = fireplaceCenterX - fireplaceW * 0.42;
    const catY = floorY - 12;
    dots.push(
      ...sampleLayerToDots({
        width: catW,
        height: catH,
        step: 5,
        offsetX: catX - catW * 0.5,
        offsetY: catY - catH * 0.5,
        anchorX: catX,
        anchorY: catY,
        objStart: 8.05,
        sweepDur: 0.35,
        direction: 'up',
        motion: 'pop',
        group: 'cat',
        dotSize: 2.9,
        rng,
        draw: (ctx, w, h) => {
          ctx.fillStyle = '#ffe5ee';
          ctx.beginPath();
          ctx.ellipse(w * 0.56, h * 0.65, 22, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff4f8';
          ctx.beginPath();
          ctx.arc(w * 0.3, h * 0.54, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(w * 0.21, h * 0.44);
          ctx.lineTo(w * 0.24, h * 0.22);
          ctx.lineTo(w * 0.31, h * 0.42);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(w * 0.31, h * 0.42);
          ctx.lineTo(w * 0.38, h * 0.24);
          ctx.lineTo(w * 0.41, h * 0.45);
          ctx.fill();
          ctx.fillStyle = '#ff5e8e';
          ctx.fillRect(w * 0.32, h * 0.64, 9, 4);
        },
      }),
    );
  }

  // =========================================================================
  // 8. SCULPTED 6-TIER CHRISTMAS TREE + TRUNK & STAND + STAR + BAUBLES + GARLANDS (objStart: 8.65s)
  // =========================================================================
  const treeBoxW = Math.ceil(treeHalfW * 2.32);
  const treeBoxH = Math.ceil(treeH + 46);
  const treeLeft = starPos.x - treeBoxW * 0.5;
  const treeTop = starPos.y - 22;

  const foliageStartOffset = 28;
  const foliageH = treeH * 0.84;

  dots.push(
    ...sampleLayerToDots({
      width: treeBoxW,
      height: treeBoxH,
      step: heroStep,
      offsetX: treeLeft,
      offsetY: treeTop,
      anchorX: starPos.x,
      anchorY: treeBaseY,
      objStart: 8.65,
      sweepDur: 2.15,
      direction: 'down',
      motion: 'sweep',
      group: 'tree',
      dotSize: heroDotSize * 1.03,
      interiorDensity: 0.92,
      rng,
      lightDetector: (r, g, b) =>
        (r > 240 && g > 215 && b < 175) || (r > 245 && g > 235 && b > 240),
      draw: (ctx, w) => {
        const cx = w * 0.5;
        const topY = foliageStartOffset;
        const tiers = 6;

        // Sturdy warm-mahogany wooden trunk + regal velvet tree skirt/stand at the base!
        const trunkTopY = topY + foliageH - 6;
        const trunkH = treeH * 0.145;
        const trunkW = Math.max(15, treeHalfW * 0.21);
        ctx.fillStyle = '#8b4c42';
        ctx.fillRect(cx - trunkW * 0.5, trunkTopY, trunkW, trunkH);
        ctx.fillStyle = '#ab6658';
        ctx.fillRect(cx - trunkW * 0.25, trunkTopY, trunkW * 0.45, trunkH);

        // Decorated crimson-blush velvet tree base stand with champagne gold rim
        const standY = trunkTopY + trunkH - 3;
        const standW = Math.max(46, treeHalfW * 0.62);
        const standH = isMobile ? 11 : 15;
        ctx.fillStyle = '#b92c52';
        ctx.beginPath();
        ctx.ellipse(cx, standY + standH * 0.45, standW * 0.5, standH * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffe294';
        ctx.lineWidth = isMobile ? 2.5 : 3.5;
        ctx.beginPath();
        ctx.ellipse(cx, standY + standH * 0.45, standW * 0.44, standH * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 6 sculpted scalloped evergreen pine bough tiers (curved drooping branches, NOT flat triangles!)
        for (let t = tiers - 1; t >= 0; t--) {
          const fracTop = t / tiers;
          const fracBot = (t + 1) / tiers;
          const y0 = topY + fracTop * foliageH * 0.82;
          const y1 = topY + fracBot * foliageH;
          const halfW = treeHalfW * lerp(0.24, 1.04, Math.pow(fracBot, 0.92));
          const lobes = t === 0 ? 2 : t < 3 ? 3 : 4;

          // Deep pine underside shadow for sculptural separation between tiers
          ctx.fillStyle = '#105430';
          ctx.beginPath();
          ctx.moveTo(cx, y0);
          ctx.quadraticCurveTo(cx + halfW * 0.52, lerp(y0, y1, 0.62), cx + halfW, y1 + 2);
          ctx.quadraticCurveTo(cx, y1 + 14, cx - halfW, y1 + 2);
          ctx.quadraticCurveTo(cx - halfW * 0.52, lerp(y0, y1, 0.62), cx, y0);
          ctx.closePath();
          ctx.fill();

          // Lush evergreen sculpted tier with scalloped drooping pine boughs
          const grad = ctx.createLinearGradient(cx - halfW, y0, cx + halfW, y1);
          grad.addColorStop(0, '#166e3d');
          grad.addColorStop(0.5, t % 2 === 0 ? '#218b50' : '#289c5a');
          grad.addColorStop(1, '#197542');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx, y0);
          // Gracefully sweeping right bough curve
          ctx.quadraticCurveTo(cx + halfW * 0.44, lerp(y0, y1, 0.56), cx + halfW, y1);
          // Scalloped bottom pine frond arches from right to left
          const totalSpan = halfW * 2;
          for (let l = lobes - 1; l >= 0; l--) {
            const xRight = cx - halfW + ((l + 1) / lobes) * totalSpan;
            const xLeft = cx - halfW + (l / lobes) * totalSpan;
            const xMid = (xRight + xLeft) * 0.5;
            const archDip = isMobile ? 7 : 10;
            ctx.quadraticCurveTo(xMid, y1 + archDip, xLeft, y1 - (l === 0 ? 0 : 3));
          }
          // Gracefully sweeping left bough curve back to apex
          ctx.quadraticCurveTo(cx - halfW * 0.44, lerp(y0, y1, 0.56), cx, y0);
          ctx.closePath();
          ctx.fill();

          // Soft blush-pearl snow-frosted edge dusting along the scalloped tips
          ctx.strokeStyle = '#ffd8ec';
          ctx.lineWidth = isMobile ? 2.4 : 3.4;
          ctx.beginPath();
          ctx.moveTo(cx - halfW * 0.96, y1);
          for (let l = 0; l < lobes; l++) {
            const xLeft = cx - halfW * 0.96 + (l / lobes) * (halfW * 1.92);
            const xRight = cx - halfW * 0.96 + ((l + 1) / lobes) * (halfW * 1.92);
            const xMid = (xLeft + xRight) * 0.5;
            ctx.quadraticCurveTo(xMid, y1 + (isMobile ? 6.5 : 9), xRight, y1 - (l === lobes - 1 ? 0 : 2.5));
          }
          ctx.stroke();
        }

        // Twining champagne-gold & blush fairy garlands draped across the tiers
        const garlandBands = 4;
        for (let g = 0; g < garlandBands; g++) {
          const v0 = 0.18 + g * 0.2;
          const v1 = v0 + 0.085;
          const yL = topY + v0 * foliageH;
          const yR = topY + v1 * foliageH;
          const hwL = treeHalfW * lerp(0.18, 0.88, v0);
          const hwR = treeHalfW * lerp(0.22, 0.94, v1);

          const x0 = cx - hwL * 0.84;
          const x1 = cx + hwR * 0.88;
          const ctrlX = cx + (g % 2 === 0 ? 6 : -6);
          const ctrlY = (yL + yR) * 0.5 + (isMobile ? 12 : 16);

          ctx.strokeStyle = g % 2 === 0 ? '#ffe082' : '#ffbedc';
          ctx.lineWidth = isMobile ? 2.8 : 3.8;
          ctx.beginPath();
          ctx.moveTo(x0, yL);
          ctx.quadraticCurveTo(ctrlX, ctrlY, x1, yR);
          ctx.stroke();
        }

        // Crisp Sculpted 5-Point Golden Crown Star at apex of the Christmas Tree!
        const sy = 20;
        const outerR = isMobile ? 16 : 23;
        const innerR = outerR * 0.43;
        ctx.fillStyle = '#ffe56b';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? outerR : innerR;
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const px = cx + Math.cos(ang) * rad;
          const py = sy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        // Warm pearl-white core star facet for crisp geometric sharpness
        ctx.fillStyle = '#fffbe6';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = (i % 2 === 0 ? outerR : innerR) * 0.54;
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const px = cx + Math.cos(ang) * rad;
          const py = sy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      },
    }),
  );

  // Pure-math tree fairy garland ribbons & alternating twinkle lights
  {
    const cx = treeBoxW * 0.5;
    const topY = foliageStartOffset;
    const garlandBands = 4;
    const fairyPalette = ['#ffe77a', '#ff547a', '#ffb8dc', '#8aeaff', '#fff8fc'];
    for (let g = 0; g < garlandBands; g++) {
      const v0 = 0.18 + g * 0.2;
      const v1 = v0 + 0.085;
      const yL = topY + v0 * foliageH;
      const yR = topY + v1 * foliageH;
      const hwL = treeHalfW * lerp(0.18, 0.88, v0);
      const hwR = treeHalfW * lerp(0.22, 0.94, v1);

      const x0 = cx - hwL * 0.84;
      const x1 = cx + hwR * 0.88;
      const ctrlX = cx + (g % 2 === 0 ? 6 : -6);
      const ctrlY = (yL + yR) * 0.5 + (isMobile ? 12 : 16);

      const ribbon: Vec2[] = [];
      const steps = 12;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const inv = 1 - u;
        const rx = inv * inv * x0 + 2 * inv * u * ctrlX + u * u * x1;
        const ry = inv * inv * yL + 2 * inv * u * ctrlY + u * u * yR;
        ribbon.push({ x: treeLeft + rx, y: treeTop + ry });

        if (s > 0 && s < steps && s % (isMobile ? 3 : 2) === 0) {
          bulbs.push({
            x: treeLeft + rx,
            y: treeTop + ry,
            color: fairyPalette[(g * 3 + s) % fairyPalette.length],
            appearAt: 8.95 + lerp(v0, v1, u) * 1.85,
            phase: g * 1.3 + s * 0.7,
            size: isMobile ? 2.6 : 3.2,
            kind: 'fairy',
            waveGroup: (g + s) % 3,
          });
        }
      }
      lightRibbons.push(ribbon);
    }
  }

  // Glossy Multi-colored Christmas Baubles (Quả châu) nestled thoughtfully across the pine boughs
  const baublePalette = ['#ff335c', '#ffd966', '#ff8ec8', '#7ce6ff', '#fff5fa', '#e85d9e'];
  const baubleRows = isMobile ? 5 : 6;
  let baubleIndex = 0;
  for (let row = 0; row < baubleRows; row++) {
    const v = lerp(0.18, 0.9, row / Math.max(1, baubleRows - 1));
    const countInRow = Math.min(isMobile ? 4 : 5, row + 1);
    const maxR = treeHalfW * lerp(0.18, 0.84, v);
    const byBase = starPos.y + 10 + v * foliageH;

    for (let k = 0; k < countInRow; k++) {
      const frac = countInRow === 1 ? 0 : (k / (countInRow - 1)) * 2 - 1;
      const jitterX = (rng() - 0.5) * 8;
      const jitterY = (rng() - 0.5) * 6;
      bulbs.push({
        x: starPos.x + frac * maxR * 0.82 + jitterX,
        y: byBase + jitterY,
        color: baublePalette[baubleIndex % baublePalette.length],
        appearAt: 9.05 + v * 1.85,
        phase: rng() * Math.PI * 2,
        size: isMobile ? 4.3 : 5.6,
        kind: 'bauble',
        waveGroup: baubleIndex % 4,
      });
      baubleIndex++;
    }
  }

  // =========================================================================
  // 9. SCULPTED WRAPPED CHRISTMAS GIFTS WITH LIDS, RIBBONS & BOWS (objStart: 10.75s)
  // =========================================================================
  const giftSpecs = isMobile
    ? [
        { dx: -treeHalfW * 0.68, w: 36, h: 30, box: '#ec2f52', shade: '#b81a38', lid: '#ff5c7c', rib: '#ffe87c' },
        { dx: -treeHalfW * 0.02, w: 44, h: 34, box: '#ff7cb8', shade: '#d44888', lid: '#ffaad1', rib: '#ffffff' },
        { dx: treeHalfW * 0.68, w: 36, h: 28, box: '#239e5a', shade: '#14693a', lid: '#3ec277', rib: '#ffd86e' },
      ]
    : [
        { dx: -treeHalfW * 0.76, w: 54, h: 42, box: '#ec2f52', shade: '#b81a38', lid: '#ff5c7c', rib: '#ffe87c' },
        { dx: -treeHalfW * 0.16, w: 66, h: 50, box: '#ff7cb8', shade: '#d44888', lid: '#ffaad1', rib: '#ffffff' },
        { dx: treeHalfW * 0.48, w: 52, h: 38, box: '#239e5a', shade: '#14693a', lid: '#3ec277', rib: '#ffe2f0' },
        { dx: treeHalfW * 0.98, w: 46, h: 34, box: '#f6bf49', shade: '#c48d1d', lid: '#ffdc82', rib: '#ec2f52' },
      ];

  const giftStep = Math.max(3, heroStep - 1);

  giftSpecs.forEach((g, idx) => {
    const gx = starPos.x + g.dx;
    const gy = floorY + (isMobile ? 16 : 20);
    const start = 10.75 + idx * 0.2;
    const cw = g.w + 20;
    const ch = g.h + 24;

    dots.push(
      ...sampleLayerToDots({
        width: cw,
        height: ch,
        step: giftStep,
        offsetX: gx - cw * 0.5,
        offsetY: gy - g.h - 20,
        anchorX: gx,
        anchorY: gy,
        objStart: start,
        sweepDur: 0.32,
        direction: 'up',
        motion: 'hop',
        group: 'gift',
        dotSize: heroDotSize * 1.16,
        baseWeight: 1.0,
        rng,
        draw: (ctx, w) => {
          const bx = 10;
          const by = 18;
          const lidH = isMobile ? 8 : 10;
          const ribW = isMobile ? 6.5 : 8.5;
          const ribH = isMobile ? 5.5 : 7;

          // Dark separation outline framing the gift cleanly against floor & pine needles
          ctx.strokeStyle = '#240c20';
          ctx.lineWidth = isMobile ? 2.6 : 3.2;
          ctx.lineJoin = 'round';
          ctx.strokeRect(bx, by + lidH - 1, g.w, g.h - lidH + 1);
          ctx.strokeRect(bx - 3, by, g.w + 6, lidH);

          // Main gift box body
          ctx.fillStyle = g.box;
          ctx.fillRect(bx, by + lidH - 1, g.w, g.h - lidH + 1);

          // Crisp right-side shaded plane for clear 3D box read
          ctx.fillStyle = g.shade;
          ctx.fillRect(bx + g.w * 0.72, by + lidH - 1, g.w * 0.28, g.h - lidH + 1);

          // Deep shadow crease directly beneath the overhanging lid
          ctx.fillStyle = 'rgba(24, 8, 22, 0.36)';
          ctx.fillRect(bx, by + lidH - 1, g.w, isMobile ? 3 : 3.8);

          // Overhanging crisp lid on top
          ctx.fillStyle = g.lid;
          ctx.fillRect(bx - 3, by, g.w + 6, lidH);

          // Wide luminous vertical & horizontal satin cross-ribbons
          ctx.fillStyle = g.rib;
          ctx.fillRect(bx + g.w * 0.5 - ribW * 0.5, by, ribW, g.h);
          ctx.fillRect(bx, by + lidH + (g.h - lidH) * 0.42, g.w, ribH);

          // Subtle pearl shine along vertical ribbon edge
          ctx.fillStyle = 'rgba(255,255,255,0.48)';
          ctx.fillRect(bx + g.w * 0.5 - ribW * 0.3, by + 1, 2, g.h - 2);

          // Twin sculpted ribbon bow loops + outlined knot crowning the lid
          ctx.strokeStyle = '#240c20';
          ctx.lineWidth = isMobile ? 1.8 : 2.2;
          ctx.fillStyle = g.rib;
          ctx.beginPath();
          ctx.ellipse(w * 0.5 - (isMobile ? 7.5 : 10), by - (isMobile ? 4 : 5.5), isMobile ? 7.5 : 10, isMobile ? 4.8 : 6.2, -0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(w * 0.5 + (isMobile ? 7.5 : 10), by - (isMobile ? 4 : 5.5), isMobile ? 7.5 : 10, isMobile ? 4.8 : 6.2, 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(w * 0.5, by - (isMobile ? 2 : 2.5), isMobile ? 3.8 : 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        },
      }),
    );
  });

  // =========================================================================
  // 10. CRISP, LUMINOUS "MERRY CHRISTMAS" DOT-SCRIPT (objStart: 12.0s)
  // =========================================================================
  const greetFontSize = isMobile
    ? Math.max(33, Math.min(46, width * 0.108))
    : Math.max(56, Math.min(78, width * 0.054));
  const greetCanvasW = Math.ceil(greetingW + 32);
  const greetCanvasH = Math.ceil(greetFontSize * 1.75);

  dots.push(
    ...sampleLayerToDots({
      width: greetCanvasW,
      height: greetCanvasH,
      step: isMobile ? 2 : 3,
      offsetX: width * 0.5 - greetCanvasW * 0.5,
      offsetY: greetingY - greetCanvasH * 0.5,
      anchorX: width * 0.5,
      anchorY: greetingY,
      objStart: 12.0,
      sweepDur: 2.1,
      direction: 'right',
      motion: 'letter',
      group: 'greeting',
      dotSize: isMobile ? 1.85 : 2.35,
      rng,
      draw: (ctx, w, h) => {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        let sz = Math.round(greetFontSize);
        ctx.font = `italic 600 ${sz}px "Cormorant Garamond", Georgia, serif`;
        const measured = ctx.measureText(greetingText).width;
        if (measured > greetingW) {
          sz = Math.max(24, Math.floor((sz * greetingW) / measured));
          ctx.font = `italic 600 ${sz}px "Cormorant Garamond", Georgia, serif`;
        }
        // Luminous champagne-gold -> warm pearl -> pastel rose gradient
        const g = ctx.createLinearGradient(0, h * 0.24, 0, h * 0.78);
        g.addColorStop(0, '#fff9de');
        g.addColorStop(0.52, '#ffe09c');
        g.addColorStop(1, '#ffc2dc');
        ctx.fillStyle = g;
        ctx.fillText(greetingText, w * 0.5, h * 0.5);
      },
    }),
  );

  return {
    composition: comp,
    dots,
    bulbs,
    flames,
    sparkPath,
    lightRibbons,
  };
}
