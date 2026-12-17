# Respaldo diario de zamorApp: copia los datos de Supabase a la PC y a Google Drive.
# Primera vez (guarda la clave de la base cifrada para este usuario de Windows):
#   $env:PGPW = "<clave de la base>"; powershell -File scripts\respaldo.ps1 -Configurar
# Programar el respaldo diario en Windows:  powershell -File scripts\respaldo.ps1 -Programar (luego se mantiene sola)
# Respaldo manual en cualquier momento:     powershell -File scripts\respaldo.ps1
param([switch]$Configurar, [switch]$Programar)
$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $PSScriptRoot
# En la carpeta del usuario y no en AppData: Windows aísla AppData para los programas empaquetados,
# y la tarea programada no vería la clave guardada desde uno de ellos.
$carpeta = Join-Path $env:USERPROFILE ".zamorapp"
$credencial = Join-Path $carpeta "respaldo.cred"
$registro = Join-Path $carpeta "respaldo.log"
New-Item -ItemType Directory -Force $carpeta | Out-Null
# Cualquier error (clave ausente, sin internet…) queda en el registro y la tarea termina con código de falla
trap { "$(Get-Date -Format 'yyyy-MM-dd HH:mm') FALLÓ el respaldo: $_" | Add-Content $registro; exit 1 }

if ($Configurar) {
  if (-not $env:PGPW) { throw "Define primero `$env:PGPW con la clave de la base" }
  $url = "postgresql://postgres.xgsoryzvyrsddgkxkzeb:$([uri]::EscapeDataString($env:PGPW))@aws-1-us-west-2.pooler.supabase.com:6543/postgres"
  New-Item -ItemType Directory -Force (Split-Path $credencial) | Out-Null
  ConvertTo-SecureString $url -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $credencial
  Write-Host "Clave guardada." -ForegroundColor Green
}

# Tarea oculta: wscript lanza el respaldo sin ventana (powershell.exe directo abre una consola en Windows Terminal).
# Al iniciar sesión espera 2 minutos para que Google Drive ya esté montado.
function Registrar-Tarea {
  $accion = New-ScheduledTaskAction -Execute "wscript.exe" -Argument "`"$(Join-Path $PSScriptRoot 'respaldo-oculto.vbs')`""
  $alIniciar = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
  $alIniciar.Delay = "PT2M"
  $disparadores = @((New-ScheduledTaskTrigger -Daily -At "12:30"), $alIniciar)
  $ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
  Register-ScheduledTask -TaskName "zamorApp respaldo" -Action $accion -Trigger $disparadores -Settings $ajustes -Force | Out-Null
}

if ($Programar) {
  Registrar-Tarea
  Write-Host "Respaldo diario programado (12:30 y 2 minutos después de iniciar sesión, sin ventanas)." -ForegroundColor Green
} else {
  # Se repara sola: si la tarea quedó con la acción vieja (powershell.exe con ventana) o sin la espera al iniciar,
  # cada respaldo la vuelve a registrar bien, sin que haga falta el doble clic en programar-respaldo.cmd
  $tarea = Get-ScheduledTask -TaskName "zamorApp respaldo" -ErrorAction SilentlyContinue
  $vieja = $tarea -and ($tarea.Actions[0].Execute -ne "wscript.exe" -or
    -not ($tarea.Triggers | Where-Object { $_.CimClass.CimClassName -eq "MSFT_TaskLogonTrigger" -and $_.Delay -eq "PT2M" }))
  if ($vieja) {
    try { Registrar-Tarea; "$(Get-Date -Format 'yyyy-MM-dd HH:mm') Tarea del respaldo actualizada (oculta, con espera al iniciar)" | Add-Content $registro }
    catch { "$(Get-Date -Format 'yyyy-MM-dd HH:mm') AVISO: no pude actualizar la tarea del respaldo: $_" | Add-Content $registro }
  }
}

# La instalación dedicada guarda la réplica junto a la tarea, incluso con Documentos redirigido.
$padre = Split-Path -Parent $raiz
$dedicada = (Split-Path -Leaf $raiz) -eq 'operacion-programada' -and (Split-Path -Leaf $padre) -eq 'zamorApp Respaldos'
$destinos = @(if ($dedicada) { $padre } else { Join-Path ([Environment]::GetFolderPath("MyDocuments")) "zamorApp Respaldos" })
Set-Location $raiz
# Se pone al día sola: la tarea corre desde esta carpeta y, si nadie la actualiza, se queda con scripts viejos
# (así siguió el ENOENT de archivos hasta el 6-nov con el arreglo ya en main). Solo avance directo: si hay cambios
# locales o no hay internet, no toca nada y sigue con lo que tiene.
if (Test-Path (Join-Path $raiz ".git")) {
  $env:GIT_TERMINAL_PROMPT = "0"
  $env:GCM_INTERACTIVE = "Never"
  $antes = (& git -C $raiz rev-parse --short HEAD 2>$null)
  # Con ErrorActionPreference=Stop, la salida de error de git tumbaría el respaldo: aquí solo se anota
  $ErrorActionPreference = "Continue"
  $pull = (& git -C $raiz pull --ff-only --quiet origin main 2>&1) -join " "
  $codigoPull = $LASTEXITCODE
  $despues = (& git -C $raiz rev-parse --short HEAD 2>$null)
  if ($codigoPull -ne 0) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm') AVISO: no pude poner al día los scripts del respaldo ($antes): $pull" | Add-Content $registro
    # Que se vea en el Inicio (respaldo en amarillo) y no solo en este registro que nadie abre
    $cambiados = @(& git -C $raiz status --porcelain --untracked-files=no 2>$null).Count
    $motivo = if ($cambiados -eq 1) { "hay 1 archivo cambiado a mano en la carpeta de zamorApp" }
      elseif ($cambiados -gt 1) { "hay $cambiados archivos cambiados a mano en la carpeta de zamorApp" }
      else { "no había internet o GitHub no respondió" }
    $env:ZAMORAPP_AVISO_SCRIPTS = "Los programas del respaldo de esta PC no se pusieron al día: $motivo. El respaldo de hoy se hizo igual. Avísale al soporte para ponerlos al día."
  } elseif ($antes -ne $despues) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm') Scripts del respaldo puestos al día: $antes -> $despues" | Add-Content $registro
  }
} else {
  $env:ZAMORAPP_AVISO_SCRIPTS = "Los programas del respaldo de esta PC no se ponen al día solos. El respaldo se hizo igual; avísale al soporte."
}
$ErrorActionPreference = "Stop"
$control = Join-Path $env:LOCALAPPDATA 'zamorApp\control-respaldo'
$validar = $dedicada -or (Test-Path -LiteralPath $control)
Remove-Item Env:ZAMORAPP_CONTROL_RESPALDO -ErrorAction SilentlyContinue
if ($validar) { $env:ZAMORAPP_CONTROL_RESPALDO = $control }

function Get-HuellaDeCarpeta([string]$Ruta) {
  $dato = (Get-Content -LiteralPath $Ruta -Stream 'user.drive.id' -Raw -Encoding ASCII -ErrorAction Stop).Replace([string][char]0,'').Trim()
  if ($dato -cnotmatch '^[A-Za-z0-9_-]{12,118}$' -or $dato -match '^(local|pending|temp|provisional|tmp|new)[_-]') { throw 'Drive pendiente' }
  $alg = [Security.Cryptography.SHA256]::Create()
  try { return [BitConverter]::ToString($alg.ComputeHash([Text.Encoding]::ASCII.GetBytes($dato))).Replace('-','').ToLowerInvariant() }
  finally { $alg.Dispose() }
}

function Buscar-Drive {
  $raices = @(Get-PSDrive -PSProvider FileSystem | ForEach-Object { "$($_.Root)Mi unidad", "$($_.Root)My Drive" } | Where-Object { Test-Path -LiteralPath $_ })
  if (-not $validar) {
    $conCarpeta = @($raices | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'zamorApp') })
    if ($conCarpeta.Count -eq 1) { return Join-Path $conCarpeta[0] 'zamorApp\respaldos-zamorApp' }
    if ($raices.Count -eq 1 -and $i -ge 10) { return Join-Path $raices[0] 'zamorApp\respaldos-zamorApp' }
    return
  }
  # Si falta parte del perfil o Drive cambió de cuenta, se respalda solo en la PC.
  try {
    $regla = Get-Content -LiteralPath (Join-Path $control 'config.json') -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json
    if ($regla.version -ne 1 -or ($dedicada -and -not $regla.raiz)) { return }
    $nombre = if ($regla.nombre) { $regla.nombre } else { 'ZamorApp - Respaldo privado' }
    if ($nombre -in @('.', '..') -or $nombre -match '[\\/:]') { return }
    $opciones = @(foreach ($unidad in $raices) {
      try {
        if ($regla.raiz -and (Get-HuellaDeCarpeta $unidad) -cne $regla.raiz) { continue }
        $privada = Join-Path $unidad $nombre
        if ((Get-HuellaDeCarpeta $privada) -cne $regla.privada) { continue }
        $diaria = Join-Path $privada 'respaldos-zamorApp'
        if ((Get-HuellaDeCarpeta $diaria) -ceq $regla.diaria) { $diaria }
      } catch { continue }
    })
    if ($opciones.Count -eq 1) { return $opciones[0] }
  } catch { return }
}
function Iniciar-DriveVerificado {
  if (Get-Process -Name GoogleDriveFS -ErrorAction SilentlyContinue) { return }
  try {
    $inicio=(Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name GoogleDriveFS).GoogleDriveFS
    if ($inicio -notmatch '^"([A-Za-z]:\\Program Files\\Google\\Drive File Stream\\(?:[0-9.]+\\)?GoogleDriveFS\.exe)" --startup_mode$'){throw 'Revisar inicio de la aplicación autorizada'}
    $app=$Matches[1]
    if (-not (Test-Path -LiteralPath $app -PathType Leaf)){throw 'Inicio de Drive sin archivo de destino'}
    $sig=Get-AuthenticodeSignature -LiteralPath $app
    if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Google (LLC|Inc)'){throw 'Revisar firma del servicio de Drive'}
    if (-not (Get-Process -Name GoogleDriveFS -ErrorAction SilentlyContinue)) {Start-Process -FilePath $app -ArgumentList '--startup_mode' -WindowStyle Hidden}
  } catch {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm') AVISO: no se pudo iniciar Drive de forma verificada en segundo plano." | Add-Content $registro
  }
}
function Confirmar-EspacioExterno([string]$Local, [string]$Externo, [long]$Libre) {
  if ($Libre -le 0) { return $false }
  # Presupuesto conservador para pendientes, próxima copia y posibles cambios del inventario.
  $locales = @(Get-ChildItem -LiteralPath $Local -File -Filter 'respaldo-*.json.gz' | Sort-Object Name -Descending)
  [long]$necesario = 8MB
  if ($locales.Count -gt 0) { $necesario += $locales[0].Length }
  foreach ($f in $locales) {
    if (-not (Test-Path -LiteralPath (Join-Path $Externo $f.Name))) { $necesario += $f.Length }
  }
  $adj = Join-Path $Local 'archivos'
  if (Test-Path -LiteralPath $adj) {
    $necesario += [long]((Get-ChildItem -LiteralPath $adj -File -Recurse | Measure-Object -Property Length -Sum).Sum)
  }
  return ($Libre -gt $necesario)
}

function Test-HistorialDiario([string]$Origen, [string]$Destino) {
  if (-not (Test-Path -LiteralPath (Join-Path $Destino 'archivos\indice.json') -PathType Leaf)) { return $false }
  $pares = @(Get-ChildItem -LiteralPath $Origen -File -Filter 'respaldo-*.json.gz' -ErrorAction Stop |
    Where-Object { $_.Name -match '^respaldo-\d{4}(-\d{2}){5}\.json\.gz$' -and $_.Length -gt 0 } |
    Sort-Object Name -Descending | Where-Object { Test-Path -LiteralPath (Join-Path $Destino $_.Name) -PathType Leaf } |
    Select-Object -First 2)
  if ($pares.Count -ne 2) { return $false }
  foreach ($par in $pares) {
    $a = (Get-FileHash -LiteralPath $par.FullName -Algorithm SHA256 -ErrorAction Stop).Hash
    $b = (Get-FileHash -LiteralPath (Join-Path $Destino $par.Name) -Algorithm SHA256 -ErrorAction Stop).Hash
    if (-not $a -or $a -ne $b) { return $false }
  }
  return $true
}
$i = 0
$drive = Buscar-Drive
if ($dedicada -and -not $drive) { Iniciar-DriveVerificado }
while (-not $drive -and $i -lt 10) { Start-Sleep -Seconds 30; $i++; $drive = Buscar-Drive }
if ($drive -and $validar) {
  try {
    $libre = [System.IO.DriveInfo]::new([System.IO.Path]::GetPathRoot($drive)).AvailableFreeSpace
    if (-not (Confirmar-EspacioExterno $destinos[0] $drive $libre) -or
        ($dedicada -and -not (Test-HistorialDiario $destinos[0] $drive)) -or
        (Buscar-Drive) -ne $drive) { $drive = $null }
  } catch { $drive = $null }
}
if ($drive) { $destinos += $drive }
else { "$(Get-Date -Format 'yyyy-MM-dd HH:mm') AVISO: Verificar espacio, historial y destino privado de Drive. Copia solo en la PC." | Add-Content $registro }
$segura = Get-Content $credencial | ConvertTo-SecureString
$env:DATABASE_URL = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($segura))
# La salida de error de node se lee aparte: con ErrorActionPreference=Stop, «2>&1» la convierte en excepción
$ErrorActionPreference = "Continue"
$errores = Join-Path $carpeta "respaldo-error.txt"
$salida = & node scripts\respaldo.mjs @destinos 2>$errores
$codigo = $LASTEXITCODE
$corte = $null
if ("$salida" -match '^Respaldo (respaldo-\d{4}(?:-\d\d){5}\.json\.gz) \(ok\)') { $corte = $Matches[1] }
if ($codigo -ne 0) {
  $salida = "$salida $((Get-Content $errores -ErrorAction SilentlyContinue) -join ' ')"
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm') FALLÓ el respaldo (código $codigo): $salida" | Add-Content $registro
  Write-Host "FALLÓ el respaldo (código $codigo): $salida" -ForegroundColor Red
  exit $codigo
}
"$(Get-Date -Format 'yyyy-MM-dd HH:mm') $salida" | Add-Content $registro
Write-Host $salida

# Archivos (PDF y escaneados del Storage): solo lo nuevo, en «archivos» dentro de las mismas carpetas. Si falla, queda
# anotado (el Inicio avisa) pero no tumba el respaldo de la base, que ya quedó guardado.
$archivos = & node scripts\respaldo-archivos.mjs @destinos 2>$errores
$adjuntosOK = $LASTEXITCODE -eq 0 -and "$archivos" -match '^Archivos \(ok\)'
if ($LASTEXITCODE -ne 0) { $archivos = "FALLÓ el respaldo de archivos: $archivos $((Get-Content $errores -ErrorAction SilentlyContinue) -join ' ')" }
"$(Get-Date -Format 'yyyy-MM-dd HH:mm') $archivos" | Add-Content $registro
Write-Host $archivos

# Prueba de restauración semanal: el último respaldo se restaura en una base temporal con el PostgreSQL portátil de
# zamorApp Escritorio (otro puerto, solo 127.0.0.1; no toca la base del programa ni el SAME) y se borra al terminar.
# Con poca memoria libre se pospone y se intenta en el próximo respaldo. El resultado se ve en el Inicio.
# Archivo nuevo desde el 14-nov: la versión vieja escribía «ultima-restauracion.txt» aun cuando la prueba fallaba y así
# daba por probada la semana; con otro nombre esa marca vieja ya no cuenta y la prueba se repite hasta salir bien.
$marca = Join-Path $carpeta "ultima-restauracion-buena.txt"
$vencida = -not (Test-Path $marca) -or ((Get-Item $marca).LastWriteTime -lt (Get-Date).AddDays(-7))
$codigoPrueba = 3
if ($vencida -or $validar) {
  $instalado = Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue |
    Where-Object { $_.DisplayName -like "zamorApp Escritorio*" } | Select-Object -First 1 -ExpandProperty InstallLocation -ErrorAction SilentlyContinue
  $pgBin = @($instalado, (Join-Path $env:LOCALAPPDATA "zamorApp Escritorio"), (Join-Path $env:ProgramFiles "zamorApp Escritorio")) |
    Where-Object { $_ } | ForEach-Object { Join-Path ($_.Trim('"')) "recursos\pgsql\bin" } |
    Where-Object { Test-Path (Join-Path $_ "initdb.exe") } | Select-Object -First 1
  $ultimo = if ($validar) {
    if ($corte) { Get-Item -LiteralPath (Join-Path $destinos[0] $corte) -ErrorAction SilentlyContinue }
  } else {
    Get-ChildItem -LiteralPath $destinos[0] -Filter "respaldo-*.json.gz" | Sort-Object Name -Descending | Select-Object -First 1
  }
  if (-not $pgBin) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm') AVISO: no probé la restauración porque no encontré zamorApp Escritorio instalado" | Add-Content $registro
  } elseif ($ultimo) {
    $env:ZAMORAPP_PG_BIN = $pgBin
    $prueba = & node scripts\probar-restauracion.mjs $ultimo.FullName (Join-Path $carpeta "prueba-restauracion") 2>$errores
    $codigoPrueba = $LASTEXITCODE
    if ($codigoPrueba -ne 0 -and $codigoPrueba -ne 3) { $prueba = "$prueba $((Get-Content $errores -ErrorAction SilentlyContinue) -join ' ')" }
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $prueba" | Add-Content $registro
    Write-Host $prueba
    # Solo una prueba buena cuenta como hecha: si falló o se pospuso, se reintenta en el próximo respaldo
    # (antes una falla marcaba la semana como probada y no había ninguna restauración buena registrada)
    if ($codigoPrueba -eq 0) { Set-Content $marca (Get-Date -Format "yyyy-MM-dd HH:mm") }
  }
}
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
if ($validar) {
  $ErrorActionPreference = 'Stop'
  try {
    if (-not $corte -or -not $adjuntosOK -or $codigoPrueba -ne 0 -or $destinos.Count -ne 2 -or $ultimo.Name -ne $corte) { throw 'Corte pendiente' }
    $indice = & node scripts\indexar-referencias.mjs --verificado $ultimo.FullName (Join-Path $destinos[1] $corte)
    if ($LASTEXITCODE -ne 0 -or -not ($indice | ConvertFrom-Json).ok) { throw 'Índice pendiente' }
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm') Drive, adjuntos, restauración y referencias verificados para $corte." | Add-Content $registro
  } catch {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm') PENDIENTE confirmar el corte, sus adjuntos o las referencias. Revisar en la próxima ejecución." | Add-Content $registro
    exit 3
  }
}
