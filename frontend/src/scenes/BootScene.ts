import Phaser from 'phaser';
import { queueUiSounds } from '../fx/uiSound';
import { queueSfx } from '../fx/sfx';
import { TORNADO_ART } from '../fx/hurricaneFx';
import { FONT } from '../ui/theme';
import { UI } from '../ui/ui';
import { prepareWheelFaces, queueWheelFrames } from '../ui/wheelArt';
import { bakeSkins, queueSkinLoads } from '../characters/skins';
import { queuePortraitLoads } from '../characters/portrait';
import { queueNxoSpriteLoads, registerNxoAnims, sheetsOf } from '../objects/NxoActor';
import { getProfile } from '../logic/Profile';
import { preloadRankBadges } from '../ui/RankBadge';
import { bootRanked, myLeague } from '../logic/Ranked';
import { getPlayer } from '../domain/playerStore';
import { isDevMode } from '../domain/devMode';
import { needsOnboarding } from '../domain/operations';



/** Arranque con el logo de Nxo sobre negro, seguido por la pantalla de Rackets Fury. */
export class BootScene extends Phaser.Scene {
  private splashLogo?: Phaser.GameObjects.Image;
  private splashShownAt = 0;

  constructor() {
    super('Boot');
  }

  preload() {
    this.cameras.main.setBackgroundColor('#000000');
    this.splashLogo = undefined;
    if (this.textures.exists('nxo-logo')) {
      this.showSplashLogo();
    } else {
      this.load.once('filecomplete-image-nxo-logo', () => this.showSplashLogo());
      this.load.image('nxo-logo', 'assets/nxo-logo.webp');
    }
    this.load.image('loading-bg', 'assets/loading-bg.webp');
    this.load.image('rackets-fury-title', 'assets/rackets-fury-title-arcade.webp');
    // imágenes de personajes (si existen); si faltan, se usan los personajes vectoriales
    queueSkinLoads(this.load);
    queueSfx(this.load); // sonidos de juego en archivo (fx/sfx.ts)
    queueWheelFrames(this);
    queueUiSounds(this.load); // sonidos de interfaz en mp3 (solo los de UI_SOUND_FILES; el resto se sintetiza)
    queuePortraitLoads(this.load);
    // (25-11-2026) solo TU personaje (de espaldas y de frente): el rival se carga al ir al partido (si falta algo, se usa el dibujo de siempre)
    queueNxoSpriteLoads(this.load, sheetsOf([[getProfile().skin, 'front']])); // (26-11-2026) solo de frente: el arranque carga la mitad
    // recursos del menú: así el menú aparece al instante detrás del cargando
    this.load.image('menu-bg', 'assets/menu-bg.webp');
    // (17-11-2026) moneda: imagen moneda-1.webp (textura global de la moneda)
    if (!this.textures.exists('coin-1')) this.load.image('coin-1', 'assets/moneda-1.webp');
    // (18-11-2026) TORNADO de la ULTI LEGENDARIA HURACÁN (8 cuadros de 192 × 256, fx/hurricaneFx.ts TornadoSprite)
    if (!this.textures.exists(TORNADO_ART.key)) this.load.spritesheet(TORNADO_ART.key, TORNADO_ART.file, { frameWidth: TORNADO_ART.w, frameHeight: TORNADO_ART.h });
    // (17-11-2026) DINERO: billete (1) y fardo chico (más de 1), globales (ruleta, menú, tienda)
    if (!this.textures.exists('cash-1')) this.load.image('cash-1', 'assets/dinero-virtual-1.webp');
    if (!this.textures.exists('cash-pack')) this.load.image('cash-pack', 'assets/dinero-fardo-chico.webp');
    // (17-11-2026) COFRE por nivel (normal / oro / épico): menú (ChestButton) y ruleta (ui/wheelArt.chestImage)
    (['normal', 'oro', 'epico'] as const).forEach((n, i) => {
      if (!this.textures.exists(`chest-${i}`)) this.load.image(`chest-${i}`, `assets/cofre-${n}.webp`);
    });
    this.load.audio('vs', 'mp3/vs.m4a'); // sonido de la pantalla VS (la cache de audio es global)
    // (25-11-2026) los ambientes ya no se cargan aquí: solo el del partido (MatchmakingScene / MatchScene, queueAmbiente)
    bootRanked(); // partida Ranked a medias = abandono; cierre de semana / mes
    preloadRankBadges(this.load, [myLeague()]); // solo la del rango actual
  }

  private showSplashLogo() {
    const { width, height } = this.scale;
    const logo = this.add.image(width / 2, height / 2, 'nxo-logo');
    logo.setScale(Math.min(width * 0.72, 620) / logo.width);
    this.splashLogo = logo;
    this.splashShownAt = performance.now();
  }

  create() {
    prepareWheelFaces(this);
    bakeSkins(this);
    registerNxoAnims(this);

    const logo = this.splashLogo;
    if (!logo) {
      this.showLoadingScreen();
      return;
    }

    this.tweens.add({
      targets: logo,
      alpha: 0,
      delay: Math.max(0, 850 - (performance.now() - this.splashShownAt)),
      duration: 180,
      onComplete: () => {
        logo.destroy();
        this.splashLogo = undefined;
        this.showLoadingScreen();
      },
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

    // "CARGANDO…" + barra
    const label = this.add
      .text(W / 2, H * 0.88, 'CARGANDO', { fontFamily: FONT, fontSize: '26px', color: '#dff2ff' })
      .setOrigin(0.5)
      .setLetterSpacing(6);
    let dots = 0;
    this.time.addEvent({ delay: 350, loop: true, callback: () => { dots = (dots + 1) % 4; label.setText('CARGANDO' + '.'.repeat(dots)); } });

    const bw = Math.min(440, W * 0.66);
    const bh = 26;
    const bx = W / 2 - bw / 2;
    const by = H * 0.91;
    const r = bh / 2;
    // riel oscuro con borde cyan
    const rail = this.add.graphics();
    rail.fillStyle(0x071326, 1).fillRoundedRect(bx - 3, by - 3, bw + 6, bh + 6, r + 3);
    rail.lineStyle(2, UI.cyan, 0.7).strokeRoundedRect(bx - 3, by - 3, bw + 6, bh + 6, r + 3);

    const bar = this.add.graphics();
    // punta: línea vertical de neón (núcleo blanco + halo cyan aditivo)
    const tip = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const pct = this.add.text(W / 2, by + bh + 26, '0%', { fontFamily: FONT, fontSize: '22px', color: '#dff2ff' }).setOrigin(0.5);
    const state = { p: 0 };
    const drawBar = () => {
      const fw = Math.max(bh, bw * state.p);
      bar.clear();
      // relleno degradado azul→cyan
      bar.fillStyle(0x1b6ff0, 1).fillRoundedRect(bx, by, fw, bh, r);
      bar.fillStyle(UI.cyan, 1).fillRoundedRect(bx, by, fw, bh * 0.5, r);
      bar.fillStyle(0xffffff, 0.85).fillRoundedRect(bx + 4, by + 3, Math.max(0, fw - 8), 4, 2); // brillo superior
      // línea de neón en el borde del relleno (dentro de la barra, sobresale arriba y abajo)
      const x = Math.min(bx + fw - 3, bx + bw - 3);
      tip.clear();
      tip.fillStyle(UI.cyan, 0.14).fillRoundedRect(x - 9, by - 14, 18, bh + 28, 9);
      tip.fillStyle(UI.cyan, 0.3).fillRoundedRect(x - 5, by - 11, 10, bh + 22, 5);
      tip.fillStyle(UI.cyan, 0.75).fillRoundedRect(x - 2.5, by - 9, 5, bh + 18, 2.5);
      tip.fillStyle(0xffffff, 1).fillRoundedRect(x - 1, by - 7, 2, bh + 14, 1);
      pct.setText(`${Math.round(state.p * 100)}%`);
    };
    drawBar();

    // parpadeo sutil del neón
    this.tweens.add({ targets: tip, alpha: { from: 1, to: 0.7 }, delay: 400, duration: 110, yoyo: true, repeat: -1, repeatDelay: 900, ease: 'Stepped' });

    const fontReady = document.fonts ? document.fonts.load(`40px "Lilita One"`).catch(() => undefined) : Promise.resolve();
    this.tweens.add({
      targets: state,
      p: 1,
      delay: 150,
      duration: 1900,
      ease: 'Cubic.easeInOut',
      onUpdate: drawBar,
      onComplete: () => {
        fontReady.then(() => this.crossfadeToMenu());
      },
    });
  }

  /**
   * Transición sin negro: el menú arranca DEBAJO del cargando y el cargando se vuelve
   * transparente hasta desaparecer.
   */
  private crossfadeToMenu() {
    const cam = this.cameras.main;
    // (24-11-2026, usuario) cuenta nueva: primero la pantalla de inicio (nombre de usuario y personaje)
    const first = needsOnboarding(getPlayer(), isDevMode()) ? 'Login' : 'Menu'; // (27-11-2026) cuenta nueva: INICIAR SESIÓN y luego la pantalla de inicio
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
