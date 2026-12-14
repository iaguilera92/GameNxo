. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\fx\apocalipsisCine.ts' { param($s)
  $s = Sub $s "import { APOCALIPSIS } from '../logic/EnergyRally';" "import { APOCALIPSIS } from '../logic/EnergyRally';
import { BodyTintFx } from './bodyTintFx';"
  # objetivo: el que la lanza (brilla como fuego al golpear y se ve sobre el negro) y sus pies (de ahí sale la columna); land = la T del rival
  $s = Sub $s "  /** dónde cae el meteorito (los pies de la víctima, en su mitad) */
  land: { x: number; y: number };" "  /** dónde cae el meteorito: la T de la mitad de la víctima */
  land: { x: number; y: number };
  /** (13-12-2026) el que la lanza (brilla como fuego al golpear) y sus pies: de ahí, un poco más abajo, sale la columna de fuego */
  attacker: Phaser.GameObjects.Container;
  feet: { x: number; y: number };"
  $s = Sub $s "  private column?: Phaser.GameObjects.Sprite;
  private columnK = 1;" "  private column?: Phaser.GameObjects.Sprite;
  private columnK = 1;
  private burn?: BodyTintFx;"
  # la columna sale de los pies
  $s = Sub $s "      this.column = scene.add.sprite(tg.ball.x, tg.ball.y, APOC_TEX.columna, 0).setOrigin(0.5, APOC.columnBase).setBlendMode(ADD).setDepth(D + 3).play(APOC_TEX.columnaAnim);
      this.column.setScale(0.01, 1);
    }" "      this.column = scene.add.sprite(tg.feet.x, tg.feet.y + 14, APOC_TEX.columna, 0).setOrigin(0.5, APOC.columnBase).setBlendMode(ADD).setDepth(D + 3).play(APOC_TEX.columnaAnim);
      this.column.setScale(0.01, 0.01);
    }
    // el personaje brilla como fuego al golpear
    this.burn = new BodyTintFx(scene, 0xff5a1a);"
  $s = Sub $s "  /** La víctima va iluminada (por encima del negro) mientras queda oscuridad. */" "  /** Brillo de fuego sobre el que la lanza (golpe al cielo): entra fuerte y se apaga. Se llama tras colocar a los actores. */
  drawBurn() {
    if (!this.burn || this.dead) return;
    const t = this.t;
    const a = t < 80 ? t / 80 : Math.max(0, 1 - (t - 80) / 620);
    if (a <= 0) {
      this.burn.destroy();
      this.burn = undefined;
      return;
    }
    this.burn.update(this.tg.attacker, 0.9 * a, this.tg.attacker.depth + 0.2);
  }

  /** La víctima va iluminada (por encima del negro) mientras queda oscuridad. */"
  $s = Sub $s "  private tickColumn(t: number) {
    const c = this.column;
    if (!c) return;
    const end = APOC.upMs * 0.5 + AP.columnHoldMs + AP.columnThinMs;
    if (t >= end) {
      c.destroy();
      this.column = undefined;
      return;
    }
    // alto: de la raqueta a lo que ya subió la pelota (y luego al borde de arriba); ancho: aparece, se mantiene y se afina
    const reach = Math.min(1, t / (APOC.upMs * 0.5));
    const h = (this.tg.ball.y - this.top + 20) * reach;
    const sy = Math.max(0.01, h / (1024 * APOC.columnBase));
    const thin = Phaser.Math.Clamp((t - APOC.upMs * 0.5 - AP.columnHoldMs) / AP.columnThinMs, 0, 1);
    const sx = this.columnK * Math.min(1, t / 90) * (1 - thin * thin);
    c.setScale(Math.max(0.001, sx), sy).setAlpha(0.95);
  }" "  private tickColumn(t: number) {
    const c = this.column;
    if (!c) return;
    const end = AP.columnUpMs + AP.columnHoldMs + AP.columnThinMs;
    if (t >= end) {
      c.destroy();
      this.column = undefined;
      return;
    }
    // (13-12-2026, usuario) sale de los pies y se dispara hacia arriba FUERTE y RÁPIDO hasta el borde de arriba; luego se va rápido
    // (se afina y se apaga)
    c.setPosition(this.tg.feet.x, this.tg.feet.y + 14);
    const up = Phaser.Math.Clamp(t / AP.columnUpMs, 0, 1);
    const reach = 1 - (1 - up) * (1 - up) * (1 - up);
    const h = (this.tg.feet.y + 14 - this.top + 30) * reach;
    const sy = Math.max(0.01, h / (1024 * APOC.columnBase));
    const thin = Phaser.Math.Clamp((t - AP.columnUpMs - AP.columnHoldMs) / AP.columnThinMs, 0, 1);
    const sx = this.columnK * (0.55 + 0.45 * up) * (1 - thin * thin);
    c.setScale(Math.max(0.001, sx), sy).setAlpha(1 - thin * 0.6);
  }"
  # el cielo: todo el ancho (con margen) y entra cuando ya está oscuro
  $s = Sub $s "    if (!this.sky && t >= AP.darkAt && s.textures.exists(APOC_TEX.cielo) && !this.impacted) {" "    if (!this.sky && t >= AP.skyAt && s.textures.exists(APOC_TEX.cielo) && !this.impacted) {"
  $s = Sub $s "    if (!this.sky || this.impacted) return;
    const k = this.W / 1536;
    const ph = t / 1000;
    // deriva y gira muy lento; la grieta del centro late (copia ADD)
    const x = this.cx + Math.sin(ph * 0.35) * 10;
    const rot = Math.sin(ph * 0.22) * 0.02;
    this.sky.setPosition(x, this.top - 6).setScale(k * 1.04).setRotation(rot).setAlpha(darkIn);
    this.skyGlow!.setPosition(x, this.top - 6).setScale(k * 1.04).setRotation(rot).setAlpha(darkIn * (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(ph * 5.5))));" "    if (!this.sky || this.impacted) return;
    const k = this.skyK;
    const ph = t / 1000;
    const fade = Phaser.Math.Clamp((t - AP.skyAt) / AP.skyMs, 0, 1) * darkIn;
    // (13-12-2026, usuario) arriba, ocupando TODO el ancho (con margen: deriva y gira sin dejar bordes); la grieta del centro late (copia ADD)
    const x = this.cx + Math.sin(ph * 0.35) * 8;
    const rot = Math.sin(ph * 0.22) * 0.012;
    this.sky.setPosition(x, this.top - 24).setScale(k).setRotation(rot).setAlpha(fade);
    this.skyGlow!.setPosition(x, this.top - 24).setScale(k).setRotation(rot).setAlpha(fade * (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(ph * 5.5))));"
  $s = Sub $s "  private riftPos() {
    const k = this.W / 1536;
    return { x: this.cx, y: this.top - 6 + 1024 * k * 1.04 * APOC.riftY };
  }" "  /** escala del cielo: todo el ancho de lo que se ve, con un 18 % de margen */
  private get skyK() {
    return (this.W * 1.18) / 1536;
  }
  private riftPos() {
    return { x: this.cx, y: this.top - 24 + 1024 * this.skyK * APOC.riftY };
  }"
  $s = Sub $s "    const k = this.W / 1536;
    const skyH = 1024 * k;" "    const skyH = 1024 * this.skyK;"
  # el meteorito: grande desde el principio, baja lento y frena en la T
  $s = Sub $s "    // nace de la grieta del cielo, crece de chico a TODO EL ANCHO (acelerando: viene hacia la cámara) y baja hasta posarse sobre la víctima
    const g = u * u * u;
    const width = this.W * (0.05 + 0.95 * g);
    const k = width / APOC.rockPx;
    const R = width / 2;
    const from = this.riftPos();
    const endY = tg.land.y - R * 0.35;
    const e = u * u;
    const y = from.y + (endY - from.y) * e;" "    // (13-12-2026, usuario) nace GRANDE de la grieta del cielo y baja LENTO hasta tocar la T del rival, frenando al final; crece un poco
    const g = u * u * u; // para el temblor y la estela, que crecen a medida que se acerca
    const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; // arranca suave, baja y frena al llegar
    const width = this.W * (AP.meteorFrom + (AP.meteorTo - AP.meteorFrom) * e);
    const k = width / APOC.rockPx;
    const R = width / 2;
    const from = this.riftPos();
    const endY = tg.land.y - R * 0.92; // el borde de abajo de la roca toca la T
    const y = from.y + (endY - from.y) * e;"
  $s = Sub $s "      cam.shake(160, 0.0015 + 0.012 * g);" "      cam.shake(160, 0.004 + 0.02 * g);"
  $s = Sub $s "      this.rock.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(Math.min(1, u * 12));
      this.rockGlow!.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(Math.min(1, u * 12) * (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(ph * 7.5))));" "      this.rock.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(Math.min(1, u * 8));
      this.rockGlow!.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(Math.min(1, u * 8) * (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(ph * 7.5))));"
  $s = Sub $s "    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / APOC.fireHolePx).setAlpha(Math.min(1, u * 12));" "    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / APOC.fireHolePx).setAlpha(Math.min(1, u * 8));
    this.lastRockW = width;"
  $s = Sub $s "  private nextPuff = 0;" "  private nextPuff = 0;
  /** ancho del meteorito en el último cuadro (la explosión sale un poco más grande) */
  private lastRockW = 0;"
  # impacto: temblor más fuerte y la explosión más grande que el meteorito
  $s = Sub $s "    cam.shake(650, 0.03);" "    cam.shake(900, 0.045);"
  $s = Sub $s "      const ex = s.add.sprite(tg.land.x, tg.land.y, APOC_TEX.exp1, 0).setOrigin(0.5, APOC.expOriginY).setScale(this.W / 768).setDepth(D + 10);" "      // (13-12-2026, usuario) un poco más grande que el meteorito
      const ex = s.add.sprite(tg.land.x, tg.land.y, APOC_TEX.exp1, 0).setOrigin(0.5, APOC.expOriginY).setScale(((this.lastRockW || this.W * AP.meteorTo) * AP.expK) / 768).setDepth(D + 10);"
  # cierre: el brillo
  $s = Sub $s "  destroy() {
    this.dead = true;" "  destroy() {
    this.dead = true;
    this.burn?.destroy();
    this.burn = undefined;"
  $s = Sub $s "  releaseCrater() {
    if (this.released || this.dead) return;
    this.released = true;" "  releaseCrater() {
    if (this.released || this.dead) return;
    this.released = true;
    this.burn?.destroy();
    this.burn = undefined;"
  $s }
"ok"
