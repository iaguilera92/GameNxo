const edit = require('../_temp/rep.cjs');
edit('src/fx/InfernoFx.ts', [[`  clear() {
    this.hide();
  }`, `  clear() {
    this.apocEnergy = false; // (cambio 984) la energía roja del APOCALIPSIS es solo de su golpe final: no queda para la bola siguiente
    this.hide();
  }`]]);
