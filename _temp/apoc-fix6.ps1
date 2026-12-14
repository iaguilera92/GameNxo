. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\logic\EnergyRally.ts' { param($s)
  $s = Sub $s "  /** la cámara se aleja (ver más el ambiente) al terminar la columna */
  camAt: 560,
  camOut: 0.32,
  camMs: 1000," "  /** (13-12-2026, usuario) la cámara se aleja APENAS golpea (se va alejando), casi el doble de lejos, y muestra más arriba que abajo */
  camAt: 0,
  camOut: 0.55,
  camMs: 1400,"
  $s = Sub $s "  camUp: 190," "  camUp: 420,"
  $s = Sub $s "  meteorFrom: 0.34, // (13-12-2026, usuario) nace en la grieta, entre las dos capas de nubes, y crece al bajar" "  // (13-12-2026, usuario: ""no debe agrandarse"") viene GRANDE desde arriba (del mismo tamaño todo el camino) y solo BAJA hasta la T
  meteorFrom: 0.82,"
  $s }
Ed 'src\fx\apocalipsisCine.ts' { param($s)
  $s = Sub $s "/** Medidas del dibujo (los tiempos del guion están en logic/EnergyRally.ts APOCALIPSIS). */" "/** (13-12-2026) colores de la carga del APOCALIPSIS (la energía que llega al personaje, fx/energyBallCine.ts setPalette): FUEGO */
export const APOC_CHARGE_PAL = { core: 0xfff6d8, light: 0xffd27a, cyan: 0xff8a1a, deep: 0xc83a06 };

/** Medidas del dibujo (los tiempos del guion están en logic/EnergyRally.ts APOCALIPSIS). */"
  $s = Sub $s "      this.columnK = (tg.attW * 3.2) / APOC.columnPx; // (13-12-2026, usuario) más ancha" "      this.columnK = (tg.attW * 5) / APOC.columnPx; // (13-12-2026, usuario) bien ancha"
  # el meteorito: grande desde ARRIBA (fuera de la pantalla), del mismo tamaño, y solo baja hasta la T
  $s = Sub $s "    const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; // arranca suave, baja y frena al llegar" "    const e = 1 - Math.pow(1 - u, 1.7); // baja todo el tiempo y frena al llegar a la T"
  $s = Sub $s "    const rift = this.riftPos();
    const from = { x: rift.x, y: rift.y };" "    // (13-12-2026, usuario) viene GRANDE desde ARRIBA (fuera de la pantalla), entre las dos capas de nubes, y solo baja
    const from = { x: this.riftPos().x, y: this.top - R * 1.1 };"
  $s = Sub $s "      const born = Math.min(1, u * 10); // aparece en la grieta" "      const born = 1;"
  $s = Sub $s "    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / APOC.fireHolePx).setAlpha(Math.min(1, u * 10));" "    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / APOC.fireHolePx);"
  $s }
Ed 'src\scenes\MatchScene.ts' { param($s)
  $s = Sub $s "import { ApocalipsisCine, ensureApocalipsisArt, queueApocalipsisArt } from '../fx/apocalipsisCine';" "import { APOC_CHARGE_PAL, ApocalipsisCine, ensureApocalipsisArt, queueApocalipsisArt } from '../fx/apocalipsisCine';"
  $s = Sub $s "    this.energyCine.setPalette(apocCharge ? APOC_COL_CHARGE : hurCharge" "    this.energyCine.setPalette(apocCharge ? APOC_CHARGE_PAL : hurCharge"
  $s = Sub $s "/** (13-12-2026) colores de la carga del APOCALIPSIS: rojo */
const APOC_COL_CHARGE = { core: 0xfff0e8, light: 0xffb08a, cyan: 0xff3a1a, deep: 0x8a0a06 };
" ""
  $s }
Ed 'src\fx\powerDemo.ts' { param($s)
  $s = Sub $s "import { ApocalipsisCine, ensureApocalipsisArt } from './apocalipsisCine';" "import { APOC_CHARGE_PAL, ApocalipsisCine, ensureApocalipsisArt } from './apocalipsisCine';"
  $s = Sub $s "import { APOCALIPSIS, APOCALIPSIS_MATCH_CINE } from '../logic/EnergyRally';" "import { APOCALIPSIS, APOCALIPSIS_MATCH_CINE, ENERGY_MATCH_K } from '../logic/EnergyRally';"
  # la energía que llega al personaje mientras carga (como las demás legendarias)
  $s = Sub $s "    const apoc = el === 'apocalipsis'; // (13-12-2026, usuario) la carga de ENERGÍA en color fuego, sin el acercamiento a la pelota
    this.cine!.start({" "    const apoc = el === 'apocalipsis'; // (13-12-2026, usuario) la carga de ENERGÍA en color fuego, sin el acercamiento a la pelota
    if (apoc) {
      // la ENERGÍA que llega al personaje mientras carga, como las demás ULTIS legendarias (fx/energyBallCine.ts)
      this.dk ??= new EnergyCineFx(this.st);
      this.dk.setPalette(APOC_CHARGE_PAL);
      this.dk.start();
    }
    this.cine!.start({"
  $s = Sub $s "        if (e >= INFERNO_CINE.hitAtMs - 45) pl.infernoPre();
        if (e < D.fromMs || apoc) return;" "        if (e >= INFERNO_CINE.hitAtMs - 45) pl.infernoPre();
        if (apoc && this.dk) this.dk.drawOrbs(e / ENERGY_MATCH_K, { ...this.focus(), feetY: 0 });
        if (e < D.fromMs || apoc) return;"
  $s = Sub $s "        if (el === 'apocalipsis') {
          this.startApocalipsis();
          return;
        }" "        if (el === 'apocalipsis') {
          this.dk?.hideCharge();
          this.dk?.setPalette();
          this.startApocalipsis();
          return;
        }"
  $s }
"ok"
