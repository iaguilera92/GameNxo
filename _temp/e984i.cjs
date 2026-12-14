const edit = require('../_temp/rep.cjs');
edit('src/domain/unlocks.ts', [[`  spin: 2, // (02-12-2026, usuario) disponible desde que se enseña (nivel 2), antes 15`, `  spin: 2, // (02-12-2026, usuario) disponible desde que se enseña (nivel 2), antes 15
  /** (cambio 984, usuario) el botón EVOLUCIÓN del diálogo del DEFENSIVO (PERSONALIZAR): bloqueado en el tutorial, se abre en el nivel 20 */
  defensiveEvolve: 20,`]]);
edit('src/ui/PowerDialog.ts', [
[`  onUpgrade?: () => void;`, `  onUpgrade?: () => void;
  /** (cambio 984) el botón de \`onUpgrade\` bloqueado: gris, con candado y este texto debajo (p. ej. "NIVEL 20"); tocarlo sigue llamando a onUpgrade */
  upgradeLocked?: string;`],
[`    const g = scene.add.graphics();
    g.fillStyle(0x160a25, 1).fillRoundedRect(-40, -40, 80, 80, 10);
    g.fillGradientStyle(0x54277c, 0x54277c, 0x210b3b, 0x210b3b, 1).fillRoundedRect(-36, -36, 72, 72, 8);
    g.fillStyle(0xe6c6ff, 0.28).fillRoundedRect(-32, -32, 64, 19, { tl: 6, tr: 6, bl: 2, br: 2 });
    g.lineStyle(3, 0xb879f5, 1).strokeRoundedRect(-36, -36, 72, 72, 8);
    g.lineStyle(8, 0x190927, 1).beginPath().moveTo(0, 15).lineTo(0, -11).moveTo(-12, 1).lineTo(0, -12).lineTo(12, 1).strokePath();
    g.lineStyle(4.5, 0xffffff, 1).beginPath().moveTo(0, 15).lineTo(0, -11).moveTo(-12, 1).lineTo(0, -12).lineTo(12, 1).strokePath();`, `    const g = scene.add.graphics();
    const locked = opts.upgradeLocked;
    if (locked) {
      // (cambio 984, usuario) bloqueado (tutorial: hasta el nivel 20): gris, con candado y el nivel debajo
      g.fillStyle(0x0d1322, 1).fillRoundedRect(-40, -40, 80, 80, 10);
      g.fillGradientStyle(0x3a4560, 0x3a4560, 0x1c2438, 0x1c2438, 1).fillRoundedRect(-36, -36, 72, 72, 8);
      g.lineStyle(3, 0x6b7896, 1).strokeRoundedRect(-36, -36, 72, 72, 8);
      const lk = scene.add.graphics({ x: 0, y: -6 });
      drawLock(lk, 40, 0xaebfe6);
      const lv = scene.add.text(0, 24, locked, { fontFamily: FONT, fontSize: '13px', color: '#d6e0f5', stroke: '#061431', strokeThickness: 3 }).setOrigin(0.5);
      upgradeButton.add([g, lk, lv]);
    } else {
    g.fillStyle(0x160a25, 1).fillRoundedRect(-40, -40, 80, 80, 10);
    g.fillGradientStyle(0x54277c, 0x54277c, 0x210b3b, 0x210b3b, 1).fillRoundedRect(-36, -36, 72, 72, 8);
    g.fillStyle(0xe6c6ff, 0.28).fillRoundedRect(-32, -32, 64, 19, { tl: 6, tr: 6, bl: 2, br: 2 });
    g.lineStyle(3, 0xb879f5, 1).strokeRoundedRect(-36, -36, 72, 72, 8);
    g.lineStyle(8, 0x190927, 1).beginPath().moveTo(0, 15).lineTo(0, -11).moveTo(-12, 1).lineTo(0, -12).lineTo(12, 1).strokePath();
    g.lineStyle(4.5, 0xffffff, 1).beginPath().moveTo(0, 15).lineTo(0, -11).moveTo(-12, 1).lineTo(0, -12).lineTo(12, 1).strokePath();
    }`],
[`    upgradeButton.add([g, hit]);`, `    if (locked) upgradeButton.add(hit);
    else upgradeButton.add([g, hit]);`]]);
edit('src/scenes/CustomizeScene.ts', [[`      onUpgrade: () => this.toast('La evolución del DEFENSIVO estará disponible pronto'),`, `      // (cambio 984, usuario) bloqueado hasta el nivel 20 (todo el tutorial)
      onUpgrade: () => this.toast(evoLocked ? \`La EVOLUCIÓN se desbloquea en el nivel \${UNLOCK_LEVEL.defensiveEvolve}\` : 'La evolución del DEFENSIVO estará disponible pronto'),
      upgradeLocked: evoLocked ? unlockLabel('defensiveEvolve') : undefined,`],
[`    openPowerDialog(this, {
      title: \`PODERES · \${a.name.toUpperCase()}\`,`, `    const evoLocked = !isDevMode() && !isUnlocked('defensiveEvolve', getPlayer().level);
    openPowerDialog(this, {
      title: \`PODERES · \${a.name.toUpperCase()}\`,`],
[`import { type UnlockKey, isUnlocked, unlockLabel } from '../domain/unlocks';`, `import { type UnlockKey, UNLOCK_LEVEL, isUnlocked, unlockLabel } from '../domain/unlocks';`]]);
