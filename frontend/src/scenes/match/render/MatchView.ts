/**
 * TEMA: el dibujo del partido que no es interfaz: la cancha y el ambiente (drawCourt, launchBird, setAmbientPaused, setPetsPaused, renderZoneFx)
 * y los personajes y mascotas (renderActors, renderActorPose, actorPoseBoost, actorProjection, snapVisFrom, snapVisRest, runDust,
 * addPetFollow, renderPet, renderPetFollower, petCelebrateMatch). Movido tal cual desde MatchScene.ts.
 *       Además: la CÁMARA del cuadro (etapa 'camara' #19: stageCamera) y la viñeta del globo (makeVignette).
 * NO HACE: la interfaz (ui/: marcador, botones, joystick), la lógica de movimiento de los actores.
 * ESTADO PROPIO (private): birdPerch, petsCine (mascotas congeladas por la cinemática del ESPECIAL / ULTI: freezeForCine). Siguen en la escena: pets, backWall, netView, ambienteKey, spectators*…
 * ESCRIBE COMPARTIDO: solo dibujo (sprites, sombras, mascotas, polvo, fondo).
 * LEE: m.player, m.bot, m.ally, m.rivalActors, m.ball, m.pets.
 * ETAPA del cuadro: 'dibujo' (stageRender -> renderActors). CICLO: drawCourt en create.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { ALLEY, COURT, NET_HEIGHT, NET_OVERHANG, NET_X } from '../../../config';
import { ensurePetAnims, isMascotaId, petArt } from '../../../mascotas/mascotaArt';
import { C } from '../../../ui/theme';
import { VIEW, project } from '../../../view/projection';
import { drawCourtView, rememberSinglesAmbiente } from '../../../view/CourtView';
import { NetView } from '../../../fx/NetView';
import { spawnAmbientBird } from '../../../fx/AmbientBird';
import { runDustFx } from '../../../fx/ImpactFx';
import { startWalkers, startSnowFall } from '../../../fx/parkWalkers';
import { startAmbientLights } from '../../../fx/ambientLights';
import { startSpectators } from '../../../fx/spectators';
import { ZoneFx } from '../../../fx/ZoneFx';
import { placeActor } from '../../../fx/actorPose';
import { wallForAmbiente, wallFromArt } from '../../../logic/BackWall';
import { SNAP_VIS_MAX_MS, PET_SURPRISE_HOLD_FRAME, PET_SURPRISE_LEAD_MS, LAT_C, P_X, B_X, clamp, PET_SIDE_Y, PET_VICTORY_SIDE_Y, PET_MATCH_K, PET_MATCH_H, PET_FRAME_VIS_H, PET_RUN_K, PET_RUN_FEET, RIVAL_SIZE_K, PET_STILL_K } from '../constants';
import { type Actor, type PetFollow } from '../types';
import { Y_MIN, Y_MAX } from '../lane';
import { LOB_SMASH } from '../../../logic/LobSmash';
import { SLOWMO } from '../../../logic/DefensiveMoves';
import { NET_DUEL } from '../../../logic/NetDuel';
import { MAX_LOB } from '../constants';
import { type Frame } from '../frame';

export class MatchView {
  constructor(private readonly m: MatchScene) {}

  /** dónde puede posarse la paloma del ambiente (null = sin ambiente o ya lanzada) */
  private birdPerch: Parameters<typeof spawnAmbientBird>[1] | null = null;
  /** mascotas congeladas por una cinemática (ESPECIAL / ULTI / LEGENDARIA); renderPetFollower las suelta al primer cuadro sin ella */
  private petsCine = false;

  /**
   * (16-12-2026, usuario: "cuando voy a hacer el especial o la ulti, que la mascota se quede quieta y pare su frame") mientras dura la
   * cinemática (etapa 'cinematica') o la LEGENDARIA, las mascotas quedan quietas y con su cuadro congelado. En el tutorial congela también
   * el ambiente, como antes. Vale para la mascota del usuario y la del rival (bot u online).
   */
  freezeForCine(tutorial = false) {
    if (tutorial) this.setAmbientPaused(true);
    if (this.petsCine) return;
    this.petsCine = true;
    this.setPetsPaused(true);
  }

  drawCourt() {
    // Se dibuja en un Graphics temporal y se hornea en una RenderTexture (1 sola vez)
    const g = this.m.make.graphics({}, false);
    const ax0 = COURT.left - 150; // zona exterior de la pista
    const ax1 = COURT.right + 140;
    const ay0 = COURT.top - ALLEY - 85;
    const ay1 = COURT.bottom + ALLEY + 85;
    const WALL_Z = 70; // altura de los muros/valla

    // --- fondo: cielo urbano (atardecer suave) + asfalto
    g.fillGradientStyle(0x3a4a7a, 0x3a4a7a, 0x5a6aa0, 0x5a6aa0, 1);
    g.fillRect(-1500, -1000, VIEW.W + 3000, VIEW.H + 1200);

    // --- skyline: siluetas de edificios detrás del muro del fondo
    const backWall = this.m.P(ax1, LAT_C, WALL_Z).y;
    const sky = [0x272c4a, 0x2f355a, 0x242843];
    let bx = -400;
    let i = 0;
    while (bx < VIEW.W + 400) {
      const bw2 = 80 + ((i * 53) % 90);
      const bh2 = 120 + ((i * 97) % 260);
      g.fillStyle(sky[i % sky.length]).fillRect(bx, backWall - bh2, bw2, bh2);
      // ventanas iluminadas
      g.fillStyle(0xffd97a, 0.5);
      for (let wy = backWall - bh2 + 16; wy < backWall - 14; wy += 24)
        for (let wx = bx + 10; wx < bx + bw2 - 10; wx += 20) if ((wx * 7 + wy * 3) % 5 < 2) g.fillRect(wx, wy, 8, 12);
      bx += bw2 + 14;
      i++;
    }

    // --- muro de ladrillo del fondo con graffiti
    const wallTop = backWall;
    const wallBot = this.m.P(ax1, LAT_C, 0).y;
    g.fillStyle(0x6b7a9a).fillRect(-1500, wallTop, VIEW.W + 3000, wallBot - wallTop);
    g.fillStyle(0x5a6788).fillRect(-1500, wallTop, VIEW.W + 3000, 8);
    g.lineStyle(2, 0x4a5572, 0.6);
    const brickH = 22;
    for (let r = 0, y = wallTop + brickH; y < wallBot; r++, y += brickH) {
      g.lineBetween(-1500, y, VIEW.W + 1500, y);
      for (let x = -1500 + (r % 2) * 40; x < VIEW.W + 1500; x += 80) g.lineBetween(x, y - brickH, x, y);
    }
    // graffiti azul/amarillo con corona (identidad del juego)
    const gcx = VIEW.W / 2;
    const gcy = (wallTop + wallBot) / 2;
    g.fillStyle(0x1b5fc2, 0.9).fillEllipse(gcx, gcy, 360, 150);
    g.fillStyle(0x3aa6ff, 0.9).fillEllipse(gcx, gcy - 6, 330, 128);
    for (let k = -1; k <= 1; k++) {
      g.fillStyle(C.yellow).fillTriangle(gcx + k * 60 - 26, gcy - 10, gcx + k * 60 + 26, gcy - 10, gcx + k * 60, gcy - 56);
    }
    g.fillStyle(C.yellow).fillRect(gcx - 86, gcy - 10, 172, 26);

    // --- asfalto exterior de la cancha (gris urbano con textura)
    g.fillStyle(0x4b5168);
    this.m.quad(g, ax0 - 400, ay0, ax1, ay1);
    g.fillStyle(0x454b60, 0.6);
    for (let x = ax0 - 380; x < ax1; x += 150) this.m.quad(g, x, ay0, x + 4, ay1);

    // --- valla metálica (malla) en los lados y el fondo: postes + alambrado translúcido
    const mesh = (pts: Phaser.Math.Vector2[]) => {
      // sombra de la malla
      g.fillStyle(0x20263d, 0.28).fillPoints(pts, true);
      g.lineStyle(2, 0xaab2cc, 0.33);
      const [tl, bl, br, tr] = pts;
      const STEP = 0.07;
      for (let t = 0; t <= 1.001; t += STEP) {
        g.lineBetween(tl.x + (tr.x - tl.x) * t, tl.y + (tr.y - tl.y) * t, bl.x + (br.x - bl.x) * t, bl.y + (br.y - bl.y) * t);
        g.lineBetween(tl.x + (bl.x - tl.x) * t, tl.y + (bl.y - tl.y) * t, tr.x + (br.x - tr.x) * t, tr.y + (br.y - tr.y) * t);
      }
      g.lineStyle(5, C.outline).strokePoints(pts, true);
    };
    const post = (x: number, y: number) => {
      const b = this.m.P(x, y, 0);
      const t = this.m.P(x, y, WALL_Z);
      g.lineStyle(10, C.outline).lineBetween(b.x, b.y, t.x, t.y);
      g.lineStyle(5, 0x9aa4bf).lineBetween(b.x, b.y, t.x, t.y);
      g.fillStyle(0xcfd6e6).fillCircle(t.x, t.y - 2, 5);
    };
    // fondo
    mesh([this.m.P(ax1, ay0, WALL_Z), this.m.P(ax1, ay0, 0), this.m.P(ax1, ay1, 0), this.m.P(ax1, ay1, WALL_Z)]);
    // laterales
    for (const wallY of [ay0, ay1]) {
      mesh([this.m.P(ax0 - 300, wallY, WALL_Z), this.m.P(ax0 - 300, wallY, 0), this.m.P(ax1, wallY, 0), this.m.P(ax1, wallY, WALL_Z)]);
      for (let x = ax0 - 200; x <= ax1; x += 240) post(x, wallY);
    }
    for (let y = ay0; y <= ay1; y += 220) post(ax1, y);

    // --- pista: borde grueso, superficie urbana azul/amarillo que combina con los personajes
    g.lineStyle(10, C.outline, 1);
    const dT = COURT.top - ALLEY;
    const dB = COURT.bottom + ALLEY;
    g.strokePoints([this.m.P(COURT.left - 6, dT - 6), this.m.P(COURT.left - 6, dB + 6), this.m.P(COURT.right + 6, dB + 6), this.m.P(COURT.right + 6, dT - 6)], true);
    // pasillos (dobles) en un azul más apagado; zona de individuales más viva
    g.fillStyle(0x2456a8);
    this.m.quad(g, COURT.left, dT, COURT.right + 1, dB);
    const bands = 10;
    for (let b = 0; b < bands; b++) {
      const x0 = COURT.left + ((COURT.right - COURT.left) * b) / bands;
      const x1 = COURT.left + ((COURT.right - COURT.left) * (b + 1)) / bands;
      const t = b / (bands - 1);
      const col = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.ValueToColor(0x3f8be8),
        Phaser.Display.Color.ValueToColor(0x2a63c0),
        1,
        t,
      );
      g.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b));
      this.m.quad(g, x0, COURT.top, x1 + 1, COURT.bottom);
    }
    // corona central tenue en el suelo (marca de la casa)
    const mc = this.m.P(NET_X, LAT_C);
    g.fillStyle(C.yellow, 0.1);
    for (let k = -1; k <= 1; k++) g.fillTriangle(mc.x + k * 34 - 16, mc.y, mc.x + k * 34 + 16, mc.y, mc.x + k * 34, mc.y - 30);

    // líneas
    g.lineStyle(5, 0xffffff, 1);
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      const a = this.m.P(x0, y0);
      const b = this.m.P(x1, y1);
      g.lineBetween(a.x, a.y, b.x, b.y);
    };
    // laterales de dobles (exterior) e individuales (interior)
    line(COURT.left, dT, COURT.right, dT);
    line(COURT.left, dB, COURT.right, dB);
    line(COURT.left, COURT.top, COURT.right, COURT.top);
    line(COURT.left, COURT.bottom, COURT.right, COURT.bottom);
    // líneas de fondo (abarcan todo el ancho de dobles)
    line(COURT.left, dT, COURT.left, dB);
    line(COURT.right, dT, COURT.right, dB);
    const sl = (NET_X - COURT.left) * 0.538; // línea de saque (6.40 m de 11.885 m)
    line(NET_X - sl, COURT.top, NET_X - sl, COURT.bottom);
    line(NET_X + sl, COURT.top, NET_X + sl, COURT.bottom);
    line(NET_X - sl, LAT_C, NET_X + sl, LAT_C);
    line(COURT.left, LAT_C, COURT.left + 14, LAT_C);
    line(COURT.right - 14, LAT_C, COURT.right, LAT_C);

    // ambiente-1 + cancha nueva (view/CourtView.ts); si falta la imagen, se usa este dibujo de siempre
    const drawn = drawCourtView(this.m, this.m.ambienteHint, this.m.doubles); // el 2v2 usa su mapa propio (PARQUE)
    // pared del fondo donde se ve: la del estadio (muro + valla) o, en el dibujo de siempre, la valla de x = ax1 (z 70)
    this.m.ambienteKey = drawn?.key ?? '';
    if (drawn && !this.m.doubles && !this.m.evMap) rememberSinglesAmbiente(this.m, drawn.key);
    this.m.ambienteFrame = drawn ? { cx: drawn.img.left + drawn.img.w / 2, cy: drawn.img.top + drawn.img.h / 2, w: drawn.img.w, h: drawn.img.h, key: drawn.key } : null;
    if (drawn) startWalkers(this.m, drawn.key, drawn.img, this.m.ambientClock);
    const spectators = drawn ? startSpectators(this.m, drawn.key, drawn.img, this.m.ambientClock) : null;
    this.m.spectatorsCheer = spectators?.cheer ?? null;
    this.m.spectatorsServe = spectators?.serve ?? null;
    if (drawn) startAmbientLights(this.m, drawn.key, drawn.img, this.m.ambientClock); // farol que parpadea (ambiente-1)
    if (drawn?.key === 'ambiente-4') startSnowFall(this.m, drawn.img, this.m.ambientClock);
    const wall = wallForAmbiente(drawn?.key ?? null, drawn ? wallFromArt(project, LAT_C, drawn.wallAtY, drawn.padPx, drawn.fencePx, VIEW.Z_K) : { x: ax1, padZ: WALL_Z, fenceZ: WALL_Z });
    // La pared de Diamante también devuelve la pelota: con restitución cero quedaba inmóvil contra ella.
    this.m.backWall = wall;
    if (!drawn) {
      const BX = -1000;
      const BY = -700; // incluye el cielo de arriba: al alejar la cámara (globo) no queda franja negra
      const baked = this.m.add.renderTexture(BX, BY, 2720, 2500).setOrigin(0).setDepth(-10);
      baked.draw(g, -BX, -BY);
    }
    g.destroy();

    // red: malla en rombos, cinta con caída al centro, correa, postes y sombra; ondula al recibir la pelota
    // (fx/NetView.ts; la física de la red no cambia: Ball.stepBall)
    // la red sobresale NET_OVERHANG por fuera de los dobles (postes azules); el choque de la pelota usa el mismo ancho
    this.m.netView = new NetView(this.m, (x, y, z = 0) => this.m.P(x, y, z), NET_X, dT - NET_OVERHANG, dB + NET_OVERHANG, NET_HEIGHT, this.m.P(NET_X, LAT_C).y);

    // PALOMA del ambiente (fx/AmbientBird.ts): una vez al empezar, posada ~5 s sobre el muro del fondo en una orilla
    // (lado al azar), lejos de la cancha; luego se va volando. Solo decoración.
    // Se lanza al terminar la intro (launchBird), para que se vea.
    this.birdPerch = null;
    if (drawn) {
      // La paloma se posa en el borde superior del muro sólido (no en la parte alta de la valla).
      // `perchPx` toma `wallTopY` para ambiente-1; la altura del sprite se ajusta en AmbientBird.ts para respetar la perspectiva.
      const wallTop = drawn.wallAtY - drawn.perchPx; // borde de arriba donde se posa (por ambiente: perchTopY)
      const farL = this.m.P(COURT.right, dT).x;
      const farR = this.m.P(COURT.right, dB).x;
      this.birdPerch = {
        left: { x: Math.max(70, Math.min(farL, farR) - 120), y: wallTop },
        right: { x: Math.min(VIEW.W - 70, Math.max(farL, farR) + 120), y: wallTop },
      };
    }
  }
  /** Vida del ambiente, una vez por partido al acabar la intro: la PALOMA (el avión se quitó el 12-11-2026). */
  launchBird() {
    const bird = this.birdPerch;
    this.birdPerch = null;
    if (bird) spawnAmbientBird(this.m, bird, this.m.ambientClock);
  }
  /**
   * (16-12-2026, usuario: "la mascota quedaba quieta pero seguía cambiando de cuadro") congela o suelta la ANIMACIÓN de las mascotas.
   * Se llama al empezar y al terminar la cinemática (durante ella no se dibuja, así que renderPet no alcanzaba a pausarlas).
   */
  setPetsPaused(on: boolean) {
    for (const p of this.m.pets) {
      if (on === !!p.flashFrozen) continue;
      p.flashFrozen = on;
      if (on) p.spr.anims.pause();
      else p.spr.anims.resume();
    }
  }

  setAmbientPaused(on: boolean) {
    if (!on && !this.m.ambientClock.paused) return;
    this.m.ambientClock.setPaused(on);
    for (const o of this.m.children.list) {
      const d = (o as unknown as { depth: number }).depth;
      if (!(d > -20 && d < -19) && d !== -15) continue; // -15: el PÁJARO (fx/AmbientBird.ts)
      const sp = o as Phaser.GameObjects.Sprite;
      if (on) {
        if (sp.anims?.isPlaying) sp.anims.pause();
        for (const t of this.m.tweens.getTweensOf(o)) if (!t.isPaused()) t.pause();
      } else {
        if (sp.anims?.isPaused) sp.anims.resume();
        for (const t of this.m.tweens.getTweensOf(o)) if (t.isPaused()) t.resume();
      }
    }
  }
  renderZoneFx(dt: number, a: Actor, fx: ZoneFx, back: boolean) {
    return this.m.zoneCtl.renderZoneFx(dt, a, fx, back);
  }

  /**
   * POLVO DE LA CARRERA: una nube pequeña en los pies cada ~55 unidades recorridas a paso de carrera, empujada hacia
   * atrás. Se mide con la posición dibujada de cada actor, así vale igual para el usuario, el bot y el rival online (interpolado), y
   * también en el DASH. No suelta nada si está en el aire, desaparecido, girando (VOLTERETA / PATINAJE) o si la posición saltó
   * (teletransportes y sombras que recolocan al actor).
   */
  runDust(a: Actor, p: { sx: number; sy: number; s: number }) {
    const now = this.m.time.now;
    const d = a.dust ?? (a.dust = { x: a.x, y: a.y, at: now, acc: 0, last: 0, dir: 1 });
    const dt = (now - d.at) / 1000;
    const dx = a.x - d.x;
    const dy = a.y - d.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dy) > 0.5) d.dir = dy > 0 ? 1 : -1;
    d.x = a.x;
    d.y = a.y;
    if (dt <= 0) return; // varias llamadas en el mismo fotograma: sin avance medido
    d.at = now;
    const speed = dist / dt;
    // en el tutorial también durante su saque (p. ej. nivel 1: DERECHA con el saque del rival en pausa)
    const dustPhase = this.m.phase === 'rally' || (!!this.m.guide && (this.m.phase === 'serve' || this.m.phase === 'toss'));
    if (dt > 0.2 || dist > 60 || a.vanished || a.lift || a.spin || a.warp < 1 || a.launched || !dustPhase) {
      d.acc = 0;
      return;
    }
    if (speed < 140) {
      d.acc = 0;
      return;
    }
    d.acc += dist;
    if (d.acc < 55 || now - d.last < 90) return;
    d.acc = 0;
    d.last = now;
    const k = p.s * VIEW.CHAR_K;
    // Si avanza a la derecha, la nube nace en el pie izquierdo; si va a la izquierda, en el derecho.
    const footX = p.sx + (d.dir > 0 ? -12 : 12) * k;
    // a la altura de su personaje: en las pausas del tutorial, si él va iluminado (depthBoost, sobre el oscurecido),
    // su polvo también; el del que está opacado queda opacado
    runDustFx(this.m, footX, p.sy + 2 * k, p.s, d.dir, p.sy - 0.2 + (a.depthBoost ?? 0));
  }

  actorProjection(a: Actor, z = 0) {
    const p = project(a.x, a.y, z);
    const mine = a === this.m.player || a === this.m.ally;
    // (17-12-2026) el tamaño de cada personaje se iguala en sus hojas (sheets.ts BODY_SCALE); aquí solo la perspectiva
    // (16-12-2026, usuario: "no puede quedar más chico que el rival") tu lado nunca se dibuja más chico que el rival (con su RIVAL_SIZE_K)
    if (mine && !this.m.bot.vanished) p.s = Math.max(p.s, project(this.m.bot.x, this.m.bot.y).s * RIVAL_SIZE_K);
    return p;
  }

  renderActorPose(a: Actor) {
    // el fondo del rival (B_X) podía quedar DETRÁS de la pared dibujada del
    // estadio: nadie pasa de la pared (menos un margen para los pies)
    const wallX = this.m.rivalWallLimit();
    if (a.x > wallX) a.x = wallX;
    const boost = this.actorPoseBoost(a);
    // llegada suave al punto del golpe: solo se corre el dibujo y se devuelve la posición lógica
    const r = this.snapVisRest(a);
    let dx = r.x;
    const advance = a.ch.comboAdvance;
    if (advance > 0) {
      const rival = a === this.m.bot || this.m.rivalActors.includes(a);
      dx += rival ? -Math.min(advance, Math.max(0, a.x - B_X[0])) : Math.min(advance, Math.max(0, P_X[1] - a.x));
    }
    if (!dx && !r.y) return placeActor(a.ch, a, boost, this.actorProjection(a));
    a.x += dx;
    a.y += r.y;
    const p = placeActor(a.ch, a, boost, this.actorProjection(a));
    a.x -= dx;
    a.y -= r.y;
    return p;
  }

  actorPoseBoost(a: Actor) {
    const active = a === this.m.player ? this.m.aura.active : a === this.m.bot && !!this.m.botAura?.active;
    // el rival (el que está atrás, de frente) se ve un 3 % más grande (RIVAL_SIZE_K); el aura lo agranda encima
    const sizeK = a === this.m.bot || this.m.rivalActors.includes(a) ? RIVAL_SIZE_K : 1;
    return (active ? 1.1 + Math.sin(this.m.time.now / 70) * 0.015 : 1) * sizeK;
  }

  /**
   * El personaje acaba de saltar al instante desde (ox, oy) hasta su posición: su
   * dibujo sale de donde se veía y llega en `ms` (hitFxAt lo ajusta al frame de impacto). El rival online no: ya se desliza con netSnap.
   */
  snapVisFrom(a: Actor, ox: number, oy: number, ms = SNAP_VIS_MAX_MS) {
    if (a === this.m.bot && this.m.net) return;
    const r = this.snapVisRest(a);
    const dx = ox + r.x - a.x;
    const dy = oy + r.y - a.y;
    if (Math.hypot(dx, dy) < 2) return;
    a.snapVis = { dx, dy, t0: this.m.time.now, ms };
  }

  /** Lo que le falta al dibujo para llegar (se apaga con curva: rápido al principio, suave al final). */
  snapVisRest(a: Actor) {
    const v = a.snapVis;
    if (!v) return { x: 0, y: 0 };
    const u = (this.m.time.now - v.t0) / v.ms;
    if (!(u < 1) || u < 0) {
      // (también ms = 0 / NaN: sin llegada suave)
      a.snapVis = undefined;
      return { x: 0, y: 0 };
    }
    const k = (1 - u) * (1 - u);
    return { x: v.dx * k, y: v.dy * k };
  }

  /** pone en la cancha la mascota `id` de `who` si su arte está cargado (tu mascota o la del rival online 1v1) */
  addPetFollow(who: 'player' | 'bot' | 'mate', id: string | undefined) {
    if (!isMascotaId(id)) return;
    const art = petArt(id);
    if (!this.m.textures.exists(art.corriendo)) return;
    ensurePetAnims(this.m, id); // carrera, reposo, patitas y reacciones
    const owner = this.petOwner(who);
    if (!owner) return;
    this.m.pets.push({
      who,
      id,
      art,
      spr: this.m.add.sprite(0, 0, art.corriendo, 0).setOrigin(0.5, 1).setVisible(false),
      shadow: null,
      pos: { x: owner.x, y: owner.y + (who === 'bot' ? -PET_SIDE_Y : PET_SIDE_Y) },
      patitasNextAt: this.m.time.now + Phaser.Math.Between(6500, 11000),
      celebrateUntil: 0,
      gamesSeen: this.m.score?.games?.[who === 'bot' ? 1 : 0] ?? 0, // (el marcador aún no existe aquí en la primera partida de la escena)
    });
  }

  /** dueño de la mascota (2v2 online: 'mate' = tu compañero) */
  private petOwner(who: 'player' | 'bot' | 'mate') {
    return who === 'player' ? this.m.player : who === 'mate' ? this.m.ally : this.m.bot;
  }
  /** fin del partido: la mascota del que gana celebra hasta el final (la tuya y la de tu compañero si ganan; la del rival online si gana él) */
  petCelebrateMatch(win: boolean) {
    for (const who of win ? (['player', 'mate'] as const) : (['bot'] as const)) {
      const pet = this.m.petOf(who);
      if (pet) pet.celebrateUntil = Infinity;
    }
  }

  /** Mascotas: siguen a su dueño con retraso y corren detrás de él, respetando la perspectiva de la cancha. */
  renderPetFollower() {
    this.m.dogCtl.tickDogDef(); // (usuario) EMBESTIDA: los cuadros que quedan tras el cabezazo, con el partido ya en marcha
    if (this.petsCine && !this.m.samuraiCtl.flashCineActive) { // terminó la cinemática: vuelven a moverse (el SAMURAI las suelta él)
      this.petsCine = false;
      this.setPetsPaused(false);
    }
    for (const p of this.m.pets) this.renderPet(p);
  }

  renderPet(p: PetFollow) {
    const pet = p.spr;
    // (16-12-2026, usuario) DEFENSIVO SAMURAI: la mascota se queda QUIETA y con su cuadro congelado mientras dura (setPetsPaused)
    if (this.m.samuraiCtl.flashCineActive || p.flashFrozen) return;
    const pos = p.pos;
    const mine = p.who === 'player';
    const myTeam = p.who !== 'bot'; // la tuya y la de tu compañero (2v2): en tu lado, a la derecha de su dueño
    const pl = this.petOwner(p.who);
    if (!pl) return;
    // la tuya a tu derecha (+y); la del rival a SU derecha, que aquí es la izquierda (-y). Cada una en el campo de su dueño
    const side = myTeam ? 1 : -1;
    const xr = myTeam ? P_X : B_X;
    const victoria = p.art.victoria?.anim;
    const animActual = pet.anims.currentAnim?.key;
    // cariño de VICTORIA (gatas): con el partido ganado y el personaje ya en el suelo, la gata va a su pierna; el roce empieza al LLEGAR (abajo)
    const carinoActivo = p.celebrateUntil === Infinity && !!victoria && this.m.anims.exists(victoria)
      && (animActual === victoria || (pl.lift ?? 0) <= 0);
    // SIEMPRE a la DERECHA del jugador (en pantalla: +y de cancha) y en su MISMA línea (misma profundidad x), no detrás ni más abajo
    const goal = {
      x: clamp(pl.x, xr[0], xr[1]),
      y: clamp(pl.y + side * (carinoActivo ? PET_VICTORY_SIDE_Y : PET_SIDE_Y), Y_MIN - (myTeam ? 20 : 60), Y_MAX + (myTeam ? 60 : 20)),
    };
    const dt = Math.min(50, this.m.game.loop.delta) / 1000;
    const ease = 1 - Math.exp(-5.5 * dt);
    const from = project(pos.x, pos.y);
    pos.x += (goal.x - pos.x) * ease;
    pos.y += (goal.y - pos.y) * ease;
    const to = project(pos.x, pos.y);
    const moving = Math.hypot(goal.x - pos.x, goal.y - pos.y) > 5;
    // una vez empezado, el roce sigue (y conserva su último cuadro) aunque el jugador se mueva un poco; antes de empezar, primero llega
    const carino = carinoActivo && (animActual === victoria || !moving) ? victoria! : null;
    // REACCIONES: CELEBRA al ganar un juego (2,5 s) y el partido (hasta el final); SORPRENDIDO mientras su dueño está aturdido.
    // (v2) sus hojas miran a la DERECHA, como las demás: espejo para mirar al dueño
    const games = this.m.score.games[myTeam ? 0 : 1];
    if (games > p.gamesSeen) p.celebrateUntil = Math.max(p.celebrateUntil, this.m.time.now + 2500);
    p.gamesSeen = games;
    const an = p.art.anim;
    const saltos = p.art.variante?.celebrando;
    const celebrando = saltos && (p.celebrateUntil === Infinity || p.gamesSeen % 2 === 1) && this.m.anims.exists(saltos)
      ? saltos : an.celebrando;
    // yendo a la pierna para el cariño: corre (rama `moving`), sin el salto de celebración
    const react = carino ?? (carinoActivo ? null : this.m.time.now < p.celebrateUntil && this.m.anims.exists(celebrando) ? celebrando
      : pl.stun > 0 && this.m.anims.exists(an.sorprendido) ? an.sorprendido : null);
    // aturdido por el ESPECIAL o la ULTI: la mascota hace SORPRENDIDO y se queda quieta en el cuadro 4 mientras dura el aturdimiento;
    // 0,2 s antes de salir sigue con el resto de la animación
    const powerLeft = (pl.powerStunUntil ?? 0) - this.m.time.now;
    const holdSurprise = !carino && !carinoActivo && react === an.sorprendido && pl.stun > 0 && powerLeft > 0;
    if (!holdSurprise && pet.anims.isPaused && animActual === an.sorprendido) pet.anims.resume(); // salió del aturdimiento: que no quede retenida
    if (react && holdSurprise) {
      if (animActual !== react) pet.play(react);
      else if (powerLeft > PET_SURPRISE_LEAD_MS) {
        if (!pet.anims.isPaused && (pet.anims.currentFrame?.index ?? 1) >= PET_SURPRISE_HOLD_FRAME) pet.anims.pause();
      } else if (pet.anims.isPaused) pet.anims.resume();
      pet.setFlipX(project(pl.x, pl.y).sx < to.sx);
    } else if (react) {
      if (pet.anims.isPaused) pet.anims.resume(); // por si quedó retenida en el cuadro 4
      // Phaser conserva el último cuadro cuando termina el cariño. La victoria sigue activa durante el cierre.
      if (animActual !== react || (!carino && !pet.anims.isPlaying)) pet.play(react);
      pet.setFlipX(project(pl.x, pl.y).sx < to.sx);
    } else if (moving) {
      if (pet.anims.currentAnim?.key !== an.run || !pet.anims.isPlaying) pet.play(an.run);
      pet.setFlipX(to.sx < from.sx);
    } else {
      // quieta mira HACIA su dueño (las hojas miran a la derecha: espejo si está a su izquierda)
      const faceJ = project(pl.x, pl.y).sx < to.sx;
      const current = pet.anims.currentAnim?.key;
      const gestoEnCurso = pet.anims.isPlaying && current === an.patitas;
      if (!gestoEnCurso) {
        if (this.m.time.now >= p.patitasNextAt && this.m.anims.exists(an.patitas)) {
          pet.play(an.patitas);
          p.patitasNextAt = this.m.time.now + Phaser.Math.Between(9000, 16000);
        } else if (this.m.anims.exists(an.idle) && (current !== an.idle || !pet.anims.isPlaying)) {
          pet.play(an.idle);
        }
      }
      pet.setFlipX(faceJ);
    }
    const bodyH = 150 * to.s * VIEW.CHAR_K * PET_MATCH_K; // un poco más grande
    // escala UNIFORME: antes setDisplaySize forzaba otra proporción (0,62 x 0,42 en un cuadro cuadrado) y el perro
    // se veía aplastado. Ahora el perro sentado (185 px visibles de los 192 del cuadro) mide PET_MATCH_H del alto del jugador; corriendo, lo que dé su dibujo
    const petScale = (bodyH * PET_MATCH_H) / PET_FRAME_VIS_H;
    let salto = 0;
    let roceX = 0;
    const { currentFrame, accumulator, nextTick } = pet.anims;
    if (currentFrame && nextTick > 0) {
      const cuadro = currentFrame.index - 1 + accumulator / nextTick;
      if (carino) {
        // Se arrima a la pierna al bajar la cabeza y se aparta al enderezarse.
        const roce = clamp((cuadro - 1) / 6, 0, 1);
        roceX = (pet.flipX ? -1 : 1) * 4 * to.s * Math.sin(Math.PI * roce);
      } else if (saltos && react === saltos) {
        // Despega con el impulso (segundo cuadro) y vuelve al suelo al cambiar a la pose de aterrizaje (sexto).
        const vuelo = clamp((cuadro - 1) / 4, 0, 1);
        salto = 4 * vuelo * (1 - vuelo);
      }
    }
    // SOMBRA de la mascota, como la del personaje (elipse negra al 30 % en el suelo, bajo ella)
    p.shadow ??= this.m.add.ellipse(0, 0, 10, 4, 0x000000, 0.3);
    const shW = bodyH * 0.2 * (1 - 0.25 * salto); // la sombra de la mascota, la mitad (antes 0,4)
    // (usuario) mientras hace su DEFENSIVO, la mascota es la del DEFENSIVO (dogDef): la que sigue no se ve
    const petOn = !pl.vanished && !pl.launched && this.m.dogCtl.dogDef?.who !== p.who;
    const petBoost = mine && this.m.slowCtl.slowDimA > 0 ? 6000 : 0; // TIEMPO LENTO (el tuyo): tu mascota por encima del oscurecido
    p.shadow.setPosition(to.sx + roceX, to.sy).setSize(shW, shW / 3).setDisplaySize(shW, shW / 3).setDepth(to.sy - 1.01 + petBoost).setVisible(petOn);
    // sus gatas corriendo van estiradas y el dibujo llena el ancho del cuadro, así que
    // quedaba más chico que sentadas: corriendo se agrandan (PET_RUN_K) y los pies (a 166 de 192 en las hojas de correr) van al suelo
    const running = pet.anims.currentAnim?.key === an.run;
    const runK = p.id === 'flaca' || p.id === 'gorda' ? PET_RUN_K[p.id] : PET_RUN_K.perro;
    pet.setPosition(to.sx + roceX, to.sy + 2 - bodyH * 0.11 * salto)
      .setOrigin(0.5, running ? PET_RUN_FEET : 1)
      .setScale(petScale * (running ? runK : PET_STILL_K[p.id] ?? 1))
      .setDepth(carino ? Math.max(to.sy + petBoost, pl.ch.depth) + 0.1 : to.sy - 1 + petBoost)
      .setVisible(petOn);
    // ATURDIDO: tu mascota (y su sombra) se ven NÍTIDAS como tu personaje, no bajo la niebla (stunFog.keepSharp; se registra una vez)
    if (mine) {
      this.m.stunFog?.keepSharp(pet);
      this.m.stunFog?.keepSharp(p.shadow);
    }
  }
  renderActors() {
    for (const a of this.m.everyone()) {
      if (a.launched || this.m.duel?.spectators.some(({ actor }) => actor === a)) continue;
      this.runDust(a, this.renderActorPose(a));
    }
    this.renderPetFollower();
    this.m.aura.update(this.m.game.loop.delta / 1000);
    this.m.botAura?.update(this.m.game.loop.delta / 1000);
    this.m.chargeCtl.renderCharge();
    {
      // niebla del aturdido centrada en el cuerpo del jugador
      const pf = project(this.m.player.x, this.m.player.y);
      this.m.stunFog.update(this.m.game.loop.delta / 1000, pf.sx, (pf.sy + this.m.headPos(this.m.player).y) / 2);
    }
    const h = this.m.headPos(this.m.bot);
    // sin estrellas de la escena si el aturdido ya las trae dibujadas (ULTI completa) ni al recoger la raqueta
    this.m.dizzy.setVisible(!this.m.tut.dizzyHidden() && this.m.bot.stun > 0 && !this.m.bot.launched && !this.m.bot.ch.stunStarsDrawn && !this.m.bot.ch.pickingUp && !(this.m.bot.softUntil && this.m.time.now < this.m.bot.softUntil)).setPosition(h.x, h.y);
    const hp = this.m.headPos(this.m.player);
    // solo el aturdido del SMASH (la estirada también usa stun, sin estrellas)
    this.m.dizzyP.setVisible(this.m.player.stun > 0 && !this.m.player.launched && this.m.smashImpact.playerDizzy).setPosition(hp.x, hp.y);
    if (this.m.player.stun <= 0) this.m.smashImpact.setPlayerDizzy(false);
  }
  private maxLobK = 0;

  /** etapa 'camara' — A.3 #19: cámara */
  stageCamera(f: Frame): 'stop' | void {
    const { dt, insideLob } = f;
    const lob = f.lob!; // la pone 'globo', que corre antes en el mismo cuadro
    const pl = f.pl;
    // cámara: sigue un poco al jugador en lateral (tipo Mario Tennis)
    const cam = this.m.cameras.main;
    const pp = project(pl.x, pl.y);
    f.pp = pp;
    const target = this.m.baseScrollX + (pp.sx - VIEW.W / 2) * VIEW.FOLLOW;
    // Durante la intro mantener la cámara centrada: al seguir lateralmente al jugador se descubre el relleno oscuro del costado,
    // especialmente en 2v2. El seguimiento empieza al terminar el acercamiento y comenzar el punto.
    if (this.m.phase !== 'over' && this.m.phase !== 'intro') cam.scrollX += (target - cam.scrollX) * Math.min(1, dt * 5); // terminado el partido la cámara queda al centro (finale)

    // globo hacia el jugador y él dentro del círculo: zoom suave hacia él (el HUD va en otra cámara y no se mueve).
    // Al golpear (el globo deja de estar activo) o al salir del círculo, vuelve al encuadre normal.
    // Solo cuando recibe el JUGADOR: si el globo es para el rival no hay zoom.
    if (this.m.phase !== 'intro' && this.m.phase !== 'over') {
      const want = lob.active && lob.receiver === 'player' && insideLob ? 1 : 0;
      const rate = want > this.m.lobZoomK ? LOB_SMASH.zoomIn : LOB_SMASH.zoomOut;
      this.m.lobZoomK += (want - this.m.lobZoomK) * Math.min(1, dt * rate);
      if (this.m.lobZoomK < 0.002) this.m.lobZoomK = 0;
      const k = this.m.lobZoomK;
      // toma especial: más cerca, encuadre bajo (los pies al centro: red y rival "por encima") y viñeta, sin girar la
      // cámara. Todo escala con k y vuelve a cero al golpear / salir.
      const ease = k * k * (3 - 2 * k);
      // GLOBO DISPARADO en vuelo: la cámara se aleja un poco para ver la trayectoria (vuelve al botar / devolverse)
      const ml = this.m.maxLob;
      if (ml && (this.m.lastHitter !== ml.hitter || this.m.bounces > 0 || this.m.phase !== 'rally')) this.m.maxLob = null;
      // COMBO de EFECTO: la cámara se aleja como en el GLOBO DISPARADO mientras vuela (hasta que bota o la devuelven)
      if (this.m.spinCamOut && (this.m.lastHitter !== 'player' || this.m.bounces > 0 || this.m.phase !== 'rally')) this.m.spinCamOut = false;
      // (usuario) COMBO de EFECTO del RIVAL: igual, hasta que bota o la devuelves
      if (this.m.rivalSpinCamOut && (this.m.lastHitter !== 'bot' || this.m.bounces > 0 || this.m.phase !== 'rally')) this.m.rivalSpinCamOut = false;
      const wantOut = this.m.maxLob || this.m.spinCamOut || this.m.rivalSpinCamOut ? 1 : 0;
      this.maxLobK += (wantOut - this.maxLobK) * Math.min(1, dt * (wantOut ? 3.5 : 2.5));
      if (this.maxLobK < 0.002) {
        this.maxLobK = 0;
        this.m.maxLobWide = false;
      }
      const out = this.maxLobK * this.maxLobK * (3 - 2 * this.maxLobK);
      // DUELO RED: la cámara que se acercó a la red se suelta sola (y se funde con el alejamiento del GLOBO DISPARADO)
      this.m.duelCtl.duelHudSync(dt);
      if (!this.m.duel) {
        this.m.duelCamK += (0 - this.m.duelCamK) * Math.min(1, dt * NET_DUEL.camRelease);
        if (this.m.duelCamK < 0.002) this.m.duelCamK = 0;
      }
      const dk = this.m.duelCamK;
      const de = dk * dk * (3 - 2 * dk);
      // TIEMPO LENTO: la cámara cercana se suelta sola (medio segundo) al terminar la cinemática
      if (!this.m.slowCtl.slowCamHold && this.m.slowCtl.slowCam > 0) this.m.slowCtl.slowCam = Math.max(0, this.m.slowCtl.slowCam - dt * 2.2);
      const se = this.m.slowCtl.slowCam * this.m.slowCtl.slowCam * (3 - 2 * this.m.slowCtl.slowCam);
      cam.setZoom(VIEW.CAM_ZOOM * (1 + (LOB_SMASH.zoom - 1) * ease) * (1 - (this.m.maxLobWide ? NET_DUEL.lobZoomOut : MAX_LOB.zoomOut) * out) * (1 + this.m.duelZoomAmt * de) * (1 + (SLOWMO.zoom - 1) * se + (SLOWMO.zoomEnd - SLOWMO.zoom) * this.m.slowCtl.slowCamX * se));
      cam.scrollY = (pp.sy - LOB_SMASH.focusLift - this.m.scale.height / 2) * ease + (this.m.duelCamMid.sy - NET_DUEL.camLift - this.m.scale.height / 2) * de + (pp.sy - SLOWMO.focusLift - this.m.scale.height / 2) * se;
      cam.scrollX += (pp.sx - VIEW.W / 2) * (1 - VIEW.FOLLOW) * 0.5 * (ease + se) * Math.min(1, dt * 5);
      this.m.lobVignette.setAlpha(LOB_SMASH.vignette * Math.max(ease, se)).setVisible(Math.max(ease, se) > 0.01);
      // nivel 6, P2: la cámara se acerca al rival aturdido con la raqueta en el suelo (pausa de 3 s)
      this.m.tut.cameraFocus(cam, dt); // nivel 6, P2: la cámara se acerca al rival aturdido con la raqueta en el suelo
    }
    // (18-12-2026) TORNADO / HURACÁN: su zoom vuelve SUAVE a este encuadre (antes saltaba al soltarse la cinemática con el golpe final)
    this.m.legendCtl.legendCamBack(cam, f.deltaMs, this.m.phase === 'intro' || this.m.phase === 'over');
  }

  /** Viñeta (bordes oscuros que se desvanecen hacia el centro) para la toma especial del remate. */
  makeVignette() {
    const g = this.m.add.graphics().setScrollFactor(0).setDepth(4900).setVisible(false).setAlpha(0);
    const draw = () => {
      const W = this.m.scale.width;
      const H = this.m.scale.height;
      const c = 0x02060f;
      const bh = H * 0.24;
      const bw = W * 0.2;
      g.clear();
      g.fillGradientStyle(c, c, c, c, 1, 1, 0, 0).fillRect(0, 0, W, bh);
      g.fillGradientStyle(c, c, c, c, 0, 0, 1, 1).fillRect(0, H - bh, W, bh);
      g.fillGradientStyle(c, c, c, c, 1, 0, 1, 0).fillRect(0, 0, bw, H);
      g.fillGradientStyle(c, c, c, c, 0, 1, 0, 1).fillRect(W - bw, 0, bw, H);
    };
    draw();
    this.m.scale.on('resize', draw);
    this.m.events.once('shutdown', () => this.m.scale.off('resize', draw));
    return g;
  }
}
