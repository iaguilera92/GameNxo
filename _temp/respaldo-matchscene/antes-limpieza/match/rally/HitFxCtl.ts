/**
 * TEMA: efectos de los golpes: chispas e impactos (hitFx, hitFxAt, fxBoostAt, bounceFx, dustFx), FUERZA (strengthChargeFx,
 *       strengthBallAhead, strengthFollow, strengthHitFx), EFECTO (spinHitFx), líneas de velocidad, SMASH (smashHitImpact,
 *       simpleSmashImpact), saque potente (powerServeFx) y el destello del golpe perfecto (perfectFx). Movido tal cual desde MatchScene.ts (paso 14).
 * NO HACE: decidir el golpe (HitsCtl.ts), los efectos de los poderes (fx/ y powers/).
 * ESTADO PROPIO (private): ninguno.
 * ESCRIBE COMPARTIDO: solo dibujo y sonido (objetos de efectos de la escena).
 * LEE: m.ball, m.player, m.bot.
 * ETAPA del cuadro: por golpe / bote (lo llaman HitsCtl, PointsCtl, bot y red). CICLO: ninguno.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, NET_X } from '../../../config';
import { NEON } from '../../../ui/ServeButton';
import { TIER_TRAIL, playChargePerfectImpact, playImpact, playPowerServeFx, playServeImpact, serveSpeedStrips, tierOf } from '../../../fx/shotFx';
import { getPlayer } from '../../../domain/playerStore';
import { passiveOf } from '../../../domain/characterPassives';
import { project } from '../../../view/projection';
import { smashBounceImpactFx, smashStrikeFx } from '../../../fx/smashElementFx';
import { isSmashPower } from '../../../domain/smashPowers';
import { playUltiFile, specialUltiSound, hitLookOf, type FxElement } from '../../../fx/InfernoFx';
import { racketSwingFx } from '../../../fx/racketSwingFx';
import { bounceImpactFx, defensiveImpactFx, specialImpactFx, ultiImpactFx } from '../../../fx/ImpactFx';
import { stopMotion } from '../../../logic/PlayerMotion';
import * as defFx from '../../../fx/defensiveFx';
import { SFX_SEEK } from '../../../fx/sfx';
import { shapeRing, shapeStar } from '../../../fx/shapeTex';
import { SNAP_VIS_MIN_MS, SNAP_VIS_MAX_MS, LAT_C, P_X, B_X, rand, clamp, DEF_FX_LIFT, STRENGTH_COMBO } from '../constants';
import { type Actor } from '../types';
import { HALF_W } from '../lane';

export class HitFxCtl {
  constructor(private readonly m: MatchScene) {}

  /** Efecto del saque perfecto: anillo azul neón y texto (dorado y más fuerte si es DIRECTO). */
  perfectFx(bx: number, by: number, bz: number, direct = false, bigSpin = false, red = true) {
    const up = this.m.serveFlow.srvActor().x < NET_X;
    if (direct) {
      const p = project(bx, by, bz);
      serveSpeedStrips(this.m, p.sx, p.sy, p.s, up, [0xffd23f, NEON], 3500);
      this.m.ball.setImpactTrail(1, 0xffd23f);
      this.m.cameras.main.flash(110, 255, 220, 120);
      this.m.cameras.main.shake(120, 0.006);
      // (27-11-2026, usuario) el texto, en la T de quien saca y hacia su lado (antes en lo alto del saque: a media pantalla)
      const srv = this.m.serveFlow.srvActor();
      const mine = srv.x < NET_X;
      const tx = mine ? NET_X - (NET_X - COURT.left) * 0.538 : NET_X + (COURT.right - NET_X) * 0.538;
      const ty = LAT_C + Math.sign(srv.y - LAT_C || 1) * HALF_W * 0.3;
      const tp = project(tx, ty, 0);
      this.m.popText(tp.sx, tp.sy - 20, '¡SAQUE DIRECTO!', '#ffd23f', 38);
      return;
    }
    // (cambio 824, usuario) el saque del RIVAL solo con su hoja saque-impacto (hitFx): sin el anillo cian dibujado por código encima
    if (this.m.server !== 'player') return;
    const p = project(bx, by, bz);
    serveSpeedStrips(this.m, p.sx, p.sy, p.s, up, [NEON, 0xffffff], 3500);
    if (this.m.server !== 'player' || this.m.tut.comboLesson() || !red) return; // el rival solo muestra el anillo // (02-12-2026) nivel 9, P1: sin texto // (09-12-2026) sin aviso rojo: solo el anillo
    this.m.cameras.main.flash(100, 120, 230, 255);
    this.m.popText(p.sx, p.sy - 50, bigSpin ? '¡SUPER EFECTO!' : '¡SAQUE PERFECTO!', '#7ff0ff', 38);
  }

  /**
   * (20-11-2026, usuario) Impacto del REMATE normal (no SMASH!): destello blanco, anillo que se abre y rayos cortos desde la pelota.
   */
  /**
   * (02-12-2026, usuario) COMBO de FUERZA, durante la pausa: líneas de velocidad de cómic alrededor de la pantalla, CHISPAS y HUMO en los pies (el
   * humo va hacia ATRÁS, hacia su fondo) y un temblor leve. Sin los óvalos rojos de antes (usuario: "quítale esos 2 círculos rojos"). Devuelve la limpieza.
   */
  strengthChargeFx(a: Actor, ms: number) {
    const col = 0xff4d5e;
    const f = project(a.x, a.y);
    const head = this.m.headPos(a);
    const h = Math.max(60, f.sy - head.y);
    const depth = f.sy + 6040;
    // hacia atrás en pantalla (hacia su fondo): el jugador mira a la red (+x), el rival a -x
    const back = project(a.x - a.dir * 60, a.y);
    const bx = (back.sx - f.sx) / 60;
    const by = (back.sy - f.sy) / 60;
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    // (02-12-2026, usuario: "el borde rojo no me gustó; algo así alrededor de la pantalla") LÍNEAS DE VELOCIDAD de cómic: cuñas desde los
    // bordes hacia el centro, tramas de puntos en las esquinas y rayitos; se redibujan cada 80 ms (parpadean con energía)
    const edge = this.m.add.graphics().setScrollFactor(0).setDepth(5500);
    const drawLines = () => this.drawSpeedLines(edge, W, H);
    drawLines();
    const flicker = this.m.time.addEvent({ delay: 80, loop: true, callback: drawLines });
    // chispas en los pies: saltan hacia arriba y a los lados
    const sparks = this.m.time.addEvent({
      delay: 40,
      loop: true,
      callback: () => {
        for (let i = 0; i < 2; i++) {
          const p = this.m.add.circle(f.sx + rand(-h * 0.22, h * 0.22), f.sy - rand(0, 6), rand(1.5, 3), Phaser.Math.RND.pick([0xffffff, 0xffd23f, 0xff9a3a, col]), 1)
            .setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD).setData('starOf', a.ch); // (14-12-2026) fuera del panel de arriba del COMBO dividido
          this.m.tweens.add({ targets: p, x: p.x + rand(-h * 0.35, h * 0.35), y: p.y - rand(h * 0.15, h * 0.45), alpha: 0, scale: 0.3, duration: rand(220, 380), ease: 'Quad.easeOut', onComplete: () => p.destroy() });
        }
      },
    });
    // humo en los pies que se va hacia ATRÁS (gris, se agranda y se desvanece)
    const smoke = this.m.time.addEvent({
      delay: 70,
      loop: true,
      callback: () => {
        const r = rand(7, 12) * (h / 120);
        const q = this.m.add.circle(f.sx + rand(-h * 0.18, h * 0.18), f.sy - rand(0, 8), r, Phaser.Math.RND.pick([0xb9b2ad, 0xd8d2cc, 0x8e8782]), 0.55).setDepth(depth).setData('starOf', a.ch);
        const dist = rand(50, 90) * (h / 120);
        this.m.tweens.add({ targets: q, x: q.x + bx * dist + rand(-8, 8), y: q.y + by * dist - rand(4, 14), scale: rand(2, 2.8), alpha: 0, duration: rand(520, 760), ease: 'Sine.easeOut', onComplete: () => q.destroy() });
      },
    });
    this.dustFx(a.x, a.y);
    this.m.cameras.main.shake(ms, 0.0022);
    return () => {
      this.m.cameras.main.shakeEffect.reset(); // (usuario: la pantalla debe parar de temblar luego de golpear)
      sparks.remove();
      smoke.remove();
      flicker.remove();
      this.m.tweens.killTweensOf(edge);
      edge.destroy();
    };
  }
  /**
   * (02-12-2026, usuario: "la pelota no llegue al personaje, que quede un poco más adelante: al golpear avanza para pegarle") en la pausa de FUERZA la
   * pelota se queda STRENGTH_COMBO.step por delante (se lleva hacia atrás por su trayectoria); al golpear, el personaje da el paso hasta ella
   */
  strengthBallAhead(a: Actor) {
    const s = this.m.ball.s;
    if (a.dir * s.vx >= -1) return;
    const t = Math.min(0.4, STRENGTH_COMBO.step / Math.abs(s.vx));
    s.x -= s.vx * t;
    s.y -= s.vy * t;
    s.z = Math.max(18, s.z - s.vz * t);
    this.m.ball.render(0);
  }
  /**
   * (02-12-2026, usuario: "con el frame 5 y 6 que avance y mantenga 1 s el frame 7 mientras avanza la pelota") COMBO de FUERZA: tras el contacto
   * da un paso hacia la red (cuadros 5-6) y se queda STRENGTH_COMBO.holdMs en el cuadro 7 (índice 6), quieto
   */
  strengthFollow(a: Actor, fxDelay: number) {
    a.ch.holdFollowThrough(STRENGTH_COMBO.holdFrame, STRENGTH_COMBO.holdMs);
    const lock = (fxDelay + STRENGTH_COMBO.stepMs + STRENGTH_COMBO.holdMs) / 1000;
    a.stun = Math.max(a.stun, lock);
    a.softUntil = Math.max(a.softUntil ?? 0, this.m.time.now + lock * 1000 + 300); // sin estrellas de mareo
    if (a === this.m.player) stopMotion(this.m.motion);
    const to = a.dir > 0 ? clamp(a.x + STRENGTH_COMBO.step, P_X[0], P_X[1]) : clamp(a.x - STRENGTH_COMBO.step, B_X[0], B_X[1]);
    // (02-12-2026, usuario) el paso es HACIA la pelota (que quedó por delante): empieza con el golpe y llega en su contacto
    this.m.tweens.add({ targets: a, x: to, duration: Math.max(140, fxDelay + 60), ease: 'Quad.easeOut' });
    this.dustFx(a.x, a.y);
    this.m.time.delayedCall(fxDelay + STRENGTH_COMBO.stepMs + STRENGTH_COMBO.holdMs, () => {
      if (a.stun > 0 && a.stun <= 0.3) a.stun = 0;
    });
  }

  /**
   * (02-12-2026, usuario) líneas de velocidad estilo cómic (manga) alrededor de la pantalla: el centro queda libre (óvalo), cuñas oscuras finas
   * que apuntan al centro (algunas rojas), tramas de puntos en las esquinas y rayitos en zigzag cerca de los bordes. Aleatorio en cada dibujo.
   */
  drawSpeedLines(g: Phaser.GameObjects.Graphics, W: number, H: number) {
    g.clear();
    const cx = W / 2;
    const cy = H / 2;
    const rx = W * 0.36;
    const ry = H * 0.33;
    const far = Math.hypot(W, H);
    const dark = 0x14080c;
    // cuñas
    for (let i = 0; i < 54; i++) {
      const a = (i / 54) * Math.PI * 2 + rand(-0.05, 0.05);
      const c = Math.cos(a), s = Math.sin(a);
      const tipK = rand(1.0, 1.5);
      const tx = cx + c * rx * tipK, ty = cy + s * ry * tipK;
      const w = rand(3, 16) * (i % 5 === 0 ? 2 : 1);
      const bx = cx + c * far, by = cy + s * far;
      const red = i % 7 === 3;
      g.fillStyle(red ? 0xff3a4a : dark, red ? 0.75 : 0.85);
      g.fillTriangle(tx, ty, bx - s * w, by + c * w, bx + s * w, by - c * w);
    }
    // tramas de puntos (dos esquinas opuestas, al azar)
    const corners = Math.random() < 0.5 ? [[0, H], [W, 0]] : [[0, 0], [W, H]];
    for (const [ox, oy] of corners) {
      const span = Math.min(W, H) * 0.42;
      for (let dx = 0; dx < span; dx += 12) {
        for (let dy = 0; dy < span; dy += 12) {
          const k = 1 - Math.hypot(dx, dy) / span;
          if (k <= 0) continue;
          const px = ox === 0 ? dx : W - dx;
          const py = oy === 0 ? dy : H - dy;
          g.fillStyle(dark, 0.6).fillCircle(px + ((dy / 12) % 2) * 6 * (ox === 0 ? 1 : -1), py, 4.6 * k);
        }
      }
    }
    // rayitos en zigzag cerca de los bordes, apuntando al centro
    for (let i = 0; i < 7; i++) {
      const a = rand(0, Math.PI * 2);
      const c = Math.cos(a), s = Math.sin(a);
      const r0 = rand(1.25, 1.55);
      const x0 = cx + c * rx * r0, y0 = cy + s * ry * r0;
      const len = rand(26, 46);
      const nx = -s, ny = c;
      const pts: Phaser.Math.Vector2[] = [];
      for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        const off = (k % 2 ? 1 : -1) * 6;
        pts.push(new Phaser.Math.Vector2(x0 - c * len * t + nx * off, y0 - s * len * t + ny * off));
      }
      g.lineStyle(4, dark, 0.85).strokePoints(pts);
      g.lineStyle(1.5, 0xff6a5a, 0.9).strokePoints(pts);
    }
  }

  /** (02-12-2026, usuario) COMBO de EFECTO: impacto de la raqueta en la pelota (destello, ondas verdes que giran y chispas en espiral) */
  spinHitFx(x: number, y: number, z: number) {
    const col = passiveOf(getPlayer().equipped.skin)?.color ?? 0x5be37a;
    this.smashHitImpact(x, y, z, 11200);
    const p = project(x, y, z);
    const s = p.s;
    const ring = this.m.add.circle(p.sx, p.sy, 16 * s, col, 0).setStrokeStyle(6 * s, col, 1).setDepth(11201).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: ring, scale: 4.2, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2;
      const q = this.m.add.circle(p.sx, p.sy, rand(2, 4) * s, i % 2 ? 0xffffff : col, 1).setDepth(11202).setBlendMode(Phaser.BlendModes.ADD);
      const st = { k: 0 };
      this.m.tweens.add({
        targets: st,
        k: 1,
        duration: rand(360, 520),
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          const a = a0 + st.k * 2.4; // espiral
          const r = st.k * 70 * s;
          q.setPosition(p.sx + Math.cos(a) * r, p.sy + Math.sin(a) * r * 0.7).setAlpha(1 - st.k);
        },
        onComplete: () => q.destroy(),
      });
    }
    this.m.cameras.main.shake(120, 0.006);
  }

  /** (02-12-2026, usuario: "al darle le pega duro") COMBO de FUERZA al golpear: destello, ondas rojas, escombros, temblor fuerte y destello de pantalla */
  strengthHitFx(x: number, y: number, z: number, vibratePlayer = true) {
    this.smashHitImpact(x, y, z, 11200);
    const p = project(x, y, z);
    const s = p.s;
    for (const [d, w] of [[0, 9], [90, 6]] as const) {
      const ring = this.m.add.circle(p.sx, p.sy, 18 * s, 0xff4d5e, 0).setStrokeStyle(w * s, 0xff4d5e, 1).setDepth(11201).setBlendMode(Phaser.BlendModes.ADD);
      this.m.tweens.add({ targets: ring, scale: 5.5, alpha: 0, delay: d, duration: 460, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    }
    for (let i = 0; i < 22; i++) {
      const ang = rand(0, Math.PI * 2);
      const q = this.m.add.circle(p.sx, p.sy, rand(2, 5) * s, Phaser.Math.RND.pick([0xff4d5e, 0xff9a3a, 0xffffff]), 1).setDepth(11202).setBlendMode(Phaser.BlendModes.ADD);
      const dist = rand(40, 110) * s;
      this.m.tweens.add({ targets: q, x: p.sx + Math.cos(ang) * dist, y: p.sy + Math.sin(ang) * dist, alpha: 0, scale: 0.3, duration: rand(300, 520), ease: 'Cubic.easeOut', onComplete: () => q.destroy() });
    }
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    const flash = this.m.add.rectangle(W / 2, H / 2, W, H, 0xff6a5a, 0.28).setScrollFactor(0).setDepth(5500).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
    this.m.cameras.main.shake(200, 0.013);
    if (vibratePlayer) navigator.vibrate?.([50, 30, 90]);
  }

  /**
   * (08-12-2026, usuario) SMASH SIMPLE (remate sin el SUPER SMASH!): el sprite del saque (`up` = la pelota va hacia arriba de la pantalla: el
   * tuyo). Sin la hoja, el impacto de siempre (smashHitImpact).
   */
  simpleSmashImpact(x: number, y: number, z: number, up: boolean) {
    const p = project(x, y, z);
    if (!playServeImpact(this.m, p.sx, p.sy, 0.9, p.s, up)) this.smashHitImpact(x, y, z);
  }

  /** (08-12-2026, usuario) SAQUE EXACTO (aviso rojo): partículas sobre el sprite del saque (fx/shotFx.ts playPowerServeFx). */
  powerServeFx(x: number, y: number, z: number, up: boolean) {
    const p = project(x, y, z);
    playPowerServeFx(this.m, p.sx, p.sy, p.s, up, 3601 + this.fxBoostAt(x));
    if (up) this.m.cameras.main.shake(90, 0.004);
  }

  smashHitImpact(x: number, y: number, z: number, depth = 3500) {
    const p = project(x, y, z);
    const s = p.s;
    const flash = this.m.add.circle(p.sx, p.sy, 22 * s, 0xffffff, 0.95).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: flash, scale: 2.2, alpha: 0, duration: 180, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
    const ring = this.m.add.circle(p.sx, p.sy, 14 * s, 0xffffff, 0).setStrokeStyle(5 * s, 0xfff2c0, 0.95).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: ring, scale: 3.6, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    const g = this.m.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    const rays = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * Math.PI * 2 + rand(-0.2, 0.2), l: rand(26, 40) * s }));
    const st = { k: 0 };
    this.m.tweens.add({
      targets: st,
      k: 1,
      duration: 220,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        g.clear();
        for (const r of rays) {
          const r0 = 12 * s + r.l * st.k * 0.6;
          const r1 = 12 * s + r.l * (0.4 + st.k);
          g.lineStyle(3.5 * s * (1 - st.k) + 0.5, 0xffffff, 1 - st.k);
          g.lineBetween(p.sx + Math.cos(r.a) * r0, p.sy + Math.sin(r.a) * r0, p.sx + Math.cos(r.a) * r1, p.sy + Math.sin(r.a) * r1);
        }
      },
      onComplete: () => g.destroy(),
    });
  }

  /**
   * Efecto de golpe sincronizado con el frame de impacto de la raqueta. La física ya se aplicó;
   * el destello, las partículas y la estela salen cuando la raqueta "toca" la pelota (en el punto de contacto).
   */
  hitFxAt(delayMs: number, bx: number, by: number, bz: number, power: boolean, level = 0.15, silent = false, el?: FxElement, snd?: string, chargePerfect = false) {
    this.m.hitDbg?.hit(delayMs, bx, by, bz, this.m.ball.s.vx); // (diagnóstico dev.hitDebug)
    // (25-11-2026, P5) el que saltó a la pelota en ESTE frame llega con el dibujo justo en el frame de impacto de su raqueta
    for (const a of this.m.everyone()) {
      const v = a?.snapVis;
      if (v && v.t0 === this.m.time.now) v.ms = clamp(delayMs, SNAP_VIS_MIN_MS, SNAP_VIS_MAX_MS);
    }
    this.m.ball.holdVisual(delayMs, bx, by, bz); // (03-12-2026) sin ancla a la raqueta: la pelota no se corre de su camino
    if (delayMs <= 0) this.hitFx(bx, by, bz, power, level, silent, el, snd, chargePerfect);
    else this.m.time.delayedCall(delayMs, () => this.hitFx(bx, by, bz, power, level, silent, el, snd, chargePerfect));
  }

  // ---------------------------------------------------------------- efectos
  /**
   * Efecto del golpe sobre la pelota. `level` es la potencia real (0..1) y elige el tramo
   * (suave / medio / fuerte / máximo) del destello, las ondas y la estela. Con SMASH sale el fuego de siempre; con
   * INFERNO (`el`), el anillo, las chispas y el destello van con los colores de su poder (INFERNO_LOOK).
   */
  /** (cambio 825) profundidad extra del impacto: la de quien golpea en ese lado de la red (depthBoost 6000 = sobre el oscurecido del tutorial) */
  fxBoostAt(bx: number): number {
    const side = bx < NET_X ? [this.m.player, this.m.ally] : [this.m.bot, ...this.m.rivalActors];
    return Math.max(0, ...side.map((a) => a?.depthBoost ?? 0));
  }

  hitFx(bx: number, by: number, bz: number, power: boolean, level = 0.15, silent = false, el?: FxElement, snd?: string, chargePerfect = false) {
    // (cambio 825, usuario) en el tutorial el impacto va a la altura de QUIEN GOLPEA: iluminado (sobre el oscurecido) si él lo está, opacado si no
    const boost = this.fxBoostAt(bx);
    if (!power && this.m.time.now < this.m.defensiveFxUntil) {
      this.m.defensiveFxUntil = 0;
      const dp = project(bx, by, bz);
      // (cambio 878, usuario) el centro del impacto en la RAQUETA (frame del golpe), no en el centro del personaje: se sube DEF_FX_LIFT
      // (en pantalla, con la perspectiva: el del rival, lejos, sube menos)
      const lift = DEF_FX_LIFT * (dp.s / 1.45);
      defensiveImpactFx(this.m, dp.sx, dp.sy - lift, dp.s, 11250 + boost); // (defensivo-impact) golpe del DEFENSIVO
    }
    const ulti = power && silent; // (ulti-impact) la ULTI llega con silent (su sonido va aparte); se mira antes de que el DRAGÓN lo cambie
    // (20-11-2026, usuario) golpe del ESPECIAL DRAGÓN (legendaria): ulti-fuego recortado como en la ULTI (usuario, bot y rival online)
    // (10-12-2026, usuario) LAVA suena igual que DRAGÓN (ulti-fuego) y KRAKEN con el de la ULTI de hielo (ulti-hielo)
    const ultiSnd = power ? specialUltiSound(el) : '';
    if (!silent && !snd && ultiSnd && playUltiFile(this.m, ultiSnd)) silent = true;
    if (!silent) {
      // (18-11-2026, usuario) golpe del ESPECIAL de SOMBRA o de LUZ: especial-sombra-luz (la ULTI llega silenciosa: no entra aquí)
      const own = snd ?? (power && (el === 'shadow' || el === 'light') ? 'especial-sombra-luz' : undefined);
      const fallback = power ? 'especial' : 'golpe-fuerte';
      const key = own && this.m.cache.audio.exists(own) ? own : fallback;
      if (this.m.cache.audio.exists(key)) this.m.sound.play(key, { volume: power ? 1 : 0.75, seek: SFX_SEEK[key] ?? 0 }); // sin el silencio inicial del archivo
    }
    const p = project(bx, by, bz);
    const x = p.sx;
    const y = p.sy;
    if (chargePerfect && !power) playChargePerfectImpact(this.m, x, y, p.s, 3502 + boost);
    if (!power) racketSwingFx(this.m, x, y, p.s, bx < NET_X ? 1 : -1, 3500 + boost);
    if (power) {
      if (isSmashPower(el) && smashStrikeFx(this.m, el, x, y, p.s, 3500 + boost)) {
        this.m.cameras.main.shake(90, 0.005);
        return;
      }
      const C = hitLookOf(el);
      // (ulti-impact) la ULTI: su propio sprite, más grande, con más temblor y destello
      if (ulti && ultiImpactFx(this.m, el, x, y, p.s, 3502 + boost)) {
        this.m.cameras.main.shake(260, 0.02);
        this.m.cameras.main.flash(180, C.flash[0], C.flash[1], C.flash[2]);
        return;
      }
      // (especial-impact) sprite del color del poder; sin la hoja, el aro y las estrellas de siempre
      if (specialImpactFx(this.m, el, x, y, p.s, 3501 + boost)) {
        this.m.cameras.main.shake(160, 0.012);
        this.m.cameras.main.flash(120, C.flash[0], C.flash[1], C.flash[2]);
        return;
      }
      // (02-12-2026, rendimiento) aro y estrellas cacheados (imágenes) en vez de formas nuevas en cada golpe con poder
      const ring = shapeRing(this.m, x, y, 14, 8, C.ring).setDepth(3500 + boost);
      this.m.tweens.add({ targets: ring, scale: ring.scale * 4, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = rand(30, 90);
        const st = shapeStar(this.m, x, y, 4, 3, 8, C.star).setDepth(3500 + boost);
        this.m.tweens.add({ targets: st, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, angle: 180, duration: 320, onComplete: () => st.destroy() });
      }
      this.m.cameras.main.shake(160, 0.012);
      this.m.cameras.main.flash(120, C.flash[0], C.flash[1], C.flash[2]);
      return;
    }
    // (08-12-2026, usuario) SAQUE (el golpe con this.serving: tuyo, del bot y del rival online): su propia hoja; el tuyo va hacia arriba
    if (this.m.serving && playServeImpact(this.m, x, y, level, p.s, this.m.lastHitter === 'player', 1, 3601 + boost)) {
      const t = tierOf(level);
      this.m.ball.setImpactTrail(TIER_TRAIL[t].boost, TIER_TRAIL[t].color);
      return;
    }
    const tier = playImpact(this.m, x, y, level, p.s, 3601 + boost); // (08-12-2026) p.s: el del rival, más chico (lejos)
    this.m.ball.setImpactTrail(TIER_TRAIL[tier].boost, TIER_TRAIL[tier].color);
  }
  bounceFx(x: number, y: number) {
    const p = project(x, y);
    if (this.m.ball.power && !this.m.shot.infernoFlight && !this.m.smashImpactBounced) {
      this.m.smashImpactBounced = true;
      if (smashBounceImpactFx(this.m, this.m.smashFlightEl, p.sx, p.sy, p.s, 1)) return;
    }
    // marca del bote en el suelo: sombra oscura del tamaño de la pelota que se queda donde tocó y se va ~1 s
    // después de que la pelota se levanta (dibujada bajo los personajes y la pelota, sobre la cancha)
    const mark = this.m.add.ellipse(p.sx, p.sy, 22 * p.s, 9 * p.s, 0x000000, 0.42).setDepth(1);
    this.m.tweens.add({ targets: mark, alpha: 0, scaleX: 1.15, delay: 1000, duration: 350, ease: 'Quad.easeIn', onComplete: () => mark.destroy() });
    if (bounceImpactFx(this.m, p.sx, p.sy, p.s)) return; // (rebote-suelo) sprite; sin la hoja, el aro de siempre
    const e = this.m.add.ellipse(p.sx, p.sy, 20 * p.s, 8 * p.s, 0xffffff, 0.5).setDepth(1);
    this.m.tweens.add({ targets: e, scaleX: 2.6, scaleY: 2.6, alpha: 0, duration: 300, onComplete: () => e.destroy() });
  }

  /** Polvo en los pies (estirada). */
  dustFx(x: number, y: number) {
    defFx.dust(this.m, x, y);
  }
}
