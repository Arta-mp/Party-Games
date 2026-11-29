import { create } from 'zustand';
import { z } from 'zod';
import { packSchema, type Pack } from '@/content/schema';
import { readJSON, writeJSON } from '@/lib/storage';
import { abilityRoleSchema, infoRoleSchema, type AbilityRole, type InfoRole } from './schemas';

/** User-made content, saved on this device (localStorage). Shared via export JSON / share links. */
export interface SavedScenario {
  id: string;
  nameFa: string;
  roles: { role: AbilityRole; n: number }[];
}
const scenarioSchema = z.object({
  id: z.string().min(1).max(40),
  nameFa: z.string().trim().min(1).max(40),
  roles: z.array(z.object({ role: abilityRoleSchema, n: z.number().int().min(0).max(12) })).max(30),
});

interface CustomState {
  packs: Pack[];
  scenarios: SavedScenario[];
  saveScenario(s: SavedScenario): void;
  removeScenario(id: string): void;
  infoRoles: InfoRole[];
  abilityRoles: AbilityRole[];
  savePack(p: Pack): void;
  removePack(id: string): void;
  saveInfoRole(r: InfoRole): void;
  removeInfoRole(id: string): void;
  saveAbilityRole(r: AbilityRole): void;
  removeAbilityRole(id: string): void;
}

const KEY = 'pg:custom';
const stored = readJSON<Record<string, unknown> | null>(KEY, {}) ?? {};

/**
 * Keeps every saved item that is still valid, one by one: a single item that no longer passes the
 * schema (e.g. after an app update) must not wipe out all the others the next time we save.
 */
export function validItems<T>(schema: z.ZodType<T>, raw: unknown): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    const r = schema.safeParse(x);
    return r.success ? [r.data] : [];
  });
}

const parsed = {
  packs: validItems(packSchema, stored.packs),
  infoRoles: validItems(infoRoleSchema, stored.infoRoles),
  abilityRoles: validItems(abilityRoleSchema, stored.abilityRoles),
  scenarios: validItems(scenarioSchema, stored.scenarios),
};

const upsert = <T extends { id: string }>(list: T[], item: T) => [
  ...list.filter((x) => x.id !== item.id),
  item,
];

export const useCustom = create<CustomState>((set, get) => {
  const persist = () => {
    const { packs, infoRoles, abilityRoles, scenarios } = get();
    writeJSON(KEY, { packs, infoRoles, abilityRoles, scenarios });
  };
  const update = (patch: Partial<CustomState>) => {
    set(patch);
    persist();
  };
  return {
    ...parsed,
    savePack: (p) => update({ packs: upsert(get().packs, p) }),
    removePack: (id) => update({ packs: get().packs.filter((p) => p.id !== id) }),
    saveInfoRole: (r) => update({ infoRoles: upsert(get().infoRoles, r) }),
    removeInfoRole: (id) => update({ infoRoles: get().infoRoles.filter((r) => r.id !== id) }),
    saveAbilityRole: (r) => update({ abilityRoles: upsert(get().abilityRoles, r) }),
    saveScenario: (x) => update({ scenarios: upsert(get().scenarios, x) }),
    removeScenario: (id) => update({ scenarios: get().scenarios.filter((x) => x.id !== id) }),
    removeAbilityRole: (id) => update({ abilityRoles: get().abilityRoles.filter((r) => r.id !== id) }),
  };
});
