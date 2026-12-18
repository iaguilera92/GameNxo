/**
 * TEMA: EVOLUCIÓN DEL DEFENSIVO: cuenta los DEFENSIVOS que usas en el partido (suben el nivel de la
 * evolución de ese defensivo: se mandan en el informe del partido, `defUses`); con la evolución ACTIVADA, tras 4 defensivos, cuando el DEFENSIVO
 * vuelve a cargarse (el 5.º), el botón toma el diseño del NIVEL 5 del diálogo EVOLUCIÓN (AbilityButton.setEvoReady) y el teléfono vibra; ese
 * devuelve EVOLUCIONADO: la pelota sale MORADA, pega en la red sí o sí (la red se sacude) y pasa BLANCA, girando (DropZeroFx chico), como una
 * cortita que cae cerca de la red, del lado del rival. Una vez usada, vuelve a contar 4.
 * NO HACE: los defensivos en sí (cada uno tiene su archivo / método), la física de la pelota (stepBall), la red visual (NetView), el botón (AbilityButton).
 * ESTADO PROPIO (private): usos del partido por defensivo, defensivos seguidos hasta la carga, evolución lista, golpe evolucionado en vuelo.
 * ESCRIBE COMPARTIDO: la velocidad de la pelota (solo en el golpe evolucionado y al cruzar la red), el brillo del botón DEFENSIVO (setEvoReady), la red ('defensive' kind 'evo').
 * LEE: m.ball, m.bot, m.player, m.phase, m.lastHitter, m.dashBtn, m.netView, getPlayer().defEvo, getProfile().defensive.
 * ETAPA del cuadro: pelota (stageBall: onSubstep tras cada subpaso de stepBall). CICLO: resetMatch() al empezar el partido; resetPoint() al empezar
 * cada punto (descarta la evolución usada que no devolvió).
 * CASOS: usuario ✔ (cuenta, brilla y devuelve) · rival bot — (no la usa) · rival online ✔ (netRemoteEvo: ve el mismo golpe a la red y la cortita).
 * No vale en el 2v2 online (descuadraría a los bots del host).
 */
import Phaser from 'phaser';
import type { MatchScene } from '../../MatchScene';
import type { BallState } from '../../../objects/Ball';
import { COURT, GRAVITY, NET_BALL_CLEARANCE, NET_X, NET_Y_MAX, NET_Y_MIN, netTapeHeight } from '../../../config';
import { getPlayer } from '../../../domain/playerStore';
import { getProfile } from '../../../logic/Profile';
import { DEF_EVO, defEvoActive } from '../../../domain/defensiveEvolution';
import { LAT_C } from '../constants';
import { project } from '../../../view/projection';
import { sfx } from '../../../fx/sfx';
import { DropZeroFx } from '../../../fx/smashElementFx';

/** velocidad horizontal del golpe antes de la red (u/s) y mínimo de tiempo hasta ella */
const EVO_VX = 470;
const EVO_MIN_T = 0.22;
/** lo que queda de la velocidad al pegar en la red y el impulso del mini globo */
const TAP = { vx: 0.28, vy: 0.5, vz: 210 };
/** (18-12-2026, usuario) margen del bote de la cortita respecto a las líneas de la cancha rival (siempre cae DENTRO, también en el ancho) */
const LAND_MARGIN = 28;
/** la pelota evolucionada: MORADA hasta la red; después BLANCA con el giro del DROP SHOT 0, más chico (y hasta cuánto dura) */
const EVO_BALL = { purple: 0xb06bff, white: 0xffffff, spinMs: 1800, spin: { scale: 0.6, blades: 3, rings: 2, streaksPerSec: 22, bright: 0.75, reach: 0.6 } } as const;

export class DefensiveEvoCtl {
  constructor(private readonly m: MatchScene) {}
  /** usos de cada defensivo en este partido (id → veces) */
  private uses: Record<string, number> = {};
  /** defensivos usados desde la última evolución (con la evolución activada) */
  private chain = 0;
  private ready = false;
  /** se usó el DEFENSIVO con la evolución lista: el botón ya es normal y la carga espera su devolución (o el fin del punto) */
  private spent = false;
  /** ya van 4: la evolución sale cuando el DEFENSIVO termine de recargarse */
  private pending = false;
  private readonly onCooldownReady = () => this.becomeEvolved();
  /** giro de la cortita tras pegar en la red: de quién es y hasta cuándo */
  private spinBy: 'player' | 'bot' | null = null;
  private spinUntil = 0;
  private spinFx?: DropZeroFx;
  /** quién pegó el golpe evolucionado que vuela (null = ninguno) */
  private tapBy: 'player' | 'bot' | null = null;

  resetMatch() {
    this.uses = {};
    this.chain = 0;
    this.ready = false;
    this.spent = false;
    this.pending = false;
    this.m.dashBtn?.off('cooldown-ready', this.onCooldownReady);
    this.tapBy = null;
    this.endSpin();
    this.m.dashBtn?.setEvoReady(false);
  }
  /** usos del partido para el informe (`MatchReport.defUses`); undefined = ninguno */
  report(): Record<string, number> | undefined {
    const e = Object.entries(this.uses).filter(([, n]) => n > 0);
    return e.length ? Object.fromEntries(e.map(([k, n]) => [k, Math.min(n, DEF_EVO.matchUseCap)])) : undefined;
  }
  /** (18-12-2026) la evolución está lista (para el LOG del DEFENSIVO) */
  get evoReady() {
    return this.ready;
  }
  private enabled() {
    return !this.m.net2;
  }
  /** El jugador usó su DEFENSIVO (dashPress ok): suma el uso y, con la evolución activada, la carga. */
  onDefensiveUsed() {
    const id = getProfile().defensive;
    this.uses[id] = (this.uses[id] ?? 0) + 1;
    if (this.ready && this.enabled() && defEvoActive(getPlayer(), id)) {
      // (17-12-2026, usuario) la evolución se USA con este defensivo: el botón vuelve a lo normal YA (antes seguía morado mientras se recargaba si la
      // devolución no llegaba a takeCharge). La carga espera su devolución (takeCharge) y, si el punto termina sin ella, resetPoint la descarta.
      this.spent = true;
      this.m.dashBtn.setEvoReady(false);
      this.m.diag?.log('def-evo-use', { id }); // (18-12-2026) LOG
      return;
    }
    if (!this.enabled() || !defEvoActive(getPlayer(), id) || this.ready) return;
    if (++this.chain >= DEF_EVO.matchCharge && !this.pending) {
      // no al instante: cuando el DEFENSIVO vuelva a cargarse. El botón aún no empezó su recarga (este uso la arranca al
      // volver de dashPress): se mira en el cuadro siguiente
      this.pending = true;
      this.m.time.delayedCall(0, () => {
        if (!this.pending) return;
        if (this.m.dashBtn.ready) this.becomeEvolved();
        else this.m.dashBtn.once('cooldown-ready', this.onCooldownReady);
      });
    }
  }
  /** El DEFENSIVO terminó de recargarse con la evolución pendiente: el botón evolucionado, un rebote y la vibración. */
  private becomeEvolved() {
    if (!this.pending) return;
    this.pending = false;
    this.ready = true;
    this.m.dashBtn.setEvoReady(true);
    this.m.diag?.log('def-evo-ready', { id: getProfile().defensive }); // (18-12-2026) LOG
    sfx(this.m, 'power-up', 0.6);
    try {
      navigator.vibrate?.([40, 30, 80]);
    } catch {
      /* sin vibración */
    }
  }
  /** playerHit: ¿esta devolución del DEFENSIVO sale evolucionada? Consume la carga. */
  takeCharge(): boolean {
    if (!this.ready || !this.enabled() || !defEvoActive(getPlayer(), getProfile().defensive)) return false;
    this.ready = false;
    this.spent = false;
    this.chain = 0;
    this.m.dashBtn.setEvoReady(false);
    this.m.diag?.log('def-evo-return', { id: getProfile().defensive }); // (18-12-2026) LOG: la devolución evolucionada salió
    return true;
  }
  /** Al empezar un punto: la evolución que se usó (el botón ya volvió a lo normal) y no llegó a devolver se descarta; vuelve a contar 4. */
  resetPoint() {
    if (!this.spent) return;
    this.m.diag?.log('def-evo-lost', { id: getProfile().defensive }); // (18-12-2026) LOG: se usó y no llegó a devolver
    this.spent = false;
    this.ready = false;
    this.chain = 0;
    this.pending = false;
    this.m.dashBtn?.setEvoReady(false);
  }
  /**
   * La devolución evolucionada: la pelota (ya golpeada, en `s`) sale hacia la red rozando la cinta; al cruzarla se sacude y pasa en mini globo
   * (onSubstep). El lado de la red es el contrario al del rival.
   */
  shapeReturn(s: BallState) {
    const m = this.m;
    const yNet = Phaser.Math.Clamp(LAT_C + (m.bot.y > LAT_C ? -1 : 1) * 70, NET_Y_MIN + 40, NET_Y_MAX - 40);
    const dx = Math.max(10, NET_X - s.x);
    const tn = Math.max(EVO_MIN_T, dx / EVO_VX);
    const zc = netTapeHeight(yNet) + NET_BALL_CLEARANCE + 3; // pasa la cinta por muy poco: nunca es falta
    s.damp = undefined;
    s.fric = undefined;
    s.ay = undefined;
    s.g = undefined;
    s.back = undefined;
    s.backBounced = undefined;
    s.vx = dx / tn;
    s.vy = (yNet - s.y) / tn;
    s.vz = (zc - s.z + 0.5 * GRAVITY * tn * tn) / tn;
    m.ball.setKind('drop');
    m.ball.clearTrail();
    m.ball.setComboTrail(EVO_BALL.purple); // la pelota evolucionada va MORADA hasta la red
    this.tapBy = 'player';
    m.net?.sendAction('defensive', { kind: 'evo' });
    const h = m.headPos(m.player);
    m.popText(h.x, h.y - 10, 'EVOLUCIÓN', '#d9b3ff', 28);
  }
  /** El rival online evolucionó su devolución: aquí la pelota también pega en la red al cruzarla. */
  netRemoteEvo() {
    if (!this.enabled()) return;
    this.tapBy = 'bot';
    this.m.ball.clearTrail();
    this.m.ball.setComboTrail(EVO_BALL.purple);
    const h = this.m.headPos(this.m.bot);
    this.m.popText(h.x, h.y - 10, 'EVOLUCIÓN', '#d9b3ff', 28);
  }
  /** Tras cada subpaso de la pelota (stageBall): al cruzar la red el golpe evolucionado pega en ella y salta en mini globo. */
  onSubstep(prevX: number, prevVx: number) {
    const by = this.tapBy;
    if (!by) return;
    const m = this.m;
    if (m.phase !== 'rally' || m.lastHitter !== by) {
      this.tapBy = null;
      return;
    }
    const s = m.ball.s;
    const crossed = by === 'player' ? prevX <= NET_X && s.x > NET_X : prevX >= NET_X && s.x < NET_X;
    if (!crossed) return;
    this.tapBy = null;
    s.vx *= TAP.vx;
    s.vy *= TAP.vy;
    s.vz = TAP.vz;
    s.damp = 0.36; // bota bajo, como una cortita
    s.fric = 0.6;
    this.keepLandingIn(s, by);
    // al pegar en la red pasa a BLANCA y gira como el DROP SHOT 0, pero más chico
    m.ball.clearTrail();
    m.ball.setComboTrail(EVO_BALL.white);
    this.spinBy = by;
    this.spinUntil = m.time.now + EVO_BALL.spinMs;
    // (18-12-2026, usuario) solo el golpe sordo de la red: el 'golpe-fuerte' de aquí sonaba como un segundo golpe al tocar la red
    m.netView.hit(s.y, s.z, prevVx);
    const p = project(s.x, s.y, s.z);
    const ring = m.add.circle(p.sx, p.sy, 14 * p.s, 0xb06bff, 0).setStrokeStyle(4, 0xe3ccff, 0.9).setDepth(p.sy + 20).setBlendMode(Phaser.BlendModes.ADD);
    m.tweens.add({ targets: ring, scale: 3.4, alpha: 0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }
  /**
   * (18-12-2026, usuario: "el defensivo SIEMPRE cae dentro") tras pegar en la red, el primer bote de la cortita queda dentro de la cancha
   * rival (individuales, con LAND_MARGIN): si la caída calculada sale por el ancho (y) o el largo (x), se corrige la velocidad para botar en el
   * borde de dentro. Antes, con el golpe cruzado (el jugador lejos del centro), la mitad de su vy lo sacaba por el lado. Mismo cálculo en los
   * dos teléfonos del online (depende solo de la pelota).
   */
  private keepLandingIn(s: BallState, by: 'player' | 'bot') {
    const G = s.g ?? GRAVITY;
    const z = Math.max(0, s.z);
    const t = (s.vz + Math.sqrt(s.vz * s.vz + 2 * G * z)) / G;
    if (!(t > 0.01)) return;
    const ay = s.ay ?? 0;
    const landY = s.y + s.vy * t + 0.5 * ay * t * t;
    const y = Phaser.Math.Clamp(landY, COURT.top + LAND_MARGIN, COURT.bottom - LAND_MARGIN);
    if (y !== landY) s.vy = (y - s.y - 0.5 * ay * t * t) / t;
    const [xMin, xMax] = by === 'player' ? [NET_X + LAND_MARGIN, COURT.right - LAND_MARGIN] : [COURT.left + LAND_MARGIN, NET_X - LAND_MARGIN];
    const landX = s.x + s.vx * t;
    const x = Phaser.Math.Clamp(landX, xMin, xMax);
    if (x !== landX) s.vx = (x - s.x) / t;
    this.m.diag?.log('def-evo-land', { x: Math.round(x), y: Math.round(y), fixX: x !== landX, fixY: y !== landY });
  }
  /** Cada cuadro (con el DROP SHOT 0): el giro de la cortita evolucionada mientras siga su pelota. */
  tick(dt: number) {
    const by = this.spinBy;
    if (!by) return;
    const m = this.m;
    if (m.phase !== 'rally' || m.lastHitter !== by || m.time.now > this.spinUntil) return this.endSpin();
    this.spinFx ??= new DropZeroFx(m, EVO_BALL.spin);
    this.spinFx.update(dt, m.ball.s, true, m.ball.sprite.visible);
  }
  private endSpin() {
    // la estela blanca solo se quita si la pelota sigue siendo la del golpe evolucionado (si ya la devolvieron, su golpe trae su propia estela)
    if (this.spinBy && this.m.lastHitter === this.spinBy) this.m.ball.setComboTrail(null);
    this.spinBy = null;
    this.spinFx?.hide();
  }
}