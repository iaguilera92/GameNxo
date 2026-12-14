const edit = require('../_temp/rep.cjs');
edit('src/fx/powerDemo.ts', [[`        persp: mp.s,
        impactMs,
        peakMs,
      },`, `        persp: mp.s,
        impactMs,
        peakMs,
        shake: (_ms, px) => this.shake(px), // (cambio 984) en px, sin el tope de 10 de la cámara de la demostración
      },`]]);
