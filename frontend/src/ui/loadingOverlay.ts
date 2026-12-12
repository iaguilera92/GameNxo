import Phaser from 'phaser';

/**
 * (cambio 942, usuario: "se queda la pantalla en negro... que no piensen que se cayó la app") Aviso de CARGA entre pantallas.
 * Al cambiar de pantalla (scene.start, ver fx/transitions.ts) sale "Cargando…" con una rueda que gira, encima del negro, hasta que la
 * pantalla nueva ya está creada y dibujó su primer cuadro. Es HTML (no Phaser): se sigue viendo y la rueda sigue girando mientras la
 * pantalla nueva descarga sus imágenes o arma todo (el lienzo no dibuja nada en ese tiempo).
 * Aparece con un retraso corto (ver APPEAR_DELAY_S): en los cambios rápidos no se alcanza a ver. No bloquea toques.
 */
const APPEAR_DELAY_S = 0.3;
const SAFETY_MS = 20000;
let el: HTMLDivElement | null = null;
let waitingFor: string | null = null;
let safety: ReturnType<typeof setTimeout> | null = null;
let hooked = false;

function ensureEl(): HTMLDivElement {
  if (el) return el;
  const style = document.createElement('style');
  style.textContent = `
@keyframes nxo-load-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes nxo-load-spin { to { transform: rotate(360deg) } }
#nxo-loading { position: fixed; inset: 0; z-index: 9999; display: none; pointer-events: none;
  flex-direction: column; align-items: center; justify-content: center; gap: 18px;
  font-family: 'Lilita One', system-ui, sans-serif; color: #fff; }
#nxo-loading.on { display: flex; opacity: 0; animation: nxo-load-in 0.25s ease-out ${APPEAR_DELAY_S}s forwards; }
#nxo-loading .ring { width: 54px; height: 54px; border-radius: 50%; border: 6px solid rgba(255,255,255,0.18);
  border-top-color: #ffd84a; border-right-color: #ffd84a; animation: nxo-load-spin 0.8s linear infinite; }
#nxo-loading .txt { font-size: 26px; letter-spacing: 1px; text-shadow: 0 2px 0 #000, 0 0 12px rgba(0,0,0,0.8); }
`;
  document.head.appendChild(style);
  el = document.createElement('div');
  el.id = 'nxo-loading';
  el.innerHTML = '<div class="ring"></div><div class="txt">Cargando…</div>';
  document.body.appendChild(el);
  return el;
}

function hide() {
  waitingFor = null;
  if (safety) clearTimeout(safety);
  safety = null;
  el?.classList.remove('on');
}

/** muestra el aviso hasta que la escena `key` esté corriendo y haya dibujado un cuadro */
export function showSceneLoading(game: Phaser.Game, key: string) {
  const d = ensureEl();
  waitingFor = key;
  if (!d.classList.contains('on')) {
    d.classList.add('on');
  }
  if (safety) clearTimeout(safety);
  safety = setTimeout(hide, SAFETY_MS); // por si algo falla: nunca se queda pegado
  if (hooked) return;
  hooked = true;
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    if (!waitingFor) return;
    const sc = game.scene.getScene(waitingFor);
    if (!sc || sc.sys.settings.status >= Phaser.Scenes.RUNNING) hide();
  });
}
