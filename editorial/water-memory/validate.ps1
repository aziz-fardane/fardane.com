param(
  [string]$DataFile = (Join-Path $PSScriptRoot '../../_data/water_memory.yml')
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $DataFile)) { throw "data file missing: $DataFile" }

$text = [IO.File]::ReadAllText($DataFile, [Text.Encoding]::UTF8)

# رموز ممنوعة قد تتسرب من قوالب قديمة أو أدوات خارجية.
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
foreach ($placeholder in @('TODO', 'TBD', 'lorem ipsum', 'EXAMPLE-ID')) {
  if ($text -match [regex]::Escape($placeholder)) { throw "placeholder token found: $placeholder" }
}

function Get-Section([string]$name, [string]$nextName) {
  $pattern = '(?ms)^' + [regex]::Escape($name) + ':\s*\r?\n(.*?)(?=^' + [regex]::Escape($nextName) + ':|\z)'
  $m = [regex]::Match($text, $pattern)
  if (-not $m.Success) { throw "missing section: $name" }
  return $m.Groups[1].Value
}

function Get-SectionIds([string]$section) {
  $ids = @()
  foreach ($m in [regex]::Matches($section, '(?m)^  - id:\s*(.+?)\s*$')) {
    $ids += $m.Groups[1].Value.Trim().Trim('"').Trim("'")
  }
  return $ids
}

function Get-Field([string]$block, [string]$indent, [string]$key) {
  $pattern = '(?m)^' + [regex]::Escape($indent + $key) + ':\s*(.*?)\s*$'
  $m = [regex]::Match($block, $pattern)
  if (-not $m.Success) { return $null }
  return $m.Groups[1].Value.Trim().Trim('"').Trim("'")
}

if ($text -notmatch '(?m)^meta:\s*$') { throw 'missing meta block' }
if ([string]::IsNullOrWhiteSpace((Get-Field (Get-Section 'meta' 'eras') '  ' 'timezone'))) { throw 'meta.timezone missing' }

$eras    = Get-SectionIds (Get-Section 'eras' 'regions')
$regions = Get-SectionIds (Get-Section 'regions' 'domains')
$domains = Get-SectionIds (Get-Section 'domains' 'events')
if (-not $eras.Count)    { throw 'no eras defined' }
if (-not $regions.Count) { throw 'no regions defined' }
if (-not $domains.Count) { throw 'no domains defined' }

$eventsMatch = [regex]::Match($text, '(?ms)^events:\s*\r?\n(.*)\z')
if (-not $eventsMatch.Success) { throw 'missing events section' }
$parts = [regex]::Split($eventsMatch.Groups[1].Value, '(?m)^  - id:\s*')
if ($parts.Count -lt 2) { throw 'no event entries found' }

$ids = @()
$published = 0
$exact = 0
$yearOnly = 0
$disputed = 0

for ($i = 1; $i -lt $parts.Count; $i++) {
  $block = $parts[$i]
  $id = (($block -split "`n", 2)[0]).Trim().Trim('"').Trim("'")
  if (-not $id) { throw "event $i has empty id" }
  if ($ids -contains $id) { throw "duplicate event id: $id" }
  $ids += $id

  $status    = Get-Field $block '    ' 'status'
  $precision = Get-Field $block '    ' 'precision'

  if ($status -notin @('draft', 'review', 'published')) { throw "event '$id' has invalid status: $status" }
  if ($precision -notin @('exact_day', 'year_only', 'disputed')) { throw "event '$id' has invalid precision: $precision" }

  foreach ($key in @('title', 'summary', 'place', 'era', 'region', 'event_type', 'narrative', 'context')) {
    if ([string]::IsNullOrWhiteSpace((Get-Field $block '    ' $key))) { throw "event '$id' missing required field: $key" }
  }
  if ($block -notmatch '(?m)^    date:\s*$')    { throw "event '$id' missing date block" }
  if ($block -notmatch '(?m)^    review:\s*$')  { throw "event '$id' missing review block" }
  if ($block -notmatch '(?m)^    sources:\s*$') { throw "event '$id' missing sources block" }
  if ($block -notmatch '(?m)^    significance:\s*$') { throw "event '$id' missing significance block" }

  # التاريخ: الحقول والمطابقة بين الدقة والتاريخ الميلادي.
  $dGregorian = Get-Field $block '      ' 'gregorian'
  $dDisplay   = Get-Field $block '      ' 'gregorian_display'
  $dDisplayFr = Get-Field $block '      ' 'gregorian_display_fr'
  $dMonthDay  = Get-Field $block '      ' 'month_day'
  $dYear      = Get-Field $block '      ' 'year'
  $dHijri     = Get-Field $block '      ' 'hijri'
  $dHijriWhy  = Get-Field $block '      ' 'hijri_basis'
  $dPrecision = Get-Field $block '      ' 'precision'
  $dCertainty = Get-Field $block '      ' 'certainty'
  $dNote      = Get-Field $block '      ' 'note'

  foreach ($pair in @(
    @('gregorian', $dGregorian), @('gregorian_display', $dDisplay), @('gregorian_display_fr', $dDisplayFr), @('year', $dYear),
    @('hijri', $dHijri), @('hijri_basis', $dHijriWhy), @('precision', $dPrecision),
    @('certainty', $dCertainty), @('note', $dNote)
  )) {
    if ([string]::IsNullOrWhiteSpace([string]$pair[1])) { throw "event '$id' missing date field: $($pair[0])" }
  }
  if ($dPrecision -ne $precision) { throw "event '$id' precision mismatch: $precision vs $dPrecision" }

  # الفرنسية مطلوبة للفهرسة: يجب أن يظهر اسم الشهر الفرنسي المطابق.
  if ($precision -ne 'year_only') {
    $frMonths = @('janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre')
    $mm = [int]$dGregorian.Substring(5, 2)
    if ($mm -lt 1 -or $mm -gt 12) { throw "event '$id' has invalid month in gregorian: $dGregorian" }
    if ($dDisplayFr -notmatch ('(?i)' + [regex]::Escape($frMonths[$mm - 1]))) {
      throw "event '$id' gregorian_display_fr does not contain French month '$($frMonths[$mm - 1])': $dDisplayFr"
    }
  }

  if ($precision -eq 'exact_day') {
    $exact++
    if ($dGregorian -notmatch '^\d{4}-\d{2}-\d{2}$') { throw "event '$id' exact_day needs YYYY-MM-DD gregorian: $dGregorian" }
    $expectedMd = $dGregorian.Substring(5, 5)
    if ($dMonthDay -ne $expectedMd) { throw "event '$id' month_day '$dMonthDay' does not match gregorian '$dGregorian'" }
    if ($dYear -ne $dGregorian.Substring(0, 4)) { throw "event '$id' year '$dYear' does not match gregorian '$dGregorian'" }
  }
  elseif ($precision -eq 'year_only') {
    $yearOnly++
    if ($dGregorian -notmatch '^\d{4}$') { throw "event '$id' year_only needs YYYY gregorian: $dGregorian" }
    if ($dMonthDay -notin @('', 'null', '~')) { throw "event '$id' year_only must set month_day to null" }
    if ($dYear -ne $dGregorian) { throw "event '$id' year '$dYear' does not match gregorian '$dGregorian'" }
  }
  else {
    $disputed++
    if ($dGregorian -notmatch '^\d{4}-\d{2}-\d{2}$') { throw "event '$id' disputed needs YYYY-MM-DD gregorian: $dGregorian" }
    if ($dMonthDay -and $dMonthDay -ne 'null') {
      if ($dMonthDay -notmatch '^\d{2}-\d{2}$') { throw "event '$id' disputed month_day malformed: $dMonthDay" }
      if ($dMonthDay -ne $dGregorian.Substring(5, 5)) { throw "event '$id' disputed month_day '$dMonthDay' does not match gregorian '$dGregorian'" }
    }
    if ($dNote -notmatch 'لا تُعرض') { throw "event '$id' is disputed but date.note does not state it is excluded from the daily card" }
  }

  # التصنيف: معرّفات موجودة فعلاً.
  $era = Get-Field $block '    ' 'era'
  $region = Get-Field $block '    ' 'region'
  if ($eras -notcontains $era) { throw "event '$id' uses unknown era: $era" }
  if ($regions -notcontains $region) { throw "event '$id' uses unknown region: $region" }

  $domainLine = Get-Field $block '    ' 'domains'
  if ($domainLine -notmatch '^\[(.*)\]$') { throw "event '$id' domains must be an inline list" }
  $eventDomains = @([regex]::Matches($domainLine, '"([^"]+)"') | ForEach-Object { $_.Groups[1].Value })
  if (-not $eventDomains.Count) { throw "event '$id' has no domains" }
  foreach ($d in $eventDomains) {
    if ($domains -notcontains $d) { throw "event '$id' uses unknown domain: $d" }
  }

  # المراجعة: لا نشر بدون اعتماد.
  $reviewStatus = $null
  $reviewBlock = [regex]::Match($block, '(?ms)^    review:\s*\r?\n(.*?)(?=^    \S)')
  if ($reviewBlock.Success) { $reviewStatus = Get-Field $reviewBlock.Groups[1].Value '      ' 'status' }
  if ($reviewStatus -notin @('pending', 'approved', 'rejected')) { throw "event '$id' has invalid review.status: $reviewStatus" }
  if ($status -eq 'published') {
    $published++
    if ($reviewStatus -ne 'approved') { throw "event '$id' is published without approved review" }
    if ([string]::IsNullOrWhiteSpace((Get-Field $reviewBlock.Groups[1].Value '      ' 'reviewer'))) { throw "event '$id' has no reviewer" }
    if ([string]::IsNullOrWhiteSpace((Get-Field $reviewBlock.Groups[1].Value '      ' 'reviewed_at'))) { throw "event '$id' has no review date" }
  }

  # المصادر: معرّفات فريدة، روابط https، وموضع استشهاد.
  $sourceParts = [regex]::Split($block, '(?m)^      - id:\s*')
  $sourceIds = @()
  $sourceCount = 0
  for ($s = 1; $s -lt $sourceParts.Count; $s++) {
    $src = $sourceParts[$s]
    $sid = (($src -split "`n", 2)[0]).Trim().Trim('"').Trim("'")
    if (-not $sid) { throw "event '$id' has a source with empty id" }
    if ($sourceIds -contains $sid) { throw "event '$id' has duplicate source id: $sid" }
    $sourceIds += $sid
    $sourceCount++
    foreach ($key in @('type', 'title', 'url', 'locator')) {
      if ([string]::IsNullOrWhiteSpace((Get-Field $src '        ' $key))) { throw "event '$id' source '$sid' missing $key" }
    }
    $url = Get-Field $src '        ' 'url'
    if ($url -notmatch '^https://') { throw "event '$id' source '$sid' url must use https" }
  }
  if ($status -eq 'published' -and $sourceCount -lt 2) { throw "event '$id' is published with fewer than two sources" }

  # الاقتباس: لا يُنسب إلى مصدر غير موجود.
  if ($block -match '(?m)^    quote:\s*$') {
    $quoteBlock = [regex]::Match($block, '(?ms)^    quote:\s*\r?\n(.*?)(?=^    \S)')
    $qText = Get-Field $quoteBlock.Groups[1].Value '      ' 'text'
    $qSource = Get-Field $quoteBlock.Groups[1].Value '      ' 'source_id'
    if ([string]::IsNullOrWhiteSpace($qText)) { throw "event '$id' quote has no text" }
    if ([string]::IsNullOrWhiteSpace($qSource)) { throw "event '$id' quote has no source_id" }
    if ($sourceIds -notcontains $qSource) { throw "event '$id' quote points to unknown source: $qSource" }
  }

  # الأهمية والروابط.
  if ($status -eq 'published') {
    $sigCount = [regex]::Matches($block, '(?m)^      - "\S').Count
    if ($sigCount -lt 3) { throw "event '$id' has fewer than three significance points" }
  }
  if ($block -match '(?m)^    related:\s*$') {
    $relatedBlock = [regex]::Match($block, '(?ms)^    related:\s*\r?\n(.*?)(?=\z)')
    $relatedBody = $relatedBlock.Groups[1].Value
    $labels = [regex]::Matches($relatedBody, '(?m)^      - label:\s*\S').Count
    $urls   = [regex]::Matches($relatedBody, '(?m)^        url:\s*\S').Count
    if ($labels -ne $urls) { throw "event '$id' related links have mismatched label/url counts" }
  }
}

if ($published -lt 1) { throw 'no published events' }

$uniqueDays = @(
  [regex]::Matches($text, '(?m)^      month_day:\s*"?(\d{2}-\d{2})"?\s*$') |
    ForEach-Object { $_.Groups[1].Value } |
    Sort-Object -Unique
).Count

Write-Output "OK events=$($ids.Count) published=$published exact_day=$exact year_only=$yearOnly disputed=$disputed unique_month_days=$uniqueDays"
