Set-Location 'c:\Users\IAGUILERA\Documents\00 Trabajos\GameNxo'
git worktree list
$rows = @()
foreach ($d in '_tmp', '_temp') {
  foreach ($x in Get-ChildItem $d -Directory) {
    $sum = (Get-ChildItem $x.FullName -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
    $rows += [pscustomobject]@{ dir = "$d\$($x.Name)"; mb = [math]::Round($sum / 1MB); fecha = $x.LastWriteTime.ToString('yyyy-MM-dd') }
  }
}
$rows | Sort-Object mb -Descending | Select-Object -First 30 | Format-Table -AutoSize | Out-String -Width 120
$loose = (Get-ChildItem _temp -File | Measure-Object Length -Sum).Sum
"sueltos _temp MB: " + [math]::Round($loose / 1MB)
"git sigue: " + (git ls-files _temp _tmp | Measure-Object).Count
