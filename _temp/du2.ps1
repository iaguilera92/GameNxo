Set-Location 'c:\Users\IAGUILERA\Documents\00 Trabajos\GameNxo'
$targets = Get-ChildItem _tmp, _temp -Directory | Where-Object { $_.Name -like 'backup-pre-*' -or $_.Name -like 'wt-*' }
$total = 0
foreach ($x in $targets) {
  $sum = (Get-ChildItem $x.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
  $total += $sum
  $rel = $x.FullName.Substring((Get-Location).Path.Length + 1)
  $tracked = (git ls-files -- $rel | Measure-Object).Count
  "{0,-50} {1,6} MB  git:{2}" -f $rel, [math]::Round($sum / 1MB), $tracked
}
"TOTAL MB: " + [math]::Round($total / 1MB)
"--- rama feat/movimiento-jugador: commits que no estan en main"
git log --oneline main..feat/movimiento-jugador | Select-Object -First 10
"--- cambios sin commitear en el worktree"
git -C _tmp/wt-movimiento status --short | Select-Object -First 10
"--- todo _temp + _tmp MB"
$all = (Get-ChildItem _tmp, _temp -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
[math]::Round($all / 1MB)
