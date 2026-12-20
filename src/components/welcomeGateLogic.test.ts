import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDodgeReaction,
  pickSafeDodgePosition,
  shouldShowWelcomeGate,
} from './welcomeGateLogic';

test('shouldShowWelcomeGate shows on normal entry and skips preview deep links', () => {
  assert.equal(shouldShowWelcomeGate(''), true);
  assert.equal(shouldShowWelcomeGate('?gate=1'), true);
  assert.equal(shouldShowWelcomeGate('?stage=world'), false);
  assert.equal(shouldShowWelcomeGate('?stage=letter'), false);
  assert.equal(shouldShowWelcomeGate('?t=13.45'), false);
});

test('getDodgeReaction progresses smoothly through cute messages and caps primary scale', () => {
  const initial = getDodgeReaction(0);
  assert.equal(initial.noLabel, 'Không vào');
  assert.equal(initial.whisper, '');
  assert.equal(initial.yesScale, 1);

  const first = getDodgeReaction(1);
  assert.notEqual(first.noLabel, 'Không vào');
  assert.ok(first.whisper.length > 0);
  assert.ok(first.yesScale > 1);

  const many = getDodgeReaction(20);
  assert.ok(many.yesScale <= 1.16, `Expected scale <= 1.16, got ${many.yesScale}`);
  assert.ok(many.noLabel.length > 0 && many.whisper.length > 0);
});

test('pickSafeDodgePosition keeps button strictly inside mobile and desktop arena bounds and moves away', () => {
  const configs = [
    { arena: { width: 290, height: 110 }, button: { width: 120, height: 42 } },
    { arena: { width: 370, height: 120 }, button: { width: 132, height: 44 } },
  ];

  let seed = 0.17;
  const rng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  for (const cfg of configs) {
    let pos = { x: 20, y: 12 };
    for (let i = 0; i < 12; i += 1) {
      const next = pickSafeDodgePosition({
        arena: cfg.arena,
        button: cfg.button,
        current: pos,
        avoidTopZonePx: 8,
        rng,
      });
      assert.ok(next.x >= 6 && next.x <= cfg.arena.width - cfg.button.width - 6, `x out of bounds: ${next.x}`);
      assert.ok(next.y >= 8 && next.y <= cfg.arena.height - cfg.button.height - 6, `y out of bounds: ${next.y}`);
      assert.ok(Math.hypot(next.x - pos.x, next.y - pos.y) > 40, 'Button should noticeably jump away');
      pos = next;
    }
  }
});
