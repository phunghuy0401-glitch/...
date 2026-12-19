import assert from 'node:assert/strict';
import test from 'node:test';
import { ORNAMENT_CATALOG, ORNAMENT_CATEGORIES, TREE_THEMES } from './catalog';
import {
  clampToTreeZone,
  createInitialTreeState,
  deserializeTreeState,
  hasReachedLetterBottom,
  serializeTreeState,
  treeDesignReducer,
} from './treeState';

test('catalog defines 4 themes, 5 categories, and 24 named custom ornaments', () => {
  assert.equal(TREE_THEMES.length, 4);
  assert.equal(ORNAMENT_CATEGORIES.length, 5);
  assert.equal(ORNAMENT_CATALOG.length, 24);
  for (const item of ORNAMENT_CATALOG) {
    assert.ok(item.name.trim().length > 0, `Missing name for ${item.id}`);
  }
});

test('switching theme preserves all placed ornaments and supports undo', () => {
  let state = createInitialTreeState();
  assert.equal(state.ornaments.length, 0);
  assert.equal(state.garlandStyle, 'none');
  assert.equal(state.topperId, null);

  state = treeDesignReducer(state, {
    type: 'ADD_ORNAMENT',
    ornamentId: 'bell',
    x: 0.52,
    y: 0.48,
    uid: 'test-bell-1',
  });
  assert.equal(state.ornaments.length, 1);

  state = treeDesignReducer(state, { type: 'SET_THEME', themeId: 'snowy-pearl' });
  assert.equal(state.themeId, 'snowy-pearl');
  assert.equal(state.ornaments.length, 1);
  assert.ok(state.ornaments.some((o) => o.uid === 'test-bell-1'));

  state = treeDesignReducer(state, { type: 'UNDO' });
  assert.equal(state.themeId, 'pink-dream');
  assert.equal(state.ornaments.length, 1);
});

test('clamping, move, remove, garland toggle, and reset work deterministically', () => {
  const clampedTop = clampToTreeZone(0.0, 0.0);
  assert.ok(clampedTop.y >= 0.11);
  assert.ok(clampedTop.x >= 0.35 && clampedTop.x <= 0.65);

  let state = createInitialTreeState();
  state = treeDesignReducer(state, {
    type: 'ADD_ORNAMENT',
    ornamentId: 'gift',
    x: 0.99,
    y: 0.85,
    uid: 'g1',
  });
  const added = state.ornaments.find((o) => o.uid === 'g1');
  assert.ok(added && added.x <= 0.9);

  state = treeDesignReducer(state, {
    type: 'MOVE_ORNAMENT',
    uid: 'g1',
    x: 0.5,
    y: 0.72,
    recordHistory: true,
  });
  assert.equal(state.ornaments.find((o) => o.uid === 'g1')?.x, 0.5);

  state = treeDesignReducer(state, { type: 'SET_GARLAND', garlandStyle: 'multicolor' });
  assert.equal(state.garlandStyle, 'multicolor');
  // Calling same garland again toggles off
  state = treeDesignReducer(state, { type: 'SET_GARLAND', garlandStyle: 'multicolor' });
  assert.equal(state.garlandStyle, 'none');

  state = treeDesignReducer(state, { type: 'REMOVE_ORNAMENT', uid: 'g1' });
  assert.ok(!state.ornaments.some((o) => o.uid === 'g1'));

  state = treeDesignReducer(state, { type: 'RESET' });
  assert.equal(state.ornaments.length, 0);
  assert.equal(state.garlandStyle, 'none');
});

test('serialization round-trips cleanly and ignores corrupted JSON', () => {
  let state = createInitialTreeState();
  state = treeDesignReducer(state, { type: 'SET_THEME', themeId: 'golden' });
  state = treeDesignReducer(state, {
    type: 'ADD_ORNAMENT',
    ornamentId: 'snowman',
    x: 0.44,
    y: 0.66,
    uid: 'sm-1',
  });

  const restored = deserializeTreeState(serializeTreeState(state));
  assert.ok(restored);
  assert.equal(restored.themeId, 'golden');
  assert.ok(restored.ornaments.some((o) => o.uid === 'sm-1'));

  assert.equal(deserializeTreeState('{not-valid-json'), null);
  assert.equal(deserializeTreeState(null), null);
});

test('hasReachedLetterBottom detects scrollable bottom accurately', () => {
  assert.equal(
    hasReachedLetterBottom({ scrollHeight: 500, clientHeight: 500, scrollTop: 0 }),
    false,
  );
  assert.equal(
    hasReachedLetterBottom({ scrollHeight: 900, clientHeight: 500, scrollTop: 100 }),
    false,
  );
  assert.equal(
    hasReachedLetterBottom({ scrollHeight: 900, clientHeight: 500, scrollTop: 380 }),
    true,
  );
});
