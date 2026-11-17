# Synthesises the test lines with the offline Windows SAPI voices (David, Zira) into testdata/tts.
# Usage: powershell -ExecutionPolicy Bypass -File tools/make_tts.ps1
Add-Type -AssemblyName System.Speech
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root "testdata\tts"
New-Item -ItemType Directory -Force $out | Out-Null
$j = Get-Content (Join-Path $PSScriptRoot "tts_lines.json") -Raw | ConvertFrom-Json
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$i = 0
foreach ($set in @("theme_lines", "neutral_lines")) {
  foreach ($line in $j.$set) {
    foreach ($v in @("Microsoft David Desktop", "Microsoft Zira Desktop")) {
      $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
      $s.SelectVoice($v); $s.Rate = -1
      $tag = if ($v -like "*David*") { "m" } else { "f" }
      $f = Join-Path $out ("{0}_{1:D2}_{2}.wav" -f $set.Split("_")[0], $i, $tag)
      $s.SetOutputToWaveFile($f, $fmt); $s.Speak($line[0]); $s.Dispose()
    }
    $i++
  }
}
# vowels inside slow single words (SAPI rejects IPA phonemes): A=spa, E=bay, I=see, O=go, U=two
$vow = @{ "A" = "spa. ma. ha."; "E" = "bay. may. hey."; "I" = "see. me. he."; "O" = "go. mow. hoe."; "U" = "two. moo. who." }
foreach ($k in $vow.Keys) {
  foreach ($v in @("Microsoft David Desktop", "Microsoft Zira Desktop")) {
    $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $s.SelectVoice($v); $s.Rate = -8
    $tag = if ($v -like "*David*") { "m" } else { "f" }
    $s.SetOutputToWaveFile((Join-Path $out ("vowel_{0}_{1}.wav" -f $k, $tag)), $fmt); $s.Speak($vow[$k]); $s.Dispose()
  }
}
"done"
