import type { PlayerState } from './player';
import { commit, getPlayer } from './playerStore';

/**
 * (02-12-2026, usuario) PRUEBAS del tutorial, nivel 9: botón para cambiar de personaje en el partido (todos los del catálogo, aunque no los
 * tengas) y probar sus pasivas. El cambio es solo en memoria (no se guarda a propósito); el personaje con el que pulsaste JUGAR queda anotado
 * aquí y vuelve al terminar el partido (MatchScene, al cerrarse) o al abrir el menú (si la app se cerró a mitad del partido).
 */
const KEY = 'tut.skinOriginal';

function readOriginal(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Pone `skin` como personaje equipado (en memoria) y recuerda el original la primera vez. */
export function tutorialSkinSwap(skin: string) {
  const p = getPlayer() as PlayerState;
  if (!readOriginal()) {
    try {
      localStorage.setItem(KEY, p.equipped.skin);
    } catch {
      /* sin almacenamiento: igual vuelve al cerrar el partido mientras la app siga abierta */
    }
  }
  memoryOriginal ??= p.equipped.skin;
  (p as { equipped: PlayerState['equipped'] }).equipped = { ...p.equipped, skin: skin as PlayerState['equipped']['skin'] };
}
let memoryOriginal: string | null = null;

/** Vuelve al personaje con el que se empezó (si hubo cambio). Lo guarda. */
export function restoreTutorialSkin() {
  const original = readOriginal() ?? memoryOriginal;
  memoryOriginal = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nada */
  }
  if (!original || getPlayer().equipped.skin === original) return;
  commit((s) => ({ ok: true as const, state: { ...s, equipped: { ...s.equipped, skin: original as PlayerState['equipped']['skin'] } } }));
}
