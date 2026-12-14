const edit = require('../_temp/rep.cjs');
edit('src/scenes/MenuScene.ts', [
[`    const newShield = art && this.textures.exists('pase-escudo');
    if (newShield) {
      const sh = this.add.image(ax(A.shieldX), shCy, 'pase-escudo');
      c.add(sh.setScale(shH / sh.height));
    }`, `    const newShield = art && this.textures.exists('pase-escudo');
    let shieldImg: Phaser.GameObjects.Image | undefined;
    if (newShield) {
      const sh = this.add.image(ax(A.shieldX), shCy, 'pase-escudo');
      c.add(sh.setScale(shH / sh.height));
      shieldImg = sh;
    }`],
[`      const veil = this.add.graphics();
      veil.fillStyle(0x1b2338, 0.62).fillRoundedRect(0, 0, w, h, 20);
      c.add(veil);`, `      const veil = this.add.graphics();
      veil.fillStyle(0x1b2338, 0.62).fillRoundedRect(0, 0, w, h, 20);
      // (cambio 984, usuario: "el emblema que sobresale de la card tiene otro opaco") con el escudo nuevo (más alto que la card) el velo va
      // DEBAJO del escudo y el escudo lleva su propio velo del mismo color, con su forma (NV y el nivel, que van encima, quedan igual de opacos)
      if (shieldImg) {
        c.addAt(veil, c.getIndex(shieldImg));
        c.add(this.add.image(shieldImg.x, shieldImg.y, 'pase-escudo').setScale(shieldImg.scaleX, shieldImg.scaleY).setTintFill(0x1b2338).setAlpha(0.62));
      } else c.add(veil);`]]);
