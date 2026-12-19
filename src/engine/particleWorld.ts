import {
  type BuiltChristmasWorld,
  type FlameAnchor,
  type RoomComposition,
  type SceneDot,
  type TreeBulb,
  buildChristmasWorld,
} from './christmasScene';
import {
  type QualityProfile,
  type TimedWaypoint,
  type Vec2,
  clamp01,
  computeQualityProfile,
  createRng,
  easeInOutSine,
  easeOutBack,
  easeOutCubic,
  evaluateCatmullRom,
  lerp,
  smoothstep,
} from './math';
import {
  INTRO_MAGIC_MARKS,
  type IntroMagicLayout,
  buildIntroMagicLayout,
  resolveGiantHeartPhase,
} from './introMagicShow';
import { TIMELINE_MARKS } from './timeline';

interface SkyStar {
  x: number;
  y: number;
  size: number;
  alpha: number;
  speed: number;
  phase: number;
  color: string;
}

interface AmbientFlake {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  alpha: number;
  swayPhase: number;
  swaySpeed: number;
  depth: number;
  isPetal: boolean;
  rot: number;
  rotSpeed: number;
  color: string;
}

interface HearthEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

interface EphemeralSpark {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
}

interface RenderParams {
  elapsed: number;
  dt: number;
  recedeFactor: number;
  convergenceFactor: number;
  stage: string;
}

const MAX_EPHEMERAL = 200;

export class PinkDreamWorldEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private greetingText: string;

  private width = 1;
  private height = 1;
  private dpr = 1;

  private quality: QualityProfile;
  private world!: BuiltChristmasWorld;
  private magicLayout!: IntroMagicLayout;
  private skyStars: SkyStar[] = [];
  private snowFlakes: AmbientFlake[] = [];
  private embers: HearthEmber[] = [];
  private ephemeralPool: EphemeralSpark[] = [];
  private ephemeralCursor = 0;

  // Pre-rendered lightweight glow stamps, symmetrical snowflake & settled dot-matrix cache
  private glowSprites: Map<string, HTMLCanvasElement> = new Map();
  private sparkleSprite: HTMLCanvasElement | null = null;
  private snowflakeSprite: HTMLCanvasElement | null = null;
  private darkBgCache: HTMLCanvasElement | null = null;
  private litPinkOverlayCache: HTMLCanvasElement | null = null;
  private settledDotsCache: HTMLCanvasElement | null = null;

  // Smooth 3D pointer parallax (-1 .. +1)
  private pointerTarget: Vec2 = { x: 0, y: 0 };
  private pointerCurrent: Vec2 = { x: 0, y: 0 };

  private lastBurstTime = -1;
  private trailDropAccum = 0;

  constructor(canvas: HTMLCanvasElement, greetingText: string) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    this.ctx = context;
    this.greetingText = greetingText;

    for (let i = 0; i < MAX_EPHEMERAL; i++) {
      this.ephemeralPool.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        life: 1,
        size: 2,
        color: '#fff6fa',
      });
    }

    this.buildSprites();

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.quality = computeQualityProfile({
      width: window.innerWidth || 1024,
      height: window.innerHeight || 768,
      hardwareConcurrency: navigator.hardwareConcurrency || 4,
      devicePixelRatio: window.devicePixelRatio || 1,
      reducedMotion,
    });

    this.resize(window.innerWidth || 1024, window.innerHeight || 768);
  }

  public getLayout(): { envelopeCenter: Vec2; isMobile: boolean } {
    return {
      envelopeCenter: this.world.composition.envelopeCenter,
      isMobile: this.world.composition.isMobile,
    };
  }

  public setPointerNormalized(nx: number, ny: number): void {
    this.pointerTarget.x = Math.max(-1, Math.min(1, nx));
    this.pointerTarget.y = Math.max(-1, Math.min(1, ny));
  }

  public spawnInteractiveTrail(x: number, y: number): void {
    if (this.quality.reducedMotion) return;
    const cols = ['#fff6fa', '#ffb8d8', '#ffe494', '#ff7aa8'];
    for (let i = 0; i < 2; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 10 + Math.random() * 24;
      this.emitEphemeral(
        x + (Math.random() - 0.5) * 6,
        y + (Math.random() - 0.5) * 6,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 6,
        0.55 + Math.random() * 0.4,
        1.6 + Math.random() * 1.4,
        cols[Math.floor(Math.random() * cols.length)],
      );
    }
  }

  public spawnBurst(x: number, y: number, count = 18, colorBias?: string): void {
    const cols = colorBias
      ? [colorBias, '#fff8fc', '#ffe48a', '#ff9ec8']
      : ['#fff8fc', '#ffe48a', '#ff9ec8', '#ff5978', '#9beeff'];
    const actualCount = this.quality.reducedMotion ? Math.min(6, count) : count;
    for (let i = 0; i < actualCount; i++) {
      const angle = (i / actualCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 28 + Math.random() * 76;
      this.emitEphemeral(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 12,
        0.7 + Math.random() * 0.55,
        1.8 + Math.random() * 1.8,
        cols[i % cols.length],
      );
    }
  }

  /**
   * Emits soft champagne & pearl sparkles lifting slowly around the letter edges
   * right as the viewer finishes reading.
   */
  public spawnLetterEdgeSparkles(rect: { left: number; top: number; width: number; height: number }): void {
    const cols = ['#fff8fc', '#ffe494', '#ffc4e0', '#ffb3d6'];
    const count = this.quality.reducedMotion ? 4 : 9;
    for (let i = 0; i < count; i++) {
      // Distribute gently around the perimeter of the letter card
      const side = i % 4;
      let px = rect.left + Math.random() * rect.width;
      let py = rect.top + Math.random() * rect.height;
      if (side === 0) py = rect.top + (Math.random() - 0.5) * 14;
      else if (side === 1) py = rect.top + rect.height + (Math.random() - 0.5) * 14;
      else if (side === 2) px = rect.left + (Math.random() - 0.5) * 14;
      else px = rect.left + rect.width + (Math.random() - 0.5) * 14;

      this.emitEphemeral(
        px,
        py,
        (Math.random() - 0.5) * 14,
        -(16 + Math.random() * 26),
        1.4 + Math.random() * 1.1,
        1.5 + Math.random() * 1.4,
        cols[i % cols.length],
      );
    }
  }

  /**
   * Dissolves the closing letter into a graceful rising veil of luminous champagne-pink
   * and golden particles drifting upward into the peaceful Christmas sky.
   */
  public spawnLetterDissolve(rect: { left: number; top: number; width: number; height: number }): void {
    const cols = ['#fff8fc', '#ffe494', '#ffb8d8', '#ff9ec8', '#ffd8eb'];
    const count = this.quality.reducedMotion ? 18 : 56;
    for (let i = 0; i < count; i++) {
      const px = rect.left + Math.random() * rect.width;
      const py = rect.top + Math.random() * rect.height;
      this.emitEphemeral(
        px,
        py,
        (Math.random() - 0.5) * 28,
        -(22 + Math.random() * 48),
        1.5 + Math.random() * 1.35,
        1.7 + Math.random() * 1.8,
        cols[i % cols.length],
      );
    }
  }

  /**
   * Cleanly resets all transient particle states, milestone bursts, and ambient motion
   * on the existing engine instance so Replay starts genuinely from the dark first spark.
   */
  public resetExperience(): void {
    this.lastBurstTime = -1;
    this.trailDropAccum = 0;
    this.pointerTarget = { x: 0, y: 0 };
    for (let i = 0; i < MAX_EPHEMERAL; i++) {
      this.ephemeralPool[i].active = false;
      this.ephemeralPool[i].age = 0;
    }
    this.ephemeralCursor = 0;
    this.initAtmosphere();
  }

  public rebuildGreetingParticles(): void {
    this.world = buildChristmasWorld(
      this.width,
      this.height,
      this.greetingText,
      this.quality.density,
    );
    this.magicLayout = buildIntroMagicLayout(this.world.composition);
    this.buildSettledDotsCache();
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(480, height);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.quality = computeQualityProfile({
      width: this.width,
      height: this.height,
      hardwareConcurrency: navigator.hardwareConcurrency || 4,
      devicePixelRatio: window.devicePixelRatio || 1,
      reducedMotion,
    });

    this.dpr = this.quality.maxDpr;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.world = buildChristmasWorld(
      this.width,
      this.height,
      this.greetingText,
      this.quality.density,
    );
    this.magicLayout = buildIntroMagicLayout(this.world.composition);

    this.buildBackgroundCaches();
    this.buildSettledDotsCache();
    this.initAtmosphere();
  }

  public render(params: RenderParams): void {
    const { elapsed, dt, recedeFactor, convergenceFactor, stage } = params;
    const ctx = this.ctx;

    const pLerp = Math.min(1, dt * 4.5);
    this.pointerCurrent.x = lerp(this.pointerCurrent.x, this.pointerTarget.x, pLerp);
    this.pointerCurrent.y = lerp(this.pointerCurrent.y, this.pointerTarget.y, pLerp);

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Dark velvet midnight background -> progressively warms into dreamy Pink Dream twilight
    //    as the spark lights up the hearth, candles, and Christmas tree!
    this.drawDarkToLitBackdrop(ctx, elapsed, recedeFactor);

    // 2. Subtle distant stars in the night sky
    this.drawSkyStars(ctx, elapsed, recedeFactor);

    const worldOpacity = lerp(1, 0.34, recedeFactor);

    // 3. Soft warm pastel-pink & golden candlelight halos behind hearth, tree & star
    this.drawRoomAmbientGlows(ctx, elapsed, worldOpacity);

    // 4. Crisp structured Christmas dot-matrix artwork (every object sweeps/rises/pops/spins in!)
    this.drawChristmasDots(ctx, elapsed, worldOpacity, convergenceFactor);

    // 5. Live crackling hearth fire, rising embers, and flickering candle flames
    this.drawFlamesAndEmbers(ctx, elapsed, dt, worldOpacity);

    // 6. Twinkling colorful + pastel-pink fairy bulbs & radiant Christmas tree crown star
    this.drawTreeStarAndBulbs(ctx, elapsed, worldOpacity);

    // 7. Cute floating "z" motes above the curled-up cat (desktop)
    this.drawCatSleepZzz(ctx, elapsed, worldOpacity);

    // 7.5. Parallel opening magic shows (snowflakes, constellation + shooting star, gift box, wreath, small heart, portrait sweep)
    if (elapsed < 13.4 && recedeFactor < 0.15) {
      this.drawIntroMagicShows(ctx, elapsed, worldOpacity);
    }

    // 8. Guiding Spark with silky shooting-star ribbon & awakening dust motes
    this.drawGuidingSpark(ctx, elapsed, dt, stage, worldOpacity, convergenceFactor);

    // 9. Falling symmetrical snowflakes, pastel sakura petals & foreground luminous dust
    this.drawSnowAndPetals(ctx, elapsed, dt, recedeFactor, stage === 'farewell');

    // 9.5. FINAL MAGIC MOMENT — Giant Light Heart drawn right in front of the viewer
    if (
      elapsed >= INTRO_MAGIC_MARKS.GIANT_HEART_START &&
      elapsed <= INTRO_MAGIC_MARKS.GIANT_HEART_END &&
      recedeFactor < 0.15 &&
      (stage === 'world' || stage === 'drawing')
    ) {
      this.drawGiantLightHeartFinale(ctx, elapsed);
    }

    // 10. Gentle twilight dimming veil when focusing on the envelope, letter, or serene farewell
    if (recedeFactor > 0.01) {
      const veilOpacity = stage === 'farewell' ? recedeFactor * 0.48 : recedeFactor * 0.56;
      ctx.fillStyle = `rgba(18, 9, 28, ${veilOpacity.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 11. Ephemeral sparkles (trail drops, interactive touches, wax-seal & letter-dissolve motes)
    this.updateAndDrawEphemerals(ctx, dt);

    ctx.restore();
  }

  private buildBackgroundCaches(): void {
    const cw = Math.max(1, Math.round(this.width * 0.5));
    const ch = Math.max(1, Math.round(this.height * 0.5));

    // Cache A: Quiet dark midnight room before the spark wakes up
    const dark = document.createElement('canvas');
    dark.width = cw;
    dark.height = ch;
    const dg = dark.getContext('2d');
    if (dg) {
      const grad = dg.createLinearGradient(0, 0, 0, ch);
      grad.addColorStop(0, '#07040c');
      grad.addColorStop(0.55, '#100818');
      grad.addColorStop(1, '#190c20');
      dg.fillStyle = grad;
      dg.fillRect(0, 0, cw, ch);
      this.darkBgCache = dark;
    }

    // Cache B: Dreamy Pastel-Pink & Rose-Velvet illuminated room atmosphere
    // Fades in gracefully as the spark ignites the fireplace and Christmas tree!
    const lit = document.createElement('canvas');
    lit.width = cw;
    lit.height = ch;
    const lg = lit.getContext('2d');
    if (lg) {
      const comp = this.world.composition;
      const sx = cw / this.width;
      const sy = ch / this.height;

      // Subtle dusty-rose twilight wash across the night room (keeps deep contrast so colors POP!)
      const wash = lg.createLinearGradient(0, 0, 0, ch);
      wash.addColorStop(0, '#160b24');
      wash.addColorStop(0.45, '#2b1436');
      wash.addColorStop(0.82, '#441f46');
      wash.addColorStop(1, '#58284e');
      lg.fillStyle = wash;
      lg.fillRect(0, 0, cw, ch);

      // Soft pastel-pink magical aura radiating from the room center & hearth
      const hx = comp.hearthFirePos.x * sx;
      const hy = comp.hearthFirePos.y * sy;
      const hearthPink = lg.createRadialGradient(hx, hy, 4, hx, hy, Math.max(cw, ch) * 0.58);
      hearthPink.addColorStop(0, 'rgba(255, 168, 198, 0.32)');
      hearthPink.addColorStop(0.42, 'rgba(232, 126, 172, 0.16)');
      hearthPink.addColorStop(1, 'rgba(42, 18, 48, 0)');
      lg.fillStyle = hearthPink;
      lg.fillRect(0, 0, cw, ch);

      // Pastel blush-lavender glow cradling the Christmas tree
      const tx = comp.starPos.x * sx;
      const ty = (comp.starPos.y + comp.treeH * 0.5) * sy;
      const treePink = lg.createRadialGradient(tx, ty, 4, tx, ty, Math.max(cw, ch) * 0.44);
      treePink.addColorStop(0, 'rgba(255, 192, 222, 0.24)');
      treePink.addColorStop(0.55, 'rgba(196, 132, 206, 0.1)');
      treePink.addColorStop(1, 'rgba(42, 18, 48, 0)');
      lg.fillStyle = treePink;
      lg.fillRect(0, 0, cw, ch);

      // Cozy room floor line subtle gradient
      const floorY = comp.treeBaseY * sy;
      const floorGrad = lg.createLinearGradient(0, floorY - 6, 0, ch);
      floorGrad.addColorStop(0, 'rgba(255, 196, 218, 0.12)');
      floorGrad.addColorStop(0.25, 'rgba(54, 24, 54, 0.35)');
      floorGrad.addColorStop(1, 'rgba(22, 10, 28, 0.65)');
      lg.fillStyle = floorGrad;
      lg.fillRect(0, floorY - 6, cw, ch - floorY + 6);

      this.litPinkOverlayCache = lit;
    }
  }

  private buildSettledDotsCache(): void {
    const cache = document.createElement('canvas');
    cache.width = Math.max(1, Math.round(this.width * this.dpr));
    cache.height = Math.max(1, Math.round(this.height * this.dpr));
    const g = cache.getContext('2d');
    if (!g) return;

    g.scale(this.dpr, this.dpr);
    for (let i = 0; i < this.world.dots.length; i++) {
      const d = this.world.dots[i];
      g.globalAlpha = d.weight;
      g.fillStyle = d.color;
      g.fillRect(d.tx - d.size * 0.5, d.ty - d.size * 0.5, d.size, d.size);
    }
    g.globalAlpha = 1;
    this.settledDotsCache = cache;
  }

  private buildSprites(): void {
    const glowColors = [
      '#fff8fc',
      '#ffb8d8',
      '#ff9ec8',
      '#ff7aa8',
      '#ffe48a',
      '#ffe494',
      '#ffe566',
      '#ffe77a',
      '#ffe885',
      '#ffd966',
      '#ffb86b',
      '#ff944d',
      '#ff4d6d',
      '#ff476c',
      '#ff3b5c',
      '#ff335c',
      '#ff547a',
      '#ff5978',
      '#e85d9e',
      '#ff8ec8',
      '#ff99cc',
      '#ffb0d8',
      '#ffb3d6',
      '#ffb8dc',
      '#ffc4e0',
      '#ffd8eb',
      '#7ee8ff',
      '#7ce8ff',
      '#7ce6ff',
      '#8ae8ff',
      '#8aeaff',
      '#9beeff',
      '#fff5fa',
      '#fff6fa',
    ];

    for (const hex of glowColors) {
      if (this.glowSprites.has(hex)) continue;
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 32;
      const g = c.getContext('2d');
      if (!g) continue;
      const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.25, hex);
      grad.addColorStop(0.58, this.hexWithAlpha(hex, 0.32));
      grad.addColorStop(1, this.hexWithAlpha(hex, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
      this.glowSprites.set(hex, c);
    }

    const sc = document.createElement('canvas');
    sc.width = 48;
    sc.height = 48;
    const sg = sc.getContext('2d');
    if (sg) {
      sg.translate(24, 24);
      const drawRay = (len: number, thick: number) => {
        const rg = sg.createLinearGradient(-len, 0, len, 0);
        rg.addColorStop(0, 'rgba(255, 250, 232, 0)');
        rg.addColorStop(0.5, 'rgba(255, 250, 232, 0.96)');
        rg.addColorStop(1, 'rgba(255, 250, 232, 0)');
        sg.fillStyle = rg;
        sg.beginPath();
        sg.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
        sg.fill();
      };
      drawRay(22, 1.5);
      sg.rotate(Math.PI / 2);
      drawRay(22, 1.5);
      sg.rotate(Math.PI / 4);
      drawRay(12, 0.9);
      sg.rotate(Math.PI / 2);
      drawRay(12, 0.9);
      this.sparkleSprite = sc;
    }

    // Symmetrical 6-point crystalline snowflake sprite for crisp foreground winter magic
    const fc = document.createElement('canvas');
    fc.width = 32;
    fc.height = 32;
    const fg = fc.getContext('2d');
    if (fg) {
      fg.translate(16, 16);
      fg.strokeStyle = '#fff8fd';
      fg.lineCap = 'round';
      for (let arm = 0; arm < 6; arm++) {
        fg.save();
        fg.rotate((arm * Math.PI) / 3);
        fg.lineWidth = 1.35;
        fg.beginPath();
        fg.moveTo(0, 0);
        fg.lineTo(0, -12.5);
        // Symmetric chevron branches along each arm
        fg.moveTo(0, -5.5);
        fg.lineTo(-3.4, -8.5);
        fg.moveTo(0, -5.5);
        fg.lineTo(3.4, -8.5);
        fg.moveTo(0, -9);
        fg.lineTo(-2.4, -11.3);
        fg.moveTo(0, -9);
        fg.lineTo(2.4, -11.3);
        fg.stroke();
        fg.restore();
      }
      fg.fillStyle = '#ffffff';
      fg.beginPath();
      fg.arc(0, 0, 1.8, 0, Math.PI * 2);
      fg.fill();
      this.snowflakeSprite = fc;
    }
  }

  private getGlowSprite(hex: string): HTMLCanvasElement | undefined {
    return this.glowSprites.get(hex) ?? this.glowSprites.get('#fff8fc');
  }

  private hexWithAlpha(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private initAtmosphere(): void {
    const rng = createRng(881225);
    const starCols = ['#fff8fc', '#ffb8d8', '#ffe48a', '#9beeff'];

    this.skyStars = [];
    for (let i = 0; i < this.quality.skyStarCount; i++) {
      this.skyStars.push({
        x: rng() * this.width,
        y: rng() * this.height * 0.62,
        size: 0.9 + rng() * 1.4,
        alpha: 0.25 + rng() * 0.55,
        speed: 0.9 + rng() * 2.0,
        phase: rng() * Math.PI * 2,
        color: starCols[i % starCols.length],
      });
    }

    this.snowFlakes = [];
    for (let i = 0; i < this.quality.ambientSnowCount; i++) {
      const isPetal = i % 4 === 0;
      const depth = 0.55 + rng() * 0.85;
      this.snowFlakes.push({
        x: rng() * this.width,
        y: rng() * this.height,
        vy: (14 + rng() * 24) * depth,
        vx: (rng() - 0.5) * 10,
        size: isPetal ? 2.6 + rng() * 2.1 : 1.3 + rng() * 1.9,
        alpha: (isPetal ? 0.55 : 0.42) + rng() * 0.42,
        swayPhase: rng() * Math.PI * 2,
        swaySpeed: 0.65 + rng() * 1.1,
        depth,
        isPetal,
        rot: rng() * Math.PI * 2,
        rotSpeed: (rng() - 0.5) * 1.2,
        color: isPetal ? (i % 8 === 0 ? '#ff94c2' : '#ffc8e2') : '#fff6fb',
      });
    }

    // Hearth rising embers
    this.embers = [];
    const comp = this.world.composition;
    for (let i = 0; i < (comp.isMobile ? 10 : 16); i++) {
      this.embers.push({
        x: comp.hearthFirePos.x + (rng() - 0.5) * comp.fireplaceW * 0.3,
        y: comp.hearthFirePos.y + (rng() - 0.5) * 24,
        vx: (rng() - 0.5) * 12,
        vy: -(18 + rng() * 28),
        age: rng() * 1.6,
        life: 1.1 + rng() * 1.0,
        size: 1.5 + rng() * 1.4,
      });
    }
  }

  private drawDarkToLitBackdrop(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    recedeFactor: number,
  ): void {
    const hearthLit = smoothstep(2.55, 5.2, elapsed) * 0.65;
    const treeLit = smoothstep(8.4, 11.2, elapsed) * 0.35;
    const roomLight = clamp01(hearthLit + treeLit) * lerp(1, 0.72, recedeFactor);

    if (roomLight < 0.99) {
      if (this.darkBgCache) {
        ctx.drawImage(this.darkBgCache, 0, 0, this.width, this.height);
      } else {
        ctx.fillStyle = '#090511';
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }

    if (roomLight > 0.01 && this.litPinkOverlayCache) {
      ctx.save();
      ctx.globalAlpha = roomLight;
      ctx.drawImage(this.litPinkOverlayCache, 0, 0, this.width, this.height);
      ctx.restore();
    }
  }

  private drawSkyStars(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    recedeFactor: number,
  ): void {
    const px = -this.pointerCurrent.x * 6;
    const py = -this.pointerCurrent.y * 4;
    const baseVis = lerp(0.38, 0.85, smoothstep(0.6, 5.0, elapsed)) * lerp(1, 0.5, recedeFactor);

    ctx.save();
    for (const s of this.skyStars) {
      const tw = 0.48 + 0.52 * Math.sin(elapsed * s.speed + s.phase);
      ctx.globalAlpha = s.alpha * tw * baseVis;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x + px, s.y + py, s.size, s.size);
    }
    ctx.restore();
  }

  private drawRoomAmbientGlows(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    worldOpacity: number,
  ): void {
    const comp = this.world.composition;
    const px = this.pointerCurrent.x * 8;
    const py = this.pointerCurrent.y * 5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Warm golden-rose hearth glow flickering subtly inside the firebox
    const fireOn = smoothstep(2.7, 3.6, elapsed) * worldOpacity;
    if (fireOn > 0.01) {
      const sprite = this.getGlowSprite('#ff944d');
      if (sprite) {
        const flicker = 0.88 + 0.12 * Math.sin(elapsed * 8.4) * Math.cos(elapsed * 3.7);
        const r = comp.fireplaceW * 0.44 * flicker;
        ctx.globalAlpha = 0.36 * fireOn;
        ctx.drawImage(
          sprite,
          comp.hearthFirePos.x + px - r,
          comp.hearthFirePos.y + py - r,
          r * 2,
          r * 2,
        );
      }
    }

    // Soft pastel-pink & golden glow behind the Christmas tree star
    const starOn = smoothstep(8.6, 9.4, elapsed) * worldOpacity;
    if (starOn > 0.01) {
      const sprite = this.getGlowSprite('#ffe48a');
      if (sprite) {
        const pulse = 0.92 + 0.08 * Math.sin(elapsed * 3.1);
        const r = (comp.isMobile ? 48 : 66) * pulse;
        ctx.globalAlpha = 0.46 * starOn;
        ctx.drawImage(
          sprite,
          comp.starPos.x + px - r,
          comp.starPos.y + py - r,
          r * 2,
          r * 2,
        );
      }
    }

    ctx.restore();
  }

  private drawChristmasDots(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    worldOpacity: number,
    convergenceFactor: number,
  ): void {
    const dots = this.world.dots;
    const reduced = this.quality.reducedMotion;
    const comp = this.world.composition;
    const envX = comp.envelopeCenter.x;
    const envY = comp.envelopeCenter.y;
    const ptrX = this.pointerCurrent.x * 9;
    const ptrY = this.pointerCurrent.y * 5;

    // Fast path: once all objects & completion waves have settled, blit the crisp dot-matrix room
    // in one single drawImage call (< 0.5ms) with gentle living micro-breath!
    if (elapsed > 15.6 && this.settledDotsCache) {
      const microFloat = reduced ? 0 : Math.sin(elapsed * 1.15) * 0.8;
      ctx.save();
      ctx.globalAlpha = worldOpacity;
      ctx.drawImage(
        this.settledDotsCache,
        ptrX * 0.35,
        ptrY * 0.35 + microFloat,
        this.width,
        this.height,
      );

      if (convergenceFactor > 0.001) {
        const conv = easeInOutSine(convergenceFactor);
        const rx = comp.isMobile ? 136 : 186;
        const ry = comp.isMobile ? 98 : 132;
        const orbitCount = comp.isMobile ? 42 : 68;
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < orbitCount; k++) {
          const idx = Math.floor((k / orbitCount) * dots.length);
          const d = dots[idx];
          if (!d) continue;
          const ang = d.phase + elapsed * 0.65 + conv * 2.8;
          const ox = lerp(d.tx, envX + Math.cos(ang) * rx, conv);
          const oy = lerp(d.ty, envY + Math.sin(ang) * ry, conv);
          ctx.globalAlpha = 0.85 * conv;
          ctx.fillStyle = k % 3 === 0 ? '#ffe48a' : k % 3 === 1 ? '#ffb8d8' : '#fff8fc';
          ctx.fillRect(ox - 1.8, oy - 1.8, 3.6, 3.6);
        }
      }
      ctx.restore();
      return;
    }

    ctx.save();
    // Normal source-over keeps festive reds, pine greens, rose bricks & gold razor crisp!
    ctx.globalCompositeOperation = 'source-over';

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      if (elapsed < d.appearAt) continue;

      const localT = elapsed - d.appearAt;
      const objT = Math.max(0, elapsed - d.objStart);
      const reveal = reduced ? 1 : clamp01(localT / 0.28);

      let x = d.tx;
      let y = d.ty;

      // Coordinated object-level physics inspired by noel.mp4 (rise, drop, spin, pop, hop, letter)
      if (!reduced && objT < 1.15) {
        if (d.motion === 'rise') {
          const e = easeOutBack(clamp01(objT / 0.65), 0.7);
          y += (1 - e) * 38;
        } else if (d.motion === 'drop') {
          const e = easeOutBack(clamp01(objT / 0.55), 1.3);
          y -= (1 - e) * 42;
          const sway = Math.sin(objT * 10) * (1 - clamp01(objT / 0.9)) * 4;
          x += sway * ((d.ty - d.ay) / 50);
        } else if (d.motion === 'spin') {
          const e = easeOutCubic(clamp01(objT / 0.75));
          const ang = (1 - e) * -1.45;
          const rx = d.tx - d.ax;
          const ry = d.ty - d.ay;
          const s = lerp(0.45, 1, e);
          x = d.ax + (rx * Math.cos(ang) - ry * Math.sin(ang)) * s;
          y = d.ay + (rx * Math.sin(ang) + ry * Math.cos(ang)) * s;
        } else if (d.motion === 'hop' || d.motion === 'pop') {
          const e = easeOutBack(clamp01(objT / 0.48), 1.6);
          const s = lerp(0.35, 1, e);
          x = d.ax + (d.tx - d.ax) * s;
          y = d.ay + (d.ty - d.ay) * s - Math.sin(clamp01(objT / 0.45) * Math.PI) * 10;
        } else if (d.motion === 'letter') {
          const e = easeOutBack(clamp01(localT / 0.42), 1.5);
          y += (1 - e) * 18;
        }
      }

      // Apply subtle 3D parallax (window far, hearth mid, tree/gifts near)
      const depth =
        d.group === 'window' ? 0.35 : d.group === 'tree' || d.group === 'gift' ? 1.1 : 0.78;
      x += ptrX * (depth - 0.5);
      y += ptrY * (depth - 0.5);

      let alpha = reveal * worldOpacity;

      // Smooth magical transition: ~14% of scene dots detach and swirl around the envelope!
      if (convergenceFactor > 0.001 && i % 7 === 0 && d.group !== 'greeting') {
        const conv = easeInOutSine(convergenceFactor);
        const orbitAng = d.phase + elapsed * 0.6 + conv * 2.6;
        const rx = comp.isMobile ? 136 : 184;
        const ry = comp.isMobile ? 98 : 130;
        x = lerp(x, envX + Math.cos(orbitAng) * rx, conv);
        y = lerp(y, envY + Math.sin(orbitAng) * ry, conv);
        alpha = lerp(alpha, 0.85, conv);
      }

      if (alpha < 0.03) continue;

      // Sparkling bright leading edge right as each dot materializes
      const isEdgeSpark = !reduced && localT < 0.22;

      // Subtle champagne-pearl completion light wave sweeping across each finished object!
      let waveBoost = 0;
      if (!reduced && elapsed >= d.completeAt && elapsed <= d.completeAt + 0.9) {
        const waveT = (elapsed - d.completeAt) / 0.9;
        const posNorm = clamp01(((d.tx - d.ax) / 140 + 0.5) * 0.55 + ((d.ay - d.ty) / 160 + 0.5) * 0.45);
        const dist = Math.abs(posNorm - waveT);
        if (dist < 0.16) {
          waveBoost = (1 - dist / 0.16) * (1 - waveT * 0.4);
        }
      }

      const sz = isEdgeSpark
        ? d.size * 1.3
        : waveBoost > 0.25
          ? d.size * (1 + waveBoost * 0.2)
          : d.size;

      ctx.globalAlpha = clamp01(alpha * d.weight + waveBoost * 0.28);
      ctx.fillStyle = isEdgeSpark || waveBoost > 0.55 ? '#fff8ec' : d.color;
      ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
    }

    ctx.restore();
  }

  private drawFlamesAndEmbers(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    dt: number,
    worldOpacity: number,
  ): void {
    const comp = this.world.composition;
    const px = this.pointerCurrent.x * 6;
    const py = this.pointerCurrent.y * 4;
    const reduced = this.quality.reducedMotion;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const f of this.world.flames) {
      if (elapsed < f.appearAt) continue;
      const grow = easeOutCubic(clamp01((elapsed - f.appearAt) / 0.45));
      const fx = f.x + px;
      const fy = f.y + py;

      if (f.kind === 'hearth') {
        // Cohesive luminous dot-matrix fireplace flame (flickering ember-coral -> amber -> warm gold -> cream core)
        const baseW = comp.fireplaceW * 0.34 * grow;
        const baseH = comp.fireplaceH * 0.38 * grow;
        const step = comp.isMobile ? 4.4 : 5.2;
        const dotSz = step * 0.72;
        const phaseT = reduced ? 0.5 : elapsed;

        // Soft warm hearth glow cushion behind the mosaic fire dots
        const hearthGlow = this.getGlowSprite('#ffb86b');
        if (hearthGlow) {
          const gr = Math.max(baseW, baseH) * 1.15;
          const pulse = reduced ? 1 : 0.92 + 0.08 * Math.sin(elapsed * 6.4);
          ctx.globalAlpha = 0.42 * worldOpacity * grow * pulse;
          ctx.drawImage(hearthGlow, fx - gr, fy - baseH * 0.48 - gr, gr * 2, gr * 2);
        }

        const cols = Math.max(4, Math.floor((baseW * 1.15) / step));
        const rows = Math.max(5, Math.floor((baseH * 1.1) / step));

        ctx.globalCompositeOperation = 'source-over';
        for (let r = 0; r < rows; r++) {
          const v = r / Math.max(1, rows - 1); // 0 at hearth base -> 1 at flame tips
          const dy = -r * step;
          for (let c = -cols; c <= cols; c++) {
            const u = c / Math.max(1, cols); // -1..1 across firebox
            const sway =
              Math.sin(phaseT * 5.4 + v * 4.2 + u * 2.1) * 0.14 * v +
              Math.cos(phaseT * 7.8 - v * 5.6) * 0.06 * v;
            const su = u - sway;

            // Multi-peak organic fire silhouette (taller central tongue + two lively side tongues)
            const wavePeak =
              0.78 +
              0.24 * Math.sin(phaseT * 6.8 + u * 5.2) +
              0.14 * Math.cos(phaseT * 9.1 - u * 8.4);
            const envelope = Math.max(0, 1 - Math.pow(Math.abs(su) * 1.18, 1.55)) * wavePeak;
            const intensity = envelope - v * 0.92;
            if (intensity <= 0.05) continue;

            const flicker =
              0.72 + 0.28 * Math.sin(phaseT * 11.5 + c * 1.9 - r * 1.4);
            const heat = clamp01(intensity * 1.55 * flicker);
            if (heat < 0.14) continue;

            const dx = c * step;
            let color = '#ff5a63'; // warm blush-crimson outer tip
            if (heat > 0.78) color = '#fff7cc'; // bright cream-gold core
            else if (heat > 0.56) color = '#ffd966'; // rich golden flame
            else if (heat > 0.34) color = '#ff8e47'; // lively tangerine-amber

            ctx.globalAlpha = clamp01(heat * 1.15) * worldOpacity * grow;
            ctx.fillStyle = color;
            const s = dotSz * (0.76 + heat * 0.32);
            ctx.fillRect(fx + dx - s * 0.5, fy + dy - s * 0.5, s, s);
          }
        }
        ctx.globalCompositeOperation = 'lighter';

        // Rising glowing fire embers
        const emberSprite = this.getGlowSprite('#ffe48a');
        for (const em of this.embers) {
          if (!reduced) {
            em.age += dt;
            em.x += (em.vx + Math.sin(elapsed * 5 + em.size) * 8) * dt;
            em.y += em.vy * dt;
            if (em.age >= em.life) {
              em.age = 0;
              em.x = comp.hearthFirePos.x + (Math.random() - 0.5) * comp.fireplaceW * 0.24;
              em.y = comp.treeBaseY - 14;
            }
          }
          const u = em.age / em.life;
          ctx.globalAlpha = (1 - u) * 0.85 * worldOpacity * grow;
          if (emberSprite) {
            const r = em.size * 2.4;
            ctx.drawImage(emberSprite, em.x + px - r, em.y + py - r, r * 2, r * 2);
          }
        }
      } else {
        // Mantel candle flame
        const flicker = reduced ? 1 : 0.86 + 0.18 * Math.sin(elapsed * 11 + fx);
        const sway = reduced ? 0 : Math.sin(elapsed * 8 + fx) * 1.4;
        const fh = 13 * f.scale * grow * flicker;
        const fw = 4.6 * f.scale * grow;

        const halo = this.getGlowSprite('#ffe48a');
        if (halo) {
          const hr = 22 * f.scale * grow * flicker;
          ctx.globalAlpha = 0.48 * worldOpacity;
          ctx.drawImage(halo, fx - hr, fy - fh * 0.4 - hr, hr * 2, hr * 2);
        }

        ctx.globalAlpha = 0.95 * worldOpacity;
        ctx.fillStyle = '#ffbc5c';
        ctx.beginPath();
        ctx.moveTo(fx - fw, fy);
        ctx.quadraticCurveTo(fx - fw * 0.6, fy - fh * 0.6, fx + sway, fy - fh);
        ctx.quadraticCurveTo(fx + fw * 0.6, fy - fh * 0.6, fx + fw, fy);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fffbe6';
        ctx.beginPath();
        ctx.ellipse(fx + sway * 0.3, fy - fh * 0.35, fw * 0.42, fh * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawTreeStarAndBulbs(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    worldOpacity: number,
  ): void {
    const comp = this.world.composition;
    const px = this.pointerCurrent.x * 9;
    const py = this.pointerCurrent.y * 5;
    const reduced = this.quality.reducedMotion;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Alternating fairy lights & glossy specular Christmas baubles (quả châu)
    for (const b of this.world.bulbs) {
      if (elapsed < b.appearAt) continue;
      const pop = easeOutBack(clamp01((elapsed - b.appearAt) / 0.35), 1.4);
      const bx = b.x + px * 0.6;
      const by = b.y + py * 0.6;

      if (b.kind === 'bauble') {
        // Glossy Christmas ornament with gentle breathing sheen & crisp specular highlight!
        const shimmer = reduced ? 0.85 : 0.72 + 0.28 * Math.sin(elapsed * 2.1 + b.phase);
        const r = b.size * pop;

        // Soft restrained color halo (never blurs the tree silhouette)
        const sprite = this.getGlowSprite(b.color);
        if (sprite) {
          const hr = r * 2.15;
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = shimmer * 0.36 * worldOpacity;
          ctx.drawImage(sprite, bx - hr, by - hr, hr * 2, hr * 2);
        }

        // Crisp spherical bauble body in normal source-over so colors stay rich and sculptural
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.96 * worldOpacity;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.82, 0, Math.PI * 2);
        ctx.fill();

        // Tiny golden hanging cap at top of ornament
        ctx.fillStyle = '#ffe28a';
        ctx.fillRect(bx - r * 0.22, by - r * 0.98, r * 0.44, r * 0.26);

        // Specular pearl-white reflection highlight glint on upper-left of bauble
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = (0.72 + 0.28 * shimmer) * worldOpacity;
        ctx.beginPath();
        ctx.arc(bx - r * 0.28, by - r * 0.28, Math.max(1.1, r * 0.26), 0, Math.PI * 2);
        ctx.fill();

        ctx.globalCompositeOperation = 'lighter';
      } else {
        // Alternating staggered wave rhythm for garland & wreath fairy lights
        const waveCycle = elapsed * 2.4 - b.waveGroup * 2.1;
        const altGlow = reduced
          ? 0.88
          : 0.36 + 0.64 * Math.pow(0.5 + 0.5 * Math.sin(waveCycle + b.phase * 0.35), 2);

        const sprite = this.getGlowSprite(b.color);
        if (sprite) {
          const r = b.size * (1.8 + altGlow * 0.9) * pop;
          ctx.globalAlpha = altGlow * 0.62 * worldOpacity;
          ctx.drawImage(sprite, bx - r, by - r, r * 2, r * 2);
        }

        ctx.globalAlpha = (0.55 + 0.45 * altGlow) * worldOpacity;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(bx, by, b.size * 0.62 * pop, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Subtle luminous light glints traveling gracefully along the garlands
    if (!reduced && elapsed > 10.6 && this.world.lightRibbons.length > 0) {
      const glintSprite = this.getGlowSprite('#ffe48a');
      if (glintSprite) {
        for (let rIdx = 0; rIdx < this.world.lightRibbons.length; rIdx++) {
          const pts = this.world.lightRibbons[rIdx];
          if (pts.length < 2) continue;
          // Staggered quiet travel so only 1–2 ribbons shimmer softly at a time
          const cycle = (elapsed * 0.26 + rIdx * 0.37) % 1.8;
          if (cycle > 1.0) continue;
          const posF = cycle * (pts.length - 1);
          const i0 = Math.floor(posF);
          const i1 = Math.min(pts.length - 1, i0 + 1);
          const frac = posF - i0;
          const gx = lerp(pts[i0].x, pts[i1].x, frac) + px * 0.6;
          const gy = lerp(pts[i0].y, pts[i1].y, frac) + py * 0.6;
          const fade = Math.sin(cycle * Math.PI);
          const gr = (comp.isMobile ? 9 : 13) * fade;
          ctx.globalAlpha = fade * 0.72 * worldOpacity;
          ctx.drawImage(glintSprite, gx - gr, gy - gr, gr * 2, gr * 2);
        }
      }
    }

    // 3. Natural breathing pulse & crystalline cross-rays on top of the Golden Christmas Tree Star
    const starVis = smoothstep(8.68, 9.2, elapsed) * worldOpacity;
    if (starVis > 0.01 && this.sparkleSprite) {
      const sx = comp.starPos.x + px * 0.6;
      const sy = comp.starPos.y + py * 0.6;
      const slowPulse = reduced ? 1 : 0.88 + 0.18 * Math.sin(elapsed * 2.4);
      const flarePeak = reduced ? 0 : Math.pow(Math.max(0, Math.sin(elapsed * 0.85)), 8) * 0.32;
      const sr = (comp.isMobile ? 24 : 34) * (slowPulse + flarePeak);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(reduced ? 0 : elapsed * 0.28);
      ctx.globalAlpha = clamp01((0.8 + flarePeak) * starVis);
      ctx.drawImage(this.sparkleSprite, -sr, -sr, sr * 2, sr * 2);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawCatSleepZzz(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    worldOpacity: number,
  ): void {
    const comp = this.world.composition;
    if (comp.isMobile || elapsed < 8.6 || this.quality.reducedMotion) return;

    const fade = smoothstep(8.6, 9.5, elapsed) * worldOpacity;
    if (fade < 0.02) return;

    const baseX = comp.fireplaceCenterX - comp.fireplaceW * 0.45;
    const baseY = comp.treeBaseY - 34;

    ctx.save();
    ctx.font = 'italic 500 13px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = '#ffd8ea';
    for (let i = 0; i < 3; i++) {
      const life = (elapsed * 0.32 + i / 3) % 1;
      const zx = baseX - 4 + Math.sin(life * Math.PI * 2) * 5;
      const zy = baseY - life * 32;
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.72 * fade;
      ctx.fillText('z', zx, zy);
    }
    ctx.restore();
  }

  private drawGuidingSpark(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    dt: number,
    stage: string,
    worldOpacity: number,
    convergenceFactor: number,
  ): void {
    const pos = evaluateCatmullRom(this.world.sparkPath, elapsed);
    let sx = pos.x;
    let sy = pos.y;

    if (elapsed > 16.2) {
      const hoverT = elapsed - 16.2;
      sx += Math.sin(hoverT * 1.4) * 12;
      sy += Math.cos(hoverT * 1.9) * 6;
    }

    if (convergenceFactor > 0.001) {
      const c = easeInOutSine(convergenceFactor);
      sx = lerp(sx, this.world.composition.envelopeCenter.x, c);
      sy = lerp(sy, this.world.composition.envelopeCenter.y, c);
    }

    // Gently yield spotlight during the Giant Light Heart finale and quiet down once world finishes
    const heartYield =
      stage === 'drawing' || stage === 'world'
        ? 1 -
          smoothstep(
            INTRO_MAGIC_MARKS.GIANT_HEART_START - 0.15,
            INTRO_MAGIC_MARKS.GIANT_HEART_START + 0.35,
            elapsed,
          ) *
            (1 - smoothstep(INTRO_MAGIC_MARKS.GIANT_HEART_END - 0.2, INTRO_MAGIC_MARKS.GIANT_HEART_END + 0.5, elapsed))
        : 1;
    const worldCalmFade =
      stage === 'world' ? 1 - smoothstep(14.0, 15.2, elapsed) * 0.88 : 1;

    const sparkFade =
      (stage === 'letter' || stage === 'opening' || stage === 'farewell'
        ? 0
        : stage === 'envelope'
          ? 1 - smoothstep(0.35, 0.95, convergenceFactor)
          : 1) *
      heartYield *
      worldCalmFade;

    if (sparkFade <= 0.01) return;

    // Trigger celebratory bursts right as the spark lights up major landmarks
    const milestones = [2.65, 5.88, 8.72, 10.8, 12.02];
    for (const m of milestones) {
      if (elapsed >= m && this.lastBurstTime < m) {
        this.lastBurstTime = m;
        this.spawnBurst(sx, sy, this.world.composition.isMobile ? 14 : 22, '#ffe48a');
      }
    }

    // Shed falling glitter drops during active flight
    if (
      !this.quality.reducedMotion &&
      elapsed >= TIMELINE_MARKS.AWAKENING_START &&
      elapsed <= 15.2
    ) {
      this.trailDropAccum += dt;
      const interval = this.world.composition.isMobile ? 0.065 : 0.038;
      while (this.trailDropAccum >= interval) {
        this.trailDropAccum -= interval;
        const cols = ['#fff8fc', '#ffe48a', '#ffb8d8'];
        this.emitEphemeral(
          sx + (Math.random() - 0.5) * 8,
          sy + (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 18,
          12 + Math.random() * 24,
          0.65 + Math.random() * 0.45,
          1.4 + Math.random() * 1.3,
          cols[Math.floor(Math.random() * cols.length)],
        );
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Stage 1: The First Spark in the dark — tiny orbiting pink & gold motes awakening
    if (elapsed < 3.0) {
      const moteVis = (1 - smoothstep(2.0, 3.0, elapsed)) * smoothstep(0, 0.7, elapsed);
      const moteCount = this.world.composition.isMobile ? 14 : 22;
      const gather = smoothstep(1.3, 2.2, elapsed);
      const spPearl = this.getGlowSprite('#fff8fc');
      const spPink = this.getGlowSprite('#ffb8d8');

      for (let i = 0; i < moteCount; i++) {
        const ang = (i / moteCount) * Math.PI * 2 + elapsed * (0.5 + (i % 3) * 0.2);
        const orbitR = lerp(24 + (i % 5) * 12, 7 + (i % 3) * 4, gather);
        const mx = sx + Math.cos(ang) * orbitR;
        const my = sy + Math.sin(ang) * orbitR * 0.72;
        const r = 3.2 + (i % 3) * 1.2;
        ctx.globalAlpha = moteVis * (0.4 + 0.45 * Math.sin(elapsed * 3.4 + i));
        const sp = i % 2 === 0 ? spPearl : spPink;
        if (sp) ctx.drawImage(sp, mx - r, my - r, r * 2, r * 2);
      }
    }

    // Silky continuous two-pass shooting-star ribbon behind the flying spark (dissolves cleanly by t=14.6)
    const tailFade = 1 - smoothstep(13.8, 14.7, elapsed);
    if (elapsed >= 2.1 && tailFade > 0.01) {
      const samples = this.world.composition.isMobile ? 16 : 24;
      const tailSpan = 0.48;
      const pts: Vec2[] = [{ x: sx, y: sy }];
      for (let i = 1; i <= samples; i++) {
        const pastT = Math.max(0, elapsed - (i / samples) * tailSpan);
        pts.push(evaluateCatmullRom(this.world.sparkPath, pastT));
      }

      ctx.lineCap = 'round';
      for (let i = 0; i < pts.length - 1; i++) {
        const frac = i / (pts.length - 1);
        const falloff = (1 - frac) * (1 - frac);
        // Soft outer pastel-pink/gold aura pass
        ctx.strokeStyle = '#ffc8e2';
        ctx.lineWidth = lerp(6.2, 0.8, frac);
        ctx.globalAlpha = falloff * 0.28 * sparkFade * tailFade * worldOpacity;
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
        ctx.stroke();
        // Crisp inner pearl-white silky thread
        ctx.strokeStyle = '#fff9f2';
        ctx.lineWidth = lerp(2.8, 0.35, frac);
        ctx.globalAlpha = falloff * 0.62 * sparkFade * tailFade * worldOpacity;
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
        ctx.stroke();
      }
    }

    // Spark Core Halo + 4-Point Cross Star
    const breathe = 0.9 + 0.14 * Math.sin(elapsed * 4.4);
    const introGrow = smoothstep(0, 0.85, elapsed);
    const coreHalo = this.getGlowSprite('#ffe48a');
    if (coreHalo) {
      const r = lerp(18, 34, introGrow) * breathe;
      ctx.globalAlpha = 0.85 * sparkFade;
      ctx.drawImage(coreHalo, sx - r, sy - r, r * 2, r * 2);
    }

    if (this.sparkleSprite) {
      const sr = lerp(16, 26, introGrow) * breathe;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(elapsed * 0.5);
      ctx.globalAlpha = 0.94 * sparkFade;
      ctx.drawImage(this.sparkleSprite, -sr, -sr, sr * 2, sr * 2);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSnowAndPetals(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    dt: number,
    recedeFactor: number,
    isFarewell: boolean,
  ): void {
    const reduced = this.quality.reducedMotion;
    const appear = smoothstep(2.4, 7.5, elapsed);
    if (appear < 0.01) return;

    const ptrX = this.pointerCurrent.x * 16;
    const ptrY = this.pointerCurrent.y * 10;
    const speedMul = isFarewell ? 0.55 : 1.0;

    ctx.save();
    for (let i = 0; i < this.snowFlakes.length; i++) {
      const f = this.snowFlakes[i];
      if (!reduced) {
        f.y += f.vy * dt * speedMul;
        f.x += (f.vx + Math.sin(elapsed * f.swaySpeed + f.swayPhase) * 14) * dt * speedMul;
        f.rot += f.rotSpeed * dt * speedMul;
        if (f.y > this.height + 16) {
          f.y = -14;
          f.x = Math.random() * this.width;
        }
        if (f.x < -16) f.x = this.width + 14;
        if (f.x > this.width + 16) f.x = -14;
      }

      const drawX = f.x + ptrX * (f.depth - 0.5);
      const drawY = f.y + ptrY * (f.depth - 0.5);
      const baseAlpha = isFarewell ? lerp(1, 0.72, recedeFactor) : lerp(1, 0.45, recedeFactor);
      const alpha = f.alpha * appear * baseAlpha;

      if (f.isPetal) {
        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate(f.rot);
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size * 1.4, f.size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (i % 5 === 1 && f.depth > 0.9 && this.snowflakeSprite) {
        // Delicate 6-fold symmetrical foreground snowflake
        const r = f.size * 3.1;
        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate(f.rot * 0.5);
        ctx.globalAlpha = alpha * 0.88;
        ctx.drawImage(this.snowflakeSprite, -r, -r, r * 2, r * 2);
        ctx.restore();
      } else {
        ctx.globalAlpha = alpha * 0.82;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(drawX, drawY, f.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private emitEphemeral(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: string,
  ): void {
    const slot = this.ephemeralPool[this.ephemeralCursor];
    this.ephemeralCursor = (this.ephemeralCursor + 1) % MAX_EPHEMERAL;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.age = 0;
    slot.life = life;
    slot.size = size;
    slot.color = color;
  }

  private updateAndDrawEphemerals(ctx: CanvasRenderingContext2D, dt: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < MAX_EPHEMERAL; i++) {
      const e = this.ephemeralPool[i];
      if (!e.active) continue;
      e.age += dt;
      if (e.age >= e.life) {
        e.active = false;
        continue;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.92, dt * 60);
      e.vy += 12 * dt;

      const u = e.age / e.life;
      const alpha = (1 - u) * (1 - u) * 0.92;
      const sprite = this.getGlowSprite(e.color);
      if (!sprite) continue;
      const r = e.size * (2.5 - u * 1.0);
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, e.x - r, e.y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  /**
   * Renders the 6 parallel opening magic moments within the existing intro duration:
   * symmetrical snowflakes, constellation + shooting star, gift box, wreath, small heart,
   * and a soft perimeter light sweep introducing "trangg" & her real portrait.
   */
  private drawIntroMagicShows(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    worldOpacity: number,
  ): void {
    const ml = this.magicLayout;
    if (!ml) return;
    const M = INTRO_MAGIC_MARKS;
    const reduced = this.quality.reducedMotion;
    const comp = this.world.composition;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Symmetrical 6-fold particle snowflakes forming & dissolving into stardust
    for (const sf of ml.snowflakes) {
      if (elapsed < sf.startAt || elapsed > sf.endAt) continue;
      const u = clamp01((elapsed - sf.startAt) / (sf.endAt - sf.startAt));
      const form = easeOutCubic(clamp01(u / 0.36));
      const dissolve = smoothstep(0.66, 1, u);
      const vis = Math.sin(clamp01(u / 0.25) * Math.PI * 0.5) * (1 - dissolve) * worldOpacity;
      if (vis < 0.02) continue;

      const glow = this.getGlowSprite(sf.color);
      if (glow) {
        const gr = sf.radius * (0.88 + dissolve * 0.35);
        ctx.globalAlpha = vis * 0.16;
        ctx.drawImage(glow, sf.cx - gr, sf.cy - gr, gr * 2, gr * 2);
      }

      // Delicate rotating geometric arms + converging sparkling crystal beads
      const rot = reduced ? 0 : u * 0.35;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      for (const pt of sf.points) {
        const dx = pt.x - sf.cx;
        const dy = pt.y - sf.cy;
        const rx = dx * cosR - dy * sinR;
        const ry = dx * sinR + dy * cosR;
        const gatherFactor = reduced ? 1 : lerp(2.1, 1, form);
        const burstFactor = reduced ? 0 : dissolve * (18 + (pt.phase % 1) * 26);
        const px = sf.cx + rx * gatherFactor + Math.cos(pt.phase * 3.1) * burstFactor;
        const py = sf.cy + ry * gatherFactor + Math.sin(pt.phase * 2.7) * burstFactor - dissolve * 14;
        const sz = pt.size * (0.9 + (1 - dissolve) * 0.25);

        ctx.globalAlpha = vis * (0.76 + 0.24 * Math.sin(elapsed * 5 + pt.phase));
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Constellation stars + delicate connecting hairline threads
    if (elapsed >= M.CONSTELLATION_START && elapsed <= M.CONSTELLATION_END) {
      const fadeOut = 1 - smoothstep(M.CONSTELLATION_END - 1.15, M.CONSTELLATION_END, elapsed);
      const cAlpha = fadeOut * worldOpacity;

      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      for (const edge of ml.constellation.edges) {
        if (elapsed < edge.appearAt) continue;
        const drawT = easeOutCubic(clamp01((elapsed - edge.appearAt) / 0.42));
        const a = ml.constellation.stars[edge.from];
        const b = ml.constellation.stars[edge.to];
        const bx = lerp(a.x, b.x, drawT);
        const by = lerp(a.y, b.y, drawT);
        ctx.strokeStyle = 'rgba(255, 232, 198, 0.64)';
        ctx.globalAlpha = cAlpha * 0.42;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }

      for (const st of ml.constellation.stars) {
        if (elapsed < st.appearAt) continue;
        const pop = easeOutCubic(clamp01((elapsed - st.appearAt) / 0.28));
        const tw = 0.78 + 0.22 * Math.sin(elapsed * 5.2 + st.phase);
        const glow = this.getGlowSprite(st.color);
        if (glow) {
          const r = st.size * 3.8 * pop * tw;
          ctx.globalAlpha = cAlpha * 0.65;
          ctx.drawImage(glow, st.x - r, st.y - r, r * 2, r * 2);
        }
        ctx.globalAlpha = cAlpha * 0.95;
        ctx.fillStyle = '#fffbfd';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.size * 0.78 * pop, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2b. Shooting star streaking cleanly across the upper night sky
    if (!reduced && elapsed >= M.SHOOTING_STAR_START && elapsed <= M.SHOOTING_STAR_END) {
      const su = clamp01(
        (elapsed - M.SHOOTING_STAR_START) / (M.SHOOTING_STAR_END - M.SHOOTING_STAR_START),
      );
      const ss = ml.shootingStar;
      const sampleArc = (t: number): Vec2 => {
        const inv = 1 - t;
        return {
          x: inv * inv * ss.from.x + 2 * inv * t * ss.control.x + t * t * ss.to.x,
          y: inv * inv * ss.from.y + 2 * inv * t * ss.control.y + t * t * ss.to.y,
        };
      };

      const fade = Math.sin(su * Math.PI);
      const segs = 24;
      const tailLen = 0.28;
      ctx.lineCap = 'round';
      for (let i = 0; i < segs; i++) {
        const t0 = Math.max(0, su - (i / segs) * tailLen);
        const t1 = Math.max(0, su - ((i + 1) / segs) * tailLen);
        const p0 = sampleArc(t0);
        const p1 = sampleArc(t1);
        const frac = i / segs;
        const falloff = (1 - frac) * (1 - frac);
        // Outer warm-gold halo pass
        ctx.strokeStyle = '#ffdf9a';
        ctx.lineWidth = lerp(5.4, 0.7, frac);
        ctx.globalAlpha = falloff * 0.28 * fade * worldOpacity;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        // Inner silky pearl-white core pass
        ctx.strokeStyle = '#fffbfd';
        ctx.lineWidth = lerp(2.6, 0.35, frac);
        ctx.globalAlpha = falloff * 0.62 * fade * worldOpacity;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      const head = sampleArc(su);
      if (this.sparkleSprite) {
        const hr = (comp.isMobile ? 15 : 22) * (0.7 + 0.3 * fade);
        ctx.globalAlpha = clamp01(fade * 1.15) * worldOpacity;
        ctx.drawImage(this.sparkleSprite, head.x - hr, head.y - hr, hr * 2, hr * 2);
      }
    }

    // 3. Particle-drawn Christmas Gift Box blooming softly & dispersing upward toward tree
    if (elapsed >= M.GIFT_SHOW_START && elapsed <= M.GIFT_SHOW_END) {
      const u = clamp01((elapsed - M.GIFT_SHOW_START) / (M.GIFT_SHOW_END - M.GIFT_SHOW_START));
      const drawProg = easeOutCubic(clamp01(u / 0.52));
      const fadeIn = smoothstep(0, 0.14, u);
      const bloom = Math.sin(clamp01((u - 0.45) / 0.28) * Math.PI);
      const dissolve = smoothstep(0.68, 1, u);
      const pts = ml.giftBox.points;
      const visibleCount = Math.floor(pts.length * drawProg);

      // Soft warm bloom when the box finishes drawing
      if (bloom > 0.02 || dissolve < 0.9) {
        const glow = this.getGlowSprite('#ffe494');
        if (glow) {
          const gr = ml.giftBox.size * (0.68 + bloom * 0.48);
          ctx.globalAlpha = (0.14 + bloom * 0.22) * fadeIn * (1 - dissolve) * worldOpacity;
          ctx.drawImage(glow, ml.giftBox.cx - gr, ml.giftBox.cy - gr, gr * 2, gr * 2);
        }
      }

      for (let i = 0; i < visibleCount; i++) {
        const pt = pts[i];
        const lift = reduced ? 0 : dissolve * (26 + (i % 7) * 9);
        const spread = reduced ? 0 : dissolve * Math.cos(pt.phase * 2.3) * 24;
        const isHead = !reduced && u < 0.52 && i >= visibleCount - 3;
        ctx.globalAlpha = fadeIn * (1 - dissolve) * (isHead ? 1 : 0.86) * worldOpacity;
        ctx.fillStyle = isHead ? '#ffffff' : pt.color;
        const sz = isHead ? pt.size * 1.65 : pt.size;
        ctx.beginPath();
        ctx.arc(pt.x + spread, pt.y - lift, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Delicate Wreath with bow & red berry accents swirling in above the fireplace
    if (elapsed >= M.WREATH_SHOW_START && elapsed <= M.WREATH_SHOW_END) {
      const u = clamp01((elapsed - M.WREATH_SHOW_START) / (M.WREATH_SHOW_END - M.WREATH_SHOW_START));
      const fadeIn = smoothstep(0, 0.14, u);
      const drawProg = easeOutCubic(clamp01(u / 0.48));
      const dissolve = smoothstep(0.68, 1, u);
      const pts = ml.wreath.points;
      const visibleCount = Math.floor(pts.length * drawProg);

      const halo = this.getGlowSprite('#ffb8d8');
      if (halo) {
        const hr = ml.wreath.radius * 1.45;
        ctx.globalAlpha = fadeIn * (1 - dissolve) * drawProg * 0.22 * worldOpacity;
        ctx.drawImage(halo, ml.wreath.cx - hr, ml.wreath.cy - hr, hr * 2, hr * 2);
      }

      for (let i = 0; i < visibleCount; i++) {
        const pt = pts[i];
        const pulse = 1 + (reduced ? 0 : Math.sin(u * Math.PI) * 0.14);
        ctx.globalAlpha = fadeIn * (1 - dissolve) * 0.88 * worldOpacity;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Small particle heart forming & dissolving right before Merry Christmas writes in
    if (elapsed >= M.SMALL_HEART_START && elapsed <= M.SMALL_HEART_END) {
      const u = clamp01((elapsed - M.SMALL_HEART_START) / (M.SMALL_HEART_END - M.SMALL_HEART_START));
      const fadeIn = smoothstep(0, 0.14, u);
      const drawProg = easeOutCubic(clamp01(u / 0.48));
      const dissolve = smoothstep(0.62, 1, u);
      const pulse = 1 + Math.sin(clamp01((u - 0.46) / 0.22) * Math.PI) * 0.12;
      const pts = ml.smallHeart.points;
      const count = Math.floor(pts.length * drawProg);

      const glow = this.getGlowSprite('#ffb8d8');
      if (glow) {
        const gr = ml.smallHeart.scale * 22 * pulse;
        ctx.globalAlpha = fadeIn * (1 - dissolve) * drawProg * 0.34 * worldOpacity;
        ctx.drawImage(glow, ml.smallHeart.cx - gr, ml.smallHeart.cy - gr, gr * 2, gr * 2);
      }

      for (let i = 0; i < count; i++) {
        const pt = pts[i];
        const ox = (pt.x - ml.smallHeart.cx) * pulse;
        const oy = (pt.y - ml.smallHeart.cy) * pulse;
        const lift = reduced ? 0 : dissolve * (34 + (i % 5) * 11);
        const sway = reduced ? 0 : dissolve * Math.sin(pt.phase * 3) * 18;
        ctx.globalAlpha = fadeIn * (1 - dissolve) * 0.94 * worldOpacity;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(ml.smallHeart.cx + ox + sway, ml.smallHeart.cy + oy - lift, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Delicate perimeter light sweep introducing "trangg" & her real portrait (NEVER covers face!)
    const slot = comp.windowRect;
    if (slot) {
      const sweep1 =
        elapsed >= M.PORTRAIT_INTRO_START && elapsed <= M.PORTRAIT_INTRO_END
          ? (elapsed - M.PORTRAIT_INTRO_START) / (M.PORTRAIT_INTRO_END - M.PORTRAIT_INTRO_START)
          : -1;
      const sweep2 =
        elapsed >= M.PORTRAIT_ECHO_START && elapsed <= M.PORTRAIT_ECHO_END
          ? (elapsed - M.PORTRAIT_ECHO_START) / (M.PORTRAIT_ECHO_END - M.PORTRAIT_ECHO_START)
          : -1;
      const su = sweep1 >= 0 ? sweep1 : sweep2;
      if (su >= 0 && su <= 1) {
        const pad = comp.isMobile ? 12 : 16;
        const fx = slot.x + slot.w * 0.5;
        const frameW = comp.isMobile
          ? Math.max(82, Math.min(104, slot.w * 1.48))
          : Math.max(158, Math.min(204, slot.w * 1.02));
        const frameH = comp.isMobile ? Math.round(frameW * 1.06) : Math.round(frameW * 1.12);
        const topY = comp.isMobile ? Math.max(comp.greetingY + 34, slot.y - 4) + 28 : slot.y + 46;
        const left = fx - frameW * 0.5 - pad;
        const top = topY - pad;
        const w = frameW + pad * 2;
        const h = frameH + pad * 2;
        const perim = 2 * (w + h);

        const posOnRect = (t: number): Vec2 => {
          const d = ((t % 1) + 1) % 1 * perim;
          if (d < w) return { x: left + d, y: top };
          if (d < w + h) return { x: left + w, y: top + (d - w) };
          if (d < 2 * w + h) return { x: left + w - (d - w - h), y: top + h };
          return { x: left, y: top + h - (d - 2 * w - h) };
        };

        const fade = Math.sin(su * Math.PI);
        const head = posOnRect(su);
        const tailSteps = 20;
        ctx.lineCap = 'round';
        for (let i = 0; i < tailSteps; i++) {
          const p0 = posOnRect(su - (i / tailSteps) * 0.24);
          const p1 = posOnRect(su - ((i + 1) / tailSteps) * 0.24);
          const frac = i / tailSteps;
          const falloff = (1 - frac) * (1 - frac);
          // Soft pastel-pink/gold outer ribbon
          ctx.strokeStyle = '#ffc8e2';
          ctx.lineWidth = lerp(5.2, 0.8, frac);
          ctx.globalAlpha = falloff * 0.34 * fade;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          // Crisp pearl-gold inner core
          ctx.strokeStyle = '#fff5e0';
          ctx.lineWidth = lerp(2.2, 0.4, frac);
          ctx.globalAlpha = falloff * 0.65 * fade;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        const tipGlow = this.getGlowSprite('#ffe494');
        if (tipGlow) {
          const r = 14;
          ctx.globalAlpha = 0.9 * fade;
          ctx.drawImage(tipGlow, head.x - r, head.y - r, r * 2, r * 2);
        }
      }
    }

    ctx.restore();
  }

  /**
   * FINAL MAGIC MOMENT — ONE SINGLE MAGICAL STROKE.
   * Strictly ONE leading spark and ONE continuous tapered light trail:
   * 1) Approaches from the horizon with a single fading pearl-pink tail.
   * 2) Traces a giant balanced heart with deliberate 6-beat speed rhythm
   *    (fast -> slow -> fast -> slow -> surge -> gentle close); tail length,
   *    thickness, and brightness flex smoothly with velocity.
   * 3) Completes as a single serene luminous outline, then softly dissolves
   *    upward into fine stardust particles.
   */
  private drawGiantLightHeartFinale(ctx: CanvasRenderingContext2D, elapsed: number): void {
    const ml = this.magicLayout;
    if (!ml) return;
    const state = resolveGiantHeartPhase(elapsed);
    if (!state.active) return;

    const gh = ml.giantHeart;
    const outline = gh.outline;
    const totalPts = outline.length - 1;
    const reduced = this.quality.reducedMotion;
    const comp = this.world.composition;
    const firstPt = outline[0];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Phase 1: ONE bright spark zooming cleanly toward the viewer with ONE tapered tail
    if (state.phase === 'approach') {
      const p = state.approachProgress;
      const startX = gh.cx;
      const startY = comp.starPos.y + (gh.cy - comp.starPos.y) * 0.25;
      const cx = lerp(startX, firstPt.x, p);
      const cy = lerp(startY, firstPt.y, p);

      const segs = comp.isMobile ? 16 : 22;
      for (let i = 0; i < segs; i++) {
        const f0 = i / segs;
        const f1 = (i + 1) / segs;
        const tp0 = Math.max(0, p - f0 * 0.42);
        const tp1 = Math.max(0, p - f1 * 0.42);
        const falloff = (1 - f0) * (1 - f0);
        ctx.strokeStyle = i < segs * 0.35 ? '#fffbfd' : '#ffb4d6';
        ctx.lineWidth = lerp(comp.isMobile ? 3.0 : 3.8, 0.3, f0) * (0.5 + p * 0.65);
        ctx.globalAlpha = falloff * 0.9 * p;
        ctx.beginPath();
        ctx.moveTo(lerp(startX, firstPt.x, tp0), lerp(startY, firstPt.y, tp0));
        ctx.lineTo(lerp(startX, firstPt.x, tp1), lerp(startY, firstPt.y, tp1));
        ctx.stroke();
      }

      const grow = lerp(0.45, 1.55, p * p);
      const halo = this.getGlowSprite('#ffb8d8');
      if (halo) {
        const r = (comp.isMobile ? 22 : 30) * grow;
        ctx.globalAlpha = 0.72;
        ctx.drawImage(halo, cx - r, cy - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fffbfd';
      ctx.beginPath();
      ctx.arc(cx, cy, (comp.isMobile ? 3.2 : 4.2) * Math.min(1.3, grow), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return;
    }

    // Phases 2–4: ONE single continuous heart path
    const headIdx = Math.min(totalPts, Math.max(1, Math.floor(state.drawProgress * totalPts)));
    const tip = outline[headIdx];

    if (state.phase === 'draw') {
      // A) Crisp luminous single path already traced by the spark — clearly visible, never blurry or faint
      if (headIdx > 1) {
        ctx.beginPath();
        ctx.moveTo(outline[0].x, outline[0].y);
        for (let i = 1; i <= headIdx; i++) {
          ctx.lineTo(outline[i].x, outline[i].y);
        }
        // Subtle tight rose rim for clean contrast against bright fireplace/tree
        ctx.strokeStyle = '#ff98c4';
        ctx.lineWidth = comp.isMobile ? 4.2 : 5.2;
        ctx.globalAlpha = 0.28;
        ctx.stroke();

        // Crisp readable pearl-pink line already drawn
        ctx.strokeStyle = '#ffe8f3';
        ctx.lineWidth = comp.isMobile ? 1.8 : 2.2;
        ctx.globalAlpha = 0.78;
        ctx.stroke();
      }

      // B) ONE single dynamic tapered light tail whose length, width, and brightness
      //    flex directly with the spark's rhythmic speed (short on slow curves, long on surges).
      //    Rendered in 4 crisp zero-allocation sub-passes for effortless 60fps smoothness.
      const tailSpanPts = Math.max(6, Math.round(state.tailFraction * totalPts));
      const tailStartIdx = Math.max(0, headIdx - tailSpanPts);
      const speedGlow = lerp(0.84, 1.0, state.drawSpeed);
      const baseW = (comp.isMobile ? 3.4 : 4.4) * lerp(0.88, 1.22, state.drawSpeed);
      const span = Math.max(1, headIdx - tailStartIdx);

      const bands = [
        { from: 0.0, to: 0.34, color: '#ff9ec8', w: baseW * 0.42, a: 0.36 * speedGlow },
        { from: 0.3, to: 0.62, color: '#ffc2de', w: baseW * 0.68, a: 0.62 * speedGlow },
        { from: 0.58, to: 0.84, color: '#ffe3f0', w: baseW * 0.9, a: 0.86 * speedGlow },
        { from: 0.8, to: 1.0, color: '#fffbfd', w: baseW * 1.05, a: 1.0 * speedGlow },
      ];
      for (const band of bands) {
        const i0 = Math.max(0, Math.floor(tailStartIdx + span * band.from));
        const i1 = Math.min(totalPts, Math.ceil(tailStartIdx + span * band.to));
        if (i1 <= i0) continue;
        ctx.strokeStyle = band.color;
        ctx.lineWidth = band.w;
        ctx.globalAlpha = band.a;
        ctx.beginPath();
        ctx.moveTo(outline[i0].x, outline[i0].y);
        for (let i = i0 + 1; i <= i1; i++) {
          ctx.lineTo(outline[i].x, outline[i].y);
        }
        ctx.stroke();
      }

      // C) Minimal micro-dust specks tucked immediately behind the head (never separate lines)
      if (!reduced) {
        for (let m = 1; m <= 4; m++) {
          const idx = Math.max(0, headIdx - m * 2);
          const pt = outline[idx];
          const jitterX = Math.sin(elapsed * 9 + m * 2.1) * (3 + m * 0.7);
          const jitterY = Math.cos(elapsed * 7 + m * 1.7) * (3 + m * 0.7);
          const fade = (1 - m / 5) * 0.72 * speedGlow;
          ctx.globalAlpha = fade;
          ctx.fillStyle = m % 2 === 0 ? '#fffbfd' : '#ffc8e2';
          ctx.beginPath();
          ctx.arc(pt.x + jitterX, pt.y + jitterY, 1.25 - m * 0.14, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // D) ONE single crisp leading spark with a soft gentle pearl-pink halo
      const headHalo = this.getGlowSprite('#ffc0de');
      if (headHalo) {
        const hr = (comp.isMobile ? 24 : 32) * lerp(0.9, 1.2, state.drawSpeed);
        ctx.globalAlpha = 0.82 * speedGlow;
        ctx.drawImage(headHalo, tip.x - hr, tip.y - hr, hr * 2, hr * 2);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fffbfd';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, (comp.isMobile ? 3.1 : 3.9) * lerp(0.94, 1.16, state.drawSpeed), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Phase 3 & early Phase 4: completed radiant, razor-sharp single pearl-pink heart outline
      const strokeAlpha =
        state.phase === 'dissolve'
          ? Math.max(0, 1 - smoothstep(0, 0.56, state.dissolveProgress))
          : 1;

      if (strokeAlpha > 0.015) {
        ctx.beginPath();
        ctx.moveTo(outline[0].x, outline[0].y);
        for (let i = 1; i <= totalPts; i++) {
          ctx.lineTo(outline[i].x, outline[i].y);
        }
        ctx.closePath();

        // Tight soft rose halo right around the exact same contour (keeps edge crisp, zero muddiness)
        ctx.strokeStyle = '#ff98c4';
        ctx.lineWidth = (comp.isMobile ? 8.5 : 11) * (1 + state.flashStrength * 0.35);
        ctx.globalAlpha = (0.34 + state.flashStrength * 0.24) * strokeAlpha;
        ctx.stroke();

        // Vivid pastel-pink mid stroke for strong contrast over fireplace & tree
        ctx.strokeStyle = '#ffc8e2';
        ctx.lineWidth = (comp.isMobile ? 3.4 : 4.2) * (1 + state.flashStrength * 0.22);
        ctx.globalAlpha = (0.82 + state.flashStrength * 0.16) * strokeAlpha;
        ctx.stroke();

        // Razor-crisp pearl-white core thread
        ctx.strokeStyle = '#fffbfd';
        ctx.lineWidth = (comp.isMobile ? 1.9 : 2.4) * (1 + state.flashStrength * 0.18);
        ctx.globalAlpha = 1 * strokeAlpha;
        ctx.stroke();
      }

      // Soft dissolving upward stardust particles floating into the quiet sky
      if (state.phase === 'dissolve') {
        const d = state.dissolveProgress;
        for (const seed of gh.dissolveSeeds) {
          const localD = clamp01((d - seed.driftDelay) / (1 - seed.driftDelay));
          if (localD <= 0 && !reduced) continue;
          const ease = easeOutCubic(localD);
          const sway = reduced ? 0 : Math.sin(elapsed * 2.8 + seed.phase) * 12 * localD;
          const px = seed.x + seed.vx * ease * 1.45 + sway;
          const py = seed.y + seed.vy * ease * 1.75;
          const alpha = (1 - smoothstep(0.18, 1, localD)) * 0.9;
          if (alpha < 0.02) continue;

          const sp = this.getGlowSprite(seed.color);
          if (sp) {
            const r = seed.size * (2.6 - localD * 1.1);
            ctx.globalAlpha = alpha * 0.6;
            ctx.drawImage(sp, px - r, py - r, r * 2, r * 2);
          }
          ctx.globalAlpha = alpha;
          ctx.fillStyle = seed.color;
          ctx.beginPath();
          ctx.arc(px, py, seed.size * 0.58, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }
}
