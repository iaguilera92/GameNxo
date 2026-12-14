/**
 * TEMA: avisos por NIVEL DEL JUGADOR en partidos SIN guía (antes del primer saque): show2v2Intro (2v2 del nivel 11: ¡CANCHA MÁS AMPLIA!, la
 *       cámara se aleja y marca los pasillos), needsFullMatchIntro (¿toca A 2 JUEGOS? primer partido completo desde el nivel 12, contra
 *       bots, una vez por cuenta: GUIDE.fullMatch) y showFullMatchIntro (A 2 JUEGOS y las fichas 15 · 30 · 40 · AD). Movido tal cual desde
 *       MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1).
 * NO HACE: las reglas del partido por nivel, que siguen en la escena o en logic/: comboOn() (MatchScene), shortMatch (MatchScene.create, al
 *          crear el Score), alternateServeEachPoint (logic/Score.ts; la escena lo lee en el turno de saque), los perfiles del bot
 *          (ai/BotProfile.ts: profileForMatch, rivalLevelFor), intro2v2 (campo de la escena: lo usan los golpes y el saque del 2v2).
 * ESTADO PROPIO (private): ninguno (cada aviso guarda lo suyo en variables locales de sus cierres).
 * ESCRIBE COMPARTIDO: la cámara (zoom), la x del rival del fondo durante el aviso del 2v2, m.joy (suelta y apaga, y lo vuelve a encender),
 *      el HUD por showHud, y la cuenta (commit(markTutorialSeen(GUIDE.fullMatch))) al tocar en A 2 JUEGOS.
 * LEE: m.scale, m.cameras, m.bot, m.net, m.score.shortMatch, getPlayer().level / tutorial, isDevMode().
 * ETAPA del cuadro: ninguna; los llama MatchScene.create desde playMatchIntro, antes del primer startPoint. CICLO: una vez por partido.
 * CASOS: usuario ✔ · rival bot ✔ (el rival del fondo se acerca en el aviso del 2v2) · rival online — (en red no hay avisos: !m.net).
 * Lo tiene MatchScene en `levelIntros`.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { ALLEY, COURT } from '../../../config';
import { commit, getPlayer } from '../../../domain/playerStore';
import { markTutorialSeen } from '../../../domain/operations';
import { textStyle } from '../../../ui/theme';
import { project } from '../../../view/projection';
import { isDevMode } from '../../../domain/devMode';
import { GUIDE } from '../../../domain/tutorial';

export class LevelIntros {
  constructor(private readonly m: MatchScene) {}
  /**
   * Señala los pasillos de dobles antes de iniciar el reloj del primer saque.
   * (04-12-2026, usuario) sin congelar la escena (antes los personajes quedaban parados a medio paso): sigue la fase 'intro'
   * (nadie juega) y los personajes terminan de caminar animados; la cámara se aleja despacio, luego aparece el aviso y,
   * pasados 2 s, TOCA PARA CONTINUAR. Al tocar, el aviso se apaga y la cámara vuelve suave antes del primer saque.
   */
  show2v2Intro(showHud: (ms: number) => void, onDone: () => void) {
    const { width: W, height: H } = this.m.scale;
    const cam = this.m.cameras.main;
    const { zoom, scrollX, scrollY } = cam;
    const left = COURT.top - ALLEY;
    const right = COURT.bottom + ALLEY;
    const nearLeft = project(COURT.left, left);
    const nearRight = project(COURT.left, right);
    // Encuadre de la lección: las dos líneas exteriores deben verse incluso en la línea de fondo cercana.
    const lessonZoom = Math.min(zoom, (W - 40) / (nearRight.sx - nearLeft.sx));
    const screen = (x: number, y: number) => {
      const p = project(x, y);
      return new Phaser.Math.Vector2(
        W / 2 + (p.sx - scrollX - W / 2) * lessonZoom,
        H / 2 + (p.sy - scrollY - H / 2) * lessonZoom,
      );
    };
    const corners = (a: number, b: number) => [screen(COURT.right, a), screen(COURT.right, b), screen(COURT.left, b), screen(COURT.left, a)];
    const [tl, tr, br, bl] = corners(left, right);

    this.m.joy.release();
    this.m.joy.enabled = false;

    const root = this.m.add.container(0, 0).setDepth(8000).setScrollFactor(0);
    const mark = this.m.add.graphics().fillStyle(0x02060f, 0.8);
    mark.fillRect(0, 0, W, tl.y).fillRect(0, bl.y, W, H - bl.y);
    mark.fillPoints([{ x: 0, y: tl.y }, tl, bl, { x: 0, y: bl.y }], true);
    mark.fillPoints([tr, { x: W, y: tr.y }, { x: W, y: br.y }, br], true);
    for (const lane of [corners(left, COURT.top), corners(COURT.bottom, right)]) {
      mark.fillStyle(0xffd23f, 0.25).fillPoints(lane, true);
      mark.lineStyle(4, 0xffd23f, 1).strokePoints(lane, true);
    }
    // (04-12-2026, usuario) texto más corto y simple; título grande amarillo (estilo de las guías)
    const title = this.m.add.text(W / 2, tl.y - 140, '¡CANCHA MÁS AMPLIA!', textStyle(62, '#ffd23f')).setOrigin(0.5);
    if (title.width > W - 40) title.setScale((W - 40) / title.width);
    const instruction = this.m.add.text(W / 2, tl.y - 94, 'En 2v2 las zonas amarillas también valen.', {
      ...textStyle(26, '#ffffff'), align: 'center', wordWrap: { width: W - 64 },
    }).setOrigin(0.5, 0);
    const hint = this.m.add.text(W / 2, bl.y + 48, 'TOCA PARA CONTINUAR', textStyle(25, '#ffd23f')).setOrigin(0.5).setAlpha(0);
    // el toque se recoge desde el principio (no llega al saque ni a los botones), pero solo continúa cuando sale el aviso
    const hit = this.m.add.rectangle(0, 0, W, H, 0x000000, 0.001).setOrigin(0).setInteractive();
    const shown = [mark, title, instruction];
    for (const o of shown) o.setAlpha(0);
    root.add([mark, title, instruction, hint, hit]);

    // El rival del fondo entra lo suficiente para que el opaco no tape su cuerpo.
    const rearRival = this.m.bot;
    const serveX = rearRival.x;
    const lessonX = Math.min(serveX, COURT.right - 230);
    const frame = { zoom, rivalX: serveX };
    const frameTo = (targetZoom: number, rivalX: number, duration: number, onComplete: () => void) =>
      this.m.tweens.add({
        targets: frame,
        zoom: targetZoom,
        rivalX,
        duration,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          cam.setZoom(frame.zoom);
          rearRival.x = frame.rivalX;
        },
        onComplete,
      });
    let ready = false;
    frameTo(lessonZoom, lessonX, 900, () => {
      cam.setZoom(lessonZoom);
      rearRival.x = lessonX;
      this.m.tweens.add({ targets: shown, alpha: 1, duration: 350, ease: 'Quad.easeOut' });
      // 2 s para leer; luego TOCA PARA CONTINUAR
      this.m.time.delayedCall(2000, () => {
        if (!root.active) return;
        ready = true;
        this.m.tweens.add({ targets: hint, alpha: 1, duration: 200 });
      });
    });
    hit.on('pointerup', () => {
      if (!ready) return;
      ready = false;
      this.m.tweens.add({ targets: [...shown, hint], alpha: 0, duration: 250, ease: 'Quad.easeIn' });
      showHud(500); // el HUD vuelve mientras la cámara regresa
      frameTo(zoom, serveX, 700, () => {
        cam.setZoom(zoom);
        rearRival.x = serveX;
        root.destroy();
        this.m.joy.enabled = true;
        onDone();
      });
    });
  }
  /** ¿Toca el aviso A 2 JUEGOS? Primer partido completo (desde el nivel 12) contra bots, una vez por cuenta (GUIDE.fullMatch). */
  needsFullMatchIntro() {
    const p = getPlayer();
    return !isDevMode() && !this.m.net && !this.m.score.shortMatch && p.level >= 12 && !(p.tutorial ?? []).includes(GUIDE.fullMatch);
  }
  /**
   * (04-12-2026, usuario) nivel 12: los partidos ya no son a 4 puntos. Antes del primer saque: A 2 JUEGOS (amarillo) / Gana quien gane
   * 2 juegos. (blanco) y los puntos de cada juego en fichas: 15 · 30 · 40 · AD. Como el aviso del 2v2: sin congelar (fase intro), HUD
   * oculto, 2 s para leer y TOCA PARA CONTINUAR. Se marca visto al tocar.
   */
  showFullMatchIntro(showHud: (ms: number) => void, onDone: () => void) {
    const { width: W, height: H } = this.m.scale;
    this.m.joy.release();
    this.m.joy.enabled = false;
    const root = this.m.add.container(0, 0).setDepth(8000).setScrollFactor(0);
    const dim = this.m.add.rectangle(0, 0, W, H, 0x02060f, 0.8).setOrigin(0);
    const cy = H * 0.42;
    const title = this.m.add.text(W / 2, cy - 110, 'A 2 JUEGOS', textStyle(62, '#ffd23f')).setOrigin(0.5);
    if (title.width > W - 40) title.setScale((W - 40) / title.width);
    const line = this.m.add.text(W / 2, cy - 50, 'Gana quien gane 2 juegos.', { ...textStyle(30, '#ffffff'), align: 'center', wordWrap: { width: W - 64 } }).setOrigin(0.5);
    const ptsLabel = this.m.add.text(W / 2, cy + 20, 'Puntos de cada juego', textStyle(24, '#ffffff')).setOrigin(0.5);
    // fichas de los puntos (AD en amarillo); aparecen una tras otra
    const pts = ['15', '30', '40', 'AD'];
    const cw = Math.min(110, (W - 80) / pts.length - 14);
    const ch = 66;
    const gap = 14;
    const x0 = W / 2 - ((cw + gap) * pts.length - gap) / 2 + cw / 2;
    const chips = pts.map((t, i) => {
      const ad = t === 'AD';
      const c = this.m.add.container(x0 + i * (cw + gap), cy + 90);
      const g = this.m.add.graphics();
      g.fillStyle(ad ? 0x5a3a00 : 0x061431, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 14);
      g.fillStyle(ad ? 0xffc42e : 0x1f4fae, 1).fillRoundedRect(-cw / 2 + 3, -ch / 2 + 3, cw - 6, ch - 6, 12);
      c.add([g, this.m.add.text(0, 0, t, textStyle(36, '#ffffff')).setOrigin(0.5)]);
      return c.setScale(0);
    });
    const hint = this.m.add.text(W / 2, cy + 190, 'TOCA PARA CONTINUAR', textStyle(25, '#ffd23f')).setOrigin(0.5).setAlpha(0);
    // el toque se recoge desde el principio (no llega al saque ni a los botones), pero solo continúa cuando sale el aviso
    const hit = this.m.add.rectangle(0, 0, W, H, 0x000000, 0.001).setOrigin(0).setInteractive();
    const shown = [dim, title, line, ptsLabel];
    for (const o of shown) o.setAlpha(0);
    root.add([dim, title, line, ptsLabel, ...chips, hint, hit]);

    this.m.tweens.add({ targets: shown, alpha: 1, duration: 350, ease: 'Quad.easeOut' });
    chips.forEach((c, i) => this.m.tweens.add({ targets: c, scale: 1, duration: 260, delay: 450 + i * 160, ease: 'Back.easeOut' }));
    let ready = false;
    // 2 s para leer; luego TOCA PARA CONTINUAR
    this.m.time.delayedCall(2000, () => {
      if (!root.active) return;
      ready = true;
      this.m.tweens.add({ targets: hint, alpha: 1, duration: 200 });
    });
    hit.on('pointerup', () => {
      if (!ready) return;
      ready = false;
      commit((s) => markTutorialSeen(s, GUIDE.fullMatch));
      showHud(500);
      this.m.tweens.add({
        targets: [...shown, ...chips, hint],
        alpha: 0,
        duration: 300,
        ease: 'Quad.easeIn',
        onComplete: () => {
          root.destroy();
          this.m.joy.enabled = true;
          onDone();
        },
      });
    });
  }
}
