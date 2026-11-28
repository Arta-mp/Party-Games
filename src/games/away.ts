import type { PlayerId } from '@/core/engine/types';

/**
 * Helpers for `GameModule.away` (online players who left or dropped for a while). Games keep the
 * current list in `state.away` so "everyone has voted / written / acked" checks can ignore them.
 * The field is optional: states saved before it existed simply have nobody away.
 */
export interface WithAway {
  away?: PlayerId[];
}

export const isAway = (s: WithAway, id: PlayerId) => !!s.away?.includes(id);

/** ids that are still here */
export const present = (s: WithAway, ids: readonly PlayerId[]) => ids.filter((id) => !isAway(s, id));

export function sameIds(a: readonly PlayerId[] | undefined, b: readonly PlayerId[]): boolean {
  const x = a ?? [];
  return x.length === b.length && x.every((id) => b.includes(id));
}
