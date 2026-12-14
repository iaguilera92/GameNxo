. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\fx\powerDemo.ts' { param($s)
  $s = Sub $s "import { EnergyDemo } from './energyDemo';" "import { EnergyDemo } from './energyDemo';
import { ApocalipsisCine, ensureApocalipsisArt } from './apocalipsisCine';
import { APOCALIPSIS } from '../logic/EnergyRally';"
  $s = Sub $s "  private phase: 'wait' | 'flight' | 'after' | 'cut' = 'wait';" "  private phase: 'wait' | 'flight' | 'after' | 'cut' = 'wait';
  /** (13-12-2026, usuario) ULTI APOCALIPSIS: su cinemática (la del partido, fx/apocalipsisCine.ts) contra la máquina, y su reloj (ms) */
  private apoc: ApocalipsisCine | null = null;
  private apocT = 0;
  private apocMachineDepth = 0;"
  # al crearse: sus imágenes se piden ya (la demostración llega al golpe en ~3 s)
  $s = Sub $s "    if (special?.kind === 'inferno') this.infDash = new DashFx(this.st, ultiGhosts(special.el));" "    if (special?.kind === 'inferno') this.infDash = new DashFx(this.st, ultiGhosts(special.el));
    if (special?.kind === 'inferno' && special.el === 'apocalipsis') ensureApocalipsisArt(scene);"
  # el golpe de la ULTI: APOCALIPSIS no tira la bola, empieza su cinemática
  $s = Sub $s "        pl.swing(false, true, false, false, true);
        this.strike();
      },
    });
  }" "        pl.swing(false, true, false, false, true);
        if (el === 'apocalipsis') {
          this.startApocalipsis();
          return;
        }
        this.strike();
      },
    });
  }

  /**
   * (13-12-2026, usuario) EN ACCIÓN de la ULTI APOCALIPSIS (PERSONALIZAR y Tienda): el golpe al cielo con su columna de fuego, la oscuridad
   * con el cielo y sus rayos, el meteorito que cae sobre la MÁQUINA (la víctima) y la explosión con el cráter; al volver la luz, corte y otra
   * vez. La misma cinemática del partido (fx/apocalipsisCine.ts) dentro del escenario (this.st: su cámara es la de la demostración).
   */
  private startApocalipsis() {
    this.stopChargeSnd();
    this.ballOn = false;
    this.rb?.setVisible(false);
    this.pl.holdFollowThrough(7); // se queda en el cuadro 8 de ulti-1
    const b = this.ball;
    const bp = project(b.x, b.y, b.z);
    const mp = project(MACHINE_X, LAT_C);
    const far = project(COURT.right, LAT_C);
    const near = project(NET_X, LAT_C);
    const nearW = Math.abs(project(NET_X, COURT.bottom).sx - project(NET_X, COURT.top).sx);
    const af = project(this.pa.x, this.pa.y);
    const AP = APOCALIPSIS;
    const impactMs = AP.fallAt + AP.fallMs;
    const peakMs = impactMs + Math.round(((AP.peakFrame - 1) * 1000) / AP.expFps);
    this.apocT = 0;
    this.apocMachineDepth = this.machine.depth;
    this.apoc = new ApocalipsisCine(
      this.st,
      {
        victim: this.machine,
        land: { x: mp.sx, y: Math.min(mp.sy, near.sy - 20) },
        ball: { x: bp.sx, y: bp.sy },
        attW: 62 * af.s * VIEW.CHAR_K,
        half: { top: far.sy, bottom: near.sy, bottomW: nearW },
        persp: mp.s,
        impactMs,
        peakMs,
      },
      {
        impact: () => {
          this.impacted = true;
          infernoSound.impact(this.st, 'apocalipsis');
          this.destroyMachine();
        },
        peak: () => {},
      },
    );
    infernoImpactFx(this.st, bp.sx, bp.sy, bp.s, 'apocalipsis');
    this.snd('inferno-hit', 0.6);
  }

  /** Cada cuadro del APOCALIPSIS de la demostración (tiempo real). Termina un rato después de volver la luz. */
  private stepApocalipsis(realDt: number) {
    const a = this.apoc!;
    this.apocT += realDt * 1000;
    a.update(this.apocT, realDt * 1000);
    this.machine.setDepth(a.lit ? 9002 : this.apocMachineDepth);
    const AP = APOCALIPSIS;
    const peak = AP.fallAt + AP.fallMs + Math.round(((AP.peakFrame - 1) * 1000) / AP.expFps);
    if (this.apocT >= peak + AP.lightMs + 900) {
      a.destroy();
      this.apoc = null;
      this.pl.releaseFollowThrough();
      this.cut(true);
    }
  }"
  $s = Sub $s "    if (this.energyOn && this.energy) {
      // (17-11-2026) BOLA DE ENERGÍA: su secuencia con las 4 máquinas (fx/energyDemo.ts; la cinemática la mueve ella)
      if (this.phase !== 'cut') this.energy.update(dt);
    } else if (this.cine?.active) {" "    if (this.energyOn && this.energy) {
      // (17-11-2026) BOLA DE ENERGÍA: su secuencia con las 4 máquinas (fx/energyDemo.ts; la cinemática la mueve ella)
      if (this.phase !== 'cut') this.energy.update(dt);
    } else if (this.apoc) {
      // (13-12-2026) APOCALIPSIS: su cinemática (la de la ULTI puede seguir un instante tras el golpe)
      if (this.cine?.active) this.cine.update();
      this.stepApocalipsis(realDt);
    } else if (this.cine?.active) {"
  $s = Sub $s "  private reset() {
    this.cleanupRun();" "  private reset() {
    this.cleanupRun();
    this.apoc?.destroy(); // (13-12-2026) APOCALIPSIS cortado a mitad
    this.apoc = null;"
  $s = Sub $s "    this.energy?.destroy();
    this.energy = null;
    this.cine?.dispose();" "    this.energy?.destroy();
    this.energy = null;
    this.apoc?.destroy();
    this.apoc = null;
    this.cine?.dispose();"
  $s }
"ok"
