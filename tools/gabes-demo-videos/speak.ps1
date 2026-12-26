# Reads lines aloud with a voice that comes with Windows (offline: nothing is
# sent anywhere) and writes one WAV per line.
#   powershell -File speak.ps1 -Lines lines.json -Voice "Microsoft Zira"
# lines.json: [{ "ssml": "<speak …>", "out": "C:\\…\\1.wav" }, …]
param([Parameter(Mandatory)][string]$Lines, [Parameter(Mandatory)][string]$Voice)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]

# WinRT answers later: this waits for it.
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
function Wait-Op($op, [type]$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $task.Wait(-1) | Out-Null
  $task.Result
}

$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$found = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices |
  Where-Object { $_.DisplayName -eq $Voice } | Select-Object -First 1
if (-not $found) {
  $names = ([Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | ForEach-Object { $_.DisplayName }) -join ', '
  throw "No voice '$Voice' on this computer. It has: $names"
}
$synth.Voice = $found

$items = [System.IO.File]::ReadAllText($Lines, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
foreach ($item in $items) {
  $stream = Wait-Op ($synth.SynthesizeSsmlToStreamAsync($item.ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  $size = [uint32]$stream.Size
  $reader = New-Object Windows.Storage.Streams.DataReader ($stream.GetInputStreamAt(0))
  Wait-Op ($reader.LoadAsync($size)) ([uint32]) | Out-Null
  $bytes = New-Object byte[] $size
  $reader.ReadBytes($bytes)
  [System.IO.File]::WriteAllBytes($item.out, $bytes)
}
