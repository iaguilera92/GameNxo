const fs = require('fs');
const f = 'NOTAS-CLAUDE.txt';
const s = fs.readFileSync(f, 'utf8');
const nl = s.includes('\r\n') ? '\r\n' : '\n';
const lines = [
'[cambio 986] (15-12-2026, usuario) NIVEL 8, P1 (ZONA): la ESTIRADA que salía con los golpes normales del rival. Ahora, mientras te llega su pelota, quedas TOMADO un poco más abajo de la T (L8.g8Held / g8Spot: el guion te lleva rápido y sin joystick, por TutorialDirector.playerFrozen) y sus golpes van ahí (gancho nuevo botRallyShot en botHit; el que falla por botMissAt no se toca), también la primera devolución (guidedReturnSpot). Llegas con el golpe normal. Solo usuario y rival bot (no hay tutorial en red).',
'  APOCALIPSIS (10): red de seguridad en el cuadro: al terminar el vuelo de su golpe final (pared o jugador) la pelota real se deja a la vista (setVisible, alfa 1). La causa sigue SIN encontrar en el código.',
'  npx tsc 0, check-match 0, uiArbiter + tutorialHooks 23/23 (con botRallyShot). SIN PROBAR en juego.',
];
fs.appendFileSync(f, (s.endsWith(nl) ? '' : nl) + lines.join(nl) + nl);
console.log('ok');
