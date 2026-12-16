/**
 * TEMA: el ENLACE del árbitro de interfaz con los objetos de un partido (paso 7, cambio 980): cómo se muestra / oculta y cómo cambia de
 *       opacidad cada elemento (marcador, joystick, DEFENSIVO, ESPECIAL, los dos saques, emotes, RENDIRSE, AUTO, barra del COMBO, la franja de
 *       los controles y el grupo "pruebas"). Es el único sitio, fuera de UiArbiter.ts, que toca su visibilidad y su opacidad.
 * NO HACE: decidir nada (lo decide UiArbiter con los pedidos de cada fuente).
 * ESTADO PROPIO (private): ninguno.
 * ESCRIBE COMPARTIDO: setVisible / setAlpha (setHidden / setDim del joystick) de esos objetos, solo cuando el árbitro lo pide.
 * LEE: cómo están al enlazar (para no reescribir lo mismo); el nivel de la guía (los botones de prueba del nivel 9).
 * ETAPA del cuadro: ninguna (MatchScene.create, tras layout). CICLO: una vez por partido.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (la interfaz es de cada teléfono).
 */
import type { UiArbiter } from './UiArbiter';

type Vis = { visible: boolean; setVisible(v: boolean): unknown; setAlpha(a: number): unknown };
export interface MatchUiObjects {
  hud: Vis;
  joy: { isHidden: boolean; setHidden(on: boolean): void; setDim(k: number): void };
  dash: Vis;
  smash: Vis;
  serveNormal: Vis;
  serveSpin: Vis;
  emotes: { setVisible(on: boolean): void; setAlpha(a: number): void };
  surrender: Vis;
  auto?: Vis;
  comboHud: { isShown: boolean; setVisible(on: boolean): void };
  backdrop?: Vis;
  /** los botones de prueba, cada uno con su estado de siempre cuando el grupo se ve */
  tests: [Vis | undefined, boolean][];
}

export function bindMatchUi(ui: UiArbiter, o: MatchUiObjects) {
  const vis = (x: Vis | undefined) => ({ show: (on: boolean) => x?.setVisible(on), alpha: (a: number) => x?.setAlpha(a) });
  ui.bindControls({
    hud: vis(o.hud),
    joystick: { show: (on) => o.joy.setHidden(!on), alpha: (a) => o.joy.setDim(a) },
    dash: vis(o.dash),
    smash: vis(o.smash),
    serveNormal: vis(o.serveNormal),
    serveSpin: vis(o.serveSpin),
    emotes: { show: (on) => o.emotes.setVisible(on), alpha: (a) => o.emotes.setAlpha(a) },
    surrender: vis(o.surrender),
    auto: vis(o.auto),
    comboHud: { show: (on) => o.comboHud.setVisible(on), visible: () => o.comboHud.isShown },
    backdrop: vis(o.backdrop),
    tests: {
      show: (on) => { for (const [b, base] of o.tests) b?.setVisible(on && base); },
      alpha: (a) => { for (const [b] of o.tests) b?.setAlpha(a); },
    },
  }, {
    hud: o.hud.visible, joystick: !o.joy.isHidden, dash: o.dash.visible, smash: o.smash.visible, serveNormal: false, serveSpin: false,
    emotes: true, surrender: o.surrender.visible, auto: !!o.auto?.visible, comboHud: o.comboHud.isShown, backdrop: !!o.backdrop?.visible,
    tests: false, // para que el primer enlace deje cada botón de prueba en su estado
  });
}
