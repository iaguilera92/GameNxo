/** Alias ficticios de los bots. Las tres listas mezclan estilos que se ven en un lobby. */
export const BOT_NAMES = [
  // Alias inspirados en creadores.
  '(Gaspi)', 'Ibaii', 'Xokkas', 'Aauron', 'Rubiius', 'IllooJuan', 'Spursitto', 'Werlyb_', 'Masiita', 'Cristinii',
  'Riivers', 'AriiGame', 'JuanGuarni', 'AlekMarine', 'DedeX', 'ElMaarianna', 'Quackitii', 'Spreenn', 'Roobleis', 'Caarre',
  'Cooscu', 'MomoLivee', 'MarkitoN', 'Bauleetii', 'LaCoobrix', 'PapiGavirii', 'DjMariio', 'GerardR_', 'KuunLive', 'ViiTanho',
  'PorCiinox', 'Jijantee', 'Gemmita_', 'NiiL', 'NimuLive', 'NateGentile_', 'TerLivee', 'LaGataa', 'Biyyin', 'Iinmagg',
  'MariiBecer', 'Mayiichi', 'Naara_', 'Rooci', 'Daiisyy', 'RoroTape', 'ClauuClip', 'Dylanter0', 'TomiClips', 'SeveLivee',

  // Apodos absurdos y chistes de cancha.
  'Tu vieja', 'Elvis', 'Me llaman Romeo', 'Panda XD', 'balticaman',
  'LaTiaDelSaque', 'Saque de pan', 'PapasConLag', 'Don Volea', 'EstoyCargando',
  'La red me odia', 'Raqueta de palo', 'PatoSinWifi', 'SoyElDeRojo', 'Era para afuera',
  'Nadie fue', 'No era globo', 'Se me fue', 'Gato con suéter', 'Pan Con Queso',
  'Pollito Prime', 'Lunes sin café', 'El rey del let', 'Mi abuela gana', 'ConLosOjosCerra',
  'Shrek con saque', 'Puntito nomás', 'Capitán Lag', 'Profe No Vi', 'Restos de pizza',
  'El Neto', 'Salta la Rana', 'BotellaDeAgua', 'Cero drama', 'Pelota perdida',
  'Me faltó mano', 'Tenía lag', 'Nico sin pila', 'Un pingüino', 'Zen del revés',

  // Nombres y gamertags casuales.
  'el_nico', 'sofi_22', 'vale.play', 'dgo77', 'Tomi_62', 'Lucía08', 'mati_del_sur', 'pazcito', 'M4RT1N',
  'cami.cl', 'luna_azul', 'Javi56', 'fran_10', 'nachoxd', 'leo_delmar', 'Marcelo C', 'seba99', 'Isi__93',
  'xMora', 'pablito', 'fede_41', 'Jota R', 'nata.jpg', 'martu_5', 'victor_pe', 'Ale_F', 'gabi30', 'diego_04',
] as const;

/** Sortea participantes distintos y omite apodos que ya figuran en la partida. */
export function pickBotNames(count: number, excluded: readonly string[] = [], random = Math.random): string[] {
  const used = new Set(excluded.map((name) => name.trim().toLowerCase()));
  const available = BOT_NAMES.filter((name) => !used.has(name.toLowerCase()));
  const picked: string[] = [];
  while (picked.length < count && available.length > 0) {
    picked.push(...available.splice(Math.floor(random() * available.length), 1));
  }
  return picked;
}

const recentNames: string[] = [];
const RECENT_LIMIT = 18;

/** Evita volver a ver enseguida al mismo bot en búsquedas locales consecutivas. */
export function nextLocalBotNames(count: 1 | 3, playerName: string): string[] {
  const picked = pickBotNames(count, [playerName, ...recentNames]);
  recentNames.push(...picked);
  if (recentNames.length > RECENT_LIMIT) recentNames.splice(0, recentNames.length - RECENT_LIMIT);
  return picked;
}
