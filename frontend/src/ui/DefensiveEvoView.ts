/**
 * (15-12-2026, usuario) EVOLUCIÓN DEL DEFENSIVO como una VISTA del mismo diálogo de PODERES › DEFENSIVO (ui/PowerDialog.ts): ocupa el mismo panel (mismo
 * tamaño, fondo y borde) y se siente como el diálogo actualizado, no como otro. VOLVER lo deja como estaba antes de tocar el botón morado.
 * Cada nivel: número, barra de usos y, A LA DERECHA, su recompensa y la acción (COBRAR / ✓). El nivel 5 (EVOLUCIÓN) es más grande, con fondo morado
 * degradado y brillo que lo cruza, sin borde; ahí mismo se ACTIVA la evolución.
 * Las reglas y los premios viven en domain/defensiveEvolution.ts; aquí solo se dibuja y se piden las operaciones ('defensivo.cobrar', 'defensivo.evolucion').
 */
import Phaser from 'phaser';
import { playOp } from '../net/gameOps';
import { getPlayer } from '../domain/playerStore';
import { DEF_EVO, DEF_EVO_TOTALS, defEvoClaimable, defEvoLevel, defEvoOf } from '../domain/defensiveEvolution';
import type { DefensivePower } from '../domain/defensivePowers';
import { drawCashIcon } from '../scenes/BattlePassScene';
import { sfx } from '../fx/sfx';
import { arcadeButton } from './modeButtons';
import { backButton } from './ui';
import { fitText } from './fitText';
import { FONT } from './theme';

/** Lo que el diálogo de PODERES le da a la vista: su sitio, su color y cómo volver. */
export interface PowerDialogHost {
  scene: Phaser.Scene;
  parent: Phaser.GameObjects.Container;
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
  /** vuelve al diálogo como estaba */
  back: () => void;
}
export interface EvoView {
  destroy: () => void;
}
export interface EvoViewOpts {
  name: string;
  /** ícono del defensivo para la cabecera (el mismo de su hueco en PODERES) */
  icon?: (x: number, y: number, size: number) => Phaser.GameObjects.GameObject;
  /** algo cambió (cobró o activó): la pantalla de atrás refresca sus avisos al cerrar */
  onChange?: () => void;
}

const HEAD_H = 112;

export function openDefensiveEvoView(host: PowerDialogHost, id: DefensivePower, opts: EvoViewOpts): EvoView {
  const { scene, x: px, y: py, w: pw, h: ph } = host;
  const root = scene.add.container(0, 0); // en (0, 0): las máscaras del brillo usan coordenadas de pantalla
  host.parent.add(root);
  const block = scene.add.zone(px + pw / 2, py + ph / 2, pw, ph).setInteractive(); // el panel no cierra al tocarlo
  root.add(block);
  // mismo panel que el diálogo de PODERES
  const bg = scene.add.graphics();
  bg.fillStyle(0x000000, 0.45).fillRoundedRect(px + 4, py + 8, pw, ph, 24);
  bg.fillStyle(0x0b1a3d, 1).fillRoundedRect(px, py, pw, ph, 24);
  bg.fillStyle(0xffffff, 0.06).fillRoundedRect(px + 3, py + 3, pw - 6, 109, { tl: 21, tr: 21, bl: 0, br: 0 });
  bg.lineStyle(3, host.color, 1).strokeRoundedRect(px, py, pw, ph, 24);
  root.add(bg);
  // cabecera más alta: VOLVER como el de PERSONALIZAR (solo la <), el ícono del defensivo (p. ej. SAMURAI) y el título con su nombre debajo
  const hy = py + HEAD_H / 2;
  root.add(backButton(scene, px + 52, hy, () => host.back()));
  const iconSize = 78;
  const icx = px + 52 + 32 + 20 + iconSize / 2;
  if (opts.icon) root.add(opts.icon(icx, hy, iconSize)); // solo la imagen del defensivo (sin aro ni borde): el que luce es el del nivel 5
  const tx0 = icx + iconSize / 2 + 18;
  const title = scene.add.text(tx0, hy - 15, 'EVOLUCIÓN', { fontFamily: FONT, fontSize: '36px', color: '#e3ccff', stroke: '#1b0a33', strokeThickness: 7 }).setOrigin(0, 0.5).setLetterSpacing(2);
  fitText(title, px + pw - 24 - tx0);
  const sub = scene.add.text(tx0, hy + 22, opts.name.toUpperCase(), { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#0b1a3d', strokeThickness: 5 }).setOrigin(0, 0.5).setLetterSpacing(1);
  fitText(sub, px + pw - 24 - tx0);
  root.add([title, sub]);
  const masks: Phaser.GameObjects.Graphics[] = [];
  const timers: Phaser.Time.TimerEvent[] = [];
  let body = scene.add.container(0, 0);
  root.add(body);
  let alive = true;

  const killTweens = (o: Phaser.GameObjects.GameObject) => {
    scene.tweens.killTweensOf(o);
    if (o instanceof Phaser.GameObjects.Container) o.list.forEach(killTweens);
  };
  const clearBody = () => {
    killTweens(body);
    masks.splice(0).forEach((m) => m.destroy());
    timers.splice(0).forEach((tm) => tm.remove(false));
    body.destroy(true);
    body = scene.add.container(0, 0);
    root.add(body);
  };

  /** brillo que cruza la fila (una banda diagonal que se desliza, recortada a la fila) */
  const addShine = (rx: number, ry: number, rw: number, rh: number, radius: number) => {
    const m = scene.make.graphics({}, false);
    m.fillStyle(0xffffff).fillRoundedRect(rx, ry, rw, rh, radius);
    masks.push(m);
    const band = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const bw = rh * 0.55;
    band.fillStyle(0xffffff, 0.34).fillPoints([{ x: 0, y: 0 }, { x: bw, y: 0 }, { x: bw - rh * 0.5, y: rh }, { x: -rh * 0.5, y: rh }], true);
    band.fillStyle(0xffffff, 0.16).fillPoints([{ x: bw + 10, y: 0 }, { x: bw + 34, y: 0 }, { x: bw + 34 - rh * 0.5, y: rh }, { x: bw + 10 - rh * 0.5, y: rh }], true);
    band.setPosition(rx - rh, ry).setMask(m.createGeometryMask());
    body.add(band);
    scene.tweens.add({ targets: band, x: rx + rw + rh * 0.5, duration: 1500, ease: 'Sine.easeInOut', repeat: -1, repeatDelay: 1100 });
  };
  /** destellos que titilan sobre el fondo morado */
  const addSparkles = (rx: number, ry: number, rw: number, rh: number) => {
    for (let i = 0; i < 7; i++) {
      const s = scene.add.star(rx + 30 + ((rw - 60) * ((i * 37) % 100)) / 100, ry + 14 + ((rh - 28) * ((i * 53) % 100)) / 100, 4, 1.5, 5 + (i % 3) * 2, 0xffffff, 0.9).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      body.add(s);
      scene.tweens.add({ targets: s, alpha: { from: 0, to: 0.95 }, scale: { from: 0.5, to: 1.2 }, angle: 45, duration: 600 + i * 90, yoyo: true, repeat: -1, delay: i * 260, ease: 'Sine.easeInOut' });
    }
  };

  /** (15-12-2026) NIVEL 5: el botón del defensivo con brillo morado que lo cruza y fuego morado alrededor (la habilidad evoluciona) */
  /** shiny = false (evolución ACTIVADA): sin el brillo que cruza, la estrella que destella ni el latido */
  const addEvoIcon = (cx: number, cy: number, size: number, pulse = false, shiny = true) => {
    // (15-12-2026) todo lo del botón va en un contenedor centrado en él: así puede LATIR entero (pulse)
    const box = scene.add.container(cx, cy);
    body.add(box);
    const R = size / 2;
    const ADD = Phaser.BlendModes.ADD;
    // (15-12-2026, usuario) sin el círculo que pulsaba detrás
    // lenguas de fuego morado alrededor
    const N = 14;
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
      const f = scene.add.graphics({ x: Math.cos(a) * R * 0.95, y: Math.sin(a) * R * 0.95 }).setBlendMode(ADD);
      f.rotation = a + Math.PI / 2;
      const L = R * (0.5 + 0.12 * ((i * 7) % 4));
      const W = R * 0.2;
      const tear = (len: number, wid: number, col: number, al: number) =>
        f.fillStyle(col, al).fillPoints([{ x: -wid, y: 0 }, { x: -wid * 0.8, y: -len * 0.5 }, { x: 0, y: -len }, { x: wid * 0.8, y: -len * 0.5 }, { x: wid, y: 0 }], true);
      tear(L, W, 0x5a1fd8, 0.55);
      tear(L * 0.7, W * 0.62, 0x9b5cff, 0.75);
      tear(L * 0.4, W * 0.3, 0xe9d5ff, 0.9);
      box.add(f);
      scene.tweens.add({ targets: f, scaleY: { from: 0.6, to: 1.25 }, scaleX: { from: 0.85, to: 1.1 }, alpha: { from: 0.7, to: 1 }, duration: 300 + (i % 5) * 70, yoyo: true, repeat: -1, delay: (i * 53) % 300, ease: 'Sine.easeInOut' });
    }
    // el botón del defensivo, con un velo morado y un brillo que lo cruza
    // (15-12-2026, usuario) el morado oscuro va en el DISCO de detrás (el tinte sobre la imagen le borraba los blancos)
    const disc = scene.add.circle(0, 0, R + 5, 0x2a0a66, 1).setStrokeStyle(3, 0x5a2bc4, 1);
    box.add(disc);
    if (opts.icon) {
      const ic = opts.icon(0, 0, size);
      box.add(ic);
    }
    const m = scene.make.graphics({}, false);
    m.fillStyle(0xffffff).fillCircle(cx, cy, R);
    masks.push(m);
    const band = scene.add.graphics().setBlendMode(ADD);
    band.fillStyle(0xffffff, 0.5).fillPoints([{ x: 0, y: 0 }, { x: size * 0.28, y: 0 }, { x: size * 0.28 - size * 0.4, y: size }, { x: -size * 0.4, y: size }], true);
    band.setPosition(cx - R - size * 0.4, cy - R).setMask(m.createGeometryMask());
    body.add(band);
    if (shiny) scene.tweens.add({ targets: band, x: cx + R + size * 0.5, duration: 1200, ease: 'Sine.easeInOut', repeat: -1, repeatDelay: 900 });
    else band.setVisible(false);
    const star = scene.add.star(R * 0.45, -R * 0.5, 4, 1.4, size * 0.2, 0xffffff, 1).setBlendMode(ADD).setAlpha(0);
    box.add(star);
    if (pulse && shiny) scene.tweens.add({ targets: box, scale: { from: 1, to: 1.08 }, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // (15-12-2026, usuario) late el botón con su efecto
    if (shiny) scene.tweens.add({ targets: star, alpha: { from: 0, to: 1 }, scale: { from: 0.4, to: 1.2 }, angle: 60, duration: 650, yoyo: true, repeat: -1, repeatDelay: 600 });
    // brasas moradas que suben
    timers.push(scene.time.addEvent({
      delay: 130, loop: true, callback: () => {
        if (!alive) return;
        const a = Math.random() * Math.PI * 2;
        const e = scene.add.circle(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.9, 2 + Math.random() * 2.5, Math.random() < 0.5 ? 0xc9a0ff : 0xffffff, 0.9).setBlendMode(ADD);
        body.add(e);
        scene.tweens.add({ targets: e, y: e.y - 30 - Math.random() * 30, x: e.x + (Math.random() - 0.5) * 20, alpha: 0, scale: 0.3, duration: 600 + Math.random() * 400, onComplete: () => e.destroy() });
      },
    }));
  };  /**
   * (15-12-2026, usuario) el mismo efecto de EQUIPAR de PERSONALIZAR (CustomizeScene.playEquipFx) sobre la fila de la evolución: destello blanco, borde que
   * late dos veces, aro que se abre y chispas del borde; además vibra el teléfono y la cámara. Dorado al ACTIVAR, morado claro al desactivar.
   * Va en `root` (no en `body`): sigue aunque la lista se rehaga.
   */
  const playToggleFx = (x: number, y: number, w: number, h: number, on: boolean) => {
    const COL = on ? 0xffd23f : 0xc9a0ff;
    const RAD = 18;
    const ADD = Phaser.BlendModes.ADD;
    const flash = scene.add.graphics().setBlendMode(ADD);
    flash.fillStyle(0xffffff, 0.6).fillRoundedRect(x, y, w, h, RAD);
    root.add(flash);
    scene.tweens.add({ targets: flash, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
    const edge = scene.add.graphics().setBlendMode(ADD);
    edge.lineStyle(10, COL, 0.35).strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, RAD + 2);
    edge.lineStyle(4, 0xfff6c8, 1).strokeRoundedRect(x, y, w, h, RAD);
    root.add(edge);
    scene.tweens.add({ targets: edge, alpha: { from: 1, to: 0.25 }, duration: 260, yoyo: true, repeat: 1, onComplete: () => scene.tweens.add({ targets: edge, alpha: 0, duration: 420, onComplete: () => edge.destroy() }) });
    const ring = scene.add.graphics({ x: x + w / 2, y: y + h / 2 }).setBlendMode(ADD);
    ring.lineStyle(5, COL, 0.9).strokeRoundedRect(-w / 2, -h / 2, w, h, RAD);
    root.add(ring);
    scene.tweens.add({ targets: ring, scale: 1.12, alpha: 0, duration: 620, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 14; i++) {
      const px2 = x + Math.random() * w;
      const top2 = Math.random() < 0.5;
      const py2 = top2 ? y : y + h;
      const star = scene.add.star(px2, py2, 4, 2, 7, i % 2 ? COL : 0xffffff).setBlendMode(ADD).setScale(0.4);
      root.add(star);
      scene.tweens.add({ targets: star, y: py2 + (top2 ? -1 : 1) * Phaser.Math.Between(14, 38), x: px2 + Phaser.Math.Between(-16, 16), scale: 1.1, alpha: 0, angle: 140, duration: Phaser.Math.Between(420, 680), ease: 'Cubic.easeOut', onComplete: () => star.destroy() });
    }
    try {
      navigator.vibrate?.(on ? [40, 30, 60] : 35);
    } catch {
      /* sin vibración */
    }
    scene.cameras.main.shake(on ? 160 : 110, on ? 0.006 : 0.004);
  };  const render = () => {
    clearBody();
    const e = defEvoOf(getPlayer(), id);
    const reached = defEvoLevel(e.uses);
    const claimable = defEvoClaimable(getPlayer(), id);
    const top = py + HEAD_H + 22; // (15-12-2026, usuario) más espacio entre la cabecera y las 5 filas
    const noteH = 78; // el informativo de abajo (como el aviso de ELIGE TU PERSONAJE)
    const bottom = py + ph - noteH - 34;
    const gap = 10;
    const unit = Math.min(112, (bottom - top - gap * 4) / 5.55); // el nivel 5 mide 1,55 unidades
    const rx = px + 18;
    const rw = pw - 36;
    let y = top;
    for (let n = 1; n <= DEF_EVO.levels; n++) {
      const last = n === DEF_EVO.levels;
      const rh = last ? unit * 1.55 : unit;
      const cy = y + rh / 2;
      const done = n <= e.claimed;
      const ready = n === claimable;
      const need = DEF_EVO.usesPerLevel[n - 1];
      const prev = n > 1 ? DEF_EVO_TOTALS[n - 2] : 0;
      const inLevel = Phaser.Math.Clamp(e.uses - prev, 0, need);
      // (15-12-2026, usuario) como una lista de pasos: SOLO el que está en curso (y los listos para cobrar, en dorado) llevan card; los demás van planos.
      // DORADO = completado y por cobrar (puede haber varios); EN CURSO = el primero sin completar, y solo si no queda nada por cobrar (con algo
      // por cobrar, el siguiente sigue sumando usos pero no está 'en curso' hasta cobrar). El nivel 5 conserva su diseño.
      const gold = n <= reached && !done;
      const current = n === reached + 1 && claimable === null;
      const g = scene.add.graphics();
      if (last) {
        // el NIVEL 5: morado degradado, sin borde, con brillo
        g.fillGradientStyle(0xc58bff, 0x7a3df0, 0x5a2bc4, 0x2a1180, 1).fillRoundedRect(rx, y, rw, rh, 18);
        g.fillStyle(0xffffff, 0.16).fillRoundedRect(rx + 4, y + 4, rw - 8, rh * 0.32, { tl: 15, tr: 15, bl: 4, br: 4 });
      } else if (gold) {
        g.fillStyle(0x000000, 0.4).fillRoundedRect(rx + 2, y + 6, rw, rh, 16); // sombra: la card se despega de la lista
        g.fillGradientStyle(0xffe27a, 0xffc42e, 0xf29a0c, 0xd9780a, 1).fillRoundedRect(rx, y, rw, rh, 16);
        g.fillStyle(0xffffff, 0.35).fillRoundedRect(rx + 3, y + 3, rw - 6, rh * 0.36, { tl: 13, tr: 13, bl: 3, br: 3 });
      } else if (current) {
        g.fillStyle(0x000000, 0.45).fillRoundedRect(rx + 2, y + 6, rw, rh, 16);
        g.fillStyle(0x1f3f82, 1).fillRoundedRect(rx, y, rw, rh, 16);
        g.fillStyle(0xffffff, 0.08).fillRoundedRect(rx + 3, y + 3, rw - 6, rh * 0.38, { tl: 13, tr: 13, bl: 3, br: 3 });
      }
      // (15-12-2026, usuario) con la EVOLUCIÓN completa (nivel 5 cobrado), los niveles ya cobrados llevan su card con borde verde
      if (!last && done && e.claimed >= DEF_EVO.levels) {
        g.fillStyle(0x14392b, 0.9).fillRoundedRect(rx, y, rw, rh, 16);
        g.lineStyle(3, 0x3ddc84, 1).strokeRoundedRect(rx, y, rw, rh, 16);
      }
      body.add(g);
      // (14-12-2026, usuario) ACTIVADA (muestra "Desactivar"): sin el brillo que cruza ni los destellos; se ve SELECCIONADA (verde, abajo)
      if (last && !(done && e.active === true)) {
        addShine(rx, y, rw, rh, 18);
        addSparkles(rx, y, rw, rh);
      }
      // (15-12-2026, usuario) EVOLUCIÓN ya cobrada: toda la fila es el BOTÓN de la evolución (el ícono con su fuego y "Activar" / "Desactivar"),
      // sin el ✓, sin barra y sin el botón aparte. Tocarla la activa o la desactiva
      if (last && done) {
        const on = e.active === true;
        // ACTIVADA: la fila se ve SELECCIONADA (borde dorado con brillo y velo claro), como el hueco elegido de PODERES
        if (on) {
          const sel = scene.add.graphics();
          // (14-12-2026, usuario) SELECCIONADA en VERDE (como lo equipado), sin brillos
          sel.fillStyle(0x0d3a24, 0.55).fillRoundedRect(rx, y, rw, rh, 18);
          sel.lineStyle(10, 0x3ddc84, 0.3).strokeRoundedRect(rx - 3, y - 3, rw + 6, rh + 6, 21);
          sel.lineStyle(4, 0x7dffa8, 1).strokeRoundedRect(rx, y, rw, rh, 18);
          body.add(sel);
        }
        // el botón (con su efecto) y el texto, CENTRADOS juntos en la fila; el botón late
        const isz = Math.min(rh * 0.7, 96);
        // (14-12-2026, usuario: "al activar, el texto mueve la imagen") el grupo se centra con el ancho de la palabra MÁS LARGA ("Desactivar"), igual en
        // los dos estados: el ícono no se mueve. ACTIVADA: el texto DORADO con brillo (se nota el cambio); sin activar, blanco y latiendo
        const labStyle = { fontFamily: FONT, fontSize: '50px', color: on ? '#b6ffcf' : '#ffffff', stroke: on ? '#0b3a20' : '#2a1180', strokeThickness: 9 };
        const lab = scene.add.text(0, cy, on ? 'Desactivar' : 'Activar', labStyle).setOrigin(0, 0.5);
        const widest = scene.add.text(0, 0, 'Desactivar', labStyle).setVisible(false);
        fitText(widest, rw - isz - 90);
        lab.setScale(widest.scaleX);
        const gap2 = 30;
        const groupW = isz + gap2 + widest.displayWidth;
        widest.destroy();
        const icx = rx + rw / 2 - groupW / 2 + isz / 2;
        addEvoIcon(icx, cy, isz, true, !on);
        lab.setX(icx + isz / 2 + gap2);
        body.add(lab);
        if (!on) scene.tweens.add({ targets: lab, scale: { from: lab.scaleX, to: lab.scaleX * 1.06 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // (desde su escala: antes volvía a 1 y se agrandaba)
        const hit = scene.add.zone(rx + rw / 2, cy, rw, rh).setInteractive({ useHandCursor: true });
        // (14-12-2026, usuario: "brilló algo abajo de la card de activar") `y` sigue avanzando con las filas: se guarda el de ESTA fila
        const rowY = y;
        hit.on('pointerup', () => {
          playToggleFx(rx, rowY, rw, rh, !on);
          setActive(!on);
        });
        body.add(hit);
        y += rh + gap;
        continue;
      }
      // marca del paso: el nivel 5 con su número; el que está en curso, un aro que gira; el resto, un círculo (✓ verde si ya se cobró)
      const br = Math.min(26, rh * 0.3) * (last ? 1.15 : 1);
      const bx = rx + 18 + br;
      if (current) {
        const sp = scene.add.graphics({ x: bx, y: cy });
        sp.lineStyle(4, 0x6fb2ff, 1).beginPath().arc(0, 0, br * 0.78, -Math.PI / 2, Math.PI * 0.55, false).strokePath();
        body.add(sp);
        scene.tweens.add({ targets: sp, rotation: Math.PI * 2, duration: 1000, repeat: -1 });
      } else {
        const badge = scene.add.graphics();
        if (last) badge.fillStyle(done ? 0x2fd46a : 0xffffff, 1).fillCircle(bx, cy, br).lineStyle(3, 0x7a3df0, 1).strokeCircle(bx, cy, br);
        else if (gold) badge.fillStyle(0x6b3f00, 1).fillCircle(bx, cy, br).lineStyle(3, 0xffffff, 0.85).strokeCircle(bx, cy, br);
        else if (done) badge.fillStyle(0x2fd46a, 1).fillCircle(bx, cy, br);
        else badge.lineStyle(3, 0x4a5a94, 1).strokeCircle(bx, cy, br);
        body.add(badge);
        if (last || gold) body.add(scene.add.text(bx, cy, done ? '✓' : String(n), { fontFamily: FONT, fontSize: `${Math.round(br * 1.1)}px`, color: last && !done ? '#4a1fb0' : '#ffffff', stroke: last && !done ? '#ffffff' : '#0b1a3d', strokeThickness: last && !done ? 0 : 4 }).setOrigin(0.5));
        else if (done) body.add(scene.add.text(bx, cy, '✓', { fontFamily: FONT, fontSize: `${Math.round(br * 1.1)}px`, color: '#ffffff', stroke: '#0b2a14', strokeThickness: 4 }).setOrigin(0.5));
      }
      // a la derecha: la recompensa (el dinero más grande) y, a su derecha, la acción
      const actW = 138;
      const ax = rx + rw - 14 - actW / 2;
      const rewX = ax - actW / 2 - 14; // borde derecho del bloque de recompensa
      const xp = DEF_EVO.xp[n - 1];
      const cash = DEF_EVO.cash[n] ?? 0;
      const fs = last ? 22 : 19;
      const cs = last ? 32 : 28;
      const ys = cash > 0 ? [cy - fs * 0.85, cy + cs * 0.55] : [cy, cy];
      // (15-12-2026, usuario) NIVEL 5: sin la EXP; en su lugar el ícono de EVOLUCIÓN (más grande) y debajo el dinero
      const evoSz = last ? Math.min(rh * 0.56, 86) : 0;
      const icx = rewX - evoSz / 2 - 6;
      if (last) {
        // ícono y dinero centrados juntos en la fila (antes el ícono quedaba muy arriba)
        const blockH = evoSz + 8 + (cs - 4);
        const iconY = cy - blockH / 2 + evoSz / 2;
        addEvoIcon(icx, iconY, evoSz);
        ys[1] = iconY + evoSz / 2 + 8 + (cs - 4) / 2;
      }
      if (!last) body.add(scene.add.text(rewX, ys[0], `+${xp} EXP`, { fontFamily: FONT, fontSize: `${fs}px`, color: last ? '#ffffff' : gold ? '#4a2c00' : done || !current ? '#8d9bd0' : '#9fe8ff', stroke: last ? '#2a1180' : gold ? '#ffe9a0' : '#0b1a3d', strokeThickness: 4 }).setOrigin(1, 0.5));
      if (cash > 0) {
        const ct = scene.add.text(rewX, ys[1], `+${cash}`, { fontFamily: FONT, fontSize: `${last ? cs - 4 : cs}px`, color: gold && !last ? '#1d5a14' : '#b6ffb0', stroke: last ? '#2a1180' : gold ? '#ffe9a0' : '#0b1a3d', strokeThickness: 5 }).setOrigin(1, 0.5);
        const ic = scene.add.graphics();
        const csz = last ? cs - 4 : cs;
        // nivel 5: el dinero centrado bajo el ícono de evolución; los demás, alineado a la derecha
        if (last) ct.setX(icx + (csz * 0.65 + 6 + ct.width) / 2);
        drawCashIcon(ic, 0.5 * (csz / 18), ct.x - ct.width - 6 - csz * 0.65, ys[1]);
        body.add([ic, ct]);
      }
      if (ready) body.add(arcadeButton(scene, ax, cy, actW, 52, 'COBRAR', () => claim(n, ax, cy), { palette: 'green', pulse: true, noShadow: true }));
      else if (last && done) {
        const on = e.active === true;
        body.add(arcadeButton(scene, ax, cy, actW, 52, on ? 'ACTIVADA' : 'ACTIVAR', () => setActive(!on), { palette: on ? 'green' : 'yellow', pulse: !on, noShadow: true }));
      } else if (done) body.add(scene.add.text(ax, cy, '✓', { fontFamily: FONT, fontSize: '34px', color: '#7dffa8', stroke: '#0b2a14', strokeThickness: 5 }).setOrigin(0.5));
      else if (current) body.add(scene.add.text(ax, cy, 'En curso', { fontFamily: FONT, fontSize: '21px', color: '#9db6ff' }).setOrigin(0.5));
      else if (n <= reached) body.add(scene.add.text(ax, cy, 'COBRA EL ANTERIOR', { fontFamily: FONT, fontSize: '13px', color: '#5a3a00', align: 'center', wordWrap: { width: actW } }).setOrigin(0.5));
      else {
        const lk = scene.add.graphics();
        lk.lineStyle(4, 0x5d6a9c, 1).strokeCircle(ax, cy - 6, 8).fillStyle(0x5d6a9c, 1).fillRoundedRect(ax - 12, cy - 4, 24, 18, 4); // candado
        body.add(lk);
      }
      // en el medio: "NIVEL n" (el 5, la flecha de evolución), el avance y la barra de usos
      const mx = bx + br + 16;
      const mw = Math.max(80, rewX - 150 - mx);
      const bh = last ? 22 : 14;
      let by = cy + rh * 0.2;
      let barX = mx;
      let barW = mw;
      const dim = !(current || gold || last);
      if (last) {
        // (15-12-2026, usuario) NIVEL 5: la barra de progreso (el ícono de EVOLUCIÓN va a la derecha, con el dinero debajo)
        // el ícono de evolución va a la DERECHA (columna de la recompensa); aquí, solo la barra de progreso
        barX = mx;
        barW = Math.max(80, mx + mw - barX);
        by = cy;
      } else {
        by = cy + 16;
        body.add(scene.add.text(mx, cy - 15, `NIVEL ${n}`, { fontFamily: FONT, fontSize: '21px', color: gold ? '#3a2300' : dim ? (done ? '#6fae8a' : '#7d8bb8') : '#ffffff', stroke: gold ? '#fff1a8' : '#0b1a3d', strokeThickness: gold ? 3 : dim ? 0 : 4 }).setOrigin(0, 0.5));
      }
      const frac = need ? inLevel / need : 0;
      const bar = scene.add.graphics();
      bar.fillStyle(last ? 0x1c0a55 : gold ? 0x8a5200 : dim ? 0x1a2650 : 0x07102a, last || !dim ? 0.85 : 0.7).fillRoundedRect(barX, by - bh / 2, barW, bh, bh / 2);
      if (frac > 0) bar.fillStyle(done ? 0x3ddc84 : gold && !last ? 0xfff1a8 : last ? 0xffffff : current ? 0x6fb2ff : 0x4a5a94, 1).fillRoundedRect(barX, by - bh / 2, Math.max(bh, barW * frac), bh, bh / 2);
      body.add(bar);
      const count = `${inLevel}/${need}`;
      if (last) body.add(scene.add.text(barX + barW / 2, by, count, { fontFamily: FONT, fontSize: '15px', color: frac > 0.55 ? '#2a1180' : '#ffffff', stroke: frac > 0.55 ? '#ffffff' : '#07102a', strokeThickness: 3 }).setOrigin(0.5));
      else body.add(scene.add.text(mx + mw, cy - 15, count, { fontFamily: FONT, fontSize: '16px', color: gold ? '#3a2300' : current ? '#ffffff' : '#7d8bb8', stroke: gold ? '#fff1a8' : current ? '#0b1a3d' : '#0b1a3d', strokeThickness: gold || current ? 3 : 0 }).setOrigin(1, 0.5));
      // ¡LISTO! (completado, por cobrar), solo en dorado
      if (gold) {
        const tag = scene.add.text(0, 0, '¡LISTO!', { fontFamily: FONT, fontSize: '13px', color: '#ffe27a' }).setOrigin(0, 0.5);
        const pg = scene.add.graphics();
        const tx = last ? barX : mx + 108;
        const ty = last ? cy - bh / 2 - 16 : cy - 15;
        pg.fillStyle(0x6b3f00, 1).fillRoundedRect(tx, ty - 10, tag.width + 18, 20, 10);
        tag.setPosition(tx + 9, ty);
        body.add([pg, tag]);
      }
      y += rh + gap;
    }
    // informativo (el mismo aviso de ELIGE TU PERSONAJE: panel azul oscuro con borde neón, (i) a la izquierda y letras blancas con lo clave en amarillo)
    const ny = py + ph - 20 - noteH / 2;
    const ng = scene.add.graphics();
    ng.fillStyle(0x000000, 0.35).fillRoundedRect(rx + 3, ny - noteH / 2 + 5, rw, noteH, 16);
    ng.fillStyle(0x0a1638, 0.95).fillRoundedRect(rx, ny - noteH / 2, rw, noteH, 16);
    ng.lineStyle(3, 0x2f9bff, 1).strokeRoundedRect(rx, ny - noteH / 2, rw, noteH, 16);
    const ix = rx + 32;
    ng.fillStyle(0x0a1638, 1).fillCircle(ix, ny, 17).lineStyle(3, 0x6fb2ff, 1).strokeCircle(ix, ny, 15);
    ng.fillStyle(0x6fb2ff, 1).fillCircle(ix, ny - 7, 2.8).fillRoundedRect(ix - 2.2, ny - 2, 4.4, 11, 2);
    body.add(ng);
    const rowsTxt: [string, string][][] = [
      [['La evolución del defensivo se activa en ', '#ffffff'], ['nivel 5', '#ffd23f'], [',', '#ffffff']],
      [['sube de nivel ', '#ffffff'], ['usando el defensivo', '#ffd23f'], ['.', '#ffffff']],
    ];
    const availW = rw - 64 - 14;
    rowsTxt.forEach((parts, k) => {
      const line = scene.add.container(0, ny + (k - 0.5) * 28);
      let lx = 0;
      for (const [s, col] of parts) {
        const tx = scene.add.text(lx, 0, s, { fontFamily: FONT, fontSize: '20px', color: col, stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0, 0.5);
        line.add(tx);
        lx += tx.width;
      }
      const kScale = Math.min(1, availW / Math.max(1, lx));
      line.setScale(kScale).setX(rx + 64 + (availW - lx * kScale) / 2);
      body.add(line);
    });
  };

  const claim = (level: number, x: number, y: number) => {
    const r = playOp('defensivo.cobrar', [id, level]);
    if (!r.ok) return;
    opts.onChange?.();
    sfx(scene, 'power-up');
    const pop = scene.add.text(x, y, `+${DEF_EVO.xp[level - 1]} EXP`, { fontFamily: FONT, fontSize: '28px', color: '#9fe8ff', stroke: '#0b1a3d', strokeThickness: 6 }).setOrigin(0.5);
    root.add(pop);
    scene.tweens.add({ targets: pop, y: y - 60, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => pop.destroy() });
    scene.time.delayedCall(240, () => alive && render()); // deja terminar el rebote del botón tocado
  };
  const setActive = (on: boolean) => {
    const r = playOp('defensivo.evolucion', [id, on]);
    if (!r.ok) return;
    opts.onChange?.();
    scene.time.delayedCall(240, () => alive && render());
  };

  render();
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 120 });
  return {
    destroy: () => {
      alive = false;
      timers.splice(0).forEach((tm) => tm.remove(false));
      killTweens(root);
      masks.splice(0).forEach((m) => m.destroy());
      root.destroy(true);
    },
  };
}
