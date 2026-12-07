import fs from 'node:fs';
const R = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
const apply = (f, edits) => {
  const F = R + f;
  let src = fs.readFileSync(F, 'utf8');
  const crlf = src.includes('\r\n');
  src = src.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    const n = src.split(a).length - 1;
    if (n !== 1) throw new Error(`${f} match ${n}: ${a.slice(0, 80)}`);
    src = src.replace(a, b);
  }
  if (crlf) src = src.replace(/\n/g, '\r\n');
  fs.writeFileSync(F, src);
};
apply('domain/player.ts', [
  [
    '  masteryPending?: Record<string, number[]>;\n',
    '  masteryPending?: Record<string, number[]>;\n  /** (03-12-2026, usuario) premios de maestría ya DUPLICADOS con el anuncio (x2), por personaje: cada nivel una sola vez */\n  masteryAdBonus?: Record<string, number[]>;\n',
  ],
  [
    '...(masteryPending ? { masteryPending } : {}),',
    '...(masteryPending ? { masteryPending } : {}), ...(s.masteryAdBonus ? { masteryAdBonus: Object.fromEntries(Object.entries(s.masteryAdBonus).map(([k, v]) => [k, [...v]])) } : {}),',
  ],
]);
apply('domain/migrate.ts', [
  [
    '  if (masteryPending) s.masteryPending = masteryPending;\n',
    '  if (masteryPending) s.masteryPending = masteryPending;\n  const masteryAdBonus = sanitizeMasteryPending(r.masteryAdBonus, mastery); // (03-12-2026) mismos límites: niveles alcanzados\n  if (masteryAdBonus) s.masteryAdBonus = masteryAdBonus;\n',
  ],
]);
apply('domain/operations.ts', [
  [
    '// ---------------------------------------------------------------- tienda / inventario\n',
    `/**
 * (03-12-2026, usuario) x2 del premio de MAESTRÍA (tras ver el anuncio): vuelve a dar las MONEDAS, MONEDAS 2V2 y DINERO del nivel (la reacción y el
 * estilo no se duplican). Solo un nivel ya cobrado (fuera de pendientes) y una sola vez por nivel y personaje.
 */
export function claimMasteryAdBonus(s: PlayerState, skin: string, level: number): OpResult<{ given: boolean }> {
  const done = s.masteryAdBonus?.[skin] ?? [];
  if (!passiveOf(skin) || !Number.isInteger(level) || level < 1 || level > masteryLevel(s.mastery?.[skin] ?? 0) ||
    s.masteryPending?.[skin]?.includes(level) || done.includes(level)) {
    return { ok: true, state: s, given: false };
  }
  const { coins, coins2v2, cash } = masteryReward(level);
  if (coins + coins2v2 + cash <= 0) return { ok: true, state: s, given: false };
  const n = clonePlayer(s);
  n.coins += coins;
  n.coins2v2 = (n.coins2v2 ?? 0) + coins2v2;
  n.gems += cash;
  n.masteryAdBonus = { ...n.masteryAdBonus, [skin]: [...done, level] };
  return { ok: true, state: n, given: true };
}

// ---------------------------------------------------------------- tienda / inventario
`,
  ],
]);
apply('ads/ads.ts', [
  [
    "export type AdPlacement = 'match_victory' | 'wheel_reward_bonus' | 'daily_reward' | 'daily_reward_bonus' | 'chest_open_now';",
    "export type AdPlacement = 'match_victory' | 'wheel_reward_bonus' | 'daily_reward' | 'daily_reward_bonus' | 'chest_open_now' | 'mastery_reward_bonus';",
  ],
]);
apply('scenes/MasteryScene.ts', [
  [
    "import { claimMasteryReward, markTutorialSeen } from '../domain/operations';",
    "import { claimMasteryAdBonus, claimMasteryReward, markTutorialSeen } from '../domain/operations';\nimport { showRewarded } from '../ads/ads';",
  ],
  [
    "              subtitle: `${skinName(gain.skin).toUpperCase()} · NIVEL ${prize}`,\n",
    "              subtitle: `${skinName(gain.skin).toUpperCase()} · NIVEL ${prize}`,\n              // (03-12-2026, usuario) x2: con el anuncio se duplican monedas, monedas 2V2 y dinero (una vez por nivel; sin anuncios no sale)\n              ...(rewardData.coins + rewardData.coins2v2 + rewardData.cash > 0 ? {\n                onDouble: async (animateDouble: () => void) => {\n                  if (!(await showRewarded('mastery_reward_bonus'))) return false;\n                  const bonus = commit((state) => claimMasteryAdBonus(state, gain.skin, prize));\n                  if (!bonus.ok || !bonus.given) return false;\n                  animateDouble();\n                  return true;\n                },\n              } : {}),\n",
  ],
]);
console.log('ok');
