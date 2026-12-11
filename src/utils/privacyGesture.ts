export const PRIVACY_HOLD_DELAY_MS = 320;
export const HOLD_MOVE_CANCEL_THRESHOLD_PX = 14;

export interface Point2D {
  x: number;
  y: number;
}

export interface RectBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface OrbHitTarget {
  id: string;
  rect: RectBox;
}

/**
 * Checks whether a pointer coordinate sits within a floating orb target,
 * including a forgiving touch/mouse tolerance halo around the orb.
 */
export function isPointerOverOrb(
  pointer: Point2D,
  orbRect: RectBox,
  tolerancePx: number = 22
): boolean {
  return (
    pointer.x >= orbRect.left - tolerancePx &&
    pointer.x <= orbRect.right + tolerancePx &&
    pointer.y >= orbRect.top - tolerancePx &&
    pointer.y <= orbRect.bottom + tolerancePx
  );
}

/**
 * Given multiple floating orb targets (e.g. a radial fan-out menu on the '+' FAB),
 * returns the ID of the orb whose center is closest to the pointer within its
 * tolerance halo, or null if the pointer is outside all targets.
 */
export function findClosestHoveredOrbId(
  pointer: Point2D,
  targets: OrbHitTarget[],
  tolerancePx: number = 20
): string | null {
  let bestId: string | null = null;
  let bestDistSq = Infinity;

  for (const target of targets) {
    if (!isPointerOverOrb(pointer, target.rect, tolerancePx)) {
      continue;
    }
    const centerX = (target.rect.left + target.rect.right) / 2;
    const centerY = (target.rect.top + target.rect.bottom) / 2;
    const dx = pointer.x - centerX;
    const dy = pointer.y - centerY;
    const distSq = dx * dx + dy * dy;

    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestId = target.id;
    }
  }

  return bestId;
}

/**
 * Computes a gentle clamped vertical lift on a navbar icon as the user drags upward.
 */
export function computeWalletDragOffset(deltaY: number): number {
  if (!Number.isFinite(deltaY) || deltaY >= 0) return 0;
  return Math.max(-12, deltaY * 0.22);
}

/**
 * Computes a clamped 2D micro-offset so a held radial button subtly leans toward the drag vector.
 */
export function computeRadialDragOffset(
  deltaX: number,
  deltaY: number,
  maxRadius: number = 10
): Point2D {
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) {
    return { x: 0, y: 0 };
  }
  const scaledX = deltaX * 0.18;
  const scaledY = deltaY * 0.18;
  const dist = Math.hypot(scaledX, scaledY);

  if (dist === 0) return { x: 0, y: 0 };
  if (dist <= maxRadius) {
    return { x: scaledX, y: scaledY };
  }
  const factor = maxRadius / dist;
  return {
    x: scaledX * factor,
    y: scaledY * factor,
  };
}

/**
 * Returns true if pointer drifted far enough before hold delay to cancel long-press.
 */
export function shouldCancelPendingHold(start: Point2D, current: Point2D): boolean {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  return Math.hypot(dx, dy) > HOLD_MOVE_CANCEL_THRESHOLD_PX;
}

export const SETTINGS_THEME_DRAG_TRIGGER_PX = 24;

/**
 * Returns true when user drags downward from Settings icon far enough to switch theme.
 */
export function shouldTriggerSettingsThemeDrag(
  deltaX: number,
  deltaY: number,
  thresholdPx: number = SETTINGS_THEME_DRAG_TRIGGER_PX
): boolean {
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) return false;
  return deltaY >= thresholdPx && Math.abs(deltaX) <= Math.max(48, deltaY * 1.4);
}

/**
 * Subtle downward pull visual offset on Settings icon while dragging down.
 */
export function computeSettingsGearPullOffset(deltaY: number): number {
  if (!Number.isFinite(deltaY) || deltaY <= 0) return 0;
  return Math.min(10, deltaY * 0.2);
}

