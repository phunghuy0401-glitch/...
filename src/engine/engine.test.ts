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
import {
  INTRO_MAGIC_MARKS,
  buildIntroMagicLayout,
  buildSnowflakePoints,
  resolveGiantHeartPhase,
  sampleHeartPoint,
} from './introMagicShow';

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
  assert.equal(parseInitialQueryOverrides('').autoAdvance, false);
  const sLateWorld = resolveTimelineSnapshot({
    elapsed: 30,
    interactiveStage: 'auto',
    stageEnteredAt: 0,
    captions: LETTER_CONFIG.storyCaptions,
  });
  assert.equal(sLateWorld.stage, 'world', 'Envelope must never auto-open before user unlocks the gift box and taps the button');
  assert.equal(parseInitialQueryOverrides('?stage=envelope').initialInteractiveStage, 'envelope');
  assert.equal(parseInitialQueryOverrides('?stage=letter').initialInteractiveStage, 'letter');
  assert.equal(parseInitialQueryOverrides('?stage=farewell').initialInteractiveStage, 'farewell');
  assert.equal(parseInitialQueryOverrides('?stage=world').autoAdvance, false);

  assert.equal(LETTER_CONFIG.worldInvitation, 'Mở lá thư nhỏ');
  assert.equal(LETTER_CONFIG.replayAgainLabel, '↻ Quay lại lần nữa');
  assert.equal(LETTER_CONFIG.portraitLabel, 'trangg');
  assert.equal(LETTER_CONFIG.portraitGiftPassword, '522011');
  assert.equal(LETTER_CONFIG.greeting, 'Chào Tranggg');
  assert.equal(LETTER_CONFIG.storyCaptions.length, 0);
  assert.equal(
    LETTER_CONFIG.highlightLine,
    'Cậu cũng là một món quà rất xinh đẹp mà thế giới này may mắn có được.',
  );
  assert.equal(LETTER_CONFIG.closing, 'Merry Christmas, someone special. ♡');
  assert.equal(LETTER_CONFIG.musicSrc, '/assets/aistudio/__u_3e42f55d.mp3');
  assert.equal(
    LETTER_CONFIG.studioMusicSrc,
    '/assets/aistudio/nh_c_c_y_th_ng_4d2a11f3.mp3',
  );
  assert.deepEqual(LETTER_CONFIG.studioMusicPlaylist, [
    '/assets/aistudio/nh_c_c_y_th_ng_4d2a11f3.mp3',
    '/assets/aistudio/snaptik.vn_7463442890061024533_7b6ca148.mp3',
  ]);
});

test('Opening magic show builds symmetrical snowflakes, balanced heart curve, and fits desktop/mobile viewports', () => {
  // Heart parametric left/right mirror symmetry
  for (const u of [0.35, 0.9, 1.55, 2.2]) {
    const pos = sampleHeartPoint(u, 10, 500, 400);
    const neg = sampleHeartPoint(-u, 10, 500, 400);
    assert.ok(Math.abs((pos.x - 500) + (neg.x - 500)) < 1e-6, `Heart x symmetry failed at u=${u}`);
    assert.ok(Math.abs(pos.y - neg.y) < 1e-6, `Heart y symmetry failed at u=${u}`);
  }

  // Snowflake 6-fold symmetry: distance distribution has exact multiples of 6 (plus center jewel)
  const sf = buildSnowflakePoints(100, 120, 40, '#fff8fd', 0, 'full');
  assert.ok(sf.length > 60 && (sf.length - 1) % 6 === 0, `Expected center + 6-fold arms, got ${sf.length}`);
  const maxR = Math.max(...sf.map((p) => Math.hypot(p.x - 100, p.y - 120)));
  assert.ok(maxR <= 40.5, `Snowflake exceeded radius: ${maxR}`);

  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const comp = computeRoomComposition(w, h);
    const layout = buildIntroMagicLayout(comp);

    assert.equal(layout.snowflakes.length, 3);
    assert.equal(layout.constellation.stars.length, 7);
    assert.equal(layout.constellation.edges.length, 6);
    assert.ok(layout.giftBox.points.length >= 60);
    assert.ok(layout.wreath.points.length >= 60);
    assert.ok(layout.smallHeart.points.length >= 36);
    assert.ok(layout.giantHeart.outline.length >= 120);
    assert.ok(layout.giantHeart.dissolveSeeds.length >= 70);

    // Giant Heart outline is a closed loop sitting fully inside viewport
    const first = layout.giantHeart.outline[0];
    const last = layout.giantHeart.outline[layout.giantHeart.outline.length - 1];
    assert.ok(Math.hypot(first.x - last.x, first.y - last.y) < 1e-4, 'Giant heart outline must close');
    for (const pt of layout.giantHeart.outline) {
      assert.ok(pt.x >= 0 && pt.x <= w, `Giant heart x out of bounds: ${pt.x} for width ${w}`);
      assert.ok(pt.y >= 0 && pt.y <= h, `Giant heart y out of bounds: ${pt.y} for height ${h}`);
    }
    for (const star of layout.constellation.stars) {
      assert.ok(star.x > 0 && star.x < w && star.y > 0 && star.y < h * 0.25);
    }
  }
});

test('Giant Light Heart phase machine advances smoothly and finishes cleanly before ?stage=world (15.8s)', () => {
  assert.ok(
    INTRO_MAGIC_MARKS.GIANT_HEART_END < 15.8,
    'Giant Light Heart must finish before ?stage=world static snapshot (15.8s)',
  );
  assert.equal(resolveGiantHeartPhase(10.0).phase, 'idle');
  assert.equal(resolveGiantHeartPhase(12.8).phase, 'approach');
  assert.equal(resolveGiantHeartPhase(13.6).phase, 'draw');
  assert.equal(resolveGiantHeartPhase(14.6).phase, 'flash');
  assert.equal(resolveGiantHeartPhase(15.2).phase, 'dissolve');
  assert.equal(resolveGiantHeartPhase(15.8).phase, 'done');
  assert.equal(resolveGiantHeartPhase(15.8).active, false);

  const midDraw = resolveGiantHeartPhase(13.7);
  assert.ok(midDraw.drawProgress > 0.2 && midDraw.drawProgress < 0.8);
  const midFlash = resolveGiantHeartPhase((INTRO_MAGIC_MARKS.GIANT_HEART_DRAW_END + INTRO_MAGIC_MARKS.GIANT_HEART_FLASH_END) * 0.5);
  assert.ok(midFlash.flashStrength > 0.9);
  const midDissolve = resolveGiantHeartPhase(15.3);
  assert.ok(midDissolve.dissolveProgress > 0.3 && midDissolve.dissolveProgress < 0.8);

  // Verify single-stroke rhythm: fast -> slow -> fast -> slow -> surge -> gentle close
  const fastLaunch = resolveGiantHeartPhase(13.21); // t ≈ 0.08
  const slowCurve = resolveGiantHeartPhase(13.43); // t ≈ 0.25
  const fastSweep = resolveGiantHeartPhase(13.64); // t ≈ 0.41
  const slowTip = resolveGiantHeartPhase(13.84); // t ≈ 0.56
  const surgeUp = resolveGiantHeartPhase(14.09); // t ≈ 0.75
  const gentleEnd = resolveGiantHeartPhase(14.39); // t ≈ 0.98

  assert.ok(fastLaunch.drawSpeed > slowCurve.drawSpeed + 0.35, 'Must slow after fast launch');
  assert.ok(fastSweep.drawSpeed > slowCurve.drawSpeed + 0.35, 'Must accelerate on straight sweep');
  assert.ok(fastSweep.drawSpeed > slowTip.drawSpeed + 0.4, 'Must slow at bottom tip');
  assert.ok(surgeUp.drawSpeed > slowTip.drawSpeed + 0.45, 'Must surge upward after tip');
  assert.ok(surgeUp.drawSpeed > gentleEnd.drawSpeed + 0.5, 'Must ease gently at closure');

  // Dynamic tail length tracks speed monotonically
  assert.ok(surgeUp.tailFraction > slowTip.tailFraction + 0.08, 'Fast surge must stretch tail longer');
  assert.ok(fastLaunch.tailFraction > slowCurve.tailFraction + 0.05, 'Slow curve must shorten tail');

  // Progress strictly advances without backing up
  const samples = [fastLaunch, slowCurve, fastSweep, slowTip, surgeUp, gentleEnd];
  for (let i = 1; i < samples.length; i++) {
    assert.ok(
      samples[i].drawProgress > samples[i - 1].drawProgress,
      `Progress must increase monotonically at beat ${i}`,
    );
  }
});
