<#
Script para converter SVG para ICO no Windows
Requer: ImageMagick (instale via: winget install ImageMagick.ImageMagick)
#>

param(
    [string]$InputSvg = "assets\icon.svg",
    [string]$OutputIco = "assets\icon.ico"
)

if (-not (Test-Path $InputSvg)) {
    Write-Error "Arquivo SVG não encontrado: $InputSvg"
    exit 1
}

# Verificar se ImageMagick está instalado
$magick = Get-Command magick -ErrorAction SilentlyContinue
if (-not $magick) {
    $magick = Get-Command convert -ErrorAction SilentlyContinue
}
if (-not $magick) {
    Write-Error "ImageMagick não encontrado. Instale com: winget install ImageMagick.ImageMagick"
    Write-Host "Ou converta manualmente em: https://convertio.co/svg-ico/"
    exit 1
}

Write-Host "Convertendo $InputSvg para $OutputIco..."
& $magick.Source $InputSvg -define icon:auto-resize=256,128,64,48,32,16 $OutputIco

if (Test-Path $OutputIco) {
    Write-Host "✅ Ícone criado com sucesso: $OutputIco"
} else {
    Write-Error "Falha ao criar ícone"
    exit 1
}