const edit = require('../_temp/rep.cjs');
edit('src/objects/NxoActor.ts', [
[`    this.sprite.anims.timeScale = 1;
    this.playClip(ultiKey('pickup', this.P.key));
    return Math.round((info.frames / info.fps) * 1000);`, `    // (cambio 985, usuario) un poco más rápida (PICKUP_SPEED): la recogida se ve SIEMPRE, también con el DEFENSIVO pendiente
    this.playClip(ultiKey('pickup', this.P.key));
    this.sprite.anims.timeScale = PICKUP_SPEED;
    return Math.round((info.frames / info.fps / PICKUP_SPEED) * 1000);`],
[`    if (this.state === 'pickup') {
      // ya con la raqueta en la mano: reposo normal (o carrera, si se mueve)
      const cb = this.onGrab;`, `    if (this.state === 'pickup') {
      // ya con la raqueta en la mano: reposo normal (o carrera, si se mueve)
      this.sprite.anims.timeScale = 1; // (cambio 985) fuera la velocidad de la recogida
      const cb = this.onGrab;`],
[`    if (!on && this.state === 'pickup') {
      this.onGrab = undefined;
      this.state = 'idle';
    }`, `    if (!on && this.state === 'pickup') {
      this.onGrab = undefined;
      this.state = 'idle';
      this.sprite.anims.timeScale = 1; // (cambio 985)
    }`],
[`type UltiAnim = 'ulti-hit'`, `/** (cambio 985, usuario) velocidad del clip de recoger la raqueta (1 = la de su hoja) */
const PICKUP_SPEED = 1.35;
type UltiAnim = 'ulti-hit'`]]);
edit('src/scenes/match/powers/RacketLostCtl.ts', [
[`    const powerIncoming = a === this.m.bot && !this.m.net && this.m.phase === 'rally' && this.m.ball.power && this.m.lastHitter === 'player';
    const rescue = (a === this.m.remateRescue || powerIncoming) && this.m.phase === 'rally';
    if (rescue) {
      this.m.remateRescue = null;
      a.ch.setNoRacket(false);
      sfx(this.m, 'recoger-raqueta');
      const s = this.m.ball.s;
      const lead = s.vx > 0 ? (a.x - s.x) / s.vx : this.m.remateCine ? Infinity : 0; // aún saltando: la pelota no salió (el cerebro espera a que salga)
      if (a === this.m.bot && (powerIncoming || lead >= REMATE_RESCUE.minLeadS)) this.m.brain.forceDefensive();
    }
    const pickMs = rescue ? 0 : a.ch.pickupRacket(vanish);
    if (pickMs > 0) {`, `    // (cambio 985, usuario: "siempre debe hacer la animación de recoger") ya no la agarra al vuelo: la recogida se ve SIEMPRE (más rápida,
    // NxoActor PICKUP_SPEED) y su DEFENSIVO sale al TERMINARLA (afterPickup), con la pelota esperando en su zona (MatchScene.pickupBallHold)
    const powerIncoming = a === this.m.bot && !this.m.net && this.m.phase === 'rally' && this.m.ball.power && this.m.lastHitter === 'player';
    const rescue = (a === this.m.remateRescue || powerIncoming) && this.m.phase === 'rally';
    let botDef = false;
    if (rescue) {
      this.m.remateRescue = null;
      const s = this.m.ball.s;
      const lead = s.vx > 0 ? (a.x - s.x) / s.vx : this.m.remateCine ? Infinity : 0; // aún saltando: la pelota no salió (el cerebro espera a que salga)
      botDef = a === this.m.bot && (powerIncoming || lead >= REMATE_RESCUE.minLeadS);
    }
    const pickMs = a.ch.pickupRacket(vanish);
    if (botDef) {
      if (pickMs > 0) this.afterPickup.set(a, () => this.m.phase === 'rally' && this.m.brain.forceDefensive());
      else this.m.brain.forceDefensive();
    }
    if (pickMs > 0) {
      // (cambio 985) fin de la recogida: lo pendiente (el DEFENSIVO) sale ahí
      this.pickEndAt.set(a, this.m.time.now + pickMs);
      this.m.time.delayedCall(pickMs, () => this.endPickup(a));`],
[`      if (!(a === this.m.bot && this.m.net && !this.m.net2host)) a.stun = Math.max(a.stun, pickMs / 1000);
`, `      // (cambio 985, usuario) ya no queda quieto (antes stun = la recogida): se mueve a media velocidad (MatchScene) y puede pedir el DEFENSIVO
`],
[`      if (a === this.m.player) stopMotion(this.m.motion);
    }
    // mano de la raqueta:`, `    }
    // mano de la raqueta:`],
[`  /** flecha a los pies del jugador que apunta a su raqueta en el suelo */`, `  /** (cambio 985) cuándo termina (time.now) la recogida en curso de cada actor, y lo que sale al terminarla (su DEFENSIVO) */
  private pickEndAt = new Map<Actor, number>();
  private afterPickup = new Map<Actor, () => void>();
  /** (cambio 985) \`fn\` sale al terminar la recogida en curso de \`a\` (el DEFENSIVO pedido mientras se agacha). false = no está recogiendo */
  queueAfterPickup(a: Actor, fn: () => void): boolean {
    if (!a.ch.pickingUp || !this.pickEndAt.has(a)) return false;
    this.afterPickup.set(a, fn);
    return true;
  }
  /** (cambio 985) ¿\`a\` tiene algo esperando a que termine su recogida? */
  pickupQueued(a: Actor): boolean {
    const end = this.pickEndAt.get(a);
    return end !== undefined && this.afterPickup.has(a) && this.m.time.now < end + 300;
  }
  /** (cambio 985) ms que le quedan a la recogida de \`a\` (0 = ninguna) */
  pickupLeftMs(a: Actor): number {
    const end = this.pickEndAt.get(a);
    return end === undefined ? 0 : Math.max(0, end - this.m.time.now);
  }
  private endPickup(a: Actor) {
    this.pickEndAt.delete(a);
    const fn = this.afterPickup.get(a);
    this.afterPickup.delete(a);
    fn?.();
  }
  /** flecha a los pies del jugador que apunta a su raqueta en el suelo */`],
[`  clearRacket(a: Actor) {
    a.ch.setNoRacket(false);`, `  clearRacket(a: Actor) {
    this.pickEndAt.delete(a); // (cambio 985) sin DEFENSIVO pendiente de la recogida
    this.afterPickup.delete(a);
    a.ch.setNoRacket(false);`]]);
edit('src/scenes/MatchScene.ts', [
[`  private dashPress(): boolean {
    const guided = this.defGuided();
    const pl = this.player;`, `  private dashPress(): boolean {
    const guided = this.defGuided();
    const pl = this.player;
    // (cambio 985, usuario) recogiendo la raqueta: primero se ve la recogida y al terminarla sale el DEFENSIVO (la pelota espera: pickupBallHold)
    if (!guided && !pl.racket && pl.ch.pickingUp && this.racketCtl.queueAfterPickup(pl, () => this.dashPress())) return true;`],
[`    if (this.phase === 'rally' && performance.now() < this.prepBallHoldUntil) ballDt = 0;`, `    if (this.phase === 'rally' && performance.now() < this.prepBallHoldUntil) ballDt = 0;
    if (this.pickupBallHold()) ballDt = 0; // (cambio 985) DEFENSIVO pedido mientras recoge la raqueta`],
[`  private releaseDefHold() {`, `  /**
   * (cambio 985, usuario) DEFENSIVO pedido mientras recoge la raqueta (tú o el rival bot; RacketLostCtl.queueAfterPickup): la pelota que le llega se
   * queda quieta al entrar en su zona de retención (la misma del DEFENSIVO) hasta que termina la recogida y sale el DEFENSIVO. 1v1 online: tu
   * teléfono avisa 'ball-hold' (el otro la deja quieta también); el rival online decide la suya en su teléfono. Sin 2v2 online.
   */
  private pickupHoldSent = false;
  private pickupBallHold(): boolean {
    if (this.phase !== 'rally' || this.net2) return false;
    const s = this.ball.s;
    const rc = this.racketCtl;
    const mine = rc.pickupQueued(this.player) && this.lastHitter === 'bot' && s.vx < 0 && s.x <= NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
    const bot = !this.net && !this.doubles && rc.pickupQueued(this.bot) && this.lastHitter === 'player' && s.vx > 0 && s.x >= this.botHoldZoneX();
    if (mine && !this.pickupHoldSent) {
      this.pickupHoldSent = true;
      this.net?.sendAction('ball-hold', { ms: Math.round(rc.pickupLeftMs(this.player) + 200) });
    }
    if (!mine) this.pickupHoldSent = false;
    return mine || bot;
  }
  private releaseDefHold() {`],
[`      if (bt.remateLanding) this.ai.speed *= RIVAL_REMATE_AIR_SPEED;`, `      if (bt.remateLanding) this.ai.speed *= RIVAL_REMATE_AIR_SPEED;
      if (bt.ch.pickingUp) this.ai.speed *= 0.5; // (cambio 985, usuario) recogiendo la raqueta: a media velocidad`],
[`noAbilities: this.serveLock || !!bt.racket || !!bt.remateLanding ||`, `noAbilities: this.serveLock || !!bt.racket || bt.ch.pickingUp || !!bt.remateLanding ||`],
[`s.vx > 0 && this.bot.stun <= 0 && !this.bot.racket && !this.bot.remateLanding && !this.tut.botReturnScripted()) {`, `s.vx > 0 && this.bot.stun <= 0 && !this.bot.racket && !this.bot.ch.pickingUp && !this.bot.remateLanding && !this.tut.botReturnScripted()) { // (cambio 985) no golpea a mitad de la recogida`],
[`    const maxSp = PLAYER_SPEED * (1 + this.passiveAgility) *`, `    // (cambio 985, usuario) recogiendo la raqueta: a media velocidad
    const maxSp = (pl.ch.pickingUp ? 0.5 : 1) * PLAYER_SPEED * (1 + this.passiveAgility) *`]]);
