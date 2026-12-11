import { commit, getPlayer } from '../domain/playerStore';
import { gameClock } from '../domain/timeSource';
import * as wheel from '../domain/dailyWheel';
import type { WheelReward, WheelTier } from '../domain/wheelState';
import type { WheelSlot } from '../domain/wheelConfig';
import { awaitOp, playOp, serverMode, type OpReply } from '../net/gameOps';
import { startSession } from '../net/session';

/**
 * Fachada de las ruletas diarias para las escenas: aplica las operaciones puras de
 * domain/dailyWheel.ts con la hora del juego (timeSource) y guarda con playerStore (un solo
 * guardado por operación → premio y "reclamado" se guardan juntos).
 * (cambio 830) Lo que da premios va por net/gameOps.ts (domain/serverOps.ts): con el servidor, él decide (GIRAR espera su respuesta).
 */

const now = () => gameClock.now();

/** Pone el ciclo al día (y lo guarda si cambió). */
export function syncWheels() {
  const before = getPlayer();
  const after = wheel.syncCycle(before as never, now());
  if (after !== before) commit(() => ({ ok: true as const, state: after }));
}

/** Registra una victoria válida. Devuelve el índice de ruleta desbloqueada (o null). */
export function recordMatchWin(matchId: string): number | null {
  const res = playOp('ruleta.victoria', [matchId]);
  return res.ok ? (res.out as { unlocked: number | null }).unlocked : null;
}

export function wheelStatuses() {
  return wheel.wheelStatuses(getPlayer() as never, now());
}

export function markWheelPresented(index: number) {
  playOp('ruleta.presentada', [index]);
}

/** Decide (o recupera) el resultado del giro. */
export function spinWheel(index: number, bonus = false, forceSlot?: string): { slot: WheelSlot; reward: WheelReward; tier: WheelTier; repeated: boolean } | null {
  const res = commit((s) => wheel.spin(s, index, now(), undefined, bonus, forceSlot));
  return res.ok ? { slot: res.slot, reward: res.reward, tier: res.tier, repeated: res.repeated } : null;
}

/**
 * (cambio 830) GIRAR con el servidor: él sortea el premio (y la semilla de los toques). null = sin conexión o no se pudo (la ruleta
 * queda sin girar: se puede tocar otra vez). Sin servidor (modo desarrollo, sin cuenta) se gira aquí.
 */
/**
 * (cambio 849, usuario) la ruleta extra (tutorial, pase) se le pide al servidor apenas termina el partido, no al tocar GIRAR: al tocar queda
 * un solo viaje (el giro). 'ruleta.extra' no da dos veces, así que pedirla antes es seguro.
 */
const extraAsked = new Map<string, Promise<OpReply>>();
export function prefetchWheelExtras() {
  if (!serverMode()) return;
  for (const sp of getPlayer().wheel.bonusSpins) {
    const id = sp?.matchId;
    if (!id || sp.reward || sp.claimed || extraAsked.has(id)) continue;
    const p = awaitOp('ruleta.extra', [id]);
    extraAsked.set(id, p);
    void p.then((r) => {
      if (!r.ok) extraAsked.delete(id); // sin conexión: se pide otra vez al girar
    });
  }
}

export async function spinWheelServer(index: number, bonus = false): Promise<{ slot: WheelSlot; reward: WheelReward; tier: WheelTier; repeated: boolean; index: number } | null> {
  // (11-12-2026, usuario, cambio 863) "la primera ruleta no me la permitió el servidor": una ruleta EXTRA (tutorial, pase) se pide por su id
  // antes de girar ('ruleta.extra' no da dos veces): así el servidor la tiene aunque se le haya perdido el pedido, y se gira con SU índice
  // (si su lista no era igual a la del teléfono, con el índice del teléfono giraba otra o ninguna)
  let i = index;
  const id = bonus ? getPlayer().wheel.bonusSpins[index]?.matchId : undefined;
  // (cambio 850, usuario) diagnóstico: cada paso del giro con su tiempo (consola, prefijo [ruleta])
  const t = () => Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - start);
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  console.info('[ruleta] GIRAR', { index, bonus, extraId: id ?? null, extraYaPedida: !!(id && extraAsked.has(id)) });
  for (let attempt = 0; attempt < 2; attempt++) {
    if (id) {
      const asked = attempt === 0 ? extraAsked.get(id) : undefined; // (cambio 849) la que se pidió al terminar el partido
      extraAsked.delete(id);
      const g = await (asked ?? awaitOp('ruleta.extra', [id]));
      const gi = g.ok ? (g.out as { index?: unknown } | undefined)?.index : undefined;
      if (typeof gi === 'number' && Number.isInteger(gi) && gi >= 0) i = gi;
      console.info(`[ruleta] ruleta.extra (${asked ? 'pedida antes' : 'pedida ahora'}) a los ${t()} ms`, g.ok ? { ok: true, index: gi ?? null } : { ok: false, error: g.error });
    }
    const r = await awaitOp('ruleta.girar', [i, bonus]);
    console.info(`[ruleta] ruleta.girar (intento ${attempt + 1}) a los ${t()} ms`, r.ok ? { ok: true } : { ok: false, error: r.error });
    if (r.ok) {
      const o = r.out as { slot: string; reward: WheelReward; tier: WheelTier; repeated: boolean };
      const slot = wheel.slotById(o.slot);
      if (!slot) console.warn('[ruleta] el servidor devolvió un sector que el teléfono no conoce:', o.slot);
      return slot ? { slot, reward: o.reward, tier: o.tier, repeated: o.repeated, index: i } : null;
    }
    // la sesión venció: se renueva y se intenta una vez más; sin conexión o rechazado, se vuelve a tocar
    if (r.error !== 'sesion') break;
    await startSession();
  }
  console.warn(`[ruleta] NO giró (total ${t()} ms)`);
  return null;
}

/** Un toque más (2.º a 4.º): tira para subir la ruleta de nivel. `reward` y `tier` son los vigentes tras la tirada. */
export function boostWheel(index: number, bonus = false): { reward: WheelReward; tier: WheelTier; upgraded: boolean } | null {
  // (cambio 830) el toque lleva su número: el servidor lo hace una sola vez y con la semilla del giro (sale lo mismo que aquí)
  const sp = (bonus ? getPlayer().wheel.bonusSpins : getPlayer().wheel.spins)[index];
  const res = playOp('ruleta.toque', [index, bonus, (sp?.taps ?? 0) + 1]);
  const o = res.ok ? (res.out as { reward: WheelReward; tier: WheelTier; upgraded: boolean } | undefined) : undefined;
  if (res.ok && !o && sp?.reward) return { reward: sp.reward, tier: sp.tier ?? 'normal', upgraded: false }; // ya no quedaban toques
  return o ?? null;
}

/** Cobra el premio (idempotente). `given` = lo entregado (null si ya estaba cobrado). */
export function claimWheel(index: number, bonus = false): { given: WheelReward | null; already: boolean } | null {
  const res = playOp('ruleta.cobrar', [index, bonus]);
  return res.ok ? (res.out as { given: WheelReward | null; already: boolean }) : null;
}

export function claimWheelAdBonus(index: number, bonus = false) {
  const res = playOp('ruleta.anuncio', [index, bonus]);
  return res.ok ? (res.out as { given: WheelReward | null }).given : null;
}

/** Giro guardado de la ruleta `index` del ciclo actual (si existe). */
export function wheelSpin(index: number, bonus = false) {
  const state = wheel.syncCycle(getPlayer() as never, now()).wheel;
  return (bonus ? state.bonusSpins : state.spins)[index] ?? null;
}

export function grantBattlePassSpin(season: string) {
  const id = `battle-pass:${season}`;
  const res = commit((s) => {
    const current = wheel.syncCycle(s as never, now());
    const granted = wheel.grantBonusSpin(current as never, id);
    return { ok: true as const, state: granted.state, index: granted.index };
  });
  return res.ok ? res.index : -1;
}

export function battlePassSpinIndex(season: string) {
  return wheel.bonusSpinIndex(getPlayer() as never, `battle-pass:${season}`);
}

/** (25-11-2026, usuario) ruleta del TUTORIAL (una por nivel, fuera del tope diario). Índice del giro bonus (o -1). */
export function grantTutorialSpin(id: string) {
  const res = playOp('ruleta.extra', [id]);
  return res.ok ? (res.out as { index: number }).index : -1;
}
/** ruleta del tutorial ganada que aún no se abrió sola (índice de giro bonus, o -1) */
export function tutorialWheelToPresent() {
  return wheel.nextTutorialBonus(getPlayer() as never);
}
export function unclaimedTutorialWheel() {
  return wheel.unclaimedTutorialBonus(getPlayer() as never);
}
export function markTutorialWheelPresented(index: number) {
  playOp('ruleta.extra_presentada', [index]);
}

export function msToWheelReset() {
  return wheel.msToNextReset(now());
}
