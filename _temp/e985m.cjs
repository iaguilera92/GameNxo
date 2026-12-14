const fs = require('fs');
const f = 'NOTAS-CLAUDE.txt';
const s = fs.readFileSync(f, 'utf8');
const nl = s.includes('\r\n') ? '\r\n' : '\n';
const lines = [
'[cambio 985] (15-12-2026, usuario) Lista de arreglos del partido (2.ª tanda: 9, 13, 17 y 18). Respaldo: _temp/respaldo-matchscene/c985/ (con btn-def-flip.webp / .png).',
'  DUELO RED (17, opción B): sobre cada personaje el ACIERTO grande (¡PERFECTO! hasta 30 ms, BIEN hasta 90 ms, si no PRONTO / TARDE) y, chico debajo, los ms con su lado ("4 ms antes", "12 ms tarde", "justo"). logic/NetDuel.ts tapVerdict (+ prueba en tools/test-net-duel.mjs); MatchScene.duelPopVerdict. Los tres casos (es el mismo dibujo).',
'  RAQUETA (9): la recogida se ve SIEMPRE (ya no la agarra al vuelo con tu SUPER SMASH ni con tu ESPECIAL / ULTI en camino), 1,35 veces más rápida (NxoActor PICKUP_SPEED). Mientras se agacha ya no queda aturdido (sin stun): se mueve a media velocidad (tú y el rival bot) y no golpea. El DEFENSIVO pedido durante la recogida (tú con el botón; el bot con REMATE_RESCUE / poder en camino) sale AL TERMINARLA (RacketLostCtl.queueAfterPickup / afterPickup) y la pelota espera quieta en la zona de retención del DEFENSIVO (MatchScene.pickupBallHold; 1v1 online: \'ball-hold\' al otro teléfono). El rival online: su teléfono decide; aquí se ve su recogida como siempre.',
'  VOLTERETA (13) fuera: tipo DefensivePower, catálogo, Tienda, frase, bot (BOT_DEFENSIVES), botón (buttonArt, assets al respaldo), icono, logic/DefensiveMoves (FLIP, flipPose; flipSide queda para el PATINAJE), defensiveFx.flipLand, demostración (powerDemo.execFlip), MatchScene (startFlip, flipLandFx y sus ramas del bot / rival online / compañero). Un \'flip\' de un teléfono viejo se ignora.',
'  METEORITOS (18, ULTI épica) fuera: tipo InfernoPower, catálogo, Tienda, frase, bot (INFERNOS), y sus tablas y dibujo en InfernoFx (updateMeteor), ImpactFx, infernoGaze y wallFx. El METEORO (APOCALIPSIS) y el DEFENSIVO METEORO no se tocan.',
'  BD regenerada (sin defensive:flip ni inferno:meteor, ni sus productos), rules.gen.js, docs (BASE-DE-DATOS, SPRITES, DEMOS-PODERES, ECONOMIA). Quitar en Google Play Console y App Store Connect: defensive_flip, inferno_meteor, inferno_meteor_oferta.',
'  npx tsc 0, check-match 0, check-supabase-sql 0 errores, uiArbiter + tutorialHooks 23/23, test-net-duel 36, test-defensive-moves 4. Ya fallaban antes (sin relación): test-ranked, test-shop-rotation, test-pase-monedas, test-pase-premios-ocultos, test-combo, test-energy-rally. SIN PROBAR en juego.',
];
fs.appendFileSync(f, (s.endsWith(nl) ? '' : nl) + lines.join(nl) + nl);
console.log('ok');
