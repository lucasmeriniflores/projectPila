import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PILA_EMOTION_STATES,
  PILA_PRIVACY_MESSAGES,
  clampPilaEyeOffset,
  computePilaInputDespair,
  getPilaBalanceEmotionState,
  getPilaMoodFromContext,
  getPilaMessagesForContext,
  pickNextPilaMessageIndex,
  pickPrivacyBubbleMessage,
} from './pilaBehavior';

test('clampPilaEyeOffset keeps eye movement inside safe bounds', () => {
  assert.deepEqual(clampPilaEyeOffset(0, 0), { x: 0, y: 0 });
  assert.deepEqual(clampPilaEyeOffset(12, -9), { x: 4.2, y: -2.8 });
  assert.deepEqual(clampPilaEyeOffset(-10, 8), { x: -4.2, y: 2.8 });
  assert.deepEqual(clampPilaEyeOffset(Number.NaN, 1.5), { x: 0, y: 1.5 });
});

test('PILA_EMOTION_STATES and getPilaBalanceEmotionState map balance to happy, concerned, and neutral', () => {
  assert.equal(PILA_EMOTION_STATES.happy.mood, 'happy');
  assert.equal(PILA_EMOTION_STATES.concerned.mood, 'concerned');
  assert.equal(PILA_EMOTION_STATES.concerned.animation, 'concerned');
  assert.equal(PILA_EMOTION_STATES.neutral.mood, 'normal');

  assert.equal(
    getPilaBalanceEmotionState({
      income: 2000,
      freeMoney: -150,
      totalSpent: 500,
      totalRemaining: 1500,
    }).emotion,
    'concerned'
  );

  assert.equal(
    getPilaBalanceEmotionState({
      income: 3000,
      freeMoney: 800,
      totalSpent: 1200,
      totalRemaining: 1800,
    }).emotion,
    'happy'
  );

  assert.equal(
    getPilaBalanceEmotionState({
      income: 0,
      freeMoney: 0,
      totalSpent: 0,
      totalRemaining: 0,
    }).emotion,
    'neutral'
  );
});

test('getPilaMoodFromContext prioritizes privacy, celebration, negative freeMoney, under-budget happy, and empty states', () => {
  assert.equal(
    getPilaMoodFromContext({
      activeTab: 'budget',
      income: 2000,
      totalSpent: 3000,
      totalRemaining: -1000,
      totalSavedGoals: 0,
      freeMoney: -500,
      categoriesCount: 2,
      hideValues: true,
      celebrateActive: true,
    }),
    'privacy'
  );

  assert.equal(
    getPilaMoodFromContext({
      activeTab: 'budget',
      income: 2000,
      totalSpent: 200,
      totalRemaining: 1800,
      totalSavedGoals: 0,
      freeMoney: 1000,
      categoriesCount: 2,
      hideValues: false,
      celebrateActive: true,
    }),
    'happy'
  );

  assert.equal(
    getPilaMoodFromContext({
      activeTab: 'budget',
      income: 2000,
      totalSpent: 800,
      totalRemaining: 1200,
      totalSavedGoals: 0,
      freeMoney: -350,
      categoriesCount: 2,
      hideValues: false,
    }),
    'concerned'
  );

  assert.equal(
    getPilaMoodFromContext({
      activeTab: 'budget',
      income: 2000,
      totalSpent: 2500,
      totalRemaining: -500,
      totalSavedGoals: 0,
      freeMoney: 200,
      categoriesCount: 2,
      hideValues: false,
    }),
    'alert'
  );

  assert.equal(
    getPilaMoodFromContext({
      activeTab: 'budget',
      income: 0,
      totalSpent: 0,
      totalRemaining: 0,
      totalSavedGoals: 0,
      freeMoney: 0,
      categoriesCount: 0,
      hideValues: false,
    }),
    'curious'
  );

  assert.equal(
    getPilaMoodFromContext({
      activeTab: 'budget',
      income: 3000,
      totalSpent: 400,
      totalRemaining: 2600,
      totalSavedGoals: 0,
      freeMoney: 1500,
      categoriesCount: 3,
      hideValues: false,
    }),
    'happy'
  );
});

test('computePilaInputDespair calibrates expense despair realistically and reacts joyfully to income/refund/goal', () => {
  const zero = computePilaInputDespair(0);
  const tiny = computePilaInputDespair(50, { kind: 'expense' });
  const medium = computePilaInputDespair(250, { kind: 'expense' });
  const high = computePilaInputDespair(900, { kind: 'expense' });
  const huge = computePilaInputDespair(2800, { kind: 'expense' });
  const extreme = computePilaInputDespair(50000, { kind: 'expense' });

  assert.equal(zero.level, 0);
  assert.equal(zero.intensity, 0);
  assert.equal(zero.polarity, 'neutral');

  assert.equal(tiny.polarity, 'despair');
  assert.equal(tiny.level, 1);
  assert.equal(medium.level, 2);
  assert.equal(high.level, 3);
  assert.equal(huge.level, 4);
  assert.equal(extreme.level, 4);

  assert.ok(tiny.intensity < medium.intensity);
  assert.ok(medium.intensity < high.intensity);
  assert.ok(high.intensity < huge.intensity);
  assert.ok(huge.intensity <= extreme.intensity && extreme.intensity <= 1);

  const overBudget = computePilaInputDespair(120, {
    kind: 'expense',
    isGoalCategory: false,
    categoryRemaining: 70,
  });
  assert.equal(overBudget.polarity, 'despair');
  assert.ok(overBudget.level >= 3);

  // Income (e.g. R$ 1500) must produce joy, never despair
  const salaryIncome = computePilaInputDespair(1500, { kind: 'income' });
  assert.equal(salaryIncome.polarity, 'joy');
  assert.equal(salaryIncome.level, 3);
  assert.equal(salaryIncome.label, 'Aí sim!!');

  const bigIncome = computePilaInputDespair(4500, { kind: 'income' });
  assert.equal(bigIncome.polarity, 'joy');
  assert.equal(bigIncome.level, 4);

  // Goal deposit and refund also produce joy
  const goalDeposit = computePilaInputDespair(1500, { kind: 'expense', isGoalCategory: true });
  assert.equal(goalDeposit.polarity, 'joy');
  assert.equal(goalDeposit.level, 3);

  const refund = computePilaInputDespair(400, { kind: 'refund', isGoalCategory: false });
  assert.equal(refund.polarity, 'joy');
  assert.equal(refund.level, 2);
});

test('getPilaMessagesForContext never leaks numbers in privacy mode and cycles cleanly', () => {
  const hiddenMsgs = getPilaMessagesForContext({
    activeTab: 'budget',
    income: 5000,
    totalSpent: 1000,
    totalRemaining: 4000,
    totalSavedGoals: 800,
    freeMoney: 2000,
    categoriesCount: 3,
    hideValues: true,
  });
  assert.ok(hiddenMsgs.length >= 1);
  assert.equal(hiddenMsgs.some((m) => m.includes('5.000') || m.includes('800')), false);

  const goalMsgs = getPilaMessagesForContext({
    activeTab: 'budget',
    income: 3000,
    totalSpent: 100,
    totalRemaining: 2400,
    totalSavedGoals: 500,
    freeMoney: 1200,
    categoriesCount: 2,
    hideValues: false,
  });
  assert.ok(goalMsgs.some((m) => m.includes('500,00')));

  assert.equal(pickNextPilaMessageIndex(0, 3), 1);
  assert.equal(pickNextPilaMessageIndex(2, 3), 0);
  assert.equal(pickNextPilaMessageIndex(0, 1), 0);
});

test('getPilaMoodFromContext and getPilaMessagesForContext support Meu dia (home)', () => {
  assert.equal(
    getPilaMoodFromContext({
      activeTab: 'home',
      income: 3000,
      totalSpent: 500,
      totalRemaining: 2500,
      totalSavedGoals: 200,
      freeMoney: 1000,
      categoriesCount: 2,
      hideValues: false,
    }),
    'happy'
  );

  const homeMsgs = getPilaMessagesForContext({
    activeTab: 'home',
    income: 3000,
    totalSpent: 500,
    totalRemaining: 2500,
    totalSavedGoals: 200,
    freeMoney: 1000,
    categoriesCount: 2,
    hideValues: false,
  });
  assert.ok(homeMsgs.some((m) => m.includes('Meu dia')));
});

test('PILA_PRIVACY_MESSAGES exposes 3 variations and cycles without repeating', () => {
  assert.equal(PILA_PRIVACY_MESSAGES.length, 3);
  assert.equal(new Set(PILA_PRIVACY_MESSAGES).size, 3);

  const first = pickPrivacyBubbleMessage(-1);
  const second = pickPrivacyBubbleMessage(first.index);
  const third = pickPrivacyBubbleMessage(second.index);
  const fourth = pickPrivacyBubbleMessage(third.index);

  assert.equal(first.index, 0);
  assert.equal(second.index, 1);
  assert.equal(third.index, 2);
  assert.equal(fourth.index, 0);
  assert.notEqual(first.message, second.message);
  assert.notEqual(second.message, third.message);
});
