// Escena aislada para mirar las cuatro recogidas sin entrar al partido ni tocar su marcador.
import Phaser from 'phaser';
import { ALLEY, COURT, NET_HEIGHT, NET_OVERHANG, NET_X } from '../src/config';
import { VIEW, project } from '../src/view/projection';
import { NetView } from '../src/fx/NetView';
import { drawCourtView, queueAmbiente } from '../src/view/CourtView';
import { queueSpectators, startSpectators } from '../src/fx/spectators';
import type { AmbientClock } from '../src/fx/ambientClock';

const AMB = 'ambiente-diamante';
const spots = [
  { x: 530, y: 390 }, { x: 740, y: 450 },
  { x: 1050, y: 390 }, { x: 255, y: 450 },
];

class Preview extends Phaser.Scene {
  phase = 'pointover';
  ball!: { s: { x: number; y: number }; shadow: Phaser.GameObjects.Ellipse; setVisible: (v: boolean) => void };
  private cheer: (() => void) | null = null;
  private dot!: Phaser.GameObjects.Arc;
  constructor() { super('preview'); }
  preload() {
    queueAmbiente(this.load, AMB);
    queueSpectators(this.load, AMB);
  }
  create() {
    // Misma cancha que el partido (imagen, pasto y líneas de dobles e individuales): drawCourtView de view/CourtView.ts.
    const drawn = drawCourtView(this, AMB);
    if (!drawn) throw new Error('No cargó el ambiente Diamante');
    // (17-12-2026, usuario) se ve la imagen COMPLETA del ambiente: la cámara la encuadra entera (en el partido se ve solo su centro).
    const im = drawn.img;
    const iw = im.w; // ya en px de mundo (amb.w × s)
    const ih = im.h;
    this.cameras.main.setZoom(Math.min(this.scale.width / iw, this.scale.height / ih)).centerOn(im.left + iw / 2, im.top + ih / 2);
    // La red con los mismos datos que MatchView.ts (malla, cinta, postes y sombra).
    const P = (x: number, y: number, z = 0) => { const p = project(x, y, z); return new Phaser.Math.Vector2(p.sx, p.sy); };
    new NetView(this, P, NET_X, COURT.top - ALLEY - NET_OVERHANG, COURT.bottom + ALLEY + NET_OVERHANG, NET_HEIGHT, P(NET_X, (COURT.top + COURT.bottom) / 2).y);
    const shadow = this.add.ellipse(0, 0, 18, 7, 0x243315, 0.6).setDepth(2);
    const dot = this.add.circle(0, 0, 8, 0xe8ed42).setDepth(3);
    this.dot = dot;
    this.ball = { s: { x: 0, y: 0 }, shadow, setVisible: (v) => { shadow.setVisible(v); dot.setVisible(v); } };
    this.cheer = startSpectators(this, AMB, drawn.img, {} as AmbientClock)?.cheer ?? null;
    document.querySelectorAll<HTMLButtonElement>('[data-ball]').forEach((button) => {
      button.addEventListener('click', () => this.trySpot(Number(button.dataset.ball)));
    });
    this.trySpot(0);
  }
  private trySpot(i: number) {
    const spot = spots[i];
    this.ball.s.x = spot.x; this.ball.s.y = spot.y;
    const p = project(spot.x, spot.y);
    this.ball.setVisible(true);
    this.ball.shadow.setPosition(p.sx, p.sy);
    this.dot.setPosition(p.sx, p.sy).setDepth(p.sy + 2); // como Ball.ts: sy + 2
    this.ball.shadow.setDepth(1);
    this.cheer?.();
  }
}

// (17-12-2026, usuario) FIT con la forma de la imagen del ambiente (977 × 1930): con EXPAND, una ventana ancha de PC mostraba las copias
// espejadas que CourtView pone a los costados (lados duplicados). Así se ve la imagen entera y nada más.
new Phaser.Game({ type: Phaser.AUTO, parent: document.body, backgroundColor: '#145a24', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: VIEW.W, height: Math.round(VIEW.W * 1930 / 977) }, scene: Preview });
