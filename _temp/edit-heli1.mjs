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
    "import { lightDashFlash, shadowDashFlash, lightningBodyFx, lightningDashFlash, lightningFloorTrail, ultiStunFx, windBlast } from '../fx/elementImpactFx';",
    "import { lightDashFlash, lightningBlast, shadowDashFlash, lightningBodyFx, lightningDashFlash, lightningFloorTrail, ultiStunFx, windBlast } from '../fx/elementImpactFx';",
  ],
  [
    '  helicopterJump?: boolean;\n  helicopterCustom?: boolean;\n',
    '  /** (30-11-2026) HELICÓPTERO: ya saltó (salto del smash) / ya empezó a girar (sonido de aspas) / usa la hoja del helicóptero (null = aún no se sabe) */\n  helicopterJump?: boolean;\n  helicopterSpin?: boolean;\n  helicopterCustom?: boolean;\n',
  ],
  [
    "      if (!actor.ch.remateJump()) actor.ch.remateHold();\n      this.energyCine.hideCharge();\n    }\n    if (t < lift.t1) return false;\n    const pose = helicopterPose(t - lift.t1);\n",
    "      if (!actor.ch.remateJump()) actor.ch.remateHold();\n      this.energyCine.hideCharge();\n      // (30-11-2026, usuario) salta \"tipo smash\": polvo y sonido del salto (usuario y rival online)\n      this.jumpTakeoffFx(actor.x, actor.y);\n      sfx(this, 'dash-jump');\n    }\n    if (t < lift.t1) return false;\n    if (!run.helicopterSpin) {\n      run.helicopterSpin = true;\n      // (30-11-2026) arriba empieza a girar: el sonido del viento del HURACÁN hace de aspas (se corta en el golpe final, legendFinalLaunch)\n      this.tornadoSndStart();\n      sfx(this, 'dash-electirco-1', 0.7);\n    }\n    const pose = helicopterPose(t - lift.t1);\n",
  ],
  [
    "    if (run.power === 'helicopter') {\n      this.cameras.main.flash(145, 195, 230, 255);\n    } else if (run.power === 'hurricane') {",
    "    if (run.power === 'helicopter') {\n      // (30-11-2026, usuario) la pelota de rayos provoca un TRUENO sobre el rival: descarga sobre su cuerpo (además del rayo del cielo y la\n      // marca en el suelo del impacto de la ULTI, powerImpactFx → lightningGroundFx) y luego queda aturdido electrocutado (ultiStunFx)\n      const V = run.att === 'player' ? this.bot : this.player;\n      const body = project(V.x, V.y, 50);\n      lightningBlast(this, body.sx, body.sy, Math.max(0.8, body.s) * 1.4, V.ch.depth + 2);\n      this.cameras.main.flash(145, 195, 230, 255);\n    } else if (run.power === 'hurricane') {",
  ],
]);
const E = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/fx/elementImpactFx.ts';
apply(E, [
  [
    "const STUN_BODY = new Set<string>(['lightning', 'wind', 'ice', 'fire', 'shadow', 'light', 'tulip']);",
    "// (30-11-2026) HELICÓPTERO (legendaria): el rival queda electrocutado como con el RAYO\nconst STUN_BODY = new Set<string>(['lightning', 'helicopter', 'wind', 'ice', 'fire', 'shadow', 'light', 'tulip']);",
  ],
  [
    "    if (el === 'lightning') {\n      if (now < next) return; // parpadeo: ~14 veces por segundo",
    "    if (el === 'lightning' || el === 'helicopter') {\n      if (now < next) return; // parpadeo: ~14 veces por segundo",
  ],
]);
console.log('ok');
