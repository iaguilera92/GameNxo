import { commit, getPlayer } from '../domain/playerStore';
import { gameClock } from '../domain/timeSource';
import * as wheel from '../domain/dailyWheel';
import type { WheelReward, WheelTier } from '../domain/wheelState';
import type { WheelSlot } from '../domain/wheelConfig';
import { awaitOp, onServerPerfil, playOp, serverMode } from '../net/gameOps';
import { currentSession, startSession } from '../net/session';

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
  noteAutoShown(index, false);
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
 * (cambio 852-853, usuario: "fluidez total") GIRO ANTICIPADO de TODAS las ruletas (diarias, del pase y del tutorial): apenas una queda
 * disponible y sin girar (al ganar el partido que la desbloquea, al llegar el perfil del servidor con una del pase nueva, al abrir el menú),
 * se gira EN EL SERVIDOR en segundo plano ('ruleta.extra' si es extra + 'ruleta.girar'; ninguna da dos veces). El servidor sortea el premio
 * y la rareza inicial como siempre. Al tocar la ruleta gira al instante hacia ese premio. Los toques 2.º a 4.º siguen subiendo la rareza con
 * la semilla del servidor y el premio se entrega al COBRAR, una vez. Si el giro anticipado falla, se gira al tocar, como antes.
 * Con el MODO DESARROLLO no hay servidor (serverMode false): no se hace nada de esto.
 */
type SpinOut = { slot: WheelSlot; reward: WheelReward; tier: WheelTier; repeated: boolean; index: number };
const wheelKey = (bonus: boolean, matchId: string) => `${bonus ? 'b' : 'd'}:${matchId}`;
const prespun = new Map<string, Promise<SpinOut | null>>();
/** un giro anticipado que falló no se reintenta antes de esto (sin bucles de pedidos) */
const PRESPIN_RETRY_MS = 60_000;
const prespinFailedAt = new Map<string, number>();
/**
 * ruletas giradas en el servidor que el jugador todavía NO vio girar: se presentan para girarlas (no como "ya girada"). Se guardan en el
 * teléfono (por cuenta): si la app se cierra antes, al volver la ruleta se ve normal y el toque la gira hacia su premio.
 */
const unseenStore = () => `gamenxo.wheel.unseen.${currentSession().account?.id ?? 'sin-cuenta'}`;
function loadUnseen(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(unseenStore()) ?? '[]') as unknown;
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}
function saveUnseen(s: Set<string>) {
  try {
    if (s.size) localStorage.setItem(unseenStore(), JSON.stringify([...s].slice(-20)));
    else localStorage.removeItem(unseenStore());
  } catch {
    /* sin almacenamiento: dura lo que dure la app abierta */
  }
}
function setUnseen(key: string, on: boolean) {
  const s = loadUnseen();
  if (on === s.has(key)) return;
  if (on) s.add(key);
  else s.delete(key);
  saveUnseen(s);
}
/** WheelScene: ¿esta ruleta ya girada en el servidor todavía no se vio girar? */
export function isPrespunUnseen(matchId: string | undefined, bonus = false) {
  return !!matchId && loadUnseen().has(wheelKey(bonus, matchId));
}

function prespinWheel(bonus: boolean, index: number, matchId: string) {
  const key = wheelKey(bonus, matchId);
  if (prespun.has(key)) return;
  const failed = prespinFailedAt.get(key);
  if (failed !== undefined && Date.now() - failed < PRESPIN_RETRY_MS) return;
  setUnseen(key, true); // antes del pedido: si la ruleta se abre mientras tanto, se ve para girar
  const p = (async (): Promise<SpinOut | null> => {
    let i = index;
    const girarMid = matchId;
    if (bonus) {
      const g = await awaitOp('ruleta.extra', [matchId]);
      const gi = g.ok ? (g.out as { index?: unknown } | undefined)?.index : undefined;
      if (typeof gi !== 'number' || !Number.isInteger(gi) || gi < 0) return null;
      i = gi;
    }
    const r = await awaitOp('ruleta.girar', [i, bonus, ...(girarMid ? [girarMid] : [])]); // (cambio 883) con su partida
    if (!r.ok) return null;
    const o = r.out as { slot: string; reward: WheelReward; tier: WheelTier; repeated: boolean };
    const slot = wheel.slotById(o.slot);
    // (cambio 883) el índice del TELÉFONO: las operaciones siguientes van con su partida y cada lado encuentra la suya
    return slot ? { slot, reward: o.reward, tier: o.tier, repeated: o.repeated, index } : null;
  })();
  prespun.set(key, p);
  void p.then((res) => {
    if (res) return;
    prespun.delete(key); // falló: al tocar se gira con el servidor como antes
    prespinFailedAt.set(key, Date.now());
    setUnseen(key, false);
  });
}

/**
 * Gira en el servidor, en segundo plano, cada ruleta disponible que aún no esté girada (del día, del pase y del tutorial). Se puede llamar
 * seguido: cada una se pide una sola vez.
 */
export function prefetchWheels() {
  if (!serverMode()) return;
  const w = wheel.syncCycle(getPlayer() as never, now()).wheel;
  w.spins.forEach((sp, i) => {
    if (sp?.matchId && !sp.slot && !sp.claimed) prespinWheel(false, i, sp.matchId);
  });
  w.bonusSpins.forEach((sp, i) => {
    if (sp?.matchId && !sp.slot && !sp.claimed) prespinWheel(true, i, sp.matchId);
  });
}
/** (cambio 849) nombre anterior (MatchEndScene) */
export const prefetchWheelExtras = prefetchWheels;
// (cambio 853) cada vez que llega el perfil del servidor (p. ej. con una ruleta del pase recién desbloqueada): se gira en segundo plano
onServerPerfil(() => prefetchWheels());

export async function spinWheelServer(index: number, bonus = false): Promise<{ slot: WheelSlot; reward: WheelReward; tier: WheelTier; repeated: boolean; index: number } | null> {
  // (cambio 852-853) ya girada en el servidor (giro anticipado): al instante (o en cuanto llegue)
  const sp0 = (bonus ? getPlayer().wheel.bonusSpins : getPlayer().wheel.spins)[index];
  const key = sp0?.matchId ? wheelKey(bonus, sp0.matchId) : undefined;
  if (key) {
    const pre = prespun.get(key);
    if (pre) {
      prespun.delete(key);
      const res = await pre;
      setUnseen(key, false);
      if (res) return res;
    } else if (loadUnseen().has(key)) {
      // girada antes de cerrar la app: el premio ya está en el perfil (lo guardó el servidor)
      setUnseen(key, false);
      const slot = sp0?.slot ? wheel.slotById(sp0.slot) : undefined;
      if (slot && sp0?.reward) {
        return { slot, reward: sp0.reward, tier: sp0.tier ?? 'normal', repeated: false, index };
      }
    }
  }
  // (11-12-2026, usuario, cambio 863) "la primera ruleta no me la permitió el servidor": una ruleta EXTRA (tutorial, pase) se pide por su id
  // antes de girar ('ruleta.extra' no da dos veces): así el servidor la tiene aunque se le haya perdido el pedido, y se gira con SU índice
  // (si su lista no era igual a la del teléfono, con el índice del teléfono giraba otra o ninguna)
  let i = index;
  const id = bonus ? getPlayer().wheel.bonusSpins[index]?.matchId : undefined;
  const girarMid = sp0?.matchId;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (id) {
      const g = await awaitOp('ruleta.extra', [id]);
      const gi = g.ok ? (g.out as { index?: unknown } | undefined)?.index : undefined;
      if (typeof gi === 'number' && Number.isInteger(gi) && gi >= 0) i = gi;
    }
    const r = await awaitOp('ruleta.girar', [i, bonus, ...(girarMid ? [girarMid] : [])]); // (cambio 883) con su partida
    if (r.ok) {
      const o = r.out as { slot: string; reward: WheelReward; tier: WheelTier; repeated: boolean };
      const slot = wheel.slotById(o.slot);
      if (!slot) console.warn('[ruleta] el servidor devolvió un sector que el teléfono no conoce:', o.slot);
      return slot ? { slot, reward: o.reward, tier: o.tier, repeated: o.repeated, index } : null; // (cambio 883) índice del teléfono
    }
    // la sesión venció: se renueva y se intenta una vez más; sin conexión o rechazado, se vuelve a tocar
    if (r.error !== 'sesion') break;
    await startSession();
  }
  return null;
}

/** Un toque más (2.º a 4.º): tira para subir la ruleta de nivel. `reward` y `tier` son los vigentes tras la tirada. */
export function boostWheel(index: number, bonus = false): { reward: WheelReward; tier: WheelTier; upgraded: boolean } | null {
  // (cambio 830) el toque lleva su número: el servidor lo hace una sola vez y con la semilla del giro (sale lo mismo que aquí)
  const sp = (bonus ? getPlayer().wheel.bonusSpins : getPlayer().wheel.spins)[index];
  // (cambio 883) con su partida: el servidor opera sobre la MISMA ruleta aunque tenga su lista en otro orden
  const res = playOp('ruleta.toque', [index, bonus, (sp?.taps ?? 0) + 1, ...(sp?.matchId ? [sp.matchId] : [])]);
  const o = res.ok ? (res.out as { reward: WheelReward; tier: WheelTier; upgraded: boolean } | undefined) : undefined;
  if (res.ok && !o && sp?.reward) return { reward: sp.reward, tier: sp.tier ?? 'normal', upgraded: false }; // ya no quedaban toques
  return o ?? null;
}

/** Cobra el premio (idempotente). `given` = lo entregado (null si ya estaba cobrado). */
export function claimWheel(index: number, bonus = false): { given: WheelReward | null; already: boolean } | null {
  const mid = (bonus ? getPlayer().wheel.bonusSpins : getPlayer().wheel.spins)[index]?.matchId;
  const res = playOp('ruleta.cobrar', [index, bonus, ...(mid ? [mid] : [])]); // (cambio 883) con su partida
  return res.ok ? (res.out as { given: WheelReward | null; already: boolean }) : null;
}

export function claimWheelAdBonus(index: number, bonus = false) {
  const mid = (bonus ? getPlayer().wheel.bonusSpins : getPlayer().wheel.spins)[index]?.matchId;
  const res = playOp('ruleta.anuncio', [index, bonus, ...(mid ? [mid] : [])]); // (cambio 883) con su partida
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
  // (cambio 892) también la girada en el servidor que aún no se vio (wheelNeedsPresent)
  return wheel.syncCycle(getPlayer() as never, now()).wheel.bonusSpins.findIndex((sp, i) => wheel.isTutorialSpinId(sp.matchId) && wheelNeedsPresent(i, true));
}
export function unclaimedTutorialWheel() {
  return wheel.unclaimedTutorialBonus(getPlayer() as never);
}
export function markTutorialWheelPresented(index: number) {
  noteAutoShown(index, true);
  playOp('ruleta.extra_presentada', [index]);
}

/**
 * (cambio 892, usuario: "gané el nivel 1 y no salió la ruleta, quedó RULETA GANADA en el menú") el GIRO ANTICIPADO en el servidor (cambio 852)
 * deja la ruleta con `presented: true` (lo marca 'ruleta.girar') y su perfil llegaba antes de salir de la pantalla de victoria: la ruleta ya no
 * se abría sola. Una ruleta girada en el servidor que el jugador aún NO vio girar (isPrespunUnseen) cuenta como no presentada. Las ya abiertas
 * solas en esta sesión de la app no se vuelven a abrir (sin bucle si se cierra sin girar).
 */
const autoShown = new Set<string>();
function noteAutoShown(index: number, bonus: boolean) {
  const id = wheelSpin(index, bonus)?.matchId;
  if (id) autoShown.add(wheelKey(bonus, id));
}
export function wheelNeedsPresent(index: number, bonus = false) {
  const sp = wheelSpin(index, bonus);
  if (!sp || sp.claimed) return false;
  if (sp.matchId && autoShown.has(wheelKey(bonus, sp.matchId))) return false;
  return !sp.presented || isPrespunUnseen(sp.matchId, bonus);
}

export function msToWheelReset() {
  return wheel.msToNextReset(now());
}
