import Phaser from 'phaser';
import { EVENTOS, eventoMap, type EventoMapId } from '../domain/eventosConfig';
import { EventosRun, type LavaStep } from '../logic/eventos/EventosRun';
import { LavaFx } from '../fx/LavaFx';
import { EventosHud } from '../ui/EventosHud';
import { ALLEY, COURT, DASH_COOLDOWN, DEFENSIVE_CONTACT_Z, DEFENSIVE_AIR_MAX_Z, GAMES_TO_WIN, HIT_MAX_Z, HIT_RANGE, KNOCKBACK_DIST, LUNGE_RECOVER, LUNGE_CONTACT_S, NET_HEIGHT, RALLY_LIMIT, NET_OVERHANG, NET_X, GRAVITY, PLAYER_SPEED, SERVE, SHOT_SPEED, SMASH_COOLDOWN, MAX_LEVEL, BOUNCE_DAMP } from '../config';
import { Ball, type BallState, type NetCrossing, aimShot, isInCourt, stepBall } from '../objects/Ball';
import { Character, PLAYER_LOOK, lookForSkin, playerLook, rivalLook } from '../objects/Character';
import { CATALOG, type DoublesSkins, doublesSkinsFor, netDoublesSkinsFor, tutorialRivalFor } from '../characters/catalog';
import { restoreTutorialSkin, tutorialSkinSwap } from '../domain/tutorialSkinSwap';
import type { BotAI } from '../logic/BotAI';
import { BotBrain } from '../ai/BotBrain';
import { botNamesFor } from '../net/doubles';
import { type GestureShape } from '../fx/comboGestureFx';
import { ComboPauseFx } from '../fx/comboPauseFx';
import { homeY as doublesHomeY } from '../ai/doublesPositioning';
import { profileForMatch, rivalLevelFor } from '../ai/BotProfile';
import { BOT_PRODUCTION, botRankDef } from '../ai/botProduction';
import { APEX_T, type ServeKind, ServeController } from '../logic/ServeController';
import { type BotServePlan, ServeAI } from '../logic/ServeAI';
import { ServeButton } from '../ui/ServeButton';
import { ChargeMeter } from '../ui/ChargeMeter';
import { BUTTON_ART, defButtonKey, queueButtonArt, queueDefButtonArt } from '../ui/buttonArt';
import { ChargeAura, ChargeSparks, queueHitFx } from '../fx/shotFx';
import { getProfile } from '../logic/Profile';
import { type ChargeFxId, chargeFxOf } from '../domain/chargeFx';
import { ChargeSpriteFx, chargeFxReady, isSpriteCharge, queueChargeFxArt } from '../fx/chargeFx';
import { styleLook } from '../ui/styleLook';
import { HyperAura } from '../objects/HyperAura';
import { Score } from '../logic/Score';
import { ABILITIES } from '../logic/Abilities';
import { Joystick } from '../ui/Joystick';
import { ScoreBoard, queueScoreboardArt } from '../ui/ScoreBoard';
import { ComboHud } from '../ui/ComboHud';
import { COMBO, comboMasteryMultiplier, newCombo, precisionTargets, type ComboKind, type ComboState, type PrecisionTarget } from '../logic/Combo';
import { showConfirm } from '../ui/ConfirmDialog';
import { AbilityButton } from '../ui/AbilityButton';
import { Emotes, queueEmoteArt } from '../ui/Emotes';
import { equippedEmotes } from '../domain/emotes';
import { getPlayer } from '../domain/playerStore';
import { ensurePetAnims, isMascotaId, petArt, queueMascotaCorriendo, queueMascotaPatitas, queueMascotaQuieto, queueMascotaReacciones } from '../mascotas/mascotaArt';
import { queueMascotaDefensivo } from '../mascotas/mascotaArt';
import { petOfDefensive } from '../domain/defensivePowers';
import { SUPER_JUMP_PREP, SUPER_JUMP_PREP_S, applySuperJump } from '../fx/meteorFx';
import type { PlayerState } from '../domain/player';
import { PASSIVES, masteryLevel, passiveOf, type PassiveId } from '../domain/characterPassives';
import { C, FONT, textStyle } from '../ui/theme';
import { COURT_SHIFT, VIEW, project } from '../view/projection';
import { drawCourtView, queueAmbiente, rememberSinglesAmbiente, resolveAmbiente, footerColor, footerDark, SHARED_FOOTER, ambienteCoversControls } from '../view/CourtView';
import { stopIntroMusic } from '../fx/introMusic';
import { playMatchMusic, stopMatchMusic, takePickedAmbiente } from '../fx/matchMusic';
import { LOB_SMASH, LobTracker, REMATE } from '../logic/LobSmash';
import { LobMarker, queueLobMarker, queueSuperSmashFx } from '../fx/LobMarker';
import { SmokeTrail } from '../fx/SmokeTrail';
import { DropZeroFx, SmashElementFx } from '../fx/smashElementFx';
import { SMASH_CINE, SmashCinematic, type CineFocus, queueAuraSmoke, smashCineEnabled, spritesIn } from '../fx/SmashCinematic';
import { SMASH_LOOK, smashCine } from '../fx/smashFx';
import { type SmashPower, smashArmedGlow } from '../domain/smashPowers';
import { elementTexture } from '../ui/AbilityButton';
import { INFERNO, InfernoDrive } from '../logic/InfernoDrive';
import { GhostTrail, InfernoFire, queueInfernoArt, type InfernoElement } from '../fx/InfernoFx';
import { isLegendaryInferno } from '../domain/infernoPowers';
import { type RallyShot } from '../logic/EnergyRally';
import { EnergyCineFx, type EnergyFocus } from '../fx/energyBallCine';
import { queueApocalipsisArt } from '../fx/apocalipsisCine';
import { MATCH_PROBE_METHODS, MatchProbe, matchPerfEnabled } from '../fx/matchProbe';
import { EnergyImpactFx } from '../fx/energyBallFx';
import { POWER_IMPACT, type PowerKind, knockbackX, stunMsFor } from '../logic/PowerImpact';
import { queueNxoSpriteLoads, registerNxoAnims, sheetsOf } from '../objects/NxoActor';
import { type BotKit, botKitFor, randomBotKit, randomDoublesKits } from '../ai/botKit';
import { ZONE_SKINS, isZoneSkin, zoneSkinOf } from '../domain/zoneSkins';
import { NetView } from '../fx/NetView';
import { applyCharColor, devCharColor } from '../fx/CharColorFx';
import { isUnlocked } from '../domain/unlocks';
import { queueAmbientBird, spawnAmbientBird } from '../fx/AmbientBird';
import { powerImpactFx, queueBounceFx, queueComboImpactFx, queueDefensiveImpactFx, queueRunDustFx, queueSpecialImpactFx, queueStunImpactFx, queueUltiImpactFx, runDustFx, skidMarksFx } from '../fx/ImpactFx';

import { releasePortraits } from '../characters/portrait';
import { lightningBodyFx, lightningDashFlash, lightningFloorTrail } from '../fx/elementImpactFx';
import { TornadoFx, TornadoSprite, WindSphereFx } from '../fx/hurricaneFx';
import { INTRO, playMatchIntro } from '../fx/matchIntro';
import { ServeTurnTag, queueServeTagArt } from '../ui/ServeTurnTag';
import { setupUiCamera } from '../view/uiCamera';
import { queueWalkers, startWalkers, startSnowFall } from '../fx/parkWalkers';
import { AmbientClock } from '../fx/ambientClock';
import { startAmbientLights } from '../fx/ambientLights';
import { queueSpectators, startSpectators } from '../fx/spectators';
import { createMissionTracker, type MissionId, type MissionShot } from '../domain/matchMissions';
import { isDevMode } from '../domain/devMode';
import { isTutorialMatch } from '../domain/tutorialMatch';
import { MatchCoach } from '../tutorial/MatchCoach';
import { TUTORIAL_REQUIRED_LEVELS, tutorialMissionsFor } from '../domain/tutorialMissions';
import { type GuidedMatch } from '../domain/tutorial';
import { queueMissionAlertArt } from '../fx/missionAlert';
import { queueGazeArt } from '../fx/infernoGaze';
import { ZONE, ZoneTracker, type Side as ZoneSide } from '../logic/Zone';
import { ZoneFx } from '../fx/ZoneFx';
import type { MatchNet } from '../net/MatchNet';
import type { ActionMsg, HitMsg, StateMsg } from '../net/protocol';
import { RemoteInterp } from '../net/interp';
import { MatchDiag } from '../net/matchDiag';
import { uiSound } from '../fx/uiSound';
import { createServeCountdown, showSideNotice, type ServeCountdown } from '../fx/sideNotice';
import { TimingTracker } from '../logic/PerfectTiming';
import { TimingRing } from '../fx/timingFx';
import { getSettings } from '../logic/Settings';
import { MOTION, type MotionEvent, createMotion, stepMotion, stopMotion } from '../logic/PlayerMotion';
import { DASH, type DashRun, arrivalTime, createRun, guaranteeStep, planSprint, sampleTrajectory, shouldCancelRun, stepRun } from '../logic/DashSprint';
import { DashFx } from '../fx/dashFx';
import { STAR_GLOW_MS, starPowerGlow, stopAllStarPowerGlows } from '../fx/starPowerFx';
import { HitDebug, type HitActor } from '../fx/hitDebug';
import { IceTrail, iceSprayFx } from '../fx/iceTrailFx';
import { BLINK, DASH_WARP, JUMP, LIGHTNING, SLOWMO, SHADOW, SKATE, skateEase, skateLean } from '../logic/DefensiveMoves';
import * as defFx from '../fx/defensiveFx';
import { type FireWings, WINGS, attachFireWings, wingsLand, wingsTakeoff } from '../fx/fireWings';
import { placeActor } from '../fx/actorPose';
import { StunFog } from '../fx/stunFog';
import { dashSfx, sfx } from '../fx/sfx';
import { type WallGeom, wallForAmbiente, wallFromArt, wallHit } from '../logic/BackWall';
import { type ZoneStatLevels, emptyZoneStats, zoneStatPercent } from '../domain/zoneProgress';
import { WallFx } from '../fx/wallFx';
import { ensureShapeTex } from '../fx/shapeTex';
import { addRiskBadge } from '../ui/riskBadge';
import { NET_DUEL } from '../logic/NetDuel';
import { SNAP_VIS_MAX_MS, BOT_REMATE_HEIGHT_GAIN, RIVAL_REMATE_AIR_SPEED, DEF_FAIL_CD_MS, DEF_FAIL_TEXT, RESIST_STUN_MS, DEF_HOLD_MAX_MS, DEF_HOLD_MAX_Z, SERVICE_LINE_K, DEF_HOLD_DEPTH, PET_SURPRISE_HOLD_FRAME, PET_SURPRISE_LEAD_MS, BOT_WIDE_RUN, HURRICANE_RUN_TINT, SERVE_CUE_S, LAT_C, P_X, DASH_BACK_REACH, B_X, RIVAL_WALL_GAP, DOUBLES_NET_GAP, MAT_ALLY_NET_SCALE, rand, clamp, RIVAL_CHARGE_VOL, NET_ZONE_X, BOT_COMBO_RECOVER_MS, ENTRANCE_FROM, SHOT_HOLD_MS, PET_SIDE_Y, ONE_BOUNCE_PAST, ONE_BOUNCE_MAX_VZ, AGILITY_COMBO_HOLD_MS, COMBO_DOUBLE_TAP_MS, PET_VICTORY_SIDE_Y, RALLY_ZERO_END_S, DEF_CONTACT_MS, PET_MATCH_K, PET_MATCH_H, PET_FRAME_VIS_H, PET_RUN_K, PET_RUN_FEET, RESIST_RELEASE_MS, RESIST_LAP_K, RESIST_RETURN_TRAIL, TUTORIAL_DUEL_LEVEL, RESIST_PASSIVE, G5_RING_FROM, BOT_REMATE_LEVEL, PLAYER_REMATE_LEVEL, FLIGHT_MAX_S, MAX_LOB, DIRECT, ULTI_HUD_DIM, READY_DIST, SERVE_BODY } from './match/constants';
import type { Who, LegendRun, DuelState, Actor, PetFollow } from './match/types';
import { NetDiag } from './match/net/NetDiag';
import { NO_TUTORIAL, type TutorialHooks } from './match/tutorial/TutorialHooks';
import { TutorialDirector } from './match/tutorial/TutorialDirector';
import { UiArbiter } from './match/ui/UiArbiter';
import { bindMatchUi } from './match/ui/bindMatchUi';
import { ZoneCtl } from './match/powers/ZoneCtl';
import { RacketLostCtl } from './match/powers/RacketLostCtl';
import { SlowDashCtl } from './match/powers/SlowDashCtl';
import { MeteorCtl } from './match/powers/MeteorCtl';
import { DefDim } from './match/powers/DefDim';
import { SamuraiCtl } from './match/powers/SamuraiCtl';
import { DefensiveEvoCtl } from './match/powers/DefensiveEvoCtl';
import { RIVAL_SIZE_K } from './match/constants';
import { RivalAgilityCtl } from './match/combo/RivalAgilityCtl';
import { ServeFlowCtl } from './match/rally/ServeFlowCtl';
import { PointsCtl } from './match/rally/PointsCtl';
import { HitsCtl } from './match/rally/HitsCtl';
import { HitFxCtl } from './match/rally/HitFxCtl';
import { ChargeCtl } from './match/rally/ChargeCtl';
import { RemateCtl } from './match/rally/RemateCtl';
import { NetLinkCtl } from './match/net/NetLinkCtl';
import { NetRivalCtl } from './match/net/NetRivalCtl';
import { NetRemotePowersCtl } from './match/net/NetRemotePowersCtl';
import { Net2Ctl } from './match/net/Net2Ctl';
import { BotDriver } from './match/bot/BotDriver';
import { BotRemateCtl } from './match/bot/BotRemateCtl';
import { DoublesCtl } from './match/doubles/DoublesCtl';
import { DuelCtl } from './match/duel/DuelCtl';
import { MatchState } from './match/MatchState';
import { ShotFlags } from './match/ShotFlags';
import { ComboCtl } from './match/combo/ComboCtl';
import { ComboGesture } from './match/combo/ComboGesture';
import { ComboSplit } from './match/combo/ComboSplit';
import { RemoteComboCtl } from './match/combo/RemoteComboCtl';
import { HurricaneCtl } from './match/powers/HurricaneCtl';
import { DogDefenseCtl } from './match/powers/DogDefenseCtl';
import { SkyCtl } from './match/powers/SkyCtl';
import { PowerLift } from './match/powers/PowerLift';
import { ApocalipsisCtl } from './match/powers/ApocalipsisCtl';
import { LegendCtl } from './match/powers/LegendCtl';
import { InfernoCtl } from './match/powers/InfernoCtl';
import { UltiCtl } from './match/powers/UltiCtl';
import { MATCH_STAGES, newFrame, resetFrame, type Frame } from './match/frame';
import { HALF_W, Y_MIN, Y_MAX, setLane } from './match/lane';
import { LevelIntros } from './match/tutorial/LevelIntros';
import { tutFlags } from './match/tutorial/tutFlags';
import { devFlagOn } from './match/constants';


export class MatchScene extends Phaser.Scene {
  guide?: GuidedMatch;

  /**
   * (26-11-2026, usuario) el MISMO reloj del nivel 1 (pausa del saque) en todo el tutorial: disco oscuro, aro claro, arco amarillo que se
   * llena en `ms` y manecillas; bajo el texto de la instrucción
   */
  guideClock(ms: number, cyAt?: number): Phaser.GameObjects.Container {
    const cx = this.scale.width / 2;
    const cy = cyAt ?? this.scale.height * 0.46 + 120; // cyAt: otra altura (p. ej. pegado bajo el texto)
    const r = 34;
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(6075);
    const g = this.add.graphics();
    c.add(g);
    const st = { k: 0 };
    const draw = () => {
      g.clear();
      g.fillStyle(0x0a1638, 0.85).fillCircle(cx, cy, r + 6);
      g.lineStyle(4, 0xffffff, 0.35).strokeCircle(cx, cy, r);
      g.lineStyle(8, 0xffd23f, 1).beginPath().arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * st.k, false).strokePath();
      const a = -Math.PI / 2 + Math.PI * 2 * st.k;
      g.lineStyle(4, 0xffffff, 1).lineBetween(cx, cy, cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      g.lineStyle(4, 0xffffff, 1).lineBetween(cx, cy, cx, cy - (r - 18));
      g.fillStyle(0xffffff, 1).fillCircle(cx, cy, 4);
    };
    draw();
    // (26-11-2026, usuario) al terminar, el reloj se va solo (desvanece): en todas las pausas
    this.tweens.add({ targets: st, k: 1, duration: ms, onUpdate: draw, onComplete: () => { if (c.active) this.tweens.add({ targets: c, alpha: 0, duration: 150, onComplete: () => c.destroy() }); } });
    return c;
  }
  /** (26-11-2026) nivel 1: el sprite del rival en pausa al empezar */
  botPoseHeld = false;
  guideText?: Phaser.GameObjects.Text;
  guideZone?: Phaser.GameObjects.Graphics;
  /** (25-11-2026, usuario) nivel 1: todo se oscurece menos tu personaje, el cuadro al que vas, la pelota y el joystick */
  guideDim?: Phaser.GameObjects.Graphics;
  guideZonePts: { x: number; y: number }[] = [];
  guideHand?: Phaser.GameObjects.Container;
  /** (25-11-2026, usuario) nivel 1, primer saque: dónde tocar la pantalla */
  guideTapBox?: Phaser.GameObjects.Graphics;
  guideNotice = '';
  serveControlsOn = false;
  botName = 'Bot';
  /** nivel del rival → su perfil de dificultad (src/ai/BotProfile.ts) */
  rivalLevel = 1;
  player!: Actor;
  /** (09-12-2026) mascotas en la cancha (la tuya y, online 1v1, la del rival): PetFollow */
  private pets: PetFollow[] = [];
  bot!: Actor;
  ball!: Ball;
  /** cerebro del rival (src/ai/BotBrain.ts): movimiento + plan de golpe */
  brain!: BotBrain;
  /** reacción y predicción del rival (lo reutiliza el cerebro) */
  ai!: BotAI;
  score!: Score;
  joy!: Joystick;
  dashBtn!: AbilityButton;
  smashBtn!: AbilityButton;
  surrenderBtn!: Phaser.GameObjects.Container;
  duelHideButtons(...a: Parameters<DuelCtl['duelHideButtons']>): ReturnType<DuelCtl['duelHideButtons']> {
    return this.duelCtl.duelHideButtons(...a);
  }
  /** emotes del jugador (ui/Emotes.ts): 3 caritas, una cada 10 s */
  emotes!: Emotes;
  private sideScoreMarker?: Phaser.GameObjects.Container;
  private sideScoreMarkerTimer?: Phaser.Time.TimerEvent;
  dialog: Phaser.GameObjects.GameObject[] = [];
  paused = false;
  /** (24-11-2026, usuario) partido del TUTORIAL (contra el bot, modo desarrollo apagado, cuenta bajo el nivel 20): sin rendirse ni AUTO, un nivel por partido */
  tutorial = false;
  /** (24-11-2026) entrenador del tutorial: pausas con explicación, demostraciones y el turno de 10 s (tutorial/MatchCoach.ts) */
  coach!: MatchCoach;
  /** (24-11-2026) misiones del tutorial de este nivel (domain/tutorialMissions.ts); null = las normales */
  tutMissions: MissionId[] | null = null;
  /** (24-11-2026) sin todas las misiones no se sube (niveles con ejercicio guiado, domain/tutorialMissions.ts) */
  tutMissionsRequired = false;
  /** puntos ganados en el partido (misión "Gana 3 puntos") */
  tutPointsWon = 0;
  /** (24-11-2026) EJERCICIO del nivel 3 (direcciones) o 4 (ESPECIAL) en el primer punto; null = sin ejercicio */
  private lesson: 3 | 4 | null = null;
  private lessonStep = 0;
  /** paso del ejercicio cuya pausa ya salió (no se repite al volver a lanzar la pelota) */
  private lessonAsked = -1;
  /** dirección de golpe que usa el AUTO mientras el juego muestra el ejercicio (null = la suya) */
  private lessonAim: Phaser.Math.Vector2 | null = null;
  baseScrollX = 0;
  /** última dirección del joystick (para elegir el tipo de golpe) */
  lastDir = new Phaser.Math.Vector2();
  lastDirAt = -1e9;
  /** dirección vertical del joystick (-1 arriba, 1 abajo, 0 nada / lado) y desde cuándo se mantiene */
  vertDir = 0;
  vertSince = 0;
  keys?: Record<string, Phaser.Input.Keyboard.Key>;
  /** (paso 10) lo que define el punto: se lee libre; se escribe solo con los setters de match/MatchState.ts (setPhase, countBounce…) */
  readonly state = new MatchState();
  /** (paso 10) banderas del golpe en vuelo: match/ShotFlags.ts */
  readonly shot = new ShotFlags();
  get phase() {
    return this.state.phase;
  }
  get server() {
    return this.state.server;
  }
  /** ZONA (logic/Zone.ts): remontada; aura + rayo en los ojos y mejoras durante 2 puntos */
  zone = new ZoneTracker();
  get zoneLevels() {
    return this.zoneCtl.zoneLevels;
  }
  set zoneLevels(v: ZoneCtl['zoneLevels']) {
    this.zoneCtl.zoneLevels = v;
  }
  /** PASIVA del personaje del usuario (domain/characterPassives.ts, docs/MAESTRIAS.md): 0 … 0,10 según su maestría. Solo la del usuario: el bot no tiene y el rival online aplica la suya en su teléfono */
  passiveAgility = 0;
  passivePrecision = 0;
  /** FUERZA (pasiva de Jun): velocidad extra de tus golpes (no globos ni dejadas) */
  passiveStrength = 0;
  /** (25-11-2026, usuario) EFECTO de Mat: más curva en tu saque con efecto */
  passiveSpin = 0;
  /** (26-11-2026, usuario) pasiva RESISTENCIA (Jun, Flo) */
  private passiveResistOn = false;
  get zoneFx() {
    return this.zoneCtl.zoneFx;
  }
  set zoneFx(v: ZoneCtl['zoneFx']) {
    this.zoneCtl.zoneFx = v;
  }
  get zoneLook() {
    return this.zoneCtl.zoneLook;
  }
  set zoneLook(v: ZoneCtl['zoneLook']) {
    this.zoneCtl.zoneLook = v;
  }
  _lastHitter: Who | null = null;
  /** golpes dados en el punto en curso (lo lleva el setter de lastHitter) */
  shotsThisPoint = 0;
  /** sonido de "cargando" del ESPECIAL armado (se apaga al golpear) */
  smashSnd: Phaser.Sound.BaseSound | null = null;

  /**
   * Sin habilidades (DEFENSIVO, ESPECIAL, ULTI) durante el saque y su resto: desde que se prepara el saque hasta que el que
   * lo recibe lo devuelve (2º golpe del punto). Vale sacando y recibiendo.
   */
  get serveLock() {
    return this.phase === 'serve' || this.phase === 'toss' || this.serving || (this.phase === 'rally' && this.shotsThisPoint < 2);
  }

  /** Mientras se ejecuta el saque, ninguna recarga de habilidad avanza. */
  get serveCooldownFrozen() {
    return this.phase === 'serve' || this.phase === 'toss' || this.serving;
  }
  /** último en golpear. En partido en red, al pasar a 'player' (golpe / saque propio) se envía la pelota al rival. */
  get lastHitter(): Who | null {
    return this._lastHitter;
  }
  set lastHitter(v: Who | null) {
    this.recordHit(v);
  }
  /** (07-12-2026) el BOT usó su DEFENSIVO y aún no golpeó esa pelota */
  botDefTry = false;
  recordHit(...a: Parameters<HitsCtl['recordHit']>): ReturnType<HitsCtl['recordHit']> {
    return this.hitsCtl.recordHit(...a);
  }

  // ---------------------------------------------------------------- 2v2 (offline: tú + aliado BOT contra 2 rivales BOT)
  /**
   * (21-11-2026) MODO 2v2 (primera versión, solo contra BOTS): tú + 1 aliado BOT contra 2 rivales BOT. `this.player` sigue siendo tú y `this.bot` es el
   * RIVAL ACTIVO (el que está recibiendo la pelota: lo elige `pickRival` cada vez que tu equipo golpea, según dónde cae); el otro rival y el aliado se
   * mueven con un seguimiento sencillo (`doublesTick`). El aliado devuelve las pelotas que tú no alcanzas (`allyHit`). `lastHitter` sigue siendo del EQUIPO
   * ('player' = el tuyo, 'bot' = el rival), así que puntos, saque y marcador no cambian. Sin ranked ni red por ahora.
   */
  doubles = false;
  ally: Actor | null = null;
  /** (25-11-2026) diagnóstico de precisión de los golpes (fx/hitDebug.ts): solo con localStorage dev.hitDebug = '1' */
  hitDbg: HitDebug | null = null;
  rivalActors: Actor[] = [];
  rivalBrains: BotBrain[] = [];
  allyName = 'Aliado';
  rival2Name = 'Rival 2';
  /** (25-11-2026, usuario) 2v2 contra bots: personajes del compañero y de los dos rivales (los elige la búsqueda: doublesSkinsFor) */
  duo: DoublesSkins | null = null;
  /** (25-11-2026) rival del 1v1 elegido por la búsqueda (modo desarrollo: al azar); null = rivalFor */
  rivalPick: string | null = null;
  /**
   * (21-11-2026) 2v2 ONLINE: 2 humanos del MISMO equipo (host = quien simula a los 2 bots y juzga todos los puntos; invitado) contra 2 bots.
   * `ally` = el otro humano (actor REMOTO mientras `allyRemote`; si se va, lo juega el bot de siempre y al volver recupera el control).
   * En el invitado los 2 rivales también son remotos (`net2Bots`). Nada se espeja: los dos ven su campo abajo.
   */
  get net2() {
    return !!this.net && this.net.mode === '2v2';
  }
  get net2host() {
    return this.net2 && this.net!.role === 'host';
  }
  /** este teléfono simula a los bots rivales (contra bot, o host del 2v2 online) */
  get simBots() {
    return !this.net || this.net2host;
  }
  /** el RIVAL HUMANO del 1v1 online (null en el 2v2: allí el compañero es del mismo equipo) */
  get vsOpp() {
    return this.net && this.net.mode !== '2v2' ? this.net.opponent : null;
  }
  /** este teléfono saca con su personaje cuando le toca al equipo humano (en el 2v2 online, el humano que salga al azar en ese juego: net2IServe) */
  get meServes() {
    return this.server === 'player' && (!this.net2 || this.net2IServe) && !this.allyServes;
  }
  /**
   * (19-11-2026, usuario) 2v2 CONTRA BOTS: el saque del equipo humano se ALTERNA por juego entre tú y el aliado bot (como los dos rivales:
   * un juego de saque cada uno). Saca solo, con el plan del rival (ServeAI). En el 2v2 online lo decide el azar entre los dos humanos (net2IServe).
   */
  get allyServes() {
    if (this.score?.alternateServeEachPoint) return this.doubles && !this.net && !!this.ally && this.server === 'player' && Math.floor((this.score.points[0] + this.score.points[1]) / 2) % 2 === 1; // nivel 11: tú, luego tu compañero
    return this.doubles && !this.net && !!this.ally && this.server === 'player' && Math.floor(this.score.gameIndex / 2) % 2 === 1;
  }
  /** cuándo lanza el aliado su saque (time.now, ms) */
  allyTossAt = 0;
  net2ServerIsHost(...a: Parameters<Net2Ctl['net2ServerIsHost']>): ReturnType<Net2Ctl['net2ServerIsHost']> {
    return this.net2Ctl.net2ServerIsHost(...a);
  }
  /** 2v2 online: ¿el humano que saca en este juego soy yo? */
  get net2IServe(): boolean {
    return this.net2host === this.net2ServerIsHost();
  }
  allyRemote = false;
  /** estados remotos por actor: 0 = el otro humano, 1 y 2 = los bots del host (solo el invitado los recibe) */
  net2Rem: { interp: RemoteInterp; last: StateMsg | null }[] = [];
  /** envío de los estados de los bots (host) */
  net2BotSend: { at: number; x: number; y: number; moving: boolean }[] = [];
  /** host: hora (performance.now) de su último golpe enviado; si el compañero golpea a la vez, gana el del host */
  net2HostHitAt = 0;
  /** cerebro del ALIADO (elige sus golpes con el mismo BotBrain, con las coordenadas espejadas) */
  allyBrain: BotBrain | null = null;
  /** el equipo rival ya usó un ESPECIAL / ULTI en este punto: el compañero no lanza otro (coordinación) */
  rivalSpecialUsed = false;
  /**
   * (23-11-2026, usuario) 2v2 CONTRA BOTS: cada bot con SU kit (ESPECIAL, ULTI y DEFENSIVO distintos, al azar, sin legendarios: ai/botKit.ts
   * randomDoublesKits). `rivalKits[i]` es el del rival i (`botKit` pasa a ser el del rival activo: useRivalKit); `allyKit`, el del aliado.
   * En red, vacío / el de siempre (allí los bots del host llevan el kit de su personaje).
   */
  private rivalKits: BotKit[] = [];
  allyKit: BotKit = botKitFor('nxo');
  /** 2v2 contra bots (sin red): los tres bots usan sus habilidades en cuanto pueden */
  get doublesOffline() {
    return this.doubles && !this.net;
  }
  /** el equipo rival ya lanzó un ESPECIAL / ULTI en este punto y su compañero no puede lanzar otro. Solo en el 2v2 online: contra bots no hay límite */
  get rivalSpecialLimit() {
    return this.doubles && !!this.net && this.rivalSpecialUsed;
  }
  /** DEFENSIVO del ALIADO bot en curso (sprint del DASH) y si lo usó para la pelota que viene (más alcance, como el rival: BOT_DASH_REACH) */
  allyDash: { t: number; ghosts: number } | null = null;
  allyDashBall = false;
  /** contra bots, el kit del rival activo pasa a ser el del rival i */
  useRivalKit(i: number) {
    if (this.rivalKits[i]) this.botKit = this.rivalKits[i];
  }
  /** MISIONES POR PARTIDA (1v1; docs/MISIONES.md): estado de la partida y etiqueta del golpe del jugador en curso */
  missions = createMissionTracker();
  missionShot: MissionShot = null;

  /** todos los personajes en cancha (1v1: tú y el rival; 2v2: los cuatro) */
  everyone(): Actor[] {
    return this.doubles && this.ally ? [this.player, this.ally, ...this.rivalActors] : [this.player, this.bot];
  }

  /** el rival que NO está activo (null en 1v1) */
  otherRival(): Actor | null {
    return this.doubles ? (this.rivalActors.find((a) => a !== this.bot) ?? null) : null;
  }

  /** Dónde va a botar la pelota (y lateral) en el campo rival; null si no hay bote previsto. */
  predictLanding(): { x: number; y: number } | null {
    const s = { ...this.ball.s };
    for (let i = 0; i < 240; i++) {
      const ev = stepBall(s, 1 / 60);
      if (ev === 'net') return null;
      if (ev === 'bounce' && s.x > NET_X) return { x: s.x, y: s.y };
    }
    return null;
  }

  /** Elige cuál de los 2 rivales recibe: el más cercano (en lateral) a donde cae la pelota. Cambia `bot`, `brain` y `ai` al elegido. */
  pickRival() {
    if (this.rivalActors.length < 2) return;
    // 2v2: el SAQUE solo lo devuelve el rival del cuadro cruzado (el otro no va a la pelota)
    if (this.serveReceiver && this.rivalActors.includes(this.serveReceiver)) {
      const i = this.rivalActors.indexOf(this.serveReceiver);
      this.bot = this.rivalActors[i];
      this.brain = this.rivalBrains[i];
      this.ai = this.brain.ai;
      this.useRivalKit(i);
      return;
    }
    // (03-12-2026, usuario) globo: el rival que llegó primero a su círculo es el que lo toma (salto)
    const own = this.lobOwner && this.lob.state.receiver === 'bot' ? this.rivalActors.indexOf(this.lobOwner) : -1;
    if (own >= 0) {
      if (this.rivalActors[own] === this.bot) return;
      this.bot = this.rivalActors[own];
      this.brain = this.rivalBrains[own];
      this.ai = this.brain.ai;
      this.useRivalKit(own);
      return;
    }
    const land = this.predictLanding();
    const y = land ? land.y : this.ball.s.y;
    let best = 0;
    for (let i = 1; i < 2; i++) if (Math.abs(this.rivalActors[i].y - y) < Math.abs(this.rivalActors[best].y - y) - 8) best = i;
    const a = this.rivalActors[best];
    if (a === this.bot) return;
    this.bot = a;
    this.brain = this.rivalBrains[best];
    this.ai = this.brain.ai;
    this.useRivalKit(best);
  }

  /** Mueve hacia un punto (sin cerebro) y pone la animación de carrera. Devuelve si se está moviendo. */
  followTo(a: Actor, tx: number, ty: number, dt: number, speed: number, xr: [number, number], yr: [number, number] = [Y_MIN, Y_MAX]) {
    const dx = tx - a.x;
    const dy = ty - a.y;
    const d = Math.hypot(dx, dy);
    const step = Math.min(d, speed * dt);
    if (d > 3) {
      // (03-12-2026) fuera de sus límites (tras el paso hasta una pelota abierta al golpear) no sale más, pero VUELVE CAMINANDO (antes saltaba
      // de golpe al borde)
      a.x = clamp(a.x + (dx / d) * step, Math.min(xr[0], a.x), Math.max(xr[1], a.x));
      a.y = clamp(a.y + (dy / d) * step, Math.min(yr[0], a.y), Math.max(yr[1], a.y));
    }
    const moving = d > 6 && a.stun <= 0 && !a.vanished;
    a.ch.setMoving(moving, dy);
    return moving;
  }

  /** (23-11-2026) 2v2: sitio de cobertura suavizado y lado (histéresis) del aliado y del rival que no recibe (ai/doublesPositioning.ts) */
  allyCover = { y: NaN, side: 0 as -1 | 0 | 1 };
  rivalCover = { y: NaN, side: 0 as -1 | 0 | 1, who: null as Actor | null };
  private doublesTick(...a: Parameters<DoublesCtl['doublesTick']>): ReturnType<DoublesCtl['doublesTick']> {
    return this.doublesCtl.doublesTick(...a);
  }

  /** dónde cae la pelota que viene hacia MI campo (primer bote antes de la red o su paso) */
  landingMine(): { x: number; y: number } | null {
    const s = { ...this.ball.s };
    for (let i = 0; i < 240; i++) {
      const ev = stepBall(s, 1 / 60);
      if (ev === 'net') return null;
      if (ev === 'bounce' && s.x < NET_X) return { x: s.x + 18, y: s.y };
      if (s.x < COURT.left - 80) return { x: s.x, y: s.y };
    }
    return { x: s.x, y: s.y };
  }
  allyCanHit(...a: Parameters<DoublesCtl['allyCanHit']>): ReturnType<DoublesCtl['allyCanHit']> {
    return this.doublesCtl.allyCanHit(...a);
  }

  /**
   * 2v2 (19-11-2026, dobles reales): quien puede devolver el SAQUE en curso. Solo el del equipo que recibe que está en el lado del cuadro
   * cruzado; se fija al colocarse para sacar (placeForServe) y se borra cuando ese equipo devuelve (lastHitter). null = 1v1 o punto libre.
   */
  serveReceiver: Actor | null = null;
  readonly serveFormation = new Map<Actor, { x: number; y: number }>();

  /** Empieza a leer el saque al salir de la raqueta y busca un contacto después del bote válido. */
  serveReturnTarget(a: Actor, speed: number): { x: number; y: number } | undefined {
    if (this.serveReceiver !== a || this.phase !== 'rally' || this.lastHitter !== this.server) return;
    const s = { ...this.ball.s };
    if (s.vx * a.dir >= 0) return;
    const [xMin, xMax] = a.dir > 0 ? P_X : [B_X[0], this.rivalWallLimit()];
    const wall = a.dir < 0 && this.backWallOn() ? this.backWall : null;
    const step = 1 / 60;
    let bounced = this.bounces > 0;
    let bounceX: number | undefined;
    let closest: { x: number; y: number } | undefined;
    let gap = Infinity;
    for (let t = step; t <= 2.5; t += step) {
      const prevX = s.x;
      const ev = stepBall(s, step);
      if (ev === 'net') return;
      if (ev === 'bounce') {
        if (bounced) break;
        if (!this.inServiceBox(s.x, s.y)) return;
        bounced = true;
        bounceX = s.x;
      }
      if (wall && wallHit(prevX, s, wall)) break; // la pared decide el punto
      if (!bounced || s.z >= HIT_MAX_Z || (s.x - NET_X) * a.dir >= 0) continue;
      const x = clamp(s.x - a.dir * 15, xMin, xMax);
      const y = clamp(s.y, Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN);
      // Antes del bote, el cuerpo tiene que quedar detrás de la caída para no interceptar el saque de aire.
      if (bounceX !== undefined && (bounceX - x) * a.dir < SERVE_BODY.r + 10) continue;
      const racketGap = Math.hypot(s.x - x - a.dir * 15, (s.y - y) * 1.25);
      if (racketGap > HIT_RANGE * 0.45) continue;
      const shortfall = Math.hypot(x - a.x, y - a.y) - speed * t;
      if (shortfall <= 0) return { x, y };
      if (shortfall < gap) {
        closest = { x, y };
        gap = shortfall;
      }
    }
    return closest;
  }

  /** ¿`a` NO puede golpear ahora porque el saque es del otro jugador de su equipo? (no la alcanza; no es falta) */
  serveBlocked(a: Actor) {
    return !!this.serveReceiver && this.serveReceiver !== a && (a === this.player || a === this.ally) === (this.serveReceiver === this.player || this.serveReceiver === this.ally);
  }
  allyHit(...a: Parameters<DoublesCtl['allyHit']>): ReturnType<DoublesCtl['allyHit']> {
    return this.doublesCtl.allyHit(...a);
  }
  applyAllyShot(...a: Parameters<DoublesCtl['applyAllyShot']>): ReturnType<DoublesCtl['applyAllyShot']> {
    return this.doublesCtl.applyAllyShot(...a);
  }
  allyImpact(...a: Parameters<DoublesCtl['allyImpact']>): ReturnType<DoublesCtl['allyImpact']> {
    return this.doublesCtl.allyImpact(...a);
  }
  // ---- partido en red (null = modo BOT de siempre; ver sección "partido en red")
  net: MatchNet | null = null;
  /** aplicando un mensaje del rival: no se reenvía ni se juzga otra vez */
  netApplying = false;
  /** este cliente decide el resultado aunque la última pelota sea suya (falta de lanzamiento / tiempo de saque) */
  netForceAuthority = false;
  /** el próximo saque es segundo saque (para adelantar el punto si el rival ya sacó) */
  netNextSecond = false;
  /** (red) colocado para el saque del punto en curso (y desde cuándo, performance.now) */
  netPlaced = false;
  netPlacedAt = 0;
  /** (red) desfase del dibujo del rival respecto al punto de su golpe, que se apaga en NET_SNAP_MS */
  netSnap: { x: number; y: number; at: number; ms?: number } | null = null;
  /** (02-12-2026) la última muestra de la interpolación del rival (para medir saltos entre dos cuadros) */
  netPrevSmp: { x: number; y: number } | null = null;
  /** (red) segundos de atraso de la pelota del golpe rival que aún faltan por recuperar (se recuperan acelerándola un poco) */
  netBallCatch = 0;
  /** (red) acaba de enviar "se detuvo": se repite pronto por si se pierde */
  netStopRepeat = false;
  /** (red) filtro por número de punto desactivado (tras una reconexión el conteo puede no cuadrar) */
  netPtOff = false;
  /** número de punto de los estados propios: 2·puntos jugados + 1 si ya está colocado para el saque */
  get netPt() {
    return this.score.played * 2 + (this.netPlaced ? 1 : 0);
  }
  /** último estado enviado al rival (para no repetirlo mientras el jugador está quieto) */
  netLastState: { x: number; y: number; moving: boolean; dirX: number; facing: number; charging: boolean; stunned: boolean; pt: number } | null = null;
  /** último estado del rival (ya espejado) */
  netRemote: StateMsg | null = null;
  /** posición del rival interpolada entre sus estados reales (~100 ms en el pasado; net/interp.ts) */
  netInterp = new RemoteInterp(100);
  /** hasta cuándo (performance.now) su posición la manda una animación propia (estirada, DESTELLO, teletransporte) */
  netBotLockUntil = 0;
  /** DASH del rival en curso (para sus sombras) */
  netBotDash: { t: number; ghosts: number } | null = null;
  /** DASH del BOT en curso: sus 3 sombras mientras corre (los mismos efectos que el tuyo) */
  private botDashFx: { t: number; ghosts: number } | null = null;
  /** SOMBRA / SUPERSALTO del rival en curso (aviso 'defensive'): manda sobre su posición hasta terminar */
  /** (19-11-2026) `actor` = el que lo lanzó: en el 2v2 el rival activo (`this.bot`) cambia durante el punto y el recorrido movía al OTRO rival */
  netBotFly: { kind: 'shadow' | 'jump' | 'skate' | 'wings' | 'meteor'; wings?: FireWings; /** cuadros del salto del SUPER SMASH (METEORO, ALAS) */ jump?: { f: number }; /** (10-12-2026) METEORO: preparación en el suelo antes del despegue (t empieza en −s) */ prep?: { s: number; f1: boolean }; /** (10-12-2026) bot con la pelota retenida: su destino ya se ajustó al punto del golpe */ aimed?: boolean; from: { x: number; y: number }; to: { x: number; y: number }; t: number; dur: number; ghosts: number; puff: { t: number }; clone?: Character; mid?: boolean; trail?: IceTrail; actor?: Actor } | null = null;
  /** lanzamiento del rival que llegó antes de que aquí empezara el punto */
  netPendingToss: string | null = null;
  /** cinemática del rival en curso (SMASH / INFERNO vista desde este teléfono): su golpe llegará al terminar */
  netRemoteCine = false;
  get netFlashSwing() {
    return this.samuraiCtl.netFlashSwing;
  }
  set netFlashSwing(v: SamuraiCtl['netFlashSwing']) {
    this.samuraiCtl.netFlashSwing = v;
  }
  get flashCineActive() {
    return this.samuraiCtl.flashCineActive;
  }
  set flashCineActive(v: SamuraiCtl['flashCineActive']) {
    this.samuraiCtl.flashCineActive = v;
  }
  /** DUELO EN LA RED en curso (logic/NetDuel.ts) · ya hubo uno en este punto · quién defiende el globo final (el bot lo intenta con estirada) */
  duel: DuelState | null = null;
  duelUsed = false;
  /**
   * (18-11-2026, usuario) PUNTO ÉPICO del jugador: en este punto devolvió una ULTI o un ESPECIAL del rival o usó su DASH (defensivo).
   * Si gana el punto celebra de rodillas (`point-cheer`, NxoActor.pointEnd).
   */
  epicPoint = false;
  duelDefend: Who | null = null;
  /** Tras el globo máximo del DUELO RED, sus dos participantes conservan exactamente su lugar hasta la respuesta o el punto. */
  duelFrozen: { player: { x: number; y: number }; bot: { x: number; y: number } } | null = null;
  /** el bot decidió (una vez por globo) si se tira a por el globo del duelo */
  duelLungeRoll: boolean | null = null;
  /** cámara del DUELO RED: cuánto se ha acercado a la red (0..1; baja sola al salir el globo) y a qué punto de pantalla */
  /** hasta este instante (performance.now) el GLOBO DISPARADO del duelo no se puede alcanzar (pasa justo sobre el que defiende, pegado a la red) */
  duelLobUntil = 0;
  duelCamK = 0;
  /** cuánto se acerca la cámara ahora (NET_DUEL.camZoom + camPress por ronda; suavizado) y cuánto está escondido el marcador (0 = visible, 1 = oculto) */
  duelZoomAmt = 0;
  /** (prueba del bot en la red) el bot se queda pegado a la red solo cuando ya pasó el saque y su resto */
  netTestOn = false;
  duelCamMid = { sx: 360, sy: 640 };
  /** hubo una cinemática (al salir, el rival se ancla donde quedó) */
  netCineSeen = false;
  /** (log) el segundo de fluidez en curso tuvo una cinemática: no se registra */
  fluSkip = false;
  /** avisos del rival que llegaron durante su cinemática: se aplican, en orden, cuando termina */
  netDeferred: Array<() => void> = [];
  /** aura del SMASH armado del rival (solo en red) */
  botAura: HyperAura | null = null;
  get bounces() {
    return this.state.bounces;
  }
  smashArmed = false;
  /** globo en vuelo: caída prevista y reglas del SMASH potenciado (src/logic/LobSmash.ts) */
  lob = new LobTracker();
  /** (03-12-2026, usuario) 2v2: quien de su equipo llegó PRIMERO al círculo del globo: solo él salta (aunque tenga el ESPECIAL armado) */
  lobOwner: Actor | null = null;
  private lobOwnerRx: string | null = null;
  private lobOwnerTick(botSpot: { x: number; y: number } | null) {
    const st = this.lob.state;
    if (!this.doubles || !st.active || !st.receiver) {
      this.lobOwner = null;
      this.lobOwnerRx = null;
      return;
    }
    if (this.lobOwnerRx !== st.receiver) {
      this.lobOwner = null;
      this.lobOwnerRx = st.receiver;
    }
    if (this.lobOwner) return;
    const team: (Actor | null | undefined)[] = st.receiver === 'player' ? [this.player, this.ally] : this.rivalActors;
    this.lobOwner = team.find((a) => !!a && !a.vanished && (botSpot
      ? Math.hypot(a.x - botSpot.x, (a.y - botSpot.y) * 1.25) <= LOB_SMASH.radius
      : this.lob.contains(a.x, a.y))) ?? null;
    // el rival que llegó primero pasa a ser el activo (el que salta), si el otro aún no empezó su remate
    if (this.lobOwner && st.receiver === 'bot' && this.lobOwner !== this.bot && !this.botRemate && (!this.net || this.net2host)) this.pickRival();
  }
  /** ¿`a` no puede saltar en este círculo porque otro de su equipo llegó antes? */
  lobTaken(a: Actor) {
    return this.doubles && !!this.lobOwner && this.lobOwner !== a;
  }
  /** REMATE del globo en curso: cámara lenta, apuntado a 4 cuadros y aro que se cierra (REMATE en logic/LobSmash.ts) */
  remateCine: { t: number; T: number; x0: number; y0: number; contact: { x: number; y: number; z: number }; tapAt?: number; aim: { col: -1 | 1; row: 'short' | 'deep' }; g: Phaser.GameObjects.Graphics; ring: Phaser.GameObjects.Graphics; label?: Phaser.GameObjects.Text } | null = null;
  /** golpe del remate ya decidido (lo usa playerHit): destino, velocidad y si fue SMASH! */
  remateShot: { tx: number; ty: number; speed: number; perfect: boolean } | null = null;
  /** cámara lenta del partido (1 = normal) */
  slowMo = 1;
  /** remate fallado (golpe al aire) en este globo: no vuelve a empezar hasta otro globo */
  remateWhiffed = false;
  /** s que quedan de la recuperación tras el golpe al aire (sin moverse ni golpear) */
  remateRecover = 0;
  /**
   * (04-12-2026, usuario) SUPER SMASH: tras el golpe sigue en el aire hasta el impacto del cuadro 5 (`wait`, alto z0 → z1 con la
   * raqueta en la pelota) y luego cae despacio (`dur`) en el cuadro 7; ahí sí se mueve con el joystick. Al tocar el suelo, el cuadro 8.
   */
  remateFall: { t: number; lift: number; falling: boolean; rise?: number; onLanded?: () => void } | null = null;
  /** golpe al aire (MUY PRONTO): sin golpear la pelota hasta que bote; hay que ir a buscarla */
  remateWhiffBlock = false;
  /** REMATE del BOT en curso: cuándo golpea (fracción del cierre: 1 = SMASH!) y a qué cuadro de tu campo */
  botRemate: { t: number; T: number; contactZ: number; x0: number; y0: number; cx: number; cy: number; hitAt: number; col: -1 | 1; row: 'short' | 'deep'; pose: number; label?: Phaser.GameObjects.Text } | null = null;
  /** si el BOT intenta rematar el globo en curso (se decide una vez por globo; null = aún no) */
  botRemateRoll: boolean | null = null;
  /** juego (score.gameIndex) en que el BOT ya hizo su REMATE: como mucho uno por juego (16-11-2026, "que no lo haga a cada rato") */
  botRemateGame = -1;
  /** (05-12-2026) rival sin raqueta durante tu SUPER SMASH (REMATE_RESCUE): la recoge al vuelo y luego usa el DEFENSIVO */
  remateRescue: Actor | null = null;
  /** (05-12-2026, usuario) BOT PRODUCCIÓN (ai/botProduction.ts): partidas normales contra bots con el MODO DESARROLLO encendido */
  botProd = false;
  /** BOT PRODUCCIÓN: en este punto el bot sube a la red (tras el saque y su resto) */
  botNetPoint = false;
  /** BOT PRODUCCIÓN: hasta cuándo espera para otro DROP SHOT 0 (time.now) */
  botDropZeroAt = 0;
  /** 2v2: puntos ganados por cada jugador (al ?ltimo que pegó del equipo que gan? el punto) */
  pointStats = { me: 0, ally: 0, r1: 0, r2: 0 };
  lastActorBySide: { player?: Actor; bot?: Actor } = {};
  lobMarker!: LobMarker;
  /** el SMASH se armó dentro de la ventana del globo (si al golpear se cumple todo, sale potenciado) */
  superArmed = false;
  /** humo del SMASH en vuelo; `superFlight` = el SMASH en vuelo es el potenciado (humo fuerte) */
  smoke!: SmokeTrail;
  /** forma propia del ESPECIAL de hielo / viento / rayo en vuelo (copo, torbellino, descargas) */
  elementFx!: SmashElementFx;
  /** DROP SHOT 0 en vuelo: aire de ventilador que irradia de la pelota */
  private dropZeroFx!: DropZeroFx;
  /** "TU SAQUE" / "SACA <RIVAL>" sobre la cabeza de quien saca */
  serveTag!: ServeTurnTag;
  /** 0..1: cuánto zoom de remate hay (jugador dentro del círculo del globo) */
  private lobZoomK = 0;
  /** GLOBO DISPARADO en vuelo (globo cargado al máximo): quién lo tiró; la cámara se aleja mientras vuela (maxLobK 0..1) */
  maxLob: { hitter: Who } | null = null;
  /** el GLOBO DISPARADO del duelo (más alto): la cámara se aleja más que con el de siempre */
  maxLobWide = false;
  private maxLobK = 0;
  // (paso 6) vive en match/powers/DogDefenseCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get dogDef() {
    return this.dogCtl.dogDef;
  }
  private set dogDef(v: DogDefenseCtl['dogDef']) {
    this.dogCtl.dogDef = v;
  }
  get slowCam() {
    return this.slowCtl.slowCam;
  }
  set slowCam(v: SlowDashCtl['slowCam']) {
    this.slowCtl.slowCam = v;
  }
  private get slowCamHold() {
    return this.slowCtl.slowCamHold;
  }
  private set slowCamHold(v: SlowDashCtl['slowCamHold']) {
    this.slowCtl.slowCamHold = v;
  }
  get slowCamX() {
    return this.slowCtl.slowCamX;
  }
  set slowCamX(v: SlowDashCtl['slowCamX']) {
    this.slowCtl.slowCamX = v;
  }
  /** DASH sprint en curso (src/logic/DashSprint.ts): mueve al jugador en arranque / sprint / frenada */
  dashRun: DashRun | null = null;
  dashFx!: DashFx;
  // (paso 6) vive en match/powers/HurricaneCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get hurDash() {
    return this.hurricaneCtl.hurDash;
  }
  private set hurDash(v: HurricaneCtl['hurDash']) {
    this.hurricaneCtl.hurDash = v;
  }
  /** pared del fondo del rival tal como está dibujada (src/logic/BackWall.ts); la calcula drawCourt */
  backWall: WallGeom | null = null;
  wallFx!: WallFx;
  // Perfect Timing (src/logic/PerfectTiming.ts): reloj de simulación (s, avanza con el dt de la física)
  timing = new TimingTracker();
  simClock = 0;
  /** performance.now() al terminar el último update (para pasar los toques al reloj de simulación) */
  simRealAt = 0;
  /** instante (reloj de simulación) del subpaso de física en curso: es el instante real del contacto */
  contactClock = 0;
  /** instante en que la carga en curso llegó al 100 % (null = aún no) */
  chargeFullAt: number | null = null;
  /** velocidad del jugador con inercia ligera (src/logic/PlayerMotion.ts) */
  motion = createMotion();
  /** viñeta de la toma especial del remate (fija en pantalla, bajo el HUD) */
  lobVignette!: Phaser.GameObjects.Graphics;
  /** cinemática de 1 s del SMASH especial (fx/SmashCinematic.ts): mientras está activa el partido no avanza */
  cine!: SmashCinematic;
  /** INFERNO DRIVE (logic/InfernoDrive.ts): carga por puntos ganados; usa el botón SMASH cuando está cargada */
  inferno = new InfernoDrive();
  ghosts!: GhostTrail;
  fire!: InfernoFire;
  // (paso 6) vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get netRivalInferno() {
    return this.infernoCtl.netRivalInferno;
  }
  set netRivalInferno(v: InfernoCtl['netRivalInferno']) {
    this.infernoCtl.netRivalInferno = v;
  }
  /** poder del SMASH (ESPECIAL) elegido en Personalización: aspecto de la pelota, aura, cinemática e impacto */
  smashEl: SmashPower = 'fire';
  /** poder del SMASH de la pelota que vuela ahora (la tuya, la del BOT según su kit o la del rival en red) */
  smashFlightEl: SmashPower = 'fire';
  smashImpactBounced = false;
  /** en red: poder del último SMASH del rival (llega en 'smash-armed' / 'smash-cine') */
  netRivalSmashEl: SmashPower = 'fire';
  /** red de tenis dibujada (fx/NetView.ts): ondula y suena cuando la pelota pega o roza la cinta */
  netView!: NetView;
  private readonly netCrossing: NetCrossing = { y: 0 };
  /** modo BOT: defensivo, especial, ulti y carga según su personaje (ai/botKit.ts: Mai = destello/hielo/tulipán, Nxo = dash/fuego) */
  botKit: BotKit = botKitFor('nxo');
  /**
   * EMOTE del bot (16-11-2026): si va perdiendo por 4 puntos (puntos ganados en el partido) pone la carita ENOJADA, como mucho
   * 1 o 2 veces por partida (se sortea). `nextGap` = diferencia que dispara la siguiente (la segunda, 3 puntos más abajo).
   */
  botEmotes = { left: 0, won: [0, 0] as [number, number], nextGap: 4, run: 0, tut3: false };
  // (paso 6) vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get infernoPending() {
    return this.infernoCtl.infernoPending;
  }
  set infernoPending(v: InfernoCtl['infernoPending']) {
    this.infernoCtl.infernoPending = v;
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get ultiOwner() {
    return this.ultiCtl.ultiOwner;
  }
  private set ultiOwner(v: UltiCtl['ultiOwner']) {
    this.ultiCtl.ultiOwner = v;
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get ultiVictim() {
    return this.ultiCtl.ultiVictim;
  }
  private set ultiVictim(v: UltiCtl['ultiVictim']) {
    this.ultiCtl.ultiVictim = v;
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get ultiLanded() {
    return this.ultiCtl.ultiLanded;
  }
  private set ultiLanded(v: UltiCtl['ultiLanded']) {
    this.ultiCtl.ultiLanded = v;
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get legend() {
    return this.legendCtl.legend;
  }
  set legend(v: LegendCtl['legend']) {
    this.legendCtl.legend = v;
  }
  energyCine!: EnergyCineFx;
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get apoc() {
    return this.apocCtl.apoc;
  }
  set apoc(v: ApocalipsisCtl['apoc']) {
    this.apocCtl.apoc = v;
  }
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get apocVictim() {
    return this.apocCtl.apocVictim;
  }
  set apocVictim(v: ApocalipsisCtl['apocVictim']) {
    this.apocCtl.apocVictim = v;
  }
  readonly orbFocusBuf: EnergyFocus = { x: 0, y: 0, racketX: 0, racketY: 0, s: 1, depth: 0, feetY: 0 };
  /** (17-11-2026) impacto final DESTRUCTIVO de la BOLA DE ENERGÍA (pool, fx/energyBallFx.ts) */
  energyImpact!: EnergyImpactFx;
  /** (17-11-2026) ULTI LEGENDARIA HURACÁN: el tornado y la esfera amarilla del que la lanza (fx/hurricaneFx.ts) */
  tornado!: TornadoFx;
  /** (18-11-2026) el tornado en imagen de la ULTI HURACÁN (hoja de ChatGPT); se crea la primera vez */
  tornadoImg?: TornadoSprite;
  /** (18-11-2026) los botones de habilidades están apagados por el aturdimiento del jugador */
  private stunLockOn = false;
  windSphere!: WindSphereFx;
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get legendFade() {
    return this.legendCtl.legendFade;
  }
  set legendFade(v: LegendCtl['legendFade']) {
    this.legendCtl.legendFade = v;
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get legendDropHitUntil() {
    return this.legendCtl.legendDropHitUntil;
  }
  set legendDropHitUntil(v: LegendCtl['legendDropHitUntil']) {
    this.legendCtl.legendDropHitUntil = v;
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get legendStunShownAt() {
    return this.legendCtl.legendStunShownAt;
  }
  set legendStunShownAt(v: LegendCtl['legendStunShownAt']) {
    this.legendCtl.legendStunShownAt = v;
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get legendTodo() {
    return this.legendCtl.legendTodo;
  }
  set legendTodo(v: LegendCtl['legendTodo']) {
    this.legendCtl.legendTodo = v;
  }
  /** desplazamiento lateral (mundo) de la pelota respecto al sacador al lanzarla */
  tossFromDy = 0;
  get serving() {
    return this.state.serving;
  }
  get faults() {
    return this.state.faults;
  }
  serveBox = { x0: 0, x1: 0, y0: 0, y1: 0 };
  serveHint?: Phaser.GameObjects.Graphics;
  // saque manual: estado, IA del rival y controles propios (sustituyen a DASH/SMASH mientras se saca)
  serveCtl = new ServeController();
  serveAI = new ServeAI();
  /** (02-12-2026, usuario) FALTAS de saque del rival en este partido (tope BOT_SERVE.maxFaultsPerMatch) y si el saque en curso es la falta elegida */
  botServeFaults = 0;
  botServeFaultPlanned = false;
  botPlan!: BotServePlan;
  botServeY = 0;
  /** tramo permitido (y) de la línea de fondo para colocarse al sacar: la mitad del lado de servicio */
  serveZone: [number, number] = [0, 0];
  serveLet = false;
  /** golpe con la pelota muy baja: va a la red y el punto se pierde (no es una simple falta) */
  serveNetLoss = false;
  /** segundos que le quedan al jugador para sacar (0 = sin cuenta) */
  serveClock = 0;
  serveClockText!: Phaser.GameObjects.Text;
  /** cuenta atrás del saque en el aviso lateral (fx/sideNotice.ts) */
  serveCountdown!: ServeCountdown;
  private rallyCountdown!: ServeCountdown;
  private rallyDanger?: Phaser.GameObjects.Image;
  rallyElapsed = 0;
  rallyRemaining: number | null = null;
  rallyForcedShot: HitMsg['rallyFault'];
  /** (25-11-2026, usuario) el fallo forzado es del tutorial (subiste a la red, tutNetGuard), no del reloj del peloteo: sin "TIEMPO" */
  rallyOutMarkPending = false;
  serveNormalBtn!: ServeButton;
  serveSpinBtn!: ServeButton;
  serveAim!: Phaser.GameObjects.Graphics;
  aura!: HyperAura;
  // tiro cargado (tocar la mitad derecha de la pantalla)
  charging = false;
  /** 0..1 */
  charge = 0;
  chargeFull = false;
  private rivalSpriteOn = false;
  chargeRing!: Phaser.GameObjects.Ellipse;
  /** indicador semicircular único de potencia + dirección (ui/ChargeMeter) y brillo del personaje */
  chargeMeter!: ChargeMeter;
  chargeAura!: ChargeAura;
  chargeSparks!: ChargeSparks;
  /** Perfect Timing: aro guía sobre la pelota y racha de PERFECTO seguidos */
  timingRing!: TimingRing;
  perfectStreak = 0;
  /** chispas del rival en red cuando lleva la carga al máximo (1,1 s cargando) */
  private rivalSparks!: ChargeSparks;
  /** brillo y aro en el suelo del rival mientras carga el golpe (en red; los mismos que ve él) */
  private rivalAura!: ChargeAura;
  private rivalRing!: Phaser.GameObjects.Ellipse;
  private rivalRingGold = false;
  rivalChargeT = 0;
  /** efecto de CARGA propio y del rival (domain/chargeFx.ts): 'classic' = el aro por código; el resto, sprites (fx/chargeFx.ts) */
  chargeKind: ChargeFxId = 'classic';
  chargeSprite!: ChargeSpriteFx;
  private rivalChargeKind: ChargeFxId = 'classic';
  rivalChargeSprite!: ChargeSpriteFx;
  chargeSnd: Phaser.Sound.BaseSound | null = null;
  /** "cargando" del rival (más bajo que el tuyo) */
  private rivalChargeSnd: Phaser.Sound.BaseSound | null = null;
  ambienteKey = '';
  /** (21-11-2026, usuario) imagen del ambiente en el mundo (centro y tamaño): la pantalla de resultados aleja la cámara hasta verla entera */
  ambienteFrame: { cx: number; cy: number; w: number; h: number; key?: string } | null = null;
  private ambienteHint: string | null = null;
  dizzy!: Phaser.GameObjects.Container;
  /** estrellas del jugador aturdido por el SMASH rival */
  dizzyP!: Phaser.GameObjects.Container;
  /** estilo equipado (Tienda / Personaje): color de la estela de tus golpes */
  get look() {
    return styleLook(getProfile().style);
  }
  /** estela de TUS golpes normales: solo con un estilo comprado; el clásico no deja estela (Ball.update) */
  get trailLook() {
    return getProfile().style === 'classic' ? undefined : this.look;
  }
  playerDizzy = false;
  get maxPushOn() {
    return this.zoneCtl.maxPushOn;
  }
  set maxPushOn(v: ZoneCtl['maxPushOn']) {
    this.zoneCtl.maxPushOn = v;
  }
  /** Arrastre pendiente al devolver un lateral al máximo o un golpe de Zona en 1v1 online. */
  returnShove: { receiver: Who; extraMs: number; distanceK?: number; zone?: ZoneSide } | null = null;
  get zonePushOn() {
    return this.zoneCtl.zonePushOn;
  }
  set zonePushOn(v: ZoneCtl['zonePushOn']) {
    this.zoneCtl.zonePushOn = v;
  }
  get zonePushLong() {
    return this.zoneCtl.zonePushLong;
  }
  set zonePushLong(v: ZoneCtl['zonePushLong']) {
    this.zoneCtl.zonePushLong = v;
  }
  get zonePushDistance() {
    return this.zoneCtl.zonePushDistance;
  }
  set zonePushDistance(v: ZoneCtl['zonePushDistance']) {
    this.zoneCtl.zonePushDistance = v;
  }
  get zonePushComboMs() {
    return this.zoneCtl.zonePushComboMs;
  }
  set zonePushComboMs(v: ZoneCtl['zonePushComboMs']) {
    this.zoneCtl.zonePushComboMs = v;
  }
  comboPushMs(...a: Parameters<ComboCtl['comboPushMs']>): ReturnType<ComboCtl['comboPushMs']> {
    return this.comboCtl.comboPushMs(...a);
  }
  armComboPush(...a: Parameters<ComboCtl['armComboPush']>): ReturnType<ComboCtl['armComboPush']> {
    return this.comboCtl.armComboPush(...a);
  }
  /** (02-12-2026) COMBO de EFECTO en vuelo: cámara alejada (como el GLOBO DISPARADO) */
  spinCamOut = false;
  /** (usuario) el COMBO de EFECTO del rival en vuelo: la cámara se aleja para ver su curva */
  rivalSpinCamOut = false;

  // HUD
  hud!: Phaser.GameObjects.Container;
  comboHud!: ComboHud;
  /** Carga independiente por punto; `bot` también se usa para IA/local y rival online visual. */
  playerCombo = newCombo();
  readonly botCombos = new Map<Actor, ComboState>();
  /** El efecto se consume al usarlo y se aplica en el siguiente contacto compatible. */
  comboArmed: ComboKind | null = null;
  /** El siguiente contacto del Combo usa el mismo golpe sonoro de un saque perfecto. */
  comboResponseSoundPending = false;
  /** Combo de Agilidad: al tocar tras cruzar la red, espera el momento de la estirada larga. */
  comboAgilityDive = false;
  private agilityComboSfx(...a: Parameters<ComboCtl['agilityComboSfx']>): ReturnType<ComboCtl['agilityComboSfx']> {
    return this.comboCtl.agilityComboSfx(...a);
  }
  comboResistUntil = 0;
  comboBotResistUntil = new Map<Actor, number>();
  comboPause: {
    actor: Actor;
    remaining: number;
    /** duración total de esta pausa (PRECISIÓN del jugador: COMBO.precisionPauseMs) */
    total: number;
    dim: Phaser.GameObjects.Rectangle;
    fire: (target?: PrecisionTarget) => void;
    onProgress?: (progress: number) => void;
    /** (cambio 940) EFECTO del rival: adónde va su tiro con efecto y el dibujo de la curva */
    spinAim?: { x: number; y: number };
    rivalG?: Phaser.GameObjects.Graphics;
    /** (cambio 941) RESISTENCIA del rival: ya latió el escudo al cerrar su vuelta */
    rivalPulsed?: boolean;
    aim?: {
      targets: ReturnType<typeof precisionTargets>;
      center: PrecisionTarget;
      selected: number | null;
      tapped: boolean;
      releaseAtRemaining?: number;
      cursor: Phaser.Math.Vector2;
      graphics: Phaser.GameObjects.Graphics;
    };
    /** Gesto táctil del combo del jugador: se completa durante la pausa para conseguir la versión perfecta. */
    gesture?: {
      kind: ComboKind;
      targets: PrecisionTarget[];
      shapes: GestureShape[];
      selected: number | null;
      /** (cambio 914) FLECHA: el trazo (palo o cabeza) que toma este deslizamiento; el otro necesita otro deslizamiento */
      strokeLock?: number;
      completed: boolean;
      drawing: boolean;
      points: Phaser.Math.Vector2[];
      graphics: Phaser.GameObjects.Graphics;
      /** (cambio 895) figuras de círculos: cuándo salieron, cuándo se completó o falló el gesto, la mano que muestra el recorrido */
      createdAt: number;
      /** (cambio 901) círculos ya borrados por el dedo ('figura:círculo' -> cuándo) */
      eaten: Map<string, number>;
      /** (cambio 902) X (EFECTO): veces que se pasó por cada círculo (el del centro se cruza en los dos trazos) y los tocados en este trazo */
      passes: Map<string, number>;
      strokeHits: Set<string>;
      /** (cambio 902) X: trazos anteriores (la X se hace en dos deslizamientos; su línea queda) */
      oldStrokes: Phaser.Math.Vector2[][];
      /** (cambio 904) cuándo el primer toque eligió la figura (las demás se apagan) */
      chosenAt?: number;
      /** (cambio 904) al completar: del trazo del dedo (from) a la figura perfecta (to), con su centro */
      morph?: { from: { x: number; y: number }[]; to: { x: number; y: number }[]; cx: number; cy: number; split?: number };
      completedAt?: number;
      failedAt?: number;
    /** (usuario) al soltar sin completar: desde cuándo se muestran los círculos acertados (verdes) y los que no (rojos) antes del golpe */
    resultAt?: number;
    /** (usuario) el trazo no se parecía a la figura (garabato): no cuenta aunque haya borrado los círculos */
    sloppy?: boolean;
    /** (usuario) PRECISIÓN: cuadro de la mira (aim.targets) de cada X */
    aimIdx?: number[];
    /** (usuario) tutorial: las manos que tocan cada figura antes de elegir */
    tapHands?: Phaser.GameObjects.Image[];
      hand?: Phaser.GameObjects.Image;
    };
    /** (02-12-2026, usuario) PRECISIÓN del jugador: zoom a la cancha rival mientras eliges; cámara de antes y la de destino */
    cam?: { zoom: number; x: number; y: number; toZoom: number; toX: number; toY: number };
    /** (02-12-2026, usuario) RESISTENCIA: acercamiento al jugador (cámara de TIEMPO LENTO) que se suelta solo al terminar */
    zoomPlayer?: number;
    /** (02-12-2026, usuario) efectos de la pausa (FUERZA): se quitan al terminar */
    cleanup?: () => void;
    /** (09-12-2026) sprites de los demás personajes con la animación en pausa mientras dure (se reanudan al terminar) */
    frozen?: Phaser.GameObjects.Sprite[];
    /** (cambio 903) efectos de la pausa según la pasiva (EFECTO, AGILIDAD, RESISTENCIA): fx/comboPauseFx.ts */
    fx?: ComboPauseFx;
    /** (14-12-2026) RESISTENCIA (sin pantalla dividida): la interfaz se ocultó con apocHideUi y vuelve al terminar */
    uiHidden?: boolean;
    /** (cambio 949) pantalla dividida de TU COMBO con figura (startComboSplit / tickComboSplit / endComboSplit) */
    split?: {
      figK: number;
      /** panel de arriba: zoom y centro (mundo) de destino de la cámara principal */
      zoom: number;
      cx: number;
      cy: number;
      cam2: Phaser.Cameras.Scene2D.Camera;
      unregister: () => void;
      bg?: Phaser.GameObjects.Image;
      line: Phaser.GameObjects.Rectangle[];
      flash: Phaser.GameObjects.Ellipse;
      /** (14-12-2026) tramos de la línea con el ARCOÍRIS de la estrella del COMBO (brillo ancho y núcleo), el brillo que la recorre y sus chispas */
      segs: { glow: Phaser.GameObjects.Rectangle; core: Phaser.GameObjects.Rectangle }[];
      shine: Phaser.GameObjects.Ellipse;
      nextSpark: number;
      /** (14-12-2026) a dónde mira la cámara de abajo (lo que se ve del personaje, suavizado) */
      follow?: { x: number; y: number };
    };
  } | null = null;
  /** el sprite combo-block ya está puesto desde la pausa de RESISTENCIA (el impacto no lo vuelve a empezar) */
  comboBlockHeld = false;
  /** Resultado del gesto del último combo del jugador; incompleto conserva el combo, pero con menor potencia/curva. */
  comboGesturePerfect = true;
  /** (usuario) cuánto de la figura se hizo bien (0..1; completada = 1): escala la potencia y el efecto del golpe del COMBO */
  comboGestureScore = 1;
  /** (usuario) el COMBO tenía figura y no tocaste ninguna: el golpe va al MEDIO */
  comboNoFigure = false;
  /** (usuario) EFECTO: hacia qué lado se abre la curva (la flecha ')' = +1, '(' = -1); 0 = como antes */
  comboSpinBulge: -1 | 0 | 1 = 0;
  comboStrengthSide: -1 | 0 | 1 = 0;
  /** (cambio 906) a dónde va el golpe del COMBO de AGILIDAD / FUERZA: la figura que completaste (cancha) */
  comboGestureAim: { x: number; y: number } | null = null;
  comboAgilitySide: -1 | 0 | 1 = 0;
  comboGestureTitle?: Phaser.GameObjects.Text;
  comboGestureSub?: Phaser.GameObjects.Text;
  remoteComboUntil = 0;
  remoteComboActor?: Actor;
  /** La barra llegó a 100 %, pero aún se está viendo completar antes de ir al personaje. */
  comboReadyPending = false;
  /** degradado común tras los controles inferiores para unificar el cierre de los distintos ambientes */
  private controlsBackdrop?: Phaser.GameObjects.Graphics;
  /** marcador visual (ui/ScoreBoard): solo dibuja, los datos salen de this.score */
  board!: ScoreBoard;

  constructor() {
    super('Match');
  }

  preload() {
    // (25-11-2026, usuario) SOLO los personajes de este partido: tú (espaldas y frente, el frente en el resultado), el rival de frente, el
    // rival online y, en el 2v2, tu compañero de espaldas (el 2.º rival es tu personaje de frente). Al volver al menú se liberan.
    const me = getProfile().skin;
    // (09-12-2026, usuario) AJUSTES > OCULTAR MASCOTA: en el partido no se carga ni se ve (en la VS sí)
    const petId = getSettings().hidePetInMatch ? undefined : getPlayer().equipped.mascota;
    queueMascotaCorriendo(this.load, petId);
    queueMascotaQuieto(this.load, petId);
    queueMascotaPatitas(this.load, petId);
    // (usuario) EMBESTIDA del PERRO: tu DEFENSIVO (aunque la mascota esté oculta en el partido) o la del rival online (1v1)
    // (09-12-2026) el de TU mascota (JAMES o FLACA); online 1v1, los de todas (el rival puede traer cualquiera)
    const myPetDef = petOfDefensive(getProfile().defensive);
    if (this.net && !this.net2) queueMascotaDefensivo(this.load);
    else if (myPetDef) queueMascotaDefensivo(this.load, myPetDef);
    queueMascotaReacciones(this.load, petId);
    // (10-12-2026) la mascota del RIVAL online 1v1 (llega en opponent.mascota), si no se ocultan
    const oppPet = this.vsOpp?.mascota;
    const rivalPet = getSettings().hidePetInMatch || !isMascotaId(oppPet) ? undefined : oppPet;
    queueMascotaCorriendo(this.load, rivalPet);
    queueMascotaQuieto(this.load, rivalPet);
    queueMascotaPatitas(this.load, rivalPet);
    queueMascotaReacciones(this.load, rivalPet);
    const ally = this.net2 ? this.net?.opponent.skin : this.duo?.ally ?? this.rivalSkin();
    queueNxoSpriteLoads(this.load, sheetsOf([[me, 'back'], [me, 'front'], [this.rivalSkin(), 'front'], [this.vsOpp?.skin, 'front'], ...(this.doubles ? [[ally, 'back'], [this.rival2Skin(), 'front']] as [string | undefined, 'back' | 'front'][] : [])]));
    queueEmoteArt(this.load); // miniaturas de 160 px (antes las fuentes de ~1,1 MB cada una)
    // (25-11-2026, usuario) nivel 1: "¡GENIAL!" al tocar cada cuadro (original en _temp/respaldo_oficial/ui/genial.png)
    // (25-11-2026, usuario) SOLO el ambiente de este partido (antes los 5 desde el arranque) y sus figuras
    const amb = resolveAmbiente(this, this.ambienteHint, this.doubles)?.key ?? null;
    if (amb) this.ambienteHint = amb;
    queueAmbiente(this.load, amb);
    if (amb) queueWalkers(this.load, amb);
    if (!this.doubles && amb) queueSpectators(this.load, amb);
    this.load.audio('marcador', 'mp3/marcador.mp3'); // suena completo cada vez que sale el marcador
    // los soundtracks NO se cargan aquí: se pide solo el del ambiente elegido (create) y se libera al salir
    this.load.audio('cargando', 'mp3/cargando.mp3'); // sonido de carga (tiro cargado e INFERNO)
    this.load.audio('inferno-hit', 'mp3/inferno.mp3'); // sonido del golpe INFERNO (sustituye al de golpe normal)
    this.load.audio('golpe-fuerte', 'mp3/golpe-fuerte.mp3'); // sonido de TODO golpe de raqueta a la pelota
    this.load.audio('especial', 'mp3/especial.mp3'); // sonido genérico al impactar un ESPECIAL
    this.load.audio('combo', 'mp3/combo.mp3'); // energía que llega al personaje al completar el Combo
    queueButtonArt(this.load); // imágenes de DASH, SMASH y los dos saques (si faltan, se dibujan como antes)
    queueDefButtonArt(this.load, getProfile().defensive); // (09-12-2026) el botón del DEFENSIVO equipado
    queueMissionAlertArt(this.load); // placa de la alerta de LOGRO (fx/missionAlert.ts)
    defFx.queueLandingFx(this.load); // (aterrizaje-impact) hoja del aterrizaje del SUPERSALTO y la VOLTERETA
    defFx.queueSuperSmashDust(this.load); // (08-12-2026, usuario) polvo del salto del SUPER SMASH (antes se usaba como impacto)
    queueScoreboardArt(this.load); // imagen del marcador (ui/ScoreBoard.ts; si falta, se dibuja por código)
    if (!this.textures.exists('ui-trofeo')) this.load.image('ui-trofeo', 'assets/ui/trofeo.webp'); // TROFEO junto al nombre del ganador en el marcador final (fx/matchFinale.ts; si falta, la corona)
    queueLobMarker(this.load);
    queueSuperSmashFx(this.load); // (08-12-2026, usuario) hoja del impacto del SUPER SMASH (fx/LobMarker.ts)
    // (09-12-2026, memoria) solo los colores de TUS poderes equipados; los del rival se piden la primera vez que salen (fx/ImpactFx.ts lazySheet)
    const mine = [getProfile().smash, getProfile().inferno];
    queueStunImpactFx(this.load, mine); // hoja del impacto de ATURDIR (fx/ImpactFx.ts)
    queueAuraSmoke(this.load); // aura de humo de la pose de carga del ESPECIAL (fx/SmashCinematic.ts)
    queueComboImpactFx(this.load); // hoja del golpe del COMBO (fx/ImpactFx.ts)
    queueBounceFx(this.load); // hoja del REBOTE en el suelo (fx/ImpactFx.ts)
    queueRunDustFx(this.load); // (10-12-2026, usuario) polvo leve en el pie retrasado al correr
    queueDefensiveImpactFx(this.load); // hoja del impacto del DEFENSIVO (fx/ImpactFx.ts)
    queueSpecialImpactFx(this.load, [getProfile().smash, getProfile().inferno]); // hojas del golpe del ESPECIAL, una por color (fx/ImpactFx.ts)
    queueUltiImpactFx(this.load, [getProfile().inferno]); // hojas del golpe de la ULTI, una por color (fx/ImpactFx.ts)
    if (getProfile().inferno === 'apocalipsis') queueApocalipsisArt(this.load); // (13-12-2026) la del rival online se pide al llegar su aviso
    queueHitFx(this.load); // (08-12-2026, usuario) hoja del GOLPE normal (fx/shotFx.ts)
    if (!this.textures.exists('ui-victoria')) this.load.image('ui-victoria', 'assets/ui/victoria.webp'); // imagen de la pantalla de VICTORIA (scenes/MatchEndScene.ts; si falta, la corona dibujada)
    queueServeTagArt(this.load); // globo SERVICIO sobre quien saca (ui/ServeTurnTag.ts; si falta, se dibuja por código)
    queueInfernoArt(this.load); // bola de fuego animada de INFERNO DRIVE (si falta, se dibuja por código)
    queueAmbientBird(this.load); // paloma del ambiente (fx/AmbientBird.ts)
    queueGazeArt(this.load, getProfile().skin); // INFERNO: franja con los ojos del personaje durante la concentración
    // en red también la del rival: su INFERNO se ve aquí con SUS ojos
    queueGazeArt(this.load, this.rivalSkin()); // en red o contra el bot: la del personaje que se ve al frente
    if (this.net) queueGazeArt(this.load, this.net.opponent.skin); // (19-11-2026) el otro humano (rival del 1v1 / compañero del 2v2)
    if (this.duo) for (const s of [this.duo.ally, this.duo.rival2]) queueGazeArt(this.load, s); // (25-11-2026) 2v2: compañero y 2.º rival
    // efecto de CARGA (aro del suelo): el mío y, en red, el del rival
    // KIT del bot: variado en cada partida (ai/botKit.ts randomBotKit: croma, especial, ulti, defensivo y carga; sin épicos ni legendarios)
    // (25-11-2026, usuario) en el TUTORIAL (bajo el nivel 20) el bot lleva lo DEFAULT: DASH, ESPECIAL y ULTI default, carga y colores de siempre
    this.botKit = this.net || this.tutorial ? botKitFor(this.rivalSkin()) : randomBotKit(this.rivalSkin());
    this.rivalKits = [];
    if (this.doubles && !this.net) {
      // (23-11-2026, usuario) 2v2 contra bots: rival 1 (su personaje), rival 2 (el tuyo, de frente) y aliado (el del rival 1, de espaldas),
      // cada uno con poderes distintos entre ellos y de los tuyos. Carga y croma de los dos rivales: los del rival 1 (hay un solo efecto de carga rival)
      const pf = getProfile();
      const [k1, k2, ka] = randomDoublesKits([this.rivalSkin(), this.rival2Skin(), this.duo?.ally ?? this.rivalSkin()], { smash: pf.smash, inferno: pf.inferno, defensive: pf.defensive });
      this.rivalKits = [k1, { ...k2, charge: k1.charge, color: k1.color }];
      this.allyKit = ka;
      this.botKit = k1;
      if (this.tutorial) {
        // tutorial: los tres bots del 2v2 con lo DEFAULT
        this.rivalKits = [botKitFor(this.rivalSkin()), botKitFor(this.rival2Skin())];
        this.allyKit = botKitFor(this.duo?.ally ?? this.rivalSkin());
        this.botKit = this.rivalKits[0];
      }
    }
    this.botEmotes = { left: 0, won: [0, 0], nextGap: 4, run: 0, tut3: Math.random() < 2 / 3 }; // (26-11-2026, usuario) tutorial: el emote de los 3 puntos en 2 de cada 3 partidas
    queueChargeFxArt(this.load, [getProfile().charge, this.vsOpp ? chargeFxOf(this.vsOpp.charge, this.vsOpp.skin) : this.botKit.charge]);
  }

  /** (02-12-2026) datos con que se abrió el partido (para reiniciarlo con otro personaje: botón de pruebas del nivel 9) */
  initData: Parameters<MatchScene['init']>[0] = {};
  skinSwapping = false; // reinicio por el botón de cambio de personaje (el personaje original no vuelve todavía)
  /** (09-12-2026, usuario) nivel del bot sorteado por sus victorias (ai/botProduction.ts ranks); la revancha lo repite */
  botRank: string | null = null;
  /** (09-12-2026, usuario) ME GUSTA del 2v2: a quién avisa la pantalla de resultados y los que llegaron antes de que se abriera */
  private likeSink: ((from: string, to: string) => void) | null = null;
  private likeQueue: [string, string][] = [];
  netLike(d: ActionMsg['data']) {
    const ok = (v: unknown): v is string => v === 'host' || v === 'guest' || v === 'b1' || v === 'b2';
    if (!ok(d?.from) || !ok(d?.to)) return;
    if (this.likeSink) this.likeSink(d.from, d.to);
    else if (this.likeQueue.length < 8) this.likeQueue.push([d.from, d.to]);
  }
  /** ids de las cards del 2v2 para los me gusta (iguales en los dos teléfonos del 2v2 online) */
  likeData() {
    const me = this.net2 ? this.net!.role : 'host';
    const r1 = `b${Math.max(0, this.rivalActors.indexOf(this.bot)) + 1}`;
    this.likeSink = null;
    return {
      ids: { me, ally: me === 'host' ? 'guest' : 'host', r1, r2: r1 === 'b1' ? 'b2' : 'b1' },
      // los bots dan su me gusta en un solo teléfono: contra bots, el tuyo (compañero y rivales); online, el host (los rivales)
      bots: !this.net ? ['guest', 'b1', 'b2'] : this.net2host ? ['b1', 'b2'] : [],
      ...(this.net2 ? { send: (from: string, to: string) => this.net?.sendAction('like', { from, to }) } : {}),
      listen: (cb: (from: string, to: string) => void) => {
        this.likeSink = cb;
        for (const [f, t] of this.likeQueue.splice(0)) cb(f, t);
      },
    };
  }

  // ---------------------------------------------------------------- EVENTOS (08-12-2026, usuario: tiebreak con dificultades extra, botón TORNEO)
  /** mapa de EVENTOS de este partido (null = partido normal). Solo contra el bot: online y 2v2 no lo llevan */
  private evMap: EventoMapId | null = null;
  ev: EventosRun | null = null;
  private evFx: LavaFx | null = null;
  private evHud: EventosHud | null = null;
  /** tipo de tu último saque (el reto se cumple cuando bota dentro del cuadro) */
  evServeKind: ServeKind | null = null;

  /** ¿Un DEFENSIVO (o un salto / desaparición) mueve a `a`? Entonces la lava no le afecta: la esquiva (domain/eventosConfig.ts lava.defensiveDodges). */
  private evImmune(a: Actor): boolean {
    if (a.vanished || (a.lift ?? 0) > 0 || a.warp < 1 || a.launched) return true;
    if (a === this.player) return this.dashRun !== null || this.shot.dashHit !== null || this.shadowRun !== null;
    return this.botDashFx !== null || (!!this.netBotFly && (this.netBotFly.actor ?? this.bot) === a);
  }

  /** Avanza la lava (una vez por fotograma) y la aplica a TU jugador. Devuelve el multiplicador de tu velocidad máxima. */
  private evPlayerLava(dt: number): number {
    const ev = this.ev;
    if (!ev?.lava) return 1;
    const live = this.phase === 'rally' && !this.serving;
    const fe = ev.field.tick(dt * 1000, live);
    if (fe.warned) uiSound(this, 'duel-tick'); // AVISO: ninguna lava se enciende sin él
    if (fe.ignited) sfx(this, 'impacto-ulti-fuego', 0.22);
    if (!live) return 1;
    const pl = this.player;
    const r = ev.step('player', pl.x, pl.y, this.evImmune(pl), this.time.now);
    this.evApply(pl, r);
    return r.speedMult;
  }

  /** La lava sobre el BOT (las mismas reglas que tú): multiplicador de su velocidad en este paso. */
  private evBotLava(): number {
    const ev = this.ev;
    if (!ev?.lava || this.phase !== 'rally' || this.serving) return 1;
    const bt = this.bot;
    const r = ev.step('bot', bt.x, bt.y, this.evImmune(bt), this.time.now);
    this.evApply(bt, r);
    return r.speedMult;
  }

  private evApply(a: Actor, r: LavaStep) {
    if (r.burned) {
      this.evFx?.burnPuff(a.x, a.y);
      const h = this.headPos(a);
      this.popText(h.x, h.y - 10, '¡QUEMA!', '#ff8a3d', 26);
    }
    if (r.stunMs > 0) {
      a.stun = Math.max(a.stun, r.stunMs / 1000);
      a.softUntil = this.time.now + r.stunMs; // un tropiezo: sin estrellas
      if (a === this.player) {
        stopMotion(this.motion);
        this.stopCharge();
      }
    }
  }

  /** Dibujo de la lava y avisos de retos (cada fotograma, después de colocar a los personajes). */
  private evFrame(dt: number) {
    if (!this.ev) return;
    this.evFx?.render(this.ev.field, dt);
    this.evHud?.tick();
  }

  /** Tu golpe (playerHit): los retos de golpes. */
  evPlayerHit(o: { kind: string; charged: boolean; grade?: string; volley: boolean; remate: boolean; superSmash: boolean; power: boolean; inferno: boolean }) {
    const ev = this.ev;
    if (!ev) return;
    ev.playerHit();
    if (o.charged && (o.grade === 'good' || o.grade === 'perfect')) ev.mark('chargedTimed');
    if (!o.power && o.kind === 'lob') ev.mark('lob');
    if (!o.power && o.kind === 'side') ev.mark('side');
    if (!o.power && o.kind === 'drop') ev.mark('drop');
    if (!o.power && o.volley) ev.mark('volley');
    if (o.remate) ev.mark('remate');
    if (o.superSmash) ev.mark('superSmash');
    if (o.power && !o.inferno) ev.mark('special');
    if (o.inferno) ev.mark('ulti');
  }

  init(data: { botName?: string; rivalLevel?: number; net?: MatchNet; ambiente?: string; mode?: '2v2'; allyName?: string; rival2Name?: string; duo?: DoublesSkins; rivalSkin?: string; cover?: string; guide?: GuidedMatch; intro2v2?: boolean; eventos?: EventoMapId; botRank?: string }) {
    // (03-12-2026, usuario) nivel 11: partido 2v2 de la guía. Al terminar la entrada: TENDRÁS UN COMPAÑERO (MatchEndScene marca la guía)
    this.intro2v2 = !!data?.intro2v2 && data?.mode === '2v2' && !data?.net;
    if (this.intro2v2) this.registry.set('tut.l11Pending', true);
    this.initData = data ?? {};
    this.likeSink = null;
    this.likeQueue = [];
    this.botRank = !data?.net && !data?.mode ? data?.botRank ?? null : null; // (09-12-2026) nivel del bot sorteado en la búsqueda
    // (08-12-2026, usuario) EVENTOS: solo 1v1 contra el bot; sin tutorial ni guía (se juegan todas las mecánicas tal cual)
    this.evMap = !data?.net && !data?.mode ? eventoMap(data?.eventos)?.id ?? null : null;
    this.resetMatchEventos();
    this.guide = !isDevMode() && !data?.net && !data?.mode && !this.evMap ? data?.guide : undefined;
    // (paso 5) ganchos del tutorial: con guía, el director (llama a los métodos de la guía); sin guía, los valores neutros
    this.tut = this.guide ? this.tutDirector : NO_TUTORIAL;
    this.tutorial = !this.evMap && isTutorialMatch(getPlayer().level, isDevMode(), !!data?.net);
    // (10-12-2026) UX tutorial: el refuerzo visual de poderes solo se activa hasta el nivel 12.
    // ImpactFx lee esta marca para no cambiar las partidas normales, eventos ni partidas online.
    this.registry.set('tutorial-power-impact', this.tutorial && getPlayer().level <= 12);
    // (05-12-2026, usuario) BOT PRODUCCIÓN: partida normal contra bots (1v1 y 2v2) con el MODO DESARROLLO encendido
    this.botProd = isDevMode() && !data?.net && !this.tutorial && !this.guide && !this.intro2v2;
    this.botNetPoint = false;
    this.botDropZeroAt = 0;
    {
      const lv = getPlayer().level;
      this.lesson = this.tutorial && !data?.mode && !this.guide && (lv === 3 || lv === 4) ? lv : null;
      // las misiones del nivel solo en el partido que trae su ejercicio (si no, no se podrían cumplir y no se subiría): nivel 1 = el primer
      // partido guiado, nivel 2 = el del DEFENSIVO, niveles 3 y 4 = su ejercicio
      const withLesson = (lv === 1 && this.guide === 'first') || (lv === 2 && this.guide === 'spin') || (lv === 3 && this.guide === 'l3') || (lv === 4 && this.guide === 'l4') || (lv === 5 && this.guide === 'l5') || (lv === 6 && this.guide === 'l6') || (lv === 7 && this.guide === 'l7') || (lv === 8 && this.guide === 'l8') || (lv === 9 && this.guide === 'l9') || !!this.lesson;
      const required = TUTORIAL_REQUIRED_LEVELS.has(lv);
      this.tutMissions = this.tutorial && (!required || withLesson) ? (tutorialMissionsFor(lv) as MissionId[] | null) : null;
      this.tutMissionsRequired = this.tutorial && required && withLesson;
      this.tutPointsWon = 0;
      this.lessonStep = 0;
      this.lessonAsked = -1;
      this.lessonAim = null;
    }
    this.tutDirector.resetMatch(); // (paso 6, B4) siempre, como antes (deja los niveles en su valor de partida)
    this.resetMatchSlowDash();
    this.defEvoCtl.resetMatch(); // (15-12-2026) usos y carga de la EVOLUCIÓN DEL DEFENSIVO
    this.tutDirector.resetMatchUi();
    this.serveControlsOn = false;
    this.finaleBall = null; // (la escena se reutiliza entre partidos)
    this.coverKey = data?.cover ?? null;
    // (21-11-2026) 2v2 contra bots (sin red): tú + aliado BOT contra dos rivales BOT
    const n2 = data?.net?.mode === '2v2';
    this.doubles = data?.mode === '2v2' || n2;
    setLane(this.doubles); // (19-11-2026) 2v2: cancha de DOBLES (pasillos incluidos)
    this.allyName = data?.allyName ?? 'Aliado';
    this.rival2Name = data?.rival2Name ?? 'Rival 2';
    // 2v2 contra bots: los personajes de la búsqueda (si no llegan, p. ej. desde otra pantalla, se sortean aquí)
    // (06-12-2026, usuario) 2v2 ONLINE: compañero = el otro humano; los 2 bots rivales salen de la sala (los mismos en los dos teléfonos)
    this.duo = n2 ? netDoublesSkinsFor(data!.net!.roomId, getProfile().skin, data!.net!.opponent.skin) : this.doubles ? data?.duo ?? doublesSkinsFor(getProfile().skin) : null;
    // (25-11-2026, usuario) 1v1 contra el bot con el modo desarrollo: el rival elegido al azar en la búsqueda
    const localSingles = !this.doubles && !data?.net;
    this.rivalPick = localSingles ? data?.rivalSkin ?? null : null;
    if (n2) {
      // 2v2 online: el compañero es el otro humano; los 2 rivales son bots con nombres que salen de la sala (iguales en los dos teléfonos)
      const [b1, b2] = botNamesFor(data!.net!.roomId);
      this.allyName = data!.net!.opponent.name;
      data!.botName = b1;
      this.rival2Name = b2;
      // (02-12-2026, usuario: "los bots no sabían qué hacer") contra DOS humanos coordinados los bots no pueden ser de nivel bajo: se usa el
      // MAYOR de los dos niveles y como mínimo DIFÍCIL (nivel 11; BotProfile). Siguen fallando de vez en cuando (error de BotAI por dificultad)
      data!.rivalLevel = Math.max(11, getProfile().level, data!.net!.opponent.level);
    }
    this.resetMatchDoubles();
    this.botName = data?.botName ?? 'Bot';
    // ambiente elegido en la búsqueda (su música ya suena desde el VS); revancha = sin dato = se sortea
    const picked = takePickedAmbiente();
    this.ambienteHint = data?.ambiente ?? picked;
    // partido en red (multijugador 1v1): sin `net` todo funciona exactamente como contra el BOT
    this.net = data?.net ?? null;
    // nivel del rival (lo elige el matchmaking y se mantiene en la revancha); sin él, uno cercano al tuyo
    this.rivalLevel = (this.evMap ? EVENTOS.rivalLevel : null) ?? data?.rivalLevel ?? rivalLevelFor(getProfile().level);
  }

  /** (paso 4) reinicio: EVENTOS: sin evento, efectos ni marcador del evento anterior. Antes, líneas de init (mismo orden, mismo lugar). */
  private resetMatchEventos() {
    this.ev = null;
    this.evFx = null;
    this.evHud = null;
    this.evServeKind = null;
  }
  private resetMatchSlowDash() {
    return this.slowCtl.resetMatchSlowDash();
  }

  /** (paso 4) reinicio: 2v2: sin aliado ni rivales del partido anterior (se crean en create). Antes, líneas de init (mismo orden, mismo lugar). */
  private resetMatchDoubles() {
    this.ally = null;
    this.rivalActors = [];
    this.rivalBrains = [];
  }

  create() {
    this.scheduleMenuArtFree();
    ensureShapeTex(this); // (02-12-2026, rendimiento) formas cacheadas de las partículas (disco, estrella, aros)
    // (02-12-2026, usuario) botón de PRUEBAS del nivel 9 (cambiar de personaje): al cerrarse el partido (fin, rendirse, salir) vuelve el
    // personaje con el que se pulsó JUGAR; si se cierra por el cambio de personaje (reinicio), no
    this.skinPicker = undefined; // (02-12-2026) la escena se reutiliza al reiniciar: el panel anterior ya no existe
    this.ui.reset(); // (paso 7) partido nuevo: sin pedidos de interfaz del anterior (actores nuevos)
    this.tutDirector.onCreate(); // (paso 6, B) niveles 8 y 9: lo que quedó del partido anterior (la escena se reutiliza)
    this.resistAura = null; // el escudo del partido anterior ya se destruyó con la escena
    this.comboBlockHeld = false;
    this.skinSwapping = false;
    // (cambio 934) la prueba del COMBO rival no pasa a la escena reiniciada salvo por tutFlags.rivalComboTest (la escena se reutiliza)
    this.rivalComboPicker = undefined;
    this.rivalComboTest = null;
    this.rivalComboArmed = false;
    this.rivalTestPending = false;
    this.events.once('shutdown', () => {
      if (!this.skinSwapping) restoreTutorialSkin();
    });
    registerNxoAnims(this); // (25-11-2026) animaciones de los personajes recién cargados (preload)
    this.hitDbg = devFlagOn('dev.hitDebug') ? new HitDebug(this, () => this.hitDbgActors(), () => this.ball.sprite) : null;
    // estado (la escena se reutiliza en revanchas)
    // (21-11-2026, usuario) el ambiente se resuelve YA (antes de crear nada) para que la cancha, la red y los personajes nazcan con su desplazamiento (COURT_SHIFT)
    const amb0 = resolveAmbiente(this, this.ambienteHint, this.doubles);
    if (amb0) this.ambienteHint = amb0.key;
    COURT_SHIFT.y = amb0?.courtDY ?? 0;
    this.events.once('shutdown', () => (COURT_SHIFT.y = 0));
    this.state.setPhase('intro', 'create');
    this.warmUpShaders(); // (21-11-2026) compila ya los efectos que se compilaban al primer uso (tirones de ~90 ms en el log online)
    this.missions = createMissionTracker(); // misiones de cero en cada partida
    this.missionShot = null;
    this.lastHitter = null;
    this.state.setBounces(0, 'create');
    this.smashArmed = false;
    this.netRivalArmed = false;
    this.smashGlow = { player: null, bot: null, mate: null };
    this.net2MateArmed = false; // (la escena se reutiliza: sin halos de una partida anterior)
    this.state.setServing(false, 'create');
    this.state.setFaults(0, 'create');
    this.serveHint = undefined;
    this.charging = false;
    this.charge = 0;
    this.chargeFull = false;
    this.paused = false;
    this.dialog = [];

    this.cameras.main.fadeIn(250, 0, 0, 0);
    // HUD/botones en su propia cámara: el zoom del partido no los mueve (view/uiCamera.ts)
    setupUiCamera(this);
    this.lobZoomK = 0;
    this.lobVignette = this.makeVignette();
    this.shot.dashHit = null;
    this.timing.clear();
    stopMotion(this.motion);
    this.dashRun = null;
    this.dashFx = new DashFx(this, DASH);
    this.hurDash = new DashFx(this, { ...DASH, ghostTint: HURRICANE_RUN_TINT });
    this.wallFx = new WallFx(this);
    this.simClock = 0;
    this.simRealAt = performance.now();
    this.contactClock = 0;
    this.perfectStreak = 0;
    this.timingRing = new TimingRing(this);
    this.ambientClock = new AmbientClock(this.time);
    this.drawCourt();
    // El ambiente nevado no cubre toda la altura útil de la pantalla: cualquier
    // hueco entre la imagen y los controles debe continuar el azul de la nieve,
    // nunca mostrar el fondo negro por defecto de la cámara.
    if (this.ambienteKey === 'ambiente-4') this.cameras.main.setBackgroundColor(footerColor(this.ambienteKey));
    // (08-12-2026) EVENTOS: la lava va sobre la cancha (bajo los personajes) y la ficha de RETOS
    if (this.evMap) {
      this.ev = new EventosRun(this.evMap);
      this.evFx = this.ev.lava ? new LavaFx(this) : null;
      this.evHud = new EventosHud(this, this.ev);
    }

    const mk = (look: typeof PLAYER_LOOK, view: 'front' | 'back', x: number, dir: number): Actor => ({
      ch: new Character(this, 0, 0, look, view, { inMatch: true }),
      x,
      y: LAT_C,
      dir,
      stun: 0,
      warp: 1,
      vanished: false,
    });
    this.player = mk(playerLook(getProfile().skin), 'back', COURT.left - 40, 1);
    // (09-12-2026) la escena se reutiliza (revancha, otro partido): la mascota y su sombra de la anterior ya se destruyeron
    this.pets = [];
    this.dogDef = null;
    // en red el rival se ve con SU personaje (el que llega en opponent.skin; respaldo: rivalLook); contra el BOT, como siempre
    this.bot = mk(this.rivalLk(), 'front', COURT.right + 40, -1);
    // (09-12-2026) tu mascota; (10-12-2026) online 1v1, también la del RIVAL (opponent.mascota). AJUSTES > OCULTAR MASCOTAS quita las dos. El bot no trae
    if (!getSettings().hidePetInMatch) {
      this.addPetFollow('player', getPlayer().equipped.mascota);
      this.addPetFollow('bot', this.vsOpp?.mascota);
    }
    // ESTILO DE COLOR del personaje (fx/CharColorFx.ts): el elegido en PERSONALIZACIÓN ('dev.charColor' lo fuerza)
    const charColor = devCharColor() ?? getProfile().color;
    if (charColor !== 'classic') applyCharColor(this.player.ch, charColor, getProfile().skin);
    // en red, el rival con SU estilo de color (llega en opponent.color; uno desconocido se ignora)
    // contra el bot: su CROMA del kit de esta partida (ai/botKit.ts)
    const rivalColor = this.vsOpp ? 'classic' : (this.botKit.color ?? 'classic'); // TEMPORAL: NXO usa sus colores originales en online 1v1
    if (rivalColor !== 'classic') applyCharColor(this.bot.ch, rivalColor, this.rivalSkin());
    // (la raqueta que sale volando con la ULTI usa el mismo estilo: loseRacket)
    this.colorStyle = { player: { id: charColor, skin: getProfile().skin }, bot: { id: rivalColor, skin: this.rivalSkin() } };
    // aura de la ZONA con los colores de tu ESTILO DE ZONA (domain/zoneSkins.ts); se crea ya con ellos (encenderla no rehace emisores)
    const myZone = zoneSkinOf(getPlayer() as PlayerState);
    this.aura = new HyperAura(this, this.player.ch, myZone.aura, myZone.auraPal);
    this.chargeRing = this.add
      .ellipse(0, 0, 120, 40, 0x6ec1ff, 0.25)
      .setStrokeStyle(5, 0xd6f0ff, 0.9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.chargeMeter = new ChargeMeter(this);
    this.chargeAura = new ChargeAura(this);
    this.chargeSparks = new ChargeSparks(this);
    this.rivalSparks = new ChargeSparks(this);
    this.rivalAura = new ChargeAura(this);
    this.rivalRing = this.add
      .ellipse(0, 0, 120, 40, 0x6ec1ff, 0.25)
      .setStrokeStyle(5, 0xd6f0ff, 0.9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.rivalRingGold = false;
    this.rivalChargeT = 0;
    this.rivalChargeSnd?.destroy(); // (la escena se reutiliza: sin el sonido de una partida anterior)
    this.rivalChargeSnd = null;
    // efectos de CARGA con sprites: el mío (Personalización; por defecto el de mi personaje) y el del rival en red
    const myFx = getProfile().charge;
    this.chargeKind = chargeFxReady(this, myFx) ? myFx : 'classic';
    this.chargeSprite = new ChargeSpriteFx(this);
    if (isSpriteCharge(this.chargeKind)) this.chargeSprite.use(this.chargeKind);
    // (el kit del bot se eligió en preload: randomBotKit)
    const rivalFx = this.vsOpp ? chargeFxOf(this.vsOpp.charge, this.vsOpp.skin) : this.botKit.charge;
    this.rivalChargeKind = chargeFxReady(this, rivalFx) ? rivalFx : 'classic';
    this.rivalChargeSprite = new ChargeSpriteFx(this);
    if (isSpriteCharge(this.rivalChargeKind)) this.rivalChargeSprite.use(this.rivalChargeKind);
    this.dizzy = this.makeDizzy();
    this.dizzyP = this.makeDizzy();
    this.ball = new Ball(this);
    this.ballHidden = false; // la escena se reutiliza: la pelota nueva parte visible
    // (03-12-2026, usuario) puede salir de la cancha a por la pelota abierta (1v1 y los dos rivales del 2v2)
    const botBounds = { xMin: B_X[0], xMax: B_X[1], yMin: Y_MIN - BOT_WIDE_RUN, yMax: Y_MAX + BOT_WIDE_RUN, wide: this.doubles };
    const prodTier = this.botProd ? BOT_PRODUCTION.tier : undefined;
    this.brain = new BotBrain(botBounds, profileForMatch(this.rivalLevel, prodTier, this.botProd ? botRankDef(this.botRank) : null));
    this.ai = this.brain.ai;
    // (21-11-2026) 2v2: el aliado (el otro personaje, de espaldas) y el 2.º rival (de frente), cada uno con su dibujo y su cerebro
    if (this.doubles) {
      const mySkin = getProfile().skin;
      const otherSkin = this.net2 ? this.net!.opponent.skin : this.duo?.ally ?? this.rivalSkin();
      this.ally = mk(playerLook(otherSkin), 'back', COURT.left - 40, 1);
      this.allyRemote = this.net2;
      this.net2Rem = [0, 1, 2].map(() => ({ interp: new RemoteInterp(100), last: null }));
      this.net2BotSend = [1, 2].map(() => ({ at: 0, x: 0, y: 0, moving: false }));
      const r2 = mk(lookForSkin(this.rival2Skin(), 'front', mySkin), 'front', COURT.right + 40, -1);
      this.rivalActors = [this.bot, r2];
      this.rivalBrains = [this.brain, new BotBrain(botBounds, profileForMatch(this.rivalLevel, prodTier))];
      this.ally.y = LAT_C - 70;
      r2.y = LAT_C + 70;
      this.allyBrain = new BotBrain({ xMin: P_X[0], xMax: P_X[1], yMin: Y_MIN, yMax: Y_MAX, wide: true }, profileForMatch(Math.max(1, getProfile().level), prodTier));
      this.allyBrain.noErrors = this.intro2v2;
      // (23-11-2026, usuario) contra bots, los tres bots usan sus habilidades en cuanto pueden (BotBrain.eager: recargas del jugador)
      if (!this.net) for (const b of [...this.rivalBrains, this.allyBrain]) b.eager = true;
    }
    // (05-12-2026, usuario) BOT PRODUCCIÓN: todos los bots del partido (rival / rivales y aliado) con habilidades en cuanto pueden y todos los golpes
    if (this.botProd) for (const b of new Set([this.brain, ...this.rivalBrains, ...(this.doubles && this.allyBrain ? [this.allyBrain] : [])])) {
      b.eager = BOT_PRODUCTION.eager;
      b.production = true;
    }
    // (03-12-2026, usuario) partidos cortos (a 4 puntos) solo en el tutorial hasta el nivel 11: desde el 12, partidos completos (antes hasta el 15)
    const shortMatch = (!isDevMode() && !this.net && !this.doubles && getPlayer().level <= 11) || this.intro2v2;
    // (08-12-2026, usuario) EVENTOS: un TIEBREAK (domain/eventosConfig.ts)
    this.score = this.evMap ? new Score(true, false, EVENTOS.tiebreak) : new Score(shortMatch, this.intro2v2);
    this.score.freeFrom = this.tut.guidedPointCount(); // (26-11-2026, usuario) el 2-2 de saques empieza tras los puntos guiados
    // (25-11-2026, usuario) quién saca el 1.er punto guiado, ya para la entrada caminando: nivel 1 = el bot (tú entras desde la izquierda hasta la
    // parte izquierda de la cancha, donde recibes); nivel 2 = tú. startPoint lo vuelve a fijar en cada punto
    if (this.guide === 'first') this.score.fixedServer = 1;
    else if (this.guide === 'spin') this.score.fixedServer = 0;
    this.zone = new ZoneTracker();
    this.zoneLevels = {
      player: { ...getProfile().zoneStats },
      bot: { ...(this.vsOpp?.zoneStats ?? emptyZoneStats()) },
    };
    // PASIVA del personaje elegido (AGILIDAD de Nxo, PRECISIÓN de Mai): velocidad y alcance, o menos desvío en golpes y saque
    const passive = getProfile().passive;
    this.passiveAgility = passive.id === 'agility' ? passive.value : 0;
    this.passivePrecision = passive.id === 'precision' ? passive.value : 0;
    this.passiveStrength = passive.id === 'strength' ? passive.value : 0;
    this.passiveSpin = passive.id === 'spin' ? passive.value : 0;
    // (26-11-2026, usuario) RESISTENCIA: el DEFENSIVO se recarga 0,5 s antes y los aturdimientos que recibes duran menos (x0,75: 2 s -> 1,5 s)
    this.passiveResistOn = passive.id === 'resistance';
    this.zoneFx = { player: new ZoneFx(this), bot: new ZoneFx(this) };
    // ESTILO DE ZONA (Tienda, domain/zoneSkins.ts): el tuyo; el bot y el rival online, la Eléctrica de siempre
    // el rival online, con SU estilo de Zona (llega en opponent.zone; uno desconocido = Eléctrica)
    const rz = this.vsOpp?.zone;
    this.zoneLook = { player: zoneSkinOf(getPlayer() as PlayerState), bot: rz && isZoneSkin(rz) ? ZONE_SKINS[rz] : ZONE_SKINS.electric };
    this.zoneFx.bot!.setLook(this.zoneLook.bot);
    this.zoneFx.player!.setLook(this.zoneLook.player);
    // en red: el host saca los juegos pares; el invitado ve al host como 'bot' (saca los impares desde su lado)
    if (this.net && !this.net2) this.score.serverOffset = this.net.servesFirst ? 0 : 1; // 2v2 online: el equipo humano saca los juegos pares en los dos teléfonos

    this.createHud();
    this.joy = new Joystick(this);
    const d = ABILITIES.dash;
    const s = ABILITIES.smash;
    this.dashBtn = new AbilityButton(this, 0, 0, 54, Math.max(1, DASH_COOLDOWN - (this.passiveResistOn ? RESIST_PASSIVE.dashFaster : 0)), d.color, d.colorDark, d.icon, 'DEFENSIVO', () => this.tut.markPower(this.dashPress())); // (27-11-2026) nivel 6, P1: cuenta si lo usaste
    // (08-12-2026, usuario) pulsado mientras recarga: sin texto (la recarga ya se ve en el botón). Antes salía RECARGANDO, también al
    // volver a tocarlo justo después de usarlo
    this.smashBtn = new AbilityButton(this, 0, 0, 64, SMASH_COOLDOWN, s.color, s.colorDark, s.icon, 'ESPECIAL', () =>
      this.tut.guidedPowerPress() ?? (this.tut.ultiGateOpen() && this.tut.markPower(this.smashBtn.inferno ? this.armInferno() : this.activateSmash())),
    );
    // solo DEFENSIVO / ESPECIAL (sin el nombre del poder); en nivel máximo, sin textos
    // (02-12-2026, usuario) y en el tutorial desde que sale la barra del COMBO (nivel 9): sin los textos DEFENSIVO / ESPECIAL
    if (getProfile().level >= MAX_LEVEL || (this.tutorial && this.comboOn())) {
      this.dashBtn.hideTexts();
      this.smashBtn.hideTexts();
    }
    // (21-11-2026, usuario) el botón DEFENSIVO lleva SIEMPRE su arte (el corredor), sea cual sea el poder equipado (antes cambiaba al icono de la SOMBRA,
    // el DESTELLO…). El poder equipado sigue siendo el que se activa.
    // (09-12-2026, usuario) ahora con el botón de SU poder (btn-def-<id>); el DASH y el de la mascota, el de siempre
    const defId = getProfile().defensive;
    const defKey = defButtonKey(defId);
    this.dashBtn.setArt(defKey && this.textures.exists(defKey) ? defKey : BUTTON_ART.dash.key);
    this.smashEl = getProfile().smash;
    this.smashFlightEl = 'fire';
    this.netRivalSmashEl = 'fire';
    // botón SMASH con el arte y el aro del poder elegido (el fuego conserva el de siempre)
    this.smashBtn.setArt(elementTexture(this, BUTTON_ART.smash.key, this.smashEl) ?? BUTTON_ART.smash.key);
    this.smashBtn.setArmedColor(SMASH_LOOK[this.smashEl].ring);
    this.surrenderBtn = this.makeSurrenderIcon();
    this.autoPlay = false;
    this.autoBtn = this.makeAutoButton();
    this.skinBtn = this.makeSkinSwapButton(); // (02-12-2026, usuario) PRUEBAS: solo en el nivel 9 del tutorial (grupo 'tests' del árbitro)
    this.rivalComboBtn = this.makeRivalComboButton(); // (cambio 931) PRUEBA: el rival usa un COMBO
    // (24-11-2026, usuario) en el tutorial no hay rendirse (ni AUTO): se juega hasta el final; si se cierra la app, se juega de nuevo
    // (paso 7, C) estado base de RENDIRSE y AUTO por el árbitro
    this.ui.set('base', { surrender: !this.tutorial, auto: !this.guide && !this.tutorial });
    this.coach?.destroy();
    this.coach = new MatchCoach({
      scene: this,
      setPaused: (on) => {
        this.paused = on;
        this.time.paused = on;
        this.joy.release();
        this.joy.enabled = !on;
      },
      setAuto: (on) => {
        this.autoPlay = on;
        if (!on) stopMotion(this.motion);
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.coach.destroy());
    this.stunFog = new StunFog(this, () => this.player.ch); // niebla del aturdido (solo el jugador la ve; su personaje queda nítido)
    // (16-11-2026, usuario) botones de PRUEBA de la ULTI y del DUELO RED OCULTOS (queda solo AUTO); para volver a usarlos, quitar el setVisible(false)
    // (paso 7, C) los botones de PRUEBA van en el grupo 'tests' del árbitro: el de personaje y el de COMBO del rival solo en el nivel 9; estos tres, ocultos
    this.testBtn = this.makeTestButton(); // PRUEBA: ULTI + ESPECIAL → ¡A LAS ESTRELLAS! (solo contra el bot)
    this.skyMeBtn = this.makeSkyMeButton(); // (21-11-2026) PRUEBA: ¡A LAS ESTRELLAS! que te llega a TI (ULTI + ESPECIAL del rival) (25-11-2026, usuario) quitada de todas las partidas
    this.duelTestBtn = this.makeDuelTestButton(); // PRUEBA: entrar al DUELO RED (solo contra el bot)
    // solo los emotes desbloqueados (premios del Pase de Batalla); sin ninguno no hay botón
    const emoteSkin = getProfile().skin;
    this.emotes = new Emotes(this, () => this.headPos(this.player), equippedEmotes(getPlayer(), emoteSkin));
    this.emotes.setSkins(emoteSkin, this.vsOpp?.skin ?? this.rivalSkin());
    this.emotes.canSend = () => !this.cineLock && !this.remateCine && !this.botRemate && !this.netRemoteCine
      && !this.dashRun && !this.shot.dashHit && !this.shadowRun && !this.slowmoActive && !this.flashCineActive && !this.dogDef;
    // en red: tus emotes también los ve el rival; el aura del SMASH armado del rival; sin restos de una partida anterior
    this.shot.netHit = {};
    this.netLastState = null;
    this.netInterp.clear(); // sin estados del rival de una partida anterior
    this.netPlaced = false;
    this.netPlacedAt = 0;
    this.netPtOff = false;
    this.netStopRepeat = false;
    this.netSnap = null;
    this.netPrevSmp = null;
    this.netRtt = 0;
    this.netPingAt = 0;
    this.netLastMsgAt = performance.now();
    this.netWeak = null;
    this.netBotLockUntil = 0;
    this.netRemoteCine = false;
    this.apoc?.destroy();
    this.apoc = null;
    this.apocVictim = null;
    this.netFlashSwing = undefined;
    this.flashCineActive = false;
    this.duel = null;
    this.duelUsed = false;
    this.duelDefend = null;
    this.releaseDuelActors();
    this.duelLungeRoll = null;
    this.netDeferred = [];
    this.slowCam = 0;
    this.slowCamX = 0;
    this.slowCamHold = false;
    this.slowmoActive = false;
    this.netCineSeen = false;
    this.fluSkip = false;
    // aura de llamas del rival: en estado ZONA (zoneRender), también contra el BOT
    this.botAura = new HyperAura(this, this.bot.ch, this.zoneLook.bot.aura, this.zoneLook.bot.auraPal);
    if (this.net) {
      this.emotes.onSend = (emote) => this.net?.sendAction('emote', { kind: emote.kind, skin: emote.skin });
    }

    // controles de saque: raqueta dorada = normal, pelota girando violeta = con efecto
    this.serveCtl = new ServeController();
    this.serveAI = new ServeAI();
    this.botServeFaults = 0;
    this.botServeFaultPlanned = false;
    this.serveLet = false;
    // (21-11-2026, usuario) tamaños como las habilidades: saque DIRECTO como el ESPECIAL (un poco más grande), saque de EFECTO como el DEFENSIVO
    this.serveNormalBtn = new ServeButton(this, 0, 0, 70, 'serveRacket', 0xffb020, 0xc46a00, () => this.onServeButton('normal'));
    this.serveSpinBtn = new ServeButton(this, 0, 0, 56, 'serveSpin', 0x8a6bff, 0x4a35b8, () => this.onServeButton('spin'));
    this.serveNormalBtn.setArt(BUTTON_ART.serve.key);
    this.serveSpinBtn.setArt(BUTTON_ART.spin.key);
    this.serveNormalBtn.show(false);
    this.serveSpinBtn.show(false);
    // (paso 7, B) el saque es el estado base de los botones (se enlaza al árbitro tras layout)
    this.ui.set('serve', { serveNormal: false, serveSpin: false });
    this.serveAim = this.add.graphics().setDepth(0.8).setVisible(false);
    // globo: indicador de caída sobre el suelo + estado del SMASH potenciado
    this.lob = new LobTracker();
    this.lobMarker = new LobMarker(this);
    this.superArmed = false;
    this.pointStats = { me: 0, ally: 0, r1: 0, r2: 0 };
    this.lastActorBySide = {};
    this.botRemateGame = -1; // la escena se reutiliza: el remate del bot vuelve a estar disponible (desde el 2.º juego)
    this.smoke = new SmokeTrail(this);
    this.elementFx = new SmashElementFx(this);
    this.dropZeroFx = new DropZeroFx(this);
    this.cine = new SmashCinematic(this);
    // INFERNO DRIVE: la carga empieza en 0 en cada partido
    this.inferno = new InfernoDrive();
    if (this.guide === 'l8') {
      // (27-11-2026, usuario) nivel 8: empieza perdiendo (entras en ZONA). (29-11-2026, usuario) 0-2 (antes 0-3): en la DESCONCENTRACIÓN se puede fallar
      this.score.points = [0, 2];
      this.score.freeFrom = 4;
      this.zone.won = { player: 0, bot: 2 };
      this.zone.game = { player: 0, bot: 2 };
      // (29-11-2026) la escena se reutiliza (REINTENTAR): las explicaciones del nivel 8 vuelven a salir
      this.tutDirector.onCreateL8();
    }
    if (this.guide === 'l6') {
      // (27-11-2026, usuario) nivel 6: el partido empieza 2-2 y tu ULTI ya lleva 2 de 3 cargas (el ESPECIAL suma para la ULTI)
      // (27-11-2026, usuario) empieza 0-0 (antes 2-2: con las ULTIS los puntos no alcanzaban); la ULTI ya con 2 de 3: el punto del P1 la carga
      this.inferno.charge = 2;
      this.smashBtn.setMeter(2, INFERNO.pointsToCharge);
    }
    this.ghosts = new GhostTrail(this);
    this.fire = new InfernoFire(this);
    this.energyCine = new EnergyCineFx(this); // (17-11-2026) ULTI LEGENDARIA
    this.energyImpact = new EnergyImpactFx(this);
    this.tornado = new TornadoFx(this);
    this.tornadoImg = undefined; // la escena se reutiliza: la imagen del tornado de la partida anterior ya está destruida (no se ve); se crea de nuevo al usarla
    this.windSphere = new WindSphereFx(this);
    this.legend = null;
    this.legendFade = false;
    this.legendTodo = [];
    this.legendDropHitUntil = 0;
    this.legendStunShownAt = 0;
    this.shot.infernoEl = 'fire';
    this.netRivalInferno = null;
    this.infernoPending = false;
    this.shot.infernoFlight = false;
    this.ultiOwner = null;
    this.ultiVictim = null;
    this.ultiLanded = false;
    // anillo de carga de la ULTI: solo si ya la tienes (nivel; domain/unlocks.ts)
    if (this.unlocked('ulti')) this.smashBtn.setMeter(0, INFERNO.pointsToCharge);
    // ZONA bloqueada por nivel: tú nunca entras; en red, el rival según SU nivel (los dos teléfonos deciden igual)
    this.zone.locked.player = !this.unlocked('zone');
    // (26-11-2026, usuario) contra BOTS: el rival tampoco entra en ZONA hasta que TÚ la desbloquees
    this.zone.locked.bot = this.vsOpp ? !isUnlocked('zone', this.vsOpp.level) : !this.unlocked('zone');
    if (this.tutorial && getPlayer().level === 8) this.zone.locked.bot = true; // (02-12-2026, usuario) tutorial, nivel 8: el rival nunca entra en ZONA
    this.serveTag = new ServeTurnTag(this, this.botName);
    this.emotes.serveEmoteY = (x, y) => this.serveTag.emoteY(x, y);
    this.shot.superFlight = false;
    this.serveClockText = this.add.text(0, 0, '', textStyle(40, '#ffd23f')).setOrigin(0.5).setScrollFactor(0).setDepth(5500).setVisible(false);
    this.serveCountdown = createServeCountdown(this);
    this.rallyCountdown = createServeCountdown(this, (n) => {
      const label = n === 0 ? 'DESCONCENTRACIÓN' : n <= RALLY_LIMIT.dangerAt ? 'ÚLTIMOS SEGUNDOS' : 'CIERRE DEL PUNTO';
      return `00:${String(n).padStart(2, '0')} · ${label}`;
    });
    this.rallyOutMarkPending = false;
    this.rallyDanger = undefined;
    this.resetRallyClock();
    this.serveClock = 0;
    this.serveNetLoss = false;

    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,Q,E,J,K') as Record<string, Phaser.Input.Keyboard.Key>;
      // al sacar, E/K = saque normal y Q/J = saque con efecto; el resto del tiempo, SMASH y DASH
      kb.on('keydown-Q', () => (this.serveUiOn() ? this.serveSpinBtn.press() : this.dashBtn.tryActivate()));
      kb.on('keydown-J', () => (this.serveUiOn() ? this.serveSpinBtn.press() : this.dashBtn.tryActivate()));
      kb.on('keydown-E', () => (this.serveUiOn() ? this.serveNormalBtn.press() : this.smashBtn.tryActivate()));
      kb.on('keydown-K', () => (this.serveUiOn() ? this.serveNormalBtn.press() : this.smashBtn.tryActivate()));
      const onHitKey = (e?: KeyboardEvent) => {
        if (e?.repeat) return;
        this.hitTap(e?.timeStamp);
      };
      kb.on('keydown-SPACE', onHitKey);
      kb.on('keydown-L', onHitKey);
    }
    // Toque en la mitad derecha = tiro cargado. Prioridad baja: si el toque cae sobre
    // un botón (SMASH, DASH, rendirse...) gana el botón y aquí no se hace nada.
    const onTap = (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.comboPause) {
        this.beginComboGesture(p);
        return;
      }
      if (over.length > 0) return;
      if (p.x < this.scale.width * 0.55) return; // la izquierda es del joystick
      // al sacar, la mitad derecha = saque normal (1er toque lanza la pelota, 2º golpea)
      if (this.serveUiOn()) {
        this.onServeButton('normal', true);
        return;
      }
      this.hitTap(p.event?.timeStamp, p);
    };
    this.input.on('pointerdown', onTap);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.moveComboGesture(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.endComboGesture(p));

    this.layout();
    this.bindUi(); // (paso 7) desde aquí el árbitro decide marcador, controles, franja, barra del COMBO y pruebas
    const onResize = () => this.layout();
    this.scale.on('resize', onResize);
    // soundtrack del ambiente (fx/matchMusic.ts): si ya suena desde el VS sigue sin cortarse; si no (revancha), arranca.
    // Suena en bucle también bajo la pantalla de resultados y se libera al salir del partido.
    stopIntroMusic(this); // (por si se entra al partido sin pasar por la búsqueda)
    playMatchMusic(this, this.ambienteKey, this.net?.roomId); // (26-11-2026) online: la misma canción en todos los teléfonos
    // (09-12-2026) medidor de la partida (fx/matchProbe.ts): solo con localStorage.matchPerf = '1' (o ?perf); si no, no hace nada
    if (matchPerfEnabled()) {
      const probe = new MatchProbe(this);
      probe.install(MATCH_PROBE_METHODS);
      this.events.once('shutdown', () => probe.destroy());
    }
    this.events.once('shutdown', () => {
      this.clearComboPause();
      this.clearRemoteComboPause();
      stopMatchMusic(this);
      this.scale.off('resize', onResize);
      this.input.off('pointerdown', onTap);
      this.input.removeAllListeners('pointermove');
      this.input.removeAllListeners('pointerup');
      this.input.keyboard?.removeAllListeners();
    });

    this.updateHud();
    this.placeForServe();
    this.renderActors();
    // botones correctos desde el principio: si saca el jugador, solo los de saque (no DASH/SMASH)
    this.setServeUi(this.meServes);
    // presentación (≤ 2 s): mapa de lejos que se acerca, oscurecido, "INICIO" (fx/matchIntro.ts)
    if (this.net) this.netSetup();
    else {
      this.releaseCover();
      this.entranceWalk(); // entrada: los dos llegan caminando a su sitio mientras la cámara se acerca
      // (04-12-2026, usuario) 2v2 del nivel 11: marcador, joystick y botones siguen ocultos durante su aviso (show2v2Intro)
      // (04-12-2026, usuario) nivel 12, primer partido completo: aviso A 2 JUEGOS (showFullMatchIntro), también sin HUD
      const fullIntro = this.needsFullMatchIntro();
      playMatchIntro(this, footerColor(this.ambienteKey), (showHud) => {
        const firstPoint = () => {
          this.startPoint();
          this.launchBird();
        };
        if (this.intro2v2) this.show2v2Intro(showHud, firstPoint);
        else if (fullIntro) this.showFullMatchIntro(showHud, firstPoint);
        else firstPoint();
      }, { holdHud: this.intro2v2 || fullIntro });
    }
  }

  /** entrada al empezar el partido en curso (los personajes caminan hacia su sitio) */
  entering = false;
  /** Partido 2v2 del tutorial de nivel 11. */
  intro2v2 = false;
  /** (paso 6) los avisos por nivel del jugador en partidos sin guía (2v2 del nivel 11, A 2 JUEGOS del nivel 12) */
  private readonly levelIntros = new LevelIntros(this);
  private show2v2Intro(showHud: (ms: number) => void, onDone: () => void) {
    return this.levelIntros.show2v2Intro(showHud, onDone);
  }
  private needsFullMatchIntro() {
    return this.levelIntros.needsFullMatchIntro();
  }
  private showFullMatchIntro(showHud: (ms: number) => void, onDone: () => void) {
    return this.levelIntros.showFullMatchIntro(showHud, onDone);
  }

  /** pelota oculta durante la presentación del partido (nadie la tiene hasta tener el control) */
  private ballHidden = false;
  /** (cambio 985) vuela el golpe final del APOCALIPSIS: al terminar, la pelota se deja a la vista */
  private apocBallWatch = false;
  // (paso 6) vive en match/powers/SkyCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  get skyBallHidden() {
    return this.skyCtl.skyBallHidden;
  }
  set skyBallHidden(v: SkyCtl['skyBallHidden']) {
    this.skyCtl.skyBallHidden = v;
  }

  /**
   * ENTRADA: al empezar el partido los dos llegan CAMINANDO a su posición de saque mientras la cámara se acerca (intro):
   * el rival entra desde la izquierda de la pantalla y tú desde la derecha. En red, el rival real hace su propia entrada
   * (llega por sus estados); aquí solo se le pone el clip de caminar.
   */
  entranceWalk() {
    const delay = INTRO.holdMs;
    // (04-12-2026, usuario) 2v2 del nivel 11: entran desde el borde (más camino, mismo ritmo): siguen caminando mientras
    // la cámara se aleja para el aviso de la cancha (show2v2Intro)
    const from = this.intro2v2 ? 1 : ENTRANCE_FROM;
    const ms = Math.round((INTRO.zoomMs * from) / ENTRANCE_FROM);
    this.entering = true;
    this.ui.set('intro', { joystick: false }); // (cambio 834, usuario) sin joystick hasta que los dos terminan de caminar
    this.time.delayedCall(delay + ms + 60, () => {
      this.entering = false;
      this.ui.release('intro'); // (paso 7, B) si la guía (nivel 8) lo oculta, sigue oculto
      // (red) termina la entrada: el rival real sigue desde su sitio de saque, donde la dejó la caminata local
      if (this.net) this.netAnchor(this.bot.x, this.bot.y);
    });
    const walk = (a: Actor, dir: 1 | -1) => {
      const ty = a.y;
      // desde el borde de su lado (dentro de los límites laterales: el movimiento del jugador no lo recorta)
      // (14-11-2026) no desde el borde: desde el 60 % del camino, a ritmo CONSTANTE. Con la caminata lenta de entrada
      // (walk-intro) avanzaba demasiado rápido para lo que pisan los pies; el tiempo de la entrada no cambia
      const edge = dir > 0 ? Y_MIN : Y_MAX; // dir +1 = entra hacia la derecha (viene de la izquierda)
      a.y = ty + (edge - ty) * from;
      this.time.delayedCall(delay, () => {
        if (!this.sys.isActive() || !a.ch?.active) return;
        a.ch.walkFor(ms + 200);
        a.ch.setMoving(true, dir, 0.5);
        this.tweens.add({
          targets: a,
          y: ty,
          duration: ms,
          ease: 'Linear',
          // al llegar: directo al reposo (con ritmo explícito no hace la frenada de carrera)
          onComplete: () => a.ch.setMoving(false, 0, 0),
        });
      });
    };
    // (25-11-2026, usuario) nivel 1 (guía 'first'): tu personaje entra desde la IZQUIERDA (empieza a la izquierda y va a la derecha)
    walk(this.player, this.guide === 'first' ? 1 : -1);
    // en red también se camina AQUÍ: los dos teléfonos empiezan la entrada en momentos algo distintos y sus estados
    // hacían saltar al rival entre el borde y su saque. Durante la entrada no se usan sus estados (onState / netBotTick)
    walk(this.bot, 1);
    // (19-11-2026, usuario) 2v2: cada pareja entra por los DOS lados: tu compañero desde la IZQUIERDA (tú desde la derecha) y el 2.º rival
    // desde la DERECHA (el 1.º desde la izquierda). En el 2v2 online cada teléfono se ve a sí mismo entrando por la derecha
    if (this.doubles && this.ally) {
      walk(this.ally, 1);
      const o2 = this.otherRival();
      if (o2) walk(o2, -1);
    }
  }

  /** Viñeta (bordes oscuros que se desvanecen hacia el centro) para la toma especial del remate. */
  private makeVignette() {
    const g = this.add.graphics().setScrollFactor(0).setDepth(4900).setVisible(false).setAlpha(0);
    const draw = () => {
      const W = this.scale.width;
      const H = this.scale.height;
      const c = 0x02060f;
      const bh = H * 0.24;
      const bw = W * 0.2;
      g.clear();
      g.fillGradientStyle(c, c, c, c, 1, 1, 0, 0).fillRect(0, 0, W, bh);
      g.fillGradientStyle(c, c, c, c, 0, 0, 1, 1).fillRect(0, H - bh, W, bh);
      g.fillGradientStyle(c, c, c, c, 1, 0, 1, 0).fillRect(0, 0, bw, H);
      g.fillGradientStyle(c, c, c, c, 0, 1, 0, 1).fillRect(W - bw, 0, bw, H);
    };
    draw();
    this.scale.on('resize', draw);
    this.events.once('shutdown', () => this.scale.off('resize', draw));
    return g;
  }

  // ---------------------------------------------------------------- layout
  /** color de la franja de detrás de los controles: azul de siempre, o el pie del ambiente oscurecido si tiene uno propio */
  private ctrlCol() {
    const f = footerColor(this.ambienteKey);
    return f === SHARED_FOOTER ? 0x07152f : footerDark(f, this.ambienteKey === 'ambiente-1' ? 0.72 : 0.45);
  }
  private layout() {
    const W = this.scale.width;
    const H = this.scale.height;
    if (!this.controlsBackdrop) this.controlsBackdrop = this.add.graphics().setScrollFactor(0).setDepth(4900);
    const footerH = Math.min(360, H * 0.3);
    this.controlsBackdrop.clear();
    if (ambienteCoversControls(this.ambienteKey)) {
      // Los ambientes con lienzo extendido ya pintan el suelo detrás del joystick y los botones.
      this.ui.set('layout', { backdrop: false }); // (paso 7, C)
    } else {
      this.ui.set('layout', { backdrop: true });
      // (22-11-2026, usuario) del color del pie del ambiente, oscurecido (en el 2v2, verde como el pasto; en los demás, el azul de siempre)
      this.controlsBackdrop
        .fillGradientStyle(this.ctrlCol(), this.ctrlCol(), this.ctrlCol(), this.ctrlCol(), 0, 0, 0.84, 0.84)
        .fillRect(0, H - footerH, W, footerH);
    }
    // el mundo mide VIEW.W x VIEW.H: se centra en horizontal y el espacio extra queda abajo (controles)
    this.baseScrollX = (VIEW.W - W) / 2;
    this.cameras.main.setScroll(this.baseScrollX, 0).setZoom(VIEW.CAM_ZOOM);
    this.hud.setPosition(W / 2, 12);
    this.joy.layout();
    // Pequeño despeje respecto de la barra del Combo, sin cambiar la distribución de controles.
    this.smashBtn.setPosition(W - 110, H - 231);
    this.dashBtn.setPosition(W - 250, H - 121);
    this.comboHud.layout(W, H);
    this.surrenderBtn.setPosition(W - 46, 150);
    this.emotes.setPosition(W - 46, 226);
    this.autoBtn.setPosition(W - 46, 302); // AUTO, bajo el botón de emojis
    this.skinBtn.setPosition(W - 46, 302); // (02-12-2026) cambio de personaje (nivel 9, donde va AUTO: en el tutorial AUTO no se ve)
    this.rivalComboBtn.setPosition(W - 46, 386); // (cambio 931) bajo el de personajes
    this.testBtn.setPosition(W - 46, 374); // PRUEBA, bajo AUTO
    this.evHud?.setPosition(74, 150); // (08-12-2026) EVENTOS: RETOS n/m, frente a Rendirse
    this.skyMeBtn.setPosition(W - 46, 374); // PRUEBA ¡A LAS ESTRELLAS! recibido, bajo AUTO (el de arriba está oculto)
    this.duelTestBtn.setPosition(W - 46, 440); // PRUEBA DUELO RED, bajo el de la ULTI
    this.serveNormalBtn.setPosition(W - 110, H - 225);
    this.serveSpinBtn.setPosition(W - 250, H - 115);
    this.serveClockText.setPosition(W / 2, 200);
  }

  // ---------------------------------------------------------------- PRUEBA (botón bajo AUTO, solo contra el bot)
  /**
   * Botón de PRUEBA (matraz, bajo AUTO): simula "ULTI + ESPECIAL" para ver ¡A LAS ESTRELLAS! sin tener que lograrlo
   * jugando. No aparece en partidos online.
   */
  private makeTestButton() {
    const R = 26;
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0x6a2a9a).fillCircle(0, 5, R);
    g.fillStyle(0x9b5cff).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -11, 30, 10);
    // matraz de laboratorio (icono de "prueba")
    g.fillStyle(0xffffff, 1).fillRect(-4, -14, 8, 9);
    g.fillStyle(0xffffff, 1).fillTriangle(-4, -6, 4, -6, 13, 12).fillTriangle(-4, -6, -13, 12, 13, 12);
    g.fillStyle(0x46e8a0, 1).fillTriangle(-9, 5, 9, 5, 12, 11).fillTriangle(-9, 5, -12, 11, 12, 11);
    g.lineStyle(2, C.outline, 1).strokeRect(-4, -14, 8, 9);
    c.add(g);
    c.setSize(R * 2 + 14, R * 2 + 14).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      this.devSkyTest();
    });
    if (this.net) c.setVisible(false); // en red rompería la sincronía con el otro teléfono
    return c;
  }
  private makeDuelTestButton(...a: Parameters<DuelCtl['makeDuelTestButton']>): ReturnType<DuelCtl['makeDuelTestButton']> {
    return this.duelCtl.makeDuelTestButton(...a);
  }

  /**
   * PRUEBA de ¡A LAS ESTRELLAS!: 1) el rival recibe tu ULTI (impacto, aturdido sin raqueta, raqueta al suelo);
   * 2) ~1,3 s después le mandas tu ESPECIAL directo → sale volando al cielo y es tu punto.
   */
  private devSkyTest() {
    if (this.net || this.phase === 'over' || this.phase === 'intro' || this.cineLock || this.duel) return;
    const bt = this.bot;
    const pl = this.player;
    // punto en juego (aunque estuviera en el saque)
    this.endRemate();
    this.state.setPhase('rally', 'devSkyTest');
    this.state.setServing(false, 'devSkyTest');
    this.serveCtl.state = 'SERVE_RESULT';
    this.serveClock = 0;
    this.serveCountdown.hide();
    this.board?.setInfo(null);
    this.setServeUi(false);
    // 1) ULTI recibida por el rival
    const feet = project(bt.x, bt.y);
    powerImpactFx(this, 'inferno', feet.sx, feet.sy - 40 * feet.s, feet.s, this.shot.infernoEl);
    bt.stun = 2.6; // quieto hasta que llegue el ESPECIAL
    bt.ch.impactStun('inferno', 2600, false);
    this.ultiStunOn(bt, 2600);
    this.loseRacket(bt);
    const h = this.headPos(bt);
    this.popText(h.x, h.y - 10, 'PRUEBA: ULTI', '#c9a4ff', 26);
    // 2) tu ESPECIAL directo al rival
    this.time.delayedCall(1300, () => {
      if (this.phase !== 'rally' || !bt.racket || bt.launched) return;
      const s = this.ball.s;
      s.x = pl.x + 20;
      s.y = pl.y;
      s.z = 60;
      this.lastHitter = 'player';
      this.state.setBounces(0, 'devSkyTest');
      this.shot.infernoFlight = false;
      this.setSmashFlight(this.smashEl);
      this.ball.setPower(true);
      this.ball.setKind('normal', true);
      aimShot(s, bt.x + 40, bt.y, SHOT_SPEED * 1.6, 20);
      pl.ch.swing(true);
      const hp = this.headPos(pl);
      this.popText(hp.x, hp.y - 10, 'PRUEBA: ESPECIAL', '#c9a4ff', 26);
    });
  }

  /**
   * (21-11-2026, usuario) Botón de PRUEBA bajo AUTO (estrella roja): ¡A LAS ESTRELLAS! RECIBIDO: el rival te manda su ULTI y luego su ESPECIAL,
   * para ver cómo se ve cuando le llega al JUGADOR. Solo contra el bot (en red rompería la sincronía).
   */
  private makeSkyMeButton() {
    const R = 26;
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0x8a1f2a).fillCircle(0, 5, R);
    g.fillStyle(0xff4f5e).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -11, 30, 10);
    // estrella (icono de ¡A LAS ESTRELLAS!)
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 6 : 14;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r + 1 });
    }
    g.fillStyle(0xffffff, 1).fillPoints(pts, true);
    g.lineStyle(2, C.outline, 1).strokePoints(pts, true);
    c.add(g);
    c.setSize(R * 2 + 14, R * 2 + 14).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      this.devSkyMeTest();
    });
    if (this.net) c.setVisible(false);
    return c;
  }

  /** PRUEBA: 1) TÚ recibes la ULTI del rival (impacto, aturdido sin raqueta); 2) ~1,3 s después su ESPECIAL directo a ti → ¡A LAS ESTRELLAS! */
  private devSkyMeTest() {
    if (this.net || this.phase === 'over' || this.phase === 'intro' || this.cineLock || this.duel) return;
    const bt = this.bot;
    const pl = this.player;
    this.endRemate();
    this.state.setPhase('rally', 'devSkyMeTest');
    this.state.setServing(false, 'devSkyMeTest');
    this.serveCtl.state = 'SERVE_RESULT';
    this.serveClock = 0;
    this.serveCountdown.hide();
    this.board?.setInfo(null);
    this.setServeUi(false);
    // 1) ULTI recibida por TI
    const feet = project(pl.x, pl.y);
    powerImpactFx(this, 'inferno', feet.sx, feet.sy - 40 * feet.s, feet.s, this.shot.infernoEl);
    pl.stun = 2.6; // quieto hasta que llegue su ESPECIAL
    pl.ch.impactStun('inferno', 2600, false);
    this.ultiStunOn(pl, 2600);
    this.loseRacket(pl);
    const h = this.headPos(pl);
    this.popText(h.x, h.y - 10, 'PRUEBA: ULTI DEL RIVAL', '#ff9aa4', 24);
    // 2) su ESPECIAL directo a ti (al llegarte sin raqueta, sales volando)
    this.time.delayedCall(1300, () => {
      if (this.phase !== 'rally' || !pl.racket || pl.launched) return;
      const s = this.ball.s;
      s.x = bt.x - 20;
      s.y = bt.y;
      s.z = 60;
      this.lastHitter = 'bot';
      this.state.setBounces(0, 'devSkyMeTest');
      this.shot.infernoFlight = false;
      this.setSmashFlight(this.botKit.smash);
      this.ball.setPower(true);
      this.ball.setKind('normal', true);
      aimShot(s, pl.x, pl.y, SHOT_SPEED * 1.6, 20);
      bt.ch.swing(true);
      const hb = this.headPos(bt);
      this.popText(hb.x, hb.y - 10, 'PRUEBA: ESPECIAL DEL RIVAL', '#ff9aa4', 24);
    });
  }

  /** AUTO encendido: el jugador se mueve, saca y usa habilidades solo (para probar el online sin otra persona) */
  autoPlay = false;
  autoBtn!: Phaser.GameObjects.Container;
  private testBtn!: Phaser.GameObjects.Container;
  private skyMeBtn!: Phaser.GameObjects.Container;
  stunFog!: StunFog;
  private duelTestBtn!: Phaser.GameObjects.Container;
  /** dirección de golpe del AUTO (se renueva cada ~0,9 s) y distancia a su punto de golpeo */
  autoAim = new Phaser.Math.Vector2();
  private autoAimAt = 0;
  private autoGap = 0;
  private autoServeT = 0;
  /** s hasta el punto de golpeo previsto (−1 = no hay) y si cargará el golpe de esta pelota */
  private autoContactT = -1;
  private autoChargeWant = false;
  /** ya decidió habilidades para la pelota actual del rival (una vez por pelota) */
  private autoAbilFor = false;

  /** Botón redondo AUTO (bajo los emojis): verde = encendido. */
  /**
   * (02-12-2026, usuario) PRUEBAS, tutorial nivel 9: cambia tu personaje por el siguiente del catálogo (todos, aunque no los tengas) y el
   * partido vuelve a empezar desde el P1 con él (y un rival distinto). Al terminar el partido vuelve el personaje con el que pulsaste JUGAR
   * (domain/tutorialSkinSwap.ts). Encima del oscuro de las pausas, así se puede usar siempre.
   */
  private makeSkinSwapButton() {
    const R = 30;
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(6100);
    const g = this.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0x6a3fb0).fillCircle(0, 5, R);
    g.fillStyle(0x9a6bff).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -13, 34, 12);
    const font = '"Lilita One", "Arial Black", sans-serif';
    const top = this.add.text(0, -7, 'PJ', { fontFamily: font, fontSize: '17px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
    const name = this.add.text(0, 11, 'elegir', { fontFamily: font, fontSize: '12px', color: '#e6dcff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5);
    c.add([g, top, name]);
    c.setSize(R * 2 + 16, R * 2 + 16).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      if (this.skinSwapping) return;
      this.toggleSkinPicker();
    });
    return c;
  }
  /**
   * (02-12-2026, usuario: "que me deje seleccionar cualquiera de los 9 pj") panel con los 9 personajes (nombre y pasiva, en su color); al elegir
   * uno, el partido vuelve a empezar con él directamente en el peloteo que carga el COMBO (tutFlags.skipToCombo), sin el saque.
   */
  private skinPicker?: Phaser.GameObjects.Container;
  private toggleSkinPicker() {
    if (this.skinPicker) {
      this.skinPicker.destroy();
      this.skinPicker = undefined;
      return;
    }
    const W = this.scale.width;
    const H = this.scale.height;
    const font = '"Lilita One", "Arial Black", sans-serif';
    const p = this.add.container(0, 0).setScrollFactor(0).setDepth(6200);
    this.skinPicker = p;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x050a1c, 0.72).setInteractive();
    shade.on('pointerdown', (_q: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.toggleSkinPicker();
    });
    p.add(shade);
    const cw = Math.min(170, (W - 60) / 3);
    const chh = 92;
    const gap = 12;
    const x0 = W / 2 - cw - gap;
    const y0 = H / 2 - chh - gap + 20;
    p.add(this.add.text(W / 2, y0 - chh / 2 - 40, 'ELIGE PERSONAJE', { fontFamily: font, fontSize: '28px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5));
    const cur = getPlayer().equipped.skin;
    CATALOG.forEach((d, i) => {
      const x = x0 + (i % 3) * (cw + gap);
      const y = y0 + Math.floor(i / 3) * (chh + gap);
      const pas = passiveOf(d.id);
      const col = pas?.color ?? 0x4a5f99;
      const card = this.add.container(x, y);
      const bg = this.add.graphics();
      bg.fillStyle(C.outline).fillRoundedRect(-cw / 2, -chh / 2 + 4, cw, chh, 14);
      bg.fillStyle(col, 0.85).fillRoundedRect(-cw / 2, -chh / 2, cw, chh, 14);
      bg.fillStyle(0xffffff, 0.18).fillRoundedRect(-cw / 2 + 6, -chh / 2 + 5, cw - 12, chh * 0.32, 10);
      if (d.id === cur) bg.lineStyle(4, 0xffffff, 1).strokeRoundedRect(-cw / 2, -chh / 2, cw, chh, 14);
      const nm = this.add.text(0, -12, d.name.toUpperCase(), { fontFamily: font, fontSize: '26px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5);
      const ps = this.add.text(0, 20, pas?.name ?? '', { fontFamily: font, fontSize: '15px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
      card.add([bg, nm, ps]);
      card.setSize(cw, chh).setInteractive({ useHandCursor: true });
      card.on('pointerdown', (_q: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e?.stopPropagation?.();
        if (this.skinSwapping) return;
        if (d.id === cur) {
          this.toggleSkinPicker();
          return;
        }
        this.skinSwapping = true;
        tutorialSkinSwap(d.id);
        tutFlags.skipToCombo = true;
        // de nuevo desde el P1, con un rival distinto al personaje nuevo (sin el que eligió el menú)
        this.scene.restart({ ...this.initData, rivalSkin: undefined });
      });
      p.add(card);
    });
  }
  /**
   * (cambio 931, usuario) PRUEBA del nivel 9 (P1, bajo el botón de personajes): el RIVAL usa un COMBO en su próximo golpe, para ver cómo se ve
   * el COMBO del bot / rival online. Se elige cuál de las 5 pasivas: mientras dure la prueba, la pasiva del rival es esa (passiveFor)
   */
  private rivalComboBtn!: Phaser.GameObjects.Container;
  /** (cambio 931) pasiva forzada del rival en la prueba y si su próximo golpe es el COMBO */
  rivalComboTest: PassiveId | null = null;
  rivalComboArmed = false;
  rivalComboPicker?: Phaser.GameObjects.Container;
  /** (cambio 931) la pasiva de `a`: la de su personaje, salvo el rival en la prueba del COMBO rival */
  passiveFor(a: Actor) {
    if (a === this.bot && this.rivalComboTest) return Object.values(PASSIVES).find((d) => d.id === this.rivalComboTest);
    return passiveOf(this.skinOf(a));
  }
  private makeRivalComboButton(...a: Parameters<RemoteComboCtl['makeRivalComboButton']>): ReturnType<RemoteComboCtl['makeRivalComboButton']> {
    return this.remoteComboCtl.makeRivalComboButton(...a);
  }
  private skinBtn!: Phaser.GameObjects.Container;

  private makeAutoButton() {
    const R = 30;
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.add.graphics();
    const txt = this.add.text(0, 1, 'AUTO', { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '17px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
    const draw = () => {
      g.clear();
      g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
      g.fillStyle(this.autoPlay ? 0x1f8a3a : 0x2a3a66).fillCircle(0, 5, R);
      g.fillStyle(this.autoPlay ? 0x3ccf5a : 0x4a5f99).fillCircle(0, 0, R - 2);
      g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -13, 34, 12);
    };
    draw();
    c.add([g, txt]);
    // (21-11-2026, usuario) OPACO en reposo (como EMOTES y RENDIRSE: no estorba la vista) y del todo visible al pulsarlo; con AUTO encendido queda algo más
    // visible (0,7) para que se vea que está activo
    const rest = () => (this.autoPlay ? 0.7 : 0.4);
    g.setAlpha(rest());
    txt.setAlpha(rest());
    c.setSize(R * 2 + 16, R * 2 + 16).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.autoPlay = !this.autoPlay;
      this.autoServeT = 0;
      if (!this.autoPlay) stopMotion(this.motion);
      draw();
      this.tweens.killTweensOf([g, txt]);
      g.setAlpha(1);
      txt.setAlpha(1);
      this.tweens.add({ targets: [g, txt], alpha: rest(), delay: 1600, duration: 400 });
      this.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      const h = this.headPos(this.player);
      this.popText(h.x, h.y - 10, this.autoPlay ? 'AUTO ON' : 'AUTO OFF', this.autoPlay ? '#9dffb0' : '#cfe0ff', 24);
    });
    return c;
  }

  /**
   * Movimiento del AUTO (en ejes del joystick): con la pelota viniendo, va al punto donde podrá golpearla (tras el bote,
   * a altura cómoda; con la misma física stepBall); si no, vuelve al centro cerca del fondo.
   */
  autoMoveVector(): Phaser.Math.Vector2 {
    const pl = this.player;
    const b = this.ball.s;
    // al sacar se queda un momento quieto en su sitio (como una persona): si salía corriendo al instante, el otro teléfono
    // aún lo tenía en la posición de saque y se veía un salto
    if (this.phase === 'serve' && this.meServes && this.serveCtl.state === 'POSITIONING' && this.autoServeT < 0.6) return new Phaser.Math.Vector2();
    let tx = P_X[0] + (P_X[1] - P_X[0]) * 0.15;
    let ty = LAT_C;
    // (02-12-2026, usuario) 2v2 (online o contra bots): espera en SU mitad, no en el medio de la cancha
    const mate = this.doubles ? this.ally : null;
    if (mate) ty = doublesHomeY(pl.y, mate.y, { top: LAT_C - HALF_W, bottom: LAT_C + HALF_W });
    // el resto del saque es de quien está en el cuadro cruzado: si recibe el compañero, no va
    const mateReceives = !!mate && this.serving && this.serveReceiver === mate;
    if (this.phase === 'rally' && this.lastHitter !== 'player' && b.vx < 0 && !mateReceives) {
      const s = { ...b };
      let bounces = this.bounces;
      const dt = 1 / 60;
      let pick: { x: number; y: number } | null = null;
      this.autoContactT = -1;
      for (let t = 0; t < 2.5; t += dt) {
        const ev = stepBall(s, dt);
        if (ev === 'net') break;
        if (ev === 'bounce' && ++bounces >= 2) break;
        if (s.x < NET_X - 30 && s.z < HIT_MAX_Z * 0.8 && (bounces >= 1 || s.z > 40)) {
          pick = { x: s.x, y: s.y };
          this.autoContactT = t;
          if (bounces >= 1 && s.vz < 0) break; // ya botó y baja: buen punto de golpeo
        }
      }
      // 2v2: va solo si le queda más cerca que a su compañero (o si el resto es suyo); si no, cubre su mitad
      const mine = !mate || (this.serving && this.serveReceiver === pl) || (!!pick && Math.hypot(pick.x - pl.x, pick.y - pl.y) <= Math.hypot(pick.x - mate.x, pick.y - mate.y) + 10);
      if (pick && mine) {
        tx = clamp(pick.x - 15, P_X[0], P_X[1]);
        ty = clamp(pick.y, Y_MIN, Y_MAX);
      } else this.autoContactT = -1;
    }
    // cancha -> joystick: derecha = +y, arriba = hacia la red (+x)
    const vx = ty - pl.y;
    const vy = -(tx - pl.x);
    const len = Math.hypot(vx, vy);
    this.autoGap = len;
    if (len < 6) return new Phaser.Math.Vector2();
    const k = Math.min(1, len / 50) / len;
    return new Phaser.Math.Vector2(vx * k, vy * k);
  }

  /** Cada fotograma del AUTO: dirección de golpe, saque y habilidades. */
  private autoTick(dt: number) {
    if (!this.autoPlay || this.paused || this.cineLock) return;
    const now = this.time.now;
    if (this.lessonAim) this.autoAim.copy(this.lessonAim); // (24-11-2026) el ejercicio pide esa dirección
    else if (this.tut.autoAimStraight()) this.autoAim.set(0, 0); // (02-12-2026, usuario) nivel 9, P1: golpes rectos (el rival llega siempre)
    else if (now > this.autoAimAt) {
      const r = Math.random();
      this.autoAim.set(r < 0.5 ? 0 : r < 0.7 ? -1 : r < 0.9 ? 1 : 0, r >= 0.9 ? (r < 0.95 ? -1 : 1) : 0);
      this.autoAimAt = now + 900;
    }
    // saque: se coloca un instante, lanza y golpea en lo alto
    if (this.meServes && this.phase === 'serve' && this.serveCtl.state === 'POSITIONING') {
      this.autoServeT += dt;
      if (this.autoServeT > 0.8) {
        this.autoServeT = 0;
        this.onServeButton('normal', true);
      }
    } else if (this.meServes && this.phase === 'toss' && this.serveCtl.state === 'AIMING' && this.ball.s.vz <= 0) {
      this.onServeButton(this.serveCtl.kind ?? 'normal');
    } else this.autoServeT = 0;
    // habilidades: una decisión por cada pelota del rival (ESPECIAL / ULTI a veces; DEFENSIVO si no llega)
    const fresh = this.lastHitter === 'bot' && !this.autoAbilFor;
    this.autoAbilFor = this.lastHitter === 'bot';
    if (fresh) this.autoChargeWant = !this.tut.comboLesson() && Math.random() < 0.55; // cargar este golpe (más de la mitad de las veces) // (02-12-2026) nivel 9, P1: sin cargar
    if (fresh && this.phase === 'rally' && !this.serveLock && !this.tut.comboLesson()) { // (02-12-2026, usuario) nivel 9, P1: peloteo simple, sin habilidades
      // ULTI cargada: la arma SIEMPRE (prueba su cinemática, la raqueta perdida y el aturdido del rival);
      // si no, ESPECIAL a veces
      if (this.smashBtn.inferno && this.smashBtn.ready && !this.inferno.armed) this.smashBtn.tryActivate();
      else if (!this.smashBtn.inferno && this.smashBtn.ready && !this.smashArmed && Math.random() < 0.35) this.smashBtn.tryActivate();
    }
    // golpe cargado: ya colocado y con la pelota a ~0,2–1,4 s, empieza a cargar (sale al contacto, como el tuyo)
    if (
      this.autoChargeWant &&
      !this.charging &&
      this.phase === 'rally' &&
      this.lastHitter === 'bot' &&
      !this.smashArmed &&
      !this.inferno.armed &&
      this.autoGap < 14 &&
      this.autoContactT >= 0.2 &&
      this.autoContactT <= 1.4 &&
      this.unlocked('charge')
    ) {
      this.autoChargeWant = false;
      this.toggleCharge();
    }
    // (02-12-2026) solo si la pelota es SUYA (en el 2v2, lejos de su mitad por ir a cubrir no es motivo para el DEFENSIVO)
    if (!this.tut.comboLesson() && this.phase === 'rally' && this.lastHitter === 'bot' && !this.serveLock && this.autoContactT >= 0 && this.autoGap > 150 && this.dashBtn.ready && !this.dashRun && !this.shot.dashHit) { // (02-12-2026) nivel 9, P1: sin DEFENSIVO (adelantaba la pausa del COMBO)
      this.dashBtn.tryActivate();
    }
  }

  // ---------------------------------------------------------------- rendirse
  /** Icono de bandera blanca (arriba a la derecha). */
  private makeSurrenderIcon() {
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.add.graphics();
    const R = 30;
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(C.greyDark).fillCircle(0, 5, R);
    g.fillStyle(C.grey).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.3).fillEllipse(-4, -13, 34, 12);
    // mástil + bandera blanca
    g.fillStyle(C.outline).fillRoundedRect(-13, -19, 7, 40, 3);
    g.fillStyle(0xe8e8f0).fillRect(-11, -17, 3, 36);
    g.fillStyle(C.outline).fillPoints(
      [new Phaser.Math.Vector2(-9, -20), new Phaser.Math.Vector2(17, -14), new Phaser.Math.Vector2(13, -5), new Phaser.Math.Vector2(18, 4), new Phaser.Math.Vector2(-9, 2)],
      true,
    );
    g.fillStyle(0xffffff).fillPoints(
      [new Phaser.Math.Vector2(-7, -16), new Phaser.Math.Vector2(12, -12), new Phaser.Math.Vector2(9, -5), new Phaser.Math.Vector2(13, 1), new Phaser.Math.Vector2(-7, -1)],
      true,
    );
    // (21-11-2026, usuario) con la imagen del botón (BUTTON_ART.surrender): OPACO en reposo (no estorba la vista) y se aclara del todo al pulsarlo
    // (el diálogo de RENDIRSE se abre; el botón vuelve a su opacidad al rato). Sin la imagen, el dibujo de siempre.
    let art: Phaser.GameObjects.Image | null = null;
    if (this.textures.exists(BUTTON_ART.surrender.key)) {
      g.destroy();
      art = this.add.image(0, 0, BUTTON_ART.surrender.key).setDisplaySize(R * 2 + 12, R * 2 + 12).setAlpha(0.4);
      c.add(art);
    } else c.add(g);
    c.setSize(R * 2 + 16, R * 2 + 16);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      this.tweens.add({ targets: c, scale: { from: 0.85, to: 1 }, duration: 250, ease: 'Back.easeOut' });
      if (art) {
        this.tweens.killTweensOf(art);
        art.setAlpha(1);
        this.tweens.add({ targets: art, alpha: 0.4, delay: 1600, duration: 400 });
      }
      this.openSurrender();
    });
    return c;
  }

  private openSurrender() {
    if (this.tutorial || this.paused || this.phase === 'over' || this.cineLock) return;
    if (!this.net) {
      this.paused = true;
      this.time.paused = true;
    }
    this.joy.release();
    this.joy.enabled = false;

    // diálogo (diseño en ui/ConfirmDialog.ts): RENDIRSE se habilita tras 6 s de cuenta atrás
    this.dialog = showConfirm(this, {
      title: '¿RENDIRSE?',
      message: '¿Seguro que quieres rendirte?',
      detail: 'El partido contará como derrota',
      confirmLabel: 'RENDIRSE',
      cancelLabel: 'SEGUIR',
      onConfirm: () => this.surrender(),
      onCancel: () => this.closeSurrender(),
      lockSeconds: 6,
      depth: 8000,
    });
  }

  private closeSurrender() {
    this.dialog.forEach((o) => o.destroy());
    this.dialog = [];
    this.paused = false;
    this.time.paused = false;
    this.joy.enabled = true;
  }

  private surrender() {
    this.closeSurrender();
    this.net?.leave(); // el rival gana por abandono
    this.endMatch(false, true);
  }

  // ---------------------------------------------------------------- cancha
  P(x: number, y: number, z = 0) {
    const p = project(x, y, z);
    return new Phaser.Math.Vector2(p.sx, p.sy);
  }

  private quad(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number) {
    g.fillPoints([this.P(x0, y0), this.P(x0, y1), this.P(x1, y1), this.P(x1, y0)], true);
  }

  private drawCourt() {
    // Se dibuja en un Graphics temporal y se hornea en una RenderTexture (1 sola vez)
    const g = this.make.graphics({}, false);
    const ax0 = COURT.left - 150; // zona exterior de la pista
    const ax1 = COURT.right + 140;
    const ay0 = COURT.top - ALLEY - 85;
    const ay1 = COURT.bottom + ALLEY + 85;
    const WALL_Z = 70; // altura de los muros/valla

    // --- fondo: cielo urbano (atardecer suave) + asfalto
    g.fillGradientStyle(0x3a4a7a, 0x3a4a7a, 0x5a6aa0, 0x5a6aa0, 1);
    g.fillRect(-1500, -1000, VIEW.W + 3000, VIEW.H + 1200);

    // --- skyline: siluetas de edificios detrás del muro del fondo
    const backWall = this.P(ax1, LAT_C, WALL_Z).y;
    const sky = [0x272c4a, 0x2f355a, 0x242843];
    let bx = -400;
    let i = 0;
    while (bx < VIEW.W + 400) {
      const bw2 = 80 + ((i * 53) % 90);
      const bh2 = 120 + ((i * 97) % 260);
      g.fillStyle(sky[i % sky.length]).fillRect(bx, backWall - bh2, bw2, bh2);
      // ventanas iluminadas
      g.fillStyle(0xffd97a, 0.5);
      for (let wy = backWall - bh2 + 16; wy < backWall - 14; wy += 24)
        for (let wx = bx + 10; wx < bx + bw2 - 10; wx += 20) if ((wx * 7 + wy * 3) % 5 < 2) g.fillRect(wx, wy, 8, 12);
      bx += bw2 + 14;
      i++;
    }

    // --- muro de ladrillo del fondo con graffiti
    const wallTop = backWall;
    const wallBot = this.P(ax1, LAT_C, 0).y;
    g.fillStyle(0x6b7a9a).fillRect(-1500, wallTop, VIEW.W + 3000, wallBot - wallTop);
    g.fillStyle(0x5a6788).fillRect(-1500, wallTop, VIEW.W + 3000, 8);
    g.lineStyle(2, 0x4a5572, 0.6);
    const brickH = 22;
    for (let r = 0, y = wallTop + brickH; y < wallBot; r++, y += brickH) {
      g.lineBetween(-1500, y, VIEW.W + 1500, y);
      for (let x = -1500 + (r % 2) * 40; x < VIEW.W + 1500; x += 80) g.lineBetween(x, y - brickH, x, y);
    }
    // graffiti azul/amarillo con corona (identidad del juego)
    const gcx = VIEW.W / 2;
    const gcy = (wallTop + wallBot) / 2;
    g.fillStyle(0x1b5fc2, 0.9).fillEllipse(gcx, gcy, 360, 150);
    g.fillStyle(0x3aa6ff, 0.9).fillEllipse(gcx, gcy - 6, 330, 128);
    for (let k = -1; k <= 1; k++) {
      g.fillStyle(C.yellow).fillTriangle(gcx + k * 60 - 26, gcy - 10, gcx + k * 60 + 26, gcy - 10, gcx + k * 60, gcy - 56);
    }
    g.fillStyle(C.yellow).fillRect(gcx - 86, gcy - 10, 172, 26);

    // --- asfalto exterior de la cancha (gris urbano con textura)
    g.fillStyle(0x4b5168);
    this.quad(g, ax0 - 400, ay0, ax1, ay1);
    g.fillStyle(0x454b60, 0.6);
    for (let x = ax0 - 380; x < ax1; x += 150) this.quad(g, x, ay0, x + 4, ay1);

    // --- valla metálica (malla) en los lados y el fondo: postes + alambrado translúcido
    const mesh = (pts: Phaser.Math.Vector2[]) => {
      // sombra de la malla
      g.fillStyle(0x20263d, 0.28).fillPoints(pts, true);
      g.lineStyle(2, 0xaab2cc, 0.33);
      const [tl, bl, br, tr] = pts;
      const STEP = 0.07;
      for (let t = 0; t <= 1.001; t += STEP) {
        g.lineBetween(tl.x + (tr.x - tl.x) * t, tl.y + (tr.y - tl.y) * t, bl.x + (br.x - bl.x) * t, bl.y + (br.y - bl.y) * t);
        g.lineBetween(tl.x + (bl.x - tl.x) * t, tl.y + (bl.y - tl.y) * t, tr.x + (br.x - tr.x) * t, tr.y + (br.y - tr.y) * t);
      }
      g.lineStyle(5, C.outline).strokePoints(pts, true);
    };
    const post = (x: number, y: number) => {
      const b = this.P(x, y, 0);
      const t = this.P(x, y, WALL_Z);
      g.lineStyle(10, C.outline).lineBetween(b.x, b.y, t.x, t.y);
      g.lineStyle(5, 0x9aa4bf).lineBetween(b.x, b.y, t.x, t.y);
      g.fillStyle(0xcfd6e6).fillCircle(t.x, t.y - 2, 5);
    };
    // fondo
    mesh([this.P(ax1, ay0, WALL_Z), this.P(ax1, ay0, 0), this.P(ax1, ay1, 0), this.P(ax1, ay1, WALL_Z)]);
    // laterales
    for (const wallY of [ay0, ay1]) {
      mesh([this.P(ax0 - 300, wallY, WALL_Z), this.P(ax0 - 300, wallY, 0), this.P(ax1, wallY, 0), this.P(ax1, wallY, WALL_Z)]);
      for (let x = ax0 - 200; x <= ax1; x += 240) post(x, wallY);
    }
    for (let y = ay0; y <= ay1; y += 220) post(ax1, y);

    // --- pista: borde grueso, superficie urbana azul/amarillo que combina con los personajes
    g.lineStyle(10, C.outline, 1);
    const dT = COURT.top - ALLEY;
    const dB = COURT.bottom + ALLEY;
    g.strokePoints([this.P(COURT.left - 6, dT - 6), this.P(COURT.left - 6, dB + 6), this.P(COURT.right + 6, dB + 6), this.P(COURT.right + 6, dT - 6)], true);
    // pasillos (dobles) en un azul más apagado; zona de individuales más viva
    g.fillStyle(0x2456a8);
    this.quad(g, COURT.left, dT, COURT.right + 1, dB);
    const bands = 10;
    for (let b = 0; b < bands; b++) {
      const x0 = COURT.left + ((COURT.right - COURT.left) * b) / bands;
      const x1 = COURT.left + ((COURT.right - COURT.left) * (b + 1)) / bands;
      const t = b / (bands - 1);
      const col = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.ValueToColor(0x3f8be8),
        Phaser.Display.Color.ValueToColor(0x2a63c0),
        1,
        t,
      );
      g.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b));
      this.quad(g, x0, COURT.top, x1 + 1, COURT.bottom);
    }
    // corona central tenue en el suelo (marca de la casa)
    const mc = this.P(NET_X, LAT_C);
    g.fillStyle(C.yellow, 0.1);
    for (let k = -1; k <= 1; k++) g.fillTriangle(mc.x + k * 34 - 16, mc.y, mc.x + k * 34 + 16, mc.y, mc.x + k * 34, mc.y - 30);

    // líneas
    g.lineStyle(5, 0xffffff, 1);
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      const a = this.P(x0, y0);
      const b = this.P(x1, y1);
      g.lineBetween(a.x, a.y, b.x, b.y);
    };
    // laterales de dobles (exterior) e individuales (interior)
    line(COURT.left, dT, COURT.right, dT);
    line(COURT.left, dB, COURT.right, dB);
    line(COURT.left, COURT.top, COURT.right, COURT.top);
    line(COURT.left, COURT.bottom, COURT.right, COURT.bottom);
    // líneas de fondo (abarcan todo el ancho de dobles)
    line(COURT.left, dT, COURT.left, dB);
    line(COURT.right, dT, COURT.right, dB);
    const sl = (NET_X - COURT.left) * 0.538; // línea de saque (6.40 m de 11.885 m)
    line(NET_X - sl, COURT.top, NET_X - sl, COURT.bottom);
    line(NET_X + sl, COURT.top, NET_X + sl, COURT.bottom);
    line(NET_X - sl, LAT_C, NET_X + sl, LAT_C);
    line(COURT.left, LAT_C, COURT.left + 14, LAT_C);
    line(COURT.right - 14, LAT_C, COURT.right, LAT_C);

    // ambiente-1 + cancha nueva (view/CourtView.ts); si falta la imagen, se usa este dibujo de siempre
    const drawn = drawCourtView(this, this.ambienteHint, this.doubles); // (19-11-2026) el 2v2 usa su mapa propio (PARQUE)
    // pared del fondo donde se ve: la del estadio (muro + valla) o, en el dibujo de siempre, la valla de x = ax1 (z 70)
    this.ambienteKey = drawn?.key ?? '';
    if (drawn && !this.doubles && !this.evMap) rememberSinglesAmbiente(this, drawn.key);
    this.ambienteFrame = drawn ? { cx: drawn.img.left + drawn.img.w / 2, cy: drawn.img.top + drawn.img.h / 2, w: drawn.img.w, h: drawn.img.h, key: drawn.key } : null;
    if (drawn) startWalkers(this, drawn.key, drawn.img, this.ambientClock);
    const spectators = drawn ? startSpectators(this, drawn.key, drawn.img, this.ambientClock) : null;
    this.spectatorsCheer = spectators?.cheer ?? null;
    this.spectatorsServe = spectators?.serve ?? null;
    if (drawn) startAmbientLights(this, drawn.key, drawn.img, this.ambientClock); // (21-11-2026, usuario) farol que parpadea (ambiente-1)
    if (drawn?.key === 'ambiente-4') startSnowFall(this, drawn.img, this.ambientClock);
    this.backWall = wallForAmbiente(drawn?.key ?? null, drawn ? wallFromArt(project, LAT_C, drawn.wallAtY, drawn.padPx, drawn.fencePx, VIEW.Z_K) : { x: ax1, padZ: WALL_Z, fenceZ: WALL_Z });
    if (!drawn) {
      const BX = -1000;
      const BY = -700; // (14-11-2026) incluye el cielo de arriba: al alejar la cámara (globo) no queda franja negra
      const baked = this.add.renderTexture(BX, BY, 2720, 2500).setOrigin(0).setDepth(-10);
      baked.draw(g, -BX, -BY);
    }
    g.destroy();

    // red: malla en rombos, cinta con caída al centro, correa, postes y sombra; ondula al recibir la pelota
    // (fx/NetView.ts; la física de la red no cambia: Ball.stepBall)
    // la red sobresale NET_OVERHANG por fuera de los dobles (postes azules); el choque de la pelota usa el mismo ancho
    this.netView = new NetView(this, (x, y, z = 0) => this.P(x, y, z), NET_X, dT - NET_OVERHANG, dB + NET_OVERHANG, NET_HEIGHT, this.P(NET_X, LAT_C).y);

    // PALOMA del ambiente (fx/AmbientBird.ts): una vez al empezar, posada ~5 s sobre el muro del fondo en una orilla
    // (lado al azar), lejos de la cancha; luego se va volando. Solo decoración.
    // Se lanza al terminar la intro (launchBird), para que se vea.
    this.birdPerch = null;
    if (drawn) {
      // La paloma se posa en el borde superior del muro sólido (no en la parte alta de la valla).
      // `perchPx` toma `wallTopY` para ambiente-1; la altura del sprite se ajusta en AmbientBird.ts para respetar la perspectiva.
      const wallTop = drawn.wallAtY - drawn.perchPx; // (21-11-2026) borde de arriba donde se posa (por ambiente: perchTopY)
      const farL = this.P(COURT.right, dT).x;
      const farR = this.P(COURT.right, dB).x;
      this.birdPerch = {
        left: { x: Math.max(70, Math.min(farL, farR) - 120), y: wallTop },
        right: { x: Math.min(VIEW.W - 70, Math.max(farL, farR) + 120), y: wallTop },
      };
    }
  }

  /** dónde puede posarse la paloma del ambiente (null = sin ambiente o ya lanzada) */
  private birdPerch: Parameters<typeof spawnAmbientBird>[1] | null = null;
  /** Vida del ambiente, una vez por partido al acabar la intro: la PALOMA (el avión se quitó el 12-11-2026). */
  launchBird() {
    const bird = this.birdPerch;
    this.birdPerch = null;
    if (bird) spawnAmbientBird(this, bird, this.ambientClock);
  }

  // ---------------------------------------------------------------- HUD
  private createHud() {
    // marcador nuevo (diseño en ui/ScoreBoard.ts); misma posición/profundidad que el anterior
    this.board = new ScoreBoard(this, { player: this.doubles ? 'TÚ / ' + this.allyName : 'TÚ', rival: this.doubles ? this.botName + ' / ' + this.rival2Name : this.botName, gamesToWin: GAMES_TO_WIN });
    this.hud = this.board.setDepth(5500);
    this.comboHud = new ComboHud(this, passiveOf(getPlayer().equipped.skin)?.color);
    addRiskBadge(this, this.board); // MODO RIESGO x2: marca "x2 RIESGO" si la partida Ranked en curso va con el evento
    // avisos breves junto al borde opuesto a Rendirse/Emojis, centrados entre ambos controles
    this.data.set('scoreInfo', (t: string, c: string, ms: number) => this.flashSideScoreMarker(t, c, ms));
  }
  comboCharge(...a: Parameters<ComboCtl['comboCharge']>): ReturnType<ComboCtl['comboCharge']> {
    return this.comboCtl.comboCharge(...a);
  }
  readyBotCombo(...a: Parameters<RemoteComboCtl['readyBotCombo']>): ReturnType<RemoteComboCtl['readyBotCombo']> {
    return this.remoteComboCtl.readyBotCombo(...a);
  }
  startBotCombo(...a: Parameters<RemoteComboCtl['startBotCombo']>): ReturnType<RemoteComboCtl['startBotCombo']> {
    return this.remoteComboCtl.startBotCombo(...a);
  }
  rivalSpinTarget(...a: Parameters<RemoteComboCtl['rivalSpinTarget']>): ReturnType<RemoteComboCtl['rivalSpinTarget']> {
    return this.remoteComboCtl.rivalSpinTarget(...a);
  }
  /** (cambio 940) EFECTO del bot: adónde irá su tiro (se pasa a la pausa que empieza en seguida) */
  rivalSpinAim: { x: number; y: number } | null = null;
  botAgilityDive(...a: Parameters<RemoteComboCtl['botAgilityDive']>): ReturnType<RemoteComboCtl['botAgilityDive']> {
    return this.remoteComboCtl.botAgilityDive(...a);
  }
  tickRivalComboCue(...a: Parameters<RemoteComboCtl['tickRivalComboCue']>): ReturnType<RemoteComboCtl['tickRivalComboCue']> {
    return this.remoteComboCtl.tickRivalComboCue(...a);
  }
  rivalCueKey = '';
  releaseBotCombo(...a: Parameters<RemoteComboCtl['releaseBotCombo']>): ReturnType<RemoteComboCtl['releaseBotCombo']> {
    return this.remoteComboCtl.releaseBotCombo(...a);
  }

  /** (09-12-2026, usuario) hasta cuándo el rival (bot) vuelve lento a su sitio tras usar su COMBO (antes volvía casi al instante) */
  botComboSlowUntil = 0;
  botComboContact(...a: Parameters<RemoteComboCtl['botComboContact']>): ReturnType<RemoteComboCtl['botComboContact']> {
    return this.remoteComboCtl.botComboContact(...a);
  }
  comboImpact(...a: Parameters<ComboCtl['comboImpact']>): ReturnType<ComboCtl['comboImpact']> {
    return this.comboCtl.comboImpact(...a);
  }
  /** profundidad justo DEBAJO del dibujo de un personaje (con su realce, si lo tiene) */
  underActorDepth(a: Actor) {
    return Math.max(a.ch.depth, project(a.x, a.y).sy + (a.depthBoost ?? 0)) - 0.3;
  }
  comboReady(...a: Parameters<ComboCtl['comboReady']>): ReturnType<ComboCtl['comboReady']> {
    return this.comboCtl.comboReady(...a);
  }

  /**
   * (usuario: "máximo un bote") la pelota que bota en `tx` da UN solo bote en esa cancha: su 2.º bote cae pasada la línea de fondo
   * (ONE_BOUNCE_PAST). Si el bote natural no alcanza, se sube SOLO ese bote (damp > 1 = restitución del primer bote, Ball.stepBall), hasta
   * ONE_BOUNCE_MAX_VZ; vale para cualquier lado (signo de vx) y no toca la trayectoria hasta el bote.
   */
  oneBounce(s: BallState, tx: number) {
    if (!s.vx) return;
    const dir = Math.sign(s.vx);
    const G = s.g ?? GRAVITY;
    const T = (tx - s.x) / s.vx;
    if (!(T > 0)) return;
    const vzLand = Math.abs(s.vz - G * T);
    if (vzLand < 1) return;
    const nat = s.damp !== undefined && s.damp > 1;
    const now = vzLand * (nat ? s.damp! - 1 : (s.damp ?? BOUNCE_DAMP) * (s.g ? GRAVITY / s.g : 1));
    const fric = s.fric ?? 0.88;
    const baseline = dir > 0 ? COURT.right : COURT.left;
    const need = (baseline + dir * ONE_BOUNCE_PAST - tx) * dir; // lo que tiene que recorrer entre los dos botes
    if (need <= 0) return;
    const want = (vx: number) => (need * GRAVITY) / (2 * vx);
    let vzNeed = want(Math.abs(s.vx) * fric);
    if (vzNeed > ONE_BOUNCE_MAX_VZ) {
      s.fric = Math.max(fric, 0.97); // pelota lenta: tras el bote frena menos
      vzNeed = want(Math.abs(s.vx) * s.fric);
    }
    vzNeed = Math.min(ONE_BOUNCE_MAX_VZ, vzNeed);
    if (now >= vzNeed) return;
    s.damp = 1 + vzNeed / vzLand;
  }
  comboNameText(...a: Parameters<ComboCtl['comboNameText']>): ReturnType<ComboCtl['comboNameText']> {
    return this.comboCtl.comboNameText(...a);
  }
  private comboOn(...a: Parameters<ComboCtl['comboOn']>): ReturnType<ComboCtl['comboOn']> {
    return this.comboCtl.comboOn(...a);
  }
  private comboCanTap(...a: Parameters<ComboCtl['comboCanTap']>): ReturnType<ComboCtl['comboCanTap']> {
    return this.comboCtl.comboCanTap(...a);
  }
  private comboTap(...a: Parameters<ComboCtl['comboTap']>): ReturnType<ComboCtl['comboTap']> {
    return this.comboCtl.comboTap(...a);
  }

  /** instante del 1.er toque de un posible DOBLE TOQUE del COMBO (0 = ninguno) */
  private comboTapAt = 0;
  /**
   * (10-12-2026, usuario) TOQUE A LA DERECHA (o espacio / L). Con el COMBO disponible: el 1.er toque hace lo de siempre (empieza el CARGANDO
   * GOLPE) y si llega un 2.º toque antes de COMBO_DOUBLE_TAP_MS se usa el COMBO (corta esa carga). Pasado ese tiempo, el 2.º toque es el normal
   * (cancela la carga). Sin COMBO disponible, cada toque es el de siempre.
   */
  private hitTap(eventMs?: number, pointer?: Phaser.Input.Pointer) {
    const now = performance.now();
    if (this.comboCanTap()) {
      if (this.comboTapAt && now - this.comboTapAt <= COMBO_DOUBLE_TAP_MS) {
        this.comboTapAt = 0;
        if (this.comboTap(pointer)) return;
      } else this.comboTapAt = now;
    } else this.comboTapAt = 0;
    this.toggleCharge(eventMs);
  }
  comboReset(...a: Parameters<ComboCtl['comboReset']>): ReturnType<ComboCtl['comboReset']> {
    return this.comboCtl.comboReset(...a);
  }
  startComboPause(...a: Parameters<ComboCtl['startComboPause']>): ReturnType<ComboCtl['startComboPause']> {
    return this.comboCtl.startComboPause(...a);
  }
  private clearComboPause(...a: Parameters<ComboCtl['clearComboPause']>): ReturnType<ComboCtl['clearComboPause']> {
    return this.comboCtl.clearComboPause(...a);
  }
  private beginComboGesture(...a: Parameters<ComboGesture['beginComboGesture']>): ReturnType<ComboGesture['beginComboGesture']> {
    return this.comboGestureCtl.beginComboGesture(...a);
  }  private moveComboGesture(pointer: Phaser.Input.Pointer) {
    const gesture = this.comboPause?.gesture;
    if (!gesture?.drawing) return;
    const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const last = gesture.points[gesture.points.length - 1];
    if (!last || Phaser.Math.Distance.Between(last.x, last.y, p.x, p.y) > 3) {
      // (cambio 901) entre dos lecturas del dedo se revisa el tramo entero (un deslizamiento rápido no se salta círculos)
      if (last) {
        const steps = Math.ceil(Phaser.Math.Distance.Between(last.x, last.y, p.x, p.y) / 6);
        for (let k = 1; k < steps; k++) this.eatGestureDots(gesture, last.x + ((p.x - last.x) * k) / steps, last.y + ((p.y - last.y) * k) / steps);
      }
      gesture.points.push(new Phaser.Math.Vector2(p.x, p.y));
    }
    this.eatGestureDots(gesture, p.x, p.y);
    // (usuario: "podía seguir haciendo más círculos") RESISTENCIA: al dar UNA vuelta al aro se juzga ya (lo que quedó mal, se pierde)
    if (gesture.shapes[gesture.selected ?? 0] === 'circle' && this.gestureStrokeLen(gesture) >= this.gestureLap(gesture) * RESIST_LAP_K) {
      gesture.drawing = false;
      const f0 = this.gestureDotsWorld(gesture)[gesture.selected ?? 0];
      const frac = f0 ? f0.dots.filter((_, j) => gesture.eaten.has(`${gesture.selected ?? 0}:${j}`)).length / Math.max(1, f0.dots.length) : 0;
      gesture.sloppy = this.gestureSloppy(gesture, gesture.selected ?? 0);
      this.resolveComboGesture(gesture, frac >= 0.999 && !gesture.sloppy, gesture.selected ?? 0);
      return;
    }
    // (cambio 959, usuario: "no completé la figura y lanzó el COMBO de inmediato; debe esperar a que termine de deslizar") ya no se da por
    // completada al borrar todos los círculos en medio del trazo: se juzga AL SOLTAR (endComboGesture), y las de dos trazos (X, flecha,
    // rayos) recién al soltar el 2.º. Solo el aro de RESISTENCIA se juzga al dar la vuelta (arriba)
    this.drawComboGesture(gesture);
  }
  private gestureDotsWorld(...a: Parameters<ComboGesture['gestureDotsWorld']>): ReturnType<ComboGesture['gestureDotsWorld']> {
    return this.comboGestureCtl.gestureDotsWorld(...a);
  }
  private eatGestureDots(...a: Parameters<ComboGesture['eatGestureDots']>): ReturnType<ComboGesture['eatGestureDots']> {
    return this.comboGestureCtl.eatGestureDots(...a);
  }
  private endComboGesture(...a: Parameters<ComboGesture['endComboGesture']>): ReturnType<ComboGesture['endComboGesture']> {
    return this.comboGestureCtl.endComboGesture(...a);
  }
  private gestureStrokeLen(...a: Parameters<ComboGesture['gestureStrokeLen']>): ReturnType<ComboGesture['gestureStrokeLen']> {
    return this.comboGestureCtl.gestureStrokeLen(...a);
  }
  private gestureLap(...a: Parameters<ComboGesture['gestureLap']>): ReturnType<ComboGesture['gestureLap']> {
    return this.comboGestureCtl.gestureLap(...a);
  }
  private gestureSloppy(...a: Parameters<ComboGesture['gestureSloppy']>): ReturnType<ComboGesture['gestureSloppy']> {
    return this.comboGestureCtl.gestureSloppy(...a);
  }
  private resolveComboGesture(...a: Parameters<ComboGesture['resolveComboGesture']>): ReturnType<ComboGesture['resolveComboGesture']> {
    return this.comboGestureCtl.resolveComboGesture(...a);
  }
  private drawComboGesture(...a: Parameters<ComboGesture['drawComboGesture']>): ReturnType<ComboGesture['drawComboGesture']> {
    return this.comboGestureCtl.drawComboGesture(...a);
  }
  private tickComboPause(...a: Parameters<ComboCtl['tickComboPause']>): ReturnType<ComboCtl['tickComboPause']> {
    return this.comboCtl.tickComboPause(...a);
  }

  /** (07-12-2026) brillo de estrella sobre `a` (fx/starPowerFx.ts); uno a la vez por personaje y se corta al usar el COMBO */
  starGlows = new Map<Actor, () => void>();
  starGlow(a: Actor, ms = STAR_GLOW_MS) {
    this.starGlows.get(a)?.();
    const stop = starPowerGlow(this, a.ch, ms);
    this.starGlows.set(a, stop);
    this.time.delayedCall(ms + 50, () => this.starGlows.get(a) === stop && this.starGlows.delete(a));
  }
  stopStarGlow(a: Actor) {
    this.starGlows.get(a)?.();
    this.starGlows.delete(a);
  }

  /** Cierra las copias visuales del aura al cambiar de fase para evitar sprites residuales. */
  stopAllStarGlows() {
    for (const a of [...this.starGlows.keys()]) this.stopStarGlow(a);
    stopAllStarPowerGlows(this); // también los que ya no están en el mapa (referencia perdida)
  }
  clearComboWhite(...a: Parameters<ComboCtl['clearComboWhite']>): ReturnType<ComboCtl['clearComboWhite']> {
    return this.comboCtl.clearComboWhite(...a);
  }

  /** Aviso temporal (FALTA, TIEMPO, LET…) en la misma altura que el grupo de controles derecho. */
  private flashSideScoreMarker(text: string, color: string, ms: number) {
    this.sideScoreMarkerTimer?.remove();
    this.sideScoreMarker?.destroy();

    const W = this.scale.width;
    const label = this.add.text(0, 0, text.toUpperCase(), {
      fontFamily: FONT,
      fontSize: '22px',
      color: '#ffffff',
      stroke: '#0a1638',
      strokeThickness: 5,
    }).setOrigin(0.5).setLetterSpacing(1);
    const maxLabelW = Math.min(230, W * 0.4);
    if (label.width > maxLabelW) label.setScale(maxLabelW / label.width);
    const w = label.width + 32;
    const h = 48;
    const marker = this.add.container(10 + w / 2, 188).setScrollFactor(0).setDepth(5700).setAlpha(0).setScale(0.86);
    const plate = this.add.graphics();
    plate.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, h / 2);
    plate.fillStyle(0x0b1733, 0.96).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    plate.fillStyle(0xffffff, 0.08).fillRoundedRect(-w / 2 + 7, -h / 2 + 4, w - 14, h * 0.34, h * 0.17);
    plate.lineStyle(3, parseInt(color.replace('#', ''), 16) || 0xffc42e, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    marker.add([plate, label]);
    this.sideScoreMarker = marker;
    this.tweens.add({ targets: marker, alpha: 1, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.sideScoreMarkerTimer = this.time.delayedCall(ms, () => {
      if (!marker.active) return;
      this.tweens.add({ targets: marker, alpha: 0, x: marker.x - 12, duration: 180, onComplete: () => marker.destroy() });
    });
  }

  updateHud() {
    this.board.setScore({
      labels: this.score.labels(),
      games: this.score.games,
      gameIndex: this.score.gameIndex,
      server: this.score.server,
      shortMatch: this.score.shortMatch,
      tiebreakTo: this.score.tiebreak?.points,
    });
  }

  banner(text: string, color = '#ffffff', size = 64, hold = 900) {
    const W = this.scale.width;
    const H = this.scale.height;
    const t = this.add
      .text(W / 2, Math.min(H, VIEW.H) * 0.44, text, { ...textStyle(size, color), wordWrap: { width: W - 60 } })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(6000)
      .setScale(0);
    this.tweens.chain({
      targets: t,
      tweens: [
        { scale: 1, duration: 300, ease: 'Back.easeOut', easeParams: [2.5] },
        { scale: 1, duration: hold },
        { alpha: 0, y: t.y - 40, duration: 250, ease: 'Quad.easeIn' },
      ],
      onComplete: () => t.destroy(),
    });
  }

  /** Texto emergente en coordenadas de pantalla del mundo. */
  /** (02-12-2026, usuario) ¡ATURDIDO! / ¡RESISTE! pegado a la cabeza de `a` (se llama cuando ya terminó el empujón del impacto) */
  /** (09-12-2026, usuario) el texto de ATURDIDO / RESISTE sube otro 2 % de la altura de la pantalla (quedaba muy encima de la cabeza) */
  stunTextLift() {
    return this.scale.height * 0.02;
  }

  stunPop(a: Actor, text: string, color: string, size = 30) {
    const h = this.headPos(a);
    const lift = this.stunTextLift();
    // Un ajuste sutil hacia arriba para que el aviso respire mejor sobre la cabeza
    // después del impacto (aprox. 2 %, sin cambiar tamaño ni duración).
    const baseY = h.y + 6 - lift;
    const t = this.popText(h.x, baseY, text, color, size);
    this.tweens.killTweensOf(t);
    this.tweens.add({ targets: t, scale: 1, y: h.y - 26 - lift, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 250, onComplete: () => t.destroy() });
    return t;
  }

  popText(x: number, y: number, text: string, color: string, size = 30) {
    // (10-12-2026, usuario) DEFENSIVO activado: fuera el aviso de antes sobre ese personaje (tú, el bot o el rival online), que quedaba asomando
    if (text === 'DEFENSIVO') for (const who of ['player', 'bot'] as const) {
      const f = this.defFailText[who];
      if (f?.active && Math.abs(f.x - x) < 200 && Math.abs(f.y - y) < 220) this.clearDefFail(who);
    }
    const t = this.add.text(x, y, text, textStyle(size, color)).setOrigin(0.5).setDepth(4000).setScale(0.3);
    // (02-12-2026, prueba en el navegador) "¡RESISTENCIA!" de un jugador pegado a la banda salía cortado: el texto queda dentro de la pantalla
    const wv = this.cameras.main.worldView;
    const half = t.width / 2 + 8;
    if (wv.width > half * 2) t.x = clamp(x, wv.left + half, wv.right - half);
    this.tweens.add({ targets: t, scale: 1, y: y - 50, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 650, duration: 250, onComplete: () => t.destroy() });
    return t;
  }

  headPos(a: Actor) {
    const p = this.actorProjection(a);
    return { x: p.sx, y: p.sy - 150 * p.s * VIEW.CHAR_K };
  }

  /**
   * (18-11-2026, usuario: "SMASH sale encima del personaje") Punto SOBRE la cabeza contando el SALTO (lift) y la raqueta levantada del remate:
   * el texto del SMASH! queda arriba del personaje, no sobre su cuerpo.
   */
  aboveHeadPos(a: Actor) {
    const p = this.actorProjection(a, a.lift ?? 0);
    return { x: p.sx, y: p.sy - 150 * p.s * VIEW.CHAR_K - 70 * p.s * VIEW.CHAR_K };
  }

  // ---------------------------------------------------------------- habilidades
  /**
   * (07-12-2026, usuario) DEFENSIVO que no se activa: un texto breve sobre el personaje con el motivo, como mucho uno cada 5 s por personaje (no
   * se repite aunque se pulse muchas veces). El tuyo también lo ve el rival online ('def-fail'); el del rival online llega por la red y el del bot
   * sale cuando lo usó y no llegó a la pelota.
   */
  private defFailAt: Record<Who, number> = { player: -1e9, bot: -1e9 };
  /** (10-12-2026, usuario) el aviso de DEFENSIVO no activado en pantalla: se quita si luego se activa (salía "ESPERA LA PELOTA" tapado por DEFENSIVO) */
  private defFailText: Record<Who, Phaser.GameObjects.Text | null> = { player: null, bot: null };
  /** quita el aviso de DEFENSIVO no activado (si sigue en pantalla): al activarse solo se lee DEFENSIVO */
  private clearDefFail(who: Who) {
    const t = this.defFailText[who];
    this.defFailText[who] = null;
    if (!t?.active) return;
    this.tweens.killTweensOf(t);
    t.destroy();
  }
  defFail(who: Who, code: string, remote = false) {
    const text = DEF_FAIL_TEXT[code];
    if (!text || this.phase === 'over') return;
    const now = this.time.now;
    if (now - this.defFailAt[who] < DEF_FAIL_CD_MS) return;
    this.defFailAt[who] = now;
    const a = who === 'player' ? this.player : this.bot;
    const h = this.headPos(a);
    this.defFailText[who] = this.popText(h.x, h.y - 10, text, '#ff9aa3', 22);
    if (who === 'player' && !remote && this.net && !this.net2) this.net.sendAction('def-fail', { c: code });
  }
  /** pausas del tutorial y momentos guiados en que el DEFENSIVO está bloqueado a propósito: sin aviso. (paso 6, B2) de vuelta del director: lo
   * del tutorial va en this.tut.defensiveGuided(), en el mismo lugar del || (todo es de solo lectura) */
  private defGuided() {
    return !!(this.remateCine || this.remateFall || this.tut.defensiveGuided() || this.paused || this.cineLock || this.duel || !this.unlocked('defensive'));
  }
  /** Botón DEFENSIVO: lo usa y, si no se activó, avisa por qué. */
  private dashPress(): boolean {
    const guided = this.defGuided();
    const pl = this.player;
    // (cambio 985, usuario) recogiendo la raqueta: primero se ve la recogida y al terminarla sale el DEFENSIVO (la pelota espera: pickupBallHold)
    if (!guided && !pl.racket && pl.ch.pickingUp && this.racketCtl.queueAfterPickup(pl, () => this.dashPress())) return true;
    const early = this.ball.s.x > NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH; // la pelota aún no llegó a la mitad de tu cuadro de saque
    const why = pl.racket ? 'racket' : this.serveLock ? 'serve' : this.phase !== 'rally' || this.lastHitter !== 'bot' || pl.vanished || early ? 'wait' : 'late';
    // (09-12-2026, usuario) CARGANDO GOLPE + DEFENSIVO: el DEFENSIVO manda; la carga se cancela ANTES (no cuenta como golpe para el Perfect Timing)
    if (this.charging && !guided) {
      this.stopCharge();
      this.timing.clear();
    }
    const ok = this.activateDash();
    if (ok) this.ev?.mark('defensive');
    if (ok) this.defEvoCtl.onDefensiveUsed(); // (15-12-2026) cuenta el uso (evolución del defensivo)
    if (ok) this.clearDefFail('player');
    if (!ok && !guided && !(this.net2 && petOfDefensive(getProfile().defensive))) this.defFail('player', why);
    return ok;
  }

  /**
   * (09-12-2026, usuario) TODOS los DEFENSIVOS: al pulsarlo con la pelota ya a su alcance (en tu cancha, a una altura que se pueda devolver), la
   * pelota se QUEDA donde está mientras dura la animación del defensivo y la devuelve desde ahí: ya no falla porque la pelota siga su vuelo (es la
   * única habilidad de recuperación). Todos los defensivos piden su punto a dashPlan(): con la pelota retenida, dashPlan devuelve el punto de la
   * pelota AHORA (con el tiempo mínimo de su animación). Sin alcance (pelota lejos, alta o aún por pasar la red) queda la previsión de siempre.
   * 1v1 online: el rival recibe 'ball-hold' y deja quieta también la suya; en 2v2 online no se retiene (descuadraría a los bots del host).
   */
  defBallHold = false;
  defHoldUntil = 0;
  /** (red) hasta cuándo (performance.now) se retiene la pelota porque el rival usó su DEFENSIVO; su golpe (o 'ball-hold' 0) la suelta */
  netBallHoldUntil = 0;
  /** (10-12-2026) ALAS DE FUEGO: hasta cuándo (performance.now) la pelota queda quieta mientras te preparas para saltar */
  private prepBallHoldUntil = 0;
  /** (cambio 988) ¿la pelota ya pasó la red y llegó a la zona desde la que se puede usar el DEFENSIVO (DEF_HOLD_DEPTH de tu cuadro de saque)? */
  defDeep() {
    return this.ball.s.x <= NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
  }
  private activateDash(): boolean {
    if (!this.player.racket) this.skipPickup(this.player); // recogiendo la raqueta (ya no está en el suelo): el DEFENSIVO corta la recogida
    // (09-12-2026, usuario) solo se retiene si la pelota del rival ya pasó la red y avanzó hasta un poco antes de la mitad de tu cuadro de saque
    // (DEF_HOLD_DEPTH de la distancia red - línea de saque); antes de eso, el DEFENSIVO de siempre (previsión de su vuelo)
    const deep = this.defDeep();
    // (09-12-2026, usuario: "me dejó activarlo muy antes") en el peloteo normal el DEFENSIVO no se activa hasta que la pelota del rival pasó la red y llegó
    // casi a la mitad de TU cuadro de saque (los puntos guiados del tutorial llevan sus propias reglas en activateDashCore)
    if (this.phase === 'rally' && this.lastHitter === 'bot' && !this.serving && !this.defGuided() && !deep) return false;
    // (09-12-2026, usuario) con la pelota ALTA (sobre DEF_HOLD_MAX_Z) no se retiene: el DEFENSIVO va a donde va a caer (dashPlan) y la devuelve al bajar
    this.defBallHold = !this.net2 && this.phase === 'rally' && this.lastHitter === 'bot' && !this.serving && this.ball.s.vx < 0 && deep && this.ball.s.z <= DEF_HOLD_MAX_Z && !!this.defContactNow(0);
    const ok = this.activateDashCore();
    if (ok && this.defBallHold && this.shot.dashHit) {
      // se retiene lo que tarde su animación en llegar, con margen (si su golpe no sale, se suelta sola)
      const ms = Math.min(DEF_HOLD_MAX_MS, this.shot.dashHit.t * 1000 + 900);
      this.defHoldUntil = performance.now() + ms;
      this.net?.sendAction('ball-hold', { ms });
    } else this.defBallHold = false;
    return ok;
  }
  private botHoldZoneX(...a: Parameters<BotDriver['botHoldZoneX']>): ReturnType<BotDriver['botHoldZoneX']> {
    return this.botDriver.botHoldZoneX(...a);
  }
  botDefHeld(...a: Parameters<BotDriver['botDefHeld']>): ReturnType<BotDriver['botDefHeld']> {
    return this.botDriver.botDefHeld(...a);
  }
  private botHoldReachable(...a: Parameters<BotDriver['botHoldReachable']>): ReturnType<BotDriver['botHoldReachable']> {
    return this.botDriver.botHoldReachable(...a);
  }
  private defHeld(): boolean {
    if (!this.defBallHold) return false;
    if (this.shot.dashHit && performance.now() < this.defHoldUntil && this.phase === 'rally' && this.lastHitter === 'bot') return true;
    this.releaseDefHold();
    return false;
  }
  /**
   * (cambio 985, usuario) DEFENSIVO pedido mientras recoge la raqueta (tú o el rival bot; RacketLostCtl.queueAfterPickup): la pelota que le llega se
   * queda quieta al entrar en su zona de retención (la misma del DEFENSIVO) hasta que termina la recogida y sale el DEFENSIVO. 1v1 online: tu
   * teléfono avisa 'ball-hold' (el otro la deja quieta también); el rival online decide la suya en su teléfono. Sin 2v2 online.
   */
  private pickupHoldSent = false;
  private pickupBallHold(): boolean {
    if (this.phase !== 'rally' || this.net2) return false;
    const s = this.ball.s;
    const rc = this.racketCtl;
    const mine = rc.pickupQueued(this.player) && this.lastHitter === 'bot' && s.vx < 0 && s.x <= NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
    const bot = !this.net && !this.doubles && rc.pickupQueued(this.bot) && this.lastHitter === 'player' && s.vx > 0 && s.x >= this.botHoldZoneX();
    if (mine && !this.pickupHoldSent) {
      this.pickupHoldSent = true;
      this.net?.sendAction('ball-hold', { ms: Math.round(rc.pickupLeftMs(this.player) + 200) });
    }
    if (!mine) this.pickupHoldSent = false;
    return mine || bot;
  }
  private releaseDefHold() {
    if (!this.defBallHold) return;
    this.defBallHold = false;
    this.net?.sendAction('ball-hold', { ms: 0 }); // el rival la suelta también (su propio golpe llega aparte)
  }
  /** Punto de contacto de la pelota AHORA (sin previsión) si se puede devolver con el DEFENSIVO; null si no. */
  private defContactNow(minT: number): { x: number; y: number; z: number; t: number } | null {
    const s = this.ball.s;
    const reachable = s.x >= P_X[0] - DASH_BACK_REACH && s.x <= P_X[1] + 30 && s.y >= Y_MIN - 30 && s.y <= Y_MAX + 30 && s.z <= this.defensiveMaxZ() && s.x <= NET_X - 30;
    if (!reachable || !this.inDefensiveCourt(s.x, s.y)) return null;
    return { x: s.x, y: s.y, z: s.z, t: minT };
  }

  /** DASH: desaparece y reaparece donde llegará la pelota. */
  private activateDashCore(): boolean {
    if (this.remateCine || this.remateFall) return false;
    const tutDef = this.tut.defensive(); // (paso 5) la guía decide el DEFENSIVO (guideDefensive); null = sigue lo normal
    if (tutDef !== null) return tutDef;
    if (this.paused || this.cineLock || this.duel || !this.unlocked('defensive')) return false;
    // (07-12-2026) sin raqueta, durante el saque o sin pelota que devolver: el aviso lo da dashPress (breve y una vez cada 5 s)
    if (this.player.racket || this.serveLock) return false;
    if (this.phase !== 'rally' || this.lastHitter !== 'bot' || this.player.vanished) return false;
    // poder DESTELLO del defensivo (tienda): teletransporte + revés
    if (getProfile().defensive === 'blink') return this.startBlink();
    // RELÁMPAGO (épico): azul neón, rayo hasta la pelota con rastro de rayos en el suelo + revés
    if (getProfile().defensive === 'lightning') return this.startLightning();
    if (getProfile().defensive === 'flash') return this.startFlash();
    // (usuario) EMBESTIDA (DEFENSIVO del PERRO): se congela la jugada y el perro devuelve de un cabezazo
    if (petOfDefensive(getProfile().defensive)) { // (09-12-2026) EMBESTIDA de JAMES o COLETAZO de FLACA
      // 2v2 online: congelar UN teléfono descuadraría a los bots del host y al compañero (como TIEMPO LENTO)
      if (this.net2) {
        const hd = this.headPos(this.player);
        this.popText(hd.x, hd.y, 'Aún no en 2v2 online', '#cfe0ff', 22);
        return false;
      }
      return this.startDogDef();
    }
    // (09-12-2026, usuario) METEORO (legendario, id 'slowmo': reemplaza a TIEMPO LENTO): salto altísimo y caída en picada de fuego sobre la pelota.
    // No frena el mundo: vale también en el 2v2 online. (La cinemática anterior de TIEMPO LENTO sigue solo con localStorage 'dev.slowmoCine' = '1')
    if (getProfile().defensive === 'slowmo') return this.slowmoCineOn() && !this.net2 ? this.startSlowmo() : this.startMeteor();
    // SOMBRA (clon que corre y cambio de lugar) y SUPERSALTO (salto hasta el punto)
    if (getProfile().defensive === 'shadow') return this.startShadow();
    if (getProfile().defensive === 'jump') return this.startJump();
    if (getProfile().defensive === 'wings') return this.startWings(); // (12-12-2026) ALAS DE FUEGO (épico)
    // PATINAJE (patinas dejando un camino de hielo). (cambio 985, usuario) sin VOLTERETA
    if (getProfile().defensive === 'skate') return this.startSkate();
    // DASH avanzado: sprint visible hacia la pelota (dev.dashSprint = '0' → el teletransporte de siempre, abajo)
    if (this.dashSprintOn()) return this.startDashSprint();
    // DASH = devolución ASEGURADA: se busca un punto de golpeo antes del 2º bote (también si la pelota
    // aún no ha pasado la red). Con tiempo, teletransporte normal; si va justo, uno rápido.
    const normal = this.dashPlan(DASH_WARP.out + DASH_WARP.delay + DASH_WARP.in + 0.02);
    const plan = normal ?? this.dashPlan(DASH_WARP.fastOut + DASH_WARP.fastIn + 0.02);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const fast = !normal;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);

    const pl = this.player;
    this.stopCharge();
    const h0 = this.headPos(pl);
    this.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    pl.vanished = true;
    this.shot.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty };
    this.portalFx(pl.x, pl.y);
    // en red el rival ve los mismos portales y la reaparición (netRemoteWarp)
    this.net?.sendAction('defensive', {
      kind: 'warp',
      x: pl.x,
      y: pl.y,
      tx,
      ty,
      out: (fast ? DASH_WARP.fastOut : DASH_WARP.out) * 1000,
      in: (fast ? DASH_WARP.fastIn : DASH_WARP.in) * 1000,
      delay: fast ? 0 : DASH_WARP.delay * 1000,
    });
    this.tweens.add({
      targets: pl,
      warp: 0,
      duration: (fast ? DASH_WARP.fastOut : DASH_WARP.out) * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        pl.x = tx;
        pl.y = ty;
        this.portalFx(tx, ty);
        this.tweens.add({
          targets: pl,
          warp: 1,
          duration: (fast ? DASH_WARP.fastIn : DASH_WARP.in) * 1000,
          delay: fast ? 0 : DASH_WARP.delay * 1000,
          ease: 'Back.easeOut',
          onComplete: () => (pl.vanished = false),
        });
      },
    });
    return true;
  }

  /** clon de SOMBRA en marcha (del punto de salida al de golpeo) */
  shadowRun: { ch: Character; from: { x: number; y: number }; to: { x: number; y: number }; t: number; dur: number; ghosts: number; puff: { t: number } } | null = null;

  /**
   * SOMBRA: un clon oscuro de tu personaje sale corriendo hasta donde llegará la pelota; tú te quedas quieto. Al llegar
   * cambias tu lugar con él (te apareces allí y el clon se deshace) y devuelves: golpe asegurado como el DASH (dashHit).
   */
  private startShadow(): boolean {
    const pl = this.player;
    const plan = this.dashPlan(SHADOW.runMin + 0.08);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.08, SHADOW.runMin, SHADOW.runMax);
    this.stopCharge();
    stopMotion(this.motion);
    this.endShadowRun();
    // el clon: tu mismo personaje, teñido de sombra morada y algo transparente, corriendo
    const clone = new Character(this, 0, 0, playerLook(getProfile().skin), 'back', { inMatch: true });
    for (const sp of spritesIn(clone)) sp.setTint(SHADOW.tint);
    clone.setAlpha(SHADOW.alpha);
    clone.setSprint(true, ty - pl.y);
    this.shadowRun = { ch: clone, from: { x: pl.x, y: pl.y }, to: { x: tx, y: ty }, t: 0, dur, ghosts: 0, puff: { t: 0 } };
    pl.vanished = true; // te quedas quieto (y sin golpe normal) hasta el cambio
    pl.ch.setMoving(false, 0);
    this.shot.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty };
    const p = project(pl.x, pl.y);
    this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this, 'dash-shadow');
    const h = this.headPos(pl);
    this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    // el rival ve el mismo clon corriendo y el cambio de lugar (netRemoteDefensive)
    this.net?.sendAction('defensive', { kind: 'shadow', x: pl.x, y: pl.y, tx, ty, ms: dur * 1000 });
    this.updateShadowRun(0);
    return true;
  }

  /** Mueve el clon de SOMBRA; al llegar al punto, cambio de lugar (tú apareces allí). */
  private updateShadowRun(dt: number) {
    const r = this.shadowRun;
    if (!r) return;
    if (this.phase !== 'rally' || this.lastHitter === 'player') return this.endShadowRun();
    r.t += dt;
    const k = Math.min(1, r.t / r.dur);
    const x = r.from.x + (r.to.x - r.from.x) * k;
    const y = r.from.y + (r.to.y - r.from.y) * k;
    const p = project(x, y);
    r.ch.setPosition(p.sx, p.sy).setScale(p.s * VIEW.CHAR_K).setDepth(p.sy);
    // estela de sombras detrás del clon
    if (r.ghosts < 3 && r.t >= (r.dur / 4) * (r.ghosts + 1)) this.dashFx.ghost(r.ch, r.ghosts++, r.ch.depth);
    this.shadowTrailPuff(r.ch, r.puff);
    if (k < 1) return;
    // CAMBIO DE LUGAR: humo morado donde estabas, apareces en el punto y el clon se deshace
    const pl = this.player;
    this.portalFx(pl.x, pl.y, 0x5a32b8, 0xd4bfff);
    this.shadowSmokeFx(pl.x, pl.y, false);
    pl.x = r.to.x;
    pl.y = r.to.y;
    pl.vanished = false;
    pl.warp = 1;
    this.portalFx(pl.x, pl.y, 0x9a6bff, 0xffffff);
    this.shadowSmokeFx(pl.x, pl.y, true);
    this.cameras.main.shake(90, 0.004);
    this.endShadowRun();
  }

  /** Quita el clon de SOMBRA (con un humito) y te devuelve el control si seguías esperando el cambio. */
  endShadowRun() {
    const r = this.shadowRun;
    if (!r) return;
    this.shadowRun = null;
    this.tweens.add({ targets: r.ch, alpha: 0, duration: 160, onComplete: () => r.ch.destroy() });
    if (this.player.vanished && !this.shot.dashHit) this.player.vanished = false;
  }

  /**
   * SUPERSALTO: salto en parábola hasta donde llegará la pelota (te ves en el aire, con sombras de estela) y caída con
   * onda de choque y polvo. Durante el vuelo no golpeas; al caer, devolución asegurada como el DASH (dashHit).
   */
  private startJump(): boolean {
    const pl = this.player;
    const plan = this.dashPlan(JUMP.airMin + 0.06);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.06, JUMP.airMin, JUMP.airMax);
    this.stopCharge();
    stopMotion(this.motion);
    const from = { x: pl.x, y: pl.y };
    pl.vanished = true; // en el aire: sin moverse ni golpe normal
    pl.ch.setMoving(false, 0);
    this.shot.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty };
    // despegue: polvo e impulso
    this.dustFx(pl.x, pl.y);
    this.jumpTakeoffFx(pl.x, pl.y);
    this.takeoffSquash(pl);
    sfx(this, 'dash-jump');
    const h0 = this.headPos(pl);
    this.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    navigator.vibrate?.(25);
    // el rival ve el mismo salto en parábola y la caída (netRemoteDefensive)
    this.net?.sendAction('defensive', { kind: 'jump', x: from.x, y: from.y, tx, ty, ms: dur * 1000 });
    const st = { k: 0, ghosts: 0 };
    this.tweens.add({
      targets: st,
      k: 1,
      duration: dur * 1000,
      ease: 'Linear',
      onUpdate: () => {
        if (!pl.vanished) return; // el punto terminó o se canceló
        pl.x = from.x + (tx - from.x) * st.k;
        pl.y = from.y + (ty - from.y) * st.k;
        pl.lift = 4 * JUMP.height * st.k * (1 - st.k);
        if (st.ghosts < 3 && st.k >= (st.ghosts + 1) / 4) {
          this.renderActorPose(pl);
          this.dashFx.ghost(pl.ch, st.ghosts++, pl.ch.depth);
        }
      },
      onComplete: () => {
        pl.lift = 0;
        if (!pl.vanished) return;
        pl.x = tx;
        pl.y = ty;
        pl.vanished = false;
        this.jumpLandFx(tx, ty, true, pl);
      },
    });
    return true;
  }

  /**
   * (12-12-2026) ALAS DE FUEGO (DEFENSIVO ÉPICO): le salen alas de fuego, vuela en arco (más alto que el SUPERSALTO)
   * hasta la pelota soltando plumas encendidas y cae con una explosión de fuego. Devolución asegurada como el SUPERSALTO (dashHit).
   * El rival online ve lo mismo (aviso 'defensive' kind wings → netRemoteDefensive / net2Defensive). Efectos: fx/fireWings.ts.
   */
  /**
   * (09-12-2026, usuario) ALAS DE FUEGO y METEORO: antes de despegar, en el suelo, el cuadro 1 de golpes-8 y el cuadro 2 quieto (SUPER_JUMP_PREP: simula
   * el salto); despega con el cuadro 4 y el polvo (y sonido) del SUPER SMASH; al pasar la mitad del vuelo, ya bajando, el cuadro 3; al llegar golpea con
   * los cuadros que siguen (dashHit.smashHit). `fly` arranca el vuelo (lo hace cada defensivo). Sin la hoja del SUPER SMASH, despega al tiro.
   */
  /** devuelve los s de preparación (0 = sin la hoja del SUPER SMASH: despegó al tiro). `prep` = METEOR_PREP en el METEORO (cuadro 2 = 0,3 s) */
  private superJumpPrep(fly: () => void, prep: { f1: number; hold: number } = SUPER_JUMP_PREP): number {
    const pl = this.player;
    if (!pl.ch.rematePose(0)) {
      sfx(this, 'jump-super-smash', 0.55); // (10-12-2026, usuario) el sonido del salto del SUPER SMASH
      fly();
      return 0;
    }
    this.time.delayedCall(prep.f1 * 1000, () => {
      if (pl.vanished) pl.ch.rematePose(1);
    });
    this.time.delayedCall((prep.f1 + prep.hold) * 1000, () => {
      if (!pl.vanished || this.phase !== 'rally') return void pl.ch.releaseRemate();
      pl.ch.rematePose(3);
      defFx.superSmashTakeoff(this, pl.x, pl.y, pl.ch.depth);
      fly();
    });
    return prep.f1 + prep.hold;
  }
  private startWings(): boolean {
    const pl = this.player;
    // (10-12-2026, usuario) la pelota se QUEDA QUIETA mientras te preparas (cuadros 1 y 2 de golpes-8, el 2 quieto 0,5 s) y sigue al despegar: el vuelo se
    // planea desde el despegue y el reloj del DEFENSIVO suma la preparación (dashHit.t). En 2v2 online no se congela (como la pausa del DEFENSIVO)
    const freeze = !this.net2;
    const prepS = SUPER_JUMP_PREP_S;
    const plan = this.dashPlan(WINGS.airMin + 0.06 + (freeze ? 0 : prepS));
    if (!plan) return false;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.06 - (freeze ? 0 : prepS), WINGS.airMin, WINGS.airMax);
    this.stopCharge();
    stopMotion(this.motion);
    const from = { x: pl.x, y: pl.y };
    pl.vanished = true; // preparándose y en el aire: sin moverse ni golpe normal
    pl.ch.setMoving(false, 0);
    this.shot.dashHit = { t: plan.t + (freeze ? prepS : 0), elapsed: 0, x: tx, y: ty, smashHit: true };
    const h0 = this.headPos(pl);
    this.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#ffb35a', 26);
    navigator.vibrate?.(25);
    if (freeze) this.prepBallHoldUntil = performance.now() + prepS * 1000;
    const realPrep = this.superJumpPrep(() => {
      this.prepBallHoldUntil = 0; // despegó: la pelota sigue
      wingsTakeoff(this, pl.x, pl.y); // (10-12-2026, usuario) suena el salto del SUPER SMASH (superJumpPrep)
      // el rival ve el vuelo desde el despegue (la preparación no viaja)
      this.net?.sendAction('defensive', { kind: 'wings', x: from.x, y: from.y, tx, ty, ms: dur * 1000 });
      const wings = attachFireWings(this, pl.ch, dur * 1000 + 80, true); // (10-12-2026) de espaldas: delante del cuerpo
      const st = { k: 0 };
      const jump = { f: 3 };
      this.tweens.add({
        targets: st,
        k: 1,
        duration: dur * 1000,
        ease: 'Linear',
        onUpdate: () => {
          if (!pl.vanished) {
            pl.ch.releaseRemate();
            return void wings.stop(); // el punto terminó o se canceló
          }
          pl.x = from.x + (tx - from.x) * st.k;
          pl.y = from.y + (ty - from.y) * st.k;
          pl.lift = 4 * WINGS.height * st.k * (1 - st.k);
          applySuperJump(pl.ch, st.k, jump);
        },
        onComplete: () => {
          pl.lift = 0;
          wings.stop();
          if (!pl.vanished) return void pl.ch.releaseRemate();
          pl.x = tx;
          pl.y = ty;
          pl.vanished = false;
          this.wingsLandFx(tx, ty, true, pl);
        },
      });
    });
    if (freeze && realPrep > 0) this.net?.sendAction('ball-hold', { ms: Math.round(realPrep * 1000) }); // 1v1 online: el rival también la deja quieta
    else if (freeze && this.shot.dashHit) this.shot.dashHit.t -= prepS; // sin la hoja del SUPER SMASH despega al tiro: no hubo preparación que esperar
    return true;
  }
  private startMeteor(): boolean {
    return this.meteorCtl.startMeteor();
  }
  meteorLandFx(x: number, y: number, mine: boolean, a?: Actor) {
    return this.meteorCtl.meteorLandFx(x, y, mine, a);
  }

  /** ALAS DE FUEGO (caída): explosión de fuego, agachado, temblor y vibración. Usuario y rival online. */
  wingsLandFx(x: number, y: number, mine: boolean, a?: Actor) {
    wingsLand(this, x, y);
    if (a) this.landSquash(a);
    this.cameras.main.shake(190, mine ? 0.012 : 0.008);
    if (mine) navigator.vibrate?.([30, 20, 60]);
  }

  /**
   * SUPERSALTO / VOLTERETA (despegue): se agacha un instante y se estira al salir, como un salto de verdad (antes el dibujo subía rígido,
   * en la misma pose). Dura menos que el vuelo más corto (0,42 s), así que no se pisa con el agachado del aterrizaje. Usuario y rival online.
   */
  takeoffSquash(a: Actor) {
    a.squat = 0.9;
    this.tweens.add({ targets: a, squat: -0.55, duration: 110, ease: 'Quad.easeOut', onComplete: () => this.tweens.add({ targets: a, squat: 0, duration: 220, ease: 'Sine.easeInOut' }) });
  }

  /** SUPERSALTO (aterrizaje): se agacha al caer y se levanta. */
  landSquash(a: Actor) {
    this.tweens.killTweensOf(a); // sin restos del estirado del despegue
    a.squat = 1;
    this.tweens.add({ targets: a, squat: 0, duration: 280, ease: 'Quad.easeOut' });
  }
  /** Aterrizaje del SUPERSALTO: onda de choque doble en el suelo, polvo, temblor corto y vibración. */
  jumpLandFx(x: number, y: number, mine = true, a?: Actor) {
    defFx.jumpLand(this, x, y);
    if (a) this.landSquash(a);
    this.cameras.main.shake(170, mine ? 0.011 : 0.007);
    if (mine) navigator.vibrate?.([30, 20, 50]);
  }


  /** SUPERSALTO (despegue): anillo de impulso, destello y polvo que sale disparado hacia los lados. Compartido: usuario y rival online. */
  jumpTakeoffFx(x: number, y: number) {
    defFx.jumpTakeoff(this, x, y);
  }

  /**
   * SOMBRA (cambio de lugar): bocanada de humo negro que se abre donde estabas / donde apareces, con jirones morados que suben.
   * Va junto al portalFx del cambio, igual para usuario y rival online.
   */
  shadowSmokeFx(x: number, y: number, big: boolean) {
    defFx.shadowSmoke(this, x, y, big);
  }

  /** SOMBRA: jirón de humo negro que deja el clon al correr (a lo sumo uno cada 45 ms). `at` = último instante en que soltó uno. */
  shadowTrailPuff(ch: Character, at: { t: number }) {
    defFx.shadowTrailPuff(this, this.time.now, ch, at);
  }

  /** caminos de hielo vivos (PATINAJE): se quitan al empezar el punto siguiente */
  iceTrails = new Set<IceTrail>();

  newIceTrail() {
    const t = new IceTrail(this);
    this.iceTrails.add(t);
    t.onGone = () => this.iceTrails.delete(t);
    return t;
  }

  /**
   * PATINAJE: patinas en línea hasta donde llegará la pelota (sale rápido y se desliza al frenar, con el cuerpo inclinado) y
   * dejas un CAMINO DE HIELO que se derrite. Devolución asegurada como el DASH (dashHit). Números en logic/DefensiveMoves.ts.
   */
  private startSkate(): boolean {
    const pl = this.player;
    const plan = this.dashPlan(SKATE.minT + SKATE.lead);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - SKATE.lead, SKATE.minT, SKATE.maxT);
    this.stopCharge();
    stopMotion(this.motion);
    const from = { x: pl.x, y: pl.y };
    const to = { x: tx, y: ty };
    const dirX = Math.sign(ty - pl.y) || 1; // lado de pantalla hacia el que patina
    pl.vanished = true; // sin moverse ni golpe normal hasta llegar
    pl.ch.setMoving(false, 0);
    pl.ch.setSprint(true, dirX);
    this.shot.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty };
    const trail = this.newIceTrail();
    trail.add(from.x, from.y);
    const p = project(from.x, from.y);
    this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this, 'dash-destello', 0.7);
    const h0 = this.headPos(pl);
    this.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    navigator.vibrate?.(20);
    this.net?.sendAction('defensive', { kind: 'skate', x: from.x, y: from.y, tx, ty, ms: dur * 1000 });
    const st = { k: 0, ghosts: 0 };
    this.tweens.add({
      targets: st,
      k: 1,
      duration: dur * 1000,
      ease: 'Linear',
      onUpdate: () => {
        if (!pl.vanished) return trail.finish(); // el punto terminó o se canceló
        const e = skateEase(st.k);
        pl.x = from.x + (tx - from.x) * e;
        pl.y = from.y + (ty - from.y) * e;
        pl.spin = skateLean(from, to, st.k);
        trail.add(pl.x, pl.y);
        if (st.ghosts < 2 && st.k >= (st.ghosts + 1) / 3) {
          this.renderActorPose(pl);
          this.dashFx.ghost(pl.ch, st.ghosts++, pl.ch.depth);
        }
      },
      onComplete: () => {
        pl.spin = undefined;
        trail.finish();
        if (!pl.vanished) return;
        pl.x = tx;
        pl.y = ty;
        pl.vanished = false;
        pl.ch.setSprint(false, dirX, true); // frenada de la hoja, como el DASH
        iceSprayFx(this, tx, ty, dirX);
      },
    });
    return true;
  }

  /**
   * DESTELLO: el jugador desaparece dejando una estela de movimiento rápido (haces de luz y sombras por el camino),
   * reaparece donde la pelota va a pasar, con ella a su izquierda, y devuelve con un REVÉS (sprite de revés). La
   * devolución está asegurada igual que con el DASH (updateDashHit).
   */
  private startBlink(): boolean {
    const pl = this.player;
    const normal = this.dashPlan(BLINK.out + BLINK.in + BLINK.swingLead + 0.02);
    const plan = normal ?? this.dashPlan(BLINK.fastOut + BLINK.fastIn + 0.1);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const fast = !normal;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y + BLINK.side, Y_MIN, Y_MAX);
    const from = { x: pl.x, y: pl.y };
    this.stopCharge();
    pl.vanished = true;
    this.shot.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty, blink: true };

    // estela: haces de luz de donde estaba a donde aparece + sombras del personaje por el camino
    const a = project(from.x, from.y);
    const b = project(tx, ty);
    const k = a.s * VIEW.CHAR_K;
    this.dashFx.burst(a.sx, a.sy, k, pl.ch.depth, 0x45d9ff);
    sfx(this, 'dash-destello');
    if (Math.hypot(tx - from.x, ty - from.y) > 40) {
      for (let i = 0; i < 3; i++) {
        const f = (i + 1) / 4;
        pl.x = from.x + (tx - from.x) * f;
        pl.y = from.y + (ty - from.y) * f;
        this.renderActorPose(pl); // la sombra copia la pose en esa posición
        this.dashFx.ghost(pl.ch, i, pl.ch.depth);
      }
      pl.x = from.x;
      pl.y = from.y;
      this.renderActorPose(pl);
    }
    this.dashFx.streak(a.sx, a.sy - 70 * k, b.sx, b.sy - 70 * k, k, pl.ch.depth);
    this.portalFx(from.x, from.y, 0x45d9ff, 0xd9f7ff);
    const h = this.headPos(pl);
    this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    // en red el rival ve la misma estela, portales y reaparición (netRemoteWarp)
    this.net?.sendAction('defensive', { kind: 'blink', x: from.x, y: from.y, tx, ty, out: (fast ? BLINK.fastOut : BLINK.out) * 1000, in: (fast ? BLINK.fastIn : BLINK.in) * 1000, delay: 0 });

    this.tweens.add({
      targets: pl,
      warp: 0,
      duration: (fast ? BLINK.fastOut : BLINK.out) * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        pl.x = tx;
        pl.y = ty;
        this.portalFx(tx, ty, 0x45d9ff, 0xd9f7ff);
        this.tweens.add({
          targets: pl,
          warp: 1,
          duration: (fast ? BLINK.fastIn : BLINK.in) * 1000,
          ease: 'Back.easeOut',
          onComplete: () => (pl.vanished = false),
        });
      },
    });
    return true;
  }

  /**
   * RELÁMPAGO (DEFENSIVO ÉPICO, 18-11-2026): el personaje se vuelve azul neón un instante, se convierte en un rayo que cruza la cancha
   * (casi un teletransporte: rayo + rastro de rayos y marcas chamuscadas en el suelo) y aparece junto a la pelota para devolver de revés.
   * Mismos tiempos y garantía de devolución que el DESTELLO (dashHit con blink). En red: 'defensive' kind 'lightning' (netRemoteWarp).
   */
  private startLightning(): boolean {
    const pl = this.player;
    const normal = this.dashPlan(LIGHTNING.chg + LIGHTNING.out + LIGHTNING.in + LIGHTNING.swingLead + 0.02);
    const plan = normal ?? this.dashPlan(LIGHTNING.fastChg + LIGHTNING.fastOut + LIGHTNING.fastIn + 0.1);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const fast = !normal;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y + LIGHTNING.side, Y_MIN, Y_MAX);
    const from = { x: pl.x, y: pl.y };
    const chg = (fast ? LIGHTNING.fastChg : LIGHTNING.chg) * 1000;
    const out = (fast ? LIGHTNING.fastOut : LIGHTNING.out) * 1000;
    const inn = (fast ? LIGHTNING.fastIn : LIGHTNING.in) * 1000;
    this.stopCharge();
    stopMotion(this.motion);
    pl.vanished = true; // quieto (y sin golpe normal) hasta que reaparece
    pl.ch.setMoving(false, 0);
    this.shot.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty, blink: true };
    this.lightningWarp(pl, from, { x: tx, y: ty }, chg, out, inn);
    const h = this.headPos(pl);
    this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    // en red el rival ve lo mismo (netRemoteWarp): lo decide este teléfono, el otro solo lo muestra
    this.net?.sendAction('defensive', { kind: 'lightning', x: from.x, y: from.y, tx, ty, chg, out, in: inn, delay: 0 });
    return true;
  }

  /**
   * La coreografía del RELÁMPAGO sobre `a` (el jugador, el bot o el rival online): azul neón (`chg` ms) → rayo + rastro en el suelo y
   * desaparece (`out`) → aparece en `to` (`inn`). La misma en los tres casos; `a.vanished` lo pone quien la llama.
   */
  lightningWarp(a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, chg: number, out: number, inn: number) {
    const anchor = () => {
      const f = project(a.x, a.y);
      return { x: f.sx, y: f.sy, headY: this.headPos(a).y };
    };
    lightningBodyFx(this, anchor, chg + out + inn + 220, a.ch, undefined, true);
    sfx(this, 'dash-electirco-1', 0.8);
    this.tweens.add({
      targets: a,
      warp: 0,
      delay: chg,
      duration: out,
      ease: 'Quad.easeIn',
      onStart: () => {
        const pa = project(from.x, from.y);
        const pb = project(to.x, to.y);
        const head = pa.sy - this.headPos(a).y;
        lightningDashFlash(this, pa.sx, pa.sy, pb.sx, pb.sy, pa.s, head);
        lightningFloorTrail(this, pa.sx, pa.sy, pb.sx, pb.sy, pa.s * VIEW.CHAR_K);
      },
      onComplete: () => {
        a.x = to.x;
        a.y = to.y;
        this.tweens.add({ targets: a, warp: 1, duration: inn, ease: 'Back.easeOut', onComplete: () => (a.vanished = false) });
      },
    });
  }
  private startSlowmo(): boolean {
    return this.slowCtl.startSlowmo();
  }
  private updateSlowmoHit(d: NonNullable<ShotFlags['dashHit']>, dt: number) {
    return this.slowCtl.updateSlowmoHit(d, dt);
  }
  slowmoCamera() {
    return this.slowCtl.slowmoCamera();
  }
  private startFlash(): boolean {
    return this.samuraiCtl.startFlash();
  }
  private flashReturn() {
    return this.samuraiCtl.flashReturn();
  }
  // (paso 6) vive en match/powers/DogDefenseCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private startDogDef(): boolean {
    return this.dogCtl.startDogDef();
  }
  // (paso 6) vive en match/powers/DogDefenseCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private dogReturn(): boolean {
    return this.dogCtl.dogReturn();
  }
  // (paso 6) vive en match/powers/DogDefenseCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  netRemoteDog(d: ActionMsg['data']) {
    return this.dogCtl.netRemoteDog(d);
  }
  // (paso 6) vive en match/powers/DogDefenseCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private tickDogDef() {
    return this.dogCtl.tickDogDef();
  }
  slowmoAbort() {
    return this.slowCtl.slowmoAbort();
  }
  get slowmoActive() {
    return this.slowCtl.slowmoActive;
  }
  set slowmoActive(v: SlowDashCtl['slowmoActive']) {
    this.slowCtl.slowmoActive = v;
  }

  /**
   * Punto donde el DASH devuelve la pelota: el primero a partir de `minT` s en el campo del jugador,
   * alcanzable (dentro de su zona y a altura de golpe) y ANTES del 2º bote. Prefiere tras el 1er bote;
   * si no hay, volea. null = imposible (va a la red o bota dos veces antes).
   */
  defensiveMaxZ() {
    return this.ball.power || this.serving ? DEFENSIVE_CONTACT_Z : DEFENSIVE_AIR_MAX_Z;
  }

  private inDefensiveCourt(x: number, y: number) {
    const racketX = clamp(x - 15, P_X[0], P_X[1]) + 15;
    const racketY = clamp(y, Y_MIN, Y_MAX);
    return Math.hypot(x - racketX, (y - racketY) * 1.25) <= HIT_RANGE * 0.4;
  }

  dashPlan(minT: number): { x: number; y: number; z: number; t: number } | null {
    if (this.defBallHold) return this.defContactNow(minT); // (09-12-2026) pelota retenida: el punto es donde está ahora
    const s = { ...this.ball.s };
    let bounces = this.bounces;
    let volley: { x: number; y: number; z: number; t: number } | null = null;
    let aerial: { x: number; y: number; z: number; t: number; bounced: boolean } | null = null;
    const maxZ = this.defensiveMaxZ();
    const dt = 1 / 120;
    for (let t = 0; t < 4; t += dt) {
      const ev = stepBall(s, dt);
      if (ev === 'net') return null;
      if (ev === 'bounce' && s.x < NET_X && ++bounces >= 2) break;
      if (t < minT || s.x > NET_X - 30) continue;
      const reachable = s.x >= P_X[0] - DASH_BACK_REACH && s.x <= P_X[1] + 30 && s.y >= Y_MIN - 30 && s.y <= Y_MAX + 30 && s.z <= maxZ;
      if (!reachable || !this.inDefensiveCourt(s.x, s.y)) continue;
      const contact = { x: s.x, y: s.y, z: s.z, t };
      if (s.z <= DEFENSIVE_CONTACT_Z) {
        if (bounces >= 1) return contact;
        volley ??= contact;
      } else if (!aerial || (bounces >= 1 && !aerial.bounced)) {
        aerial = { ...contact, bounced: bounces >= 1 };
      }
    }
    return volley ?? aerial;
  }

  /**
   * La previsión lleva al jugador al punto. El golpe espera el contacto con la pelota real.
   */
  private updateDashHit(dt: number) {
    const d = this.shot.dashHit;
    if (!d) return;
    if (d.slowmo) {
      this.updateSlowmoHit(d, dt);
      return;
    }
    const s = this.ball.s;
    const pl = this.player;
    if (this.phase !== 'rally' || this.lastHitter === 'player' || this.rallyForcedShot || s.vx >= 0 || this.bounces >= 2 || s.x < P_X[0] - DASH_BACK_REACH) {
      this.shot.dashHit = null;
      return;
    }
    if (d.sprint) {
      const r = guaranteeStep(d, dt, {
        rally: true,
        playerHit: false,
        running: this.dashRun !== null,
        px: pl.x,
        py: pl.y,
        ballOk: s.x < NET_X && !this.serving && this.defensiveContact(pl, s) !== null,
      });
      if (r === 'drop') this.shot.dashHit = null;
      else if (r === 'force') {
        this.shot.dashHit = null;
        this.forcedHit();
      }
      return;
    }
    d.elapsed += dt;
    if (this.serving || s.x >= NET_X || d.elapsed < d.t) return;
    if (d.flash) {
      if (this.flashReturn()) this.shot.dashHit = null;
      return;
    }
    if (d.dog) {
      if (this.dogReturn()) this.shot.dashHit = null;
      return;
    }
    if (this.defensiveContact(pl, s)) {
      this.shot.dashHit = null;
      // (09-12-2026, usuario) ALAS DE FUEGO / METEORO: el golpe sigue la hoja del SUPER SMASH (los cuadros tras el 4 del salto)
      if (d.smashHit && pl.ch.rematePose(3)) {
        pl.ch.swing(true, true, true);
        pl.ch.holdFollowThrough(6, 300); // cuadro 7 durante 0,3 s tras impactar en el 5 y pasar por el 6
        this.forcedHit(true, false);
      } else this.forcedHit(false, !!d.blink);
    }
  }
  private slowmoCineOn() {
    return this.slowCtl.slowmoCineOn();
  }
  private get slowDimA() {
    return this.slowCtl.slowDimA;
  }
  private set slowDimA(v: SlowDashCtl['slowDimA']) {
    this.slowCtl.slowDimA = v;
  }
  private updateSlowDash(realDt: number) {
    return this.slowCtl.updateSlowDash(realDt);
  }

  /** ¿DASH como sprint? (DASH.enabled y sin localStorage 'dev.dashSprint' = '0') */
  private dashSprintOn() {
    if (!DASH.enabled) return false;
    try {
      return localStorage.getItem('dev.dashSprint') !== '0';
    } catch {
      return true;
    }
  }

  /**
   * DASH avanzado: sprint visible (2,5× la velocidad normal, hasta 3,5× solo si hace falta) al punto donde la
   * devolución está asegurada. Mismo alcance y reglas que el DASH de siempre (sampleTrajectory = dashPlan).
   */
  private startDashSprint(): boolean {
    const pl = this.player;
    if (this.dashRun) return false;
    const bounds = { xMin: P_X[0], xMax: P_X[1], yMin: Y_MIN, yMax: Y_MAX };
    const box = { xMin: P_X[0] - DASH_BACK_REACH, xMax: P_X[1] + 30, yMin: Y_MIN - 30, yMax: Y_MAX + 30 };
    const planAt = (maxZ: number) => {
      const samples = sampleTrajectory(this.ball.s, this.bounces, stepBall, NET_X, HIT_MAX_Z, box, maxZ);
      return samples && planSprint(samples.filter(({ x, y }) => this.inDefensiveCourt(x, y)), pl, PLAYER_SPEED, bounds);
    };
    // (09-12-2026, usuario: "paró la pelota pero no llegó") con la pelota RETENIDA no se prevé su vuelo (no se mueve): se corre hasta donde está AHORA, y el
    // golpe se espera para cuando llegue (antes corría hasta donde la pelota iba a estar más tarde y la pelota se quedaba atrás)
    const held = this.defBallHold ? this.defContactNow(0) : null;
    const heldPlan = held ? planSprint([{ t: 3, x: held.x, y: held.y, good: true }], pl, PLAYER_SPEED, bounds) : null;
    if (heldPlan) heldPlan.t = arrivalTime(heldPlan.dist, heldPlan.mult, PLAYER_SPEED, { startS: heldPlan.startS ?? DASH.startS, landS: heldPlan.landS ?? DASH.landS });
    const plan = held ? heldPlan : planAt(DEFENSIVE_CONTACT_Z) ?? (this.defensiveMaxZ() > DEFENSIVE_CONTACT_Z ? planAt(DEFENSIVE_AIR_MAX_Z) : null);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    this.stopCharge();
    stopMotion(this.motion);
    this.dashRun = createRun({ x: pl.x, y: pl.y }, plan, PLAYER_SPEED);
    this.shot.dashHit = { t: plan.t, elapsed: 0, x: plan.x, y: plan.y, sprint: true };
    pl.ch.setSprint(true, this.dashRun.dirX);
    this.net?.sendAction('sprint-start', { dirX: this.dashRun.dirX, element: this.smashEl }); // element: su ESPECIAL equipado (el rival oye el DASH eléctrico con RAYO desde el primer dash)
    const p = project(pl.x, pl.y);
    this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this, dashSfx(this.smashEl));
    const h = this.headPos(pl);
    this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    return true;
  }

  /**
   * Cada fotograma (antes del movimiento normal): mueve al jugador por el sprint. Se cancela si ya hubo golpe
   * (normal, SMASH o INFERNO DRIVE: estos tienen prioridad), si hay cinemática especial o si acaba el peloteo.
   */
  private updateDashSprint(dt: number) {
    const r = this.dashRun;
    if (!r) return;
    const pl = this.player;
    if (shouldCancelRun({ rally: this.phase === 'rally', playerHit: this.lastHitter === 'player', specialActive: this.cineLock || this.inferno.executing })) {
      this.dashRun = null;
      pl.ch.setSprint(false, r.dirX, false); // si ya hay un golpe en marcha, el golpe manda
      this.net?.sendAction('sprint-end');
      return;
    }
    const st = stepRun(r, dt);
    pl.x = st.pos.x;
    pl.y = st.pos.y;
    if (st.ghosts.length) {
      this.renderActorPose(pl); // la sombra copia la pose en la posición real de este instante
      for (const i of st.ghosts) this.dashFx.ghost(pl.ch, i, pl.ch.depth);
    }
    if (st.entered === 'land') {
      pl.ch.setSprint(false, r.dirX, true);
      this.net?.sendAction('sprint-end');
    }
    if (st.phase === 'done') {
      this.dashRun = null;
      pl.ch.setSprint(false, r.dirX, false); // por si no hubo frenada (recorrido nulo)
      this.net?.sendAction('sprint-end'); // repetido no afecta (el rival ya no está en sprint)
      stopMotion(this.motion); // libre, con la inercia normal desde 0
    }
  }

  portalFx(x: number, y: number, col = 0x9b5cff, light = 0xe6d2ff) {
    defFx.portal(this, x, y, col, light);
  }

  /** (red) el rival tiene su ESPECIAL armado: se le ve el mismo brillo leve */
  netRivalArmed = false;
  /** brillo leve alrededor del personaje con el ESPECIAL armado (jugador / rival en red) */
  private smashGlow: Record<'player' | 'bot' | 'mate', Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse | null> = { player: null, bot: null, mate: null };
  /** (19-11-2026) 2v2 online: el COMPAÑERO tiene su ESPECIAL armado (su mismo brillo leve, con el color de su poder) */
  net2MateArmed = false;
  net2MateEl: SmashPower = 'fire';

  /**
   * ESPECIAL armado: brillo leve y suave del color del poder alrededor del personaje mientras dure el armado (sin preFX:
   * no se puede en los sprites dentro de un Container). Avisa de que el próximo golpe es el ESPECIAL.
   */
  private updateSmashGlow() {
    const sides: ['player' | 'bot' | 'mate', Actor, boolean, SmashPower][] = [
      ['player', this.player, this.smashArmed && this.phase !== 'over', this.smashEl],
      ['bot', this.bot, !!this.net && this.netRivalArmed && this.phase !== 'over', this.netRivalSmashEl],
    ];
    if (this.ally) sides.push(['mate', this.ally, this.net2 && this.allyRemote && this.net2MateArmed && this.phase !== 'over', this.net2MateEl]);
    for (const [k, a, on, el] of sides) {
      let g = this.smashGlow[k];
      if (!on || a.vanished || !smashArmedGlow(el)) {
        if (g) {
          g.destroy();
          this.smashGlow[k] = null;
        }
        continue;
      }
      const feet = project(a.x, a.y);
      const head = this.headPos(a);
      const h = Math.max(20, feet.sy - head.y);
      if (!g) {
        const col = SMASH_LOOK[el].ring;
        g = this.textures.exists('fx-inferno-glow')
          ? this.add.image(0, 0, 'fx-inferno-glow').setTint(col)
          : this.add.ellipse(0, 0, 100, 100, col, 0.5);
        g.setBlendMode(Phaser.BlendModes.ADD);
        this.smashGlow[k] = g;
      }
      const pulse = 0.22 + 0.08 * Math.sin(this.time.now / 260);
      g.setPosition(feet.sx, feet.sy - h * 0.5)
        .setDisplaySize(h * 1.25, h * 1.5)
        .setAlpha(pulse)
        .setDepth(a.ch.depth - 0.5); // detrás del personaje: un halo, no lo tapa
    }
  }

  /** Fin del punto con el ESPECIAL armado sin usar: se desarma y el botón queda listo otra vez (hay que volver a pulsarlo). */
  disarmUnusedSmash() {
    if (!this.smashArmed) return;
    this.smashArmed = false;
    this.superArmed = false;
    this.smashBtn.setArmed(false);
    this.smashBtn.resetCooldown();
    this.fadeOutSnd(this.smashSnd);
    this.smashSnd = null;
    this.net?.sendAction('smash-disarmed');
  }

  /** SMASH: la pelota se prende fuego; el siguiente golpe es una bola de fuego. */
  /**
   * 2v2 ONLINE: ESPECIAL y ULTIS normales congelan los 4 personajes en los dos teléfonos (net2ApplyAction, como el 1v1). La ULTI LEGENDARIA
   * (BOLA DE ENERGÍA, HURACÁN) aún no: su peloteo automático tiene al rival como víctima y no está adaptado a 2 rivales.
   */
  net2NoCine(): boolean {
    // solo la ULTI LEGENDARIA (peloteo automático con semilla): el ESPECIAL y las ULTIS normales ya se sincronizan (net2ApplyAction)
    if (!this.net2 || !isLegendaryInferno(getProfile().inferno)) return false;
    const h = this.headPos(this.player);
    this.popText(h.x, h.y, 'ULTI LEGENDARIA: aún no en 2v2 online', '#cfe0ff', 22);
    return true;
  }

  activateSmash(): boolean {
    if (this.remateFall || (this.remateCine && !this.bot.racket)) return false;
    const guided = this.tut.specialPress(); // (paso 6, B2) niveles 4, 5 y 8: el guion decide el ESPECIAL
    if (guided !== null) return guided;
    if (this.paused || this.cineLock || this.duel || this.phase === 'over' || this.phase === 'intro' || this.phase === 'pointover' || this.smashArmed || !this.unlocked('special')) return false; // (27-11-2026) ni con el punto terminado
    if (this.player.racket) return this.noRacketHint();
    if (this.serveLock) return this.serveLockHint();
    // REMATE en el aire contra un rival SIN RAQUETA (ULTI recibida): el ESPECIAL cancela el salto. Baja enseguida y el
    // golpe sale como ESPECIAL (no remate), la única forma de mandarlo ¡A LAS ESTRELLAS! con un globo en el círculo
    if (this.remateCine && this.bot.racket) this.cancelRemateForSmash();
    this.smashArmed = true;
    // sonido de CARGANDO, el mismo del golpe cargado (se apaga al golpear)
    this.smashSnd?.destroy();
    this.smashSnd = null;
    if (this.cache.audio.exists('cargando')) {
      this.smashSnd = this.sound.add('cargando', { volume: 0.7 });
      this.smashSnd.play();
    }
    // armado dentro de la ventana del globo: candidato a SMASH potenciado (antes de abrirse = demasiado pronto)
    this.superArmed = this.lob.windowOpenFor('player', this.player.x, this.player.y);
    this.smashBtn.setArmed(true);
    // la pelota NO cambia de color al pulsar: toma el color de tu poder recién cuando le pegas con el ESPECIAL
    // (playerHit: setSmashFlight + setPower). El aviso de "armado" es el botón y el sonido de carga.
    this.net?.sendAction('smash-armed', { element: this.smashEl }); // el rival sabe el color de tu poder
    return true;
  }
  // (paso 6) vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  onInfernoPoint() {
    return this.infernoCtl.onInfernoPoint();
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  ultiStart(owner: Who, victim: Actor) {
    return this.ultiCtl.ultiStart(owner, victim);
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  ultiBlocked(side: Who): boolean {
    return this.ultiCtl.ultiBlocked(side);
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private ultiTick() {
    return this.ultiCtl.ultiTick();
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  ultiAcceptRemote(): boolean {
    return this.ultiCtl.ultiAcceptRemote();
  }
  // (paso 6) vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  armInferno(): boolean {
    return this.infernoCtl.armInferno();
  }
  // (paso 6) vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  tryInferno(): boolean {
    return this.infernoCtl.tryInferno();
  }
  // (paso 6) vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  startInferno(c: { x: number; y: number }) {
    return this.infernoCtl.startInferno(c);
  }
  // (paso 6) vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  infernoDashStep(e: number, a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, sprites: Phaser.GameObjects.Sprite[], st: { sound: boolean; flashed?: boolean }, el: InfernoElement = 'fire') {
    return this.infernoCtl.infernoDashStep(e, a, from, to, sprites, st, el);
  }

  /**
   * Look del rival (el personaje que se ve al frente): en red el de SU personaje (opponent.skin; respaldo: rivalLook),
   * contra el BOT el otro personaje del catálogo. Sprite y mirada del INFERNO salen de aquí para que coincidan siempre.
   */
  rivalLk() {
    // TEMPORAL: mostrar NXO como rival online mientras revisamos sus nuevos movimientos.
    if (this.vsOpp) return lookForSkin('nxo', 'front', getProfile().skin);
    if (this.duo) return lookForSkin(this.duo.rival1, 'front', getProfile().skin); // (25-11-2026) 2v2 contra bots
    if (this.rivalPick) return lookForSkin(this.rivalPick, 'front', getProfile().skin);
    // En el tutorial 1v1, la cancha usa la misma rotación que la pantalla VS.
    if (this.tutorial && !this.doubles) return lookForSkin(tutorialRivalFor(getProfile().skin, getPlayer().level), 'front', getProfile().skin);
    return rivalLook(getProfile().skin);
  }

  /** (25-11-2026) personaje del 2.º rival del 2v2: el de la búsqueda (contra bots) o el tuyo de frente (online, como antes) */
  private rival2Skin(): string {
    return this.duo?.rival2 ?? getProfile().skin;
  }

  /** id del personaje rival (nxo, mai…) según rivalLk */
  private rivalSkin(): string {
    const id = this.rivalLk().id;
    return id && id !== 'rival' ? id : 'nxo';
  }

  /**
   * (19-11-2026, usuario) PERSONAJE de cada actor, para su MIRADA (ULTI), sus OJOS (ZONA) y sus EMOTES. En el 2v2 los rivales no son el
   * mismo personaje: el 1.º es rivalSkin() y el 2.º es TU personaje de frente (MatchScene.create), y el aliado es el otro humano (online) o
   * rivalSkin() (contra bots). Antes todo "rival" usaba rivalSkin() y el 2.º salía con los ojos y las caritas del 1.º.
   */
  skinOf(a: Actor): string {
    if (a === this.player) return getProfile().skin;
    if (this.doubles && a === this.ally) return this.net2 ? this.net!.opponent.skin : this.duo?.ally ?? this.rivalSkin();
    if (this.doubles && this.rivalActors.indexOf(a) === 1) return this.rival2Skin();
    return this.rivalSkin();
  }

  /** y de pantalla (cámara de interfaz) donde queda la franja de la mirada del INFERNO: a la altura de la red */
  gazeY(): number {
    const cam = this.cameras.main;
    const mid = this.scale.height / 2;
    const wy = project(NET_X, LAT_C, NET_HEIGHT / 2).sy;
    return (wy - cam.scrollY - mid) * cam.zoom + mid;
  }
  /** Punto de concentración de una cinemática (SMASH / INFERNO) sobre el actor que la ejecuta. */
  cineFocus(a: Actor): CineFocus {
    const s = this.ball.s;
    const p = project(a.x, a.y);
    const h = this.headPos(a);
    // la raqueta va al encuentro de la pelota: punto entre la cabeza y la pelota
    const b = project(s.x, s.y, s.z);
    return { x: p.sx, y: (h.y + p.sy) / 2, hh: (p.sy - h.y) / 2, racketX: h.x + (b.sx - h.x) * 0.5, racketY: h.y + (b.sy - h.y) * 0.5, s: p.s, depth: a.ch.depth };
  }
  // (paso 6) vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  infernoImpact(c: { x: number; y: number }) {
    return this.infernoCtl.infernoImpact(c);
  }

  // ================================================================ ULTI LEGENDARIA: BOLA DE ENERGÍA (17-11-2026)
  // Guion: logic/EnergyRally.ts · dibujo: fx/energyBallCine.ts y fx/energyBallFx.ts. Encima de la ULTI de siempre:
  //   carga de 1,8 s (ENERGY_MATCH_CINE, la de 6 s de ENERGY_CINE acortada: el motor de la cinemática con la pantalla más negra) con la ZONA del que la lanza y un aura
  //   más fuerte → peloteo automático fondo a fondo (pelota del golpe cargado al máximo) con 3 estiradas del rival, que queda
  //   tendido → la BOLA DE ENERGÍA gigante le pega → lo de siempre de la ULTI (aturdido + raqueta fuera; fireImpact /
  //   playerImpact). SOLO VISUAL: el partido queda congelado mientras dura (como en la cinemática) y no cambia puntos ni
  //   estadísticas. El bot no la usa (ai/botKit.ts).
  // Red: 'inferno-cine' lleva power = 'energy', bx/by (el rival según el que la lanza) y seed: el otro teléfono calcula el MISMO
  //   guion (espejado) y lo ve desde su lado; allí la víctima es su jugador (de espaldas). Al terminar, el teléfono de la víctima
  //   aplica el impacto (playerImpact → 'stunned' + devolución floja); el golpe de la ULTI que llegó durante su cinemática se
  //   descarta (ya se vio). En el del que la lanza, el impacto se ve al terminar y el 'stunned' del rival ya no lo repite.

  /** Partido congelado por una cinemática: la de golpe (fx/SmashCinematic.ts) o el peloteo de la ULTI LEGENDARIA. */
  get cineLock(): boolean {
    return this.cine.active || this.legend !== null || this.comboPause !== null || this.time.now < this.remoteComboUntil;
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  startLegend(c: { x: number; y: number }) {
    return this.legendCtl.startLegend(c);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  netRemoteLegend(d: ActionMsg['data']) {
    return this.legendCtl.netRemoteLegend(d);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendLocal<T extends { x: number; y: number }>(run: LegendRun, p: T, out: T): T {
    return this.legendCtl.legendLocal(run, p, out);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendZoneFrame(run: LegendRun, dt: number) {
    return this.legendCtl.legendZoneFrame(run, dt);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private tickLegend(deltaMs: number) {
    return this.legendCtl.tickLegend(deltaMs);
  }
  // (paso 6) vive en match/powers/HurricaneCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  tickHurricane(run: LegendRun, t: number, dtMs: number) {
    return this.hurricaneCtl.tickHurricane(run, t, dtMs);
  }
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  apocStart(run: LegendRun) {
    return this.apocCtl.apocStart(run);
  }
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  tickApocalipsis(run: LegendRun, dtMs: number) {
    return this.apocCtl.tickApocalipsis(run, dtMs);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendBodyGlow(run: LegendRun, A: Actor, t: number) {
    return this.legendCtl.legendBodyGlow(run, A, t);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendHeliRing(run: LegendRun, t: number, from: number, to: number, depth: number) {
    return this.legendCtl.legendHeliRing(run, t, from, to, depth);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  tickHelicopterJump(run: LegendRun, actor: Actor, t: number): boolean {
    return this.legendCtl.tickHelicopterJump(run, actor, t);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendHeliCam(run: LegendRun, A: Actor, t: number) {
    return this.legendCtl.legendHeliCam(run, A, t);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendLeanFallback(a: Actor, side: number, lie: boolean) {
    return this.legendCtl.legendLeanFallback(a, side, lie);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendHitFx(x: number, y: number, z: number, k = 1, snd?: string, vol = 1, el?: string) {
    return this.legendCtl.legendHitFx(x, y, z, k, snd, vol, el);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendFinalSwing(run: LegendRun, sh: RallyShot) {
    return this.legendCtl.legendFinalSwing(run, sh);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendFinalLaunch(run: LegendRun, sh: RallyShot) {
    return this.legendCtl.legendFinalLaunch(run, sh);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendFinish(run: LegendRun) {
    return this.legendCtl.legendFinish(run);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  legendCancel() {
    return this.legendCtl.legendCancel();
  }

  /** SMASH / INFERNO: ¿remate por arriba (con salto)? SOLO si la pelota llega en globo; si no, golpe fuerte. */
  powerOverhead(s: BallState) {
    return this.ball.shotKind === 'lob' || this.lob.qualifies('player', this.player.x, this.player.y, s);
  }

  /** La pelota que va a volar es un SMASH de este poder: su aspecto (pelota, humo) y el de su impacto (fuego / hielo). */
  setSmashFlight(el: SmashPower) {
    this.smashFlightEl = el;
    this.smashImpactBounced = false;
    this.ball.setElement(el);
    this.smoke.setElement(el);
    this.elementFx.setElement(el);
  }

  /** Cierra la devolución del DEFENSIVO en el contacto real. */
  forcedHit(swingPlayed = false, backhand = swingPlayed) {
    this.hitDbg?.why('forced');
    const pl = this.player;
    const contact = this.defensiveContact(pl, this.ball.s, backhand);
    if (!contact) {
      this.hitDbg?.why('forced-far');
      return;
    }
    if (!swingPlayed) this.alignDefensiveContact(pl, contact);
    else if (!this.ball.power) this.defensiveFxUntil = this.time.now + 1500;
    const rivalPower = this.ball.power && this.lastHitter === 'bot';
    const aerial = !swingPlayed && !this.ball.power && this.ball.s.z > DEFENSIVE_CONTACT_Z && !this.serving;
    if (!aerial && !swingPlayed && !rivalPower && this.smashArmed && !this.serveLock && this.startSmashCine()) return;
    this.playerHit(true, swingPlayed, undefined, undefined, aerial);
  }

  startSmashCine(): boolean {
    if (!smashCineEnabled() || this.cineLock || this.phase !== 'rally') return false;
    const pl = this.player;
    const specialAimX = this.doubles ? (this.autoPlay ? this.autoAim : this.inputVector()).x : undefined;
    // misma llamada que hará playerHit con el SMASH: arranca el clip en su preparación y se congela ahí;
    // al reanudar, la segunda llamada no reinicia el clip (ya está golpeando) → sin saltos visuales
    this.stopCharge(); // antes de la pose (al soltar la carga el personaje no debe cambiar de animación)
    // ESPECIAL: siempre el golpe FUERTE de derecha / revés (sin el sprite de remate con salto; decisión del usuario)
    const overhead = false;
    // congelado en la pose de carga (frame 4 de las filas 3-4 de la hoja 2) también si venía corriendo
    const lead = pl.ch.swing(true, overhead, overhead, false, true, false, true);
    const windup = pl.ch.specialCineWindup();
    this.cine.start({
      profile: smashCine(this.smashEl), // fuego = el de siempre; hielo / viento / rayo = mismos tiempos con su aura, rayos y destello
      freeze: this.doubles ? this.freezeSprites() : [...spritesIn(pl.ch), ...spritesIn(this.bot.ch)],
      executor: spritesIn(pl.ch),
      leadMs: Math.min(lead, 150),
      windup,
      smoke: spritesIn(pl.ch)[0], // (09-12-2026, usuario) humo detrás del personaje en la pose de carga (cuadro 4 de golpes-3 y de golpes-10: el ESPECIAL alterna los dos); solo el jugador por ahora
      focus: () => this.cineFocus(pl),
      onHit: () => {
        // golpe pendiente: se consume una vez (playerHit desarma el SMASH)
        if (this.phase === 'rally' && this.smashArmed && this.lastHitter !== 'player') this.playerHit(false, false, undefined, specialAimX);
      },
    });
    // en red: el rival ve la misma cinemática (posición del que remata, si salta y cuánto dura la parte congelada)
    this.net?.sendAction('smash-cine', { x: pl.x, y: pl.y, overhead, ms: SMASH_CINE.hitAtMs, element: this.smashEl, alternateForehand: !!windup });
    return true;
  }

  /**
   * IMPACTO DIRECTO: el rival alcanza una pelota de SMASH o INFERNO DRIVE (contacto real, el mismo de
   * siempre). Devuelve flojo, sale despedido y queda aturdido (logic/PowerImpact.ts); explosión según
   * el ataque (fx/ImpactFx.ts). Puntuación y física de los tiros: como antes.
   */
  /** `resist` (18-11-2026): el rival en ZONA resiste el ESPECIAL: "¡RESISTE!" y aturdido solo RESIST_STUN_MS. */
  fireImpact(resist = false) {
    this.hitDbg?.why('impact');
    const s = this.ball.s;
    const b = this.bot;
    const kind: PowerKind = this.shot.infernoFlight ? 'inferno' : 'smash';
    const comboResist = this.time.now < (this.comboBotResistUntil.get(b) ?? 0);
    const stunMs = (resist ? RESIST_STUN_MS : stunMsFor(kind)) * (comboResist ? COMBO.resistStunFactor : 1);
    const blocked = kind === 'smash' && comboResist && this.playComboBlock(b, stunMs);
    // impacto contra el rival ANTES de botar: este es su efecto (no habrá explosión de suelo)
    this.shot.infernoFlight = false;
    this.shot.infernoBounced = true;
    this.ball.quietFx = false;
    this.fire.clear(); // la bola de fuego desaparece en el impacto: sigue la pelota normal
    // explosión: SMASH centrada en el rival (media altura); INFERNO en el punto de contacto de la bola de fuego
    const feet = project(b.x, b.y);
    const head = this.headPos(b);
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    // (19-11-2026, usuario) el IMPACTO del golpe recibido se ve NÍTIDO sobre la niebla del aturdido (antes quedaba difuminado):
    // todo lo que se cree en los próximos 0,9 s (explosión, chispas, destellos con retraso) va a la cámara nítida
    this.stunFog.keepNew(new Set(this.children.list), 900);
    if (!blocked) powerImpactFx(this, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.shot.infernoEl : this.smashFlightEl, kind === 'inferno' ? feet.sy : undefined); // ULTI: el suelo real bajo sus pies (la huella del impacto)
    if (kind === 'smash' && !blocked) this.tutorialBotSurprisedBySmash();
    // (19-11-2026, usuario) la bola de la ULTI se acaba en el impacto (como en fireImpact): si no, la devolución floja salía hacia el otro
    // teléfono marcada como ULTI (`inferno` en el golpe) y quien devolvía ese globo quedaba TAMBIÉN aturdido y sin raqueta
    this.shot.infernoFlight = false;
    this.ball.quietFx = false;
    this.fire.clear();
    if (!blocked) b.ch.swing();
    // devolución débil: GLOBO de verdad al centro (genera el círculo del SMASH para quien lanzó el poder)
    let tx = NET_X - (NET_X - COURT.left) * rand(0.45, 0.7);
    let ty = LAT_C + rand(-0.5, 0.5) * HALF_W;
    const stunLob = this.tut.stunLobSpot(); // (paso 6, B6) nivel 6, P2: al otro lado del jugador
    if (stunLob) ({ x: tx, y: ty } = stunLob);
    const guidedDisarm = kind === 'inferno' && this.tut.ultiDisarmLesson();
    s.z = Math.max(s.z, 22);
    if (guidedDisarm) {
      const pl = this.tut.ultiDisarmSpot(); // (02-12-2026, usuario) bajo la T, para que la instrucción no te tape
      aimShot(s, clamp(pl.x + 52, COURT.left + 30, NET_X - 70), pl.y, SHOT_SPEED * 0.8, 18);
    } else {
      this.smashableLob(s, tx, ty);
      // El rival quedó aturdido por tu ESPECIAL: su globo conserva la altura para
      // activar el círculo, pero su primer bote rebota bajo y queda respondible
      // si decides no hacer el SUPER SMASH.
      if (kind === 'smash') s.damp = 0.42;
    }
    this.ball.setPower(false);
    this.ball.setKind(guidedDisarm ? 'normal' : 'lob');
    if (blocked) this.resistReturnFx(b); // (usuario) el rival bloqueó con su COMBO de RESISTENCIA: mismo sonido y rastro
    this.lastHitter = 'bot';
    this.state.setBounces(0, 'fireImpact');
    this.ai.onBotHit();

    // retroceso rápido que frena progresivamente (sin salir de su zona) + aturdimiento
    b.stun = stunMs / 1000;
    if (stunMs > 0) b.powerStunUntil = this.time.now + stunMs; // (09-12-2026) su mascota
    if (!blocked) this.ev?.mark('stun'); // (08-12-2026) EVENTOS: tu ESPECIAL / ULTI lo aturdió
    if (kind === 'smash' && !(this.lesson === 4 && this.lessonStep === 0)) this.tutMission('t04Stun'); // (24-11-2026) nivel 4 (la demostración no cuenta)
    const kb = POWER_IMPACT.knockback;
    this.tweens.killTweensOf(b);
    if (!blocked) {
      this.tweens.add({ targets: b, x: knockbackX(b.x, B_X[1], KNOCKBACK_DIST), duration: kb.ms, ease: 'Cubic.easeOut' });
      if (!b.ch.impactStun(kind, stunMs, kind !== 'inferno')) {
        this.tweens.add({ targets: b.ch.rig, angle: { from: -POWER_IMPACT.recoilDeg * b.ch.facing, to: 0 }, duration: stunMs, ease: 'Elastic.easeOut' });
      }
    }
    const resisted = resist || blocked;
    this.time.delayedCall(blocked ? 0 : kb.ms * 0.85, () => this.sys.isActive() && this.stunPop(b, blocked ? '¡RESISTENCIA!' : resisted ? '¡RESISTE!' : '¡ATURDIDO!', blocked ? this.passiveFor(b)?.css ?? '#ffb98f' : resisted ? '#9ff0ff' : '#ffd23f'));
    // 2v2 online (host): el compañero ve el aturdido del bot y su devolución floja llega como golpe del bot (sin animación de golpe)
    const tag = this.net2host ? this.net2Tag(b) : null;
    if (tag?.a) {
      this.net?.sendAction('stunned', { ...tag, ms: stunMs, kind, ...(resisted ? { resist: true } : {}), ...(blocked ? { block: true } : {}) });
      this.shot.netHit = { charged: false, overhead: false, volley: false, impact: true };
      this.shot.netHitPending = true;
      this.shot.netHitA = tag.a;
    }
    if (kind === 'inferno') {
      this.ultiStunOn(b, stunMs);
      this.loseRacket(b); // la ULTI le hace volar la raqueta
      if (guidedDisarm) this.tut.onUltiDisarm();
    }
  }

  /**
   * ¡A LAS ESTRELLAS! (13-11-2026): un personaje SIN RAQUETA (ULTI recibida) al que le llega un ESPECIAL sale volando
   * fuera de la cancha hacia el cielo: sube girando y achicándose (se aleja) hasta convertirse en un destello. Es PUNTO
   * seguro para el que lanzó el ESPECIAL. `remote` = el rival online lo avisó ('sky-launch'): aquí solo se ve (el punto
   * llega por la red).
   */
  /**
   * (14-12-2026, usuario) APOCALIPSIS: mientras dura su cinemática se ocultan los controles (joystick, ESPECIAL, DEFENSIVO, barra del COMBO,
   * emotes, los botones chicos y el marcador, que tapaba las nubes). Los dos teléfonos (también la víctima). También el COMBO dividido.
   * (paso 7, C) todo por el árbitro ('apocUi'): con `fadeMs` (COMBO dividido) se van y vuelven SUAVE (el árbitro hace el fundido; el joystick
   * y los emotes, de golpe). Al soltar vuelve solo lo que nadie más oculta, con la opacidad que toque (antes se guardaba y se devolvía).
   */
  apocHideUi(on: boolean, fadeMs = 0) {
    if (on) {
      if (this.ui.has('apocUi')) return;
      this.joy.release();
      this.ui.set('apocUi', { hud: 0, joystick: false, emotes: false, serveBtns: false, dash: false, smash: false, surrender: false, auto: false, comboHud: false, tests: false, backdrop: false, fadeMs });
      return;
    }
    this.ui.release('apocUi', fadeMs);
  }
  // (paso 6) vive en match/powers/SkyCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  skyHideUi(on: boolean) {
    return this.skyCtl.skyHideUi(on);
  }
  /** (paso 7) enlaza el árbitro con la interfaz de este partido (match/ui/bindMatchUi.ts: cómo se muestra y su opacidad, también los fundidos) */
  private bindUi() {
    const l9 = this.guide === 'l9';
    bindMatchUi(this.ui, {
      hud: this.hud, joy: this.joy, dash: this.dashBtn, smash: this.smashBtn, serveNormal: this.serveNormalBtn, serveSpin: this.serveSpinBtn,
      emotes: this.emotes, surrender: this.surrenderBtn, auto: this.autoBtn, comboHud: this.comboHud, backdrop: this.controlsBackdrop,
      // el grupo "pruebas": el de personaje y el de COMBO del rival, solo en el nivel 9; PRUEBA, prueba de DUELO y estrellas, ocultos
      tests: [[this.skinBtn, l9], [this.rivalComboBtn, l9], [this.testBtn, false], [this.duelTestBtn, false], [this.skyMeBtn, false]],
    });
  }
  // (paso 6) vive en match/powers/SkyCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  skyLaunch(a: Actor, remote = false) {
    return this.skyCtl.skyLaunch(a, remote);
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  ultiStunOn(a: Actor, ms: number) {
    return this.ultiCtl.ultiStunOn(a, ms);
  }

  /**
   * IMPACTO DIRECTO al jugador: alcanzas la bola de fuego del SMASH rival. Igual que fireImpact pero al
   * revés: devolución floja (globo al centro de su campo), retroceso y aturdido. Sin puntuación especial.
   */
  /** `resist` (18-11-2026): en ZONA resistes el ESPECIAL: "¡RESISTE!" y aturdido solo RESIST_STUN_MS. */
  /**
   * (02-12-2026, usuario: "el escudo no me gusta; un círculo que se vea más protector y que explote con partículas al devolver") ESCUDO de la
   * RESISTENCIA: círculo con halo, anillo grueso, segmentos que giran y brillo; sale en la pausa del COMBO y se rompe hacia afuera al devolver
   * (resistShieldBurst). Color de la pasiva.
   */
  resistAuraFx(a: Actor) {
    this.resistShieldClear();
    const f = project(a.x, a.y);
    const head = this.headPos(a);
    const r = Math.max(48, (f.sy - head.y) * 0.78);
    const col = this.passiveFor(a)?.color ?? 0xff8a4a;
    const c = this.add.container(f.sx, (f.sy + head.y) / 2).setDepth(f.sy + 6050).setScale(0.2).setAlpha(0);
    const glow = this.add.circle(0, 0, r + 14, col, 0.16).setBlendMode(Phaser.BlendModes.ADD);
    const body = this.add.circle(0, 0, r, col, 0.2).setBlendMode(Phaser.BlendModes.ADD);
    const g = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    g.fillStyle(0xffffff, 0.1).fillCircle(0, 0, r * 0.84);
    g.lineStyle(7, col, 1).strokeCircle(0, 0, r);
    g.lineStyle(2.5, 0xffffff, 0.95).strokeCircle(0, 0, r - 4);
    g.lineStyle(1.5, 0xffffff, 0.35).strokeCircle(0, 0, r * 0.84); // (02-12-2026, usuario) más grande: los pies quedaban fuera
    g.fillStyle(0xffffff, 0.55).fillEllipse(-r * 0.32, -r * 0.42, r * 0.5, r * 0.2); // brillo
    // segmentos (6 placas) que giran por fuera
    const seg = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2 + 0.12;
      seg.lineStyle(5, 0xffffff, 0.9).beginPath().arc(0, 0, r + 9, a0, a0 + Math.PI / 3 - 0.24).strokePath();
      seg.lineStyle(9, col, 0.45).beginPath().arc(0, 0, r + 9, a0, a0 + Math.PI / 3 - 0.24).strokePath();
    }
    c.add([glow, body, g, seg]);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 240, ease: 'Back.easeOut' });
    this.tweens.add({ targets: seg, angle: 360, duration: 2600, repeat: -1 });
    this.tweens.add({ targets: [glow, body], alpha: { from: 1, to: 0.55 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.resistAura = { bubble: c, x: a.x, y: a.y, at: this.time.now, dy: (f.sy + head.y) / 2 - f.sy, r, col };
  }

  resistAura: { bubble: Phaser.GameObjects.Container; x: number; y: number; at: number; dy: number; r: number; col: number } | null = null;
  /** quita el escudo sin explosión (pausa cortada, fin de punto) */
  resistShieldClear() {
    const ra = this.resistAura;
    this.resistAura = null;
    if (!ra) return;
    this.tweens.killTweensOf(ra.bubble);
    for (const ch of ra.bubble.list) this.tweens.killTweensOf(ch);
    ra.bubble.destroy();
  }
  /** al DEVOLVER la pelota: el escudo se rompe hacia afuera (destello, onda y partículas en todas direcciones) */
  private resistShieldBurst() {
    const ra = this.resistAura;
    if (!ra) return;
    this.resistAura = null;
    const c = ra.bubble;
    for (const ch of c.list) this.tweens.killTweensOf(ch);
    this.tweens.killTweensOf(c);
    const { x, y, depth } = c;
    this.tweens.add({ targets: c, scale: 1.45, alpha: 0, duration: 260, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
    // (02-12-2026, prueba en el navegador) destello más suave: el blanco tapaba al personaje y el texto ¡RESISTENCIA!
    const flash = this.add.circle(x, y, ra.r * 0.75, 0xffffff, 0.45).setDepth(depth + 2).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: flash, scale: 1.5, alpha: 0, duration: 180, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    const ring = this.add.circle(x, y, ra.r, ra.col, 0).setStrokeStyle(8, ra.col, 1).setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2 + rand(-0.1, 0.1);
      const sx = x + Math.cos(ang) * ra.r * 0.9;
      const sy = y + Math.sin(ang) * ra.r * 0.9;
      const big = i % 3 === 0;
      const p = big
        ? this.add.rectangle(sx, sy, 9, 4, i % 2 ? 0xffffff : ra.col, 1).setRotation(ang) // fragmentos del escudo
        : this.add.circle(sx, sy, rand(2, 3.6), i % 2 ? 0xffffff : ra.col, 1);
      p.setDepth(depth + 3).setBlendMode(Phaser.BlendModes.ADD);
      const dist = ra.r * rand(1.1, 2.1);
      this.tweens.add({
        targets: p,
        x: sx + Math.cos(ang) * dist,
        y: sy + Math.sin(ang) * dist,
        alpha: 0,
        scale: big ? 0.4 : 0.2,
        duration: rand(420, 700),
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy(),
      });
    }
    this.cameras.main.shake(120, 0.005);
  }
  /**
   * (usuario) DEVOLUCIÓN con el COMBO de RESISTENCIA: el sonido del saque fuerte y la pelota con un rastro ancho del color de la pasiva
   * (la estela de impacto se vuelve a poner un instante después: el golpe de red que llega luego pondría la suya)
   */
  private resistReturnFx(a: Actor) {
    const color = this.passiveFor(a)?.color ?? 0xff8a3d;
    sfx(this, 'ball-saque-2', 0.9);
    this.ball.setImpactTrail(RESIST_RETURN_TRAIL, color);
    this.time.delayedCall(40, () => this.ball.setImpactTrail(RESIST_RETURN_TRAIL, color));
  }
  /** sigue al jugador; si queda suelto (sin devolución) a los 4 s se rompe igual */
  tickResistAura() {
    const ra = this.resistAura;
    if (!ra) return;
    const pl = this.player;
    const f = project(pl.x, pl.y);
    ra.bubble.setPosition(f.sx, f.sy + ra.dy);
    if (this.time.now - ra.at > 4000) this.resistShieldBurst();
  }

  playComboBlock(a: Actor, ms: number): boolean {
    if (a.racket || !a.ch.comboBlock(ms)) return false;
    a.ch.setMoving(false, 0);
    a.softUntil = Math.max(a.softUntil ?? 0, this.time.now + ms);
    return true;
  }

  playerImpact(resist = false, defensive = false, comboReturn = false) {
    if (this.comboPause || this.player.racket || this.player.ch.pickingUp) return;
    if (this.comboArmed === 'resistance') {
      // (02-12-2026, usuario: "se activó muy antes; solo si está en rango") la mitad del alcance del de AGILIDAD: si la pelota aún viene, espera;
      // si ya se pasa sin llegar al rango, el impacto es normal (el COMBO sigue armado)
      const s0 = this.ball.s;
      const inRange = this.reachDist(this.player, s0) <= HIT_RANGE * COMBO.resistReach;
      if (!inRange && !defensive && !this.atContact(this.player, s0)) return;
      if (inRange && this.startComboPause(this.player, () => {
        this.comboResistUntil = this.time.now + COMBO.resistMs(COMBO.effectiveness(masteryLevel(getProfile().masteryPoints)));
        this.comboArmed = null;
        this.comboResponseSoundPending = false;
        this.playerImpact(resist, defensive, true);
      })) return;
    }
    const s = this.ball.s;
    const pl = this.player;
    // ULTI del rival (esfera de fuego): su impacto propio, en el punto de contacto; si no, el del SMASH de siempre
    const kind: PowerKind = this.shot.infernoFlight ? 'inferno' : 'smash';
    const comboResist = this.time.now < this.comboResistUntil;
    // (02-12-2026, usuario) nivel 9, P1 (tutorial): con el COMBO de RESISTENCIA no te aturdes nada
    const comboLessonResist = this.tut.comboLesson() && comboResist;
    if (comboLessonResist) resist = true;
    const stunMs = comboLessonResist ? 0 : (resist ? RESIST_STUN_MS : stunMsFor(kind)) * (this.passiveResistOn ? RESIST_PASSIVE.stunK : 1) * (comboResist ? COMBO.resistStunFactor : 1);
    const blocked = kind === 'smash' && comboResist && (this.comboBlockHeld || this.playComboBlock(pl, stunMs));
    this.comboBlockHeld = false;
    const resisted = resist || blocked;
    // el rival ve el aturdido (misma duración) y la devolución floja llega sin animación de golpe
    if (this.net) {
      this.net.sendAction('stunned', { ms: stunMs, kind, ...(resisted ? { resist: true } : {}), ...(blocked ? { block: true } : {}) });
      this.shot.netHit = { charged: false, overhead: false, volley: false, impact: true, combo: comboReturn };
    }
    this.stopCharge();
    this.timing.clear();
    this.shot.infernoBounced = true; // el impacto directo ya es su efecto: no habrá explosión de suelo
    const feet = project(pl.x, pl.y);
    const head = this.headPos(pl);
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    // (02-12-2026, usuario) nivel 9, P1: con el COMBO de RESISTENCIA no hay impacto: un aura protectora lo anula
    // escudo: el de la pausa del COMBO (o uno nuevo en el tutorial) se rompe al devolver
    if (!this.resistAura && comboLessonResist) this.resistAuraFx(pl);
    if (this.resistAura) this.time.delayedCall(60, () => this.resistShieldBurst());
    else if (!blocked) {
      // (09-12-2026, usuario) el impacto de aturdir se ve NÍTIDO sobre la niebla del aturdido (como en el rival): lo nuevo de 0,9 s va a la cámara nítida
      this.stunFog.keepNew(new Set(this.children.list), 900);
      powerImpactFx(this, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.shot.infernoEl : this.smashFlightEl, kind === 'inferno' ? feet.sy : undefined);
    }
    // devolución débil: GLOBO de verdad al centro del campo rival (genera su círculo del SMASH)
    const tx = NET_X + (COURT.right - NET_X) * rand(0.45, 0.7);
    const ty = LAT_C + rand(-0.5, 0.5) * HALF_W;
    s.z = Math.max(s.z, 22);
    // (usuario) COMBO de RESISTENCIA: la devuelve DIRECTO, en línea recta desde donde está el personaje hasta la cancha rival, fuerte y con un bote
    const resistStraight = comboLessonResist || (comboResist && blocked);
    if (resistStraight) {
      const sx = NET_X + (COURT.right - NET_X) * 0.8;
      const sy = clamp(pl.y, COURT.top + 30, COURT.bottom - 30);
      aimShot(s, sx, sy, SHOT_SPEED * 1.6, 12);
      this.flattenShot(s, sx, sy, SHOT_SPEED * 1.6, 12);
      this.oneBounce(s, sx);
      if (!blocked) pl.ch.swing();
      // y vuelve a moverse: fuera la pose de bloqueo y sin aturdido
      if (blocked) this.time.delayedCall(RESIST_RELEASE_MS, () => this.sys.isActive() && pl.ch.endComboBlock());
    } else this.smashableLob(s, tx, ty);
    this.ball.setPower(false);
    this.ball.setKind(resistStraight ? 'normal' : 'lob');
    if (comboResist && (blocked || comboLessonResist)) this.resistReturnFx(pl); // (usuario) devolución de RESISTENCIA: saque fuerte y rastro de su color
    this.recordHit('player', defensive || !!this.shot.dashHit || !!this.dashRun);
    // (usuario: "se duplica RESISTENCIA") con el bloqueo ya sale el ¡RESISTENCIA! grande (stunTxt, abajo): sin el nombre del COMBO encima
    if (comboReturn && !(comboResist && (blocked || comboLessonResist))) this.comboNameText(pl);
    this.state.setBounces(0, 'playerImpact');
    this.ai.onPlayerHit(false);

    // retroceso hacia su fondo + aturdido (bloquea el movimiento con pl.stun)
    if (!(comboResist && blocked) && stunMs > 0) pl.powerStunUntil = this.time.now + stunMs;
    pl.stun = comboResist && blocked ? 0 : stunMs / 1000; // (26-11-2026) el mismo de arriba (con la pasiva RESISTENCIA, más corto); (usuario) tras devolver con el COMBO, se mueve
    this.playerDizzy = false;
    stopMotion(this.motion);
    const kb = POWER_IMPACT.knockback;
    this.tweens.killTweensOf(pl);
    // (09-12-2026, usuario) DEFENSIVO contra el ESPECIAL: primero se ve que DEVUELVE (cuadro 6 de la derecha / revés, golpes-1 / golpes-2,
    // en contacto con la pelota) y recién después retrocede aturdido
    // (10-12-2026) nivel 3, P4: el golpe defensivo debe leerse antes del aturdido.
    // Conserva solo los primeros cuadros de `impactContact`; no deja terminar el swing completo.
    const contactDuration = this.tut.guidedDefContact() ? 260 : DEF_CONTACT_MS;
    const contactMs = defensive && !blocked && !comboLessonResist && stunMs > 0 && pl.ch.impactContact(contactDuration) ? contactDuration : 0;
    const stunNow = () => {
      if (!this.sys.isActive()) return;
      if (!comboLessonResist && !blocked) this.tweens.add({ targets: pl, x: clamp(pl.x - KNOCKBACK_DIST, P_X[0], P_X[1]), duration: kb.ms, ease: 'Cubic.easeOut' });
      if (!blocked && stunMs > 0 && !pl.ch.impactStun(kind, Math.max(1, stunMs - contactMs), kind !== 'inferno')) {
        // sin hoja: giro de siempre y las estrellas del juego (con hoja, el aturdido ya trae sus estrellas y humo dibujados)
        this.playerDizzy = true;
        pl.ch.swing();
        this.tweens.add({ targets: pl.ch.rig, angle: { from: -POWER_IMPACT.recoilDeg * pl.ch.facing, to: 0 }, duration: stunMs, ease: 'Elastic.easeOut' });
      }
      if (!blocked && stunMs > 0) this.stunFog.start(Math.max(1, stunMs - contactMs)); // pierde visión mientras dura el aturdido (todo difuso menos su personaje)
    };
    if (contactMs) this.time.delayedCall(contactMs, stunNow);
    else stunNow();
    navigator.vibrate?.(kind === 'inferno' ? [60, 40, 140] : [40, 30, 80]);
    if (kind === 'inferno') {
      this.ultiStunOn(pl, stunMs);
      this.loseRacket(pl); // la ULTI te hace volar la raqueta: hay que ir a buscarla
    }
    // (14-11-2026) se ve NÍTIDO sobre la niebla del aturdido (la niebla difumina todo lo demás), más grande
    // (02-12-2026, usuario) sale cuando YA retrocedió por el impacto y pegado a su cabeza (antes salía en la cabeza de antes del empujón y
    // quedaba muy arriba)
    void head;
    const stunOnTop = this.tut.stunTextOnTop();
    const quick = this.tut.stunTextQuick();
    this.time.delayedCall(blocked ? 0 : contactMs + kb.ms * 0.85, () => {
      if (!this.sys.isActive()) return;
      const h2 = this.headPos(pl);
      // (02-12-2026, usuario) con el COMBO de RESISTENCIA: "¡RESISTENCIA!" en el color de la pasiva (la ZONA sigue diciendo ¡RESISTE!)
      const comboTxt = comboResist && (blocked || comboLessonResist);
      const lift = this.stunTextLift();
      const stunTxt = this.popText(h2.x, h2.y + 10 - lift, comboTxt ? '¡RESISTENCIA!' : resisted ? '¡RESISTE!' : '¡ATURDIDO!', comboTxt ? this.passiveFor(pl)?.css ?? '#ffb98f' : resisted ? '#9ff0ff' : '#ff9aa3', 38);
      this.stunFog.keepSharp(stunTxt);
      if (comboTxt) stunTxt.setDepth(20000); // (02-12-2026, prueba) encima del escudo y su estallido
      // se queda más que un texto normal (1,5 s) para que se lea
      this.tweens.killTweensOf(stunTxt);
      if (stunOnTop) stunTxt.setAlpha(0.35); // (27-11-2026, usuario) nivel 6, P3: ¡ATURDIDO! opaco (lo importante: la raqueta)
      this.tweens.add({ targets: stunTxt, scale: 1, y: h2.y - 22 - lift, duration: 350, ease: 'Back.easeOut' });
      this.tweens.add({ targets: stunTxt, alpha: 0, delay: quick ? 500 : 1500, duration: 300, onComplete: () => stunTxt.destroy() }); // (26-11-2026, usuario) nivel 5, P4: 1 s antes
    });
  }
  maxPush(a: Actor) {
    return this.zoneCtl.maxPush(a);
  }
  zonePush(a: Actor, alreadyOnGround = false, extraMs = 0, sync = false, distanceK = 1, zoneBy?: ZoneSide) {
    return this.zoneCtl.zonePush(a, alreadyOnGround, extraMs, sync, distanceK, zoneBy);
  }
  netRemoteBump(a: Actor, data?: ActionMsg['data']) {
    return this.zoneCtl.netRemoteBump(a, data);
  }

  isRemoteMaxSide(h: HitMsg): boolean {
    return h.kind === 'hit' && h.shotKind === 'side' && !!h.shock && h.charged && !h.power && !h.inferno && !h.impact && !h.lunge && !h.spinCombo && !h.rallyFault;
  }
  private duelCheck(...a: Parameters<DuelCtl['duelCheck']>): ReturnType<DuelCtl['duelCheck']> {
    return this.duelCtl.duelCheck(...a);
  }
  duelStart(...a: Parameters<DuelCtl['duelStart']>): ReturnType<DuelCtl['duelStart']> {
    return this.duelCtl.duelStart(...a);
  }
  private duelHudSync(...a: Parameters<DuelCtl['duelHudSync']>): ReturnType<DuelCtl['duelHudSync']> {
    return this.duelCtl.duelHudSync(...a);
  }
  private tickDuel(...a: Parameters<DuelCtl['tickDuel']>): ReturnType<DuelCtl['tickDuel']> {
    return this.duelCtl.tickDuel(...a);
  }
  duelTap(...a: Parameters<DuelCtl['duelTap']>): ReturnType<DuelCtl['duelTap']> {
    return this.duelCtl.duelTap(...a);
  }

  /**
   * (18-11-2026, usuario) Devolución en GLOBO DE VERDAD tras recibir un ESPECIAL / ULTI: alto y lento (apex ~440, vuelo ~2 s), así
   * LobTracker lo detecta (apex ≥ minApexZ, vuelo ≥ minFlight) y sale el círculo del SMASH / REMATE para el que lo lanzó: esa es la
   * ventaja. Antes (aimShot a 0,55 con margen 70) salía un globito bajo que no generaba el círculo.
   */
  smashableLob(s: BallState, tx: number, ty: number) {
    const apex = 440;
    const z0 = Math.max(0, s.z);
    const vz = Math.sqrt(2 * GRAVITY * Math.max(1, apex - z0));
    const T = (vz + Math.sqrt(vz * vz + 2 * GRAVITY * z0)) / GRAVITY;
    aimShot(s, tx, ty, SHOT_SPEED, 70); // limpia el bote / efectos del golpe anterior
    s.vx = (tx - s.x) / T;
    s.vy = (ty - s.y) / T;
    s.vz = vz;
  }

  /** Eleva el globo para el salto del bot y conserva el primer bote previsto. */
  raiseLobForBot(s: BallState) {
    if (this.net || this.tutLowLevel() || s.vx <= 0 || s.vz <= 0) return;
    const gravity = s.g ?? GRAVITY;
    const z0 = Math.max(0, s.z);
    const flight = (s.vz + Math.sqrt(s.vz * s.vz + 2 * gravity * z0)) / gravity;
    const duration = Math.min(flight, FLIGHT_MAX_S);
    const apex = Math.max(REMATE.startZ + BOT_REMATE_HEIGHT_GAIN, (z0 + s.vz * s.vz / (2 * gravity)) * 1.3);
    const rise = Math.sqrt(apex - z0);
    const gravityRoot = (rise + Math.sqrt(apex)) / duration;
    s.g = 2 * gravityRoot * gravityRoot;
    s.vz = 2 * gravityRoot * rise;
    const rate = flight / duration;
    s.vx *= rate;
    s.vy *= rate;
    if (s.ay !== undefined) s.ay *= rate * rate;
  }

  /**
   * GLOBO DISPARADO ALTO: sube NET_DUEL.lobApex sobre el punto de golpe y cae en el MISMO tiempo `T` que tardaría con la gravedad
   * normal, con una gravedad propia de ese vuelo (BallState.g; vuelve a la normal al botar). Así es mucho más alto pero igual de rápido.
   */
  highLob(s: BallState, T: number) {
    if (!(T > 0.2)) return;
    const h = NET_DUEL.lobApex;
    const z0 = Math.max(0, s.z);
    const b = z0 + 2 * h;
    const g = (b + Math.sqrt(b * b - z0 * z0)) / ((T * T) / 2); // (g·T/2 − z0/T)² = 2·g·h
    s.g = g;
    s.vz = (0.5 * g * T * T - s.z) / T;
  }

  /** Aplana un golpe que saldría en arco alto (ver DIRECT): más velocidad hasta que el punto más alto baje del tope. */
  flattenShot(s: BallState, tx: number, ty: number, speed: number, margin: number) {
    const apex = () => s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * GRAVITY) : 0);
    let sp = speed;
    let best = apex();
    for (let i = 0; i < DIRECT.tries && best > DIRECT.apex; i++) {
      aimShot(s, tx, ty, sp * DIRECT.step, margin);
      const a = apex();
      if (a >= best - 0.5) {
        aimShot(s, tx, ty, sp, margin); // ya no baja (la red lo obliga a subir): se deja el anterior
        break;
      }
      sp *= DIRECT.step;
      best = a;
    }
  }

  /**
   * EFECTO del GLOBO DISPARADO: la pelota sale casi recta y se abre hacia su esquina (aceleración lateral `ay`, la del saque con
   * efecto: curva en el aire y 'patada' al botar). Aterriza exactamente en (tx, ty). `T` = tiempo de vuelo (si no, sale de vx).
   */
  curveLob(s: BallState, tx: number, ty: number, T = (tx - s.x) / s.vx) {
    if (!(T > 0.2)) return;
    const dy = ty - s.y;
    const k = NET_DUEL.lobCurve;
    s.vy = (dy * k) / T;
    s.ay = (2 * dy * (1 - k)) / (T * T);
  }
  private keepDuelActorsFrozen(...a: Parameters<DuelCtl['keepDuelActorsFrozen']>): ReturnType<DuelCtl['keepDuelActorsFrozen']> {
    return this.duelCtl.keepDuelActorsFrozen(...a);
  }
  releaseDuelActors(...a: Parameters<DuelCtl['releaseDuelActors']>): ReturnType<DuelCtl['releaseDuelActors']> {
    return this.duelCtl.releaseDuelActors(...a);
  }
  duelAbort(...a: Parameters<DuelCtl['duelAbort']>): ReturnType<DuelCtl['duelAbort']> {
    return this.duelCtl.duelAbort(...a);
  }
  netRemoteDuelStart(...a: Parameters<DuelCtl['netRemoteDuelStart']>): ReturnType<DuelCtl['netRemoteDuelStart']> {
    return this.duelCtl.netRemoteDuelStart(...a);
  }
  netRemoteDuelTap(...a: Parameters<DuelCtl['netRemoteDuelTap']>): ReturnType<DuelCtl['netRemoteDuelTap']> {
    return this.duelCtl.netRemoteDuelTap(...a);
  }
  netRemoteDuelRound(...a: Parameters<DuelCtl['netRemoteDuelRound']>): ReturnType<DuelCtl['netRemoteDuelRound']> {
    return this.duelCtl.netRemoteDuelRound(...a);
  }
  netRemoteDuelResult(...a: Parameters<DuelCtl['netRemoteDuelResult']>): ReturnType<DuelCtl['netRemoteDuelResult']> {
    return this.duelCtl.netRemoteDuelResult(...a);
  }
  netRemoteDuelAim(...a: Parameters<DuelCtl['netRemoteDuelAim']>): ReturnType<DuelCtl['netRemoteDuelAim']> {
    return this.duelCtl.netRemoteDuelAim(...a);
  }
  botDuelLunge(...a: Parameters<DuelCtl['botDuelLunge']>): ReturnType<DuelCtl['botDuelLunge']> {
    return this.duelCtl.botDuelLunge(...a);
  }

  private makeDizzy() {
    const c = this.add.container(0, 0).setDepth(4500).setVisible(false);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      c.add(this.add.star(Math.cos(a) * 26, Math.sin(a) * 9, 5, 4, 10, 0xffd23f).setStrokeStyle(2, C.outline));
    }
    this.tweens.add({ targets: c, angle: 360, duration: 700, repeat: -1 });
    return c;
  }
  private placeForServe(...a: Parameters<ServeFlowCtl['placeForServe']>): ReturnType<ServeFlowCtl['placeForServe']> {
    return this.serveFlow.placeForServe(...a);
  }

  /**
   * (21-11-2026, log online: tirones de ~90 ms en los DOS teléfonos a la vez, a mitad del partido) Precalienta los efectos que la GPU
   * compila la PRIMERA vez que se usan: el desenfoque de la cámara del aturdido (fx/stunFog.ts: postFX blur) y la matriz de color del
   * INFERNO (fx/InfernoFx.ts: preFX colorMatrix). Se encienden ~2 fotogramas al crear el partido, casi invisibles (en red, bajo la pantalla
   * VS; contra el bot, durante la presentación) y se quitan; así el shader ya está compilado cuando aparecen de verdad.
   */
  private warmUpShaders() {
    if (this.renderer.type !== Phaser.WEBGL) return;
    const cam = this.cameras.main;
    const blur = cam.postFX?.addBlur(0, 0.01, 0.01, 0);
    const probe = this.add.rectangle(4, 4, 8, 8, 0xffffff, 0.01).setScrollFactor(0).setDepth(-1000);
    const dot = this.textures.exists('__WHITE') ? this.add.image(4, 4, '__WHITE').setAlpha(0.01).setScrollFactor(0).setDepth(-1000) : null;
    dot?.preFX?.addColorMatrix();
    this.time.delayedCall(80, () => {
      if (blur) cam.postFX?.remove(blur);
      dot?.destroy();
      probe.destroy();
    });
  }

  setActor(a: Actor, x: number, y: number) {
    a.x = x;
    a.y = y;
  }

  holdBall() {
    const srv = this.srvActor();
    const s = this.ball.s;
    s.x = srv.x + srv.dir * 10;
    // NET de frente lanza con la mano libre a la derecha de la pantalla en ambos saques.
    const tossSide = srv.dir < 0 && srv.ch.skinId === 'net' ? 1 : srv.ch.facing;
    s.y = srv.y + tossSide * 28;
    s.z = 62;
    s.vx = s.vy = s.vz = 0;
    s.g = undefined;
  }
  hideServeHint(...a: Parameters<ServeFlowCtl['hideServeHint']>): ReturnType<ServeFlowCtl['hideServeHint']> {
    return this.serveFlow.hideServeHint(...a);
  }
  inServiceBox(...a: Parameters<ServeFlowCtl['inServiceBox']>): ReturnType<ServeFlowCtl['inServiceBox']> {
    return this.serveFlow.inServiceBox(...a);
  }
  keepIntroAllyShotIn(...a: Parameters<DoublesCtl['keepIntroAllyShotIn']>): ReturnType<DoublesCtl['keepIntroAllyShotIn']> {
    return this.doublesCtl.keepIntroAllyShotIn(...a);
  }
  startPoint(...a: Parameters<PointsCtl['startPoint']>): ReturnType<PointsCtl['startPoint']> {
    return this.pointsCtl.startPoint(...a);
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  resetPointUlti() {
    return this.ultiCtl.resetPointUlti();
  }
  srvActor(...a: Parameters<ServeFlowCtl['srvActor']>): ReturnType<ServeFlowCtl['srvActor']> {
    return this.serveFlow.srvActor(...a);
  }
  serveUiOn(...a: Parameters<ServeFlowCtl['serveUiOn']>): ReturnType<ServeFlowCtl['serveUiOn']> {
    return this.serveFlow.serveUiOn(...a);
  }
  setServeUi(...a: Parameters<ServeFlowCtl['setServeUi']>): ReturnType<ServeFlowCtl['setServeUi']> {
    return this.serveFlow.setServeUi(...a);
  }
  private onServeButton(...a: Parameters<ServeFlowCtl['onServeButton']>): ReturnType<ServeFlowCtl['onServeButton']> {
    return this.serveFlow.onServeButton(...a);
  }
  beginToss(...a: Parameters<ServeFlowCtl['beginToss']>): ReturnType<ServeFlowCtl['beginToss']> {
    return this.serveFlow.beginToss(...a);
  }
  beginSwing(...a: Parameters<ServeFlowCtl['beginSwing']>): ReturnType<ServeFlowCtl['beginSwing']> {
    return this.serveFlow.beginSwing(...a);
  }
  serveJump(...a: Parameters<ServeFlowCtl['serveJump']>): ReturnType<ServeFlowCtl['serveJump']> {
    return this.serveFlow.serveJump(...a);
  }
  private tickServeJump(...a: Parameters<ServeFlowCtl['tickServeJump']>): ReturnType<ServeFlowCtl['tickServeJump']> {
    return this.serveFlow.tickServeJump(...a);
  }
  private executeServe(...a: Parameters<ServeFlowCtl['executeServe']>): ReturnType<ServeFlowCtl['executeServe']> {
    return this.serveFlow.executeServe(...a);
  }
  announceServeSpeed(...a: Parameters<ServeFlowCtl['announceServeSpeed']>): ReturnType<ServeFlowCtl['announceServeSpeed']> {
    return this.serveFlow.announceServeSpeed(...a);
  }
  private tickServeClock(...a: Parameters<ServeFlowCtl['tickServeClock']>): ReturnType<ServeFlowCtl['tickServeClock']> {
    return this.serveFlow.tickServeClock(...a);
  }
  catchBall(...a: Parameters<ServeFlowCtl['catchBall']>): ReturnType<ServeFlowCtl['catchBall']> {
    return this.serveFlow.catchBall(...a);
  }
  tossFault(...a: Parameters<ServeFlowCtl['tossFault']>): ReturnType<ServeFlowCtl['tossFault']> {
    return this.serveFlow.tossFault(...a);
  }
  serveLetCall(...a: Parameters<ServeFlowCtl['serveLetCall']>): ReturnType<ServeFlowCtl['serveLetCall']> {
    return this.serveFlow.serveLetCall(...a);
  }
  private renderServeAim(...a: Parameters<ServeFlowCtl['renderServeAim']>): ReturnType<ServeFlowCtl['renderServeAim']> {
    return this.serveFlow.renderServeAim(...a);
  }

  /**
   * Fin del partido con un DROP SHOT 0: la pelota sigue moviéndose (con la fase ya en 'over') hasta dar 2 botes en la cancha de `side` (o
   * 2,5 s como máximo) y entonces sale el final (`done`). null = nada pendiente.
   */
  finaleBall: { side: Who; bounces: number; t: number; done: () => void } | null = null;
  private stepFinaleBall(...a: Parameters<PointsCtl['stepFinaleBall']>): ReturnType<PointsCtl['stepFinaleBall']> {
    return this.pointsCtl.stepFinaleBall(...a);
  }

  /** DROP SHOT 0 que ya botó y vuelve hacia quien lo tiró (null = ninguno). Lo puede devolver el rival hasta que pase la red. */
  dropZeroBack: Who | null = null;
  /** (02-12-2026) el DROP SHOT 0 ya botó y vuelve hacia quien lo tiró (su siguiente bote en ese campo apaga los efectos de la pelota) */
  dropZeroCameBack = false;
  private checkDropZeroBack(...a: Parameters<PointsCtl['checkDropZeroBack']>): ReturnType<PointsCtl['checkDropZeroBack']> {
    return this.pointsCtl.checkDropZeroBack(...a);
  }
  backWallOn(...a: Parameters<PointsCtl['backWallOn']>): ReturnType<PointsCtl['backWallOn']> {
    return this.pointsCtl.backWallOn(...a);
  }
  checkBackWall(...a: Parameters<PointsCtl['checkBackWall']>): ReturnType<PointsCtl['checkBackWall']> {
    return this.pointsCtl.checkBackWall(...a);
  }
  serviceFault(...a: Parameters<ServeFlowCtl['serviceFault']>): ReturnType<ServeFlowCtl['serviceFault']> {
    return this.serveFlow.serviceFault(...a);
  }
  private tutorialBotSurprisedBySmash(...a: Parameters<PointsCtl['tutorialBotSurprisedBySmash']>): ReturnType<PointsCtl['tutorialBotSurprisedBySmash']> {
    return this.pointsCtl.tutorialBotSurprisedBySmash(...a);
  }
  tutorialGuardPoint(...a: Parameters<PointsCtl['tutorialGuardPoint']>): ReturnType<PointsCtl['tutorialGuardPoint']> {
    return this.pointsCtl.tutorialGuardPoint(...a);
  }
  /** golpes del rival en este punto y en cuál falla a propósito (0 = no) */
  botHitsPoint = 0;
  botMissAt = 0;
  tutorialBetMissAt = 0;

  /** (22-11-2026, usuario) los espectadores que aplauden (ambiente-2) lo hacen solo al ganarse un punto */
  spectatorsCheer: (() => void) | null = null;
  spectatorsServe: (() => void) | null = null;
  pointTo(...a: Parameters<PointsCtl['pointTo']>): ReturnType<PointsCtl['pointTo']> {
    return this.pointsCtl.pointTo(...a);
  }
  resetPointZone() {
    return this.zoneCtl.resetPointZone();
  }

  /** (19-11-2026) las dos parejas (1v1: tú y el rival; 2v2: tú + tu compañero y los 2 rivales) para las poses del final */
  teams(): { mine: Actor[]; rivals: Actor[] } {
    const mine = this.doubles && this.ally ? [this.player, this.ally] : [this.player];
    const rivals = this.doubles && this.rivalActors.length ? [...this.rivalActors] : [this.bot];
    return { mine, rivals };
  }

  /** `rivalLeft` (19-11-2026): el RIVAL humano se rindió o se fue (1v1 online): EXP 95 si ganaste al menos un juego, si no 0 */
  /**
   * (03-12-2026, usuario: "en el 2v2 lanzó un globo muy alto, casi 7 s fuera de la pantalla") TOPE DE VUELO para cualquier golpe: si la pelota
   * va subiendo y tardaría más de FLIGHT_MAX_S en caer, se rehace el vuelo para caer en el MISMO punto en FLIGHT_MAX_S (arco más bajo).
   * Vale para todos (tú, bots, aliado, rival online: cada teléfono hace la misma cuenta con la misma pelota).
   */
  private capFlight() {
    const s = this.ball.s;
    if (!(s.vz > 0) || s.z < 0) return;
    const g = s.g ?? GRAVITY;
    const T = (s.vz + Math.sqrt(s.vz * s.vz + 2 * g * Math.max(0, s.z))) / g;
    if (!(T > FLIGHT_MAX_S)) return;
    const lx = s.x + s.vx * T;
    const ly = s.y + s.vy * T;
    const Tn = FLIGHT_MAX_S;
    s.vx = (lx - s.x) / Tn;
    s.vy = (ly - s.y) / Tn;
    s.vz = (0.5 * g * Tn * Tn - Math.max(0, s.z)) / Tn;
    this.diag?.log('lob-cap', { t: Math.round(T * 1000), hitter: this.lastHitter ?? '-' });
  }
  zoneOffAll() {
    return this.zoneCtl.zoneOffAll();
  }
  endMatch(...a: Parameters<PointsCtl['endMatch']>): ReturnType<PointsCtl['endMatch']> {
    return this.pointsCtl.endMatch(...a);
  }
  noRacketHint(): false {
    return this.racketCtl.noRacketHint();
  }
  serveLockHint(...a: Parameters<ServeFlowCtl['serveLockHint']>): ReturnType<ServeFlowCtl['serveLockHint']> {
    return this.serveFlow.serveLockHint(...a);
  }
  private liveAbilityTick(...a: Parameters<ChargeCtl['liveAbilityTick']>): ReturnType<ChargeCtl['liveAbilityTick']> {
    return this.chargeCtl.liveAbilityTick(...a);
  }
  syncAbilityLock(...a: Parameters<ChargeCtl['syncAbilityLock']>): ReturnType<ChargeCtl['syncAbilityLock']> {
    return this.chargeCtl.syncAbilityLock(...a);
  }
  unlocked(...a: Parameters<ChargeCtl['unlocked']>): ReturnType<ChargeCtl['unlocked']> {
    return this.chargeCtl.unlocked(...a);
  }
  botAbilityUnlocked(...a: Parameters<BotDriver['botAbilityUnlocked']>): ReturnType<BotDriver['botAbilityUnlocked']> {
    return this.botDriver.botAbilityUnlocked(...a);
  }
  canCharge(...a: Parameters<ChargeCtl['canCharge']>): ReturnType<ChargeCtl['canCharge']> {
    return this.chargeCtl.canCharge(...a);
  }
  toggleCharge(...a: Parameters<ChargeCtl['toggleCharge']>): ReturnType<ChargeCtl['toggleCharge']> {
    return this.chargeCtl.toggleCharge(...a);
  }
  private inertiaOn(...a: Parameters<ChargeCtl['inertiaOn']>): ReturnType<ChargeCtl['inertiaOn']> {
    return this.chargeCtl.inertiaOn(...a);
  }
  timingOn(...a: Parameters<ChargeCtl['timingOn']>): ReturnType<ChargeCtl['timingOn']> {
    return this.chargeCtl.timingOn(...a);
  }
  private updateTimingRing(...a: Parameters<ChargeCtl['updateTimingRing']>): ReturnType<ChargeCtl['updateTimingRing']> {
    return this.chargeCtl.updateTimingRing(...a);
  }
  // (paso 6) vive en match/powers/LegendCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  tornadoSndStart() {
    return this.legendCtl.tornadoSndStart();
  }
  private fadeOutSnd(...a: Parameters<ChargeCtl['fadeOutSnd']>): ReturnType<ChargeCtl['fadeOutSnd']> {
    return this.chargeCtl.fadeOutSnd(...a);
  }
  stopCharge(...a: Parameters<ChargeCtl['stopCharge']>): ReturnType<ChargeCtl['stopCharge']> {
    return this.chargeCtl.stopCharge(...a);
  }
  private updateCharge(...a: Parameters<ChargeCtl['updateCharge']>): ReturnType<ChargeCtl['updateCharge']> {
    return this.chargeCtl.updateCharge(...a);
  }
  renderCharge(...a: Parameters<ChargeCtl['renderCharge']>): ReturnType<ChargeCtl['renderCharge']> {
    return this.chargeCtl.renderCharge(...a);
  }
  private handleBounce(...a: Parameters<PointsCtl['handleBounce']>): ReturnType<PointsCtl['handleBounce']> {
    return this.pointsCtl.handleBounce(...a);
  }
  atContact(...a: Parameters<HitsCtl['atContact']>): ReturnType<HitsCtl['atContact']> {
    return this.hitsCtl.atContact(...a);
  }
  defensiveContact(...a: Parameters<HitsCtl['defensiveContact']>): ReturnType<HitsCtl['defensiveContact']> {
    return this.hitsCtl.defensiveContact(...a);
  }
  rivalChasesOutside(...a: Parameters<BotDriver['rivalChasesOutside']>): ReturnType<BotDriver['rivalChasesOutside']> {
    return this.botDriver.rivalChasesOutside(...a);
  }
  rivalContact(...a: Parameters<BotDriver['rivalContact']>): ReturnType<BotDriver['rivalContact']> {
    return this.botDriver.rivalContact(...a);
  }

  // ---------------------------------------------------------------- (09-12-2026, usuario) LOG del DEFENSIVO del bot (solo localhost)
  /** pelota en la que el bot usó (o quiso usar y no llegaba) su DEFENSIVO: lo más cerca que estuvo y por qué no hubo contacto */
  botDefTrace: { t0: number; minD: number; minAt: string; noContact: string; frames: number } | null = null;
  botDefLog(...a: Parameters<BotDriver['botDefLog']>): ReturnType<BotDriver['botDefLog']> {
    return this.botDriver.botDefLog(...a);
  }
  botDefPos(...a: Parameters<BotDriver['botDefPos']>): ReturnType<BotDriver['botDefPos']> {
    return this.botDriver.botDefPos(...a);
  }
  private botDefLogDecision(...a: Parameters<BotDriver['botDefLogDecision']>): ReturnType<BotDriver['botDefLogDecision']> {
    return this.botDriver.botDefLogDecision(...a);
  }
  private botDefTraceTick(...a: Parameters<BotDriver['botDefTraceTick']>): ReturnType<BotDriver['botDefTraceTick']> {
    return this.botDriver.botDefTraceTick(...a);
  }
  rivalContactWhy(...a: Parameters<BotDriver['rivalContactWhy']>): ReturnType<BotDriver['rivalContactWhy']> {
    return this.botDriver.rivalContactWhy(...a);
  }
  botDefLogPoint(...a: Parameters<BotDriver['botDefLogPoint']>): ReturnType<BotDriver['botDefLogPoint']> {
    return this.botDriver.botDefLogPoint(...a);
  }

  /** (defensivo-impact) hasta cuándo el próximo golpe de raqueta (hitFx) lleva el impacto del DEFENSIVO; lo arma el contacto defensivo */
  defensiveFxUntil = 0;

  /** defensive = el golpe es de verdad un DEFENSIVO (el bot que persigue una pelota fuera de la cancha también alinea el contacto, pero no usa el DEFENSIVO: sin escudo) */
  alignDefensiveContact(a: Actor, contact: { x: number; y: number; facing: number }, defensive = true) {
    if (defensive && !this.ball.power) this.defensiveFxUntil = this.time.now + 1500;
    const ox = a.x;
    const oy = a.y;
    a.x = contact.x;
    a.y = contact.y;
    a.ch.facing = contact.facing;
    this.snapVisFrom(a, ox, oy);
  }

  /** (29-11-2026, usuario) texto del SMASH SIMPLE sobre `a` (todos los partidos): "SMASH" blanco y chico, menos llamativo que el SUPER SMASH */
  simpleSmashText(a: Actor, delayMs: number) {
    const show = () => {
      // Un SUPER SMASH rival ya mostró su aviso grande. No dejar que una ruta
      // residual de SMASH simple agregue un segundo texto durante el mismo golpe.
      if (a === this.bot && this.time.now - this.botSuperSmashAt < 1100) return;
      const h = this.aboveHeadPos(a);
      this.popText(h.x, h.y, 'SMASH', '#ffffff', 28);
    };
    if (delayMs > 0) this.time.delayedCall(delayMs, show);
    else show();
  }

  /** Muestra una sola vez el aviso grande del Super Smash rival, incluso si llega por dos rutas. */
  botSuperSmashAt = -Infinity;
  showBotSuperSmash(...a: Parameters<BotDriver['showBotSuperSmash']>): ReturnType<BotDriver['showBotSuperSmash']> {
    return this.botDriver.showBotSuperSmash(...a);
  }

  /** Distancia (en el suelo) entre la pelota y la raqueta del personaje. */
  /**
   * (27-11-2026, usuario) Golpe con la pelota lejos (más de medio alcance): el personaje da un paso rápido (90 ms) hasta ella, con la pelota
   * junto a su raqueta (antes golpeaba "al aire", a ~2 m). Solo 1v1.
   */
  snapToBall(a: Actor, force = false) {
    const s = this.ball.s;
    if ((this.doubles && !force) || this.reachDist(a, s) <= HIT_RANGE * 0.4) return;
    const mine = a === this.player || a === this.ally; // (03-12-2026) el aliado bot del 2v2 también (está en tu campo)
    // (28-11-2026, usuario) el ESPECIAL recibido le da en el CUERPO: más pegado a la pelota (antes 18 de lado)
    const side = this.ball.power ? 8 : 18;
    // (03-12-2026, usuario) el rival puede salir de la cancha hasta la pelota (antes quedaba en Y_MIN / Y_MAX, lejos de la pelota abierta);
    // luego vuelve caminando (BotBrain no lo devuelve de golpe a sus límites)
    const yLim = a === this.player ? 0 : BOT_WIDE_RUN + HIT_RANGE;
    const ty = clamp(s.y + (s.y > a.y ? -side : side), Y_MIN - yLim, Y_MAX + yLim);
    const tx = mine ? clamp(Math.min(a.x, s.x - 10), P_X[0], P_X[1]) : clamp(Math.max(a.x, s.x + 10), B_X[0], B_X[1]);
    // (27-11-2026, usuario) al instante: con el tween el golpe salía con el sprite aún lejos de la pelota
    this.tweens.killTweensOf(a);
    a.squat = undefined;
    this.hitDbg?.why(`snap${Math.round(Math.hypot(tx - a.x, ty - a.y))}`); // (diagnóstico dev.hitDebug)
    const ox = a.x;
    const oy = a.y;
    a.x = tx;
    a.y = ty;
    this.snapVisFrom(a, ox, oy); // (25-11-2026, P5) el dibujo llega con la raqueta, no de golpe
  }

  /** (diagnóstico dev.hitDebug) personajes del partido para fx/hitDebug.ts */
  private hitDbgActors(): HitActor[] {
    const out: HitActor[] = [];
    const add = (a: Actor | null | undefined, who: HitActor['who']) => {
      if (a && !out.some((o) => o.ch === a.ch)) out.push({ who, ch: a.ch, x: a.x, y: a.y, dir: a.dir, lift: a.lift });
    };
    add(this.player, 'usuario');
    add(this.ally, 'aliado');
    add(this.bot, this.net ? 'online' : 'bot');
    for (const r of this.rivalActors) add(r, 'rival2');
    return out;
  }
  /**
   * (27-11-2026, usuario) pausas del ESPECIAL / ULTI guiados: te acomoda en 140 ms con la pelota delante, del lado de la raqueta; `pin`
   * recibe la posición al terminar (para dejarte quieto ahí).
   */
  guideSnapToBall(pin: (p: { x: number; y: number }) => void) {
    const pl = this.player;
    const s = this.ball.s;
    const gx = clamp(s.x - 26, P_X[0], P_X[1]);
    const gy = clamp(s.y - 16, Y_MIN, Y_MAX);
    stopMotion(this.motion);
    this.tweens.killTweensOf(pl);
    this.tweens.add({ targets: pl, x: gx, y: gy, duration: 140, ease: 'Quad.easeOut', onComplete: () => pin({ x: gx, y: gy }) });
  }
  reachDist(a: Actor, s: BallState) {
    const dx = s.x - (a.x + a.dir * 15);
    const dy = (s.y - a.y) * 1.25;
    return Math.sqrt(dx * dx + dy * dy);
  }

  inReach(a: Actor, s: BallState = this.ball.s, range = HIT_RANGE, maxZ = HIT_MAX_Z, ignoreCombo = false) {
    if (a.vanished) return false;
    // ZONA: más alcance (más ágil)
    const side: ZoneSide = a === this.player ? 'player' : 'bot';
    const zk = this.zone.active(side) ? ZONE.reachMult * this.zoneStatMultiplier(side, 'agility') : 1;
    const comboDash = !ignoreCombo && a === this.player && this.comboArmed === 'agility' ? this.comboAgilityReach() : 1;
    const pk = (a === this.player ? 1 + this.passiveAgility : 1) * comboDash; // AGILIDAD normal + Súper Desplazamiento del Combo
    return this.reachDist(a, s) < range * zk * pk && s.z < maxZ * (zk > 1 ? 1.1 : 1);
  }

  /** Cuánto se recorta el desvío de TUS golpes (0 … 1): la ZONA (atributo precisión, mientras dura) y la PASIVA PRECISIÓN de Mai (siempre) se combinan. */
  precisionCut() {
    const zonePart = this.zone.active('player') ? zoneStatPercent(this.zoneLevels.player.precision) : 0;
    return 1 - (1 - zonePart) * (1 - this.passivePrecision);
  }

  /**
   * (14-12-2026, usuario) el COMBO de AGILIDAD llega adonde llega el DEFENSIVO: el mismo punto de contacto (dashPlan: toda tu mitad, mejor tras el bote que en
   * la red) y sale cuando la pelota está a LUNGE_CONTACT_S de él. Antes salía apenas la pelota entraba en su alcance, casi pegada a la red.
   */
  comboAgilityContact(): { t: number; x: number; y: number; z: number } | null {
    const pl = this.player;
    if (pl.vanished || pl.stun > 0) return null;
    const plan = this.dashPlan(0);
    return plan && plan.t <= LUNGE_CONTACT_S + 1e-6 ? plan : null;
  }
  private comboAgilityReach() {
    return 1 + 0.75 * comboMasteryMultiplier(masteryLevel(getProfile().masteryPoints));
  }
  zoneStatMultiplier(side: ZoneSide, stat: keyof ZoneStatLevels) {
    return this.zoneCtl.zoneStatMultiplier(side, stat);
  }

  /** Estirada en curso: momento (time.now, ms) del contacto; 0 = ninguna. Hasta entonces la pelota sigue su vuelo. */
  lungeAt = 0;
  lungeContact(...a: Parameters<HitsCtl['lungeContact']>): ReturnType<HitsCtl['lungeContact']> {
    return this.hitsCtl.lungeContact(...a);
  }
  playerLunge(...a: Parameters<HitsCtl['playerLunge']>): ReturnType<HitsCtl['playerLunge']> {
    return this.hitsCtl.playerLunge(...a);
  }

  /**
   * Combo de AGILIDAD: congela el punto un segundo para que se vea la estirada completa hasta la pelota.
   * El personaje usa el mismo clip de estirada, con el alcance largo del defensivo/Combo, y al final sale
   * una devolución común (lungeShot limpia el poder visual de la pelota).
   */
  startComboAgilityCine(c: { t: number; x: number; y: number; z: number }) {
    const pl = this.player;
    this.stopStarGlow(pl); // (15-12-2026) ya se usa: fuera el brillo de AGILIDAD armada
    const side = c.y > pl.y ? 1 : -1;
    const tx = clamp(c.x - pl.dir * 12, P_X[0], P_X[1]);
    const ty = clamp(c.y - side * 26, Y_MIN, Y_MAX);
    const pause = this.startComboPause(pl, () => {
      pl.ch.releaseComboAgility();
      Object.assign(this.ball.s, { x: c.x, y: c.y, z: c.z });
      this.ball.setImpactTrail(0.45, 0xffffff);
      // (usuario) el personaje se ve SOBRE los sprites del impacto del COMBO
      this.smashHitImpact(c.x, c.y, c.z, this.underActorDepth(pl) - 0.1);
      this.comboImpact(c.x, c.y, c.z, 0, pl); // (09-12-2026, usuario) el sprite del golpe del COMBO también en la estirada de AGILIDAD
      this.cameras.main.shake(110, 0.004);
      pl.stun = LUNGE_RECOVER;
      this.lungeShot(true);
      this.comboArmed = null;
      this.dustFx(tx, ty);
    }, false, false);
    if (!pause) return;
    this.agilityComboSfx(); // (cambio 929) se mueve: sonido eléctrico
    this.comboAgilityDive = false;
    pl.ch.facing = side;
    if (!pl.ch.comboAgility(side > 0, 500 / COMBO.agilityPauseMs)) {
      if (pl.ch.lunge(side)) pl.ch.lungeSync(COMBO.agilityPauseMs / 1000);
      else pl.ch.swing();
    }
    // La estirada fluye hasta el frame 6; queda ahí hasta completar el gesto y luego sigue por 7–8.
    this.time.delayedCall(AGILITY_COMBO_HOLD_MS, () => { if (this.comboPause === pause) pl.ch.holdComboAgility(); });
    this.stopCharge();
    const x0 = pl.x;
    const y0 = pl.y;
    const t0 = this.time.now;
    // (usuario: avanzaba mucho con los cuadros 1 y 2) con su secuencia propia (NXO) el avance va PAREJO con los cuadros: 1-2 al principio, 3-4 a
    // mitad de camino, 5-6 al final; llega justo en el cuadro sostenido. Sin ella, como antes (rápido al principio, 0,7 s)
    const reachMs = pl.ch.comboAgilityReachMs();
    let centered = false;
    pause.onProgress = () => {
      // (cambio 899) por TIEMPO, no por la fracción de la pausa: al completar la figura la pausa se acorta
      const u = Math.min(1, (this.time.now - t0) / (reachMs ?? 700));
      const k = reachMs ? u : Phaser.Math.Easing.Cubic.Out(u);
      pl.x = Phaser.Math.Linear(x0, tx, k);
      pl.y = Phaser.Math.Linear(y0, ty, k);
      // (usuario: la pelota salía en los pies) al llegar, la pelota se pone en el CENTRO del dibujo
      if (u >= 1 && !centered && reachMs) {
        centered = true;
        this.renderActorPose(pl);
        this.ballToSpriteCenter(pl, c);
      }
    };
    Object.assign(this.ball.s, { x: c.x, y: c.y, z: c.z });
    this.ball.render(0);
    this.dustFx(pl.x, pl.y);
  }
  private ballToSpriteCenter(...a: Parameters<HitsCtl['ballToSpriteCenter']>): ReturnType<HitsCtl['ballToSpriteCenter']> {
    return this.hitsCtl.ballToSpriteCenter(...a);
  }
  lungeShot(...a: Parameters<HitsCtl['lungeShot']>): ReturnType<HitsCtl['lungeShot']> {
    return this.hitsCtl.lungeShot(...a);
  }
  dustFx(...a: Parameters<HitFxCtl['dustFx']>): ReturnType<HitFxCtl['dustFx']> {
    return this.hitFxCtl.dustFx(...a);
  }
  checkHits(...a: Parameters<HitsCtl['checkHits']>): ReturnType<HitsCtl['checkHits']> {
    return this.hitsCtl.checkHits(...a);
  }
  // (paso 6) vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  botUlti(s: BallState, force = false): boolean {
    return this.ultiCtl.botUlti(s, force);
  }
  maxContactFlash(...a: Parameters<HitsCtl['maxContactFlash']>): ReturnType<HitsCtl['maxContactFlash']> {
    return this.hitsCtl.maxContactFlash(...a);
  }
  playerHit(...a: Parameters<HitsCtl['playerHit']>): ReturnType<HitsCtl['playerHit']> {
    return this.hitsCtl.playerHit(...a);
  }
  strengthChargeFx(...a: Parameters<HitFxCtl['strengthChargeFx']>): ReturnType<HitFxCtl['strengthChargeFx']> {
    return this.hitFxCtl.strengthChargeFx(...a);
  }
  strengthBallAhead(...a: Parameters<HitFxCtl['strengthBallAhead']>): ReturnType<HitFxCtl['strengthBallAhead']> {
    return this.hitFxCtl.strengthBallAhead(...a);
  }
  strengthFollow(...a: Parameters<HitFxCtl['strengthFollow']>): ReturnType<HitFxCtl['strengthFollow']> {
    return this.hitFxCtl.strengthFollow(...a);
  }
  drawSpeedLines(...a: Parameters<HitFxCtl['drawSpeedLines']>): ReturnType<HitFxCtl['drawSpeedLines']> {
    return this.hitFxCtl.drawSpeedLines(...a);
  }
  strengthHitFx(...a: Parameters<HitFxCtl['strengthHitFx']>): ReturnType<HitFxCtl['strengthHitFx']> {
    return this.hitFxCtl.strengthHitFx(...a);
  }
  simpleSmashImpact(...a: Parameters<HitFxCtl['simpleSmashImpact']>): ReturnType<HitFxCtl['simpleSmashImpact']> {
    return this.hitFxCtl.simpleSmashImpact(...a);
  }
  powerServeFx(...a: Parameters<HitFxCtl['powerServeFx']>): ReturnType<HitFxCtl['powerServeFx']> {
    return this.hitFxCtl.powerServeFx(...a);
  }
  smashHitImpact(...a: Parameters<HitFxCtl['smashHitImpact']>): ReturnType<HitFxCtl['smashHitImpact']> {
    return this.hitFxCtl.smashHitImpact(...a);
  }
  botSmashRoll(...a: Parameters<BotDriver['botSmashRoll']>): ReturnType<BotDriver['botSmashRoll']> {
    return this.botDriver.botSmashRoll(...a);
  }
  botHit(...a: Parameters<BotDriver['botHit']>): ReturnType<BotDriver['botHit']> {
    return this.botDriver.botHit(...a);
  }
  applyBotShot(...a: Parameters<BotDriver['applyBotShot']>): ReturnType<BotDriver['applyBotShot']> {
    return this.botDriver.applyBotShot(...a);
  }
  hitFxAt(...a: Parameters<HitFxCtl['hitFxAt']>): ReturnType<HitFxCtl['hitFxAt']> {
    return this.hitFxCtl.hitFxAt(...a);
  }
  hitFx(...a: Parameters<HitFxCtl['hitFx']>): ReturnType<HitFxCtl['hitFx']> {
    return this.hitFxCtl.hitFx(...a);
  }
  private outMark(...a: Parameters<PointsCtl['outMark']>): ReturnType<PointsCtl['outMark']> {
    return this.pointsCtl.outMark(...a);
  }
  inputVector(...a: Parameters<HitsCtl['inputVector']>): ReturnType<HitsCtl['inputVector']> {
    return this.hitsCtl.inputVector(...a);
  }
  manualInputVector(...a: Parameters<HitsCtl['manualInputVector']>): ReturnType<HitsCtl['manualInputVector']> {
    return this.hitsCtl.manualInputVector(...a);
  }
  shotFromJoystick(...a: Parameters<HitsCtl['shotFromJoystick']>): ReturnType<HitsCtl['shotFromJoystick']> {
    return this.hitsCtl.shotFromJoystick(...a);
  }

  /** Raqueta del lado de la pelota (derecha/revés) cuando viene hacia el personaje. */
  updateFacing(a: Actor) {
    const s = this.ball.s;
    const coming = a.dir > 0 ? s.vx < 0 : s.vx > 0;
    if (this.phase === 'rally' && coming && Math.abs(s.y - a.y) > 14) a.ch.facing = s.y > a.y ? 1 : -1;
  }
  botBlink(...a: Parameters<BotDriver['botBlink']>): ReturnType<BotDriver['botBlink']> {
    return this.botDriver.botBlink(...a);
  }
  private botDefensiveEta(...a: Parameters<BotDriver['botDefensiveEta']>): ReturnType<BotDriver['botDefensiveEta']> {
    return this.botDriver.botDefensiveEta(...a);
  }
  botFly(...a: Parameters<BotDriver['botFly']>): ReturnType<BotDriver['botFly']> {
    return this.botDriver.botFly(...a);
  }
  private sendBotDefensive(...a: Parameters<BotDriver['sendBotDefensive']>): ReturnType<BotDriver['sendBotDefensive']> {
    return this.botDriver.sendBotDefensive(...a);
  }
  private botChargeTick(...a: Parameters<BotDriver['botChargeTick']>): ReturnType<BotDriver['botChargeTick']> {
    return this.botDriver.botChargeTick(...a);
  }

  /**
   * POLVO DE LA CARRERA (12-11-2026): una nube pequeña en los pies cada ~55 unidades recorridas a paso de carrera, empujada hacia
   * atrás. Se mide con la posición dibujada de cada actor, así vale igual para el usuario, el bot y el rival online (interpolado), y
   * también en el DASH. No suelta nada si está en el aire, desaparecido, girando (VOLTERETA / PATINAJE) o si la posición saltó
   * (teletransportes y sombras que recolocan al actor).
   */
  private runDust(a: Actor, p: { sx: number; sy: number; s: number }) {
    const now = this.time.now;
    const d = a.dust ?? (a.dust = { x: a.x, y: a.y, at: now, acc: 0, last: 0, dir: 1 });
    const dt = (now - d.at) / 1000;
    const dx = a.x - d.x;
    const dy = a.y - d.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dy) > 0.5) d.dir = dy > 0 ? 1 : -1;
    d.x = a.x;
    d.y = a.y;
    if (dt <= 0) return; // varias llamadas en el mismo fotograma: sin avance medido
    d.at = now;
    const speed = dist / dt;
    // (cambio 837, usuario) en el tutorial también durante su saque (p. ej. nivel 1: DERECHA con el saque del rival en pausa)
    const dustPhase = this.phase === 'rally' || (!!this.guide && (this.phase === 'serve' || this.phase === 'toss'));
    if (dt > 0.2 || dist > 60 || a.vanished || a.lift || a.spin || a.warp < 1 || a.launched || !dustPhase) {
      d.acc = 0;
      return;
    }
    if (speed < 140) {
      d.acc = 0;
      return;
    }
    d.acc += dist;
    if (d.acc < 55 || now - d.last < 90) return;
    d.acc = 0;
    d.last = now;
    const k = p.s * VIEW.CHAR_K;
    // Si avanza a la derecha, la nube nace en el pie izquierdo; si va a la izquierda, en el derecho.
    const footX = p.sx + (d.dir > 0 ? -12 : 12) * k;
    // (cambio 837, usuario) a la altura de su personaje: en las pausas del tutorial, si él va iluminado (depthBoost, sobre el oscurecido),
    // su polvo también; el del que está opacado queda opacado
    runDustFx(this, footX, p.sy + 2 * k, p.s, d.dir, p.sy - 0.2 + (a.depthBoost ?? 0));
  }

  private actorProjection(a: Actor, z = 0) {
    const p = project(a.x, a.y, z);
    if (a === this.ally && a.ch.skinId === 'mat') {
      // Suaviza la reducción cerca de la red, conservando la perspectiva y los tamaños de las hojas.
      p.s += Math.max(0, MAT_ALLY_NET_SCALE - p.s) * 0.65;
    }
    return p;
  }

  renderActorPose(a: Actor) {
    // (18-11-2026, usuario: "a veces el rival se sube a la pared") el fondo del rival (B_X) podía quedar DETRÁS de la pared dibujada del
    // estadio: nadie pasa de la pared (menos un margen para los pies)
    const wallX = this.rivalWallLimit();
    if (a.x > wallX) a.x = wallX;
    const boost = this.actorPoseBoost(a);
    // (25-11-2026, P5) llegada suave al punto del golpe: solo se corre el dibujo y se devuelve la posición lógica
    const r = this.snapVisRest(a);
    let dx = r.x;
    const advance = a.ch.comboAdvance;
    if (advance > 0) {
      const rival = a === this.bot || this.rivalActors.includes(a);
      dx += rival ? -Math.min(advance, Math.max(0, a.x - B_X[0])) : Math.min(advance, Math.max(0, P_X[1] - a.x));
    }
    if (!dx && !r.y) return placeActor(a.ch, a, boost, this.actorProjection(a));
    a.x += dx;
    a.y += r.y;
    const p = placeActor(a.ch, a, boost, this.actorProjection(a));
    a.x -= dx;
    a.y -= r.y;
    return p;
  }

  actorPoseBoost(a: Actor) {
    const active = a === this.player ? this.aura.active : a === this.bot && !!this.botAura?.active;
    // (14-12-2026, usuario) el rival (el que está atrás, de frente) se ve un 3 % más grande (RIVAL_SIZE_K); el aura lo agranda encima
    const sizeK = a === this.bot || this.rivalActors.includes(a) ? RIVAL_SIZE_K : 1;
    return (active ? 1.1 + Math.sin(this.time.now / 70) * 0.015 : 1) * sizeK;
  }

  rivalWallLimit() {
    return this.backWall ? Math.min(B_X[1], this.backWall.x - RIVAL_WALL_GAP) : B_X[1];
  }

  /**
   * (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P5) El personaje acaba de saltar al instante desde (ox, oy) hasta su posición: su
   * dibujo sale de donde se veía y llega en `ms` (hitFxAt lo ajusta al frame de impacto). El rival online no: ya se desliza con netSnap.
   */
  private snapVisFrom(a: Actor, ox: number, oy: number, ms = SNAP_VIS_MAX_MS) {
    if (a === this.bot && this.net) return;
    const r = this.snapVisRest(a);
    const dx = ox + r.x - a.x;
    const dy = oy + r.y - a.y;
    if (Math.hypot(dx, dy) < 2) return;
    a.snapVis = { dx, dy, t0: this.time.now, ms };
  }

  /** Lo que le falta al dibujo para llegar (se apaga con curva: rápido al principio, suave al final). */
  private snapVisRest(a: Actor) {
    const v = a.snapVis;
    if (!v) return { x: 0, y: 0 };
    const u = (this.time.now - v.t0) / v.ms;
    if (!(u < 1) || u < 0) {
      // (también ms = 0 / NaN: sin llegada suave)
      a.snapVis = undefined;
      return { x: 0, y: 0 };
    }
    const k = (1 - u) * (1 - u);
    return { x: v.dx * k, y: v.dy * k };
  }

  /** (10-12-2026) la mascota que sigue a `who` (null si no tiene o no se ve) */
  petOf(who: 'player' | 'bot') {
    return this.pets.find((p) => p.who === who) ?? null;
  }

  /** (09-12-2026) pone en la cancha la mascota `id` de `who` si su arte está cargado (tu mascota o la del rival online 1v1) */
  private addPetFollow(who: 'player' | 'bot', id: string | undefined) {
    if (!isMascotaId(id)) return;
    const art = petArt(id);
    if (!this.textures.exists(art.corriendo)) return;
    ensurePetAnims(this, id); // carrera, reposo, patitas y reacciones
    const owner = who === 'player' ? this.player : this.bot;
    this.pets.push({
      who,
      id,
      art,
      spr: this.add.sprite(0, 0, art.corriendo, 0).setOrigin(0.5, 1).setVisible(false),
      shadow: null,
      pos: { x: owner.x, y: owner.y + (who === 'player' ? PET_SIDE_Y : -PET_SIDE_Y) },
      patitasNextAt: this.time.now + Phaser.Math.Between(6500, 11000),
      celebrateUntil: 0,
      gamesSeen: this.score?.games?.[who === 'player' ? 0 : 1] ?? 0, // (el marcador aún no existe aquí en la primera partida de la escena)
    });
  }

  /** (09-12-2026, usuario) fin del partido: la mascota del que gana celebra hasta el final (la tuya si ganas; la del rival online si gana él) */
  petCelebrateMatch(win: boolean) {
    const pet = this.petOf(win ? 'player' : 'bot');
    if (pet) pet.celebrateUntil = Infinity;
  }

  /** Mascotas: siguen a su dueño con retraso y corren detrás de él, respetando la perspectiva de la cancha. */
  private renderPetFollower() {
    this.tickDogDef(); // (usuario) EMBESTIDA: los cuadros que quedan tras el cabezazo, con el partido ya en marcha
    for (const p of this.pets) this.renderPet(p);
  }

  private renderPet(p: PetFollow) {
    const pet = p.spr;
    const pos = p.pos;
    const mine = p.who === 'player';
    const pl = mine ? this.player : this.bot;
    // (10-12-2026) la tuya a tu derecha (+y); la del rival a SU derecha, que aquí es la izquierda (-y). Cada una en el campo de su dueño
    const side = mine ? 1 : -1;
    const xr = mine ? P_X : B_X;
    const victoria = p.art.victoria?.anim;
    const animActual = pet.anims.currentAnim?.key;
    // cariño de VICTORIA (gatas): con el partido ganado y el personaje ya en el suelo, la gata va a su pierna; el roce empieza al LLEGAR (abajo)
    const carinoActivo = p.celebrateUntil === Infinity && !!victoria && this.anims.exists(victoria)
      && (animActual === victoria || (pl.lift ?? 0) <= 0);
    // (09-12-2026, usuario) SIEMPRE a la DERECHA del jugador (en pantalla: +y de cancha) y en su MISMA línea (misma profundidad x), no detrás ni más abajo
    const goal = {
      x: clamp(pl.x, xr[0], xr[1]),
      y: clamp(pl.y + side * (carinoActivo ? PET_VICTORY_SIDE_Y : PET_SIDE_Y), Y_MIN - (mine ? 20 : 60), Y_MAX + (mine ? 60 : 20)),
    };
    const dt = Math.min(50, this.game.loop.delta) / 1000;
    const ease = 1 - Math.exp(-5.5 * dt);
    const from = project(pos.x, pos.y);
    pos.x += (goal.x - pos.x) * ease;
    pos.y += (goal.y - pos.y) * ease;
    const to = project(pos.x, pos.y);
    const moving = Math.hypot(goal.x - pos.x, goal.y - pos.y) > 5;
    // (09-12-2026) una vez empezado, el roce sigue (y conserva su último cuadro) aunque el jugador se mueva un poco; antes de empezar, primero llega
    const carino = carinoActivo && (animActual === victoria || !moving) ? victoria! : null;
    // (09-12-2026, usuario) REACCIONES: CELEBRA al ganar un juego (2,5 s) y el partido (hasta el final); SORPRENDIDO mientras su dueño está aturdido.
    // (v2) sus hojas miran a la DERECHA, como las demás: espejo para mirar al dueño
    const games = this.score.games[mine ? 0 : 1];
    if (games > p.gamesSeen) p.celebrateUntil = Math.max(p.celebrateUntil, this.time.now + 2500);
    p.gamesSeen = games;
    const an = p.art.anim;
    const saltos = p.art.variante?.celebrando;
    const celebrando = saltos && (p.celebrateUntil === Infinity || p.gamesSeen % 2 === 1) && this.anims.exists(saltos)
      ? saltos : an.celebrando;
    // yendo a la pierna para el cariño: corre (rama `moving`), sin el salto de celebración
    const react = carino ?? (carinoActivo ? null : this.time.now < p.celebrateUntil && this.anims.exists(celebrando) ? celebrando
      : pl.stun > 0 && this.anims.exists(an.sorprendido) ? an.sorprendido : null);
    // (09-12-2026, usuario) aturdido por el ESPECIAL o la ULTI: la mascota hace SORPRENDIDO y se queda quieta en el cuadro 4 mientras dura el aturdimiento;
    // 0,2 s antes de salir sigue con el resto de la animación
    const powerLeft = (pl.powerStunUntil ?? 0) - this.time.now;
    const holdSurprise = !carino && !carinoActivo && react === an.sorprendido && pl.stun > 0 && powerLeft > 0;
    if (!holdSurprise && pet.anims.isPaused && animActual === an.sorprendido) pet.anims.resume(); // salió del aturdimiento: que no quede retenida
    if (react && holdSurprise) {
      if (animActual !== react) pet.play(react);
      else if (powerLeft > PET_SURPRISE_LEAD_MS) {
        if (!pet.anims.isPaused && (pet.anims.currentFrame?.index ?? 1) >= PET_SURPRISE_HOLD_FRAME) pet.anims.pause();
      } else if (pet.anims.isPaused) pet.anims.resume();
      pet.setFlipX(project(pl.x, pl.y).sx < to.sx);
    } else if (react) {
      if (pet.anims.isPaused) pet.anims.resume(); // por si quedó retenida en el cuadro 4
      // Phaser conserva el último cuadro cuando termina el cariño. La victoria sigue activa durante el cierre.
      if (animActual !== react || (!carino && !pet.anims.isPlaying)) pet.play(react);
      pet.setFlipX(project(pl.x, pl.y).sx < to.sx);
    } else if (moving) {
      if (pet.anims.currentAnim?.key !== an.run || !pet.anims.isPlaying) pet.play(an.run);
      pet.setFlipX(to.sx < from.sx);
    } else {
      // (09-12-2026, usuario: "mira para el otro lado") quieta mira HACIA su dueño (las hojas miran a la derecha: espejo si está a su izquierda)
      const faceJ = project(pl.x, pl.y).sx < to.sx;
      const current = pet.anims.currentAnim?.key;
      const gestoEnCurso = pet.anims.isPlaying && current === an.patitas;
      if (!gestoEnCurso) {
        if (this.time.now >= p.patitasNextAt && this.anims.exists(an.patitas)) {
          pet.play(an.patitas);
          p.patitasNextAt = this.time.now + Phaser.Math.Between(9000, 16000);
        } else if (this.anims.exists(an.idle) && (current !== an.idle || !pet.anims.isPlaying)) {
          pet.play(an.idle);
        }
      }
      pet.setFlipX(faceJ);
    }
    const bodyH = 150 * to.s * VIEW.CHAR_K * PET_MATCH_K; // (09-12-2026, usuario) un poco más grande
    // (09-12-2026, usuario: "se ve mal") escala UNIFORME: antes setDisplaySize forzaba otra proporción (0,62 x 0,42 en un cuadro cuadrado) y el perro
    // se veía aplastado. Ahora el perro sentado (185 px visibles de los 192 del cuadro) mide PET_MATCH_H del alto del jugador; corriendo, lo que dé su dibujo
    const petScale = (bodyH * PET_MATCH_H) / PET_FRAME_VIS_H;
    let salto = 0;
    let roceX = 0;
    const { currentFrame, accumulator, nextTick } = pet.anims;
    if (currentFrame && nextTick > 0) {
      const cuadro = currentFrame.index - 1 + accumulator / nextTick;
      if (carino) {
        // Se arrima a la pierna al bajar la cabeza y se aparta al enderezarse.
        const roce = clamp((cuadro - 1) / 6, 0, 1);
        roceX = (pet.flipX ? -1 : 1) * 4 * to.s * Math.sin(Math.PI * roce);
      } else if (saltos && react === saltos) {
        // Despega con el impulso (segundo cuadro) y vuelve al suelo al cambiar a la pose de aterrizaje (sexto).
        const vuelo = clamp((cuadro - 1) / 4, 0, 1);
        salto = 4 * vuelo * (1 - vuelo);
      }
    }
    // (09-12-2026, usuario) SOMBRA de la mascota, como la del personaje (elipse negra al 30 % en el suelo, bajo ella)
    p.shadow ??= this.add.ellipse(0, 0, 10, 4, 0x000000, 0.3);
    const shW = bodyH * 0.2 * (1 - 0.25 * salto); // (cambio 984, usuario) la sombra de la mascota, la mitad (antes 0,4)
    // (usuario) mientras hace su DEFENSIVO, la mascota es la del DEFENSIVO (dogDef): la que sigue no se ve
    const petOn = !pl.vanished && !pl.launched && this.dogDef?.who !== p.who;
    const petBoost = mine && this.slowDimA > 0 ? 6000 : 0; // (09-12-2026, usuario) TIEMPO LENTO (el tuyo): tu mascota por encima del oscurecido
    p.shadow.setPosition(to.sx + roceX, to.sy).setSize(shW, shW / 3).setDisplaySize(shW, shW / 3).setDepth(to.sy - 1.01 + petBoost).setVisible(petOn);
    // (08-12-2026, usuario: "FLACA y GORDA se ven más pequeñas al correr") sus gatas corriendo van estiradas y el dibujo llena el ancho del cuadro, así que
    // quedaba más chico que sentadas: corriendo se agrandan (PET_RUN_K) y los pies (a 166 de 192 en las hojas de correr) van al suelo
    const running = pet.anims.currentAnim?.key === an.run;
    const runK = p.id === 'flaca' || p.id === 'gorda' ? PET_RUN_K[p.id] : PET_RUN_K.perro;
    pet.setPosition(to.sx + roceX, to.sy + 2 - bodyH * 0.11 * salto)
      .setOrigin(0.5, running ? PET_RUN_FEET : 1)
      .setScale(petScale * (running ? runK : 1))
      .setDepth(carino ? Math.max(to.sy + petBoost, pl.ch.depth) + 0.1 : to.sy - 1 + petBoost)
      .setVisible(petOn);
    // (09-12-2026, usuario) ATURDIDO: tu mascota (y su sombra) se ven NÍTIDAS como tu personaje, no bajo la niebla (stunFog.keepSharp; se registra una vez)
    if (mine) {
      this.stunFog?.keepSharp(pet);
      this.stunFog?.keepSharp(p.shadow);
    }
  }
  renderActors() {
    for (const a of this.everyone()) {
      if (a.launched || this.duel?.spectators.some(({ actor }) => actor === a)) continue;
      this.runDust(a, this.renderActorPose(a));
    }
    this.renderPetFollower();
    this.aura.update(this.game.loop.delta / 1000);
    this.botAura?.update(this.game.loop.delta / 1000);
    this.renderCharge();
    {
      // niebla del aturdido centrada en el cuerpo del jugador
      const pf = project(this.player.x, this.player.y);
      this.stunFog.update(this.game.loop.delta / 1000, pf.sx, (pf.sy + this.headPos(this.player).y) / 2);
    }
    const h = this.headPos(this.bot);
    // sin estrellas de la escena si el aturdido ya las trae dibujadas (ULTI completa) ni al recoger la raqueta
    this.dizzy.setVisible(!this.tut.dizzyHidden() && this.bot.stun > 0 && !this.bot.launched && !this.bot.ch.stunStarsDrawn && !this.bot.ch.pickingUp && !(this.bot.softUntil && this.time.now < this.bot.softUntil)).setPosition(h.x, h.y);
    const hp = this.headPos(this.player);
    // solo el aturdido del SMASH (la estirada también usa stun, sin estrellas)
    this.dizzyP.setVisible(this.player.stun > 0 && !this.player.launched && this.playerDizzy).setPosition(hp.x, hp.y);
    if (this.player.stun <= 0) this.playerDizzy = false;
  }

  /**
   * (30-11-2026, usuario) Mientras corre la cuenta de la DESCONCENTRACIÓN (los últimos 10 s, en el tutorial y en el partido) los golpes salen a
   * RALLY_LIMIT.rushK (×2) para que el punto se defina antes; en 0 el que golpee falla (lastHitter). Globo y cortita, a su velocidad. Vale para
   * tus golpes, los del bot / aliado y, en red, cada teléfono los suyos (los dos tienen la cuenta: 'rally-clock').
   */
  rallyRushK(kind?: string) {
    if (kind === 'lob' || kind === 'drop') return 1;
    const r = this.rallyRemaining;
    return this.phase === 'rally' && !this.serving && r !== null && r > 0 ? RALLY_LIMIT.rushK : 1;
  }

  resetRallyClock() {
    this.rallyElapsed = 0;
    this.rallyRemaining = null;
    this.rallyStillT = 0;
    this.rallyZeroT = 0;
    this.rallyForcedShot = undefined;
    this.rallyZeroLogged = false;
    this.rallyCountdown?.hide();
    this.rallyDanger?.setVisible(false);
  }

  guideServeLesson(): 'tap' | 'direct' | 'spin' | undefined {
    // (24-11-2026, usuario) el saque con efecto ya no se enseña en el nivel 2 (pasa al 15)
    if (this.guide === 'first' && this.score.played === 1) return 'tap';
    if (this.guide === 'first' && this.score.played === 2) return 'direct';
    // (25-11-2026, usuario) NIVEL 2: P1 saque directo (el bot no la devuelve), P2 sacas y DEFENSIVO, P3 saque con efecto (el bot responde)
    // (25-11-2026, usuario) NIVEL 2 ahora: P1 sacas como quieras y DEFENSIVO; P2 saque con efecto
    if (this.guide === 'spin' && this.score.played === 1) return 'spin';
  }

  /** (25-11-2026, usuario) pausa en lo más alto del saque directo (las 6 zonas): ahora en el NIVEL 1, P3 (antes nivel 2, P1) */
  aimPausePoint() {
    return this.guide === 'first' && (this.score.played === 1 || this.score.played === 2); // (25-11-2026, usuario) saque normal (P2) y directo (P3)
  }

  /** (25-11-2026, usuario) tutorial: al empezar los puntos que cuentan, "GANA 4 PUNTOS" grande (si no ganas, se repite el nivel sin EXP ni premios) */
  winGoalShown = false;
  showWinGoal() {
    // (25-11-2026, usuario) los que FALTAN (los guiados ya suman): con 3-0, GANA 1 PUNTO
    const left = Math.max(1, 4 - this.score.points[0]);
    // (02-12-2026, usuario) del tamaño del título DESCONCENTRACIÓN (62) y más al centro de la pantalla (0,3 -> 0,42 H)
    const t = this.add.text(this.scale.width / 2, this.scale.height * 0.42, left === 1 ? 'GANA 1 PUNTO' : `GANA ${left} PUNTOS!`, { ...textStyle(62, '#ffd23f'), stroke: '#2a1600', strokeThickness: 10 })
      .setOrigin(0.5).setScrollFactor(0).setDepth(6080).setScale(0.3);
    this.tweens.add({ targets: t, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, y: t.y - 30, delay: 1900, duration: 400, onComplete: () => t.destroy() });
    // (04-12-2026, usuario) debajo, chico y en blanco: las misiones del partido premian lo aprendido
    const s = this.add.text(this.scale.width / 2, t.y + 52, 'Utiliza lo aprendido' /* (cambio 875, usuario) antes 'Usa lo aprendido y habrá recompensas' */, { ...textStyle(30, '#ffffff'), align: 'center', wordWrap: { width: this.scale.width - 60 } })
      .setOrigin(0.5, 0).setScrollFactor(0).setDepth(6080).setAlpha(0);
    this.tweens.add({ targets: s, alpha: 1, delay: 200, duration: 250 });
    this.tweens.add({ targets: s, alpha: 0, y: s.y - 30, delay: 1900, duration: 400, onComplete: () => s.destroy() });
  }
  /** (paso 6, B2) de vuelta del director (es del partido: tutorial por nivel, sin guía); lo de la guía, por ganchos */
  tutNetGuard(v: Who) {
    return (
      v === 'bot' && this.tutorial && !this.doubles && getPlayer().level < TUTORIAL_DUEL_LEVEL &&
      this.player.x >= NET_ZONE_X && !this.ball.power && !this.tut.scriptedPoint() && !this.doingGuidePoint()
    );
  }
  /** ¿punto guiado o de ejercicio? (paso 6, B2) con guía lo responde el director; sin guía, el ejercicio del tutorial por nivel */
  doingGuidePoint() {
    return this.tut.guidedPoint() ?? this.lessonPractice();
  }
  steerBotToBall(...a: Parameters<BotDriver['steerBotToBall']>): ReturnType<BotDriver['steerBotToBall']> {
    return this.botDriver.steerBotToBall(...a);
  }
  /** a dónde va el bot por la pelota en curso, en cuánto llega la pelota (s) y el vx con que se calculó (otro golpe = otro cálculo) */
  botRunTo: { x: number; y: number; t: number; vx: number; at: number } | null = null;
  /** (25-11-2026, usuario) en las pausas del tutorial también se para el AMBIENTE (espectadores, paseantes, autos, farol) */
  private ambientClock!: AmbientClock;
  setAmbientPaused(on: boolean) {
    if (!on && !this.ambientClock.paused) return;
    this.ambientClock.setPaused(on);
    for (const o of this.children.list) {
      const d = (o as unknown as { depth: number }).depth;
      if (!(d > -20 && d < -19) && d !== -15) continue; // -15: el PÁJARO (fx/AmbientBird.ts)
      const sp = o as Phaser.GameObjects.Sprite;
      if (on) {
        if (sp.anims?.isPlaying) sp.anims.pause();
        for (const t of this.tweens.getTweensOf(o)) if (!t.isPaused()) t.pause();
      } else {
        if (sp.anims?.isPaused) sp.anims.resume();
        for (const t of this.tweens.getTweensOf(o)) if (t.isPaused()) t.resume();
      }
    }
  }

  /** el bot llevado por el guion (steerBotToBall): corre con su animación; se apaga solo cada fotograma */
  botRun = { on: false, dirX: 0 };
  planBotServe(...a: Parameters<BotDriver['planBotServe']>): ReturnType<BotDriver['planBotServe']> {
    return this.botDriver.planBotServe(...a);
  }
  guidedServeRestHeld = false;
  /** (30-11-2026, usuario) nivel 8, P2 (DESCONCENTRACIÓN): ningún aviso lateral (velocidad del saque, let, al aire…): solo la cuenta del peloteo */
  noSideNotices() {
    return this.tut.sideNoticesOff();
  }
  sideNotice(text: string, color: number, ms: number, icon?: Parameters<typeof showSideNotice>[4]) {
    if (this.noSideNotices()) return;
    showSideNotice(this, text, color, ms, icon);
  }
  private guidedReturnServe() {
    this.guidedServeRestHeld = false;
    this.bot.ch.facing = this.ball.s.y >= this.bot.y ? 1 : -1;
    const returnSpot = this.tut.guidedReturnSpot(); // (02-12-2026, usuario) nivel 9: te pone bajo la T y la pelota va ahí
    const me = returnSpot ?? this.player;
    this.applyBotShot({
      tx: clamp(me.x + 85, COURT.left + 45, NET_X - 115),
      ty: clamp(me.y, COURT.top + 60, COURT.bottom - 60),
      speed: SHOT_SPEED * 0.85,
      kind: 'normal',
      margin: 24,
      intent: 'normal',
      quality: 1,
    }, false, 'fire');
    this.tut.onGuidedReturn();
  }
  holdGuidedServeRest() {
    this.guidedServeRestHeld = true;
    const s = this.ball.s;
    s.vx = s.vy = s.vz = 0;
  }
  moveToGuidedServeRest() {
    const s = this.ball.s;
    const bt = this.bot;
    const maxX = this.rivalWallLimit();
    if (!this.guidedServeRestHeld) {
      if (this.steerBotToBall() && this.reachDist(bt, s) <= HIT_RANGE * 0.45) this.guidedReturnServe();
      return;
    }
    // Si el saque válido se le escapa, conserva esa pelota y llega corriendo a su costado.
    const dx = clamp(s.x + 15, B_X[0], maxX) - bt.x;
    const dy = clamp(s.y + (s.y >= LAT_C ? -18 : 18), Y_MIN, Y_MAX) - bt.y;
    const d = Math.hypot(dx, dy);
    if (d <= 1) {
      this.guidedReturnServe();
      return;
    }
    const step = Math.min(d, this.ai.speed * 1.8 * this.game.loop.delta / 1000);
    bt.x += dx * step / d;
    bt.y += dy * step / d;
    this.botRun = { on: true, dirX: Math.sign(dy) };
  }
  /** (cambio 934) tras reiniciar por la PRUEBA del COMBO rival: el peloteo arranca en 'rtest' */
  rivalTestPending = false;
  /** (02-12-2026) COMBO de EFECTO: lado elegido (-1 izquierda, 1 derecha, 0 sin elegir) */
  comboSpinSide: -1 | 0 | 1 = 0;
  /** (02-12-2026, usuario) el rival está congelado en una pausa: no cambia de clip (setMoving), se queda en el cuadro en que quedó */
  botPoseLocked = false;

  // (25-11-2026, usuario) NIVEL 2: ya sin pausas del entrenador; la pelota se congela y pulsas DEFENSIVO (tickGuide / activateDash)

  // ---------------------------------------------------------------- EJERCICIOS de los niveles 3 y 4 (24-11-2026, usuario)
  /** pasos del ejercicio: nivel 3 = izquierda, derecha, cortita; nivel 4 = te lo muestra el juego, lo haces tú */
  private lessonSteps() {
    return this.lesson === 3 ? 3 : this.lesson === 4 ? 2 : 0;
  }
  /** ¿Se está haciendo el ejercicio? (primer punto, hasta terminar sus pasos) */
  lessonPractice() {
    return !!this.lesson && this.score.played === 0 && this.lessonStep < this.lessonSteps();
  }
  /** El bot lanza una pelota cómoda hacia ti y sale la explicación del paso (una vez por paso). */
  feedLessonBall() {
    this.state.setServing(false, 'feedLessonBall');
    this.serveCtl.startRally();
    this.state.setBounces(0, 'feedLessonBall');
    const p = this.player;
    const s = this.ball.s;
    s.x = Math.max(NET_X + 90, this.bot.x - 15);
    s.y = this.bot.y;
    s.z = 45;
    this.bot.ch.swing();
    this.hitFx(s.x, s.y, s.z, false); // (cambio 825) su golpe-impacto
    aimShot(s, clamp(p.x + 55, COURT.left + 18, NET_X - 55), clamp(p.y, COURT.top + 40, COURT.bottom - 40), 360, 30);
    this.ball.setKind('normal');
    this.ball.setPower(false);
    this.ball.setMaxCharge(false);
    this.lastHitter = 'bot';
    this.shotsThisPoint = Math.max(2, this.shotsThisPoint);
    this.lessonOnFeed();
  }
  private lessonOnFeed() {
    const step = this.lessonStep;
    if (this.lessonAsked === step) return;
    this.lessonAsked = step;
    const texts = this.lesson === 3
      ? ['Al golpear, el joystick decide hacia dónde va. Mueve el joystick a la IZQUIERDA y golpea.', 'Ahora a la DERECHA.', 'Joystick ABAJO al golpear: una cortita junto a la red.']
      : ['Pulsa ESPECIAL para armar tu golpe: sale como una bola de poder y, si el rival la toca, queda aturdido. Mira.', 'Ahora tú: pulsa ESPECIAL y golpea.'];
    const begin = () => {
      if (this.lesson === 4 && step === 0) return this.lessonAuto(step); // la demostración
      this.coach.attempt(() => this.lessonStep > step, () => this.lessonAuto(step));
    };
    this.coach.pause(texts[step] ?? '', begin);
  }
  /** El juego hace el paso por ti: AUTO con la dirección del paso (nivel 3) o arma el ESPECIAL y golpea (nivel 4). */
  private lessonAuto(step: number) {
    if (this.lesson === 3) {
      this.lessonAim = [new Phaser.Math.Vector2(-1, 0), new Phaser.Math.Vector2(1, 0), new Phaser.Math.Vector2(0, 1)][step] ?? null;
    } else if (this.lesson === 4) {
      this.smashBtn.reduceCooldown(999);
      // si aún no se puede armar (saque, sin pelota), lo vuelve a intentar enseguida
      if (!this.smashArmed && !this.activateSmash()) {
        this.coach.attempt(() => this.lessonStep > step, () => this.lessonAuto(step), undefined, 300);
        return;
      }
    }
    this.coach.demo(true);
  }
  /** Cada golpe tuyo durante el ejercicio. */
  lessonPlayerHit(power: boolean) {
    if (!this.lessonPractice()) return;
    const step = this.lessonStep;
    let ok = false;
    if (this.lesson === 3) {
      const want = (['left', 'right', 'drop'] as const)[step];
      ok = this.shotFromJoystick() === want;
      if (ok) this.tutMission((['t03Left', 't03Right', 't03Drop'] as const)[step]);
    } else if (this.lesson === 4) {
      ok = power;
      if (ok && step === 1) this.tutMission('t04Arm');
      if (ok) this.smashBtn.reduceCooldown(999); // listo para el paso siguiente
    }
    if (!ok) return;
    this.lessonStep++;
    this.lessonAim = null;
    this.coach.demo(false);
    if (this.lessonPractice()) this.lessonOnFeed(); // el siguiente paso, ya
  }

  /** (25-11-2026, usuario) centro (a lo ancho) de la mitad izquierda (-1) o derecha (1) de tu cancha */
  /** (09-12-2026, usuario) el SMASH normal (REMATE sin SMASH!) pierde fuerza con la distancia a la red: 1 en la red, 0,7 en la línea de fondo */
  backcourtSmashK() {
    return 1 - 0.3 * clamp((NET_X - this.player.x) / (NET_X - COURT.left), 0, 1);
  }

  guideTargetY(side: number) {
    return LAT_C + side * (LAT_C - COURT.top) / 2;
  }

  /** tu línea de saque (el fondo de los cuadros de saque, como computeServeBox) */
  guideServiceLine() {
    return NET_X - (NET_X - COURT.left) * 0.538;
  }

  /**
   * (25-11-2026, usuario) cuadros del primer partido, en tu lado: 0 = el rectángulo de abajo (de la línea de fondo a la de saque), mitad izquierda;
   * 1 = cuadro de saque de arriba a la izquierda; 2 = arriba a la derecha; 3 = todo el rectángulo de abajo. `side` cambia el lado de 0 (1 = derecha).
   */
  guideZoneRect(i: number, side?: -1 | 1) {
    const sv = this.guideServiceLine();
    const half = (s: number) => (s < 0 ? { y0: COURT.top, y1: LAT_C, side: -1 } : { y0: LAT_C, y1: COURT.bottom, side: 1 });
    if (i === 0) return { x0: COURT.left, x1: sv, ...half(side ?? -1) }; // (25-11-2026, usuario) solo el de abajo: de la línea de fondo a la de saque
    if (i === 1) return { x0: sv, x1: NET_X, ...half(-1) };
    if (i === 2) return { x0: sv, x1: NET_X, ...half(1) };
    if (i === 4) return { x0: sv, x1: NET_X, y0: COURT.top, y1: COURT.bottom, side: 0 }; // (25-11-2026, usuario) todo el de delante (de la línea de saque a la red)
    return { x0: COURT.left, x1: sv, y0: COURT.top, y1: COURT.bottom, side: 0 };
  }

  /** ¿Tu personaje está dentro del cuadro? (en los de abajo vale estar detrás de la línea de fondo) */
  inGuideZone(r: ReturnType<MatchScene['guideZoneRect']>) {
    const p = this.player;
    const xOk = r.x0 === COURT.left ? p.x <= r.x1 - 12 : p.x >= r.x0 + 15;
    const yOk = r.side < 0 ? p.y <= LAT_C - 10 : r.side > 0 ? p.y >= LAT_C + 10 : true; // (25-11-2026, usuario) margen más chico: dentro del cuadro ya vale
    return xOk && yOk;
  }

  guideZonePoints(r: ReturnType<MatchScene['guideZoneRect']>) {
    // De línea a línea, con un margen para que se sigan viendo las líneas de la cancha.
    return [project(r.x0 + 4, r.y0 + 4), project(r.x0 + 4, r.y1 - 4), project(r.x1 - 4, r.y1 - 4), project(r.x1 - 4, r.y0 + 4)]
      .map(({ sx, sy }) => ({ x: sx, y: sy }));
  }

  drawGuideZone(g: Phaser.GameObjects.Graphics, points: { x: number; y: number }[], color: number) {
    g.clear().fillStyle(color, 0.25).fillPoints(points, true).lineStyle(4, color, 0.9).strokePoints(points, true);
  }

  /** El mismo cuadro pasa a verde al llegar y se desvanece con el check. */
  guideCheck(r: ReturnType<MatchScene['guideZoneRect']>) {
    sfx(this, 'equipar');
    const points = this.guideZonePoints(r);
    const x = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const y = (points[0].y + points[2].y) / 2;
    const box = this.add.graphics().setDepth(1.5);
    this.drawGuideZone(box, points, 0x2ecc71);
    this.guideZoneSuccess = { box, points };
    // (25-11-2026, usuario) por DETRÁS de tu personaje (antes 6066, encima)
    const D = this.player.ch.depth - 4;
    // aro que se expande
    const ring = this.add.graphics().setDepth(D).setPosition(x, y);
    ring.lineStyle(6, 0x7dffb0, 1).strokeCircle(0, 0, 40);
    ring.setScale(0.6);
    this.tweens.add({ targets: ring, scale: 2.2, alpha: 0, duration: 520, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    // destellos que salen hacia fuera
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const st = this.add.star(x, y, 4, 4, 10, 0xfff3bb).setDepth(D);
      this.tweens.add({ targets: st, x: x + Math.cos(a) * 85, y: y + Math.sin(a) * 85, angle: 180, alpha: 0, scale: 0.4, duration: 600, ease: 'Quad.easeOut', onComplete: () => st.destroy() });
    }
    // el check: entra con rebote, late mientras se ve y se va subiendo
    const g = this.add.container(x, y).setDepth(D + 1);
    const glow = this.add.graphics();
    glow.fillStyle(0x7dffb0, 0.35).fillCircle(0, 0, 50);
    const ic = this.add.graphics();
    ic.fillStyle(0x000000, 0.35).fillCircle(2, 4, 38);
    ic.fillStyle(0x2ecc71, 1).fillCircle(0, 0, 38);
    ic.lineStyle(5, 0xffffff, 1).strokeCircle(0, 0, 38);
    ic.lineStyle(10, 0xffffff, 1).beginPath().moveTo(-17, 1).lineTo(-5, 15).lineTo(19, -13).strokePath();
    g.add([glow, ic]);
    g.setScale(0.2);
    this.tweens.add({ targets: g, scale: 1, duration: 280, ease: 'Back.easeOut' });
    this.tweens.add({ targets: glow, scale: 1.25, alpha: 0.4, duration: 300, delay: 280, yoyo: true, repeat: 1 });
    const fade = { alpha: 0, delay: 1000, duration: 350 };
    this.tweens.add({ targets: g, ...fade, y: y - 30, onComplete: () => g.destroy() });
    this.tweens.add({
      targets: box, ...fade, onComplete: () => {
        if (this.guideZoneSuccess?.box === box) this.guideZoneSuccess = undefined;
        box.destroy();
      }
    });
    this.guideCheckObjs.push(ring, g);
  }
  /** (25-11-2026, usuario) pelota quieta del tutorial: aros que laten a su alrededor (para que se vea a dónde ir) */
  private ballPulse?: Phaser.GameObjects.Graphics;
  private ballPulseAt = 0;
  /** `maxMs` > 0: late solo ese tiempo (p. ej. 2 latidos) y se queda quieto */
  tickBallPulse(on: boolean, maxMs = 0) {
    if (!on) {
      this.ballPulse?.setVisible(false);
      this.ballPulseAt = 0;
      return;
    }
    if (!this.ballPulseAt) this.ballPulseAt = this.time.now;
    if (maxMs > 0 && this.time.now - this.ballPulseAt >= maxMs) {
      this.ballPulse?.setVisible(false);
      return;
    }
    this.ballPulse ??= this.add.graphics();
    const s = this.ball.s;
    const b = project(s.x, s.y, s.z);
    const t = ((this.time.now - this.ballPulseAt) % 900) / 900; // un latido cada 0,9 s
    const g = this.ballPulse.setVisible(true).clear().setDepth(6000 + b.sy + 5);
    const r0 = 14 * b.s;
    g.lineStyle(5 * b.s, 0xffd23f, 1 - t).strokeCircle(b.sx, b.sy, r0 + 34 * b.s * t);
    g.lineStyle(3 * b.s, 0xffffff, 0.8 * (1 - t)).strokeCircle(b.sx, b.sy, r0 + 18 * b.s * t);
  }

  /** (25-11-2026, usuario) el check y su aro, siempre por DETRÁS de tu personaje (su profundidad cambia con el oscurecido) */
  guideCheckObjs: Phaser.GameObjects.GameObject[] = [];
  guideZoneSuccess?: { box: Phaser.GameObjects.Graphics; points: { x: number; y: number }[] };
  keepCheckBehind() {
    if (!this.guideCheckObjs.length) return;
    this.guideCheckObjs = this.guideCheckObjs.filter((o) => o.active);
    const D = this.player.ch.depth - 4;
    for (const o of this.guideCheckObjs) (o as Phaser.GameObjects.Container).setDepth(D + (o instanceof Phaser.GameObjects.Container ? 1 : 0));
  }

  /** (24-11-2026) misión del tutorial: solo cuenta si es de las de este nivel (domain/tutorialMissions.ts) */
  /** `alertTitle`: texto de la alerta si no es el título de la misión */
  tutMission(id: MissionId, alertTitle?: string) {
    if (this.tutMissions?.includes(id)) this.tutDirector.guideMission(id, alertTitle);
  }

  /**
   * (25-11-2026, usuario) NIVEL 1 (guía 'first'), con un aviso en pantalla: todo se oscurece menos tu personaje, el cuadro al que tienes que ir,
   * la pelota y el joystick (y el botón de saque en la lección del saque directo). Solo el usuario: el rival bot queda oscurecido.
   */
  /**
   * (cambio 885, usuario: "en la nieve el opaco no funciona donde están el joystick y los botones") el oscurecido del tutorial vive en la cámara
   * del MUNDO; la franja de los controles (controlsBackdrop, en la cámara de interfaz) quedaba encima sin oscurecer: en la nieve es clara y
   * opaca. Este velo, también de interfaz, la oscurece igual (bajo los controles: depth 4950).
   */
  tickGuideUiDim(on: boolean) {
    // (usuario: "al cambiar de personaje la zona del joystick se veía más opaca: lo opaco debe ser igual en toda la pantalla") ya no se pone un
    // velo sobre la franja (oscurecía dos veces la parte donde se ve el mundo): mientras hay oscurecido la franja se quita y se ve el mundo,
    // oscurecido parejo como el resto. Los controles se atenúan aparte (el árbitro, 'guide:dim'). (paso 7, C) fuera guideUiDim: ya nadie lo creaba
    // (paso 7, C) la franja sin opacidad mientras la guía oscurece (por el árbitro: también la quita un poder en curso, 'power')
    if (on) this.ui.set('guide:footer', { backdropAlpha: 0 });
    else this.ui.release('guide:footer');
  }
  /**
   * (usuario: "con la ULTI y el ESPECIAL se opaca todo menos el joystick y los botones") mientras se ve un poder (cinemática del ESPECIAL o de la
   * ULTI, BOLA DE ENERGÍA) los controles quedan atenuados y la franja oculta, en el tutorial y en el partido
   */
  private tickPowerUiDim() {
    const on = this.cine.active || this.inferno.executing || !!this.legend;
    // (paso 7, C) por el árbitro: controles a ULTI_HUD_DIM (la más baja gana: con la guía o la ULTI encendidas, queda la suya) y sin franja
    if (on) this.ui.set('power', { controlsDim: ULTI_HUD_DIM, backdropAlpha: 0 });
    else this.ui.release('power');
  }

  /** (29-11-2026) cuánto lleva la pelota quieta con la cuenta del peloteo en 0 */
  private rallyStillT = 0;
  /** (09-12-2026, usuario: "se queda ahí siempre") cuánto lleva la cuenta en 0 (s de juego) */
  private rallyZeroT = 0;
  private tickRallyClock(dt: number) {
    if (this.tut.rallyClockHeld()) return;
    if (this.phase !== 'rally' || this.serving || this.doingGuidePoint()) {
      if (this.rallyElapsed || this.rallyRemaining !== null) this.resetRallyClock();
      return;
    }
    if (this.rallyRemaining === null) {
      if (this.net?.role === 'guest') return;
      this.rallyElapsed += dt;
      if (this.rallyElapsed < RALLY_LIMIT.warnAfter) return;
      this.rallyRemaining = Math.max(0, RALLY_LIMIT.warnAfter + RALLY_LIMIT.countdown - this.rallyElapsed);
      this.net?.sendAction('rally-clock', { pt: this.netPt });
      this.diag?.log('rally-clock', { left: Math.round(this.rallyRemaining * 10) / 10, lastHitter: this.lastHitter ?? '-' }); // (02-12-2026) LOG
    } else {
      this.rallyRemaining = Math.max(0, this.rallyRemaining - dt);
    }
    this.rallyCountdown.show(Math.ceil(this.rallyRemaining));
    if (this.rallyRemaining === 0 && !this.rallyZeroLogged) {
      this.rallyZeroLogged = true;
      this.rallyZeroAt = performance.now();
      this.diag?.log('rally-zero', { lastHitter: this.lastHitter ?? '-', bounces: this.bounces }); // (02-12-2026) LOG: la cuenta llegó a 0
    }
    // (29-11-2026, usuario) DESCONCENTRACIÓN en 0 y la pelota QUIETA (nadie la golpea): punto del que la tiró si quedó DENTRO del campo rival;
    // si quedó fuera, del otro
    const bs = this.ball.s;
    const forced = this.rallyForcedShot;
    if (this.rallyRemaining === 0 && (!forced || this.tut.rallyZeroFails()) && this.lastHitter && this.net?.role !== 'guest' && Math.hypot(bs.vx, bs.vy) < 15 && bs.z < 3) {
      this.rallyStillT += dt;
      if (this.rallyStillT >= 0.5) {
        this.rallyStillT = 0;
        const last = this.lastHitter;
        const inside = !forced && isInCourt(bs.x, bs.y, this.doubles) && (last === 'player' ? bs.x > NET_X : bs.x < NET_X);
        const w: Who = inside ? last : last === 'player' ? 'bot' : 'player';
        const reason = forced === 'net' ? '¡RED!' : forced === 'out' ? '¡FUERA!' : inside ? '¡DESCONCENTRADO!' : '¡FUERA!'; // (02-12-2026, usuario) sin 'TIEMPO ·'
        this.pointTo(w, reason, w === 'player' ? '#8fd0ff' : '#ff9aa3');
        return;
      }
    } else this.rallyStillT = 0;
    // (09-12-2026, usuario: "se queda ahí siempre") RESPALDO: 3 s en 0 sin que se defina el punto (nadie golpea y la pelota sigue en
    // movimiento, rebotando, etc.): termina el punto y lo gana el ÚLTIMO que devolvió bien (lastHitter)
    if (this.rallyRemaining === 0 && this.net?.role !== 'guest') {
      this.rallyZeroT += dt;
      if (this.rallyZeroT >= RALLY_ZERO_END_S) {
        this.rallyZeroT = 0;
        // si el último golpe ya fue en 0 (golpe fallado: rallyForcedShot), el que respondió bien es el otro
        const last: Who = this.lastHitter ?? 'player';
        const w: Who = this.rallyForcedShot ? (last === 'player' ? 'bot' : 'player') : last;
        this.diag?.log('rally-zero-timeout', { winner: w, forced: this.rallyForcedShot ?? '-' }); // (09-12-2026) LOG
        this.pointTo(w, '¡DESCONCENTRADO!', w === 'player' ? '#8fd0ff' : '#ff9aa3');
        return;
      }
    }
    if (this.rallyRemaining > RALLY_LIMIT.dangerAt) return;
    this.drawRallyDanger(1 - this.rallyRemaining / RALLY_LIMIT.dangerAt);
  }

  private drawRallyDanger(intensity: number) {
    if (!this.rallyDanger) {
      const key = 'rally-danger-vignette';
      const size = 128;
      if (!this.textures.exists(key)) {
        const tex = this.textures.createCanvas(key, size, size);
        if (!tex) return;
        const ctx = tex.getContext();
        const light = ctx.createRadialGradient(64, 64, 21, 64, 64, 72);
        light.addColorStop(0, 'rgba(255,255,255,0)');
        light.addColorStop(0.4, 'rgba(255,255,255,0.07)');
        light.addColorStop(1, 'rgba(255,255,255,1)');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, size, size);
        tex.refresh();
      }
      this.rallyDanger = this.add.image(0, 0, key).setOrigin(0).setScrollFactor(0).setDepth(4900);
    }
    const color = Phaser.Display.Color.GetColor(255, Math.round(100 - 88 * intensity), 24);
    this.rallyDanger.setDisplaySize(this.scale.width, this.scale.height).setVisible(true).setTint(color).setAlpha(0.42 + intensity * 0.48);
  }

  update(_t: number, deltaMs: number) {
    // (paso 3, docs/ANALISIS-PARTIR-MATCHSCENE.md C.3) el cuadro corre por ETAPAS, en el orden de match/frame.ts. Una etapa que
    // devuelve 'stop' corta el cuadro: lo que sigue (también simClock y netSendState) no corre, como las salidas de antes
    const f = this.frameData;
    resetFrame(f, deltaMs);
    try {
      for (const [, run] of MATCH_STAGES) if (run(this, f) === 'stop') return;
    } finally {
      this.ui.apply(deltaMs); // (paso 7) el árbitro de interfaz corre en todos los cuadros, también si una etapa cortó el cuadro
    }
  }

  /** (paso 5) lo que el partido le pregunta al tutorial (match/tutorial/TutorialHooks.ts): NO_TUTORIAL sin guía */
  tut: TutorialHooks = NO_TUTORIAL;
  /** (paso 6) siempre existe (también sin guía): los reinicios de los niveles corren en todos los partidos. Los niveles lo usan por m.tutDirector */
  readonly tutDirector = new TutorialDirector(this);
  /** (paso 7, match/ui/UiArbiter.ts) quien decide la interfaz: cada fuente pide con set y suelta con release. Hoy (parte A) solo el realce */
  /** (paso 9) los poderes (match/powers/): ZONA */
  readonly zoneCtl = new ZoneCtl(this);
  /** (paso 9) RAQUETA PERDIDA */
  readonly racketCtl = new RacketLostCtl(this);
  /** (paso 9) TIEMPO LENTO */
  readonly slowCtl = new SlowDashCtl(this);
  /** (paso 9) METEORO */
  readonly meteorCtl = new MeteorCtl(this);
  /** (paso 9) la pantalla negra que comparten METEORO y SAMURAI */
  readonly defDimCtl = new DefDim(this);
  /** (paso 9) SAMURAI */
  readonly samuraiCtl = new SamuraiCtl(this);
  readonly defEvoCtl = new DefensiveEvoCtl(this); // (15-12-2026) EVOLUCIÓN DEL DEFENSIVO
  /** (14-12-2026) COMBO de AGILIDAD del rival: pose de carga hasta su golpe y su estirada */
  readonly rivalAgilityCtl = new RivalAgilityCtl(this);
  readonly serveFlow = new ServeFlowCtl(this);
  readonly pointsCtl = new PointsCtl(this);
  readonly hitsCtl = new HitsCtl(this);
  readonly hitFxCtl = new HitFxCtl(this);
  readonly chargeCtl = new ChargeCtl(this);
  readonly remateCtl = new RemateCtl(this);
  readonly netLink = new NetLinkCtl(this);
  readonly netRival = new NetRivalCtl(this);
  readonly netRemotePowers = new NetRemotePowersCtl(this);
  readonly net2Ctl = new Net2Ctl(this);
  readonly botDriver = new BotDriver(this);
  readonly botRemateCtl = new BotRemateCtl(this);
  readonly doublesCtl = new DoublesCtl(this);
  readonly duelCtl = new DuelCtl(this);
  readonly comboCtl = new ComboCtl(this);
  readonly comboGestureCtl = new ComboGesture(this);
  readonly comboSplitCtl = new ComboSplit(this);
  readonly remoteComboCtl = new RemoteComboCtl(this);
  /** (paso 9) HURACÁN (y HELICÓPTERO) */
  readonly hurricaneCtl = new HurricaneCtl(this);
  /** (paso 9) DEFENSA DEL PERRO */
  readonly dogCtl = new DogDefenseCtl(this);
  /** (paso 9) ¡A LAS ESTRELLAS! */
  readonly skyCtl = new SkyCtl(this);
  /** (paso 9) el salto con el tornado / el círculo que comparten HURACÁN y APOCALIPSIS */
  readonly powerLift = new PowerLift(this);
  /** (paso 9) APOCALIPSIS */
  readonly apocCtl = new ApocalipsisCtl(this);
  /** (paso 9) ULTI LEGENDARIA (guion, carga, golpe final, fin) */
  readonly legendCtl = new LegendCtl(this);
  /** (paso 9) INFERNO DRIVE (armar, lanzar, su carrera y su impacto) */
  readonly infernoCtl = new InfernoCtl(this);
  /** (paso 9) la ULTI en juego (dueño, víctima, aturdido, la del rival bot y del compañero) */
  readonly ultiCtl = new UltiCtl(this);
  readonly ui = new UiArbiter({ player: () => this.player, ball: () => this.ball, bot: () => this.bot });
  /** (paso 3) datos que comparten las etapas de un cuadro (uno solo, reutilizado) */
  private readonly frameData: Frame = newFrame();
  /**
   * (paso 3) reinicio del log de FLUIDEZ en una pausa a propósito (no cuenta como tirón). `full`: pausa del COMBO (tuya o del rival),
   * empieza el segundo de nuevo. Si no: cinemática del SMASH o ULTI LEGENDARIA (en red, además, sin contar los estados que no llegan)
   */
  private fluPause(full: boolean) {
    this.flu.lastFrame = 0;
    if (full) {
      this.flu.at = 0;
      this.flu.frames = 0;
      this.flu.maxF = 0;
      this.flu.jank = 0;
      this.flu.lagSum = 0;
      this.flu.lagMax = 0;
      this.flu.bufSum = 0;
      this.diagStateAt = performance.now();
      this.fluSkip = true;
    } else if (this.net) {
      this.diagStateAt = performance.now();
      this.flu.lastIn = 0;
      this.fluSkip = true;
    }
  }

  /** etapa 'siempre' — A.3 #1: log 2v2, apaga estelas del COMBO fuera del peloteo, golpe pendiente de un temporizador */
  stageAlways(f: Frame): 'stop' | void {
    if (this.net2 && this.diag) this.diag2Frame();
    // (02-12-2026, usuario) la pelota del COMBO de FUERZA (estela roja ancha) se apaga al terminar (choca con la pared, con un jugador, punto)
    if (this.phase !== 'rally') {
      this.ball.setComboStrength(false);
      this.ball.setComboPrecision(false);
    }
    this.netFlushHit(); // golpe propio de un temporizador (cinemáticas): se envía cuanto antes
  }

  /** etapa 'pausa' — A.3 #2: ⛔ menú de pausa / segundo plano */
  stagePause(f: Frame): 'stop' | void {
    if (this.paused) {
      // (02-12-2026, log) juego en pausa (menú de pausa o app en segundo plano): no es un tirón; queda una vez en el log
      this.flu.lastFrame = 0;
      if (!this.diagPausedLogged) {
        this.diagPausedLogged = true;
        this.diag?.log('paused', { hidden: typeof document !== 'undefined' && document.hidden, phase: this.phase });
      }
      return 'stop';
    }
    this.diagPausedLogged = false;
  }

  /** etapa 'comboHud' — A.3 #3: ping y visibilidad de la barra del COMBO (antes de la salida de la pausa del COMBO) */
  stageComboHud(f: Frame): 'stop' | void {
    // El ping sigue midiendo la conexión durante pausas intencionales del Combo.
    this.netPingTick();
    // (02-12-2026, usuario) en el TUTORIAL no hay COMBO hasta el nivel 10 (ni la barra ni su uso)
    const comboVisible = this.comboOn() && (this.playerCombo.energy < COMBO.max || this.comboReadyPending) && !this.playerCombo.used && !this.serveUiOn();
    // Durante el drenaje, `ComboHud` se mantiene visible por sí mismo hasta que la última
    // fracción de energía sale; no lo apagamos antes desde el bucle principal.
    // (paso 7, C) por el árbitro: ¡A LAS ESTRELLAS! y el APOCALIPSIS la ocultan con su propio pedido; mientras absorbe, la barra decide sola
    if (this.duel) {
      this.ui.resync('comboHud');
      this.ui.set('comboHud', { comboHud: false });
    } else if (!this.comboHud.isAbsorbing) {
      this.ui.resync('comboHud');
      this.ui.set('comboHud', { comboHud: (comboVisible || this.tut.comboHudForced()) && !this.tut.comboHudHidden() });
    } // (02-12-2026) nivel 9, P1: presenta la barra antes de cargarla // (02-12-2026) oculto mientras el rival vuela
  }

  /** etapa 'pausaCombo' — A.3 #4: ⛔ pausa del COMBO */
  stageComboPause(f: Frame): 'stop' | void {
    const deltaMs = f.deltaMs;
    if (this.comboPause) {
      this.fluPause(true); // (02-12-2026, log) la pausa del COMBO (1 s, a propósito) no cuenta como tirón: salía como jank de ~1 s
      this.tickComboPause(deltaMs);
      return 'stop';
    }
  }

  /** etapa 'comboRemoto' — A.3 #5: ⛔ COMBO del rival; si terminó, lo limpia */
  stageRemoteCombo(f: Frame): 'stop' | void {
    const deltaMs = f.deltaMs;
    this.tickRivalComboCue(); // (cambio 938) el rival activa su COMBO: brillo de estrella
    if (this.phase === 'rally' && this.time.now < this.remoteComboUntil) {
      this.fluPause(true); // la pausa del COMBO del rival, igual
      this.tickRemoteComboFx(deltaMs);
      return 'stop';
    }
    if (this.remoteComboActor) this.clearRemoteComboPause();
    else if (this.remoteComboFrozen.length) this.resumeRemoteComboFrozen();
    this.clearRemoteComboFx(); // su pausa terminó (o se cortó): los demás vuelven a animarse
  }

  /** etapa 'relojes' — A.3 #6: ejercicio del tutorial, reloj del peloteo, ULTI, APOCALIPSIS, atenuado de poderes */
  stageClocks(f: Frame): 'stop' | void {
    const deltaMs = f.deltaMs;
    this.hitDbg?.frame(); // (diagnóstico dev.hitDebug) posiciones al empezar el frame
    if (!this.flashCineActive) {
      this.coach.tick(deltaMs); // (24-11-2026) turno del ejercicio del tutorial (10 s)
      this.tickRallyClock(deltaMs / 1000);
    }
    this.ultiTick(); // ULTI en juego
    this.apocVictimTick(); // (13-12-2026) APOCALIPSIS: la víctima aturdida por el meteorito hasta el golpe real
    this.tickPowerUiDim(); // (usuario) controles atenuados mientras se ve un poder (sin ULTI contra ULTI): se libera cuando su golpe se resolvió
  }

  /** etapa 'cinematica' — A.3 #7: ⛔ cinemática del SMASH */
  stageCine(f: Frame): 'stop' | void {
    // cinemática del SMASH: el partido queda congelado (física, jugadores, IA, relojes); solo se animan sus efectos
    if (this.cine.active) {
      if (this.guide) this.setAmbientPaused(true); // (26-11-2026, usuario) tutorial: el ambiente también queda congelado (animaciones incluidas)
      this.netCineSeen = true;
      this.fluPause(false); // (log de fluidez) la congelación de la cinemática no cuenta como tirón // (log) durante la cinemática no se envían ni reciben estados: no es un corte de red ni una caída de fps
      this.chargeSprite.hide(); // el efecto de carga no se queda congelado a medias
      this.rivalChargeSprite.hide();
      this.cine.update();
      return 'stop';
    }
  }

  /** etapa 'legendaria' — A.3 #8: ⛔ ULTI LEGENDARIA (y su penumbra que se va) */
  stageLegend(f: Frame): 'stop' | void {
    const deltaMs = f.deltaMs;
    // (17-11-2026) ULTI LEGENDARIA: peloteo automático con el partido congelado
    if (this.legend) {
      this.fluPause(false);
      this.tickLegend(deltaMs);
      return 'stop';
    }
    if (this.legendFade) this.legendFade = this.energyCine.drawDark(0, Math.min(deltaMs / 1000, 0.05));
  }

  /** etapa 'duelo' — A.3 #9: ⛔ DUELO EN LA RED */
  stageDuel(f: Frame): 'stop' | void {
    const deltaMs = f.deltaMs;
    // DUELO EN LA RED: tras el cara a cara el partido sigue parado (voleas, elección del lado, globo final)
    if (this.duel) {
      // (28-11-2026, usuario) durante el DUELO EN LA RED las recargas del DEFENSIVO y del ESPECIAL siguen corriendo (las tuyas y las del bot)
      const ddt = Math.min(deltaMs / 1000, 0.05);
      const cooldownDt = this.serveCooldownFrozen ? 0 : ddt;
      this.dashBtn.update(cooldownDt);
      this.smashBtn.update(cooldownDt);
      for (const b of this.doubles ? [...this.rivalBrains, this.allyBrain] : [this.brain]) b?.tickCooldowns(cooldownDt);
      this.flu.lastFrame = 0; // (02-12-2026, log) el DUELO RED deja el partido parado a propósito: no es tirón
      this.tickDuel(deltaMs);
      return 'stop';
    }
  }

  /** etapa 'tiempo' — A.3 #10: dt del cuadro, reancla tras una cinemática, red visual, recargas */
  stageTime(f: Frame): 'stop' | void {
    const deltaMs = f.deltaMs;
    const remateAtFrameStart = this.remateCine ?? this.botRemate;
    // En cámara lenta, un cuadro largo sigue avanzando el aro en tiempo real; la física recibe solo la fracción ralentizada.
    const realDt = Math.min(deltaMs / 1000, remateAtFrameStart || this.netRemateOn ? 0.25 : 0.05);
    const dt = realDt * this.slowMo;
    f.remateAtFrameStart = remateAtFrameStart;
    f.realDt = realDt;
    f.dt = dt;
    if (this.netCineSeen) {
      // salió de una cinemática: el rival sigue desde donde quedó en ella (no salta al último estado que llegó)
      this.netCineSeen = false;
      if (this.net && !this.net2 && performance.now() >= this.netBotLockUntil) this.netAnchor(this.bot.x, this.bot.y);
      // 2v2 online: los actores remotos siguen desde donde quedaron en la cinemática (no saltan al último estado que llegó)
      else if (this.net2) for (let k = 0; k < 3; k++) {
        const ra = this.net2Actor(k);
        if (ra) this.net2Anchor(k, ra.x, ra.y);
      }
    }
    this.netView.update(); // la red solo se redibuja mientras ondula / vibra
    this.syncAbilityLock(); // sin habilidades durante el saque y su resto
    const cooldownDt = this.serveCooldownFrozen ? 0 : dt;
    this.dashBtn.update(cooldownDt);
    this.smashBtn.update(cooldownDt);
  }

  /** etapa 'jugador' — A.3 #11: movimiento del jugador */
  stagePlayer(f: Frame): 'stop' | void {
    const { dt, realDt } = f;
    // --- jugador
    const pl = this.player;
    f.pl = pl;
    this.updateDashSprint(dt); // DASH sprint: el recorrido mueve al jugador (arranque / sprint / frenada)
    this.updateSlowDash(realDt); // (09-12-2026) TIEMPO LENTO: cámara lenta y zoom suave mientras corre
    this.updateShadowRun(dt); // SOMBRA: el clon corre al punto y al llegar cambias tu lugar con él
    // (paso 5 / B1) lo del tutorial va en this.tut.playerFrozen() (al final: todo es de solo lectura, el orden del || no cambia el resultado)
    const frozen =
      this.charging ||
      this.remateCine !== null || // REMATE: lo coloca bajo la pelota tickRemate
      this.remateRecover > 0 || // cae tras el golpe al aire del remate
      this.remateFall !== null || // (04-12-2026) SUPER SMASH: cae tras el golpe (lo mueve tickRemateFall)
      this.duelFrozen !== null || // tras el globo del duelo, ambos contendientes esperan la devolución o el punto
      pl.stun > 0 ||
      pl.vanished ||
      (this.shot.dashHit !== null && !this.shot.dashHit.sprint) || // DASH de teletransporte: se queda en el punto hasta devolver
      this.dashRun !== null || // DASH sprint: mientras corre lo mueve el sprint; al llegar queda libre
      this.phase === 'over' ||
      this.phase === 'pointover' || // (18-11-2026) quieto: su reacción al punto (ganado / perdido) no se corta
      this.phase === 'intro' ||
      (this.meServes && this.phase === 'toss') ||
      (this.meServes && this.phase === 'serve' && this.serveCtl.state !== 'POSITIONING') ||
      this.tut.playerFrozen(); // (paso 5) niveles 1-9: pausas, poses de carga, esperas del guion (TutorialDirector.playerFrozen)
    // al sacar (antes de lanzar) solo hay desplazamiento lateral dentro de la mitad de la línea de fondo
    const positioning = this.meServes && this.phase === 'serve' && this.serveCtl.state === 'POSITIONING';
    f.frozen = frozen;
    if (pl.stun > 0) pl.stun -= dt;
    // (18-11-2026) aturdido: habilidades apagadas hasta que termine (solo al entrar / salir del aturdimiento: no pisa otros bloqueos)
    if (pl.stun > 0 !== this.stunLockOn) {
      this.stunLockOn = pl.stun > 0;
      this.syncAbilityLock();
    }
    this.liveAbilityTick();
    if (this.remateRecover > 0) this.remateRecover -= dt;
    const raw = this.inputVector();
    const v = frozen ? new Phaser.Math.Vector2() : positioning ? new Phaser.Math.Vector2(raw.x, 0) : raw;
    // la dirección para apuntar se lee aunque el jugador esté quieto cargando
    if (raw.lengthSq() > 0.09) {
      this.lastDir.copy(raw);
      this.lastDirAt = this.time.now;
    }
    // desde cuándo se mantiene el joystick arriba / abajo (para no confundir CORRER hacia la red con pedir un GLOBO).
    // Cargando, el joystick es solo para apuntar: cuenta como recién movido
    const vdir = raw.lengthSq() > 0.09 && Math.abs(raw.y) >= Math.abs(raw.x) ? Math.sign(raw.y) : 0;
    // venía CORRIENDO hacia la red (o atrás) con el joystick vertical mantenido y lo suelta: eso no es pedir un globo / cortita,
    // así que su última dirección no cuenta para el golpe (antes, soltar justo antes de pegar daba un semi globo)
    if (vdir !== this.vertDir && this.vertDir !== 0 && !this.charging && this.time.now - this.vertSince > SHOT_HOLD_MS) this.lastDirAt = -1e9;
    if (vdir !== this.vertDir || this.charging) {
      this.vertDir = vdir;
      this.vertSince = this.time.now;
    }
    this.updateCharge(dt);
    // velocidad en pantalla (px/s): con inercia ligera (src/logic/PlayerMotion.ts) o instantánea (la de siempre)
    // (cambio 985, usuario) recogiendo la raqueta: a media velocidad
    const maxSp = (pl.ch.pickingUp ? 0.5 : 1) * PLAYER_SPEED * (1 + this.passiveAgility) * (positioning ? SERVE.positionSpeed : 1) * (this.zone.active('player') ? ZONE.speedMult : 1) * this.evPlayerLava(dt); // (08-12-2026) EVENTOS: la lava frena
    const inertia = this.inertiaOn();
    let motionEvt: MotionEvent = null;
    const prevMotionVx = this.motion.vx;
    const prevMotionVy = this.motion.vy;
    if (!inertia || frozen) stopMotion(this.motion); // congelado (carga, DASH, saque…): se para en seco, como antes
    else motionEvt = stepMotion(this.motion, v.x * maxSp, v.y * maxSp, maxSp, dt);
    const mvx = inertia ? this.motion.vx : v.x * maxSp;
    const mvy = inertia ? this.motion.vy : v.y * maxSp;
    // desplazamiento del paso: con inercia, el exacto del modelo (igual a cualquier FPS); sin ella, v·dt de siempre
    const ddx = inertia ? this.motion.dx : mvx * dt;
    const ddy = inertia ? this.motion.dy : mvy * dt;
    // pantalla -> cancha: arriba = hacia la red (+x), derecha = +y. Contra un borde, esa velocidad se anula.
    if (positioning) {
      const ny = pl.y + ddx;
      pl.y = clamp(ny, this.serveZone[0], this.serveZone[1]);
      if (pl.y !== ny) this.motion.vx = 0;
    } else {
      const nx = pl.x - ddy;
      const ny = pl.y + ddx;
      pl.x = clamp(nx, P_X[0], P_X[1]);
      pl.y = clamp(ny, Y_MIN, Y_MAX);
      if (pl.x !== nx) this.motion.vy = 0;
      if (pl.y !== ny) this.motion.vx = 0;
    }
    if (this.entering) {
      // entrada al empezar el partido: la animación (caminar) la lleva entranceWalk
    } else if (inertia) {
      const k = Math.hypot(mvx, mvy) / PLAYER_SPEED;
      pl.ch.setMoving(k > MOTION.moveMin, mvx, k); // ritmo de carrera = velocidad real
      if (motionEvt === 'skid') pl.ch.skid();
      else if (motionEvt === 'turn') pl.ch.brakeTurn(Math.sign(v.x));
    } else pl.ch.setMoving(v.lengthSq() > 0.01, v.x); // v.x: lado al que corre en pantalla (voltea la carrera)
    this.updateFacing(pl);
    if (motionEvt) {
      const p = this.actorProjection(pl);
      skidMarksFx(this, p.sx, p.sy + 2 * p.s, p.s, prevMotionVx, prevMotionVy, p.sy + 0.15 + (pl.depthBoost ?? 0), motionEvt === 'turn' ? 1.1 : 1);
    }
    // guardia con la raqueta atrás cuando la pelota viene hacia el jugador y ya está cerca
    const sb = this.ball.s;
    // (02-12-2026, usuario) nivel 9, P2, antes de la ULTI (g9St 'serve' / 'feed'): al ir a la pelota y esperarla sigues en REPOSO (idle,
    // movimientos-1), sin la guardia; en USA LA ULTI se congela el cuadro de ese reposo en que quedaste (antes cambiaba a la guardia)
    const readyOff = this.tut.readyPoseOff();
    pl.ch.setReady(
      (!readyOff && this.phase === 'rally' && this.lastHitter !== 'player' && sb.x < NET_X && sb.vx < 0 && !pl.vanished && sb.z < HIT_MAX_Z * 1.6 && this.reachDist(pl, sb) < READY_DIST) ||
      this.tut.readyPoseHeld(), // (02-12-2026, usuario) nivel 9, P2: en las pausas del ESPECIAL y de la ULTI sigue preparado y congelado (sin pasar a idle: ese cambio dejaba sprites sueltos)
    );
  }

  /** etapa 'rival' — A.3 #12: rival (red / bot); ai.speed se cambia y se restaura aquí dentro */
  stageRival(f: Frame): 'stop' | void {
    const { dt } = f;
    // --- bot
    const bt = this.bot;
    f.bt = bt;
    // en red el rival es el otro jugador: se mueve con su estado (sin IA)
    if (this.net2) {
      this.net2Tick(dt); // el compañero (y, en el invitado, los 2 bots) llegan por red
      this.netPingTick();
      if (this.net2host) this.net2SendBots();
      this.diag2Tick(dt); // (19-11-2026) LOG del 2v2 online (LOG-PARTIDO en el servidor)
    }
    if (this.net && !this.net2) {
      this.netBotTick(dt);
      this.netSignalTick();
      this.netPingTick();
      this.diagTick(dt);
    }
    else if (this.net2 && !this.net2host) {
      // invitado del 2v2: los bots los simula el host
    }
    else if (this.netBotFly && (this.netBotFly.actor ?? bt) === bt && this.netBotFlyTick(dt)) {
      // SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE del BOT en curso (botFly): su recorrido manda sobre la posición
      this.rivalChargeT = 0;
      bt.ch.setCharging(false);
    }
    else {
      // movimiento del rival: lo decide el cerebro (src/ai/BotBrain.ts); aquí solo se aplica
      // ZONA del rival: más rápido mientras dure (se restaura tras el paso)
      const aiSpeed = this.ai.speed;
      if (this.zone.active('bot')) this.ai.speed = aiSpeed * ZONE.speedMult; // (09-12-2026) el atributo 'speed' es ahora DERRIBAR (empujón), no velocidad
    // (09-12-2026, usuario) tras su COMBO el rival vuelve a la T despacio: parte al 35 % de su velocidad y la recupera en BOT_COMBO_RECOVER_MS
    const comboSlow = this.botComboSlowUntil - this.time.now;
    if (comboSlow > 0) this.ai.speed *= 1 - 0.65 * Math.min(1, comboSlow / BOT_COMBO_RECOVER_MS);
      this.ai.speed *= this.evBotLava(); // (08-12-2026) EVENTOS: la lava frena también al bot (se restaura tras el paso)
      if (bt.remateLanding) this.ai.speed *= RIVAL_REMATE_AIR_SPEED;
      if (bt.ch.pickingUp) this.ai.speed *= 0.5; // (cambio 985, usuario) recogiendo la raqueta: a media velocidad
      // sin raqueta (ULTI recibida): pasado el aturdido corre a buscarla en vez de ir a por la pelota
      const botWaits = this.tut.botWaitsForPlayer();
      if (botWaits && bt.stun > 0) bt.stun = Math.max(0, bt.stun - dt);
      const duelFrozen = this.duelFrozen !== null;
      const fetch = !duelFrozen && this.phase !== 'over' && bt.racket && bt.stun <= 0 && !bt.vanished && !botWaits && !this.tut.racketFetchHeld() ? this.botFetchRacket(dt) : null;
      // REMATE del BOT: salta y se coloca bajo la pelota (sin el cerebro)
      const rem = !duelFrozen && this.botRemate ? { moving: false, dirX: 0, sprint: null, readyToToss: false } : null;
      // entrada al empezar el partido: el rival llega caminando (entranceWalk), sin el cerebro
      // REMATE planeado: va a pararse en el círculo del globo (botRemateSteer)
      const steer = !duelFrozen && !this.entering && !rem && !fetch ? this.botRemateSteer(dt) : null;
      const s = this.ball.s;
      const heldTarget = this.botDefHeld() ? { x: clamp(s.x + 12, B_X[0], this.rivalWallLimit()), y: clamp(s.y - (s.y >= bt.y ? 14 : -14), Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN) } : undefined;
      const chaseTarget = heldTarget ?? (this.phase === 'rally' && this.lastHitter === 'player' && !this.serving && this.rivalChasesOutside(s) ? {
        x: clamp(s.x + 15, B_X[0], this.rivalWallLimit()),
        y: clamp(s.y, Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN),
      } : undefined);
      // (18-11-2026) tras el punto ('pointover') el rival se queda quieto: su reacción (ganado / perdido) no se corta con la carrera
      // (paso 5 / B1) lo del tutorial: this.tut.botFrozen() (al final; todo es de solo lectura). g9cHold queda aquí: no lo limpia init y la
      // etapa corre en la presentación (antes del primer startPoint), así que fuera del tutorial puede traer un valor viejo
      const mv = duelFrozen || this.entering || (this.phase === 'over' && !!bt.racket) || (this.phase === 'pointover' && !fetch) || this.tut.botFrozen() ? { moving: false, dirX: 0, sprint: null, readyToToss: false } : rem ?? fetch ?? steer ?? this.brain.tick(bt, {
        dt,
        phase: this.phase,
        botServes: this.server === 'bot',
        servePositioning: this.serveCtl.state === 'POSITIONING',
        serveY: this.botServeY,
        ball: this.ball.s,
        noAbilities: this.serveLock || !!bt.racket || bt.ch.pickingUp || !!bt.remateLanding || !this.botAbilityUnlocked('defensive') || this.tut.botAbilitiesOff() || this.lessonPractice(),
        freezeCooldowns: this.serveCooldownFrozen,
        returnTarget: this.serveReceiver === bt ? this.serveReturnTarget(bt, this.ai.speed) ?? this.serveFormation.get(bt) : undefined,
        chaseTarget,
        // (09-12-2026, usuario) no gasta el DEFENSIVO si no llega; con la pausa del DEFENSIVO (la pelota se queda quieta en su mitad de cancha), si la pelota
        // llega a esa zona, llega siempre
        defensiveEta: (from, to) => (this.botHoldReachable() ? 0 : this.botDefensiveEta(from, to)),
        // (09-12-2026, usuario) contra el bot decide su DEFENSIVO recién con la pelota en la zona de la pausa (antes lo lanzaba al salir tu golpe, a un punto previsto errado)
        // (10-12-2026, usuario: "el rival tampoco debería responder tan pronto en la red") también en 2v2 (bots locales o del host) y para el DEFENSIVO
        // forzado contra tu ESPECIAL / SUPER SMASH: no antes de que la pelota pase la misma zona que el tuyo (DEF_HOLD_DEPTH). En 1v1 online el rival
        // es una persona: lo limita su propio teléfono (activateDash)
        defReady: this.net && !this.doubles ? undefined : this.ball.s.x >= this.botHoldZoneX(),
        keepDash: !!heldTarget,
      });
      this.ai.speed = aiSpeed;
      if (this.brain.lastDash) this.botDefLogDecision();
      this.botDefTraceTick();
      // DASH del rival: sprint hacia el punto previsto (la animación de siempre del sprint)
      // (Mai: DESTELLO = teletransporte al punto previsto, con la estela del destello del jugador)
      if (mv.sprint === 'start') {
        this.botDefTry = true; // (07-12-2026) si no llega a la pelota, avisa (pointTo)
        const dk = this.botKit.defensive;
        // (09-12-2026) con la pelota retenida, el DEFENSIVO va A LA PELOTA (no al punto previsto de su vuelo)
        const heldNow = this.botDefHeld() ? { x: clamp(s.x + 12, B_X[0], this.rivalWallLimit()), y: clamp(s.y - (s.y >= bt.y ? 14 : -14), Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN) } : null;
        const target = heldNow ?? chaseTarget ?? this.ai.target;
        this.botDefLog(`ARRANCA ${dk} hacia (${target.x.toFixed(0)}, ${target.y.toFixed(0)})${chaseTarget ? ' (pelota abierta)' : ''}`);
        if (dk === 'blink') this.botBlink(bt, target);
        // (16-11-2026) el bot también sabe los otros defensivos: el mismo recorrido que se ve del rival online (netBotFly)
        else if (dk === 'shadow' || dk === 'jump' || dk === 'skate') this.botFly(dk, bt, target);
        else {
          bt.ch.setSprint(true, target.y - bt.y);
          const h = this.headPos(bt);
          this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
          this.dustFx(bt.x, bt.y);
          // destello de arranque y sombras al correr: los mismos efectos que tu DASH
          const p = project(bt.x, bt.y);
          this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
          sfx(this, dashSfx(this.botKit.smash));
          this.botDashFx = { t: 0, ghosts: 0 };
          this.sendBotDefensive(bt, { dirX: Math.sign(this.ai.target.y - bt.y), element: this.botKit.smash }, 'sprint-start'); // 2v2 online: el invitado lo ve
        }
      } else if (mv.sprint === 'end' && this.botKit.defensive === 'dash') {
        // llegó al punto: frenada de la hoja, como tu DASH; cortado lejos del punto: sigue corriendo
        bt.ch.setSprint(false, mv.dirX, !!mv.landed);
        this.botDashFx = null;
        this.sendBotDefensive(bt, {}, 'sprint-end');
      }
      if (this.botDashFx) {
        const d = this.botDashFx;
        d.t += dt;
        if (d.ghosts < 3 && d.t >= 0.09 * (d.ghosts + 1)) {
          this.renderActorPose(bt);
          this.dashFx.ghost(bt.ch, d.ghosts, bt.ch.depth);
          d.ghosts++;
        }
        if (d.ghosts >= 3 || d.t > 1.4) this.botDashFx = null;
      }
      if (!this.entering && !this.botPoseLocked) bt.ch.setMoving(mv.moving && !bt.vanished && !bt.remateLanding, mv.dirX);
      this.botRun.on = false; // (lo vuelve a encender steerBotToBall mientras el guion lo lleve)
      if (this.lastHitter !== 'player') this.botRunTo = null; // ya golpeó (o no hay tu pelota en juego): el próximo cálculo es nuevo
      if (mv.readyToToss && !(this.guide === 'first' && this.score.played === 0)) this.beginToss(this.botPlan.kind);
      this.updateFacing(bt);
      this.botChargeTick(dt, mv.moving);
    }
  }

  /** etapa 'apoyo' — A.3 #13: duelo congelado, 2v2, recoger raqueta */
  stageSupport(f: Frame): 'stop' | void {
    const { dt } = f;
    this.keepDuelActorsFrozen();

    if (this.doubles && this.simBots) this.doublesTick(dt); // 2v2: aliado y rival que no recibe
    this.racketPickup();
  }

  /** etapa 'tutorial' — A.3 #14: guía del tutorial, reloj del saque, vigía de la pelota */
  stageTutorial(f: Frame): 'stop' | void {
    const { dt } = f;
    // --- tiempo para sacar (solo el jugador): si se agota, falta
    this.tut.tick();
    this.tickServeClock(dt);
    this.ballWatchdog(); // (02-12-2026) pelota perdida / punto que no termina
  }

  /** etapa 'pelota' — A.3 #15: pelota por fase; ⛔ si queda una cinemática bloqueando (cineLock) */
  stageBall(f: Frame): 'stop' | void {
    const { dt, remateAtFrameStart } = f;
    const pl = f.pl;
    const bt = f.bt;
    // --- pelota
    // sacador quieto antes de lanzar: bota la pelota (hojas nuevas de NXO); moviéndose no
    const srvA = this.srvActor();
    // al empezar el partido (presentación + entrada caminando) nadie tiene la pelota ni la bota: aparece al tener
    // el control del personaje
    const intro = this.phase === 'intro' || this.entering;
    // y antes de lanzar para sacar la pelota tampoco se dibuja (se veía flotando): aparece al presionar para lanzar (fase 'toss').
    // Vale para el usuario, el bot y el rival online (su 'toss' pasa por beginToss); si se atrapa o falla el lanzamiento, vuelve a ocultarse.
    const hideBall = intro || this.phase === 'serve' || this.skyBallHidden; // (¡A LAS ESTRELLAS!: la pelota se fue con él)
    if (hideBall !== this.ballHidden) {
      this.ballHidden = hideBall;
      this.ball.setVisible(!hideBall);
    }
    // en red nadie bota la pelota antes de sacar (pedido del usuario 13-11-2026): reposo normal con la pelota en la mano
    // (14-11-2026) nadie bota la pelota antes de sacar (ni contra el bot): reposo normal; caminar sigue igual
    const still = false;
    pl.ch.setServeIdle(srvA === pl && still);
    bt.ch.setServeIdle(srvA === bt && still);
    if (this.phase === 'serve' || this.phase === 'intro') {
      this.holdBall();
      const bz = this.phase === 'serve' ? srvA.ch.serveBounceBall() : null;
      // la pelota del juego rebota sincronizada con la mano del clip (en la mano izquierda, al otro lado de la raqueta)
      if (bz !== null) {
        // altura y lado de la mano del clip de bote (NxoActor.serveBounceBall)
        this.ball.s.z = bz.z;
        // dy ya viene con el signo de la pantalla (negativo = izquierda de la imagen), igual para el usuario y el rival
        this.ball.s.y = srvA.y + bz.dy;
      } else this.ball.s.z = 62 + Math.sin(this.time.now / 150) * 4;
    } else if (this.phase === 'toss') {
      const srv = this.srvActor();
      const s = this.ball.s;
      const ctl = this.serveCtl;
      s.x = srv.x + srv.dir * 10;
      // la pelota sube RECTA desde la mano (sin moverse de lado) y vuelve a bajar por el mismo sitio; el sacador se ajusta
      // un poco hacia ella al golpear (serveJump), no la pelota hacia la raqueta
      s.y = srv.y + this.tossFromDy;
      // (25-11-2026, usuario) nivel 2, P1: en lo más alto del saque, pausa (tú y la pelota) para leer que puedes apuntar a 6 zonas; luego sigue
      // (cambio 829, usuario) P2: la pausa llega mientras sube, ANTES del destello (la pelota no queda blanca). P3: ya con el destello, justo
      // antes de lo más alto (lo que tarda la raqueta): al golpear tras la pausa, el contacto cae en lo más alto = el saque más rápido
      const aimFrozen = this.tut.tossPaused(srv, s, ctl); // (paso 6, B1) pausas del lanzamiento del saque de los niveles 1 y 2
      const ev = aimFrozen ? null : stepBall(s, dt); // en la pausa: pelota (y tiempo del saque) quietos
      if (aimFrozen) { /* pausa del nivel 2 */ }
      else if (ev === 'bounce') this.tossFault(); // golpe en vacío: la pelota cayó al suelo
      else if (ctl.state === 'AIMING' && s.vz < 0 && s.z <= SERVE.catchZ) this.catchBall(); // no la golpeó: la atrapa y reintenta
      else {
        const tev = ctl.tick(dt);
        if (((this.simBots && this.server === 'bot') || this.allyServes) && ctl.state === 'AIMING' && ctl.t >= this.botPlan.pressAt && !this.tut.botServeHeld()) this.beginSwing(); // (cambio 827) nivel 1: golpea al terminar los pasos
        // el botón elegido se ilumina en azul neón mientras dura la ventana de saque perfecto
        if (this.meServes && ctl.kind) (ctl.kind === 'normal' ? this.serveNormalBtn : this.serveSpinBtn).setCue(ctl.windowOpen());
        // (09-12-2026, usuario) la pelota BLANCA 0,5 s en lo más alto (APEX_T ± SERVE_CUE_S / 2): golpear entonces = el saque más fuerte (normal, efecto o directo)
        this.ball.setServeCue(this.meServes && (ctl.state === 'TOSS' || ctl.state === 'AIMING') && Math.abs(ctl.t - APEX_T) <= SERVE_CUE_S / 2);
        if (tev === 'contact') this.executeServe();
      }
    } else if (this.phase === 'over' && this.finaleBall) {
      this.stepFinaleBall(dt);
    } else if (this.phase === 'over') {
      // (18-11-2026, usuario) fin del partido: la pelota sigue botando (y rebotando en la pared, sin puntuar) hasta pararse;
      // antes se congelaba donde estaba y a veces quedaba pegada a la pared. Los personajes siguen en su victoria / derrota
      for (let i = 0; i < 3; i++) {
        const px = this.ball.s.x;
        stepBall(this.ball.s, dt / 3);
        this.checkBackWall(px);
      }
    } else if ((this.phase === 'rally' || this.phase === 'pointover') && !this.guidedServeRestHeld && !this.tut.ballFrozen()) {
      const sub = 3;
      // (21-11-2026, log online) golpe del rival que llegó tarde: la pelota recupera el atraso que falta corriendo un poco más rápido unos
      // fotogramas (máx. +60 %), con la física normal (botes y red incluidos), en vez de saltar de golpe hasta 250 ms hacia adelante
      const remate = this.remateCine ?? this.botRemate;
      const holdAt = this.remateCine && this.tut.remateRingPause() ? G5_RING_FROM : REMATE.contactAt;
      let ballDt = remate ? Math.min(dt, Math.max(0, remate.T * holdAt - remate.t)) : dt;
      if (remate && remate !== remateAtFrameStart) ballDt = 0;
      // (09-12-2026, usuario) DEFENSIVO: la pelota queda quieta mientras dura su animación (la tuya, o la del rival en red por 'ball-hold')
      if (this.defHeld() || (!this.net2 && this.phase === 'rally' && performance.now() < this.netBallHoldUntil)) ballDt = 0;
    // (10-12-2026, usuario) ALAS DE FUEGO: la pelota quieta mientras te preparas para saltar
    if (this.phase === 'rally' && performance.now() < this.prepBallHoldUntil) ballDt = 0;
    if (this.pickupBallHold()) ballDt = 0; // (cambio 985) DEFENSIVO pedido mientras recoge la raqueta
      const botHeld = this.botDefHeld();
      if (botHeld) ballDt = 0;
      if (!remate && this.lastHitter === 'player' && (this.netRemateOn || performance.now() < this.netRemateHoldUntil)) ballDt = Math.min(ballDt, this.netRemateBallLeft()); // (06-12-2026) SUPER SMASH del rival en red
      if (!remate && this.netBallCatch > 0 && this.lastHitter === 'bot') {
        const extra = Math.min(this.netBallCatch, dt * 0.6);
        this.netBallCatch -= extra;
        ballDt += extra;
      } else this.netBallCatch = 0;
      this.capFlight();
      for (let i = 0; ballDt > 0 && i < sub; i++) {
        const px = this.ball.s.x;
        const pvx = this.ball.s.vx;
        const crossing = this.netCrossing;
        const ev = stepBall(this.ball.s, ballDt / sub, crossing);
        // red visual: pega en la malla (ondula + golpe sordo) o roza la cinta por encima (vibra + "tic")
        if (ev === 'net') this.netView.hit(this.ball.s.y, this.ball.s.z, pvx);
        else if (crossing.clearance !== undefined && crossing.clearance <= SERVE.letBand) {
          this.netView.brush(crossing.y, Math.hypot(this.ball.s.vx, this.ball.s.vy));
          if (this.serving && this.phase === 'rally' && !this.doingGuidePoint()) this.serveLet = true;
        }
        this.defEvoCtl.onSubstep(px, pvx); // (15-12-2026) la devolución evolucionada pega en la red
        this.contactClock = this.simClock + ((i + 1) * dt) / sub; // instante del contacto si golpea en este subpaso
        if (ev === 'bounce' && this.rallyOutMarkPending) {
          this.rallyOutMarkPending = false;
          // En online el punto oficial puede llegar antes que el bote local.
          if (this.phase === 'pointover') this.outMark(this.ball.s.x, this.ball.s.y);
        }
        if (this.phase !== 'rally') {
          // (02-12-2026, usuario) DROP SHOT 0 que ya dio el punto: en su siguiente bote la pelota queda sin efectos (antes seguía blanca, porque
          // con el punto terminado los botes no pasan por handleBounce)
          if (ev === 'bounce' && this.dropZeroCameBack) {
            this.dropZeroCameBack = false;
            this.ball.setMaxCharge(false);
            this.ball.clearTrail();
            this.ball.setKind('normal');
          }
          this.checkBackWall(px); // punto ya decidido: la pelota también rebota en la pared (sin puntuar)
          continue;
        }
        // (18-11-2026, usuario) saque golpeado bajo (va a la red): antes era PUNTO directo aunque fuera el 1.er servicio (parecía
        // doble falta al sacar apurado en los últimos segundos). Ahora es FALTA como cualquier saque a la red: queda el 2.º servicio
        if (ev === 'net' && this.serving) {
          if (this.serveNetLoss) this.serveNetLoss = false;
          this.serviceFault();
        }
        else if (ev === 'net' && this.dropZeroBack && this.lastHitter === this.dropZeroBack) {
          // el DROP SHOT 0 de vuelta pega en la red: igual es punto de quien lo tiró (el rival no la devolvió)
          const w = this.dropZeroBack;
          this.dropZeroBack = null;
          this.ball.setMaxCharge(false); // sin el brillo del máximo al ganar el punto
          this.pointTo(w, '¡DROP SHOT 0!', w === 'player' ? '#bfffe0' : '#ff9aa3');
        } else if (ev === 'net' && this.lastHitter) {
          const rec: Who = this.lastHitter === 'player' ? 'bot' : 'player';
          this.pointTo(rec, '¡RED!' /* (02-12-2026, usuario) sin 'TIEMPO ·' */, '#ff7a85');
        } else if (ev === 'bounce') this.handleBounce();
        if (this.phase === 'rally') this.checkHits();
        if (this.phase === 'rally') this.checkDropZeroBack();
        this.checkBackWall(px); // después de los golpes: si el rival llegaba, ya devolvió
        if ((!remate && (this.remateCine || this.botRemate)) || this.cineLock || this.guidedServeRestHeld || this.tut.ballPaused()) break;
      }
      // (09-12-2026) pelota retenida por el DEFENSIVO del bot: los golpes se miran igual (el bot golpea al llegar)
      if (botHeld && this.phase === 'rally') this.checkHits();
      this.updateDashHit(dt);
      if (this.cineLock) return 'stop';
    }
  }

  /** etapa 'dueloCheck' — A.3 #16: ⛔ si empezó el DUELO EN LA RED */
  stageDuelCheck(f: Frame): 'stop' | void {
    this.ai.homeX = this.doubles ? (this.bot.x < NET_X + 220 || (this.botNetPoint && !this.serveLock) ? NET_X + DOUBLES_NET_GAP : null) : (this.netTestOn || this.botNetPoint) && !this.serveLock ? NET_X + 70 : null; // (prueba) el bot sube a la red solo tras el saque y su resto
    if (!this.rallyForcedShot && !this.doingGuidePoint()) this.duelCheck(); // DUELO EN LA RED: los dos pegados a la red y la pelota a punto de llegar
    if (this.duel) { this.renderActors(); return 'stop'; }
  }

  /** etapa 'globo' — A.3 #17: globo y su círculo */
  stageLob(f: Frame): 'stop' | void {
    const { dt, realDt } = f;
    const pl = f.pl;
    // globo: caída prevista, círculo en el suelo y aviso del SMASH potenciado (solo presentación + reglas)
    // (26-11-2026, usuario) tus globos en el tutorial (antes de que el rival sepa rematar) no tienen CÍRCULO del smash ni el rival va a él
    const noCircle = (this.lastHitter === 'player' && this.tutorial && getPlayer().level < BOT_REMATE_LEVEL && !this.tut.botRemateLesson()) || (this.lastHitter === 'bot' && this.tutorial && getPlayer().level < PLAYER_REMATE_LEVEL); // (27-11-2026, usuario) tu SMASH del círculo se aprende en el nivel 5: antes, sin círculo // (26-11-2026) nivel 5, P4: sí (su SMASH)
    const lobHeld = this.tut.lobStunPause(); // (27-11-2026) nivel 6: también en la pausa del rival aturdido // (26-11-2026) globo en pausa: el círculo se queda
    const lob = lobHeld ? this.lob.state : this.lob.update(dt, this.ball.s, this.lastHitter, noCircle ? 'normal' : this.ball.shotKind, this.phase, this.bounces);
    if (!lob.active) this.remateWhiffed = false; // otro globo: el remate vuelve a estar disponible
    const botSpot = this.botRemate ? this.bot : this.botSuperSmashSpot(this.ball.s);
    this.lobOwnerTick(botSpot);
    const insideLob = lob.receiver === 'player' && this.lob.contains(pl.x, pl.y);
    f.lob = lob;
    f.insideLob = insideLob;
    const canSuper = this.lob.windowOpenFor('player', pl.x, pl.y);
    if (!lob.active) this.superArmed = false;
    // el botón SMASH brilla en dorado cuando pulsarlo AHORA daría un remate potenciado (o ya se armó así)
    this.smashBtn.setHint((canSuper && this.smashBtn.ready && !this.smashArmed) || (this.superArmed && canSuper));
    // en el REMATE (tuyo o del rival en red) ya se está en el aire: fuera el círculo del suelo
    // (21-11-2026, usuario) el círculo reacciona (giro + se agranda) cuando entra quien recibe: tú, el rival bot o el rival online (su posición real / interpolada)
    // El círculo es el punto original de caída del globo; botSpot es solo el
    // objetivo de movimiento del rival y nunca debe mover el indicador.
    const marker = lob;
    const insideRival = lob.receiver === 'bot' && (botSpot
      ? Math.hypot(this.bot.x - botSpot.x, (this.bot.y - botSpot.y) * 1.25) <= LOB_SMASH.radius
      : this.lob.contains(this.bot.x, this.bot.y));
    this.lobMarker.render(realDt, this.remateCine || this.netRemateOn || this.botRemate ? { ...marker, active: false } : marker, insideLob || insideRival, canSuper || !!botSpot, lob.receiver === 'player');
  }

  /** etapa 'dibujo' — A.3 #18: remates, pelota, humo, fuego, actores, brillos, aviso del saque */
  stageRender(f: Frame): 'stop' | void {
    const { dt, realDt, remateAtFrameStart } = f;
    if (this.remateCine) this.tickRemate(this.remateCine === remateAtFrameStart ? dt : 0);
    if (this.botRemate) this.tickBotRemate(this.botRemate === remateAtFrameStart ? dt : 0);
    this.ball.render(dt);
    // humo del SMASH en vuelo (fuerte si es el potenciado)
    if (!this.ball.power) this.shot.superFlight = false;
    // (el INFERNO DRIVE no echa humo: su rastro es de fuego)
    this.smoke.update(dt, this.ball.s, this.ball.power && !this.shot.infernoFlight, this.shot.superFlight, this.ball.sprite.visible);
    this.elementFx.update(dt, this.ball.s, this.ball.power && !this.shot.infernoFlight, this.shot.superFlight, this.ball.sprite.visible);
    this.dropZeroFx.update(dt, this.ball.s, !!this.ball.s.back, this.ball.sprite.visible);
    this.defEvoCtl.tick(dt); // (14-12-2026) giro de la cortita del DEFENSIVO evolucionado
    // INFERNO DRIVE: pelota envuelta en llamas mientras dure su trayectoria
    if (!this.ball.power) this.shot.infernoFlight = false;
    this.ball.quietFx = this.shot.infernoFlight;
    // (cambio 985, usuario: "tras el golpe final del APOCALIPSIS la pelota desaparece") red de seguridad: al terminar el vuelo de su golpe final
    // (pared o jugador) la pelota real queda a la vista, entera (sprite, sombra y estela)
    if (this.shot.infernoFlight && this.shot.infernoEl === 'apocalipsis') this.apocBallWatch = true;
    else if (this.apocBallWatch && !this.shot.infernoFlight) {
      this.apocBallWatch = false;
      if (!this.ballHidden) {
        this.ball.setVisible(true);
        this.ball.sprite.setAlpha(1);
        this.ball.shadow.setAlpha(1);
      }
    }
    this.fire.update(this.ball.s, this.shot.infernoFlight, this.ball.sprite.visible);
    this.tickRemateFall(dt); // (04-12-2026) SUPER SMASH: caída tras el golpe
    this.autoTick(dt); // AUTO: saque y habilidades del piloto automático
    this.tickServeJump(dt); // salto del saque (visual)
    this.renderActors();
    this.evFrame(realDt);
    this.updateSmashGlow();
    this.updateTimingRing();
    this.renderServeAim();
    this.zoneRender(dt);
    // turno de saque: aparece al terminar la presentación (INICIO) y se oculta al lanzar la pelota
    const waitingServe = this.phase === 'serve' && !this.serving;
    const showServeTag = waitingServe && !this.tut.serveTagHidden(); // (02-12-2026, usuario) nivel 9, P1: sin el aviso del saque
    const srvHead = this.headPos(this.srvActor());
    this.serveTag.update(dt, showServeTag ? this.server : null, srvHead.x, srvHead.y);
    // 2v2 contra bots: el aliado lanza su saque cuando termina su espera (allyServes)
    if (waitingServe && this.allyServes && !this.paused && !this.entering && this.serveCtl.state === 'POSITIONING' && this.time.now >= this.allyTossAt) this.beginToss(this.botPlan.kind);
  }

  /** etapa 'camara' — A.3 #19: cámara */
  stageCamera(f: Frame): 'stop' | void {
    const { dt, insideLob } = f;
    const lob = f.lob!; // la pone 'globo', que corre antes en el mismo cuadro
    const pl = f.pl;
    // cámara: sigue un poco al jugador en lateral (tipo Mario Tennis)
    const cam = this.cameras.main;
    const pp = project(pl.x, pl.y);
    f.pp = pp;
    const target = this.baseScrollX + (pp.sx - VIEW.W / 2) * VIEW.FOLLOW;
    // Durante la intro mantener la cámara centrada: al seguir lateralmente al jugador se descubre el relleno oscuro del costado,
    // especialmente en 2v2. El seguimiento empieza al terminar el acercamiento y comenzar el punto.
    if (this.phase !== 'over' && this.phase !== 'intro') cam.scrollX += (target - cam.scrollX) * Math.min(1, dt * 5); // terminado el partido la cámara queda al centro (finale)

    // globo hacia el jugador y él dentro del círculo: zoom suave hacia él (el HUD va en otra cámara y no se mueve).
    // Al golpear (el globo deja de estar activo) o al salir del círculo, vuelve al encuadre normal.
    // Solo cuando recibe el JUGADOR: si el globo es para el rival no hay zoom.
    if (this.phase !== 'intro' && this.phase !== 'over') {
      const want = lob.active && lob.receiver === 'player' && insideLob ? 1 : 0;
      const rate = want > this.lobZoomK ? LOB_SMASH.zoomIn : LOB_SMASH.zoomOut;
      this.lobZoomK += (want - this.lobZoomK) * Math.min(1, dt * rate);
      if (this.lobZoomK < 0.002) this.lobZoomK = 0;
      const k = this.lobZoomK;
      // toma especial: más cerca, encuadre bajo (los pies al centro: red y rival "por encima") y viñeta, sin girar la
      // cámara (12-11-2026). Todo escala con k y vuelve a cero al golpear / salir.
      const ease = k * k * (3 - 2 * k);
      // GLOBO DISPARADO en vuelo: la cámara se aleja un poco para ver la trayectoria (vuelve al botar / devolverse)
      const ml = this.maxLob;
      if (ml && (this.lastHitter !== ml.hitter || this.bounces > 0 || this.phase !== 'rally')) this.maxLob = null;
      // (02-12-2026, usuario) COMBO de EFECTO: la cámara se aleja como en el GLOBO DISPARADO mientras vuela (hasta que bota o la devuelven)
      if (this.spinCamOut && (this.lastHitter !== 'player' || this.bounces > 0 || this.phase !== 'rally')) this.spinCamOut = false;
      // (usuario) COMBO de EFECTO del RIVAL: igual, hasta que bota o la devuelves
      if (this.rivalSpinCamOut && (this.lastHitter !== 'bot' || this.bounces > 0 || this.phase !== 'rally')) this.rivalSpinCamOut = false;
      const wantOut = this.maxLob || this.spinCamOut || this.rivalSpinCamOut ? 1 : 0;
      this.maxLobK += (wantOut - this.maxLobK) * Math.min(1, dt * (wantOut ? 3.5 : 2.5));
      if (this.maxLobK < 0.002) {
        this.maxLobK = 0;
        this.maxLobWide = false;
      }
      const out = this.maxLobK * this.maxLobK * (3 - 2 * this.maxLobK);
      // DUELO RED: la cámara que se acercó a la red se suelta sola (y se funde con el alejamiento del GLOBO DISPARADO)
      this.duelHudSync(dt);
      if (!this.duel) {
        this.duelCamK += (0 - this.duelCamK) * Math.min(1, dt * NET_DUEL.camRelease);
        if (this.duelCamK < 0.002) this.duelCamK = 0;
      }
      const dk = this.duelCamK;
      const de = dk * dk * (3 - 2 * dk);
      // TIEMPO LENTO: la cámara cercana se suelta sola (medio segundo) al terminar la cinemática
      if (!this.slowCamHold && this.slowCam > 0) this.slowCam = Math.max(0, this.slowCam - dt * 2.2);
      const se = this.slowCam * this.slowCam * (3 - 2 * this.slowCam);
      cam.setZoom(VIEW.CAM_ZOOM * (1 + (LOB_SMASH.zoom - 1) * ease) * (1 - (this.maxLobWide ? NET_DUEL.lobZoomOut : MAX_LOB.zoomOut) * out) * (1 + this.duelZoomAmt * de) * (1 + (SLOWMO.zoom - 1) * se + (SLOWMO.zoomEnd - SLOWMO.zoom) * this.slowCamX * se));
      cam.scrollY = (pp.sy - LOB_SMASH.focusLift - this.scale.height / 2) * ease + (this.duelCamMid.sy - NET_DUEL.camLift - this.scale.height / 2) * de + (pp.sy - SLOWMO.focusLift - this.scale.height / 2) * se;
      cam.scrollX += (pp.sx - VIEW.W / 2) * (1 - VIEW.FOLLOW) * 0.5 * (ease + se) * Math.min(1, dt * 5);
      this.lobVignette.setAlpha(LOB_SMASH.vignette * Math.max(ease, se)).setVisible(Math.max(ease, se) > 0.01);
      // (27-11-2026, usuario) nivel 6, P2: la cámara se acerca al rival aturdido con la raqueta en el suelo (pausa de 3 s)
      this.tut.cameraFocus(cam, dt); // (cambio 976) nivel 6, P2: la cámara se acerca al rival aturdido con la raqueta en el suelo
    }
  }

  /** etapa 'enviar' — A.3 #20: reloj de simulación y envío del estado */
  stageSend(f: Frame): 'stop' | void {
    const { dt } = f;
    // reloj de simulación de Perfect Timing (mismo dt que la física)
    this.simClock += dt;
    this.simRealAt = performance.now();
    this.netFlushHit();
    this.netSendState();
  }
  canStartRemate(...a: Parameters<RemateCtl['canStartRemate']>): ReturnType<RemateCtl['canStartRemate']> {
    return this.remateCtl.canStartRemate(...a);
  }
  startRemate(...a: Parameters<RemateCtl['startRemate']>): ReturnType<RemateCtl['startRemate']> {
    return this.remateCtl.startRemate(...a);
  }
  stunRescueStart(...a: Parameters<RemateCtl['stunRescueStart']>): ReturnType<RemateCtl['stunRescueStart']> {
    return this.remateCtl.stunRescueStart(...a);
  }
  private cancelRemateForSmash(...a: Parameters<RemateCtl['cancelRemateForSmash']>): ReturnType<RemateCtl['cancelRemateForSmash']> {
    return this.remateCtl.cancelRemateForSmash(...a);
  }

  /** Cámara lenta del partido (física, animaciones, tweens y temporizadores). 1 = normal. */
  setSlowMo(k: number) {
    this.slowMo = k;
    this.tweens.timeScale = k;
    this.anims.globalTimeScale = k;
    this.time.timeScale = k;
  }
  remateRise(...a: Parameters<RemateCtl['remateRise']>): ReturnType<RemateCtl['remateRise']> {
    return this.remateCtl.remateRise(...a);
  }
  private tickRemate(...a: Parameters<RemateCtl['tickRemate']>): ReturnType<RemateCtl['tickRemate']> {
    return this.remateCtl.tickRemate(...a);
  }
  remateTarget(...a: Parameters<RemateCtl['remateTarget']>): ReturnType<RemateCtl['remateTarget']> {
    return this.remateCtl.remateTarget(...a);
  }
  drawRemateAim(...a: Parameters<RemateCtl['drawRemateAim']>): ReturnType<RemateCtl['drawRemateAim']> {
    return this.remateCtl.drawRemateAim(...a);
  }
  drawRemateRing(...a: Parameters<RemateCtl['drawRemateRing']>): ReturnType<RemateCtl['drawRemateRing']> {
    return this.remateCtl.drawRemateRing(...a);
  }
  remateHit(...a: Parameters<RemateCtl['remateHit']>): ReturnType<RemateCtl['remateHit']> {
    return this.remateCtl.remateHit(...a);
  }
  endRemate(...a: Parameters<RemateCtl['endRemate']>): ReturnType<RemateCtl['endRemate']> {
    return this.remateCtl.endRemate(...a);
  }
  private tickRemateFall(...a: Parameters<RemateCtl['tickRemateFall']>): ReturnType<RemateCtl['tickRemateFall']> {
    return this.remateCtl.tickRemateFall(...a);
  }
  aerialDefensiveSwing(...a: Parameters<RemateCtl['aerialDefensiveSwing']>): ReturnType<RemateCtl['aerialDefensiveSwing']> {
    return this.remateCtl.aerialDefensiveSwing(...a);
  }

  isRemoteAerialDefensive(h: HitMsg) {
    return h.defensive && h.overhead && h.charged && !h.special && !h.power && !h.inferno;
  }
  /** (26-11-2026, usuario) tutorial: el rival no hace el REMATE con salto (el del círculo) hasta después de enseñarlo (nivel 7). (paso 6, B2)
   * de vuelta del director; el nivel 5, P4 y el nivel 7, P1 (el rival muestra su SMASH) van por this.tut.botRemateLesson() */
  tutLowLevel() {
    return this.tutorial && getPlayer().level < BOT_REMATE_LEVEL && !this.tut.botRemateLesson();
  }
  canBotStartRemate(...a: Parameters<BotRemateCtl['canBotStartRemate']>): ReturnType<BotRemateCtl['canBotStartRemate']> {
    return this.botRemateCtl.canBotStartRemate(...a);
  }
  canBotUseNormalSmash(...a: Parameters<BotRemateCtl['canBotUseNormalSmash']>): ReturnType<BotRemateCtl['canBotUseNormalSmash']> {
    return this.botRemateCtl.canBotUseNormalSmash(...a);
  }
  botNormalSmash(...a: Parameters<BotRemateCtl['botNormalSmash']>): ReturnType<BotRemateCtl['botNormalSmash']> {
    return this.botRemateCtl.botNormalSmash(...a);
  }
  private botRemateSteer(...a: Parameters<BotRemateCtl['botRemateSteer']>): ReturnType<BotRemateCtl['botRemateSteer']> {
    return this.botRemateCtl.botRemateSteer(...a);
  }
  private botSuperSmashSpot(...a: Parameters<BotRemateCtl['botSuperSmashSpot']>): ReturnType<BotRemateCtl['botSuperSmashSpot']> {
    return this.botRemateCtl.botSuperSmashSpot(...a);
  }
  startBotRemate(...a: Parameters<BotRemateCtl['startBotRemate']>): ReturnType<BotRemateCtl['startBotRemate']> {
    return this.botRemateCtl.startBotRemate(...a);
  }
  rivalSmashDim(...a: Parameters<BotRemateCtl['rivalSmashDim']>): ReturnType<BotRemateCtl['rivalSmashDim']> {
    return this.botRemateCtl.rivalSmashDim(...a);
  }
  private tickBotRemate(...a: Parameters<BotRemateCtl['tickBotRemate']>): ReturnType<BotRemateCtl['tickBotRemate']> {
    return this.botRemateCtl.tickBotRemate(...a);
  }
  strikeRivalRemate(...a: Parameters<BotRemateCtl['strikeRivalRemate']>): ReturnType<BotRemateCtl['strikeRivalRemate']> {
    return this.botRemateCtl.strikeRivalRemate(...a);
  }

  afterRemateLanding(a: Actor, react: () => void) {
    if (a === this.player && this.remateFall) this.remateFall.onLanded = react;
    else if (a.remateLanding) a.remateLanding.onLanded = react;
    else react();
  }
  endBotRemate(...a: Parameters<BotRemateCtl['endBotRemate']>): ReturnType<BotRemateCtl['endBotRemate']> {
    return this.botRemateCtl.endBotRemate(...a);
  }
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private apocVictimTick() {
    return this.apocCtl.apocVictimTick();
  }
  loseRacket(a: Actor, at?: { x: number; y: number }) {
    return this.racketCtl.loseRacket(a, at);
  }

  /** Quita la raqueta del suelo (sin aviso). */
  /** estilo de color de cada lado (para la raqueta que sale volando) */
  colorStyle: Record<'player' | 'bot', { id: string; skin: string }> = { player: { id: 'classic', skin: 'nxo' }, bot: { id: 'classic', skin: 'nxo' } };
  clearRacket(a: Actor) {
    return this.racketCtl.clearRacket(a);
  }
  get racketArrow() {
    return this.racketCtl.racketArrow;
  }
  set racketArrow(v: RacketLostCtl['racketArrow']) {
    this.racketCtl.racketArrow = v;
  }
  private skipPickup(a: Actor): boolean {
    return this.racketCtl.skipPickup(a);
  }
  private racketPickup() {
    return this.racketCtl.racketPickup();
  }
  private botFetchRacket(dt: number): ReturnType<BotBrain['tick']> {
    return this.racketCtl.botFetchRacket(dt);
  }
  showZoneEntrance(side: ZoneSide, color?: string) {
    return this.zoneCtl.showZoneEntrance(side, color);
  }
  zoneStart(side: ZoneSide, tutorialEntrance = false) {
    return this.zoneCtl.zoneStart(side, tutorialEntrance);
  }
  private zoneRender(dt: number) {
    return this.zoneCtl.zoneRender(dt);
  }
  renderZoneFx(dt: number, a: Actor, fx: ZoneFx, back: boolean) {
    return this.zoneCtl.renderZoneFx(dt, a, fx, back);
  }

  // ================================================================ partido en red (multijugador 1v1)
  // Autoridad por posesión (docs/MULTIJUGADOR.md): cada teléfono ejecuta este mismo motor con su jugador
  // abajo; el rival es el "bot" sin IA. Los golpes propios se envían (la pelota resultante) y los del rival
  // se aplican como un golpe del bot. La pelota tiene UN juez: quien la recibe decide punto / falta / let.

  /**
   * (19-11-2026, usuario) Escena que TAPA el partido mientras se espera la salida del servidor (la pantalla VS de LanSearchScene, abierta
   * encima): se quita con un fundido al empezar la presentación, o si el partido no llega a empezar. null = nada que quitar.
   */
  private coverKey: string | null = null;
  releaseCover(fadeMs = 280) {
    const key = this.coverKey;
    if (!key) return;
    this.coverKey = null;
    const sc = this.scene.get(key);
    if (!sc || !sc.sys.isActive()) return;
    if (fadeMs <= 0) return void this.scene.stop(key);
    sc.tweens.add({
      targets: sc.cameras.main,
      alpha: 0,
      duration: fadeMs,
      onComplete: () => this.scene.stop(key),
    });
  }

  /**
   * (09-12-2026, memoria) Los retratos de los 9 personajes (~6 MB de memoria gráfica cada uno) y el fondo del menú los carga BootScene y no se usan en el partido:
   * cuando la pantalla VS (la `cover`) ya se quitó, se liberan los que no juegan (los de `everyone()` se quedan: los dibuja el resultado). Menu, Matchmaking,
   * LanSearch y Eventos los vuelven a pedir en su preload (queuePortraitLoads; el fondo, cada pantalla que lo usa).
   */
  private scheduleMenuArtFree() {
    const cover = this.coverKey;
    const ev: Phaser.Time.TimerEvent = this.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => {
        if (this.coverKey || (cover && this.scene.isActive(cover))) return;
        ev.remove(false);
        const keep = [getProfile().skin, ...this.everyone().map((a) => this.skinOf(a))];
        releasePortraits(this, keep);
        if (this.textures.exists('menu-bg')) this.textures.remove('menu-bg');
      },
    });
  }
  private netSetup(...a: Parameters<NetLinkCtl['netSetup']>): ReturnType<NetLinkCtl['netSetup']> {
    return this.netLink.netSetup(...a);
  }

  /**
   * ¿Este teléfono NO decide este resultado? (lo decide el juez y llegará por red). Si lo decide, lo envía.
   * Juez: de la pelota del rival, este teléfono; de la propia, el rival. Faltas de lanzamiento: quien saca.
   */
  /** (02-12-2026) VIGILANTE: clave del estado del punto (quién golpeó, botes, puntos jugados) y desde cuándo no cambia */
  /** (02-12-2026) LOG: la llegada a 0 de la cuenta del peloteo se registra una vez por punto */
  private rallyZeroLogged = false;
  /** (02-12-2026) instante (performance.now) en que la cuenta del peloteo llegó a 0 */
  rallyZeroAt = 0;
  private wdKey = '';
  private wdAt = 0;
  /**
   * (02-12-2026, usuario) PELOTA PERDIDA: en un partido online la pelota no apareció tras un SUPER SMASH y el punto no terminó nunca (el
   * partido quedó trabado). Si en pleno peloteo no hay golpe ni bote en 10 s (4 s si alguien salió volando ¡A LAS ESTRELLAS!), el punto se
   * cierra: es del que golpeó último (la pelota no volvió), o del equipo contrario al que salió volando. Fuera de cinemáticas, duelos, pausas y
   * de los partidos guiados (ahí hay pausas largas a propósito). En red lo decide el teléfono que manda en ese punto (el que recibe; en el 2v2
   * el host); el otro, si sigue trabado 5 s más, lo fuerza. Queda en el log del partido ('ball-lost') con el estado de la pelota.
   */
  private ballWatchdog() {
    const now = this.time.now;
    // (02-12-2026, log del usuario) NO cuenta mientras pasa algo a propósito: cinemáticas propias o del rival (ULTI: ~12 s en el otro teléfono),
    // la bola de la ULTI en vuelo, remates, aturdidos, combos y defensivos. Antes contaba durante la ULTI del rival + su aturdido y cerró un punto
    // que seguía en juego (el rival iba a mandarlo ¡A LAS ESTRELLAS!).
    const busy = this.cine.busy || this.cineLock || this.netRemoteCine || this.shot.infernoFlight || this.inferno.executing || !!this.remateCine || !!this.botRemate ||
      this.player.stun > 0 || this.bot.stun > 0 || this.player.launched || this.bot.launched || !!this.dashRun || !!this.shot.dashHit;
    if (this.phase !== 'rally' || this.guide || this.tut.scriptedPoint() || this.paused || this.duel || this.legend || busy) {
      this.wdKey = '';
      this.wdAt = now;
      return;
    }
    const key = `${this.lastHitter}|${this.bounces}|${this.score.played}|${this.serving}`;
    if (key !== this.wdKey) {
      this.wdKey = key;
      this.wdAt = now;
      return;
    }
    const idle = now - this.wdAt;
    const sky = false;
    const limit = 10000;
    if (idle < limit) return;
    const forced = idle >= limit + 5000;
    if (this.net2 && !this.net2host) return; // 2v2 online: el host es el juez
    if (this.net && !this.net2 && this.lastHitter !== 'bot' && !forced) return; // manda el que recibe; el otro espera un poco más
    this.wdAt = now; // no se repite enseguida
    const b = this.ball.s;
    this.diag?.log('ball-lost', { idle: Math.round(idle), sky, lastHitter: this.lastHitter ?? '-', bounces: this.bounces, hidden: this.ballHidden, power: this.ball.power, forced, ball: `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.z)} v ${Math.round(b.vx)},${Math.round(b.vy)},${Math.round(b.vz)}` });
    const w: Who = sky ? (this.player.launched ? 'bot' : 'player') : this.lastHitter === 'bot' ? 'bot' : 'player';
    this.netForceAuthority = true;
    this.pointTo(w, '¡PUNTO!', '#ffd23f');
    this.netForceAuthority = false;
  }

  /** (02-12-2026) hubo actividad de red en el punto (golpe o aviso enviado / recibido): el vigilante vuelve a contar desde cero */
  wdTouch() {
    this.wdAt = this.time.now;
  }
  netGate(...a: Parameters<NetLinkCtl['netGate']>): ReturnType<NetLinkCtl['netGate']> {
    return this.netLink.netGate(...a);
  }
  netFlushHit(...a: Parameters<NetLinkCtl['netFlushHit']>): ReturnType<NetLinkCtl['netFlushHit']> {
    return this.netLink.netFlushHit(...a);
  }
  private netSendState(...a: Parameters<NetLinkCtl['netSendState']>): ReturnType<NetLinkCtl['netSendState']> {
    return this.netLink.netSendState(...a);
  }
  private netBotTick(...a: Parameters<NetRivalCtl['netBotTick']>): ReturnType<NetRivalCtl['netBotTick']> {
    return this.netRival.netBotTick(...a);
  }

  /** último mensaje del rival (performance.now): sin mensajes > NET_WEAK_MS = señal débil */
  netLastMsgAt = 0;
  /** icono de señal débil sobre el rival (null = no se muestra) */
  netWeak: Phaser.GameObjects.Container | null = null;
  private netSignalTick(...a: Parameters<NetLinkCtl['netSignalTick']>): ReturnType<NetLinkCtl['netSignalTick']> {
    return this.netLink.netSignalTick(...a);
  }

  /** instante (performance.now) de la última estirada del rival que llegó con su aviso: su golpe no la repite */
  netLungeAt = -1e9;

  /** ida y vuelta medida con 'ping' / 'pong' (ms, suavizado; 0 = aún sin medir) */
  netRtt = 0;
  netPingAt = 0;
  private netPingTick(...a: Parameters<NetLinkCtl['netPingTick']>): ReturnType<NetLinkCtl['netPingTick']> {
    return this.netLink.netPingTick(...a);
  }

  // ---------------------------------------------------------------- LOG de diagnóstico (red)
  diag: MatchDiag | null = null;
  /** acumulados del segundo en curso para el resumen de FLUIDEZ ('flu') */
  flu = { at: 0, frames: 0, maxF: 0, jank: 0, lastFrame: 0, inN: 0, gapMax: 0, lastIn: 0, outN: 0, starve: 0, lagSum: 0, lagMax: 0, bufSum: 0 };
  /** el suavizado se quedó sin estado nuevo en este fotograma (lo marca netBotTick) */
  fluStarved = false;
  diagStateAt = 0;
  /** por qué se movió el rival de golpe en este fotograma (anchor, hit, warp…) */
  diagCause = '';
  /** (03-12-2026) último DEFENSIVO del rival (FLASH, RAYO, SOMBRA…): sus saltos a propósito no se confunden en el log con un salto de red */
  diagDef: { kind: string; at: number } | null = null;
  /** (02-12-2026) la pausa del juego ya quedó en el log */
  private diagPausedLogged = false;

  // ---------------------------------------------------------------- LOG 2v2 ONLINE (19-11-2026, diagnóstico en el servidor)
  /*
   * Mismo canal que el log del 1v1 (game:log → backend/logs/matches y LOG-PARTIDO.txt), con eventos propios del 2v2:
   *  - flu2       cada 1 s en juego: fps, cuadro más largo, tirones; estados recibidos por actor (in = compañero/bot1/bot2),
   *               mayor hueco entre llegadas (gap) y distancia media / máxima entre lo dibujado y el último estado (lag / lagMax)
   *  - mv2        cada 200 ms en juego: posición y animación de los 4 (me, mate, r1, r2) y la pelota
   *  - snap2      cada 1 s: fase, quién saca, receptor, marcador, cinemática, pelota con velocidad, compañero remoto o bot
   *  - serve2     al colocar cada saque: quién saca y quién recibe (los dos teléfonos deben coincidir)
   *  - tp2        un actor salta > 60 en un fotograma · no-state2: > 800 ms sin estados de un actor remoto
   *  - stuck2     un actor > 3 s en un estado ocupado
   *  - hit2-drop  el host descartó un golpe del invitado (golpes casi a la vez) · cine-yield: el invitado cedió su cinemática
   *  - mate-away / mate-back / promoted: el compañero se fue / volvió / este teléfono pasó a anfitrión
   * Los golpes y avisos enviados y recibidos (send / recv) llevan `a` (0 = compañero, 1 y 2 = bots del host).
   */
  diag2 = {
    frameContext: '',
    resumeUntil: 0,
    mvAt: 0,
    snapAt: 0,
    fluAt: 0,
    frames: 0,
    maxF: 0,
    jank: 0,
    lastFrame: 0,
    inN: [0, 0, 0],
    lastIn: [0, 0, 0],
    gapMax: [0, 0, 0],
    lagSum: [0, 0, 0],
    lagMax: [0, 0, 0],
    noState: [false, false, false],
    prev: new Map<Actor, { x: number; y: number }>(),
    stuck: new Map<Actor, { state: string; t: number; logged: boolean }>(),
  };

  /** (paso 2) el LOG de diagnóstico de red (1v1 y 2v2) vive en match/net/NetDiag.ts; aquí quedan reenvíos con el mismo nombre */
  private readonly netDiag = new NetDiag(this);
  diagReset() {
    return this.netDiag.diagReset();
  }
  diagBotPos() {
    return this.netDiag.diagBotPos();
  }
  diagActor(a: Actor) {
    return this.netDiag.diagActor(a);
  }
  private diagTick(dt: number) {
    return this.netDiag.diagTick(dt);
  }
  diag2Who(a: Actor | null | undefined): string {
    return this.netDiag.diag2Who(a);
  }
  diag2Score() {
    return this.netDiag.diag2Score();
  }
  diag2In(k: number) {
    return this.netDiag.diag2In(k);
  }
  private diag2Frame() {
    return this.netDiag.diag2Frame();
  }
  private diag2Tick(dt: number) {
    return this.netDiag.diag2Tick(dt);
  }
  net2Actor(...a: Parameters<Net2Ctl['net2Actor']>): ReturnType<Net2Ctl['net2Actor']> {
    return this.net2Ctl.net2Actor(...a);
  }
  net2Tag(...a: Parameters<Net2Ctl['net2Tag']>): ReturnType<Net2Ctl['net2Tag']> {
    return this.net2Ctl.net2Tag(...a);
  }

  /** ejecuta `fn` con `a` como el rival activo (las funciones remotas del 1v1 trabajan sobre `this.bot`) */
  asBot<T>(a: Actor, fn: () => T): T {
    const prev = this.bot;
    this.bot = a;
    try {
      return fn();
    } finally {
      this.bot = prev;
    }
  }

  /** sprites de todos los personajes en cancha (los que se congelan en una cinemática) */
  freezeSprites() {
    return this.everyone().flatMap((a) => spritesIn(a.ch));
  }
  net2Anchor(...a: Parameters<Net2Ctl['net2Anchor']>): ReturnType<Net2Ctl['net2Anchor']> {
    return this.net2Ctl.net2Anchor(...a);
  }
  private net2Tick(...a: Parameters<Net2Ctl['net2Tick']>): ReturnType<Net2Ctl['net2Tick']> {
    return this.net2Ctl.net2Tick(...a);
  }
  private net2SendBots(...a: Parameters<Net2Ctl['net2SendBots']>): ReturnType<Net2Ctl['net2SendBots']> {
    return this.net2Ctl.net2SendBots(...a);
  }
  netRemoteServes(...a: Parameters<NetRivalCtl['netRemoteServes']>): ReturnType<NetRivalCtl['netRemoteServes']> {
    return this.netRival.netRemoteServes(...a);
  }
  netAnchor(...a: Parameters<NetRivalCtl['netAnchor']>): ReturnType<NetRivalCtl['netAnchor']> {
    return this.netRival.netAnchor(...a);
  }

  /** Carga del rival vista desde aquí: aro en el suelo, brillo del cuerpo y la raqueta y, al máximo, chispas (como las suyas). */
  rivalChargeFx(dt: number) {
    // sonido de "cargando" del rival (bot y online): el mismo del tuyo pero más bajo, como si sonara más lejos
    if (this.rivalChargeT > 0 && !this.rivalChargeSnd && this.cache.audio.exists('cargando')) {
      this.rivalChargeSnd = this.sound.add('cargando', { volume: RIVAL_CHARGE_VOL });
      this.rivalChargeSnd.play();
    } else if (this.rivalChargeT <= 0 && this.rivalChargeSnd) {
      this.fadeOutSnd(this.rivalChargeSnd);
      this.rivalChargeSnd = null;
    }
    const bt = this.bot;
    // efecto con sprites (su carga elegida o la de su personaje): como el tuyo, ~1 s de carga CLÁSICA y luego la elegida;
    // al soltar, la elegida se disipa (si llegó a verse)
    if (isSpriteCharge(this.rivalChargeKind)) {
      if (this.rivalChargeT >= 1) this.rivalSpriteOn = true;
      else if (this.rivalChargeT > 0) this.rivalSpriteOn = false;
    } else this.rivalSpriteOn = false;
    if (!this.rivalSpriteOn && isSpriteCharge(this.rivalChargeKind)) this.rivalChargeSprite.hide(); // mientras va la clásica
    if (this.rivalSpriteOn) {
      this.rivalChargeSprite.setCharge(this.rivalChargeT > 0 ? Math.min(1, this.rivalChargeT / 1.1) : null);
      const pr = project(bt.x, bt.y);
      this.rivalChargeSprite.render(dt, pr.sx, pr.sy, pr.s, pr.sy);
      this.rivalAura.hide();
      this.rivalSparks.hide();
      this.rivalRing.setVisible(false);
      return;
    }
    if (this.rivalChargeT <= 0) {
      this.rivalAura.hide();
      this.rivalSparks.hide();
      this.rivalRing.setVisible(false);
      return;
    }
    const value = Math.min(1, this.rivalChargeT / 1.1);
    const full = value >= 1;
    const p = project(bt.x, bt.y);
    const k = p.s * VIEW.CHAR_K;
    const pulse = 0.5 + 0.5 * Math.sin(this.time.now / (full ? 70 : 140));
    if (full !== this.rivalRingGold) {
      this.rivalRingGold = full;
      this.rivalRing.setFillStyle(full ? 0xffc72e : 0x6ec1ff, 0.25).setStrokeStyle(5, full ? 0xfff2a8 : 0xd6f0ff, 0.9);
    }
    this.rivalRing
      .setVisible(true)
      .setPosition(p.sx, p.sy)
      .setScale(p.s * (0.55 + 0.55 * value + pulse * 0.06))
      .setAlpha(0.45 + pulse * 0.4)
      .setDepth(p.sy - 0.8);
    this.rivalAura.update(dt, p.sx, p.sy, k, bt.ch.facing, value, p.sy);
    if (full) this.rivalSparks.update(dt, p.sx, p.sy, k);
    else this.rivalSparks.hide();
  }
  netBotFlyTick(...a: Parameters<NetRemotePowersCtl['netBotFlyTick']>): ReturnType<NetRemotePowersCtl['netBotFlyTick']> {
    return this.netRemotePowers.netBotFlyTick(...a);
  }
  netEndBotFly(...a: Parameters<NetRemotePowersCtl['netEndBotFly']>): ReturnType<NetRemotePowersCtl['netEndBotFly']> {
    return this.netRemotePowers.netEndBotFly(...a);
  }
  netBotPos(...a: Parameters<NetRemotePowersCtl['netBotPos']>): ReturnType<NetRemotePowersCtl['netBotPos']> {
    return this.netRemotePowers.netBotPos(...a);
  }
  netEndRemoteCine(...a: Parameters<NetRemotePowersCtl['netEndRemoteCine']>): ReturnType<NetRemotePowersCtl['netEndRemoteCine']> {
    return this.netRemotePowers.netEndRemoteCine(...a);
  }
  netRemoteFlash(actor: Actor, d: NonNullable<ActionMsg['data']>) {
    return this.samuraiCtl.netRemoteFlash(actor, d);
  }
  netPlaceRemote(...a: Parameters<NetRemotePowersCtl['netPlaceRemote']>): ReturnType<NetRemotePowersCtl['netPlaceRemote']> {
    return this.netRemotePowers.netPlaceRemote(...a);
  }
  netBotSnap(...a: Parameters<NetRemotePowersCtl['netBotSnap']>): ReturnType<NetRemotePowersCtl['netBotSnap']> {
    return this.netRemotePowers.netBotSnap(...a);
  }
  netRemoteInfernoCine(...a: Parameters<NetRemotePowersCtl['netRemoteInfernoCine']>): ReturnType<NetRemotePowersCtl['netRemoteInfernoCine']> {
    return this.netRemotePowers.netRemoteInfernoCine(...a);
  }
  netBotStunned(...a: Parameters<NetRemotePowersCtl['netBotStunned']>): ReturnType<NetRemotePowersCtl['netBotStunned']> {
    return this.netRemotePowers.netBotStunned(...a);
  }

  /** el rival está rematando un globo (red): cámara lenta aquí también */
  netRemateOn = false;
  netRemoteComboPause(...a: Parameters<RemoteComboCtl['netRemoteComboPause']>): ReturnType<RemoteComboCtl['netRemoteComboPause']> {
    return this.remoteComboCtl.netRemoteComboPause(...a);
  }
  private tickRemoteComboFx(...a: Parameters<RemoteComboCtl['tickRemoteComboFx']>): ReturnType<RemoteComboCtl['tickRemoteComboFx']> {
    return this.remoteComboCtl.tickRemoteComboFx(...a);
  }
  private clearRemoteComboFx(...a: Parameters<RemoteComboCtl['clearRemoteComboFx']>): ReturnType<RemoteComboCtl['clearRemoteComboFx']> {
    return this.remoteComboCtl.clearRemoteComboFx(...a);
  }

  /** sprites en pausa por la pausa del COMBO del rival online */
  remoteComboFrozen: Phaser.GameObjects.Sprite[] = [];
  private resumeRemoteComboFrozen(...a: Parameters<RemoteComboCtl['resumeRemoteComboFrozen']>): ReturnType<RemoteComboCtl['resumeRemoteComboFrozen']> {
    return this.remoteComboCtl.resumeRemoteComboFrozen(...a);
  }
  netComboHitFx(...a: Parameters<RemoteComboCtl['netComboHitFx']>): ReturnType<RemoteComboCtl['netComboHitFx']> {
    return this.remoteComboCtl.netComboHitFx(...a);
  }
  clearRemoteComboPause(...a: Parameters<RemoteComboCtl['clearRemoteComboPause']>): ReturnType<RemoteComboCtl['clearRemoteComboPause']> {
    return this.remoteComboCtl.clearRemoteComboPause(...a);
  }
  /** su aro que se cierra sobre la pelota (tiempo de juego transcurrido / hasta el contacto) */
  netRemateRing: Phaser.GameObjects.Graphics | null = null;
  netRemateT = 0;
  netRemateDur = 0.4;
  /** tras su 'remate-end' con golpe: la pelota sigue quieta hasta que llega el golpe (o hasta esta hora, performance.now) */
  netRemateHoldUntil = 0;
  /** cómo terminó su remate ('remate-end'): lo usa su golpe para los efectos (SMASH! si fue justo al cierre) */
  netRemateGrade: 'perfect' | 'early' | 'late' | null = null;
  netRemoteRemate(...a: Parameters<NetRemotePowersCtl['netRemoteRemate']>): ReturnType<NetRemotePowersCtl['netRemoteRemate']> {
    return this.netRemotePowers.netRemoteRemate(...a);
  }
  private netRemateBallLeft(...a: Parameters<NetRemotePowersCtl['netRemateBallLeft']>): ReturnType<NetRemotePowersCtl['netRemateBallLeft']> {
    return this.netRemotePowers.netRemateBallLeft(...a);
  }
}











