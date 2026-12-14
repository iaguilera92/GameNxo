const edit = require('../_temp/rep.cjs');
edit('src/scenes/MatchScene.ts', [[`    if (!this.serveCtl.startToss(kind)) return;
    this.phase = 'toss';`, `    if (!this.serveCtl.startToss(kind)) return;
    this.phase = 'toss';
    // (cambio 984, usuario) la pelota que sube NO lleva el efecto del SAQUE CON EFECTO (quedaba del saque anterior): sale recién con el golpe
    this.ball.setSpinServeTrail(false);`]]);
edit('src/objects/Ball.ts', [[`    this.setComboPrecision(false);
    this.history = [];`, `    this.setComboPrecision(false);
    this.setSpinServeTrail(false); // (cambio 984) el del SAQUE CON EFECTO tampoco queda para la pelota siguiente
    this.history = [];`]]);
