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
const M = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/scenes/MatchScene.ts';
apply(M, [
  [
    '  helicopterJump?: boolean;\n  helicopterSpin?: boolean;\n  helicopterCustom?: boolean;\n',
    '  helicopterJump?: boolean;\n  helicopterSpin?: boolean;\n  /** ya terminó el giro (vuelve derecho para el smash) */\n  helicopterUpright?: boolean;\n  /** escala X del dibujo antes del giro sin hoja (se devuelve al terminar) */\n  helicopterRigSx?: number;\n  helicopterCustom?: boolean;\n',
  ],
  [
    "    if (!run.helicopterSpin) {\n      run.helicopterSpin = true;\n      // (30-11-2026) arriba empieza a girar: el sonido del viento del HURACÁN hace de aspas (se corta en el golpe final, legendFinalLaunch)\n      this.tornadoSndStart();\n      sfx(this, 'dash-electirco-1', 0.7);\n    }\n    const pose = helicopterPose(t - lift.t1);\n    actor.spin = (run.mirror ? -1 : 1) * pose.tilt;\n    if (run.helicopterCustom === false) return false;\n",
    "    if (!run.helicopterSpin) {\n      run.helicopterSpin = true;\n      // (30-11-2026) arriba empieza a girar: el sonido del viento del HURACÁN hace de aspas (se corta en el golpe final, legendFinalLaunch)\n      this.tornadoSndStart();\n      sfx(this, 'dash-electirco-1', 0.7);\n      // el aura y el rayo de los ojos de la ZONA salen derechos (no siguen el cuerpo acostado): se apagan mientras gira\n      this.legendAuraPause(run, true);\n      run.helicopterRigSx = actor.ch.rig.scaleX;\n    }\n    const spinT = t - lift.t1;\n    if (!run.helicopterUpright && spinT >= HELICOPTER.spinMs) {\n      run.helicopterUpright = true;\n      this.legendAuraPause(run, false);\n      actor.ch.rig.scaleX = run.helicopterRigSx ?? actor.ch.rig.scaleX;\n    }\n    const pose = helicopterPose(spinT);\n    actor.spin = (run.mirror ? -1 : 1) * pose.tilt;\n    if (run.helicopterCustom === false) {\n      // (30-11-2026) sin hoja del helicóptero (otros personajes, el rival online de frente): el dibujo se voltea cada media vuelta para que se\n      // vea girar (antes quedaba quieto acostado)\n      if (!run.helicopterUpright) actor.ch.rig.scaleX = (run.helicopterRigSx ?? 1) * (Math.floor(spinT / (HELICOPTER.turnMs / 2)) % 2 ? -1 : 1);\n      return false;\n    }\n",
  ],
  [
    "  private tickHurricaneLift(run: LegendRun, A: Actor, t: number, dt: number) {",
    "  /** (30-11-2026) HELICÓPTERO: apaga (`off`) o vuelve a encender el aura y el rayo de los ojos de la ZONA del que la lanza durante el giro. */\n  private legendAuraPause(run: LegendRun, off: boolean) {\n    const side: ZoneSide = run.att;\n    const aura = side === 'player' ? this.aura : this.botAura;\n    const fx = this.zoneFx[side];\n    if (off) {\n      aura?.stop();\n      fx?.stop();\n      return;\n    }\n    if (aura && !aura.active) aura.start(this.zoneLook[side].aura, true);\n    aura?.setBoost(1.9);\n    if (fx && !fx.active) fx.start();\n  }\n\n  private tickHurricaneLift(run: LegendRun, A: Actor, t: number, dt: number) {",
  ],
  [
    "      if (run.power === 'helicopter') {\n        A.spin = 0;\n        A.ch.setHelicopterFrame();\n",
    "      if (run.power === 'helicopter') {\n        A.spin = 0;\n        A.ch.setHelicopterFrame();\n        if (run.helicopterRigSx !== undefined) A.ch.rig.scaleX = run.helicopterRigSx; // (se cortó en pleno giro sin hoja)\n",
  ],
  [
    '    this.legendFade = true; // la penumbra se va sola (update)\n    this.legendZoneOff(run);\n',
    '    this.legendFade = true; // la penumbra se va sola (update)\n    // (30-11-2026) HELICÓPTERO cortado en pleno giro: se vuelve a encender el aura para que legendZoneOff decida (la apaga si no estaba en ZONA)\n    if (run.power === \'helicopter\' && run.helicopterSpin && !run.helicopterUpright) this.legendAuraPause(run, false);\n    this.legendZoneOff(run);\n',
  ],
]);
console.log('ok');
