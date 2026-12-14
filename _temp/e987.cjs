require('../_temp/rep.cjs')('src/fx/powerDemo.ts', [
[`    this.shakeX *= 0.82;
    this.shakeY *= 0.82;`, `    // (cambio 987, usuario: "en EN ACCIÓN no tiembla como en el partido") temblor CONTINUO (como el de la cámara de Phaser en el partido): mientras
    // dura, cada cuadro un desvío nuevo de hasta shakeAmp px; sin él, el empujón de siempre que se apaga
    if (this.shakeLeft > 0) {
      this.shakeLeft -= realDt * 1000;
      this.shakeX = rand(-this.shakeAmp, this.shakeAmp);
      this.shakeY = rand(-this.shakeAmp, this.shakeAmp);
    } else {
      this.shakeX *= 0.82;
      this.shakeY *= 0.82;
    }`],
[`  private shake(amp: number) {
    this.shakeX = rand(-amp, amp);
    this.shakeY = rand(-amp, amp);
  }`, `  private shake(amp: number) {
    this.shakeX = rand(-amp, amp);
    this.shakeY = rand(-amp, amp);
  }
  /** (cambio 987) temblor continuo de \`px\` durante \`ms\` (reemplaza el que corre): el del APOCALIPSIS, igual que en el partido */
  private shakeLeft = 0;
  private shakeAmp = 0;
  private shakeFor(ms: number, px: number) {
    this.shakeLeft = ms;
    this.shakeAmp = px;
  }`],
[`        shake: (_ms, px) => this.shake(px), // (cambio 984) en px, sin el tope de 10 de la cámara de la demostración`, `        shake: (ms, px) => this.shakeFor(ms, px), // (cambio 984) en px, sin el tope de 10 de la cámara de la demostración // (cambio 987) continuo, como en el partido`]]);
