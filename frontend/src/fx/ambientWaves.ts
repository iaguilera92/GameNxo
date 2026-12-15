import Phaser from 'phaser';

/** Oleaje del Caribe: mueve solo el agua, extiende una lámina sobre la arena y deja un rastro húmedo al retirarse. */
const FRAG = `
#define SHADER_NAME CARIBBEAN_SURF_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform float uTime;
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;

float waterPixel(vec3 color, float x, float y, float shore) {
  float cyan = smoothstep(0.05, 0.15, color.g - color.r)
             * smoothstep(0.04, 0.13, color.b - color.r)
             * smoothstep(-0.22, -0.04, color.b - color.g);
  float paleFoam = smoothstep(0.70, 0.86, min(color.r, min(color.g, color.b)))
                 * smoothstep(400.0, 440.0, y)
                 * (1.0 - smoothstep(shore + 25.0, shore + 55.0, y))
                 * smoothstep(130.0, 180.0, x)
                 * (1.0 - smoothstep(797.0, 847.0, x));
  return max(cyan, paleFoam);
}

vec4 tinted(vec4 texture) {
  vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);
  vec4 color = texture * texel;
  if (outTintEffect == 1.0) color.rgb = mix(texture.rgb, outTint.bgr * outTint.a, texture.a);
  else if (outTintEffect == 2.0) color = texel;
  return color;
}

void main() {
  vec2 uv = outTexCoord;
  float x = uv.x * 977.0;
  float y = uv.y * 1930.0;
  float u = (x - 488.5) / 488.5;
  float shore = 465.0 + 35.0 * (1.0 - u * u);
  vec4 original = texture2D(uMainSampler, outTexCoord);
  // Fuera de la cala no se lee ninguna textura adicional: el fondo sigue inmóvil.
  if (x < 94.0 || x > 883.0 || y < 324.0 || y > shore + 72.0) {
    gl_FragColor = tinted(original);
    return;
  }

  // El tren de olas tarda unos seis segundos. La cresta se retrasa un poco hacia los lados.
  float sides = smoothstep(95.0, 198.0, x) * (1.0 - smoothstep(779.0, 882.0, x));
  float phase = uTime * 0.98 - 0.20 * u * u + 0.07 * sin(x * 0.019);
  float cycle = sin(phase);
  float surge = smoothstep(-0.82, 0.78, cycle);
  float advancing = smoothstep(-0.10, 0.62, cos(phase));
  float retreating = 1.0 - smoothstep(-0.46, 0.28, cos(phase));
  float nearShore = smoothstep(355.0, shore - 15.0, y);
  float seaArea = sides * smoothstep(325.0, 370.0, y)
                * (1.0 - smoothstep(shore + 5.0, shore + 30.0, y));
  float travel = (4.0 + 22.0 * nearShore) * (surge - 0.38);
  float ripple = 2.5 * sin(y * 0.095 + uTime * 2.3 + x * 0.014)
               + 1.4 * sin(y * 0.052 - uTime * 1.1 + x * 0.029);
  uv.x += seaArea * (1.7 * sin(uTime * 0.7 + y * 0.035) / 977.0);
  uv.y += seaArea * (ripple - travel) / 1930.0;

  vec4 moved = texture2D(uMainSampler, uv);
  // Solo se desplazan píxeles que son agua o espuma en ambos sitios.
  // Las hojas, flores, rocas y arena conservan exactamente su texel original.
  float water = min(waterPixel(original.rgb, x, y, shore), waterPixel(moved.rgb, x, y, shore));
  vec4 texture = mix(original, moved, seaArea * water);
  float foam = seaArea * water * smoothstep(398.0, shore + 7.0, y);
  texture.rgb += texture.a * foam * (0.018 + 0.025 * surge);

  // La forma irregular de la costa viaja hacia delante con el agua, no solo con una raya blanca.
  float shape = 3.0 * sin(x * 0.025 + uTime * 0.19)
              + 2.0 * sin(x * 0.061 - uTime * 0.27)
              + 1.2 * sin(x * 0.13 + uTime * 0.31);
  float front = shore + 8.0 + 49.0 * surge + shape * sides;
  float sand = smoothstep(0.11, 0.25, original.r - original.b)
             * smoothstep(-0.05, 0.05, original.r - original.g)
             * (1.0 - waterPixel(original.rgb, x, y, shore));
  float beach = sand * sides * smoothstep(shore - 3.0, shore + 7.0, y);
  float sheet = beach * smoothstep(shore + 1.0, shore + 14.0, y)
              * (1.0 - smoothstep(front - 10.0, front + 1.0, y));

  // La lámina conserva los detalles pintados del agua cercana. Se adelgaza al retirarse.
  vec2 shallowUv = vec2(outTexCoord.x, (shore - 41.0 + (y - shore) * 0.26
                          + 3.0 * sin(x * 0.042 - uTime * 0.8)) / 1930.0);
  vec3 shallow = texture2D(uMainSampler, shallowUv).rgb;
  float wash = sheet * (0.20 + 0.31 * advancing) * surge;
  texture.rgb = mix(texture.rgb, mix(shallow, texture.rgb, 0.32), wash);

  // El agua retrocede antes de que desaparezca la humedad: queda un rastro que se seca.
  float wetReach = shore + 57.0 + shape * sides;
  float wet = beach * smoothstep(shore, shore + 10.0, y)
            * (1.0 - smoothstep(wetReach - 8.0, wetReach + 7.0, y));
  float wetStrength = (0.15 + 0.21 * retreating) * smoothstep(-0.9, 0.1, cycle);
  texture.rgb = mix(texture.rgb, texture.rgb * vec3(0.75, 0.85, 0.81), wet * wetStrength);

  // La espuma de la ilustración se comprime en el borde delantero y se disipa al volver.
  vec2 foamUv = vec2(outTexCoord.x, (shore - 24.0 + (y - front) * 0.42) / 1930.0);
  vec3 foamArt = texture2D(uMainSampler, foamUv).rgb;
  float crest = smoothstep(front - 15.0, front - 5.0, y)
              * (1.0 - smoothstep(front + 1.0, front + 8.0, y));
  float foamAmount = crest * beach * (0.12 + 0.74 * advancing) * surge;
  texture.rgb = mix(texture.rgb, mix(vec3(0.83, 0.99, 0.93), foamArt, 0.48), foamAmount);

  gl_FragColor = tinted(texture);
}
`;

const PIPE = 'CaribbeanSurf';

class CaribbeanSurfPipeline extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
  constructor(game: Phaser.Game) {
    super({ game, fragShader: FRAG });
  }

  onBind() {
    this.set1f('uTime', performance.now() * 0.001);
  }
}

/** El efecto va en la imagen misma: toda la espuma pintada se mueve con el mar. */
export function startAmbientWaves(scene: Phaser.Scene, ambiente: string, background: Phaser.GameObjects.Image) {
  if (ambiente !== 'ambiente-3') return;
  const renderer = scene.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  if (!renderer.pipelines.has(PIPE)) renderer.pipelines.add(PIPE, new CaribbeanSurfPipeline(scene.game));
  background.setPipeline(PIPE);
}
