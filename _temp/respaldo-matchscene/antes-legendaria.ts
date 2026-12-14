import Phaser from 'phaser';
import { setErrorSink } from '../debug/errorGuard';
import { clearMatchStage, markMatchStage } from '../debug/crashWatch';
import { devLog, devLogOn } from '../debug/devLog';
import { EVENTOS, eventoMap, type EventoMapId } from '../domain/eventosConfig';
import { EventosRun, type LavaStep } from '../logic/eventos/EventosRun';
import { LavaFx } from '../fx/LavaFx';
import { EventosHud } from '../ui/EventosHud';
import {
  ALLEY,
  COURT,
  DASH_COOLDOWN,
  DEFENSIVE_CONTACT_Z,
  DEFENSIVE_AIR_MAX_Z,
  GAMES_TO_WIN,
  GOLDEN_POINT,
  HIT_MAX_Z,
  HIT_RANGE,
  KNOCKBACK_DIST,
  LUNGE_MAX_Z,
  LUNGE_RANGE,
  LUNGE_RECOVER,
  LUNGE_CONTACT_S,
  LUNGE_ARM,
  SMASH_REACH,
  NET_HEIGHT,
  NET_BALL_CLEARANCE,
  netTapeHeight,
  RALLY_LIMIT,
  NET_OVERHANG,
  NET_X,
  GRAVITY,
  PLAYER_SPEED,
  SERVE,
  SERVE_KMH,
  SERVE_SPEED,
  BOT_SERVE,
  SHOT_SPEED,
  SMASH_COOLDOWN,
  SMASH_SPEED_MULT,
  MAX_LEVEL,
  BOUNCE_DAMP,
} from '../config';
import { Ball, type BallState, type NetCrossing, type ShotKind, aimDipShot, aimNetFault, aimOutFault, aimShot, isInCourt, stepBall } from '../objects/Ball';
import { Character, PLAYER_LOOK, lookForSkin, playerLook, rivalLook } from '../objects/Character';
import { CATALOG, type DoublesSkins, doublesSkinsFor, netDoublesSkinsFor, tutorialRivalFor } from '../characters/catalog';
import { restoreTutorialSkin, tutorialSkinSwap } from '../domain/tutorialSkinSwap';
import type { BotAI } from '../logic/BotAI';
import { BotBrain } from '../ai/BotBrain';
import { botNamesFor, hostServesGame } from '../net/doubles';
import { GUIDE_HAND, loadGuideHand } from '../ui/guideFocus';
import { drawGestureShape, handAt, handStartMs, isArrowShape, shapeLayout, type GestureShape } from '../fx/comboGestureFx';
import { ComboPauseFx } from '../fx/comboPauseFx';
import { coverY, homeY as doublesHomeY, smoothToward } from '../ai/doublesPositioning';
import { profileForMatch, rivalLevelFor } from '../ai/BotProfile';
import { BOT_PRODUCTION, botRankDef } from '../ai/botProduction';
import { APEX_T, type ServeKind, ServeController } from '../logic/ServeController';
import { type BotServePlan, ServeAI } from '../logic/ServeAI';
import { NEON, ServeButton } from '../ui/ServeButton';
import { ChargeMeter } from '../ui/ChargeMeter';
import { BUTTON_ART, defButtonKey, queueButtonArt, queueDefButtonArt } from '../ui/buttonArt';
import { ChargeAura, ChargeSparks, TIER_TRAIL, playChargePerfectImpact, playImpact, playPowerServeFx, playServeImpact, queueHitFx, serveSpeedStrips, shockFx, tierOf } from '../fx/shotFx';
import { getProfile } from '../logic/Profile';
import { type ChargeFxId, chargeFxOf, CHARGE_FULL_BURST } from '../domain/chargeFx';
import { CHARGE_FOREHAND_DX, ChargeSpriteFx, chargeFxReady, isSpriteCharge, queueChargeFxArt } from '../fx/chargeFx';
import { styleLook } from '../ui/styleLook';
import { HyperAura } from '../objects/HyperAura';
import { Score } from '../logic/Score';
import { ABILITIES } from '../logic/Abilities';
import { Joystick } from '../ui/Joystick';
import { ScoreBoard, queueScoreboardArt } from '../ui/ScoreBoard';
import { ComboHud } from '../ui/ComboHud';
import { COMBO, applyComboSpin, chargeCombo, comboMasteryMultiplier, consumeCombo, newCombo, precisionTargets, type ComboHit, type ComboKind, type ComboState, type PrecisionTarget } from '../logic/Combo';
import { showConfirm } from '../ui/ConfirmDialog';
import { AbilityButton } from '../ui/AbilityButton';
import { Emotes, hasEmoteArt, queueEmoteArt } from '../ui/Emotes';
import { COMMON_EMOTE_VARIANTS, type EmoteKind, equippedEmotes, hasEmoteVariant } from '../domain/emotes';
import { getPlayer } from '../domain/playerStore';
import { ensurePetAnims, isMascotaId, petArt, queueMascotaCorriendo, queueMascotaPatitas, queueMascotaQuieto, queueMascotaReacciones } from '../mascotas/mascotaArt';
import { queueMascotaDefensivo } from '../mascotas/mascotaArt';
import { petOfDefensive } from '../domain/defensivePowers';
import { METEOR_PREP, SUPER_JUMP_PREP, SUPER_JUMP_PREP_S, applySuperJump, meteorPose, meteorTakeoff, meteorTrail } from '../fx/meteorFx';
import type { PlayerState } from '../domain/player';
import { PASSIVES, masteryLevel, passiveOf, type PassiveId } from '../domain/characterPassives';
import { C, FONT, textStyle } from '../ui/theme';
import { COURT_SHIFT, VIEW, project } from '../view/projection';
import { drawCourtView, queueAmbiente, rememberSinglesAmbiente, resolveAmbiente, footerColor, footerDark, SHARED_FOOTER, ambienteCoversControls } from '../view/CourtView';
import { stopIntroMusic } from '../fx/introMusic';
import { playMatchMusic, playResultMusic, stopMatchMusic, takePickedAmbiente } from '../fx/matchMusic';
import { LOB_SMASH, LobTracker, REMATE, predictAtHeight } from '../logic/LobSmash';
import { LobMarker, queueLobMarker, queueSuperSmashFx, superSmashFx } from '../fx/LobMarker';
import { SmokeTrail } from '../fx/SmokeTrail';
import { DropZeroFx, SmashElementFx, dropZeroBounceFx, smashBounceImpactFx, smashStrikeFx } from '../fx/smashElementFx';
import { SMASH_CINE, SmashCinematic, type CineFocus, queueAuraSmoke, smashCineEnabled, spritesIn } from '../fx/SmashCinematic';
import { SMASH_LOOK, smashCine } from '../fx/smashFx';
import { type SmashPower, isSmashPower, smashArmedGlow } from '../domain/smashPowers';
import { elementTexture } from '../ui/AbilityButton';
import { INFERNO, INFERNO_CINE, InfernoDrive, planInfernoContact } from '../logic/InfernoDrive';
import { GhostTrail, INFERNO_LOOK, InfernoFire, infernoCine, infernoElementFor, infernoImpactFx, infernoShake, infernoSound, playUltiFile, specialUltiSound, queueInfernoArt, hitLookOf, type FxElement, type InfernoElement } from '../fx/InfernoFx';
import { isInfernoPower, isLegendaryInferno } from '../domain/infernoPowers';
import { HELICOPTER, HELICOPTER_GUARD_LEAD_MS, HURRICANE, HURRICANE_MATCH_CINE, attackerLiftAt, helicopterPose, planHurricane } from '../logic/EnergyRally';
import { ENERGY_CINE, ENERGY_MATCH_CINE, ENERGY_MATCH_K, ENERGY_RALLY, attackerAt, mirrorP, planEnergyRally, shotAt, shotBallAt, victimAt, type EnergyRallyPlan, type P2, type RallyShot } from '../logic/EnergyRally';
import { EnergyCineFx, type EnergyFocus } from '../fx/energyBallCine';
import { APOC_CHARGE_PAL, ensureApocalipsisArt, queueApocalipsisArt } from '../fx/apocalipsisCine';
import { APOCALIPSIS, APOCALIPSIS_MATCH_CINE, planApocalipsis } from '../logic/EnergyRally';
import { HeliRingFx } from '../fx/heliRing';
import { MATCH_PROBE_METHODS, MatchProbe, matchPerfEnabled } from '../fx/matchProbe';
import { BodyTintFx } from '../fx/bodyTintFx';
import { EnergyImpactFx } from '../fx/energyBallFx';
import { POWER_IMPACT, type PowerKind, RACKET_LOSS, knockbackX, stunMsFor } from '../logic/PowerImpact';
import { ensureLooseRacket, queueNxoSpriteLoads, registerNxoAnims, sheetsOf } from '../objects/NxoActor';
import { type BotKit, botKitFor, randomBotKit, randomDoublesKits } from '../ai/botKit';
import { ZONE_SKINS, isZoneSkin, zoneSkinOf } from '../domain/zoneSkins';
import { NetView } from '../fx/NetView';
import { applyCharColor, devCharColor } from '../fx/CharColorFx';
import { charColorOf } from '../domain/charColors';
import { type UnlockKey, isUnlocked, unlockLabel } from '../domain/unlocks';
import { queueAmbientBird, spawnAmbientBird } from '../fx/AmbientBird';
import { racketSwingFx } from '../fx/racketSwingFx';
import { apocalypseContactFx, bounceImpactFx, comboImpactFx, defensiveImpactFx, infernoGroundFx, powerImpactFx, queueBounceFx, queueComboImpactFx, queueDefensiveImpactFx, queueRunDustFx, queueSpecialImpactFx, queueStunImpactFx, queueUltiImpactFx, runDustFx, skidMarksFx, specialImpactFx, ultiImpactFx } from '../fx/ImpactFx';

import { releasePortraits } from '../characters/portrait';
import { electricWave, ensureElementFx, lightDashFlash, shadowDashFlash, lightningBodyFx, lightningDashFlash, lightningFloorTrail, ultiStunFx } from '../fx/elementImpactFx';
import { APOC_SPHERE_COL, drawTornadoSpinLightning, ensureHurricaneFx, HURRICANE_COL, TORNADO_ART, TornadoFx, TornadoSprite, WindSphereFx, wallKnockFx } from '../fx/hurricaneFx';
import { playMatchEnd } from '../fx/matchEnd';
import { INTRO, playMatchIntro } from '../fx/matchIntro';
import { ServeTurnTag, queueServeTagArt } from '../ui/ServeTurnTag';
import { addWorldCamera, setMainHide, setupUiCamera } from '../view/uiCamera';
import { bakedImage } from '../ui/bakeGfx';
import { queueWalkers, startWalkers, startSnowFall } from '../fx/parkWalkers';
import { AmbientClock } from '../fx/ambientClock';
import { startAmbientLights } from '../fx/ambientLights';
import { queueSpectators, startSpectators } from '../fx/spectators';
import { createMissionTracker, missionCombo, missionDef, missionHit, missionPoint, missionPointStart, missionReward, type MissionId, type MissionShot } from '../domain/matchMissions';
import { isDevMode } from '../domain/devMode';
import { TUTORIAL_BET, botForcedOutChance, isTutorialMatch } from '../domain/tutorialMatch';
import { hasPaidTutorialBet } from '../logic/tutorialBet';
import { MatchCoach } from '../tutorial/MatchCoach';
import { TUTORIAL_REQUIRED_LEVELS, tutorialMissionsFor } from '../domain/tutorialMissions';
import { type GuidedMatch } from '../domain/tutorial';
import { queueMissionAlertArt, showMissionAlert } from '../fx/missionAlert';
import { queueGazeArt, showInfernoGaze } from '../fx/infernoGaze';
import { ZONE, ZoneTracker, type Side as ZoneSide } from '../logic/Zone';
import { ZoneFx } from '../fx/ZoneFx';
import type { MatchNet } from '../net/MatchNet';
import type { ActionMsg, HitMsg, PointMsg, ScoreMsg, StateMsg } from '../net/protocol';
import { mirrorX, mirrorY } from '../net/mirror';
import { RemoteInterp } from '../net/interp';
import { MatchDiag, netLogOn } from '../net/matchDiag';
import { uiSound } from '../fx/uiSound';
import { POINT_SPLASH_MS, isMatchPoint, showPointSplash } from '../fx/pointSplash';
import { createServeCountdown, showServeSpeedNotice, showSideNotice, type ServeCountdown } from '../fx/sideNotice';
import { TIMING, TimingTracker, type ShotClass, type TimingResult, applyError, evaluateCharge, nextStreak, timedSpeed, timingMods } from '../logic/PerfectTiming';
import { TimingRing, perfectSound, playStreakFx, playTimingFx, vibrate } from '../fx/timingFx';
import { playMatchFinale } from '../fx/matchFinale';
import { getSettings } from '../logic/Settings';
import { MOTION, type MotionEvent, createMotion, stepMotion, stopMotion } from '../logic/PlayerMotion';
import { DASH, type DashRun, arrivalTime, createRun, guaranteeStep, planSprint, sampleTrajectory, shouldCancelRun, stepRun } from '../logic/DashSprint';
import { DashFx } from '../fx/dashFx';
import { STAR_GLOW_MS, starPowerGlow, stopAllStarPowerGlows } from '../fx/starPowerFx';
import { HitDebug, type HitActor } from '../fx/hitDebug';
import { IceTrail, iceSprayFx } from '../fx/iceTrailFx';
import { SLOWMO_CINE } from '../fx/slowmoCine';
import { BLINK, DASH_WARP, FLIP, JUMP, LIGHTNING, SLOWMO, SHADOW, SKATE, flipPose, skateEase, skateLean } from '../logic/DefensiveMoves';
import * as defFx from '../fx/defensiveFx';
import { type FireWings, WINGS, attachFireWings, wingsLand, wingsTakeoff } from '../fx/fireWings';
import { placeActor } from '../fx/actorPose';
import { StunFog } from '../fx/stunFog';
import { SFX_SEEK, dashSfx, sfx } from '../fx/sfx';
import { WALL, type WallGeom, wallFromArt, wallHit, wallOutcome } from '../logic/BackWall';
import { type ZoneStatLevels, emptyZoneStats, zoneStatPercent } from '../domain/zoneProgress';
import { WallFx } from '../fx/wallFx';
import { ensureShapeTex, shapeRing, shapeStar } from '../fx/shapeTex';
import { addRiskBadge } from '../ui/riskBadge';
import { NET_DUEL, NO_TAP, botTapMs, cleanPlan, defaultAimSide, diffLabel, duelHitSide, duelLungeHit, duelSchedule, duelWinner, lobFlightS, lobTarget, mirrorSide, rollPlan, roundFromWire, roundWinner, roundWire, isDecisive, msTier, shouldStartDuel, sideFromJoystick, tapDiffMs, tapInWindow, tapIsEarly, type RoundWho } from '../logic/NetDuel';
import { DUEL_CINE, createDuelGaze, createDuelScore, createDuelPressure, createDuelVignette, showDuelDecisive, showDuelLag } from '../fx/NetDuelFx';
import { SNAP_VIS_MIN_MS, SNAP_VIS_MAX_MS, RIVAL_REMATE_JUMP_K, BOT_REMATE_JUMP, BOT_REMATE_HEIGHT_GAIN, RIVAL_REMATE_AIR_SPEED, SPECIAL_IMPACT_HOLD_MS, DEF_FAIL_CD_MS, DEF_FAIL_TEXT, SPECIAL_HOLD_FRAME, RESIST_STUN_MS, ZONE_PUSH_MS, COMBO_AGILITY_SFX_MIN_MS, COMBO_PUSH_MAX_MS, COMBO_PUSH_MIN_MS, BOT_DASH_REACH, DEF_HOLD_MAX_MS, DEF_HOLD_MAX_Z, ENERGY_FULL_LEAD_MS, SERVICE_LINE_K, DEF_HOLD_DEPTH, PET_SURPRISE_HOLD_FRAME, PET_SURPRISE_LEAD_MS, BOT_OUTSIDE_CONTACT_METERS, REMATE_RESCUE, STUN_RESCUE, PLAYER_RACKET_RESCUE, BOT_WIDE_RUN, ALLY_DASH, HURRICANE_RUN_TINT, SERVE_CUE_S, HURRICANE_TORNADO_DELAY_MS, HURRICANE_COL_CHARGE, LAT_C, P_X, DASH_BACK_REACH, DIAG_X, B_X, RIVAL_WALL_GAP, DOUBLES_NET_GAP, MAT_ALLY_NET_SCALE, rand, clamp, OVERHEAD_Z, RIVAL_CHARGE_VOL, NET_ZONE_X, NET_START_WAIT_MS, GAZE_END_BEFORE_HIT_MS, NET_SMASH_Z, BOT_COMBO_RECOVER_MS, SERVE_MAX_STRETCH, ENTRANCE_FROM, BOT_SERVE_MAX_APEX, DUEL_SCORE_Y, SHOT_HOLD_MS, DEF_FX_LIFT, GESTURE_OK, GESTURE_DEPTH, COMBO_SPLIT, starHue, SPIN_COMBO, STRENGTH_COMBO, PET_SIDE_Y, ONE_BOUNCE_PAST, ONE_BOUNCE_MAX_VZ, GESTURE_DONE_MS, AGILITY_COMBO_HOLD_MS, RIVAL_COMBO_FIGURE_MS, RIVAL_COMBO_SHOW_MS, RIVAL_COMBO_STAR_MS, RIVAL_PRECISION_ZOOM, RIVAL_SPIN_ZOOM, RIVAL_RESIST_ZOOM, GESTURE_RESULT_MS, GESTURE_HAND_TURN_MS, GESTURE_NEAR_K, GESTURE_NEAR_MIN, COMBO_NAME_GAP_MS, COMBO_DOUBLE_TAP_MS, PET_VICTORY_SIDE_Y, RALLY_ZERO_END_S, DEF_CONTACT_MS, PET_MATCH_K, PET_MATCH_H, PET_FRAME_VIS_H, PET_RUN_K, PET_RUN_FEET, SPIN_COMBO_ZOOM_K, G9C_AUTO_SPEED, SPIN_COMBO_DEPTH, SPIN_COMBO_BEND_K, PRECISION_SCAN_MS, RESIST_RELEASE_MS, RESIST_LAP_K, PRECISION_CAM_DOWN, PRECISION_SHOT_K, PRECISION_X_INSET, AGILITY_COMBO_K, RESIST_RETURN_TRAIL, TUTORIAL_DUEL_LEVEL, RESIST_PASSIVE, REMATE_PREP, REMATE_FALL_FRAME, REMATE_FALL_S, REMATE_BACK_JUMP_CUT, REMATE_FALL_DRIFT, G5_RING_FROM, CHARGE_PLAY_LEVEL, BOT_DROP0_LEVEL, BOT_REMATE_LEVEL, PLAYER_REMATE_LEVEL, BOT_LOB_MAX_STRETCH, PLAYER_CONTACT_Z, FLIGHT_MAX_S, BOT_FLAT, MAX_LOB, DIRECT, NET_SNAP_MS, NET_POINT_SLIDE_MS, NET_JUMP_MIN, NET_JUMP_SLIDE_MS, RALLY_ZERO_GRACE_MS, NET_SLIDE_MAX, NET_SLIDE_MAX_MS, NET_BALL_JUMP, ULTI_HUD_DIM, SERVE_JUMP, READY_DIST, INFERNO_PRE_MS, SERVE_BODY } from './match/constants';
import type { Who, LegendRun, Phase, DuelState, Actor, PetFollow } from './match/types';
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
import { HurricaneCtl } from './match/powers/HurricaneCtl';
import { DogDefenseCtl } from './match/powers/DogDefenseCtl';
import { SkyCtl } from './match/powers/SkyCtl';
import { PowerLift } from './match/powers/PowerLift';
import { ApocalipsisCtl } from './match/powers/ApocalipsisCtl';
import { DUEL_HUD_OUT_MS, DUEL_HUD_BACK_MS } from './match/constants';
import { MATCH_STAGES, newFrame, resetFrame, type Frame } from './match/frame';
import { HALF_W, Y_MIN, Y_MAX, setLane } from './match/lane';
import { LevelIntros } from './match/tutorial/LevelIntros';
import { tutFlags } from './match/tutorial/tutFlags';

/** (17-11-2026) qué ULTI LEGENDARIA es `p` (lo que no sea HURACÁN, la BOLA DE ENERGÍA de siempre: así un aviso viejo sin `power` sigue igual). */
function legendPowerOf(p: unknown): LegendRun['power'] {
  return p === 'hurricane' || p === 'helicopter' || p === 'apocalipsis' ? p : 'energy';
}
/** Guion de la ULTI LEGENDARIA (los dos teléfonos lo calculan igual con los mismos datos). */
function legendPlan(power: LegendRun['power'], a: P2, v: P2, seed: number): EnergyRallyPlan {
  if (power === 'apocalipsis') return planApocalipsis(a, v, seed); // (13-12-2026)
  return power === 'energy' ? planEnergyRally(a, v, seed) : planHurricane(a, v, seed, power === 'helicopter');
}

/** Bandera de desarrollo apagada a propósito (localStorage = '0'); sin definir cuenta como encendida. */
function devFlagOff(key: string) {
  try {
    return localStorage.getItem(key) === '0';
  } catch {
    return false;
  }
}

/** Bandera de desarrollo en localStorage ('1' = activa), como dev.botDebug. */
function devFlagOn(key: string) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
/** (cambio 904) `n` puntos repartidos parejo a lo largo de un camino */
function resamplePath(pts: { x: number; y: number }[], n: number): { x: number; y: number }[] {
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const L = d[d.length - 1] || 1;
  const out: { x: number; y: number }[] = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const t = (L * k) / (n - 1);
    while (j < pts.length - 1 && d[j] < t) j++;
    const seg = d[j] - d[j - 1] || 1;
    const f = Math.min(1, Math.max(0, (t - d[j - 1]) / seg));
    out.push({ x: pts[j - 1].x + (pts[j].x - pts[j - 1].x) * f, y: pts[j - 1].y + (pts[j].y - pts[j - 1].y) * f });
  }
  return out;
}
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
  private serveControlsOn = false;
  private botName = 'Bot';
  /** nivel del rival → su perfil de dificultad (src/ai/BotProfile.ts) */
  private rivalLevel = 1;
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
  /** (26-11-2026, usuario) DUELO EN LA RED: RENDIRSE, EMOTES y AUTO se ocultan y luego vuelven como estaban */
  // (paso 7, B y C) por el árbitro ('duelBtns'): sin guardar y restaurar
  duelHideButtons(hide: boolean) {
    if (hide) this.ui.set('duelBtns', { surrender: false, emotes: false, auto: false });
    else this.ui.release('duelBtns');
  }
  /**
   * (09-12-2026, usuario) DUELO RED: el JOYSTICK y los botones DEFENSIVO / ESPECIAL invisibles desde que empieza hasta que hay ganador y toca el GLOBO
   * MÁXIMO (ahí vuelve el joystick para elegir el lado); los botones vuelven al terminar el duelo. Partido normal y online (cada teléfono los suyos).
   */
  // (paso 7, B) por el árbitro ('duel'): al soltar queda lo que pidan los demás (antes se guardaba y se devolvía lo de antes del duelo)
  private duelControls(hide: boolean, joyOnly = false) {
    if (hide) {
      if (this.ui.has('duel')) return;
      this.joy.release();
      this.ui.set('duel', { joystick: false, dash: false, smash: false });
      return;
    }
    if (!this.ui.has('duel')) return;
    if (joyOnly) this.ui.set('duel', { dash: false, smash: false }); // vuelve el joystick para elegir el lado del globo
    else this.ui.release('duel');
  }
  /** emotes del jugador (ui/Emotes.ts): 3 caritas, una cada 10 s */
  emotes!: Emotes;
  private sideScoreMarker?: Phaser.GameObjects.Container;
  private sideScoreMarkerTimer?: Phaser.Time.TimerEvent;
  private dialog: Phaser.GameObjects.GameObject[] = [];
  paused = false;
  /** (24-11-2026, usuario) partido del TUTORIAL (contra el bot, modo desarrollo apagado, cuenta bajo el nivel 20): sin rendirse ni AUTO, un nivel por partido */
  tutorial = false;
  /** (24-11-2026) entrenador del tutorial: pausas con explicación, demostraciones y el turno de 10 s (tutorial/MatchCoach.ts) */
  coach!: MatchCoach;
  /** (24-11-2026) misiones del tutorial de este nivel (domain/tutorialMissions.ts); null = las normales */
  tutMissions: MissionId[] | null = null;
  /** (24-11-2026) sin todas las misiones no se sube (niveles con ejercicio guiado, domain/tutorialMissions.ts) */
  private tutMissionsRequired = false;
  /** puntos ganados en el partido (misión "Gana 3 puntos") */
  private tutPointsWon = 0;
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
  private vertDir = 0;
  private vertSince = 0;
  private keys?: Record<string, Phaser.Input.Keyboard.Key>;

  phase: Phase = 'intro';
  server: Who = 'player';
  /** ZONA (logic/Zone.ts): remontada; aura + rayo en los ojos y mejoras durante 2 puntos */
  zone = new ZoneTracker();
  private get zoneLevels() {
    return this.zoneCtl.zoneLevels;
  }
  private set zoneLevels(v: ZoneCtl['zoneLevels']) {
    this.zoneCtl.zoneLevels = v;
  }
  /** PASIVA del personaje del usuario (domain/characterPassives.ts, docs/MAESTRIAS.md): 0 … 0,10 según su maestría. Solo la del usuario: el bot no tiene y el rival online aplica la suya en su teléfono */
  passiveAgility = 0;
  private passivePrecision = 0;
  /** FUERZA (pasiva de Jun): velocidad extra de tus golpes (no globos ni dejadas) */
  private passiveStrength = 0;
  /** (25-11-2026, usuario) EFECTO de Mat: más curva en tu saque con efecto */
  private passiveSpin = 0;
  /** (26-11-2026, usuario) pasiva RESISTENCIA (Jun, Flo) */
  private passiveResistOn = false;
  get zoneFx() {
    return this.zoneCtl.zoneFx;
  }
  set zoneFx(v: ZoneCtl['zoneFx']) {
    this.zoneCtl.zoneFx = v;
  }
  private get zoneLook() {
    return this.zoneCtl.zoneLook;
  }
  private set zoneLook(v: ZoneCtl['zoneLook']) {
    this.zoneCtl.zoneLook = v;
  }
  private _lastHitter: Who | null = null;
  /** golpes dados en el punto en curso (lo lleva el setter de lastHitter) */
  shotsThisPoint = 0;
  /** sonido de "cargando" del ESPECIAL armado (se apaga al golpear) */
  smashSnd: Phaser.Sound.BaseSound | null = null;

  /**
   * Sin habilidades (DEFENSIVO, ESPECIAL, ULTI) durante el saque y su resto: desde que se prepara el saque hasta que el que
   * lo recibe lo devuelve (2º golpe del punto). Vale sacando y recibiendo.
   */
  private get serveLock() {
    return this.phase === 'serve' || this.phase === 'toss' || this.serving || (this.phase === 'rally' && this.shotsThisPoint < 2);
  }

  /** Mientras se ejecuta el saque, ninguna recarga de habilidad avanza. */
  private get serveCooldownFrozen() {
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
  private botDefTry = false;
  recordHit(v: Who | null, defensive = false, hitter?: Actor, ulti = false) {
    if (v === 'bot') this.botDefTry = false;
    const shove = this.returnShove;
    this.returnShove = null;
    // Cada devolución aplica el empuje al actor que tocó la pelota. En red lo aplica quien simula a ese actor.
    // (09-12-2026, usuario) la ULTI es la habilidad más fuerte: si quien devuelve usa su ULTI, ANULA el empuje / aturdimiento de la ZONA o del golpe cargado
    // (el ESPECIAL y el DEFENSIVO siguen como estaban)
    if (v && !ulti && shove?.receiver === v && (!this.netApplying || !this.net || (hitter === this.ally && !this.allyRemote))) {
      this.zonePush(hitter ?? (v === 'player' ? this.player : this.bot), false, shove.extraMs, true, shove.distanceK ?? 1, shove.zone);
    }
    if (v === 'player' && defensive) this.tutMission('tDef'); // (24-11-2026) misión del tutorial
    // (24-11-2026, usuario) NIVEL 2: paso 0 = el juego te muestra el DEFENSIVO; paso 1 = lo usas tú (o, pasados 10 s, lo hace solo)
    if (v === 'player' && defensive) this.tut.onPlayerDefensive(); // (paso 6, B2) nivel 2: el DEFENSIVO de la práctica
    if (defensive && this.net && !this.netApplying) this.netHit.defensive = true;
    // (02-12-2026, usuario: "le pegué y LUEGO llegó a 0, y fallé") el golpe cuenta como hecho antes del 0 si llega hasta RALLY_ZERO_GRACE_MS
    // después: el golpe se ve empezar (swing) antes de que la raqueta toque la pelota, y el 0 caía justo entre medio
    const timeUp = this.rallyRemaining === 0 && performance.now() - this.rallyZeroAt > RALLY_ZERO_GRACE_MS;
    if (v && this._lastHitter && this.phase === 'rally' && !this.serving && !this.rallyForcedShot && (!this.net || !this.netApplying || this.net.role === 'host')) {
      const botRallyLimit = v === 'bot' && this.tutorialBetMissAt > 0 && ++this.botHitsPoint >= this.tutorialBetMissAt;
      const safeAlly = this.intro2v2 && v === 'player' && hitter === this.ally;
      if (!safeAlly && (timeUp || botRallyLimit || this.tutNetGuard(v))) {
        const s = this.ball.s;
        const dir = v === 'player' ? 1 : -1;
        const preferOut = defensive || this.ball.power || Math.abs(s.x - NET_X) <= NET_X - NET_ZONE_X;
        const out = preferOut && aimOutFault(s, dir, this.doubles);
        if (!out) aimNetFault(s, dir);
        this.dropZeroBack = null;
        this.rallyForcedShot = out ? 'out' : 'net';
        this.diag?.log('rally-fail', { who: v, fault: this.rallyForcedShot, timeUp: this.rallyRemaining === 0, botRallyLimit });
      }
    }
    if (this.rallyForcedShot === 'out') this.rallyOutMarkPending = true;
    // golpes del punto (saque = 1, resto = 2…): las habilidades se bloquean hasta que el resto ya salió (serveLock)
    this.shotsThisPoint = v === null ? 0 : this.shotsThisPoint + 1;
    this._lastHitter = v;
    // 2v2: quién del equipo pegó (el más cercano a la pelota) para acreditarle el punto en la pantalla de victoria
    if (this.doubles) {
      if (v === null) this.lastActorBySide = {};
      else {
        const team = v === 'player' ? [this.player, this.ally] : this.rivalActors;
        let best: Actor | null = null;
        let bd = Infinity;
        for (const a of team) {
          if (!a) continue;
          const d = (a.x - this.ball.s.x) ** 2 + (a.y - this.ball.s.y) ** 2;
          if (d < bd) { bd = d; best = a; }
        }
        if (best) this.lastActorBySide[v] = best;
      }
    }
    // MISIONES POR PARTIDA (domain/matchMissions.ts): cada golpe del punto; el del jugador lleva su etiqueta (ESPECIAL / GLOBO máximo)
    if (v === null) missionPointStart(this.missions);
    if (v === null) this.epicPoint = false;
    else missionHit(this.missions, v === 'player' ? 'player' : 'rival', v === 'player' ? this.missionShot : null);
    if (v === 'player') this.missionShot = null;
    if (v === 'player' && this.net && !this.netApplying) this.netHitPending = true;
    // 2v2 (19-11-2026): el equipo que RECIBE ya devolvió el saque: desde aquí el punto es libre para los cuatro
    if (v && this.serveReceiver && v !== this.server) this.serveReceiver = null;
    if (v === 'player' && this.doubles) this.pickRival(); // 2v2: la pelota va hacia el rival más cercano a donde cae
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
  private rivalBrains: BotBrain[] = [];
  private allyName = 'Aliado';
  private rival2Name = 'Rival 2';
  /** (25-11-2026, usuario) 2v2 contra bots: personajes del compañero y de los dos rivales (los elige la búsqueda: doublesSkinsFor) */
  private duo: DoublesSkins | null = null;
  /** (25-11-2026) rival del 1v1 elegido por la búsqueda (modo desarrollo: al azar); null = rivalFor */
  private rivalPick: string | null = null;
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
  private get simBots() {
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
  private get allyServes() {
    if (this.score?.alternateServeEachPoint) return this.doubles && !this.net && !!this.ally && this.server === 'player' && Math.floor((this.score.points[0] + this.score.points[1]) / 2) % 2 === 1; // nivel 11: tú, luego tu compañero
    return this.doubles && !this.net && !!this.ally && this.server === 'player' && Math.floor(this.score.gameIndex / 2) % 2 === 1;
  }
  /** cuándo lanza el aliado su saque (time.now, ms) */
  private allyTossAt = 0;
  /** 2v2 online: resultado del azar de quién saca, por número de juego (los dos teléfonos lo calculan igual) */
  private net2ServeCache = { game: -1, host: true };
  /**
   * 2v2 online: ¿saca el host cuando le toca al equipo humano? Al azar por juego (`hostServesGame`). Si el compañero está desconectado, saca siempre el
   * host (el bot aliado no saca). Al volver, se rejuega el punto con el azar de siempre.
   */
  private net2ServerIsHost(): boolean {
    if (this.net2host && !this.allyRemote) return true;
    const g = this.score.gameIndex;
    if (this.net2ServeCache.game !== g) this.net2ServeCache = { game: g, host: hostServesGame(this.net!.roomId, g) };
    return this.net2ServeCache.host;
  }
  /** 2v2 online: ¿el humano que saca en este juego soy yo? */
  get net2IServe(): boolean {
    return this.net2host === this.net2ServerIsHost();
  }
  allyRemote = false;
  /** estados remotos por actor: 0 = el otro humano, 1 y 2 = los bots del host (solo el invitado los recibe) */
  net2Rem: { interp: RemoteInterp; last: StateMsg | null }[] = [];
  /** envío de los estados de los bots (host) */
  private net2BotSend: { at: number; x: number; y: number; moving: boolean }[] = [];
  /** a quién pertenece el golpe propio pendiente (0 = yo; 1 y 2 = un bot del host) */
  private netHitA = 0;
  /** host: hora (performance.now) de su último golpe enviado; si el compañero golpea a la vez, gana el del host */
  private net2HostHitAt = 0;
  /** cerebro del ALIADO (elige sus golpes con el mismo BotBrain, con las coordenadas espejadas) */
  private allyBrain: BotBrain | null = null;
  /** el equipo rival ya usó un ESPECIAL / ULTI en este punto: el compañero no lanza otro (coordinación) */
  private rivalSpecialUsed = false;
  /**
   * (23-11-2026, usuario) 2v2 CONTRA BOTS: cada bot con SU kit (ESPECIAL, ULTI y DEFENSIVO distintos, al azar, sin legendarios: ai/botKit.ts
   * randomDoublesKits). `rivalKits[i]` es el del rival i (`botKit` pasa a ser el del rival activo: useRivalKit); `allyKit`, el del aliado.
   * En red, vacío / el de siempre (allí los bots del host llevan el kit de su personaje).
   */
  private rivalKits: BotKit[] = [];
  private allyKit: BotKit = botKitFor('nxo');
  /** 2v2 contra bots (sin red): los tres bots usan sus habilidades en cuanto pueden */
  private get doublesOffline() {
    return this.doubles && !this.net;
  }
  /** el equipo rival ya lanzó un ESPECIAL / ULTI en este punto y su compañero no puede lanzar otro. Solo en el 2v2 online: contra bots no hay límite */
  private get rivalSpecialLimit() {
    return this.doubles && !!this.net && this.rivalSpecialUsed;
  }
  /** DEFENSIVO del ALIADO bot en curso (sprint del DASH) y si lo usó para la pelota que viene (más alcance, como el rival: BOT_DASH_REACH) */
  private allyDash: { t: number; ghosts: number } | null = null;
  private allyDashBall = false;
  /** pelota (golpe del punto) para la que el aliado ya decidió si usa su DEFENSIVO */
  private allyDefKey = '';
  /** contra bots, el kit del rival activo pasa a ser el del rival i */
  private useRivalKit(i: number) {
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
  private otherRival(): Actor | null {
    return this.doubles ? (this.rivalActors.find((a) => a !== this.bot) ?? null) : null;
  }

  /** Dónde va a botar la pelota (y lateral) en el campo rival; null si no hay bote previsto. */
  private predictLanding(): { x: number; y: number } | null {
    const s = { ...this.ball.s };
    for (let i = 0; i < 240; i++) {
      const ev = stepBall(s, 1 / 60);
      if (ev === 'net') return null;
      if (ev === 'bounce' && s.x > NET_X) return { x: s.x, y: s.y };
    }
    return null;
  }

  /** Elige cuál de los 2 rivales recibe: el más cercano (en lateral) a donde cae la pelota. Cambia `bot`, `brain` y `ai` al elegido. */
  private pickRival() {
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
  private followTo(a: Actor, tx: number, ty: number, dt: number, speed: number, xr: [number, number], yr: [number, number] = [Y_MIN, Y_MAX]) {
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
  private allyCover = { y: NaN, side: 0 as -1 | 0 | 1 };
  private rivalCover = { y: NaN, side: 0 as -1 | 0 | 1, who: null as Actor | null };
  /** lateral de referencia de la pelota para colocarse: dónde va a caer (en cualquier campo) o, sin bote previsto, dónde está */
  private doublesBallRef(): number {
    const s = this.ball.s;
    if (this.phase !== 'rally') return LAT_C + (s.y - LAT_C) * 0.5;
    const land = s.vx < 0 ? this.landingMine() : this.predictLanding();
    return land ? land.y : s.y;
  }
  /** lateral donde cubre `self`, compañero de `mate` (suavizado: no copia al instante cada paso del otro) */
  private doublesCover(cov: { y: number; side: -1 | 0 | 1 }, self: Actor, mate: Actor, ref: number, dt: number) {
    const c = coverY(mate.y, ref, { top: LAT_C - HALF_W, bottom: LAT_C + HALF_W }, cov.side);
    cov.side = c.side;
    cov.y = Number.isFinite(cov.y) ? smoothToward(cov.y, c.y, dt) : self.y;
    return clamp(cov.y, Y_MIN + 40, Y_MAX - 40);
  }

  /**
   * 2v2: cada fotograma mueve al aliado y al rival que no recibe (el activo lo mueve su cerebro, como siempre). FORMACIÓN "uno arriba, uno atrás":
   * si el que recibe / el jugador está atrás, su compañero sube a la red; si está en la red, el compañero cubre el fondo.
   * (23-11-2026, usuario) EN LATERAL ya no se pone en el espejo del otro (si ibas pegado a un lado, el aliado se iba pegado al otro y nadie
   * cubría el medio; al medio, los dos quedaban encimados): la pareja se corre junta hacia la pelota y cada uno cubre su mitad (coverY).
   * El rival que acaba de golpear vuelve al centro de SU mitad, no al medio de la cancha (homeY).
   */
  private doublesTick(dt: number) {
    const ally = this.ally;
    if (!ally) return;
    const s = this.ball.s;
    const live = (this.phase === 'rally' || this.phase === 'serve' || this.phase === 'toss') && !this.entering;
    const calm = live && this.phase !== 'pointover';
    const ref = calm && !this.serveReceiver ? this.doublesBallRef() : LAT_C;
    const allyServeSpot = this.serveReceiver && this.serveFormation.get(ally);
    // --- aliado: va a la pelota si le cae más cerca que a ti; si no, cubre su mitad (en la red si tú estás atrás)
    const allyNet = this.player.x < NET_X - 250;
    let ax = allyNet ? NET_X - DOUBLES_NET_GAP : COURT.left + 60;
    if (!calm) this.allyCover.y = NaN; // al volver a jugar, empieza desde donde está
    let ay = ally.y;
    let chase = false;
    if (allyServeSpot) {
      const target = this.serveReturnTarget(ally, PLAYER_SPEED * 0.85) ?? allyServeSpot;
      ax = target.x;
      ay = target.y;
    } else if (calm) {
      ay = this.doublesCover(this.allyCover, ally, this.player, ref, dt);
    }
    if (!this.serveReceiver && this.phase === 'rally' && this.lastHitter !== 'player' && s.vx < 0 && s.x < NET_X + 60) {
      const land = this.landingMine();
      if (land && this.lobOwner !== this.player && Math.abs(land.y - ally.y) < Math.abs(land.y - this.player.y) - 10) {
        ax = clamp(land.x - 12, P_X[0], P_X[1]);
        ay = clamp(land.y, Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN); // (03-12-2026) también la pelota abierta
        chase = true;
      }
    }
    // (19-11-2026, usuario) el ALIADO bot que SACA no se mueve de su sitio de saque mientras se prepara / lanza (antes seguía en espejo al
    // jugador y se le veía subir o bajar de su fila)
    const allyServing = this.allyServes && (this.phase === 'serve' || this.phase === 'toss');
    if (!this.allyRemote) {
      // (23-11-2026, usuario) ESTADOS del aliado bot: el aturdido corre aquí (antes no bajaba nunca), sus recargas también, y sin raqueta
      // (ULTI recibida) va a buscarla en vez de cubrir
      if (ally.stun > 0) ally.stun -= dt;
      if (this.phase !== 'intro' && this.phase !== 'over') this.allyBrain?.tickCooldowns(this.serveCooldownFrozen ? 0 : dt);
      if (ally.racket && calm) {
        ax = ally.racket.x;
        ay = ally.racket.y;
      } else if (chase) this.allyDefensiveCheck(ax, ay);
    }
    const allyBusy = ally.stun > 0 || ally.vanished || !!ally.launched; // aturdido, en pleno DESTELLO o volando ¡A LAS ESTRELLAS!: no se mueve
    if (this.allyRemote) {
      /* el compañero humano lo mueve su teléfono (net2Tick) */
    } else if (this.netBotFly?.actor === ally) {
      this.netBotFlyTick(dt); // su SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE: su recorrido manda
    } else if (allyServing || (allyBusy && !this.entering)) {
      ally.ch.setMoving(false, 0);
    } else if (this.entering) {
      /* (19-11-2026, usuario) ENTRADA: la caminata la lleva entranceWalk (antes aquí se le paraba en cada fotograma y no caminaba) */
    } else if (calm) this.allyMove(ax, ay, dt);
    else ally.ch.setMoving(false, 0);
    this.updateFacing(ally);
    // --- el rival que NO recibe: sube a la red si el que recibe está atrás; si no, cubre el fondo. Su cerebro lleva su sitio de espera (homeX) para volear
    const other = this.otherRival();
    if (other) {
      const idx = this.rivalActors.indexOf(other);
      const serveSpot = this.serveReceiver && this.serveFormation.get(other);
      const otherNet = this.bot.x > NET_X + 250;
      if (this.rivalCover.who !== other || !calm) this.rivalCover = { y: NaN, side: 0, who: other }; // cambió quién cubre: empieza donde está
      const oy = serveSpot ? serveSpot.y : calm ? this.doublesCover(this.rivalCover, other, this.bot, ref, dt) : other.y;
      const ob = this.rivalBrains[idx];
      ob.ai.homeX = otherNet ? NET_X + DOUBLES_NET_GAP : null;
      // tras golpear, cada rival vuelve al centro de SU mitad (BotBrain.onShot usa ai.home), no al medio de la cancha
      const lane = { top: LAT_C - HALF_W, bottom: LAT_C + HALF_W };
      this.brain.ai.homeY = doublesHomeY(this.bot.y, other.y, lane);
      ob.ai.homeY = doublesHomeY(other.y, this.bot.y, lane);
      // (23-11-2026, usuario) ESTADOS del rival que no recibe: su aturdido y sus recargas siguen corriendo (antes solo corrían con la pelota
      // para él: BotBrain.tick) y, sin raqueta, va a buscarla
      if (other.stun > 0) other.stun -= dt;
      if (this.phase !== 'intro' && this.phase !== 'over') ob.tickCooldowns(this.serveCooldownFrozen ? 0 : dt);
      const busy = other.stun > 0 || other.vanished || !!other.launched;
      if (this.entering) {
        /* ENTRADA: camina con entranceWalk (no se le para) */
      } else if (this.netBotFly?.actor === other) {
        /* (19-11-2026) en pleno DEFENSIVO (SOMBRA / SUPERSALTO…): su recorrido manda (netBotFlyTick) */
        this.netBotFlyTick(dt);
      } else if (busy) other.ch.setMoving(false, 0);
      else if (calm && other.racket) this.followTo(other, other.racket.x, other.racket.y, dt, this.rivalBrains[idx].ai.speed, [B_X[0], B_X[1]]);
      else if (calm) this.followTo(other, serveSpot ? serveSpot.x : otherNet ? NET_X + DOUBLES_NET_GAP : COURT.right + 40, oy, dt, PLAYER_SPEED * 0.8, [B_X[0], B_X[1]]);
      else other.ch.setMoving(false, 0);
      this.updateFacing(other);
    }
  }
  /** Mueve al aliado bot hacia (tx, ty): a su paso de siempre o, con su DASH en curso, al sprint (con sus 3 sombras, como el del rival). */
  private allyMove(tx: number, ty: number, dt: number) {
    const a = this.ally!;
    const d = this.allyDash;
    const yr: [number, number] = [Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN]; // (03-12-2026, usuario) sale de la cancha a por la pelota abierta, como el rival
    if (!d) {
      this.followTo(a, tx, ty, dt, PLAYER_SPEED * 0.85, [P_X[0], P_X[1]], yr);
      return;
    }
    d.t += dt;
    this.followTo(a, tx, ty, dt, PLAYER_SPEED * 0.85 * ALLY_DASH.mult, [P_X[0], P_X[1]], yr);
    if (d.ghosts < 3 && d.t >= 0.09 * (d.ghosts + 1)) {
      this.renderActorPose(a);
      this.dashFx.ghost(a.ch, d.ghosts, a.ch.depth);
      d.ghosts++;
    }
    const near = Math.hypot(tx - a.x, ty - a.y) <= ALLY_DASH.landDist;
    if (d.t >= ALLY_DASH.time || near) {
      this.allyDash = null;
      a.ch.setSprint(false, ty - a.y, near); // llegó: frenada de la hoja; cortado lejos: sigue corriendo
    }
  }

  /**
   * (23-11-2026, usuario) DEFENSIVO del ALIADO bot: una vez por pelota, si va a por ella y a su paso no llega a tiempo (misma regla que el
   * rival: BotBrain DASH_AI.needS) y su DEFENSIVO está listo, lo usa. Nunca en el saque y su resto, sin raqueta, aturdido ni desaparecido.
   */
  private allyDefensiveCheck(tx: number, ty: number) {
    const a = this.ally!;
    const brain = this.allyBrain;
    const key = `${this.score.played}-${this.shotsThisPoint}`;
    if (this.allyDefKey === key) return;
    // (10-12-2026, usuario) como el tuyo y el del rival: no antes de que la pelota pase DEF_HOLD_DEPTH hacia tu línea de saque (se decide al llegar ahí)
    if (this.ball.s.x > NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH) return;
    this.allyDefKey = key;
    this.allyDashBall = false; // pelota nueva: el DEFENSIVO de la anterior ya no cuenta
    if (!brain || !this.doublesOffline || this.serveLock || a.racket || a.stun > 0 || a.vanished || this.netBotFly || this.allyDash || !brain.dashReady) return;
    if (Math.hypot(tx - a.x, ty - a.y) / (PLAYER_SPEED * 0.85) <= ALLY_DASH.needS) return; // llega a su paso
    brain.useDash();
    this.allyDashBall = true;
    this.allyDefensive({ x: tx, y: ty });
  }

  /** El aliado lanza SU DEFENSIVO (allyKit) hacia `to`: DASH (sprint), DESTELLO o SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE (los del rival bot). */
  private allyDefensive(to: { x: number; y: number }) {
    const a = this.ally!;
    const kind = this.allyKit.defensive;
    if (kind === 'blink') return this.botBlink(a, to, P_X);
    if (kind === 'shadow' || kind === 'jump' || kind === 'flip' || kind === 'skate') return this.botFly(kind, a, to, P_X);
    a.ch.setSprint(true, to.y - a.y);
    const h = this.headPos(a);
    this.popText(h.x, h.y - 10, 'DEFENSIVO', '#8fd0ff', 26);
    this.dustFx(a.x, a.y);
    const p = project(a.x, a.y);
    this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, a.ch.depth);
    sfx(this, dashSfx(this.allyKit.smash));
    this.allyDash = { t: 0, ghosts: 0 };
  }

  /** dónde cae la pelota que viene hacia MI campo (primer bote antes de la red o su paso) */
  private landingMine(): { x: number; y: number } | null {
    const s = { ...this.ball.s };
    for (let i = 0; i < 240; i++) {
      const ev = stepBall(s, 1 / 60);
      if (ev === 'net') return null;
      if (ev === 'bounce' && s.x < NET_X) return { x: s.x + 18, y: s.y };
      if (s.x < COURT.left - 80) return { x: s.x, y: s.y };
    }
    return { x: s.x, y: s.y };
  }

  /** ¿El aliado devuelve esta pelota? (tú tienes prioridad: si tú llegas, golpeas tú) */
  private allyCanHit(s: BallState) {
    const a = this.ally;
    if (!this.doubles || !a || this.allyRemote || a.stun > 0 || a.vanished || a.racket) return false;
    // resto del SAQUE: solo el del cuadro cruzado (si eres tú, el aliado no la toca; si es él, la devuelve aunque tú estés cerca)
    if (this.serveReceiver === this.player) return false;
    // (03-12-2026, usuario) llegaste tú primero al círculo del globo: es tuyo (salto o ESPECIAL), el aliado no la toca
    if (this.lob.state.active && this.lob.state.receiver === 'player' && this.lobOwner === this.player) return false;
    // (23-11-2026) con su DEFENSIVO usado para esta pelota llega un poco más lejos (como el rival bot: BOT_DASH_REACH)
    const reach = this.inReach(a, s) || (this.allyDashBall && this.inReach(a, s, HIT_RANGE * BOT_DASH_REACH));
    if (this.serveReceiver === a) return reach;
    return reach && !this.inReach(this.player, s);
  }

  /**
   * 2v2 (19-11-2026, dobles reales): quien puede devolver el SAQUE en curso. Solo el del equipo que recibe que está en el lado del cuadro
   * cruzado; se fija al colocarse para sacar (placeForServe) y se borra cuando ese equipo devuelve (lastHitter). null = 1v1 o punto libre.
   */
  serveReceiver: Actor | null = null;
  private readonly serveFormation = new Map<Actor, { x: number; y: number }>();

  /** Empieza a leer el saque al salir de la raqueta y busca un contacto después del bote válido. */
  private serveReturnTarget(a: Actor, speed: number): { x: number; y: number } | undefined {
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

  /**
   * El aliado devuelve con el MISMO cerebro de los bots (BotBrain.planShot) pero en coordenadas espejadas: la pelota y los rivales se ven "como si el
   * aliado fuera el rival de arriba". El plan (tx, ty) se desespeja. Elige profundo, cruzado, dejada…; sin ESPECIAL ni ULTI (por ahora).
   */
  private allyHit() {
    const a = this.ally!;
    const s = this.ball.s;
    const brain = this.allyBrain;
    a.ch.facing = s.y > a.y ? 1 : -1;
    // (23-11-2026, usuario) contra bots el aliado usa su ULTI y su ESPECIAL en cuanto puede (sus recargas: BotBrain.eager), con las reglas de
    // siempre: nunca en el saque y su resto, ni en plena cinemática, ni ULTI contra ULTI (ultiBlocked)
    const abilities = this.doublesOffline && !!brain && !this.serveLock && !this.cineLock && this.phase === 'rally';
    if (abilities && this.allyUlti(s)) return;
    if (brain) {
      const m = { ...s, x: mirrorX(s.x), vx: -s.vx };
      const power = abilities && brain.smashReady;
      const shot = brain.planShot(m, { playerX: mirrorX(this.bot.x), playerY: this.bot.y, botX: mirrorX(a.x), botY: a.y }, false, !power, power);
      // ESPECIAL del aliado: la misma cinemática que el tuyo y el del rival (partido congelado, foco en él); el golpe sale al terminar
      if (shot.power && smashCineEnabled()) {
        const lead = a.ch.swing(true, false, false, false, true, false, true);
        this.cine.start({
          profile: smashCine(this.allyKit.smash),
          freeze: this.freezeSprites(),
          executor: spritesIn(a.ch),
          leadMs: Math.min(lead, 150),
          windup: a.ch.specialCineWindup(),
          focus: () => this.cineFocus(a),
          onHit: () => {
            if (this.phase === 'rally' && this.lastHitter !== 'player') this.applyAllyShot(shot, false);
          },
        });
        return;
      }
      this.applyAllyShot(shot, false);
      return;
    }
    // sin cerebro (no debería pasar): un golpe normal al campo rival
    const ty = LAT_C + clamp((this.bot.y > LAT_C ? -1 : 1) * rand(0.25, 0.85), -1, 1) * (HALF_W - 28);
    // tx en coordenadas espejadas, como las del cerebro (applyAllyShot lo pasa al campo rival)
    this.applyAllyShot({ tx: NET_X - (NET_X - COURT.left) * rand(0.55, 0.9), ty, speed: SHOT_SPEED * rand(0.88, 1.0), kind: 'normal', margin: 18, intent: 'normal', quality: 1 }, false);
  }

  /**
   * Aplica el golpe del ALIADO ya decidido (`shot` en coordenadas espejadas de BotBrain.planShot). Con `power`: su ESPECIAL (bola de su
   * poder); con `ulti`: su ULTI (esfera de su poder, como la del rival: applyBotShot). Para el rival es un golpe de tu equipo ('player'):
   * su ESPECIAL / ULTI le revienta igual que el tuyo (fireImpact) y sin raqueta lo manda ¡A LAS ESTRELLAS!
   */
  private applyAllyShot(shot: ReturnType<BotBrain['planShot']>, ulti: boolean, comboRelease?: { target?: PrecisionTarget }) {
    if (this.comboPause) return;
    const a = this.ally!;
    const s = this.ball.s;
    if (this.netBotFly?.actor === a) this.netEndBotFly(true); // golpea: su SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE termina ya en el punto
    const power = !!shot.power;
    const readyCombo = !ulti && !power ? this.readyBotCombo(a) : undefined;
    if (readyCombo && !comboRelease && this.startBotCombo(a, readyCombo, (target) => this.applyAllyShot(shot, ulti, { target }))) return;
    const combo = comboRelease ? readyCombo : undefined;
    const target = comboRelease?.target;
    if (combo) shot = this.releaseBotCombo(a, combo, shot, target && { x: mirrorX(target.x), y: target.y });
    const el = this.allyKit.inferno;
    const volley = this.bounces === 0 && a.x >= NET_ZONE_X;
    const ultiOver = ulti && s.z > OVERHEAD_Z;
    const fxDelay = combo === 'agility' && a.ch.releaseComboAgility() ? 0
      : a.ch.swing(power, ultiOver, ultiOver, !power && volley, false, !!combo && combo !== 'agility', power && !ulti);
    if (power && !ulti) a.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS);
    s.z = Math.max(s.z, 22);
    const tx = mirrorX(shot.tx);
    const ty = shot.ty;
    const speed = shot.speed * this.rallyRushK(shot.kind);
    aimShot(s, tx, ty, speed, shot.margin, !combo && (shot.kind === 'lob' || !power) ? BOT_LOB_MAX_STRETCH : Infinity);
    if (shot.kind !== 'lob' && !power && !combo) {
      const apex = () => s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);
      for (let sp = speed; apex() > BOT_FLAT.apex && sp < speed * BOT_FLAT.maxSpeed;) {
        sp = Math.min(speed * BOT_FLAT.maxSpeed, sp * 1.06);
        aimShot(s, tx, ty, sp, shot.margin, BOT_LOB_MAX_STRETCH);
      }
    }
    if (combo === 'strength') this.flattenShot(s, tx, ty, speed, shot.margin);
    if (combo === 'spin') applyComboSpin(s, { x: tx, y: ty }, COMBO.effectiveness(0));
    if ((combo || power) && shot.kind !== 'lob' && shot.kind !== 'drop') this.oneBounce(s, tx); // (usuario) un solo bote
    if (this.intro2v2) this.keepIntroAllyShotIn(tx, ty);
    if (power && !ulti) this.setSmashFlight(this.allyKit.smash);
    this.ball.setPower(power);
    this.ball.setKind(shot.kind);
    if (combo) this.botComboContact(a, combo, fxDelay);
    const wasApplying = this.netApplying;
    this.netApplying = true; // el golpe del BOT aliado no se envía como golpe mío
    this.recordHit('player', this.allyDashBall, a);
    this.comboCharge(a, power || ulti ? 'ability' : this.allyDashBall ? 'defensive' : shot.dropZero ? 'dropZero' : 'normal');
    this.netApplying = wasApplying;
    this.bounces = 0;
    this.allyDashBall = false;
    this.ai.onPlayerHit(power);
    this.hitFxAt(fxDelay, s.x, s.y, s.z, power, 0.15, ulti, ulti ? el : power ? this.allyKit.smash : undefined);
    const h = this.headPos(a);
    if (ulti) {
      // ULTI: esfera de su poder en vuelo, explosión, sacudida y sonido (los mismos que la del rival y la tuya)
      this.infernoFlight = true;
      this.infernoBounced = false;
      this.infernoEl = el;
      this.fire.setElement(el);
      const b = project(s.x, s.y, s.z);
      infernoImpactFx(this, b.sx, b.sy, b.s, el);
      infernoShake(this);
      infernoSound.impact(this, el);
      this.ball.quietFx = true;
    } else if (power) this.popText(h.x, h.y - 10, 'ESPECIAL', '#8fd0ff', 28);
  }

  /**
   * ULTI del ALIADO bot (contra bots): con su carga completa (3 puntos de tu equipo) hace la cinemática del INFERNO de su poder (mirada,
   * energía, desplazamiento con sombras) y luego el golpe. Mismas reglas que la del rival (botUlti): sin ULTI contra ULTI. true = la lanzó.
   */
  private allyUlti(s: BallState): boolean {
    const a = this.ally!;
    const brain = this.allyBrain;
    if (!brain || this.ultiBlocked('player') || this.ultiOwner === 'player' || this.inferno.armed) return false; // la tuya (o la del rival) en juego: espera
    const m = { ...s, x: mirrorX(s.x), vx: -s.vx };
    const ctx = { playerX: mirrorX(this.bot.x), playerY: this.bot.y, botX: mirrorX(a.x), botY: a.y };
    if (!brain.wantsUlti(m, ctx)) return false;
    this.ultiStart('player', this.bot);
    const el: InfernoElement = this.allyKit.inferno;
    const from = { x: a.x, y: a.y };
    const k = brain.ultiMoveToBall;
    const to = { x: clamp(from.x + (s.x - from.x) * k, P_X[0], P_X[1]), y: clamp(from.y + (s.y - from.y) * k, Y_MIN, Y_MAX) };
    if (!a.ch.infernoHold()) a.ch.setCharging(true);
    const sprites = spritesIn(a.ch);
    const dashSt = { sound: false };
    infernoSound.charge(this);
    showInfernoGaze(this, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.gazeY(), this.skinOf(a), el);
    this.ghosts.setLook(INFERNO_LOOK[el].ghostTint, INFERNO_LOOK[el].ghostRamp, this.doubles);
    this.cine.start({
      profile: infernoCine(el),
      freeze: this.freezeSprites(),
      executor: sprites,
      leadMs: 0,
      focus: () => this.cineFocus(a),
      onCancel: () => {
        a.ch.infernoRelease();
        a.ch.setCharging(false);
        this.ghosts.clear();
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - INFERNO_PRE_MS) a.ch.infernoPre();
        if (e < INFERNO.dash.fromMs) return;
        this.infernoDashStep(e, a, from, to, sprites, dashSt, el);
      },
      onHit: () => {
        a.x = to.x;
        a.y = to.y;
        a.ch.setCharging(false); // suelta la pose de espera: el golpe sigue desde la raqueta atrás
        this.ghosts.end();
        if (this.phase === 'rally' && this.lastHitter !== 'player' && a.stun <= 0) {
          const m2 = { ...this.ball.s, x: mirrorX(this.ball.s.x), vx: -this.ball.s.vx };
          this.applyAllyShot(brain.planShot(m2, { playerX: mirrorX(this.bot.x), playerY: this.bot.y, botX: mirrorX(a.x), botY: a.y }, true), true);
        } else a.ch.infernoRelease();
      },
    });
    return true;
  }

  /**
   * IMPACTO al ALIADO bot (contra bots): alcanza el ESPECIAL o la ULTI del rival. Como el tuyo (playerImpact): devolución floja (globo al
   * campo rival), retroceso y aturdido; la ULTI además le hace volar la raqueta y tiene que ir a buscarla (doublesTick). Sin niebla ni vibración
   * (eso es solo del usuario).
   */
  private allyImpact() {
    const s = this.ball.s;
    const a = this.ally!;
    if (this.netBotFly?.actor === a) this.netEndBotFly(true);
    const kind: PowerKind = this.infernoFlight ? 'inferno' : 'smash';
    const comboResist = this.time.now < (this.comboBotResistUntil.get(a) ?? 0);
    const stunMs = stunMsFor(kind) * (comboResist ? COMBO.resistStunFactor : 1);
    const blocked = kind === 'smash' && comboResist && this.playComboBlock(a, stunMs);
    const feet = project(a.x, a.y);
    const head = this.headPos(a);
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    this.stunFog.keepNew(new Set(this.children.list), 900);
    if (!blocked) powerImpactFx(this, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.infernoEl : this.smashFlightEl, kind === 'inferno' ? feet.sy : undefined);
    // la bola de la ULTI se acaba en el impacto (como en fireImpact)
    this.infernoFlight = false;
    this.infernoBounced = true;
    this.ball.quietFx = false;
    this.fire.clear();
    this.allyDash = null;
    // devolución débil: GLOBO al centro del campo rival (genera su círculo del SMASH)
    const tx = NET_X + (COURT.right - NET_X) * rand(0.45, 0.7);
    const ty = LAT_C + rand(-0.5, 0.5) * HALF_W;
    s.z = Math.max(s.z, 22);
    this.smashableLob(s, tx, ty);
    if (this.intro2v2) this.keepIntroAllyShotIn(tx, ty);
    this.ball.setPower(false);
    this.ball.setKind('lob');
    const wasApplying = this.netApplying;
    this.netApplying = true;
    this.recordHit('player', false, this.intro2v2 ? a : undefined);
    this.netApplying = wasApplying;
    this.bounces = 0;
    this.allyDashBall = false;
    this.ai.onPlayerHit(false);
    a.stun = stunMs / 1000;
    this.tweens.killTweensOf(a);
    a.squat = undefined;
    if (!blocked) this.tweens.add({ targets: a, x: clamp(a.x - KNOCKBACK_DIST, P_X[0], P_X[1]), duration: POWER_IMPACT.knockback.ms, ease: 'Cubic.easeOut' });
    if (!blocked && !a.ch.impactStun(kind, stunMs, kind !== 'inferno')) {
      a.ch.swing();
      this.tweens.add({ targets: a.ch.rig, angle: { from: -POWER_IMPACT.recoilDeg * a.ch.facing, to: 0 }, duration: stunMs, ease: 'Elastic.easeOut' });
    }
    void head;
    if (!blocked) this.time.delayedCall(POWER_IMPACT.knockback.ms * 0.85, () => this.sys.isActive() && this.stunPop(a, '¡ATURDIDO!', '#ff9aa3')); // (02-12-2026) tras el empujón
    if (kind === 'inferno') {
      this.ultiStunOn(a, stunMs);
      this.loseRacket(a);
    }
  }
  // ---- partido en red (null = modo BOT de siempre; ver sección "partido en red")
  net: MatchNet | null = null;
  /** aplicando un mensaje del rival: no se reenvía ni se juzga otra vez */
  private netApplying = false;
  /** golpe propio pendiente de enviar (se envía con la pelota ya calculada) */
  private netHitPending = false;
  /** este cliente decide el resultado aunque la última pelota sea suya (falta de lanzamiento / tiempo de saque) */
  private netForceAuthority = false;
  /** el próximo saque es segundo saque (para adelantar el punto si el rival ya sacó) */
  private netNextSecond = false;
  private netStateAt = 0;
  /** (red) colocado para el saque del punto en curso (y desde cuándo, performance.now) */
  private netPlaced = false;
  private netPlacedAt = 0;
  /** (red) desfase del dibujo del rival respecto al punto de su golpe, que se apaga en NET_SNAP_MS */
  private netSnap: { x: number; y: number; at: number; ms?: number } | null = null;
  /** (02-12-2026) la última muestra de la interpolación del rival (para medir saltos entre dos cuadros) */
  private netPrevSmp: { x: number; y: number } | null = null;
  /** (red) segundos de atraso de la pelota del golpe rival que aún faltan por recuperar (se recuperan acelerándola un poco) */
  private netBallCatch = 0;
  /** (red) acaba de enviar "se detuvo": se repite pronto por si se pierde */
  private netStopRepeat = false;
  /** (red) filtro por número de punto desactivado (tras una reconexión el conteo puede no cuadrar) */
  private netPtOff = false;
  /** número de punto de los estados propios: 2·puntos jugados + 1 si ya está colocado para el saque */
  private get netPt() {
    return this.score.played * 2 + (this.netPlaced ? 1 : 0);
  }
  /** último estado enviado al rival (para no repetirlo mientras el jugador está quieto) */
  private netLastState: { x: number; y: number; moving: boolean; dirX: number; facing: number; charging: boolean; stunned: boolean; pt: number } | null = null;
  private netPrev = { x: 0, y: 0 };
  /** último estado del rival (ya espejado) */
  netRemote: StateMsg | null = null;
  /** posición del rival interpolada entre sus estados reales (~100 ms en el pasado; net/interp.ts) */
  netInterp = new RemoteInterp(100);
  /** hasta cuándo (performance.now) su posición la manda una animación propia (estirada, DESTELLO, teletransporte) */
  netBotLockUntil = 0;
  /** DASH del rival en curso (para sus sombras) */
  private netBotDash: { t: number; ghosts: number } | null = null;
  /** DASH del BOT en curso: sus 3 sombras mientras corre (los mismos efectos que el tuyo) */
  private botDashFx: { t: number; ghosts: number } | null = null;
  /** SOMBRA / SUPERSALTO del rival en curso (aviso 'defensive'): manda sobre su posición hasta terminar */
  /** (19-11-2026) `actor` = el que lo lanzó: en el 2v2 el rival activo (`this.bot`) cambia durante el punto y el recorrido movía al OTRO rival */
  private netBotFly: { kind: 'shadow' | 'jump' | 'flip' | 'skate' | 'wings' | 'meteor'; wings?: FireWings; /** cuadros del salto del SUPER SMASH (METEORO, ALAS) */ jump?: { f: number }; /** (10-12-2026) METEORO: preparación en el suelo antes del despegue (t empieza en −s) */ prep?: { s: number; f1: boolean }; /** (10-12-2026) bot con la pelota retenida: su destino ya se ajustó al punto del golpe */ aimed?: boolean; from: { x: number; y: number }; to: { x: number; y: number }; t: number; dur: number; ghosts: number; puff: { t: number }; clone?: Character; mid?: boolean; trail?: IceTrail; actor?: Actor } | null = null;
  /** lanzamiento del rival que llegó antes de que aquí empezara el punto */
  private netPendingToss: string | null = null;
  /** datos REALES del golpe propio que se enviarán en game:hit (los rellenan playerHit / executeServe / playerLunge / playerImpact) */
  netHit: Partial<Pick<HitMsg, 'charged' | 'overhead' | 'volley' | 'serveSpin' | 'serveExact' | 'lunge' | 'impact' | 'special' | 'shock' | 'chargePerfect' | 'defensive' | 'combo' | 'comboPush'>> = {};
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
  private duelUsed = false;
  /**
   * (18-11-2026, usuario) PUNTO ÉPICO del jugador: en este punto devolvió una ULTI o un ESPECIAL del rival o usó su DASH (defensivo).
   * Si gana el punto celebra de rodillas (`point-cheer`, NxoActor.pointEnd).
   */
  private epicPoint = false;
  private duelDefend: Who | null = null;
  /** Tras el globo máximo del DUELO RED, sus dos participantes conservan exactamente su lugar hasta la respuesta o el punto. */
  private duelFrozen: { player: { x: number; y: number }; bot: { x: number; y: number } } | null = null;
  /** el bot decidió (una vez por globo) si se tira a por el globo del duelo */
  private duelLungeRoll: boolean | null = null;
  /** cámara del DUELO RED: cuánto se ha acercado a la red (0..1; baja sola al salir el globo) y a qué punto de pantalla */
  /** hasta este instante (performance.now) el GLOBO DISPARADO del duelo no se puede alcanzar (pasa justo sobre el que defiende, pegado a la red) */
  private duelLobUntil = 0;
  private duelCamK = 0;
  /** cuánto se acerca la cámara ahora (NET_DUEL.camZoom + camPress por ronda; suavizado) y cuánto está escondido el marcador (0 = visible, 1 = oculto) */
  private duelZoomAmt = 0;
  /** (prueba del bot en la red) el bot se queda pegado a la red solo cuando ya pasó el saque y su resto */
  private netTestOn = false;
  private duelCamMid = { sx: 360, sy: 640 };
  /** hubo una cinemática (al salir, el rival se ancla donde quedó) */
  netCineSeen = false;
  /** (log) el segundo de fluidez en curso tuvo una cinemática: no se registra */
  fluSkip = false;
  /** avisos del rival que llegaron durante su cinemática: se aplican, en orden, cuando termina */
  netDeferred: Array<() => void> = [];
  /** aura del SMASH armado del rival (solo en red) */
  botAura: HyperAura | null = null;
  bounces = 0;
  smashArmed = false;
  /** globo en vuelo: caída prevista y reglas del SMASH potenciado (src/logic/LobSmash.ts) */
  lob = new LobTracker();
  /** (03-12-2026, usuario) 2v2: quien de su equipo llegó PRIMERO al círculo del globo: solo él salta (aunque tenga el ESPECIAL armado) */
  private lobOwner: Actor | null = null;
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
  private lobTaken(a: Actor) {
    return this.doubles && !!this.lobOwner && this.lobOwner !== a;
  }
  /** REMATE del globo en curso: cámara lenta, apuntado a 4 cuadros y aro que se cierra (REMATE en logic/LobSmash.ts) */
  remateCine: { t: number; T: number; x0: number; y0: number; contact: { x: number; y: number; z: number }; tapAt?: number; aim: { col: -1 | 1; row: 'short' | 'deep' }; g: Phaser.GameObjects.Graphics; ring: Phaser.GameObjects.Graphics; label?: Phaser.GameObjects.Text } | null = null;
  /** golpe del remate ya decidido (lo usa playerHit): destino, velocidad y si fue SMASH! */
  private remateShot: { tx: number; ty: number; speed: number; perfect: boolean } | null = null;
  /** cámara lenta del partido (1 = normal) */
  slowMo = 1;
  /** remate fallado (golpe al aire) en este globo: no vuelve a empezar hasta otro globo */
  remateWhiffed = false;
  /** s que quedan de la recuperación tras el golpe al aire (sin moverse ni golpear) */
  private remateRecover = 0;
  /** (04-12-2026) SUPER SMASH: pose mostrada en la preparación (0 / 1 = cuadros 1 / 2, 2 = despegó) */
  private rematePoseAt = 0;
  /**
   * (04-12-2026, usuario) SUPER SMASH: tras el golpe sigue en el aire hasta el impacto del cuadro 5 (`wait`, alto z0 → z1 con la
   * raqueta en la pelota) y luego cae despacio (`dur`) en el cuadro 7; ahí sí se mueve con el joystick. Al tocar el suelo, el cuadro 8.
   */
  remateFall: { t: number; lift: number; falling: boolean; rise?: number; onLanded?: () => void } | null = null;
  /** golpe al aire (MUY PRONTO): sin golpear la pelota hasta que bote; hay que ir a buscarla */
  private remateWhiffBlock = false;
  /** REMATE del BOT en curso: cuándo golpea (fracción del cierre: 1 = SMASH!) y a qué cuadro de tu campo */
  botRemate: { t: number; T: number; contactZ: number; x0: number; y0: number; cx: number; cy: number; hitAt: number; col: -1 | 1; row: 'short' | 'deep'; pose: number; label?: Phaser.GameObjects.Text } | null = null;
  /** texto REMATE del rival en red (se quita cuando golpea) */
  private netRemateLabel: Phaser.GameObjects.Text | null = null;
  /** si el BOT intenta rematar el globo en curso (se decide una vez por globo; null = aún no) */
  botRemateRoll: boolean | null = null;
  /** juego (score.gameIndex) en que el BOT ya hizo su REMATE: como mucho uno por juego (16-11-2026, "que no lo haga a cada rato") */
  private botRemateGame = -1;
  /** (05-12-2026) rival sin raqueta durante tu SUPER SMASH (REMATE_RESCUE): la recoge al vuelo y luego usa el DEFENSIVO */
  remateRescue: Actor | null = null;
  /** (05-12-2026, usuario) BOT PRODUCCIÓN (ai/botProduction.ts): partidas normales contra bots con el MODO DESARROLLO encendido */
  private botProd = false;
  /** BOT PRODUCCIÓN: en este punto el bot sube a la red (tras el saque y su resto) */
  private botNetPoint = false;
  /** BOT PRODUCCIÓN: hasta cuándo espera para otro DROP SHOT 0 (time.now) */
  private botDropZeroAt = 0;
  /** 2v2: puntos ganados por cada jugador (al ?ltimo que pegó del equipo que gan? el punto) */
  private pointStats = { me: 0, ally: 0, r1: 0, r2: 0 };
  private lastActorBySide: { player?: Actor; bot?: Actor } = {};
  lobMarker!: LobMarker;
  /** el SMASH se armó dentro de la ventana del globo (si al golpear se cumple todo, sale potenciado) */
  private superArmed = false;
  /** humo del SMASH en vuelo; `superFlight` = el SMASH en vuelo es el potenciado (humo fuerte) */
  private smoke!: SmokeTrail;
  /** forma propia del ESPECIAL de hielo / viento / rayo en vuelo (copo, torbellino, descargas) */
  private elementFx!: SmashElementFx;
  /** DROP SHOT 0 en vuelo: aire de ventilador que irradia de la pelota */
  private dropZeroFx!: DropZeroFx;
  /** "TU SAQUE" / "SACA <RIVAL>" sobre la cabeza de quien saca */
  serveTag!: ServeTurnTag;
  /** el lanzamiento actual empezó con el botón verde (puede salir saque DIRECTO) */
  private serveDirect = false;
  /** 0..1: cuánto zoom de remate hay (jugador dentro del círculo del globo) */
  private lobZoomK = 0;
  /** GLOBO DISPARADO en vuelo (globo cargado al máximo): quién lo tiró; la cámara se aleja mientras vuela (maxLobK 0..1) */
  maxLob: { hitter: Who } | null = null;
  /** el GLOBO DISPARADO del duelo (más alto): la cámara se aleja más que con el de siempre */
  maxLobWide = false;
  /** el próximo golpe es el GLOBO DISPARADO normal: se le da efecto (curva) hacia su esquina al calcular la trayectoria */
  private lobCurve = false;
  private maxLobK = 0;
  /** DASH en curso: el jugador espera en el punto y la devolución se fuerza en `t` s si hace falta */
  dashHit: { t: number; elapsed: number; x: number; y: number; sprint?: true; blink?: true; smashHit?: true; flash?: true; dog?: true; slowmo?: { side: number; started: boolean; rate: number } } | null = null;
  // (paso 6) vive en match/powers/DogDefenseCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get dogDef() {
    return this.dogCtl.dogDef;
  }
  private set dogDef(v: DogDefenseCtl['dogDef']) {
    this.dogCtl.dogDef = v;
  }
  private get slowCam() {
    return this.slowCtl.slowCam;
  }
  private set slowCam(v: SlowDashCtl['slowCam']) {
    this.slowCtl.slowCam = v;
  }
  private get slowCamHold() {
    return this.slowCtl.slowCamHold;
  }
  private set slowCamHold(v: SlowDashCtl['slowCamHold']) {
    this.slowCtl.slowCamHold = v;
  }
  private get slowCamX() {
    return this.slowCtl.slowCamX;
  }
  private set slowCamX(v: SlowDashCtl['slowCamX']) {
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
  private backWall: WallGeom | null = null;
  private wallFx!: WallFx;
  // Perfect Timing (src/logic/PerfectTiming.ts): reloj de simulación (s, avanza con el dt de la física)
  timing = new TimingTracker();
  private simClock = 0;
  /** performance.now() al terminar el último update (para pasar los toques al reloj de simulación) */
  private simRealAt = 0;
  /** instante (reloj de simulación) del subpaso de física en curso: es el instante real del contacto */
  private contactClock = 0;
  /** instante en que la carga en curso llegó al 100 % (null = aún no) */
  private chargeFullAt: number | null = null;
  private chargeAt = 0;
  /** velocidad del jugador con inercia ligera (src/logic/PlayerMotion.ts) */
  motion = createMotion();
  /** viñeta de la toma especial del remate (fija en pantalla, bajo el HUD) */
  lobVignette!: Phaser.GameObjects.Graphics;
  private superFlight = false;
  /** cinemática de 1 s del SMASH especial (fx/SmashCinematic.ts): mientras está activa el partido no avanza */
  cine!: SmashCinematic;
  /** INFERNO DRIVE (logic/InfernoDrive.ts): carga por puntos ganados; usa el botón SMASH cuando está cargada */
  inferno = new InfernoDrive();
  private ghosts!: GhostTrail;
  fire!: InfernoFire;
  /** elemento de la bola del INFERNO en vuelo (fx/InfernoFx): el poder de quien lo lanzó (fuego, hielo, viento, rayo) */
  infernoEl: InfernoElement = 'fire';
  /** en red: poder del último INFERNO del rival (llega en 'inferno-cine'); null = no llegó (se usa el de su personaje) */
  private netRivalInferno: InfernoElement | null = null;
  /** poder del SMASH (ESPECIAL) elegido en Personalización: aspecto de la pelota, aura, cinemática e impacto */
  smashEl: SmashPower = 'fire';
  /** poder del SMASH de la pelota que vuela ahora (la tuya, la del BOT según su kit o la del rival en red) */
  smashFlightEl: SmashPower = 'fire';
  private smashImpactBounced = false;
  /** en red: poder del último SMASH del rival (llega en 'smash-armed' / 'smash-cine') */
  private netRivalSmashEl: SmashPower = 'fire';
  /** red de tenis dibujada (fx/NetView.ts): ondula y suena cuando la pelota pega o roza la cinta */
  private netView!: NetView;
  private readonly netCrossing: NetCrossing = { y: 0 };
  /** modo BOT: defensivo, especial, ulti y carga según su personaje (ai/botKit.ts: Mai = destello/hielo/tulipán, Nxo = dash/fuego) */
  botKit: BotKit = botKitFor('nxo');
  /**
   * EMOTE del bot (16-11-2026): si va perdiendo por 4 puntos (puntos ganados en el partido) pone la carita ENOJADA, como mucho
   * 1 o 2 veces por partida (se sortea). `nextGap` = diferencia que dispara la siguiente (la segunda, 3 puntos más abajo).
   */
  private botEmotes = { left: 0, won: [0, 0] as [number, number], nextGap: 4, run: 0, tut3: false };
  /** playerHit en curso es el de INFERNO DRIVE (lo pone la cinemática justo antes de golpear) */
  private infernoPending = false;
  /** la pelota en vuelo es un INFERNO DRIVE (fuego en espiral) */
  infernoFlight = false;
  /**
   * (21-11-2026, usuario) NO HAY ULTI CONTRA ULTI: la que se lanza primero queda "en juego" (`ultiOwner`) y la ULTI del otro lado queda
   * BLOQUEADA hasta que el golpe llega (`ultiLanded`) y quien lo recibió recupera su raqueta y deja el aturdido (`ultiVictim`). Se reinicia
   * en cada punto. Ver ultiStart / ultiBlocked / ultiTick.
   */
  private ultiOwner: Who | null = null;
  private ultiVictim: Actor | null = null;
  private ultiLanded = false;
  /** última vez (time.now) que la ULTI en juego estaba en cinemática o en vuelo (si no llega a golpear, se libera sola) */
  private ultiSeenAt = 0;
  /** (17-11-2026) ULTI LEGENDARIA (BOLA DE ENERGÍA) en curso: el partido está congelado (cineLock) */
  legend: LegendRun | null = null;
  energyCine!: EnergyCineFx;
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get apoc() {
    return this.apocCtl.apoc;
  }
  private set apoc(v: ApocalipsisCtl['apoc']) {
    this.apocCtl.apoc = v;
  }
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get apocVictim() {
    return this.apocCtl.apocVictim;
  }
  private set apocVictim(v: ApocalipsisCtl['apocVictim']) {
    this.apocCtl.apocVictim = v;
  }
  private readonly orbFocusBuf: EnergyFocus = { x: 0, y: 0, racketX: 0, racketY: 0, s: 1, depth: 0, feetY: 0 };
  /** (17-11-2026) impacto final DESTRUCTIVO de la BOLA DE ENERGÍA (pool, fx/energyBallFx.ts) */
  private energyImpact!: EnergyImpactFx;
  /** (17-11-2026) ULTI LEGENDARIA HURACÁN: el tornado y la esfera amarilla del que la lanza (fx/hurricaneFx.ts) */
  tornado!: TornadoFx;
  /** (18-11-2026) el tornado en imagen de la ULTI HURACÁN (hoja de ChatGPT); se crea la primera vez */
  tornadoImg?: TornadoSprite;
  /** (18-11-2026) los botones de habilidades están apagados por el aturdimiento del jugador */
  private stunLockOn = false;
  /**
   * (27-11-2026, usuario) bloqueo EN VIVO de los botones: con el punto terminado (o sin poder llegar a la pelota que viene) el ESPECIAL y el
   * DEFENSIVO se ven apagados y no se pueden apretar (antes se gastaban o salía "¡Muy tarde!"). Se calcula cada 100 ms (liveAbilityTick).
   */
  private liveLock = { dash: false, spec: false };
  /** Último aviso local de por qué no se pudo lanzar el DEFENSIVO. */
  private tutPowerOk = false;
  private liveLockAt = 0;
  windSphere!: WindSphereFx;
  /** la penumbra del peloteo se está yendo (tras el impacto) */
  legendFade = false;
  /** (17-11-2026) la BOLA DE ENERGÍA está creciendo en la raqueta (antes del golpe final) */
  private legendGrow = false;
  /** red (víctima): hasta aquí se ignora el golpe de la ULTI del rival que llegue tarde (ya se vio en la cinemática) */
  private legendDropHitUntil = 0;
  /** red (el que la lanza): cuándo se vio aquí el impacto final (el 'stunned' del rival no lo repite) */
  private legendStunShownAt = 0;
  /** red (el que la lanza): golpe / aturdido / raqueta del rival que llegan durante la cinemática: se aplican al terminar */
  private legendTodo: Array<() => void> = [];
  /** salto del saque en curso (solo visual: desplaza el `rig` del personaje) */
  private serveJumpState?: { a: Actor; t: number; up: number; rise: number; dx: number };
  /** desplazamiento lateral (mundo) de la pelota respecto al sacador al lanzarla */
  private tossFromDy = 0;
  /** el INFERNO en vuelo ya hizo su explosión de suelo (o impactó al rival antes) */
  private infernoBounced = true;
  /** saque en curso (la pelota aún no ha botado en el cuadro de saque) */
  serving = false;
  /** El contacto del saque se resuelve una sola vez, aunque llegue una llamada duplicada del flujo visual/red. */
  private serveContactDone = false;
  /** faltas del saque actual (2 = doble falta) */
  faults = 0;
  serveBox = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private serveHint?: Phaser.GameObjects.Graphics;
  // saque manual: estado, IA del rival y controles propios (sustituyen a DASH/SMASH mientras se saca)
  serveCtl = new ServeController();
  private serveAI = new ServeAI();
  /** (02-12-2026, usuario) FALTAS de saque del rival en este partido (tope BOT_SERVE.maxFaultsPerMatch) y si el saque en curso es la falta elegida */
  private botServeFaults = 0;
  private botServeFaultPlanned = false;
  botPlan!: BotServePlan;
  private botServeY = 0;
  /** tramo permitido (y) de la línea de fondo para colocarse al sacar: la mitad del lado de servicio */
  private serveZone: [number, number] = [0, 0];
  private serveLet = false;
  /** golpe con la pelota muy baja: va a la red y el punto se pierde (no es una simple falta) */
  private serveNetLoss = false;
  /** segundos que le quedan al jugador para sacar (0 = sin cuenta) */
  serveClock = 0;
  private serveClockText!: Phaser.GameObjects.Text;
  /** cuenta atrás del saque en el aviso lateral (fx/sideNotice.ts) */
  serveCountdown!: ServeCountdown;
  private rallyCountdown!: ServeCountdown;
  private rallyDanger?: Phaser.GameObjects.Image;
  rallyElapsed = 0;
  rallyRemaining: number | null = null;
  rallyForcedShot: HitMsg['rallyFault'];
  /** (25-11-2026, usuario) el fallo forzado es del tutorial (subiste a la red, tutNetGuard), no del reloj del peloteo: sin "TIEMPO" */
  private rallyOutMarkPending = false;
  serveNormalBtn!: ServeButton;
  serveSpinBtn!: ServeButton;
  private serveAim!: Phaser.GameObjects.Graphics;
  aura!: HyperAura;
  // tiro cargado (tocar la mitad derecha de la pantalla)
  charging = false;
  /** 0..1 */
  charge = 0;
  chargeFull = false;
  private ringGold = false;
  /** CARGANDO GOLPE elegido (sprites) ya a la vista: el primer ~1 s se ve la carga CLÁSICA y luego cambia a la elegida */
  private chargeSpriteOn = false;
  private rivalSpriteOn = false;
  private chargeRing!: Phaser.GameObjects.Ellipse;
  /** indicador semicircular único de potencia + dirección (ui/ChargeMeter) y brillo del personaje */
  private chargeMeter!: ChargeMeter;
  private chargeAura!: ChargeAura;
  private chargeSparks!: ChargeSparks;
  /** Perfect Timing: aro guía sobre la pelota y racha de PERFECTO seguidos */
  private timingRing!: TimingRing;
  private perfectStreak = 0;
  /** chispas del rival en red cuando lleva la carga al máximo (1,1 s cargando) */
  private rivalSparks!: ChargeSparks;
  /** brillo y aro en el suelo del rival mientras carga el golpe (en red; los mismos que ve él) */
  private rivalAura!: ChargeAura;
  private rivalRing!: Phaser.GameObjects.Ellipse;
  private rivalRingGold = false;
  private rivalChargeT = 0;
  /** efecto de CARGA propio y del rival (domain/chargeFx.ts): 'classic' = el aro por código; el resto, sprites (fx/chargeFx.ts) */
  private chargeKind: ChargeFxId = 'classic';
  private chargeSprite!: ChargeSpriteFx;
  private rivalChargeKind: ChargeFxId = 'classic';
  private rivalChargeSprite!: ChargeSpriteFx;
  private chargeSnd: Phaser.Sound.BaseSound | null = null;
  /** "cargando" del rival (más bajo que el tuyo) */
  private rivalChargeSnd: Phaser.Sound.BaseSound | null = null;
  private ambienteKey = '';
  /** (21-11-2026, usuario) imagen del ambiente en el mundo (centro y tamaño): la pantalla de resultados aleja la cámara hasta verla entera */
  ambienteFrame: { cx: number; cy: number; w: number; h: number; key?: string } | null = null;
  private ambienteHint: string | null = null;
  dizzy!: Phaser.GameObjects.Container;
  /** estrellas del jugador aturdido por el SMASH rival */
  dizzyP!: Phaser.GameObjects.Container;
  /** estilo equipado (Tienda / Personaje): color de la estela de tus golpes */
  private get look() {
    return styleLook(getProfile().style);
  }
  /** estela de TUS golpes normales: solo con un estilo comprado; el clásico no deja estela (Ball.update) */
  get trailLook() {
    return getProfile().style === 'classic' ? undefined : this.look;
  }
  playerDizzy = false;
  private get maxPushOn() {
    return this.zoneCtl.maxPushOn;
  }
  private set maxPushOn(v: ZoneCtl['maxPushOn']) {
    this.zoneCtl.maxPushOn = v;
  }
  /** Arrastre pendiente al devolver un lateral al máximo o un golpe de Zona en 1v1 online. */
  returnShove: { receiver: Who; extraMs: number; distanceK?: number; zone?: ZoneSide } | null = null;
  private get zonePushOn() {
    return this.zoneCtl.zonePushOn;
  }
  private set zonePushOn(v: ZoneCtl['zonePushOn']) {
    this.zoneCtl.zonePushOn = v;
  }
  private get zonePushLong() {
    return this.zoneCtl.zonePushLong;
  }
  private set zonePushLong(v: ZoneCtl['zonePushLong']) {
    this.zoneCtl.zonePushLong = v;
  }
  private get zonePushDistance() {
    return this.zoneCtl.zonePushDistance;
  }
  private set zonePushDistance(v: ZoneCtl['zonePushDistance']) {
    this.zoneCtl.zonePushDistance = v;
  }
  private get zonePushComboMs() {
    return this.zoneCtl.zonePushComboMs;
  }
  private set zonePushComboMs(v: ZoneCtl['zonePushComboMs']) {
    this.zoneCtl.zonePushComboMs = v;
  }
  /**
   * (cambio 920, usuario) TU COMBO (cualquier pasiva) deja armado el arrastre para cuando el rival devuelva la pelota: figura completa = el DOBLE
   * del de la ZONA (COMBO_PUSH_MAX_MS) y el doble de distancia; incompleta, ese tiempo por lo alcanzado (comboGestureScore); muy poco, sin empuje.
   * Solo contra el bot (1v1 local), como el de la ZONA
   */
  private comboPushMs() {
    const score = this.comboGesturePerfect ? 1 : Math.max(0, Math.min(1, this.comboGestureScore));
    const ms = Math.round(COMBO_PUSH_MAX_MS * score);
    return ms < COMBO_PUSH_MIN_MS ? 0 : ms;
  }
  private armComboPush() {
    // (cambio 932) en red lo aplica el otro teléfono (simula a su personaje): viaja en el golpe (HitMsg.comboPush)
    if (this.net || this.doubles) return;
    const ms = this.comboPushMs();
    if (!ms) return;
    const score = ms / COMBO_PUSH_MAX_MS;
    this.zonePushOn = 'bot';
    this.zonePushLong = false;
    this.zonePushComboMs = ms;
    this.zonePushDistance = 1 + score;
  }
  /** (02-12-2026) COMBO de EFECTO en vuelo: cámara alejada (como el GLOBO DISPARADO) */
  private spinCamOut = false;
  /** (usuario) el COMBO de EFECTO del rival en vuelo: la cámara se aleja para ver su curva */
  private rivalSpinCamOut = false;

  // HUD
  hud!: Phaser.GameObjects.Container;
  comboHud!: ComboHud;
  /** Carga independiente por punto; `bot` también se usa para IA/local y rival online visual. */
  playerCombo = newCombo();
  private readonly botCombos = new Map<Actor, ComboState>();
  /** El efecto se consume al usarlo y se aplica en el siguiente contacto compatible. */
  comboArmed: ComboKind | null = null;
  /** El siguiente contacto del Combo usa el mismo golpe sonoro de un saque perfecto. */
  private comboResponseSoundPending = false;
  /** Combo de Agilidad: al tocar tras cruzar la red, espera el momento de la estirada larga. */
  private comboAgilityDive = false;
  /** (cambio 929) cuándo se activó tu COMBO (doble toque) */
  private comboActivatedAt = -Infinity;
  /**
   * (cambio 929, usuario) AGILIDAD: al moverse en su COMBO (la estirada) suena 'dash-electirco-1', pero no antes de 0,2 s desde el doble toque
   * (COMBO_AGILITY_SFX_MIN_MS): si se mueve antes, espera lo que falte
   */
  private agilityComboSfx() {
    const wait = Math.max(0, COMBO_AGILITY_SFX_MIN_MS - (this.time.now - this.comboActivatedAt));
    if (wait <= 0) sfx(this, 'dash-electirco-1');
    else this.time.delayedCall(wait, () => this.sys.isActive() && sfx(this, 'dash-electirco-1'));
  }
  private comboResistUntil = 0;
  private comboBotResistUntil = new Map<Actor, number>();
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
  private comboBlockHeld = false;
  /** Resultado del gesto del último combo del jugador; incompleto conserva el combo, pero con menor potencia/curva. */
  private comboGesturePerfect = true;
  /** (usuario) cuánto de la figura se hizo bien (0..1; completada = 1): escala la potencia y el efecto del golpe del COMBO */
  private comboGestureScore = 1;
  /** (usuario) el COMBO tenía figura y no tocaste ninguna: el golpe va al MEDIO */
  private comboNoFigure = false;
  /** (usuario) EFECTO: hacia qué lado se abre la curva (la flecha ')' = +1, '(' = -1); 0 = como antes */
  private comboSpinBulge: -1 | 0 | 1 = 0;
  private comboSpinBulgeLast: -1 | 0 | 1 = 0;
  private gestureScore(gesture: NonNullable<MatchScene['comboPause']>['gesture']) {
    if (!gesture || gesture.completed) return 1;
    if (gesture.sloppy || gesture.selected === null) return 0;
    const f = this.gestureDotsWorld(gesture)[gesture.selected];
    if (!f?.dots.length) return 0;
    return f.dots.filter((_, j) => gesture.eaten.has(`${gesture.selected}:${j}`)).length / f.dots.length;
  }
  private comboStrengthSide: -1 | 0 | 1 = 0;
  /** (cambio 906) a dónde va el golpe del COMBO de AGILIDAD / FUERZA: la figura que completaste (cancha) */
  private comboGestureAim: { x: number; y: number } | null = null;
  private comboAgilitySide: -1 | 0 | 1 = 0;
  private comboGestureTitle?: Phaser.GameObjects.Text;
  private comboGestureSub?: Phaser.GameObjects.Text;
  private comboGestureHand?: Phaser.GameObjects.Container;
  private remoteComboUntil = 0;
  private remoteComboActor?: Actor;
  private comboWhiteToken = 0;
  /** Invalida la explosión de energía si el punto termina o el Combo se consume. */
  private comboReadyBurstToken = 0;
  /** Destello breve que recuerda que el Combo está listo, sin dejar al personaje blanco fijo. */
  private comboReadyGlow?: Phaser.Time.TimerEvent;
  /** La barra llegó a 100 %, pero aún se está viendo completar antes de ir al personaje. */
  comboReadyPending = false;
  /** Tiempos monotónicos locales para correlacionar carga, transferencia y uso del Combo. */
  private comboFullAt = 0;
  private comboAbsorbAt = 0;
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
    if (!this.doubles && amb === 'ambiente-1') queueSpectators(this.load, 'ambiente-1'); // (21-11-2026, usuario) espectadores en las gradas del barrio
    if (!this.doubles && amb === 'ambiente-2') queueSpectators(this.load, 'ambiente-2'); // (22-11-2026, usuario) espectadores y perrito en las gradas de la arcilla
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
  private initData: Parameters<MatchScene['init']>[0] = {};
  private skinSwapping = false; // reinicio por el botón de cambio de personaje (el personaje original no vuelve todavía)
  /** (09-12-2026, usuario) nivel del bot sorteado por sus victorias (ai/botProduction.ts ranks); la revancha lo repite */
  private botRank: string | null = null;
  /** (09-12-2026, usuario) ME GUSTA del 2v2: a quién avisa la pantalla de resultados y los que llegaron antes de que se abriera */
  private likeSink: ((from: string, to: string) => void) | null = null;
  private likeQueue: [string, string][] = [];
  private netLike(d: ActionMsg['data']) {
    const ok = (v: unknown): v is string => v === 'host' || v === 'guest' || v === 'b1' || v === 'b2';
    if (!ok(d?.from) || !ok(d?.to)) return;
    if (this.likeSink) this.likeSink(d.from, d.to);
    else if (this.likeQueue.length < 8) this.likeQueue.push([d.from, d.to]);
  }
  /** ids de las cards del 2v2 para los me gusta (iguales en los dos teléfonos del 2v2 online) */
  private likeData() {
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
  private ev: EventosRun | null = null;
  private evFx: LavaFx | null = null;
  private evHud: EventosHud | null = null;
  /** tipo de tu último saque (el reto se cumple cuando bota dentro del cuadro) */
  private evServeKind: ServeKind | null = null;

  /** ¿Un DEFENSIVO (o un salto / desaparición) mueve a `a`? Entonces la lava no le afecta: la esquiva (domain/eventosConfig.ts lava.defensiveDodges). */
  private evImmune(a: Actor): boolean {
    if (a.vanished || (a.lift ?? 0) > 0 || a.warp < 1 || a.launched) return true;
    if (a === this.player) return this.dashRun !== null || this.dashHit !== null || this.shadowRun !== null;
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
  private evPlayerHit(o: { kind: string; charged: boolean; grade?: string; volley: boolean; remate: boolean; superSmash: boolean; power: boolean; inferno: boolean }) {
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
    this.phase = 'intro';
    this.warmUpShaders(); // (21-11-2026) compila ya los efectos que se compilaban al primer uso (tirones de ~90 ms en el log online)
    this.missions = createMissionTracker(); // misiones de cero en cada partida
    this.missionShot = null;
    this.lastHitter = null;
    this.bounces = 0;
    this.smashArmed = false;
    this.netRivalArmed = false;
    this.smashGlow = { player: null, bot: null, mate: null };
    this.net2MateArmed = false; // (la escena se reutiliza: sin halos de una partida anterior)
    this.serving = false;
    this.faults = 0;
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
    this.dashHit = null;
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
    const rivalColor = this.vsOpp ? charColorOf(this.vsOpp.color) : (this.botKit.color ?? 'classic');
    if (rivalColor !== 'classic') applyCharColor(this.bot.ch, rivalColor, this.vsOpp?.skin ?? this.rivalSkin());
    // (la raqueta que sale volando con la ULTI usa el mismo estilo: loseRacket)
    this.colorStyle = { player: { id: charColor, skin: getProfile().skin }, bot: { id: rivalColor, skin: this.vsOpp?.skin ?? this.rivalSkin() } };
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
      && !this.dashRun && !this.dashHit && !this.shadowRun && !this.slowmoActive && !this.flashCineActive && !this.dogDef;
    // en red: tus emotes también los ve el rival; el aura del SMASH armado del rival; sin restos de una partida anterior
    this.netHit = {};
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
    this.infernoEl = 'fire';
    this.netRivalInferno = null;
    this.infernoPending = false;
    this.infernoFlight = false;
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
    this.superFlight = false;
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
  private intro2v2 = false;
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
  // (paso 6) vive en match/powers/SkyCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private get skyBallHidden() {
    return this.skyCtl.skyBallHidden;
  }
  private set skyBallHidden(v: SkyCtl['skyBallHidden']) {
    this.skyCtl.skyBallHidden = v;
  }

  /**
   * ENTRADA: al empezar el partido los dos llegan CAMINANDO a su posición de saque mientras la cámara se acerca (intro):
   * el rival entra desde la izquierda de la pantalla y tú desde la derecha. En red, el rival real hace su propia entrada
   * (llega por sus estados); aquí solo se le pone el clip de caminar.
   */
  private entranceWalk() {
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

  /** Botón de PRUEBA del DUELO RED (bajo el de la ULTI): pone a los dos en la red y arranca el duelo. Solo contra el bot. */
  private makeDuelTestButton() {
    const R = 26;
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0x0f5a8a).fillCircle(0, 5, R);
    g.fillStyle(0x2fa8ff).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -11, 30, 10);
    // red de tenis (icono): poste + malla
    g.fillStyle(0xffffff, 1).fillRect(-14, -9, 3, 20).fillRect(11, -9, 3, 20).fillRect(-14, -10, 28, 3);
    g.lineStyle(1.5, 0xffffff, 0.9);
    for (let k = -8; k <= 8; k += 4) g.lineBetween(k, -7, k, 9);
    for (let k = -4; k <= 8; k += 4) g.lineBetween(-11, k, 11, k);
    c.add(g);
    c.setSize(R * 2 + 14, R * 2 + 14).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      this.devDuelTest();
    });
    if (this.net) c.setVisible(false);
    return c;
  }

  /** PRUEBA del DUELO RED: punto en juego, los dos junto a la red y una volea del rival llegando a ti → duelo. */
  private devDuelTest() {
    if (this.net || this.phase === 'over' || this.phase === 'intro' || this.cineLock || this.duel) return;
    const pl = this.player;
    const bt = this.bot;
    this.endRemate();
    this.phase = 'rally';
    this.serving = false;
    this.serveCtl.state = 'SERVE_RESULT';
    this.serveClock = 0;
    this.serveCountdown.hide();
    this.board?.setInfo(null);
    this.setServeUi(false);
    this.duelUsed = false;
    pl.x = NET_X - 70;
    bt.x = NET_X + 70;
    bt.y = pl.y;
    if (pl.racket) this.clearRacket(pl);
    if (bt.racket) this.clearRacket(bt);
    pl.stun = 0;
    bt.stun = 0;
    // volea del rival llegando a tu raqueta
    const s = this.ball.s;
    s.x = pl.x + 40;
    s.y = pl.y;
    s.z = 50;
    s.vx = -300;
    s.vy = 0;
    s.vz = 0;
    this.lastHitter = 'bot';
    this.bounces = 0;
    this.ball.setPower(false);
    this.ball.setKind('normal');
    this.renderActors();
    this.duelStart('player');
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
    this.phase = 'rally';
    this.serving = false;
    this.serveCtl.state = 'SERVE_RESULT';
    this.serveClock = 0;
    this.serveCountdown.hide();
    this.board?.setInfo(null);
    this.setServeUi(false);
    // 1) ULTI recibida por el rival
    const feet = project(bt.x, bt.y);
    powerImpactFx(this, 'inferno', feet.sx, feet.sy - 40 * feet.s, feet.s, this.infernoEl);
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
      this.bounces = 0;
      this.infernoFlight = false;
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
    this.phase = 'rally';
    this.serving = false;
    this.serveCtl.state = 'SERVE_RESULT';
    this.serveClock = 0;
    this.serveCountdown.hide();
    this.board?.setInfo(null);
    this.setServeUi(false);
    // 1) ULTI recibida por TI
    const feet = project(pl.x, pl.y);
    powerImpactFx(this, 'inferno', feet.sx, feet.sy - 40 * feet.s, feet.s, this.infernoEl);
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
      this.bounces = 0;
      this.infernoFlight = false;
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
  private autoAim = new Phaser.Math.Vector2();
  private autoAimAt = 0;
  private autoGap = 0;
  private autoServeT = 0;
  /** saque automático de una vez (nivel 2, P1, segundo saque sin sacar a tiempo): golpea en lo alto del lanzamiento */
  private serveAutoOnce = false;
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
  private rivalComboPicker?: Phaser.GameObjects.Container;
  /** (cambio 931) la pasiva de `a`: la de su personaje, salvo el rival en la prueba del COMBO rival */
  private passiveFor(a: Actor) {
    if (a === this.bot && this.rivalComboTest) return Object.values(PASSIVES).find((d) => d.id === this.rivalComboTest);
    return passiveOf(this.skinOf(a));
  }
  private makeRivalComboButton() {
    const R = 30;
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(6100);
    const g = this.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0xb0333f).fillCircle(0, 5, R);
    g.fillStyle(0xff5d6c).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -13, 34, 12);
    const font = '"Lilita One", "Arial Black", sans-serif';
    const top = this.add.text(0, -7, 'COMBO', { fontFamily: font, fontSize: '13px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
    const name = this.add.text(0, 10, 'rival', { fontFamily: font, fontSize: '12px', color: '#ffe0e4', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5);
    c.add([g, top, name]);
    c.setSize(R * 2 + 16, R * 2 + 16).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.toggleRivalComboPicker();
    });
    return c;
  }
  private toggleRivalComboPicker() {
    if (this.rivalComboPicker) {
      this.rivalComboPicker.destroy();
      this.rivalComboPicker = undefined;
      return;
    }
    const W = this.scale.width;
    const H = this.scale.height;
    const font = '"Lilita One", "Arial Black", sans-serif';
    const p = this.add.container(0, 0).setScrollFactor(0).setDepth(6200);
    this.rivalComboPicker = p;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x050a1c, 0.72).setInteractive();
    shade.on('pointerdown', (_q: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.toggleRivalComboPicker();
    });
    p.add(shade);
    const kinds: PassiveId[] = ['agility', 'precision', 'strength', 'spin', 'resistance'];
    const cw = Math.min(300, W - 80);
    const chh = 62;
    const gap = 12;
    const y0 = H / 2 - ((kinds.length - 1) * (chh + gap)) / 2 + 20;
    p.add(this.add.text(W / 2, y0 - chh / 2 - 44, 'COMBO DEL RIVAL', { fontFamily: font, fontSize: '28px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5));
    kinds.forEach((k, i) => {
      const def = Object.values(PASSIVES).find((d) => d.id === k);
      if (!def) return;
      const y = y0 + i * (chh + gap);
      const card = this.add.container(W / 2, y);
      const bg = this.add.graphics();
      bg.fillStyle(C.outline).fillRoundedRect(-cw / 2, -chh / 2 + 4, cw, chh, 14);
      bg.fillStyle(def.color, 0.9).fillRoundedRect(-cw / 2, -chh / 2, cw, chh, 14);
      bg.fillStyle(0xffffff, 0.18).fillRoundedRect(-cw / 2 + 6, -chh / 2 + 5, cw - 12, chh * 0.32, 10);
      if (k === this.rivalComboTest) bg.lineStyle(4, 0xffffff, 1).strokeRoundedRect(-cw / 2, -chh / 2, cw, chh, 14);
      const nm = this.add.text(0, 0, def.name, { fontFamily: font, fontSize: '26px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5);
      card.add([bg, nm]);
      card.setSize(cw, chh).setInteractive({ useHandCursor: true });
      card.on('pointerdown', (_q: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e?.stopPropagation?.();
        // (cambio 934, usuario) PUNTO NUEVO: tú golpeas en automático y el rival responde con este COMBO (de nuevo desde el P1, mismo rival)
        if (this.skinSwapping) return;
        this.skinSwapping = true;
        tutFlags.rivalComboTest = k;
        tutFlags.skipToCombo = false;
        // (cambio 935, usuario) el rival es un PERSONAJE con esa pasiva (no todos tienen los mismos sprites del COMBO); si puede, distinto al tuyo
        const mine = getProfile().skin;
        const withPassive = CATALOG.filter((c) => passiveOf(c.id)?.id === k);
        const rival = withPassive.find((c) => c.id !== mine) ?? withPassive[0];
        this.scene.restart({ ...this.initData, rivalSkin: rival?.id ?? this.initData?.rivalSkin });
      });
      p.add(card);
    });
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
  private autoMoveVector(): Phaser.Math.Vector2 {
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
    if (!this.tut.comboLesson() && this.phase === 'rally' && this.lastHitter === 'bot' && !this.serveLock && this.autoContactT >= 0 && this.autoGap > 150 && this.dashBtn.ready && !this.dashRun && !this.dashHit) { // (02-12-2026) nivel 9, P1: sin DEFENSIVO (adelantaba la pausa del COMBO)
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
  private P(x: number, y: number, z = 0) {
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
    this.spectatorsCheer = drawn ? startSpectators(this, drawn.key, drawn.img, this.ambientClock) : null; // (21-11-2026, usuario) espectadores sentados (ambiente-1 y 2)
    if (drawn) startAmbientLights(this, drawn.key, drawn.img, this.ambientClock); // (21-11-2026, usuario) farol que parpadea (ambiente-1)
    if (drawn?.key === 'ambiente-4') startSnowFall(this, drawn.img, this.ambientClock);
    this.backWall = drawn ? wallFromArt(project, LAT_C, drawn.wallAtY, drawn.padPx, drawn.fencePx, VIEW.Z_K) : { x: ax1, padZ: WALL_Z, fenceZ: WALL_Z };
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
  private launchBird() {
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

  /** Añade carga solo al contacto que realmente devolvió la pelota. */
  private comboCharge(actor: Actor, hit: ComboHit) {
    if (!this.comboOn()) return; // (02-12-2026) tutorial antes del nivel 10: sin COMBO (ni el tuyo ni el del rival)
    if (this.phase === 'pointover' || this.phase === 'over' || this.phase === 'intro') return; // (03-12-2026, usuario) punto o partido terminado: el golpe ya no carga el COMBO
    const isPlayer = actor === this.player;
    // En el P1 del nivel 9 se enseña el COMBO del jugador; el rival no acumula ni puede activar el suyo.
    if (!isPlayer && this.tut.comboLesson()) return;
    const before = isPlayer ? this.playerCombo : this.botCombos.get(actor) ?? newCombo();
    // (02-12-2026, usuario) nivel 9, P1: solo esta vez, 3 golpes tuyos llenan la barra (y la celebración espera a la pausa)
    const g9c = isPlayer && this.tut.comboLesson();
    const next = g9c ? (before.used ? before : { ...before, energy: Math.min(COMBO.max, before.energy + Math.ceil(COMBO.max / 3)) }) : chargeCombo(before, hit);
    if (next.energy === before.energy) return;
    if (!isPlayer) {
      this.botCombos.set(actor, next);
      // (07-12-2026, usuario) su COMBO está listo: brillo de estrella 2,5 s (bot, aliado y rivales del 2v2)
      if (before.energy < COMBO.max && next.energy >= COMBO.max) this.starGlow(actor);
    } else {
      this.playerCombo = next;
      const completes = before.energy < COMBO.max && next.energy >= COMBO.max;
      if (completes) this.comboReadyPending = true;
      if (completes) sfx(this, 'equipar', 0.4); // (usuario: "cuando se llena la barra no suena nada") sonido leve de llenado
      if (completes) {
        this.comboFullAt = performance.now();
        this.comboAbsorbAt = 0;
        this.diag?.log('combo-full', { hit, energy: next.energy, ...this.comboDiagState() });
      }
      // (cambio 907, usuario) nivel 9, P1: cada carga de la barra se nota (destello y chispas) y se llena más rápido (es cinemática)
      this.comboHud.setEnergy(next.energy, undefined, g9c);
      if (g9c && next.energy > before.energy && next.energy < COMBO.max) sfx(this, 'equipar', 0.18);
      if (completes && !g9c) {
        // El reloj de la escena puede quedar pausado durante un especial o un
        // super smash. No dependemos del onComplete del tween para habilitar el
        // COMBO: fijamos el 100 % y arrancamos la transferencia inmediatamente.
        // La animación de partículas queda como presentación y completeAbsorb()
        // la puede cerrar al tocar el botón.
        this.comboHud.completeEnergy();
        this.comboReady();
      }
    }
  }

  private readyBotCombo(actor: Actor): ComboKind | undefined {
    // (cambio 931) PRUEBA del nivel 9: el rival usa el COMBO elegido en su próximo golpe (sin barra, también en el P1 guiado)
    if (actor === this.bot && this.rivalComboArmed && this.rivalComboTest) return this.rivalComboTest;
    if (this.tut.comboLesson()) return;
    if (this.duel) return; // (10-12-2026, usuario) DUELO RED: el bot no usa su COMBO (tú tampoco puedes)
    const state = this.botCombos.get(actor);
    if (state && !state.used && state.energy >= COMBO.max) return this.passiveFor(actor)?.id;
  }

  private startBotCombo(actor: Actor, kind: ComboKind, fire: (target?: PrecisionTarget) => void): boolean {
    const agility = kind === 'agility';
    // (cambio 938) AGILIDAD: al salir de la pausa suelta su cuadro congelado de la estirada y golpea
    const go = agility ? (t?: PrecisionTarget) => { actor.ch.releaseComboAgility(); fire(t); } : fire;
    const pause = this.startComboPause(actor, go, kind === 'precision', !agility);
    if (!pause) return false;
    if (agility) {
      actor.ch.facing = this.ball.s.y > actor.y ? 1 : -1;
      actor.ch.comboAgility(this.ball.s.y > actor.y, 1);
      // AGILIDAD: deja fluir los cuadros 1–5 y se congela en el 6.º hasta que termina la figura.
      this.time.delayedCall(AGILITY_COMBO_HOLD_MS, () => { if (this.comboPause === pause) actor.ch.holdComboAgility(); });
      const dive = this.botDiveTo;
      this.botDiveTo = null;
      if (dive && actor === this.bot) {
        const t0 = this.time.now;
        pause.onProgress = () => {
          const k = Phaser.Math.Easing.Cubic.Out(Math.min(1, (this.time.now - t0) / 700));
          actor.x = Phaser.Math.Linear(dive.x0, dive.tx, k);
          actor.y = Phaser.Math.Linear(dive.y0, dive.ty, k);
        };
        this.dustFx(actor.x, actor.y);
      }
    }
    // (cambio 930, usuario) el bot / compañero con AGILIDAD: el mismo sonido eléctrico al estirarse, 0,2 s después de activar su COMBO
    if (agility) this.time.delayedCall(COMBO_AGILITY_SFX_MIN_MS, () => this.sys.isActive() && sfx(this, 'dash-electirco-1'));
    return true;
  }

  /**
   * (cambio 939, usuario) PRECISIÓN del RIVAL: visor sobre el rival; la mira sale de la PELOTA (junto a él), con un láser desde ella, y
   * recorre TUS esquinas como si eligiera; termina fija (con pulso) en la que eligió, que es adonde va el golpe
   */
  private drawRivalAim(pause: NonNullable<MatchScene['comboPause']>) {
    const aim = pause.aim;
    if (!aim) return;
    const g = aim.graphics.setVisible(true).clear();
    const col = this.passiveFor(pause.actor)?.color ?? 0x5fd7ff;
    const now = this.time.now;
    const el = pause.total - pause.remaining;
    const INTRO = 450;
    const LOCK = 550;
    const ball = this.P(this.ball.s.x, this.ball.s.y, this.ball.s.z);
    const T = aim.targets.map((t) => this.P(t.x, t.y));
    const sel = aim.selected ?? 0;
    const order = [(sel + 1) % 4, (sel + 3) % 4, (sel + 2) % 4, sel];
    let pos = ball;
    let grow = 1;
    if (el < INTRO) grow = Phaser.Math.Easing.Back.Out(el / INTRO);
    else {
      const u = Math.min(1, (el - INTRO) / Math.max(1, pause.total - INTRO - LOCK));
      const seg = Math.min(order.length - 0.0001, u * order.length);
      const i = Math.floor(seg);
      const f = Phaser.Math.Easing.Cubic.InOut(Math.min(1, (seg - i) * 1.7)); // viaja rápido y se queda mirando
      const from = i === 0 ? ball : T[order[i - 1]];
      pos = new Phaser.Math.Vector2(Phaser.Math.Linear(from.x, T[order[i]].x, f), Phaser.Math.Linear(from.y, T[order[i]].y, f));
    }
    aim.cursor.copy(pos);
    const locked = el >= pause.total - LOCK;
    // visor sobre el rival (esquinas)
    const a = pause.actor;
    const foot = this.P(a.x, a.y);
    const head = this.headPos(a);
    const h = Math.max(50, foot.y - head.y);
    const bx = foot.x, by = foot.y - h * 0.55, bw = h * 0.42, bh = h * 0.62, L = h * 0.14;
    g.lineStyle(2.5, col, 0.85);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const cx = bx + sx * bw, cy = by + sy * bh;
      g.lineBetween(cx, cy, cx - sx * L, cy).lineBetween(cx, cy, cx, cy - sy * L);
    }
    // láser desde la pelota
    g.lineStyle(4, col, 0.22).lineBetween(ball.x, ball.y, pos.x, pos.y);
    g.lineStyle(1.4, 0xffffff, 0.7).lineBetween(ball.x, ball.y, pos.x, pos.y);
    // mira
    const pulse = locked ? 1 + 0.18 * Math.sin(now / 45) : 1;
    const r = 17 * grow * pulse;
    const c2 = locked ? 0xff4d5e : col;
    g.lineStyle(5, c2, 0.3).strokeCircle(pos.x, pos.y, r);
    g.lineStyle(2, c2, 0.95).strokeCircle(pos.x, pos.y, r);
    g.lineStyle(2, 0xffffff, 0.9);
    g.lineBetween(pos.x - r * 1.5, pos.y, pos.x - r * 0.45, pos.y).lineBetween(pos.x + r * 0.45, pos.y, pos.x + r * 1.5, pos.y);
    g.lineBetween(pos.x, pos.y - r * 1.5, pos.x, pos.y - r * 0.45).lineBetween(pos.x, pos.y + r * 0.45, pos.x, pos.y + r * 1.5);
    g.fillStyle(c2, 1).fillCircle(pos.x, pos.y, 2.6 * grow);
  }
  /**
   * (cambio 941) RESISTENCIA del rival: el "dedo" que recorre su escudo (1,2 vueltas durante el tiempo de la figura) y enciende los hexágonos;
   * al terminar la vuelta, un latido del escudo
   */
  private rivalShieldFinger(pause: NonNullable<MatchScene['comboPause']>): { x: number; y: number } | null {
    const sh = pause.fx?.shield;
    if (pause.actor === this.player || this.passiveFor(pause.actor)?.id !== 'resistance' || !sh) return null;
    const INTRO = 300;
    const el = pause.total - pause.remaining;
    const u = (el - INTRO) / RIVAL_COMBO_FIGURE_MS;
    if (u >= 1 && !pause.rivalPulsed) {
      pause.rivalPulsed = true;
      pause.fx?.pulse();
      this.time.delayedCall(260, () => this.comboPause === pause && pause.fx?.pulse());
    }
    if (u <= 0 || u >= 1) return null;
    const a = -Math.PI / 2 + Math.PI * 2 * 1.2 * Phaser.Math.Easing.Sine.InOut(u);
    return { x: sh.cx + Math.cos(a) * sh.r * 0.62, y: sh.cy + Math.sin(a) * sh.r * 0.62 };
  }

  /** (cambio 940) adónde va el tiro con EFECTO del COMBO de un bot (lo usan releaseBotCombo y la curva de su pausa) */
  private rivalSpinTarget(shot: ReturnType<BotBrain['planShot']>) {
    const minDepth = NET_X - (NET_X - COURT.left) * 0.6;
    const side = shot.ty >= LAT_C ? 1 : -1;
    return { x: Math.min(shot.tx, minDepth), y: LAT_C + side * SPIN_COMBO.side * (HALF_W - 30) };
  }
  /** (cambio 940) EFECTO del bot: adónde irá su tiro (se pasa a la pausa que empieza en seguida) */
  private rivalSpinAim: { x: number; y: number } | null = null;
  /**
   * (cambio 940, usuario) EFECTO del RIVAL: mientras "hace su figura" se dibuja la CURVA de su tiro desde la pelota hacia tu cancha (se abre
   * hacia un lado y se cierra al otro, como la pelota con efecto), con rayas que corren; al completarse, punta de flecha y el bote marcado
   */
  private drawRivalSpin(pause: NonNullable<MatchScene['comboPause']>) {
    const g = pause.rivalG;
    const T = pause.spinAim;
    if (!g || !T) return;
    g.clear();
    const col = this.passiveFor(pause.actor)?.color ?? 0xb06bff;
    const now = this.time.now;
    const el = pause.total - pause.remaining;
    const INTRO = 300;
    const LOCK = 550;
    const drawU = clamp((el - INTRO) / RIVAL_COMBO_FIGURE_MS, 0, 1);
    if (drawU <= 0) return;
    const B = this.ball.s;
    const side = Math.sign(T.y - B.y) || 1;
    const bend = Math.min(HALF_W * 0.5, Math.abs(T.x - B.x) * 0.32); // se abre hacia el lado contrario y se cierra (applyComboSpin)
    const at = (u: number, ground = false) => {
      const x = Phaser.Math.Linear(B.x, T.x, u);
      const y = Phaser.Math.Linear(B.y, T.y, u) - side * bend * 4 * u * (1 - u);
      const z = ground ? 0 : Math.max(0, B.z * (1 - u) + 90 * 4 * u * (1 - u));
      return this.P(x, y, z);
    };
    const N = 48;
    const n = Math.max(2, Math.round(N * drawU));
    const air = Array.from({ length: n + 1 }, (_, i) => at((i / n) * drawU));
    const shadow = Array.from({ length: n + 1 }, (_, i) => at((i / n) * drawU, true));
    g.lineStyle(3, 0x000000, 0.25).strokePoints(shadow, false);
    g.lineStyle(9, col, 0.22).strokePoints(air, false);
    g.lineStyle(3.5, col, 0.85).strokePoints(air, false);
    // rayas blancas que corren por la curva (el efecto)
    const flow = (now / 90) % 2;
    for (let i = 0; i < n; i++) {
      if ((i + Math.floor(flow * 2)) % 4 > 1) continue;
      g.lineStyle(2, 0xffffff, 0.9).lineBetween(air[i].x, air[i].y, air[i + 1].x, air[i + 1].y);
    }
    // punta de la curva: chispa que gira mientras se dibuja
    const tip = air[air.length - 1];
    if (drawU < 1) {
      const a = now / 70;
      for (let k = 0; k < 3; k++) {
        const ang = a + (k * Math.PI * 2) / 3;
        g.lineStyle(2, 0xffffff, 0.8).lineBetween(tip.x, tip.y, tip.x + Math.cos(ang) * 9, tip.y + Math.sin(ang) * 9);
      }
      g.fillStyle(0xffffff, 1).fillCircle(tip.x, tip.y, 3.2);
      return;
    }
    // completa: flecha al final y el bote marcado (late; los últimos LOCK ms, en blanco)
    const prev = air[air.length - 4];
    const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    const hl = 16;
    g.fillStyle(col, 1).fillTriangle(
      tip.x + Math.cos(ang) * 6, tip.y + Math.sin(ang) * 6,
      tip.x + Math.cos(ang + 2.5) * hl, tip.y + Math.sin(ang + 2.5) * hl,
      tip.x + Math.cos(ang - 2.5) * hl, tip.y + Math.sin(ang - 2.5) * hl,
    );
    const locked = el >= pause.total - LOCK;
    const gp = this.P(T.x, T.y);
    const pulse = 1 + 0.15 * Math.sin(now / (locked ? 45 : 110));
    const c2 = locked ? 0xffffff : col;
    g.lineStyle(5, col, 0.3).strokeEllipse(gp.x, gp.y, 46 * pulse, 18 * pulse);
    g.lineStyle(2, c2, 0.95).strokeEllipse(gp.x, gp.y, 46 * pulse, 18 * pulse);
    g.fillStyle(c2, 0.9).fillCircle(gp.x, gp.y, 3);
  }

  /** (cambio 938) estirada del COMBO de AGILIDAD del bot: de dónde sale y a dónde llega (lo usa startBotCombo) */
  private botDiveTo: { x0: number; y0: number; tx: number; ty: number } | null = null;
  /**
   * (cambio 938, usuario) el bot con el COMBO de AGILIDAD listo y la pelota a distancia de estirada (no al alcance normal): se lanza a por ella
   * con su COMBO (pausa, oscurecido y estirada), igual que tú. Devuelve true si empezó
   */
  private botAgilityDive(s: BallState): boolean {
    const bt = this.bot;
    if (this.net || this.doubles || this.comboPause || bt.stun > 0 || bt.vanished || bt.racket) return false;
    if (this.readyBotCombo(bt) !== 'agility') return false;
    if (!this.inReach(bt, s, LUNGE_RANGE * 1.6, LUNGE_MAX_Z, true)) return false;
    const side = s.y > bt.y ? 1 : -1;
    this.botDiveTo = { x0: bt.x, y0: bt.y, tx: s.x - bt.dir * 12, ty: clamp(s.y - side * 26, Y_MIN, Y_MAX) };
    this.botHit();
    if ((this.comboPause as MatchScene['comboPause'])?.actor !== bt) {
      this.botDiveTo = null;
      return false;
    }
    return true;
  }
  /**
   * (cambio 938, usuario) el rival ACTIVA su COMBO (como tu doble toque) en cuanto lo tiene listo y la pelota va hacia él: suena y se pone el
   * brillo de ESTRELLA, que sigue hasta su golpe. Al golpear: oscurecido y su cinemática (startComboPause)
   */
  private tickRivalComboCue() {
    const bt = this.bot;
    if (this.net || this.doubles || this.phase !== 'rally' || this.lastHitter === 'bot' || this.starGlows.has(bt)) return;
    if (this.duel) return; // (10-12-2026, usuario) en DUELO RED no se activa el COMBO (como el tuyo: comboCanTap)
    if (this.tut.comboLesson() && !this.rivalComboArmed) return;
    if (!this.readyBotCombo(bt)) return;
    const key = `${this.score.played}-${this.shotsThisPoint}`;
    if (this.rivalCueKey === key) return;
    this.rivalCueKey = key;
    this.rivalComboCue(bt, RIVAL_COMBO_STAR_MS);
  }
  private rivalCueKey = '';

  /** El plan de la IA apunta al campo de abajo, también cuando se calcula para el aliado. */
  private releaseBotCombo(actor: Actor, kind: ComboKind, shot: ReturnType<BotBrain['planShot']>, target?: PrecisionTarget): ReturnType<BotBrain['planShot']> {
    const state = this.botCombos.get(actor);
    if (state) this.botCombos.set(actor, consumeCombo(state));
    if (actor === this.bot) this.rivalComboArmed = false; // (cambio 931) la prueba del COMBO rival ya salió
    this.stopStarGlow(actor);
    const effectiveness = COMBO.effectiveness(0);
    if (kind === 'resistance') {
      this.comboBotResistUntil.set(actor, this.time.now + COMBO.resistMs(effectiveness));
      return shot;
    }
    const minDepth = NET_X - (NET_X - COURT.left) * 0.6;
    const directShot = { ...shot, tx: Math.min(shot.tx, minDepth), kind: 'normal' as const, dropZero: false };
    if (kind === 'precision') {
      return { ...directShot, tx: target?.x ?? directShot.tx, ty: target?.y ?? shot.ty, kind: 'side', speed: SHOT_SPEED * COMBO.precisionSpeed, margin: COMBO.precisionMargin };
    }
    if (kind === 'strength') {
      const x = actor.dir > 0 ? actor.x : mirrorX(actor.x);
      const volley = this.bounces === 0 && x >= NET_ZONE_X;
      return { ...directShot, speed: SHOT_SPEED * (volley ? 1.25 : 1) * STRENGTH_COMBO.speedMult * (1 + 0.55 * effectiveness), margin: STRENGTH_COMBO.margin };
    }
    if (kind === 'spin') {
      const t = this.rivalSpinTarget(shot);
      return { ...directShot, tx: t.x, ty: t.y, speed: SHOT_SPEED * SPIN_COMBO.speed, margin: SPIN_COMBO.margin };
    }
    return { ...directShot, speed: SHOT_SPEED, margin: 38 };
  }

  /** (09-12-2026, usuario) hasta cuándo el rival (bot) vuelve lento a su sitio tras usar su COMBO (antes volvía casi al instante) */
  private botComboSlowUntil = 0;

  private botComboContact(actor: Actor, kind: ComboKind, delay: number) {
    if (actor === this.bot) this.botComboSlowUntil = this.time.now + delay + BOT_COMBO_RECOVER_MS;
    if (kind === 'spin') this.ball.setComboSpin(true);
    if (kind === 'spin' && (actor === this.bot || this.rivalActors.includes(actor))) this.rivalSpinCamOut = true; // (usuario) se aleja para ver la curva
    if (kind === 'precision') this.ball.setComboPrecision(true);
    if (kind === 'strength') {
      this.ball.setComboStrength(true);
      const { x, y, z } = this.ball.s;
      this.time.delayedCall(delay, () => this.strengthHitFx(x, y, z, false));
      this.strengthFollow(actor, delay);
    }
    this.comboImpact(this.ball.s.x, this.ball.s.y, this.ball.s.z, delay, actor);
    this.comboNameText(actor, delay);
    this.ball.setComboTrail(this.passiveFor(actor)?.color ?? 0xffffff); // (usuario) rastro del color de su pasiva
  }

  /** (combo-impact) golpe del COMBO (sprite): en el punto de contacto, tras delayMs */
  /** (usuario) `over`: quien golpea se ve SOBRE el sprite del impacto (va justo debajo de su profundidad) */
  private comboImpact(x: number, y: number, z: number, delayMs = 0, over?: Actor) {
    this.time.delayedCall(Math.max(0, delayMs), () => {
      const p = project(x, y, z);
      comboImpactFx(this, p.sx, p.sy, p.s, over ? this.underActorDepth(over) : 11250);
    });
  }
  /** profundidad justo DEBAJO del dibujo de un personaje (con su realce, si lo tiene) */
  private underActorDepth(a: Actor) {
    return Math.max(a.ch.depth, project(a.x, a.y).sy + (a.depthBoost ?? 0)) - 0.3;
  }

  /** Al 100 %, la barra se incorpora al personaje; no se abre ningún panel ni se pausa el punto. */
  comboReady() {
    if (this.playerCombo.used) return;
    if (this.phase === 'over') return; // (03-12-2026) partido terminado: la barra ya no se incorpora al personaje
    if (this.comboHud.isAbsorbing) return;
    const passive = passiveOf(getPlayer().equipped.skin);
    if (!passive) return;
    // El ancla del Character son sus pies. El centro visual del cuerpo está a media
    // altura (72 px locales) y esta posición es la misma que usa `placeActor`.
    // `getBounds()` de un Container incluye hijos con offsets y desplazaba el final
    // hacia arriba/izquierda en algunas poses.
    const ch = this.player.ch;
    const cam = this.cameras.main;
    // La cámara del partido amplía alrededor de su centro, no desde (0, 0).
    // Sin esa compensación, con zoom los fragmentos terminaban arriba a la
    // izquierda del personaje.
    const target = {
      x: cam.x + (ch.x - cam.scrollX - cam.width / 2) * cam.zoom + cam.width / 2,
      y: cam.y + (ch.y - 72 * ch.scaleY - cam.scrollY - cam.height / 2) * cam.zoom + cam.height / 2,
    };
    this.comboAbsorbAt = performance.now();
    this.diag?.log('combo-absorb-start', { sinceFull: this.comboFullAt ? this.comboAbsorbAt - this.comboFullAt : undefined, ...this.comboDiagState() });
    this.comboHud.absorbTo(target.x, target.y, passive.color, (arrived) => {
      this.comboReadyPending = false;
      if (arrived) this.comboReadyBurst();
    });
  }

  /**
   * (usuario: "máximo un bote") la pelota que bota en `tx` da UN solo bote en esa cancha: su 2.º bote cae pasada la línea de fondo
   * (ONE_BOUNCE_PAST). Si el bote natural no alcanza, se sube SOLO ese bote (damp > 1 = restitución del primer bote, Ball.stepBall), hasta
   * ONE_BOUNCE_MAX_VZ; vale para cualquier lado (signo de vx) y no toca la trayectoria hasta el bote.
   */
  private oneBounce(s: BallState, tx: number) {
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
  /** cuándo salió el nombre del COMBO de cada uno (para no repetirlo) */
  private comboNameAt = new Map<Actor, number>();
  /** Nombre de la pasiva sobre quien ejecuta el golpe del combo. */
  private comboNameText(actor: Actor, delayMs = 0) {
    const passive = this.passiveFor(actor);
    if (!passive) return;
    // (usuario: "RESISTENCIA sale dos veces al completar la figura y golpear") una sola vez por COMBO: varios caminos del golpe lo pedían
    const now = this.time.now;
    if (now - (this.comboNameAt.get(actor) ?? -Infinity) < COMBO_NAME_GAP_MS) return;
    this.comboNameAt.set(actor, now);
    this.time.delayedCall(Math.max(0, delayMs), () => {
      const h = this.aboveHeadPos(actor);
      this.popText(h.x, h.y, `¡${passive.name}!`, passive.css, 44).setDepth(11300);
    });
  }

  private comboActivate(kind: ComboKind, pointer?: Phaser.Input.Pointer) {
    const usedAt = performance.now();
    this.diag?.log('combo-use', {
      kind,
      sinceFull: this.comboFullAt ? usedAt - this.comboFullAt : undefined,
      sinceAbsorb: this.comboAbsorbAt ? usedAt - this.comboAbsorbAt : undefined,
      ...this.comboDiagState(),
    });
    // Si la energía todavía está viajando al personaje, la completamos ahora:
    // activar el combo tiene prioridad sobre la animación y no debe perderse el turno.
    this.comboHud.completeAbsorb();
    this.stopCharge();
    this.timing.clear();
    this.stopComboReadyGlow();
    this.stopStarGlow(this.player);
    this.comboReadyBurstToken++;
    this.playerCombo = consumeCombo(this.playerCombo);
    this.comboHud.setEnergy(this.playerCombo.energy);
    this.comboArmed = kind;
    // Confirmación inmediata del doble toque: solo el pulso de activación (pulso.m4a).
    this.starGlow(this.player, COMBO.gesturePauseMs);
    const passive = this.passiveFor(this.player);
    const pp = pointer ? { x: pointer.x, y: pointer.y } : (() => { const p = project(this.player.x, this.player.y); return { x: p.sx, y: p.sy - 48 }; })();
    this.comboActivatePulse(pp.x, pp.y, passive?.color ?? 0xffffff);
    // (09-12-2026, usuario) MISIÓN 'Combo x2': usar el COMBO de la pasiva 2 veces en el partido (mismas condiciones que las demás misiones)
    if (this.guide !== 'first' && !this.tutMissions && !this.ev) {
      for (const id of missionCombo(this.missions)) this.time.delayedCall(350, () => this.sys.isActive() && this.phase !== 'over' && showMissionAlert(this, missionDef(id).title, missionReward(missionDef(id), this.doubles)));
    }
    this.comboAgilityDive = kind === 'agility';
    this.comboActivatedAt = this.time.now; // (cambio 929) para el sonido de la estirada de AGILIDAD
    this.ev?.mark('combo'); // (08-12-2026) EVENTOS
    this.comboResponseSoundPending = true;
    this.clearComboWhite();
    // (02-12-2026, usuario) EFECTO (Mat): al usar el COMBO ya pasa a su golpe (combo-passive) y espera la pelota en el cuadro 4
    if (kind === 'spin') this.player.ch.holdComboCharge('spin');
  }

  /** Dos pulsos en el punto del doble toque: el primero confirma y el segundo anuncia el combo sobre el oscurecido. */
  private comboActivatePulse(x: number, y: number, color: number) {
    // (cambio 901, usuario: "al tocar 2 veces estaba opaco; debe verse y sentirse que se activó") por encima del oscurecido y de la mano del
    // tutorial (6066), con destello blanco, dos aros, chispas, vibración y una sacudida corta de la cámara
    const D = 6066;
    const flash = this.add.circle(x, y, 26, 0xffffff, 0.85).setScrollFactor(0).setDepth(D + 1);
    this.tweens.add({ targets: flash, scale: 2.2, alpha: 0, duration: 240, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    const ring = this.add.circle(x, y, 16).setStrokeStyle(8, color, 1).setScrollFactor(0).setDepth(D);
    this.tweens.add({ targets: ring, scale: 5, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      const sp = this.add.circle(x, y, 5, i % 2 ? 0xffffff : color, 1).setScrollFactor(0).setDepth(D);
      this.tweens.add({ targets: sp, x: x + Math.cos(a) * 95, y: y + Math.sin(a) * 95, scale: 0.3, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => sp.destroy() });
    }
    vibrate(35);
    this.cameras.main.shake(110, 0.004);
    this.time.delayedCall(105, () => {
      if (!this.sys.isActive()) return;
      sfx(this, 'pulso', 1);
      vibrate(55);
      const pulse = this.add.circle(x, y, 14, color, 0.25).setScrollFactor(0).setDepth(D).setBlendMode(Phaser.BlendModes.ADD);
      pulse.setStrokeStyle(6, 0xffffff, 1);
      this.tweens.add({ targets: pulse, scale: 6, alpha: 0, duration: 680, ease: 'Cubic.easeOut', onComplete: () => pulse.destroy() });
    });
  }

  /** (02-12-2026, usuario) el COMBO existe fuera del tutorial y, en el tutorial, desde el nivel 10 */
  private comboOn() {
    return !this.tutorial || getPlayer().level >= 10 || this.tut.comboTaughtNow(); // (02-12-2026, usuario) nivel 9: se enseña en el P1
  }

  /** Instantánea ligera para correlacionar eventos del Combo con red y fluidez. */
  private comboDiagState() {
    const now = performance.now();
    const flu = this.flu;
    const elapsed = flu.at ? Math.max(1, now - (flu.at - 1000)) : 0;
    return {
      phase: this.phase,
      rtt: this.netRtt,
      fps: elapsed ? flu.frames * 1000 / elapsed : undefined,
      frameMax: flu.maxF,
      stateAge: this.diagStateAt ? now - this.diagStateAt : undefined,
      interp: this.netInterp.size,
      connected: this.net?.transport.connected ?? false,
      reconnecting: this.net?.reconnecting ?? false,
    };
  }

  /**
   * (10-12-2026, usuario: "a veces no se me activa el combo") ¿se puede usar YA el COMBO? Barra llena, sin usar en este punto, en el peloteo y
   * con la pelota del rival (lastHitter bot), AUNQUE aún no haya pasado la red: así queda armado y se ejecuta al tener la pelota a tiro
   * (la AGILIDAD llega antes, etc.). Antes pedía la pelota ya en tu lado.
   */
  private comboCanTap(): boolean {
    if (!this.comboOn() || this.tut.comboTapBlocked()) return false;
    if (this.paused || this.playerCombo.energy < COMBO.max || this.playerCombo.used || this.phase !== 'rally' || this.lastHitter !== 'bot') return false;
    if (this.cineLock || this.comboPause || this.duel || this.remateCine || this.serveBlocked(this.player)) return false;
    if (!this.canCharge() || this.player.ch.pickingUp || this.player.stun > 0) return false;
    return !!getProfile().passive.id;
  }

  private comboTap(pointer?: Phaser.Input.Pointer): boolean {
    if (!this.comboCanTap()) return false;
    const kind = getProfile().passive.id;
    if (!kind) return false;
    this.comboActivate(kind, pointer); // (para la carga del 1.er toque: comboActivate la corta)
    return true;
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

  private comboReset() {
    this.clearComboPause();
    if (this.comboArmed === 'spin') this.player.ch.releaseComboCharge(); // (02-12-2026) EFECTO armado esperando en el cuadro 4: suelta la pose
    this.clearRemoteComboPause();
    this.playerCombo = newCombo();
    this.botCombos.clear();
    this.comboArmed = null;
    this.comboStrengthSide = 0;
    this.comboAgilitySide = 0;
    this.comboGestureAim = null;
    this.comboResponseSoundPending = false;
    this.comboAgilityDive = false;
    this.comboResistUntil = 0;
    this.comboBlockHeld = false;
    this.comboBotResistUntil.clear();
    this.comboReadyPending = false;
    this.comboFullAt = 0;
    this.comboAbsorbAt = 0;
    this.comboReadyBurstToken++;
    this.stopComboReadyGlow();
    this.clearComboWhite();
    // (09-12-2026, usuario: "el bot completó el COMBO, terminó el punto sin usarlo y seguía con la estrella en el siguiente") las barras vuelven a 0: fuera el
    // brillo de ESTRELLA de todos (bot, compañero, rival online y tú)
    for (const a of [...this.starGlows.keys()]) this.stopStarGlow(a);
    this.rivalCueKey = '';
    this.comboHud?.completeAbsorb(false);
    this.ui.resync('comboHud');
    this.ui.set('comboHud', { comboHud: true }); // (paso 7, C) la etapa 'comboHud' lo vuelve a pedir en el cuadro siguiente
    this.comboHud?.setEnergy(0);
  }

  private startComboPause(actor: Actor, fire: (target?: PrecisionTarget) => void, precision = false, ready = true) {
    if (this.phase !== 'rally' || this.cineLock) return null;
    const view = this.cameras.main.worldView;
    const dim = this.add.rectangle(view.centerX, view.centerY, view.width * 2 + 400, view.height * 2 + 400, 0x020817, 0.62).setDepth(5580);
    const resistMine = actor === this.player && this.comboArmed === 'resistance';
    const passive = this.passiveFor(actor)?.id;
    const agilityDive = !precision && passive === 'agility';
    const total = actor === this.player && this.comboArmed ? (this.tut.comboLesson() ? 10000 : COMBO.gesturePauseMs) : precision ? (actor === this.player ? COMBO.precisionPauseMs : RIVAL_COMBO_SHOW_MS) : resistMine ? COMBO.resistPauseMs : agilityDive ? (actor === this.player ? COMBO.agilityPauseMs : RIVAL_COMBO_SHOW_MS) : (passive === 'spin' || passive === 'resistance') && actor !== this.player ? RIVAL_COMBO_SHOW_MS : COMBO.pauseMs;
    const pause: NonNullable<MatchScene['comboPause']> = { actor, remaining: total, total, dim, fire };
    this.comboPause = pause;
    if (actor === this.player) this.comboGesturePerfect = false;
    if (actor === this.player && this.comboArmed) {
      // (14-12-2026) ESPECIAL y DEFENSIVO se van SUAVE con la pantalla dividida (apocHideUi en startComboSplit), no de golpe aquí
      // (paso 7) sin joystick; tú y la pelota sobre el oscurecido (lo suelta clearComboPause)
      this.ui.set('combo', { joystick: false, playerBoost: 6000, ballBoost: 6000 });
    }
    // (usuario: "de rival no se siente que usa su COMBO") el que lo usa (bot o compañero), la pelota y sus efectos van SOBRE el oscurecido, y
    // suena y brilla al activarlo. Sin zoom (la cámara solo se acerca con TU COMBO)
    if (actor !== this.player) {
      this.ui.set('combo', { boosts: [[actor, 6000]], ballBoost: 6000 }); // (paso 7)
      // (cambio 938) si ya activó su COMBO antes (brillo de estrella puesto al venir la pelota), aquí solo se oscurece
      if (!this.starGlows.has(actor)) this.rivalComboCue(actor);
    }
    this.setAmbientPaused(true); // (usuario: "en APUNTA Y DESLIZA los sprites del ambiente no se frenaron")
    this.diag?.log('combo-pause-start', { ms: total, precision, ...this.comboDiagState() });
    // (02-12-2026, usuario: "no usa su nuevo sprite") RESISTENCIA: bloqueo (combo-block) durante toda la pausa y un poco después (no la guardia)
    this.comboBlockHeld = resistMine && !actor.racket && actor.ch.comboBlock(total + COMBO.resistBlockHoldMs);
    if (this.comboBlockHeld) actor.ch.setMoving(false, 0);
    // (cambio 941, usuario) RESISTENCIA del RIVAL: también su bloqueo (combo-block) toda la pausa, como el tuyo; la cámara se acerca a él y un
    // "dedo" invisible recorre su escudo encendiendo los hexágonos (como tu figura); al cerrar la vuelta, el escudo late
    const rivalResist = actor !== this.player && passive === 'resistance';
    const rivalBlock = rivalResist && !actor.racket && actor.ch.comboBlock(total); // solo la pausa: al salir, golpea
    if (rivalBlock) actor.ch.setMoving(false, 0);
    if (rivalResist && !this.doubles) {
      const cam = this.cameras.main;
      const f = this.P(actor.x, actor.y);
      const head = this.headPos(actor);
      const toZoom = cam.zoom * RIVAL_RESIST_ZOOM;
      const cx = f.x, cy = (f.y + head.y) / 2;
      pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: cx - cam.width / 2, toY: cy - cam.height / 2 };
    }
    if (resistMine) {
      this.resistAuraFx(actor); // (02-12-2026, usuario) el ESCUDO sale con la pausa del COMBO
      // (usuario: "la pelota del rival no nos llega") ya no se devuelve al borde del escudo: queda donde llegó, junto al personaje, y sale de ahí
    }
    pause.zoomPlayer = resistMine ? 1 : 0;
    // (09-12-2026, usuario) EFECTO del jugador: un acercamiento PEQUEÑO mientras carga (menos que FUERZA)
    if (passive === 'spin' && actor === this.player) pause.zoomPlayer = SPIN_COMBO_ZOOM_K;
    // (09-12-2026, usuario: "el rival se para pero su sprite sigue moviéndose") en la pausa del COMBO los demás quedan quietos de verdad: también su
    // animación (corría en el sitio). Vale para el COMBO tuyo, el del bot y el del rival online (los dos usan esta pausa)
    pause.frozen = this.everyone().filter((a) => a !== actor).flatMap((a) => spritesIn(a.ch)).filter((sp) => sp.anims?.isPlaying);
    for (const sp of pause.frozen) sp.anims.pause();
    // (cambio 903, usuario) efectos visuales de la pausa según la pasiva de quien usa el COMBO (tú, el bot o el rival online)
    // (cambio 921) + FUERZA: aura y chispas; (cambio 924) + PRECISIÓN: láseres y visor (solo con tu figura)
    if (passive === 'spin' || passive === 'agility' || passive === 'resistance' || passive === 'strength' || passive === 'precision') {
      pause.fx = new ComboPauseFx(this, passive, actor.ch, Object.values(PASSIVES).find((d) => d.id === passive)?.color ?? 0xffffff);
    }
    // (cambio 940, usuario) EFECTO del RIVAL: la curva de su tiro se dibuja hacia tu cancha (drawRivalSpin) y la cámara se acerca un poco
    const spinAim = this.rivalSpinAim;
    this.rivalSpinAim = null;
    if (passive === 'spin' && actor !== this.player && spinAim) {
      // (usuario: "cuando golpea no debe anunciar para dónde irá la pelota") ya no se dibuja su curva (rivalG): solo un ZOOM PEQUEÑO a él;
      // al golpear la cámara se aleja para ver la trayectoria (rivalSpinCamOut)
      pause.spinAim = spinAim;
      if (!this.doubles) {
        const cam = this.cameras.main;
        const head = this.headPos(actor);
        const feet = this.P(actor.x, actor.y);
        const pts = [feet, head, { x: feet.x - 140, y: feet.y }, { x: feet.x + 140, y: head.y - 60 }];
        const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
        const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
        const toZoom = clamp(Math.min(cam.width / (maxX - minX + 160), cam.height / (maxY - minY + 220)), cam.zoom, cam.zoom * RIVAL_SPIN_ZOOM);
        pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: (minX + maxX) / 2 - cam.width / 2, toY: (minY + maxY) / 2 - cam.height / 2 };
      }
    }
    if (passive === 'spin') {
      // (usuario) EFECTO: el sonido de CARGANDO mientras dura la figura; al golpear (fin de la pausa) se corta
      const charge = this.cache.audio.exists('cargando') ? this.sound.add('cargando', { volume: 0.6 }) : null;
      charge?.play();
      pause.cleanup = () => {
        charge?.stop();
        charge?.destroy();
      };
    }
    if (passive === 'strength') {
      const fxEnd = this.strengthChargeFx(actor, total);
      // (cambio 906, usuario: "el sonido del cargando no se para al golpear") el sonido es de esta pausa: se corta al terminar (al golpear)
      const charge = this.cache.audio.exists('cargando') ? this.sound.add('cargando', { volume: 0.6 }) : null;
      charge?.play();
      pause.cleanup = () => {
        fxEnd();
        charge?.stop();
        charge?.destroy();
      };
      this.strengthBallAhead(actor);
      // (02-12-2026, usuario) se acerca un poco (menos que RESISTENCIA). Antes la línea de RESISTENCIA lo pisaba con 0 (no se acercaba)
      if (actor === this.player) pause.zoomPlayer = STRENGTH_COMBO.zoomK;
    }
    if (ready && !this.comboBlockHeld && !rivalBlock) {
      const held = precision ? actor.ch.holdComboCharge('precision')
        : passive === 'strength' || passive === 'spin' ? actor.ch.holdComboCharge(passive) : false;
      if (!held) actor.ch.setReady(true);
    }
    if (precision) {
      const targets = precisionTargets(actor.dir > 0 ? 1 : -1, COURT);
      const center = { x: (targets[0].x + targets[2].x) / 2, y: (targets[0].y + targets[1].y) / 2 };
      let selected: number | null = null;
      if (actor !== this.player) {
        const defender = actor.dir > 0 ? this.bot : this.player;
        const distance = ({ x, y }: PrecisionTarget) => Phaser.Math.Distance.Squared(x, y, defender.x, defender.y);
        selected = targets.reduce((best, target, i) => distance(target) > distance(targets[best]) ? i : best, defender.y > LAT_C ? 0 : 1);
      }
      // (05-12-2026, usuario) la mira y los cuadros los ve SOLO el que usa el COMBO: si lo usa un bot (rival o compañero) no se dibujan;
      // se sigue viendo la pausa y el oscurecido mientras decide
      // (cambio 903, usuario) TU COMBO de PRECISIÓN con figura: la mira sale primero sobre la PELOTA (al completar la figura viaja al objetivo)
      const startOnBall = actor === this.player && !!this.comboArmed;
      const cursor = startOnBall ? this.P(this.ball.s.x, this.ball.s.y, this.ball.s.z) : this.P(center.x, center.y);
      pause.aim = { targets, center, selected, tapped: false, cursor, graphics: this.add.graphics().setDepth(5604).setVisible(actor === this.player) };
      if (actor === this.player) {
        // (02-12-2026, usuario: "zoom solo al jugador en la zona del rival") encuadra los 4 cuadros (con margen) en la pantalla
        const cam = this.cameras.main;
        const pts = targets.map((t) => this.P(t.x, t.y));
        const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
        const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
        const toZoom = clamp(Math.min(cam.width / (maxX - minX + 220), cam.height / (maxY - minY + 260)), cam.zoom, cam.zoom * COMBO.precisionZoomMax);
        pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: (minX + maxX) / 2 - cam.width / 2, toY: (minY + maxY) / 2 - cam.height / 2 };
      }
      if (actor === this.player) this.drawPrecisionAim(pause.aim, pause.remaining, pause.total);
      // (cambio 939, usuario) PRECISIÓN del RIVAL: la cámara se acerca un poco encuadrando al rival y tu cancha; la mira la dibuja drawRivalAim
      if (actor !== this.player && !this.doubles) {
        const cam = this.cameras.main;
        const pts = [...targets.map((t) => this.P(t.x, t.y)), this.P(actor.x, actor.y), this.headPos(actor)];
        const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
        const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
        const toZoom = clamp(Math.min(cam.width / (maxX - minX + 160), cam.height / (maxY - minY + 200)), cam.zoom, cam.zoom * RIVAL_PRECISION_ZOOM);
        pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: (minX + maxX) / 2 - cam.width / 2, toY: (minY + maxY) / 2 - cam.height / 2 };
      }
    }
    if (actor === this.player && this.comboArmed) {
      this.createComboGesture(pause, this.comboArmed);
      // (cambio 897, usuario) mientras deslizas la figura: sin marcador y sin el botón de cambiar personaje (pruebas del nivel 9)
      // (14-12-2026) el marcador se va SUAVE con la pantalla dividida (apocHideUi)
      // (cambio 908, usuario: "en la nieve hay un fondo detrás de DESLIZA LA FIGURA") sin la franja de los controles: con el zoom de la pausa la
      // cancha ocupa toda la pantalla y se ve oscurecida pareja hasta abajo (la franja, aun oscurecida, se veía como un recuadro)
      this.ui.set('comboGesture', { tests: false, backdrop: false }); // (paso 7, C)
      this.tickGuideUiDim(false);
      if (pause.aim) this.drawPrecisionAim(pause.aim, pause.remaining, pause.total, true); // (cambio 903) solo la mira, sobre la pelota
      // El zoom es local: solo se aplica a la cámara de quien ejecuta el combo, nunca se transmite al rival.
      const cam = this.cameras.main;
      const pts = pause.gesture?.targets.map((t) => this.P(t.x, t.y)) ?? [];
      const minX = pts.length ? Math.min(...pts.map((q) => q.x)) : cam.width * 0.65;
      const maxX = pts.length ? Math.max(...pts.map((q) => q.x)) : cam.width * 0.95;
      const minY = pts.length ? Math.min(...pts.map((q) => q.y)) : cam.height * 0.2;
      const maxY = pts.length ? Math.max(...pts.map((q) => q.y)) : cam.height * 0.8;
      // (cambio 896, usuario) nivel 9, P1: un poco menos de zoom (se ve más el lado del rival, donde están las figuras)
      // (cambio 904, usuario) PRECISIÓN más cerca: sus 4 cuadrados se chocaban (con más zoom quedan más separados en pantalla)
      // (cambio 909, usuario: "siguen chocando los cuadrados") en el tutorial PRECISIÓN encuadra los 4 cuadros con menos margen (antes 220 / 260:
      // el margen, no el tope, era lo que frenaba el zoom) y tope 2,4
      const tightPrecision = this.tut.comboLesson() && this.comboArmed === 'precision';
      // (usuario) PRECISIÓN: un poco menos de zoom (tope 2,1 y algo más de margen; antes 2,4 / 90 / 130)
      const zoomMax = this.tut.comboLesson() ? (tightPrecision ? 2.1 : 1.3) : 1.7;
      const padX = tightPrecision ? 130 : 220;
      const padY = tightPrecision ? 170 : 260;
      const toZoom = clamp(Math.min(cam.width / (maxX - minX + padX), cam.height / (maxY - minY + padY)), cam.zoom, cam.zoom * zoomMax);
      // (usuario) PRECISIÓN: la vista más abajo (un 15 % menos del ambiente de arriba y un 15 % más de abajo)
      const lower = this.comboArmed === 'precision' ? (cam.height * PRECISION_CAM_DOWN) / toZoom : 0;
      pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: (minX + maxX) / 2 - cam.width / 2, toY: (minY + maxY) / 2 - cam.height / 2 + lower };
      // (cambio 949, usuario) y la pantalla se DIVIDE: figuras arriba, tu personaje de cerca abajo (solo tu COMBO; el del rival, como siempre)
      // (14-12-2026, usuario: "en RESISTENCIA no es necesario dividir la pantalla") RESISTENCIA: sin dividir, solo el acercamiento al que se
      // defiende (pause.cam sobre el aro del escudo); la interfaz igual se va y vuelve SUAVE
      if (pause.gesture?.kind === 'resistance') {
        this.apocHideUi(true, COMBO_SPLIT.uiFadeMs);
        pause.uiHidden = true;
      } else if (pause.gesture) this.startComboSplit(pause);
    }
    const tag = this.net2Tag(actor);
    // (09-12-2026, log online) la pausa real (3 s con el gesto) viaja con el aviso: antes el rival la suponía de 0,75 s (AGILIDAD) y la pelota seguía rodando en su pantalla mientras aquí estaba congelada
    if (tag) this.net?.sendAction('combo-pause', { ...tag, ms: Math.round(total) });
    this.ball.render(0);
    return pause;
  }

  /** (cambio 949) zoom con el que las figuras del gesto pasan de px de pantalla a mundo: con la pantalla dividida, figK veces más grandes */
  private gestureZoom() {
    const z = this.cameras.main.zoom;
    const sp = this.comboPause?.split;
    return sp ? z / sp.figK : z;
  }

  /**
   * (cambio 949, usuario) TU COMBO con figura: la pantalla se DIVIDE con una línea horizontal. Arriba (COMBO_SPLIT.topFrac del alto visible
   * real) la cámara principal: la mitad RIVAL de la cancha con las figuras encima, más grandes (cambio 950: todas las pasivas, como PRECISIÓN;
   * solo RESISTENCIA, cuyo aro va sobre tu escudo, lleva el fondo oscuro con degradado de su color). Abajo, una 2.ª cámara sobre tu personaje de cuerpo entero,
   * con su animación del COMBO y los efectos de su pasiva (comboPauseFx); no dibuja la interfaz ni lo del panel de arriba, y tapa la parte de
   * abajo de la principal (que sigue con toda la pantalla: al salir, el panel se funde y debajo queda la vista normal). Solo se ve así: el dedo
   * sigue pasando por getWorldPoint de la cámara principal, con las figuras donde se ven, y la lógica y los tiempos son los de siempre.
   */
  private startComboSplit(pause: NonNullable<MatchScene['comboPause']>) {
    const gesture = pause.gesture;
    if (!gesture || pause.split) return;
    const cam = this.cameras.main;
    pause.cam ??= { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom: cam.zoom, toX: cam.scrollX, toY: cam.scrollY };
    const c = pause.cam;
    const W = this.scale.width;
    const H = this.scale.height;
    const topH = H * COMBO_SPLIT.topFrac;
    const tutorial = this.tut.comboLesson();
    const figK = tutorial ? COMBO_SPLIT.figKTutorial : COMBO_SPLIT.figK;
    const color = Object.values(PASSIVES).find((d) => d.id === gesture.kind)?.color ?? 0xffd23f;
    // encuadre del panel de arriba: los centros de las figuras (mundo) y su tamaño en pantalla (px, ya agrandado)
    const figs = this.gestureFigs(gesture);
    let ex = 0;
    let ey = 0;
    for (const f of figs) for (const d of f.layout.dots) {
      ex = Math.max(ex, Math.abs(d.x) + f.layout.r);
      ey = Math.max(ey, Math.abs(d.y) + f.layout.r);
    }
    ex *= figK;
    ey *= figK;
    const pts = figs.map((f) => ({ x: f.cx, y: f.cy }));
    // (14-12-2026, usuario: "donde van las figuras no tiene fondo: debe salir la cancha del rival") TODAS las pasivas (menos RESISTENCIA, cuyo
    // aro va sobre tu escudo) muestran arriba la mitad RIVAL de la cancha con las figuras encima, como PRECISIÓN; sin el fondo oscuro
    const courtView = gesture.kind !== 'resistance';
    if (courtView) {
      // la mini vista: toda la mitad rival (las figuras van sobre ella)
      const far = NET_X + (COURT.right - NET_X) * (this.player.dir > 0 ? 1 : -1);
      // (14-12-2026, usuario: "la cancha del rival sigue lejos, que se vea más encima") solo las esquinas del FONDO rival (antes también las
      // de la red): el encuadre se ciñe a las figuras y al fondo y la cámara se acerca más
      for (const [x, y] of [[far, COURT.top], [far, COURT.bottom]] as const) pts.push(this.P(x, y));
    }
    const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
    const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
    const padX = 30;
    const padTop = tutorial ? 160 : 44; // el tutorial pone arriba su título
    const padBot = 34;
    const availW = Math.max(40, W - 2 * padX - 2 * ex);
    const availH = Math.max(40, topH - padTop - padBot - 2 * ey);
    let zoom = Math.min(maxX - minX > 1 ? availW / (maxX - minX) : Infinity, maxY - minY > 1 ? availH / (maxY - minY) : Infinity);
    let cx = (minX + maxX) / 2;
    let cy = (minY + maxY) / 2;
    if (gesture.kind === 'resistance') {
      // el aro va sobre el escudo (mundo): que ocupe ~2/3 del panel; centrado en el escudo o, si aún no está, en el cuerpo
      const sh = pause.fx?.shield ?? (this.resistAura ? { cx: this.resistAura.bubble.x, cy: this.resistAura.bubble.y, r: this.resistAura.r } : null);
      const head = this.headPos(this.player);
      const feet = this.P(this.player.x, this.player.y);
      const R = sh?.r ?? Math.max(60, (feet.y - head.y) * 0.7);
      zoom = (0.34 * Math.min(W - 2 * padX, topH - padTop - padBot)) / R;
      cx = sh?.cx ?? feet.x;
      cy = sh?.cy ?? (feet.y + head.y) / 2;
    }
    if (!Number.isFinite(zoom)) zoom = c.zoom * 1.4;
    if (courtView) zoom *= COMBO_SPLIT.topCloser; // (14-12-2026) un poco más cerca todavía
    zoom = clamp(zoom, c.zoom * 0.6, c.zoom * COMBO_SPLIT.topZoomMax);
    // (14-12-2026, usuario: "la figura de la izquierda queda un poco fuera") que las figuras ENTREN siempre a lo ancho (con su tamaño)
    if (gesture.kind !== 'resistance' && figs.length) {
      const far2 = Math.max(...figs.map((f) => Math.abs(f.cx - cx)));
      if (far2 > 1) zoom = Math.min(zoom, Math.max(c.zoom * 0.6, (W / 2 - padX - ex) / far2));
    }
    // la cámara principal sigue con TODA la pantalla (el panel de abajo la tapa): su centro se baja para que el bloque de figuras quede al
    // medio del espacio libre del panel de arriba (entre el título, si hay, y la línea)
    cy += (H / 2 - (padTop + topH - padBot) / 2) / zoom;
    // panel de abajo: 2.ª cámara (de mundo, se dibuja antes de la de interfaz), opaca: tapa la parte de abajo de la principal. Entra y sale
    // fundiéndose (alfa), así al salir aparece debajo la vista normal
    const cam2 = this.cameras.add(0, Math.round(topH), W, H - Math.round(topH), false, 'combo-split');
    cam2.setAlpha(0).setVisible(false);
    let bg: Phaser.GameObjects.Image | undefined;
    // con la cancha a la vista, el oscurecido de la pausa más suave (0,62 la dejaba casi negra en el panel)
    if (courtView) pause.dim.setFillStyle(0x020817, 0.36);
    if (!courtView) {
      // fondo oscuro con un degradado suave del color de la pasiva (horneado: un Graphics fijo no se deja por cuadro)
      const key = `combo-split-bg-${color.toString(16)}`;
      const base = 0x04070f;
      const mix = (a: number, b: number, k: number) => {
        const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
        return (ch(16) << 16) | (ch(8) << 8) | ch(0);
      };
      bg = bakedImage(this, key, 64, 256, (g) => {
        for (let i = 0; i < 32; i++) {
          const k = i / 31;
          g.fillStyle(mix(base, color, 0.08 + 0.3 * k * k), 1).fillRect(-32, -128 + i * 8, 64, 9);
        }
      }, 1).setDepth(COMBO_SPLIT.bgDepth).setAlpha(0);
    }
    // la LÍNEA (interfaz: sin zoom): borde oscuro, brillo del color (ADD), núcleo y el destello que la recorre
    const ADD = Phaser.BlendModes.ADD;
    // (14-12-2026, usuario: "la línea más bonita, con el brillo del COMBO, que se note que partimos la cámara") borde oscuro, brillo del color
    // de la pasiva y, encima, tramos con el ARCOÍRIS que corre de la estrella del COMBO (brillo ancho y núcleo), un hilo blanco, un brillo que la
    // recorre una y otra vez y chispas que saltan de ella (tickComboSplit)
    const line = [
      this.add.rectangle(W / 2, H, W, 16, 0x000000, 0.85),
      this.add.rectangle(W / 2, H, W, 40, color, 0.22).setBlendMode(ADD),
      this.add.rectangle(W / 2, H, W, 2, 0xffffff, 0.95).setBlendMode(ADD),
    ];
    for (const r of line) r.setScrollFactor(0).setDepth(6075).setScale(0, 1);
    const NSEG = 24;
    const segW = W / NSEG;
    const segs = Array.from({ length: NSEG }, (_, i) => ({
      glow: this.add.rectangle(segW * (i + 0.5), H, segW + 1, 22, 0xffffff, 0.45).setBlendMode(ADD).setScrollFactor(0).setDepth(6075.1),
      core: this.add.rectangle(segW * (i + 0.5), H, segW + 1, 6, 0xffffff, 1).setBlendMode(ADD).setScrollFactor(0).setDepth(6075.2),
    }));
    const flash = this.add.ellipse(0, H, 170, 38, 0xffffff, 0.95).setBlendMode(ADD).setScrollFactor(0).setDepth(6076);
    const shine = this.add.ellipse(0, H, 120, 20, 0xffffff, 0.8).setBlendMode(ADD).setScrollFactor(0).setDepth(6076).setVisible(false);
    // (14-12-2026, usuario) mientras dura: sin emotes, botones, joystick ni marcador; se van y vuelven SUAVE (endComboSplit)
    this.apocHideUi(true, COMBO_SPLIT.uiFadeMs);
    // la 2.ª cámara no dibuja lo del panel de arriba: fondo, figuras, manos y la mira
    const unregister = addWorldCamera(this, cam2, (o) => o === bg || o === gesture.graphics || o === gesture.hand || !!gesture.tapHands?.includes(o as Phaser.GameObjects.Image) || o === pause.aim?.graphics);
    pause.split = { figK, zoom, cx, cy, cam2, unregister, bg, line, flash, segs, shine, nextSpark: 0 };
    // (14-12-2026, usuario: "en la pantalla de arriba sale el personaje") arriba solo la cancha rival y las figuras: la cámara principal no
    // dibuja a tu personaje ni lo que va pegado a él (brillo de estrella, aura, escudo, estelas: marcados 'starOf'); abajo sí se ve
    const me = this.player.ch;
    setMainHide(this, (o) => o === me || (o as Phaser.GameObjects.GameObject & { data?: Phaser.Data.DataManager | null }).data?.values?.starOf === me);
    // el título del tutorial ya salió (createComboGesture): arriba del panel
    if (this.comboGestureTitle?.active) this.comboGestureTitle.setY(COMBO_SPLIT.titleY(H) - 28);
    this.comboGestureSub?.setY(COMBO_SPLIT.titleY(H) + 26);
    this.tickComboSplit(pause, pause.remaining);
  }

  /** (cambio 949) un cuadro de la pantalla dividida: entra con la línea (lineMs) y sale en COMBO.gestureZoomTransitionMs (la línea se recoge al centro) */
  private tickComboSplit(pause: NonNullable<MatchScene['comboPause']>, remaining: number) {
    const sp = pause.split;
    const c = pause.cam;
    if (!sp || !c) return;
    const cam = this.cameras.main;
    const W = this.scale.width;
    const H = this.scale.height;
    const T = COMBO.gestureZoomTransitionMs;
    const L = COMBO_SPLIT.lineMs;
    const sm = (v: number) => {
      const u = clamp(v, 0, 1);
      return u * u * (3 - 2 * u);
    };
    const el = pause.total - pause.remaining;
    const left = Math.max(0, remaining);
    // (14-12-2026, usuario) ENTRADA: la línea crece de DERECHA a IZQUIERDA mientras las DOS mitades se acercan (la de arriba a las figuras, la de
    // abajo a tu personaje) con la misma transición; SALIDA: las dos se alejan a la vez y la línea se recoge al centro, así al terminar la
    // pantalla ya está normal. Las dos usan COMBO.gestureZoomTransitionMs
    // (14-12-2026, usuario) SALIDA: las dos mitades vuelven al DOBLE de rápido (en la 1.ª mitad de la salida) y recién con el zoom completo se
    // recoge la línea (en la 2.ª mitad, LO)
    const LO = T / 2;
    const kIn = sm(el / T);
    const kOut = sm((left - LO) / (T - LO));
    const k = Math.min(kIn, kOut);
    void L;
    const vh = Math.round(H * COMBO_SPLIT.topFrac); // alto visible real (EXPAND: scale.height)
    // arriba: la cámara principal (toda la pantalla; el centro pasa del de antes al de las figuras)
    const z = c.zoom + (sp.zoom - c.zoom) * k;
    const x0 = c.x + W / 2;
    const y0 = c.y + H / 2;
    const mx = x0 + (sp.cx - x0) * k;
    const my = y0 + (sp.cy - y0) * k;
    cam.setZoom(z).centerOn(mx, my);
    sp.bg?.setPosition(mx, my).setDisplaySize(W / z + 8, H / z + 8).setAlpha(k);
    // abajo: empieza mostrando LO MISMO que la principal en esa franja (sin corte) y se acerca a tu personaje, de cuerpo entero y centrado
    const bh = H - vh;
    const a = pause.actor;
    const feet = this.P(a.x, a.y);
    const head = this.headPos(a);
    const body = Math.max(80, feet.y - head.y);
    const z2 = Math.min(c.zoom * COMBO_SPLIT.botZoomK, (bh * 0.7) / (body * 1.3));
    const by0 = y0 + (vh + bh / 2 - H / 2) / c.zoom; // centro (mundo) de esa franja con la cámara de antes
    // (14-12-2026, usuario: "en AGILIDAD el zoom no sigue bien al personaje") se sigue lo que SE VE del personaje (sus sprites: la estirada o el
    // salto lo mueven sin cambiar su x / y), suavizado para que no salte
    let tx = feet.x;
    let bty = (feet.y + head.y) / 2 - body * 0.06;
    const vis = spritesIn(a.ch).filter((o) => o.visible && o.frame);
    if (vis.length) {
      const bb = vis[0].getBounds();
      for (let i = 1; i < vis.length; i++) Phaser.Geom.Rectangle.Union(bb, vis[i].getBounds(), bb);
      if (bb.width > 4 && bb.height > 4) {
        tx = bb.centerX;
        bty = bb.centerY;
      }
    }
    sp.follow ??= { x: tx, y: bty };
    sp.follow.x += (tx - sp.follow.x) * 0.6;
    sp.follow.y += (bty - sp.follow.y) * 0.6;
    sp.cam2.setViewport(0, vh, W, bh).setVisible(true).setAlpha(1);
    sp.cam2.backgroundColor.setTo(3, 6, 15, 255);
    sp.cam2.transparent = false;
    // (14-12-2026, usuario: "en AGILIDAD la mitad de abajo no está centrada, se queda atrás") centrada en el personaje DESDE EL PRINCIPIO
    // (solo el zoom hace la transición), así su movimiento no se sale de cuadro
    void by0;
    sp.cam2.setZoom(c.zoom + (z2 - c.zoom) * k).centerOn(sp.follow.x, sp.follow.y);
    // la línea: entra de DERECHA a IZQUIERDA (con su destello en la punta) y al salir se recoge hacia el centro
    const sweep = kIn;
    // (14-12-2026, usuario) la línea no se recoge hasta los ÚLTIMOS 0,5 s (COMBO_SPLIT.lineOutMs) antes de que la pantalla quede normal
    const shut = left < LO ? 1 - sm(left / LO) : 0;
    const len = W * sweep * (1 - shut);
    const lx = shut > 0 ? W / 2 : W - len / 2;    const now = this.time.now;
    const pulse = 0.85 + 0.15 * Math.sin(now / 90);
    sp.line.forEach((r, i) => r.setPosition(lx, vh).setScale(len / Math.max(1, r.width), 1).setAlpha(i === 1 ? 0.28 * pulse : i === 0 ? 0.85 : 0.95).setVisible(len > 1));
    // tramos con el arcoíris de la estrella (corre a lo largo de la línea); solo los que caen dentro de lo que ya está dibujado
    const lx0 = lx - len / 2;
    const lx1 = lx + len / 2;
    sp.segs.forEach(({ glow, core }, i) => {
      const on = len > 1 && glow.x >= lx0 - glow.width / 2 && glow.x <= lx1 + glow.width / 2;
      glow.setY(vh).setVisible(on).setFillStyle(starHue(now, i * 6, 0.6), 0.42 * pulse);
      core.setY(vh).setVisible(on).setFillStyle(starHue(now, i * 6 + 3, 0.72), 1);
    });
    // el brillo blanco que la recorre (una pasada cada 1,1 s) cuando ya está entera
    const full = len >= W - 1 && shut === 0;
    sp.shine.setVisible(full).setPosition(((now % 1100) / 1100) * (W + 240) - 120, vh).setAlpha(0.75 * pulse);
    // chispas de colores que saltan de la línea
    if (full && now >= sp.nextSpark) {
      sp.nextSpark = now + 55;
      const sx2 = Math.random() * W;
      const st = this.add.star(sx2, vh, 4, 2, 6, starHue(now, Math.random() * 60, 0.75), 1).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0).setDepth(6077);
      this.tweens.add({ targets: st, y: vh + (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 26), x: sx2 + (Math.random() - 0.5) * 30, angle: 180, alpha: 0, scale: 0.4, duration: 420 + Math.random() * 260, onComplete: () => st.destroy() });
    }
    const fa = el < T * 1.15 ? 1 - Math.max(0, el - T) / (T * 0.15) : 0;
    sp.flash.setPosition(Math.max(0, W - W * sweep), vh).setAlpha(0.95 * fa).setVisible(fa > 0);
  }

  /** (cambio 949) quita la pantalla dividida (clearComboPause devuelve luego el zoom y la posición de la cámara principal) */
  private endComboSplit(pause: NonNullable<MatchScene['comboPause']>) {
    const sp = pause.split;
    if (!sp) return;
    pause.split = undefined;
    sp.unregister();
    setMainHide(this, null); // (14-12-2026) la cámara principal vuelve a dibujar a tu personaje
    this.cameras.remove(sp.cam2);
    sp.bg?.destroy();
    for (const r of sp.line) r.destroy();
    for (const q of sp.segs) {
      q.glow.destroy();
      q.core.destroy();
    }
    sp.shine.destroy();
    sp.flash.destroy();
    this.apocHideUi(false, COMBO_SPLIT.uiFadeMs); // (14-12-2026) vuelven SUAVE emotes, botones, joystick y marcador
  }

  private clearComboPause(releaseCharge = true) {
    const pause = this.comboPause;
    this.comboPause = null;
    if (pause) this.diag?.log('combo-pause-end', { elapsed: pause.total - pause.remaining, ...this.comboDiagState() });
    pause?.cleanup?.();
    pause?.rivalG?.destroy(); // (cambio 940)
    if (releaseCharge) {
      this.comboBlockHeld = false; // pausa cortada (fin de punto…): sin golpe que bloquear
      if (pause?.zoomPlayer) this.resistShieldClear();
    }
    if (pause?.split) this.endComboSplit(pause); // (cambio 949) sin el panel de abajo ni la línea
    if (pause?.uiHidden) this.apocHideUi(false, COMBO_SPLIT.uiFadeMs); // (14-12-2026) RESISTENCIA sin dividir: vuelve la interfaz
    if (pause?.cam) this.cameras.main.setZoom(pause.cam.zoom).setScroll(pause.cam.x, pause.cam.y); // la cámara vuelve a como estaba
    // (paso 7) el realce de la pausa (tuya o del rival) se suelta: queda el que sigan pidiendo otros (oscurecido del tutorial, TIEMPO LENTO…);
    // antes se guardaba y se devolvía (cambio 896: sin realce si ese oscurecido ya se había apagado), ahora sale solo de la regla del máximo
    // (paso 7, B) también el joystick: vuelve si nadie más lo oculta (la guía del nivel 9, el duelo…); DEFENSIVO y ESPECIAL no los ocultaba
    this.ui.release('combo');
    if (pause) this.setAmbientPaused(false); // (las pausas del tutorial lo vuelven a parar en su cuadro si siguen)
    pause?.dim.destroy();
    pause?.fx?.destroy();
    pause?.aim?.graphics.destroy();
    pause?.gesture?.graphics.destroy();
    pause?.gesture?.hand?.destroy();
    for (const hd of pause?.gesture?.tapHands ?? []) hd.destroy();
    if (pause?.gesture) {
      // (cambio 897) vuelven el botón de cambiar personaje y la franja (paso 7, C: el marcador lo compone el árbitro)
      this.ui.release('comboGesture');
      this.tickGuideUiDim(!!this.guideDim?.visible);
    }
    this.hideComboGestureTutorial();
    for (const sp of pause?.frozen ?? []) if (sp.active && sp.anims?.isPaused) sp.anims.resume();
    if (releaseCharge) pause?.actor.ch.releaseComboCharge();
  }

  private tapPrecisionTarget(pointer: Phaser.Input.Pointer) {
    const pause = this.comboPause;
    const aim = pause?.aim;
    if (!aim || pause.actor !== this.player || this.paused) return;
    const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    let closest = (48 / this.cameras.main.zoom) ** 2; // (02-12-2026) cuadros más grandes: más margen al tocar
    aim.targets.forEach((target, i) => {
      const center = this.P(target.x, target.y);
      const dist = Phaser.Math.Distance.Squared(center.x, center.y, p.x, p.y);
      if (dist >= closest) return;
      closest = dist;
      aim.selected = i;
      aim.tapped = true;
    });
  }

  private createComboGesture(pause: NonNullable<MatchScene['comboPause']>, kind: ComboKind) {
    const dir = this.player.dir > 0 ? 1 : -1;
    const deep = COURT.left + (COURT.right - COURT.left) * 0.77;
    const mid = COURT.left + (COURT.right - COURT.left) * 0.64;
    const y0 = COURT.top + 38;
    const y2 = COURT.bottom - 38;
    const tutorialAgility = kind === 'agility' && this.tut.comboLesson();
    // (cambio 896, usuario) nivel 9, P1: las figuras en el lado del RIVAL (antes en tu T, en tu lado)
    // (usuario) los rayos un poco más arriba (0,6 de la cancha rival, antes 0,52) y más separados (±160, antes ±125)
    const agilityX = NET_X + (COURT.right - NET_X) * 0.6;
    // PRECISIÓN: dos X en las esquinas del fondo rival. Las cuatro zonas siguen existiendo en la mira normal;
    // el gesto del combo ofrece las dos esquinas de fondo, separadas y con espacio para recorrer cada X.
    // (cambio 916, usuario) PRECISIÓN según dónde usas el COMBO: entre la red y tu T (pasada la línea de saque) -> las 2 X en los extremos de la
    // LÍNEA DE SAQUE rival; detrás de la T (hacia el fondo) -> en las esquinas del FONDO, como antes
    const nearNet = Math.abs(this.player.x - NET_X) < (NET_X - COURT.left) * 0.538;
    // (usuario) el círculo del medio de cada X va JUSTO en la esquina de la cancha del 1v1 (línea de fondo o de saque con la lateral); la
    // pelota va al cuadro de la mira de esa X (aimIdx), dentro de la cancha
    const rivalSide = (COURT.right - NET_X) * dir;
    const cornerX = nearNet ? NET_X + rivalSide * 0.538 : NET_X + rivalSide;
    const precisionAimIdx = nearNet ? [2, 3] : [0, 1];
    // (usuario) EFECTO: las flechas más separadas
    const spinY0 = COURT.top + 12;
    const spinY2 = COURT.bottom - 12;
    const targets = kind === 'precision' ? [{ x: cornerX, y: COURT.top }, { x: cornerX, y: COURT.bottom }] : kind === 'spin'
      ? [{ x: deep, y: spinY0 }, { x: deep, y: spinY2 }]
      : kind === 'strength'
        ? [{ x: mid, y: y0 }, { x: mid, y: y2 }] // (cambio 914, usuario) DOS flechas (antes 3 V invertidas: arriba, centro y abajo)
        : kind === 'agility'
          ? (tutorialAgility ? [{ x: agilityX, y: LAT_C - 160 }, { x: agilityX, y: LAT_C + 160 }] : [{ x: mid, y: y0 }, { x: mid, y: y2 }])
          : [{ x: this.player.x, y: this.player.y }];
    pause.gesture = {
      kind,
      targets,
      ...(kind === 'precision' ? { aimIdx: precisionAimIdx } : {}),
      // (cambio 910, usuario) PRECISIÓN con X y EFECTO con cuadrado (antes al revés); dos X en las esquinas del fondo rival
      // (cambio 915, usuario) EFECTO: 2 FLECHAS CURVAS que se abren hacia tu lado: ')' si tu personaje está a la derecha, '(' a la izquierda
      // (usuario) EFECTO desde el medio (cerca del centro de la T): la de la derecha ')' y la de la izquierda '(' (cada una abre hacia su lado)
      // (usuario) EFECTO: siempre la de tu izquierda '(' y la de tu derecha ')', como la curva del golpe
      // (10-12-2026, usuario) PRECISIÓN: un CÍRCULO (un deslizamiento, se juzga al dar la vuelta) y una X (dos deslizamientos). Antes la lista de
      // PRECISIÓN había quedado dentro de un comentario: la 2.ª figura no tenía forma (se dibujaba como X por defecto) y se cerraba con el 1.er desliz
      shapes: this.comboGestureShapes(kind),
      selected: null,
      completed: false,
      drawing: false,
      points: [],
      graphics: this.add.graphics().setDepth(GESTURE_DEPTH),
      createdAt: this.time.now,
      eaten: new Map(),
      passes: new Map(),
      strokeHits: new Set(),
      oldStrokes: [],
    };
    loadGuideHand(this);
    // (cambio 899) la instrucción, desde que sale la figura (antes se llamaba desde el TIEMPO LENTO y casi nunca salía)
    if (this.tut.comboLesson()) this.showComboGestureTutorial();
    this.drawComboGesture(pause.gesture);
  }

  /**
   * Figuras del gesto del COMBO (solo el usuario: el bot y el rival online no dibujan figuras).
   * (12-12-2026, usuario: "como PRECISIÓN, dos figuras distintas en los demás, y que varíen para que no sepan qué figura toca") FUERZA, AGILIDAD
   * y PRECISIÓN sacan 2 figuras DISTINTAS al azar en cada COMBO. PRECISIÓN solo de las compactas (van en las esquinas de la cancha; el rayo y la
   * flecha son altos y se saldrían). EFECTO sigue con sus dos flechas curvas '(' y ')' (indican hacia dónde curva el golpe) y RESISTENCIA con
   * el aro del escudo alrededor del personaje. En el tutorial (nivel 9) las figuras de siempre, las que enseña.
   */
  private comboGestureShapes(kind: ComboKind): GestureShape[] {
    if (kind !== 'precision' && kind !== 'strength' && kind !== 'agility' && kind !== 'spin') return ['circle'];
    // (14-12-2026, usuario: "sigue saliendo AGILIDAD con 2 rayos") la misma regla también en el tutorial (antes, 2 rayos / 2 flechas fijas)
    // (14-12-2026, usuario) cada pasiva tiene SU figura y SIEMPRE sale una: AGILIDAD el rayo, PRECISIÓN la X, FUERZA la flecha, EFECTO la flecha
    // curva. La otra varía (nunca la misma) y la propia cae al azar en uno de los dos lugares (los lugares no cambian). EFECTO: su flecha curva
    // abre hacia el lado de su lugar ('(' a tu izquierda, ')' a tu derecha), como el golpe
    const own: Record<'precision' | 'strength' | 'agility' | 'spin', GestureShape> = { agility: 'bolt', precision: 'x', strength: 'arrow', spin: 'curveL' };
    const others: Record<'precision' | 'strength' | 'agility' | 'spin', GestureShape[]> = {
      agility: ['x', 'square', 'circle'],
      precision: ['circle', 'square', 'triangle', 'v'], // compactas: van en las esquinas de la cancha
      strength: ['x', 'circle', 'square', 'triangle', 'v', 'bolt'],
      spin: ['x', 'circle', 'square', 'triangle', 'v'],
    };
    const other = Phaser.Utils.Array.GetRandom(others[kind]);
    const ownAt = Math.random() < 0.5 ? 0 : 1;
    const mine: GestureShape = kind === 'spin' ? (ownAt === 0 ? 'curveL' : 'curveR') : own[kind];
    return ownAt === 0 ? [mine, other] : [other, mine];
  }

  private showComboGestureTutorial() {
    if (this.comboGestureTitle?.active) return; // (cambio 895) se llama en cada cuadro de la pausa: una sola vez
    const W = this.scale.width, H = this.scale.height;
    // (cambio 899, usuario) título amarillo "DESLIZA LA FIGURA"; debajo, qué pasa al completarla
    // (cambio 900, usuario: "está un poco abajo") al medio de la franja de los controles, que se oscurece (tickGuideUiDim)
    // (cambio 904, usuario) más grande; PRECISIÓN un poco más arriba; FUERZA y EFECTO, ARRIBA DEL RIVAL (abajo tapaba a tu personaje):
    // placeComboGestureText los sigue en cada cuadro
    const kind = this.comboPause?.gesture?.kind;
    // (cambio 949) con la pantalla dividida, arriba del panel de las figuras (startComboSplit les deja ese espacio)
    // (14-12-2026, usuario) un 5 % más abajo (COMBO_SPLIT.titleY)
    const midY = this.comboPause?.split ? COMBO_SPLIT.titleY(H) : H - Math.min(360, H * 0.3) / 2 - (kind === 'precision' ? 46 : 0);
    this.comboGestureTitle = this.add.text(W / 2, midY - 28, '¡APUNTA Y DESLIZA!', { ...textStyle(54, '#ffd23f'), align: 'center', stroke: '#2a1600', strokeThickness: 9 }).setOrigin(0.5).setScrollFactor(0).setDepth(6070);
    this.comboGestureSub = this.add.text(W / 2, midY + 26, 'COMPLETA LA FIGURA', { ...textStyle(32, '#ffffff'), align: 'center', stroke: '#071332', strokeThickness: 7 }).setOrigin(0.5).setScrollFactor(0).setDepth(6070);
    this.placeComboGestureText();
    // (cambio 895) la mano ya no va al centro de la pantalla: recorre la figura misma (drawComboGesture)
  }
  /** (cambio 904) FUERZA y EFECTO: la instrucción sobre la cabeza del rival (en pantalla, con el zoom de la pausa) */
  private placeComboGestureText() {
    const kind = this.comboPause?.gesture?.kind;
    if (!this.comboGestureTitle?.active || !this.comboGestureSub || (kind !== 'strength' && kind !== 'spin') || this.comboPause?.split) return;
    const cam = this.cameras.main;
    const h = this.headPos(this.bot);
    const sy = cam.y + (h.y - cam.scrollY - cam.height / 2) * cam.zoom + cam.height / 2;
    const y = clamp(sy - 110, 60, this.scale.height * 0.5);
    this.comboGestureTitle.setY(y);
    this.comboGestureSub.setY(y + 54);
  }

  private hideComboGestureTutorial() {
    this.comboGestureTitle?.destroy();
    this.comboGestureSub?.destroy();
    this.comboGestureHand?.destroy();
    this.comboGestureTitle = undefined;
    this.comboGestureSub = undefined;
    this.comboGestureHand = undefined;
  }

  private beginComboGesture(pointer: Phaser.Input.Pointer) {
    const pause = this.comboPause;
    const gesture = pause?.gesture;
    if (!pause || !gesture || pause.actor !== this.player) {
      this.tapPrecisionTarget(pointer);
      return;
    }
    // (usuario) UN SOLO INTENTO, también en el tutorial (antes el nivel 9 dejaba reintentar): la figura se hace bien en el primer deslizamiento
    if (gesture.completed || gesture.failedAt !== undefined) return; // (cambio 895) un solo intento: completado o fallado ya no cambia
    const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    gesture.drawing = true;
    if (gesture.points.length > 1) gesture.oldStrokes.push(gesture.points); // (cambio 902) X: el trazo anterior queda dibujado
    gesture.points = [new Phaser.Math.Vector2(p.x, p.y)];
    gesture.strokeHits.clear();
    gesture.strokeLock = undefined; // (cambio 914) FLECHA: cada deslizamiento toma un solo trazo
    // (cambio 904, usuario) el primer toque ELIGE la figura (la más cercana al dedo): las demás se apagan rápido y ya no cuentan
    if (gesture.selected === null) {
      const figs = this.gestureFigs(gesture);
      gesture.selected = figs.reduce((b, f, i) => (Phaser.Math.Distance.Squared(f.cx, f.cy, p.x, p.y) < Phaser.Math.Distance.Squared(figs[b].cx, figs[b].cy, p.x, p.y) ? i : b), 0);
      gesture.chosenAt = this.time.now;
    }
    this.eatGestureDots(gesture, p.x, p.y);
    this.drawComboGesture(gesture);
  }

  private moveComboGesture(pointer: Phaser.Input.Pointer) {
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

  /**
   * (cambio 904) cada figura: su centro (mundo) y su dibujo. RESISTENCIA: el aro va SOBRE el escudo (centro y tamaño del escudo azul de la
   * pausa, fx/comboPauseFx.ts; si aún no está, el del escudo naranja)
   */
  private gestureFigs(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const zoom = this.gestureZoom();
    const big = this.tut.comboLesson();
    return gesture.targets.map((t, i) => {
      const shape = gesture.shapes[i];
      // el aro alrededor del escudo es solo de RESISTENCIA (12-12-2026: el círculo ahora también sale al azar en las demás pasivas)
      if (shape === 'circle' && gesture.kind === 'resistance') {
        const sh = this.comboPause?.fx?.shield ?? (this.resistAura ? { cx: this.resistAura.bubble.x, cy: this.resistAura.bubble.y, r: this.resistAura.r } : null);
        if (sh) return { cx: sh.cx, cy: sh.cy, layout: shapeLayout(shape, big, sh.r * zoom) };
      }
      const c = this.P(t.x, t.y);
      return { cx: c.x, cy: c.y, layout: shapeLayout(shape, big) };
    });
  }
  /** (cambio 901) posiciones (mundo) de los círculos de cada figura */
  private gestureDotsWorld(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const zoom = this.gestureZoom();
    return this.gestureFigs(gesture).map(({ cx, cy, layout: l }) => ({
      r: l.r,
      center: l.dots.findIndex((d) => Math.abs(d.x) < 0.5 && Math.abs(d.y) < 0.5),
      dots: l.dots.map((d) => ({ x: cx + d.x / zoom, y: cy + d.y / zoom })),
    }));
  }
  /** (cambio 901, usuario) el dedo pasa por un círculo: desaparece (se anota cuándo, para su animación). Solo los de la figura elegida */
  private eatGestureDots(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, x: number, y: number) {
    const zoom = this.gestureZoom();
    const now = this.time.now;
    const t = now - gesture.createdAt;
    this.gestureDotsWorld(gesture).forEach((f, i) => {
      if (gesture.selected !== null && gesture.selected !== i) return;
      const reach = (f.r + 16) / zoom;
      const layout = shapeLayout(gesture.shapes[i], this.tut.comboLesson());
      const arrow = isArrowShape(gesture.shapes[i]); // (cambio 915) también la flecha curva de EFECTO
      f.dots.forEach((d, j) => {
        const key = `${i}:${j}`;
        if (gesture.eaten.has(key) || t < handStartMs(layout) * 0.6) return;
        if (Phaser.Math.Distance.Between(d.x, d.y, x, y) > reach || gesture.strokeHits.has(key)) return;
        // (cambio 914, usuario) FLECHA: un deslizamiento toma UN trazo (palo o cabeza): el primer círculo propio de un trazo lo fija y los del
        // otro no se borran hasta el siguiente deslizamiento (no se hace toda con un solo deslizamiento). La punta es de los dos
        const owners = layout.dotStrokes[j] ?? [];
        if (arrow && owners.length === 1) {
          if (gesture.strokeLock === undefined) gesture.strokeLock = owners[0];
          else if (gesture.strokeLock !== owners[0]) return;
        }
        gesture.strokeHits.add(key);
        const n = (gesture.passes.get(key) ?? 0) + 1;
        gesture.passes.set(key, n);
        // (cambio 902, usuario) en la X el círculo del CENTRO queda hasta el 2.º trazo (lo cruzan las dos diagonales)
        // (cambio 914) en la FLECHA, la punta también (es del palo y de la cabeza)
        const center = (gesture.shapes[i] === 'x' && f.center === j) || (arrow && owners.length > 1);
        if (n >= (center ? 2 : 1)) gesture.eaten.set(key, now);
      });
    });
  }

  private endComboGesture(pointer: Phaser.Input.Pointer) {
    const gesture = this.comboPause?.gesture;
    if (!gesture?.drawing) return;
    const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    gesture.points.push(new Phaser.Math.Vector2(p.x, p.y));
    this.eatGestureDots(gesture, p.x, p.y);
    gesture.drawing = false;
    // la figura con más círculos borrados: con casi todos (GESTURE_OK) vale; si no, falló. Un toque suelto (sin borrar nada) no cuenta
    const figs = this.gestureDotsWorld(gesture);
    const frac = figs.map((f, i) => f.dots.filter((_, j) => gesture.eaten.has(`${i}:${j}`)).length / Math.max(1, f.dots.length));
    const best = gesture.selected ?? frac.reduce((b, v, i) => (v > frac[b] ? i : b), 0);
    const bounds = gesture.points.reduce((b, q) => b.setSize(Math.max(b.width, Math.abs(q.x - b.x)), Math.max(b.height, Math.abs(q.y - b.y))), new Phaser.Geom.Rectangle(gesture.points[0].x, gesture.points[0].y, 0, 0));
    const spread = gesture.points.length > 3 && Math.max(bounds.width, bounds.height) > 24;
    // (cambio 914) también si este deslizamiento no tocó ningún círculo (un toque tras el 1.er trazo de la FLECHA no gasta el 2.º)
    if (!spread && (frac[best] === 0 || gesture.strokeHits.size === 0)) {
      // un toque suelto: no cuenta y se puede elegir otra figura
      gesture.points = [];
      if (!gesture.oldStrokes.length) {
        gesture.selected = null;
        gesture.chosenAt = undefined;
      }
      this.drawComboGesture(gesture);
      return;
    }
    // (cambio 902, usuario) la X (EFECTO) se hace en DOS deslizamientos (una diagonal y la otra): al soltar no se juzga, se sigue con el otro
    // trazo; se completa al borrar todos sus círculos (moveComboGesture) o, si se acaba la pausa, sale debilitado. Las demás figuras, de un trazo
    // (cambio 910) va por la FIGURA (la X la tiene ahora PRECISIÓN), no por la pasiva
    // (usuario: "al hacer los 2 deslizamientos no golpeó") al soltar el 2.º se JUZGA (antes solo contaba borrar todos los círculos): completa o,
    // si no, se ven los fallados y sale el golpe con lo alcanzado
    if (gesture.shapes[best] === 'x' && !gesture.oldStrokes.length) {
      this.drawComboGesture(gesture);
      return;
    }
    // (cambio 914, usuario) FLECHA (FUERZA): DOS deslizamientos, uno por trazo. Al soltar el 1.º lo hecho queda y se sigue con el otro; al
    // soltar el 2.º se juzga (no hay un 3.º)
    if (isArrowShape(gesture.shapes[best]) && !gesture.oldStrokes.length) {
      this.drawComboGesture(gesture);
      return;
    }
    // (usuario) al soltar se juzga (una figura de un trazo): completa solo si borró casi todos los círculos Y el trazo sigue la figura
    gesture.sloppy = this.gestureSloppy(gesture, best);
    this.resolveComboGesture(gesture, frac[best] >= GESTURE_OK && !gesture.sloppy, best);
  }
  /**
   * (usuario: "si hago cualquier figura hay que detectar que no está ni cerca") ¿el trazo NO se parece a la figura `i`? Cuenta los puntos del
   * trazo que quedan cerca de algún círculo de la figura; con menos de GESTURE_NEAR_MIN de ellos cerca, es un garabato
   */
  /** largo del trazo hecho (mundo) */
  private gestureStrokeLen(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    let n = 0;
    for (const pts of [...gesture.oldStrokes, gesture.points]) for (let i = 1; i < pts.length; i++) n += Phaser.Math.Distance.Between(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    return n;
  }
  /** largo de una vuelta a la figura elegida (mundo): suma de los tramos entre sus círculos, cerrando el aro */
  private gestureLap(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const d = this.gestureDotsWorld(gesture)[gesture.selected ?? 0]?.dots ?? [];
    let n = 0;
    for (let i = 0; i < d.length; i++) n += Phaser.Math.Distance.Between(d[i].x, d[i].y, d[(i + 1) % d.length].x, d[(i + 1) % d.length].y);
    return n || Infinity;
  }
  private gestureSloppy(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, i: number) {
    const f = this.gestureDotsWorld(gesture)[i];
    const pts = [...gesture.oldStrokes.flat(), ...gesture.points];
    if (!f || pts.length < 4) return false;
    const near = ((f.r + 16) / this.gestureZoom()) * GESTURE_NEAR_K;
    const close = pts.filter((q) => f.dots.some((d) => Phaser.Math.Distance.Squared(d.x, d.y, q.x, q.y) <= near * near)).length;
    return close / pts.length < GESTURE_NEAR_MIN;
  }

  /** (cambio 901) completado (sale el golpe) o fallado; `nearest` = la figura elegida */
  private resolveComboGesture(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, ok: boolean, nearest: number) {
    gesture.selected = nearest;
    gesture.completed = ok;
    if (gesture.completed) {
      gesture.completedAt = this.time.now;
      // (cambio 904, usuario) el trazo del dedo se ADAPTA a la figura perfecta (solo la línea) y luego se une a la mira
      gesture.morph = this.gestureMorph(gesture, nearest);
      // (cambio 899, usuario) figura completa = sale el golpe: la pausa termina en lo que tarda el zoom en volver (COMBO.gestureZoomTransitionMs,
      // se ve el brillo y la mira) y se quita la instrucción. En PRECISIÓN, la pausa termina al llegar a su releaseAtRemaining: se cuenta desde ahí
      const pause = this.comboPause;
      if (pause) {
        const release = gesture.kind === 'precision' ? COMBO.precisionReleaseMs : 0;
        // (usuario: "en la partida no vi las líneas al completar la figura") fuera del tutorial la pausa es de 3 s: si la completabas al final
        // quedaban < 0,5 s y se cortaba la línea que se acomoda a la figura y la mira. Ahora siempre queda el tiempo de esa animación, como en el tutorial
        pause.remaining = release + Math.max(COMBO.gestureZoomTransitionMs, GESTURE_DONE_MS);
      }
      this.hideComboGestureTutorial();
      this.comboPause?.fx?.pulse(); // (cambio 903) RESISTENCIA: pulso del escudo al completar la figura
      vibrate(30);
    } else {
      gesture.failedAt = this.time.now;
      // (usuario) al soltar sin completar: se ven los círculos acertados y los que no y LUEGO sale el golpe (más flojo, con lo alcanzado)
      gesture.resultAt = this.time.now;
      const pause = this.comboPause;
      if (pause) pause.remaining = Math.min(pause.remaining, (gesture.kind === 'precision' ? COMBO.precisionReleaseMs : 0) + GESTURE_RESULT_MS);
      this.hideComboGestureTutorial();
    }
    if (gesture.kind === 'precision' && this.comboPause?.aim) {
      // (cambio 916) la X completada -> su cuadro de la mira (las X pueden ser las del fondo, 0/1, o las de la línea de saque, 2/3)
      const aim = this.comboPause.aim;
      // (usuario: "la pelota debe ir siempre a la figura donde inicié el desliz") completada o no, al cuadro de ESA X (aimIdx: fondo 0/1 o saque 2/3)
      aim.selected = gesture.aimIdx?.[nearest] ?? nearest;
      aim.tapped = true;
      aim.releaseAtRemaining = COMBO.precisionReleaseMs;
    }
    // (usuario) EFECTO, FUERZA y AGILIDAD: también sin completarla, el golpe va hacia el lado de la figura que empezaste
    if (gesture.kind === 'spin') {
      this.comboSpinSide = nearest === 0 ? -1 : 1;
      // (usuario) la curva se abre hacia el LADO al que va: a tu izquierda '(' y a tu derecha ')' (antes por la forma de la flecha, que fuera
      // del centro era la misma en las dos figuras)
      this.comboSpinBulge = this.comboSpinSide;
    }
    if (gesture.kind === 'strength') this.comboStrengthSide = nearest === 0 ? -1 : 1; // (cambio 914) 2 flechas: arriba / abajo
    if (gesture.kind === 'agility') this.comboAgilitySide = nearest === 0 ? -1 : 1;
    // (cambio 906) AGILIDAD y FUERZA: el golpe va hacia la figura (su lado; la profundidad la pone el golpe: la figura queda cerca de la red)
    this.comboGestureAim = gesture.kind === 'agility' || gesture.kind === 'strength' ? { ...gesture.targets[nearest] } : null;
    this.drawComboGesture(gesture);
  }

  /**
   * (cambio 904) del trazo del usuario a la figura PERFECTA: los dos caminos con MORPH_N puntos repartidos parejo. En las cerradas (triángulo,
   * cuadrado, aro) la perfecta empieza en el punto más cercano a donde empezaste y va en tu sentido, así la línea se acomoda sin cruzarse
   */
  private gestureMorph(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, i: number) {
    const N = 64;
    const zoom = this.gestureZoom();
    const fig = this.gestureFigs(gesture)[i];
    const world = (q: { x: number; y: number }) => ({ x: fig.cx + q.x / zoom, y: fig.cy + q.y / zoom });
    // (cambio 918, usuario) figuras de DOS trazos (X, flechas): cada deslizamiento se acomoda a SU trazo perfecto (en el orden y sentido en que
    // lo hiciste), y los dos se dibujan por separado (`split`), sin una línea que los una
    const userStrokes = [...gesture.oldStrokes, gesture.points].filter((s) => s.length >= 2).map((s) => s.map((q) => ({ x: q.x, y: q.y })));
    if (fig.layout.strokes.length === 2 && userStrokes.length === 2) {
      const H = N / 2;
      const u = userStrokes.map((s) => resamplePath(s, H));
      const p = fig.layout.strokes.map((s) => resamplePath(s.map(world), H));
      const fit = (a: { x: number; y: number }[], b: { x: number; y: number }[]) => {
        const c = (q: { x: number; y: number }[]) => q.reduce((s, v, k) => s + Math.hypot(v.x - a[k].x, v.y - a[k].y), 0);
        const r = [...b].reverse();
        return c(r) < c(b) ? { pts: r, cost: c(r) } : { pts: b, cost: c(b) };
      };
      const straight = [fit(u[0], p[0]), fit(u[1], p[1])];
      const swapped = [fit(u[0], p[1]), fit(u[1], p[0])];
      const best = straight[0].cost + straight[1].cost <= swapped[0].cost + swapped[1].cost ? straight : swapped;
      return { from: [...u[0], ...u[1]], to: [...best[0].pts, ...best[1].pts], cx: fig.cx, cy: fig.cy, split: H };
    }
    const user = userStrokes.flat();
    const perfect = fig.layout.strokes.flat().map(world);
    if (user.length < 2 || perfect.length < 2) return undefined;
    const from = resamplePath(user, N);
    const shape = gesture.shapes[i];
    const closed = shape === 'triangle' || shape === 'square' || shape === 'circle';
    let to = resamplePath(perfect, N);
    const cost = (c: { x: number; y: number }[]) => c.reduce((s, q, k) => s + Math.hypot(q.x - from[k].x, q.y - from[k].y), 0);
    if (closed) {
      const ring = to.slice(0, N - 1);
      let best = to;
      let bestCost = Infinity;
      for (const dir of [1, -1]) {
        const seq = dir > 0 ? ring : [...ring].reverse();
        for (let s = 0; s < seq.length; s++) {
          const c = Array.from({ length: N }, (_, k) => seq[(s + k) % seq.length]);
          const v = cost(c);
          if (v < bestCost) {
            bestCost = v;
            best = c;
          }
        }
      }
      to = best;
    } else if (cost([...to].reverse()) < cost(to)) to = [...to].reverse();
    return { from, to, cx: fig.cx, cy: fig.cy };
  }

  /**
   * (cambio 895, usuario) las figuras del gesto son CÍRCULOS del color de la pasiva (fx/comboGestureFx.ts); una mano recorre la primera figura
   * hasta que deslizas. (cambio 901) al pasar el dedo los círculos desaparecen y queda la LÍNEA del trazo, con los colores del brillo de la
   * ESTRELLA (arcoíris que cambia, como starPowerFx). (cambio 904) Al completar, esa línea se acomoda a la figura perfecta (MORPH_MS), se cierra
   * sobre la MIRA (JOIN_MS) y la mira, del mismo arcoíris, brilla; luego sale el golpe. Al fallar, los círculos se separan y se apagan.
   * Se redibuja en cada cuadro de la pausa (tickComboPause).
   */
  /** (cambio 901-902) línea del trazo, arcoíris de la estrella; se apaga al fallar */
  private drawGestureLine(g: Phaser.GameObjects.Graphics, pts: { x: number; y: number }[], failedAt: number | undefined, zoom: number, now: number, alpha = 1) {
    if (pts.length < 2) return;
    const fade = (failedAt !== undefined ? Math.max(0, 1 - (now - failedAt) / 400) : 1) * alpha;
    if (fade <= 0) return;
    for (let i = 1; i < pts.length; i++) g.lineStyle(16 / zoom, starHue(now, i, 0.62), 0.3 * fade).lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    for (let i = 1; i < pts.length; i++) g.lineStyle(7 / zoom, starHue(now, i, 0.7), fade).lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  /** (cambio 904) la MIRA del arcoíris de la línea, con brillo; `k` 0..1 (aparece) */
  private drawRainbowAim(g: Phaser.GameObjects.Graphics, x: number, y: number, zoom: number, now: number, k: number) {
    if (k <= 0) return;
    const col = starHue(now, 0, 0.66);
    const R = (26 * (1.35 - 0.35 * k)) / zoom;
    const glow = 0.35 + 0.25 * Math.sin(now / 70);
    g.fillStyle(col, glow * k).fillCircle(x, y, R + 12 / zoom);
    g.lineStyle(9 / zoom, col, 0.4 * k).strokeCircle(x, y, R);
    g.lineStyle(4 / zoom, col, k).strokeCircle(x, y, R);
    g.lineStyle(1.6 / zoom, 0xffffff, k).strokeCircle(x, y, R);
    const t0 = R * 0.5;
    const t1 = R * 1.5;
    g.lineStyle(4 / zoom, col, k);
    g.lineBetween(x - t1, y, x - t0, y).lineBetween(x + t0, y, x + t1, y).lineBetween(x, y - t1, x, y - t0).lineBetween(x, y + t0, x, y + t1);
    g.fillStyle(0xffffff, k).fillCircle(x, y, 4 / zoom);
  }

  private drawComboGesture(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const g = gesture.graphics.clear();
    const color = Object.values(PASSIVES).find((d) => d.id === gesture.kind)?.color ?? 0xffd23f;
    const zoom = this.gestureZoom();
    const now = this.time.now;
    const t = now - gesture.createdAt;
    this.placeComboGestureText();
    let hint: { x: number; y: number; layout: ReturnType<typeof shapeLayout> } | null = null;
    this.gestureFigs(gesture).forEach(({ cx, cy, layout }, i) => {
      const chosen = gesture.selected === i;
      // (cambio 904) las que no elegiste se apagan apenas eliges una (con el primer toque)
      const otherAt = gesture.selected !== null && !chosen ? (gesture.chosenAt ?? gesture.completedAt) : undefined;
      drawGestureShape(g, cx, cy, zoom, layout, color, {
        t,
        done: gesture.completedAt !== undefined && chosen ? now - gesture.completedAt : undefined,
        other: otherAt !== undefined ? (now - otherAt) * 1.6 : undefined,
        // (usuario) la figura elegida al soltar sin completar no se deshace: muestra acertados (verde) y fallados (rojo)
        fail: gesture.failedAt !== undefined && !(chosen && gesture.resultAt !== undefined) ? now - gesture.failedAt : undefined,
        result: chosen && gesture.resultAt !== undefined ? { ago: now - gesture.resultAt, sloppy: !!gesture.sloppy } : undefined,
        aim: false,
        eatenAgo: (j) => {
          const at = gesture.eaten.get(`${i}:${j}`);
          return at === undefined ? undefined : now - at;
        },
      });
      // (usuario: "la mano en ambas figuras, así sabe que puede elegir") sin elegir, la mano va alternando por cada figura
      const turn = gesture.selected === null ? Math.floor(Math.max(0, t - handStartMs(layout)) / GESTURE_HAND_TURN_MS) % gesture.targets.length : -1;
      if (hint === null && (gesture.selected === null ? i === turn : chosen)) hint = { x: cx, y: cy, layout };
    });
    const m = gesture.morph;
    if (m && gesture.completedAt !== undefined) {
      // (cambio 904, usuario) completada: el trazo se ACOMODA a la figura perfecta, luego se une a la MIRA y la mira brilla
      const e = now - gesture.completedAt;
      const MORPH_MS = 260;
      const JOIN_MS = 200;
      const mk = Phaser.Math.Easing.Cubic.InOut(Math.min(1, e / MORPH_MS));
      const aim = this.comboPause?.aim;
      // (10-12-2026, usuario) PRECISIÓN ya sin mira propia: el trazo se cierra sobre su propia figura (antes se unía a la mira)
      void aim;
      const target = { x: m.cx, y: m.cy };
      const jk = Phaser.Math.Easing.Cubic.In(Math.min(1, Math.max(0, (e - MORPH_MS - 60) / JOIN_MS)));
      const pts = m.from.map((q, k) => {
        const px = q.x + (m.to[k].x - q.x) * mk;
        const py = q.y + (m.to[k].y - q.y) * mk;
        return { x: px + (target.x - px) * jk, y: py + (target.y - py) * jk };
      });
      // (cambio 918) dos trazos: cada uno por su lado
      if (m.split) {
        this.drawGestureLine(g, pts.slice(0, m.split), undefined, zoom, now, 1 - jk * 0.85);
        this.drawGestureLine(g, pts.slice(m.split), undefined, zoom, now, 1 - jk * 0.85);
      } else this.drawGestureLine(g, pts, undefined, zoom, now, 1 - jk * 0.85);
      if (gesture.kind !== 'precision' && gesture.kind !== 'resistance') this.drawRainbowAim(g, target.x, target.y, zoom, now, Math.min(1, Math.max(0, (e - MORPH_MS) / 160)));
    } else {
      // la LÍNEA del trazo (se va armando con el dedo): arcoíris de la estrella; se apaga al fallar
      for (const pts of [...gesture.oldStrokes, gesture.points]) this.drawGestureLine(g, pts, gesture.failedAt, zoom, now);
    }
    // la mano que muestra el recorrido: con la figura ya formada y hasta que empiezas a deslizar
    const h = hint as { x: number; y: number; layout: ReturnType<typeof shapeLayout> } | null;
    // (usuario) en el TUTORIAL, sin figura elegida: una mano TOCANDO en cada figura (puede elegir cualquiera)
    const both = this.tut.comboLesson() && gesture.selected === null && !gesture.drawing && gesture.failedAt === undefined && !!h && t >= handStartMs(h.layout);
    this.drawGestureTapHands(gesture, both, zoom, now);
    const showHand = !both && !!h && !gesture.drawing && !gesture.completed && gesture.failedAt === undefined && t >= handStartMs(h.layout);
    const at = showHand && h ? handAt(h.layout, h.x, h.y, zoom, t - handStartMs(h.layout)) : null;
    if (at) {
      // (cambio 896, usuario: "quita la línea") la mano sola, sin trazo
      if (!gesture.hand && this.textures.exists(GUIDE_HAND.key)) {
        gesture.hand = this.add.image(at.x, at.y, GUIDE_HAND.key).setOrigin(GUIDE_HAND.tipX, GUIDE_HAND.tipY).setDepth(GESTURE_DEPTH + 1);
      }
      if (!this.textures.exists(GUIDE_HAND.key)) loadGuideHand(this);
      gesture.hand?.setPosition(at.x, at.y).setScale((GUIDE_HAND.width * 0.75) / (gesture.hand.width * zoom)).setVisible(true);
    } else gesture.hand?.setVisible(false);
  }

  /**
   * (02-12-2026, usuario: "mira un poco pequeña; del color de la pasiva y algo mejor") los 4 cuadros con el color de PRECISIÓN (morado): halo,
   * relleno y esquinas tipo visor; el elegido late y su borde se va gastando con el tiempo que queda. La mira, más grande, del mismo color.
   */
  /**
   * (usuario) la mira de TU PRECISIÓN mientras decides (mundo): sin X elegida va y viene entre las X (se para un momento en cada una); con una
   * elegida, tiembla nerviosa sobre ella
   */
  private precisionScan(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>) {
    const pts = gesture.targets.map((t) => this.P(t.x, t.y));
    const now = this.time.now;
    const zoom = this.cameras.main.zoom;
    const jitter = (k: number) => ({ x: (Math.sin(now / 53) * 7 + Math.sin(now / 31) * 4) * k / zoom, y: (Math.cos(now / 47) * 6 + Math.sin(now / 29) * 3) * k / zoom });
    if (gesture.selected !== null && pts[gesture.selected]) {
      const j = jitter(1);
      return new Phaser.Math.Vector2(pts[gesture.selected].x + j.x, pts[gesture.selected].y + j.y);
    }
    const n = pts.length;
    const u = now / PRECISION_SCAN_MS;
    const a = Math.floor(u) % n;
    const b = (a + 1) % n;
    const f = Math.min(1, Math.max(0, ((u % 1) - 0.35) / 0.65)); // se queda en cada X y luego cruza
    const e = f * f * (3 - 2 * f);
    const j = jitter(0.6);
    return new Phaser.Math.Vector2(pts[a].x + (pts[b].x - pts[a].x) * e + j.x, pts[a].y + (pts[b].y - pts[a].y) * e + j.y);
  }
  /** (usuario) una mano por figura que la RECORRE (tutorial, antes de elegir): se ve que puede elegir cualquiera; se ocultan al elegir */
  private drawGestureTapHands(gesture: NonNullable<NonNullable<MatchScene['comboPause']>['gesture']>, on: boolean, zoom: number, now: number) {
    if (!on) {
      for (const hd of gesture.tapHands ?? []) hd.setVisible(false);
      return;
    }
    if (!this.textures.exists(GUIDE_HAND.key)) return void loadGuideHand(this);
    const figs = this.gestureFigs(gesture);
    gesture.tapHands ??= figs.map(() => this.add.image(0, 0, GUIDE_HAND.key).setOrigin(GUIDE_HAND.tipX, GUIDE_HAND.tipY).setDepth(GESTURE_DEPTH + 1));
    // (usuario: "la mano solo pulsa, debe hacer la figura") cada mano RECORRE su figura (el deslizamiento), las dos a la vez; entre vueltas se oculta
    const t = now - gesture.createdAt;
    figs.forEach((fg, i) => {
      const hd = gesture.tapHands![i];
      if (!hd) return;
      const at = handAt(fg.layout, fg.cx, fg.cy, zoom, Math.max(0, t - handStartMs(fg.layout)));
      if (!at) return void hd.setVisible(false);
      hd.setPosition(at.x, at.y).setScale((GUIDE_HAND.width * 0.75) / (hd.width * zoom)).setVisible(true);
    });
  }
  private drawPrecisionAim(aim: NonNullable<NonNullable<MatchScene['comboPause']>['aim']>, remaining: number, total: number, reticleOnly = false) {
    const g = aim.graphics.clear();
    const col = Object.values(PASSIVES).find((d) => d.id === 'precision')?.color ?? 0xa66bff; // color de PRECISIÓN (characterPassives)
    const light = 0xe3d2ff;
    const dark = 0x1a0d33;
    const zoom = this.cameras.main.zoom;
    const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 140);
    const left = Math.max(0, Math.min(1, remaining / total));
    const quad = (x: number, y: number, h: number) => [this.P(x - h, y - h), this.P(x - h, y + h), this.P(x + h, y + h), this.P(x + h, y - h)];
    // (10-12-2026, usuario) TU PRECISIÓN con figura (círculo / X): sin la mira que se mueve; quedan los láseres y los aros de cada X (ComboPauseFx).
    // La mira sigue saliendo cuando el COMBO de PRECISIÓN lo usa el RIVAL (drawRivalAim), sobre tu cancha
    if (reticleOnly) return;
    // (cambio 903) mientras haces la figura: solo la mira (sobre la pelota), sin los cuadros
    if (!reticleOnly) aim.targets.forEach(({ x, y }, i) => {
      const on = i === aim.selected;
      const size = COMBO.precisionTargetHalfSize * (on ? 1 + 0.08 * pulse : 1);
      // halo
      g.fillStyle(col, on ? 0.22 + 0.12 * pulse : 0.1).fillPoints(quad(x, y, size + 8), true);
      // cuadro
      const c = quad(x, y, size);
      g.fillStyle(col, on ? 0.55 : 0.22).fillPoints(c, true);
      g.lineStyle((on ? 3 : 2) / zoom, on ? light : col, on ? 1 : 0.75).strokePoints(c, true);
      // esquinas de visor (fuera del cuadro)
      const k = quad(x, y, size + 5);
      const arm = 0.32;
      g.lineStyle((on ? 4 : 3) / zoom, dark, 0.9);
      for (let j = 0; j < 4; j++) {
        const p = k[j], n = k[(j + 1) % 4], q = k[(j + 3) % 4];
        g.lineBetween(p.x, p.y, p.x + (n.x - p.x) * arm, p.y + (n.y - p.y) * arm).lineBetween(p.x, p.y, p.x + (q.x - p.x) * arm, p.y + (q.y - p.y) * arm);
      }
      g.lineStyle((on ? 2.5 : 1.5) / zoom, on ? 0xffffff : light, on ? 1 : 0.85);
      for (let j = 0; j < 4; j++) {
        const p = k[j], n = k[(j + 1) % 4], q = k[(j + 3) % 4];
        g.lineBetween(p.x, p.y, p.x + (n.x - p.x) * arm, p.y + (n.y - p.y) * arm).lineBetween(p.x, p.y, p.x + (q.x - p.x) * arm, p.y + (q.y - p.y) * arm);
      }
      // punto central
      const m = this.P(x, y);
      g.fillStyle(on ? 0xffffff : light, on ? 1 : 0.7).fillCircle(m.x, m.y, (on ? 3 : 2) / zoom);
      // tiempo que queda: el borde blanco del elegido se gasta (vuelta completa = todo el tiempo)
      if (on && left > 0) {
        const ring = quad(x, y, size + 11);
        let budget = left * 4;
        g.lineStyle(3 / zoom, 0xffffff, 0.95);
        for (let j = 0; j < 4 && budget > 0; j++) {
          const p = ring[j], n = ring[(j + 1) % 4];
          const f = Math.min(1, budget);
          g.lineBetween(p.x, p.y, p.x + (n.x - p.x) * f, p.y + (n.y - p.y) * f);
          budget -= f;
        }
      }
    });
    // mira (más grande, color de la pasiva)
    const { x, y } = aim.cursor;
    // (02-12-2026, usuario: "un poco más grande la mira") 17 / 7 / 27 -> 24 / 9 / 38
    // (usuario) más grande, que se note que apunta: 24 / 9 / 38 -> 32 / 12 / 50
    const radius = 32 / zoom;
    const gap = 12 / zoom;
    const reach = 50 / zoom;
    const crosshair = (width: number, color: number, alpha = 1) => {
      g.lineStyle(width / zoom, color, alpha).strokeCircle(x, y, radius);
      g.lineBetween(x - reach, y, x - gap, y).lineBetween(x + gap, y, x + reach, y);
      g.lineBetween(x, y - reach, x, y - gap).lineBetween(x, y + gap, x, y + reach);
    };
    // (cambio 904, usuario) figura completada: la mira del mismo arcoíris que la línea de la figura, brillando
    const rainbow = !!this.comboPause?.gesture?.completed;
    const mcol = rainbow ? starHue(this.time.now, 0, 0.66) : col;
    g.fillStyle(mcol, (rainbow ? 0.35 : 0.18) + 0.1 * pulse).fillCircle(x, y, radius + (rainbow ? 12 : 6) / zoom);
    crosshair(7, dark, 0.9);
    crosshair(3.5, mcol);
    crosshair(1.4, rainbow ? 0xffffff : light);
    g.fillStyle(0xffffff).fillCircle(x, y, 3 / zoom);
  }

  private tickComboPause(deltaMs: number) {
    const pause = this.comboPause;
    if (!pause) return;
    if (this.phase !== 'rally') {
      this.clearComboPause();
      return;
    }
    const aim = pause.aim;
    // (03-12-2026, usuario: nivel 9, P1 con MAI "no puedo mover la mira") el candado del joystick se refresca en el bucle normal, que no corre
    // durante esta pausa: quedaba bloqueado por el guion. En TU pausa de PRECISIÓN / EFECTO el joystick se libera (al seguir, el bucle lo
    // vuelve a poner como corresponda)
    if (pause.actor === this.player && (aim || this.comboArmed === 'spin')) this.joy.setLocked(false);
    // EFECTO: el lado se elige con el joystick (o A / D) mientras dura la pausa; se queda con el último
    if (!aim && pause.actor === this.player && this.comboArmed === 'spin') {
      const dx = this.manualInputVector().x;
      if (Math.abs(dx) > 0.3) this.comboSpinSide = dx < 0 ? -1 : 1;
    }
    if (aim && pause.actor === this.player) {
      const d = this.manualInputVector();
      const horizontal = Math.abs(d.x) > 0.3;
      const vertical = Math.abs(d.y) > 0.35;
      if (!horizontal && !vertical) aim.tapped = false;
      else if (!aim.tapped) {
        const current = aim.selected ?? 2;
        const col = horizontal ? (d.x > 0 ? 1 : 0) : current % 2;
        const row = vertical ? (d.y > 0 ? 2 : 0) : current - current % 2;
        aim.selected = row + col;
      }
      if (aim.selected !== null && !pause.gesture) aim.releaseAtRemaining ??= Math.max(0, pause.remaining - COMBO.precisionReleaseMs);
    }
    const gesture = pause.gesture;
    // (usuario) PRECISIÓN: siempre el cuadro de la mira (la X está en la esquina, sobre la línea); las demás, la figura elegida
    // (usuario: "el golpe debe ir preciso al círculo del medio de la X") con una X elegida, a su centro (en la esquina, apenas dentro)
    const xc = gesture?.kind === 'precision' && gesture.selected !== null ? gesture.targets[gesture.selected] : null;
    const target = xc
      ? { x: xc.x - Math.sign(xc.x - NET_X) * PRECISION_X_INSET, y: clamp(xc.y, COURT.top + PRECISION_X_INSET, COURT.bottom - PRECISION_X_INSET) }
      : aim ? (aim.selected === null ? aim.center : aim.targets[aim.selected])
        : gesture?.completed && gesture.selected !== null ? gesture.targets[gesture.selected] : undefined;
    pause.remaining = Math.max(0, pause.remaining - deltaMs);
    const remaining = pause.remaining - (aim?.releaseAtRemaining ?? 0);
    pause.onProgress?.(1 - pause.remaining / pause.total);
    if (pause.zoomPlayer) {
      // se acerca en 0,3 s y se queda; al seguir el juego, la cámara normal lo suelta sola (slowCam baja en ~0,45 s)
      this.slowCam = Math.min(pause.zoomPlayer, (pause.total - pause.remaining) / 300); // zoomPlayer: hasta dónde (1 = RESISTENCIA)
      this.slowCamX = 0;
      this.slowmoCamera();
    }
    if (pause.split) this.tickComboSplit(pause, remaining);
    else if (pause.cam) {
      // entra en 0,3 s y vuelve en los últimos 0,3 s (suave)
      const c = pause.cam;
      const transitionMs = COMBO.gestureZoomTransitionMs;
      const raw = Math.min(1, (pause.total - pause.remaining) / transitionMs, Math.max(0, remaining) / transitionMs);
      const k = raw * raw * (3 - 2 * raw);
      this.cameras.main.setZoom(c.zoom + (c.toZoom - c.zoom) * k).setScroll(c.x + (c.toX - c.x) * k, c.y + (c.toY - c.y) * k);
    }
    // (cambio 901, usuario: "el rival debe estar quieto con su frame") lo que empiece a animarse durante la pausa (p. ej. el guion que lo
    // vuelve a poner a correr) también se congela: los demás quedan quietos en su cuadro hasta el final de la pausa
    for (const a of this.everyone()) {
      if (a === pause.actor) continue;
      for (const sp of spritesIn(a.ch)) {
        if (!sp.anims?.isPlaying) continue;
        sp.anims.pause();
        (pause.frozen ??= []).push(sp);
      }
    }
    if (gesture) this.drawComboGesture(gesture);
    // (cambio 959) tu personaje y la pelota siguen sobre el oscurecido toda la pausa: (paso 7) su pedido 'combo' dura hasta clearComboPause y
    // nadie más puede bajarlo (realce = el más alto)
    this.renderActorPose(pause.actor);
    this.ball.render(0);
    // (cambio 903) efectos de la pasiva (EFECTO, AGILIDAD, RESISTENCIA)
    if (pause.fx) {
      const a = pause.actor;
      const f = project(a.x, a.y);
      const head = this.headPos(a);
      const b = project(this.ball.s.x, this.ball.s.y, this.ball.s.z);
      const bg = project(this.ball.s.x, this.ball.s.y, 0);
      pause.fx.update(deltaMs / 1000, 1 - pause.remaining / pause.total, {
        footX: f.sx, footY: f.sy, bodyH: Math.max(60, f.sy - head.y), actorDepth: f.sy + 6000, // sobre los oscurecidos (como el personaje realzado)
        ballX: b.sx, ballY: b.sy, ballDepth: bg.sy + 2 + 6000, ballK: b.s,
        // (cambio 924) PRECISIÓN: las X de TU figura (láseres); RESISTENCIA: el dedo mientras deslizas (hexágonos del escudo)
        // (14-12-2026, usuario) al empezar una figura, el láser solo a ESA (las demás figuras se apagan)
        targets: gesture && gesture.kind === 'precision' && !gesture.completed && gesture.failedAt === undefined ? this.gestureFigs(gesture).filter((_, i) => gesture.selected === null || i === gesture.selected).map((f) => ({ x: f.cx, y: f.cy })) : undefined,
        finger: gesture?.drawing ? gesture.points[gesture.points.length - 1] ?? null : this.rivalShieldFinger(pause),
      });
    }
    if (remaining > 0) {
      if (aim && target) {
        // (cambio 903, usuario) TU PRECISIÓN con figura: la mira sigue a la pelota hasta completar la figura y luego viaja SUAVE al objetivo
        const mine = pause.actor === this.player && !!gesture;
        // (usuario: "la mira debe seguir apuntando hasta que termine de decidir") mientras haces la X, la mira va APUNTANDO de una esquina a otra
        // (sin elegir: recorre las dos X; con una elegida: tiembla sobre ella) y al decidir viaja a la elegida
        if (mine && !gesture.completed && gesture.resultAt === undefined) aim.cursor.lerp(this.precisionScan(gesture), 1 - Math.exp(-deltaMs / 90));
        else aim.cursor.lerp(this.P(target.x, target.y), 1 - Math.exp(-deltaMs / (mine ? 110 : 24)));
        if (pause.actor === this.player) {
          // (usuario: al terminar la X siguen saliendo los 4 cuadros) con figura queda solo la X y la mira
          if (!gesture) this.drawPrecisionAim(aim, remaining, aim.selected === null ? pause.total : COMBO.precisionReleaseMs);
          else this.drawPrecisionAim(aim, remaining, gesture.completed ? COMBO.precisionReleaseMs : pause.total, true);
        }
      }
      if (aim && pause.actor !== this.player) this.drawRivalAim(pause); // (cambio 939) la mira del rival recorre tus esquinas
      if (pause.rivalG) this.drawRivalSpin(pause); // (cambio 940) la curva del EFECTO del rival
      return;
    }
    this.clearComboPause(false);
    this.comboGesturePerfect = gesture?.completed ?? true;
    // (usuario: "con lo que se alcanzó hacer bien sale la potencia y el efecto") 0..1: los círculos de la figura elegida que borraste (garabato = 0)
    this.comboGestureScore = this.gestureScore(gesture);
    this.comboNoFigure = !!gesture && gesture.selected === null;
    pause.fire(target);
    pause.actor.ch.releaseComboCharge();
  }

  private comboWhitePulse() {
    const token = ++this.comboWhiteToken;
    for (const sp of spritesIn(this.player.ch)) sp.setTintFill(0xffffff);
    this.time.delayedCall(120, () => {
      if (token === this.comboWhiteToken) this.clearComboWhite();
    });
  }

  /** Explosión de llegada de la energía: 1,5 s de destellos blancos y chispas, sin aro de suelo. */
  private comboReadyBurst() {
    const burstToken = ++this.comboReadyBurstToken;
    this.stopComboReadyGlow();
    if (this.cache.audio.exists('combo')) this.sound.play('combo', { volume: 0.82 });
    // Confirmación corta y reconocible de "Combo listo", además de la llegada
    // de la energía que ya usa combo.mp3.
    sfx(this, 'power-up', 0.55);

    const flash = () => {
      if (burstToken !== this.comboReadyBurstToken || this.playerCombo.used) return;
      const whiteToken = ++this.comboWhiteToken;
      for (const sp of spritesIn(this.player.ch)) sp.setTintFill(0xffffff);

      const p = project(this.player.x, this.player.y);
      const depth = this.player.ch.depth + 12;
      for (let i = 0; i < 26; i++) {
        const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const r = Phaser.Math.FloatBetween(6, 34);
        const spark = this.add.circle(p.sx + Phaser.Math.FloatBetween(-13, 13), p.sy - Phaser.Math.FloatBetween(26, 72), Phaser.Math.FloatBetween(1.5, 3.7), 0xffffff, 1)
          .setDepth(depth)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({
          targets: spark,
          x: spark.x + Math.cos(a) * r,
          y: spark.y + Math.sin(a) * r,
          alpha: 0,
          scale: Phaser.Math.FloatBetween(0.25, 0.65),
          duration: Phaser.Math.Between(240, 420),
          ease: 'Quad.easeOut',
          onComplete: () => spark.destroy(),
        });
      }
      this.time.delayedCall(145, () => {
        if (burstToken === this.comboReadyBurstToken && whiteToken === this.comboWhiteToken) this.clearComboWhite();
      });
    };

    // (07-12-2026, usuario) al llegarle la energía: un destello blanco y el BRILLO DE ESTRELLA (Mario Kart) 2,5 s; luego el pulso de siempre
    flash();
    this.starGlow(this.player);
    // el rival online (y el compañero del 2v2) también ve tu brillo
    const starTag = this.net2Tag(this.player);
    if (starTag) this.net?.sendAction('combo-ready', starTag);
    this.time.delayedCall(STAR_GLOW_MS, () => {
      if (burstToken !== this.comboReadyBurstToken || this.playerCombo.used) return;
      this.clearComboWhite();
      this.startComboReadyGlow();
    });
  }

  /** (07-12-2026) brillo de estrella sobre `a` (fx/starPowerFx.ts); uno a la vez por personaje y se corta al usar el COMBO */
  private starGlows = new Map<Actor, () => void>();
  private starGlow(a: Actor, ms = STAR_GLOW_MS) {
    this.starGlows.get(a)?.();
    const stop = starPowerGlow(this, a.ch, ms);
    this.starGlows.set(a, stop);
    this.time.delayedCall(ms + 50, () => this.starGlows.get(a) === stop && this.starGlows.delete(a));
  }
  private stopStarGlow(a: Actor) {
    this.starGlows.get(a)?.();
    this.starGlows.delete(a);
  }

  /** Cierra las copias visuales del aura al cambiar de fase para evitar sprites residuales. */
  private stopAllStarGlows() {
    for (const a of [...this.starGlows.keys()]) this.stopStarGlow(a);
    stopAllStarPowerGlows(this); // también los que ya no están en el mapa (referencia perdida)
  }

  private clearComboWhite() {
    this.comboWhiteToken++;
    for (const sp of spritesIn(this.player.ch)) sp.clearTint();
  }

  /** Pulso blanco mientras el combo sigue disponible. */
  private startComboReadyGlow() {
    this.stopComboReadyGlow();
    this.comboReadyGlow = this.time.addEvent({
      delay: 1500, loop: true, callback: () => {
        if (this.playerCombo.energy < COMBO.max || this.playerCombo.used) {
          this.stopComboReadyGlow();
          return;
        }
        this.comboWhitePulse();
      }
    });
  }

  private stopComboReadyGlow() {
    this.comboReadyGlow?.remove(false);
    this.comboReadyGlow = undefined;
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

  private updateHud() {
    this.board.setScore({
      labels: this.score.labels(),
      games: this.score.games,
      gameIndex: this.score.gameIndex,
      server: this.score.server,
      shortMatch: this.score.shortMatch,
      tiebreakTo: this.score.tiebreak?.points,
    });
  }

  private banner(text: string, color = '#ffffff', size = 64, hold = 900) {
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
  private stunTextLift() {
    return this.scale.height * 0.02;
  }

  private stunPop(a: Actor, text: string, color: string, size = 30) {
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

  /**
   * (14-11-2026) Dónde sale la precisión (ms) de un toque del Duelo Red: la del RIVAL sobre su cabeza y la TUYA bajo tus pies
   * (popText sube 50 px: se arranca más abajo para que no tape tu personaje).
   */
  private duelMsPos(who: Who) {
    if (who === 'bot') {
      const h = this.headPos(this.bot);
      return { x: h.x, y: h.y - 20 };
    }
    const p = project(this.player.x, this.player.y);
    return { x: p.sx, y: p.sy + 78 };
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
  private defFail(who: Who, code: string, remote = false) {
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
    const early = this.ball.s.x > NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH; // la pelota aún no llegó a la mitad de tu cuadro de saque
    const why = pl.racket ? 'racket' : this.serveLock ? 'serve' : this.phase !== 'rally' || this.lastHitter !== 'bot' || pl.vanished || early ? 'wait' : 'late';
    // (09-12-2026, usuario) CARGANDO GOLPE + DEFENSIVO: el DEFENSIVO manda; la carga se cancela ANTES (no cuenta como golpe para el Perfect Timing)
    if (this.charging && !guided) {
      this.stopCharge();
      this.timing.clear();
    }
    const ok = this.activateDash();
    if (ok) this.ev?.mark('defensive');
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
  private defBallHold = false;
  private defHoldUntil = 0;
  /** (red) hasta cuándo (performance.now) se retiene la pelota porque el rival usó su DEFENSIVO; su golpe (o 'ball-hold' 0) la suelta */
  private netBallHoldUntil = 0;
  /** (10-12-2026) ALAS DE FUEGO: hasta cuándo (performance.now) la pelota queda quieta mientras te preparas para saltar */
  private prepBallHoldUntil = 0;
  private activateDash(): boolean {
    if (!this.player.racket) this.skipPickup(this.player); // recogiendo la raqueta (ya no está en el suelo): el DEFENSIVO corta la recogida
    // (09-12-2026, usuario) solo se retiene si la pelota del rival ya pasó la red y avanzó hasta un poco antes de la mitad de tu cuadro de saque
    // (DEF_HOLD_DEPTH de la distancia red - línea de saque); antes de eso, el DEFENSIVO de siempre (previsión de su vuelo)
    const deep = this.ball.s.x <= NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
    // (09-12-2026, usuario: "me dejó activarlo muy antes") en el peloteo normal el DEFENSIVO no se activa hasta que la pelota del rival pasó la red y llegó
    // casi a la mitad de TU cuadro de saque (los puntos guiados del tutorial llevan sus propias reglas en activateDashCore)
    if (this.phase === 'rally' && this.lastHitter === 'bot' && !this.serving && !this.defGuided() && !deep) return false;
    // (09-12-2026, usuario) con la pelota ALTA (sobre DEF_HOLD_MAX_Z) no se retiene: el DEFENSIVO va a donde va a caer (dashPlan) y la devuelve al bajar
    this.defBallHold = !this.net2 && this.phase === 'rally' && this.lastHitter === 'bot' && !this.serving && this.ball.s.vx < 0 && deep && this.ball.s.z <= DEF_HOLD_MAX_Z && !!this.defContactNow(0);
    const ok = this.activateDashCore();
    if (ok && this.defBallHold && this.dashHit) {
      // se retiene lo que tarde su animación en llegar, con margen (si su golpe no sale, se suelta sola)
      const ms = Math.min(DEF_HOLD_MAX_MS, this.dashHit.t * 1000 + 900);
      this.defHoldUntil = performance.now() + ms;
      this.net?.sendAction('ball-hold', { ms });
    } else this.defBallHold = false;
    return ok;
  }
  /** ¿la pelota sigue retenida por tu DEFENSIVO? (mientras su golpe esté pendiente; si algo lo corta, se suelta sola) */
  /**
   * (09-12-2026, usuario: "el bot usa mucho el DEFENSIVO y casi siempre dice NO LLEGÓ") la misma pausa del DEFENSIVO para el BOT (solo contra el bot, sin
   * red): con su DEFENSIVO usado para esta pelota, cuando la pelota llega casi a la mitad de SU cuadro de saque se queda quieta hasta que él llega y
   * golpea (o pasan DEF_HOLD_MAX_MS). Mientras, el bot corre hasta ella (chaseTarget).
   */
  private botHoldUntil = 0;
  private botHoldBall: BallState | null = null;
  private botHoldZoneX() {
    return NET_X + (COURT.right - NET_X) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
  }
  private botDefHeld(): boolean {
    const s = this.ball.s;
    const can = !this.net && !this.doubles && this.phase === 'rally' && this.lastHitter === 'player' && !this.serving && this.brain.dashBall && !this.ball.power
      && s.vx > 0 && s.x >= this.botHoldZoneX() && s.z <= DEF_HOLD_MAX_Z && this.bounces < 2 && !this.bot.racket && this.bot.stun <= 0;
    if (!can) {
      this.botHoldBall = null;
      return false;
    }
    if (this.botHoldBall !== s) {
      this.botHoldBall = s;
      this.botHoldUntil = performance.now() + DEF_HOLD_MAX_MS;
    }
    return performance.now() < this.botHoldUntil;
  }
  /** ¿La pelota que viene llega a la zona de la pausa del bot (casi la mitad de su cuadro de saque) antes de su 2.º bote y a una altura que él alcanza? */
  private botHoldReachable(): boolean {
    if (this.net || this.doubles) return false;
    const s = { ...this.ball.s };
    let bounces = this.bounces;
    const zx = this.botHoldZoneX();
    for (let t = 0; t < 3; t += 1 / 60) {
      const ev = stepBall(s, 1 / 60);
      if (ev === 'net') return false;
      if (ev === 'bounce' && s.x > NET_X && ++bounces >= 2) return false;
      if (s.x >= zx && s.z <= DEF_HOLD_MAX_Z) return s.y >= Y_MIN - BOT_WIDE_RUN && s.y <= Y_MAX + BOT_WIDE_RUN && s.x <= B_X[1] + 40;
    }
    return false;
  }
  private defHeld(): boolean {
    if (!this.defBallHold) return false;
    if (this.dashHit && performance.now() < this.defHoldUntil && this.phase === 'rally' && this.lastHitter === 'bot') return true;
    this.releaseDefHold();
    return false;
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
    // VOLTERETA (dos volteretas en arco, revés al caer) y PATINAJE (patinas dejando un camino de hielo)
    if (getProfile().defensive === 'flip') return this.startFlip();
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
    this.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty };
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
  private shadowRun: { ch: Character; from: { x: number; y: number }; to: { x: number; y: number }; t: number; dur: number; ghosts: number; puff: { t: number } } | null = null;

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
    this.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty };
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
  private endShadowRun() {
    const r = this.shadowRun;
    if (!r) return;
    this.shadowRun = null;
    this.tweens.add({ targets: r.ch, alpha: 0, duration: 160, onComplete: () => r.ch.destroy() });
    if (this.player.vanished && !this.dashHit) this.player.vanished = false;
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
    this.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty };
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
    this.dashHit = { t: plan.t + (freeze ? prepS : 0), elapsed: 0, x: tx, y: ty, smashHit: true };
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
    else if (freeze && this.dashHit) this.dashHit.t -= prepS; // sin la hoja del SUPER SMASH despega al tiro: no hubo preparación que esperar
    return true;
  }
  private startMeteor(): boolean {
    return this.meteorCtl.startMeteor();
  }
  private meteorLandFx(x: number, y: number, mine: boolean, a?: Actor) {
    return this.meteorCtl.meteorLandFx(x, y, mine, a);
  }

  /** ALAS DE FUEGO (caída): explosión de fuego, agachado, temblor y vibración. Usuario y rival online. */
  private wingsLandFx(x: number, y: number, mine: boolean, a?: Actor) {
    wingsLand(this, x, y);
    if (a) this.landSquash(a);
    this.cameras.main.shake(190, mine ? 0.012 : 0.008);
    if (mine) navigator.vibrate?.([30, 20, 60]);
  }

  /**
   * SUPERSALTO / VOLTERETA (despegue): se agacha un instante y se estira al salir, como un salto de verdad (antes el dibujo subía rígido,
   * en la misma pose). Dura menos que el vuelo más corto (0,42 s), así que no se pisa con el agachado del aterrizaje. Usuario y rival online.
   */
  private takeoffSquash(a: Actor) {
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
  private jumpLandFx(x: number, y: number, mine = true, a?: Actor) {
    defFx.jumpLand(this, x, y);
    if (a) this.landSquash(a);
    this.cameras.main.shake(170, mine ? 0.011 : 0.007);
    if (mine) navigator.vibrate?.([30, 20, 50]);
  }


  /** SUPERSALTO (despegue): anillo de impulso, destello y polvo que sale disparado hacia los lados. Compartido: usuario y rival online. */
  private jumpTakeoffFx(x: number, y: number) {
    defFx.jumpTakeoff(this, x, y);
  }

  /**
   * SOMBRA (cambio de lugar): bocanada de humo negro que se abre donde estabas / donde apareces, con jirones morados que suben.
   * Va junto al portalFx del cambio, igual para usuario y rival online.
   */
  private shadowSmokeFx(x: number, y: number, big: boolean) {
    defFx.shadowSmoke(this, x, y, big);
  }

  /** SOMBRA: jirón de humo negro que deja el clon al correr (a lo sumo uno cada 45 ms). `at` = último instante en que soltó uno. */
  private shadowTrailPuff(ch: Character, at: { t: number }) {
    defFx.shadowTrailPuff(this, this.time.now, ch, at);
  }

  /** caminos de hielo vivos (PATINAJE): se quitan al empezar el punto siguiente */
  private iceTrails = new Set<IceTrail>();

  private newIceTrail() {
    const t = new IceTrail(this);
    this.iceTrails.add(t);
    t.onGone = () => this.iceTrails.delete(t);
    return t;
  }

  /**
   * VOLTERETA: llegas a la pelota dando dos volteretas laterales en arco (con un toque de suelo y polvo entre las dos), caes
   * agachado y devuelves con un REVÉS. Como el SUPERSALTO, no golpeas en el aire: la devolución queda asegurada (dashHit, con el
   * revés anticipado del DESTELLO). Los números están en logic/DefensiveMoves.ts.
   */
  private startFlip(): boolean {
    const pl = this.player;
    const plan = this.dashPlan(FLIP.airMin + FLIP.lead);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - FLIP.lead, FLIP.airMin, FLIP.airMax);
    this.stopCharge();
    stopMotion(this.motion);
    const from = { x: pl.x, y: pl.y };
    const to = { x: tx, y: ty };
    pl.vanished = true; // en el aire: sin moverse ni golpe normal
    pl.ch.setMoving(false, 0);
    this.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty, blink: true }; // devuelve con un revés al caer
    this.dustFx(pl.x, pl.y);
    this.takeoffSquash(pl);
    sfx(this, 'dash-jump');
    const h0 = this.headPos(pl);
    this.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    navigator.vibrate?.(25);
    this.net?.sendAction('defensive', { kind: 'flip', x: from.x, y: from.y, tx, ty, ms: dur * 1000 });
    const st = { k: 0, ghosts: 0, mid: false };
    this.tweens.add({
      targets: st,
      k: 1,
      duration: dur * 1000,
      ease: 'Linear',
      onUpdate: () => {
        if (!pl.vanished) return; // el punto terminó o se canceló
        const po = flipPose(from, to, st.k);
        pl.x = po.x;
        pl.y = po.y;
        pl.lift = po.lift;
        pl.spin = po.spin;
        if (!st.mid && st.k >= 0.5) {
          st.mid = true; // toque de suelo entre las dos volteretas
          this.dustFx(po.x, po.y);
          sfx(this, 'dash-jump', 0.6);
        }
        if (st.ghosts < 3 && st.k >= (st.ghosts + 1) / 4) {
          this.renderActorPose(pl);
          this.dashFx.ghost(pl.ch, st.ghosts++, pl.ch.depth);
        }
      },
      onComplete: () => {
        pl.lift = 0;
        pl.spin = undefined;
        if (!pl.vanished) return;
        pl.x = tx;
        pl.y = ty;
        pl.vanished = false;
        this.flipLandFx(pl, tx, ty);
      },
    });
    return true;
  }

  /** Caída de la VOLTERETA: polvo, ondita blanca y se agacha un instante (squat). `mine` = la tuya (con vibración). */
  private flipLandFx(a: Actor, x: number, y: number, mine = true) {
    defFx.flipLand(this, x, y);
    a.squat = 1;
    this.tweens.add({ targets: a, squat: 0, duration: 280, ease: 'Quad.easeOut' });
    this.cameras.main.shake(100, mine ? 0.005 : 0.003);
    if (mine) navigator.vibrate?.([20, 15, 35]);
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
    this.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty };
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
    this.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty, blink: true };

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
    this.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty, blink: true };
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
  private lightningWarp(a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, chg: number, out: number, inn: number) {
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
  private updateSlowmoHit(d: NonNullable<MatchScene['dashHit']>, dt: number) {
    return this.slowCtl.updateSlowmoHit(d, dt);
  }
  private slowmoCamera() {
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
  private netRemoteDog(d: ActionMsg['data']) {
    return this.dogCtl.netRemoteDog(d);
  }
  // (paso 6) vive en match/powers/DogDefenseCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private tickDogDef() {
    return this.dogCtl.tickDogDef();
  }
  private slowmoAbort() {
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
    const d = this.dashHit;
    if (!d) return;
    if (d.slowmo) {
      this.updateSlowmoHit(d, dt);
      return;
    }
    const s = this.ball.s;
    const pl = this.player;
    if (this.phase !== 'rally' || this.lastHitter === 'player' || this.rallyForcedShot || s.vx >= 0 || this.bounces >= 2 || s.x < P_X[0] - DASH_BACK_REACH) {
      this.dashHit = null;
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
      if (r === 'drop') this.dashHit = null;
      else if (r === 'force') {
        this.dashHit = null;
        this.forcedHit();
      }
      return;
    }
    d.elapsed += dt;
    if (this.serving || s.x >= NET_X || d.elapsed < d.t) return;
    if (d.flash) {
      if (this.flashReturn()) this.dashHit = null;
      return;
    }
    if (d.dog) {
      if (this.dogReturn()) this.dashHit = null;
      return;
    }
    if (this.defensiveContact(pl, s)) {
      this.dashHit = null;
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
    this.dashHit = { t: plan.t, elapsed: 0, x: plan.x, y: plan.y, sprint: true };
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

  private portalFx(x: number, y: number, col = 0x9b5cff, light = 0xe6d2ff) {
    defFx.portal(this, x, y, col, light);
  }

  /** (red) el rival tiene su ESPECIAL armado: se le ve el mismo brillo leve */
  private netRivalArmed = false;
  /** brillo leve alrededor del personaje con el ESPECIAL armado (jugador / rival en red) */
  private smashGlow: Record<'player' | 'bot' | 'mate', Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse | null> = { player: null, bot: null, mate: null };
  /** (19-11-2026) 2v2 online: el COMPAÑERO tiene su ESPECIAL armado (su mismo brillo leve, con el color de su poder) */
  private net2MateArmed = false;
  private net2MateEl: SmashPower = 'fire';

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
  private disarmUnusedSmash() {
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
  private net2NoCine(): boolean {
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

  /**
   * Cinemática del SMASH especial. Solo se llama desde checkHits con el contacto YA confirmado
   * (inReach) y el SMASH armado. Reserva el golpe: el jugador queda en la pose de preparación del
   * remate especial, todo se congela 1 s y al terminar se ejecuta playerHit() exactamente una vez,
   * con la pelota en el mismo sitio (dirección, potencia y Perfect Timing salen igual que sin pausa:
   * el reloj de simulación y el contacto no avanzan durante la cinemática).
   */
  // ---------------------------------------------------------------- INFERNO DRIVE
  /** Punto ganado: +1 de carga; al completarla el botón SMASH pasa a INFERNO DRIVE. */
  private onInfernoPoint() {
    if (!this.unlocked('ulti')) return; // ULTI bloqueada por nivel: no se carga
    const nowReady = this.inferno.onPointWon();
    this.smashBtn.setMeter(this.inferno.charge, INFERNO.pointsToCharge);
    if (nowReady) {
      this.smashBtn.setInferno(true);
      this.smashBtn.pulseMeter();
    }
  }

  /** Empieza una ULTI (la lanza `owner`): desde ya el otro lado no puede lanzar la suya (`victim` = quien la va a recibir). */
  private ultiStart(owner: Who, victim: Actor) {
    ensureElementFx(this); // (02-12-2026, rendimiento) texturas de viento / hielo listas antes del golpe
    // La ULTI anula un ESPECIAL que viene hacia quien la activa. Antes quedaban humo, rayos o la pelota elemental
    // del SMASH durante la concentración y se mezclaban con la cinemática de la ULTI.
    const returningSmash = this.ball.power && !this.infernoFlight
      && ((owner === 'player' && this.lastHitter === 'bot') || (owner === 'bot' && this.lastHitter === 'player'));
    if (returningSmash) {
      this.ball.setPower(false);
      this.ball.setIgnited(false);
      this.ball.setKind('normal');
      this.ball.quietFx = false;
      this.smoke.clear();
      this.elementFx.clear();
      this.superFlight = false;
    }
    this.ultiOwner = owner;
    this.ultiVictim = victim;
    this.ultiLanded = false;
    this.ultiSeenAt = this.time.now;
  }

  /** El golpe de la ULTI llegó a `a` (aturdido + raqueta fuera): ahora hay que esperar a que recupere la raqueta. */
  private ultiHit(a: Actor) {
    if (!this.ultiOwner) return;
    this.ultiLanded = true;
    this.ultiVictim = a;
  }

  /** ¿El que recibió la ULTI ya recuperó la raqueta y dejó el aturdido? */
  private ultiRecovered(): boolean {
    const v = this.ultiVictim;
    return !v || (!v.racket && v.stun <= 0);
  }

  /** ¿La ULTI de `side` está bloqueada porque el otro lado lanzó la suya primero y su golpe aún no se resolvió? */
  private ultiBlocked(side: Who): boolean {
    const o = this.ultiOwner;
    if (!o || o === side) return false;
    if (this.ultiLanded && this.ultiRecovered()) {
      this.ultiOwner = null; // ya recuperó la raqueta: se vuelve a habilitar
      return false;
    }
    return true;
  }

  /** Cada fotograma: la ULTI en juego se libera sola si su golpe no llegó a nadie (fuera, rebote…) o ya se recuperó la raqueta. */
  private ultiTick() {
    if (!this.ultiOwner) {
      this.ui.release('ulti'); // terminó la ULTI: los controles vuelven a su opacidad (paso 7, C: la que pidan los demás)
      return;
    }
    if (this.cineLock || this.infernoFlight) this.ultiSeenAt = this.time.now;
    else if (this.ultiLanded) {
      if (this.ultiRecovered()) this.ultiOwner = null;
    } else if (this.time.now - this.ultiSeenAt > 1000) this.ultiOwner = null;
  }

  /**
   * Llegó la ULTI del rival (red) mientras tengo la mía: si la mía ya salió y está en vuelo, la suya no vale (salió primero la mía). Si las dos
   * salieron a la vez (se cruzaron por la red), gana la del ANFITRIÓN: el invitado cancela la suya (sigue armada y con su carga) y muestra la del
   * anfitrión; el anfitrión ignora la del invitado. true = se muestra la del rival.
   */
  private ultiAcceptRemote(): boolean {
    if (this.ultiOwner !== 'player') return true;
    if (this.net?.role === 'host' || !this.cineLock) return false;
    if (this.legend) this.legendCancel();
    else this.cine.cancel();
    this.ultiOwner = null;
    return true;
  }

  /** Botón en modo INFERNO: arma la técnica (no consume la carga). */
  armInferno(): boolean {
    if (this.remateCine || this.remateFall) return false;
    if (this.net2NoCine()) return false;
    if (this.ultiBlocked('player')) return false; // el rival lanzó su ULTI primero: la tuya espera a que recupere la raqueta el que la recibe
    if (this.paused || this.cine.busy || this.legend || this.duel || this.phase !== 'rally' || this.smashArmed || this.player.vanished || !this.unlocked('ulti')) return false;
    if (this.player.racket) return this.noRacketHint();
    if (this.serveLock) return this.serveLockHint();
    if (!this.inferno.arm()) return false;
    this.smashBtn.setArmed(true);
    // (21-11-2026, usuario) al armar la ULTI estando cargando, se quita YA el panel de carga (no debe ensuciar la pantalla ni la ULTI)
    if (this.charging) this.stopCharge(false);
    return true;
  }

  /** Valida el contacto con el alcance especial (+25 %) y, si es viable, lanza la cinemática. */
  tryInferno(): boolean {
    if (this.cineLock || this.phase !== 'rally') return false;
    if (this.ultiBlocked('player')) return false; // sin ULTI contra ULTI (queda armada hasta que se libere)
    const pl = this.player;
    if (pl.vanished || pl.stun > 0) return false;
    const c = planInfernoContact({
      px: pl.x,
      py: pl.y,
      dir: pl.dir,
      ball: this.ball.s,
      hitRange: HIT_RANGE,
      maxZ: HIT_MAX_Z,
      bounds: { xMin: P_X[0], xMax: P_X[1], yMin: Y_MIN, yMax: Y_MAX },
    });
    if (!c) return false; // aún (o nunca) alcanzable: no se activa ni se consume
    this.startInferno(c);
    return true;
  }

  /**
   * Cinemática de 2 s: 0–1000 concentración (todo congelado) · 1000–1650 desplazamiento con 4 sombras
   * hasta la posición de contacto validada · 1650 golpe (una vez) y el partido sigue · hasta 2000 la luz vuelve.
   */
  startInferno(c: { x: number; y: number }) {
    this.ultiStart('player', this.bot); // la tuya salió primero: la ULTI del rival queda bloqueada hasta que recupere la raqueta
    this.ui.set('ulti', { controlsDim: ULTI_HUD_DIM }); // (21-11-2026, usuario) controles más opacos mientras dura la ULTI
    // (17-11-2026) ULTI LEGENDARIA (BOLA DE ENERGÍA): su cinemática extra (carga de 6 s, peloteo automático y bola final)
    if (isLegendaryInferno(getProfile().inferno)) {
      this.startLegend(c);
      return;
    }
    const pl = this.player;
    this.inferno.begin();
    this.stopCharge();
    // cargando: pose de espera con la raqueta atrás (la de "guardia" de siempre), congelada; el golpe
    // de máxima potencia arranca desde ahí al llegar a la pelota
    // NXO con la hoja del INFERNO: su pose de espera propia (frame 8); si no hay hoja, la guardia de siempre
    if (!pl.ch.infernoHold()) pl.ch.setCharging(true);
    const sprites = spritesIn(pl.ch);
    const from = { x: pl.x, y: pl.y };
    const D = INFERNO.dash;
    const dashSt = { sound: false };
    infernoSound.charge(this);
    // aspecto del poder elegido (fuego, hielo…): franja de la mirada, energía de la carga, sombras y golpe
    const el = getProfile().inferno;
    // franja con la mirada del personaje (NXO, MAI) apenas empieza el INFERNO (toda la cinemática, ~2 s)
    showInfernoGaze(this, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.gazeY(), getProfile().skin, el);
    this.ghosts.setLook(INFERNO_LOOK[el].ghostTint, INFERNO_LOOK[el].ghostRamp, this.doubles);
    this.cine.start({
      profile: infernoCine(el),
      freeze: this.doubles ? this.freezeSprites() : [...sprites, ...spritesIn(this.bot.ch)],
      executor: sprites,
      leadMs: 0, // la pose de espera no avanza: el golpe empieza al llegar
      focus: () => this.cineFocus(pl),
      onCancel: () => {
        pl.ch.infernoRelease();
        pl.ch.setCharging(false);
        this.ghosts.clear();
        this.inferno.abort();
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - INFERNO_PRE_MS) pl.ch.infernoPre();
        if (e < D.fromMs) return;
        this.inferno.phase = 'GHOST_DASH';
        this.infernoDashStep(e, pl, from, c, sprites, dashSt, el);
      },
      onHit: () => this.infernoImpact(c),
    });
    // en red: el rival ve la misma cinemática (desde dónde sale, a dónde llega y cuánto dura la parte congelada)
    // `power`: poder del INFERNO elegido, para que el rival vea la misma bola (el servidor reenvía `data` tal cual)
    this.net?.sendAction('inferno-cine', { x: from.x, y: from.y, tx: c.x, ty: c.y, ms: INFERNO_CINE.hitAtMs, power: getProfile().inferno });
  }

  /**
   * Desplazamiento fantasma del INFERNO DRIVE (compartido por la cinemática propia y por la del rival en red):
   * muy rápido pero visible, a velocidad constante (sombras repartidas por el camino) y sin teletransporte;
   * llega un poco antes del impacto. `st.sound`: el sonido y el inicio de las sombras salen una sola vez.
   */
  private infernoDashStep(e: number, a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, sprites: Phaser.GameObjects.Sprite[], st: { sound: boolean; flashed?: boolean }, el: InfernoElement = 'fire') {
    const D = INFERNO.dash;
    // RAYO: sin sombras. El cuerpo se carga de electricidad (brillante, con rayos) en su sitio y luego viaja como un
    // destello-rayo hasta la pelota; allí golpea con la pose de la ULTI de siempre
    // (18-11-2026, usuario) LUZ: igual que el RAYO (sin sombras, se teletransporta) pero todo blanco, con partículas blancas y sin electricidad
    // (18-11-2026, usuario) SOMBRA: lo mismo en oscuridad (cuerpo negro, sombras que irradian, estela oscura)
    if (el === 'lightning' || el === 'light' || el === 'shadow') {
      const light = el === 'light' || el === 'shadow';
      const anchor = () => {
        const f = project(a.x, a.y);
        return { x: f.sx, y: f.sy, headY: this.headPos(a).y };
      };
      if (!st.sound) {
        st.sound = true;
        infernoSound.dash(this);
        lightningBodyFx(this, anchor, D.toMs - D.fromMs + 450, a.ch, undefined, el === 'shadow' ? 'shadow' : light ? 'light' : false);
      }
      const u = Math.min(1, (e - D.fromMs) / (D.toMs - D.fromMs - 120));
      if (u < 0.5) {
        a.x = from.x;
        a.y = from.y;
      } else {
        if (!st.flashed) {
          st.flashed = true;
          const pa = project(from.x, from.y);
          const pb = project(to.x, to.y);
          const head = pa.sy - this.headPos(a).y;
          (el === 'shadow' ? shadowDashFlash : light ? lightDashFlash : lightningDashFlash)(this, pa.sx, pa.sy, pb.sx, pb.sy, pa.s, head);
        }
        a.x = to.x;
        a.y = to.y;
      }
      this.renderActors();
      return;
    }
    // (26-11-2026, usuario) ULTI DEFAULT: el mismo avance rápido hasta la pelota, pero SIN sombras de colores (la Default no lleva tanto estilo)
    const plain = el === 'default';
    if (!st.sound) {
      st.sound = true;
      infernoSound.dash(this);
      if (!plain) this.ghosts.begin(D.toMs - D.fromMs - 120);
    }
    const u = Math.min(1, (e - D.fromMs) / (D.toMs - D.fromMs - 120));
    a.x = from.x + (to.x - from.x) * u;
    a.y = from.y + (to.y - from.y) * u;
    this.renderActors();
    if (plain) return;
    // 4 sombras en posiciones anteriores reales (solo mientras se desplaza; luego se quedan y se desvanecen)
    if (u < 1) this.ghosts.record(sprites[0], a.ch.depth);
    else this.ghosts.end(Math.max(0, INFERNO_CINE.hitAtMs - e) + 60); // (29-11-2026, usuario) enteras hasta el impacto; luego se desvanecen
  }

  /**
   * Look del rival (el personaje que se ve al frente): en red el de SU personaje (opponent.skin; respaldo: rivalLook),
   * contra el BOT el otro personaje del catálogo. Sprite y mirada del INFERNO salen de aquí para que coincidan siempre.
   */
  private rivalLk() {
    if (this.vsOpp) return lookForSkin(this.vsOpp.skin, 'front', getProfile().skin);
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
  private gazeY(): number {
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

  /** Impacto de INFERNO DRIVE: golpe único, consumo de la carga y efectos. */
  private infernoImpact(c: { x: number; y: number }) {
    const pl = this.player;
    pl.x = c.x;
    pl.y = c.y;
    pl.ch.setCharging(false); // suelta la pose de espera: el golpe sigue desde la raqueta atrás
    this.ghosts.end();
    if (this.phase !== 'rally' || this.lastHitter === 'player') {
      pl.ch.infernoRelease();
      this.inferno.abort();
      return;
    }
    this.inferno.phase = 'SPECIAL_IMPACT';
    this.infernoPending = true;
    try {
      this.playerHit();
    } finally {
      this.infernoPending = false;
    }
    this.inferno.consume();
    this.infernoFlight = true;
    this.smashBtn.setArmed(false);
    this.smashBtn.setInferno(false);
    this.smashBtn.setMeter(0, INFERNO.pointsToCharge);
    const s = this.ball.s;
    const b = project(s.x, s.y, s.z);
    // la bola es la del poder elegido en PERSONALIZACIÓN (sin elegir: la del personaje, Mai = hielo)
    this.infernoEl = getProfile().inferno;
    this.fire.setElement(this.infernoEl);
    // (14-12-2026, usuario) METEORO (su golpe final): sin la hoja de la ULTI de fuego; el contacto de energía roja
    if (this.infernoEl === 'apocalipsis') apocalypseContactFx(this, b.sx, b.sy, b.s);
    else infernoImpactFx(this, b.sx, b.sy, b.s, this.infernoEl);
    infernoShake(this);
    infernoSound.impact(this, this.infernoEl);
    this.ball.quietFx = true; // la pelota es ahora la esfera de fuego (sin estela propia)
    this.infernoBounced = false; // su primer bote tendrá explosión de fuego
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

  /** ULTI LEGENDARIA propia (este teléfono la lanza): guion con semilla y la carga de 6 s. `c` = contacto validado de la ULTI. */
  private startLegend(c: { x: number; y: number }) {
    const pl = this.player;
    this.inferno.begin();
    this.stopCharge();
    // la semilla viaja como número de 'inferno-cine' (el servidor recorta los números a ±1e5)
    const seed = Math.floor(Math.random() * 99991);
    const bot = { x: this.bot.x, y: this.bot.y };
    const from = { x: pl.x, y: pl.y };
    // (17-11-2026, usuario) el que la lanza se ACERCA a la pelota como en las demás ULTIS (desplazamiento al contacto c) y desde ahí
    // pelotea; el rival se queda en su sitio (su fila)
    const power = legendPowerOf(getProfile().inferno);
    // (13-12-2026, usuario) APOCALIPSIS: sin el acercamiento a la pelota (golpea al cielo desde donde está)
    const at = power === 'apocalipsis' ? from : { x: c.x, y: c.y };
    const plan = legendPlan(power, at, bot, seed);
    this.legendCharge('player', from, plan, false, power);
    this.net?.sendAction('inferno-cine', { x: from.x, y: from.y, tx: at.x, ty: at.y, ms: ENERGY_MATCH_CINE.hitAtMs, power, bx: bot.x, by: bot.y, seed });
  }

  /** ULTI LEGENDARIA del rival (red): el mismo guion, espejado, visto desde aquí (mi jugador es la víctima, de espaldas). */
  private netRemoteLegend(d: ActionMsg['data']) {
    if (this.cine.active || this.legend || this.duel || this.phase !== 'rally') return;
    const from = this.netBotPos(d?.x, d?.y);
    const tx = Number(d?.tx);
    const ty = Number(d?.ty);
    const bx = Number(d?.bx);
    const by = Number(d?.by);
    const seed = Number(d?.seed);
    if (!from || ![tx, ty, bx, by, seed].every(Number.isFinite)) {
      this.netRemoteInfernoCine(d); // sin los datos del guion: la cinemática de la ULTI de siempre
      return;
    }
    // tx, ty = su contacto de la ULTI (en SUS coordenadas, las canónicas del guion): el mismo plan que calculó él
    const power = legendPowerOf(d?.power);
    const plan = legendPlan(power, { x: tx, y: ty }, { x: bx, y: by }, seed);
    this.netBotSnap(from);
    this.netDeferred = [];
    this.netRemoteCine = true; // su golpe (la ULTI) llega durante la cinemática: se descarta al terminar (ya se vio)
    // mi jugador queda donde lo veía el rival (los dos teléfonos ven el mismo peloteo)
    const pl = this.player;
    const vp = mirrorP({ x: bx, y: by }, { x: 0, y: 0 });
    this.stopCharge();
    stopMotion(this.motion);
    pl.x = vp.x;
    pl.y = vp.y;
    pl.ch.setMoving(false, 0);
    this.renderActors();
    this.legendCharge('bot', from, plan, true, power);
  }

  /** Punto del guion (canónico: el del teléfono que lanza) en ESTE teléfono. */
  legendLocal<T extends { x: number; y: number }>(run: LegendRun, p: T, out: T): T {
    if (run.mirror) return mirrorP(p, out);
    out.x = p.x;
    out.y = p.y;
    return out;
  }

  /** Carga de 6 s (los dos teléfonos): mirada, ZONA + aura fuerte, la carga propia y el desplazamiento al sitio de peloteo. */
  private legendCharge(att: Who, from: { x: number; y: number }, plan: EnergyRallyPlan, mirror: boolean, power: LegendRun['power'] = 'energy') {
    const A = att === 'player' ? this.player : this.bot;
    const V = att === 'player' ? this.bot : this.player;
    const run: LegendRun = {
      att,
      power,
      plan,
      mirror,
      stage: 'charge',
      t: 0,
      done: new Uint8Array(plan.shots.length),
      finalFired: false,
      zoneWas: false,
      auraWas: false,
      lastAt: performance.now(),
      pb: { x: 0, y: 0, z: 0 },
      pa: { x: 0, y: 0 },
      pv: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
      v0: { x: V.x, y: V.y },
      vTo: { x: 0, y: 0 },
    };
    this.legendLocal(run, plan.att, run.to);
    this.legendLocal(run, plan.vic, run.vTo);
    if (power === 'hurricane') ensureHurricaneFx(this); // (02-12-2026, rendimiento) las texturas de sus golpes se crean y suben a la GPU ahora, no en el 1.er golpe
    // (02-12-2026, rendimiento) la raqueta que suelta la víctima en el impacto final se dibujaba (generateTexture) en ese mismo fotograma
    ensureLooseRacket(this, V.ch.skinId);
    const to = run.to;
    this.legend = run;
    this.legendTodo = [];
    if (!A.ch.infernoHold()) A.ch.setCharging(true);
    const sprites = spritesIn(A.ch);
    const D = INFERNO.dash;
    const dashSt = { sound: false };
    infernoSound.charge(this);
    // (17-11-2026, usuario) la mirada dura LO MISMO que en las otras ULTIS (antes, casi toda la carga de 6 s)
    showInfernoGaze(this, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.gazeY(), this.skinOf(att === 'player' ? this.player : this.bot), power);
    this.ghosts.setLook(INFERNO_LOOK[power].ghostTint, INFERNO_LOOK[power].ghostRamp, this.doubles);
    this.legendZoneOn(run);
    // (09-12-2026, usuario) TORNADO: la MISMA carga del HURACÁN (sprite de concentración de la ULTI, oro y viento)
    const hurCharge = power === 'hurricane' || power === 'helicopter';
    const apocCharge = power === 'apocalipsis';
    if (apocCharge) ensureApocalipsisArt(this);
    // (14-12-2026, usuario) la misma ESTRELLA ROJA del golpe final mientras CARGA el primer golpe; se quita al golpear (apocStart)
    if (apocCharge) {
      run.apocChargeStar?.();
      run.apocChargeStar = starPowerGlow(this, A.ch, 60000, 'red', 500);
    }
    this.energyCine.setPalette(apocCharge ? APOC_CHARGE_PAL : hurCharge ? HURRICANE_COL_CHARGE : undefined, apocCharge ? APOCALIPSIS.chargeOrbs : undefined); // HURACÁN: la misma carga en oro y viento; APOCALIPSIS, en rojo y con más partículas
    this.energyCine.start();
    this.cine.start({
      profile: apocCharge ? APOCALIPSIS_MATCH_CINE : hurCharge ? HURRICANE_MATCH_CINE : ENERGY_MATCH_CINE, // (17-11-2026) 1,8 s (antes 6 s)
      freeze: this.doubles ? this.freezeSprites() : [...sprites, ...spritesIn(V.ch)], // 2v2: los cuatro (como las demás cinemáticas)
      executor: sprites,
      leadMs: 0,
      focus: () => this.cineFocus(A),
      onCancel: () => {
        A.ch.infernoRelease();
        A.ch.setCharging(false);
        this.ghosts.clear();
        this.legendEnd(true);
      },
      onFrame: (e) => {
        this.legendChargeFrame(run, A, e);
        if (e >= ENERGY_MATCH_CINE.hitAtMs - INFERNO_PRE_MS) A.ch.infernoPre();
        // el desplazamiento fantasma de la ULTI al final de la carga: el MISMO acercamiento a la pelota que las demás ULTIS (hasta el contacto).
        // El rival se queda en su sitio (solo se corre lo justo si el guion acotó su posición, pegado a una banda)
        const de = e - ENERGY_RALLY.dashShiftMs;
        if (de >= D.fromMs && power !== 'apocalipsis') {
          const u = Math.min(1, (de - D.fromMs) / (D.toMs - D.fromMs));
          V.x = run.v0.x + (run.vTo.x - run.v0.x) * u;
          V.y = run.v0.y + (run.vTo.y - run.v0.y) * u;
          this.infernoDashStep(de, A, from, to, sprites, dashSt, power);
        }
      },
      onHit: () => this.legendRallyStart(run),
    });
  }

  /** Actualiza la carga legendaria y la ZONA. Huracán usa su sprite en SmashCinematic. */
  private legendChargeFrame(run: LegendRun, A: Actor, e: number) {
    const now = performance.now();
    const dt = Math.min(0.05, (now - run.lastAt) / 1000);
    run.lastAt = now;
    // (09-12-2026, usuario) las tres ULTIS LEGENDARIAS: sprite de concentración (SmashCinematic) + partículas que llegan de lejos al cuerpo
    const of = Object.assign(this.orbFocusBuf, this.cineFocus(A)); // (rendimiento) siempre el mismo objeto: sin uno nuevo por cuadro
    of.feetY = 0;
    this.energyCine.drawOrbs(e / ENERGY_MATCH_K, of);
    this.legendZoneFrame(run, dt);
  }

  /** Enciende la ZONA del que la lanza (su ESTILO DE ZONA: rayo de los ojos + aura) con el aura más fuerte. */
  private legendZoneOn(run: LegendRun) {
    const side: ZoneSide = run.att;
    const fx = this.zoneFx[side];
    run.zoneWas = !!fx?.active;
    if (fx && !fx.active) fx.start();
    const aura = side === 'player' ? this.aura : this.botAura;
    run.auraWas = !!aura?.active;
    if (aura && !aura.active) aura.start(this.zoneLook[side].aura, true); // también la ELÉCTRICA (que no trae aura): la LEGENDARIA sí la enciende
    aura?.setBoost(1.9);
  }

  /** Aura y rayo de los ojos del que la lanza durante la cinemática (el update normal no corre). */
  legendZoneFrame(run: LegendRun, dt: number) {
    const side: ZoneSide = run.att;
    const a = side === 'player' ? this.player : this.bot;
    const aura = side === 'player' ? this.aura : this.botAura;
    aura?.update(dt);
    const fx = this.zoneFx[side];
    if (!fx?.active) return;
    this.renderZoneFx(dt, a, fx, side === 'player');
  }

  /** Apaga la ZONA de la cinemática (si no estaba ya en ZONA de verdad). */
  private legendZoneOff(run: LegendRun) {
    const side: ZoneSide = run.att;
    const aura = side === 'player' ? this.aura : this.botAura;
    aura?.setBoost(1);
    const inZone = this.zone.active(side);
    if (aura?.active && !run.auraWas && !inZone) aura.stop();
    const fx = this.zoneFx[side];
    if (fx?.active && !run.zoneWas && !inZone) fx.stop();
    if (run.power === 'helicopter' && run.helicopterSpin) {
      const look = this.zoneLook[side];
      if (aura && !aura.active && (run.auraWas || (inZone && !look.noAura))) aura.start(look.aura);
      if (fx && !fx.active && (run.zoneWas || inZone)) fx.start();
    }
  }

  /** Fin de la carga: empieza el peloteo automático (el partido sigue congelado: lo mueve tickLegend). */
  private legendRallyStart(run: LegendRun) {
    if (this.legend !== run) return;
    const A = run.att === 'player' ? this.player : this.bot;
    A.x = run.to.x;
    A.y = run.to.y;
    A.ch.setCharging(false);
    this.ghosts.end();
    if (this.phase !== 'rally') {
      this.legendEnd(true);
      return;
    }
    run.stage = 'rally';
    run.t = 0;
    this.energyCine.hideCharge();
    if (run.power === 'apocalipsis') {
      this.apocStart(run);
      return;
    }
    this.energyCine.setDark(ENERGY_CINE.darken);
    // la pelota del peloteo: la del golpe cargado al máximo (brillo y rayos, sin estela)
    this.fire.clear();
    this.infernoFlight = false;
    this.ball.quietFx = false;
    this.ball.setPower(false);
    this.ball.setKind('normal');
    this.ball.setMaxCharge(true);
    this.netCineSeen = true;
  }

  /** Cada fotograma del peloteo (partido congelado). `deltaMs` = tiempo del fotograma (se para con la pausa). */
  private tickLegend(deltaMs: number) {
    const run = this.legend!;
    if (run.stage !== 'rally') return;
    if (this.phase === 'over') {
      this.legendEnd(true);
      return;
    }
    const dtMs = Math.min(deltaMs, 50);
    run.t += dtMs;
    const t = run.t;
    if (run.plan.kind === 'hurricane') {
      this.tickHurricane(run, t, dtMs);
      return;
    }
    if (run.plan.kind === 'apocalipsis') {
      this.tickApocalipsis(run, dtMs);
      return;
    }
    const plan = run.plan;
    const R = ENERGY_RALLY;
    const A = run.att === 'player' ? this.player : this.bot;
    const V = run.att === 'player' ? this.bot : this.player;
    // posiciones del guion
    this.legendLocal(run, attackerAt(plan, t, run.pa), run.pa);
    A.x = run.pa.x;
    A.y = run.pa.y;
    this.legendLocal(run, victimAt(plan, t, run.pv), run.pv);
    V.x = run.pv.x;
    V.y = run.pv.y;
    // golpes, estiradas y contactos (cada uno una vez: bits de run.done)
    for (let i = 0; i < plan.shots.length; i++) {
      if (this.legend !== run) return; // el golpe final pudo cerrarla
      const sh = plan.shots[i];
      const d = run.done[i];
      // (09-12-2026, usuario: "no golpea en todas las pelotas") el 1.er golpe con el swing de la ULTI (ulti-1) y los demás del peloteo con golpes-3 (derecha
      // fuerte) ENTERO desde su cuadro 1: arranca ENERGY_FULL_LEAD_MS antes del contacto (lo que tarda ese clip en llegar a su impacto) y cada pelota tiene su
      // golpe aunque el anterior siga en curso (antes salía el revés en el 2.º y, con el golpe anterior sin terminar, a veces no golpeaba). El final, ulti-1
      const firstAtt = plan.shots.findIndex((q) => q.by === 'att' && !q.final) === i;
      const lead = sh.final || firstAtt ? R.swingLeadMs : ENERGY_FULL_LEAD_MS;
      if (sh.by === 'att' && !(d & 1) && t >= sh.t0 - lead) {
        run.done[i] |= 1;
        if (sh.final) this.legendFinalSwing(run, sh);
        else {
          A.ch.setCharging(false);
          A.ch.facing = 1;
          if (firstAtt && A.ch.infernoHold()) {
            A.ch.infernoPre();
            A.ch.swing(true, false, false, false);
          } else if (!A.ch.swingFull()) A.ch.swing(true, false, false, false);
        }
      }
      if (!(d & 2) && t >= sh.t0) {
        run.done[i] |= 2;
        if (sh.final) this.legendFinalLaunch(run, sh);
        else {
          shotBallAt(sh, sh.t0, run.pb);
          this.legendLocal(run, run.pb, run.pb);
          this.legendHitFx(run.pb.x, run.pb.y, run.pb.z, 1, undefined, 1, run.power); // (09-12-2026, usuario) BOLA DE ENERGÍA: el sprite de la ULTI en vez de los rayos
        }
      }
      // estirada del rival (la última lo deja tendido): lado de la pantalla hacia el que va la pelota
      if (sh.side && !(d & 4) && t >= sh.t1 - R.diveLeadMs) {
        run.done[i] |= 4;
        this.legendLocal(run, sh.to, run.pb);
        const side = run.pb.y > V.y ? 1 : -1;
        V.ch.facing = side;
        if (!V.ch.lunge(side, !!sh.lie)) this.legendLeanFallback(V, side, !!sh.lie);
      }
    }
    if (this.legend !== run) return;
    // la pelota
    const sh = shotAt(plan, t);
    shotBallAt(sh, t, run.pb);
    this.legendLocal(run, run.pb, run.pb);
    const s = this.ball.s;
    const fl = Math.max(1, sh.t1 - sh.t0) / 1000;
    const m = run.mirror ? -1 : 1;
    s.vx = (m * (sh.to.x - sh.from.x)) / fl;
    s.vy = (m * (sh.to.y - sh.from.y)) / fl;
    s.vz = 0;
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.pb.z;
    this.ball.render(dtMs / 1000);
    this.fire.update(s, run.finalFired, true);
    this.renderActors();
    this.legendZoneFrame(run, dtMs / 1000);
    // (17-11-2026) antes del golpe final la BOLA DE ENERGÍA CRECE en la raqueta (ENERGY_RALLY.growMs; la pelota espera ahí)
    const fin = plan.shots[plan.shots.length - 1];
    const g0 = fin.t0 - R.growMs;
    if (!run.finalFired && t >= g0 && t < fin.t0) {
      // (17-11-2026, usuario) el golpe final usa el swing de la ULTI (hoja ulti-1, inferno-swing), no el golpe potenciado:
      // al empezar a crecer la bola, el atacante vuelve a la pose de espera de la ULTI; su swing (legendFinalSwing) sale de ella
      if (!this.legendGrow) {
        A.ch.setCharging(false);
        A.ch.infernoHold();
      }
      if (t >= fin.t0 - INFERNO_PRE_MS) A.ch.infernoPre();
      this.legendGrow = true;
      // (17-11-2026, usuario) sin esfera en el personaje: partículas hacia él y rayos que le salen (energyBallCine.drawGrow); la bola
      // sale chica y crece durante su vuelo (finalMs) hasta su tamaño máximo
      const af = this.cineFocus(A);
      const afeet = project(A.x, A.y);
      this.energyCine.drawGrow(dtMs / 1000, (t - g0) / R.growMs, { x: af.x, y: af.y, racketX: af.racketX, racketY: af.racketY, s: af.s, hh: af.hh, depth: af.depth, feetY: afeet.sy });
      this.fire.energyGrowSec = R.finalMs / 1000;
    } else if (this.legendGrow) {
      this.legendGrow = false;
      this.energyCine.hideCharge(); // sale volando: la dibuja InfernoFire
    }
    this.energyCine.drawDark(t >= plan.endMs - 250 ? 0.12 : 0.38, dtMs / 1000);
    if (t >= plan.endMs) this.legendFinish(run);
  }
  // (paso 6) vive en match/powers/HurricaneCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private tickHurricane(run: LegendRun, t: number, dtMs: number) {
    return this.hurricaneCtl.tickHurricane(run, t, dtMs);
  }
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private apocStart(run: LegendRun) {
    return this.apocCtl.apocStart(run);
  }
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private tickApocalipsis(run: LegendRun, dtMs: number) {
    return this.apocCtl.tickApocalipsis(run, dtMs);
  }

  /**
   * (09-12-2026, usuario) HURACÁN: desde el cuadro 2 de golpes-8 en la T el cuerpo se va poniendo AMARILLO (silueta con opacidad creciente, fx/bodyTintFx.ts)
   * hasta que el tornado lo tapa y es la esfera. Se llama tras colocar a los actores.
   */
  legendBodyGlow(run: LegendRun, A: Actor, t: number) {
    const L = run.plan.lift;
    if (!L || run.hBroke) return;
    const HU = HURRICANE;
    const start = L.t0 - HU.prepHoldMs;
    const coverAt = HURRICANE_TORNADO_DELAY_MS + (HU.tornadoMs - HURRICANE_TORNADO_DELAY_MS) * (4 / TORNADO_ART.frames);
    const full = L.t0 + coverAt - 120;
    if (t < start || t >= full) return run.hGlow?.hide();
    const u = clamp((t - start) / Math.max(1, full - start), 0, 1);
    run.hGlow ??= new BodyTintFx(this, run.power === 'apocalipsis' ? APOC_SPHERE_COL.gold : HURRICANE_COL.gold);
    run.hGlow.update(A.ch, 0.92 * u, A.ch.depth);
  }

  /**
   * (09-12-2026, usuario) TORNADO: mientras espera en los cuadros 5 y 6 (de que la pelota llega arriba al golpe) aparece un ARO que se hace visible y se
   * cierra hasta la pelota; cuando se cierra, la pelota queda con energía. Se apaga con el golpe (legendFinalSwing).
   */
  legendHeliRing(run: LegendRun, t: number, from: number, to: number, depth: number) {
    if (t < from || t >= to) {
      run.heliRing?.hide();
      return;
    }
    const u = (t - from) / Math.max(1, to - from);
    const p = project(run.pb.x, run.pb.y, run.pb.z);
    run.heliRing ??= new HeliRingFx(this);
    run.heliRing.draw(u, p.sx, p.sy, p.s, depth); // (09-12-2026, usuario) POR DETRÁS del personaje
    if (u >= 0.7 && !run.heliCharged) {
      run.heliCharged = true;
      this.ball.setMaxCharge(true);
    }
  }

  tickHelicopterJump(run: LegendRun, actor: Actor, t: number): boolean {
    const lift = run.plan.lift!;
    const hop = run.plan.hop!;
    if (t < lift.t0) {
      // (09-12-2026, usuario) en la T: golpes-8 cuadro 1 (de pie) y, a prepAt, cuadro 2 (se agacha) con el zoom y la pausa (HELICOPTER.prepHoldMs)
      const move = run.plan.move;
      if (move && t >= move.t1) {
        const stage = t >= hop.prepAt ? 2 : 1;
        if ((run.heliStage ?? 0) < stage) {
          run.heliStage = stage;
          actor.ch.setMoving(false, 0);
          actor.ch.setCharging(false);
          if (!actor.ch.rematePose(stage - 1) && stage === 1 && !actor.ch.remateHold()) actor.ch.setCharging(true);
        }
      }
      return false;
    }
    if (!run.helicopterJump) {
      run.helicopterJump = true;
      actor.ch.setMoving(false, 0);
      actor.ch.setCharging(false);
      // despega con el cuadro 4 de golpes-8 (sin hoja especial: el salto de siempre)
      if (!actor.ch.rematePose(3) && !actor.ch.remateJump()) actor.ch.remateHold();
      this.energyCine.hideCharge();
      const takeoff = this.legendLocal(run, hop.from, { ...hop.from });
      // (09-12-2026, usuario) el salto con el polvo (y sonido) del SUPER SMASH
      defFx.superSmashTakeoff(this, takeoff.x, takeoff.y, actor.ch.depth);
    }
    const spinT = t - hop.spinAt;
    if (spinT < 0) return false;
    if (!run.helicopterSpin) {
      run.helicopterSpin = true;
      // (30-11-2026) arriba empieza a girar: el sonido del viento del HURACÁN hace de aspas (se corta en el golpe final, legendFinalLaunch)
      this.tornadoSndStart();
      sfx(this, 'dash-electirco-1', 0.7);
      // La Zona se oculta durante el giro y el remate.
      const aura = run.att === 'player' ? this.aura : this.botAura;
      aura?.stop();
      this.zoneFx[run.att]?.stop();
      run.helicopterRigSx = actor.ch.rig.scaleX;
    }
    if (!run.helicopterUpright && spinT >= HELICOPTER.spinMs) {
      run.helicopterUpright = true;
      actor.ch.rig.scaleX = run.helicopterRigSx ?? actor.ch.rig.scaleX;
    }
    const pose = helicopterPose(spinT, actor.ch.hasUprightHelicopterSheet);
    actor.spin = (run.mirror ? -1 : 1) * pose.tilt;
    const custom = run.helicopterCustom !== false && actor.ch.setHelicopterFrame(pose.frame);
    if (custom && pose.align) {
      const contact = run.plan.shots[2].from;
      actor.ch.alignHelicopterContact(actor, this.legendLocal(run, contact, { ...contact }), pose.align);
    }
    // El color elegido en el perfil solo corresponde al personaje local; el rival
    // conserva su hoja frontal y sus colores propios.
    if (custom && run.att === 'player' && run.helicopterCustom === undefined && getProfile().color !== 'classic') {
      applyCharColor(actor.ch, getProfile().color, this.skinOf(actor));
    }
    run.helicopterCustom = custom;
    if (spinT < HELICOPTER.spinMs) {
      if (!custom) actor.ch.rig.scaleX = (run.helicopterRigSx ?? 1) * (Math.floor(spinT / (HELICOPTER.turnMs / 2)) % 2 ? -1 : 1);
      run.helicopterLightning = drawTornadoSpinLightning(this, actor, spinT, run.mirror, run.helicopterLightning);
    } else if (run.helicopterLightning) {
      run.helicopterLightning.destroy();
      run.helicopterLightning = undefined;
    }
    return custom;
  }

  /**
   * (30-11-2026, usuario) HELICÓPTERO: acercamiento de la cámara al que la lanza desde el salto (HELICOPTER.zoom, entra en zoomInMs) y sigue su
   * salto en diagonal mientras gira; con el smash se aleja (zoomOutMs) para ver el trueno sobre el rival. Los dos teléfonos (el rival online
   * también se acerca a quien la lanza).
   */
  legendHeliCam(run: LegendRun, A: Actor, t: number) {
    const L = run.plan.lift;
    const fin = run.plan.shots[run.plan.shots.length - 1];
    // (09-12-2026) HURACÁN: la misma cámara con un zoom chico (HURRICANE.zoom) que empieza en el cuadro 2 de la T; TORNADO: la de siempre
    const hur = run.power !== 'helicopter';
    const start = hur && L ? L.t0 - HURRICANE.prepHoldMs : (run.plan.hop?.prepAt ?? L?.t0 ?? 0);
    if (!L || t < start) return;
    const H = hur ? { zoom: HURRICANE.zoom, zoomInMs: HURRICANE.zoomInMs, zoomOutMs: HELICOPTER.zoomOutMs } : HELICOPTER;
    const cam = this.cameras.main;
    const f = (run.camFrom ??= { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY });
    const kin = clamp((t - start) / H.zoomInMs, 0, 1); // (09-12-2026) el zoom empieza en la T, con el cuadro 2
    const kout = clamp((t - fin.t0) / H.zoomOutMs, 0, 1);
    const u = Math.min(kin, 1 - kout);
    const k = u * u * (3 - 2 * u);
    const p = project(A.x, A.y, (A.lift ?? 0) + 60);
    cam.setZoom(f.zoom * (1 + (H.zoom - 1) * k));
    cam.scrollX = f.x + (p.sx - cam.width / 2 - f.x) * k;
    cam.scrollY = f.y + (p.sy - cam.height / 2 - f.y) * k;
  }

  /**
   * Estirada del peloteo para un personaje SIN hoja de estiradas (hoy, MAI de frente: sus hojas nuevas están pendientes): el golpe de siempre
   * y el cuerpo que se tira hacia el lado de la pelota (como playerLunge sin hoja). En la última (lie) se queda caído hasta el golpe final.
   */
  legendLeanFallback(a: Actor, side: number, lie: boolean) {
    a.ch.swing();
    const rig = a.ch.rig;
    this.tweens.killTweensOf(rig);
    if (lie) {
      this.tweens.add({ targets: rig, angle: 72 * side, duration: 160, ease: 'Quad.easeOut' });
      return;
    }
    this.tweens.chain({
      targets: rig,
      tweens: [
        { angle: 42 * side, duration: 140, ease: 'Quad.easeOut' },
        { angle: 42 * side, duration: 120 },
        { angle: -8 * side, duration: 200, ease: 'Sine.easeInOut' },
        { angle: 0, duration: 160, ease: 'Sine.easeOut' },
      ],
    });
  }

  /** Golpe del peloteo (los dos): el del golpe cargado al máximo (destello fuerte, choque eléctrico y sonido). */
  legendHitFx(x: number, y: number, z: number, k = 1, snd?: string, vol = 1, el?: string) {
    this.hitFx(x, y, z, false, 1, !!snd); // con `snd` propio, sin el golpe-fuerte de siempre
    const p = project(x, y, z);
    // (09-12-2026, usuario) con el: el sprite del golpe de la ULTI (ulti-impact) en vez del choque eléctrico y el destello; sin la hoja, lo de siempre
    if (el && ultiImpactFx(this, el, p.sx, p.sy, p.s, 3502)) {
      if (snd) sfx(this, snd, vol);
      else sfx(this, 'electricidad', 0.6);
      return;
    }
    shockFx(this, p.sx, p.sy, p.s * k);
    if (snd) sfx(this, snd, vol);
    else sfx(this, 'electricidad', 0.6);
    this.maxContactFlash(p.sx, p.sy, p.s * k);
  }

  /** Empieza el golpe final (antes del contacto: la raqueta llega a su frame). La pelota espera en la raqueta. */
  legendFinalSwing(run: LegendRun, sh: RallyShot) {
    shotBallAt(sh, sh.t0, run.pb);
    this.legendLocal(run, run.pb, run.pb);
    const s = this.ball.s;
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.pb.z;
    this.ball.setMaxCharge(false);
    if (run.att === 'player') {
      // el golpe REAL de la ULTI (consume la carga; golpe y efectos de siempre con la bola de energía); su vuelo lo lleva el guion
      const pl = this.player;
      this.infernoImpact({ x: pl.x, y: pl.y });
      if (this.rallyForcedShot) {
        run.finalFired = true;
        this.legendEnd(true);
        return;
      }
      if (!this.infernoFlight) {
        this.legendEnd(true); // no pudo golpear (el punto cambió): se cancela sin más
        return;
      }
      run.finalFired = true;
      run.finalVel = { vx: s.vx, vy: s.vy, vz: s.vz }; // (03-12-2026) el tiro real (apuntado como toda ULTI); sale así en legendRelease
      // (03-12-2026, log AWS sala b21c: ULTI de JUN en el último punto = ¡FUERA! a mitad de la ULTI) el golpe se manda YA, con este tiro: antes
      // salía en el próximo fotograma, cuando el guion de la cinemática ya había puesto en la pelota la velocidad de SU peloteo (hacia el que la
      // lanza) y el otro teléfono, que ahora aplica ese golpe al soltar la cinemática, la veía irse hacia el fondo del atacante (FUERA)
      this.netFlushHit();
      // (21-11-2026, usuario) HURACÁN: tras el golpe se queda en el aire con la pose del golpe (frame 7) hasta caer (legendEnd lo suelta)
      if (run.power === 'hurricane' || run.power === 'apocalipsis') pl.ch.holdFollowThrough(HURRICANE.finishFrame); // (14-12-2026) APOCALIPSIS: ahora también remata en el aire
      // (13-12-2026) APOCALIPSIS: su golpe va en el suelo (el smash termina solo)
      // (21-11-2026, usuario) BOLA DE ENERGÍA: se queda con el frame 9 del swing de la ULTI (raqueta del último golpe) 1 s y luego siguen sus sprites
      else if (run.power === 'energy') pl.ch.holdFollowThrough(ENERGY_RALLY.finishFrame, ENERGY_RALLY.finishHoldMs);
    } else {
      // el rival (red): su golpe de la ULTI, como lo ve aquí netApplyHit (su golpe real se descarta al terminar)
      const bt = this.bot;
      bt.ch.setCharging(false);
      // HURACÁN: el smash por arriba (remate con salto), como en su teléfono
      if (run.power !== 'energy') {
        bt.ch.swing(true, true, true, false);
        bt.ch.holdFollowThrough(HURRICANE.finishFrame);
      } else {
        // (19-11-2026, usuario) el golpe final usa el SWING DE LA ULTI (hoja ulti-1, clip inferno-swing), como en su teléfono: swing() solo lo
        // elige si viene de la pose de espera de la ULTI, así que se asegura aquí (si algo la soltó durante la carga, salía el golpe cargado)
        bt.ch.infernoHold();
        bt.ch.infernoPre();
        bt.ch.swing(true, false, false, false);
        bt.ch.holdFollowThrough(ENERGY_RALLY.finishFrame, ENERGY_RALLY.finishHoldMs); // el rival online: la misma pose 1 s
      }
    }
  }

  /** Sale la BOLA DE ENERGÍA (contacto del golpe final). */
  legendFinalLaunch(run: LegendRun, sh: RallyShot) {
    this.tornadoSndStop(true); // HURACÁN: el sonido del tornado termina con el golpe final (usuario y rival online)
    if (run.power === 'helicopter') {
      this.legendLocal(run, sh.from, run.pb);
      const p = project(run.pb.x, run.pb.y, sh.from.z);
      const attacker = run.att === 'player' ? this.player : this.bot;
      electricWave(this, p.sx, p.sy, p.s, attacker.ch.depth + 4);
    }
    if (run.att === 'player') return void this.legendRelease(run, sh); // aquí ya lo hizo infernoImpact (efectos del golpe incluidos)
    shotBallAt(sh, sh.t0, run.pb);
    this.legendLocal(run, run.pb, run.pb);
    if (this.rallyRemaining === 0 && this.net?.role === 'host') {
      this.legendEnd(true);
      Object.assign(this.ball.s, { x: run.pb.x, y: run.pb.y, z: run.pb.z });
      this.ball.setPower(false);
      this.ball.setKind('normal');
      this.recordHit('bot', true);
      this.bounces = 0;
      return;
    }
    const el = run.power;
    this.infernoEl = el;
    this.fire.setElement(el);
    this.ball.setPower(true);
    this.ball.quietFx = true;
    const b = project(run.pb.x, run.pb.y, run.pb.z);
    this.hitFx(run.pb.x, run.pb.y, run.pb.z, true, 0.15, true, el);
    infernoImpactFx(this, b.sx, b.sy, b.s, el);
    infernoShake(this);
    infernoSound.impact(this, el);
    run.finalFired = true;
    this.legendRelease(run, sh);
  }

  /**
   * (03-12-2026, usuario: "las legendarias casi siempre impactan al rival") al salir el GOLPE FINAL de la ULTI LEGENDARIA (ENERGÍA, HURACÁN,
   * TORNADO) la cinemática se SUELTA: el rival se levanta y puede moverse, y la pelota vuela con el tiro REAL de la ULTI (apuntado como en toda
   * ULTI). Si el rival la alcanza, el impacto de siempre (aturdido + raqueta fuera); si no, puede ser punto directo. Antes el guion la llevaba
   * siempre al rival tendido (legendFinish). Usuario, y rival online (su golpe real, que llegó durante la cinemática, se aplica ahora).
   */
  private legendRelease(run: LegendRun, sh: RallyShot) {
    if (this.legend !== run) return;
    const s = this.ball.s;
    if (run.att === 'player') {
      shotBallAt(sh, sh.t0, run.pb);
      this.legendLocal(run, run.pb, run.pb);
      s.x = run.pb.x;
      s.y = run.pb.y;
      s.z = run.pb.z;
      if (run.finalVel) Object.assign(s, run.finalVel);
    }
    const V = run.att === 'player' ? this.bot : this.player;
    this.legendEnd(false);
    // el rival se levanta (estaba tendido tras sus estiradas / el golpe de viento)
    this.tweens.killTweensOf(V);
    V.lift = 0;
    if (run.power === 'apocalipsis') {
      // (13-12-2026, usuario) APOCALIPSIS: sigue aturdido y sin raqueta (el dibujo del meteorito) hasta que le llega el golpe real de la ULTI;
      // quieto mientras tanto. Si el golpe no lo alcanza, se levanta solo (apocVictimTick)
      const hold = APOCALIPSIS.finalMs + 900;
      V.stun = Math.max(V.stun, hold / 1000);
      this.apocVictim = { a: V, until: this.time.now + hold };
    } else V.ch.resetPose();
    const todo = this.legendTodo;
    this.legendTodo = [];
    for (const f of todo) f();
    if (run.att === 'bot') this.netEndRemoteCine(false); // su golpe real de la ULTI (diferido) sale ahora
  }

  /** Llegó la BOLA DE ENERGÍA al rival tendido: el impacto de siempre de la ULTI y el partido sigue. */
  legendFinish(run: LegendRun) {
    const s = this.ball.s;
    this.legendLocal(run, run.plan.hit, run.pb);
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.plan.hit.z;
    // (17-11-2026) llegada DESTRUCTIVA (EnergyImpactFx: estrella, columna, ondas y grietas en el suelo, esquirlas, brasas y trozos de
    // cancha) + destello y sacudida fuertes, además del impacto de siempre de la ULTI. Sin hit-stop: el partido/red siguen su reloj
    const hp = project(run.pb.x, run.pb.y, run.plan.hit.z);
    if (run.power === 'helicopter') {
      // El teléfono del atacante online ya muestra aquí el impacto antes de recibir el aviso de aturdido.
      if (run.att === 'player' && this.net) {
        const feet = project(this.bot.x, this.bot.y);
        powerImpactFx(this, 'inferno', feet.sx, hp.sy, feet.s, 'helicopter', feet.sy);
      }
    } else if (run.power === 'hurricane') {
      // HURACÁN: el rival tendido recibe el smash: golpe contra el suelo con viento y destello amarillo (más el impacto de la ULTI de siempre)
      const fp = project(run.pb.x, run.pb.y);
      wallKnockFx(this, fp.sx, fp.sy, fp.s * 1.3);
      this.cameras.main.flash(110, 255, 246, 200);
    } else {
      this.energyImpact.play(hp.sx, hp.sy, project(run.pb.x, run.pb.y).sy, hp.s);
      this.cameras.main.flash(220, 240, 253, 255);
    }
    this.cameras.main.shake(420, 0.024);
    this.legendEnd(false);
    if (run.att === 'player') {
      if (!this.net) {
        this.fireImpact(); // aturdido + raqueta fuera + devolución floja (lo de siempre de la ULTI)
        return;
      }
      // red: el impacto lo aplica el teléfono del rival (al terminar su cinemática); aquí se ve ya
      this.netBotStunned(stunMsFor('inferno'), 'inferno');
      this.legendStunShownAt = performance.now();
      this.ball.setPower(false);
      s.vx = 0;
      s.vy = 0;
      s.vz = 0;
      const todo = this.legendTodo;
      this.legendTodo = [];
      for (const f of todo) f();
      return;
    }
    // soy la víctima: el golpe de la ULTI que llegó durante la cinemática ya se vio (se descarta) y recibo el impacto
    this.netEndRemoteCine(true);
    this.legendDropHitUntil = performance.now() + 2500;
    this.lastHitter = 'bot';
    this.infernoFlight = true;
    this.infernoEl = run.power;
    this.ball.setPower(true);
    this.playerImpact();
  }

  /** Cierra la cinemática LEGENDARIA. `cancel` = cortada (punto repetido, fin de partido…): sin impacto. */
  private legendEnd(cancel: boolean) {
    const run = this.legend;
    if (!run) return;
    this.legend = null;
    this.legendGrow = false;
    this.tornadoSndStop(false); // por si se cortó antes del golpe final (punto repetido, fin de partido…)
    this.energyCine.hideCharge();
    this.legendFade = true; // la penumbra se va sola (update)
    this.legendZoneOff(run);
    this.netCineSeen = true;
    // HURACÁN: fuera el tornado y la esfera; el que la lanza vuelve al suelo
    this.tornado.hide();
    this.tornadoImg?.hide();
    this.fire.hurricaneScale = 1.25;
    this.fire.hurricaneSpin = 1; // (19-11-2026) por si se cortó en el vuelo del 1.er golpe (bola más grande)
    this.windSphere.hide();
    this.energyCine.setPalette();
    if (run.power === 'apocalipsis') {
      // (13-12-2026) tras el último golpe el cráter se desvanece; cortado antes, fuera todo
      if (cancel || !run.finalFired) this.apoc?.destroy();
      else this.apoc?.releaseCrater();
      if (run.camFrom) this.cameras.main.setZoom(run.camFrom.zoom).setScroll(run.camFrom.x, run.camFrom.y); // la cámara vuelve a como estaba
      this.apoc = null;
      this.apocHideUi(false); // (14-12-2026) vuelven los controles
      if (cancel) run.apocStar?.(); // cortado: fuera el brillo rojo del salto
      run.apocChargeStar?.();
      run.apocChargeStar = undefined;
      run.apocRingG?.destroy();
      run.apocRingG = undefined;
      this.ui.release('apoc'); // (paso 7)
      this.ball.sprite.setVisible(true);
      this.ball.shadow.setVisible(true);
      this.legendFade = !!run.apocDark; // (14-12-2026) la oscuridad del salto se va sola
      if (cancel) (run.att === 'player' ? this.player : this.bot).ch.releaseFollowThrough();
    }
    {
      const A = run.att === 'player' ? this.player : this.bot;
      // (09-12-2026, usuario) HURACÁN: la caída sigue tras el guion (lift.down1 pasa de endMs), despacio y en el frame 7 del smash hasta tocar el suelo
      const hurFall = (run.power === 'hurricane' || run.power === 'apocalipsis') && !cancel; // (14-12-2026) APOCALIPSIS: también salta
      const landingMs = (run.power === 'helicopter' || hurFall) && !cancel ? Math.max(0, (run.plan.lift?.down1 ?? run.t) - run.t) : 0;
      if (run.power === 'helicopter') {
        A.spin = 0;
        run.helicopterLightning?.destroy();
        run.heliRing?.destroy();
        run.heliRing = undefined;
        if (!A.lift || landingMs <= HELICOPTER_GUARD_LEAD_MS || !run.helicopterCustom) A.ch.setHelicopterFrame();
        A.ch.setCharging(false);
        A.ch.releaseRemate();
        if (run.helicopterRigSx !== undefined) A.ch.rig.scaleX = run.helicopterRigSx; // (se cortó en pleno giro sin hoja)
        const f = run.camFrom;
        if (f) this.cameras.main.setZoom(f.zoom).setScroll(f.x, f.y); // la cámara vuelve a donde estaba
        if (cancel) A.ch.resetPose();
      }
      A.ch.setAlpha(1); // (18-11-2026) por si se cortó dentro del tornado / convertido en la esfera
      if (run.power === 'hurricane' && run.camFrom) this.cameras.main.setZoom(run.camFrom.zoom).setScroll(run.camFrom.x, run.camFrom.y); // (09-12-2026) la cámara vuelve a donde estaba
      run.hGlow?.destroy(); // (09-12-2026) por si se cortó mientras se ponía amarillo
      run.hGlow = undefined;
      // (21-11-2026) HURACÁN: cayó al suelo (o se cortó): suelta la pose del golpe y sigue con sus sprites. BOLA DE ENERGÍA: su pose dura 1 s
      // (la suelta sola) y solo se corta aquí si la cinemática se cancela
      // HURACÁN sin cortar: se suelta al tocar el suelo (abajo)
      if ((run.power !== 'energy' && !(hurFall && A.lift)) || cancel) A.ch.releaseFollowThrough();
      if (run.hMove === 1) A.ch.setMoving(false, 0);
      if (A.lift && hurFall) {
        // la misma curva del guion (attackerLiftAt) desde donde quedó hasta el suelo
        this.tweens.killTweensOf(A);
        const plan = run.plan;
        const t0 = run.t;
        // (tween SOBRE el actor: si algo lo corta con killTweensOf(A) —fin de punto, reinicio— la caída se detiene con él)
        this.tweens.add({
          targets: A, lift: 0, duration: Math.max(1, landingMs),
          onUpdate: (tw) => { A.lift = attackerLiftAt(plan, t0 + tw.progress * landingMs); },
          onComplete: () => {
            A.lift = 0;
            A.ch.releaseFollowThrough();
          },
        });
      } else if (A.lift) {
        this.tweens.killTweensOf(A);
        const descentMs = landingMs || 200;
        const guardProgress = 1 - HELICOPTER_GUARD_LEAD_MS / descentMs;
        const keepTornadoPose = landingMs > HELICOPTER_GUARD_LEAD_MS && run.helicopterCustom;
        this.tweens.add({
          targets: A, lift: 0, duration: descentMs, ease: landingMs ? 'Linear' : 'Quad.easeIn',
          onUpdate: keepTornadoPose ? (tween) => {
            if (tween.progress >= guardProgress) A.ch.setHelicopterFrame();
          } : undefined,
          onComplete: () => {
            if (keepTornadoPose) A.ch.setHelicopterFrame();
            // (09-12-2026, usuario) TORNADO: al caer tras el último golpe, el aterrizaje del SUPERSALTO (sprite en el suelo, grietas y temblor)
            if (run.power === 'helicopter' && landingMs > 0) this.jumpLandFx(A.x, A.y, run.att === 'player');
          },
        });
      }
    }
    {
      // sin hoja de estiradas (legendLeanFallback) quedó caído de lado: se endereza
      const rig = (run.att === 'player' ? this.bot : this.player).ch.rig;
      if (Math.abs(rig.angle) > 40) {
        this.tweens.killTweensOf(rig);
        this.tweens.add({ targets: rig, angle: 0, duration: 260, ease: 'Back.easeOut' });
      }
    }
    if (!cancel) return;
    this.energyCine.hide();
    this.legendFade = false;
    const V = run.att === 'player' ? this.bot : this.player;
    if (run.stage === 'rally') {
      V.ch.resetPose(); // por si quedó tendido
      this.ball.setMaxCharge(false);
      if (!run.finalFired) {
        this.fire.clear();
        this.ball.quietFx = false;
      }
    }
    if (run.att === 'player' && !run.finalFired) this.inferno.abort();
    if (run.att === 'bot') this.netEndRemoteCine(true);
    const todo = this.legendTodo;
    this.legendTodo = [];
    for (const f of todo) f();
  }

  /** Corta la cinemática LEGENDARIA si hay una (punto repetido, duelo, fin). */
  private legendCancel() {
    const run = this.legend;
    if (!run) return;
    if (run.stage === 'charge' && this.cine.active) this.cine.cancel(); // su onCancel la cierra
    else this.legendEnd(true);
  }

  /** SMASH / INFERNO: ¿remate por arriba (con salto)? SOLO si la pelota llega en globo; si no, golpe fuerte. */
  private powerOverhead(s: BallState) {
    return this.ball.shotKind === 'lob' || this.lob.qualifies('player', this.player.x, this.player.y, s);
  }

  /** La pelota que va a volar es un SMASH de este poder: su aspecto (pelota, humo) y el de su impacto (fuego / hielo). */
  private setSmashFlight(el: SmashPower) {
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
    const kind: PowerKind = this.infernoFlight ? 'inferno' : 'smash';
    const comboResist = this.time.now < (this.comboBotResistUntil.get(b) ?? 0);
    const stunMs = (resist ? RESIST_STUN_MS : stunMsFor(kind)) * (comboResist ? COMBO.resistStunFactor : 1);
    const blocked = kind === 'smash' && comboResist && this.playComboBlock(b, stunMs);
    // impacto contra el rival ANTES de botar: este es su efecto (no habrá explosión de suelo)
    this.infernoFlight = false;
    this.infernoBounced = true;
    this.ball.quietFx = false;
    this.fire.clear(); // la bola de fuego desaparece en el impacto: sigue la pelota normal
    // explosión: SMASH centrada en el rival (media altura); INFERNO en el punto de contacto de la bola de fuego
    const feet = project(b.x, b.y);
    const head = this.headPos(b);
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    // (19-11-2026, usuario) el IMPACTO del golpe recibido se ve NÍTIDO sobre la niebla del aturdido (antes quedaba difuminado):
    // todo lo que se cree en los próximos 0,9 s (explosión, chispas, destellos con retraso) va a la cámara nítida
    this.stunFog.keepNew(new Set(this.children.list), 900);
    if (!blocked) powerImpactFx(this, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.infernoEl : this.smashFlightEl, kind === 'inferno' ? feet.sy : undefined); // ULTI: el suelo real bajo sus pies (la huella del impacto)
    if (kind === 'smash' && !blocked) this.tutorialBotSurprisedBySmash();
    // (19-11-2026, usuario) la bola de la ULTI se acaba en el impacto (como en fireImpact): si no, la devolución floja salía hacia el otro
    // teléfono marcada como ULTI (`inferno` en el golpe) y quien devolvía ese globo quedaba TAMBIÉN aturdido y sin raqueta
    this.infernoFlight = false;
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
    this.bounces = 0;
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
      this.netHit = { charged: false, overhead: false, volley: false, impact: true };
      this.netHitPending = true;
      this.netHitA = tag.a;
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
  private skyHideUi(on: boolean) {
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

  /** ULTI de RAYO / VIENTO: el aturdido lleva encima su efecto (electrocutado / remolino) mientras dura. */
  private ultiStunOn(a: Actor, ms: number) {
    this.ultiHit(a); // el golpe de la ULTI llegó: la del otro lado se habilita cuando `a` recupere la raqueta
    ultiStunFx(this, this.infernoEl, () => {
      if (a.vanished || a.launched) return null; // ya salió volando: su efecto de aturdido se va con él
      const f = project(a.x, a.y);
      return { x: f.sx, y: f.sy, headY: this.headPos(a).y };
    }, ms);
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
  private resistAuraFx(a: Actor) {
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

  private resistAura: { bubble: Phaser.GameObjects.Container; x: number; y: number; at: number; dy: number; r: number; col: number } | null = null;
  /** quita el escudo sin explosión (pausa cortada, fin de punto) */
  private resistShieldClear() {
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

  private playComboBlock(a: Actor, ms: number): boolean {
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
    const kind: PowerKind = this.infernoFlight ? 'inferno' : 'smash';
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
      this.netHit = { charged: false, overhead: false, volley: false, impact: true, combo: comboReturn };
    }
    this.stopCharge();
    this.timing.clear();
    this.infernoBounced = true; // el impacto directo ya es su efecto: no habrá explosión de suelo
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
      powerImpactFx(this, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.infernoEl : this.smashFlightEl, kind === 'inferno' ? feet.sy : undefined);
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
    this.recordHit('player', defensive || !!this.dashHit || !!this.dashRun);
    // (usuario: "se duplica RESISTENCIA") con el bloqueo ya sale el ¡RESISTENCIA! grande (stunTxt, abajo): sin el nombre del COMBO encima
    if (comboReturn && !(comboResist && (blocked || comboLessonResist))) this.comboNameText(pl);
    this.bounces = 0;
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
  private maxPush(a: Actor) {
    return this.zoneCtl.maxPush(a);
  }
  zonePush(a: Actor, alreadyOnGround = false, extraMs = 0, sync = false, distanceK = 1, zoneBy?: ZoneSide) {
    return this.zoneCtl.zonePush(a, alreadyOnGround, extraMs, sync, distanceK, zoneBy);
  }
  private netRemoteBump(a: Actor, data?: ActionMsg['data']) {
    return this.zoneCtl.netRemoteBump(a, data);
  }

  private isRemoteMaxSide(h: HitMsg): boolean {
    return h.kind === 'hit' && h.shotKind === 'side' && !!h.shock && h.charged && !h.power && !h.inferno && !h.impact && !h.lunge && !h.spinCombo && !h.rallyFault;
  }

  // ================================================================ DUELO RED ("subir a la red")
  // Reglas y números: src/logic/NetDuel.ts (NET_DUEL). Efectos: src/fx/NetDuelFx.ts. Docs: docs/MULTIJUGADOR.md.
  //   1) INICIO (cinemática sin efectos: partido congelado, las dos miradas, "DUELO RED", la cámara se acerca a la red y se bloquean
  //      DEFENSIVO y ESPECIAL) → 2) 3 RONDAS (peloteo automático de 2-3 golpes + el aro que se cierra; cada uno toca el botón de golpe,
  //      medido en ms) → 3) gana el que gane más rondas (empate: el que recibía) → 4) GLOBO DISPARADO a la esquina, con un tiempo de
  //      vuelo ajustado al rival. Dura < NET_DUEL.maxMs (8 s) y SIEMPRE termina en ese globo; luego el punto sigue normal.
  // Online: decide el teléfono que RECIBE la pelota (juez). 'duel-start' (con el plan de golpes), 'duel-tap' (error en ms de cada toque,
  // medido contra el aro de SU teléfono), 'duel-round' (resultado de cada ronda), 'duel-result' (ganador) y 'duel-aim' (lado del globo);
  // el globo lo manda el ganador como game:hit (shock + lob) y el otro teléfono lo ve como cualquier golpe.

  /** ¿Empieza un duelo en este fotograma? Con la pelota yendo hacia uno de los dos y el que la recibe en la red. */
  private duelCheck() {
    if (this.tutorial && getPlayer().level < TUTORIAL_DUEL_LEVEL) return; // (25-11-2026, usuario) tutorial: el DUELO RED se enseña en el nivel 11; antes no sale
    if (this.duel || this.duelUsed || this.phase !== 'rally' || this.paused || devFlagOn('dev.netDuelOff')) return;
    const s = this.ball.s;
    let receiver: Who | null = null;
    if (this.lastHitter === 'bot' && s.x < NET_X && s.vx < 0) receiver = 'player';
    else if (this.lastHitter === 'player' && s.x > NET_X && s.vx > 0) receiver = 'bot';
    if (!receiver) return;
    // en red lo decide el teléfono que recibe la pelota: si la recibe el rival, aquí llegará 'duel-start'
    if (this.net && receiver === 'bot') return;
    const pl = this.player;
    const bt = this.bot;
    const rx = receiver === 'player' ? pl : bt;
    const busy =
      this.cine.busy ||
      this.legend !== null ||
      this.remateCine !== null ||
      this.botRemate !== null ||
      this.netRemateOn ||
      this.netRemoteCine ||
      this.dashRun !== null ||
      this.dashHit !== null ||
      this.lungeAt > 0 ||
      this.infernoPending ||
      // (09-12-2026, usuario: "no se activó el DUELO RED en el online") tener el ESPECIAL o la ULTI ARMADOS (el tuyo o el del rival) ya no lo impide: solo
      // lanzarlos. Con partidas largas casi siempre había uno armado y el duelo no salía nunca; tras el duelo siguen armados
      this.inferno.executing ||
      this.shadowRun !== null ||
      this.remateRecover > 0 ||
      this.remateFall !== null ||
      this.entering ||
      this.netBotDash !== null ||
      performance.now() < this.netBotLockUntil;
    if (
      !shouldStartDuel({
        rally: true,
        serveLock: this.serveLock,
        used: this.duelUsed,
        busy,
        incapacitated: !!pl.racket || !!bt.racket || pl.stun > 0 || bt.stun > 0 || pl.vanished || bt.vanished,
        powerOrLob: this.ball.power || this.infernoFlight || this.ball.shotKind === 'lob',
        playerNetDist: NET_X - pl.x,
        botNetDist: bt.x - NET_X,
        halfLen: NET_X - COURT.left,
        ballNetDist: Math.abs(s.x - NET_X),
        receiver,
        ballDist: s.z < HIT_MAX_Z * 1.2 ? this.reachDist(rx, s) : 1e9,
        hitRange: HIT_RANGE,
        shots: this.shotsThisPoint,
      })
    )
      return;
    this.duelStart(receiver);
  }

  /** Punto medio (en pantalla) entre los dos personajes: hacia ahí se acerca la cámara. */
  private duelMid() {
    const a = project(this.player.x, this.player.y);
    const b = project(this.bot.x, this.bot.y);
    return { sx: (a.sx + b.sx) / 2, sy: (a.sy + b.sy) / 2 };
  }

  /** Empieza el duelo. `remote` = lo que llegó en 'duel-start' (red: este teléfono no es el juez): posición del rival y plan de golpes. */
  duelStart(receiver: Who, remote?: { pos: { x: number; y: number }; plan: number[] }) {
    if (this.duel || this.cineLock) return;
    // Las copias blancas del brillo del combo no deben sobrevivir a la transición al duelo.
    this.stopAllStarGlows();
    this.duelUsed = true;
    const pl = this.player;
    const bt = this.bot;
    this.stopCharge();
    this.timing.clear(); // el toque del duelo no cuenta como golpe con Perfect Timing
    stopMotion(this.motion);
    pl.ch.setMoving(false, 0);
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    this.rivalChargeT = 0;
    this.rivalChargeFx(0);
    this.rivalChargeSprite.hide();
    if (remote) this.netBotSnap(remote.pos);
    // nadie corre a la red para el duelo: solo sale si los DOS ya estaban cerca de ella (shouldStartDuel); aquí se quedan donde están
    this.renderActors();
    const online = !!this.net;
    const plan = remote ? cleanPlan(remote.plan) : rollPlan(Math.random);
    const now = performance.now();
    const sch = duelSchedule(plan).rounds;
    const gBase: number[] = [];
    let g = 0;
    for (const n of plan) {
      gBase.push(g);
      g += n;
    }
    const d: DuelState = {
      stage: 'intro',
      receiver,
      judge: !online || receiver === 'player',
      t0: now,
      tR0: 0,
      lastAt: now,
      plan,
      gBase,
      rounds: sch.map((r) => ({ ...r, hits: 0, early: false, rivalEarly: false, shownP: false, shownB: false, boostHit: -1, boostWho: null, ringOn: false, closed: false, resolved: false, tap: null, rival: null, autoAt: null, winner: null })),
      winner: null,
      pending: null,
      waitUntil: 0,
      aimAt: 0,
      ballFrom: { x: this.ball.s.x, y: this.ball.s.y, z: this.ball.s.z },
      saved: { ...this.ball.s },
      side: null,
      gaze: createDuelGaze(this, { centerY: this.scale.height / 2 - 50, mySkin: this.skinOf(pl), rivalSkin: this.skinOf(bt) }),
      vignette: createDuelVignette(this),
      ring: this.add.graphics().setDepth(4000),
      score: createDuelScore(this, DUEL_SCORE_Y),
      aimG: null,
      press: createDuelPressure(this),
      y0: { player: pl.y, bot: bt.y },
      spectators: this.doubles ? this.everyone()
        .filter((a) => a !== pl && a !== bt)
        .map((actor) => {
          const ch = actor.ch;
          const sprites = spritesIn(ch);
          const playing = sprites.filter((sp) => sp.anims.isPlaying && !sp.anims.isPaused);
          ch.freezePose();
          for (const sp of playing) sp.anims.pause();
          const tweens = this.tweens.getTweensOf([actor, ch, ch.rig, ch.torso, ch.racketArm, ch.shadow, ...sprites])
            .filter((tween) => !tween.isPaused());
          for (const tween of tweens) tween.pause();
          const alpha = ch.alpha;
          ch.setAlpha(alpha * 0.65);
          return { actor, alpha, sprites: playing, tweens };
        }) : [],
      done: 0,
      decisive: false,
      vig2: null,
      decAt: 0,
    };
    this.duel = d;
    this.ui.set('comboHud', { comboHud: false }); // (paso 7, C)
    if (this.cache.audio.exists('vs')) this.sound.play('vs', { volume: 0.7 }); // (27-11-2026, usuario) al aparecer las 2 miradas: sonido de aparición
    this.duelHideButtons(true); // (26-11-2026, usuario) sin RENDIRSE, EMOTES ni AUTO durante el duelo
    this.duelControls(true); // (09-12-2026, usuario) ni joystick ni botones hasta el globo máximo
    this.duelZoomAmt = NET_DUEL.camZoom;
    this.duelCamMid = this.duelMid();
    this.syncAbilityLock(); // DEFENSIVO y ESPECIAL se ven bloqueados hasta que sale el globo
    // online: aviso informativo si el ping está alto (la precisión se mide en cada teléfono contra su propio aro: no cambia el resultado)
    if (this.net && this.netRtt > NET_DUEL.lagWarnMs) showDuelLag(this, 252);
    const rx = receiver === 'player' ? pl : bt;
    this.cine.start({
      profile: DUEL_CINE,
      freeze: [...spritesIn(pl.ch), ...spritesIn(bt.ch)],
      executor: [],
      leadMs: 0,
      focus: () => this.cineFocus(rx),
      onFrame: () => this.duelIntroFrame(),
      onHit: () => this.duelIntroEnd(),
      onCancel: () => this.duelAbort('cancel'),
    });
    if (online && d.judge) this.net?.sendAction('duel-start', { x: pl.x, y: pl.y, a: plan[0], b: plan[1], c: plan[2] });
  }

  /** El marcador principal se esconde al empezar el duelo (más presión: solo quedan las 3 pelotas) y vuelve despacio al terminar. */
  // (paso 7, C, cambio 980) un pedido con fundido ('duelHud'): se va en DUEL_HUD_OUT_MS y vuelve en DUEL_HUD_BACK_MS (antes un acercamiento
  // exponencial con NET_DUEL.hudOut / hudBack en cada cuadro)
  private duelHudSync(_dtS: number) {
    const want = !!this.duel;
    if (want === this.ui.has('duelHud')) return;
    if (want) this.ui.set('duelHud', { hud: 0, fadeMs: DUEL_HUD_OUT_MS });
    else this.ui.release('duelHud', DUEL_HUD_BACK_MS);
  }

  /** Cada fotograma del inicio (congelado): miradas, viñeta y cámara. */
  private duelIntroFrame() {
    const d = this.duel;
    if (!d || d.stage !== 'intro') return;
    const now = performance.now();
    const ms = now - d.t0;
    d.gaze.update(ms, NET_DUEL.introMs);
    d.vignette.update(ms, NET_DUEL.introMs);
    d.press.update(ms, 0);
    this.duelHudSync((now - d.lastAt) / 1000);
    this.duelCamera((now - d.lastAt) / 1000);
    d.lastAt = now;
  }

  /** Fin del inicio: empiezan las 3 rondas (la cinemática suelta el partido, que sigue parado: lo mueve tickDuel). */
  private duelIntroEnd() {
    const d = this.duel;
    if (!d) return;
    d.gaze.destroy();
    d.vignette.destroy();
    d.stage = 'rounds';
    d.tR0 = performance.now();
    d.lastAt = d.tR0;
    this.netCineSeen = true;
    const s = this.ball.s;
    d.ballFrom = { x: s.x, y: s.y, z: s.z };
    s.vx = s.vy = s.vz = 0; // la pelota la mueve el duelo (si se cancela, duelEnd restaura la suya)
    d.score.active(0);
  }

  /** Cámara: se acerca a la red (entre los dos) y se queda así mientras dura el duelo; al salir el globo la suelta el update normal. */
  private duelCamera(dtS: number) {
    const cam = this.cameras.main;
    const dt = Math.max(0, Math.min(dtS, 0.05));
    this.duelCamK += (1 - this.duelCamK) * Math.min(1, dt * NET_DUEL.camRate);
    const k = this.duelCamK;
    const e = k * k * (3 - 2 * k);
    const mid = this.duelCamMid;
    const wantZ = NET_DUEL.camZoom + NET_DUEL.camPress * (this.duel?.done ?? 0); // PRESIÓN: cada ronda, un poco más cerca
    this.duelZoomAmt += (wantZ - this.duelZoomAmt) * Math.min(1, dt * 3);
    cam.setZoom(VIEW.CAM_ZOOM * (1 + this.duelZoomAmt * e));
    cam.scrollY = (mid.sy - NET_DUEL.camLift - this.scale.height / 2) * e;
    const target = this.baseScrollX + (mid.sx - VIEW.W / 2) * (VIEW.FOLLOW + (1 - VIEW.FOLLOW) * 0.5 * e);
    cam.scrollX += (target - cam.scrollX) * Math.min(1, dt * 8);
  }

  /** Quién da el golpe `g` del peloteo (alternan, empieza el que recibía) y de qué lado (derecha / izquierda, cada vez el otro). */
  private duelHitInfo(d: DuelState, round: number, j: number): { who: Who; side: -1 | 1; lunge: boolean } {
    const g = d.gBase[round] + j;
    const other: Who = d.receiver === 'player' ? 'bot' : 'player';
    return { who: g % 2 === 0 ? d.receiver : other, side: duelHitSide(g), lunge: duelLungeHit(round, j) };
  }

  /** Punto de contacto de la raqueta: a cada lado de la red (SHOW), más lejos y más bajo en la estirada. */
  private duelContact(w: Who, side: -1 | 1, lunge = false) {
    const a = w === 'player' ? this.player : this.bot;
    return { x: a.x + a.dir * 15, y: LAT_C + side * NET_DUEL.showSpread * (lunge ? NET_DUEL.lungeReach : 1), z: lunge ? 28 : 52 };
  }

  /** Dónde sostiene la pelota el ganador mientras elige el lado y desde dónde sale el globo: delante de su cuerpo. */
  private duelHold(w: Who) {
    const a = w === 'player' ? this.player : this.bot;
    return { x: a.x + a.dir * 15, y: a.y + 14, z: 52 };
  }

  /** Dónde se detiene la pelota para el aro: sobre la red, entre los dos (donde empezaron). */
  private duelRingPos() {
    const d = this.duel;
    const y = d ? (d.y0.player + d.y0.bot) / 2 : (this.player.y + this.bot.y) / 2;
    return { x: NET_X, y, z: netTapeHeight(y) + NET_BALL_CLEARANCE + 4 };
  }

  /** Dónde se coloca el que pega para llegar al contacto (la estirada lo deja más atrás de la pelota). */
  private duelStandY(contactY: number, side: -1 | 1, lunge: boolean) {
    return clamp(contactY - side * (lunge ? 55 : 14), Y_MIN, Y_MAX);
  }

  /** SHOW: cada uno se desliza de lado a lado hacia su siguiente golpe y, al cerrarse el aro, vuelve a su sitio. */
  private duelMoveActors(d: DuelState, round: number, dtS: number, now: number) {
    const rr = d.rounds[round];
    for (const who of ['player', 'bot'] as const) {
      const a = who === 'player' ? this.player : this.bot;
      let ty = d.y0[who];
      for (let k = rr.hits; k < rr.hitAt.length; k++) {
        const h = this.duelHitInfo(d, round, k);
        if (h.who !== who) continue;
        ty = this.duelStandY(this.duelContact(who, h.side, h.lunge).y, h.side, h.lunge);
        break;
      }
      const dy = ty - a.y;
      a.y += clamp(dy * Math.min(1, dtS * 12), -700 * dtS, 700 * dtS);
      const moving = Math.abs(dy) > 12;
      a.ch.setMoving(moving, Math.sign(dy), moving ? 0.9 : 0);
    }
  }


  /** Cada fotograma tras el inicio: peloteo automático, aro, toques, resultado de cada ronda, ganador y globo. */
  private tickDuel(deltaMs: number) {
    const d = this.duel;
    if (!d) return;
    this.flu.lastFrame = 0; // (log de fluidez) la pausa del duelo no cuenta como tirón
    this.netCineSeen = true;
    if (this.net) {
      this.diagStateAt = performance.now();
      this.flu.lastIn = 0;
      this.fluSkip = true;
    }
    // durante la elección del lado el GANADOR muestra su carga al máximo (aura / efecto elegido); si no, nada de carga a medias
    if (d.stage !== 'aim') {
      this.chargeSprite.hide();
      this.rivalChargeSprite.hide();
    }
    const dt = Math.min(deltaMs, 50);
    const now = performance.now();
    d.press.update(now - d.t0, d.done);
    d.vig2?.update(now - d.decAt, 1e9);
    this.duelHudSync((now - d.lastAt) / 1000);
    this.duelCamera((now - d.lastAt) / 1000);
    d.lastAt = now;
    this.syncAbilityLock();
    // (27-11-2026, usuario) nivel 7, P2: pausas guiadas del duelo (explicación del primer aro, ¡GANASTE!, elegir el lado)
    if (this.tut.duelTick(now, d, dt)) return;
    // tope: el duelo NUNCA pasa de maxMs; si algo se atrasa (red), se corta aquí y sale el globo
    if (now - d.t0 > NET_DUEL.maxMs && d.stage !== 'hit') this.duelForceHit(now);
    if (d.stage === 'rounds') this.duelRounds(now, d, dt / 1000);
    else if (d.stage === 'wait') this.duelWait(now, d);
    else if (d.stage === 'aim') this.duelAim(now, d);
    else if (d.stage === 'hit') {
      // el ganador local (o el bot) golpea ya; si gana el rival en red, su golpe llega por game:hit (netApplyHit cierra el duelo)
      if (d.winner === 'player' || !this.net || now >= d.waitUntil) this.duelFinish();
    }
    if (!this.duel) return; // (duelFinish lo cerró)
    this.renderActors();
    this.ball.render(dt / 1000);
    this.netView.update();
  }

  /** Las 3 rondas seguidas desde `tR0`: golpes, aro, toques tardíos y resultados. */
  private duelRounds(now: number, d: DuelState, dtS: number) {
    const e = now - d.tR0;
    const last = d.rounds[d.rounds.length - 1];
    let cur = 0;
    for (let i = 0; i < d.rounds.length; i++) {
      const rr = d.rounds[i];
      if (e < rr.start) break;
      cur = i;
      while (rr.hits < rr.hitAt.length && e >= rr.hitAt[rr.hits]) {
        this.duelAutoHit(d, i);
        if (this.duel !== d) return;
      }
      if (!rr.ringOn && e >= rr.ringStart) this.duelRingOn(d, i);
      if (rr.ringOn && !rr.closed && e >= rr.close) this.duelRingClose(d, i);
      // piloto automático (AUTO): toca cuando le toca
      if (rr.autoAt !== null && rr.tap === null && !rr.early && e >= rr.close + rr.autoAt && e <= rr.close + NET_DUEL.lateMs) this.duelTap();
      // el bot "toca": su número sale sobre él en su instante (online sale al llegar su 'duel-tap')
      if (!this.net && rr.ringOn && rr.rival !== null && !rr.shownB && e >= rr.close + rr.rival) this.duelShowMs('bot', rr.rival, i);
      if (rr.closed && !rr.resolved) this.duelMaybeResolve(d, i, now);
    }
    const rr = d.rounds[cur];
    this.duelMoveActors(d, cur, dtS, now);
    // pelota: viaja entre los golpes y, en el aro, queda sobre la red dando botecitos
    const s = this.ball.s;
    const ringPos = this.duelRingPos();
    if (e < rr.ringStart) {
      const prev = cur === 0 ? d.ballFrom : ringPos;
      const pts = [prev, ...rr.hitAt.map((_, k) => {
        const h = this.duelHitInfo(d, cur, k);
        return this.duelContact(h.who, h.side, h.lunge);
      }), ringPos];
      const times = [rr.start, ...rr.hitAt, rr.ringStart];
      let j = 0;
      while (j < times.length - 2 && e >= times[j + 1]) j++;
      const u0 = clamp((e - times[j]) / Math.max(1, times[j + 1] - times[j]), 0, 1);
      // DESTELLO del ganador: tras su golpe fuerte la pelota sale más rápida (solo visual) y deja estela de su color
      const fast = rr.boostHit >= 0 && j - 1 === rr.boostHit;
      const u = fast ? 1 - Math.pow(1 - u0, NET_DUEL.boostCurve) : u0;
      const a = pts[j];
      const b = pts[j + 1];
      s.x = a.x + (b.x - a.x) * u;
      s.y = a.y + (b.y - a.y) * u;
      let arc = 26;
      if ((a.x - NET_X) * (b.x - NET_X) < 0) {
        const cross = (NET_X - a.x) / (b.x - a.x);
        const y = a.y + (b.y - a.y) * cross;
        const z = a.z + (b.z - a.z) * cross;
        arc = Math.max(arc, (netTapeHeight(y) + NET_BALL_CLEARANCE + 4 - z) / Math.sin(Math.PI * cross));
      }
      s.z = a.z + (b.z - a.z) * u + arc * Math.sin(Math.PI * u);
      if (fast && u0 > 0 && u0 < 1) this.duelTrail(s, rr.boostWho === 'player' ? 0x3a7bff : 0xff4f5e);
      d.ring.clear();
    } else {
      s.x = ringPos.x;
      s.y = ringPos.y;
      s.z = ringPos.z; // (14-11-2026) quieta en la red y girando (Ball.spinExtra) mientras el aro se cierra
      if (!rr.closed) this.drawDuelRing(d.ring, (e - rr.ringStart) / rr.ringMs, rr.tap === null ? null : 1 + rr.tap / rr.ringMs, rr.ringMs, d.decisive && cur === d.rounds.length - 1);
      else d.ring.clear();
    }
    if (e >= last.close && d.rounds.every((r) => r.resolved)) this.duelAllRounds(now, d);
  }

  /** Golpe automático del peloteo: gesto de volea, impacto y su sonido corto (sin física: la pelota la mueve duelRounds). */
  private duelAutoHit(d: DuelState, i: number) {
    const rr = d.rounds[i];
    const j = rr.hits;
    const h = this.duelHitInfo(d, i, j);
    rr.hits++;
    const a = h.who === 'player' ? this.player : this.bot;
    a.ch.setMoving(false, 0);
    a.ch.facing = (h.who === 'player' ? 1 : -1) * h.side; // derecha / izquierda alternando (lado de la pantalla)
    // (17-11-2026, usuario) que se vean REVESES y ESTIRADAS: del lado de la derecha, la volea; del revés, el golpe de revés (la volea es un
    // solo clip y antes todo se veía igual); en los golpes de estirada (duelLungeHit), el sprite de la estirada (sin hoja, el golpe de siempre)
    if (!(h.lunge && a.ch.lunge(a.ch.facing))) a.ch.swing(false, false, false, a.ch.facing > 0);
    if (h.lunge) this.dustFx(a.x, a.y);
    const c = this.duelContact(h.who, h.side, h.lunge);
    if (this.rallyRemaining === 0 && (!this.net || this.net.role === 'host')) {
      this.duelEnd(false);
      Object.assign(this.ball.s, c);
      this.ball.setPower(false);
      this.ball.setKind('normal');
      this.ball.setMaxCharge(false);
      if (h.who === 'player' && this.net) this.netHit = { volley: !h.lunge, lunge: h.lunge ? a.ch.facing : undefined };
      this.recordHit(h.who, true);
      this.bounces = 0;
      this.hitFx(c.x, c.y, c.z, false, 0.2);
      return;
    }
    // DESTELLO: el primer golpe del GANADOR de la ronda anterior (si ya se decidió y no fue empate) es más fuerte
    const prev = i > 0 ? d.rounds[i - 1].winner : null;
    if (prev && prev !== 'tie' && rr.boostHit < 0 && h.who === prev) {
      rr.boostHit = j;
      rr.boostWho = prev;
      this.hitFx(c.x, c.y, c.z, false, 0.2, true);
      sfx(this, 'golpe-fuerte', NET_DUEL.boostVol); // un poco más alto que los demás
      const col = prev === 'player' ? 0x3a7bff : 0xff4f5e;
      const bp = project(c.x, c.y, c.z);
      const f = this.add.circle(bp.sx, bp.sy, 20 * bp.s, col, 0.9).setDepth(4001).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: f, scale: 2.8, alpha: 0, duration: 260, onComplete: () => f.destroy() });
    } else this.hitFx(c.x, c.y, c.z, false, 0.2); // con el sonido de TODO golpe de raqueta: golpe-fuerte
  }

  /** Estela de color de la pelota del golpe destacado (un punto que se desvanece en cada fotograma). */
  private duelTrail(s: BallState, color: number) {
    const bp = project(s.x, s.y, s.z);
    const g = this.add.circle(bp.sx, bp.sy, 9 * bp.s, color, 0.75).setDepth(3990).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: g, alpha: 0, scale: 0.3, duration: NET_DUEL.boostTrailMs, onComplete: () => g.destroy() });
  }

  /** La pelota salta en la red y se transforma en el aro (cámara lenta): el bot sortea ya su toque. */
  private duelRingOn(d: DuelState, i: number) {
    const rr = d.rounds[i];
    rr.ringOn = true;
    d.score.active(i);
    this.setSlowMo(0.45);
    // mientras se cierra el aro: los dos personajes CONGELADOS y la pelota quieta girando en el sitio
    // (18-11-2026, usuario) el que venía de una ESTIRADA queda en el cuadro del contacto (lanzado con la raqueta), no tirado en el suelo
    for (const a of [this.player, this.bot]) a.ch.holdDiveReach();
    for (const sp of [...spritesIn(this.player.ch), ...spritesIn(this.bot.ch)]) sp.anims?.pause();
    this.ball.spinExtra = 22;
    if (!this.net) rr.rival = botTapMs(this.ai.d, Math.random, rr.ringMs);
    // (27-11-2026, usuario) nivel 7: el rival toca mal (P2) o casi perfecto (P3); en el primer aro, la instrucción
    const g7t = this.tut.duelRivalTap();
    if (g7t !== null) rr.rival = g7t;
    if (this.autoPlay) rr.autoAt = botTapMs(0.7, Math.random, rr.ringMs);
  }

  /** El aro se cierra: "tic" y de vuelta a la velocidad normal. */
  private duelRingClose(d: DuelState, i: number) {
    d.rounds[i].closed = true;
    this.setSlowMo(1);
    for (const sp of [...spritesIn(this.player.ch), ...spritesIn(this.bot.ch)]) sp.anims?.resume();
    this.ball.spinExtra = 0;
    uiSound(this, 'duel-tick');
    this.cameras.main.shake(130, 0.004); // el golpe seco del cierre
    const bp = project(this.ball.s.x, this.ball.s.y, this.ball.s.z);
    const f = this.add.circle(bp.sx, bp.sy, 16 * bp.s, 0xffd23f, 0.85).setDepth(4001).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: f, scale: 3.2, alpha: 0, duration: 260, onComplete: () => f.destroy() });
  }

  /** Aro que se cierra sobre la pelota; el toque propio queda marcado (verde = en el cierre, rojo = lejos). */
  private drawDuelRing(g: Phaser.GameObjects.Graphics, p: number, tapP: number | null, ringMs: number, gold = false) {
    const s = this.ball.s;
    const bp = project(s.x, s.y, s.z);
    const rb = 18 * bp.s;
    const R0 = 130 * bp.s;
    const near = p >= 0.9;
    g.clear();
    // RONDA DECISIVA: el aro es DORADO (más grueso, con halo) todo el recorrido
    g.lineStyle(Math.max(2, 3 * bp.s), gold ? 0xffd23f : 0xffffff, gold ? 0.8 : 0.45).strokeCircle(bp.sx, bp.sy, rb);
    const rr = rb + (R0 - rb) * (1 - Math.min(1, p));
    if (gold) g.lineStyle(Math.max(8, 16 * bp.s), 0xffb300, 0.28).strokeCircle(bp.sx, bp.sy, rr);
    g.lineStyle(Math.max(3, (near || gold ? 8 : 5) * bp.s), gold ? (near ? 0xfff2a8 : 0xffd23f) : near ? 0xffd23f : 0xffffff, 1).strokeCircle(bp.sx, bp.sy, rr);
    if (near) g.fillStyle(0xffd23f, gold ? 0.35 : 0.22).fillCircle(bp.sx, bp.sy, rb * 1.4);
    if (tapP !== null) g.lineStyle(Math.max(3, 4 * bp.s), Math.abs(tapP - 1) * ringMs <= NET_DUEL.msOk ? 0x6dff9a : 0xff6b78, 0.95).strokeCircle(bp.sx, bp.sy, rb + (R0 - rb) * (1 - clamp(tapP, 0, 1)));
  }

  /** Toque del botón de golpe (lo llama toggleCharge): se mide en ms contra el cierre del aro con performance.now(). */
  private duelTap() {
    const d = this.duel;
    if (!d || d.stage !== 'rounds') return;
    if (this.tut.duelTapIgnored()) return; // (27-11-2026) nivel 7: durante la explicación no cuenta el toque
    const e = performance.now() - d.tR0;
    // la ronda cuyo aro está cerrándose (o se cerró hace menos de lateMs)
    const i = d.rounds.findIndex((r) => e >= r.ringStart && e <= r.close + NET_DUEL.lateMs);
    if (i < 0) return;
    const rr = d.rounds[i];
    if (rr.tap !== null || rr.early || rr.resolved) return;
    const diff = Math.round(tapDiffMs(e, rr.close));
    this.net?.sendAction('duel-tap', { r: i, ms: diff });
    if (tapIsEarly(diff, rr.ringMs)) {
      // demasiado PRONTO: fallo (cuenta como sin toque), el marcador tiembla
      rr.early = true;
      rr.shownP = true;
      d.score.shake(i);
      navigator.vibrate?.([10, 30, 10]);
      const hp = this.headPos(this.player);
      this.popText(hp.x, hp.y - 20, '¡PRONTO!', '#ff6b78', 40);
      return;
    }
    rr.tap = diff;
    navigator.vibrate?.(Math.abs(diff) <= NET_DUEL.msGood ? 20 : [10, 30, 10]);
    this.duelShowMs('player', diff, i);
  }

  /** Número grande con los ms de un toque sobre su personaje, con el color de su precisión (verde / amarillo / rojo); +/− = después / antes del cierre. */
  private duelShowMs(who: Who, ms: number, round: number) {
    const rr = this.duel?.rounds[round];
    if (!rr || rr.resolved || (who === 'player' ? rr.shownP : rr.shownB)) return;
    if (who === 'player') rr.shownP = true;
    else rr.shownB = true;
    const tier = msTier(ms);
    const col = tier === 'good' ? '#7dff9a' : tier === 'ok' ? '#ffd23f' : '#ff6b78';
    const h = this.duelMsPos(who);
    this.popText(h.x, h.y, diffLabel(ms), col, 44);
  }

  /** ¿Ya se puede decidir la ronda `i`? Pasada la ventana de toques (y, en red, el juez espera el valor del rival). */
  private duelMaybeResolve(d: DuelState, i: number, now: number) {
    const rr = d.rounds[i];
    const atClose = d.tR0 + rr.close;
    if (this.net && !d.judge) {
      // el juez avisa el resultado ('duel-round'); si no llega, la ronda se da por empatada y manda su resultado final
      if (now >= atClose + NET_DUEL.lateMs + NET_DUEL.netWaitMs) this.duelApplyRound(d, i, 'tie', rr.tap, null);
      return;
    }
    if (now < atClose + NET_DUEL.lateMs + (this.net ? NET_DUEL.graceMs : 0)) return;
    const w = roundWinner(rr.tap, rr.rival);
    this.duelApplyRound(d, i, w, rr.tap, rr.rival);
    if (this.net) this.net.sendAction('duel-round', { r: i, w: roundWire(w), p: rr.tap ?? NO_TAP, b: rr.rival ?? NO_TAP });
  }

  /** Resultado de la ronda: su pelota en el marcador, el error en ms sobre cada personaje y el sonido. `mine` / `rival` = errores en ms. */
  private duelApplyRound(d: DuelState, i: number, w: RoundWho, mine: number | null, rival: number | null) {
    const rr = d.rounds[i];
    if (!rr || rr.resolved) return;
    rr.resolved = true;
    rr.winner = w;
    d.score.set(i, w);
    d.done = Math.max(d.done, i + 1); // PRESIÓN: más zoom y latido más rápido
    // lo que aún no salió sobre cada personaje: su número (llegó tarde, p. ej. por la red) o ¡SIN TOQUE!
    for (const who of ['player', 'bot'] as const) {
      const ms = who === 'player' ? mine : rival;
      if (who === 'player' ? rr.shownP : rr.shownB) continue;
      if (who === 'player') rr.shownP = true;
      else rr.shownB = true;
      const tier = ms === null ? 'bad' : msTier(ms);
      const h = this.duelMsPos(who);
      this.popText(h.x, h.y, ms === null ? '¡SIN TOQUE!' : diffLabel(ms), tier === 'good' ? '#7dff9a' : tier === 'ok' ? '#ffd23f' : '#ff6b78', ms === null ? 36 : 44);
    }
    // RONDA DECISIVA: van 1-1 antes de la tercera
    if (i === 1 && !d.decisive && isDecisive(d.rounds.map((r) => r.winner))) {
      d.decisive = true;
      d.decAt = performance.now();
      d.vig2 = createDuelVignette(this, NET_DUEL.vignetteDecisive);
      showDuelDecisive(this, DUEL_SCORE_Y);
    }
    if (w === 'player') uiSound(this, 'duel-win');
    // REACCIÓN EXPRESS de los dos (celebra el ganador de la ronda, se lamenta el otro); el siguiente golpe la corta
    if (w === 'player' || w === 'bot') {
      (w === 'player' ? this.player : this.bot).ch.quickReact(true);
      (w === 'player' ? this.bot : this.player).ch.quickReact(false);
    }
    if (i + 1 < d.rounds.length) d.score.active(i + 1);
  }

  /** Las 3 rondas ya están decididas: gana el que tenga más (empate: el que recibía). El juez avisa; el otro espera su aviso. */
  private duelAllRounds(now: number, d: DuelState) {
    d.stage = 'wait';
    d.ring.clear();
    this.setSlowMo(1);
    d.waitUntil = now + (this.net && !d.judge ? NET_DUEL.netWaitMs : 0);
    if (d.judge) this.duelDecide(this.tut.duelWinner() ?? duelWinner(d.rounds.map((r) => r.winner ?? 'tie'), d.receiver)); // (27-11-2026) nivel 7: ganador del guion
  }

  /** (no-juez) espera el 'duel-result' del juez; si no llega a tiempo, usa su propia cuenta de rondas. */
  private duelWait(now: number, d: DuelState) {
    if (d.pending) this.duelDecide(d.pending);
    else if (now >= d.waitUntil) this.duelDecide(duelWinner(d.rounds.map((r) => r.winner ?? 'tie'), d.receiver));
  }

  /** (27-11-2026) posición del que perdió el duelo mientras el ganador elige el lado (quieto) */
  private duelAimPin: { x: number; y: number } | null = null;
  /** Ya hay ganador del duelo: avisos y empieza la elección del lado del globo. */
  private duelDecide(winner: Who) {
    const d = this.duel;
    if (!d || d.winner) return;
    d.winner = winner;
    if (winner === 'player') this.tutMission('tDuel'); // (24-11-2026) misión del tutorial
    if (this.net && d.judge) this.net.sendAction('duel-result', { w: winner === 'player' ? 1 : 0 });
    d.stage = 'aim';
    d.aimAt = performance.now();
    this.duelControls(false, true); // ya hay ganador: vuelve el joystick para elegir el lado del globo
    const s = this.ball.s;
    d.ballFrom = { x: s.x, y: s.y, z: s.z };
    this.duelAimStart(d);
  }

  /** Empieza la elección del lado: el ganador tiene NET_DUEL.aimMs; sin elección va al lado contrario de donde está el rival. */
  private duelAimStart(d: DuelState) {
    const w = d.winner as Who;
    const a = w === 'player' ? this.player : this.bot;
    const lo = w === 'player' ? this.bot : this.player;
    this.duelAimPin = { x: lo.x, y: lo.y }; // (27-11-2026, usuario) el que perdió queda QUIETO mientras se elige el lado
    a.ch.setCharging(true); // pose de preparación mientras elige
    if (w !== 'player' && !this.net) d.side = Math.random() < 0.75 ? defaultAimSide(this.player.y, LAT_C) : Math.random() < 0.5 ? -1 : 1;
  }

  /** El ganador sostiene la pelota y elige el lado con el joystick durante aimMs. */
  private duelAim(now: number, d: DuelState) {
    const w = d.winner as Who;
    const lo = w === 'player' ? this.bot : this.player;
    if (this.duelAimPin) {
      lo.x = this.duelAimPin.x;
      lo.y = this.duelAimPin.y;
    }
    lo.ch.setMoving(false, 0);
    const s = this.ball.s;
    const c = this.duelHold(w);
    s.x = c.x;
    s.y = c.y;
    s.z = c.z + 4 * Math.sin((now - d.aimAt) / 90);
    this.duelChargeFx(w, this.game.loop.delta / 1000);
    if (w === 'player') {
      const sd = sideFromJoystick(this.inputVector().x);
      if (sd !== null && sd !== d.side) {
        d.side = sd;
        this.net?.sendAction('duel-aim', { side: sd });
      }
    }
    this.drawDuelAim(d);
    if (now - d.aimAt >= NET_DUEL.aimMs) {
      d.stage = 'hit';
      d.waitUntil = now + NET_DUEL.hitWaitMs;
    }
  }

  /** ANIMACIÓN DE CARGA AL MÁXIMO del ganador mientras elige el lado: el efecto de carga elegido (o el aura clásica con chispas). */
  private duelChargeFx(w: Who, dtS: number) {
    if (w === 'player') {
      const p = project(this.player.x, this.player.y);
      if (isSpriteCharge(this.chargeKind)) {
        this.chargeSprite.setCharge(1);
        this.chargeSprite.render(dtS, p.sx, p.sy, p.s, p.sy);
      } else {
        const k = p.s * VIEW.CHAR_K;
        this.chargeAura.update(dtS, p.sx, p.sy, k, this.player.ch.facing, 1, p.sy);
        this.chargeSparks.update(dtS, p.sx, p.sy, k);
      }
    } else {
      this.rivalChargeT = 1.2; // el rival, igual (su carga se ve en rivalChargeFx)
      this.rivalChargeFx(dtS);
    }
  }

  /** Los dos lados del fondo del rival con el elegido resaltado (como el apuntado del REMATE). */
  private drawDuelAim(d: DuelState) {
    const w = d.winner as Who;
    const loser = w === 'player' ? this.bot : this.player;
    const g = d.aimG ?? (d.aimG = this.add.graphics().setDepth(0.8));
    g.clear();
    // (17-11-2026, usuario) MISTERIO: el que perdió el duelo NO ve qué lado eligió el ganador (bot o rival online). Ve los dos lados iguales,
    // latiendo a la vez, hasta que sale el globo. Solo el ganador ve su lado resaltado.
    const mine = w === 'player';
    const chosen = mine ? (d.side ?? defaultAimSide(loser.y, LAT_C)) : 0;
    const beat = mine ? 1 : 0.55 + 0.45 * Math.sin(performance.now() / 140);
    const half = w === 'player' ? COURT.right - NET_X : NET_X - COURT.left;
    const x0 = w === 'player' ? NET_X + half * 0.55 : COURT.left;
    const x1 = w === 'player' ? COURT.right : NET_X - half * 0.55;
    for (const sd of [-1, 1] as const) {
      const [y0, y1] = sd < 0 ? [COURT.top, LAT_C] : [LAT_C, COURT.bottom];
      const pts = [this.P(x0, y0), this.P(x0, y1), this.P(x1, y1), this.P(x1, y0)];
      if (!mine) {
        // los dos lados iguales: no se sabe adónde irá
        g.fillStyle(0xffffff, 0.1 * beat).fillPoints(pts, true);
        g.lineStyle(3, 0xffffff, 0.35 + 0.35 * beat).strokePoints(pts, true);
        continue;
      }
      const on = sd === chosen;
      if (on) g.fillStyle(0xffd23f, 0.35).fillPoints(pts, true);
      g.lineStyle(on ? 4 : 2, on ? 0xffd23f : 0xffffff, on ? 0.95 : 0.4).strokePoints(pts, true);
    }
  }

  /** Tope de tiempo: se salta lo que falte y sale el globo con el ganador que ya se sepa (o por las rondas decididas). */
  private duelForceHit(now: number) {
    const d = this.duel;
    if (!d) return;
    d.winner ??= d.pending ?? duelWinner(d.rounds.map((r) => r.winner ?? 'tie'), d.receiver);
    d.stage = 'hit';
    d.waitUntil = now + NET_DUEL.hitWaitMs;
    d.ring.clear();
    this.setSlowMo(1);
    if (this.net && d.judge) this.net.sendAction('duel-result', { w: d.winner === 'player' ? 1 : 0 });
  }

  /** El golpe final lo da el ganador (este teléfono o el bot): cierra el duelo y manda el GLOBO DISPARADO. */
  private duelFinish() {
    const d = this.duel;
    if (!d) return;
    const w = (d.winner ?? d.receiver) as Who;
    const loser = w === 'player' ? this.bot : this.player;
    const side = d.side ?? defaultAimSide(loser.y, LAT_C);
    this.duelEnd(false);
    this.duelLaunchLob(w, side);
  }

  /** Trayectoria con el tiempo de vuelo `T0` exacto hasta (tx, ty) (si no pasa la red con margen, se alarga como aimShot). */
  private duelTimedShot(s: BallState, tx: number, ty: number, T0: number) {
    const dx = tx - s.x;
    const dy = ty - s.y;
    let T = T0;
    for (let i = 0; i < 25; i++) {
      const vx = dx / T;
      const vz = (0.5 * GRAVITY * T * T - s.z) / T;
      const tn = (NET_X - s.x) / vx;
      const zn = s.z + vz * tn - 0.5 * GRAVITY * tn * tn;
      if (tn <= 0 || tn >= T || zn > netTapeHeight(s.y + dy * (tn / T)) + NET_BALL_CLEARANCE + NET_DUEL.lob.margin) break;
      T *= 1.08;
    }
    s.damp = undefined;
    s.fric = undefined;
    s.ay = undefined;
    s.g = undefined;
    s.vx = dx / T;
    s.vy = dy / T;
    s.vz = (0.5 * GRAVITY * T * T - s.z) / T;
    this.curveLob(s, tx, ty, T);
    this.highLob(s, T);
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
  private flattenShot(s: BallState, tx: number, ty: number, speed: number, margin: number) {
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

  /**
   * GLOBO DISPARADO del ganador a la esquina del fondo de `side` (física normal desde aquí): el de siempre (brillo y rayos del
   * máximo, estela amarilla, la cámara se aleja con maxLob), pero con el TIEMPO DE VUELO ajustado al rival: lo que tarda en
   * correr hasta la esquina sin contar su estirada. Corriendo llega justo (normalmente estirándose); con DEFENSIVO llega bien.
   */
  private duelLaunchLob(w: Who, side: -1 | 1) {
    const a = w === 'player' ? this.player : this.bot;
    const loser = w === 'player' ? this.bot : this.player;
    const s = this.ball.s;
    const c = this.duelHold(w);
    const tg = lobTarget(w, side, COURT, LAT_C, HALF_W);
    s.x = c.x;
    s.y = c.y;
    s.z = c.z;
    s.vx = s.vy = s.vz = 0;
    const speed = loser === this.bot ? this.ai.speed : PLAYER_SPEED;
    const T = lobFlightS(Math.hypot(tg.x - loser.x, tg.y - loser.y), speed, LUNGE_RANGE);
    this.duelTimedShot(s, tg.x, tg.y, T);
    this.ball.setPower(false);
    this.ball.setIgnited(false);
    this.ball.setKind('lob');
    this.ball.setMaxCharge(true); // brillo, rayos y estela amarilla del GLOBO DISPARADO (después de setKind)
    this.maxLob = { hitter: w }; // la cámara pasa del zoom de la red al alejamiento del globo
    this.maxLobWide = true;
    a.ch.setCharging(false);
    const fx = a.ch.swing(true, false, false, false);
    this.bounces = 0;
    if (w === 'player') {
      if (this.net) this.netHit = { charged: true, overhead: false, volley: false, shock: true }; // el rival ve el mismo GLOBO DISPARADO
      this.recordHit('player', true);
      this.ai.onPlayerHit(false);
    } else {
      this.recordHit('bot', true);
      this.ai.onBotHit();
    }
    this.hitFxAt(fx, s.x, s.y, s.z, false, 1);
    if (this.rallyForcedShot) {
      this.netFlushHit();
      return;
    }
    const pc = project(s.x, s.y, s.z);
    this.time.delayedCall(fx, () => {
      shockFx(this, pc.sx, pc.sy, pc.s);
      sfx(this, 'electricidad', 0.8);
      this.maxContactFlash(pc.sx, pc.sy, pc.s);
    });
    const h = this.headPos(a);
    this.popText(h.x, h.y - 10, '¡SUPER GLOBO!', '#ffd23f', 34); // (27-11-2026, usuario)
    this.duelDefend = loser === this.bot ? 'bot' : 'player';
    this.duelLungeRoll = null;
    this.duelLobUntil = performance.now() + NET_DUEL.lobGraceMs;
    // En 2v2 también son estos dos quienes disputaron la red: el resto puede seguir su lógica normal.
    this.duelFrozen = {
      player: { x: this.player.x, y: this.player.y },
      bot: { x: this.bot.x, y: this.bot.y },
    };
    stopMotion(this.motion);
    this.player.ch.setMoving(false, 0);
    this.bot.ch.setMoving(false, 0);
    this.netFlushHit();
  }

  /** Mantiene a los dos contendientes del duelo en su posición mientras el globo decide el punto. */
  private keepDuelActorsFrozen() {
    const f = this.duelFrozen;
    if (!f) return;
    this.player.x = f.player.x;
    this.player.y = f.player.y;
    this.bot.x = f.bot.x;
    this.bot.y = f.bot.y;
    this.player.ch.setMoving(false, 0);
    this.bot.ch.setMoving(false, 0);
  }

  /** La devolución del globo (o el punto) vuelve a soltar a los participantes del duelo. */
  private releaseDuelActors() {
    this.duelFrozen = null;
  }

  /** Quita todo lo del duelo. `restore` = devolver la pelota como estaba (cancelado sin golpe final). */
  private duelEnd(restore: boolean) {
    const d = this.duel;
    if (!d) return;
    this.duel = null;
    this.duelHideButtons(false);
    this.duelControls(false);
    for (const { actor, alpha, sprites, tweens } of d.spectators) {
      actor.ch.setAlpha(alpha);
      for (const sp of sprites) if (sp.active && sp.anims.isPaused) sp.anims.resume();
      for (const tween of tweens) if (tween.isPaused()) tween.resume();
    }
    // por si se cortó con el aro abierto: los personajes vuelven a animarse y la pelota deja de girar sola
    for (const sp of [...spritesIn(this.player.ch), ...spritesIn(this.bot.ch)]) if (sp.anims?.isPaused) sp.anims.resume();
    this.ball.spinExtra = 0;
    d.gaze.destroy();
    d.vignette.destroy();
    d.vig2?.destroy();
    d.press.destroy(!this.cine.active);
    d.ring.destroy();
    d.aimG?.destroy();
    d.score.destroy();
    this.setSlowMo(1);
    this.player.ch.setCharging(false);
    this.bot.ch.setCharging(false);
    this.chargeSprite.hide(); // la carga al máximo del ganador se apaga con el golpe
    this.chargeAura.hide();
    this.chargeSparks.hide();
    this.rivalChargeT = 0;
    this.rivalChargeFx(0);
    this.rivalChargeSprite.hide();
    this.syncAbilityLock(); // los botones vuelven a estar disponibles
    if (restore) Object.assign(this.ball.s, d.saved);
    this.netCineSeen = true; // el rival sigue desde donde quedó (no salta al último estado que llegó)
  }

  /** Cancela el duelo (punto decidido, reconexión, golpe del rival, fin del partido): el partido sigue normal. */
  private duelAbort(_reason: string) {
    if (!this.duel) return;
    this.duelEnd(_reason !== 'hit' && _reason !== 'point' && _reason !== 'end');
    if (this.cine.active) this.cine.cancel();
  }

  // ---- red
  /** El juez (el que recibe la pelota) empezó el duelo: aquí se ve el mismo inicio y el mismo peloteo (su plan de golpes). */
  private netRemoteDuelStart(d: ActionMsg['data']) {
    if (this.duel || this.cineLock || this.phase !== 'rally') return;
    const pos = this.netBotPos(d?.x, d?.y);
    if (!pos) return;
    this.duelUsed = true;
    this.duelStart('bot', { pos, plan: [Number(d?.a), Number(d?.b), Number(d?.c)] });
  }

  /** Toque del rival: su error en ms contra el cierre de SU aro, en la ronda `r`. Los dos teléfonos ven su número (o ¡PRONTO!); solo el juez lo guarda para decidir. */
  private netRemoteDuelTap(r: number, ms: number) {
    const d = this.duel;
    if (!d) return;
    const rr = d.rounds[r];
    if (!rr || rr.resolved || !Number.isFinite(ms) || !tapInWindow(ms, rr.ringMs) || rr.rivalEarly || rr.shownB) return;
    const diff = Math.round(ms);
    if (tapIsEarly(diff, rr.ringMs)) {
      // demasiado PRONTO: fallo del rival (sin toque), tiembla su pelota del marcador
      rr.rivalEarly = true;
      rr.shownB = true;
      d.score.shake(r);
      const hb = this.headPos(this.bot);
      this.popText(hb.x, hb.y - 20, '¡PRONTO!', '#ff6b78', 40);
      return;
    }
    if (d.judge && rr.rival === null) rr.rival = diff;
    this.duelShowMs('bot', diff, r);
  }

  /** (no-juez) resultado de una ronda del juez: 'w' 1 = ganó SU jugador (aquí, el rival), 2 = ganó el otro, 0 = empate; p / b = errores de cada uno. */
  private netRemoteDuelRound(data: ActionMsg['data']) {
    const d = this.duel;
    if (!d || d.judge) return;
    const r = Number(data?.r);
    const rr = Number.isInteger(r) ? d.rounds[r] : undefined;
    if (!rr || rr.resolved) return;
    const p = Number(data?.p);
    const b = Number(data?.b);
    // lo del emisor se invierte: su jugador es mi rival
    this.duelApplyRound(d, r, roundFromWire(Number(data?.w)), b === NO_TAP || !Number.isFinite(b) ? null : b, p === NO_TAP || !Number.isFinite(p) ? null : p);
  }

  /** Ganador del duelo según el juez: 1 = ganó SU jugador (para este teléfono, el rival). */
  private netRemoteDuelResult(w: number) {
    const d = this.duel;
    if (!d || d.judge) return;
    d.pending = w === 1 ? 'bot' : 'player';
    if (d.stage === 'wait') this.duelDecide(d.pending);
  }

  /** Lado que eligió el ganador remoto (sus coordenadas → las de aquí). */
  private netRemoteDuelAim(side: number) {
    const d = this.duel;
    if (!d || d.winner !== 'bot' || !Number.isFinite(side) || side === 0) return;
    d.side = mirrorSide(side);
  }

  /**
   * ESTIRADA del BOT al globo del duelo: solo defendiendo el globo final, si la pelota no entra en su alcance normal pero sí en el
   * ampliado. Lo intenta con probabilidad según su nivel (una vez por globo). Devuelve true si se tira (el golpe sale al contacto).
   */
  private botDuelLunge(s: BallState): boolean {
    const bt = this.bot;
    if (!this.inReach(bt, s, LUNGE_RANGE, LUNGE_MAX_Z)) return false;
    if (this.duelLungeRoll === null) this.duelLungeRoll = Math.random() < NET_DUEL.botLunge.base + NET_DUEL.botLunge.k * this.ai.d;
    if (!this.duelLungeRoll) return false;
    // contacto previsto: la pelota dentro de LUNGE_CONTACT_S
    const p = { ...s };
    let bounces = this.bounces;
    for (let t = 0; t < LUNGE_CONTACT_S; t += 1 / 120) {
      const ev = stepBall(p, 1 / 120);
      if (ev === 'net' || (ev === 'bounce' && ++bounces >= 2)) return false;
    }
    this.duelDefend = null;
    this.duelLungeRoll = null;
    const side = p.y > bt.y ? 1 : -1;
    bt.ch.facing = side;
    if (!bt.ch.lunge(side)) bt.ch.swing();
    bt.stun = LUNGE_RECOVER + LUNGE_CONTACT_S;
    const ms = Math.max(60, LUNGE_CONTACT_S * 1000);
    this.tweens.add({ targets: bt, x: clamp(p.x - bt.dir * 15, B_X[0], B_X[1]), y: clamp(p.y - side * Math.min(LUNGE_ARM, Math.abs(p.y - bt.y)), Y_MIN, Y_MAX), duration: ms, ease: 'Quad.easeOut' });
    this.dustFx(bt.x, bt.y);
    this.time.delayedCall(ms, () => {
      if (this.phase !== 'rally' || this.lastHitter !== 'player') return;
      const b = this.ball.s;
      b.z = Math.max(b.z, 18);
      aimShot(b, NET_X - (NET_X - COURT.left) * rand(0.6, 0.85), LAT_C + rand(-0.45, 0.45) * (HALF_W - 30), SHOT_SPEED * 0.72, 80);
      this.ball.setPower(false);
      this.ball.setKind('lob');
      this.lastHitter = 'bot';
      this.bounces = 0;
      this.ai.onBotHit();
      this.hitFx(b.x, b.y, b.z, false);
    });
    return true;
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

  // ---------------------------------------------------------------- puntos
  private placeForServe() {
    const playerBefore = { x: this.player.x, y: this.player.y };
    this.serveReceiver = null; // 2v2: se vuelve a fijar abajo con la formación de este saque
    this.serveFormation.clear();
    this.remateRescue = null;
    this.allyCover.y = NaN;
    this.rivalCover.y = NaN;
    this.comboReset(); // cada punto empieza con ambas barras vacías
    this.duelUsed = false; // un duelo como máximo por punto
    this.duelDefend = null;
    this.releaseDuelActors();
    this.duelLungeRoll = null;
    // (red) ya colocado para el saque de este punto: desde aquí se descartan los estados del rival de un punto anterior
    this.netPlaced = true;
    this.netPlacedAt = performance.now();
    this.endRemate();
    this.remateWhiffed = false;
    this.remateRecover = 0;
    this.endRemateFall();
    this.remateWhiffBlock = false;
    this.endBotRemate();
    this.botRemateRoll = null;
    this.netRemoteRemate(false);
    this.netRemateGrade = null;
    this.server = this.score.server === 0 ? 'player' : 'bot';
    const side = (this.score.points[0] + this.score.points[1]) % 2 === 0 ? 1 : -1;
    this.endShadowRun(); // un clon de SOMBRA a medio camino no pasa al punto siguiente
    for (const t of [...this.iceTrails]) t.destroy(); // el camino de hielo del PATINAJE tampoco
    for (const a of [this.player, this.bot]) {
      this.clearRacket(a); // la raqueta perdida vuelve a la mano en el punto siguiente
      this.skyBallHidden = false;
      this.stunFog.clear(); // punto nuevo: sin niebla del aturdido
      this.ui.release('skyHud'); // vuelve el marcador (se ocultó en ¡A LAS ESTRELLAS!) si nadie más lo oculta
      this.skyHideUi(false); // (02-12-2026) y los botones / emotes
      if (a.launched) {
        // volvió de las estrellas: se restaura el dibujo
        a.launched = false;
        this.tweens.killTweensOf(a.ch);
        a.ch.setAngle(0).setAlpha(1);
        a.ch.shadow.setVisible(true); // su sombra del suelo no voló con él
      }
      a.ch.releaseRemate(); // pose de remate sin golpe (punto terminado a mitad): vuelve a animarse
      if (a.remateLanding) a.ch.releaseFollowThrough();
      a.remateLanding = undefined;
      a.remoteRemate = undefined;
      this.diagCause = 'saque'; // (log) el salto a la posición de saque es normal
      a.stun = 0;
      a.warp = 1;
      a.vanished = false;
      a.lift = 0;
      a.spin = undefined;
      a.squat = undefined;
      this.tweens.killTweensOf(a);
    }
    this.netEndBotFly(false); // SOMBRA / SUPERSALTO del rival cortados por el fin del punto
    // (21-11-2026, log de la partida online) dónde se VEÍA al rival antes de colocarlo para el saque: desde ahí se desliza (ver abajo)
    const prevBot = { x: this.bot.x, y: this.bot.y };
    this.netBallCatch = 0;
    this.ball.setMaxCharge(false); // el brillo y los rayos del golpe cargado al máximo no pasan al punto siguiente
    if (this.server === 'player') {
      this.setActor(this.player, COURT.left - 40, LAT_C + side * 70);
      if (this.tut.rivalWaitsAtNet()) this.setActor(this.bot, NET_X + (COURT.right - NET_X) * 0.48, LAT_C);
      else this.setActor(this.bot, COURT.right + 45, LAT_C - side * 40);
    } else {
      this.setActor(this.bot, COURT.right + 40, LAT_C - side * 70);
      this.setActor(this.player, COURT.left - 45, LAT_C + side * 40);
    }
    // (25-11-2026, usuario) nivel 1, primer punto: empiezas a la IZQUIERDA (vas primero a la derecha); el bot, a la izquierda, saca en
    // diagonal a tu cuadro de la DERECHA (computeServeBox usa su posición)
    // (25-11-2026, usuario) nivel 2, primer punto: el bot espera tu saque ADELANTADO, junto a su cuadro de saque (donde cae), y desde ahí
    // te tira esquinado al otro lado (feedPracticeReturn): no llegas sin el DEFENSIVO
    if (this.guide === 'spin' && this.score.played === 0 && this.server === 'player') {
      const sl = (COURT.right - NET_X) * 0.538;
      const boxY = this.player.y > LAT_C ? (COURT.top + LAT_C) / 2 : (LAT_C + COURT.bottom) / 2;
      this.setActor(this.bot, NET_X + sl + 45, boxY); // (25-11-2026, usuario) cerca, pero FUERA del cuadro de saque (antes sl * 0.9, dentro)
    }
    if (this.guide === 'first' && this.score.played === 0 && this.server === 'bot') {
      this.setActor(this.bot, COURT.right + 40, LAT_C - 70);
      this.setActor(this.player, COURT.left - 45, LAT_C - 110);
    }
    // (26-11-2026, usuario) nivel 4, P2 (CARGANDO): esperas el saque un poco más ADELANTE (más arriba en pantalla)
    if (this.guide === 'l4' && this.score.played === 1 && this.server === 'bot') this.setActor(this.player, this.player.x + 60, this.player.y);
    this.player.ch.facing = 1;
    this.player.ch.resetPose();
    this.bot.ch.facing = -1;
    this.bot.ch.resetPose();
    if (this.doubles && this.ally) {
      // 2v2: cada pareja en su fondo, uno a cada lado; el aliado y el 2.º rival se reinician como los demás
      const other = this.otherRival();
      for (const a of [this.ally, other!]) {
        if (!a) continue;
        if (a.launched) {
          // volvió de las estrellas (¡A LAS ESTRELLAS! también alcanza al compañero y al otro rival)
          a.launched = false;
          this.tweens.killTweensOf(a.ch);
          a.ch.setAngle(0).setAlpha(1);
          a.ch.shadow.setVisible(true);
        }
        this.clearRacket(a);
        a.stun = 0;
        a.warp = 1;
        a.vanished = false;
        a.lift = 0;
        a.spin = undefined; // (23-11-2026) VOLTERETA / PATINAJE del aliado cortados por el fin del punto
        a.squat = undefined;
        this.tweens.killTweensOf(a);
        a.ch.releaseRemate();
        a.remoteRemate = undefined;
        a.ch.resetPose();
      }
      // (19-11-2026, dobles reales) en los DOS equipos el compañero espera en la red, en el lado contrario: el del que saca y el del que recibe.
      // El que recibe se queda al fondo en el lado del cuadro CRUZADO (sitio A del equipo humano; `this.bot` en el rival)
      this.setActor(this.ally, NET_X - DOUBLES_NET_GAP, clamp(2 * LAT_C - this.player.y, Y_MIN + 40, Y_MAX - 40));
      if (other) this.setActor(other, NET_X + DOUBLES_NET_GAP, clamp(2 * LAT_C - this.bot.y, Y_MIN + 40, Y_MAX - 40));
      this.ally.ch.facing = 1;
      if (other) other.ch.facing = -1;
      // RECIBE el equipo humano: cada uno tiene su lado FIJO (el jugador / host, el de y > centro; el aliado / invitado, el otro). Si el cuadro
      // cruzado de este punto es del aliado, él va al fondo (sitio A) y tú a la red (sitio B). En red lo resuelve hostInA (más abajo)
      const humansRecvA = this.player.y > LAT_C; // sitio A (el del receptor) en el lado de y > centro
      // (también) juego de saque del ALIADO contra bots: él va al sitio de saque (A, al fondo) y tú a la red
      if (!this.net2 && ((this.server === 'bot' && !humansRecvA) || this.allyServes)) {
        const px = this.player.x;
        const py = this.player.y;
        this.setActor(this.player, this.ally.x, this.ally.y);
        this.setActor(this.ally, px, py);
      }
      // 2v2 online: el plano del punto tiene dos sitios (A = el de `player` en el 2v2 contra bots: al fondo si saca el equipo, y B = el del aliado: en la red).
      // Saca el humano al azar (net2ServerIsHost): ocupa A; si recibe el equipo, ocupa A (el receptor) el dueño de ese lado: el host si A está en
      // y > centro, si no el invitado. Cada teléfono se dibuja como `player`.
      if (this.net2) {
        const hostInA = this.server === 'bot' ? humansRecvA : this.net2ServerIsHost();
        if (this.net2host ? !hostInA : hostInA) {
          const px = this.player.x;
          const py = this.player.y;
          this.setActor(this.player, this.ally.x, this.ally.y);
          this.setActor(this.ally, px, py);
        }
      }
      if (this.net2) {
        this.net2Anchor(0, this.ally.x, this.ally.y);
        if (!this.net2host) {
          this.net2Anchor(1, this.rivalActors[0].x, this.rivalActors[0].y);
          this.net2Anchor(2, this.rivalActors[1].x, this.rivalActors[1].y);
        }
      }
      // quién devuelve el SAQUE: el del equipo que recibe que quedó al fondo, en el lado del cuadro cruzado (el rival: `this.bot`, ver startPoint)
      this.serveReceiver = this.server === 'bot' ? (this.player.x <= this.ally.x ? this.player : this.ally) : this.bot;
      for (const actor of [this.ally, ...this.rivalActors]) this.serveFormation.set(actor, { x: actor.x, y: actor.y });
      // (19-11-2026) LOG 2v2 online: quién saca y quién recibe en este teléfono (los dos deben coincidir)
      if (this.net2) this.diag?.log('serve2', { srv: this.server, iServe: this.net2IServe, srvActor: this.diag2Who(this.srvActor()), recv: this.diag2Who(this.serveReceiver), game: this.score.gameIndex, faults: this.faults, score: this.diag2Score() });
    }
    // PRUEBAS del DUELO EN LA RED: en el PRIMER juego (0-0 en juegos) el bot, tras devolver, se queda pegado a la red.
    // Se apaga con localStorage 'dev.botNet' = '0' (y no existe en red: el rival es el otro teléfono). Quitar al terminar las pruebas.
    const netTest = !this.botProd && !this.net && !this.doubles && !this.tutorial && this.score.games[0] + this.score.games[1] === 0 && !devFlagOff('dev.botNet'); // (26-11-2026, usuario) no en el tutorial: ahí el bot varía sus tiros
    this.netTestOn = netTest;
    // (05-12-2026, usuario) BOT PRODUCCIÓN: sube a la red un punto de cada BOT_PRODUCTION.net.every (mínimo 3 por partido) y alguno más al azar
    const N = BOT_PRODUCTION.net;
    this.botNetPoint = this.botProd && (this.score.played % N.every === N.offset || Math.random() < N.chance);
    this.ai.homeX = null; // pegado a la red solo después del saque y su resto (update lo pone: serveLock)
    this.brain.netPractice = netTest; // y en ese juego solo peloteo suave a la red (BotBrain.netPractice)
    this.ai.reset(this.bot.x, this.bot.y);
    if (this.doubles) {
      const o2 = this.otherRival();
      const ob = o2 ? this.rivalBrains[this.rivalActors.indexOf(o2)] : null;
      if (o2 && ob) ob.ai.reset(o2.x, o2.y);
    }
    // en red: el suavizado del rival arranca desde su posición de saque (si no, volvía a sus últimas posiciones del
    // punto anterior y saltaba de vuelta al empezar el punto)
    if (this.net2 && this.ally) {
      // el invitado ve a su compañero (el host) como ally: sus posiciones de saque son las del host con los papeles cambiados
      // (los papeles de player / aliado ya se colocaron arriba, una sola vez: antes se intercambiaban dos veces y se anulaban)
      for (let k = 0; k < 3; k++) {
        const a = this.net2Actor(k);
        if (a) this.net2Anchor(k, a.x, a.y);
      }
    } else if (this.net) {
      this.netAnchor(this.bot.x, this.bot.y);
      this.diagCause = 'saque';
      // (21-11-2026, log online: saltos de 80-290 px en CADA punto) el rival ya no aparece de golpe en su sitio de saque: el dibujo se
      // desliza desde donde se le veía (NET_POINT_SLIDE_MS); la posición real ya es la del saque (solo cambia lo que se ve)
      const ox = prevBot.x - this.bot.x;
      const oy = prevBot.y - this.bot.y;
      const d = Math.hypot(ox, oy);
      this.netSnap = d > 6 && d < 520 ? { x: ox, y: oy, at: performance.now(), ms: NET_POINT_SLIDE_MS } : null;
    }
    // Al terminar el punto el jugador reaparece directamente en su posición de saque.
    // Haz lo mismo con su mascota solo cuando el jugador sí cambió de lugar.
    if (Math.hypot(this.player.x - playerBefore.x, this.player.y - playerBefore.y) > 5) {
      const pet = this.petOf('player');
      if (pet) {
        pet.pos.x = clamp(this.player.x, P_X[0], P_X[1]);
        pet.pos.y = clamp(this.player.y + PET_SIDE_Y, Y_MIN - 20, Y_MAX + 60);
      }
    }
    this.holdBall();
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

  private holdBall() {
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

  /** Cuadro de saque diagonal que corresponde al sacador actual. */
  private computeServeBox() {
    const srv = this.srvActor();
    const sl = (NET_X - COURT.left) * 0.538;
    const x0 = this.server === 'player' ? NET_X : NET_X - sl;
    const x1 = this.server === 'player' ? NET_X + sl : NET_X;
    const upper = srv.y > LAT_C; // sacando desde y>centro -> cuadro con y<centro
    this.serveBox = { x0, x1, y0: upper ? COURT.top : LAT_C, y1: upper ? LAT_C : COURT.bottom };
  }

  private showServeHint() {
    this.hideServeHint();
    const b = this.serveBox;
    const g = this.add.graphics().setDepth(0.5);
    g.fillStyle(0xffd23f, 0.3).fillPoints([this.P(b.x0, b.y0), this.P(b.x0, b.y1), this.P(b.x1, b.y1), this.P(b.x1, b.y0)], true);
    g.lineStyle(4, 0xffd23f, 0.9).strokePoints([this.P(b.x0, b.y0), this.P(b.x0, b.y1), this.P(b.x1, b.y1), this.P(b.x1, b.y0)], true);
    this.tweens.add({ targets: g, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 });
    this.serveHint = g;
  }

  private hideServeHint() {
    if (!this.serveHint) return;
    this.tweens.killTweensOf(this.serveHint);
    this.serveHint.destroy();
    this.serveHint = undefined;
  }

  private inServiceBox(x: number, y: number) {
    const b = this.serveBox;
    const m = 6; // la bola que toca la línea es buena
    return x >= b.x0 - m && x <= b.x1 + m && y >= b.y0 - m && y <= b.y1 + m;
  }

  /** Corrige el vuelo del compañero del nivel 11 si pega en la red o el primer bote sería malo. */
  private keepIntroAllyShotIn(tx: number, ty: number, serve = false) {
    const s = this.ball.s;
    const flight = { ...s };
    const crossing: NetCrossing = { y: 0 };
    const dt = 1 / 120;
    for (let t = 0; t < FLIGHT_MAX_S; t += dt) {
      const event = stepBall(flight, dt, crossing);
      if (event === 'net' || (serve && (crossing.clearance ?? Infinity) <= SERVE.letBand)) break;
      if (event === 'bounce') {
        const inBounds = serve ? this.inServiceBox(flight.x, flight.y) : isInCourt(flight.x, flight.y, true);
        if (flight.x > NET_X && inBounds) return;
        break;
      }
    }
    // Conserva el destino y el efecto lateral al rehacer la trayectoria con caída tras la red.
    const duration = clamp((tx - s.x) / s.vx, 0.6, 1.4);
    const ay = s.ay;
    aimDipShot(s, tx, ty - 0.5 * (ay ?? 0) * duration * duration, duration, 24);
    s.ay = ay;
  }

  /**
   * (cambio 959, usuario: "valida que el marcador exista al siguiente punto") al empezar cada punto el marcador queda visible y entero, sin
   * importar qué cinemática o COMBO lo haya ocultado (en el tutorial, tickGuideDim le vuelve a poner su opacidad en el mismo cuadro)
   */
  private hudSafety() {
    // (paso 7, C) se sueltan las cinemáticas; el APOCALIPSIS, la pausa del COMBO y el DUELO, solo si ya no siguen (la guía no se suelta)
    const keep = [...(this.ui.has('apocUi') ? ['apocUi'] : []), ...(this.comboPause ? ['combo', 'comboGesture'] : []), ...(this.duel ? ['duel', 'duelBtns', 'duelHud'] : [])];
    this.ui.releaseCinematics(keep);
  }
  startPoint(secondServe = false) {
    this.dropZeroCameBack = false; // (02-12-2026) punto nuevo: nada pendiente del DROP SHOT 0 anterior
    if (this.phase === 'over') return;
    this.hudSafety(); // (cambio 959) punto nuevo: el marcador SIEMPRE a la vista
    this.updateHud(); // (20-11-2026) respaldo: el marcador de arriba se actualiza con el splash; aquí queda seguro al día
    // en red, un saque / lanzamiento del rival puede adelantar el punto: la llamada retrasada ya no hace nada
    if (this.net && this.phase !== 'pointover' && this.phase !== 'intro') return;
    this.resetRallyClock();
    // (12-12-2026, usuario) punto nuevo: ningún brillo de ESTRELLA del punto anterior sigue en la cancha (al completar la barra o al activar el COMBO)
    this.resetPointCombo();
    // (27-11-2026, usuario) ESPECIAL pulsado tras sacar (falta, o con el punto ya decidido) que no salió: se desarma al volver a sacar
    // (también su sonido de carga, que seguía sonando)
    this.resetPointSmash();
    this.tutDirector.resetPoint(secondServe); // (paso 6, B4) siempre, como antes
    this.resistShieldClear(); // (02-12-2026) el escudo no pasa al punto siguiente
    this.tutDirector.resetPointRest();
    // (25-11-2026, usuario) puntos guiados: nivel 1 = saca el bot el 1.º y tú los otros 2; nivel 2 = sacas tú los 2. Después, el turno normal
    // por los puntos que cuentan (empiezas tú: 1 tú, 2 el bot, 2 tú)
    // (25-11-2026, usuario) nivel 3: sacas tú en P1 (cortita) y P2 (remate); en P3 saca el rival (lo respondes y luego su ESPECIAL)
    this.score.fixedServer = this.guide === 'first' && this.score.played < 3 ? (this.score.played === 0 ? 1 : 0) : this.guide === 'spin' && this.score.played < 3 ? 0 : this.guide === 'l3' && this.score.played < 4 ? (this.score.played === 2 ? 1 : 0) : this.guide === 'l4' && this.score.played < 3 ? (this.score.played === 0 ? 0 : 1) : this.guide === 'l5' && this.score.played < 4 ? (this.score.played < 2 ? 0 : 1) : this.guide === 'l6' && this.score.played < 3 ? (this.score.played < 2 ? 0 : 1) : this.guide === 'l7' && this.score.played < 3 ? 0 : this.guide === 'l8' && this.score.played < 2 ? 0 : this.guide === 'l9' && this.score.played < 2 ? 0 : null;
    this.tutDirector.resetPointPause(); // (paso 6, B4) siempre, como antes
    this.netNextSecond = false;
    this.rallyOutMarkPending = false;
    this.stopCharge();
    if (!secondServe) this.faults = 0;
    // el rival sortea su modo (NORMAL / CONCENTRADO / COMPETITIVO) al empezar cada punto
    if (!secondServe) this.brain.onPointStart(this.score.points, this.score.games);
    this.tutorialGuardPoint(secondServe);
    this.tutorialBotNervousAtMatchPoint(secondServe);
    // 2v2: el que saca y el que recibe primero es siempre el rival 1 (el activo vuelve a ser él); el 2.º rival también sortea su ánimo
    if (this.doubles && this.rivalActors.length === 2) {
      // saque alternado entre los dos rivales (cada juego que sacan, uno distinto). (19-11-2026, dobles reales) recibiendo, el del lado del
      // cuadro cruzado: cada rival tiene su lado FIJO (el 1.º, el de y < centro: puntos pares; el 2.º, el otro: puntos impares)
      const even = (this.score.points[0] + this.score.points[1]) % 2 === 0; // mismo lado que placeForServe (`side`)
      const idx = this.score.server === 1 ? Math.floor((this.score.alternateServeEachPoint ? this.score.points[0] + this.score.points[1] : this.score.gameIndex) / 2) % 2 : even ? 0 : 1; // nivel 11: rival 1 y luego rival 2
      this.bot = this.rivalActors[idx];
      this.brain = this.rivalBrains[idx];
      this.ai = this.brain.ai;
      this.useRivalKit(idx);
      if (!secondServe) this.rivalBrains[1 - idx].onPointStart(this.score.points, this.score.games);
      this.rivalSpecialUsed = false;
      this.allyDash = null;
      this.allyDashBall = false;
    }
    this.bot.ch.setSprint(false); // DASH del rival cortado por el fin del punto
    this.resetPointRally();
    // INFERNO DRIVE: se puede volver a usar; lo que quedó armado sin ejecutarse se desarma (no se consume)
    if (this.inferno.armed) this.smashBtn.setArmed(false);
    this.tut.onPointPowers(); // (paso 6, B4) nivel 9, P2: la ULTI llena y lista
    this.resetPointUlti();
    this.resetPointServe();
    this.placeForServe();
    this.phase = 'serve';
    {
      // (08-12-2026) EVENTOS: punto nuevo, sin lava (los charcos no salen cerca de quien saca)
      const sa = this.srvActor();
      this.ev?.pointStart({ x: sa.x, y: sa.y });
      this.evServeKind = null;
    }
    this.serveClock = this.meServes ? SERVE.timeLimit : 0; // 5 s para sacar (solo el jugador)
    this.serveClockText.setVisible(false);
    this.board?.setInfo(null);
    this.computeServeBox();
    // (25-11-2026, usuario) el cuadro de saque resaltado solo cuando sacas tú (ya no se marca dónde sacará el rival)
    if (this.meServes) this.showServeHint();
    else this.hideServeHint();
    // zona de colocación: la mitad de la línea de fondo del lado desde el que se saca
    const srvA = this.srvActor();
    this.serveZone = srvA.y > LAT_C ? [LAT_C + 10, COURT.bottom] : [COURT.top, LAT_C - 10];
    if (this.meServes) this.joy.release();
    else if (this.allyServes) {
      // el aliado bot saca solo, con el plan del rival (tipo, destino y momento del golpe)
      this.botPlan = this.serveAI.plan(this.faults, this.allyBrain?.ai.d ?? this.ai.d, this.intro2v2);
      this.allyTossAt = this.time.now + this.botPlan.wait * 1000;
    } else if (this.simBots && this.server === 'bot') {
      // el rival decide ya su saque (tipo, destino y momento) y se coloca antes de lanzar
      this.botPlan = this.planBotServe();
      this.brain.serveWait = this.botPlan.wait;
      this.botServeY = clamp(LAT_C + Math.sign(srvA.y - LAT_C) * rand(40, 150), this.serveZone[0], this.serveZone[1]);
    }
    this.setServeUi(this.meServes);
    if (this.tutorial && this.score.shortMatch && !secondServe && !this.winGoalShown && this.score.played === this.tut.guidedPointCount()) {
      this.winGoalShown = true;
      this.showWinGoal();
    }
    // menos textos: el turno lo indica la etiqueta SERVICIO sobre quien saca y el marcador ya mostró Iguales/Ventaja
    if (secondServe) this.sideNotice('2º servicio', 0xff9a1f, 1100); // aviso lateral (estilo único de avisos)
    // en red: lanzamiento del rival que llegó antes
    if (this.net && this.netPendingToss && this.netRemoteServes()) {
      const k = this.netPendingToss as ServeKind;
      this.netPendingToss = null;
      this.beginToss(k);
    }
  }

  /** (paso 4) reinicio: COMBO: ningún brillo de ESTRELLA ni destello blanco del punto anterior. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  private resetPointCombo() {
    this.stopAllStarGlows();
    this.clearComboWhite();
  }

  /** (paso 4) reinicio: ESPECIAL armado que no salió: se desarma y se corta su sonido de carga. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  private resetPointSmash() {
    this.disarmUnusedSmash();
    this.fadeOutSnd(this.smashSnd);
    this.smashSnd = null;
  }

  /** (paso 4) reinicio: el punto empieza sin saque en curso, sin último golpe ni botes, y la pelota sin poder. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  private resetPointRally() {
    this.serving = false;
    this.lungeAt = 0;
    this.lastHitter = null;
    this.bounces = 0;
    this.ball.setPower(false);
    this.ball.setElement(this.smashEl);
    this.ball.setIgnited(false); // con el ESPECIAL armado la pelota sigue normal hasta tu golpe
  }

  /** (paso 4) reinicio: ULTI / INFERNO: libres otra vez, sin vuelo ni víctima, controles con su opacidad normal. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  private resetPointUlti() {
    this.inferno.onPointStart();
    this.infernoFlight = false;
    this.ultiOwner = null; // punto nuevo: las dos ULTIS vuelven a estar libres
    this.ui.release('ulti');
    this.ultiVictim = null;
    this.ultiLanded = false;
  }

  /** (paso 4) reinicio: saque: sin estela, sin LET ni red, control del saque desde cero. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  private resetPointServe() {
    this.ball.clearTrail();
    this.serveLet = false;
    this.serveNetLoss = false;
    this.serveCtl.reset();
    this.serveContactDone = false;
    this.serveDirect = false;
  }

  // ---------------------------------------------------------------- saque manual
  private srvActor() {
    // 2v2 online: saca el humano que salió al azar (el otro, visto como compañero); contra bots, el aliado en sus juegos de saque (allyServes)
    if (this.server === 'player') return (this.net2 && !this.net2IServe) || this.allyServes ? (this.ally ?? this.player) : this.player;
    return this.bot;
  }

  /** ¿Se muestran los botones de saque? (turno de saque del jugador, hasta que golpea) */
  serveUiOn() {
    return this.serveControlsOn;
  }

  /** Cambia entre los botones de saque y DASH/SMASH. */
  setServeUi(on: boolean) {
    this.serveControlsOn = on;
    const lesson = this.guideServeLesson();
    const normal = on && lesson !== 'tap' && lesson !== 'spin';
    // EFECTO PELOTA (saque con efecto) bloqueado por nivel: su botón no sale
    const spin = on && (lesson === 'spin' || this.unlocked('spin'));
    // (paso 7, B) el saque es el ESTADO BASE de los botones (el árbitro: si otra fuente los oculta, siguen ocultos)
    this.ui.set('serve', { serveNormal: normal, serveSpin: spin, dash: !on, smash: !on });
    // lo de ServeButton.show que no es visibilidad: el botón que sale se reinicia, el que se va pierde el brillo
    for (const [b, v] of [[this.serveNormalBtn, normal], [this.serveSpinBtn, spin]] as const) {
      if (v) b.resetState();
      else b.setCue(false);
    }
    this.dashBtn.enabled = !on && this.unlocked('defensive');
    this.smashBtn.enabled = !on && this.unlocked('special');
    this.paintLocks();
  }

  /** DEFENSIVO / ESPECIAL bloqueados por nivel: botón apagado con candado y "NIVEL n" debajo (domain/unlocks.ts). */
  private paintLocks() {
    for (const [btn, key] of [[this.dashBtn, 'defensive'], [this.smashBtn, 'special']] as const) {
      const locked = !this.unlocked(key);
      if (!locked) continue;
      btn.setEnabled(false);
      // (25-11-2026, usuario) "NIVEL n" en el centro del botón (ya no debajo)
      btn.setSubLabel('');
      btn.setLockText(unlockLabel(key));
    }
  }

  /**
   * Pulsación de saque del jugador: 1ª lanza la pelota, 2ª (mismo tipo) golpea.
   * `fromTap` = toque en la mitad derecha de la pantalla (saque normal). Con el botón verde el saque
   * normal puede salir DIRECTO si se golpea en el punto máximo.
   */
  private onServeButton(kind: ServeKind, fromTap = false) {
    if (this.tut.serveHeld()) return; // (27-11-2026, usuario) nivel 8: primero la explicación de la ZONA (y nivel 9, la del COMBO)
    if (this.paused || this.server !== 'player' || !this.meServes || this.tut.serveAimPaused()) return;
    // (25-11-2026, usuario) nivel 2, P1: tras lanzar, el golpe no se puede dar hasta que pase la pausa del reloj (si no, el 2.º toque rápido sacaba antes)
    if (this.tut.serveAimTooEarly()) return;
    const aimWait = this.tut.serveAimWait(fromTap); // (25-11-2026, usuario) tras el reloj: P2 tocando la pantalla, P3 con el botón de SAQUE DIRECTO
    if (aimWait) {
      if (aimWait === 'go' && this.phase === 'toss' && this.serveCtl.state === 'AIMING') this.beginSwing();
      return;
    }
    const lesson = this.guideServeLesson();
    if ((lesson === 'tap' && (!fromTap || kind !== 'normal')) || (lesson === 'direct' && (fromTap || kind !== 'normal')) || (lesson === 'spin' && kind !== 'spin')) return;
    const ctl = this.serveCtl;
    if (ctl.state === 'POSITIONING' && this.phase === 'serve') {
      this.serveDirect = kind === 'normal' && !fromTap;
      this.beginToss(kind);
    }
    else if (ctl.state === 'AIMING' && ctl.kind === kind && this.phase === 'toss') this.beginSwing();
  }

  /** Lanza la pelota en vertical y empieza la animación de saque (queda a la espera con el brazo arriba). */
  beginToss(kind: ServeKind) {
    if (!this.serveCtl.startToss(kind)) return;
    this.phase = 'toss';
    this.tossFromDy = this.ball.s.y - this.srvActor().y; // de dónde sale la pelota (la mano / posición de espera)
    const tutRival = this.tut.botServeScripted();
    // (cambio 828, usuario) rival del tutorial nivel 1: la pelota sigue en la MANO hasta que su clip llega al frame 2 (el que la suelta);
    // ahí sube (la guía congela pelota y reloj del saque mientras tanto)
    const handFirst = this.tut.botTossHandFirst(tutRival);
    this.ball.s.vz = handFirst ? 0 : SERVE.tossVz;
    const release = handFirst ? () => {
      this.tut.onBotTossRelease();
      this.ball.s.vz = SERVE.tossVz;
    } : undefined;
    this.srvActor().ch.serve(kind === 'normal' ? 'normal' : 'spin', tutRival, tutRival ? SERVE.tossVz / GRAVITY : undefined, release); // (cambio 827) frames 2-3 durante la subida
    if (this.meServes) this.net?.sendAction('toss', { kind });
    if (this.meServes) {
      const [mine, other] = kind === 'normal' ? [this.serveNormalBtn, this.serveSpinBtn] : [this.serveSpinBtn, this.serveNormalBtn];
      mine.setChosen(true);
      other.setLocked(true); // no se puede cambiar de tipo de saque a mitad del lanzamiento
    }
  }

  /** Segunda pulsación: la raqueta viaja hasta la pelota; el contacto llega con el retardo de la animación. */
  beginSwing() {
    const srv = this.srvActor();
    // Un saque tiene un solo inicio de swing: después del primer contacto no se acepta otra orden visual o de IA.
    if (this.serveContactDone || this.phase !== 'toss' || this.serveCtl.state !== 'AIMING') {
      return;
    }
    if (!this.serveCtl.pressHit(srv.ch.serveContactDelay())) return;
    srv.ch.serveRelease();
    this.serveJump(srv, srv.ch.serveContactDelay());
    // en red el rival ve el golpe del saque a la vez (clip del golpe y salto), no al llegar la pelota
    if (srv === this.player) this.net?.sendAction('serve-swing');
    this.serveNormalBtn.setCue(false);
    this.serveSpinBtn.setCue(false);
  }

  /**
   * Salto del saque (solo visual): si en el instante del contacto la pelota va a estar más alta que la
   * raqueta del personaje de pie, salta lo justo para que la raqueta llegue a la pelota y vuelve al suelo.
   * No cambia el momento del contacto, la calidad del saque ni la física.
   */
  private serveJump(a: Actor, contactS: number) {
    const s = this.ball.s;
    const t = Math.max(0, contactS);
    const zc = s.z + s.vz * t - 0.5 * (s.g ?? GRAVITY) * t * t; // altura prevista de la pelota en el contacto
    const ch = a.ch;
    const k = Math.abs(ch.scaleY) || 1;
    const above = (project(a.x, a.y).sy - project(s.x, s.y, zc).sy) / k; // pelota sobre los pies, en unidades del personaje
    const rk = ch.serveRacket();
    const up = Math.max(0, Math.min(SERVE_JUMP.max, above - rk.z)); // el cordaje (no el borde del sprite) debe llegar a la pelota
    // lateral: la pelota sube recta, así que es el sacador quien se corre un poco para que el cordaje quede bajo ella
    const ballSx = project(s.x, s.y, zc).sx;
    const dx = Phaser.Math.Clamp((ballSx - ch.x) / k - rk.dx, -SERVE_JUMP.maxShift, SERVE_JUMP.maxShift);
    if (up <= 4 && Math.abs(dx) < 3) return;
    // avanza con el mismo reloj que el saque (update): la cima coincide con el contacto aunque bajen los FPS
    this.serveJumpState = { a, t: 0, up, rise: Math.max(0.08, t), dx };
    defFx.serveTakeoff(this, a.x, a.y, a.ch.depth);
  }

  /** Avanza el salto del saque (subida hasta el contacto, breve pausa arriba y caída). */
  private tickServeJump(dt: number) {
    const j = this.serveJumpState;
    if (!j) return;
    j.t += dt;
    const hang = SERVE_JUMP.hangMs / 1000;
    const fall = SERVE_JUMP.fallMs / 1000;
    let f = 0; // 0 = de pie, 1 = en el contacto (salto y ajuste lateral van juntos)
    if (j.t < j.rise) {
      const q = j.t / j.rise;
      f = 1 - (1 - q) * (1 - q);
    } else if (j.t < j.rise + hang) f = 1;
    else if (j.t < j.rise + hang + fall) {
      const q = (j.t - j.rise - hang) / fall;
      f = 1 - q * q;
    } else {
      this.serveJumpState = undefined;
      defFx.jumpLand(this, j.a.x, j.a.y, 0.38, false);
    }
    j.a.ch.rig.y = -j.up * f;
    j.a.ch.rig.x = j.dx * f;
  }

  /**
   * Destino (en el cuadro de saque) para un punto de apuntado y un error de ejecución. `depthF` = profundidad elegida
   * (0 = red, 1 = línea de saque); por defecto la del tipo de saque.
   */
  private serveSpot(who: Who, kind: ServeKind, aimT: number, errLat = 0, errDepth = 0, depthF = kind === 'spin' ? SERVE.depth.spin : SERVE.depth.normal) {
    const b = this.serveBox;
    const inset = 14;
    const f = clamp(depthF + errDepth, 0.12, 1.4);
    const tx = who === 'player' ? b.x0 + (b.x1 - b.x0) * f : b.x1 - (b.x1 - b.x0) * f;
    const ty = b.y0 + inset + (b.y1 - b.y0 - inset * 2) * clamp(aimT + errLat, -0.6, 1.6);
    return { tx, ty };
  }

  /**
   * Zona del saque del jugador (1 de 6) según el joystick mientras la pelota está en el aire: columna -1 izquierda /
   * 0 centro / 1 derecha (|x| ≥ DIAG_X); fila 'short' (abajo, cerca de la red) con el joystick abajo, si no 'deep'
   * (arriba, junto a la línea de saque). Sin joystick: centro arriba.
   */
  private playerServeZone(): { col: -1 | 0 | 1; row: 'deep' | 'short' } {
    const d = this.shotDir();
    return { col: this.shotSide(d), row: d.y >= DIAG_X ? 'short' : 'deep' };
  }

  /** (25-11-2026, usuario) desvío dentro de la zona del saque: 0 con la pasiva de PRECISIÓN; si no, al azar dentro de la zona, nunca en el centro */
  private serveZoneOffset(): { lat: number; dep: number } {
    if (this.passivePrecision > 0) return { lat: 0, dep: 0 };
    const b = this.serveBox;
    const h = b.y1 - b.y0;
    const halfCol = h / 6 / (h - 28); // media columna en unidades de aimT
    const halfRow = 0.22; // media fila (cada fila es la mitad del cuadro: 0,25), sin pisar las líneas
    const pick = () => (Math.random() < 0.5 ? -1 : 1) * rand(0.35, 0.8);
    return { lat: pick() * halfCol, dep: pick() * halfRow };
  }

  /** Apuntado del jugador: punto lateral (aimT) y profundidad de su zona. */
  private playerServeAim(_kind: ServeKind) {
    const z = this.playerServeZone();
    // centro de la columna (1/6, 1/2 o 5/6 del ancho) pasado al apuntado de serveSpot, que deja un margen de 14 a cada lado
    const b = this.serveBox;
    const h = b.y1 - b.y0;
    const inset = 14;
    return {
      aimT: ((h * (z.col + 1.5)) / 3 - inset) / (h - inset * 2),
      depthF: z.row === 'short' ? SERVE.zones.short : SERVE.zones.deep,
      zone: z,
    };
  }

  /** Contacto de la raqueta con la pelota: calidad según el momento y salida de la pelota con la física normal. */
  private executeServe() {
    // La máquina de estados ya debería dejar llegar un solo contacto; esta barrera evita un segundo golpe
    // si el flujo visual o una acción de red intenta resolver el mismo saque otra vez.
    if (this.serveContactDone) return;
    this.serveContactDone = true;
    this.srvActor().ch.serveContact(); // (cambio 821) el frame del golpe (5) cae justo en el contacto: tú, el bot y el rival online
    this.ball.setServeCue(false); // (09-12-2026) por si golpeó con la pelota en blanco
    const who = this.server;
    const srv = this.srvActor();
    const s = this.ball.s;
    const ctl = this.serveCtl;
    const kind = ctl.kind ?? 'normal';
    const guided = (who === 'player' && !!this.guideServeLesson()) || (who === 'bot' && this.doingGuidePoint());
    const safeAllyServe = this.intro2v2 && this.allyServes;
    // (02-12-2026, usuario) saque SEGURO del rival (sin doble falta): nunca al aire / bajo / flojo; la única falta posible es la elegida en planBotServe
    const botSafe = (who === 'bot' && !guided) || safeAllyServe;
    const q0 = guided ? 'perfect' : ctl.evaluate(s.z, s.vz);
    const quality = botSafe && q0 !== 'perfect' ? 'normal' : q0;
    // (08-12-2026, usuario) saque EXACTO: el perfecto dado JUSTO en lo más alto (tu precisión; el bot y el aliado bot, a veces). Solo él saca el
    // aviso ROJO de velocidad y, con efecto, el SUPER EFECTO
    const mine = who === 'player' && !this.allyServes;
    const exact = quality === 'perfect' && (mine ? this.serveCtl.pressAcc >= SERVE.exactAcc : !guided && Math.random() < BOT_SERVE.exactChance);
    if (this.net && who === 'player') this.netHit = { charged: false, overhead: false, volley: false, serveSpin: kind === 'spin', ...(exact ? { serveExact: true } : {}) };
    if (who === 'player' && kind === 'spin') this.tutMission('tSpinServe'); // (24-11-2026) misión del tutorial
    if (who === 'player' && !this.allyServes) this.evServeKind = kind; // (08-12-2026) EVENTOS: el reto se cumple al botar en el cuadro
    this.hideServeHint();
    this.serveAim.setVisible(false);
    this.setServeUi(false); // se restauran DASH y SMASH...
    this.lockAbilities(); // ...pero bloqueados un momento para no pulsarlos por error
    this.serveClock = 0;
    this.serveClockText.setVisible(false);
    this.board?.setInfo(null);
    this.serveNetLoss = false;
    if (quality === 'miss') {
      // golpe en vacío: la pelota sigue cayendo y será falta al botar
      this.sideNotice('Al aire', 0xff9a1f, 1100);
      return;
    }

    const second = this.faults > 0 ? 1 : 0;
    if (quality === 'low') {
      // la pelota está demasiado baja: sale casi plana contra la red y el punto se pierde
      const tn = 0.55;
      s.vx = (NET_X - s.x) / tn;
      s.vz = (12 - s.z + 0.5 * GRAVITY * tn * tn) / tn; // llega a la red a ~12 de altura (la red mide NET_HEIGHT)
      s.vy = (LAT_C - s.y) / (tn * 1.6);
      s.ay = undefined;
      this.ball.setKind('normal');
      this.lastHitter = who;
      this.bounces = 0;
      this.serving = true;
      this.serveNetLoss = true;
      this.phase = 'rally';
      if (who === 'player') this.ai.onPlayerHit(false);
      else this.ai.onBotHit();
      this.hitFx(s.x, s.y, s.z, false, 0.1);
      return;
    }
    const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2; // ~ N(0,1)
    const [eLat0, eDep0] = SERVE.error[quality];
    const pcut = who === 'player' ? 1 - this.passivePrecision : 1; // PRECISIÓN (pasiva de Mai): el saque se desvía menos
    const eLat = eLat0 * pcut;
    const eDep = eDep0 * pcut;
    const pAim = who === 'player' && !this.allyServes ? this.playerServeAim(kind) : null; // el aliado bot apunta con su plan (botPlan.aimT)
    const aimT = pAim ? pAim.aimT : this.botPlan.aimT;
    // saque DIRECTO: botón verde + golpe en el punto máximo
    const direct = who === 'player' && kind === 'normal' && this.serveDirect && quality === 'perfect';
    // botón verde sin dar en el aro: algo de directo (menos que el DIRECTO)
    const semiDirect = who === 'player' && kind === 'normal' && this.serveDirect && quality === 'normal';
    // toque (sin botón) en el aro: fuerte, sin directo ni efecto, un poco alto
    const tapPerfect = who === 'player' && kind === 'normal' && !this.serveDirect && quality === 'perfect';
    const bigSpin = kind === 'spin' && exact; // (08-12-2026, usuario) el SUPER EFECTO es solo del saque exacto
    this.serveDirect = false;
    // el DIRECTO es más rápido y plano; el destino es el centro de la zona elegida (sin ir más al fondo)
    const extraDepth = direct && !pAim ? SERVE.direct.depth - SERVE.depth.normal : 0;
    // (25-11-2026, usuario) el saque del jugador cae en la ZONA apuntada: con la pasiva de PRECISIÓN, en su centro; sin ella, en otro punto
    // de la zona al azar (nunca el centro). Solo el saque no perfecto suma además el error de siempre
    const zo = pAim ? this.serveZoneOffset() : null;
    const errL = zo ? zo.lat + (quality === 'perfect' ? 0 : g() * eLat) : g() * eLat;
    const errD = zo ? zo.dep + (quality === 'perfect' ? 0 : g() * eDep) : g() * eDep + extraDepth;
    let { tx, ty } = this.serveSpot(who, kind, aimT, errL, errD, pAim?.depthF);
    if (this.net && !this.doubles && (direct || semiDirect) && pAim) {
      const { y0, y1 } = this.serveBox;
      // Solo la columna que da a la línea lateral. La esquina de la T conserva su ángulo.
      if (y1 === LAT_C && pAim.zone.col === -1) ty = Math.max(ty, y0 + SERVE.direct.onlineOuterInset);
      if (y0 === LAT_C && pAim.zone.col === 1) ty = Math.min(ty, y1 - SERVE.direct.onlineOuterInset);
    }
    if (botSafe) {
      // dentro del cuadro de saque, con margen a las líneas
      const b = this.serveBox;
      tx = clamp(tx, Math.min(b.x0, b.x1) + 18, Math.max(b.x0, b.x1) - 18);
      ty = clamp(ty, Math.min(b.y0, b.y1) + 18, Math.max(b.y0, b.y1) - 18);
    }
    if (guided && !pAim) {
      tx = (this.serveBox.x0 + this.serveBox.x1) / 2;
      ty = (this.serveBox.y0 + this.serveBox.y1) / 2;
      if (who === 'bot' && this.guide === 'l4') ty = clamp(s.y + (this.player.y - s.y) * (tx - s.x) / (this.player.x - s.x), this.serveBox.y0 + 12, this.serveBox.y1 - 12); // (26-11-2026) hacia ti
      if (who === 'bot' && (this.guide === 'first' || this.guide === 'spin')) ty = clamp(s.y + (this.guideTargetY(this.serveBox.y0 < LAT_C ? -1 : 1) - s.y) * (tx - s.x) / (this.player.x - s.x), this.serveBox.y0 + 12, this.serveBox.y1 - 12);
    }
    // (04-12-2026, usuario) saque PERFECTO del jugador: cuanto más cerca del punto más alto, más rápido (la máxima solo clavándolo)
    const qMult = who === 'player' && !this.allyServes && quality === 'perfect'
      ? SERVE.speed.normal[second] + (SERVE.speed.perfect[second] - SERVE.speed.normal[second]) * Math.pow(this.serveCtl.pressAcc, SERVE.perfectCurve)
      : SERVE.speed[quality][second];
    let speed =
      SERVE_SPEED * qMult * (kind === 'spin' ? SERVE.spinSpeedMult : 1) * (direct ? SERVE.direct.speedMult : semiDirect ? SERVE.directPartial.speedMult : 1);
    const margin = direct
      ? SERVE.direct.margin
      : semiDirect
        ? SERVE.directPartial.margin
        : tapPerfect
          ? SERVE.tapPerfect.margin
          : kind === 'spin' && quality !== 'weak'
            ? SERVE.spinMargin
            : quality === 'perfect'
              ? 22
              : quality === 'normal'
                ? rand(8, 20)
                : rand(-4, 10);
    // (14-11-2026) el saque del RIVAL no sale en globo: los lentos (flojo / segundo saque) subían hasta ~340 de altura contra ~230 del perfecto. Se sube su velocidad hasta
    // que la altura máxima baje del tope. (El saque del jugador no cambia: un saque flojo suyo sigue siendo un castigo.)
    if (who === 'bot') speed = this.noLobServeSpeed(s, tx, ty, speed, margin);

    // el SAQUE nunca sale en globo: el vuelo solo puede alargarse un poco para pasar la red (si no, red / falta)
    aimShot(s, tx, ty, speed, margin, guided ? Infinity : SERVE_MAX_STRETCH);
    // (25-11-2026, usuario) saque a la FILA DE ABAJO (cerca de la red): un saque normal tendría que ir en globo para pasar la red
    // (vuelo 1,2-1,4 s, altura ~300); sale como los demás (~0,9 s) con CAÍDA tras la red
    if (pAim?.zone.row === 'short' && kind === 'normal') aimDipShot(s, tx, ty, Math.max(0.9, Math.hypot(tx - s.x, ty - s.y) / speed), Math.min(margin, 8));
    // (18-11-2026) el saque por toque en el aro ya NO se aplana: sale fuerte y un poco alto (SERVE.tapPerfect); el aplanado es del botón verde
    if (kind === 'spin') {
      // curva hacia el lado al que se apunta: se apunta antes para que la pelota bote donde se eligió.
      // El tiempo de vuelo cambia al desplazar el punto de apuntado, así que se itera hasta que converge.
      // en el aro: efecto GRANDE (más curva y más patada al botar)
      // (25-11-2026, usuario) curva suave hacia el lado del que saca (la pelota se ondula hacia ese lado)
      const ay = (bigSpin ? SERVE.spinBigAy : SERVE.spinAy) * (Math.sign(srv.y - LAT_C) || 1) * (who === 'player' ? 1 + this.passiveSpin : 1); // EFECTO de Mat
      let aimY = ty;
      for (let i = 0; i < 4; i++) {
        const T = (tx - s.x) / s.vx;
        aimY = ty - 0.5 * ay * T * T;
        aimShot(s, tx, aimY, speed, margin, guided ? Infinity : SERVE_MAX_STRETCH);
      }
      s.ay = ay;
    }
    // golpe defectuoso: la pelota sale más baja y puede ir a la red (falta), rozar la cinta (let) o quedarse corta
    if (!guided && !botSafe && Math.random() < SERVE.flawChance[quality]) s.vz -= rand(SERVE.flawDrop[0], SERVE.flawDrop[1]);
    // (02-12-2026, usuario) la única FALTA del rival en el partido (si tocó): a la red
    if (who === 'bot' && botSafe && this.botServeFaultPlanned) {
      this.botServeFaultPlanned = false;
      aimNetFault(s, -1);
    }
    if (safeAllyServe) this.keepIntroAllyShotIn(tx, ty, true);
    this.ball.setKind(kind === 'spin' ? 'side' : 'normal', quality === 'perfect', who === 'player' ? this.trailLook : undefined);
    this.ball.setSpinServeTrail(kind === 'spin');
    this.lastHitter = who;
    // (29-11-2026, usuario) el SAQUE de quien está en ZONA también derriba al que lo devuelve (zonePush)
    if (!this.net && !this.doubles && (who === 'player' || who === 'bot')) this.zonePushOn = this.zone.active(who) ? (who === 'player' ? 'bot' : 'player') : null;
    if (who === 'bot' && this.net2host) {
      this.netHitPending = true; // el saque de un bot del host: el invitado lo ve (golpe a = el bot)
      this.netHitA = this.rivalActors.indexOf(this.bot) + 1;
      if (exact) this.netHit = { ...this.netHit, serveExact: true }; // (08-12-2026) el invitado ve su aviso rojo
    }
    this.bounces = 0;
    this.serving = true;
    this.serveLet = false;
    this.phase = 'rally';
    if (who === 'player') this.ai.onPlayerHit(quality === 'perfect');
    else this.ai.onBotHit();
    // potencia real del saque (la velocidad que lleva) para el efecto de impacto
    const mult = qMult * (kind === 'spin' ? SERVE.spinSpeedMult : 1);
    // (cambio 824, usuario) el saque NORMAL del rival (no exacto) con un impacto mediano: saque-impacto sí, pero sin el tamaño ni la estela
    // de los saques más fuertes (el tutorial lo da siempre por perfecto y salía al máximo)
    const serveFxLevel = clamp((mult - 0.8) / 0.6, 0, 1);
    this.hitFx(s.x, s.y, s.z, false, who !== 'player' && !exact ? Math.min(serveFxLevel, 0.45) : serveFxLevel, false, undefined, 'ball-saque-1');
    if (exact) this.powerServeFx(s.x, s.y, s.z, who === 'player'); // (08-12-2026, usuario) saque EXACTO: sprite + partículas
    // (09-12-2026, usuario: "dice saque perfecto y no salió la alerta roja, salió a 163 km/h") ¡SAQUE PERFECTO! = el del aviso ROJO (exacto y
    // rápido: serveIsRed). Los demás saques de la ventana azul solo dejan el anillo, sin texto, sonido ni la misión
    const red = this.serveIsRed(exact);
    if (quality === 'perfect') this.perfectFx(s.x, s.y, s.z, direct, bigSpin, red);
    // Perfect Timing en el saque: el saque YA tiene su ventana perfecta y su bonus (SERVE.speed); aquí solo
    // se suma el feedback común (sonido + vibración), sin más potencia (evita acumular bonificaciones)
    // (04-12-2026, usuario) sigue aunque el PERFECTO del peloteo esté apagado: el perfecto queda en el saque y el SMASH
    if (quality === 'perfect' && who === 'player' && red) {
      vibrate(TIMING.fx.vibrateMs);
      if (TIMING.fx.sound) perfectSound(this);
      this.tutMission('tPerfect'); // misión "Saque PERFECTO"
    }
    if (who === 'player' && devFlagOn('dev.timingDebug')) console.info(`[timing] saque ${kind} calidad=${quality} vel=${speed.toFixed(0)} z=${s.z.toFixed(0)}`);
    this.announceServeSpeed(exact); // el que saca (tú, el aliado o el bot) y el que recibe ven la velocidad
  }

  /**
   * (21-11-2026, usuario) Aviso lateral con la VELOCIDAD DEL SAQUE ("SAQUE 182 KM/H", número y borde amarillo / verde / rojo según sea leve / bueno /
   * fuerte; config.ts SERVE_KMH). Sale al golpear el saque, en los tres casos: el tuyo y el del bot (executeServe) y el del rival online (se mide la
   * pelota que llega en su golpe, igual en los dos teléfonos). No sale en los saques que no pasan (al aire, a la red).
   */
  /** km/h del saque que acaba de salir (la pelota) */
  private serveKmh() {
    const s = this.ball.s;
    return Math.round(Math.hypot(s.vx, s.vy) * SERVE_KMH.perUnit);
  }

  /** (09-12-2026, usuario) saque del aviso ROJO = saque PERFECTO: exacto (justo en lo más alto) y desde SERVE_KMH.strong (200 km/h) */
  private serveIsRed(exact?: boolean) {
    return exact === true && this.serveKmh() >= SERVE_KMH.strong;
  }

  private announceServeSpeed(exact?: boolean) {
    if (this.tut.serveSpeedHidden()) return; // (02-12-2026, usuario) nivel 9, P1: sin el aviso de la potencia del saque (foco en la instrucción)
    const kmh = this.serveKmh();
    const C = SERVE_KMH.colors;
    // (08-12-2026, usuario) ROJO solo con el saque EXACTO; los demás, como mucho verde. Sin dato (rival online con versión vieja), por km/h
    // (09-12-2026, usuario: "hice unos 180 y salió la alerta roja") el ROJO pide las DOS cosas: saque EXACTO y al menos SERVE_KMH.strong (200 km/h).
    // Un saque normal exacto ronda 180 km/h (SERVE.speed.normal + extra × 0,9^perfectCurve): queda VERDE; el rojo es para el directo / con efecto exactos
    const strongOk = kmh >= SERVE_KMH.strong;
    const color = exact === true ? (strongOk ? C.strong : C.good) : exact === false ? (kmh >= SERVE_KMH.good ? C.good : C.light) : strongOk ? C.strong : kmh >= SERVE_KMH.good ? C.good : C.light;
    // un momento después del golpe: la cuenta atrás del saque se está yendo del mismo sitio
    this.time.delayedCall(SERVE_KMH.delayMs, () => this.sys.isActive() && this.phase !== 'over' && !this.noSideNotices() && showServeSpeedNotice(this, kmh, color, SERVE_KMH.holdMs));
  }

  /** Velocidad mínima del saque del rival para que su vuelo no suba más que BOT_SERVE_MAX_APEX (sin globos). */
  private noLobServeSpeed(s: BallState, tx: number, ty: number, speed: number, margin: number): number {
    // (15-11-2026) TOPE: antes la velocidad podía subir hasta 2,26 veces (14 pasos de ×1,06) cuando el golpe salía bajo (saque flojo o muy pronto):
    // un saque "flojo" salía más rápido que uno perfecto del jugador. Ahora no pasa del 25 % sobre el suyo ni de 1,25 × SERVE_SPEED, y nunca
    // por debajo de su velocidad normal. Si con ese tope aún sube un poco más, se acepta un vuelo algo alto antes que un cañonazo.
    const cap = Math.max(speed, Math.min(speed * 1.25, SERVE_SPEED * 1.25));
    let sp = speed;
    for (let i = 0; i < 14; i++) {
      const t = { ...s };
      aimShot(t, tx, ty, sp, margin, SERVE_MAX_STRETCH);
      const apex = t.z + (t.vz > 0 ? (t.vz * t.vz) / (2 * GRAVITY) : 0);
      if (apex <= BOT_SERVE_MAX_APEX || sp >= cap) break;
      sp = Math.min(cap, sp * 1.06);
    }
    return sp;
  }

  /** Efecto del saque perfecto: anillo azul neón y texto (dorado y más fuerte si es DIRECTO). */
  private perfectFx(bx: number, by: number, bz: number, direct = false, bigSpin = false, red = true) {
    const up = this.srvActor().x < NET_X;
    if (direct) {
      const p = project(bx, by, bz);
      serveSpeedStrips(this, p.sx, p.sy, p.s, up, [0xffd23f, NEON], 3500);
      this.ball.setImpactTrail(1, 0xffd23f);
      this.cameras.main.flash(110, 255, 220, 120);
      this.cameras.main.shake(120, 0.006);
      // (27-11-2026, usuario) el texto, en la T de quien saca y hacia su lado (antes en lo alto del saque: a media pantalla)
      const srv = this.srvActor();
      const mine = srv.x < NET_X;
      const tx = mine ? NET_X - (NET_X - COURT.left) * 0.538 : NET_X + (COURT.right - NET_X) * 0.538;
      const ty = LAT_C + Math.sign(srv.y - LAT_C || 1) * HALF_W * 0.3;
      const tp = project(tx, ty, 0);
      this.popText(tp.sx, tp.sy - 20, '¡SAQUE DIRECTO!', '#ffd23f', 38);
      return;
    }
    // (cambio 824, usuario) el saque del RIVAL solo con su hoja saque-impacto (hitFx): sin el anillo cian dibujado por código encima
    if (this.server !== 'player') return;
    const p = project(bx, by, bz);
    serveSpeedStrips(this, p.sx, p.sy, p.s, up, [NEON, 0xffffff], 3500);
    if (this.server !== 'player' || this.tut.comboLesson() || !red) return; // el rival solo muestra el anillo // (02-12-2026) nivel 9, P1: sin texto // (09-12-2026) sin aviso rojo: solo el anillo
    this.cameras.main.flash(100, 120, 230, 255);
    this.popText(p.sx, p.sy - 50, bigSpin ? '¡SUPER EFECTO!' : '¡SAQUE PERFECTO!', '#7ff0ff', 38);
  }

  /** DASH y SMASH visibles pero bloqueados un momento tras sacar (evita pulsarlos sin querer). */
  private lockAbilities() {
    this.dashBtn.setEnabled(false);
    this.smashBtn.setEnabled(false);
    this.time.delayedCall(SERVE.abilityLock * 1000, () => {
      if (this.serveUiOn()) return; // ya se está sacando otra vez: los controla setServeUi
      this.dashBtn.setEnabled(this.unlocked('defensive') && !this.tut.defensiveButtonOff());
      this.smashBtn.setEnabled(this.unlocked('special'));
    });
  }

  /** El jugador tiene SERVE.timeLimit segundos para sacar; los últimos 3 se muestran. Al agotarse: falta. */
  private tickServeClock(dt: number) {
    const st = this.serveCtl.state;
    if (this.serveAutoOnce) {
      if (this.phase !== 'toss' && this.phase !== 'serve') this.serveAutoOnce = false;
      else if (this.phase === 'toss' && st === 'AIMING' && this.ball.s.vz <= 0) {
        this.serveAutoOnce = false;
        this.onServeButton(this.serveCtl.kind ?? 'normal');
      }
    }
    // (18-11-2026, usuario) con la pelota ya lanzada ('toss') el reloj se PAUSA: lanzar en el último segundo ya no da falta por
    // tiempo con la pelota en el aire; si la atrapas (catchBall → 'serve') sigue contando desde donde iba
    const counting = !this.tut.serveHeld() && !this.guideServeLesson() && this.serveClock > 0 && this.meServes && this.phase === 'serve' && st !== 'SWING' && st !== 'SERVE_RESULT';
    if (!counting) {
      this.serveClockText.setVisible(false);
      this.board?.setInfo(null);
      this.serveCountdown.hide();
      return;
    }
    this.serveClock -= dt;
    if (this.serveClock <= 0) {
      this.serveClock = 0;
      this.serveClockText.setVisible(false);
      this.board?.setInfo(null);
      this.serveCountdown.final('TIEMPO'); // en el mismo aviso lateral de la cuenta atrás (antes, cartel al centro)
      if (this.net2 && !this.net2host) this.net?.sendAction('serve-timeout'); // 2v2 online: el host juzga la falta (aquí no se lanzó nada que él vea)
      // (25-11-2026, usuario) nivel 2, P1, SEGUNDO saque: sin falta por tiempo; saca solo (lanza y golpea en lo alto)
      // (25-11-2026, usuario) también en los puntos guiados donde sacas tú (globo del nivel 2; cortita y remate del nivel 3): no descoordina el tutorial
      if (this.faults > 0 && this.tut.autoServeOnFault()) {
        this.serveAutoOnce = true;
        this.onServeButton('normal', true);
        return;
      }
      this.tossFault();
      return;
    }
    // cuenta atrás del saque (5..1): solo en el aviso lateral. (21-11-2026, usuario) la píldora bajo el marcador queda SOLO con "JUEGO N":
    // ya no dice "SACA EN n" (ni otros datos)
    const n = Math.ceil(this.serveClock);
    if (n <= 5) {
      this.serveCountdown.show(n); // aviso lateral (donde sale DOBLE FALTA): 5-4 naranja, 3-2 rojo, 1 todo rojo
    }
  }

  /** La pelota lanzada baja sin que se golpee: el servidor la atrapa y puede lanzarla de nuevo (sin falta). */
  private catchBall() {
    // en red, el lanzamiento del rival lo resuelve su teléfono (llega 'catch')
    if (this.net && this.netRemoteServes() && !this.netApplying) return;
    if (this.net && this.meServes) this.net.sendAction('catch');
    this.serveCtl.reset();
    this.serveContactDone = false;
    this.phase = 'serve';
    this.srvActor().ch.resetPose();
    this.serveAim.setVisible(false);
    if (this.meServes) this.setServeUi(true);
    else if (this.simBots && this.server === 'bot') {
      this.botPlan = this.planBotServe();
      this.brain.serveWait = 0.5;
    }
    this.holdBall();
  }

  /** Falta de saque sin golpe válido: la pelota cae sin golpearse (golpe en vacío) o se acabó el tiempo. */
  private tossFault() {
    // (03-12-2026, log AWS sala 7f31) 1v1 online: la falta del LANZAMIENTO (golpe en vacío / tiempo) la juzga SOLO el teléfono que
    // saca. Antes el que recibe también la juzgaba con su copia del lanzamiento: los dos mandaban 'fault', cada uno aplicaba la
    // suya y la del otro (= DOBLE FALTA falsa) y, como la 2.ª llegaba por la red, nadie mandaba el PUNTO al servidor: su marcador
    // quedaba un punto atrás y el partido no se cerraba (terminó por desconexión).
    if (this.net && !this.net2 && !this.meServes && !this.netApplying) return;
    this.setServeUi(false);
    this.hideServeHint();
    this.serveAim.setVisible(false);
    this.serveCtl.state = 'SERVE_RESULT';
    this.serving = true;
    // NO se usa el setter: en red marcaría un golpe pendiente y se enviaría al rival un HIT FANTASMA (la pelota ni se
    // golpeó). El rival lo aplicaría como un saque real y juzgaría esa pelota, sumando puntos extra. La falta se avisa
    // sola (netGate → 'fault' / 'point') desde serviceFault.
    this._lastHitter = this.server;
    this.phase = 'rally';
    this.netForceAuthority = this.meServes;
    this.serviceFault();
    this.netForceAuthority = false;
  }

  /** Let: la pelota rozó la cinta de la red y cayó en el cuadro. Se repite el saque sin falta. */
  private serveLetCall() {
    if (this.netGate('let')) return;
    this.serveLet = false;
    this.netNextSecond = this.faults > 0;
    this.phase = 'pointover';
    this.sideNotice('Let', 0xff9a1f, 1000);
    this.time.delayedCall(1000, () => this.startPoint(this.faults > 0));
  }

  /**
   * Destino mientras se apunta (solo el jugador que saca): el cuadro de saque dividido en sus 6 zonas, la elegida
   * resaltada, y el punto de bote.
   */
  private renderServeAim() {
    const g = this.serveAim;
    const ctl = this.serveCtl;
    const on = this.meServes && this.phase === 'toss' && (ctl.state === 'TOSS' || ctl.state === 'AIMING');
    g.clear();
    g.setVisible(on);
    if (!on || !ctl.kind) return;
    const aim = this.playerServeAim(ctl.kind);
    const b = this.serveBox;
    // el cuadro del jugador va de la red (x0) a la línea de saque (x1); columnas en y (izquierda = y0)
    const xm = (b.x0 + b.x1) / 2;
    const y3 = (b.y1 - b.y0) / 3;
    const cx0 = aim.zone.row === 'short' ? b.x0 : xm;
    const cy0 = b.y0 + y3 * (aim.zone.col + 1);
    g.fillStyle(0xffd23f, 0.35).fillPoints([this.P(cx0, cy0), this.P(cx0, cy0 + y3), this.P(cx0 + (xm - b.x0), cy0 + y3), this.P(cx0 + (xm - b.x0), cy0)], true);
    g.lineStyle(2, 0xffffff, 0.45);
    g.lineBetween(this.P(xm, b.y0).x, this.P(xm, b.y0).y, this.P(xm, b.y1).x, this.P(xm, b.y1).y);
    for (const yy of [b.y0 + y3, b.y0 + y3 * 2]) g.lineBetween(this.P(b.x0, yy).x, this.P(b.x0, yy).y, this.P(b.x1, yy).x, this.P(b.x1, yy).y);
    // (sin el aro del punto de bote: basta el cuadro resaltado)
  }

  /**
   * Fin del partido con un DROP SHOT 0: la pelota sigue moviéndose (con la fase ya en 'over') hasta dar 2 botes en la cancha de `side` (o
   * 2,5 s como máximo) y entonces sale el final (`done`). null = nada pendiente.
   */
  private finaleBall: { side: Who; bounces: number; t: number; done: () => void } | null = null;

  /** Avanza la pelota del DROP SHOT 0 que dio el partido y lanza el final al segundo bote en la cancha de quien lo tiró. */
  private stepFinaleBall(dt: number) {
    const f = this.finaleBall;
    if (!f) return;
    f.t += dt;
    const sub = 3;
    for (let i = 0; i < sub; i++) {
      const px = this.ball.s.x;
      const vz0 = this.ball.s.vz;
      const ev = stepBall(this.ball.s, dt / sub);
      this.checkBackWall(px);
      if (ev !== 'bounce' || vz0 > -80) continue; // un bote de verdad (rodando no cuenta)
      this.bounceFx(this.ball.s.x, this.ball.s.y);
      const home = f.side === 'player' ? this.ball.s.x < NET_X : this.ball.s.x > NET_X;
      if (home) f.bounces++;
    }
    if (f.bounces >= 2 || f.t >= 2.5) {
      this.finaleBall = null;
      this.time.delayedCall(f.bounces >= 2 ? 250 : 0, f.done);
    }
  }

  /** DROP SHOT 0 que ya botó y vuelve hacia quien lo tiró (null = ninguno). Lo puede devolver el rival hasta que pase la red. */
  private dropZeroBack: Who | null = null;
  /** (02-12-2026) el DROP SHOT 0 ya botó y vuelve hacia quien lo tiró (su siguiente bote en ese campo apaga los efectos de la pelota) */
  private dropZeroCameBack = false;

  /**
   * (15-11-2026) DROP SHOT 0 de vuelta: si el rival lo devolvió (cambió quien golpeó) ya no cuenta; si la pelota volvió a pasar
   * la red hacia el lado de quien lo tiró sin que el rival la tocara, es su punto.
   */
  private checkDropZeroBack() {
    const w = this.dropZeroBack;
    if (!w) return;
    if (this.lastHitter !== w) {
      this.dropZeroBack = null;
      return;
    }
    const x = this.ball.s.x;
    const home = w === 'player' ? x < NET_X : x > NET_X;
    if (!home) return;
    this.dropZeroBack = null;
    this.ball.setMaxCharge(false); // (15-11-2026) vuelve a su cancha: ya es punto, la pelota pierde el resplandor y los rayos del máximo
    this.pointTo(w, '¡DROP SHOT 0!', w === 'player' ? '#bfffe0' : '#ff9aa3');
  }

  /** ¿Pared del fondo activa? (WALL.enabled y sin localStorage 'dev.backWall' = '0') */
  private backWallOn() {
    if (!WALL.enabled) return false; // también en red: rebote y efectos; el resultado del punto lo decide la autoridad de la red
    try {
      return localStorage.getItem('dev.backWall') !== '0';
    } catch {
      return true;
    }
  }

  /**
   * Pared del fondo del rival: si la pelota la alcanza en este subpaso, rebota con su impacto. Si el punto
   * seguía vivo, lo termina (tras botar bien → punto de quien golpeó; sin botar → fuera; saque → falta).
   */
  private checkBackWall(prevX: number) {
    const w = this.backWall;
    if (!w || !this.backWallOn()) return;
    const s = this.ball.s;
    const kind = wallHit(prevX, s, w);
    if (!kind) return;
    const p = project(s.x, s.y, s.z);
    const ground = project(s.x, s.y, 0);
    const wasPower = this.ball.power;
    // (18-11-2026) la bola de la ULTI o del ESPECIAL choca con la pared: ball-impacto-pared (antes ball-ulti-pared, solo ULTI)
    if (this.infernoFlight || wasPower) sfx(this, 'ball-impacto-pared');
    const wallEl: FxElement = this.infernoFlight ? this.infernoEl : this.smashFlightEl; // colores del poder de la bola (INFERNO o SMASH)
    // INFERNO DRIVE: al chocar con la pared se apaga la bola de fuego (vuelve la pelota normal)
    if (this.infernoFlight) {
      this.infernoFlight = false;
      this.infernoBounced = true;
      this.ball.setPower(false);
      this.ball.quietFx = false;
      this.fire.clear();
    }
    // (15-11-2026) ESPECIAL (cualquier poder: fuego, hielo, viento, rayo, sombra, luz): al chocar con la pared se le quita el
    // aspecto del poder y vuelve como pelota normal (antes rebotaba con la bola, la estela y el efecto del elemento)
    if (wasPower) {
      this.ball.setPower(false);
      this.ball.setIgnited(false);
      this.ball.setKind('normal');
      this.superFlight = false;
      this.smoke.clear();
      this.elementFx.clear();
    }
    // (26-11-2026, usuario) golpe CARGADO AL MÁXIMO (directo o globo): al chocar con la pared vuelve a ser pelota normal (sin brillo, rayos ni estela)
    if (this.ball.isMax) {
      this.ball.setMaxCharge(false);
      this.ball.setKind('normal');
      this.maxLob = null;
      this.returnShove = null;
    }
    this.wallFx.impact(kind, p.sx, p.sy, p.s, ground.sy + 3, wasPower, wallEl);
    // en red solo se ve el rebote: los puntos llegan por los mensajes de la red (pointTo / bote), no por la pared
    if (this.net) return;
    const out = wallOutcome({ rally: this.phase === 'rally', hitter: this.lastHitter, serving: this.serving, bounces: this.bounces });
    if (out.kind === 'fault') this.serviceFault();
    else if (out.kind === 'point' && this.lastHitter) {
      const hitter = this.lastHitter;
      const receiver: Who = hitter === 'player' ? 'bot' : 'player';
      if (out.winner === 'receiver') this.pointTo(receiver, '¡FUERA!', '#ff7a85');
      else this.pointTo(hitter, hitter === 'player' ? '¡PUNTO!' : 'Punto rival', hitter === 'player' ? '#8fd0ff' : '#ff9aa3');
    }
  }

  /** Falta de saque: segundo saque, o doble falta = punto del rival. */
  private serviceFault() {
    if (this.phase !== 'rally' || !this.serving) return;
    // en red: la doble falta se avisa solo como PUNTO (lo envía pointTo); la primera, como falta
    if (this.faults + 1 < 2 && this.netGate('fault')) return;
    if (this.faults + 1 >= 2 && this.net && !this.netApplying && !(this.net2host || this.netForceAuthority || this.lastHitter === 'bot')) return; // (2v2 online: el host juzga todo, también el saque del invitado)
    this.serving = false;
    // (25-11-2026, usuario) nivel 2, P2 (lección del SAQUE CON EFECTO): fallar no suma falta ni da el punto; se repite el saque
    if (this.guide === 'spin' && this.score.played === 1) {
      this.phase = 'pointover';
      const h0 = this.headPos(this.srvActor());
      this.popText(h0.x, h0.y - 10, 'REPITAMOS EL PUNTO', '#ffc42e', 36);
      this.time.delayedCall(1100, () => this.startPoint(false));
      return;
    }
    this.faults++;
    if (this.lastHitter === 'bot') this.botServeFaults++; // (02-12-2026) tope de faltas del rival por partido
    const receiver: Who = this.lastHitter === 'player' ? 'bot' : 'player';
    if (this.faults >= 2) {
      this.pointTo(receiver, 'DOBLE FALTA', '#ff7a85');
      return;
    }
    this.phase = 'pointover';
    this.netNextSecond = true;
    // FALTA sobre quien sacó (como el ¡PERFECTO!), no en un cartel al centro
    const srv = this.srvActor(); // quien sacó (2v2 online: puede ser el compañero)
    const h = this.headPos(srv);
    this.popText(h.x, h.y - 10, 'FALTA', '#ffc42e', 36);
    this.time.delayedCall(1100, () => this.startPoint(true));
  }
  /**
   * (26-11-2026, usuario) EMOTES del rival bot (con SU cara): 2 puntos seguidos suyos = se ríe; pierde un juego = enojado o llorando.
   * Tutorial (partido corto): al llegar tú a 3 puntos, enojado o llorando, solo en 2 de cada 3 partidas (`tut3`).
   */
  private botEmoteOnPoint(w: Who, botLostGame = false) {
    const e = this.botEmotes;
    e.won[w === 'player' ? 0 : 1]++;
    e.run = w === 'bot' ? e.run + 1 : 0;
    let kind: 'happy' | 'wow' | 'cry' | null = null;
    if (w === 'bot' && e.run === 2) kind = 'happy';
    else if (w === 'player' && botLostGame && !this.score.shortMatch) kind = Math.random() < 0.5 ? 'wow' : 'cry';
    else if (w === 'player' && this.score.shortMatch && this.tutorial && e.tut3 && this.score.points[0] === 3) {
      e.tut3 = false;
      kind = Math.random() < 0.5 ? 'wow' : 'cry';
    }
    if (!kind) return;
    // (08-12-2026, usuario) TUTORIAL: el bot usa solo SUS reacciones (las de su personaje). Partido normal: cualquiera de cualquier personaje, del mismo
    // ánimo (alegre o triste), menos las legendarias
    const own = this.skinOf(this.bot);
    let k: EmoteKind = kind;
    let art = own;
    if (!this.tutorial) {
      const mood: readonly EmoteKind[] = kind === 'happy' ? ['happy', 'laugh2', 'cool'] : ['wow', 'cry', 'furious', 'nervous', 'heartbreak'];
      const pool = COMMON_EMOTE_VARIANTS.filter((v) => mood.includes(v.kind) && hasEmoteArt(this, v.kind, v.skin));
      if (pool.length) {
        const v = Phaser.Utils.Array.GetRandom(pool);
        k = v.kind;
        art = v.skin;
      }
    } else if (!hasEmoteVariant(kind, own) || !hasEmoteArt(this, kind, own)) return; // no tiene la reacción o su textura aún no cargó
    // un instante después del punto, como una reacción
    this.time.delayedCall(Phaser.Math.Between(500, 1100), () => {
      if (this.sys.isActive()) this.emotes.showRemote(k, () => this.headPos(this.bot), art);
    });
  }

  /** (10-12-2026) En el tutorial, el rival se pone nervioso antes de un punto que el jugador puede cerrar. */
  private tutorialPlayerMatchPoint() {
    if (!this.tutorial || getPlayer().level > 12) return false;
    const [p, r] = this.score.points;
    if (this.score.shortMatch) return p === 3 && p >= r;
    if (this.score.games[0] < GAMES_TO_WIN - 1) return false;
    const winsGame = p >= 3 && r >= 3 ? (p > r || (GOLDEN_POINT && p === r)) : p === 3;
    return winsGame;
  }

  /** (10-12-2026) Reacción contextual del rival: nervios antes del punto de partido. */
  private tutorialBotNervousAtMatchPoint(secondServe: boolean) {
    if (secondServe || !this.tutorialPlayerMatchPoint()) return;
    const own = this.skinOf(this.bot);
    if (!hasEmoteVariant('nervous', own) || !hasEmoteArt(this, 'nervous', own)) return;
    this.time.delayedCall(320, () => {
      if (this.sys.isActive() && this.phase !== 'over') this.emotes.showRemote('nervous', () => this.headPos(this.bot), own);
    });
  }

  /** (10-12-2026) Reacción inmediata del rival al recibir un smash en el tutorial. */
  private tutorialBotSurprisedBySmash() {
    if (!this.tutorial || getPlayer().level > 12 || !hasEmoteVariant('wow', this.skinOf(this.bot)) || !hasEmoteArt(this, 'wow', this.skinOf(this.bot))) return;
    const own = this.skinOf(this.bot);
    this.time.delayedCall(120, () => {
      if (this.sys.isActive() && this.phase === 'rally') this.emotes.showRemote('wow', () => this.headPos(this.bot), own);
    });
  }


  /**
   * (24-11-2026, usuario) Tutorial que se gana siempre (hasta el nivel 9, domain/tutorialMatch.ts): en los puntos libres el bot tira fuera más
   * cuanto mejor va (empatados la mitad, ganando siempre). No toca los puntos guiados (el guion manda).
   */
  private tutorialGuardPoint(secondServe: boolean) {
    const lv = getPlayer().level;
    const on = this.tutorial && !this.doingGuidePoint();
    const chance = on ? botForcedOutChance(lv, this.score.points[0], this.score.points[1]) : 0;
    for (const b of this.doubles ? this.rivalBrains : [this.brain]) b.forceOut = chance;
    // (26-11-2026, usuario) niveles 1 y 2, puntos libres: el rival falla (fuera o a la red) tras 3 o 4 peloteos
    this.botHitsPoint = 0;
    this.botMissAt = on && lv <= 2 && !this.doubles ? Phaser.Math.Between(3, 4) : on ? this.tut.botMissAt() ?? 0 : 0; // (27-11-2026) nivel 8, P1: falla a los 2-3 // (27-11-2026, usuario) nivel 6, P1: tras 3 a 5 golpes
    if (this.botMissAt) this.brain.forceOut = 0;
    if (!secondServe) {
      this.tutorialBetMissAt = on && lv === TUTORIAL_BET.fromLevel && !this.doubles && hasPaidTutorialBet(this.registry)
        ? Phaser.Math.Between(5, 8)
        : 0;
    }
  }
  /** golpes del rival en este punto y en cuál falla a propósito (0 = no) */
  botHitsPoint = 0;
  botMissAt = 0;
  private tutorialBetMissAt = 0;

  /** (22-11-2026, usuario) los espectadores que aplauden (ambiente-2) lo hacen solo al ganarse un punto */
  private spectatorsCheer: (() => void) | null = null;
  pointTo(w: Who, reason: string, color: string) {
    if (this.phase !== 'rally') return;
    // (07-12-2026) el BOT usó su DEFENSIVO para esta pelota y no llegó: el motivo sobre él
    // (09-12-2026, usuario) o no lo usó porque ni con él llegaba (BotBrain.dashHopeless): solo el NO LLEGÓ, y guarda el DEFENSIVO
    if (w === 'player' && (this.botDefTry || this.brain.dashHopeless) && !this.net && !this.doubles) this.defFail('bot', 'missed');
    if (this.botDefTrace) this.botDefLogPoint(w, reason);
    this.botDefTry = false;
    if (this.netGate('point', w, reason, color)) return;
    if (this.tut.onPointEnd(w, reason) === 'retry') return; // (paso 5) la guía se ocupa del punto (guidePointEnd)
    if (this.lessonPractice()) {
      this.feedLessonBall(); // (24-11-2026) ejercicio del nivel 3 / 4: la pelota vuelve hasta terminarlo
      return;
    }
    // (25-11-2026, usuario) el tutorial ya no repite el punto: si pierdes el partido, se repite el nivel (sin EXP ni premios: MatchEndScene)
    this.coach.cancel(); // (24-11-2026) el punto terminó: el turno del ejercicio en curso se cancela
    this.tut.onPointMissions(w); // (paso 6, B4) misiones de la guía al decidirse el punto (niveles 1, 2 y 8)
    // (log) solo el punto que se aplica de verdad (antes se anotaba también el que decide el otro teléfono)
    this.diag?.log('point', { w, reason, score: `${this.score.points.join('-')} / ${this.score.games.join('-')}` });
    this.ev?.point(w, reason, this.lastHitter); // (08-12-2026) EVENTOS: Drop Shot 0 y errores para el resumen
    // (02-12-2026) 2v2 online (host): por qué perdieron el punto los BOTS rivales (para afinarlos): quién recibía, a qué distancia quedó cada
    // uno de la pelota, su dificultad y si usaron habilidades
    if (this.net2host && w === 'player' && this.rivalActors.length === 2) {
      const b = this.ball.s;
      const d = (a: Actor) => Math.round(Math.hypot(a.x - b.x, (a.y - b.y) * 1.25));
      const [r0, r1] = this.rivalActors;
      this.diag?.log('bot-miss', { reason, recv: this.rivalActors.indexOf(this.bot), d0: d(r0), d1: d(r1), lastHitter: this.lastHitter ?? '-', bounces: this.bounces, tier: this.brain.profile?.tier ?? '-', ball: `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.z)}` });
    }
    // MISIONES POR PARTIDA: antes de limpiar el estado del punto (duelo, rival volando, cadena ESPECIAL → GLOBO).
    // (23-11-2026, usuario) también en el 2v2, las mismas (allí no hay DUELO RED; ¡A LAS ESTRELLAS! vale con cualquiera de los dos rivales)
    if (this.guide !== 'first' && !this.tutMissions && !this.ev) { // (08-12-2026) EVENTOS: sin misiones (no dan monedas)
      const rivalLaunched = this.doubles ? this.rivalActors.some((a) => !!a.launched) : !!this.bot.launched;
      const fresh = missionPoint(this.missions, { winner: w === 'player' ? 'player' : 'rival', reason, rivalLaunched, duel: this.duelUsed });
      fresh.forEach((id, i) => this.time.delayedCall(350 + i * 120, () => this.sys.isActive() && this.phase !== 'over' && showMissionAlert(this, missionDef(id).title, missionReward(missionDef(id), this.doubles)))); // 2v2: lo que paga en monedas 2v2
    }
    if (this.doubles) {
      const who = this.lastActorBySide[w];
      if (who === this.player) this.pointStats.me++;
      else if (who && who === this.ally) {
        this.pointStats.ally++;
        if (w === 'player') this.tutMission('tTeamPoint'); // (24-11-2026) misión del tutorial
      }
      else if (who && who === this.rivalActors[0]) this.pointStats.r1++;
      else if (who && who === this.rivalActors[1]) this.pointStats.r2++;
    }
    if (w === 'player' && ++this.tutPointsWon >= 3) this.tutMission('tPoints3');
    this.tut.onPointAlerts(w); // (paso 6, B4) (24-11-2026) misiones del tutorial: niveles 6, 7 y 8
    if (w === 'player' && reason === '¡DROP SHOT 0!') this.tutMission('tDrop0');
    this.duelAbort('point'); // punto decidido (también el que llega por red): el duelo en curso se cancela
    this.stopAllStarGlows(); // respaldo: ninguna copia del aura queda viva al cerrar el punto
    this.releaseDuelActors();
    this.phase = 'pointover';
    this.resetRallyClock();
    this.spectatorsCheer?.(); // (22-11-2026, usuario) aplauden en cada punto, gane quien gane (tambien el que llega por red)
    this.slowmoAbort(); // TIEMPO LENTO a medias: tiempo, cámara y personaje normales
    this.dropZeroBack = null;
    this.resetPointZone();
    this.stopCharge();
    this.disarmUnusedSmash(); // ESPECIAL armado que no se usó en el punto: se desarma y queda listo otra vez
    this.resetPointNet();
    // marcador antes del punto (el centro muestra el cambio: 30 → 40)
    const prevLabels = this.score.labels();
    const prevGames: [string, string] = [String(this.score.games[0]), String(this.score.games[1])];
    // (25-11-2026, usuario) los puntos guiados también CUENTAN (antes no sumaban: Score.pointTo practice)
    const res = this.score.pointTo(w === 'player' ? 0 : 1, this.tut.pointIsPractice()); // (27-11-2026) nivel 6: P2 y P3 no suman
    if (!this.net) this.botEmoteOnPoint(w, res.gameWinner === 0);
    this.netPlaced = false; // (red) los estados que mande desde ahora son del punto siguiente, aún sin colocarse
    // La entrada en ZONA prepara los puntos siguientes. El cierre del partido apaga cualquier ZONA activa.
    if (res.matchWinner === null) {
      const zr = this.zone.onPoint(w, res.gameWinner !== null);
      // El rival lanzado al cielo no puede activar una Zona para el punto siguiente.
      if (this.bot.launched) {
        this.zone.left.bot = 0;
        this.zone.used.bot = true;
        this.zoneFx.bot?.stop();
        zr.ended = zr.ended.filter((sd) => sd !== 'bot');
        if (zr.entered === 'bot') zr.entered = null;
      }
      for (const sd of zr.ended) this.zoneFx[sd]?.stop();
      if (zr.entered) this.zoneStart(zr.entered);
      // (02-12-2026) LOG: ZONA (quién entra / sale, con el marcador). 'player' = este teléfono
      for (const sd of zr.ended) this.diag?.log('zone-end', { side: sd, score: `${this.score.points.join('-')} / ${this.score.games.join('-')}` });
      if (zr.entered) this.diag?.log('zone-start', { side: zr.entered, score: `${this.score.points.join('-')} / ${this.score.games.join('-')}` });
    }
    if (w === 'player') this.onInfernoPoint();
    else for (const b of this.doubles ? this.rivalBrains : [this.brain]) b.onPointWon(); // la ULTI del rival se carga igual: 3 puntos ganados (en 2v2 la carga es de los dos)
    if (w === 'player' && this.doublesOffline) this.allyBrain?.onPointWon(); // (23-11-2026) la ULTI del ALIADO bot: 3 puntos ganados por tu equipo
    // el motivo (FUERA, RED, DOBLE FALTA…) va dentro del marcador central, no flotando junto al jugador
    const why = reason === '¡PUNTO!' || reason === 'Punto rival' ? null : reason.replace(/[¡!]/g, '');
    void color;
    // (20-11-2026, usuario) el marcador de arriba cambia A LA VEZ que la cifra del marcador del centro (onChange del splash);
    // al terminar el partido no hay splash: se actualiza ya
    if (res.matchWinner !== null) this.updateHud();

    if (res.matchWinner !== null) {
      const win = res.matchWinner === 0;
      this.petCelebrateMatch(win); // (09-12-2026, usuario) la mascota celebra el partido ganado hasta el final (la del rival online, si gana él)
      if (win) this.tutMission('tWin'); // (24-11-2026) misión del tutorial "Gana el partido"
      // (19-11-2026, usuario) en el 2v2, los CUATRO: celebra la pareja ganadora y la otra hace su derrota
      const tm = this.teams();
      for (const a of win ? tm.mine : tm.rivals) this.afterRemateLanding(a, () => a.ch.victory());
      // (02-12-2026, usuario) sin raqueta (perdió con tu ULTI) no hace su derrota (sus sprites llevan raqueta): se queda ahí, quieto
      for (const a of win ? tm.rivals : tm.mine) if (!a.racket) this.afterRemateLanding(a, () => a.ch.defeat());
      this.zoneOffAll();
      this.phase = 'over'; // ya terminó: el fin oficial del servidor (red) no vuelve a lanzar endMatch a mitad del final
      // FIN DEL PARTIDO con espectáculo (fx/matchFinale.ts): marcador final, sello, confeti / ceniza y sonido; luego la
      // pantalla de resultados de siempre
      const finale = () => {
        if (!this.sys.isActive()) return;
        this.diag?.log('end-pose', { at: 'finale', win, me: this.diagActor(this.player), rival: this.diagActor(this.bot) });
        playResultMusic(this, win); // el soundtrack del partido se corta ya: suena el de victoria / derrota
        this.hideMatchUi(); // (14-11-2026) solo el final: fuera marcador, joystick, botones, rendirse y emojis
        // (21-11-2026, usuario) JUEGO, SET Y PARTIDO: la cámara deja de seguir al jugador y se asienta al centro del ambiente
        // (09-12-2026, usuario) la pantalla se CENTRA en el mapa (el centro del ambiente) y vuelve al zoom NORMAL del partido, sin acercar ni alejar; el zoom que se va
        // alejando es el de la pantalla de resultados (MatchEndScene.fitMap), que ya parte de este centro
        const camEnd = this.cameras.main;
        const frEnd = this.ambienteFrame;
        camEnd.pan(frEnd ? frEnd.cx : VIEW.W / 2, frEnd ? frEnd.cy : camEnd.height / 2, 700, 'Sine.easeInOut', true);
        camEnd.zoomTo(VIEW.CAM_ZOOM, 700, 'Sine.easeInOut', true);
        const ms = playMatchFinale(this, { win, playerName: this.doubles ? `${getProfile().name} / ${this.allyName}` : getProfile().name, rivalName: this.doubles ? `${this.botName} / ${this.rival2Name}` : this.botName, games: this.score.shortMatch ? [...this.score.points] : [...this.score.games] });
        this.time.delayedCall(ms + 150, () => this.endMatch(win));
      };
      // (21-11-2026) DROP SHOT 0 que da el partido: el punto se cuenta al cruzar la red de vuelta, pero el final espera a que la pelota bote en
      // la cancha de quien lo tiró y dé otro bote (se ve que volvió). Mientras, la pelota sigue (finaleBall en update). Usuario, bot y online
      // (el teléfono que recibe el punto también lo ve con el mismo motivo).
      if (reason === '¡DROP SHOT 0!') {
        this.finaleBall = { side: w, bounces: 0, t: 0, done: finale };
        return;
      }
      finale();
      return;
    }
    // reacción al punto (hojas nuevas de NXO; no-op para el resto)
    // (18-11-2026, usuario: "no usa el sprite de ganar / perder punto") la carrera (inercia, IA) o la carga la cortaban al instante:
    // se paran antes y durante 'pointover' no se mueven (ver `frozen` y el bot en update)
    for (const a of this.everyone()) {
      a.ch.setMoving(false, 0);
      a.ch.setCharging(false);
      a.ch.setReady(false);
    }
    stopMotion(this.motion);
    this.afterRemateLanding(this.player, () => this.player.ch.pointEnd(w === 'player', w === 'player' && this.epicPoint));
    const rival = this.bot;
    this.afterRemateLanding(rival, () => rival.ch.pointEnd(w === 'bot'));
    if (this.doubles && this.ally) {
      this.ally.ch.pointEnd(w === 'player');
      const other = this.otherRival();
      if (other) this.afterRemateLanding(other, () => other.ch.pointEnd(w === 'bot'));
    }
    // marcador en mitad de la pantalla (~2 s): puntos, o JUEGOS cuando se gana un juego; aviso de punto de partido
    // (21-11-2026, usuario) 2v2: salen los 4 nombres, cada pareja con ' / ' entre los dos (antes solo el tuyo y el del rival 1)
    const names = this.doubles ? { playerName: `${getProfile().name} / ${this.allyName}`, rivalName: `${this.botName} / ${this.rival2Name}`, winner: w } : { playerName: getProfile().name, rivalName: this.botName, winner: w };
    const mp = this.score.shortMatch ? this.score.points.some((p) => p === 3) : isMatchPoint(this.score.points, this.score.games);
    if (res.gameWinner !== null) {
      const g2 = this.score.games;
      this.time.delayedCall(250, () =>
        showPointSplash(this, { ...names, labels: [String(g2[0]), String(g2[1])], prevLabels: prevGames, status: null, matchPoint: false, onChange: () => this.updateHud() }),
      );
      if (mp) this.time.delayedCall(450, () => this.sideNotice('Punto de partido', 0xff3b4e, 1800));
      this.time.delayedCall(250 + POINT_SPLASH_MS + 100 + this.tut.nextPointExtraMs(), () => this.startPoint());
      return;
    }
    const status = [why, this.score.status()].filter(Boolean).join(' · ') || null;
    this.time.delayedCall(250, () => showPointSplash(this, { ...names, labels: this.score.labels(), prevLabels, status: null, matchPoint: false, onChange: () => this.updateHud() }));
    // qué pasó (DOBLE FALTA, FUERA, IGUALES…) y PUNTO DE PARTIDO: avisos que entran desde la izquierda
    if (status) this.time.delayedCall(450, () => this.sideNotice(status, 0xffd23f, 1600));
    if (mp) this.time.delayedCall(650, () => this.sideNotice('Punto de partido', 0xff3b4e, 1600));
    this.time.delayedCall(250 + POINT_SPLASH_MS + 100 + this.tut.nextPointExtraMs(), () => this.startPoint());
  }
  private resetPointZone() {
    return this.zoneCtl.resetPointZone();
  }

  /** (paso 4) reinicio: (red) ESPECIAL armado del rival online y del compañero del 2v2 online: se desarma. Antes, líneas de pointTo (mismo orden, mismo lugar). */
  private resetPointNet() {
    this.netRivalArmed = false; // (red) el del rival también
    this.net2MateArmed = false; // (2v2 online) y el del compañero
  }

  /**
   * (14-11-2026) JUEGO, SET Y PARTIDO: se apaga (fundido) TODA la interfaz fija en pantalla (scrollFactor 0: marcador,
   * joystick, botones de golpe / habilidades / saque, rendirse, emojis, avisos y botones de prueba) y deja de responder.
   * Lo que crea el final después (fx/matchFinale.ts) no se toca.
   */
  private hideMatchUi() {
    this.joy.release();
    this.joy.enabled = false;
    this.ui.set('end', { emotes: false }); // (paso 7, B)
    this.ui.release('guide:focus'); // el botón que enseñaba la guía tampoco queda a la vista
    // (paso 7, B) al terminar el fundido de abajo, los controles quedan ocultos por el árbitro: nada que se suelte después los vuelve a mostrar
    this.time.delayedCall(250, () => this.ui.set('end', { hud: 0, joystick: false, dash: false, smash: false, serveBtns: false, emotes: false, surrender: false, auto: false, comboHud: false, backdrop: false, tests: false }));
    for (const o of [...this.children.list]) {
      const sf = o as unknown as { scrollFactorX?: number; visible?: boolean; alpha?: number };
      if (sf.scrollFactorX !== 0 || !sf.visible) continue;
      o.disableInteractive?.();
      if (o instanceof Phaser.GameObjects.Container) o.each((c: Phaser.GameObjects.GameObject) => c.disableInteractive?.());
      this.tweens.add({ targets: o, alpha: 0, duration: 250, onComplete: () => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible?.(false) });
    }
  }

  /** (19-11-2026) las dos parejas (1v1: tú y el rival; 2v2: tú + tu compañero y los 2 rivales) para las poses del final */
  private teams(): { mine: Actor[]; rivals: Actor[] } {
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
  private zoneOffAll() {
    return this.zoneCtl.zoneOffAll();
  }
  private endMatch(win: boolean, surrendered = false, rivalLeft = false) {
    this.petCelebrateMatch(win); // (09-12-2026) también al ganar por rendición / fin del servidor (red)
    this.duelAbort('end');
    this.zoneOffAll();
    this.phase = 'over';
    this.resetRallyClock();
    playResultMusic(this, win); // (rendición / fin del servidor: aquí; tras el final con espectáculo ya suena y no se reinicia)
    // poses finales aseguradas: si algo cortó la celebración / derrota (p. ej. un estado del rival en red), se vuelven a
    // poner antes de la pantalla de resultados (que usa esas mismas poses en sus cuadros)
    // (19-11-2026, usuario) en el 2v2, los CUATRO (cada pareja con su pose)
    const tm = this.teams();
    if (!surrendered) {
      for (const a of win ? tm.mine : tm.rivals) if (a.ch.debugInfo()?.state !== 'victory') a.ch.victory();
      for (const a of win ? tm.rivals : tm.mine) if (a.ch.debugInfo()?.state !== 'victory') a.ch.defeat(); // (defeat usa el mismo estado 'victory')
    }
    this.diag?.log('end-pose', { at: 'result', win, me: this.diagActor(this.player), rival: this.diagActor(this.bot) });
    this.diag?.flush();
    // final cinematográfico sobre el mismo mapa (fx/matchEnd.ts + scenes/MatchEndScene.ts)
    playMatchEnd(this, {
      winner: (win ? this.player : this.bot).ch,
      loser: (win ? this.bot : this.player).ch,
      ...(this.doubles ? { mate: this.ally?.ch, rival2: this.otherRival()?.ch } : {}),
      data: {
        win,
        surrendered,
        ...(rivalLeft ? { rivalLeft: true } : {}),
        playerName: this.doubles ? `${getProfile().name} / ${this.allyName}` : getProfile().name,
        rivalName: this.doubles ? `${this.botName} / ${this.rival2Name}` : this.botName,
        playerGames: this.score.shortMatch ? this.score.points[0] : this.score.games[0],
        rivalGames: this.score.shortMatch ? this.score.points[1] : this.score.games[1],
        guide: this.guide,
        ...(this.tutorial ? { tutorial: true } : {}), // (24-11-2026) un nivel por partido (MatchEndScene)
        ...(this.tutMissions ? { missionList: [...this.tutMissions], ...(this.tutMissionsRequired ? { missionsRequired: true } : {}) } : {}), // (24-11-2026) misiones del tutorial de este nivel
        botName: this.botName,
        rivalLevel: this.rivalLevel,
        rivalSkin: this.rivalPick ?? undefined, // (25-11-2026) la revancha, con el mismo rival
        ...(this.botRank ? { botRank: this.botRank } : {}), // (09-12-2026) y con el mismo nivel
        ...(this.doubles ? { likes: this.likeData(), doubles: { allyName: this.allyName, rival2Name: this.rival2Name, duo: this.duo ?? undefined }, pointStats: this.bot === this.rivalActors[1] ? { ...this.pointStats, r1: this.pointStats.r2, r2: this.pointStats.r1 } : { ...this.pointStats } } : {}),
        lan: !!this.net,
        // MISIONES POR PARTIDA cumplidas (MatchEndScene las paga en ADICIONALES); en 2v2 no hay
        // (08-12-2026, usuario) EVENTOS: sin misiones; el resumen de retos y errores
        ...(this.ev ? { eventos: { map: this.ev.map, summary: this.ev.summary(), ambiente: this.ambienteKey } } : { missions: [...this.missions.done] }), // (23-11-2026, usuario) también en el 2v2: sección ADICIONALES al final del resultado
      },
    });
  }
  private noRacketHint(): false {
    return this.racketCtl.noRacketHint();
  }

  private serveLockHint(): false {
    const h = this.headPos(this.player);
    this.popText(h.x, h.y, 'Después del resto', '#cfe0ff', 22);
    return false;
  }

  /**
   * Botones DEFENSIVO / ESPECIAL apagados mientras dura el saque y su resto (serveLock) o si aún no se desbloquean por
   * nivel. Solo cambia algo cuando el estado cambia. Durante el saque propio los botones ni se ven (setServeUi).
   */
  /** (27-11-2026) ver liveLock: punto terminado o pelota inalcanzable → DEFENSIVO / ESPECIAL apagados */
  private liveAbilityTick() {
    const now = this.time.now;
    if (now - this.liveLockAt < 100) return;
    this.liveLockAt = now;
    let dash = false;
    let spec = false;
    // los partidos guiados del tutorial llevan sus propios bloqueos (pausas con la pelota quieta): no se tocan
    if (!this.guide && !this.tut.scriptedPoint()) {
      const dead = this.phase === 'pointover' || this.phase === 'over';
      // la pelota viene a tu campo y ya no hay punto de golpeo posible (ni con el DEFENSIVO): el punto está perdido
      const lost = this.phase === 'rally' && this.lastHitter === 'bot' && !this.serving && !this.dashPlan(0.05);
      // el DEFENSIVO solo sirve si hay dónde llegar (sin pelota que venga hacia ti tampoco)
      dash = dead || (this.phase === 'rally' && !this.serving && !this.dashPlan(0.05));
      spec = dead || lost;
    }
    // (02-12-2026, usuario) nivel 9: el ESPECIAL se enciende al salir ¡RIVAL SIN RAQUETA! (antes nadie volvía a revisar el bloqueo)
    const powerReady = this.tut.powerPressReady();
    if (dash !== this.liveLock.dash || spec !== this.liveLock.spec || powerReady !== this.tutPowerOk) {
      this.liveLock = { dash, spec };
      this.tutPowerOk = powerReady;
      this.syncAbilityLock();
    }
  }

  private syncAbilityLock() {
    if (this.serveUiOn()) return;
    // sin raqueta tampoco hay habilidades; ni durante el DUELO RED (hasta que sale el globo)
    // (18-11-2026, usuario) ni ATURDIDO: los botones se apagan mientras dura el aturdimiento y vuelven al terminar
    // (25-11-2026, usuario) en los puntos guiados (globo, cortita, remate...) tampoco: se ven en gris
    // (26-11-2026, usuario) nivel 5, P3: el ESPECIAL se enciende recién al terminar el reloj
    // (paso 5) el bloqueo de la guía (puntos guiados, niveles 4-7 y 9) en this.tut.abilityLock(), en el mismo lugar (al final)
    // (27-11-2026) nivel 6: P2 solo la ULTI tras el reloj; P3 nada · nivel 7: solo el DEFENSIVO de su pausa · (02-12-2026) nivel 9, P1: todo bloqueado
    const lock = this.serveLock || !!this.player.racket || !!this.duel || this.player.stun > 0 || this.tut.abilityLock();
    // (26-11-2026, usuario) nivel 4, P1: el ESPECIAL se ve ENCENDIDO al pedirlo (aunque sea el resto del saque); DEFENSIVO apagado en los 3 guiados
    // (paso 6, B6) niveles 4, 5, 6 y 9: el botón que pide la guía se ve ENCENDIDO aunque otro bloqueo lo apague (this.tut.powerButtonForced())
    const want = (btn: AbilityButton, key: UnlockKey, extraLock = false, force = false) => {
      const on = force || (!lock && !extraLock && this.unlocked(key));
      if (btn.enabled !== on) btn.setEnabled(on);
    };
    want(this.dashBtn, 'defensive', this.liveLock.dash || this.tut.defensiveButtonLocked()); // (26-11-2026, usuario) nivel 5 guiado: DEFENSIVO apagado (ESPECIAL y SMASH)
    // en modo ULTI el botón del ESPECIAL usa el desbloqueo de la ULTI; y (21-11-2026, usuario) sin ULTI contra ULTI: si el rival lanzó la suya
    // primero, la tuya queda apagada hasta que el que recibe su golpe recupere la raqueta
    want(this.smashBtn, this.smashBtn.inferno ? 'ulti' : 'special', this.liveLock.spec || (this.smashBtn.inferno && this.ultiBlocked('player')) || this.tut.specialButtonLocked(), this.tut.powerButtonForced());
  }

  unlocked(key: UnlockKey) {
    // (24-11-2026, usuario) partido en red antes del nivel 20 = con AMIGOS (el JUGAR del tutorial es contra el bot): todas las habilidades
    if (this.net && !isDevMode() && getPlayer().level < MAX_LEVEL) return true;
    // (26-11-2026, usuario) CARGANDO GOLPE en el partido desde el nivel 4 (se enseña en su partido guiado); los 3 puntos guiados lo
    // controlan aparte (g4ChargeOk). El DROP SHOT 0 (carga + joystick abajo) recién desde el nivel 5 (chargeDropOk)
    if (key === 'charge' && getPlayer().level >= CHARGE_PLAY_LEVEL && !this.tut.chargeLessonNow()) return true;
    return isUnlocked(key, getPlayer().level);
  }

  /** (26-11-2026, usuario) DROP SHOT 0 del jugador (carga + abajo): en el tutorial se enseña en el nivel 5 */
  private chargeDropOk() {
    return !this.tutorial || getPlayer().level >= CHARGE_PLAY_LEVEL + 1;
  }
  private botAbilityUnlocked(key: 'defensive' | 'special' | 'ulti') {
    if (isDevMode() || this.net) return true;
    if (this.guide && key !== 'defensive') return false;
    return this.unlocked(key);
  }

  // ---------------------------------------------------------------- tiro cargado
  private canCharge() {
    if (this.player.vanished || this.player.racket || this.remateFall) return false;
    if (this.phase === 'rally') return true;
    // mientras saca el rival también se puede preparar el resto
    return (this.phase === 'serve' || this.phase === 'toss') && this.server === 'bot';
  }

  /** 1er toque: empieza a cargar (quieto). 2º toque: cancela y vuelve a moverse. */
  private toggleCharge(eventMs?: number) {
    if (this.tut.tapBlocked()) return; // (paso 5) niveles 8 y 9: el toque no hace nada
    // DUELO EN LA RED: durante el cara a cara el toque es el del duelo; en el resto del duelo no se hace nada
    if (this.duel) {
      if (!this.paused) this.duelTap();
      return;
    }
    // (paso 5) niveles 4, 6 y 7 y puntos guiados: this.tut.chargeBlocked() (abajo). (27-11-2026, usuario) nivel 7: cargar solo en la pausa de
    // la ESTIRADA // nivel 6, P2 y P3: sin CARGAR golpe (solo el botón de la ULTI; el toque del SMASH sí pasa). (B2) el del nivel 5 también va ahí
    // (25-11-2026, usuario) nivel 2, P3 GLOBO: mientras se explica o se espera el joystick, los toques no hacen nada
    if (this.tut.chargeBlocked()) return; // (y nivel 3: CORTITA y REMATE)
    // REMATE en curso: el toque es el golpe
    if (this.remateCine && !this.paused && this.tut.remateClockRunning()) return; // (26-11-2026) nivel 5: primero el reloj
    if (this.remateCine && !this.paused) {
      this.remateHit();
      return;
    }
    if (this.paused || this.cineLock) return;
    // DASH sprint en curso: no se carga (frenaría en seco), pero el gesto cuenta para Perfect Timing
    if (this.dashRun) {
      if (this.phase === 'rally') this.timing.registerTap(this.tapClock(eventMs));
      return;
    }
    if (this.charging) {
      this.stopCharge();
      this.timing.clear(); // cancelar la carga no cuenta como golpe
      return;
    }
    if (!this.canCharge()) return;
    // Perfect Timing: el toque que empieza la carga es el "swing" del jugador
    if (this.phase === 'rally') this.timing.registerTap(this.tapClock(eventMs));
    // CARGANDO GOLPE bloqueado por nivel (domain/unlocks.ts): el toque cuenta para el timing, pero no carga
    if (!this.unlocked('charge') && !this.tut.chargeAllowed()) return;
    this.chargeFullAt = null;
    this.charging = true;
    this.charge = 0;
    this.chargeSnd?.destroy();
    this.chargeSnd = null;
    if (this.cache.audio.exists('cargando')) {
      this.chargeSnd = this.sound.add('cargando', { volume: 0.7 });
      this.chargeSnd.play();
    }
    this.chargeFull = false;
    this.ringGold = false;
    this.player.ch.setCharging(true);
    // primero la carga CLÁSICA (aro + brillo); la elegida entra a ~1 s (renderCharge)
    this.chargeSpriteOn = false;
    this.chargeRing.setVisible(true);
    this.chargeSprite.setCharge(0);
    this.chargeMeter.begin();
  }

  /**
   * Instante de un toque en el reloj de simulación. Los eventos llegan entre fotogramas: se suma el
   * tiempo real transcurrido desde el último update (con el mismo tope que el dt de la física).
   * Usa el timeStamp del evento si es fiable (mismo origen que performance.now()).
   */
  private tapClock(eventMs?: number) {
    const now = performance.now();
    const at = eventMs !== undefined && eventMs > 0 && Math.abs(now - eventMs) < 1000 ? eventMs : now;
    return this.simClock + clamp((at - this.simRealAt) / 1000, 0, 0.05);
  }

  /** ¿Inercia del jugador activa? (MOTION.enabled y sin 'dev.playerInertia' = '0') */
  private inertiaOn() {
    if (!MOTION.enabled) return false;
    try {
      return localStorage.getItem('dev.playerInertia') !== '0';
    } catch {
      return true;
    }
  }

  /** ¿Perfect Timing activo? (TIMING.enabled y sin 'dev.perfectTiming' = '0') */
  private timingOn() {
    if (!TIMING.enabled) return false;
    try {
      return localStorage.getItem('dev.perfectTiming') !== '0';
    } catch {
      return true;
    }
  }

  /**
   * ANILLO GUÍA del Perfect Timing: con la pelota viniendo hacia ti y sin haber tocado aún, predice cuándo entrará en
   * tu alcance (quieto donde estás) y cierra un aro sobre la pelota que encaja en el instante ideal del toque
   * (contacto − TIMING.idealLeadMs). Al tocar (empezar a cargar) desaparece.
   */
  private updateTimingRing() {
    const pl = this.player;
    const b = this.ball;
    const show =
      getSettings().timingGuide &&
      this.phase === 'rally' &&
      !this.serving &&
      !this.charging &&
      !this.cineLock &&
      !b.power &&
      this.lastHitter !== 'player' &&
      b.s.vx < 0 &&
      !pl.vanished &&
      pl.stun <= 0 &&
      b.sprite.visible &&
      this.timingOn();
    if (!show) return this.timingRing.hide();
    // contacto previsto (mismo recorrido que la física; el jugador quieto donde está)
    const s = { ...b.s };
    let bounces = this.bounces;
    const dt = 1 / 120;
    const lead = TIMING.idealLeadMs / 1000;
    let contactT = -1;
    if (this.inReach(pl, s)) contactT = 0;
    else
      for (let t = dt; t <= TIMING.ring.showS + lead + 0.05; t += dt) {
        const ev = stepBall(s, dt);
        if (ev === 'net' || (ev === 'bounce' && ++bounces >= 2)) break;
        if (this.inReach(pl, s)) {
          contactT = t;
          break;
        }
      }
    const left = contactT - lead;
    if (contactT < 0 || left > TIMING.ring.showS || left < -0.15) return this.timingRing.hide();
    const p = project(b.s.x, b.s.y, b.s.z);
    this.timingRing.show(b.sprite.x, b.sprite.y, p.s, left);
  }

  /** Sonido del tornado de la ULTI HURACÁN (tornado-1): arranca con el tornado y se corta en el golpe final o al cerrar la cinemática. */
  private tornadoSnd: Phaser.Sound.BaseSound | null = null;
  tornadoSndStart() {
    this.tornadoSndStop(false);
    if (!this.cache.audio.exists('tornado-1')) return;
    this.tornadoSnd = this.sound.add('tornado-1', { volume: 0.8 });
    this.tornadoSnd.play();
  }
  private tornadoSndStop(fade: boolean) {
    const s = this.tornadoSnd;
    this.tornadoSnd = null;
    if (!s) return;
    // el cierre de 120 ms va en tiempo real (la cinemática pausa los tweens de la escena)
    if (fade) {
      const t0 = performance.now();
      const step = () => {
        const k = (performance.now() - t0) / 120;
        if (k >= 1 || !this.sys.isActive()) {
          s.stop();
          s.destroy();
          return;
        }
        (s as Phaser.Sound.WebAudioSound).volume = 0.8 * (1 - k);
        setTimeout(step, 16);
      };
      step();
    } else {
      s.stop();
      s.destroy();
    }
  }

  /** Baja el volumen en 120 ms y para el sonido (sin corte seco). */
  private fadeOutSnd(snd: Phaser.Sound.BaseSound | null) {
    if (!snd) return;
    this.tweens.add({ targets: snd, volume: 0, duration: 120, onComplete: () => { snd.stop(); snd.destroy(); } });
  }

  /** Termina la carga: oculta el indicador (con desvanecido suave) y apaga el brillo del personaje. */
  stopCharge(soft = true) {
    if (!this.charging) return;
    this.charging = false;
    this.charge = 0;
    this.chargeFull = false;
    this.fadeOutSnd(this.chargeSnd);
    this.chargeSnd = null;
    this.player.ch.setCharging(false);
    this.chargeRing.setVisible(false);
    this.chargeSprite.setCharge(null); // se disipa con sus últimos frames
    this.chargeMeter.end(soft);
    this.chargeAura.hide();
    this.chargeSparks.hide();
  }


  private updateCharge(dt: number) {
    if (!this.charging) return;
    const prev = this.charge;
    this.charge = Math.min(this.tut.chargeCap() || 1, this.charge + dt / 1.1);
    this.chargeFull = this.charge >= 1;
    // instante exacto (reloj de simulación) en que el medidor llega al 100 %: para la CARGA PERFECTA
    if (prev < 1 && this.chargeFull) this.chargeFullAt = this.simClock + (1 - prev) * 1.1;
    if (prev < 1 && this.chargeFull) this.chargeFullBurst();
    this.chargeAt = this.simClock + dt; // instante al que corresponde `charge`
  }

  /** (09-12-2026, usuario) VOLCÁN / GALAXIA (legendarios): al llenar la carga tiembla la pantalla y sale una onda de su color desde los pies */
  private chargeFullBurst() {
    const col = this.chargeSpriteOn ? CHARGE_FULL_BURST[this.chargeKind] : undefined;
    if (col === undefined) return;
    this.cameras.main.shake(this.chargeKind === 'volcan' ? 320 : 240, this.chargeKind === 'volcan' ? 0.007 : 0.005);
    const p = project(this.player.x, this.player.y);
    const w = 150 * p.s * VIEW.CHAR_K;
    for (const [d, a] of [[0, 0.9], [110, 0.6]] as const) {
      const e = this.add.ellipse(p.sx, p.sy, w, w * 0.32).setStrokeStyle(6, col, a).setFillStyle(col, 0.12).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.sy - 0.5 + (this.player.depthBoost ?? 0)).setScale(0.8);
      this.tweens.add({ targets: e, scale: 2.6, alpha: 0, delay: d, duration: 480, ease: 'Cubic.easeOut', onComplete: () => e.destroy() });
    }
  }

  /** Instante de llenado del medidor: el real si ya se llenó, o el previsto si le falta poco. */
  private chargeFillTime(): number {
    return this.chargeFullAt ?? this.chargeAt + (1 - this.charge) * 1.1;
  }


  private renderCharge() {
    const dt = this.game.loop.delta / 1000;
    const p = project(this.player.x, this.player.y);
    // ~1 s cargando con la CLÁSICA (la de todos) y luego la ELEGIDA (si tiene una con sprites): se apaga la clásica
    if (this.charging && !this.chargeSpriteOn && isSpriteCharge(this.chargeKind) && this.charge >= 0.9) {
      this.chargeSpriteOn = true;
      this.chargeRing.setVisible(false);
      this.chargeAura.hide();
      this.chargeSparks.hide();
    }
    const sprite = isSpriteCharge(this.chargeKind) && this.chargeSpriteOn;
    // (26-11-2026, usuario) con el oscurecido del tutorial, la carga (aro / sprites y medidor) también se ve, como tu personaje
    const boost = this.player.depthBoost ?? 0;
    this.chargeMeter.setDepth(boost ? 6080 : 4400);
    // efecto con sprites: también se dibuja al soltar (se disipa con sus últimos frames)
    if (sprite) {
      if (this.charging) this.chargeSprite.setCharge(this.charge);
      this.chargeSprite.render(dt, p.sx, p.sy, p.s, p.sy + boost, this.charging ? (this.player.ch.chargingForehand() ? CHARGE_FOREHAND_DX : 0) : undefined);
    }
    if (!this.charging) return;
    const k = p.s * VIEW.CHAR_K;
    const pulse = 0.5 + 0.5 * Math.sin(this.time.now / (this.chargeFull ? 70 : 140));
    // aro en el suelo (clásico): azul y, al máximo, dorado
    if (!sprite) {
      if (this.chargeFull !== this.ringGold) {
        this.ringGold = this.chargeFull;
        this.chargeRing.setFillStyle(this.ringGold ? 0xffc72e : 0x6ec1ff, 0.25).setStrokeStyle(5, this.ringGold ? 0xfff2a8 : 0xd6f0ff, 0.9);
      }
      this.chargeRing
        .setPosition(p.sx, p.sy)
        .setScale(p.s * (0.55 + 0.55 * this.charge + pulse * 0.06))
        .setAlpha(0.45 + pulse * 0.4)
        .setDepth(p.sy - 0.8 + boost);
    }
    // indicador único sobre la cabeza: potencia + dirección real
    const h = this.headPos(this.player);
    this.chargeMeter.setValue(this.charge);
    // flecha del golpe; cortita / globo en diagonal = flecha inclinada hacia ese lado
    this.chargeMeter.setShot(this.shotFromJoystick(), this.shotSide());
    // (20-11-2026, usuario) más arriba: chocaba con el sprite (la raqueta levantada de la carga); centrado en el personaje
    const mk = Phaser.Math.Clamp(p.s / 1.45, 0.8, 1);
    this.chargeMeter.place(p.sx, h.y - 10 - 38 * mk, mk);
    this.chargeMeter.tick(dt);
    // brillo alrededor del personaje y su raqueta (clásico)
    if (sprite) return;
    this.chargeAura.update(dt, p.sx, p.sy, k, this.player.ch.facing, this.charge, p.sy);
    if (this.chargeFull) this.chargeSparks.update(dt, p.sx, p.sy, k);
    else this.chargeSparks.hide();
  }
  // ---------------------------------------------------------------- golpes
  private handleBounce() {
    const s = this.ball.s;
    // DROP SHOT 0: este bote es el que la devuelve (Ball.stepBall)
    const dropZero = !!s.backBounced;
    s.backBounced = undefined;
    this.bounceFx(s.x, s.y);
    if (dropZero) {
      const g = project(s.x, s.y, 0);
      dropZeroBounceFx(this, g.sx, g.sy, g.s);
    }
    // (26-11-2026, usuario) DROP SHOT 0 que volvió y bota en el campo de quien lo tiró (punto terminado): sin el brillo blanco del máximo
    // (02-12-2026, usuario) y sin NINGÚN efecto: estela, giro, brillo; la pelota queda "sin energía" (antes solo si era el cargado al máximo)
    const backHome = (this.lastHitter === 'player' && s.x < NET_X) || (this.lastHitter === 'bot' && s.x > NET_X);
    if (!dropZero && backHome && (this.ball.isMax || this.dropZeroCameBack)) {
      this.ball.setMaxCharge(false);
      this.returnShove = null;
      this.ball.clearTrail();
      this.ball.setKind('normal');
    }
    if (!dropZero) this.dropZeroCameBack = false;
    else this.dropZeroCameBack = true;
    // INFERNO DRIVE: explosión de fuego en el punto exacto de su PRIMER bote (una sola vez; solo visual)
    if (this.infernoFlight && !this.infernoBounced) {
      this.infernoBounced = true;
      const g = project(s.x, s.y, 0);
      infernoGroundFx(this, g.sx, g.sy, g.s, this.infernoEl);
      // en tu lado de la cancha: el golpe de la ULTI se siente también en el teléfono
      if (s.x < NET_X) navigator.vibrate?.([50, 30, 90]);
    }
    if (!this.lastHitter) return;
    if (this.serving) {
      if (this.inServiceBox(s.x, s.y)) {
        if (this.lastHitter === 'player' && this.evServeKind) this.ev?.mark(this.evServeKind === 'spin' ? 'serveSpin' : 'serveNormal');
        this.serving = false;
        this.bounces = 1;
        this.serveCtl.startRally();
        if (this.tut.onServeBounce()) { /* (paso 5) la guía se ocupó del bote del saque (guideServeBounce) */ }
        else if (this.lessonPractice()) this.feedLessonBall();
        else if (this.serveLet) this.serveLetCall();
      } else {
        this.outMark(s.x, s.y);
        this.serviceFault();
      }
      return;
    }
    if (this.tut.onBounce() === 'handled') return; // (paso 5) niveles 1 y 2: el bote lo lleva la guía (guideBounce)
    const hitter = this.lastHitter;
    const receiver: Who = hitter === 'player' ? 'bot' : 'player';
    if (this.bounces === 0) {
      const onReceiverSide = hitter === 'player' ? s.x > NET_X : s.x < NET_X;
      if (!isInCourt(s.x, s.y, this.doubles) || !onReceiverSide) {
        this.outMark(s.x, s.y);
        this.pointTo(receiver, '¡FUERA!' /* (02-12-2026, usuario) sin 'TIEMPO ·' */, '#ff7a85');
      } else if (dropZero) {
        // El primer bote del DROP SHOT 0 ya decide el punto. La pelota conserva su vuelta visual hacia quien lo lanzó,
        // pero el rival no puede interrumpirla con un golpe ni con otra animación.
        this.ball.setMaxCharge(false);
        this.pointTo(hitter, '¡DROP SHOT 0!', hitter === 'player' ? '#bfffe0' : '#ff9aa3');
      } else {
        this.bounces = 1;
      }
    } else {
      const poweredShot = this.ball.power || this.infernoFlight;
      this.pointTo(hitter, hitter === 'player' ? '¡PUNTO!' : 'Punto rival', hitter === 'player' ? '#8fd0ff' : '#ff9aa3');
      // Los tiros de poder solo pueden completar un bote en la cancha rival; al
      // siguiente contacto se decide el punto y la pelota deja de acumular botes visibles.
      if (poweredShot) {
        s.vx = 0;
        s.vy = 0;
        s.vz = 0;
      }
    }
  }

  /**
   * (25-11-2026, usuario) PRECISIÓN del golpe: dentro del alcance, el golpe no sale apenas la pelota entra al radio (se veía pegarle a la
   * pelota lejos de su sprite) sino cuando ya está muy cerca de la raqueta o en su punto MÁS CERCANO (el siguiente paso se alejaría).
   */
  /**
   * (03-12-2026, auditoría de golpes) Tu golpe normal salía con la pelota muy ALTA (z 80-120, sobre la cabeza del dibujo; la raqueta queda a
   * ~z 35). Si viene BAJANDO y, sin moverte, seguirá a tu alcance cuando llegue a la altura de la raqueta, espera (true). Si no, golpea ya.
   */
  private waitBallDrop(s: BallState, reach: number) {
    if (!(s.z > PLAYER_CONTACT_Z + 20) || !(s.vz < 0) || this.smashArmed || this.inferno.armed) return false;
    const c = { ...s };
    for (let i = 0; i < 24; i++) {
      stepBall(c, 1 / 60);
      if (!this.inReach(this.player, c, reach)) return false;
      if (c.z <= PLAYER_CONTACT_Z + 8) return true;
      if (c.vz > 0) return false; // botó antes: mejor ahora
    }
    return false;
  }
  atContact(a: Actor, s: BallState, near = 0.45) {
    // (03-12-2026, auditoría) TÚ (de espaldas, cerca de la cámara): el contacto se mide a la altura de tus pies (la raqueta 15 por delante,
    // como reachDist, dejaba la pelota ~100 px de pantalla por delante del dibujo al golpear)
    const dist = (b: { x: number; y: number }) => (a === this.player ? Math.hypot(b.x - (a.x + a.dir * 2), (b.y - a.y) * 1.25) : this.reachDist(a, b as BallState));
    const d0 = dist(s);
    if (d0 <= HIT_RANGE * near) return true;
    const dt = 1 / 60;
    const d1 = dist({ x: s.x + s.vx * dt, y: s.y + s.vy * dt });
    return d1 >= d0 - 0.01;
  }

  /** Solo permite el paso de ajuste si la pelota real ya está junto a la raqueta y a su altura. */
  defensiveContact(a: Actor, s: BallState, backhand = false, approaching = false) {
    const maxZ = a === this.player ? this.defensiveMaxZ() : DEFENSIVE_CONTACT_Z;
    // (10-12-2026, usuario: "al llegar no golpeó, se quedó parado un segundo y quedó aturdido") con la pelota RETENIDA por tu DEFENSIVO no avanza:
    // nunca llegaba a su punto más cercano (atContact) y el golpe esperaba a que se soltara (hasta ~0,9 s después). Quieta, basta con estar a su alcance
    const held = a === this.player && this.defBallHold && performance.now() < this.defHoldUntil;
    if ((a.vanished && !approaching) || a.racket || a.stun > 0 || s.z > maxZ || this.reachDist(a, s) > HIT_RANGE * 0.8 || (!held && !this.atContact(a, s))) return null;
    const facing = backhand ? -1 : s.y >= a.y ? 1 : -1;
    const yMargin = a === this.player ? 0 : BOT_WIDE_RUN;
    const x = clamp(s.x - a.dir * 12, a.dir > 0 ? P_X[0] : B_X[0], a.dir > 0 ? P_X[1] : this.rivalWallLimit());
    const y = clamp(s.y - facing * (this.ball.power ? 8 : 14), Y_MIN - yMargin, Y_MAX + yMargin);
    if (Math.hypot(s.x - (x + a.dir * 15), (s.y - y) * 1.25) > HIT_RANGE * 0.4) return null;
    return { x, y, facing };
  }

  private rivalChasesOutside(s: BallState) {
    return s.x > NET_X && s.vx > 0 && this.bot.x <= 2 * NET_X - NET_ZONE_X &&
      !isInCourt(s.x, s.y, this.doubles) && (!this.backWall || s.x < this.backWall.x || !this.backWallOn());
  }

  private rivalContact(s: BallState, outside: boolean) {
    const a = this.bot;
    const range = HIT_RANGE * (this.brain.dashBall ? BOT_DASH_REACH : 1);
    if (!this.inReach(a, s, range)) return null;
    if (this.backWall && s.x >= this.backWall.x && s.z < this.backWall.fenceZ && this.backWallOn()) return null;
    const facing = s.y >= a.y ? 1 : -1;
    const x = clamp(s.x - a.dir * 12, B_X[0], this.rivalWallLimit());
    const yMargin = BOT_WIDE_RUN + (outside ? HIT_RANGE : 0);
    const y = clamp(s.y - facing * (this.ball.power ? 8 : 14), Y_MIN - yMargin, Y_MAX + yMargin);
    // La escala de profundidad y la lateral corresponden a los 23,77 × 8,23 m de individuales.
    const meters = Math.hypot((s.x - x) * 23.77 / (COURT.right - COURT.left), (s.y - y) * 8.23 / (COURT.bottom - COURT.top));
    return meters < BOT_OUTSIDE_CONTACT_METERS ? { x, y, facing } : null;
  }

  // ---------------------------------------------------------------- (09-12-2026, usuario) LOG del DEFENSIVO del bot (solo localhost)
  /** pelota en la que el bot usó (o quiso usar y no llegaba) su DEFENSIVO: lo más cerca que estuvo y por qué no hubo contacto */
  private botDefTrace: { t0: number; minD: number; minAt: string; noContact: string; frames: number } | null = null;
  private botDefLogHead = false;

  /** escribe una línea en _temp/logs/bot-defensivo.txt (vite dev en localhost; nada en el build). `end` = cierra la pelota */
  private botDefLog(line: string, end = false) {
    if (!devLogOn() || this.net || this.doubles) return;
    if (!this.botDefLogHead) {
      this.botDefLogHead = true;
      devLog('bot-defensivo', `\n===== ${new Date().toLocaleString('es-CL')} · partido vs bot · DEFENSIVO del bot: ${this.botKit.defensive} · HIT_RANGE ${HIT_RANGE} · alcance tras DEFENSIVO ${(HIT_RANGE * BOT_DASH_REACH).toFixed(0)} · contacto z <= ${DEFENSIVE_CONTACT_Z} =====`);
    }
    const sc = `${this.score.points[0]}-${this.score.points[1]}`;
    const t = this.botDefTrace ? ` +${((this.time.now - this.botDefTrace.t0) / 1000).toFixed(2)}s` : '';
    devLog('bot-defensivo', `[${new Date().toLocaleTimeString('es-CL')}] punto ${sc}${t} · ${line}`);
    if (end) this.botDefTrace = null;
  }

  private botDefPos(s: BallState) {
    const b = this.bot;
    return `bot (${b.x.toFixed(0)}, ${b.y.toFixed(0)}) · pelota (${s.x.toFixed(0)}, ${s.y.toFixed(0)}, z ${s.z.toFixed(0)}) v (${s.vx.toFixed(0)}, ${s.vy.toFixed(0)}, ${s.vz.toFixed(0)}) · dist ${this.reachDist(b, s).toFixed(0)} · botes ${this.bounces}`;
  }

  /** la decisión que tomó BotBrain para esta pelota (usa / no llega / recarga / sorteo…) */
  private botDefLogDecision() {
    const d = this.brain.lastDash!;
    this.brain.lastDash = null;
    if (!devLogOn() || this.net || this.doubles) return;
    const p = d.plan ? `corte (${d.plan.x.toFixed(0)}, ${d.plan.y.toFixed(0)}) en ${d.plan.t.toFixed(2)}s` : 'sin corte (la pelota no baja a z<=68 en su profundidad)';
    const eta = d.eta !== null ? ` · su DEFENSIVO tarda ${d.eta.toFixed(2)}s (+0,08 margen)` : '';
    this.botDefTrace = null;
    this.botDefLog(`DECIDE ${d.why}${d.forced ? ' (forzado)' : ''} · a su velocidad le faltan ${d.need.toFixed(2)}s (umbral 0,62) · velocidad ${d.speed.toFixed(0)} · objetivo (${d.target.x.toFixed(0)}, ${d.target.y.toFixed(0)}) · ${p}${eta} · ${this.botDefPos(this.ball.s)}`);
    if (d.why === 'USA' || d.why === 'NO-LLEGA') this.botDefTrace = { t0: this.time.now, minD: Infinity, minAt: '', noContact: '', frames: 0 };
  }

  /** cada cuadro mientras su pelota está en juego: guarda lo más cerca que estuvo */
  private botDefTraceTick() {
    const tr = this.botDefTrace;
    if (!tr) return;
    if (this.phase !== 'rally' || this.lastHitter !== 'player') return;
    const s = this.ball.s;
    const d = this.reachDist(this.bot, s);
    tr.frames++;
    if (d < tr.minD) {
      tr.minD = d;
      tr.minAt = this.botDefPos(s) + (this.bot.vanished ? ' · DESAPARECIDO' : '') + (this.bot.stun > 0 ? ' · ATURDIDO' : '') + (this.bot.racket ? ' · SIN RAQUETA' : '');
    }
  }

  /** por qué rivalContact no dio contacto (misma lógica que rivalContact) */
  private rivalContactWhy(s: BallState, outside: boolean) {
    const a = this.bot;
    const range = HIT_RANGE * (this.brain.dashBall ? BOT_DASH_REACH : 1);
    const d = this.reachDist(a, s);
    if (!this.inReach(a, s, range)) return `fuera de alcance (dist ${d.toFixed(0)} > ${range.toFixed(0)} o z ${s.z.toFixed(0)} > ${HIT_MAX_Z})`;
    if (this.backWall && s.x >= this.backWall.x && s.z < this.backWall.fenceZ && this.backWallOn()) return 'tras la pared del fondo';
    const facing = s.y >= a.y ? 1 : -1;
    const x = clamp(s.x - a.dir * 12, B_X[0], this.rivalWallLimit());
    const yMargin = BOT_WIDE_RUN + (outside ? HIT_RANGE : 0);
    const y = clamp(s.y - facing * (this.ball.power ? 8 : 14), Y_MIN - yMargin, Y_MAX + yMargin);
    const meters = Math.hypot((s.x - x) * 23.77 / (COURT.right - COURT.left), (s.y - y) * 8.23 / (COURT.bottom - COURT.top));
    return `contacto a ${meters.toFixed(2)} m (máx ${BOT_OUTSIDE_CONTACT_METERS}) · x de contacto limitada a [${B_X[0]}, ${this.rivalWallLimit().toFixed(0)}]`;
  }

  /** fin del punto con su DEFENSIVO en juego */
  private botDefLogPoint(w: Who, reason: string) {
    const tr = this.botDefTrace!;
    const min = tr.minD === Infinity ? 'sin datos' : `lo más cerca: dist ${tr.minD.toFixed(0)} (alcance ${HIT_RANGE}, tras DEFENSIVO ${(HIT_RANGE * BOT_DASH_REACH).toFixed(0)}) cuando ${tr.minAt}`;
    this.botDefLog(`PUNTO para ${w === 'bot' ? 'el BOT' : 'TI'} (${reason}) · ${min}${tr.noContact ? ` · último motivo sin contacto: ${tr.noContact}` : ''} · ${tr.frames} cuadros`, true);
  }

  /** (defensivo-impact) hasta cuándo el próximo golpe de raqueta (hitFx) lleva el impacto del DEFENSIVO; lo arma el contacto defensivo */
  private defensiveFxUntil = 0;

  /** defensive = el golpe es de verdad un DEFENSIVO (el bot que persigue una pelota fuera de la cancha también alinea el contacto, pero no usa el DEFENSIVO: sin escudo) */
  private alignDefensiveContact(a: Actor, contact: { x: number; y: number; facing: number }, defensive = true) {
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
  private botSuperSmashAt = -Infinity;
  private showBotSuperSmash() {
    if (this.time.now - this.botSuperSmashAt < 1100) return;
    this.botSuperSmashAt = this.time.now;
    const h = this.aboveHeadPos(this.bot);
    this.popText(h.x, h.y, 'SUPER SMASH!', '#ff3b4a', 44);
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
  private precisionCut() {
    const zonePart = this.zone.active('player') ? zoneStatPercent(this.zoneLevels.player.precision) : 0;
    return 1 - (1 - zonePart) * (1 - this.passivePrecision);
  }

  private comboAgilityReach() {
    return 1 + 0.75 * comboMasteryMultiplier(masteryLevel(getProfile().masteryPoints));
  }
  private zoneStatMultiplier(side: ZoneSide, stat: keyof ZoneStatLevels) {
    return this.zoneCtl.zoneStatMultiplier(side, stat);
  }

  /** Estirada en curso: momento (time.now, ms) del contacto; 0 = ninguna. Hasta entonces la pelota sigue su vuelo. */
  lungeAt = 0;

  /**
   * Estirada: solo si está cargando y la pelota pasa por el alcance ampliado pero NO va a entrar en el alcance
   * normal (el jugador está quieto, así que se puede predecir). Busca el punto más cercano de la trayectoria y
   * arranca la estirada LUNGE_CONTACT_S antes, para que el frame de contacto del clip coincida con la pelota.
   * Devuelve ese contacto (tiempo y posición) o null.
   */
  lungeContact(reachMult = 1): { t: number; x: number; y: number; z: number } | null {
    const pl = this.player;
    const s0 = this.ball.s;
    if ((!this.charging && !this.comboAgilityDive) || pl.vanished || pl.stun > 0) return null;
    const s = { ...s0 };
    let bounces = this.bounces;
    const dt = 1 / 120;
    let best: { t: number; x: number; y: number; z: number; d: number } | null = null;
    if (this.inReach(pl, s0, LUNGE_RANGE * reachMult, LUNGE_MAX_Z, true)) best = { t: 0, x: s0.x, y: s0.y, z: s0.z, d: this.reachDist(pl, s0) };
    // (09-12-2026, usuario) COMBO de AGILIDAD: en cuanto la pelota entra en su alcance, la pausa (pelota quieta y pantalla oscurecida) empieza YA y el
    // personaje se estira hasta ella desde ahí; antes esperaba a su punto más cercano y, con la pelota rápida, no llegaba
    if (this.comboAgilityDive && best) return best;
    for (let t = dt; t < 1.2; t += dt) {
      const ev = stepBall(s, dt);
      if (ev === 'net' || s.x >= NET_X) break;
      if (ev === 'bounce' && ++bounces >= 2) break;
      // La estirada normal solo sirve para pelotas lejanas. El combo elegido también devuelve pelotas cercanas.
      if (!this.comboAgilityDive && this.inReach(pl, s, HIT_RANGE, HIT_MAX_Z, true)) return null;
      if (this.inReach(pl, s, LUNGE_RANGE * reachMult, LUNGE_MAX_Z, true)) {
        const d = this.reachDist(pl, s);
        if (!best || d < best.d - 0.5) best = { t, x: s.x, y: s.y, z: s.z, d };
      }
    }
    // el punto más cercano aún está lejos en el tiempo: esperar
    if (!best || best.t > LUNGE_CONTACT_S + 1e-6) return null;
    return best;
  }

  /**
   * El jugador se lanza a por la pelota y devuelve SIEMPRE un globo, casi cayéndose. Se desplaza para que la
   * raqueta tendida llegue al punto de contacto justo en el frame del contacto; el golpe sale en ese momento
   * (lungeShot), no al empezar a tirarse.
   */
  playerLunge(c: { t: number; x: number; y: number; z: number }) {
    const pl = this.player;
    this.comboAgilityDive = false;
    this.stopCharge();
    this.timing.clear(); // la estirada no se evalúa con Perfect Timing
    const side = c.y > pl.y ? 1 : -1; // lado de la pantalla hacia el que se tira
    pl.ch.facing = side;
    // hojas nuevas de NXO: estirada + recuperación dibujadas; si no, golpe y cuerpo inclinado de siempre
    const dived = pl.ch.lunge(side);
    if (!dived) pl.ch.swing();
    if (this.net) this.netHit = { charged: false, overhead: false, volley: false, lunge: side }; // el rival repite la estirada

    // el cuerpo va a por la pelota en profundidad; de lado solo lo que no cubre el brazo tendido del clip
    const arm = dived ? LUNGE_ARM : HIT_RANGE / 1.25 * 0.6;
    const gapY = Math.abs(c.y - pl.y);
    // (27-11-2026, usuario) el cuerpo se desplaza de LADO hacia la pelota (en profundidad casi nada): el brazo tendido cubre como mucho el
    // 30 %; el resto lo recorre el cuerpo. El desplazamiento termina justo con el CONTACTO del sprite de la estirada (lungeSync)
    const tx = clamp(pl.x + clamp(c.x - pl.dir * 15 - pl.x, -25, 25), P_X[0], P_X[1]);
    const ty = clamp(c.y - side * Math.min(arm * 0.3, gapY), Y_MIN, Y_MAX);
    const ms = Math.max(60, c.t * 1000);
    if (dived) pl.ch.lungeSync(ms / 1000);
    this.tweens.add({ targets: pl, x: tx, y: ty, duration: ms, ease: 'Quad.easeOut' });
    // en red el rival ve la estirada AL EMPEZAR (no 0,2 s tarde con el golpe): lado y punto de llegada
    this.net?.sendAction('lunge', { side, x: pl.x, y: pl.y, tx, ty, ms });
    // inclinación de "casi me caigo" y recuperación tambaleante
    const rig = pl.ch.rig;
    this.tweens.killTweensOf(rig);
    if (!dived) this.tweens.chain({
      targets: rig,
      tweens: [
        { angle: 38 * side, duration: 120, ease: 'Quad.easeOut' },
        { angle: 38 * side, duration: 220 },
        { angle: 0, duration: 520, ease: 'Elastic.easeOut', easeParams: [1.2, 0.45] },
      ],
    });
    pl.stun = LUNGE_RECOVER + c.t; // tirado hasta el contacto y luego la recuperación de siempre
    this.dustFx(pl.x, pl.y);
    this.time.delayedCall(ms, () => this.dustFx(tx, ty)); // cae al suelo en el contacto
    this.lungeAt = this.time.now + c.t * 1000;
    if (c.t < 1 / 60) this.lungeShot(); // ya está en el punto más cercano: golpe en este frame
  }

  /**
   * Combo de AGILIDAD: congela el punto un segundo para que se vea la estirada completa hasta la pelota.
   * El personaje usa el mismo clip de estirada, con el alcance largo del defensivo/Combo, y al final sale
   * una devolución común (lungeShot limpia el poder visual de la pelota).
   */
  startComboAgilityCine(c: { t: number; x: number; y: number; z: number }) {
    const pl = this.player;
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

  /**
   * (usuario) pone la pelota (y el punto de contacto c) en el CENTRO del dibujo de a: la altura sale de la proyección y el lado, de cuánto se
   * mueve en pantalla un paso lateral. Para la estirada del COMBO de AGILIDAD, con el cuerpo ladeado
   */
  private ballToSpriteCenter(a: Actor, c: { x: number; y: number; z: number }) {
    const sp = spritesIn(a.ch).find((o) => o.visible);
    if (!sp) return;
    const b = sp.getBounds();
    const g0 = project(c.x, c.y, 0);
    const up = g0.sy - project(c.x, c.y, 1).sy;
    const side = project(c.x, c.y + 1, 0).sx - g0.sx;
    if (Math.abs(side) > 1e-3) c.y = clamp(c.y + (b.centerX - g0.sx) / side, Y_MIN - 40, Y_MAX + 40);
    const g1 = project(c.x, c.y, 0);
    if (up > 1e-3) c.z = clamp((g1.sy - b.centerY) / up, 12, HIT_MAX_Z * 1.6);
    Object.assign(this.ball.s, { x: c.x, y: c.y, z: c.z });
    this.ball.render(0);
  }
  /** Contacto de la estirada; la variante de Combo puede devolver una pelota normal. */
  lungeShot(normalReturn = false) {
    this.hitDbg?.why('lunge');
    this.lungeAt = 0;
    if (this.player.racket || this.player.ch.pickingUp) return;
    this.tutMission('tDive'); // (24-11-2026) misión del tutorial: estirada
    if (!normalReturn) this.ev?.mark('dive');
    const s = this.ball.s;
    // La estirada normal devuelve un globo; la del Combo de Agilidad devuelve un golpe común.
    // (02-12-2026, usuario) nivel 9, P1: la estirada del COMBO de AGILIDAD va a una esquina (lejos del rival)
    // (cambio 906) con la figura completada, a ESA figura (antes, en el tutorial, siempre a la esquina lejos del rival)
    const figAim = normalReturn ? this.comboGestureAim : null;
    if (normalReturn) this.comboGestureAim = null;
    // (usuario) de la figura, solo el lado (la profundidad, la de siempre); sin figura tocada, al medio
    const corner = figAim ? { x: NET_X + (COURT.right - NET_X) * rand(0.72, 0.85), y: clamp(figAim.y, COURT.top + 30, COURT.bottom - 30) }
      : normalReturn && this.comboNoFigure ? { x: NET_X + (COURT.right - NET_X) * rand(0.72, 0.85), y: LAT_C }
        : normalReturn ? this.tut.comboCornerSpot() : null;
    const tgx = corner?.x ?? NET_X + (COURT.right - NET_X) * rand(0.6, 0.85);
    const comboAgilityY = this.comboArmed === 'agility' && this.comboAgilitySide !== 0 ? LAT_C + this.comboAgilitySide * (HALF_W - 30) : undefined;
    const tgy = corner?.y ?? comboAgilityY ?? LAT_C + rand(-0.45, 0.45) * (HALF_W - 30);
    s.z = Math.max(s.z, 18);
    const guidedLob = this.tut.lungeLobSpot(); // (paso 6, B2) (cambio 896) nivel 9: círculo en la T del rival; nivel 7, P1: globo con círculo
    if (guidedLob) this.smashableLob(s, guidedLob.x, guidedLob.y); // (27-11-2026, usuario) nivel 7, P1: globo con círculo (su SMASH) // (02-12-2026, usuario) nivel 9, P1 con AGILIDAD: igual
    // (cambio 904, usuario) nivel 9, P1: figura bien completada = golpe DIRECTO y muy rápido, como un SUPER SMASH
    // (usuario) y en TODAS las partidas (antes solo en el tutorial): con la figura incompleta, el golpe normal (más lento)
    else if (normalReturn && this.comboGesturePerfect) {
      aimShot(s, tgx, tgy, SHOT_SPEED * SMASH_SPEED_MULT * AGILITY_COMBO_K, 6);
      this.flattenShot(s, tgx, tgy, SHOT_SPEED * SMASH_SPEED_MULT * AGILITY_COMBO_K, 6);
    } else aimShot(s, tgx, tgy, normalReturn ? SHOT_SPEED * AGILITY_COMBO_K * (1 + 0.4 * this.comboGestureScore) : SHOT_SPEED * 0.72, normalReturn ? 30 : 80);
    if (normalReturn) this.oneBounce(s, tgx); // (usuario) el golpe del COMBO bota UNA vez en la cancha rival
    this.ball.setPower(false);
    // ESPECIAL armado: la estirada NO lo gasta (se pagó su recarga al armarlo) y sigue armado para tu próximo golpe, pero
    // este globo no es un tiro de poder: se apaga el fuego de la pelota y vuelve a encenderse cuando el rival la devuelve
    // (botHit / netApplyHit). Antes la pelota seguía encendida como si fuera un SMASH.
    if (this.smashArmed) this.ball.setIgnited(false);
    if (!normalReturn) this.raiseLobForBot(s);
    this.ball.setKind(normalReturn ? 'normal' : 'lob');
    if (normalReturn) this.ball.setComboTrail(passiveOf(getPlayer().equipped.skin)?.color ?? 0xffffff, this.comboGesturePerfect); // (usuario) estrella al 100 %
    if (normalReturn && this.net) this.netHit = { combo: true, comboPush: this.comboPushMs() }; // (cambio 932) con su empuje
    this.lastHitter = 'player';
    if (normalReturn) this.comboNameText(this.player);
    if (normalReturn) this.armComboPush(); // (cambio 920) la estirada de AGILIDAD también empuja, como los demás COMBOS
    this.bounces = 0;
    this.ai.onPlayerHit(false);
    const comboSound = normalReturn && this.comboResponseSoundPending ? 'disparo' : undefined; // (cambio 928, usuario) golpe del COMBO: disparo
    this.comboResponseSoundPending = false;
    this.hitFx(s.x, s.y, s.z, false, 0.15, false, undefined, comboSound);
  }

  /** Polvo en los pies (estirada). */
  dustFx(x: number, y: number) {
    defFx.dust(this, x, y);
  }

  private checkHits() {
    if (this.rallyForcedShot || this.tut.ballHeld()) return; // (02-12-2026) nivel 9, P1: pelota parada en las pausas del COMBO (y el guion de AGILIDAD)
    const s = this.ball.s;
    // el SAQUE no se golpea hasta que bota; si antes toca a alguien del equipo que recibe, el punto es del que saca
    if (this.serving) {
      if (!this.tut.serveRestGuided()) this.checkServeBodyTouch();
      return;
    }
    if (this.tut.blockHits(s)) return; // (paso 5) los golpes de la guía (guideCheckHits)
    if (performance.now() < this.duelLobUntil) return; // globo del duelo recién salido: aún sobre la red, nadie lo alcanza
    // REMATE del BOT: el golpe lo da tickBotRemate
    if (this.botRemate) return;
    if (this.canBotStartRemate(s)) {
      this.startBotRemate();
      return;
    }
    if (this.lastHitter !== 'player' && s.x < NET_X && s.vx < 0) {
      if (this.dashHit?.flash) return;
      // (23-11-2026, usuario) 2v2: el aliado bot SIN RAQUETA al que le llega el ESPECIAL rival: ¡A LAS ESTRELLAS! (como tú)
      const al = this.ally;
      if (this.doublesOffline && al && al.racket && !al.launched && this.ball.power && !this.infernoFlight && this.lastHitter === 'bot' && !this.serveBlocked(al) && this.inReach(al) && !this.inReach(this.player)) {
        this.skyLaunch(al);
        return;
      }
      // 2v2: el aliado devuelve la pelota que tú no alcanzas. (23-11-2026) Contra bots también el ESPECIAL / ULTI rival: le revienta igual que
      // a ti (aturdido + devolución floja; la ULTI además le hace volar la raqueta: allyImpact)
      if (this.doubles && (!this.ball.power || this.doublesOffline) && !this.lungeAt && this.allyCanHit(s)) {
        // (03-12-2026, usuario) como el rival: espera a tener la pelota junto a la raqueta y da el paso hasta ella (antes le pegaba apenas
        // entraba en su alcance, a veces lejos)
        const contact = this.allyDashBall ? this.defensiveContact(al!, s) : null;
        if (this.allyDashBall ? !contact : !this.atContact(al!, s)) return;
        if (contact) this.alignDefensiveContact(al!, contact);
        else this.snapToBall(al!, true);
        if (this.ball.power && this.lastHitter === 'bot') this.allyImpact();
        else this.allyHit();
        return;
      }
      // 2v2: el resto del saque es de tu compañero (bot o humano): tú no la alcanzas
      if (this.serveBlocked(this.player)) return;
      // sin raqueta (ULTI recibida) no se devuelve nada: la pelota pasa... salvo el ESPECIAL del rival: ¡A LAS ESTRELLAS!
      if (this.player.racket) {
        if (this.ball.power && !this.infernoFlight && this.lastHitter === 'bot' && this.inReach(this.player)) this.skyLaunch(this.player);
        return;
      }
      // REMATE del globo: el golpe lo da el toque o el aro (tickRemate); tras un golpe al aire, un instante sin golpear
      if (this.remateCine || this.remateRecover > 0 || this.remateFall) return;
      // golpe al aire (MUY PRONTO): no se le pega de inmediato; tras el bote sí (hay que ir a buscarla)
      if (this.remateWhiffBlock) {
        if (this.bounces === 0) return;
        this.remateWhiffBlock = false;
      }
      if (this.dashHit && !this.dashHit.slowmo && s.z > DEFENSIVE_CONTACT_Z) {
        if (this.defensiveContact(this.player, s)) this.forcedHit();
        else if (this.inferno.armed && !this.serveLock) this.tryInferno();
        return;
      }
      if (!this.comboArmed && this.canStartRemate(s)) {
        this.startRemate();
        return;
      }
      const defending = this.dashHit && !this.dashHit.slowmo;
      const contact = defending ? this.defensiveContact(this.player, s, !!this.dashHit?.blink) : null;
      if (defending && !contact) {
        if (this.inferno.armed && !this.serveLock) this.tryInferno();
        return;
      }
      if (contact) this.alignDefensiveContact(this.player, contact);
      // ULTI del rival: si la tocas te aturde SIEMPRE (aunque estés en ZONA o tengas tu ULTI armada)
      if (this.ball.power && this.lastHitter === 'bot' && this.infernoFlight) {
        if (this.inReach(this.player)) this.playerImpact();
        return;
      }
      // ESPECIAL (SMASH) del rival: si la alcanzas te revienta (aturdido + devolución floja). En ZONA lo resistes (aturdido menos).
      // (04-12-2026, usuario) ya no hay devolución PERFECT (tocar justo en el bote la devolvía): el ESPECIAL no se devuelve
      if (this.ball.power && this.lastHitter === 'bot' && !this.inferno.armed && !this.zone.active('player')) {
        if (this.inReach(this.player)) this.playerImpact();
        return;
      }
      // (18-11-2026, usuario) en ZONA lo RESISTES: "¡RESISTE!" y aturdido solo 1 s
      if (this.ball.power && this.lastHitter === 'bot' && !this.inferno.armed && this.zone.active('player')) {
        if (this.inReach(this.player)) this.playerImpact(true);
        return;
      }
      // INFERNO DRIVE armada: contacto viable con el desplazamiento especial → cinemática de 2 s
      // (durante el saque y su resto no salen: quedan armados para el siguiente golpe)
      // estirada en curso: el golpe sale en el frame del contacto
      if (this.lungeAt) {
        if (this.time.now >= this.lungeAt) this.lungeShot();
        return;
      }
      if (this.inferno.armed && !this.serveLock && this.tryInferno()) return;
      // ESPECIAL armado: un poco más de alcance para la pelota que viene cerca (SMASH_REACH)
      const reach = this.smashArmed && !this.serveLock ? HIT_RANGE * SMASH_REACH : HIT_RANGE;
      // (02-12-2026, log 2v2 online: 2 golpes a la vez descartados por el host) si tu COMPAÑERO humano también la alcanza y está claramente
      // más cerca, la deja él: solo pega uno (antes pegaban los dos y al invitado se le "deshacía" el golpe)
      if (this.net2 && this.allyRemote && this.ally && !this.serveLock && this.inReach(this.ally, s) && this.reachDist(this.ally, s) + 10 < this.reachDist(this.player, s)) return;
      if (!this.comboAgilityDive && this.inReach(this.player, s, reach)) {
        // (03-12-2026, auditoría: 79 % de tus golpes con la pelota aún ~35 por delante, hacia la red, y se veía muy por encima de la raqueta)
        // espera al punto MÁS CERCANO de la pelota a la raqueta (antes bastaba con 0,45 del alcance)
        const nextS = { ...s, x: s.x + s.vx / 60, y: s.y + s.vy / 60, z: s.z + s.vz / 60 };
        if (!contact && !this.atContact(this.player, s, 0.15) && this.inReach(this.player, nextS, reach)) return;
        if (!contact && this.waitBallDrop(s, reach)) return;
        // SMASH de habilidad con contacto confirmado: 1 s de cinemática y luego el golpe (una vez)
        if (!(this.smashArmed && !this.serveLock && this.startSmashCine())) this.playerHit();
      }
      else {
        const c = this.lungeContact(this.comboAgilityDive ? this.comboAgilityReach() : 1);
        if (c) {
          if (this.comboAgilityDive) this.startComboAgilityCine(c);
          else this.playerLunge(c);
        }
      }
    } else if (this.simBots && this.lastHitter !== 'bot' && s.x > NET_X && s.vx > 0 && this.bot.racket && this.ball.power && !this.infernoFlight && this.inReach(this.bot)) {
      this.skyLaunch(this.bot); // el bot sin raqueta recibe tu ESPECIAL: ¡A LAS ESTRELLAS!
    } else if (this.simBots && this.lastHitter !== 'bot' && s.x > NET_X && s.vx > 0 && this.bot.stun <= 0 && !this.bot.racket && !this.bot.remateLanding && !this.tut.botReturnScripted()) { // (27-11-2026) nivel 8, P2: devuelve el guion
      // (25-11-2026, usuario) nivel 2, P2: el SAQUE CON EFECTO no se devuelve (punto tuyo)
      const outside = this.rivalChasesOutside(s);
      const contact = this.brain.dashBall || outside ? this.rivalContact(s, outside) : null;
      // (09-12-2026, usuario: "usó el defensivo, salió NO LLEGÓ y podía llegar") tras su DEFENSIVO, si el contacto alineado no sirve (pelota junto a
      // la red o más de 2 m), le queda el golpe normal con su alcance de siempre (antes esperaba solo ese contacto y la pelota pasaba)
      if (outside && !contact) return;
      // (25-11-2026, usuario) nivel 2, P3: el bot SIEMPRE devuelve tu saque (alcance amplio): es la MISMA pelota, no una nueva
      const near = !!contact || this.inReach(this.bot) || (this.tut.guidedLobInPlay() && this.inReach(this.bot, s, HIT_RANGE * 2.4));
      // ESPECIAL del BOT: con él listo (y decidido para esta pelota) llega un poco más lejos, y ese golpe es su ESPECIAL
      const smashReach = !near && !this.ball.power && !this.serveLock && this.botSmashRoll() && this.inReach(this.bot, s, HIT_RANGE * SMASH_REACH);
      // GLOBO del duelo: el bot se tira a por él (estirada) si no llega con el alcance normal
      if (!near && !smashReach && this.duelDefend === 'bot' && this.ball.shotKind === 'lob' && this.botDuelLunge(s)) return;
      if (this.botDefTrace && this.brain.dashBall && !contact) this.botDefTrace.noContact = this.rivalContactWhy(s, outside);
      // (cambio 938) COMBO de AGILIDAD: se estira desde lejos (pausa + cinemática), como el tuyo
      if (!near && !smashReach && !contact && this.botAgilityDive(s)) return;
      if (near || smashReach) {
        if (this.botDefTrace) this.botDefLog(`GOLPEA: ${contact ? 'contacto del DEFENSIVO' : near ? 'golpe normal (sin contacto del DEFENSIVO)' : 'alcance del ESPECIAL'} · ${this.botDefPos(s)}`, true);
        // (10-12-2026, usuario) DESTELLO con la pelota retenida: golpea cuando ya reapareció (antes podía golpear, y lanzar su ESPECIAL, a mitad del destello)
        if (this.bot.vanished && this.brain.dashBall && this.botDefHeld()) return;
        if (contact) {
          const fly = this.netBotFly?.actor === this.bot ? this.netBotFly : null;
          // (10-12-2026, usuario: "no se ejecutó por completo el defensivo porque usó inmediatamente el especial") con la pelota RETENIDA por su
          // DEFENSIVO, el vuelo (SOMBRA, SUPERSALTO, VOLTERETA, PATINAJE) termina entero en el punto del golpe y recién entonces golpea (y, si le
          // toca, su ESPECIAL con su cinemática). Sin la pelota retenida, como antes: corta el vuelo y golpea ya
          if (fly && this.botDefHeld() && fly.t < fly.dur) {
            if (!fly.aimed) {
              fly.aimed = true;
              fly.to = { x: contact.x, y: contact.y };
            }
            return;
          }
          if (fly) {
            fly.to = { x: contact.x, y: contact.y };
            this.netEndBotFly(true);
          }
          this.alignDefensiveContact(this.bot, contact, !!this.brain.dashBall);
        } else {
          if (!this.atContact(this.bot, s)) return;
          this.snapToBall(this.bot, true);
        }
        // en ZONA el rival RESISTE el ESPECIAL (18-11-2026, usuario: "¡RESISTE!" y aturdido solo 1 s); la ULTI aturde siempre
        if (this.ball.power && (this.infernoFlight || !this.zone.active('bot'))) this.fireImpact();
        else if (this.ball.power && !this.infernoFlight) this.fireImpact(true);
        else if (near && !contact && this.canBotUseNormalSmash(s)) this.botNormalSmash();
        else if (smashReach) this.botHit(false, 'fire', true);
        else if (contact || !this.botUlti(s)) this.botHit();
      }
    }
  }

  /**
   * (21-11-2026, usuario) REGLA DEL SAQUE: nadie lo devuelve antes del bote (checkHits ya no deja golpear mientras serving) y, si la pelota
   * del saque TOCA el cuerpo de alguien del equipo que recibe antes de botar (en 2v2 suele ser el que está en la red), el punto es del que saca.
   * Usuario, rival bot y rival online. En red lo decide netGate dentro de pointTo: en 1v1, el teléfono del que recibe; en 2v2, el host.
   */
  private checkServeBodyTouch() {
    const s = this.ball.s;
    const server = this.lastHitter;
    if (!server || this.phase !== 'rally' || this.bounces > 0) return;
    if (server === 'player' ? s.x <= NET_X : s.x >= NET_X) return; // aún no pasó al lado del que recibe
    if (s.z > SERVE_BODY.z) return;
    const team = server === 'player' ? (this.doubles ? this.rivalActors : [this.bot]) : this.doubles && this.ally ? [this.player, this.ally] : [this.player];
    for (const a of team) {
      if (a.vanished) continue;
      if (Math.hypot(s.x - a.x, (s.y - a.y) * 1.25) > SERVE_BODY.r) continue;
      this.pointTo(server, '¡SAQUE AL CUERPO!', server === 'player' ? '#8fd0ff' : '#ff9aa3');
      return;
    }
  }

  /**
   * ULTI del rival (BOT): con la carga completa y buen contacto, en vez del golpe normal hace la cinemática del
   * INFERNO (mirada, energía, desplazamiento con sombras) y luego el golpe con la esfera de fuego. true = la lanzó
   * (el golpe lo da la cinemática al terminar).
   */
  /** `force` (27-11-2026, nivel 6 guiado): la lanza sí o sí (sin desbloqueo, sin su decisión ni el bloqueo de ULTI contra ULTI) */
  botUlti(s: BallState, force = false): boolean {
    if (!force && !this.botAbilityUnlocked('ulti')) return false;
    if (this.cineLock || this.phase !== 'rally' || this.serveLock) return false; // sin ULTI en el resto del saque
    if (!force && this.ultiBlocked('bot')) return false; // sin ULTI contra ULTI: tu ULTI salió primero y el rival espera a recuperar la raqueta
    const bt = this.bot;
    const ctx = { playerX: this.player.x, playerY: this.player.y, botX: bt.x, botY: bt.y };
    if (this.rivalSpecialLimit) return false; // 2v2 online: el compañero ya lanzó un especial en este punto (contra bots no hay límite)
    if (!force && !this.brain.wantsUlti(s, ctx)) return false;
    if (this.doubles) this.rivalSpecialUsed = true;
    this.ultiStart('bot', this.player);
    // su carga visible (botChargeTick) se apaga ya: la escena se congela durante la cinemática
    this.rivalChargeT = 0;
    this.rivalChargeFx(0);
    this.rivalChargeSprite.hide();
    const skin = this.skinOf(bt); // (19-11-2026) el personaje de ESTE rival (en el 2v2 los dos rivales son distintos)
    const el: InfernoElement = this.botKit.inferno; // su kit (ai/botKit.ts): Mai = hielo, Nxo = fuego
    const from = { x: bt.x, y: bt.y };
    // se acerca a la pelota durante el desplazamiento (como el jugador), sin salir de su zona
    const k = this.brain.ultiMoveToBall;
    const to = { x: clamp(from.x + (s.x - from.x) * k, B_X[0], B_X[1]), y: clamp(from.y + (s.y - from.y) * k, Y_MIN, Y_MAX) };
    if (!bt.ch.infernoHold()) bt.ch.setCharging(true);
    const sprites = spritesIn(bt.ch);
    const D = INFERNO.dash;
    const dashSt = { sound: false };
    infernoSound.charge(this);
    showInfernoGaze(this, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.gazeY(), skin, el);
    this.ghosts.setLook(INFERNO_LOOK[el].ghostTint, INFERNO_LOOK[el].ghostRamp, this.doubles);
    // 2v2 online (host): el compañero ve la misma cinemática del bot (mismo guion; la posición final va en `tx` / `ty`)
    if (this.net2host) this.net?.sendAction('inferno-cine', { a: this.rivalActors.indexOf(bt) + 1, x: from.x, y: from.y, tx: to.x, ty: to.y, ms: INFERNO_CINE.hitAtMs, power: el });
    this.cine.start({
      profile: infernoCine(el),
      freeze: this.doubles ? this.freezeSprites() : [...sprites, ...spritesIn(this.player.ch)],
      executor: sprites,
      leadMs: 0,
      focus: () => this.cineFocus(bt),
      onCancel: () => {
        bt.ch.infernoRelease();
        bt.ch.setCharging(false);
        this.ghosts.clear();
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - INFERNO_PRE_MS) bt.ch.infernoPre();
        if (e < D.fromMs) return;
        this.infernoDashStep(e, bt, from, to, sprites, dashSt, el);
      },
      onHit: () => {
        bt.x = to.x;
        bt.y = to.y;
        bt.ch.setCharging(false); // suelta la pose de espera: el golpe sigue desde la raqueta atrás
        this.ghosts.end();
        if (this.phase === 'rally' && this.lastHitter !== 'bot' && bt.stun <= 0) this.botHit(true, el);
        else bt.ch.infernoRelease();
      },
    });
    return true;
  }

  /**
   * GOLPE CARGADO AL MÁXIMO: destello corto en el contacto de la raqueta con la pelota (estrella blanca de 4 puntas que
   * gira y se apaga + núcleo brillante). ~180 ms; se suma a la onda expansiva de siempre (shockFx).
   */
  private maxContactFlash(x: number, y: number, k: number) {
    const s = Math.max(0.7, k);
    const ADD = Phaser.BlendModes.ADD;
    const core = this.add.circle(x, y, 16 * s, 0xffffff, 1).setDepth(3600).setBlendMode(ADD);
    this.tweens.add({ targets: core, scale: { from: 0.6, to: 2.2 }, alpha: { from: 1, to: 0 }, duration: 160, ease: 'Quad.easeOut', onComplete: () => core.destroy() });
    const halo = this.add.circle(x, y, 26 * s, 0xfff3a0, 0.55).setDepth(3599).setBlendMode(ADD);
    this.tweens.add({ targets: halo, scale: { from: 0.8, to: 2.6 }, alpha: { from: 0.6, to: 0 }, duration: 220, ease: 'Cubic.easeOut', onComplete: () => halo.destroy() });
    for (const [rot, len] of [[0, 1], [Math.PI / 4, 0.55]] as const) {
      const st = this.add.star(x, y, 4, 3 * s, 46 * s * len, 0xffffff, 1).setDepth(3601).setBlendMode(ADD).setRotation(rot);
      this.tweens.add({ targets: st, scale: { from: 0.4, to: 1.15 }, angle: st.angle + 35, alpha: { from: 1, to: 0 }, duration: 190, ease: 'Cubic.easeOut', onComplete: () => st.destroy() });
    }
  }

  /** `forced`: devolución garantizada del DASH (sin toque del jugador: no se evalúa el timing). */
  playerHit(forced = false, swingPlayed = false, comboRelease?: {
    target?: PrecisionTarget;
    direction?: Phaser.Math.Vector2;
    intent?: ReturnType<MatchScene['shotFromJoystick']>;
  }, specialAimX?: number, aerialDefensive = false) {
    if (this.comboPause || this.player.racket || this.player.ch.pickingUp || this.serveBlocked(this.player)) return; // 2v2: el resto del saque es de tu compañero
    const precisionTarget = (this.comboArmed === 'precision' || this.comboArmed === 'spin') ? comboRelease?.target : undefined;
    if (this.duelDefend === 'player') {
      this.duelDefend = null;
      this.releaseDuelActors();
    }
    this.missionShot = null; // (MISIONES) la etiqueta es solo de este golpe
    // golpe forzado del DASH (DEFENSIVO) contra el SMASH o la ULTI rival: también te revienta (la ULTI, aun en ZONA)
    if (this.ball.power && this.lastHitter === 'bot' && !this.infernoPending && (this.infernoFlight || !this.zone.active('player'))) {
      this.playerImpact(false, forced);
      return;
    }
    const s0 = this.ball.s;
    if (this.comboArmed && this.comboArmed !== 'agility' && !comboRelease && !forced && !swingPlayed && !this.ball.power
      && !this.infernoPending && !(this.smashArmed && !this.serveLock)) {
      // (02-12-2026, usuario: "apunté a la izquierda y se fue a la derecha") EFECTO: solo izquierda / derecha (sin cortita ni globo), elegido con el
      // joystick DURANTE la pausa (antes se tomaba al armarla, y con el AUTO era su dirección al azar)
      const spin = this.comboArmed === 'spin';
      const d0 = spin && !this.autoPlay ? this.shotDir() : null;
      if (spin) this.comboSpinSide = d0 && Math.abs(d0.x) > 0.3 ? (d0.x < 0 ? -1 : 1) : 0;
      const spinAim = () => {
        const side = this.comboSpinSide;
        return { direction: new Phaser.Math.Vector2(side, 0), intent: (side < 0 ? 'left' : side > 0 ? 'right' : 'normal') as ReturnType<MatchScene['shotFromJoystick']> };
      };
      // (02-12-2026, usuario: "no puede usar el combo hasta que la pelota esté más cerca; solo AGILIDAD tiene ese alcance") con la pelota lejos de
      // la raqueta no se arma la pausa (espera a tenerla cerca); si ya se le pasa, da el paso hasta ella y la pausa queda con la pelota junto a él
      const far = this.reachDist(this.player, s0) > HIT_RANGE * 0.75;
      if (far && this.reachDist(this.player, s0) > HIT_RANGE && !this.atContact(this.player, s0)) return; // aún viene hacia él: espera
      if (far) this.snapToBall(this.player, true);
      // La nueva figura aparece solo con el personaje ya colocado frente a la pelota, justo antes del contacto.
      if (!this.atContact(this.player, this.ball.s, 0.55)) return;
      if (this.startComboPause(this.player, (target) => this.playerHit(false, false, spin ? { target, ...spinAim() } : { target }), this.comboArmed === 'precision')) return;
    }
    // PUNTO ÉPICO: devolución del DASH (defensivo) o de un ESPECIAL / ULTI del rival
    if (forced || (this.ball.power && this.lastHitter === 'bot')) this.epicPoint = true;
    const s = this.ball.s;
    // el golpe que devuelvo venía cargado al máximo: empujón leve al final (más abajo)
    const pushed = this.maxPushOn === 'player';
    this.maxPushOn = null;
    const zonePushed = this.zonePushOn === 'player'; // (29-11-2026, usuario) la tiró el rival EN ZONA
    const zonePushLong = zonePushed && this.zonePushLong; // (02-12-2026) o con su COMBO de FUERZA (1 s más)
    const zonePushDistance = zonePushed ? this.zonePushDistance : 1;
    this.zonePushOn = null;
    this.zonePushLong = false;
    this.zonePushDistance = 1;
    this.zonePushComboMs = null; // (cambio 920)
    // INFERNO DRIVE usa el golpe de máxima potencia (como el SMASH) con su propio multiplicador
    const inferno = this.infernoPending;
    // ESPECIAL armado: no sale en el resto del saque (serveLock); queda armado para el siguiente golpe
    const power = !aerialDefensive && ((this.smashArmed && !this.serveLock) || inferno);
    const strengthHit = !!comboRelease && this.comboArmed === 'strength' && !power;
    // el SMASH tiene prioridad sobre el tiro cargado
    const charged = this.charging && !power && !strengthHit && !aerialDefensive;
    const c = this.charge;
    // Perfect Timing: el toque (inicio de carga) frente al instante real de este contacto. Se consume siempre.
    let chargeTimed = false; // PERFECTO por carga llena justo al golpear (cuenta como golpe máximo)
    let timed: TimingResult | null = forced || !this.timingOn() ? null : this.timing.evaluate(this.contactClock);
    // carga larga (el toque quedó fuera de la ventana del swing): se evalúa si el medidor llegó al 100 % justo al golpear
    if (timed && charged && (timed.grade === 'none' || timed.grade === 'off')) {
      const ch = evaluateCharge(this.chargeFillTime(), this.contactClock);
      if (ch.grade !== 'none') {
        timed = ch;
        chargeTimed = true;
      }
    }
    this.timing.clear();
    this.chargeFullAt = null;
    const volley = this.bounces === 0; // golpe antes de que bote = volea
    // SMASH potenciado: armado en la ventana del globo y, AHORA, dentro del círculo, bajando y a altura de remate
    const lobOk = this.lob.qualifies('player', this.player.x, this.player.y, s);
    const superHit = power && this.superArmed && lobOk;
    // en la red sin botar: pelota alta = REMATE automático; si no, VOLEA (animación y tiro de volea)
    const atNet = volley && this.player.x >= NET_ZONE_X;
    // (09-12-2026, usuario) ESPECIAL en la red (1v1 también, antes solo 2v2): va al lado que apuntas y cae en el CUADRO DE SAQUE del rival (no más atrás)
    const shortSpecial = power && !inferno && this.player.x >= NET_ZONE_X;
    const netSmash = !power && atNet && s.z >= NET_SMASH_Z;
    const netVolley = !power && atNet && !netSmash;
    // cargando + joystick abajo = CORTITA cargada: la elección del jugador manda sobre el remate automático
    // (antes, dentro del círculo del globo el remate la anulaba y la pelota salía fuerte al fondo)
    const chargedDrop = charged && this.shotFromJoystick() === 'drop' && this.chargeDropOk();
    // cargando + joystick ARRIBA = GLOBO cargado: lo que pidió el jugador manda sobre el remate automático (antes, en la red o dentro
    // del círculo de un globo, el remate lo anulaba y salía un golpe directo aunque estuviera al máximo)
    const chargedLob = charged && this.shotFromJoystick() === 'lob';
    // REMATE: globo recibido dentro del círculo sin SMASH (o pelota alta en la red) → golpe fuerte y directo automático
    const remate = !comboRelease && (aerialDefensive || (!power && (lobOk || netSmash) && !chargedDrop && !chargedLob) || !!this.remateShot);
    /** remate del globo (con salto): el automático de siempre o el del REMATE con cámara lenta */
    const lobRemate = !aerialDefensive && (lobOk || !!this.remateShot);
    const rs = this.remateShot;
    this.superArmed = false;
    this.stopCharge();
    if (power) {
      if (this.smashArmed) this.net?.sendAction('smash-disarmed'); // el rival deja de ver tu aura
      this.smashArmed = false;
      this.smashBtn.setArmed(false);
      // (el aura de llamas ya no se enciende al armar el SMASH: es de la ZONA)
      this.fadeOutSnd(this.smashSnd); // el sonido de cargando del ESPECIAL termina con el golpe
      this.smashSnd = null;
    }
    // remate (animación 'smash', con salto en el SMASH): solo con el remate del globo o una pelota alta / que
    // llega en globo; el SMASH contra una pelota normal usa el golpe fuerte (derecha / revés potente)
    // ms hasta que la raqueta llega visualmente a la pelota (el golpe físico es AHORA; solo el destello espera)
    // ESPECIAL: golpe fuerte de derecha / revés, nunca el remate con salto (la ULTI conserva su regla)
    const overhead = !comboRelease && (remate || (power ? (inferno ? this.powerOverhead(s) : false) : s.z > OVERHEAD_Z));
    // Si otro golpe tiene prioridad, el Combo queda armado para la siguiente devolución.
    const waitingForCombo = !!this.comboArmed && !comboRelease;
    const comboKind = comboRelease ? this.comboArmed : null;
    const comboStroke = !swingPlayed && !power && !overhead && (
      comboKind === 'strength' || comboKind === 'precision' || comboKind === 'spin' || comboKind === 'resistance'
    );
    // (03-12-2026, auditoría) pelota ALTA (z > 45): el dibujo del golpe CARGADO (levanta más la raqueta); solo el dibujo, la fuerza no cambia
    const highBall = !overhead && !netVolley && s.z > PLAYER_CONTACT_Z + 7;
    const fxDelay = aerialDefensive ? this.aerialDefensiveSwing(this.player, s.z)
      : swingPlayed ? 0 : this.player.ch.swing(power || charged || remate || highBall, overhead, (power && overhead) || (remate && lobRemate), netVolley && !overhead, false, comboStroke, power && !inferno);
    if (power && !inferno && !swingPlayed) this.player.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS); // (21-11-2026, usuario) ESPECIAL: 0,8 s en el cuadro 8 (final del golpe)
    // en red: los datos REALES de este golpe (el rival repite exactamente la misma animación); `charged` = carga o remate
    if (this.net) this.netHit = { charged: charged || remate, overhead, volley: netVolley && !overhead, special: (power && overhead) || (remate && lobRemate), shock: charged && !power && c >= 0.995 && comboKind !== 'spin', chargePerfect: charged && !power && c >= 0.995, combo: !!comboKind, ...(comboKind ? { comboPush: this.comboPushMs() } : {}), defensive: aerialDefensive };

    const depth = (a: number, b: number) => NET_X + (COURT.right - NET_X) * rand(a, b);
    const lat = (k: number) => LAT_C + clamp(k, -1, 1) * (HALF_W - 30);
    let tx: number;
    let ty: number;
    let speed = SHOT_SPEED;
    let margin = 18;
    let kind: ShotKind = 'normal';
    let dead = false;
    /** cortita CARGADA: bote aún más bajo que la dejada normal */
    let deadHard = false;
    /** DROP SHOT 0: cortita cargada al máximo con efecto hacia atrás */
    let dropZero = false;
    /** parte de `speed` que aporta la carga (0 sin cargar): TEMPRANO solo penaliza esto (Perfect Timing) */
    let chargePart = 0;

    if (precisionTarget) {
      tx = precisionTarget.x;
      ty = precisionTarget.y;
      kind = 'side';
      // (02-12-2026, usuario: "la pelota más rápida y no tan globo") golpe fuerte y plano al cuadro elegido
      const boost = (COMBO.precisionSpeed - 1) * comboMasteryMultiplier(masteryLevel(getProfile().masteryPoints));
      speed = SHOT_SPEED * (1 + boost * (this.comboGesturePerfect ? 1 : 0.3 + 0.5 * this.comboGestureScore)) * PRECISION_SHOT_K; // (usuario) más fuerte
      margin = this.comboGesturePerfect ? COMBO.precisionMargin : COMBO.precisionMargin + 8;
    } else if (strengthHit) {
      // Fuerza usa la dirección lateral, incluso al apuntar arriba o abajo.
      const side = this.comboStrengthSide !== 0 ? this.comboStrengthSide : this.shotSide();
      tx = netVolley ? depth(0.5, 0.8) : depth(0.6, 0.88);
      ty = lat(side === 0 ? rand(-0.35, 0.35) : side * rand(0.75, 1));
      speed = SHOT_SPEED * (netVolley ? 1.25 : 1);
      kind = side === 0 ? 'normal' : 'side';
      this.lobCurve = false;
    } else if (power) {
      const netSpecial = atNet && !inferno;
      const rivalServiceLine = COURT.right - (this.guideServiceLine() - COURT.left);
      // (09-12-2026, usuario) cerca de la línea de la T (el fondo del cuadro de saque del rival), no a mitad de camino
      tx = shortSpecial ? rivalServiceLine - 35
        : netSpecial ? clamp(rivalServiceLine, NET_X + 110, COURT.right - 90) : depth(0.72, 0.9);
      // ESPECIAL y ULTI (14-11-2026): sin joystick, al MEDIO; derecha / izquierda, a ese lado (antes el ESPECIAL iba
      // siempre a la esquina contraria al rival)
      {
        // solo el joystick de AHORA: la cinemática congela el reloj del juego y la "última dirección reciente" de antes
        // (venía corriendo) seguía contando, por eso la ULTI salía a un lado sin tocar el joystick
        const d = this.autoPlay ? this.autoAim : this.inputVector();
        const aimX = shortSpecial && Math.abs(d.x) <= 0.3 ? specialAimX ?? d.x : d.x;
        if (shortSpecial && Math.abs(aimX) > 0.3) ty = this.guideTargetY(Math.sign(aimX));
        else if (shortSpecial || netSpecial) ty = clamp(this.player.y, COURT.top + 24, COURT.bottom - 24);
        else ty = Math.abs(aimX) > 0.3 ? LAT_C + Math.sign(aimX) * rand(0.7, 0.92) * (HALF_W - 30) : LAT_C + rand(-0.08, 0.08) * HALF_W;
      }
      // multiplicadores una sola vez (el potenciado del globo solo existe armando el SMASH normal)
      speed = SHOT_SPEED * SMASH_SPEED_MULT * (inferno ? INFERNO.speedMult : superHit ? LOB_SMASH.powerMult : 1);
      margin = 6;
    } else if (remate && rs) {
      // REMATE con cámara lenta: al cuadro elegido; SMASH! = más fuerte
      tx = rs.tx;
      ty = rs.ty;
      speed = rs.speed;
      margin = REMATE.margin;
    } else if (remate) {
      // fuerte, plano y profundo; el joystick elige el lado (si no, lejos del rival)
      const d = this.shotDir();
      tx = depth(0.7, 0.9);
      ty = Math.abs(d.x) > 0.3 ? lat(Math.sign(d.x) * rand(0.7, 0.95)) : this.bot.y > LAT_C ? COURT.top + rand(30, 70) : COURT.bottom - rand(30, 70);
      // (09-12-2026, usuario) desde el fondo, menos fuerte; y si sale del DEFENSIVO, más flojo todavía
      speed = SHOT_SPEED * LOB_SMASH.remateMult * this.backcourtSmashK() * (aerialDefensive || forced ? LOB_SMASH.defensiveK : 1);
      margin = 6;
    } else if (charged) {
      // tiro cargado: más rápido cuanto más carga; el joystick decide el tipo
      // (26-11-2026, usuario) la CORTITA cargada (joystick abajo) recién desde el nivel 5: antes sale un cargado normal
      const shot0 = comboRelease?.intent ?? this.shotFromJoystick();
      const shot = shot0 === 'drop' && !this.chargeDropOk() ? 'normal' : shot0;
      const d = comboRelease?.direction ?? this.shotDir();
      // abajo = cortita y arriba = globo SIEMPRE (también de volea); la volea plana solo sin esas direcciones
      if (volley && shot !== 'drop' && shot !== 'lob') {
        // volea rápida y plana
        tx = depth(0.55, 0.8);
        ty = lat(d.x * 0.9 + rand(-0.15, 0.15));
        speed = SHOT_SPEED * (1.4 + 0.35 * c);
        chargePart = SHOT_SPEED * 0.35 * c;
        margin = 6;
        kind = Math.abs(d.x) > 0.3 ? 'side' : 'normal';
      } else if (shot === 'drop') {
        // cortita cargada (en diagonal, a ese lado). Solo AL MÁXIMO es la muerta (pegada a la red y casi sin bote); con
        // menos carga cae algo más lejos y bota como una dejada normal (antes, a media carga ni botaba)
        const full = c >= 0.995 && this.tut.dropZeroAllowed() && this.chargeDropOk(); // (paso 5) antes: this.guide !== 'spin' // (26-11-2026, usuario) DROP SHOT 0 desde el nivel 5
        const short = 1 - c; // 0 al máximo
        tx = full ? depth(0.08, 0.2) : depth(0.12 + 0.1 * short, 0.24 + 0.1 * short);
        ty = lat(this.diagLat(d));
        speed = SHOT_SPEED * (0.85 + 0.15 * c);
        chargePart = SHOT_SPEED * 0.15 * c;
        margin = full ? 5 : 8;
        dead = true;
        deadHard = full; // solo al máximo casi no levanta al botar
        kind = 'drop';
        // (14-11-2026) AL MÁXIMO es el DROP SHOT 0: efecto hacia atrás (al botar en su campo vuelve a tu cancha y es tu
        // punto; el rival solo lo salva tocándola ANTES del bote). Lleva el efecto de ventilador (DropZeroFx).
        dropZero = full;
        // aviso sobre el jugador: es un golpe que suele dar punto (se ve en el instante del golpe)
        this.time.delayedCall(fxDelay, () => {
          const h = this.headPos(this.player);
          this.popText(h.x, h.y - 10, full ? '¡DROP SHOT 0!' : 'CORTITA', full ? '#bfffe0' : '#9dffb0', full ? 34 : 30);
        });
      } else if (shot === 'lob' && c >= 0.995) {
        // GLOBO DISPARADO (13-11-2026): cargado al MÁXIMO sale rápido y tenso a una de las dos ESQUINAS del fondo rival:
        // la que marque el joystick (izquierda / derecha); sin lado, la contraria a donde está el rival. La cámara se
        // aleja mientras vuela (maxLob) y la pelota lleva el brillo y los rayos del máximo con su estela amarilla
        const side = d.x < -0.2 ? -1 : d.x > 0.2 ? 1 : this.bot.y > LAT_C ? -1 : 1;
        tx = depth(0.93, 0.965);
        ty = lat(side * rand(0.88, 0.95));
        speed = SHOT_SPEED * MAX_LOB.speed;
        chargePart = SHOT_SPEED * 0.2;
        margin = MAX_LOB.margin;
        kind = 'lob';
        this.maxLob = { hitter: 'player' };
        this.maxLobWide = false;
        this.lobCurve = true;
        this.missionShot = 'maxLob'; // MISIONES: ESPECIAL + GLOBO MÁXIMO
        this.tutMission('tChargedLob'); // (24-11-2026) tutorial
        const h = this.headPos(this.player);
        this.popText(h.x, h.y - 10, '¡GLOBO!', '#ffe680', 30);
      } else if (shot === 'lob') {
        // arriba: GLOBO cargado, alto y muy profundo (más carga = más alto y más al fondo)
        tx = depth(0.86 + 0.06 * c, 0.95 + 0.03 * c);
        ty = lat(this.diagLat(d));
        speed = SHOT_SPEED * (0.9 + 0.15 * c);
        chargePart = SHOT_SPEED * 0.15 * c;
        margin = 80 + 30 * c;
        kind = 'lob';
      } else if (shot === 'left' || shot === 'right') {
        tx = depth(0.55, 0.85);
        ty = lat((shot === 'left' ? -1 : 1) * rand(0.85, 1));
        speed = SHOT_SPEED * (1.3 + 0.3 * c);
        chargePart = SHOT_SPEED * 0.3 * c;
        margin = 10;
        kind = 'side';
      } else {
        tx = depth(0.65, 0.9);
        ty = lat(rand(-0.4, 0.4));
        speed = SHOT_SPEED * (1.25 + 0.3 * c);
        chargePart = SHOT_SPEED * 0.3 * c;
        margin = 12;
      }
    } else {
      // tipo de golpe según el joystick JUSTO al golpear (o su última dirección reciente)
      const shot = comboRelease?.intent ?? this.shotFromJoystick();
      const d = comboRelease?.direction ?? this.shotDir();
      // volea en la red (sin cargar): plana y rápida al lado que marque el joystick (abajo = dejada, arriba = globo)
      const netShot = netVolley && (shot === 'normal' || shot === 'left' || shot === 'right');
      if (netShot) {
        tx = depth(0.5, 0.8);
        ty = lat(shot === 'left' ? -rand(0.7, 0.95) : shot === 'right' ? rand(0.7, 0.95) : d.x * 0.8 + rand(-0.25, 0.25));
        speed = SHOT_SPEED * 1.25;
        margin = 6;
        kind = shot === 'normal' ? 'normal' : 'side';
      } else switch (shot) {
        case 'drop': // abajo: pelota corta, junto a la red (abajo + lado = cortita a ese lado)
          tx = depth(0.1, 0.25);
          ty = lat(this.diagLat(d));
          speed = SHOT_SPEED * 0.8;
          margin = 8;
          kind = 'drop';
          break;
        case 'lob': // arriba: globo alto y profundo (arriba + lado = globo a ese lado)
          tx = depth(0.82, 0.94);
          ty = lat(this.diagLat(d));
          speed = SHOT_SPEED * 0.85;
          margin = 75;
          kind = 'lob';
          break;
        case 'left': // izquierda de la pantalla = y menor
          tx = depth(0.6, 0.88);
          ty = lat(-rand(0.75, 1));
          kind = 'side';
          break;
        case 'right':
          tx = depth(0.6, 0.88);
          ty = lat(rand(0.75, 1));
          kind = 'side';
          break;
        default: // neutro: golpe normal
          tx = depth(0.55, 0.88);
          ty = lat(rand(-0.35, 0.35));
      }
    }
    // (02-12-2026, usuario: "pelota fuerte, directa, muy recta a donde apunte") COMBO de FUERZA: el momento del golpe no la desvía
    const aimTx = tx;
    const aimTy = ty;
    if (!precisionTarget && timed && timed.grade !== 'none') {
      ({ tx, ty, speed, margin } = this.applyTiming(timed, power ? 'ability' : remate ? 'remate' : chargeTimed || (charged && c >= 0.995) ? 'max' : 'normal', kind, tx, ty, speed, margin, chargePart, shortSpecial ? 1 : this.precisionCut()));
    }
    if (strengthHit) {
      tx = aimTx;
      ty = aimTy;
      speed *= this.comboGesturePerfect ? STRENGTH_COMBO.speedMult : 1 + (STRENGTH_COMBO.speedMult - 1) * 0.8 * this.comboGestureScore;
      margin = STRENGTH_COMBO.margin;
    }
    // (cambio 906) FUERZA con la figura completada: a esa figura (antes, en el tutorial, a la esquina)
    const figAim = comboKind ? this.comboGestureAim : null;
    if (comboKind) this.comboGestureAim = null;
    // (usuario: "FUERZA al 100 % salió muy débil") la figura está pegada a la red: de ella solo el LADO; la profundidad es la del golpe
    if (figAim && !precisionTarget) ty = clamp(figAim.y, COURT.top + 30, COURT.bottom - 30);
    // (usuario: "si no aprieto ninguna figura el golpe va al medio")
    else if (comboKind && !precisionTarget && this.comboNoFigure) ty = LAT_C + rand(-0.08, 0.08) * HALF_W;
    else if (comboKind && !precisionTarget && this.tut.comboCorner() && !this.comboNoFigure && !(comboKind === 'spin' && this.comboSpinSide !== 0)) ({ x: tx, y: ty } = this.tut.comboCornerSpot()!); // comboCorner() => hay esquina // (02-12-2026, usuario) nivel 9, P1: el COMBO a una esquina
    if (!this.tut.guidedDash()) s.z = Math.max(s.z, 22);
    // FUERZA (pasiva de Jun): golpes más rápidos, siempre (no globos ni dejadas); se suma aparte de la ZONA
    if (this.passiveStrength > 0 && kind !== 'lob' && kind !== 'drop') speed *= 1 + this.passiveStrength;
    // ZONA: golpes más fuertes (no globos ni dejadas)
    if (this.zone.active('player') && kind !== 'lob' && kind !== 'drop') speed *= ZONE.shotMult * this.zoneStatMultiplier('player', 'strength');
    if (this.zone.active('bot')) speed *= 1 - zoneStatPercent(this.zoneLevels.bot.resistance);
    const comboEff = comboKind ? COMBO.effectiveness(masteryLevel(getProfile().masteryPoints)) : 0;
    if (comboKind === 'resistance') this.comboResistUntil = this.time.now + COMBO.resistMs(comboEff);
    if (strengthHit) speed *= 1 + (this.comboGesturePerfect ? 0.55 : 0.1 + 0.35 * this.comboGestureScore) * comboEff;
    if (comboKind === 'precision') margin = Math.max(4, margin * (1 - (this.comboGesturePerfect ? 0.55 : 0.18) * comboEff));
    speed *= this.rallyRushK(kind); // (30-11-2026) cuenta de la DESCONCENTRACIÓN: al doble
    if (this.tut.autoRallyFast()) speed *= G9C_AUTO_SPEED; // (paso 5) nivel 9, P1 // (cambio 907, usuario) peloteo del COMBO (cinemática) más rápido
    if (shortSpecial) {
      // (09-12-2026, usuario) ESPECIAL en la red: buena velocidad (antes el vuelo duraba como mínimo 0,55 s: ~500 de velocidad) y un buen bote para que siga y el rival pueda
      // devolverla. Cae corto con gravedad propia (aimDipShot); `damp` = 1 + restitución le devuelve el bote natural del primer bote (Ball.stepBall).
      const dipT = Math.max(0.3, Math.hypot(tx - s.x, ty - s.y) / (speed * 0.8));
      aimDipShot(s, tx, ty, dipT, margin);
      // el bote es el normal (BOUNCE_DAMP) pero sin pasar de ~100 de alto: desde muy cerca de la red la caída es muy rápida y el bote saldría altísimo
      if (s.g) s.damp = 1 + Math.min(BOUNCE_DAMP, 420 / Math.max(1, Math.abs(s.vz - s.g * dipT)));
    } else aimShot(s, tx, ty, speed, margin);
    // (05-12-2026, usuario: "al golpear normal está tirando muy globos") sin el PERFECTO del peloteo (cambio 697: daba +20 % de velocidad) tus
    // golpes que NO son globo ni cortita salían desde el fondo con arcos de ~260 de alto. Mismo tope que los del bot (BOT_FLAT): un poco más
    // rápidos (hasta ×1,3) hasta que la altura máxima baje de 150
    if (kind !== 'lob' && kind !== 'drop' && !power && !remate && !precisionTarget && !this.lobCurve) {
      const apex = () => s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);
      const base = speed;
      while (apex() > BOT_FLAT.apex && speed < base * BOT_FLAT.maxSpeed) {
        speed = Math.min(base * BOT_FLAT.maxSpeed, speed * 1.06);
        aimShot(s, tx, ty, speed, margin);
      }
    }
    if (kind !== 'lob' && kind !== 'drop' && !power && !remate && (this.bot.x < NET_X + DIRECT.botNear || strengthHit)) this.flattenShot(s, tx, ty, speed, margin); // FUERZA: siempre plana
    // (25-11-2026, usuario) EFECTO (pasiva de Mat e Isa): tu golpe también curva hacia su lado (bota en el mismo punto)
    if (this.passiveSpin > 0 && !this.lobCurve && kind !== 'lob' && kind !== 'drop' && !power && !remate && s.vx > 0) {
      const T = (tx - s.x) / s.vx;
      if (T > 0.2) {
        const ay = 1200 * this.passiveSpin * (Math.sign(ty - s.y) || 1); // nivel 10 (+10 %) = 120
        s.vy = (ty - s.y - 0.5 * ay * T * T) / T;
        s.ay = ay;
      }
    }
    if (this.lobCurve && !precisionTarget) {
      this.lobCurve = false;
      this.curveLob(s, tx, ty);
      this.highLob(s, (tx - s.x) / s.vx); // sube el TRIPLE de alto en el mismo tiempo de vuelo
    }
    if (precisionTarget) this.lobCurve = false;
    const spinCombo = comboKind === 'spin';
    if (spinCombo) {
      // (02-12-2026, usuario: "que el tiro vaya más de lado, se ve que se eleva harto") bote más a un lado, plano, y la curva se nota más
      const side = this.comboSpinSide !== 0 ? this.comboSpinSide : ty >= LAT_C ? 1 : -1;
      ty = this.comboNoFigure ? LAT_C : LAT_C + side * SPIN_COMBO.side * (HALF_W - 30); // (usuario) sin figura tocada: al medio
      tx = NET_X + (COURT.right - NET_X) * SPIN_COMBO_DEPTH; // (usuario) un poco más atrás de la T del rival
      const bulge = this.comboSpinBulge || undefined;
      this.comboSpinBulgeLast = this.comboSpinBulge;
      // (02-12-2026, usuario: "fue muy rápida; más efecto, más parábola, más abierta") más lenta (sin aplanar) y con la curva lateral más amplia
      aimShot(s, tx, ty, SHOT_SPEED * SPIN_COMBO.speed, SPIN_COMBO.margin);
      // (usuario) lo alcanzado de la figura: más círculos, más curva y más rápido (completada: lo máximo, y abajo el tiro potente)
      const k = this.comboGesturePerfect ? 1 : this.comboGestureScore;
      if (!this.comboGesturePerfect) aimShot(s, tx, ty, SHOT_SPEED * (SPIN_COMBO.speed + (SMASH_SPEED_MULT - SPIN_COMBO.speed) * 0.6 * k), SPIN_COMBO.margin);
      applyComboSpin(s, { x: tx, y: ty }, comboEff * (0.3 + 0.7 * k) * SPIN_COMBO_BEND_K, bulge, SPIN_COMBO_BEND_K);
      this.comboSpinBulge = 0;
    }
    // (cambio 904, usuario) nivel 9, P1: con la figura bien completada el golpe del COMBO sale DIRECTO y muy rápido, como un SUPER SMASH (el de
    // EFECTO conserva su curva)
    // (usuario: "va muy lenta la pelota del COMBO") en TODAS las partidas (antes solo el tutorial): figura completa = tiro potente; incompleta,
    // el de antes (más lento)
    if (comboKind && this.comboGesturePerfect) {
      const fast = SHOT_SPEED * SMASH_SPEED_MULT;
      aimShot(s, tx, ty, fast, 6);
      this.flattenShot(s, tx, ty, fast, 6);
      if (spinCombo) applyComboSpin(s, { x: tx, y: ty }, comboEff * SPIN_COMBO_BEND_K, this.comboSpinBulgeLast || undefined, SPIN_COMBO_BEND_K);
    }
    // (usuario: "máximo un bote") COMBO, ESPECIAL y ULTI botan UNA sola vez en la cancha rival (desde la red daban 2 o 3 botes)
    if ((comboKind || power) && kind !== 'lob' && kind !== 'drop') this.oneBounce(s, tx);
    if (dead) {
      // (18-11-2026, usuario) la cortita cargada SIN llegar al máximo botaba casi nada: algo más de bote (0,22 → 0,36; normal 0,62)
      s.damp = deadHard ? 0.12 : 0.36;
      s.fric = deadHard ? 0.4 : 0.6;
    }
    if (dropZero) s.back = 1; // DROP SHOT 0: vuelve hacia ti al botar (Ball.stepBall)
    if (kind === 'lob' && !power) this.raiseLobForBot(s);
    // SMASH (no INFERNO): la pelota, su humo, el golpe y el impacto son los de tu poder
    if (power && !inferno) this.setSmashFlight(this.smashEl);
    this.ball.setPower(power);
    // ESPECIAL armado que no salió en este golpe (resto del saque): la pelota que va al rival no va encendida
    if (!power && this.smashArmed) this.ball.setIgnited(false);
    this.ball.setKind(kind, charged || remate, this.trailLook);
    if (spinCombo) this.ball.setComboSpin(true);
    if (comboKind === 'precision') this.ball.setComboPrecision(true); // (03-12-2026, usuario) estela morada de PRECISIÓN
    // (usuario) figura al 100 %: rastro de la ESTRELLA (el color del COMBO); si no, del color de la pasiva
    if (comboKind) this.ball.setComboTrail(passiveOf(getPlayer().equipped.skin)?.color ?? 0xffffff, this.comboGesturePerfect);
    if (spinCombo) {
      // (02-12-2026, usuario) impacto de la raqueta en el contacto (cuadro 5), cuadro 7 sostenido 1 s y la cámara se aleja como en el GLOBO DISPARADO
      const hx = s.x, hy = s.y, hz = s.z;
      this.time.delayedCall(fxDelay, () => this.spinHitFx(hx, hy, hz));
      this.player.ch.holdFollowThrough(SPIN_COMBO.holdFrame, SPIN_COMBO.holdMs);
      const lock = (fxDelay + SPIN_COMBO.holdMs) / 1000;
      this.player.stun = Math.max(this.player.stun, lock);
      this.player.softUntil = Math.max(this.player.softUntil ?? 0, this.time.now + lock * 1000 + 300);
      stopMotion(this.motion);
      this.spinCamOut = true;
    }
    if (strengthHit) {
      // (02-12-2026, usuario: "al darle le pega duro") impacto fuerte y la pelota con su estela de FUERZA
      this.ball.setComboStrength(true);
      const hx = s.x, hy = s.y, hz = s.z;
      this.time.delayedCall(fxDelay, () => this.strengthHitFx(hx, hy, hz));
      this.strengthFollow(this.player, fxDelay);
    }
    // cargado al máximo: pelota brillante con rayos y sin estela (objects/Ball.setMaxCharge)
    this.ball.setMaxCharge(charged && !power && c >= 0.995 && !spinCombo);
    const maxSide = this.ball.isMax && !remate && kind === 'side';
    // cargado al máximo (no cortita, globo ni remate): el rival que lo reciba retrocede un poco. En red lo decide SU teléfono
    if (!this.net && !maxSide && charged && !power && !remate && c >= 0.995 && kind !== 'drop' && kind !== 'lob') this.maxPushOn = 'bot';
    if (pushed && !remate && !inferno) this.maxPush(this.player); // (09-12-2026, usuario) la ULTI anula el empujón del golpe cargado
    // (29-11-2026, usuario) ZONA: tu golpe (salvo la cortita y los poderes) arrastra hacia atrás al rival cuando lo devuelva; y si te la tiró él en ZONA, a ti
    if (!maxSide && !this.net && !this.doubles && this.zone.active('player') && kind !== 'drop' && !power && !inferno) this.zonePushOn = 'bot';
    // Las secuencias de golpe de ESPECIAL y ULTI deben terminar completas.
    if (zonePushed && !remate && !power && !inferno) this.zonePush(this.player, false, zonePushLong ? STRENGTH_COMBO.pushExtraMs : 0, false, zonePushDistance, zonePushLong ? undefined : 'bot');
    // CORTITA cargada: solo su aviso "CORTITA" (es peligrosa y tiene que leerse); sin BIEN / PERFECTO encima
    if (timed && timed.grade !== 'none' && !(charged && kind === 'drop')) {
      const grade = timed.grade;
      const contact = project(s.x, s.y, s.z);
      this.time.delayedCall(fxDelay, () => playTimingFx(this, grade, this.headPos(this.player), { x: contact.sx, y: contact.sy }));
    }
    // RACHA de PERFECTO (golpes con toque evaluado; el golpe forzado del DEFENSIVO no la toca)
    if (timed) {
      this.perfectStreak = nextStreak(this.perfectStreak, timed.grade);
      const n = this.perfectStreak;
      if (n >= TIMING.streak.from) {
        this.smashBtn.reduceCooldown(TIMING.streak.cdS);
        this.dashBtn.reduceCooldown(TIMING.streak.cdS);
        this.time.delayedCall(fxDelay, () => playStreakFx(this, n, this.headPos(this.player)));
      }
      // en red el rival ve tu nota (¡PERFECTO! / BIEN / PRONTO / TARDE) y tu racha sobre tu personaje
      if (timed.grade !== 'none' && timed.grade !== 'off' && !(charged && kind === 'drop')) this.net?.sendAction('timing', { grade: timed.grade, streak: n, ms: fxDelay });
    }
    if (power && !inferno) this.missionShot = 'special'; // MISIONES: tu ESPECIAL (la ULTI no cuenta); el GLOBO máximo se marca en su rama
    // (24-11-2026) misiones del tutorial (domain/tutorialMissions.ts)
    if (power && !inferno) this.tutMission('tSpecial');
    if (inferno) this.tutMission('tUlti');
    if (remate) this.tutMission('tRemate');
    // (29-11-2026, usuario) SMASH SIMPLE (remate automático o remate sin acertar el aro): "SMASH" chico y blanco; el SUPER SMASH tiene el suyo grande
    if (remate && !power && !rs?.perfect) this.simpleSmashText(this.player, fxDelay);
    if (charged && !power && c >= 0.5) this.tutMission('tCharge');
    if (timed?.grade === 'good' || timed?.grade === 'perfect') this.tutMission('tGood');
    if (timed && this.perfectStreak >= 2) this.tutMission('tStreak2');
    this.tut.onChargedHit(charged, c); // (paso 6, B2) nivel 2: paso de la práctica de la carga
    this.lessonPlayerHit(!!power && !inferno); // (24-11-2026) ejercicio de los niveles 3 y 4
    this.recordHit('player', forced || !!this.dashHit || !!this.dashRun, undefined, inferno);
    this.evPlayerHit({ kind, charged, grade: timed?.grade, volley, remate, superSmash: superHit || !!rs?.perfect, power, inferno }); // (08-12-2026) EVENTOS
    if (maxSide && !this.rallyForcedShot) {
      this.returnShove = { receiver: 'bot', extraMs: comboKind === 'strength' && !this.net && !this.doubles ? STRENGTH_COMBO.pushExtraMs : 0 };
    }
    const comboHit: ComboHit = power ? 'ability' : aerialDefensive ? 'defensive' : remate ? 'normal' : forced || !!this.dashHit || !!this.dashRun ? 'defensive' : dropZero ? 'dropZero' : this.maxLob?.hitter === 'player' ? 'maxLob' : charged && c >= 0.995 ? 'chargedMax' : charged ? 'charged' : timed?.grade === 'perfect' ? 'perfect' : timed?.grade === 'good' ? 'good' : 'normal';
    this.comboCharge(this.player, comboHit);
    // (cambio 920, usuario) TODO golpe de tu COMBO empuja al rival al devolverlo, según lo bien hecha que esté la figura: completa = el DOBLE de
    // tiempo que la ZONA; incompleta, menos (antes: FUERZA siempre 2 s; las demás 1 s y solo con la figura completa)
    if (!maxSide && comboKind) this.armComboPush();
    if (comboKind) this.diag?.log('combo-hit', { kind: comboKind, shot: kind }); // (02-12-2026) LOG: el golpe del combo salió
    if (comboKind) {
      this.comboArmed = null;
      this.comboStrengthSide = 0;
      this.comboAgilitySide = 0;
    }
    if (comboKind) this.comboNameText(this.player, fxDelay);
    if (comboKind) this.comboImpact(s.x, s.y, s.z, fxDelay, this.player);
    this.bounces = 0;
    this.ai.onPlayerHit(power || remate);
    // (cambio 928, usuario) el golpe del COMBO suena a 'disparo' en TODAS las pasivas (antes saque perfecto; FUERZA, el del remate)
    const comboSound = comboKind || (this.comboResponseSoundPending && !waitingForCombo) ? 'disparo' : undefined;
    if (!waitingForCombo) this.comboResponseSoundPending = false;
    this.hitFxAt(fxDelay, s.x, s.y, s.z, power, charged ? c : remate ? 1 : 0.15, this.infernoPending, this.infernoPending ? getProfile().inferno : power ? this.smashEl : undefined, comboSound ?? (remate && lobRemate && !power ? 'ball-saque-2' : undefined), charged && !power && c >= 0.995); // Combo: sonido de saque perfecto; REMATE: ball-saque-2
    if (charged && !power && c >= 0.995) {
      const pc = project(s.x, s.y, s.z);
      this.time.delayedCall(fxDelay, () => {
        shockFx(this, pc.sx, pc.sy, pc.s);
        sfx(this, 'electricidad', 0.8); // choque eléctrico del golpe cargado al 100 %
        this.maxContactFlash(pc.sx, pc.sy, pc.s);
      });
    }
    // estilo equipado: destello de su color en la raqueta (el clásico no añade nada)
    const look = this.look;
    if (!power && getProfile().style !== 'classic') {
      const p0 = project(s.x, s.y, s.z);
      this.time.delayedCall(fxDelay, () => {
        const ring = this.add.circle(p0.sx, p0.sy, 10 * p0.s, look.trail, 0).setStrokeStyle(5 * p0.s, look.trail, 0.9).setDepth(3499).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: ring, scale: 3.2, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      });
    }
    if (remate) {
      const [rx, ry, rz] = [s.x, s.y, s.z];
      this.time.delayedCall(fxDelay, () => {
        this.ball.setImpactTrail(0.9, 0xffffff);
        this.cameras.main.shake(rs?.perfect ? 260 : lobRemate ? 190 : 110, rs?.perfect ? 0.02 : lobRemate ? 0.013 : 0.007);
        if (rs?.perfect) {
          // SMASH!: el destello del remate potenciado y estela dorada
          const pp = project(s.x, s.y, s.z);
          superSmashFx(this, pp.sx, pp.sy);
          this.ball.setImpactTrail(1, 0xffd23f);
        }
        // (20-11-2026, usuario) remate normal o flojo (sin SMASH! ni globo): impacto de golpe contra la pelota
        if (!rs?.perfect && !power) this.simpleSmashImpact(rx, ry, rz, true); // (08-12-2026) el sprite del saque
        if (lobRemate) {
          // onda expansiva del remate: dos anillos aplastados (perspectiva) que se abren desde el impacto
          const p1 = project(s.x, s.y, s.z);
          for (const [d, col] of [[0, 0xffffff], [90, 0xffd23f]] as const) {
            const ring = this.add.ellipse(p1.sx, p1.sy, 40 * p1.s, 26 * p1.s).setStrokeStyle(7 * p1.s, col, 0.95).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            this.tweens.add({ targets: ring, scale: 7, alpha: { from: 0.95, to: 0 }, duration: 480, delay: d, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
          }
          const flash = this.add.circle(p1.sx, p1.sy, 34 * p1.s, 0xffffff, 0.85).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD);
          this.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 220, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
        }
      });
    }
    this.superFlight = superHit;
    if (superHit || rs?.perfect) this.diag?.log('super-smash', { super: !!superHit, perfect: !!rs?.perfect, power: !!power, lob: !!lobRemate }); // (02-12-2026) LOG: golpe del SUPER SMASH
    if (superHit) {
      // efectos propios del potenciado (además del fuego del SMASH), en el instante del impacto visual
      const p = project(s.x, s.y, s.z);
      this.time.delayedCall(fxDelay, () => {
        superSmashFx(this, p.sx, p.sy);
        this.ball.setImpactTrail(1, 0xffd23f);
      });
    }
  }

  /**
   * (20-11-2026, usuario) Impacto del REMATE normal (no SMASH!): destello blanco, anillo que se abre y rayos cortos desde la pelota.
   */
  /**
   * (02-12-2026, usuario) COMBO de FUERZA, durante la pausa: líneas de velocidad de cómic alrededor de la pantalla, CHISPAS y HUMO en los pies (el
   * humo va hacia ATRÁS, hacia su fondo) y un temblor leve. Sin los óvalos rojos de antes (usuario: "quítale esos 2 círculos rojos"). Devuelve la limpieza.
   */
  private strengthChargeFx(a: Actor, ms: number) {
    const col = 0xff4d5e;
    const f = project(a.x, a.y);
    const head = this.headPos(a);
    const h = Math.max(60, f.sy - head.y);
    const depth = f.sy + 6040;
    // hacia atrás en pantalla (hacia su fondo): el jugador mira a la red (+x), el rival a -x
    const back = project(a.x - a.dir * 60, a.y);
    const bx = (back.sx - f.sx) / 60;
    const by = (back.sy - f.sy) / 60;
    const W = this.scale.width;
    const H = this.scale.height;
    // (02-12-2026, usuario: "el borde rojo no me gustó; algo así alrededor de la pantalla") LÍNEAS DE VELOCIDAD de cómic: cuñas desde los
    // bordes hacia el centro, tramas de puntos en las esquinas y rayitos; se redibujan cada 80 ms (parpadean con energía)
    const edge = this.add.graphics().setScrollFactor(0).setDepth(5500);
    const drawLines = () => this.drawSpeedLines(edge, W, H);
    drawLines();
    const flicker = this.time.addEvent({ delay: 80, loop: true, callback: drawLines });
    // chispas en los pies: saltan hacia arriba y a los lados
    const sparks = this.time.addEvent({
      delay: 40,
      loop: true,
      callback: () => {
        for (let i = 0; i < 2; i++) {
          const p = this.add.circle(f.sx + rand(-h * 0.22, h * 0.22), f.sy - rand(0, 6), rand(1.5, 3), Phaser.Math.RND.pick([0xffffff, 0xffd23f, 0xff9a3a, col]), 1)
            .setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD).setData('starOf', a.ch); // (14-12-2026) fuera del panel de arriba del COMBO dividido
          this.tweens.add({ targets: p, x: p.x + rand(-h * 0.35, h * 0.35), y: p.y - rand(h * 0.15, h * 0.45), alpha: 0, scale: 0.3, duration: rand(220, 380), ease: 'Quad.easeOut', onComplete: () => p.destroy() });
        }
      },
    });
    // humo en los pies que se va hacia ATRÁS (gris, se agranda y se desvanece)
    const smoke = this.time.addEvent({
      delay: 70,
      loop: true,
      callback: () => {
        const r = rand(7, 12) * (h / 120);
        const q = this.add.circle(f.sx + rand(-h * 0.18, h * 0.18), f.sy - rand(0, 8), r, Phaser.Math.RND.pick([0xb9b2ad, 0xd8d2cc, 0x8e8782]), 0.55).setDepth(depth).setData('starOf', a.ch);
        const dist = rand(50, 90) * (h / 120);
        this.tweens.add({ targets: q, x: q.x + bx * dist + rand(-8, 8), y: q.y + by * dist - rand(4, 14), scale: rand(2, 2.8), alpha: 0, duration: rand(520, 760), ease: 'Sine.easeOut', onComplete: () => q.destroy() });
      },
    });
    this.dustFx(a.x, a.y);
    this.cameras.main.shake(ms, 0.0022);
    return () => {
      this.cameras.main.shakeEffect.reset(); // (usuario: la pantalla debe parar de temblar luego de golpear)
      sparks.remove();
      smoke.remove();
      flicker.remove();
      this.tweens.killTweensOf(edge);
      edge.destroy();
    };
  }
  /**
   * (02-12-2026, usuario: "la pelota no llegue al personaje, que quede un poco más adelante: al golpear avanza para pegarle") en la pausa de FUERZA la
   * pelota se queda STRENGTH_COMBO.step por delante (se lleva hacia atrás por su trayectoria); al golpear, el personaje da el paso hasta ella
   */
  private strengthBallAhead(a: Actor) {
    const s = this.ball.s;
    if (a.dir * s.vx >= -1) return;
    const t = Math.min(0.4, STRENGTH_COMBO.step / Math.abs(s.vx));
    s.x -= s.vx * t;
    s.y -= s.vy * t;
    s.z = Math.max(18, s.z - s.vz * t);
    this.ball.render(0);
  }
  /**
   * (02-12-2026, usuario: "con el frame 5 y 6 que avance y mantenga 1 s el frame 7 mientras avanza la pelota") COMBO de FUERZA: tras el contacto
   * da un paso hacia la red (cuadros 5-6) y se queda STRENGTH_COMBO.holdMs en el cuadro 7 (índice 6), quieto
   */
  private strengthFollow(a: Actor, fxDelay: number) {
    a.ch.holdFollowThrough(STRENGTH_COMBO.holdFrame, STRENGTH_COMBO.holdMs);
    const lock = (fxDelay + STRENGTH_COMBO.stepMs + STRENGTH_COMBO.holdMs) / 1000;
    a.stun = Math.max(a.stun, lock);
    a.softUntil = Math.max(a.softUntil ?? 0, this.time.now + lock * 1000 + 300); // sin estrellas de mareo
    if (a === this.player) stopMotion(this.motion);
    const to = a.dir > 0 ? clamp(a.x + STRENGTH_COMBO.step, P_X[0], P_X[1]) : clamp(a.x - STRENGTH_COMBO.step, B_X[0], B_X[1]);
    // (02-12-2026, usuario) el paso es HACIA la pelota (que quedó por delante): empieza con el golpe y llega en su contacto
    this.tweens.add({ targets: a, x: to, duration: Math.max(140, fxDelay + 60), ease: 'Quad.easeOut' });
    this.dustFx(a.x, a.y);
    this.time.delayedCall(fxDelay + STRENGTH_COMBO.stepMs + STRENGTH_COMBO.holdMs, () => {
      if (a.stun > 0 && a.stun <= 0.3) a.stun = 0;
    });
  }

  /**
   * (02-12-2026, usuario) líneas de velocidad estilo cómic (manga) alrededor de la pantalla: el centro queda libre (óvalo), cuñas oscuras finas
   * que apuntan al centro (algunas rojas), tramas de puntos en las esquinas y rayitos en zigzag cerca de los bordes. Aleatorio en cada dibujo.
   */
  private drawSpeedLines(g: Phaser.GameObjects.Graphics, W: number, H: number) {
    g.clear();
    const cx = W / 2;
    const cy = H / 2;
    const rx = W * 0.36;
    const ry = H * 0.33;
    const far = Math.hypot(W, H);
    const dark = 0x14080c;
    // cuñas
    for (let i = 0; i < 54; i++) {
      const a = (i / 54) * Math.PI * 2 + rand(-0.05, 0.05);
      const c = Math.cos(a), s = Math.sin(a);
      const tipK = rand(1.0, 1.5);
      const tx = cx + c * rx * tipK, ty = cy + s * ry * tipK;
      const w = rand(3, 16) * (i % 5 === 0 ? 2 : 1);
      const bx = cx + c * far, by = cy + s * far;
      const red = i % 7 === 3;
      g.fillStyle(red ? 0xff3a4a : dark, red ? 0.75 : 0.85);
      g.fillTriangle(tx, ty, bx - s * w, by + c * w, bx + s * w, by - c * w);
    }
    // tramas de puntos (dos esquinas opuestas, al azar)
    const corners = Math.random() < 0.5 ? [[0, H], [W, 0]] : [[0, 0], [W, H]];
    for (const [ox, oy] of corners) {
      const span = Math.min(W, H) * 0.42;
      for (let dx = 0; dx < span; dx += 12) {
        for (let dy = 0; dy < span; dy += 12) {
          const k = 1 - Math.hypot(dx, dy) / span;
          if (k <= 0) continue;
          const px = ox === 0 ? dx : W - dx;
          const py = oy === 0 ? dy : H - dy;
          g.fillStyle(dark, 0.6).fillCircle(px + ((dy / 12) % 2) * 6 * (ox === 0 ? 1 : -1), py, 4.6 * k);
        }
      }
    }
    // rayitos en zigzag cerca de los bordes, apuntando al centro
    for (let i = 0; i < 7; i++) {
      const a = rand(0, Math.PI * 2);
      const c = Math.cos(a), s = Math.sin(a);
      const r0 = rand(1.25, 1.55);
      const x0 = cx + c * rx * r0, y0 = cy + s * ry * r0;
      const len = rand(26, 46);
      const nx = -s, ny = c;
      const pts: Phaser.Math.Vector2[] = [];
      for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        const off = (k % 2 ? 1 : -1) * 6;
        pts.push(new Phaser.Math.Vector2(x0 - c * len * t + nx * off, y0 - s * len * t + ny * off));
      }
      g.lineStyle(4, dark, 0.85).strokePoints(pts);
      g.lineStyle(1.5, 0xff6a5a, 0.9).strokePoints(pts);
    }
  }

  /** (02-12-2026, usuario) COMBO de EFECTO: impacto de la raqueta en la pelota (destello, ondas verdes que giran y chispas en espiral) */
  private spinHitFx(x: number, y: number, z: number) {
    const col = passiveOf(getPlayer().equipped.skin)?.color ?? 0x5be37a;
    this.smashHitImpact(x, y, z, 11200);
    const p = project(x, y, z);
    const s = p.s;
    const ring = this.add.circle(p.sx, p.sy, 16 * s, col, 0).setStrokeStyle(6 * s, col, 1).setDepth(11201).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scale: 4.2, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2;
      const q = this.add.circle(p.sx, p.sy, rand(2, 4) * s, i % 2 ? 0xffffff : col, 1).setDepth(11202).setBlendMode(Phaser.BlendModes.ADD);
      const st = { k: 0 };
      this.tweens.add({
        targets: st,
        k: 1,
        duration: rand(360, 520),
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          const a = a0 + st.k * 2.4; // espiral
          const r = st.k * 70 * s;
          q.setPosition(p.sx + Math.cos(a) * r, p.sy + Math.sin(a) * r * 0.7).setAlpha(1 - st.k);
        },
        onComplete: () => q.destroy(),
      });
    }
    this.cameras.main.shake(120, 0.006);
  }

  /** (02-12-2026, usuario: "al darle le pega duro") COMBO de FUERZA al golpear: destello, ondas rojas, escombros, temblor fuerte y destello de pantalla */
  private strengthHitFx(x: number, y: number, z: number, vibratePlayer = true) {
    this.smashHitImpact(x, y, z, 11200);
    const p = project(x, y, z);
    const s = p.s;
    for (const [d, w] of [[0, 9], [90, 6]] as const) {
      const ring = this.add.circle(p.sx, p.sy, 18 * s, 0xff4d5e, 0).setStrokeStyle(w * s, 0xff4d5e, 1).setDepth(11201).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: ring, scale: 5.5, alpha: 0, delay: d, duration: 460, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    }
    for (let i = 0; i < 22; i++) {
      const ang = rand(0, Math.PI * 2);
      const q = this.add.circle(p.sx, p.sy, rand(2, 5) * s, Phaser.Math.RND.pick([0xff4d5e, 0xff9a3a, 0xffffff]), 1).setDepth(11202).setBlendMode(Phaser.BlendModes.ADD);
      const dist = rand(40, 110) * s;
      this.tweens.add({ targets: q, x: p.sx + Math.cos(ang) * dist, y: p.sy + Math.sin(ang) * dist, alpha: 0, scale: 0.3, duration: rand(300, 520), ease: 'Cubic.easeOut', onComplete: () => q.destroy() });
    }
    const W = this.scale.width;
    const H = this.scale.height;
    const flash = this.add.rectangle(W / 2, H / 2, W, H, 0xff6a5a, 0.28).setScrollFactor(0).setDepth(5500).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
    this.cameras.main.shake(200, 0.013);
    if (vibratePlayer) navigator.vibrate?.([50, 30, 90]);
  }

  /**
   * (08-12-2026, usuario) SMASH SIMPLE (remate sin el SUPER SMASH!): el sprite del saque (`up` = la pelota va hacia arriba de la pantalla: el
   * tuyo). Sin la hoja, el impacto de siempre (smashHitImpact).
   */
  private simpleSmashImpact(x: number, y: number, z: number, up: boolean) {
    const p = project(x, y, z);
    if (!playServeImpact(this, p.sx, p.sy, 0.9, p.s, up)) this.smashHitImpact(x, y, z);
  }

  /** (08-12-2026, usuario) SAQUE EXACTO (aviso rojo): partículas sobre el sprite del saque (fx/shotFx.ts playPowerServeFx). */
  private powerServeFx(x: number, y: number, z: number, up: boolean) {
    const p = project(x, y, z);
    playPowerServeFx(this, p.sx, p.sy, p.s, up, 3601 + this.fxBoostAt(x));
    if (up) this.cameras.main.shake(90, 0.004);
  }

  smashHitImpact(x: number, y: number, z: number, depth = 3500) {
    const p = project(x, y, z);
    const s = p.s;
    const flash = this.add.circle(p.sx, p.sy, 22 * s, 0xffffff, 0.95).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: flash, scale: 2.2, alpha: 0, duration: 180, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
    const ring = this.add.circle(p.sx, p.sy, 14 * s, 0xffffff, 0).setStrokeStyle(5 * s, 0xfff2c0, 0.95).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scale: 3.6, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    const g = this.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    const rays = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * Math.PI * 2 + rand(-0.2, 0.2), l: rand(26, 40) * s }));
    const st = { k: 0 };
    this.tweens.add({
      targets: st,
      k: 1,
      duration: 220,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        g.clear();
        for (const r of rays) {
          const r0 = 12 * s + r.l * st.k * 0.6;
          const r1 = 12 * s + r.l * (0.4 + st.k);
          g.lineStyle(3.5 * s * (1 - st.k) + 0.5, 0xffffff, 1 - st.k);
          g.lineBetween(p.sx + Math.cos(r.a) * r0, p.sy + Math.sin(r.a) * r0, p.sx + Math.cos(r.a) * r1, p.sy + Math.sin(r.a) * r1);
        }
      },
      onComplete: () => g.destroy(),
    });
  }

  /**
   * Aplica Perfect Timing al golpe ya decidido (no cambia el tipo de golpe ni el destino elegido):
   * velocidad × calidad (con tope y antiacumulación), red más justa en el PERFECTO y error en el bote
   * si fue TEMPRANO / TARDE. Ver TIMING en src/logic/PerfectTiming.ts.
   */
  private applyTiming(t: TimingResult, cls: ShotClass, kind: ShotKind, tx: number, ty: number, speed: number, margin: number, chargePart = 0, zonePrecision = 0) {
    const mods = timingMods(t.grade, cls, kind, t.deltaMs);
    mods.errLat *= 1 - zonePrecision;
    mods.errDep *= 1 - zonePrecision;
    const base = { tx, ty, speed, margin };
    speed = timedSpeed(speed, mods, SHOT_SPEED, cls, chargePart);
    margin = Math.max(4, margin * mods.marginMult);
    if (mods.errLat > 0 || mods.errDep > 0) {
      const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2; // ~ N(0,1)
      // acotado y dentro de la pista: el mal timing coloca peor (más corta / menos ángulo), no regala el punto
      ({ tx, ty } = applyError(tx, ty, mods, { netX: NET_X, right: COURT.right, top: COURT.top, bottom: COURT.bottom, halfW: HALF_W }, g));
    }
    if (devFlagOn('dev.timingDebug')) {
      const sb = this.ball.s;
      console.info(
        `[timing] ${t.grade} Δ=${t.deltaMs.toFixed(0)}ms clase=${cls} tipo=${kind} vel ${base.speed.toFixed(0)}→${speed.toFixed(0)} ` +
        `margen ${base.margin.toFixed(0)}→${margin.toFixed(0)} bote (${base.tx.toFixed(0)},${base.ty.toFixed(0)})→(${tx.toFixed(0)},${ty.toFixed(0)}) ` +
        `contacto z=${sb.z.toFixed(0)} dist=${this.reachDist(this.player, sb).toFixed(0)}`,
      );
    }
    return { tx, ty, speed, margin };
  }

  /** `ulti` = golpe de la ULTI del rival (tras su cinemática); `el` = su poder (la bola y los efectos). */
  /** ¿El BOT usará su ESPECIAL con la pelota que viene? Se decide UNA vez por pelota (con su probabilidad de siempre). */
  private botSmashRoll(): boolean {
    if (!this.botAbilityUnlocked('special')) return false;
    const key = `${this.score.gameIndex}-${this.score.points.join('-')}-${this.shotsThisPoint}`;
    if (this.botRollKey !== key) {
      this.botRollKey = key;
      this.botRollWant = this.brain.smashReady && Math.random() < this.brain.smashChance;
    }
    return this.botRollWant;
  }
  private botRollKey = '';
  private botRollWant = false;

  /** `forcePower` = llegó con el alcance extra del ESPECIAL: este golpe es su ESPECIAL. */
  botHit(ulti = false, el: InfernoElement = 'fire', forcePower = false) {
    if (this.duelDefend === 'bot') {
      this.duelDefend = null; // llegó al globo del duelo con su alcance normal
      this.releaseDuelActors();
    }
    if (!this.net) this.netEndBotFly(true); // golpea: su SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE (botFly) termina ya en el punto
    const s = this.ball.s;
    // a dónde y cómo devuelve: lo decide el cerebro; la física del golpe se aplica aquí como siempre
    // sin ESPECIAL en el resto del saque (serveLock: este golpe sería el 2º del punto)
    if (this.botMissAt) this.brain.forceOut = ++this.botHitsPoint >= this.botMissAt ? 1 : 0; // (26-11-2026) niveles 1-2: falla al 3.º-4.º
    let shot = this.brain.planShot(s, { playerX: this.player.x, playerY: this.player.y, botX: this.bot.x, botY: this.bot.y }, ulti,
      !this.tut.botSpecialForced() && (this.serveLock || !this.botAbilityUnlocked('special') || (this.rivalSpecialLimit && !ulti)), forcePower || this.tut.botSpecialForced(), !this.tut.botDropZeroOff() && !(this.tutorial && getPlayer().level < BOT_DROP0_LEVEL)); // (27-11-2026, usuario) nivel 6, P1: sin DROP SHOT 0 // (26-11-2026, usuario) el rival sin DROP SHOT 0 hasta después de enseñarlo
    // (03-12-2026, usuario) DROP SHOT 0 del rival solo con la carga COMPLETA, como el tuyo (1,1 s quieto cargando); si no, cortita normal
    if (shot.dropZero && this.rivalChargeT < 1.1 * 0.995) {
      const { dropZero: _dz, ...rest } = shot;
      shot = rest;
    }
    // (05-12-2026, usuario) BOT PRODUCCIÓN: con la carga COMPLETA tira el DROP SHOT 0 (BOT_PRODUCTION.dropZero), con su propia recarga
    if (this.botProd && !this.net) {
      const DZ = BOT_PRODUCTION.dropZero;
      if (!shot.dropZero && !ulti && !shot.power && !this.serveLock && this.rivalChargeT >= 1.1 * 0.995 && this.time.now >= this.botDropZeroAt && Math.random() < DZ.chance) {
        shot = {
          ...shot,
          tx: NET_X - (NET_X - COURT.left) * rand(0.1, 0.2),
          ty: LAT_C + (this.player.y > LAT_C ? -1 : 1) * rand(0.2, 0.7) * (HALF_W - 40), // al lado contrario al tuyo
          speed: SHOT_SPEED * 0.9,
          kind: 'drop',
          margin: 5,
          intent: 'drop',
          dropZero: true,
        };
      }
      if (shot.dropZero) this.botDropZeroAt = this.time.now + DZ.cooldownS * 1000;
    }
    // (25-11-2026, usuario) nivel 3, P3: el ESPECIAL del rival SIEMPRE (el cerebro lo negaba sin la habilidad cargada o con mal contacto)
    if (this.tut.botSpecialForced() && !shot.power) {
      shot = {
        ...shot,
        tx: NET_X - (NET_X - COURT.left) * rand(0.7, 0.85),
        ty: this.player.y > LAT_C ? COURT.top + rand(25, 60) : COURT.bottom - rand(25, 60), // lejos de ti
        speed: SHOT_SPEED * SMASH_SPEED_MULT,
        kind: 'normal',
        margin: 6,
        intent: 'deep',
        power: true,
      };
    }
    if (this.doubles && shot.power) this.rivalSpecialUsed = true;
    // ESPECIAL del BOT: la misma cinemática que el tuyo (pantalla oscura y foco en él, partido congelado); el golpe sale
    // al terminar, una sola vez. Su clip arranca ya en la preparación (la segunda llamada a swing no lo reinicia).
    // (19-11-2026) también en el ANFITRIÓN del 2v2 online: avisa al invitado ('smash-cine' con el actor) y los dos teléfonos la ven a la vez
    if (shot.power && !ulti && (!this.net || this.net2host) && smashCineEnabled() && !this.cineLock && this.phase === 'rally') {
      const over = false; // ESPECIAL del BOT: golpe fuerte de derecha / revés, como el tuyo
      const lead = this.bot.ch.swing(true, over, over, false, true, false, true);
      const windup = this.bot.ch.specialCineWindup();
      if (this.net2host) {
        const tag = this.net2Tag(this.bot);
        if (tag) this.net?.sendAction('smash-cine', { x: this.bot.x, y: this.bot.y, overhead: false, ms: SMASH_CINE.hitAtMs, element: this.botKit.smash, alternateForehand: !!windup, ...tag });
      }
      this.cine.start({
        profile: smashCine(this.botKit.smash),
        freeze: this.doubles ? this.freezeSprites() : [...spritesIn(this.bot.ch), ...spritesIn(this.player.ch)],
        executor: spritesIn(this.bot.ch),
        leadMs: Math.min(lead, 150),
        windup,
        focus: () => this.cineFocus(this.bot),
        onHit: () => {
          if (this.phase === 'rally' && this.lastHitter !== 'bot') this.applyBotShot(shot, ulti, el);
        },
      });
      return;
    }
    this.applyBotShot(shot, ulti, el);
  }

  /** Aplica el golpe del BOT ya decidido (física, poder, efectos y textos). */
  applyBotShot(shot: ReturnType<BotBrain['planShot']>, ulti: boolean, el: InfernoElement, comboRelease?: { target?: PrecisionTarget }) {
    if (this.comboPause) return;
    const bot = this.bot;
    const s = this.ball.s;
    // (25-11-2026, usuario) nivel 2, P3: devuelve tu saque con un golpe NORMAL hacia ti (sin globo, cortita ni poder) y luego sube a la red
    const lobFeed = !comboRelease && this.tut.guidedLobInPlay();
    if (lobFeed) shot = this.tut.guidedFeedShot(shot); // (paso 6, B3) puntos guiados: el golpe del rival lo pone el guion
    const power = !!shot.power;
    const readyCombo = !ulti && !power ? this.readyBotCombo(bot) : undefined;
    if (readyCombo && !comboRelease && !lobFeed) {
      this.rivalSpinAim = readyCombo === 'spin' && bot === this.bot ? this.rivalSpinTarget(shot) : null; // (cambio 940) la curva de su pausa
      if (this.startBotCombo(bot, readyCombo, (target) => this.asBot(bot, () => this.applyBotShot(shot, ulti, el, { target })))) return;
      this.rivalSpinAim = null;
    }
    const botCombo = comboRelease ? readyCombo : undefined;
    if (botCombo) shot = this.releaseBotCombo(bot, botCombo, shot, comboRelease?.target);
    // lo que devuelve venía cargado al máximo (lo tiraste tú): retrocede un poco; el bot no carga, así que no empuja a nadie
    const pushed = this.maxPushOn === 'bot';
    this.maxPushOn = null;
    if (pushed && !power) this.maxPush(this.bot);
    // (29-11-2026, usuario) ZONA: lo que devuelve venía de ti EN ZONA → arrastrado 1 s; y si él está EN ZONA, su golpe (salvo cortita y poderes) te arrastrará a ti
    const zonePushed = this.zonePushOn === 'bot';
    const zonePushLong = zonePushed && this.zonePushLong;
    const zonePushDistance = zonePushed ? this.zonePushDistance : 1;
    const zonePushComboMs = zonePushed ? this.zonePushComboMs : null;
    this.zonePushLong = false;
    this.zonePushDistance = 1;
    this.zonePushComboMs = null;
    this.zonePushOn = !this.net && !this.doubles && this.zone.active('bot') && shot.kind !== 'drop' && !power && !ulti ? 'player' : null;
    const showZonePush = zonePushed && !power && this.tut.zonePushLesson();
    // (cambio 920) con TU COMBO, el tiempo que dio la figura (zonePush suma extraMs a ZONE_PUSH_MS: puede ser negativo)
    const pushExtra = zonePushComboMs !== null ? zonePushComboMs - ZONE_PUSH_MS : zonePushLong ? STRENGTH_COMBO.pushExtraMs : 0;
    if (zonePushed && !power && !ulti && !showZonePush) this.zonePush(this.bot, false, pushExtra, false, zonePushDistance, zonePushComboMs === null && !zonePushLong ? 'player' : undefined);
    // SMASH del rival: golpe fuerte (remate si la pelota viene alta) y bola de fuego
    // ESPECIAL del rival: golpe fuerte de derecha / revés (sin el remate con salto), igual que el tuyo
    // (la ULTI del rival conserva el remate por arriba si la pelota viene alta)
    const ultiOver = ulti && this.ball.s.z > OVERHEAD_Z;
    const botComboStroke = !!botCombo && botCombo !== 'agility';
    const botAgilityCombo = botCombo === 'agility';
    const fxDelay = botAgilityCombo
      ? (this.bot.ch.releaseComboAgility() ? 0 : this.bot.ch.swing())
      : this.bot.ch.swing(power, power && ultiOver, power && ultiOver, false, false, botComboStroke, power && !ulti);
    if (showZonePush) this.tut.onZonePushLesson(fxDelay); // (paso 6, B3) nivel 8, P1: la pausa del empujón de la ZONA
    if (power && !ulti) this.bot.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS); // (21-11-2026, usuario) ESPECIAL del rival: 0,8 s en el cuadro 8
    s.z = Math.max(s.z, 22);
    let shotSpeed = shot.speed * (this.zone.active('bot') && shot.kind !== 'lob' && shot.kind !== 'drop' ? ZONE.shotMult * this.zoneStatMultiplier('bot', 'strength') : 1);
    if (this.zone.active('player')) shotSpeed *= 1 - zoneStatPercent(this.zoneLevels.player.resistance);
    shotSpeed *= this.rallyRushK(shot.kind); // (30-11-2026) cuenta de la DESCONCENTRACIÓN: al doble (bot y rivales bot del 2v2)
    if (botCombo === 'strength' && !this.net && !this.doubles) {
      this.zonePushOn = 'player';
      this.zonePushLong = true;
    }
    const margin = shot.margin;
    aimShot(s, shot.tx, shot.ty, shotSpeed, margin, shot.kind === 'lob' ? BOT_LOB_MAX_STRETCH : Infinity);
    // (15-11-2026) golpes del bot que NO son globo: sin arcos altos (desde el fondo salían pelotas de ~240 de alto que se iban
    // por arriba de la pantalla y parecían globos). Se aplanan como los tuyos (DIRECT.apex), con más velocidad.
    if (!botCombo && shot.kind !== 'lob' && !power) {
      const apex = () => s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);
      aimShot(s, shot.tx, shot.ty, shotSpeed, margin, BOT_LOB_MAX_STRETCH);
      // un poco más rápido hasta que la altura máxima baje del tope (como mucho BOT_FLAT.maxSpeed: no lo vuelve imposible)
      for (let sp = shotSpeed; apex() > BOT_FLAT.apex && sp < shotSpeed * BOT_FLAT.maxSpeed;) {
        sp = Math.min(shotSpeed * BOT_FLAT.maxSpeed, sp * 1.06);
        aimShot(s, shot.tx, shot.ty, sp, margin, BOT_LOB_MAX_STRETCH);
      }
    }
    if (botCombo === 'strength') this.flattenShot(s, shot.tx, shot.ty, shotSpeed, margin);
    if (botCombo === 'spin') applyComboSpin(s, { x: shot.tx, y: shot.ty }, COMBO.effectiveness(0));
    if ((botCombo || power) && shot.kind !== 'lob' && shot.kind !== 'drop') this.oneBounce(s, shot.tx); // (usuario) un solo bote, también el rival
    if (shot.dropZero && !power) {
      // DROP SHOT 0 del rival: efecto hacia atrás (Ball.stepBall) y bote muerto; aviso sobre él
      s.damp = 0.12;
      s.fric = 0.4;
      s.back = 1;
      this.time.delayedCall(fxDelay, () => {
        const hb = this.headPos(this.bot);
        this.popText(hb.x, hb.y - 10, '¡DROP SHOT 0!', '#ffb3c0', 34);
      });
    }
    if (power && !ulti) this.setSmashFlight(this.botKit.smash); // ESPECIAL del BOT según su personaje (Mai = hielo, Nxo = fuego)
    this.ball.setPower(power);
    this.ball.setKind(shot.kind);
    if (botCombo) this.botComboContact(bot, botCombo, fxDelay);
    this.recordHit('bot', this.brain.dashBall, undefined, ulti);
    this.comboCharge(bot, power || ulti ? 'ability' : this.brain.dashBall ? 'defensive' : shot.dropZero ? 'dropZero' : 'normal');
    this.bounces = 0;
    if (this.net2host) {
      this.netHit = { overhead: ultiOver, special: ultiOver, defensive: this.brain.dashBall, combo: !!botCombo };
      this.netHitPending = true;
      this.netHitA = this.rivalActors.indexOf(this.bot) + 1;
    }
    this.brain.onShot(shot); // se recoloca según su golpe (recuperación táctica)
    // (27-11-2026, usuario) su impacto en la pelota se nota según la fuerza del golpe (antes siempre el más suave)
    const botLv = power ? 0.15 : clamp(0.25 + (shotSpeed / SHOT_SPEED - 0.8) * 0.6, 0.2, 0.75);
    this.hitFxAt(fxDelay, s.x, s.y, s.z, power, botLv, ulti, ulti ? el : power ? this.botKit.smash : undefined, botCombo ? 'disparo' : undefined, !!shot.dropZero && !power); // (cambio 928) COMBO del bot: disparo
    const h = this.headPos(this.bot);
    if (ulti) {
      // ULTI: esfera de fuego en vuelo, explosión, sacudida y sonido (los mismos que cuando la lanza el jugador)
      this.infernoFlight = true;
      this.infernoBounced = false;
      this.infernoEl = el;
      this.fire.setElement(el);
      const b = project(s.x, s.y, s.z);
      infernoImpactFx(this, b.sx, b.sy, b.s, el);
      infernoShake(this);
      infernoSound.impact(this, this.infernoEl);
      this.ball.quietFx = true;
      // (sin texto: la ULTI ya se anuncia con la mirada)
    } else if (power) this.popText(h.x, h.y - 10, 'ESPECIAL', '#ffb347', 28);
  }

  /**
   * Efecto de golpe sincronizado con el frame de impacto de la raqueta. La física ya se aplicó;
   * el destello, las partículas y la estela salen cuando la raqueta "toca" la pelota (en el punto de contacto).
   */
  hitFxAt(delayMs: number, bx: number, by: number, bz: number, power: boolean, level = 0.15, silent = false, el?: FxElement, snd?: string, chargePerfect = false) {
    this.hitDbg?.hit(delayMs, bx, by, bz, this.ball.s.vx); // (diagnóstico dev.hitDebug)
    // (25-11-2026, P5) el que saltó a la pelota en ESTE frame llega con el dibujo justo en el frame de impacto de su raqueta
    for (const a of this.everyone()) {
      const v = a?.snapVis;
      if (v && v.t0 === this.time.now) v.ms = clamp(delayMs, SNAP_VIS_MIN_MS, SNAP_VIS_MAX_MS);
    }
    this.ball.holdVisual(delayMs, bx, by, bz); // (03-12-2026) sin ancla a la raqueta: la pelota no se corre de su camino
    if (delayMs <= 0) this.hitFx(bx, by, bz, power, level, silent, el, snd, chargePerfect);
    else this.time.delayedCall(delayMs, () => this.hitFx(bx, by, bz, power, level, silent, el, snd, chargePerfect));
  }

  // ---------------------------------------------------------------- efectos
  /**
   * Efecto del golpe sobre la pelota. `level` es la potencia real (0..1) y elige el tramo
   * (suave / medio / fuerte / máximo) del destello, las ondas y la estela. Con SMASH sale el fuego de siempre; con
   * INFERNO (`el`), el anillo, las chispas y el destello van con los colores de su poder (INFERNO_LOOK).
   */
  /** (cambio 825) profundidad extra del impacto: la de quien golpea en ese lado de la red (depthBoost 6000 = sobre el oscurecido del tutorial) */
  private fxBoostAt(bx: number): number {
    const side = bx < NET_X ? [this.player, this.ally] : [this.bot, ...this.rivalActors];
    return Math.max(0, ...side.map((a) => a?.depthBoost ?? 0));
  }

  hitFx(bx: number, by: number, bz: number, power: boolean, level = 0.15, silent = false, el?: FxElement, snd?: string, chargePerfect = false) {
    // (cambio 825, usuario) en el tutorial el impacto va a la altura de QUIEN GOLPEA: iluminado (sobre el oscurecido) si él lo está, opacado si no
    const boost = this.fxBoostAt(bx);
    if (!power && this.time.now < this.defensiveFxUntil) {
      this.defensiveFxUntil = 0;
      const dp = project(bx, by, bz);
      // (cambio 878, usuario) el centro del impacto en la RAQUETA (frame del golpe), no en el centro del personaje: se sube DEF_FX_LIFT
      // (en pantalla, con la perspectiva: el del rival, lejos, sube menos)
      const lift = DEF_FX_LIFT * (dp.s / 1.45);
      defensiveImpactFx(this, dp.sx, dp.sy - lift, dp.s, 11250 + boost); // (defensivo-impact) golpe del DEFENSIVO
    }
    const ulti = power && silent; // (ulti-impact) la ULTI llega con silent (su sonido va aparte); se mira antes de que el DRAGÓN lo cambie
    // (20-11-2026, usuario) golpe del ESPECIAL DRAGÓN (legendaria): ulti-fuego recortado como en la ULTI (usuario, bot y rival online)
    // (10-12-2026, usuario) LAVA suena igual que DRAGÓN (ulti-fuego) y KRAKEN con el de la ULTI de hielo (ulti-hielo)
    const ultiSnd = power ? specialUltiSound(el) : '';
    if (!silent && !snd && ultiSnd && playUltiFile(this, ultiSnd)) silent = true;
    if (!silent) {
      // (18-11-2026, usuario) golpe del ESPECIAL de SOMBRA o de LUZ: especial-sombra-luz (la ULTI llega silenciosa: no entra aquí)
      const own = snd ?? (power && (el === 'shadow' || el === 'light') ? 'especial-sombra-luz' : undefined);
      const fallback = power ? 'especial' : 'golpe-fuerte';
      const key = own && this.cache.audio.exists(own) ? own : fallback;
      if (this.cache.audio.exists(key)) this.sound.play(key, { volume: power ? 1 : 0.75, seek: SFX_SEEK[key] ?? 0 }); // sin el silencio inicial del archivo
    }
    const p = project(bx, by, bz);
    const x = p.sx;
    const y = p.sy;
    if (chargePerfect && !power) playChargePerfectImpact(this, x, y, p.s, 3502 + boost);
    if (!power) racketSwingFx(this, x, y, p.s, bx < NET_X ? 1 : -1, 3500 + boost);
    if (power) {
      if ((el === 'kraken' || el === 'dragon' || el === 'lava' || el === 'pixel' || el === 'paint' || el === 'prism' || el === 'comet') && smashStrikeFx(this, el, x, y, p.s, 3500 + boost)) {
        this.cameras.main.shake(90, 0.005);
        return;
      }
      const C = hitLookOf(el);
      // (ulti-impact) la ULTI: su propio sprite, más grande, con más temblor y destello
      if (ulti && ultiImpactFx(this, el, x, y, p.s, 3502 + boost)) {
        this.cameras.main.shake(260, 0.02);
        this.cameras.main.flash(180, C.flash[0], C.flash[1], C.flash[2]);
        return;
      }
      // (especial-impact) sprite del color del poder; sin la hoja, el aro y las estrellas de siempre
      if (specialImpactFx(this, el, x, y, p.s, 3501 + boost)) {
        this.cameras.main.shake(160, 0.012);
        this.cameras.main.flash(120, C.flash[0], C.flash[1], C.flash[2]);
        return;
      }
      // (02-12-2026, rendimiento) aro y estrellas cacheados (imágenes) en vez de formas nuevas en cada golpe con poder
      const ring = shapeRing(this, x, y, 14, 8, C.ring).setDepth(3500 + boost);
      this.tweens.add({ targets: ring, scale: ring.scale * 4, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = rand(30, 90);
        const st = shapeStar(this, x, y, 4, 3, 8, C.star).setDepth(3500 + boost);
        this.tweens.add({ targets: st, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, angle: 180, duration: 320, onComplete: () => st.destroy() });
      }
      this.cameras.main.shake(160, 0.012);
      this.cameras.main.flash(120, C.flash[0], C.flash[1], C.flash[2]);
      return;
    }
    // (08-12-2026, usuario) SAQUE (el golpe con this.serving: tuyo, del bot y del rival online): su propia hoja; el tuyo va hacia arriba
    if (this.serving && playServeImpact(this, x, y, level, p.s, this.lastHitter === 'player', 1, 3601 + boost)) {
      const t = tierOf(level);
      this.ball.setImpactTrail(TIER_TRAIL[t].boost, TIER_TRAIL[t].color);
      return;
    }
    const tier = playImpact(this, x, y, level, p.s, 3601 + boost); // (08-12-2026) p.s: el del rival, más chico (lejos)
    this.ball.setImpactTrail(TIER_TRAIL[tier].boost, TIER_TRAIL[tier].color);
  }
  private bounceFx(x: number, y: number) {
    const p = project(x, y);
    if (this.ball.power && !this.infernoFlight && !this.smashImpactBounced) {
      this.smashImpactBounced = true;
      if (smashBounceImpactFx(this, this.smashFlightEl, p.sx, p.sy, p.s, 1)) return;
    }
    // marca del bote en el suelo: sombra oscura del tamaño de la pelota que se queda donde tocó y se va ~1 s
    // después de que la pelota se levanta (dibujada bajo los personajes y la pelota, sobre la cancha)
    const mark = this.add.ellipse(p.sx, p.sy, 22 * p.s, 9 * p.s, 0x000000, 0.42).setDepth(1);
    this.tweens.add({ targets: mark, alpha: 0, scaleX: 1.15, delay: 1000, duration: 350, ease: 'Quad.easeIn', onComplete: () => mark.destroy() });
    if (bounceImpactFx(this, p.sx, p.sy, p.s)) return; // (rebote-suelo) sprite; sin la hoja, el aro de siempre
    const e = this.add.ellipse(p.sx, p.sy, 20 * p.s, 8 * p.s, 0xffffff, 0.5).setDepth(1);
    this.tweens.add({ targets: e, scaleX: 2.6, scaleY: 2.6, alpha: 0, duration: 300, onComplete: () => e.destroy() });
  }

  private outMark(x: number, y: number) {
    const p = project(x, y);
    const g = this.add.graphics({ x: p.sx, y: p.sy }).setDepth(1).setScale(p.s);
    g.lineStyle(7, C.outline).lineBetween(-12, -6, 12, 6).lineBetween(-12, 6, 12, -6);
    g.lineStyle(4, 0xff4f5e).lineBetween(-12, -6, 12, 6).lineBetween(-12, 6, 12, -6);
    this.tweens.add({ targets: g, alpha: 0, delay: 900, duration: 300, onComplete: () => g.destroy() });
  }

  // ---------------------------------------------------------------- update
  /** Vector de entrada en pantalla: x = derecha, y = abajo. */
  inputVector(): Phaser.Math.Vector2 {
    if (this.tut.controlsBlocked()) return new Phaser.Math.Vector2();
    if (this.autoPlay) return this.autoMoveVector();
    // (02-12-2026, usuario) nivel 9, P1: desde el anuncio del COMBO hasta tu golpe con él, sin moverte (ni con el joystick ya apretado ni con
    // el teclado: el candado del joystick solo frena el toque nuevo). Antes, al apagarse el AUTO (estirada de AGILIDAD) te podías mover
    if (this.tut.inputFrozen()) return new Phaser.Math.Vector2(0, 0); // (27-11-2026, usuario) nivel 6, P3: quieto con el reloj de la raqueta // (25-11-2026) nivel 2: quieto hasta el DEFENSIVO; nivel 3, P3: quieto ante el ESPECIAL
    return this.manualInputVector();
  }

  private manualInputVector(): Phaser.Math.Vector2 {
    const v = this.joy.value.clone();
    const k = this.keys;
    if (k && v.lengthSq() === 0) {
      v.x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      v.y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
      if (v.lengthSq() > 1) v.normalize();
    }
    return v;
  }

  /** Dirección para el golpe: joystick actual, o la última en los últimos 250 ms. */
  private shotDir(): Phaser.Math.Vector2 {
    if (this.autoPlay) return this.autoAim.clone(); // AUTO: dirección de golpe propia (no la de su movimiento)
    const v = this.inputVector();
    if (v.lengthSq() > 0.09) return v;
    if (this.time.now - this.lastDirAt < 250) return this.lastDir.clone();
    return new Phaser.Math.Vector2();
  }

  /**
   * Lado de una CORTITA o un GLOBO en DIAGONAL: joystick abajo/arriba + a un lado (|x| ≥ DIAG_X) = -1 izquierda / +1
   * derecha; recto = 0.
   */
  private shotSide(d = this.shotDir()): -1 | 0 | 1 {
    return Math.abs(d.x) >= DIAG_X ? (d.x < 0 ? -1 : 1) : 0;
  }

  /** Lateral (-1..1) del bote de una cortita / globo: en diagonal, claramente a ese lado; recto, cerca del centro. */
  private diagLat(d: Phaser.Math.Vector2): number {
    const side = this.shotSide(d);
    return side !== 0 ? side * rand(0.65, 0.92) : d.x * 0.6 + rand(-0.2, 0.2);
  }

  /** abajo = corta, arriba = globo, izquierda/derecha = a esa esquina, neutro = normal. */
  shotFromJoystick(d = this.shotDir()): 'drop' | 'lob' | 'left' | 'right' | 'normal' {
    if (d.lengthSq() < 0.09) return 'normal';
    if (Math.abs(d.y) >= Math.abs(d.x)) {
      // (14-11-2026) venir CORRIENDO hacia la red (o hacia atrás) con el joystick mantenido no es pedir un globo / cortita:
      // si arriba / abajo lleva más de SHOT_HOLD_MS apretado sin cargar, el golpe sale normal. El globo y la cortita se
      // piden con un toque al golpear (o apuntando mientras se carga)
      if (!this.autoPlay && !this.charging && this.vertDir !== 0 && this.time.now - this.vertSince > SHOT_HOLD_MS) return 'normal';
      return d.y > 0 ? 'drop' : 'lob';
    }
    return d.x < 0 ? 'left' : 'right';
  }

  /** Raqueta del lado de la pelota (derecha/revés) cuando viene hacia el personaje. */
  private updateFacing(a: Actor) {
    const s = this.ball.s;
    const coming = a.dir > 0 ? s.vx < 0 : s.vx > 0;
    if (this.phase === 'rally' && coming && Math.abs(s.y - a.y) > 14) a.ch.facing = s.y > a.y ? 1 : -1;
  }

  /**
   * DESTELLO del BOT (kit de Mai, ai/botKit.ts): en vez del sprint del DASH desaparece con la estela del destello y
   * reaparece en el punto que predijo su IA. Breve (BLINK.fast*) porque mientras no se ve no puede golpear (inReach).
   */
  /** (23-11-2026) `bt` / `target` / `xr`: también lo usa el ALIADO bot del 2v2 (su zona es P_X) */
  private botBlink(bt: Actor = this.bot, target: { x: number; y: number } = this.ai.target, xr: number[] = B_X) {
    const from = { x: bt.x, y: bt.y };
    const wide = bt.dir < 0 ? BOT_WIDE_RUN : 0;
    const tx = clamp(target.x, xr[0], bt.dir < 0 ? this.rivalWallLimit() : xr[1]);
    const ty = clamp(target.y, Y_MIN - wide, Y_MAX + wide);
    const a = project(from.x, from.y);
    const b = project(tx, ty);
    const k = a.s * VIEW.CHAR_K;
    this.dashFx.burst(a.sx, a.sy, k, bt.ch.depth, 0x45d9ff);
    sfx(this, 'dash-destello');
    if (Math.hypot(tx - from.x, ty - from.y) > 40) {
      for (let i = 0; i < 3; i++) {
        const f = (i + 1) / 4;
        bt.x = from.x + (tx - from.x) * f;
        bt.y = from.y + (ty - from.y) * f;
        this.renderActorPose(bt); // la sombra copia la pose en esa posición
        this.dashFx.ghost(bt.ch, i, bt.ch.depth);
      }
      bt.x = from.x;
      bt.y = from.y;
      this.renderActorPose(bt);
    }
    this.dashFx.streak(a.sx, a.sy - 70 * k, b.sx, b.sy - 70 * k, k, bt.ch.depth);
    this.portalFx(from.x, from.y, 0x45d9ff, 0xd9f7ff);
    const h = this.headPos(bt);
    this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26); // el rival: solo el tipo de habilidad
    // (20-11-2026) 2v2 online (host): el invitado ve el DESTELLO de este bot (antes solo lo veía aparecer en otro sitio)
    this.sendBotDefensive(bt, { kind: 'blink', x: from.x, y: from.y, tx, ty, out: BLINK.fastOut * 1000, in: BLINK.fastIn * 1000, delay: 0 });
    bt.vanished = true;
    this.tweens.add({
      targets: bt,
      warp: 0,
      duration: BLINK.fastOut * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        bt.x = tx;
        bt.y = ty;
        this.portalFx(tx, ty, 0x45d9ff, 0xd9f7ff);
        this.tweens.add({ targets: bt, warp: 1, duration: BLINK.fastIn * 1000, ease: 'Back.easeOut', onComplete: () => (bt.vanished = false) });
      },
    });
  }

  /**
   * SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE del BOT (kit variado, ai/botKit.ts): en vez del sprint del DASH va al punto
   * que predijo su IA con el mismo recorrido y efectos que se ven del rival online (netBotFly / netBotFlyTick / netEndBotFly).
   * La duración sale de la distancia, dentro del rango de cada poder (logic/DefensiveMoves.ts), y es corta para llegar a tiempo.
   */
  /** duración (s) del recorrido de SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE del bot: sale de la distancia, dentro del rango de cada poder */
  private botFlyDur(kind: 'shadow' | 'jump' | 'flip' | 'skate', from: { x: number; y: number }, to: { x: number; y: number }) {
    const range = kind === 'shadow' ? [SHADOW.runMin, SHADOW.runMax] : kind === 'jump' ? [JUMP.airMin, JUMP.airMax] : kind === 'flip' ? [FLIP.airMin, FLIP.airMax] : [SKATE.minT, SKATE.maxT];
    return clamp(Math.hypot(to.x - from.x, to.y - from.y) / 1100, range[0], range[0] + (range[1] - range[0]) * 0.4);
  }

  /**
   * (09-12-2026, usuario) s que tarda el DEFENSIVO del bot (su kit) en llevarlo de `from` a `to`: BotBrain lo usa para no gastarlo en una pelota
   * a la que no llega. DESTELLO: lo que tarda en desaparecer (reaparece ya en el punto); SOMBRA / SALTO / VOLTERETA / PATINAJE: su recorrido; DASH: el sprint.
   */
  private botDefensiveEta(from: { x: number; y: number }, to: { x: number; y: number }) {
    const dk = this.botKit.defensive;
    if (dk === 'blink') return BLINK.fastOut;
    if (dk === 'shadow' || dk === 'jump' || dk === 'flip' || dk === 'skate') return this.botFlyDur(dk, from, to);
    return this.brain.sprintEta(from, to);
  }

  /** (23-11-2026) `bt` / `target` / `xr`: también lo usa el ALIADO bot del 2v2 (su zona es P_X y su clon de SOMBRA va de espaldas) */
  private botFly(kind: 'shadow' | 'jump' | 'flip' | 'skate', bt: Actor = this.bot, target: { x: number; y: number } = this.ai.target, xr: number[] = B_X) {
    const from = { x: bt.x, y: bt.y };
    const wide = bt.dir < 0 ? BOT_WIDE_RUN : 0;
    const to = { x: clamp(target.x, xr[0], bt.dir < 0 ? this.rivalWallLimit() : xr[1]), y: clamp(target.y, Y_MIN - wide, Y_MAX + wide) };
    const dur = this.botFlyDur(kind, from, to);
    this.netEndBotFly(false);
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    const fly: NonNullable<MatchScene['netBotFly']> = { kind, from, to, t: 0, dur, ghosts: 0, puff: { t: 0 }, actor: bt };
    const h = this.headPos(bt);
    const p = project(bt.x, bt.y);
    if (kind === 'shadow') {
      const clone = bt === this.ally
        ? new Character(this, 0, 0, playerLook(this.skinOf(bt)), 'back', { inMatch: true })
        : new Character(this, 0, 0, bt === this.bot ? this.rivalLk() : lookForSkin(this.skinOf(bt), 'front', getProfile().skin), 'front', { inMatch: true }); // (06-12-2026) 2v2: el clon del 2.º rival con SU personaje
      for (const sp of spritesIn(clone)) sp.setTint(SHADOW.tint);
      clone.setAlpha(SHADOW.alpha);
      clone.setSprint(true, to.y - from.y);
      fly.clone = clone;
      this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
      sfx(this, 'dash-shadow');
    } else if (kind === 'skate') {
      bt.ch.setSprint(true, Math.sign(to.y - from.y) || 1);
      fly.trail = this.newIceTrail();
      fly.trail.add(from.x, from.y);
      this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
      sfx(this, 'dash-destello', 0.7);
    } else {
      this.dustFx(bt.x, bt.y);
      this.takeoffSquash(bt);
      if (kind === 'jump') this.jumpTakeoffFx(bt.x, bt.y);
      sfx(this, 'dash-jump');
    }
    this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26); // el rival: solo el tipo de habilidad
    this.sendBotDefensive(bt, { kind, x: from.x, y: from.y, tx: to.x, ty: to.y, ms: dur * 1000 }); // (20-11-2026) 2v2 online: el invitado lo ve
    this.netBotFly = fly;
    this.netBotFlyTick(0);
  }

  /**
   * (20-11-2026, log AWS) 2v2 ONLINE, host: avisa al invitado del DEFENSIVO de uno de sus bots (con `a` = el bot), con los mismos datos que
   * manda un humano; el invitado lo muestra con net2Defensive / net2Dash (su recorrido llega por los estados). En el 1v1 o contra bots, nada.
   */
  private sendBotDefensive(bt: Actor, d: Record<string, string | number>, kind: 'defensive' | 'sprint-start' | 'sprint-end' = 'defensive') {
    if (!this.net2host) return;
    const tag = this.net2Tag(bt);
    if (!tag?.a) return;
    this.net?.sendAction(kind, { ...d, ...tag } as ActionMsg['data']);
  }

  /**
   * CARGA del BOT (solo visual): quieto esperando una pelota tuya que ya viene hacia su lado, muestra la pose y el
   * efecto de carga de su personaje (Mai = tulipán, Nxo = fuego), igual que se ve al rival en red. No cambia su golpe.
   */
  private botChargeTick(dt: number, moving: boolean) {
    const bt = this.bot;
    const s = this.ball.s;
    // (10-12-2026) En los tutoriales iniciales el rival todavía no enseña CARGANDO GOLPE.
    // La carga visual empieza desde el nivel 3.
    // sin carga durante su DASH (sprint y frenada): la pose de carga cortaba la animación
    // (25-11-2026, usuario) nivel 1: mientras retiene la pelota esperando a que llegues al cuadro, sigue en la pose de carga
    const chargePoseWait = this.tut.botChargePose();
    if (this.tutorial && getPlayer().level < 3) {
      // (cambio 822) sin el efecto de CARGANDO GOLPE (rivalChargeT 0), pero en la pausa del nivel 1 sí la POSE de carga del sprite
      this.rivalChargeT = 0;
      bt.ch.setCharging(chargePoseWait);
      this.rivalChargeFx(dt);
      return;
    }
    // (02-12-2026, usuario: "hace tantas veces el cargando golpe, parece spam") antes se encendía cada vez que quedaba quieto y se apagaba al
    // moverse: acomodándose a pasitos (p. ej. nivel 9, guiado por steerBotToBall) parpadeaba. Ahora UNA carga por pelota: empieza tras
    // 0,2 s quieto; si se mueve más de 0,15 s mientras carga, la suelta y ya no vuelve a cargar con esa pelota
    // (usuario: "el rival en el círculo del SUPER SMASH suena a cargando") bajo un globo alto espera para rematar: sin carga (ni su sonido)
    const apex = s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);
    const eligible = this.phase === 'rally' && this.lastHitter === 'player' && s.vx > 0 && s.x > NET_X - 80 && bt.stun <= 0 && !bt.vanished && !bt.ch.dashing && !bt.remateLanding && apex < 230;
    const key = `${this.score.played}-${this.shotsThisPoint}`;
    if (key !== this.botChargeKey) {
      this.botChargeKey = key;
      this.botChargeUsed = false;
      this.botChargeStill = 0;
      this.botChargeMove = 0;
    }
    let on = false;
    if (chargePoseWait) on = true;
    else if (eligible && !this.botChargeUsed) {
      const charging = this.rivalChargeT > 0;
      if (moving) {
        this.botChargeStill = 0;
        this.botChargeMove += dt;
        if (charging && this.botChargeMove > 0.15) this.botChargeUsed = true; // se movió: suelta la carga (y no vuelve con esta pelota)
        else on = charging;
      } else {
        this.botChargeMove = 0;
        this.botChargeStill += dt;
        on = charging || this.botChargeStill >= 0.2;
      }
    }
    if (on) this.rivalChargeT += dt;
    else this.rivalChargeT = 0;
    bt.ch.setCharging(on);
    this.rivalChargeFx(dt);
  }
  /** (02-12-2026) carga visual del bot: una por pelota (clave del golpe), tiempo quieto antes de empezar y tiempo moviéndose mientras carga */
  private botChargeKey = '';
  private botChargeUsed = false;
  private botChargeStill = 0;
  private botChargeMove = 0;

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

  private actorPoseBoost(a: Actor) {
    const active = a === this.player ? this.aura.active : a === this.bot && !!this.botAura?.active;
    return active ? 1.1 + Math.sin(this.time.now / 70) * 0.015 : 1;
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
  private petCelebrateMatch(win: boolean) {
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
    const shW = bodyH * 0.4 * (1 - 0.25 * salto);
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
  private rallyRushK(kind?: string) {
    if (kind === 'lob' || kind === 'drop') return 1;
    const r = this.rallyRemaining;
    return this.phase === 'rally' && !this.serving && r !== null && r > 0 ? RALLY_LIMIT.rushK : 1;
  }

  private resetRallyClock() {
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
  private showWinGoal() {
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
  private tutNetGuard(v: Who) {
    return (
      v === 'bot' && this.tutorial && !this.doubles && getPlayer().level < TUTORIAL_DUEL_LEVEL &&
      this.player.x >= NET_ZONE_X && !this.ball.power && !this.tut.scriptedPoint() && !this.doingGuidePoint()
    );
  }
  /** ¿punto guiado o de ejercicio? (paso 6, B2) con guía lo responde el director; sin guía, el ejercicio del tutorial por nivel */
  private doingGuidePoint() {
    return this.tut.guidedPoint() ?? this.lessonPractice();
  }

  /**
   * (25-11-2026, usuario) niveles guiados (nivel 2, P1 y P3): el bot va a donde irá TU pelota (se pone a su lado y detrás de ella, como
   * corriendo a buscarla) para devolver la MISMA pelota. true = ya le llegó (golpea ahora).
   */
  steerBotToBall() {
    const bt = this.bot;
    const s = this.ball.s;
    // (25-11-2026, usuario) sin saltos raros: se queda a su profundidad y va en línea recta (a su velocidad) al lado por donde le
    // llegará TU pelota tras su bote; ese punto se calcula una vez por golpe (simulando la pelota)
    if (!this.botRunTo || this.botRunTo.vx !== s.vx) this.botRunTo = { ...this.predictBotMeet(), vx: s.vx, at: this.time.now };
    const dt = this.game.loop.delta / 1000;
    const dx = this.botRunTo.x - bt.x;
    const dy = this.botRunTo.y - bt.y;
    const d = Math.hypot(dx, dy);
    // llega ANTES que la pelota: al menos a su velocidad, o más rápido si hace falta
    const left = Math.max(0.12, this.botRunTo.t - (this.time.now - this.botRunTo.at) / 1000 - 0.08);
    const step = Math.min(d, Math.max(this.ai.speed * 1.4, d / left) * dt);
    if (d > 0.5) {
      bt.x += (dx / d) * step;
      bt.y += (dy / d) * step;
    }
    // corre de verdad (animación): el movimiento del bot lo toma de aquí mientras el guion lo lleva (update)
    this.botRun = { on: d > 2, dirX: Math.sign(dy) };
    // golpea con la pelota A SU LADO (no a dos metros): junto a su raqueta y en lo más cerca; si ya se le pasa, golpea igual
    if (this.serving) return false;
    // (26-11-2026, usuario) tu pelota ya botó 2 veces en su campo (saque directo muy rápido): igual va a ELLA y la devuelve (nunca otra de la nada)
    if (this.tut.ballLate()) return this.reachDist(bt, s) <= HIT_RANGE;
    return s.vx > 0 && s.z <= HIT_MAX_Z * 1.4 && ((this.reachDist(bt, s) <= HIT_RANGE * 0.6 && this.atContact(bt, s)) || s.x >= bt.x + 20);
  }
  /** a dónde va el bot por la pelota en curso, en cuánto llega la pelota (s) y el vx con que se calculó (otro golpe = otro cálculo) */
  private botRunTo: { x: number; y: number; t: number; vx: number; at: number } | null = null;
  /**
   * Dónde estará tu pelota cuando, ya botada, llegue a la profundidad del bot (simulación con la física real). (25-11-2026, usuario) si la
   * pelota es CORTA (no llegaría a su profundidad antes del 2.º bote), el bot SUBE a buscarla: el punto es donde, tras el bote, baja a
   * altura de golpe (antes se quedaba atrás, no llegaba y salía otra pelota de la nada).
   */
  private predictBotMeet() {
    const bt = this.bot;
    const p: BallState = { ...this.ball.s };
    let bounced = !this.serving && this.bounces > 0;
    let last = { x: p.x, y: p.y };
    let t = 0;
    for (let i = 0; i < 480; i++) {
      if (stepBall(p, 1 / 120) === 'bounce') bounced = true;
      t += 1 / 120;
      last = { x: p.x, y: p.y };
      if (bounced && (p.x >= bt.x - 45 || (p.vz < 0 && p.z <= HIT_MAX_Z))) break;
    }
    return { x: clamp(last.x + 30, NET_X + 70, COURT.right + 160), y: clamp(last.y, COURT.top - 30, COURT.bottom + 30), t };
  }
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
  /** saque del rival; (25-11-2026, usuario) nivel 3, P3: normal y limpio (le pega en lo más alto del lanzamiento) para que lo respondas */
  private planBotServe() {
    // (02-12-2026, usuario) sin DOBLE FALTA del rival: como mucho 1 FALTA por partido, solo en el 1.er servicio y pocas veces (BOT_SERVE.faultChance)
    this.botServeFaultPlanned =
      this.faults === 0 && !this.doingGuidePoint() && this.botServeFaults < BOT_SERVE.maxFaultsPerMatch && Math.random() < BOT_SERVE.faultChance;
    const plan = this.serveAI.plan(this.faults, this.ai.d, true);
    if (this.guide !== 'l3' || this.score.played !== 2) return plan;
    return { ...plan, kind: 'normal' as const, pressAt: Math.max(0, SERVE.tossVz / GRAVITY - this.bot.ch.serveContactDelay()) };
  }
  guidedServeRestHeld = false;
  /** (30-11-2026, usuario) nivel 8, P2 (DESCONCENTRACIÓN): ningún aviso lateral (velocidad del saque, let, al aire…): solo la cuenta del peloteo */
  private noSideNotices() {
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
  private comboSpinSide: -1 | 0 | 1 = 0;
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
  private feedLessonBall() {
    this.serving = false;
    this.serveCtl.startRally();
    this.bounces = 0;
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
  private lessonPlayerHit(power: boolean) {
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
  private backcourtSmashK() {
    return 1 - 0.3 * clamp((NET_X - this.player.x) / (NET_X - COURT.left), 0, 1);
  }

  private guideTargetY(side: number) {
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
      (this.dashHit !== null && !this.dashHit.sprint) || // DASH de teletransporte: se queda en el punto hasta devolver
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
    const maxSp = PLAYER_SPEED * (1 + this.passiveAgility) * (positioning ? SERVE.positionSpeed : 1) * (this.zone.active('player') ? ZONE.speedMult : 1) * this.evPlayerLava(dt); // (08-12-2026) EVENTOS: la lava frena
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
        noAbilities: this.serveLock || !!bt.racket || !!bt.remateLanding || !this.botAbilityUnlocked('defensive') || this.tut.botAbilitiesOff() || this.lessonPractice(),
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
        else if (dk === 'shadow' || dk === 'jump' || dk === 'flip' || dk === 'skate') this.botFly(dk, bt, target);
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
    if (!this.ball.power) this.superFlight = false;
    // (el INFERNO DRIVE no echa humo: su rastro es de fuego)
    this.smoke.update(dt, this.ball.s, this.ball.power && !this.infernoFlight, this.superFlight, this.ball.sprite.visible);
    this.elementFx.update(dt, this.ball.s, this.ball.power && !this.infernoFlight, this.superFlight, this.ball.sprite.visible);
    this.dropZeroFx.update(dt, this.ball.s, !!this.ball.s.back, this.ball.sprite.visible);
    // INFERNO DRIVE: pelota envuelta en llamas mientras dure su trayectoria
    if (!this.ball.power) this.infernoFlight = false;
    this.ball.quietFx = this.infernoFlight;
    this.fire.update(this.ball.s, this.infernoFlight, this.ball.sprite.visible);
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

  // ================================================================ REMATE del globo (cámara lenta + apuntado + aro)
  /**
   * ¿Empieza el REMATE? Globo del rival que cae dentro de la cancha, tú dentro de su círculo, la pelota ya bajando y a
   * la altura de inicio (REMATE.startZ). No con el ESPECIAL / la ULTI armados (esos tienen su propio remate).
   */
  canStartRemate(s: BallState) {
    const st = this.lob.state;
    const pl = this.player;
    return (
      !(this.tutorial && getPlayer().level < PLAYER_REMATE_LEVEL) && // (27-11-2026, usuario) tutorial: tu SMASH del círculo, desde el nivel 5
      // (02-12-2026) guía del círculo (nivel 5 P2/P3, nivel 6): el salto NO empieza antes de la pausa CORRE AL CÍRCULO ni durante ella
      !this.tut.remateJumpHeld() &&
      !this.ball.power &&
      !this.smashArmed &&
      !this.inferno.armed &&
      st.active &&
      st.receiver === 'player' &&
      st.inCourt &&
      // (09-12-2026, usuario) corriendo: algo dentro del círculo (no al pisar el borde); quieto: con los pies dentro del círculo dibujado
      this.lob.contains(pl.x, pl.y, this.autoPlay || this.inputVector().length() > 0.2 ? LOB_SMASH.jumpRadiusK : 1) &&
      !this.lobTaken(pl) && // (03-12-2026) 2v2: tu compañero llegó antes al círculo
      !this.remateWhiffed &&
      !pl.racket &&
      !pl.ch.pickingUp &&
      s.vz < 0 &&
      s.z <= REMATE.startZ &&
      s.z > REMATE.contactZ &&
      pl.stun <= 0 &&
      !pl.vanished &&
      !this.dashRun &&
      !this.cineLock
    );
  }

  /**
   * Empieza el REMATE: el personaje salta, el partido va en cámara lenta y un aro se cierra sobre la pelota hasta la
   * altura de contacto. Con el joystick se elige uno de los 4 cuadros del rival (izquierda / derecha × cuadro de saque /
   * fondo). Tocar golpea: justo al cerrarse el aro = SMASH! (más fuerte); si no, va donde apuntaste. Si no tocas, golpea
   * solo al pasarse el aro.
   */
  startRemate() {
    const s = this.ball.s;
    this.stopCharge();
    stopMotion(this.motion);
    this.player.snapVis = undefined;
    // (09-12-2026, usuario: "desde atrás salta demasiado y termina muy arriba") desde el fondo el contacto es MÁS BAJO: el salto (lift hasta la raqueta en
    // la pelota) pierde hasta un 20 % en la línea de fondo, nada en la red. La pelota se golpea un poco más tarde, ya más abajo
    const backK = clamp((NET_X - this.player.x) / (NET_X - COURT.left), 0, 1);
    const cut = REMATE_BACK_JUMP_CUT * backK * this.remateContactPose({ x: s.x, y: s.y, z: REMATE.contactZ }).lift;
    const contactZ = Math.max(REMATE.contactZ * 0.6, REMATE.contactZ - cut);
    // tiempo de juego hasta que la pelota baja a la altura de contacto: z + vz·t − g·t²/2 = contactZ
    const dz = Math.max(0, s.z - contactZ);
    const gv = s.g ?? GRAVITY;
    const flight = clamp((s.vz + Math.sqrt(s.vz * s.vz + 2 * gv * dz)) / gv, 0.12, 0.8);
    const T = flight / REMATE.contactAt;
    // en red el rival ve la misma cámara lenta (acción 'remate-start'), sin acercamiento de cámara
    const slow = T / REMATE.realS;
    this.setSlowMo(slow);
    // la velocidad de las animaciones es global (todas las escenas): si se sale del partido a mitad, se restaura
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.setSlowMo(1));
    this.remateCine = {
      t: 0,
      T,
      x0: this.player.x,
      y0: this.player.y,
      contact: {
        x: s.x + s.vx * flight,
        y: s.y + s.vy * flight + 0.5 * (s.ay ?? 0) * flight * flight,
        z: Math.max(22, s.z + s.vz * flight - 0.5 * gv * flight * flight),
      },
      aim: { col: this.bot.y > LAT_C ? -1 : 1, row: 'deep' },
      g: this.add.graphics().setDepth(0.8),
      ring: this.add.graphics().setDepth(4000),
    };
    // (06-12-2026) cz = altura de la pelota en el contacto: el rival sube hasta ella y deja ahí la pelota (netRemoteRemate)
    this.net?.sendAction('remate-start', { slow, t: T, cz: Math.round(this.remateCine.contact.z) });
    this.remateRescueStart(T);
    this.diag?.log('remate-start', { who: 'player', T: Math.round(T * 1000), slow: Math.round(slow * 100) / 100, ball: `${Math.round(this.ball.s.x)},${Math.round(this.ball.s.y)},${Math.round(this.ball.s.z)}` }); // (02-12-2026) LOG: SUPER SMASH (salto del círculo)
    // (04-12-2026, usuario) en el círculo, antes de saltar: cuadro 1 y luego 2 (tickRemate); al despegar, el 3 (remateHold)
    this.endRemateFall();
    this.rematePoseAt = 0;
    if (!this.player.ch.rematePose(0)) this.player.ch.remateHold(); // sin hoja especial: raqueta arriba, congelada hasta el golpe
    navigator.vibrate?.(30);
  }

  /**
   * (05-12-2026, usuario) REMATE_RESCUE: tu SUPER SMASH empieza con el rival aturdido y sin raqueta (tu ULTI). Su aturdido se acorta para que
   * llegue JUSTO a la raqueta y al DEFENSIVO contra el SMASH! perfecto: llegada = salto (T) + vuelo a su fondo a la velocidad del SMASH!.
   * Rematando cerca de la red el vuelo es corto: sale del aturdido ya y como mucho alcanza a recogerla. Solo contra bots (en red manda su teléfono).
   */
  private remateRescueStart(T: number) {
    this.remateRescue = null;
    const bt = this.bot;
    const r = bt.racket;
    const c = this.remateCine?.contact;
    if (this.net || !r || !c || bt.stun <= 0 || bt.launched || bt.vanished || this.tutorial) return;
    const arrive = T + Math.max(0, bt.x - c.x) / (SHOT_SPEED * REMATE.speed.perfect);
    const fetch = Math.hypot(r.x - bt.x, r.y - bt.y) / Math.max(1, this.ai.speed);
    const stun = Math.max(0, arrive - fetch - REMATE_RESCUE.pickS - REMATE_RESCUE.defS);
    this.remateRescue = bt;
    if (stun >= bt.stun) return;
    bt.stun = stun;
    // la pose de aturdido termina con él (el reloj del juego va en cámara lenta: time.delayedCall también)
    const end = () => {
      if (this.sys.isActive() && bt.stun <= 0 && !bt.launched) bt.ch.endStun();
    };
    if (stun <= 0) end();
    else this.time.delayedCall(stun * 1000 + 20, end);
    this.diag?.log('remate-rescue', { arrive: Math.round(arrive * 1000), fetch: Math.round(fetch * 1000), stun: Math.round(stun * 1000) });
  }

  /** (05-12-2026, usuario) STUN_RESCUE: empieza el SUPER SMASH del rival y estás aturdido: sales del aturdido justo antes de su golpe (T = su salto). */
  private stunRescueStart(T: number, contactX = this.bot.x) {
    const pl = this.player;
    if (this.doubles || this.tutorial || pl.launched || pl.vanished) return;
    if (pl.racket) this.remateRescue = pl; // la recoge al vuelo (recoverRacket), sin agacharse: también si ya salió del aturdido
    if (pl.stun <= 0) return;
    // (10-12-2026, usuario: "el rival alcanza a responder el SUPER SMASH y nosotros no alcanzamos ni a agarrar la raqueta") SIN RAQUETA (su ULTI): lo
    // mismo que el bot (REMATE_RESCUE), con margen de reacción: sales del aturdido a tiempo para ir por ella, la recoges al vuelo y usas el DEFENSIVO.
    // Antes seguías los 1,5 s del aturdido + la carrera + el clip de agacharte (~0,6 s) y el SMASH ya había pasado.
    let stun = Math.max(0, T - STUN_RESCUE.leadS);
    const r = pl.racket;
    if (r) {
      const arrive = T + Math.max(0, contactX - pl.x) / (SHOT_SPEED * REMATE.speed.perfect);
      const fetch = Math.max(0, Math.hypot(r.x - pl.x, r.y - pl.y) - RACKET_LOSS.pickR) / PLAYER_SPEED;
      stun = Math.max(0, arrive - fetch - PLAYER_RACKET_RESCUE.reactS - PLAYER_RACKET_RESCUE.defS);
    }
    if (stun >= pl.stun) return;
    pl.stun = stun;
    // fin del aturdido: pose, estrellas y niebla (la niebla va en tiempo real y si no seguiría hasta sus 2 s)
    const end = () => {
      if (!this.sys.isActive() || pl.stun > 0 || pl.launched) return;
      pl.ch.endStun();
      this.playerDizzy = false;
      this.stunFog.clear();
      pl.powerStunUntil = Math.min(pl.powerStunUntil ?? 0, this.time.now); // su mascota deja de estar sorprendida
    };
    if (stun <= 0) end();
    else this.time.delayedCall(stun * 1000 + 20, end);
    this.diag?.log('stun-rescue', { T: Math.round(T * 1000), stun: Math.round(stun * 1000), racket: r ? 1 : 0 });
  }

  /**
   * El ESPECIAL corta el REMATE (solo con el rival sin raqueta): fin de la cámara lenta y del aro, baja del salto rápido
   * y vuelve a moverse; este globo ya no vuelve a empezar remate. El golpe lo da el ESPECIAL cuando la pelota llegue.
   */
  private cancelRemateForSmash() {
    this.diag?.log('remate-cancel', { who: 'player', why: 'special' }); // (02-12-2026) LOG: el ESPECIAL cortó el SUPER SMASH
    this.endRemate();
    this.remateWhiffed = true; // no vuelve a saltar con este globo
    this.net?.sendAction('remate-end', { grade: 'cancel' }); // el rival sale de su cámara lenta (sin '¡MUY PRONTO!': no es golpe al aire)
    const pl = this.player;
    pl.ch.releaseRemate();
    this.tweens.killTweensOf(pl);
    this.tweens.add({ targets: pl, lift: 0, duration: 160, ease: 'Quad.easeIn' });
    const h = this.headPos(pl);
    this.popText(h.x, h.y - 10, '¡ESPECIAL!', '#ffd23f', 30);
  }

  /** Cámara lenta del partido (física, animaciones, tweens y temporizadores). 1 = normal. */
  setSlowMo(k: number) {
    this.slowMo = k;
    this.tweens.timeScale = k;
    this.anims.globalTimeScale = k;
    this.time.timeScale = k;
  }

  private remateRise(progress: number, takeoffFrame = 2) {
    const q = clamp((progress - REMATE_PREP) / (REMATE.contactAt - REMATE_PREP), 0, 1);
    const pose = progress < REMATE_PREP / 2 ? 0 : progress < REMATE_PREP ? 1 : q < 0.88 ? takeoffFrame : 3;
    return { q, pose };
  }

  /** Cada fotograma del REMATE: salto, colocarse bajo la pelota, apuntado, aro y golpe automático si se pasa. */
  private tickRemate(dt: number) {
    const r = this.remateCine;
    if (!r) return;
    if (this.tut.remateRingClock(r)) {
      // (paso 6, B2) nivel 5: el aro se cierra con el reloj de la guía
    } else {
      r.t += dt;
    }
    const p = r.t / r.T;
    const pl = this.player;
    // (04-12-2026, usuario) SUPER SMASH: en el círculo cuadros 1 y 2 (se agacha); al despegar el 3 y sube hasta que la raqueta del
    // cuadro 5 (el del golpe) quede a la altura de contacto de la pelota. El joystick NO lo mueve (solo apunta): se coloca solo
    // bajo donde va a estar la pelota al golpearla
    const { q, pose } = this.remateRise(p);
    if (pose !== this.rematePoseAt) {
      this.rematePoseAt = pose;
      pl.ch.rematePose(pose);
      if (pose === 2) {
        defFx.superSmashTakeoff(this, pl.x, pl.y, pl.ch.depth);
      }
    }
    const c = this.remateContactPose(r.contact);
    pl.lift = c.lift * Math.sin((q * Math.PI) / 2);
    const k = 1 - Math.pow(1 - q, 2);
    pl.x = clamp(r.x0 + (c.x - r.x0) * k, P_X[0], P_X[1]);
    pl.y = clamp(r.y0 + (c.y - r.y0) * k, Y_MIN, Y_MAX);
    const d = this.inputVector();
    // apuntado (se queda con la última dirección): lado con izquierda / derecha, fondo con arriba, saque con abajo
    if (Math.abs(d.x) > 0.3) r.aim.col = d.x < 0 ? -1 : 1;
    if (Math.abs(d.y) > 0.35) r.aim.row = d.y > 0 ? 'short' : 'deep';
    // (26-11-2026, usuario) nivel 5 guiado: con el aro CERRADO se para todo (reloj e instrucción); luego tocas = SMASH
    // (26-11-2026, usuario) desde el 60 % del aro: todo en pausa y el aro se sigue cerrando DESPACIO (2 s, el reloj) hasta cerrarse
    if (this.tut.remateRingHold(r, p)) return; // (paso 6, B2) nivel 5: con el aro casi cerrado se para todo (lo lleva la guía)
    this.drawRemateAim(r);
    this.drawRemateRing(r.ring, p);
    if ((r.tapAt !== undefined && p >= 1) || p >= 1 + REMATE.lateMax) this.remateHit();
  }

  /** Centro del cuadro elegido en el campo rival. */
  remateTarget(aim: { col: -1 | 1; row: 'short' | 'deep' }) {
    const sl = (COURT.right - NET_X) * 0.538; // fondo de los cuadros de saque (como computeServeBox)
    const x = aim.row === 'short' ? NET_X + sl / 2 : NET_X + sl + (COURT.right - NET_X - sl) / 2;
    const y = aim.col < 0 ? (COURT.top + LAT_C) / 2 : (LAT_C + COURT.bottom) / 2;
    return { x, y };
  }

  /** Los 4 cuadros del rival (los de saque y los del fondo) con el elegido resaltado y su punto de bote. */
  drawRemateAim(r: NonNullable<typeof this.remateCine>) {
    const g = r.g.clear();
    const sl = (COURT.right - NET_X) * 0.538;
    const xs = { short: [NET_X, NET_X + sl], deep: [NET_X + sl, COURT.right] } as const;
    const ys = { [-1]: [COURT.top, LAT_C], [1]: [LAT_C, COURT.bottom] } as Record<-1 | 1, [number, number]>;
    const quad = (row: 'short' | 'deep', col: -1 | 1) => {
      const [x0, x1] = xs[row];
      const [y0, y1] = ys[col];
      return [this.P(x0, y0), this.P(x0, y1), this.P(x1, y1), this.P(x1, y0)];
    };
    for (const row of ['short', 'deep'] as const) {
      for (const col of [-1, 1] as const) {
        const on = row === r.aim.row && col === r.aim.col;
        const pts = quad(row, col);
        if (on) g.fillStyle(0xffd23f, 0.35).fillPoints(pts, true);
        g.lineStyle(on ? 4 : 2, on ? 0xffd23f : 0xffffff, on ? 0.95 : 0.4).strokePoints(pts, true);
      }
    }
    // (sin el aro del punto de bote: basta el cuadro resaltado, como en el saque)
  }

  /** Aro que se cierra sobre la pelota (p = 1: cerrado, el momento del SMASH!); pasado, se encoge y se apaga. */
  drawRemateRing(g: Phaser.GameObjects.Graphics, p: number) {
    const s = this.ball.s;
    const bp = project(s.x, s.y, s.z);
    const rb = 18 * bp.s;
    const R0 = 130 * bp.s;
    const perfect = Math.abs(p - 1) <= REMATE.perfect;
    const late = p > 1 + REMATE.perfect;
    const rad = p <= 1 ? rb + (R0 - rb) * (1 - p) : rb * Math.max(0, 1 - (p - 1) / REMATE.lateMax);
    g.clear();
    g.lineStyle(Math.max(2, 3 * bp.s), 0xffffff, 0.45).strokeCircle(bp.sx, bp.sy, rb);
    g.lineStyle(Math.max(3, (perfect ? 8 : 5) * bp.s), perfect ? 0xffd23f : late ? 0xff7a85 : 0xffffff, late ? 0.6 : 1).strokeCircle(bp.sx, bp.sy, rad);
    if (perfect) g.fillStyle(0xffd23f, 0.25).fillCircle(bp.sx, bp.sy, rb * 1.4);
  }

  /** Golpe del REMATE (toque o automático): SMASH! si el aro está cerrado, si no al cuadro elegido. */
  remateHit() {
    const r = this.remateCine;
    if (!r) return;
    const progress = r.t / r.T;
    const p = r.tapAt ?? progress;
    if (p >= REMATE.whiff && progress < 1) {
      r.tapAt ??= p;
      return;
    }
    const grade: 'perfect' | 'early' | 'late' = Math.abs(p - 1) <= REMATE.perfect ? 'perfect' : p < 1 ? 'early' : 'late';
    const target = this.remateTarget(r.aim);
    this.endRemate();
    // antes del golpe: el rival vuelve a velocidad normal y luego recibe el golpe (con la nota, para el SMASH! / ¡AL AIRE!)
    this.net?.sendAction('remate-end', { grade: p < REMATE.whiff ? 'whiff' : grade });
    this.diag?.log('remate-hit', { who: 'player', grade: p < REMATE.whiff ? 'whiff' : grade, p: Math.round(p * 100) / 100, ball: `${Math.round(this.ball.s.x)},${Math.round(this.ball.s.y)},${Math.round(this.ball.s.z)}`, to: `${Math.round(target.x)},${Math.round(target.y)}` }); // (02-12-2026) LOG
    if (p < REMATE.whiff) {
      // demasiado pronto: golpe AL AIRE. Hace el gesto pero no le pega; la pelota sigue en juego a velocidad normal y
      // el jugador cae y se recupera un instante (poco margen para responderla)
      this.remateWhiffed = true;
      this.remateRecover = REMATE.whiffRecover;
      this.remateWhiffBlock = true; // no se le pega hasta que bote: hay que ir a buscarla
      // (sin red) la pelota pasa de largo y cae algo más atrás, dentro de la cancha. En red la pelota es del rival
      // (su teléfono la simula): no se toca
      if (!this.net) {
        const s = this.ball.s;
        const gv = s.g ?? GRAVITY;
        const tg = (s.vz + Math.sqrt(s.vz * s.vz + 2 * gv * Math.max(0, s.z))) / gv;
        if (tg > 0.05) {
          const land = s.x + s.vx * tg;
          const back = Math.max(COURT.left + 15, land - REMATE.whiffBack);
          s.vx += (back - land) / tg;
        }
      }
      this.player.ch.swing(true, true, true);
      this.tweens.add({ targets: this.player, lift: 0, duration: 260, ease: 'Quad.easeIn' });
      const h = this.headPos(this.player);
      this.popText(h.x, h.y - 20, '¡MUY PRONTO!', '#ff9aa3', 32);
      return;
    }
    // fuera del punto exacto: cuanto más lejos del cierre, más suave (hasta un 25 % menos que su velocidad base)
    const miss = Math.max(0, Math.abs(p - 1) - REMATE.perfect);
    const soften = grade === 'perfect' ? 1 : clamp(1 - miss * 0.8, 0.75, 1) * this.backcourtSmashK(); // (09-12-2026, usuario) el SMASH normal desde el fondo no sale tan fuerte (hasta un 30 % menos)
    // dónde se ve la pelota al golpear (para el aro que se abre)
    const b0 = project(this.ball.s.x, this.ball.s.y, this.ball.s.z);
    this.remateShot = { tx: target.x, ty: target.y, speed: SHOT_SPEED * REMATE.speed[grade] * soften, perfect: grade === 'perfect' };
    const pl = this.player;
    const contact = this.remateContactPose(this.ball.s);
    Object.assign(pl, contact);
    this.tweens.killTweensOf(pl);
    const fall = { t: 0, lift: contact.lift, falling: false };
    this.remateFall = fall;
    const beginFall = () => { if (this.remateFall === fall) fall.falling = true; };
    // El golpe físico sale en el mismo update que muestra el cuadro 5.
    const played = pl.ch.remateStrike(beginFall) !== undefined;
    this.playerHit(true, played);
    this.remateShot = null;
    if (!played) {
      pl.ch.holdFollowThrough(REMATE_FALL_FRAME);
      this.time.delayedCall(pl.ch.msToImpact() + 160, beginFall);
    }
    if (grade === 'perfect') {
      const h = this.aboveHeadPos(this.player);
      this.popText(h.x, h.y, 'SUPER SMASH!', '#ffd23f', 44); // (26-11-2026, usuario) nivel 5: un solo texto
      navigator.vibrate?.([30, 30, 80]);
    } else {
      // no acertó el cierre: el aro se abre y se apaga (no hubo SMASH!)
      const open = this.add.circle(b0.sx, b0.sy, 26 * b0.s, 0x000000, 0).setStrokeStyle(Math.max(3, 5 * b0.s), p < 1 ? 0xffffff : 0xff7a85, 0.9).setDepth(4000);
      this.tweens.add({ targets: open, scale: 2.6, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => open.destroy() });
    }
  }

  /** Termina la cámara lenta y quita el apuntado y el aro (golpe, fin del punto). */
  private endRemate() {
    const r = this.remateCine;
    if (!r) return;
    this.remateCine = null;
    r.g.destroy();
    r.ring.destroy();
    if (r.label?.active) {
      this.tweens.killTweensOf(r.label);
      r.label.destroy();
    }
    this.setSlowMo(1);
  }

  /** Coloca los pies a partir del centro del cordaje del cuadro 5 y de la pelota proyectada. */
  private remateContactPose(ball: Pick<BallState, 'x' | 'y' | 'z'>) {
    const x = clamp(ball.x, P_X[0], P_X[1]);
    const ground = project(x, LAT_C);
    const target = project(ball.x, ball.y, ball.z);
    const racket = this.player.ch.smashRacketContact();
    const scale = ground.s * VIEW.CHAR_K * this.actorPoseBoost(this.player);
    return {
      x,
      y: LAT_C + (target.sx - ground.sx - racket.dx * scale) / (ground.s * VIEW.LAT_K),
      lift: Math.max(0, (ground.sy - target.sy - racket.z * scale) / (ground.s * VIEW.Z_K)),
    };
  }

  /**
   * (04-12-2026, usuario) SUPER SMASH tras el golpe: quieto en el aire hasta el impacto (la raqueta del cuadro 5 en la pelota), luego
   * cae despacio en el cuadro 7 hacia donde apunte el joystick; al tocar el suelo suelta el cuadro 8 y el golpe termina.
   */
  private tickRemateFall(dt: number) {
    const f = this.remateFall;
    if (!f?.falling) return;
    const pl = this.player;
    f.t += dt;
    if (f.rise && f.t < 0) {
      pl.lift = f.lift * Math.sin((1 + f.t / f.rise) * Math.PI / 2);
      return;
    }
    const k = Math.min(1, f.t / REMATE_FALL_S);
    pl.lift = f.lift * (1 - k * k);
    const d = this.inputVector();
    const sp = PLAYER_SPEED * REMATE_FALL_DRIFT;
    pl.x = clamp(pl.x - d.y * sp * dt, P_X[0], P_X[1]);
    pl.y = clamp(pl.y + d.x * sp * dt, Y_MIN, Y_MAX);
    if (k >= 1) {
      this.endRemateFall();
      if (f.onLanded) this.time.delayedCall(100, f.onLanded);
    }
  }

  /** Termina la caída del SUPER SMASH: en el suelo, el golpe sigue al cuadro 8 y termina. */
  private endRemateFall() {
    if (!this.remateFall) return;
    this.remateFall = null;
    this.player.lift = 0;
    this.player.ch.releaseFollowThrough();
  }

  private aerialDefensiveSwing(a: Actor, z: number) {
    this.tweens.killTweensOf(a);
    a.squat = undefined;
    a.snapVis = undefined;
    a.spin = undefined;
    a.warp = 1;
    a.ch.setSprint(false);
    a.ch.setMoving(false, 0);
    a.ch.setCharging(false);
    const racketHeight = 125; // altura de la raqueta del smash simple en unidades de cancha
    const lift = clamp(z - racketHeight, 18, DEFENSIVE_AIR_MAX_Z - racketHeight);
    const impactMs = a.ch.swing(true, true, false);
    a.ch.holdFollowThrough(REMATE_FALL_FRAME);
    if (a === this.player) {
      this.dashHit = null;
      if (this.dashRun) this.net?.sendAction('sprint-end');
      this.dashRun = null;
      stopMotion(this.motion);
      const rise = impactMs / 1000;
      a.lift = rise ? 0 : lift;
      this.remateFall = { t: -rise, lift, falling: true, rise };
    } else {
      const landing: NonNullable<Actor['remateLanding']> = {};
      a.remateLanding = landing;
      this.tweens.chain({
        targets: a,
        tweens: [
          { lift, duration: impactMs, ease: 'Sine.easeOut' },
          { lift: 0, duration: REMATE_FALL_S * 1000, ease: 'Quad.easeIn' },
        ],
        onComplete: () => {
          if (a.remateLanding !== landing) return;
          a.remateLanding = undefined;
          a.ch.releaseFollowThrough();
          if (landing.onLanded) this.time.delayedCall(100, landing.onLanded);
        },
      });
    }
    return impactMs;
  }

  private isRemoteAerialDefensive(h: HitMsg) {
    return h.defensive && h.overhead && h.charged && !h.special && !h.power && !h.inferno;
  }
  /** (26-11-2026, usuario) tutorial: el rival no hace el REMATE con salto (el del círculo) hasta después de enseñarlo (nivel 7). (paso 6, B2)
   * de vuelta del director; el nivel 5, P4 y el nivel 7, P1 (el rival muestra su SMASH) van por this.tut.botRemateLesson() */
  private tutLowLevel() {
    return this.tutorial && getPlayer().level < BOT_REMATE_LEVEL && !this.tut.botRemateLesson();
  }
  canBotStartRemate(s: BallState) {
    const st = this.lob.state;
    if (!st.active || st.receiver !== 'bot') {
      this.botRemateRoll = null;
      return false;
    }
    const bt = this.bot;
    if (s.vz >= 0) return false;
    if (bt.stun > 0 || bt.vanished || bt.racket || bt.remateLanding) return false;
    if (this.lobTaken(bt)) return false; // (03-12-2026) 2v2: su compañero llegó antes al círculo
    const spot = this.botSuperSmashSpot(s);
    return !!spot && spot.t <= 0.3 && Math.hypot(bt.x - spot.x, bt.y - spot.y) <= 6;
  }

  canBotUseNormalSmash(s: BallState) {
    return this.botRemateRoll === true && this.lob.state.receiver === 'bot' && this.ball.shotKind === 'lob' &&
      !this.ball.power && s.vz < 0 && s.z <= HIT_MAX_Z;
  }

  botNormalSmash() {
    this.hitBotSmash({ col: this.player.y > LAT_C ? -1 : 1, row: 'deep' }, 'early', false);
  }

  /**
   * (16-11-2026, pedido del usuario) ¿El BOT intenta el REMATE de este globo? Solo desde el SEGUNDO juego del partido, como mucho
   * UNO por juego y no siempre (50 % … 80 % según su nivel), para que no lo haga a cada rato.
   */
  private rollBotRemate() {
    // (20-11-2026, usuario: "el bot no hace smash en el círculo") desde el PRIMER juego y más seguido (antes desde el 2.º, 50-80 %)
    if (this.botProd) return !this.net && Math.random() < BOT_PRODUCTION.remateChance; // (05-12-2026) BOT PRODUCCIÓN: en cada globo, sin límite por juego
    return !this.net && this.botRemateGame !== this.score.gameIndex && Math.random() < 0.75 + 0.2 * this.ai.d;
  }

  /**
   * Si decidió rematar el globo que le llega, el BOT se coloca bajo el punto de contacto en vez de a donde lo mandaría el
   * cerebro; ahí canBotStartRemate lo hace saltar solo, como al jugador. Devuelve el movimiento que reemplaza al del cerebro.
   */
  private botRemateSteer(dt: number): ReturnType<BotBrain['tick']> | null {
    const st = this.lob.state;
    if (this.net || this.botRemate || this.tutLowLevel() || !st.active || st.receiver !== 'bot' || !st.inCourt || this.phase !== 'rally') return null;
    if (this.botRemateRoll === null) this.botRemateRoll = this.rollBotRemate();
    if (!this.botRemateRoll) return null;
    const bt = this.bot;
    if (bt.stun > 0 || bt.vanished || bt.racket || bt.remateLanding) return null;
    const spot = this.botSuperSmashSpot(this.ball.s) ?? st;
    const tx = clamp(spot.x, B_X[0], B_X[1]);
    const ty = clamp(spot.y, Y_MIN, Y_MAX);
    const dx = tx - bt.x;
    const dy = ty - bt.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) return { moving: false, dirX: 0, sprint: null, readyToToss: false };
    const step = Math.min(d, this.ai.speed * 1.15 * dt);
    bt.x += (dx / d) * step;
    bt.y += (dy / d) * step;
    return { moving: true, dirX: Math.sign(dy) || 1, sprint: null, readyToToss: false };
  }

  /** El BOT salta con la raqueta arriba y el partido va en cámara lenta mientras "piensa" a dónde rematar. */
  private botRemateContactZ(s: BallState) {
    const apex = s.z + s.vz * s.vz / (2 * (s.g ?? GRAVITY));
    return REMATE.contactZ + clamp(apex - REMATE.startZ, 0, BOT_REMATE_HEIGHT_GAIN);
  }

  /** El círculo dorado y el bot usan el mismo punto de contacto. Si se acaba el tiempo, queda el círculo del bote. */
  private botSuperSmashSpot(s: BallState) {
    const st = this.lob.state;
    if (!st.active || st.receiver !== 'bot' || !st.inCourt || this.net || this.ball.power || this.tutLowLevel()) return null;
    if (this.botRemateRoll === null) this.botRemateRoll = this.rollBotRemate();
    if (!this.botRemateRoll) return null;
    const hit = predictAtHeight(s, this.botRemateContactZ(s));
    if (!hit || hit.t < REMATE.botLead || hit.x < B_X[0] || hit.x > B_X[1] || hit.y < Y_MIN || hit.y > Y_MAX) return null;
    // (09-12-2026, usuario: "el bot no se paró en el círculo y saltó") x, y = el CENTRO del círculo (donde se para y salta, como tú); cx, cy = el punto donde
    // golpeará la pelota, adonde se desliza mientras sube (como tu personaje en tickRemate)
    const center = { x: clamp(st.x, B_X[0], B_X[1]), y: clamp(st.y, Y_MIN, Y_MAX) };
    // Nivel 9, P1: el círculo de caída está en la T del jugador, pero el rival
    // debe colocarse en la T equivalente de su propio lado. El tiempo de
    // contacto sigue viniendo de la trayectoria real; así no avanza hacia la red
    // ni se intenta parar dentro del círculo del campo contrario.
    // (cambio 896, usuario: "el rival no se para en el círculo del SMASH") el globo cae en la T del rival (g9cRivalT) y el rival se para
    // EN ese círculo (antes iba a una T espejada de la tuya y a un costado, fuera del círculo)
    const guidedSpot = this.tut.botSmashSpot(); // (paso 6, B3) nivel 9, P1: en la T del rival
    if (guidedSpot) return { ...hit, x: guidedSpot.x, y: guidedSpot.y, cx: guidedSpot.x, cy: guidedSpot.y };
    return { t: hit.t, x: center.x, y: center.y, cx: hit.x, cy: hit.y };
  }

  startBotRemate() {
    const s = this.ball.s;
    const spot = this.botSuperSmashSpot(s);
    if (!spot) return;
    const contactZ = this.botRemateContactZ(s);
    const T = spot.t / REMATE.contactAt;
    // cuándo golpea (fracción del cierre del aro): más nivel = más SMASH! (justo al cerrarse)
    const d = this.ai.d;
    const roll = Math.random();
    const hitAt = roll < 0.25 + 0.5 * d ? 1 : roll < 0.6 + 0.3 * d ? rand(0.78, 0.88) : rand(1.12, 1.25);
    // a dónde: lejos de ti (lado contrario) y casi siempre al fondo
    const col: -1 | 1 = this.player.y > LAT_C ? -1 : 1;
    const row: 'short' | 'deep' = Math.random() < 0.7 ? 'deep' : 'short';
    this.botRemate = { t: 0, T, contactZ, x0: spot.x, y0: spot.y, cx: spot.cx, cy: spot.cy, hitAt: this.tut.botRemateLate() ? 1 : hitAt, col, row, pose: 0 };
    this.diag?.log('remate-start', { who: 'bot', T: Math.round(T * 1000), hitAt: this.botRemate.hitAt }); // (02-12-2026) LOG
    this.botRemateGame = this.score.gameIndex; // uno por juego
    this.setSlowMo(T / REMATE.realS);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.setSlowMo(1));
    this.stunRescueStart(T, spot.cx);
    const bot = this.bot;
    bot.x = spot.x;
    bot.y = spot.y;
    bot.snapVis = undefined;
    if (!bot.ch.rematePose(0)) bot.ch.remateHold();
    // (18-11-2026, usuario) sin texto "REMATE" sobre el rival (solo cuenta el SMASH!); los bordes se oscurecen para intimidar
    this.rivalSmashDim(true);
  }

  /** (18-11-2026, usuario) REMATE del rival: viñeta oscura suave en los bordes de la pantalla mientras salta (intimida). */
  private smashDim: Phaser.GameObjects.Image | null = null;
  private rivalSmashDim(on: boolean) {
    if (on && !this.textures.exists('fx-vignette')) {
      const S = 256;
      const tex = this.textures.createCanvas('fx-vignette', S, S);
      if (tex) {
        const ctx = tex.getContext();
        const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.22, S / 2, S / 2, S * 0.62);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.55, 'rgba(0,0,0,0.35)');
        g.addColorStop(1, 'rgba(0,0,0,1)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, S, S);
        tex.refresh();
      }
    }
    if (on && !this.smashDim && this.textures.exists('fx-vignette')) {
      const W = this.scale.width;
      const H = this.scale.height;
      this.smashDim = this.add.image(W / 2, H / 2, 'fx-vignette').setScrollFactor(0).setDisplaySize(W * 1.25, H * 1.25).setDepth(3450).setAlpha(0);
    }
    const v = this.smashDim;
    if (!v) return;
    this.tweens.killTweensOf(v);
    // la cámara lenta del remate frena los tweens: la duración se compensa para que tarde lo mismo en tiempo real
    const k = Math.max(0.05, this.tweens.timeScale);
    this.tweens.add({ targets: v, alpha: on ? 0.55 : 0, duration: (on ? 220 : 350) * (on ? k : 1), ease: 'Sine.easeOut' });
  }

  private tickBotRemate(dt: number) {
    const r = this.botRemate;
    if (!r) return;
    r.t += dt;
    const bt = this.bot;
    const top = BOT_REMATE_JUMP - (REMATE.contactZ + BOT_REMATE_HEIGHT_GAIN - r.contactZ);
    const p = r.t / r.T;
    const takeoffFrame = 3; // cuadro 4 de la hoja del rival
    const { q, pose } = this.remateRise(p, takeoffFrame);
    if (r.pose !== pose) {
      r.pose = pose;
      bt.ch.rematePose(pose);
      if (pose === takeoffFrame) defFx.superSmashTakeoff(this, bt.x, bt.y, bt.ch.depth);
    }
    bt.lift = top * Math.sin((q * Math.PI) / 2);
    // (09-12-2026) salta desde el centro del círculo y se desliza bajo el punto del golpe mientras sube (como tu personaje)
    const kSlide = 1 - Math.pow(1 - q, 2);
    bt.x = clamp(r.x0 + (r.cx - r.x0) * kSlide, B_X[0], B_X[1]);
    bt.y = clamp(r.y0 + (r.cy - r.y0) * kSlide, Y_MIN, Y_MAX);
    if (p >= r.hitAt) this.botRemateHit();
  }

  /** Sigue el golpe a la altura alcanzada, baja en el cuadro 7 y suelta el 8 en el suelo. */
  private strikeRivalRemate(a: Actor) {
    if (a.remateLanding) return 0;
    const landing: NonNullable<Actor['remateLanding']> = {};
    a.remateLanding = landing;
    const fall = (delay = 0) => this.tweens.add({
      targets: a, lift: 0, delay, duration: REMATE_FALL_S * 1000, ease: 'Quad.easeIn',
      onComplete: () => {
        if (a.remateLanding !== landing) return;
        a.remateLanding = undefined;
        a.ch.releaseFollowThrough();
        if (landing.onLanded) this.time.delayedCall(100, landing.onLanded);
      },
    });
    const fxDelay = a.ch.remateStrike(() => fall());
    if (fxDelay !== undefined) return fxDelay;
    const fallback = a.ch.swing(true, true, true);
    fall(fallback);
    return fallback;
  }

  private afterRemateLanding(a: Actor, react: () => void) {
    if (a === this.player && this.remateFall) this.remateFall.onLanded = react;
    else if (a.remateLanding) a.remateLanding.onLanded = react;
    else react();
  }

  private limitRemoteRemateDrift(a: Actor, fromX: number, fromY: number, dt: number) {
    const dx = a.x - fromX;
    const dy = a.y - fromY;
    const distance = Math.hypot(dx, dy);
    const limit = PLAYER_SPEED * RIVAL_REMATE_AIR_SPEED * dt;
    if (distance <= limit) return;
    const rate = limit / distance;
    a.x = fromX + dx * rate;
    a.y = fromY + dy * rate;
  }

  private riseRemoteRemate(a: Actor, duration: number, contactZ: number = REMATE.contactZ) {
    const motion: NonNullable<Actor['remoteRemate']> = {};
    a.remoteRemate = motion;
    // (06-12-2026, usuario) sube hasta la pelota: el salto del rival a REMATE.contactZ y lo que suba el contacto sobre ella (como el bot:
    // tickBotRemate); llega arriba en el contacto (REMATE.contactAt del aro), no al cerrarse el aro. Antes siempre a la misma altura y al final
    const top = clamp(REMATE.jump * RIVAL_REMATE_JUMP_K + contactZ - REMATE.contactZ, REMATE.jump * 0.5, REMATE.jump * RIVAL_REMATE_JUMP_K + 400);
    // (log AWS 05-12-2026) su preparación (agacharse) también va en cámara lenta y gasta ~30 % del aro: la subida dura solo lo que QUEDA hasta
    // el contacto (en tiempo de juego, como los tweens: tiempo real x cámara lenta). Antes duraba el aro entero tras agacharse: arriba a ~1,3 T, con la
    // pelota ya abajo (lift 60 de ~160 cuando la pelota llegaba a z 290)
    const t0 = performance.now();
    const takeoff = () => {
      if (a.remoteRemate !== motion || motion.ended) return;
      defFx.superSmashTakeoff(this, a.x, a.y, a.ch.depth);
      const left = duration * REMATE.contactAt * 1000 - (performance.now() - t0) * this.slowMo;
      motion.rise = this.tweens.add({
        targets: a, lift: top,
        duration: Math.max(40, left), ease: 'Sine.easeOut',
      });
    };
    if (!a.ch.remateJump(takeoff)) {
      a.ch.remateHold();
      takeoff();
    }
  }

  private stopRemoteRemate(a: Actor) {
    a.remoteRemate?.rise?.remove();
    a.remoteRemate = undefined;
  }

  /** Golpe del remate del BOT al cuadro elegido de tu campo: SMASH! si fue justo al cierre (más fuerte). */
  private botRemateHit() {
    const r = this.botRemate;
    if (!r) return;
    this.endBotRemate(true);
    const grade: 'perfect' | 'early' | 'late' = r.hitAt === 1 ? 'perfect' : r.hitAt < 1 ? 'early' : 'late';
    this.hitBotSmash(r, grade, true);
  }

  private hitBotSmash(aim: { col: -1 | 1; row: 'short' | 'deep' }, grade: keyof typeof REMATE.speed, jumped: boolean) {
    const s = this.ball.s;
    this.diag?.log('remate-hit', { who: 'bot', grade, ball: `${Math.round(this.ball.s.x)},${Math.round(this.ball.s.y)},${Math.round(this.ball.s.z)}` }); // (02-12-2026) LOG: SUPER SMASH del bot (2v2 / sin red)
    // cuadros de tu campo: los de saque junto a la red y los del fondo (espejo de remateTarget)
    const sl = (NET_X - COURT.left) * 0.538;
    let tx = aim.row === 'short' ? NET_X - sl / 2 : NET_X - sl - (NET_X - sl - COURT.left) / 2;
    let ty = aim.col < 0 ? (COURT.top + LAT_C) / 2 : (LAT_C + COURT.bottom) / 2;
    const guidedAim = this.tut.botSmashAim();
    if (guidedAim) ({ x: tx, y: ty } = guidedAim); // (02-12-2026, usuario) nivel 9, P1: lejos de ti, de lado
    const fxDelay = jumped ? this.strikeRivalRemate(this.bot) : this.bot.ch.swing(false, true);
    s.z = Math.max(s.z, 22);
    let speed = SHOT_SPEED * REMATE.speed[grade];
    if (this.zone.active('bot')) speed *= ZONE.shotMult * this.zoneStatMultiplier('bot', 'strength');
    if (this.zone.active('player')) speed *= 1 - zoneStatPercent(this.zoneLevels.player.resistance);
    aimShot(s, tx, ty, speed, REMATE.margin);
    this.ball.setPower(false);
    this.ball.setKind('normal', true);
    this.lastHitter = 'bot';
    this.comboCharge(this.bot, 'normal');
    this.bounces = 0;
    this.ai.onBotHit();
    this.hitFxAt(fxDelay, s.x, s.y, s.z, false, 1, false, undefined, 'ball-saque-2'); // REMATE del bot
    if (!jumped) {
      this.simpleSmashText(this.bot, fxDelay);
      return;
    }
    const p = project(s.x, s.y, s.z);
    const [ix, iy, iz] = [s.x, s.y, s.z];
    this.time.delayedCall(fxDelay, () => {
      this.cameras.main.shake(grade === 'perfect' ? 240 : 150, grade === 'perfect' ? 0.017 : 0.01);
      // (18-11-2026, usuario: "¿el smash del círculo tiene impacto?") la misma onda expansiva y destello que el tuyo y el del rival online
      for (const [d, col] of [[0, 0xffffff], [90, 0xffd23f]] as const) {
        const ring = this.add.ellipse(p.sx, p.sy, 40 * p.s, 26 * p.s).setStrokeStyle(7 * p.s, col, 0.95).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        this.tweens.add({ targets: ring, scale: 7, alpha: { from: 0.95, to: 0 }, duration: 480, delay: d, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
      }
      const flash = this.add.circle(p.sx, p.sy, 34 * p.s, 0xffffff, 0.85).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 220, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
      if (grade === 'perfect') {
        superSmashFx(this, p.sx, p.sy);
        this.ball.setImpactTrail(1, 0xffd23f);
      } else {
        this.ball.setImpactTrail(0.9, 0xffffff);
        this.simpleSmashImpact(ix, iy, iz, false); // (20-11-2026, usuario) remate flojo: impacto contra la pelota (08-12-2026: sprite del saque)
      }
    });
    if (grade === 'perfect') {
      this.showBotSuperSmash();
    } else this.simpleSmashText(this.bot, 0); // (29-11-2026, usuario) smash simple del rival
  }

  private endBotRemate(striking = false) {
    const r = this.botRemate;
    if (!r) return;
    this.botRemate = null;
    if (!striking) this.bot.ch.releaseRemate();
    if (r.label?.active) {
      this.tweens.killTweensOf(r.label);
      r.label.destroy();
    }
    this.setSlowMo(1);
    this.rivalSmashDim(false);
  }
  // (paso 6) vive en match/powers/ApocalipsisCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  private apocVictimTick() {
    return this.apocCtl.apocVictimTick();
  }
  private loseRacket(a: Actor, at?: { x: number; y: number }) {
    return this.racketCtl.loseRacket(a, at);
  }

  /** Quita la raqueta del suelo (sin aviso). */
  /** estilo de color de cada lado (para la raqueta que sale volando) */
  colorStyle: Record<'player' | 'bot', { id: string; skin: string }> = { player: { id: 'classic', skin: 'nxo' }, bot: { id: 'classic', skin: 'nxo' } };
  private clearRacket(a: Actor) {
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
  private renderZoneFx(dt: number, a: Actor, fx: ZoneFx, back: boolean) {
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
  private releaseCover(fadeMs = 280) {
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
  /** Conecta la sesión: callbacks del rival y empieza la presentación cuando los dos están listos. */
  private netSetup() {
    const net = this.net!;
    if (!this.net2) this.botName = net.opponent.name;
    let introStarted = false;
    let aborted = false;
    // si el partido se cierra antes de la salida, la pantalla VS de encima se va con él
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.releaseCover(0));
    const intro = () => {
      if (introStarted || aborted || !this.scene.isActive()) return;
      introStarted = true;
      this.releaseCover(); // (19-11-2026, usuario) la pantalla VS se queda hasta AQUÍ: los dos listos, empieza la presentación
      this.entranceWalk(); // entrada: los dos llegan caminando a su sitio mientras la cámara se acerca
      playMatchIntro(this, footerColor(this.ambienteKey), () => {
        this.startPoint();
        this.launchBird();
      });
    };
    /** El partido no llegó a empezar (abandono, desconexión o sin salida a tiempo): aviso y vuelta al menú, sin resultado. */
    const abortPreStart = (msg: string) => {
      if (introStarted || aborted) return;
      aborted = true;
      this.releaseCover(); // se ve el aviso del partido (y luego el menú)
      this.phase = 'over';
      this.banner(msg, '#ffd23f', 50, 1400);
      this.time.delayedCall(1800, () => this.scene.start('Menu'));
    };
    // LOG de diagnóstico al servidor (logs/matches): eventos, golpes / avisos y anomalías de sprites
    this.diag = netLogOn() ? new MatchDiag((e) => net.sendLog(e)) : null;
    this.diagReset();
    if (this.diag) {
      const d = this.diag;
      if (this.net2) {
        const resetFrame = () => { this.diag2.lastFrame = 0; };
        resetFrame();
        this.diag2.frameContext = '';
        this.diag2.resumeUntil = 0;
        document.addEventListener('visibilitychange', resetFrame);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener('visibilitychange', resetFrame));
      }
      net.trace = (dir, type, kind, extra) => d.log(dir, { type, kind, phase: this.phase, ...extra });
      d.log('session', { role: net.role, mode: net.mode, room: net.roomId, me: getProfile().name, skin: getProfile().skin, rival: net.opponent.name, rivalSkin: net.opponent.skin, ua: navigator.userAgent.slice(0, 80) });
      // (02-12-2026) errores del juego al log del partido (se envían enseguida: puede que el teléfono no dure mucho más)
      setErrorSink((e) => {
        d.log('error', { msg: e.msg, where: e.where, stack: e.stack, n: e.n, phase: this.phase });
        d.flush();
      });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setErrorSink(null));
    }
    // (14-12-2026) debug/crashWatch: la carga terminó; si la app muere desde aquí, se reporta como "partido". Al salir se borra
    markMatchStage('partido');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, clearMatchStage);
    net.attach({
      onStart: intro,
      onState: (st) => {
        if (this.net2) return this.net2OnState(st);
        this.netLastMsgAt = performance.now();
        const nowIn = performance.now();
        // estado de un punto ANTERIOR (el rival aún no termina el suyo y sigue corriendo por la cancha): ya lo colocamos en
        // su saque, así que se descarta (antes saltaba atrás y se lo veía volver corriendo). Ventana de seguridad: 2,5 s.
        // (también durante la entrada caminando: el rival camina aquí, de forma local)
        if (this.entering || (!this.netPtOff && st.pt !== undefined && this.netPlaced && st.pt < this.netPt && nowIn - this.netPlacedAt < 2500)) {
          this.diagStateAt = nowIn;
          return;
        }
        this.netRemote = st;
        if (this.flu.lastIn) this.flu.gapMax = Math.max(this.flu.gapMax, nowIn - this.flu.lastIn);
        this.flu.lastIn = nowIn;
        this.flu.inN++;
        this.diagStateAt = nowIn;
        this.netInterp.push(st.t, performance.now(), st);
      },
      onHit: (h) => {
        this.netLastMsgAt = performance.now();
        this.remoteComboUntil = 0;
        this.netBallHoldUntil = 0; // (09-12-2026) su DEFENSIVO ya golpeó: la pelota sigue
        if (this.net2) this.net2ApplyHit(h, performance.now());
        else this.netApplyHit(h, performance.now());
        this.clearRemoteComboPause();
      },
      onAction: (a) => {
        this.netLastMsgAt = performance.now();
        this.netApplyAction(a);
      },
      onPoint: (pm, forMe) => {
        this.netLastMsgAt = performance.now();
        this.netApplyPoint(pm, forMe);
      },
      onScore: () => undefined, // el marcador local ya aplica los mismos puntos; el oficial valida el final
      onOver: (_o, iWon) => {
        if (!introStarted) return abortPreStart('PARTIDO CANCELADO');
        // fin oficial del servidor: si aquí no terminó (mensaje perdido), se termina con su resultado
        if (this.phase !== 'over') this.time.delayedCall(2600, () => this.phase !== 'over' && this.endMatch(iWon));
      },
      onOpponentLeft: (o) => {
        this.netHoldEnd();
        if (!introStarted) return abortPreStart('EL RIVAL ABANDONÓ');
        if (this.phase === 'over') return;
        if (this.net2) {
          // 2v2: se fue el ANFITRIÓN (él simula a los bots): el partido no puede seguir
          this.banner('EL ANFITRIÓN SE FUE', '#ffd23f', 52, 1200);
          this.time.delayedCall(1500, () => this.phase !== 'over' && this.endMatch(false, true));
          return;
        }
        this.banner(o.reason === 'abandon' ? 'EL RIVAL SE RINDIÓ' : 'RIVAL DESCONECTADO', '#ffd23f', 52, 1200);
        this.time.delayedCall(1500, () => this.phase !== 'over' && this.endMatch(true, false, true));
      },
      // RECONEXIÓN: pausa con aviso mientras uno de los dos vuelve; al volver se rejuega el punto en curso
      onReconnecting: () => this.netHold('RECONECTANDO…'),
      // (14-12-2026) antes de la salida (aún en la entrada) solo se quita el aviso: no hay punto que repetir
      onReconnected: (sc) => (introStarted ? this.netResume(sc) : this.netHoldEnd()),
      onOpponentAway: () => this.netHold(this.net2 ? 'ANFITRIÓN RECONECTANDO…' : 'RIVAL RECONECTANDO…'),
      onMateAway: (gone) => this.net2MateAway(gone),
      onMateBack: (sc) => this.net2MateBack(sc),
      onPromoted: (sc) => this.net2Promoted(sc),
      onOpponentBack: (sc) => (introStarted ? this.netResume(sc) : this.netHoldEnd()),
      onDisconnect: () => {
        this.netHoldEnd();
        if (!introStarted) return abortPreStart('SIN CONEXIÓN');
        if (this.phase === 'over') return;
        this.banner('SIN CONEXIÓN', '#ff7a85', 56, 1200);
        this.time.delayedCall(1500, () => this.phase !== 'over' && this.endMatch(false));
      },
    });
    // tiempo máximo de espera de la salida (el servidor la da al estar los dos o a los 12 s)
    this.time.delayedCall(NET_START_WAIT_MS, () => {
      if (introStarted || aborted) return;
      net.leave();
      abortPreStart('NO SE PUDO INICIAR');
    });
    // fin de la escena = fin de la sesión de red (quita todas las escuchas)
    this.events.once('shutdown', () => {
      this.diag?.log('end', { phase: this.phase });
      this.diag?.flush();
      net.trace = null;
      net.dispose();
    });
  }

  /**
   * ¿Este teléfono NO decide este resultado? (lo decide el juez y llegará por red). Si lo decide, lo envía.
   * Juez: de la pelota del rival, este teléfono; de la propia, el rival. Faltas de lanzamiento: quien saca.
   */
  /** (02-12-2026) VIGILANTE: clave del estado del punto (quién golpeó, botes, puntos jugados) y desde cuándo no cambia */
  /** (02-12-2026) LOG: la llegada a 0 de la cuenta del peloteo se registra una vez por punto */
  private rallyZeroLogged = false;
  /** (02-12-2026) instante (performance.now) en que la cuenta del peloteo llegó a 0 */
  private rallyZeroAt = 0;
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
    const busy = this.cine.busy || this.cineLock || this.netRemoteCine || this.infernoFlight || this.inferno.executing || !!this.remateCine || !!this.botRemate ||
      this.player.stun > 0 || this.bot.stun > 0 || this.player.launched || this.bot.launched || !!this.dashRun || !!this.dashHit;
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
  private wdTouch() {
    this.wdAt = this.time.now;
  }

  private netGate(kind: PointMsg['kind'], w?: Who, reason = '', color = ''): boolean {
    if (!this.net || this.netApplying) return false;
    // 2v2 online: el HOST es el juez único de todos los puntos (simula a los bots); el invitado solo los recibe
    if (this.net2) {
      if (!this.net2host) return true;
      this.net.sendPoint(kind, w === 'player', reason, color, [this.score.games[0], this.score.games[1]]);
      return false;
    }
    const authority = this.netForceAuthority || this.lastHitter === 'bot';
    if (!authority) return true;
    this.net.sendPoint(kind, w === 'player', reason, color, [this.score.games[0], this.score.games[1]]);
    return false;
  }

  /** Envía el golpe / saque propio con la pelota ya calculada. */
  private netFlushHit() {
    if (!this.net || !this.netHitPending) return;
    this.wdTouch();
    this.netHitPending = false;
    const s = this.ball.s;
    // datos reales que guardó el golpe (playerHit / executeServe / playerLunge / playerImpact); sin ellos, los de siempre
    const i = this.netHit;
    this.netHit = {};
    const hA = this.netHitA;
    this.netHitA = 0;
    if (this.net2host) this.net2HostHitAt = performance.now();
    const hActor = hA > 0 ? (this.rivalActors[hA - 1] ?? this.player) : this.player;
    this.net.sendHit({
      ...(hA > 0 ? { a: hA } : {}),
      // 2v2: el poder de la bola de un ESPECIAL / ULTI viaja con el golpe (el otro teléfono no sabe el de los bots ni el del compañero)
      ...(this.net2 && this.ball.power ? { el: this.infernoFlight ? this.infernoEl : this.smashFlightEl } : {}),
      t: performance.now(), // hora del golpe en su reloj real (el mismo de game:state): el rival mide cuánto tardó
      kind: this.serving ? 'serve' : 'hit',
      ball: { x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz, damp: s.damp, fric: s.fric, ay: s.ay, g: s.g, ...(s.back ? { back: s.back } : {}) },
      x: hActor.x,
      y: hActor.y,
      shotKind: this.ball.shotKind,
      power: this.ball.power,
      inferno: this.infernoFlight,
      charged: i.charged ?? false,
      overhead: i.overhead ?? s.z > OVERHEAD_Z,
      volley: i.volley ?? false,
      ...(i.serveSpin ? { serveSpin: true } : {}),
      ...(i.serveExact ? { serveExact: true } : {}),
      ...(i.special !== undefined ? { special: i.special } : {}),
      ...(i.shock ? { shock: true } : {}),
      ...(i.combo ? { combo: true } : {}),
      ...(i.combo && i.comboPush ? { comboPush: i.comboPush } : {}), // (cambio 932) empuje del COMBO en red
      ...(this.ball.comboSpinActive ? { spinCombo: true } : {}),
      ...(i.lunge ? { lunge: i.lunge } : {}),
      ...(i.impact ? { impact: true } : {}),
      ...(i.defensive ? { defensive: true } : {}),
      ...(this.rallyForcedShot ? { rallyFault: this.rallyForcedShot } : {}),
    });
  }

  /** Estado propio para el rival (~20 Hz). */
  private netSendState() {
    if (!this.net) return;
    const now = this.time.now;
    const pl = this.player;
    const l = this.netLastState;
    // arranca a moverse estando quieto: se envía YA (sin esperar los 50 ms), así el rival no lo ve arrancar tarde
    const starts = !!l && !l.moving && Math.hypot(pl.x - this.netPrev.x, pl.y - this.netPrev.y) > 0.6;
    if (now - this.netStateAt < (starts ? 16 : 50)) return;
    const dx = pl.y - this.netPrev.y; // en pantalla, derecha = +y de la cancha
    const moving = Math.hypot(pl.x - this.netPrev.x, dx) > 0.6;
    const dirX = Math.abs(dx) > 0.3 ? Math.sign(dx) : 0;
    const st = { x: pl.x, y: pl.y, moving, dirX, facing: pl.ch.facing, charging: this.charging, stunned: pl.stun > 0, pt: this.netPt };
    // quieto y sin cambios: solo un latido cada 250 ms (en vez de 20 mensajes por segundo). Un punto nuevo se envía al tiro.
    const same = !!l && l.x === st.x && l.y === st.y && l.moving === st.moving && l.dirX === st.dirX && l.facing === st.facing && l.charging === st.charging && l.stunned === st.stunned && l.pt === st.pt;
    // recién detenido: el estado de "quieto" se repite a los 100 ms (va sin garantía de entrega; si se pierde, el rival
    // se quedaba corriendo en el sitio hasta el latido siguiente)
    if (same && now - this.netStateAt < (this.netStopRepeat ? 100 : 250)) return;
    this.netStopRepeat = !!l && l.moving && !st.moving;
    this.netStateAt = now;
    this.netPrev = { x: pl.x, y: pl.y };
    this.netLastState = st;
    this.net.sendState({ t: performance.now(), ...st }); // reloj real: el del juego se frena en cámara lenta / pausa
    this.flu.outN++;
  }

  /** El rival se mueve hacia su último estado conocido (suavizado). */
  private netBotTick(dt: number) {
    const bt = this.bot;
    // DASH del rival en curso: sus 3 sombras mientras corre; por seguridad se corta solo si no llega el fin
    const d = this.netBotDash;
    if (d) {
      d.t += dt;
      if (d.ghosts < 3 && d.t >= 0.09 * (d.ghosts + 1)) {
        this.renderActors();
        this.dashFx.ghost(bt.ch, d.ghosts, bt.ch.depth);
        d.ghosts++;
      }
      if (d.t > 1.4) {
        bt.ch.setSprint(false);
        this.netBotDash = null;
      }
    }
    if (bt.stun > 0) bt.stun -= dt; // aturdido por una bola de fuego (aviso 'stunned'): las estrellas duran lo mismo que en su teléfono
    // SOMBRA / SUPERSALTO del rival: manda sobre su posición mientras dura
    if (this.netBotFlyTick(dt)) {
      this.rivalChargeT = 0;
      this.rivalChargeFx(dt);
      return;
    }
    // estirada / DESTELLO / teletransporte del rival en curso: su animación manda sobre la posición
    // (y la entrada caminando al empezar el partido, que se hace aquí de forma local)
    if (performance.now() < this.netBotLockUntil || this.entering) {
      this.rivalChargeT = 0;
      this.rivalChargeFx(dt);
      return;
    }
    // posición interpolada entre sus estados reales (net/interp.ts); sin estados aún, la última conocida
    const x0 = bt.x;
    const y0 = bt.y;
    const smp = this.netInterp.sample(performance.now());
    this.fluStarved = !!smp?.starved;
    const r = smp?.snap ?? this.netRemote;
    if (smp) {
      // (21-11-2026, log online) red de seguridad: un salto de la interpolación en un solo cuadro (empujón del ULTI / SMASH,
      // fin de un bloqueo, hueco de estados) se desliza NET_JUMP_SLIDE_MS en vez de verse como teletransporte (107-160 px)
      // (02-12-2026) el salto se mide entre dos muestras seguidas de la interpolación (no contra el dibujo, que ya lleva el desfase) y se SUMA
      // al deslizamiento que esté en curso (antes, con uno en curso, el segundo salto se veía entero)
      const prev = this.netPrevSmp;
      if (prev && !bt.vanished) {
        const jx = prev.x - smp.x;
        const jy = prev.y - smp.y;
        if (Math.hypot(jx, jy) > NET_JUMP_MIN) this.netSlide(jx, jy, NET_JUMP_SLIDE_MS);
      }
      this.netPrevSmp = { x: smp.x, y: smp.y };
      bt.x = smp.x;
      bt.y = smp.y;
      // tras un golpe del rival: el desfase con el punto del contacto se va apagando (deslizamiento, sin salto)
      const sn = this.netSnap;
      if (sn) {
        const k = 1 - (performance.now() - sn.at) / (sn.ms ?? NET_SNAP_MS);
        if (k <= 0) this.netSnap = null;
        else {
          const e = k * k; // sale rápido y frena al llegar
          bt.x += sn.x * e;
          bt.y += sn.y * e;
        }
      }
    } else if (this.netRemote) {
      const k = Math.min(1, dt * 14);
      bt.x += (this.netRemote.x - bt.x) * k;
      bt.y += (this.netRemote.y - bt.y) * k;
    }
    if (bt.remateLanding) {
      this.limitRemoteRemateDrift(bt, x0, y0, dt);
      this.rivalChargeT = 0;
      this.rivalChargeFx(dt);
      return;
    }
    // REMATE del rival: se coloca bajo la pelota con la raqueta arriba (pose remateHold) y el aro se cierra sobre la pelota
    if (this.netRemateOn) {
      this.netRemateT += dt;
      if (this.netRemateRing) this.drawRemateRing(this.netRemateRing, this.netRemateT / this.netRemateDur);
      this.rivalChargeT = 0;
      this.rivalChargeFx(dt);
      return; // sin setMoving / setCharging: romperían la pose de remate (su teléfono lo mueve hacia la pelota)
    }
    // fin del punto / partido: su reacción (celebra / se lamenta, victoria / derrota) no se corta con la carrera
    // (la interpolación aún lo mueve unos ms y eso la cancelaba: se veía otra animación)
    if (r && this.phase === 'over') {
      // fin del partido: su celebración / derrota no se toca (ni carrera ni carga)
      this.rivalChargeT = 0;
      this.rivalChargeFx(dt);
      return;
    }
    if (r && this.phase === 'pointover') {
      // deja de correr (si no, se queda la carrera congelada); su reacción (estado ocupado) no se corta con esto
      bt.ch.setMoving(false, 0);
      bt.ch.setCharging(false);
      this.rivalChargeT = 0;
      this.rivalChargeFx(dt);
      return;
    }
    if (r) {
      // carrera al ritmo de su velocidad real (como la tuya: PlayerMotion.runAnimRate)
      const speedK = smp ? smp.speed / PLAYER_SPEED : undefined;
      // sin estados nuevos hace rato (se perdió el de "se detuvo"): deja de correr en vez de correr en el sitio
      // (21-11-2026, log online: al empezar el punto el rival se deslizaba 100-150 px en reposo, "patinando") mientras dura el
      // deslizamiento hasta su sitio de saque, corre hacia allí
      const sl = this.netSnap;
      const sliding = !!sl && sl.ms === NET_POINT_SLIDE_MS && Math.hypot(sl.x, sl.y) > 40;
      const moving = sliding || (smp ? !smp.stale && (r.moving || smp.speed > PLAYER_SPEED * MOTION.moveMin) : r.moving);
      // ya no remata y se mueve: si su pose de remate quedó sin golpe (no llegó o fue al aire), se suelta para correr
      if (moving) bt.ch.releaseRemate();
      const dirX = sliding ? Math.sign(-sl!.x) || r.dirX : r.dirX;
      bt.ch.setMoving(moving, dirX, sliding ? 1 : moving && speedK !== undefined ? Math.max(speedK, MOTION.moveMin) : speedK);
      bt.ch.setCharging(r.charging && !moving);
      if (r.charging && !moving) this.rivalChargeT += dt;
      else this.rivalChargeT = 0;
    } else this.rivalChargeT = 0;
    this.rivalChargeFx(dt);
    this.updateFacing(bt);
  }

  /**
   * Nota del golpe del rival (aviso 'timing'): su ¡PERFECTO! / BIEN / PRONTO / TARDE y su RACHA ×N sobre su personaje,
   * en el instante de su contacto. Solo se ve y se oye: sin vibración ni temblor (eso es para quien golpea).
   */
  private netRemoteTiming(d: ActionMsg['data']) {
    if (!this.timingOn()) return; // (04-12-2026, usuario) sin PERFECTO en el peloteo (un teléfono con versión vieja aún lo manda)
    const g = d?.grade;
    if (g !== 'perfect' && g !== 'good' && g !== 'early' && g !== 'late') return;
    const n = Math.floor(Number(d?.streak) || 0);
    const at = clamp(Number(d?.ms) || 0, 0, 400);
    this.time.delayedCall(at, () => {
      const head = this.headPos(this.bot);
      const b = project(this.ball.s.x, this.ball.s.y, this.ball.s.z);
      playTimingFx(this, g, head, { x: b.sx, y: b.sy }, true);
      if (g === 'perfect' && n >= TIMING.streak.from) playStreakFx(this, n, head);
    });
  }

  /** aviso RECONECTANDO… en pantalla (partido en pausa) */
  private netHoldUi: Phaser.GameObjects.Container | null = null;

  /**
   * RECONEXIÓN: el partido se congela (física, relojes y controles) con un aviso en el centro mientras este teléfono
   * o el rival vuelve a conectarse. Lo termina netResume (volvió) o el fin del partido.
   */
  private netHold(text: string) {
    if (this.phase === 'over') return;
    this.stopCharge();
    this.joy.release();
    this.joy.enabled = false;
    this.paused = true;
    this.time.paused = true;
    if (this.netWeak) {
      this.netWeak.destroy();
      this.netWeak = null;
    }
    this.netHoldUi?.destroy();
    const W = this.scale.width;
    const H = this.scale.height;
    const c = this.add.container(W / 2, H * 0.42).setScrollFactor(0).setDepth(7900);
    const g = this.add.graphics();
    g.fillStyle(0x02060f, 0.82).fillRoundedRect(-230, -70, 460, 140, 22);
    g.lineStyle(3, 0xffc42e, 0.9).strokeRoundedRect(-230, -70, 460, 140, 22);
    const title = this.add.text(0, -18, text, { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '34px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5);
    const sub = this.add.text(0, 30, 'El partido sigue al volver la conexión', { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '18px', color: '#cfe0ff' }).setOrigin(0.5);
    c.add([g, title, sub]);
    c.setScale(0.8).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: title, alpha: { from: 1, to: 0.45 }, duration: 600, yoyo: true, repeat: -1 });
    this.netHoldUi = c;
  }

  /** Quita el aviso y descongela (sin tocar el punto). */
  private netHoldEnd() {
    if (this.netHoldUi) {
      const c = this.netHoldUi;
      this.netHoldUi = null;
      this.tweens.killTweensOf(c);
      c.list.forEach((o) => this.tweens.killTweensOf(o));
      c.destroy();
    }
    if (this.paused && !this.dialog.length) {
      this.paused = false;
      this.time.paused = false;
      this.joy.enabled = true;
    }
  }

  /**
   * Volvió la conexión (de este teléfono o del rival): marcador OFICIAL del servidor y se REJUEGA el punto en curso
   * desde el saque (los dos teléfonos hacen lo mismo, así quedan iguales aunque se perdiera algún mensaje).
   */
  private netResume(sc: ScoreMsg) {
    this.netHoldEnd();
    if (this.phase === 'over' || !this.net) return;
    const host = this.net.role === 'host' || this.net2; // 2v2: el marcador oficial es del equipo humano (host)
    this.score.points = host ? [sc.points.host, sc.points.guest] : [sc.points.guest, sc.points.host];
    this.score.games = host ? [sc.games.host, sc.games.guest] : [sc.games.guest, sc.games.host];
    this.updateHud();
    this.netInterp.clear();
    for (const r of this.net2Rem) r.interp.clear();
    this.netPtOff = true; // el marcador oficial puede no cuadrar con los puntos jugados de cada teléfono: sin filtro por punto
    this.netLastMsgAt = performance.now();
    this.netPendingToss = null;
    this.faults = 0;
    this.duelAbort('resume'); // un duelo a medias tampoco
    this.legendCancel(); // (17-11-2026) la ULTI LEGENDARIA a medias tampoco
    if (this.cine.active) this.cine.cancel(); // una cinemática a medias no sigue en el punto repetido
    this.sideNotice('Se repite el punto', 0xff9a1f, 1300);
    this.phase = 'pointover';
    this.startPoint();
  }

  /** último mensaje del rival (performance.now): sin mensajes > NET_WEAK_MS = señal débil */
  private netLastMsgAt = 0;
  /** icono de señal débil sobre el rival (null = no se muestra) */
  private netWeak: Phaser.GameObjects.Container | null = null;

  /** ¿Señal débil? Más de 1 s sin ningún mensaje del rival (su estado llega al menos cada 250 ms aunque esté quieto). */
  private netSignalWeak() {
    if (this.phase === 'over' || this.phase === 'intro' || this.netRemoteCine || this.cineLock || this.paused) return false;
    return performance.now() - this.netLastMsgAt > 1000;
  }

  /** Muestra / quita el icono de señal débil sobre el rival y lo deja quieto (sin correr en el sitio). */
  private netSignalTick() {
    const weak = this.netSignalWeak();
    if (weak) {
      this.bot.ch.setMoving(false, 0);
      this.bot.ch.setCharging(false);
      if (!this.netWeak) this.netWeak = this.makeWeakSignalIcon();
      const h = this.headPos(this.bot);
      this.netWeak.setPosition(h.x, h.y - 46);
    } else if (this.netWeak) {
      const w = this.netWeak;
      this.netWeak = null;
      this.tweens.killTweensOf(w);
      this.tweens.add({ targets: w, alpha: 0, scale: 0.6, duration: 180, onComplete: () => w.destroy() });
    }
  }

  /** Icono de señal débil: 4 barras (solo la primera encendida, en rojo) y "SEÑAL DÉBIL", latiendo. */
  private makeWeakSignalIcon() {
    const c = this.add.container(0, 0).setDepth(4500);
    const g = this.add.graphics();
    g.fillStyle(0x0a1638, 0.85).fillRoundedRect(-62, -24, 124, 46, 12);
    g.lineStyle(2, 0xff5a6a, 0.9).strokeRoundedRect(-62, -24, 124, 46, 12);
    for (let i = 0; i < 4; i++) {
      const h = 6 + i * 5;
      g.fillStyle(i === 0 ? 0xff5a6a : 0x4a5674, 1).fillRect(-50 + i * 8, 6 - h, 5, h);
    }
    const txt = this.add.text(14, -1, ['SEÑAL', 'DÉBIL'], { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '14px', color: '#ffb3ba', align: 'center', lineSpacing: -4 }).setOrigin(0.5);
    c.add([g, txt]);
    c.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, alpha: { from: 1, to: 0.55 }, duration: 500, yoyo: true, repeat: -1, delay: 220 });
    return c;
  }

  /** instante (performance.now) de la última estirada del rival que llegó con su aviso: su golpe no la repite */
  private netLungeAt = -1e9;

  /** ESTIRADA del rival al empezar (aviso 'lunge'): se tira hacia el mismo lado y llega al punto a la vez que él. */
  private netRemoteLunge(d: ActionMsg['data']) {
    const from = this.netBotPos(d?.x, d?.y);
    const to = this.netBotPos(d?.tx, d?.ty);
    const side = -Math.sign(Number(d?.side) || 1); // su derecha es nuestra izquierda
    if (!from || !to || this.phase !== 'rally') return;
    const bt = this.bot;
    const ms = clamp(Number(d?.ms) || 200, 60, 600);
    this.tweens.killTweensOf(bt);
    bt.x = from.x;
    bt.y = from.y;
    bt.ch.facing = side;
    if (!bt.ch.lunge(side)) bt.ch.swing();
    this.dustFx(bt.x, bt.y);
    this.netLungeAt = performance.now();
    this.netBotLockUntil = performance.now() + ms + 40;
    this.tweens.add({
      targets: bt,
      x: to.x,
      y: to.y,
      duration: ms,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.dustFx(to.x, to.y);
        this.netAnchor(to.x, to.y);
      },
    });
  }

  /** ida y vuelta medida con 'ping' / 'pong' (ms, suavizado; 0 = aún sin medir) */
  netRtt = 0;
  private netPingAt = 0;

  /** Cada ~2 s: 'ping' con la hora local; el rival responde 'pong' con la misma hora y aquí sale la ida y vuelta. */
  private netPingTick() {
    const now = performance.now();
    if (now - this.netPingAt < 2000) return;
    this.netPingAt = now;
    // hora acotada a 0..99 999 ms: el servidor recorta los números de los avisos a ±100 000 (con performance.now()
    // entero llegaba recortada y la ida y vuelta salía absurda: rtt = 0 en el log)
    this.net?.sendAction('ping', { t: now % 100_000 });
  }

  private netOnPong(t: number) {
    let rtt = (performance.now() % 100_000) - t;
    if (rtt < 0) rtt += 100_000; // dio la vuelta al tope entre el ping y el pong
    if (!Number.isFinite(rtt) || rtt < 0 || rtt > 3000) return;
    this.netRtt = this.netRtt ? this.netRtt + (rtt - this.netRtt) * 0.3 : rtt;
  }

  /**
   * Cuánto tardó en llegar este golpe (s): lo que tardó por encima del mensaje más rápido (hora del golpe en su reloj
   * frente al desfase mínimo de sus estados) + el mínimo de la red (media ida y vuelta). Acotado a 0..0,25 s.
   */
  private netHitDelay(h: HitMsg, recvAt: number): number {
    const off = this.netInterp.minOffset;
    const half = this.netRtt ? Math.min(0.25, this.netRtt / 2000) : 0;
    if (typeof h.t !== 'number' || off === null) return half;
    const extra = recvAt - h.t - off;
    // hora absurda (recortada por un servidor antiguo, reloj raro): solo la media ida y vuelta
    if (!Number.isFinite(extra) || extra < -50 || extra > 1500) return half;
    const base = this.netRtt / 2;
    return clamp((extra + base) / 1000, 0, 0.25);
  }

  /**
   * Avanza la pelota recién recibida `sec` segundos con la misma física, pero se para ANTES de su primer bote o de la
   * red: esos eventos los decide el juego normal (punto, falta, bote del saque), aquí solo se recupera el tiempo perdido.
   */
  private netAdvanceBall(sec: number) {
    if (sec <= 0.005) return;
    const s = this.ball.s;
    const dt = 1 / 240;
    for (let t = 0; t + dt <= sec; t += dt) {
      const test = { ...s };
      const ev = stepBall(test, dt);
      if (ev) break;
      Object.assign(s, test);
    }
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
  private diagReset() {
    return this.netDiag.diagReset();
  }
  private diagBotPos() {
    return this.netDiag.diagBotPos();
  }
  private diagActor(a: Actor) {
    return this.netDiag.diagActor(a);
  }
  private diagTick(dt: number) {
    return this.netDiag.diagTick(dt);
  }
  private diag2Who(a: Actor | null | undefined): string {
    return this.netDiag.diag2Who(a);
  }
  private diag2Score() {
    return this.netDiag.diag2Score();
  }
  private diag2In(k: number) {
    return this.netDiag.diag2In(k);
  }
  private diag2Frame() {
    return this.netDiag.diag2Frame();
  }
  private diag2Tick(dt: number) {
    return this.netDiag.diag2Tick(dt);
  }

  // ---------------------------------------------------------------- 2v2 ONLINE (2 humanos del mismo equipo vs 2 bots del host)
  /** el actor de la pareja remota: 0 = el otro humano; 1 y 2 = los bots rivales (el host los simula) */
  net2Actor(k: number): Actor | null {
    return k === 0 ? this.ally : (this.rivalActors[k - 1] ?? null);
  }

  /** índice de un actor para los avisos del 2v2: 0 = el otro humano, 1 y 2 = los bots del host; -1 si no es de la pareja */
  private net2Index(a: Actor): number {
    if (a === this.ally) return 0;
    const i = this.rivalActors.indexOf(a);
    return i >= 0 ? i + 1 : -1;
  }

  /**
   * ¿Este teléfono avisa de lo que le pasa a `a` (aturdido, raqueta, estrellas)? Devuelve el dato `a` que lleva el aviso
   * (vacío = es mi jugador) o null si no lo anuncia este teléfono (1v1 contra bot, el aliado remoto, los bots vistos desde el invitado).
   */
  net2Tag(a: Actor): { a?: number } | null {
    if (!this.net) return null;
    if (a === this.player) return {};
    if (this.net2host) {
      const i = this.rivalActors.indexOf(a);
      if (i >= 0) return { a: i + 1 };
    }
    return null;
  }

  /** ejecuta `fn` con `a` como el rival activo (las funciones remotas del 1v1 trabajan sobre `this.bot`) */
  private asBot<T>(a: Actor, fn: () => T): T {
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

  /**
   * 2v2 ONLINE: avisos de habilidades del compañero (data.a = 0) o de un bot del host (data.a = 1 / 2). Las cinemáticas
   * congelan este teléfono el mismo tiempo (como en el 1v1); aturdido, raqueta y estrellas se ven igual que allí.
   */
  private net2ApplyAction(m: ActionMsg) {
    if (m.kind !== 'ping' && m.kind !== 'pong') this.wdTouch();
    // el compañero (que saca) se quedó sin tiempo para sacar: falta, y la juzgo yo (host) como si fuera mía
    if (m.kind === 'serve-timeout') {
      if (this.net2host && this.server === 'player' && !this.net2IServe && (this.phase === 'serve' || this.phase === 'toss')) this.tossFault();
      return;
    }
    const k = Number(m.data?.a) || 0;
    const actor = this.net2Actor(k);
    if (!actor || this.phase === 'over') return;
    if (m.kind === 'combo-pause' || m.kind === 'precision-aim') {
      this.netRemoteComboPause(actor, m.data?.ms);
    } else if (m.kind === 'combo-ready') {
      this.starGlow(actor); // (07-12-2026) su COMBO está listo: su brillo de estrella
    } else if (m.kind === 'bump') {
      this.netRemoteBump(actor, m.data);
    } else if (m.kind === 'smash-armed') {
      if (isSmashPower(m.data?.element)) this.netRivalSmashEl = m.data.element;
      // (19-11-2026) el compañero armó su ESPECIAL: su brillo leve, con el color de su poder (updateSmashGlow)
      if (actor === this.ally) {
        this.net2MateArmed = true;
        this.net2MateEl = isSmashPower(m.data?.element) ? m.data.element : 'fire';
      }
    } else if (m.kind === 'smash-disarmed') {
      if (actor === this.ally) this.net2MateArmed = false;
    } else if (m.kind === 'emote') {
      // emote del compañero: su globo, con SU cara
      this.emotes.showRemote(String(m.data?.kind ?? ''), () => this.headPos(actor), typeof m.data?.skin === 'string' ? m.data.skin : this.skinOf(actor));
    } else if (m.kind === 'lunge') {
      this.net2Lunge(actor, m.data);
    } else if (m.kind === 'sprint-start' || m.kind === 'sprint-end') {
      this.net2Dash(actor, k, m.kind === 'sprint-start', m.data);
    } else if (m.kind === 'defensive') {
      this.net2Defensive(actor, m.data);
    } else if (m.kind === 'remate-start' || m.kind === 'remate-end') {
      this.net2Remate(actor, m.kind === 'remate-start', m.data);
    } else if (m.kind === 'smash-cine') {
      if (actor === this.ally) this.net2MateArmed = false;
      this.net2YieldCine();
      this.asBot(actor, () => this.netRemoteSmashCine(m.data));
    } else if (m.kind === 'inferno-cine') {
      const power = m.data?.power;
      if (isInfernoPower(power)) {
        if (isLegendaryInferno(power)) return; // la ULTI LEGENDARIA aún no está en el 2v2 online
        this.netRivalInferno = power;
      }
      this.net2YieldCine();
      // sin ULTI contra ULTI: la del compañero bloquea a los bots y la de un bot, a los humanos
      if (actor === this.ally) this.ultiStart('player', this.bot);
      else this.ultiStart('bot', this.player);
      this.asBot(actor, () => this.netRemoteInfernoCine(m.data));
    } else if (m.kind === 'stunned') {
      this.asBot(actor, () => this.netBotStunned(Number(m.data?.ms), m.data?.kind, m.data?.resist === true, m.data?.block === true));
    } else if (m.kind === 'racket') {
      this.asBot(actor, () => this.netRemoteRacket(m.data));
    } else if (m.kind === 'sky-launch') {
      this.skyLaunch(actor, true);
      // el compañero salió volando: el punto es del rival y lo decide el host (el invitado no juzga)
      if (this.net2host && actor === this.ally) this.pointTo('bot', '¡BUEN PUNTO!', '#ffd23f');
    }
  }

  /*
   * (19-11-2026) 2v2 ONLINE: ACCIONES del compañero vistas en este teléfono. En el 2v2 NADA se espeja y su posición ya llega por sus
   * estados (net2Tick, suavizada): aquí solo se pone su ANIMACIÓN y los EFECTOS de la acción (como los ve él), sin mover su personaje.
   * TIEMPO LENTO sigue bloqueado en el 2v2 online.
   */
  /** ESTIRADA: el clip de la estirada hacia su lado (sin espejo) y el polvo */
  private net2Lunge(a: Actor, d: ActionMsg['data']) {
    if (this.phase !== 'rally') return;
    const side = Math.sign(Number(d?.side) || 1) || 1;
    a.ch.facing = side;
    if (!a.ch.lunge(side)) a.ch.swing();
    this.dustFx(a.x, a.y);
  }

  /** DEFENSIVO de carrera (DASH): sprint con el destello y el sonido de su poder, con el mismo retraso que su posición */
  private net2Dash(a: Actor, k: number, on: boolean, d: ActionMsg['data']) {
    const delay = this.net2Rem[k]?.interp.delayMs ?? 0;
    const el: SmashPower = isSmashPower(d?.element) ? d.element : 'fire';
    const dirX = Number(d?.dirX) || 0;
    this.time.delayedCall(delay, () => {
      if (!a.ch.active) return;
      if (!on) return void a.ch.setSprint(false, 0, true);
      if (this.phase !== 'rally') return;
      a.ch.setSprint(true, dirX);
      const p = project(a.x, a.y);
      this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, a.ch.depth);
      sfx(this, dashSfx(el));
      // burst ya incluye polvo de arranque.
      const h = this.headPos(a);
      this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    });
  }

  /**
   * Los otros DEFENSIVOS (DESTELLO, teletransporte, RELÁMPAGO, SOMBRA, SUPERSALTO, VOLTERETA, PATINAJE): sus efectos de salida y de llegada, a sus
   * tiempos. Su recorrido lo dibujan sus estados (llega a donde llegó él).
   */
  private net2Defensive(a: Actor, d: ActionMsg['data']) {
    if (!d || this.phase === 'over' || d.kind === 'slowmo' || d.kind === 'perro') return; // (EMBESTIDA: aún no en 2v2 online)
    if (d.kind === 'flash') {
      this.net2YieldCine();
      this.netRemoteFlash(a, d);
      return;
    }
    const from = this.netBotPos(d.x, d.y);
    const to = this.netBotPos(d.tx, d.ty);
    if (!from || !to) return;
    const h = this.headPos(a);
    this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    const pf = project(from.x, from.y);
    const pt = project(to.x, to.y);
    const k = pf.s * VIEW.CHAR_K;
    if (d.kind === 'blink' || d.kind === 'warp' || d.kind === 'lightning') {
      // portal / destello en la salida; en la llegada, otro portal cuando reaparece
      const blink = d.kind === 'blink';
      const light = d.kind === 'lightning';
      const col = blink ? 0x45d9ff : light ? 0x4aa8ff : undefined;
      const glow = blink ? 0xd9f7ff : light ? 0xcfe8ff : undefined;
      const out = clamp(Number(d.out) || 120, 20, 600) + (light ? clamp(Number(d.chg) || 160, 30, 600) : 0);
      const inn = clamp(Number(d.in) || 120, 30, 600);
      if (blink || light) {
        this.dashFx.burst(pf.sx, pf.sy, k, a.ch.depth, col);
        this.dashFx.streak(pf.sx, pf.sy - 70 * k, pt.sx, pt.sy - 70 * k, k, a.ch.depth);
        sfx(this, 'dash-destello');
      }
      this.portalFx(from.x, from.y, col, glow);
      this.tweens.killTweensOf(a);
      a.squat = undefined;
      this.tweens.add({
        targets: a,
        warp: 0,
        duration: out,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.portalFx(to.x, to.y, col, glow);
          this.tweens.add({ targets: a, warp: 1, duration: inn, ease: 'Back.easeOut' });
        },
      });
      return;
    }
    if (d.kind === 'shadow' || d.kind === 'skate') {
      this.dashFx.burst(pf.sx, pf.sy, k, a.ch.depth);
      sfx(this, d.kind === 'shadow' ? 'dash-shadow' : 'dash-destello', d.kind === 'shadow' ? 1 : 0.7);
      a.ch.setSprint(true, Math.sign(to.y - from.y) || 1);
      this.time.delayedCall(clamp(Number(d.ms) || 300, 150, 1000), () => a.ch.active && a.ch.setSprint(false, 0, true));
      return;
    }
    if (d.kind === 'jump' || d.kind === 'flip') {
      // SUPERSALTO / VOLTERETA: despegue con polvo y el salto (altura) durante su vuelo
      this.dustFx(a.x, a.y);
      this.takeoffSquash(a);
      if (d.kind === 'jump') this.jumpTakeoffFx(a.x, a.y);
      sfx(this, 'dash-jump');
      const ms = clamp(Number(d.ms) || 300, 150, 1000);
      this.tweens.add({ targets: a, lift: 70, duration: ms / 2, yoyo: true, ease: 'Sine.easeOut', onComplete: () => (a.lift = 0) });
    }
    if (d.kind === 'meteor') {
      // (09-12-2026) METEORO del compañero / rival 2v2: despegue de fuego, sube alto y cae con la explosión (su recorrido llega por los estados)
      // (10-12-2026, usuario) con `prep`: antes, en el suelo, los cuadros 1 y 2 de golpes-8 (como en su teléfono); despega con el 4
      const prepMs = clamp(Number(d.prep) || 0, 0, 1000);
      const prepping = prepMs > 0 && a.ch.rematePose(0);
      if (prepping) this.time.delayedCall(Math.min(prepMs, METEOR_PREP.f1 * 1000), () => a.ch.active && a.ch.rematePose(1));
      else {
        meteorTakeoff(this, a.x, a.y);
        sfx(this, 'jump-super-smash', 0.55); // (10-12-2026, usuario) el sonido del salto del SUPER SMASH
      }
      const ms = clamp(Number(d.ms) || 600, 150, 1000);
      const st = { k: 0 };
      const jump = { f: 0 }; // (09-12-2026, usuario) los cuadros del salto del SUPER SMASH
      this.tweens.add({
        targets: st, k: 1, duration: ms, ease: 'Linear', delay: prepping ? prepMs : 0,
        onStart: () => {
          if (!prepping) return;
          meteorTakeoff(this, a.x, a.y);
          sfx(this, 'jump-super-smash', 0.55);
        },
        onUpdate: () => {
          const po = meteorPose({ x: 0, y: 0 }, { x: 0, y: 0 }, st.k);
          a.lift = po.lift * 0.6;
          applySuperJump(a.ch, st.k, jump);
          meteorTrail(this, a.x, a.y, a.lift, a.ch.depth, po.falling);
        },
        onComplete: () => {
          a.lift = 0;
          a.ch.releaseRemate();
          if (this.phase !== 'over') this.meteorLandFx(a.x, a.y, false, a);
        },
      });
    }
    if (d.kind === 'wings') {
      // (03-12-2026) ALAS DE FUEGO del compañero / rival 2v2: despegue de fuego, alas durante el vuelo y caída con explosión
      wingsTakeoff(this, a.x, a.y);
      sfx(this, 'jump-super-smash', 0.55); // (10-12-2026, usuario) el sonido del salto del SUPER SMASH
      const ms = clamp(Number(d.ms) || 400, 150, 1000);
      attachFireWings(this, a.ch, ms + 60, a === this.ally || a === this.player); // (10-12-2026) tu compañero va de espaldas: alas delante
      // (09-12-2026, usuario) los cuadros del salto del SUPER SMASH durante el vuelo
      const jump = { f: 0 };
      this.tweens.addCounter({ from: 0, to: 1, duration: ms, onUpdate: (tw) => applySuperJump(a.ch, tw.getValue() ?? 0, jump) });
      this.tweens.add({
        targets: a, lift: 95, duration: ms / 2, yoyo: true, ease: 'Sine.easeOut', onComplete: () => {
          a.lift = 0;
          a.ch.releaseRemate();
          if (this.phase !== 'over') this.wingsLandFx(a.x, a.y, false, a);
        }
      });
    }
  }

  /** REMATE del globo del compañero: raqueta arriba y su salto hasta el contacto; al terminar, vuelve al suelo (sin cámara lenta aquí) */
  private net2Remate(a: Actor, on: boolean, d: ActionMsg['data']) {
    if (a !== this.ally) {
      if (on) {
        if (this.phase === 'rally' && !a.remoteRemate) this.riseRemoteRemate(a, clamp(Number(d?.t) || 0.4, 0.12, 0.8), Number.isFinite(Number(d?.cz)) ? clamp(Number(d?.cz), 22, 700) : REMATE.contactZ);
      } else if (a.remoteRemate) {
        a.remoteRemate.ended = true;
        a.remoteRemate.rise?.pause();
        if (d?.grade === 'whiff') {
          this.stopRemoteRemate(a);
          this.strikeRivalRemate(a);
        } else if (d?.grade === 'cancel') {
          this.stopRemoteRemate(a);
          a.ch.releaseRemate();
          this.tweens.add({ targets: a, lift: 0, duration: 220, ease: 'Quad.easeIn' });
        }
      }
      return;
    }
    if (on) {
      if (this.phase !== 'rally') return;
      const T = clamp(Number(d?.t) || 0.4, 0.12, 0.8);
      a.ch.remateHold();
      defFx.superSmashTakeoff(this, a.x, a.y, a.ch.depth);
      this.tweens.add({ targets: a, lift: REMATE.jump, duration: T * 1000, ease: 'Sine.easeOut' });
      return;
    }
    a.ch.releaseRemate();
    this.tweens.add({ targets: a, lift: 0, duration: 220, ease: 'Quad.easeIn' });
  }

  /**
   * (19-11-2026) CARRERA de cinemáticas en el 2v2 online: los dos teléfonos lanzaron su ESPECIAL / ULTI sobre la misma pelota antes de recibir la
   * del otro. Gana la del ANFITRIÓN (como los golpes casi a la vez): el invitado CANCELA la suya (su golpe no sale; el ESPECIAL sigue armado y la
   * ULTI se aborta como al cancelarla) y muestra la remota. El anfitrión ignora la del invitado (cineLock en netRemote*), así los dos ven lo mismo.
   */
  private net2YieldCine() {
    if (this.net2host || !this.cine.active || this.netRemoteCine || this.legend) return;
    this.diag?.log('cine-yield', { phase: this.phase });
    this.cine.cancel();
  }

  /** estado remoto (del otro humano o de un bot) → su cola de suavizado */
  private net2OnState(st: StateMsg) {
    const k = st.a ?? 0;
    const r = this.net2Rem[k];
    if (!r || this.entering) return;
    this.netLastMsgAt = performance.now();
    this.diag2In(k);
    r.last = st;
    r.interp.push(st.t, performance.now(), st);
  }

  /** pone a un actor remoto exactamente en (x, y) (sin suavizado desde donde estaba) */
  private net2Anchor(k: number, x: number, y: number) {
    const r = this.net2Rem[k];
    if (r) r.interp.reset(performance.now(), { x, y, moving: false, dirX: 0, facing: r.last?.facing ?? (k === 0 ? 1 : -1), charging: false, stunned: false });
  }

  /** cada fotograma: mueve y anima a los actores remotos (el compañero; en el invitado, también los 2 bots) con la posición suavizada */
  private net2Tick(dt: number) {
    const keys = this.net2host ? (this.allyRemote ? [0] : []) : [0, 1, 2];
    const now = performance.now();
    for (const k of keys) {
      const a = this.net2Actor(k);
      const r = this.net2Rem[k];
      if (!a || !r || this.entering) continue;
      if (a.stun > 0) a.stun -= dt;
      if (this.phase === 'over' || this.phase === 'pointover' || this.paused) {
        a.ch.setMoving(false, 0);
        a.ch.setCharging(false);
        continue;
      }
      const smp = r.interp.sample(now);
      if (smp) {
        const x0 = a.x;
        const y0 = a.y;
        a.x = smp.x;
        a.y = smp.y;
        if (a.remateLanding) this.limitRemoteRemateDrift(a, x0, y0, dt);
      }
      if (a.remateLanding) continue;
      const st = smp?.snap ?? r.last;
      if (!st) continue;
      const moving = smp ? !smp.stale && (st.moving || smp.speed > PLAYER_SPEED * MOTION.moveMin) : st.moving;
      const speedK = smp ? smp.speed / PLAYER_SPEED : undefined;
      a.ch.setMoving(moving, st.dirX, moving && speedK !== undefined ? Math.max(speedK, MOTION.moveMin) : speedK);
      a.ch.setCharging(st.charging && !moving);
      a.ch.facing = st.facing;
    }
  }

  /** host: manda a su compañero el estado de los 2 bots (~20 Hz; quietos, un latido cada 250 ms) */
  private net2SendBots() {
    if (!this.net || !this.net2host || this.rivalActors.length < 2) return;
    const now = this.time.now;
    for (let i = 0; i < 2; i++) {
      const a = this.rivalActors[i];
      const s = this.net2BotSend[i];
      const dist = Math.hypot(a.x - s.x, a.y - s.y);
      const moving = dist > 0.6;
      if (now - s.at < (moving ? 50 : 250)) continue;
      const dx = a.y - s.y;
      s.at = now;
      s.x = a.x;
      s.y = a.y;
      s.moving = moving;
      this.net.sendState({ t: performance.now(), x: a.x, y: a.y, moving, dirX: Math.abs(dx) > 0.3 ? Math.sign(dx) : 0, facing: a.ch.facing, charging: false, stunned: a.stun > 0, a: i + 1 });
    }
  }

  /** golpe remoto del 2v2: del otro humano (sin `a`) o de un bot del host (`a` = 1 / 2). La pelota llega ya sin espejar. */
  private net2ApplyHit(h: HitMsg, recvAt?: number, heldSec = 0) {
    if (this.phase === 'over' || !this.ally) return;
    if (h.impact) h = { ...h, power: false, inferno: false }; // (19-11-2026) la devolución floja de un impacto nunca es bola de poder
    const isBot = h.a === 1 || h.a === 2;
    const actor = isBot ? this.rivalActors[(h.a as number) - 1] : this.ally;
    if (!actor) return;
    // golpes simultáneos: el host manda. Si ya golpeó hace poco, el golpe del invitado se descarta (él recibirá el del host)
    if (this.net2host && !isBot && performance.now() - this.net2HostHitAt < 250) {
      this.diag?.log('hit2-drop', { kind: h.kind, since: performance.now() - this.net2HostHitAt, phase: this.phase });
      return;
    }
    // el que golpea está en su cinemática (aquí congelada el mismo tiempo): su golpe se aplica al terminar, una sola vez
    if (this.netRemoteCine) {
      // al aplicarlo, la pelota avanza lo que estuvo retenido (la del que golpeó ya va por delante) más lo que tardó en llegar
      const got = performance.now();
      const at = recvAt ?? got;
      this.netDeferred.push(() => this.net2ApplyHit(h, at, heldSec + (performance.now() - got) / 1000));
      return;
    }
    this.duelAbort('hit');
    this.netEarlyStart();
    this.netApplying = true;
    actor.x = h.x;
    actor.y = h.y;
    this.net2Anchor(isBot ? (h.a as number) : 0, h.x, h.y);
    if (isBot) {
      this.bot = actor;
      const idx = (h.a as number) - 1;
      this.brain = this.rivalBrains[idx];
      this.ai = this.brain.ai;
    }
    const s = this.ball.s;
    s.x = h.ball.x;
    s.y = h.ball.y;
    s.z = h.ball.z;
    s.vx = h.ball.vx;
    s.vy = h.ball.vy;
    s.vz = h.ball.vz;
    s.damp = h.ball.damp;
    s.fric = h.ball.fric;
    s.g = h.ball.g;
    s.back = h.ball.back;
    s.backBounced = undefined;
    s.ay = h.ball.ay;
    if (recvAt !== undefined && !(h.kind === 'hit' && this.net2host && this.rallyRemaining === 0)) {
      this.netAdvanceBall(Math.min(0.6, this.netHitDelay(h, recvAt) + heldSec));
    }
    // ESPECIAL / ULTI: la bola con el poder de quien la lanzó (viene en el golpe; sin él, el último que armó el compañero / el kit del bot)
    const elSmash = isSmashPower(h.el) ? h.el : isBot ? this.botKit.smash : this.netRivalSmashEl;
    const elUlti: InfernoElement = isInfernoPower(h.el) ? h.el : isBot ? this.botKit.inferno : infernoElementFor(this.net!.opponent.skin, this.netRivalInferno);
    if (h.power && !h.inferno) this.setSmashFlight(elSmash);
    this.ball.setPower(h.power || h.inferno);
    this.ball.setKind(h.shotKind as ShotKind, h.charged);
    this.ball.setSpinServeTrail(h.kind === 'serve' && !!h.serveSpin);
    this.ball.setComboSpin(!!h.spinCombo);
    const comboPassive = h.combo ? this.passiveFor(actor)?.id : undefined;
    if (comboPassive === 'precision') this.ball.setComboPrecision(true);
    this.ball.setMaxCharge(!!h.shock && !h.power && !h.inferno);
    if (h.rallyFault) this.rallyForcedShot = h.rallyFault;
    this.recordHit(isBot ? 'bot' : 'player', h.defensive);
    if (this.isRemoteMaxSide(h)) this.returnShove = { receiver: isBot ? 'player' : 'bot', extraMs: 0 };
    this.bounces = 0;
    this.phase = 'rally';
    let fx: number;
    if (h.kind === 'serve') {
      this.serving = true;
      this.serveLet = false;
      this.serveNetLoss = false;
      this.serveCtl.state = 'SERVE_RESULT';
      this.hideServeHint();
      this.serveAim.setVisible(false);
      fx = actor.ch.swing();
      this.announceServeSpeed(h.serveExact === true || undefined); // 2v2 online: el saque de un bot del host o del compañero, visto aquí
    } else if (h.impact) {
      this.serving = false;
      fx = -1;
    } else {
      this.serving = false;
      if (h.lunge) {
        const side = Math.sign(h.lunge);
        actor.ch.facing = side;
        fx = actor.ch.lunge(side) ? 0 : actor.ch.swing();
      } else {
        const flashed = this.consumeRemoteFlashSwing(actor, h);
        const rivalRemate = actor.remoteRemate && h.special && h.overhead && !h.power && !h.inferno;
        if (rivalRemate) this.stopRemoteRemate(actor);
        fx = this.isRemoteAerialDefensive(h) ? this.aerialDefensiveSwing(actor, h.ball.z)
          : rivalRemate ? this.strikeRivalRemate(actor) : flashed ? 0 : actor.ch.swing(h.power || h.charged, h.overhead, h.special ?? (h.power && h.overhead), h.volley, false, h.combo && comboPassive !== 'agility', h.power && !h.inferno);
        if (h.power && !h.inferno && !flashed) actor.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS);
      }
    }
    if (h.combo) this.netComboHitFx(actor, h, fx);
    const fxEl = h.inferno ? elUlti : h.power ? elSmash : undefined;
    if (h.defensive && !h.power && !h.inferno) this.defensiveFxUntil = this.time.now + 1500;
    if (fx >= 0) this.hitFxAt(fx, h.ball.x, h.ball.y, h.ball.z, h.power || h.inferno, 0.15, !!h.inferno, fxEl, h.kind === 'serve' ? 'ball-saque-1' : h.combo ? 'disparo' : undefined, !!h.chargePerfect); // (cambio 928) COMBO en red: disparo
    if (fx >= 0 && h.kind === 'serve' && h.serveExact) this.time.delayedCall(fx, () => this.powerServeFx(h.ball.x, h.ball.y, h.ball.z, actor === this.ally)); // (08-12-2026) saque EXACTO
    if (h.inferno) {
      // ULTI: esfera de fuego en vuelo, explosión, sacudida y sonido (los mismos que ve quien la lanza)
      this.infernoFlight = true;
      this.infernoBounced = false;
      this.ball.quietFx = true;
      this.infernoEl = elUlti;
      this.fire.setElement(elUlti);
      const b = project(s.x, s.y, s.z);
      infernoImpactFx(this, b.sx, b.sy, b.s, elUlti);
      infernoShake(this);
      infernoSound.impact(this, elUlti);
    }
    this.netApplying = false;
  }

  /** el compañero se cortó o se rindió: un BOT juega por él; si fue un corte, al volver recupera su personaje */
  private net2MateAway(gone: boolean) {
    if (!this.net2host) return;
    const mateWasServing = this.server === 'player' && !this.net2IServe; // (antes de cambiar allyRemote: net2ServerIsHost lo mira)
    this.diag?.log('mate-away', { gone, mateWasServing, phase: this.phase, score: this.diag2Score() });
    this.allyRemote = false;
    if (this.ally) {
      this.ally.ch.setMoving(false, 0);
      this.ally.ch.setCharging(false);
    }
    showSideNotice(this, gone ? 'Tu compañero se rindió · juega un BOT' : 'Compañero desconectado · juega un BOT', 0xff9a1f, 1800);
    // si le tocaba sacar a él y aún no sacó, saca el host (el bot aliado no saca): se vuelve a colocar el punto
    if (mateWasServing && (this.phase === 'serve' || this.phase === 'toss')) {
      this.serveCtl.reset();
      this.phase = 'pointover';
      this.startPoint(this.faults > 0);
    }
  }

  /**
   * (19-11-2026, usuario) 2v2 ONLINE: se fue el ANFITRIÓN y este teléfono PASA A SER el anfitrión (el servidor ya lo cambió: MatchNet.role).
   * Desde aquí simula a los 2 bots y juzga los puntos (net2host / simBots miran el rol); el personaje del que se fue lo juega el bot aliado
   * (allyRemote = false) y se REJUEGA el punto en curso desde el marcador oficial (netResume), así nada queda a medias.
   */
  private net2Promoted(sc: ScoreMsg) {
    if (!this.net2 || this.phase === 'over') return;
    this.diag?.log('promoted', { role: this.net?.role, phase: this.phase, score: this.diag2Score(), official: `${sc.points.host}-${sc.points.guest} / ${sc.games.host}-${sc.games.guest}` });
    this.allyRemote = false;
    if (this.ally) {
      this.ally.ch.setMoving(false, 0);
      this.ally.ch.setCharging(false);
    }
    // los bots dejan de llegar por la red: sus colas de suavizado se vacían y sus cerebros empiezan desde su sitio actual
    for (const r of this.net2Rem) r.interp.clear();
    this.rivalActors.forEach((a, i) => this.rivalBrains[i]?.ai.reset(a.x, a.y));
    this.banner('EL ANFITRIÓN SE FUE', '#ffd23f', 44, 1100);
    this.time.delayedCall(900, () => this.sys.isActive() && showSideNotice(this, 'Sigues tú · tu compañero lo juega un BOT', 0xff9a1f, 2000));
    this.netResume(sc);
  }

  private net2MateBack(sc?: ScoreMsg) {
    if (!this.net2host || !this.ally) return;
    this.diag?.log('mate-back', { phase: this.phase, score: this.diag2Score() });
    this.allyRemote = true;
    this.net2Anchor(0, this.ally.x, this.ally.y);
    showSideNotice(this, 'Tu compañero volvió', 0x5dff8a, 1500);
    if (sc) this.netResume(sc); // los dos rejuegan el punto desde el marcador oficial, como en el 1v1
  }
  /** ¿El que saca ahora lo hace desde OTRO teléfono? (1v1: el rival; 2v2 online: el compañero humano cuando le toca; los bots los simula el host) */
  private netRemoteServes() {
    return this.net2 ? this.server === 'player' && !this.net2IServe : this.server === 'bot';
  }

  /** El rival está AHORA en (x, y): la interpolación se muestra desde ahí (golpe, teletransporte, cinemática). */
  /**
   * (02-12-2026) Desliza el DIBUJO del rival desde donde se veía (`dx`, `dy` = desfase respecto a su posición nueva) en vez de saltar: se suma a lo
   * que quede del deslizamiento anterior; dura `ms` o más si la distancia es grande (hasta NET_SLIDE_MAX_MS). Más de NET_SLIDE_MAX px: salto.
   */
  private netSlide(dx: number, dy: number, ms: number, compose = true) {
    const now = performance.now();
    const sn = this.netSnap;
    let x = dx;
    let y = dy;
    if (compose && sn && sn.ms !== NET_POINT_SLIDE_MS) {
      const k = 1 - (now - sn.at) / (sn.ms ?? NET_SNAP_MS);
      if (k > 0) {
        x += sn.x * k * k;
        y += sn.y * k * k;
      }
    }
    const d = Math.hypot(x, y);
    this.netSnap = d > 2 && d < NET_SLIDE_MAX ? { x, y, at: now, ms: Math.max(ms, Math.min(NET_SLIDE_MAX_MS, 110 + d * 0.55)) } : null;
  }

  netAnchor(x: number, y: number) {
    this.diagCause = 'anchor';
    this.netPrevSmp = null; // la interpolación vuelve a empezar aquí: no es un salto
    const r = this.netRemote;
    this.netInterp.reset(performance.now(), { x, y, moving: false, dirX: 0, facing: r?.facing ?? -1, charging: false, stunned: r?.stunned ?? false });
  }

  /** Carga del rival vista desde aquí: aro en el suelo, brillo del cuerpo y la raqueta y, al máximo, chispas (como las suyas). */
  private rivalChargeFx(dt: number) {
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

  /** El rival sacó o golpeó antes de que aquí empezara el punto (retardo): se empieza ya. */
  private netEarlyStart() {
    if (this.phase === 'pointover' || this.phase === 'intro') this.startPoint(this.netNextSecond);
  }

  /** Golpe / saque del rival: se aplica como un golpe del bot (pelota, animación y efectos de siempre). */
  /** `recvAt` = llegada (performance.now); sin él (golpe aplicado tras una cinemática) no se compensa el retraso. */
  private netApplyHit(h: HitMsg, recvAt?: number) {
    this.wdTouch();
    if (this.phase === 'over') return;
    if (h.rallyFault && this.legend?.att === 'bot') this.legendCancel();
    // (17-11-2026) ULTI LEGENDARIA propia en curso: su devolución (el impacto) se aplica al terminar la cinemática
    if (this.legend && this.legend.att === 'player') {
      this.legendTodo.push(() => this.netApplyHit(h));
      return;
    }
    // (17-11-2026) su golpe de la ULTI LEGENDARIA llegó tarde: ya se vio (y se aplicó el impacto) en la cinemática
    if (h.inferno && !h.rallyFault && performance.now() < this.legendDropHitUntil) return;
    this.duelAbort('hit'); // el golpe del ganador del duelo (o cualquier golpe del rival) cierra el duelo y se aplica normal
    this.netRemoteRemate(false, undefined, !!h.special && h.overhead && !h.power && !h.inferno);
    this.netEndBotFly(true); // su golpe llegó: la SOMBRA / SUPERSALTO ya terminó en su teléfono
    // el rival está en su cinemática (aquí congelada el mismo tiempo): su golpe se aplica al terminar, una sola vez
    if (this.netRemoteCine) {
      this.netDeferred.push(() => this.netApplyHit(h));
      return;
    }
    this.netEarlyStart();
    // El impacto que le quitó la raqueta puede llegar después del aviso de pérdida. Un golpe de raqueta requiere recuperarla.
    if (this.bot.racket && !h.impact) return;
    this.netApplying = true;
    const bt = this.bot;
    // golpe: sigue desde el punto del contacto, pero el dibujo se DESLIZA hasta ahí (NET_SNAP_MS) en vez de saltar: aquí
    // el rival va ~100-150 ms por detrás y el salto se notaba (65-120 px)
    const offX = bt.x - h.x;
    const offY = bt.y - h.y;
    this.netSlide(offX, offY, NET_SNAP_MS, false); // offX ya es desde el DIBUJO (lleva el desfase en curso)
    bt.x = h.x;
    bt.y = h.y;
    if (performance.now() >= this.netBotLockUntil) this.netAnchor(h.x, h.y);
    const s = this.ball.s;
    s.x = h.ball.x;
    s.y = h.ball.y;
    s.z = h.ball.z;
    s.vx = h.ball.vx;
    s.vy = h.ball.vy;
    s.vz = h.ball.vz;
    s.damp = h.ball.damp;
    s.fric = h.ball.fric;
    s.g = h.ball.g; // gravedad propia del globo disparado
    s.back = h.ball.back; // DROP SHOT 0 del rival
    s.backBounced = undefined;
    s.ay = h.ball.ay; // curva del saque con efecto (ya espejada por MatchNet)
    // la pelota llega con el retraso de la red: se avanza lo que tardó el mensaje (sin pasar su bote ni la red)
    if (recvAt !== undefined && !(h.kind === 'hit' && this.net?.role === 'host' && this.rallyRemaining === 0)) {
      const adv = this.netHitDelay(h, recvAt);
      // (21-11-2026, log online: adelantos de hasta 178 ms = la pelota saltaba un trecho) se adelanta de golpe solo hasta NET_BALL_JUMP;
      // el resto lo recupera el rally corriendo un poco más rápido (netBallCatch)
      const now0 = Math.min(adv, NET_BALL_JUMP);
      this.netAdvanceBall(now0);
      this.netBallCatch = adv - now0;
      this.diag?.log('hit-apply', { kind: h.kind, adv: adv * 1000, rtt: this.netRtt, off: this.netInterp.minOffset ?? -1, t: h.t, bx: h.x, by: h.y, from: this.diagBotPos() });
    }
    this.diagCause = 'hit';
    // bola de fuego (SMASH / INFERNO del rival): al alcanzarla, el impacto de siempre (aturdido + devolución floja)
    // (19-11-2026) la devolución floja de un impacto (`impact`) nunca es una bola de poder, aunque llegue marcada
    if (h.impact) {
      h = { ...h, power: false, inferno: false };
    }
    if (h.power && !h.inferno) this.setSmashFlight(this.netRivalSmashEl); // su SMASH, con el poder que armó
    this.ball.setPower(h.power || h.inferno);
    if (h.power) this.netRivalArmed = false; // su ESPECIAL ya salió
    this.ball.setKind(h.shotKind as ShotKind, h.charged);
    this.ball.setSpinServeTrail(h.kind === 'serve' && !!h.serveSpin);
    this.ball.setComboSpin(!!h.spinCombo);
    this.ball.setMaxCharge(!!h.shock && !h.power && !h.inferno); // su golpe cargado al máximo se ve igual aquí
    if (h.shock && !h.power && !h.inferno && h.shotKind === 'lob') {
      this.maxLob = { hitter: 'bot' }; // su GLOBO DISPARADO: la cámara se aleja igual
      this.maxLobWide = Math.abs(h.x - NET_X) < NET_DUEL.netGap + 40; // el del duelo sale desde la red
    }
    // GLOBO DISPARADO del duelo (sale desde la red): sobre el que defiende, pegado a la red, pasa por su alcance; no se alcanza hasta que pasa
    if (h.shock && h.shotKind === 'lob' && Math.abs(h.x - NET_X) < NET_DUEL.netGap + 40) this.duelLobUntil = performance.now() + NET_DUEL.lobGraceMs;
    // si me lo manda así (ni cortita, globo, estirada ni respuesta a la ULTI), al devolverlo retrocedo un poco: lo aplico yo y lo aviso
    const maxSide = this.isRemoteMaxSide(h);
    const zoneShove = this.zone.active('bot') && !h.power && !h.inferno && !h.impact && !h.rallyFault && h.shotKind !== 'drop';
    this.maxPushOn = !maxSide && !zoneShove && h.kind === 'hit' && !!h.shock && !h.power && !h.inferno && !h.impact && !h.lunge && h.shotKind !== 'drop' && h.shotKind !== 'lob' ? 'player' : null;
    if (h.rallyFault) this.rallyForcedShot = h.rallyFault;
    this.recordHit('bot', h.defensive);
    if (maxSide || zoneShove) this.returnShove = { receiver: 'player', extraMs: 0, ...(maxSide ? {} : { zone: 'bot' as ZoneSide }) }; // (09-12-2026) la de la ZONA, según su DERRIBAR
    // (cambio 932) su COMBO (1v1 online): al devolverlo quedo arrastrado lo que dio su figura (hasta el doble de la ZONA y el doble de distancia)
    if (h.combo && h.comboPush && !this.doubles) this.returnShove = { receiver: 'player', extraMs: h.comboPush - ZONE_PUSH_MS, distanceK: 1 + Math.min(1, h.comboPush / COMBO_PUSH_MAX_MS) };
    this.bounces = 0;
    this.phase = 'rally';
    let fx: number;
    if (h.kind === 'serve') {
      this.serving = true;
      this.serveLet = false;
      this.serveNetLoss = false;
      this.serveCtl.state = 'SERVE_RESULT';
      this.hideServeHint();
      this.serveAim.setVisible(false);
      fx = bt.ch.swing();
      this.announceServeSpeed(h.serveExact === true || undefined); // 1v1 online: el saque del rival, visto aquí (la pelota ya trae su velocidad)
    } else if (h.impact) {
      // devolución floja del impacto de fuego: el aturdido ('stunned') ya se está viendo; sin animación ni destello de golpe
      this.serving = false;
      fx = -1;
    } else if (h.lunge) {
      // estirada: lado espejado (su derecha es nuestra izquierda); sin hoja de estirada, el golpe de siempre
      this.serving = false;
      const side = -Math.sign(h.lunge);
      bt.ch.facing = side;
      // ya se tiró con su aviso 'lunge': no se repite la estirada (solo el efecto del contacto)
      if (performance.now() - this.netLungeAt < 900) fx = 0;
      else fx = bt.ch.lunge(side) ? 0 : bt.ch.swing();
    } else {
      // animación exacta: los mismos datos (cargado / remate / volea / smash) que usó el emisor
      this.serving = false;
      const flashed = this.consumeRemoteFlashSwing(bt, h);
      const rivalRemate = bt.remoteRemate && h.special && h.overhead && !h.power && !h.inferno;
      if (rivalRemate) this.stopRemoteRemate(bt);
      const comboStroke = h.combo && this.passiveFor(bt)?.id !== 'agility';
      fx = this.isRemoteAerialDefensive(h) ? this.aerialDefensiveSwing(bt, h.ball.z)
        : rivalRemate ? this.strikeRivalRemate(bt) : flashed ? 0 : bt.ch.swing(h.power || h.charged, h.overhead, h.special ?? (h.power && h.overhead), h.volley, false, comboStroke, h.power && !h.inferno);
      if (h.power && !h.inferno && !h.impact && !flashed) bt.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS); // (20-11-2026, usuario) ESPECIAL del rival online
    }
    if (h.combo) this.netComboHitFx(bt, h, fx);
    // sonido propio: saque y remate del globo; el resto, golpe-fuerte
    const netSnd = h.kind === 'serve' ? 'ball-saque-1' : h.combo ? 'disparo' : h.special && h.overhead && !h.power && !h.inferno ? 'ball-saque-2' : undefined;
    const { x: contactX, y: contactY, z: contactZ } = h.ball;
    if (h.defensive && !h.power && !h.inferno) this.defensiveFxUntil = this.time.now + 1500;
    if (fx >= 0) this.hitFxAt(fx, contactX, contactY, contactZ, h.power || h.inferno, 0.15, !!h.inferno, h.inferno ? infernoElementFor(this.vsOpp?.skin, this.netRivalInferno) : h.power ? this.netRivalSmashEl : undefined, netSnd, !!h.chargePerfect);
    if (fx >= 0 && h.kind === 'serve' && h.serveExact) this.time.delayedCall(fx, () => this.powerServeFx(contactX, contactY, contactZ, false)); // (08-12-2026) su saque EXACTO
    // (20-11-2026, usuario) remate normal del rival (sin globo ni poder): el mismo impacto que ve él
    if (fx >= 0 && h.overhead && h.charged && !h.power && !h.inferno && !h.special && !this.netRemateGrade) {
      this.time.delayedCall(fx, () => this.simpleSmashImpact(contactX, contactY, contactZ, false));
    }
    // REMATE del globo del rival: la misma onda, sacudida y, si fue justo al cierre del aro, SMASH! dorado
    const rg = this.netRemateGrade;
    this.netRemateGrade = null;
    if (fx >= 0 && rg) {
      const pr = project(contactX, contactY, contactZ);
      this.time.delayedCall(fx, () => {
        this.ball.setImpactTrail(rg === 'perfect' ? 1 : 0.9, rg === 'perfect' ? 0xffd23f : 0xffffff);
        this.cameras.main.shake(rg === 'perfect' ? 240 : 150, rg === 'perfect' ? 0.017 : 0.01);
        for (const [d, col] of [[0, 0xffffff], [90, 0xffd23f]] as const) {
          const ring = this.add.ellipse(pr.sx, pr.sy, 40 * pr.s, 26 * pr.s).setStrokeStyle(7 * pr.s, col, 0.95).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
          this.tweens.add({ targets: ring, scale: 7, alpha: { from: 0.95, to: 0 }, duration: 480, delay: d, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
        }
        if (rg === 'perfect') {
          superSmashFx(this, pr.sx, pr.sy);
          this.showBotSuperSmash();
        } else {
          this.simpleSmashImpact(contactX, contactY, contactZ, false); // remate flojo: impacto contra la pelota (sprite del saque)
          this.simpleSmashText(bt, 0); // (29-11-2026, usuario) smash simple
        }

      });
    }
    // cortita cargada del rival: el mismo aviso que ve él sobre su personaje
    if (fx >= 0 && h.charged && h.shotKind === 'drop') {
      this.time.delayedCall(fx, () => {
        const hd = this.headPos(bt);
        this.popText(hd.x, hd.y - 10, 'CORTITA', '#ff9aa3', 30);
      });
    }
    if (fx >= 0 && h.shock) {
      const pc = project(s.x, s.y, s.z);
      this.time.delayedCall(fx, () => {
        shockFx(this, pc.sx, pc.sy, pc.s);
        sfx(this, 'electricidad', 0.8); // choque eléctrico del golpe cargado al 100 %
        this.maxContactFlash(pc.sx, pc.sy, pc.s);
      });
    }
    if (h.inferno) {
      // INFERNO DRIVE: esfera de fuego en vuelo, explosión, sacudida y sonido, como en el teléfono del rival
      this.infernoFlight = true;
      this.infernoBounced = false;
      this.ball.quietFx = true;
      // la bola del rival es la de SU poder (llega con 'inferno-cine'); si no llegó, la de su personaje (Mai = hielo)
      this.infernoEl = infernoElementFor(this.vsOpp?.skin, this.netRivalInferno);
      this.fire.setElement(this.infernoEl);
      const b = project(s.x, s.y, s.z);
      infernoImpactFx(this, b.sx, b.sy, b.s, this.infernoEl);
      infernoShake(this);
      infernoSound.impact(this, this.infernoEl);
    }
    if (h.power || h.inferno) {
    }
    this.netApplying = false;
  }

  private netApplyAction(a: ActionMsg) {
    if (a.kind === 'like') return this.netLike(a.data); // (09-12-2026) ME GUSTA del 2v2 (también tras el partido)
    // (07-12-2026) el DEFENSIVO del rival no se activó: su motivo sobre él (una vez cada 5 s)
    if (a.kind === 'def-fail') return this.defFail('bot', String(a.data?.c ?? ''), true);
    if (a.kind !== 'ping' && a.kind !== 'pong') this.wdTouch();
    if (a.kind === 'rally-clock') {
      if (this.net?.role === 'guest' && this.phase === 'rally' && (this.netPtOff || a.data?.pt === this.netPt) && this.rallyRemaining === null) {
        this.rallyRemaining = Math.max(0, RALLY_LIMIT.countdown - this.netRtt / 2000);
      }
      return;
    }
    const bt = this.bot;
    // (17-11-2026) ULTI LEGENDARIA propia en curso: su aturdido y su raqueta se ven al terminar la cinemática
    if (this.legend && this.legend.att === 'player' && (a.kind === 'stunned' || a.kind === 'racket')) {
      this.legendTodo.push(() => this.netApplyAction(a));
      return;
    }
    // 2v2 online: el ritmo de la red y el saque del host siguen su camino de siempre; las habilidades del compañero y de los bots, por net2ApplyAction
    // (las demás acciones del compañero —defensivos, estirada, remate…— aún no se muestran)
    if (this.net2 && a.kind !== 'toss' && a.kind !== 'ping' && a.kind !== 'pong' && a.kind !== 'catch' && a.kind !== 'serve-swing') {
      this.net2ApplyAction(a);
      return;
    }
    if (a.kind === 'toss') {
      const kind = (a.data?.kind as ServeKind) ?? 'normal';
      this.netEarlyStart();
      if (!this.netRemoteServes()) return;
      if (this.phase === 'serve') this.beginToss(kind);
      else this.netPendingToss = kind;
    } else if (a.kind === 'lunge') this.netRemoteLunge(a.data);
    else if (a.kind === 'timing') this.netRemoteTiming(a.data);
    else if (a.kind === 'ping') this.net?.sendAction('pong', { t: Number(a.data?.t) || 0 });
    else if (a.kind === 'pong') this.netOnPong(Number(a.data?.t));
    else if (a.kind === 'serve-swing') {
      // golpe del saque del rival: del lanzamiento al clip del golpe y su salto (como en su teléfono)
      if (this.netRemoteServes() && this.phase === 'toss') {
        const sa = this.srvActor();
        sa.ch.serveRelease();
        this.serveJump(sa, sa.ch.serveContactDelay());
      }
    } else if (a.kind === 'catch') {
      if (this.netRemoteServes() && this.phase === 'toss') {
        this.netApplying = true;
        this.catchBall();
        this.netApplying = false;
      }
    } else if (a.kind === 'sprint-start') {
      // DASH del rival: carrera de sprint + el mismo destello y sombras que ve quien lo hace (DashFx).
      // Su posición se dibuja netInterp.delayMs en el pasado: el sprint arranca cuando aquí empieza a correr (antes
      // corría en el sitio y la frenada caía con el cuerpo aún lanzado).
      const dirX = -(Number(a.data?.dirX) || 0);
      if (isSmashPower(a.data?.element)) this.netRivalSmashEl = a.data.element; // su poder equipado, antes de que arme el primer ESPECIAL
      const hitter = this.lastHitter;
      this.time.delayedCall(this.netInterp.delayMs, () => {
        if (this.phase !== 'rally' || this.lastHitter !== hitter) return; // ya golpeó o acabó el punto: el golpe manda
        bt.ch.setSprint(true, dirX);
        const p = project(bt.x, bt.y);
        this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
        sfx(this, dashSfx(this.netRivalSmashEl));
        this.dustFx(bt.x, bt.y);
        const h = this.headPos(bt);
        this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
        this.netBotDash = { t: 0, ghosts: 0 };
      });
    } else if (a.kind === 'sprint-end') {
      // frenada, como en su teléfono, con el mismo retraso que su posición
      this.time.delayedCall(this.netInterp.delayMs, () => {
        bt.ch.setSprint(false, 0, true);
        this.netBotDash = null;
      });
    }
    else if (a.kind === 'defensive') this.netRemoteDefensive(a.data);
    else if (a.kind === 'racket') this.netRemoteRacket(a.data);
    else if (a.kind === 'combo-pause' || a.kind === 'precision-aim') this.netRemoteComboPause(this.bot, a.data?.ms);
    else if (a.kind === 'ball-hold') {
      // (09-12-2026, usuario) el rival usó su DEFENSIVO con la pelota a su alcance: aquí también se queda quieta hasta su golpe (o hasta `ms`; 0 = suéltala)
      const ms = clamp(Number(a.data?.ms) || 0, 0, DEF_HOLD_MAX_MS);
      this.netBallHoldUntil = ms > 0 && this.phase === 'rally' ? performance.now() + ms : 0;
    }
    else if (a.kind === 'combo-ready') this.starGlow(this.bot); // (07-12-2026) su COMBO está listo: su brillo de estrella
    else if (a.kind === 'remate-start') this.netRemoteRemate(true, a.data);
    else if (a.kind === 'remate-end') this.netRemoteRemate(false, a.data);
    else if (a.kind === 'stunned') this.netBotStunned(Number(a.data?.ms), a.data?.kind, a.data?.resist === true, a.data?.block === true);
    else if (a.kind === 'sky-launch') this.skyLaunch(this.bot, true); // el rival salió volando con mi ESPECIAL
    else if (a.kind === 'bump') this.netRemoteBump(bt, a.data);
    else if (a.kind === 'duel-start') this.netRemoteDuelStart(a.data);
    else if (a.kind === 'duel-tap') this.netRemoteDuelTap(Number(a.data?.r), Number(a.data?.ms));
    else if (a.kind === 'duel-round') this.netRemoteDuelRound(a.data);
    else if (a.kind === 'duel-result') this.netRemoteDuelResult(Number(a.data?.w));
    else if (a.kind === 'duel-aim') this.netRemoteDuelAim(Number(a.data?.side));
    else if (a.kind === 'emote') this.emotes.showRemote(String(a.data?.kind ?? ''), () => this.headPos(this.bot), typeof a.data?.skin === 'string' ? a.data.skin : this.skinOf(this.bot));
    else if (a.kind === 'smash-armed') {
      // el rival armó su SMASH: aura con el color de SU poder (sin dato, fuego)
      this.netRivalSmashEl = isSmashPower(a.data?.element) ? a.data.element : 'fire';
      this.netRivalArmed = true; // su brillo leve de "ESPECIAL armado", igual que en su teléfono
    }
    else if (a.kind === 'smash-disarmed') this.netRivalArmed = false; else if (a.kind === 'smash-cine') this.netRemoteSmashCine(a.data);
    else if (a.kind === 'inferno-cine') {
      if (!this.ultiAcceptRemote()) return; // sin ULTI contra ULTI: la mía salió primero (o gana el anfitrión si se cruzaron)
      this.ultiStart('bot', this.player); // la suya salió primero: mi ULTI queda bloqueada hasta que recupere la raqueta el que la recibe
      // poder de su INFERNO (antes de la cinemática: aunque aquí no se pueda mostrar, su bola debe ser la suya)
      const power = a.data?.power;
      this.netRivalInferno = isInfernoPower(power) ? power : null;
      // (17-11-2026) su ULTI LEGENDARIA: la cinemática extra (mismo guion, espejado)
      // (13-12-2026) APOCALIPSIS: legendaria (su guion, espejado); sus imágenes se piden ya si no estaban (el meteorito sale segundos después)
      if (power === 'apocalipsis') ensureApocalipsisArt(this);
      if (isInfernoPower(power) && isLegendaryInferno(power)) this.netRemoteLegend(a.data);
      else this.netRemoteInfernoCine(a.data);
    }
  }

  /**
   * SOMBRA / SUPERSALTO del rival, visto desde aquí como en su teléfono: SOMBRA = su clon oscuro corre hasta el punto
   * y luego cambian de lugar; SUPERSALTO = salto en parábola con estela y caída con onda de choque.
   */
  private netRemoteDefensive(d: ActionMsg['data']) {
    if (d?.kind) this.diagDef = { kind: String(d.kind), at: performance.now() };
    if (d?.kind === 'flash') {
      this.netRemoteFlash(this.bot, d);
      return;
    }
    if (d?.kind === 'blink' || d?.kind === 'warp') {
      this.netRemoteWarp(d);
      return;
    }
    if (d?.kind === 'perro') {
      this.netRemoteDog(d);
      return;
    }
    if (d?.kind === 'slowmo') {
      // TIEMPO LENTO del rival: él corre en cámara lenta (llega por sus estados) y al llegar empieza su cinemática: aquí se congela el
      // partido el mismo tiempo, él se estira en cámara lenta y su golpe (game:hit) se aplica al terminar. Sin mover nuestra cámara.
      if (!smashCineEnabled() || this.cineLock || this.phase === 'over') return;
      const pos = this.netBotPos(d.x, d.y);
      if (!pos) return;
      const bt = this.bot;
      const side = -Math.sign(Number(d.side) || 1); // su derecha es nuestra izquierda
      const to = this.netBotPos(d.tx, d.ty) ?? pos;
      this.netBotSnap(pos);
      this.netDeferred = [];
      this.netRemoteCine = true;
      this.legendFade = false;
      bt.ch.facing = side;
      if (!bt.ch.lunge(side)) bt.ch.swing();
      const sprites = spritesIn(bt.ch);
      for (const sp of sprites) if (sp.anims) sp.anims.timeScale = SLOWMO.spriteK;
      sfx(this, 'cargando', 0.6);
      this.cine.start({
        profile: SLOWMO_CINE,
        onCancel: () => {
          this.legendFade = true;
          this.netEndRemoteCine(true);
        },
        freeze: [...spritesIn(this.player.ch), ...sprites],
        executor: sprites,
        leadMs: SLOWMO.leadMs,
        focus: () => this.cineFocus(bt),
        onFrame: (e) => {
          // se ve lo mismo que en su teléfono, salvo la cámara: penumbra y la estirada que avanza hacia la pelota
          const u = clamp(e / (SLOWMO.hitMs - 150), 0, 1);
          const m = u * u * (3 - 2 * u);
          bt.x = pos.x + (to.x - pos.x) * m;
          bt.y = pos.y + (to.y - pos.y) * m;
          this.renderActors();
          this.energyCine.drawDark(SLOWMO.dark, 0.016);
        },
        onHit: () => {
          this.netLungeAt = performance.now(); // ya se estiró: su golpe no repite la estirada
          this.legendFade = true;
          bt.x = to.x;
          bt.y = to.y;
          this.netEndRemoteCine();
        },
      });
      return;
    }
    if (d?.kind === 'lightning') {
      // RELÁMPAGO del rival: azul neón, rayo y rastro en el suelo hasta el punto, y reaparece (lightningWarp, la misma coreografía)
      const from = this.netBotPos(d.x, d.y);
      const to = this.netBotPos(d.tx, d.ty);
      if (!from || !to || this.phase === 'over') return;
      const bt = this.bot;
      const chg = clamp(Number(d.chg) || 160, 30, 600);
      const out = clamp(Number(d.out) || 40, 20, 600);
      const inn = clamp(Number(d.in) || 100, 30, 600);
      this.netEndBotFly(false);
      this.tweens.killTweensOf(bt);
      bt.x = from.x;
      bt.y = from.y;
      bt.ch.setMoving(false, 0);
      bt.ch.setCharging(false);
      this.netBotLockUntil = performance.now() + chg + out + inn + 60;
      const h = this.headPos(bt);
      this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
      this.lightningWarp(bt, from, to, chg, out, inn);
      // al llegar, su posición de red se ancla ahí (como netRemoteWarp)
      this.time.delayedCall(chg + out, () => {
        this.netAnchor(to.x, to.y);
        if (this.netRemote) this.netRemote = { ...this.netRemote, x: to.x, y: to.y, moving: false };
      });
      return;
    }
    const kind = d?.kind === 'shadow' || d?.kind === 'jump' || d?.kind === 'flip' || d?.kind === 'skate' || d?.kind === 'wings' || d?.kind === 'meteor' ? d.kind : null;
    const from = this.netBotPos(d?.x, d?.y);
    const to = this.netBotPos(d?.tx, d?.ty);
    if (!kind || !from || !to || this.phase === 'over') return;
    this.netEndBotFly(false);
    const bt = this.bot;
    const dur = clamp(Number(d?.ms) / 1000 || 0.3, 0.15, 1);
    bt.x = from.x;
    bt.y = from.y;
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    const fly: NonNullable<MatchScene['netBotFly']> = { kind, from, to, t: 0, dur, ghosts: 0, puff: { t: 0 }, actor: bt };
    const h = this.headPos(bt);
    if (kind === 'shadow') {
      const clone = new Character(this, 0, 0, this.rivalLk(), 'front', { inMatch: true });
      for (const sp of spritesIn(clone)) sp.setTint(SHADOW.tint);
      clone.setAlpha(SHADOW.alpha);
      clone.setSprint(true, to.y - from.y);
      fly.clone = clone;
      const p = project(bt.x, bt.y);
      this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
      sfx(this, 'dash-shadow');
      this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    } else if (kind === 'skate') {
      // PATINAJE del rival: patina hasta el punto dejando su camino de hielo
      bt.ch.setSprint(true, Math.sign(to.y - from.y) || 1);
      fly.trail = this.newIceTrail();
      fly.trail.add(from.x, from.y);
      const p = project(bt.x, bt.y);
      this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
      sfx(this, 'dash-destello', 0.7);
      this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    } else if (kind === 'wings') {
      // (03-12-2026) ALAS DE FUEGO del rival: despegue de fuego y sus alas durante el vuelo
      wingsTakeoff(this, bt.x, bt.y);
      defFx.superSmashTakeoff(this, bt.x, bt.y, bt.ch.depth); // (09-12-2026) el polvo del SUPER SMASH al despegar (como en su teléfono)
      fly.jump = { f: 0 }; // (09-12-2026, usuario) con los cuadros del salto del SUPER SMASH (su sonido: superSmashTakeoff)
      fly.wings = attachFireWings(this, bt.ch, dur * 1000 + 80);
      this.popText(h.x, h.y - 10, 'DEFENSIVO', '#ffb35a', 26);
    } else if (kind === 'meteor') {
      // (09-12-2026) METEORO del rival: despegue de fuego; el vuelo y la caída los dibuja netBotFlyTick / netEndBotFly
      // (10-12-2026, usuario) con `prep`: primero los cuadros 1 y 2 de golpes-8 en el suelo (como en su teléfono) y el despegue en netBotFlyTick
      const prepS = clamp(Number(d?.prep) / 1000 || 0, 0, 1);
      fly.jump = { f: 0 }; // (10-12-2026, usuario) suena el salto del SUPER SMASH (superSmashTakeoff)
      if (prepS > 0 && bt.ch.rematePose(0)) {
        fly.prep = { s: prepS, f1: false };
        fly.t = -prepS;
      } else {
        meteorTakeoff(this, bt.x, bt.y);
        defFx.superSmashTakeoff(this, bt.x, bt.y, bt.ch.depth);
      }
      this.popText(h.x, h.y - 10, 'DEFENSIVO', '#ff9a4a', 26);
    } else {
      // SUPERSALTO / VOLTERETA del rival: despegue con polvo
      this.dustFx(bt.x, bt.y);
      this.takeoffSquash(bt);
      if (kind === 'jump') this.jumpTakeoffFx(bt.x, bt.y);
      sfx(this, 'dash-jump');
      this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    }
    this.netBotFly = fly;
    this.netBotFlyTick(0);
  }

  /**
   * DESTELLO / DASH de teletransporte del rival (aviso 'defensive' kind blink | warp): desaparece en su sitio (portal; el
   * DESTELLO además deja estela y sombras por el camino) y reaparece en el punto con otro portal, a los mismos tiempos.
   */
  private netRemoteWarp(d: NonNullable<ActionMsg['data']>) {
    const from = this.netBotPos(d.x, d.y);
    const to = this.netBotPos(d.tx, d.ty);
    if (!from || !to || this.phase === 'over') return;
    const bt = this.bot;
    const blink = d.kind === 'blink';
    const out = clamp(Number(d.out) || 120, 40, 600);
    const inn = clamp(Number(d.in) || 120, 40, 600);
    const delay = clamp(Number(d.delay) || 0, 0, 600);
    const col = blink ? 0x45d9ff : undefined;
    const light = blink ? 0xd9f7ff : undefined;
    this.netEndBotFly(false);
    this.tweens.killTweensOf(bt);
    bt.x = from.x;
    bt.y = from.y;
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    this.netBotLockUntil = performance.now() + out + delay + inn + 60;
    if (blink) {
      const a = project(from.x, from.y);
      const b = project(to.x, to.y);
      const k = a.s * VIEW.CHAR_K;
      this.dashFx.burst(a.sx, a.sy, k, bt.ch.depth, 0x45d9ff);
      sfx(this, 'dash-destello');
      if (Math.hypot(to.x - from.x, to.y - from.y) > 40) {
        for (let i = 0; i < 3; i++) {
          const f = (i + 1) / 4;
          bt.x = from.x + (to.x - from.x) * f;
          bt.y = from.y + (to.y - from.y) * f;
          this.renderActors();
          this.dashFx.ghost(bt.ch, i, bt.ch.depth);
        }
        bt.x = from.x;
        bt.y = from.y;
        this.renderActors();
      }
      this.dashFx.streak(a.sx, a.sy - 70 * k, b.sx, b.sy - 70 * k, k, bt.ch.depth);
      const h = this.headPos(bt);
      this.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    }
    this.portalFx(from.x, from.y, col, light);
    this.tweens.add({
      targets: bt,
      warp: 0,
      duration: out,
      ease: 'Quad.easeIn',
      onComplete: () => {
        bt.x = to.x;
        bt.y = to.y;
        this.netAnchor(to.x, to.y);
        if (this.netRemote) this.netRemote = { ...this.netRemote, x: to.x, y: to.y, moving: false };
        this.portalFx(to.x, to.y, col, light);
        this.tweens.add({ targets: bt, warp: 1, duration: inn, delay, ease: 'Back.easeOut' });
      },
    });
  }

  /** Avanza la SOMBRA / SUPERSALTO del rival. true = sigue en curso (manda sobre su posición). */
  private netBotFlyTick(dt: number): boolean {
    const f = this.netBotFly;
    if (!f) return false;
    const bt = f.actor ?? this.bot; // el que lanzó el defensivo (no el rival activo de ahora)
    f.t += dt;
    if (f.prep) {
      // (10-12-2026, usuario) METEORO: en el suelo, cuadro 1 y luego el 2 quieto; al cumplirse, despega con el 4 (applySuperJump) y su polvo / sonido
      bt.x = f.from.x;
      bt.y = f.from.y;
      bt.lift = 0;
      if (f.t < 0) {
        if (!f.prep.f1 && f.t >= -f.prep.s + METEOR_PREP.f1) {
          f.prep.f1 = true;
          bt.ch.rematePose(1);
        }
        return true;
      }
      f.prep = undefined;
      meteorTakeoff(this, bt.x, bt.y);
      defFx.superSmashTakeoff(this, bt.x, bt.y, bt.ch.depth);
    }
    const k = Math.min(1, f.t / f.dur);
    const x = f.from.x + (f.to.x - f.from.x) * k;
    const y = f.from.y + (f.to.y - f.from.y) * k;
    if (f.kind === 'shadow' && f.clone) {
      bt.x = f.from.x;
      bt.y = f.from.y;
      const p = project(x, y);
      f.clone.setPosition(p.sx, p.sy).setScale(p.s * VIEW.CHAR_K).setDepth(p.sy);
      if (f.ghosts < 3 && f.t >= (f.dur / 4) * (f.ghosts + 1)) this.dashFx.ghost(f.clone, f.ghosts++, f.clone.depth);
      this.shadowTrailPuff(f.clone, f.puff);
    } else if (f.kind === 'flip') {
      const po = flipPose(f.from, f.to, k);
      bt.x = po.x;
      bt.y = po.y;
      bt.lift = po.lift;
      bt.spin = po.spin;
      if (!f.mid && k >= 0.5) {
        f.mid = true;
        this.dustFx(po.x, po.y);
      }
      if (f.ghosts < 3 && k >= (f.ghosts + 1) / 4) {
        this.renderActorPose(bt);
        this.dashFx.ghost(bt.ch, f.ghosts++, bt.ch.depth);
      }
    } else if (f.kind === 'skate') {
      const e = skateEase(k);
      bt.x = f.from.x + (f.to.x - f.from.x) * e;
      bt.y = f.from.y + (f.to.y - f.from.y) * e;
      bt.spin = skateLean(f.from, f.to, k);
      f.trail?.add(bt.x, bt.y);
      if (f.ghosts < 2 && k >= (f.ghosts + 1) / 3) {
        this.renderActorPose(bt);
        this.dashFx.ghost(bt.ch, f.ghosts++, bt.ch.depth);
      }
    } else if (f.kind === 'meteor') {
      const po = meteorPose(f.from, f.to, k);
      bt.x = po.x;
      bt.y = po.y;
      bt.lift = po.lift;
      if (f.jump) applySuperJump(bt.ch, k, f.jump);
      meteorTrail(this, po.x, po.y, po.lift, bt.ch.depth, po.falling);
    } else {
      bt.x = x;
      bt.y = y;
      bt.lift = 4 * (f.kind === 'wings' ? WINGS.height : JUMP.height) * k * (1 - k);
      if (f.jump) applySuperJump(bt.ch, k, f.jump);
      if (f.kind !== 'wings' && f.ghosts < 3 && k >= (f.ghosts + 1) / 4) {
        this.renderActorPose(bt);
        this.dashFx.ghost(bt.ch, f.ghosts++, bt.ch.depth);
      }
    }
    if (k < 1) return true;
    this.netEndBotFly(true);
    return false;
  }

  /** Termina la SOMBRA / SUPERSALTO del rival: `arrived` = llegó al punto (cambio de lugar / caída con sus efectos). */
  private netEndBotFly(arrived: boolean) {
    const f = this.netBotFly;
    if (!f) return;
    this.netBotFly = null;
    const bt = f.actor ?? this.bot; // el que lanzó el defensivo
    bt.lift = 0;
    bt.spin = undefined;
    f.trail?.finish(); // el camino de hielo se derrite aunque el vuelo se corte
    f.wings?.stop();
    if (f.jump) bt.ch.releaseRemate(); // (salto del SUPER SMASH: vuelve a su pose normal)
    if (f.kind === 'skate') bt.ch.setSprint(false, Math.sign(f.to.y - f.from.y) || 1, arrived);
    if (f.clone) {
      const c = f.clone;
      this.tweens.add({ targets: c, alpha: 0, duration: 160, onComplete: () => c.destroy() });
    }
    if (!arrived) return;
    if (f.kind === 'shadow') {
      this.portalFx(f.from.x, f.from.y, 0x5a32b8, 0xd4bfff);
      this.portalFx(f.to.x, f.to.y, 0x9a6bff, 0xffffff);
      this.shadowSmokeFx(f.from.x, f.from.y, false);
      this.shadowSmokeFx(f.to.x, f.to.y, true);
    } else if (f.kind === 'flip') this.flipLandFx(bt, f.to.x, f.to.y, false);
    else if (f.kind === 'skate') iceSprayFx(this, f.to.x, f.to.y, Math.sign(f.to.y - f.from.y) || 1);
    else if (f.kind === 'wings') this.wingsLandFx(f.to.x, f.to.y, false, bt);
    else if (f.kind === 'meteor') this.meteorLandFx(f.to.x, f.to.y, false, bt);
    else this.jumpLandFx(f.to.x, f.to.y, false, bt);
    bt.x = f.to.x;
    bt.y = f.to.y;
    // su próximo estado ya viene desde el punto: sin deslizarse de vuelta mientras llega
    if (this.netRemote) this.netRemote = { ...this.netRemote, x: f.to.x, y: f.to.y, moving: false };
    this.netAnchor(f.to.x, f.to.y);
  }

  /** Posición del rival que llega en un aviso (coordenadas del emisor → espejadas y dentro de su zona). */
  netBotPos(x: unknown, y: unknown): { x: number; y: number } | null {
    const nx = Number(x);
    const ny = Number(y);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null;
    // 2v2 online: nada se espeja (el compañero y los bots del host usan las coordenadas de la cancha tal cual)
    if (this.net2) return { x: clamp(nx, Math.min(P_X[0], B_X[0]), Math.max(P_X[1], B_X[1])), y: clamp(ny, Y_MIN, Y_MAX) };
    return { x: clamp(mirrorX(nx), B_X[0], B_X[1]), y: clamp(mirrorY(ny), Y_MIN, Y_MAX) };
  }

  /**
   * Termina la cinemática del rival: vuelve el aura y se aplican, en orden, los avisos que llegaron durante
   * ella (su golpe incluido). `drop` = cancelada (cambio de escena): se descartan.
   */
  netEndRemoteCine(drop = false) {
    this.netRemoteCine = false;
    const todo = this.netDeferred;
    this.netDeferred = [];
    if (!drop) for (const f of todo) f();
  }
  private netRemoteFlash(actor: Actor, d: NonNullable<ActionMsg['data']>) {
    return this.samuraiCtl.netRemoteFlash(actor, d);
  }
  private consumeRemoteFlashSwing(actor: Actor, hit: HitMsg): boolean {
    return this.samuraiCtl.consumeRemoteFlashSwing(actor, hit);
  }

  /**
   * Fija la posición remota de `a` (el rival del 1v1 o, en el 2v2 online, el compañero o un bot del host) en (x, y): la interpolación
   * sigue desde ahí. `still` = además lo deja sin movimiento ni carga (antes de una cinemática).
   */
  netPlaceRemote(a: Actor, x: number, y: number, still = false) {
    if (this.net2) {
      const k = this.net2Index(a);
      if (k >= 0) this.net2Anchor(k, x, y);
      return;
    }
    if (this.netRemote) this.netRemote = { ...this.netRemote, x, y, moving: false, ...(still ? { charging: false } : {}) };
    this.netAnchor(x, y);
  }

  /** Deja al rival parado en `pos` (sin movimiento ni carga viejos) antes de su cinemática. */
  private netBotSnap(pos: { x: number; y: number }) {
    const bt = this.bot;
    bt.x = pos.x;
    bt.y = pos.y;
    this.netPlaceRemote(bt, pos.x, pos.y, true);
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    this.rivalChargeT = 0; // la escena se congela: su brillo de carga se apaga ya (netBotTick no corre durante la cinemática)
    this.rivalChargeFx(0);
    this.rivalChargeSprite.hide();
    this.renderActors(); // la escena queda congelada: se dibuja ya en su sitio
  }

  /**
   * SMASH del rival visto desde aquí: el partido se congela el mismo tiempo y el actor 'bot' hace la pose del
   * remate (con salto si es por arriba). Es la MISMA cinemática (fx/SmashCinematic.ts) enfocada en el rival.
   * El golpe real llega con game:hit: si llega durante la cinemática se aplica al terminar (una sola vez).
   */
  private netRemoteSmashCine(d: ActionMsg['data']) {
    if (!smashCineEnabled() || this.cineLock || this.phase === 'over') return;
    const pos = this.netBotPos(d?.x, d?.y);
    if (!pos) return;
    const bt = this.bot;
    this.netBotSnap(pos);
    this.netDeferred = [];
    this.netRemoteCine = true;
    const overhead = d?.overhead === true;
    const alternate = typeof d?.alternateForehand === 'boolean' ? d.alternateForehand : undefined;
    const lead = bt.ch.swing(true, overhead, overhead, false, true, false, true, alternate);
    if (isSmashPower(d?.element)) this.netRivalSmashEl = d.element; // el poder de su SMASH (ya llegó con 'smash-armed'; por si no)
    this.cine.start({
      profile: smashCine(this.netRivalSmashEl),
      onCancel: () => this.netEndRemoteCine(true),
      freeze: this.net2 ? this.freezeSprites() : [...spritesIn(this.player.ch), ...spritesIn(bt.ch)],
      executor: spritesIn(bt.ch),
      leadMs: Math.min(lead, 150),
      windup: bt.ch.specialCineWindup(),
      focus: () => this.cineFocus(bt),
      onHit: () => this.netEndRemoteCine(),
    });
  }

  /**
   * INFERNO DRIVE del rival visto desde aquí: concentración congelada, desplazamiento con sombras hasta el punto de
   * contacto y reanudación al golpear (misma cinemática y mismas sombras: fx/SmashCinematic.ts + fx/InfernoFx.ts).
   */
  private netRemoteInfernoCine(d: ActionMsg['data']) {
    if (this.cineLock || this.phase === 'over') return;
    const from = this.netBotPos(d?.x, d?.y);
    const to = this.netBotPos(d?.tx, d?.ty);
    if (!from || !to) return;
    const bt = this.bot;
    this.netBotSnap(from);
    this.netDeferred = [];
    this.netRemoteCine = true;
    // misma pose de espera que en su teléfono (hoja del INFERNO) o, sin ella, la guardia de siempre
    if (!bt.ch.infernoHold()) bt.ch.setCharging(true);
    const sprites = spritesIn(bt.ch);
    const D = INFERNO.dash;
    const dashSt = { sound: false };
    infernoSound.charge(this);
    // aspecto de SU poder (llega con 'inferno-cine'; si no, el de su personaje): mirada, energía de la carga y sombras
    const el = infernoElementFor(this.vsOpp?.skin, this.netRivalInferno);
    // la franja con SUS ojos, igual que la ve él (necesita su imagen cargada: preload)
    const gazeSkin = this.skinOf(bt); // 2v2: el compañero y cada bot con SUS ojos
    showInfernoGaze(this, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.gazeY(), gazeSkin, el);
    this.ghosts.setLook(INFERNO_LOOK[el].ghostTint, INFERNO_LOOK[el].ghostRamp, this.doubles);
    this.cine.start({
      profile: infernoCine(el),
      freeze: this.net2 ? this.freezeSprites() : [...sprites, ...spritesIn(this.player.ch)],
      executor: sprites,
      leadMs: 0,
      focus: () => this.cineFocus(bt),
      onCancel: () => {
        bt.ch.infernoRelease();
        bt.ch.setCharging(false);
        this.ghosts.clear();
        this.netEndRemoteCine(true);
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - INFERNO_PRE_MS) bt.ch.infernoPre();
        if (e < D.fromMs) return;
        this.infernoDashStep(e, bt, from, to, sprites, dashSt, el);
      },
      onHit: () => {
        bt.x = to.x;
        bt.y = to.y;
        if (this.net2) this.netPlaceRemote(bt, to.x, to.y);
        else {
          if (this.netRemote) this.netRemote = { ...this.netRemote, x: to.x, y: to.y };
          this.netAnchor(to.x, to.y);
        }
        bt.ch.setCharging(false); // suelta la pose de espera: su golpe sigue desde la raqueta atrás
        this.ghosts.end();
        this.netEndRemoteCine();
      },
    });
  }

  /**
   * El rival quedó aturdido por una bola de fuego (la alcanzó en su teléfono): mismo impacto que en el modo BOT
   * (explosión, aturdido dibujado o giro, estrellas) durante los mismos ms. Su devolución llega luego con
   * game:hit (impact) y no vuelve a animar un golpe.
   */
  private netBotStunned(ms: number, sent?: unknown, resist = false, block = false) {
    const b = this.bot;
    const s = this.ball.s;
    // el tipo lo manda quien recibe el golpe; si no llega (versión vieja), el de la bola en vuelo aquí
    const kind: PowerKind = sent === 'inferno' || sent === 'smash' ? sent : this.infernoFlight ? 'inferno' : 'smash';
    const dur = clamp(Number.isFinite(ms) ? ms : stunMsFor(kind), 200, 2000);
    // (17-11-2026) ULTI LEGENDARIA: el impacto ya se vio aquí al terminar la cinemática; su aviso solo ajusta la duración
    if (kind === 'inferno' && this.legendStunShownAt && performance.now() - this.legendStunShownAt < 4000) {
      this.legendStunShownAt = 0;
      b.stun = dur / 1000;
      b.powerStunUntil = this.time.now + dur; // (09-12-2026) su mascota
      return;
    }
    // la bola de fuego desaparece en el impacto (como fireImpact)
    this.infernoFlight = false;
    this.infernoBounced = true;
    this.ball.quietFx = false;
    this.fire.clear();
    const feet = project(b.x, b.y);
    const head = this.headPos(b);
    if (block && kind === 'smash' && this.playComboBlock(b, dur)) {
      b.stun = dur / 1000;
      this.popText(head.x, head.y - 10, '¡RESISTE!', '#9ff0ff', 30);
      return;
    }
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    powerImpactFx(this, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.infernoEl : this.smashFlightEl, kind === 'inferno' ? feet.sy : undefined); // ULTI: el suelo real bajo sus pies (la huella del impacto)
    b.stun = dur / 1000; // estrellas de aturdido (renderActors) y fin sincronizado (netBotTick)
    b.powerStunUntil = this.time.now + dur; // (09-12-2026) su mascota se queda en el cuadro 4 de SORPRENDIDO
    if (kind === 'inferno') this.ultiStunOn(b, dur);
    // con la ULTI su raqueta la dibuja la acción 'racket' (cae en la cancha), no el clip
    if (!b.ch.impactStun(kind, dur, kind !== 'inferno')) {
      this.tweens.add({ targets: b.ch.rig, angle: { from: -POWER_IMPACT.recoilDeg * b.ch.facing, to: 0 }, duration: dur, ease: 'Elastic.easeOut' });
    }
    this.popText(head.x, head.y - 10 - this.stunTextLift(), resist ? '¡RESISTE!' : '¡ATURDIDO!', resist ? '#9ff0ff' : '#ffd23f', 30); // (18-11-2026) en ZONA: ¡RESISTE!
  }

  /** el rival está rematando un globo (red): cámara lenta aquí también */
  netRemateOn = false;
  private netRemoteComboPause(actor: Actor, ms?: unknown) {
    const passive = this.passiveFor(actor);
    if (this.phase !== 'rally' || this.cineLock || !passive) return;
    if (this.remoteComboActor && this.remoteComboActor !== actor) this.clearRemoteComboPause();
    // El golpe remoto libera la espera. Si tarda o se pierde, el juego se reanuda solo.
    // (09-12-2026) si el aviso trae su duración real (ms) se usa esa (hasta 11 s); su golpe la libera antes. Sin ella (versión vieja), la de siempre
    const sent = Number(ms);
    const base = Number.isFinite(sent) && sent > 0 ? clamp(sent, 300, 11000) : passive.id === 'precision' ? COMBO.precisionPauseMs : passive.id === 'agility' ? COMBO.agilityPauseMs : COMBO.pauseMs;
    this.remoteComboUntil = this.time.now + base + 250; // (02-12-2026) PRECISIÓN: 2,5 s para elegir
    if ((passive.id === 'strength' || passive.id === 'precision') && actor.ch.holdComboCharge(passive.id)) this.remoteComboActor = actor;
    // (cambio 930, usuario) rival online con AGILIDAD: el sonido eléctrico de su estirada, 0,2 s después de que activa su COMBO
    if (passive.id === 'agility') this.time.delayedCall(COMBO_AGILITY_SFX_MIN_MS, () => this.sys.isActive() && sfx(this, 'dash-electirco-1'));
    // (usuario: "FLO y JUN de rival no usan combo-block") rival ONLINE con RESISTENCIA: su pose del COMBO durante su pausa (no la guardia)
    else if (passive.id === 'resistance' && !actor.racket && actor.ch.comboBlock(Math.max(1, this.remoteComboUntil - this.time.now))) actor.ch.setMoving(false, 0);
    else actor.ch.setReady(true);
    // (09-12-2026, usuario) los demás quedan quietos también en su animación mientras dura su pausa (como en startComboPause)
    this.resumeRemoteComboFrozen();
    this.remoteComboFrozen = this.everyone().filter((a) => a !== actor).flatMap((a) => spritesIn(a.ch)).filter((sp) => sp.anims?.isPlaying);
    for (const sp of this.remoteComboFrozen) sp.anims.pause();
    // (usuario: "de rival no se opaca la pantalla") como el del bot: oscurecido, el rival y la pelota encima, los efectos de su pasiva, sonido y
    // brillo. Sin zoom ni su figura (eso solo lo ve quien lo usa)
    this.clearRemoteComboFx();
    const view = this.cameras.main.worldView;
    const total = this.remoteComboUntil - this.time.now;
    this.remoteComboFx = {
      actor,
      total,
      dim: this.add.rectangle(view.centerX, view.centerY, view.width * 2 + 400, view.height * 2 + 400, 0x020817, 0.62).setDepth(5580),
      fx: passive.id === 'spin' || passive.id === 'agility' || passive.id === 'resistance' || passive.id === 'strength' ? new ComboPauseFx(this, passive.id, actor.ch, passive.color) : undefined,
    };
    this.ui.set('remoteCombo', { boosts: [[actor, 6000]], ballBoost: 6000 }); // (paso 7)
    this.rivalComboCue(actor);
  }
  /** (usuario) presentación de la pausa del COMBO del rival online (se quita al terminar o cortarse) */
  private remoteComboFx?: { actor: Actor; total: number; dim: Phaser.GameObjects.Rectangle; fx?: ComboPauseFx };
  private tickRemoteComboFx(deltaMs: number) {
    const r = this.remoteComboFx;
    if (!r?.fx) return;
    const a = r.actor;
    const f = project(a.x, a.y);
    const head = this.headPos(a);
    const b = project(this.ball.s.x, this.ball.s.y, this.ball.s.z);
    const bg = project(this.ball.s.x, this.ball.s.y, 0);
    const p = 1 - Math.max(0, this.remoteComboUntil - this.time.now) / Math.max(1, r.total);
    r.fx.update(deltaMs / 1000, p, { footX: f.sx, footY: f.sy, bodyH: Math.max(60, f.sy - head.y), actorDepth: f.sy + 6000, ballX: b.sx, ballY: b.sy, ballDepth: bg.sy + 2 + 6000, ballK: b.s });
  }
  private clearRemoteComboFx() {
    const r = this.remoteComboFx;
    if (!r) return;
    this.remoteComboFx = undefined;
    this.ui.release('remoteCombo'); // (paso 7)
    r.dim.destroy();
    r.fx?.destroy();
  }
  /** (usuario) al activar el rival (bot, compañero u online) su COMBO: su sonido y el brillo de estrella */
  private rivalComboCue(actor: Actor, starMs = RIVAL_COMBO_STAR_MS) {
    if (this.cache.audio.exists('combo')) this.sound.play('combo', { volume: 0.7 });
    sfx(this, 'power-up', 0.45);
    this.starGlow(actor, starMs);
  }

  /** sprites en pausa por la pausa del COMBO del rival online */
  private remoteComboFrozen: Phaser.GameObjects.Sprite[] = [];
  private resumeRemoteComboFrozen() {
    for (const sp of this.remoteComboFrozen) if (sp.active && sp.anims?.isPaused) sp.anims.resume();
    this.remoteComboFrozen = [];
  }

  private netComboHitFx(actor: Actor, hit: HitMsg, delay: number) {
    this.comboNameText(actor, delay);
    this.comboImpact(hit.ball.x, hit.ball.y, hit.ball.z, delay, actor);
    if (this.passiveFor(actor)?.id !== 'strength' || hit.shotKind === 'lob' || hit.shotKind === 'drop' || delay < 0) return;
    this.ball.setComboStrength(true);
    actor.ch.holdFollowThrough(STRENGTH_COMBO.holdFrame, STRENGTH_COMBO.holdMs);
    const { x, y, z } = hit.ball;
    this.time.delayedCall(delay, () => this.strengthHitFx(x, y, z, false));
  }

  private clearRemoteComboPause() {
    this.clearRemoteComboFx();
    this.resumeRemoteComboFrozen();
    this.remoteComboActor?.ch.releaseComboCharge();
    this.remoteComboActor = undefined;
    this.remoteComboUntil = 0;
  }
  /** su aro que se cierra sobre la pelota (tiempo de juego transcurrido / hasta el contacto) */
  private netRemateRing: Phaser.GameObjects.Graphics | null = null;
  private netRemateT = 0;
  private netRemateDur = 0.4;
  /**
   * (06-12-2026, usuario: "no saltó toda la distancia y la pelota bajaba mucho antes de golpear") altura de contacto de su SUPER SMASH ('cz'
   * de remate-start; sin ella, REMATE.contactZ). Aquí la pelota SE QUEDA a esa altura mientras se cierra su aro, como en su teléfono
   * (allí se detiene en REMATE.contactAt hasta que toca); antes seguía cayendo hasta que llegaba su golpe.
   */
  private netRemateCz: number = REMATE.contactZ;
  /** tras su 'remate-end' con golpe: la pelota sigue quieta hasta que llega el golpe (o hasta esta hora, performance.now) */
  private netRemateHoldUntil = 0;
  /** cómo terminó su remate ('remate-end'): lo usa su golpe para los efectos (SMASH! si fue justo al cierre) */
  private netRemateGrade: 'perfect' | 'early' | 'late' | null = null;

  /**
   * REMATE del rival (red): la misma cámara lenta mientras apunta (sin acercar la cámara ni ver su apuntado) y su salto.
   * Termina con 'remate-end', con su golpe o al acabar el punto.
   */
  private netRemoteRemate(on: boolean, d?: ActionMsg['data'], hitIncoming = false) {
    const bt = this.bot;
    if (on) {
      if (this.phase !== 'rally' || this.netRemateOn) return;
      const slow = clamp(Number(d?.slow) || 1, 0.05, 1);
      const T = clamp(Number(d?.t) || 0.4, 0.12, 0.8 / REMATE.contactAt);
      this.netRemateOn = true;
      this.netRemateT = 0;
      this.netRemateDur = T;
      this.netRemateGrade = null;
      const cz = Number(d?.cz);
      this.netRemateCz = Number.isFinite(cz) ? clamp(cz, 22, 700) : REMATE.contactZ;
      this.netRemateHoldUntil = 0;
      this.netRemateRing?.destroy();
      this.netRemateRing = this.add.graphics().setDepth(4000);
      bt.ch.setMoving(false, 0);
      bt.ch.setCharging(false);
      this.setSlowMo(slow);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.setSlowMo(1));
      this.riseRemoteRemate(bt, T, this.netRemateCz);
      if (!this.net2) this.stunRescueStart(T, bt.x); // (10-12-2026) tú, aturdido o sin raqueta (su ULTI): sales a tiempo, como contra el bot
      // (18-11-2026, usuario) sin texto "REMATE"; bordes oscuros mientras salta
      this.rivalSmashDim(true);
      return;
    }
    if (!this.netRemateOn) return;
    this.netRemateOn = false;
    const grade = d?.grade;
    this.netRemateGrade = grade === 'perfect' || grade === 'early' || grade === 'late' ? grade : null;
    // su golpe viene detrás (mismo envío): la pelota no se mueve hasta que llegue
    this.netRemateHoldUntil = this.netRemateGrade || hitIncoming ? performance.now() + 400 : 0;
    this.netRemateRing?.destroy();
    this.netRemateRing = null;
    // golpe al aire (demasiado pronto): hace el gesto y no le pega, como en su teléfono
    if (this.netRemateLabel?.active) {
      this.tweens.killTweensOf(this.netRemateLabel);
      this.netRemateLabel.destroy();
    }
    this.netRemateLabel = null;
    this.setSlowMo(1);
    this.rivalSmashDim(false);
    if (bt.remoteRemate) {
      bt.remoteRemate.ended = true;
      bt.remoteRemate.rise?.pause();
    }
    if (this.netRemateGrade || hitIncoming) return;
    this.stopRemoteRemate(bt);
    if (grade === 'whiff') {
      this.strikeRivalRemate(bt);
      const h = this.headPos(bt);
      this.popText(h.x, h.y - 20, '¡MUY PRONTO!', '#ff9aa3', 32);
    } else {
      bt.ch.releaseRemate();
      this.tweens.add({ targets: bt, lift: 0, duration: 320, ease: 'Quad.easeIn' });
    }
  }

  /**
   * (06-12-2026) SUPER SMASH del rival en red: tiempo de juego que le queda a la pelota hasta bajar a su altura de contacto (netRemateCz);
   * 0 = ya llegó (se queda ahí hasta su golpe). Si ya está por debajo, se queda donde está.
   */
  private netRemateBallLeft(): number {
    const s = this.ball.s;
    const g = s.g ?? GRAVITY;
    const dz = s.z - this.netRemateCz;
    if (dz <= 0 && s.vz <= 0) return 0;
    const disc = s.vz * s.vz + 2 * g * dz;
    return disc > 0 ? Math.max(0, (s.vz + Math.sqrt(disc)) / g) : 0;
  }
  private netRemoteRacket(d: ActionMsg['data']) {
    return this.racketCtl.netRemoteRacket(d);
  }

  /** Punto / falta / let decidido por el juez (el rival). */
  private netApplyPoint(pm: PointMsg, forMe: boolean) {
    if (this.phase === 'over') return;
    this.netApplying = true;
    if (pm.kind === 'let') {
      this.phase = 'rally';
      this.serveLetCall();
    } else if (pm.kind === 'fault') {
      // falta del saque en curso (de quien saca en este juego)
      this.phase = 'rally';
      this.serving = true;
      this.lastHitter = this.server;
      this.serviceFault();
    } else {
      // textos desde este lado ('¡PUNTO!' del rival = 'Punto rival' aquí)
      let reason = pm.reason;
      let color = pm.color;
      if (reason === '¡PUNTO!' || reason === 'Punto rival') {
        reason = forMe ? '¡PUNTO!' : 'Punto rival';
        color = forMe ? '#8fd0ff' : '#ff9aa3';
      }
      // el juez manda: se aplica aunque aquí se esté mostrando el punto anterior
      if (this.phase !== 'rally') this.phase = 'rally';
      this.pointTo(forMe ? 'player' : 'bot', reason, color);
    }
    this.netApplying = false;
  }
}











