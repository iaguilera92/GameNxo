import { readFileSync, writeFileSync } from 'node:fs';
const root = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
const anchor = "import { isDevMode } from '../domain/devMode';";
for (const [f, line] of [
  ['scenes/MenuScene.ts', "import { EVENTOS } from '../domain/eventosConfig';"],
  ['scenes/MatchmakingScene.ts', "import { eventoMap, type EventoMapId } from '../domain/eventosConfig';"],
]) {
  const p = root + f;
  let s = readFileSync(p, 'utf8');
  if (s.includes(line)) continue;
  if (s.split(anchor).length !== 2) throw new Error(f);
  s = s.replace(anchor, anchor + (s.includes('\r\n') ? '\r\n' : '\n') + line);
  writeFileSync(p, s);
  console.log('ok', f);
}
