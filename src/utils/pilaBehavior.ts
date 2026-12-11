import { ActiveTab } from '../components/BottomNav';
import { formatBRL } from './finance';

export type PilaMood =
  | 'normal'
  | 'happy'
  | 'curious'
  | 'searching'
  | 'empty'
  | 'thinking'
  | 'alert'
  | 'concerned'
  | 'privacy'
  | 'nap';

export type PilaActivity =
  | 'idle'
  | 'tilt-left'
  | 'tilt-right'
  | 'hop'
  | 'coin-flip'
  | 'roll-peek'
  | 'search-scan'
  | 'empty-wave'
  | 'think-bob'
  | 'concerned'
  | 'panic'
  | 'nap';

export type PilaBalanceEmotion = 'happy' | 'concerned' | 'neutral';

export interface PilaEmotionStateConfig {
  emotion: PilaBalanceEmotion;
  mood: PilaMood;
  animation: PilaActivity;
  label: string;
}

/**
 * Centralized state manager object mapping balance health to Pila's emotional & animation state.
 */
export const PILA_EMOTION_STATES: Record<PilaBalanceEmotion, PilaEmotionStateConfig> = {
  happy: {
    emotion: 'happy',
    mood: 'happy',
    animation: 'hop',
    label: 'Feliz (dentro do orçamento)',
  },
  concerned: {
    emotion: 'concerned',
    mood: 'concerned',
    animation: 'concerned',
    label: 'Preocupado (saldo livre negativo)',
  },
  neutral: {
    emotion: 'neutral',
    mood: 'normal',
    animation: 'idle',
    label: 'Neutro',
  },
};

export interface PilaContextInput {
  activeTab: ActiveTab;
  income: number;
  totalSpent: number;
  totalRemaining: number;
  totalSavedGoals: number;
  freeMoney: number;
  categoriesCount: number;
  hideValues: boolean;
  celebrateActive?: boolean;
}

export type PilaDespairLevel = 0 | 1 | 2 | 3 | 4;

export type PilaReactionPolarity = 'neutral' | 'despair' | 'joy';

export interface PilaInputReaction {
  level: PilaDespairLevel;
  intensity: number;
  label: string;
  polarity: PilaReactionPolarity;
}

export interface PilaInputReactionContext {
  kind?: 'expense' | 'refund' | 'income' | 'budget';
  isGoalCategory?: boolean;
  categoryRemaining?: number;
  monthlyIncome?: number;
}

const MAX_EYE_OFFSET_X = 4.2;
const MAX_EYE_OFFSET_Y = 2.8;

/**
 * Clamps Pila's eye translation so both oval eyes always remain cleanly inside the inner coin ring.
 */
export function clampPilaEyeOffset(dx: number, dy: number): { x: number; y: number } {
  const safeX = Number.isFinite(dx) ? dx : 0;
  const safeY = Number.isFinite(dy) ? dy : 0;
  return {
    x: Math.max(-MAX_EYE_OFFSET_X, Math.min(MAX_EYE_OFFSET_X, Math.round(safeX * 100) / 100)),
    y: Math.max(-MAX_EYE_OFFSET_Y, Math.min(MAX_EYE_OFFSET_Y, Math.round(safeY * 100) / 100)),
  };
}

/**
 * Resolves Pila's emotional state (happy, concerned, neutral) from freeMoney and balance status.
 */
export function getPilaBalanceEmotionState(
  ctx: Pick<PilaContextInput, 'income' | 'freeMoney' | 'totalSpent' | 'totalRemaining'>
): PilaEmotionStateConfig {
  if (ctx.freeMoney < 0 || ctx.totalRemaining < 0) {
    return PILA_EMOTION_STATES.concerned;
  }

  if (ctx.income > 0 && ctx.totalSpent <= ctx.income && ctx.freeMoney >= 0) {
    return PILA_EMOTION_STATES.happy;
  }

  return PILA_EMOTION_STATES.neutral;
}

/**
 * Resolves Pila's current expression mood from live financial and UI state.
 */
export function getPilaMoodFromContext(ctx: PilaContextInput): PilaMood {
  if (ctx.hideValues) return 'privacy';
  if (ctx.celebrateActive) return 'happy';

  if (ctx.activeTab === 'home') {
    if (ctx.freeMoney < 0) return PILA_EMOTION_STATES.concerned.mood;
    if (ctx.totalRemaining < 0) return 'alert';
    if (ctx.totalSavedGoals > 0 || getPilaBalanceEmotionState(ctx).emotion === 'happy') {
      return PILA_EMOTION_STATES.happy.mood;
    }
    return 'curious';
  }

  if (ctx.activeTab === 'budget') {
    if (ctx.freeMoney < 0) return PILA_EMOTION_STATES.concerned.mood;
    if (ctx.totalRemaining < 0) return 'alert';
    if (ctx.categoriesCount === 0) return 'curious';

    const emotionState = getPilaBalanceEmotionState(ctx);
    if (emotionState.emotion === 'happy' || ctx.totalSavedGoals > 0) {
      return PILA_EMOTION_STATES.happy.mood;
    }
    return emotionState.mood;
  }

  if (ctx.activeTab === 'calendar') {
    if (ctx.freeMoney < 0 || ctx.totalRemaining < 0) {
      return PILA_EMOTION_STATES.concerned.mood;
    }
    if (ctx.totalSavedGoals > 0 || getPilaBalanceEmotionState(ctx).emotion === 'happy') {
      return PILA_EMOTION_STATES.happy.mood;
    }
  }

  return 'normal';
}

/**
 * Computes Pila's live reaction as the user enters a monetary value.
 * - Income, refunds, and goal deposits (Cofrinho) trigger an escalating joyful celebration.
 * - Expenses trigger a calibrated, realistic concern/despair scale based on BRL magnitude and budget strain.
 */
export function computePilaInputDespair(
  rawAmount: number,
  ctx: PilaInputReactionContext = {}
): PilaInputReaction {
  const amount = Number.isFinite(rawAmount) ? Math.max(0, rawAmount) : 0;
  if (amount <= 0) {
    return { level: 0, intensity: 0, label: 'Tranquilo', polarity: 'neutral' };
  }

  const kind = ctx.kind ?? 'expense';
  const isPositiveInflow =
    kind === 'income' ||
    (kind === 'refund' && !ctx.isGoalCategory) ||
    (Boolean(ctx.isGoalCategory) && kind !== 'refund');

  if (isPositiveInflow) {
    let joyIntensity = 0.16;
    if (amount < 200) {
      joyIntensity = 0.14 + (amount / 200) * 0.16; // 0.14..0.30
    } else if (amount < 1000) {
      joyIntensity = 0.34 + ((amount - 200) / 800) * 0.22; // 0.34..0.56
    } else if (amount < 3000) {
      joyIntensity = 0.6 + ((amount - 1000) / 2000) * 0.22; // 0.60..0.82
    } else {
      const extra = Math.min(1, Math.log10(amount / 3000 + 1) / 1.5);
      joyIntensity = 0.84 + extra * 0.16; // 0.84..1.00
    }

    const clampedJoy = Math.max(0, Math.min(1, Math.round(joyIntensity * 1000) / 1000));
    let level: PilaDespairLevel = 1;
    let label = kind === 'income' ? 'Entrou!' : 'Boa!';

    if (clampedJoy >= 0.84) {
      level = 4;
      label = kind === 'income' ? 'Bolso cheio!!' : 'Mandou bem!!';
    } else if (clampedJoy >= 0.58) {
      level = 3;
      label = 'Aí sim!!';
    } else if (clampedJoy >= 0.34) {
      level = 2;
      label = 'Que beleza!';
    }

    return {
      level,
      intensity: clampedJoy,
      label,
      polarity: 'joy',
    };
  }

  // Calibrated BRL expense/outflow intensity
  let intensity = 0.12;
  if (amount < 150) {
    intensity = 0.1 + (amount / 150) * 0.16; // 0.10..0.26 -> level 1
  } else if (amount < 600) {
    intensity = 0.28 + ((amount - 150) / 450) * 0.2; // 0.28..0.48 -> level 2
  } else if (amount < 2000) {
    intensity = 0.5 + ((amount - 600) / 1400) * 0.24; // 0.50..0.74 -> level 3
  } else if (amount < 5000) {
    intensity = 0.76 + ((amount - 2000) / 3000) * 0.14; // 0.76..0.90 -> level 4
  } else {
    const extra = Math.min(1, Math.log10(amount / 5000 + 1) / 1.5);
    intensity = 0.9 + extra * 0.1; // 0.90..1.00 -> level 4
  }

  // Amplify concern only on real spending outflows (not when planning a budget limit)
  const isOutflow = kind === 'expense' && !ctx.isGoalCategory;
  if (isOutflow) {
    if (typeof ctx.categoryRemaining === 'number' && ctx.categoryRemaining > 0) {
      const catRatio = amount / ctx.categoryRemaining;
      if (catRatio > 1.5) {
        intensity = Math.max(intensity, Math.min(1, 0.78 + (catRatio - 1.5) * 0.14));
      } else if (catRatio > 1) {
        intensity = Math.max(intensity, 0.56);
      } else if (catRatio > 0.8) {
        intensity = Math.max(intensity, 0.34);
      }
    }

    if (typeof ctx.monthlyIncome === 'number' && ctx.monthlyIncome > 0) {
      const incomeRatio = amount / ctx.monthlyIncome;
      if (incomeRatio >= 0.85) {
        intensity = Math.max(intensity, 0.92);
      } else if (incomeRatio >= 0.45) {
        intensity = Math.max(intensity, 0.58 + ((incomeRatio - 0.45) / 0.4) * 0.24);
      }
    }
  } else if (kind === 'budget') {
    // Planning a category budget cap stays gentle
    intensity = Math.min(intensity, 0.68);
  }

  const clampedIntensity = Math.max(0, Math.min(1, Math.round(intensity * 1000) / 1000));

  let level: PilaDespairLevel = 1;
  let label = 'De olho...';

  if (clampedIntensity >= 0.76) {
    level = 4;
    label = clampedIntensity >= 0.93 ? 'Pesou demais!' : 'Desespero!';
  } else if (clampedIntensity >= 0.5) {
    level = 3;
    label = 'Eita! Pesou!';
  } else if (clampedIntensity >= 0.28) {
    level = 2;
    label = 'Valor salgado...';
  }

  return {
    level,
    intensity: clampedIntensity,
    label,
    polarity: 'despair',
  };
}

/**
 * Generates contextual, rule-based Portuguese micro-lines for Pila based on real app state.
 */
export function getPilaMessagesForContext(ctx: PilaContextInput): string[] {
  if (ctx.hideValues) {
    return [
      'Modo privacidade ligado! Fechei os olhos para não espiar seus valores.',
      'Tudo escondido por aqui. Toque no olhinho no menu quando quiser revelar.',
    ];
  }

  const messages: string[] = [];

  if (ctx.activeTab === 'home') {
    messages.push(
      'Aqui em Meu dia você confere sua agenda, marca os hábitos de hoje e lança qualquer gasto em segundos.'
    );
    if (ctx.freeMoney > 0) {
      messages.push(`Seu mês segue equilibrado, com ${formatBRL(ctx.freeMoney)} livres no orçamento.`);
    }
  } else if (ctx.activeTab === 'budget') {
    if (ctx.income <= 0 && ctx.categoriesCount === 0) {
      messages.push(
        'Oi, eu sou o Pila! Cadastre sua renda ou lance direto pela barra de texto rápido.'
      );
    } else if (ctx.freeMoney < 0) {
      messages.push(
        `Opa! Você separou ${formatBRL(Math.abs(ctx.freeMoney))} a mais do que entrou no mês.`
      );
    } else if (ctx.totalRemaining < 0) {
      messages.push(
        'Atenção no saldo atual: os gastos passaram da renda registrada neste mês.'
      );
    } else if (ctx.totalSavedGoals > 0) {
      messages.push(
        `Boa! Você já guardou ${formatBRL(ctx.totalSavedGoals)} nos seus cofrinhos este mês.`
      );
    }

    if (ctx.income > 0 && ctx.freeMoney > 0) {
      messages.push(
        `Você ainda tem ${formatBRL(ctx.freeMoney)} livres para distribuir em categorias ou guardar.`
      );
    }
  } else if (ctx.activeTab === 'calendar') {
    messages.push(
      'Na Agenda você acompanha seus compromissos e todas as movimentações do mês juntos.'
    );
  } else if (ctx.activeTab === 'routine') {
    messages.push(
      'Pequenos hábitos diários constroem sua sequência e fortalecem suas metas financeiras.'
    );
  } else if (ctx.activeTab === 'goals') {
    messages.push(
      'Seus cofrinhos e metas ficam lado a lado para você ver cada avanço no Pila!'
    );
  } else if (ctx.activeTab === 'profile') {
    messages.push('Seu banner do perfil evolui conforme você sobe de nível e desbloqueia conquistas!');
    messages.push('Acompanhe suas conquistas e veja seu banner evoluir a cada nível!');
  } else if (ctx.activeTab === 'settings') {
    messages.push('Aqui você controla temas, backup e seus lançamentos fixos mensais.');
  }

  messages.push('Dica: segure o botão + no Financeiro para lançar uma Entrada ou Limite rápido.');
  messages.push('Tô sempre de olho no seu mês! Toque em mim sempre que quiser dar uma volta.');

  return messages;
}

/**
 * Cycles cleanly to the next Pila message index without repeating.
 */
export function pickNextPilaMessageIndex(currentIndex: number, total: number): number {
  if (total <= 1) return 0;
  return (Math.max(0, currentIndex) + 1) % total;
}

export const PILA_PRIVACY_MESSAGES: readonly string[] = [
  'Xiu! Fechei o olho e tranquei seus valores no cofre.',
  'Modo ninja ativado: não tô vendo nenhum centavo seu!',
  'Olhos bem fechados! Seus pilas estão no sigilo total.',
];

/**
 * Picks the next funny privacy bubble message in sequence without repeating consecutively.
 */
export function pickPrivacyBubbleMessage(lastIndex: number): {
  index: number;
  message: string;
} {
  const nextIdx =
    lastIndex < 0
      ? 0
      : (lastIndex + 1) % PILA_PRIVACY_MESSAGES.length;
  return {
    index: nextIdx,
    message: PILA_PRIVACY_MESSAGES[nextIdx],
  };
}

