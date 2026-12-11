import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyRubberBand,
  computeNavScrubDeformation,
  computeTabLensEffect,
} from './navDrag';

test('applyRubberBand passes through in-bounds values and dampens overscroll', () => {
  assert.equal(applyRubberBand(2, 0, 4), 2);
  const leftOver = applyRubberBand(-1.5, 0, 4, 0.22);
  assert.ok(leftOver < 0 && leftOver > -0.22);
  const rightOver = applyRubberBand(5.5, 0, 4, 0.22);
  assert.ok(rightOver > 4 && rightOver < 4.22);
});

test('computeNavScrubDeformation moves nearestIndex smoothly and stretches bubble with velocity', () => {
  const staticAtStart = computeNavScrubDeformation({
    startIndex: 0,
    deltaX: 0,
    slotWidth: 80,
    velocityPxPerMs: 0,
    tabCount: 5,
  });
  assert.equal(staticAtStart.nearestIndex, 0);
  assert.equal(staticAtStart.bubbleScaleX, 1);
  assert.ok(staticAtStart.bubbleScaleY > 1.15);

  const fastScrubToFinance = computeNavScrubDeformation({
    startIndex: 0,
    deltaX: 245,
    slotWidth: 80,
    velocityPxPerMs: 1.4,
    tabCount: 5,
  });
  assert.equal(fastScrubToFinance.nearestIndex, 3);
  assert.ok(fastScrubToFinance.bubbleScaleX > 1.25);
  assert.ok(fastScrubToFinance.bubbleSkewX < 0);
  assert.ok(fastScrubToFinance.lensPercentX > 65);
  assert.ok(fastScrubToFinance.barScaleX > 1);

  const edgePush = computeNavScrubDeformation({
    startIndex: 4,
    deltaX: 110,
    slotWidth: 80,
    velocityPxPerMs: 0.1,
    tabCount: 5,
  });
  assert.equal(edgePush.nearestIndex, 4);
  assert.ok(edgePush.barTranslateX > 0);
  assert.ok(edgePush.bubbleScaleX < 1);
});

test('computeTabLensEffect magnifies nearby tab under passing bubble and leaves far tabs flat', () => {
  const centered = computeTabLensEffect(2.0, 2, 1.3);
  assert.equal(centered.proximity, 1);
  assert.ok(centered.scale > 1.2);
  assert.ok(centered.scaleX > 1.05);
  assert.ok(centered.translateY < -2);

  const half = computeTabLensEffect(2.4, 2, 1.2);
  assert.ok(half.proximity > 0 && half.proximity < 1);
  assert.ok(half.scale > 1 && half.scale < centered.scale);

  const far = computeTabLensEffect(0.2, 3, 1.25);
  assert.equal(far.proximity, 0);
  assert.equal(far.scale, 1);
  assert.equal(far.scaleX, 1);
  assert.equal(far.translateY, 0);
});
