import type Phaser from 'phaser';
import { StreamTrack } from './streamMusic';
import { ambienteForRoom, pickAmbiente } from '../view/CourtView';
import { freshPick } from './tutorialVariety';

/**
 * Música de la cancha (soundtrack del ambiente), compartida entre la pantalla VS y el partido.
 *
 *  - Al empezar la búsqueda se ELIGE el ambiente del próximo partido y se empieza a cargar su soundtrack
 *    (`prepareMatchMusic`, en streaming: solo el comienzo), así ya está listo cuando sale el VS.
 *  - En el VS, 1 s después del sonido "vs", arranca la música (`playMatchMusic`) y SIGUE sonando al pasar al
 *    partido (el gestor de sonido es del juego, no de la escena): el partido usa ese mismo ambiente y no la corta.
 *  - Al terminar el partido o cancelar la búsqueda se para y se suelta (`stopMatchMusic`).
 *
 * Solo se precarga el soundtrack que va a sonar. (18-12-2026, log online: el iPhone se cerraba) suena en STREAMING (fx/streamMusic.ts):
 * ya no se decodifica entero en la RAM (antes ~57 MB por canción).
 */
const VOLUME = 0.22;

/**
 * (26-11-2026, usuario) La música del partido ya NO depende del ambiente: se sortea entre estas en cada partido (1v1 y 2v2). Contra el bot, al
 * azar; ONLINE sale del id de la sala (`trackForRoom`), así los dos (o los cuatro) teléfonos escuchan la MISMA canción.
 * Para sumar una canción: dejarla en public/mp3/<nombre>.ogg (Opus 40 kbps desde el original, ver OPUS_TRACKS) y añadir su nombre aquí y en OPUS_TRACKS.
 */
// (10-12-2026, usuario) soundtrack-4 NUEVO (otra canción que la de antes: original en _temp/respaldo_oficial/audio/soundtrack-4.m4a)
export const MATCH_TRACKS = ['soundtrack-1', 'soundtrack-2', 'soundtrack-3', 'soundtrack-4', 'soundtrack-6', 'soundtrack-7'];
/**
 * (09-12-2026, usuario, peso) estas van en Opus 40 kbps (public/mp3/<nombre>.ogg, aprobado de oído por el usuario): -24 % frente al mp3 de 56 kbps.
 * Se hacen desde el ORIGINAL (_temp/respaldo_oficial/audio/<nombre>.m4a): ffmpeg -i <original> -c:a libopus -b:a 40k <nombre>.ogg. Las demás
 * siguen en mp3 hasta tener su original (desde el mp3 de 56 kbps sonaría peor).
 */
// (10-12-2026, usuario: "optimiza la música") TODAS en Opus 40 kbps, desde su original (_temp/respaldo_oficial/audio/<nombre>.mp3, 96 kbps): -21 %
const OPUS_TRACKS = new Set(['soundtrack-1', 'soundtrack-2', 'soundtrack-3', 'soundtrack-4', 'soundtrack-6', 'soundtrack-7', 'soundtrack-victoria', 'soundtrack-derrota']);
/** canción al azar */
// (26-11-2026, usuario) tutorial: sin repetir canción hasta conocerlas todas (fx/tutorialVariety.ts)
const randomTrack = () => freshPick('music', MATCH_TRACKS, () => MATCH_TRACKS[Math.floor(Math.random() * MATCH_TRACKS.length)]);
/** canción de una sala online: el mismo cálculo en todos los teléfonos (hash del id de la sala, distinto del del ambiente) */
export function trackForRoom(roomId: string): string {
  let h = 2166136261;
  for (const c of `musica:${roomId}`) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 13;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 16;
  return MATCH_TRACKS[(h >>> 0) % MATCH_TRACKS.length];
}
/** canción elegida para el próximo partido (la búsqueda la elige y la precarga; la toca el VS y sigue en el partido) */
let pickedTrack: string | null = null;

let picked: string | null = null;
/** lo que suena ahora (partido o resultado) */
let music: StreamTrack | null = null;
let musicKey = '';
/** la canción elegida, precargándose (en streaming: solo el comienzo del archivo comprimido) hasta que suene */
let pending: StreamTrack | null = null;

const urlOf = (key: string) => `mp3/${key}.${OPUS_TRACKS.has(key) ? 'ogg' : 'mp3'}`;

/** precarga la canción elegida (suelta la que se había precargado si era otra) */
function preload(key: string) {
  if (pending?.key === key || musicKey === key) return;
  pending?.destroy();
  pending = new StreamTrack(key, urlOf(key), VOLUME, true);
}

/** Elige (una vez) el ambiente del próximo partido y empieza a cargar su música. Devuelve su clave ('' = sin imagen). */
export function prepareMatchMusic(scene: Phaser.Scene, doubles = false): string {
  if (picked === null) picked = pickAmbiente(scene, doubles) ?? ''; // (19-11-2026) el 2v2 tiene su propio mapa (CourtView, `only: '2v2'`)
  pickedTrack ??= randomTrack();
  preload(pickedTrack);
  return picked;
}

/**
 * Partido ONLINE emparejado: usa la cancha de la sala y la misma música en los dos teléfonos.
 * Si la sala no indica su cancha, se obtiene del id como la canción.
 */
export function setRoomMatchMusic(scene: Phaser.Scene, roomId: string, doubles = false, serverAmbiente?: string): string {
  const next = ambienteForRoom(scene, roomId, doubles, serverAmbiente) ?? '';
  const track = trackForRoom(roomId);
  picked = next;
  pickedTrack = track;
  preload(track);
  return next;
}

/** Ambiente ya elegido para este partido (lo consume el partido: una revancha vuelve a sortear). */
export function takePickedAmbiente(): string | null {
  const p = picked;
  picked = null;
  return p;
}

/**
 * Hace sonar en bucle la música del partido (si ya suena una del partido, p. ej. desde el VS, no la reinicia). La elegida por la búsqueda;
 * si no hay (revancha), al azar o, online, la de la sala (`roomId`). `_ambiente` queda por compatibilidad (la música ya no depende de él).
 */
export function playMatchMusic(scene: Phaser.Scene, _ambiente: string, roomId?: string) {
  if (music && MATCH_TRACKS.includes(musicKey) && music.isPlaying) return;
  const key = pickedTrack ?? (roomId ? trackForRoom(roomId) : randomTrack());
  pickedTrack = null;
  const ready = pending?.key === key ? pending : null;
  if (ready) pending = null;
  stopMatchMusic(scene, false);
  musicKey = key;
  music = ready ?? new StreamTrack(key, urlOf(key), VOLUME, true);
  music.setVolume(VOLUME);
  music.play();
}

/** Para la música. `release` = además suelta la precargada (fin del partido / búsqueda cancelada). */
export function stopMatchMusic(_scene: Phaser.Scene, release = true) {
  if (fadeTimer) clearInterval(fadeTimer);
  fadeTimer = null;
  music?.destroy();
  music = null;
  if (release) {
    pending?.destroy();
    pending = null;
    picked = null;
    pickedTrack = null;
  }
  musicKey = '';
}
/** volumen de la música del resultado (soundtrack-victoria / soundtrack-derrota) */
const RESULT_VOLUME = 0.5;
/**
 * Fin del partido (apenas termina): corta el soundtrack del ambiente y suena `soundtrack-victoria` (ganaste) o
 * `soundtrack-derrota` (perdiste) en public/mp3/. Se puede llamar varias veces (final con espectáculo, rendición,
 * fin del servidor): la segunda no la reinicia. Se para al salir del partido (stopMatchMusic).
 * Si el archivo no existe no suena nada (el del ambiente ya se cortó).
 */
export function playResultMusic(scene: Phaser.Scene, win: boolean) {
  const key = win ? 'soundtrack-victoria' : 'soundtrack-derrota';
  if (musicKey === key) return;
  stopMatchMusic(scene); // corta y suelta el soundtrack del ambiente
  musicKey = key;
  music = new StreamTrack(key, urlOf(key), RESULT_VOLUME, false);
  playResultCycle(music, false);
}
/** ms finales de cada vuelta en los que el volumen baja poco a poco hasta 0 */
const RESULT_FADE_MS = 4000;
let fadeTimer: ReturnType<typeof setInterval> | null = null;
/**
 * Una vuelta de la música del resultado: suena entera, en sus últimos RESULT_FADE_MS el volumen baja de a poco hasta 0
 * y, al acabar, vuelve a empezar a volumen completo (hasta que se salga de la pantalla: stopMatchMusic).
 * El fundido va por reloj real (setInterval) y no por tweens: no depende de que la escena del partido siga activa.
 */
function playResultCycle(snd: StreamTrack, again: boolean) {
  if (music !== snd) return;
  snd.setVolume(RESULT_VOLUME);
  if (again) snd.restart();
  else snd.play();
  if (fadeTimer) clearInterval(fadeTimer);
  fadeTimer = setInterval(() => {
    if (music !== snd || !snd.isPlaying) return;
    const total = snd.duration * 1000;
    if (!total) return;
    const left = total - snd.seek * 1000;
    const fade = Math.min(RESULT_FADE_MS, total);
    snd.setVolume(left < fade ? RESULT_VOLUME * Math.max(0, left / fade) : RESULT_VOLUME);
  }, 80);
  snd.whenEnded(() => playResultCycle(snd, true));
}
