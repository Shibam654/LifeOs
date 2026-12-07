<#
.SYNOPSIS
  Synthesizes chapter narration audio (.wav) offline using Windows SAPI (`Microsoft Zira Desktop` fallback `Microsoft David Desktop`).
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/generate-narration-wav.ps1
#>
param(
  [string]$OutDir = "qa-output\narration"
)

Add-Type -AssemblyName System.Speech
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices = $synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }
if ($voices -contains "Microsoft Zira Desktop") {
  $synth.SelectVoice("Microsoft Zira Desktop")
}
$synth.Rate = 0

$chapters = @{
  "01_intro" = "Welcome to LifeOS version 2.4.0, a complete beginner's guide to organizing your work, study, notes, and daily schedule inside one offline-first Windows desktop application."
  "02_interface" = "When you open LifeOS, Home serves as your daily command center with your priority task, focus timer, upcoming events, and quick add shortcut Control Shift Space."
  "03_notes" = "Inside Notes, you can filter pages and blocks, pin favorites, organize nested sub-pages, jump with breadcrumbs, and connect notes automatically using backlinks."
  "04_blocks" = "The block editor supports sixteen block types. Type forward slash or markdown shortcuts like hashtag space or dash space, format with Control B, and reorder blocks by dragging."
  "05_databases" = "Workspace Databases turn structured properties into Table, Board, List, Calendar, and Gallery views, and sync live tasks, projects, planner events, and student assignments."
  "06_projects_planner_student" = "Projects coordinates goals and habits alongside tasks, Planner organizes your daily time blocks, and Student Center calculates weighted GPA and logs attendance."
  "07_ai_settings_workflow" = "Core workflows work completely offline. Optional Gemini and ElevenLabs keys are encrypted locally in Profile using Windows safeStorage."
}

foreach ($entry in $chapters.GetEnumerator()) {
  $wavPath = Join-Path $OutDir "$($entry.Key).wav"
  $synth.SetOutputToWaveFile($wavPath)
  $synth.Speak($entry.Value)
}

$synth.SetOutputToDefaultAudioDevice()
$synth.Dispose()
Write-Output "Generated $($chapters.Count) narration WAV clips in $OutDir"
