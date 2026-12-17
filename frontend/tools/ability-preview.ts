/**
 * PREVIEW del ESPECIAL y del DEFENSIVO (17-12-2026, usuario), del JUGADOR y del RIVAL, con el poder que se elija de cada uno.
 *
 * Como tools/combo-preview: es el PARTIDO DE VERDAD (MatchScene contra el bot), así lo que se ve es exactamente lo del partido. El panel solo
 * usa lo que el partido ya expone:
 *   - Tu ESPECIAL / DEFENSIVO: el mismo botón del partido (smashBtn / dashBtn.tryActivate), sin esperar su recarga. Si ahora no vale (p. ej.
 *     el DEFENSIVO sin una pelota del rival en juego), queda en amarillo y se usa en cuanto valga, una vez.
 *   - ESPECIAL del rival: en su próximo golpe (planShot con forcePower; el bot con todas sus habilidades: brain.eager).
 *   - DEFENSIVO del rival: con la próxima pelota que le mandes (brain.forceDefensive, sin recarga).
 *   - Poderes: tu ESPECIAL y DEFENSIVO van en el perfil TEMPORAL (equipped.smash / .defensive); los del rival en su kit (botKit).
 *   - AUTO encendido por defecto, velocidad 1× ½ ¼ ⅒, pausa y paso, personajes con su skin NORMAL (sin croma).
 * Perfil TEMPORAL en memoria (nivel 20): no toca el perfil guardado del navegador ni habla con el servidor.
 *
 * URL: /tools/ability-preview.html?pj=<skin>&rival=<skin>&pjSmash=<poder>&pjDef=<poder>&rvSmash=<poder>&rvDef=<poder>&amb=<ambiente>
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
import { installSettings } from '../src/logic/Settings';
import { GUIDE } from '../src/domain/tutorial';
import { botKitFor } from '../src/ai/botKit';
import { SMASH_POWERS, type SmashPower } from '../src/domain/smashPowers';
import { DEFENSIVE_POWERS, type DefensivePower } from '../src/domain/defensivePowers';

const Q = new URLSearchParams(location.search);
const PJ = Q.get('pj') ?? 'nxo';
const RIVAL = Q.get('rival') ?? 'mat';
const AMB = Q.get('amb');
const SMASHES = SMASH_POWERS.map((p) => p.id);
const DEFS = DEFENSIVE_POWERS.filter((p) => !p.pet).map((p) => p.id); // los de MASCOTA necesitan su mascota: fuera
const pick = <T extends string>(v: string | null, all: readonly T[], def: T): T => (v && (all as readonly string[]).includes(v) ? v as T : def);
const PJ_SMASH = pick<SmashPower>(Q.get('pjSmash'), SMASHES, 'default');
const PJ_DEF = pick<DefensivePower>(Q.get('pjDef'), DEFS, 'dash');
const RV_SMASH = pick<SmashPower>(Q.get('rvSmash'), SMASHES, 'default');
const RV_DEF = pick<DefensivePower>(Q.get('rvDef'), DEFS, 'dash');

// ---- perfil temporal en memoria (no se guarda nada en el navegador) ----
{
  const base = freshPlayer();
  let saved: PlayerState = {
    ...base,
    level: MAX_LEVEL,
    tutorial: Object.values(GUIDE), // avisos del tutorial ya vistos
    owned: [...new Set([...base.owned, `skin:${PJ}` as PlayerState['owned'][number]])],
    equipped: { ...base.equipped, skin: PJ as PlayerState['equipped']['skin'], smash: PJ_SMASH, defensive: PJ_DEF },
  };
  setPlayerRepository({ load: () => JSON.parse(JSON.stringify(saved)), save: (s) => { saved = s; } });
}
if (AMB) {
  const prev = localStorage.getItem('dev.ambiente');
  localStorage.setItem('dev.ambiente', AMB);
  addEventListener('pagehide', () => (prev === null ? localStorage.removeItem('dev.ambiente') : localStorage.setItem('dev.ambiente', prev)));
}
// personajes con su skin NORMAL: sin la croma forzada de desarrollo mientras dure la página
{
  const prevColor = localStorage.getItem('dev.charColor');
  if (prevColor !== null) {
    localStorage.removeItem('dev.charColor');
    addEventListener('pagehide', () => localStorage.setItem('dev.charColor', prevColor));
  }
}

// sin las PRUEBAS del DUELO EN LA RED (dev.botNet): en el 1.er juego el bot solo pelotea suave (brain.netPractice) y NO usa habilidades
{
  const prevNet = localStorage.getItem('dev.botNet');
  localStorage.setItem('dev.botNet', '0');
  addEventListener('pagehide', () => (prevNet === null ? localStorage.removeItem('dev.botNet') : localStorage.setItem('dev.botNet', prevNet)));
}

const rivalDef = CATALOG.find((c) => c.id === RIVAL);
const MATCH_DATA = { botName: rivalDef?.name ?? RIVAL, rivalSkin: RIVAL, ...(AMB ? { ambiente: AMB } : {}) };

class LabBoot extends BootScene {
  create() {
    prepareWheelFaces(this);
    bakeSkins(this);
    registerNxoAnims(this);
    this.scene.start('Match', MATCH_DATA);
  }
}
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

/** el rival con el kit BASE de su personaje y los poderes elegidos; AUTO encendido por defecto */
{
  const create = MatchScene.prototype.create;
  MatchScene.prototype.create = function (this: MatchScene, ...args: unknown[]) {
    this.botKit = { ...botKitFor(RIVAL), smash: RV_SMASH, defensive: RV_DEF };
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
/** lo privado del cerebro del bot que el preview toca (recargas) */
type BrainLab = { smashCd: number; dashCd: number; eager: boolean; forceDefensive(): void; planShot: (...a: unknown[]) => { power?: boolean } };
const brainOf = (m: MatchScene) => m.brain as unknown as BrainLab;

let speed = 1;
let wrapped = false;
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

/** pedidos pendientes: se intentan en cada cuadro hasta que el partido los acepta */
const want = { plSmash: false, plDef: false, rvSmash: false, rvDef: false };
/** tu botón, sin esperar su recarga */
const pressPlayer = (m: MatchScene, which: 'smash' | 'dash') => {
  const btn = which === 'smash' ? m.smashBtn : m.dashBtn;
  btn.resetCooldown();
  return btn.tryActivate();
};
$('pl-smash').addEventListener('click', () => { want.plSmash = true; });
$('pl-def').addEventListener('click', () => { want.plDef = true; });
$('rv-smash').addEventListener('click', () => { want.rvSmash = !want.rvSmash; });
$('rv-def').addEventListener('click', () => { want.rvDef = !want.rvDef; });
$('auto').addEventListener('click', () => {
  const m = match();
  if (m) m.autoPlay = !m.autoPlay;
});

/** ESPECIAL del rival: su próximo golpe planeado sale con forcePower (y él con todas sus habilidades) */
let planWrapped: unknown = null;
const wrapPlan = (m: MatchScene) => {
  const b = brainOf(m);
  if (planWrapped === b) return;
  planWrapped = b;
  const orig = b.planShot.bind(b);
  b.planShot = (...a: unknown[]) => {
    if (!want.rvSmash) return orig(...a);
    b.eager = true;
    b.smashCd = 0;
    const args = [...a];
    args[3] = false; // noPower
    args[4] = true; // forcePower
    const plan = orig(...args);
    if (plan.power) want.rvSmash = false;
    return plan;
  };
};

// selects
const fill = (sel: HTMLSelectElement, items: { id: string; name: string }[], cur: string) => {
  for (const it of items) {
    const o = document.createElement('option');
    o.value = it.id;
    o.textContent = it.name;
    o.selected = it.id === cur;
    sel.append(o);
  }
};
const chars = CATALOG.map((c) => ({ id: c.id, name: c.name }));
fill($('pj'), chars, PJ);
fill($('rival'), chars, RIVAL);
const smashItems = SMASH_POWERS.map((p) => ({ id: p.id, name: p.name }));
const defItems = DEFENSIVE_POWERS.filter((p) => !p.pet).map((p) => ({ id: p.id, name: p.name }));
fill($('pj-smash'), smashItems, PJ_SMASH);
fill($('pj-def'), defItems, PJ_DEF);
fill($('rv-smash-pow'), smashItems, RV_SMASH);
fill($('rv-def-pow'), defItems, RV_DEF);
$('reload').addEventListener('click', () => {
  const q = new URLSearchParams(location.search);
  const v = (id: string) => $<HTMLSelectElement>(id).value;
  q.set('pj', v('pj'));
  q.set('rival', v('rival'));
  q.set('pjSmash', v('pj-smash'));
  q.set('pjDef', v('pj-def'));
  q.set('rvSmash', v('rv-smash-pow'));
  q.set('rvDef', v('rv-def-pow'));
  location.search = q.toString();
});

game.events.on(Phaser.Core.Events.POST_STEP, () => {
  const m = match();
  if (!m) return;
  applySpeed();
  wrapPlan(m);
  const live = m.phase === 'rally' || m.phase === 'toss' || m.phase === 'serve';
  if (want.plSmash && (m.smashImpact.smashArmed || (live && pressPlayer(m, 'smash')))) want.plSmash = false;
  if (want.plDef && live && m.phase === 'rally' && pressPlayer(m, 'dash')) want.plDef = false;
  if (want.rvDef) {
    const b = brainOf(m);
    b.eager = true;
    b.dashCd = 0;
    if (m.brain.dashBall) want.rvDef = false; // ya lo usó con esta pelota
    else b.forceDefensive();
  }
  $('pl-smash').classList.toggle('on', want.plSmash);
  $('pl-def').classList.toggle('on', want.plDef);
  $('rv-smash').classList.toggle('on', want.rvSmash);
  $('rv-def').classList.toggle('on', want.rvDef);
  $('auto').classList.toggle('on', m.autoPlay);
  $('pause').classList.toggle('on', paused);
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => b.classList.toggle('on', Number(b.dataset.speed) === speed));
  $('info').textContent = [
    `fase: ${m.phase}`,
    `último golpe: ${m.lastHitter ?? '—'}`,
    `tu ESPECIAL armado: ${m.smashImpact.smashArmed ? 'sí' : '—'}`,
    `tus poderes: ${PJ_SMASH} · ${PJ_DEF}`,
    `rival: ${RV_SMASH} · ${RV_DEF}`,
    `rival DEFENSIVO en uso: ${m.brain.dashBall ? 'sí' : '—'}`,
    `velocidad: ${speed}×`,
  ].join('\n');
});
