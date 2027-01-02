<# :
@echo off
title LLM for Map-First Reasoning
set "START_LLM=%~f0"
set "START_LLM_FOR=queue"
copy /y "%~f0" "%TEMP%\start-llm-queue.ps1" >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\start-llm-queue.ps1"
echo.
pause
exit /b
#>
# Runs an LLM outside the browser for the page, until this window is closed: Qwen3 4B for Relay, or Qwen3 1.7B for the queue.
# build.mjs makes start-llm.bat and start-llm-queue.bat of it, which differ only in START_LLM_FOR.
# Windows with an NVIDIA card. Only this computer can reach it, and of web pages only those opened from a file.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$at = 'http://127.0.0.1:8490'
$exeName = 'llama-server.exe'

# ---------- what is needed, and where it comes from ----------
$build = 'b13876'
$from = "https://github.com/ggml-org/llama.cpp/releases/download/$build"
$llm = if ($env:START_LLM_FOR -eq 'queue') {
  @{ what = 'Qwen3 1.7B'; id = 'Qwen3-1.7B'; url = 'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q8_0.gguf'; sha = '061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a'
    next = 'In the page, under "Where the LLM runs" in the queue, choose "In a program outside Chrome", and press Start.' }
} else {
  @{ what = 'Qwen3 4B'; id = 'Qwen3-4B'; url = 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf'; sha = '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5'
    next = 'In the page, choose Relay, then "In a program outside Chrome", and press Connect.' }
}
$files = @(
  @{ what = 'the program (1 of 2)'; url = "$from/llama-$build-bin-win-cuda-12.4-x64.zip"; sha = '43db793f1676918b58ee42d44028e59779a7294adf479767800d248f82ffac94'; done = 'cuda.unpacked' }
  @{ what = 'the program (2 of 2)'; url = "$from/cudart-llama-bin-win-cuda-12.4-x64.zip"; sha = '8c79a9b226de4b3cacfd1f83d24f962d0773be79f1e7b75c6af4ded7e32ae1d6'; done = 'cudart.unpacked' }
  $llm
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
function Test-Ready { try { return (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "$at/health").StatusCode -eq 200 } catch { return $false } }

$p = $null
$log = $null
try {
  if (Test-Ready) { throw 'An LLM is already running in another window. To use this one, close that window first.' }
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $needed = @($files | ForEach-Object { Get-Needed $_ })
  $log = Join-Path $dir 'start-llm-log.txt'
  Write-Host 'Getting the LLM ready ...'
  # --parallel 4: four parts of stories at once, and the queue, which asks one thing at a time, finds four beginnings remembered. --ubatch-size 128: short pieces of work, so that Windows does not reset the card.
  $list = @('--model', "`"$($needed[2])`"", '--alias', $llm.id, '--host', '127.0.0.1', '--port', 8490, '--cors-origins', 'null', '--no-ui',
    '--ctx-size', 8192, '--parallel', 4, '--ubatch-size', 128, '--gpu-layers', 99, '--fit', 'off')
  # In this same window, so that closing it ends the program too.
  $p = Start-Process -FilePath (Join-Path (Join-Path $dir 'cuda') $exeName) -ArgumentList $list -PassThru -NoNewWindow -RedirectStandardError $log -RedirectStandardOutput "$log.out"
  $null = $p.Handle
  while (-not (Test-Ready)) {
    if ($p.HasExited) { throw 'The LLM did not start.' }
    Start-Sleep -Milliseconds 500
  }
  Write-Host ''
  Write-Host 'The LLM is ready.' -ForegroundColor Green
  Write-Host $llm.next
  Write-Host 'Keep this window open. Closing it stops the LLM and frees the graphics card.'
  $p.WaitForExit()
  throw 'The LLM has stopped.'
} catch {
  Write-Host ''
  Write-Host $_.Exception.Message
  if ($p -and $p.HasExited) {
    if ($p.ExitCode -eq -1073741515) { Write-Host 'A Windows part is missing. Install https://aka.ms/vs/17/release/vc_redist.x64.exe and start this file again.' }
    else {
      Write-Host 'If the graphics card is full, close Chrome and other programs that use it, then start this file again.'
      Write-Host 'The last lines the program wrote:'
      Get-Content $log -Tail 8 | ForEach-Object { Write-Host "  $_" }
    }
  }
} finally {
  if ($p -and -not $p.HasExited) { $p.Kill() }
}
