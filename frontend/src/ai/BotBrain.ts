import Phaser from 'phaser';
import { ALLEY, COURT, DASH_COOLDOWN, HIT_MAX_Z, HIT_RANGE, NET_X, PLAYER_SPEED, SHOT_SPEED, SMASH_COOLDOWN, SMASH_SPEED_MULT } from '../config';
import { BotAI } from '../logic/BotAI';
import { INFERNO } from '../logic/InfernoDrive';
import type { BallState, ShotKind } from '../objects/Ball';
import type { BotProfile, BotTier } from './BotProfile';
import { type BotMode, MOOD, isKeyPoint, nextMode } from './BotMood';
import { BOT_PRODUCTION } from './botProduction';

/**
 * Cerebro del rival (IA de partido).
 *
 * Reúne lo que antes vivía dentro de MatchScene:
 *  - movimiento del rival (colocarse para sacar y perseguir la pelota) — con inercia (Etapa 3)
 *  - plan del golpe (a dónde, con qué velocidad y de qué tipo)
 *  - recuperación táctica tras golpear (Etapa 3)
 * y reutiliza `BotAI` (reacción + percepción con ruido + predicción que se corrige).
 *
 * Solo decide: NO toca la física, la puntuación ni las animaciones. La escena aplica el resultado
 * (aimShot, setKind, setMoving…). Mismas fórmulas y mismo orden de llamadas al azar que antes.
 *
 * Próximas etapas (ver auditoría): perfiles de dificultad, percepción con ruido, re-predicción,
 * movimiento con inercia, estrategia de golpes y modos NORMAL / CONCENTRADO / COMPETITIVO.
 */

const rand = Phaser.Math.FloatBetween;
const clamp = Phaser.Math.Clamp;
const LAT_C = (COURT.top + COURT.bottom) / 2;

/** Movimiento con inercia del rival (en múltiplos de su velocidad máxima por segundo). */
const MOVE = {
  accel: 10, // llega a su velocidad máxima en ~0,1 s
  decel: 9, // frena algo más rápido de lo que arranca
  arrive: 3, // px: radio en el que se considera "llegado"
  runAnim: 28, // px/s: por encima se ve corriendo
  recoverFollow: 0.35, // recuperación: fracción hacia el lateral al que mandó su golpe
};

/** Posición/estado del rival que el cerebro puede mover. */
export interface BotBody {
  x: number;
  y: number;
  stun: number;
}

/** Límites de movimiento del rival (en coordenadas de cancha). */
export interface BotBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  /** (19-11-2026) 2v2: cancha de DOBLES (los tiros también apuntan a los pasillos) */
  wide?: boolean;
}

export interface BotTickInput {
  dt: number;
  /** fase del partido */
  phase: string;
  /** el rival es quien saca este punto */
  botServes: boolean;
  /** el rival se está colocando para sacar (antes de lanzar) */
  servePositioning: boolean;
  /** lateral donde quiere sacar */
  serveY: number;
  ball: BallState;
  /** (Claude) saque o su resto en juego: sin habilidades (no decide DASH) */
  noAbilities?: boolean;
  /** Durante el saque las recargas de ambos equipos quedan congeladas. */
  freezeCooldowns?: boolean;
  /** Punto de espera o de intercepción durante el resto de dobles. */
  returnTarget?: { x: number; y: number };
  /** Pelota abierta que el rival persigue desde la red. */
  chaseTarget?: { x: number; y: number };
  /**
   * (09-12-2026, usuario) s que tarda SU DEFENSIVO (dash, destello, sombra…) en llevarlo de `from` a `to`. Con él, antes de lanzarlo
   * comprueba que llega a la pelota; si no llega, no lo gasta (la escena avisa NO LLEGÓ). Sin él, como antes.
   */
  defensiveEta?: (from: { x: number; y: number }, to: { x: number; y: number }) => number;
  /**
   * (09-12-2026, usuario: "lo activó antes y se fue para atrás") false = la pelota aún no llegó a la zona del DEFENSIVO (casi la mitad de su cuadro de
   * saque): espera para decidir (allí la pelota se queda quieta y va a buscarla). Sin él (red / 2v2), como antes.
   */
  defReady?: boolean;
  /**
   * (16-12-2026, usuario: "dice NO LLEGÓ y estaba en rango") la pelota llegará a la zona donde su DEFENSIVO la retiene (botHoldReachable): con
   * él llega siempre (la pelota lo espera), aunque no haya punto de intercepción a su profundidad
   */
  defHold?: boolean;
  /** (09-12-2026, usuario: "se pausó y fue caminando") la pelota está retenida por su DEFENSIVO: sigue a la velocidad del DASH hasta llegar a ella */
  keepDash?: boolean;
}

export interface BotTickResult {
  moving: boolean;
  /** DASH del rival: empieza / termina el sprint en este paso */
  sprint?: SprintEvt;
  /** con sprint 'end': terminó llegando al punto (la escena pone la frenada); false = cortado lejos (sigue corriendo) */
  landed?: boolean;
  /** dirección lateral en pantalla (para la animación de carrera) */
  dirX: number;
  /** ya está colocado y pasó la espera: la escena lanza la pelota */
  readyToToss: boolean;
}

/** Tipo de golpe que elige el rival. */
export type ShotIntent = 'normal' | 'deep' | 'angle' | 'drop' | 'lob';

/** Lo que el rival "ve" al golpear. */
export interface ShotContext {
  playerX: number;
  playerY: number;
  botX: number;
  botY: number;
}

export interface ShotPlan {
  tx: number;
  ty: number;
  speed: number;
  kind: ShotKind;
  /** margen sobre la red para aimShot (globo = alto) */
  margin: number;
  intent: ShotIntent;
  /** calidad del contacto 0..1 */
  quality: number;
  /** SMASH del rival: bola de fuego (si la tocas, quedas aturdido) */
  power?: boolean;
  /** ULTI del rival (INFERNO DRIVE): además de `power`, la escena pone la esfera de fuego y los efectos del poder */
  ulti?: boolean;
  /** DROP SHOT 0 del rival: dejada con efecto hacia atrás (al botar en tu campo vuelve a su cancha y es su punto) */
  dropZero?: boolean;
}

/** Estrategia de golpes (Etapa 4). */
const STRAT = {
  /** hasta esta fracción del alcance el contacto es limpio; más lejos, estirado */
  cleanReach: 0.55,
  /** con calidad por debajo de esto se defiende (globo / normal, sin riesgos) */
  defensiveBelow: 0.35,
  /** riesgo relativo de fallar cada golpe */
  risk: { normal: 1, deep: 1.25, angle: 1.4, drop: 0.8, lob: 0.7 } as Record<ShotIntent, number>,
  /** DROP SHOT 0 (dejada con efecto hacia atrás): calidad mínima y probabilidad al elegir dejada */
  dropZero: { minQuality: 0.75, chance: 0.4 },
  /** probabilidad de fallo = outChance × riesgo × (outBase + outBadContact × (1 − calidad)) */
  outBase: 0.6,
  outBadContact: 1.1,
};

/**
 * Habilidades del rival (como el jugador): DEFENSIVO (DASH: sprint cuando no llega), ESPECIAL (SMASH: bola de fuego)
 * y ULTI (INFERNO: se carga con 3 puntos ganados, como la tuya).
 * Por tramo: `dash` / `smash` / `ulti` = probabilidad de usarla cuando la situación lo pide (0 = no la tiene);
 * `cd` = multiplicador del enfriamiento (los flojos tardan más en recargar). Todos los tramos tienen ESPECIAL y ULTI
 * (si no, contra rivales de nivel bajo nunca se verían); los más flojos la usan menos.
 * power = velocidad de sus tiros de poder (ESPECIAL y ULTI) respecto a SMASH_AI.speedK: los niveles bajos los lanzan más
 * lentos para que un jugador nuevo pueda alcanzarlos (medido con tools/sim-balance.mjs: a velocidad completa, el
 * ESPECIAL del nivel más bajo ganaba el 99 % de los puntos en que lo usaba; con 0,7 baja a ~60 %).
 */
const ABIL: Record<BotTier, { dash: number; smash: number; ulti: number; cd: number; power: number }> = {
  principiante: { dash: 0, smash: 0.2, ulti: 0.4, cd: 1.6, power: 0.7 },
  facil: { dash: 0.4, smash: 0.3, ulti: 0.55, cd: 1.4, power: 0.75 },
  normal: { dash: 0.65, smash: 0.42, ulti: 0.7, cd: 1.2, power: 0.85 },
  dificil: { dash: 0.85, smash: 0.55, ulti: 0.85, cd: 1, power: 0.9 },
  experto: { dash: 1, smash: 0.7, ulti: 1, cd: 0.85, power: 1 },
};
const DASH_AI = {
  /** se lanza si al punto previsto le faltan más de estos s a su velocidad normal */
  needS: 0.62,
  /** duración del sprint (s) y multiplicador de velocidad */
  time: 0.34,
  mult: 2.4,
  /**
   * Solo animación: a esta distancia (px) del punto el sprint termina con la frenada de la hoja. A 2,4× empieza a frenar
   * a ~40 px y le quedan ~0,1 s, lo que dura la frenada. La velocidad extra sigue hasta acabar `time` (mismo juego).
   */
  landDist: 30,
  /** (09-12-2026) margen (s) al comprobar si llega con el DEFENSIVO: aceleración, frenada y el golpe */
  etaSlack: 0.08,
};
const SMASH_AI = {
  /**
   * contacto mínimo para intentarlo. 0 = sin exigencia: el rival golpea en cuanto la pelota entra en su alcance, así que su
   * calidad de contacto casi nunca pasa de 0,15 (medido con tools/sim-balance.mjs: 100 % de los golpes < 0,3). Con 0,6 el
   * ESPECIAL no salía nunca.
   */
  minQuality: 0,
  /** velocidad respecto al SMASH del jugador (algo menos: que se pueda leer) */
  speedK: 0.9,
};
const ULTI_AI = {
  /** contacto mínimo para lanzar la ulti (0 = sin exigencia, por lo mismo que SMASH_AI.minQuality) */
  minQuality: 0,
  /** el desplazamiento de la ulti acerca al rival a la pelota esta fracción de la distancia (como el jugador) */
  moveToBall: 0.35,
};

/** Evento del sprint del DASH en este paso (la escena pone la animación). */
export type SprintEvt = 'start' | 'end' | null;

export class BotBrain {
  /**
   * PRUEBAS del DUELO EN LA RED (temporal; lo enciende MatchScene solo en el primer juego): el rival solo hace peloteo suave
   * hacia ti, sin ESPECIAL, ULTI, DASH, globos ni dejadas ni errores, y sale a volear cerca de la red.
   */
  netPractice = false;
  /** (02-12-2026, usuario) tutorial nivel 9, P1 (COMBO): siempre devuelve bien, suave y hacia el jugador, sin habilidades ni errores */
  safeFeed = false;
  /**
   * (02-12-2026, usuario) tutorial nivel 8, P2 (DESCONCENTRACIÓN): juega normal pero NUNCA falla por su cuenta (ni fuera, ni a la red,
   * ni imprecisión por mal contacto, ni DROP SHOT 0). Solo falla cuando la cuenta llega a 0 (eso lo fuerza MatchScene: rallyForcedShot).
   */
  noErrors = false;
  /** (24-11-2026) probabilidad 0..1 de tirar FUERA el próximo golpe (tutorial que se gana siempre; MatchScene.tutorialGuardPoint) */
  forceOut = 0;
  /** enfriamientos restantes de las habilidades (s) */
  private dashCd = 0;
  private smashCd = 0;
  /** carga de la ULTI: puntos ganados por el rival (INFERNO.pointsToCharge = lista), como la del jugador */
  private ultiCharge = 0;
  /** s que le quedan de sprint (DASH en curso) */
  private dashT = 0;
  /** la animación del sprint sigue en pantalla (termina al llegar al punto o al acabar dashT) */
  private dashAnim = false;
  /** ya decidió si usar el DASH para la pelota que viene */
  private dashDecided = false;
  /**
   * usó el DEFENSIVO para la pelota que viene: como el tuyo, la devolución es más segura (MatchScene le da DASH_REACH de
   * alcance extra al pasar la pelota). Se apaga con la pelota siguiente y en cada punto.
   */
  dashBall = false;
  /** (09-12-2026, usuario) para la pelota que viene quería el DEFENSIVO pero no llegaba ni con él: no lo usó (la escena muestra NO LLEGÓ si pierde el punto) */
  dashHopeless = false;
  /** (09-12-2026) última decisión del DEFENSIVO (solo diagnóstico: MatchScene la escribe en el log de localhost y la pone a null) */
  lastDash: {
    forced: boolean; need: number; why: string; body: { x: number; y: number }; target: { x: number; y: number };
    plan: { x: number; y: number; t: number } | null; eta: number | null; speed: number;
  } | null = null;
  private wasReading = false;
  /** (05-12-2026) REMATE_RESCUE (MatchScene): recogió la raqueta con tu SUPER SMASH en juego: usa el DEFENSIVO ya si lo tiene listo */
  private forceDash = false;
  forceDefensive() {
    this.forceDash = true;
  }
  /**
   * (23-11-2026, usuario) 2v2 contra bots: usa cada habilidad (DEFENSIVO, ESPECIAL, ULTI) EN CUANTO PUEDE, sin sorteo, y con las
   * recargas del jugador (DASH_COOLDOWN, SMASH_COOLDOWN; la ULTI se carga con 3 puntos). La potencia de sus tiros sigue la de su nivel.
   */
  eager = false;
  /** (05-12-2026, usuario) BOT PRODUCCIÓN (ai/botProduction.ts): también tira globos y cortitas; lo enciende MatchScene */
  production = false;
  private get abil() {
    const a = ABIL[this.profile?.tier ?? 'normal'];
    return this.eager ? { ...a, dash: 1, smash: 1, ulti: 1, cd: 1 } : a;
  }
  /** Avanza las recargas (la llama tick; el aliado del 2v2, que no usa tick, la llama la escena). */
  tickCooldowns(dt: number) {
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.smashCd = Math.max(0, this.smashCd - dt);
  }
  /** (03-12-2026, usuario) recargas nunca más cortas que las del jugador (DEFENSIVO 8 s, ESPECIAL 20 s): el experto usaba 0,85 */
  private get cdK(): number {
    return Math.max(1, this.abil.cd);
  }
  /** ¿DEFENSIVO listo? (recarga cumplida y su nivel lo usa) */
  get dashReady(): boolean {
    return !this.netPractice && !this.safeFeed && this.dashCd <= 0 && this.abil.dash > 0;
  }
  /** Gasta el DEFENSIVO (empieza su recarga). Para el aliado del 2v2, que decide su DEFENSIVO en la escena. */
  useDash() {
    this.dashCd = DASH_COOLDOWN * this.cdK;
  }
  /** reacción + predicción (implementación existente, reutilizada) */
  readonly ai: BotAI;
  /** espera antes de lanzar el saque (s); la fija la escena con el plan de saque */
  serveWait = 0;
  /** velocidad actual del rival (movimiento con inercia) */
  private vel = { x: 0, y: 0 };
  private _mode: BotMode = 'normal';
  /** últimos golpes elegidos (para variar) */
  private lastIntents: [ShotIntent | undefined, ShotIntent | undefined] = [undefined, undefined];

  /**
   * @param profile perfil de dificultad del rival (src/ai/BotProfile.ts). Sin perfil, la dificultad
   *                por defecto de config (BOT_DIFFICULTY), como antes.
   */
  /** ancho de JUEGO donde apunta sus tiros (1v1: individuales; 2v2: dobles, `bounds.wide`) */
  private readonly cTop: number;
  private readonly cBot: number;
  private readonly halfW: number;

  constructor(
    private readonly bounds: BotBounds,
    readonly profile?: BotProfile,
  ) {
    const m = bounds.wide ? ALLEY : 0;
    this.cTop = COURT.top - m;
    this.cBot = COURT.bottom + m;
    this.halfW = (COURT.bottom - COURT.top) / 2 + m;
    this.ai = new BotAI(profile?.difficulty);
    // el SMASH no está listo desde el primer punto (tarda medio enfriamiento)
    this.smashCd = SMASH_COOLDOWN * 0.5 * this.cdK;
  }

  /** El rival ganó un punto: +1 de carga de la ULTI (hasta el máximo). */
  onPointWon() {
    this.ultiCharge = Math.min(INFERNO.pointsToCharge, this.ultiCharge + 1);
  }

  /** ULTI cargada (se consume al lanzarla: planShot con `ulti`). */
  get ultiReady() {
    return this.ultiCharge >= INFERNO.pointsToCharge;
  }

  /** Puntos de carga de la ULTI (para pruebas). */
  get ultiPoints() {
    return this.ultiCharge;
  }

  /**
   * Calidad del contacto (0..1): lo estirado que llega a la pelota (mismo cálculo de alcance que el juego) y la altura.
   * La usan planShot y wantsUlti.
   */
  private contactQuality(ball: BallState, ctx: ShotContext): number {
    const cdx = ball.x - (ctx.botX - 15);
    const cdy = (ball.y - ctx.botY) * 1.25;
    const stretch = Math.hypot(cdx, cdy) / HIT_RANGE;
    let q = 1 - clamp((stretch - STRAT.cleanReach) / (1 - STRAT.cleanReach), 0, 1);
    if (ball.z > HIT_MAX_Z * 0.75) q *= 0.8;
    return q;
  }

  /**
   * ¿Lanza la ULTI con este golpe? Cargada, con buen contacto y según su tramo (más a menudo en puntos con tensión).
   * La escena lo pregunta UNA vez por golpe, cuando la pelota ya está a su alcance; si es true, hace la cinemática y
   * luego llama a planShot(…, true).
   */
  wantsUlti(ball: BallState, ctx: ShotContext): boolean {
    if (this.netPractice || this.safeFeed || !this.ultiReady || this.abil.ulti <= 0) return false;
    if (this.contactQuality(ball, ctx) < ULTI_AI.minQuality) return false;
    const mood = this._mode === 'competitivo' ? 1.2 : this._mode === 'concentrado' ? 1.1 : 1;
    return Math.random() < Math.min(1, this.abil.ulti * mood);
  }

  /** Fracción de la distancia a la pelota que avanza el rival durante el desplazamiento de la ULTI. */
  get ultiMoveToBall() {
    return ULTI_AI.moveToBall;
  }

  /** Modo de comportamiento del punto en curso (NORMAL / CONCENTRADO / COMPETITIVO). */
  get mode(): BotMode {
    return this._mode;
  }

  /**
   * Empieza un punto: sortea el modo (con persistencia y más concentración en puntos clave) y aplica
   * su impulso a la dificultad. Pruebas: localStorage 'dev.botMode' fuerza un modo y
   * 'dev.botDebug' = '1' lo muestra en la consola.
   */
  onPointStart(points: readonly [number, number], games: readonly [number, number]) {
    const key = isKeyPoint(points, games);
    let mode = nextMode(this._mode, key);
    const forced = devFlag('dev.botMode');
    if (forced === 'normal' || forced === 'concentrado' || forced === 'competitivo') mode = forced;
    this._mode = mode;
    this.forceDash = false;
    this.ai.setBoost(MOOD.boost[mode]);
    this.dashT = 0;
    this.dashDecided = false;
    this.dashBall = false;
    this.dashHopeless = false;
  }

  /** (09-12-2026) s que tarda el sprint del DASH (DASH_AI.mult durante DASH_AI.time y luego su velocidad normal) en ir de `from` a `to`. */
  sprintEta(from: { x: number; y: number }, to: { x: number; y: number }) {
    const d = Math.max(0, Math.hypot(to.x - from.x, to.y - from.y) - HIT_RANGE * 0.4); // le basta tener la pelota a su alcance
    const v = this.ai.speed;
    const fast = v * DASH_AI.mult * DASH_AI.time;
    return d <= fast ? d / (v * DASH_AI.mult) : DASH_AI.time + (d - fast) / v;
  }

  /** Dificultad actual (0..1). */
  get difficulty() {
    return this.ai.d;
  }

  /** Un paso de movimiento del rival. Muta `body` (x, y, stun) igual que antes hacía la escena. */
  tick(body: BotBody, inp: BotTickInput): BotTickResult {
    const { dt, phase } = inp;
    if (body.stun > 0) body.stun -= dt;
    const frozen = body.stun > 0 || phase === 'over' || phase === 'intro' || ((phase === 'serve' || phase === 'toss') && inp.botServes);
    if (phase === 'rally' && !inp.returnTarget) this.ai.update(dt, inp.ball);
    if (phase !== 'intro' && phase !== 'over' && !inp.freezeCooldowns) this.tickCooldowns(dt);
    // DASH: al empezar a leer cada golpe tuyo decide UNA vez si sprinta (no llegaría a tiempo)
    let sprint: SprintEvt = null;
    const reading = phase === 'rally' && !inp.returnTarget && this.ai.reading;
    if (reading && !this.wasReading) {
      this.dashDecided = false;
      this.dashBall = false; // pelota nueva: el DEFENSIVO de la anterior ya no cuenta
      this.dashHopeless = false;
    }
    this.wasReading = reading;
    // espera a que tu SMASH salga hacia él y (10-12-2026, usuario) a que pase la zona del DEFENSIVO (defReady), como el tuyo: no responde pegado a la red
    const forced = this.forceDash && !frozen && phase === 'rally' && inp.ball.vx > 0 && inp.defReady !== false;
    if (forced) this.forceDash = false;
    // (16-12-2026, usuario: "el defensivo debe usarse sí o sí si estamos en rango, es la habilidad para salvar un punto") ya no decide UNA
    // sola vez ni con un sorteo: mientras viene la pelota (y su DEFENSIVO está listo) mira en cada cuadro si llega CORRIENDO; si no llega y con
    // el DEFENSIVO sí, lo usa siempre. Antes: decidía al entrar la pelota en su zona y, con el sorteo (normal 65 %) o una lectura que luego
    // cambiaba (bote, efecto), no lo usaba y perdía el punto
    if (forced || (reading && !this.dashBall && !frozen && inp.defReady !== false)) {
      const first = !this.dashDecided;
      this.dashDecided = true;
      const target = inp.chaseTarget ?? this.ai.target;
      const need = Math.hypot(target.x - body.x, target.y - body.y) / this.ai.speed;
      const plan = inp.defensiveEta ? BotAI.intercept(inp.ball, body.x) : undefined;
      // ¿llega corriendo? con el punto donde la pelota cruza su profundidad: lo que tarda en tenerla a su alcance contra lo que le falta a la
      // pelota; sin ese punto, el umbral de siempre
      const runLate = plan ? Math.max(0, Math.hypot(plan.x - body.x, plan.y - body.y) - HIT_RANGE * 0.8) / this.ai.speed + DASH_AI.etaSlack > plan.t : need > DASH_AI.needS;
      const able = !inp.noAbilities && !this.netPractice && !this.safeFeed && this.dashCd <= 0 && this.abil.dash > 0;
      const wants = able && (forced || runLate);
      // antes de gastarlo: ¿con SU DEFENSIVO llega antes que la pelota? Con la pelota que llega a su zona de retención, siempre (lo espera)
      const reachable = !wants || !inp.defensiveEta || !!inp.defHold || !plan || inp.defensiveEta(body, plan) + DASH_AI.etaSlack <= plan.t;
      this.dashHopeless = wants && !reachable;
      // (09-12-2026, usuario) diagnóstico (MatchScene lo escribe en _temp/logs/bot-defensivo.txt solo en localhost): la 1.ª lectura y cuando lo usa
      if ((first || (wants && reachable)) && (forced || runLate)) {
        const why = wants ? (reachable ? 'USA' : 'NO-LLEGA') : inp.noAbilities ? 'sin-habilidades' : this.netPractice ? 'practica-red' : this.safeFeed ? 'safeFeed'
          : this.dashCd > 0 ? `recarga ${this.dashCd.toFixed(1)}s` : 'sorteo';
        this.lastDash = {
          forced, need, why, body: { x: body.x, y: body.y }, target: { x: target.x, y: target.y },
          plan: plan ?? null, eta: plan && inp.defensiveEta ? inp.defensiveEta(body, plan) : null, speed: this.ai.speed,
        };
      }
      if (wants && reachable) {
        this.dashT = DASH_AI.time;
        this.dashCd = DASH_COOLDOWN * this.cdK;
        this.dashAnim = true;
        this.dashBall = true;
        // con el DEFENSIVO lee bien la pelota y sprinta a donde cruza su profundidad (si no, iba a un punto errado o detrás
        // de su límite de cancha y no llegaba)
        this.ai.sharpen(inp.ball, body.x);
        sprint = 'start';
      }
    }
    if (inp.keepDash && this.dashBall && !frozen) {
      this.dashT = Math.max(this.dashT, dt * 2);
      if (!this.dashAnim && sprint !== 'start') this.dashAnim = true;
    }
    if (this.dashT > 0 && sprint !== 'start') {
      this.dashT -= dt;
      if (this.dashT <= 0 || frozen) {
        this.dashT = 0;
        if (this.dashAnim) sprint = 'end';
        this.dashAnim = false;
      }
    }

    if (inp.botServes && phase === 'serve' && inp.servePositioning) {
      // se coloca sobre su línea de fondo y, pasado un momento, lanza la pelota
      const dy = inp.serveY - body.y;
      const step = Math.min(Math.abs(dy), PLAYER_SPEED * 0.35 * dt);
      body.y += Math.sign(dy) * step;
      this.serveWait -= dt;
      return { moving: Math.abs(dy) > 3, dirX: dy, readyToToss: this.serveWait <= 0 && Math.abs(dy) <= 3 };
    }
    if (frozen) {
      this.vel.x = this.vel.y = 0;
      return { moving: false, dirX: 0, readyToToss: false, sprint };
    }

    // persigue el punto que predijo BotAI, con inercia: acelera, corre y frena al llegar
    const dashing = this.dashT > 0;
    const max = this.ai.speed * (dashing ? DASH_AI.mult : 1);
    const accel = max * MOVE.accel * (dashing ? 2 : 1);
    const decel = max * MOVE.decel;
    const target = inp.returnTarget ?? inp.chaseTarget ?? this.ai.target;
    const dx = target.x - body.x;
    const dy = target.y - body.y;
    const dist = Math.hypot(dx, dy);
    // velocidad deseada: máxima lejos; al acercarse, la que permite frenar justo en el punto
    const want = dist > MOVE.arrive ? Math.min(max, Math.sqrt(2 * decel * (dist - MOVE.arrive))) : 0;
    const wx = dist > 0.001 ? (dx / dist) * want : 0;
    const wy = dist > 0.001 ? (dy / dist) * want : 0;
    let ax = wx - this.vel.x;
    let ay = wy - this.vel.y;
    const dv = Math.hypot(ax, ay);
    const lim = (want > Math.hypot(this.vel.x, this.vel.y) ? accel : decel) * dt;
    if (dv > lim) {
      ax *= lim / dv;
      ay *= lim / dv;
    }
    this.vel.x += ax;
    this.vel.y += ay;
    const x0 = body.x;
    const y0 = body.y;
    body.x += this.vel.x * dt;
    body.y += this.vel.y * dt;
    // (03-12-2026) fuera de sus límites (p. ej. tras el paso hasta una pelota abierta al golpear) no sale más, pero VUELVE CAMINANDO (antes saltaba
    // de golpe al borde)
    const cx = clamp(body.x, Math.min(this.bounds.xMin, x0), Math.max(this.bounds.xMax, x0));
    const cy = clamp(body.y, Math.min(this.bounds.yMin, y0), Math.max(this.bounds.yMax, y0));
    if (cx !== body.x) this.vel.x = 0;
    if (cy !== body.y) this.vel.y = 0;
    body.x = cx;
    body.y = cy;
    const sp = Math.hypot(this.vel.x, this.vel.y);
    // DASH: al llegar al punto, la animación del sprint termina con la frenada (la velocidad extra sigue hasta dashT)
    const near = Math.hypot(target.x - body.x, target.y - body.y) <= DASH_AI.landDist;
    let landed = sprint === 'end' && near;
    if (this.dashAnim && sprint === null && near) {
      this.dashAnim = false;
      sprint = 'end';
      landed = true;
    }
    return { moving: sp > MOVE.runAnim, dirX: this.vel.y, readyToToss: false, sprint, landed }; // +y de cancha = derecha en pantalla
  }

  /**
   * El rival acaba de golpear con este plan: se recoloca (recuperación táctica) un poco hacia el lado
   * al que mandó la pelota, que es desde donde le van a devolver; no siempre al centro.
   */
  onShot(shot: ShotPlan) {
    const ty = clamp(shot.ty, this.cTop, this.cBot);
    const hy = this.ai.home.y; // 1v1: el medio (LAT_C), como siempre; 2v2: el centro de su mitad
    this.ai.onBotHit(hy + (ty - hy) * MOVE.recoverFollow);
  }

  /**
   * Estrategia del golpe (Etapa 4). Tres pasos:
   *  1. CALIDAD DE CONTACTO (0..1): llegar estirado o con la pelota alta empeora el golpe (error humano real).
   *  2. ELECCIÓN DEL GOLPE según lo que hace el jugador y la dificultad: normal, profundo, cruzado,
   *     dejada o globo; con variedad (no repite mucho el mismo) y defensivo si está muy apurado.
   *  3. EJECUCIÓN: destino, velocidad y margen sobre la red; con error según la calidad y, a veces, fuera.
   * Solo decide números: la física la aplica la escena con aimShot, igual que siempre.
   */
  /** ¿Tiene el ESPECIAL listo? (recarga cumplida y su nivel lo usa). Lo usa la escena para el alcance extra. */
  get smashReady(): boolean {
    return !this.netPractice && !this.safeFeed && this.smashCd <= 0 && this.abil.smash > 0;
  }

  /** Probabilidad de usar el ESPECIAL en un golpe (la misma que planShot, según su modo). */
  get smashChance(): number {
    return this.abil.smash * (this._mode === 'competitivo' ? 1.35 : this._mode === 'concentrado' ? 1.15 : 1);
  }

  /**
   * `noPower` (Claude): saque o su resto en juego: no lanza el ESPECIAL con este golpe.
   * `forcePower` (Claude): llegó con el alcance extra del ESPECIAL: este golpe ES el ESPECIAL (si está listo).
   */
  planShot(ball: BallState, ctx: ShotContext, ulti = false, noPower = false, forcePower = false, allowDropZero = true): ShotPlan {
    const ai = this.ai;
    const d = ai.d;
    const away = ctx.playerY > LAT_C ? -1 : 1; // lado contrario al jugador
    const ownLen = NET_X - COURT.left; // largo del campo del jugador

    // 1) calidad de contacto: lo estirado que llega (mismo cálculo de alcance que el juego) y la altura
    const q = this.contactQuality(ball, ctx);

    const depth = (ctx.playerX - COURT.left) / ownLen; // 0 = en su línea de fondo, 1 = en la red

    // (02-12-2026, usuario) peloteo seguro (tutorial): al fondo, hacia donde está el jugador, sin errores
    if (this.safeFeed) {
      this.lastIntents = ['normal', this.lastIntents[0]];
      return {
        tx: NET_X - ownLen * rand(0.55, 0.7),
        ty: clamp(ctx.playerY + rand(-30, 30), this.cTop + 60, this.cBot - 60),
        speed: SHOT_SPEED * 0.8,
        kind: 'normal',
        margin: 40,
        intent: 'normal',
        quality: q,
      };
    }
    // PRUEBAS del duelo en la red: peloteo suave, justo hacia donde está el jugador (que lo pueda volear), sin riesgos
    if (this.netPractice) {
      this.lastIntents = ['normal', this.lastIntents[0]];
      return {
        tx: clamp(ctx.playerX + rand(-40, 10), COURT.left + 60, NET_X - 30),
        ty: clamp(ctx.playerY + rand(-35, 35), this.cTop + 30, this.cBot - 30),
        speed: SHOT_SPEED * 0.6,
        kind: 'normal',
        margin: 38,
        intent: 'normal',
        quality: q,
      };
    }

    // ULTI (INFERNO DRIVE): la escena ya hizo la cinemática; golpe de máxima potencia lejos del jugador. Gasta la carga.
    if (ulti) {
      this.ultiCharge = 0;
      this.lastIntents = ['deep', this.lastIntents[0]];
      return {
        tx: NET_X - ownLen * rand(0.75, 0.92),
        ty: ctx.playerY > LAT_C ? this.cTop + rand(25, 60) : this.cBot - rand(25, 60),
        speed: SHOT_SPEED * SMASH_SPEED_MULT * INFERNO.speedMult * SMASH_AI.speedK * this.abil.power,
        kind: 'normal',
        margin: 6,
        intent: 'deep',
        quality: q,
        power: true,
        ulti: true,
      };
    }

    // SMASH (habilidad): con buen contacto y la habilidad cargada; más a menudo en puntos con tensión
    // (modo COMPETITIVO) o con el jugador en la red (poco tiempo para esquivarla)
    if (!noPower && this.smashCd <= 0 && this.abil.smash > 0 && q >= SMASH_AI.minQuality) {
      const want = this.abil.smash * (this._mode === 'competitivo' ? 1.35 : this._mode === 'concentrado' ? 1.15 : 1) * (depth > 0.5 ? 1.3 : 1);
      if (forcePower || Math.random() < want) {
        this.smashCd = SMASH_COOLDOWN * this.cdK;
        this.lastIntents = ['deep', this.lastIntents[0]];
        return {
          tx: NET_X - ownLen * rand(0.7, 0.9),
          ty: ctx.playerY > LAT_C ? this.cTop + rand(25, 60) : this.cBot - rand(25, 60), // lejos del jugador
          speed: SHOT_SPEED * SMASH_SPEED_MULT * SMASH_AI.speedK * this.abil.power,
          kind: 'normal',
          margin: 6,
          intent: 'deep',
          quality: q,
          power: true,
        };
      }
    }

    // 2) lectura del jugador y elección
    const playerAtNet = depth > 0.6;
    const playerDeep = depth < 0.08;
    const w: Record<ShotIntent, number> = {
      normal: 1,
      deep: 0.55 * d * q,
      angle: 0.45 * ai.aimSkill * q,
      drop: (playerDeep ? 0.6 : 0.06) * d * q,
      // (14-11-2026) el rival NO tira globos (usuario): salían de repente y mal. Peso 0 aquí y en la defensa de abajo.
      lob: 0,
    };
    if (this.production && !this.netPractice && !this.safeFeed) {
      // (05-12-2026, usuario) BOT PRODUCCIÓN: todas las mecánicas (globo, sobre todo con el jugador en la red, y cortita)
      const P = BOT_PRODUCTION.shots;
      w.lob = playerAtNet ? P.lobPlayerAtNet : P.lob;
      w.drop = Math.max(w.drop, playerDeep ? P.dropPlayerDeep : P.drop);
    }
    if (q < STRAT.defensiveBelow) {
      // muy apurado: se defiende (sin riesgos); el globo defensivo es cosa de rivales buenos
      w.deep = w.angle = w.drop = 0;
    }
    // variedad: si los dos últimos fueron iguales, ese golpe pierde peso
    const [a, b] = this.lastIntents;
    if (a && a === b) w[a] *= 0.35;
    const intent = pickWeighted(w);
    this.lastIntents = [intent, a];

    // 3) ejecución
    let dropZero = false;
    let tx: number;
    let ty: number;
    let speed = SHOT_SPEED * (0.82 + 0.3 * d) * (0.85 + 0.15 * q);
    let margin = 18;
    let kind: ShotKind = 'normal';
    const aimed = () => LAT_C + clamp(away * ai.aimSkill * rand(0.4, 1) + rand(-0.4, 0.4) * (1 - ai.aimSkill), -1, 1) * (this.halfW - 28);
    switch (intent) {
      case 'deep': // profundo de ataque
        tx = NET_X - ownLen * rand(0.8, 0.95);
        ty = aimed();
        speed *= 1.12;
        break;
      case 'angle': // cruzado a la línea lateral
        tx = NET_X - ownLen * rand(0.45, 0.75);
        ty = LAT_C + away * rand(0.75, 1) * (this.halfW - 20);
        kind = 'side';
        break;
      case 'drop': // dejada junto a la red
        tx = NET_X - ownLen * rand(0.1, 0.25);
        ty = LAT_C + away * rand(0.2, 0.7) * (this.halfW - 40);
        speed = SHOT_SPEED * 0.78;
        margin = 8;
        kind = 'drop';
        // (14-11-2026) DROP SHOT 0: con buen contacto, a veces la tira con efecto hacia atrás (más los rivales buenos)
        if (allowDropZero && !this.netPractice && !this.noErrors && q >= STRAT.dropZero.minQuality && Math.random() < STRAT.dropZero.chance * Math.min(1, 0.4 + this.abil.smash)) {
          dropZero = true;
          tx = NET_X - ownLen * rand(0.1, 0.2);
          speed = SHOT_SPEED * 0.9;
          margin = 5;
        }
        break;
      case 'lob': // globo alto y profundo (por encima del jugador en la red, o para defenderse)
        tx = NET_X - ownLen * rand(0.82, 0.94);
        ty = LAT_C + away * rand(0.2, 0.8) * (this.halfW - 40);
        speed = SHOT_SPEED * 0.85;
        margin = 75;
        kind = 'lob';
        break;
      default: // normal (el de siempre)
        tx = NET_X - ownLen * rand(0.55, 0.9);
        ty = aimed();
    }
    if (this.noErrors) return { tx, ty, speed, kind, margin: Math.max(margin, 24), intent, quality: q }; // (02-12-2026) nivel 8, P2: sin errores propios
    // imprecisión por mal contacto
    tx += (1 - q) * rand(-60, 60);
    ty += (1 - q) * rand(-90, 90);
    // a veces sale mal: los golpes arriesgados y el mal contacto lo hacen más probable
    // (24-11-2026) `forceOut`: partido del tutorial que se gana siempre (domain/tutorialMatch.ts botForcedOutChance)
    // (17-12-2026, usuario: "el rival usó su DEFENSIVO y la tiró a la red; eso nunca debe pasar") la devolución del DEFENSIVO (dashBall) NUNCA
    // sale mal: el DEFENSIVO es la habilidad que recupera pelotas
    if (!this.dashBall && (Math.random() < this.forceOut || Math.random() < ai.outChance * STRAT.risk[intent] * (STRAT.outBase + STRAT.outBadContact * (1 - q)))) {
      const r = Math.random();
      if (intent === 'drop' || r < 0.33) tx = NET_X + rand(10, 45); // (26-11-2026) a la RED: se queda en su campo
      else if (r < 0.66) tx = COURT.left - rand(15, 55);
      else ty = Math.random() < 0.5 ? this.cTop - rand(15, 45) : this.cBot + rand(15, 45);
    }
    return { tx, ty, speed, kind, margin, intent, quality: q, ...(dropZero ? { dropZero } : {}) };
  }
}

/** Lee una bandera de pruebas de localStorage (null si no hay almacenamiento). */
function devFlag(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Elige una clave al azar según su peso. */
function pickWeighted<K extends string>(w: Record<K, number>): K {
  const keys = Object.keys(w) as K[];
  const total = keys.reduce((s, k) => s + Math.max(0, w[k]), 0);
  let r = Math.random() * total;
  for (const k of keys) {
    r -= Math.max(0, w[k]);
    if (r <= 0) return k;
  }
  return keys[0];
}
