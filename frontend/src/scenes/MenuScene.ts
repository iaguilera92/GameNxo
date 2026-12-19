import Phaser from 'phaser';
import { playOp } from '../net/gameOps';
import { topUpTutorialShopCash } from '../domain/operations';
import { C, FONT, restartOnResize, textStyle } from '../ui/theme';
import { Character, playerLook } from '../objects/Character';
import { getProfile, levelProgress } from '../logic/Profile';
import { makeHeroTurnable } from '../ui/heroTurn';
import { queueNxoSpriteLoads, registerNxoAnims, releaseCharacterSprites, sheetsOf } from '../objects/NxoActor';
import { releaseAmbientes } from '../view/CourtView';
import { addPortrait, portraitDef, queuePortraitLoads } from '../characters/portrait';
import { addPetIdle, addPetShadow, placePetBeside, queueMascotaPerfil, queueMascotaQuieto } from '../mascotas/mascotaArt';
import { applyCharColor } from '../fx/CharColorFx';
import type { SkinId } from '../characters/skins';
import { roundedPoly } from '../ui/shapes';
import { RankBadge, preloadRankBadges } from '../ui/RankBadge';
import { rankDef } from '../domain/ranks';
import { arcadeButton, modeBand, modeShape } from '../ui/modeButtons';
import { chestStatus } from '../domain/chest';
import { gameClock } from '../domain/timeSource';
import { isDevMode } from '../domain/devMode';
import { EVENTOS } from '../domain/eventosConfig';
import { maybeShowTutorial } from '../ui/TutorialDialog';
import { BET_2V2_LEVEL, DOUBLES_LEVEL, GUIDE, guidedStep } from '../domain/tutorial';
import { tutorialBetLevel } from '../domain/tutorialMatch';
import { dropTutorialBet } from '../logic/tutorialBet';
import { grantTutorialGifts, markTutorialSeen } from '../domain/operations';
import { guideFocus } from '../ui/guideFocus';
import { fitText } from '../ui/fitText';
import { myLeague, myPosition, rankedState, rankedView, riskModeStatus, riskUsedThisWeek, syncRanked, syncRiskMode, activateRiskMode, devActivateRisk, shopGiftStatus, type RiskActivateError } from '../logic/Ranked';
import { formatRiskLeft } from '../domain/riskMode';
import { dailyLoginButton } from '../ui/DailyLoginButton';
import { friendsButton } from '../ui/FriendsButton';
import { globalRankingButton } from '../ui/GlobalRanking';
import { leagueView2v2 } from '../logic/League2v2';
import { doublesPlayButton, league2v2Id, openDoublesDialog } from '../ui/PlayEntry2v2';
import { FRIEND_GIFT_EVENT, FRIENDS_CLOSED_EVENT, friendsRepository, isFriendsDialogOpen, openFriendsDialog, teachFriendsDialog } from '../ui/FriendsDialog';
import { myFriendTag } from '../net/friendsApi';
import { friendGiftButton } from '../ui/FriendGiftButton';
import { challengeFriend, duelWatch } from '../ui/DuelDialogs';
import { COINS_2V2 } from '../domain/coins2v2';
import { drawProfileFrame, openProfileDialog } from '../ui/ProfileDialog';
import { equippedFrame, equippedFrame2v2 } from '../domain/profileFrames';
import { addProfileFrameArt, queueProfileFrameArt } from '../ui/profileFrameArt';
import { chestButton } from '../ui/ChestButton';
import { loadBet, rankedPlayButton } from '../ui/PlayEntry';
import { RANKED, matchStakes } from '../domain/rankedConfig';
import { serverUrl, setOnlineMode } from '../net/config';
import { MAX_LEVEL } from '../config';
import { commit, getPlayer, onPlayerChange } from '../domain/playerStore';
import { restoreTutorialSkin } from '../domain/tutorialSkinSwap';
import { DailyWheels } from '../ui/DailyWheels';
import { showSettings } from '../ui/SettingsDialog';
import { BP_TIERS, bpClaimable, bpLevel, syncSeason } from '../domain/battlePass';
import { bpSeasonInfo } from '../domain/battlePassConfig';
import { UNLOCK_LEVEL, isUnlocked } from '../domain/unlocks';
import { totalPlayed } from '../logic/Stats';
import type { PlayerState } from '../domain/player';
import { WheelScene, openWheel, whenWheelReady } from './WheelScene';
import { MasteryScene, type MasteryGain } from './MasteryScene';
import { masteryLevel, masteryProgress, passiveOf } from '../domain/characterPassives';
import { starPowerRim } from '../fx/starPowerFx';
import { drawPassiveIcon } from '../ui/passiveInfo';
import { chestImage } from '../ui/wheelArt';
import { uiSound } from '../fx/uiSound';
import { sfx } from '../fx/sfx';
import { startIntroMusic } from '../fx/introMusic';
import { markTutorialWheelPresented, prefetchWheels, syncWheels, tutorialWheelToPresent, unclaimedTutorialWheel } from '../logic/Wheels';

/** (25-11-2026, usuario) nivel desde el que se ve el botón DIARIO (premio por iniciar sesión) */
const DAILY_LOGIN_LEVEL = 3;
/** Desde aquí se libera permanentemente la fila de ruletas diarias. */
const DAILY_WHEELS_UNLOCK_LEVEL = 12;
/** ancho máximo del número en los contadores (entre el icono y el botón +) */
/** ancho de los contadores de monedas / dinero y del texto de su cifra */
const COUNTER_W = 172;
const COUNTER_TEXT_W = 92;
/**
 * alto de la card del perfil (y de la fila de arriba: perfil · monedas · dinero · ajustes). 16-11-2026: 96 → 118 para separar 3 contadores;
 * 21-11-2026: las monedas de la LIGA bajan a la fila del PASE y el perfil queda del mismo alto que el botón de ajustes (100)
 */
const PROFILE_H = 100;
/** fin del widget del PASE (y 58 + perfil + 12 + 76): nada de los botones laterales sube más */
/** alto de las cards del PASE y de la LIGA (21-11-2026, usuario: 76 -> 88) */
const PASS_H = 88;
const PASS_BOTTOM = 58 + PROFILE_H + 12 + PASS_H;
const LEAGUE_TAB_H = 30;
/** alto de cada contador: la columna de 2 (MONEDAS · DINERO) cabe en el alto de la card del perfil, con aire entre ellos */
const COUNTER_H = 40;
const COUNTER_GAP = 10;
const COUNTER_TOP = (PROFILE_H - COUNTER_H * 2 - COUNTER_GAP) / 2;
const COUNTER_STEP = COUNTER_H + COUNTER_GAP;


/**
 * Menú principal (vertical) estilo app de juego:
 *   barra de perfil (avatar + nivel + XP) · monedas/gemas · ajustes
 *   personaje grande al centro
 *   accesos laterales (Personaje, Tienda)
 *   botón JUGAR
 *   barra inferior (Ranking · Inicio · Eventos)
 * Monedas, gemas, tienda, ranking y eventos son visuales por ahora (sin lógica).
 */
/** Alto visible del personaje del menú (px) y desplazamiento a la derecha del centro. */
const HERO_H = 760;
const HERO_SHIFT_X = 112;
const BG_ZOOM = 1.12;

/**
 * Barra inferior en imagen (public/assets/barra-inicio.webp). `box` = contenido visible en píxeles
 * de la imagen (sin el margen transparente); `split` = límites entre las 3 pestañas (0..1).
 * Si la imagen no existe se dibuja la barra vectorial de antes.
 */
/** Nivel en que aparece el ranking global. */
const GLOBAL_CARD_LEVEL = 15;
/** (26-11-2026, usuario) TIENDA y AMIGOS en el menú desde este nivel */
const SHOP_LEVEL = 5;
/** MODO RIESGO x2: pulsación más corta que esto = toque (abre la explicación); mantener RISK_HOLD_MS = activarlo */
const RISK_TAP_MS = 280;
// (20-11-2026, usuario) el anillo se llena en 2 s, lo mismo que suena modo-riesgo.mp3 (antes 3 s en total)
const RISK_FILL_MS = 2000;
const RISK_HOLD_MS = RISK_TAP_MS + RISK_FILL_MS;
const RISK_LEVEL = 20;
const RISK_MSG: Record<RiskActivateError, string> = {
  offline: 'Necesitas conexión para activar el MODO RIESGO',
  not_monday: 'El MODO RIESGO solo se activa los lunes',
  already_used: 'Ya usaste el MODO RIESGO esta semana',
  active: 'El MODO RIESGO ya está activo',
  unknown: 'No se pudo activar el MODO RIESGO',
};
const NAV = {
  key: 'nav-home',
  file: 'assets/barra-inicio.webp',
  w: 2172,
  h: 724,
  box: { x0: 46, y0: 170, x1: 2124, y1: 540 },
  split: [0.33, 0.67] as [number, number],
  side: 6, // margen lateral en pantalla
  bottom: 26, // margen inferior en pantalla
};

export class MenuScene extends Phaser.Scene {
  private guideOverlay?: Phaser.GameObjects.Container;
  private guideRects?: Partial<Record<'defensive' | 'profile' | 'daily' | 'pass' | 'shop' | 'friends', { x: number; y: number; w: number; h: number }>>;

  /** (26-11-2026, usuario) ¿ya se abre la TIENDA? (nivel 5; antes, aviso) */
  /** (26-11-2026, usuario) la card del PASE se ve desde que ganas el primer partido (en el nivel 5 se explica con su guía) */
  private passVisible() {
    const p = getPlayer();
    return isDevMode() || p.level >= UNLOCK_LEVEL.pass || p.level > 1 || !!p.tutorial?.includes(GUIDE.firstMatch);
  }
  /** (08-12-2026) nivel 11: el efecto de desbloqueo del botón 2v2 ya salió en este menú */
  private l11IntroDone = false;
  /** (18-12-2026, usuario) al tocar TIENDA con el tutorial del nivel 5 pendiente y menos dinero que el DEFENSIVO (20), se le completa: sin él no seguiría */
  private tutorialShopCash() {
    if (isDevMode()) return;
    const p = getPlayer();
    const r = topUpTutorialShopCash(p);
    if (r.ok && r.state !== p) playOp('tutorial.dinero', []);
  }
  private shopOpen() {
    if (isDevMode() || getPlayer().level >= SHOP_LEVEL) {
      this.tutorialShopCash();
      return true;
    }
    this.toast(`La TIENDA se abre en el nivel ${SHOP_LEVEL}`);
    return false;
  }
  /** (26-11-2026) se está abriendo una ruleta del tutorial pendiente (la guía espera) */
  private pendingWheelOpening = false;
  /** (cambio 879, usuario) hasta cuándo se ve la BIENVENIDA del nivel 1: la guía (EMPECEMOS EL TUTORIAL) sale después, no a la vez */
  private welcomeUntil = 0;
  /** (cambio 886) capa que bloquea los toques del menú entre la bienvenida y la guía */
  private welcomeBlock?: Phaser.GameObjects.Zone;
  /**
   * (18-12-2026, usuario: "hay un salto entre BIENVENIDO y EMPECEMOS EL TUTORIAL: se cierra y abre la app") la bienvenida del nivel 1 está en curso (o su
   * capa de toques aún no se quitó). main.ts NO reinicia el menú por un perfil que llegó del servidor mientras tanto: el reinicio cortaba la
   * bienvenida (y lo que se hubiera abierto, como AJUSTES) y la guía salía de golpe.
   */
  isWelcoming(): boolean {
    return !!this.welcomeBlock || this.welcomeUntil > this.time.now;
  }
  refreshGuide() {
    if (this.rewardsBusy) return;
    const wait = this.welcomeUntil - this.time.now;
    if (wait > 0) {
      this.time.delayedCall(wait + 30, () => this.sys.isActive() && this.refreshGuide());
      return;
    }
    // (cambio 886) la guía ya se dibuja (o no hay): se quita el bloqueo de toques de la bienvenida
    this.welcomeBlock?.destroy();
    this.welcomeBlock = undefined;
    this.guideOverlay?.destroy();
    this.guideOverlay = undefined;
    this.gearBtn?.setDepth(0);
    if (isDevMode() || !this.guideRects) return;
    const p = getPlayer();
    const step = guidedStep(p.level, p.tutorial);
    if (!step) return;
    // (26-11-2026, usuario) antes de la TIENDA (nivel 5): si queda una ruleta del tutorial sin cobrar, se abre para cobrarla primero
    if ((step === 'pass' || step === 'shop') && !this.pendingWheelOpening) {
      const iw = unclaimedTutorialWheel();
      if (iw >= 0) {
        this.pendingWheelOpening = true;
        this.setRewardsBusy(true);
        markTutorialWheelPresented(iw);
        this.time.delayedCall(400, () => {
          openWheel(this, iw, { bonus: true });
          whenWheelReady(this, (w) => w.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.time.delayedCall(300, () => {
            this.pendingWheelOpening = false;
            if (this.sys.isActive()) this.refreshGuide();
          })));
        });
        return;
      }
    }
    const toCustomize = step === 'defensive' || step === 'special' || step === 'ulti' || step === 'zone' || step === 'charge';
    const target = toCustomize ? this.guideRects.defensive : step === 'profile' ? this.guideRects.profile : step === 'daily' ? this.guideRects.daily : step === 'pass' ? this.guideRects.pass : step === 'shop' ? this.guideRects.shop : step === 'friends' ? this.guideRects.friends : step === 'doubles' || step === 'l11' ? this.modeRects[1] : this.modeRects[0];
    if (!target) return;
    // (08-12-2026, usuario) nivel 11: UNA sola instrucción (antes ¡2v2 DESBLOQUEADO!, ¡VAMOS AL 2v2! y TOCA PARA BUSCAR PARTIDO): el paso 'doubles' se
    // da por visto al momento y sale directo la del partido guiado, con el título ¡2v2 DESBLOQUEADO!, TOCA PARA JUGAR y la mano
    if (step === 'doubles') {
      commit((s) => markTutorialSeen(s, GUIDE.doubles));
      this.refreshGuide();
      return;
    }
    const l11First = step === 'l11' && !this.l11IntroDone;
    if (step === 'l11') this.l11IntroDone = true;
    const labels = { l11: '¡2v2 DESBLOQUEADO!', play: 'EMPECEMOS EL TUTORIAL', defensive: 'TOCA PERSONAJE', profile: 'TOCA TU PERFIL', spin: 'TOCA PARA CONTINUAR', daily: 'ABRE TU PREMIO DIARIO', l3: 'TOCA PARA CONTINUAR', special: '¡ESPECIAL DESBLOQUEADO!', ulti: '¡ULTI DESBLOQUEADA!', zone: '¡ZONA DESBLOQUEADA!', l6: 'TOCA PARA CONTINUAR', l7: 'TOCA PARA CONTINUAR', l4: 'TOCA PARA CONTINUAR', pass: 'COBRA TUS PREMIOS DEL PASE', shop: 'ABRE LA TIENDA', friends: 'YA PUEDES JUGAR CON TUS AMIGOS', doubles: '¡2v2 DESBLOQUEADO!', charge: '¡DISEÑOS DE CARGA DISPONIBLES!', bet: '¡APOSTAR!' };
    const focus = step === 'play' || step === 'bet' ? { ...target, h: target.h + 24 } : target;
    // (03-12-2026, usuario) nivel 10: JUGAR con APOSTAR grande en amarillo y la explicación en blanco debajo
    this.guideOverlay = guideFocus(this, focus, labels[step], {
      centerText: toCustomize || step === 'daily' || step === 'shop' || step === 'friends' || step === 'bet' || step === 'l11', // (25-11-2026, usuario) centrado: no choca con el personaje ni la mano
      ...(step === 'bet' ? { big: true, sub: 'Si ganas recibes monedas', subSize: 32, textUp: 18 } : {}), // (04-12-2026, usuario) un poco más arriba y la explicación más grande (menos que APOSTAR)
      ...(step === 'l11' ? { big: true, sub: 'Toca para jugar', subSize: 32, textUp: 18 } : {}),
      ...(step === 'play' ? { textSize: 40, textColor: '#ffffff' } : step === 'daily' ? { textSize: 40 } : step === 'defensive' ? { textSize: 40 } : step === 'shop' ? { textSize: 48, textUp: 14, textDy: -14 } : {}), // (10-12-2026) inicio del tutorial más visible; (09-12-2026) diario y tienda
    });
    if (l11First) this.time.delayedCall(350, () => this.sys.isActive() && this.profileEquipFx(target, this.doublesSmallBtn ?? undefined)); // el efecto de desbloqueo sobre el botón
    // (26-11-2026, usuario) AMIGOS aún no está listo: solo se avisa (3 s) y la guía sigue
    if (step === 'friends') {
      const finish = () => {
        if (!this.sys.isActive() || guidedStep(getPlayer().level, getPlayer().tutorial) !== 'friends') return;
        // (27-11-2026, usuario) con la ventana de AMIGOS abierta, ¡LISTOS PARA CONTINUAR! sale DESPUÉS de cerrarla (no encima)
        if (isFriendsDialogOpen()) {
          this.events.once(FRIENDS_CLOSED_EVENT, () => this.time.delayedCall(250, finish));
          return;
        }
        commit((s) => markTutorialSeen(s, GUIDE.friends));
        this.refreshGuide();
        // (08-12-2026, usuario) sin ¡LISTOS PARA CONTINUAR! después de la ventana de AMIGOS
      };
      // (08-12-2026, usuario) la ventana de AMIGOS se explica al abrirla (y la mano va a la X); la guía sigue al CERRARLA
      teachFriendsDialog(true);
      this.events.once(FRIENDS_CLOSED_EVENT, () => this.time.delayedCall(250, finish));
    }
    // (25-11-2026, usuario) AJUSTES sigue disponible durante la guía (ahí irá INICIAR SESIÓN): por encima del oscurecido, sin mano ni animación
    this.gearBtn?.setDepth(8101);
  }
  /** el cuadro del perfil (arriba): destino del NIVEL N al abrir la app */
  private profileCardObj?: Phaser.GameObjects.Container;

  /**
   * (25-11-2026, usuario) AL ABRIR LA APP (primera vez que se entra al menú en esta sesión; tutorial, sin modo desarrollo): todo oscuro y "NIVEL N"
   * grande en el centro; vuela al cuadro del perfil y el cuadro hace el efecto de EQUIPADO (destello, borde dorado, anillo, chispas y vibra).
   * No sale en la primera entrada de una cuenta nueva (allí está la bienvenida). true = se muestra (y llama a `done` al terminar).
   */
  private sessionLevelIntro(done: () => void): boolean {
    const first = !this.registry.get('session.levelIntro');
    this.registry.set('session.levelIntro', true);
    const pl = getPlayer();
    const r = this.guideRects?.profile;
    if (!first || isDevMode() || pl.level >= MAX_LEVEL || !pl.tutorial?.includes(GUIDE.welcome) || !r || !this.profileCardObj) return false;
    const W = this.scale.width;
    const H = this.scale.height;
    const dim = this.add.rectangle(0, 0, W, H, 0x02060f, 0.75).setOrigin(0).setDepth(9000).setAlpha(0).setInteractive();
    const t = this.add.text(W / 2, H * 0.45, 'NIVEL ' + pl.level, { ...textStyle(84, '#ffd23f'), stroke: '#2a1600', strokeThickness: 10 }).setOrigin(0.5).setDepth(9001).setScale(0.3).setAlpha(0);
    this.tweens.add({ targets: dim, alpha: 1, duration: 250 });
    this.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 420, ease: 'Back.easeOut' });
    this.time.delayedCall(1300, () => {
      if (!t.active) return;
      this.tweens.add({ targets: t, x: r.x, y: r.y, scale: 0.22, duration: 600, ease: 'Cubic.easeIn', onComplete: () => {
        t.destroy();
        // (25-11-2026, usuario) el cuadro del perfil (con su contenido) se ve sobre el oscurecido 1 s más antes de volver
        const card = this.profileCardObj;
        const d0 = card?.depth ?? 0;
        card?.setDepth(9001);
        this.profileEquipFx(r);
        this.tweens.add({ targets: dim, alpha: 0, delay: 1000, duration: 350, onComplete: () => { dim.destroy(); card?.setDepth(d0); done(); } });
      } });
    });
    return true;
  }

  /**
   * (25-11-2026, usuario) BIENVENIDA (cuenta nueva, nivel 1): en vez del diálogo, como el NIVEL N al abrir la app: todo oscuro, "¡BIENVENIDO!"
   * grande en el centro, debajo "¡LISTOS PARA COMPETIR!" un momento después, y todo el mensaje (y el oscuro) se desvanece. Debajo queda la guía.
   */
  private welcomeIntro() {
    const W = this.scale.width;
    const H = this.scale.height;
    // (cambio 879) la bienvenida dura 3,2 s (se desvanece a los 2,6 s en 0,6 s): hasta entonces no sale la guía
    this.welcomeUntil = this.time.now + 3200;
    // (cambio 886, usuario: "me permitió presionar la card del perfil y la de personaje antes de EMPECEMOS EL TUTORIAL") desde la bienvenida
    // hasta que aparece la guía, NADA del menú responde (una capa invisible encima de todo); la quita refreshGuide al dibujar la guía.
    // Por seguridad se quita sola a los 10 s
    this.welcomeBlock?.destroy();
    const block = this.add.zone(0, 0, W, H).setOrigin(0).setDepth(8990).setInteractive();
    this.welcomeBlock = block;
    this.time.delayedCall(10_000, () => {
      if (this.welcomeBlock === block) {
        block.destroy();
        this.welcomeBlock = undefined;
      }
    });
    this.guideOverlay?.destroy();
    this.guideOverlay = undefined;
    const dim = this.add.rectangle(0, 0, W, H, 0x02060f, 0.75).setOrigin(0).setDepth(9000).setAlpha(0).setInteractive();
    const t = this.add.text(W / 2, H * 0.42, '¡BIENVENIDO!', { ...textStyle(76, '#ffd23f'), stroke: '#2a1600', strokeThickness: 10 }).setOrigin(0.5).setDepth(9001).setScale(0.3).setAlpha(0);
    const sub = this.add.text(W / 2, H * 0.42 + 92, 'TU PRIMER RIVAL TE ESPERA', { ...textStyle(40, '#ffffff'), stroke: '#0a1638', strokeThickness: 8 }).setOrigin(0.5).setDepth(9001).setAlpha(0);
    const fit = (o: Phaser.GameObjects.Text) => o.width > W - 40 && o.setScale((W - 40) / o.width);
    this.tweens.add({ targets: dim, alpha: 1, duration: 250 });
    this.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 420, ease: 'Back.easeOut', onComplete: () => fit(t) });
    this.time.delayedCall(900, () => {
      if (!sub.active) return;
      fit(sub);
      const s0 = sub.scale;
      sub.setScale(s0 * 0.6);
      this.tweens.add({ targets: sub, alpha: 1, scale: s0, duration: 360, ease: 'Back.easeOut' });
    });
    this.time.delayedCall(2600, () => {
      if (!dim.active) return;
      this.tweens.add({ targets: [dim, t, sub], alpha: 0, duration: 600, ease: 'Sine.easeIn', onComplete: () => [dim, t, sub].forEach((o) => o.destroy()) });
    });
  }

  /** efecto de EQUIPADO (como en PERSONAJE) sobre el cuadro del perfil, y el cuadro vibra */
  /** (03-12-2026) `obj` = lo que vibra (por defecto el cuadro del perfil; en el nivel 11, el botón 2v2) */
  private profileEquipFx(c: { x: number; y: number; w: number; h: number }, obj: Phaser.GameObjects.Container | undefined = this.profileCardObj) {
    sfx(this, 'equipar');
    const r = { x: c.x - c.w / 2, y: c.y - c.h / 2, w: c.w, h: c.h };
    const GOLD = 0xffd23f, RAD = 20, D = 9002;
    const card = obj;
    if (card) {
      const x0 = card.x;
      this.tweens.add({ targets: card, x: x0 + 5, duration: 45, yoyo: true, repeat: 5, onComplete: () => card.setX(x0) });
    }
    const flash = this.add.graphics().setDepth(D).setBlendMode(Phaser.BlendModes.ADD);
    flash.fillStyle(0xffffff, 0.6).fillRoundedRect(r.x, r.y, r.w, r.h, RAD);
    this.tweens.add({ targets: flash, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
    const edge = this.add.graphics().setDepth(D + 1).setBlendMode(Phaser.BlendModes.ADD);
    edge.lineStyle(10, GOLD, 0.35).strokeRoundedRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, RAD + 2);
    edge.lineStyle(4, 0xfff6c8, 1).strokeRoundedRect(r.x, r.y, r.w, r.h, RAD);
    // (25-11-2026, usuario) el borde se apaga A LA VEZ que el cuadro vuelve bajo el oscurecido (1 s de latido + 350 ms, como el oscurecido)
    this.tweens.add({ targets: edge, alpha: { from: 1, to: 0.25 }, duration: 250, yoyo: true, repeat: 1, onComplete: () => this.tweens.add({ targets: edge, alpha: 0, duration: 350, onComplete: () => edge.destroy() }) });
    const ring = this.add.graphics({ x: c.x, y: c.y }).setDepth(D).setBlendMode(Phaser.BlendModes.ADD);
    ring.lineStyle(5, GOLD, 0.9).strokeRoundedRect(-r.w / 2, -r.h / 2, r.w, r.h, RAD);
    this.tweens.add({ targets: ring, scale: 1.28, alpha: 0, duration: 620, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 12; i++) {
      const px = r.x + Math.random() * r.w;
      const py = Math.random() < 0.5 ? r.y : r.y + r.h;
      const star = this.add.star(px, py, 4, 2, 7, i % 2 ? GOLD : 0xffffff).setDepth(D + 2).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4);
      this.tweens.add({ targets: star, y: py + (py === r.y ? -1 : 1) * Phaser.Math.Between(14, 38), x: px + Phaser.Math.Between(-16, 16), scale: 1.1, alpha: 0, angle: 140, duration: Phaser.Math.Between(500, 800), delay: Phaser.Math.Between(0, 220), ease: 'Cubic.easeOut', onComplete: () => star.destroy() });
    }
  }

  /** botón de AJUSTES (engranaje) de la barra de arriba */
  private gearBtn?: Phaser.GameObjects.Container;
  constructor() {
    super('Menu');
  }

  preload() {
    queuePortraitLoads(this.load); // (09-12-2026, memoria) el partido libera los retratos que no usa: aquí se vuelven a pedir los que falten
    queueMascotaPerfil(this.load, getPlayer().equipped.mascota);
    queueMascotaQuieto(this.load, getPlayer().equipped.mascota); // (09-12-2026, usuario) el menú muestra la mascota en REPOSO (animada)
    const skin = getProfile().skin;
    const portrait = portraitDef(skin);
    if (!portrait) queueNxoSpriteLoads(this.load, sheetsOf([[skin, 'front']]));
    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
    if (!this.textures.exists('menu-bg-2v2')) this.load.image('menu-bg-2v2', 'assets/menu-bg-2v2.webp');
    if (!this.textures.exists('guide-click')) this.load.image('guide-click', 'assets/ui/guide-click.webp'); // mano del tutorial (guideFocus)
    queueProfileFrameArt(this.load); // marcos del perfil por liga (assets/marcos/<liga>.webp)
    if (!this.textures.exists('ruleta-frame')) this.load.image('ruleta-frame', 'assets/ruleta-frame.webp'); // marco de las ruletas pequeñas (DailyWheels)
    if (!this.textures.exists('daily-coins-art')) this.load.image('daily-coins-art', 'assets/monedas.webp');
    if (!this.textures.exists('daily-gift-art')) this.load.image('daily-gift-art', 'assets/regalo.webp'); // (03-12-2026) regalo del botón DIARIO
    if (!this.textures.exists('daily-cash-art')) this.load.image('daily-cash-art', 'assets/billetes.webp');
    // icono del contador de DINERO (16-11-2026, usuario): el fardo chico (sin fondo; original magenta en dinero-virtual-2.webp)
    if (!this.textures.exists('cash-pack')) this.load.image('cash-pack', 'assets/dinero-fardo-chico.webp');
    if (!this.textures.exists('daily-title-art')) this.load.image('daily-title-art', 'assets/premio-diario.webp');
    if (!this.textures.exists(NAV.key)) this.load.image(NAV.key, NAV.file);
    if (!this.textures.exists('battle-pass-insignia')) this.load.image('battle-pass-insignia', 'assets/insignia-pase-batalla.webp'); // escudo del nivel del PASE (el mismo de su pantalla)
    if (!this.textures.exists('coin-2v2')) this.load.image('coin-2v2', 'assets/moneda-2v2.webp'); // MONEDA 2V2 (morada); si el archivo no está, se dibuja una
    preloadRankBadges(this.load, [myLeague()]);
    // (21-11-2026, usuario) cards del PASE y de la LIGA con imagen (assets/menu/); la de la liga lleva el emblema de tu liga (normal o 2v2)
    preloadRankBadges(this.load, [league2v2Id()], true);
    if (!this.textures.exists('menu-pass-card')) this.load.image('menu-pass-card', 'assets/menu/pase-temporada.webp'); // (03-12-2026) sin el escudo viejo (tools/build-menu-pass-card.mjs)
    if (!this.textures.exists('pase-escudo')) this.load.image('pase-escudo', 'assets/pase/escudo.webp'); // escudo nuevo (el de la pantalla del PASE)
    if (!this.textures.exists('menu-liga-card-neon')) this.load.image('menu-liga-card-neon', 'assets/menu/liga-card-neon.webp');
    // (03-12-2026, usuario) pestañas 1v1 / 2v2 de la card de liga con imagen (tools/build-league-tabs.mjs): off = sin seleccionar, on = seleccionada
    for (const k of ['1v1-off', '1v1-on', '2v2-off', '2v2-on']) if (!this.textures.exists(`menu-tab-${k}`)) this.load.image(`menu-tab-${k}`, `assets/menu/tab-${k}.webp`);
  }

  /** EXP ganada en la partida que acaba de terminar (MatchEndScene): se anima al volver; 0 = nada pendiente */
  private xpGain = 0;
  private masteryGains: MasteryGain[] = [];
  private hero: { obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container; rect: { x: number; y: number; w: number; h: number } } | null = null;
  /** Entregando premios de la partida o de la ruleta. */
  private rewardsBusy = false;
  /** (09-12-2026, usuario: "apreté JUGAR varias veces rápido y no entraba") ya se está saliendo a jugar: los demás toques no hacen nada */
  private leavingToPlay = false;

  /**
   * Sale del menú a jugar UNA vez: fundido a negro FORZADO (si el fadeIn de entrada aún corría, el fadeOut normal se ignoraba y
   * 'camerafadeoutcomplete' no llegaba nunca: el menú quedaba trabado) y, por si el evento no llega, arranca igual a los 450 ms.
   */
  private leaveToPlay(go: () => void) {
    if (this.leavingToPlay) return;
    this.leavingToPlay = true;
    let done = false;
    const fire = () => {
      if (done || !this.sys.isActive()) return;
      done = true;
      go();
    };
    const cam = this.cameras.main;
    cam.once('camerafadeoutcomplete', fire);
    cam.fade(200, 0, 0, 0, true);
    setTimeout(fire, 450);
  }
  private rewardInputLocked = false;

  private setRewardsBusy(busy: boolean) {
    this.rewardsBusy = busy;
    const mustFinish = this.registry.has('menu.masteryLevelUp') || this.registry.has('menu.afterRewards');
    if (!busy || (!mustFinish && !this.wheelOpenNow() && (isDevMode() || getPlayer().level >= MAX_LEVEL))) {
      if (this.rewardInputLocked && !this.wheelOpenNow()) this.input.enabled = true;
      this.rewardInputLocked = false;
      return;
    }
    if (!this.rewardInputLocked) {
      this.guideOverlay?.destroy();
      this.guideOverlay = undefined;
      this.rewardInputLocked = true;
    }
    // La ruleta es otra escena y conserva sus propios controles.
    this.input.enabled = false;
  }
  /** animaciones de las barras (nivel y pase) que esperan a la ruleta / al "+N EXP" */
  private xpAnims: (() => void)[] = [];
  /** posición de las cards (para el texto "+N EXP") */
  private xpAt: { x: number; y: number; rect: { x: number; y: number; w: number; h: number }; obj?: Phaser.GameObjects.Container; kind: 'level' | 'pass' }[] = [];
  /**
   * (21-11-2026) PREMIO DE LA RULETA (registry menu.wheelGain, lo apunta WheelScene al cobrar): monedas y EXP que se ven llegar a las cards al volver al
   * menú. Mientras la ruleta está abierta (registry wheel.open) los contadores NO se actualizan solos: coinRefresh, profileRefresh y passRefresh los
   * ponen al día cuando el premio llega.
   */
  private wheelGain: { coins: number; xp: number; coins2v2?: number } | null = null;
  private coinRect: { x: number; y: number; w: number; h: number } | null = null;
  private coinRefresh: (() => void) | null = null;
  private coinObj: Phaser.GameObjects.Container | null = null;
  /** monedas de una ruleta ya cobrada que esperan a verse llegar a su card */
  private pendingCoins = 0;
  /** al volver de una partida con la ruleta abierta: la secuencia única de premios (la lanza wheelClosed tras sumar la ruleta) */
  private returnSeq: (() => void) | null = null;
  /**
   * (21-11-2026, usuario) MONEDAS 2V2 ganadas (partida 2v2 y ruleta): se ven llegar DESPUÉS de las monedas normales y ANTES de la EXP (playCoins2v2).
   * `hold2v2` = lo que el contador 2v2 y la card de la LIGA 2V2 todavía NO muestran (baja al llegar cada moneda).
   */
  private coins2v2Gain = 0;
  private hold2v2 = 0;
  private coin2v2Refresh: (() => void) | null = null;
  /** monedas ganadas en la partida que aún no se vieron llegar al monedero (playMatchCoins) */
  private matchCoins = 0;
  /** pone el monedero de arriba en un valor al instante (cada moneda que llega suma su parte) */
  private coinSet: ((v: number) => void) | null = null;
  /** (08-12-2026, usuario) lo cobrado en el PASE antes de volver al menú: los contadores lo suman al entrar */
  private passGain: { coins: number; cash: number } | null = null;
  /** monedas de la LIGA (apuesta Ranked ganada) que la card de la liga aún no muestra: bajan al llegar cada moneda */
  private leagueHold = 0;
  /** Liga elegida en las pestañas de la tarjeta junto al Pase. */
  private leagueMode: '1v1' | '2v2' = '1v1';
  private previewPartnerSkin: string | null = null;
  private refreshLeagueStage?: () => void;
  /** pasa el contador de MONEDAS del menú a las MONEDAS 2V2 (true) o a las de la cuenta (false); lo crea coinCounter */
  private coinModeFn: ((m2: boolean) => void) | null = null;
  /** (05-12-2026) en 1V1, el monedero muestra las MONEDAS 2V2 solo mientras llegan (playCoins2v2), sin cambiar la liga */
  private coin2v2Only = false;
  private leagueObj: Phaser.GameObjects.Container | null = null;
  private leagueRect: { x: number; y: number; w: number; h: number } | null = null;
  private leagueRepaint: (() => void) | null = null;
  private profileRefresh: (() => void) | null = null;
  private passRefresh: (() => void) | null = null;
  private wheelOpenNow() {
    return !!this.registry.get('wheel.open');
  }

  create() {
    this.leavingToPlay = false;
    this.welcomeUntil = 0; // (cambio 879) la escena se reutiliza: sin la espera de una bienvenida anterior
    this.welcomeBlock = undefined; // (cambio 886)
    // Precarga no bloqueante: mientras el jugador está en el menú dejamos listo su personaje para la próxima partida.
    // El rival/compañero se carga después del emparejamiento, cuando ya conocemos exactamente qué skin se usará.
    this.time.delayedCall(0, () => {
      if (!this.sys.isActive()) return;
      const skin = getPlayer().equipped?.skin ?? getProfile().skin;
      queueNxoSpriteLoads(this.load, sheetsOf([[skin, 'back'], [skin, 'front']]));
      if (!this.load.isLoading() && this.load.list.size) this.load.start();
      prefetchWheels(); // (cambio 853) ruletas disponibles sin girar (del día, del pase): se giran en el servidor en segundo plano
    });
    // (25-11-2026, usuario) los personajes del partido que terminó se liberan (solo queda el tuyo); nunca con un partido abierto
    registerNxoAnims(this);
    const busy = ['Match', 'MatchEnd'].some((k) => this.scene.isActive(k) || this.scene.isPaused(k) || this.scene.isSleeping(k));
    if (!busy) {
      restoreTutorialSkin(); // (02-12-2026) PRUEBAS del nivel 9: si se cambió de personaje en el partido, vuelve el original (también si la app se cerró en medio)
      releaseCharacterSprites(this, sheetsOf([[getProfile().skin, 'back'], [getProfile().skin, 'front']]));
      releaseAmbientes(this); // (25-11-2026) el fondo de cancha del partido que terminó
      dropTutorialBet(this.registry); // (03-12-2026) apuesta del tutorial de un partido que no se terminó: se pierde (como rendirse)
    }
    const W = this.scale.width;
    const H = this.scale.height;
    restartOnResize(this);
    startIntroMusic(this); // música del menú (fx/introMusic.ts): sigue sonando en Personalizar, Tienda, Pase y Ranked
    this.xpGain = (this.registry.get('menu.xpGain') as number | undefined) ?? 0;
    this.registry.remove('menu.xpGain');
    // (09-12-2026, usuario) el progreso de MAESTRÍA de la partida se conoce ANTES de repartir monedas y EXP: playXpGain lo busca al terminar la EXP para mostrar
    // la barra sobre el personaje (antes se calculaba después, en finishMatchRewards, y la barra nunca salía)
    this.masteryGains = this.queuedMasteryProgress();
    // premio de una ruleta cobrada ANTES de abrir este menú (viene del final de la partida): la EXP se suma a la presentación de la EXP y las monedas llegan a su card
    const wg = this.registry.get('menu.wheelGain') as { coins: number; xp: number; coins2v2?: number } | undefined;
    const wheelAlreadyOpen = this.wheelOpenNow();
    if (!wheelAlreadyOpen) this.registry.remove('menu.wheelGain');
    this.wheelGain = !wheelAlreadyOpen && wg && (wg.coins > 0 || wg.xp > 0 || (wg.coins2v2 ?? 0) > 0) ? wg : null;
    // (21-11-2026, usuario) monedas 2V2 de la partida (MatchEndScene) y de la ruleta: se ven después de las monedas y antes de la EXP
    this.coins2v2Gain = Math.max(0, (this.registry.get('menu.coin2v2Gain') as number | undefined) ?? 0) + (this.wheelGain?.coins2v2 ?? 0);
    this.registry.remove('menu.coin2v2Gain');
    this.hold2v2 = this.coins2v2Gain;
    this.coin2v2Refresh = null;
    this.coin2v2Only = false;
    this.xpGain += this.wheelGain?.xp ?? 0;
    this.xpAnims = [];
    this.xpAt = [];
    this.pendingCoins = this.wheelGain?.coins ?? 0;
    this.returnSeq = null; // (la escena se reutiliza: sin restos de la visita anterior)
    // (18-11-2026, usuario) monedas que entraron con la(s) partida(s) (MatchEndScene): vuelan al monedero ANTES de la EXP
    this.matchCoins = Math.max(0, (this.registry.get('menu.coinGain') as number | undefined) ?? 0);
    this.registry.remove('menu.coinGain');
    this.passGain = (this.registry.get('menu.passGain') as { coins: number; cash: number } | undefined) ?? null;
    this.registry.remove('menu.passGain');
    this.coinSet = null;
    // lo que de eso sumó a la LIGA: la card de la liga lo espera (solo si hay monedas que animar)
    this.leagueHold = this.matchCoins > 0 ? Math.max(0, (this.registry.get('menu.leagueGain') as number | undefined) ?? 0) : 0;
    this.registry.remove('menu.leagueGain');
    this.leagueObj = this.leagueRect = this.leagueRepaint = null;
    this.leagueMode = '1v1'; // la card vuelve a tu LIGA al entrar al menú (las monedas de la liga que bajan al terminar un partido van a ella)
    this.coinRect = this.coinRefresh = this.profileRefresh = this.passRefresh = null;
    // la ruleta se cierra con el menú ya abierto: el premio (monedas, EXP) se ve pasar a las cards
    this.setRewardsBusy(false);
    this.pendingWheelOpening = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.setRewardsBusy(false));
    const onWheelClosed = () => {
      const gain = this.registry.get('menu.wheelGain') as { coins?: number; xp?: number; coins2v2?: number } | undefined;
      if (this.rewardsBusy || (!isDevMode() && getPlayer().level < MAX_LEVEL && ((gain?.coins ?? 0) > 0 || (gain?.xp ?? 0) > 0 || (gain?.coins2v2 ?? 0) > 0))) {
        this.setRewardsBusy(true);
      }
      this.time.delayedCall(120, () => this.wheelClosed());
    };
    this.game.events.on('wheel-closed', onWheelClosed);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('wheel-closed', onWheelClosed));
    // SONIDO: clic en cualquier botón del menú (JUGAR suma además su sonido propio al soltar)
    const onTapSfx = () => uiSound(this, 'tap');
    this.input.on(Phaser.Input.Events.GAMEOBJECT_DOWN, onTapSfx);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off(Phaser.Input.Events.GAMEOBJECT_DOWN, onTapSfx));
    if (!wheelAlreadyOpen) this.cameras.main.fadeIn(250, 0, 0, 0);

    const p = getProfile();

    const go = (key: string) => {
      this.cameras.main.fadeOut(200, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(key));
    };

    // Anclas fijas (funciona en pantallas muy altas como iPhone 16 Pro Max):
    const showLeague = p.level >= RANKED.unlockLevel;
    const imageNav = this.textures.exists(NAV.key);
    const navH = imageNav ? this.navImageHeight(W) : 112;
    const navTop = H - navH;
    // (15-11-2026) JUGAR, ruletas y cofre más abajo, cerca de la barra (antes −130). Va relativo al borde de la barra, así
    // que en cualquier pantalla queda el mismo hueco (~34 px bajo JUGAR, contando su sombra) y nunca la toca.
    const playY = navTop - 96; // botón JUGAR sobre la barra
    const feetY = playY - 175;  // pies del personaje sobre JUGAR

    this.setupLeagueStage(W, H, feetY, p);

    this.profileBar(W, p);    // botones laterales a media altura, sin chocar con el personaje
    // nunca encima del widget del PASE (termina en PASS_BOTTOM): si no, en pantallas bajas/anchas lo tapan
    // tope de DIARIO/AMIGOS (sobre el panel de ruletas): en pantallas bajas PERSONAJE y TIENDA suben lo justo
    // para que DIARIO no se monte sobre TIENDA (en pantallas altas este tope no aplica)
    // (16-11-2026) bajo DIARIO va la card GLOBAL (mismo tamaño): una fila más (84 + 12) que también se descuenta
    const globalRow = 84 + 12;
    const dailyMaxY = playY - 124 - 52 - 30 - 84 / 2 - globalRow;
    // (21-11-2026, usuario) toda la columna (PERSONAJE, TIENDA, DIARIO, AMIGOS, GLOBAL) 22 px más arriba y PERSONAJE–TIENDA más juntas
    // (152 entre centros = 16 de hueco; antes 164). Nunca encima del PASE (10 px de margen)
    const SIDE_STEP = 152;
    const SIDE_LIFT = 22;
    const sideY = Math.max(PASS_BOTTOM + 10 + 68, Math.min(H * 0.4, feetY - 300, dailyMaxY - 84 / 2 - 30 - 136 / 2 - SIDE_STEP) - SIDE_LIFT);
    this.guideRects = { ...this.guideRects, defensive: { x: 128, y: sideY, w: 214, h: 136 }, shop: { x: 128, y: sideY + SIDE_STEP, w: 214, h: 136 } };
    this.sideButton(128, sideY, 'PERSONAJE', 'user', false, () => go('Customize'));
    // (26-11-2026, usuario) la TIENDA aparece en el nivel 5
    if (isDevMode() || p.level >= SHOP_LEVEL) this.sideButton(128, sideY + SIDE_STEP, 'TIENDA', 'shop', false, () => {
      this.tutorialShopCash();
      go('Shop');
    }, this.shopGiftPending() ? 1 : 0);
    // premio diario: bajo TIENDA, mitad de su ancho (214/2); se marca en dorado pero NUNCA se abre solo
    // (sin pisar el panel de ruletas en pantallas bajas)
    const dailyH = 84;
    const dailyGap = 10; // hueco entre DIARIO y AMIGOS
    const dailyW = (214 - dailyGap) / 2; // entre los dos ocupan lo mismo que TIENDA
    // misma separación que PERSONAJE–TIENDA
    const gapSide = SIDE_STEP - 136;
    const dailyY = Math.min(sideY + SIDE_STEP + 136 / 2 + gapSide + dailyH / 2, dailyMaxY - SIDE_LIFT);
    // alineado a la izquierda con TIENDA (su borde izquierdo está en 128 − 214/2)
    const showAfterFirstMatch = isDevMode() || p.level > 1 || getPlayer().tutorial?.includes(GUIDE.firstMatch);
    if (showAfterFirstMatch) {
      // (25-11-2026, usuario) el PREMIO DIARIO aparece en el nivel 3 (antes, tras el primer partido)
      if (isDevMode() || p.level >= DAILY_LOGIN_LEVEL) {
        const dx = 128 - 214 / 2 + dailyW / 2;
        // (25-11-2026, usuario) nivel 3: la guía abre el DIARIO, enseña a cobrarlo y luego pasa a JUGAR
        dailyLoginButton(this, dx, dailyY, (m) => this.toast(m), dailyW, dailyH, () => {
          const pl = getPlayer();
          const active = !isDevMode() && guidedStep(pl.level, pl.tutorial) === 'daily';
          if (active) {
            this.guideOverlay?.destroy();
            this.guideOverlay = undefined;
          }
          return {
            active,
            done: () => {
              commit((s) => markTutorialSeen(s, GUIDE.daily));
              if (this.sys.isActive()) this.refreshGuide();
            },
          };
        });
        if (this.guideRects) this.guideRects.daily = { x: dx, y: dailyY, w: dailyW, h: dailyH };
      }
      if (isDevMode() || p.level >= GLOBAL_CARD_LEVEL) globalRankingButton(this, 128 - 214 / 2 + dailyW / 2, dailyY + globalRow, dailyW, dailyH); // (26-11-2026, usuario) oculta hasta ese nivel
    }
    // (24-11-2026, usuario) AMIGOS desde el nivel 2 (antes 5): para probar con amigos pronto (allí todo va en Default)
    if (isDevMode() || p.level >= SHOP_LEVEL) { // (26-11-2026, usuario) AMIGOS en el nivel 5 (antes 2)
      friendsButton(this, 128 - 214 / 2 + dailyW + dailyGap + dailyW / 2, dailyY, (m) => this.toast(m), dailyW, dailyH);
      this.guideRects = { ...this.guideRects, friends: { x: 128 - 214 / 2 + dailyW + dailyGap + dailyW / 2, y: dailyY, w: dailyW, h: dailyH } };
      // (27-11-2026, usuario) REGALO DE UN AMIGO: card verde a la derecha, bajo la fila del PASE (solo si te llegó alguno)
      // (27-11-2026, usuario) al cerrar la lista de regalos, cada premio vuela a su card (como el premio de la ruleta: monedas, 2V2 y EXP)
      const giftsY = PASS_BOTTOM + (this.leagueObj ? LEAGUE_TAB_H : 0) + 14 + 84 / 2;
      friendGiftButton(this, W - 22 - 102 / 2, giftsY, (t) => {
        const cur = (this.registry.get('menu.wheelGain') as { coins: number; xp: number; coins2v2?: number } | undefined) ?? { coins: 0, xp: 0 };
        this.registry.set('menu.wheelGain', { coins: cur.coins + t.coins, xp: cur.xp + t.xp, coins2v2: (cur.coins2v2 ?? 0) + t.coins2v2 });
        this.wheelClosed();
      }, (m) => this.toast(m));
      // (27-11-2026, usuario) DUELO entre amigos: los retos que te llegan salen en el medio de la pantalla
      duelWatch(this, friendsRepository(), (m) => this.toast(m));
    }

    // --- JUGAR
    // JUGAR = partida Ranked en tu liga con la apuesta elegida (monto tocable + info). Sin monedas: amistosa gratis
    this.playRow(W, playY, (bet) => {
      if (this.rewardsBusy) return; // (29-11-2026, usuario) mientras llegan los premios de la partida, JUGAR no responde
      const p = getPlayer();
      // El tutorial mantiene ONLINE activado, aunque la búsqueda real se reserva para después del nivel 12.
      if (!isDevMode() && p.level < MAX_LEVEL) setOnlineMode(true);
      const step = isDevMode() ? null : guidedStep(p.level, p.tutorial);
      if (step === 'l11') return;
      if (this.leavingToPlay) return; // otro toque mientras ya sale
      uiSound(this, 'play'); // arranque del partido: golpe + whoosh + acorde
      const guide = step === 'play' ? 'first' : step === 'spin' ? 'spin' : step === 'l3' ? 'l3' : step === 'l4' ? 'l4' : step === 'l6' ? 'l6' : p.level === 7 && !p.tutorial?.includes(GUIDE.l7) ? 'l7' : p.level === 8 && !p.tutorial?.includes(GUIDE.l8) ? 'l8' : p.level === 9 && !p.tutorial?.includes(GUIDE.l9) ? 'l9' : p.level === 5 && !p.tutorial?.includes(GUIDE.l5) ? 'l5' : undefined; // (26-11-2026) nivel 5 guiado
      if (!guide && p.level <= 12 && tutorialBetLevel(p.level, isDevMode())) {
        this.leaveToPlay(() => this.scene.start('Matchmaking', { tutorialBet: true, from: 'Menu' }));
        return;
      }
      if (!isDevMode() && p.level <= 12) {
        this.leavingToPlay = true;
        this.scene.start('Matchmaking', { skipSearch: true, from: 'Menu', guide });
        return;
      }
      // Desde el nivel 13 hasta antes de abrir las ligas se busca un amistoso online; si no hay rival, entra el bot.
      if (!isDevMode() && p.level < MAX_LEVEL) {
        const friendlyFlow = { unranked: true, from: 'Menu' };
        const lan = serverUrl() !== null;
        this.leaveToPlay(() => (lan ? this.scene.start('LanSearch', { fallback: friendlyFlow }) : this.scene.start('Matchmaking', friendlyFlow)));
        return;
      }
      // datos del flujo BOT de siempre: Ranked con la apuesta elegida, o AMISTOSO sin monedas
      const botFlow = bet ? { ranked: { bet }, from: 'Menu' } : { unranked: true, from: 'Menu' };
      // con servidor multijugador configurado: primero se busca un rival real 5 s (LanSearch); sin rival, el BOT
      const lan = serverUrl() !== null;
      this.leaveToPlay(() => (lan ? this.scene.start('LanSearch', { fallback: botFlow }) : this.scene.start('Matchmaking', botFlow)));
    }, () => {
      if (this.rewardsBusy || this.leavingToPlay) return;
      uiSound(this, 'play');
      // (18-12-2026, usuario: "en el 2v2 no está emparejando con los jugadores") JUGAR 2V2 busca primero un COMPAÑERO humano en línea
      // (LanSearch, hasta 10 s: SEARCH_TIMEOUT_2V2_MS del servidor); si no llega nadie, el compañero es un BOT (fallback, contra 2 bots).
      // (Antes, desde el 03-12, siempre era un bot.) Con un amigo, se sigue jugando desde INVITAR AMIGO (sala privada, ui/DuelDialogs.ts)
      const fb = { unranked: false, from: 'Menu', mode: '2v2' };
      this.previewPartnerSkin = null;
      const lan = serverUrl() !== null;
      this.leaveToPlay(() => (lan ? this.scene.start('LanSearch', { mode: '2v2', fallback: fb }) : this.scene.start('Matchmaking', fb)));
    });

    // --- ruletas diarias (encima de JUGAR). Una ruleta recién ganada se abre sola UNA vez.
    const wheelOpened = (showAfterFirstMatch && this.dailyWheels(W, playY)) || wheelAlreadyOpen;
    // (24-11-2026, usuario) regalos del tutorial de los niveles ya alcanzados (gris en el 8, estela azul en el 10)
    // (cambio 836) por el servidor, solo si falta alguno
    const gifts = grantTutorialGifts(getPlayer());
    if (!isDevMode() && gifts.ok && gifts.state !== getPlayer()) playOp('tutorial.regalos', []);
    // (25-11-2026, usuario) la guía del tutorial (oscurecido + qué tocar) sale DESPUÉS de los premios de la partida (monedas, EXP, ruleta): ver tutorial()
    const guidePlayer = getPlayer();
    if (!isDevMode() && guidePlayer.level === 1 && !guidePlayer.tutorial?.includes(GUIDE.welcome)) {
      // (25-11-2026, usuario) sin diálogo: como el NIVEL N al abrir la app (sessionLevelIntro): oscuro, "¡BIENVENIDO!" grande, debajo
      // "¡LISTOS PARA COMPETIR!" un momento después, y todo se desvanece
      commit((s) => markTutorialSeen(s, GUIDE.welcome));
      commit((s) => markTutorialSeen(s, 'l01-bienvenida'));
      this.registry.set('session.levelIntro', true); // en esta entrada no sale también el NIVEL 1 (sessionLevelIntro)
      this.welcomeIntro();
    }
    // EXP de la partida: "+N EXP" y las barras de nivel y del pase se llenan; con ruleta, DESPUÉS de cerrarla
    // TUTORIAL por nivel (domain/tutorial.ts; solo con el modo desarrollo apagado): DESPUÉS de la ruleta y de la presentación de la EXP
    // (que dura ~6 s), para que el aviso de un nivel recién alcanzado no se pise con ellas
    let tutDone = false;
    const tutorial = (delay: number) => this.time.delayedCall(delay, () => {
      if (tutDone) return;
      tutDone = true;
      this.finishMatchRewards(() => {
        this.setRewardsBusy(false);
        this.passRefresh?.();
        this.refreshGuide();
        if (!this.rewardsBusy) maybeShowTutorial(this);
      });
    });
    // (21-11-2026, usuario) ORDEN al volver de una partida: 1) las MONEDAS, todas juntas en UN solo vuelo al monedero (partida + adicionales + ruleta),
    // 2) las MONEDAS 2V2 (si ganaste) y 3) la EXP. Con la ruleta abriéndose sola, todo espera a que se cierre
    // (y lo suyo lo muestra wheelClosed).
    // (25-11-2026, usuario) con la ruleta abierta al volver, lo que da la ruleta se SUMA a lo del partido (wheelClosed con returnSeq): un solo
    // vuelo con el total de monedas (partido + misiones + ruleta) y una sola EXP. Antes la ruleta animaba lo suyo a la vez que el partido.
    let seqDone = false;
    const runSeq = () => {
      if (seqDone || !this.sys.isActive()) return;
      seqDone = true;
      this.returnSeq = null;
      tutorial(25000); // respaldo una vez cerrada la ruleta y empezada la entrega
      const coinsTotal = this.matchCoins + this.pendingCoins;
      this.pendingCoins = 0; // ya va dentro del total
      // (09-12-2026, usuario) sin EXP que repartir, la barra de MAESTRÍA igual sale sobre el personaje (con EXP la muestra playXpGain al terminar)
      const masteryOnly = () => {
        const g = this.masteryGains.find((x) => masteryLevel(x.after) === masteryLevel(x.before) && x.skin === getProfile().skin);
        if (!g || !this.hero) return tutorial(500);
        this.masteryWave(g, this.scale.width / 2, this.scale.height * 0.46, () => {
          this.masteryGains = this.masteryGains.filter((x) => x.skin !== g.skin); this.profileRefresh?.(); // la card del perfil (nivel 20) muestra ahora la maestría nueva
          tutorial(200);
        });
        tutorial(9000);
      };
      const xpStep = () => (this.xpGain > 0 ? (this.playXpGain(() => tutorial(200)), tutorial(9000)) : masteryOnly());
      const coins2Step = () => (this.coins2v2Gain > 0 ? this.playCoins2v2(this.coins2v2Gain, xpStep) : xpStep());
      if (coinsTotal > 0) this.playMatchCoins(coinsTotal, coins2Step);
      else coins2Step();
    };
    const anyGain = this.matchCoins + this.pendingCoins > 0 || this.coins2v2Gain > 0 || this.xpGain > 0 ||
      this.registry.has('menu.masteryLevelUp') || this.registry.has('menu.masteryProgress') || this.registry.has('menu.afterRewards');
    // (29-11-2026, usuario) BUG: durante la entrega de premios (ruleta, monedas, EXP) se podía tocar JUGAR y se rompía el tutorial: bloqueado hasta
    // que termina (tutorial()); respaldo de 25 s por si algo no llegara a avisar
    this.setRewardsBusy(wheelOpened || anyGain);
    if (wheelOpened) {
      this.returnSeq = runSeq; // wheelClosed suma el premio de la ruleta y lo lanza
      // Si falla el aviso de cierre, el respaldo también incorpora el premio antes de animar.
      const settle = () => { if (this.returnSeq === runSeq) this.wheelClosed(); };
      this.time.delayedCall(700, () => whenWheelReady(this, (w) => w.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.time.delayedCall(400, settle))));
      this.time.delayedCall(25000, settle);
    } else if (anyGain) this.time.delayedCall(450, runSeq);
    else {
      // sin premios pendientes: la guía ya (al abrir la app, después del NIVEL N)
      if (!this.sessionLevelIntro(() => this.sys.isActive() && this.refreshGuide())) this.refreshGuide();
      this.time.delayedCall(1600, () => maybeShowTutorial(this)); // tras el fundido y la cascada de ruletas
    }
    if (imageNav) this.navImage(W, H, showLeague);
    else this.bottomBar(W, navTop, navH, showLeague);
    if (isDevMode() || getPlayer().level >= MAX_LEVEL) this.riskCard(W, playY); // (25-11-2026, usuario) MODO RIESGO: invisible hasta el nivel 20
  }

  /** zonas de los botones JUGAR y 2v2 (playRow): el MODO RIESGO los hace brillar mientras corre */
  private modeRects: { x: number; y: number; w: number; h: number }[] = [];

  /** Maestría ganada en la partida SIN subir de nivel (una por personaje, con el efore más antiguo); no consume el registro. */
  private queuedMasteryProgress(): MasteryGain[] {
    const levelUp = this.registry.get('menu.masteryLevelUp') as MasteryGain | undefined;
    const queued = this.registry.get('menu.masteryProgress') as MasteryGain[] | undefined;
    const progress = new Map<string, MasteryGain>();
    for (const gain of queued ?? []) {
      if (gain.skin !== levelUp?.skin) progress.set(gain.skin, { ...gain, before: progress.get(gain.skin)?.before ?? gain.before });
    }
    return [...progress.values()];
  }
  private finishMatchRewards(onDone: () => void) {
    const levelUp = this.registry.get('menu.masteryLevelUp') as MasteryGain | undefined;
    this.registry.remove('menu.masteryProgress');
    this.masteryGains = [];
    const finish = () => {
      const rematch = this.registry.get('menu.afterRewards') as ((source: Phaser.Scene) => void) | undefined;
      this.registry.remove('menu.afterRewards');
      if (rematch) rematch(this);
      else onDone();
    };
    const showProgress = () => finish();
    if (levelUp) {
      this.registry.remove('menu.masteryLevelUp');
      this.input.enabled = false;
      this.scene.launch(MasteryScene.KEY, { gain: levelUp, onContinue: () => {
        this.input.enabled = !this.registry.has('menu.afterRewards');
        showProgress();
      } });
      this.scene.bringToTop(MasteryScene.KEY);
    } else showProgress();
  }

  /**
   * (09-12-2026, usuario) efecto de SUBIDA DE NIVEL sobre el personaje del menú cuando le llega la maestría: columna de luz, dos anillos en los pies,
   * chispas que suben y un "salto" de escala. Todo en ADD, con el color de su pasiva.
   */
  private masteryLevelUpFx(color: number) {
    const hero = this.hero;
    if (!hero || !this.sys.isActive()) return;
    const b = hero.obj.getBounds();
    const cx = b.centerX;
    const feet = b.bottom - b.height * 0.04;
    // (09-12-2026, usuario) sin la columna de luz (se veía como una línea vertical en el personaje); encima del oscurecido de masteryWave
    const D = 201;
    for (let k = 0; k < 2; k++) {
      const ring = this.add.ellipse(cx, feet, b.width * 0.7, b.width * 0.2, color, 0).setStrokeStyle(5, k ? 0xffffff : color, 0.95).setBlendMode(Phaser.BlendModes.ADD).setDepth(D).setScale(0.3);
      this.tweens.add({ targets: ring, scale: 1.9, alpha: 0, delay: k * 160, duration: 620, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    }
    for (let i = 0; i < 16; i++) {
      const sp = this.add.circle(cx + Phaser.Math.Between(-b.width * 0.35, b.width * 0.35), feet - Phaser.Math.Between(0, b.height * 0.5), Phaser.Math.Between(3, 6), i % 3 ? color : 0xffffff, 1)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(D + 1);
      this.tweens.add({ targets: sp, y: sp.y - Phaser.Math.Between(80, 180), alpha: 0, scale: 0.3, delay: Phaser.Math.Between(0, 220), duration: Phaser.Math.Between(600, 900), ease: 'Quad.easeOut', onComplete: () => sp.destroy() });
    }
    const sx = hero.obj.scaleX;
    const sy = hero.obj.scaleY;
    this.tweens.add({ targets: hero.obj, scaleX: sx * 1.08, scaleY: sy * 1.08, duration: 160, yoyo: true, ease: 'Quad.easeOut', onComplete: () => hero.obj.setScale(sx, sy) });
  }

  /**
   * Progreso de maestría sin subida de nivel sobre el personaje del menú.
   * (09-12-2026, usuario) la pantalla se OSCURECE y se BLOQUEA (solo se ven el personaje y la tarjeta de maestría); el "+1 MAESTRÍA" del centro ENTRA
   * en el personaje con sus orbes y el personaje BRILLA.
   * (09-12-2026, usuario: "sigue tardando en aparecer") la tarjeta sale AL MOMENTO (antes esperaba al vuelo de los orbes, ~2 s después de la EXP) y
   * se llena cuando llegan. Diseño: tarjeta con el ícono, el nombre y el nivel de la pasiva, y la barra en degradado del COLOR DE LA PASIVA
   * (FUERZA roja, AGILIDAD azul…) con brillo que la recorre.
   */
  /**
   * (09-12-2026, usuario: "queda el personaje encima del botón PERSONAJE y TIENDA") subir al personaje sobre el oscurecido y luego bajarlo
   * NO basta con devolverle la profundidad: el orden de dibujo de Phaser es estable y, al subirlo, lo deja al final de la lista; de vuelta a su
   * profundidad quedaba delante de todo lo que tiene esa misma (los botones del lado). Se guarda su puesto y se le devuelve.
   */
  private heroOrder?: number;
  private liftHero(depth: number) {
    const o = this.hero?.obj;
    if (!o) return;
    if (this.heroOrder === undefined) this.heroOrder = this.children.getIndex(o);
    o.setDepth(depth);
  }
  private dropHero(depth: number) {
    const o = this.hero?.obj;
    if (!o) return;
    o.setDepth(depth);
    if (this.heroOrder !== undefined) {
      this.children.depthSort();
      this.children.moveTo(o, Math.min(this.heroOrder, this.children.length - 1));
      this.heroOrder = undefined;
    }
  }

  /**
   * (09-12-2026, usuario) PRUEBA (solo modo dev, botón bajo la card de RIESGO): la entrega de un partido sin subir de nivel de maestría, SOLO VISUAL
   * (no guarda nada): 1 moneda, 1 EXP y luego +1 MAESTRÍA al personaje elegido, con los mismos tiempos que al volver de un partido.
   */
  private devMasteryTest() {
    if (this.rewardsBusy || !this.hero) return;
    const pr = getProfile();
    let gain: MasteryGain = { skin: pr.skin, before: pr.masteryPoints, after: pr.masteryPoints + 1 };
    // sin subir de nivel (esta entrega es la de "sin subida"): si +1 lo subiría, se simula el punto anterior
    if (masteryLevel(gain.after) !== masteryLevel(gain.before)) gain = { skin: pr.skin, before: Math.max(0, pr.masteryPoints - 1), after: pr.masteryPoints };
    this.setRewardsBusy(true);
    const end = () => this.setRewardsBusy(false);
    this.masteryGains = [gain];
    this.playMatchCoins(1, () => {
      this.xpGain = 1;
      this.playXpGain(() => {
        this.xpGain = 0;
        end();
      });
      this.time.delayedCall(12000, end); // respaldo
    });
  }
  private masteryWave(gain: MasteryGain, sx: number, sy: number, done: () => void) {
    const def = passiveOf(gain.skin);
    const hero = this.hero;
    if (!def || !hero || !this.sys.isActive()) return done();
    const col = Phaser.Display.Color.ValueToColor(def.color);
    const dark = col.clone().darken(35).color;
    const light = col.clone().lighten(22).color;
    const css = `#${def.color.toString(16).padStart(6, '0')}`;
    const dst = { x: hero.rect.x + hero.rect.w / 2, y: hero.rect.y + hero.rect.h * 0.42 };
    // oscurecido que bloquea la pantalla; el personaje por encima
    const dim = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x02060f, 0).setOrigin(0).setDepth(199).setScrollFactor(0).setInteractive();
    this.tweens.add({ targets: dim, fillAlpha: 0.72, duration: 200 });
    const heroDepth = hero.obj.depth;
    this.liftHero(200);

    // ---- tarjeta de MAESTRÍA (sale ya, sobre la cabeza)
    const before = masteryProgress(gain.before), after = masteryProgress(gain.after);
    // (17-12-2026, usuario) la card de maestría más chica (antes 360 × 86)
    const cw = Math.min(290, Math.max(236, hero.rect.w * 0.64));
    const ch = 66;
    const headTop = hero.obj.getBounds().y;
    const cy = Math.max(ch / 2 + 16, headTop - ch / 2 - 10);
    const card = this.add.container(dst.x, cy).setDepth(205).setScale(0.6).setAlpha(0);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.4).fillRoundedRect(-cw / 2 + 3, -ch / 2 + 5, cw, ch, 18);
    bg.fillStyle(0x0a1638, 0.97).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 18);
    bg.fillStyle(def.color, 0.16).fillRoundedRect(-cw / 2 + 3, -ch / 2 + 3, cw - 6, ch * 0.46, { tl: 15, tr: 15, bl: 0, br: 0 });
    bg.lineStyle(6, def.color, 0.25).strokeRoundedRect(-cw / 2 - 2, -ch / 2 - 2, cw + 4, ch + 4, 20);
    bg.lineStyle(2.5, def.color, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 18);
    // ícono de la pasiva
    const ix = -cw / 2 + 32;
    const ic = this.add.graphics({ x: ix, y: 0 });
    ic.fillStyle(def.color, 0.3).fillCircle(0, 0, 24);
    ic.fillStyle(0x0a1638, 1).fillCircle(0, 0, 19);
    ic.lineStyle(3, def.color, 1).strokeCircle(0, 0, 19);
    drawPassiveIcon(ic, def.id, 12, def.color);
    // nombre y nivel
    const tx0 = ix + 32;
    const name = this.add.text(tx0, -ch / 2 + 16, def.name, { fontFamily: FONT, fontSize: '17px', color: def.css, stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0, 0.5).setLetterSpacing(1);
    const lvl = this.add.text(cw / 2 - 12, -ch / 2 + 16, `MAESTRÍA ${after.level}`, { fontFamily: FONT, fontSize: '13px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(1, 0.5).setLetterSpacing(1);
    // barra
    const bx = tx0, bw = cw / 2 - 12 - tx0, by = 7, bh = 17;
    const bar = this.add.graphics();
    const num = this.add.text(bx + bw / 2, by + bh / 2, '', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5);
    const shine = this.add.rectangle(bx, by + bh / 2, 22, bh * 1.6, 0xffffff, 0.45).setAngle(18).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    const maskG = this.make.graphics({}, false);
    const paint = (fraction: number, shown: number) => {
      bar.clear();
      bar.fillStyle(0x050d22, 1).fillRoundedRect(bx, by, bw, bh, bh / 2);
      bar.lineStyle(2, dark, 1).strokeRoundedRect(bx, by, bw, bh, bh / 2);
      const fw = Math.max(0, (bw - 4) * Math.min(1, fraction));
      if (fw > 0) {
        const r = Math.min((bh - 4) / 2, fw / 2);
        // degradado del color de la pasiva: base, mitad de arriba más clara, franja oscura abajo y reflejo
        bar.fillStyle(def.color, 1).fillRoundedRect(bx + 2, by + 2, fw, bh - 4, r);
        bar.fillStyle(light, 1).fillRoundedRect(bx + 2, by + 2, fw, (bh - 4) * 0.5, { tl: r, tr: r, bl: 0, br: 0 });
        bar.fillStyle(dark, 0.7).fillRoundedRect(bx + 2, by + 2 + (bh - 4) * 0.72, fw, (bh - 4) * 0.28, { tl: 0, tr: 0, bl: r, br: r });
        bar.fillStyle(0xffffff, 0.3).fillRoundedRect(bx + 5, by + 4, Math.max(0, fw - 6), (bh - 4) * 0.22, Math.min(r, 3));
      }
      // marcas de cada punto (si son pocos)
      if (after.need > 1 && after.need <= 12) for (let i = 1; i < after.need; i++) {
        const mx = bx + 2 + ((bw - 4) * i) / after.need;
        bar.lineStyle(1.5, 0x0a1638, 0.55).lineBetween(mx, by + 4, mx, by + bh - 4);
      }
      num.setText(after.max ? 'MÁX' : `${shown}/${after.need}`);
      maskG.clear().fillStyle(0xffffff).fillRect(card.x + bx * card.scaleX, card.y + by * card.scaleY, fw * card.scaleX, bh * card.scaleY);
    };
    shine.setMask(maskG.createGeometryMask());
    paint(before.frac, before.into);
    card.add([bg, ic, name, lvl, bar, shine, num]);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 240, ease: 'Back.easeOut', onUpdate: () => paint(before.frac, before.into) });

    // ---- "+1 MAESTRÍA" del centro: entra en el personaje con los orbes (rápido)
    const total = this.add.text(sx, sy, '+1', { fontFamily: FONT, fontSize: '72px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 10 }).setOrigin(0.5).setDepth(203).setShadow(0, 0, css, 14, true, true);
    this.tweens.add({ targets: total, scale: { from: 0.5, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    const label = this.add.text(sx, sy - 52, 'MAESTRÍA', { fontFamily: FONT, fontSize: '25px', color: def.css, stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setDepth(203).setLetterSpacing(2);
    // (09-12-2026, usuario) sin orbes: solo la palabra "+1 MAESTRÍA" entra en el personaje; al llegar, la barra se llena
    this.tweens.add({ targets: [total, label], x: dst.x, y: dst.y, scale: 0.15, alpha: 0, delay: 200, duration: 380, ease: 'Sine.easeIn', onComplete: () => { total.destroy(); label.destroy(); } });
    this.time.delayedCall(560, () => { if (this.sys.isActive()) fill(); });
    const fill = () => {
      this.masteryLevelUpFx(def.color); // anillos, chispas y salto del personaje
      this.heroGlow(def.color);
      sfx(this, 'recolectar-exp');
      shine.setVisible(true);
      this.tweens.add({ targets: card, scale: { from: 1.08, to: 1 }, duration: 260, ease: 'Back.easeOut' });
      this.tweens.addCounter({
        from: before.frac, to: after.frac, duration: 700, ease: 'Cubic.easeOut',
        onUpdate: (tw) => {
          const v = tw.getValue() ?? before.frac;
          paint(v, v >= after.frac - 1e-6 ? after.into : before.into);
          const fw = (bw - 4) * Math.min(1, v);
          shine.setX(bx + 2 + fw - 8);
        },
        onComplete: () => {
          paint(after.frac, after.into);
          this.tweens.add({ targets: shine, x: { from: bx - 20, to: bx + bw + 20 }, duration: 600, ease: 'Sine.easeInOut' });
          const plus = this.add.text(bx + 2 + (bw - 4) * after.frac, by - 6, '+1', { fontFamily: FONT, fontSize: '18px', color: def.css, stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5, 1).setScale(0.4);
          card.add(plus);
          this.tweens.add({ targets: plus, scale: 1, y: by - 16, duration: 260, ease: 'Back.easeOut' });
          this.tweens.add({ targets: plus, alpha: 0, delay: 700, duration: 300 });
        },
      });
      this.time.delayedCall(1700, () => {
        this.tweens.add({ targets: card, alpha: 0, y: card.y - 14, duration: 250, onComplete: () => { card.destroy(); maskG.destroy(); } });
        this.tweens.add({ targets: dim, fillAlpha: 0, duration: 300, onComplete: () => {
          dim.destroy();
          if (hero.obj.active) this.dropHero(heroDepth);
          done();
        } });
      });
    };
  }

  /**
   * El personaje recibe la maestría con el AURA DE ESTRELLA del COMBO (fx/starPowerFx.ts), pero fina y solo alrededor de él: se sigue viendo.
   * Sin preFX (Glow): en el teléfono dibujaba un cuadro del color en vez del personaje. `color` solo se usa en el respaldo (personaje sin retrato).
   */
  private heroGlow(color: number) {
    const hero = this.hero;
    if (!hero) return;
    const src = hero.obj;
    if (src instanceof Phaser.GameObjects.Image) {
      starPowerRim(this, src, 1900, 3.5);
      return;
    }
    const b = hero.obj.getBounds();
    const flash = this.add.ellipse(b.centerX, b.centerY, b.width * 1.1, b.height, color, 0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(201).setScale(0.6);
    this.tweens.add({ targets: flash, scale: 1.12, alpha: 0, duration: 900, onComplete: () => flash.destroy() });
  }

  /**
   * (18-11-2026, usuario) MODO RIESGO x2 en el menú: card del MISMO tamaño y forma que la del COFRE, en su sitio (sobre RULETAS DIARIAS,
   * borde derecho); si hay cofre, el sitio es suyo y esta card va a su izquierda. Sale siempre salvo si ya se usó esta semana (vuelve el
   * lunes). Etiqueta: "10 MIN" (lo que dura) o la cuenta atrás. TOCARLA abre la explicación; MANTENERLA 3 s lo activa. Mientras corre,
   * JUGAR y 2v2 brillan en rojo/dorado con "x2".
   */
  private riskCard(W: number, playY: number) {
    const w = 102; // (21-11-2026, usuario) del tamaño de la card de DIARIO (antes 150x104)
    const h = 84;
    const gap = 12;
    const xChest = W - 26 - w / 2;
    const y = playY - 54 - 14 - 52 - 104 - 30 + (104 - h) / 2; // misma fila que el cofre (dailyWheels); el borde de abajo sigue donde estaba
    const c = this.add.container(xChest, y).setDepth(50).setVisible(false);
    const g = this.add.graphics();
    const x2 = this.add.text(0, -3, 'x2', { fontFamily: FONT, fontSize: '40px', color: '#ffffff', stroke: '#4a0d00', strokeThickness: 6 }).setOrigin(0.5);
    const name = this.add.text(0, 26, 'RIESGO', { fontFamily: FONT, fontSize: '14px', color: '#ffd23f', stroke: '#2a0a00', strokeThickness: 3 }).setOrigin(0.5).setLetterSpacing(2);
    // ACTIVO: capa naranja brillante con destello que la recorre y borde dorado que late (encima del fondo, debajo del texto)
    const hot = this.add.container(0, 0).setVisible(false);
    const hotG = this.add.graphics();
    hotG.fillStyle(0xff7a00, 1).fillPoints(modeShape(w, h), true);
    hotG.fillStyle(0xffb13b, 1).fillPoints(modeBand(w, h, -h * 0.44, -h * 0.02, 6, 9), true);
    hotG.fillStyle(0xffffff, 0.3).fillPoints(modeBand(w, h, -h * 0.4, -h * 0.28, 12, 4), true);
    const hotMask = this.make.graphics({}, false);
    const hotShine = this.add.rectangle(-w, 0, h * 0.45, h * 1.8, 0xffffff, 0.55).setAngle(20).setBlendMode(Phaser.BlendModes.ADD);
    const hotEdge = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    hotEdge.lineStyle(9, 0xffd23f, 0.55).strokePoints(modeShape(w, h), true, true);
    hotEdge.lineStyle(4, 0xfff3a0, 1).strokePoints(modeShape(w, h), true, true);
    hot.add([hotG, hotShine, hotEdge]);
    const hotTws = [
      this.tweens.add({ targets: hotShine, x: { from: -w * 0.75, to: w * 0.75 }, duration: 900, repeat: -1, repeatDelay: 500, ease: 'Sine.easeInOut', paused: true }),
      this.tweens.add({ targets: hotEdge, alpha: { from: 1, to: 0.35 }, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', paused: true }),
    ];
    const ring = this.add.graphics();
    const tag = this.add.graphics();
    // (18-11-2026, usuario) la etiqueta va centrada (la forma inclinada la hacía verse algo a la izquierda con 0: +8)
    const TAG_X = 8;
    const tagText = this.add.text(TAG_X, -h / 2 - 2, '', { fontFamily: FONT, fontSize: '17px', color: '#ffd23f' }).setOrigin(0.5).setLetterSpacing(1);
    c.add([g, hot, x2, name, ring, tag, tagText]);
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    // el borde se llena desde arriba, justo a la derecha de la etiqueta "10 MIN" (mide ~90 de ancho)
    // (21-11-2026, usuario) al MANTENER presionada la card, además del borde que se llena, la etiqueta muestra "10 MIN" y crece/brilla con el avance
    this.holdPress(
      c,
      ring,
      modeShape(w, h),
      0xffd23f,
      () => this.riskUnlocked() ? this.riskInfo() : this.toast(`Modo Riesgo desde el nivel ${RISK_LEVEL}`),
      () => this.tryActivateRisk(() => paint()),
      0,
      () => this.riskUnlocked() && riskModeStatus().phase !== 'active',
      (f) => {
        if (!c.active) return;
        if (f > 0 && riskModeStatus().phase !== 'active') tagText.setText('10 MIN'); // lo que va a durar, mientras se mantiene
        tagText.setScale(1 + 0.35 * f).setColor(f > 0 ? '#fff3a0' : '#ffd23f');
        tagText.setShadow(0, 0, '#ffb13b', 8 * f, false, true);
      },
    );
    // (09-12-2026, usuario) PRUEBA de la entrega de MAESTRÍA (solo modo dev): pastilla bajo la card de RIESGO (la sigue si se corre por el cofre).
    // (17-12-2026, usuario) vuelve a estar, para validar el aura y la card de maestría
    let devBtn: Phaser.GameObjects.Container | null = null;
    if (isDevMode()) {
      const bw2 = 112;
      const bh2 = 30;
      const bg = this.add.graphics();
      bg.fillStyle(0x0a1638, 0.95).fillRoundedRect(-bw2 / 2, -bh2 / 2, bw2, bh2, bh2 / 2).lineStyle(2, 0x7ff0ff, 1).strokeRoundedRect(-bw2 / 2, -bh2 / 2, bw2, bh2, bh2 / 2);
      const tx = this.add.text(0, 0, 'PROBAR MAESTRÍA', { fontFamily: FONT, fontSize: '12px', color: '#7ff0ff' }).setOrigin(0.5);
      devBtn = this.add.container(xChest, y + h / 2 + 30, [bg, tx]).setDepth(50).setSize(bw2, bh2).setInteractive({ useHandCursor: true });
      devBtn.on('pointerup', () => this.devMasteryTest());
    }
    const glow = this.riskGlow();
    let shown = '';
    const paint = () => {
      if (!c.active) return;
      const rs = riskModeStatus();
      const unlocked = this.riskUnlocked();
      const active = unlocked && rs.phase === 'active';
      glow(active);
      const on = !unlocked || active || !riskUsedThisWeek();
      c.setVisible(on);
      if (!on) return;
      // con cofre, su sitio es del cofre: esta card a su izquierda
      c.x = chestStatus(getPlayer() as never, gameClock.now()).kind !== 'none' ? xChest - w - gap : xChest;
      devBtn?.setX(c.x);
      // la máscara del destello sigue a la card (posición en pantalla)
      hotMask.clear().fillStyle(0xffffff).fillPoints(modeShape(w, h).map((p) => ({ x: p.x + c.x, y: p.y + c.y })), true);
      const live = unlocked && rs.phase !== 'closed';
      // activo o en reposo: la etiqueta a su tamaño normal (el hold la agranda mientras se mantiene; al activarse vuelve a 1)
      if (active) tagText.setScale(1).setShadow(0, 0, '#000', 0, false, false);
      tagText.setText(!unlocked ? `NIVEL ${RISK_LEVEL}` : active ? formatRiskLeft(rs.msLeft) : '10 MIN');
      const key = `${live}|${active}|${Math.ceil(tagText.width)}`;
      if (key === shown) return;
      shown = key;
      const col = live ? 0xd8361e : 0x6a4a56;
      g.clear();
      // Tarjeta plana: sin sombra inferior 3D.
      g.fillStyle(0x0a1638, 1).fillPoints(modeShape(w, h, 5), true);
      g.fillStyle(live ? 0x3a0d06 : 0x1c1622, 0.97).fillPoints(modeShape(w, h), true);
      g.fillStyle(col, 0.3).fillPoints(modeBand(w, h, -h * 0.44, -h * 0.02, 6, 9), true);
      g.lineStyle(2.5, live ? 0xffd23f : 0x9a7f8a, 0.95).strokePoints(modeShape(w, h), true, true);
      hot.setVisible(active);
      for (const t of hotTws) {
        if (active) t.resume();
        else t.pause();
      }
      x2.setAlpha(live ? 1 : 0.55).setStroke(active ? '#7a2a00' : '#4a0d00', 7);
      name.setColor(active ? '#ffffff' : live ? '#ffd23f' : '#b8a2ac').setStroke(active ? '#7a2a00' : '#2a0a00', 4);
      const tw = Math.max(80, tagText.width + 30);
      tag.clear();
      tag.fillStyle(active ? 0x7a2a00 : 0x0a1638, 1).fillRoundedRect(TAG_X - tw / 2, -h / 2 - 17, tw, 30, 15);
      tag.lineStyle(2, active ? 0xfff3a0 : live ? 0xffd23f : 0x9a7f8a, 1).strokeRoundedRect(TAG_X - tw / 2, -h / 2 - 17, tw, 30, 15);
      tagText.setColor(active ? '#ffffff' : live ? '#ffd23f' : '#b8a2ac');
      if (live) pulse.resume();
      else {
        pulse.pause();
        x2.setScale(1);
      }
    };
    hotShine.setMask(hotMask.createGeometryMask());
    const pulse = this.tweens.add({ targets: x2, scale: { from: 1, to: 1.12 }, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    paint();
    this.time.addEvent({ delay: 250, loop: true, callback: paint }); // cuenta atrás (9:59 → 0:00), fin del evento y cofre abierto
    const offP = onPlayerChange(() => paint());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => offP());
    void syncRiskMode(); // el servidor manda: si cambia la activación, onPlayerChange repinta
  }

  /**
   * Pulsación con dos usos: TOQUE corto → `onTap`; MANTENER `RISK_HOLD_MS` → `onDone` (un anillo se va llenando alrededor de `ring`).
   * Soltar antes de completarlo (tras el toque corto) no hace nada.
   */
  private holdPress(
    target: Phaser.GameObjects.Container,
    ring: Phaser.GameObjects.Graphics,
    r: number | { x: number; y: number }[],
    color: number,
    onTap: () => void,
    onDone: () => void,
    startX = 0,
    canHold: () => boolean = () => true,
    onProgress: (f: number) => void = () => {},
  ) {
    let t0 = -1;
    // `r` número = anillo circular (botón del diálogo); lista de puntos = se llena el BORDE de esa forma (card del menú), empezando en el
    // borde de ARRIBA en x = `startX` (el centro superior de la card de Riesgo) y avanzando hacia la derecha
    const poly = Array.isArray(r) ? this.borderFrom(r, startX) : null;
    const lens = poly ? poly.map((p, i) => Phaser.Math.Distance.BetweenPoints(p, poly[(i + 1) % poly.length])) : [];
    const perim = lens.reduce((a, b) => a + b, 0);
    const draw = (f: number) => {
      ring.clear();
      if (f <= 0) return;
      const k = Math.min(1, f);
      if (!poly) {
        ring.lineStyle(9, 0x0a1638, 0.85).strokeCircle(0, 0, r as number);
        ring.lineStyle(6, color, 1).beginPath().arc(0, 0, r as number, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
        return;
      }
      ring.lineStyle(6, color, 1).beginPath().moveTo(poly[0].x, poly[0].y);
      let left = k * perim;
      for (let i = 0; i < poly.length && left > 0; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const t = Math.min(1, left / lens[i]);
        ring.lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
        left -= lens[i];
      }
      ring.strokePath();
    };
    // (20-11-2026, usuario) sonido de carga (modo-riesgo.mp3) mientras se llena; se corta al soltar o a los 2 s
    let snd: Phaser.Sound.BaseSound | null = null;
    const stopSnd = () => {
      snd?.stop();
      snd?.destroy();
      snd = null;
    };
    const tick = () => {
      if (t0 < 0 || !target.active) return;
      const held = this.time.now - t0;
      if (held < RISK_TAP_MS || !canHold()) return; // aún puede ser un toque (o no se puede mantener: ya activo)
      if (!snd && this.cache.audio.exists('modo-riesgo')) {
        snd = this.sound.add('modo-riesgo', { volume: 0.9 });
        snd.play();
      }
      const f = (held - RISK_TAP_MS) / (RISK_HOLD_MS - RISK_TAP_MS);
      if (f >= 1) {
        t0 = -1;
        stopSnd();
        draw(0);
        onProgress(1);
        target.setScale(1);
        onDone();
        return;
      }
      draw(f);
      onProgress(f); // feedback mientras se mantiene (la card de riesgo resalta su etiqueta "10 MIN")
      target.setScale(1 - 0.06 * f);
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, tick);
    target.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.events.off(Phaser.Scenes.Events.UPDATE, tick);
      stopSnd();
    });
    target.on('pointerdown', () => (t0 = this.time.now));
    const stop = (tap: boolean) => {
      stopSnd();
      if (t0 < 0) return;
      const held = this.time.now - t0;
      t0 = -1;
      draw(0);
      onProgress(0); // soltó: la etiqueta vuelve a su estado normal
      this.tweens.add({ targets: target, scale: 1, duration: 160, ease: 'Back.easeOut' });
      if (tap && held < RISK_TAP_MS) onTap();
    };
    target.on('pointerup', () => stop(true));
    target.on('pointerout', () => stop(false));
  }

  /**
   * Contorno (cerrado) reordenado para empezar en el borde de arriba en x = `sx` y recorrerse hacia la derecha (sentido horario en pantalla).
   */
  private borderFrom(pts: { x: number; y: number }[], sx: number): { x: number; y: number }[] {
    const n = pts.length;
    // sentido horario en pantalla (y hacia abajo): área con signo positiva
    let area = 0;
    for (let i = 0; i < n; i++) area += pts[i].x * pts[(i + 1) % n].y - pts[(i + 1) % n].x * pts[i].y;
    const p = area >= 0 ? pts : [...pts].reverse();
    // arista de arriba que cruza x = sx (la de menor y)
    let best = -1;
    let by = Infinity;
    for (let i = 0; i < n; i++) {
      const a = p[i];
      const b = p[(i + 1) % n];
      if (b.x <= a.x || sx < a.x || sx > b.x) continue; // de arriba y hacia la derecha
      const y = a.y + ((b.y - a.y) * (sx - a.x)) / (b.x - a.x);
      if (y < by) {
        by = y;
        best = i;
      }
    }
    if (best < 0) return p;
    const out = [{ x: sx, y: by }];
    for (let k = 1; k <= n; k++) out.push(p[(best + k) % n]);
    return out;
  }

  /** Pide activar el MODO RIESGO (servidor). Hoy no es lunes / ya usado / sin conexión: aviso. `onOk` si se activó. */
  private riskUnlocked() {
    return isDevMode() || getPlayer().level >= RISK_LEVEL;
  }

  private tryActivateRisk(onOk?: () => void) {
    if (!this.riskUnlocked()) return this.toast(`Modo Riesgo desde el nivel ${RISK_LEVEL}`);
    const rs = riskModeStatus();
    if (rs.phase === 'active') return this.toast(RISK_MSG.active);
    const done = (msg: string) => {
      onOk?.();
      uiSound(this, 'risk-on'); // (20-11-2026, usuario) sonido propio de ACTIVADO (antes power-up)
      this.cameras.main.flash(260, 255, 140, 30);
      this.toast(msg);
    };
    // MODO DESARROLLO: fuera del lunes (o ya usado / sin servidor) se puede PROBAR: 10 min locales, solo visual (no dobla apuestas)
    const devTest = () => {
      devActivateRisk();
      done('(PRUEBA) MODO RIESGO x2: 10 minutos, solo visual');
    };
    if (rs.phase === 'closed') {
      if (isDevMode()) return devTest();
      return this.toast(riskUsedThisWeek() ? RISK_MSG.already_used : RISK_MSG.not_monday);
    }
    void activateRiskMode().then((r) => {
      if (!this.sys.isActive()) return;
      if (!r.ok) return isDevMode() ? devTest() : this.toast(RISK_MSG[r.error]);
      done('¡MODO RIESGO x2 activado por 10 minutos!');
    });
  }

  /**
   * Brillo de JUGAR y 2v2 mientras corre el MODO RIESGO: capa roja/dorada sobre cada botón (sin tapar sus toques), un destello que la
   * recorre y la marca "x2" en la esquina. Devuelve la función que la enciende / apaga.
   */
  private riskGlow(): (on: boolean) => void {
    this.riskGlowOn = false;
    this.buildRiskGlow();
    return (on: boolean) => {
      if (on === this.riskGlowOn) return;
      this.riskGlowOn = on;
      this.applyRiskGlow();
    };
  }

  /** (19-11-2026) capas del brillo del MODO RIESGO (una por botón de modeRects) y si está encendido; se rearman con la fila JUGAR / 2v2 */
  private riskGlowParts: { c: Phaser.GameObjects.Container; tws: Phaser.Tweens.Tween[] }[] = [];
  private riskGlowOn = false;
  private riskGlowBuilt = false;

  private rebuildRiskGlow() {
    if (!this.riskGlowBuilt) return; // aún no existe (la crea la card del MODO RIESGO)
    this.buildRiskGlow();
    this.applyRiskGlow();
  }

  private applyRiskGlow() {
    for (const p of this.riskGlowParts) {
      p.c.setVisible(this.riskGlowOn);
      for (const t of p.tws) {
        if (this.riskGlowOn) t.resume();
        else t.pause();
      }
    }
  }

  private buildRiskGlow() {
    for (const p of this.riskGlowParts) {
      for (const t of p.tws) t.remove();
      if (p.c.active) p.c.destroy();
    }
    this.riskGlowBuilt = true;
    this.riskGlowParts = this.modeRects.map((r) => {
      // (18-11-2026, usuario) encima de la card de RULETAS (profundidad 50): la marca "x2" de la esquina asoma sobre ella
      const c = this.add.container(r.x, r.y).setDepth(55).setVisible(false);
      const g = this.add.graphics();
      g.fillStyle(0xff3b1e, 0.42).fillPoints(modeShape(r.w, r.h), true);
      g.lineStyle(4, 0xffd23f, 1).strokePoints(modeShape(r.w, r.h), true, true);
      g.setBlendMode(Phaser.BlendModes.ADD);
      // destello que recorre el botón (recortado a su forma)
      const maskG = this.make.graphics({ x: r.x, y: r.y }, false);
      maskG.fillStyle(0xffffff).fillPoints(modeShape(r.w, r.h), true);
      const shine = this.add.rectangle(-r.w, 0, r.h * 0.5, r.h * 1.6, 0xffffff, 0.5).setAngle(20).setBlendMode(Phaser.BlendModes.ADD);
      shine.setMask(maskG.createGeometryMask());
      const sweep = this.tweens.add({ targets: shine, x: { from: -r.w * 0.7, to: r.w * 0.7 }, duration: 1100, repeat: -1, repeatDelay: 700, ease: 'Sine.easeInOut', paused: true });
      const badge = this.add.container(r.w / 2 - 22, -r.h / 2 + 4);
      const bg = this.add.graphics();
      bg.fillStyle(0x0a1638, 1).fillCircle(0, 0, 21);
      bg.fillStyle(0xd8361e, 1).fillCircle(0, 0, 18);
      bg.lineStyle(2.5, 0xffd23f, 1).strokeCircle(0, 0, 18);
      badge.add([bg, this.add.text(0, 0, 'x2', { fontFamily: FONT, fontSize: '19px', color: '#ffffff', stroke: '#4a0d00', strokeThickness: 4 }).setOrigin(0.5)]);
      c.add([g, shine, badge]);
      const beat = this.tweens.add({ targets: g, alpha: { from: 1, to: 0.55 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', paused: true });
      const bBeat = this.tweens.add({ targets: badge, scale: { from: 1, to: 1.15 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', paused: true });
      return { c, tws: [sweep, beat, bBeat] };
    });
  }

  /**
   * Ventana del MODO RIESGO (toque en su card): para qué sirve y un botón grande circular; MANTENERLO 3 s lo activa (JUGAR y 2v2 brillan)
   * y la ventana se cierra. Se cierra tocando fuera o con la X.
   */
  private riskInfo() {
    const W = this.scale.width;
    const H = this.scale.height;
    const root = this.add.container(0, 0).setDepth(8500);
    const dim = this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setInteractive();
    const pw = Math.min(540, W - 48);
    const ph = 720;
    const p = this.add.container(W / 2, H / 2);
    const panel = this.add.graphics();
    panel.fillStyle(0xd8361e, 0.35).fillRoundedRect(-pw / 2 + 6, -ph / 2 + 9, pw, ph, 26);
    panel.fillStyle(0x0a1638, 1).fillRoundedRect(-pw / 2 - 4, -ph / 2 - 4, pw + 8, ph + 8, 28);
    panel.fillStyle(0x1a0c18, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 26);
    panel.fillStyle(0xd8361e, 0.25).fillRoundedRect(-pw / 2 + 6, -ph / 2 + 6, pw - 12, 96, { tl: 22, tr: 22, bl: 8, br: 8 });
    panel.lineStyle(3, 0xffd23f, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 26);
    p.add(panel);
    p.add(this.add.text(0, -ph / 2 + 52, 'MODO RIESGO x2', { fontFamily: FONT, fontSize: '38px', color: '#ffd23f', stroke: '#2a0a00', strokeThickness: 7 }).setOrigin(0.5).setLetterSpacing(1));
    const rs = riskModeStatus();
    p.add(
      this.add
        .text(0, -ph / 2 + 112, 'Durante 10 minutos tus partidas de LIGA valen el DOBLE.', { fontFamily: FONT, fontSize: '21px', color: '#ffffff', align: 'center', wordWrap: { width: pw - 64 } })
        .setOrigin(0.5, 0),
    );
    // (18-11-2026, usuario) con TU apuesta: lo que arriesgas ahora y lo que arriesgarías activándolo (entrada y premio de tu liga, sin x2)
    const st = matchStakes(rankedState().league, loadBet());
    const n = (v: number) => v.toLocaleString('es-CL');
    const bx = pw - 56;
    const boxY = -ph / 2 + 176;
    const box = this.add.graphics();
    box.fillStyle(0x0a1638, 0.9).fillRoundedRect(-bx / 2, boxY, bx, 128, 16);
    box.lineStyle(2, 0x2c3d66, 1).strokeRoundedRect(-bx / 2, boxY, bx, 128, 16);
    box.fillStyle(0xd8361e, 0.3).fillRoundedRect(-bx / 2 + 6, boxY + 66, bx - 12, 56, 12);
    box.lineStyle(2, 0xffd23f, 1).strokeRoundedRect(-bx / 2 + 6, boxY + 66, bx - 12, 56, 12);
    p.add(box);
    const row = (y: number, head: string, txt: string, col: string, size: number) => {
      p.add(this.add.text(-bx / 2 + 22, y, head, { fontFamily: FONT, fontSize: '17px', color: '#9fb3d9' }).setOrigin(0, 0.5).setLetterSpacing(1));
      const t = this.add.text(bx / 2 - 20, y, txt, { fontFamily: FONT, fontSize: `${size}px`, color: col, stroke: '#0a1638', strokeThickness: 4 }).setOrigin(1, 0.5);
      if (t.width > bx - 130) t.setScale((bx - 130) / t.width);
      p.add(t);
    };
    row(boxY + 33, 'AHORA', `apuestas ${n(st.entry)} · ganas ${n(st.prize)}`, '#ffffff', 21);
    row(boxY + 94, 'CON x2', `arriesgas ${n(st.entry * 2)} · ganas ${n(st.prize * 2)}`, '#ffd23f', 23);
    p.add(
      this.add
        .text(0, boxY + 146, 'Si pierdes, pierdes el doble. Solo los lunes, una vez por semana; el tiempo corre aunque cierres el juego.', {
          fontFamily: FONT,
          fontSize: '17px',
          color: '#c9b8c0',
          align: 'center',
          wordWrap: { width: pw - 64 },
        })
        .setOrigin(0.5, 0),
    );
    // botón circular grande: mantener 3 s
    const by = ph / 2 - 190;
    const R = 96; // (18-11-2026, usuario) círculo más grande (antes 78)
    const live = rs.phase === 'available';
    // (18-11-2026, usuario) ya ACTIVO: el círculo se ve como la card del menú activa (naranja brillante, borde dorado que late, destello)
    // y muestra el tiempo que queda; no se puede volver a activar
    const active = rs.phase === 'active';
    const btn = this.add.container(0, by);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.4).fillCircle(4, 8, R);
    bg.fillStyle(active ? 0xffb13b : 0x0a1638, active ? 0.5 : 1).fillCircle(0, 0, R + 10);
    bg.fillStyle(0x0a1638, 1).fillCircle(0, 0, R + 6);
    bg.fillStyle(active ? 0xff7a00 : live ? 0xd8361e : 0x5a3a46, 1).fillCircle(0, 0, R);
    if (active) bg.fillStyle(0xffb13b, 1).fillCircle(0, -R * 0.12, R * 0.82);
    bg.fillStyle(0xffffff, active ? 0.3 : live ? 0.22 : 0.08).fillEllipse(0, -R * 0.45, R * 1.3, R * 0.6);
    bg.lineStyle(3, active ? 0xfff3a0 : live ? 0xffd23f : 0x9a7f8a, 1).strokeCircle(0, 0, R);
    const bt = this.add.text(0, -8, 'x2', { fontFamily: FONT, fontSize: '72px', color: '#ffffff', stroke: active ? '#7a2a00' : '#4a0d00', strokeThickness: 9 }).setOrigin(0.5);
    const bs = this.add
      .text(0, 46, active ? formatRiskLeft(rs.msLeft) : 'MANTÉN 2 s', { fontFamily: FONT, fontSize: active ? '24px' : '18px', color: active ? '#ffffff' : '#ffd23f', stroke: active ? '#7a2a00' : '#2a0a00', strokeThickness: 4 })
      .setOrigin(0.5)
      .setLetterSpacing(1);
    const ring = this.add.graphics();
    btn.add([bg, bt, bs, ring]);
    if (active) {
      // borde dorado que late y destello que cruza el círculo
      const edge = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
      edge.lineStyle(10, 0xffd23f, 0.55).strokeCircle(0, 0, R);
      edge.lineStyle(4, 0xfff3a0, 1).strokeCircle(0, 0, R);
      const mask = this.make.graphics({}, false);
      const shine = this.add.rectangle(-R * 2, 0, R * 0.45, R * 2.4, 0xffffff, 0.5).setAngle(20).setBlendMode(Phaser.BlendModes.ADD);
      btn.addAt(shine, 1);
      btn.add(edge);
      this.tweens.add({ targets: edge, alpha: { from: 1, to: 0.35 }, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: shine, x: { from: -R * 1.2, to: R * 1.2 }, duration: 900, repeat: -1, repeatDelay: 500, ease: 'Sine.easeInOut' });
      // la máscara (en pantalla) sigue al círculo mientras el panel entra con su escala
      const fitMask = () => {
        if (!btn.active) return;
        const m = btn.getWorldTransformMatrix();
        mask.clear().fillStyle(0xffffff).fillCircle(m.tx, m.ty, R * m.scaleX);
      };
      shine.setMask(mask.createGeometryMask());
      fitMask();
      // cuenta atrás en vivo
      const tick = this.time.addEvent({
        delay: 250,
        loop: true,
        callback: () => {
          if (!btn.active) return void tick.remove();
          fitMask();
          const now = riskModeStatus();
          bs.setText(now.phase === 'active' ? formatRiskLeft(now.msLeft) : '0:00');
        },
      });
    }
    btn.setSize(R * 2, R * 2).setInteractive({ useHandCursor: true });
    p.add(btn);
    if (live || active) this.tweens.add({ targets: bt, scale: { from: 1, to: 1.1 }, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const status = active ? 'ACTIVO: tus partidas de LIGA valen x2' : rs.phase === 'available' ? 'Disponible HOY' : riskUsedThisWeek() ? 'Ya lo usaste esta semana' : 'Disponible el lunes';
    p.add(this.add.text(0, by + R + 34, status, { fontFamily: FONT, fontSize: '19px', color: active ? '#ffb13b' : live ? '#7dffa8' : '#b8a2ac' }).setOrigin(0.5));
    const close = () => {
      if (!root.active) return;
      this.tweens.add({ targets: root, alpha: 0, duration: 160, onComplete: () => root.destroy() });
    };
    const x = this.add.text(pw / 2 - 30, -ph / 2 + 30, '✕', { fontFamily: FONT, fontSize: '30px', color: '#ffffff' }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    x.on('pointerup', close);
    p.add(x);
    dim.on('pointerup', close);
    // ya ACTIVO: el botón solo muestra el tiempo (no se puede volver a activar)
    if (active) btn.on('pointerup', () => this.toast(RISK_MSG.active));
    else this.holdPress(btn, ring, R + 10, 0xffd23f, () => this.toast('Mantén presionado 2 segundos'), () => this.tryActivateRisk(close));
    root.add([dim, p]);
    root.setAlpha(0);
    p.setScale(0.85);
    this.tweens.add({ targets: root, alpha: 1, duration: 180 });
    this.tweens.add({ targets: p, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  // ---------------------------------------------------------------- barra inferior (imagen)
  /** Alto que ocupa la barra-imagen (contenido visible + margen inferior) para un ancho W. */
  private navImageHeight(W: number) {
    const { x0, y0, x1, y1 } = NAV.box;
    return ((W - NAV.side * 2) / (x1 - x0)) * (y1 - y0) + NAV.bottom;
  }

  /**
   * Barra LIGA · INICIO · EVENTOS como imagen: ocupa todo el ancho (responsivo, se escala
   * con el ancho de la pantalla) y se apoya abajo. Cada tercio tiene su zona táctil.
   */
  private navImage(W: number, H: number, showLeague: boolean) {
    const { x0, y0, x1, y1 } = NAV.box;
    const s = (W - NAV.side * 2) / (x1 - x0);
    const bottom = H - NAV.bottom;
    const top = bottom - (y1 - y0) * s;
    // origen = esquina inferior izquierda del contenido visible (la imagen trae margen transparente)
    // (21-11-2026, usuario) el arte nuevo (nav-bar.png -> barra-inicio.webp) ya trae LIGA / INICIO / TORNEO escritos: ya no se escribe nada encima
    // (25-11-2026) la imagen puede estar achicada: las medidas siguen en px del original (NAV.w), la escala se corrige por el ancho real
    const navK = NAV.w / (this.textures.get(NAV.key).getSourceImage() as { width: number }).width;
    this.add.image(NAV.side, bottom, NAV.key).setOrigin(x0 / NAV.w, y1 / NAV.h).setScale(s * navK).setDepth(100);

    const zone = (from: number, to: number, onClick: () => void) => {
      const zx = NAV.side + (W - NAV.side * 2) * from;
      const zw = (W - NAV.side * 2) * (to - from);
      const hit = this.add.rectangle(zx + zw / 2, (top + bottom) / 2, zw, bottom - top + 16, 0x000000, 0.001).setDepth(102);
      hit.setInteractive({ useHandCursor: true }).on('pointerdown', onClick);
    };
    if (showLeague) zone(0, NAV.split[0], () => this.openRanked());
    zone(NAV.split[0], NAV.split[1], () => undefined); // INICIO (activa)
    zone(NAV.split[1], 1, () => this.openEventos()); // (08-12-2026, usuario) TORNEO = EVENTOS (mapas con dificultades)
  }

  /** (08-12-2026, usuario) EVENTOS: tiebreak contra el bot con dificultades extra (scenes/EventosScene.ts). */
  private openEventos() {
    if (this.rewardsBusy) return;
    if (!isDevMode() && getPlayer().level < EVENTOS.unlockLevel) {
      this.toast(`EVENTOS se abre en el nivel ${EVENTOS.unlockLevel}`);
      return;
    }
    uiSound(this, 'tap');
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Eventos'));
  }

  // ---------------------------------------------------------------- Ranked
  /** Abre las ligas al alcanzar su nivel de desbloqueo. */
  private openRanked() {
    if (getProfile().level < RANKED.unlockLevel) return;
    syncRanked();
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Ranked', { tab: this.leagueMode === '2v2' ? '2v2' : '1v1' })); // abre la pestaña de la liga que se ve en la card
  }

  // ---------------------------------------------------------------- ruletas diarias
  /** "+N EXP" sobre las cards de arriba y animación de sus barras (EXP de la partida recién terminada). */
  private playXpGain(onDone?: () => void) {
    if (!this.sys.isActive()) return;
    const W = this.scale.width;
    const H = this.scale.height;
    const FLY_MS = 520; // vuelo de cada EXP
    const PER_WAVE = 5; // orbes por tarjeta y oleada
    const src = { x: W / 2, y: H * 0.46 };
    // (21-11-2026) en NIVEL MÁXIMO la cuenta ya no gana EXP: solo la recibe el pase
    // (25-11-2026, usuario) el PASE recibe la EXP solo desde su nivel (UNLOCK_LEVEL.pass); antes, solo el nivel de la cuenta
    const cards = this.xpAt.filter((c) => (c.kind === 'pass' ? this.passVisible() : getPlayer().level < MAX_LEVEL)); // (26-11-2026) el PASE recibe la EXP desde el 1.er partido ganado
    const gain = this.xpGain;
    // pantalla oscura; las cards de nivel y pase suben por encima para que resalten
    const dim = this.add.rectangle(0, 0, W, H, 0x02060f, 0).setOrigin(0).setDepth(190);
    this.tweens.add({ targets: dim, fillAlpha: 0.6, duration: 280 });
    const lifted: { obj?: { depth: number; setDepth: (d: number) => unknown }; prev: number }[] = cards.map((c) => {
      const prev = c.obj?.depth ?? 0;
      c.obj?.setDepth(195);
      return { obj: c.obj, prev };
    });
    const mastery = this.masteryGains.find((gain) => masteryLevel(gain.after) === masteryLevel(gain.before) && gain.skin === getProfile().skin);
    if (mastery) this.tweens.add({ targets: dim, fillAlpha: 0.34, duration: 260 });
    if (mastery && this.hero) {
      lifted.push({ obj: this.hero.obj, prev: this.hero.obj.depth });
      this.liftHero(195);
    }
    // total ganado, grande y con aura; baja con cada oleada
    const glow = this.add.circle(src.x, src.y, 150, 0x7ff0ff, 0.22).setBlendMode(Phaser.BlendModes.ADD).setDepth(200).setScale(0.2);
    this.tweens.add({ targets: glow, scale: 1, duration: 420, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: glow, alpha: { from: 0.22, to: 0.1 }, duration: 600, yoyo: true, repeat: -1 });
    const label = this.add.text(src.x, src.y - 62, 'EXP GANADA', { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setDepth(201).setLetterSpacing(3).setAlpha(0);
    const total = this.add.text(src.x, src.y, `+${gain}`, { fontFamily: FONT, fontSize: '96px', color: '#7ff0ff', stroke: '#0a1638', strokeThickness: 12 }).setOrigin(0.5).setDepth(201).setScale(0.3);
    this.tweens.add({ targets: label, alpha: 1, duration: 250 });
    this.tweens.add({ targets: total, scale: 1, duration: 420, ease: 'Back.easeOut' });
    // (27-11-2026, usuario) un solo sonido: el de la oleada (abajo)
    // anillos que salen del total al aparecer
    for (let k = 0; k < 2; k++) {
      const ring = this.add.circle(src.x, src.y, 60, 0x7ff0ff, 0).setStrokeStyle(6, 0x7ff0ff, 0.9).setDepth(200).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 700, delay: k * 220, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    }

    const t0 = 350;
    let arrivals = 0;
    this.time.delayedCall(t0, () => {
      if (!this.sys.isActive()) return;
      sfx(this, 'exp-simple');
      this.tweens.add({ targets: total, scale: 0.3, alpha: 0, duration: 220, ease: 'Quad.easeIn' });
      // (09-12-2026, usuario) "EXP GANADA" también se va apenas salen los orbes hacia las cards
      this.tweens.add({ targets: label, alpha: 0, y: label.y - 12, duration: 260, ease: 'Quad.easeIn' });
    });
    cards.forEach((p) => {
      const r = p.rect;
      for (let o = 0; o < PER_WAVE; o++) {
        this.time.delayedCall(t0 + o * 55, () => {
          if (!this.sys.isActive()) return;
          const orb = this.add.container(src.x + Phaser.Math.Between(-50, 50), src.y + Phaser.Math.Between(-20, 20)).setDepth(202);
          const g = this.add.graphics();
          g.fillStyle(0x7ff0ff, 0.3).fillCircle(0, 0, 30);
          g.fillStyle(0x0a1638, 1).fillCircle(0, 0, 19);
          g.fillStyle(0x1f7bff, 1).fillCircle(0, 0, 16.5);
          g.fillStyle(0x7ff0ff, 1).fillCircle(0, -3, 10);
          const tx = this.add.text(0, 0, 'EXP', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5);
          orb.add([g, tx]).setScale(0.4);
          const sx = orb.x;
          const sy = orb.y;
          // destino: la barra de la card (con un poco de dispersión)
          const dx = p.x + Phaser.Math.Between(-18, 18);
          const dy = p.y + Phaser.Math.Between(-6, 6);
          const arc = Phaser.Math.Between(60, 140);
          const side = (dx < src.x ? -1 : 1) * Phaser.Math.Between(20, 50);
          const k = { v: 0 };
          this.tweens.add({ targets: orb, scale: 1.2, duration: 150 });
          this.tweens.add({
            targets: k,
            v: 1,
            duration: FLY_MS,
            ease: 'Sine.easeIn',
            onUpdate: () => {
              orb.setPosition(sx + (dx - sx) * k.v + Math.sin(k.v * Math.PI) * side, sy + (dy - sy) * k.v - Math.sin(k.v * Math.PI) * arc);
              // estela corta detrás del orbe
              if (Math.random() < 0.5) {
                const tr = this.add.circle(orb.x, orb.y, 6, 0x7ff0ff, 0.6).setDepth(201).setBlendMode(Phaser.BlendModes.ADD);
                this.tweens.add({ targets: tr, alpha: 0, scale: 0.2, duration: 260, onComplete: () => tr.destroy() });
              }
            },
            onComplete: () => {
              orb.destroy();
              const spark = this.add.circle(dx, dy, 8, 0xffffff, 0.9).setDepth(203).setBlendMode(Phaser.BlendModes.ADD);
              this.tweens.add({ targets: spark, scale: 3.4, alpha: 0, duration: 300, onComplete: () => spark.destroy() });
              // al cerrar la último orbe: la card late y suelta lo que recibió
              if (o === PER_WAVE - 1) {
                const flash = this.add.graphics().setDepth(196).setBlendMode(Phaser.BlendModes.ADD);
                flash.fillStyle(0x7ff0ff, 0.45).fillRoundedRect(r.x, r.y, r.w, r.h, 18);
                this.tweens.add({ targets: flash, alpha: 0, duration: 420, onComplete: () => flash.destroy() });
                const ring = this.add.graphics().setDepth(196).setBlendMode(Phaser.BlendModes.ADD);
                ring.lineStyle(5, 0x7ff0ff, 0.95).strokeRoundedRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 20);
                this.tweens.add({ targets: ring, alpha: 0, duration: 520, onComplete: () => ring.destroy() });
                const add = this.add.text(dx, p.y - 8, `+${gain}`, { fontFamily: FONT, fontSize: '34px', color: '#7ff0ff', stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5).setDepth(204).setScale(0.4);
                this.tweens.add({ targets: add, scale: 1, duration: 220, ease: 'Back.easeOut' });
                this.tweens.add({ targets: add, y: p.y - 46, alpha: 0, delay: 380, duration: 520, onComplete: () => add.destroy() });
                arrivals++;
                // última llegada: el resumen "+N EXP" queda sobre cada card un momento y todo se apaga
                if (arrivals === cards.length) this.time.delayedCall(mastery && this.hero ? 60 : 250, () => finish());
              }
            },
          });
        });
      }
    });
    // fin: se va el total, la pantalla se aclara y las cards vuelven a su sitio
    const finish = () => {
      if (!this.sys.isActive()) return;
      this.tweens.add({ targets: [total, label, glow], alpha: 0, duration: 350, onComplete: () => [total, label, glow].forEach((o) => o.destroy()) });
      cards.forEach((p) => {
        const sum = this.add.text(p.x, p.y, `+${gain} EXP`, { fontFamily: FONT, fontSize: '30px', color: '#7ff0ff', stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5).setDepth(204).setScale(0.4);
        this.tweens.add({ targets: sum, scale: 1, duration: 300, ease: 'Back.easeOut' });
        this.tweens.add({ targets: sum, y: p.y - 28, alpha: 0, delay: mastery && this.hero ? 500 : 1400, duration: mastery && this.hero ? 250 : 450, onComplete: () => sum.destroy() }); // con maestría, se van antes
      });
      // (09-12-2026, usuario: "sigue tardando") con MAESTRÍA pendiente empieza YA, sin esperar a que se aclare la pantalla de la EXP
      // (su propio oscurecido entra mientras este se va: no parpadea)
      if (mastery && this.hero) {
        const hl = lifted.find((l) => l.obj === this.hero?.obj);
        if (hl) this.dropHero(hl.prev); // (masteryWave lo sube y luego lo deja en su profundidad de siempre)
        this.tweens.add({ targets: dim, fillAlpha: 0, duration: 250, onComplete: () => {
          dim.destroy();
          lifted.forEach((l) => { if (l.obj !== this.hero?.obj) l.obj?.setDepth(l.prev); });
        } });
        this.masteryWave(mastery, this.scale.width / 2, this.scale.height * 0.46, () => {
          this.masteryGains = this.masteryGains.filter((gain) => gain.skin !== mastery.skin); this.profileRefresh?.();
          onDone?.();
        });
        return;
      }
      this.tweens.add({ targets: dim, fillAlpha: 0, delay: 1100, duration: 500, onComplete: () => {
        dim.destroy();
        lifted.forEach((l) => l.obj?.setDepth(l.prev));
        onDone?.(); // (25-11-2026, usuario) la guía sale apenas termina (antes 6,5 s fijos)
      } });
    };
    if (!cards.length) this.time.delayedCall(t0 + 250, finish);
    // las barras empiezan a llenarse con la primera llegada y siguen mientras entran las oleadas
    const anims = this.xpAnims;
    this.xpAnims = [];
    anims.forEach((f, i) => this.time.delayedCall(650 + FLY_MS + PER_WAVE * 55 + i * 120, f));
  }


  /**
   * (21-11-2026) La RULETA se cerró con el menú ya abierto: lo que ganó se ve pasar a sus cards. EXP → barras del pase y de la cuenta (no la de
   * la cuenta si está en nivel máximo, mismo recorrido que la EXP de una partida: playXpGain); monedas → card de monedas (playCoinGain).
   * Cualquier otro premio (dinero, cosmético, cofre) no cambia nada aquí.
   */
  private wheelClosed() {
    if (!this.sys.isActive() || this.wheelOpenNow()) return;
    const g = this.registry.get('menu.wheelGain') as { coins: number; xp: number; coins2v2?: number } | undefined;
    this.registry.remove('menu.wheelGain');
    const coins = (g?.coins ?? 0) + this.pendingCoins;
    this.pendingCoins = 0;
    const xp = g?.xp ?? 0;
    const c2 = g?.coins2v2 ?? 0;
    // ruleta abierta al volver de una partida: su premio se suma al de la partida y sale todo junto (create, runSeq)
    if (this.returnSeq) {
      this.pendingCoins = coins;
      this.xpGain += xp;
      if (c2 > 0) {
        this.coins2v2Gain += c2;
        this.hold2v2 += c2;
        this.leagueRepaint?.();
      }
      this.returnSeq();
      return;
    }
    const tutorialRewards = !isDevMode() && getPlayer().level < MAX_LEVEL && (this.rewardsBusy || coins > 0 || xp > 0 || c2 > 0);
    if (tutorialRewards) this.setRewardsBusy(true);
    let finished = false;
    const finish = () => {
      if (!tutorialRewards || finished) return;
      finished = true;
      this.setRewardsBusy(false);
      this.passRefresh?.();
      this.refreshGuide();
      if (!this.rewardsBusy) maybeShowTutorial(this);
    };
    // nada que mostrar con orbes: los contadores se ponen al día sin más (por si el premio fue otro)
    if (xp <= 0) {
      this.profileRefresh?.();
      this.passRefresh?.();
    }
    // (21-11-2026, usuario) mismo orden que al volver de una partida: monedas, luego monedas 2V2 y luego la EXP
    let wait = 250;
    if (coins > 0) {
      this.time.delayedCall(wait, () => this.playCoinGain(coins));
      wait += 2600; // lo que dura el vuelo de las monedas (playCoinGain)
    } else this.coinRefresh?.();
    if (c2 > 0) {
      this.hold2v2 += c2; // la card y el contador 2v2 esperan a que lleguen
      this.leagueRepaint?.();
      this.time.delayedCall(wait, () => this.playCoins2v2(c2, () => undefined));
      wait += 2200;
    }
    if (xp > 0) {
      this.xpGain = xp;
      this.xpAnims = [];
      if (getPlayer().level < MAX_LEVEL && this.profileRefresh) this.xpAnims.push(this.profileRefresh);
      if (this.passRefresh && this.passVisible()) this.xpAnims.push(this.passRefresh);
      this.time.delayedCall(wait, () => this.playXpGain(finish));
      if (tutorialRewards) this.time.delayedCall(wait + 9000, finish);
    } else if (tutorialRewards) this.time.delayedCall(wait, finish);
  }

  /**
   * (21-11-2026, usuario) MONEDAS 2V2 ganadas (partida 2v2 y ruleta): el contador de arriba pasa a las monedas 2V2, sale el "+N" con la moneda morada y varias
   * monedas vuelan al monedero (cada una suma su parte). Luego el contador vuelve a las monedas de siempre y sigue `then` (la EXP). Dura ~1,6 s.
   */
  private playCoins2v2(amount: number, then: () => void) {
    const card = this.coinObj;
    const rect = this.coinRect;
    if (!this.sys.isActive() || !card || !rect || amount <= 0) {
      this.hold2v2 = 0;
      this.leagueRepaint?.();
      this.coin2v2Refresh?.();
      then();
      return;
    }
    const wasMode = this.leagueMode;
    this.hold2v2 = Math.max(this.hold2v2, amount);
    // (05-12-2026, usuario) en 1V1 ya no se cambia a la liga 2V2 (escenario y botón JUGAR se quedan igual): solo el MONEDERO de arriba
    // muestra las MONEDAS 2V2 mientras llegan (arranca SIN ellas: hold2v2) y al final vuelve a las monedas de siempre
    if (wasMode === '1v1') {
      this.coin2v2Only = true;
      this.coinModeFn?.(true);
    }
    const W = this.scale.width;
    const src = { x: W / 2, y: this.scale.height * 0.46 };
    const N = Phaser.Math.Clamp(Math.round(4 + amount / 8), 4, 12);
    const gap = Math.min(50, 520 / N);
    const FLY = 540;
    // (21-11-2026, usuario) mismo tiempo que las monedas 1v1 y la EXP: aparecer y asignarse dura lo mismo (la maestría va un poco después, al final)
    const TOTAL_MS = 1500;
    const prevDepth = card.depth;
    card.setDepth(195);
    // (21-11-2026, usuario) oscurecer la pantalla mientras llegan las monedas 2v2 (como la EXP); la card de la liga 2v2 queda encima
    const dim = this.add.rectangle(0, 0, W, this.scale.height, 0x02060f, 0).setOrigin(0).setDepth(190);
    this.tweens.add({ targets: dim, fillAlpha: 0.6, duration: 280 });
    // (21-11-2026, usuario) sin el círculo/glow detrás del "+N" (igual que las monedas 1v1)
    const total = this.add.text(src.x, src.y, `+${amount.toLocaleString('es-CL')}`, { fontFamily: FONT, fontSize: '72px', color: '#e6d2ff', stroke: '#2a1458', strokeThickness: 10 }).setOrigin(0.5).setDepth(201).setScale(0.3);
    const ICON = 84;
    const icon = this.textures.exists('coin-2v2') ? this.add.image(0, src.y, 'coin-2v2').setDisplaySize(ICON, ICON).setDepth(201) : null;
    fitText(total, W - 60 - (icon ? ICON + 12 : 0));
    const ts = total.scale;
    if (icon) {
      const pairW = total.width * ts + 12 + ICON;
      total.setX(src.x - pairW / 2 + (total.width * ts) / 2);
      icon.setX(src.x + pairW / 2 - ICON / 2).setScale(icon.scaleX * 0.3);
      this.tweens.add({ targets: icon, scale: icon.scaleX / 0.3, duration: 300, delay: 60, ease: 'Back.easeOut' });
    }
    total.setScale(ts * 0.3);
    this.tweens.add({ targets: total, scale: ts, duration: 260, ease: 'Back.easeOut' });
    sfx(this, 'recolectar-monedas');
    const dx = rect.x + rect.w * 0.3;
    const dy = rect.y + rect.h / 2;
    const start = this.hold2v2;
    let arrived = 0;
    for (let o = 0; o < N; o++) {
      this.time.delayedCall(180 + o * gap, () => {
        if (!this.sys.isActive()) return;
        const coin = this.textures.exists('coin-2v2') ? this.add.image(0, 0, 'coin-2v2').setDisplaySize(34, 34) : this.add.circle(0, 0, 15, 0x8a4dff).setStrokeStyle(3, 0x2a1458);
        const orb = this.add.container((icon ? icon.x : src.x) + Phaser.Math.Between(-36, 36), src.y + Phaser.Math.Between(-16, 16), [coin]).setDepth(202).setScale(0.5);
        const sx = orb.x;
        const sy = orb.y;
        const arc = Phaser.Math.Between(50, 120);
        const side = (dx < src.x ? -1 : 1) * Phaser.Math.Between(20, 60);
        const k = { v: 0 };
        this.tweens.add({ targets: orb, scale: 1, duration: 140 });
        this.tweens.add({
          targets: k,
          v: 1,
          duration: FLY,
          ease: 'Sine.easeIn',
          onUpdate: () => {
            orb.setPosition(sx + (dx - sx) * k.v + Math.sin(k.v * Math.PI) * side, sy + (dy - sy) * k.v - Math.sin(k.v * Math.PI) * arc);
            orb.setAngle(k.v * 360);
          },
          onComplete: () => {
            orb.destroy();
            arrived++;
            this.hold2v2 = start - Math.round((start * arrived) / N);
            this.coin2v2Refresh?.();
            this.leagueRepaint?.();
            const spark = this.add.circle(dx, dy, 7, 0xffffff, 0.9).setDepth(203).setBlendMode(Phaser.BlendModes.ADD);
            this.tweens.add({ targets: spark, scale: 3, alpha: 0, duration: 260, onComplete: () => spark.destroy() });
            this.tweens.add({ targets: card, scale: { from: 1.08, to: 1 }, duration: 140 });
          },
        });
      });
    }
    // fin fijo (aunque alguna moneda se atrase): se apagan los textos, el contador queda completo y vuelve a las monedas de siempre
    this.time.delayedCall(TOTAL_MS, () => {
      if (!this.sys.isActive()) return void dim.destroy();
      this.hold2v2 = 0;
      this.coin2v2Refresh?.();
      this.leagueRepaint?.();
      card.setDepth(prevDepth);
      this.tweens.add({ targets: dim, fillAlpha: 0, duration: 300, onComplete: () => dim.destroy() });
      const outs = [total, ...(icon ? [icon] : [])];
      this.tweens.add({ targets: outs, alpha: 0, duration: 200, onComplete: () => outs.forEach((x) => x.destroy()) });
      const flash = this.add.graphics().setDepth(196).setBlendMode(Phaser.BlendModes.ADD);
      flash.fillStyle(0xb06bff, 0.45).fillRoundedRect(rect.x, rect.y, rect.w, rect.h, rect.h / 2);
      this.tweens.add({ targets: flash, alpha: 0, duration: 420, onComplete: () => flash.destroy() });
      this.time.delayedCall(500, () => {
        if (this.coin2v2Only) {
          this.coin2v2Only = false;
          if (this.sys.isActive() && this.leagueMode === '1v1') this.coinModeFn?.(false);
        }
        then();
      });
    });
  }

  /**
   * (18-11-2026, usuario) Monedas ganadas en la partida (apuesta, partida y misiones): el total sale en el centro y varias monedas
   * (más cuanto más ganaste) vuelan al MONEDERO de arriba; cada una suma su parte al saldo. Dura ≤ 1,5 s y luego `then` (la EXP).
   */
  private playMatchCoins(amount: number, then: () => void) {
    this.matchCoins = 0;
    const card = this.coinObj;
    const rect = this.coinRect;
    const set = this.coinSet;
    if (!this.sys.isActive() || !card || !rect || !set || amount <= 0) {
      this.coinRefresh?.();
      then();
      return;
    }
    const TOTAL_MS = 1500;
    const FLY = 560;
    const N = Phaser.Math.Clamp(Math.round(4 + amount / 15), 4, 16);
    const gap = Math.min(50, 560 / N);
    const W = this.scale.width;
    const src = { x: W / 2, y: this.scale.height * 0.46 };
    const base = getPlayer().coins - amount - this.pendingCoins; // lo que muestra el monedero antes de que lleguen
    set(base);
    const prevDepth = card.depth;
    card.setDepth(195);
    // (21-11-2026, usuario) oscurecer la pantalla mientras llegan las monedas (como la EXP), para verlas mejor; la card de monedas queda encima
    const dim = this.add.rectangle(0, 0, W, this.scale.height, 0x02060f, 0).setOrigin(0).setDepth(190);
    this.tweens.add({ targets: dim, fillAlpha: 0.6, duration: 280 });
    // (21-11-2026, usuario) sin el círculo/glow dorado detrás del "+N" de las monedas
    const total = this.add.text(src.x, src.y, `+${amount.toLocaleString('es-CL')}`, { fontFamily: FONT, fontSize: '72px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 10 }).setOrigin(0.5).setDepth(201).setScale(0.3);
    // (18-11-2026, usuario) la cifra lleva al lado el icono de MONEDAS (monedas.webp), el par centrado; las monedas salen del icono
    const ICON = 92;
    const icon = this.textures.exists('daily-coins-art') ? this.add.image(0, src.y, 'daily-coins-art').setDepth(201) : null;
    fitText(total, W - 60 - (icon ? ICON + 12 : 0));
    const ts = total.scale;
    if (icon) {
      const is = Math.min(ICON / icon.width, ICON / icon.height);
      const pairW = total.width * ts + 12 + ICON;
      total.setX(src.x - pairW / 2 + (total.width * ts) / 2);
      icon.setX(src.x + pairW / 2 - ICON / 2).setScale(is * 0.3);
      this.tweens.add({ targets: icon, scale: is, duration: 300, delay: 60, ease: 'Back.easeOut' });
    }
    total.setScale(ts * 0.3);
    this.tweens.add({ targets: total, scale: ts, duration: 260, ease: 'Back.easeOut' });
    if (amount >= 100) sfx(this, 'recolectar-monedas'); // (26-11-2026, usuario) suena a MUCHAS monedas: con menos de 100, sin sonido
    const dx = rect.x + rect.w * 0.3;
    const dy = rect.y + rect.h / 2;
    let arrived = 0;
    for (let o = 0; o < N; o++) {
      this.time.delayedCall(180 + o * gap, () => {
        if (!this.sys.isActive()) return;
        const coin = this.textures.exists('coin-1') ? this.add.image(0, 0, 'coin-1').setDisplaySize(34, 34) : this.add.circle(0, 0, 15, 0xffd23f).setStrokeStyle(3, 0x7a4a00);
        const orb = this.add.container((icon ? icon.x : src.x) + Phaser.Math.Between(-36, 36), src.y + Phaser.Math.Between(-16, 16), [coin]).setDepth(202).setScale(0.5);
        const sx = orb.x;
        const sy = orb.y;
        const arc = Phaser.Math.Between(50, 120);
        const side = (dx < src.x ? -1 : 1) * Phaser.Math.Between(20, 60);
        const k = { v: 0 };
        this.tweens.add({ targets: orb, scale: 1, duration: 140 });
        this.tweens.add({
          targets: k,
          v: 1,
          duration: FLY,
          ease: 'Sine.easeIn',
          onUpdate: () => {
            orb.setPosition(sx + (dx - sx) * k.v + Math.sin(k.v * Math.PI) * side, sy + (dy - sy) * k.v - Math.sin(k.v * Math.PI) * arc);
            orb.setAngle(k.v * 360);
          },
          onComplete: () => {
            orb.destroy();
            arrived++;
            set(base + Math.round((amount * arrived) / N));
            const spark = this.add.circle(dx, dy, 7, 0xffffff, 0.9).setDepth(203).setBlendMode(Phaser.BlendModes.ADD);
            this.tweens.add({ targets: spark, scale: 3, alpha: 0, duration: 260, onComplete: () => spark.destroy() });
            this.tweens.add({ targets: card, scale: { from: 1.08, to: 1 }, duration: 140 });
            if (arrived === N) {
              const flash = this.add.graphics().setDepth(196).setBlendMode(Phaser.BlendModes.ADD);
              flash.fillStyle(0xffd23f, 0.45).fillRoundedRect(rect.x, rect.y, rect.w, rect.h, rect.h / 2);
              this.tweens.add({ targets: flash, alpha: 0, duration: 420, onComplete: () => flash.destroy() });
              const outs = [total, ...(icon ? [icon] : [])];
              this.tweens.add({ targets: outs, alpha: 0, duration: 200, onComplete: () => outs.forEach((x) => x.destroy()) });
            }
          },
        });
      });
    }
    // (18-11-2026, usuario) lo que también sumó a la LIGA (apuesta Ranked ganada): otras monedas, a la vez, vuelan a su card
    const lg = this.leagueHold;
    const lc = this.leagueObj;
    const lr = this.leagueRect;
    const NL = Math.min(10, N);
    let lArrived = 0;
    if (lg > 0 && lc && lr && this.leagueRepaint) {
      const lPrev = lc.depth;
      lc.setDepth(195);
      const ldx = lr.x + lr.w * 0.55;
      const ldy = lr.y + lr.h * 0.7;
      for (let o = 0; o < NL; o++) {
        this.time.delayedCall(180 + gap / 2 + o * Math.min(55, 560 / NL), () => {
          if (!this.sys.isActive()) return;
          const coin = this.textures.exists('coin-1') ? this.add.image(0, 0, 'coin-1').setDisplaySize(30, 30) : this.add.circle(0, 0, 13, 0xffd23f).setStrokeStyle(3, 0x7a4a00);
          const orb = this.add.container(src.x + Phaser.Math.Between(-50, 50), src.y + Phaser.Math.Between(-16, 16), [coin]).setDepth(202).setScale(0.5);
          const sx = orb.x;
          const sy = orb.y;
          const arc = Phaser.Math.Between(50, 120);
          const side = (ldx < src.x ? -1 : 1) * Phaser.Math.Between(20, 60);
          const k = { v: 0 };
          this.tweens.add({ targets: orb, scale: 1, duration: 140 });
          this.tweens.add({
            targets: k,
            v: 1,
            duration: FLY,
            ease: 'Sine.easeIn',
            onUpdate: () => {
              orb.setPosition(sx + (ldx - sx) * k.v + Math.sin(k.v * Math.PI) * side, sy + (ldy - sy) * k.v - Math.sin(k.v * Math.PI) * arc);
              orb.setAngle(-k.v * 360);
            },
            onComplete: () => {
              orb.destroy();
              lArrived++;
              this.leagueHold = lg - Math.round((lg * lArrived) / NL);
              this.leagueRepaint?.();
              const spark = this.add.circle(ldx, ldy, 7, 0xffffff, 0.9).setDepth(203).setBlendMode(Phaser.BlendModes.ADD);
              this.tweens.add({ targets: spark, scale: 3, alpha: 0, duration: 260, onComplete: () => spark.destroy() });
              if (lArrived === NL) {
                const flash = this.add.graphics().setDepth(196).setBlendMode(Phaser.BlendModes.ADD);
                flash.fillStyle(0xffc24a, 0.4).fillRoundedRect(lr.x, lr.y, lr.w, lr.h, 20);
                this.tweens.add({ targets: flash, alpha: 0, duration: 420, onComplete: () => flash.destroy() });
                const add = this.add.text(ldx, lr.y - 6, `+${lg.toLocaleString('es-CL')}`, { fontFamily: FONT, fontSize: '28px', color: '#ffc24a', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setDepth(204).setScale(0.4);
                this.tweens.add({ targets: add, scale: 1, duration: 200, ease: 'Back.easeOut' });
                this.tweens.add({ targets: add, y: lr.y - 36, alpha: 0, delay: 500, duration: 450, onComplete: () => add.destroy() });
              }
            },
          });
        });
      }
      this.time.delayedCall(TOTAL_MS, () => lc.active && lc.setDepth(lPrev));
    }
    // fin fijo a los 1,5 s (aunque alguna moneda se atrase): la EXP no espera más
    this.time.delayedCall(TOTAL_MS, () => {
      if (!this.sys.isActive()) return void dim.destroy();
      card.setDepth(prevDepth);
      this.tweens.add({ targets: dim, fillAlpha: 0, duration: 300, onComplete: () => dim.destroy() });
      if (arrived < N) set(base + amount);
      if (this.leagueHold > 0) {
        this.leagueHold = 0;
        this.leagueRepaint?.();
      }
      this.time.delayedCall(600, () => this.coinSet && (this.coinObj?.getData('text') as Phaser.GameObjects.Text | undefined)?.setColor('#ffffff'));
      then();
    });
  }

  /** (21-11-2026) Las MONEDAS que dio la ruleta salen del centro y llegan a la card de monedas, que sube su saldo con un destello. */
  private playCoinGain(amount: number) {
    const card = this.coinObj;
    const rect = this.coinRect;
    if (!this.sys.isActive() || !card || !rect || this.wheelOpenNow()) {
      this.coinRefresh?.();
      return;
    }
    const W = this.scale.width;
    const H = this.scale.height;
    const src = { x: W / 2, y: H * 0.46 };
    const dim = this.add.rectangle(0, 0, W, H, 0x02060f, 0).setOrigin(0).setDepth(190);
    this.tweens.add({ targets: dim, fillAlpha: 0.6, duration: 280 });
    const prevDepth = card.depth;
    card.setDepth(195);
    // (05-12-2026, usuario) sin el círculo amarillo detrás de MONEDAS GANADAS (ruleta / premios): basta el opaco del fondo
    const label = this.add.text(src.x, src.y - 62, 'MONEDAS GANADAS', { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setDepth(201).setLetterSpacing(3).setAlpha(0);
    const total = this.add.text(src.x, src.y, `+${amount.toLocaleString('es-CL')}`, { fontFamily: FONT, fontSize: '96px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 12 }).setOrigin(0.5).setDepth(201).setScale(0.3);
    // (18-11-2026, usuario) la cifra lleva al lado el icono de MONEDAS (monedas.webp); el par queda centrado
    const ICON = 104;
    const hasIcon = this.textures.exists('daily-coins-art');
    fitText(total, W - 60 - (hasIcon ? ICON + 14 : 0));
    const fs = total.scale;
    total.setScale(0.3);
    const icon = hasIcon ? this.add.image(0, src.y, 'daily-coins-art').setDepth(201) : null;
    if (icon) {
      icon.setScale(Math.min(ICON / icon.width, ICON / icon.height));
      const pairW = total.width * fs + 14 + ICON;
      total.setX(src.x - pairW / 2 + (total.width * fs) / 2);
      icon.setX(src.x + pairW / 2 - ICON / 2);
      const is = icon.scale;
      icon.setScale(is * 0.3);
      this.tweens.add({ targets: icon, scale: is, duration: 420, delay: 80, ease: 'Back.easeOut' });
    }
    this.tweens.add({ targets: label, alpha: 1, duration: 250 });
    this.tweens.add({ targets: total, scale: fs, duration: 420, ease: 'Back.easeOut' });
    if (amount >= 100) sfx(this, 'recolectar-monedas'); // (26-11-2026, usuario) suena a MUCHAS monedas: con menos de 100, sin sonido
    const dx = rect.x + rect.w * 0.3;
    const dy = rect.y + rect.h / 2;
    const N = 10;
    let arrived = 0;
    for (let o = 0; o < N; o++) {
      this.time.delayedCall(700 + o * 70, () => {
        if (!this.sys.isActive()) return;
        const coin = this.textures.exists('coin-1') ? this.add.image(0, 0, 'coin-1').setDisplaySize(38, 38) : this.add.circle(0, 0, 17, 0xffd23f).setStrokeStyle(3, 0x7a4a00);
        // las monedas salen del icono de monedas (si lo hay) y van al monedero
        const ox = icon ? icon.x : src.x;
        const orb = this.add.container(ox + Phaser.Math.Between(-40, 40), src.y + Phaser.Math.Between(-20, 20), [coin]).setDepth(202).setScale(0.4);
        const sx = orb.x;
        const sy = orb.y;
        const arc = Phaser.Math.Between(60, 140);
        const side = (dx < src.x ? -1 : 1) * Phaser.Math.Between(20, 60);
        const k = { v: 0 };
        this.tweens.add({ targets: orb, scale: 1.1, duration: 150 });
        this.tweens.add({
          targets: k,
          v: 1,
          duration: 560,
          ease: 'Sine.easeIn',
          onUpdate: () => orb.setPosition(sx + (dx - sx) * k.v + Math.sin(k.v * Math.PI) * side, sy + (dy - sy) * k.v - Math.sin(k.v * Math.PI) * arc),
          onComplete: () => {
            orb.destroy();
            const spark = this.add.circle(dx, dy, 8, 0xffffff, 0.9).setDepth(203).setBlendMode(Phaser.BlendModes.ADD);
            this.tweens.add({ targets: spark, scale: 3.2, alpha: 0, duration: 300, onComplete: () => spark.destroy() });
            this.tweens.add({ targets: card, scale: { from: 1.08, to: 1 }, duration: 160 });
            if (++arrived === N) {
              // llegó la última: el saldo sube con la card encendida y se apaga todo
              this.coinRefresh?.();
              const flash = this.add.graphics().setDepth(196).setBlendMode(Phaser.BlendModes.ADD);
              flash.fillStyle(0xffd23f, 0.45).fillRoundedRect(rect.x, rect.y, rect.w, rect.h, rect.h / 2);
              this.tweens.add({ targets: flash, alpha: 0, duration: 520, onComplete: () => flash.destroy() });
              const add = this.add.text(dx + 30, rect.y - 6, `+${amount.toLocaleString('es-CL')}`, { fontFamily: FONT, fontSize: '34px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0.5).setDepth(204).setScale(0.4);
              this.tweens.add({ targets: add, scale: 1, duration: 220, ease: 'Back.easeOut' });
              this.tweens.add({ targets: add, y: rect.y - 44, alpha: 0, delay: 600, duration: 520, onComplete: () => add.destroy() });
              const outs = [total, label, ...(icon ? [icon] : [])];
              this.tweens.add({ targets: outs, alpha: 0, duration: 350, onComplete: () => outs.forEach((x) => x.destroy()) });
              this.tweens.add({
                targets: dim,
                fillAlpha: 0,
                delay: 700,
                duration: 450,
                onComplete: () => {
                  dim.destroy();
                  card.setDepth(prevDepth);
                },
              });
            }
          },
        });
      });
    }
    // los orbes arrancan cuando el total ya se leyó: se va bajando el número a medida que salen
    this.time.delayedCall(700, () => this.tweens.add({ targets: total, scale: { from: 1.15, to: 1 }, duration: 300, ease: 'Back.easeOut' }));
  }

  /** Devuelve true si se abrió sola una ruleta recién ganada. */
  private dailyWheels(W: number, playY: number): boolean {
    syncWheels();
    // mismo ancho que la fila JUGAR + 2v2 (márgenes 26) y su misma forma inclinada
    const w = W - 52;
    // primera vez en el menú (viene del CARGANDO): la cascada de ruletas espera al fundido; después, sin espera
    const fromLoading = !this.registry.get('menu.entered');
    this.registry.set('menu.entered', true);
    // COFRE EVOLUTIVO (15-11-2026): card pequeña con la forma de RULETAS DIARIAS, justo encima a la derecha (ui/ChestButton.ts)
    // solo si hay cofre (ganado en la ruleta); borde derecho alineado con el de la card de ruletas
    const cw = 102; // (21-11-2026, usuario) del tamaño de la card de DIARIO (antes 150x104); el borde de abajo sigue donde estaba
    const ch = 84;
    // (02-12-2026, usuario) en el TUTORIAL la card de RULETAS no se ve (salvo con una ruleta ganada sin cobrar): el cofre baja a su sitio
    // (antes quedaba flotando arriba, donde iría sobre esa card). Si la card aparece, el cofre vuelve a subir.
    const chestHighY = playY - 54 - 14 - 52 - 104 - 30 + (104 - ch) / 2;
    const chestLowY = playY - 54 - 14 - 52;
    const chestY = () => (!isDevMode() && getPlayer().level < DAILY_WHEELS_UNLOCK_LEVEL && unclaimedTutorialWheel() < 0 ? chestLowY : chestHighY);
    const makeChest = (awaitingArrival = false) => chestButton(this, W - 26 - cw / 2, chestY(), (m) => this.toast(m), cw, ch, awaitingArrival);
    const arrivalKey = 'menu.chestArrival';
    const savedChest = getPlayer().chest;
    const awaitingArrival = !!savedChest && this.registry.get(arrivalKey) === savedChest.readyAt;
    if (!awaitingArrival) this.registry.remove(arrivalKey);
    let chestMove: Phaser.Tweens.Tween | undefined;
    let chest = makeChest(awaitingArrival);
    let prevLv = savedChest?.level ?? -1;
    let flyLv = awaitingArrival ? prevLv : -1;
    let flying = false;
    // El primer cofre aparece al llegar a la tarjeta. El registro conserva la llegada pendiente si se reinicia el menú.
    const offChest = onPlayerChange((s) => {
      const lv = s.chest?.level ?? -1;
      if (!s.chest) {
        this.registry.remove(arrivalKey);
        flyLv = -1;
      } else if (lv > prevLv) {
        if (prevLv < 0) {
          this.registry.set(arrivalKey, s.chest.readyAt);
          chest?.card.destroy();
          chest = makeChest(true);
        }
        flyLv = lv;
      }
      prevLv = lv;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => offChest());
    this.time.addEvent({
      delay: 150,
      loop: true,
      callback: () => {
        // (02-12-2026) el cofre sigue a la card de RULETAS del tutorial (abajo si no se ve, arriba si aparece)
        const target = chest;
        if (!target?.card.active || flying) return;
        const { card } = target;
        if (flyLv < 0) {
          const ty = chestY();
          if (Math.abs(card.y - ty) > 1 && !chestMove?.isPlaying()) chestMove = this.tweens.add({ targets: card, y: ty, duration: 260, ease: 'Sine.easeInOut' });
          return;
        }
        if (this.scene.isActive(WheelScene.KEY) || chestMove?.isPlaying()) return;
        const lv = flyLv;
        flyLv = -1;
        flying = true;
        const W2 = this.scale.width;
        const img = chestImage(this, W2 / 2, this.scale.height * 0.45, Math.min(220, W2 * 0.5), lv).setDepth(9500);
        img.setScale(img.scaleX * 0.3).setAlpha(0);
        const s0 = img.scaleX / 0.3;
        this.tweens.add({ targets: img, scaleX: s0, scaleY: s0, alpha: 1, duration: 280, ease: 'Back.easeOut' });
        this.tweens.add({
          targets: img,
          x: card.x,
          y: card.y,
          scaleX: s0 * 0.3,
          scaleY: s0 * 0.3,
          delay: 650,
          duration: 520,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            img.destroy();
            flying = false;
            if (chest !== target || !card.active) return;
            target.reveal();
            if (!card.active) return;
            this.registry.remove(arrivalKey);
            uiSound(this, 'card');
            this.tweens.add({ targets: card, scale: 1.22, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
          },
        });
      },
    });
    // (27-11-2026, usuario) TUTORIAL (bajo el nivel 12, sin modo desarrollo):
    // sin ruletas diarias; la card solo aparece si quedó una ruleta tutorial sin cobrar.
    // Desde nivel 12 se libera permanentemente la fila normal de ruletas diarias.
    const tutCard = !isDevMode() && getPlayer().level < DAILY_WHEELS_UNLOCK_LEVEL;
    // (09-12-2026, usuario) a 14 px de JUGAR / 2v2: el mismo espacio que hay entre JUGAR y 2v2 (antes 18; el cofre y RIESGO bajan con ella)
    new DailyWheels(this, W / 2, playY - 54 - 14 - 52, w, {
      onOpen: (i) => {
        if (!tutCard) return void openWheel(this, i);
        const iw = unclaimedTutorialWheel();
        if (iw >= 0) openWheel(this, iw, { bonus: true });
      },
      ...(tutCard ? { tutorialPending: () => unclaimedTutorialWheel() >= 0 } : {}),
      onToast: (m) => this.toast(m),
      fromLoading,
    });
    if (this.wheelOpenNow()) return true;
    // La ruleta del tutorial también puede abrirse al entrar al menú con un giro pendiente.
    const tutAuto = tutorialWheelToPresent();
    if (tutAuto >= 0) {
      markTutorialWheelPresented(tutAuto);
      // (27-11-2026, usuario) primero la RULETA y luego el menú: el menú no se ve hasta que la ruleta lo tapa
      this.cameras.main.setVisible(false);
      openWheel(this, tutAuto, { bonus: true });
      whenWheelReady(this, () => this.time.delayedCall(150, () => this.cameras.main.setVisible(true)));
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- fila JUGAR + 2v2
  /**
   * Fila de modos: JUGAR (≈70 %, amarillo, principal) y 2v2 (≈30 %, gris, bloqueado).
   * Ambos comparten la misma forma inclinada del botón JUGAR original, dibujada por código.
   */
  private playRow(W: number, y: number, onPlay: (bet: number | null) => void, onDoubles: () => void) {
    this.playRowArgs = { W, y, onPlay, onDoubles };
    this.layoutPlayRow();
  }

  /** datos de la fila JUGAR / 2v2 (para rearmarla al cambiar la liga elegida en la card) y sus objetos */
  private playRowArgs: { W: number; y: number; onPlay: (bet: number | null) => void; onDoubles: () => void } | null = null;
  private playRowObjs: Phaser.GameObjects.GameObject[] = [];

  /**
   * (19-11-2026, usuario) La fila depende de la LIGA elegida en la card de la derecha del PASE (`leagueMode`):
   *  - LIGA (1v1, al entrar al menú): JUGAR GRANDE a la izquierda con la apuesta (moneda, x1) y la (i), como siempre; "2v2" chico a la derecha, solo el texto.
   *  - LIGA 2V2: "1v1" chico a la izquierda, solo el texto (sin moneda ni x1); 2v2 GRANDE a la derecha con su apuesta en monedas 2v2.
   * Tocar el botón chico elige esa liga (como tocar su pestaña): el botón crece con su apuesta y desde ahí se juega.
   */
  private layoutPlayRow() {
    const a = this.playRowArgs;
    if (!a) return;
    for (const o of this.playRowObjs) if (o.active) o.destroy();
    const before = new Set(this.children.list);
    const { W, y, onPlay } = a;
    const margin = 26;
    const gap = 14;
    const h = 108;
    const avail = W - margin * 2 - gap;
    const two = this.leagueMode === '2v2';
    const lw = Math.round(avail * (two ? 0.3 : 0.7)); // izquierda: 1v1 (grande en LIGA, chico en LIGA 2V2)
    const rw = avail - lw; // derecha: 2v2
    const lx = margin + lw / 2;
    const rx = margin + lw + gap + rw / 2;
    this.modeRects = [
      { x: lx, y, w: lw, h },
      { x: rx, y, w: rw, h },
    ];
    const dev = isDevMode();
    if (two) {
      // 1v1 chico: solo el texto; elige la LIGA de siempre
      arcadeButton(this, lx, y, lw, h, '1v1', () => this.setLeagueMode('1v1'), { palette: 'yellow', noShadow: true }); // (08-12-2026, usuario) sin la sombra 3D
      // 2v2 grande: con la apuesta en MONEDAS 2V2 (x1 / x2); tocarlo abre el diálogo ELEGIR AMIGO / JUGAR
      this.doublesBtn = doublesPlayButton(this, rx, y, rw, h, () => this.openDoublesMenu(), !dev);
    } else {
      // JUGAR grande: Liga en desarrollo y apuesta fija en los niveles correspondientes del tutorial.
      const tutorialBet = tutorialBetLevel(getPlayer().level, dev);
      if (dev || tutorialBet) rankedPlayButton(this, lx, y, lw, h, onPlay, { noShadow: true, tutorial: tutorialBet });
      else arcadeButton(this, lx, y, lw, h, 'JUGAR', () => onPlay(null), { palette: 'yellow', noShadow: true });
      // 2v2 chico: solo el texto; elige la LIGA 2V2
      // (21-11-2026, usuario) un solo toque: cambia a la LIGA 2V2 (el botón se agranda) Y abre ya el diálogo (antes hacían falta dos toques)
      const locked = !dev && getPlayer().level < DOUBLES_LEVEL;
      const b2 = arcadeButton(this, rx, y, rw, h, '2v2', () => {
        if (locked) return this.toast(`Se desbloquea en el nivel ${DOUBLES_LEVEL}`);
        this.openDoublesMenu();
      }, { palette: locked ? 'grey' : 'purple' });
      this.doublesSmallBtn = b2;
      // (28-11-2026, usuario) en el tutorial, bloqueado: candado y "NIVEL 10" sobre el botón
      if (locked) this.lockTag(b2, rw, h, `NIVEL ${DOUBLES_LEVEL}`);
    }
    this.playRowObjs = this.children.list.filter((o) => !before.has(o));
    this.rebuildRiskGlow(); // el brillo del MODO RIESGO sigue a los botones nuevos
  }

  /** (28-11-2026, usuario) etiqueta de BLOQUEADO sobre un botón: candado arriba a la derecha y una píldora dorada abajo ("NIVEL n") */
  private lockTag(btn: Phaser.GameObjects.Container, w: number, h: number, label: string) {
    const lk = this.add.graphics({ x: w / 2 - 26, y: -h / 2 + 22 });
    lk.fillStyle(0x0a1638, 1).fillCircle(0, 2, 19);
    lk.lineStyle(4, 0xffd23f, 1).beginPath().arc(0, -2, 7, Math.PI, 0).strokePath();
    lk.lineBetween(-7, -2, -7, 3).lineBetween(7, -2, 7, 3);
    lk.fillStyle(0xffd23f, 1).fillRoundedRect(-10, 2, 20, 14, 3);
    lk.fillStyle(0x0a1638, 1).fillCircle(0, 8, 2.5);
    const t = this.add.text(0, 0, label, { fontFamily: FONT, fontSize: '17px', color: '#0a1638' }).setOrigin(0.5).setLetterSpacing(1);
    const pw = t.width + 26;
    const pill = this.add.graphics();
    pill.fillStyle(0x0a1638, 1).fillRoundedRect(-pw / 2 - 2, -15, pw + 4, 30, 15);
    pill.fillStyle(0xffd23f, 1).fillRoundedRect(-pw / 2, -13, pw, 26, 13);
    const tag = this.add.container(0, h / 2 - 4, [pill, t]);
    btn.add([lk, tag]);
  }

  /** el botón 2v2 grande de la fila (en LIGA 2V2): su píldora de apuesta se repinta cuando la apuesta cambia desde el diálogo */
  private doublesBtn: Phaser.GameObjects.Container | null = null;
  /** (03-12-2026) el 2v2 chico de la fila (LIGA 1v1): vibra al presentarse disponible en el nivel 11 (DOUBLES_LEVEL) */
  private doublesSmallBtn: Phaser.GameObjects.Container | null = null;

  /** Diálogo del 2v2 (INVITAR AMIGO / JUGAR 2V2 con la apuesta en monedas 2v2). Lo abren el botón 2v2 grande y, de un solo toque, el 2v2 chico. */
  private openDoublesMenu() {
    const p = getPlayer();
    if (!isDevMode() && p.level < DOUBLES_LEVEL) return this.toast(`2v2 desde el nivel ${DOUBLES_LEVEL}`);
    if (!isDevMode() && guidedStep(p.level, p.tutorial) === 'bet') return this.toast('Completa la apuesta del tutorial en 1v1');
    // (03-12-2026, usuario) nivel 11 (guía): directo al partido 2v2 con 3 bots (compañero y 2 rivales); al empezar, TENDRÁS UN COMPAÑERO
    if (!isDevMode() && guidedStep(p.level, p.tutorial) === 'l11') {
      if (this.rewardsBusy) return;
      uiSound(this, 'play');
      this.guideOverlay?.destroy();
      this.guideOverlay = undefined;
      this.cameras.main.fadeOut(200, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Matchmaking', { unranked: false, from: 'Menu', mode: '2v2', intro2v2: true }));
      return;
    }
    this.setLeagueMode('2v2');
    const a = this.playRowArgs;
    if (!a) return;
    // (03-12-2026, usuario) desde el nivel 12 se apuesta en 2v2: el diálogo trae la tarjeta de apuesta y, la primera vez, su instrucción
    const canBet = isDevMode() || p.level >= BET_2V2_LEVEL;
    openDoublesDialog(this, {
      plain: !canBet,
      teachBet: !isDevMode() && canBet && !(p.tutorial ?? []).includes(GUIDE.bet2v2),
      onTaught: () => commit((s) => markTutorialSeen(s, GUIDE.bet2v2)),
      onPlay: a.onDoubles,
      onChoosePartner: () => this.invitePartner(),
      onChange: () => (this.doublesBtn?.getData('redraw') as (() => void) | undefined)?.(),
    });
  }

  /** (03-12-2026, usuario) INVITAR AMIGO de compañero 2v2 (desde el diálogo 2v2 o tocando el hueco libre junto a tu personaje) */
  private invitePartner() {
    const repo = friendsRepository();
    openFriendsDialog(this, (m) => this.toast(m), repo, (friend) => {
      // la invitación le llega al amigo (ui/DuelDialogs.ts); si acepta, los dos van juntos a la búsqueda 2v2 (sala privada)
      challengeFriend(this, repo, friend, (m) => this.toast(m), () => {
        this.previewPartnerSkin = friend.skin;
        this.refreshLeagueStage?.();
      }, '2v2', () => {
        // rechazó, no respondió o cancelaste: el hueco vuelve a quedar libre (sin compañero)
        if (this.previewPartnerSkin !== friend.skin || !this.sys.isActive()) return;
        this.previewPartnerSkin = null;
        this.refreshLeagueStage?.();
      });
    });
  }

  /** (19-11-2026) Elige la liga de la card (LIGA / LIGA 2V2): repinta la card, el contador de monedas de arriba y la fila JUGAR / 2v2. */
  private setLeagueMode(m: '1v1' | '2v2') {
    if (m === '2v2' && !isDevMode() && getPlayer().level < DOUBLES_LEVEL) return;
    if (this.leagueMode === m) return;
    this.leagueMode = m;
    this.refreshLeagueStage?.();
    this.leagueRepaint?.();
    this.coinModeFn?.(m === '2v2'); // el contador de monedas de arriba pasa a las MONEDAS 2V2 (y vuelve)
    this.layoutPlayRow();
  }

  private setupLeagueStage(W: number, H: number, feetY: number, p: ReturnType<typeof getProfile>) {
    const bg = this.add.image(W / 2, H, 'menu-bg').setOrigin(0.5, 1).setScrollFactor(0).setDepth(-3);
    this.add.rectangle(0, 0, W, H, 0x04122e, 0.25).setOrigin(0).setDepth(-2);

    const soloX = W / 2 + HERO_SHIFT_X;
    const leftEdge = Math.min(244, W * 0.35);
    const laneWidth = (W - 24 - leftEdge) / 2;
    const partnerX = leftEdge + laneWidth / 2;
    const playerX = partnerX + laneWidth;
    const duoWidth = laneWidth - 14;
    const soloHeight = Math.min(HERO_H, feetY + 8 - 170);
    // (03-12-2026, usuario: "los personajes más grandes") en 2v2 más altos (antes tope 465) y pueden montarse un poco sobre el carril del lado
    const duoHeight = Math.min(soloHeight, 620);
    const duoFitW = laneWidth * 1.3;
    // En 2v2 los dos personajes quedan un poco más arriba para respirar mejor bajo la card.
    const duoFeetY = feetY - 52;
    const shadow = this.add.ellipse(soloX, feetY, 460, 90, 0x0a1a3a, 0.5).setDepth(-1);
    const partnerShadow = this.add.ellipse(partnerX, duoFeetY, duoWidth, 40, 0x0a1a3a, 0.5).setDepth(-1);

    const portrait = addPortrait(this, p.skin as SkinId, soloX, feetY + 8, soloHeight);
    const actor = portrait ? undefined : new Character(this, soloX - 10, feetY, playerLook(p.skin), 'front').setScale(4.8);
    const player = portrait ?? actor!;
    const pet = addPetIdle(this, getPlayer().equipped.mascota)?.setPosition(soloX, feetY + 8).setOrigin(0.5, 1).setDepth(0.05).setVisible(false) // (refreshLeagueStage la coloca) (09-12-2026) DELANTE del personaje: en el menú no hay sitio a su derecha y quedaba tapada
    const heroBounds = player.getBounds();
    this.hero = { obj: player, rect: { x: heroBounds.x, y: heroBounds.y, w: heroBounds.width, h: heroBounds.height } };
    this.refreshLeagueStage = () => {
      const bounds = player.getBounds();
      if (this.hero?.obj === player) this.hero.rect = { x: bounds.x, y: bounds.y, w: bounds.width, h: bounds.height };
    };
    applyCharColor(player, p.color, p.skin);
    if (actor) this.time.addEvent({ delay: 2800, loop: true, callback: () => actor.swing() });
    const movePortrait = portrait && makeHeroTurnable(this, portrait, soloX, -portrait.displayHeight * 0.035);
    const soloScale = player.scaleX;
    const playerBox = portraitDef(p.skin)?.box;
    const soloWidth = portrait && playerBox ? (playerBox.x1 - playerBox.x0) * soloScale : 120 * soloScale;
    const duoScale = soloScale * Math.min(1, duoFitW / soloWidth, duoHeight / (portrait ? soloHeight : 180 * soloScale));
    // (03-12-2026, usuario) el compañero NO viene puesto (nada de bot): hueco libre para INVITAR AMIGO, que es lo bueno del 2v2
    const invite = this.add.container(partnerX, feetY - 16 - Math.min(duoHeight, 420) * 0.45).setDepth(-0.5).setVisible(false);
    {
      const r = Math.min(70, laneWidth * 0.32);
      const g = this.add.graphics();
      g.fillStyle(0x0a1a3a, 0.55).fillCircle(0, 0, r + 10);
      g.lineStyle(5, 0xffffff, 0.9).strokeCircle(0, 0, r);
      g.fillStyle(0xffffff, 1).fillRoundedRect(-r * 0.45, -6, r * 0.9, 12, 6).fillRoundedRect(-6, -r * 0.45, 12, r * 0.9, 6);
      invite.add(g);
      // (08-12-2026, usuario: "el círculo también debe permitir invitar") zona propia que cubre el círculo y lo de abajo (el hitArea del contenedor quedaba
      // corrido: se mide desde su esquina, no desde el centro, y el círculo no respondía)
      const hit = this.add.zone(0, 50, laneWidth, r * 2 + 120).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.invitePartner());
      invite.add(hit);
      this.tweens.add({ targets: g, scale: { from: 0.94, to: 1.06 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    let partner: Phaser.GameObjects.Image | undefined;
    let displayedPartnerSkin: string | undefined;
    let petShadow: Phaser.GameObjects.Ellipse | undefined;
    this.refreshLeagueStage = () => {
      const doubles = this.leagueMode === '2v2';
      const bgKey = doubles && this.textures.exists('menu-bg-2v2') ? 'menu-bg-2v2' : 'menu-bg';
      if (bg.texture.key !== bgKey) bg.setTexture(bgKey);
      bg.setScale(Math.max(W / bg.width, H / bg.height) * BG_ZOOM);

      const x = doubles ? playerX : soloX;
      const y = doubles ? duoFeetY : feetY;
      const scale = doubles ? duoScale : soloScale;
      shadow.setPosition(x, y).setScale(doubles ? duoWidth / 460 : 1, doubles ? 40 / 90 : 1);
      player.setScale(scale);
      // (09-12-2026, usuario) la mascota a la DERECHA del personaje, del alto de su rodilla al pie (mascotaArt.placePetBeside)
      if (pet) {
        const k = scale / soloScale;
        // sin salirse por la derecha ni meterse bajo la card de RIESGO (a la derecha, a la altura de los pies)
        placePetBeside(pet, x, y + 8, soloWidth * k, (portrait ? soloHeight : 150 * soloScale) * k).setVisible(true);
        pet.setX(W - 14 - pet.displayWidth * 0.5); // (09-12-2026, usuario) más a la derecha: pegada al borde derecho (antes W - 36; tope W - 128, W - 92, W - 64)
        // (09-12-2026, usuario) su sombra, como la del personaje (mismo color y opacidad)
        petShadow ??= addPetShadow(this, pet, 0x0a1a3a, 0.5, 1);
        const sw = pet.displayWidth * 0.64; // (09-12-2026, usuario) sombra un poco menos grande (antes 0,8) // (el cuadro de la hoja de reposo trae aire a los lados)
        petShadow.setPosition(pet.x, pet.y - sw * 0.06).setSize(sw, sw / 3).setDisplaySize(sw, sw / 3);
      }
      if (portrait && movePortrait) {
        portrait.setY(y + 8);
        movePortrait(x, -portrait.displayHeight * 0.035);
      } else if (actor) {
        actor.setPosition(x - 10, y);
        actor.shadow.setVisible(!doubles);
      }
      const hb = player.getBounds();
      if (this.hero?.obj === player) this.hero.rect = { x: hb.x, y: hb.y, w: hb.width, h: hb.height };

      const partnerSkin = this.previewPartnerSkin;
      invite.setVisible(doubles && !partnerSkin);
      if (doubles && partnerSkin && displayedPartnerSkin !== partnerSkin) {
        partner?.destroy();
        partner = undefined;
        const box = portraitDef(partnerSkin)?.box;
        if (box) {
          const height = Math.min(duoHeight, duoFitW * (box.y1 - box.y0) / (box.x1 - box.x0));
          partner = addPortrait(this, partnerSkin as SkinId, partnerX, duoFeetY + 8, height)?.setDepth(-0.5);
        }
        displayedPartnerSkin = partnerSkin;
      }
      partner?.setVisible(doubles && !!partnerSkin);
      partnerShadow.setVisible(doubles && !!partner);
    };
    this.refreshLeagueStage();
  }

  // ---------------------------------------------------------------- barra de perfil
  private profileBar(W: number, p: ReturnType<typeof getProfile>) {
    const y = 58;
    // monedas doradas + dinero (billetes). Decorativos.
    // ajustes (engranaje) a la derecha del todo, alineado con los dos contadores
    const gs = 100; // lado del botón (16-11-2026: 86 → 100, a la altura de la columna de contadores)
    const gx = W - 22 - gs / 2;
    const gy = y + PROFILE_H / 2; // centro vertical de la columna de contadores (alto del perfil)
    // el perfil ocupa el espacio libre hasta los contadores (132 = ancho de un contador)
    const countersLeft = gx - gs / 2 - 10 - COUNTER_W;
    this.profileCard(24, y, Math.min(440, countersLeft - 24 - 14), p);
    // justo bajo el perfil y con su mismo ancho
    const passY = y + PROFILE_H + 12;
    // (26-11-2026, usuario) el PASE se muestra en el nivel 5 (suma EXP desde el primer partido)
    const passW = Math.min(380, Math.min(440, countersLeft - 24 - 14));
    if (this.passVisible()) this.passWidget(24, passY, passW);
    this.guideRects = { ...this.guideRects, pass: { x: 24 + passW / 2, y: passY + PASS_H / 2, w: passW, h: PASS_H } };
    // MONEDAS DE LA LIGA (neto de la semana): en la fila del PASE, a la derecha, del borde de los contadores al del botón de ajustes
    // (21-11-2026; antes eran la 1.ª fila de la columna de contadores)
    if (p.level >= RANKED.unlockLevel) {
      this.leagueCoins(countersLeft, gx + gs / 2, passY, PASS_H);
    }
    // columna de 2 filas en el alto de la card del perfil: monedas de la cuenta · dinero virtual. A su derecha, ajustes.
    this.coinCounter(gx - gs / 2 - 10, y + COUNTER_TOP);
    // dinero (billetes): saldo real, en vivo; al tocarlo lleva a la Tienda
    // (08-12-2026, usuario) el DINERO cobrado en el PASE se ve sumarse al volver (1 s, desde lo que había)
    const passCash = this.passGain?.cash ?? 0;
    const cash = this.counter(gx - gs / 2 - 10, y + COUNTER_TOP + COUNTER_STEP, 'cash', Math.max(0, getPlayer().gems - passCash).toLocaleString('es-CL'));
    const cashTxt = cash.getData('text') as Phaser.GameObjects.Text;
    if (passCash > 0) {
      const cv = { v: getPlayer().gems - passCash };
      cashTxt.setColor('#ffe27a');
      this.tweens.add({ targets: cv, v: getPlayer().gems, delay: 250, duration: 1000, ease: 'Cubic.easeOut',
        onUpdate: () => { cashTxt.setText(Math.round(cv.v).toLocaleString('es-CL')); fitText(cashTxt, COUNTER_TEXT_W); },
        onComplete: () => {
          this.tweens.add({ targets: cashTxt, scale: { from: cashTxt.scale * 1.25, to: cashTxt.scale }, duration: 320, ease: 'Back.easeOut' });
          this.time.delayedCall(500, () => cashTxt.active && cashTxt.setColor('#ffffff'));
        } });
    }
    const offCash = onPlayerChange((s) => {
      cashTxt.setText(s.gems.toLocaleString('es-CL'));
      fitText(cashTxt, COUNTER_TEXT_W);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => offCash());
    cash.setSize(COUNTER_W, COUNTER_H).setInteractive(new Phaser.Geom.Rectangle(0, 0, COUNTER_W, COUNTER_H), Phaser.Geom.Rectangle.Contains);
    cash.on('pointerup', () => this.shopOpen() && this.scene.start('Shop')); // (26-11-2026) la TIENDA, desde el nivel 5
    this.gearBtn = this.gearButton(gx, gy, gs, () => showSettings(this));
  }

  /** PASE DE BATALLA terminado (fin de mes): bloqueado con candado hasta que llegue otro. */
  private passWidgetLocked(x: number, y: number, w: number) {
    const h = PASS_H;
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(3, 6, w, h, 20);
    g.fillStyle(0x3a4256, 1).fillRoundedRect(0, 0, w, h, 20);
    g.fillStyle(0x4c556c, 1).fillRoundedRect(0, 0, w, h * 0.55, { tl: 20, tr: 20, bl: 8, br: 8 });
    g.lineStyle(3, 0x1c2232, 1).strokeRoundedRect(0, 0, w, h, 20);
    // candado
    const lx = 10 + 43;
    g.fillStyle(0x1c2232, 1).fillCircle(lx, h / 2, 29);
    g.lineStyle(4, 0xc8d2ea, 1).beginPath().arc(lx, h / 2 - 6, 9, Math.PI, 0).strokePath();
    g.lineBetween(lx - 9, h / 2 - 6, lx - 9, h / 2).lineBetween(lx + 9, h / 2 - 6, lx + 9, h / 2);
    g.fillStyle(0xc8d2ea, 1).fillRoundedRect(lx - 13, h / 2, 26, 18, 5);
    c.add(g);
    const tx = lx + 43 + 10;
    const tw = w - tx - 16;
    const title = this.add.text(tx, 14, 'PASE DE TEMPORADA', { fontFamily: FONT, fontSize: '23px', color: '#c8d2ea', stroke: '#1c2232', strokeThickness: 5 }).setOrigin(0, 0);
    fitText(title, tw);
    c.add(title);
    const sub = this.add.text(tx, 46, 'TERMINADO · PRÓXIMO PASE PRONTO', { fontFamily: FONT, fontSize: '14px', color: '#9aa6c2' }).setOrigin(0, 0).setLetterSpacing(1);
    fitText(sub, tw);
    c.add(sub);
    const hit = this.add.rectangle(0, 0, w, h, 0x000000, 0.001).setOrigin(0).setInteractive({ useHandCursor: true });
    c.add(hit);
    hit.on('pointerup', () => this.toast('El Pase de Temporada terminó. Pronto llega uno nuevo'));
  }

  /** Acceso al PASE DE BATALLA: nivel del pase, barra de progreso y aviso de premios por reclamar. */
  private passWidget(x: number, y: number, w: number) {
    if (bpSeasonInfo().over) return this.passWidgetLocked(x, y, w);
    const s = syncSeason(getPlayer() as PlayerState);
    const { level } = bpLevel(s.bp.xp);
    // (16-11-2026) la bienvenida (fila XP) no cuenta hasta jugar la primera partida (BattlePassScene la bloquea)
    const welcomeLocked = !(totalPlayed() > 0 || s.bp.xp > 0);
    const ready = bpClaimable(s) - (welcomeLocked ? (s.bp.welcomeFreeClaimed ? 0 : 1) + (s.bp.premium && !s.bp.welcomePremClaimed ? 1 : 0) : 0);
    const h = PASS_H;
    const c = this.add.container(x, y);
    // (21-11-2026, usuario) CARD CON IMAGEN (assets/menu/pase-batalla.webp: marco dorado, escudo con corona y flecha, sin textos ni relleno):
    // encima van el nivel en el escudo, los textos y el relleno de la barra (en su riel). Sin la imagen, la card dibujada de siempre.
    const art = this.textures.exists('menu-pass-card');
    // medidas de la imagen (px de la imagen original 2000x667): cuerpo del marco, escudo y riel de la barra
    const A = { bx: 21, by: 126, bw: 1958, bh: 431, shieldX: 290, nivY: 345, numY: 420, textX: 594, railX0: 601, /* (03-12-2026) texto y riel +64: el escudo nuevo es más ancho */ railX1: 1698, railY0: 420, railY1: 490 };
    const sx = w / A.bw;
    const sy = h / A.bh;
    const ax = (px: number) => (px - A.bx) * sx;
    const ay = (py: number) => (py - A.by) * sy;
    // (21-11-2026, usuario) sin el halo dorado que latía alrededor del botón
    const g = this.add.graphics();
    if (art) {
      g.fillStyle(0x000000, 0.3).fillRoundedRect(3, 6, w, h, 20);
      c.add(g);
      // (25-11-2026) medidas en px del original (2000): la escala se corrige si el archivo está achicado
      const pk = 2000 / (this.textures.get('menu-pass-card').getSourceImage() as { width: number }).width;
      c.add(this.add.image(-A.bx * sx, -A.by * sy, 'menu-pass-card').setOrigin(0).setScale(sx * pk, sy * pk));
    }
    // (03-12-2026, usuario) el escudo NUEVO del pase (el de su pantalla) en vez del viejo; NV y nivel en negro, como allá
    const shH = 500 * sy; // alto del escudo (px de la imagen de 2000)
    const shCy = ay(320);
    const shBody = shCy - shH / 2 + shH * 0.56; // centro del ESCUDO del dibujo (arriba va la corona)
    const newShield = art && this.textures.exists('pase-escudo');
    let shieldImg: Phaser.GameObjects.Image | undefined;
    if (newShield) {
      const sh = this.add.image(ax(A.shieldX), shCy, 'pase-escudo');
      c.add(sh.setScale(shH / sh.height));
      shieldImg = sh;
    }
    const bx0 = art ? ax(A.shieldX) : 10 + 43;
    if (!art) {
      // cuerpo DORADO brillante (capas: base ámbar, mitad alta oro, reflejo claro) + doble borde
      g.fillStyle(0x000000, 0.35).fillRoundedRect(3, 6, w, h, 20);
      g.fillStyle(0xe58a00, 1).fillRoundedRect(0, 0, w, h, 20);
      g.fillStyle(0xffc42e, 1).fillRoundedRect(0, 0, w, h * 0.62, { tl: 20, tr: 20, bl: 8, br: 8 });
      g.fillStyle(0xffe680, 1).fillRoundedRect(4, 3, w - 8, h * 0.3, { tl: 17, tr: 17, bl: 6, br: 6 });
      g.fillStyle(0xffffff, 0.45).fillRoundedRect(14, 5, w - 28, 6, 3);
      g.lineStyle(3, 0x7a4a00, 1).strokeRoundedRect(0, 0, w, h, 20);
      g.lineStyle(2, 0xfff1b8, 0.9).strokeRoundedRect(3, 3, w - 6, h - 6, 17);
      c.add(g);
      // (21-11-2026, usuario) la insignia del nivel es el MISMO escudo dorado con corona de la pantalla del PASE (assets/insignia-pase-batalla.webp)
      const BH = 68;
      if (this.textures.exists('battle-pass-insignia')) c.add(this.add.image(bx0, h / 2 + 1, 'battle-pass-insignia').setDisplaySize((BH * 240) / 287, BH));
    }
    // "NIV" y el nivel sobre el escudo (el de la imagen o el de la insignia)
    if (newShield) c.add(this.add.text(bx0, shBody - shH * 0.13, 'NV', { fontFamily: FONT, fontSize: `${Math.round(shH * 0.105)}px`, color: '#111111', stroke: '#fff0a8', strokeThickness: 2 }).setOrigin(0.5));
    else c.add(this.add.text(bx0, art ? ay(A.nivY) : h / 2 - 5, 'NIV', { fontFamily: FONT, fontSize: '9px', color: '#3a2200', stroke: '#fff0a8', strokeThickness: 2 }).setOrigin(0.5));
    const lvNum = newShield
      ? this.add.text(bx0, shBody + shH * 0.07, String(Math.max(1, level)), { fontFamily: FONT, fontSize: `${Math.round(shH * 0.3)}px`, color: '#111111', stroke: '#fff0a8', strokeThickness: 3 }).setOrigin(0.5)
      : this.add.text(bx0, art ? ay(A.numY) : h / 2 + 9, String(Math.max(1, level)), { /* (26-11-2026, usuario) desde el inicio se ve NIVEL 1 */ fontFamily: FONT, fontSize: '21px', color: '#3a2200', stroke: '#fff0a8', strokeThickness: 3 }).setOrigin(0.5);
    c.add(lvNum);
    if (!art) {
      // chevron que empuja hacia la derecha (la imagen ya trae el suyo)
      const chev = this.add.graphics({ x: w - 22, y: h / 2 });
      chev.lineStyle(5, 0x5a3200, 1).beginPath().moveTo(-5, -10).lineTo(5, 0).lineTo(-5, 10).strokePath();
      c.add(chev);
      this.tweens.add({ targets: chev, x: w - 16, duration: 420, yoyo: true, repeat: -1, repeatDelay: 500, ease: 'Sine.easeInOut' });
    }
    // textos + barra (con imagen: sobre el hueco liso y en el riel de la imagen)
    const tx = art ? ax(A.textX) : bx0 + 43 + 10;
    const tw = art ? ax(A.railX1) - tx : w - tx - 40;
    const title = this.add.text(tx, art ? 8 : 12, 'PASE DE TEMPORADA', { fontFamily: FONT, fontSize: '23px', color: '#ffffff', stroke: '#7a4a00', strokeThickness: 5 }).setOrigin(0, 0);
    fitText(title, tw);
    c.add(title);
    const sub = this.add.text(tx, art ? 37 : 40, '', { fontFamily: FONT, fontSize: '14px', color: '#5a3200' }).setOrigin(0, 0).setLetterSpacing(1);
    c.add(sub);
    const by = art ? ay(A.railY0) : 58;
    const rx = art ? ax(A.railX0) : tx;
    const rw = art ? ax(A.railX1) - rx : tw;
    const rh = art ? ay(A.railY1) - by : 10;
    const bar = this.add.graphics();
    c.add(bar);
    const hit = this.add.rectangle(0, 0, w, h, 0x000000, 0.001).setOrigin(0);
    // dibuja nivel, texto y barra para una EXP del pase dada (se anima al volver de una partida)
    let shownBpLevel = -1; // nivel del pase a la vista: si sube durante la animación, efecto de SUBIDA DE NIVEL
    const drawBp = (xp: number) => {
      const b = bpLevel(xp);
      const dn = b.level >= BP_TIERS;
      if (shownBpLevel >= 0 && b.level > shownBpLevel) {
        this.levelUpFx({ x, y, w, h }, 20, `PASE NIVEL ${b.level}`);
        this.tweens.add({ targets: lvNum, scale: { from: 1.8, to: 1 }, duration: 480, ease: 'Back.easeOut' });
      }
      shownBpLevel = b.level;
      lvNum.setText(String(Math.max(1, b.level)));
      const unlocked = isUnlocked('pass', getPlayer().level);
      if (unlocked && !hit.input?.enabled) hit.setInteractive({ useHandCursor: true });
      else if (!unlocked && hit.input?.enabled) hit.disableInteractive();
      // (cambio 884, usuario) bloqueado: sin el texto "SE DESBLOQUEA EN EL NIVEL N" (lo dicen el candado y la píldora NIVEL N, como el 2v2)
      sub.setText(!unlocked ? '' : dn ? 'COMPLETADO' : `NIVEL ${b.level + 1} DE ${BP_TIERS}`);
      fitText(sub, tw);
      bar.clear();
      const r2 = rh / 2;
      const fw = Math.max(rh, rw * (dn ? 1 : b.progress));
      if (art) {
        // relleno AMARILLO dentro del riel de la imagen (con reflejo arriba)
        bar.fillStyle(0xffd21f, 1).fillRoundedRect(rx, by, fw, rh, r2);
        bar.fillStyle(0xfff27a, 1).fillRoundedRect(rx, by, fw, rh * 0.5, { tl: r2, tr: r2, bl: 0, br: 0 });
        bar.fillStyle(0xffffff, 0.5).fillRoundedRect(rx + 4, by + 2, Math.max(0, fw - 8), 2, 1);
        return;
      }
      bar.fillStyle(0x5a3200, 1).fillRoundedRect(tx, by, tw, 10, 5).lineStyle(1, 0x7a4a00, 1).strokeRoundedRect(tx, by, tw, 10, 5);
      bar.fillStyle(0xffffff, 1).fillRoundedRect(tx, by, fw, 10, 5);
      bar.fillStyle(0xfff1b8, 1).fillRoundedRect(tx, by + 5, fw, 5, { tl: 0, tr: 0, bl: 5, br: 5 });
    };
    // EXP del pase: desde lo último que se mostró (sobrevive a cambiar de escena), como la barra de nivel
    const BP_KEY = 'bp.xpShown';
    const bpNow = s.bp.xp;
    const bpPrev = this.registry.get(BP_KEY) as number | undefined;
    this.registry.set(BP_KEY, bpNow);
    if (bpPrev !== undefined && bpPrev < bpNow) {
      drawBp(bpPrev);
      const run = () => {
        const o = { v: bpPrev };
        this.tweens.add({ targets: o, v: bpNow, duration: 900, ease: 'Cubic.easeOut', onUpdate: () => drawBp(o.v), onComplete: () => drawBp(bpNow) });
      };
      if (this.xpGain > 0) this.xpAnims.push(run);
      else this.time.delayedCall(400, run);
    } else drawBp(bpNow);
    // (21-11-2026) la EXP de una ruleta llega a la barra del pase (la llama wheelClosed al llegar los orbes)
    let bpShown = bpNow;
    this.passRefresh = () => {
      const to = syncSeason(getPlayer() as PlayerState).bp.xp;
      if (to <= bpShown) {
        drawBp(bpShown);
        return;
      }
      const o = { v: bpShown };
      bpShown = to;
      this.registry.set(BP_KEY, to);
      this.tweens.add({ targets: o, v: to, duration: 900, ease: 'Cubic.easeOut', onUpdate: () => drawBp(o.v), onComplete: () => drawBp(to) });
    };
    this.xpAt.push({ x: x + tx + tw * 0.62, y: y + 30, rect: { x, y, w, h }, obj: c, kind: 'pass' }); // "+N EXP" sobre la barra del pase
    // brillo que cruza el cuadro (recortado a su forma)
    const shine = this.add.graphics();
    shine.fillStyle(0xffffff, 0.5).fillPoints([{ x: 0, y: 0 }, { x: 34, y: 0 }, { x: 10, y: h }, { x: -24, y: h }], true);
    shine.fillStyle(0xffffff, 0.25).fillPoints([{ x: 44, y: 0 }, { x: 56, y: 0 }, { x: 32, y: h }, { x: 20, y: h }], true);
    shine.setBlendMode(Phaser.BlendModes.ADD).setX(-90);
    const maskG = this.make.graphics({}, false);
    maskG.fillStyle(0xffffff).fillRoundedRect(x, y, w, h, 20);
    shine.setMask(maskG.createGeometryMask());
    c.add(shine);
    this.tweens.add({ targets: shine, x: w + 60, duration: 1100, repeat: -1, repeatDelay: 1500, ease: 'Sine.easeInOut' });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => maskG.destroy());
    // destellos (estrellitas que aparecen y desaparecen)
    const star = (sx: number, sy: number, r: number, delay: number) => {
      const st = this.add.graphics({ x: sx, y: sy });
      st.fillStyle(0xffffff, 1).fillPoints([{ x: 0, y: -r }, { x: r * 0.25, y: -r * 0.25 }, { x: r, y: 0 }, { x: r * 0.25, y: r * 0.25 }, { x: 0, y: r }, { x: -r * 0.25, y: r * 0.25 }, { x: -r, y: 0 }, { x: -r * 0.25, y: -r * 0.25 }], true);
      st.setBlendMode(Phaser.BlendModes.ADD).setScale(0);
      c.add(st);
      this.tweens.add({ targets: st, scale: 1, angle: 90, duration: 380, yoyo: true, repeat: -1, repeatDelay: 1700, delay, ease: 'Sine.easeInOut' });
    };
    const passLocked = !isUnlocked('pass', getPlayer().level);
    if (!passLocked) {
      star(w * 0.62, 12, 9, 0);
      star(bx0 + 22, h / 2 - 22, 7, 700);
      star(w - 48, h - 16, 8, 1300);
    } else {
      // (cambio 884, usuario) BLOQUEADO como el botón 2v2: la card APAGADA (velo gris encima, sin brillo ni destellos), candado arriba a la
      // derecha y la píldora dorada "NIVEL N" abajo
      shine.setVisible(false);
      this.tweens.killTweensOf(shine);
      const veil = this.add.graphics();
      veil.fillStyle(0x1b2338, 0.62).fillRoundedRect(0, 0, w, h, 20);
      // (cambio 984, usuario: "el emblema que sobresale de la card tiene otro opaco") con el escudo nuevo (más alto que la card) el velo va
      // DEBAJO del escudo y el escudo lleva su propio velo del mismo color, con su forma (NV y el nivel, que van encima, quedan igual de opacos)
      if (shieldImg) {
        c.addAt(veil, c.getIndex(shieldImg));
        c.add(this.add.image(shieldImg.x, shieldImg.y, 'pase-escudo').setScale(shieldImg.scaleX, shieldImg.scaleY).setTintFill(0x1b2338).setAlpha(0.62));
      } else c.add(veil);
      // (cambio 889-891, usuario) UN círculo al centro de la card: candado pequeño arriba y "NIVEL N" abajo, juntos; sin el título ni la barra
      // debajo mientras está bloqueado (se veían por el velo)
      title.setVisible(false);
      sub.setVisible(false);
      bar.setVisible(false);
      const R = Math.min(38, h / 2 - 6);
      const disc = this.add.graphics();
      disc.fillStyle(0x000000, 0.35).fillCircle(2, 4, R + 3); // sombra
      disc.fillStyle(0x0a1638, 1).fillCircle(0, 0, R + 3);
      disc.fillStyle(0x17295e, 1).fillCircle(0, 0, R);
      disc.lineStyle(3, 0xffd23f, 1).strokeCircle(0, 0, R);
      // candado pequeño (arriba)
      const ly = -R * 0.3;
      disc.lineStyle(3, 0xffd23f, 1).beginPath().arc(0, ly - 3, 6, Math.PI, 0).strokePath();
      disc.lineBetween(-6, ly - 3, -6, ly + 1).lineBetween(6, ly - 3, 6, ly + 1);
      disc.fillStyle(0xffd23f, 1).fillRoundedRect(-9, ly, 18, 12, 3);
      disc.fillStyle(0x0a1638, 1).fillCircle(0, ly + 5, 2);
      // NIVEL N (abajo)
      const lt = this.add.text(0, R * 0.36, `NIVEL ${UNLOCK_LEVEL.pass}`, { fontFamily: FONT, fontSize: '15px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5).setLetterSpacing(1);
      if (lt.width > R * 1.75) lt.setScale((R * 1.75) / lt.width);
      c.add(this.add.container(w / 2, h / 2, [disc, lt]));
    }
    if (ready > 0) {
      const badge = this.add.container(w - 10, 8);
      const bg = this.add.graphics();
      bg.fillStyle(0x0a1638, 1).fillCircle(0, 0, 15).fillStyle(0xff3b4f, 1).fillCircle(0, 0, 12);
      badge.add([bg, this.add.text(0, 0, String(Math.min(99, ready)), { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0.5)]);
      c.add(badge);
      this.tweens.add({ targets: badge, scale: 1.2, duration: 380, yoyo: true, repeat: -1 });
    }
    // zona táctil = TODO el cuadro (un rectángulo hijo con origen arriba-izquierda: el área de un Container
    // se mide desde su centro y dejaba fuera parte del cuadro)
    c.add(hit);
    hit.on('pointerup', () => {
      if (this.rewardsBusy || !isUnlocked('pass', getPlayer().level)) return;
      this.tweens.add({ targets: c, scale: { from: 0.96, to: 1 }, duration: 160 });
      this.cameras.main.fadeOut(200, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('BattlePass'));
    });
  }

  /**
   * Cuadro de perfil: [insignia de rango] [nombre · nivel · barra XP].
   * Datos reales del perfil; la barra se anima cuando la XP sube (también en vivo).
   */
  private profileCard(x: number, y: number, maxW: number, p: ReturnType<typeof getProfile>) {
    const ch = PROFILE_H;
    const dy = (ch - 96) / 2; // el contenido se diseñó para 96 de alto: se centra
    const cw = Math.min(maxW, 380); // compacto
    const card = this.add.container(x, y);
    this.profileCardObj = card;

    // fondo (mismo lenguaje que el botón de ajustes y las tarjetas laterales)
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(3, 5, cw, ch, 20);
    g.fillStyle(0x0b1733, 0.94).fillRoundedRect(0, 0, cw, ch, 20);
    g.fillStyle(0x1b2d5c, 0.5).fillRoundedRect(3, 3, cw - 6, ch * 0.45, { tl: 17, tr: 17, bl: 0, br: 0 });
    card.add(g);
    // MARCO del perfil (16-11-2026): el borde es el marco elegido (de una liga alcanzada; ui/ProfileDialog.ts). Se repinta al cambiarlo
    // (21-11-2026, usuario) con las imágenes de los marcos (ui/profileFrameArt.ts); sin ellas, el borde dibujado de siempre
    const frameG = this.add.graphics();
    let frameImg: Phaser.GameObjects.Image | null = null;
    const paintFrame = () => {
      frameG.clear();
      frameImg?.destroy();
      frameImg = null;
      // el marco 2v2 (de la LIGA 2v2) manda sobre el de liga si es el elegido
      const f2 = equippedFrame2v2(getPlayer() as PlayerState);
      const fid = f2 ?? equippedFrame(getPlayer() as PlayerState);
      frameImg = fid ? addProfileFrameArt(this, cw, ch, fid, f2 ? '2v2' : '1v1') : null;
      if (frameImg) card.addAt(frameImg, card.getIndex(frameG));
      else drawProfileFrame(frameG, cw, ch, 20, fid);
    };
    card.add(frameG);
    paintFrame();
    const offFrame = onPlayerChange(() => frameG.active && paintFrame());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => offFrame());
    // tocar CUALQUIER parte de la card (insignia incluida; 20-11-2026, usuario) abre el PERFIL: datos de la cuenta y marcos
    const cardHit = this.add.rectangle(0, 0, cw, ch, 0x000000, 0.001).setOrigin(0).setInteractive({ useHandCursor: true });
    cardHit.on('pointerup', () => {
      this.tweens.add({ targets: card, scale: { from: 0.97, to: 1 }, duration: 180, ease: 'Back.easeOut' });
      const p = getPlayer();
      const guided = !isDevMode() && guidedStep(p.level, p.tutorial) === 'profile';
      if (guided) {
        this.guideOverlay?.destroy();
        this.guideOverlay = undefined;
      }
      const dialog = openProfileDialog(this, (m) => this.toast(m), () => {
        void friendsRepository().refresh().then(() => this.sys.isActive() && paintTag());
      });
      if (guided) dialog.once(Phaser.GameObjects.Events.DESTROY, () => {
        commit((s) => markTutorialSeen(s, GUIDE.profile));
        if (this.sys.isActive()) this.refreshGuide();
      });
    });
    this.guideRects = { ...this.guideRects, profile: { x: x + cw / 2, y: y + ch / 2, w: cw, h: ch } };
    card.add(cardHit);

    const showLeague = p.level >= RANKED.unlockLevel;
    const badgeH = 86;
    const badgeX = 10 + badgeH / 2;
    if (showLeague) {
      card.add(new RankBadge(this, badgeX, ch / 2, {
        rank: myLeague(),
        level: p.level,
        size: badgeH,
        position: myPosition(),
      }));
    }

    const tx = showLeague ? badgeX + badgeH / 2 + 10 : 18;
    const tw = cw - 18 - tx;
    const name = this.add.text(tx, 12 + dy, p.name, textStyle(26)).setOrigin(0, 0);
    card.add(name);
    // (27-11-2026, usuario) junto al nick, tu número de jugador (#111…; lo da el servidor de amigos): así te agregan
    const tag = this.add.text(tx, 18 + dy, '', textStyle(18, '#9fc0ff')).setOrigin(0, 0);
    card.add(tag);
    const paintTag = () => {
      if (!name.active || !tag.active) return;
      const t = myFriendTag() ?? '';
      tag.setText(t);
      name.setText(getPlayer().name);
      fitText(name, Math.max(40, tw - (t ? tag.width + 6 : 0)));
      tag.setX(tx + name.displayWidth + 6);
    };
    paintTag();
    // (27-11-2026) aún sin número (p. ej. bajo el nivel de AMIGOS, que es quien sincroniza): se pide al servidor una vez
    if (!myFriendTag()) void friendsRepository().refresh().then(() => this.sys.isActive() && paintTag());
    this.events.on(FRIEND_GIFT_EVENT, paintTag); // llega la lista del servidor (y con ella tu código)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(FRIEND_GIFT_EVENT, paintTag));
    const lvl = this.add.text(tx, 45 + dy, `Nivel ${p.level}`, textStyle(17, '#9fc0ff')).setOrigin(0, 0);
    card.add(lvl);
    this.xpAt.push({ x: x + tx + tw * 0.62, y: y + 52 + dy, rect: { x, y, w: cw, h: ch }, obj: card, kind: 'level' }); // "+N EXP" sobre la barra de nivel

    const by = 72 + dy;
    const bh = 12;
    const bar = this.add.graphics();
    card.add(bar);
    // (17-12-2026, usuario) NIVEL 20: se sigue mostrando el nivel, pero la barra pasa a ser la MAESTRÍA del personaje equipado (con el color de su
    // pasiva) y, a la derecha del nivel, su nivel de maestría y el progreso. Mientras llega la maestría de una partida (masteryGains) muestra el valor
    // de antes: se actualiza cuando termina su animación (profileRefresh).
    const atMax = () => getPlayer().level >= MAX_LEVEL;
    const mastTxt = this.add.text(tx + tw, 45 + dy, '', textStyle(15, '#ffd23f')).setOrigin(1, 0).setVisible(false);
    card.add(mastTxt);
    const drawMastery = () => {
      const pr = getProfile();
      const def = passiveOf(pr.skin);
      const color = def?.color ?? 0xffd23f;
      const mp = masteryProgress(this.masteryGains.find((g) => g.skin === pr.skin)?.before ?? pr.masteryPoints);
      const col = Phaser.Display.Color.ValueToColor(color);
      const light = col.clone().lighten(22).color;
      const dark = col.clone().darken(35).color;
      const fw = Math.max(bh, tw * Phaser.Math.Clamp(mp.frac, 0, 1));
      bar.clear();
      bar.fillStyle(0x05112c, 1).fillRoundedRect(tx, by, tw, bh, bh / 2);
      bar.lineStyle(1, dark, 1).strokeRoundedRect(tx, by, tw, bh, bh / 2);
      if (mp.frac > 0 || mp.max) {
        bar.fillStyle(color, 1).fillRoundedRect(tx, by, fw, bh, bh / 2);
        bar.fillStyle(light, 1).fillRoundedRect(tx, by, fw, bh * 0.5, { tl: bh / 2, tr: bh / 2, bl: 0, br: 0 });
        bar.fillStyle(0xffffff, 0.6).fillRoundedRect(tx + 4, by + 2, Math.max(0, fw - 8), 2, 1);
      }
      mastTxt.setText(mp.max ? `MAESTRÍA ${mp.level} · MÁX` : `MAESTRÍA ${mp.level} · ${mp.into}/${mp.need}`).setColor(def?.css ?? '#ffd23f').setVisible(true);
      fitText(mastTxt, Math.max(40, tw - lvl.displayWidth - 8));
    };
    const drawXp = (prog: number) => {
      if (atMax()) return drawMastery();
      mastTxt.setVisible(false);
      const fw = Math.max(bh, tw * Phaser.Math.Clamp(prog, 0, 1));
      bar.clear();
      bar.fillStyle(0x05112c, 1).fillRoundedRect(tx, by, tw, bh, bh / 2);
      bar.lineStyle(1, 0x2a4a8a, 1).strokeRoundedRect(tx, by, tw, bh, bh / 2);
      if (prog <= 0) return;
      bar.fillStyle(0x1f7bff, 1).fillRoundedRect(tx, by, fw, bh, bh / 2);
      bar.fillStyle(0x5fd0ff, 1).fillRoundedRect(tx, by, fw, bh * 0.5, { tl: bh / 2, tr: bh / 2, bl: 0, br: 0 });
      bar.fillStyle(0xffffff, 0.6).fillRoundedRect(tx + 4, by + 2, Math.max(0, fw - 8), 2, 1);
    };

    // animación suave desde lo último que se mostró (sobrevive a cambiar de escena)
    const KEY = 'profile.xpShown';
    const shown = { v: 0 };
    let current = { level: p.level, prog: levelProgress(p) };
    const prev = this.registry.get(KEY) as { level: number; prog: number } | undefined;
    /**
     * (29-11-2026, usuario) EXP de la partida aún por llegar: la card sigue en el NIVEL ANTERIOR hasta que la EXP se asigna (playXpGain). Antes,
     * cualquier guardado mientras tanto (regalos, guía, ruleta...) pasaba por `apply` y ponía ya el nivel nuevo.
     */
    let waiting = false;
    const animateTo = (from: { level: number; prog: number }, to: { level: number; prog: number }) => {
      this.tweens.killTweensOf(shown);
      const steps: { to: number; reset?: boolean }[] =
        to.level > from.level ? [{ to: 1 }, { to: to.prog, reset: true }] : [{ to: to.prog }];
      shown.v = from.prog;
      drawXp(shown.v);
      const run = (i: number) => {
        const s = steps[i];
        if (!s) return;
        if (s.reset) {
          // la barra se llenó: SUBIDA DE NIVEL (el número cambia ahora, con el efecto amarillo)
          shown.v = 0;
          lvl.setText(`Nivel ${to.level}`);
          sfx(this, 'power-up'); // sube el nivel de la cuenta
          this.levelUpFx({ x, y, w: cw, h: ch }, 20, `NIVEL ${to.level}`);
          this.tweens.add({ targets: lvl, scale: { from: 1.6, to: 1 }, duration: 480, ease: 'Back.easeOut' });
        }
        this.tweens.add({
          targets: shown,
          v: s.to,
          duration: 700,
          ease: 'Cubic.easeOut',
          onUpdate: () => drawXp(shown.v),
          onComplete: () => run(i + 1),
        });
      };
      run(0);
      this.registry.set(KEY, to);
    };
    if (prev && (prev.level < current.level || (prev.level === current.level && prev.prog < current.prog))) {
      if (this.xpGain > 0) {
        // EXP de la partida: se ve como estaba y se llena cuando toca (tras la ruleta)
        drawXp(prev.prog);
        lvl.setText(`Nivel ${prev.level}`);
        const to = current;
        waiting = true;
        current = prev;
        // el número de nivel cambia cuando la barra se llena (animateTo), con el efecto de subida
        this.xpAnims.push(() => {
          waiting = false;
          const now = { level: getPlayer().level, prog: levelProgress(getPlayer() as PlayerState) };
          const dest = now.level > to.level || (now.level === to.level && now.prog > to.prog) ? now : to; // (la ruleta pudo sumar más EXP)
          animateTo(prev, dest);
          current = dest;
        });
      } else animateTo(prev, current);
    } else {
      drawXp(current.prog);
      this.registry.set(KEY, current);
    }

    // actualización en vivo si el perfil cambia mientras el menú está abierto
    const apply = (s: PlayerState) => {
      const next = { level: s.level, prog: levelProgress(s) };
      paintTag();
      if (waiting) return; // la barra y el nivel esperan a la EXP (xpAnims)
      if (s.level >= MAX_LEVEL && current.level >= MAX_LEVEL) {
        // nivel 20: la barra es la maestría del personaje; sin animación de EXP
        lvl.setText(`Nivel ${s.level}`);
        current = next;
        drawMastery();
        return;
      }
      if (next.level <= current.level) lvl.setText(`Nivel ${s.level}`); // si sube, lo cambia animateTo al llenarse la barra
      animateTo(current, next);
      current = next;
    };
    this.profileRefresh = () => apply(getPlayer() as PlayerState);
    // con la ruleta abierta la barra espera: se llena cuando la EXP llega a la card (profileRefresh)
    const off = onPlayerChange((s) => {
      if (this.wheelOpenNow()) return;
      apply(s as PlayerState);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => off());
  }

  /**
   * SUBIDA DE NIVEL en una card del menú (perfil o pase): el mismo efecto de "equipar" de PERSONALIZAR (destello, borde que late,
   * anillo que se expande y chispas) pero AMARILLO, y el texto `label` que salta sobre la card. `r` = rectángulo en pantalla.
   */
  private levelUpFx(r: { x: number; y: number; w: number; h: number }, rad: number, label: string) {
    if (!this.sys.isActive()) return;
    const Y = 0xffe14d;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const D = 205; // sobre la presentación de la EXP
    const flash = this.add.graphics().setDepth(D).setBlendMode(Phaser.BlendModes.ADD);
    flash.fillStyle(0xfff3a0, 0.65).fillRoundedRect(r.x, r.y, r.w, r.h, rad);
    this.tweens.add({ targets: flash, alpha: 0, duration: 560, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
    const edge = this.add.graphics().setDepth(D + 1).setBlendMode(Phaser.BlendModes.ADD);
    edge.lineStyle(12, Y, 0.4).strokeRoundedRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, rad + 2);
    edge.lineStyle(4, 0xfffbd0, 1).strokeRoundedRect(r.x, r.y, r.w, r.h, rad);
    this.tweens.add({ targets: edge, alpha: { from: 1, to: 0.25 }, duration: 260, yoyo: true, repeat: 2, onComplete: () => this.tweens.add({ targets: edge, alpha: 0, duration: 420, onComplete: () => edge.destroy() }) });
    const ring = this.add.graphics({ x: cx, y: cy }).setDepth(D - 1).setBlendMode(Phaser.BlendModes.ADD);
    ring.lineStyle(5, Y, 0.95).strokeRoundedRect(-r.w / 2, -r.h / 2, r.w, r.h, rad);
    this.tweens.add({ targets: ring, scale: 1.25, alpha: 0, duration: 680, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 16; i++) {
      const px = r.x + Math.random() * r.w;
      const py = Math.random() < 0.5 ? r.y : r.y + r.h;
      const star = this.add.star(px, py, 4, 2, 7, i % 2 ? Y : 0xffffff).setDepth(D + 2).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4);
      this.tweens.add({ targets: star, y: py + (py === r.y ? -1 : 1) * Phaser.Math.Between(14, 40), x: px + Phaser.Math.Between(-18, 18), scale: 1.1, alpha: 0, angle: 140, duration: Phaser.Math.Between(500, 850), delay: Phaser.Math.Between(0, 240), ease: 'Cubic.easeOut', onComplete: () => star.destroy() });
    }
    // "¡NIVEL N!" salta sobre la card y se desvanece
    const t = this.add.text(cx, cy, `¡${label}!`, { fontFamily: FONT, fontSize: '30px', color: '#ffe14d', stroke: '#5a3a00', strokeThickness: 7 }).setOrigin(0.5).setDepth(D + 3).setScale(0.3);
    this.tweens.add({ targets: t, scale: 1, y: cy - 8, duration: 380, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, y: cy - 34, delay: 1100, duration: 420, onComplete: () => t.destroy() });
  }

  /** Botón de ajustes: cuadrado redondeado con borde neón y engranaje relleno. */
  private gearButton(x: number, y: number, size: number, onClick: () => void) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    const h = size / 2;
    // (21-11-2026) sin borde (ni el neón exterior): solo el cuadro oscuro con su brillo arriba
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-h + 3, -h + 5, size, size, 20);
    g.fillStyle(0x0b1733, 0.94).fillRoundedRect(-h, -h, size, size, 20);
    g.fillStyle(0x1b2d5c, 0.55).fillRoundedRect(-h + 3, -h + 3, size - 6, size * 0.45, { tl: 17, tr: 17, bl: 0, br: 0 });
    c.add(g);

    // engranaje: 8 dientes trapezoidales + agujero central
    const teeth = 8;
    const rOut = 27;
    const rIn = 20;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const step = (Math.PI * 2) / teeth;
      for (const [da, r] of [[-0.5, rIn], [-0.28, rOut], [0.28, rOut], [0.5, rIn]] as [number, number][])
        pts.push({ x: Math.cos(a + da * step) * r, y: Math.sin(a + da * step) * r });
    }
    const gear = this.add.graphics();
    gear.fillStyle(0x000000, 0.3).fillPoints(pts.map((p) => ({ x: p.x + 1.5, y: p.y + 2.5 })), true);
    gear.fillStyle(0xdbe5ff).fillPoints(pts, true);
    gear.fillStyle(0x0b1733).fillCircle(0, 0, 9);
    c.add(gear);

    c.setSize(size, size).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      this.tweens.add({ targets: c, scale: { from: 0.9, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      this.tweens.add({ targets: gear, angle: gear.angle + 45, duration: 300, ease: 'Back.easeOut' });
      onClick();
    });
    return c;
  }

  /**
   * Contador de MONEDAS con el saldo real. Al volver de un partido cuenta desde lo último que se
   * mostró hasta el saldo nuevo (con un pequeño salto); también se actualiza en vivo.
   */
  private coinCounter(right: number, y: number) {
    const KEY = 'profile.coinsShown';
    const fmt = (n: number) => Math.round(n).toLocaleString('es-CL');
    const now = getPlayer().coins;
    // (21-11-2026) premio de la ruleta cobrado antes de abrir el menú: el contador espera a que lleguen las monedas (playCoinGain)
    const holdC = (this.wheelGain?.coins ?? 0) + this.matchCoins;
    // con monedas de la partida, el monedero arranca SIN ellas: suben al llegar cada moneda (playMatchCoins)
    // (08-12-2026, usuario) al volver del PASE: las monedas cobradas allí se ven sumarse (desde el saldo de antes) en 1 s
    const passCoins = this.passGain?.coins ?? 0;
    const prev = this.matchCoins > 0 ? now - holdC : passCoins > 0 ? now - passCoins : (this.registry.get(KEY) as number | undefined) ?? (holdC > 0 ? now - holdC : undefined);
    const c = this.counter(right, y, 'coin', fmt(prev ?? now));
    this.coinObj = c;
    const txt = c.getData('text') as Phaser.GameObjects.Text;
    const shown = { v: prev ?? now };
    // (21-11-2026, usuario) con la LIGA 2V2 a la vista el contador muestra las MONEDAS 2V2 (otra moneda, otro color): el saldo de la cuenta sigue su
    // curso por debajo (shown.v) y se vuelve a ver al volver a tu liga
    const nrm = c.getData('coinNormal') as Phaser.GameObjects.Image | undefined;
    this.coinModeFn = (m2: boolean) => {
      (c.getData('frame2') as Phaser.GameObjects.Graphics | undefined)?.setVisible(m2);
      nrm?.setVisible(!m2);
      (c.getData('coin2v2') as Phaser.GameObjects.Components.Visible | undefined)?.setVisible(m2);
      (c.getData('coin2Text') as Phaser.GameObjects.Text | undefined)?.setVisible(m2);
      (c.getData('paintInfo') as ((p: boolean) => void) | undefined)?.(m2);
      this.tweens.killTweensOf(shown);
      txt.setText(fmt(m2 ? Math.max(0, Math.floor(getPlayer().coins2v2 ?? 0) - this.hold2v2) : shown.v)).setColor(m2 ? '#e6d2ff' : '#ffe28a');
      fitText(txt, COUNTER_TEXT_W);
      this.tweens.add({ targets: txt, scale: { from: txt.scale * 1.2, to: txt.scale }, duration: 240, ease: 'Back.easeOut' });
    };
    // (21-11-2026) monedas 2V2 que llegan (playCoins2v2): pone al día lo que muestra el contador mientras se ve en modo 2V2
    this.coin2v2Refresh = () => {
      if (this.leagueMode !== '2v2' && !this.coin2v2Only) return;
      txt.setText(fmt(Math.max(0, Math.floor(getPlayer().coins2v2 ?? 0) - this.hold2v2))).setColor('#ffe27a');
      fitText(txt, COUNTER_TEXT_W);
    };
    const animateTo = (to: number) => {
      this.registry.set(KEY, to);
      this.tweens.killTweensOf(shown);
      if (this.leagueMode === '2v2' || this.coin2v2Only) {
        shown.v = to;
        return;
      }
      if (to === shown.v) return;
      const up = to > shown.v;
      this.tweens.add({
        targets: shown,
        v: to,
        delay: passCoins > 0 ? 250 : 350,
        duration: passCoins > 0 ? 1000 : 900,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          txt.setText(fmt(shown.v));
          fitText(txt, COUNTER_TEXT_W);
        },
        onComplete: () => {
          if (up) this.tweens.add({ targets: txt, scale: { from: txt.scale * 1.25, to: txt.scale }, duration: 320, ease: 'Back.easeOut' });
        },
      });
      if (up) txt.setColor('#ffe27a');
      this.time.delayedCall(1500, () => txt.setColor(this.leagueMode === '2v2' || this.coin2v2Only ? '#e6d2ff' : '#ffffff'));
    };
    if (holdC <= 0) animateTo(now);
    this.coinRect = { x: right - COUNTER_W, y, w: COUNTER_W, h: COUNTER_H };
    this.coinRefresh = () => animateTo(getPlayer().coins);
    this.coinSet = (v: number) => {
      this.tweens.killTweensOf(shown);
      shown.v = v;
      this.registry.set(KEY, v);
      if (this.leagueMode === '2v2' || this.coin2v2Only) return; // viendo las monedas 2v2: el saldo de la cuenta no se dibuja
      txt.setText(fmt(v)).setColor('#ffe27a');
      fitText(txt, COUNTER_TEXT_W);
    };
    // con la ruleta abierta no se actualiza solo: lo hace coinRefresh cuando las monedas llegan a la card
    const off = onPlayerChange((s) => {
      if (this.wheelOpenNow()) return;
      animateTo(s.coins);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => off());
  }

  /** Recolorea el fondo una vez para usar la misma variante morada en Canvas y WebGL. */
  private leagueDoublesArt(sourceKey: string, key: string) {
    if (this.textures.exists(key)) return;
    const source = this.textures.get(sourceKey).getSourceImage() as HTMLImageElement;
    const texture = this.textures.createCanvas(key, source.width, source.height);
    if (!texture) return;
    const ctx = texture.getContext();
    ctx.drawImage(source, 0, 0);
    const frame = ctx.getImageData(0, 0, source.width, source.height);
    const pixels = frame.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const light = (pixels[i] * 0.25 + pixels[i + 1] * 0.55 + pixels[i + 2] * 0.2) / 255;
      pixels[i] = 18 + 260 * light;
      pixels[i + 1] = 5 + 220 * light ** 1.65;
      pixels[i + 2] = 39 + 360 * light;
    }
    ctx.putImageData(frame, 0, 0);
    texture.refresh();
  }

  /** Tarjeta de Liga junto al Pase. El arte trae el marco, el divisor y el riel vacío. */
  private leagueCoins(left: number, right: number, y: number, h: number) {
    const w = right - left;
    const soloArt = 'menu-liga-card-neon';
    const doublesArt = 'menu-liga-card-neon-2v2';
    const c = this.add.container(left, y);
    const panel = this.add.container(0, 0);
    const barY = h * 0.75;
    const barX = w * 0.267;
    const barW = w * 0.671;
    const barH = h * 0.096;
    const textResolution = this.renderer.type === Phaser.WEBGL ? 2 : 1;
    // con imagen: la pestaña (840x250, con su brillo) a 3,36:1 y casi pegadas (la caja trae margen)
    const tabArt = this.textures.exists('menu-tab-1v1-on');
    const tabW = tabArt ? 110 : 74;
    const tabH = LEAGUE_TAB_H;
    const tabGap = tabArt ? -2 : 6; // (03-12-2026, usuario) juntas (la imagen trae margen)
    if (tabArt) {
      // bandeja detrás de las pestañas, como si salieran de abajo de la card: fondo azul oscuro y borde azul que brilla
      const trayW = tabW * 2 + tabGap; // (03-12-2026) ajustada a las pestañas
      const trayY = h - 12;
      const trayH = 12 + tabH + 2;
      // (03-12-2026, usuario) pestañas rectas: bandeja rectangular con las esquinas de abajo redondeadas
      const tx0 = w / 2 - trayW / 2;
      const rr = { tl: 0, tr: 0, bl: 10, br: 10 };
      const tray = this.add.graphics();
      tray.fillStyle(0x000000, 0.35).fillRoundedRect(tx0 + 2, trayY + 4, trayW, trayH, rr);
      tray.fillStyle(0x0a2560, 1).fillRoundedRect(tx0, trayY, trayW, trayH, rr);
      tray.lineStyle(5, 0x3fa8ff, 0.25).strokeRoundedRect(tx0, trayY, trayW, trayH, rr);
      tray.lineStyle(2, 0x5cc0ff, 1).strokeRoundedRect(tx0, trayY, trayW, trayH, rr);
      c.add(tray);
    }
    const cardHit = this.add.zone(w / 2, h / 2, w, h).setInteractive({ useHandCursor: true });
    cardHit.on('pointerup', () => this.setLeagueMode(this.leagueMode === '1v1' ? '2v2' : '1v1'));
    c.add(cardHit);

    const tabs = (['1v1', '2v2'] as const).map((mode, i) => {
      const tabX = w / 2 + (i - 0.5) * (tabW + tabGap);
      const tab = this.add.container(tabX, h - 3 + tabH / 2);
      const frame = this.add.graphics();
      const label = this.add.text(0, 1, mode, {
        fontFamily: FONT, fontSize: '17px',
      }).setOrigin(0.5).setResolution(textResolution);
      const img = tabArt ? this.add.image(0, 2, `menu-tab-${mode}-off`).setDisplaySize(tabW, (tabW * 256) / 880) : null;
      // (05-12-2026, usuario) con la imagen de la pestaña, el texto y el marco dibujado sobran: antes quedaban sueltos en la esquina de arriba a la
      // izquierda de la pantalla (0, 0: '1v1' / '2v2' cortados por el borde, sobre la card del perfil)
      if (img) {
        frame.destroy();
        label.destroy();
      }
      tab.add(img ? [img] : ([frame, label] as Phaser.GameObjects.GameObject[])).setSize(tabW, tabH).setInteractive({ useHandCursor: true });
      tab.on('pointerup', () => this.setLeagueMode(mode));
      c.add(tab);
      return { mode, frame, label, img };
    });
    c.add(panel);

    const paint = () => {
      panel.removeAll(true);
      const solo = rankedView();
      const doubles = leagueView2v2();
      const m2 = this.leagueMode === '2v2';
      const view = m2 ? doubles : solo;
      const rank = m2 ? league2v2Id() : solo.league;

      const corners = { tl: 0, tr: 0, bl: 9, br: 9 };
      for (const { mode, frame, label, img } of tabs) {
        const active = mode === this.leagueMode;
        if (img) {
          img.setTexture(`menu-tab-${mode}-${active ? 'on' : 'off'}`).setDisplaySize(tabW, (tabW * 256) / 880);
          continue;
        }
        const accent = m2 ? 0xc3a4ff : 0xffdc55;
        frame.clear();
        frame.fillStyle(active ? (m2 ? 0x462481 : 0x59400e) : 0x161c34)
          .fillRoundedRect(-tabW / 2, -tabH / 2, tabW, tabH, corners);
        frame.lineStyle(active ? 2 : 1, active ? accent : 0x535b7b)
          .strokeRoundedRect(-tabW / 2, -tabH / 2, tabW, tabH, corners);
        label.setColor(active ? (m2 ? '#f6eaff' : '#fff3cb') : '#a0a2b7');
      }

      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.35).fillRoundedRect(2, 4, w, h, 17);
      panel.add(g);
      if (this.textures.exists(soloArt)) {
        if (m2) this.leagueDoublesArt(soloArt, doublesArt);
        const art = m2 && this.textures.exists(doublesArt) ? doublesArt : soloArt;
        panel.add(this.add.image(0, 0, art).setOrigin(0).setDisplaySize(w, h));
      } else {
        g.fillStyle(m2 ? 0x241245 : 0x0b1733).fillRoundedRect(0, 0, w, h, 17);
        g.lineStyle(2, m2 ? 0xb06bff : 0x27ccff).strokeRoundedRect(0, 0, w, h, 17);
        g.lineStyle(2, m2 ? 0xc3a4ff : 0xffc24a).strokeRoundedRect(barX - 2, barY - barH / 2 - 2, barW + 4, barH + 4, barH / 2 + 2);
      }

      panel.add(new RankBadge(this, w * 0.133, h / 2, { rank, level: 99, size: Math.min(w * 0.218, h * 0.74), doubles: m2 }));
      // (03-12-2026, usuario) "LIGA" en blanco + el nombre en amarillo (morado claro en 2v2), borde oscuro grueso; si no cabe
      // (DIAMANTE, CHALLENGER...) se achica el texto entero
      const nameStyle = { fontFamily: FONT, fontSize: '27px', stroke: '#061638', strokeThickness: 6, shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 0, fill: true, stroke: true } };
      const n1 = this.add.text(0, h * 0.40, 'LIGA ', { ...nameStyle, color: '#ffffff' }).setOrigin(0, 0.5).setResolution(textResolution);
      const n2 = this.add.text(0, h * 0.40, rankDef(rank).name.toUpperCase(), { ...nameStyle, color: m2 ? '#e1c8ff' : '#ffd23f' }).setOrigin(0, 0.5).setResolution(textResolution);
      const nk = Math.min(1, (barW - 8) / (n1.width + n2.width));
      n1.setScale(nk);
      n2.setScale(nk);
      const nw = (n1.width + n2.width) * nk;
      n1.setX(barX + barW / 2 - nw / 2);
      n2.setX(n1.x + n1.width * nk);
      panel.add([n1, n2]);

      // Las monedas que siguen en vuelo se incorporan al llegar a la tarjeta.
      const held = m2 ? this.hold2v2 : this.leagueHold;
      const progress = view.target == null ? 1 : Phaser.Math.Clamp((view.weekNet - held) / view.target, 0, 1);
      const fillW = barW * progress;
      if (fillW > 0) {
        const overlay = this.add.graphics();
        panel.add(overlay);
        const full = view.promoting && progress === 1;
        const radius = Math.min(barH, fillW) / 2;
        overlay.fillStyle(full ? 0x2fbf6a : m2 ? 0x7a3dff : 0xffbd0a)
          .fillRoundedRect(barX, barY - barH / 2, fillW, barH, radius);
        const shineH = barH * 0.47;
        const shineRadius = Math.min(radius, shineH);
        overlay.fillStyle(full ? 0x7ff0a8 : m2 ? 0xb98aff : 0xffea66)
          .fillRoundedRect(barX, barY - barH / 2, fillW, shineH, { tl: shineRadius, tr: shineRadius, bl: 0, br: 0 });
      }
    };
    paint();
    this.leagueObj = c;
    this.leagueRect = { x: left, y, w, h };
    this.leagueRepaint = () => c.active && paint();

    const off = onPlayerChange(() => c.active && paint());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => off());
  }

  /** Contador de recurso, alineado a la derecha (x = borde derecho). */
  private counter(right: number, y: number, kind: 'coin' | 'cash', value: string) {
    const w = COUNTER_W;
    const h = COUNTER_H;
    const k = h / 42; // los iconos y textos se dibujaron para 42 de alto
    const c = this.add.container(right - w, y);
    const g = this.add.graphics();
    // más visible: fondo más opaco, brillo arriba y borde del color de la moneda (dorado / verde)
    const accent = kind === 'coin' ? 0xffc42e : 0x3fae5a;
    g.fillStyle(0x000000, 0.35).fillRoundedRect(2, 4, w, h, h / 2);
    g.fillStyle(0x0a1838, 0.96).fillRoundedRect(0, 0, w, h, h / 2);
    g.fillStyle(0xffffff, 0.08).fillRoundedRect(8, 3, w - 16, h * 0.35, h * 0.17);
    g.lineStyle(2.5, accent, 1).strokeRoundedRect(0, 0, w, h, h / 2);
    // icono
    // (17-11-2026) moneda: imagen moneda-1.webp (la dibujada solo si falta la textura)
    if (kind === 'coin' && !this.textures.exists('coin-1')) {
      g.fillStyle(C.outline).fillCircle(h / 2, h / 2, 15 * k);
      g.fillStyle(C.yellow).fillCircle(h / 2, h / 2, 11 * k);
      g.fillStyle(C.yellowDark).fillRect(h / 2 - 2 * k, h / 2 - 6 * k, 4 * k, 12 * k);
    } else if (kind === 'cash' && !this.textures.exists('cash-pack')) {
      // billete dibujado (si no cargó la imagen)
      g.fillStyle(C.outline).fillRoundedRect(h / 2 - 15 * k, h / 2 - 9 * k, 30 * k, 18 * k, 4 * k);
      g.fillStyle(0x3fae5a).fillRoundedRect(h / 2 - 13 * k, h / 2 - 7 * k, 26 * k, 14 * k, 3 * k);
      g.fillStyle(0xcdeccf).fillCircle(h / 2, h / 2, 4 * k);
    }
    c.add(g);
    // (17-11-2026) moneda: imagen moneda-1.webp
    if (kind === 'coin' && this.textures.exists('coin-1')) {
      const ci = this.add.image(h / 2, h / 2, 'coin-1').setDisplaySize(32 * k, 32 * k);
      c.add(ci);
      c.setData('coinNormal', ci);
    }
    // (21-11-2026, usuario) MONEDAS 2V2: otra moneda (morada) y borde morado, ocultos hasta que la card de la LIGA muestre la LIGA 2V2 (ver leagueCoins / coinMode)
    if (kind === 'coin') {
      const frame2 = this.add.graphics().setVisible(false);
      frame2.lineStyle(2.5, 0xb06bff, 1).strokeRoundedRect(0, 0, w, h, h / 2);
      c.add(frame2);
      let coin2: Phaser.GameObjects.GameObject;
      if (this.textures.exists('coin-2v2')) coin2 = this.add.image(h / 2, h / 2, 'coin-2v2').setDisplaySize(32 * k, 32 * k);
      else {
        // sin su imagen (public/assets/moneda-2v2.webp): moneda morada dibujada con un 2 en el centro
        const dg = this.add.graphics({ x: h / 2, y: h / 2 });
        dg.fillStyle(0x1d0a3d, 1).fillCircle(0, 0, 15 * k).fillStyle(0x6b2fe0, 1).fillCircle(0, 0, 12.5 * k).fillStyle(0xa77bff, 1).fillCircle(-1.5 * k, -2 * k, 8 * k).fillStyle(0x6b2fe0, 1).fillCircle(0, 0, 7 * k);
        coin2 = dg;
        c.add(dg);
        const two = this.add.text(h / 2, h / 2 + 1, '2', { fontFamily: FONT, fontSize: `${Math.round(13 * k)}px`, color: '#ffffff' }).setOrigin(0.5).setVisible(false);
        c.add(two);
        c.setData('coin2Text', two);
      }
      (coin2 as unknown as Phaser.GameObjects.Components.Visible).setVisible(false);
      if (!c.list.includes(coin2)) c.add(coin2);
      c.setData('frame2', frame2);
      c.setData('coin2v2', coin2);
    }
    // (16-11-2026, usuario) el DINERO con el fardo chico; algo más chico y corrido a la derecha para no tocar el borde redondeado
    if (kind === 'cash' && this.textures.exists('cash-pack')) c.add(this.add.image(h / 2 + 3 * k, h / 2, 'cash-pack').setDisplaySize(32 * k, 32 * k));
    // (16-11-2026, usuario) cantidad alineada a la DERECHA, pegada al botón (i) / (+)
    const txtRight = w - h / 2 + 2 - 14 * Math.max(0.8, k) - 8;
    const txt = this.add.text(txtRight, h / 2, value, { ...textStyle(Math.round(23 * k)), color: kind === 'coin' ? '#ffe28a' : '#c9f5d2' }).setOrigin(1, 0.5);
    fitText(txt, COUNTER_TEXT_W);
    c.add(txt);
    c.setData('text', txt);
    c.setData('icon', g);
    // (i): qué es, para qué sirve y cómo conseguirla (antes, un "+" sin función)
    const info = this.add.container(w - h / 2 + 2, h / 2).setScale(Math.max(0.8, k));
    const ig = this.add.graphics();
    // (26-11-2026, usuario) con las MONEDAS 2V2 a la vista, la (i) en MORADO (su color)
    const paintInfo = (purple: boolean) => ig.clear().fillStyle(0x0a1638, 1).fillCircle(0, 0, 14).fillStyle(purple ? 0xb06bff : accent, 1).fillCircle(0, 0, 12);
    paintInfo(false);
    c.setData('paintInfo', paintInfo);
    // dinero: "+" (lleva a comprar más a la Tienda); monedas: "i" (ventana de cómo conseguirlas y para qué sirven)
    info.add([ig, this.add.text(0, kind === 'cash' ? 0 : 1, kind === 'cash' ? '+' : 'i', { fontFamily: FONT, fontSize: kind === 'cash' ? '24px' : '18px', color: kind === 'cash' ? '#ffffff' : '#0a1638' }).setOrigin(0.5)]);
    info.setSize(40, 42).setInteractive({ useHandCursor: true }); // zona táctil generosa aunque el contador sea bajo
    // el + del DINERO lleva a la Tienda y esta baja sola hasta la sección DINERO; la (i) de las monedas abre su información
    info.on('pointerup', () => (kind === 'cash' ? this.shopOpen() && this.scene.start('Shop', { scrollTo: 'cash' }) : this.currencyInfo(kind === 'coin' && this.leagueMode === '2v2' ? 'coin2v2' : kind)));
    c.add(info);
    return c;
  }

  /** Ventana de información de la moneda: para qué sirve y cómo se consigue. */
  private currencyInfo(kind: 'coin' | 'cash' | 'coin2v2') {
    const two = kind === 'coin2v2'; // (21-11-2026) las MONEDAS 2V2 (moneda morada del ranking 2v2)
    const coin = kind === 'coin' || two;
    const W = this.scale.width;
    const H = this.scale.height;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const close = () => objs.forEach((o) => o.destroy());
    const shade = this.add.rectangle(0, 0, W, H, 0x02060f, 0.72).setOrigin(0).setDepth(8000).setInteractive();
    shade.on('pointerup', close);
    objs.push(shade);
    const pw = Math.min(600, W - 40);
    const ph = 470;
    const accent = two ? 0xb06bff : coin ? 0xffc42e : 0x3fae5a;
    const p = this.add.container(W / 2, H / 2).setDepth(8001);
    objs.push(p);
    p.add(this.add.rectangle(0, 0, pw, ph, 0, 0.001).setInteractive());
    const g = this.add.graphics();
    g.lineStyle(10, accent, 0.22).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 24);
    g.fillStyle(0x0b1733, 0.98).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 24);
    g.lineStyle(3, accent, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 24);
    // icono grande
    g.fillStyle(0x0a1638, 1).fillCircle(0, -ph / 2 + 64, 36);
    g.fillStyle(accent, 1).fillCircle(0, -ph / 2 + 64, 32);
    // (17-11-2026) moneda: imagen moneda-1.webp (la dibujada solo si falta la textura)
    const coinKey = two ? 'coin-2v2' : 'coin-1';
    const coinImg = coin && this.textures.exists(coinKey);
    if (coin) {
      // con la imagen, se agrega justo después del fondo (abajo)
      if (!coinImg) {
        g.fillStyle(two ? 0x4b1fa8 : 0xd99400, 1).fillCircle(0, -ph / 2 + 64, 22);
        g.fillStyle(two ? 0x8a4bff : 0xffd23f, 1).fillCircle(0, -ph / 2 + 62, 20);
      }
    } else {
      g.fillStyle(0x0a1638, 1).fillRoundedRect(-22, -ph / 2 + 50, 44, 28, 5);
      g.fillStyle(0x2f8f48, 1).fillRoundedRect(-19, -ph / 2 + 53, 38, 22, 4);
      g.fillStyle(0xcdeccf, 1).fillCircle(0, -ph / 2 + 64, 6);
    }
    p.add(g);
    if (coinImg) p.add(this.add.image(0, -ph / 2 + 64, coinKey).setDisplaySize(44, 44));
    p.add(this.add.text(0, -ph / 2 + 126, two ? 'MONEDAS 2V2' : coin ? 'MONEDAS' : 'DINERO', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(3));
    const section = (y: number, title: string, body: string) => {
      p.add(this.add.text(-pw / 2 + 34, y, title, { fontFamily: FONT, fontSize: '18px', color: coin ? '#ffd23f' : '#9fe8a0' }).setOrigin(0, 0.5).setLetterSpacing(1));
      p.add(this.add.text(-pw / 2 + 34, y + 16, body, { fontFamily: FONT, fontSize: '17px', color: '#dbe5ff', wordWrap: { width: pw - 68 }, lineSpacing: 2 }).setOrigin(0, 0));
    };
    if (two) {
      section(-ph / 2 + 172, 'PARA QUÉ SIRVEN', 'Son tu contador del RANKING 2V2: deciden tu rango en la LIGA 2V2 (de Bronce a Challenger). No se usan en la Tienda ni en la Liga normal.');
      section(-ph / 2 + 290, 'CÓMO CONSEGUIRLAS', `Ganando partidas 2v2: +${COINS_2V2.win}. Perder resta ${COINS_2V2.loss} y rendirte ${COINS_2V2.surrender}. Nunca bajan de 0.`);
    } else if (coin) {
      section(-ph / 2 + 172, 'PARA QUÉ SIRVEN', 'Son tu oro competitivo: pagan la entrada de las partidas de Liga y deciden tu puesto en el RANKING GLOBAL. No se usan en la Tienda.');
      section(-ph / 2 + 290, 'CÓMO CONSEGUIRLAS', 'Ganando partidas de Liga, en las ruletas diarias, el premio diario, el pase de temporada y la recompensa semanal de tu liga.');
    } else {
      section(-ph / 2 + 172, 'PARA QUÉ SIRVE', 'Es la moneda de la Tienda: compra estilos y el Pase Premium.');
      section(-ph / 2 + 290, 'CÓMO CONSEGUIRLO', 'En el pase de temporada (también el gratis), el premio diario y la recompensa semanal de tu liga (desde Plata).');
    }
    p.add(arcadeButton(this, 0, ph / 2 - 52, 240, 66, 'ENTENDIDO', close, { palette: coin ? 'yellow' : 'blue' }));
    p.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: p, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  }

  // ---------------------------------------------------------------- botones laterales
  private shopGiftPending() {
    const p = getPlayer();
    const guideGift = !isDevMode() && guidedStep(p.level, p.tutorial) === 'shop' && !p.tutorial?.includes(GUIDE.shopGift);
    return guideGift || shopGiftStatus().available;
  }

  /**
   * Tarjeta lateral (PERSONAJE / TIENDA): paralelogramo con esquinas redondeadas, borde neón,
   * icono grande y texto. `locked` = apagada (sección sin construir) con pestaña de candado.
   */
  private sideButton(x: number, y: number, label: string, icon: 'user' | 'shop', locked: boolean, onClick: () => void, badgeCount = 0) {
    const c = this.add.container(x, y);
    const w = 214;
    const h = 136;
    const k = 14; // inclinación (la parte de arriba se corre a la derecha)
    const shape = roundedPoly([[-w / 2 + k, -h / 2], [w / 2, -h / 2], [w / 2 - k, h / 2], [-w / 2, h / 2]], 16);
    const pal = locked
      ? { fill: 0x0a1226, top: 0x141f3a, line: 0x2c3d66, lineA: 0.8, icon: 0x8391b3, text: '#9aa6c4', glow: 0 }
      : { fill: 0x0b1733, top: 0x1b2d5c, line: 0x3a7bff, lineA: 1, icon: 0xdbe5ff, text: '#ffffff', glow: 0.22 };

    const g = this.add.graphics();
    // sombra
    g.fillStyle(0x000000, 0.35).fillPoints(shape.map((p) => ({ x: p.x + 4, y: p.y + 7 })), true);
    // halo neón (solo activa)
    if (pal.glow) g.lineStyle(10, pal.line, pal.glow).strokePoints(shape, true, true);
    // cuerpo + brillo superior (degradado vertical aproximado con la misma forma encogida)
    g.fillStyle(pal.fill, locked ? 0.9 : 0.94).fillPoints(shape, true);
    g.fillStyle(pal.top, 0.55).fillPoints(shape.filter((p) => p.y < 0).map((p) => ({ x: p.x * 0.97, y: p.y * 0.96 })), true);
    // borde
    g.lineStyle(3, pal.line, pal.lineA).strokePoints(shape, true, true);
    // filo de luz arriba
    g.lineStyle(2, 0xffffff, locked ? 0.08 : 0.22).lineBetween(-w / 2 + k + 18, -h / 2 + 4, w / 2 - 18, -h / 2 + 4);
    c.add(g);

    // icono
    const ig = this.add.graphics({ x: 0, y: -22 });
    ig.fillStyle(pal.icon);
    if (icon === 'user') {
      ig.fillCircle(0, -10, 16);
      ig.fillRoundedRect(-26, 8, 52, 28, { tl: 22, tr: 22, bl: 6, br: 6 });
    } else {
      ig.lineStyle(5, pal.icon);
      ig.beginPath().moveTo(-34, -20).lineTo(-24, -20).lineTo(-16, 14).lineTo(22, 14).strokePath(); // asa + base
      ig.fillPoints([{ x: -22, y: -12 }, { x: 30, y: -12 }, { x: 24, y: 8 }, { x: -17, y: 8 }], true); // cesta
      ig.fillStyle(pal.fill);
      for (let i = 0; i < 3; i++) ig.fillRect(-12 + i * 13, -8, 6, 12); // rejilla
      ig.fillStyle(pal.icon).fillCircle(-10, 24, 5.5).fillCircle(18, 24, 5.5); // ruedas
    }
    c.add(ig);

    // (21-11-2026, usuario) el texto centrado bajo el icono (antes corrido a la izquierda)
    c.add(this.add.text(0, locked ? 26 : 34, label, { ...textStyle(24, pal.text), strokeThickness: 0 }).setOrigin(0.5));
    if (locked) {
      c.add(this.add.text(0, 52, 'PRÓXIMAMENTE', { ...textStyle(15, '#7d8bb0'), strokeThickness: 0 }).setOrigin(0.5));
      // pestaña con candado en la esquina superior derecha
      const tab = this.add.graphics({ x: w / 2 - 34, y: -h / 2 + 4 });
      tab.fillStyle(0x16223f, 1).fillPoints(roundedPoly([[-26, -14], [32, -14], [26, 26], [-32, 26]], 9), true);
      tab.lineStyle(2, 0x2c3d66, 1).strokePoints(roundedPoly([[-26, -14], [32, -14], [26, 26], [-32, 26]], 9), true, true);
      tab.lineStyle(4, 0xb7c2de).beginPath().arc(0, 2, 7, Math.PI, 0).strokePath(); // arco del candado
      tab.fillStyle(0xb7c2de).fillRoundedRect(-11, 2, 22, 17, 4);
      tab.fillStyle(0x16223f).fillCircle(0, 9, 3).fillRect(-1.5, 9, 3, 6);
      c.add(tab);
    } else {
      // chevron › a media altura de la card (21-11-2026, usuario; antes abajo, junto al texto). x corrida por la inclinación del borde
      const ch = this.add.graphics({ x: w / 2 - 24 - k / 2, y: 0 });
      ch.lineStyle(5, 0xffffff).beginPath().moveTo(-5, -9).lineTo(4, 0).lineTo(-5, 9).strokePath();
      c.add(ch);
    }

    if (badgeCount > 0) {
      const badge = this.add.container(w / 2 - 10, -h / 2 + 8);
      const bg = this.add.graphics();
      bg.fillStyle(0x0a1638, 1).fillCircle(0, 0, 21);
      bg.fillStyle(0xff3b4f, 1).fillCircle(0, 0, 18);
      badge.add([bg, this.add.text(0, 0, String(Math.min(99, badgeCount)), { fontFamily: FONT, fontSize: '18px', color: '#ffffff', stroke: '#5a0a14', strokeThickness: 3 }).setOrigin(0.5)]);
      c.add(badge);
      this.tweens.add({ targets: badge, scale: { from: 1, to: 1.16 }, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    c.setSize(w, h).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      this.tweens.add({ targets: c, scale: { from: 0.94, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      onClick();
    });
  }

  // ---------------------------------------------------------------- barra inferior
  private bottomBar(W: number, top: number, h: number, showLeague: boolean) {
    // panel oscuro con borde superior cyan
    const bar = this.add.graphics();
    bar.fillStyle(0x030c22, 0.96).fillRect(0, top, W, h);
    bar.fillStyle(0x3a8bff, 0.9).fillRect(0, top, W, 3);
    const cy = top + h / 2 - 6;

    const tab = (label: string, x: number, icon: 'rank' | 'home' | 'event', active: boolean, onClick: () => void) => {
      // resalte de la pestaña activa
      if (active) {
        const hl = this.add.graphics();
        hl.fillStyle(0x1b5fc2, 0.5).fillRoundedRect(x - 58, top + 8, 116, h - 16, 16);
        hl.fillStyle(0x3a8bff, 1).fillRoundedRect(x - 30, top, 60, 4, 2); // indicador superior
      }
      const col = active ? 0xffffff : 0x7f93bf;
      const ig = this.add.graphics({ x, y: cy - 2 });
      ig.fillStyle(col);
      if (icon === 'home') ig.fillTriangle(-16, 4, 16, 4, 0, -16).fillRect(-11, 2, 22, 13);
      else if (icon === 'rank') {
        // podio
        ig.fillRect(-16, 0, 10, 12).fillRect(-5, -8, 10, 20).fillRect(6, -4, 10, 16);
      } else {
        // calendario
        ig.fillRoundedRect(-15, -12, 30, 26, 4);
        ig.fillStyle(0x030c22).fillRect(-11, -4, 22, 2);
        ig.fillStyle(col).fillRect(-11, -14, 4, 6).fillRect(7, -14, 4, 6);
      }
      this.add.text(x, cy + 30, label, { fontFamily: FONT, fontSize: '17px', color: active ? '#ffffff' : '#7f93bf' }).setOrigin(0.5);
      const hit = this.add.rectangle(x, top + h / 2, W / (showLeague ? 3 : 2) - 6, h, 0x000000, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        this.tweens.add({ targets: ig, scale: { from: 0.85, to: 1 }, duration: 180, ease: 'Back.easeOut' });
        onClick();
      });
    };

    if (showLeague) tab('RANKING', W * 0.2, 'rank', false, () => this.openRanked());
    tab('INICIO', W * (showLeague ? 0.5 : 0.25), 'home', true, () => undefined);
    tab('EVENTOS', W * (showLeague ? 0.8 : 0.75), 'event', false, () => this.openEventos());
  }

  // ---------------------------------------------------------------- aviso temporal
  private toast(msg: string) {
    const W = this.scale.width;
    const H = this.scale.height;
    const t = this.add.text(W / 2, H * 0.68, msg, textStyle(26, '#ffffff')).setOrigin(0.5).setDepth(9000).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: t.y - 20, duration: 200 });
    this.tweens.add({ targets: t, alpha: 0, delay: 1100, duration: 300, onComplete: () => t.destroy() });
  }
}
