import type Phaser from 'phaser';
import { StreamTrack } from './streamMusic';
/**
 * MÚSICA DEL MENÚ (la intro): public/mp3/intro-1.ogg. Suena desde que se abre el menú y SIGUE sonando al pasar por
 * Personalizar, Tienda, Pase y Ranked (no depende de la escena). Parte normal; en sus últimos
 * FADE_MS el volumen baja poco a poco hasta 0 y vuelve a partir desde el principio, una y otra vez.
 * SIGUE durante la búsqueda de rival (Matchmaking / LanSearch) y se apaga con un fundido cuando sale la pantalla VS (`stopIntroMusic`);
 * ahí entra el soundtrack de la cancha.
 * (18-12-2026, log online: el iPhone se cerraba) suena en STREAMING (fx/streamMusic.ts): ya no se decodifica entera en la RAM.
 * El fundido va por reloj real (setInterval): no depende de que la escena siga activa.
 */
const KEY = 'intro-1';
const FILE = 'mp3/intro-1.ogg'; // (10-12-2026) Opus 40 kbps desde el original (antes mp3 56 kbps)
const VOLUME = 0.35;
/** ms finales de cada vuelta en los que el volumen baja hasta 0 */
const FADE_MS = 3000;

let music: StreamTrack | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

/** Una vuelta: suena entera, baja el volumen al final y, al acabar, vuelve a empezar. */
function cycle(snd: StreamTrack, again: boolean) {
  if (music !== snd) return;
  snd.setVolume(VOLUME);
  if (again) snd.restart();
  else snd.play();
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    if (music !== snd || !snd.isPlaying) return;
    const total = snd.duration * 1000;
    if (!total) return;
    const left = total - snd.seek * 1000;
    const fade = Math.min(FADE_MS, total);
    snd.setVolume(left < fade ? VOLUME * Math.max(0, left / fade) : VOLUME);
  }, 80);
  snd.whenEnded(() => cycle(snd, true));
}

/** Empieza la música del menú (si ya suena, no la reinicia: abrir Tienda o girar la pantalla no la corta). */
export function startIntroMusic(_scene: Phaser.Scene) {
  if (music) return;
  music = new StreamTrack(KEY, FILE, VOLUME, false); // si el archivo falta, no suena y sin error
  cycle(music, false);
}

/**
 * Para la música del menú. Con fadeMs baja el volumen de a poco antes de pararla (se usa al
 * aparecer la pantalla VS: la búsqueda de rival sigue con esta música y ahí entra el sonido del VS y luego la del partido).
 */
export function stopIntroMusic(_scene: Phaser.Scene, fadeMs = 0) {
  if (timer) clearInterval(timer);
  timer = null;
  const snd = music;
  music = null;
  if (!snd) return;
  if (fadeMs <= 0 || !snd.isPlaying) return snd.destroy();
  const vol0 = snd.volume;
  const t0 = performance.now();
  const step = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / fadeMs);
    snd.setVolume(vol0 * (1 - k));
    if (k >= 1) {
      clearInterval(step);
      snd.destroy();
    }
  }, 40);
}
