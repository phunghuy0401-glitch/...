import assert from 'node:assert/strict';
import test from 'node:test';
import { ORNAMENT_CATALOG } from './catalog';
import {
  filterOrnamentCatalog,
  groupOrnamentsByCategory,
  normalizeVietnameseText,
} from './search';

test('normalizeVietnameseText strips accents and converts đ/Đ cleanly', () => {
  assert.equal(normalizeVietnameseText('Nơ hồng'), 'no hong');
  assert.equal(normalizeVietnameseText('Chuông Noel'), 'chuong noel');
  assert.equal(normalizeVietnameseText('Đèn vàng'), 'den vang');
});

test('filterOrnamentCatalog supports accent-free search and all tab browsing', () => {
  const all = filterOrnamentCatalog({ tab: 'all', query: '' });
  assert.equal(all.length, ORNAMENT_CATALOG.length);

  const bows = filterOrnamentCatalog({ tab: 'all', query: 'no' });
  assert.ok(bows.some((i) => i.id === 'bow-pink'));
  assert.ok(bows.some((i) => i.id === 'bow-red'));

  const bell = filterOrnamentCatalog({ tab: 'all', query: 'chuong' });
  assert.deepEqual(bell.map((i) => i.id), ['bell']);

  const starOnly = filterOrnamentCatalog({ tab: 'stars', query: 'hong' });
  assert.deepEqual(starOnly.map((i) => i.id), ['star-pink']);
});

test('groupOrnamentsByCategory preserves exact catalog order without empty sections', () => {
  const fullGroups = groupOrnamentsByCategory(ORNAMENT_CATALOG);
  assert.equal(fullGroups.length, 5);
  assert.equal(fullGroups[0].category, 'baubles');
  assert.equal(fullGroups[4].category, 'lights');

  const partialGroups = groupOrnamentsByCategory(
    filterOrnamentCatalog({ tab: 'all', query: 'tuyet' }),
  );
  assert.ok(partialGroups.length >= 1);
  assert.ok(partialGroups.every((g) => g.items.length > 0));
});
