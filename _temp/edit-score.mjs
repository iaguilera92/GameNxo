import { readFileSync, writeFileSync } from 'node:fs';
const root = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
function edit(file, pairs) {
  const p = root + file;
  let s = readFileSync(p, 'utf8');
  const crlf = s.includes('\r\n');
  s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: ${n} coincidencias de\n${a.slice(0, 120)}`);
    s = s.replace(a, () => b);
  }
  writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
  console.log('ok', file);
}
edit('logic/Score.ts', [
  [`/** Marcador: puntos 15/30/40/juego con ventaja simplificada (o punto de oro). */
export class Score {`, `/** (08-12-2026, usuario) TIEBREAK de los mapas de EVENTOS: a \`points\` puntos con \`winBy\` de diferencia (domain/eventosConfig.ts) */
export interface TiebreakRule {
  points: number;
  winBy: number;
}

/** Marcador: puntos 15/30/40/juego con ventaja simplificada (o punto de oro). Con \`tiebreak\`, un solo juego a N puntos. */
export class Score {`],
  [`    readonly alternateServeEachPoint = false,
  ) {}`, `    readonly alternateServeEachPoint = false,
    /** tiebreak: puntos simples (shortMatch) a N con diferencia; saque 1 punto y luego de 2 en 2 */
    readonly tiebreak: TiebreakRule | null = null,
  ) {}`],
  [`    if (this.shortMatch && this.alternateServeEachPoint)`, `    if (this.tiebreak) return ((this.serverOffset + Math.floor((this.points[0] + this.points[1] + 1) / 2)) % 2) as Side;
    if (this.shortMatch && this.alternateServeEachPoint)`],
  [`    if (this.shortMatch) {
      this.points[w]++;
      return { gameWinner: null, matchWinner: this.points[w] >= 4 ? w : null };
    }`, `    if (this.shortMatch) {
      this.points[w]++;
      const tb = this.tiebreak;
      const won = tb ? this.points[w] >= tb.points && this.points[w] - this.points[1 - w] >= tb.winBy : this.points[w] >= 4;
      return { gameWinner: null, matchWinner: won ? w : null };
    }`],
  [`  /** Texto especial: "Iguales" / "Ventaja" / "Punto de oro". */`, `  /** Partido corto / tiebreak: ¿el próximo punto puede cerrar el partido? */
  shortMatchPoint(): boolean {
    const tb = this.tiebreak;
    if (!tb) return this.points.some((p) => p === 3);
    return ([0, 1] as const).some((w) => this.points[w] + 1 >= tb.points && this.points[w] + 1 - this.points[1 - w] >= tb.winBy);
  }

  /** Texto especial: "Iguales" / "Ventaja" / "Punto de oro". */`],
]);
edit('ui/ScoreBoard.ts', [
  [`  shortMatch?: boolean;
}`, `  shortMatch?: boolean;
  /** (08-12-2026) tiebreak de EVENTOS: a cuántos puntos */
  tiebreakTo?: number;
}`],
  [`this.gameLabel = s.shortMatch ? 'A 4 PUNTOS'`, `this.gameLabel = s.tiebreakTo ? \`TIEBREAK A \${s.tiebreakTo}\` : s.shortMatch ? 'A 4 PUNTOS'`],
]);
