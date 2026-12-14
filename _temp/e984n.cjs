const fs = require('fs');
const f = 'NOTAS-CLAUDE.txt';
const s = fs.readFileSync(f, 'utf8');
const nl = s.includes('\r\n') ? '\r\n' : '\n';
const lines = [
'[cambio 984] (15-12-2026, usuario) Lista de arreglos del partido (1.ª tanda). Respaldo: _temp/respaldo-matchscene/c984/.',
'  COMBO: con el COMBO de otra pasiva armado (FUERZA, EFECTO, PRECISIÓN, RESISTENCIA) ya no sale la ESTIRADA (lungeContact devuelve null): era el "acercamiento de AGILIDAD" del de FUERZA. AGILIDAD sin pantalla dividida (como RESISTENCIA: solo el acercamiento y la interfaz que se va suave).',
'  APOCALIPSIS (fx/apocalipsisCine.ts): el temblor va en px de pantalla (APOC.shakePx, ApocTarget.shake). Partido: px / tamaño de la cámara (× zoom), cada empujón reinicia el anterior (antes 0,22 del ancho ≈ 110 px en el choque; ahora 18). EN ACCIÓN: sin el tope de 10 px; el último medio segundo antes del choque (APOC.nearTMs) tiembla más (hasta 15) y el choque más (18). Rayos rojos de pantalla ~la mitad de largos; desde la MITAD de la caída (antes desde que empieza), pocos (1 cada 220-360 ms) y el último medio segundo los de antes. La víctima queda en su cuadro mientras cae el meteorito (ApocalipsisCtl.apocUnfreeze al choque o al cortar). InfernoFx.clear apaga la energía roja (quedaba para la bola siguiente). La pelota que "desaparece" tras el golpe final: NO encontré la causa (sprite visible, sin profundidad ni alfa raros): queda pendiente.',
'  ULTI DEFAULT: el personaje no avanza; la pelota congelada llega a él con el mismo recorrido (InfernoCtl.infernoDashStep, el impacto desde donde está). Tú, rival bot, compañero y rival online.',
'  SAQUE CON EFECTO: la pelota que sube ya no lleva su efecto (beginToss y Ball.clearTrail lo apagan: quedaba del saque anterior); sale con el golpe.',
'  SUPER SMASH: REMATE.realS 2,5 -> 1,9 s (logic/LobSmash.ts): 0,6 s menos del círculo al golpe (tú y rival bot; el online sigue el ritmo del que lo hace).',
'  MASCOTAS: sombra a la mitad en el partido (también en el DEFENSIVO del perro) y en el VS (addPetShadow widthK 0,34).',
'  EN ACCIÓN (PowerDialog): sin "EN ACCIÓN ›" en la página de la demostración (en el tutorial show() lo volvía a encender).',
'  PERSONALIZAR, nivel 8: la mano apunta al título ZONA (guideFocus handAt). EVOLUCIÓN del DEFENSIVO bloqueada hasta el nivel 20 (UNLOCK_LEVEL.defensiveEvolve = 20: gris, candado y NIVEL 20; tocarla avisa). BD regenerada (desbloqueos) y rules.gen.js.',
'  MENÚ: PASE bloqueado: el velo va debajo del escudo nuevo y el escudo lleva su propio velo del mismo color y forma (la parte que sobresale de la card ya no queda más clara).',
'  npx tsc 0, check-match 0, check-supabase-sql 0 errores, uiArbiter.test + tutorialHooks.test 23/23. SIN PROBAR en juego.',
];
fs.appendFileSync(f, (s.endsWith(nl) ? '' : nl) + lines.join(nl) + nl);
console.log('ok');
