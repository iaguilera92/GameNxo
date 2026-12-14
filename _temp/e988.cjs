require('../_temp/rep.cjs')('src/scenes/MatchScene.ts', [
[`    const deep = this.ball.s.x <= NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH;`, `    const deep = this.defDeep();`],
[`  private activateDash(): boolean {`, `  /** (cambio 988) ¿la pelota ya pasó la red y llegó a la zona desde la que se puede usar el DEFENSIVO (DEF_HOLD_DEPTH de tu cuadro de saque)? */
  private defDeep() {
    return this.ball.s.x <= NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
  }
  private activateDash(): boolean {`],
[`      dash = dead || (this.phase === 'rally' && !this.serving && !this.dashPlan(0.05));`, `      dash = dead || (this.phase === 'rally' && !this.serving && !this.dashPlan(0.05));
      // (cambio 988, usuario: "el SAMURAI se puede activar antes de que la pelota pase la red") el botón se enciende recién cuando el DEFENSIVO se puede
      // usar de verdad: la pelota del rival ya pasó la red y llegó a la zona de activación (la misma regla de activateDash; antes se encendía con la
      // previsión, con la pelota aún en su campo)
      if (!dash && this.phase === 'rally' && this.lastHitter === 'bot' && !this.serving && !this.defDeep()) dash = true;`]]);
