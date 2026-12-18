// (17-12-2026, usuario) Vista previa de la imagen COMPLETA de un ambiente, con la misma cancha, red y público del partido
// (drawCourtView, NetView, spectators). El ambiente sale de ?amb=<clave> (por defecto ambiente-2), p. ej.:
//   /tools/ambiente-full-preview.html?amb=ambiente-2&pj=mat&rival=nxo
// (17-12-2026, usuario) con un JUGADOR (de espaldas) y un RIVAL (de frente) como en el partido, para ver tamaños: misma clase Character con
// inMatch (BODY_SCALE de characters/sheets.ts), misma perspectiva (placeActor), el +3 % del rival (RIVAL_SIZE_K) y tu lado nunca más
// chico que el rival (MatchView.actorProjection). Botones: cada uno al fondo o a la red.
// Vista completa: la cámara encuadra la imagen entera, recortada a ella (sin las copias espejadas que CourtView pone a los costados).
// Botón ZOOM: la vista del partido (VIEW.CAM_ZOOM), con flechas para correrla de lado; otro clic vuelve a la vista completa.
import Phaser from 'phaser';
import { ALLEY, COURT, NET_HEIGHT, NET_OVERHANG, NET_X } from '../src/config';
import { VIEW, project } from '../src/view/projection';
import { NetView } from '../src/fx/NetView';
import { AMBIENTES, drawCourtView, queueAmbiente } from '../src/view/CourtView';
import { queueSpectators, startSpectators } from '../src/fx/spectators';
import { queueWalkers, startWalkers } from '../src/fx/parkWalkers';
import { AmbientClock } from '../src/fx/ambientClock';
import { Character, playerLook } from '../src/objects/Character';
import { queueNxoSpriteLoads, registerNxoAnims, sheetsOf } from '../src/objects/NxoActor';
import { placeActor, type PoseActor } from '../src/fx/actorPose';
import { B_X, LAT_C, P_X, RIVAL_SIZE_K } from '../src/scenes/match/constants';

const Q = new URLSearchParams(location.search);
const AMB = Q.get('amb') ?? 'ambiente-2';
const PJ = Q.get('pj') ?? 'nxo';
const RIVAL = Q.get('rival') ?? 'nxo';
const DOUBLES = Q.get('mode') === '2v2';
const ALLY = Q.get('ally') ?? 'mai';
const RIVAL2 = Q.get('rival2') ?? 'zac';
const SCREEN_H = Math.max(VIEW.H, Number(Q.get('alto')) || VIEW.H);
/** cuánto corre la cámara cada flecha y hasta dónde (px de mundo; el partido la corre 0,35 × lo que se aleja el jugador del centro) */
const PAN_STEP = 40;
const PAN_MAX = 200;
/** x de cancha de cada puesto (como el partido: saque al fondo; la red = el límite de cada zona) */
const SPOTS = { player: { fondo: COURT.left - 40, red: P_X[1] }, rival: { fondo: COURT.right + 40, red: B_X[0] } };
const def = AMBIENTES.find((a) => a.key === AMB);
if (!def) throw new Error(`No existe el ambiente ${AMB}`);
document.title = `Vista previa: ${AMB}`;

class Preview extends Phaser.Scene {
  constructor() { super('preview'); }
  preload() {
    queueAmbiente(this.load, AMB);
    queueSpectators(this.load, AMB);
    queueWalkers(this.load, AMB);
    queueNxoSpriteLoads(this.load, sheetsOf([[PJ, 'back'], [RIVAL, 'front'], ...(DOUBLES ? [[ALLY, 'back'], [RIVAL2, 'front']] as [string, 'back' | 'front'][] : [])]));
  }
  private actors: { ch: Character; a: PoseActor; rival: boolean }[] = [];
  create() {
    // fuerza el ambiente con la opción de desarrollo (dev.ambiente): si no está en el sorteo, drawCourtView elegiría otro
    const prev = localStorage.getItem('dev.ambiente');
    localStorage.setItem('dev.ambiente', AMB);
    const drawn = drawCourtView(this, AMB, DOUBLES);
    if (prev === null) localStorage.removeItem('dev.ambiente');
    else localStorage.setItem('dev.ambiente', prev);
    if (!drawn) throw new Error(`No cargó ${AMB}`);
    const im = drawn.img; // w y h ya en px de mundo (amb.w × s)
    const W = this.scale.width;
    const H = this.scale.height;
    const cam = this.cameras.main;
    // VISTA COMPLETA: la imagen entera; la vista se recorta a la imagen (sin las copias espejadas de los costados)
    const full = () => {
      const z = Math.min(W / im.w, H / im.h);
      const vw = Math.round(im.w * z);
      const vh = Math.round(im.h * z);
      cam.setViewport(Math.round((W - vw) / 2), Math.round((H - vh) / 2), vw, vh).setZoom(z).centerOn(im.left + im.w / 2, im.top + im.h / 2);
    };
    // ZOOM (vista del PARTIDO): como MatchScene.layout, scroll (VIEW.W - W) / 2 y VIEW.CAM_ZOOM; las flechas corren la cámara
    // de lado como cuando el partido sigue al jugador (MatchView.stageCamera)
    // (usuario) el preview abre SIEMPRE con el zoom del partido; ?zoom=0 lo abre en la vista completa
    let zoomed = new URLSearchParams(location.search).get('zoom') !== '0';
    let offX = 0;
    const match = () => cam.setViewport(0, 0, W, H).setZoom(VIEW.CAM_ZOOM).setScroll((VIEW.W - W) / 2 + offX, 0);
    if (zoomed) match();
    else full();
    const zoomBtn = document.getElementById('zoom') as HTMLButtonElement | null;
    const arrows = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-pan]'));
    const sync = () => {
      zoomBtn?.classList.toggle('on', zoomed);
      arrows.forEach((b) => { b.disabled = !zoomed; });
    };
    sync();
    zoomBtn?.addEventListener('click', () => {
      zoomed = !zoomed;
      offX = 0;
      if (zoomed) match();
      else full();
      sync();
    });
    arrows.forEach((b) => b.addEventListener('click', () => {
      if (!zoomed) return;
      offX = Phaser.Math.Clamp(offX + Number(b.dataset.pan) * PAN_STEP, -PAN_MAX, PAN_MAX);
      match();
    }));
    const P = (x: number, y: number, z = 0) => { const p = project(x, y, z); return new Phaser.Math.Vector2(p.sx, p.sy); };
    new NetView(this, P, NET_X, COURT.top - ALLEY - NET_OVERHANG, COURT.bottom + ALLEY + NET_OVERHANG, NET_HEIGHT, P(NET_X, (COURT.top + COURT.bottom) / 2).y);
    startSpectators(this, AMB, drawn.img, new AmbientClock(this.time));
    startWalkers(this, AMB, drawn.img, new AmbientClock(this.time));
    registerNxoAnims(this);
    const mk = (skin: string, view: 'back' | 'front', x: number, rival: boolean) => {
      const ch = new Character(this, 0, 0, playerLook(skin), view, { inMatch: true });
      const a: PoseActor = { x, y: LAT_C, warp: 1 };
      this.actors.push({ ch, a, rival });
      return a;
    };
    const pl = mk(PJ, 'back', SPOTS.player.fondo, false);
    const rv = mk(RIVAL, 'front', SPOTS.rival.fondo, true);
    if (DOUBLES) {
      pl.y = LAT_C + 70;
      rv.y = LAT_C - 70;
      const ally = mk(ALLY, 'back', SPOTS.player.fondo, false);
      ally.y = LAT_C - 70;
      const rival2 = mk(RIVAL2, 'front', SPOTS.rival.fondo, true);
      rival2.y = LAT_C + 70;
    }
    const bind = (id: string, a: PoseActor, x: number) => document.getElementById(id)?.addEventListener('click', () => { a.x = x; });
    bind('pl-fondo', pl, SPOTS.player.fondo);
    bind('pl-red', pl, SPOTS.player.red);
    bind('rv-fondo', rv, SPOTS.rival.fondo);
    bind('rv-red', rv, SPOTS.rival.red);
  }
  update() {
    const rival = this.actors.find((o) => o.rival);
    const rivalS = rival ? project(rival.a.x, rival.a.y).s * RIVAL_SIZE_K : 0;
    for (const { ch, a, rival: isRival } of this.actors) {
      const p = project(a.x, a.y);
      if (!isRival) p.s = Math.max(p.s, rivalS); // como MatchView.actorProjection
      placeActor(ch as Character & { shadow: Phaser.GameObjects.Ellipse }, a, isRival ? RIVAL_SIZE_K : 1, p);
    }
  }
}

// La pantalla es la del PARTIDO (720 × ALTO, por defecto 1280 = VIEW.H): la escala de la imagen del ambiente depende del alto de pantalla
// (drawCourtView), así que con otro alto los personajes no quedarían del tamaño del partido. &alto=1600 = teléfono más alargado (20:9).
new Phaser.Game({ type: Phaser.AUTO, parent: 'stage', // (17-12-2026, usuario) a la derecha de la columna de botones: sin taparse con el ambiente
   backgroundColor: '#142824', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: VIEW.W, height: SCREEN_H }, scene: Preview });
