const edit = require('../_temp/rep.cjs');
edit('src/ui/PowerDialog.ts', [[`      hintR.setAlpha(1);
      if (!sl || sl.noDemo) {`, `      hintR.setAlpha(page === 1 ? 0 : 1); // (cambio 984, usuario) en EN ACCIÓN no sale "EN ACCIÓN ›" abajo a la derecha (en el tutorial show() volvía a encenderlo)
      if (!sl || sl.noDemo) {`]]);
