import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeTourSpotlightAndCard } from './tourLayout';

describe('tourLayout', () => {
  it('places speech card below targets near the top of the screen', () => {
    const layout = computeTourSpotlightAndCard(
      { top: 16, left: 150, width: 90, height: 36 },
      { width: 390, height: 844 }
    );

    assert.equal(layout.card.placement, 'below');
    assert.ok(typeof layout.card.top === 'number');
    assert.ok(layout.card.top! >= layout.spotlight.top + layout.spotlight.height);
    assert.ok(layout.card.left >= 12);
    assert.ok(layout.card.left + layout.card.width <= 378);
    assert.ok(layout.card.pointerX >= 28 && layout.card.pointerX <= layout.card.width - 28);
  });

  it('places speech card above bottom navigation targets so it never clips off-screen', () => {
    const layout = computeTourSpotlightAndCard(
      { top: 774, left: 16, width: 358, height: 58 },
      { width: 390, height: 844 }
    );

    assert.equal(layout.card.placement, 'above');
    assert.ok(typeof layout.card.bottom === 'number');
    assert.ok(layout.card.bottom! >= 844 - layout.spotlight.top + 10);
  });

  it('clamps card inside wide desktop viewports centered on the target', () => {
    const layout = computeTourSpotlightAndCard(
      { top: 140, left: 536, width: 368, height: 112 },
      { width: 1440, height: 900 }
    );

    assert.equal(layout.card.placement, 'below');
    assert.equal(layout.card.width, 372);
    assert.ok(layout.card.left > 450 && layout.card.left < 600);
    assert.ok(Math.abs(layout.card.pointerX - layout.card.width / 2) <= 4);
  });
});
