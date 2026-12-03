param(
  [int]$StartPort = 47820,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$RootDir = [System.IO.Path]::GetFullPath($PSScriptRoot)
$NormalizedRoot = $RootDir.TrimEnd('\', '/') + [System.IO.Path]::DirectorySeparatorChar

$MimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.lua'  = 'text/plain; charset=utf-8'
  '.png'  = 'image/png'
  '.webp' = 'image/webp'
  '.gif'  = 'image/gif'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
}

$Listener = $null
$BoundPort = 0
for ($p = $StartPort; $p -le ($StartPort + 10); $p++) {
  $Candidate = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $p)
  try {
    $Candidate.Start()
    $Listener = $Candidate
    $BoundPort = $p
    break
  } catch {
    try { $Candidate.Stop() } catch {}
  }
}

if ($null -eq $Listener) {
  Write-Error "Unable to bind 127.0.0.1 port in range $StartPort..$($StartPort + 10)."
  exit 1
}

function Send-HttpResponse($Stream, [int]$Code, [string]$StatusText, [string]$ContentType, [byte[]]$Body, [bool]$HeadOnly) {
  $Header = "HTTP/1.1 $Code $StatusText`r`nContent-Type: $ContentType`r`nContent-Length: $($Body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
  $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
  if (-not $HeadOnly -and $Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
  $Stream.Flush()
}

$EditorUrl = "http://127.0.0.1:$BoundPort/editor.html"
$TickerUrl = "http://127.0.0.1:$BoundPort/ticker.html"

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  The Bar of Scrolling — Offline Live Sync Server" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  1. OBS Custom Browser Dock URL : $EditorUrl"
Write-Host "  2. OBS Browser Source (1920x80): $TickerUrl"
Write-Host "  (Push Live syncs instantly while this window stays open!)"
Write-Host "  Press Ctrl+C to stop."
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

if (-not $NoBrowser) {
  Start-Process $EditorUrl | Out-Null
}

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    try {
      $Client.ReceiveTimeout = 3000
      $Client.SendTimeout = 5000
      $Stream = $Client.GetStream()
      $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
      $RequestLine = $Reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($RequestLine)) {
        continue
      }

      while ($true) {
        $HeaderLine = $Reader.ReadLine()
        if ([string]::IsNullOrEmpty($HeaderLine)) { break }
      }

      $Parts = $RequestLine -split ' '
      $Method = if ($Parts.Length -ge 1) { $Parts[0].ToUpperInvariant() } else { 'GET' }
      $RawTarget = if ($Parts.Length -ge 2) { $Parts[1] } else { '/' }

      if ($Method -ne 'GET' -and $Method -ne 'HEAD') {
        Send-HttpResponse $Stream 405 'Method Not Allowed' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Method Not Allowed')) ($Method -eq 'HEAD')
        continue
      }

      $PathOnly = ($RawTarget -split '\?')[0]
      $DecodedPath = [System.Uri]::UnescapeDataString($PathOnly).TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($DecodedPath)) {
        $DecodedPath = 'editor.html'
      }

      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $DecodedPath))
      if (-not $FullPath.StartsWith($NormalizedRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-HttpResponse $Stream 403 'Forbidden' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Forbidden')) ($Method -eq 'HEAD')
        continue
      }

      if (-not [System.IO.File]::Exists($FullPath)) {
        Send-HttpResponse $Stream 404 'Not Found' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Not Found')) ($Method -eq 'HEAD')
        continue
      }

      $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
      $Mime = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { 'application/octet-stream' }
      $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
      Send-HttpResponse $Stream 200 'OK' $Mime $Bytes ($Method -eq 'HEAD')
    } catch {
      # Client disconnected or malformed request
    } finally {
      try { $Client.Close() } catch {}
    }
  }
} finally {
  $Listener.Stop()
}
