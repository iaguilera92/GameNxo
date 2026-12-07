Set-Location 'c:\Users\IAGUILERA\Documents\00 Trabajos\GameNxo'
# los cambios sin commitear del worktree viejo se guardan como parche (pesa poco) antes de quitarlo
git -C _tmp/wt-movimiento diff | Out-File -Encoding utf8 _temp/wt-movimiento-sin-commitear-20261107.patch
"parche KB: " + [math]::Round((Get-Item _temp/wt-movimiento-sin-commitear-20261107.patch).Length / 1KB)
git worktree remove --force _tmp/wt-movimiento
git worktree prune
foreach ($x in Get-ChildItem _tmp -Directory | Where-Object { $_.Name -like 'backup-pre-*' -or $_.Name -like 'wt-*' }) {
  Remove-Item -LiteralPath $x.FullName -Recurse -Force
  "borrado " + $x.Name
}
git worktree list
$all = (Get-ChildItem _tmp, _temp -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
"queda _temp + _tmp MB: " + [math]::Round($all / 1MB)
