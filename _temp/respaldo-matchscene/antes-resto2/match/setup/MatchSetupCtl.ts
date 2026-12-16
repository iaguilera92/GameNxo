/**
 * TEMA: ARMAR EL PARTIDO (antes, el cuerpo de MatchScene.create()). MatchScene.create() llama, en este orden y sin saltarse ninguno:
 *       resetForNewMatch → createWorld → createActors → createScoreAndZone → createControls → createServeAndFx → bindInput → startMatch.
 *       Cada uno es un tramo seguido del create de antes, tal cual (la escena se reutiliza: aquí se limpia lo del partido anterior).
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
    this.m.lobVignette = this.m.makeVignette();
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
    const rivalColor = this.m.vsOpp ? 'classic' : (this.m.botKit.color ?? 'classic'); // TEMPORAL: NXO usa sus colores originales en online 1v1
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
    if (this.m.net && !this.m.net2) this.m.score.serverOffset = this.m.net.servesFirst ? 0 : 1; // 2v2 online: el equipo humano saca los juegos pares en los dos teléfonos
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
    this.m.surrenderBtn = this.m.makeSurrenderIcon();
    this.m.autoPlay = false;
    this.m.autoBtn = this.m.makeAutoButton();
    this.m.skinBtn = this.m.makeSkinSwapButton(); // PRUEBAS: solo en el nivel 9 del tutorial (grupo 'tests' del árbitro)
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
    this.m.testBtn = this.m.makeTestButton(); // PRUEBA: ULTI + ESPECIAL → ¡A LAS ESTRELLAS! (solo contra el bot)
    this.m.skyMeBtn = this.m.makeSkyMeButton(); // PRUEBA: ¡A LAS ESTRELLAS! que te llega a TI (ULTI + ESPECIAL del rival) quitada de todas las partidas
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
    this.m.resetRallyClock();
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
      }, { holdHud: this.m.intro2v2 || fullIntro });
    }
  }
}
