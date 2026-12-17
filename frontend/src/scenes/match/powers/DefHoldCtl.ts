/**
 * TEMA: PELOTA QUIETA DEL DEFENSIVO: el que GOLPEÓ queda congelado (quieto y en el mismo cuadro de su dibujo) mientras su pelota está retenida por
 * el DEFENSIVO del otro. La pelota retenida espera a que el defensor llegue y la devuelva.
 * (16-12-2026, usuario: "todos los defensivos deberán parar la pelota cuando estén en el rango de devolución y la pelota queda quieta y el rival
 * también, hasta que el rival llegue y devuelva la pelota")
 * NO HACE: retener la pelota (tu DEFENSIVO: powers/UserDefensiveCtl.activateDash / defHeld; el del bot: bot/BotDriver.botDefHeld; el del rival
 * online: 'ball-hold' → m.netBallHoldUntil; ALAS DE FUEGO: m.prepBallHoldUntil), ni mover a nadie: MovementCtl le pregunta `holds(a)` y, si es
 * true, no lo mueve y llama a freezePose.
 * ESTADO PROPIO (private): frozen (a quién se congeló en el último cuadro, para soltar su animación al terminar).
 * ESCRIBE COMPARTIDO: solo la animación del congelado al soltarlo (resumePose).
 * LEE: m.phase, m.lastHitter, m.doubles, m.net / net2, m.userDef.defHeld(), m.prepBallHoldUntil, m.botDriver.botDefHeld(), m.netBallHoldUntil.
 * ETAPA del cuadro: 'jugador' y 'rival' (MovementCtl.stagePlayer / stageRival llaman a holds). CICLO: por pelota retenida.
 * CASOS: usuario ✔ (congelado mientras retiene el bot o el rival online) · rival bot ✔ (congelado mientras retienes tú) · rival online — (su
 *        figura llega por la red: en su teléfono él queda congelado por 'ball-hold'). Sin 2v2.
 */
import type { MatchScene } from '../../MatchScene';
import { type Actor } from '../types';

export class DefHoldCtl {
  constructor(private readonly m: MatchScene) {}
  /** a quién se congeló (null = nadie): al cambiar, su animación sigue desde el cuadro en que quedó */
  private frozen: Actor | null = null;

  /** ¿quién golpeó la pelota que ahora está retenida por el DEFENSIVO del otro? (null = ninguna retenida) */
  private hitterNow(): Actor | null {
    const m = this.m;
    if (m.phase !== 'rally' || m.doubles) return null;
    const now = performance.now();
    // tu DEFENSIVO (o tu preparación de ALAS DE FUEGO) retiene la pelota del rival: el bot queda quieto (el rival online, en su teléfono)
    if (m.lastHitter === 'bot' && (m.userDef.defHeld() || now < m.prepBallHoldUntil)) return m.net ? null : m.bot;
    // el DEFENSIVO del bot (o el del rival online, por 'ball-hold') retiene tu pelota: tú quedas quieto
    if (m.lastHitter === 'player' && (m.botDriver.botDefHeld() || (!m.net2 && now < m.netBallHoldUntil))) return m.player;
    return null;
  }

  /** ¿`a` está congelado ahora? Lo llama la etapa que mueve a `a`; si es true no lo mueve (y su dibujo queda en el cuadro actual). */
  holds(a: Actor): boolean {
    const who = this.hitterNow();
    if (who !== this.frozen) {
      this.frozen?.ch.resumePose(); // se soltó la pelota: su animación sigue desde el cuadro en que quedó
      this.frozen = who;
    }
    if (who !== a) return false;
    a.ch.freezePose();
    return true;
  }

  resetPoint() {
    this.frozen?.ch.resumePose();
    this.frozen = null;
  }
}
