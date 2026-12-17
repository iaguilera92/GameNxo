/**
 * PREVIEW de los COMBOS (17-12-2026, usuario): "ver los tiempos, los sprites, los efectos, los opacos y el golpe (la pelota con el efecto)
 * para afinarlo en detalle", del JUGADOR y del RIVAL.
 *
 * Es el PARTIDO DE VERDAD (MatchScene contra el bot), no una copia: así lo que se ve aquí es exactamente lo del partido. El panel de la
 * izquierda solo usa lo que el partido ya expone:
 *   - Tu COMBO: "Barra llena" (como si la hubieras cargado: comboReady) y "Activar" (= el doble toque: comboCtl.comboTap; si ahora no vale,
 *     queda en amarillo y lo hace en cuanto valga). Las figuras del dedo se dibujan con el mouse sobre el juego, como en el teléfono.
 *   - COMBO del rival: el bot usa el COMBO de su pasiva en su próximo golpe (lo mismo que el botón PRUEBA del nivel 9).
 *   - AUTO: tu personaje juega solo (el botón AUTO del partido). ENCENDIDO por defecto.
 *   - Personajes con su skin NORMAL: sin croma (estilo de color) ni kit sorteado del rival (botKitFor).
 *   - Velocidad (1×, ½, ¼, ⅒): cámara lenta de TODO (cuadro, temporizadores, tweens y animaciones). El sonido no se hace lento.
 *   - Pausa / Paso: congela el juego y avanza de a un cuadro (1/60 s).
 * Perfil TEMPORAL en memoria (nivel 20, con tu personaje): no toca el perfil guardado del navegador ni habla con el servidor.
 *
 * URL: /tools/combo-preview.html?pj=<skin>&rival=<skin>&amb=<ambiente>   (por defecto mat contra nxo)
 */
import Phaser from 'phaser';
import '@fontsource/lilita-one';
import { BootScene } from '../src/scenes/BootScene';
import { MatchScene } from '../src/scenes/MatchScene';
import { VIEW } from '../src/view/projection';
import { MAX_LEVEL } from '../src/config';
import { CATALOG } from '../src/characters/catalog';
import { bakeSkins } from '../src/characters/skins';
import { prepareWheelFaces } from '../src/ui/wheelArt';
import { registerNxoAnims } from '../src/objects/NxoActor';
import { freshPlayer, setPlayerRepository } from '../src/domain/playerStore';
import type { PlayerState } from '../src/domain/player';
import { passiveOf } from '../src/domain/characterPassives';
import { COMBO } from '../src/logic/Combo';
import { installSettings } from '../src/logic/Settings';
import { GUIDE } from '../src/domain/tutorial';
import { botKitFor } from '../src/ai/botKit';

const Q = new URLSearchParams(location.search);
const PJ = Q.get('pj') ?? 'mat';
const RIVAL = Q.get('rival') ?? 'nxo';
const AMB = Q.get('amb');

// ---- perfil temporal en memoria (no se guarda nada en el navegador) ----
{
  const base = freshPlayer();
  let saved: PlayerState = {
    ...base,
    level: MAX_LEVEL,
    tutorial: Object.values(GUIDE), // avisos del tutorial ya vistos (sin A 2 JUEGOS ni otros carteles al empezar)
    owned: [...new Set([...base.owned, `skin:${PJ}` as PlayerState['owned'][number]])],
    equipped: { ...base.equipped, skin: PJ as PlayerState['equipped']['skin'] },
  };
  setPlayerRepository({ load: () => JSON.parse(JSON.stringify(saved)), save: (s) => { saved = s; } });
}
// el ambiente pedido (si no está en el sorteo, drawCourtView usa la opción de desarrollo dev.ambiente): se restaura al cerrar la página
if (AMB) {
  const prev = localStorage.getItem('dev.ambiente');
  localStorage.setItem('dev.ambiente', AMB);
  addEventListener('pagehide', () => (prev === null ? localStorage.removeItem('dev.ambiente') : localStorage.setItem('dev.ambiente', prev)));
}

// (17-12-2026, usuario) personajes con su skin NORMAL, sin estilos: tu croma forzada de desarrollo (dev.charColor) fuera mientras dure la
// página (el perfil temporal ya va con los colores de siempre)
{
  const prevColor = localStorage.getItem('dev.charColor');
  if (prevColor !== null) {
    localStorage.removeItem('dev.charColor');
    addEventListener('pagehide', () => localStorage.setItem('dev.charColor', prevColor));
  }
}

const rivalDef = CATALOG.find((c) => c.id === RIVAL);
const MATCH_DATA = { botName: rivalDef?.name ?? RIVAL, rivalSkin: RIVAL, ...(AMB ? { ambiente: AMB } : {}) };

/** la carga de la portada (sonidos, personajes, botones…) sin esperar al servidor ni pasar por el menú: directo al partido */
class LabBoot extends BootScene {
  create() {
    prepareWheelFaces(this);
    bakeSkins(this);
    registerNxoAnims(this);
    this.scene.start('Match', MATCH_DATA);
  }
}
/** si el partido termina o sale a otra pantalla, vuelve a empezar el partido */
const back = (key: string) => class extends Phaser.Scene {
  constructor() { super(key); }
  create() { this.scene.start('Match', MATCH_DATA); }
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'stage',
  backgroundColor: '#000000',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: VIEW.W, height: VIEW.H },
  input: { activePointers: 4 },
  render: { antialias: true, batchSize: 4096 },
  fps: { target: 60, limit: 100 },
  scene: [LabBoot, MatchScene, back('Menu'), back('Login'), back('Onboarding'), back('Result')],
});
installSettings(game);
(window as unknown as { __game: Phaser.Game }).__game = game;

/**
 * Antes de crear cada partido: el rival con el kit BASE de su personaje (botKitFor: colores de siempre, sin croma ni poderes sorteados;
 * contra el bot normal sale randomBotKit). El kit lo elige el preload del partido y los personajes se pintan en create: se cambia entre medio.
 * Y AUTO encendido por defecto (el partido lo apaga al crearse).
 */
{
  const create = MatchScene.prototype.create;
  MatchScene.prototype.create = function (this: MatchScene, ...args: unknown[]) {
    this.botKit = botKitFor(RIVAL);
    (create as (...a: unknown[]) => void).apply(this, args);
    this.autoPlay = true;
  };
}

// ---- panel ----
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const match = (): MatchScene | null => {
  const m = game.scene.getScene('Match') as MatchScene | null;
  return m && m.sys.isActive() && m.player ? m : null;
};

let speed = 1;
let wrapped = false;
/** cámara lenta: el cuadro del partido recibe delta × velocidad, y los relojes de Phaser van a la misma velocidad */
const applySpeed = () => {
  const m = match();
  if (!m) return;
  if (!wrapped) {
    wrapped = true;
    const orig = m.update;
    m.update = function (this: MatchScene, t: number, d: number) { orig.call(this, t, d * speed); };
  }
  m.time.timeScale = speed;
  m.tweens.timeScale = speed;
  m.anims.globalTimeScale = speed;
};
document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => b.addEventListener('click', () => {
  speed = Number(b.dataset.speed);
  applySpeed();
}));

let paused = false;
$('pause').addEventListener('click', () => {
  paused = !paused;
  if (paused) game.loop.sleep();
  else game.loop.wake();
});
$('step').addEventListener('click', () => {
  if (!paused) {
    paused = true;
    game.loop.sleep();
  }
  game.step(performance.now(), 1000 / 60);
});

$('pl-fill').addEventListener('click', () => {
  const m = match();
  if (!m || m.playerCombo.energy >= COMBO.max) return;
  // como ComboCtl.comboCharge al completar la barra
  m.playerCombo = { energy: COMBO.max, used: false };
  m.comboReadyPending = true;
  m.comboHud.setEnergy(COMBO.max);
  m.comboHud.completeEnergy();
  m.comboCtl.comboReady();
});
/** "Activar" espera el momento en que el doble toque vale (pelota del rival en juego…) y entonces lo hace, una vez */
let tapWanted = false;
$('pl-tap').addEventListener('click', () => {
  const m = match();
  if (!m) return;
  if (m.playerCombo.energy < COMBO.max || m.playerCombo.used) return flash('pl-tap');
  tapWanted = !m.comboCtl.comboTap();
});
$('rv-arm').addEventListener('click', () => {
  const m = match();
  const id = passiveOf(RIVAL)?.id;
  if (!m || !id) return flash('rv-arm');
  m.rivalComboTest = id;
  m.remoteComboCtl.setRivalComboArmed(true);
});
$('auto').addEventListener('click', () => {
  const m = match();
  if (m) m.autoPlay = !m.autoPlay;
});
/** el botón parpadea en rojo: ahora no se puede (p. ej. activar sin la pelota del rival en juego) */
function flash(id: string) {
  const b = $(id);
  b.style.outline = '3px solid #ff4d5e';
  setTimeout(() => { b.style.outline = ''; }, 400);
}

// personajes
for (const [sel, cur] of [[$<HTMLSelectElement>('pj'), PJ], [$<HTMLSelectElement>('rival'), RIVAL]] as const) {
  for (const c of CATALOG) {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = `${c.name} · ${passiveOf(c.id)?.name ?? '—'}`;
    o.selected = c.id === cur;
    sel.append(o);
  }
}
$('reload').addEventListener('click', () => {
  const q = new URLSearchParams(location.search);
  q.set('pj', $<HTMLSelectElement>('pj').value);
  q.set('rival', $<HTMLSelectElement>('rival').value);
  location.search = q.toString();
});

// estado: fase, quién golpeó, barra, COMBO armado y cuánto lleva la pausa del COMBO (en tiempo de juego)
let pauseStart = 0;
let pauseLast = 0;
let gameMs = 0;
game.events.on(Phaser.Core.Events.POST_STEP, (_t: number, d: number) => {
  const m = match();
  if (!m) return;
  applySpeed();
  if (tapWanted && (m.playerCombo.used || m.phase !== 'rally' && m.phase !== 'toss' && m.phase !== 'serve')) tapWanted = false;
  else if (tapWanted && m.comboCtl.comboTap()) tapWanted = false;
  $('pl-tap').classList.toggle('on', tapWanted);
  gameMs += d * speed;
  if (m.comboPause && !pauseStart) pauseStart = gameMs;
  if (!m.comboPause && pauseStart) { pauseLast = gameMs - pauseStart; pauseStart = 0; }
  $('auto').classList.toggle('on', m.autoPlay);
  $('pause').classList.toggle('on', paused);
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => b.classList.toggle('on', Number(b.dataset.speed) === speed));
  $('info').textContent = [
    `fase: ${m.phase}`,
    `último golpe: ${m.lastHitter ?? '—'}`,
    `tu barra: ${Math.round((m.playerCombo.energy / COMBO.max) * 100)} %${m.playerCombo.used ? ' (usado)' : ''}`,
    `tu COMBO armado: ${m.comboCtl.comboArmed ?? '—'}`,
    `rival armado: ${m.remoteComboCtl.rivalComboArmed ? passiveOf(RIVAL)?.name ?? '—' : '—'}`,
    `pausa COMBO: ${pauseStart ? `${Math.round(gameMs - pauseStart)} ms…` : pauseLast ? `última ${Math.round(pauseLast)} ms` : '—'}`,
    `velocidad: ${speed}×`,
  ].join('\n');
});
