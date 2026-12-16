/**
 * TEMA: el OSCURECIDO de la guía del tutorial: tickGuideDim (la cancha oscura con tu personaje y los botones de la instrucción por encima,
 *       según el texto de la guía de cada nivel) y guideMsgDim (el mismo opaco para los avisos sueltos: TE ATURDES, LA ULTI TE ATURDE…).
 *       Movido tal cual desde MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1).
 * NO HACE: decidir el texto de la guía (TutorialDirector.tickGuide) ni el guion de cada nivel (levels/).
 * ESTADO PROPIO (private): ninguno; usa m.guideDim y los campos de la escena y de los niveles por reenvío, como antes.
 * ESCRIBE COMPARTIDO: m.guideDim, la profundidad de los controles y botones. Lo demás lo pide al árbitro de interfaz (m.ui): realce
 *      ('guide' / 'guideMsg…'), controles ocultos ('guide:l9c'), opacidad de los controles ('guide:dim', con el saque que se enseña a 1),
 *      el joystick entero en la pausa del saque ('guide:joy') y el botón que se enseña ('guide:focus'); release al apagarse.
 *      guideMsgDim: un Graphics por aviso y su función de dibujo en PRE_RENDER; el off() recibe la misma función (la const local paint),
 *      al destruirse el aviso.
 * LEE: m.player, m.bot, m.cameras, los botones, m.g*Point() / m.g*St de los niveles (reenvíos).
 * ETAPA del cuadro: 'tutorial' (TutorialDirector.tickGuide -> tickGuideDim). guideMsgDim: lo llaman L5, L6 y Scripted (por la escena).
 * CASOS: usuario ✔ · rival bot ✔ · rival online — (no hay tutorial en red).
 * Lo tiene TutorialDirector en `dim`.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { project } from '../../../view/projection';
import { SP_TEXT, G8_TEXT, G9_TEXT, G9C_TEXT, G6_TEXT } from '../constants';

export class GuideDim {
  constructor(private readonly m: MatchScene) {}
  /** (paso 7) cada aviso con opaco pide su realce con su propio nombre (pueden estar dos a la vez) */
  private msgSeq = 0;
  /**
   * (08-12-2026, usuario) los avisos sueltos del tutorial (TE ATURDES, LA ULTI TE ATURDE…) con el OPACO de las demás instrucciones: la cancha
   * oscura y tu personaje encima, mientras exista `msg` (sigue su transparencia al desvanecerse).
   */
  guideMsgDim(msg: Phaser.GameObjects.Text) {
    if (this.m.guideDim?.visible) return; // ya hay una instrucción con su oscuro
    const dim = this.m.add.graphics().setDepth(5600);
    const src = 'guideMsg' + ++this.msgSeq;
    const paint = () => {
      if (!msg.active || !dim.active) return;
      const v = this.m.cameras.main.worldView;
      dim.clear().fillStyle(0x02060f, 0.6 * msg.alpha).fillRect(v.x - 40, v.y - 40, v.width + 80, v.height + 80);
    };
    this.m.ui.set(src, { playerBoost: 6000 }); // (paso 7) tu personaje sobre este opaco mientras exista el aviso (antes se ponía en cada PRE_RENDER)
    paint();
    this.m.events.on(Phaser.Scenes.Events.PRE_RENDER, paint);
    msg.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.m.events.off(Phaser.Scenes.Events.PRE_RENDER, paint);
      dim.destroy();
      this.m.ui.release(src); // (paso 7) queda el realce que pida otro (la instrucción de la guía, si sigue)
    });
  }
  tickGuideDim(text: string) {
    // (25-11-2026, usuario) siempre que se enseña algo: oscuro salvo tu personaje, el rival y la pelota (nivel 2: el saque y la pausa del DEFENSIVO)
    // (25-11-2026, usuario) nivel 2: oscuro en los 3 saques guiados (directo, el del DEFENSIVO, con efecto) y en la pelota quieta del DEFENSIVO
    const l2 = this.m.guide === 'spin' && (!!this.m.tutDirector.l2.l2Freeze || (this.m.tutDirector.l2.l2Stage === 'held' && this.m.tutDirector.l2.practicingReturns()) || (this.m.meServes && this.m.score.played <= 2 && (this.m.phase === 'serve' || this.m.phase === 'toss')));
    const sp = !!this.m.tutDirector.sp.spKind() && !!text && (this.m.tutDirector.sp.spSt === 'hold' || this.m.tutDirector.sp.spSt === 'approach' || this.m.tutDirector.sp.spSt === 'defwait' || this.m.tutDirector.sp.spSt === 'approach2' || (this.m.tutDirector.sp.spSt === 'serve' && this.m.meServes)); // (25-11-2026, usuario) puntos guiados: al sacar y en la pelota quieta (también mientras vas a ella)
    const g4 = (this.m.tutDirector.l4.g4Point() !== null || (this.m.tutDirector.smash.g5Sm() && this.m.tutDirector.smash.g5St !== 'ret' && !(this.m.tutDirector.smash.g5St === 'go' && this.m.remateCine && !this.m.tutDirector.smash.g5RemAt))) && !!text && text !== SP_TEXT.returnServe; // (26-11-2026, usuario) niveles 4 y 5
    const g6 = this.m.tutDirector.l6.g6Point() !== null && this.m.tutDirector.l6.g6Point() !== 0 && !this.m.tutDirector.smash.g6Smash && !!text && text !== SP_TEXT.returnServe; // (27-11-2026, usuario) nivel 6: pausas
    const g7 = this.m.tutDirector.l7.g7Point() !== null && !!text && text !== SP_TEXT.serve; // (27-11-2026, usuario) nivel 7: pausas
    const g8 = this.m.tutDirector.l8.g8Point() !== null && (text === G8_TEXT.zone || text === G8_TEXT.desc || text === G8_TEXT.push); // (27-11-2026, usuario) nivel 8: pausas
    const g9Auto = this.m.tutDirector.l9c.g9cAutoDim();
    const g9 = text === G9_TEXT.ulti || text === G9_TEXT.special || text === G9C_TEXT.tap || text === G9C_TEXT.intro || text === G9C_TEXT.ready || g9Auto;
    this.m.comboHud.setDepth(text === G9C_TEXT.intro || text === G9C_TEXT.ready || g9Auto ? 5610 : 5520); // (02-12-2026, usuario) la barra del COMBO sobre el oscuro
    if (this.m.tutDirector.l9.g9Point() && this.m.bot.racket?.landed) {
      const r = this.m.bot.racket;
      const sy = project(r.x, r.y).sy;
      r.img.setDepth(g9 ? 6010 : sy + 0.5);
      r.mark.setDepth(g9 ? 6008 : sy - 0.5);
    }
    const on = (this.m.guide === 'first' && !!text) || l2 || sp || g4 || g6 || g7 || g8 || g9;
    this.m.tickGuideUiDim(on && !this.m.comboPause?.gesture); // (cambio 908) al deslizar la figura no hay franja (oculta) ni su velo
    // (cambio 894, usuario) nivel 9, P1: durante ¡COMBO PASIVA! el joystick (y su candado) no se ve
    // (cambio 896) y con "USA EL COMBO" (con su candado). Al soltarse, si la pausa del COMBO ya lo ocultó, lo devuelve ella (clearComboPause)
    // (cambio 904, usuario) también con "JUNTA ENERGÍA" (G9C_TEXT.fill). DEFENSIVO y ESPECIAL quedan INVISIBLES (no solo transparentes): con
    // opacidad 0 seguían recibiendo el toque y el doble toque del COMBO no se reconocía si caía sobre ellos
    const g9cHide = on && (text === G9C_TEXT.intro || text === G9C_TEXT.tap || text === G9C_TEXT.fill);
    if (g9cHide !== this.m.tutDirector.l9c.g9cCtrlHidden) {
      this.m.tutDirector.l9c.g9cCtrlHidden = g9cHide;
      // (paso 7, B) por el árbitro: al soltar, cada control vuelve solo si nadie más lo oculta (la pausa del COMBO, el nivel 6…)
      if (g9cHide) this.m.ui.set('guide:l9c', { joystick: false, dash: false, smash: false });
      else this.m.ui.release('guide:l9c');
    }
    if (!on) {
      if (this.m.guideDim?.visible) {
        this.m.guideDim.setVisible(false);
        this.m.joy.setSpotlight(false);
        this.m.ui.release('guide:dim'); // (paso 7, C) controles: la opacidad que pidan los demás
        this.m.ui.release('guide:joy');
        this.m.serveNormalBtn.setDepth(5000);
        this.m.serveSpinBtn.setDepth(5000);
        this.m.serveTag.setFront(false);
        // (cambio 896 / paso 7) se suelta el realce de la guía: en la pausa del COMBO tu personaje y la pelota siguen sobre su oscurecido
        // porque el COMBO pide el suyo (antes había que no quitárselo a mano)
        this.m.ui.release('guide');
      }
      return;
    }
    // por encima del marcador (5500); encima del oscurecido: joystick, botón de saque, aviso de quién saca y tu personaje
    this.m.guideDim ??= this.m.add.graphics().setDepth(5600);
    if (!this.m.guideDim.visible) this.m.guideDim.setVisible(true);
    // (25-11-2026, usuario) nivel 2, el reloj de la pausa del saque (1 s): oscuro TODO menos el texto y el reloj; luego el oscurecido normal
    if (this.m.tutDirector.l2.l2AimPause === 'on') {
      // Nivel 1, P3: durante "¡GOLPEA CON ALTURA MÁXIMA!" también deben quedar visibles el personaje y la pelota.
      const l1MaxHeightPause = this.m.guide === 'first' && this.m.guideServeLesson() === 'direct';
      this.m.joy.setSpotlight(false);
      this.m.ui.set('guide:joy', { bright: ['joy'] }); // (paso 7, C) el joystick entero en esta pausa (antes setSpotlight(false) le ponía 1)
      this.m.serveNormalBtn.setDepth(this.m.guideServeLesson() === 'direct' ? 5610 : 5000); // (25-11-2026, usuario) se ve en GRIS (bloqueado) sobre el oscuro
      this.m.serveSpinBtn.setDepth(5000);
      this.m.serveTag.setFront(false);
      this.m.ui.set('guide', { playerBoost: l1MaxHeightPause ? 6000 : 0, ballBoost: l1MaxHeightPause ? 6000 : 0, rivalBoost: 0 }); // (paso 7)
      const v0 = this.m.cameras.main.worldView;
      this.m.guideDim.clear().fillStyle(0x02060f, 0.6).fillRect(v0.x - 4, v0.y - 4, v0.width + 8, v0.height + 8);
      return;
    }
    this.m.joy.setSpotlight(true);
    this.m.ui.release('guide:joy');
    // Los controles viven en la cámara UI, fuera del oscuro del mundo: se atenúan explícitamente (paso 7, C: por el árbitro, más abajo)
    // (cambio 905, usuario: "USA LA ULTI / RIVAL SIN RAQUETA: el botón no se ve sobre el opaco") el botón que se enseña queda entero: el
    // atenuado de arriba lo volvía a dejar en 0,35 justo después de que la guía lo pusiera en 1
    if (text === G9_TEXT.ulti || text === G9_TEXT.special || text === G6_TEXT.use) {
      this.m.ui.set('guide:focus', { focus: ['smash'] }); // (paso 7, B) visible y a 1 aunque otro lo oculte (lo suelta tickGuide al irse el texto)
    }
    const serveLesson = this.m.guideServeLesson();
    const serveNormalFocus = serveLesson === 'direct' && this.m.meServes;
    const serveSpinFocus = serveLesson === 'spin' && this.m.meServes;
    this.m.serveNormalBtn.setDepth(serveNormalFocus ? 5610 : 5000);
    this.m.serveSpinBtn.setDepth(serveSpinFocus ? 5610 : 5000);
    this.m.serveTag.setFront(true);
    // tu personaje (solo sus sprites, sin recuadro) por encima del oscurecido
    // (cambio 894, usuario) nivel 9, P1, ¡COMBO PASIVA!: tu personaje y la pelota SE VEN (antes quedaban opacos) y los controles, joystick
    // incluido, no se ven (solo la barra del COMBO)
    // (cambio 896, usuario) también con "USA EL COMBO": sin DEFENSIVO ni ESPECIAL (se usa con doble toque en la pantalla)
    // (paso 7, C) un pedido: controles a 0,35 (el saque que se enseña, a 1); con ¡COMBO PASIVA! / USA EL COMBO, todos a 0
    const comboText = text === G9C_TEXT.intro || text === G9C_TEXT.tap;
    this.m.ui.set('guide:dim', {
      controlsDim: comboText ? 0 : 0.35,
      bright: comboText ? [] : [...(serveNormalFocus ? ['serveNormal' as const] : []), ...(serveSpinFocus ? ['serveSpin' as const] : [])],
    });
    // (25-11-2026, usuario) cuando SACAS: sin oscurecer el cuadro donde va el saque; el rival se ve al sacar y en la pausa del nivel 2
    const serving = this.m.server === 'player' && (this.m.phase === 'serve' || this.m.phase === 'toss');
    // (27-11-2026, usuario) nivel 6 (g6Zoom): el rival aturdido y su raqueta en el suelo, por encima del oscuro; la pelota, bajo el oscuro
    const g6z = this.m.tutDirector.l6.g6Zoom();
    // (paso 7) un solo pedido: tu personaje y la pelota (también se ve, solo su dibujo) sobre el oscuro; (25-11-2026, usuario) nivel 2: el rival
    // queda OSCURECIDO (opaco); en el nivel 1 se ve cuando sacas; (02-12-2026, usuario) nivel 9, P1: en el AUTO se ven los dos
    this.m.ui.set('guide', { playerBoost: 6000, ballBoost: g6z ? 0 : 6000, rivalBoost: g6z || (serving && this.m.guide === 'first') || text === G9_TEXT.special || g9Auto ? 6000 : 0 });
    if (this.m.tutDirector.l6.g6Point() === 2 && (this.m.tutDirector.l6.g6St === 'rpause' || this.m.tutDirector.l6.g6St === 'rget') && this.m.player.racket) {
      // (27-11-2026, usuario) P3: tu raqueta en el suelo, sobre el oscuro
      const r = this.m.player.racket;
      r.img.setDepth(6010);
      r.mark.setDepth(6008);
      r.shadow.setDepth(6007);
      this.m.racketArrow?.setDepth(6012);
      // (27-11-2026, usuario) el círculo donde cayó PALPITA
      if (!this.m.tweens.isTweening(r.mark)) this.m.tweens.add({ targets: r.mark, scale: { from: 1, to: 1.35 }, alpha: { from: 1, to: 0.55 }, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    if (g6z) {
      // (27-11-2026, usuario) nivel 6: su raqueta en el suelo, por encima del oscuro (su realce y el de la pelota, en el pedido de arriba)
      const r = this.m.bot.racket;
      if (r) {
        r.img.setDepth(6010);
        r.mark.setDepth(6008);
        r.shadow.setDepth(6007);
      }
    }
    // (25-11-2026) sin máscara: el oscurecido se dibuja en 4 piezas ALREDEDOR del cuadro al que tienes que ir (en coordenadas del mundo,
    // las mismas del cuadro): arriba, abajo y los dos costados en diagonal. Sin cuadro, la pantalla entera.
    const v = this.m.cameras.main.worldView;
    const X0 = v.x - 4, X1 = v.right + 4, Y0 = v.y - 4, Y1 = v.bottom + 4;
    const g = this.m.guideDim.clear().fillStyle(0x02060f, 0.6);
    const sb = this.m.serveBox;
    const z = serving
      ? [project(sb.x0, sb.y0), project(sb.x0, sb.y1), project(sb.x1, sb.y1), project(sb.x1, sb.y0)].map(({ sx, sy }) => ({ x: sx, y: sy }))
      : this.m.guideZonePts.length ? this.m.guideZonePts : (this.m.guideZoneSuccess?.points ?? []);
    if (z.length !== 4) {
      g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      return;
    }
    // a, b = borde de cerca (abajo); c, d = borde del fondo (arriba)
    const [a, b, c, d] = z;
    const nl = a.x <= b.x ? a : b, nr = a.x <= b.x ? b : a;
    const fl = d.x <= c.x ? d : c, fr = d.x <= c.x ? c : d;
    const yT = Math.min(fl.y, fr.y), yB = Math.max(nl.y, nr.y);
    g.fillRect(X0, Y0, X1 - X0, yT - Y0);
    g.fillRect(X0, yB, X1 - X0, Y1 - yB);
    g.fillPoints([{ x: X0, y: yT }, fl, nl, { x: X0, y: yB }], true);
    g.fillPoints([fr, { x: X1, y: yT }, { x: X1, y: yB }, nr], true);
  }
}
