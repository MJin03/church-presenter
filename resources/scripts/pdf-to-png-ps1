param(
  [Parameter(Mandatory = $true)][string]$InputPath,
  [Parameter(Mandatory = $true)][string]$OutputDir,
  [int]$Height = 1080
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

# Load Windows built-in PDF renderer (WinRT, Windows 10/11)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFolder, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.CreationCollisionOption, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.FileAccessMode, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfPageRenderOptions, Windows.Data.Pdf, ContentType = WindowsRuntime]

# Helpers to wait for WinRT async calls
$ext = [System.WindowsRuntimeSystemExtensions].GetMethods()
$asTaskOp = $ext | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
  $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
$asTaskAction = $ext | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
  $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'
} | Select-Object -First 1

function Await($op, [Type]$type) {
  $task = $asTaskOp.MakeGenericMethod($type).Invoke($null, @($op))
  $task.Wait() | Out-Null
  $task.Result
}

function AwaitAction($op) {
  $task = $asTaskAction.Invoke($null, @($op))
  $task.Wait() | Out-Null
}

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$inputFull = (Resolve-Path -LiteralPath $InputPath).Path
$outputFull = (Resolve-Path -LiteralPath $OutputDir).Path

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($inputFull)) ([Windows.Storage.StorageFile])
$pdf = Await ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$folder = Await ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($outputFull)) ([Windows.Storage.StorageFolder])

# Render each page to PNG (height = $Height, width keeps the ratio)
$count = [int]$pdf.PageCount
for ($i = 0; $i -lt $count; $i++) {
  $page = $pdf.GetPage([uint32]$i)
  $outFile = Await ($folder.CreateFileAsync("$($i + 1).png", [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $stream = Await ($outFile.OpenAsync([Windows.Storage.FileAccessMode]::ReadWrite)) ([Windows.Storage.Streams.IRandomAccessStream])

  $options = New-Object Windows.Data.Pdf.PdfPageRenderOptions
  $options.DestinationHeight = [uint32]$Height
  AwaitAction ($page.RenderToStreamAsync($stream, $options))

  $stream.Dispose()
  $page.Dispose()
}

[Console]::Out.WriteLine("OK`t$count")