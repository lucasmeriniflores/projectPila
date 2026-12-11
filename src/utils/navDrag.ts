export interface NavBubbleDeformation {
  /** Clamped fractional slot index (allows gentle rubber-band overscroll past 0..maxIndex) */
  clampedIndex: number;
  /** Nearest valid discrete slot index [0..tabCount-1] */
  nearestIndex: number;
  /** Bubble horizontal stretch factor (>= 1 while moving fast, < 1 on edge squish) */
  bubbleScaleX: number;
  /** Bubble vertical liquid lens lift/squish factor */
  bubbleScaleY: number;
  /** Dynamic fluid slant (deg) in direction of drag velocity */
  bubbleSkewX: number;
  /** Outer navbar elastic X shift (px) when bubble pushes against dock edges */
  barTranslateX: number;
  /** Outer navbar elastic scaleX */
  barScaleX: number;
  /** Outer navbar elastic scaleY */
  barScaleY: number;
  /** Specular lens center X percentage (0..100) across the dock */
  lensPercentX: number;
}

export interface TabLensDeformation {
  /** Normalized refraction influence (0..1) from passing liquid droplet */
  proximity: number;
  /** Magnifying scale for icon + label inside the liquid lens */
  scale: number;
  /** Horizontal liquid warp matching droplet stretch/squish */
  scaleX: number;
  /** Subtle upward lift (px) toward the lens crown */
  translateY: number;
}

/**
 * Applies smooth rubber-band resistance past min..max bounds.
 */
export function applyRubberBand(value: number, min: number, max: number, maxOver = 0.25): number {
  if (value < min) {
    const over = min - value;
    return min - (maxOver * over) / (over + maxOver * 2.1);
  }
  if (value > max) {
    const over = value - max;
    return max + (maxOver * over) / (over + maxOver * 2.1);
  }
  return value;
}

/**
 * Computes Liquid Glass bubble + outer dock deformation parameters during a drag scrub.
 */
export function computeNavScrubDeformation(params: {
  startIndex: number;
  deltaX: number;
  slotWidth: number;
  velocityPxPerMs: number;
  tabCount: number;
}): NavBubbleDeformation {
  const { startIndex, deltaX, slotWidth, velocityPxPerMs, tabCount } = params;
  const maxIndex = Math.max(0, tabCount - 1);
  const safeSlotWidth = Math.max(24, slotWidth);

  const rawIndex = startIndex + deltaX / safeSlotWidth;
  const clampedIndex = applyRubberBand(rawIndex, 0, maxIndex, 0.24);
  const nearestIndex = Math.max(0, Math.min(maxIndex, Math.round(clampedIndex)));

  const clampedVelocity = Math.max(-2.4, Math.min(2.4, velocityPxPerMs));
  const speed = Math.abs(clampedVelocity);
  const overscroll =
    clampedIndex < 0 ? clampedIndex : clampedIndex > maxIndex ? clampedIndex - maxIndex : 0;
  const absOverscroll = Math.abs(overscroll);

  // Stronger iOS 26 / WhatsApp liquid droplet elongation on motion and jelly squish at ends
  const stretchFromVelocity = Math.min(0.44, speed * 0.23);
  const squishFromEdge = Math.min(0.24, absOverscroll * 0.85);
  const bubbleScaleX = Number((1 + stretchFromVelocity - squishFromEdge).toFixed(3));
  const bubbleScaleY = Number(
    (1.21 - stretchFromVelocity * 0.28 + absOverscroll * 0.28).toFixed(3)
  );
  const bubbleSkewX = Number(
    (clampedVelocity * -4.2 + overscroll * 14).toFixed(2)
  );

  // Noticeable outer dock elastic pull & jelly yield while scrubbing
  const barTranslateX = Number((overscroll * 22).toFixed(2));
  const barScaleX = Number(
    (1 + Math.min(0.044, absOverscroll * 0.14 + speed * 0.012)).toFixed(4)
  );
  const barScaleY = Number(
    (1.018 - Math.min(0.04, absOverscroll * 0.1 + speed * 0.006)).toFixed(4)
  );

  const rawPercent = ((clampedIndex + 0.5) / Math.max(1, tabCount)) * 100;
  const lensPercentX = Number(Math.max(6, Math.min(94, rawPercent)).toFixed(1));

  return {
    clampedIndex,
    nearestIndex,
    bubbleScaleX,
    bubbleScaleY,
    bubbleSkewX,
    barTranslateX,
    barScaleX,
    barScaleY,
    lensPercentX,
  };
}

/**
 * Computes per-tab liquid lens magnification & horizontal refraction warp as the bubble passes over it.
 */
export function computeTabLensEffect(
  bubbleIndex: number,
  tabIndex: number,
  bubbleScaleX: number
): TabLensDeformation {
  const radius = 1.15;
  const dist = Math.abs(bubbleIndex - tabIndex);
  if (dist >= radius) {
    return { proximity: 0, scale: 1, scaleX: 1, translateY: 0 };
  }

  const t = 1 - dist / radius;
  // Smoothstep falloff for liquid optical magnification under the passing droplet
  const proximity = Number((t * t * (3 - 2 * t)).toFixed(3));
  const scale = Number((1 + proximity * 0.25).toFixed(3));
  const rawWarp = Math.max(-0.14, Math.min(0.18, (bubbleScaleX - 1) * 0.44));
  const scaleX = Number((1 + proximity * rawWarp).toFixed(3));
  const translateY = Number((-proximity * 2.6).toFixed(2));

  return {
    proximity,
    scale,
    scaleX,
    translateY,
  };
}
