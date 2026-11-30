import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/docs/ANALISIS-PRECISION-GOLPES.md';
let s = fs.readFileSync(F, 'utf8');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('match ' + a.slice(0, 60)); s = s.replace(a, b); };
rep('| ESPECIAL (smash-power) | 6 | 288 / 316 | — | 100 | +100 ms | 0 / 0 | 0 | **mal**: golpea con la pelota a 264 de alcance (3,4 × HIT_RANGE) |', '| REMATE del globo (smash-power) | 6 | 288 / 316 | — | 100 | +100 ms | 0 / 0 | 0 | **mal**: golpea con la pelota a 264 de alcance (3,4 × HIT_RANGE). **Corregido (P8, §6)** |');
rep('**C6. El ESPECIAL del bot golpea lejos.** Al `matf-special-smash-power` llegó la pelota a 264 de alcance y el destello sale\n100 ms tarde (6 golpes). Puede ser el camino `playerImpact` / la cinemática que no pasa por `atContact`. Hay que revisarlo con la\nbandera. Afecta al bot (y al online, si allí se aplica igual).', '**C6. El REMATE del globo del bot golpea lejos (era el clip `smash-power`, no el ESPECIAL).** `botRemateSteer` lo paraba en el\ncírculo del BOTE y salta en el sitio, pero golpea cuando la pelota baja a `REMATE.contactZ` (290), muy antes del bote: alcance\nmedio 264. Además el golpe empezaba 0,13 s antes y la raqueta pasaba antes que la pelota. Solo el bot (el online no remata así:\n`canBotStartRemate` sale con `this.net`). **Corregido (P8, §6).**');
rep('| P8 | Revisar el ESPECIAL del bot (C6): por qué golpea a 264 de alcance y el destello sale 100 ms tarde. | `MatchScene.applyBotShot` / `playerImpact` | primero medir | depende | bot (y online) |', '| P8 | REMATE del globo del bot (C6): pararse bajo el punto del golpe, golpe a tiempo. **Hecho, §6.** | `MatchScene.botRemateSteer`, `canBotStartRemate`, `botRemateSpot`, `botRemateMove`, `botRemateHit`; `LobSmash.predictAtHeight`; `NxoActor.msToImpact` | posición de la IA + visual | bajo: puede rematar algo menos (ver §6) | bot |');
rep('| P5 | Snap/dashBall/defensivos suaves:', '| P5 | **Hecho (snap y dashBall), §6.** Snap/dashBall/defensivos suaves:');
s += `
## 6. Hecho (25-11-2026)

Probado en el **navegador** (Chrome sin ventana, AUTO contra el bot de nivel 8). **No en teléfono.** \`npx tsc --noEmit\` OK. Sin build.

**P8: REMATE del globo del bot.**
- \`LobSmash.predictAtHeight(ball, z)\` (nuevo): dónde estará la pelota al bajar a esa altura (misma física, sobre una copia).
- \`MatchScene.botRemateSpot\`: ese punto a \`REMATE.contactZ\`, o el bote si no hay predicción. \`botRemateSteer\` lleva al bot ahí
  (+15, el punto de la raqueta), y \`canBotStartRemate\` mide la distancia contra ese punto con la misma tolerancia de antes
  (\`LOB_SMASH.radius × 1,8\`). Sigue saltando en el sitio.
- \`BOT_REMATE_LEAD_S\` 0,13 → 0,05: el smash-power llega al impacto en ~48 ms.
- \`botRemateHit\`: si la raqueta aún no llegó, \`fxDelay = bot.ch.msToImpact()\` (nuevo en \`NxoActor\`/\`Character\`, máx 200 ms).
  La pelota la espera en el punto del golpe y el destello sale cuando llega. La física no cambia.
- \`botRemateMove\`: en un remate TARDE el dibujo baja con la pelota (\`lift\` es solo dibujo).
- Resultado: alcance medio 264 → 63; 4 de 6 remates "bien" (10–25 px, raqueta 17–33 ms antes del golpe).
  Los 2 malos (alcance 150–167) son remates en los que el bot no llegó del todo al punto.
- Riesgo: el bot se coloca antes del bote (más cerca de la red), con menos tiempo para llegar. Puede rematar algo menos a menudo.
  No cambia qué golpes valen ni la fuerza.

**P5: llegada suave tras saltar a la pelota (usuario y bot; online no, ya tiene \`netSnap\`).**
- \`Actor.snapVis\`, \`snapVisFrom\` y \`snapVisRest\`: tras \`snapToBall\` o la rama \`dashBall\`, la posición lógica salta igual que
  antes, pero el sprite se dibuja corrido hacia donde estaba y llega en \`ms\` con curva.
- \`hitFxAt\` ajusta \`ms\` al \`fxDelay\` del golpe (entre 34 y 80 ms): el sprite llega en el frame de impacto de la raqueta, mientras
  la pelota espera en el punto de contacto (\`holdVisual\`).
- Se aplica en \`renderActorPose\` (se suma, se dibuja y se resta). No cambia el alcance, el golpe ni la red.
- Comprobado que el resto baja a 0 en 80 ms (−37 → −20 → −8 → −2 → 0). En AUTO casi no hubo snaps (2–4 por partido, de 4–8
  unidades), así que **falta verlo en el teléfono con defensivos**.
- Si se nota raro: \`SNAP_VIS_MAX_MS = 0\` lo apaga.
`;
fs.writeFileSync(F, s);
console.log('ok');
