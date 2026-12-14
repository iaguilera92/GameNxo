. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
# (13-12-2026) APOCALIPSIS en las tablas de efectos de la ULTI: la base de FUEGO, más roja
Ed 'src\fx\ImpactFx.ts' { param($s) Sub $s "  fire: { flash: 0xfff6c8, tongues: [0xff2a0a, 0xff6a12, 0xffa21a, 0xffd23a], puffs: [0xff3a0a, 0xff7a1a, 0xffb02a], wave: 0xffa21a, frags: [0xfff2a0, 0xffa31a, 0xff3d1a], ground: 0xff7a1a, groundFlash: 0xfff1a0 }," "  fire: { flash: 0xfff6c8, tongues: [0xff2a0a, 0xff6a12, 0xffa21a, 0xffd23a], puffs: [0xff3a0a, 0xff7a1a, 0xffb02a], wave: 0xffa21a, frags: [0xfff2a0, 0xffa31a, 0xff3d1a], ground: 0xff7a1a, groundFlash: 0xfff1a0 },
  // (13-12-2026) APOCALIPSIS: el fuego, más rojo (su impacto propio va en fx/apocalipsisCine.ts)
  apocalipsis: { flash: 0xfff0d0, tongues: [0xc8100a, 0xff2a0a, 0xff6a12, 0xffb02a], puffs: [0x8a0a06, 0xff3a0a, 0xff7a1a], wave: 0xff4a1a, frags: [0xfff2a0, 0xff6a12, 0xc8100a], ground: 0xff3a1a, groundFlash: 0xfff1a0 }," }
Ed 'src\fx\InfernoFx.ts' { param($s)
  $s = Sub $s "{ fire: FIREBALL_ART, ice: ICEBALL_ART," "{ fire: FIREBALL_ART, apocalipsis: FIREBALL_ART, ice: ICEBALL_ART,"
  $s = Sub $s "  fire: {
    ghostTint: INFERNO.dash.tint,
    cine: { colors: INFERNO_CINE.colors, aura: INFERNO_CINE.aura },
    hit: { ring: 0xff8a1e, star: 0xffd23f, flash: [255, 200, 120] },
  }," "  fire: {
    ghostTint: INFERNO.dash.tint,
    cine: { colors: INFERNO_CINE.colors, aura: INFERNO_CINE.aura },
    hit: { ring: 0xff8a1e, star: 0xffd23f, flash: [255, 200, 120] },
  },
  // (13-12-2026) APOCALIPSIS: la carga del FUEGO, más roja
  apocalipsis: {
    ghostTint: 0xff3a1a,
    ghostRamp: [0x3a0400, 0xffa060],
    cine: { colors: INFERNO_CINE.colors, aura: INFERNO_CINE.aura },
    hit: { ring: 0xff3a1a, star: 0xffd23f, flash: [255, 150, 100] },
  },"
  $s = Sub $s "  fire: { halo: 0xff4a10, core: 0xfff1c0, trail: [0xffb347, 0xff5a1a], bits: [0xffd23a, 0xff6a12], rise: 0.8, glow: [0xfff1c8, 0xff7a1a], sparks: [0xfff2a0, 0xffa31a, 0xff3d1a] }," "  fire: { halo: 0xff4a10, core: 0xfff1c0, trail: [0xffb347, 0xff5a1a], bits: [0xffd23a, 0xff6a12], rise: 0.8, glow: [0xfff1c8, 0xff7a1a], sparks: [0xfff2a0, 0xffa31a, 0xff3d1a] },
  apocalipsis: { halo: 0xd8160a, core: 0xfff1c0, trail: [0xff7a1a, 0xc8100a], bits: [0xffa21a, 0xff2a0a], rise: 0.8, glow: [0xfff1c8, 0xff3a1a], sparks: [0xfff2a0, 0xff6a12, 0xc8100a] }, // (13-12-2026) APOCALIPSIS"
  $s }
Ed 'src\fx\infernoGaze.ts' { param($s) Sub $s "  fire: { edge: 0xff5a1a, edgeIn: 0xffd27a, glowIn: 0xffe6a0, glow: 0xff6a1a, spark: 0xfff1b8, line: 0xffa020 }," "  fire: { edge: 0xff5a1a, edgeIn: 0xffd27a, glowIn: 0xffe6a0, glow: 0xff6a1a, spark: 0xfff1b8, line: 0xffa020 },
  apocalipsis: { edge: 0xc8100a, edgeIn: 0xff9a5a, glowIn: 0xffd0a0, glow: 0xff2a0a, spark: 0xfff1b8, line: 0xff5a1a }, // (13-12-2026) APOCALIPSIS" }
Ed 'src\fx\wallFx.ts' { param($s) Sub $s "  fire: { hot: 0xffb347, ring: 0xff7a1e }," "  fire: { hot: 0xffb347, ring: 0xff7a1e },
  apocalipsis: { hot: 0xff7a3a, ring: 0xd8160a }, // (13-12-2026) APOCALIPSIS" }
# marco de rareza: rojo y negro
Ed 'src\ui\rarity.ts' { param($s)
  $s = Sub $s "  legendaria: { main: 0xffc12e, light: 0xfff4c2, dark: 0x6a4300, width: 6, glow: 0.45, inner: true, studs: true }," "  legendaria: { main: 0xffc12e, light: 0xfff4c2, dark: 0x6a4300, width: 6, glow: 0.45, inner: true, studs: true },
  // (13-12-2026, usuario) APOCALIPSIS: rojo y negro, más grueso y con más brillo que la legendaria
  apocalipsis: { main: 0xff2a14, light: 0xffb08a, dark: 0x120000, width: 7, glow: 0.6, inner: true, studs: true },"
  $s = Sub $s "const TIER: Record<ItemRarity, number> = { default: 0, especial: 1, epica: 2, legendaria: 3 };" "const TIER: Record<ItemRarity, number> = { default: 0, especial: 1, epica: 2, legendaria: 3, apocalipsis: 4 };"
  $s }
"ok"
