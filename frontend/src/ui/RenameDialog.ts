import Phaser from 'phaser';
import { playOp } from '../net/gameOps';
import { USERNAME, validUsername } from '../domain/operations';
import { getPlayer } from '../domain/playerStore';
import { clpLabel, RENAME_PRICE } from '../domain/shopCatalog';
import { arcadeButton } from './modeButtons';
import { openCashConfirmation, shopCashButton, shopPurchasePanel } from './ShopPurchaseDialog';
import { slideAlert } from './slideAlert';
import { FONT } from './theme';

const DEPTH = 9700;
const HEIGHT = 460;
const FIELD_Y = -91;
const FIELD_H = 56;
const BUTTON_H = 58;

export function openRenameDialog(scene: Phaser.Scene, onChanged: () => void) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const { root, panel, width } = shopPurchasePanel(scene, 'CAMBIAR NOMBRE', HEIGHT, DEPTH, false);
  const bw = width - 70;
  const field = scene.add.graphics();
  field.fillStyle(0x06112b, 1).fillRoundedRect(-bw / 2, FIELD_Y - FIELD_H / 2, bw, FIELD_H, 12);
  field.lineStyle(2, 0x659af2, 1).strokeRoundedRect(-bw / 2, FIELD_Y - FIELD_H / 2, bw, FIELD_H, 12);
  const label = (y: number, text: string, color = '#bed3f6') =>
    scene.add.text(0, y, text, { fontFamily: FONT, fontSize: '17px', color, align: 'center', wordWrap: { width: bw } }).setOrigin(0.5);
  const error = label(-18, '', '#ffa0a7');
  panel.add([field, label(-48, `Entre ${USERNAME.min} y ${USERNAME.max} caracteres`) /* (cambio 807) sin '· Hasta 1 bandera de país' */, error]);

  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = USERNAME.maxInput;
  input.value = getPlayer().name;
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Nombre nuevo');
  Object.assign(input.style, {
    position: 'fixed', boxSizing: 'border-box', background: 'transparent', border: 'none',
    outline: 'none', color: '#ffffff', caretColor: '#ffd23f', textAlign: 'center', fontFamily: FONT,
    padding: '0', zIndex: '1000',
  });
  document.body.appendChild(input);

  const viewport = window.visualViewport;
  let confirmation: Phaser.GameObjects.Container | undefined;
  let closing = false;
  const place = () => {
    const rect = scene.game.canvas.getBoundingClientRect();
    const sx = rect.width / W;
    const sy = rect.height / H;
    if (!sx || !sy) return;
    const top = Math.max(0, ((viewport?.offsetTop ?? 0) - rect.top) / sy);
    const bottom = Math.min(H, ((viewport ? viewport.offsetTop + viewport.height : window.innerHeight) - rect.top) / sy);
    const scale = Phaser.Math.Clamp((bottom - top - 20) / HEIGHT, 0.5, 1);
    panel.setY((top + bottom) / 2).setScale(scale);
    const left = rect.left + (W / 2 - (bw / 2 - 12) * scale) * sx;
    const y = rect.top + (panel.y + (FIELD_Y - FIELD_H / 2 + 4) * scale) * sy;
    Object.assign(input.style, {
      left: `${left}px`, top: `${y}px`, width: `${(bw - 24) * scale * sx}px`,
      height: `${(FIELD_H - 8) * scale * sy}px`, fontSize: `${Math.max(16, 29 * scale * sy)}px`,
    });
  };
  const openConfirmation = () => {
    const name = validUsername(input.value);
    const player = getPlayer();
    if (!name) return void error.setText('Usa letras, números, espacios, - o _ y hasta una bandera de país.');
    if (name === player.name) return void error.setText('Escribe un nombre distinto al actual.');
    if (player.gems < RENAME_PRICE.cash) return void slideAlert(scene, 'No tienes dinero suficiente', DEPTH + 2);
    input.blur();
    input.hidden = true;
    root.setVisible(false);
    confirmation = openCashConfirmation(scene, {
      item: `Nombre nuevo · ${name}`, price: RENAME_PRICE.cash, balance: player.gems, depth: DEPTH + 1,
      onBuy: () => {
        const result = playOp('nombre.cambiar', [name]); // (cambio 836) lo cobra el servidor
        if (!result.ok) {
          const message = result.error === 'not_enough_cash' ? 'No tienes dinero suficiente' : 'Escribe un nombre distinto al actual';
          return void slideAlert(scene, message, DEPTH + 2);
        }
        root.destroy();
        onChanged();
      },
    });
    confirmation.once('destroy', () => {
      confirmation = undefined;
      if (closing) return;
      root.setVisible(true);
      input.hidden = false;
      place();
    });
  };
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.repeat) return;
    if (confirmation) confirmation.destroy();
    else root.destroy();
  };

  panel.add(shopCashButton(scene, 35, bw, RENAME_PRICE.cash, getPlayer().gems < RENAME_PRICE.cash, openConfirmation, false, BUTTON_H));
  panel.add(arcadeButton(scene, 0, 107, bw, BUTTON_H, clpLabel(RENAME_PRICE.clp),
    () => slideAlert(scene, 'El pago con dinero real llega pronto', DEPTH + 2), { palette: 'green', shape: 'rounded' }));
  panel.add(arcadeButton(scene, 0, 179, bw, BUTTON_H, 'CANCELAR', () => root.destroy(), { palette: 'blue', shape: 'rounded' }));
  input.addEventListener('input', () => error.setText(''));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') input.blur();
  });
  window.addEventListener('keydown', escape);
  window.addEventListener('resize', place);
  viewport?.addEventListener('resize', place);
  viewport?.addEventListener('scroll', place);
  root.once('destroy', () => {
    closing = true;
    confirmation?.destroy();
    input.remove();
    window.removeEventListener('keydown', escape);
    window.removeEventListener('resize', place);
    viewport?.removeEventListener('resize', place);
    viewport?.removeEventListener('scroll', place);
  });
  place();
  input.focus({ preventScroll: true });
  input.select();
  return root;
}
