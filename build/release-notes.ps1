<#
.SYNOPSIS
  Writes Markdown release notes from the Conventional Commits in a git range.

.DESCRIPTION
  Used by the workflows so every release says what it changes, not just its last commit:
  - test-release.yml: the notes of a Clickly Test pre-release (-Mode test).
  - promote-notes.yml: the body of the test -> main pull request (-Mode promote), so the
    reviewer sees what the stable release will contain. The stable notes themselves come from
    release-please, which reads the same commits once the pull request is merged with a merge
    commit.

.EXAMPLE
  ./build/release-notes.ps1 -Range 'origin/main..HEAD' -Mode test -RepoUrl https://github.com/NavesDev/clickly
#>
param(
  [Parameter(Mandatory)] [string] $Range,
  [ValidateSet('test', 'promote')] [string] $Mode = 'test',
  [string] $RepoUrl = '',
  [string] $Sha = '',
  [string] $StableVersion = ''
)
$ErrorActionPreference = 'Stop'

$sections = [ordered]@{
  feat = 'New'
  fix  = 'Fixes'
  perf = 'Performance'
  docs = 'Documentation'
}
# Types that don't change the app for users; they're counted, not listed.
$internal = 'build', 'ci', 'chore', 'refactor', 'style', 'test', 'revert'

$log = git log $Range --no-merges --reverse --format='%H%x1f%s%x1f%b%x1e'
if ($LASTEXITCODE -ne 0) { throw "git log $Range failed" }

$commits = @()
foreach ($entry in (($log -join "`n") -split [char]0x1e)) {
  $entry = $entry.Trim()
  if (-not $entry) { continue }
  $hash, $subject, $body = $entry -split [char]0x1f
  if ($subject -match '^chore: release ') { continue }   # release-please's own commits
  $m = [regex]::Match($subject, '^(?<type>\w+)(\((?<scope>[^)]+)\))?(?<bang>!)?:\s*(?<desc>.+)$')
  $commits += [pscustomobject]@{
    Hash     = $hash
    Subject  = $subject
    Type     = if ($m.Success) { $m.Groups['type'].Value.ToLower() } else { 'other' }
    Desc     = if ($m.Success) { $m.Groups['desc'].Value } else { $subject }
    Breaking = $m.Success -and ($m.Groups['bang'].Success -or $body -match 'BREAKING[ -]CHANGE:')
  }
}

function Format-Line($c) {
  $text = $c.Desc.Substring(0, 1).ToUpper() + $c.Desc.Substring(1)
  if ($c.Breaking) { $text = "**Breaking:** $text" }
  $short = $c.Hash.Substring(0, 7)
  $ref = if ($RepoUrl) { "[$short]($RepoUrl/commit/$($c.Hash))" } else { $short }
  "- $text ($ref)"
}

$out = [System.Collections.Generic.List[string]]::new()

if ($Mode -eq 'test') {
  $head = $commits | Select-Object -Last 1
  $what = if ($StableVersion) { "since Clickly $StableVersion" } else { 'since the last stable release' }
  if ($head) { $out.Add("Latest change: **$($head.Subject)**"); $out.Add('') }
  $out.Add("Everything in this test build $what" + $(if ($commits.Count) { ':' } else { ': nothing yet.' }))
  $out.Add('')
} else {
  $out.Add("Promotes the ``test`` branch to ``main``. Merging this ships a stable release with these changes.")
  $out.Add('')
  $out.Add('> Merge with **Create a merge commit**, not squash: release-please reads every commit below to write the release notes, and `test` then fast-forwards to `main`.')
  $out.Add('')
}

$seen = @{}
foreach ($type in $sections.Keys) {
  $items = $commits | Where-Object { $_.Type -eq $type -and -not $seen.ContainsKey($_.Subject) }
  if (-not $items) { continue }
  $out.Add("### $($sections[$type])")
  foreach ($c in $items) { $seen[$c.Subject] = $true; $out.Add((Format-Line $c)) }
  $out.Add('')
}
$other = @($commits | Where-Object { -not $sections.Contains($_.Type) -and $_.Type -notin $internal })
if ($other) {
  $out.Add('### Other')
  foreach ($c in $other) { $out.Add((Format-Line $c)) }
  $out.Add('')
}
$hidden = @($commits | Where-Object { $_.Type -in $internal }).Count
if ($hidden) {
  $out.Add("Plus $hidden internal change$(if ($hidden -ne 1) { 's' }) (build, CI, tests, refactoring).")
  $out.Add('')
}

if ($Mode -eq 'test') {
  $out.Add('---')
  if ($Sha) { $out.Add("Built from ``$Sha`` on the ``test`` branch.") }
  $out.Add('Installs as **Clickly Test**, next to Clickly, with its own settings, and updates itself from the newest test pre-release.')
  $out.Add('Not approved yet: use it to try changes before they reach a stable release.')
} else {
  $out.Add('<!-- Written by .github/workflows/promote-notes.yml from the commits on test. -->')
}

$out -join "`n"
