import {
  ORNAMENT_CATALOG,
  ORNAMENT_CATEGORIES,
  type OrnamentCategory,
  type OrnamentDef,
} from './catalog';

export type StudioFilterTab = 'all' | OrnamentCategory;

export interface GroupedOrnaments {
  category: OrnamentCategory;
  label: string;
  items: OrnamentDef[];
}

/**
 * Strips Vietnamese diacritics and normalizes `đ` so users can search effortlessly
 * with or without accents (e.g., "no" -> "Nơ hồng", "chuong" -> "Chuông Noel").
 */
export function normalizeVietnameseText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function filterOrnamentCatalog(params: {
  tab: StudioFilterTab;
  query: string;
  catalog?: readonly OrnamentDef[];
}): OrnamentDef[] {
  const { tab, query, catalog = ORNAMENT_CATALOG } = params;
  const q = normalizeVietnameseText(query);

  return catalog.filter((item) => {
    if (tab !== 'all' && item.category !== tab) return false;
    if (!q) return true;
    const catLabel = ORNAMENT_CATEGORIES.find((c) => c.id === item.category)?.label ?? '';
    const haystack = normalizeVietnameseText(`${item.name} ${catLabel}`);
    return haystack.includes(q);
  });
}

export function groupOrnamentsByCategory(
  items: readonly OrnamentDef[],
): GroupedOrnaments[] {
  const groups: GroupedOrnaments[] = [];
  for (const cat of ORNAMENT_CATEGORIES) {
    const matching = items.filter((item) => item.category === cat.id);
    if (matching.length > 0) {
      groups.push({
        category: cat.id,
        label: cat.label,
        items: matching,
      });
    }
  }
  return groups;
}
