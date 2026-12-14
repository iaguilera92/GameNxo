. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\logic\EnergyRally.ts' { param($s)
  $s = Sub $s "  meteorFrom: 0.62," "  meteorFrom: 0.34, // (13-12-2026, usuario) nace en la grieta, entre las dos capas de nubes, y crece al bajar
  /** fracción de la caída en la que el meteorito ya cruzó el hueco de la nube de adelante (desde ahí, delante de todo) */
  meteorFrontAt: 0.3,
  /** deriva de las nubes (px por s): la de atrás hacia un lado y la de adelante más rápido hacia el otro */
  skyDrift: 7,
  skyFrontDrift: -15,"
  $s }
Ed 'src\fx\apocalipsisCine.ts' { param($s)
  $s = Sub $s "  /** (13-12-2026, usuario) nubes en DOS capas (pendientes): la de atrás (detrás del meteorito) y la de adelante (sobre él). Sin ellas, 'cielo' */
  cieloAtras: 'apoc-cielo-atras',
  cieloFrente: 'apoc-cielo-frente'," "  /** (13-12-2026, usuario) nubes en DOS capas, mismo encuadre: 'cielo' (atrás, el remolino con la grieta) y 'cieloFrente' (adelante, con un hueco) */
  cieloFrente: 'apoc-cielo-frente',"
  $s = Sub $s "  [APOC_TEX.cielo, 'assets/fx/apocalipsis-cielo.webp']," "  [APOC_TEX.cielo, 'assets/fx/apocalipsis-cielo.webp'],
  [APOC_TEX.cieloFrente, 'assets/fx/apocalipsis-cielo-frente.webp'],"
  $s = Sub $s " *   apocalipsis-cielo      1536 × 1024: nubes y grieta de fuego en el centro (la mitad de abajo casi transparente)" " *   apocalipsis-cielo      1536 × 1024: nubes y grieta de fuego en el centro (la mitad de abajo casi transparente): la capa de ATRÁS
 *   apocalipsis-cielo-frente  1536 × 1024, mismo encuadre: nubes con un HUECO transparente en el centro: la capa de ADELANTE (sobre el meteorito)"
  $s = Sub $s "    const two = s.textures.exists(APOC_TEX.cieloAtras) && s.textures.exists(APOC_TEX.cieloFrente);
    if (!this.sky && t >= AP.skyAt && (two || s.textures.exists(APOC_TEX.cielo)) && !this.impacted) {
      // (13-12-2026, usuario) con las dos capas, el meteorito sale de EN MEDIO de las nubes: la de atrás bajo él y la de adelante sobre él
      const back = two ? APOC_TEX.cieloAtras : APOC_TEX.cielo;
      this.sky = s.add.image(this.cx, this.top, back).setOrigin(0.5, 0).setDepth(D + 1).setAlpha(0);
      this.skyGlow = s.add.image(this.cx, this.top, back).setOrigin(0.5, 0).setDepth(D + 1.1).setBlendMode(ADD).setAlpha(0);
      if (two) this.skyFront = s.add.image(this.cx, this.top, APOC_TEX.cieloFrente).setOrigin(0.5, 0).setDepth(D + 7.5).setAlpha(0);
    }" "    if (!this.sky && t >= AP.skyAt && s.textures.exists(APOC_TEX.cielo) && !this.impacted) {
      // (13-12-2026, usuario) DOS capas: el meteorito nace EN MEDIO de las nubes (la de atrás bajo él, la de adelante sobre él)
      this.sky = s.add.image(this.cx, this.top, APOC_TEX.cielo).setOrigin(0.5, 0).setDepth(D + 1).setAlpha(0);
      this.skyGlow = s.add.image(this.cx, this.top, APOC_TEX.cielo).setOrigin(0.5, 0).setDepth(D + 1.1).setBlendMode(ADD).setAlpha(0);
      if (s.textures.exists(APOC_TEX.cieloFrente)) this.skyFront = s.add.image(this.cx, this.top, APOC_TEX.cieloFrente).setOrigin(0.5, 0).setDepth(D + 4.5).setAlpha(0);
    }"
  $s = Sub $s "    // (13-12-2026, usuario) arriba, ocupando TODO el ancho con margen (deriva sin dejar bordes); la grieta del centro late (copia ADD)
    const x = this.cx + Math.sin(ph * 0.35) * 8;
    const rot = Math.sin(ph * 0.22) * 0.01;
    for (const o of [this.sky, this.skyGlow!, this.skyFront]) o?.setPosition(x, this.top - 24).setScale(this.skyKx, this.skyKy).setRotation(rot);
    this.sky.setAlpha(fade);
    this.skyGlow!.setAlpha(fade * (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(ph * 5.5))));
    // la de adelante, un poco más lenta (profundidad) y se aparta un poco cuando el meteorito ya bajó
    this.skyFront?.setPosition(this.cx + Math.sin(ph * 0.25 + 1) * 12, this.top - 24).setAlpha(fade);" "    // (13-12-2026, usuario) arriba, las dos con TODO el ancho y el mismo encuadre (con margen para la deriva); la grieta de atrás late (copia ADD).
    // Profundidad: la de adelante deriva más rápido y hacia el otro lado
    const age = Math.max(0, t - AP.skyAt) / 1000;
    const x = this.cx + AP.skyDrift * age;
    const rot = Math.sin(ph * 0.22) * 0.008;
    for (const o of [this.sky, this.skyGlow!]) o.setPosition(x, this.top - 24).setScale(this.skyKx, this.skyKy).setRotation(rot);
    this.sky.setAlpha(fade);
    this.skyGlow!.setAlpha(fade * (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(ph * 5.5))));
    this.skyFront?.setPosition(this.cx + AP.skyFrontDrift * age, this.top - 24).setScale(this.skyKx, this.skyKy).setRotation(-rot).setAlpha(fade);"
  # el meteorito nace en la grieta (entre las capas) y, al cruzar el hueco, queda delante de todo
  $s = Sub $s "    // (13-12-2026, usuario) viene desde ARRIBA, fuera de la pantalla (no se ve al empezar), por la grieta de las nubes
    const from = { x: this.riftPos().x, y: this.top - R * 1.35 };" "    // (13-12-2026, usuario) nace en la GRIETA del cielo, entre las dos capas de nubes; baja y crece, cruza el hueco de la de adelante y queda
    // delante de todo
    const rift = this.riftPos();
    const from = { x: rift.x, y: rift.y };
    if (!this.inFront && u >= AP.meteorFrontAt) {
      this.inFront = true;
      const D2 = APOC.depth + 8;
      this.fire?.setDepth(D2);
      this.rock?.setDepth(D2 + 1);
      this.rockGlow?.setDepth(D2 + 2);
      this.rockGfx?.setDepth(D2 + 1);
    }"
  $s = Sub $s "  private lastRockW = 0;" "  private lastRockW = 0;
  /** el meteorito ya cruzó el hueco de la nube de adelante */
  private inFront = false;"
  $s = Sub $s "      this.rock.setPosition(x, y + jy).setScale(k).setRotation(rot);
      this.rockGlow!.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(0.18 + 0.22 * (0.5 + 0.5 * Math.sin(ph * 7.5)));" "      const born = Math.min(1, u * 10); // aparece en la grieta
      this.rock.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(born);
      this.rockGlow!.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(born * (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(ph * 7.5))));"
  $s = Sub $s "    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / APOC.fireHolePx);" "    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / APOC.fireHolePx).setAlpha(Math.min(1, u * 10));"
  $s }
"ok"
