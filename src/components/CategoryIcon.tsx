import React from 'react';
import {
  Smartphone,
  Scissors,
  Wine,
  TrendingUp,
  Bike,
  Utensils,
  ShoppingCart,
  Home,
  Pill,
  Car,
  Plane,
  Gamepad2,
  Gift,
  Dog,
  Lightbulb,
  CreditCard,
  Dumbbell,
  BookOpen,
  Shirt,
  Coffee,
  Wrench,
  Tag,
  Wifi,
  Film,
  GraduationCap,
  Briefcase,
  PiggyBank,
  Repeat,
  Target,
  Music,
  Zap,
  HeartHandshake,
  Coins,
  ShieldCheck,
  LucideProps,
} from 'lucide-react';

export interface IconOption {
  id: string;
  label: string;
  icon: React.ComponentType<LucideProps>;
}

export const CATEGORY_ICONS: Record<string, React.ComponentType<LucideProps>> = {
  smartphone: Smartphone,
  scissors: Scissors,
  wine: Wine,
  'trending-up': TrendingUp,
  bike: Bike,
  utensils: Utensils,
  'shopping-cart': ShoppingCart,
  home: Home,
  pill: Pill,
  car: Car,
  plane: Plane,
  gamepad: Gamepad2,
  gift: Gift,
  dog: Dog,
  lightbulb: Lightbulb,
  'credit-card': CreditCard,
  dumbbell: Dumbbell,
  book: BookOpen,
  shirt: Shirt,
  coffee: Coffee,
  wrench: Wrench,
  wifi: Wifi,
  film: Film,
  music: Music,
  graduation: GraduationCap,
  briefcase: Briefcase,
  'piggy-bank': PiggyBank,
  target: Target,
  repeat: Repeat,
  coins: Coins,
  zap: Zap,
  'heart-handshake': HeartHandshake,
  'shield-check': ShieldCheck,
  tag: Tag,
};

export const AVAILABLE_ICON_KEYS = Object.keys(CATEGORY_ICONS);

interface CategoryIconProps extends LucideProps {
  name: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  name,
  strokeWidth = 1.75,
  ...props
}) => {
  // If the stored value was an old emoji or deprecated 'sparkles' key, map it seamlessly
  const normalizedKey = resolveCategoryIconKey(name);
  const IconComponent = CATEGORY_ICONS[normalizedKey] || CATEGORY_ICONS.tag;
  return <IconComponent strokeWidth={strokeWidth} {...props} />;
};

export function resolveCategoryIconKey(val: string): string {
  if (!val) return 'tag';
  if (val === 'sparkles') return 'wine';
  if (CATEGORY_ICONS[val]) return val;

  const emojiMap: Record<string, string> = {
    '📱': 'smartphone',
    '✂️': 'scissors',
    '🍻': 'wine',
    '📈': 'trending-up',
    '🏍️': 'bike',
    '🍔': 'utensils',
    '🛒': 'shopping-cart',
    '🏠': 'home',
    '💊': 'pill',
    '🚗': 'car',
    '✈️': 'plane',
    '🎮': 'gamepad',
    '🎁': 'gift',
    '🐶': 'dog',
    '💡': 'lightbulb',
    '💳': 'credit-card',
    '🏋️': 'dumbbell',
    '📚': 'book',
    '👕': 'shirt',
    '☕': 'coffee',
    '🔧': 'wrench',
  };

  return emojiMap[val] || 'tag';
}

