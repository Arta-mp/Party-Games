import type { ComponentType } from 'react';
import type { FamilyId } from '@/core/engine/types';
import { IconCards, IconDice, IconEye, IconGrid, IconMessage, IconMoon } from '@/ui/icons';

/** one line icon per game family (menus show these instead of emoji) */
export const FAMILY_ICON: Record<
  FamilyId,
  ComponentType<{ size?: number; className?: string; weight?: 'fill' | 'bold' }>
> = {
  'hidden-word': IconEye,
  'social-deduction': IconMoon,
  'word-guess': IconMessage,
  'team-board': IconGrid,
  party: IconDice,
  card: IconCards,
};
