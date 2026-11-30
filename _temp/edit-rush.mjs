import fs from 'node:fs';
const apply = (F, edits) => {
  let src = fs.readFileSync(F, 'utf8');
  const crlf = src.includes('\r\n');
  src = src.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    const n = src.split(a).length - 1;
    if (n !== 1) throw new Error(`${F} match ${n}: ${a.slice(0, 80)}`);
    src = src.replace(a, b);
  }
  if (crlf) src = src.replace(/\n/g, '\r\n');
  fs.writeFileSync(F, src);
};
apply('c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/config.ts', [
  [
    'export const RALLY_LIMIT = { warnAfter: 40, countdown: 10, dangerAt: 5 };',
    '/**\n * Peloteo largo: a los `warnAfter` s sale la cuenta de `countdown` s (DESCONCENTRACIÓN) y el que golpee en 0 falla.\n * `rushK` (30-11-2026, usuario): mientras corre la cuenta, los golpes de todos salen a esta velocidad (×2; globo y cortita no) para que\n * el punto se defina antes del 0.\n */\nexport const RALLY_LIMIT = { warnAfter: 40, countdown: 10, dangerAt: 5, rushK: 2 };',
  ],
]);
const M = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
apply(M, [
  [
    "    if (this.zone.active('bot')) speed *= 1 - zoneStatPercent(this.zoneLevels.bot.resistance);\n    aimShot(s, tx, ty, speed, margin);\n",
    "    if (this.zone.active('bot')) speed *= 1 - zoneStatPercent(this.zoneLevels.bot.resistance);\n    speed *= this.rallyRushK(kind); // (30-11-2026) cuenta de la DESCONCENTRACIÓN: al doble\n    aimShot(s, tx, ty, speed, margin);\n",
  ],
  [
    "    if (this.zone.active('player')) shotSpeed *= 1 - zoneStatPercent(this.zoneLevels.player.resistance);\n    // (14-11-2026) el globo no se alarga sin tope",
    "    if (this.zone.active('player')) shotSpeed *= 1 - zoneStatPercent(this.zoneLevels.player.resistance);\n    shotSpeed *= this.rallyRushK(shot.kind); // (30-11-2026) cuenta de la DESCONCENTRACIÓN: al doble (bot y rivales bot del 2v2)\n    // (14-11-2026) el globo no se alarga sin tope",
  ],
  [
    "    aimShot(s, tx, ty, shot.speed, shot.margin, shot.kind === 'lob' || !power ? BOT_LOB_MAX_STRETCH : Infinity);\n    if (shot.kind !== 'lob' && !power) {",
    "    aimShot(s, tx, ty, shot.speed * this.rallyRushK(shot.kind), shot.margin, shot.kind === 'lob' || !power ? BOT_LOB_MAX_STRETCH : Infinity); // (30-11-2026) DESCONCENTRACIÓN: al doble\n    if (shot.kind !== 'lob' && !power) {",
  ],
  [
    '  private resetRallyClock() {\n',
    "  /**\n   * (30-11-2026, usuario) Mientras corre la cuenta de la DESCONCENTRACIÓN (los últimos 10 s, en el tutorial y en el partido) los golpes salen a\n   * RALLY_LIMIT.rushK (×2) para que el punto se defina antes; en 0 el que golpee falla (lastHitter). Globo y cortita, a su velocidad. Vale para\n   * tus golpes, los del bot / aliado y, en red, cada teléfono los suyos (los dos tienen la cuenta: 'rally-clock').\n   */\n  private rallyRushK(kind?: string) {\n    if (kind === 'lob' || kind === 'drop') return 1;\n    const r = this.rallyRemaining;\n    return this.phase === 'rally' && !this.serving && r !== null && r > 0 ? RALLY_LIMIT.rushK : 1;\n  }\n\n  private resetRallyClock() {\n",
  ],
]);
console.log('ok');
