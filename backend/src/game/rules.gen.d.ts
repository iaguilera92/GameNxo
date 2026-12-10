// (cambio 830) tipos de rules.gen.js (las reglas del juego empaquetadas desde frontend/src/domain/serverBundle.ts). El estado del jugador
// es opaco para el servidor: solo pasa por las reglas. El perfil es el de la BD (src/profile/profile.ts).
import type { Perfil } from '../profile/profile.js';

export type PlayerState = { readonly __estado: unique symbol };
export interface OpCtx {
  now: number;
  rng: () => number;
  /** (cambio 839) la hace el servidor */
  server?: boolean;
}
export type OpResult = { ok: true; state: PlayerState; out?: unknown } | { ok: false; error: string };

export function runOp(s: PlayerState, name: string, args: readonly unknown[], ctx: OpCtx): OpResult;
/** (cambio 834) operaciones que hace el propio servidor (la app no las puede pedir) */
export function runInternalOp(s: PlayerState, name: string, args: readonly unknown[], ctx: OpCtx): OpResult;
/** (cambio 836) el servidor entrega los premios: el PUT del perfil no cambia la economía */
export const SERVER_AUTHORITY: boolean;
export const RANDOM_OPS: ReadonlySet<string>;
export function newPlayer(starter?: string): PlayerState;
export function migratePlayer(raw: unknown, starter?: string): PlayerState;
export function toPerfil(s: PlayerState): Perfil;
export function applyPerfil(base: PlayerState, p: Perfil): PlayerState;
