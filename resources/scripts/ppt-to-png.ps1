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
    $pages = @()

    for ($i = 1; $i -le $count; $i++) {
      $slide = $pres.Slides.Item($i)

      # 1) Export slide as image
      $file = Join-Path $OutputDir ("{0}.png" -f $i)
      $slide.Export($file, 'PNG', $width, $Height)

      # 2) Collect text from text boxes (including grouped shapes)
      $texts = New-Object System.Collections.Generic.List[string]
      foreach ($shape in $slide.Shapes) {
        $targets = @($shape)
        if ($shape.Type -eq 6) { $targets = @($shape.GroupItems) }  # 6 = group
        foreach ($t in $targets) {
          if ($t.HasTextFrame -and $t.TextFrame.HasText) {
            $texts.Add([string]$t.TextFrame.TextRange.Text)
          }
        }
      }
      $pages += [pscustomobject]@{ page = $i; texts = $texts.ToArray() }
    }

    # 3) Save texts as UTF-8 JSON (stdout would break Korean text)
    $json = ConvertTo-Json -InputObject $pages -Depth 5
    $utf8 = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText((Join-Path $OutputDir 'slides.json'), $json, $utf8)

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