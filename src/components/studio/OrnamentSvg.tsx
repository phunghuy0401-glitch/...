import { useId } from 'react';
import {
  type OrnamentId,
  type TreeThemeDef,
  getOrnamentDef,
} from '../../studio/catalog';

function buildStarPoints(cx: number, cy: number, outerR: number, innerR: number, count = 5): string {
  const pts: string[] = [];
  for (let i = 0; i < count * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = -Math.PI / 2 + (i * Math.PI) / count;
    pts.push(`${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildFourPointPath(cx: number, cy: number, r: number): string {
  const inner = r * 0.28;
  return [
    `M ${cx} ${cy - r}`,
    `Q ${cx + inner * 0.5} ${cy - inner * 0.5} ${cx + r} ${cy}`,
    `Q ${cx + inner * 0.5} ${cy + inner * 0.5} ${cx} ${cy + r}`,
    `Q ${cx - inner * 0.5} ${cy + inner * 0.5} ${cx - r} ${cy}`,
    `Q ${cx - inner * 0.5} ${cy - inner * 0.5} ${cx} ${cy - r}`,
    'Z',
  ].join(' ');
}

interface OrnamentSvgProps {
  id: OrnamentId;
  className?: string;
}

/**
 * Bespoke vector Christmas ornament renderer used throughout the Studio tray,
 * interactive tree stage, and invitation modal (zero raw emoji ornaments).
 */
export function OrnamentSvg({ id, className = 'h-full w-full' }: OrnamentSvgProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const def = getOrnamentDef(id);
  if (!def) return null;

  if (def.category === 'baubles') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`bauble-${uid}`} cx="34%" cy="32%" r="68%">
            <stop offset="0%" stopColor={def.secondaryColor ?? '#ffffff'} />
            <stop offset="44%" stopColor={def.color} />
            <stop offset="100%" stopColor={def.color} />
          </radialGradient>
        </defs>
        <path
          d="M27.5 13.5 A4.5 4.5 0 0 1 36.5 13.5"
          fill="none"
          stroke="#ffe291"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <rect x="25.5" y="13.5" width="13" height="7" rx="2" fill="#f2c15e" />
        <circle cx="32" cy="36.5" r="21" fill="rgba(22, 8, 28, 0.25)" />
        <circle cx="32" cy="34.5" r="20.5" fill={`url(#bauble-${uid})`} />
        <path
          d="M15.5 36.5 Q32 43.5 48.5 36.5"
          fill="none"
          stroke="rgba(255,255,255,0.48)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <ellipse
          cx="24.5"
          cy="26"
          rx="5.6"
          ry="3.6"
          transform="rotate(-34 24.5 26)"
          fill="rgba(255,255,255,0.88)"
        />
      </svg>
    );
  }

  if (def.category === 'stars') {
    if (id === 'star-sparkle') {
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <filter id={`glow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path d={buildFourPointPath(32, 32, 26)} fill={def.color} filter={`url(#glow-${uid})`} />
          <path d={buildFourPointPath(32, 32, 12.5)} fill="#ffffff" />
          <circle cx="49" cy="15" r="2.6" fill="#ffffff" opacity="0.9" />
          <circle cx="15" cy="49" r="2" fill="#ffe7a8" opacity="0.85" />
        </svg>
      );
    }

    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <filter id={`sglow-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <polygon
          points={buildStarPoints(32, 33, 25, 10.6, 5)}
          fill={def.color}
          filter={`url(#sglow-${uid})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon points={buildStarPoints(32, 33, 13.5, 6, 5)} fill={def.secondaryColor ?? '#ffffff'} />
      </svg>
    );
  }

  if (def.category === 'bows') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        {/* Flowing ribbon tails */}
        <path d="M29.5 31 L18 55 L26 50 L32 36 Z" fill={def.color} />
        <path d="M34.5 31 L46 55 L38 50 L32 36 Z" fill={def.color} />
        {/* Satin bow loops */}
        <ellipse
          cx="19.5"
          cy="26"
          rx="13.5"
          ry="8.6"
          transform="rotate(-14 19.5 26)"
          fill={def.color}
        />
        <ellipse
          cx="44.5"
          cy="26"
          rx="13.5"
          ry="8.6"
          transform="rotate(14 44.5 26)"
          fill={def.color}
        />
        <ellipse
          cx="19.5"
          cy="25.5"
          rx="6.8"
          ry="3.6"
          transform="rotate(-14 19.5 25.5)"
          fill={def.secondaryColor ?? '#ffffff'}
          opacity="0.82"
        />
        <ellipse
          cx="44.5"
          cy="25.5"
          rx="6.8"
          ry="3.6"
          transform="rotate(14 44.5 25.5)"
          fill={def.secondaryColor ?? '#ffffff'}
          opacity="0.82"
        />
        <circle
          cx="32"
          cy="28"
          r="6.2"
          fill={def.color}
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1.6"
        />
      </svg>
    );
  }

  if (id === 'candy-cane') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M36 53 L36 22 A9.5 9.5 0 0 0 17 22"
          fill="none"
          stroke="#fff9fc"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M36 53 L36 22 A9.5 9.5 0 0 0 17 22"
          fill="none"
          stroke="#e63254"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray="7.5 8.5"
        />
        <path
          d="M33.5 50 L33.5 22.5 A7 7 0 0 0 21 19"
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (id === 'bell') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M32 14 Q45 17 47 39 L53 47 L11 47 L17 39 Q19 17 32 14 Z"
          fill="#f5c75d"
          stroke="#d1982b"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <ellipse cx="26" cy="30" rx="3.8" ry="10.5" transform="rotate(11 26 30)" fill="#fff0be" opacity="0.85" />
        <circle cx="32" cy="50" r="5.2" fill="#b98324" />
        <ellipse cx="24.5" cy="14" rx="6.5" ry="3.8" transform="rotate(-14 24.5 14)" fill="#e63254" />
        <ellipse cx="39.5" cy="14" rx="6.5" ry="3.8" transform="rotate(14 39.5 14)" fill="#e63254" />
        <circle cx="32" cy="14.5" r="3" fill="#ff738f" />
      </svg>
    );
  }

  if (id === 'stocking') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <rect x="20" y="13" width="18" height="31" rx="5" fill="#e43252" />
        <ellipse cx="36" cy="43.5" rx="14" ry="8.8" transform="rotate(-6 36 43.5)" fill="#e43252" />
        <rect x="20.5" y="26" width="17" height="4.2" fill="#ffd970" />
        <circle cx="46" cy="43" r="6" fill="#fff9fc" />
        <path d="M20 38.5 A5.5 5.5 0 0 1 20 48 Z" fill="#fff9fc" />
        <rect x="17" y="9" width="24" height="9" rx="4" fill="#ffffff" />
      </svg>
    );
  }

  if (id === 'snowman') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="43" r="14" fill="#fff9fc" />
        <circle cx="32" cy="24.5" r="10" fill="#fff9fc" />
        <rect x="22.5" y="31.5" width="19" height="4.8" rx="2" fill="#ff6aa8" />
        <rect x="35.5" y="33.5" width="4.4" height="12" rx="2" fill="#ff6aa8" />
        <circle cx="28.5" cy="23" r="1.7" fill="#3a2035" />
        <circle cx="35.5" cy="23" r="1.7" fill="#3a2035" />
        <polygon points="32,25 40.5,27 32,28.5" fill="#ff8847" />
        <rect x="21" y="14.5" width="22" height="3.4" rx="1.5" fill="#472546" />
        <rect x="25" y="7" width="14" height="8.5" rx="2" fill="#472546" />
      </svg>
    );
  }

  if (id === 'angel') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="32" cy="11.5" rx="8.5" ry="2.8" fill="none" stroke="#ffd966" strokeWidth="2.4" />
        <ellipse cx="18" cy="31" rx="9.5" ry="13.5" transform="rotate(-24 18 31)" fill="rgba(255,248,252,0.92)" />
        <ellipse cx="46" cy="31" rx="9.5" ry="13.5" transform="rotate(24 46 31)" fill="rgba(255,248,252,0.92)" />
        <polygon points="32,22 44,53 20,53" fill="#ffe9f3" />
        <circle cx="32" cy="20" r="7" fill="#ffe2d6" />
        <circle cx="29.5" cy="19.5" r="1" fill="#5e3a4a" />
        <circle cx="34.5" cy="19.5" r="1" fill="#5e3a4a" />
      </svg>
    );
  }

  if (id === 'gift') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <rect x="13" y="25" width="38" height="28" rx="2.5" fill="#ff7cb8" />
        <rect x="10.5" y="19" width="43" height="8.5" rx="2" fill="#ffa3cc" />
        <rect x="28" y="19" width="8" height="34" fill="#ffe082" />
        <rect x="13" y="36" width="38" height="6.5" fill="#ffe082" />
        <ellipse cx="25" cy="15.5" rx="7.2" ry="4.4" transform="rotate(-20 25 15.5)" fill="#ffe082" />
        <ellipse cx="39" cy="15.5" rx="7.2" ry="4.4" transform="rotate(20 39 15.5)" fill="#ffe082" />
        <circle cx="32" cy="17.5" r="3.4" fill="#ffd15e" />
      </svg>
    );
  }

  if (id === 'snowflake') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <g stroke="#f2f9ff" strokeWidth="3" strokeLinecap="round" transform="translate(32 32)">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <line x1="0" y1="0" x2="0" y2="-23" />
              <line x1="0" y1="-12" x2="-6.5" y2="-17.5" />
              <line x1="0" y1="-12" x2="6.5" y2="-17.5" />
            </g>
          ))}
        </g>
        <circle cx="32" cy="32" r="3.2" fill="#ffffff" />
      </svg>
    );
  }

  if (id === 'garland-color' || id === 'garland-warm') {
    const bulbs =
      id === 'garland-color'
        ? ['#ff4d79', '#ffe26a', '#ff9ad0', '#7ce8ff', '#fff9e6']
        : ['#fff7d4', '#ffe082', '#ffd166', '#fff2be', '#ffe99c'];
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M6 25 Q32 46 58 25"
          fill="none"
          stroke="rgba(255,232,186,0.75)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {bulbs.map((col, idx) => {
          const t = idx / (bulbs.length - 1);
          const x = 10 + t * 44;
          const y = 26 + Math.sin(t * Math.PI) * 10.5;
          return (
            <g key={idx}>
              <circle cx={x} cy={y} r="7.5" fill={col} opacity="0.34" />
              <circle cx={x} cy={y} r="4" fill={col} />
              <circle cx={x - 1} cy={y - 1} r="1.4" fill="#ffffff" />
            </g>
          );
        })}
      </svg>
    );
  }

  if (id === 'light-glow') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`halo-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="35%" stopColor="#ffe79e" />
            <stop offset="100%" stopColor="rgba(255,224,150,0)" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="27" fill={`url(#halo-${uid})`} />
        <path d={buildFourPointPath(32, 32, 16)} fill="#fffef2" opacity="0.92" />
      </svg>
    );
  }

  // mini-stars
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d={buildFourPointPath(22, 22, 12.5)} fill="#fff9e6" />
      <path d={buildFourPointPath(43, 33, 9.8)} fill="#ffc2e0" />
      <path d={buildFourPointPath(27, 45, 7.8)} fill="#ffe585" />
    </svg>
  );
}

interface StudioTreeSvgProps {
  theme: TreeThemeDef;
  garlandStyle: 'none' | 'warm' | 'multicolor';
  showcaseActive?: boolean;
  className?: string;
}

/**
 * Shared sculptural 6-tier Christmas tree SVG aligned to the exact 920×1040 coordinate frame
 * used by exportTreeImage.ts so Studio placements match the exported PNG identically.
 */
export function StudioTreeSvg({
  theme,
  garlandStyle,
  showcaseActive = false,
  className = 'h-full w-full',
}: StudioTreeSvgProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const cx = 460;
  const topY = 1040 * 0.14; // 145.6
  const treeW = 920 * 0.84; // 772.8
  const treeH = 1040 * 0.78; // 811.2
  const foliageH = treeH * 0.85;
  const trunkTop = topY + foliageH - 12;
  const trunkH = treeH * 0.14;
  const trunkW = treeW * 0.13;

  const tiers = [5, 4, 3, 2, 1, 0].map((t) => {
    const fTop = t / 6;
    const fBot = (t + 1) / 6;
    const y0 = topY + fTop * foliageH * 0.82;
    const y1 = topY + fBot * foliageH;
    const halfW = treeW * 0.5 * (0.24 + 0.76 * Math.pow(fBot, 0.9));
    const lobes = t === 0 ? 2 : t < 3 ? 3 : 4;

    const shadowPath = [
      `M ${cx} ${y0}`,
      `Q ${cx + halfW * 0.52} ${y0 + (y1 - y0) * 0.58} ${cx + halfW} ${y1 + 4}`,
      `Q ${cx} ${y1 + 30} ${cx - halfW} ${y1 + 4}`,
      `Q ${cx - halfW * 0.52} ${y0 + (y1 - y0) * 0.58} ${cx} ${y0}`,
      'Z',
    ].join(' ');

    const bodyParts = [
      `M ${cx} ${y0}`,
      `Q ${cx + halfW * 0.45} ${y0 + (y1 - y0) * 0.54} ${cx + halfW} ${y1}`,
    ];
    for (let l = lobes - 1; l >= 0; l--) {
      const xr = cx - halfW + ((l + 1) / lobes) * (halfW * 2);
      const xl = cx - halfW + (l / lobes) * (halfW * 2);
      const xm = (xr + xl) * 0.5;
      bodyParts.push(`Q ${xm} ${y1 + 22} ${xl} ${y1 - (l === 0 ? 0 : 6)}`);
    }
    bodyParts.push(`Q ${cx - halfW * 0.45} ${y0 + (y1 - y0) * 0.54} ${cx} ${y0}`, 'Z');

    const frostParts = [`M ${cx - halfW * 0.96} ${y1}`];
    for (let l = 0; l < lobes; l++) {
      const xl = cx - halfW * 0.96 + (l / lobes) * (halfW * 1.92);
      const xr = cx - halfW * 0.96 + ((l + 1) / lobes) * (halfW * 1.92);
      const xm = (xl + xr) * 0.5;
      frostParts.push(`Q ${xm} ${y1 + 19} ${xr} ${y1 - (l === lobes - 1 ? 0 : 5)}`);
    }

    return {
      t,
      shadowPath,
      bodyPath: bodyParts.join(' '),
      frostPath: frostParts.join(' '),
      useLight: t % 2 !== 0,
    };
  });

  const colorBulbs = ['#ff4d79', '#ffe26a', '#ff9ad0', '#7ce8ff', '#fff9e6'];
  const warmBulbs = ['#fff7d4', '#ffe082', '#ffd166', '#fff2be'];
  const palette = garlandStyle === 'multicolor' ? colorBulbs : warmBulbs;

  const garlands =
    garlandStyle === 'none'
      ? []
      : [0, 1, 2, 3].map((g) => {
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
          const dotsCount = 7 + g * 2;
          const bulbs = [];
          for (let s = 0; s <= dotsCount; s++) {
            const u = s / dotsCount;
            const inv = 1 - u;
            bulbs.push({
              x: inv * inv * x0 + 2 * inv * u * ctrlX + u * u * x1,
              y: inv * inv * yL + 2 * inv * u * ctrlY + u * u * yR,
              col: palette[(g * 3 + s) % palette.length],
              delay: `${((g * 0.35 + s * 0.18) % 2.4).toFixed(2)}s`,
            });
          }
          return {
            path: `M ${x0} ${yL} Q ${ctrlX} ${ctrlY} ${x1} ${yR}`,
            bulbs,
          };
        });

  return (
    <svg viewBox="0 0 920 1040" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`tshadow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(18, 6, 26, 0.55)" />
          <stop offset="100%" stopColor="rgba(18, 6, 26, 0)" />
        </radialGradient>
        <linearGradient id={`tmid-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.foliageDark} />
          <stop offset="46%" stopColor={theme.foliageMid} />
          <stop offset="100%" stopColor={theme.foliageDark} />
        </linearGradient>
        <linearGradient id={`tlight-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.foliageDark} />
          <stop offset="46%" stopColor={theme.foliageLight} />
          <stop offset="100%" stopColor={theme.foliageDark} />
        </linearGradient>
      </defs>

      {/* Soft floor shadow */}
      <ellipse
        cx={cx}
        cy={topY + treeH + 6}
        rx={treeW * 0.56}
        ry={42}
        fill={`url(#tshadow-${uid})`}
      />

      {/* Trunk */}
      <rect x={cx - trunkW * 0.5} y={trunkTop} width={trunkW} height={trunkH} fill={theme.trunkColor} />
      <rect x={cx - trunkW * 0.18} y={trunkTop} width={trunkW * 0.42} height={trunkH} fill={theme.trunkHighlight} />

      {/* Velvet stand */}
      <ellipse cx={cx} cy={trunkTop + trunkH + 2} rx={treeW * 0.24} ry={30} fill={theme.standColor} />
      <ellipse
        cx={cx}
        cy={trunkTop + trunkH + 2}
        rx={treeW * 0.21}
        ry={22}
        fill="none"
        stroke={theme.standTrim}
        strokeWidth="4"
      />

      {/* 6 scalloped pine tiers */}
      {tiers.map(({ t, shadowPath, bodyPath, frostPath, useLight }) => (
        <g key={t}>
          <path d={shadowPath} fill={theme.foliageDark} />
          <path d={bodyPath} fill={useLight ? `url(#tlight-${uid})` : `url(#tmid-${uid})`} />
          <path
            d={frostPath}
            fill="none"
            stroke={theme.tipFrost}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Fairy light garlands */}
      {garlands.map((g, gi) => (
        <g key={gi}>
          <path d={g.path} fill="none" stroke="rgba(255, 232, 180, 0.58)" strokeWidth="3" />
          {g.bulbs.map((b, bi) => (
            <g
              key={bi}
              className={showcaseActive ? 'tree-bulb-showcase' : 'tree-bulb-gentle'}
              style={{ animationDelay: b.delay }}
            >
              <circle cx={b.x} cy={b.y} r="17" fill={b.col} opacity="0.34" />
              <circle cx={b.x} cy={b.y} r="7" fill={b.col} />
              <circle cx={b.x - 1.5} cy={b.y - 1.5} r="2.8" fill="#ffffff" />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

interface CompanionSnowmanSvgProps {
  className?: string;
}

/**
 * Purely decorative companion snowman standing beside the Christmas tree so the tree
 * never feels lonely. Never interactive, selectable, or counted as a user ornament.
 */
export function CompanionSnowmanSvg({ className = 'h-full w-full' }: CompanionSnowmanSvgProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <svg viewBox="0 0 220 320" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`sm-snow-${uid}`} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="68%" stopColor="#f2eef9" />
          <stop offset="100%" stopColor="#d1c7e4" />
        </radialGradient>
        <radialGradient id={`sm-shadow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(18, 6, 26, 0.52)" />
          <stop offset="100%" stopColor="rgba(18, 6, 26, 0)" />
        </radialGradient>
        <radialGradient id={`sm-drift-${uid}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="rgba(255, 248, 252, 0.32)" />
          <stop offset="100%" stopColor="rgba(255, 248, 252, 0)" />
        </radialGradient>
        <linearGradient id={`sm-scarf-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff7ab5" />
          <stop offset="55%" stopColor="#ec4787" />
          <stop offset="100%" stopColor="#d93268" />
        </linearGradient>
      </defs>

      {/* Soft snowy mound & shadow grounding the snowman */}
      <ellipse cx="110" cy="296" rx="88" ry="18" fill={`url(#sm-shadow-${uid})`} />
      <ellipse cx="110" cy="290" rx="86" ry="16" fill={`url(#sm-drift-${uid})`} />

      {/* Twig arms (left reaches gently toward the tree, right gives a cheerful wave) */}
      <g stroke="#6c4539" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M58 192 L22 158" />
        <path d="M36 171 L24 176" strokeWidth="4.2" />
        <path d="M30 165 L28 148" strokeWidth="4.2" />

        <path d="M162 192 L198 152" />
        <path d="M184 167 L202 167" strokeWidth="4.2" />
        <path d="M189 162 L193 142" strokeWidth="4.2" />
      </g>

      {/* Bottom snowball */}
      <circle cx="110" cy="228" r="64" fill={`url(#sm-snow-${uid})`} />
      {/* Warm tree-side rim light on the left contour */}
      <path
        d="M54 228 A56 56 0 0 1 82 178"
        fill="none"
        stroke="rgba(255, 236, 198, 0.52)"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Belly buttons */}
      <g>
        <circle cx="104" cy="208" r="5.5" fill="#42213d" />
        <circle cx="102.2" cy="206.2" r="1.7" fill="rgba(255,255,255,0.6)" />
        <circle cx="104" cy="234" r="5.5" fill="#42213d" />
        <circle cx="102.2" cy="232.2" r="1.7" fill="rgba(255,255,255,0.6)" />
      </g>

      {/* Head snowball */}
      <circle cx="110" cy="128" r="44" fill={`url(#sm-snow-${uid})`} />

      {/* Warm pastel-pink scarf with fluttering tails */}
      <g>
        <path
          d="M128 164 Q146 184 152 218 L135 222 Q130 192 118 168 Z"
          fill={`url(#sm-scarf-${uid})`}
        />
        <path
          d="M136 162 Q160 176 170 202 L155 208 Q147 186 128 168 Z"
          fill="#ff6aa8"
        />
        {/* Crisp white stripe on scarf tails */}
        <path d="M135 208 L150 205" stroke="#fff7fb" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M150 194 L165 190" stroke="#fff7fb" strokeWidth="3.2" strokeLinecap="round" />
        {/* Main neck wrap */}
        <path
          d="M72 157 Q110 174 148 157 Q152 168 144 174 Q110 189 76 174 Q68 168 72 157 Z"
          fill={`url(#sm-scarf-${uid})`}
        />
      </g>

      {/* Rosy pastel cheeks */}
      <ellipse cx="83" cy="136" rx="8.5" ry="5.2" fill="#ff98bf" opacity="0.58" />
      <ellipse cx="129" cy="136" rx="8.5" ry="5.2" fill="#ff98bf" opacity="0.58" />

      {/* Friendly glossy eyes facing gently toward the tree */}
      <g>
        <circle cx="92" cy="121" r="4.8" fill="#3a1d36" />
        <circle cx="90.6" cy="119.5" r="1.6" fill="#ffffff" />
        <circle cx="118" cy="121" r="4.8" fill="#3a1d36" />
        <circle cx="116.6" cy="119.5" r="1.6" fill="#ffffff" />
      </g>

      {/* Carrot nose pointing softly left toward the tree */}
      <path d="M107 126 L77 132.5 L107 137.5 Z" fill="#ff8a42" />
      <path d="M104 128.5 L85 132.5" stroke="#ffd2a8" strokeWidth="2" strokeLinecap="round" opacity="0.8" />

      {/* Sweet gentle smile */}
      <g fill="#42213d">
        <circle cx="93" cy="144" r="2.1" />
        <circle cx="101" cy="148" r="2.2" />
        <circle cx="110" cy="148.5" r="2.2" />
        <circle cx="118" cy="146" r="2.1" />
      </g>

      {/* Classic storybook mini top hat with pink ribbon & holly accent */}
      <g>
        <rect x="77" y="42" width="66" height="46" rx="9" fill="#3e203c" />
        <rect x="83" y="46" width="12" height="36" rx="6" fill="#593256" opacity="0.55" />
        {/* Satin ribbon band */}
        <rect x="77" y="72" width="66" height="11" fill="#ff7cb6" />
        {/* Hat brim */}
        <rect x="61" y="81" width="98" height="12" rx="6" fill="#2f172e" />
        {/* Tiny holly leaves & berries */}
        <ellipse cx="122" cy="76" rx="8" ry="4" transform="rotate(-24 122 76)" fill="#2fa363" />
        <ellipse cx="136" cy="76" rx="8" ry="4" transform="rotate(24 136 76)" fill="#258a52" />
        <circle cx="129" cy="77" r="3.4" fill="#ef3558" />
        <circle cx="125" cy="74" r="2.6" fill="#ff5475" />
      </g>
    </svg>
  );
}

