const edit = require('../_temp/rep.cjs');
edit('src/ui/guideFocus.ts', [
[`textSize?: number; textColor?: string } = {}) {`, `textSize?: number; textColor?: string; handAt?: { x: number; y: number } } = {}) {`],
[`  const hx = Math.min(width - 110, right - Math.min(40, (right - left) * 0.2));
  const hy = bottom - Math.min(26, (bottom - top) * 0.25);`, `  // (cambio 984) \`handAt\`: la punta en ese punto (p. ej. el título ZONA de su tarjeta, no la fila de abajo)
  const hx = opts.handAt?.x ?? Math.min(width - 110, right - Math.min(40, (right - left) * 0.2));
  const hy = opts.handAt?.y ?? bottom - Math.min(26, (bottom - top) * 0.25);`]]);
edit('src/scenes/CustomizeScene.ts', [
[`      title.setScale(Math.min(1, (tw - 44) / title.width));
      // (21-11-2026, usuario) la ZONA es POR PERSONAJE`, `      title.setScale(Math.min(1, (tw - 44) / title.width));
      this.zoneTitleAt = { x: tx + title.displayWidth * 0.6, y: top + 18 + title.displayHeight * 0.6 }; // (cambio 984) la mano del nivel 8 apunta aquí
      // (21-11-2026, usuario) la ZONA es POR PERSONAJE`],
[`    if (target) this.guideOverlay = guideFocus(this, target, equipped ? 'VUELVE AL MENÚ' : tap, { textDy: equipped ? 34 : 0 });
  }`, `    // (cambio 984, usuario) nivel 8: la mano apunta al título ZONA (la esquina de abajo de la tarjeta es la fila de DERRIBAR)
    const handAt = !equipped && this.guideCard === 'zone' ? this.zoneTitleAt : undefined;
    if (target) this.guideOverlay = guideFocus(this, target, equipped ? 'VUELVE AL MENÚ' : tap, { textDy: equipped ? 34 : 0, handAt });
  }
  /** (cambio 984) centro (algo abajo a la derecha) del título ZONA de su tarjeta */
  private zoneTitleAt?: { x: number; y: number };`]]);
