. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\logic\EnergyRally.ts' { param($s)
  $s = Sub $s "  darkAt: 520,
  darkMs: 800,
  skyAt: 900,
  skyMs: 600,
  camOut: 0.22,
  camMs: 900," "  darkAt: 520,
  darkMs: 800,
  /** (13-12-2026, usuario: ""no tan oscuro: que se vea la cancha y el personaje"") opacidad máxima del negro */
  darkMax: 0.6,
  skyAt: 900,
  skyMs: 600,
  /** la cámara se aleja (ver más el ambiente) al terminar la columna */
  camAt: 560,
  camOut: 0.32,
  camMs: 1000,"
  $s = Sub $s "  // el meteorito empieza GRANDE (meteorFrom × el ancho) y baja lento hasta la T del rival, frenando (meteorTo × el ancho al llegar)" "  // el meteorito viene desde ARRIBA (fuera de la pantalla), ya GRANDE (meteorFrom × el ancho), y baja lento hasta la T del rival, frenando
  // (meteorTo × el ancho al llegar)"
  # carga: la de ENERGÍA en color FUEGO
  $s = Sub $s "/** (13-12-2026) carga del APOCALIPSIS: la misma (1,8 s) en ROJO */
export const APOCALIPSIS_MATCH_CINE: CineProfile = {
  ...ENERGY_MATCH_CINE,
  ultiCharge: true,
  colors: { core: 0xffffff, gold: 0xffb08a, hot: 0xd8160a, cyan: 0xff5a2a },
  aura: [
    [1.6, 0xb80c06, 0.26],
    [1.25, 0xff3a1a, 0.3],
    [0.95, 0xffd2c2, 0.3],
  ],
  flashTint: 0xffe0d0,
};" "/** (13-12-2026, usuario) carga del APOCALIPSIS: la de la BOLA DE ENERGÍA (1,8 s) en color FUEGO, SIN el acercamiento a la pelota */
export const APOCALIPSIS_MATCH_CINE: CineProfile = {
  ...ENERGY_MATCH_CINE,
  ultiCharge: true,
  colors: { core: 0xfff6d8, gold: 0xffd27a, hot: 0xff5a12, cyan: 0xffa02a },
  aura: [
    [1.6, 0xe8400a, 0.26],
    [1.25, 0xff8a1a, 0.3],
    [0.95, 0xfff0c0, 0.3],
  ],
  flashTint: 0xfff0d0,
};"
  $s }
Ed 'src\fx\apocalipsisCine.ts' { param($s)
  # columna más ancha y que se sale por arriba de la pantalla
  $s = Sub $s "      this.columnK = (tg.attW * 2) / APOC.columnPx;" "      this.columnK = (tg.attW * 3.2) / APOC.columnPx; // (13-12-2026, usuario) más ancha"
  $s = Sub $s "    const h = (this.tg.feet.y + 14 - this.top + 30) * reach;" "    const h = (this.tg.feet.y + 14 - this.top + 260) * reach; // se sale por arriba: golpe al cielo"
  # menos oscuro
  $s = Sub $s "    this.dark.setAlpha(darkIn * (1 - lightBack));" "    this.dark.setAlpha(darkIn * (1 - lightBack) * AP.darkMax);"
  $s = Sub $s "    if (this.sky && !this.impacted && this.dark.alpha > 0.5 && t >= this.nextBolt) {" "    if (this.sky && !this.impacted && this.dark.alpha > 0.3 && t >= this.nextBolt) {"
  # el meteorito viene desde arriba, fuera de la pantalla
  $s = Sub $s "    const from = this.riftPos();
    const endY = tg.land.y - R * 0.92; // el borde de abajo de la roca toca la T
    const y = from.y + (endY - from.y) * e;" "    // (13-12-2026, usuario) viene desde ARRIBA, fuera de la pantalla (no se ve al empezar), por la grieta de las nubes
    const from = { x: this.riftPos().x, y: this.top - R * 1.35 };
    const endY = tg.land.y - R * 0.92; // el borde de abajo de la roca toca la T
    const y = from.y + (endY - from.y) * e;"
  $s = Sub $s "      this.rock.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(Math.min(1, u * 8));
      this.rockGlow!.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(Math.min(1, u * 8) * (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(ph * 7.5))));" "      this.rock.setPosition(x, y + jy).setScale(k).setRotation(rot);
      this.rockGlow!.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(0.18 + 0.22 * (0.5 + 0.5 * Math.sin(ph * 7.5)));"
  $s = Sub $s "    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / APOC.fireHolePx).setAlpha(Math.min(1, u * 8));" "    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / APOC.fireHolePx);"
  $s }
Ed 'src\scenes\MatchScene.ts' { param($s)
  # sin acercamiento: el plan sale de donde está y el aviso manda ese mismo punto
  $s = Sub $s "    const plan = legendPlan(power, { x: c.x, y: c.y }, bot, seed);
    this.legendCharge('player', from, plan, false, power);
    this.net?.sendAction('inferno-cine', { x: from.x, y: from.y, tx: c.x, ty: c.y, ms: ENERGY_MATCH_CINE.hitAtMs, power, bx: bot.x, by: bot.y, seed });" "    // (13-12-2026, usuario) APOCALIPSIS: sin el acercamiento a la pelota (golpea al cielo desde donde está)
    const at = power === 'apocalipsis' ? from : { x: c.x, y: c.y };
    const plan = legendPlan(power, at, bot, seed);
    this.legendCharge('player', from, plan, false, power);
    this.net?.sendAction('inferno-cine', { x: from.x, y: from.y, tx: at.x, ty: at.y, ms: ENERGY_MATCH_CINE.hitAtMs, power, bx: bot.x, by: bot.y, seed });"
  $s = Sub $s "        const de = e - ENERGY_RALLY.dashShiftMs;
        if (de >= D.fromMs) {" "        const de = e - ENERGY_RALLY.dashShiftMs;
        if (de >= D.fromMs && power !== 'apocalipsis') {"
  # la pelota al cielo sale de la raqueta (sin acercamiento la pelota real no está en ella)
  $s = Sub $s "    const s = this.ball.s;
    const bp = project(s.x, s.y, s.z);
    infernoImpactFx(this, bp.sx, bp.sy, bp.s, 'apocalipsis');" "    const rf = this.cineFocus(A);
    const bp = { sx: rf.racketX ?? rf.x, sy: rf.racketY ?? rf.y, s: rf.s };
    infernoImpactFx(this, bp.sx, bp.sy, bp.s, 'apocalipsis');"
  # la cámara se aleja al terminar la columna
  $s = Sub $s "      const kin = clamp((t - AP.darkAt) / AP.camMs, 0, 1);" "      const kin = clamp((t - AP.camAt) / AP.camMs, 0, 1);"
  $s }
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
    const mp = project(MACHINE_X, LAT_C);" "    const rf = this.focus();
    const bp = { sx: rf.racketX, sy: rf.racketY, s: rf.s };
    const mp = project(MACHINE_X, LAT_C);"
  $s = Sub $s "    this.pl.setDepth(a.lit ? 9002.5 : this.apocPlDepth); // tu personaje también se ve sobre el negro" "    this.pl.setDepth(a.lit ? 9002.5 : this.apocPlDepth); // tu personaje también se ve sobre el negro
    // la cámara de la demostración se aleja al terminar la columna y vuelve con la luz
    this.targetZoom = this.apocT >= APOCALIPSIS.camAt && this.apocT < peak ? 0.86 : 1.08;"
  $s = Sub $s "import { APOCALIPSIS } from '../logic/EnergyRally';" "import { APOCALIPSIS, APOCALIPSIS_MATCH_CINE } from '../logic/EnergyRally';"
  $s }
"ok"
