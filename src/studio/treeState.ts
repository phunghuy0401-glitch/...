import {
  type OrnamentId,
  type TreeThemeId,
  getOrnamentDef,
} from './catalog';

export const TREE_STORAGE_KEY = 'pink-dream-tree-studio-v2';

export interface PlacedOrnament {
  uid: string;
  ornamentId: OrnamentId;
  /** Normalized horizontal coordinate inside the studio tree stage (0..1) */
  x: number;
  /** Normalized vertical coordinate inside the studio tree stage (0..1) */
  y: number;
  scale: number;
  rotation: number;
}

export interface TreeDesignSnapshot {
  themeId: TreeThemeId;
  garlandStyle: 'none' | 'warm' | 'multicolor';
  topperId: OrnamentId | null;
  ornaments: PlacedOrnament[];
}

export interface TreeDesignState extends TreeDesignSnapshot {
  history: TreeDesignSnapshot[];
  selectedUid: string | null;
}

export type TreeDesignAction =
  | { type: 'SET_THEME'; themeId: TreeThemeId }
  | { type: 'SET_GARLAND'; garlandStyle: 'none' | 'warm' | 'multicolor' }
  | { type: 'SET_TOPPER'; topperId: OrnamentId | null }
  | { type: 'ADD_ORNAMENT'; ornamentId: OrnamentId; x: number; y: number; uid?: string }
  | { type: 'MOVE_ORNAMENT'; uid: string; x: number; y: number; recordHistory?: boolean }
  | { type: 'REMOVE_ORNAMENT'; uid: string }
  | { type: 'SELECT'; uid: string | null }
  | { type: 'UNDO' }
  | { type: 'RESET' };

// Tree always starts completely bare so the viewer decorates freely from scratch
export const DEFAULT_STARTER_ORNAMENTS: PlacedOrnament[] = [];

export function createInitialTreeState(): TreeDesignState {
  return {
    themeId: 'pink-dream',
    garlandStyle: 'none',
    topperId: null,
    ornaments: [],
    history: [],
    selectedUid: null,
  };
}

function takeSnapshot(state: TreeDesignState): TreeDesignSnapshot {
  return {
    themeId: state.themeId,
    garlandStyle: state.garlandStyle,
    topperId: state.topperId,
    ornaments: state.ornaments.map((o) => ({ ...o })),
  };
}

function pushHistory(state: TreeDesignState): TreeDesignSnapshot[] {
  const next = [...state.history, takeSnapshot(state)];
  return next.length > 24 ? next.slice(next.length - 24) : next;
}

/**
 * Clamps normalized drop coordinates inside the tree canvas stage, ensuring ornaments
 * never get dropped out of view or clipped past edges.
 */
export function clampToTreeZone(x: number, y: number): { x: number; y: number } {
  const cy = Math.max(0.11, Math.min(0.89, y));
  // Softly generous horizontal cone matching the Christmas tree silhouette + gift zone at base
  const halfSpan = cy > 0.78 ? 0.39 : 0.1 + ((cy - 0.11) / 0.67) * 0.31;
  const cx = Math.max(0.5 - halfSpan, Math.min(0.5 + halfSpan, x));
  return { x: Number(cx.toFixed(4)), y: Number(cy.toFixed(4)) };
}

let uidSeq = 1;
export function nextOrnamentUid(): string {
  uidSeq += 1;
  return `orn-${Date.now().toString(36)}-${uidSeq}`;
}

export function treeDesignReducer(
  state: TreeDesignState,
  action: TreeDesignAction,
): TreeDesignState {
  switch (action.type) {
    case 'SET_THEME': {
      if (state.themeId === action.themeId) return state;
      return {
        ...state,
        themeId: action.themeId,
        history: pushHistory(state),
      };
    }

    case 'SET_GARLAND': {
      if (state.garlandStyle === action.garlandStyle) {
        return {
          ...state,
          garlandStyle: 'none',
          history: pushHistory(state),
        };
      }
      return {
        ...state,
        garlandStyle: action.garlandStyle,
        history: pushHistory(state),
      };
    }

    case 'SET_TOPPER': {
      return {
        ...state,
        topperId: action.topperId,
        history: pushHistory(state),
      };
    }

    case 'ADD_ORNAMENT': {
      const def = getOrnamentDef(action.ornamentId);
      if (!def) return state;
      const pos = clampToTreeZone(action.x, action.y);
      const uid = action.uid ?? nextOrnamentUid();
      const slightTilt =
        def.category === 'decor' ? (((uid.length + state.ornaments.length) % 3) - 1) * 6 : 0;

      const added: PlacedOrnament = {
        uid,
        ornamentId: action.ornamentId,
        x: pos.x,
        y: pos.y,
        scale: def.defaultScale,
        rotation: slightTilt,
      };
      return {
        ...state,
        ornaments: [...state.ornaments, added],
        selectedUid: uid,
        history: pushHistory(state),
      };
    }

    case 'MOVE_ORNAMENT': {
      const pos = clampToTreeZone(action.x, action.y);
      const updated = state.ornaments.map((item) =>
        item.uid === action.uid ? { ...item, x: pos.x, y: pos.y } : item,
      );
      return {
        ...state,
        ornaments: updated,
        history: action.recordHistory ? pushHistory(state) : state.history,
      };
    }

    case 'REMOVE_ORNAMENT': {
      if (!state.ornaments.some((o) => o.uid === action.uid)) return state;
      return {
        ...state,
        ornaments: state.ornaments.filter((o) => o.uid !== action.uid),
        selectedUid: state.selectedUid === action.uid ? null : state.selectedUid,
        history: pushHistory(state),
      };
    }

    case 'SELECT': {
      return state.selectedUid === action.uid ? state : { ...state, selectedUid: action.uid };
    }

    case 'UNDO': {
      if (state.history.length === 0) return state;
      const prev = state.history[state.history.length - 1];
      return {
        ...prev,
        history: state.history.slice(0, -1),
        selectedUid: null,
      };
    }

    case 'RESET': {
      return {
        themeId: state.themeId,
        garlandStyle: 'none',
        topperId: null,
        ornaments: [],
        history: pushHistory(state),
        selectedUid: null,
      };
    }

    default:
      return state;
  }
}

export function serializeTreeState(state: TreeDesignState): string {
  return JSON.stringify(takeSnapshot(state));
}

export function deserializeTreeState(raw: string | null): TreeDesignState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<TreeDesignSnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    const validThemes: TreeThemeId[] = ['pink-dream', 'classic', 'snowy-pearl', 'golden'];
    const themeId =
      parsed.themeId && validThemes.includes(parsed.themeId) ? parsed.themeId : 'pink-dream';
    const garlandStyle =
      parsed.garlandStyle === 'none' ||
      parsed.garlandStyle === 'warm' ||
      parsed.garlandStyle === 'multicolor'
        ? parsed.garlandStyle
        : 'none';
    const topperId =
      parsed.topperId && getOrnamentDef(parsed.topperId) ? parsed.topperId : null;
    const ornaments = Array.isArray(parsed.ornaments)
      ? parsed.ornaments
          .filter(
            (o): o is PlacedOrnament =>
              !!o &&
              typeof o.uid === 'string' &&
              typeof o.x === 'number' &&
              typeof o.y === 'number' &&
              !!getOrnamentDef(o.ornamentId),
          )
          .slice(0, 120)
      : [];

    return {
      themeId,
      garlandStyle,
      topperId,
      ornaments,
      history: [],
      selectedUid: null,
    };
  } catch {
    return null;
  }
}

/**
 * Pure helper to determine whether the reader has scrolled to the end of the letter.
 */
export function hasReachedLetterBottom(metrics: {
  scrollHeight: number;
  clientHeight: number;
  scrollTop: number;
  thresholdPx?: number;
}): boolean {
  const { scrollHeight, clientHeight, scrollTop, thresholdPx = 32 } = metrics;
  if (scrollHeight <= clientHeight + 14) return false;
  return scrollHeight - (scrollTop + clientHeight) <= thresholdPx;
}

export function loadTreeStateFromStorage(): TreeDesignState {
  if (typeof window === 'undefined') return createInitialTreeState();
  try {
    const saved = window.localStorage.getItem(TREE_STORAGE_KEY);
    return deserializeTreeState(saved) ?? createInitialTreeState();
  } catch {
    return createInitialTreeState();
  }
}

export function saveTreeStateToStorage(state: TreeDesignState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TREE_STORAGE_KEY, serializeTreeState(state));
  } catch {
    // Non-fatal quota / private browsing guard
  }
}
