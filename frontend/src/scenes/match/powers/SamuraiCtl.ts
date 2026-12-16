/**
 * TEMA: SAMURAI (DEFENSIVO 'flash'; paso 9): congela la jugada con la pantalla negra (m.defDimCtl), aparece junto a la pelota y devuelve con
 *       un corte (startFlash, flashReturn), y lo mismo del rival online ('defensive' kind 'flash': netRemoteFlash; su golpe llega marcado:
 *       netFlashSwing / consumeRemoteFlashSwing). Movido tal cual desde MatchScene.ts.
 * NO HACE: la pantalla negra (DefDim.ts, la comparte con el METEORO), el DASH (updateDashHit llama a flashReturn por reenvío).
 * ESTADO PROPIO (private): ninguno; públicos (la escena los usa por reenvío): flashCineActive (relojes, emotes), netFlashSwing.
 * ESCRIBE COMPARTIDO: el jugador / el rival online (posición, aparición), m.dashHit, la pelota en el corte; la red ('defensive'). Congela mascotas y ambiente (m.view.setPetsPaused / setAmbientPaused).
 * LEE: m.player, m.ball, m.cine, m.net…
 * ETAPA del cuadro: ninguna propia (la cinemática de fx/flashDefensive.ts y updateDashHit). CICLO: por uso.
 * CASOS: usuario ✔ · rival bot — (no lo usa) · rival online ✔ (netRemoteFlash, consumeRemoteFlashSwing).
 */
import type { MatchScene } from '../../MatchScene';
import { DEFENSIVE_CONTACT_Z, HIT_RANGE, NET_X } from '../../../config';
import type { ActionMsg, HitMsg } from '../../../net/protocol';
import { playDefensiveFlash } from '../../../fx/flashDefensive';
import { P_X, DASH_BACK_REACH, clamp } from '../constants';
import type { Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class SamuraiCtl {
  constructor(private readonly m: MatchScene) {}
  /**
   * (16-12-2026, usuario) mientras dura el SAMURAI (tuyo o del rival online) se congelan las MASCOTAS y el AMBIENTE (movimiento y cuadros),
   * como con el APOCALIPSIS. El ambiente no se suelta si lo tiene pausado una ULTI (m.legendCtl.legend).
   */
  private freezeWorld(on: boolean) {
    this.m.view.setPetsPaused(on);
    if (on || !this.m.legendCtl.legend) this.m.view.setAmbientPaused(on);
  }
  netFlashSwing?: { actor: Actor; at: number };
  flashCineActive = false;
  startFlash(): boolean {
    if (this.m.serveBlocked(this.m.player) || this.m.hitsCtl.rallyForcedShot) return false;
    const plan = this.m.userDef.dashPlan(0.05);
    if (!plan) return false;
    this.m.chargeCtl.stopCharge();
    const s = this.m.ball.s;
    if (!this.m.serving && s.vx < 0 && s.x <= NET_X - 30 && s.x >= P_X[0] - DASH_BACK_REACH
      && s.y >= Y_MIN - 30 && s.y <= Y_MAX + 30 && this.flashReturn()) return true;
    this.m.shot.setDashHit({ ...plan, elapsed: 0, flash: true });
    return true;
  }
  flashReturn() {
    if (this.m.cineLock) return false;
    const pl = this.m.player;
    const ball = this.m.ball.s;
    const aerial = ball.z > DEFENSIVE_CONTACT_Z;
    const to = { x: clamp(ball.x - 10, P_X[0], P_X[1]), y: clamp(ball.y + (aerial ? 0 : 18), Y_MIN, Y_MAX) };
    if (ball.z > this.m.userDef.defensiveMaxZ() || Math.hypot(ball.x - (to.x + pl.dir * 15), (ball.y - to.y) * 1.25) > HIT_RANGE * 0.4) return false;
    this.m.chargeCtl.stopCharge();
    this.m.net?.sendAction('defensive', { kind: 'flash', x: pl.x, y: pl.y, tx: to.x, ty: to.y, aerial });
    this.flashCineActive = true;
    this.freezeWorld(true);
    this.m.defDimCtl.defDim(true); // SAMURAI: pantalla negra mientras congela la jugada (solo tú, el rival, la pelota y su círculo de luz)
    playDefensiveFlash(this.m, this.m.cine, pl.ch, this.m.freezeSprites(), pl, ball, {
      appear: () => {
        pl.snapVis = undefined;
        this.m.setActor(pl, to.x, to.y);
        this.m.view.renderActors();
      },
      hit: () => {
        this.flashCineActive = false;
        this.freezeWorld(false);
        this.m.defDimCtl.defDim(false);
        if (this.m.phase === 'rally' && this.m.lastHitter === 'bot' && !this.m.serving) this.m.smashImpact.forcedHit(!aerial);
      },
      cancel: () => {
        this.flashCineActive = false;
        this.freezeWorld(false);
        this.m.defDimCtl.defDim(false);
      },
    }, aerial);
    return true;
  }
  netRemoteFlash(actor: Actor, d: NonNullable<ActionMsg['data']>) {
    if (this.m.cineLock || this.m.phase !== 'rally' || this.m.duel) return;
    const from = this.m.netRemotePowers.netBotPos(d.x, d.y);
    const to = this.m.netRemotePowers.netBotPos(d.tx, d.ty);
    if (!from || !to) return;
    const place = ({ x, y }: { x: number; y: number }) => {
      actor.snapVis = undefined;
      this.m.setActor(actor, x, y);
      this.m.netRemotePowers.netPlaceRemote(actor, x, y, true);
      this.m.view.renderActors();
    };
    place(from);
    this.m.netRemotePowers.setNetDeferred([]);
    this.m.netRemotePowers.setNetRemoteCine(true);
    this.flashCineActive = true;
    this.freezeWorld(true);
    playDefensiveFlash(this.m, this.m.cine, actor.ch, this.m.freezeSprites(), from, this.m.ball.s, {
      appear: () => place(to),
      hit: () => {
        this.flashCineActive = false;
        this.freezeWorld(false);
        if (d.aerial !== true) this.netFlashSwing = { actor, at: performance.now() };
        this.m.netRemotePowers.netEndRemoteCine();
      },
      cancel: () => {
        this.flashCineActive = false;
        this.freezeWorld(false);
        this.m.netRemotePowers.netEndRemoteCine(true);
      },
    }, d.aerial === true);
  }
  consumeRemoteFlashSwing(actor: Actor, hit: HitMsg): boolean {
    if (this.netFlashSwing?.actor !== actor) return false;
    const active = hit.defensive === true && performance.now() - this.netFlashSwing.at < 900;
    this.netFlashSwing = undefined;
    return active;
  }
}

