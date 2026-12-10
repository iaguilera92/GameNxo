/**
 * (cambio 830) lo que usa el SERVIDOR de las reglas del juego (tools/build-server-rules.mjs lo empaqueta en backend/src/game/rules.gen.js):
 * las operaciones (serverOps.ts) y cómo pasar entre el perfil de la BD (profileWire.ts) y el estado del jugador.
 */
export { runOp, runInternalOp, RANDOM_OPS, SERVER_AUTHORITY } from './serverOps';
export { newPlayer } from './player';
export { migratePlayer } from './migrate';
export { toPerfil, applyPerfil } from './profileWire';
