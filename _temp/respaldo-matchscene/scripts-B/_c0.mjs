import { ed } from './_bhelp.mjs';
ed('src/scenes/match/ui/UiArbiter.ts', [
  ["export type UiCtl = ((on: boolean) => void) | { show(on: boolean): void; alpha?(a: number): void };", "export type UiCtl = ((on: boolean) => void) | { show(on: boolean): void; alpha?(a: number): void; visible?(): boolean };"],
  ["  /** partido nuevo (la escena se reutiliza): sin pedidos, sin tocar a nadie */", "  /** vuelve a leer cómo está de verdad un elemento que también cambia solo (la barra del COMBO mientras absorbe) */\n  resync(k: UiEl) {\n    const c = this.controls?.[k];\n    const e = this.els[k];\n    if (!e || !c || typeof c === 'function' || !c.visible || e.fade) return;\n    e.vis = c.visible();\n  }\n\n  /** partido nuevo (la escena se reutiliza): sin pedidos, sin tocar a nadie */"],
]);
ed('src/scenes/match/constants.ts', [["export const G6_FETCH_WAIT_MS = 500;", "export const G6_FETCH_WAIT_MS = 500;\n/** (paso 7, C, cambio 980) el marcador se va al empezar el DUELO y vuelve al terminar (antes un acercamiento exponencial: NET_DUEL.hudOut / hudBack) */\nexport const DUEL_HUD_OUT_MS = 400;\nexport const DUEL_HUD_BACK_MS = 2000;"]]);
