import Phaser from 'phaser';
import { spritesIn } from './SmashCinematic';

/**
 * (07-12-2026, usuario) BRILLO DE ESTRELLA (como la estrella de Mario Kart World) cuando el personaje tiene su COMBO listo: el cuerpo se ve
 * blanco y luminoso con un brillo de arcoíris que recorre los colores, un halo suave detrás y destellos. Solo el brillo (sin música ni otro
 * cambio). Sin preFX / postFX (regla de sprites): copias del cuadro actual del sprite, con relleno de color y mezcla aditiva, que siguen su
 * animación cada fotograma. Reloj real (performance.now): sigue aunque una cinemática pause el reloj del partido.
 */
export const STAR_GLOW_MS = 2500;

/**
 * (12-12-2026, usuario: "el aura de estrella se quedó en la cancha todo el partido") registro de TODOS los brillos vivos por escena, para poder
 * cerrarlos aunque quien los creó haya perdido su referencia. MatchScene lo barre al empezar cada punto (stopAllStarPowerGlows).
 */
const LIVE = new WeakMap<Phaser.Scene, Set<() => void>>();
/** Cierra todos los brillos de estrella de la escena (y sus copias, halos y destellos). */
export function stopAllStarPowerGlows(scene: Phaser.Scene) {
  const set = LIVE.get(scene);
  if (!set) return;
  for (const end of [...set]) end();
  set.clear();
}

const rainbow = (h: number, l = 0.62) => Phaser.Display.Color.HSLToColor(((h % 1) + 1) % 1, 1, l).color;
/** (14-12-2026, usuario) METEORO: la misma estrella en ROJO (rojos y naranjas que van y vienen en vez del arcoíris) */
// (14-12-2026, usuario: "un poco más roja") tonos de rojo puro a rojo anaranjado (antes hasta naranja, 0,07) y sin aclarar casi a blanco
const redTone = (h: number, l = 0.62) => Phaser.Display.Color.HSLToColor(0.025 * (0.5 + 0.5 * Math.sin(h * Math.PI * 2)), 1, Math.min(l, 0.6)).color;

/** `look`: "red" = la estrella en rojo y con el DOBLE de destellos (METEORO, salto del golpe final) */
/**
 * 
ampMs (14-12-2026, METEORO): en vez de entrar de golpe, el brillo SUBE de a poco durante ese tiempo (se agacha y va tomando fuerza).
 * (14-12-2026, usuario: "el brillo queda atrás al subir") se dibuja en POST_UPDATE: después de que la escena movió al personaje en ese
 * cuadro (antes, en UPDATE, copiaba la posición del cuadro anterior y en el salto quedaba atrás).
 */
export function starPowerGlow(scene: Phaser.Scene, ch: Phaser.GameObjects.Container, ms = STAR_GLOW_MS, look: 'rainbow' | 'red' = 'rainbow', rampMs = 0, lite = false): () => void {
  const hue = look === 'red' ? redTone : rainbow;
  const red = look === 'red';
  const lit: Phaser.GameObjects.Image[] = [];
  const rim: Phaser.GameObjects.Image[] = [];
  /** (15-12-2026, usuario) METEORO: segundo borde rojo, más ancho y suave (por fuera rojo fuerte; por dentro oscuro) */
  const rim2: Phaser.GameObjects.Image[] = [];
  const glowKey = scene.textures.exists('fx-glow') ? 'fx-glow' : null;
  const halos = [0, 1].map(() =>
    (glowKey ? scene.add.image(0, 0, glowKey) : scene.add.circle(0, 0, 60, 0xffffff, 1)).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setData('starOf', ch),
  );
  const t0 = performance.now();
  let nextSpark = 0;
  let done = false;
  const sparks = new Set<Phaser.GameObjects.Star>();
  const end = () => {
    if (done) return;
    done = true;
    scene.events.off('postupdate', tick);
    LIVE.get(scene)?.delete(end);
    for (const o of [...lit, ...rim, ...rim2, ...halos, ...sparks]) if (o.active) o.destroy();
    sparks.clear();
  };
  if (!LIVE.has(scene)) LIVE.set(scene, new Set());
  LIVE.get(scene)!.add(end);
  /** copia el sprite `o` (cuadro, ancla, volteo y transformación de mundo) en `img`, escalado `grow` */
  // (14-12-2026, usuario: "el aura de estrella no cuadra, queda más abajo" en EN ACCIÓN) si la copia vive dentro de un contenedor con escala y
  // posición (el escenario de la demostración), la transformación de MUNDO del sprite se pasa a la del contenedor (antes se aplicaba dos veces)
  const tmpInv = new Phaser.GameObjects.Components.TransformMatrix();
  const tmpLocal = new Phaser.GameObjects.Components.TransformMatrix();
  const copy = (img: Phaser.GameObjects.Image, o: Phaser.GameObjects.Sprite, grow: number) => {
    let m = o.getWorldTransformMatrix();
    const pc = img.parentContainer;
    if (pc) {
      tmpInv.copyFrom(pc.getWorldTransformMatrix()).invert();
      tmpLocal.copyFrom(tmpInv).multiply(m);
      m = tmpLocal;
    }
    const sy = Math.hypot(m.c, m.d);
    const rot = Math.atan2(-m.c, m.d);
    const cos = Math.cos(rot);
    const sx = Math.abs(cos) > 1e-3 ? m.a / cos : m.b / Math.sin(rot);
    img.setTexture(o.texture.key, o.frame.name).setOrigin(o.originX, o.originY).setPosition(m.tx, m.ty)
      .setScale(Math.abs(sx) * grow, sy * grow).setRotation(rot).setFlipX(o.flipX !== sx < 0);
  };
  // si algo falla en un cuadro, el brillo se cierra (antes la escucha quedaba viva y las copias congeladas en la cancha)
  const tick = () => {
    try {
      frame();
    } catch {
      end();
    }
  };
  const frame = () => {
    const now = performance.now();
    const p = (now - t0) / ms;
    if (p >= 1 || !ch.active || !ch.visible) return end();
    // entra rápido y se apaga en el último 20 %; respira un poco
    const fade = (rampMs > 0 ? Math.min(1, (now - t0) / rampMs) : Math.min(1, p * 8)) * (p > 0.8 ? (1 - p) / 0.2 : 1);
    const breath = 0.85 + 0.15 * Math.sin(now / 70);
    const h0 = (now / 900) % 1; // el arcoíris recorre los colores (~1 vuelta por segundo)
    // (15-12-2026) solo los sprites del CUERPO: los efectos aditivos que vivan dentro del personaje (hojas sobre negro) no se copian; con la copia
    // oscura (mezcla normal) del METEORO su fondo negro se vería como un cuadro
    const parts = spritesIn(ch).filter((s) => s.visible && s.frame && s.blendMode !== Phaser.BlendModes.ADD);
    let cx = ch.x;
    let cy = ch.y;
    let H = 70;
    parts.forEach((o, i) => {
      // (09-12-2026, log: "Cannot read properties of undefined (reading 'sys')" en setTexture) si otra cosa destruyó la copia (limpieza de la escena), se crea otra
      // (14-12-2026) marcadas con su personaje (starOf): el COMBO dividido las oculta del panel de arriba junto con él
      if (!rim[i]?.active) rim[i] = scene.add.image(0, 0, o.texture.key).setBlendMode(Phaser.BlendModes.ADD).setData('starOf', ch);
      // (15-12-2026, usuario) METEORO: el cuerpo se OSCURECE (mezcla normal, semitransparente: el personaje se sigue viendo) y el borde es rojo fuerte
      if (!lit[i]?.active) lit[i] = scene.add.image(0, 0, o.texture.key).setBlendMode(red ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD).setData('starOf', ch);
      if (red && !rim2[i]?.active) rim2[i] = scene.add.image(0, 0, o.texture.key).setBlendMode(Phaser.BlendModes.ADD).setData('starOf', ch);
      const r = rim[i];
      const l = lit[i];
      copy(r, o, red && lite ? 1.05 : 1.08); // (17-12-2026) `lite`: borde más fino
      copy(l, o, 1);
      // aro exterior de arcoíris (colores distintos en cada esquina, cambiando) y cuerpo casi blanco con un velo de color
      r.setTintFill(hue(h0), hue(h0 + 0.25), hue(h0 + 0.5), hue(h0 + 0.75)).setAlpha(0.95 * fade * breath).setDepth(ch.depth - 0.4).setVisible(true);
      // (rojo: el cuerpo se tiñe ROJO, no casi blanco)
      if (red) {
        // por dentro OSCURO (negro rojizo, un poco opaco); por fuera dos bordes rojos fuertes
        // (17-12-2026, usuario: "que se vea el personaje más, se tapa mucho con el aura") `lite` (el APOCALIPSIS hasta su golpe final): casi sin velo oscuro
        // sobre el cuerpo (0,55 -> 0,16) y los bordes rojos más finos y suaves
        l.setTintFill(0x140000, 0x0a0000, 0x0a0000, 0x1e0202).setAlpha((lite ? 0.16 : 0.55) * fade).setDepth(ch.depth + 0.3).setVisible(true);
        r.setTintFill(0xff1a0a, 0xff2a12, 0xff1a0a, 0xff3a1a).setAlpha((lite ? 0.8 : 1) * fade * breath);
        const r2 = rim2[i];
        copy(r2, o, lite ? 1.1 : 1.16);
        r2.setTintFill(0xd00000, 0xff1208, 0xd00000, 0xff1208).setAlpha((lite ? 0.3 : 0.6) * fade * breath).setDepth(ch.depth - 0.45).setVisible(true);
      }
      else l.setTintFill(0xffffff, hue(h0 + 0.15, 0.88), hue(h0 + 0.6, 0.88), 0xffffff).setAlpha(0.9 * fade * breath).setDepth(ch.depth + 0.3).setVisible(true);
      if (i === 0) {
        // (en las coordenadas de la copia: dentro de un contenedor, getBounds daría las de mundo)
        H = Math.max(40, l.displayHeight);
        cx = l.x + (0.5 - l.originX) * l.displayWidth * (l.flipX ? -1 : 1);
        cy = l.y + (0.5 - l.originY) * l.displayHeight;
      }
    });
    for (let i = parts.length; i < lit.length; i++) {
      if (lit[i]?.active) lit[i].setVisible(false);
      if (rim[i]?.active) rim[i].setVisible(false);
      if (rim2[i]?.active) rim2[i].setVisible(false);
    }
    // halo suave detrás del cuerpo (dos capas de colores que giran)
    halos.forEach((o, i) => {
      if (!o.active) return;
      // (14-12-2026, usuario: "quita esos 2 círculos") en ROJO sin los halos de detrás (se veían como dos círculos)
      if (red) return void o.setVisible(false);
      const size = H * (i ? 1.9 : 1.4) * (1 + 0.06 * Math.sin(now / 110 + i));
      if (o instanceof Phaser.GameObjects.Image) o.setDisplaySize(size * 0.8, size);
      else (o as Phaser.GameObjects.Arc).setRadius(size / 2);
      o.setPosition(cx, cy).setDepth(ch.depth - 0.6).setAlpha((i ? 0.5 : 0.75) * fade);
      (o as Phaser.GameObjects.Image).setTint?.(hue(h0 + i * 0.5, 0.7));
      if (o instanceof Phaser.GameObjects.Arc) o.setFillStyle(hue(h0 + i * 0.5, 0.7), 1);
    });
    // destellos de colores que saltan del cuerpo
    if (now >= nextSpark && fade > 0.2) {
      nextSpark = now + (red ? 45 : 70); // (14-12-2026, rendimiento) rojo: 2 cada 45 ms (antes cada 30)
      for (let n = 0; n < (red ? 2 : 1); n++) {
      const sz = Phaser.Math.FloatBetween(4, 9) * (H / 90) * (red ? 1.3 : 1);
      const st = scene.add.star(cx + Phaser.Math.FloatBetween(-0.4, 0.4) * H, cy + Phaser.Math.FloatBetween(-0.5, 0.5) * H, 4, sz * 0.35, sz, hue(h0 + Math.random(), 0.78), 1)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(ch.depth + 0.5).setData('starOf', ch);
      sparks.add(st);
      const dy = -Phaser.Math.FloatBetween(18, 40) * (H / 90);
      const t1 = performance.now();
      const life = Phaser.Math.Between(380, 620);
      const fly = () => {
        const q = (performance.now() - t1) / life;
        if (q >= 1 || !st.active) {
          scene.events.off('postupdate', fly);
          sparks.delete(st);
          if (st.active) st.destroy();
          return;
        }
        st.setY(st.y + dy / 30).setAngle(q * 180).setAlpha(1 - q).setScale(1 - q * 0.5);
      };
      scene.events.on('postupdate', fly);
      scene.events.once('shutdown', () => scene.events.off('postupdate', fly));
      }
    }
  };
  scene.events.on('postupdate', tick);
  scene.events.once('shutdown', end);
  tick();
  return end;
}

/**
 * (17-12-2026, usuario) AURA DE ESTRELLA DELGADA para el personaje del MENÚ al recibir MAESTRÍA: el mismo borde de arcoíris del COMBO, pero solo
 * un contorno fino alrededor del retrato (sin el cuerpo blanco ni los halos grandes): el personaje se sigue viendo. El contorno son 8 copias
 * del retrato desplazadas `px` hacia los lados, detrás de él, en ADD; así el grosor es el mismo en toda la silueta. Sin preFX / postFX.
 * Devuelve la función que lo cierra (se cierra solo a los `ms`).
 */
export function starPowerRim(scene: Phaser.Scene, src: Phaser.GameObjects.Image, ms = 1900, px = 3.5): () => void {
  const N = 8;
  const copies = Array.from({ length: N }, () =>
    scene.add.image(src.x, src.y, src.texture.key, src.frame.name).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0),
  );
  const t0 = performance.now();
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    scene.events.off('postupdate', tick);
    for (const c of copies) if (c.active) c.destroy();
  };
  const tick = () => {
    if (!src.active) return end();
    const now = performance.now();
    const p = (now - t0) / ms;
    if (p >= 1) return end();
    // entra rápido, respira y se apaga en el último 30 %
    const fade = Math.min(1, p * 8) * (p > 0.7 ? (1 - p) / 0.3 : 1);
    const breath = 0.85 + 0.15 * Math.sin(now / 70);
    const h0 = (now / 700) % 1; // el arcoíris recorre los colores
    copies.forEach((c, i) => {
      if (!c.active) return;
      const a = (i / N) * Math.PI * 2;
      c.setTexture(src.texture.key, src.frame.name).setOrigin(src.originX, src.originY)
        .setPosition(src.x + Math.cos(a) * px, src.y + Math.sin(a) * px).setScale(src.scaleX, src.scaleY).setAngle(src.angle).setFlipX(src.flipX)
        .setTintFill(rainbow(h0 + i / N, 0.6)).setAlpha(0.9 * fade * breath).setDepth(src.depth - 0.01).setVisible(src.visible);
    });
  };
  scene.events.on('postupdate', tick);
  scene.events.once('shutdown', end);
  tick();
  return end;
}
