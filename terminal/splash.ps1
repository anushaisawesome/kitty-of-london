# Welcome splash for new terminal tabs, for PowerShell. Called from $PROFILE.
# See splash.zsh for what it does and when it stays quiet.
$kitty = Join-Path $HOME '.config'
$isScript = [Environment]::GetCommandLineArgs() | Select-Object -Skip 1 | Where-Object { $_ -match '^[-/](c|command|f|file|e|ec|enc|encodedcommand|noni|noninteractive)$' -or $_ -match '\.ps1$' }
$stays = [Environment]::GetCommandLineArgs() -match '^[-/]noe'
if (-not $env:SPLASH_SEEN -and (-not $isScript -or $stays) -and $Host.Name -eq 'ConsoleHost' -and
    -not [Console]::IsInputRedirected -and -not [Console]::IsOutputRedirected -and
    (Test-Path "$kitty/cmux/splash-on") -and (Test-Path "$kitty/cmux/splash/splash.mjs") -and
    (Get-Command node -ErrorAction SilentlyContinue)) {
  $env:SPLASH_SEEN = '1'
  $mode = 'dark'
  if ((Test-Path "$kitty/ghostty/current-skin") -and "$(Get-Content "$kitty/ghostty/current-skin" -TotalCount 1)" -eq 'pastel') { $mode = 'light' }
  $show = @("$kitty/cmux/splash/splash.mjs", $mode)
  $pick = "$(Get-Content "$kitty/cmux/splash-on" -TotalCount 1)"
  if ($pick -and (Test-Path "$kitty/cmux/splash/scenes/$pick.gz")) { $show += $pick }
  $typed = "$kitty/cmux/.splash-typed.$PID"
  # Something already typed in: leave it for the prompt.
  if (-not [Console]::KeyAvailable) {
    $env:SPLASH_TYPED = $typed
    node @show 2>$null
    $env:SPLASH_TYPED = $null
  }
  if (Test-Path $typed) {
    $run = Get-Content $typed -Raw
    Remove-Item $typed -Force
    # A whole command typed in the meantime runs now.
    if ($run -match '[\r\n]$') { $run = $run.Trim(); Write-Host "PS> $run"; Invoke-Expression $run | Out-Host }
  }
}
