// (paso 5, docs/ANALISIS-PARTIR-MATCHSCENE.md D.0.4; ampliada en el paso 6, B) prueba pura, sin Phaser: NO_TUTORIAL devuelve los valores
// neutros (lo que el partido normal hacía con las condiciones del tutorial en falso) (la interfaz completa la comprueba tsc en TutorialDirector).
// Correr desde frontend/:  npx tsx --test tests/tutorialHooks.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_TUTORIAL } from '../src/scenes/match/tutorial/TutorialHooks';
const ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
const shot = { tx: 1, ty: 2, speed: 3, kind: 'normal', margin: 4, intent: 'normal', quality: 1 };
/** los que no dan false: [valor neutro, argumentos] */
const SPECIAL: Record<string, [unknown, unknown[]?]> = {
  defensive: [null],
  onBounce: [null],
  blockHits: [false, [ball]],
  dropZeroAllowed: [true],
  onPointEnd: ['continue', ['player', '¡PUNTO!']],
  // (B) ganchos nuevos
  tossPaused: [false, [{}, ball, {}]],
  onPlayerDefensive: [undefined],
  specialPress: [null],
  comboCornerSpot: [null],
  lungeLobSpot: [null],
  onChargedHit: [undefined, [true, 1]],
  remateRingClock: [false, [{}]],
  remateRingHold: [false, [{}, 0.7]],
  chargeCap: [0],
  guidedPoint: [null],
  guidedFeedShot: [shot, [shot]],
  onZonePushLesson: [undefined, [16]],
  botSmashSpot: [null],
  botSmashAim: [null],
  guidedPointCount: [0],
  onPointPowers: [undefined],
  botTossHandFirst: [false, [true]],
  onBotTossRelease: [undefined],
  onPointMissions: [undefined, ['player']],
  onPointAlerts: [undefined, ['player']],
  nextPointExtraMs: [0],
  botMissAt: [null],
  duelWinner: [null],
  duelRivalTap: [null],
  duelTick: [false, [0, {}, 0.016]],
  racketFliesFar: [false, [{}]],
  onRivalSkyLaunch: [undefined],
  stunLobSpot: [null],
  onUltiDisarm: [undefined],
  markPower: [true, [true]],
  guidedPowerPress: [null],
  ultiGateOpen: [true],
  guidedReturnSpot: [null],
  botRallyShot: [shot, [shot, false]], // (cambio 985)
  onGuidedReturn: [undefined],
  tick: [undefined],
  // (cambio 976)
  cameraFocus: [undefined, [{}, 0.016]],
  serveAimWait: [null, [true]],
};
/** todos los ganchos que no están arriba dan false */
const FALSE = [
  'playerFrozen', 'botFrozen', 'abilityLock', 'tapBlocked', 'chargeBlocked', 'onServeBounce', 'ballHeld', 'serveRestGuided', 'comboCorner', 'autoRallyFast',
  'botServeHeld', 'ballFrozen', 'ballPaused', 'remateRingPause', 'botRemateLesson', 'lobStunPause', 'readyPoseOff', 'readyPoseHeld', 'botWaitsForPlayer',
  'racketFetchHeld', 'botAbilitiesOff', 'serveTagHidden', 'comboHudForced', 'comboHudHidden', 'botReturnScripted', 'guidedLobInPlay', 'guidedDash',
  'remateClockRunning', 'chargeAllowed', 'remateJumpHeld', 'defensiveGuided', 'scriptedPoint', 'zonePushLesson', 'botChargePose', 'botSpecialForced',
  'botDropZeroOff', 'ballLate', 'botRemateLate', 'serveHeld', 'botServeScripted', 'autoServeOnFault', 'rivalWaitsAtNet', 'pointIsPractice', 'rallyClockHeld',
  'rallyZeroFails', 'serveSpeedHidden', 'comboLesson', 'autoAimStraight', 'comboTapBlocked', 'comboTaughtNow', 'duelTapIgnored', 'racketArrowOnTop',
  'rivalRacketLeft', 'rivalSmashLesson', 'zoneMissionLater', 'hudHidden', 'ultiDisarmLesson', 'controlsBlocked', 'inputFrozen',
  'powerPressReady', 'defensiveButtonOff', 'sideNoticesOff', 'guidedDefContact', 'stunTextOnTop', 'stunTextQuick', 'dizzyHidden', 'defensiveButtonLocked',
  'specialButtonLocked', 'powerButtonForced', 'chargeLessonNow',
  'serveAimPaused', 'serveAimTooEarly', // (cambio 976)
  'tutorialDimShown', // (paso 9)
];
test('NO_TUTORIAL: cada gancho devuelve su valor neutro', () => {
  const hooks = NO_TUTORIAL as unknown as Record<string, (...a: unknown[]) => unknown>;
  assert.deepEqual(Object.keys(hooks).sort(), [...FALSE, ...Object.keys(SPECIAL), 'ultiDisarmSpot'].sort());
  for (const k of FALSE) assert.equal(hooks[k](), false, k);
  for (const [k, [want, args = []]] of Object.entries(SPECIAL)) assert.equal(hooks[k](...args), want, k);
  // solo se llama con ultiDisarmLesson() (que da false): un punto cualquiera
  assert.deepEqual(hooks.ultiDisarmSpot(), { x: 0, y: 0 });
});
test('NO_TUTORIAL: lo mismo para cualquier argumento (no mira nada)', () => {
  assert.equal(NO_TUTORIAL.onPointEnd('bot', 'DOBLE FALTA'), 'continue');
  assert.equal(NO_TUTORIAL.blockHits({} as never), false);
  assert.equal(NO_TUTORIAL.markPower(false), false); // devuelve lo que recibe (el botón no salió)
  assert.equal(NO_TUTORIAL.racketFliesFar({} as never), false);
});
// (el director importa las constantes del partido, que traen Phaser: no se carga aquí; tsc ya comprueba que implementa TutorialHooks)
