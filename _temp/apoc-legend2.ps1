. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\objects\Character.ts' { param($s) Sub $s "  impactStun(kind: 'smash' | 'inferno', ms: number, throwRacket = true): boolean {
    return this.nxo?.impactStun(kind, ms, throwRacket) ?? false;
  }" "  impactStun(kind: 'smash' | 'inferno', ms: number, throwRacket = true): boolean {
    return this.nxo?.impactStun(kind, ms, throwRacket) ?? false;
  }
  /** (13-12-2026) quita la raqueta que el propio dibujo tiró al aturdirse (impactStun con throwRacket): la cambia la de la escena */
  dropThrownRacket() {
    this.nxo?.dropThrownRacket();
  }" }
Ed 'src\objects\NxoActor.ts' { param($s)
  $s = Sub $s "    this.scene.time.delayedCall(ms, () => this.endBusy('stun'));
    return true;
  }

  /** Resistencia del COMBO" "    // (13-12-2026) un aturdido nuevo reemplaza al anterior: el fin del viejo no corta el nuevo (APOCALIPSIS: el del meteorito y luego el real)
    const tok = ++this.stunTok;
    this.scene.time.delayedCall(ms, () => tok === this.stunTok && this.endBusy('stun'));
    return true;
  }
  private stunTok = 0;

  /** (13-12-2026) quita la raqueta que tiró el propio dibujo (throwLooseRacket): la de la escena (MatchScene.loseRacket) toma su lugar */
  dropThrownRacket() {
    this.dropLooseRacket();
  }

  /** Resistencia del COMBO"
  $s }
Ed 'src\scenes\MatchScene.ts' { param($s)
  $s = Sub $s "    this.ultiTick(); // ULTI en juego" "    this.ultiTick(); // ULTI en juego
    this.apocVictimTick(); // (13-12-2026) APOCALIPSIS: la víctima aturdida por el meteorito hasta el golpe real"
  $s = Sub $s "  private loseRacket(a: Actor, at?: { x: number; y: number }) {" "  /**
   * (13-12-2026) APOCALIPSIS: tras el último golpe la víctima sigue con el aturdido del meteorito (sin raqueta de dibujo) hasta que le llega el
   * golpe real (loseRacket pone la de verdad). Si no la alcanza, se levanta al pasar el tiempo.
   */
  private apocVictimTick() {
    const v = this.apocVictim;
    if (!v) return;
    if (v.a.racket || this.phase !== 'rally') {
      this.apocVictim = null;
      if (this.phase !== 'rally') v.a.ch.resetPose();
      return;
    }
    if (this.time.now < v.until) return;
    this.apocVictim = null;
    v.a.ch.resetPose();
  }

  private loseRacket(a: Actor, at?: { x: number; y: number }) {
    a.ch.dropThrownRacket(); // (13-12-2026) la que tiró el dibujo del aturdido (APOCALIPSIS) se cambia por la de verdad"
  $s }
"ok"
