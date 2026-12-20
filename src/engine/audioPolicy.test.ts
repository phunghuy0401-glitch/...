import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyPlayError,
  computeCrossfadeMode,
  nextPlaylistIndex,
  resolveAudioAssetUrl,
  shouldMarkSystemPause,
  shouldResumeOnForeground,
  shouldRetryAfterMediaEvent,
} from './audioPolicy';

test('resolveAudioAssetUrl preserves root-relative paths and supports custom Vite BASE_URL', () => {
  assert.equal(resolveAudioAssetUrl('/assets/aistudio/__u_3e42f55d.mp3', '/'), '/assets/aistudio/__u_3e42f55d.mp3');
  assert.equal(resolveAudioAssetUrl('assets/aistudio/__u_3e42f55d.mp3', '/'), '/assets/aistudio/__u_3e42f55d.mp3');
  assert.equal(resolveAudioAssetUrl('/assets/aistudio/__u_3e42f55d.mp3', '/pink-dream/'), '/pink-dream/assets/aistudio/__u_3e42f55d.mp3');
  assert.equal(resolveAudioAssetUrl('https://cdn.example.com/song.mp3', '/pink-dream/'), 'https://cdn.example.com/song.mp3');
});

test('classifyPlayError categorizes browser play() rejections accurately', () => {
  assert.equal(classifyPlayError({ name: 'NotAllowedError' }), 'blocked');
  assert.equal(classifyPlayError({ name: 'AbortError' }), 'aborted');
  assert.equal(classifyPlayError({ name: 'NotSupportedError' }), 'not_supported');
  assert.equal(classifyPlayError(new Error('network glitch')), 'unknown');
  assert.equal(classifyPlayError(null), 'unknown');
});

test('shouldRetryAfterMediaEvent never spams play() when blocked or paused by system', () => {
  assert.equal(shouldRetryAfterMediaEvent('loading', 3, false), true);
  assert.equal(shouldRetryAfterMediaEvent('idle', 2, false), true);
  assert.equal(shouldRetryAfterMediaEvent('loading', 1, false), false);
  assert.equal(shouldRetryAfterMediaEvent('blocked', 4, false), false);
  assert.equal(shouldRetryAfterMediaEvent('paused_by_system', 4, false), false);
  assert.equal(shouldRetryAfterMediaEvent('error', 4, false), false);
  assert.equal(shouldRetryAfterMediaEvent('playing', 4, true), false);
});

test('system pause protection distinguishes user pause from backgrounding and track switches', () => {
  assert.equal(
    shouldMarkSystemPause({
      disposed: false,
      hidden: false,
      internalPause: false,
      isActiveTrack: true,
      hasStartedPlaying: true,
    }),
    true,
  );
  assert.equal(
    shouldMarkSystemPause({
      disposed: false,
      hidden: true,
      internalPause: false,
      isActiveTrack: true,
      hasStartedPlaying: true,
    }),
    false,
  );
  assert.equal(
    shouldMarkSystemPause({
      disposed: false,
      hidden: false,
      internalPause: true,
      isActiveTrack: true,
      hasStartedPlaying: true,
    }),
    false,
  );
  assert.equal(
    shouldMarkSystemPause({
      disposed: false,
      hidden: false,
      internalPause: false,
      isActiveTrack: false,
      hasStartedPlaying: true,
    }),
    false,
  );
});

test('foreground resume respects system pause, autoplay block, and media errors', () => {
  assert.equal(
    shouldResumeOnForeground({
      disposed: false,
      hidden: false,
      pausedWhileHidden: true,
      state: 'playing',
      elPaused: true,
    }),
    true,
  );
  assert.equal(
    shouldResumeOnForeground({
      disposed: false,
      hidden: false,
      pausedWhileHidden: true,
      state: 'paused_by_system',
      elPaused: true,
    }),
    false,
  );
  assert.equal(
    shouldResumeOnForeground({
      disposed: false,
      hidden: false,
      pausedWhileHidden: true,
      state: 'blocked',
      elPaused: true,
    }),
    false,
  );
  assert.equal(
    shouldResumeOnForeground({
      disposed: false,
      hidden: false,
      pausedWhileHidden: false,
      state: 'playing',
      elPaused: true,
    }),
    false,
  );
});

test('computeCrossfadeMode disables overlapping volume fade on iOS read-only volume browsers', () => {
  assert.equal(computeCrossfadeMode(true), 'fade');
  assert.equal(computeCrossfadeMode(false), 'instant');
});

test('nextPlaylistIndex wraps seamlessly through Tree Studio playlist', () => {
  assert.equal(nextPlaylistIndex(0, 2), 1);
  assert.equal(nextPlaylistIndex(1, 2), 0);
  assert.equal(nextPlaylistIndex(0, 1), 0);
  assert.equal(nextPlaylistIndex(0, 0), 0);
});
