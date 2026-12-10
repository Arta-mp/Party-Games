import { describe, expect, it } from 'vitest';
import { BLANK, CITIZEN, INFILTRATOR, SPY, TOPIC_SPY, WITNESS } from '@/games/hidden-word/core';
import { MAFIA_ROLES, ONE_NIGHT_ROLES, SCENARIO_ROLES, WEREWOLF_ROLES } from '@/games/social-deduction/roles';
import { ROLE_ICONS } from './roleIcons';

describe('role icons', () => {
  it('every built-in role has its own icon (custom roles keep their letter)', () => {
    const ids = [
      ...[CITIZEN, SPY, TOPIC_SPY, INFILTRATOR, BLANK, WITNESS].map((r) => r.id),
      'guide',
      'insider',
      'common',
      ...[MAFIA_ROLES, SCENARIO_ROLES, WEREWOLF_ROLES, ONE_NIGHT_ROLES].flatMap((g) =>
        Object.values(g).map((r) => r.id),
      ),
    ];
    const missing = [...new Set(ids)].filter((id) => !ROLE_ICONS[id]);
    expect(missing).toEqual([]);
  });
});
