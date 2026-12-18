/**
 * TEMA: TIPOS del partido que antes estaban arriba de MatchScene.ts (movidos tal cual en el paso 1).
 * NO HACE: lógica ni estado.
 * ESTADO PROPIO (private): ninguno.
 * ESCRIBE COMPARTIDO: nada.
 * LEE: tipos de logic/, objects/, view/, domain/.
 * ETAPA del cuadro: ninguna. CICLO: ninguno.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔.
 */
import Phaser from 'phaser';
import type { HeliRingFx } from '../../fx/heliRing';
import type { BodyTintFx } from '../../fx/bodyTintFx';
import type { EnergyRallyPlan, P3, P2 } from '../../logic/EnergyRally';
import type { RoundPlan, RoundWho } from '../../logic/NetDuel';
import type { BallState } from '../../objects/Ball';
import type { DuelGaze, DuelVignette, DuelScore, DuelPressure } from '../../fx/NetDuelFx';
import type { Character } from '../../objects/Character';
import type { MascotaId } from '../../domain/player';
import type { petArt } from '../../mascotas/mascotaArt';

export type Who = 'player' | 'bot';
/** ULTI LEGENDARIA BOLA DE ENERGÍA en curso (logic/EnergyRally.ts, fx/energyBallCine.ts). Nace en legendCharge y muere en legendEnd. */
export interface LegendRun {
  /** quién la lanza en ESTE teléfono: 'player' (yo) o 'bot' (el rival en red; en el 2v2 online, el compañero) */
  att: Who;
  /** (18-12-2026) el que la lanza y el que la recibe (1v1: tú y el rival; 2v2 online: tú o tu compañero, y un bot rival) */
  A: Actor;
  V: Actor;
  /** 2v2 online: la lanza tu COMPAÑERO contra un bot (aquí solo se ve: no eres ni el que la lanza ni la víctima) */
  spect?: boolean;
  /** velocidad REAL del golpe final de la ULTI (infernoImpact): la pelota sale con ella al soltar la cinemática */
  finalVel?: { vx: number; vy: number; vz: number };
  /** qué ULTI LEGENDARIA: 'energy' (BOLA DE ENERGÍA) o 'hurricane' (HURACÁN) */
  power: 'energy' | 'hurricane' | 'helicopter' | 'apocalipsis';
  /** APOCALIPSIS: ya cayó el meteorito / ya salió el globo / corre bajo el globo (1 corriendo, 2 llegó) */
  apocHit?: boolean;
  apocPeak?: boolean;
  apocMove?: number;
  /** METEORO: ya pasó al cuadro 3 de golpes-8 al subir; la pantalla se oscureció en el salto */
  apocRise?: boolean;
  apocDark?: boolean;
  /** el brillo de estrella roja del salto (para cerrarlo) */
  apocStar?: () => void;
  /** la estrella roja de la CARGA del primer golpe (se quita al golpear) */
  apocChargeStar?: () => void;
  /** el aro que se cierra sobre la pelota antes del golpe final */
  apocRingG?: Phaser.GameObjects.Graphics;
  /** HELICÓPTERO: ya saltó (salto del smash) / ya empezó a girar (sonido de aspas) / usa la hoja del helicóptero (null = aún no se sabe) */
  helicopterJump?: boolean;
  helicopterSpin?: boolean;
  /** Espiral eléctrica detrás de NXO durante los cuadros 1–4 del giro. */
  helicopterLightning?: Phaser.GameObjects.Image;
  /** TORNADO en la T: 1 = cuadro 1 (de pie), 2 = cuadro 2 (zoom y pausa) */
  heliStage?: number;
  /** aro que se cierra sobre la pelota durante la espera (cuadros 5 y 6) y si la pelota ya quedó con energía */
  heliRing?: HeliRingFx;
  heliCharged?: boolean;
  /** ya terminó el giro (vuelve derecho para el smash) */
  helicopterUpright?: boolean;
  /** escala X del dibujo antes del giro sin hoja (se devuelve al terminar) */
  helicopterRigSx?: number;
  helicopterCustom?: boolean;
  /** cámara antes del acercamiento del HELICÓPTERO (se devuelve al terminar) */
  camFrom?: { zoom: number; x: number; y: number };
  /** HURACÁN: el tornado ya empezó */
  hTornado?: boolean;
  /** HURACÁN: la pose de salto ya se puso al llegar a la T */
  hJumpPose?: boolean;
  /** HURACÁN: llegó a la T con los cuadros de golpes-8 (hay hoja especial) y si ya está en el cuadro 2 */
  hPoseOk?: boolean;
  hStage2?: boolean;
  /** HURACÁN: carrera a la T (0 no, 1 corriendo, 2 llegó), la esfera ya se desarmó, la hoja del tornado ya se precargó */
  hMove?: number;
  /** HURACÁN: instante (t del guion) de la última sombra de la carrera a la T y cuántas van */
  hGhostT?: number;
  hGhosts?: number;
  hBroke?: boolean;
  /** HURACÁN: la silueta amarilla que va cubriendo el cuerpo (fx/bodyTintFx.ts) */
  hGlow?: BodyTintFx;
  hWarm?: boolean;
  plan: EnergyRallyPlan;
  /** el guion está en las coordenadas del otro teléfono (soy la víctima): se espeja */
  mirror: boolean;
  /** 'charge' = carga de 6 s (SmashCinematic activa) · 'rally' = peloteo automático (tickLegend) */
  stage: 'charge' | 'rally';
  /** ms del peloteo (con el tiempo de los fotogramas: se para con la pausa) */
  t: number;
  /** por tiro del guion: 1 = golpe empezado, 2 = contacto, 4 = estirada del rival */
  done: Uint8Array;
  /** salió la BOLA DE ENERGÍA final */
  finalFired: boolean;
  /** la ZONA / el aura ya estaban encendidas (no se apagan al terminar) */
  zoneWas: boolean;
  auraWas: boolean;
  lastAt: number;
  /** puntos de trabajo (sin crear objetos por fotograma) */
  pb: P3;
  pa: P2;
  pv: P2;
  /** sitio de peloteo del que la lanza, posición inicial del rival y su sitio de peloteo (en ESTE teléfono) */
  to: P2;
  v0: P2;
  vTo: P2;
}
export type Phase = 'intro' | 'serve' | 'toss' | 'rally' | 'pointover' | 'over';
/** DUELO RED en curso (logic/NetDuel.ts, fx/NetDuelFx.ts). Nace en duelStart y muere en duelEnd / duelAbort. */
export interface DuelRound extends RoundPlan {
  /** golpes automáticos ya dados */
  hits: number;
  ringOn: boolean;
  closed: boolean;
  resolved: boolean;
  /** error en ms del toque de cada uno respecto al cierre del aro (null = no tocó); el del rival (red) llega en 'duel-tap' */
  tap: number | null;
  rival: number | null;
  /** toque demasiado PRONTO (fallo: ¡PRONTO!, cuenta como sin toque) de cada uno */
  early: boolean;
  rivalEarly: boolean;
  /** el número de ms de cada uno ya salió sobre su personaje */
  shownP: boolean;
  shownB: boolean;
  /** DESTELLO del ganador de la ronda anterior: índice de su primer golpe de este peloteo (-1 = aún ninguno) y de quién es */
  boostHit: number;
  boostWho: Who | null;
  /** AUTO: ms (respecto al cierre) en que toca el piloto automático */
  autoAt: number | null;
  winner: RoundWho | null;
}
export interface DuelState {
  /** intro = inicio congelado · rounds = las 3 rondas · wait = (red) espera el ganador del juez · aim = el ganador elige el lado · hit = sale el globo */
  stage: 'intro' | 'rounds' | 'wait' | 'aim' | 'hit';
  /** quién iba a recibir la pelota (gana los empates del duelo) */
  receiver: Who;
  /** este teléfono decide los resultados (modo bot: siempre; en red: el que recibe la pelota) */
  judge: boolean;
  /** performance.now() al empezar el inicio y al empezar las rondas; último fotograma (para la cámara) */
  t0: number;
  tR0: number;
  lastAt: number;
  /** golpes del peloteo de cada ronda (2-3) y cuántos golpes llevan las rondas anteriores */
  plan: number[];
  gBase: number[];
  rounds: DuelRound[];
  winner: Who | null;
  /** ganador que llegó del juez (red) antes de tiempo */
  pending: Who | null;
  waitUntil: number;
  /** performance.now() al empezar la elección del lado */
  aimAt: number;
  /** pelota al empezar y su estado al empezar el duelo (se restaura si se cancela) */
  ballFrom: { x: number; y: number; z: number };
  saved: BallState;
  /** lado del globo en las coordenadas de ESTE teléfono: -1 = y menor, 1 = y mayor */
  side: -1 | 1 | null;
  gaze: DuelGaze;
  vignette: DuelVignette;
  ring: Phaser.GameObjects.Graphics;
  score: DuelScore;
  aimG: Phaser.GameObjects.Graphics | null;
  /** borde rojo que late (PRESIÓN) y el lateral de cada personaje al empezar (a él vuelven al cerrarse cada aro) */
  press: DuelPressure;
  y0: { player: number; bot: number };
  spectators: {
    actor: Actor;
    alpha: number;
    sprites: Phaser.GameObjects.Sprite[];
    tweens: Phaser.Tweens.Tween[];
  }[];
  /** rondas decididas (sube el zoom y el latido) */
  done: number;
  /** RONDA DECISIVA (1-1 antes de la tercera): su viñeta oscura y cuándo empezó */
  decisive: boolean;
  vig2: DuelVignette | null;
  decAt: number;
}
/** Personaje en coordenadas lógicas de cancha (x = profundidad, y = lateral). */
export interface Actor {
  ch: Character;
  /** profundidad extra (placeActor): tu personaje sobre el oscurecido de la guía del nivel 1 */
  depthBoost?: number;
  x: number;
  y: number;
  /** +1 jugador (mira hacia x creciente), -1 bot */
  dir: number;
  stun: number;
  /** hasta este instante (time.now) su 'stun' es solo un empujón leve (golpe cargado al máximo): sin estrellas */
  softUntil?: number;
  /** hasta este instante (time.now) está aturdido por el ESPECIAL o la ULTI (su mascota se queda en el cuadro 4 de SORPRENDIDO) */
  powerStunUntil?: number;
  /** 1 = normal; 0 = desaparecido (teleport) */
  warp: number;
  vanished: boolean;
  /** altura extra del dibujo (SUPERSALTO), en unidades z; la sombra/profundidad siguen en el suelo */
  lift?: number;
  remoteRemate?: { rise?: Phaser.Tweens.Tween; ended?: boolean };
  remateLanding?: { onLanded?: () => void };
  /** raqueta en el suelo tras recibir la ULTI (RACKET_LOSS): sin ella no golpea ni usa habilidades */
  racket?: { x: number; y: number; img: Phaser.GameObjects.Image; mark: Phaser.GameObjects.Ellipse; shadow: Phaser.GameObjects.Ellipse; landed: boolean } | null;
  /** salió volando al cielo (ESPECIAL recibido sin raqueta): renderActors no lo coloca hasta el punto siguiente */
  launched?: boolean;
  /** VOLTERETA / PATINAJE: giro del dibujo en rad (sobre su centro) y agachado al caer (0..1); renderActors los aplica */
  spin?: number;
  spinWas?: boolean;
  /** la sombra del personaje está fuera de su sitio (salto / giro): renderActors la devuelve a los pies al aterrizar */
  shadowMoved?: boolean;
  squat?: number;
  /**
   * SOLO DIBUJO: tras un salto al instante hasta la pelota (snapToBall, dashBall) el
   * sprite se dibuja corrido `dx`/`dy` hacia donde estaba y llega a su sitio en `ms` (el frame de impacto de la raqueta). La posición
   * lógica ya saltó: no cambia el alcance ni el golpe.
   */
  snapVis?: { dx: number; dy: number; t0: number; ms: number };
  /** polvo de la carrera: última posición, distancia recorrida y hora de la última nube */
  dust?: { x: number; y: number; at: number; acc: number; last: number; dir: 1 | -1 };
}
/**
 * una MASCOTA que sigue a su dueño en el partido: la tuya ('player') y, online 1v1, la del rival ('bot', llega en opponent.mascota).
 * La del rival va a SU derecha, que en esta pantalla es la izquierda (-y), igual que en su teléfono visto en espejo.
 */
export type PetFollow = {
  /** (18-12-2026) 'mate': la de tu COMPAÑERO del 2v2 online (llega en opponent.mascota), en tu lado de la cancha */
  who: 'player' | 'bot' | 'mate';
  id: MascotaId;
  art: ReturnType<typeof petArt>;
  spr: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse | null;
  pos: { x: number; y: number };
  /** quieta y con el cuadro congelado durante el DEFENSIVO SAMURAI (renderPet la suelta al terminar) */
  flashFrozen?: boolean;
  patitasNextAt: number;
  /** CELEBRA hasta este instante (al ganar un juego; al ganar el partido, Infinity) */
  celebrateUntil: number;
  /** juegos ganados por su dueño la última vez que se miró (para celebrar al ganar uno, también en red) */
  gamesSeen: number;
};
