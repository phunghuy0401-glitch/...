import assert from 'node:assert/strict';
import test from 'node:test';
import { LETTER_CONFIG } from '../letter';
import {
  buildChristmasWorld,
  buildRoomSparkPath,
  computeRoomComposition,
} from './christmasScene';
import {
  computeQualityProfile,
  evaluateCatmullRom,
  type TimedWaypoint,
} from './math';
import {
  TIMELINE_MARKS,
  parseInitialQueryOverrides,
  resolveTimelineSnapshot,
} from './timeline';

test('Catmull-Rom spline interpolates smoothly across waypoints and clamps boundaries', () => {
  const pts: TimedWaypoint[] = [
    { t: 0, x: 100, y: 200 },
    { t: 2, x: 300, y: 100 },
    { t: 4, x: 500, y: 250 },
  ];

  assert.deepEqual(evaluateCatmullRom(pts, -1), { x: 100, y: 200 });
  assert.deepEqual(evaluateCatmullRom(pts, 0), { x: 100, y: 200 });
  assert.deepEqual(evaluateCatmullRom(pts, 4), { x: 500, y: 250 });
  assert.deepEqual(evaluateCatmullRom(pts, 10), { x: 500, y: 250 });

  const mid = evaluateCatmullRom(pts, 1);
  assert.ok(mid.x > 150 && mid.x < 260, `Expected mid.x between 150 and 260, got ${mid.x}`);
  assert.ok(mid.y > 90 && mid.y < 200, `Expected mid.y between 90 and 200, got ${mid.y}`);
});

test('Adaptive quality profile scales down cleanly for mobile and reduced motion', () => {
  const desktop = computeQualityProfile({ width: 1440, height: 900, hardwareConcurrency: 8, devicePixelRatio: 2 });
  const mobile = computeQualityProfile({ width: 390, height: 844, hardwareConcurrency: 4, devicePixelRatio: 3 });
  const reduced = computeQualityProfile({ width: 1440, height: 900, reducedMotion: true });

  assert.equal(desktop.tier, 'desktop');
  assert.equal(desktop.density, 1);
  assert.equal(mobile.tier, 'mobile');
  assert.ok(mobile.density < desktop.density);
  assert.ok(mobile.maxDpr <= 2);
  assert.equal(reduced.reducedMotion, true);
  assert.ok(reduced.ambientSnowCount < desktop.ambientSnowCount);
});

test('Christmas room composition keeps fireplace, wreath, tree, window, and greeting cleanly inside bounds on desktop and mobile', () => {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [360, 660],
  ]) {
    const comp = computeRoomComposition(w, h);
    assert.ok(comp.fireplaceCenterX > 0 && comp.fireplaceCenterX < w);
    assert.ok(comp.starPos.x > comp.fireplaceCenterX, 'Tree sits right of fireplace without colliding');
    assert.ok(comp.starPos.y > comp.greetingY, 'Greeting sits cleanly above the tree star');
    assert.ok(comp.treeBaseY < h, `Floor ${comp.treeBaseY} fits inside viewport height ${h}`);

    const path = buildRoomSparkPath(comp);
    assert.ok(path.length >= 18);
    for (let i = 1; i < path.length; i++) {
      assert.ok(path[i].t > path[i - 1].t, 'Spark flight path timestamps must strictly increase');
    }

    const built = buildChristmasWorld(w, h, LETTER_CONFIG.skyGreeting, 1.0);
    assert.ok(built.bulbs.length >= 20, 'Tree and garland must include colorful twinkling bulbs');
    assert.ok(built.flames.length >= 3, 'Room must include hearth fire and mantel candle flames');
  }
});

test('Timeline state machine transitions cleanly through all 6 stages and captions', () => {
  const sSpark = resolveTimelineSnapshot({
    elapsed: 0.9,
    interactiveStage: 'auto',
    stageEnteredAt: 0,
    captions: LETTER_CONFIG.storyCaptions,
  });
  assert.equal(sSpark.stage, 'spark');
  assert.equal(sSpark.showWorldInvitation, false);
  assert.equal(sSpark.activeCaption, null);

  const sAwakening = resolveTimelineSnapshot({
    elapsed: TIMELINE_MARKS.AWAKENING_START + 1.0,
    interactiveStage: 'auto',
    stageEnteredAt: 0,
    captions: LETTER_CONFIG.storyCaptions,
  });
  assert.equal(sAwakening.stage, 'awakening');

  const sDrawing = resolveTimelineSnapshot({
    elapsed: TIMELINE_MARKS.DRAWING_START + 2.5,
    interactiveStage: 'auto',
    stageEnteredAt: 0,
    captions: LETTER_CONFIG.storyCaptions,
  });
  assert.equal(sDrawing.stage, 'drawing');

  const sWorldInvite = resolveTimelineSnapshot({
    elapsed: TIMELINE_MARKS.INVITATION_SHOW + 1.4,
    interactiveStage: 'auto',
    stageEnteredAt: 0,
    captions: LETTER_CONFIG.storyCaptions,
  });
  assert.equal(sWorldInvite.stage, 'world');
  assert.equal(sWorldInvite.showWorldInvitation, true);

  const sEnvelope = resolveTimelineSnapshot({
    elapsed: 18,
    interactiveStage: 'envelope',
    stageEnteredAt: 16.5,
    captions: LETTER_CONFIG.storyCaptions,
  });
  assert.equal(sEnvelope.stage, 'envelope');
  assert.ok(sEnvelope.convergenceFactor > 0.9);
  assert.ok(sEnvelope.recedeFactor > 0.6);

  const sLetter = resolveTimelineSnapshot({
    elapsed: 20,
    interactiveStage: 'letter',
    stageEnteredAt: 19,
    captions: LETTER_CONFIG.storyCaptions,
  });
  assert.equal(sLetter.stage, 'letter');
  assert.equal(sLetter.recedeFactor, 1);

  const sFarewell = resolveTimelineSnapshot({
    elapsed: 24,
    interactiveStage: 'farewell',
    stageEnteredAt: 22,
    captions: LETTER_CONFIG.storyCaptions,
  });
  assert.equal(sFarewell.stage, 'farewell');
  assert.ok(sFarewell.recedeFactor > 0.7 && sFarewell.recedeFactor < 0.9);
  assert.equal(sFarewell.activeCaption, null);
});

test('Query override parser and invitation/letter copy match exact spec', () => {
  assert.equal(parseInitialQueryOverrides('').initialInteractiveStage, 'auto');
  assert.equal(parseInitialQueryOverrides('').initialElapsed, 0);
  assert.equal(parseInitialQueryOverrides('?stage=envelope').initialInteractiveStage, 'envelope');
  assert.equal(parseInitialQueryOverrides('?stage=letter').initialInteractiveStage, 'letter');
  assert.equal(parseInitialQueryOverrides('?stage=farewell').initialInteractiveStage, 'farewell');
  assert.equal(parseInitialQueryOverrides('?stage=world').autoAdvance, false);

  assert.equal(LETTER_CONFIG.worldInvitation, 'Mở lá thư nhỏ');
  assert.equal(LETTER_CONFIG.replayAgainLabel, '↻ Quay lại lần nữa');
  assert.equal(LETTER_CONFIG.portraitLabel, 'trangg');
  assert.equal(LETTER_CONFIG.greeting, 'Chào Tranggg');
  assert.equal(LETTER_CONFIG.storyCaptions.length, 0);
  assert.equal(
    LETTER_CONFIG.highlightLine,
    'Cậu cũng là một món quà rất xinh đẹp mà thế giới này may mắn có được.',
  );
  assert.equal(LETTER_CONFIG.closing, 'Merry Christmas, someone special. ♡');
});
