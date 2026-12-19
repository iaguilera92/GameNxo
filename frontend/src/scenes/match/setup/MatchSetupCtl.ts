/**
 * TEMA: ARMAR EL PARTIDO (antes, el cuerpo de MatchScene.create()). MatchScene.create() llama, en este orden y sin saltarse ninguno:
 *       resetForNewMatch → createWorld → createActors → createScoreAndZone → createControls → createServeAndFx → bindInput → startMatch.
 *       Cada uno es un tramo seguido del create de antes, tal cual (la escena se reutiliza: aquí se limpia lo del partido anterior).
 *       Además: preloadAssets (Phaser preload: carga solo lo de este partido) e initScene (Phaser init: datos del partido).
 * NO HACE: la lógica del partido (cada tema en su controlador); el orden del cuadro (match/frame.ts). CAMBIAR EL ORDEN de estos
 *          pasos = cambiar el juego (dependen unos de otros: p. ej. createControls usa el marcador de createScoreAndZone).
 * ESTADO PROPIO (private): ninguno.
 * ESCRIBE COMPARTIDO: crea y reinicia los objetos y campos de la escena (actores, pelota, botones, HUD, efectos, marcador, ZONA,
 *          red) y los de cada controlador por sus métodos (set…, reset…).
 * LEE: perfil y ajustes del jugador, m.net / vsOpp / doubles / guide / tutorial / evMap / botKit.
 * ETAPA del cuadro: ninguna (corre una vez, en create, antes del primer cuadro).
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ · 2v2 ✔.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { EVENTOS } from '../../../domain/eventosConfig';
import { EventosRun } from '../../../logic/eventos/EventosRun';
import { LavaFx } from '../../../fx/LavaFx';
import { EventosHud } from '../../../ui/EventosHud';
import { COURT, DASH_COOLDOWN, RALLY_LIMIT, SMASH_COOLDOWN, MAX_LEVEL } from '../../../config';
import { Ball } from '../../../objects/Ball';
import { Character, PLAYER_LOOK, lookForSkin, playerLook } from '../../../objects/Character';
import { restoreTutorialSkin } from '../../../domain/tutorialSkinSwap';
import { BotBrain } from '../../../ai/BotBrain';
import { profileForMatch } from '../../../ai/BotProfile';
import { BOT_PRODUCTION, botRankDef } from '../../../ai/botProduction';
import { ServeController } from '../../../logic/ServeController';
import { ServeAI } from '../../../logic/ServeAI';
import { ServeButton } from '../../../ui/ServeButton';
import { ChargeMeter } from '../../../ui/ChargeMeter';
import { BUTTON_ART, defButtonKey } from '../../../ui/buttonArt';
import { ChargeAura, ChargeSparks } from '../../../fx/shotFx';
import { getProfile } from '../../../logic/Profile';
import { chargeFxOf } from '../../../domain/chargeFx';
import { ChargeSpriteFx, chargeFxReady, isSpriteCharge } from '../../../fx/chargeFx';
import { HyperAura } from '../../../objects/HyperAura';
import { Score } from '../../../logic/Score';
import { ABILITIES } from '../../../logic/Abilities';
import { Joystick } from '../../../ui/Joystick';
import { AbilityButton, elementTexture } from '../../../ui/AbilityButton';
import { Emotes } from '../../../ui/Emotes';
import { equippedEmotes } from '../../../domain/emotes';
import { getPlayer } from '../../../domain/playerStore';
import { type PlayerState } from '../../../domain/player';
import { textStyle } from '../../../ui/theme';
import { COURT_SHIFT } from '../../../view/projection';
import { resolveAmbiente, footerColor } from '../../../view/CourtView';
import { stopIntroMusic } from '../../../fx/introMusic';
import { playMatchMusic, stopMatchMusic } from '../../../fx/matchMusic';
import { LobTracker } from '../../../logic/LobSmash';
import { LobMarker } from '../../../fx/LobMarker';
import { SmokeTrail } from '../../../fx/SmokeTrail';
import { DropZeroFx, SmashElementFx } from '../../../fx/smashElementFx';
import { SmashCinematic } from '../../../fx/SmashCinematic';
import { SMASH_LOOK } from '../../../fx/smashFx';
import { INFERNO, InfernoDrive } from '../../../logic/InfernoDrive';
import { GhostTrail, InfernoFire } from '../../../fx/InfernoFx';
import { EnergyCineFx } from '../../../fx/energyBallCine';
import { MATCH_PROBE_METHODS, MatchProbe, matchPerfEnabled } from '../../../fx/matchProbe';
import { EnergyImpactFx } from '../../../fx/energyBallFx';
import { registerNxoAnims } from '../../../objects/NxoActor';
import { ZONE_SKINS, isZoneSkin, zoneSkinOf } from '../../../domain/zoneSkins';
import { applyCharColor, devCharColor } from '../../../fx/CharColorFx';
import { charColorOf } from '../../../domain/charColors';
import { isUnlocked } from '../../../domain/unlocks';
import { TornadoFx, WindSphereFx } from '../../../fx/hurricaneFx';
import { playMatchIntro } from '../../../fx/matchIntro';
import { ServeTurnTag } from '../../../ui/ServeTurnTag';
import { setupUiCamera } from '../../../view/uiCamera';
import { AmbientClock } from '../../../fx/ambientClock';
import { createMissionTracker } from '../../../domain/matchMissions';
import { isDevMode } from '../../../domain/devMode';
import { MatchCoach } from '../../../tutorial/MatchCoach';
import { ZoneTracker } from '../../../logic/Zone';
import { ZoneFx } from '../../../fx/ZoneFx';
import { RemoteInterp } from '../../../net/interp';
import { createServeCountdown } from '../../../fx/sideNotice';
import { TimingRing } from '../../../fx/timingFx';
import { getSettings } from '../../../logic/Settings';
import { stopMotion } from '../../../logic/PlayerMotion';
import { DASH } from '../../../logic/DashSprint';
import { DashFx } from '../../../fx/dashFx';
import { HitDebug } from '../../../fx/hitDebug';
import { StunFog } from '../../../fx/stunFog';
import { emptyZoneStats } from '../../../domain/zoneProgress';
import { WallFx } from '../../../fx/wallFx';
import { ensureShapeTex } from '../../../fx/shapeTex';
import { BOT_WIDE_RUN, HURRICANE_RUN_TINT, LAT_C, P_X, B_X, RESIST_PASSIVE, devFlagOn } from '../constants';
import { type Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';
import { eventoMap, type EventoMapId } from '../../../domain/eventosConfig';
import { type DoublesSkins, doublesSkinsFor } from '../../../characters/catalog';
import { netDuoProfiles, netDuoSkins } from '../../../net/doubles';
import { rivalLevelFor } from '../../../ai/BotProfile';
import { queueButtonArt, queueDefButtonArt } from '../../../ui/buttonArt';
import { queueHitFx } from '../../../fx/shotFx';
import { queueChargeFxArt } from '../../../fx/chargeFx';
import { queueScoreboardArt } from '../../../ui/ScoreBoard';
import { queueEmoteArt } from '../../../ui/Emotes';
import { isMascotaId, queueMascotaCorriendo, queueMascotaPatitas, queueMascotaQuieto, queueMascotaReacciones, queueMascotaDefensivo } from '../../../mascotas/mascotaArt';
import { petOfDefensive } from '../../../domain/defensivePowers';
import { queueAmbiente } from '../../../view/CourtView';
import { takePickedAmbiente } from '../../../fx/matchMusic';
import { queueLobMarker, queueSuperSmashFx } from '../../../fx/LobMarker';
import { queueAuraSmoke } from '../../../fx/SmashCinematic';
import { queueInfernoArt } from '../../../fx/InfernoFx';
import { queueApocalipsisArt } from '../../../fx/apocalipsisCine';
import { queueNxoSpriteLoads, sheetsOf } from '../../../objects/NxoActor';
import { botKitFor, randomBotKit, randomDoublesKits } from '../../../ai/botKit';
import { queueAmbientBird } from '../../../fx/AmbientBird';
import { queueBounceFx, queueComboImpactFx, queueDefensiveImpactFx, queueRunDustFx, queueSpecialImpactFx, queueStunImpactFx, queueUltiImpactFx } from '../../../fx/ImpactFx';
import { queueServeTagArt } from '../../../ui/ServeTurnTag';
import { queueWalkers } from '../../../fx/parkWalkers';
import { queueSpectators } from '../../../fx/spectators';
import { type MissionId } from '../../../domain/matchMissions';
import { isTutorialMatch } from '../../../domain/tutorialMatch';
import { TUTORIAL_REQUIRED_LEVELS, tutorialMissionsFor } from '../../../domain/tutorialMissions';
import { type GuidedMatch } from '../../../domain/tutorial';
import { queueMissionAlertArt } from '../../../fx/missionAlert';
import { queueGazeArt } from '../../../fx/infernoGaze';
import { type MatchNet } from '../../../net/MatchNet';
import * as defFx from '../../../fx/defensiveFx';
import { NO_TUTORIAL } from '../tutorial/TutorialHooks';
import { setLane } from '../lane';

export class MatchSetupCtl {
  constructor(private readonly m: MatchScene) {}
  /** un personaje del partido (dibujo + posición) */
  makeActor(look: typeof PLAYER_LOOK, view: 'front' | 'back', x: number, dir: number): Actor {
    return {
      ch: new Character(this.m, 0, 0, look, view, { inMatch: true }),
      x,
      y: LAT_C,
      dir,
      stun: 0,
      warp: 1,
      vanished: false,
    };
  }
  /** create: partido nuevo: limpia lo que quedó del anterior (la escena se reutiliza) y fija el ambiente */
  resetForNewMatch() {
    this.m.scheduleMenuArtFree();
    ensureShapeTex(this.m); // formas cacheadas de las partículas (disco, estrella, aros)
    // botón de PRUEBAS del nivel 9 (cambiar de personaje): al cerrarse el partido (fin, rendirse, salir) vuelve el
    // personaje con el que se pulsó JUGAR; si se cierra por el cambio de personaje (reinicio), no
    this.m.skinPicker = undefined; // la escena se reutiliza al reiniciar: el panel anterior ya no existe
    this.m.ui.reset(); // partido nuevo: sin pedidos de interfaz del anterior (actores nuevos)
    this.m.tutDirector.onCreate(); // niveles 8 y 9: lo que quedó del partido anterior (la escena se reutiliza)
    this.m.resistAura = null; // el escudo del partido anterior ya se destruyó con la escena
    this.m.comboCtl.setComboBlockHeld(false);
    this.m.skinSwapping = false;
    // la prueba del COMBO rival no pasa a la escena reiniciada salvo por tutFlags.rivalComboTest (la escena se reutiliza)
    this.m.rivalComboPicker = undefined;
    this.m.rivalComboTest = null;
    this.m.remoteComboCtl.setRivalComboArmed(false);
    this.m.rivalTestPending = false;
    this.m.events.once('shutdown', () => {
      if (!this.m.skinSwapping) restoreTutorialSkin();
    });
    registerNxoAnims(this.m); // animaciones de los personajes recién cargados (preload)
    this.m.hitDbg = devFlagOn('dev.hitDebug') ? new HitDebug(this.m, () => this.m.hitDbgActors(), () => this.m.ball.sprite) : null;
    // estado (la escena se reutiliza en revanchas)
    // el ambiente se resuelve YA (antes de crear nada) para que la cancha, la red y los personajes nazcan con su desplazamiento (COURT_SHIFT)
    const amb0 = resolveAmbiente(this.m, this.m.ambienteHint, this.m.doubles);
    if (amb0) this.m.ambienteHint = amb0.key;
    COURT_SHIFT.y = amb0?.courtDY ?? 0;
    this.m.events.once('shutdown', () => (COURT_SHIFT.y = 0));
    this.m.state.setPhase('intro', 'create');
    this.m.warmUpShaders(); // compila ya los efectos que se compilaban al primer uso (tirones de ~90 ms en el log online)
    this.m.missions = createMissionTracker(); // misiones de cero en cada partida
    this.m.hitsCtl.setMissionShot(null);
    this.m.lastHitter = null;
    this.m.state.setBounces(0, 'create');
    this.m.smashImpact.setSmashArmed(false);
    this.m.netRival.setNetRivalArmed(false);
    this.m.smashGlow = { player: null, bot: null, mate: null };
    this.m.net2Ctl.setNet2MateArmed(false); // (la escena se reutiliza: sin halos de una partida anterior)
    this.m.state.setServing(false, 'create');
    this.m.state.setFaults(0, 'create');
    this.m.serveHint = undefined;
    this.m.charging = false;
    this.m.charge = 0;
    this.m.chargeFull = false;
    this.m.paused = false;
    this.m.dialog = [];
  }
  /** create: cámaras, efectos de base, relojes, la cancha y los EVENTOS */
  createWorld() {
    this.m.cameras.main.fadeIn(250, 0, 0, 0);
    // HUD/botones en su propia cámara: el zoom del partido no los mueve (view/uiCamera.ts)
    setupUiCamera(this.m);
    this.m.lobZoomK = 0;
    this.m.lobVignette = this.m.view.makeVignette();
    this.m.shot.setDashHit(null);
    this.m.timing.clear();
    stopMotion(this.m.motion);
    this.m.userDef.setDashRun(null);
    this.m.dashFx = new DashFx(this.m, DASH);
    this.m.hurricaneCtl.hurDash = new DashFx(this.m, { ...DASH, ghostTint: HURRICANE_RUN_TINT });
    this.m.wallFx = new WallFx(this.m);
    this.m.simClock = 0;
    this.m.simRealAt = performance.now();
    this.m.contactClock = 0;
    this.m.perfectStreak = 0;
    this.m.timingRing = new TimingRing(this.m);
    this.m.ambientClock = new AmbientClock(this.m.time);
    this.m.view.drawCourt();
    // El ambiente nevado no cubre toda la altura útil de la pantalla: cualquier
    // hueco entre la imagen y los controles debe continuar el azul de la nieve,
    // nunca mostrar el fondo negro por defecto de la cámara.
    if (this.m.ambienteKey === 'ambiente-4') this.m.cameras.main.setBackgroundColor(footerColor(this.m.ambienteKey));
    // EVENTOS: la lava va sobre la cancha (bajo los personajes) y la ficha de RETOS
    if (this.m.evMap) {
      this.m.ev = new EventosRun(this.m.evMap);
      this.m.evFx = this.m.ev.lava ? new LavaFx(this.m) : null;
      this.m.evHud = new EventosHud(this.m, this.m.ev);
    }
  }
  /** create: personajes (tú, el rival y, en 2v2, aliado y 2.º rival), mascotas, colores, auras, efectos de carga, pelota y cerebros de los bots */
  createActors() {
    this.m.player = this.makeActor(playerLook(getProfile().skin), 'back', COURT.left - 40, 1);
    // la escena se reutiliza (revancha, otro partido): la mascota y su sombra de la anterior ya se destruyeron
    this.m.pets = [];
    this.m.dogCtl.dogDef = null;
    // en red el rival se ve con SU personaje (el que llega en opponent.skin; respaldo: rivalLook); contra el BOT, como siempre
    this.m.bot = this.makeActor(this.m.rivalLk(), 'front', COURT.right + 40, -1);
    // tu mascota; online 1v1, también la del RIVAL (opponent.mascota). AJUSTES > OCULTAR MASCOTAS quita las dos. El bot no trae
    if (!getSettings().hidePetInMatch) {
      this.m.view.addPetFollow('player', getPlayer().equipped.mascota);
      this.m.view.addPetFollow('bot', this.m.vsOpp?.mascota);
    }
    // ESTILO DE COLOR del personaje (fx/CharColorFx.ts): el elegido en PERSONALIZACIÓN ('dev.charColor' lo fuerza)
    const charColor = devCharColor() ?? getProfile().color;
    if (charColor !== 'classic') applyCharColor(this.m.player.ch, charColor, getProfile().skin);
    // en red, el rival con SU estilo de color (llega en opponent.color; uno desconocido se ignora)
    // contra el bot: su CROMA del kit de esta partida (ai/botKit.ts)
    const rivalColor = this.m.vsOpp ? charColorOf(this.m.vsOpp.color) : (this.m.botKit.color ?? 'classic'); // en red, su estilo de color (17-12-2026: ya no se fuerza 'classic')
    if (rivalColor !== 'classic') applyCharColor(this.m.bot.ch, rivalColor, this.m.rivalSkin());
    // (la raqueta que sale volando con la ULTI usa el mismo estilo: loseRacket)
    this.m.colorStyle = { player: { id: charColor, skin: getProfile().skin }, bot: { id: rivalColor, skin: this.m.rivalSkin() } };
    // aura de la ZONA con los colores de tu ESTILO DE ZONA (domain/zoneSkins.ts); se crea ya con ellos (encenderla no rehace emisores)
    const myZone = zoneSkinOf(getPlayer() as PlayerState);
    this.m.aura = new HyperAura(this.m, this.m.player.ch, myZone.aura, myZone.auraPal);
    this.m.chargeRing = this.m.add
      .ellipse(0, 0, 120, 40, 0x6ec1ff, 0.25)
      .setStrokeStyle(5, 0xd6f0ff, 0.9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.m.chargeMeter = new ChargeMeter(this.m);
    this.m.chargeAura = new ChargeAura(this.m);
    this.m.chargeSparks = new ChargeSparks(this.m);
    this.m.rivalSparks = new ChargeSparks(this.m);
    this.m.rivalAura = new ChargeAura(this.m);
    this.m.rivalRing = this.m.add
      .ellipse(0, 0, 120, 40, 0x6ec1ff, 0.25)
      .setStrokeStyle(5, 0xd6f0ff, 0.9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.m.rivalRingGold = false;
    this.m.chargeCtl.setRivalChargeT(0);
    this.m.rivalChargeSnd?.destroy(); // (la escena se reutiliza: sin el sonido de una partida anterior)
    this.m.rivalChargeSnd = null;
    // efectos de CARGA con sprites: el mío (Personalización; por defecto el de mi personaje) y el del rival en red
    const myFx = getProfile().charge;
    this.m.chargeKind = chargeFxReady(this.m, myFx) ? myFx : 'classic';
    this.m.chargeSprite = new ChargeSpriteFx(this.m);
    if (isSpriteCharge(this.m.chargeKind)) this.m.chargeSprite.use(this.m.chargeKind);
    // (el kit del bot se eligió en preload: randomBotKit)
    const rivalFx = this.m.vsOpp ? chargeFxOf(this.m.vsOpp.charge, this.m.vsOpp.skin) : this.m.botKit.charge;
    this.m.rivalChargeKind = chargeFxReady(this.m, rivalFx) ? rivalFx : 'classic';
    this.m.rivalChargeSprite = new ChargeSpriteFx(this.m);
    if (isSpriteCharge(this.m.rivalChargeKind)) this.m.rivalChargeSprite.use(this.m.rivalChargeKind);
    this.m.dizzy = this.m.smashImpact.makeDizzy();
    this.m.dizzyP = this.m.smashImpact.makeDizzy();
    this.m.ball = new Ball(this.m);
    this.m.ballHidden = false; // la escena se reutiliza: la pelota nueva parte visible
    // puede salir de la cancha a por la pelota abierta (1v1 y los dos rivales del 2v2)
    const botBounds = { xMin: B_X[0], xMax: B_X[1], yMin: Y_MIN - BOT_WIDE_RUN, yMax: Y_MAX + BOT_WIDE_RUN, wide: this.m.doubles };
    const prodTier = this.m.botProd ? BOT_PRODUCTION.tier : undefined;
    this.m.brain = new BotBrain(botBounds, profileForMatch(this.m.rivalLevel, prodTier, this.m.botProd ? botRankDef(this.m.botRank) : null));
    this.m.ai = this.m.brain.ai;
    // 2v2: el aliado (el otro personaje, de espaldas) y el 2.º rival (de frente), cada uno con su dibujo y su cerebro
    if (this.m.doubles) {
      const mySkin = getProfile().skin;
      const otherSkin = this.m.net2 ? this.m.net!.opponent.skin : this.m.duo?.ally ?? this.m.rivalSkin();
      this.m.ally = this.makeActor(playerLook(otherSkin), 'back', COURT.left - 40, 1);
      this.m.allyRemote = this.m.net2;
      this.m.net2Ctl.net2SetupSeats(); // (19-12-2026) qué rivales son humanos (en el host no se simulan)
      this.m.net2Rem = [0, 1, 2].map(() => ({ interp: new RemoteInterp(100), last: null }));
      this.m.net2BotSend = [1, 2].map(() => ({ at: 0, x: 0, y: 0, moving: false }));
      const r2 = this.makeActor(lookForSkin(this.m.rival2Skin(), 'front', mySkin), 'front', COURT.right + 40, -1);
      this.m.rivalActors = [this.m.bot, r2];
      this.m.rivalBrains = [this.m.brain, new BotBrain(botBounds, profileForMatch(this.m.rivalLevel, prodTier))];
      this.m.ally.y = LAT_C - 70;
      r2.y = LAT_C + 70;
      this.m.allyBrain = new BotBrain({ xMin: P_X[0], xMax: P_X[1], yMin: Y_MIN, yMax: Y_MAX, wide: true }, profileForMatch(Math.max(1, getProfile().level), prodTier));
      this.m.allyBrain.noErrors = this.m.intro2v2;
      // contra bots, los tres bots usan sus habilidades en cuanto pueden (BotBrain.eager: recargas del jugador)
      if (!this.m.net) for (const b of [...this.m.rivalBrains, this.m.allyBrain]) b.eager = true;
      // (18-12-2026, usuario: "las mascotas no se ven en el 2v2") la mascota de tu COMPAÑERO online (opponent.mascota), si no se ocultan
      if (this.m.net2 && !getSettings().hidePetInMatch) this.m.view.addPetFollow('mate', this.m.net?.opponent.mascota);
    }
    // BOT PRODUCCIÓN: todos los bots del partido (rival / rivales y aliado) con habilidades en cuanto pueden y todos los golpes
    if (this.m.botProd) for (const b of new Set([this.m.brain, ...this.m.rivalBrains, ...(this.m.doubles && this.m.allyBrain ? [this.m.allyBrain] : [])])) {
      b.eager = BOT_PRODUCTION.eager;
      b.production = true;
    }
  }
  /** create: marcador, ZONA y pasivas del personaje */
  createScoreAndZone() {
    // partidos cortos (a 4 puntos) solo en el tutorial hasta el nivel 11: desde el 12, partidos completos (antes hasta el 15)
    const shortMatch = (!isDevMode() && !this.m.net && !this.m.doubles && getPlayer().level <= 11) || this.m.intro2v2;
    // EVENTOS: un TIEBREAK (domain/eventosConfig.ts)
    this.m.score = this.m.evMap ? new Score(true, false, EVENTOS.tiebreak) : new Score(shortMatch, this.m.intro2v2);
    this.m.score.freeFrom = this.m.tut.guidedPointCount(); // el 2-2 de saques empieza tras los puntos guiados
    // quién saca el 1.er punto guiado, ya para la entrada caminando: nivel 1 = el bot (tú entras desde la izquierda hasta la
    // parte izquierda de la cancha, donde recibes); nivel 2 = tú. startPoint lo vuelve a fijar en cada punto
    if (this.m.guide === 'first') this.m.score.fixedServer = 1;
    else if (this.m.guide === 'spin') this.m.score.fixedServer = 0;
    this.m.zone = new ZoneTracker();
    this.m.zoneCtl.zoneLevels = {
      player: { ...getProfile().zoneStats },
      bot: { ...(this.m.vsOpp?.zoneStats ?? emptyZoneStats()) },
    };
    // PASIVA del personaje elegido (AGILIDAD de Nxo, PRECISIÓN de Mai): velocidad y alcance, o menos desvío en golpes y saque
    const passive = getProfile().passive;
    this.m.passiveAgility = passive.id === 'agility' ? passive.value : 0;
    this.m.passivePrecision = passive.id === 'precision' ? passive.value : 0;
    this.m.passiveStrength = passive.id === 'strength' ? passive.value : 0;
    this.m.passiveSpin = passive.id === 'spin' ? passive.value : 0;
    // RESISTENCIA: el DEFENSIVO se recarga 0,5 s antes y los aturdimientos que recibes duran menos (x0,75: 2 s -> 1,5 s)
    this.m.passiveResistOn = passive.id === 'resistance';
    this.m.zoneCtl.zoneFx = { player: new ZoneFx(this.m), bot: new ZoneFx(this.m) };
    // ESTILO DE ZONA (Tienda, domain/zoneSkins.ts): el tuyo; el bot y el rival online, la Eléctrica de siempre
    // el rival online, con SU estilo de Zona (llega en opponent.zone; uno desconocido = Eléctrica)
    const rz = this.m.vsOpp?.zone;
    this.m.zoneCtl.zoneLook = { player: zoneSkinOf(getPlayer() as PlayerState), bot: rz && isZoneSkin(rz) ? ZONE_SKINS[rz] : ZONE_SKINS.electric };
    this.m.zoneCtl.zoneFx.bot!.setLook(this.m.zoneCtl.zoneLook.bot);
    this.m.zoneCtl.zoneFx.player!.setLook(this.m.zoneCtl.zoneLook.player);
    // en red: el host saca los juegos pares; el invitado ve al host como 'bot' (saca los impares desde su lado)
    if (this.m.net) this.m.score.serverOffset = this.m.net.servesFirst ? 0 : 1; // 2v2 online: el equipo del 1.º del orden de saque (MatchNet.serveOrder, al azar por sala) saca los juegos pares en todos los teléfonos
  }
  /** create: HUD, joystick, botones de habilidades, rendirse, AUTO, pruebas, entrenador, emotes y limpieza de red y poderes */
  createControls() {
    this.m.createHud();
    this.m.joy = new Joystick(this.m);
    const d = ABILITIES.dash;
    const s = ABILITIES.smash;
    this.m.dashBtn = new AbilityButton(this.m, 0, 0, 54, Math.max(1, DASH_COOLDOWN - (this.m.passiveResistOn ? RESIST_PASSIVE.dashFaster : 0)), d.color, d.colorDark, d.icon, 'DEFENSIVO', () => this.m.tut.markPower(this.m.userDef.dashPress())); // nivel 6, P1: cuenta si lo usaste
    // pulsado mientras recarga: sin texto (la recarga ya se ve en el botón). Antes salía RECARGANDO, también al
    // volver a tocarlo justo después de usarlo
    this.m.smashBtn = new AbilityButton(this.m, 0, 0, 64, SMASH_COOLDOWN, s.color, s.colorDark, s.icon, 'ESPECIAL', () =>
      this.m.tut.guidedPowerPress() ?? (this.m.tut.ultiGateOpen() && this.m.tut.markPower(this.m.smashBtn.inferno ? this.m.infernoCtl.armInferno() : this.m.smashImpact.activateSmash())),
    );
    // solo DEFENSIVO / ESPECIAL (sin el nombre del poder); en nivel máximo, sin textos
    // y en el tutorial desde que sale la barra del COMBO (nivel 9): sin los textos DEFENSIVO / ESPECIAL
    if (getProfile().level >= MAX_LEVEL || (this.m.tutorial && this.m.comboCtl.comboOn())) {
      this.m.dashBtn.hideTexts();
      this.m.smashBtn.hideTexts();
    }
    // el botón DEFENSIVO lleva SIEMPRE su arte (el corredor), sea cual sea el poder equipado (antes cambiaba al icono de la SOMBRA,
    // el DESTELLO…). El poder equipado sigue siendo el que se activa.
    // ahora con el botón de SU poder (btn-def-<id>); el DASH y el de la mascota, el de siempre
    const defId = getProfile().defensive;
    const defKey = defButtonKey(defId);
    this.m.dashBtn.setArt(defKey && this.m.textures.exists(defKey) ? defKey : BUTTON_ART.dash.key);
    this.m.smashEl = getProfile().smash;
    this.m.smashFlightEl = 'fire';
    this.m.netRivalSmashEl = 'fire';
    // botón SMASH con el arte y el aro del poder elegido (el fuego conserva el de siempre)
    this.m.smashBtn.setArt(elementTexture(this.m, BUTTON_ART.smash.key, this.m.smashEl) ?? BUTTON_ART.smash.key);
    this.m.smashBtn.setArmedColor(SMASH_LOOK[this.m.smashEl].ring);
    this.m.surrenderBtn = this.m.extraButtons.makeSurrenderIcon();
    this.m.autoPlay = false;
    this.m.autoBtn = this.m.extraButtons.makeAutoButton();
    this.m.skinBtn = this.m.extraButtons.makeSkinSwapButton(); // PRUEBAS: solo en el nivel 9 del tutorial (grupo 'tests' del árbitro)
    this.m.rivalComboBtn = this.m.remoteComboCtl.makeRivalComboButton(); // PRUEBA: el rival usa un COMBO
    // en el tutorial no hay rendirse (ni AUTO): se juega hasta el final; si se cierra la app, se juega de nuevo
    // estado base de RENDIRSE y AUTO por el árbitro
    this.m.ui.set('base', { surrender: !this.m.tutorial, auto: !this.m.guide && !this.m.tutorial });
    this.m.coach?.destroy();
    this.m.coach = new MatchCoach({
      scene: this.m,
      setPaused: (on) => {
        this.m.paused = on;
        this.m.time.paused = on;
        this.m.joy.release();
        this.m.joy.enabled = !on;
      },
      setAuto: (on) => {
        this.m.autoPlay = on;
        if (!on) stopMotion(this.m.motion);
      },
    });
    this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.m.coach.destroy());
    this.m.stunFog = new StunFog(this.m, () => this.m.player.ch); // niebla del aturdido (solo el jugador la ve; su personaje queda nítido)
    // botones de PRUEBA de la ULTI y del DUELO RED OCULTOS (queda solo AUTO); para volver a usarlos, quitar el setVisible(false)
    // los botones de PRUEBA van en el grupo 'tests' del árbitro: el de personaje y el de COMBO del rival solo en el nivel 9; estos tres, ocultos
    this.m.testBtn = this.m.extraButtons.makeTestButton(); // PRUEBA: ULTI + ESPECIAL → ¡A LAS ESTRELLAS! (solo contra el bot)
    this.m.skyMeBtn = this.m.extraButtons.makeSkyMeButton(); // PRUEBA: ¡A LAS ESTRELLAS! que te llega a TI (ULTI + ESPECIAL del rival) quitada de todas las partidas
    this.m.duelTestBtn = this.m.duelCtl.makeDuelTestButton(); // PRUEBA: entrar al DUELO RED (solo contra el bot)
    // solo los emotes desbloqueados (premios del Pase de Batalla); sin ninguno no hay botón
    const emoteSkin = getProfile().skin;
    this.m.emotes = new Emotes(this.m, () => this.m.headPos(this.m.player), equippedEmotes(getPlayer(), emoteSkin));
    this.m.emotes.setSkins(emoteSkin, this.m.vsOpp?.skin ?? this.m.rivalSkin());
    this.m.emotes.canSend = () => !this.m.cineLock && !this.m.remateCine && !this.m.botRemate && !this.m.netRemotePowers.netRemoteCine
      && !this.m.userDef.dashRun && !this.m.shot.dashHit && !this.m.shadowRun && !this.m.slowCtl.slowmoActive && !this.m.samuraiCtl.flashCineActive && !this.m.dogCtl.dogDef;
    // en red: tus emotes también los ve el rival; el aura del SMASH armado del rival; sin restos de una partida anterior
    this.m.shot.setNetHit({});
    this.m.netLastState = null;
    this.m.netInterp.clear(); // sin estados del rival de una partida anterior
    this.m.netPlaced = false;
    this.m.netPlacedAt = 0;
    this.m.netPtOff = false;
    this.m.netStopRepeat = false;
    this.m.netRival.setNetSnap(null);
    this.m.netPrevSmp = null;
    this.m.netRtt = 0;
    this.m.netPingAt = 0;
    this.m.netLastMsgAt = performance.now();
    this.m.netWeak = null;
    this.m.netBotLockUntil = 0;
    this.m.netRemotePowers.setNetRemoteCine(false);
    this.m.apocCtl.apoc?.destroy();
    this.m.apocCtl.apoc = null;
    this.m.apocCtl.apocVictim = null;
    this.m.samuraiCtl.netFlashSwing = undefined;
    this.m.samuraiCtl.flashCineActive = false;
    this.m.duel = null;
    this.m.duelCtl.setDuelUsed(false);
    this.m.duelCtl.setDuelDefend(null);
    this.m.duelCtl.releaseDuelActors();
    this.m.duelCtl.setDuelLungeRoll(null);
    this.m.netRemotePowers.setNetDeferred([]);
    this.m.slowCtl.slowCam = 0;
    this.m.slowCtl.slowCamX = 0;
    this.m.slowCtl.slowCamHold = false;
    this.m.slowCtl.slowmoActive = false;
    this.m.netCineSeen = false;
    this.m.netDiag.setFluSkip(false);
    // aura de llamas del rival: en estado ZONA (zoneRender), también contra el BOT
    this.m.botAura = new HyperAura(this.m, this.m.bot.ch, this.m.zoneCtl.zoneLook.bot.aura, this.m.zoneCtl.zoneLook.bot.auraPal);
    if (this.m.net) {
      this.m.emotes.onSend = (emote) => this.m.net?.sendAction('emote', { kind: emote.kind, skin: emote.skin });
    }
  }
  /** create: saque (controles y botones), globo, efectos de poderes, ULTI, ZONA bloqueada y relojes del punto */
  createServeAndFx() {
    // controles de saque: raqueta dorada = normal, pelota girando violeta = con efecto
    this.m.serveCtl = new ServeController();
    this.m.serveAI = new ServeAI();
    this.m.botServeFaults = 0;
    this.m.botDriver.setBotServeFaultPlanned(false);
    this.m.serveFlow.setServeLet(false);
    // tamaños como las habilidades: saque DIRECTO como el ESPECIAL (un poco más grande), saque de EFECTO como el DEFENSIVO
    this.m.serveNormalBtn = new ServeButton(this.m, 0, 0, 70, 'serveRacket', 0xffb020, 0xc46a00, () => this.m.serveFlow.onServeButton('normal'));
    this.m.serveSpinBtn = new ServeButton(this.m, 0, 0, 56, 'serveSpin', 0x8a6bff, 0x4a35b8, () => this.m.serveFlow.onServeButton('spin'));
    this.m.serveNormalBtn.setArt(BUTTON_ART.serve.key);
    this.m.serveSpinBtn.setArt(BUTTON_ART.spin.key);
    this.m.serveNormalBtn.show(false);
    this.m.serveSpinBtn.show(false);
    // el saque es el estado base de los botones (se enlaza al árbitro tras layout)
    this.m.ui.set('serve', { serveNormal: false, serveSpin: false });
    this.m.serveAim = this.m.add.graphics().setDepth(0.8).setVisible(false);
    // globo: indicador de caída sobre el suelo + estado del SMASH potenciado
    this.m.lob = new LobTracker();
    this.m.lobMarker = new LobMarker(this.m);
    this.m.smashImpact.setSuperArmed(false);
    this.m.pointStats = { me: 0, ally: 0, r1: 0, r2: 0 };
    this.m.lastActorBySide = {};
    this.m.botRemateGame = -1; // la escena se reutiliza: el remate del bot vuelve a estar disponible (desde el 2.º juego)
    this.m.smoke = new SmokeTrail(this.m);
    this.m.elementFx = new SmashElementFx(this.m);
    this.m.dropZeroFx = new DropZeroFx(this.m);
    this.m.cine = new SmashCinematic(this.m);
    // INFERNO DRIVE: la carga empieza en 0 en cada partido
    this.m.inferno = new InfernoDrive();
    if (this.m.guide === 'l8') {
      // nivel 8: empieza perdiendo (entras en ZONA). 0-2 (antes 0-3): en la DESCONCENTRACIÓN se puede fallar
      this.m.score.points = [0, 2];
      this.m.score.freeFrom = 4;
      this.m.zone.won = { player: 0, bot: 2 };
      this.m.zone.game = { player: 0, bot: 2 };
      // la escena se reutiliza (REINTENTAR): las explicaciones del nivel 8 vuelven a salir
      this.m.tutDirector.onCreateL8();
    }
    if (this.m.guide === 'l6') {
      // nivel 6: el partido empieza 2-2 y tu ULTI ya lleva 2 de 3 cargas (el ESPECIAL suma para la ULTI)
      // empieza 0-0 (antes 2-2: con las ULTIS los puntos no alcanzaban); la ULTI ya con 2 de 3: el punto del P1 la carga
      this.m.inferno.charge = 2;
      this.m.smashBtn.setMeter(2, INFERNO.pointsToCharge);
    }
    this.m.ghosts = new GhostTrail(this.m);
    this.m.fire = new InfernoFire(this.m);
    this.m.energyCine = new EnergyCineFx(this.m); // ULTI LEGENDARIA
    this.m.energyImpact = new EnergyImpactFx(this.m);
    this.m.tornado = new TornadoFx(this.m);
    this.m.tornadoImg = undefined; // la escena se reutiliza: la imagen del tornado de la partida anterior ya está destruida (no se ve); se crea de nuevo al usarla
    this.m.windSphere = new WindSphereFx(this.m);
    this.m.legendCtl.legend = null;
    this.m.legendCtl.legendFade = false;
    this.m.legendCtl.legendTodo = [];
    this.m.legendCtl.legendDropHitUntil = 0;
    this.m.legendCtl.legendStunShownAt = 0;
    this.m.shot.setInfernoEl('fire');
    this.m.infernoCtl.netRivalInferno = null;
    this.m.infernoCtl.infernoPending = false;
    this.m.shot.setInfernoFlight(false);
    this.m.ultiCtl.ultiOwner = null;
    this.m.ultiCtl.ultiVictim = null;
    this.m.ultiCtl.ultiLanded = false;
    // anillo de carga de la ULTI: solo si ya la tienes (nivel; domain/unlocks.ts)
    if (this.m.chargeCtl.unlocked('ulti')) this.m.smashBtn.setMeter(0, INFERNO.pointsToCharge);
    // ZONA bloqueada por nivel: tú nunca entras; en red, el rival según SU nivel (los dos teléfonos deciden igual)
    this.m.zone.locked.player = !this.m.chargeCtl.unlocked('zone');
    // contra BOTS: el rival tampoco entra en ZONA hasta que TÚ la desbloquees
    this.m.zone.locked.bot = this.m.vsOpp ? !isUnlocked('zone', this.m.vsOpp.level) : !this.m.chargeCtl.unlocked('zone');
    if (this.m.tutorial && getPlayer().level === 8) this.m.zone.locked.bot = true; // tutorial, nivel 8: el rival nunca entra en ZONA
    this.m.serveTag = new ServeTurnTag(this.m, this.m.botName);
    this.m.emotes.serveEmoteY = (x, y) => this.m.serveTag.emoteY(x, y);
    this.m.shot.setSuperFlight(false);
    this.m.serveClockText = this.m.add.text(0, 0, '', textStyle(40, '#ffd23f')).setOrigin(0.5).setScrollFactor(0).setDepth(5500).setVisible(false);
    this.m.serveCountdown = createServeCountdown(this.m);
    this.m.rallyCountdown = createServeCountdown(this.m, (n) => {
      const label = n === 0 ? 'DESCONCENTRACIÓN' : n <= RALLY_LIMIT.dangerAt ? 'ÚLTIMOS SEGUNDOS' : 'CIERRE DEL PUNTO';
      return `00:${String(n).padStart(2, '0')} · ${label}`;
    });
    this.m.rallyOutMarkPending = false;
    this.m.rallyDanger = undefined;
    this.m.pointsCtl.resetRallyClock();
    this.m.serveFlow.setServeClock(0);
    this.m.serveFlow.setServeNetLoss(false);
  }
  /** create: teclado, toques, gestos del COMBO, layout, árbitro de interfaz, música, medidor y limpieza al cerrar */
  bindInput() {
    const kb = this.m.input.keyboard;
    if (kb) {
      this.m.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,Q,E,J,K') as Record<string, Phaser.Input.Keyboard.Key>;
      // al sacar, E/K = saque normal y Q/J = saque con efecto; el resto del tiempo, SMASH y DASH
      kb.on('keydown-Q', () => (this.m.serveFlow.serveUiOn() ? this.m.serveSpinBtn.press() : this.m.dashBtn.tryActivate()));
      kb.on('keydown-J', () => (this.m.serveFlow.serveUiOn() ? this.m.serveSpinBtn.press() : this.m.dashBtn.tryActivate()));
      kb.on('keydown-E', () => (this.m.serveFlow.serveUiOn() ? this.m.serveNormalBtn.press() : this.m.smashBtn.tryActivate()));
      kb.on('keydown-K', () => (this.m.serveFlow.serveUiOn() ? this.m.serveNormalBtn.press() : this.m.smashBtn.tryActivate()));
      const onHitKey = (e?: KeyboardEvent) => {
        if (e?.repeat) return;
        this.m.hitTap(e?.timeStamp);
      };
      kb.on('keydown-SPACE', onHitKey);
      kb.on('keydown-L', onHitKey);
    }
    // Toque en la mitad derecha = tiro cargado. Prioridad baja: si el toque cae sobre
    // un botón (SMASH, DASH, rendirse...) gana el botón y aquí no se hace nada.
    const onTap = (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.m.comboPause) {
        this.m.comboGestureCtl.beginComboGesture(p);
        return;
      }
      if (over.length > 0) return;
      if (p.x < this.m.scale.width * 0.55) return; // la izquierda es del joystick
      // al sacar, la mitad derecha = saque normal (1er toque lanza la pelota, 2º golpea)
      if (this.m.serveFlow.serveUiOn()) {
        this.m.serveFlow.onServeButton('normal', true);
        return;
      }
      this.m.hitTap(p.event?.timeStamp, p);
    };
    this.m.input.on('pointerdown', onTap);
    this.m.input.on('pointermove', (p: Phaser.Input.Pointer) => this.m.moveComboGesture(p));
    this.m.input.on('pointerup', (p: Phaser.Input.Pointer) => this.m.comboGestureCtl.endComboGesture(p));

    this.m.layout();
    this.m.bindUi(); // desde aquí el árbitro decide marcador, controles, franja, barra del COMBO y pruebas
    const onResize = () => this.m.layout();
    this.m.scale.on('resize', onResize);
    // soundtrack del ambiente (fx/matchMusic.ts): si ya suena desde el VS sigue sin cortarse; si no (revancha), arranca.
    // Suena en bucle también bajo la pantalla de resultados y se libera al salir del partido.
    stopIntroMusic(this.m); // (por si se entra al partido sin pasar por la búsqueda)
    playMatchMusic(this.m, this.m.ambienteKey, this.m.net?.roomId); // online: la misma canción en todos los teléfonos
    // medidor de la partida (fx/matchProbe.ts): solo con localStorage.matchPerf = '1' (o ?perf); si no, no hace nada
    if (matchPerfEnabled()) {
      const probe = new MatchProbe(this.m);
      probe.install(MATCH_PROBE_METHODS);
      this.m.events.once('shutdown', () => probe.destroy());
    }
    this.m.events.once('shutdown', () => {
      this.m.comboCtl.clearComboPause();
      this.m.remoteComboCtl.clearRemoteComboPause();
      stopMatchMusic(this.m);
      this.m.scale.off('resize', onResize);
      this.m.input.off('pointerdown', onTap);
      this.m.input.removeAllListeners('pointermove');
      this.m.input.removeAllListeners('pointerup');
      this.m.input.keyboard?.removeAllListeners();
    });
  }
  /** create: marcador, colocación para el saque y presentación / entrada caminando (o la red) */
  startMatch() {
    this.m.updateHud();
    this.m.serveFlow.placeForServe();
    this.m.view.renderActors();
    // botones correctos desde el principio: si saca el jugador, solo los de saque (no DASH/SMASH)
    this.m.serveFlow.setServeUi(this.m.meServes);
    // presentación (≤ 2 s): mapa de lejos que se acerca, oscurecido, "INICIO" (fx/matchIntro.ts)
    if (this.m.net) this.m.netLink.netSetup();
    else {
      this.m.releaseCover();
      this.m.entranceWalk(); // entrada: los dos llegan caminando a su sitio mientras la cámara se acerca
      // 2v2 del nivel 11: marcador, joystick y botones siguen ocultos durante su aviso (show2v2Intro)
      // nivel 12, primer partido completo: aviso A 2 JUEGOS (showFullMatchIntro), también sin HUD
      const fullIntro = this.m.levelIntros.needsFullMatchIntro();
      playMatchIntro(this.m, footerColor(this.m.ambienteKey), (showHud) => {
        const firstPoint = () => {
          this.m.pointsCtl.startPoint();
          this.m.view.launchBird();
        };
        if (this.m.intro2v2) this.m.levelIntros.show2v2Intro(showHud, firstPoint);
        else if (fullIntro) this.m.levelIntros.showFullMatchIntro(showHud, firstPoint);
        else firstPoint();
      }, { holdHud: this.m.intro2v2 || fullIntro, frame: this.m.ambienteFrame });
    }
  }
  /** carga SOLO lo que usa este partido (personajes, ambiente, poderes, sonidos) */
  preloadAssets() {
    // SOLO los personajes de este partido: tú (espaldas y frente, el frente en el resultado), el rival de frente, el
    // rival online y, en el 2v2, tu compañero de espaldas (el 2.º rival es tu personaje de frente). Al volver al menú se liberan.
    const me = getProfile().skin;
    // AJUSTES > OCULTAR MASCOTA: en el partido no se carga ni se ve (en la VS sí)
    const petId = getSettings().hidePetInMatch ? undefined : getPlayer().equipped.mascota;
    queueMascotaCorriendo(this.m.load, petId);
    queueMascotaQuieto(this.m.load, petId);
    queueMascotaPatitas(this.m.load, petId);
    // (usuario) EMBESTIDA del PERRO: tu DEFENSIVO (aunque la mascota esté oculta en el partido) o la del rival online (1v1)
    // el de TU mascota (JAMES o FLACA); online 1v1, los de todas (el rival puede traer cualquiera)
    const myPetDef = petOfDefensive(getProfile().defensive);
    if (this.m.net && !this.m.net2) queueMascotaDefensivo(this.m.load);
    else if (myPetDef) queueMascotaDefensivo(this.m.load, myPetDef);
    queueMascotaReacciones(this.m.load, petId);
    // la mascota del RIVAL online 1v1 (llega en opponent.mascota), si no se ocultan
    const oppPet = this.m.vsOpp?.mascota ?? (this.m.net2 ? this.m.net?.opponent.mascota : undefined); // 2v2 online: la de tu compañero
    const rivalPet = getSettings().hidePetInMatch || !isMascotaId(oppPet) ? undefined : oppPet;
    queueMascotaCorriendo(this.m.load, rivalPet);
    queueMascotaQuieto(this.m.load, rivalPet);
    queueMascotaPatitas(this.m.load, rivalPet);
    queueMascotaReacciones(this.m.load, rivalPet);
    const ally = this.m.net2 ? this.m.net?.opponent.skin : this.m.duo?.ally ?? this.m.rivalSkin();
    queueNxoSpriteLoads(this.m.load, sheetsOf([[me, 'back'], [me, 'front'], [this.m.rivalSkin(), 'front'], [this.m.vsOpp?.skin, 'front'], ...(this.m.doubles ? [[ally, 'back'], [ally, 'front'], [this.m.rival2Skin(), 'front']] as [string | undefined, 'back' | 'front'][] : [])]));
    queueEmoteArt(this.m.load); // miniaturas de 160 px (antes las fuentes de ~1,1 MB cada una)
    // nivel 1: "¡GENIAL!" al tocar cada cuadro (original en _temp/respaldo_oficial/ui/genial.png)
    // SOLO el ambiente de este partido (antes los 5 desde el arranque) y sus figuras
    const amb = resolveAmbiente(this.m, this.m.ambienteHint, this.m.doubles)?.key ?? null;
    if (amb) this.m.ambienteHint = amb;
    queueAmbiente(this.m.load, amb);
    if (amb) queueWalkers(this.m.load, amb);
    if (!this.m.doubles && amb) queueSpectators(this.m.load, amb);
    this.m.load.audio('marcador', 'mp3/marcador.mp3'); // suena completo cada vez que sale el marcador
    // los soundtracks NO se cargan aquí: se pide solo el del ambiente elegido (create) y se libera al salir
    this.m.load.audio('cargando', 'mp3/cargando.mp3'); // sonido de carga (tiro cargado e INFERNO)
    this.m.load.audio('inferno-hit', 'mp3/inferno.mp3'); // sonido del golpe INFERNO (sustituye al de golpe normal)
    this.m.load.audio('golpe-fuerte', 'mp3/golpe-fuerte.mp3'); // sonido de TODO golpe de raqueta a la pelota
    this.m.load.audio('especial', 'mp3/especial.mp3'); // sonido genérico al impactar un ESPECIAL
    this.m.load.audio('combo', 'mp3/combo.mp3'); // energía que llega al personaje al completar el Combo
    queueButtonArt(this.m.load); // imágenes de DASH, SMASH y los dos saques (si faltan, se dibujan como antes)
    queueDefButtonArt(this.m.load, getProfile().defensive); // el botón del DEFENSIVO equipado
    queueMissionAlertArt(this.m.load); // placa de la alerta de LOGRO (fx/missionAlert.ts)
    defFx.queueLandingFx(this.m.load); // (aterrizaje-impact) hoja del aterrizaje del SUPERSALTO y la VOLTERETA
    defFx.queueSuperSmashDust(this.m.load); // polvo del salto del SUPER SMASH (antes se usaba como impacto)
    queueScoreboardArt(this.m.load); // imagen del marcador (ui/ScoreBoard.ts; si falta, se dibuja por código)
    if (!this.m.textures.exists('ui-trofeo')) this.m.load.image('ui-trofeo', 'assets/ui/trofeo.webp'); // TROFEO junto al nombre del ganador en el marcador final (fx/matchFinale.ts; si falta, la corona)
    queueLobMarker(this.m.load);
    queueSuperSmashFx(this.m.load); // hoja del impacto del SUPER SMASH (fx/LobMarker.ts)
    // solo los colores de TUS poderes equipados; los del rival se piden la primera vez que salen (fx/ImpactFx.ts lazySheet)
    const mine = [getProfile().smash, getProfile().inferno];
    queueStunImpactFx(this.m.load, mine); // hoja del impacto de ATURDIR (fx/ImpactFx.ts)
    queueAuraSmoke(this.m.load); // aura de humo de la pose de carga del ESPECIAL (fx/SmashCinematic.ts)
    queueComboImpactFx(this.m.load); // hoja del golpe del COMBO (fx/ImpactFx.ts)
    queueBounceFx(this.m.load); // hoja del REBOTE en el suelo (fx/ImpactFx.ts)
    queueRunDustFx(this.m.load); // polvo leve en el pie retrasado al correr
    queueDefensiveImpactFx(this.m.load); // hoja del impacto del DEFENSIVO (fx/ImpactFx.ts)
    queueSpecialImpactFx(this.m.load, [getProfile().smash, getProfile().inferno]); // hojas del golpe del ESPECIAL, una por color (fx/ImpactFx.ts)
    queueUltiImpactFx(this.m.load, [getProfile().inferno]); // hojas del golpe de la ULTI, una por color (fx/ImpactFx.ts)
    if (getProfile().inferno === 'apocalipsis') queueApocalipsisArt(this.m.load); // la del rival online se pide al llegar su aviso
    queueHitFx(this.m.load); // hoja del GOLPE normal (fx/shotFx.ts)
    if (!this.m.textures.exists('ui-victoria')) this.m.load.image('ui-victoria', 'assets/ui/victoria.webp'); // imagen de la pantalla de VICTORIA (scenes/MatchEndScene.ts; si falta, la corona dibujada)
    queueServeTagArt(this.m.load); // globo SERVICIO sobre quien saca (ui/ServeTurnTag.ts; si falta, se dibuja por código)
    queueInfernoArt(this.m.load); // bola de fuego animada de INFERNO DRIVE (si falta, se dibuja por código)
    queueAmbientBird(this.m.load); // paloma del ambiente (fx/AmbientBird.ts)
    queueGazeArt(this.m.load, getProfile().skin); // INFERNO: franja con los ojos del personaje durante la concentración
    // en red también la del rival: su INFERNO se ve aquí con SUS ojos
    queueGazeArt(this.m.load, this.m.rivalSkin()); // en red o contra el bot: la del personaje que se ve al frente
    if (this.m.net) queueGazeArt(this.m.load, this.m.net.opponent.skin); // el otro humano (rival del 1v1 / compañero del 2v2)
    if (this.m.duo) for (const s of [this.m.duo.ally, this.m.duo.rival2]) queueGazeArt(this.m.load, s); // 2v2: compañero y 2.º rival
    // efecto de CARGA (aro del suelo): el mío y, en red, el del rival
    // KIT del bot: variado en cada partida (ai/botKit.ts randomBotKit: croma, especial, ulti, defensivo y carga; sin épicos ni legendarios)
    // en el TUTORIAL (bajo el nivel 20) el bot lleva lo DEFAULT: DASH, ESPECIAL y ULTI default, carga y colores de siempre
    this.m.botKit = this.m.net || this.m.tutorial ? botKitFor(this.m.rivalSkin()) : randomBotKit(this.m.rivalSkin());
    this.m.rivalKits = [];
    if (this.m.doubles && !this.m.net) {
      // 2v2 contra bots: rival 1 (su personaje), rival 2 (el tuyo, de frente) y aliado (el del rival 1, de espaldas),
      // cada uno con poderes distintos entre ellos y de los tuyos. Carga y croma de los dos rivales: los del rival 1 (hay un solo efecto de carga rival)
      const pf = getProfile();
      const [k1, k2, ka] = randomDoublesKits([this.m.rivalSkin(), this.m.rival2Skin(), this.m.duo?.ally ?? this.m.rivalSkin()], { smash: pf.smash, inferno: pf.inferno, defensive: pf.defensive });
      this.m.rivalKits = [k1, { ...k2, charge: k1.charge, color: k1.color }];
      this.m.allyKit = ka;
      this.m.botKit = k1;
      if (this.m.tutorial) {
        // tutorial: los tres bots del 2v2 con lo DEFAULT
        this.m.rivalKits = [botKitFor(this.m.rivalSkin()), botKitFor(this.m.rival2Skin())];
        this.m.allyKit = botKitFor(this.m.duo?.ally ?? this.m.rivalSkin());
        this.m.botKit = this.m.rivalKits[0];
      }
    }
    this.m.botEmotes = { left: 0, won: [0, 0], nextGap: 4, run: 0, tut3: Math.random() < 2 / 3 }; // tutorial: el emote de los 3 puntos en 2 de cada 3 partidas
    queueChargeFxArt(this.m.load, [getProfile().charge, this.m.vsOpp ? chargeFxOf(this.m.vsOpp.charge, this.m.vsOpp.skin) : this.m.botKit.charge]);
  }
  /** datos del partido que llegan al abrir la escena (rival, red, modo, guía, eventos…) y su estado inicial */
  initScene(data: { botName?: string; rivalLevel?: number; net?: MatchNet; ambiente?: string; mode?: '2v2'; allyName?: string; rival2Name?: string; duo?: DoublesSkins; rivalSkin?: string; cover?: string; guide?: GuidedMatch; intro2v2?: boolean; eventos?: EventoMapId; botRank?: string }) {
    // nivel 11: partido 2v2 de la guía. Al terminar la entrada: TENDRÁS UN COMPAÑERO (MatchEndScene marca la guía)
    this.m.intro2v2 = !!data?.intro2v2 && data?.mode === '2v2' && !data?.net;
    if (this.m.intro2v2) this.m.registry.set('tut.l11Pending', true);
    this.m.initData = data ?? {};
    this.m.likeSink = null;
    this.m.likeQueue = [];
    this.m.botRank = !data?.net && !data?.mode ? data?.botRank ?? null : null; // nivel del bot sorteado en la búsqueda
    // EVENTOS: solo 1v1 contra el bot; sin tutorial ni guía (se juegan todas las mecánicas tal cual)
    this.m.evMap = !data?.net && !data?.mode ? eventoMap(data?.eventos)?.id ?? null : null;
    this.m.resetMatchEventos();
    this.m.guide = !isDevMode() && !data?.net && !data?.mode && !this.m.evMap ? data?.guide : undefined;
    // ganchos del tutorial: con guía, el director (llama a los métodos de la guía); sin guía, los valores neutros
    this.m.tut = this.m.guide ? this.m.tutDirector : NO_TUTORIAL;
    this.m.tutorial = !this.m.evMap && isTutorialMatch(getPlayer().level, isDevMode(), !!data?.net);
    // UX tutorial: el refuerzo visual de poderes solo se activa hasta el nivel 12.
    // ImpactFx lee esta marca para no cambiar las partidas normales, eventos ni partidas online.
    this.m.registry.set('tutorial-power-impact', this.m.tutorial && getPlayer().level <= 12);
    // BOT PRODUCCIÓN: partida normal contra bots (1v1 y 2v2) con el MODO DESARROLLO encendido
    this.m.botProd = isDevMode() && !data?.net && !this.m.tutorial && !this.m.guide && !this.m.intro2v2;
    this.m.botNetPoint = false;
    this.m.botDropZeroAt = 0;
    {
      const lv = getPlayer().level;
      this.m.lesson = this.m.tutorial && !data?.mode && !this.m.guide && (lv === 3 || lv === 4) ? lv : null;
      // las misiones del nivel solo en el partido que trae su ejercicio (si no, no se podrían cumplir y no se subiría): nivel 1 = el primer
      // partido guiado, nivel 2 = el del DEFENSIVO, niveles 3 y 4 = su ejercicio
      const withLesson = (lv === 1 && this.m.guide === 'first') || (lv === 2 && this.m.guide === 'spin') || (lv === 3 && this.m.guide === 'l3') || (lv === 4 && this.m.guide === 'l4') || (lv === 5 && this.m.guide === 'l5') || (lv === 6 && this.m.guide === 'l6') || (lv === 7 && this.m.guide === 'l7') || (lv === 8 && this.m.guide === 'l8') || (lv === 9 && this.m.guide === 'l9') || !!this.m.lesson;
      const required = TUTORIAL_REQUIRED_LEVELS.has(lv);
      this.m.tutMissions = this.m.tutorial && (!required || withLesson) ? (tutorialMissionsFor(lv) as MissionId[] | null) : null;
      this.m.tutMissionsRequired = this.m.tutorial && required && withLesson;
      this.m.tutPointsWon = 0;
      this.m.lessonStep = 0;
      this.m.lessonAsked = -1;
      this.m.lessonAim = null;
    }
    this.m.tutDirector.resetMatch(); // siempre, como antes (deja los niveles en su valor de partida)
    this.m.slowCtl.resetMatchSlowDash();
    this.m.defEvoCtl.resetMatch(); // usos y carga de la EVOLUCIÓN DEL DEFENSIVO
    this.m.tutDirector.resetMatchUi();
    this.m.serveControlsOn = false;
    this.m.finaleBall = null; // (la escena se reutiliza entre partidos)
    this.m.coverKey = data?.cover ?? null;
    // 2v2 contra bots (sin red): tú + aliado BOT contra dos rivales BOT
    const n2 = data?.net?.mode === '2v2';
    this.m.doubles = data?.mode === '2v2' || n2;
    setLane(this.m.doubles); // 2v2: cancha de DOBLES (pasillos incluidos)
    this.m.allyName = data?.allyName ?? 'Aliado';
    this.m.rival2Name = data?.rival2Name ?? 'Rival 2';
    // 2v2 contra bots: los personajes de la búsqueda (si no llegan, p. ej. desde otra pantalla, se sortean aquí)
    // 2v2 ONLINE: compañero = el otro humano; los 2 bots rivales salen de la sala (los mismos en los dos teléfonos)
    // (19-12-2026) desde MI puesto: compañero y rivales humanos con su personaje; los puestos sin humano, bots de la sala
    this.m.duo = n2 ? netDuoSkins(data!.net!, { name: getProfile().name, level: getProfile().level, skin: getProfile().skin }) : this.m.doubles ? data?.duo ?? doublesSkinsFor(getProfile().skin) : null;
    // 1v1 contra el bot con el modo desarrollo: el rival elegido al azar en la búsqueda
    const localSingles = !this.m.doubles && !data?.net;
    this.m.rivalPick = localSingles ? data?.rivalSkin ?? null : null;
    if (n2) {
      // 2v2 online: el compañero es el otro humano; los rivales, humanos (19-12-2026) o bots con nombres que salen de la sala (iguales en todos)
      const d = netDuoProfiles(data!.net!, { name: getProfile().name, level: getProfile().level, skin: getProfile().skin });
      this.m.allyName = data!.net!.opponent.name;
      data!.botName = d.rival1.name;
      this.m.rival2Name = d.rival2.name;
      // contra DOS humanos coordinados los bots no pueden ser de nivel bajo: se usa el
      // MAYOR de los dos niveles y como mínimo DIFÍCIL (nivel 11; BotProfile). Siguen fallando de vez en cuando (error de BotAI por dificultad)
      data!.rivalLevel = Math.max(11, getProfile().level, data!.net!.opponent.level);
    }
    this.m.resetMatchDoubles();
    this.m.botName = data?.botName ?? 'Bot';
    // ambiente elegido en la búsqueda (su música ya suena desde el VS); revancha = sin dato = se sortea
    const picked = takePickedAmbiente();
    this.m.ambienteHint = data?.ambiente ?? picked;
    // partido en red (multijugador 1v1): sin `net` todo funciona exactamente como contra el BOT
    this.m.net = data?.net ?? null;
    // nivel del rival (lo elige el matchmaking y se mantiene en la revancha); sin él, uno cercano al tuyo
    this.m.rivalLevel = (this.m.evMap ? EVENTOS.rivalLevel : null) ?? data?.rivalLevel ?? rivalLevelFor(getProfile().level);
  }
}
