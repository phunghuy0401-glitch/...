import {
  type OrnamentId,
  type TreeThemeDef,
  getOrnamentDef,
  getTreeTheme,
} from './catalog';
import type { TreeDesignState } from './treeState';

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  const inner = r * 0.28;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + inner * 0.5, cy - inner * 0.5, cx + r, cy);
  ctx.quadraticCurveTo(cx + inner * 0.5, cy + inner * 0.5, cx, cy + r);
  ctx.quadraticCurveTo(cx - inner * 0.5, cy + inner * 0.5, cx - r, cy);
  ctx.quadraticCurveTo(cx - inner * 0.5, cy - inner * 0.5, cx, cy - r);
  ctx.closePath();
}

/**
 * Shared crisp Canvas2D renderer for every bespoke Christmas ornament so the exported PNG
 * matches the studio SVG illustrations with museum-grade clarity.
 */
export function drawOrnamentCanvas(
  ctx: CanvasRenderingContext2D,
  id: OrnamentId,
  x: number,
  y: number,
  size: number,
  rotationDeg = 0,
): void {
  const def = getOrnamentDef(id);
  if (!def) return;
  const r = size * 0.42;

  ctx.save();
  ctx.translate(x, y);
  if (rotationDeg !== 0) {
    ctx.rotate((rotationDeg * Math.PI) / 180);
  }

  switch (def.category) {
    case 'baubles': {
      // Soft drop shadow
      ctx.fillStyle = 'rgba(18, 6, 26, 0.28)';
      ctx.beginPath();
      ctx.arc(0, r * 0.14, r * 0.88, 0, Math.PI * 2);
      ctx.fill();

      // Gold hanging cap & loop
      ctx.strokeStyle = '#ffe18c';
      ctx.lineWidth = Math.max(1.5, r * 0.11);
      ctx.beginPath();
      ctx.arc(0, -r * 0.98, r * 0.18, Math.PI, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f2c15e';
      ctx.fillRect(-r * 0.24, -r * 0.9, r * 0.48, r * 0.28);

      // Glossy radial sphere
      const g = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.08, 0, 0, r * 0.92);
      g.addColorStop(0, def.secondaryColor ?? '#ffffff');
      g.addColorStop(0.42, def.color);
      g.addColorStop(1, def.color);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // Decorative delicate pearl band
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, r * 0.08, r * 0.8, r * 0.22, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.28, r * 0.22, r * 0.14, -0.65, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'stars': {
      ctx.save();
      ctx.shadowColor = def.color;
      ctx.shadowBlur = r * 0.6;
      if (id === 'star-sparkle') {
        ctx.fillStyle = def.color;
        drawFourPointStar(ctx, 0, 0, r * 1.15);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        drawFourPointStar(ctx, 0, 0, r * 0.56);
        ctx.fill();
      } else {
        ctx.fillStyle = def.color;
        drawStarPath(ctx, 0, 0, r * 1.05, r * 0.44, 5);
        ctx.fill();
        ctx.fillStyle = def.secondaryColor ?? '#ffffff';
        drawStarPath(ctx, 0, 0, r * 0.56, r * 0.25, 5);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'bows': {
      // Flowing ribbon tails
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, r * 0.05);
      ctx.lineTo(-r * 0.52, r * 0.92);
      ctx.lineTo(-r * 0.22, r * 0.72);
      ctx.lineTo(0, r * 0.22);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(r * 0.1, r * 0.05);
      ctx.lineTo(r * 0.52, r * 0.92);
      ctx.lineTo(r * 0.22, r * 0.72);
      ctx.lineTo(0, r * 0.22);
      ctx.closePath();
      ctx.fill();

      // Satin bow loops
      ctx.beginPath();
      ctx.ellipse(-r * 0.48, -r * 0.12, r * 0.5, r * 0.3, -0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.48, -r * 0.12, r * 0.5, r * 0.3, 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = def.secondaryColor ?? '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-r * 0.46, -r * 0.14, r * 0.25, r * 0.13, -0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.46, -r * 0.14, r * 0.25, r * 0.13, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Center knot
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, -r * 0.05, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.stroke();
      break;
    }

    default: {
      if (id === 'candy-cane') {
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#fff9fc';
        ctx.lineWidth = r * 0.36;
        ctx.beginPath();
        ctx.moveTo(r * 0.15, r * 0.85);
        ctx.lineTo(r * 0.15, -r * 0.35);
        ctx.arc(-r * 0.18, -r * 0.35, r * 0.33, 0, Math.PI, true);
        ctx.stroke();

        ctx.strokeStyle = '#e63254';
        ctx.lineWidth = r * 0.36;
        ctx.setLineDash([r * 0.28, r * 0.3]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (id === 'bell') {
        ctx.fillStyle = '#f5c75d';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.72);
        ctx.quadraticCurveTo(r * 0.52, -r * 0.6, r * 0.58, r * 0.28);
        ctx.lineTo(r * 0.78, r * 0.55);
        ctx.lineTo(-r * 0.78, r * 0.55);
        ctx.lineTo(-r * 0.58, r * 0.28);
        ctx.quadraticCurveTo(-r * 0.52, -r * 0.6, 0, -r * 0.72);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffefba';
        ctx.beginPath();
        ctx.ellipse(-r * 0.22, -r * 0.05, r * 0.14, r * 0.38, 0.22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#b98324';
        ctx.beginPath();
        ctx.arc(0, r * 0.65, r * 0.2, 0, Math.PI * 2);
        ctx.fill();

        // Tiny berry bow atop bell
        ctx.fillStyle = '#e63254';
        ctx.beginPath();
        ctx.ellipse(-r * 0.26, -r * 0.68, r * 0.24, r * 0.14, -0.25, 0, Math.PI * 2);
        ctx.ellipse(r * 0.26, -r * 0.68, r * 0.24, r * 0.14, 0.25, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'stocking') {
        ctx.fillStyle = '#e43252';
        ctx.beginPath();
        ctx.roundRect(-r * 0.42, -r * 0.68, r * 0.62, r * 1.12, r * 0.16);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(r * 0.2, r * 0.44, r * 0.52, r * 0.32, -0.1, 0, Math.PI * 2);
        ctx.fill();

        // White cuff & toe
        ctx.fillStyle = '#fff9fc';
        ctx.beginPath();
        ctx.roundRect(-r * 0.52, -r * 0.85, r * 0.82, r * 0.3, r * 0.12);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(r * 0.54, r * 0.44, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'snowman') {
        ctx.fillStyle = '#fff9fc';
        ctx.beginPath();
        ctx.arc(0, r * 0.35, r * 0.54, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -r * 0.36, r * 0.38, 0, Math.PI * 2);
        ctx.fill();

        // Pink scarf
        ctx.fillStyle = '#ff6aa8';
        ctx.fillRect(-r * 0.36, -r * 0.06, r * 0.72, r * 0.18);
        ctx.fillRect(r * 0.14, 0, r * 0.16, r * 0.48);

        // Eyes & carrot nose
        ctx.fillStyle = '#382235';
        ctx.beginPath();
        ctx.arc(-r * 0.12, -r * 0.42, r * 0.06, 0, Math.PI * 2);
        ctx.arc(r * 0.12, -r * 0.42, r * 0.06, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff8847';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.34);
        ctx.lineTo(r * 0.28, -r * 0.28);
        ctx.lineTo(0, -r * 0.22);
        ctx.closePath();
        ctx.fill();

        // Cute hat
        ctx.fillStyle = '#472546';
        ctx.fillRect(-r * 0.38, -r * 0.7, r * 0.76, r * 0.11);
        ctx.fillRect(-r * 0.24, -r * 1.0, r * 0.48, r * 0.32);
      } else if (id === 'angel') {
        // Golden halo
        ctx.strokeStyle = '#ffd966';
        ctx.lineWidth = Math.max(1.5, r * 0.09);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.85, r * 0.3, r * 0.1, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Wings
        ctx.fillStyle = 'rgba(255, 248, 252, 0.92)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.48, 0, r * 0.36, r * 0.52, -0.45, 0, Math.PI * 2);
        ctx.ellipse(r * 0.48, 0, r * 0.36, r * 0.52, 0.45, 0, Math.PI * 2);
        ctx.fill();

        // Robe & face
        ctx.fillStyle = '#ffeef6';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.34);
        ctx.lineTo(r * 0.44, r * 0.76);
        ctx.lineTo(-r * 0.44, r * 0.76);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffe2d6';
        ctx.beginPath();
        ctx.arc(0, -r * 0.48, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'gift') {
        ctx.fillStyle = '#ff85bb';
        ctx.fillRect(-r * 0.68, -r * 0.3, r * 1.36, r * 1.04);
        ctx.fillStyle = '#ffa3cc';
        ctx.fillRect(-r * 0.75, -r * 0.5, r * 1.5, r * 0.26);

        // Golden ribbon & bow
        ctx.fillStyle = '#ffe082';
        ctx.fillRect(-r * 0.14, -r * 0.5, r * 0.28, r * 1.24);
        ctx.fillRect(-r * 0.68, r * 0.1, r * 1.36, r * 0.22);
        ctx.beginPath();
        ctx.ellipse(-r * 0.26, -r * 0.64, r * 0.26, r * 0.16, -0.35, 0, Math.PI * 2);
        ctx.ellipse(r * 0.26, -r * 0.64, r * 0.26, r * 0.16, 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'snowflake') {
        ctx.strokeStyle = '#f2f9ff';
        ctx.lineWidth = Math.max(1.8, r * 0.11);
        ctx.lineCap = 'round';
        for (let a = 0; a < 6; a++) {
          ctx.save();
          ctx.rotate((a * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -r * 0.92);
          ctx.moveTo(0, -r * 0.48);
          ctx.lineTo(-r * 0.26, -r * 0.7);
          ctx.moveTo(0, -r * 0.48);
          ctx.lineTo(r * 0.26, -r * 0.7);
          ctx.stroke();
          ctx.restore();
        }
      } else if (id === 'light-glow') {
        const g = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r * 1.1);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, '#ffe79e');
        g.addColorStop(1, 'rgba(255, 224, 150, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'mini-stars') {
        ctx.fillStyle = '#fff9e6';
        drawFourPointStar(ctx, -r * 0.32, -r * 0.26, r * 0.48);
        ctx.fill();
        ctx.fillStyle = '#ffc2e0';
        drawFourPointStar(ctx, r * 0.36, r * 0.1, r * 0.36);
        ctx.fill();
        ctx.fillStyle = '#ffe585';
        drawFourPointStar(ctx, -r * 0.12, r * 0.45, r * 0.28);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

function drawTreeIllustration(
  ctx: CanvasRenderingContext2D,
  theme: TreeThemeDef,
  cx: number,
  topY: number,
  treeW: number,
  treeH: number,
  garlandStyle: 'none' | 'warm' | 'multicolor',
): void {
  const foliageH = treeH * 0.85;
  const trunkTop = topY + foliageH - 12;
  const trunkH = treeH * 0.14;
  const trunkW = treeW * 0.13;

  // Ground shadow
  const shadowGrad = ctx.createRadialGradient(cx, topY + treeH + 6, 12, cx, topY + treeH + 6, treeW * 0.56);
  shadowGrad.addColorStop(0, 'rgba(18, 6, 26, 0.55)');
  shadowGrad.addColorStop(1, 'rgba(18, 6, 26, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(cx, topY + treeH + 6, treeW * 0.56, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.fillStyle = theme.trunkColor;
  ctx.fillRect(cx - trunkW * 0.5, trunkTop, trunkW, trunkH);
  ctx.fillStyle = theme.trunkHighlight;
  ctx.fillRect(cx - trunkW * 0.18, trunkTop, trunkW * 0.42, trunkH);

  // Velvet tree stand
  ctx.fillStyle = theme.standColor;
  ctx.beginPath();
  ctx.ellipse(cx, trunkTop + trunkH + 2, treeW * 0.24, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = theme.standTrim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, trunkTop + trunkH + 2, treeW * 0.21, 22, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 6 lush scalloped tiers
  const tiers = 6;
  for (let t = tiers - 1; t >= 0; t--) {
    const fTop = t / tiers;
    const fBot = (t + 1) / tiers;
    const y0 = topY + fTop * foliageH * 0.82;
    const y1 = topY + fBot * foliageH;
    const halfW = treeW * 0.5 * (0.24 + 0.76 * Math.pow(fBot, 0.9));
    const lobes = t === 0 ? 2 : t < 3 ? 3 : 4;

    // Subtle dark underside
    ctx.fillStyle = theme.foliageDark;
    ctx.beginPath();
    ctx.moveTo(cx, y0);
    ctx.quadraticCurveTo(cx + halfW * 0.52, y0 + (y1 - y0) * 0.58, cx + halfW, y1 + 4);
    ctx.quadraticCurveTo(cx, y1 + 30, cx - halfW, y1 + 4);
    ctx.quadraticCurveTo(cx - halfW * 0.52, y0 + (y1 - y0) * 0.58, cx, y0);
    ctx.closePath();
    ctx.fill();

    // Sculpted tier body
    const grad = ctx.createLinearGradient(cx - halfW, y0, cx + halfW, y1);
    grad.addColorStop(0, theme.foliageDark);
    grad.addColorStop(0.45, t % 2 === 0 ? theme.foliageMid : theme.foliageLight);
    grad.addColorStop(1, theme.foliageDark);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(cx, y0);
    ctx.quadraticCurveTo(cx + halfW * 0.45, y0 + (y1 - y0) * 0.54, cx + halfW, y1);
    for (let l = lobes - 1; l >= 0; l--) {
      const xr = cx - halfW + ((l + 1) / lobes) * (halfW * 2);
      const xl = cx - halfW + (l / lobes) * (halfW * 2);
      const xm = (xr + xl) * 0.5;
      ctx.quadraticCurveTo(xm, y1 + 22, xl, y1 - (l === 0 ? 0 : 6));
    }
    ctx.quadraticCurveTo(cx - halfW * 0.45, y0 + (y1 - y0) * 0.54, cx, y0);
    ctx.closePath();
    ctx.fill();

    // Frosted pastel edge highlight
    ctx.strokeStyle = theme.tipFrost;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.96, y1);
    for (let l = 0; l < lobes; l++) {
      const xl = cx - halfW * 0.96 + (l / lobes) * (halfW * 1.92);
      const xr = cx - halfW * 0.96 + ((l + 1) / lobes) * (halfW * 1.92);
      const xm = (xl + xr) * 0.5;
      ctx.quadraticCurveTo(xm, y1 + 19, xr, y1 - (l === lobes - 1 ? 0 : 5));
    }
    ctx.stroke();
  }

  // Draped fairy light garlands
  if (garlandStyle !== 'none') {
    const colorBulbs = ['#ff4d79', '#ffe26a', '#ff9ad0', '#7ce8ff', '#fff9e6'];
    const warmBulbs = ['#fff7d4', '#ffe082', '#ffd166', '#fff2be'];
    const palette = garlandStyle === 'multicolor' ? colorBulbs : warmBulbs;

    for (let g = 0; g < 4; g++) {
      const v0 = 0.2 + g * 0.19;
      const v1 = v0 + 0.08;
      const yL = topY + v0 * foliageH;
      const yR = topY + v1 * foliageH;
      const hwL = treeW * 0.5 * (0.18 + 0.72 * v0);
      const hwR = treeW * 0.5 * (0.22 + 0.74 * v1);
      const x0 = cx - hwL * 0.86;
      const x1 = cx + hwR * 0.88;
      const ctrlX = cx + (g % 2 === 0 ? 12 : -12);
      const ctrlY = (yL + yR) * 0.5 + 36;

      ctx.strokeStyle = 'rgba(255, 232, 180, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0, yL);
      ctx.quadraticCurveTo(ctrlX, ctrlY, x1, yR);
      ctx.stroke();

      const dots = 7 + g * 2;
      for (let s = 0; s <= dots; s++) {
        const u = s / dots;
        const inv = 1 - u;
        const bx = inv * inv * x0 + 2 * inv * u * ctrlX + u * u * x1;
        const by = inv * inv * yL + 2 * inv * u * ctrlY + u * u * yR;
        const col = palette[(g * 3 + s) % palette.length];

        const halo = ctx.createRadialGradient(bx, by, 1, bx, by, 18);
        halo.addColorStop(0, '#ffffff');
        halo.addColorStop(0.35, col);
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(bx, by, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawCompanionSnowman(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(centerX - 110 * scale, groundY - 296 * scale);
  ctx.scale(scale, scale);

  // Soft shadow & snowy drift cushion
  const sh = ctx.createRadialGradient(110, 296, 8, 110, 296, 88);
  sh.addColorStop(0, 'rgba(18, 6, 26, 0.52)');
  sh.addColorStop(1, 'rgba(18, 6, 26, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(110, 296, 88, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const dr = ctx.createRadialGradient(110, 288, 6, 110, 290, 86);
  dr.addColorStop(0, 'rgba(255, 248, 252, 0.34)');
  dr.addColorStop(1, 'rgba(255, 248, 252, 0)');
  ctx.fillStyle = dr;
  ctx.beginPath();
  ctx.ellipse(110, 290, 86, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twig arms
  ctx.strokeStyle = '#6c4539';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(58, 192);
  ctx.lineTo(22, 158);
  ctx.moveTo(162, 192);
  ctx.lineTo(198, 152);
  ctx.stroke();

  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(36, 171);
  ctx.lineTo(24, 176);
  ctx.moveTo(30, 165);
  ctx.lineTo(28, 148);
  ctx.moveTo(184, 167);
  ctx.lineTo(202, 167);
  ctx.moveTo(189, 162);
  ctx.lineTo(193, 142);
  ctx.stroke();

  // Bottom snowball
  const bodyGrad = ctx.createRadialGradient(94, 206, 10, 110, 228, 70);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.68, '#f2eef9');
  bodyGrad.addColorStop(1, '#d1c7e4');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(110, 228, 64, 0, Math.PI * 2);
  ctx.fill();

  // Warm rim light facing the tree
  ctx.strokeStyle = 'rgba(255, 236, 198, 0.52)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(110, 228, 56, Math.PI, Math.PI * 1.38);
  ctx.stroke();

  // Buttons
  for (const by of [208, 234]) {
    ctx.fillStyle = '#42213d';
    ctx.beginPath();
    ctx.arc(104, by, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(102.2, by - 1.8, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head snowball
  const headGrad = ctx.createRadialGradient(98, 112, 8, 110, 128, 48);
  headGrad.addColorStop(0, '#ffffff');
  headGrad.addColorStop(0.68, '#f2eef9');
  headGrad.addColorStop(1, '#d1c7e4');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(110, 128, 44, 0, Math.PI * 2);
  ctx.fill();

  // Scarf tails
  const scarfGrad = ctx.createLinearGradient(72, 155, 165, 218);
  scarfGrad.addColorStop(0, '#ff7ab5');
  scarfGrad.addColorStop(0.55, '#ec4787');
  scarfGrad.addColorStop(1, '#d93268');

  ctx.fillStyle = scarfGrad;
  ctx.beginPath();
  ctx.moveTo(128, 164);
  ctx.quadraticCurveTo(146, 184, 152, 218);
  ctx.lineTo(135, 222);
  ctx.quadraticCurveTo(130, 192, 118, 168);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ff6aa8';
  ctx.beginPath();
  ctx.moveTo(136, 162);
  ctx.quadraticCurveTo(160, 176, 170, 202);
  ctx.lineTo(155, 208);
  ctx.quadraticCurveTo(147, 186, 128, 168);
  ctx.closePath();
  ctx.fill();

  // Scarf white stripes
  ctx.strokeStyle = '#fff7fb';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(135, 208);
  ctx.lineTo(150, 205);
  ctx.moveTo(150, 194);
  ctx.lineTo(165, 190);
  ctx.stroke();

  // Neck wrap
  ctx.fillStyle = scarfGrad;
  ctx.beginPath();
  ctx.moveTo(72, 157);
  ctx.quadraticCurveTo(110, 174, 148, 157);
  ctx.quadraticCurveTo(152, 168, 144, 174);
  ctx.quadraticCurveTo(110, 189, 76, 174);
  ctx.quadraticCurveTo(68, 168, 72, 157);
  ctx.closePath();
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(255, 152, 191, 0.58)';
  ctx.beginPath();
  ctx.ellipse(83, 136, 8.5, 5.2, 0, 0, Math.PI * 2);
  ctx.ellipse(129, 136, 8.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  for (const ex of [92, 118]) {
    ctx.fillStyle = '#3a1d36';
    ctx.beginPath();
    ctx.arc(ex, 121, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.4, 119.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carrot nose pointing softly left
  ctx.fillStyle = '#ff8a42';
  ctx.beginPath();
  ctx.moveTo(107, 126);
  ctx.lineTo(77, 132.5);
  ctx.lineTo(107, 137.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 210, 168, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(104, 128.5);
  ctx.lineTo(85, 132.5);
  ctx.stroke();

  // Smile dots
  ctx.fillStyle = '#42213d';
  const smilePts = [
    [93, 144, 2.1],
    [101, 148, 2.2],
    [110, 148.5, 2.2],
    [118, 146, 2.1],
  ] as const;
  for (const [sx, sy, sr] of smilePts) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mini top hat with ribbon & holly
  ctx.fillStyle = '#3e203c';
  ctx.beginPath();
  ctx.roundRect(77, 42, 66, 46, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(89, 50, 86, 0.55)';
  ctx.beginPath();
  ctx.roundRect(83, 46, 12, 36, 6);
  ctx.fill();

  ctx.fillStyle = '#ff7cb6';
  ctx.fillRect(77, 72, 66, 11);

  ctx.fillStyle = '#2f172e';
  ctx.beginPath();
  ctx.roundRect(61, 81, 98, 12, 6);
  ctx.fill();

  ctx.save();
  ctx.translate(122, 76);
  ctx.rotate((-24 * Math.PI) / 180);
  ctx.fillStyle = '#2fa363';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(136, 76);
  ctx.rotate((24 * Math.PI) / 180);
  ctx.fillStyle = '#258a52';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#ef3558';
  ctx.beginPath();
  ctx.arc(129, 77, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5475';
  ctx.beginPath();
  ctx.arc(125, 74, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export interface ExportedTreeImage {
  blob: Blob;
  dataUrl: string;
  filename: string;
}

/**
 * Generates a high-resolution 1200x1500 PNG keepsake of ONLY the finished decorated tree,
 * its companion snowman, festive backdrop, glowing lights, gentle snow, title, and date.
 */
export async function exportTreeToPng(state: TreeDesignState): Promise<ExportedTreeImage> {
  const W = 1200;
  const H = 1500;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize export canvas');
  }

  const theme = getTreeTheme(state.themeId);

  // 1. Dreamy themed night backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(0.55, theme.bgMid);
  bg.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft pastel radial tree halo
  const halo = ctx.createRadialGradient(W * 0.46, H * 0.46, 30, W * 0.46, H * 0.46, W * 0.62);
  halo.addColorStop(0, theme.haloColor);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative starry sky & drifting snow (deterministic positions)
  for (let i = 0; i < 95; i++) {
    const sx = ((i * 197 + 83) % (W - 80)) + 40;
    const sy = ((i * 313 + 61) % (H - 120)) + 40;
    const sr = i % 7 === 0 ? 3.5 : i % 3 === 0 ? 2.4 : 1.4;
    ctx.globalAlpha = i % 5 === 0 ? 0.72 : 0.34;
    ctx.fillStyle = i % 4 === 0 ? '#ffe6a8' : i % 6 === 0 ? '#ffc4e0' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine inner pearl hairline frame
  ctx.strokeStyle = 'rgba(255, 224, 212, 0.36)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // 2. Combined Tree + Companion Snowman duo centered cleanly inside the card
  const sceneScale = 0.96;
  const duoW = 1100 * sceneScale; // 1056
  const sceneLeft = (W - duoW) * 0.5; // 72
  const stageTop = 195;
  const stageW = 920 * sceneScale;
  const stageH = 1040 * sceneScale;
  const treeCenterX = sceneLeft + stageW * 0.5;

  // Soft shared snow strip connecting tree base and snowman
  const snowStrip = ctx.createRadialGradient(W * 0.5, stageTop + stageH * 0.93, 40, W * 0.5, stageTop + stageH * 0.93, W * 0.44);
  snowStrip.addColorStop(0, 'rgba(255, 246, 252, 0.2)');
  snowStrip.addColorStop(1, 'rgba(255, 246, 252, 0)');
  ctx.fillStyle = snowStrip;
  ctx.beginPath();
  ctx.ellipse(W * 0.5, stageTop + stageH * 0.93, W * 0.44, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  drawTreeIllustration(
    ctx,
    theme,
    treeCenterX,
    stageTop + stageH * 0.14,
    stageW * 0.84,
    stageH * 0.78,
    state.garlandStyle,
  );

  // Companion snowman standing happily beside the tree on the right
  drawCompanionSnowman(
    ctx,
    sceneLeft + 972 * sceneScale,
    stageTop + 962 * sceneScale,
    1.08 * sceneScale,
  );

  // Crown Star topper (only if the user placed one on top)
  if (state.topperId) {
    drawOrnamentCanvas(
      ctx,
      state.topperId,
      treeCenterX,
      stageTop + stageH * 0.135,
      102 * sceneScale,
      0,
    );
  }

  // 3. Placed Ornaments at exact normalized coordinates inside the tree stage
  for (const orn of state.ornaments) {
    const ox = sceneLeft + orn.x * stageW;
    const oy = stageTop + orn.y * stageH;
    drawOrnamentCanvas(ctx, orn.ornamentId, ox, oy, 76 * orn.scale * sceneScale, orn.rotation);
  }

  // 4. Delicate typography caption & creation date
  const now = new Date();
  const dateStr = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff5f9';
  ctx.font = 'italic 600 58px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('My Little Christmas Tree', W * 0.5, H - 150);

  ctx.fillStyle = 'rgba(255, 228, 212, 0.78)';
  ctx.font = '400 24px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(`${theme.name}  ·  ${dateStr}`, W * 0.5, H - 98);

  const dataUrl = canvas.toDataURL('image/png');
  const b64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: 'image/png' });

  return {
    blob,
    dataUrl,
    filename: `my-little-christmas-tree-${theme.id}.png`,
  };
}
