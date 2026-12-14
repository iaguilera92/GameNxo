. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\scenes\MatchScene.ts' { param($s)
  $s = Sub $s "    const feet = project(V.x, V.y);
    const af = project(A.x, A.y);
    this.apoc?.destroy();
    const plan = run.plan;
    this.apoc = new ApocalipsisCine(
      this,
      {
        victim: V.ch,
        land: { x: feet.sx, y: clamp(feet.sy, far.sy + 20, near.sy - 20) },
        ball: { x: bp.sx, y: bp.sy },
        attW: 62 * af.s * VIEW.CHAR_K," "    const feet = project(V.x, V.y);
    const af = project(A.x, A.y);
    // (13-12-2026, usuario) el meteorito cae en la T de la mitad de la víctima
    const tX = mine ? NET_X - (NET_X - COURT.left) * APOCALIPSIS.tFrac : NET_X + (COURT.right - NET_X) * APOCALIPSIS.tFrac;
    const tP = project(tX, LAT_C);
    this.apoc?.destroy();
    const plan = run.plan;
    this.apoc = new ApocalipsisCine(
      this,
      {
        victim: V.ch,
        land: { x: tP.sx, y: tP.sy },
        attacker: A.ch,
        feet: { x: af.sx, y: af.sy },
        ball: { x: bp.sx, y: bp.sy },
        attW: 62 * af.s * VIEW.CHAR_K,"
  $s = Sub $s "    const t = run.t;
    const dt = dtMs / 1000;
    this.apoc?.update(t, dtMs);" "    const t = run.t;
    const dt = dtMs / 1000;
    this.apoc?.update(t, dtMs);
    // (13-12-2026, usuario) al ponerse oscuro la cámara se ALEJA (como en el globo máximo), con transición; vuelve con la luz
    {
      const cam = this.cameras.main;
      const f = (run.camFrom ??= { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY });
      const kin = clamp((t - AP.darkAt) / AP.camMs, 0, 1);
      const kout = clamp((t - plan.apoc!.peakMs) / AP.camMs, 0, 1);
      const u = Math.min(kin, 1 - kout);
      cam.setZoom(f.zoom * (1 - AP.camOut * u * u * (3 - 2 * u)));
    }"
  $s = Sub $s "    // la víctima, iluminada sobre el negro
    if (this.apoc?.lit) V.ch.setDepth(9002);" "    // la víctima y el que la lanza, iluminados sobre el negro; el brillo de fuego del golpe al cielo
    if (this.apoc?.lit) {
      V.ch.setDepth(9002);
      A.ch.setDepth(9002.5);
    }
    this.apoc?.drawBurn();"
  $s = Sub $s "      if (cancel || !run.finalFired) this.apoc?.destroy();
      else this.apoc?.releaseCrater();" "      if (cancel || !run.finalFired) this.apoc?.destroy();
      else this.apoc?.releaseCrater();
      if (run.camFrom) this.cameras.main.setZoom(run.camFrom.zoom); // la cámara vuelve a como estaba"
  $s }
Ed 'src\fx\powerDemo.ts' { param($s)
  $s = Sub $s "    const af = project(this.pa.x, this.pa.y);
    const AP = APOCALIPSIS;" "    const af = project(this.pa.x, this.pa.y);
    const AP = APOCALIPSIS;
    const tP = project(NET_X + (COURT.right - NET_X) * AP.tFrac, LAT_C); // la T del rival: ahí cae
    this.apocPlDepth = this.pl.depth;"
  $s = Sub $s "        victim: this.machine,
        land: { x: mp.sx, y: Math.min(mp.sy, near.sy - 20) }," "        victim: this.machine,
        land: { x: tP.sx, y: tP.sy },
        attacker: this.pl,
        feet: { x: af.sx, y: af.sy },"
  $s = Sub $s "  private apocMachineDepth = 0;" "  private apocMachineDepth = 0;
  private apocPlDepth = 0;"
  $s = Sub $s "    this.machine.setDepth(a.lit ? 9002 : this.apocMachineDepth);" "    this.machine.setDepth(a.lit ? 9002 : this.apocMachineDepth);
    this.pl.setDepth(a.lit ? 9002.5 : this.apocPlDepth); // tu personaje también se ve sobre el negro
    a.drawBurn();"
  $s }
"ok"
