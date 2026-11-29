param(
  [string]$DataFile = (Join-Path $PSScriptRoot '../../_data/knowledge_history.yml')
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $DataFile)) { throw "data file missing: $DataFile" }

$text = [IO.File]::ReadAllText($DataFile, [Text.Encoding]::UTF8)

# القيم مركّبة حتى لا يظهر اللفظ الممنوع داخل أداة الفحص نفسها.
$forbidden = @(
  ('#' + 'ff0000'),
  ('data-' + 'demo-motion'),
  ('translate' + '.goog'),
  ('Index' + 'Now'),
  ('no' + 'index'),
  ('?' + 'k=')
)
foreach ($bad in $forbidden) {
  if ($text.Contains($bad)) { throw "forbidden token found in data file: $bad" }
}

$parts = [regex]::Split($text, '(?m)^  - id:\s*')
if ($parts.Count -lt 2) { throw 'no entries found' }

$ids = @()
$published = 0
for ($i = 1; $i -lt $parts.Count; $i++) {
  $block = $parts[$i]
  $idLine = ($block -split "`n", 2)[0].Trim()
  $id = $idLine.Trim('"').Trim("'")
  if (-not $id) { throw "entry $i has empty id" }
  if ($ids -contains $id) { throw "duplicate entry id: $id" }
  $ids += $id

  $checks = @{
    'title'          = '(?m)^    title:\s*\S'
    'summary'        = '(?m)^    summary:\s*\S'
    'circumstances'  = '(?m)^    circumstances:\s*\S'
    'date block'     = '(?m)^    date:\s*$'
    'gregorian'      = '(?m)^      gregorian:\s*\S'
    'month_day'      = '(?m)^      month_day:\s*\S'
    'year'           = '(?m)^      year:\s*\S'
    'hijri'          = '(?m)^      hijri:\s*\S'
    'hijri basis'    = '(?m)^      hijri_basis:\s*\S'
    'calendar'       = '(?m)^      calendar:\s*\S'
    'precision'      = '(?m)^      precision:\s*\S'
    'certainty'      = '(?m)^      certainty:\s*\S'
    'date note'      = '(?m)^      note:\s*\S'
    'review block'   = '(?m)^    review:\s*$'
    'sources block'  = '(?m)^    sources:\s*$'
  }
  foreach ($key in $checks.Keys) {
    if ($block -notmatch $checks[$key]) { throw "entry '$id' missing required field: $key" }
  }

  $isPublished = $block -match '(?m)^    status:\s*"published"\s*$'
  $isApproved  = $block -match '(?m)^      status:\s*"approved"\s*$'
  if ($isPublished) {
    $published++
    if (-not $isApproved) { throw "entry '$id' is published without approved review" }
  }

  $sourceCount = [regex]::Matches($block, '(?m)^      - id:\s*\S').Count
  if ($sourceCount -lt 1) { throw "entry '$id' has no source entries" }

  if ($isPublished) {
    $checkCount = [regex]::Matches($block, '(?m)^        - "\S').Count
    if ($checkCount -lt 3) { throw "entry '$id' has fewer than three review checks" }
    if ($block -notmatch '(?m)^      reviewed_on:\s*\S') { throw "entry '$id' has no review date" }
    if ($block -notmatch '(?m)^      reviewer:\s*\S') { throw "entry '$id' has no reviewer" }
  }
}

Write-Output "OK entries=$($ids.Count) published=$published"
