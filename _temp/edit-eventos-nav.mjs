import { readFileSync, writeFileSync } from 'node:fs';
const root = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
function edit(file, pairs) {
  const p = root + file;
  let s = readFileSync(p, 'utf8');
  const crlf = s.includes('\r\n');
  s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: ${n} coincidencias de\n${a.slice(0, 160)}`);
    s = s.replace(a, () => b);
  }
  writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
  console.log('ok', file);
}

edit('main.ts', [
  [`import { EmoteLoadoutScene } from './scenes/EmoteLoadoutScene';`, `import { EmoteLoadoutScene } from './scenes/EmoteLoadoutScene';
import { EventosScene } from './scenes/EventosScene';`],
  [`MasteryScene, EmoteLoadoutScene],`, `MasteryScene, EmoteLoadoutScene, EventosScene],`],
]);

edit('scenes/MenuScene.ts', [
  [`    zone(NAV.split[1], 1, () => this.toast('Eventos: próximamente'));
  }`, `    zone(NAV.split[1], 1, () => this.openEventos()); // (08-12-2026, usuario) TORNEO = EVENTOS (mapas con dificultades)
  }

  /** (08-12-2026, usuario) EVENTOS: tiebreak contra el bot con dificultades extra (scenes/EventosScene.ts). */
  private openEventos() {
    if (this.rewardsBusy) return;
    if (!isDevMode() && getPlayer().level < EVENTOS.unlockLevel) {
      this.toast(\`EVENTOS se abre en el nivel \${EVENTOS.unlockLevel}\`);
      return;
    }
    uiSound(this, 'tap');
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Eventos'));
  }`],
  [`    tab('EVENTOS', W * (showLeague ? 0.8 : 0.75), 'event', false, () => this.toast('Eventos: próximamente'));`, `    tab('EVENTOS', W * (showLeague ? 0.8 : 0.75), 'event', false, () => this.openEventos());`],
]);

edit('scenes/MatchmakingScene.ts', [
  [`tutorialBet?: boolean; intro2v2?: boolean }) {`, `tutorialBet?: boolean; intro2v2?: boolean; eventos?: EventoMapId }) {
    // (08-12-2026, usuario) EVENTOS: 1v1 contra el bot directo al VS, en el ambiente del mapa (sin búsqueda ni apuesta)
    this.evMap = !data?.mode ? eventoMap(data?.eventos)?.id ?? null : null;`],
  [`    this.skipSearch = !!data?.skipSearch;`, `    this.skipSearch = !!data?.skipSearch || !!this.evMap;`],
  [`  private toMatch = false;`, `  private toMatch = false;
  /** (08-12-2026) mapa de EVENTOS del partido (null = partido normal) */
  private evMap: EventoMapId | null = null;`],
  [`    this.ambiente = prepareMatchMusic(this, this.doubles);`, `    this.ambiente = prepareMatchMusic(this, this.doubles);
    if (this.evMap) this.ambiente = eventoMap(this.evMap)?.ambiente ?? this.ambiente;`],
  [`      : { ...match, rivalSkin: this.rival1Skin(), guide: this.guide });`, `      : { ...match, rivalSkin: this.rival1Skin(), guide: this.guide, ...(this.evMap ? { eventos: this.evMap } : {}) });`],
]);

edit('scenes/MatchScene.ts', [
  [`    this.rivalLevel = data?.rivalLevel ?? (this.evMap ? EVENTOS.rivalLevel : null) ?? rivalLevelFor(getProfile().level);`, `    this.rivalLevel = (this.evMap ? EVENTOS.rivalLevel : null) ?? data?.rivalLevel ?? rivalLevelFor(getProfile().level);`],
]);
