$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Net.Http
# Windows otherwise lets only two requests through at once.
[Net.ServicePointManager]::DefaultConnectionLimit = 16
[Net.ServicePointManager]::Expect100Continue = $false
$me = Split-Path -Parent $env:SPEED_TEST
$dir = Join-Path $me 'llm-speed-test'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$data = @'
/*DATA*/
'@ | ConvertFrom-Json

# ---------- what is needed, and where it comes from ----------
$build = 'b13876'
$from = "https://github.com/ggml-org/llama.cpp/releases/download/$build"
$hf = 'https://huggingface.co'
$files = @{
  vulkan = @{ url = "$from/llama-$build-bin-win-vulkan-x64.zip"; sha = '227f3851200b9dd7a9e9e1be385020ffbcb04a3307a6787c0f1ff24924fa4a86'; to = 'vulkan' }
  cuda   = @{ url = "$from/llama-$build-bin-win-cuda-12.4-x64.zip"; sha = '43db793f1676918b58ee42d44028e59779a7294adf479767800d248f82ffac94'; to = 'cuda' }
  cudart = @{ url = "$from/cudart-llama-bin-win-cuda-12.4-x64.zip"; sha = '8c79a9b226de4b3cacfd1f83d24f962d0773be79f1e7b75c6af4ded7e32ae1d6'; to = 'cuda' }
  small  = @{ url = "$hf/Qwen/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf"; sha = '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5' }
  big    = @{ url = "$hf/ggml-org/Qwen3.6-35B-A3B-GGUF/resolve/main/Qwen3.6-35B-A3B-Q4_K_M.gguf"; sha = 'f4ffe03c9139e6a905a5d346f77d9fabdd179367c3280dfd005d1e75ca5ed8c8' }
}
function Get-Needed($name, $what) {
  $f = $files[$name]
  $path = Join-Path $dir ($f.url -split '/')[-1]
  if (-not (Test-Path $path)) {
    Write-Host "Downloading $what ..."
    $tries = 0
    do {
      & curl.exe -L --fail --retry 5 -C - --progress-bar -o "$path.part" $f.url
      $tries++
    } while ($LASTEXITCODE -ne 0 -and $tries -lt 5)
    if ($LASTEXITCODE -ne 0) { throw "The download of $what stopped. Start this file again and it goes on where it was." }
    if ((Get-FileHash -Algorithm SHA256 "$path.part").Hash -ne $f.sha) { Remove-Item "$path.part"; throw "The download of $what arrived damaged. Start this file again." }
    Move-Item "$path.part" $path
  }
  if ($f.to) {
    $done = Join-Path $dir "$name.unpacked"
    if (-not (Test-Path $done)) {
      Write-Host "Unpacking $what ..."
      Expand-Archive -Force -Path $path -DestinationPath (Join-Path $dir $f.to)
      New-Item -ItemType File -Path $done | Out-Null
    }
  }
  return $path
}

# ---------- one way of running it ----------
$direct = New-Object System.Net.Http.HttpClientHandler
$direct.UseProxy = $false
$http = New-Object System.Net.Http.HttpClient($direct)
$http.Timeout = [TimeSpan]::FromMinutes(20)
function Send-Story($port, $last) {
  $body = @{ messages = @($data.head) + @(@{ role = 'user'; content = $last }); temperature = 0; max_tokens = 400; chat_template_kwargs = @{ enable_thinking = $false } } | ConvertTo-Json -Depth 6 -Compress
  $content = New-Object System.Net.Http.StringContent($body, [Text.Encoding]::UTF8, 'application/json')
  return $http.PostAsync("http://127.0.0.1:$port/v1/chat/completions", $content)
}
function Read-Reply($task) {
  $r = $task.GetAwaiter().GetResult()
  $text = $r.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  if (-not $r.IsSuccessStatusCode) { throw "The program answered: $text" }
  return $text | ConvertFrom-Json
}
function Test-Way($name, $program, $model, $atOnce, $more) {
  Write-Host ''
  Write-Host "$name"
  $port = 8490
  $log = Join-Path $dir ("log-" + ($name -replace '[^A-Za-z0-9]+', '-') + '.txt')
  $exe = Join-Path (Join-Path $dir $program) $exeName
  $list = @('-m', "`"$model`"", '--host', '127.0.0.1', '--port', $port, '-c', (2048 * $atOnce), '-np', $atOnce, '-ub', 128) + $more
  $p = $null
  $out = [ordered]@{ name = $name; program = $program; model = (Split-Path -Leaf $model); atOnce = $atOnce }
  try {
    $p = Start-Process -FilePath $exe -ArgumentList $list -PassThru -RedirectStandardError $log -RedirectStandardOutput "$log.out" @hidden
    $null = $p.Handle
    $began = Get-Date
    while ($true) {
      if ($p.HasExited) {
        if ($p.ExitCode -eq -1073741515) { throw 'A Windows part is missing. Install https://aka.ms/vs/17/release/vc_redist.x64.exe and start this file again.' }
        throw "The program closed by itself ($($p.ExitCode))."
      }
      try { if ($http.GetAsync("http://127.0.0.1:$port/health").GetAwaiter().GetResult().IsSuccessStatusCode) { break } } catch { }
      if (((Get-Date) - $began).TotalMinutes -gt 10) { throw 'The LLM did not load within ten minutes.' }
      Start-Sleep -Milliseconds 500
    }
    $out.loadSeconds = [Math]::Round(((Get-Date) - $began).TotalSeconds, 1)
    # Once without counting: the card gets ready, and the examples are read for every place.
    $first = @(1..$atOnce | ForEach-Object { Send-Story $port $data.warm })
    $warm = @($first | ForEach-Object { Read-Reply $_ })
    $out.firstRead = $warm[0].timings.prompt_per_second
    $n = $data.list.Count
    $replies = New-Object object[] $n
    $going = @{}
    $next = 0
    $done = 0
    $clock = [Diagnostics.Stopwatch]::StartNew()
    while ($done -lt $n) {
      while ($going.Count -lt $atOnce -and $next -lt $n) { $going[$next] = Send-Story $port $data.list[$next].last; $next++ }
      $ready = @($going.Keys | Where-Object { $going[$_].IsCompleted })
      if (-not $ready.Count) {
        if ($p.HasExited) { throw "The program closed in the middle ($($p.ExitCode))." }
        Start-Sleep -Milliseconds 5
        continue
      }
      foreach ($k in $ready) { $replies[$k] = Read-Reply $going[$k]; $going.Remove($k); $done++ }
      Write-Host -NoNewline "`r  story part $done of $n "
    }
    $seconds = $clock.Elapsed.TotalSeconds
    Write-Host ''
    $sum = @{ read = 0.0; readMs = 0.0; wrote = 0.0; wroteMs = 0.0; kept = 0.0 }
    $facts = 0
    $right = 0
    for ($i = 0; $i -lt $n; $i++) {
      $t = $replies[$i].timings
      $sum.read += $t.prompt_n; $sum.readMs += $t.prompt_ms; $sum.wrote += $t.predicted_n; $sum.wroteMs += $t.predicted_ms; $sum.kept += $t.cache_n
      foreach ($line in ($replies[$i].choices[0].message.content -split "`n|; ")) {
        if ($line.Trim() -match "^(.+?)'s (.+?) is (.+?)\.?$") { $facts++; if ($data.list[$i].facts -contains "$($Matches[3])|$($Matches[2])|$($Matches[1])") { $right++ } }
      }
    }
    $out.secondsEach = [Math]::Round($seconds / $n, 2)
    $out.writesPerSecond = [Math]::Round($sum.wrote / $seconds, 1)
    $out.oneWritesPerSecond = [Math]::Round(1000 * $sum.wrote / $sum.wroteMs, 1)
    $out.readsPerSecond = [Math]::Round(1000 * $sum.read / $sum.readMs, 1)
    $out.tokensWritten = $sum.wrote; $out.tokensRead = $sum.read; $out.tokensKept = $sum.kept
    $out.facts = $facts; $out.factsRight = $right
    $out.replies = @($replies | ForEach-Object { $_.choices[0].message.content })
    $out.memory = [string](Get-Card 'memory.used')
  } catch {
    $out.failed = [string]$_.Exception.Message
    Write-Host "  Did not work: $($out.failed)"
    if (Test-Path $log) { $out.log = @(Get-Content $log -Tail 15 | ForEach-Object { [string]$_ }) }
  } finally {
    if ($p -and -not $p.HasExited) { $p.Kill(); $p.WaitForExit() }
  }
  $results.ways += , $out
  Save-Results
  return $out
}
function Get-Card($what) { try { & nvidia-smi "--query-gpu=$what" '--format=csv,noheader,nounits' 2>$null | Select-Object -First 1 } catch { $null } }
function Save-Results { [IO.File]::WriteAllText($save, ($results | ConvertTo-Json -Depth 8)) }

# ---------- the test ----------
$exeName = 'llama-server.exe'
$hidden = @{ WindowStyle = 'Hidden' }
$save = Join-Path $me 'speed-test-results.json'
$results = [ordered]@{ version = 1; build = $build; card = [string](Get-Card 'name'); driver = [string](Get-Card 'driver_version'); cardMemory = [string](Get-Card 'memory.total'); ways = @() }
try {
  Write-Host 'How fast does Qwen3 4B run outside the browser on this computer?'
  Write-Host "The first time it downloads 3.3 GB into $dir"
  while ([int](Get-Card 'memory.used') -gt 2000) {
    Write-Host ''
    Write-Host 'The graphics card is in use. Let the comparison page finish and close Chrome.'
    if ((Read-Host 'Then press Enter, or type go to start anyway') -eq 'go') { break }
  }
  $null = Get-Needed 'vulkan' 'the program'
  $null = Get-Needed 'cuda' 'the program for NVIDIA cards (1 of 2)'
  $null = Get-Needed 'cudart' 'the program for NVIDIA cards (2 of 2)'
  $small = Get-Needed 'small' 'Qwen3 4B'
  $all = @('-ngl', 99, '-fit', 'off')
  $null = Test-Way 'Vulkan, one at a time' 'vulkan' $small 1 $all
  $null = Test-Way 'Vulkan, four at once' 'vulkan' $small 4 $all
  $null = Test-Way 'CUDA, one at a time' 'cuda' $small 1 $all
  $null = Test-Way 'CUDA, four at once' 'cuda' $small 4 $all

  Write-Host ''
  Write-Host 'Optional: a much larger LLM (Qwen3.6 35B) that sits mostly in normal memory.'
  Write-Host 'It needs a download of 20.5 GB and most of the 32 GB of memory, so close other programs first.'
  if ((Read-Host 'Try it too? Type y for yes, or just press Enter to stop here') -eq 'y') {
    $big = Get-Needed 'big' 'Qwen3.6 35B'
    $worked = @($results.ways | Where-Object { -not $_.failed -and $_.atOnce -eq 1 } | Sort-Object { $_.secondsEach })
    $program = 'vulkan'
    if ($worked.Count) { $program = $worked[0].program }
    $null = Test-Way 'Large LLM, mostly in normal memory' $program $big 1 @()
  }
} catch {
  Write-Host ''
  Write-Host $_.Exception.Message
  $results.stopped = [string]$_.Exception.Message
  Save-Results
}
Write-Host ''
Write-Host ('{0,-36}{1,16}{2,18}{3,16}' -f '', 'tokens a second', 'seconds a part', 'facts right')
foreach ($w in $results.ways) {
  if ($w.failed) { Write-Host ('{0,-36}{1,16}' -f $w.name, 'did not work') }
  else { Write-Host ('{0,-36}{1,16}{2,18}{3,16}' -f $w.name, $(if ($w.atOnce -gt 1) { "$($w.atOnce) x $($w.oneWritesPerSecond)" } else { $w.oneWritesPerSecond }), $w.secondsEach, "$($w.factsRight) of $($w.facts)") }
}
Write-Host ''
Write-Host 'For comparison, the comparison page in Chrome wrote about 17 tokens a second.'
Write-Host "Please send back this file: $save"
