require('../_temp/rep.cjs')('src/scenes/MatchScene.ts', [[`    this.fire.update(this.ball.s, this.infernoFlight, this.ball.sprite.visible);`, `    // (cambio 985, usuario: "tras el golpe final del APOCALIPSIS la pelota desaparece") red de seguridad: al terminar el vuelo de su golpe final
    // (pared o jugador) la pelota real queda a la vista, entera (sprite, sombra y estela)
    if (this.infernoFlight && this.infernoEl === 'apocalipsis') this.apocBallWatch = true;
    else if (this.apocBallWatch && !this.infernoFlight) {
      this.apocBallWatch = false;
      if (!this.ballHidden) {
        this.ball.setVisible(true);
        this.ball.sprite.setAlpha(1);
        this.ball.shadow.setAlpha(1);
      }
    }
    this.fire.update(this.ball.s, this.infernoFlight, this.ball.sprite.visible);`],
[`  private ballHidden = false;`, `  private ballHidden = false;
  /** (cambio 985) vuela el golpe final del APOCALIPSIS: al terminar, la pelota se deja a la vista */
  private apocBallWatch = false;`]]);
