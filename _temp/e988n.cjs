const fs = require('fs');
const f = 'NOTAS-CLAUDE.txt';
const s = fs.readFileSync(f, 'utf8');
const nl = s.includes('\r\n') ? '\r\n' : '\n';
fs.appendFileSync(f, (s.endsWith(nl) ? '' : nl) + '[cambio 988] (15-12-2026, usuario: "el SAMURAI se puede activar antes de que la pelota pase la red") el botón DEFENSIVO (liveAbilityTick) se enciende recién cuando la pelota del rival pasó la red y llegó a la zona de activación (defDeep: DEF_HOLD_DEPTH de tu cuadro de saque, la misma regla que ya aplicaba activateDash); antes se encendía con la previsión (dashPlan) con la pelota aún en su campo. Vale para todos los DEFENSIVOS (es la misma regla); solo el usuario (el bot y el rival online deciden aparte). Partidos guiados del tutorial: sin cambio (sus propios bloqueos). npx tsc 0, check-match 0. SIN PROBAR.' + nl);
