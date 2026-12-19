import Phaser from 'phaser';
import type { DoublesSkins } from '../characters/catalog';
import { FONT } from '../ui/theme';
import { XP_LOSS, XP_SURRENDER, XP_WIN } from '../config';
import { addCoins, addCoins2v2, addXp, getProfile } from '../logic/Profile';
import { loadBet2v2 } from '../ui/PlayEntry2v2';
import { COINS_2V2, friendly2v2 } from '../domain/coins2v2';
import { applyCharColor } from '../fx/CharColorFx';
import { sfx } from '../fx/sfx';
import { arcadeButton } from '../ui/modeButtons';
import { fitText } from '../ui/fitText';
import { type RankId } from '../domain/ranks';
import type { EventoMapId } from '../domain/eventosConfig';
import type { EventosSummary } from '../logic/eventos/EventosRun';
import { resetMatchEnd } from '../fx/matchEnd';
import { grantTutorialSpin, markTutorialWheelPresented, markWheelPresented, prefetchWheelExtras, recordMatchWin, wheelNeedsPresent, wheelSpin, wheelStatuses } from '../logic/Wheels';
import { GUIDE_FIRST_WHEEL, type GuidedMatch } from '../domain/tutorial';
import { openWheel, WheelScene } from './WheelScene';
import type { MasteryGain } from './MasteryScene';
import { masteryLevel } from '../domain/characterPassives';
import { coin2v2Image, coinIcon, drawWheelFace, drawXpIcon } from '../ui/wheelArt';
import { WHEEL } from '../domain/wheelConfig';
import { getPlayer } from '../domain/playerStore';
import { MISSIONS, missionCoins, missionDef, missionReward, type MissionId } from '../domain/matchMissions';
import { myLeague, myPosition, rankedState, settleCurrentRanked } from '../logic/Ranked';
import { matchStakes } from '../domain/rankedConfig';
import { isDevMode } from '../domain/devMode';
import { recordPlayed, recordWin } from '../logic/Stats';
import { showInterstitial } from '../ads/ads';
import { ambienteEdges, footerDark } from '../view/CourtView';
import { tutorialBetLevel, xpToLevelUp } from '../domain/tutorialMatch';
import { startTutorialBet, takeTutorialBet, type TutorialBetResult } from '../logic/tutorialBet';
import type { MatchReport, MatchRewards } from '../domain/matchRewards';
import { guardTutorialPay, playOp, warmUpServer } from '../net/gameOps';
import type { EndClip } from '../objects/NxoActor';
import { addPortrait } from '../characters/portrait';
import type { SkinId } from '../characters/skins';
/** (27-11-2026, usuario) desde este nivel cuentan las RACHAS (y se ven en el VS) */
export { STREAK_LEVEL } from '../domain/matchRewards'; // (cambio 835) vive en domain/matchRewards.ts

type DuelClips = { idle: EndClip; victory: EndClip; defeat: EndClip };
/** Lo que muestran los dos cuadros del duelo: entrada de cada uno, bolsa y cambio neto. `demo` = solo visual (sin monedas). */
type Duel = { entry: number; pot: number; delta: number; demo: boolean; /** 2v2: dos personajes por cuadro y monedas 2v2 */ two?: boolean };

/** Id único de partida (ruletas: cada partida se cuenta una sola vez). */
function newMatchId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const a = new Uint32Array(4);
  c?.getRandomValues?.(a);
  return `m-${Date.now().toString(36)}-${[...a].map((x) => x.toString(36)).join('')}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Overlay de fin de partido. Se lanza ENCIMA de la escena del partido (que sigue visible detrás,
 * con la cámara alejada y los personajes celebrando / decepcionados). No tiene fondo propio.
 *
 * Contenido: anuncio VICTORIA/DERROTA + ganador · marcador final real · XP (con conteo y barra)
 * · ranking (solo si llega `ranked`, p. ej. partida clasificatoria desbloqueada) · CONTINUAR / REVANCHA.
 */
export interface MatchEndData {
  guide?: GuidedMatch;
  /** (03-12-2026, usuario) partido 2v2 de la guía del nivel 11: sin apuesta (no se cobran ni pagan monedas 2v2 y no se muestra) */
  noBet?: boolean;
  /** pose final de cada lado (textura + frame), para el duelo Ranked */
  poses?: { me?: { key: string; frame: number }; rival?: { key: string; frame: number } };
  /** clips DE FRENTE de cada lado (reposo en bucle; luego victoria o derrota) con su ancla y alto de pie (NxoActor.endClips) */
  clips?: { me?: DuelClips; rival?: DuelClips };
  /** 2v2: clips del compañero (me) y del segundo rival (rival) */
  clips2?: { me?: DuelClips; rival?: DuelClips };
  skins?: { me?: SkinId; rival?: SkinId; mate?: SkinId; rival2?: SkinId };
  /** 2v2: puntos ganados por cada jugador (me, compañero, rival 1 = el activo, rival 2) */
  pointStats?: { me: number; ally: number; r1: number; r2: number };
  win: boolean;
  surrendered?: boolean;
  /** (19-11-2026) el RIVAL humano se rindió o se fue (1v1 online): EXP reducida (95 si ganaste ≥ 1 juego, si no 0) */
  rivalLeft?: boolean;
  playerName: string;
  rivalName: string;
  /** juegos ganados (formato actual: mejor de GAMES_TO_WIN*2-1 juegos) */
  playerGames: number;
  rivalGames: number;
  /** para REVANCHA (misma lógica que antes: reiniciar el partido con el mismo rival) */
  botName: string;
  /** nivel del rival: la revancha es contra el mismo rival (misma dificultad) */
  rivalLevel?: number;
  /** (25-11-2026) rival del 1v1 elegido por la búsqueda (modo desarrollo); la revancha lo repite */
  rivalSkin?: string;
  /** (09-12-2026) nivel del bot sorteado (modo desarrollo): la revancha lo repite */
  botRank?: string;
  /** (21-11-2026) 2v2 contra bots: la REVANCHA vuelve a ser 2v2 con los mismos nombres */
  doubles?: { allyName: string; rival2Name: string; duo?: DoublesSkins };
  /** partido en red (multijugador 1v1): REVANCHA vuelve a buscar rival */
  lan?: boolean;
  /** (24-11-2026, usuario) partido del TUTORIAL: gane o pierda, da justo la EXP del siguiente nivel (domain/tutorialMatch.ts) */
  tutorial?: boolean;
  /** (03-12-2026) APUESTA DEL TUTORIAL liquidada en esta pantalla (logic/tutorialBet.ts): 100 → 200 */
  tutBet?: TutorialBetResult;
  /** (24-11-2026) misiones del tutorial de ese nivel (domain/tutorialMissions.ts); sin ellas, las normales. Sin TODAS hechas no se sube */
  missionList?: MissionId[];
  /** (15-12-2026) usos de cada DEFENSIVO en el partido (evolución del defensivo) */
  defUses?: Record<string, number>;
  /** (24-11-2026) en ese nivel las misiones son obligatorias para subir */
  missionsRequired?: boolean;
    /** clave de la escena del partido (la rellena playMatchEnd) */
  matchKey?: string;
  /**
   * SOLO partidas Ranked. Lo rellena esta escena al liquidar la partida pendiente (logic/Ranked.ts):
   * el partido (MatchScene) no necesita saber nada de Ranked. `delta` = monedas netas (premio − entrada).
   */
  ranked?: { delta: number; rank: RankId; level: number; position?: number; promotedTo?: RankId; bet?: number; entry?: number; pot?: number };
  /**
   * (09-12-2026, usuario) ME GUSTA del 2v2 (resultado): ids de cada card (host / guest = los dos humanos o tú y tu compañero bot; b1 / b2 = los
   * rivales bot), qué bots dan su me gusta en este teléfono, cómo se envía el tuyo (online) y cómo llegan los del otro teléfono.
   */
  likes?: {
    ids: { me: string; ally: string; r1: string; r2: string };
    bots: string[];
    send?: (from: string, to: string) => void;
    listen: (cb: (from: string, to: string) => void) => void;
  };
  /** MISIONES POR PARTIDA cumplidas (docs/MISIONES.md; desde el 23-11-2026 también en el 2v2, las mismas). Sin el campo no hay sección ADICIONALES */
  missions?: MissionId[];
  /**
   * (08-12-2026, usuario) partido de EVENTOS (botón TORNEO): sin monedas, monedas 2v2, liga, rachas, ruleta, misiones ni maestría. En vez de las
   * recompensas, el RESUMEN (retos, errores, qué practicar). CONTINUAR vuelve a la lista de mapas y OTRA VEZ repite el mismo mapa.
   */
  eventos?: { map: EventoMapId; summary: EventosSummary; ambiente: string };
}

const NAVY = 0x0b1733;
type MatchWheelData = { _matchId?: string; _wheel?: number | null; _playedId?: string; _tutWheel?: number; _tutWheelId?: string };
const NEON = 0x3a7bff;
const GOLD = 0xffc42e;
const duelCoinIndex = (rank: RankId, tutorial: boolean) => tutorial ? 2 : rank === 'bronze' ? 4 : rank === 'silver' ? 3 : rank === 'gold' ? 4 : 5;
/** alto de los 3 cuadros de recompensa (monedas · EXP · ruleta) */
const CARD_H = 196;
/** (08-12-2026) EVENTOS: alto del resumen (retos en 2 columnas, errores y qué practicar), en lugar de los cuadros de recompensa */
const EV_ROW = 25;
const evSummaryH = (s: EventosSummary) => 44 + Math.ceil(s.retos.length / 2) * EV_ROW + 12 + 62 + 34 + s.tips.length * 26 + 8;
const REWARD_CARD_START_MS = 750;
const REWARD_CARD_STEP_MS = 380;
const DUEL_START_MS = REWARD_CARD_START_MS + REWARD_CARD_STEP_MS * 3;
const DUEL_TRANSFER_MS = 3000;
/** alto extra del panel con el duelo de apuestas Ranked */
const RANKED_H = 286;
/** alto de la sección ADICIONALES (misiones por partida): cabecera + 4 cards */
const ADD_H = 200; // (19-11-2026, usuario) fila de la cabecera más alta (176 → 200): el total de monedas tiene aire arriba y abajo
const ADD_CARD_H = 126;
/** alto de los cuadros de los personajes del duelo */
const DUEL_BOX_H = 214;
/**
 * (23-11-2026, usuario) 2v2: el duelo lleva las MONEDAS 2v2 de cada equipo ARRIBA de su card (fila propia de DUEL_2V2_COIN_ROW) y dentro de la card
 * 2 filas × 2 columnas: los dos personajes y, debajo de cada uno, sus puntos. Alto extra del panel respecto de RANKED_H.
 */
const DUEL_2V2_COIN_ROW = 46; // (03-12-2026, usuario) placa de monedas más alta y más aire hasta la card (24 -> 46)
/** (18-12-2026, usuario) 1v1 y 2v2: aire bajo las 2 cards del duelo (verde y roja): la pastilla del ME GUSTA cuelga de su borde y chocaba con lo de abajo */
const DUEL_LIKE_PAD = 26;
/** (18-12-2026, usuario) 2v2: las 2 cards del duelo son más altas HACIA ABAJO (el contenido queda igual): la pastilla del ME GUSTA, que cuelga del borde
 * de abajo, chocaba con las placas de PUNTOS */
const DUEL_2V2_LIKE_ROOM = 18;
/** 2v2: aire extra entre las 4 cards de ADICIONALES y el borde de abajo del panel (23-11-2026, usuario) */
const ADD_2V2_PAD = 18;
/** 2v2: el panel del resultado casi a todo el ancho (margen de cada lado) */
const RESULT_PANEL_SIDE_PADDING = 0.02;
/** zoom al que llega el mapa de atrás cuando terminan de pasar las monedas (parte de 0,9, el de matchEnd.ts) */
const MAP_ZOOM_END = 0.74;
/** (23-11-2026, usuario) cuánto MÁS cerca que "imagen entera en pantalla" queda el mapa en la pantalla de resultados */
const MAP_FIT_CLOSER = 1.3;
/** (09-12-2026) el alejamiento llega por lo menos a esta fracción del zoom con que empieza (siempre se nota) */
const MAP_OUT_MIN = 0.75;

// (17-11-2026) moneda: imagen moneda-1.webp — la moneda dibujada local (drawCoin) se quitó: ahora coinIcon (ui/wheelArt)

/**
 * Poses de la tarjeta de resultado de MAI de frente, cortadas de su hoja nueva (tools/build-end-poses.mjs): la hoja de
 * frente que usa el partido es la antigua, sin derrota y con la raqueta en la otra mano.
 */
const MAI_END = { dir: 'assets/characters/mai-front-end', cell: { w: 192, h: 128 }, clips: { idle: { fps: 9, loop: true }, victory: { fps: 10, loop: false }, defeat: { fps: 10, loop: false } } } as const;
const maiEndKey = (c: keyof typeof MAI_END.clips) => `mai-front-end-${c}`;

/** Reacción de ME GUSTA de los personajes que perdieron la apuesta: 2 cuadros, misma caja 3:4 de sus poses frontales. */
const LIKE_CELL = { w: 768, h: 1024 } as const;
/** (18-12-2026) hojas de "me gusta" de 1774 × 887 (dos cuadros de 887 × 887): con LIKE_CELL quedaban sin cuadros y no se veía el pulgar */
const LIKE_CELL_WIDE = { w: 887, h: 887 } as const;
const LIKE_WIDE = new Set<string>(['mat', 'jun', 'gus', 'mai', 'flo', 'isa', 'net']);
const LIKE_SKINS = ['nxo', 'mat', 'jun', 'zac', 'gus', 'rin', 'mai', 'flo', 'isa', 'net'] as const;
const likeKey = (skin?: SkinId) => (skin && (LIKE_SKINS as readonly string[]).includes(skin) ? `end-like-${skin}` : null);
const likeFile = (skin: string) => `assets/characters/${skin}-front-v2/like-2f.webp`;

/** Clips de la tarjeta: los del personaje, salvo MAI de frente, que usa sus poses nuevas (si cargaron). */
function endPosesFor(scene: Phaser.Scene, clips?: DuelClips): DuelClips | undefined {
  if (!clips || !clips.idle.key.startsWith('mai-front')) return clips;
  // (17-11-2026) con su pack HD conectado (mai-front-v2) ya trae victoria y derrota buenas: las poses viejas solo sin él
  if (scene.textures.exists('maif-x-defeat')) return clips;
  const k = (c: keyof typeof MAI_END.clips): EndClip | null => {
    const key = maiEndKey(c);
    return scene.textures.exists(key) && scene.anims.exists(key) ? { key, last: 7, origin: { x: 0.5, y: 1 }, standHeight: MAI_END.cell.h } : null;
  };
  const idle = k('idle');
  if (!idle) return clips;
  return { idle, victory: k('victory') ?? idle, defeat: k('defeat') ?? idle };
}

/**
 * Derrota que se QUEDA abajo: algunas hojas (NXO de frente) bajan y luego vuelven a la pose de pie, así que su último
 * frame no parece una derrota. Se mide el alto de la silueta de cada frame y, si el más bajo no es el último, se crea
 * (una vez) la animación `<key>-hold` del frame 0 al más bajo, para terminar ahí. Devuelve la clave a reproducir.
 */
function defeatHoldKey(scene: Phaser.Scene, key: string): string {
  const hold = `${key}-hold`;
  if (scene.anims.exists(hold)) return hold;
  const anim = scene.anims.get(key);
  if (!anim) return key;
  const frames = anim.frames;
  let low = frames.length - 1;
  try {
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (!ctx) return key;
    let best = Infinity;
    frames.forEach((af, i) => {
      const fr = af.frame;
      const src = fr.source.image as CanvasImageSource;
      cv.width = fr.cutWidth;
      cv.height = fr.cutHeight;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(src, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
      const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let top = cv.height, bot = -1;
      for (let y = 0; y < cv.height; y++)
        for (let x = 0; x < cv.width; x++)
          if (px[(y * cv.width + x) * 4 + 3] > 60) {
            if (y < top) top = y;
            bot = y;
          }
      const h = bot - top;
      if (bot >= 0 && h < best - 1) {
        best = h;
        low = i;
      }
    });
  } catch {
    return key;
  }
  if (low >= frames.length - 1) return key;
  scene.anims.create({
    key: hold,
    frames: frames.slice(0, low + 1).map((f) => ({ key: f.textureKey, frame: f.textureFrame })),
    frameRate: anim.frameRate,
    repeat: 0,
  });
  return hold;
}

/** Silueta del primer frame de una textura: centro x, pies (fila más baja con píxeles) y alto, en px del frame. */
type Sil = { cx: number; bottom: number; h: number; w: number; fw: number; fh: number };
const SIL = new Map<string, Sil | null>();
/** (18-12-2026) `frame`: la silueta de otro cuadro (el pulgar se mide contra el cuadro de derrota que se ve en ese momento) */
function silhouette(scene: Phaser.Scene, key: string, frame: string | number = 0) {
  const ck = frame === 0 ? key : `${key}#${frame}`;
  if (SIL.has(ck)) return SIL.get(ck)!;
  let res: Sil | null = null;
  try {
    const fr = scene.textures.getFrame(key, frame);
    const src = fr?.source.image as CanvasImageSource | undefined;
    if (fr && src) {
      const cv = document.createElement('canvas');
      cv.width = fr.cutWidth;
      cv.height = fr.cutHeight;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(src, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
        const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
        let x0 = cv.width, x1 = -1, y0 = cv.height, y1 = -1;
        for (let y = 0; y < cv.height; y++) {
          for (let x = 0; x < cv.width; x++) {
            if (px[(y * cv.width + x) * 4 + 3] > 60) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
        if (x1 >= 0) res = { cx: (x0 + x1 + 1) / 2, bottom: y1 + 1, h: y1 + 1 - y0, w: x1 + 1 - x0, fw: fr.cutWidth, fh: fr.cutHeight };
      }
    }
  } catch {
    res = null;
  }
  SIL.set(ck, res);
  return res;
}

export class MatchEndScene extends Phaser.Scene {
  static readonly KEY = 'MatchEnd';
  private d!: MatchEndData;

  constructor() {
    super(MatchEndScene.KEY);
  }

  preload() {
    if (this.d?.noBet !== true && !this.d?.doubles) {
      const ranked = this.d?.ranked;
      const rank: RankId = ranked?.rank ?? myLeague();
      const coinIndex = duelCoinIndex(rank, !!this.d?.tutorial);
      const key = `rank-coin-${coinIndex}`;
      if (!this.textures.exists(key)) this.load.image(key, `assets/monedas-${coinIndex}.webp`);
    }
    for (const c of Object.keys(MAI_END.clips) as (keyof typeof MAI_END.clips)[]) {
      const key = maiEndKey(c);
      if (!this.textures.exists(key)) this.load.spritesheet(key, `${MAI_END.dir}/${c}.webp`, { frameWidth: MAI_END.cell.w, frameHeight: MAI_END.cell.h });
    }
    const skins = Object.values(this.d?.skins ?? {}).filter((s): s is SkinId => !!s);
    for (const skin of skins) {
      const key = likeKey(skin);
      const cell = LIKE_WIDE.has(skin) ? LIKE_CELL_WIDE : LIKE_CELL;
      if (key && !this.textures.exists(key)) this.load.spritesheet(key, likeFile(skin), { frameWidth: cell.w, frameHeight: cell.h });
    }
  }

  /** Animaciones de las poses de MAI (globales; una vez). */
  private ensureMaiEndAnims() {
    for (const [c, info] of Object.entries(MAI_END.clips) as [keyof typeof MAI_END.clips, { fps: number; loop: boolean }][]) {
      const key = maiEndKey(c);
      if (!this.textures.exists(key) || this.anims.exists(key)) continue;
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(key, { start: 0, end: 7 }), frameRate: info.fps, repeat: info.loop ? -1 : 0 });
    }
  }

  private ensureLikeAnims() {
    for (const skin of LIKE_SKINS) {
      const key = `end-like-${skin}`;
      if (!this.textures.exists(key) || this.anims.exists(key)) continue;
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(key, { start: 0, end: 1 }), frameRate: 7, repeat: 0 });
    }
  }

  init(data: MatchEndData) {
    this.d = data;
  }

  create() {
    this.ensureMaiEndAnims();
    this.ensureLikeAnims();
    // La guía del 2v2 del nivel 11 se completa al ganar.
    if (this.registry.get('tut.l11Pending')) {
      this.registry.remove('tut.l11Pending');
      this.d.noBet = true;
      (this.d as MatchEndData & { _l11?: boolean })._l11 = true; // (cambio 835) el aviso lo marca 'partido.fin' al ganar
    }
    const W = this.scale.width;
    const H = this.scale.height;
    const d = this.d;
    const win = d.win;

    // (18-11-2026, usuario) saldo ANTES de los premios de esta pantalla (apuesta Ranked, partida, misiones): lo que entre se ve
    // volar al monedero del MENÚ antes de la EXP (registry 'menu.coinGain', MenuScene.playMatchCoins)
    const cstore = d as MatchEndData & { _coinsAtStart?: number; _leagueAtStart?: number };
    if (cstore._coinsAtStart === undefined) cstore._coinsAtStart = getPlayer().coins;
    // neto semanal de la LIGA antes de liquidar: lo que suba (apuesta Ranked ganada) vuela también a la card de la liga del MENÚ
    if (cstore._leagueAtStart === undefined) cstore._leagueAtStart = getPlayer().ranked.weekNet;
    // Ranked: liquida UNA vez la partida con entrada pagada (victoria / derrota / rendición)
    const rstore = d as MatchEndData & { _rankedDone?: boolean };
    if (!rstore._rankedDone) {
      rstore._rankedDone = true;
      const pend = rankedState().pending;
      const st = settleCurrentRanked(d.surrendered ? 'surrender' : win ? 'win' : 'loss');
      if (st && !st.duplicate && pend)
        d.ranked = { delta: st.delta, rank: st.league, level: getPlayer().level, position: myPosition(), promotedTo: st.promotedTo ?? undefined, bet: pend.bet, entry: pend.entry, pot: pend.prize };
    }

    // (10-12-2026, usuario, cambio 835) PREMIOS DEL PARTIDO en un solo paso por el servidor ('partido.fin', domain/matchRewards.ts): EXP,
    // monedas, MONEDAS 2v2, MVP, misiones, maestría, rachas, estadísticas, avisos de la guía y la APUESTA DEL TUTORIAL (niveles 10 a 19).
    // Una vez por partido aunque la escena se repita: lo que devuelve queda en `_rw` y lo usa la pantalla
    const rw = d as MatchEndData & { _rw?: MatchRewards | null; _payId?: string; _l11?: boolean };
    if (rw._rw === undefined) {
      rw._payId = newMatchId();
      const ps = d.pointStats;
      const max = ps ? Math.max(ps.me, ps.ally, ps.r1, ps.r2) : 0;
      const g = (n: number) => Math.max(0, Math.min(20, Math.floor(n) || 0));
      const report: MatchReport = {
        win: !!win && !d.surrendered,
        surrendered: !!d.surrendered,
        rivalLeft: !!d.rivalLeft,
        lan: !!d.lan,
        doubles: !!d.doubles,
        eventos: !!d.eventos,
        ranked: !!d.ranked,
        tutorial: !!d.tutorial,
        guide: d.guide ?? null,
        l11: !!rw._l11,
        noBet: !!d.noBet,
        missions: d.missions ?? [],
        missionList: d.missionList ?? null,
        missionsRequired: !!d.missionsRequired,
        playerGames: g(d.playerGames),
        rivalGames: g(d.rivalGames),
        bet2v2: loadBet2v2() === 2 ? 2 : 1,
        mvp: !!ps && max > 0 && ps.me === max,
        skin: d.skins?.me ?? getProfile().skin,
        tutBet: takeTutorialBet(this.registry),
        ...(d.defUses ? { defUses: d.defUses } : {}),
      };
      const res = playOp('partido.fin', [rw._payId, report]);
      rw._rw = res.ok ? (res.out as MatchRewards) : null;
      // (cambio 864) partido del TUTORIAL ganado que sube de nivel: si al servidor no le llega, se le vuelve a mandar (net/gameOps.ts)
      if (rw._rw && report.tutorial && report.win && rw._rw.xp.after.level > rw._rw.xp.before.level) guardTutorialPay(rw._payId, report, rw._rw.xp.after.level);
      if (rw._rw?.tutBet) d.tutBet = rw._rw.tutBet;
    }

    const wstore = d as MatchEndData & MatchWheelData;
    // partidas jugadas (PERFIL): toda partida terminada, también la rendida; una sola vez aunque la escena se repita
    // (10-12-2026, usuario, cambio 824) ESTADÍSTICAS por modo, una vez por partido: aquí solo los partidos contra bots (los online los
    // anota el servidor al terminar)
    if (!wstore._playedId && !d.eventos) {
      recordPlayed((wstore._playedId = newMatchId())); // (las RACHAS y las ESTADÍSTICAS van en 'partido.fin')
    }
    if (win && !d.surrendered && !wstore._matchId && !d.eventos) {
      wstore._matchId = d.guide === 'first' ? GUIDE_FIRST_WHEEL : ((d as MatchEndData & { _payId?: string })._payId ?? newMatchId()); // (cambio 840) el mismo id del pago: el servidor solo da ruleta a un partido pagado
      recordWin(wstore._matchId);
      if (!d.rivalLeft) {
        if (d.tutorial) {
          // Una ruleta por nivel superado con sus misiones, fuera del tope diario.
          const allM = !d.missionsRequired || !d.missionList || d.missionList.every((id) => d.missions?.includes(id));
          if (allM) {
            const tutId = d.guide === 'first' ? GUIDE_FIRST_WHEEL : `tutorial-level:${getPlayer().level}`;
            const index = grantTutorialSpin(tutId);
            const spin = index >= 0 ? wheelSpin(index, true) : null;
            if (spin && !spin.claimed) {
              wstore._tutWheel = index;
              wstore._tutWheelId = tutId; // (cambio 888) para encontrarla aunque su posición cambie con el perfil del servidor
            }
          }
        } else {
          wstore._wheel = recordMatchWin(wstore._matchId);
        }
      }
    }

    // (cambio 849, usuario) ya se sabe el resultado: conectar con el servidor YA (cola, sesión y la ruleta extra del tutorial) para que la
    // ruleta responda al instante al tocarla, en vez de empezar la conexión recién en ese toque
    warmUpServer();
    if (win) prefetchWheelExtras();
    // oscurecido ligero (el partido sigue visible)
    const dim = this.add.rectangle(0, 0, W, H, 0x02060f, 0).setOrigin(0);
    this.tweens.add({ targets: dim, fillAlpha: win ? 0.28 : 0.38, duration: 500 });
    if (win) {
      const flash = this.add.rectangle(0, 0, W, H, 0xffd76a, 0.35).setOrigin(0).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: flash, alpha: 0, duration: 600, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    }
    // bloquea toques al partido mientras se ve el resultado
    dim.setInteractive();

    // composición: anuncio arriba · cancha y personajes al medio · panel + botones abajo (un solo bloque)
    this.banner(W, win);
    const btnH = 84;
    const btnY = H - 26 - btnH / 2;
    const panelH = 108 + 16 + (d.eventos ? evSummaryH(d.eventos.summary) : CARD_H) + 22 + (this.duel() ? RANKED_H + DUEL_LIKE_PAD + (d.doubles ? DUEL_2V2_COIN_ROW + DUEL_2V2_LIKE_ROOM : 0) : 0) + (d.missions ? ADD_H + (d.doubles ? ADD_2V2_PAD : 0) : 0);
    const panelTop = btnY - btnH / 2 - 14 - panelH;
    this.resultPanel(W, panelTop, panelH);
    this.buttons(W, btnY, btnH);
    if (!this.fitMap()) this.framePlayer(panelTop); // (21-11-2026, usuario) el mapa se aleja hasta verse el ambiente entero
    if (win) this.confetti(W, H);
    if (win) this.time.delayedCall(900, () => { void showInterstitial('match_victory'); });
  }

  // ---------------------------------------------------------------- anuncio
  private banner(W: number, win: boolean) {
    const cx = W / 2;
    // corona + VICTORIA / DERROTA + nombre del ganador: 32 px más abajo (antes 150); (cambio 877, usuario) los 3 juntos, un 2 % del alto más abajo
    const y = 182 + Math.round(this.scale.height * 0.02);
    const c = this.add.container(cx, y);

    // (15-11-2026) sin los rayos giratorios: AURA dorada suave detrás de la insignia y del título (late despacio)
    const aura = (ax: number, ay: number, w: number, h: number) => {
      const g = this.add.graphics({ x: ax, y: ay }).setBlendMode(Phaser.BlendModes.ADD);
      for (let i = 6; i >= 1; i--) g.fillStyle(GOLD, 0.05).fillEllipse(0, 0, (w * i) / 6, (h * i) / 6);
      c.add(g);
      this.tweens.add({ targets: g, scale: { from: 0.94, to: 1.08 }, alpha: { from: 0.75, to: 1 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return g;
    };
    if (win) {
      aura(0, -92, 190, 190); // la insignia (círculo de arriba)
      aura(0, 0, Math.min(W - 40, 560), 170); // el texto VICTORIA
    }

    // insignia: corona (victoria) o trofeo apagado (derrota)
    const icon = this.add.graphics({ y: -92 });
    // (21-11-2026, usuario) VICTORIA: en vez de la corona dibujada, la imagen victoria.png (textura 'ui-victoria', la carga MatchScene); sin ella, la corona de siempre
    const art = win && this.textures.exists('ui-victoria');
    if (art) {
      // (la imagen va abajo: c.add)
    } else if (win) {
      icon.fillStyle(0x0a1638, 1).fillCircle(0, 0, 40);
      icon.fillStyle(GOLD, 1).fillCircle(0, 0, 35);
      icon.fillStyle(0xfff1b8, 0.6).fillEllipse(-8, -14, 30, 12);
      icon.fillStyle(0x0a1638, 1).fillPoints([{ x: -20, y: 10 }, { x: -22, y: -12 }, { x: -10, y: -2 }, { x: 0, y: -18 }, { x: 10, y: -2 }, { x: 22, y: -12 }, { x: 20, y: 10 }], true);
      icon.fillStyle(0xfff1b8, 1).fillPoints([{ x: -16, y: 6 }, { x: -17, y: -6 }, { x: -9, y: 1 }, { x: 0, y: -12 }, { x: 9, y: 1 }, { x: 17, y: -6 }, { x: 16, y: 6 }], true);
    } else {
      icon.fillStyle(0x0a1638, 1).fillCircle(0, 0, 40);
      icon.fillStyle(0x4a5a7e, 1).fillCircle(0, 0, 35);
      icon.fillStyle(0xb7c2de, 1).fillRoundedRect(-14, -16, 28, 18, { tl: 2, tr: 2, bl: 12, br: 12 });
      icon.fillRect(-3, 2, 6, 8).fillRoundedRect(-11, 10, 22, 6, 2);
    }
    if (art) {
      const im = this.add.image(0, -112, 'ui-victoria');
      im.setScale(Math.min(150 / im.width, 120 / im.height)); // el dibujo es más ancho que alto (con sus rayos): sube un poco para no tapar VICTORIA
      c.add(im);
      icon.destroy();
    } else c.add(icon);

    const title = this.add
      .text(0, 0, win ? 'VICTORIA' : 'DERROTA', {
        fontFamily: FONT,
        fontSize: '92px',
        color: '#ffffff',
        stroke: '#0a1638',
        strokeThickness: 12,
      })
      .setOrigin(0.5)
      .setLetterSpacing(4)
      .setShadow(0, 8, '#000000', 0, true, false);
    const grad = title.context.createLinearGradient(0, 0, 0, title.height);
    if (win) {
      grad.addColorStop(0.2, '#fff6c8');
      grad.addColorStop(0.55, '#ffc42e');
      grad.addColorStop(0.9, '#e07b00');
    } else {
      grad.addColorStop(0.2, '#e6edff');
      grad.addColorStop(0.6, '#9fb3d9');
      grad.addColorStop(0.95, '#5d6f96');
    }
    title.setFill(grad);
    if (title.width > W - 60) title.setScale((W - 60) / title.width);
    c.add(title);

    // ganador en una píldora
    const winnerName = win ? this.d.playerName : this.d.rivalName;
    const label = this.add.text(0, 76, winnerName, { fontFamily: FONT, fontSize: '26px', color: win ? '#0a1638' : '#ffffff' }).setOrigin(0.5);
    fitText(label, 300);
    const pw = Math.max(200, label.displayWidth + 90);
    const pill = this.add.graphics();
    pill.fillStyle(0x0a1638, 1).fillRoundedRect(-pw / 2 - 3, 76 - 22, pw + 6, 44, 22);
    pill.fillStyle(win ? GOLD : 0xff4f5e, 1).fillRoundedRect(-pw / 2, 76 - 19, pw, 38, 19);
    pill.fillStyle(0xffffff, 0.25).fillRoundedRect(-pw / 2 + 10, 76 - 16, pw - 20, 8, 4);
    // (21-11-2026, usuario) sin la mini corona junto al nombre del ganador
    c.add([pill, label]);

    // entrada
    c.setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 520, ease: 'Back.easeOut', easeParams: [2] });
    if (win) this.tweens.add({ targets: title, scale: { from: title.scale, to: title.scale * 1.04 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 600 });
  }

  /** (08-12-2026, usuario) EVENTOS: retos cumplidos, errores frecuentes y qué practicar. */
  private eventosSummary(c: Phaser.GameObjects.Container, w: number, y0: number, s: EventosSummary) {
    const done = s.retos.filter((r) => r.done).length;
    const title = (y: number, t: string) => c.add(this.add.text(0, y, t, { fontFamily: FONT, fontSize: '22px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5).setLetterSpacing(1));
    title(y0 + 14, `RETOS ${done}/${s.retos.length}`);
    const colW = (w - 48) / 2;
    const gy = y0 + 44;
    s.retos.forEach((r, i) => {
      const x = -w / 2 + 24 + (i % 2) * colW;
      const y = gy + Math.floor(i / 2) * EV_ROW + EV_ROW / 2;
      const m = this.add.graphics({ x: x + 10, y });
      if (r.done) m.fillStyle(0x3ccf5a, 1).fillCircle(0, 0, 9).lineStyle(3, 0xffffff, 1).beginPath().moveTo(-4, 0).lineTo(-1, 3).lineTo(5, -4).strokePath();
      else m.lineStyle(2, 0x5a6c96, 1).strokeCircle(0, 0, 8);
      const t = this.add.text(x + 26, y, r.name, { fontFamily: FONT, fontSize: '16px', color: r.done ? '#ffffff' : '#8293bb' }).setOrigin(0, 0.5);
      fitText(t, colW - 32);
      c.add([m, t]);
    });
    // errores frecuentes
    const sy = gy + Math.ceil(s.retos.length / 2) * EV_ROW + 12;
    const boxes: [string, number, string][] = [['LAVA PISADA', s.lavaSteps, '#ff8a3d'], ['PELOTAS PERDIDAS', s.ballsLost, '#ff9aa3'], ['ERRORES', s.ownErrors + s.doubleFaults, '#ffd23f']];
    const bw = (w - 48 - 16) / 3;
    boxes.forEach(([label, n, col], i) => {
      const x = -w / 2 + 24 + i * (bw + 8);
      const g = this.add.graphics();
      g.fillStyle(0x0a1638, 0.9).fillRoundedRect(x, sy, bw, 54, 12);
      g.lineStyle(1.5, 0x2c4a8a, 1).strokeRoundedRect(x, sy, bw, 54, 12);
      const v = this.add.text(x + bw / 2, sy + 20, String(n), { fontFamily: FONT, fontSize: '24px', color: col }).setOrigin(0.5);
      const l = this.add.text(x + bw / 2, sy + 42, label, { fontFamily: FONT, fontSize: '12px', color: '#c9d6f2' }).setOrigin(0.5).setLetterSpacing(1);
      fitText(l, bw - 10);
      c.add([g, v, l]);
    });
    // qué practicar
    const ty = sy + 62;
    title(ty + 14, 'QUÉ PRACTICAR');
    s.tips.forEach((tip, i) => {
      const t = this.add.text(0, ty + 40 + i * 26, `• ${tip}`, { fontFamily: FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
      fitText(t, w - 40);
      c.add(t);
    });
    if (!s.tips.length) c.add(this.add.text(0, ty + 40, '¡Lo hiciste todo!', { fontFamily: FONT, fontSize: '18px', color: '#9dffb0' }).setOrigin(0.5));
  }

  // ---------------------------------------------------------------- panel de resultado (marcador + XP + ranking)
  private resultPanel(W: number, top: number, h: number) {
    const d = this.d;
    // (23-11-2026, usuario) 2v2: casi todo el ancho, para que entren los dos personajes de cada equipo en su card
    const w = W * (1 - RESULT_PANEL_SIDE_PADDING * 2);
    const c = this.add.container(W / 2, top);

    // fondo: navy translúcido, borde neón y filete dorado (mismo lenguaje que los diálogos)
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(-w / 2 + 3, 6, w, h, 24);
    g.lineStyle(10, NEON, 0.2).strokeRoundedRect(-w / 2, 0, w, h, 24);
    g.fillStyle(NAVY, 0.9).fillRoundedRect(-w / 2, 0, w, h, 24);
    g.fillStyle(0x1b2d5c, 0.5).fillRoundedRect(-w / 2 + 3, 3, w - 6, 44, { tl: 21, tr: 21, bl: 0, br: 0 });
    g.lineStyle(3, NEON, 1).strokeRoundedRect(-w / 2, 0, w, h, 24);
    g.lineStyle(1.5, GOLD, 0.4).strokeRoundedRect(-w / 2 + 7, 7, w - 14, h - 14, 18);
    c.add(g);

    // --- marcador: [JUGADOR]  2 - 1  [RIVAL]
    const nameStyle = { fontFamily: FONT, fontSize: '27px', stroke: '#0a1638', strokeThickness: 5 }; // (09-12-2026, usuario) nombres un poco más grandes (antes 22 px; fitText los achica si no caben)
    const scoreY = 52;
    const sc = this.add
      .text(0, scoreY, `${d.playerGames} - ${d.rivalGames}`, { fontFamily: FONT, fontSize: '54px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 7 })
      .setOrigin(0.5);
    const side = (w - sc.width) / 2 - 36;
    const left = this.add.text(-w / 2 + 24, scoreY, d.playerName, { ...nameStyle, color: '#8fd0ff' }).setOrigin(0, 0.5);
    const right = this.add.text(w / 2 - 24, scoreY, d.rivalName, { ...nameStyle, color: '#ff9aa3' }).setOrigin(1, 0.5);
    fitText(left, side);
    fitText(right, side);
    c.add([sc, left, right]);
    if (d.surrendered) {
      const tag = this.add.graphics();
      tag.fillStyle(0xc42536, 1).fillRoundedRect(-50, scoreY + 26, 100, 24, 12);
      c.add(tag);
      c.add(this.add.text(0, scoreY + 38, 'RENDICIÓN', { fontFamily: FONT, fontSize: '13px', color: '#ffffff' }).setOrigin(0.5).setLetterSpacing(1));
    } else if (d.tutBet?.delta === 0 && d.tutBet.entry > 0) {
      c.add(this.add.text(0, scoreY + 38, `Se devolvieron ${d.tutBet.entry} monedas`, { fontFamily: FONT, fontSize: '18px', color: '#dbe5ff' }).setOrigin(0.5));
    }

    // separador
    const sepY = 108;
    const sep = this.add.graphics();
    sep.lineStyle(2, 0x2c4a8a, 0.9).lineBetween(-w / 2 + 24, sepY, w / 2 - 24, sepY);
    c.add(sep);

    // (08-12-2026, usuario) EVENTOS: no hay recompensas; el resumen del partido
    if (d.eventos) {
      this.eventosSummary(c, w, sepY + 16, d.eventos.summary);
      c.setAlpha(0).setY(top + 60);
      this.tweens.add({ targets: c, alpha: 1, y: top, duration: 460, delay: 350, ease: 'Cubic.easeOut' });
      return;
    }
    // --- recompensas (se aplican UNA vez por partida; las reglas de siempre)
    //   XP: victoria XP_WIN, derrota/rendición XP_LOSS · monedas: COINS_WIN / COINS_LOSS / COINS_SURRENDER
    const store = d as MatchEndData & { _xp?: ReturnType<typeof addXp>; _coins?: ReturnType<typeof addCoins> };
    // (19-11-2026, usuario) rendirte NO da EXP; si el RIVAL se rinde o se va, 95 (lo de perder) si ganaste al menos un juego, si no 0
    const base = d.surrendered ? XP_SURRENDER : d.rivalLeft ? (d.playerGames >= 1 ? XP_LOSS : 0) : d.win ? XP_WIN : d.guide === 'first' ? 0 : XP_LOSS;
    // (24-11-2026, usuario) tutorial: un partido = un nivel, gane o pierda (el primer partido guiado se gana siempre)
    const allMissions = !d.missionsRequired || !d.missionList || d.missionList.every((id) => d.missions?.includes(id));
    // (25-11-2026, usuario) tutorial PERDIDO: se repite el nivel, sin EXP ni premios (monedas, monedas 2v2 ni misiones)
    const tutLoss = !!d.tutorial && !d.win;
    const gained = tutLoss || (d.tutorial && !allMissions) ? 0 : d.tutorial ? xpToLevelUp(getPlayer().level, getPlayer().xp) : base;
    // (cambio 835) lo entregó 'partido.fin' (create): aquí solo se lee
    const rwd = (d as MatchEndData & { _rw?: MatchRewards | null })._rw ?? null;
    if (!store._xp) {
      const p0 = getPlayer();
      store._xp = rwd?.xp ?? { gained: 0, levelsUp: 0, before: { level: p0.level, xp: p0.xp }, after: { level: p0.level, xp: p0.xp } };
      // el MENÚ, al volver, muestra "+N EXP" y llena las barras de nivel y del pase (después de la ruleta, si se abre)
      this.registry.set('menu.xpGain', rwd ? gained : 0);
    }
    // 2v2 (21-11-2026, usuario): no se ganan monedas de 1v1, solo las MONEDAS 2v2
    if (!store._coins) store._coins = rwd?.coins ?? { before: getPlayer().coins, gained: 0, after: getPlayer().coins };
    // MONEDAS 2v2 (domain/coins2v2.ts): contador propio del 2v2 (online y contra bots), una vez por partido
    const c2 = d as MatchEndData & { _c2?: ReturnType<typeof addCoins2v2> };
    if (d.doubles && !c2._c2 && rwd?.c2) c2._c2 = rwd.c2; // (21-11-2026) con la apuesta x1 / x2 del menú
    // (03-12-2026, usuario) MVP del 2v2: el que hizo MÁS puntos gana 1 moneda 2v2 (si empatan, cada uno la suya)
    const mvpSt = d as MatchEndData & { _mvp2v2?: number };
    if (d.doubles && mvpSt._mvp2v2 === undefined && !tutLoss && !d.noBet) {
      mvpSt._mvp2v2 = rwd?.mvp ?? 0;
      if (mvpSt._mvp2v2 > 0) this.registry.set('menu.coin2v2Gain', ((this.registry.get('menu.coin2v2Gain') as number | undefined) ?? 0) + mvpSt._mvp2v2);
    }
    // (21-11-2026, usuario) lo que se GANO en monedas 2v2: el MENU lo hace llegar al monedero 2v2 (tras las monedas y antes de la EXP). Se acumula (REVANCHA no pasa por el menu)
    const c2g = d as MatchEndData & { _c2Gain?: boolean };
    if (c2._c2 && !c2g._c2Gain) {
      c2g._c2Gain = true;
      if (c2._c2.delta > 0) this.registry.set('menu.coin2v2Gain', ((this.registry.get('menu.coin2v2Gain') as number | undefined) ?? 0) + c2._c2.delta);
    }
    // MISIONES POR PARTIDA: sus monedas se suman UNA vez, aparte de la partida y de la apuesta Ranked (también si pierdes)
    const mst = d as MatchEndData & { _missionCoins?: number };
    if (d.missions && mst._missionCoins === undefined) {
      // (23-11-2026, usuario) en el 2v2 se pagan en MONEDAS 2v2, equivalentes a las del 1v1 (missionReward); el MENÚ las hace llegar al monedero 2v2
      // (03-12-2026, usuario) 2v2 del nivel 11: sin monedas
      mst._missionCoins = rwd?.missionCoins ?? 0;
      if (d.doubles) {
        if (mst._missionCoins > 0) this.registry.set('menu.coin2v2Gain', ((this.registry.get('menu.coin2v2Gain') as number | undefined) ?? 0) + mst._missionCoins);
      }
    }
    // monedas que entraron con esta partida (apuesta ganada + partida + misiones): el MENÚ las hace volar al monedero
    const cst = d as MatchEndData & { _coinsAtStart?: number; _leagueAtStart?: number; _coinGainSet?: boolean };
    if (!cst._coinGainSet) {
      cst._coinGainSet = true;
      // solo la apuesta Ranked suma a la liga (misiones y premio de partida no): se acumula como menu.coinGain
      const lg = getPlayer().ranked.weekNet - (cst._leagueAtStart ?? getPlayer().ranked.weekNet);
      if (lg > 0) this.registry.set('menu.leagueGain', ((this.registry.get('menu.leagueGain') as number | undefined) ?? 0) + lg);
      const refund = d.tutBet?.delta === 0 ? d.tutBet.entry : 0;
      const got = getPlayer().coins - (cst._coinsAtStart ?? getPlayer().coins) - refund;
      // se acumula (REVANCHA no pasa por el menú: se ven todas juntas al volver)
      if (got > 0) this.registry.set('menu.coinGain', ((this.registry.get('menu.coinGain') as number | undefined) ?? 0) + got);
    }

    // El premio de maestría se presenta en su propia pantalla, una vez liquidadas las recompensas del partido.
    const mstore = d as MatchEndData & { _mastery?: MasteryGain | null };
    if (d.win && !d.surrendered && !d.tutorial && mstore._mastery === undefined) {
      mstore._mastery = rwd?.mastery ? { ...rwd.mastery, skin: rwd.mastery.skin as SkinId } : null;
    }
    this.rewardCards(c, W, top, w, sepY + 16);

    // --- duelo de apuestas: Ranked (con la apuesta real) o, en desarrollo, el partido online (de prueba)
    const duel = this.duel();
    const duelValue = duel ? this.rankedDuel(c, w, sepY + 16 + CARD_H + 20, duel) : null;
    if (d.ranked?.promotedTo) this.levelUp(W / 2, top - 26, 0, '¡ASCENSO DE LIGA!');
    // Los adicionales empiezan a aparecer mientras llegan las últimas monedas del duelo.
    if (d.missions) {
      const missionDelay = DUEL_START_MS + (duel ? DUEL_TRANSFER_MS * 0.9 : 250);
      this.missionCards(c, w, h - ADD_H - 8 - (d.doubles ? ADD_2V2_PAD : 0), d.missions, missionDelay, () => {
        // La card del jugador cierra mostrando el premio de la apuesta más las misiones cobradas.
        // El premio base por victoria (50) permanece fuera de este contador.
        const missionGain = (d as MatchEndData & { _missionCoins?: number })._missionCoins ?? missionCoins(d.missions!, false);
        if (duel && !duel.two && !duel.demo && d.win && missionGain > 0) this.coinCard?.countTo(duel.pot + missionGain); // (09-12-2026) card MONEDAS de arriba: 1000 + misiones = 1060
        // (08-12-2026, usuario) la card VERDE del ganador se queda con lo apostado + lo ganado al rival: las misiones solo suben la card MONEDAS de arriba
        void duelValue;
      });
    }

    // entrada: sube desde abajo junto con los botones
    c.setAlpha(0).setY(top + 60);
    this.tweens.add({ targets: c, alpha: 1, y: top, duration: 460, delay: 350, ease: 'Cubic.easeOut' });
  }


  /**
   * Tres cuadros de recompensa (estilo fin de partida de juegos de cartas): MONEDAS · EXP · RULETA.
   * Entran uno a uno con rebote y sus cifras cuentan hacia arriba. Los valores ya están aplicados
   * (una vez por partida); aquí solo se muestran.
   */
  /** (09-12-2026, usuario) card MONEDAS de las 3 de arriba en una victoria con apuesta: parte en 0, muestra el total ganado cuando pasan las monedas del rival y suma las misiones al final */
  private coinCard: { countTo: (target: number) => void } | null = null;

  private rewardCards(c: Phaser.GameObjects.Container, W: number, top: number, w: number, y0: number) {
    this.coinCard = null;
    const d = this.d as MatchEndData & MatchWheelData & { _xp?: ReturnType<typeof addXp>; _coins?: ReturnType<typeof addCoins>; _c2?: { before: number; after: number; delta: number; bet: number } };
    const xp = d._xp!;
    // 2v2: la primera card son las MONEDAS 2v2 (cambio con signo, morada); 1v1: las monedas de siempre
    const c2 = d.doubles ? d._c2 : undefined;
    const coins = c2 ? { before: c2.before, gained: c2.delta } : d._coins!;
    const gap = 12;
    const cw = (w - 40 - gap * 2) / 3;
    const xs = [-cw - gap, 0, cw + gap];
    const base = REWARD_CARD_START_MS; // empieza cuando el panel ya subió
    const step = REWARD_CARD_STEP_MS;

    // --- 1) MONEDAS
    const m = this.card(c, xs[0], y0, cw, c2 ? ((c2.bet ?? 1) > 1 ? 'MONEDAS 2V2 · x2' : 'MONEDAS 2V2') : 'MONEDAS', c2 ? 0xb06bff : GOLD, c2 ? 0x2a1458 : 0x3a2a08);
    // (17-11-2026) moneda: imagen moneda-1.webp (en un contenedor con la misma posición/escala del icono, así sus tweens de escala no cambian)
    const mCoin = this.add.container(m.icon.x, m.icon.y, [(c2 ? coin2v2Image : coinIcon)(this, 0, 0, 30)]).setScale(m.icon.scaleX);
    m.cont.addAt(mCoin, m.cont.getIndex(m.icon) + 1);
    m.value.setText('+0').setColor(c2 ? '#d2b0ff' : '#ffd23f');
    m.sub.setText(`TOTAL ${coins.before.toLocaleString('es-CL')}`);
    // (09-12-2026, usuario) victoria con apuesta: la card queda en 0 hasta que pasan las monedas del rival (rankedDuel) y luego suma las misiones (missionCards)
    const duelNow = c2 ? null : this.duel();
    const potMode = !!duelNow && !duelNow.two && !duelNow.demo && d.win && duelNow.delta > 0;
    if (potMode) {
      const startBal = (d as { _coinsAtStart?: number })._coinsAtStart ?? coins.before;
      const baseGain = coins.gained; // el premio base de la partida va en el TOTAL, no en la cifra (como la card verde del duelo)
      const cur = { v: 0 };
      const paint = () => {
        const v = Math.round(cur.v);
        m.value.setText(`+${v.toLocaleString('es-CL')}`);
        m.sub.setText(`TOTAL ${(startBal + baseGain + v).toLocaleString('es-CL')}`);
        fitText(m.value, cw - 24);
        fitText(m.sub, cw - 16);
      };
      paint();
      this.coinCard = {
        countTo: (target: number) => {
          this.tweens.killTweensOf(cur);
          this.tweens.add({
            targets: cur,
            v: target,
            duration: 700,
            ease: 'Cubic.easeOut',
            onUpdate: paint,
            onComplete: () => {
              paint();
              this.tweens.add({ targets: mCoin, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.easeOut' });
            },
          });
        },
      };
    }
    this.pop(m.cont, base, () => {
      if (potMode) return;
      if (coins.gained === 0) return m.value.setColor('#7f93bf');
      const cc = { v: 0 };
      this.tweens.add({
        targets: cc,
        v: coins.gained,
        duration: 800,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          const v = Math.round(cc.v);
          m.value.setText(`${v < 0 ? '\u2212' : '+'}${Math.abs(v)}`);
          m.sub.setText(`TOTAL ${(coins.before + v).toLocaleString('es-CL')}`);
          fitText(m.sub, cw - 16);
        },
        onComplete: () => this.tweens.add({ targets: mCoin, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.easeOut' }),
      });
      if (coins.gained > 0) this.coinShower(c, xs[0], y0 + 70, xs[0], y0 + 40, Math.min(7, 2 + Math.round(coins.gained / 10)));
    });

    // --- 2) EXP: (25-11-2026, usuario) solo la cantidad, como las monedas (sin la barra de nivel); sube de nivel si corresponde
    const e = this.card(c, xs[1], y0, cw, 'EXP', 0x5fd0ff, 0x0a2a4a);
    drawXpIcon(e.icon, 32);
    e.value.setText('+0').setColor('#8fd0ff');
    e.sub.setText(`NIVEL ${xp.before.level}`);
    this.pop(e.cont, base + step, () => {
      const cnt = { v: 0 };
      this.tweens.add({
        targets: cnt,
        v: xp.gained,
        duration: 800,
        ease: 'Cubic.easeOut',
        onUpdate: () => e.value.setText(`+${Math.round(cnt.v)}`),
        onComplete: () => {
          // (26-11-2026, usuario) sin "¡SUBISTE A NIVEL N!" ni "¡NIVEL N!" aquí: la subida de nivel se ve en el menú principal
          void xp;
        },
      });
    });

    // --- 3) RULETA (se desbloqueó una con esta partida, o no)
    const tutorialWheel = d._tutWheel !== undefined;
    const unlocked = d._wheel != null || tutorialWheel;
    const r = this.card(c, xs[2], y0, cw, 'RULETA', unlocked ? 0xb27bff : 0x55607a, unlocked ? 0x2a1250 : 0x141c33);
    const wheel = this.add.container(0, r.icon.y);
    const rim = this.add.graphics();
    rim.fillStyle(0x0a1638, 1).fillCircle(0, 0, 36);
    rim.fillStyle(unlocked ? GOLD : 0x55607a, 1).fillCircle(0, 0, 33);
    const face = this.add.graphics();
    drawWheelFace(face, 30, false);
    const hub = this.add.graphics();
    hub.fillStyle(0x0a1638, 1).fillCircle(0, 0, 7).fillStyle(GOLD, 1).fillCircle(0, 0, 4.5);
    const ptr = this.add.graphics();
    ptr.fillStyle(0x0a1638, 1).fillTriangle(-7, -42, 7, -42, 0, -29);
    ptr.fillStyle(0xff3b4f, 1).fillTriangle(-4.5, -40, 4.5, -40, 0, -32);
    wheel.add([rim, face, hub, ptr]);
    r.cont.add(wheel);
    const done = wheelStatuses().filter((s) => s !== 'locked').length;
    if (unlocked) {
      r.value.setText('¡NUEVA!').setColor('#ffd23f');
      r.sub.setText(tutorialWheel ? 'POR SUBIR DE NIVEL' : `${(d._wheel ?? 0) + 1}/${WHEEL.perDay} HOY`);
    } else {
      wheel.setAlpha(0.45);
      const atLimit = !d.tutorial && done >= WHEEL.perDay;
      r.value.setText(atLimit ? 'MÁXIMO' : 'SIN RULETA').setColor('#9aa6c4');
      r.sub.setText(atLimit ? `${done}/${WHEEL.perDay} HOY` : d.surrendered ? 'POR RENDIRTE' : d.rivalLeft ? 'PARTIDA INCOMPLETA' : d.tutorial ? 'GANA PARA SUBIR' : 'GANA UNA PARTIDA');
      fitText(r.sub, cw - 16);
    }
    fitText(r.value, cw - 16);
    this.pop(r.cont, base + step * 2, () => {
      if (!unlocked) return;
      // aparece girando con brillo (se abrirá sola al volver al menú)
      this.tweens.add({ targets: face, angle: 720, duration: 1400, ease: 'Cubic.easeOut' });
      const glow = this.add.circle(0, wheel.y, 44, GOLD, 0.5).setBlendMode(Phaser.BlendModes.ADD);
      r.cont.addAt(glow, 1);
      this.tweens.add({ targets: glow, scale: 1.35, alpha: 0.1, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  /** Un cuadro de recompensa: fondo, etiqueta arriba, icono al medio, cifra y subtítulo abajo. */
  private card(parent: Phaser.GameObjects.Container, x: number, y: number, w: number, label: string, accent: number, tint: number) {
    const cont = this.add.container(x, y);
    // halo del color del premio alrededor del cuadro (late suave): se nota más sobre el fondo
    const halo = this.add.graphics();
    halo.lineStyle(14, accent, 0.22).strokeRoundedRect(-w / 2 - 2, -2, w + 4, CARD_H + 4, 20);
    halo.lineStyle(7, accent, 0.35).strokeRoundedRect(-w / 2 - 1, -1, w + 2, CARD_H + 2, 19);
    cont.add(halo);
    this.tweens.add({ targets: halo, alpha: { from: 1, to: 0.45 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 + 3, 5, w, CARD_H, 18);
    g.fillStyle(0x0a1638, 1).fillRoundedRect(-w / 2 - 3, -3, w + 6, CARD_H + 6, 20);
    g.fillStyle(tint, 1).fillRoundedRect(-w / 2, 0, w, CARD_H, 18);
    // degradado más vivo: banda clara arriba y luz del color al centro (detrás del icono)
    g.fillStyle(0xffffff, 0.1).fillRoundedRect(-w / 2 + 4, 4, w - 8, CARD_H * 0.42, { tl: 15, tr: 15, bl: 6, br: 6 });
    g.fillStyle(accent, 0.16).fillEllipse(0, 84, w * 0.8, 92);
    g.lineStyle(4, accent, 1).strokeRoundedRect(-w / 2, 0, w, CARD_H, 18);
    // etiqueta en una franja
    g.fillStyle(accent, 1).fillRoundedRect(-w / 2 + 10, 10, w - 20, 26, 13);
    cont.add(g);
    cont.add(this.add.text(0, 23, label, { fontFamily: FONT, fontSize: '16px', color: '#0a1638' }).setOrigin(0.5).setLetterSpacing(1));
    const icon = this.add.graphics({ x: 0, y: 84 }).setScale(1.15);
    const value = this.add.text(0, 140, '', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5);
    const sub = this.add.text(0, CARD_H - 22, '', { fontFamily: FONT, fontSize: '14px', color: '#c9d6f2' }).setOrigin(0.5).setLetterSpacing(1);
    cont.add([icon, value, sub]);
    // destello del borde al entrar (lo lanza pop)
    const flash = this.add.graphics();
    flash.lineStyle(5, 0xffffff, 1).strokeRoundedRect(-w / 2, 0, w, CARD_H, 18);
    flash.setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    cont.add(flash);
    cont.setData('flash', flash);
    parent.add(cont);
    cont.setScale(0).setAlpha(0);
    return { cont, icon, value, sub };
  }

  /** Entrada de un cuadro con rebote; `then` al terminar (para empezar a contar). */
  private pop(o: Phaser.GameObjects.Container, delay: number, then?: () => void) {
    this.tweens.add({
      targets: o,
      scale: 1,
      alpha: 1,
      delay,
      duration: 360,
      ease: 'Back.easeOut',
      easeParams: [2.2],
      onComplete: () => {
        const flash = o.getData('flash') as Phaser.GameObjects.Graphics | undefined;
        if (flash?.active) this.tweens.add({ targets: flash, alpha: { from: 1, to: 0 }, duration: 520, ease: 'Quad.easeOut' });
        then?.();
      },
    });
  }

  /** Monedas que saltan del contador ganado al total (dentro del panel). */
  /** `coin2v2` (23-11-2026): vuelan monedas 2v2 (las de las misiones del 2v2) */
  private coinShower(c: Phaser.GameObjects.Container, x0: number, y0: number, x1: number, y1: number, n: number, size = 9, onArrive?: () => void, coin2v2 = false) {
    for (let i = 0; i < n; i++) {
      const g = this.add.container(x0, y0, [(coin2v2 ? coin2v2Image : coinIcon)(this, 0, 0, size)]); // (17-11-2026) moneda: imagen moneda-1.webp
      g.setScale(0.6).setAlpha(0);
      c.add(g);
      // (18-11-2026) arco de VERDAD hasta (x1, y1): antes la subida y la bajada eran un yoyó y la moneda volvía a su altura de salida
      // (en ADICIONALES no llegaba al total de la cabecera)
      const sx = x0 + Phaser.Math.Between(-14, 14);
      const peakY = Math.min(y0, y1) - Phaser.Math.Between(40, 80);
      const px = (sx + x1) / 2 + Phaser.Math.Between(-30, 30);
      const dur = 560;
      const delay = i * 70;
      const k = { v: 0 };
      this.tweens.add({ targets: g, alpha: 1, scale: 1, duration: 120, delay });
      this.tweens.add({
        targets: k,
        v: 1,
        duration: dur,
        delay,
        ease: 'Sine.easeIn',
        onUpdate: () => {
          const u = k.v;
          const a = (1 - u) * (1 - u);
          const b = 2 * (1 - u) * u;
          const d = u * u;
          g.setPosition(a * sx + b * px + d * x1, a * y0 + b * peakY + d * y1);
        },
        onComplete: () => {
          g.destroy();
          onArrive?.();
        },
      });
    }
  }

  /**
   * Qué duelo se muestra (null = ninguno):
   *  - Ranked: la apuesta real que se liquidó (d.ranked).
   *  - MODO DESARROLLO + partido online (d.lan): online aún no se apuesta nada, pero los cuadros se ven para probarlos,
   *    con la entrada x1 de tu liga. Es SOLO visual: no se cobra ni se paga ninguna moneda.
   */
  private duel(): Duel | null {
    const d = this.d;
    if (d.noBet) return null;
    if (d.doubles) {
      // 2v2 (21-11-2026, usuario): las cards de personajes con el traspaso de MONEDAS 2v2 (domain/coins2v2.ts)
      const c2 = (d as MatchEndData & { _c2?: { before: number; after: number; delta: number; bet: number } })._c2;
      const bet = c2?.bet ?? loadBet2v2();
      if (d.win) {
        const prize = c2?.delta ?? COINS_2V2.win * bet;
        const entry = c2 && friendly2v2(c2.before) ? 0 : COINS_2V2.loss * bet;
        return { entry, pot: entry + prize, delta: prize, demo: false, two: true };
      }
      const lost = c2 ? -c2.delta : (d.surrendered ? COINS_2V2.surrender : COINS_2V2.loss) * bet;
      return { entry: lost, pot: lost + COINS_2V2.win * bet, delta: -lost, demo: false, two: true };
    }
    const r = d.ranked;
    if (r) {
      const entry = r.entry ?? Math.abs(r.delta);
      return { entry, pot: r.pot ?? entry * 2, delta: r.delta, demo: false };
    }
    if (d.tutBet && d.tutBet.delta !== 0) return { entry: d.tutBet.entry, pot: d.tutBet.pot, delta: d.tutBet.delta, demo: false };
    if (d.lan && isDevMode()) {
      const { entry, prize } = matchStakes(myLeague(), 1);
      return { entry, pot: prize, delta: d.win ? prize - entry : -entry, demo: true };
    }
    return null;
  }

  /**
   * Duelo de apuestas: dos cuadros (TÚ · RIVAL) con lo apostado por cada uno. Las monedas del que
   * perdió vuelan al cuadro del que ganó: el ganador sube a la bolsa completa y el perdedor queda en 0.
   */
  private rankedDuel(c: Phaser.GameObjects.Container, w: number, y0: number, r: Duel): Phaser.GameObjects.Text | null {
    const d = this.d;
    const entry = r.entry;
    const pot = r.pot;
    const rivalStake = pot - entry;
    const won = r.delta > 0;
    const animateWinner = !r.two;
    const winnerCoinTexture = `rank-coin-${duelCoinIndex(d.ranked?.rank ?? myLeague(), !!d.tutBet && d.tutBet.delta !== 0)}`;
    // cabecera: resultado de la apuesta (rendirse = perderla); la de prueba lo dice
    const hy = y0 + 16; // a media altura entre las 3 tarjetas de arriba y los 2 cuadros de abajo
    const two = !!r.two;
    const friendlyWin = d.tutBet?.entry === 0 && won;
    const headText = friendlyWin ? 'GANASTE LAS MONEDAS DEL RIVAL' : `${two ? (won ? 'GANARON LA APUESTA' : 'PERDIERON LA APUESTA') : won ? 'GANASTE LA APUESTA' : 'HAS PERDIDO LA APUESTA'}${r.demo ? ' (PRUEBA, SIN MONEDAS)' : ''}:`;
    const head = this.add
      .text(-w / 2 + 26, hy, headText, { fontFamily: FONT, fontSize: '22px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 5 })
      .setOrigin(0, 0.5)
      .setLetterSpacing(2);
    fitText(head, w - 48);
    c.add(head);
    // cuadros (más grandes; sin nombre: el personaje ya dice quién es)
    /** 2v2: alto extra de la card bajo las placas de puntos (DUEL_2V2_LIKE_ROOM); lo de dentro se ubica como si no estuviera */
    const likeRoom = two ? DUEL_2V2_LIKE_ROOM : 0;
    const bh = DUEL_BOX_H + likeRoom;
    // (23-11-2026, usuario) 2v2: fila de las MONEDAS 2v2 de cada equipo encima de su card; la card baja esa fila
    const coinRowY = y0 + 60;
    const by = y0 + 50 + (two ? DUEL_2V2_COIN_ROW + 6 : 0) + bh / 2; // 2v2: ~20 px de aire entre la placa de monedas y la card
    const bw = (w - 40 - 44) / 2;
    const lx = -w / 2 + 20 + bw / 2;
    const rx = w / 2 - 20 - bw / 2;
    // cada cuadro, 2 columnas: IZQUIERDA el personaje (centrado, de pie sobre el borde de abajo) y DERECHA la moneda
    // arriba con la cifra debajo
    // (23-11-2026, usuario) 2v2: 2 filas × 2 columnas, sin moneda dentro (va arriba de la card): arriba los dos personajes, abajo sus puntos
    const colL = two ? -bw / 4 : -bw / 4;
    const colL2 = bw / 4;
    const colR = bw / 4;
    const coinF = two ? coin2v2Image : coinIcon;
    /** 2v2: alto de la fila de los puntos (abajo de la card) */
    const ptsRow = 58;
    /** alto del cuerpo (silueta medida) de los dos personajes: el MISMO para los dos */
    const bodyPx = two ? (bh - likeRoom - ptsRow - 14) * 0.95 : bh * 0.74;
    /** ancho máximo del dibujo: su columna (media tarjeta) con un margen pequeño; la raqueta no se sale del borde */
    const maxW = two ? bw / 2 - 12 : bw / 2 - 6;
    const feetY = two ? bh / 2 - likeRoom - ptsRow : bh / 2 - 10;
    // ancla y escala por la SILUETA real del primer frame (pies y alto dibujados), no por el ancla de la hoja: así ningún
    // personaje queda hundido ni más grande que el otro aunque sus hojas tengan celdas y márgenes distintos
    /**
     * Fondo del cuadro: degradado diagonal con reflejo de vidrio, SIN borde (como la card de la ULTI en Personalización).
     * Azul (tú) / rojo (rival) antes de decidirse; al decidirse, VERDE el que ganó y ROJO VINO TINTO el que perdió.
     */
    const boxTex = (name: 'me' | 'rv' | 'win' | 'lose') => {
      const cols: Record<string, [string, string, string]> = {
        me: ['#3f7cff', '#1f48b8', '#0c1d52'],
        rv: ['#f0586a', '#a82a40', '#4d1022'],
        win: ['#3fd46a', '#17803a', '#08371a'],
        lose: ['#8c2a40', '#5c1428', '#2a0814'],
      };
      const bwr = Math.round(bw);
      const bhr = Math.round(bh);
      const key = `end-box-${name}-${bwr}x${bhr}`;
      if (!this.textures.exists(key)) {
        const tex = this.textures.createCanvas(key, bwr, bhr);
        if (tex) {
          const ctx = tex.getContext();
          const r = 16;
          const path = () => {
            ctx.beginPath();
            ctx.moveTo(r, 0);
            ctx.arcTo(bwr, 0, bwr, bhr, r);
            ctx.arcTo(bwr, bhr, 0, bhr, r);
            ctx.arcTo(0, bhr, 0, 0, r);
            ctx.arcTo(0, 0, bwr, 0, r);
            ctx.closePath();
          };
          path();
          const lin = ctx.createLinearGradient(0, 0, bwr * 0.35, bhr);
          lin.addColorStop(0, cols[name][0]);
          lin.addColorStop(0.5, cols[name][1]);
          lin.addColorStop(1, cols[name][2]);
          ctx.fillStyle = lin;
          ctx.fill();
          ctx.save();
          path();
          ctx.clip();
          const gloss = ctx.createLinearGradient(0, 0, 0, bhr * 0.45);
          gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
          gloss.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = gloss;
          ctx.fillRect(0, 0, bwr, bhr * 0.45);
          ctx.lineWidth = 5;
          ctx.strokeStyle = name === 'win' ? '#55ff7a' : name === 'lose' ? '#ff5266' : 'rgba(255,255,255,0.16)';
          path();
          ctx.stroke();
          ctx.restore();
          tex.refresh();
        }
      }
      return key;
    };    const place = (sp: Phaser.GameObjects.Sprite, key: string) => {
      const b = silhouette(this, key);
      if (!b) return;
      // el MISMO alto para los dos personajes, salvo que su silueta (con la raqueta) no quepa a lo ancho en su columna
      const s = Math.min(bodyPx / b.h, maxW / (b.w * 1.12));
      // centrado en alto dentro del cuadro (si el ancho lo achica, no queda pegado al borde de abajo)
      sp.setOrigin(b.cx / b.fw, b.bottom / b.fh).setScale(s).setY(Math.min(feetY, (b.h * s) / 2 + 6));
    };
    type Who = { clips?: DuelClips; pose?: { key: string; frame: number }; skin?: SkinId; pts?: number; mvp?: boolean; mine?: boolean; likeId?: string };
    // (09-12-2026, usuario) ME GUSTA (2v2): un botón de corazón sobre cada uno de los otros 3 (solo puedes dar uno) y, sobre cada card, los que recibe
    const LK = d.likes;
    const likeSlots = new Map<string, { bc: Phaser.GameObjects.Container; x: number; y: number; n: number; badge?: Phaser.GameObjects.Container; btn?: Phaser.GameObjects.Container; onLike?: () => void }>();
    let likeGiven = !LK;
    const heart = (g: Phaser.GameObjects.Graphics, r: number, fill: number, line?: number) => {
      const pts: Phaser.Math.Vector2[] = [];
      for (let t = 0; t < Math.PI * 2; t += 0.15) {
        const x = 16 * Math.sin(t) ** 3;
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push(new Phaser.Math.Vector2((x * r) / 17, (y * r) / 17 - r * 0.05));
      }
      g.fillStyle(fill, 1).fillPoints(pts, true);
      if (line !== undefined) g.lineStyle(2.5, line, 1).strokePoints(pts, true, true);
    };
    /** muestra un me gusta que recibe `to` (de quien sea): corazón que sube y el contador de su card */
    const showLike = (to: string) => {
      const sl = likeSlots.get(to);
      if (!sl) return;
      sl.n++;
      if (!sl.badge) {
        const b = this.add.container(sl.x, sl.y);
        const g = this.add.graphics();
        g.fillStyle(0x0a1638, 0.92).fillRoundedRect(-30, -15, 60, 30, 15);
        g.lineStyle(2, 0xff6b8a, 1).strokeRoundedRect(-30, -15, 60, 30, 15);
        const hg = this.add.graphics({ x: -12, y: 0 });
        heart(hg, 9, 0xff4f6e);
        const t = this.add.text(4, 0, '1', { fontFamily: FONT, fontSize: '20px', color: '#ffffff' }).setOrigin(0, 0.5).setName('n');
        b.add([g, hg, t]);
        sl.bc.add(b);
        sl.badge = b;
        b.setScale(0);
      }
      (sl.badge.getByName('n') as Phaser.GameObjects.Text).setText(String(sl.n));
      this.tweens.add({ targets: sl.badge, scale: { from: 1.5, to: 1 }, duration: 320, ease: 'Back.easeOut' });
      // corazón grande que sube desde el personaje
      const fly = this.add.graphics({ x: sl.x, y: sl.y + 50 });
      heart(fly, 22, 0xff4f6e, 0xffffff);
      fly.setBlendMode(Phaser.BlendModes.NORMAL).setScale(0.3);
      sl.bc.add(fly);
      this.tweens.add({ targets: fly, y: sl.y - 10, scale: 1.2, duration: 420, ease: 'Back.easeOut' });
      this.tweens.add({ targets: fly, alpha: 0, y: sl.y - 50, delay: 520, duration: 380, onComplete: () => fly.destroy() });
      sfx(this, 'equipar', 0.6);
      likeBoost(sl);
      sl.onLike?.();
    };
    /** (17-12-2026, usuario) EXP que "recibe" quien recibe un ME GUSTA. Por ahora SOLO se muestra: el pago real de esa EXP queda pendiente (hay que decidirlo en el servidor). */
    const LIKE_EXP = 3;
    /**
     * Quien recibe un ME GUSTA: sale "+3 EXP" sobre su personaje y este brilla un poco (el mismo resplandor verde del ganador), como un premio por ayudar.
     * PENDIENTE (usuario, hará el sprite con Codex): después del brillo, el personaje cambia a su sprite de "me gusta" (aquí iría ese cambio).
     */
    const likeBoost = (sl: { bc: Phaser.GameObjects.Container; x: number }) => {
      const glowKey = 'end-soft-glow';
      if (!this.textures.exists(glowKey)) {
        const gt = this.textures.createCanvas(glowKey, 256, 256);
        const gx = gt?.getContext();
        if (gt && gx) {
          const rg = gx.createRadialGradient(128, 128, 0, 128, 128, 128);
          rg.addColorStop(0, 'rgba(200,255,210,0.95)');
          rg.addColorStop(0.3, 'rgba(120,255,160,0.6)');
          rg.addColorStop(0.65, 'rgba(60,220,110,0.2)');
          rg.addColorStop(1, 'rgba(40,200,90,0)');
          gx.fillStyle = rg;
          gx.fillRect(0, 0, 256, 256);
          gt.refresh();
        }
      }
      const gw = Math.min(Math.max(maxW * 1.7, bodyPx * 1.1), bw / 2 - 8);
      const gh = Math.min(bodyPx * 1.55, bh - 14);
      const gy = Math.min(feetY - bodyPx * 0.5, bh / 2 - gh / 2 - 6); // sin salir por abajo de la card
      if (this.textures.exists(glowKey)) {
        const glow = this.add.image(sl.x, gy, glowKey).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(gw, gh).setAlpha(0);
        sl.bc.addAt(glow, 2); // sobre el fondo de la card, bajo los personajes
        this.tweens.add({ targets: glow, alpha: 0.8, duration: 260, yoyo: true, hold: 900, ease: 'Sine.easeInOut', onComplete: () => glow.destroy() });
      }
      const exp = this.add.text(sl.x, feetY - bodyPx * 0.85, `+${LIKE_EXP} EXP`, { fontFamily: FONT, fontSize: '24px', color: '#8fe3ff', stroke: '#0a1638', strokeThickness: 5 })
        .setOrigin(0.5).setScale(0.4).setAlpha(0);
      sl.bc.add(exp);
      this.tweens.add({ targets: exp, alpha: 1, scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: exp, y: exp.y - 34, alpha: 0, delay: 900, duration: 600, onComplete: () => exp.destroy() });
      sfx(this, 'recolectar-exp', 0.5);
    };
    const giveLike = (to: string) => {
      if (likeGiven || !LK) return;
      likeGiven = true;
      for (const [id, sl] of likeSlots) {
        if (!sl.btn) continue;
        if (id === to) sl.btn.destroy();
        else this.tweens.add({ targets: sl.btn, alpha: 0, scale: 0.6, duration: 200, onComplete: () => sl.btn?.destroy() });
        sl.btn = undefined;
      }
      showLike(to);
      LK.send?.(LK.ids.me, to);
    };
    /** el hueco de me gusta de una card (y su botón, si no es la tuya) */
    const likeSlot = (bc: Phaser.GameObjects.Container, x: number, id: string, mine: boolean, delay: number, onLike?: () => void) => {
      const y = -bh / 2 + 22;
      const sl: { bc: Phaser.GameObjects.Container; x: number; y: number; n: number; btn?: Phaser.GameObjects.Container; onLike?: () => void } = { bc, x, y, n: 0, onLike };
      likeSlots.set(id, sl);
      if (mine || likeGiven) return;
      // (usuario, 18-12-2026) el ME GUSTA es una PASTILLA con el corazón que cuelga del borde de abajo de la card, centrada bajo cada personaje
      // (como la placa de puntos): azul oscuro con borde rosa; el corazón late
      const PW = 78;
      const PH = 34;
      const btn = this.add.container(x, bh / 2 + 6).setScale(0);
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.35).fillRoundedRect(-PW / 2 + 2, -PH / 2 + 3, PW, PH, PH / 2);
      g.fillStyle(0x0a1638, 0.97).fillRoundedRect(-PW / 2, -PH / 2, PW, PH, PH / 2);
      g.fillStyle(0xffffff, 0.08).fillRoundedRect(-PW / 2 + 4, -PH / 2 + 3, PW - 8, PH * 0.38, { tl: PH / 2 - 3, tr: PH / 2 - 3, bl: 5, br: 5 });
      g.lineStyle(2.5, 0xff6b8a, 1).strokeRoundedRect(-PW / 2, -PH / 2, PW, PH, PH / 2);
      const hg = this.add.graphics({ y: 1 });
      heart(hg, 13, 0xff4f6e);
      btn.add([g, hg]);
      btn.setSize(PW + 14, PH + 14).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        this.tweens.add({ targets: btn, scale: { from: 0.85, to: 1 }, duration: 160 });
        giveLike(id);
      });
      bc.add(btn);
      sl.btn = btn;
      this.tweens.add({ targets: btn, scale: 1, duration: 320, delay, ease: 'Back.easeOut' });
      this.tweens.add({ targets: hg, scale: { from: 1, to: 1.15 }, duration: 600, yoyo: true, repeat: -1, delay: delay + 320, ease: 'Sine.easeInOut' });
    };
    /** pastilla de puntos sobre un personaje (2v2); la del que hizo MÁS puntos va dorada, con brillo */
    // (23-11-2026, usuario) los puntos van en la 2.ª fila de la card, DEBAJO de cada personaje: placa ancha con la cifra grande y "PTS"
    // pequeño al lado; entra con un rebote y cuenta desde 0. La del que hizo MÁS puntos es dorada, con ★ y brillo que late.
    const pill = (bc: Phaser.GameObjects.Container, x: number, pts: number, mvp: boolean, delay: number) => {
      const pw = Math.min(bw / 2 - 18, 150);
      const ph = 42;
      const r = ph / 2;
      const pc = this.add.container(x, bh / 2 - likeRoom - ptsRow / 2 - 2).setScale(0).setAlpha(0);
      if (mvp) {
        const glow = this.add.graphics();
        glow.fillStyle(0xffd23f, 0.3).fillRoundedRect(-pw / 2 - 7, -ph / 2 - 7, pw + 14, ph + 14, r + 7);
        pc.add(glow);
        this.tweens.add({ targets: glow, alpha: { from: 1, to: 0.25 }, duration: 750, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      const pg = this.add.graphics();
      pg.fillStyle(0x000000, 0.35).fillRoundedRect(-pw / 2 + 2, -ph / 2 + 4, pw, ph, r); // sombra
      pg.fillStyle(mvp ? 0xffb81f : 0x0a1638, mvp ? 1 : 0.92).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, r);
      pg.fillStyle(0xffffff, mvp ? 0.35 : 0.1).fillRoundedRect(-pw / 2 + 5, -ph / 2 + 4, pw - 10, ph * 0.38, { tl: r - 4, tr: r - 4, bl: 6, br: 6 }); // brillo de vidrio
      pg.lineStyle(2.5, mvp ? 0xfff2b0 : 0x6f8fd8, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, r);
      pc.add(pg);
      const num = this.add.text(0, 0, '0', { fontFamily: FONT, fontSize: '30px', color: mvp ? '#3a2400' : '#ffffff', stroke: mvp ? '#fff1b8' : '#0a1638', strokeThickness: mvp ? 2 : 5 }).setOrigin(0, 0.5);
      const lbl = this.add.text(0, 2, 'PTS', { fontFamily: FONT, fontSize: '16px', color: mvp ? '#6a4300' : '#9fb3d9' }).setOrigin(0, 0.5).setLetterSpacing(1);
      const star = mvp ? this.add.text(0, -1, '★', { fontFamily: FONT, fontSize: '22px', color: '#fff6c8', stroke: '#9a5a00', strokeThickness: 3 }).setOrigin(0, 0.5) : null;
      const layout = () => {
        const sw = star ? star.width + 6 : 0;
        const total = sw + num.width + 6 + lbl.width;
        let px = -total / 2;
        if (star) {
          star.setX(px);
          px += sw;
        }
        num.setX(px);
        lbl.setX(px + num.width + 6);
      };
      pc.add([...(star ? [star] : []), num, lbl]);
      layout();
      // (03-12-2026, usuario) MVP: +1 moneda 2v2 para cada uno de los que hicieron más puntos
      if (mvp) {
        const bx = pw / 2 - 6;
        const byy = -ph / 2 - 6;
        const plus = this.add.text(bx + 2, byy, '+1', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0, 0.5);
        pc.add([coin2v2Image(this, bx - 10, byy, 12), plus]);
      }
      bc.add(pc);
      // entra con rebote y la cifra cuenta hacia arriba
      this.tweens.add({ targets: pc, scale: 1, alpha: 1, duration: 380, delay, ease: 'Back.easeOut' });
      const cnt = { v: 0 };
      this.tweens.add({
        targets: cnt,
        v: pts,
        delay: delay + 120,
        duration: Math.min(900, 200 + pts * 60),
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          num.setText(String(Math.round(cnt.v)));
          layout();
        },
      });
    };
    /** (09-12-2026, usuario) la moneda de cada card, al DOBLE (antes 0,72); la moneda-4 del ganador mide como mucho WIN_COIN_PX en pantalla (dentro de la card) */
    const COIN_BASE = 1.44;
    const WIN_COIN_PX = 146; // (09-12-2026, usuario) un poco más grande (antes 116, luego 140 y 143; +2 % cada vez)
    /** (09-12-2026, usuario) moneda y cifra del GANADOR, un poco más al centro de la card (fracción del ancho) */
    const WIN_SHIFT = 0.06;
    const COIN_Y = -30;
    const VAL_Y = 38;
    const playLikeReaction = (sp: Phaser.GameObjects.Sprite, skin?: SkinId) => {
      const key = likeKey(skin);
      if (!key || !this.textures.exists(key) || !this.anims.exists(key)) return;
      // (18-12-2026, usuario) el pulgar NO crece ni sube: misma altura, pies y centro que el cuadro de derrota que se ve ahora (de rodillas);
      // solo cambia el brazo. place() lo escalaba como a alguien de pie (bodyPx) y lo agrandaba
      const was = silhouette(this, sp.texture.key, sp.frame.name);
      const top = was && { h: was.h * sp.scaleY, bottom: sp.y + (was.bottom - sp.originY * was.fh) * sp.scaleY, cx: sp.x + (was.cx - sp.originX * was.fw) * sp.scaleX };
      sp.stop();
      sp.setTexture(key, 0);
      place(sp, key);
      const now = silhouette(this, key);
      if (top && now) sp.setOrigin(now.cx / now.fw, now.bottom / now.fh).setScale(top.h / now.h).setPosition(top.cx, top.bottom);
      sp.play(key);
    };
    const box = (x: number, color: number, amount: number, who: Who[]) => {
      const bc = this.add.container(x, by);
      const shadow = this.add.graphics();
      shadow.fillStyle(0x000000, 0.35).fillRoundedRect(-bw / 2 + 3, -bh / 2 + 5, bw, bh, 16);
      const g = this.add.image(0, 0, boxTex(color === 0x3a7bff ? 'me' : 'rv')).setDisplaySize(bw, bh);
      bc.add([shadow, g]);
      // sin círculo de luz ni sombra bajo los pies: en las cards no gustaron
      const sps: { sp: Phaser.GameObjects.Sprite; clips: DuelClips; skin?: SkinId; mine?: boolean }[] = [];
      who.forEach((u, i) => {
        const cx = who.length > 1 ? (i === 0 ? colL : colL2) : colL;
        const { clips, pose } = u;
        const useClip = !!clips && this.textures.exists(clips.idle.key) && this.anims.exists(clips.idle.key);
        const hasPose = !useClip && !!pose && this.textures.exists(pose.key);
        const useDefault = !useClip && !hasPose && this.textures.exists('portrait-nxo');
        if (useClip && clips) {
          // de frente, parado y animado (reposo en bucle); al decidirse la apuesta, victoria o derrota
          const sp = this.add.sprite(cx, feetY, clips.idle.key, 0);
          place(sp, clips.idle.key);
          sp.play(clips.idle.key);
          bc.add(sp);
          sps.push({ sp, clips, skin: u.skin, mine: u.mine });
        } else if (pose && hasPose) {
          const fr = this.textures.getFrame(pose.key, pose.frame);
          const ch = this.add.image(cx, feetY, pose.key, pose.frame).setOrigin(0.5, 0.94);
          ch.setScale(Math.min(1.1, (bh - 30) / (fr.height * 0.94)));
          bc.add(ch);
        } else {
          // (03-12-2026, usuario) el compañero/rival 2 del 2v2 solo trae su hoja de espaldas: su retrato va al MISMO alto que los demás
          const portrait = u.skin && addPortrait(this, u.skin, cx, feetY, two ? bodyPx : 108);
          if (portrait && two && portrait.displayWidth > maxW) portrait.setScale((portrait.scaleX * maxW) / portrait.displayWidth);
          if (portrait) bc.add(portrait);
          else if (useDefault) bc.add(this.add.image(cx, feetY, 'portrait-nxo').setOrigin(0.5, 1).setDisplaySize(two ? 56 : 84, two ? 72 : 108));
        }
        if (two && u.pts !== undefined) pill(bc, cx, u.pts, !!u.mvp, 900 + ((x > 0 ? 2 : 0) + i) * 140); // una tras otra: tu equipo y luego el rival
        if (LK && u.likeId) { // (18-12-2026, usuario) también en el 1v1: solo puedes darle me gusta al rival
          // Solo la card roja (el equipo que perdió monedas) reacciona al like recibido.
          const lost = color === 0x3a7bff ? !d.win : d.win;
          // (18-12-2026, usuario) el sprite de ESTE personaje, tomado ahora: con sps[último] al hacer clic, en el 2v2 el like al primero cambiaba al segundo (y lo volvía el primero)
          const own = useClip ? sps[sps.length - 1]?.sp : undefined;
          const likeReaction = lost && own ? () => playLikeReaction(own, u.skin) : undefined;
          likeSlot(bc, cx, u.likeId, !!u.mine, 1700 + ((x > 0 ? 2 : 0) + i) * 120, likeReaction);
        }
      });
      c.add(bc);
      if (two) {
        // (23-11-2026, usuario) 2v2: moneda 2v2 + cifra en una fila ARRIBA de la card (centradas sobre ella); de aquí salen y aquí llegan las monedas
        // (23-11-2026, usuario) moneda y cifra más grandes. (18-12-2026, usuario) sin placa: ni fondo ni borde, solo la moneda y la cifra
        const row = this.add.container(x, coinRowY);
        const CR = 24; // radio de la moneda
        const coin = this.add.container(0, 0, [coinF(this, 0, 0, CR)]);
        const val = this.add.text(0, 0, amount.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '40px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0, 0.5);
        row.add([coin, val]);
        c.add(row);
        const center = () => {
          fitText(val, bw - 90);
          const tw = CR * 2 + 10 + val.displayWidth;
          coin.setX(-tw / 2 + CR);
          val.setX(-tw / 2 + CR * 2 + 10);
        };
        center();
        const at = () => ({ x: row.x + coin.x, y: coinRowY });
        return { bc, g, val, center, coin, sps, src: at, dst: at };
      }
      const coinArt = coinF(this, 0, 0, 24); // 1v1: imagen moneda-1.webp; 2v2: moneda 2v2
      const coin = this.add.container(colR, COIN_Y, [coinArt]);
      coin.setScale(COIN_BASE);
      const val = this.add.text(colR, VAL_Y, amount.toLocaleString('es-CL'), { fontFamily: FONT, fontSize: '32px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5);
      bc.add([coin, val]);
      // (09-12-2026, usuario) la cifra baja de TAMAÑO de letra para caber en la card (antes fitText la cortaba con +1.000 o más)
      const size = { v: 32 };
      const center = () => {
        const maxW = 2 * (bw / 2 - 12 - Math.abs(val.x));
        let fs = size.v;
        val.setScale(1).setFontSize(fs);
        while (fs > 14 && val.width > maxW) val.setFontSize(--fs);
      };
      center();
      // de dónde salen las monedas del traspaso (la cifra) y a dónde llegan (la moneda)
      return { bc, g, val, center, size, coin, coinArt, sps, src: () => ({ x: x + colR, y: by }), dst: () => ({ x: x + colR, y: by + COIN_Y }) };
    };
    // MAI de frente: sus 3 poses salen de su hoja nueva (tools/build-end-poses.mjs; la del partido no trae derrota)
    const clipsMe = endPosesFor(this, d.clips?.me);
    const clipsRv = endPosesFor(this, d.clips?.rival);
    const meWho: Who = { clips: clipsMe, pose: d.poses?.me, skin: d.skins?.me, mine: true, likeId: d.likes?.ids.me };
    const rivalWho: Who = { clips: clipsRv, pose: d.poses?.rival, skin: d.skins?.rival, likeId: d.likes?.ids.r1 };
    let leftWho = [meWho];
    let rightWho = [rivalWho];
    if (two) {
      // 4 personajes: [compañero, tú] y [rival 2, rival 1]; puntos de cada uno y el que hizo MÁS destacado
      const ps = d.pointStats;
      const max = ps ? Math.max(ps.me, ps.ally, ps.r1, ps.r2) : 0;
      const pt = (n?: number) => (ps ? { pts: n ?? 0, mvp: max > 0 && n === max } : {});
      const ids = d.likes?.ids;
      leftWho = [{ clips: endPosesFor(this, d.clips2?.me), skin: d.skins?.mate, ...pt(ps?.ally), likeId: ids?.ally }, { ...meWho, ...pt(ps?.me), likeId: ids?.me }];
      rightWho = [{ clips: endPosesFor(this, d.clips2?.rival), skin: d.skins?.rival2, ...pt(ps?.r2), likeId: ids?.r2 }, { ...rivalWho, ...pt(ps?.r1), likeId: ids?.r1 }];
    }
    const me = box(lx, 0x3a7bff, entry, leftWho);
    const rv = box(rx, 0xff4f5e, rivalStake, rightWho);
    if (LK) {
      // los me gusta del otro teléfono; y los bots que se deciden aquí dan el suyo (a veces), con preferencia por el que hizo más puntos
      LK.listen((_from, to) => showLike(to));
      const all = [LK.ids.me, LK.ids.ally, LK.ids.r1, LK.ids.r2].filter(Boolean); // en el 1v1 no hay compañero ni rival 2
      const ps = d.pointStats;
      const ptsOf: Record<string, number> = ps ? { [LK.ids.me]: ps.me, [LK.ids.ally]: ps.ally, [LK.ids.r1]: ps.r1, [LK.ids.r2]: ps.r2 } : {};
      const max = Math.max(0, ...Object.values(ptsOf));
      LK.bots.forEach((from, k) => {
        if (Math.random() > 0.7) return;
        const opts = all.filter((id) => id !== from);
        const weights = opts.map((id) => (max > 0 && ptsOf[id] === max ? 3 : 1));
        let r = Math.random() * weights.reduce((a, b) => a + b, 0);
        const to = opts.find((_, i) => (r -= weights[i]) < 0) ?? opts[0];
        this.time.delayedCall(2600 + k * 900 + Math.random() * 1400, () => {
          if (!this.sys.isActive()) return;
          showLike(to);
          LK.send?.(from, to);
        });
      });
    }
    if (!two) {
      me.g.setTexture(boxTex(won ? 'win' : 'lose'));
      rv.g.setTexture(boxTex(won ? 'lose' : 'win'));
    }
    // tu ESTILO DE COLOR tambien en la tarjeta del resultado (el rival, con sus colores de siempre)
    for (const e of me.sps) if (e.mine) applyCharColor(e.sp, getProfile().color, getProfile().skin);
    // al decidirse la apuesta: el ganador celebra y el otro hace su derrota (se quedan en la ultima pose)
    const finalPose = (sp: Phaser.GameObjects.Sprite | undefined, clips: DuelClips | undefined, victory: boolean, skin?: SkinId) => {
      if (!sp || !clips) return;
      if (skin === 'zac' && clips.defeat.key === 'zacf-x-defeat' && this.textures.getFrame(clips.defeat.key, 7)) {
        sp.stop();
        place(sp, clips.defeat.key);
        sp.setTexture(clips.defeat.key, 7);
        return;
      }
      const clip = victory ? clips.victory : clips.defeat;
      if (!this.anims.exists(clip.key)) return;
      place(sp, clip.key);
      if (clip.key === clips.idle.key) return void sp.play({ key: clip.key, repeat: -1 });
      // la derrota termina en su pose mas baja (la de NXO vuelve a ponerse de pie al final de la hoja)
      sp.play({ key: victory ? clip.key : defeatHoldKey(this, clip.key), repeat: 0 });
    };
    // centro: VS; el ganador se destaca con las cards y el brillo, sin flecha.
    const vs = this.add.text(0, by - 8, 'VS', { fontFamily: FONT, fontSize: '22px', color: '#7f93bf' }).setOrigin(0.5);
    c.add(vs);
    // animación: tras las tarjetas de recompensa
    // el mapa de atrás se sigue alejando de a poco mientras dura todo el duelo: desde ahora hasta que las monedas terminan de pasar
    // (el zoom a 0,9 de playMatchEnd ya casi acabó, por eso force = true)
    const mapCam = this.d.matchKey ? this.scene.get(this.d.matchKey)?.cameras?.main : undefined;
    if (!this.mapFrame()) mapCam?.zoomTo(MAP_ZOOM_END, DUEL_START_MS + DUEL_TRANSFER_MS, 'Sine.easeInOut', true); // con imagen de ambiente lo hace fitMap
    this.time.delayedCall(DUEL_START_MS, () => {
      // victoria / derrota según el PARTIDO (con rendición, gana el rival)
      // con los MISMOS clips de la tarjeta (MAI de frente usa sus poses nuevas: con los del partido salía con la raqueta
      // en la otra mano, otro color y más grande que el cuadro)
      for (const e of me.sps) finalPose(e.sp, e.clips, d.win, e.skin);
      for (const e of rv.sps) finalPose(e.sp, e.clips, !d.win, e.skin);
      const from = won ? rv : me;
      const to = won ? me : rv;
      const moved = won ? rivalStake : entry;
      // Se mantiene el VS en el centro durante todo el traspaso.
      // (09-12-2026, usuario) el VS se corre hacia el lado de la card que se achica (la verde gana espacio) y siempre queda a media distancia entre los bordes interiores de las dos cards
      const vsMid = (sLeft: number, sRight: number) => (lx + (bw / 2) * sLeft + (rx - (bw / 2) * sRight)) / 2;
      /**
       * (17-12-2026, usuario) BRILLO DEL GANADOR: el borde que late DENTRO de su card verde y un resplandor suave detrás de cada personaje ganador. Antes solo
       * en el 1v1; ahora también en el 2v2 (allí se enciende cuando las cards se ponen verdes, al terminar de pasar las monedas).
       */
      const winnerGlow = () => {
        // (09-12-2026, usuario) los efectos del ganador NO salen de la card verde: sin el óvalo de luz de fuera; el borde que late queda DENTRO de la card
        const backGlow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
        const paintGlow = (alpha: number) => {
          backGlow.clear().lineStyle(5, 0x9bffad, alpha).strokeRoundedRect(-bw / 2 + 3, -bh / 2 + 3, bw - 6, bh - 6, 14);
          backGlow.lineStyle(10, 0x42ff73, alpha * 0.32).strokeRoundedRect(-bw / 2 + 6, -bh / 2 + 6, bw - 12, bh - 12, 12);
        };
        paintGlow(0.9);
        // (18-12-2026, usuario) DENTRO de la card, justo sobre su fondo: el ME GUSTA (pastilla y contador) y los personajes quedan por encima del borde.
        // Antes iba en el panel encima de toda la card y lo tapaba
        to.bc.addAt(backGlow, Math.max(0, to.bc.list.indexOf(to.g)) + 1);
        this.tweens.addCounter({ from: 0.45, to: 1, duration: 620, yoyo: true, repeat: -1, onUpdate: (tween) => paintGlow(tween.getValue() ?? 0.7) });
        // (09-12-2026, usuario) resplandor DETRÁS del personaje ganador: una luz suave (degradado radial) en vez del círculo
        const glowKey = 'end-soft-glow';
        if (!this.textures.exists(glowKey)) {
          const gt = this.textures.createCanvas(glowKey, 256, 256);
          const gx = gt?.getContext();
          if (gt && gx) {
            const rg = gx.createRadialGradient(128, 128, 0, 128, 128, 128);
            rg.addColorStop(0, 'rgba(200,255,210,0.95)');
            rg.addColorStop(0.3, 'rgba(120,255,160,0.6)');
            rg.addColorStop(0.65, 'rgba(60,220,110,0.2)');
            rg.addColorStop(1, 'rgba(40,200,90,0)');
            gx.fillStyle = rg;
            gx.fillRect(0, 0, 256, 256);
            gt.refresh();
          }
        }
        to.sps.forEach(({ sp }) => {
          const gw = Math.min(Math.max(maxW * 1.7, bodyPx * 1.1), bw / 2 - 8);
          const gh = Math.min(bodyPx * 1.55, bh - 14);
          const gy = Math.min(sp.y - bodyPx * 0.5, bh / 2 - gh / 2 - 6); // sin salir por abajo de la card
          const playerGlow = this.add.image(sp.x, gy, glowKey).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(gw, gh).setAlpha(0);
          const gsx = playerGlow.scaleX;
          const gsy = playerGlow.scaleY;
          to.bc.addAt(playerGlow, Math.max(0, to.bc.list.indexOf(to.g)) + 1);
          this.tweens.add({ targets: playerGlow, alpha: { from: 0.4, to: 0.85 }, scaleX: { from: gsx * 0.94, to: gsx * 1.06 }, scaleY: { from: gsy * 0.94, to: gsy * 1.06 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        });
      };
      if (animateWinner) {
        this.tweens.add({ targets: to.bc, scale: 1.06, duration: 320, ease: 'Back.easeOut' });
        this.tweens.add({ targets: from.bc, scale: 0.9, duration: 320, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: vs, x: won ? vsMid(1.06, 0.9) : vsMid(0.9, 1.06), duration: 320, ease: 'Cubic.easeOut' });
        winnerGlow();
      }
      // monedas que vuelan de un cuadro al otro: un chorro de ~70 durante 3 s (lo que dura el sonido), llegando una tras otra
      sfx(this, 'recolectar-monedas');
      const FLY = 700; // ms que tarda cada moneda en cruzar
      const n = 70; // (14-11-2026) más monedas y algo más grandes (antes 40, 8-12 px)
      const gapMs = (DUEL_TRANSFER_MS - FLY) / n;
      let pulse: Phaser.Tweens.Tween | null = null;
      for (let i = 0; i < n; i++) {
        const cg = coinF(this, 0, 0, Phaser.Math.Between(10, 15)); // (17-11-2026) moneda: imagen moneda-1.webp
        // (23-11-2026) 2v2: de la fila de monedas de arriba de una card a la de la otra
        const s0 = from.src();
        const e0 = to.dst();
        const sx = s0.x + Phaser.Math.Between(-14, 14);
        const sy = s0.y + (two ? Phaser.Math.Between(-8, 8) : Phaser.Math.Between(-22, 22));
        const ex = e0.x + Phaser.Math.Between(-10, 10);
        const ey = e0.y + (two ? Phaser.Math.Between(-6, 6) : Phaser.Math.Between(-14, 14));
        const arc = Phaser.Math.Between(30, 90);
        cg.setPosition(sx, sy).setVisible(false);
        c.add(cg);
        const t = { k: 0 };
        this.tweens.add({
          targets: t,
          k: 1,
          duration: FLY,
          delay: i * gapMs,
          ease: 'Sine.easeInOut',
          onStart: () => cg.setVisible(true),
          onUpdate: () => {
            cg.setPosition(sx + (ex - sx) * t.k, sy + (ey - sy) * t.k - Math.sin(t.k * Math.PI) * arc);
            cg.setAngle(t.k * 360);
          },
          onComplete: () => {
            cg.destroy();
            if (!animateWinner && (!pulse || !pulse.isPlaying())) pulse = this.tweens.add({ targets: to.coin, scale: { from: (animateWinner ? COIN_BASE : 1) * 1.25, to: animateWinner ? COIN_BASE : 1 }, duration: 120 });
          },
        });
      }
      // cifras: el ganador cuenta hacia arriba, el perdedor hasta 0, al ritmo de las monedas que llegan
      const a0 = won ? entry : rivalStake;
      const cnt = { v: 0 };
      let coinTransformed = false;
      /** (09-12-2026, usuario) la moneda-4 del ganador PALPITA (un poco: no sale de la card) mientras le llegan las monedas; para al terminar */
      let winPulse: Phaser.Tweens.Tween | null = null;
      let winArt: { img: Phaser.GameObjects.Image; s: number } | null = null;
      const stopWinPulse = () => {
        winPulse?.stop();
        winPulse = null;
        if (winArt?.img.active) this.tweens.add({ targets: winArt.img, scale: winArt.s, duration: 160, ease: 'Sine.easeOut' });
      };
      this.tweens.add({
        targets: cnt,
        v: moved,
        delay: FLY * 0.5,
        duration: DUEL_TRANSFER_MS - FLY * 0.5,
        ease: 'Linear',
        onUpdate: () => {
          const v = Math.round(cnt.v);
          if (!coinTransformed && animateWinner && v > 0 && this.textures.exists(winnerCoinTexture)) {
            coinTransformed = true;
            // (09-12-2026, usuario) DESTELLO BLANCO: la moneda-1 se ilumina, en el pico cambia a la moneda-4 (que aparece con el mismo brillo) y se apaga
            const whiteKey = 'end-soft-glow-white';
            if (!this.textures.exists(whiteKey)) {
              const wt = this.textures.createCanvas(whiteKey, 256, 256);
              const wx = wt?.getContext();
              if (wt && wx) {
                const rg = wx.createRadialGradient(128, 128, 0, 128, 128, 128);
                rg.addColorStop(0, 'rgba(255,255,255,1)');
                rg.addColorStop(0.35, 'rgba(255,255,255,0.7)');
                rg.addColorStop(0.7, 'rgba(255,255,255,0.18)');
                rg.addColorStop(1, 'rgba(255,255,255,0)');
                wx.fillStyle = rg;
                wx.fillRect(0, 0, 256, 256);
                wt.refresh();
              }
            }
            const flashPx = (WIN_COIN_PX * 1.25) / COIN_BASE; // en el espacio de to.coin (escala COIN_BASE)
            const flash = this.add.image(0, 0, whiteKey).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(flashPx, flashPx).setAlpha(0);
            to.coin.add(flash);
            const oldArt = to.coinArt;
            // copia BLANCA de la moneda-1 encima de ella: se enciende hasta el pico
            const ghost = oldArt instanceof Phaser.GameObjects.Image
              ? this.add.image(oldArt.x, oldArt.y, oldArt.texture.key, oldArt.frame.name).setScale(oldArt.scaleX, oldArt.scaleY).setTintFill(0xffffff).setAlpha(0)
              : null;
            if (ghost) to.coin.add(ghost);
            to.coin.bringToTop(flash);
            const FLASH_IN = 200;
            this.tweens.add({ targets: ghost ? [flash, ghost] : flash, alpha: 1, duration: FLASH_IN, ease: 'Quad.easeIn' });
            this.time.delayedCall(FLASH_IN, () => {
              // (09-12-2026, usuario) la moneda-4 (1536 x 1024) se ajusta a WIN_COIN_PX en pantalla como máximo: antes conservaba el tamaño de la moneda-1 y se salía de la card
              const fr = this.textures.getFrame(winnerCoinTexture);
              const kFit = WIN_COIN_PX / COIN_BASE / Math.max(fr.realWidth, fr.realHeight);
              if (to.coinArt instanceof Phaser.GameObjects.Image) to.coinArt.setTexture(winnerCoinTexture).setScale(kFit).setAlpha(1);
              else {
                const upgradedCoin = this.add.image(0, 0, winnerCoinTexture).setScale(kFit);
                to.coin.remove(to.coinArt!, true);
                to.coinArt = upgradedCoin;
                to.coin.addAt(upgradedCoin, 0);
              }
              // la moneda-4 aparece BLANCA (el mismo brillo) y se le va el blanco: su copia blanca encima se apaga
              ghost?.destroy();
              const art = to.coinArt as Phaser.GameObjects.Image;
              const ghost4 = this.add.image(art.x, art.y, art.texture.key, art.frame.name).setScale(art.scaleX, art.scaleY).setTintFill(0xffffff);
              to.coin.add(ghost4);
              to.coin.bringToTop(flash);
              this.tweens.add({ targets: ghost4, alpha: 0, duration: 380, delay: 60, ease: 'Quad.easeOut', onComplete: () => ghost4.destroy() });
              // palpita mientras siguen llegando monedas: +7 % y vuelve (WIN_COIN_PX ya deja margen en la card)
              winArt = { img: art, s: art.scaleX };
              if (cnt.v < moved) winPulse = this.tweens.add({ targets: art, scale: art.scaleX * 1.07, duration: 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
              this.tweens.add({ targets: flash, alpha: 0, duration: 420, delay: 60, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
              // resplandor detrás de la moneda, el mismo del personaje ganador (end-soft-glow), late igual
              if (this.textures.exists('end-soft-glow')) {
                const gPx = (WIN_COIN_PX * 1.45) / COIN_BASE;
                const coinGlow = this.add.image(0, 0, 'end-soft-glow').setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(gPx, gPx * 0.9).setAlpha(0);
                to.coin.addAt(coinGlow, 0);
                const gsx = coinGlow.scaleX;
                const gsy = coinGlow.scaleY;
                this.tweens.add({ targets: coinGlow, alpha: { from: 0.4, to: 0.85 }, scaleX: { from: gsx * 0.94, to: gsx * 1.06 }, scaleY: { from: gsy * 0.94, to: gsy * 1.06 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
              }
            });
            // (09-12-2026, usuario) un 2 % más abajo que antes (alto de la card)
            this.tweens.add({ targets: to.coin, y: COIN_Y - 12 + bh * 0.02, duration: 500, ease: 'Cubic.easeOut' }); // sube un poco: deja sitio a la cifra
            this.tweens.add({ targets: [to.coin, to.val], x: colR - bw * WIN_SHIFT, duration: 500, ease: 'Cubic.easeOut' });
          }
          // (09-12-2026, usuario) la cifra del ganador BAJA y CRECE mientras sube, para no chocar con la moneda
          if (animateWinner) {
            const prog = moved > 0 ? Math.min(1, v / moved) : 1;
            // (09-12-2026, usuario) más chica y menos abajo (antes 48 px y +20): pegada bajo la moneda-4, en su mismo eje
            if ('size' in to && to.size) to.size.v = Math.round(32 + 8 * prog);
            to.val.setY(VAL_Y + 2 * prog);
          }
          to.val.setText((a0 + v).toLocaleString('es-CL'));
          from.val.setText(Math.max(0, moved - v).toLocaleString('es-CL'));
          to.center();
          from.center();
        },
        onComplete: () => {
          stopWinPulse(); // (09-12-2026) ya llegaron todas: deja de palpitar
          // ganador en VERDE (ganó las monedas) y perdedor en ROJO suave
          if (!two && !r.demo && won) this.coinCard?.countTo(r.pot); // (09-12-2026) la card MONEDAS de arriba muestra el total ganado
          to.g.setTexture(boxTex('win')); // verde: ganó las monedas
          if (two) winnerGlow(); // (17-12-2026, usuario) 2v2: el mismo brillo del ganador que en el 1v1 (borde y resplandor tras cada personaje)
          to.val.setColor('#ffffff'); // (21-11-2026, usuario) las cifras de monedas, siempre en blanco
          from.g.setTexture(boxTex('lose')); // rojo vino tinto: las perdió
          from.val.setColor('#ffffff');
          if (animateWinner) {
            this.tweens.add({ targets: to.bc, scale: { from: 1.06, to: 1 }, duration: 300, ease: 'Back.easeOut' });
            // (09-12-2026, usuario) al terminar: el ganador queda en +TOTAL (p. ej. +1.000); el perdedor se QUEDA EN 0 con letra blanca y lo perdido
            // (p. ej. -500) sale aparte, en ROJO, flotando sobre su card y desvaneciéndose
            to.val.setText(`+${(a0 + moved).toLocaleString('es-CL')}`);
            from.val.setText('0').setColor('#ffffff');
            to.center();
            from.center();
            const lost = this.add
              .text(from.bc.x + colR, by - 66, `−${moved.toLocaleString('es-CL')}`, { fontFamily: FONT, fontSize: '26px', color: '#ff5266', stroke: '#0a1638', strokeThickness: 5 })
              .setOrigin(0.5);
            c.add(lost);
            this.tweens.add({ targets: lost, y: lost.y - 26, alpha: { from: 1, to: 0 }, duration: 1400, delay: 400, onComplete: () => lost.destroy() });
          } else {
            const gain = this.add
              .text(two ? me.bc.x + bw / 2 - 40 : me.bc.x + colR, two ? coinRowY : by - 66, won ? `+${moved.toLocaleString('es-CL')}` : `−${entry.toLocaleString('es-CL')}`, { fontFamily: FONT, fontSize: '24px', color: won ? '#ffffff' : '#ff5266', stroke: '#0a1638', strokeThickness: 5 })
              .setOrigin(0.5);
            c.add(gain);
            this.tweens.add({ targets: gain, y: gain.y - 26, alpha: { from: 1, to: 0 }, duration: 1400, delay: 400 });
          }
        },
      });
    });
    return won && !two ? me.val : null;
  }

  /**
   * ADICIONALES (misiones por partida, docs/MISIONES.md): cabecera con el total y 4 cards, una por misión. Las cumplidas
   * entran doradas con ✓ y su premio; las otras, apagadas. Las monedas ya se sumaron (resultPanel); aquí solo se muestran.
   */
  private missionCards(c: Phaser.GameObjects.Container, w: number, y0: number, done: readonly MissionId[], startMs: number, onComplete?: () => void) {
    // (23-11-2026, usuario) 2v2: premios en MONEDAS 2v2 (moneda morada), equivalentes a los del 1v1 (missionReward)
    const dbl = !!this.d.doubles;
    const missions = this.d.missionList
      ? this.d.missionList.map((id) => missionDef(id))
      : this.d.guide === 'first'
        ? [missionDef('guideJoystick'), missionDef('guideJoystickUpDown'), missionDef('guideDirectServe')]
        : MISSIONS;
    const reward = (m: (typeof MISSIONS)[number]) => missionReward(m, dbl);
    const coinArt = dbl ? coin2v2Image : coinIcon;
    const gold = dbl ? '#d2b0ff' : '#ffd23f';
    const gained = (this.d as MatchEndData & { _missionCoins?: number })._missionCoins ?? missionCoins(done, dbl);
    // (cambio 876, usuario) misiones cumplidas pero SIN cobrar (perdiste el partido del tutorial, o el 2v2 del nivel 11 sin monedas): se ven
    // con su ✓, pero sus monedas no vuelan ni suman (el premio de las misiones se da al GANAR; el servidor ya no las pagó)
    const unpaid = gained <= 0;
    const sec = this.add.container(0, 0).setAlpha(0);
    c.add(sec);
    // separador + cabecera: ADICIONALES · +N (moneda)
    const sep = this.add.graphics();
    sep.lineStyle(2, 0x2c4a8a, 0.9).lineBetween(-w / 2 + 24, y0, w / 2 - 24, y0);
    sec.add(sep);
    // (19-11-2026, usuario) fila del título más alta (el "+N" con la moneda, a la derecha, no tenía aire arriba ni abajo): la cabecera
    // baja 12 y las cards 24 (ADD_H crece igual)
    const hy = y0 + 34;
    const head = this.add.text(-w / 2 + 26, hy, 'ADICIONALES', { fontFamily: FONT, fontSize: '22px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0, 0.5).setLetterSpacing(2);
    const completed = missions.filter(m => done.includes(m.id)).length;
    const sub = this.add.text(head.x + head.width + 12, hy + 1, unpaid && completed > 0 && !this.d.win ? `${completed}/${missions.length} · GANA PARA COBRARLAS` : `${completed}/${missions.length} MISIONES`, { fontFamily: FONT, fontSize: '14px', color: '#9fb3d9' }).setOrigin(0, 0.5).setLetterSpacing(1);
    const total = this.add.text(w / 2 - 26, hy, '+0', { fontFamily: FONT, fontSize: '30px', color: gained > 0 ? gold : '#7f93bf', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(1, 0.5);
    const tCoin = this.add.container(total.x - total.width - 24, hy, [coinArt(this, 0, 0, 16)]);
    sec.add([head, sub, total, tCoin]);

    const gap = 10;
    const cw = (w - 40 - gap * (missions.length - 1)) / missions.length;
    const ch = ADD_CARD_H;
    const cy = y0 + 68;
    const titles: Phaser.GameObjects.Text[] = [];
    const cards = missions.map((m, i) => {
      const ok = done.includes(m.id);
      const x = -w / 2 + 20 + cw / 2 + i * (cw + gap);
      const cont = this.add.container(x, cy + ch / 2).setScale(0).setAlpha(0);
      const accent = ok ? GOLD : 0x3a4a6e;
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.35).fillRoundedRect(-cw / 2 + 3, -ch / 2 + 4, cw, ch, 14);
      g.fillStyle(0x0a1638, 1).fillRoundedRect(-cw / 2 - 3, -ch / 2 - 3, cw + 6, ch + 6, 16);
      g.fillStyle(ok ? 0x3a2a08 : 0x141c33, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 14);
      g.fillStyle(0xffffff, ok ? 0.1 : 0.04).fillRoundedRect(-cw / 2 + 4, -ch / 2 + 4, cw - 8, ch * 0.4, { tl: 11, tr: 11, bl: 5, br: 5 });
      g.lineStyle(3, accent, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 14);
      cont.add(g);
      // insignia: ✓ (cumplida) o candado apagado
      const by = -ch / 2 + 26;
      const badge = this.add.graphics({ x: 0, y: by });
      if (ok) {
        badge.fillStyle(0x0a1638, 1).fillCircle(0, 0, 17);
        badge.fillStyle(0x3fd46a, 1).fillCircle(0, 0, 14);
        badge.lineStyle(4, 0xffffff, 1).beginPath().moveTo(-6, 0).lineTo(-1.5, 5).lineTo(7, -5).strokePath();
      } else {
        badge.fillStyle(0x0a1638, 1).fillCircle(0, 0, 17);
        badge.fillStyle(0x2a3654, 1).fillCircle(0, 0, 14);
        badge.lineStyle(3, 0x7f93bf, 1).strokeCircle(0, -3, 4.5);
        badge.fillStyle(0x7f93bf, 1).fillRoundedRect(-6.5, -1, 13, 9, 2);
      }
      cont.add(badge);
      // nombre de la misión (una fila) y premio
      // (21-11-2026, usuario) título más grande (14 → 18 px) y siempre en UNA fila: tras crear las 4 cards todos se achican por igual hasta que quepa el más largo
      const title = this.add
        .text(0, 5, m.title.toUpperCase(), { fontFamily: FONT, fontSize: '18px', color: ok ? '#ffffff' : '#8a98b8', stroke: '#0a1638', strokeThickness: 3 })
        .setOrigin(0.5);
      titles.push(title);
      // (18-11-2026, usuario) premio más grande y CENTRADO en la card (moneda + cifra como un solo bloque)
      const py = ch / 2 - 22;
      const cr = 12; // radio de la moneda
      const val = this.add.text(0, py, `+${reward(m)}`, { fontFamily: FONT, fontSize: '26px', color: ok && !unpaid ? gold : '#5d6f96', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0, 0.5);
      const left = -(cr * 2 + 6 + val.width) / 2;
      val.setX(left + cr * 2 + 6);
      const coin = this.add.container(left + cr, py, [coinArt(this, 0, 0, cr)]).setAlpha(ok && !unpaid ? 1 : 0.35);
      cont.add([title, coin, val]);
      if (!ok) title.setAlpha(0.8);
      // destello al entrar (como las cards de arriba)
      const flash = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      flash.lineStyle(4, 0xffffff, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 14);
      cont.add(flash);
      cont.setData('flash', flash);
      sec.add(cont);
      return { cont, ok, badge };
    });

    const titleK = Math.min(1, ...titles.map((t) => (cw - 10) / Math.max(1, t.width)));
    titles.forEach((t) => t.setScale(titleK));
    // animación: la sección aparece y las cards entran una a una; las cumplidas laten y suman al total
    this.time.delayedCall(startMs, () => {
      if (!sec.scene) return;
      this.tweens.add({ targets: sec, alpha: 1, duration: 260 });
      let acc = 0;
      cards.forEach((cd, i) => {
        this.pop(cd.cont, 200 + i * 220, () => {
          if (!cd.ok) return;
          sfx(this, 'recolectar-exp', 0.7);
          this.tweens.add({ targets: cd.badge, scale: { from: 1.6, to: 1 }, duration: 320, ease: 'Back.easeOut' });
          if (unpaid) return; // (cambio 876) cumplida pero sin premio: no vuelan monedas
          // (18-11-2026, usuario) las monedas de la card VUELAN al total de la cabecera (más monedas y más grandes) y el total sube al llegar cada una
          const from = acc;
          acc += reward(missions[i]);
          const N = 8;
          let got = 0;
          this.coinShower(sec, cd.cont.x, cd.cont.y + ADD_CARD_H / 2 - 22, tCoin.x, hy, N, 12, () => {
            got++;
            total.setText(`+${Math.round(from + (reward(missions[i]) * got) / N)}`);
            tCoin.setX(total.x - total.width - 24);
            this.tweens.killTweensOf(tCoin);
            this.tweens.add({ targets: tCoin, scale: { from: 1.35, to: 1 }, duration: 200, ease: 'Back.easeOut' });
            this.tweens.add({ targets: total, scale: { from: 1.12, to: 1 }, duration: 200, ease: 'Back.easeOut' });
          }, dbl);
        });
      });
      if (gained > 0) this.time.delayedCall(200 + cards.length * 220 + 400, () => sfx(this, 'recolectar-monedas', 0.8));
    });
    const lastScoredCard = unpaid ? -1 : Math.max(-1, ...cards.map((cd, i) => cd.ok && reward(missions[i]) > 0 ? i : -1));
    const allCardsDoneMs = 200 + Math.max(0, cards.length - 1) * 220 + 360;
    const lastCoinsArriveMs = lastScoredCard >= 0 ? 200 + lastScoredCard * 220 + 360 + 8 * 70 + 560 : 0;
    this.time.delayedCall(startMs + Math.max(allCardsDoneMs, lastCoinsArriveMs), () => onComplete?.());
  }

  /** Celebración breve: texto dorado con destello. */
  private levelUp(x: number, y: number, level: number, text?: string) {
    const t = this.add
      .text(x, y, text ?? `¡SUBISTE A NIVEL ${level}!`, { fontFamily: FONT, fontSize: '30px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 })
      .setOrigin(0.5)
      .setScale(0)
      .setDepth(10);
    const burst = this.add.circle(x, y, 40, GOLD, 0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(9);
    this.tweens.add({ targets: burst, scale: 4, alpha: 0, duration: 600, onComplete: () => burst.destroy() });
    this.tweens.add({ targets: t, scale: 1, duration: 420, ease: 'Back.easeOut' });
  }

  /**
   * Tu personaje (el de espaldas, abajo del mapa) quedaba TAPADO por el panel de resultados: hacía la pose de victoria /
   * derrota pero no se veía. Se desplaza el mapa de atrás (la cámara del partido) hacia arriba lo justo para que sus pies
   * queden sobre el panel; sin duelo casi no hace falta, con el duelo de apuestas (panel alto) sube más.
   */
  /** (21-11-2026) imagen del ambiente del partido (centro y tamaño en el mundo), si la hay */
  private mapFrame(): { cx: number; cy: number; w: number; h: number; key?: string } | null {
    const ms = (this.d.matchKey ? this.scene.get(this.d.matchKey) : null) as unknown as { ambienteFrame?: { cx: number; cy: number; w: number; h: number; key?: string } | null } | null;
    return ms?.ambienteFrame ?? null;
  }
  /**
   * (21-11-2026, usuario) Pantalla de resultados (la de las monedas): la cámara del partido se centra en el ambiente y se va alejando
   * despacio hasta que la imagen entera cabe en la pantalla. false = no hay imagen de ambiente (queda framePlayer, como antes).
   */
  private fitMap(): boolean {
    const fr = this.mapFrame();
    const cam = this.d.matchKey ? this.scene.get(this.d.matchKey)?.cameras?.main : undefined;
    if (!fr || !cam) return false;
    // (23-11-2026, usuario) "no alejes tanto": antes la imagen entera cabía en la pantalla (en un teléfono alto quedaban franjas grandes
    // arriba y abajo). Ahora se aleja hasta 1,3× ese zoom (los costados los cubren las copias espejadas) sin pasar del que tenía.
    // (09-12-2026, usuario: "no se fue alejando") el final ya no acerca a 0,9: se parte del zoom normal del partido (0,85) y, en muchos teléfonos, el
    // 1,3× del encuadre quedaba MÁS cerca que eso (z = cam.zoom: no se movía). Ahora SIEMPRE se aleja (al menos hasta MAP_OUT_MIN del zoom de partida)
    // y nunca más allá de que la imagen entera quepa en la pantalla
    const fitFull = Math.min(cam.width / fr.w, cam.height / fr.h);
    const z = Math.min(cam.zoom * 0.95, Math.max(fitFull, Math.min(cam.zoom * MAP_OUT_MIN, fitFull * MAP_FIT_CLOSER)));
    const ms = 4200;
    cam.pan(fr.cx, fr.cy, ms, 'Sine.easeInOut', true);
    cam.zoomTo(z, ms, 'Sine.easeInOut', true);
    this.mapBands(fr, z, ms);
    return true;
  }
  /**
   * (23-11-2026, usuario) relleno de arriba y abajo del mapa alejado, del color del ambiente: cada franja parte del color medio del borde de la
   * imagen (CourtView `edges`) y se oscurece hacia el borde de la pantalla; entra unos px sobre la imagen con degradado, sin corte seco.
   * Aparece a la par que se aleja la cámara.
   */
  private mapBands(fr: { h: number; key?: string }, z: number, ms: number) {
    const ed = ambienteEdges(fr.key);
    if (!ed) return;
    const W = this.scale.width;
    const H = this.scale.height;
    const imgH = fr.h * z; // alto de la imagen en pantalla al terminar (centrada)
    const topY = H / 2 - imgH / 2;
    const botY = H / 2 + imgH / 2;
    const BLEND = 70; // px que el degradado entra sobre la imagen
    const g = this.add.graphics().setDepth(-6).setAlpha(0);
    if (topY > 0) {
      const dark = footerDark(ed.top, 0.55);
      g.fillGradientStyle(dark, dark, ed.top, ed.top, 1).fillRect(0, 0, W, topY);
      g.fillGradientStyle(ed.top, ed.top, ed.top, ed.top, 1, 1, 0, 0).fillRect(0, topY - 1, W, BLEND);
    }
    if (botY < H) {
      const dark = footerDark(ed.bottom, 0.55);
      g.fillGradientStyle(ed.bottom, ed.bottom, dark, dark, 1).fillRect(0, botY, W, H - botY);
      g.fillGradientStyle(ed.bottom, ed.bottom, ed.bottom, ed.bottom, 0, 0, 1, 1).fillRect(0, botY - BLEND, W, BLEND + 1);
    }
    this.tweens.add({ targets: g, alpha: 1, delay: ms * 0.35, duration: ms * 0.65, ease: 'Sine.easeInOut' });
  }
  private framePlayer(panelTop: number) {
    const ms = (this.d.matchKey ? this.scene.get(this.d.matchKey) : null) as unknown as { player?: { ch?: { y: number } }; cameras?: { main: Phaser.Cameras.Scene2D.Camera } } | null;
    const feetY = ms?.player?.ch?.y;
    const cam = ms?.cameras?.main;
    if (feetY === undefined || !cam) return;
    const zEnd = this.duel() ? MAP_ZOOM_END : Math.min(0.9, cam.zoom); // el zoom al que termina el mapa (matchEnd.ts / duelo)
    const target = panelTop - 30; // pies a 30 px sobre el panel
    // pantalla = (mundo - centro) * zoom + mitad de la pantalla  →  centro necesario para que los pies queden en `target`
    const mid = feetY - (target - cam.height / 2) / zEnd;
    let shift = 0; // px de pantalla que sube el mapa
    if (mid > cam.midPoint.y) {
      const newMid = Math.min(mid, cam.midPoint.y + 460);
      cam.pan(cam.midPoint.x, newMid, 1400, 'Sine.easeInOut', true);
      shift = Math.max(0, (newMid - cam.midPoint.y) * zEnd);
    }
    // arriba el ambiente (la imagen) se queda sin alto: se oscurece como abajo, con un degradado largo y suave
    // (varias franjas con caída curva: sin corte seco). Más alto cuanto más sube el mapa.
    const hTop = Math.min(620, shift + 340);
    // (15-11-2026) un solo degradado (antes 32 franjas: se veían como RAYAS horizontales arriba)
    const shade = this.add.graphics().setDepth(-5).setAlpha(0);
    const sc = 0x050d22;
    shade.fillGradientStyle(sc, sc, sc, sc, 1, 1, 0, 0).fillRect(0, 0, this.scale.width, hTop);
    this.tweens.add({ targets: shade, alpha: 1, duration: 1400, ease: 'Sine.easeInOut' });
  }
  // ---------------------------------------------------------------- botones
  private buttons(W: number, y: number, bh: number) {
    const d = this.d as MatchEndData & MatchWheelData;
    const gap = 16;
    const bw = (W * (1 - RESULT_PANEL_SIDE_PADDING * 2) - gap) / 2;
    const x0 = W / 2 - (bw + gap) / 2;
    const x1 = W / 2 + (bw + gap) / 2;
    const matchKey = d.matchKey ?? 'Match';

    // un solo cambio de pantalla por overlay (un doble toque no abre dos ruletas ni arranca dos veces)
    let leaving = false;
    const leave = (rematch?: (menu: Phaser.Scene) => void) => {
      if (leaving) return;
      leaving = true;
      const gain = (d as MatchEndData & { _mastery?: MasteryGain | null })._mastery;
      const leveledUp = gain && masteryLevel(gain.after) > masteryLevel(gain.before);
      if (gain && leveledUp) this.registry.set('menu.masteryLevelUp', gain);
      else if (gain) {
        const progress = (this.registry.get('menu.masteryProgress') as MasteryGain[] | undefined) ?? [];
        this.registry.set('menu.masteryProgress', [...progress, gain]);
      }
      const bonus = d._tutWheel !== undefined;
      // (cambio 888, usuario: "gané y no se abrió la ruleta") la del tutorial se busca por su id: si mientras tanto llegó el perfil del servidor
      // (giro anticipado), su posición en la lista pudo cambiar y con el índice viejo no se encontraba (o salía otra, ya presentada)
      const tutIdx = bonus && d._tutWheelId ? getPlayer().wheel.bonusSpins.findIndex((sp) => sp.matchId === d._tutWheelId) : -1;
      const wheelIndex = tutIdx >= 0 ? tutIdx : d._tutWheel ?? d._wheel ?? -1;
      const spin = wheelIndex >= 0 ? wheelSpin(wheelIndex, bonus) : null;
      // (cambio 892) wheelNeedsPresent: el giro anticipado en el servidor la marcaba presentada y ya no se abría sola
      const presentWheel = !!spin && wheelNeedsPresent(wheelIndex, bonus) && (bonus || spin.matchId === d._matchId);
      if (rematch && !presentWheel && !leveledUp) {
        rematch(this);
        return;
      }
      if (rematch) this.registry.set('menu.afterRewards', rematch);
      const toMenu = (covered = false) => {
        resetMatchEnd(this.scene.get(matchKey));
        this.scene.stop(matchKey);
        if (covered) {
          this.scene.stop();
          this.scene.launch('Menu');
          this.scene.bringToTop(WheelScene.KEY);
          return;
        }
        this.scene.start(d.eventos ? 'Eventos' : 'Menu'); // (08-12-2026) EVENTOS: de vuelta a la lista de mapas
      };
      if (presentWheel) {
        if (bonus) markTutorialWheelPresented(wheelIndex);
        else markWheelPresented(wheelIndex);
        this.input.enabled = false;
        openWheel(this, wheelIndex, { bonus, onCovered: () => toMenu(true) });
        this.time.delayedCall(2500, () => {
          if (!this.scene.isActive(WheelScene.KEY)) toMenu();
        });
        return;
      }
      toMenu();
    };
    // Para avanzar en el tutorial 1v1 hay que ganar el partido.
    const tutRetry = !!d.tutorial && !d.win && !d.lan && !d.doubles;
    if (tutRetry) {
      const retry = arcadeButton(this, W / 2, y, bw, bh, 'REINTENTAR', () => {
        if (leaving) return;
        leaving = true;
        if (tutorialBetLevel(getPlayer().level, isDevMode())) startTutorialBet(this.registry);
        resetMatchEnd(this.scene.get(matchKey));
        this.scene.start(matchKey, { botName: d.botName, rivalLevel: d.rivalLevel, guide: d.guide });
      }, { palette: 'blue', shape: 'rounded' });
      retry.setAlpha(0).setY(y + 40);
      this.tweens.add({ targets: retry, alpha: 1, y, duration: 380, delay: 550, ease: 'Back.easeOut' });
      return;
    }
    const menuOnly = !!d.guide || (!!d.tutorial && !!d.noBet && !d.win);
    const cont = arcadeButton(this, menuOnly ? W / 2 : x0, y, bw, bh, 'CONTINUAR', () => leave(), { palette: 'yellow', noShadow: true, shape: 'rounded' });
    if (menuOnly) {
      cont.setAlpha(0).setY(y + 40);
      this.tweens.add({ targets: cont, alpha: 1, y, duration: 380, delay: 550, ease: 'Back.easeOut' });
      return;
    }
    // REVANCHA: misma lógica que ya existía (reiniciar el partido con el mismo rival).
    // En Ranked se vuelve a buscar partida con la misma apuesta (la entrada se paga de nuevo al empezar).
    const again = arcadeButton(this, x1, y, bw, bh, d.ranked ? 'OTRA DE LIGA' : d.lan ? 'OTRA PARTIDA' : d.eventos ? 'OTRA VEZ' : 'REVANCHA', () => leave((source) => {
      resetMatchEnd(source.scene.get(matchKey));
      if (d.eventos) {
        // (08-12-2026) EVENTOS: el mismo mapa otra vez, contra el mismo rival
        source.scene.start(matchKey, { botName: d.botName, rivalLevel: d.rivalLevel, rivalSkin: d.rivalSkin, eventos: d.eventos.map, ambiente: d.eventos.ambiente });
        return;
      }
      if (d.ranked) {
        source.scene.stop(matchKey);
        source.scene.start('Matchmaking', { ranked: { bet: d.ranked.bet ?? 1 } });
        return;
      }
      if (d.lan && d.doubles) {
        source.scene.stop(matchKey);
        source.scene.start('LanSearch', { mode: '2v2', fallback: { unranked: false, from: 'Menu', mode: '2v2' } });
        return;
      }
      if (d.lan) {
        // red: nueva búsqueda de rival (sin rival, se ofrece el BOT como siempre)
        source.scene.stop(matchKey);
        source.scene.start('LanSearch', { fallback: { unranked: true, from: 'Menu' } });
        return;
      }
      source.scene.start(matchKey, d.doubles ? { botName: d.botName, rivalLevel: d.rivalLevel, mode: '2v2', allyName: d.doubles.allyName, rival2Name: d.doubles.rival2Name, duo: d.doubles.duo } : { botName: d.botName, rivalLevel: d.rivalLevel, rivalSkin: d.rivalSkin, ...(d.botRank ? { botRank: d.botRank } : {}) });
    }), { palette: 'blue', shape: 'rounded' });
    for (const [b, delay] of [[cont, 550], [again, 620]] as const) {
      b.setAlpha(0).setY(y + 40);
      this.tweens.add({ targets: b, alpha: 1, y, duration: 380, delay, ease: 'Back.easeOut' });
    }
  }

  // ---------------------------------------------------------------- confeti (solo victoria)
  private confetti(W: number, H: number) {
    const colors = [GOLD, 0xff4f5e, NEON, 0x62d935, 0xffffff];
    for (let i = 0; i < 40; i++) {
      const r = this.add.rectangle(Phaser.Math.Between(0, W), Phaser.Math.Between(-H * 0.6, -20), Phaser.Math.Between(8, 14), Phaser.Math.Between(12, 20), Phaser.Utils.Array.GetRandom(colors));
      this.tweens.add({
        targets: r,
        y: H + 40,
        x: r.x + Phaser.Math.Between(-120, 120),
        angle: Phaser.Math.Between(-540, 540),
        duration: Phaser.Math.Between(2600, 4600),
        delay: Phaser.Math.Between(0, 1200),
        onComplete: () => r.destroy(),
      });
    }
  }
}
