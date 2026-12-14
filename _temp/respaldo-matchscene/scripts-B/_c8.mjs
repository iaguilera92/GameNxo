import { ed, SCENE, DIR } from './_bhelp.mjs';
ed(SCENE, [["  guideUiDim?: Phaser.GameObjects.Graphics;\n  tickGuideUiDim(on: boolean) {", "  tickGuideUiDim(on: boolean) {"],
  ["    // oscurecido parejo como el resto. Los controles se atenúan aparte (el árbitro, 'guide:dim')\n    this.guideUiDim?.setVisible(false);\n", "    // oscurecido parejo como el resto. Los controles se atenúan aparte (el árbitro, 'guide:dim'). (paso 7, C) fuera guideUiDim: ya nadie lo creaba\n"]]);
ed(DIR, [["    this.m.guideUiDim = undefined; // (cambio 885) la escena se reutiliza\n", '']]);
