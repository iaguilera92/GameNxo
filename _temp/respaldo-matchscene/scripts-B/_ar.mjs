import { ed, SCENE } from './_bhelp.mjs';
ed(SCENE, [
  ["import { TutorialDirector } from './match/tutorial/TutorialDirector';", "import { TutorialDirector } from './match/tutorial/TutorialDirector';\nimport { UiArbiter } from './match/ui/UiArbiter';"],
  // tipos: fuera los "guardar y restaurar" del realce
  ["  /** (usuario) COMBO del bot / compañero: realce que tenían el que lo usa y la pelota (se devuelve al terminar) */\n  rivalBoost?: { actor: number; ball: number };\n", ''],
  ["    /** Durante la pausa del gesto, jugador y pelota quedan por encima del oscurecido. */\n    depthBoost?: { player: number; ball: number };\n", ''],
  // update: apply() SIEMPRE (también cuando una etapa corta el cuadro)
  [`    const f = this.frameData;
    resetFrame(f, deltaMs);
    for (const [, run] of MATCH_STAGES) if (run(this, f) === 'stop') return;
  }`, `    const f = this.frameData;
    resetFrame(f, deltaMs);
    try {
      for (const [, run] of MATCH_STAGES) if (run(this, f) === 'stop') return;
    } finally {
      this.ui.apply(deltaMs); // (paso 7) el árbitro de interfaz corre en todos los cuadros, también si una etapa cortó el cuadro
    }
  }`],
  ["  readonly tutDirector = new TutorialDirector(this);", "  readonly tutDirector = new TutorialDirector(this);\n  /** (paso 7, match/ui/UiArbiter.ts) quien decide la interfaz: cada fuente pide con set y suelta con release. Hoy (parte A) solo el realce */\n  readonly ui = new UiArbiter({ player: () => this.player, ball: () => this.ball, bot: () => this.bot });"],
  ["    this.tutDirector.onCreate(); // (paso 6, B)", "    this.ui.reset(); // (paso 7) partido nuevo: sin pedidos de interfaz del anterior (actores nuevos)\n    this.tutDirector.onCreate(); // (paso 6, B)"],
  // startComboPause
  [`      pause.depthBoost = { player: this.player.depthBoost ?? 0, ball: this.ball.depthBoost };
      this.player.depthBoost = 6000;
      this.ball.depthBoost = 6000;
`, `      this.ui.set('combo', { playerBoost: 6000, ballBoost: 6000 }); // (paso 7) tú y la pelota sobre el oscurecido (lo suelta clearComboPause)
`],
  [`      pause.rivalBoost = { actor: actor.depthBoost ?? 0, ball: this.ball.depthBoost };
      actor.depthBoost = 6000;
      this.ball.depthBoost = 6000;
`, `      this.ui.set('combo', { boosts: [[actor, 6000]], ballBoost: 6000 }); // (paso 7)
`],
  // clearComboPause
  [`    if (pause?.depthBoost) {
      // (cambio 896) si mientras tanto se apagó el oscurecido del tutorial (o el de TIEMPO LENTO), sin realce
      const keep = !!this.guideDim?.visible || this.slowDimA > 0;
      this.player.depthBoost = keep ? pause.depthBoost.player : 0;
      this.ball.depthBoost = keep ? pause.depthBoost.ball : 0;
    }
`, `    // (paso 7) el realce de la pausa (tuya o del rival) se suelta: queda el que sigan pidiendo otros (oscurecido del tutorial, TIEMPO LENTO…);
    // antes se guardaba y se devolvía (cambio 896: sin realce si ese oscurecido ya se había apagado), ahora sale solo de la regla del máximo
    this.ui.release('combo');
`],
  [`    if (pause?.rivalBoost) {
      pause.actor.depthBoost = pause.rivalBoost.actor;
      this.ball.depthBoost = pause.rivalBoost.ball;
    }
`, ''],
  // tickComboPause
  [`    // (cambio 959, usuario: "con PRECISIÓN no se veía el personaje en el opaco") en cada cuadro de TU pausa del COMBO, tu personaje y la pelota
    // siguen sobre el oscurecido aunque otra parte (guía del tutorial, tiempo lento) les haya quitado el realce
    if (pause.depthBoost) {
      this.player.depthBoost = 6000;
      this.ball.depthBoost = 6000;
    }
`, `    // (cambio 959) tu personaje y la pelota siguen sobre el oscurecido toda la pausa: (paso 7) su pedido 'combo' dura hasta clearComboPause y
    // nadie más puede bajarlo (realce = el más alto)
`],
  // startMeteor
  [`    const playerBoost0 = pl.depthBoost ?? 0;
    const ballBoost0 = this.ball.depthBoost;
    const restorePrep = () => {
      for (const [a, alpha] of alpha0) if (a.ch.active) a.ch.setAlpha(alpha);
      pl.depthBoost = playerBoost0;
      this.ball.depthBoost = ballBoost0;
`, `    const restorePrep = () => {
      for (const [a, alpha] of alpha0) if (a.ch.active) a.ch.setAlpha(alpha);
      this.ui.release('meteor'); // (paso 7)
`],
  [`    for (const [a] of alpha0) a.ch.setAlpha(0.18);
    pl.depthBoost = 6000;
    this.ball.depthBoost = 6000;
`, `    for (const [a] of alpha0) a.ch.setAlpha(0.18);
    this.ui.set('meteor', { playerBoost: 6000, ballBoost: 6000 }); // (paso 7)
`],
  // defDim
  ["  private defDimState: { rect: Phaser.GameObjects.Rectangle; boosts: [Actor, number][]; ball: number } | null = null;", "  private defDimState: { rect: Phaser.GameObjects.Rectangle } | null = null;"],
  [`      const boosts: [Actor, number][] = [this.player, ...rivals].map((a) => [a, a.depthBoost ?? 0]);
      for (const [a] of boosts) a.depthBoost = 6000;
      this.defDimState = { rect, boosts, ball: this.ball.depthBoost };
      this.ball.depthBoost = 6000;
      return;`, `      this.ui.set('defDim', { boosts: [this.player, ...rivals].map((a) => [a, 6000] as const), ballBoost: 6000 }); // (paso 7)
      this.defDimState = { rect };
      return;`],
  [`    this.defDimState = null;
    for (const [a, b] of st.boosts) a.depthBoost = b;
    this.ball.depthBoost = st.ball;
`, `    this.defDimState = null;
    this.ui.release('defDim'); // (paso 7)
`],
  // updateSlowDash
  [`      this.slowDim?.setVisible(false);
      this.player.depthBoost = 0;
      this.ball.depthBoost = 0;
      return;`, `      this.slowDim?.setVisible(false);
      this.ui.release('slow'); // (paso 7)
      return;`],
  [`    this.slowDim.clear().fillStyle(0x02060f, this.slowDimA).fillRect(v.x - 4, v.y - 4, v.width + 8, v.height + 8).setVisible(true);
    this.player.depthBoost = 6000;
    this.ball.depthBoost = 6000;`, `    this.slowDim.clear().fillStyle(0x02060f, this.slowDimA).fillRect(v.x - 4, v.y - 4, v.width + 8, v.height + 8).setVisible(true);
    this.ui.set('slow', { playerBoost: 6000, ballBoost: 6000 }); // (paso 7)`],
  // COMBO del rival online
  [`      boost: { actor: actor.depthBoost ?? 0, ball: this.ball.depthBoost },
    };
    actor.depthBoost = 6000;
    this.ball.depthBoost = 6000;
`, `    };
    this.ui.set('remoteCombo', { boosts: [[actor, 6000]], ballBoost: 6000 }); // (paso 7)
`],
  ["  private remoteComboFx?: { actor: Actor; total: number; dim: Phaser.GameObjects.Rectangle; fx?: ComboPauseFx; boost: { actor: number; ball: number } };", "  private remoteComboFx?: { actor: Actor; total: number; dim: Phaser.GameObjects.Rectangle; fx?: ComboPauseFx };"],
  [`    this.remoteComboFx = undefined;
    r.actor.depthBoost = r.boost.actor;
    this.ball.depthBoost = r.boost.ball;
`, `    this.remoteComboFx = undefined;
    this.ui.release('remoteCombo'); // (paso 7)
`],
]);
const G = 'src/scenes/match/tutorial/GuideDim.ts';
ed(G, [
  [`export class GuideDim {
  constructor(private readonly m: MatchScene) {}`, `export class GuideDim {
  constructor(private readonly m: MatchScene) {}
  /** (paso 7) cada aviso con opaco pide su realce con su propio nombre (pueden estar dos a la vez) */
  private msgSeq = 0;`],
  [`    const dim = this.m.add.graphics().setDepth(5600);
    const paint = () => {
      if (!msg.active || !dim.active) return;
      const v = this.m.cameras.main.worldView;
      dim.clear().fillStyle(0x02060f, 0.6 * msg.alpha).fillRect(v.x - 40, v.y - 40, v.width + 80, v.height + 80);
      this.m.player.depthBoost = 6000;
    };
    paint();`, `    const dim = this.m.add.graphics().setDepth(5600);
    const src = 'guideMsg' + ++this.msgSeq;
    const paint = () => {
      if (!msg.active || !dim.active) return;
      const v = this.m.cameras.main.worldView;
      dim.clear().fillStyle(0x02060f, 0.6 * msg.alpha).fillRect(v.x - 40, v.y - 40, v.width + 80, v.height + 80);
    };
    this.m.ui.set(src, { playerBoost: 6000 }); // (paso 7) tu personaje sobre este opaco mientras exista el aviso (antes se ponía en cada PRE_RENDER)
    paint();`],
  [`      dim.destroy();
      if (!this.m.guideDim?.visible) this.m.player.depthBoost = 0;`, `      dim.destroy();
      this.m.ui.release(src); // (paso 7) queda el realce que pida otro (la instrucción de la guía, si sigue)`],
  [`        // (cambio 896, usuario: "con el brillo del COMBO el personaje queda opaco") en la pausa del COMBO tu personaje y la pelota siguen
        // sobre su oscurecido: no se les quita el realce (lo devuelve clearComboPause)
        if (!this.m.comboPause?.depthBoost) {
          this.m.player.depthBoost = 0;
          this.m.ball.depthBoost = 0;
        }
        this.m.bot.depthBoost = 0;`, `        // (cambio 896 / paso 7) se suelta el realce de la guía: en la pausa del COMBO tu personaje y la pelota siguen sobre su oscurecido
        // porque el COMBO pide el suyo (antes había que no quitárselo a mano)
        this.m.ui.release('guide');`],
  [`      this.m.player.depthBoost = l1MaxHeightPause ? 6000 : 0;
      this.m.ball.depthBoost = l1MaxHeightPause ? 6000 : 0;
      this.m.bot.depthBoost = 0;`, `      this.m.ui.set('guide', { playerBoost: l1MaxHeightPause ? 6000 : 0, ballBoost: l1MaxHeightPause ? 6000 : 0, rivalBoost: 0 }); // (paso 7)`],
  [`    this.m.player.depthBoost = 6000;
    this.m.ball.depthBoost = 6000; // la pelota también se ve (solo su dibujo)
    // (25-11-2026, usuario) cuando SACAS: sin oscurecer el cuadro donde va el saque; el rival se ve al sacar y en la pausa del nivel 2
    const serving = this.m.server === 'player' && (this.m.phase === 'serve' || this.m.phase === 'toss');
    // (25-11-2026, usuario) nivel 2: el rival queda OSCURECIDO (opaco); en el nivel 1 se ve cuando sacas
    this.m.bot.depthBoost = (serving && this.m.guide === 'first') || text === G9_TEXT.special || g9Auto ? 6000 : 0; // (02-12-2026, usuario) nivel 9, P1: en el AUTO se ven los dos`,
   `    // (25-11-2026, usuario) cuando SACAS: sin oscurecer el cuadro donde va el saque; el rival se ve al sacar y en la pausa del nivel 2
    const serving = this.m.server === 'player' && (this.m.phase === 'serve' || this.m.phase === 'toss');
    // (27-11-2026, usuario) nivel 6 (g6Zoom): el rival aturdido y su raqueta en el suelo, por encima del oscuro; la pelota, bajo el oscuro
    const g6z = this.m.tutDirector.l6.g6Zoom();
    // (paso 7) un solo pedido: tu personaje y la pelota (también se ve, solo su dibujo) sobre el oscuro; (25-11-2026, usuario) nivel 2: el rival
    // queda OSCURECIDO (opaco); en el nivel 1 se ve cuando sacas; (02-12-2026, usuario) nivel 9, P1: en el AUTO se ven los dos
    this.m.ui.set('guide', { playerBoost: 6000, ballBoost: g6z ? 0 : 6000, rivalBoost: g6z || (serving && this.m.guide === 'first') || text === G9_TEXT.special || g9Auto ? 6000 : 0 });`],
  [`    if (this.m.tutDirector.l6.g6Zoom()) {
      // (27-11-2026, usuario) nivel 6: el rival aturdido y su raqueta en el suelo, por encima del oscuro; la pelota, bajo el oscuro
      this.m.bot.depthBoost = 6000;
      this.m.ball.depthBoost = 0;
      const r = this.m.bot.racket;`, `    if (g6z) {
      // (27-11-2026, usuario) nivel 6: su raqueta en el suelo, por encima del oscuro (su realce y el de la pelota, en el pedido de arriba)
      const r = this.m.bot.racket;`],
  [" * ESCRIBE COMPARTIDO: m.guideDim, la profundidad del jugador (depthBoost), la visibilidad y la profundidad de los controles y botones.", " * ESCRIBE COMPARTIDO: m.guideDim, la visibilidad y la profundidad de los controles y botones. El realce (jugador, pelota, rival) lo pide al\n *      árbitro de interfaz (m.ui.set('guide' / 'guideMsg…'), release al apagarse)."],
]);
