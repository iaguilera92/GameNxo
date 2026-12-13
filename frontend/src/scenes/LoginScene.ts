import Phaser from 'phaser';
import { FONT } from '../ui/theme';
import { arcadeButton } from '../ui/modeButtons';
import { startIntroMusic } from '../fx/introMusic';
import { uiSound } from '../fx/uiSound';
import { authButtons } from '../ui/authButtons';
import { PROVIDER_NAME, type AuthProvider } from '../domain/account';
import { currentSession, linkAccount, loginWith, markLoginChosen, providerReady, startSession, type LinkResult } from '../net/session';
import { syncNow } from '../net/profileSync';
import { preloadFacebook } from '../net/facebookProof';
import { preloadGoogle } from '../net/googleProof';
import { getPlayer } from '../domain/playerStore';
import { needsOnboarding } from '../domain/operations';
import { isDevMode } from '../domain/devMode';

/**
 * (27-11-2026, usuario) INICIAR SESIÓN: la primera pantalla de una cuenta nueva (antes de "¿Cómo te llamas?"). Cuatro botones:
 * FACEBOOK, GOOGLE, uno partido en dos (APPLE | GOOGLE PLAY) e INVITADO. Hoy solo funciona INVITADO (sigue a la pantalla de inicio y
 * al tutorial, como siempre); los demás avisan "Pronto": falta el servidor de cuentas (docs/BASE-DE-DATOS.md, sin decidir el servicio).
 * No guarda nada: sale mientras la cuenta no haya terminado la pantalla de inicio (needsOnboarding).
 * (10-12-2026, usuario) FACEBOOK (con el plugin en el APK): primero intenta VINCULARLO al invitado que este teléfono ya creó (así un
 * jugador nuevo no deja una cuenta suelta); si ese Facebook ya tiene cuenta (409), ENTRA a esa (otro teléfono: recupera su progreso).
 * Después sigue a la pantalla de inicio o, si la cuenta ya la hizo, al MENÚ.
 */
export class LoginScene extends Phaser.Scene {
  constructor() {
    super('Login');
  }

  preload() {
    if (!this.textures.exists('menu-bg')) this.load.image('menu-bg', 'assets/menu-bg.webp');
    if (!this.textures.exists('rackets-fury-logo')) this.load.image('rackets-fury-logo', 'assets/rackets-fury-title-arcade.webp');
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;
    void preloadFacebook(); // (10-12-2026) web: el SDK de Facebook listo antes de tocar el botón
    void preloadGoogle(); // (cambio 815) web: Google Identity Services listo antes de tocar el botón
    this.lockLayer = undefined; // (cambio 811) la escena se reabre: nada bloqueado
    this.authBtns = [];
    this.dimmable = [];
    this.busy = false;
    startIntroMusic(this);
    if (this.textures.exists('menu-bg')) {
      const bg = this.add.image(W / 2, H, 'menu-bg').setOrigin(0.5, 1);
      bg.setScale(Math.max(W / bg.width, H / bg.height));
    }
    this.add.rectangle(0, 0, W, H, 0x04122e, 0.72).setOrigin(0);
    this.cameras.main.fadeIn(300, 0, 0, 0);

    // logo y título
    let y = H * 0.17;
    if (this.textures.exists('rackets-fury-logo')) {
      const logo = this.add.image(W / 2, y, 'rackets-fury-logo');
      logo.setScale(Math.min(W * 0.7, 520) / logo.width);
      y += (logo.displayHeight / 2) + 40;
    } else y += 60;
    this.add.text(W / 2, y + 20, 'INICIAR SESIÓN', { fontFamily: FONT, fontSize: '44px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 8 }).setOrigin(0.5).setLetterSpacing(2);
    this.add.text(W / 2, y + 70, 'Guarda tu progreso y juega en cualquier teléfono', { fontFamily: FONT, fontSize: '20px', color: '#9fb4e0' }).setOrigin(0.5);

    // botones
    const bw = Math.min(520, W - 80);
    const bh = 84;
    const gap = 22;
    let by = Math.max(y + 170, H * 0.46);
    by = authButtons(this, null, W / 2, by - bh / 2, bw, (p) => void this.provider(p), bh, gap, this.authBtns) + gap + 18 + bh / 2;
    // INVITADO: entra como siempre (nombre y personaje, después el tutorial)
    const guestBtn = this.add.existing(arcadeButton(this, W / 2, by + 10, bw, 92, 'JUGAR COMO INVITADO', () => this.guest(), { palette: 'yellow', noShadow: true }));
    const guestHint = this.add.text(W / 2, by + 78, 'Podrás vincular tu cuenta más tarde en AJUSTES', { fontFamily: FONT, fontSize: '17px', color: '#8ea8da' }).setOrigin(0.5);
    this.spotDx = bw / 2 - 46; // (cambio 815) el "cargando" gira en el botón tocado, a la derecha del nombre
    this.dimmable = [guestBtn, guestHint]; // (cambio 815) INVITADO se apaga siempre; de los botones de cuenta, todos menos el tocado
  }

  private guest() {
    uiSound(this, 'play');
    markLoginChosen(); // (cambio 866) ya eligió cómo entrar: no se vuelve a preguntar al abrir el juego
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Onboarding'));
  }

  private busy = false;
  private spotDx = 0;
  private lockLayer?: Phaser.GameObjects.Container;
  private authBtns: Phaser.GameObjects.Container[] = [];
  /** (10-12-2026, usuario, cambio 813) botones que se ven APAGADOS (transparentes) mientras se entra con una plataforma */
  private dimmable: Phaser.GameObjects.GameObject[] = [];

  /**
   * (10-12-2026, usuario, cambio 811) mientras se entra con una plataforma: TODOS los botones bloqueados (una capa invisible encima, también
   * INVITADO) y el círculo de "cargando" girando en el botón tocado. Se libera si hay error o se cancela; si entra, sigue bloqueado hasta
   * cambiar de pantalla.
   */
  private lock(on: boolean, p?: AuthProvider) {
    this.lockLayer?.destroy();
    this.lockLayer = undefined;
    // (cambio 815) botón tocado: FACEBOOK es el 1.º, GOOGLE el 2.º (APPLE | GOOGLE PLAY aún no entran)
    const tapped = p === 'facebook' ? this.authBtns[0] : p === 'google' ? this.authBtns[1] : undefined;
    for (const o of [...this.authBtns.filter((b) => b !== tapped), ...this.dimmable]) {
      if (!o.active) continue;
      this.tweens.killTweensOf(o);
      this.tweens.add({ targets: o, alpha: on ? 0.3 : 1, duration: 150 }); // apagados: se notan NO apretables
    }
    if (!on) return;
    const W = this.scale.width;
    const H = this.scale.height;
    const block = this.add.zone(0, 0, W, H).setOrigin(0).setInteractive();
    const layer = this.add.container(0, 0, [block]).setDepth(40);
    if (tapped) {
      const x = tapped.x + this.spotDx;
      const y = tapped.y;
      const g = this.add.graphics({ x, y });
      // (cambio 880, usuario) en el botón de GOOGLE (blanco) el cargando va en gris oscuro; en FACEBOOK (azul), blanco como siempre
      const spin = p === 'google' ? 0x3c4043 : 0xffffff;
      g.lineStyle(5, spin, 0.25).strokeCircle(0, 0, 17);
      g.lineStyle(5, spin, 1).beginPath().arc(0, 0, 17, -Math.PI / 2, Math.PI * 0.25, false).strokePath();
      layer.add(g);
      this.tweens.add({ targets: g, angle: 360, duration: 800, repeat: -1 });
    }
    this.lockLayer = layer;
  }

  /** entrar con una plataforma (Facebook o Google): vincular al invitado de este teléfono o, si ya tiene cuenta, entrar a ella */
  private async provider(p: AuthProvider) {
    if (this.busy) return;
    if (!providerReady(p)) return this.toast(`${PROVIDER_NAME[p]}: próximamente`);
    this.busy = true;
    this.toast('Conectando…');
    this.lock(true, p);
    let entered = false;
    try {
      if (!currentSession().token) await startSession();
      let r: LinkResult = currentSession().token ? await linkAccount(p) : { kind: 'sin_conexion' };
      if (r.kind === 'otra_cuenta' || r.kind === 'sin_conexion') r = await loginWith(p); // ya tiene cuenta (otro teléfono) o sin sesión de invitado
      if (r.kind !== 'ok' && r.kind !== 'ya_vinculada') {
        console.warn('[entrar con plataforma]', p, r); // (cambio 806) para ver en la consola por qué no entró
        this.toast(r.kind === 'cancelado' ? ` cancelado o sin respuesta. Toca otra vez` : r.kind === 'sin_conexion' ? 'Sin conexión con el servidor' : `No se pudo entrar (${r.kind === 'error' ? r.code : r.kind}). Inténtalo más tarde`);
        return;
      }
      // el perfil de esa cuenta (o este, si se vinculó). (10-12-2026, usuario, cambio 812) si la cuenta YA TIENE AVANCE, el perfil del
      // servidor reemplaza al del teléfono (onboarding_listo, nivel, ítems…) y needsOnboarding da false: va al MENÚ donde quedó (nivel 3 con
      // su tutorial, nivel 20…), no a ¿CÓMO TE LLAMAS?. Si no se pudo bajar el perfil, NO sigue (iría a ¿CÓMO TE LLAMAS? con una cuenta
      // que quizá tiene avance): avisa y se liberan los botones para reintentar
      if (!(await syncNow())) {
        console.warn('[entrar con plataforma] no se pudo bajar el perfil de la cuenta');
        this.toast('No se pudo cargar tu progreso. Toca otra vez');
        return;
      }
      if (!this.scene.isActive()) return;
      entered = true; // sigue bloqueado hasta la pantalla siguiente
      markLoginChosen(); // (cambio 866) sesión iniciada: al volver a abrir el juego no se pregunta otra vez
      uiSound(this, 'play');
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(needsOnboarding(getPlayer(), isDevMode()) ? 'Onboarding' : 'Menu'));
    } finally {
      this.busy = false;
      if (!entered && this.scene.isActive()) this.lock(false); // error o cancelado: se liberan los botones
    }
  }

  /**
   * (cambio 863, usuario: "que no se pueda spamear") UN solo aviso a la vez: el mismo texto mientras se ve no se repite (tocar APPLE o
   * GOOGLE PLAY muchas veces ya no apila "próximamente"); uno distinto reemplaza al anterior.
   */
  private lastToast?: Phaser.GameObjects.Text;
  private toast(msg: string) {
    const prev = this.lastToast;
    if (prev?.active && prev.text === msg && prev.alpha > 0.5) return;
    if (prev?.active) {
      this.tweens.killTweensOf(prev);
      prev.destroy();
    }
    const t = this.add.text(this.scale.width / 2, this.scale.height - 120, msg, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setDepth(50);
    this.lastToast = t;
    this.tweens.add({ targets: t, alpha: 0, delay: 3000, duration: 400, onComplete: () => t.destroy() }); // (cambio 806) 3 s (antes 1,3)
  }
}
