/**
 * (08-12-2026, usuario) EVENTOS (botón TORNEO del menú): canchas con DIFICULTADES EXTRA donde se juega un TIEBREAK contra el bot.
 * No da ni gasta monedas (1v1 ni 2v2), no cuenta para Ranked, ligas, rachas, ruleta, misiones ni maestría.
 *
 * TODOS los valores del modo están aquí (tiempos en ms, distancias en unidades de cancha: config.ts COURT). Cada dificultad se apaga
 * por separado con su `enabled`. Datos puros: sin Phaser ni DOM. Los ids (mapas y retos) no se cambian nunca: el nombre visible va aparte.
 */

export type EventoMapId = 'lava';
export type LavaEffect = 'slow' | 'stun';

/** Ids FIJOS de los retos (no se renombran: el nombre visible es `name`). */
export type RetoId =
  | 'serveNormal' | 'serveSpin' | 'chargedTimed' | 'lob' | 'side' | 'drop' | 'dropZero' | 'volley' | 'remate' | 'superSmash'
  | 'dive' | 'combo' | 'stun' | 'dashLava' | 'defensive' | 'special' | 'ulti' | 'flipPoint' | 'noLava';

export interface RetoDef {
  id: RetoId;
  name: string;
  /** qué hay que hacer (panel y resumen) */
  desc: string;
  /** consejo para "QUÉ PRACTICAR" si no se cumplió */
  tip: string;
  /** solo existe si la dificultad está encendida */
  needs?: 'tiles' | 'puddles' | 'lava' | 'flip';
}

export interface EventoMap {
  id: EventoMapId;
  name: string;
  desc: string;
  /** ambiente (view/CourtView.ts AMBIENTES) sobre el que se dibuja el mapa (aún sin arte propio) */
  ambiente: string;
  color: number;
  css: string;
}

export const EVENTOS = {
  /** nivel de cuenta para entrar (0 = siempre) */
  unlockLevel: 0,
  /** el partido: un TIEBREAK a 7 puntos con 2 de diferencia (saque: 1 punto y luego de 2 en 2) */
  tiebreak: { points: 7, winBy: 2 },
  /** nivel del bot: null = uno cercano al tuyo (ai/BotProfile.rivalLevelFor) */
  rivalLevel: null as number | null,

  maps: [
    {
      id: 'lava',
      name: 'CANCHA EXTREMA',
      desc: 'Baldosas que se encienden y charcos de lava. Pisarlos te frena.',
      ambiente: 'ambiente-evento-1',
      color: 0xff5a1f,
      css: '#ff8a3d',
    },
  ] as EventoMap[],

  lava: {
    /** efecto de pisar lava (baldosa o charco): 'slow' = ralentiza, 'stun' = aturde */
    effect: 'slow' as LavaEffect,
    slow: { mult: 0.5, lingerMs: 500 },
    stun: { ms: 600, cooldownMs: 1500 },
    /** mientras un DEFENSIVO te mueve (carrera, teletransporte, salto) la lava no te afecta: así se esquiva */
    defensiveDodges: true,
    /** nada de lava los primeros ms de cada punto (desde el saque) */
    startDelayMs: 3000,
    /** frecuencia progresiva: cada `everyMs` de intercambio, los tiempos de espera se multiplican por `factor` (hasta `minFactor`) */
    progression: { everyMs: 8000, factor: 0.85, minFactor: 0.35 },
    /** como máximo esta fracción de cada mitad de la cancha con lava, y siempre un pasillo libre de fondo a red */
    maxCoverage: 0.4,
    tiles: {
      enabled: true,
      /** rejilla de cada mitad: columnas (a lo ancho) × filas (de fondo a red) */
      cols: 4,
      rows: 3,
      /** baldosas por oleada en CADA mitad (simétricas: las dos mitades iguales) */
      perWave: 2,
      warnMs: 1200,
      activeMs: 3000,
      cooldownMs: 4000,
    },
    puddles: {
      enabled: true,
      radius: 45,
      /** cuánto quedan (contando el parpadeo final) */
      lifeMs: 5000,
      blinkMs: 1500,
      maxPerSide: 2,
      warnMs: 1200,
      /** espera entre charcos nuevos (se acorta con la progresión) */
      everyMs: 6000,
      /** nunca a menos de esto de quien sacó el punto (ni durante el saque) */
      serveClear: 150,
    },
  },

  /** GIRO DE CANCHA entre puntos (aún no disponible: segunda entrega) */
  flip: { enabled: false, everyPoints: 5, countdownMs: 3000, durationPoints: 2, invertControls: false },

  /** (08-12-2026, usuario) modos que aún no se juegan: salen en EVENTOS como PRÓXIMAMENTE */
  upcoming: [{ id: 'coop', name: 'COOPERATIVO', desc: 'Juega en equipo con un amigo.', color: 0x5aa8ff, css: '#9ccaff' }],

  /** "N pelotas sin pisar lava": golpes tuyos seguidos */
  noLavaHits: 10,

  retos: [
    { id: 'serveNormal', name: 'Saque normal', desc: 'Mete un saque normal en el cuadro.', tip: 'Saque normal: pulsa en lo más alto de la pelota.' },
    { id: 'serveSpin', name: 'Saque con efecto', desc: 'Mete un saque con efecto en el cuadro.', tip: 'Saque con efecto: el botón morado.' },
    { id: 'chargedTimed', name: 'Golpe cargado a tiempo', desc: 'Golpe cargado con BIEN o PERFECTO.', tip: 'Carga el golpe y suelta justo al contacto.' },
    { id: 'lob', name: 'Globo', desc: 'Joystick arriba al golpear.', tip: 'Globo: joystick arriba al golpear.' },
    { id: 'side', name: 'Golpe lateral', desc: 'Joystick a un lado al golpear.', tip: 'Lateral: joystick a izquierda o derecha al golpear.' },
    { id: 'drop', name: 'Cortita', desc: 'Joystick abajo al golpear.', tip: 'Cortita: joystick abajo al golpear.' },
    { id: 'dropZero', name: 'Drop Shot 0', desc: 'Gana un punto con la cortita cargada al máximo.', tip: 'Drop Shot 0: carga al máximo con el joystick abajo.' },
    { id: 'volley', name: 'Volea', desc: 'Golpea la pelota antes de que bote.', tip: 'Volea: sube a la red y pégale antes del bote.' },
    { id: 'remate', name: 'Remate', desc: 'Remata un globo del rival.', tip: 'Remate: entra en el círculo del globo.' },
    { id: 'superSmash', name: 'Super Smash', desc: 'Remate perfecto o ESPECIAL dentro del círculo.', tip: 'Super Smash: toca justo cuando se cierra el aro.' },
    { id: 'dive', name: 'Estirada', desc: 'Llega a una pelota lejana estirándote.', tip: 'Estirada: carga el golpe con la pelota lejos.' },
    { id: 'combo', name: 'Combo', desc: 'Usa tu COMBO con la barra llena.', tip: 'Combo: llena la barra y tócala.' },
    { id: 'stun', name: 'Aturdir', desc: 'Aturde al rival con tu ESPECIAL o tu ULTI.', tip: 'Aturdir: el rival tiene que tocar tu ESPECIAL.' },
    { id: 'dashLava', name: 'Esquiva la lava', desc: 'Cruza lava con tu DEFENSIVO sin quemarte.', tip: 'Usa el DEFENSIVO para pasar por la lava.', needs: 'lava' },
    { id: 'defensive', name: 'Defensivo', desc: 'Usa tu DEFENSIVO.', tip: 'Defensivo: úsalo cuando no llegas.' },
    { id: 'special', name: 'Especial', desc: 'Golpea con tu ESPECIAL.', tip: 'Especial: ármalo antes de golpear.' },
    { id: 'ulti', name: 'Ulti', desc: 'Lanza tu ULTI.', tip: 'Ulti: gana puntos para cargarla.' },
    { id: 'flipPoint', name: 'Punto desde arriba', desc: 'Gana un punto tras el giro de cancha.', tip: 'Tras el giro, juega desde arriba.', needs: 'flip' },
    { id: 'noLava', name: 'Sin pisar lava', desc: 'Golpea N pelotas seguidas sin pisar lava.', tip: 'Mira el suelo: el aviso sale antes de la lava.', needs: 'lava' },
  ] as RetoDef[],

  /**
   * Recompensa por reto cumplido (una vez por partido). SIN CONECTAR: el usuario decide la moneda / EXP y la cantidad
   * (cuando llegue la base de datos, la valida el servidor: domain/operations.ts).
   */
  rewards: { enabled: false, perReto: { kind: null as null | 'coins' | 'xp', amount: 0 } },

  /** resumen final: cuántos consejos de "QUÉ PRACTICAR" */
  summaryTips: 3,
} as const;

export function eventoMap(id: string | undefined | null): EventoMap | undefined {
  return EVENTOS.maps.find((m) => m.id === id);
}

/** ¿Hay alguna lava encendida en la configuración? */
export function lavaOn(): boolean {
  return EVENTOS.lava.tiles.enabled || EVENTOS.lava.puddles.enabled;
}

/** Retos que existen con las dificultades encendidas. */
export function activeRetos(): RetoDef[] {
  return EVENTOS.retos.filter((r) => {
    if (r.needs === 'flip') return EVENTOS.flip.enabled;
    if (r.needs === 'lava') return lavaOn();
    if (r.needs === 'tiles') return EVENTOS.lava.tiles.enabled;
    if (r.needs === 'puddles') return EVENTOS.lava.puddles.enabled;
    return true;
  });
}
