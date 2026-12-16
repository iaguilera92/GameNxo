import Phaser from 'phaser';
import { queuePortraitLoads } from '../characters/portrait';
import { queueMascotaPerfil } from '../mascotas/mascotaArt';
import { getPlayer } from '../domain/playerStore';
import type { PlayerState } from '../domain/player';
import { equippedFrame } from '../domain/profileFrames';
import { completedMasteries } from '../domain/characterPassives';
import { FONT, restartOnResize, textStyle } from '../ui/theme';
import { UI, flatButton, stadiumBg } from '../ui/ui';
import { lookForSkin, playerLook } from '../objects/Character';
import { type DoublesSkins, doublesSkinsFor, rivalFor, skinById, tutorialRivalFor } from '../characters/catalog';
import { isTutorialMatch } from '../domain/tutorialMatch';
import { rivalLevelFor } from '../ai/BotProfile';
import { nextLocalBotNames } from '../ai/botNames';
import { getProfile } from '../logic/Profile';
import { queueAmbiente } from '../view/CourtView';
import { queueNxoSpriteLoads, registerNxoAnims, sheetsOf } from '../objects/NxoActor';
import type { SkinId } from '../characters/skins';
import { totalWins } from '../logic/Stats';
import { playMatchMusic, prepareMatchMusic, stopMatchMusic } from '../fx/matchMusic';
import { queueVersusDuoArt, showVersus as showVersusScreen } from '../ui/VersusScreen';
import { afterSceneLoad } from '../ui/sceneLoad';
import { enterRanked, newMatchId, rankedView } from '../logic/Ranked';
import { LEAGUE_ORDER } from '../domain/rankedConfig';
import { preloadRankBadges } from '../ui/RankBadge';
import { doublesFill, rankedSearchPanel } from '../ui/searchPanel';
import { doublesSearchPanelNow, league2v2Id } from '../ui/PlayEntry2v2';
import { preloadSearchTimer, searchTimer, styleSearchTitle } from '../ui/searchTimer';
import { searchSpinner } from '../ui/searchSpinner';
import { startIntroMusic, stopIntroMusic } from '../fx/introMusic';
import { MAX_LEVEL } from '../config';
import { isDevMode } from '../domain/devMode';
import { eventoMap, type EventoMapId } from '../domain/eventosConfig';
import { type BotRankId, botRankDef, rollBotRank } from '../ai/botProduction';
import { SINGLES_SEARCH_MS } from '../net/config';
import { guidedStep, type GuidedMatch } from '../domain/tutorial';
import { tutorialStakes } from '../domain/tutorialMatch';
import { startTutorialBet } from '../logic/tutorialBet';
import { STREAK_LEVEL } from './MatchEndScene';

const charName = (id: string) => skinById(id as SkinId).name.toUpperCase();

/** "Buscando partida..." (presentación competitiva) y pantalla VS antes del partido. */
export class MatchmakingScene extends Phaser.Scene {
  /** partida Ranked: apuesta elegida (la entrada se paga al empezar el partido, no al buscar) */
  private rankedBet: number | null = null;

  constructor() {
    super('Matchmaking');
  }

  /** escena desde la que se pidió la partida (CANCELAR / error vuelven ahí) */
  private from = 'Menu';

  /** AMISTOSO: sin monedas para la entrada; rival de Ranked igual, sin apuesta (EXP y ruleta sí) */
  private unranked = false;

  /** viene de una búsqueda ONLINE que ya se agotó (LanSearchScene): pasa directo a la pantalla VS, sin buscar otra vez */
  private skipSearch = false;

  /** (21-11-2026) 2v2 contra bots: tú + 1 aliado BOT contra 2 rivales BOT (sin Ranked ni red) */
  private doubles = false;
  private botName = 'Rival';
  private allyName = 'Aliado';
  private rival2Name = 'Rival 2';
  /** (25-11-2026) personajes del 2v2 (compañero y los dos rivales) */
  private duo: DoublesSkins = { ally: 'mai', rival1: 'mai', rival2: 'nxo' };
  /** (25-11-2026) rival del 1v1 al azar (modo desarrollo); null = el de siempre */
  private devRival: SkinId | null = null;
  private guide?: GuidedMatch;

  /** (03-12-2026, usuario) APUESTA DEL TUTORIAL (niveles 10 a 19): 100 → 200, búsqueda como la real y un bot con nombre de jugador */
  private tutBet = false;

  /** (03-12-2026) nivel 11: el partido 2v2 de la guía (TENDRÁS UN COMPAÑERO al empezar) */
  private intro2v2 = false;
  init(data?: { ranked?: { bet: number }; unranked?: boolean; from?: string; skipSearch?: boolean; mode?: '2v2'; guide?: GuidedMatch; tutorialBet?: boolean; intro2v2?: boolean; eventos?: EventoMapId }) {
    // (08-12-2026, usuario) EVENTOS: 1v1 contra el bot directo al VS, en el ambiente del mapa (sin búsqueda ni apuesta)
    this.evMap = !data?.mode ? eventoMap(data?.eventos)?.id ?? null : null;
    this.guide = data?.guide;
    // (03-12-2026, usuario) también si se entra al 2v2 por otro camino mientras la guía del nivel 11 sigue pendiente
    const pl = getPlayer();
    this.intro2v2 = data?.mode === '2v2' && (!!data?.intro2v2 || guidedStep(pl.level, pl.tutorial) === 'l11');
    this.tutBet = !!data?.tutorialBet && !data?.mode;
    this.doubles = data?.mode === '2v2';
    {
      // (25-11-2026, usuario) 2v2: compañero y rivales, tres personajes distintos al azar (doublesSkinsFor); se pasan al partido
      const { skin, name } = getProfile();
      this.duo = doublesSkinsFor(skin);
      // TEMPORAL: en modo desarrollo, usar NXO como rival 1v1 para revisar su sprite; después se restaura el sorteo.
      this.devRival = !this.doubles && isDevMode() ? 'nxo' : null;
      if (this.guide || this.intro2v2) {
        this.botName = charName(this.rival1Skin());
        this.allyName = charName(this.duo.ally);
        this.rival2Name = charName(this.duo.rival2);
      } else if (this.doubles) {
        [this.botName, this.allyName, this.rival2Name] = nextLocalBotNames(3, name);
      } else {
        [this.botName] = nextLocalBotNames(1, name);
      }
    }
    this.skipSearch = !!data?.skipSearch || !!this.evMap;
    // (09-12-2026, usuario) modo desarrollo, 1v1 contra el bot fuera del tutorial: nivel del bot por sus victorias (ai/botProduction.ts ranks)
    this.botRank = isDevMode() && !this.doubles && !this.guide && !this.tutBet ? rollBotRank() : null;
    this.rankedBet = data?.ranked?.bet ?? null;
    this.unranked = !this.rankedBet && !!data?.unranked;
    this.from = data?.from ?? 'Menu';
  }

  /** se va al partido (la música del VS sigue); si no, al salir se para */
  private toMatch = false;
  /** (09-12-2026) nivel del bot sorteado (null = el de siempre) */
  private botRank: BotRankId | null = null;
  /** (08-12-2026) mapa de EVENTOS del partido (null = partido normal) */
  private evMap: EventoMapId | null = null;
  /** ambiente del próximo partido (elegido al empezar la búsqueda para cargar ya su música) */
  private ambiente = '';

  /** Vuelve a donde se pidió la partida (Menú o Ranked). */
  private back(toast?: string) {
    this.scene.start(this.from, toast ? { toast } : undefined);
  }

  preload() {
    queuePortraitLoads(this.load); // (09-12-2026, memoria) el partido libera los retratos que no usa: se vuelven a pedir aquí (pantalla VS)
    queueMascotaPerfil(this.load, getPlayer().equipped.mascota);
    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
    if (this.rankedBet || this.unranked) preloadRankBadges(this.load, [rankedView().league]);
    preloadSearchTimer(this.load);
    if (this.doubles) preloadRankBadges(this.load, [league2v2Id()], true); // (21-11-2026) emblema de tu LIGA 2V2 en la búsqueda
  }

  create() {
    registerNxoAnims(this);
    const W = this.scale.width;
    const H = this.scale.height;
    restartOnResize(this, () => !this.toMatch);
    startIntroMusic(this); // la música del menú SIGUE durante la búsqueda (se corta al salir el VS); si no sonaba, arranca
    this.cameras.main.fadeIn(200, 0, 0, 0);
    stadiumBg(this, 0.55);
    // ambiente del próximo partido elegido ya: su música se carga mientras se busca y suena desde el VS
    this.toMatch = false;
    this.load.maxParallelDownloads = 3;
    if (this.doubles) {
      queueVersusDuoArt(this, [getProfile().skin, this.duo.ally, this.duo.rival1, this.duo.rival2]);
    } else {
      this.queueMatchSprites();
    }
    this.ambiente = prepareMatchMusic(this, this.doubles);
    // (14-12-2026, usuario) la Liga Bronce ya no fuerza su mapa (club): sale el del sorteo, como en las demás ligas
    if (!this.doubles && (this.rankedBet || this.unranked) && rankedView().league === 'diamond') this.ambiente = 'ambiente-diamante';
    if (this.evMap) this.ambiente = eventoMap(this.evMap)?.ambiente ?? this.ambiente;
    // (25-11-2026) y su imagen, mientras se busca (el partido ya la encuentra cargada)
    queueAmbiente(this.load, this.ambiente);
    if (!this.load.isLoading()) this.load.start();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (!this.toMatch) stopMatchMusic(this); // vuelta atrás / sin monedas: la música no sigue sonando
    });

    // El tutorial guiado y la búsqueda online ya agotada pasan directo al VS.
    if (this.skipSearch) {
      this.showWhenVersusReady(this.botName);
      return;
    }

    const searching = this.add.container(W / 2, H * 0.44);

    // anillo de escaneo con la pelota en el centro (ui/searchSpinner.ts; el mismo que la búsqueda online)
    searchSpinner(this, searching, W, H);

    // Ranked: contador arriba del título y sin subtítulo (la liga ya se ve arriba)
    // (20-11-2026, usuario) el 2v2 se presenta como la búsqueda con apuesta (sus MONEDAS 2V2) y cuenta los jugadores n/4
    const rk = !!this.rankedBet || this.unranked || this.doubles || this.tutBet;
    const label = this.add
      .text(0, rk ? 216 : 150, rk ? 'BUSCANDO RIVAL' : 'BUSCANDO PARTIDA', { fontFamily: FONT, fontSize: '40px', color: UI.text })
      .setOrigin(0.5)
      .setLetterSpacing(2);
    const sub = this.add
      .text(0, 196, 'Conectando con un rival…', textStyle(22, UI.textDim))
      .setOrigin(0.5);
    if (rk) sub.setVisible(false);
    // (21-11-2026) placa con cronómetro (assets/buscando/contador.webp) y el tiempo encima
    const timer = searchTimer(this, searching, 0, rk ? 142 : 244, 200);
    searching.add([label, sub]);
    styleSearchTitle(this, searching, label); // (21-11-2026) título con el estilo del mockup
    this.tweens.add({ targets: sub, alpha: { from: 0.4, to: 1 }, duration: 900, yoyo: true, repeat: -1 });

    let secs = 0;
    const clock = this.time.addEvent({ delay: 1000, loop: true, callback: () => timer.setText(`0:${String(++secs).padStart(2, '0')}`) });

    const cancel = flatButton(this, W / 2, H * 0.84, 300, 86, 'CANCELAR', () => this.back(), { fontSize: 34 }); // (21-11-2026, usuario) CANCELAR más grande

    const wait = this.doubles ? Phaser.Math.Between(1800, 3000) : SINGLES_SEARCH_MS;
    const fill = this.doubles ? doublesFill(this, label, wait) : null;
    const ranked = this.doubles ? doublesSearchPanelNow(this, this.intro2v2) : rk ? rankedSearchPanel(this, { bet: this.rankedBet, unranked: this.unranked, stakes: this.tutBet ? tutorialStakes(getPlayer().coins) : undefined }, () => { found.paused = true; clock.paused = true; }, () => { found.paused = false; clock.paused = false; }) : null;
    const found = this.time.delayedCall(wait, () => {
      fill?.full(); // 2v2: el compañero bot completa la partida (4/4)
      clock.remove();
      cancel.destroy();
      this.showWhenVersusReady(this.botName, () => {
        if (ranked) this.tweens.add({ targets: ranked, alpha: 0, duration: 220, onComplete: () => ranked.forEach((o) => o.destroy()) });
        this.tweens.add({ targets: searching, alpha: 0, scale: 0.85, duration: 220, onComplete: () => searching.destroy() });
      });
    });
  }

  // ---------------------------------------------------------------- VS
  private queueMatchSprites() {
    const me = getProfile().skin;
    queueNxoSpriteLoads(this.load, sheetsOf([[me, 'back'], [me, 'front'], [this.rival1Skin(), 'front'], ...(this.doubles ? [[this.duo.ally, 'back'], [this.duo.rival2, 'front']] as [string, 'back' | 'front'][] : [])]));
  }

  private showWhenVersusReady(botName: string, dismissSearch?: () => void) {
    const show = () => {
      dismissSearch?.();
      this.showVersus(botName);
    };
    if (this.doubles) afterSceneLoad(this, show);
    else show();
  }

  private showVersus(botName: string) {
    stopIntroMusic(this, 400); // sale el VS: la música de la búsqueda se apaga de a poco
    const p = getProfile();
    // nivel REAL del rival: cerca del tuyo; define su dificultad (src/ai/BotProfile.ts). En Ranked sube con la liga.
    // (25-11-2026, usuario) en el tutorial (bajo el nivel 20) la VS no muestra las victorias de nadie
    const tutorial = !isDevMode() && p.level < MAX_LEVEL;
    // Los amistosos del tutorial no deben heredar la liga local (por ejemplo Oro) para escalar al bot.
    const tier = tutorial ? 0 : (this.rankedBet || this.unranked ? LEAGUE_ORDER.indexOf(rankedView().league) : 0);
    const rivalLevel = Math.min(MAX_LEVEL, rivalLevelFor(p.level) + tier * 2);
    const masteredCharacters = tutorial ? undefined : completedMasteries(getPlayer().mastery);
    showVersusScreen(
      this,
      { name: this.doubles ? `${p.name} + ${this.allyName}` : p.name, level: p.level, look: playerLook(p.skin), portraitSkin: p.skin as SkinId, mascota: getPlayer().equipped.mascota, wins: tutorial ? undefined : totalWins(), masteredCharacters, streak: p.level >= STREAK_LEVEL ? (getPlayer() as PlayerState).ranked.total.streak : 0, color: p.color, frame: tutorial ? null : equippedFrame(getPlayer() as PlayerState), league: !tutorial && !this.doubles && (this.rankedBet || this.unranked) ? rankedView().league : null }, // (15-12-2026) LIGA: tu insignia
      {
        name: botName,
        level: rivalLevel,
        hideLevel: tutorial, // (26-11-2026, usuario) en el tutorial no se muestra el nivel del bot
        look: lookForSkin(this.rival1Skin(), 'front', p.skin),
        portraitSkin: this.rival1Skin(),
        // el rival simulado también lleva victorias (proporcionales a su nivel), como un jugador real
        // (09-12-2026, usuario) con el nivel sorteado, sus victorias dicen qué tan bueno es (élite +100, bueno +50, normal menos de 25)
        wins: tutorial ? undefined : this.botRank ? Phaser.Math.Between(botRankDef(this.botRank)!.wins[0], botRankDef(this.botRank)!.wins[1]) : Math.round(rivalLevel * Phaser.Math.FloatBetween(2, 5)),
        // en la Liga el rival simulado también luce un marco (de su liga o de una anterior; a veces ninguno), como un jugador real
        frame: !tutorial && tier >= 0 && (this.rankedBet || this.unranked) && Math.random() < 0.75 ? LEAGUE_ORDER[Phaser.Math.Between(0, tier)] : null,
        // (15-12-2026, usuario) partido de LIGA: el bot es de TU liga (su insignia junto a su placa)
        league: !tutorial && !this.doubles && (this.rankedBet || this.unranked) ? rankedView().league : null,
      },
      // (19-11-2026) 2v2: abajo, tú y tu aliado (el otro personaje, como en el partido: rivalFor) en su entrada
      // arriba, los 2 rivales con los mismos personajes que en el partido (el 1.º: rivalFor; el 2.º: el tuyo)
      this.doubles
        ? {
            mySkin: p.skin,
            mateSkin: this.duo.ally,
            rivals: [this.duo.rival1, this.duo.rival2],
            // (19-11-2026, usuario) una card por persona: tú, tu aliado y los 2 rivales (bots)
            cards: {
              me: { name: p.name, level: p.level, look: playerLook(p.skin), masteredCharacters },
              mate: { name: this.allyName, level: p.level, look: lookForSkin(this.duo.ally, 'front', p.skin) },
              rival1: { name: botName, level: rivalLevel, look: lookForSkin(this.duo.rival1, 'front', p.skin) },
              rival2: { name: this.rival2Name, level: rivalLevel, look: lookForSkin(this.duo.rival2, 'front', p.skin) },
            },
          }
        : undefined,
    );
    if (this.doubles) this.queueMatchSprites();
    if (!this.load.isLoading()) this.load.start();
    // 1 s después del sonido del VS entra la música de la cancha (sigue sonando en el partido)
    this.time.delayedCall(1000, () => playMatchMusic(this, this.ambiente));

    // transición al partido
    this.time.delayedCall(2700 + (this.doubles ? 200 : 0), () => {
      afterSceneLoad(this, () => this.goToMatch(botName, rivalLevel));
    });
  }

  private goToMatch(botName: string, rivalLevel: number) {
    if (this.rankedBet) {
      const res = enterRanked(newMatchId(), this.rankedBet);
      if (!res.ok) return this.back(res.error === 'not_enough_coins' ? 'No te alcanzan las monedas' : 'No se pudo entrar a la Liga');
    }
    if (this.tutBet) startTutorialBet(this.registry);
    this.toMatch = true;
    const match = { botName, rivalLevel, ambiente: this.ambiente, cover: this.scene.key };
    this.scene.launch('Match', this.doubles
      ? { ...match, mode: '2v2', allyName: this.allyName, rival2Name: this.rival2Name, duo: this.duo, intro2v2: this.intro2v2 }
      : { ...match, rivalSkin: this.rival1Skin(), guide: this.guide, ...(this.evMap ? { eventos: this.evMap } : {}), ...(this.botRank ? { botRank: this.botRank } : {}) });
    this.scene.bringToTop();
  }

  /** (25-11-2026, usuario) el personaje del rival 1: en el tutorial (1v1 contra el bot) intercalado por nivel (tutorialRivalFor), si no rivalFor */
  private rival1Skin() {
    const p = getPlayer();
    const skin = getProfile().skin;
    if (this.doubles) return this.duo.rival1;
    if (this.devRival) return this.devRival;
    return isTutorialMatch(p.level, isDevMode(), false) ? tutorialRivalFor(skin, p.level) : rivalFor(skin);
  }
}
