import Phaser from 'phaser';
/**
 * SONIDOS DE JUEGO en archivo (carpeta public/mp3/). Se cargan una vez en BootScene (la cache de audio es global)
 * y suenan con `sfx(scene, clave)`: si el archivo no está, no suena y no pasa nada.
 *
 * Qué suena y dónde (MatchScene, salvo el último; todos para usuario, bot y rival online):
 *  ball-saque-1                  golpe del saque (normal y con efecto)
 *  ball-saque-2                  REMATE del globo (salto en el círculo)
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
 * (25-11-2026) Todo el audio va en AAC (.m4a): música 64 kbps, efectos 96 kbps. Originales en _temp/respaldo_oficial/audio/ (script _temp/audio-conv2.mjs).
 */
export const SFX_FILES: Record<string, string> = {
  'ball-saque-1': 'mp3/ball-saque-1.m4a',
  'ball-saque-2': 'mp3/ball-saque-2.m4a',
  'ball-recibir-ulti-ataque': 'mp3/ball-recibir-ulti-ataque.m4a',
  'ball-ulti-pared': 'mp3/ball-ulti-pared.m4a',
  'ball-impacto-pared': 'mp3/ball-impacto-pared.m4a', // (18-11-2026) ULTI o ESPECIAL chocan con la pared (MatchScene.checkBackWall)
  electricidad: 'mp3/electricidad.m4a',
  'dash-1': 'mp3/dash-1.m4a',
  'dash-electirco-1': 'mp3/dash-electirco-1.m4a',
  'dash-shadow': 'mp3/dash-shadow.m4a',
  'dash-jump': 'mp3/dash-jump.m4a',
  'dash-destello': 'mp3/dash-destello.m4a',
  flash: 'mp3/flash.m4a', // defensivo legendario FLASH: acompaña la búsqueda circular
  'recoger-raqueta': 'mp3/recoger-raqueta.m4a',
  'raqueta-suelo': 'mp3/raqueta-suelo.m4a',
  equipar: 'mp3/equipar.m4a',
  'recolectar-monedas': 'mp3/recolectar-monedas.m4a',
  'recolectar-exp': 'mp3/recolectar-exp.m4a',
  'exp-simple': 'mp3/exp-simple.mp3', // (26-11-2026, usuario) EXP en el menú al volver de ganar (MenuScene.playXpGain)
  'power-up': 'mp3/power-up.m4a',
  zona: 'mp3/zona.m4a', // entrada en ZONA, tanto en partido como en su animación del tutorial
  'modo-riesgo': 'mp3/modo-riesgo.m4a', // (20-11-2026) carga del MODO RIESGO x2 mientras se mantiene (MenuScene.holdPress, se corta a los 2 s)
  'tornado-1': 'mp3/tornado-1.m4a',
  'impacto-ulti-fuego': 'mp3/impacto-ulti-fuego.m4a',
  'ulti-rayo': 'mp3/ulti-rayo.m4a',
  'ulti-fuego': 'mp3/ulti-fuego.m4a',
  stun: 'mp3/stun.m4a',
  'ulti-hielo': 'mp3/ulti-hielo.m4a',
  'impacto-ulti-hielo': 'mp3/impacto-ulti-hielo.m4a',
  'impacto-ulti-rayo': 'mp3/impacto-ulti-rayo.m4a',
  'ulti-epica-1': 'mp3/ulti-epica-1.m4a', // (18-11-2026) golpe de la ULTI ULTRA EFECTO (InfernoFx.infernoSound.impact)
  especial: 'mp3/especial.m4a', // golpe genérico del ESPECIAL (fuego, hielo, viento y rayo)
  'especial-sombra-luz': 'mp3/especial-sombra-luz.m4a', // (18-11-2026) golpe del ESPECIAL de SOMBRA y de LUZ (MatchScene.hitFx, powerDemo)
  'ulti-sombra-luz': 'mp3/ulti-sombra-luz.m4a', // (18-11-2026) golpe de la ULTI de SOMBRA y de LUZ (InfernoFx.infernoSound.impact)
  'ulti-legendaria-1': 'mp3/ulti-legendaria-1.m4a',
  'ulti-legendaria-energia': 'mp3/ulti-legendaria-energia.m4a', // (18-11-2026) golpe final de la ULTI BOLA DE ENERGÍA (antes inferno.mp3) // (18-11-2026) smash final de la ULTI HURACÁN (InfernoFx.infernoSound.impact)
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
