# Runs the two LLMs of the trial outside the browser until this window is closed: Qwen3.6 35B, the large one, mostly in normal
# memory, and Qwen3 1.7B, the tiny one, on the graphics card. make.mjs makes start-two-llms.bat of it.
# Windows with an NVIDIA card. Only this computer can reach it, and of web pages only those opened from a file.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$tiny = 'http://127.0.0.1:8490'
$large = 'http://127.0.0.1:8491'
$exeName = 'llama-server.exe'

# ---------- what is needed, and where it comes from ----------
$build = 'b13876'
$from = "https://github.com/ggml-org/llama.cpp/releases/download/$build"
$files = @(
  @{ what = 'the program (1 of 2)'; url = "$from/llama-$build-bin-win-cuda-12.4-x64.zip"; sha = '43db793f1676918b58ee42d44028e59779a7294adf479767800d248f82ffac94'; done = 'cuda.unpacked' }
  @{ what = 'the program (2 of 2)'; url = "$from/cudart-llama-bin-win-cuda-12.4-x64.zip"; sha = '8c79a9b226de4b3cacfd1f83d24f962d0773be79f1e7b75c6af4ded7e32ae1d6'; done = 'cudart.unpacked' }
  @{ what = 'Qwen3 1.7B'; url = 'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q8_0.gguf'; sha = '061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a' }
  @{ what = 'Qwen3.6 35B (20.5 GB, unless the speed test got it already)'; url = 'https://huggingface.co/ggml-org/Qwen3.6-35B-A3B-GGUF/resolve/main/Qwen3.6-35B-A3B-Q4_K_M.gguf'; sha = 'f4ffe03c9139e6a905a5d346f77d9fabdd179367c3280dfd005d1e75ca5ed8c8' }
)
# The speed test has downloaded all of it before. Its folder is used if it is beside this file or in one of the usual places.
$me = Split-Path -Parent $env:START_LLM
$places = @($me)
if ($env:USERPROFILE) { $places += (Join-Path $env:USERPROFILE 'Downloads'), (Join-Path $env:USERPROFILE 'Desktop') }
$dir = $places | ForEach-Object { Join-Path $_ 'llm-speed-test' } | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $dir) { $dir = Join-Path $me 'llm-program' }

function Get-Needed($f) {
  $path = Join-Path $dir ($f.url -split '/')[-1]
  $done = $null
  if ($f.done) { $done = Join-Path $dir $f.done }
  if ($done -and (Test-Path $done)) { return $path }
  if (-not (Test-Path $path)) {
    Write-Host "Downloading $($f.what) ..."
    $tries = 0
    do {
      & curl.exe -L --fail --retry 5 -C - --progress-bar -o "$path.part" $f.url
      $tries++
    } while ($LASTEXITCODE -ne 0 -and $tries -lt 5)
    if ($LASTEXITCODE -ne 0) { throw "The download of $($f.what) stopped. Start this file again and it goes on where it was." }
    if ((Get-FileHash -Algorithm SHA256 "$path.part").Hash -ne $f.sha) { Remove-Item "$path.part"; throw "The download of $($f.what) arrived damaged. Start this file again." }
    Move-Item "$path.part" $path
  }
  if ($done) {
    Write-Host "Unpacking $($f.what) ..."
    Expand-Archive -Force -Path $path -DestinationPath (Join-Path $dir 'cuda')
    New-Item -ItemType File -Path $done | Out-Null
  }
  return $path
}
function Test-Ready($at) { try { return (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "$at/health").StatusCode -eq 200 } catch { return $false } }

$running = @()
$logs = @()
function Start-One($name, $port, $at, $more) {
  $log = Join-Path $dir "start-two-llms-$port.txt"
  $script:logs += $log
  Write-Host "Getting $name ready ..."
  # --ubatch-size 128: short pieces of work, so that Windows does not reset the card.
  $list = @('--host', '127.0.0.1', '--port', $port, '--cors-origins', 'null', '--no-ui', '--ubatch-size', 128) + $more
  # In this same window, so that closing it ends the program too.
  $p = Start-Process -FilePath (Join-Path (Join-Path $dir 'cuda') $exeName) -ArgumentList $list -PassThru -NoNewWindow -RedirectStandardError $log -RedirectStandardOutput "$log.out"
  $null = $p.Handle
  $script:running += $p
  while (-not (Test-Ready $at)) {
    if ($p.HasExited) { throw "$name did not start." }
    Start-Sleep -Milliseconds 500
  }
}
try {
  if ((Test-Ready $tiny) -or (Test-Ready $large)) { throw 'An LLM is already running in another window. Close that window first.' }
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $needed = @($files | ForEach-Object { Get-Needed $_ })
  # The tiny one first: the large one then takes what is left of the card, and normal memory for the rest.
  Start-One 'Qwen3 1.7B' 8490 $tiny @('--model', "`"$($needed[2])`"", '--alias', 'Qwen3-1.7B', '--ctx-size', 12288, '--parallel', 4, '--gpu-layers', 99, '--fit', 'off')
  Start-One 'Qwen3.6 35B (this can take a few minutes)' 8491 $large @('--model', "`"$($needed[3])`"", '--alias', 'Qwen3.6-35B', '--ctx-size', 8192, '--parallel', 1, '--cache-ram', 0)
  Write-Host ''
  Write-Host 'Both LLMs are ready.' -ForegroundColor Green
  Write-Host 'In the page, press Start.'
  Write-Host 'Keep this window open. Closing it stops the LLMs and frees the memory.'
  while (-not ($running | Where-Object { $_.HasExited })) { Start-Sleep -Seconds 1 }
  throw 'One of the LLMs has stopped.'
} catch {
  Write-Host ''
  Write-Host $_.Exception.Message
  $ended = $running | Where-Object { $_.HasExited } | Select-Object -First 1
  if ($ended) {
    if ($ended.ExitCode -eq -1073741515) { Write-Host 'A Windows part is missing. Install https://aka.ms/vs/17/release/vc_redist.x64.exe and start this file again.' }
    else {
      Write-Host 'If memory is full, close Chrome windows and other programs, then start this file again.'
      Write-Host 'The last lines the program wrote:'
      Get-Content $logs[[array]::IndexOf($running, $ended)] -Tail 8 | ForEach-Object { Write-Host "  $_" }
    }
  }
} finally {
  $running | Where-Object { -not $_.HasExited } | ForEach-Object { $_.Kill() }
}
