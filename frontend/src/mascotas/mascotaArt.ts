import type Phaser from 'phaser';
import type { MascotaId } from '../domain/player';

export const MASCOTA_PERRO_PERFIL = 'mascota-perro-perfil';
export const MASCOTA_PERRO_CORRIENDO = 'mascota-perro-corriendo';
export const MASCOTA_PERRO_QUIETO = 'mascota-perro-quieto';
export const MASCOTA_PERRO_PATITAS = 'mascota-perro-patitas';
export const MASCOTA_PERRO_ANIM = 'mascota-perro-run';
export const MASCOTA_PERRO_IDLE_ANIM = 'mascota-perro-idle';
export const MASCOTA_PERRO_PATITAS_ANIM = 'mascota-perro-patitas-anim';
/**
 * (09-12-2026, usuario) partido: SORPRENDIDO mientras tu personaje está aturdido; CELEBRANDO al ganar un juego y el partido.
 * v2 (09-12-2026): 4 × 2 = 8 cuadros de 192 que miran a la DERECHA, como las demás (fuente art/mascotas/perro-*-v2.png, tools/build-pet-sheet.py).
 */
export const MASCOTA_PERRO_SORPRENDIDO = 'mascota-perro-sorprendido';
export const MASCOTA_PERRO_CELEBRANDO = 'mascota-perro-celebrando';
export const MASCOTA_PERRO_SORPRENDIDO_ANIM = 'mascota-perro-sorprendido-anim';
export const MASCOTA_PERRO_CELEBRANDO_ANIM = 'mascota-perro-celebrando-anim';

/** frames de las hojas de reacción (v2: 8) */
export const MASCOTA_REACCION_FRAMES = 8;

/**
 * (09-12-2026, usuario) ARTE DE CADA MASCOTA: JAMES (id 'perro') y FLACA (gata). Mismas hojas en las dos (4 × 2 de 192, mirando a la derecha,
 * tools/build-pet-sheet.py con --ref la hoja del perro: mismo tamaño en pantalla y misma línea de pies). Las texturas de JAMES conservan sus claves.
 * `patitasFrames`: gesto de reposo, 4 cuadros de patitas para JAMES y 8 de aseo para las gatas.
 * `hit`: punto que golpea la pelota en el cuadro del coletazo (desde el centro y el pie del cuadro).
 */
export interface PetArt {
  perfil: string; corriendo: string; quieto: string; patitas: string; sorprendido: string; celebrando: string; dash: string; golpe: string;
  files: Record<'perfil' | 'corriendo' | 'quieto' | 'patitas' | 'sorprendido' | 'celebrando' | 'dash' | 'golpe', string>;
  anim: { run: string; idle: string; patitas: string; sorprendido: string; celebrando: string };
  variante?: { textura: string; archivo: string; celebrando: string };
  victoria?: { textura: string; archivo: string; anim: string };
  patitasFrames: number;
  dashPace?: { speed: number; fps: number };
  /** (09-12-2026) escala y pie (originY) propios de SU hoja del dash; sin dar, los de DOG_DEF_SHEET.dash */
  dashSheet?: { scale: number; originY: number };
  hit: { x: number; y: number };
  /** (09-12-2026) cuadro del coletazo en que la cola toca la pelota (índice) y duración de cada cuadro; sin dar: los del perro */
  hitFrame?: number;
  /** (09-12-2026, usuario) color de la estela de velocidad (el de su pelaje) */
  trail: number;
  buttMs?: readonly number[];
}
export const MASCOTA_IDS: readonly MascotaId[] = ['perro', 'flaca', 'gorda', 'oddie'];
/** Mascotas disponibles en la rotación de cartas misteriosas de la Tienda (puede incluir mascotas aún bloqueadas/no jugables). */
export const MASCOTA_CARD_IDS = [...MASCOTA_IDS, 'morita'] as const;
/** nombre que se muestra */
export const MASCOTA_NAME: Record<MascotaId, string> = { perro: 'JAMES', flaca: 'FLACA', gorda: 'GORDA', oddie: 'ODDIE' };
const A = (f: string) => `assets/mascotas/${f}.webp`;
export const PET_ART: Record<MascotaId, PetArt> = {
  perro: {
    perfil: MASCOTA_PERRO_PERFIL, corriendo: MASCOTA_PERRO_CORRIENDO, quieto: MASCOTA_PERRO_QUIETO, patitas: MASCOTA_PERRO_PATITAS,
    sorprendido: MASCOTA_PERRO_SORPRENDIDO, celebrando: MASCOTA_PERRO_CELEBRANDO, dash: 'mascota-perro-dash', golpe: 'mascota-perro-coletazo-v2',
    files: { perfil: A('perro-perfil'), corriendo: A('perro-corriendo'), quieto: A('perro-quieto'), patitas: A('perro-patitas'), sorprendido: A('perro-sorprendido'), celebrando: A('perro-celebrando'), dash: A('perro-dash'), golpe: A('perro-coletazo-v2') },
    anim: { run: MASCOTA_PERRO_ANIM, idle: MASCOTA_PERRO_IDLE_ANIM, patitas: MASCOTA_PERRO_PATITAS_ANIM, sorprendido: MASCOTA_PERRO_SORPRENDIDO_ANIM, celebrando: MASCOTA_PERRO_CELEBRANDO_ANIM },
    patitasFrames: 4,
    dashPace: { speed: 680, fps: 16 },
    // El defensivo usa perro-dash.webp hasta comenzar el coletazo.
    trail: 0xf0a94a, // dorado
    hit: { x: 0.39, y: 0.45 }, // punto de contacto: estrella y pelota del cuadro 5 de perro-coletazo-v2.webp
  },
  flaca: {
    perfil: 'mascota-flaca-perfil', corriendo: 'mascota-flaca-corriendo', quieto: 'mascota-flaca-quieto', patitas: 'mascota-flaca-aseo',
    sorprendido: 'mascota-flaca-sorprendida', celebrando: 'mascota-flaca-celebrando', dash: 'mascota-flaca-dash', golpe: 'mascota-flaca-coletazo',
    files: { perfil: A('flaca-perfil'), corriendo: A('flaca-corriendo'), quieto: A('flaca-quieto'), patitas: A('flaca-aseo'), sorprendido: A('flaca-sorprendida'), celebrando: A('flaca-celebrando'), dash: A('flaca-dash'), golpe: A('flaca-coletazo') },
    anim: { run: 'mascota-flaca-run', idle: 'mascota-flaca-idle', patitas: 'mascota-flaca-aseo-anim', sorprendido: 'mascota-flaca-sorprendida-anim', celebrando: 'mascota-flaca-celebrando-anim' },
    variante: { textura: 'mascota-flaca-salto', archivo: A('flaca-celebrando-salto'), celebrando: 'mascota-flaca-celebrando-salto' },
    victoria: { textura: 'mascota-flaca-victoria-carino', archivo: A('flaca-victoria-carino'), anim: 'mascota-flaca-victoria-carino-anim' },
    patitasFrames: 8,
    trail: 0x9aa3c4, // blanco y negro: gris azulado
    hit: { x: 0.34, y: 0.43 }, // flaca-coletazo.webp, cuadro 5: x 0,84 · y 0,57 desde arriba
  },
  // (09-12-2026, usuario) GORDA: gata tricolor. Su coletazo golpea en el cuadro 6 (índice 5; el 5 es el giro)
  gorda: {
    perfil: 'mascota-gorda-perfil', corriendo: 'mascota-gorda-corriendo', quieto: 'mascota-gorda-quieto', patitas: 'mascota-gorda-aseo',
    sorprendido: 'mascota-gorda-sorprendida', celebrando: 'mascota-gorda-celebrando', dash: 'mascota-gorda-dash', golpe: 'mascota-gorda-coletazo',
    files: { perfil: A('gorda-perfil'), corriendo: A('gorda-corriendo'), quieto: A('gorda-quieto'), patitas: A('gorda-aseo'), sorprendido: A('gorda-sorprendida'), celebrando: A('gorda-celebrando'), dash: A('gorda-dash'), golpe: A('gorda-coletazo') },
    anim: { run: 'mascota-gorda-run', idle: 'mascota-gorda-idle', patitas: 'mascota-gorda-aseo-anim', sorprendido: 'mascota-gorda-sorprendida-anim', celebrando: 'mascota-gorda-celebrando-anim' },
    variante: { textura: 'mascota-gorda-salto', archivo: A('gorda-celebrando-salto'), celebrando: 'mascota-gorda-celebrando-salto' },
    victoria: { textura: 'mascota-gorda-victoria-carino', archivo: A('gorda-victoria-carino'), anim: 'mascota-gorda-victoria-carino-anim' },
    patitasFrames: 8,
    trail: 0xe0782c, // tricolor: naranja
    hit: { x: 0.27, y: 0.49 }, // gorda-coletazo.webp, cuadro 6: x 0,77 · y 0,51 desde arriba
    hitFrame: 5,
    buttMs: [120, 280, 170, 170, 130, 320, 110, 120], // (09-12-2026) giro más rápido
  },
  oddie: {
    perfil: 'mascota-oddie-perfil', corriendo: 'mascota-oddie-corriendo', quieto: 'mascota-oddie-reposo', patitas: 'mascota-oddie-patitas',
    sorprendido: 'mascota-oddie-sorprendida', celebrando: 'mascota-oddie-celebrando', dash: 'mascota-oddie-dash', golpe: 'mascota-oddie-coletazo',
    files: { perfil: A('oddie-quieto'), corriendo: A('oddie-corriendo'), quieto: A('oddie-reposo'), patitas: A('oddie-patitas'), sorprendido: A('oddie-sorprendida'), celebrando: A('oddie-celebrando'), dash: A('oddie-dash'), golpe: A('oddie-coletazo') },
    anim: { run: 'mascota-oddie-run', idle: 'mascota-oddie-idle', patitas: 'mascota-oddie-patitas-anim', sorprendido: 'mascota-oddie-sorprendida-anim', celebrando: 'mascota-oddie-celebrando-anim' },
    patitasFrames: 8,
    trail: 0xf4d3a0,
    hit: { x: 0.3, y: 0.46 }, // punta de la cola en el quinto cuadro (154, 104)
  },
};
export const isMascotaId = (v: unknown): v is MascotaId => typeof v === 'string' && (MASCOTA_IDS as readonly string[]).includes(v);
/** arte de la mascota `id` (sin id válido: JAMES) */
export const petArt = (id?: string): PetArt => PET_ART[isMascotaId(id) ? id : 'perro'];

const sheet = (load: Phaser.Loader.LoaderPlugin, key: string, file: string) => {
  if (!load.textureManager.exists(key)) load.spritesheet(key, file, { frameWidth: 192, frameHeight: 192 });
};

/**
 * Crea (una vez) las animaciones de la mascota cuyas hojas estén cargadas: carrera, reposo, patitas y las dos reacciones.
 * Velocidades: carrera 12, reposo 6, patitas 5 (una vez), sorprendida 8 y celebrando 10 (en bucle).
 */
export function ensurePetAnims(scene: Phaser.Scene, id?: string) {
  const a = petArt(id);
  const mk = (key: string, tex: string, end: number | number[], fps: number, repeat: number) => {
    if (!scene.textures.exists(tex) || scene.anims.exists(key)) return;
    const frames = scene.anims.generateFrameNumbers(tex, typeof end === 'number' ? { start: 0, end } : { frames: end });
    scene.anims.create({ key, frames, frameRate: fps, repeat });
  };
  mk(a.anim.run, a.corriendo, 7, 12, -1);
  mk(a.anim.idle, a.quieto, 7, 6, -1);
  mk(a.anim.patitas, a.patitas, a.patitasFrames - 1, 5, 0);
  mk(a.anim.sorprendido, a.sorprendido, MASCOTA_REACCION_FRAMES - 1, 8, -1);
  mk(a.anim.celebrando, a.celebrando, MASCOTA_REACCION_FRAMES - 1, 10, -1);
  if (a.variante) {
    mk(a.variante.celebrando, a.variante.textura, [0, 1, 2, 2, 2, 3, 3, 0, 0, 0, 0, 0], 10, -1);
  }
  if (a.victoria) mk(a.victoria.anim, a.victoria.textura, MASCOTA_REACCION_FRAMES - 1, 8, 0);
  return a;
}

export function queueMascotaReacciones(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (!isMascotaId(id)) return;
  const a = PET_ART[id];
  sheet(load, a.sorprendido, a.files.sorprendido);
  sheet(load, a.celebrando, a.files.celebrando);
  if (a.variante) sheet(load, a.variante.textura, a.variante.archivo);
  if (a.victoria) sheet(load, a.victoria.textura, a.victoria.archivo);
}

export function queueMascotaPerfil(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (!isMascotaId(id)) return;
  const a = PET_ART[id];
  if (!load.textureManager.exists(a.perfil)) load.image(a.perfil, a.files.perfil);
}

/**
 * (09-12-2026, usuario) la mascota junto al personaje (menú y PERSONALIZAR): a su DERECHA, sentada a sus pies y del alto de la rodilla al pie.
 *  heightK: alto de la mascota / alto visible del personaje · bodyK: mitad del ancho del CUERPO / ancho visible (el retrato lleva la raqueta a un lado)
 */
export const PET_BESIDE = { heightK: 0.36, bodyK: 0.3 }; // (09-12-2026, usuario) un poco más grande (antes 0,3)

/**
 * Coloca el perfil de la mascota a la derecha de un personaje cuyos pies están en (`heroX`, `feetY`), con `heroH` de alto y `heroW` de ancho visibles.
 */
export function placePetBeside<T extends Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>(pet: T, heroX: number, feetY: number, heroW: number, heroH: number, maxRight = Infinity) {
  const h = heroH * PET_BESIDE.heightK;
  const w = (h * pet.width) / pet.height;
  // `maxRight`: borde derecho que no pasa (el menú: el borde de la pantalla y la card de RIESGO)
  return pet.setOrigin(0.5, 1).setDisplaySize(w, h).setPosition(Math.min(heroX + heroW * PET_BESIDE.bodyK + w * 0.5, maxRight - w * 0.5), feetY);
}

/**
 * (09-12-2026, usuario) SOMBRA de la mascota en el suelo, como la del personaje (elipse oscura bajo los pies). Con la mascota ya colocada
 * (origen abajo): ancho = `widthK` de su ancho visible, alto 1/3 del ancho, justo debajo de ella (profundidad - 0.01).
 */
export function addPetShadow(scene: Phaser.Scene, pet: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, color = 0x000000, alpha = 0.3, widthK = 0.68) { // (09-12-2026, usuario) un poco menos grande (antes 0,85)
  const w = pet.displayWidth * widthK;
  return scene.add.ellipse(pet.x, pet.y - w * 0.06, w, w / 3, color, alpha).setDepth(pet.depth - 0.01);
}

/**
 * (09-12-2026, usuario) la mascota en REPOSO (hoja perro-quieto, 8 cuadros en bucle, la misma del partido) para el menú y PERSONALIZAR; mira hacia la
 * IZQUIERDA (hacia el personaje, que queda a su izquierda). Sin la hoja, el perfil quieto de siempre. undefined = no hay arte cargado.
 */
export function addPetIdle(scene: Phaser.Scene, id?: MascotaId): Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | undefined {
  if (!isMascotaId(id)) return undefined;
  const a = ensurePetAnims(scene, id);
  if (scene.textures.exists(a.quieto)) return scene.add.sprite(0, 0, a.quieto, 0).setFlipX(true).play(a.anim.idle);
  return scene.textures.exists(a.perfil) ? scene.add.image(0, 0, a.perfil) : undefined;
}

export function queueMascotaCorriendo(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (isMascotaId(id)) sheet(load, PET_ART[id].corriendo, PET_ART[id].files.corriendo);
}

export function queueMascotaQuieto(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (isMascotaId(id)) sheet(load, PET_ART[id].quieto, PET_ART[id].files.quieto);
}

/**
 * DEFENSIVO del PERRO: usa perro-dash durante la aproximación y luego el coletazo de 8 cuadros.
 * Ambas hojas son 4 × 2 de 192 px y miran a la derecha.
 */
export const MASCOTA_PERRO_DASH = 'mascota-perro-dash';
/** (09-12-2026) hojas del DEFENSIVO de la mascota `id` (sin id: las de todas, p. ej. para ver el del rival online) */
export function queueMascotaDefensivo(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  for (const p of id ? [id] : MASCOTA_IDS) {
    sheet(load, PET_ART[p].dash, PET_ART[p].files.dash);
    sheet(load, PET_ART[p].golpe, PET_ART[p].files.golpe);
  }
}
/** ¿están cargadas las hojas del DEFENSIVO de la mascota `id`? */
export const petDefReady = (scene: Phaser.Scene, id?: string) => scene.textures.exists(petArt(id).dash) && scene.textures.exists(petArt(id).golpe);

/**
 * Tiempos del defensivo en ms reales. La carrera usa el ritmo de cada mascota o los valores de `DOG_DEFENSIVE`, y dura según la distancia,
 * entre `minRunMs` y `maxRunMs`. El golpe reproduce sus 8 cuadros una vez (cada uno lo
 * que diga DOG_BUTT_MS), con el contacto al empezar el cuadro `hitFrame` (el 4.º: el del golpe de cabeza).
 */
// (09-12-2026, usuario) COLETAZO: el contacto es el cuadro 5 (hitFrame 4: la cola golpea con la estrella)
/**
 * (usuario) el PERSONAJE en el DEFENSIVO de mascota (EN ACCIÓN de PERSONALIZAR y el partido, igual en los dos): va hacia la pelota con su
 * CARRERA NORMAL (setMoving, no el sprint del DASH), a velocidad fija speed (unidades de cancha / s), con la animación a nim de su ritmo,
 * y se para al llegar (o al golpear la mascota) en reposo. Queda ack unidades al lado de la pelota (del lado del que venía) y head
 * unidades más atrás en x. La mascota (DOG_DEFENSIVE.speed 520) siempre llega antes.
 */
export const DOG_DEF_PJ = { speed: 240, anim: 0.24, back: 95, ahead: 28 } as const;
export const DOG_DEFENSIVE = { speed: 520, minRunMs: 260, maxRunMs: 1700, dashFps: 11, hitFrame: 4, buttFrames: 8, dashFrames: 8 } as const;
/**
 * (usuario: "que tarde 1 s más antes de golpear, para que se aprecie" y "no veo bien el impacto") ms de cada cuadro del cabezazo: el 1.º
 * (agachado frente a la pelota) dura 1 s más; el del golpe de cabeza (4.º, con la estrella) se queda ~0,3 s para que se vea.
 */
// (09-12-2026) COLETAZO: llega (1), frena derrapando (2, la espera larga de antes), gira (3-4), COLA en la pelota (5, se queda), sigue corriendo (6-8).
// Hasta el contacto, lo mismo que el cabezazo (~1,26 s)
// (09-12-2026, usuario) el giro antes del golpe, más rápido (antes 160, 520, 290, 290)
export const DOG_BUTT_MS = [120, 340, 190, 190, 320, 110, 110, 120] as const;

export interface DogDefPose {
  key: string;
  frame: number;
  /** avance de la carrera (0..1) */
  run: number;
  /** subida del salto del cabezazo (0..1): 1 en el contacto */
  lift: number;
  /** (09-12-2026) tras el coletazo sigue corriendo: avance (0..1) de los cuadros posteriores al contacto */
  post: number;
  /** la mascota (su arte y su punto de golpe) */
  pet: MascotaId;
  /** 'dash' (carrera) o 'golpe' (coletazo) */
  kind: 'dash' | 'golpe';
  done: boolean;
}

/** Cuadro y avance de la EMBESTIDA a los `ms` de empezar (misma cuenta en los dos teléfonos y en la demostración). */
export function dogDefPose(ms: number, runMs: number, petId?: string): DogDefPose {
  const D = DOG_DEFENSIVE;
  const pet: MascotaId = isMascotaId(petId) ? petId : 'perro';
  const a = PET_ART[pet];
  if (ms < runMs) {
    const fps = a.dashPace?.fps ?? D.dashFps;
    return { key: a.dash, frame: Math.floor((ms / 1000) * fps) % D.dashFrames, run: ms / runMs, lift: 0, post: 0, pet, kind: 'dash', done: false };
  }
  // b = cuadro del cabezazo con su fracción (cada cuadro dura lo suyo: DOG_BUTT_MS)
  let t = ms - runMs;
  let b = D.buttFrames;
  const BM = a.buttMs ?? DOG_BUTT_MS;
  const HF = a.hitFrame ?? D.hitFrame;
  for (let f = 0; f < D.buttFrames; f++) {
    if (t < BM[f]) {
      b = f + t / BM[f];
      break;
    }
    t -= BM[f];
  }
  const frame = Math.min(D.buttFrames - 1, Math.floor(b));
  // sube del cuadro 2 al del golpe (hasta la altura de la pelota) y baja en el siguiente; después, en el suelo
  const lift = b < 1 ? 0 : b < HF + 1 ? Math.min(1, (b - 1) / (HF - 1)) : b < HF + 2 ? 1 - (b - HF - 1) : 0;
  const post = Math.max(0, Math.min(1, (b - HF - 1) / (D.buttFrames - HF - 1)));
  return { key: a.golpe, frame, run: 1, lift: Math.max(0, Math.min(1, lift)), post, pet, kind: 'golpe', done: b >= D.buttFrames };
}

/**
 * el punto que toca la pelota en el cuadro del golpe, desde el centro (x) y el pie (y) del cuadro, en fracción del cuadro.
 * (09-12-2026) COLETAZO: la punta de la cola con la estrella del cuadro 5 (medida en perro-coletazo.webp: x 0,89 · y 0,55 desde arriba)
 */
export const DOG_HEAD = { x: 0.39, y: 0.45 } as const;
/** (09-12-2026, usuario: "y luego sigue") cuánto avanza (en anchos de cuadro) en los cuadros tras el coletazo */
export const DOG_POST_RUN = 0.55;

/**
 * (usuario: "con el sprite baja mucho el tamaño") en perro-dash y perro-embestida el perro ocupa menos del cuadro y queda más arriba que en las
 * hojas de siempre (corriendo/quieto): se dibuja a `scale` y con el pie del cuadro en `originY` (los pies tocan el suelo).
 * Medido en art/mascotas: dash ≈ 85 de 443 px vacíos bajo los pies; coletazo (cuadro 1) ≈ 38.
 */
// (09-12-2026) por tipo de hoja (las de FLACA se hicieron con la escala y los pies de las del perro)
export const DOG_DEF_SHEET: Record<'dash' | 'golpe', { scale: number; originY: number }> = {
  dash: { scale: 1.3, originY: 0.81 },
  golpe: { scale: 1.3, originY: 0.83 }, // (09-12-2026) coletazo: pies a 158 de 192
};

type ScreenPt = { sx: number; sy: number; s: number };
/**
 * Dónde se dibuja el perro de la EMBESTIDA (en pantalla): corre en línea desde `from` (sus pies) hasta quedar con la cabeza en la pelota
 * (`ball` = la pelota en el aire; `ground` = su sombra en el suelo) y, en el cabezazo, salta hasta su altura. `scaleAt(s)` = escala de la mascota
 * a esa profundidad. Mismo cálculo en el partido (los dos teléfonos) y en la demostración.
 */
export function dogDefLayout(pose: DogDefPose, from: ScreenPt, ground: ScreenPt, ball: { sx: number; sy: number }, scaleAt: (s: number) => number) {
  const sh = pose.kind === 'dash' ? (PET_ART[pose.pet].dashSheet ?? DOG_DEF_SHEET.dash) : DOG_DEF_SHEET.golpe;
  const hit = DOG_DEF_SHEET.golpe;
  const H = PET_ART[pose.pet].hit; // (09-12-2026) el punto de golpe de ESA mascota
  // la cola en el cuadro del golpe, desde el punto de apoyo (originY) de la hoja del golpe
  const fw = 192 * scaleAt(ground.s) * hit.scale;
  // (09-12-2026, usuario) mira HACIA la pelota: si está a su izquierda, la hoja (que mira a la derecha) va en espejo y la cola queda a la izquierda
  const flip = ball.sx < from.sx;
  const sg = flip ? -1 : 1;
  const endX = ball.sx - sg * H.x * fw;
  const maxLift = Math.max(0, ground.sy - (ball.sy + (H.y - (1 - hit.originY)) * fw));
  // (09-12-2026, usuario) frena al llegar: sale rápido y llega más lento
  const u = 1 - Math.pow(1 - pose.run, 1.7);
  const sx = from.sx + (endX - from.sx) * u + sg * pose.post * DOG_POST_RUN * fw;
  const sy = from.sy + (ground.sy - from.sy) * u;
  const s = from.s + (ground.s - from.s) * u;
  return { sx, sy, s, scale: scaleAt(s) * sh.scale, originY: sh.originY, lift: pose.lift * maxLift, flip };
}

/** ms desde que empieza hasta el contacto del cabezazo. */
const ghostAt = new WeakMap<object, number>();
/**
 * (09-12-2026, usuario: "que se vea que va rápido") EFECTO DE VELOCIDAD de la carrera del DEFENSIVO: imágenes que se quedan atrás y se
 * apagan, y líneas de velocidad detrás (cada 40 ms). `dir` = 1 si corre a la derecha, -1 a la izquierda.
 */
export function petDashFx(add: Phaser.GameObjects.GameObjectFactory, tweens: Phaser.Tweens.TweenManager, spr: Phaser.GameObjects.Sprite, dir: number, petId?: string) {
  const col = petArt(petId).trail;
  const now = performance.now();
  if (now - (ghostAt.get(spr) ?? 0) < 48) return; // (09-12-2026, usuario: "se ve mucho el rastro") menos seguidas
  ghostAt.set(spr, now);
  const g = add.sprite(spr.x, spr.y, spr.texture.key, spr.frame.name).setOrigin(spr.originX, spr.originY).setScale(spr.scaleX, spr.scaleY)
    .setFlipX(spr.flipX).setDepth(spr.depth - 0.05).setAlpha(0.32).setTintFill(col);
  const g0x = g.x;
  // (10-12-2026, usuario: "que no dure tanto") la silueta se apaga antes: 130 ms (antes 220) y algo más tenue al salir (0,32)
  // (usuario: "las sombras quedan sobre la mascota") la mascota se mueve y cambia de profundidad: el rastro se mantiene SIEMPRE debajo de ella
  const below = (o: Phaser.GameObjects.Components.Depth, k: number) => () => {
    if (spr.active && o.depth > spr.depth - k) o.setDepth(spr.depth - k);
  };
  // (usuario: en el partido el rastro no era igual que en EN ACCIÓN) en el partido el DEFENSIVO congela la escena (SmashCinematic pausa TODOS
  // los tweens) y las siluetas se quedaban sin apagarse. Ahora se apagan con su propio reloj (tiempo real), igual en el partido y en la demo
  void tweens;
  fadeReal(g, 130, (k) => {
    g.setAlpha(0.32 * (1 - k * (2 - k))).setX(g0x - dir * 8 * k);
    below(g, 0.05)();
  });
  const h = spr.displayHeight;
  const ln = add.rectangle(spr.x - dir * spr.displayWidth * 0.3, spr.y - h * (0.1 + Math.random() * 0.5), h * (0.35 + Math.random() * 0.3), Math.max(2, h * 0.03), col, 0.75)
    .setOrigin(dir > 0 ? 1 : 0, 0.5).setDepth(spr.depth - 0.04);
  const l0x = ln.x;
  fadeReal(ln, 150, (k) => {
    ln.setAlpha(0.75 * (1 - k)).setScale(1 - 0.8 * k, 1).setX(l0x - dir * h * 0.4 * k);
    below(ln, 0.04)();
  });
}
/** (usuario) anima `o` durante `ms` de tiempo REAL (aunque los tweens de la escena estén pausados) y lo destruye al terminar */
function fadeReal(o: Phaser.GameObjects.GameObject, ms: number, step: (k: number) => void) {
  const scene = o.scene;
  const t0 = performance.now();
  const tick = () => {
    if (!o.active) return void scene.events.off('postupdate', tick);
    const k = Math.min(1, (performance.now() - t0) / ms);
    step(k);
    if (k >= 1) {
      scene.events.off('postupdate', tick);
      o.destroy();
    }
  };
  scene.events.on('postupdate', tick);
  o.once('destroy', () => scene.events.off('postupdate', tick));
}

export function dogDefHitMs(runMs: number, petId?: string) {
  const a = petArt(petId);
  let ms = runMs;
  for (let f = 0; f < (a.hitFrame ?? DOG_DEFENSIVE.hitFrame); f++) ms += (a.buttMs ?? DOG_BUTT_MS)[f];
  return ms;
}

export function dogDefRunMs(dist: number, petId?: string) {
  const D = DOG_DEFENSIVE;
  const speed = petArt(petId).dashPace?.speed ?? D.speed;
  // (09-12-2026, usuario: "no van igual a izquierda y derecha") misma velocidad siempre: el mínimo solo para distancias muy cortas
  return Math.round(Math.max(D.minRunMs, Math.min(D.maxRunMs, (dist / speed) * 1000)));
}

export function queueMascotaPatitas(load: Phaser.Loader.LoaderPlugin, id?: MascotaId) {
  if (isMascotaId(id)) sheet(load, PET_ART[id].patitas, PET_ART[id].files.patitas);
}
