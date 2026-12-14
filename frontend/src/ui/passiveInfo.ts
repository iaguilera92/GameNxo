import Phaser from 'phaser';
import { FONT } from './theme';
import { arcadeButton } from './modeButtons';
import { CATALOG } from '../characters/catalog';
import { MASTERY, type PassiveId, masteryLevel, passiveOf } from '../domain/characterPassives';
import { COMBO_MASTERY_PCT_PER_LEVEL, comboMasteryBonus } from '../logic/Combo';

export const PASSIVE_LABEL: Record<PassiveId, string> = {
  agility: 'Velocidad y alcance',
  precision: 'Precisión de golpe y saque',
  strength: 'Potencia de golpe',
  spin: 'Efecto de golpe y saque',
  resistance: 'Recarga y resistencia',
};

const COMBO_DETAIL: Record<PassiveId, string> = {
  agility: 'Te estiras más para devolver pelotas lejanas.',
  precision: 'Puedes dirigir la devolución a uno de cuatro blancos.',
  strength: 'Tu devolución sale más rápida.',
  spin: 'Tu devolución describe una curva más pronunciada.',
  resistance: 'Acorta el aturdimiento de los golpes que recibes.',
};

/**
 * Piezas visuales de la PASIVA de un personaje (docs/MAESTRIAS.md): el icono y el diálogo de información. Los usan PERSONALIZAR (barra de
 * maestría) y el Pase de Batalla (premio de personaje), así que el texto y el aspecto son los mismos en los dos sitios.
 */

/** Nombre visible de un personaje (el id si no está en el catálogo). */
export function skinName(skin: string): string {
  return CATALOG.find((c) => c.id === skin)?.name ?? skin.charAt(0).toUpperCase() + skin.slice(1); // (Jun aún no está en el catálogo)
}

/** Iconos de pasiva centrados en (0, 0), escalados por `r`: rayo, mira simple, flecha de fuerza, flecha curva y escudo reforzado. */
export function drawPassiveIcon(g: Phaser.GameObjects.Graphics, id: PassiveId, r: number, color: number) {
  if (id === 'agility') {
    // AGILIDAD A: rayo sólido para comunicar aceleración inmediata.
    g.fillStyle(color, 1);
    g.fillPoints([
      { x: r * 0.14, y: -r * 0.94 }, { x: -r * 0.48, y: -r * 0.02 }, { x: -r * 0.08, y: -r * 0.02 },
      { x: -r * 0.28, y: r * 0.94 }, { x: r * 0.55, y: -r * 0.18 }, { x: r * 0.12, y: -r * 0.18 },
    ], true);
  } else if (id === 'precision') {
    // PRECISIÓN A: un solo aro, cuatro marcas cardinales y un centro claro.
    g.lineStyle(Math.max(2.5, r * 0.23), color, 1).strokeCircle(0, 0, r * 0.55);
    g.lineStyle(Math.max(2.5, r * 0.23), color, 1)
      .lineBetween(-r * 0.8, 0, -r * 0.68, 0).lineBetween(r * 0.68, 0, r * 0.8, 0)
      .lineBetween(0, -r * 0.8, 0, -r * 0.68).lineBetween(0, r * 0.68, 0, r * 0.8);
    g.fillStyle(color, 1).fillCircle(0, 0, r * 0.12);
  } else if (id === 'strength') {
    // FUERZA A: flecha ascendente gruesa, símbolo directo de potencia.
    g.fillStyle(color, 1);
    g.fillPoints([
      { x: -r * 0.22, y: r * 0.88 }, { x: -r * 0.22, y: -r * 0.2 }, { x: -r * 0.68, y: -r * 0.2 },
      { x: 0, y: -r * 0.94 }, { x: r * 0.68, y: -r * 0.2 }, { x: r * 0.22, y: -r * 0.2 }, { x: r * 0.22, y: r * 0.88 },
    ], true);
  } else if (id === 'resistance') {
    // RESISTENCIA C: escudo con bandas que sugieren una placa reforzada.
    g.lineStyle(Math.max(2.5, r * 0.25), color, 1).beginPath()
      .moveTo(-r * 0.7, -r * 0.53).lineTo(0, -r * 0.75).lineTo(r * 0.7, -r * 0.53)
      .lineTo(r * 0.64, r * 0.06).lineTo(r * 0.42, r * 0.45).lineTo(0, r * 0.75)
      .lineTo(-r * 0.42, r * 0.45).lineTo(-r * 0.64, r * 0.06).closePath().strokePath();
    g.lineStyle(Math.max(2.5, r * 0.25), color, 1)
      .lineBetween(-r * 0.38, -r * 0.2, r * 0.38, -r * 0.2)
      .lineBetween(-r * 0.32, r * 0.1, r * 0.32, r * 0.1)
      .lineBetween(-r * 0.2, r * 0.4, r * 0.2, r * 0.4);
  } else if (id === 'spin') {
    // (09-12-2026, usuario) EFECTO: flecha circular de "actualizar" (⟳): un arco de casi una vuelta y la punta de flecha tangente en su extremo
    const w = Math.max(2.5, r * 0.24);
    const R = r * 0.62;
    const a0 = -Math.PI * 0.35; // empieza arriba a la derecha
    const a1 = a0 + Math.PI * 1.62; // termina arriba, dejando el hueco donde va la punta
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = a0 + ((a1 - a0) * i) / 24;
      pts.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
    }
    g.lineStyle(w, color, 1).strokePoints(pts, false, false);
    // punta: triángulo en el extremo, apuntando en el sentido del giro (horario)
    const ex = Math.cos(a1) * R;
    const ey = Math.sin(a1) * R;
    const tx = -Math.sin(a1); // tangente en el sentido del arco
    const ty = Math.cos(a1);
    const nx = Math.cos(a1); // hacia fuera del círculo
    const ny = Math.sin(a1);
    const L = r * 0.42;
    const W = r * 0.32;
    g.fillStyle(color, 1).fillTriangle(ex + tx * L * 0.75, ey + ty * L * 0.75, ex + nx * W - tx * L * 0.25, ey + ny * W - ty * L * 0.25, ex - nx * W - tx * L * 0.25, ey - ny * W - ty * L * 0.25);
  } else {
    g.lineStyle(Math.max(2, r * 0.2), color, 1).strokeCircle(0, 0, r * 0.82);
    g.lineStyle(Math.max(2, r * 0.2), color, 1).strokeCircle(0, 0, r * 0.4);
    g.lineStyle(Math.max(2, r * 0.2), color, 1).lineBetween(-r * 1.05, 0, -r * 0.55, 0).lineBetween(r * 0.55, 0, r * 1.05, 0).lineBetween(0, -r * 1.05, 0, -r * 0.55).lineBetween(0, r * 0.55, 0, r * 1.05);
    g.fillStyle(color, 1).fillCircle(0, 0, r * 0.14);
  }
}

/** Texto de "cómo se sube" (el mismo en PERSONALIZAR y en el Pase). */
export function masteryHowTo(skin: string): string {
  return `Gana partidos con ${skinName(skin)}: cada victoria suma 1 maestría. Cada nivel de maestría da un 1 % más, hasta un ${MASTERY.maxLevel} % en el nivel ${MASTERY.maxLevel}.`;
}

/**
 * Diálogo con el detalle de la pasiva de un personaje: qué mejora, cuánto vale cada nivel (1 a 10) y cómo se sube. Con `points` (las
 * maestrías del jugador con ese personaje) marca su nivel actual; sin él (Pase de Batalla: aún no es tuyo) solo explica. Se cierra con ENTENDIDO o tocando fuera.
 */
export function openPassiveDialog(scene: Phaser.Scene, skin: string, opts: { points?: number; detail?: 'mastery' | 'combo' } = {}) {
  const def = passiveOf(skin);
  if (!def) return;
  const W = scene.scale.width;
  const H = scene.scale.height;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const close = () => objs.forEach((o) => o.destroy());
  const shade = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.75).setOrigin(0).setDepth(8000).setInteractive();
  shade.on('pointerup', close);
  objs.push(shade);
  const pw = Math.min(600, W - 60);
  const cur = masteryLevel(opts.points ?? 0);
  const comboOnly = opts.detail === 'combo';
  const comboLines = [
    `COMBO · +${comboMasteryBonus(cur)} %`,
    COMBO_DETAIL[def.id],
    'Devuelve pelotas para llenar la barra. Cuando esté lista, toca el lado derecho después de que la pelota cruce la red. Puedes usar el combo una vez por punto.',
    `Cada nivel de maestría potencia su efecto un ${COMBO_MASTERY_PCT_PER_LEVEL} % sobre el valor base.`,
  ];
  const lines = comboOnly ? comboLines.slice(1) : opts.detail === 'mastery' ? [
    `PASIVA · ${def.name} +${cur} %`, def.detail, '', ...comboLines, '',
    'Cada victoria suma 1 punto de maestría. Toca la tarjeta que brilla para recoger el premio.',
  ] : [def.short, '', def.detail, '', masteryHowTo(skin)];
  const body = scene.add.text(0, 0, lines.join('\n'), { fontFamily: FONT, fontSize: '19px', color: '#dbe5ff', align: opts.detail ? 'left' : 'center', lineSpacing: 4, wordWrap: { width: pw - 60 } }).setOrigin(opts.detail ? 0 : 0.5, 0);
  const chipsH = comboOnly ? 0 : 74;
  const ph = 130 + body.height + chipsH + 110;
  const panel = scene.add.container(W / 2, H / 2).setDepth(8001);
  objs.push(panel);
  panel.add(scene.add.rectangle(0, 0, pw, ph, 0x000000, 0.001).setInteractive()); // tocar el panel no cierra
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.4).fillRoundedRect(-pw / 2 + 4, -ph / 2 + 8, pw, ph, 24);
  g.fillStyle(0x0b1a3d, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 24);
  g.lineStyle(3, def.color, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 24);
  panel.add(g);
  const ic = scene.add.graphics({ x: -pw / 2 + 56, y: -ph / 2 + 48 });
  ic.fillStyle(0x07152f, 1).fillCircle(0, 0, 28).lineStyle(3, def.color, 1).strokeCircle(0, 0, 28);
  drawPassiveIcon(ic, def.id, 16, def.color);
  panel.add(ic);
  const title = comboOnly ? 'COMBO' : opts.detail === 'mastery' ? 'MAESTRÍA' : def.name;
  const subtitle = comboOnly ? `BONO ACTUAL +${comboMasteryBonus(cur)} %` : opts.detail === 'mastery' ? `PASIVA Y COMBO DE ${skinName(skin).toUpperCase()}` : `PASIVA DE ${skinName(skin).toUpperCase()}`;
  panel.add(scene.add.text(0, -ph / 2 + 40, title, { fontFamily: FONT, fontSize: '34px', color: def.css, stroke: '#061431', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(2));
  panel.add(scene.add.text(0, -ph / 2 + 72, subtitle, { fontFamily: FONT, fontSize: '15px', color: '#9fb4e0' }).setOrigin(0.5).setLetterSpacing(2));
  body.setPosition(opts.detail ? -pw / 2 + 30 : 0, -ph / 2 + 100);
  panel.add(body);

  // los 10 niveles: 1 % … 10 %; el del jugador (si se conoce) va resaltado y los que ya tiene, rellenos
  if (!comboOnly) {
    const gap = 6;
    const cw = (pw - 60 - gap * (MASTERY.maxLevel - 1)) / MASTERY.maxLevel;
    const cy = -ph / 2 + 100 + body.height + 28;
    const chips = scene.add.graphics();
    for (let i = 1; i <= MASTERY.maxLevel; i++) {
      const x = -pw / 2 + 30 + (i - 1) * (cw + gap);
      const have = i <= cur;
      chips.fillStyle(have ? def.color : 0x10224d, have ? 0.9 : 1).fillRoundedRect(x, cy, cw, 34, 8);
      chips.lineStyle(i === cur ? 3 : 1.5, i === cur ? 0xffd23f : 0x2c3d66, 1).strokeRoundedRect(x, cy, cw, 34, 8);
      panel.add(scene.add.text(x + cw / 2, cy + 17, `${i}%`, { fontFamily: FONT, fontSize: '14px', color: have ? '#06122e' : '#9fb4e0' }).setOrigin(0.5));
    }
    panel.add(chips);
    panel.add(scene.add.text(0, cy + 52, opts.points === undefined ? 'NIVELES DE MAESTRÍA' : `TU NIVEL: ${cur} · +${cur} %`, { fontFamily: FONT, fontSize: '14px', color: '#ffd23f' }).setOrigin(0.5).setLetterSpacing(1));
  }
  panel.add(arcadeButton(scene, 0, ph / 2 - 58, Math.min(300, pw - 80), 74, 'ENTENDIDO', close, { palette: 'yellow' }));
  const scale = Math.min(1, (H - 32) / ph);
  panel.setScale(0.85 * scale).setAlpha(0);
  scene.tweens.add({ targets: panel, scale, alpha: 1, duration: 220, ease: 'Back.easeOut' });
}
