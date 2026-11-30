param(
  [Parameter(Mandatory = $true)][string]$InputPath,
  [Parameter(Mandatory = $true)][string]$OutputDir,
  [int]$Height = 1080
)

$ErrorActionPreference = 'Stop'

# Resolve full paths (PowerPoint needs absolute paths)
$InputPath = (Resolve-Path -LiteralPath $InputPath).Path
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$OutputDir = (Resolve-Path -LiteralPath $OutputDir).Path

$app = New-Object -ComObject PowerPoint.Application
try {
  # Open(FileName, ReadOnly=-1, Untitled=0, WithWindow=0)
  $pres = $app.Presentations.Open($InputPath, -1, 0, 0)
  try {
    # Keep the original aspect ratio (old .ppt files are often 4:3)
    $ratio = $pres.PageSetup.SlideWidth / $pres.PageSetup.SlideHeight
    $width = [int][Math]::Round($Height * $ratio)

    $count = $pres.Slides.Count
    for ($i = 1; $i -le $count; $i++) {
      $file = Join-Path $OutputDir ("{0}.png" -f $i)
      $pres.Slides.Item($i).Export($file, 'PNG', $width, $Height)
    }
    Write-Output $count
  }
  finally {
    $pres.Close()
  }
}
finally {
  $app.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($app) | Out-Null
}