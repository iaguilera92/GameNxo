import Phaser from 'phaser';
import type { AmbientClock } from './ambientClock';
import BARRIO from '../view/espectadores-barrio.json';
import ARCILLA from '../view/espectadores-arcilla.json';
import DIAMANTE from '../view/diamante-recogepelotas.json';
import DIAMANTE_ACCION from '../view/diamante-recogepelotas-accion.json';
import { COURT, NET_X } from '../config';
import { VIEW, project } from '../view/projection';
import { CHAR_UNITS_H } from '../characters/skins';

const CLUB = {
  file: 'assets/ambientes/espectadores-club.webp',
  cell: { w: 170, h: 290 },
  rows: 4,
  frames: 8,
  feetPad: 2,
  heights: [275, 270, 270, 278],
} as typeof BARRIO;
/**
 * (21-11-2026, usuario) ESPECTADORES sentados en las gradas de los costados (ambiente-1). Casi siempre quietos (cuadro 1 de su fila) y de vez
 * en cuando hacen su movimiento sutil una vez y vuelven a quedar quietos. Hoja: tools/build-paseantes.mjs <png> espectadores-barrio 3
 * → public/assets/ambientes/espectadores-barrio.webp (3 filas × 6 cuadros, mirando a la DERECHA). Solo decoración: no tocan el partido.
 * Posiciones en px de la IMAGEN del ambiente (1536 × 1536); los pies sobre el borde de un escalón que queda por ENCIMA de la valla lateral
 * (los sprites van sobre la imagen: si quedaran tras la malla, se dibujarían delante de ella).
 */
interface Seat {
  /** fila de la hoja (barrio: 0 mira el partido, 1 celular, 2 refresco; arcilla: 0 lentes de sol, 1 chica, 2 celular, 3 perrito) */
  row: number;
  /** pies (px de imagen) */
  x: number;
  y: number;
  /** espejado: mira a la izquierda (grada de la derecha) */
  flip: boolean;
  /** espera entre movimientos (ms); no se usa si aplaude */
  every: [number, number];
  /** (22-11-2026, usuario) APLAUDE: quieto todo el rato y solo hace su movimiento cuando se gana un punto (cheer) */
  clap?: boolean;
  /** Factor para acercar un espectador concreto sin alterar la escala dinámica de perspectiva. */
  size?: number;
}
interface SpectatorSet {
  key: string;
  meta: typeof BARRIO;
  /** alto (px de imagen) del más alto de la hoja */
  h: number;
  /**
   * (22-11-2026, usuario) si existe, `h` no se usa: cada espectador mide lo mismo que el RIVAL a su misma distancia (misma y de pantalla),
   * sentado = `seated` × el alto de pie del rival (150 × escala de perspectiva × CHAR_K). Asi, al lado del rival, son de su tamaño.
   */
  seated?: number;
  fps: number;
  seats: Seat[];
}
interface SpectatorActions {
  serve: () => void;
  cheer: () => void;
  collect: (side: 'near' | 'far') => void;
}
const SETS: Record<string, SpectatorSet> = {
  'ambiente-bronce': {
    key: 'spect-club', meta: CLUB, h: 70, fps: 6,
    // Escalones centrales y bancos laterales, en los 977 px lógicos del ambiente.
    seats: [
      { row: 0, x: 380, y: 680, flip: false, every: [7000, 14000], clap: true, size: 0.72 },
      { row: 1, x: 430, y: 680, flip: true, every: [7000, 14000], clap: true, size: 0.72 },
      { row: 2, x: 80, y: 710, flip: false, every: [5000, 11000], size: 1.1 }, // sentada con teléfono, sobre el asiento del banco izquierdo
      { row: 3, x: 210, y: 880, flip: false, every: [5000, 10000], size: 1.15 }, // mujer de pie tomando nota, junto a la red a la izquierda
    ],
  },
  'ambiente-bronce-escolar': {
    key: 'spect-club', meta: CLUB, h: 70, fps: 6,
    // Los bancos quedan fuera del recorte central del teléfono: las personas van de pie junto a la valla.
    seats: [
      { row: 3, x: 255, y: 690, flip: false, every: [7000, 14000], size: 0.62 },
      { row: 3, x: 720, y: 690, flip: true, every: [7000, 14000], size: 0.62 },
    ],
  },
  'ambiente-1': {
    key: 'spect-barrio',
    meta: BARRIO,
    h: 52,
    seated: 0.8, // (22-11-2026, usuario) un poco más grandes que el rival a esa distancia (antes 0.7); además crecen solos al bajar (rivalHeightAt)
    fps: 6,
    // Gradas laterales en el lienzo lógico alto de 977 px.
    seats: [
      { row: 0, x: 149, y: 634, flip: false, every: [5000, 11000], size: 1.25 }, // niño, grada izquierda
      { row: 2, x: 841, y: 641, flip: true, every: [10000, 20000], size: 1.35 }, // abuelo, grada derecha
      { row: 1, x: 879, y: 670, flip: true, every: [4000, 9000], size: 1.35 }, // niña, grada derecha
    ],
  },
  // (22-11-2026, usuario) ARCILLA (ambiente-2): hoja ambiente-2-figuras (4 filas x 8, fondo de tablero quitado con _temp/prep-figuras.mjs y
  // luego tools/build-paseantes.mjs <png> espectadores-arcilla 4 8). Miran a la DERECHA. Pies sobre el borde de los escalones de abajo, en px de
  // la imagen de 1536: grada izquierda borde (441,394)->(0,717), el de encima (404,380)->(0,588); grada derecha, espejada
  'ambiente-2': {
    key: 'spect-arcilla',
    meta: ARCILLA,
    h: 51, // escala de la hoja de espectadores al lienzo lógico alto de 977 px
    fps: 7,
    // en pantalla (zoom 0.6) se ve de x ~288 a ~1248 de la imagen: los asientos van en la esquina de cada grada, junto al muro
    // (23-11-2026) imagen v2 (gradas abiertas siguiendo la cancha; pie en 1254: izquierda (293,330)->(27,590), derecha (960,330)->(1217,590)):
    // cada uno se corre hacia afuera lo que se movió el borde de su grada a su altura, misma y (antes 420 / 360 / 1196 / 1136).
    // Los de la derecha y las lentes quedan cerca del borde de lo que se ve (x ~288 a ~1248): el del celular se dejó en 1240 para que entre
    seats: [
      // (23-11-2026, usuario) perrito y mujer más abajo y a la izquierda (siguen el mismo escalón); los dos de la derecha más abajo y más separados
      // (antes 328,410 / 300,448 / 1240,413 / 1214,428). La cámara sigue al jugador en lateral: los bordes se ven al moverse
      // (23-11-2026, usuario) el perrito un poco más cerca de la mujer (antes 246,480)
      { row: 3, x: 149, y: 634, flip: false, every: [7000, 14000] }, // grada izquierda: el perrito; y +320 por la extensión del cielo
      // (23-11-2026, usuario) la de lentes un poco más abajo por el mismo escalón (antes 217,520)
      { row: 0, x: 123, y: 665, flip: false, every: [6000, 12000], clap: true, size: 1.15 }, // grada izquierda, escalón de abajo: lentes de sol; y +320
      // (23-11-2026, usuario) los dos de la derecha en el MISMO escalón (el de abajo), juntos sin taparse (~60 px de separación por el escalón);
      // la chica más abajo (antes 1268,440 / 1307,520)
      // (23-11-2026, usuario) las dos un poco más a la derecha (antes 1277 / 1337)
      // (23-11-2026, usuario) la del celular más abajo y a la derecha (antes 1302,490); la chica más a la derecha y más grande (antes 1362)
      { row: 2, x: 841, y: 641, flip: true, every: [5000, 10000] }, // grada derecha, escalón de abajo: mira el celular; y +320
      { row: 1, x: 879, y: 670, flip: true, every: [6000, 12000], clap: true, size: 1.15 }, // grada derecha, escalón de abajo: la chica; y +320
    ],
  },
};

/** (22-11-2026) alto de pie del rival (px de mundo) en la y de pantalla `sy`: se busca la profundidad x de la cancha que cae en esa y */
function rivalHeightAt(sy: number): number {
  let lo = COURT.left - 400;
  let hi = COURT.right + 2000;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (project(mid, 0).sy > sy) lo = mid; // más cerca de la camara = más abajo en pantalla
    else hi = mid;
  }
  return CHAR_UNITS_H * project((lo + hi) / 2, 0).s * VIEW.CHAR_K;
}

export function queueSpectators(load: Phaser.Loader.LoaderPlugin, ambiente: string) {
  if (ambiente === 'ambiente-diamante') {
    if (!load.textureManager.exists('diamante-recogepelotas-nino')) load.spritesheet('diamante-recogepelotas-nino', 'assets/ambientes/diamante-recogepelotas-nino.png', { frameWidth: 724, frameHeight: 724 });
    if (!load.textureManager.exists('diamante-recogepelotas-nina')) load.spritesheet('diamante-recogepelotas-nina', 'assets/ambientes/diamante-recogepelotas-nina.png', { frameWidth: 724, frameHeight: 724 });
    if (!load.textureManager.exists('diamante-recogepelotas-fondo-rival')) load.image('diamante-recogepelotas-fondo-rival', 'assets/ambientes/diamante-recogepelotas-fondo-rival.png');
    if (!load.textureManager.exists('diamante-recogepelotas-fondo-jugador')) load.image('diamante-recogepelotas-fondo-jugador', 'assets/ambientes/diamante-recogepelotas-fondo-jugador.png');
    if (!load.textureManager.exists('diamante-recogepelotas-accion')) load.spritesheet('diamante-recogepelotas-accion', DIAMANTE_ACCION.file, { frameWidth: DIAMANTE_ACCION.cell.w, frameHeight: DIAMANTE_ACCION.cell.h });
    if (!load.textureManager.exists('diamante-arbitro')) load.spritesheet('diamante-arbitro', 'assets/ambientes/diamante-arbitro.png', { frameWidth: 724, frameHeight: 724 });
    for (const name of ['silla-arbitro']) {
      const key = `diamante-${name}`;
      if (!load.textureManager.exists(key)) load.image(key, `assets/ambientes/${key}.webp`);
    }
  }
  const set = SETS[ambiente];
  if (set && !load.textureManager.exists(set.key)) load.spritesheet(set.key, set.meta.file, { frameWidth: set.meta.cell.w, frameHeight: set.meta.cell.h });
  if (ambiente === 'ambiente-bronce' && !load.textureManager.exists('club-dog')) load.spritesheet('club-dog', 'assets/ambientes/perro-club.webp', { frameWidth: 272, frameHeight: 724 });
}

/** Pone los espectadores y devuelve las reacciones al saque y al cierre del punto. */
export function startSpectators(scene: Phaser.Scene, ambiente: string, img: { left: number; top: number; s: number }, clock: AmbientClock): SpectatorActions | null {
  if (ambiente === 'ambiente-diamante') {
    // Coordenadas sobre el lienzo lógico 977 × 1930. Las figuras quedan por fuera de las líneas de juego.
    const put = (key: string, x: number, y: number, h: number, depth: number) => {
      if (!scene.textures.exists(key)) return;
      const sourceH = scene.textures.get(key).getSourceImage().height;
      scene.add.image(img.left + x * img.s, img.top + y * img.s, key)
        .setOrigin(0.5, 1).setScale((h * img.s) / sourceH).setDepth(depth);
    };
    const retrievers: Phaser.GameObjects.Image[] = [];
    const retrieverShadows: Phaser.GameObjects.Ellipse[] = [];
    let umpire: Phaser.GameObjects.Image | null = null;
    if (scene.textures.exists('diamante-recogepelotas-nino') && scene.textures.exists('diamante-recogepelotas-nina')) {
      for (let row = 0; row < DIAMANTE.rows; row++) {
        const key = row === 0 ? 'diamante-recogepelotas-nino' : 'diamante-recogepelotas-nina';
        // La mujer queda fuera del lateral izquierdo y el niño fuera del derecho; ambos a la altura de la red.
        const x = row === 0 ? 170 : 770;
        // El sprite derecho (niña) queda un poco más arriba; el izquierdo (niño), más abajo.
        const y = row === 0 ? 1175 : 1090;
        const shadow = scene.add.ellipse(img.left + x * img.s, img.top + (y + DIAMANTE.feetPad - 8) * img.s, 28 * img.s, 7 * img.s, 0x102015, 0.24)
          .setDepth(-9.6);
        const sprite = scene.add.image(img.left + x * img.s, img.top + y * img.s, key, 0)
          .setOrigin(0.5, 1).setScale((56 * img.s) / 724).setFlipX(row === 1)
          .setDepth(row === 0 ? -9.3 : -9.5);
        retrievers.push(sprite);
        retrieverShadows.push(shadow);
      }
    }
    if (scene.textures.exists('diamante-arbitro')) {
      umpire = scene.add.image(img.left + 150 * img.s, img.top + 1050 * img.s, 'diamante-arbitro', 0)
        .setOrigin(0.5, 1).setScale((96 * img.s) / 724).setDepth(-9.3);
    }
    if (scene.textures.exists('diamante-recogepelotas-fondo-rival')) {
      scene.add.image(img.left + 720 * img.s, img.top + 930 * img.s, 'diamante-recogepelotas-fondo-rival')
        .setOrigin(0.5, 1).setScale((52 * img.s) / 1024).setDepth(-9.7);
    }
    if (scene.textures.exists('diamante-recogepelotas-fondo-jugador')) {
      scene.add.image(img.left + 150 * img.s, img.top + 1510 * img.s, 'diamante-recogepelotas-fondo-jugador')
        .setOrigin(0.5, 1).setScale((52 * img.s) / 1024).setDepth(-9.7).setVisible(false);
    }
    // Silla fuera del lateral izquierdo, junto a la red y completamente fuera de la cancha.
    put('diamante-silla-arbitro', 150, 1130, 165, -9.4);
    const collect = (side: 'near' | 'far') => {
      const index = side === 'near' ? 0 : 1;
      const sprite = retrievers[index];
      const shadow = retrieverShadows[index];
      if (!sprite || !shadow || !scene.textures.exists('diamante-recogepelotas-accion') || sprite.getData('collecting')) return;
      sprite.setData('collecting', true);
      const restingDepth = index === 0 ? -9.3 : -9.5;
      sprite.setVisible(true).setDepth(-8);
      const startX = sprite.x, startY = sprite.y;
      const targetX = img.left + (side === 'near' ? 360 : 620) * img.s;
      const targetY = img.top + (side === 'near' ? 1500 : 980) * img.s;
      const actionRow = index * DIAMANTE_ACCION.frames;
      const run = (x: number, y: number, done: () => void) => scene.tweens.add({
        targets: [sprite, shadow], x, y, duration: 760, ease: 'Sine.easeInOut',
        onUpdate: (tw: Phaser.Tweens.Tween) => {
          const p = tw.progress;
          sprite.setFrame(actionRow + (Math.floor(p * 7) % DIAMANTE_ACCION.frames));
        }, onComplete: done,
      });
      sprite.setTexture('diamante-recogepelotas-accion', actionRow);
      run(targetX, targetY, () => scene.time.delayedCall(180, () => run(startX, startY, () => {
        sprite.setTexture(index === 0 ? 'diamante-recogepelotas-nino' : 'diamante-recogepelotas-nina', 0);
        sprite.setDepth(restingDepth);
        sprite.setData('collecting', false);
      })));
    };
    return {
      serve: () => {
        // Al comenzar el peloteo, cada uno sigue la trayectoria de su lado.
        retrievers[0]?.setFrame(1);
        retrievers[1]?.setFrame(1);
        umpire?.setFrame(1);
      },
      cheer: () => {
        // Al terminar el punto vuelven a esperar mirando al frente.
        retrievers[0]?.setFrame(0);
        retrievers[1]?.setFrame(0);
        umpire?.setFrame(0);
        const ballX = (scene as Phaser.Scene & { ball?: { s: { x: number } } }).ball?.s.x;
        if (ballX !== undefined) collect(ballX < NET_X ? 'near' : 'far');
      },
      collect,
    };
  }
  const set = SETS[ambiente];
  if (!set || !scene.textures.exists(set.key)) return null;
  const clappers: { spr: Phaser.GameObjects.Sprite; anim: string }[] = [];
  let noteTaker: Phaser.GameObjects.Sprite | null = null;
  let noteFrame = 0;
  const { key, meta } = set;
  const hMax = Math.max(...meta.heights);
  for (const seat of set.seats) {
    const scale = (seat.size ?? 1) * (set.seated ? (rivalHeightAt(img.top + seat.y * img.s) * set.seated) / hMax : (set.h * img.s) / hMax);
    const first = seat.row * meta.frames;
    const anim = `${key}-${seat.row}`;
    if (!scene.anims.exists(anim)) {
      scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(key, { start: first, end: first + meta.frames - 1 }), frameRate: set.fps, repeat: 0 });
    }
    const spr = scene.add
      .sprite(img.left + seat.x * img.s, img.top + seat.y * img.s + meta.feetPad * scale, key, first)
      .setOrigin(0.5, 1)
      .setScale(scale)
      .setFlipX(seat.flip)
      .setDepth(-19.5); // sobre la imagen del ambiente y bajo la cancha
    // quieto en el cuadro 1; cada tanto, su movimiento una vez y de vuelta al cuadro 1
    spr.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => spr.setFrame(first));
    if (seat.clap) {
      clappers.push({ spr, anim });
      continue; // sin temporizador: solo aplaude en los puntos
    }
    if (ambiente === 'ambiente-bronce' && seat.row === 3) {
      noteTaker = spr;
      noteFrame = first;
      continue; // mira el saque y el punto; entre puntos se queda apuntando
    }
    const next = () =>
      clock.delayedCall(Phaser.Math.Between(seat.every[0], seat.every[1]), () => {
        if (!scene.sys.isActive() || !spr.active) return;
        spr.play(anim);
        next();
      });
    next();
  }
  if (ambiente === 'ambiente-bronce' && scene.textures.exists('club-dog')) {
    const dog = scene.add.sprite(img.left + 460 * img.s, img.top + 680 * img.s, 'club-dog', 0)
      .setOrigin(0.5, 0.7).setDepth(-19.5).setScale((64 * img.s) / 724);
    if (!scene.anims.exists('club-dog-idle')) scene.anims.create({ key: 'club-dog-idle', frames: scene.anims.generateFrameNumbers('club-dog', { start: 0, end: 7 }), frameRate: 5, repeat: -1 });
    dog.play('club-dog-idle');
  }
  if (!clappers.length && !noteTaker) return null;
  return {
    serve: () => { if (noteTaker?.active) noteTaker.setFrame(noteFrame + 1); },
    collect: () => {},
    cheer: () => {
      if (noteTaker?.active) noteTaker.setFrame(noteFrame);
      for (const c of clappers) {
        // cada uno con su peque�o retraso, como una reacci�n
        clock.delayedCall(Phaser.Math.Between(150, 550), () => {
          if (scene.sys.isActive() && c.spr.active) c.spr.play(c.anim);
        });
      }
    },
  };
}
