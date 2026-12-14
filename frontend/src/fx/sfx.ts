import Phaser from 'phaser';
/**
 * SONIDOS DE JUEGO en archivo (carpeta public/mp3/). Se cargan una vez en BootScene (la cache de audio es global)
 * y suenan con `sfx(scene, clave)`: si el archivo no está, no suena y no pasa nada.
 *
 * Qué suena y dónde (MatchScene, salvo el último; todos para usuario, bot y rival online):
 *  ball-saque-1                  golpe del saque (normal y con efecto)
 *  ball-saque-2                  REMATE del globo (salto en el círculo)
 *  disparo                       golpe del COMBO (cualquier pasiva)
 *  electricidad                  choque eléctrico del golpe cargado al 100 %
 *  dash-1 / dash-electirco-1     DEFENSIVO DASH (eléctrico si su ESPECIAL es el de rayo)
 *  dash-shadow / -jump / -destello   SOMBRA / SUPERSALTO / DESTELLO
 *  ball-recibir-ulti-ataque      el pelotazo de la ULTI de viento / tulipán le llega al personaje y la raqueta sale volando
 *  ball-ulti-pared               (sin uso desde 18-11-2026)
 *  ball-impacto-pared            la bola de la ULTI o del ESPECIAL choca con la pared
 *  recoger-raqueta               recoger la raqueta del suelo
 *  equipar                       PowerDialog (Personalizar): botón EQUIPAR
 *  recolectar-monedas            fin de partida (MatchEndScene): las monedas del perdedor pasan al ganador (3 s)
 *  impacto-ulti-fuego / -rayo / -hielo   lo mismo con la ULTI de fuego / rayo / hielo (ImpactFx.powerImpactFx)
 *  ulti-fuego / -rayo / -hielo   golpe de la ULTI al lanzarla (InfernoFx.infernoSound.impact); viento y tulipán: inferno.mp3
 *  ulti-epica-1                  lo mismo con la ULTI ULTRA EFECTO
 *  ulti-legendaria-1             smash final de la ULTI HURACÁN
 *  ulti-legendaria-energia       golpe final de la ULTI BOLA DE ENERGÍA
 *  ulti-sombra-luz               golpe de la ULTI de SOMBRA y de LUZ
 *  especial-sombra-luz           golpe del ESPECIAL de SOMBRA y de LUZ
 *  stun                          el personaje queda aturdido por el ESPECIAL o la ULTI (ImpactFx.powerImpactFx)
 *  recolectar-exp                Menú al volver de la partida (MenuScene.playXpGain): 3 oleadas de EXP a nivel y pase
 *  power-up                      Menú: sube el NIVEL de la cuenta (card del perfil, MenuScene.animateTo) y la MAESTRÍA llega al personaje (heroLevelUp)
 * El audio se empaqueta en MP3: música a 56 kbps y efectos con bitrate variable. Originales en _temp/respaldo_oficial/audio/.
 */
export const SFX_FILES: Record<string, string> = {
  'ball-saque-1': 'mp3/ball-saque-1.mp3',
  'ball-saque-2': 'mp3/ball-saque-2.mp3',
  'ball-recibir-ulti-ataque': 'mp3/ball-recibir-ulti-ataque.mp3',
  'ball-ulti-pared': 'mp3/ball-ulti-pared.mp3',
  'ball-impacto-pared': 'mp3/ball-impacto-pared.mp3', // (18-11-2026) ULTI o ESPECIAL chocan con la pared (MatchScene.checkBackWall)
  electricidad: 'mp3/electricidad.mp3',
  'dash-1': 'mp3/dash-1.mp3',
  'dash-electirco-1': 'mp3/dash-electirco-1.mp3',
  'dash-shadow': 'mp3/dash-shadow.mp3',
  'dash-jump': 'mp3/dash-jump.mp3',
  'dash-destello': 'mp3/dash-destello.mp3',
  flash: 'mp3/flash.mp3', // defensivo legendario FLASH: acompaña la búsqueda circular
  'recoger-raqueta': 'mp3/recoger-raqueta.mp3',
  'raqueta-suelo': 'mp3/raqueta-suelo.mp3',
  equipar: 'mp3/equipar.mp3',
  'recolectar-monedas': 'mp3/recolectar-monedas.mp3',
  'recolectar-exp': 'mp3/recolectar-exp.mp3',
  'exp-simple': 'mp3/exp-simple.mp3', // (26-11-2026, usuario) EXP en el menú al volver de ganar (MenuScene.playXpGain)
  'power-up': 'mp3/power-up.mp3',
  // pulso del gesto de activación del COMBO (el archivo original está en formato M4A dentro de la carpeta de audio)
  pulso: 'mp3/pulso.m4a',
  zona: 'mp3/zona.mp3', // entrada en ZONA, tanto en partido como en su animación del tutorial
  'modo-riesgo': 'mp3/modo-riesgo.mp3', // (20-11-2026) carga del MODO RIESGO x2 mientras se mantiene (MenuScene.holdPress, se corta a los 2 s)
  'tornado-1': 'mp3/tornado-1.mp3',
  'impacto-ulti-fuego': 'mp3/impacto-ulti-fuego.mp3',
  'ulti-rayo': 'mp3/ulti-rayo.mp3',
  'ulti-fuego': 'mp3/ulti-fuego.mp3',
  stun: 'mp3/stun.mp3',
  'ulti-hielo': 'mp3/ulti-hielo.mp3',
  'impacto-ulti-hielo': 'mp3/impacto-ulti-hielo.mp3',
  'impacto-ulti-rayo': 'mp3/impacto-ulti-rayo.mp3',
  'ulti-epica-1': 'mp3/ulti-epica-1.mp3', // (18-11-2026) golpe de la ULTI ULTRA EFECTO (InfernoFx.infernoSound.impact)
  especial: 'mp3/especial.mp3', // golpe genérico del ESPECIAL (fuego, hielo, viento y rayo)
  'especial-sombra-luz': 'mp3/especial-sombra-luz.mp3', // (18-11-2026) golpe del ESPECIAL de SOMBRA y de LUZ (MatchScene.hitFx, powerDemo)
  'ulti-sombra-luz': 'mp3/ulti-sombra-luz.mp3', // (18-11-2026) golpe de la ULTI de SOMBRA y de LUZ (InfernoFx.infernoSound.impact)
  'ulti-legendaria-1': 'mp3/ulti-legendaria-1.mp3',
  'ulti-legendaria-energia': 'mp3/ulti-legendaria-energia.mp3', // (18-11-2026) golpe final de la ULTI BOLA DE ENERGÍA (antes inferno.mp3) // (18-11-2026) smash final de la ULTI HURACÁN (InfernoFx.infernoSound.impact)
  disparo: 'mp3/disparo.mp3', // (cambio 928, usuario) golpe del COMBO (todas las pasivas; tú, el bot y el rival online)
  'explosion-meteoro': 'mp3/explosion-meteoro.m4a', // (14-12-2026, usuario) ULTI APOCALIPSIS: el meteorito choca con la cancha (MatchScene.apocStart hook impact, powerDemo); m4a del usuario (104 KB)
  meteoro: 'mp3/meteoro.m4a',
  truenos: 'mp3/truenos.mp3', // (14-12-2026, usuario) ULTI METEORO: truenos cuando salen las nubes (fx/apocalipsisCine.ts); 5,7 s; m4a del usuario pasado a mp3 (libmp3lame q5, 77 KB); original en _temp/respaldo_oficial/audio/ // (14-12-2026, usuario) ULTI APOCALIPSIS: el meteorito cayendo (fx/apocalipsisCine.ts: partido, rival online y EN ACCIÓN); m4a del usuario (80 KB), sin ffmpeg para pasarlo a mp3; original en _temp/respaldo_oficial/audio/
  'hit-pixel': 'mp3/hit-pixel.mp3', // (10-12-2026, usuario) el ESPECIAL PIXEL alcanza al rival (ImpactFx.powerImpactFx: tú, el bot y el rival online); original m4a en _temp/respaldo_oficial/audio/
  'jump-super-smash': 'mp3/jump-super-smash.mp3', // (09-12-2026, peso: de .m4a 201 kbps a .mp3 96 kbps; original en _temp/respaldo_oficial/audio/) (09-12-2026, usuario) despegue del salto del SUPER SMASH (defensiveFx.superSmashTakeoff: tú, el bot y el rival online)
};

export function queueSfx(load: Phaser.Loader.LoaderPlugin) {
  for (const [key, file] of Object.entries(SFX_FILES)) if (!load.cacheManager.audio.exists(key)) load.audio(key, file);
}

/** Suena `key` una vez (si está cargado). */
export function sfx(scene: Phaser.Scene, key: string, volume = 1) {
  if (scene.cache.audio.exists(key)) scene.sound.play(key, { volume, seek: SFX_SEEK[key] ?? 0 });
}

/**
 * Silencio al INICIO de algunos archivos (s, medido con el audio decodificado): se salta para que suenen justo con el golpe.
 * ball-saque-1: el sonido empieza a los 0,32 s (se oía tarde) · ball-saque-2: a los 0,16 s.
 */
export const SFX_SEEK: Record<string, number> = {
  'ball-saque-1': 0.3,
  'ball-saque-2': 0.15,
};

/** Sonido del DASH: eléctrico si el ESPECIAL de quien lo hace es el de rayo. */
export function dashSfx(smashEl?: string): string {
  return smashEl === 'lightning' ? 'dash-electirco-1' : 'dash-1';
}
