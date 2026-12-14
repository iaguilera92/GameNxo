import { ed, SCENE } from './_bhelp.mjs';
ed(SCENE, [
  [`  private apocHideUi(on: boolean, fadeMs = 0) {
    if (on) {
      if (this.apocHidden.length) return;
      const list = [this.serveNormalBtn, this.serveSpinBtn, this.dashBtn, this.smashBtn, this.emotes.button, this.surrenderBtn, this.autoBtn, this.comboHud, this.skinBtn, this.rivalComboBtn, this.testBtn, this.duelTestBtn, this.skyMeBtn, this.controlsBackdrop] as unknown as ((Phaser.GameObjects.Components.Visible & Partial<Phaser.GameObjects.Components.Alpha>) | undefined)[];
      for (const o of list) {
        if (!o) continue;
        const a = o.alpha ?? 1;
        this.apocHidden.push({ o, was: o.visible, a });
        this.tweens.killTweensOf(o);
        if (fadeMs > 0 && o.visible && o.setAlpha) this.tweens.add({ targets: o, alpha: 0, duration: fadeMs, onComplete: () => o.setVisible(false).setAlpha?.(a) });
        else o.setVisible(false);
      }
      this.emotes.setVisible(false);
      this.joy.release();
      this.joy.setHidden(true);
      this.apocJoyHidden = true;`, `  /** (paso 7, B) lo que se oculta por el árbitro ('apocUi'; se va armando: los que se funden, al terminar su fundido) */
  private apocUiReq: UiRequest = {};
  private apocHideUi(on: boolean, fadeMs = 0) {
    if (on) {
      if (this.apocHidden.length || this.ui.has('apocUi')) return;
      // (paso 7, B) joystick, DEFENSIVO, ESPECIAL, saque y emotes van por el árbitro (al soltar queda lo que pidan los demás); el fundido de
      // opacidad sigue aquí (parte C) y el pedido de ocultar entra al terminar el fundido, como antes el setVisible(false)
      const req: UiRequest = { joystick: false, emotes: false };
      this.apocUiReq = req;
      const ctl: [VisKey, Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.Alpha][] = [['serveNormal', this.serveNormalBtn], ['serveSpin', this.serveSpinBtn], ['dash', this.dashBtn], ['smash', this.smashBtn], ['emotes', this.emotes.button as unknown as Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.Alpha]];
      for (const [k, o] of ctl) {
        const a = o.alpha;
        this.tweens.killTweensOf(o);
        if (fadeMs > 0 && o.visible) {
          this.tweens.add({ targets: o, alpha: 0, duration: fadeMs, onComplete: () => {
            if (this.apocUiReq !== req) return; // ya se soltó
            req[k] = false;
            this.ui.set('apocUi', { ...req });
            o.setAlpha(a);
          } });
        } else req[k] = false;
      }
      const list = [this.surrenderBtn, this.autoBtn, this.comboHud, this.skinBtn, this.rivalComboBtn, this.testBtn, this.duelTestBtn, this.skyMeBtn, this.controlsBackdrop] as unknown as ((Phaser.GameObjects.Components.Visible & Partial<Phaser.GameObjects.Components.Alpha>) | undefined)[];
      for (const o of list) {
        if (!o) continue;
        const a = o.alpha ?? 1;
        this.apocHidden.push({ o, was: o.visible, a });
        this.tweens.killTweensOf(o);
        if (fadeMs > 0 && o.visible && o.setAlpha) this.tweens.add({ targets: o, alpha: 0, duration: fadeMs, onComplete: () => o.setVisible(false).setAlpha?.(a) });
        else o.setVisible(false);
      }
      this.joy.release();
      this.ui.set('apocUi', { ...req });
      this.apocJoyHidden = true;`],
  [`    for (const h of this.apocHidden) {
      this.tweens.killTweensOf(h.o);
      h.o.setVisible(h.was);
      if (fadeMs > 0 && h.was && h.o.setAlpha) {
        h.o.setAlpha(0);
        this.tweens.add({ targets: h.o, alpha: h.a, duration: fadeMs });
      } else h.o.setAlpha?.(h.a);
    }
    this.apocHidden = [];
    if (this.apocJoyHidden) {
      this.apocJoyHidden = false;
      this.joy.setHidden(false);
      this.emotes.setVisible(true);`, `    for (const h of this.apocHidden) {
      this.tweens.killTweensOf(h.o);
      h.o.setVisible(h.was);
      if (fadeMs > 0 && h.was && h.o.setAlpha) {
        h.o.setAlpha(0);
        this.tweens.add({ targets: h.o, alpha: h.a, duration: fadeMs });
      } else h.o.setAlpha?.(h.a);
    }
    this.apocHidden = [];
    // (paso 7, B) los controles del árbitro: se suelta; vuelven solo los que nadie más oculta (con su fundido si se pidió)
    if (this.ui.has('apocUi')) {
      const ctl = [this.serveNormalBtn, this.serveSpinBtn, this.dashBtn, this.smashBtn, this.emotes.button] as unknown as (Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.Alpha)[];
      const alpha = ctl.map((o) => {
        this.tweens.killTweensOf(o); // un fundido de salida a medias no deja la opacidad en 0
        return o.alpha;
      });
      this.apocUiReq = {};
      this.ui.release('apocUi');
      ctl.forEach((o, i) => {
        const a = alpha[i] > 0 ? alpha[i] : 1;
        if (fadeMs > 0 && o.visible) {
          o.setAlpha(0);
          this.tweens.add({ targets: o, alpha: a, duration: fadeMs });
        } else o.setAlpha(a);
      });
    }
    if (this.apocJoyHidden) {
      this.apocJoyHidden = false;`],
  // ¡A LAS ESTRELLAS!
  [`      const list = [this.serveNormalBtn, this.serveSpinBtn, this.dashBtn, this.smashBtn, this.emotes.button, this.surrenderBtn, this.autoBtn, this.comboHud] as unknown as (Phaser.GameObjects.Components.Visible | undefined)[];
      for (const o of list) {
        if (!o) continue;
        this.skyHidden.push({ o, was: o.visible });
        o.setVisible(false);
      }
      this.hud.setVisible(false);
      return;
    }
    for (const h of this.skyHidden) h.o.setVisible(h.was);
    this.skyHidden = [];`, `      // (paso 7, B) saque, DEFENSIVO, ESPECIAL y emotes por el árbitro ('sky'); RENDIRSE, AUTO y la barra del COMBO siguen como estaban
      this.ui.set('sky', { serveNormal: false, serveSpin: false, dash: false, smash: false, emotes: false });
      const list = [this.surrenderBtn, this.autoBtn, this.comboHud] as unknown as (Phaser.GameObjects.Components.Visible | undefined)[];
      for (const o of list) {
        if (!o) continue;
        this.skyHidden.push({ o, was: o.visible });
        o.setVisible(false);
      }
      this.hud.setVisible(false);
      return;
    }
    for (const h of this.skyHidden) h.o.setVisible(h.was);
    this.skyHidden = [];
    this.ui.release('sky');`],
  ["import { UiArbiter } from './match/ui/UiArbiter';", "import { UiArbiter, type UiRequest, type VisKey } from './match/ui/UiArbiter';"],
]);
