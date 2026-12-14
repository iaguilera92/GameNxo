// (paso 5, docs/ANALISIS-PARTIR-MATCHSCENE.md D.0.4) prueba pura, sin Phaser: NO_TUTORIAL devuelve los valores neutros (lo que el partido
// normal hacía con las condiciones del tutorial en falso) (la interfaz completa la comprueba tsc en TutorialDirector).
// Correr desde frontend/:  npx tsx --test tests/tutorialHooks.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_TUTORIAL } from '../src/scenes/match/tutorial/TutorialHooks';

const NEUTRAL: Record<string, unknown> = {
  playerFrozen: false,
  botFrozen: false,
  abilityLock: false,
  tapBlocked: false,
  chargeBlocked: false,
  defensive: null,
  onServeBounce: false,
  onBounce: null,
  ballHeld: false,
  serveRestGuided: false,
  blockHits: false,
  dropZeroAllowed: true,
  comboCorner: false,
  autoRallyFast: false,
  onPointEnd: 'continue',
};

test('NO_TUTORIAL: cada gancho devuelve su valor neutro', () => {
  const hooks = NO_TUTORIAL as unknown as Record<string, (...a: unknown[]) => unknown>;
  assert.deepEqual(Object.keys(hooks).sort(), Object.keys(NEUTRAL).sort());
  const ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  for (const [k, want] of Object.entries(NEUTRAL)) {
    const got = k === 'blockHits' ? hooks[k](ball) : k === 'onPointEnd' ? hooks[k]('player', '¡PUNTO!') : hooks[k]();
    assert.equal(got, want, k);
  }
});

test('NO_TUTORIAL: lo mismo para cualquier argumento (no mira nada)', () => {
  assert.equal(NO_TUTORIAL.onPointEnd('bot', 'DOBLE FALTA'), 'continue');
  assert.equal(NO_TUTORIAL.blockHits({} as never), false);
});
// (el director importa las constantes del partido, que traen Phaser: no se carga aquí; tsc ya comprueba que implementa TutorialHooks)
