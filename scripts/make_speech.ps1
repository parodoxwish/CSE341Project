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
  # 新增基础识字与基础数数课程离线英文朗读
  'lit-yes-no' = 'Look at the picture. Is this an apple?'
  'lit-word' = 'Which picture matches the word cat?'
  'lit-ball' = 'Look at the picture. Is this a school bag?'
  'num-count' = 'How many stars do you see? Choose the matching number.'
  'num-yes-no' = 'Count the stars. Are there three stars here?'
  'num-order' = 'Put the numbers in order from one to three.'
}
foreach ($key in $phrases.Keys) {
  $speaker.SetOutputToWaveFile((Join-Path $audioDir ($key + '.wav')))
  $speaker.Speak($phrases[$key])
  $speaker.SetOutputToNull()
}
$speaker.Dispose()
Write-Output "Created $($phrases.Count) offline English narration files using the installed Windows voice."
