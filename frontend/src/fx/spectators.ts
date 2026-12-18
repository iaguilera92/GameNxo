import Phaser from 'phaser';
import type { AmbientClock } from './ambientClock';
import BARRIO from '../view/espectadores-barrio.json';
import ARCILLA from '../view/espectadores-arcilla.json';
import { COURT, NET_X } from '../config';
import { VIEW, project } from '../view/projection';
import { CHAR_UNITS_H } from '../characters/skins';
import { DIAMOND_RETRIEVER, diamondRetrieverForX } from './diamondRetrievers';

const CLUB = {
  file: 'assets/ambientes/espectadores-club.webp',
  cell: { w: 170, h: 290 },
  rows: 4,
  frames: 8,
  feetPad: 2,
  heights: [275, 270, 270, 278],
} as typeof BARRIO;
// Cuatro hojas: 8 cuadros horizontales por personaje (reposo, carrera ×4, agacharse, tomar, levantar). Índice = diamondRetrieverForX.
// (16-12-2026, usuario) La 4.ª es el niño de pie junto al muro del fondo rival (diamante-recoge-nino-pared, armada desde su dibujo
// con los pies en la fila 708): recoge en el fondo del rival. La 3.ª, la niña del fondo del jugador, toda DE ESPALDAS (sale desde
// cámara hacia la cancha; diamante-recoge-nina-fondo-espalda, misma forma). Ya no se usan diamante-recoge-nino-fondo ni -nina-fondo.
const DIAMOND_RETRIEVERS = [
  'diamante-recoge-nino-red', 'diamante-recoge-nina-red', 'diamante-recoge-nina-fondo-espalda', 'diamante-recoge-nino-pared',
] as const;
const RETRIEVER_CELL = { w: 271, h: 724 };
// (16-12-2026, usuario: "todos se agachan 2 veces") Cuadros por hoja. Hojas de la RED (niño y niña): 0 agachado esperando,
// 1 medio agachado (arranque), 2-4 carrera, 5 agachado tomando la pelota, 6 de pie con la pelota, 7 agachado otra vez con la
// pelota: el 1 en la carrera y el 7 al final hacían agacharse de nuevo, ya no se usan. Hojas nuevas (muro y fondo del jugador):
// 0 reposo, 1-4 carrera, 5 agacharse, 6 tomar, 7 levantarse.
const RETRIEVER_FRAMES = {
  red: { run: [2, 3, 4, 3], reach: 5, take: 5, lift: 6 },
  nueva: { run: [1, 2, 3, 4], reach: 5, take: 6, lift: 7 },
} as const;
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
      { row: 0, x: 382, y: 680, flip: false, every: [7000, 14000], clap: true, size: 0.72 },
      { row: 1, x: 430, y: 680, flip: true, every: [7000, 14000], clap: true, size: 0.72 },
      { row: 2, x: 80, y: 710, flip: false, every: [5000, 11000], size: 1.1 }, // sentada con teléfono, sobre el asiento del banco izquierdo
      { row: 3, x: 170, y: 880, flip: false, every: [5000, 10000], size: 1.15 }, // mujer de pie tomando nota, junto a la red a la izquierda (16-12-2026: 210 -> 170, más a la izquierda)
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
      // (17-12-2026, usuario) perrito y mujer de lentes 0,2 % del ancho a la izquierda (~2 px de 977; antes x 149 / 123)
      // (17-12-2026, usuario) perrito y mujer de lentes 1 % del alto más arriba (~19 px de 1930; antes y 634 / 665)
      { row: 3, x: 147, y: 615, flip: false, every: [7000, 14000] }, // grada izquierda: el perrito; y +320 por la extensión del cielo
      // (23-11-2026, usuario) la de lentes un poco más abajo por el mismo escalón (antes 217,520)
      { row: 0, x: 121, y: 646, flip: false, every: [6000, 12000], clap: true, size: 1.15 }, // grada izquierda, escalón de abajo: lentes de sol; y +320
      // (23-11-2026, usuario) los dos de la derecha en el MISMO escalón (el de abajo), juntos sin taparse (~60 px de separación por el escalón);
      // la chica más abajo (antes 1268,440 / 1307,520)
      // (23-11-2026, usuario) las dos un poco más a la derecha (antes 1277 / 1337)
      // (23-11-2026, usuario) la del celular más abajo y a la derecha (antes 1302,490); la chica más a la derecha y más grande (antes 1362)
      // (17-12-2026, usuario) las dos de la derecha un 3 % más grandes (antes size 1 / 1,15)
      { row: 2, x: 841, y: 641, flip: true, every: [5000, 10000], size: 1.03 }, // grada derecha, escalón de abajo: mira el celular; y +320
      { row: 1, x: 879, y: 670, flip: true, every: [6000, 12000], clap: true, size: 1.185 }, // grada derecha, escalón de abajo: la chica; y +320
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
    for (const key of DIAMOND_RETRIEVERS) {
      if (!load.textureManager.exists(key)) load.spritesheet(key, `assets/ambientes/${key}.webp`, { frameWidth: RETRIEVER_CELL.w, frameHeight: RETRIEVER_CELL.h });
    }
    if (!load.textureManager.exists('diamante-arbitro')) load.spritesheet('diamante-arbitro', 'assets/ambientes/diamante-arbitro.webp', { frameWidth: 724, frameHeight: 724 });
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
    // (16-12-2026, usuario) Anclados a la CANCHA (coordenadas de mundo, project), no a la imagen: en teléfonos más altos que
    // 720 × 1280 la imagen del estadio se agranda (drawCourtView) pero la cancha no, y en px de imagen la silla, el árbitro y el
    // niño se salían de la pantalla. Así quedan igual en todos los teléfonos. Tamaños en px de pantalla: R = escala de la imagen
    // en 720 × 1280. Todos fuera del pasillo de dobles (y < COURT.top - ALLEY = 158 a la izquierda; y > COURT.bottom + ALLEY = 662).
    const R = 1.25;
    // Dos junto a la red, uno en el fondo del jugador (espera fuera de cámara) y uno de pie junto al muro del fondo rival.
    // Cada uno tiene su propia hoja de correr y recoger. size: factor sobre retrieverScaleAt; feet: origen en los pies (fila 708).
    const homes = [
      { x: 578, y: 128, flip: false, hidden: false, front: true, size: 1, feet: false }, // niño: un poco por debajo del poste izquierdo de la red, fuera del pasillo (más abajo se sale de la pantalla), de nuestro lado: DELANTE de la red
      { x: 745, y: 700, flip: true, hidden: false, front: false, size: 1, feet: false },  // niña: lado del rival, fuera del pasillo de dobles derecho
      { x: -200, y: (COURT.top + COURT.bottom) / 2, flip: false, hidden: true, front: false, size: 1.15, feet: true },  // niña del fondo del jugador, de espaldas: espera bajo la pantalla, al medio (sy ~2060: oculta hasta teléfonos de 720 × 1890) y entra corriendo desde abajo
      // niño de pie del muro: en reposo mide 1,05 del rival (su dibujo de pie mide 396 de 724 px: 0,792 × 1,326)
      { x: 1333, y: 600, flip: false, hidden: false, front: false, size: 1.326, feet: true },
    ] as const;
    const retrievers: Phaser.GameObjects.Sprite[] = [];
    const retrieverShadows: Phaser.GameObjects.Ellipse[] = [];
    const retrieverScaleAt = (screenY: number) => (rivalHeightAt(screenY) * 0.7) / 350;
    // La red se dibuja a la profundidad de su centro en pantalla (MatchView: NetView); el de nuestro lado va encima de ella.
    const netDepth = project(NET_X, (COURT.top + COURT.bottom) / 2, 0).sy;
    // Tope de tamaño: al entrar desde debajo de la pantalla no crece más que cerca de nuestra línea de fondo.
    const nearestY = project(COURT.left - 70, (COURT.top + COURT.bottom) / 2, 0).sy;
    const scaleOf = (i: number, screenY: number) => retrieverScaleAt(Math.min(screenY, nearestY)) * homes[i].size;
    // Sombra centrada en la línea de los pies (16-12-2026, usuario: los de la red no tenían sombra visible: quedaba 5R más arriba,
    // tapada por las piernas). Hojas de la red: pies en la fila ~555 y origen 0,78 (565): los pies quedan ~10 px de celda arriba.
    const shadowDy = (i: number, scale: number) => (homes[i].feet ? 0 : 10 * scale);
    const homeDepth = (i: number) => (homes[i].front ? netDepth + 0.5 : -9.3);
    let umpire: Phaser.GameObjects.Image | null = null;
    if (DIAMOND_RETRIEVERS.every((key) => scene.textures.exists(key))) {
      homes.forEach((home, index) => {
        const { sx: x, sy: y } = project(home.x, home.y, 0);
        const shadow = scene.add.ellipse(x, y - shadowDy(index, scaleOf(index, y)), 34 * R, 9 * R, 0x0b1a0e, 0.34)
          .setDepth(home.front ? netDepth + 0.4 : -9.6).setVisible(!home.hidden);
        const sprite = scene.add.sprite(x, y, DIAMOND_RETRIEVERS[index], 0)
          .setOrigin(0.5, home.feet ? 708 / RETRIEVER_CELL.h : 0.78).setScale(scaleOf(index, y)).setFlipX(home.flip)
          .setDepth(homeDepth(index)).setVisible(!home.hidden);
        retrievers.push(sprite);
        retrieverShadows.push(shadow);
      });
    }
    // Silla fuera del pasillo de dobles izquierdo, junto a la red (lado del rival); el árbitro va sentado encima.
    const chair = project(NET_X + 16, 112, 0); // a la altura de la red (+16: 0,8 % más arriba), pegada al borde izquierdo
    if (scene.textures.exists('diamante-silla-arbitro')) {
      const sourceH = scene.textures.get('diamante-silla-arbitro').getSourceImage().height;
      scene.add.image(chair.sx, chair.sy, 'diamante-silla-arbitro')
        .setOrigin(0.5, 1).setScale((165 * R) / sourceH).setDepth(-9.4);
    }
    if (scene.textures.exists('diamante-arbitro')) {
      umpire = scene.add.image(chair.sx - 3 * R, chair.sy - 94 * R, 'diamante-arbitro', 0) // sentado en el asiento de la silla
        .setOrigin(0.5, 1).setScale((86 * R) / 724).setDepth(-9.3);
    }
    const match = scene as Phaser.Scene & {
      phase?: string;
      ball?: { s: { x: number; y: number }; shadow: Phaser.GameObjects.Ellipse; setVisible: (visible: boolean) => void };
    };
    const collectAt = (index: number, ballX: number, ballY: number) => {
      const sprite = retrievers[index];
      const shadow = retrieverShadows[index];
      if (!sprite || !shadow || sprite.getData('collecting')) return;
      const frames = homes[index].feet ? RETRIEVER_FRAMES.nueva : RETRIEVER_FRAMES.red;
      sprite.setData('collecting', true);
      // (16-12-2026, usuario) Al recoger se ordenan por su y de pantalla, como los personajes: la pelota usa sy + 2 (Ball.ts), así que
      // el recogepelotas (sy + 4) queda ENCIMA de la pelota que toma, y la red (profundidad = su centro en pantalla) lo tapa solo si está detrás.
      const runDepth = () => { sprite.setDepth(sprite.y + 4); shadow.setDepth(sprite.y + 1); };
      sprite.setVisible(true);
      runDepth();
      shadow.setVisible(true);
      const startX = sprite.x, startY = sprite.y;
      const run = (x: number, y: number, maxMs: number, done: () => void) => {
        const distance = Math.hypot(x - sprite.x, y - sprite.y);
        scene.tweens.add({
          targets: sprite, x, y, duration: Phaser.Math.Clamp(distance * 2.1, DIAMOND_RETRIEVER.runMinMs, maxMs), ease: 'Linear',
          onUpdate: () => {
            sprite.setFrame(frames.run[Math.floor(scene.time.now / 90) % frames.run.length]);
            sprite.setScale(scaleOf(index, sprite.y)); // crece al acercarse a cámara y se achica hacia el fondo
            runDepth();
            shadow.setPosition(sprite.x, sprite.y - shadowDy(index, sprite.scaleY));
            shadow.setScale(sprite.scaleX / scaleOf(index, startY));
          }, onComplete: done,
        });
      };
      const returnHome = () => {
        sprite.setFlipX(startX < sprite.x);
        run(startX, startY, DIAMOND_RETRIEVER.returnMaxMs, () => {
          sprite.setFrame(0);
          sprite.setFlipX(homes[index].flip).setDepth(homeDepth(index)).setVisible(!homes[index].hidden);
          shadow.setVisible(!homes[index].hidden).setDepth(homes[index].front ? netDepth + 0.4 : -9.6);
          sprite.setData('collecting', false);
        });
      };
      const pickup = () => {
        if (match.phase !== 'pointover') { returnHome(); return; }
        sprite.setFrame(frames.reach); // se agacha UNA vez: agacharse -> tomar -> levantarse
        scene.time.delayedCall(DIAMOND_RETRIEVER.reachMs, () => {
          if (match.phase !== 'pointover') { returnHome(); return; }
          sprite.setFrame(frames.take);
          match.ball?.setVisible(false); // ya está en la mano: no queda otra pelota en el suelo
          scene.time.delayedCall(DIAMOND_RETRIEVER.liftMs - DIAMOND_RETRIEVER.reachMs, () => {
            sprite.setFrame(frames.lift);
            scene.time.delayedCall(120, returnHome);
          });
        });
      };
      const arrive = (adjusted: boolean) => {
        if (match.phase !== 'pointover') { returnHome(); return; }
        const ball = match.ball;
        if (!adjusted && ball) {
          // La sombra sigue a la pelota que se ve (incluido el pequeño retraso visual de los golpes).
          const actual = ball.shadow.visible ? { sx: ball.shadow.x, sy: ball.shadow.y } : project(ball.s.x, ball.s.y, 0);
          if (Math.hypot(actual.sx - sprite.x, actual.sy - sprite.y) > 18 * R) {
            sprite.setFlipX(actual.sx < sprite.x);
            run(actual.sx, actual.sy, 260, () => arrive(true));
            return;
          }
        }
        pickup();
      };
      const target = project(ballX, ballY, 0);
      sprite.setFlipX(target.sx < startX);
      run(target.sx, target.sy, DIAMOND_RETRIEVER.runMaxMs, () => arrive(false));
    };
    const collect = (_side: 'near' | 'far') => {
      const ball = match.ball?.s;
      if (ball && match.phase === 'pointover') collectAt(diamondRetrieverForX(ball.x), ball.x, ball.y);
    };
    return {
      serve: () => {
        // Al comenzar el peloteo, cada uno sigue la trayectoria de su lado.
        retrievers.forEach((sprite) => { if (!sprite.getData('collecting')) sprite.setFrame(0); });
        umpire?.setFrame(1);
      },
      cheer: () => {
        // Al terminar el punto vuelven a esperar mirando al frente.
        retrievers.forEach((sprite) => { if (!sprite.getData('collecting')) sprite.setFrame(0); });
        umpire?.setFrame(0);
        // El punto puede terminar en pleno vuelo: esperamos a que la pelota se acerque al suelo.
        scene.time.delayedCall(250, () => {
          const ballX = match.ball?.s.x;
          if (ballX !== undefined) collect(ballX < NET_X ? 'near' : 'far');
        });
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
      // (16-12-2026, usuario) sombra a sus pies, como los recogepelotas del diamante; bajo ella y sobre la imagen
      scene.add.ellipse(spr.x, img.top + seat.y * img.s, spr.displayWidth * 0.7, spr.displayWidth * 0.2, 0x000814, 0.45).setDepth(-19.6);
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
