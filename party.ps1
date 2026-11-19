# aeiou party launcher / stopper.   Used by start_party.bat and stop_party.bat.
#   start: web server (8000) + music reactor (8766) + stem splitter (8771, GPU) + [voice (8768)] + [Claude VJ (8769)] + Chrome visualizer (?try=classic)
#   stop : stops ONLY the processes this script started (PIDs recorded in .party_pids) and their child processes
param([ValidateSet('start', 'stop')] [string]$Action = 'start', [switch]$NoClaude, [switch]$Voice, [switch]$Test, [switch]$NoStems)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$pidFile = Join-Path $root '.party_pids'

function Listening($port) { [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) }
function Launch($name, $exe, $argList, $dir, $port) {
  if ($port -and (Listening $port)) { Write-Host "  $name already running (port $port)"; return }
  if (-not (Test-Path $exe)) { Write-Host "  $name SKIPPED - not installed ($exe)"; return }
  $p = Start-Process -FilePath $exe -ArgumentList $argList -WorkingDirectory $dir -WindowStyle Minimized -PassThru
  Add-Content $pidFile "$($p.Id) $name"
  Write-Host "  $name started (pid $($p.Id))"
  if ($port) { for ($i = 0; $i -lt 40 -and -not (Listening $port); $i++) { Start-Sleep -Milliseconds 500 } }
}

if ($Action -eq 'stop') {
  if (-not (Test-Path $pidFile)) { Write-Host 'Nothing to stop (no .party_pids file).'; exit 0 }
  foreach ($line in Get-Content $pidFile) {
    $id = [int]($line -split ' ')[0]
    # children first (venv python.exe launches the real interpreter as a child)
    Get-CimInstance Win32_Process -Filter "ParentProcessId=$id" -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
    Stop-Process -Id $id -ErrorAction SilentlyContinue
    Write-Host "  stopped $line"
  }
  Remove-Item $pidFile -ErrorAction SilentlyContinue
  Write-Host 'Party services stopped. (Close the Chrome visualizer window yourself.)'
  exit 0
}

Write-Host 'Starting aeiou...'
$py = (Get-Command python -ErrorAction SilentlyContinue).Source
Launch 'web server'   $py "-m http.server 8000 --bind 127.0.0.1" $root 8000
Launch 'music reactor' (Join-Path $root 'reactor\.venv\Scripts\python.exe') '-m reactor.server -v' (Join-Path $root 'reactor') 8766
if (-not $NoStems) { Launch 'stem splitter' (Join-Path $root 'reactor\.venv-demucs\Scripts\python.exe') 'reactor\stems.py' $root 8771 }
if ($Voice) { Launch 'voice reactor' (Join-Path $root 'voice\.venv\Scripts\python.exe') '-m voice.server' (Join-Path $root 'voice') 8768 }
if (-not $NoClaude) {
  $mode = if ($Test) { 'test' } else { 'party' }
  Launch 'Claude VJ' (Join-Path $root 'factory\.venv\Scripts\python.exe') "live_server.py --mode $mode" (Join-Path $root 'factory') 8769
}

# visualizer in Chrome (dedicated profile, no background throttling)
$chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
            "$env:LocalAppData\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$url = 'http://localhost:8000/index.html?try=classic&reactor=1'   # the approved show mode, reactor on
if ($chrome) {
  Start-Process -FilePath $chrome -ArgumentList @("--user-data-dir=`"$env:LocalAppData\aeiou-chrome`"", '--new-window',
    '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--no-first-run', '--no-default-browser-check', $url)
} else { Start-Process $url }
Write-Host ''
Write-Host 'Ready. In the visualizer panel all health lights should be green (SPLITTER may take ~20 s to load); press G to start the party.'
Write-Host 'Leave the minimised Python windows open. Run stop_party.bat to shut everything down.'
