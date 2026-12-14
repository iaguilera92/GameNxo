. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\fx\powerDemo.ts' { param($s)
  $s = Sub $s "    const view = new Phaser.Geom.Rectangle(0, top, VIEW.W, bottom - top);
    const cam = {" "    const view = new Phaser.Geom.Rectangle(0, top, VIEW.W, bottom - top);
    this.camView = view;
    const cam = {"
  $s = Sub $s "  private apocMachineDepth = 0;" "  private apocMachineDepth = 0;
  /** el encuadre de la cámara del escenario (worldView de this.st); con APOCALIPSIS sigue lo que se ve de verdad (zoom de la demostración) */
  private camView!: Phaser.Geom.Rectangle;"
  $s = Sub $s "    this.stage.setScale(kk);
    this.stage.setPosition(i.x + i.w / 2 - kk * cx + this.shakeX, i.y + i.h / 2 - kk * cy + this.shakeY);
  }" "    this.stage.setScale(kk);
    this.stage.setPosition(i.x + i.w / 2 - kk * cx + this.shakeX, i.y + i.h / 2 - kk * cy + this.shakeY);
    // (13-12-2026, usuario) APOCALIPSIS: su cielo va pegado al borde de ARRIBA de la pantalla de EN ACCIÓN y con todo su ancho: el encuadre del
    // escenario es lo que se ve de verdad (con el zoom de la demostración alejado se ve más que la cancha)
    if (this.apoc && this.camView) this.camView.setTo(cx - i.w / (2 * kk), cy - i.h / (2 * kk), i.w / kk, i.h / kk);
  }"
  $s = Sub $s "    this.apoc?.destroy(); // (13-12-2026) APOCALIPSIS cortado a mitad
    this.apoc = null;" "    this.apoc?.destroy(); // (13-12-2026) APOCALIPSIS cortado a mitad
    this.apoc = null;
    this.resetCamView();"
  $s = Sub $s "    if (this.apocT >= peak + AP.lightMs + 900) {
      a.destroy();
      this.apoc = null;" "    if (this.apocT >= peak + AP.lightMs + 900) {
      a.destroy();
      this.apoc = null;
      this.resetCamView();"
  $s = Sub $s "  /** Cada cuadro del APOCALIPSIS de la demostración (tiempo real). Termina un rato después de volver la luz. */" "  /** el encuadre de siempre del escenario (la cancha de la demostración) */
  private resetCamView() {
    const foot = project(this.machineX, LAT_C);
    const top = foot.sy - 150 * foot.s * VIEW.CHAR_K - 14;
    const bottom = project(COURT.left - 40, LAT_C).sy + 26;
    this.camView?.setTo(0, top, VIEW.W, bottom - top);
  }

  /** Cada cuadro del APOCALIPSIS de la demostración (tiempo real). Termina un rato después de volver la luz. */"
  $s }
"ok"
