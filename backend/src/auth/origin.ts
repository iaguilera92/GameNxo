/**
 * (10-12-2026, usuario) DE DÓNDE SE CREÓ LA CUENTA: país y plataforma (columnas usuarios.pais, pais_codigo y plataforma de RacketsFuryBD.sql).
 * Solo se guarda al CREAR la cuenta (invitado nuevo o primera entrada con Facebook…); nunca se guarda la IP.
 *  - plataforma: la que manda la app en `device` (Capacitor.getPlatform(): web, android, ios); otro texto = null.
 *  - país: el código de región del teléfono que manda la app en `region` (de su idioma, p. ej. es-CL → CL) y su nombre en español
 *    ("Chile"). Es lo que dice el teléfono: sirve para estadísticas, no para decidir nada.
 */
export type Plataforma = 'web' | 'android' | 'ios';
export type AccountOrigin = { plataforma: Plataforma | null; pais_codigo: string | null; pais: string | null };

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

export function accountOrigin(device: unknown, region: unknown): AccountOrigin {
  const plataforma = PLATAFORMAS.find((p) => p === device) ?? null;
  const code = typeof region === 'string' ? region.trim().toUpperCase() : '';
  const pais = countryName(code);
  return { plataforma, pais_codigo: pais ? code : null, pais };
}
