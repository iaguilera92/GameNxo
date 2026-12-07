import { readFileSync, writeFileSync } from 'node:fs';
const root = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
function edit(file, pairs) {
  const p = root + file;
  let s = readFileSync(p, 'utf8');
  const crlf = s.includes('\r\n');
  s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: ${n} coincidencias de\n${a.slice(0, 160)}`);
    s = s.replace(a, () => b);
  }
  writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
  console.log('ok', file);
}

edit('scenes/MatchScene.ts', [
  // importaciones
  [`import Phaser from 'phaser';
import { setErrorSink } from '../debug/errorGuard';`, `import Phaser from 'phaser';
import { setErrorSink } from '../debug/errorGuard';
import { EVENTOS, eventoMap, type EventoMapId } from '../domain/eventosConfig';
import { EventosRun, type LavaStep } from '../logic/eventos/EventosRun';
import { LavaFx } from '../fx/LavaFx';
import { EventosHud } from '../ui/EventosHud';`],
  // campos y métodos de EVENTOS (junto a init)
  [`  private skinSwapping = false; // reinicio por el botón de cambio de personaje (el personaje original no vuelve todavía)
  init(data: {`, `  private skinSwapping = false; // reinicio por el botón de cambio de personaje (el personaje original no vuelve todavía)

  // ---------------------------------------------------------------- EVENTOS (08-12-2026, usuario: tiebreak con dificultades extra, botón TORNEO)
  /** mapa de EVENTOS de este partido (null = partido normal). Solo contra el bot: online y 2v2 no lo llevan */
  private evMap: EventoMapId | null = null;
  private ev: EventosRun | null = null;
  private evFx: LavaFx | null = null;
  private evHud: EventosHud | null = null;
  /** tipo de tu último saque (el reto se cumple cuando bota dentro del cuadro) */
  private evServeKind: ServeKind | null = null;

  /** ¿Un DEFENSIVO (o un salto / desaparición) mueve a \`a\`? Entonces la lava no le afecta: la esquiva (domain/eventosConfig.ts lava.defensiveDodges). */
  private evImmune(a: Actor): boolean {
    if (a.vanished || (a.lift ?? 0) > 0 || a.warp < 1 || a.launched) return true;
    if (a === this.player) return this.dashRun !== null || this.dashHit !== null || this.shadowRun !== null;
    return this.botDashFx !== null || (!!this.netBotFly && (this.netBotFly.actor ?? this.bot) === a);
  }

  /** Avanza la lava (una vez por fotograma) y la aplica a TU jugador. Devuelve el multiplicador de tu velocidad máxima. */
  private evPlayerLava(dt: number): number {
    const ev = this.ev;
    if (!ev?.lava) return 1;
    const live = this.phase === 'rally' && !this.serving;
    const fe = ev.field.tick(dt * 1000, live);
    if (fe.warned) uiSound(this, 'duel-tick'); // AVISO: ninguna lava se enciende sin él
    if (fe.ignited) sfx(this, 'impacto-ulti-fuego', 0.22);
    if (!live) return 1;
    const pl = this.player;
    const r = ev.step('player', pl.x, pl.y, this.evImmune(pl), this.time.now);
    this.evApply(pl, r);
    return r.speedMult;
  }

  /** La lava sobre el BOT (las mismas reglas que tú): multiplicador de su velocidad en este paso. */
  private evBotLava(): number {
    const ev = this.ev;
    if (!ev?.lava || this.phase !== 'rally' || this.serving) return 1;
    const bt = this.bot;
    const r = ev.step('bot', bt.x, bt.y, this.evImmune(bt), this.time.now);
    this.evApply(bt, r);
    return r.speedMult;
  }

  private evApply(a: Actor, r: LavaStep) {
    if (r.burned) {
      this.evFx?.burnPuff(a.x, a.y);
      const h = this.headPos(a);
      this.popText(h.x, h.y - 10, '¡QUEMA!', '#ff8a3d', 26);
    }
    if (r.stunMs > 0) {
      a.stun = Math.max(a.stun, r.stunMs / 1000);
      a.softUntil = this.time.now + r.stunMs; // un tropiezo: sin estrellas
      if (a === this.player) {
        stopMotion(this.motion);
        this.stopCharge();
      }
    }
  }

  /** Dibujo de la lava y avisos de retos (cada fotograma, después de colocar a los personajes). */
  private evFrame(dt: number) {
    if (!this.ev) return;
    this.evFx?.render(this.ev.field, dt);
    this.evHud?.tick();
  }

  /** Tu golpe (playerHit): los retos de golpes. */
  private evPlayerHit(o: { kind: string; charged: boolean; grade?: string; volley: boolean; remate: boolean; superSmash: boolean; power: boolean; inferno: boolean }) {
    const ev = this.ev;
    if (!ev) return;
    ev.playerHit();
    if (o.charged && (o.grade === 'good' || o.grade === 'perfect')) ev.mark('chargedTimed');
    if (!o.power && o.kind === 'lob') ev.mark('lob');
    if (!o.power && o.kind === 'side') ev.mark('side');
    if (!o.power && o.kind === 'drop') ev.mark('drop');
    if (!o.power && o.volley) ev.mark('volley');
    if (o.remate) ev.mark('remate');
    if (o.superSmash) ev.mark('superSmash');
    if (o.power && !o.inferno) ev.mark('special');
    if (o.inferno) ev.mark('ulti');
  }

  init(data: {`],
  [`guide?: GuidedMatch; intro2v2?: boolean }) {`, `guide?: GuidedMatch; intro2v2?: boolean; eventos?: EventoMapId }) {`],
  [`    this.initData = data ?? {};
    this.guide = !isDevMode() && !data?.net && !data?.mode ? data?.guide : undefined;
    this.tutorial = isTutorialMatch(getPlayer().level, isDevMode(), !!data?.net);`, `    this.initData = data ?? {};
    // (08-12-2026, usuario) EVENTOS: solo 1v1 contra el bot; sin tutorial ni guía (se juegan todas las mecánicas tal cual)
    this.evMap = !data?.net && !data?.mode ? eventoMap(data?.eventos)?.id ?? null : null;
    this.ev = null;
    this.evFx = null;
    this.evHud = null;
    this.evServeKind = null;
    this.guide = !isDevMode() && !data?.net && !data?.mode && !this.evMap ? data?.guide : undefined;
    this.tutorial = !this.evMap && isTutorialMatch(getPlayer().level, isDevMode(), !!data?.net);`],
  [`    this.rivalLevel = data?.rivalLevel ?? rivalLevelFor(getProfile().level);`, `    this.rivalLevel = data?.rivalLevel ?? (this.evMap ? EVENTOS.rivalLevel : null) ?? rivalLevelFor(getProfile().level);`],
  [`    this.score = new Score(shortMatch, this.intro2v2);`, `    // (08-12-2026, usuario) EVENTOS: un TIEBREAK (domain/eventosConfig.ts)
    this.score = this.evMap ? new Score(true, false, EVENTOS.tiebreak) : new Score(shortMatch, this.intro2v2);`],
  [`    this.drawCourt();
`, `    this.drawCourt();
    // (08-12-2026) EVENTOS: la lava va sobre la cancha (bajo los personajes) y la ficha de RETOS
    if (this.evMap) {
      this.ev = new EventosRun(this.evMap);
      this.evFx = this.ev.lava ? new LavaFx(this) : null;
      this.evHud = new EventosHud(this, this.ev);
    }
`],
  [`    this.testBtn.setPosition(W - 46, 374); // PRUEBA, bajo AUTO`, `    this.testBtn.setPosition(W - 46, 374); // PRUEBA, bajo AUTO
    this.evHud?.setPosition(74, 150); // (08-12-2026) EVENTOS: RETOS n/m, frente a Rendirse`],
  [`      shortMatch: this.score.shortMatch,
    });`, `      shortMatch: this.score.shortMatch,
      tiebreakTo: this.score.tiebreak?.points,
    });`],
  [`    this.placeForServe();
    this.phase = 'serve';`, `    this.placeForServe();
    this.phase = 'serve';
    {
      // (08-12-2026) EVENTOS: punto nuevo, sin lava (los charcos no salen cerca de quien saca)
      const sa = this.srvActor();
      this.ev?.pointStart({ x: sa.x, y: sa.y });
      this.evServeKind = null;
    }`],
  [`(this.zone.active('player') ? ZONE.speedMult * this.zoneStatMultiplier('player', 'speed') : 1);
    const inertia`, `(this.zone.active('player') ? ZONE.speedMult * this.zoneStatMultiplier('player', 'speed') : 1) * this.evPlayerLava(dt); // (08-12-2026) EVENTOS: la lava frena
    const inertia`],
  [`      if (this.zone.active('bot')) this.ai.speed = aiSpeed * ZONE.speedMult * this.zoneStatMultiplier('bot', 'speed');`, `      if (this.zone.active('bot')) this.ai.speed = aiSpeed * ZONE.speedMult * this.zoneStatMultiplier('bot', 'speed');
      this.ai.speed *= this.evBotLava(); // (08-12-2026) EVENTOS: la lava frena también al bot (se restaura tras el paso)`],
  [`    this.renderActors();
    this.updateSmashGlow();`, `    this.renderActors();
    this.evFrame(realDt);
    this.updateSmashGlow();`],
  [`    if (who === 'player' && kind === 'spin') this.tutMission('tSpinServe'); // (24-11-2026) misión del tutorial`, `    if (who === 'player' && kind === 'spin') this.tutMission('tSpinServe'); // (24-11-2026) misión del tutorial
    if (who === 'player' && !this.allyServes) this.evServeKind = kind; // (08-12-2026) EVENTOS: el reto se cumple al botar en el cuadro`],
  [`      if (this.inServiceBox(s.x, s.y)) {
        this.serving = false;`, `      if (this.inServiceBox(s.x, s.y)) {
        if (this.lastHitter === 'player' && this.evServeKind) this.ev?.mark(this.evServeKind === 'spin' ? 'serveSpin' : 'serveNormal');
        this.serving = false;`],
  [`    this.recordHit('player', forced || !!this.dashHit || !!this.dashRun);`, `    this.recordHit('player', forced || !!this.dashHit || !!this.dashRun);
    this.evPlayerHit({ kind, charged, grade: timed?.grade, volley, remate, superSmash: superHit || !!rs?.perfect, power, inferno }); // (08-12-2026) EVENTOS`],
  [`    this.tutMission('tDive'); // (24-11-2026) misión del tutorial: estirada`, `    this.tutMission('tDive'); // (24-11-2026) misión del tutorial: estirada
    if (!normalReturn) this.ev?.mark('dive');`],
  [`    this.comboArmed = kind;
    this.comboAgilityDive = kind === 'agility';`, `    this.comboArmed = kind;
    this.comboAgilityDive = kind === 'agility';
    this.ev?.mark('combo'); // (08-12-2026) EVENTOS`],
  [`    b.stun = stunMs / 1000;
    if (kind === 'smash' && !(this.lesson`, `    b.stun = stunMs / 1000;
    if (!blocked) this.ev?.mark('stun'); // (08-12-2026) EVENTOS: tu ESPECIAL / ULTI lo aturdió
    if (kind === 'smash' && !(this.lesson`],
  [`    const ok = this.activateDash();
    if (!ok && !guided`, `    const ok = this.activateDash();
    if (ok) this.ev?.mark('defensive');
    if (!ok && !guided`],
  [`    this.diag?.log('point', { w, reason, score: \`\${this.score.points.join('-')} / \${this.score.games.join('-')}\` });`, `    this.diag?.log('point', { w, reason, score: \`\${this.score.points.join('-')} / \${this.score.games.join('-')}\` });
    this.ev?.point(w, reason, this.lastHitter); // (08-12-2026) EVENTOS: Drop Shot 0 y errores para el resumen`],
  [`    if (this.guide !== 'first' && !this.tutMissions) {
      const rivalLaunched`, `    if (this.guide !== 'first' && !this.tutMissions && !this.ev) { // (08-12-2026) EVENTOS: sin misiones (no dan monedas)
      const rivalLaunched`],
  [`        missions: [...this.missions.done], // (23-11-2026, usuario) también en el 2v2: sección ADICIONALES al final del resultado`, `        // (08-12-2026, usuario) EVENTOS: sin misiones; el resumen de retos y errores
        ...(this.ev ? { eventos: { map: this.ev.map, summary: this.ev.summary(), ambiente: this.ambienteKey } } : { missions: [...this.missions.done] }), // (23-11-2026, usuario) también en el 2v2: sección ADICIONALES al final del resultado`],
]);
