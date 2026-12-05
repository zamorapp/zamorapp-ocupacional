# Ejecutar en Windows con Microsoft Print to PDF habilitada. Solo imprime a un archivo de prueba.
param([Parameter(Mandatory = $true)][string]$Salida, [ValidateRange(1,99)][int]$Copias = 1)
$ErrorActionPreference = 'Stop'
$Salida = [IO.Path]::GetFullPath($Salida)
if (Test-Path -LiteralPath $Salida) { throw 'Elige un archivo de salida nuevo para la prueba.' }
$fuente = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot '../src-tauri/src/impresion-talonario.ps1')
$codigo = [regex]::Match($fuente, "(?s)-TypeDefinition @'\r?\n(.*?)\r?\n'@").Groups[1].Value
if (!$codigo) { throw 'No se encontró el componente de impresión.' }
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition $codigo
$png = [Drawing.Bitmap]::new(2480, 1488, [Drawing.Imaging.PixelFormat]::Format32bppRgb)
$g = [Drawing.Graphics]::FromImage($png)
$buffer = [IO.MemoryStream]::new()
try {
    $g.Clear([Drawing.Color]::White)
    $g.FillRectangle([Drawing.Brushes]::Black, 165, 401, 2100, 12)
    $g.FillRectangle([Drawing.Brushes]::Black, 165, 1470, 2100, 12)
    $png.Save($buffer, [Drawing.Imaging.ImageFormat]::Png)
    $imagen = [Convert]::ToBase64String($buffer.ToArray())
    $impresora = 'Microsoft Print to PDF'
    $trabajo = [TalonarioWindows]::Enviar($impresora, $imagen, $false, $Salida, $Copias)
    if ($trabajo -le 0) { throw 'La cola no confirmó el trabajo virtual.' }
    for ($i = 0; $i -lt 30; $i++) {
        if ((Test-Path -LiteralPath $Salida) -and (Get-Item -LiteralPath $Salida).Length -gt 0) { break }
        Start-Sleep -Seconds 1
    }
    if (!(Test-Path -LiteralPath $Salida) -or (Get-Item -LiteralPath $Salida).Length -le 0) {
        throw 'El trabajo virtual no produjo un PDF.'
    }
    Write-Output "Trabajo virtual $trabajo, archivo $Salida"
} finally {
    $g.Dispose()
    $png.Dispose()
    $buffer.Dispose()
}
