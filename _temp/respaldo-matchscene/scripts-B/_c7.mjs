import fs from 'node:fs';
const f = 'src/scenes/match/ui/UiArbiter.ts';
let t = fs.readFileSync(f, 'utf8');
const end = t.indexOf(' */\n') + 4;
const head = `/**
 * TEMA: ÁRBITRO DE INTERFAZ del partido (paso 7, docs/ANALISIS-PARTIR-MATCHSCENE.md C.6). Cada fuente PIDE con set(fuente, pedido) y suelta con
 *       release(fuente); se compone con reglas fijas: opacidad = la más baja, visible = si alguien oculta queda oculto, realce = el más alto;
 *       lo que la guía pone en focus queda a 1 y visible (bright: solo a 1). Escribe realce (A), visibilidad (B) y opacidad con fundidos (C)
 *       del marcador, joystick, botones, emotes, RENDIRSE, AUTO, franja, barra del COMBO y "pruebas" (enlace: bindMatchUi.ts).
 * NO HACE: enabled, paintLocks ni la profundidad (setDepth / setSpotlight). CASO ACEPTADO (978): con TIEMPO LENTO apagándose al empezar la
 *          LEGENDARIA, la pelota queda en 6000 (no 0) mientras no hay luz, bajo el negro de 9000. Cambios de la parte C: NOTAS, cambio 980.
 * ESTADO PROPIO (private): pedidos por fuente (con su realce resuelto), y por elemento lo último escrito y su fundido.
 * ESCRIBE COMPARTIDO: depthBoost (el único que lo escribe) y visibilidad / opacidad de lo enlazado, solo cuando cambia y en cada fundido.
 * LEE: player / ball / bot al pedir (UiTargets).
 * ETAPA del cuadro: set / release al ocurrir; apply(dtMs) en el finally de update() (SIEMPRE). CICLO: reset() en create; releaseCinematics()
 *      en startPoint (antes hudSafety).
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (cada teléfono compone lo suyo). Puro (sin Phaser): tests/uiArbiter.test.ts.
 */
`;
fs.writeFileSync(f, head + t.slice(end));
