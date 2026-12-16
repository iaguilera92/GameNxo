/**
 * TEMA: ¡A LAS ESTRELLAS! (paso 9): el que recibe tu ESPECIAL sin raqueta sale volando al cielo (skyLaunch: vuelo, destello, la celebración del
 *       otro, el marcador y los botones ocultos por el árbitro, el punto al aterrizar), su impacto (skyImpactFx), la interfaz oculta durante el
 *       vuelo (skyHideUi: 'sky' en m.ui) y la pelota que se fue con él (skyBallHidden). Movido tal cual desde MatchScene.ts.
 * NO HACE: devolver la pelota al punto siguiente ni soltar la interfaz (placeForServe: skyBallHidden = false, release 'skyHud', skyHideUi(false)
 *          por reenvío), los botones de PRUEBA (devSkyTest / devSkyMeTest siguen en la escena con los demás botones de prueba).
 * ESTADO PROPIO (private): ninguno; público (la escena lo lee por reenvío): skyBallHidden.
 * ESCRIBE COMPARTIDO: el actor que vuela (launched, pose, posición), la cámara, la pelota; la interfaz por el árbitro ('sky', 'skyHud'); la red.
 * LEE: m.phase, m.player, m.bot, m.ally, m.net…
 * ETAPA del cuadro: ninguna propia (tweens del vuelo). CICLO: por golpe; se limpia en el punto siguiente (placeForServe).
 * CASOS: usuario ✔ (tú lo mandas o vuelas tú) · rival bot ✔ · rival online ✔ (net / net2ApplyAction llaman a skyLaunch con remote).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { shockFx } from '../../../fx/shotFx';
import { getProfile } from '../../../logic/Profile';
import { VIEW, project } from '../../../view/projection';
import { powerImpactFx } from '../../../fx/ImpactFx';
import { skyTwinkleSound } from '../../../fx/uiSound';
import { stopMotion } from '../../../logic/PlayerMotion';
import { sfx } from '../../../fx/sfx';
import { rand } from '../constants';
import type { Actor } from '../types';

export class SkyCtl {
  constructor(private readonly m: MatchScene) {}
  /** pelota oculta tras ¡A LAS ESTRELLAS! hasta el punto siguiente */
  skyBallHidden = false;
  /** (02-12-2026) botones y marcador ocultos mientras el rival vuela ¡A LAS ESTRELLAS! (paso 7, C: por el árbitro, 'sky') */
  skyHideUi(on: boolean) {
    if (on) {
      if (this.m.ui.has('sky')) return;
      this.m.ui.set('sky', { hud: 0, serveBtns: false, dash: false, smash: false, emotes: false, surrender: false, auto: false, comboHud: false });
      return;
    }
    this.m.ui.release('sky');
  }
  skyLaunch(a: Actor, remote = false) {
    if (a.launched || this.m.phase !== 'rally') return;
    if (a === this.m.bot) {
      // ¡A las estrellas! deja al rival fuera del punto: su Zona no debe seguir
      // aplicándose ni volver a activarse cuando se registre el punto al aterrizar.
      this.m.zone.left.bot = 0;
      this.m.zoneFx.bot?.stop();
    }
    if (a === this.m.bot) this.m.tut.onRivalSkyLaunch();
    const isPlayer = a === this.m.player;
    a.launched = true;
    a.stun = 99;
    if (isPlayer) stopMotion(this.m.motion);
    this.m.tweens.killTweensOf(a);
    const skyTag = this.m.net2Tag(a); // mi jugador, o (2v2 online, host) un bot: el otro teléfono lo ve salir volando
    if (this.m.net && skyTag) this.m.net.sendAction('sky-launch', skyTag);
    // explosión del ESPECIAL en el cuerpo y golpe de cámara
    const feet = project(a.x, a.y);
    const head = this.m.headPos(a);
    const mid = (feet.sy + head.y) / 2;
    // las estrellas del aturdido no se quedan donde estaba: ya salió volando (y sin niebla de aturdido si es el jugador)
    this.m.dizzy.setVisible(false);
    this.m.dizzyP.setVisible(false);
    this.m.playerDizzy = false;
    if (isPlayer) this.m.stunFog.clear();
    // MÁS IMPACTO al llegarle la pelota: dos explosiones (la segunda, más grande), onda eléctrica, destello blanco de pantalla y
    // una sacudida mucho más fuerte
    powerImpactFx(this.m, 'smash', feet.sx, mid, feet.s * 1.25, this.m.smashFlightEl);
    this.m.time.delayedCall(80, () => powerImpactFx(this.m, 'smash', feet.sx, mid, feet.s * 1.9, this.m.smashFlightEl));
    shockFx(this.m, feet.sx, mid, feet.s * 1.5);
    sfx(this.m, 'electricidad', 0.9);
    const flash = this.m.add.rectangle(0, 0, this.m.scale.width, this.m.scale.height, 0xffffff, 0.8).setOrigin(0).setScrollFactor(0).setDepth(6000).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: flash, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
    this.m.cameras.main.shake(480, 0.045);
    if (isPlayer) navigator.vibrate?.([100, 40, 220, 40, 120]);
    this.m.fire.clear();
    this.m.ball.setPower(false);
    this.skyBallHidden = true; // la pelota "se va" con él (se oculta hasta el punto siguiente)
    // vuelo: sube hacia el cielo y hacia un costado, girando y achicándose (renderActors no lo toca mientras vuela)
    const ch = a.ch;
    const midOff = mid - feet.sy;
    if (!ch.launchPose(midOff / ch.scaleY)) ch.impactStun('smash', 1500, false);
    // el que hizo el punto celebra (pose de victoria) y el marcador de arriba se oculta durante el vuelo
    (isPlayer || a === this.m.ally ? this.m.bot : this.m.player).ch.victory(); // celebra el equipo contrario al que salió volando
    this.m.ui.set('skyHud', { hud: 0 }); // (paso 7, C)
    const cam = this.m.cameras.main;
    const side = feet.sx < cam.worldView.centerX ? -1 : 1;
    const tx = Phaser.Math.Clamp(feet.sx + side * cam.worldView.width * 0.28, cam.worldView.x + 60, cam.worldView.right - 60);
    const ty = cam.worldView.y + 70;
    const s0 = ch.scaleX;
    const s0y = ch.scaleY;
    const FLY = 1900; // ms de vuelo (tras el golpe)
    const SPIN = 1080; // grados por segundo: gira a VELOCIDAD CONSTANTE y no para hasta desaparecer
    const HIT_MS = 130; // el golpe lo congela un instante (impacto) antes de salir disparado
    ch.setDepth(5200);
    ch.shadow.setVisible(false); // la sombra del suelo no vuela con él (se restaura en el punto siguiente)
    this.skyImpactFx(feet.sx, mid, feet.s * VIEW.CHAR_K);
    // golpe: el cuerpo se comprime un instante en el impacto
    this.m.tweens.add({ targets: ch, scaleX: s0 * 1.16, scaleY: s0y * 0.84, duration: HIT_MS / 2, yoyo: true, ease: 'Quad.easeOut' });
    // vuelo: el CENTRO del cuerpo recorre la trayectoria (sube y se aleja hacia un costado) y el personaje gira sobre su centro,
    // no sobre los pies. Una sola animación lineal en el tiempo: el giro no frena ni se acelera; solo la trayectoria y el tamaño se suavizan.
    const c0 = { x: feet.sx, y: mid };
    const fly = ch as unknown as { skyU: number };
    fly.skyU = 0;
    let glowAt = 0;
    if (isPlayer) {
      // (21-11-2026, usuario) a TI te lanza HACIA LA PANTALLA: sales disparado girando hacia la cámara, te haces GIGANTE y pasas de largo
      // (no choca contra la pantalla: la atraviesa y desaparece). Al rival se le sigue viendo irse al cielo.
      const FLY_ME = 1150;
      const tgx = cam.worldView.centerX + side * cam.worldView.width * 0.05;
      const tgy = cam.worldView.centerY - cam.worldView.height * 0.08;
      ch.setDepth(6500); // por encima del marcador y los botones: viene "hacia ti"
      this.m.tweens.add({
        targets: ch,
        skyU: 1,
        delay: HIT_MS,
        duration: FLY_ME,
        ease: 'Linear',
        onUpdate: () => {
          const u = fly.skyU;
          const e = u * u * (3 - 2 * u); // hacia el centro de la pantalla
          const px = c0.x + (tgx - c0.x) * e;
          const py = c0.y + (tgy - c0.y) * e;
          const k = 1 + 13 * Math.pow(u, 2.6); // se acerca: crece cada vez más rápido (perspectiva)
          const ang = side * 900 * ((u * FLY_ME) / 1000);
          ch.setSkyLaunchAngle(ang);
          const rad = (ang * Math.PI) / 180;
          const m = midOff * k;
          ch.setScale(s0 * k, s0y * k).setAngle(ang).setPosition(px + m * Math.sin(rad), py - m * Math.cos(rad));
          // al final ya "pasó" la pantalla: se desvanece mientras sigue creciendo
          ch.setAlpha(u < 0.78 ? 1 : Math.max(0, 1 - (u - 0.78) / 0.22));
          if (u < 0.85 && this.m.time.now - glowAt > 45) {
            glowAt = this.m.time.now;
            const gl = this.m.add.circle(px, py, 24 * Math.min(k, 6), Phaser.Utils.Array.GetRandom([0xfff1b8, 0xffffff, 0xffd23f]), 0.35).setDepth(6490).setBlendMode(Phaser.BlendModes.ADD);
            this.m.tweens.add({ targets: gl, scale: 1.8, alpha: 0, duration: 300, ease: 'Quad.easeOut', onComplete: () => gl.destroy() });
          }
        },
        onComplete: () => {
          ch.setAlpha(0);
          // pasó de largo: ráfaga de aire y un destello suave de toda la pantalla
          const W2 = this.m.scale.width;
          const H2 = this.m.scale.height;
          const wash = this.m.add.rectangle(0, 0, W2, H2, 0xffffff, 0.55).setOrigin(0).setScrollFactor(0).setDepth(6600).setBlendMode(Phaser.BlendModes.ADD);
          this.m.tweens.add({ targets: wash, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => wash.destroy() });
          this.m.cameras.main.shake(260, 0.02);
        },
      });
      if (!remote) this.m.pointTo('bot', '¡BUEN PUNTO!', '#ffd23f');
      return;
    }
    this.m.tweens.add({
      targets: ch,
      skyU: 1,
      delay: HIT_MS,
      duration: FLY,
      ease: 'Linear',
      onUpdate: () => {
        const u = fly.skyU;
        const px = c0.x + (tx - c0.x) * Math.sin((u * Math.PI) / 2); // sube y se va hacia un lado, frenando al alejarse
        const py = c0.y + (ty - c0.y) * (1 - Math.pow(1 - u, 3));
        const k = 1 - 0.96 * u * u; // se achica: se aleja hacia el cielo
        const ang = side * SPIN * ((u * FLY) / 1000);
        ch.setSkyLaunchAngle(ang);
        const rad = (ang * Math.PI) / 180;
        const m = midOff * k; // centro del cuerpo respecto a los pies, ya achicado
        ch.setScale(s0 * k, s0y * k).setAngle(ang).setPosition(px + m * Math.sin(rad), py - m * Math.cos(rad));
        // estela de brillo detrás de él (más pequeña cuanto más lejos)
        if (u < 0.93 && this.m.time.now - glowAt > 45) {
          glowAt = this.m.time.now;
          const gl = this.m.add.circle(px, py, Math.max(4, 30 * k), Phaser.Utils.Array.GetRandom([0xfff1b8, 0xffffff, 0xffd23f]), 0.55).setDepth(5190).setBlendMode(Phaser.BlendModes.ADD);
          this.m.tweens.add({ targets: gl, scale: 0.2, alpha: 0, duration: 340, ease: 'Quad.easeOut', onComplete: () => gl.destroy() });
        }
      },
    });
    this.m.tweens.add({
      targets: ch,
      alpha: 0,
      delay: HIT_MS + FLY - 160,
      duration: 160,
      onComplete: () => {
        // se convierte en un DESTELLO en el cielo: estrella blanca que crece, gira y se apaga, con un "ting"
        const star = this.m.add.star(tx, ty, 4, 4, 26, 0xffffff).setDepth(5300).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2);
        const glow = this.m.add.circle(tx, ty, 18, 0xfff1b8, 0.6).setDepth(5299).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3);
        this.m.tweens.add({ targets: star, scale: 1.4, angle: 90, duration: 260, yoyo: true, hold: 120, ease: 'Back.easeOut', onComplete: () => star.destroy() });
        this.m.tweens.add({ targets: glow, scale: 2.2, alpha: 0, duration: 640, ease: 'Cubic.easeOut', onComplete: () => glow.destroy() });
        skyTwinkleSound(this.m);
      },
    });
    // (02-12-2026, usuario) el RIVAL sale volando: tu jugador se RÍE (emote de risa) y todo lo de la pantalla se oculta (marcador, botones,
    // emotes) hasta el punto siguiente, para que solo se vea el vuelo
    if (a === this.m.bot) {
      this.skyHideUi(true);
      this.m.time.delayedCall(350, () => this.m.sys.isActive() && this.m.emotes.showRemote('happy', () => this.m.headPos(this.m.player), getProfile().skin));
    }
    // (14-11-2026) sin texto sobre el personaje al golpearlo: solo el vuelo y el destello
    // PUNTO seguro para el que lanzó el ESPECIAL (en red lo decide el teléfono del que sale volando)
    // (23-11-2026) el punto es del equipo contrario al que salió volando (el aliado es de tu equipo: punto rival)
    if (!remote) this.m.pointTo(isPlayer || a === this.m.ally ? 'bot' : 'player', '¡BUEN PUNTO!', '#ffd23f');
  }
  /**
   * ¡A LAS ESTRELLAS! (golpe): estrella blanca grande, anillo y rayas de velocidad que salen disparadas del cuerpo en el instante
   * del impacto. `k` = escala del personaje en pantalla. Igual para el usuario, el bot y el rival online (cuelga de skyLaunch).
   */
  private skyImpactFx(x: number, y: number, k: number) {
    const ADD = Phaser.BlendModes.ADD;
    const star = this.m.add.star(x, y, 8, 10 * k, 90 * k, 0xffffff, 0.95).setDepth(5250).setBlendMode(ADD).setScale(0.3);
    this.m.tweens.add({ targets: star, scale: 1.5, angle: 45, alpha: 0, duration: 340, ease: 'Cubic.easeOut', onComplete: () => star.destroy() });
    const ring = this.m.add.circle(x, y, 20 * k, 0xffffff, 0).setStrokeStyle(8 * k, 0xfff1b8, 1).setDepth(5250).setBlendMode(ADD);
    this.m.tweens.add({ targets: ring, scale: 7, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    const g = this.m.add.graphics({ x, y }).setDepth(5251).setBlendMode(ADD);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rand(-0.15, 0.15);
      const r0 = rand(30, 50) * k;
      const r1 = rand(110, 190) * k;
      g.lineStyle(rand(3, 6) * k, i % 2 ? 0xffffff : 0xffd23f, 0.95).lineBetween(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1);
    }
    this.m.tweens.add({ targets: g, scale: 1.7, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
  }
}

