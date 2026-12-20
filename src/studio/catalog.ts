export type TreeThemeId = 'pink-dream' | 'classic' | 'snowy-pearl' | 'golden';

export type OrnamentCategory = 'baubles' | 'stars' | 'bows' | 'decor' | 'lights';

export type OrnamentId =
  // 1. Quả châu
  | 'bauble-pink'
  | 'bauble-red'
  | 'bauble-gold'
  | 'bauble-pearl'
  | 'bauble-pine'
  // 2. Ngôi sao
  | 'star-gold'
  | 'star-white'
  | 'star-pink'
  | 'star-sparkle'
  // 3. Nơ
  | 'bow-pink'
  | 'bow-red'
  | 'bow-gold'
  | 'bow-white'
  // 4. Đồ trang trí
  | 'candy-cane'
  | 'bell'
  | 'stocking'
  | 'snowman'
  | 'angel'
  | 'gift'
  | 'snowflake'
  // 5. Ánh sáng
  | 'garland-color'
  | 'garland-warm'
  | 'light-glow'
  | 'mini-stars';

export interface TreeThemeDef {
  id: TreeThemeId;
  name: string;
  subtitle: string;
  /** Preview swatch hexes */
  swatchPrimary: string;
  swatchAccent: string;
  /** Tree foliage stops */
  foliageDark: string;
  foliageMid: string;
  foliageLight: string;
  /** Optional snow/frost tip dusting */
  tipFrost: string;
  /** Trunk & base stand colors */
  trunkColor: string;
  trunkHighlight: string;
  standColor: string;
  standTrim: string;
  /** Studio & exported PNG backdrop palette */
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  haloColor: string;
  garlandDefault: 'none' | 'warm' | 'multicolor';
  /** Built-in subtle ambient ornament dot accents on the tree silhouette */
  accentColors: string[];
  starTopperColor: string;
}

export interface OrnamentDef {
  id: OrnamentId;
  category: OrnamentCategory;
  name: string;
  color: string;
  secondaryColor?: string;
  /** Default rendered visual scale inside tree studio (0.8..1.3) */
  defaultScale: number;
  /** Special action ornaments apply tree-wide garlands instead of free placement */
  actionKind?: 'garland-color' | 'garland-warm' | 'topper';
}

export const ORNAMENT_CATEGORIES: { id: OrnamentCategory; label: string }[] = [
  { id: 'baubles', label: 'Quả châu' },
  { id: 'stars', label: 'Ngôi sao' },
  { id: 'bows', label: 'Nơ' },
  { id: 'decor', label: 'Trang trí' },
  { id: 'lights', label: 'Ánh sáng' },
];

export const TREE_THEMES: TreeThemeDef[] = [
  {
    id: 'pink-dream',
    name: 'Pink Dream',
    subtitle: 'Xanh dịu & hồng pastel',
    swatchPrimary: '#248252',
    swatchAccent: '#ff9ec8',
    foliageDark: '#124e33',
    foliageMid: '#1f774d',
    foliageLight: '#32a06b',
    tipFrost: '#ffd8ea',
    trunkColor: '#7c463c',
    trunkHighlight: '#9d5d50',
    standColor: '#c94c7a',
    standTrim: '#ffe0a8',
    bgTop: '#1c0f28',
    bgMid: '#3a1b43',
    bgBottom: '#5a2850',
    haloColor: 'rgba(255, 192, 222, 0.34)',
    garlandDefault: 'warm',
    accentColors: ['#ff9ec8', '#ffd8ec', '#ffe49c'],
    starTopperColor: '#ffe57f',
  },
  {
    id: 'classic',
    name: 'Classic Christmas',
    subtitle: 'Đỏ berry & vàng ấm',
    swatchPrimary: '#1a6c3e',
    swatchAccent: '#e63354',
    foliageDark: '#0f4428',
    foliageMid: '#19693d',
    foliageLight: '#288d56',
    tipFrost: '#fff2e8',
    trunkColor: '#6d3e33',
    trunkHighlight: '#8e5546',
    standColor: '#b3243f',
    standTrim: '#ffd873',
    bgTop: '#150d20',
    bgMid: '#2a1632',
    bgBottom: '#431f3a',
    haloColor: 'rgba(255, 196, 158, 0.28)',
    garlandDefault: 'multicolor',
    accentColors: ['#e63354', '#ffd86b', '#fff5f8'],
    starTopperColor: '#ffd95e',
  },
  {
    id: 'snowy-pearl',
    name: 'Snowy Pearl',
    subtitle: 'Tuyết phủ trắng ngọc trai',
    swatchPrimary: '#9cb5c9',
    swatchAccent: '#fff6fa',
    foliageDark: '#47657a',
    foliageMid: '#6b8ea4',
    foliageLight: '#a9c5d8',
    tipFrost: '#ffffff',
    trunkColor: '#6f555e',
    trunkHighlight: '#8f727b',
    standColor: '#d9c3d2',
    standTrim: '#ffffff',
    bgTop: '#17132c',
    bgMid: '#2c274c',
    bgBottom: '#483b64',
    haloColor: 'rgba(224, 238, 255, 0.3)',
    garlandDefault: 'warm',
    accentColors: ['#ffffff', '#e6f2ff', '#ffd9ea'],
    starTopperColor: '#fff9e6',
  },
  {
    id: 'golden',
    name: 'Golden Christmas',
    subtitle: 'Xanh thẳm & vàng champagne',
    swatchPrimary: '#1d6b47',
    swatchAccent: '#f7c966',
    foliageDark: '#0e3c29',
    foliageMid: '#185c3e',
    foliageLight: '#288259',
    tipFrost: '#ffefc2',
    trunkColor: '#6e4532',
    trunkHighlight: '#905f46',
    standColor: '#b9853b',
    standTrim: '#fff0bf',
    bgTop: '#160d1c',
    bgMid: '#2c1c2f',
    bgBottom: '#472a36',
    haloColor: 'rgba(255, 224, 148, 0.32)',
    garlandDefault: 'warm',
    accentColors: ['#ffe48a', '#f7be59', '#fff8e3'],
    starTopperColor: '#ffeb8c',
  },
];

export const ORNAMENT_CATALOG: OrnamentDef[] = [
  // 1. Quả châu
  {
    id: 'bauble-pink',
    category: 'baubles',
    name: 'Châu hồng pastel',
    color: '#ff96c5',
    secondaryColor: '#ffe1ef',
    defaultScale: 1,
  },
  {
    id: 'bauble-red',
    category: 'baubles',
    name: 'Châu đỏ berry',
    color: '#e63357',
    secondaryColor: '#ff9db0',
    defaultScale: 1,
  },
  {
    id: 'bauble-gold',
    category: 'baubles',
    name: 'Châu vàng champagne',
    color: '#f2c15e',
    secondaryColor: '#fff3cb',
    defaultScale: 1,
  },
  {
    id: 'bauble-pearl',
    category: 'baubles',
    name: 'Châu trắng ngọc trai',
    color: '#f5edf4',
    secondaryColor: '#ffffff',
    defaultScale: 1,
  },
  {
    id: 'bauble-pine',
    category: 'baubles',
    name: 'Châu xanh thông',
    color: '#26945d',
    secondaryColor: '#98ebc0',
    defaultScale: 1,
  },

  // 2. Ngôi sao
  {
    id: 'star-gold',
    category: 'stars',
    name: 'Sao vàng',
    color: '#ffd966',
    secondaryColor: '#fff8d4',
    defaultScale: 1.05,
  },
  {
    id: 'star-white',
    category: 'stars',
    name: 'Sao trắng',
    color: '#fff6fb',
    secondaryColor: '#ffe8f2',
    defaultScale: 1.02,
  },
  {
    id: 'star-pink',
    category: 'stars',
    name: 'Sao hồng',
    color: '#ff9ac8',
    secondaryColor: '#fff0f7',
    defaultScale: 1.04,
  },
  {
    id: 'star-sparkle',
    category: 'stars',
    name: 'Sao lấp lánh',
    color: '#ffe8a8',
    secondaryColor: '#ffffff',
    defaultScale: 1.08,
  },

  // 3. Nơ
  {
    id: 'bow-pink',
    category: 'bows',
    name: 'Nơ hồng',
    color: '#ff7db6',
    secondaryColor: '#ffc9e1',
    defaultScale: 1.08,
  },
  {
    id: 'bow-red',
    category: 'bows',
    name: 'Nơ đỏ',
    color: '#e43252',
    secondaryColor: '#ff8da1',
    defaultScale: 1.08,
  },
  {
    id: 'bow-gold',
    category: 'bows',
    name: 'Nơ vàng',
    color: '#f2bd57',
    secondaryColor: '#ffebb3',
    defaultScale: 1.08,
  },
  {
    id: 'bow-white',
    category: 'bows',
    name: 'Nơ trắng',
    color: '#fff7fa',
    secondaryColor: '#e8d8e2',
    defaultScale: 1.08,
  },

  // 4. Đồ trang trí
  {
    id: 'candy-cane',
    category: 'decor',
    name: 'Kẹo gậy',
    color: '#ff476c',
    secondaryColor: '#fff9fc',
    defaultScale: 1.15,
  },
  {
    id: 'bell',
    category: 'decor',
    name: 'Chuông Noel',
    color: '#f4c65f',
    secondaryColor: '#e6395a',
    defaultScale: 1.12,
  },
  {
    id: 'stocking',
    category: 'decor',
    name: 'Tất Noel',
    color: '#e63958',
    secondaryColor: '#fff9fc',
    defaultScale: 1.14,
  },
  {
    id: 'snowman',
    category: 'decor',
    name: 'Người tuyết',
    color: '#fff9fc',
    secondaryColor: '#ff7da8',
    defaultScale: 1.16,
  },
  {
    id: 'angel',
    category: 'decor',
    name: 'Thiên thần nhỏ',
    color: '#fff4e8',
    secondaryColor: '#ffd985',
    defaultScale: 1.2,
  },
  {
    id: 'gift',
    category: 'decor',
    name: 'Hộp quà',
    color: '#ff85bb',
    secondaryColor: '#ffe285',
    defaultScale: 1.18,
  },
  {
    id: 'snowflake',
    category: 'decor',
    name: 'Bông tuyết',
    color: '#eef8ff',
    secondaryColor: '#ffffff',
    defaultScale: 1.08,
  },

  // 5. Ánh sáng
  {
    id: 'garland-color',
    category: 'lights',
    name: 'Dây đèn màu',
    color: '#ff78b4',
    secondaryColor: '#7ee8ff',
    defaultScale: 1,
    actionKind: 'garland-color',
  },
  {
    id: 'garland-warm',
    category: 'lights',
    name: 'Dây đèn vàng',
    color: '#ffe07a',
    secondaryColor: '#fff8db',
    defaultScale: 1,
    actionKind: 'garland-warm',
  },
  {
    id: 'light-glow',
    category: 'lights',
    name: 'Ánh sáng lấp lánh',
    color: '#ffe9a8',
    secondaryColor: '#ffffff',
    defaultScale: 1.12,
  },
  {
    id: 'mini-stars',
    category: 'lights',
    name: 'Ngôi sao nhỏ',
    color: '#ffd6ea',
    secondaryColor: '#fff9de',
    defaultScale: 1.05,
  },
];

export function getTreeTheme(id: TreeThemeId): TreeThemeDef {
  return TREE_THEMES.find((t) => t.id === id) ?? TREE_THEMES[0];
}

export function getOrnamentDef(id: OrnamentId): OrnamentDef | undefined {
  return ORNAMENT_CATALOG.find((o) => o.id === id);
}
