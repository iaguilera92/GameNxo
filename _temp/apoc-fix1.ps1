. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\logic\EnergyRally.ts' { param($s)
  $s = Sub $s "export const APOCALIPSIS = {
  columnHoldMs: 300,
  columnThinMs: 600,
  darkAt: 300,
  darkMs: 1200,
  fallAt: 1300,
  fallMs: 4000," "export const APOCALIPSIS = {
  // (13-12-2026, usuario) la columna sale de los pies, sube fuerte y rápido (columnUpMs), se mantiene un instante y se va rápido
  columnUpMs: 140,
  columnHoldMs: 160,
  columnThinMs: 260,
  // después se pone oscura la pantalla (y la cámara se aleja, camOut); luego entran las nubes
  darkAt: 520,
  darkMs: 800,
  skyAt: 900,
  skyMs: 600,
  camOut: 0.22,
  camMs: 900,
  // el meteorito empieza GRANDE (meteorFrom × el ancho) y baja lento hasta la T del rival, frenando (meteorTo × el ancho al llegar)
  fallAt: 1400,
  fallMs: 4000,
  meteorFrom: 0.62,
  meteorTo: 0.82,
  /** la explosión, un poco más grande que el meteorito */
  expK: 1.3,
  /** la T: fracción del medio campo desde la red (la línea de saque) */
  tFrac: 0.538,"
  $s }
"ok"
