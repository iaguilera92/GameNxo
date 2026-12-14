. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\scenes\MatchScene.ts' { param($s)
  # ---- deshacer el flujo anterior (ULTI normal + meteorito + pelota oculta)
  $s = Sub $s "import { ApocalipsisCine, ensureApocalipsisArt, queueApocalipsisArt } from '../fx/apocalipsisCine';" "import { ApocalipsisCine, ensureApocalipsisArt, queueApocalipsisArt } from '../fx/apocalipsisCine';
import { APOCALIPSIS, APOCALIPSIS_MATCH_CINE, planApocalipsis } from '../logic/EnergyRally';"
  $s = Sub $s "  /** (13-12-2026) ULTI APOCALIPSIS: su cinemática en curso (fx/apocalipsisCine.ts; el partido queda congelado mientras dura) */
  private apoc: ApocalipsisCine | null = null;
  /** (13-12-2026) APOCALIPSIS: hasta cuándo (time.now) la pelota de la ULTI va oculta tras la cinemática (el meteorito ya la mostró) */
  private apocHideBall = 0;" "  /** (13-12-2026) ULTI APOCALIPSIS: el dibujo de su guion (fx/apocalipsisCine.ts); sigue vivo tras el último golpe hasta que se va el cráter */
  private apoc: ApocalipsisCine | null = null;
  /** (13-12-2026) APOCALIPSIS: la víctima que quedó con el aturdido de la cinemática (sin raqueta de mentira) hasta que llegue el golpe real */
  private apocVictim: { a: Actor; until: number } | null = null;"
  $s = Sub $s "    this.apoc?.destroy();
    this.apoc = null;
    this.apocHideBall = 0;" "    this.apoc?.destroy();
    this.apoc = null;
    this.apocVictim = null;"
  $s = Sub $s "    // (13-12-2026) APOCALIPSIS es legendaria pero NO usa el peloteo de la legendaria: es la ULTI de siempre y, al golpear, su cinemática
    if (isLegendaryInferno(getProfile().inferno) && getProfile().inferno !== 'apocalipsis') {" "    if (isLegendaryInferno(getProfile().inferno)) {"
  $s = Sub $s "      onHit: () => {
        this.infernoImpact(c);
        // (13-12-2026) APOCALIPSIS: el golpe ya salió (va hacia el rival); se congela el partido y cae el meteorito sobre él
        if (el === 'apocalipsis' && this.infernoFlight) this.apocBegin(this.bot);
      }," "      onHit: () => this.infernoImpact(c),"
  $s = Sub $s "    return this.cine.active || this.legend !== null || this.apoc !== null || this.comboPause !== null" "    return this.cine.active || this.legend !== null || this.comboPause !== null"
  $s = Sub $s "    // (13-12-2026) APOCALIPSIS: tras su cinemática la pelota de la ULTI sigue oculta hasta que llega a la víctima (el meteorito ya fue el golpe)
    if (this.apocHideBall) {
      const hide = this.infernoFlight && this.phase === 'rally' && this.time.now < this.apocHideBall;
      this.ball.sprite.setVisible(!hide);
      this.ball.shadow.setVisible(!hide);
      if (!hide) this.apocHideBall = 0;
    }
" ""
  $s = Sub $s "      // (13-12-2026) APOCALIPSIS: la cinemática de la ULTI de siempre y, al golpear, la del meteorito (netRemoteInfernoCine)
      if (power === 'apocalipsis') {
        ensureApocalipsisArt(this);
        this.netRemoteInfernoCine(a.data);
      } else if (isInfernoPower(power) && isLegendaryInferno(power)) this.netRemoteLegend(a.data);" "      // (13-12-2026) APOCALIPSIS: legendaria (su guion, espejado); sus imágenes se piden ya si no estaban (el meteorito sale segundos después)
      if (power === 'apocalipsis') ensureApocalipsisArt(this);
      if (isInfernoPower(power) && isLegendaryInferno(power)) this.netRemoteLegend(a.data);"
  $s = Sub $s "        // (13-12-2026) APOCALIPSIS del rival: el meteorito cae sobre MI mitad; su golpe (que llega mientras) se aplica al terminar
        if (el === 'apocalipsis' && !this.net2) {
          this.apocBegin(this.player, () => {
            this.netEndRemoteCine();
            if (this.infernoFlight) this.apocHideBall = this.time.now + 3000;
          });
          return;
        }
        this.netEndRemoteCine();" "        this.netEndRemoteCine();"
  $s = Sub $s "    // (13-12-2026) ULTI APOCALIPSIS: el meteorito cae con el partido congelado
    if (this.apoc) {
      this.flu.lastFrame = 0;
      if (this.net) {
        this.diagStateAt = performance.now();
        this.flu.lastIn = 0;
        this.fluSkip = true;
      }
      this.apoc.update(Math.min(deltaMs, 50));
      return;
    }
" ""
  # quitar apocBegin entero
  $i = $s.IndexOf("  /**`r`n   * (13-12-2026, usuario) ULTI APOCALIPSIS: tras el golpe de la ULTI"); if ($i -lt 0) { $i = $s.IndexOf("  /**`n   * (13-12-2026, usuario) ULTI APOCALIPSIS: tras el golpe de la ULTI") }
  $j = $s.IndexOf("  /** ULTI LEGENDARIA propia (este teléfono la lanza)")
  if ($i -lt 0 -or $j -lt $i) { throw "no apocBegin" }
  $s = $s.Remove($i, $j - $i)
  # ---- el guion legendario
  $s = Sub $s "  power: 'energy' | 'hurricane' | 'helicopter';" "  power: 'energy' | 'hurricane' | 'helicopter' | 'apocalipsis';
  /** (13-12-2026) APOCALIPSIS: ya cayó el meteorito / ya salió el globo / corre bajo el globo (1 corriendo, 2 llegó) */
  apocHit?: boolean;
  apocPeak?: boolean;
  apocMove?: number;"
  $s = Sub $s "  return p === 'hurricane' || p === 'helicopter' ? p : 'energy';" "  return p === 'hurricane' || p === 'helicopter' || p === 'apocalipsis' ? p : 'energy';"
  $s = Sub $s "  return power === 'energy' ? planEnergyRally(a, v, seed) : planHurricane(a, v, seed, power === 'helicopter');" "  if (power === 'apocalipsis') return planApocalipsis(a, v, seed); // (13-12-2026)
  return power === 'energy' ? planEnergyRally(a, v, seed) : planHurricane(a, v, seed, power === 'helicopter');"
  $s = Sub $s "const HURRICANE_COL_CHARGE = { core: HURRICANE_COL.core, light: HURRICANE_COL.light, cyan: HURRICANE_COL.gold, deep: HURRICANE_COL.deep };" "const HURRICANE_COL_CHARGE = { core: HURRICANE_COL.core, light: HURRICANE_COL.light, cyan: HURRICANE_COL.gold, deep: HURRICANE_COL.deep };
/** (13-12-2026) colores de la carga del APOCALIPSIS: rojo */
const APOC_COL_CHARGE = { core: 0xfff0e8, light: 0xffb08a, cyan: 0xff3a1a, deep: 0x8a0a06 };"
  $s = Sub $s "    this.energyCine.setPalette(hurCharge ? HURRICANE_COL_CHARGE : undefined); // HURACÁN: la misma carga en oro y viento" "    const apocCharge = power === 'apocalipsis';
    if (apocCharge) ensureApocalipsisArt(this);
    this.energyCine.setPalette(apocCharge ? APOC_COL_CHARGE : hurCharge ? HURRICANE_COL_CHARGE : undefined); // HURACÁN: la misma carga en oro y viento; APOCALIPSIS, en rojo"
  $s = Sub $s "      profile: hurCharge ? HURRICANE_MATCH_CINE : ENERGY_MATCH_CINE, // (17-11-2026) 1,8 s (antes 6 s)" "      profile: apocCharge ? APOCALIPSIS_MATCH_CINE : hurCharge ? HURRICANE_MATCH_CINE : ENERGY_MATCH_CINE, // (17-11-2026) 1,8 s (antes 6 s)"
  $s = Sub $s "    run.stage = 'rally';
    run.t = 0;
    this.energyCine.hideCharge();
    this.energyCine.setDark(ENERGY_CINE.darken);" "    run.stage = 'rally';
    run.t = 0;
    this.energyCine.hideCharge();
    if (run.power === 'apocalipsis') {
      this.apocStart(run);
      return;
    }
    this.energyCine.setDark(ENERGY_CINE.darken);"
  $s = Sub $s "    if (run.plan.kind === 'hurricane') {
      this.tickHurricane(run, t, dtMs);
      return;
    }" "    if (run.plan.kind === 'hurricane') {
      this.tickHurricane(run, t, dtMs);
      return;
    }
    if (run.plan.kind === 'apocalipsis') {
      this.tickApocalipsis(run, dtMs);
      return;
    }"
  # tickLegend suma run.t antes de llamarnos: el APOCALIPSIS lleva su propio reloj (cámara lenta) -> se descuenta
  $s = Sub $s "  /**
   * (09-12-2026, usuario) HURACÁN: desde el cuadro 2 de golpes-8 en la T el cuerpo se va poniendo AMARILLO" "  /**
   * (13-12-2026, usuario) ULTI APOCALIPSIS (logic/EnergyRally.ts planApocalipsis; dibujo: fx/apocalipsisCine.ts). Fin de la carga: el golpe al
   * cielo (el swing de la ULTI, que se queda en el cuadro 8 de ulti-1) y empieza el dibujo. La pelota real no se ve hasta que sale el globo.
   */
  private apocStart(run: LegendRun) {
    const A = run.att === 'player' ? this.player : this.bot;
    const V = run.att === 'player' ? this.bot : this.player;
    this.fire.clear();
    this.infernoFlight = false;
    this.ball.quietFx = false;
    this.ball.setPower(false);
    this.ball.setKind('normal');
    this.ball.setMaxCharge(false);
    this.netCineSeen = true;
    // el golpe al cielo: el swing de la ULTI desde su pose de espera, y se queda en el cuadro 8
    A.ch.setCharging(false);
    A.ch.facing = 1;
    if (A.ch.infernoHold()) A.ch.infernoPre();
    A.ch.swing(true, false, false, false);
    A.ch.holdFollowThrough(7);
    const s = this.ball.s;
    const bp = project(s.x, s.y, s.z);
    infernoImpactFx(this, bp.sx, bp.sy, bp.s, 'apocalipsis');
    sfx(this, 'inferno-hit', 0.6);
    this.ball.sprite.setVisible(false);
    this.ball.shadow.setVisible(false);
    // la mitad de la víctima en pantalla: el rival = de su fondo a la red; yo = de la red a mi fondo
    const mine = V === this.player;
    const far = project(mine ? NET_X : COURT.right, LAT_C);
    const near = project(mine ? COURT.left : NET_X, LAT_C);
    const nearX = mine ? COURT.left : NET_X;
    const nearW = Math.abs(project(nearX, COURT.bottom).sx - project(nearX, COURT.top).sx);
    const feet = project(V.x, V.y);
    const af = project(A.x, A.y);
    this.apoc?.destroy();
    const plan = run.plan;
    this.apoc = new ApocalipsisCine(
      this,
      {
        victim: V.ch,
        land: { x: feet.sx, y: clamp(feet.sy, far.sy + 20, near.sy - 20) },
        ball: { x: bp.sx, y: bp.sy },
        attW: 62 * af.s * VIEW.CHAR_K,
        half: { top: far.sy, bottom: near.sy, bottomW: nearW },
        persp: feet.s,
        impactMs: plan.apoc!.impactMs,
        peakMs: plan.apoc!.peakMs,
      },
      {
        // el meteorito: la víctima queda como con toda ULTI, aturdida y sin raqueta (solo el dibujo: el golpe real es el último)
        impact: () => {
          if (this.legend !== run) return;
          run.apocHit = true;
          infernoSound.impact(this, 'apocalipsis');
          sfx(this, 'impacto-ulti-fuego', 1);
          const stunMs = plan.endMs - plan.apoc!.impactMs + 1200;
          this.tweens.killTweensOf(V);
          V.ch.impactStun('inferno', stunMs, true);
        },
        peak: () => {},
      },
    );
  }

  /**
   * (13-12-2026, usuario) Cada fotograma del APOCALIPSIS (partido congelado): el dibujo (golpe al cielo, columna, negro, cielo, rayos, meteorito,
   * explosión y cráter) y, en el máximo de la explosión, el GLOBO que sale del cráter hacia el que la lanza; éste corre a ponerse debajo y lo
   * devuelve con su smash (smash-power, ~0,2 s de cámara lenta antes del contacto) = el golpe REAL de la ULTI (legendFinalSwing) y la
   * devolución de toda ULTI (legendRelease). Los tres casos: usuario (att = player), rival online (att = bot, espejado; aquí soy la víctima) y el
   * bot no la usa.
   */
  private tickApocalipsis(run: LegendRun, dtMs: number) {
    const plan = run.plan;
    const AP = APOCALIPSIS;
    const A = run.att === 'player' ? this.player : this.bot;
    const V = run.att === 'player' ? this.bot : this.player;
    const [lob, fin] = plan.shots;
    // cámara lenta justo antes del contacto (el reloj del guion avanza menos)
    if (run.t > fin.t0 - AP.slowMs && run.t - dtMs < fin.t0) run.t -= dtMs * (1 - AP.slowK);
    const t = run.t;
    const dt = dtMs / 1000;
    this.apoc?.update(t, dtMs);
    // posiciones: el rival quieto en su sitio; el que la lanza corre bajo el globo
    this.legendLocal(run, attackerAt(plan, t, run.pa), run.pa);
    A.x = run.pa.x;
    A.y = run.pa.y;
    this.legendLocal(run, plan.vic, run.pv);
    V.x = run.pv.x;
    V.y = run.pv.y;
    // el globo sale del humo del cráter: se ve la pelota, con su estela de fuego roja
    if (!run.apocPeak && t >= lob.t0) {
      run.apocPeak = true;
      this.ball.sprite.setVisible(true);
      this.ball.shadow.setVisible(true);
      this.ball.setKind('lob');
      this.infernoEl = 'apocalipsis';
      this.fire.setElement('apocalipsis');
    }
    const M = plan.move;
    if (M && !run.apocMove && t >= M.t0) {
      run.apocMove = 1;
      A.ch.releaseFollowThrough(); // deja la pose fija (cuadro 8 de ulti-1)
      A.ch.setMoving(true, run.mirror ? -1 : 1, 1);
    }
    if (M && run.apocMove === 1 && t >= M.t1) {
      run.apocMove = 2;
      A.ch.setMoving(false, 0);
    }
    // ÚLTIMO GOLPE: el smash del HURACÁN (smash-power, por arriba: la pelota llega en globo y alta)
    if (!(run.done[1] & 1) && t >= fin.t0 - ENERGY_RALLY.swingLeadMs) {
      run.done[1] |= 1;
      A.ch.setCharging(false);
      A.ch.setMoving(false, 0);
      this.ball.setKind('lob');
      this.legendFinalSwing(run, fin);
      if (this.legend !== run) return;
    }
    if (!(run.done[1] & 2) && t >= fin.t0) {
      run.done[1] |= 2;
      this.cameras.main.shake(180, 0.012);
      this.legendFinalLaunch(run, fin);
      if (this.legend !== run) return;
    }
    // la pelota (oculta hasta el globo)
    const sh = shotAt(plan, t);
    shotBallAt(sh, t, run.pb);
    this.legendLocal(run, run.pb, run.pb);
    const s = this.ball.s;
    const fl = Math.max(1, sh.t1 - sh.t0) / 1000;
    const m = run.mirror ? -1 : 1;
    s.vx = (m * (sh.to.x - sh.from.x)) / fl;
    s.vy = (m * (sh.to.y - sh.from.y)) / fl;
    s.vz = 0;
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.pb.z;
    this.ball.depthBoost = this.apoc?.lit ? 9003 : 0; // sobre el negro mientras vuelve la luz
    this.ball.render(dt);
    this.fire.update(s, run.apocPeak === true, this.ball.sprite.visible);
    this.renderActors();
    // la víctima, iluminada sobre el negro
    if (this.apoc?.lit) V.ch.setDepth(9002);
    this.legendZoneFrame(run, dt);
    if (t >= plan.endMs) this.legendFinish(run);
  }

  /**
   * (09-12-2026, usuario) HURACÁN: desde el cuadro 2 de golpes-8 en la T el cuerpo se va poniendo AMARILLO"
  # legendFinalSwing: el que la lanza no se queda en el aire
  $s = Sub $s "      if (run.power === 'hurricane') pl.ch.holdFollowThrough(HURRICANE.finishFrame);" "      if (run.power === 'hurricane') pl.ch.holdFollowThrough(HURRICANE.finishFrame);
      // (13-12-2026) APOCALIPSIS: su golpe va en el suelo (el smash termina solo)"
  # legendRelease: la víctima del APOCALIPSIS sigue aturdida y sin raqueta hasta que llega el golpe real
  $s = Sub $s "    // el rival se levanta (estaba tendido tras sus estiradas / el golpe de viento)
    this.tweens.killTweensOf(V);
    V.lift = 0;
    V.ch.resetPose();" "    // el rival se levanta (estaba tendido tras sus estiradas / el golpe de viento)
    this.tweens.killTweensOf(V);
    V.lift = 0;
    if (run.power === 'apocalipsis') {
      // (13-12-2026, usuario) APOCALIPSIS: sigue aturdido y sin raqueta (el dibujo del meteorito) hasta que le llega el golpe real de la ULTI;
      // quieto mientras tanto. Si el golpe no lo alcanza, se levanta solo (apocVictimTick)
      const hold = APOCALIPSIS.finalMs + 900;
      V.stun = Math.max(V.stun, hold / 1000);
      this.apocVictim = { a: V, until: this.time.now + hold };
    } else V.ch.resetPose();"
  # legendEnd: el dibujo del APOCALIPSIS (el cráter se va DESPUÉS del último golpe)
  $s = Sub $s "    this.windSphere.hide();
    this.energyCine.setPalette();" "    this.windSphere.hide();
    this.energyCine.setPalette();
    if (run.power === 'apocalipsis') {
      // (13-12-2026) tras el último golpe el cráter se desvanece; cortado antes, fuera todo
      if (cancel || !run.finalFired) this.apoc?.destroy();
      else this.apoc?.releaseCrater();
      this.apoc = null;
      this.ball.depthBoost = 0;
      this.ball.sprite.setVisible(true);
      this.ball.shadow.setVisible(true);
      this.legendFade = false;
      if (cancel) (run.att === 'player' ? this.player : this.bot).ch.releaseFollowThrough();
    }"
  $s }
"ok"
