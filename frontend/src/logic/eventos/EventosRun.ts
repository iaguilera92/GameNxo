/**
 * (08-12-2026, usuario) Un partido de EVENTOS: el campo de lava, su efecto sobre cada jugador (tú y el bot, por igual), los RETOS
 * cumplidos y los errores para el resumen final. Lógica pura (sin Phaser): MatchScene le avisa de lo que pasa y aplica lo que devuelve.
 */
import { EVENTOS, activeRetos, lavaOn, type EventoMapId, type RetoDef, type RetoId } from '../../domain/eventosConfig';
import { LavaField } from './LavaField';

export type EvSide = 'player' | 'bot';

/** Lo que la lava le hace a un jugador en este fotograma. */
export interface LavaStep {
  /** multiplicador de su velocidad máxima (1 = normal) */
  speedMult: number;
  /** aturdido nuevo en ms (0 = nada) */
  stunMs: number;
  /** acaba de entrar en lava (y le afecta) */
  burned: boolean;
  /** está sobre lava encendida pero un DEFENSIVO lo lleva: la esquiva */
  dodged: boolean;
}

export interface EventosSummary {
  map: EventoMapId;
  retos: { id: RetoId; name: string; done: boolean }[];
  lavaSteps: number;
  ballsLost: number;
  ownErrors: number;
  doubleFaults: number;
  tips: string[];
}

export class EventosRun {
  readonly field = new LavaField();
  readonly retos: RetoDef[] = activeRetos();
  readonly done = new Set<RetoId>();
  /** errores del partido (solo los tuyos) */
  stats = { lavaSteps: 0, ballsLost: 0, ownErrors: 0, doubleFaults: 0 };
  private fx: Record<EvSide, { slowUntil: number; stunCdUntil: number; inLava: boolean }> = {
    player: { slowUntil: 0, stunCdUntil: 0, inLava: false },
    bot: { slowUntil: 0, stunCdUntil: 0, inLava: false },
  };
  /** golpes tuyos seguidos sin pisar lava (reto "sin pisar lava") */
  private cleanHits = 0;
  /** retos cumplidos que aún no se anunciaron (los muestra la escena) */
  readonly fresh: RetoDef[] = [];

  constructor(readonly map: EventoMapId) {}

  get lava() {
    return lavaOn();
  }

  /** Punto nuevo: sin lava ni efectos pendientes. */
  pointStart(serve: { x: number; y: number }) {
    this.field.reset(serve);
    for (const s of ['player', 'bot'] as EvSide[]) this.fx[s] = { slowUntil: 0, stunCdUntil: 0, inLava: false };
  }

  /**
   * Efecto de la lava sobre `side` en (x, y). `immune` = un DEFENSIVO lo está moviendo (o está en el aire / desaparecido): la esquiva.
   * `now` = reloj del juego (ms).
   */
  step(side: EvSide, x: number, y: number, immune: boolean, now: number): LavaStep {
    const out: LavaStep = { speedMult: 1, stunMs: 0, burned: false, dodged: false };
    if (!this.lava) return out;
    const L = EVENTOS.lava;
    const st = this.fx[side];
    const hot = this.field.burningAt(x, y);
    const dodge = !!hot && immune && L.defensiveDodges;
    const burning = !!hot && !dodge;
    if (dodge) {
      out.dodged = true;
      if (side === 'player') this.mark('dashLava');
    }
    if (burning && !st.inLava) {
      out.burned = true;
      if (side === 'player') {
        this.stats.lavaSteps++;
        this.cleanHits = 0;
      }
    }
    st.inLava = burning;
    if (L.effect === 'slow') {
      if (burning) st.slowUntil = now + L.slow.lingerMs;
      if (burning || now < st.slowUntil) out.speedMult = L.slow.mult;
    } else if (burning && now >= st.stunCdUntil) {
      out.stunMs = L.stun.ms;
      st.stunCdUntil = now + L.stun.ms + L.stun.cooldownMs;
    }
    return out;
  }

  /** ¿Está quemándose ahora (para el brillo bajo sus pies)? */
  burning(side: EvSide) {
    return this.fx[side].inLava;
  }

  /** Marca un reto (una vez por partido). true = recién cumplido. */
  mark(id: RetoId): boolean {
    if (this.done.has(id) || !this.retos.some((r) => r.id === id)) return false;
    this.done.add(id);
    const def = this.retos.find((r) => r.id === id);
    if (def) this.fresh.push(def);
    return true;
  }

  /** Un golpe tuyo (cuenta para "sin pisar lava"). */
  playerHit() {
    if (!this.lava) return;
    this.cleanHits++;
    if (this.cleanHits >= EVENTOS.noLavaHits) this.mark('noLava');
  }

  /** Punto terminado: `w` = quién lo ganó; `reason` = el motivo de MatchScene.pointTo; `lastHitter` = quién golpeó por última vez. */
  point(w: EvSide, reason: string, lastHitter: EvSide | null) {
    this.field.reset(); // la lava se apaga al terminar el punto (el siguiente empieza limpio)
    for (const s of ['player', 'bot'] as EvSide[]) this.fx[s] = { slowUntil: 0, stunCdUntil: 0, inLava: false };
    if (w === 'player' && reason === '¡DROP SHOT 0!') this.mark('dropZero');
    if (w === 'bot') {
      if (reason === 'DOBLE FALTA') this.stats.doubleFaults++;
      else if (reason === 'Punto rival') this.stats.ballsLost++;
      else if (lastHitter === 'player' && (reason === '¡FUERA!' || reason === '¡RED!')) this.stats.ownErrors++;
    }
  }

  summary(): EventosSummary {
    const retos = this.retos.map((r) => ({ id: r.id, name: r.name, done: this.done.has(r.id) }));
    const tips: string[] = [];
    if (this.stats.lavaSteps >= 3) tips.push('Mira el suelo: la lava avisa antes de encenderse.');
    if (this.stats.ballsLost >= 3) tips.push('Llega antes a la pelota: muévete apenas golpea el rival.');
    if (this.stats.ownErrors >= 3) tips.push('Menos errores: no fuerces los golpes a las líneas.');
    if (this.stats.doubleFaults >= 1) tips.push('Saque: pulsa en lo más alto de la pelota.');
    for (const r of this.retos) if (!this.done.has(r.id) && tips.length < EVENTOS.summaryTips) tips.push(r.tip);
    return { map: this.map, retos, ...this.stats, tips: tips.slice(0, EVENTOS.summaryTips) };
  }
}
