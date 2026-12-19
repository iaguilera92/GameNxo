/**
 * TEMA: el 2v2 en red: quién saca (net2ServerIsHost), a qué actor va cada mensaje (net2Actor, net2Index, net2Tag), aplicar
 * acciones y golpes del otro teléfono (net2ApplyAction, net2ApplyHit, net2Lunge, net2Dash, net2Defensive, net2Remate,
 * net2YieldCine), el estado y el ancla (net2OnState, net2Anchor, net2Tick), los bots que manda el host (net2SendBots) y el compañero
 * que se va / vuelve / pasa a host (net2MateAway, net2Promoted, net2MateBack). Movido tal cual desde MatchScene.ts.
 * NO HACE: la conexión (NetLinkCtl.ts), la red 1v1 (NetRivalCtl.ts, NetRemotePowersCtl.ts), el 2v2 sin red (doubles/DoublesCtl.ts).
 * ESTADO PROPIO (private): ninguno del saque (el orden sale de MatchNet.serveOrder). Siguen en la escena: net2, net2host, net2Rem, net2BotSend, net2MateArmed, net2MateEl…
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): net2MateArmed, mateRemating (REMATE de un humano remoto en curso: compañero o, desde el 19-12-2026, rival).
 * ESCRIBE COMPARTIDO: los actores del 2v2 (aliado remoto, rivales), la pelota al llegar un golpe, m.state, m.shot, m.allyRemote.
 * LEE: m.net, m.ally, m.rivalActors, m.ball, m.phase.
 * ETAPA del cuadro: rival y apoyo (net2Tick), enviar (net2SendBots). CICLO: todo el partido 2v2 en red.
 * CASOS: usuario ✔ (su compañero remoto) · rival bot ✔ (bots del host) · rival online ✔ (2v2).
 * (19-12-2026) 2v2 de hasta 4 humanos (puestos: MatchNet.seat). DUEÑO ÚNICO de: rivalRemote (host: qué rival lo juega un humano). Decide
 * quién saca de cada equipo (net2ServerSeat, net2IServe, net2LeaderServes / net2AmLeader para la formación, net2RivalServeIdx) y, en el
 * host, qué deja de simular (botRemote / rivalIsRemote: ni cerebro, ni golpe, ni saque para el rival humano: llegan por la red).
 * Etapa 2 (19-12-2026): los poderes contra un rival humano los juzga SU teléfono (playerImpact, como el invitado de siempre) y avisa
 * ('stunned', 'racket', 'sky-launch' -> el anfitrión da el punto); el host no recoge su raqueta. DUEÑO ÚNICO también de awaySeats (quién
 * falta, en los teléfonos que no son anfitrión: MATE_AWAY / MATE_BACK llegan a todos; peerAway rejuega si sacaba). ME GUSTA por puesto
 * (net2LikeIds: 's0'..'s3').
 */
import type { MatchScene } from '../../MatchScene';
import { PLAYER_SPEED } from '../../../config';
import { type ShotKind } from '../../../objects/Ball';
import { MatchNet } from '../../../net/MatchNet';
import { METEOR_PREP, applySuperJump, meteorPose, meteorTakeoff, meteorTrail } from '../../../fx/meteorFx';
import { VIEW, project } from '../../../view/projection';
import { REMATE } from '../../../logic/LobSmash';
import { type SmashPower, isSmashPower } from '../../../domain/smashPowers';
import { infernoElementFor, infernoImpactFx, infernoShake, infernoSound, type InfernoElement } from '../../../fx/InfernoFx';
import { isInfernoPower, isLegendaryInferno } from '../../../domain/infernoPowers';
import { type ActionMsg, type HitMsg, type ScoreMsg, type StateMsg } from '../../../net/protocol';
import { showSideNotice } from '../../../fx/sideNotice';
import { MOTION } from '../../../logic/PlayerMotion';
import * as defFx from '../../../fx/defensiveFx';
import { attachFireWings, wingsTakeoff } from '../../../fx/fireWings';
import { dashSfx, sfx } from '../../../fx/sfx';
import { SPECIAL_IMPACT_HOLD_MS, SPECIAL_HOLD_FRAME, clamp } from '../constants';
import { type Actor } from '../types';

/** (18-12-2026) tope de la espera del REMATE del compañero (su aro dura ~2 s en cámara lenta) */
const MATE_REMATE_MAX_MS = 2600;

export class Net2Ctl {
  constructor(private readonly m: MatchScene) {}
  private _net2MateArmed = false;
  /** 2v2 online: el COMPAÑERO tiene su ESPECIAL armado (su mismo brillo leve, con el color de su poder) */
  get net2MateArmed() { return this._net2MateArmed; }
  setNet2MateArmed(v: typeof this._net2MateArmed) { this._net2MateArmed = v; }
  /**
   * (18-12-2026, log 2v2: "iba a hacer un SUPER SMASH y golpeó mi compañero") REMATE del compañero en curso: en su teléfono la pelota va en
   * cámara lenta y aquí seguía a velocidad normal, así que este jugador llegaba antes y le pegaba. Mientras dure: aquí la pelota espera
   * (BallFlightCtl) y no le pegas (HitsCtl). Se suelta con su remate-end, con su golpe o a los MATE_REMATE_MAX_MS.
   */
  private _mateRemateUntil = 0;
  get mateRemating() { return this.m.phase === 'rally' && performance.now() < this._mateRemateUntil; }
  /** 2v2 online: ¿saca el anfitrión cuando le toca al equipo A? (el orden de saque, net2ServerSeat) */
  net2ServerIsHost(): boolean {
    return this.net2ServerSeat(0) === this.hostSeatNow();
  }
  /** puesto del anfitrión visto desde este teléfono */
  private hostSeatNow(): number {
    const net = this.m.net!;
    return this.m.net2host ? net.seat : net.hostSeat;
  }

  // ---------------------------------------------------------------- (19-12-2026) 2v2 de hasta 4 humanos
  /** host: rivalActors[0 / 1] lo juega un humano conectado (equipo B). En los demás teléfonos no se usa (allí todo lo de otros llega por red) */
  private _rivalRemote: [boolean, boolean] = [false, false];
  /** (19-12-2026) puestos humanos que no están (se cortaron, se rindieron o no cargaron): los mueve el anfitrión. Lo usan los que no son anfitrión */
  private _awaySeats = new Set<number>();
  get rivalRemote(): readonly boolean[] { return this._rivalRemote; }
  /** al armar el partido: qué rivales son humanos (según los puestos del emparejamiento) */
  net2SetupSeats() {
    const net = this.m.net;
    if (!net || !this.m.net2) {
      this._rivalRemote = [false, false];
      return;
    }
    const [a, b] = MatchNet.rivalSeats(net.seat);
    this._rivalRemote = [net.humanSeat(a), net.humanSeat(b)];
    this._awaySeats.clear();
  }
  /** host: ¿el rival `a` lo mueve un humano por la red? (entonces aquí no se simula: ni cerebro, ni golpe, ni saque) */
  rivalIsRemote(a: Actor | null | undefined): boolean {
    if (!a || !this.m.net2host) return false;
    const i = this.m.rivalActors.indexOf(a);
    return i >= 0 && this._rivalRemote[i];
  }
  /** host: el rival activo (m.bot) es un humano remoto */
  get botRemote(): boolean {
    return this.rivalIsRemote(this.m.bot);
  }
  /** soy del equipo B (puestos 2 y 3): veo la cancha espejada y el anfitrión es mi rival */
  private get teamB(): boolean {
    return !!this.m.net?.teamB;
  }
  /**
   * (19-12-2026) ME GUSTA del 2v2 online: ids por PUESTO ('s0'..'s3'), iguales en los 4 teléfonos (antes 'host' / 'guest' / 'b1' / 'b2', que
   * con 4 humanos cambiaban de teléfono a teléfono). bots = los puestos que mueve el anfitrión (sin humano o de quien se fue): solo él los da
   */
  net2LikeIds(): { ids: { me: string; ally: string; r1: string; r2: string }; bots: string[] } | null {
    const net = this.m.net;
    if (!net) return null;
    const id = (seat: number) => `s${seat}`;
    const [s1, s2] = MatchNet.rivalSeats(net.seat);
    const r1First = this.m.rivalActors.indexOf(this.m.bot) !== 1;
    const bots = !this.m.net2host ? [] : [...(this.m.allyRemote ? [] : [id(net.seat ^ 1)]), ...[s1, s2].filter((_, i) => !this._rivalRemote[i]).map(id)];
    return { ids: { me: id(net.seat), ally: id(net.seat ^ 1), r1: id(r1First ? s1 : s2), r2: id(r1First ? s2 : s1) }, bots };
  }
  /**
   * puesto que saca del equipo A (0) o B (1) cuando le toca a ese equipo. (19-12-2026, usuario) ORDEN FIJO al azar por sala, uno y uno
   * (MatchNet.serveOrder, p. ej. 1 → 3 → 2 → 4): los equipos se alternan por juego (Score.serverOffset = el equipo que empieza) y, dentro del
   * equipo, sus dos jugadores también (cada vez que le vuelve a tocar, el otro). Antes el equipo A se sorteaba en cada juego (uno podía sacar
   * varias veces seguidas) y el B iba fijo. El compañero del anfitrión que no está no saca (el bot aliado no saca): saca el anfitrión; un puesto
   * del equipo B que no está lo saca su bot (del anfitrión), como siempre.
   */
  net2ServerSeat(team: 0 | 1): number {
    const net = this.m.net!;
    const mine = net.serveOrder.filter((s) => (s >= 2 ? 1 : 0) === team);
    const seat = mine[Math.floor(this.m.score.gameIndex / 2) % 2];
    if (team === 1) return seat;
    const hs = this.hostSeatNow();
    const mateAway = this.m.net2host ? !this.m.allyRemote : this._awaySeats.has(hs ^ 1);
    return seat !== hs && mateAway ? hs : seat;
  }
  /** ¿saco yo cuando le toca a mi equipo? */
  net2IServe(): boolean {
    return this.net2ServerSeat(this.teamB ? 1 : 0) === this.m.net!.seat;
  }
  /** formación del saque: el "líder" de mi equipo es el anfitrión (equipo A) o el puesto 2 (equipo B); su lado fijo es el de y > centro */
  net2AmLeader(): boolean {
    return this.teamB ? this.m.net!.seat === 2 : this.m.net2host;
  }
  /** ¿saca el líder de mi equipo? */
  net2LeaderServes(): boolean {
    return this.teamB ? this.net2ServerSeat(1) === 2 : this.net2ServerIsHost();
  }
  /** qué rival saca cuando le toca al otro equipo (índice de rivalActors; el orden de saque, en todos los teléfonos) o null fuera del 2v2 online */
  net2RivalServeIdx(): number | null {
    if (!this.m.net2 || !this.m.net) return null;
    return this.net2ServerSeat(this.teamB ? 0 : 1) === MatchNet.rivalSeats(this.m.net.seat)[0] ? 0 : 1;
  }
  /** el que saca ahora es de OTRO teléfono (su lanzamiento llega por la red: 'toss', 'catch', 'serve-swing') */
  net2ServerRemote(): boolean {
    if (this.m.server === 'player') return !this.net2IServe();
    return this.m.net2host ? this.botRemote : true;
  }

  // ---------------------------------------------------------------- 2v2 ONLINE (2 humanos del mismo equipo vs 2 bots del host)
  /** el actor de la pareja remota: 0 = el otro humano; 1 y 2 = los bots rivales (el host los simula) */
  net2Actor(k: number): Actor | null {
    return k === 0 ? this.m.ally : (this.m.rivalActors[k - 1] ?? null);
  }

  /** índice de un actor para los avisos del 2v2: 0 = el otro humano, 1 y 2 = los bots del host; -1 si no es de la pareja */
  net2Index(a: Actor): number {
    if (a === this.m.ally) return 0;
    const i = this.m.rivalActors.indexOf(a);
    return i >= 0 ? i + 1 : -1;
  }

  /**
   * ¿Este teléfono avisa de lo que le pasa a `a` (aturdido, raqueta, estrellas)? Devuelve el dato `a` que lleva el aviso
   * (vacío = es mi jugador) o null si no lo anuncia este teléfono (1v1 contra bot, el aliado remoto, los bots vistos desde el invitado).
   */
  net2Tag(a: Actor): { a?: number } | null {
    if (!this.m.net) return null;
    if (a === this.m.player) return {};
    if (this.m.net2host) {
      const i = this.m.rivalActors.indexOf(a);
      if (i >= 0) return { a: i + 1 };
    }
    return null;
  }

  /**
   * 2v2 ONLINE: avisos de habilidades del compañero (data.a = 0) o de un bot del host (data.a = 1 / 2). Las cinemáticas
   * congelan este teléfono el mismo tiempo (como en el 1v1); aturdido, raqueta y estrellas se ven igual que allí.
   */
  net2ApplyAction(m: ActionMsg) {
    if (m.kind !== 'ping' && m.kind !== 'pong') this.m.wdTouch();
    // el compañero (que saca) se quedó sin tiempo para sacar: falta, y la juzgo yo (host) como si fuera mía
    if (m.kind === 'serve-timeout') {
      if (this.m.net2host && this.net2ServerRemote() && (this.m.phase === 'serve' || this.m.phase === 'toss')) this.m.serveFlow.tossFault(); // (19-12-2026) o el rival humano que saca
      return;
    }
    const k = Number(m.data?.a) || 0;
    const actor = this.net2Actor(k);
    if (!actor || this.m.phase === 'over') return;
    if (m.kind === 'combo-pause' || m.kind === 'precision-aim') {
      this.m.remoteComboCtl.netRemoteComboPause(actor, m.data?.ms);
    } else if (m.kind === 'combo-ready') {
      this.m.starGlow(actor); // su COMBO está listo: su brillo de estrella
    } else if (m.kind === 'bump') {
      this.m.zoneCtl.netRemoteBump(actor, m.data);
    } else if (m.kind === 'smash-armed') {
      if (isSmashPower(m.data?.element)) this.m.netRivalSmashEl = m.data.element;
      // el compañero armó su ESPECIAL: su brillo leve, con el color de su poder (updateSmashGlow)
      if (actor === this.m.ally) {
        this._net2MateArmed = true;
        this.m.net2MateEl = isSmashPower(m.data?.element) ? m.data.element : 'fire';
      }
    } else if (m.kind === 'smash-disarmed') {
      if (actor === this.m.ally) this._net2MateArmed = false;
    } else if (m.kind === 'emote') {
      // emote del compañero: su globo, con SU cara
      this.m.emotes.showRemote(String(m.data?.kind ?? ''), () => this.m.headPos(actor), typeof m.data?.skin === 'string' ? m.data.skin : this.m.skinOf(actor));
    } else if (m.kind === 'lunge') {
      this.net2Lunge(actor, m.data);
    } else if (m.kind === 'sprint-start' || m.kind === 'sprint-end') {
      this.net2Dash(actor, k, m.kind === 'sprint-start', m.data);
    } else if (m.kind === 'defensive') {
      this.net2Defensive(actor, m.data);
    } else if (m.kind === 'remate-start' || m.kind === 'remate-end') {
      this.net2Remate(actor, m.kind === 'remate-start', m.data);
    } else if (m.kind === 'smash-cine') {
      if (actor === this.m.ally) this._net2MateArmed = false;
      this.net2YieldCine();
      this.m.asBot(actor, () => this.m.netRemotePowers.netRemoteSmashCine(m.data));
    } else if (m.kind === 'inferno-cine') {
      const power = m.data?.power;
      if (isInfernoPower(power)) {
        // (18-12-2026) ULTI LEGENDARIA del compañero: su guion con semilla (los bots no la usan)
        // (19-12-2026, log de la prueba con 4) también la de un RIVAL humano: antes se ignoraba, ese equipo seguía jugando 5 s solo y
        // al llegar el golpe todos "saltaban"
        if (isLegendaryInferno(power)) {
          const rival = actor !== this.m.ally;
          if (rival && !this.m.net?.humanSeat(this.m.net.seatOfActor(this.net2Index(actor)))) return;
          this.net2YieldCine();
          this.m.infernoCtl.netRivalInferno = power;
          this.m.legendCtl.net2RemoteLegend(actor, m.data, rival);
          return;
        }
        this.m.infernoCtl.netRivalInferno = power;
      }
      this.net2YieldCine();
      // sin ULTI contra ULTI: la del compañero bloquea a los bots y la de un bot, a los humanos
      if (actor === this.m.ally) this.m.ultiCtl.ultiStart('player', this.m.bot);
      else this.m.ultiCtl.ultiStart('bot', this.m.player);
      this.m.asBot(actor, () => this.m.netRemotePowers.netRemoteInfernoCine(m.data));
    } else if (m.kind === 'stunned') {
      this.m.asBot(actor, () => this.m.netRemotePowers.netBotStunned(Number(m.data?.ms), m.data?.kind, m.data?.resist === true, m.data?.block === true));
    } else if (m.kind === 'racket') {
      this.m.asBot(actor, () => this.m.netRemotePowers.netRemoteRacket(m.data));
    } else if (m.kind === 'sky-launch') {
      this.m.skyCtl.skyLaunch(actor, true);
      // el compañero salió volando: el punto es del rival y lo decide el host (el invitado no juzga)
      if (this.m.net2host && actor === this.m.ally) this.m.pointsCtl.pointTo('bot', '¡BUEN PUNTO!', '#ffd23f');
      // (19-12-2026) un rival HUMANO salió volando (lo juzgó su teléfono): el punto es de mi equipo, y lo da el anfitrión
      else if (this.rivalIsRemote(actor)) this.m.pointsCtl.pointTo('player', '¡BUEN PUNTO!', '#ffd23f');
    }
  }

  /*
   * 2v2 ONLINE: ACCIONES del compañero vistas en este teléfono. En el 2v2 NADA se espeja y su posición ya llega por sus
   * estados (net2Tick, suavizada): aquí solo se pone su ANIMACIÓN y los EFECTOS de la acción (como los ve él), sin mover su personaje.
   * TIEMPO LENTO sigue bloqueado en el 2v2 online.
   */
  /** ESTIRADA: el clip de la estirada hacia su lado (sin espejo) y el polvo */
  net2Lunge(a: Actor, d: ActionMsg['data']) {
    if (this.m.phase !== 'rally') return;
    const side = Math.sign(Number(d?.side) || 1) || 1;
    a.ch.facing = side;
    if (!a.ch.lunge(side)) a.ch.swing();
    this.m.hitFxCtl.dustFx(a.x, a.y);
  }

  /** DEFENSIVO de carrera (DASH): sprint con el destello y el sonido de su poder, con el mismo retraso que su posición */
  net2Dash(a: Actor, k: number, on: boolean, d: ActionMsg['data']) {
    const delay = this.m.net2Rem[k]?.interp.delayMs ?? 0;
    const el: SmashPower = isSmashPower(d?.element) ? d.element : 'fire';
    const dirX = Number(d?.dirX) || 0;
    this.m.time.delayedCall(delay, () => {
      if (!a.ch.active) return;
      if (!on) return void a.ch.setSprint(false, 0, true);
      if (this.m.phase !== 'rally') return;
      a.ch.setSprint(true, dirX);
      const p = project(a.x, a.y);
      this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, a.ch.depth);
      sfx(this.m, dashSfx(el));
      // burst ya incluye polvo de arranque.
      const h = this.m.headPos(a);
      this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    });
  }

  /**
   * Los otros DEFENSIVOS (DESTELLO, teletransporte, RELÁMPAGO, SOMBRA, SUPERSALTO, VOLTERETA, PATINAJE): sus efectos de salida y de llegada, a sus
   * tiempos. Su recorrido lo dibujan sus estados (llega a donde llegó él).
   */
  net2Defensive(a: Actor, d: ActionMsg['data']) {
    if (!d || this.m.phase === 'over' || d.kind === 'slowmo' || d.kind === 'perro') return; // (EMBESTIDA: aún no en 2v2 online)
    if (d.kind === 'flash') {
      this.net2YieldCine();
      this.m.samuraiCtl.netRemoteFlash(a, d);
      return;
    }
    const from = this.m.netRemotePowers.netBotPos(d.x, d.y);
    const to = this.m.netRemotePowers.netBotPos(d.tx, d.ty);
    if (!from || !to) return;
    const h = this.m.headPos(a);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    const pf = project(from.x, from.y);
    const pt = project(to.x, to.y);
    const k = pf.s * VIEW.CHAR_K;
    if (d.kind === 'blink' || d.kind === 'warp' || d.kind === 'lightning') {
      // portal / destello en la salida; en la llegada, otro portal cuando reaparece
      const blink = d.kind === 'blink';
      const light = d.kind === 'lightning';
      const col = blink ? 0x45d9ff : light ? 0x4aa8ff : undefined;
      const glow = blink ? 0xd9f7ff : light ? 0xcfe8ff : undefined;
      const out = clamp(Number(d.out) || 120, 20, 600) + (light ? clamp(Number(d.chg) || 160, 30, 600) : 0);
      const inn = clamp(Number(d.in) || 120, 30, 600);
      if (blink || light) {
        this.m.dashFx.burst(pf.sx, pf.sy, k, a.ch.depth, col);
        this.m.dashFx.streak(pf.sx, pf.sy - 70 * k, pt.sx, pt.sy - 70 * k, k, a.ch.depth);
        sfx(this.m, 'dash-destello');
      }
      this.m.userDef.portalFx(from.x, from.y, col, glow);
      this.m.tweens.killTweensOf(a);
      a.squat = undefined;
      this.m.tweens.add({
        targets: a,
        warp: 0,
        duration: out,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.m.userDef.portalFx(to.x, to.y, col, glow);
          this.m.tweens.add({ targets: a, warp: 1, duration: inn, ease: 'Back.easeOut' });
        },
      });
      return;
    }
    if (d.kind === 'shadow' || d.kind === 'skate') {
      this.m.dashFx.burst(pf.sx, pf.sy, k, a.ch.depth);
      sfx(this.m, d.kind === 'shadow' ? 'dash-shadow' : 'dash-destello', d.kind === 'shadow' ? 1 : 0.7);
      a.ch.setSprint(true, Math.sign(to.y - from.y) || 1);
      this.m.time.delayedCall(clamp(Number(d.ms) || 300, 150, 1000), () => a.ch.active && a.ch.setSprint(false, 0, true));
      return;
    }
    if (d.kind === 'jump') {
      // SUPERSALTO: despegue con polvo y el salto (altura) durante su vuelo
      this.m.hitFxCtl.dustFx(a.x, a.y);
      this.m.userDef.takeoffSquash(a);
      if (d.kind === 'jump') this.m.userDef.jumpTakeoffFx(a.x, a.y);
      sfx(this.m, 'dash-jump');
      const ms = clamp(Number(d.ms) || 300, 150, 1000);
      this.m.tweens.add({ targets: a, lift: 70, duration: ms / 2, yoyo: true, ease: 'Sine.easeOut', onComplete: () => (a.lift = 0) });
    }
    if (d.kind === 'meteor') {
      // METEORO del compañero / rival 2v2: despegue de fuego, sube alto y cae con la explosión (su recorrido llega por los estados)
      // con `prep`: antes, en el suelo, los cuadros 1 y 2 de golpes-8 (como en su teléfono); despega con el 4
      const prepMs = clamp(Number(d.prep) || 0, 0, 1000);
      const prepping = prepMs > 0 && a.ch.rematePose(0);
      if (prepping) this.m.time.delayedCall(Math.min(prepMs, METEOR_PREP.f1 * 1000), () => a.ch.active && a.ch.rematePose(1));
      else {
        meteorTakeoff(this.m, a.x, a.y);
        sfx(this.m, 'jump-super-smash', 0.55); // el sonido del salto del SUPER SMASH
      }
      const ms = clamp(Number(d.ms) || 600, 150, 1000);
      const st = { k: 0 };
      const jump = { f: 0 }; // los cuadros del salto del SUPER SMASH
      this.m.tweens.add({
        targets: st, k: 1, duration: ms, ease: 'Linear', delay: prepping ? prepMs : 0,
        onStart: () => {
          if (!prepping) return;
          meteorTakeoff(this.m, a.x, a.y);
          sfx(this.m, 'jump-super-smash', 0.55);
        },
        onUpdate: () => {
          const po = meteorPose({ x: 0, y: 0 }, { x: 0, y: 0 }, st.k);
          a.lift = po.lift * 0.6;
          applySuperJump(a.ch, st.k, jump);
          meteorTrail(this.m, a.x, a.y, a.lift, a.ch.depth, po.falling);
        },
        onComplete: () => {
          a.lift = 0;
          a.ch.releaseRemate();
          if (this.m.phase !== 'over') this.m.meteorCtl.meteorLandFx(a.x, a.y, false, a);
        },
      });
    }
    if (d.kind === 'wings') {
      // ALAS DE FUEGO del compañero / rival 2v2: despegue de fuego, alas durante el vuelo y caída con explosión
      wingsTakeoff(this.m, a.x, a.y);
      sfx(this.m, 'jump-super-smash', 0.55); // el sonido del salto del SUPER SMASH
      const ms = clamp(Number(d.ms) || 400, 150, 1000);
      attachFireWings(this.m, a.ch, ms + 60, a === this.m.ally || a === this.m.player); // tu compañero va de espaldas: alas delante
      // los cuadros del salto del SUPER SMASH durante el vuelo
      const jump = { f: 0 };
      this.m.tweens.addCounter({ from: 0, to: 1, duration: ms, onUpdate: (tw) => applySuperJump(a.ch, tw.getValue() ?? 0, jump) });
      this.m.tweens.add({
        targets: a, lift: 95, duration: ms / 2, yoyo: true, ease: 'Sine.easeOut', onComplete: () => {
          a.lift = 0;
          a.ch.releaseRemate();
          if (this.m.phase !== 'over') this.m.userDef.wingsLandFx(a.x, a.y, false, a);
        }
      });
    }
  }

  /** REMATE del globo del compañero: raqueta arriba y su salto hasta el contacto; al terminar, vuelve al suelo (sin cámara lenta aquí) */
  net2Remate(a: Actor, on: boolean, d: ActionMsg['data']) {
    if (a !== this.m.ally) {
      // (19-12-2026, log 2v2 con 4: "usé el SUPER SMASH y cuando salté, aún sin golpear, terminó el punto") REMATE de un RIVAL humano: en su
      // teléfono la pelota va en cámara lenta y aquí seguía a velocidad normal, botaba y el anfitrión daba el punto antes de que llegara su
      // golpe. Ahora la pelota espera aquí también (como con el compañero). Al terminar bien, su golpe viene detrás: espera 400 ms más
      const good = d?.grade === 'perfect' || d?.grade === 'early' || d?.grade === 'late';
      if (this.m.phase === 'rally' && (on || good)) this._mateRemateUntil = performance.now() + (on ? MATE_REMATE_MAX_MS : 400);
      else this._mateRemateUntil = 0;
      if (on) {
        if (this.m.phase === 'rally' && !a.remoteRemate) this.m.netRemotePowers.riseRemoteRemate(a, clamp(Number(d?.t) || 0.4, 0.12, 0.8), Number.isFinite(Number(d?.cz)) ? clamp(Number(d?.cz), 22, 700) : REMATE.contactZ);
      } else if (a.remoteRemate) {
        a.remoteRemate.ended = true;
        a.remoteRemate.rise?.pause();
        if (d?.grade === 'whiff') {
          this.m.netRemotePowers.stopRemoteRemate(a);
          this.m.botRemateCtl.strikeRivalRemate(a);
        } else if (d?.grade === 'cancel') {
          this.m.netRemotePowers.stopRemoteRemate(a);
          a.ch.releaseRemate();
          this.m.tweens.add({ targets: a, lift: 0, duration: 220, ease: 'Quad.easeIn' });
        }
      }
      return;
    }
    this._mateRemateUntil = on && this.m.phase === 'rally' ? performance.now() + MATE_REMATE_MAX_MS : 0;
    if (on) {
      if (this.m.phase !== 'rally') return;
      const T = clamp(Number(d?.t) || 0.4, 0.12, 0.8);
      a.ch.remateHold();
      defFx.superSmashTakeoff(this.m, a.x, a.y, a.ch);
      this.m.tweens.add({ targets: a, lift: REMATE.jump, duration: T * 1000, ease: 'Sine.easeOut' });
      return;
    }
    a.ch.releaseRemate();
    this.m.tweens.add({ targets: a, lift: 0, duration: 220, ease: 'Quad.easeIn' });
  }

  /**
   * CARRERA de cinemáticas en el 2v2 online: los dos teléfonos lanzaron su ESPECIAL / ULTI sobre la misma pelota antes de recibir la
   * del otro. Gana la del ANFITRIÓN (como los golpes casi a la vez): el invitado CANCELA la suya (su golpe no sale; el ESPECIAL sigue armado y la
   * ULTI se aborta como al cancelarla) y muestra la remota. El anfitrión ignora la del invitado (cineLock en netRemote*), así los dos ven lo mismo.
   */
  net2YieldCine() {
    if (this.m.net2host || !this.m.cine.active || this.m.netRemotePowers.netRemoteCine || this.m.legendCtl.legend) return;
    this.m.diag?.log('cine-yield', { phase: this.m.phase });
    this.m.cine.cancel();
  }

  /** estado remoto (del otro humano o de un bot) → su cola de suavizado */
  net2OnState(st: StateMsg) {
    const k = st.a ?? 0;
    const r = this.m.net2Rem[k];
    if (!r || this.m.entering) return;
    this.m.netLastMsgAt = performance.now();
    // (19-12-2026, log de la prueba con 4: "daban muchos saltos") estado de un punto ANTERIOR: ese teléfono aún no empieza el punto y su
    // jugador sigue donde terminó el anterior; aquí ya está en su sitio de saque. Se descarta, como en el 1v1 (NetLinkCtl.onState)
    // (solo el punto anterior: quien volvió de un corte o entró tarde cuenta menos puntos jugados y no debe quedar congelado)
    if (!this.m.netPtOff && st.pt !== undefined && this.m.netPlaced && st.pt < this.m.netPt && this.m.netPt - st.pt <= 2 && performance.now() - this.m.netPlacedAt < 2500) return;
    this.m.netDiag.diag2In(k);
    r.last = st;
    r.interp.push(st.t, performance.now(), st);
  }

  /** pone a un actor remoto exactamente en (x, y) (sin suavizado desde donde estaba) */
  net2Anchor(k: number, x: number, y: number) {
    const r = this.m.net2Rem[k];
    if (r) r.interp.reset(performance.now(), { x, y, moving: false, dirX: 0, facing: r.last?.facing ?? (k === 0 ? 1 : -1), charging: false, stunned: false });
  }

  /** cada fotograma: mueve y anima a los actores remotos (el compañero; en el invitado, también los 2 bots) con la posición suavizada */
  net2Tick(dt: number) {
    // (19-12-2026) en el host, también los rivales que juega un humano (equipo B)
    const keys = this.m.net2host ? [...(this.m.allyRemote ? [0] : []), ...[1, 2].filter((k) => this._rivalRemote[k - 1])] : [0, 1, 2];
    const now = performance.now();
    for (const k of keys) {
      const a = this.net2Actor(k);
      const r = this.m.net2Rem[k];
      if (!a || !r || this.m.entering) continue;
      if (a.stun > 0) a.stun -= dt;
      if (this.m.phase === 'over' || this.m.phase === 'pointover' || this.m.paused) {
        a.ch.setMoving(false, 0);
        a.ch.setCharging(false);
        continue;
      }
      const smp = r.interp.sample(now);
      if (smp) {
        const x0 = a.x;
        const y0 = a.y;
        a.x = smp.x;
        a.y = smp.y;
        if (a.remateLanding) this.m.netRemotePowers.limitRemoteRemateDrift(a, x0, y0, dt);
      }
      if (a.remateLanding) continue;
      const st = smp?.snap ?? r.last;
      if (!st) continue;
      const moving = smp ? !smp.stale && (st.moving || smp.speed > PLAYER_SPEED * MOTION.moveMin) : st.moving;
      const speedK = smp ? smp.speed / PLAYER_SPEED : undefined;
      a.ch.setMoving(moving, st.dirX, moving && speedK !== undefined ? Math.max(speedK, MOTION.moveMin) : speedK);
      a.ch.setCharging(st.charging && !moving);
      a.ch.facing = st.facing;
    }
  }

  /** host: manda a su compañero el estado de los 2 bots (~20 Hz; quietos, un latido cada 250 ms) */
  net2SendBots() {
    if (!this.m.net || !this.m.net2host || this.m.rivalActors.length < 2) return;
    const now = this.m.time.now;
    // (19-12-2026) solo los rivales que son bots (los humanos mandan el suyo) y, si mi compañero no está, su bot (a = 3) para el equipo B
    if (this.m.net2BotSend.length < 3) this.m.net2BotSend.push({ at: 0, x: 0, y: 0, moving: false });
    for (let i = 0; i < 3; i++) {
      if (i < 2 && this._rivalRemote[i]) continue;
      if (i === 2 && (this.m.allyRemote || !this.m.ally || !this._rivalRemote.some(Boolean))) continue;
      const a = i < 2 ? this.m.rivalActors[i] : this.m.ally!;
      const s = this.m.net2BotSend[i];
      const dist = Math.hypot(a.x - s.x, a.y - s.y);
      const moving = dist > 0.6;
      if (now - s.at < (moving ? 50 : 250)) continue;
      const dx = a.y - s.y;
      s.at = now;
      s.x = a.x;
      s.y = a.y;
      s.moving = moving;
      this.m.net.sendState({ t: performance.now(), x: a.x, y: a.y, moving, dirX: Math.abs(dx) > 0.3 ? Math.sign(dx) : 0, facing: a.ch.facing, charging: false, stunned: a.stun > 0, a: i < 2 ? i + 1 : 3, pt: this.m.netPt });
    }
  }

  /** golpe remoto del 2v2: del otro humano (sin `a`) o de un bot del host (`a` = 1 / 2). La pelota llega ya sin espejar. */
  net2ApplyHit(h: HitMsg, recvAt?: number, heldSec = 0) {
    if (this.m.phase === 'over' || !this.m.ally) return;
    if (h.impact) h = { ...h, power: false, inferno: false }; // la devolución floja de un impacto nunca es bola de poder
    const isBot = h.a === 1 || h.a === 2;
    const actor = isBot ? this.m.rivalActors[(h.a as number) - 1] : this.m.ally;
    if (!actor) return;
    this._mateRemateUntil = 0; // su golpe (el remate) llegó: la pelota sigue con él (compañero o rival humano)
    // golpes simultáneos: el host manda. Si ya golpeó hace poco, el golpe del invitado se descarta (él recibirá el del host)
    // (19-12-2026) también el de un rival humano (equipo B)
    const humanRival = isBot && this._rivalRemote[(h.a as number) - 1] && this.m.net2host;
    if (this.m.net2host && (!isBot || humanRival) && performance.now() - this.m.net2HostHitAt < 250) {
      this.m.diag?.log('hit2-drop', { kind: h.kind, since: performance.now() - this.m.net2HostHitAt, phase: this.m.phase });
      return;
    }
    // el que golpea está en su cinemática (aquí congelada el mismo tiempo): su golpe se aplica al terminar, una sola vez
    if (this.m.netRemotePowers.netRemoteCine) {
      // al aplicarlo, la pelota avanza lo que estuvo retenido (la del que golpeó ya va por delante) más lo que tardó en llegar
      const got = performance.now();
      const at = recvAt ?? got;
      this.m.netRemotePowers.netDeferred.push(() => this.net2ApplyHit(h, at, heldSec + (performance.now() - got) / 1000));
      return;
    }
    // (19-12-2026, usuario: "se teletransportan", "no golpean bien") cuánto salta el que golpea (donde lo veía aquí -> donde golpeó en su
    // teléfono) y cuánto difiere la pelota (la de aquí -> la del golpe): si es mucho, los teléfonos no estaban viendo lo mismo
    const sb = this.m.ball.s;
    this.m.diag?.log('hit2-in', { k: h.a ?? 0, kind: h.kind, jump: Math.round(Math.hypot(actor.x - h.x, actor.y - h.y)), from: `${Math.round(actor.x)},${Math.round(actor.y)}`, to: `${Math.round(h.x)},${Math.round(h.y)}`, ballGap: Math.round(Math.hypot(sb.x - h.ball.x, sb.y - h.ball.y, sb.z - h.ball.z)), phase: this.m.phase, hitter: this.m.lastHitter ?? '-' });
    this.m.duelCtl.duelAbort('hit');
    this.m.netLink.netEarlyStart();
    this.m.netApplying = true;
    actor.x = h.x;
    actor.y = h.y;
    this.net2Anchor(isBot ? (h.a as number) : 0, h.x, h.y);
    if (isBot) {
      this.m.bot = actor;
      const idx = (h.a as number) - 1;
      this.m.brain = this.m.rivalBrains[idx];
      this.m.ai = this.m.brain.ai;
    }
    const s = this.m.ball.s;
    s.x = h.ball.x;
    s.y = h.ball.y;
    s.z = h.ball.z;
    s.vx = h.ball.vx;
    s.vy = h.ball.vy;
    s.vz = h.ball.vz;
    s.damp = h.ball.damp;
    s.fric = h.ball.fric;
    s.g = h.ball.g;
    s.back = h.ball.back;
    s.backBounced = undefined;
    s.ay = h.ball.ay;
    if (recvAt !== undefined && !(h.kind === 'hit' && this.m.net2host && this.m.rallyRemaining === 0)) {
      this.m.netLink.netAdvanceBall(Math.min(0.6, this.m.netLink.netHitDelay(h, recvAt) + heldSec));
    }
    // ESPECIAL / ULTI: la bola con el poder de quien la lanzó (viene en el golpe; sin él, el último que armó el compañero / el kit del bot)
    // (19-12-2026) un rival HUMANO no usa el kit de bot: lo último que armó y su personaje
    const seatProf = isBot ? this.m.net!.seats[this.m.net!.seatOfActor(h.a as number)] : null;
    const kitBot = isBot && !seatProf;
    const elSmash = isSmashPower(h.el) ? h.el : kitBot ? this.m.botKit.smash : this.m.netRivalSmashEl;
    const elUlti: InfernoElement = isInfernoPower(h.el) ? h.el : kitBot ? this.m.botKit.inferno : infernoElementFor((seatProf ?? this.m.net!.opponent).skin, this.m.infernoCtl.netRivalInferno);
    if (h.power && !h.inferno) this.m.smashImpact.setSmashFlight(elSmash);
    this.m.ball.setPower(h.power || h.inferno);
    this.m.ball.setKind(h.shotKind as ShotKind, h.charged);
    this.m.ball.setSpinServeTrail(h.kind === 'serve' && !!h.serveSpin);
    this.m.ball.setComboSpin(!!h.spinCombo);
    const comboPassive = h.combo ? this.m.passiveFor(actor)?.id : undefined;
    if (comboPassive === 'precision') this.m.ball.setComboPrecision(true);
    this.m.ball.setMaxCharge(!!h.shock && !h.power && !h.inferno);
    if (h.rallyFault) this.m.hitsCtl.setRallyForcedShot(h.rallyFault);
    this.m.hitsCtl.recordHit(isBot ? 'bot' : 'player', h.defensive);
    // (18-12-2026, log 2v2: los bots perdían todos los puntos) golpe de tu COMPAÑERO: los bots del anfitrión no se enteraban (sin onPlayerHit no
    // leen la pelota) y se quedaban quietos hasta el bote. recordHit ya eligió (pickRival) qué bot recibe: ese empieza a leerla.
    if (!isBot && this.m.net2host && h.kind !== 'serve') this.m.ai.onPlayerHit(!!(h.power || h.inferno));
    if (this.m.isRemoteMaxSide(h)) this.m.zoneCtl.setReturnShove({ receiver: isBot ? 'player' : 'bot', extraMs: 0 });
    this.m.state.setBounces(0, 'net2ApplyHit');
    this.m.state.setPhase('rally', 'net2ApplyHit');
    let fx: number;
    if (h.kind === 'serve') {
      this.m.state.setServing(true, 'net2ApplyHit');
      this.m.serveFlow.setServeLet(false);
      this.m.serveFlow.setServeNetLoss(false);
      this.m.serveCtl.state = 'SERVE_RESULT';
      this.m.serveFlow.hideServeHint();
      this.m.serveAim.setVisible(false);
      fx = actor.ch.swing();
      this.m.serveFlow.announceServeSpeed(h.serveExact === true || undefined); // 2v2 online: el saque de un bot del host o del compañero, visto aquí
    } else if (h.impact) {
      this.m.state.setServing(false, 'net2ApplyHit');
      fx = -1;
    } else {
      this.m.state.setServing(false, 'net2ApplyHit');
      if (h.lunge) {
        const side = Math.sign(h.lunge);
        actor.ch.facing = side;
        fx = actor.ch.lunge(side) ? 0 : actor.ch.swing();
      } else {
        const flashed = this.m.netRemotePowers.consumeRemoteFlashSwing(actor, h);
        const rivalRemate = actor.remoteRemate && h.special && h.overhead && !h.power && !h.inferno;
        if (rivalRemate) this.m.netRemotePowers.stopRemoteRemate(actor);
        fx = this.m.isRemoteAerialDefensive(h) ? this.m.remateCtl.aerialDefensiveSwing(actor, h.ball.z)
          : rivalRemate ? this.m.botRemateCtl.strikeRivalRemate(actor) : flashed ? 0 : actor.ch.swing(h.power || h.charged, h.overhead, h.special ?? (h.power && h.overhead), h.volley, false, h.combo && comboPassive !== 'agility', h.power && !h.inferno);
        if (h.power && !h.inferno && !flashed) actor.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS);
      }
    }
    if (h.combo) this.m.remoteComboCtl.netComboHitFx(actor, h, fx);
    const fxEl = h.inferno ? elUlti : h.power ? elSmash : undefined;
    if (h.defensive && !h.power && !h.inferno) this.m.hitFxCtl.setDefensiveFxUntil(this.m.time.now + 1500);
    if (fx >= 0) this.m.hitFxCtl.hitFxAt(fx, h.ball.x, h.ball.y, h.ball.z, h.power || h.inferno, 0.15, !!h.inferno, fxEl, h.kind === 'serve' ? 'ball-saque-1' : h.combo ? 'disparo' : undefined, !!h.chargePerfect); // COMBO en red: disparo
    if (fx >= 0 && h.kind === 'serve' && h.serveExact) this.m.time.delayedCall(fx, () => this.m.hitFxCtl.powerServeFx(h.ball.x, h.ball.y, h.ball.z, actor === this.m.ally)); // saque EXACTO
    if (h.inferno) {
      // ULTI: esfera de fuego en vuelo, explosión, sacudida y sonido (los mismos que ve quien la lanza)
      this.m.shot.launchInfernoBall();
      this.m.ball.quietFx = true;
      this.m.shot.setInfernoEl(elUlti);
      this.m.fire.setElement(elUlti);
      const b = project(s.x, s.y, s.z);
      infernoImpactFx(this.m, b.sx, b.sy, b.s, elUlti);
      infernoShake(this.m);
      infernoSound.impact(this.m, elUlti);
    }
    this.m.netApplying = false;
  }

  /** el compañero se cortó o se rindió: un BOT juega por él; si fue un corte, al volver recupera su personaje */
  /** (18-12-2026) el compañero no cargó a tiempo y se empezó sin él (late): al entrar se avisa que llegó, no que "volvió" */
  private mateLate = false;
  net2MateAway(gone: boolean, late = false, k = 0) {
    if (!this.m.net2host) return this.peerAway(k, gone, late);
    if (k === 1 || k === 2) return this.rivalAway(k, gone, late);
    this.mateLate = late;
    const mateWasServing = this.m.server === 'player' && !this.net2IServe(); // (antes de cambiar allyRemote: net2ServerIsHost lo mira)
    this.m.diag?.log('mate-away', { gone, mateWasServing, phase: this.m.phase, score: this.m.netDiag.diag2Score() });
    this.m.allyRemote = false;
    if (this.m.ally) {
      this.m.ally.ch.setMoving(false, 0);
      this.m.ally.ch.setCharging(false);
    }
    // (18-12-2026, usuario) no cargó a tiempo: no se dice que lo juega un bot (se mueve solo hasta que entre)
    if (late) showSideNotice(this.m, `${this.m.net?.opponent.name ?? 'Tu compañero'} se está conectando…`, 0xff9a1f, 2200);
    else showSideNotice(this.m, gone ? 'Tu compañero se rindió · juega un BOT' : 'Compañero desconectado · juega un BOT', 0xff9a1f, 1800);
    // si le tocaba sacar a él y aún no sacó, saca el host (el bot aliado no saca): se vuelve a colocar el punto
    if (mateWasServing && (this.m.phase === 'serve' || this.m.phase === 'toss')) {
      this.m.serveCtl.reset();
      this.m.state.setPhase('pointover', 'net2MateAway');
      this.m.pointsCtl.startPoint(this.m.faults > 0);
    }
  }

  /**
   * 2v2 ONLINE: se fue el ANFITRIÓN y este teléfono PASA A SER el anfitrión (el servidor ya lo cambió: MatchNet.role).
   * Desde aquí simula a los 2 bots y juzga los puntos (net2host / simBots miran el rol); el personaje del que se fue lo juega el bot aliado
   * (allyRemote = false) y se REJUEGA el punto en curso desde el marcador oficial (netResume), así nada queda a medias.
   */
  net2Promoted(sc: ScoreMsg) {
    if (!this.m.net2 || this.m.phase === 'over') return;
    // (18-12-2026) antes de la salida (el anfitrión se fue en la carga): solo el rol cambia (MatchNet); el partido empieza normal como anfitrión
    if (!this.m.net?.started) {
      this.m.allyRemote = false;
      return;
    }
    this.m.diag?.log('promoted', { role: this.m.net?.role, phase: this.m.phase, score: this.m.netDiag.diag2Score(), official: `${sc.points.host}-${sc.points.guest} / ${sc.games.host}-${sc.games.guest}` });
    this.m.allyRemote = false;
    // (19-12-2026) un rival humano que ya se había ido lo juega ahora mi bot (antes seguía esperándolo por la red)
    const rs = MatchNet.rivalSeats(this.m.net!.seat);
    this._rivalRemote = [this._rivalRemote[0] && !this._awaySeats.has(rs[0]), this._rivalRemote[1] && !this._awaySeats.has(rs[1])];
    if (this.m.ally) {
      this.m.ally.ch.setMoving(false, 0);
      this.m.ally.ch.setCharging(false);
    }
    // los bots dejan de llegar por la red: sus colas de suavizado se vacían y sus cerebros empiezan desde su sitio actual
    for (const r of this.m.net2Rem) r.interp.clear();
    this.m.rivalActors.forEach((a, i) => this.m.rivalBrains[i]?.ai.reset(a.x, a.y));
    this.m.banner('EL ANFITRIÓN SE FUE', '#ffd23f', 44, 1100);
    this.m.time.delayedCall(900, () => this.m.sys.isActive() && showSideNotice(this.m, 'Sigues tú · tu compañero lo juega un BOT', 0xff9a1f, 2000));
    this.m.netLink.netResume(sc);
  }

  /**
   * (19-12-2026) host: un RIVAL humano (equipo B) se cortó, se rindió o no cargó: lo juega su bot de aquí (cerebro, golpe y saque) hasta que
   * vuelva. Si le tocaba sacar y aún no sacó, se vuelve a colocar el punto (saca su bot).
   */
  private peerAway(k: number, gone: boolean, late: boolean) {
    const net = this.m.net;
    const a = this.net2Actor(k);
    if (!net || !a) return;
    // (19-12-2026) no soy el anfitrión: otro humano (mi compañero del equipo B o un rival) se fue; desde ahora lo mueve el anfitrión con un bot.
    // Si le tocaba sacar y aún no sacó, se vuelve a colocar el punto, igual que en el anfitrión (net2MateAway / rivalAway): saca otro
    const wasServing = (this.m.phase === 'serve' || this.m.phase === 'toss') && this.m.serveFlow.srvActor() === a;
    this._awaySeats.add(net.seatOfActor(k));
    this.m.diag?.log('peer-away', { k, gone, late, wasServing, phase: this.m.phase });
    if (!late) {
      const name = (net.seats[net.seatOfActor(k)]?.name ?? (k === 0 ? 'Tu compañero' : 'Rival')).toUpperCase();
      showSideNotice(this.m, gone ? `${name} se rindió · juega un BOT` : `${name} desconectado · juega un BOT`, 0xff9a1f, 1800);
    }
    if (wasServing) {
      this.m.serveCtl.reset();
      this.m.state.setPhase('pointover', 'peerAway');
      this.m.pointsCtl.startPoint(this.m.faults > 0);
    }
  }
  private rivalAway(k: 1 | 2, gone: boolean, late: boolean) {
    const a = this.m.rivalActors[k - 1];
    const wasServing = this.m.server === 'bot' && this.m.bot === a && (this.m.phase === 'serve' || this.m.phase === 'toss');
    this.m.diag?.log('rival-away', { k, gone, late, wasServing, phase: this.m.phase, score: this.m.netDiag.diag2Score() });
    this._rivalRemote[k - 1] = false;
    this.m.net2Rem[k]?.interp.clear();
    if (a) {
      a.ch.setMoving(false, 0);
      a.ch.setCharging(false);
      this.m.rivalBrains[k - 1]?.ai.reset(a.x, a.y);
    }
    const name = (this.m.net?.seats[this.m.net.seatOfActor(k)]?.name ?? 'Rival').toUpperCase();
    showSideNotice(this.m, late ? `${name} se está conectando…` : gone ? `${name} se rindió · juega un BOT` : `${name} desconectado · juega un BOT`, 0xff9a1f, 1800);
    if (wasServing) {
      this.m.serveCtl.reset();
      this.m.state.setPhase('pointover', 'rivalAway');
      this.m.pointsCtl.startPoint(this.m.faults > 0);
    }
  }

  net2MateBack(sc?: ScoreMsg, k = 0) {
    if (!this.m.net2host) {
      // (19-12-2026) no soy el anfitrión: solo se anota (el anfitrión hace rejugar el punto a todos: OPPONENT_BACK)
      if (this.m.net) this._awaySeats.delete(this.m.net.seatOfActor(k));
      return;
    }
    if (k === 1 || k === 2) {
      // (19-12-2026) volvió un RIVAL humano: recupera su personaje y todos rejuegan el punto (el servidor avisa a los demás: OPPONENT_BACK)
      const a = this.m.rivalActors[k - 1];
      this._rivalRemote[k - 1] = true;
      if (a) this.net2Anchor(k, a.x, a.y);
      this.m.diag?.log('rival-back', { k, phase: this.m.phase });
      showSideNotice(this.m, `${this.m.net?.seats[this.m.net.seatOfActor(k)]?.name ?? 'El rival'} entró al partido`, 0x5dff8a, 1500);
      if (sc) this.m.netLink.netResume(sc);
      return;
    }
    if (!this.m.ally) return;
    this.m.diag?.log('mate-back', { phase: this.m.phase, score: this.m.netDiag.diag2Score() });
    this.m.allyRemote = true;
    this.net2Anchor(0, this.m.ally.x, this.m.ally.y);
    showSideNotice(this.m, this.mateLate ? `${this.m.net?.opponent.name ?? 'Tu compañero'} entró al partido` : 'Tu compañero volvió', 0x5dff8a, 1500);
    this.mateLate = false;
    if (sc) this.m.netLink.netResume(sc); // los dos rejuegan el punto desde el marcador oficial, como en el 1v1
  }
}
