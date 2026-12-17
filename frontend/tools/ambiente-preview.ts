// Vista previa de un ambiente sin entrar al partido: misma cancha, red, cámara, público y luces que MatchView.
// (16-12-2026, usuario) un solo ambiente fijo, el bronce activo, a resolución completa: 720 × 1280 del juego, ajustado a la ventana.
import Phaser from 'phaser';
import { ALLEY, COURT, NET_HEIGHT, NET_OVERHANG, NET_X } from '../src/config';
import { VIEW, project } from '../src/view/projection';
import { drawCourtView, queueAmbiente } from '../src/view/CourtView';
import { NetView } from '../src/fx/NetView';
import { queueSpectators, startSpectators } from '../src/fx/spectators';
import { startAmbientLights } from '../src/fx/ambientLights';
import { AmbientClock } from '../src/fx/ambientClock';

const AMB = 'ambiente-bronce';

class Preview extends Phaser.Scene {
  phase = 'pointover';
  ball!: { s: { x: number; y: number }; shadow: Phaser.GameObjects.Ellipse; setVisible: (v: boolean) => void };
  constructor() { super('preview'); }
  preload() {
    queueAmbiente(this.load, AMB);
    queueSpectators(this.load, AMB);
  }
  create() {
    // Fuerza este ambiente con la opción de desarrollo del juego (dev.ambiente), sin depender del sorteo.
    const prev = localStorage.getItem('dev.ambiente');
    localStorage.setItem('dev.ambiente', AMB);
    const drawn = drawCourtView(this, AMB);
    if (prev === null) localStorage.removeItem('dev.ambiente'); else localStorage.setItem('dev.ambiente', prev);
    if (!drawn) throw new Error(`No cargó el ambiente ${AMB}`);
    // Misma cámara que MatchScene (layout).
    this.cameras.main.setScroll((VIEW.W - this.scale.width) / 2, 0).setZoom(VIEW.CAM_ZOOM);
    const P = (x: number, y: number, z = 0) => { const p = project(x, y, z); return new Phaser.Math.Vector2(p.sx, p.sy); };
    new NetView(this, P, NET_X, COURT.top - ALLEY - NET_OVERHANG, COURT.bottom + ALLEY + NET_OVERHANG, NET_HEIGHT, P(NET_X, (COURT.top + COURT.bottom) / 2).y);
    const shadow = this.add.ellipse(0, 0, 18, 7, 0x243315, 0.6).setDepth(1);
    const dot = this.add.circle(0, 0, 8, 0xe8ed42);
    this.ball = { s: { x: 0, y: 0 }, shadow, setVisible: (v) => { shadow.setVisible(v); dot.setVisible(v); } };
    const place = (x: number, y: number) => {
      this.ball.s.x = x; this.ball.s.y = y;
      const p = project(x, y);
      shadow.setPosition(p.sx, p.sy); dot.setPosition(p.sx, p.sy).setDepth(p.sy + 2); // como Ball.ts
      this.ball.setVisible(true);
    };
    place(900, 400);
    const clock = new AmbientClock(this.time);
    const spect = startSpectators(this, drawn.key, drawn.img, clock);
    startAmbientLights(this, drawn.key, drawn.img, clock);
    document.querySelector('#serve')!.addEventListener('click', () => spect?.serve());
    document.querySelector('#point')!.addEventListener('click', () => {
      place(Phaser.Math.Between(COURT.left, COURT.right), Phaser.Math.Between(COURT.top, COURT.bottom));
      spect?.cheer();
    });
  }
}

new Phaser.Game({ type: Phaser.AUTO, parent: document.body, backgroundColor: '#142824', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: VIEW.W, height: VIEW.H }, render: { antialias: true }, scene: Preview });
