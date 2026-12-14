/**
 * (02-12-2026, log online) RED DE SEGURIDAD contra errores del juego.
 *
 * En Phaser, si algo lanza un error dentro de un cuadro (update de una escena, un tween, un temporizador), el bucle de
 * requestAnimationFrame NO pide el siguiente cuadro: el juego queda CONGELADO para siempre (en el log: el teléfono deja de
 * mandar todo de golpe y a los ~18 s el servidor ve 'transport close'). Pasó al recibir la ULTI de JUN.
 *
 * `installErrorGuard(game)` envuelve `game.step`: un error se registra y el juego sigue con el cuadro siguiente. Los errores
 * (también los de window.onerror y las promesas sin catch) van al log del partido online si hay uno (`setErrorSink`, lo pone
 * MatchScene) y a la consola. Un mismo error se reporta como mucho una vez cada 2 s (con el número de repeticiones).
 */
import type Phaser from 'phaser';
import { crashReport } from './crashWatch';

type Sink = (e: { msg: string; where: string; stack: string; n: number }) => void;
let sink: Sink | null = null;
const lastAt = new Map<string, { at: number; n: number }>();

/** MatchScene lo conecta a su log de partido (null al salir). */
export function setErrorSink(fn: Sink | null) {
  sink = fn;
}

export function reportError(err: unknown, where: string) {
  const e = err instanceof Error ? err : new Error(String(err));
  const msg = `${e.name}: ${e.message}`.slice(0, 200);
  const now = Date.now();
  const k = `${where}|${msg}`;
  const prev = lastAt.get(k);
  if (prev && now - prev.at < 2000) {
    prev.n++;
    return;
  }
  const n = prev?.n ?? 0;
  lastAt.set(k, { at: now, n: 0 });
  if (lastAt.size > 50) lastAt.clear();
  console.error(`[${where}]`, e);
  // (cambio 959) también fuera del partido online: se guarda en el teléfono y va como reporte automático (debug/crashWatch.ts)
  try {
    crashReport('error', `${where}: ${msg} @ ${(e.stack ?? '').split('\n')[1]?.trim().slice(0, 80) ?? ''}`);
  } catch {
    /* el reporte no debe romper nada */
  }
  try {
    sink?.({ msg, where, stack: (e.stack ?? '').split('\n').slice(0, 6).join(' | ').slice(0, 600), n });
  } catch {
    /* el log no debe romper nada */
  }
}

/** Llamar justo después de `new Phaser.Game(...)` (antes de que arranque el bucle). */
export function installErrorGuard(game: Phaser.Game) {
  const g = game as unknown as { step: (time: number, delta: number) => void };
  const step = g.step.bind(game);
  g.step = (time: number, delta: number) => {
    try {
      step(time, delta);
    } catch (err) {
      reportError(err, 'step');
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('error', (ev) => reportError(ev.error ?? ev.message, 'window'));
    window.addEventListener('unhandledrejection', (ev) => reportError(ev.reason, 'promise'));
  }
}
