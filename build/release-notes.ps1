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
  - promote-notes.yml: the title of that pull request (-Mode title), a Conventional Commit of type
    chore so it stays out of the changelog: GitHub copies the title into the merge commit.

.EXAMPLE
  ./build/release-notes.ps1 -Range 'origin/main..HEAD' -Mode test -RepoUrl https://github.com/NavesDev/clickly
#>
param(
  [Parameter(Mandatory)] [string] $Range,
  [ValidateSet('test', 'promote', 'title')] [string] $Mode = 'test',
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

# The version release-please will pick when this range reaches main.
$feats = @($commits | Where-Object Type -eq 'feat').Count
$fixes = @($commits | Where-Object Type -eq 'fix').Count
$next = ''
if ($StableVersion -and ($feats -or $fixes)) {
  $v = [version]$StableVersion
  $next = if ($commits | Where-Object Breaking) { "$($v.Major + 1).0.0" }
    elseif ($feats) { "$($v.Major).$($v.Minor + 1).0" }
    else { "$($v.Major).$($v.Minor).$($v.Build + 1)" }
}

if ($Mode -eq 'title') {
  if ($next) { "chore: promote test to main for v$next" } else { 'chore: promote test to main' }
  return
}

$out = [System.Collections.Generic.List[string]]::new()

if ($Mode -eq 'test') {
  $head = $commits | Select-Object -Last 1
  $what = if ($StableVersion) { "since Clickly $StableVersion" } else { 'since the last stable release' }
  if ($head) { $out.Add("Latest change: **$($head.Subject)**"); $out.Add('') }
  $out.Add("Everything in this test build $what" + $(if ($commits.Count) { ':' } else { ': nothing yet.' }))
  $out.Add('')
} else {
  # Same sections as .github/pull_request_template.md.
  $counts = @()
  if ($feats) { $counts += "$feats new feature$(if ($feats -ne 1) { 's' })" }
  if ($fixes) { $counts += "$fixes fix$(if ($fixes -ne 1) { 'es' })" }
  $out.Add('## Summary')
  $out.Add('')
  if ($next) {
    $out.Add("Promotes ``test`` to ``main``. Merging ships **Clickly $next** with $($counts -join ' and ').")
  } else {
    $out.Add('Promotes `test` to `main`. Nothing here is a `feat` or `fix`, so merging doesn''t ship a release.')
  }
  $out.Add('')
  $out.Add('## Changes')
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
  $build = if ($Sha) { " built from ``$($Sha.Substring(0, 7))``" } else { '' }
  $releases = if ($RepoUrl) { "[Clickly Test pre-release]($RepoUrl/releases)" } else { 'Clickly Test pre-release' }
  $out.Add('## How to test')
  $out.Add('')
  $out.Add("1. Install the newest $releases$build, or let an installed Clickly Test update itself.")
  $out.Add('2. Try each change above.')
  $out.Add('')
  $out.Add('## Checklist')
  $out.Add('')
  $out.Add('- [ ] Every change was tried in Clickly Test')
  $out.Add('- [ ] Merge with **Create a merge commit** (the only option on `main`): release-please turns each commit into a line of the release notes, and `test` then fast-forwards to `main`')
  $out.Add('')
  $out.Add('<!-- Written by .github/workflows/promote-notes.yml from the commits on test. -->')
}

$out -join "`n"
