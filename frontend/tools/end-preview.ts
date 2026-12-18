// Vista previa de la pantalla de FIN DE PARTIDO (MatchEndScene) con el reparto de monedas, sin jugar: 1v1 (apuesta de la liga) y 2v2
// (monedas 2v2), victoria y derrota. Uso: /tools/end-preview.html?mode=1v1|2v2&win=1|0
// SOLO VISUAL: los datos llegan con los premios ya "entregados" (_rw, _rankedDone, _playedId, _matchId, _mastery…), así la escena no
// llama al servidor ni cobra, paga ni anota nada. Detrás va el ambiente de bronce, como el partido. (18-12-2026, usuario) los personajes usan
// sus poses DE FRENTE de reposo, ganar y perder, sacadas como en el partido (Character.endClips, fx/matchEnd.ts).
import Phaser from 'phaser';
import { VIEW } from '../src/view/projection';
import { drawCourtView, queueAmbiente } from '../src/view/CourtView';
import { queuePortraitLoads } from '../src/characters/portrait';
import { MatchEndScene, type MatchEndData } from '../src/scenes/MatchEndScene';
import { matchStakes } from '../src/domain/rankedConfig';
import { COINS_2V2 } from '../src/domain/coins2v2';
import { Character, lookForSkin } from '../src/objects/Character';
import { NXO_ANIMS, queueNxoSpriteLoads, registerNxoAnims, sheetsOf } from '../src/objects/NxoActor';

const q = new URLSearchParams(location.search);
const MODE = q.get('mode') === '2v2' ? '2v2' : '1v1';
const WIN = q.get('win') !== '0';
for (const a of document.querySelectorAll<HTMLAnchorElement>('#bar a')) if (a.search === `?mode=${MODE}&win=${WIN ? 1 : 0}`) a.classList.add('on');
const AMB = 'ambiente-bronce';

const SK = { me: 'mai', rival: 'nxo', mate: 'isa', rival2: 'gus' } as const;

function data(): MatchEndData {
  // ME GUSTA como en el partido contra bots (MatchScene.likeData): el rival bot (y en el 2v2 tu compañero y los rivales) dan el suyo a veces
  const likes = MODE === '2v2'
    ? { ids: { me: 'host', ally: 'guest', r1: 'b1', r2: 'b2' }, bots: ['guest', 'b1', 'b2'], listen: () => {} }
    : { ids: { me: 'host', ally: '', r1: 'b1', r2: '' }, bots: ['b1'], listen: () => {} };
  const done = { _rw: null, _rankedDone: true, _playedId: 'preview', _matchId: 'preview', _mastery: null, _coinGainSet: true, _mvp2v2: 0 };
  const base = { likes, win: WIN, playerName: 'TÚ', playerGames: WIN ? 2 : 1, rivalGames: WIN ? 1 : 2, botName: 'NXO', rivalName: 'NXO' };
  if (MODE === '1v1') {
    const { entry, prize } = matchStakes('bronze', 1);
    return { ...base, ...done, skins: { me: SK.me, rival: SK.rival }, ranked: { delta: WIN ? prize - entry : -entry, rank: 'bronze', level: 5, bet: 1, entry, pot: prize } } as MatchEndData;
  }
  const delta = WIN ? COINS_2V2.win : -COINS_2V2.loss;
  return {
    ...base, ...done, rivalName: 'NXO', skins: { me: SK.me, mate: SK.mate, rival: SK.rival, rival2: SK.rival2 },
    doubles: { allyName: 'ISA', rival2Name: 'GUS' }, pointStats: { me: 9, ally: 6, r1: 7, r2: 4 },
    _c2: { before: 60, after: 60 + delta, delta, bet: 1 }, // saldo 2v2 de ejemplo
  } as MatchEndData;
}

class Fondo extends Phaser.Scene {
  constructor() { super('Fondo'); }
  preload() {
    // los personajes de frente tardan (todas sus tiras): la pantalla aparece recién con todo cargado; mientras, el avance
    const txt = this.add.text(VIEW.W / 2, VIEW.H / 2, 'CARGANDO 0 %', { fontFamily: 'sans-serif', fontSize: '30px', color: '#ffffff' }).setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (v: number) => txt.setText(`CARGANDO ${Math.round(v * 100)} %`));
    this.load.once(Phaser.Loader.Events.COMPLETE, () => txt.destroy());
    queueAmbiente(this.load, AMB);
    queuePortraitLoads(this.load);
    const list = (MODE === '2v2' ? [SK.me, SK.rival, SK.mate, SK.rival2] : [SK.me, SK.rival]).map((k) => [k, 'front'] as [string, 'front']);
    // solo las tiras BÁSICAS de cada uno (reposo, correr, golpes base, ganar…) y su derrota: cargar todas las de cuatro personajes tardaba ~30 s.
    // (18-12-2026) con solo reposo/ganar/perder registerNxoAnims no creaba sus animaciones (pide todas las básicas: nxoSpritesReady) y las cards
    // salían con el RETRATO en vez del personaje animado, distintas de la app
    const basic = new Set(list.flatMap(([k]) => NXO_ANIMS.map((a) => `${k}-front-${a}`)));
    const sheet = this.load.spritesheet.bind(this.load);
    this.load.spritesheet = ((key: string, ...rest: unknown[]) => (basic.has(key) || /-x-defeat$/.test(key) ? (sheet as (...a: unknown[]) => Phaser.Loader.LoaderPlugin)(key, ...rest) : this.load)) as typeof this.load.spritesheet;
    queueNxoSpriteLoads(this.load, sheetsOf(list));
    this.load.spritesheet = sheet;
  }
  create() {
    const prev = localStorage.getItem('dev.ambiente');
    localStorage.setItem('dev.ambiente', AMB);
    drawCourtView(this, AMB);
    if (prev === null) localStorage.removeItem('dev.ambiente'); else localStorage.setItem('dev.ambiente', prev);
    this.cameras.main.setScroll((VIEW.W - this.scale.width) / 2, 0).setZoom(VIEW.CAM_ZOOM);
    registerNxoAnims(this);
    // poses de frente de cada uno (reposo, ganar, perder), como playMatchEnd: un personaje de paso, solo para leerlas
    const clipsOf = (skin: string) => {
      const ch = new Character(this, -999, -999, lookForSkin(skin, 'front'), 'front'); // como el rival del partido
      const c = ch.endClips() ?? undefined;
      ch.destroy();
      return c;
    };
    const d = data();
    d.clips = { me: clipsOf(SK.me), rival: clipsOf(SK.rival) };
    if (MODE === '2v2') d.clips2 = { me: clipsOf(SK.mate), rival: clipsOf(SK.rival2) };
    this.scene.add(MatchEndScene.KEY, MatchEndScene, true, d);
  }
}

(window as unknown as { __game: Phaser.Game }).__game = new Phaser.Game({ type: Phaser.AUTO, parent: document.body, backgroundColor: '#000', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: VIEW.W, height: VIEW.H }, render: { antialias: true }, scene: Fondo });
