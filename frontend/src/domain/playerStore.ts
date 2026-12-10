/**
 * Punto único de acceso al estado del jugador desde el juego.
 *
 * Guarda en localStorage, que (10-12-2026) es la COPIA para jugar sin conexión: el progreso vive en el servidor (net/profileSync.ts
 * lo baja al abrir y sube cada cambio; usa replacePlayer, isFreshProfile y localSnapshot). Las escenas y operaciones no cambian.
 */
import { migratePlayer } from './migrate';
import { DEV_PROFILE_KEY, devProfile, isDevMode } from './devMode';
import type { OpResult } from './operations';
import type { PlayerState, StarterSkin } from './player';

export interface PlayerRepository {
  load(): unknown; // datos crudos (se validan con migratePlayer)
  save(s: PlayerState): void;
  /** (27-11-2026) borra lo guardado en este dispositivo (CERRAR SESIÓN: la cuenta queda en el servidor) */
  clear?(): void;
}

const KEY_V2 = 'gamenxo.player.v2';
const KEY_V1 = 'gamenxo.profile.v1'; // se lee para migrar; no se borra

export class LocalPlayerRepository implements PlayerRepository {
  /** key = clave donde se guarda; solo el perfil de siempre lee además el formato antiguo (v1) */
  constructor(private readonly key = KEY_V2) {}
  load(): unknown {
    try {
      const raw = localStorage.getItem(this.key) ?? (this.key === KEY_V2 ? localStorage.getItem(KEY_V1) : null);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  save(s: PlayerState) {
    try {
      localStorage.setItem(this.key, JSON.stringify(s));
    } catch {
      /* sin almacenamiento: se juega igual */
    }
  }
  clear() {
    try {
      localStorage.removeItem(this.key);
      if (this.key === KEY_V2) localStorage.removeItem(KEY_V1);
    } catch {
      /* sin almacenamiento */
    }
  }
}

/** perfil activo: el de siempre o, con el MODO DESARROLLO de AJUSTES, el de pruebas (domain/devMode.ts). Se elige al arrancar la app. */
const makeRepo = (dev: boolean): PlayerRepository => new LocalPlayerRepository(dev ? DEV_PROFILE_KEY : KEY_V2);
let repo: PlayerRepository = makeRepo(isDevMode());
let state: PlayerState | null = null;
/** (10-12-2026) el perfil se creó nuevo en este arranque (no había nada guardado en el teléfono) */
let freshProfile = false;
/** personaje de un jugador nuevo (sin partida guardada): main.ts pone Mai en la web y Nxo en la app */
let starter: StarterSkin = 'nxo';
export function setStarterSkin(skin: StarterSkin) {
  starter = skin;
}
type Listener = (s: PlayerState) => void;
const listeners = new Set<Listener>();

/**
 * (27-11-2026, usuario) CERRAR SESIÓN: borra el perfil de este dispositivo (con cuenta, su progreso está en el servidor) y vuelve a empezar;
 * quien llama reinicia la app, que abre INICIAR SESIÓN.
 */
export function signOutLocal() {
  repo.clear?.();
  state = null;
}
/** Cambia el almacenamiento (tests / backend futuro). */
export function setPlayerRepository(r: PlayerRepository) {
  repo = r;
  state = null;
}

/** Estado actual (solo lectura: para cambiarlo usar `commit`). */
export function getPlayer(): Readonly<PlayerState> {
  if (!state) {
    const raw = repo.load();
    freshProfile = raw === null;
    state = migratePlayer(raw, starter);
    if (isDevMode()) state = devProfile(state); // nivel 20 y todo desbloqueado
    repo.save(state);
  }
  return state;
}

/** Aplica una operación; si sale bien, guarda y avisa. Devuelve el resultado tal cual. */
export function commit<R extends OpResult<object> | { ok: true; state: PlayerState } | { ok: false; error: string }>(op: (s: PlayerState) => R): R {
  const res = op(getPlayer() as PlayerState);
  if (res.ok) {
    state = res.state;
    repo.save(state);
    listeners.forEach((l) => l(res.state));
  }
  return res;
}

/**
 * (10-12-2026) Reemplaza el perfil entero (el que bajó del servidor, ya validado con migratePlayer): lo guarda en el teléfono y avisa a los
 * que escuchan. Con el MODO DESARROLLO se le vuelve a poner lo de pruebas (devProfile), como al arrancar.
 */
export function replacePlayer(s: PlayerState) {
  state = isDevMode() ? devProfile(s) : s;
  repo.save(state);
  const now = state;
  listeners.forEach((l) => l(now));
}
/** (10-12-2026) ¿el perfil de este teléfono nació en este arranque (no había nada guardado)? */
export function isFreshProfile(): boolean {
  getPlayer();
  return freshProfile;
}
/** (10-12-2026) un jugador nuevo con el personaje inicial de esta plataforma (para partir de cero con una cuenta nueva) */
export const freshPlayer = (): PlayerState => migratePlayer(null, starter);
/** (10-12-2026) lo guardado en el teléfono tal cual (para respaldarlo antes de reemplazarlo) */
export const localSnapshot = (): unknown => repo.load();
/** Suscripción a cambios (p. ej. contador de monedas). Devuelve la función para desuscribirse. */
export function onPlayerChange(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}
