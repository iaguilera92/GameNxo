import Phaser from 'phaser';
import { FONT } from './theme';
import { roundedPoly } from './shapes';
import { fitText } from './fitText';

/**
 * Marcador del partido (solo visual). No calcula nada: recibe el estado real con `setScore()`.
 *
 *   [ TÚ  ●○  🎾 ]  [ 15 - 30 ]  [ 🎾  ○○  RIVAL ]
 *                    ( JUEGO 1 )
 *
 * Origen del contenedor = centro superior (igual que el HUD actual: setPosition(W / 2, 12)).
 *
 * Integración en MatchScene (cuando se autorice):
 *   createHud():  this.board = new ScoreBoard(this, { player: 'TÚ', rival: this.botName, gamesToWin: GAMES_TO_WIN });
 *                 this.hud = this.board;            // mantiene setPosition/setDepth existentes
 *   updateHud():  this.board.setScore({ labels: this.score.labels(), games: this.score.games,
 *                                     gameIndex: this.score.gameIndex, server: this.score.server });
 */
export interface ScoreBoardConfig {
  player: string;
  rival: string;
  gamesToWin: number;
}

export interface ScoreBoardState {
  /** etiquetas de puntos ['15', '30'] / ['AD', '40'] */
  labels: [string, string];
  /** juegos ganados [jugador, rival] */
  games: [number, number];
  /** juegos jugados (0 = primer juego) */
  gameIndex: number;
  /** 0 = saca el jugador, 1 = saca el rival */
  server: 0 | 1;
  shortMatch?: boolean;
  /** (08-12-2026) tiebreak de EVENTOS: a cuántos puntos */
  tiebreakTo?: number;
}

// ---------------------------------------------------------------- ARTE DEL MARCADOR (21-11-2026, usuario: marcador-principal.png)
/**
 * Imagen del marcador (public/assets/ui/marcador-principal.webp, 1500 × 320, recortada del arte original de 2138 × 735 en (10, 148, 2120 × 452)): panel AZUL (tú)
 * a la izquierda con 2 huecos para los juegos ganados, óvalo oscuro al centro (los puntos), píldora dorada bajo el óvalo ("JUEGO N" y avisos) y panel ROJO
 * (rival) a la derecha con sus 2 huecos. Todas las medidas de abajo están en píxeles del arte ORIGINAL (2138 × 735); `ART_K` los pasa a px de juego.
 * Si la imagen no carga, el marcador se dibuja por código como antes.
 */
export const SCOREBOARD_ART = { key: 'ui-marcador-principal', file: 'assets/ui/marcador-principal.webp' };
export function queueScoreboardArt(load: Phaser.Loader.LoaderPlugin) {
  if (!load.textureManager.exists(SCOREBOARD_ART.key)) load.image(SCOREBOARD_ART.key, SCOREBOARD_ART.file);
}
/** px de juego por px del arte original (el arte ocupa ~640 px de ancho) */
const ART_K = 0.305;
/** origen del contenedor en el arte: centro horizontal y borde de arriba del dibujo */
const ART_O = { x: 1070, y: 158 };
/** recorte de la imagen cargada respecto del arte original */
const ART_CROP = { x: 10, y: 148, w: 2120, h: 452 };
const AX = (sx: number) => (sx - ART_O.x) * ART_K;
const AY = (sy: number) => (sy - ART_O.y) * ART_K;
const ART = {
  /** centro del óvalo (los puntos) y separación de cada cifra al centro (px de juego) */
  score: { x: 1069, y: 325, gap: 52, maxW: 80 },
  /** centro de la píldora dorada y ancho útil de su texto (px de juego) */
  pill: { x: 1069, y: 512, maxW: 112 },
  /** nombres: centro y ancho útil (px del arte) en cada panel; y = altura del texto */
  names: [{ x: 430, maxW: 470 }, { x: 1708, maxW: 470 }],
  nameY: 300,
  /** pelota de saque (en el extremo exterior de cada panel) */
  balls: [{ x: 135, y: 300 }, { x: 2004, y: 300 }],
  /** huecos de los juegos ganados, de izquierda a derecha (2 por panel) y su altura */
  holes: [[370, 460], [1690, 1783]],
  holeY: 404,
};

const NAVY = 0x0b1733;
const OUTLINE = 0x0a1638;
const NEON = 0x3a7bff;
const GOLD = 0xffc42e;

const SIDE = [
  { main: 0x2f7bff, top: 0x5c9bff, dark: 0x153f9e }, // TÚ: azul eléctrico
  { main: 0xff4f5e, top: 0xff7f8a, dark: 0xa8202f }, // RIVAL: rojo coral
];

/** Medidas (px de juego, ancho base 720). */
const PW = 222; // ancho de cada panel lateral
const PH = 70; // alto de los paneles
const CW = 196; // ancho de la placa central
const CH = 88; // alto de la placa central

export class ScoreBoard extends Phaser.GameObjects.Container {
  private pts: Phaser.GameObjects.Text[] = [];
  private gameTxt!: Phaser.GameObjects.Text;
  private pips: Phaser.GameObjects.Graphics[][] = [[], []];
  private balls: Phaser.GameObjects.Container[] = [];
  private prevState?: ScoreBoardState;
  private readonly gamesToWin: number;
  /** texto normal de la píldora ("JUEGO N") */
  private gameLabel = 'JUEGO 1';
  /** información fija en la píldora (p. ej. cuenta atrás del saque); null = "JUEGO N" */
  private info: { text: string; color: string } | null = null;
  /** aviso breve en la píldora (FALTA, TIEMPO, LET…); tiene prioridad sobre `info` */
  private flash: { text: string; color: string } | null = null;
  private flashTimer?: Phaser.Time.TimerEvent;
  /** con la imagen del marcador (marcador-principal) o dibujado por código (si la imagen no cargó) */
  private readonly art: boolean;
  /** ancho máximo de las cifras de los puntos y del texto de la píldora (px de juego) */
  private scoreMaxW = CW * 0.36;
  private pillMaxW = 108;

  constructor(scene: Phaser.Scene, cfg: ScoreBoardConfig) {
    super(scene, 0, 0);
    scene.add.existing(this);
    this.setScrollFactor(0);
    this.gamesToWin = cfg.gamesToWin;
    this.art = scene.textures.exists(SCOREBOARD_ART.key);
    if (this.art) this.artBoard(cfg);
    else {
      this.sidePanel(0, cfg.player);
      this.sidePanel(1, cfg.rival);
      this.centerPlate();
    }
    this.setScore({ labels: ['0', '0'], games: [0, 0], gameIndex: 0, server: 0 }, false);
  }

  /** Aplica el estado real del partido. `animate` = latido en lo que cambió. */
  setScore(s: ScoreBoardState, animate = true) {
    const prev = this.prevState;
    s.labels.forEach((l, i) => {
      const t = this.pts[i];
      t.setText(l);
      t.setScale(1);
      if (t.width > this.scoreMaxW) t.setScale(this.scoreMaxW / t.width);
      if (animate && prev && prev.labels[i] !== l) {
        const base = t.scale;
        this.scene.tweens.add({ targets: t, scale: { from: base * 1.45, to: base }, duration: 320, ease: 'Back.easeOut' });
      }
    });
    this.gameLabel = s.tiebreakTo ? `TIEBREAK A ${s.tiebreakTo}` : s.shortMatch ? 'A 4 PUNTOS' : `JUEGO ${Math.min(s.gameIndex + 1, this.gamesToWin * 2 - 1)}`;
    this.refreshLabel();
    for (let side = 0; side < 2; side++)
      this.pips[side].forEach((p, i) => {
        const won = i < s.games[side];
        this.drawPip(p, won);
        if (animate && prev && won && i >= prev.games[side])
          this.scene.tweens.add({ targets: p, scale: { from: 1.8, to: 1 }, duration: 380, ease: 'Back.easeOut' });
      });
    this.balls.forEach((b, i) => {
      const on = s.server === i;
      b.setVisible(on);
      if (on && animate && prev && prev.server !== s.server)
        this.scene.tweens.add({ targets: b, scale: { from: 0, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    });
    this.prevState = { ...s, labels: [...s.labels] as [string, string], games: [...s.games] as [number, number] };
  }

  // ---------------------------------------------------------------- con la imagen
  /** El marcador con la imagen: arte de fondo y, encima, nombres, juegos ganados, pelota de saque, puntos y la píldora. */
  private artBoard(cfg: ScoreBoardConfig) {
    const img = this.scene.add.image(AX(ART_CROP.x), AY(ART_CROP.y), SCOREBOARD_ART.key).setOrigin(0, 0).setDisplaySize(ART_CROP.w * ART_K, ART_CROP.h * ART_K);
    this.add(img);
    // para el aviso "x2 RIESGO" (ui/riskBadge.ts): bajo el panel de TÚ
    this.setData('riskAnchor', { x: AX(ART.names[0].x), y: AY(459) + 16 });
    const names = [cfg.player, cfg.rival];
    for (let side = 0; side < 2; side++) {
      const nx = AX(ART.names[side].x);
      this.sideNames(nx, AY(ART.nameY), names[side], ART.names[side].maxW * ART_K, 25);
      // juegos ganados: cada uno sobre su hueco (si hay más de 2, se siguen hacia el centro del panel)
      for (let i = 0; i < this.gamesToWin; i++) {
        const hx = ART.holes[side][i] ?? ART.holes[side][ART.holes[side].length - 1] + (i - ART.holes[side].length + 1) * 92;
        const p = this.scene.add.graphics({ x: AX(hx), y: AY(ART.holeY) });
        this.add(p);
        this.pips[side].push(p);
      }
      // pelota de saque
      const ball = this.scene.add.container(AX(ART.balls[side].x), AY(ART.balls[side].y));
      const bg = this.scene.add.graphics();
      bg.fillStyle(OUTLINE, 1).fillCircle(0, 0, 12);
      bg.fillStyle(0xd7f53a, 1).fillCircle(0, 0, 9);
      bg.lineStyle(2, 0xffffff, 0.9).beginPath().arc(-9, 0, 7, -0.9, 0.9).strokePath();
      bg.beginPath().arc(9, 0, 7, Math.PI - 0.9, Math.PI + 0.9).strokePath();
      ball.add(bg);
      this.add(ball);
      this.balls[side] = ball;
    }
    // puntos en el óvalo
    const style = { fontFamily: FONT, fontSize: '44px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 };
    const cx = AX(ART.score.x);
    const cy = AY(ART.score.y);
    this.pts[0] = this.scene.add.text(cx - ART.score.gap, cy, '0', style).setOrigin(0.5);
    this.pts[1] = this.scene.add.text(cx + ART.score.gap, cy, '0', style).setOrigin(0.5);
    const dash = this.scene.add.text(cx, cy - 2, '-', { ...style, color: '#ffc42e' }).setOrigin(0.5);
    this.add([this.pts[0], dash, this.pts[1]]);
    this.scoreMaxW = ART.score.maxW;
    // píldora dorada: JUEGO N / avisos
    this.pillMaxW = ART.pill.maxW;
    this.gameTxt = this.scene.add.text(AX(ART.pill.x), AY(ART.pill.y), 'JUEGO 1', { fontFamily: FONT, fontSize: '17px', color: '#ffd76a', stroke: '#050b1e', strokeThickness: 3 }).setOrigin(0.5).setLetterSpacing(1);
    this.add(this.gameTxt);
  }
  // ---------------------------------------------------------------- piezas

  private sidePanel(side: 0 | 1, name: string) {
    const pal = SIDE[side];
    const dir = side === 0 ? -1 : 1; // hacia fuera
    const inner = (CW / 2 - 10) * dir; // se mete un poco bajo la placa central
    const outer = (CW / 2 - 10 + PW) * dir;
    const top = (CH - PH) / 2;
    const k = 16 * dir; // inclinación del borde exterior
    const pts = (g: number): [number, number][] =>
      side === 0
        ? [[outer + k - g, top - g], [inner + g, top - g], [inner + g, top + PH + g], [outer - g, top + PH + g]]
        : [[inner - g, top - g], [outer + k + g, top - g], [outer + g, top + PH + g], [inner - g, top + PH + g]]; // espejo exacto del izquierdo
    const g = this.scene.add.graphics();
    const off = (p: Phaser.Math.Vector2[], dx: number, dy: number) => p.map((v) => ({ x: v.x + dx, y: v.y + dy }));
    g.fillStyle(0x000000, 0.35).fillPoints(off(roundedPoly(pts(0), 12), 3, 6), true);
    g.fillStyle(OUTLINE, 1).fillPoints(roundedPoly(pts(4), 14), true);
    g.fillStyle(pal.dark, 1).fillPoints(roundedPoly(pts(0), 12), true);
    // cuerpo + mitad superior más clara (bisel)
    const body = pts(0).map(([x, y]) => [x, Math.min(y, top + PH - 7)] as [number, number]);
    g.fillStyle(pal.main, 1).fillPoints(roundedPoly(body, 11), true);
    const hi = pts(0).map(([x, y]) => [x, Math.min(y, top + PH * 0.46)] as [number, number]);
    g.fillStyle(pal.top, 1).fillPoints(roundedPoly(hi, 10), true);
    g.fillStyle(0xffffff, 0.28).fillRoundedRect(Math.min(inner, outer) + 22, top + 5, PW - 44, 6, 3);
    this.add(g);

    // nombre
    // hueco libre para el nombre: desde el borde de la placa central hasta antes de la pelota de saque
    const spanIn = CW / 2 + 8;
    const spanOut = Math.abs(outer) - 46;
    const cx = ((spanIn + spanOut) / 2) * dir;
    this.sideNames(cx, top + 25, name, spanOut - spanIn - 6, 26);

    // juegos ganados (puntos dorados discretos)
    const n = this.gamesToWin;
    for (let i = 0; i < n; i++) {
      const p = this.scene.add.graphics({ x: cx + (i - (n - 1) / 2) * 24, y: top + PH - 17 });
      this.add(p);
      this.pips[side].push(p);
    }

    // pelota de saque (en el extremo exterior)
    const ball = this.scene.add.container(outer - 30 * dir, top + 25);
    const bg = this.scene.add.graphics();
    bg.fillStyle(OUTLINE, 1).fillCircle(0, 0, 12);
    bg.fillStyle(0xd7f53a, 1).fillCircle(0, 0, 9);
    bg.lineStyle(2, 0xffffff, 0.9).beginPath().arc(-9, 0, 7, -0.9, 0.9).strokePath();
    bg.beginPath().arc(9, 0, 7, Math.PI - 0.9, Math.PI + 0.9).strokePath();
    ball.add(bg);
    this.add(ball);
    this.balls[side] = ball;
  }

  /** Los dobles tienen una línea por jugador para que se lean ambos alias. */
  private sideNames(x: number, y: number, name: string, width: number, size: number) {
    const names = name.split(' / ', 2);
    const pair = names.length === 2;
    names.forEach((alias, i) => {
      const label = this.scene.add.text(x, pair ? y + (i - 0.5) * 20 : y, alias, {
        fontFamily: FONT, fontSize: `${pair ? 19 : size}px`, color: '#ffffff', stroke: '#0a1638', strokeThickness: pair ? 4 : 5,
      }).setOrigin(0.5);
      fitText(label, width, 0.7);
      this.add(label);
    });
  }

  private centerPlate() {
    const g = this.scene.add.graphics();
    const x = -CW / 2;
    g.fillStyle(0x000000, 0.4).fillRoundedRect(x + 3, 6, CW, CH, 18);
    g.lineStyle(10, NEON, 0.22).strokeRoundedRect(x, 0, CW, CH, 18);
    g.fillStyle(OUTLINE, 1).fillRoundedRect(x - 4, -4, CW + 8, CH + 8, 21);
    g.fillStyle(NAVY, 1).fillRoundedRect(x, 0, CW, CH, 18);
    g.fillStyle(0x1b2d5c, 0.8).fillRoundedRect(x + 3, 3, CW - 6, CH * 0.42, { tl: 15, tr: 15, bl: 0, br: 0 });
    g.lineStyle(3, NEON, 1).strokeRoundedRect(x, 0, CW, CH, 18);
    g.lineStyle(1.5, GOLD, 0.55).strokeRoundedRect(x + 6, 6, CW - 12, CH - 12, 13);
    this.add(g);

    const style = { fontFamily: FONT, fontSize: '46px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 };
    this.pts[0] = this.scene.add.text(-CW * 0.24, CH / 2 - 4, '0', style).setOrigin(0.5);
    this.pts[1] = this.scene.add.text(CW * 0.24, CH / 2 - 4, '0', style).setOrigin(0.5);
    const dash = this.scene.add.text(0, CH / 2 - 6, '-', { ...style, color: '#ffc42e' }).setOrigin(0.5);
    this.add([this.pts[0], dash, this.pts[1]]);

    // píldora JUEGO N bajo la placa
    const pw = 118;
    const ph = 28;
    const py = CH + 2;
    const pill = this.scene.add.graphics();
    pill.fillStyle(OUTLINE, 1).fillRoundedRect(-pw / 2 - 3, py - ph / 2 - 3, pw + 6, ph + 6, (ph + 6) / 2);
    pill.fillStyle(NAVY, 1).fillRoundedRect(-pw / 2, py - ph / 2, pw, ph, ph / 2);
    pill.lineStyle(2, GOLD, 0.9).strokeRoundedRect(-pw / 2, py - ph / 2, pw, ph, ph / 2);
    this.gameTxt = this.scene.add.text(0, py, 'JUEGO 1', { fontFamily: FONT, fontSize: '16px', color: '#ffd76a' }).setOrigin(0.5).setLetterSpacing(1);
    this.add([pill, this.gameTxt]);
  }

  /** Información fija en la píldora bajo el marcador (null = vuelve a "JUEGO N"). */
  setInfo(text: string | null, color = '#ffd76a') {
    const next = text ? { text, color } : null;
    if (next?.text === this.info?.text && next?.color === this.info?.color) return;
    this.info = next;
    this.refreshLabel();
  }

  /** Aviso breve en la píldora (FALTA, TIEMPO, LET…) con un latido; luego vuelve a lo anterior. */
  flashInfo(text: string, color = '#ffd76a', ms = 1100) {
    this.flash = { text: text.toUpperCase(), color };
    this.flashTimer?.remove();
    this.flashTimer = this.scene.time.delayedCall(ms, () => {
      this.flash = null;
      this.refreshLabel();
    });
    this.refreshLabel();
    this.scene.tweens.killTweensOf(this.gameTxt);
    const base = this.gameTxt.scale;
    this.scene.tweens.add({ targets: this.gameTxt, scale: { from: base * 1.35, to: base }, duration: 280, ease: 'Back.easeOut' });
  }

  private refreshLabel() {
    const cur = this.flash ?? this.info;
    this.gameTxt.setText(cur ? cur.text : this.gameLabel).setColor(cur ? cur.color : '#ffd76a').setScale(1);
    if (this.gameTxt.width > this.pillMaxW) this.gameTxt.setScale(this.pillMaxW / this.gameTxt.width);
  }

  private drawPip(g: Phaser.GameObjects.Graphics, won: boolean) {
    g.clear();
    if (this.art) {
      // el hueco ya está en la imagen: solo se pinta la pieza dorada cuando se ganó el juego
      if (won) {
        g.fillStyle(GOLD, 1).fillCircle(0, 0, 6.6);
        g.fillStyle(0xfff1b8, 1).fillCircle(-1.8, -1.8, 2.4);
        g.lineStyle(1.5, 0x8a5a00, 0.9).strokeCircle(0, 0, 6.6);
      }
      return;
    }
    g.fillStyle(OUTLINE, 1).fillCircle(0, 0, 8);
    if (won) {
      g.fillStyle(GOLD, 1).fillCircle(0, 0, 6);
      g.fillStyle(0xfff1b8, 1).fillCircle(-1.5, -1.5, 2.2);
    } else g.fillStyle(0x0a1638, 1).fillCircle(0, 0, 5).lineStyle(1.5, 0xffffff, 0.35).strokeCircle(0, 0, 5);
  }
}
