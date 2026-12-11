import Phaser from 'phaser';
import { FONT } from './theme';
import { fitText } from './fitText';
import { arcadeButton } from './modeButtons';
import { RankBadge } from './RankBadge';
import { LEAGUE_STYLE, fmtCoins } from './leagueStyle';
import { coinIcon } from './wheelArt';
import { rankDef } from '../domain/ranks';
import { RANKED } from '../domain/rankedConfig';
import { owns } from '../domain/player';
import { SHOP_ITEMS } from '../domain/shopCatalog';
import { FRAME_IDS, type FrameId, bestLeague, equipFrame, equipFrame2v2, equippedFrame, equippedFrame2v2, frame2v2Unlocked, frameUnlocked } from '../domain/profileFrames';
import { type FrameSet, addProfileFrameArt, addProfileFrameTall } from './profileFrameArt';
import { fillCircleLite, strokeArcLite, strokeCircleLite } from './roundRect';
import { portraitDef } from '../characters/portrait';
import { applyCharColor } from '../fx/CharColorFx';
import { bestLeague2v2 } from '../domain/league2v2';
import { commit, getPlayer, onPlayerChange } from '../domain/playerStore';
import { totalPlayed, totalWins } from '../logic/Stats';
import { markTutorialSeen } from '../domain/operations';
import { GUIDE, guidedStep } from '../domain/tutorial';
import { clockTimer } from './TutorialDialog';
import { tapHint } from './guideFocus';
import { openRenameDialog } from './RenameDialog';

const NAVY = 0x0b1733;
const GOLD = 0xffc42e;
/** personajes jugables (los demás ids de skin son internos) */
const PLAYABLE = ['nxo', 'mai'] as const;

/**
 * MARCO del perfil (borde de la card): el de la liga elegida, o el azul de siempre. Dibuja sobre `g` un rectángulo redondeado
 * de (0,0) a (w,h). Marcos de liga: aro grueso del color de la liga, filo claro por dentro, sombra oscura por fuera, brillo y
 * cuatro remaches en las esquinas (más vistoso cuanto más alta la liga).
 */
export function drawProfileFrame(g: Phaser.GameObjects.Graphics, w: number, h: number, r: number, frame: FrameId | null) {
  if (!frame) {
    g.lineStyle(8, 0x3a7bff, 0.18).strokeRoundedRect(0, 0, w, h, r);
    g.lineStyle(3, 0x3a7bff, 1).strokeRoundedRect(0, 0, w, h, r);
    return;
  }
  const st = LEAGUE_STYLE[frame];
  const tier = FRAME_IDS.indexOf(frame); // 0 bronce … 5 challenger
  g.lineStyle(12 + tier, st.color, 0.22).strokeRoundedRect(-2, -2, w + 4, h + 4, r + 2); // brillo
  g.lineStyle(7, st.dark, 1).strokeRoundedRect(0, 0, w, h, r);
  g.lineStyle(4.5, st.color, 1).strokeRoundedRect(0, 0, w, h, r);
  g.lineStyle(1.6, st.light, 0.95).strokeRoundedRect(3.2, 3.2, w - 6.4, h - 6.4, Math.max(2, r - 3));
  // remaches en las esquinas (gemas desde Oro)
  const gem = tier >= 2;
  for (const [cx, cy] of [[r * 0.45, r * 0.45], [w - r * 0.45, r * 0.45], [r * 0.45, h - r * 0.45], [w - r * 0.45, h - r * 0.45]]) {
    g.fillStyle(st.dark, 1).fillCircle(cx, cy, gem ? 6.5 : 5);
    g.fillStyle(gem ? st.light : st.color, 1).fillCircle(cx, cy, gem ? 4.5 : 3.4);
    if (gem) g.fillStyle(0xffffff, 0.9).fillCircle(cx - 1.3, cy - 1.3, 1.4);
  }
}

/** Datos de la cuenta que muestra el perfil. */
function accountData() {
  const s = getPlayer();
  const collection = SHOP_ITEMS.filter((it) => it.available);
  return {
    name: s.name,
    level: s.level,
    played: totalPlayed(),
    wins: totalWins(),
    chars: PLAYABLE.filter((c) => owns(s, `skin:${c}`)).length,
    charsTotal: PLAYABLE.length,
    owned: collection.filter((it) => owns(s, it.id)).length,
    total: collection.length,
    league: s.ranked.league,
    best: bestLeague(s),
    coins: s.coins,
    bestStreak: s.ranked.total.bestStreak,
    streak: s.ranked.total.streak, // (26-11-2026, usuario) racha actual
    frame: equippedFrame(s),
    frame2v2: equippedFrame2v2(s),
    best2v2: bestLeague2v2(s),
  };
}

/**
 * (03-12-2026, usuario: "mejoremos la card del perfil", diseño de ChatGPT) ARTE del perfil: assets/perfil/ (de art/perfil/ con
 * `node tools/build-profile-art.mjs`). Tarjetas, pestañas, panel, colección y píldoras se estiran en 9 partes (nineslice: esquinas a su
 * tamaño); los íconos van sueltos. Se cargan al abrir el perfil; lo que falte se dibuja como antes (rectángulos de color).
 */
const PF = 'assets/perfil/';
const PIECES = ['card-azul', 'card-verde', 'card-morada', 'card-dorada', 'card-celeste', 'tab-liga', 'tab-2v2', 'panel', 'coleccion', 'barra-relleno', 'pill-azul', 'pill-naranja', 'pill-morada'] as const;
const ICONS = ['calendario', 'trofeo', 'personas', 'corona', 'fuego', 'candado', 'check', 'diamante'] as const;
type Piece = (typeof PIECES)[number];
type Icon = (typeof ICONS)[number];
const pieceKey = (p: Piece) => `pf-${p}`;
/** degradado (blanco → transparente abajo) para que el retrato se desvanezca */
const FADE_KEY = 'pf-fade-3';
const iconKey = (i: Icon) => `pf-ico-${i}`;
/** esquinas (px del archivo) que NO se estiran: el borde redondeado y su brillo */
const SLICE: Record<Piece, number> = {
  'card-azul': 34, 'card-verde': 34, 'card-morada': 34, 'card-dorada': 34, 'card-celeste': 34,
  'tab-liga': 0, 'tab-2v2': 0, panel: 44, coleccion: 50, 'barra-relleno': 0, 'pill-azul': 44, 'pill-naranja': 44, 'pill-morada': 44,
};
/** tamaño de los archivos (para la escala del nineslice) */
const PIECE_H: Record<Piece, number> = {
  'card-azul': 136, 'card-verde': 136, 'card-morada': 136, 'card-dorada': 138, 'card-celeste': 138,
  'tab-liga': 98, 'tab-2v2': 98, panel: 326, coleccion: 168, 'barra-relleno': 58, 'pill-azul': 92, 'pill-naranja': 92, 'pill-morada': 92,
};

/** Encola el arte del perfil que falte. Devuelve cuántos archivos encoló. */
function queueProfileArt(load: Phaser.Loader.LoaderPlugin) {
  let n = 0;
  for (const p of PIECES) if (!load.scene.textures.exists(pieceKey(p))) (load.image(pieceKey(p), `${PF}${p}.webp`), n++);
  for (const i of ICONS) if (!load.scene.textures.exists(iconKey(i))) (load.image(iconKey(i), `${PF}ico-${i}.webp`), n++);
  return n;
}

/** Posiciones (relativas al borde superior del panel) y alto total del perfil: todo cabe sin pisarse. */
function layout(pw: number, showLeague: boolean) {
  const headH = 178;
  const statsY = headH + 10;
  const rh = 78;
  const rowGap = 12;
  const framesY = statsY + 3 * (rh + rowGap) + 22;
  const tabGap = 26;
  const tabH = 54;
  const sw = (pw - 48 - 28 - 20) / 3;
  const sh = Math.min(70, sw / 2.75); // (03-12-2026, usuario) marcos más altos (sin el texto informativo del panel)
  const panelH = 18 + 2 * (sh + 28) + 4;
  const collY = showLeague ? framesY + tabGap + tabH + panelH + 22 : framesY;
  const collH = 104;
  return { headH, statsY, rh, rowGap, framesY, tabGap, tabH, sw, sh, panelH, collY, collH, ph: collY + collH + 34 };
}

/**
 * VENTANA DEL PERFIL (16-11-2026): datos de la cuenta (partidas jugadas, victorias, personajes, COLECCIÓN destacada, liga,
 * mejor liga, monedas, mejor racha) y el selector de MARCO (los de las ligas alcanzadas). Se abre al tocar la card del perfil
 * del menú. No muestra derrotas (decisión del usuario). (03-12-2026) Con el arte de assets/perfil/ y el MARCO equipado como borde;
 * se cierra con la X (o tocando fuera).
 */
export function openProfileDialog(scene: Phaser.Scene, onToast: (m: string) => void, onRenamed?: () => void) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const root = scene.add.container(0, 0).setDepth(9000);
  const dim = scene.add.rectangle(0, 0, W, H, 0x000000, 0.75).setOrigin(0).setInteractive();
  root.add(dim);
  const body = scene.add.container(0, 0);
  root.add(body);
  const pw = Math.min(660, W - 28);
  const left = W / 2 - pw / 2;
  // (21-11-2026, usuario) el alto sale del contenido; si la pantalla es más baja, el panel se escala
  const showLeague = getPlayer().level >= RANKED.unlockLevel;
  const L = layout(pw, showLeague);
  const ph = L.ph;
  const top = Math.max(12, (H - ph) / 2);
  const fit = Math.min(1, (H - 24) / ph);
  if (fit < 1) body.setScale(fit).setPosition((W / 2) * (1 - fit), H / 2 - fit * (top + ph / 2));
  const closeX = left + pw - 46;
  const closeY = top + 46;

  /** pieza estirada (nineslice) en (x, y) de w x h; sin la imagen, un rectángulo redondeado de `fallback` */
  const piece = (p: Piece, x: number, y: number, w: number, h: number, fallback: number) => {
    if (!scene.textures.exists(pieceKey(p))) {
      const g = scene.add.graphics();
      g.fillStyle(0x0b1733, 1).fillRoundedRect(x, y, w, h, Math.min(16, h / 2));
      g.lineStyle(2.5, fallback, 1).strokeRoundedRect(x, y, w, h, Math.min(16, h / 2));
      return g;
    }
    const k = h / PIECE_H[p];
    const sl = SLICE[p];
    if (!sl) return scene.add.image(x, y, pieceKey(p)).setOrigin(0).setDisplaySize(w, h);
    return scene.add.nineslice(x + w / 2, y + h / 2, pieceKey(p), undefined, Math.max(sl * 2 + 2, w / k), PIECE_H[p], sl, sl, sl, sl).setScale(k);
  };
  /** ícono de `size` px de alto centrado en (x, y); null sin la imagen */
  const icon = (i: Icon, x: number, y: number, size: number) => {
    if (!scene.textures.exists(iconKey(i))) return null;
    const im = scene.add.image(x, y, iconKey(i));
    return im.setScale(size / Math.max(im.width, im.height));
  };

  // pestaña de los marcos: los de LIGA o los de LIGA 2V2 (abre en la del marco que se está usando)
  let frameTab: FrameSet = getPlayer().equipped.frame2v2 ? '2v2' : '1v1';
  /** máscara del retrato (fuera de la lista de dibujo: se destruye a mano) */
  let fadeImg: Phaser.GameObjects.Image | undefined;
  let xSpun = false;
  let rename: Phaser.GameObjects.Container | undefined;
  root.once('destroy', () => {
    fadeImg?.destroy();
    rename?.destroy();
  });
  const paint = () => {
    body.removeAll(true);
    const d = accountData();
    // fondo azul marino (cabecera con franjas de luz) y, como borde, el MARCO equipado (el de la liga, en grande)
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.45).fillRoundedRect(left + 5, top + 10, pw, ph, 26);
    g.fillStyle(NAVY, 0.98).fillRoundedRect(left + 4, top + 4, pw - 8, ph - 8, 26);
    const hh = L.headH;
    for (let i = 0; i < 6; i++) g.fillStyle(0x24407e, 0.16 - i * 0.022).fillRoundedRect(left + 8, top + 8, pw - 16, hh - i * (hh / 7), { tl: 22, tr: 22, bl: 0, br: 0 });
    g.lineStyle(2, 0x2c4a8c, 0.9).lineBetween(left + 30, top + hh, left + pw - 30, top + hh);
    const equipped = showLeague ? d.frame2v2 ?? d.frame : null;
    const set: FrameSet = d.frame2v2 ? '2v2' : '1v1';
    const tall = equipped ? addProfileFrameTall(scene, left, top, pw, ph, equipped, set) : null;
    const fg = scene.add.graphics({ x: left, y: top });
    if (!tall) drawProfileFrame(fg, pw, ph, 26, equipped);
    const block = scene.add.zone(W / 2, top + ph / 2, pw, ph).setInteractive(); // tocar el panel no cierra
    body.add([g, block]);

    // cabecera: insignia de liga (con halo), nombre, nivel y liga en "píldoras"; a la derecha el retrato del personaje (si tiene)
    const lst = LEAGUE_STYLE[d.league];
    // (03-12-2026, usuario) el personaje EN USO (su retrato, con su estilo de color), de medio cuerpo, a la derecha de la cabecera
    const eq = getPlayer().equipped;
    const portrait = portraitDef(eq.skin);
    const tx = left + (showLeague ? 176 : 28);
    let nameMax = left + pw - tx - 24;
    // (03-12-2026, usuario) el retrato sobresale del diálogo (encima del marco), pero el nombre, las píldoras y la X van encima de él
    let pimg: Phaser.GameObjects.Image | undefined;
    const headFront: Phaser.GameObjects.GameObject[] = [];
    if (portrait && scene.textures.exists(portrait.key)) {
      const { x0, y0, x1, y1 } = portrait.box;
      const bw = x1 - x0;
      const cropH = Math.min(y1 - y0, bw * 0.78); // cabeza y pecho
      pimg = scene.add.image(0, 0, portrait.key);
      // volteado (mira hacia el otro lado): con flipX el recorte se refleja, así que el centro horizontal también
      pimg.setFlipX(true);
      pimg.setCrop(x0, y0, bw, cropH);
      pimg.setOrigin((portrait.w - (x0 + bw / 2)) / portrait.w, (y0 + cropH) / portrait.h);
      pimg.setScale((hh + 46) / cropH); // sobresale ~54 px por arriba
      pimg.setPosition(left + pw - 8 - (bw * pimg.scaleX) / 2, top + hh); // junto a la X (la X va encima)
      applyCharColor(pimg, eq.color ?? null, eq.skin);
      body.add(pimg);
      // (03-12-2026, usuario: "que no desaparezca tan de golpe... la raqueta") la parte de abajo se desvanece (máscara con degradado)
      // en vez de cortarse en seco en la línea de la cabecera. La máscara va en coordenadas de pantalla (el body puede estar escalado).
      if (!scene.textures.exists(FADE_KEY)) {
        const t = scene.textures.createCanvas(FADE_KEY, 256, 256);
        if (t) {
          const ctx = t.getContext();
          // abajo: se desvanece desde la mitad
          const gv = ctx.createLinearGradient(0, 0, 0, 256);
          gv.addColorStop(0, 'rgba(255,255,255,1)');
          gv.addColorStop(0.75, 'rgba(255,255,255,1)'); // (03-12-2026, usuario) se ve más antes de desaparecer (antes desde la mitad)
          gv.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = gv;
          ctx.fillRect(0, 0, 256, 256);
          // (03-12-2026, usuario: "la izquierda debe desaparecer más suave") y a la izquierda (la raqueta), en el primer 45 % del ancho
          ctx.globalCompositeOperation = 'destination-in';
          const gh = ctx.createLinearGradient(0, 0, 256, 0);
          gh.addColorStop(0, 'rgba(255,255,255,0)');
          gh.addColorStop(0.45, 'rgba(255,255,255,1)');
          gh.addColorStop(1, 'rgba(255,255,255,1)');
          ctx.fillStyle = gh;
          ctx.fillRect(0, 0, 256, 256);
          ctx.globalCompositeOperation = 'source-over';
          t.refresh();
        }
      }
      fadeImg?.destroy();
      fadeImg = undefined;
      if (scene.textures.exists(FADE_KEY)) {
        const s = body.scaleX;
        const dw = bw * pimg.scaleX;
        fadeImg = scene.make.image({ key: FADE_KEY, add: false }).setOrigin(0.5, 1);
        fadeImg.setPosition(body.x + pimg.x * s, body.y + pimg.y * s).setDisplaySize(dw * s, (hh + 46) * s); // justo el recorte visible: el degradado de la izquierda empieza en su borde
        pimg.setMask(fadeImg.createBitmapMask());
      }
      nameMax -= (bw * pimg.scaleX) * 0.6;
    }
    if (showLeague) {
      const halo = scene.add.graphics();
      for (let i = 0; i < 5; i++) halo.fillStyle(lst.color, 0.05 + i * 0.025).fillCircle(left + 96, top + hh / 2 + 4, 80 - i * 11);
      body.add(halo);
      body.add(new RankBadge(scene, left + 96, top + hh / 2 + 4, { rank: d.league, level: d.level, size: 140 }));
    }
    const nm = scene.add.text(tx, top + 62, d.name, { fontFamily: FONT, fontSize: '40px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 7 }).setOrigin(0, 0.5);
    const editWidth = 40;
    const editGap = 10;
    fitText(nm, Math.max(40, Math.min(nameMax, closeX - 34 - tx) - editWidth - editGap));
    const edit = scene.add.container(tx + nm.displayWidth + editGap + editWidth / 2, top + 62)
      .setSize(editWidth, editWidth).setInteractive({ useHandCursor: true });
    const brush = scene.add.graphics();
    brush.fillStyle(0x173562, 1).fillRoundedRect(-18, -18, 36, 36, 10);
    brush.lineStyle(2, 0x5ea6fa, 0.95).strokeRoundedRect(-18, -18, 36, 36, 10);
    brush.lineStyle(4, 0xcde6ff, 1).lineBetween(-1, 1, 8, -8);
    brush.fillStyle(0xffd36a, 1).fillPoints([{ x: -5, y: -1 }, { x: 2, y: 5 }, { x: -3, y: 9 }, { x: -10, y: 9 }, { x: -8, y: 4 }], true);
    edit.add(brush);
    edit.on('pointerup', () => {
      if (rename?.active) return;
      rename = openRenameDialog(scene, () => {
        onToast('Nombre actualizado');
        onRenamed?.();
      });
    });
    body.add([nm, edit]);
    headFront.push(nm, edit);
    const pill = (x: number, y: number, label: string, art: Piece, fallback: number, css: string) => {
      const t = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: '16px', color: css, stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5).setLetterSpacing(1);
      const w = t.width + 34;
      const bg = piece(art, x, y - 17, w, 34, fallback);
      body.add(bg);
      t.setPosition(x + w / 2, y);
      body.add(t);
      headFront.push(bg, t);
      return w;
    };
    const lw = pill(tx, top + 112, `NIVEL ${d.level}`, 'pill-azul', 0x3a7bff, '#ffffff');
    if (showLeague) {
      pill(tx + lw + 8, top + 112, `LIGA ${rankDef(d.league).name.toUpperCase()}`, 'pill-naranja', lst.color, lst.css);
      if (d.best2v2) pill(tx, top + 152, `MEJOR 2V2 · ${rankDef(d.best2v2).name.toUpperCase()}`, 'pill-morada', 0xb06bff, '#ead6ff');
    }

    // datos de la cuenta: 2 columnas de tarjetas con ícono (sin derrotas)
    const gy0 = top + L.statsY;
    const cw2 = (pw - 48 - 14) / 2;
    const rh = L.rh;
    const label = (x: number, y: number, t: string, maxW: number) => {
      const l = scene.add.text(x, y, t, { fontFamily: FONT, fontSize: '14px', color: '#c9d8ff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0, 0.5).setLetterSpacing(1);
      fitText(l, maxW);
      body.add(l);
    };
    const value = (x: number, y: number, t: string, color: string, maxW: number) => {
      const v = scene.add.text(x, y, t, { fontFamily: FONT, fontSize: '30px', color, stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0, 0.5);
      fitText(v, maxW);
      body.add(v);
    };
    type Cell = { art: Piece; fb: number; ico: Icon | 'coin'; label: string; value: string; color: string };
    const cells: Cell[] = [
      { art: 'card-azul', fb: 0x3a7bff, ico: 'calendario', label: 'PARTIDAS JUGADAS', value: fmtCoins(d.played), color: '#ffffff' },
      { art: 'card-verde', fb: 0x2fd06a, ico: 'trofeo', label: 'PARTIDAS GANADAS', value: fmtCoins(d.wins), color: '#62ef89' },
      { art: 'card-morada', fb: 0x9b5cff, ico: 'personas', label: 'PERSONAJES', value: `${d.chars} / ${d.charsTotal}`, color: '#ffffff' },
      { art: 'card-dorada', fb: GOLD, ico: 'coin', label: 'MONEDAS', value: fmtCoins(d.coins), color: '#ffd23f' },
      { art: 'card-celeste', fb: 0x3fc3ff, ico: 'fuego', label: 'MEJOR RACHA', value: `${d.bestStreak}`, color: '#ffffff' },
    ];
    if (showLeague) cells.splice(3, 0, { art: 'card-dorada', fb: GOLD, ico: 'corona', label: 'MEJOR LIGA', value: rankDef(d.best).name.toUpperCase(), color: LEAGUE_STYLE[d.best].css });
    cells.forEach((c, i) => {
      const x = left + 24 + (i % 2) * (cw2 + 14);
      const y = gy0 + Math.floor(i / 2) * (rh + L.rowGap);
      body.add(piece(c.art, x, y, cw2, rh, c.fb));
      const ix = x + 40;
      const iy = y + rh / 2;
      const ic = c.ico === 'coin' ? coinIcon(scene, ix, iy, 19) : icon(c.ico, ix, iy, 46);
      if (ic) body.add(ic);
      const tx0 = x + 76;
      if (c.label === 'MEJOR RACHA') {
        // (26-11-2026, usuario) la celda dividida en dos: MEJOR RACHA | RACHA ACTUAL
        const half = (cw2 - 76 - 14) / 2;
        const sep = scene.add.rectangle(tx0 + half, iy, 2, rh - 30, 0x8fd8ff, 0.5);
        body.add(sep);
        label(tx0, y + 27, 'MEJOR RACHA', half - 8);
        value(tx0, y + 55, `${d.bestStreak}`, '#ffffff', half - 8);
        label(tx0 + half + 10, y + 27, 'RACHA ACTUAL', half - 12);
        value(tx0 + half + 10, y + 55, `${d.streak}`, '#ff9a4a', half - 12);
        return;
      }
      const ring = c.label === 'PARTIDAS GANADAS' && d.played > 0;
      const maxW = cw2 - 76 - (ring ? 74 : 16);
      label(tx0, y + 27, c.label, maxW);
      value(tx0, y + 55, c.value, c.color, maxW);
      if (ring) {
        // % de victorias en un aro (tramos livianos: es un Graphics que se ve mucho rato)
        const pct = d.wins / d.played;
        const rx = x + cw2 - 40;
        const r = 25;
        const rg = scene.add.graphics();
        fillCircleLite(rg.fillStyle(0x07122c, 1), rx, iy, r + 5);
        strokeCircleLite(rg.lineStyle(6, 0x1d3a6e, 1), rx, iy, r);
        if (pct > 0) strokeArcLite(rg.lineStyle(6, 0x3ff07a, 1), rx, iy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, pct));
        body.add(rg);
        body.add(scene.add.text(rx, iy - 4, `${Math.round(pct * 100)}%`, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5));
        body.add(scene.add.text(rx, iy + 11, 'VICTORIAS', { fontFamily: FONT, fontSize: '7px', color: '#c9d8ff' }).setOrigin(0.5));
      }
    });

    if (showLeague) {
      // MARCOS (21-11-2026, usuario): dos juegos, los de LIGA y los de LIGA 2V2, en pestañas de carpeta pegadas al panel
      const fy = top + L.framesY;
      const dia = icon('diamante', left + 38, fy, 26);
      if (dia) body.add(dia);
      else {
        const tg = scene.add.graphics();
        tg.fillStyle(GOLD, 1).fillPoints([{ x: left + 30, y: fy }, { x: left + 37, y: fy - 7 }, { x: left + 44, y: fy }, { x: left + 37, y: fy + 7 }], true);
        body.add(tg);
      }
      body.add(scene.add.text(left + 58, fy, 'MARCO DEL PERFIL', { fontFamily: FONT, fontSize: '23px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0, 0.5).setLetterSpacing(1.5));
      const none = d.frame == null && d.frame2v2 == null;
      body.add(
        arcadeButton(scene, left + pw - 28 - 70, fy, 140, 34, 'SIN MARCO', () => {
          if (!none) commit((st) => equipFrame(st as never, null) as never);
        }, { palette: none ? 'yellow' : 'grey', noShadow: true }),
      );
      const accentOf = (t: FrameSet) => (t === '2v2' ? 0xb06bff : GOLD);
      const acc = accentOf(frameTab);
      const tabTop = fy + L.tabGap;
      const tabH = L.tabH;
      const px0 = left + 24;
      const pW = pw - 48;
      const tabW = pW / 2 + 12;
      const panelY = tabTop + tabH - 4;
      const panelH = L.panelH;
      const unlockedCount = (t: FrameSet) => FRAME_IDS.filter((f) => (t === '2v2' ? frame2v2Unlocked(getPlayer(), f) : frameUnlocked(getPlayer(), f))).length;
      // la pestaña de atrás primero (queda tapada por la activa y el panel)
      const order: FrameSet[] = frameTab === '1v1' ? ['2v2', '1v1'] : ['1v1', '2v2'];
      order.forEach((t) => {
        const on = frameTab === t;
        const i = t === '1v1' ? 0 : 1;
        const x = i === 0 ? px0 : px0 + pW - tabW;
        const y = on ? tabTop : tabTop + 6;
        const h = on ? tabH : tabH - 6;
        const tab = piece(t === '1v1' ? 'tab-liga' : 'tab-2v2', x, y, tabW, h, accentOf(t));
        if (!on) tab.setAlpha(0.55);
        body.add(tab);
        const ic = icon(t === '1v1' ? 'trofeo' : 'personas', x + tabW * 0.24, y + h / 2 + 2, on ? 30 : 26);
        if (ic) body.add(ic.setAlpha(on ? 1 : 0.6));
        const name = scene.add.text(x + tabW * 0.24 + 26, y + h / 2 + 2, t === '1v1' ? 'LIGA' : 'LIGA 2V2', {
          fontFamily: FONT,
          fontSize: on ? '23px' : '19px',
          color: on ? '#ffffff' : '#b9c3e0',
          stroke: '#0a1638',
          strokeThickness: on ? 5 : 3,
        }).setOrigin(0, 0.5).setLetterSpacing(1.5);
        body.add(name);
        body.add(scene.add.text(x + tabW - 40, y + h / 2 + 2, `${unlockedCount(t)}/${FRAME_IDS.length}`, { fontFamily: FONT, fontSize: '16px', color: on ? '#ffffff' : '#9aa6c6', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(1, 0.5));
        if (!on) {
          const hit = scene.add.zone(x + tabW / 2, tabTop + tabH / 2, tabW, tabH).setInteractive({ useHandCursor: true });
          hit.on('pointerup', () => {
            frameTab = t;
            paint();
          });
          body.add(hit);
        }
      });
      // panel de los marcos
      body.add(piece('panel', px0, panelY, pW, panelH, acc));
      const gap = 10;
      const cols = 3;
      const sw = (pW - 28 - gap * (cols - 1)) / cols;
      const sh = L.sh;
      const gridTop = panelY + 18;
      const rowPitch = sh + 28;
      FRAME_IDS.forEach((f, i) => {
        const x = px0 + 14 + (i % cols) * (sw + gap);
        const y = gridTop + Math.floor(i / cols) * rowPitch;
        const unlocked = frameTab === '2v2' ? frame2v2Unlocked(getPlayer(), f) : frameUnlocked(getPlayer(), f);
        const sel = frameTab === '2v2' ? d.frame2v2 === f : d.frame === f && !d.frame2v2;
        const sg = scene.add.graphics({ x, y });
        sg.fillStyle(0x0b1733, 1).fillRect(4, 4, sw - 8, sh - 8);
        body.add(sg);
        if (sel) {
          const glow = scene.add.graphics({ x, y });
          glow.fillStyle(acc, 0.22).fillRect(-6, -6, sw + 12, sh + 12);
          body.addAt(glow, body.getIndex(sg));
        }
        const img = addProfileFrameArt(scene, sw, sh, f, frameTab);
        if (img) body.add(scene.add.container(x, y, [img]));
        else drawProfileFrame(sg, sw, sh, 10, f);
        if (!unlocked) {
          const dk = scene.add.graphics({ x, y });
          dk.fillStyle(0x000000, 0.45).fillRect(2, 2, sw - 4, sh - 4);
          body.add(dk);
        }
        const lbl = scene.add.text(x + sw / 2, y + sh + 13, rankDef(f).name.toUpperCase(), { fontFamily: FONT, fontSize: '13px', color: sel ? '#ffffff' : unlocked ? LEAGUE_STYLE[f].css : '#7f8aa8', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5);
        body.add(lbl);
        if (!unlocked) {
          const lk = icon('candado', x + sw / 2, y + sh / 2, 24);
          if (lk) body.add(lk);
          else {
            const lg = scene.add.graphics({ x: x + sw / 2, y: y + sh / 2 });
            lg.lineStyle(3, 0xb7c2de).beginPath().arc(0, -3, 6, Math.PI, 0).strokePath();
            lg.fillStyle(0xb7c2de).fillRect(-8, -3, 16, 12);
            body.add(lg);
          }
        } else if (sel) {
          const ck = icon('check', x + sw / 2, y + sh / 2, 26);
          body.add(ck ?? scene.add.text(x + sw / 2, y + sh / 2, '✓', { fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5));
        }
        const hit = scene.add.zone(x + sw / 2, y + (sh + 22) / 2, sw + gap, sh + 22).setInteractive({ useHandCursor: true });
        hit.on('pointerup', () => {
          if (!unlocked) return onToast(frameTab === '2v2' ? `Sube a ${rankDef(f).name.toUpperCase()} en la LIGA 2V2 para ganar este marco` : `Llega a ${rankDef(f).name.toUpperCase()} para ganar este marco`);
          if (sel) return;
          commit((st) => (frameTab === '2v2' ? equipFrame2v2(st as never, f) : equipFrame(st as never, f)) as never);
        });
        body.add(hit);
      });
    }

    // COLECCIÓN (destacada, al final): cuántos objetos de la Tienda tiene, con barra
    const cy = top + L.collY;
    const cH = L.collH;
    const cW = pw - 48;
    const cx0 = left + 24;
    const pct = d.total ? d.owned / d.total : 0;
    const art = scene.textures.exists(pieceKey('coleccion'));
    body.add(piece('coleccion', cx0, cy, cW, cH, GOLD));
    // barra: el hueco oscuro del arte va en y 86..130 y x 48.. del archivo (alto 168)
    const kc = cH / PIECE_H.coleccion;
    const bx = cx0 + 50 * kc;
    const bw = cW - 100 * kc;
    const by = cy + (art ? 108 * kc : 78);
    const bh = art ? 30 * kc : 16;
    if (!art) {
      const tr = scene.add.graphics();
      tr.fillStyle(0x110c02, 1).fillRoundedRect(bx, by - bh / 2, bw, bh, bh / 2);
      body.add(tr);
    }
    if (pct > 0) {
      if (scene.textures.exists(pieceKey('barra-relleno'))) {
        const fill = scene.add.image(bx, by, pieceKey('barra-relleno')).setOrigin(0, 0.5).setDisplaySize(bw, bh * 1.5);
        fill.setCrop(0, 0, fill.width * Math.min(1, Math.max(0.04, pct)), fill.height);
        body.add(fill);
      } else {
        const fl = scene.add.graphics();
        fl.fillStyle(GOLD, 1).fillRoundedRect(bx, by - bh / 2, Math.max(bh, bw * pct), bh, bh / 2);
        body.add(fl);
      }
    }
    const crown = icon('corona', cx0 + 46, cy + 36, 40);
    if (crown) body.add(crown);
    body.add(scene.add.text(cx0 + (crown ? 76 : 22), cy + 36, 'COLECCIÓN', { fontFamily: FONT, fontSize: '30px', color: '#ffe680', stroke: '#2a1d04', strokeThickness: 5 }).setOrigin(0, 0.5).setLetterSpacing(2));
    body.add(scene.add.text(cx0 + cW - 26, cy + 36, `${d.owned} / ${d.total}`, { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#2a1d04', strokeThickness: 6 }).setOrigin(1, 0.5));

    // el marco va encima de todo lo de dentro (los adornos sobresalen sobre las tarjetas de los bordes); la X, encima del marco
    if (tall) body.add(tall);
    else body.add(fg);
    if (pimg) body.bringToTop(pimg);
    for (const o of headFront) body.bringToTop(o);
    // (03-12-2026, usuario) solo la X, sin botón
    const xg = scene.add.graphics({ x: closeX, y: closeY });
    const xr = 13;
    xg.lineStyle(13, 0x0a1638, 1).lineBetween(-xr, -xr, xr, xr).lineBetween(-xr, xr, xr, -xr);
    xg.lineStyle(7, 0xffffff, 1).lineBetween(-xr, -xr, xr, xr).lineBetween(-xr, xr, xr, -xr);
    const xHit = scene.add.zone(closeX, closeY, 64, 64).setInteractive({ useHandCursor: true });
    xHit.on('pointerup', close);
    body.add([xg, xHit]);
    // (03-12-2026, usuario) al abrir, la X da una vuelta (como en AMIGOS); solo la primera vez, no al repintar
    if (!xSpun) {
      xSpun = true;
      scene.tweens.add({ targets: xg, angle: 360, delay: 120, duration: 600, ease: 'Cubic.easeOut' });
    }
  };

  const off = onPlayerChange(() => root.active && paint());
  const close = () => {
    off();
    root.destroy();
  };
  dim.once('pointerup', close);
  root.setAlpha(0);
  // el arte del perfil y el retrato se cargan la primera vez (como el RANKING GLOBAL); mientras, nada a la vista
  const portrait = portraitDef(getPlayer().equipped.skin);
  const queued = queueProfileArt(scene.load) + (portrait && !scene.textures.exists(portrait.key) ? (scene.load.image(portrait.key, portrait.file), 1) : 0);
  const show = () => {
    if (!root.active) return;
    paint();
    scene.tweens.add({ targets: root, alpha: 1, duration: 180 });
    // (26-11-2026, usuario) una sola vez, en la guía del perfil del nivel 2
    if (!getPlayer().tutorial?.includes(PROFILE_INFO) && guidedStep(getPlayer().level, getPlayer().tutorial) === 'profile') {
      // (25-11-2026, usuario) al cerrarse el resumen, la mano señala la X
      profileInfo(scene, root, () => {
        if (!root.active) return;
        const f = body.scaleX;
        const hand = tapHint(scene, body.x + closeX * f, body.y + closeY * f, 9600);
        root.once('destroy', () => hand.destroy());
      });
    }
  };
  if (queued) {
    scene.load.once(Phaser.Loader.Events.COMPLETE, show);
    scene.load.start();
  } else show();
  return root;
}

const PROFILE_INFO = GUIDE.profileInfo;
const PROFILE_INFO_MS = 3000;

/** (25-11-2026, usuario) la primera vez que se abre el perfil: explicación breve (se cierra al tocar) */
function profileInfo(scene: Phaser.Scene, root: Phaser.GameObjects.Container, onDone: () => void) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const box = scene.add.container(0, 0);
  const dim = scene.add.rectangle(0, 0, W, H, 0x03091a, 0.72).setOrigin(0).setInteractive();
  const cw = Math.min(460, W - 60);
  const ch = 360;
  const cx = W / 2;
  const cy = H / 2;
  const g = scene.add.graphics();
  g.fillStyle(0x0a1638, 0.98).fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 24);
  g.lineStyle(4, 0xffd23f).strokeRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 24);
  const title = scene.add.text(cx, cy - ch / 2 + 50, 'AQUÍ PODRÁS VER', { fontFamily: FONT, fontSize: '32px', color: '#fff3bb', stroke: '#071332', strokeThickness: 7 }).setOrigin(0.5);
  const items = ['TU NIVEL', 'TUS PARTIDAS', 'TU COLECCIÓN'].map((t, i) =>
    scene.add.text(cx - cw / 2 + 70, cy - ch / 2 + 115 + i * 52, `•  ${t}`, { fontFamily: FONT, fontSize: '28px', color: '#ffffff', stroke: '#071332', strokeThickness: 6 }).setOrigin(0, 0.5).setAlpha(0));
  // (25-11-2026, usuario) se cierra solo a los 3 s: el reloj (como el de BIENVENID@) se vacía
  const hint = clockTimer(scene, cx, cy + ch / 2 - 72, PROFILE_INFO_MS);
  box.add([dim, g, title, ...items, hint]);
  root.add(box);
  items.forEach((t, i) => scene.tweens.add({ targets: t, alpha: 1, x: { from: t.x + 30, to: t.x }, delay: 250 + i * 180, duration: 260, ease: 'Back.easeOut' }));
  let done = false;
  const finish = () => {
    if (done || !box.active) return;
    done = true;
    commit((s) => markTutorialSeen(s, PROFILE_INFO));
    scene.tweens.add({ targets: box, alpha: 0, duration: 200, onComplete: () => { box.destroy(); onDone(); } });
  };
  // La capa sigue siendo interactiva para bloquear la card y el fondo, pero no permite cerrar
  // antes de que termine el reloj: primero hay que leer la explicación completa.
  scene.time.delayedCall(PROFILE_INFO_MS, finish);
}
