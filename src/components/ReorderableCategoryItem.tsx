import React, { memo, useState } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import { Category, Expense } from '../types/finance';
import { CategoryCard } from './CategoryCard';

interface ReorderableCategoryItemProps {
  category: Category;
  spent: number;
  remaining: number;
  percentage: number;
  isOverBudget: boolean;
  freeMoney?: number;
  cumulativeGoalSaved?: number;
  onAddExpense: (cat: Category) => void;
  onEditCategory: (cat: Category) => void;
  onEditExpense?: (cat: Category, exp: Expense) => void;
  onDeleteExpense: (catId: string, expId: string) => void;
  onCoverWithFreeMoney?: (cat: Category, delta: number) => void;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  resetKey?: string;
  currentMonth?: number;
  currentYear?: number;
}

const ReorderableCategoryItemComponent: React.FC<ReorderableCategoryItemProps> = ({
  category,
  spent,
  remaining,
  percentage,
  isOverBudget,
  freeMoney = 0,
  cumulativeGoalSaved,
  onAddExpense,
  onEditCategory,
  onEditExpense,
  onDeleteExpense,
  onCoverWithFreeMoney,
  hideValues = false,
  animationsEnabled = true,
  resetKey,
  currentMonth,
  currentYear,
}) => {
  const dragControls = useDragControls();
  const [isDragging, setIsDragging] = useState(false);

  return (
    <Reorder.Item
      value={category}
      dragListener={false}
      dragControls={dragControls}
      onDragStart={() => setIsDragging(true)}
      onDragEnd={() => setIsDragging(false)}
      className="list-none select-none relative"
      style={{ touchAction: 'pan-y' }}
    >
      <CategoryCard
        category={category}
        spent={spent}
        remaining={remaining}
        percentage={percentage}
        isOverBudget={isOverBudget}
        freeMoney={freeMoney}
        cumulativeGoalSaved={cumulativeGoalSaved}
        onAddExpense={onAddExpense}
        onEditCategory={onEditCategory}
        onEditExpense={onEditExpense}
        onDeleteExpense={onDeleteExpense}
        onCoverWithFreeMoney={onCoverWithFreeMoney}
        hideValues={hideValues}
        animationsEnabled={animationsEnabled}
        resetKey={resetKey}
        currentMonth={currentMonth}
        currentYear={currentYear}
        isDragging={isDragging}
        dragHandleProps={{
          onPointerDown: (e) => {
            dragControls.start(e);
          },
        }}
      />
    </Reorder.Item>
  );
};

export const ReorderableCategoryItem = memo(ReorderableCategoryItemComponent);


