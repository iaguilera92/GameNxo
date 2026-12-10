import Phaser from 'phaser';
import { Capacitor } from '@capacitor/core';

/**
 * (10-12-2026, usuario, cambio 803) WEB en el teléfono SIN pantalla completa: el navegador no deja bloquear la orientación y, con el
 * teléfono en horizontal, el juego se veía horizontal. Aquí, en horizontal, se gira TODO el <body> 90° (como si la pantalla siguiera
 * vertical): el juego se ve siempre vertical. Para que todo siga calzando:
 *  - el getBoundingClientRect del lienzo y de #game devuelven la caja SIN girar (en coordenadas del body): Phaser mide bien su tamaño y
 *    las cajas de texto HTML (position: fixed, hijas del body girado) se ubican solas en su lugar;
 *  - los toques (pageX/pageY de la pantalla) se pasan a coordenadas del body antes de que Phaser los use.
 * La APK (nativa) y el escritorio (ratón) no se tocan. Con pantalla completa la orientación ya queda bloqueada en vertical: no gira nada.
 */
let rot: 0 | 90 | -90 = 0; // giro aplicado al body (CSS rotate, en grados)
let vw = 0; // tamaño de la ventana (pantalla) al girar
let vh = 0;

/** de la pantalla a coordenadas del body girado */
function toLocal(x: number, y: number): [number, number] {
  if (rot === -90) return [vh - y, x];
  if (rot === 90) return [y, vw - x];
  return [x, y];
}

/** ángulo de la pantalla: 0 vertical, 90 / 270 horizontal */
function screenAngle(): number {
  const o = screen.orientation;
  if (o && typeof o.angle === 'number') return ((o.angle % 360) + 360) % 360;
  const legacy = (window as unknown as { orientation?: number }).orientation;
  if (typeof legacy === 'number') return ((legacy % 360) + 360) % 360;
  return window.innerWidth > window.innerHeight ? 90 : 0;
}

function patchRect(el: Element) {
  const orig = el.getBoundingClientRect.bind(el);
  el.getBoundingClientRect = () => {
    const r = orig();
    if (!rot) return r;
    const [x1, y1] = toLocal(r.left, r.top);
    const [x2, y2] = toLocal(r.right, r.bottom);
    return new DOMRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  };
}

export function installWebPortrait(game: Phaser.Game) {
  if (Capacitor.isNativePlatform()) return;
  // escritorio (ratón): se queda como está (columna de celular centrada, ver index.html)
  if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;

  const body = document.body;
  const apply = () => {
    const a = screenAngle();
    const landscape = a === 90 || a === 270;
    const next: typeof rot = landscape ? (a === 90 ? -90 : 90) : 0;
    vw = window.innerWidth;
    vh = window.innerHeight;
    // si el navegador no giró la página (ancho < alto), no hay nada que compensar
    rot = next && vw > vh ? next : 0;
    if (rot) {
      Object.assign(body.style, {
        position: 'fixed', left: '0', top: '0', width: `${vh}px`, height: `${vw}px`, transformOrigin: '0 0',
        transform: rot === -90 ? `translateY(${vh}px) rotate(-90deg)` : `translateX(${vw}px) rotate(90deg)`,
      });
    } else {
      Object.assign(body.style, { position: '', left: '', top: '', width: '', height: '', transformOrigin: '', transform: '' });
    }
    game.scale.refresh();
  };

  const start = () => {
    patchRect(game.canvas);
    const parent = game.scale.parent;
    if (parent) patchRect(parent);
    // los toques llegan en coordenadas de la pantalla: se pasan a las del body girado
    const input = game.input as unknown as { transformPointer: (p: Phaser.Input.Pointer, x: number, y: number, move: boolean) => void };
    const origTransform = input.transformPointer.bind(input);
    input.transformPointer = (p, x, y, move) => {
      if (!rot) return origTransform(p, x, y, move);
      const [lx, ly] = toLocal(x - window.scrollX, y - window.scrollY);
      origTransform(p, lx, ly, move);
    };
    let t: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      apply();
      clearTimeout(t);
      t = setTimeout(apply, 300); // algunos navegadores entregan el tamaño nuevo un poco después del giro
    };
    window.addEventListener('resize', later);
    window.addEventListener('orientationchange', later);
    screen.orientation?.addEventListener?.('change', later);
    apply();
  };
  if (game.isBooted) start();
  else game.events.once(Phaser.Core.Events.READY, start);
}
