import Phaser from 'phaser';
import { queueUiSounds } from '../fx/uiSound';
import { queueSfx } from '../fx/sfx';
import { TORNADO_ART, TORNADO_SPIN_LIGHTNING } from '../fx/hurricaneFx';
import { TORNADO_TAKEOFF_DUST } from '../fx/defensiveFx';
import { ULTI_CHARGE_ART } from '../fx/SmashCinematic';
import { FONT } from '../ui/theme';
import { prepareWheelFaces, queueWheelFrames } from '../ui/wheelArt';
import { bakeSkins, queueSkinLoads } from '../characters/skins';
import { queuePortraitLoads } from '../characters/portrait';
import { queueNxoSpriteLoads, registerNxoAnims, sheetsOf } from '../objects/NxoActor';
import { getProfile } from '../logic/Profile';
import { preloadRankBadges } from '../ui/RankBadge';
import { bootRanked, myLeague } from '../logic/Ranked';
import { getPlayer } from '../domain/playerStore';
import { isDevMode, isDevTutorialTest } from '../domain/devMode';
import { needsOnboarding } from '../domain/operations';
import { serverUrl } from '../net/config';
import { backToLogin, loginChosen, sessionLost, startSession } from '../net/session';
import { syncNow } from '../net/profileSync';
import { arcadeButton } from '../ui/modeButtons';



/** Arranque con el logo de Nxo sobre negro, seguido por la pantalla de Rackets Fury. */
export class BootScene extends Phaser.Scene {
  private splash?: { logo: Phaser.GameObjects.Image; centeredAt: Promise<number> };

  constructor() {
    super('Boot');
  }

  preload() {
    this.cameras.main.setBackgroundColor('#000000');
    this.splash = undefined;
    if (this.textures.exists('nxo-logo')) {
      this.showSplashLogo();
    } else {
      this.load.once('filecomplete-image-nxo-logo', () => this.showSplashLogo());
      this.load.image('nxo-logo', 'assets/nxo-logo.webp');
    }
    this.load.image('loading-bg', 'assets/portada.webp'); // (30-11-2026, usuario) portada nueva (antes loading-bg.webp; fuente: personajes/Personajes/portada.png)
    this.load.image('rackets-fury-title', 'assets/rackets-fury-title-arcade.webp');
    // imágenes de personajes (si existen); si faltan, se usan los personajes vectoriales
    queueSkinLoads(this.load);
    queueSfx(this.load); // sonidos de juego en archivo (fx/sfx.ts)
    queueWheelFrames(this);
    queueUiSounds(this.load); // sonidos de interfaz en mp3 (solo los de UI_SOUND_FILES; el resto se sintetiza)
    // Sonidos de MatchScene: se precargan durante la portada para que la entrada al partido no espere audio.
    for (const [key, file] of [
      ['marcador', 'mp3/marcador.mp3'],
      ['cargando', 'mp3/cargando.mp3'],
      ['nagi-2', 'mp3/nagi-2.mp3'], // (09-12-2026, peso: antes .m4a 205 kbps; original en _temp/respaldo_oficial/audio/)
      ['inferno-hit', 'mp3/inferno.mp3'],
      ['golpe-fuerte', 'mp3/golpe-fuerte.mp3'],
      ['especial', 'mp3/especial.mp3'],
      ['combo', 'mp3/combo.mp3'],
    ] as const) if (!this.cache.audio.exists(key)) this.load.audio(key, file);
    queuePortraitLoads(this.load);
    // (25-11-2026) solo TU personaje (de espaldas y de frente): el rival se carga al ir al partido (si falta algo, se usa el dibujo de siempre)
    queueNxoSpriteLoads(this.load, sheetsOf([[getProfile().skin, 'front']])); // (26-11-2026) solo de frente: el arranque carga la mitad
    // recursos del menú: así el menú aparece al instante detrás del cargando
    this.load.image('menu-bg', 'assets/menu-bg.webp');
    // (17-11-2026) moneda: imagen moneda-1.webp (textura global de la moneda)
    if (!this.textures.exists('coin-1')) this.load.image('coin-1', 'assets/moneda-1.webp');
    // (18-11-2026) TORNADO de la ULTI LEGENDARIA HURACÁN (8 cuadros de 192 × 256, fx/hurricaneFx.ts TornadoSprite)
    if (!this.textures.exists(TORNADO_ART.key)) this.load.spritesheet(TORNADO_ART.key, TORNADO_ART.file, { frameWidth: TORNADO_ART.w, frameHeight: TORNADO_ART.h });
    const lightning = TORNADO_SPIN_LIGHTNING;
    if (!this.textures.exists(lightning.key)) {
      this.load.spritesheet(lightning.key, lightning.file, { frameWidth: lightning.w, frameHeight: lightning.h });
    }
    const takeoff = TORNADO_TAKEOFF_DUST;
    if (!this.textures.exists(takeoff.key)) {
      this.load.spritesheet(takeoff.key, takeoff.file, { frameWidth: takeoff.w, frameHeight: takeoff.h });
    }
    const charge = ULTI_CHARGE_ART;
    if (!this.textures.exists(charge.key)) {
      this.load.spritesheet(charge.key, charge.file, { frameWidth: charge.w, frameHeight: charge.h });
    }
    // (17-11-2026) DINERO: billete (1) y fardo chico (más de 1), globales (ruleta, menú, tienda)
    if (!this.textures.exists('cash-1')) this.load.image('cash-1', 'assets/dinero-virtual-1.webp');
    if (!this.textures.exists('cash-pack')) this.load.image('cash-pack', 'assets/dinero-fardo-chico.webp');
    // (04-12-2026, usuario) REGALO del PREMIO DIARIO, también en la ruleta (sector y premio del cosmético)
    if (!this.textures.exists('daily-gift-art')) this.load.image('daily-gift-art', 'assets/regalo.webp');
    // (17-11-2026) COFRE por nivel (normal / oro / épico): menú (ChestButton) y ruleta (ui/wheelArt.chestImage)
    (['normal', 'oro', 'epico'] as const).forEach((n, i) => {
      if (!this.textures.exists(`chest-${i}`)) this.load.image(`chest-${i}`, `assets/cofre-${n}.webp`);
    });
    this.load.audio('vs', 'mp3/vs.mp3'); // sonido de la pantalla VS (la cache de audio es global)
    // (25-11-2026) los ambientes ya no se cargan aquí: solo el del partido (MatchmakingScene / MatchScene, queueAmbiente)
    bootRanked(); // partida Ranked a medias = abandono; cierre de semana / mes
    preloadRankBadges(this.load, [myLeague()]); // solo la del rango actual
  }

  private showSplashLogo() {
    const { width, height } = this.scale;
    const logo = this.add.image(0, height / 2, 'nxo-logo');
    logo.setScale(Math.min(width * 0.72, 620) / logo.width);
    logo.setX(width + logo.displayWidth / 2).setAlpha(0);
    const centeredAt = new Promise<number>((resolve) => {
      this.tweens.add({
        targets: logo,
        x: width / 2,
        alpha: 1,
        duration: 400,
        ease: 'Cubic.easeOut',
        onComplete: () => resolve(performance.now()),
      });
    });
    this.splash = { logo, centeredAt };
  }

  create() {
    prepareWheelFaces(this);
    bakeSkins(this);
    registerNxoAnims(this);

    if (!this.splash) {
      this.showLoadingScreen();
      return;
    }

    const { logo, centeredAt } = this.splash;
    void centeredAt.then((time) => {
      this.tweens.add({
        targets: logo,
        x: -logo.displayWidth / 2,
        alpha: 0,
        delay: Math.max(0, 850 - (performance.now() - time)),
        duration: 350,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          logo.destroy();
          this.splash = undefined;
          this.showLoadingScreen();
        },
      });
    });
  }

  private showLoadingScreen() {
    const W = this.scale.width;
    const H = this.scale.height;
    this.cameras.main.fadeIn(350, 0, 0, 0);

    if (this.textures.exists('loading-bg')) {
      const bg = this.add.image(W / 2, H / 2, 'loading-bg');
      bg.setScale(Math.max(W / bg.width, H / bg.height));
    }

    if (this.textures.exists('rackets-fury-title')) {
      const title = this.add.image(W / 2, H * 0.105, 'rackets-fury-title');
      title.setScale(Math.min(W * 0.82 / title.width, H * 0.15 / title.height, 640 / title.width));
    }

    const bw = Math.min(440, W * 0.66);
    // (01-12-2026, usuario) barra de portada más alta para que la carga se lea como un elemento principal.
    const bh = 44;
    const bx = W / 2 - bw / 2;
    const by = H * 0.91;
    const r = bh / 2;
    // Riel azul noche con borde dorado.
    const rail = this.add.graphics();
    rail.fillStyle(0x020721, 0.8).fillRoundedRect(bx - 5, by - 3, bw + 10, bh + 10, r + 5);
    rail.fillStyle(0x111c46, 1).fillRoundedRect(bx - 3, by - 3, bw + 6, bh + 6, r + 3);
    rail.lineStyle(2, 0xeeb653, 0.9).strokeRoundedRect(bx - 3, by - 3, bw + 6, bh + 6, r + 3);

    const bar = this.add.graphics();
    // (03-12-2026, usuario) el % más grande (antes 28 px)
    const pct = this.add.text(W / 2, by + bh + 38, '0%', {
      fontFamily: FONT, fontSize: '40px', color: '#ffce62', stroke: '#050d2c', strokeThickness: 6,
    }).setOrigin(0.5);
    const state = { p: 0 };
    // (09-12-2026, usuario: "la barra del 100 % está por encima de sus bordes") todo lo de la barra queda DENTRO del riel: relleno con 3 px de margen
    // y el destello de la punta con el radio menor que la mitad del alto y el centro sin pasar de los extremos
    const ix = bx + 3;
    const iy = by + 3;
    const iw = bw - 6;
    const ih = bh - 6;
    const ir = ih / 2;
    const drawBar = () => {
      const fw = iw * state.p;
      bar.clear();
      if (fw > 0) {
        bar.fillStyle(0xe99520, 1).fillRoundedRect(ix, iy, fw, ih, Math.min(ir, fw / 2));
        // (09-12-2026, usuario: "la de arriba queda fuera de los bordes") el brillo de arriba va DENTRO de la barra: más corto que ella por los dos lados
        // (lo que mide su curva) y con esquinas redondas enteras, así no asoma por las puntas redondeadas
        const hx = ix + ir * 0.55;
        const hw = fw - ir * 1.1;
        const hh = ir * 0.62;
        if (hw > 2) bar.fillStyle(0xffd66b, 1).fillRoundedRect(hx, iy + ir * 0.16, hw, hh, Math.min(hh / 2, hw / 2));
      }
      // Sin pelota: un destello blanco-dorado guía el avance de la carga (sin salirse del riel).
      const x = Phaser.Math.Clamp(ix + fw, ix + ir * 0.6, ix + iw - ir * 0.6);
      const y = iy + ir;
      const pulse = 1 + Math.sin(state.p * Math.PI * 8) * 0.08;
      bar.fillStyle(0xffc84f, 0.14).fillCircle(x, y, (ir - 1) * pulse);
      bar.fillStyle(0xffee91, 0.34).fillCircle(x, y, ir * 0.58 * pulse);
      bar.fillStyle(0xffffff, 0.92).fillCircle(x, y, ir * 0.3 * pulse);
      bar.fillStyle(0xfff4b0, 1).fillCircle(x, y, ir * 0.14 * pulse);
      pct.setText(`${Math.round(state.p * 100)}%`);
    };    drawBar();

    const fontReady = document.fonts ? document.fonts.load(`40px "Lilita One"`).catch(() => undefined) : Promise.resolve();
    this.tweens.add({
      targets: state,
      p: 1,
      delay: 150,
      duration: 1900,
      ease: 'Cubic.easeInOut',
      onUpdate: drawBar,
      onComplete: () => {
        fontReady.then(() => void this.waitServer());
      },
    });
  }

  /**
   * (10-12-2026, usuario, cambio 833) SIN SERVIDOR NO SE ENTRA: al terminar el cargando se comprueba el servidor y, con cuenta, la sesión y
   * el perfil. Si falla, la portada se queda y sale la alerta PROBLEMAS DE CONEXIÓN con REINTENTAR (también reintenta sola al volver la red).
   * El MODO DESARROLLO no usa el servidor: entra siempre.
   */
  private async serverReady(): Promise<boolean> {
    if (isDevMode() || isDevTutorialTest()) return true;
    const base = serverUrl();
    if (!base) return false;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 7000);
    try {
      const r = await fetch(`${base}/api/health`, { signal: ctl.signal, cache: 'no-store' });
      if (!r.ok) return false;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
    // cuenta nueva: la crea INICIAR SESIÓN. (cambio 866) Si ya se inició sesión en este teléfono, se baja el progreso de la cuenta aunque
    // el perfil local parezca nuevo (no se vuelve a preguntar cómo entrar)
    if (needsOnboarding(getPlayer(), false) && !loginChosen()) return true;
    const s = await startSession();
    // (cambio 843) la cuenta guardada ya no sirve (BD nueva, cuenta borrada o Google / Facebook no renovó solo): el servidor contestó, así
    // que NO es falta de conexión. Se olvida lo local y se abre INICIAR SESIÓN (antes quedaba "PROBLEMAS DE CONEXIÓN" para siempre)
    if (sessionLost(s)) {
      await backToLogin();
      return new Promise<boolean>(() => undefined);
    }
    if (!s.account) return false;
    return syncNow(); // el progreso de la cuenta, antes de entrar
  }

  private checking = false;
  private async waitServer() {
    if (this.checking) return;
    this.checking = true;
    const ok = await this.serverReady();
    this.checking = false;
    if (!this.sys.isActive()) return;
    if (ok) return this.crossfadeToMenu();
    this.connectionAlert();
  }

  private connectionAlert() {
    const W = this.scale.width;
    const H = this.scale.height;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const retry = () => {
      window.removeEventListener('online', retry);
      if (!objs[0]?.active) return;
      objs.forEach((o) => o.destroy());
      void this.waitServer();
    };
    // (cambio 844, usuario) diseño simple pero más cuidado: panel con franja de color arriba, ícono de wifi tachado en una chapa que late,
    // título, línea, mensaje, REINTENTAR y un aviso pequeño de que se reintenta solo. Todo dibujado una vez (sin Graphics por cuadro)
    const shade = this.add.rectangle(0, 0, W, H, 0x02060f, 0.7).setOrigin(0).setDepth(50).setInteractive();
    const pw = Math.min(580, W - 60);
    const ph = 400;
    const R = 28;
    const ACCENT = 0xff6b6b;
    const box = this.add.container(W / 2, H / 2).setDepth(51);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.45).fillRoundedRect(-pw / 2 + 5, -ph / 2 + 10, pw, ph, R); // sombra
    g.fillStyle(0x0b1733, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, R);
    g.fillStyle(0x15244d, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, 128, { tl: R, tr: R, bl: 0, br: 0 }); // franja de arriba
    g.fillStyle(ACCENT, 0.9).fillRect(-pw / 2, -ph / 2 + 126, pw, 3);
    g.lineStyle(3, 0x2c4386, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, R);
    box.add(g);
    // ícono: chapa redonda con el wifi y la raya que lo tacha
    const iconY = -ph / 2 + 66;
    const badge = this.add.container(0, iconY);
    const ig = this.add.graphics();
    ig.fillStyle(ACCENT, 0.16).fillCircle(0, 0, 46);
    ig.lineStyle(3, ACCENT, 0.9).strokeCircle(0, 0, 46);
    ig.lineStyle(6, 0xffffff, 0.95);
    for (const r of [10, 21, 32]) ig.beginPath().arc(0, 14, r, Math.PI * 1.22, Math.PI * 1.78).strokePath();
    ig.fillStyle(0xffffff, 1).fillCircle(0, 14, 4.5);
    ig.lineStyle(9, 0x15244d, 1).beginPath().moveTo(-24, -22).lineTo(24, 22).strokePath(); // corte bajo la raya
    ig.lineStyle(5, ACCENT, 1).beginPath().moveTo(-24, -22).lineTo(24, 22).strokePath();
    badge.add(ig);
    box.add(badge);
    const pulse = this.tweens.add({ targets: badge, scale: 1.06, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    badge.once(Phaser.GameObjects.Events.DESTROY, () => pulse.remove()); // el latido se va con la alerta
    box.add(this.add.text(0, -ph / 2 + 168, 'PROBLEMAS DE CONEXIÓN', { fontFamily: FONT, fontSize: '30px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(1));
    box.add(this.add.text(0, -ph / 2 + 226, 'No pudimos conectar con el servidor.\nRevisa tu internet e inténtalo otra vez.', { fontFamily: FONT, fontSize: '20px', color: '#c5d8ff', align: 'center', lineSpacing: 8, wordWrap: { width: pw - 60 } }).setOrigin(0.5));
    box.add(arcadeButton(this, 0, ph / 2 - 84, Math.min(300, pw - 120), 74, 'REINTENTAR', retry, { palette: 'yellow', noShadow: true, shape: 'rounded' }));
    box.add(this.add.text(0, ph / 2 - 28, 'Se reintenta solo al volver la conexión', { fontFamily: FONT, fontSize: '16px', color: '#7f95c9' }).setOrigin(0.5));
    box.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    objs.push(shade, box);
    window.addEventListener('online', retry);
  }

  /**
   * Transición sin negro: el menú arranca DEBAJO del cargando y el cargando se vuelve
   * transparente hasta desaparecer.
   */
  private crossfadeToMenu() {
    const cam = this.cameras.main;
    // (24-11-2026, usuario) cuenta nueva: primero la pantalla de inicio (nombre de usuario y personaje)
    const first = needsOnboarding(getPlayer(), isDevMode()) ? (loginChosen() ? 'Onboarding' : 'Login') : 'Menu'; // (cambio 866) sesión ya iniciada: directo a ¿CÓMO TE LLAMAS?
    // (27-11-2026) cuenta nueva: INICIAR SESIÓN y luego la pantalla de inicio
    const menu = this.scene.get(first);
    menu.events.once(Phaser.Scenes.Events.CREATE, () => {      // el menú hace su propio fadeIn desde negro: se espera a que termine (queda oculto bajo el cargando)
      this.time.delayedCall(300, () => {
        cam.setBackgroundColor('rgba(0,0,0,0)');
        this.tweens.add({
          targets: cam,
          alpha: 0,
          duration: 650,
          ease: 'Quad.easeInOut',
          onComplete: () => this.scene.stop(),
        });
      });
    });
    this.scene.launch(first);
    this.scene.bringToTop(); // el cargando sigue encima mientras se desvanece
  }
}
