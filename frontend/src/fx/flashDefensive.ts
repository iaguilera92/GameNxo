import Phaser from 'phaser';
import type { Character } from '../objects/Character';
import { VIEW, project } from '../view/projection';
import { SMASH_CINE, type SmashCinematic, spritesIn } from './SmashCinematic';

export const FLASH_TIMING = { hold: 2000, expand: 400, whiteBall: 500, whiteScreen: 500 } as const;

export function playDefensiveFlash(
  scene: Phaser.Scene,
  cine: SmashCinematic,
  actor: Character,
  freeze: Phaser.GameObjects.Sprite[],
  from: { x: number; y: number },
  ball: { x: number; y: number; z: number },
  callbacks: { appear: () => void; hit: () => void; cancel?: () => void },
  aerial = false,
) {
  const { hold, expand, whiteBall, whiteScreen } = FLASH_TIMING;
  // El audio parte exactamente cuando aparece el círculo. La pelota se ilumina
  // 0,4 s antes de que termine, en vez de depender de una duración fija.
  const flashSound = scene.cache.audio.exists('flash') ? scene.sound.add('flash', { volume: 0.82 }) : undefined;
  flashSound?.once('complete', () => flashSound.destroy());
  flashSound?.play();
  const audioMs = Math.round((flashSound?.duration ?? 0) * 1000);
  const ballAt = audioMs > 500 ? Math.max(100, audioMs - 400) : hold + expand;
  const whiteAt = ballAt + whiteBall;
  const revealAt = whiteAt + whiteScreen;
  const feet = project(from.x, from.y);
  // (14-12-2026, usuario) el círculo nace del MEDIO del sprite del personaje (antes, de sus pies); misma altura que el foco de la demostración
  const mid = { sx: feet.sx, sy: feet.sy - 67.5 * feet.s * VIEW.CHAR_K };
  const spark = project(ball.x, ball.y, ball.z);
  // El círculo de búsqueda rebasa levemente la pelota al terminar, para que se perciba mejor mientras el personaje carga.
  const radius = Math.hypot(spark.sx - mid.sx, spark.sy - mid.sy) * 1.12 + 24 * spark.s;
  const circle = scene.add.graphics().setDepth(feet.sy - 1 + 6000).setBlendMode(Phaser.BlendModes.ADD); // (10-12-2026) sobre la pantalla negra (MatchScene.defDim), bajo el personaje
  // Mismo radio que el fieltro renderizado por Ball: no agranda la pelota al volverla blanca.
  const ballRadius = 9.8 * spark.s * 0.8 * (1 + Math.min(ball.z, 220) / 700);
  const white = scene.add.circle(spark.sx, spark.sy, ballRadius, 0xffffff).setDepth(7980).setVisible(false);
  const screen = scene.add.rectangle(0, 0, 1, 1, 0xffffff).setDepth(7990).setAlpha(0);
  actor.resetPose();
  actor.facing = -1;
  actor.setNoBackhandAlt(true); // (14-12-2026, usuario) el SAMURAI no usa el sprite nuevo de revés; se suelta tras la devolución (onHit / onCancel)
  const leadMs = aerial ? 0 : actor.swing(true, false, false, false, true);
  const hitAtMs = revealAt + leadMs;
  let appeared = false;
  const appear = () => {
    if (appeared) return;
    appeared = true;
    callbacks.appear();
  };
  const cleanup = () => {
    if (flashSound?.isPlaying) flashSound.stop();
    flashSound?.destroy();
    circle.destroy();
    white.destroy();
    screen.destroy();
  };

  cine.start({
    profile: { ...SMASH_CINE, durationMs: hitAtMs, hitAtMs },
    drawFx: false,
    freeze,
    executor: spritesIn(actor),
    leadMs,
    focus: () => ({ x: feet.sx, y: feet.sy, s: feet.s, depth: actor.depth, racketX: spark.sx, racketY: spark.sy }),
    onFrame: (elapsed) => {
      circle.clear();
      // El círculo nace al congelarse el tiempo, mientras el personaje mantiene la pose de carga;
      // recorre el camino completo hasta la pelota antes de que esta se vuelva blanca.
      // (16-12-2026, usuario: "siempre") mientras crece el aro: golpes-4 cuadro 4, quieto. También con la pelota ALTA (antes no se tocaba la pose:
      // sin golpe preparado quedaba el cuadro de la carrera)
      if (elapsed < whiteAt) actor.pinSamuraiFrame();
      if (elapsed < whiteAt) {
        const t = Math.min(1, elapsed / ballAt);
        const r = radius * (1 - (1 - t) ** 2);
        circle.fillStyle(0xb995ff, 0.13).fillCircle(mid.sx, mid.sy, r);
        circle.lineStyle(12 * feet.s, 0xc9a4ff, 0.28).strokeCircle(mid.sx, mid.sy, r);
        circle.lineStyle(3 * feet.s, 0xffffff, 0.95).strokeCircle(mid.sx, mid.sy, r);
      }
      white.setVisible(elapsed >= ballAt && elapsed < whiteAt);
      if (elapsed >= whiteAt) {
        const view = scene.cameras.main.worldView;
        screen.setPosition(view.centerX, view.centerY).setSize(view.width * 2 + 200, view.height * 2 + 200);
        screen.setAlpha(elapsed < revealAt ? 1 : Math.max(0, 1 - (elapsed - revealAt) / 85));
        appear();
      }
    },
    onHit: () => { appear(); cleanup(); callbacks.hit(); actor.setNoBackhandAlt(false); },
    onCancel: () => { cleanup(); actor.resetPose(); actor.setNoBackhandAlt(false); callbacks.cancel?.(); },
  });
}
