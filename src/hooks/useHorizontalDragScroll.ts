import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

interface DragState {
  startX: number;
  startScrollLeft: number;
  didDrag: boolean;
}

/**
 * Enables smooth press-and-drag horizontal scrolling with a mouse/pen (while preserving native
 * touch-pan-x momentum scrolling on touchscreens) and optionally maps vertical mouse wheel over
 * horizontal strips when content overflows horizontally.
 */
export function useHorizontalDragScroll<T extends HTMLElement = HTMLDivElement>() {
  const scrollRef = useRef<T | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const cleanupListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupListenersRef.current?.();
      cleanupListenersRef.current = null;
    };
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent<T>) => {
    // Allow native touch scrolling (`touch-pan-x`) to handle touch momentum without fighting it
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;

    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;

    cleanupListenersRef.current?.();
    suppressClickRef.current = false;

    dragStateRef.current = {
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      didDrag: false,
    };

    const handleMove = (moveEvent: PointerEvent) => {
      const state = dragStateRef.current;
      const node = scrollRef.current;
      if (!state || !node) return;

      const dx = moveEvent.clientX - state.startX;
      if (!state.didDrag && Math.abs(dx) > 5) {
        state.didDrag = true;
        suppressClickRef.current = true;
        setIsDragging(true);
      }

      if (state.didDrag) {
        node.scrollLeft = state.startScrollLeft - dx;
      }
    };

    const handleEnd = () => {
      const wasDrag = Boolean(dragStateRef.current?.didDrag);
      dragStateRef.current = null;
      setIsDragging(false);

      cleanupListenersRef.current?.();
      cleanupListenersRef.current = null;

      if (wasDrag) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);

    cleanupListenersRef.current = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
    };
  }, []);

  const onClickCapture = useCallback((e: React.MouseEvent<T>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  }, []);

  const onWheel = useCallback((e: React.WheelEvent<T>) => {
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
      el.scrollLeft += e.deltaY;
    }
  }, []);

  const onTouchStart = useCallback((e: React.TouchEvent<T>) => {
    // Prevent parent month-swipe detectors from capturing horizontal touch swipes inside strips
    e.stopPropagation();
  }, []);

  return {
    ref: scrollRef,
    isDragging,
    dragScrollProps: {
      ref: scrollRef,
      onPointerDown,
      onClickCapture,
      onWheel,
      onTouchStart,
    },
  };
}
