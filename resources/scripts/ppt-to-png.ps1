param(
  [Parameter(Mandatory = $true)][string]$JobFile,
  [int]$Height = 1080
)

$ErrorActionPreference = 'Stop'

# Write stdout as UTF-8 (so Korean error messages are not broken)
$utf8 = New-Object System.Text.UTF8Encoding $false
[Console]::OutputEncoding = $utf8

# Job list: [{ "input": "C:\\...\\a.pptx", "output": "C:\\...\\library\\hymn-..." }, ...]
$jobs = ConvertFrom-Json (Get-Content -LiteralPath $JobFile -Raw -Encoding UTF8)
if ($jobs -isnot [System.Array]) { $jobs = @($jobs) }

# Print one line immediately (so the app can show progress in real time)
function Emit([string]$line) {
  [Console]::Out.WriteLine($line)
  [Console]::Out.Flush()
}

# Open PowerPoint only once for all files
$app = New-Object -ComObject PowerPoint.Application
try {
  # Never show warning dialogs (a hidden dialog would freeze the conversion)
  try { $app.DisplayAlerts = 1 } catch { }  # 1 = ppAlertsNone

  for ($j = 0; $j -lt $jobs.Count; $j++) {
    $job = $jobs[$j]
    Emit "START`t$j"
    $pres = $null
    try {
      New-Item -ItemType Directory -Force -Path $job.output | Out-Null

      # Open(FileName, ReadOnly=-1, Untitled=0, WithWindow=0)
      $pres = $app.Presentations.Open($job.input, -1, 0, 0)

      # Keep the original aspect ratio (old files are often 4:3)
      $ratio = $pres.PageSetup.SlideWidth / $pres.PageSetup.SlideHeight
      $width = [int][Math]::Round($Height * $ratio)

      $count = $pres.Slides.Count
      $pages = @()
      for ($i = 1; $i -le $count; $i++) {
        $slide = $pres.Slides.Item($i)

        # 1) Export slide as image (JPG: much smaller than PNG)
        $slide.Export((Join-Path $job.output ("{0}.jpg" -f $i)), 'JPG', $width, $Height)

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

      # 3) Save texts as UTF-8 JSON
      $json = ConvertTo-Json -InputObject $pages -Depth 5
      [System.IO.File]::WriteAllText((Join-Path $job.output 'slides.json'), $json, $utf8)

      Emit "OK`t$j`t$count"
    }
    catch {
      Emit "FAIL`t$j`t$($_.Exception.Message)"
    }
    finally {
      if ($pres) { $pres.Close() }
    }
  }
}
finally {
  $app.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($app) | Out-Null
}