import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTypewriterSegments,
  getNextTypewriterDelayMs,
  getTotalTypewriterChars,
  resolveTypewriterFrame,
} from './letterTypewriter';

test('buildTypewriterSegments and resolveTypewriterFrame preserve Vietnamese text and finish cleanly', () => {
  const segs = buildTypewriterSegments({
    greeting: 'Chào Tranggg',
    paragraphs: ['Trời trở lạnh rồi, nhớ mặc ấm nhaa.'],
    highlightLine: 'Cậu rất xinh đẹp.',
    closing: 'Merry Christmas ♡',
  });

  const total = getTotalTypewriterChars(segs);
  assert.ok(total > 50);

  const start = resolveTypewriterFrame(segs, 0);
  assert.equal(start.done, false);
  assert.equal(start.visibleTextById.greeting, '');
  assert.equal(start.activeSegmentId, 'greeting');

  const midGreeting = resolveTypewriterFrame(segs, 4);
  assert.equal(midGreeting.visibleTextById.greeting, 'Chào');
  assert.equal(midGreeting.visibleTextById['p-0'], '');
  assert.equal(midGreeting.activeSegmentId, 'greeting');

  const end = resolveTypewriterFrame(segs, total);
  assert.equal(end.done, true);
  assert.equal(end.activeSegmentId, null);
  assert.equal(end.visibleTextById.closing, 'Merry Christmas ♡');
});

test('getNextTypewriterDelayMs pauses naturally at commas, periods, and paragraph breaks', () => {
  const segs = buildTypewriterSegments({
    greeting: 'Hi',
    paragraphs: ['Một, hai. Ba'],
    closing: 'Bye',
  });

  const normalDelay = getNextTypewriterDelayMs(segs, 1); // after 'H'
  const breakDelay = getNextTypewriterDelayMs(segs, 2); // end of greeting
  const commaDelay = getNextTypewriterDelayMs(segs, 6); // after ','
  const periodDelay = getNextTypewriterDelayMs(segs, 11); // after '.'

  assert.ok(breakDelay > normalDelay + 200, `Expected break delay > normal, got ${breakDelay} vs ${normalDelay}`);
  assert.ok(commaDelay > normalDelay + 60, `Expected comma delay > normal, got ${commaDelay} vs ${normalDelay}`);
  assert.ok(periodDelay > commaDelay + 60, `Expected period delay > comma, got ${periodDelay} vs ${commaDelay}`);
});
