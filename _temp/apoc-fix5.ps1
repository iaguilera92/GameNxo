. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\logic\EnergyRally.ts' { param($s) Sub $s "  camOut: 0.32,
  camMs: 1000," "  camOut: 0.32,
  camMs: 1000,
  /** (13-12-2026, usuario) al alejarse enfoca MÁS ARRIBA del ambiente (px del mundo que sube la cámara); lo que falte, degradado oscuro */
  camUp: 190," }
Ed 'src\fx\apocalipsisCine.ts' { param($s)
  # nubes en dos capas (opcionales: cuando lleguen las imágenes) y la de siempre
  $s = Sub $s "  cielo: 'apoc-cielo'," "  cielo: 'apoc-cielo',
  /** (13-12-2026, usuario) nubes en DOS capas (pendientes): la de atrás (detrás del meteorito) y la de adelante (sobre él). Sin ellas, 'cielo' */
  cieloAtras: 'apoc-cielo-atras',
  cieloFrente: 'apoc-cielo-frente',"
  $s = Sub $s "  private sky?: Phaser.GameObjects.Image;
  private skyGlow?: Phaser.GameObjects.Image;" "  private sky?: Phaser.GameObjects.Image;
  private skyGlow?: Phaser.GameObjects.Image;
  /** la capa de nubes de ADELANTE (sobre el meteorito), si está su imagen */
  private skyFront?: Phaser.GameObjects.Image;
  /** degradado oscuro detrás de todo: rellena lo que falte de ambiente cuando la cámara se aleja y sube */
  private backdrop: Phaser.GameObjects.Graphics;"
  $s = Sub $s "    this.boltGfx = scene.add.graphics().setBlendMode(ADD).setDepth(D + 1.4);" "    this.boltGfx = scene.add.graphics().setBlendMode(ADD).setDepth(D + 1.4);
    // detrás de TODO (solo se ve donde no hay ambiente): negro arriba que baja a un rojo muy oscuro
    this.backdrop = scene.add.graphics().setDepth(-100000);
    this.backdrop.fillGradientStyle(0x020004, 0x020004, 0x1a0505, 0x1a0505, 1).fillRect(view.centerX - 3000, view.y - 3000, 6000, 3200);
    this.backdrop.fillStyle(0x1a0505, 1).fillRect(view.centerX - 3000, view.y + 200, 6000, 2400);"
  $s = Sub $s "    if (!this.sky && t >= AP.skyAt && s.textures.exists(APOC_TEX.cielo) && !this.impacted) {
      this.sky = s.add.image(this.cx, this.top, APOC_TEX.cielo).setOrigin(0.5, 0).setDepth(D + 1).setAlpha(0);
      this.skyGlow = s.add.image(this.cx, this.top, APOC_TEX.cielo).setOrigin(0.5, 0).setDepth(D + 1.1).setBlendMode(ADD).setAlpha(0);
    }
    if (!this.sky || this.impacted) return;
    const k = this.skyK;
    const ph = t / 1000;
    const fade = Phaser.Math.Clamp((t - AP.skyAt) / AP.skyMs, 0, 1) * darkIn;
    // (13-12-2026, usuario) arriba, ocupando TODO el ancho (con margen: deriva y gira sin dejar bordes); la grieta del centro late (copia ADD)
    const x = this.cx + Math.sin(ph * 0.35) * 8;
    const rot = Math.sin(ph * 0.22) * 0.012;
    this.sky.setPosition(x, this.top - 24).setScale(k).setRotation(rot).setAlpha(fade);
    this.skyGlow!.setPosition(x, this.top - 24).setScale(k).setRotation(rot).setAlpha(fade * (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(ph * 5.5))));" "    const two = s.textures.exists(APOC_TEX.cieloAtras) && s.textures.exists(APOC_TEX.cieloFrente);
    if (!this.sky && t >= AP.skyAt && (two || s.textures.exists(APOC_TEX.cielo)) && !this.impacted) {
      // (13-12-2026, usuario) con las dos capas, el meteorito sale de EN MEDIO de las nubes: la de atrás bajo él y la de adelante sobre él
      const back = two ? APOC_TEX.cieloAtras : APOC_TEX.cielo;
      this.sky = s.add.image(this.cx, this.top, back).setOrigin(0.5, 0).setDepth(D + 1).setAlpha(0);
      this.skyGlow = s.add.image(this.cx, this.top, back).setOrigin(0.5, 0).setDepth(D + 1.1).setBlendMode(ADD).setAlpha(0);
      if (two) this.skyFront = s.add.image(this.cx, this.top, APOC_TEX.cieloFrente).setOrigin(0.5, 0).setDepth(D + 7.5).setAlpha(0);
    }
    if (!this.sky || this.impacted) return;
    const ph = t / 1000;
    const fade = Phaser.Math.Clamp((t - AP.skyAt) / AP.skyMs, 0, 1) * darkIn;
    // (13-12-2026, usuario) arriba, ocupando TODO el ancho con margen (deriva sin dejar bordes); la grieta del centro late (copia ADD)
    const x = this.cx + Math.sin(ph * 0.35) * 8;
    const rot = Math.sin(ph * 0.22) * 0.01;
    for (const o of [this.sky, this.skyGlow!, this.skyFront]) o?.setPosition(x, this.top - 24).setScale(this.skyKx, this.skyKy).setRotation(rot);
    this.sky.setAlpha(fade);
    this.skyGlow!.setAlpha(fade * (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(ph * 5.5))));
    // la de adelante, un poco más lenta (profundidad) y se aparta un poco cuando el meteorito ya bajó
    this.skyFront?.setPosition(this.cx + Math.sin(ph * 0.25 + 1) * 12, this.top - 24).setAlpha(fade);"
  $s = Sub $s "  /** escala del cielo: todo el ancho de lo que se ve, con un 18 % de margen */
  private get skyK() {
    return (this.W * 1.18) / 1536;
  }
  private riftPos() {
    return { x: this.cx, y: this.top - 24 + 1024 * this.skyK * APOC.riftY };
  }" "  /** escala del cielo: a lo ancho, TODO el ancho de lo que se ve con mucho margen (también con la cámara alejada); a lo alto, algo menos */
  private get skyKx() {
    return (this.W * 1.5) / 1536;
  }
  private get skyKy() {
    return (this.W * 1.12) / 1536;
  }
  private riftPos() {
    return { x: this.cx, y: this.top - 24 + 1024 * this.skyKy * APOC.riftY };
  }"
  $s = Sub $s "    const skyH = 1024 * this.skyK;" "    const skyH = 1024 * this.skyKy;"
  $s = Sub $s "    if (this.sky) s.tweens.add({ targets: [this.sky, this.skyGlow], alpha: 0, duration: 500, onComplete: () => { this.sky?.destroy(); this.skyGlow?.destroy(); this.sky = this.skyGlow = undefined; } });" "    if (this.sky) s.tweens.add({ targets: [this.sky, this.skyGlow, this.skyFront].filter(Boolean), alpha: 0, duration: 500, onComplete: () => { this.sky?.destroy(); this.skyGlow?.destroy(); this.skyFront?.destroy(); this.sky = this.skyGlow = this.skyFront = undefined; } });"
  # la explosión se hunde y se desvanece
  $s = Sub $s "      ex.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.tweens.add({ targets: ex, alpha: 0, duration: 260, onComplete: () => ex.destroy() }));" "      // (13-12-2026, usuario) al terminar se va HUNDIENDO en el cráter y desvaneciendo
      const k0 = ex.scaleY;
      ex.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.tweens.add({ targets: ex, y: ex.y + 70 * k0 * 2, scaleY: k0 * 0.45, alpha: 0, duration: 850, ease: 'Quad.easeIn', onComplete: () => ex.destroy() }));"
  # limpieza
  $s = Sub $s "    for (const o of [this.dark, this.redFlash, this.shadow, this.victimGlow, this.upBall, this.upGlow, this.boltGfx, this.column, this.sky, this.skyGlow, this.rock, this.rockGlow, this.fire, this.rockGfx]) if (o?.active) o.destroy();
    this.bolts = [];
    const crater" "    for (const o of [this.dark, this.redFlash, this.shadow, this.victimGlow, this.upBall, this.upGlow, this.boltGfx, this.column, this.sky, this.skyGlow, this.skyFront, this.backdrop, this.rock, this.rockGlow, this.fire, this.rockGfx]) if (o?.active) o.destroy();
    this.bolts = [];
    const crater"
  $s = Sub $s "    for (const o of [this.dark, this.redFlash, this.shadow, this.victimGlow, this.upBall, this.upGlow, this.boltGfx, this.column, this.sky, this.skyGlow, this.rock, this.rockGlow, this.fire, this.rockGfx, this.craterGfx, ...this.craterObjs]) if (o?.active) o.destroy();" "    for (const o of [this.dark, this.redFlash, this.shadow, this.victimGlow, this.upBall, this.upGlow, this.boltGfx, this.column, this.sky, this.skyGlow, this.skyFront, this.backdrop, this.rock, this.rockGlow, this.fire, this.rockGfx, this.craterGfx, ...this.craterObjs]) if (o?.active) o.destroy();"
  $s }
Ed 'src\scenes\MatchScene.ts' { param($s)
  $s = Sub $s "      cam.setZoom(f.zoom * (1 - AP.camOut * u * u * (3 - 2 * u)));" "      const e = u * u * (3 - 2 * u);
      cam.setZoom(f.zoom * (1 - AP.camOut * e));
      cam.setScroll(f.x, f.y - AP.camUp * e); // (13-12-2026, usuario) enfoca más la parte de ARRIBA del ambiente"
  $s = Sub $s "      if (run.camFrom) this.cameras.main.setZoom(run.camFrom.zoom); // la cámara vuelve a como estaba" "      if (run.camFrom) this.cameras.main.setZoom(run.camFrom.zoom).setScroll(run.camFrom.x, run.camFrom.y); // la cámara vuelve a como estaba"
  $s }
"ok"
