export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export type TourPlacement = 'below' | 'above';

export interface TourLayoutResult {
  spotlight: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
  card: {
    width: number;
    left: number;
    placement: TourPlacement;
    top?: number;
    bottom?: number;
    pointerX: number; // horizontal position inside card (px from card left)
  };
}

/**
 * Pure positioning solver for the interactive guided Pila tour.
 * Keeps the highlighted element fully clear and anchors Pila's speech card
 * safely inside the viewport with a directional tail toward the target.
 */
export function computeTourSpotlightAndCard(
  targetRect: RectBox,
  viewport: ViewportSize,
  options: {
    padding?: number;
    estimatedCardHeight?: number;
    preferredPlacement?: TourPlacement;
  } = {}
): TourLayoutResult {
  const pad = options.padding ?? 6;
  const estHeight = options.estimatedCardHeight ?? 210;
  const vw = Math.max(320, viewport.width);
  const vh = Math.max(480, viewport.height);

  // Clamp spotlight cleanly inside viewport bounds
  const rawLeft = targetRect.left - pad;
  const rawTop = targetRect.top - pad;
  const rawRight = targetRect.left + targetRect.width + pad;
  const rawBottom = targetRect.top + targetRect.height + pad;

  const left = Math.max(8, Math.min(vw - 32, rawLeft));
  const top = Math.max(8, Math.min(vh - 32, rawTop));
  const right = Math.min(vw - 8, Math.max(left + 24, rawRight));
  const bottom = Math.min(vh - 8, Math.max(top + 24, rawBottom));

  const spotlight = {
    top: Math.round(top),
    left: Math.round(left),
    width: Math.round(right - left),
    height: Math.round(bottom - top),
  };

  const cardWidth = Math.min(372, vw - 24);
  const targetCenterX = spotlight.left + spotlight.width / 2;
  const cardLeft = Math.round(
    Math.max(12, Math.min(vw - cardWidth - 12, targetCenterX - cardWidth / 2))
  );
  const pointerX = Math.round(
    Math.max(28, Math.min(cardWidth - 28, targetCenterX - cardLeft))
  );

  const gap = 14;
  const spaceBelow = vh - (spotlight.top + spotlight.height) - gap - 12;
  const spaceAbove = spotlight.top - gap - 12;

  let placement: TourPlacement;
  if (options.preferredPlacement === 'above' && spaceAbove >= estHeight) {
    placement = 'above';
  } else if (options.preferredPlacement === 'below' && spaceBelow >= estHeight) {
    placement = 'below';
  } else if (spaceBelow >= estHeight) {
    placement = 'below';
  } else if (spaceAbove >= estHeight) {
    placement = 'above';
  } else {
    placement = spaceBelow >= spaceAbove ? 'below' : 'above';
  }

  if (placement === 'above') {
    const bottomOffset = Math.max(12, Math.round(vh - spotlight.top + gap));
    return {
      spotlight,
      card: {
        width: cardWidth,
        left: cardLeft,
        placement: 'above',
        bottom: Math.min(vh - 200, bottomOffset),
        pointerX,
      },
    };
  }

  const topOffset = Math.min(
    vh - Math.min(estHeight, vh - 24) - 12,
    Math.max(12, Math.round(spotlight.top + spotlight.height + gap))
  );

  return {
    spotlight,
    card: {
      width: cardWidth,
      left: cardLeft,
      placement: 'below',
      top: topOffset,
      pointerX,
    },
  };
}
