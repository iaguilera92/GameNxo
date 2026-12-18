import Phaser from 'phaser';
/**
 * (18-12-2026, log online: el iPhone se cerró al cargar el partido y al empezar el final, cuando entra la música de victoria / derrota)
 * MÚSICA EN STREAMING: las canciones largas (menú, partido, victoria / derrota) ya NO se decodifican enteras en la RAM (Phaser las
 * guardaba como AudioBuffer: ~57 MB por canción). Suenan con un <audio> que lee el archivo comprimido de a poco (unos cientos de KB).
 *
 * - El <audio> pasa por el mismo Web Audio del juego (MediaElementSource -> ganancia propia -> `sound.destination` de Phaser): el
 *   SONIDO apagado en Ajustes (sound.mute) y la app minimizada (contexto suspendido) lo silencian igual que al resto. En iOS
 *   `audio.volume` no se puede cambiar: por eso el volumen va en la ganancia.
 * - iOS / WebView solo dejan sonar un <audio> que ya sonó una vez tras un toque. Se reusan unos pocos <audio> ("puestos") que se
 *   DESBLOQUEAN en el primer toque de la pantalla. Si una canción pide sonar antes, espera y suena al primer toque.
 * - Al minimizar la app se pausan y al volver siguen (pauseStreams / resumeStreams, desde main.ts).
 * Los efectos cortos siguen en Phaser (sound.add / play): esto es solo para la música.
 */

type Slot = { el: HTMLAudioElement; gain: GainNode | null; busy: boolean; unlocked: boolean };

let game: Phaser.Game | null = null;
const slots: Slot[] = [];
const live = new Set<StreamTrack>();
/** canciones que pidieron sonar y el teléfono no las dejó (sin toque aún): suenan al próximo toque */
const waiting = new Set<StreamTrack>();
let hidden = false;

type WebAudioMgr = { context: AudioContext; destination: AudioNode; mute: boolean };
function webAudio(): WebAudioMgr | null {
  const sm = game?.sound as unknown as Partial<WebAudioMgr> | undefined;
  return sm?.context && sm.destination ? (sm as WebAudioMgr) : null;
}

/** 0,05 s de silencio (WAV) para desbloquear un <audio> en el primer toque */
let silentUrl = '';
function silence(): string {
  if (silentUrl) return silentUrl;
  const n = 2205;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 44100, true);
  v.setUint32(28, 88200, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, n * 2, true);
  silentUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  return silentUrl;
}

function newSlot(): Slot {
  const el = new Audio();
  el.preload = 'auto';
  el.setAttribute('playsinline', '');
  let gain: GainNode | null = null;
  const wa = webAudio();
  if (wa) {
    try {
      const src = wa.context.createMediaElementSource(el);
      gain = wa.context.createGain();
      src.connect(gain);
      gain.connect(wa.destination);
    } catch {
      gain = null;
    }
  }
  const s: Slot = { el, gain, busy: false, unlocked: false };
  slots.push(s);
  return s;
}

function unlockAll() {
  for (const s of slots) {
    if (s.unlocked || s.busy) continue;
    s.el.src = silence();
    s.el
      .play()
      .then(() => {
        s.unlocked = true;
        if (!s.busy) s.el.pause();
      })
      .catch(() => undefined);
  }
  for (const t of [...waiting]) t.retry();
}

/** Llamar una vez al crear el juego (main.ts). */
export function installStreamMusic(g: Phaser.Game) {
  game = g;
  // menú + la del partido que se precarga durante la búsqueda + la del resultado
  const make = () => {
    while (slots.length < 3) newSlot();
  };
  // el Web Audio de Phaser existe tras el arranque; los puestos se crean ahí (o al primer toque, lo que pase antes)
  if (g.isBooted) make();
  else g.events.once(Phaser.Core.Events.READY, make);
  for (const ev of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(ev, () => (make(), unlockAll()), { capture: true });
}

/** App minimizada: pausa toda la música (al volver sigue desde ahí). */
export function pauseStreams() {
  hidden = true;
  for (const t of live) t.hold();
}
export function resumeStreams() {
  hidden = false;
  for (const t of live) t.retry();
}

/** Una canción en streaming. Se crea ya precargando; `play` la hace sonar; `destroy` suelta su puesto. */
export class StreamTrack {
  private slot: Slot | null;
  private vol: number;
  private want = false;
  private onEnd: (() => void) | null = null;
  private readonly ended = () => this.onEnd?.();

  constructor(
    readonly key: string,
    url: string,
    volume: number,
    loop: boolean,
  ) {
    this.vol = volume;
    this.slot = slots.find((s) => !s.busy) ?? newSlot();
    this.slot.busy = true;
    const el = this.slot.el;
    el.pause();
    el.loop = loop;
    el.src = url;
    el.currentTime = 0;
    el.addEventListener('ended', this.ended);
    this.applyVolume();
    el.load();
    live.add(this);
  }

  private applyVolume() {
    const s = this.slot;
    if (!s) return;
    if (s.gain) s.gain.gain.value = this.vol;
    else {
      s.el.volume = Math.max(0, Math.min(1, this.vol));
      s.el.muted = !!game?.sound.mute;
    }
  }

  /** suena (si el teléfono aún no lo permite, sonará al primer toque) */
  play() {
    this.want = true;
    this.retry();
  }
  /** vuelve al principio y suena */
  restart() {
    if (this.slot) this.slot.el.currentTime = 0;
    this.play();
  }
  /** @internal */
  retry() {
    const s = this.slot;
    if (!s || !this.want || hidden) return;
    if (!s.el.paused) return;
    this.applyVolume();
    s.el
      .play()
      .then(() => {
        s.unlocked = true;
        waiting.delete(this);
        if (this.slot !== s || !this.want || hidden) s.el.pause();
      })
      .catch(() => {
        if (this.slot === s) waiting.add(this);
      });
  }
  /** @internal pausa por la app minimizada (sigue queriendo sonar) */
  hold() {
    this.slot?.el.pause();
  }

  setVolume(v: number) {
    this.vol = v;
    this.applyVolume();
  }
  get volume() {
    return this.vol;
  }
  /** duración en s (0 mientras no se sabe) */
  get duration() {
    const d = this.slot?.el.duration ?? 0;
    return Number.isFinite(d) ? d : 0;
  }
  /** posición en s */
  get seek() {
    return this.slot?.el.currentTime ?? 0;
  }
  get isPlaying() {
    return !!this.slot && this.want;
  }
  /** se llama al terminar (solo sin loop) */
  whenEnded(cb: (() => void) | null) {
    this.onEnd = cb;
  }

  /** para y suelta el puesto (el archivo deja de leerse) */
  destroy() {
    const s = this.slot;
    this.slot = null;
    this.want = false;
    this.onEnd = null;
    waiting.delete(this);
    live.delete(this);
    if (!s) return;
    s.el.removeEventListener('ended', this.ended);
    s.el.pause();
    s.el.removeAttribute('src');
    s.el.load();
    if (s.gain) s.gain.gain.value = 0;
    s.busy = false;
  }
}
