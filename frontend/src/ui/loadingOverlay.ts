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
/**
 * (09-12-2026, usuario) Si la pantalla tarda más de SLOW_MS, debajo del título sale una línea chica que dice QUÉ está cargando (mensajes generales, según la pantalla de destino) y,
 * si sigue, pasa al siguiente cada ROTATE_MS (cada uno una sola vez; se queda en el último). El título "Cargando" con sus puntos no cambia.
 */
const SLOW_MS = 1000;
const ROTATE_MS = 2000;
const STEPS: Record<string, string[]> = {
  Menu: ['Mascotas', 'Retratos', 'Marcos de liga', 'Personajes'],
  Customize: ['Personajes', 'Habilidades', 'Efectos de carga'], // (09-12-2026, usuario) los poderes de la ULTI van dentro de Habilidades
  Shop: ['Ofertas', 'Preview', 'Emotes', 'El Pase'], // (14-12-2026, usuario) 'Preview' en vez de 'Demostraciones'
  Matchmaking: ['Buscando rival', 'Retratos', 'Pantalla VS'],
  Match: ['La cancha', 'Personajes', 'Mascotas', 'Emotes y botones'],
  BattlePass: ['El Pase', 'Premios', 'Personajes'],
  Ranked: ['Ligas', 'Retratos'],
  Result: ['Resultados', 'Premios'],
};
const GENERIC = ['La pantalla', 'Imágenes'];
let slowTimer: ReturnType<typeof setTimeout> | null = null;
let rotateTimer: ReturnType<typeof setInterval> | null = null;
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
/* los puntos van apareciendo uno a uno (. .. ...) y se reinician; solo opacidad, así siguen moviéndose aunque el navegador esté ocupado cargando */
@keyframes nxo-load-d1 { 0%, 100% { opacity: 1 } }
@keyframes nxo-load-d2 { 0%, 32% { opacity: 0 } 33%, 100% { opacity: 1 } }
@keyframes nxo-load-d3 { 0%, 65% { opacity: 0 } 66%, 100% { opacity: 1 } }
#nxo-loading { position: fixed; inset: 0; z-index: 9999; display: none; pointer-events: none;
  flex-direction: column; align-items: center; justify-content: center; gap: 18px;
  font-family: 'Lilita One', system-ui, sans-serif; color: #fff; }
#nxo-loading.on { display: flex; opacity: 0; animation: nxo-load-in 0.25s ease-out ${APPEAR_DELAY_S}s forwards; }
#nxo-loading .ring { width: 54px; height: 54px; border-radius: 50%; border: 6px solid rgba(255,255,255,0.18);
  border-top-color: #ffd84a; border-right-color: #ffd84a; animation: nxo-load-spin 0.8s linear infinite; }
#nxo-loading .txt { font-size: 26px; letter-spacing: 1px; text-shadow: 0 2px 0 #000, 0 0 12px rgba(0,0,0,0.8); }
/* fuera del flujo (absoluto, bajo el título): al aparecer no mueve la rueda ni el título */
#nxo-loading .info { position: absolute; left: 0; right: 0; top: calc(50% + 64px); text-align: center; font-size: 15px; letter-spacing: 0.5px; opacity: 0; transition: opacity 0.25s; color: #a8a8b4;
  text-shadow: 0 1px 0 #000, 0 0 8px rgba(0,0,0,0.8); }
#nxo-loading .info.on { opacity: 1; }
#nxo-loading .dots span { display: inline-block; width: 0.45em; text-align: left; opacity: 0; animation-duration: 1.4s; animation-iteration-count: infinite; animation-timing-function: steps(1, end); }
#nxo-loading .dots span:nth-child(1) { animation-name: nxo-load-d1; }
#nxo-loading .dots span:nth-child(2) { animation-name: nxo-load-d2; }
#nxo-loading .dots span:nth-child(3) { animation-name: nxo-load-d3; }
`;
  document.head.appendChild(style);
  el = document.createElement('div');
  el.id = 'nxo-loading';
  el.innerHTML = '<div class="ring"></div><div class="txt">Cargando<span class="dots"><span>.</span><span>.</span><span>.</span></span></div><div class="info"></div>';
  document.body.appendChild(el);
  return el;
}

function stopMessages() {
  if (slowTimer) clearTimeout(slowTimer);
  if (rotateTimer) clearInterval(rotateTimer);
  slowTimer = rotateTimer = null;
}

function hide() {
  waitingFor = null;
  stopMessages();
  el?.querySelector('.info')?.classList.remove('on');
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
  // mensajes de lo que carga, solo si tarda
  stopMessages();
  const info = d.querySelector('.info');
  if (info) {
    info.classList.remove('on');
    const steps = STEPS[key] ?? GENERIC;
    slowTimer = setTimeout(() => {
      let i = 0;
      info.textContent = steps[0];
      info.classList.add('on');
      // (09-12-2026, usuario: "sale Mascotas, pasa un rato y vuelve a salir") cada paso sale UNA vez y se queda en el último (antes volvía a empezar)
      if (steps.length > 1) rotateTimer = setInterval(() => {
        if (i >= steps.length - 1) {
          if (rotateTimer) clearInterval(rotateTimer);
          rotateTimer = null;
          return;
        }
        info.textContent = steps[++i];
      }, ROTATE_MS);
    }, SLOW_MS);
  }
  if (hooked) return;
  hooked = true;
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    if (!waitingFor) return;
    const sc = game.scene.getScene(waitingFor);
    if (!sc || sc.sys.settings.status >= Phaser.Scenes.RUNNING) hide();
  });
}
