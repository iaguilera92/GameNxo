import fs from 'node:fs';
const R = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/frontend/src/';
const apply = (f, edits) => {
  const F = R + f;
  let src = fs.readFileSync(F, 'utf8');
  const crlf = src.includes('\r\n');
  src = src.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    const n = src.split(a).length - 1;
    if (n !== 1) throw new Error(`${f} match ${n}: ${a.slice(0, 80)}`);
    src = src.replace(a, b);
  }
  if (crlf) src = src.replace(/\n/g, '\r\n');
  fs.writeFileSync(F, src);
};
apply('scenes/MatchScene.ts', [
  [
    "() => this.g6Mark(this.activateDash())); // (27-11-2026) nivel 6, P1: cuenta si lo usaste",
    "() => this.g6Mark(this.dashPress())); // (27-11-2026) nivel 6, P1: cuenta si lo usaste\n    this.dashBtn.onNotReady = () => this.defGuided() || this.defFail('player', 'cool'); // (07-12-2026) pulsado recargando",
  ],
  // activateDash: sin sus avisos propios (los da dashPress, una vez cada 5 s)
  [
    "    if (this.player.racket) return this.noRacketHint();\n    if (this.serveLock) return this.serveLockHint();\n    if (this.phase !== 'rally' || this.lastHitter !== 'bot' || this.player.vanished) {\n      this.popText(this.headPos(this.player).x, this.headPos(this.player).y, 'Espera la pelota', '#cfe0ff', 24);\n      return false;\n    }\n    // poder DESTELLO del defensivo",
    "    // (07-12-2026) sin raqueta, durante el saque o sin pelota que devolver: el aviso lo da dashPress (breve y una vez cada 5 s)\n    if (this.player.racket || this.serveLock) return false;\n    if (this.phase !== 'rally' || this.lastHitter !== 'bot' || this.player.vanished) return false;\n    // poder DESTELLO del defensivo",
  ],
  [
    '  // ---------------------------------------------------------------- habilidades\n  /** DASH: desaparece y reaparece donde llegará la pelota. */\n',
    `  // ---------------------------------------------------------------- habilidades
  /**
   * (07-12-2026, usuario) DEFENSIVO que no se activa: un texto breve sobre el personaje con el motivo, como mucho uno cada 5 s por personaje (no
   * se repite aunque se pulse muchas veces). El tuyo también lo ve el rival online ('def-fail'); el del rival online llega por la red y el del bot
   * sale cuando lo usó y no llegó a la pelota.
   */
  private defFailAt: Record<Who, number> = { player: -1e9, bot: -1e9 };
  private defFail(who: Who, code: string, remote = false) {
    const text = DEF_FAIL_TEXT[code];
    if (!text || this.phase === 'over') return;
    const now = this.time.now;
    if (now - this.defFailAt[who] < DEF_FAIL_CD_MS) return;
    this.defFailAt[who] = now;
    const a = who === 'player' ? this.player : this.bot;
    const h = this.headPos(a);
    this.popText(h.x, h.y - 10, text, '#ff9aa3', 22);
    if (who === 'player' && !remote && this.net && !this.net2) this.net.sendAction('def-fail', { c: code });
  }
  /** pausas del tutorial y momentos guiados en que el DEFENSIVO está bloqueado a propósito: sin aviso */
  private defGuided() {
    return !!(this.remateCine || this.remateFall || this.g8ControlsBlocked() || this.g9Point() || this.l2Freeze || this.l2DefLocked() || this.g4Point() !== null || this.g5Point() !== null ||
      this.g6Point() === 1 || this.g6Point() === 2 || this.g7Point() !== null || this.spKind() || this.paused || this.cineLock || this.duel || !this.unlocked('defensive'));
  }
  /** Botón DEFENSIVO: lo usa y, si no se activó, avisa por qué. */
  private dashPress(): boolean {
    const guided = this.defGuided();
    const pl = this.player;
    const why = pl.racket ? 'racket' : this.serveLock ? 'serve' : this.phase !== 'rally' || this.lastHitter !== 'bot' || pl.vanished ? 'wait' : 'late';
    const ok = this.activateDash();
    if (!ok && !guided && !(this.net2 && getProfile().defensive === 'slowmo')) this.defFail('player', why);
    return ok;
  }

  /** DASH: desaparece y reaparece donde llegará la pelota. */
`,
  ],
  [
    "  private pointTo(w: Who, reason: string, color: string) {\n    if (this.phase !== 'rally') return;\n",
    "  private pointTo(w: Who, reason: string, color: string) {\n    if (this.phase !== 'rally') return;\n    // (07-12-2026) el BOT usó su DEFENSIVO para esta pelota y no llegó: el motivo sobre él\n    if (w === 'player' && this.botDefTry && !this.net && !this.doubles) this.defFail('bot', 'missed');\n    this.botDefTry = false;\n",
  ],
  [
    "  private recordHit(v: Who | null, defensive = false, hitter?: Actor) {\n",
    "  /** (07-12-2026) el BOT usó su DEFENSIVO y aún no golpeó esa pelota */\n  private botDefTry = false;\n  private recordHit(v: Who | null, defensive = false, hitter?: Actor) {\n    if (v === 'bot') this.botDefTry = false;\n",
  ],
  [
    "      if (mv.sprint === 'start') {\n        const dk = this.botKit.defensive;\n",
    "      if (mv.sprint === 'start') {\n        this.botDefTry = true; // (07-12-2026) si no llega a la pelota, avisa (pointTo)\n        const dk = this.botKit.defensive;\n",
  ],
  [
    "  private netApplyAction(a: ActionMsg) {\n",
    "  private netApplyAction(a: ActionMsg) {\n    // (07-12-2026) el DEFENSIVO del rival no se activó: su motivo sobre él (una vez cada 5 s)\n    if (a.kind === 'def-fail') return this.defFail('bot', String(a.data?.c ?? ''), true);\n",
  ],
  [
    "const SPECIAL_IMPACT_HOLD_MS = 800;\n",
    "const SPECIAL_IMPACT_HOLD_MS = 800;\n/** (07-12-2026, usuario) DEFENSIVO que no se activa: motivo breve sobre el personaje, como mucho uno cada DEF_FAIL_CD_MS */\nconst DEF_FAIL_CD_MS = 5000;\nconst DEF_FAIL_TEXT: Record<string, string> = {\n  late: 'NO LLEGA',\n  wait: 'ESPERA LA PELOTA',\n  cool: 'RECARGANDO',\n  racket: 'SIN RAQUETA',\n  serve: 'DESPUÉS DEL RESTO',\n  missed: 'NO LLEGÓ',\n};\n",
  ],
]);
console.log('ok');
