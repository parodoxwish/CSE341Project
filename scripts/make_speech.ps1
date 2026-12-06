$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$speaker.Rate = -2
$speaker.Volume = 80
$english = $speaker.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'en-*' } | Select-Object -First 1
if ($english) { $speaker.SelectVoice($english.VoiceInfo.Name) }
$taskRoot = Split-Path -Parent $PSScriptRoot
$audioDir = Join-Path $taskRoot 'public\audio'
$phrases = @{
  'wash-object' = 'What do we use to wash our hands?'
  'wash-next' = 'Our hands are wet. What comes next?'
  'brush-object' = 'What do we use to brush our teeth?'
  'brush-next' = 'We have a toothbrush. What comes next?'
  'bag-object' = 'What do we put in our school bag?'
  'bag-next' = 'Our books are in the bag. What comes next?'
  'order' = 'Choose the steps in order. Tap a picture for step one, then step two, and so on.'
}
foreach ($key in $phrases.Keys) {
  $speaker.SetOutputToWaveFile((Join-Path $audioDir ($key + '.wav')))
  $speaker.Speak($phrases[$key])
  $speaker.SetOutputToNull()
}
$speaker.Dispose()
Write-Output 'Created seven offline English narration files using the installed Windows voice.'
