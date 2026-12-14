import fs from 'node:fs';
import { ed, addHooks, SCENE, DIR, HOOKS } from './_bhelp.mjs';
// botWideReach pasa a llamarse guidedLobInPlay (la misma pregunta la hacen checkHits y applyBotShot)
for (const f of [SCENE, DIR, HOOKS]) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\bbotWideReach\b/g, 'guidedLobInPlay'));
ed(HOOKS, [["/** checkHits: el rival llega más lejos a la pelota del guion (globo / cortita / remate guiados) */", "/** checkHits / applyBotShot: la pelota del guion está en juego (globo / cortita / remate guiados): el rival llega más lejos y te la devuelve como pide el guion */"]]);
ed(SCENE, [
  // applyBotShot
  [`    const lobFeed = !comboRelease && this.spLobPlays();
    if (lobFeed) {
      // (25-11-2026, usuario) el tiro bota en la T de TU lado (centro de la línea de saque)
      const tT = NET_X - (NET_X - COURT.left) * 0.538;
      const fk = this.spKind();
      // (25-11-2026, usuario) nivel 3, P2 REMATE: globo CORTO hacia tu red (se parará en el aire cerca de ella)
      if (fk === 'remate') shot = { ...shot, power: false, kind: 'normal', intent: 'normal', tx: NET_X - 110, /* (26-11-2026, usuario) NO globo: sin el círculo del remate; pelota algo alta para el smash en la red */ ty: clamp(this.player.y, COURT.top + 60, COURT.bottom - 60), speed: 430, margin: 110 };
      else shot = { ...shot, power: false, kind: 'normal', intent: 'normal', tx: tT, ty: LAT_C, speed: SHOT_SPEED * 1.1, margin: 14 };
      this.spSt = 'fed'; // (25-11-2026, usuario) te mueves libre hasta que la pelota se para
      this.spLate = false;
      // y él va a su sitio antes de que se pare la pelota (globo: SUBE a su T; cortita: se queda ATRÁS)
      const spot = this.spBotSpot(fk === 'drop' || fk === 'remate' ? fk : 'lob');
      this.time.delayedCall(150, () => {
        this.tweens.killTweensOf(this.bot);
        this.tweens.add({ targets: this.bot, x: spot.x, y: spot.y, duration: 550, ease: 'Sine.easeOut' });
      });
    }
`, `    const lobFeed = !comboRelease && this.tut.guidedLobInPlay();
    if (lobFeed) shot = this.tut.guidedFeedShot(shot); // (paso 6, B3) puntos guiados: el golpe del rival lo pone el guion
`],
  ["const showZonePush = zonePushed && !power && this.g8Point() === 0 && !this.g8PushShown;", "const showZonePush = zonePushed && !power && this.tut.zonePushLesson();"],
  [`    if (showZonePush) {
      this.g8PushShown = true;
      this.g8PushAt = this.time.now + fxDelay + this.game.loop.delta;
    }
`, `    if (showZonePush) this.tut.onZonePushLesson(fxDelay); // (paso 6, B3) nivel 8, P1: la pausa del empujón de la ZONA
`],
  // botChargeTick
  ["const guideWait = this.guideBotFrozen() && this.guideRally.st === 'wait';", "const guideWait = this.tut.botChargePose();"],
  // botHit
  ["      !this.spForceSpecial && (this.serveLock || !this.botAbilityUnlocked('special') || (this.rivalSpecialLimit && !ulti)), forcePower || this.spForceSpecial, this.guide !== 'spin' && !(this.tutorial && getPlayer().level < BOT_DROP0_LEVEL) && this.g6Point() !== 0);",
   "      !this.tut.botSpecialForced() && (this.serveLock || !this.botAbilityUnlocked('special') || (this.rivalSpecialLimit && !ulti)), forcePower || this.tut.botSpecialForced(), !this.tut.botDropZeroOff() && !(this.tutorial && getPlayer().level < BOT_DROP0_LEVEL));"],
  ["    if (this.spForceSpecial && !shot.power) {", "    if (this.tut.botSpecialForced() && !shot.power) {"],
  // steerBotToBall
  ["    if (this.spLate) return this.reachDist(bt, s) <= HIT_RANGE;", "    if (this.tut.ballLate()) return this.reachDist(bt, s) <= HIT_RANGE;"],
  // botSuperSmashSpot
  ["    if (this.g9cPoint()) return { ...hit, x: this.g9cRivalT(), y: LAT_C, cx: this.g9cRivalT(), cy: LAT_C };", "    const guidedSpot = this.tut.botSmashSpot(); // (paso 6, B3) nivel 9, P1: en la T del rival\n    if (guidedSpot) return { ...hit, x: guidedSpot.x, y: guidedSpot.y, cx: guidedSpot.x, cy: guidedSpot.y };"],
  // startBotRemate
  ["hitAt: this.g5Point() === 4 || this.g7Point() === 0 || this.g9cPoint() ? 1 : hitAt,", "hitAt: this.tut.botRemateLate() ? 1 : hitAt,"],
  // hitBotSmash
  ["    if (this.g9cPoint()) ({ x: tx, y: ty } = this.g9cSmashSpot());", "    const guidedAim = this.tut.botSmashAim();\n    if (guidedAim) ({ x: tx, y: ty } = guidedAim);"],
]);
addHooks('B3, rival', [
  { sig: 'guidedFeedShot(shot: BotShot): BotShot', doc: 'applyBotShot (con guidedLobInPlay): el golpe que el guion le pone al rival, y él va a su sitio', neutral: '(shot) => shot',
    impl: `guidedFeedShot(shot: BotShot): BotShot {
    const m = this.m;
    // (25-11-2026, usuario) el tiro bota en la T de TU lado (centro de la línea de saque)
    const tT = NET_X - (NET_X - COURT.left) * 0.538;
    const fk = this.sp.spKind();
    // (25-11-2026, usuario) nivel 3, P2 REMATE: globo CORTO hacia tu red (se parará en el aire cerca de ella)
    if (fk === 'remate') shot = { ...shot, power: false, kind: 'normal', intent: 'normal', tx: NET_X - 110, /* (26-11-2026, usuario) NO globo: sin el círculo del remate; pelota algo alta para el smash en la red */ ty: clamp(m.player.y, COURT.top + 60, COURT.bottom - 60), speed: 430, margin: 110 };
    else shot = { ...shot, power: false, kind: 'normal', intent: 'normal', tx: tT, ty: LAT_C, speed: SHOT_SPEED * 1.1, margin: 14 };
    this.sp.spSt = 'fed'; // (25-11-2026, usuario) te mueves libre hasta que la pelota se para
    this.gs.spLate = false;
    // y él va a su sitio antes de que se pare la pelota (globo: SUBE a su T; cortita: se queda ATRÁS)
    const spot = this.gs.spBotSpot(fk === 'drop' || fk === 'remate' ? fk : 'lob');
    m.time.delayedCall(150, () => {
      m.tweens.killTweensOf(m.bot);
      m.tweens.add({ targets: m.bot, x: spot.x, y: spot.y, duration: 550, ease: 'Sine.easeOut' });
    });
    return shot;
  }` },
  { sig: 'zonePushLesson(): boolean', doc: 'applyBotShot: el empujón de la ZONA se explica con pausa (nivel 8, P1, la primera vez)', neutral: '() => false',
    impl: `zonePushLesson() {
    return this.l8.g8Point() === 0 && !this.l8.g8PushShown;
  }` },
  { sig: 'onZonePushLesson(fxDelay: number): void', doc: 'applyBotShot (con zonePushLesson): arma la pausa del empujón', neutral: '() => undefined',
    impl: `onZonePushLesson(fxDelay: number) {
    this.l8.g8PushShown = true;
    this.l8.g8PushAt = this.m.time.now + fxDelay + this.m.game.loop.delta;
  }` },
  { sig: 'botChargePose(): boolean', doc: 'botChargeTick: el rival en la pose de carga mientras retiene la pelota (nivel 1)', neutral: '() => false',
    impl: `botChargePose() {
    return this.l1.guideBotFrozen() && this.l1.guideRally.st === 'wait';
  }` },
  { sig: 'botSpecialForced(): boolean', doc: 'botHit: el ESPECIAL del rival sale sí o sí (puntos guiados y COMBO del nivel 9)', neutral: '() => false',
    impl: `botSpecialForced() {
    return this.sp.spForceSpecial;
  }` },
  { sig: 'botDropZeroOff(): boolean', doc: 'botHit: el rival sin DROP SHOT 0 (nivel 2; nivel 6, P1)', neutral: '() => false',
    impl: `botDropZeroOff() {
    return this.m.guide === 'spin' || this.l6.g6Point() === 0;
  }` },
  { sig: 'ballLate(): boolean', doc: 'steerBotToBall: tu pelota botó 2 veces antes de que llegara el rival y el punto sigue (va a por ella)', neutral: '() => false',
    impl: `ballLate() {
    return this.gs.spLate;
  }` },
  { sig: 'botSmashSpot(): { x: number; y: number } | null', doc: 'botSuperSmashSpot: dónde salta el rival a rematar (nivel 9, P1: en su T); null = donde siempre', neutral: '() => null',
    impl: `botSmashSpot() {
    return this.l9c.g9cPoint() ? { x: this.l9c.g9cRivalT(), y: LAT_C } : null;
  }` },
  { sig: 'botRemateLate(): boolean', doc: 'startBotRemate: el rival golpea al final del salto (niveles 5 P4, 7 P1 y 9 P1: para que se vea)', neutral: '() => false',
    impl: `botRemateLate() {
    return this.l5.g5Point() === 4 || this.l7.g7Point() === 0 || this.l9c.g9cPoint();
  }` },
  { sig: 'botSmashAim(): { x: number; y: number } | null', doc: 'hitBotSmash: a dónde va el SMASH del rival (nivel 9, P1: lejos de ti, de lado); null = donde siempre', neutral: '() => null',
    impl: `botSmashAim() {
    return this.l9c.g9cPoint() ? this.l9c.g9cSmashSpot() : null;
  }` },
]);
ed(HOOKS, [["export type RemateCine = NonNullable<MatchScene['remateCine']>;", "export type RemateCine = NonNullable<MatchScene['remateCine']>;\n/** el golpe planeado del rival (BotBrain.planShot) */\nexport type BotShot = ReturnType<BotBrain['planShot']>;"], ["import type { MatchScene } from '../../MatchScene';", "import type { MatchScene } from '../../MatchScene';\nimport type { BotBrain } from '../../../ai/BotBrain';"]]);
ed(DIR, [["import type { TutorialHooks, RemateCine } from './TutorialHooks';", "import type { TutorialHooks, RemateCine, BotShot } from './TutorialHooks';"]]);
