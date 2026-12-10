/**
 * (10-12-2026, usuario) DE DÓNDE SE CREÓ LA CUENTA: país y plataforma (columnas usuarios.pais, pais_codigo y plataforma de RacketsFuryBD.sql).
 * Solo se guarda al CREAR la cuenta (invitado nuevo o primera entrada con Facebook…); nunca se guarda la IP.
 *  - plataforma: la que manda la app en `device` (Capacitor.getPlatform(): web, android, ios); otro texto = null.
 *  - país: primero la ZONA HORARIA del dispositivo que manda la app en `timezone` ("America/Santiago" → Chile; tabla de la tzdb en
 *    timezoneCountries.ts): depende de dónde está el jugador. Si no sirve, el país del IDIOMA (`region`, de "es-CL" → CL), que puede
 *    engañar (un navegador en es-ES en Chile salía "España"). Nombre en español con Intl.DisplayNames. Solo para estadísticas.
 */
import { countryOfTimezone } from './timezoneCountries.js';

export type Plataforma = 'web' | 'android' | 'ios';
export type AccountOrigin = { plataforma: Plataforma | null; pais_codigo: string | null; pais: string | null };
/** lo que manda la app para saber el país */
export type OriginHints = { region?: unknown; timezone?: unknown };

const PLATAFORMAS: readonly Plataforma[] = ['web', 'android', 'ios'];
const names = new Intl.DisplayNames(['es'], { type: 'region' });

/** nombre en español de un código de país ISO de 2 letras (null si no es un país conocido) */
export function countryName(code: string): string | null {
  if (!/^[A-Z]{2}$/.test(code) || code === 'ZZ') return null;
  try {
    const n = names.of(code);
    return n && n !== code ? n.slice(0, 60) : null;
  } catch {
    return null;
  }
}

export function accountOrigin(device: unknown, hints: OriginHints = {}): AccountOrigin {
  const plataforma = PLATAFORMAS.find((p) => p === device) ?? null;
  const tz = typeof hints.timezone === 'string' && hints.timezone.length <= 64 ? countryOfTimezone(hints.timezone) : null;
  const lang = typeof hints.region === 'string' ? hints.region.trim().toUpperCase() : '';
  for (const code of [tz, lang]) {
    const pais = code ? countryName(code) : null;
    if (pais) return { plataforma, pais_codigo: code, pais };
  }
  return { plataforma, pais_codigo: null, pais: null };
}
