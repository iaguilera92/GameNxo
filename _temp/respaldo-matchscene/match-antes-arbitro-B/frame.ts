/**
 * TEMA: EL ORDEN DEL CUADRO del partido. MatchScene.update() recorre MATCH_STAGES en este orden; cada etapa es un método de
 *       MatchScene (stage…) con el código del bloque de antes, tal cual (paso 3, docs/ANALISIS-PARTIR-MATCHSCENE.md A.3 y C.3).
 *       CAMBIAR EL ORDEN = CAMBIAR EL JUEGO: no se toca sin permiso del usuario. Lógica nueva: dentro de una etapa existente.
 * NO HACE: nada del juego por sí mismo (solo la lista y el objeto Frame).
 * ESTADO PROPIO (private): ninguno. Frame es de un solo cuadro (MatchScene lo reutiliza y lo reinicia con resetFrame).
 * ESCRIBE COMPARTIDO: nada.
 * LEE: nada (llama a los métodos de la escena).
 * ETAPA del cuadro: todas. Una etapa que devuelve 'stop' corta el cuadro: no corren las siguientes, tampoco 'enviar' (simClock y
 *      netSendState). Es a propósito: en las pausas y cinemáticas no se manda estado y el otro teléfono cuenta con eso.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (el mismo cuadro para los tres).
 *
 * Salidas (⛔ = 'stop'): pausa · pausaCombo · comboRemoto · cinematica · legendaria · duelo · pelota (si cineLock) · dueloCheck (si empezó el duelo).
 * Dependencias de orden que no se rompen (A.3): jugador -> rival -> tutorial -> pelota; remateAtFrameStart se toma en 'tiempo', antes
 * de la pelota; ai.speed se cambia y se restaura dentro de 'rival'; netFlushHit() en 'siempre' y en 'enviar'; 'comboHud' antes de
 * 'pausaCombo'; la cámara después de 'dibujo'; simClock se suma al final.
 */
import type { MatchScene } from '../MatchScene';
import type { LobTracker } from '../../logic/LobSmash';
import type { project } from '../../view/projection';
import type { Actor } from './types';

/** Lo que comparten las etapas de UN cuadro (antes, variables locales de update()). */
export interface Frame {
  deltaMs: number;
  /** 'tiempo': tiempo real del cuadro (s, con tope) */
  realDt: number;
  /** 'tiempo': realDt × cámara lenta (lo que avanza la física) */
  dt: number;
  /** 'tiempo': el remate (tuyo o del bot) que había al empezar el cuadro: uno que empieza en este cuadro avanza con dt 0 */
  remateAtFrameStart: MatchScene['remateCine'] | MatchScene['botRemate'];
  /** 'jugador': el jugador no se mueve en este cuadro */
  frozen: boolean;
  /** 'jugador' / 'rival': los actores de este cuadro (en el 2v2 `bot` puede cambiar entre cuadros: se usa el de este) */
  pl: Actor;
  bt: Actor;
  /** 'globo': estado del globo y si el jugador está dentro de su círculo (la cámara los usa) */
  lob: ReturnType<LobTracker['update']> | null;
  insideLob: boolean;
  /** 'camara': el jugador proyectado en pantalla */
  pp: ReturnType<typeof project> | null;
}

export function newFrame(): Frame {
  return { deltaMs: 0, realDt: 0, dt: 0, remateAtFrameStart: null, frozen: false, pl: null as unknown as Actor, bt: null as unknown as Actor, lob: null, insideLob: false, pp: null };
}

/** al empezar cada cuadro: nada del cuadro anterior queda a la vista */
export function resetFrame(f: Frame, deltaMs: number) {
  f.deltaMs = deltaMs;
  f.realDt = 0;
  f.dt = 0;
  f.remateAtFrameStart = null;
  f.frozen = false;
  f.pl = null as unknown as Actor;
  f.bt = null as unknown as Actor;
  f.lob = null;
  f.insideLob = false;
  f.pp = null;
}

type Stage = (m: MatchScene, f: Frame) => 'stop' | void;

/** EL ORDEN DEL CUADRO (A.3): nombre de la etapa y quién la corre. */
export const MATCH_STAGES: readonly (readonly [string, Stage])[] = [
  ['siempre', (m, f) => m.stageAlways(f)], //         #1
  ['pausa', (m, f) => m.stagePause(f)], //            #2  ⛔
  ['comboHud', (m, f) => m.stageComboHud(f)], //      #3
  ['pausaCombo', (m, f) => m.stageComboPause(f)], //  #4  ⛔
  ['comboRemoto', (m, f) => m.stageRemoteCombo(f)], // #5 ⛔
  ['relojes', (m, f) => m.stageClocks(f)], //         #6
  ['cinematica', (m, f) => m.stageCine(f)], //        #7  ⛔
  ['legendaria', (m, f) => m.stageLegend(f)], //      #8  ⛔
  ['duelo', (m, f) => m.stageDuel(f)], //             #9  ⛔
  ['tiempo', (m, f) => m.stageTime(f)], //            #10
  ['jugador', (m, f) => m.stagePlayer(f)], //         #11
  ['rival', (m, f) => m.stageRival(f)], //            #12
  ['apoyo', (m, f) => m.stageSupport(f)], //          #13
  ['tutorial', (m, f) => m.stageTutorial(f)], //      #14
  ['pelota', (m, f) => m.stageBall(f)], //            #15 ⛔ cineLock
  ['dueloCheck', (m, f) => m.stageDuelCheck(f)], //   #16 ⛔ duelo nuevo
  ['globo', (m, f) => m.stageLob(f)], //              #17
  ['dibujo', (m, f) => m.stageRender(f)], //          #18
  ['camara', (m, f) => m.stageCamera(f)], //          #19
  ['enviar', (m, f) => m.stageSend(f)], //            #20
];
