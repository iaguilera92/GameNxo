/**
 * PODERES del DEFENSIVO (la habilidad que te lleva a la pelota cuando no llegas). Datos puros, sin Phaser.
 *
 * - DASH: el sprint de siempre. Es de todos y no se puede quitar.
 * - DESTELLO: te teletransportas hasta la pelota en un destello (estela de movimiento rápido) y devuelves con un
 *   revés. Se compra en la Tienda (ítem `defensive:blink`).
 * - Se elige en PERSONALIZACIÓN (tarjeta DEFENSIVO › PODERES) y se guarda en `PlayerState.equipped.defensive`.
 *   Todos usan el mismo botón y la misma recarga (DASH_COOLDOWN); solo cambia lo que hace al activarse.
 */
export type DefensivePower = 'dash' | 'blink' | 'shadow' | 'jump' | 'flip' | 'skate' | 'lightning' | 'slowmo' | 'flash' | 'wings' | MascotaId;
import type { MascotaId } from './player';

export interface DefensivePowerDef {
  id: DefensivePower;
  name: string;
  desc: string;
  /** color de la interfaz (borde, texto) */
  color: number;
  css: string;
  /**
   * (usuario) DEFENSIVO DE MASCOTA: lo hace la mascota, no el personaje. Solo se compra y se asigna en MASCOTAS (no sale en el diálogo del
   * DEFENSIVO ni en la Tienda) y solo se puede equipar con esa mascota puesta.
   */
  pet?: MascotaId;
}

export const DEFENSIVE_POWERS: DefensivePowerDef[] = [
  { id: 'dash', name: 'DASH', desc: 'Sprint explosivo hasta donde llegará la pelota.', color: 0x8f7cff, css: '#cfc6ff' },
  { id: 'blink', name: 'DESTELLO', desc: 'Te teletransportas hasta la pelota en un destello y devuelves con un revés.', color: 0x45d9ff, css: '#9fecff' },
  // (Claude, 11-11-2026) los dos nuevos: también te dejan en el punto de la pelota y aseguran la devolución
  { id: 'shadow', name: 'SOMBRA', desc: 'Un clon de sombra corre hasta la pelota y cambias tu lugar con él para devolverla.', color: 0x9a6bff, css: '#d4bfff' },
  { id: 'jump', name: 'SUPERSALTO', desc: 'Un salto enorme hasta la pelota: caes con una onda de choque y la devuelves.', color: 0xff9a3d, css: '#ffd0a0' },
  // (12-11-2026) VOLTERETA y PATINAJE: lo mismo (te dejan en la pelota y devuelves) con otro movimiento, como una skin
  { id: 'flip', name: 'VOLTERETA', desc: 'Llegas a la pelota con dos volteretas laterales en arco, caes agachado y devuelves con un revés.', color: 0x5dff8a, css: '#c4ffd4' },
  { id: 'skate', name: 'PATINAJE', desc: 'Patinas hasta la pelota dejando un camino de hielo que se derrite.', color: 0xa6dcff, css: '#e6f7ff' },
  // (18-11-2026) RELÁMPAGO: DEFENSIVO ÉPICO (solo dinero real)
  { id: 'lightning', name: 'RELÁMPAGO', desc: 'Te vuelves azul neón y te conviertes en un rayo que llega a la pelota dejando una estela de rayos en el suelo; devuelves con un revés.', color: 0x2f9bff, css: '#bfe3ff' },
  // (18-11-2026) DEFENSIVO LEGENDARIO (precio de toda legendaria). (09-12-2026, usuario) METEORO reemplaza a TIEMPO LENTO: mismo id ('slowmo', no se
  // cambia nunca: lo comprado se conserva), otro nombre y otro movimiento (fx/meteorFx.ts)
  { id: 'slowmo', name: 'METEORO', desc: 'Saltas altísimo y caes sobre la pelota como un meteoro de fuego: el impacto sacude la cancha y la devuelves.', color: 0xff6a1a, css: '#ffc59a' },
  { id: 'flash', name: 'FLASH', desc: 'Congela la jugada, envuelve la pelota con un círculo de luz y reaparece para devolverla de revés.', color: 0xe9ccff, css: '#f6eaff' },
  // (03-12-2026, usuario) ALAS DE FUEGO: DEFENSIVO LEGENDARIO (fx/fireWings.ts)
  { id: 'wings', name: 'ALAS DE FUEGO', desc: 'Te salen alas de fuego y vuelas en arco hasta la pelota soltando plumas encendidas; caes con una explosión de fuego y la devuelves.', color: 0xff7a1a, css: '#ffd0a0' },
  // (usuario) EMBESTIDA: DEFENSIVO ÉPICO del PERRO (id fijo 'perro'; hojas perro-dash y perro-embestida). Solo en MASCOTAS
  { id: 'perro', name: 'EMBESTIDA', desc: 'Se congela la jugada: James corre hasta la pelota y la devuelve de un coletazo.', color: 0xffb347, css: '#ffd9a0', pet: 'perro' },
  // (09-12-2026, usuario) COLETAZO: DEFENSIVO ÉPICO de FLACA (id fijo 'flaca'; hojas flaca-dash y flaca-coletazo). Solo en MASCOTAS
  { id: 'flaca', name: 'COLETAZO', desc: 'Se congela la jugada: Flaca corre hasta la pelota y la devuelve de un coletazo.', color: 0xffb347, css: '#ffd9a0', pet: 'flaca' },
  // (09-12-2026, usuario) COLETAZO de GORDA (id fijo 'gorda'; hojas gorda-dash y gorda-coletazo). Solo en MASCOTAS
  { id: 'gorda', name: 'COLETAZO', desc: 'Se congela la jugada: Gorda corre hasta la pelota y la devuelve de un coletazo.', color: 0xffb347, css: '#ffd9a0', pet: 'gorda' },
  { id: 'oddie', name: 'COLETAZO', desc: 'Se congela la jugada: Oddie corre hasta la pelota y la devuelve de un coletazo.', color: 0xffb347, css: '#ffd9a0', pet: 'oddie' },
];

/** El DEFENSIVO de una mascota (undefined = no es de mascota). */
export function petOfDefensive(id: DefensivePower): MascotaId | undefined {
  return DEFENSIVE_POWERS.find((p) => p.id === id)?.pet;
}

/** DEFENSIVO propio de cada mascota (lo que se compra y asigna en MASCOTAS). */
export const PET_DEFENSIVE: Record<MascotaId, DefensivePower> = { perro: 'perro', flaca: 'flaca', gorda: 'gorda', oddie: 'oddie' };

const IDS = new Set<string>(DEFENSIVE_POWERS.map((p) => p.id));

export function isDefensivePower(v: unknown): v is DefensivePower {
  return typeof v === 'string' && IDS.has(v);
}

/** Poder que se usa: el elegido (si es válido) o el DASH. */
export function defensivePowerOf(chosen: unknown): DefensivePower {
  return isDefensivePower(chosen) ? chosen : 'dash';
}

/** ¿Lo tiene el jugador? El DASH es de todos; el resto se compra en la Tienda (ítem `defensive:<poder>`). `owned` = PlayerState.owned. */
export function defensiveOwned(owned: readonly string[], id: DefensivePower): boolean {
  return id === 'dash' || owned.includes(`defensive:${id}`);
}

export function defensivePowerDef(id: DefensivePower): DefensivePowerDef {
  return DEFENSIVE_POWERS.find((p) => p.id === id) ?? DEFENSIVE_POWERS[0];
}
