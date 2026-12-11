import React, { memo, useState } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import { Category, Expense } from '../types/finance';
import { CategoryCard } from './CategoryCard';

interface ReorderableCategoryItemProps {
  category: Category;
  spent: number;
  percentage: number;
  totalCategoriesSpent?: number;
  cumulativeGoalSaved?: number;
  onAddExpense: (cat: Category) => void;
  onEditCategory: (cat: Category) => void;
  onEditExpense?: (cat: Category, exp: Expense) => void;
  onDeleteExpense: (catId: string, expId: string) => void;
  hideValues?: boolean;
  animationsEnabled?: boolean;
  resetKey?: string;
}

const ReorderableCategoryItemComponent: React.FC<ReorderableCategoryItemProps> = ({
  category,
  spent,
  percentage,
  totalCategoriesSpent = 0,
  cumulativeGoalSaved,
  onAddExpense,
  onEditCategory,
  onEditExpense,
  onDeleteExpense,
  hideValues = false,
  animationsEnabled = true,
  resetKey,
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
        percentage={percentage}
        totalCategoriesSpent={totalCategoriesSpent}
        cumulativeGoalSaved={cumulativeGoalSaved}
        onAddExpense={onAddExpense}
        onEditCategory={onEditCategory}
        onEditExpense={onEditExpense}
        onDeleteExpense={onDeleteExpense}
        hideValues={hideValues}
        animationsEnabled={animationsEnabled}
        resetKey={resetKey}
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


