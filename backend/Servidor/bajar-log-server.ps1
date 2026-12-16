# bajar-log-server.ps1
# Baja los logs del servidor del juego a backend/Servidor/LOGS-ONLINE/ (sin SSH). Cada ejecucion que baja algo REEMPLAZA el contenido anterior.
#
# Que baja:
#   LOG-PARTIDO.txt        ultimo partido 1v1 (servidor + los dos telefonos, incluye desconexiones)
#   LOG-PARTIDO-2V2.txt    ultimo partido 2v2
#   sala_<dia>_<id>.jsonl  las ultimas N salas (eventos crudos: matched, start, relay, over reason=disconnect, ...)
#   matches-lista.json     lista de salas disponibles en el servidor
#   bug-reports.ndjson     reportes de bug, incluidos los automaticos "el juego se trabo"
#
# Uso (desde cualquier carpeta):
#   powershell -ExecutionPolicy Bypass -File backend\Servidor\bajar-log-server.ps1
#   ... -Salas 20          (cuantas salas bajar; por defecto 10)
#   ... -Url https://otro.sslip.io
#
# La clave (LOG_KEY del servidor) NO se guarda en ningun archivo. Se toma, en este orden, de:
#   1) el parametro -Clave   2) la variable de entorno NXO_LOG_KEY   3) se pide por pantalla.
# Para no escribirla cada vez:  setx NXO_LOG_KEY "tu-clave"   (y abrir una terminal nueva)
#
# Nota: el servidor solo conserva los logs de los ultimos 7 dias, y los borra al desplegar una version nueva
# (deploy.sh, salvo DEPLOY_KEEP_LOGS=1). Bajalos antes de desplegar.

param(
  [string]$Url = '',
  [string]$Clave = '',
  [int]$Salas = 10
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'  # sin barra de progreso (Invoke-WebRequest la dibuja y ensucia la salida)
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path

# URL: parametro, o la ONLINE_URL que usa el juego (frontend/src/net/config.ts)
if (-not $Url) {
  $cfg = Join-Path $aqui '..\..\frontend\src\net\config.ts'
  if (Test-Path $cfg) {
    $m = Select-String -Path $cfg -Pattern "ONLINE_URL\s*=\s*'([^']+)'" | Select-Object -First 1
    if ($m) { $Url = $m.Matches[0].Groups[1].Value }
  }
}
if (-not $Url) { throw 'No se pudo saber la URL del servidor. Usa -Url https://...' }
$Url = $Url.TrimEnd('/')

# Clave
if (-not $Clave) { $Clave = $env:NXO_LOG_KEY }
if (-not $Clave) {
  $seg = Read-Host 'LOG_KEY del servidor' -AsSecureString
  $Clave = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($seg))
}
if (-not $Clave) { throw 'Falta la clave (LOG_KEY).' }

$cab = @{ 'x-log-key' = $Clave }
$final = Join-Path $aqui 'LOGS-ONLINE'
$dest = Join-Path $aqui 'LOGS-ONLINE.tmp'
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
New-Item -ItemType Directory -Force -Path $dest | Out-Null

function Bajar([string]$ruta, [string]$archivo) {
  try {
    Invoke-WebRequest -Uri ($Url + $ruta) -Headers $cab -OutFile $archivo -UseBasicParsing -TimeoutSec 60 | Out-Null
    $kb = [math]::Round((Get-Item $archivo).Length / 1KB, 1)
    Write-Host ("  OK   {0}  ({1} KB)" -f (Split-Path $archivo -Leaf), $kb)
    return $true
  } catch {
    if (Test-Path $archivo) { Remove-Item $archivo -Force }
    $code = $null
    if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    if ($code -eq 404) { Write-Host ("  --   {0}: no existe en el servidor (404)" -f (Split-Path $archivo -Leaf)) }
    else { Write-Host ("  ERR  {0}: {1}" -f (Split-Path $archivo -Leaf), $_.Exception.Message) }
    return $false
  }
}

Write-Host "Servidor: $Url"
Write-Host "Destino : $final"

# 1) salud (sin clave): confirma que el servidor responde.
# Si el dominio sslip.io no responde (p. ej. un firewall de empresa lo bloquea como "Dynamic DNS"), se prueba
# la IP directa por HTTP al puerto 3001 (la clave viaja sin cifrar: usalo solo si hace falta).
function Salud([string]$u) {
  try { return Invoke-RestMethod -Uri "$u/api/health" -TimeoutSec 15 } catch { return $null }
}
$h = Salud $Url
if (-not $h -and $Url -match '^https://(\d+)-(\d+)-(\d+)-(\d+)\.sslip\.io$') {
  $directo = "http://$($Matches[1]).$($Matches[2]).$($Matches[3]).$($Matches[4]):3001"
  Write-Host "El dominio no responde (firewall o certificado). Probando $directo ..."
  $h = Salud $directo
  if ($h) { $Url = $directo; Write-Host 'AVISO: conexion directa por HTTP; la clave viaja sin cifrar.' }
}
if (-not $h) { throw "El servidor no responde en $Url/api/health" }
Write-Host ("Servidor activo. Salas: {0}" -f (($h.rooms | ConvertTo-Json -Compress)))

# 2) textos del ultimo partido
$null = Bajar '/api/log-partido' (Join-Path $dest 'LOG-PARTIDO.txt')
$null = Bajar '/api/log-partido-2v2' (Join-Path $dest 'LOG-PARTIDO-2V2.txt')

# 3) lista de salas y las ultimas N
$lista = $null
try {
  $lista = Invoke-RestMethod -Uri ("$Url/api/match-logs?limit=$Salas") -Headers $cab -TimeoutSec 30
  $lista | ConvertTo-Json -Depth 5 | Set-Content -Path (Join-Path $dest 'matches-lista.json') -Encoding UTF8
  Write-Host ("  OK   matches-lista.json  ({0} salas)" -f @($lista).Count)
} catch {
  Write-Host '  --   no se pudo leer la lista de salas (clave incorrecta, LOG_KEY sin definir en el servidor o sin partidos)'
}
foreach ($s in @($lista)) {
  if (-not $s.room) { continue }
  $null = Bajar ("/api/match-logs/" + $s.room) (Join-Path $dest ("sala_{0}_{1}.jsonl" -f $s.day, $s.room))
}

# 4) reportes de bug (incluye los automaticos)
$null = Bajar '/api/bug-reports' (Join-Path $dest 'bug-reports.ndjson')

# Quita carpetas vacias si no se pudo bajar nada
if (-not (Get-ChildItem $dest -Recurse -File)) {
  Remove-Item $dest -Recurse -Force
  Write-Host 'No se bajo nada. Revisa la clave (LOG_KEY) y que el servidor la tenga definida.'
  exit 1
}

Write-Host ''
if (Test-Path $final) { Remove-Item $final -Recurse -Force }
Move-Item $dest $final
Write-Host "Listo: $final"

