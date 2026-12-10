/**
 * (10-12-2026, usuario, cambio 841) BORRAR CUENTA: para confirmar hay que ESCRIBIR "BORRAR" (no basta un toque). Mismo campo de texto que
 * CAMBIAR NOMBRE (RenameDialog): un <input> HTML sobre el panel.
 */
import Phaser from 'phaser';
import { arcadeButton } from './modeButtons';
import { shopPurchasePanel } from './ShopPurchaseDialog';
import { FONT } from './theme';

const WORD = 'BORRAR';
const HEIGHT = 470;
const FIELD_Y = 20;
const FIELD_H = 56;

/** onConfirm: el jugador escribió BORRAR y tocó el botón (el diálogo ya se cerró) */
export function openDeleteAccountDialog(scene: Phaser.Scene, depth: number, onConfirm: () => void) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const { root, panel, width } = shopPurchasePanel(scene, 'BORRAR CUENTA', HEIGHT, depth, false);
  const bw = width - 70;
  const label = (y: number, text: string, color: string, size = 18) =>
    scene.add.text(0, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, align: 'center', wordWrap: { width: bw } }).setOrigin(0.5);
  const field = scene.add.graphics();
  field.fillStyle(0x06112b, 1).fillRoundedRect(-bw / 2, FIELD_Y - FIELD_H / 2, bw, FIELD_H, 12);
  field.lineStyle(2, 0xff7a7a, 1).strokeRoundedRect(-bw / 2, FIELD_Y - FIELD_H / 2, bw, FIELD_H, 12);
  const error = label(FIELD_Y + 46, '', '#ffa0a7', 17);
  panel.add([
    label(-128, 'Se borra todo: monedas, dinero, ítems,\npase, liga y amigos. No se puede deshacer.', '#bed3f6'),
    label(-48, `Escribe ${WORD} para confirmar`, '#ffffff', 21),
    field, error,
  ]);

  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 12;
  input.autocomplete = 'off';
  input.autocapitalize = 'characters';
  input.spellcheck = false;
  input.placeholder = WORD;
  input.setAttribute('aria-label', `Escribe ${WORD}`);
  Object.assign(input.style, {
    position: 'fixed', boxSizing: 'border-box', background: 'transparent', border: 'none',
    outline: 'none', color: '#ffffff', caretColor: '#ff7a7a', textAlign: 'center', fontFamily: FONT,
    padding: '0', zIndex: '1000', textTransform: 'uppercase',
  });
  document.body.appendChild(input);

  const viewport = window.visualViewport;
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
  const confirm = () => {
    if (input.value.trim().toUpperCase() !== WORD) return void error.setText(`Escribe ${WORD} tal cual`);
    root.destroy();
    onConfirm();
  };
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.repeat) root.destroy();
  };

  const half = (bw - 16) / 2;
  panel.add(arcadeButton(scene, -half / 2 - 8, 160, half, 64, 'VOLVER', () => root.destroy(), { palette: 'blue' }));
  panel.add(arcadeButton(scene, half / 2 + 8, 160, half, 64, 'BORRAR', confirm, { palette: 'red' }));
  input.addEventListener('input', () => error.setText(''));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') confirm();
  });
  window.addEventListener('keydown', keys);
  window.addEventListener('resize', place);
  viewport?.addEventListener('resize', place);
  viewport?.addEventListener('scroll', place);
  root.once('destroy', () => {
    input.remove();
    window.removeEventListener('keydown', keys);
    window.removeEventListener('resize', place);
    viewport?.removeEventListener('resize', place);
    viewport?.removeEventListener('scroll', place);
  });
  place();
  input.focus({ preventScroll: true });
  return root;
}
