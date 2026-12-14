const fs = require('fs');
const f = 'NOTAS-CLAUDE.txt';
const s = fs.readFileSync(f, 'utf8');
const nl = s.includes('\r\n') ? '\r\n' : '\n';
fs.appendFileSync(f, (s.endsWith(nl) ? '' : nl) + '[cambio 987] (15-12-2026, usuario: "en EN ACCIÓN del APOCALIPSIS no tiembla como en el partido") fx/powerDemo.ts: el temblor del APOCALIPSIS es CONTINUO como la cámara de Phaser del partido (shakeFor: cada cuadro un desvío nuevo de hasta N px mientras dura; antes un empujón que se apagaba en ~5 cuadros). Mismos px que el partido (APOC.shakePx). Se corta al cortar la demostración. npx tsc 0. SIN PROBAR.' + nl);
