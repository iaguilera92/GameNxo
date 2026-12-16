/**
 * (10-12-2026, usuario, cambio 830) OPERACIONES QUE HACE EL SERVIDOR: el servidor entrega los premios. Cada operación que cambia lo que vale
 * (monedas, dinero, ítems, lo cobrado) tiene aquí un nombre y sus reglas. El MISMO archivo corre en el teléfono (para mostrarlo al instante)
 * y en el servidor (backend/src/game/rules.gen.js, generado con `npx tsx tools/build-server-rules.mjs`), que es quien decide de verdad:
 * usa SU hora y SU aleatorio, y no cree nada de lo que manda la app salvo los argumentos, que se revisan aquí.
 *
 * Reglas para agregar una operación:
 *  - los argumentos llegan del teléfono: revisarlos (tipo, rango) y nunca aceptar montos ni premios elegidos por la app;
 *  - debe poder repetirse sin dar dos veces (la cola del teléfono reintenta): usar ids o el estado guardado para saber si ya se hizo;
 *  - si sortea algo, va en RANDOM_OPS: el teléfono espera la respuesta del servidor (no lo calcula él).
 * TypeScript puro, sin Phaser ni DOM.
 */
import type { PlayerState } from './player';
import * as wheel from './dailyWheel';
import { openChest } from './chest';
import { TUTORIAL_LOGIN_REWARD, claimLogin, claimLoginAdBonus } from './dailyLogin';
import { claimGift } from './shopGift';
import { GUIDE, GUIDE_FIRST_WHEEL } from './tutorial';
import { purchaseOffered, rerollShop } from './shopRotation';
import { addXp, completeOnboarding, grantTutorialGifts, markTutorialSeen, topUpTutorialShopCash, purchase, renamePlayer, spendCoins, upgradeZoneStat } from './operations';
import { ZONE_STAT_KEYS, type ZoneStatKey } from './zoneProgress';
import { BP_SEASON } from './battlePassConfig';
import { CATALOG } from '../characters/catalog';
import { syncPetsUnlock } from './pets';
import { tutorialBetLevel, tutorialStakes } from './tutorialMatch';
import { ROTATION_SHOW } from './shopRotation';
import { itemId, type ItemId, type ItemKind, type MascotaId } from './player';
import { PET_DEFENSIVE, isDefensivePower } from './defensivePowers';
import { DEF_EVO, claimDefEvo, setDefEvoActive } from './defensiveEvolution';
import { petOwned, petsUnlocked } from './pets';
import { bpBuyPremium, bpClaim, bpClaimBonus, bpClaimWelcome, syncSeason } from './battlePass';
import { claimMasteryAdBonus, claimMasteryReward } from './operations';
import { abandonPending, claimWeekly, enterRanked, markRankedSeen, settleRanked, syncRanked } from './ranked';
import { claimWeekly2v2, markLeague2v2Seen, syncLeague2v2 } from './league2v2';
import { applyFriendGift, type FriendGiftKind } from './friends';
import { applyDefensiveUses, finishMatch, payMissionsOnly, type MatchReport } from './matchRewards';
import type { MissionId } from './matchMissions';

/**
 * (cambio 830 / 836) EL SERVIDOR ENTREGA LOS PREMIOS: encendido. La app manda operaciones (net/gameOps.ts) y el servidor las hace con
 * estas reglas; el perfil que sube la app (PUT /api/perfil) ya no cambia monedas, dinero, ítems ni progreso (solo equipamiento, reacciones
 * y avisos del tutorial). Lo leen la app y el servidor (rules.gen.js): los dos lados siempre iguales.
 */
export const SERVER_AUTHORITY = true;

const isTutorialSeen = (s: PlayerState, guide: string) => (s.tutorial ?? []).includes(guide);

export interface OpCtx {
  /** hora (en el servidor, la suya) */
  now: number;
  /** aleatorio (en el servidor, el suyo) */
  rng: wheel.Rng;
  /** (cambio 839) la operación la hace el SERVIDOR (no el teléfono): los partidos online los paga él con su resultado */
  server?: boolean;
}
export type OpOk = { ok: true; state: PlayerState; out?: unknown };
export type OpFail = { ok: false; error: string };
export type OpFn = (s: PlayerState, args: readonly unknown[], ctx: OpCtx) => OpOk | OpFail;

const bad = (error = 'argumentos'): OpFail => ({ ok: false, error });
const idx = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < max ? v : null);
const flag = (v: unknown) => v === true;
const id = (v: unknown, max = 80) => (typeof v === 'string' && v.length > 0 && v.length <= max && /^[\w:.\-]+$/.test(v) ? v : null);
/** índice de un giro: del día (0..4) o extra (pase, tutorial: hasta 100) */
const spinIdx = (v: unknown, bonus: boolean) => idx(v, bonus ? 100 : 5);

/**
 * (cambio 883, usuario: "giré la ruleta y me sigue saliendo como pendiente") la ruleta sobre la que se opera, por su PARTIDA (`matchId`)
 * cuando viene: el teléfono y el servidor pueden tener las ruletas extra en otro orden y, con solo el índice, se cobraba otra (o ninguna) y la
 * del tutorial quedaba sin cobrar. Sin `matchId` (versiones viejas), el índice como siempre.
 */
function spinOf(s: PlayerState, i: number | null, bonus: boolean, matchId: unknown): number | null {
  if (i === null) return null;
  const m = id(matchId);
  if (!m) return i;
  const list = bonus ? s.wheel.bonusSpins : s.wheel.spins;
  if (list[i]?.matchId === m) return i;
  const j = list.findIndex((sp) => sp.matchId === m);
  return j >= 0 ? j : i;
}

/** ids de ruleta extra que la app puede pedir: la del pase de la temporada y las del tutorial */
const BONUS_ID = /^(battle-pass:[\w.\-]{1,40}|tutorial-level:([1-9]|1\d|20))$/;

export const OPS: Record<string, OpFn> = {
  // ---------------------------------------------------------------- ruleta (domain/dailyWheel.ts)
  /** victoria de un partido: desbloquea la siguiente ruleta del día (5 como máximo; la misma partida no cuenta dos veces) */
  'ruleta.victoria': (s, [matchId], c) => {
    const m = id(matchId);
    if (!m) return bad();
    // (cambio 840) en el servidor, solo un partido contra bots YA PAGADO ('partido.fin' con el mismo id). Los online los desbloquea él
    // al pagar ('partido.online'): la app no puede pedir ruletas de más
    if (c.server && !(s.paidMatches ?? []).some((p) => p.id === m)) return bad('partido_sin_pagar');
    const r = wheel.recordWin(s, m, c.now);
    return r.ok ? { ok: true, state: r.state, out: { unlocked: r.unlocked } } : bad(r.error);
  },
  'ruleta.presentada': (s, [index], c) => {
    const i = spinIdx(index, false);
    if (i === null) return bad();
    const r = wheel.markPresented(s, i, c.now);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  'ruleta.extra_presentada': (s, [index]) => {
    const i = spinIdx(index, true);
    if (i === null) return bad();
    const r = wheel.markBonusPresented(s, i);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** ruleta extra (pase o tutorial): una por id */
  'ruleta.extra': (s, [bonusId], c) => {
    const b = typeof bonusId === 'string' && (BONUS_ID.test(bonusId) || bonusId === GUIDE_FIRST_WHEEL) ? bonusId : null;
    if (!b) return bad();
    const g = wheel.grantBonusSpin(wheel.syncCycle(s, c.now), b);
    return { ok: true, state: g.state, out: { index: g.index } };
  },
  /** GIRAR: sortea el premio y la semilla de los toques (lo decide el servidor) */
  'ruleta.girar': (s, [index, bonus, matchId], c) => {
    const x = flag(bonus);
    const i = spinOf(s, spinIdx(index, x), x, matchId);
    if (i === null) return bad();
    const r = wheel.spin(s, i, c.now, c.rng, x);
    return r.ok ? { ok: true, state: r.state, out: { slot: r.slot.id, reward: r.reward, tier: r.tier, repeated: r.repeated } } : bad(r.error);
  },
  /** un toque más (2.º a 4.º): `tap` = el número de toque; si ya se jugó, no hace nada (la cola puede reintentar) */
  'ruleta.toque': (s, [index, bonus, tap, matchId], c) => {
    const x = flag(bonus);
    const i = spinOf(s, spinIdx(index, x), x, matchId);
    const t = idx(tap, 10);
    if (i === null || t === null) return bad();
    const sp = (x ? s.wheel.bonusSpins : s.wheel.spins)[i];
    if (!sp || (sp.taps ?? 0) >= t) return { ok: true, state: s }; // ya jugado
    if ((sp.taps ?? 0) !== t - 1) return bad('toque_fuera_de_orden');
    const r = wheel.boost(s, i, c.now, c.rng, x);
    return r.ok ? { ok: true, state: r.state, out: { reward: r.reward, tier: r.tier, upgraded: r.upgraded } } : bad(r.error);
  },
  'ruleta.cobrar': (s, [index, bonus, matchId], c) => {
    const x = flag(bonus);
    const i = spinOf(s, spinIdx(index, x), x, matchId);
    if (i === null) return bad();
    const r = wheel.claim(s, i, c.now, x);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given, already: r.already } } : bad(r.error);
  },
  /** x2 con anuncio (PENDIENTE: comprobar el anuncio en el servidor) */
  'ruleta.anuncio': (s, [index, bonus, matchId], c) => {
    const x = flag(bonus);
    const i = spinOf(s, spinIdx(index, x), x, matchId);
    if (i === null) return bad();
    const r = wheel.claimAdBonus(s, i, c.now, x);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },

  // ---------------------------------------------------------------- cofre (domain/chest.ts)
  /** abrir el cofre; `anuncio` = se vio un anuncio para abrirlo ya (PENDIENTE: comprobar el anuncio) */
  'cofre.abrir': (s, [anuncio], c) => {
    const o = openChest(s, c.now, flag(anuncio));
    return o ? { ok: true, state: o.state, out: { reward: o.reward, level: o.level } } : bad('no_listo');
  },

  // ---------------------------------------------------------------- premio diario (domain/dailyLogin.ts)
  /** `guia` = el premio fijo de la guía del nivel 3: solo el PRIMER cobro de la cuenta y con esa guía sin hacer */
  'diario.cobrar': (s, [guia], c) => {
    const g = flag(guia) && !isTutorialSeen(s, GUIDE.daily) && !s.login.last;
    const r = claimLogin(s, c.now, g ? TUTORIAL_LOGIN_REWARD : undefined);
    return { ok: true, state: r.state, out: { given: r.given, day: r.day } };
  },
  /** x2 con anuncio (PENDIENTE: comprobar el anuncio); el de la guía, solo con un único día cobrado y la guía sin hacer */
  'diario.anuncio': (s, [guia], c) => {
    const g = flag(guia) && !isTutorialSeen(s, GUIDE.daily) && (s.login.days ?? []).length <= 1;
    const r = claimLoginAdBonus(s, c.now, g ? TUTORIAL_LOGIN_REWARD : undefined);
    return { ok: true, state: r.state, out: { given: r.given } };
  },

  // ---------------------------------------------------------------- regalo gratis de la Tienda (domain/shopGift.ts)
  /** `guia` = el regalo de la guía de la tienda (nivel 5): una sola vez aunque ya se cobrara el del día */
  'tienda.regalo': (s, [guia], c) => {
    const g = flag(guia) && !isTutorialSeen(s, GUIDE.shopGift);
    const r = claimGift(s, c.now, c.rng, 0, g);
    if (!r.ok) return bad(r.error);
    // la guía queda hecha con el mismo cobro: no se puede repetir
    const state = g ? { ...r.state, tutorial: [...new Set([...(r.state.tutorial ?? []), GUIDE.shopGift])] } : r.state;
    return { ok: true, state, out: { amount: r.amount, kind: r.kind } };
  },

  // ---------------------------------------------------------------- Tienda (domain/shopRotation.ts, operations.ts)
  /**
   * (cambio 832) COMPRAR en la Tienda: el precio lo calcula el servidor con la oferta de ESA hora (la app manda el que vio: si cambió,
   * 'price_changed'). `keep` = lo comprado en esta ventana (sigue saliendo como COMPRADO): solo cuenta lo que de verdad tiene.
   */
  'tienda.comprar': (s, [item, price, keep], c) => {
    const i = id(item, 60);
    const p = idx(price, 1_000_000);
    if (!i || p === null || (keep !== undefined && !Array.isArray(keep))) return bad();
    const k = ((keep as unknown[] | undefined) ?? []).filter((x): x is ItemId => typeof x === 'string' && s.owned.includes(x as ItemId)).slice(0, 20);
    const r = purchaseOffered(s, i as ItemId, c.now, { price: p, keep: k });
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** CAMBIO de ofertas de una categoría (una vez por semana, cobra dinero) */
  'tienda.cambiar': (s, [kind], c) => {
    if (typeof kind !== 'string' || kind.length > 20) return bad();
    const r = rerollShop(s, kind as ItemKind, c.now);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** ULTI sorpresa de la Tienda: dar vuelta cada espacio da 1 de EXP, una vez por cuenta */
  'tienda.revelar': (s, [slot]) => {
    const i = idx(slot, ROTATION_SHOW);
    if (i === null) return bad();
    const mark = `shop-ulti-reveal-${i}`;
    if ((s.tutorial ?? []).includes(mark)) return { ok: true, state: s, out: { gained: 0 } };
    const xp = addXp(s, 1);
    if (!xp.ok) return bad(xp.error);
    const m = markTutorialSeen(xp.state, mark);
    return m.ok ? { ok: true, state: m.state, out: { gained: xp.xp.gained } } : bad(m.error);
  },
  /** DEFENSIVO de una mascota (MASCOTAS): solo con las mascotas abiertas */
  'mascota.comprar': (s, [pet]) => {
    if (typeof pet !== 'string' || !Object.prototype.hasOwnProperty.call(PET_DEFENSIVE, pet)) return bad();
    if (!petsUnlocked(s)) return bad('locked');
    if (!petOwned(s, pet as MascotaId)) return bad('not_owned'); // (16-12-2026) primero la mascota (mascota.adoptar)
    const r = purchase(s, itemId.defensive(PET_DEFENSIVE[pet as MascotaId]));
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** (16-12-2026, usuario) la MASCOTA misma (aparte de su DEFENSIVO): solo con las mascotas abiertas; el precio lo pone el catálogo */
  'mascota.adoptar': (s, [pet]) => {
    if (typeof pet !== 'string' || !Object.prototype.hasOwnProperty.call(PET_DEFENSIVE, pet)) return bad();
    if (!petsUnlocked(s)) return bad('locked');
    if (petOwned(s, pet as MascotaId)) return bad('already_owned');
    const r = purchase(s, itemId.mascota(pet as MascotaId));
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },

  // ---------------------------------------------------------------- Pase (domain/battlePass.ts)
  /** cobrar un nivel del pase (`track` free / prem); el SORPRESA lo sortea el servidor */
  'pase.cobrar': (s, [track, tier], c) => {
    const t = track === 'free' || track === 'prem' ? track : null;
    const n = idx(tier, 1000);
    if (!t || n === null) return bad();
    const r = bpClaim(s, t, n, c.rng);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given, dupCash: r.dupCash } } : bad(r.error);
  },
  'pase.bienvenida': (s, [track], c) => {
    const t = track === 'free' || track === 'prem' ? track : null;
    if (!t) return bad();
    const r = bpClaimWelcome(s, t, c.rng);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given, dupCash: r.dupCash } } : bad(r.error);
  },
  /** bonus de la temporada completa: una ruleta extra */
  'pase.bonus': (s) => {
    const r = bpClaimBonus(s);
    return r.ok ? { ok: true, state: r.state, out: { bonusIndex: r.bonusIndex } } : bad(r.error);
  },
  /** Pase Premium con dinero virtual (con dinero real: 'real_money', pendiente de la tienda de la app) */
  'pase.premium': (s) => {
    const r = bpBuyPremium(s);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },

  // ---------------------------------------------------------------- Maestría (operations.ts)
  /** (cambio 834) cobrar un nivel de maestría de un personaje; el PREMIO OCULTO lo sortea el servidor */
  'maestria.cobrar': (s, [skin, level], c) => {
    const k = id(skin, 40);
    const n = idx(level, 1000);
    if (!k || n === null) return bad();
    const r = claimMasteryReward(s, k, n, c.rng);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given, styleGranted: r.styleGranted, emote: r.emote, dupCash: r.dupCash } } : bad(r.error);
  },
  /** x2 con anuncio de un nivel ya cobrado (una vez por nivel) */
  'maestria.anuncio': (s, [skin, level]) => {
    const k = id(skin, 40);
    const n = idx(level, 1000);
    if (!k || n === null) return bad();
    const r = claimMasteryAdBonus(s, k, n);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },

  // ---------------------------------------------------------------- Evolución del DEFENSIVO (defensiveEvolution.ts)
  /** (15-12-2026) cobrar el siguiente nivel de la evolución de un defensivo (EXP, dinero del nivel; el 5 deja la evolución lista) */
  'defensivo.cobrar': (s, [defensive, level]) => {
    const d = typeof defensive === 'string' && isDefensivePower(defensive) ? defensive : null;
    const n = idx(level, DEF_EVO.levels + 1);
    if (!d || n === null) return bad();
    const r = claimDefEvo(s, d, n);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },
  /** (15-12-2026) activar o desactivar la evolución de un defensivo (solo con el nivel 5 cobrado) */
  'defensivo.evolucion': (s, [defensive, on]) => {
    const d = typeof defensive === 'string' && isDefensivePower(defensive) ? defensive : null;
    if (!d || typeof on !== 'boolean') return bad();
    const r = setDefEvoActive(s, d, on);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  // ---------------------------------------------------------------- Ligas (ranked.ts, league2v2.ts)
  /** entrar a una partida de LIGA: el servidor cobra la entrada según la liga, la apuesta (de la lista) y el MODO RIESGO */
  'liga.entrar': (s, [match, bet], c) => {
    const m = id(match, 60);
    if (!m || typeof bet !== 'number') return bad();
    const r = enterRanked(s, m, bet, c.now);
    return r.ok ? { ok: true, state: r.state, out: { entry: r.entry, prize: r.prize, risk: r.risk } } : bad(r.error);
  },
  /**
   * liquidar la partida de liga pendiente (idempotente). OJO: contra bots el resultado lo dice la app (hasta que se revisen los partidos);
   * 'opponent_left' no se acepta de la app (eso lo decide el servidor en los partidos online).
   */
  'liga.liquidar': (s, [match, outcome], c) => {
    const m = id(match, 60);
    if (!m || (outcome !== 'win' && outcome !== 'loss' && outcome !== 'surrender')) return bad();
    const r = settleRanked(s, m, outcome, c.now);
    return r.ok ? { ok: true, state: r.state, out: { settlement: r.settlement } } : bad(r.error);
  },
  /** al abrir el juego: la partida de liga que quedó a medias cuenta como abandono */
  'liga.abandono': (s, _a, c) => ({ ok: true, state: abandonPending(s, c.now) }),
  /** premio semanal de la liga 1v1 (lo calcula el cierre de semana; cada semana una vez) */
  'liga.semana': (s, [week]) => {
    const w = id(week, 20);
    if (!w) return bad();
    const r = claimWeekly(s, w);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },
  'liga2v2.semana': (s, [week]) => {
    const w = id(week, 20);
    if (!w) return bad();
    const r = claimWeekly2v2(s, w);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },

  // ---------------------------------------------------------------- Partido (matchRewards.ts)
  /**
   * (cambio 835) PREMIOS DEL PARTIDO (una vez por partido): la app dice cómo terminó; los montos los calcula el servidor. Va DESPUÉS de
   * liga.liquidar (la liga ya pagó su apuesta) y antes de ruleta.victoria.
   */
  'partido.fin': (s, [match, report], c) => {
    const m = id(match, 60);
    const r = matchReport(report);
    if (!m || !r) return bad();
    // (cambio 839) partido ONLINE: el resultado lo paga el servidor al terminar ('partido.online'); de la app solo valen las MISIONES
    const paid = r.lan && c.server ? payMissionsOnly(s, m, r, c.now) : finishMatch(s, m, r, c.now);
    // (15-12-2026) los usos de DEFENSIVO suben su EVOLUCIÓN (una vez por partido, también en los online)
    return paid.ok ? { ...paid, state: applyDefensiveUses(paid.state, m, r.defUses, c.now) } : paid;
  },
  // ---------------------------------------------------------------- Cuenta, tutorial, zona y avisos de liga (cambio 836)
  /** cambiar el NOMBRE (cuesta dinero) */
  'nombre.cambiar': (s, [name]) => {
    if (typeof name !== 'string' || name.length > 40) return bad();
    const r = renamePlayer(s, name);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** REGALOS del tutorial de los niveles ya alcanzados (idempotente) */
  'tutorial.regalos': (s) => {
    const r = grantTutorialGifts(s);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** (cambio 966) TIENDA del tutorial (nivel 5): completa el dinero hasta el precio del defensivo si no alcanza (sin argumentos: decide el estado) */
  'tutorial.dinero': (s) => {
    const r = topUpTutorialShopCash(s);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** ZONA: subir un atributo de un personaje con 1 Rayo */
  'zona.mejorar': (s, [stat, skin]) => {
    const k = (ZONE_STAT_KEYS as readonly unknown[]).includes(stat) ? (stat as ZoneStatKey) : null;
    const sk = id(skin, 40);
    if (!k || !sk) return bad();
    const r = upgradeZoneStat(s, k, sk);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** la animación de ascenso / el aviso de descenso de la liga ya se vio */
  'liga.visto': (s) => ({ ok: true, state: markRankedSeen(s) }),
  'liga2v2.visto': (s) => ({ ok: true, state: markLeague2v2Seen(s) }),
  /** el aviso de fin de temporada de la liga ya se vio */
  'liga.temporada_vista': (s) => (s.ranked.closedSeason ? { ok: true, state: { ...s, ranked: { ...s.ranked, closedSeason: undefined } } } : { ok: true, state: s }),
  /** (cambio 835) APUESTA DEL TUTORIAL de un partido sin terminar: se pierde la entrada (como rendirse) */
  'tutorial.abandono': (s) => {
    if (!tutorialBetLevel(s.level, false)) return { ok: true, state: s };
    const entry = Math.min(tutorialStakes(s.coins).entry, s.coins);
    if (entry <= 0) return { ok: true, state: s };
    const r = spendCoins(s, entry);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
};

const GUIDED = ['first', 'spin', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9'] as const;
const missionIds = (v: unknown): MissionId[] | null =>
  Array.isArray(v) && v.length <= 12 && v.every((x) => id(x, 40)) ? ([...new Set(v)] as MissionId[]) : null;
const int0 = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : null);

/** revisa el informe del partido que manda la app (cada campo con su tipo; si algo no cuadra, nada) */
function matchReport(v: unknown): MatchReport | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const x = v as Record<string, unknown>;
  const bools = ['win', 'surrendered', 'rivalLeft', 'lan', 'doubles', 'eventos', 'ranked', 'tutorial', 'l11', 'noBet', 'missionsRequired', 'mvp', 'tutBet'] as const;
  if (bools.some((k) => typeof x[k] !== 'boolean')) return null;
  const guide = x.guide === null ? null : (GUIDED as readonly unknown[]).includes(x.guide) ? (x.guide as MatchReport['guide']) : undefined;
  const missions = missionIds(x.missions);
  const missionList = x.missionList === null ? null : missionIds(x.missionList);
  const pg = int0(x.playerGames, 20);
  const rg = int0(x.rivalGames, 20);
  const skin = id(x.skin, 40);
  if (guide === undefined || !missions || missionList === undefined || (x.missionList !== null && !missionList) || pg === null || rg === null || !skin) return null;
  if (x.bet2v2 !== 1 && x.bet2v2 !== 2) return null;
  if (x.win === true && x.surrendered === true) return null;
  // (15-12-2026) usos de DEFENSIVO del partido: ids que existen y topes por partido
  let defUses: Record<string, number> | undefined;
  if (x.defUses !== undefined) {
    const e = x.defUses && typeof x.defUses === 'object' && !Array.isArray(x.defUses) ? Object.entries(x.defUses as Record<string, unknown>) : null;
    if (!e || e.length > 20) return null;
    defUses = {};
    for (const [k, v] of e) {
      if (!isDefensivePower(k) || int0(v, DEF_EVO.matchUseCap) === null) return null;
      defUses[k] = v as number;
    }
  }
  const b = x as Record<(typeof bools)[number], boolean>;
  return { win: b.win, surrendered: b.surrendered, rivalLeft: b.rivalLeft, lan: b.lan, doubles: b.doubles, eventos: b.eventos, ranked: b.ranked, tutorial: b.tutorial, guide, l11: b.l11, noBet: b.noBet, missions, missionList, missionsRequired: b.missionsRequired, playerGames: pg, rivalGames: rg, bet2v2: x.bet2v2, mvp: b.mvp, skin, tutBet: b.tutBet, ...(defUses ? { defUses } : {}) };
}

/**
 * (cambio 834) operaciones que la app NO puede pedir: las hace el propio servidor (p. ej. al abrir un regalo de amigo, que él guardó).
 */
const INTERNAL_OPS: Record<string, OpFn> = {
  /**
   * (cambio 839) PARTIDO ONLINE terminado: lo paga el servidor con SU resultado (quién ganó, juegos, si alguien se rindió o se fue), una vez
   * por sala. Las estadísticas online ya las anota él aparte (stats/matchStats.ts), por eso va como `lan`.
   */
  'partido.online': (s, [match, x], c) => {
    const m = id(match, 60);
    const o = x as { win?: unknown; surrendered?: unknown; rivalLeft?: unknown; doubles?: unknown; playerGames?: unknown; rivalGames?: unknown; bet2v2?: unknown; skin?: unknown } | null;
    if (!m || !o || typeof o !== 'object') return bad();
    const g = (v: unknown) => int0(v, 20) ?? 0;
    const skin = id(o.skin, 40) ?? s.equipped.skin;
    const win = o.win === true && o.surrendered !== true;
    const r = finishMatch(s, m, {
      win, surrendered: o.surrendered === true, rivalLeft: o.rivalLeft === true, lan: true, doubles: o.doubles === true,
      eventos: false, ranked: false, tutorial: false, guide: null, l11: false, noBet: false, missions: [], missionList: null, missionsRequired: false,
      playerGames: g(o.playerGames), rivalGames: g(o.rivalGames), bet2v2: o.bet2v2 === 2 ? 2 : 1, mvp: false, skin, tutBet: false,
    }, c.now);
    // (cambio 840) RULETA por la victoria (como en el teléfono: no si el rival se fue), con el id de la sala
    if (!r.ok || r.out.duplicate || !win || o.rivalLeft === true) return r;
    const w = wheel.recordWin(r.state, m, c.now);
    return w.ok ? { ok: true, state: w.state, out: { ...r.out, wheel: w.unlocked } } : r;
  },
  /**
   * (cambio 836) PANTALLA DE INICIO: nombre y el único personaje que se regala. La hace el servidor cuando la cuenta nueva sube su perfil
   * (PUT /api/perfil) con onboarding_listo: del perfil de la app solo toma el nombre y el personaje elegido.
   */
  'inicio.completar': (s, [name, skin]) => {
    if (typeof name !== 'string' || typeof skin !== 'string') return bad();
    const r = completeOnboarding(s, name, skin, ONBOARDING_SKINS);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  'amigos.regalo': (s, [kind, amount]) => {
    const k = kind === 'coins' || kind === 'coins2v2' || kind === 'xp' || kind === 'cash' ? (kind as FriendGiftKind) : null;
    if (!k || typeof amount !== 'number' || !Number.isInteger(amount) || amount < 1 || amount > 1000) return bad();
    const r = applyFriendGift(s, { id: 'x', fromName: '', kind: k, amount });
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
};

export function runInternalOp(s: PlayerState, name: string, args: readonly unknown[], ctx: OpCtx): OpOk | OpFail {
  const fn = Object.prototype.hasOwnProperty.call(INTERNAL_OPS, name) ? INTERNAL_OPS[name] : undefined;
  return fn ? fn(syncTime(s, ctx.now), args, ctx) : bad('operacion_desconocida');
}

/** operaciones que sortean algo: el teléfono espera la respuesta del servidor (no las calcula él) */
export const RANDOM_OPS = new Set(['ruleta.girar', 'tienda.regalo', 'pase.cobrar', 'pase.bienvenida', 'maestria.cobrar']);

export function runOp(s: PlayerState, name: string, args: readonly unknown[], ctx: OpCtx): OpOk | OpFail {
  const fn = Object.prototype.hasOwnProperty.call(OPS, name) ? OPS[name] : undefined;
  if (!fn) return bad('operacion_desconocida');
  if (!Array.isArray(args) || args.length > 8) return bad();
  return fn(syncTime(s, ctx.now), args, ctx);
}

/**
 * (cambio 836) todo lo que depende de la HORA, al día antes de cada operación (cierre de semana de las ligas, temporada del pase, día de
 * la ruleta, mascotas por liga). El teléfono lo hace al abrir cada pantalla; el servidor, aquí.
 */
export function syncTime(s: PlayerState, now: number): PlayerState {
  let n = syncRanked(s, now);
  n = syncLeague2v2(n, now);
  n = syncSeason(n);
  n = wheel.syncCycle(n, now);
  return syncPetsUnlock(n);
}

/** (cambio 836) personajes que se pueden elegir en la PANTALLA DE INICIO (todos menos el del final del Pase; Jun sí) */
const PASS_HERO = ((t) => (t.kind === 'character' ? t.skin : 'mai'))(BP_SEASON.tiers[BP_SEASON.tiers.length - 1].free);
export const ONBOARDING_SKINS: readonly string[] = CATALOG.filter((c) => c.id !== PASS_HERO || c.id === 'jun').map((c) => c.id);
