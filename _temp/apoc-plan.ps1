. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\logic\EnergyRally.ts' { param($s)
  $s = Sub $s "export const ENERGY_RALLY = {" "/** (13-12-2026) carga del APOCALIPSIS: la misma (1,8 s) en ROJO */
export const APOCALIPSIS_MATCH_CINE: CineProfile = {
  ...ENERGY_MATCH_CINE,
  ultiCharge: true,
  colors: { core: 0xffffff, gold: 0xffb08a, hot: 0xd8160a, cyan: 0xff5a2a },
  aura: [
    [1.6, 0xb80c06, 0.26],
    [1.25, 0xff3a1a, 0.3],
    [0.95, 0xffd2c2, 0.3],
  ],
  flashTint: 0xffe0d0,
};

export const ENERGY_RALLY = {"
  $s = Sub $s "  /** (17-11-2026) 'hurricane' = guion del HURACÁN (planHurricane); sin él, el de la BOLA DE ENERGÍA */
  kind?: 'energy' | 'hurricane';" "  /** (17-11-2026) 'hurricane' = guion del HURACÁN (planHurricane); 'apocalipsis' = el del METEORITO (planApocalipsis); sin él, el de la BOLA DE ENERGÍA */
  kind?: 'energy' | 'hurricane' | 'apocalipsis';
  /** (13-12-2026) APOCALIPSIS: impacto del meteorito y máximo de la explosión (sale el globo), en ms del guion */
  apoc?: { impactMs: number; peakMs: number };"
  $s = Sub $s "/**
 * ULTI LEGENDARIA HELICÓPTERO (sobre el guion del HURACÁN)." "/**
 * (13-12-2026, usuario) ULTI APOCALIPSIS (docs/APOCALIPSIS.md), sobre el guion del HURACÁN. Tiempos en ms desde que termina la carga:
 *   0          golpe al cielo: la pelota roja sale disparada hacia arriba y deja la COLUMNA DE FUEGO (se mantiene y se afina)
 *   darkAt     empieza la oscuridad lenta (darkMs a negro); el CIELO de nubes y fuego entra mientras oscurece
 *   fallAt     el METEORITO nace de la grieta del cielo y baja `fallMs` creciendo hasta todo el ancho
 *   impactMs   impacto sobre la mitad del rival: explosión (8 cuadros a expFps), el rival queda aturdido y SIN RAQUETA (solo visual)
 *   peakMs     máximo de la explosión: la pelota sale del humo del cráter como un GLOBO alto y lento (`lobMs`) hacia el que la lanza,
 *              que corre a ponerse debajo; vuelve la luz (lightMs)
 *   fin0       ÚLTIMO GOLPE (smash-power, con `slowMs` de cámara lenta antes del contacto): el golpe REAL de la ULTI (legendFinalSwing)
 *              y desde ahí la devolución de toda ULTI (legendRelease)
 * El cráter se queda hasta después del último golpe y se desvanece. Los dos teléfonos calculan lo mismo (como las demás legendarias).
 */
export const APOCALIPSIS = {
  columnHoldMs: 300,
  columnThinMs: 600,
  darkAt: 300,
  darkMs: 1200,
  fallAt: 1300,
  fallMs: 4000,
  expFps: 14,
  /** cuadro (1..8) de la explosión en el que sale el globo */
  peakFrame: 5,
  lobMs: 1200,
  /** altura de la pelota al llegar al golpe final (alta: smash por arriba) y del arco del globo */
  hitZ: 175,
  lobArc: 300,
  lightMs: 1000,
  /** el que la lanza corre bajo el globo (desde el máximo) */
  moveMs: 700,
  /** cámara lenta antes del contacto: dura `slowMs` de guion a `slowK` de velocidad */
  slowMs: 200,
  slowK: 0.3,
  /** vuelo del golpe final hasta el rival (lo lleva el tiro real tras legendRelease) */
  finalMs: 700,
} as const;

/** Guion del APOCALIPSIS. `a` = sitio del que la lanza (su contacto de la ULTI); `v` = el rival (canónico). */
export function planApocalipsis(a: P2, v: P2, _seed: number): EnergyRallyPlan {
  const AP = APOCALIPSIS;
  const att: P2 = { x: clamp(a.x, COURT.left - 120, NET_X - 60), y: clamp(a.y, COURT.top, COURT.bottom) };
  const vic: P2 = { x: clamp(v.x, NET_X + 60, COURT.right + 140), y: clamp(v.y, COURT.top, COURT.bottom) };
  const impactMs = AP.fallAt + AP.fallMs;
  const peakMs = impactMs + Math.round(((AP.peakFrame - 1) * 1000) / AP.expFps);
  // se pone bajo el globo: un poco hacia adelante y hacia el centro de la cancha
  const spot: P2 = { x: clamp(att.x + 40, COURT.left + 30, NET_X - 90), y: att.y + (LAT_C - att.y) * 0.35 };
  const hitPt: P3 = { x: spot.x + 22, y: spot.y, z: AP.hitZ };
  const fin0 = peakMs + AP.lobMs;
  const hit: P3 = { x: vic.x - 6, y: vic.y, z: 30 };
  const shots: RallyShot[] = [
    // el globo sale del humo del cráter (el rival) y cae alto y lento sobre el que la lanza
    { by: 'vic', from: { x: vic.x - 10, y: vic.y, z: 30 }, to: hitPt, t0: peakMs, t1: fin0, arc: AP.lobArc },
    { by: 'att', from: hitPt, to: hit, t0: fin0, t1: fin0 + AP.finalMs, arc: 10, final: true },
  ];
  return {
    kind: 'apocalipsis',
    att,
    vic,
    shots,
    lie: { ...vic },
    hit,
    endMs: fin0 + AP.finalMs,
    move: { t0: peakMs, t1: peakMs + AP.moveMs, from: { ...att }, to: spot },
    apoc: { impactMs, peakMs },
  };
}

/**
 * ULTI LEGENDARIA HELICÓPTERO (sobre el guion del HURACÁN)."
  $s }
"ok"
