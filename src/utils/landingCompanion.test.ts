import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCompanionMotion,
  getMoodForChapter,
  resolveActiveChapterFromOffsets,
} from './landingCompanion';

test('computeCompanionMotion hides mascot at top hero and shows once scrolled into story sections', () => {
  const atTop = computeCompanionMotion({ scrollY: 40, maxScroll: 2400, activeChapter: 'hero' });
  assert.equal(atTop.visible, false);

  const scrolled = computeCompanionMotion({ scrollY: 450, maxScroll: 2400, activeChapter: 'quick-entry' });
  assert.equal(scrolled.visible, true);
  assert.ok(scrolled.viewportYPercent >= 18 && scrolled.viewportYPercent <= 74);
});

test('computeCompanionMotion varies corner/vertical positions, scale, and bubble anchors across chapters', () => {
  const quick = computeCompanionMotion({ scrollY: 480, maxScroll: 3000, activeChapter: 'quick-entry' });
  const raiox = computeCompanionMotion({ scrollY: 1020, maxScroll: 3000, activeChapter: 'raiox' });
  const habitos = computeCompanionMotion({ scrollY: 2040, maxScroll: 3000, activeChapter: 'habitos' });
  const baixar = computeCompanionMotion({ scrollY: 3000, maxScroll: 3000, activeChapter: 'baixar' });

  assert.equal(quick.side, 'right');
  assert.equal(quick.bubbleAnchor, 'left');
  assert.equal(raiox.side, 'left');
  assert.equal(raiox.bubbleAnchor, 'top');
  assert.ok(raiox.viewportYPercent > quick.viewportYPercent);
  assert.equal(habitos.bubbleAnchor, 'bottom');
  assert.equal(baixar.side, 'right');
  assert.ok(baixar.scale > quick.scale);
});

test('computeCompanionMotion zeroes tilt, arc, and bob when reducedMotion is enabled', () => {
  const res = computeCompanionMotion({
    scrollY: 987,
    maxScroll: 3000,
    reducedMotion: true,
  });
  assert.equal(res.tiltDeg, 0);
  assert.equal(res.bobY, 0);
  assert.equal(res.scale, 1);
});

test('resolveActiveChapterFromOffsets selects baixar at bottom instead of getting stuck on cofrinhos', () => {
  const picked = resolveActiveChapterFromOffsets(
    [
      { chapter: 'cofrinhos', centerOffset: 2400 },
      { chapter: 'baixar', centerOffset: 3100 },
    ],
    3080
  );
  assert.equal(picked, 'baixar');
});

test('getMoodForChapter prioritizes privacy mood over chapter moods', () => {
  assert.equal(getMoodForChapter('habitos', false), 'happy');
  assert.equal(getMoodForChapter('agenda', false), 'thinking');
  assert.equal(getMoodForChapter('baixar', false), 'happy');
  assert.equal(getMoodForChapter('habitos', true), 'privacy');
});
