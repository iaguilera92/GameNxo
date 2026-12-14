. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\fx\powerDemo.ts' { param($s)
  # demo: sin acercamiento, carga de fuego, la pelota sale de la raqueta y la cámara de la demostración se aleja un poco
  $s = Sub $s "    this.cine!.start({
      profile: infernoCine(el)," "    const apoc = el === 'apocalipsis'; // (13-12-2026, usuario) la carga de ENERGÍA en color fuego, sin el acercamiento a la pelota
    this.cine!.start({
      profile: apoc ? APOCALIPSIS_MATCH_CINE : infernoCine(el),"
  $s = Sub $s "        if (e >= INFERNO_CINE.hitAtMs - 45) pl.infernoPre();
        if (e < D.fromMs) return;" "        if (e >= INFERNO_CINE.hitAtMs - 45) pl.infernoPre();
        if (e < D.fromMs || apoc) return;"
  $s = Sub $s "    const b = this.ball;
    const bp = project(b.x, b.y, b.z);
    const mp = project(this.machineX, LAT_C);" "    const rf = this.focus();
    const bp = { sx: rf.racketX, sy: rf.racketY, s: rf.s };
    const mp = project(this.machineX, LAT_C);"
  $s = Sub $s "    this.pl.setDepth(a.lit ? 9002.5 : this.apocPlDepth); // tu personaje también se ve sobre el negro" "    this.pl.setDepth(a.lit ? 9002.5 : this.apocPlDepth); // tu personaje también se ve sobre el negro
    // la cámara de la demostración se aleja al terminar la columna y vuelve con la luz
    this.targetZoom = this.apocT >= APOCALIPSIS.camAt && this.apocT < peak ? 0.86 : 1.08;"
  $s = Sub $s "import { APOCALIPSIS } from '../logic/EnergyRally';" "import { APOCALIPSIS, APOCALIPSIS_MATCH_CINE } from '../logic/EnergyRally';"
  $s }
"ok"
