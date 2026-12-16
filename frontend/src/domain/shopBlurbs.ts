/**
 * TEXTOS BREVES de las cards de la Tienda (21-11-2026, usuario): máximo 4 palabras. La descripción completa de cada poder
 * (infernoPowers, smashPowers, defensivePowers, chargeFx, zoneSkins) sigue en la vista previa; esto solo va en la card.
 * Datos puros, sin Phaser. El id de un poder no cambia nunca (docs/BASE-DE-DATOS.md): se busca por tipo + id.
 */
export type BlurbKind = 'inferno' | 'smash' | 'defensive' | 'charge' | 'zone';
const BLURBS: Record<BlurbKind, Record<string, string>> = {
  inferno: {
    fire: 'Golpe de fuego devastador',
    ice: 'Remolino de hielo',
    wind: 'Torbellino de viento',
    lightning: 'Esfera eléctrica',
    tulip: 'Ráfaga de pétalos',
    shadow: 'Esfera de oscuridad',
    light: 'Luz sagrada dorada',
    ultra: 'Efecto brutal de aire',
    barrage: 'Ráfaga de pelotas',
    acid: 'Esfera de ácido burbujeante',
    energy: 'Bola de energía gigante',
    hurricane: 'Viento y tornado',
    helicopter: 'Giro y remate eléctrico',
    apocalipsis: 'Destruye la cancha de tu rival', // (14-12-2026, usuario) METEORO: su card ancha en UNA fila (excepción a las 4 palabras)
  },
  smash: {
    fire: 'Bola de fuego',
    ice: 'Pelota helada',
    wind: 'Torbellino verde',
    lightning: 'Pelota eléctrica',
    shadow: 'Esfera de sombra',
    light: 'Esfera de luz',
    comet: 'Meteorito con cráter',
    prism: 'Cristal que se refracta',
    paint: 'Brochazos de dos colores',
    pixel: 'Pixel art de 8 bits',
    girasol: 'Flor dorada y pétalos',
    dragon: 'Dragón de fuego',
    kraken: 'Tentáculos y espuma',
    lava: 'Lava viva y roca ardiente',
  },
  defensive: {
    dash: 'Sprint explosivo',
    blink: 'Teletransporte con revés',
    shadow: 'Clon de sombra',
    jump: 'Salto con onda',
      skate: 'Patinaje sobre hielo',
    lightning: 'Rayo con estela',
    slowmo: 'Cae envuelto en fuego', // (14-12-2026) IMPACTO (antes METEORO y, antes, TIEMPO LENTO; mismo id)
    flash: 'Círculo de luz y revés',
    wings: 'Vuela con alas de fuego',
  },
  charge: {
    classic: 'Aro de energía',
    fire: 'Aro de llamas',
    energy: 'Aro de energía azul',
    hielo: 'Aro de hielo y cristales',
    tulip: 'Pétalos giratorios',
    light: 'Aro eléctrico dorado',
    shadow: 'Aro de energía oscura',
    wild: 'Torbellino de viento y hojas',
    luz: 'Aro de energía luminosa',
    glitch: 'Aro digital distorsionado',
    time: 'Reloj de energía temporal',
    pulso: 'Aro celeste con chispitas',
    volcan: 'Suelo agrietado con lava',
    galaxia: 'Remolino cósmico',
    arena: 'Torbellino de arena dorada',
  },
  zone: {
    electric: 'Rayo en los ojos',
    fire: 'Aura de llamas',
    shadow: 'Oscuridad y humo',
    ice: 'Aura de escarcha',
    toxic: 'Aura de veneno',
    divine: 'Aura de luz dorada',
  },
};
/** Texto breve de la card; si un poder nuevo aún no lo tiene, sus primeras 4 palabras. */
export function shopBlurb(kind: BlurbKind, id: string, fullDesc: string): string {
  const b = BLURBS[kind][id];
  if (b) return b;
  return fullDesc.split(/\s+/).slice(0, 4).join(' ').replace(/[.,:;]+$/, '');
}
