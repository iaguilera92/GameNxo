. "$PSScriptRoot\ed.ps1"
Set-Location "$PSScriptRoot\..\frontend"
Ed 'src\scenes\ShopScene.ts' { param($s)
  $s = Sub $s "import { addBallPreview, ensureBallAnims, queueInfernoArt } from '../fx/InfernoFx';" "import { addBallPreview, ensureBallAnims, queueInfernoArt } from '../fx/InfernoFx';
import { APOC_TEX, queueApocalipsisArt } from '../fx/apocalipsisCine';"
  $s = Sub $s "    queueEmoteArt(this.load); // emotes legendarios animados de esa oferta" "    queueEmoteArt(this.load); // emotes legendarios animados de esa oferta
    queueApocalipsisArt(this.load, true); // (13-12-2026) la roca y el fuego del meteorito para la card de la ULTI APOCALIPSIS"
  $s }
# sonidos: APOCALIPSIS usa los de la ULTI de FUEGO
Ed 'src\fx\InfernoFx.ts' { param($s) Sub $s "    const own = el === 'fire' ? 'ulti-fuego' :" "    const own = el === 'fire' || el === 'apocalipsis' ? 'ulti-fuego' :" }
Ed 'src\fx\ImpactFx.ts' { param($s) Sub $s "if (kind === 'inferno') sfx(scene, el === 'fire' ? 'impacto-ulti-fuego'" "if (kind === 'inferno') sfx(scene, el === 'fire' || el === 'apocalipsis' ? 'impacto-ulti-fuego'" }
"ok"
