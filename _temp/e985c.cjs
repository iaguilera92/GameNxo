const rm = require('../_temp/rmblock.cjs');
const edit = require('../_temp/rep.cjs');
rm('src/fx/powerDemo.ts', '/** VOLTERETA: dos volteretas laterales', 'private execFlip(): Run | null {');
edit('src/fx/powerDemo.ts', [
 [`import { BLINK, FLIP, JUMP, LIGHTNING, SLOWMO, SHADOW, SKATE, flipPose, skateEase, skateLean } from '../logic/DefensiveMoves';`, `import { BLINK, JUMP, LIGHTNING, SLOWMO, SHADOW, SKATE, skateEase, skateLean } from '../logic/DefensiveMoves';`],
 [`      case 'flip':
        return this.execFlip();
`, ``]]);
rm('src/fx/defensiveFx.ts', '/** VOLTERETA (caída): ondita blanca y polvo. */', 'export function flipLand(');
rm('src/ui/icons.ts', '/** Icono del poder VOLTERETA', 'export function drawFlipIcon(');
edit('src/ui/icons.ts', [[`  else if (id === 'flip') drawFlipIcon(g, R);
`, ``]]);
rm('src/logic/DefensiveMoves.ts', ' * Pose de la VOLTERETA en el instante', 'export function flipPose(');
rm('src/logic/DefensiveMoves.ts', 'export const FLIP = {', 'export const FLIP = {');
edit('src/logic/DefensiveMoves.ts', [
 [`// Movimientos de los DEFENSIVOS VOLTERETA y PATINAJE`, `// Movimientos del DEFENSIVO PATINAJE (cambio 985: la VOLTERETA se quitó)`],
 [`//   VOLTERETA  2 volteretas laterales en arco, con un toque de suelo (polvo) entre las dos; cae agachado y devuelve con un revés.
`, ``],
 [`/** Lado (-1 / +1) hacia el que se mueve en pantalla (y de cancha): el sentido de las volteretas.`, `/** Lado (-1 / +1) hacia el que se mueve en pantalla (y de cancha): hacia dónde se inclina al patinar.`]]);
edit('src/domain/defensivePowers.ts', [[`export type DefensivePower = 'dash' | 'blink' | 'shadow' | 'jump' | 'flip' | 'skate'`, `export type DefensivePower = 'dash' | 'blink' | 'shadow' | 'jump' | 'skate'`]]);
edit('src/domain/shopCatalog.ts', [[`  { id: 'defensive:flip', kind: 'defensive', name: 'Voltereta', price: 50, clp: 1490, minLevel: 1, available: true },
`, ``]]);
edit('src/domain/shopBlurbs.ts', [[`  flip: 'Volteretas laterales',
`, ``]]);
edit('src/ai/botKit.ts', [[`const BOT_DEFENSIVES: DefensivePower[] = ['dash', 'blink', 'shadow', 'jump', 'flip', 'skate'];`, `const BOT_DEFENSIVES: DefensivePower[] = ['dash', 'blink', 'shadow', 'jump', 'skate']; // (cambio 985) sin VOLTERETA`],
 [`SOMBRA, SUPERSALTO, VOLTERETA y PATINAJE con MatchScene.botFly`, `SOMBRA, SUPERSALTO y PATINAJE con MatchScene.botFly`]]);
edit('src/ui/buttonArt.ts', [[`'jump', 'flip', 'skate',`, `'jump', 'skate',`]]);
edit('tools/test-ranked.mjs', [[`['dash', 'blink', 'shadow', 'jump', 'flip', 'skate']`, `['dash', 'blink', 'shadow', 'jump', 'skate']`]]);
