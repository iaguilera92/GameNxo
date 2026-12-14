/**
 * TEMA: banderas del tutorial que tienen que SOBREVIVIR al reinicio de la escena del partido (antes eran `let` de módulo en MatchScene.ts;
 *       se movieron aquí tal cual en el paso 6, para poder sacar resetPointTutorialRest al director).
 * NO HACE: nada; solo guarda los dos valores. Mismo ciclo de vida que antes: viven mientras viva el módulo (toda la sesión de la app).
 * ESTADO PROPIO: skipToCombo (antes tutSkipToCombo: el próximo P1 del nivel 9 empieza en el peloteo del COMBO; lo pone el botón PJ / "saltar"
 *      antes de reiniciar la escena) y rivalComboTest (antes tutRivalComboTest: botón PRUEBA del COMBO rival; al reiniciar, el P1 arranca
 *      en el peloteo automático y el rival usa este COMBO).
 * ESCRIBE COMPARTIDO: nada (lo escriben MatchScene: botón PJ / "saltar" y botón PRUEBA del COMBO rival; y lo limpia
 *      TutorialDirector.resetPointRest).
 * LEE: nada (lo lee TutorialDirector.resetPointRest al empezar cada punto).
 * CASOS: usuario ✔ · rival bot ✔ · rival online — (no hay tutorial en red).
 */
import type { PassiveId } from '../../../domain/characterPassives';

export const tutFlags: { skipToCombo: boolean; rivalComboTest: PassiveId | null } = {
  /** (02-12-2026) el próximo P1 del nivel 9 empieza en el peloteo del COMBO (lo pone el botón PJ antes de reiniciar la escena) */
  skipToCombo: false,
  /** (cambio 934) PRUEBA del COMBO rival: al reiniciar, el P1 arranca en el peloteo automático y el rival usa este COMBO */
  rivalComboTest: null,
};
