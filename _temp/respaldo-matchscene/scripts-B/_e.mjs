import { ed } from './_bhelp.mjs';
const F = 'src/scenes/match/ui/UiArbiter.ts';
ed(F, [
  [" * NO HACE: hoy (parte A) solo el REALCE (depthBoost de jugador, pelota, rival y otros actores) llega a la escena. Opacidad, visible y\n *          focus se componen (state(), con pruebas) pero todavía no se escriben: joystick, botones, marcador y controlsDim van en las\n *          partes B y C.",
   " * HOY ESCRIBE: el REALCE (parte A: depthBoost de jugador, pelota, rival y otros actores) y la VISIBILIDAD (parte B, cambio 979: joystick,\n *      DEFENSIVO, ESPECIAL, los dos botones de saque y los emotes, con su focus). La opacidad (marcador, controlsDim) se compone (state())\n *      pero todavía no se escribe: parte C.\n * NO HACE: `enabled` ni los candados (paintLocks): no son visibilidad. Los demás botones (RENDIRSE, AUTO, PRUEBAS, barra del COMBO) y el\n *          marcador siguen con su guardar y restaurar hasta su parte."],
  [" * ESCRIBE COMPARTIDO: depthBoost de los destinos (Actor / Ball): al pedir o soltar, solo si el valor compuesto es distinto del que tienen.\n *      Es el ÚNICO que escribe depthBoost en el partido.",
   " * ESCRIBE COMPARTIDO: depthBoost de los destinos (Actor / Ball): al pedir o soltar, solo si el valor compuesto es distinto del que tienen.\n *      Es el ÚNICO que escribe depthBoost en el partido. La visibilidad de los controles, por las funciones de bindControls(), solo cuando\n *      cambia lo compuesto (ServeButton.show reinicia el botón y Emotes.setVisible(false) cierra el menú: no se repiten en cada cuadro)."],
  ["  serveBtns?: boolean;\n  emotes?: boolean;\n  /** realce", "  /** los dos botones de saque (si no se dan serveNormal / serveSpin) */\n  serveBtns?: boolean;\n  serveNormal?: boolean;\n  serveSpin?: boolean;\n  emotes?: boolean;\n  /** realce"],
  ["  bot(): BoostTarget;\n}", "  bot(): BoostTarget;\n}\n/** los controles cuya visibilidad decide el árbitro */\nexport type VisKey = 'joystick' | 'dash' | 'smash' | 'serveNormal' | 'serveSpin' | 'emotes';\nexport const VIS_KEYS: readonly VisKey[] = ['joystick', 'dash', 'smash', 'serveNormal', 'serveSpin', 'emotes'];\n/** cómo se muestra / oculta cada control en la escena */\nexport type UiControls = Record<VisKey, (on: boolean) => void>;"],
  ["  smash: boolean;\n  serveBtns: boolean;\n  emotes: boolean;\n}", "  smash: boolean;\n  serveNormal: boolean;\n  serveSpin: boolean;\n  emotes: boolean;\n}"],
  ["const FOCUS_OF: Partial<Record<keyof UiState, UiFocus>> = { joystick: 'joy', dash: 'dash', smash: 'smash', serveBtns: 'serve', emotes: 'emotes' };", "const FOCUS_OF: Record<VisKey, UiFocus> = { joystick: 'joy', dash: 'dash', smash: 'smash', serveNormal: 'serve', serveSpin: 'serve', emotes: 'emotes' };"],
  ["  private readonly held = new Map<UiSource, Held>();\n", "  private readonly held = new Map<UiSource, Held>();\n  private controls?: UiControls;\n  /** lo último que se escribió en cada control */\n  private shown: Partial<Record<VisKey, boolean>> = {};\n"],
  ["    this.writeBoosts([...(before?.boosts.keys() ?? []), ...boosts.keys()]);\n  }", "    this.writeBoosts([...(before?.boosts.keys() ?? []), ...boosts.keys()]);\n    this.writeVisible();\n  }"],
  ["    this.writeBoosts([...before.boosts.keys()]);\n  }", "    this.writeBoosts([...before.boosts.keys()]);\n    this.writeVisible();\n  }\n\n  /** (parte B) los controles de este partido y cómo están ahora (para no volver a escribir lo mismo) */\n  bindControls(c: UiControls, now: Record<VisKey, boolean>) {\n    this.controls = c;\n    this.shown = { ...now };\n    this.writeVisible();\n  }"],
  ["  reset() {\n    this.held.clear();\n  }", "  reset() {\n    this.held.clear();\n    this.controls = undefined;\n    this.shown = {};\n  }"],
  ["  /** cada cuadro, en el finally de update(). Parte A: el realce ya se escribió al pedir / soltar (nada pendiente) */\n  apply(_dtMs: number) {\n    // (partes B y C) aquí se escribirán opacidad / visible con sus fundidos\n  }", "  /** cada cuadro, en el finally de update(): la visibilidad compuesta (si cambió; el realce ya se escribió al pedir / soltar). Parte C: opacidad */\n  apply(_dtMs: number) {\n    this.writeVisible();\n  }"],
  [`    const vis = (k: 'joystick' | 'dash' | 'smash' | 'serveBtns' | 'emotes') => {
      const f = FOCUS_OF[k];
      if (f && focus.has(f)) return true;
      return composeVisible(reqs.map((r) => r[k]).filter((v): v is boolean => v !== undefined));
    };`, `    const vis = (k: VisKey) => {
      if (focus.has(FOCUS_OF[k])) return true;
      const own = (r: UiRequest) => (k === 'serveNormal' || k === 'serveSpin' ? r[k] ?? r.serveBtns : r[k]);
      return composeVisible(reqs.map(own).filter((v): v is boolean => v !== undefined));
    };`],
  ["      serveBtns: vis('serveBtns'),\n", "      serveNormal: vis('serveNormal'),\n      serveSpin: vis('serveSpin'),\n"],
  ["  /** escribe el realce compuesto de esos destinos, solo si cambia */", `  /** escribe la visibilidad compuesta de los controles que cambiaron */
  private writeVisible() {
    const c = this.controls;
    if (!c) return;
    const s = this.state();
    for (const k of VIS_KEYS) {
      if (this.shown[k] === s[k]) continue;
      this.shown[k] = s[k];
      c[k](s[k]);
    }
  }

  /** escribe el realce compuesto de esos destinos, solo si cambia */`],
]);
