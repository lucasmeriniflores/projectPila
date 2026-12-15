import { PilaMood } from './pilaBehavior';

export type StoryChapter =
  | 'hero'
  | 'quick-entry'
  | 'raiox'
  | 'agenda'
  | 'habitos'
  | 'cofrinhos'
  | 'baixar';

export type BubbleAnchor = 'left' | 'right' | 'top' | 'bottom';

export interface CompanionMotionState {
  visible: boolean;
  progress: number;
  side: 'left' | 'right';
  bubbleAnchor: BubbleAnchor;
  viewportXPercent: number;
  viewportYPercent: number;
  scale: number;
  tiltDeg: number;
  bobY: number;
  lookTarget: { x: number; y: number };
}

export const CHAPTER_SPEECH: Record<StoryChapter, string> = {
  hero: 'Bora organizar o mês sem planilhas chatas.',
  'quick-entry': 'Escreve como você fala que eu já separo tudo!',
  raiox: 'Subiu fatura de junho? Já mando pro mês e cartão certos.',
  agenda: 'Contas a vencer e compromissos na mesma agenda.',
  habitos: 'Um check por dia e sua ofensiva dispara comigo.',
  cofrinhos: 'Guardou no cofrinho? Eu comemoro junto com você!',
  baixar: 'Instala no celular pra usar 100% offline quando quiser.',
};

interface Waypoint {
  chapter: StoryChapter;
  progress: number;
  xPercent: number;
  yPercent: number;
  scale: number;
  baseTilt: number;
  bubbleAnchor: BubbleAnchor;
  lookTarget: { x: number; y: number };
}

/**
 * Distinct per-chapter choreography so Pila doesn't merely bounce left-right,
 * instead travelling across corners, mid-lanes, and shoulders with varied
 * scale, tilt, gaze direction, and speech-bubble anchor sides.
 */
const CHAPTER_WAYPOINTS: Waypoint[] = [
  {
    chapter: 'hero',
    progress: 0.0,
    xPercent: 50,
    yPercent: 22,
    scale: 0.9,
    baseTilt: 0,
    bubbleAnchor: 'bottom',
    lookTarget: { x: 0, y: 0 },
  },
  {
    chapter: 'quick-entry',
    progress: 0.16,
    xPercent: 86,
    yPercent: 24,
    scale: 1.04,
    baseTilt: -6,
    bubbleAnchor: 'left',
    lookTarget: { x: -2.2, y: 0.8 },
  },
  {
    chapter: 'raiox',
    progress: 0.34,
    xPercent: 12,
    yPercent: 64,
    scale: 1.08,
    baseTilt: 5,
    bubbleAnchor: 'top',
    lookTarget: { x: 2.3, y: -0.6 },
  },
  {
    chapter: 'agenda',
    progress: 0.51,
    xPercent: 88,
    yPercent: 56,
    scale: 1.0,
    baseTilt: -4,
    bubbleAnchor: 'top',
    lookTarget: { x: -2.1, y: -0.4 },
  },
  {
    chapter: 'habitos',
    progress: 0.68,
    xPercent: 13,
    yPercent: 26,
    scale: 1.12,
    baseTilt: 7,
    bubbleAnchor: 'bottom',
    lookTarget: { x: 2.2, y: 0.9 },
  },
  {
    chapter: 'cofrinhos',
    progress: 0.84,
    xPercent: 87,
    yPercent: 68,
    scale: 1.06,
    baseTilt: -5,
    bubbleAnchor: 'left',
    lookTarget: { x: -2.0, y: -0.5 },
  },
  {
    chapter: 'baixar',
    progress: 1.0,
    xPercent: 82,
    yPercent: 28,
    scale: 1.15,
    baseTilt: 3,
    bubbleAnchor: 'bottom',
    lookTarget: { x: -1.6, y: 1.1 },
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export function getMoodForChapter(
  chapter: StoryChapter,
  privacyHidden: boolean
): PilaMood {
  if (privacyHidden) return 'privacy';
  if (chapter === 'raiox' || chapter === 'agenda') return 'thinking';
  if (
    chapter === 'quick-entry' ||
    chapter === 'habitos' ||
    chapter === 'cofrinhos' ||
    chapter === 'baixar'
  ) {
    return 'happy';
  }
  return 'normal';
}

/**
 * Picks whichever chapter element is closest to the viewport center so Pila's
 * active chapter and speech bubble stay strictly locked to the visible stage,
 * including the bottom Download stage.
 */
export function resolveActiveChapterFromOffsets(
  chapters: Array<{ chapter: StoryChapter; centerOffset: number }>,
  viewportCenter: number
): StoryChapter {
  if (chapters.length === 0) return 'hero';
  let best = chapters[0].chapter;
  let bestDist = Infinity;
  for (const item of chapters) {
    const dist = Math.abs(item.centerOffset - viewportCenter);
    if (dist < bestDist) {
      bestDist = dist;
      best = item.chapter;
    }
  }
  return best;
}

/**
 * Computes varied scroll-driven roaming coordinates for the Pila mascot,
 * arcing diagonally between corners/shoulders with smooth bobbing and gaze.
 */
export function computeCompanionMotion(options: {
  scrollY: number;
  maxScroll: number;
  activeChapter?: StoryChapter;
  reducedMotion?: boolean;
}): CompanionMotionState {
  const safeMax = Math.max(1, options.maxScroll);
  const progress = Math.max(0, Math.min(1, options.scrollY / safeMax));
  const visible =
    options.activeChapter !== undefined
      ? options.activeChapter !== 'hero' || options.scrollY > 180
      : options.scrollY > 180;

  let prev = CHAPTER_WAYPOINTS[1];
  let next = CHAPTER_WAYPOINTS[CHAPTER_WAYPOINTS.length - 1];

  if (progress <= prev.progress) {
    next = prev;
  } else if (progress >= next.progress) {
    prev = next;
  } else {
    for (let i = 1; i < CHAPTER_WAYPOINTS.length - 1; i++) {
      const a = CHAPTER_WAYPOINTS[i];
      const b = CHAPTER_WAYPOINTS[i + 1];
      if (progress >= a.progress && progress <= b.progress) {
        prev = a;
        next = b;
        break;
      }
    }
  }

  const span = Math.max(0.0001, next.progress - prev.progress);
  const rawT = prev === next ? 0 : (progress - prev.progress) / span;
  const localT = easeInOutSine(rawT);

  // Subtle mid-transition vertical arc so crossing between sides curves organically
  const arcOffsetY = options.reducedMotion ? 0 : Math.sin(rawT * Math.PI) * -5.5;

  const viewportXPercent = Number(lerp(prev.xPercent, next.xPercent, localT).toFixed(2));
  const viewportYPercent = Number(
    Math.max(18, Math.min(74, lerp(prev.yPercent, next.yPercent, localT) + arcOffsetY)).toFixed(2)
  );
  const side: 'left' | 'right' = viewportXPercent < 50 ? 'left' : 'right';

  const scale = options.reducedMotion
    ? 1
    : Number(lerp(prev.scale, next.scale, localT).toFixed(3));

  const chapterAnchor =
    CHAPTER_WAYPOINTS.find((w) => w.chapter === options.activeChapter) ||
    (rawT < 0.5 ? prev : next);

  const swayTilt = options.reducedMotion ? 0 : Math.sin(options.scrollY * 0.014) * 5;
  const tiltDeg = options.reducedMotion
    ? 0
    : Number((lerp(prev.baseTilt, next.baseTilt, localT) + swayTilt).toFixed(2));
  const bobY = options.reducedMotion
    ? 0
    : Number((Math.cos(options.scrollY * 0.02) * 5).toFixed(2));

  const lookTarget = {
    x: Number(lerp(prev.lookTarget.x, next.lookTarget.x, localT).toFixed(2)),
    y: Number(lerp(prev.lookTarget.y, next.lookTarget.y, localT).toFixed(2)),
  };

  return {
    visible,
    progress,
    side,
    bubbleAnchor: chapterAnchor.bubbleAnchor,
    viewportXPercent,
    viewportYPercent,
    scale,
    tiltDeg,
    bobY,
    lookTarget,
  };
}
