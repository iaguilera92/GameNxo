const edit = require('../_temp/rep.cjs');
edit('src/scenes/match/powers/InfernoCtl.ts', [
[`infernoDashStep(e: number, a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, sprites: Phaser.GameObjects.Sprite[], st: { sound: boolean; flashed?: boolean }, el: InfernoElement = 'fire') {`,
 `infernoDashStep(e: number, a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, sprites: Phaser.GameObjects.Sprite[], st: { sound: boolean; flashed?: boolean; b0?: { x: number; y: number } }, el: InfernoElement = 'fire') {`],
[`    const u = Math.min(1, (e - D.fromMs) / (D.toMs - D.fromMs - 120));
    a.x = from.x + (to.x - from.x) * u;
    a.y = from.y + (to.y - from.y) * u;
    this.m.renderActors();
    if (plain) return;`, `    const u = Math.min(1, (e - D.fromMs) / (D.toMs - D.fromMs - 120));
    if (plain) {
      // (cambio 984, usuario: "que no haga ese avance, que se quede quieto y le pegue") ULTI DEFAULT: el personaje queda en su sitio y es la
      // PELOTA (congelada) la que llega a él, con el mismo recorrido: queda igual de cerca de la raqueta que antes al llegar él
      const s = this.m.ball.s;
      st.b0 ??= { x: s.x, y: s.y };
      s.x = st.b0.x + (from.x - to.x) * u;
      s.y = st.b0.y + (from.y - to.y) * u;
      this.m.ball.render(0);
      a.x = from.x;
      a.y = from.y;
      this.m.renderActors();
      return;
    }
    a.x = from.x + (to.x - from.x) * u;
    a.y = from.y + (to.y - from.y) * u;
    this.m.renderActors();`],
[`      onHit: () => this.infernoImpact(c),
    });`, `      onHit: () => this.infernoImpact(el === 'default' ? from : c), // (cambio 984) DEFAULT: golpea desde donde está
    });`],
[`      onHit: () => {
        bt.x = to.x;
        bt.y = to.y;
        if (this.m.net2) this.m.netPlaceRemote(bt, to.x, to.y);
        else {
          if (this.m.netRemote) this.m.netRemote = { ...this.m.netRemote, x: to.x, y: to.y };
          this.m.netAnchor(to.x, to.y);
        }`, `      onHit: () => {
        const at = el === 'default' ? from : to; // (cambio 984) DEFAULT: no avanzó
        bt.x = at.x;
        bt.y = at.y;
        if (this.m.net2) this.m.netPlaceRemote(bt, at.x, at.y);
        else {
          if (this.m.netRemote) this.m.netRemote = { ...this.m.netRemote, x: at.x, y: at.y };
          this.m.netAnchor(at.x, at.y);
        }`]]);
edit('src/scenes/match/powers/UltiCtl.ts', [
[`      onHit: () => {
        a.x = to.x;
        a.y = to.y;`, `      onHit: () => {
        const at = el === 'default' ? from : to; // (cambio 984) ULTI DEFAULT: no avanza (la pelota llegó a él)
        a.x = at.x;
        a.y = at.y;`],
[`      onHit: () => {
        bt.x = to.x;
        bt.y = to.y;`, `      onHit: () => {
        const at = el === 'default' ? from : to; // (cambio 984) ULTI DEFAULT: no avanza (la pelota llegó a él)
        bt.x = at.x;
        bt.y = at.y;`]]);
