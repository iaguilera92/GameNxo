. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\scenes\MatchScene.ts' { param($s)
  $s = Sub $s "import { EnergyCineFx, type EnergyFocus } from '../fx/energyBallCine';" "import { EnergyCineFx, type EnergyFocus } from '../fx/energyBallCine';
import { ApocalipsisCine, ensureApocalipsisArt, queueApocalipsisArt } from '../fx/apocalipsisCine';"
  $s = Sub $s "  private energyCine!: EnergyCineFx;" "  private energyCine!: EnergyCineFx;
  /** (13-12-2026) ULTI APOCALIPSIS: su cinemática en curso (fx/apocalipsisCine.ts; el partido queda congelado mientras dura) */
  private apoc: ApocalipsisCine | null = null;
  /** (13-12-2026) APOCALIPSIS: hasta cuándo (time.now) la pelota de la ULTI va oculta tras la cinemática (el meteorito ya la mostró) */
  private apocHideBall = 0;"
  $s = Sub $s "    this.netRemoteCine = false;
    this.netFlashSwing = undefined;" "    this.netRemoteCine = false;
    this.apoc?.destroy();
    this.apoc = null;
    this.apocHideBall = 0;
    this.netFlashSwing = undefined;"
  $s = Sub $s "    queueUltiImpactFx(this.load, [getProfile().inferno]); // hojas del golpe de la ULTI, una por color (fx/ImpactFx.ts)" "    queueUltiImpactFx(this.load, [getProfile().inferno]); // hojas del golpe de la ULTI, una por color (fx/ImpactFx.ts)
    if (getProfile().inferno === 'apocalipsis') queueApocalipsisArt(this.load); // (13-12-2026) la del rival online se pide al llegar su aviso"
  $s = Sub $s "    if (isLegendaryInferno(getProfile().inferno)) {
      this.startLegend(c);" "    // (13-12-2026) APOCALIPSIS es legendaria pero NO usa el peloteo de la legendaria: es la ULTI de siempre y, al golpear, su cinemática
    if (isLegendaryInferno(getProfile().inferno) && getProfile().inferno !== 'apocalipsis') {
      this.startLegend(c);"
  $s = Sub $s "      onHit: () => this.infernoImpact(c)," "      onHit: () => {
        this.infernoImpact(c);
        // (13-12-2026) APOCALIPSIS: el golpe ya salió (va hacia el rival); se congela el partido y cae el meteorito sobre él
        if (el === 'apocalipsis' && this.infernoFlight) this.apocBegin(this.bot);
      },"
  $s = Sub $s "    return this.cine.active || this.legend !== null || this.comboPause !== null" "    return this.cine.active || this.legend !== null || this.apoc !== null || this.comboPause !== null"
  $s = Sub $s "    this.ball.render(dt);
    // humo del SMASH en vuelo" "    this.ball.render(dt);
    // (13-12-2026) APOCALIPSIS: tras su cinemática la pelota de la ULTI sigue oculta hasta que llega a la víctima (el meteorito ya fue el golpe)
    if (this.apocHideBall) {
      const hide = this.infernoFlight && this.phase === 'rally' && this.time.now < this.apocHideBall;
      this.ball.sprite.setVisible(!hide);
      this.ball.shadow.setVisible(!hide);
      if (!hide) this.apocHideBall = 0;
    }
    // humo del SMASH en vuelo"
  $s = Sub $s "      if (isInfernoPower(power) && isLegendaryInferno(power)) this.netRemoteLegend(a.data);" "      // (13-12-2026) APOCALIPSIS: la cinemática de la ULTI de siempre y, al golpear, la del meteorito (netRemoteInfernoCine)
      if (power === 'apocalipsis') {
        ensureApocalipsisArt(this);
        this.netRemoteInfernoCine(a.data);
      } else if (isInfernoPower(power) && isLegendaryInferno(power)) this.netRemoteLegend(a.data);"
  $s = Sub $s "        bt.ch.setCharging(false); // suelta la pose de espera: su golpe sigue desde la raqueta atrás
        this.ghosts.end();
        this.netEndRemoteCine();
      }," "        bt.ch.setCharging(false); // suelta la pose de espera: su golpe sigue desde la raqueta atrás
        this.ghosts.end();
        // (13-12-2026) APOCALIPSIS del rival: el meteorito cae sobre MI mitad; su golpe (que llega mientras) se aplica al terminar
        if (el === 'apocalipsis' && !this.net2) {
          this.apocBegin(this.player, () => {
            this.netEndRemoteCine();
            if (this.infernoFlight) this.apocHideBall = this.time.now + 3000;
          });
          return;
        }
        this.netEndRemoteCine();
      },"
  # el update: la cinemática corre con el partido congelado
  $s = Sub $s "    if (this.legendFade) this.legendFade = this.energyCine.drawDark(0, Math.min(deltaMs / 1000, 0.05));" "    // (13-12-2026) ULTI APOCALIPSIS: el meteorito cae con el partido congelado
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
    if (this.legendFade) this.legendFade = this.energyCine.drawDark(0, Math.min(deltaMs / 1000, 0.05));"
  # la función que la arma
  $s = Sub $s "  /** ULTI LEGENDARIA propia (este teléfono la lanza): guion con semilla y la carga de 6 s. ``c`` = contacto validado de la ULTI. */" "  /**
   * (13-12-2026, usuario) ULTI APOCALIPSIS: tras el golpe de la ULTI (ya en vuelo hacia ``victim``), el partido se congela y cae el meteorito
   * sobre la mitad de la víctima (fx/apocalipsisCine.ts). ``after`` = al volver la luz (el rival online: aplicar su golpe, que llegó mientras).
   * En este teléfono la pelota sigue oculta hasta llegar a la víctima: el golpe y la regla de punto son los de toda ULTI.
   */
  private apocBegin(victim: Actor, after?: () => void) {
    this.apoc?.destroy();
    ensureApocalipsisArt(this);
    const mine = victim === this.player;
    // la mitad de la víctima en pantalla: rival = de su fondo a la red; yo = de la red a mi fondo
    const far = project(mine ? NET_X : COURT.right, LAT_C);
    const near = project(mine ? COURT.left : NET_X, LAT_C);
    const nearW = project(mine ? COURT.left : NET_X, COURT.bottom).sx - project(mine ? COURT.left : NET_X, COURT.top).sx;
    const feet = project(victim.x, victim.y);
    const b = this.ball.s;
    const bp = project(b.x, b.y, b.z);
    this.stopCharge();
    this.apoc = new ApocalipsisCine(
      this,
      {
        victim: victim.ch,
        land: { x: feet.sx, y: clamp(feet.sy, far.sy + 20, near.sy - 20) },
        ball: { x: bp.sx, y: bp.sy },
        half: { top: far.sy, bottom: near.sy, bottomW: Math.abs(nearW) },
        persp: feet.s,
      },
      () => {
        infernoSound.impact(this, 'apocalipsis');
        sfx(this, 'impacto-ulti-fuego', 1);
      },
      () => {
        this.apoc = null;
        this.netCineSeen = true;
        if (!mine && this.infernoFlight) this.apocHideBall = this.time.now + 3000;
        after?.();
      },
    );
    sfx(this, 'impacto-ulti-fuego', 0.8); // el golpe al cielo
  }

  /** ULTI LEGENDARIA propia (este teléfono la lanza): guion con semilla y la carga de 6 s. ``c`` = contacto validado de la ULTI. */"
  $s }
"ok"
