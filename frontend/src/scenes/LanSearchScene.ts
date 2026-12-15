import Phaser from 'phaser';
import { loadBet2v2 } from '../ui/PlayEntry2v2';
import { queuePortraitLoads } from '../characters/portrait';
import { isMascotaId, queueMascotaPerfil } from '../mascotas/mascotaArt';
import { getPlayer } from '../domain/playerStore';
import type { PlayerState } from '../domain/player';
import { equippedFrame, isFrameId } from '../domain/profileFrames';
import { completedMasteries } from '../domain/characterPassives';
import { FONT, restartOnResize } from '../ui/theme';
import { searchSpinner } from '../ui/searchSpinner';
import { UI, flatButton, stadiumBg } from '../ui/ui';
import { showConfirm } from '../ui/ConfirmDialog';
import { totalWins } from '../logic/Stats';
import { playMatchMusic, setRoomMatchMusic, stopMatchMusic } from '../fx/matchMusic';
import { queueVersusDuoArt, showVersus as showVersusScreen } from '../ui/VersusScreen';
import { afterSceneLoad } from '../ui/sceneLoad';
import { lookForSkin, playerLook } from '../objects/Character';
import { queueNxoSpriteLoads, sheetsOf } from '../objects/NxoActor';
import { lastSinglesAmbiente, queueAmbiente } from '../view/CourtView';
import type { SkinId } from '../characters/skins';
import { getProfile } from '../logic/Profile';
import { charColorOf } from '../domain/charColors';
import { connect } from '../net/NetClient';
import { clearMatchStage, markMatchStage } from '../debug/crashWatch';
import { SINGLES_SEARCH_MS } from '../net/config';
import { riskPlayerId } from '../net/riskApi';
import { botNamesFor } from '../net/doubles';
import { netDoublesSkinsFor, rivalFor } from '../characters/catalog';
import { MatchNet } from '../net/MatchNet';
import { doublesFill, rankedSearchPanel } from '../ui/searchPanel';
import { doublesSearchPanelNow, league2v2Id } from '../ui/PlayEntry2v2';
import { preloadSearchTimer, searchTimer, styleSearchTitle } from '../ui/searchTimer';
import { startIntroMusic, stopIntroMusic } from '../fx/introMusic';
import { preloadRankBadges } from '../ui/RankBadge';
import { rankedView } from '../logic/Ranked';
import { RANKS, type RankId } from '../domain/ranks';
import { EV, type ErrorMsg, type MatchedMsg, type SearchingMsg } from '../net/protocol';

/**
 * Búsqueda de rival en el servidor multijugador (LAN). La lanza JUGAR cuando hay un servidor configurado.
 *  - Pide partida (mm:find). El servidor empareja con quien esté esperando o crea una sala y cuenta 5 s.
 *  - Emparejados: pantalla VS y partido en red (MatchScene con `net`), sin confirmaciones.
 *  - Sin rival en una búsqueda pública: se abre automáticamente el VS con un rival local.
 */
export interface LanSearchData {
  /** datos con los que se abre el flujo BOT de siempre si no hay rival */
  fallback: Record<string, unknown>;
  /** (21-11-2026) '2v2': busca un COMPAÑERO (2 humanos del mismo equipo contra 2 bots); sin él se ofrece el 2v2 contra bots */
  mode?: '1v1' | '2v2';
  /** (27-11-2026) DUELO entre amigos: clave de la sala privada (solo entra el amigo) y su nombre; sin él no hay bot: vuelve al menú */
  duelKey?: string;
  duelName?: string;
}

export class LanSearchScene extends Phaser.Scene {
  private fallback: Record<string, unknown> = {};
  private mode: '1v1' | '2v2' = '1v1';
  private done = false;
  private cleanup: (() => void)[] = [];

  constructor() {
    super('LanSearch');
  }

  private duelKey: string | null = null;
  private duelName = '';

  init(data: LanSearchData) {
    this.fallback = data?.fallback ?? {};
    this.duelKey = typeof data?.duelKey === 'string' ? data.duelKey : null;
    this.duelName = data?.duelName ?? '';
    this.mode = data?.mode === '2v2' ? '2v2' : '1v1';
    this.done = false;
    this.matched = false;
    this.fill = null;
    this.cleanup = [];
  }

  preload() {
    queuePortraitLoads(this.load); // (09-12-2026, memoria) el partido libera los retratos que no usa: se vuelven a pedir aquí (pantalla VS)
    queueMascotaPerfil(this.load, getPlayer().equipped.mascota);
    // liga de la apuesta (la misma pantalla que la búsqueda contra el BOT)
    if (this.rk) preloadRankBadges(this.load, [rankedView().league]);
    preloadSearchTimer(this.load);
    if (this.mode === '2v2') preloadRankBadges(this.load, [league2v2Id()], true); // (21-11-2026) emblema de tu LIGA 2V2 en la búsqueda
  }

  private get bet(): number | null {
    return (this.fallback.ranked as { bet?: number } | undefined)?.bet ?? null;
  }

  /** ¿Ranked o AMISTOSO? (ambos muestran liga y apuesta, igual que la búsqueda contra el BOT) */
  private get rk() {
    return !!this.bet || !!this.fallback.unranked;
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;
    restartOnResize(this, () => !this.matched);
    startIntroMusic(this); // la música del menú SIGUE durante la búsqueda (se corta al salir el VS); si no sonaba, arranca
    this.cameras.main.fadeIn(200, 0, 0, 0);
    stadiumBg(this, 0.55);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup.forEach((f) => f()));
    this.toMatch = false;
    this.load.maxParallelDownloads = 3;
    const skin = getProfile().skin;
    if (this.mode === '2v2') queueVersusDuoArt(this, [skin, rivalFor(skin)]);
    queueNxoSpriteLoads(this.load, sheetsOf([[skin, 'back'], [skin, 'front']]));
    if (this.load.list.size) this.load.start();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (!this.toMatch) stopMatchMusic(this); // búsqueda cancelada / sin rival: la música no sigue sonando
    });

    // mismo aspecto que la búsqueda contra el BOT (MatchmakingScene): anillo con la pelota, reloj encima del título
    const c = this.add.container(W / 2, H * 0.44);
    searchSpinner(this, c, W, H);
    const duo = this.mode === '2v2';
    const title = this.add.text(0, 216, duo ? 'BUSCANDO PARTIDA 1/4' : this.duelKey ? 'DUELO' : 'BUSCANDO RIVAL', { fontFamily: FONT, fontSize: '40px', color: UI.text }).setOrigin(0.5).setLetterSpacing(2);
    c.add(title);
    styleSearchTitle(this, c, title); // (21-11-2026) título con el estilo del mockup
    const count = searchTimer(this, c, 0, 142, 200); // (21-11-2026) placa con cronómetro (assets/buscando/contador.webp)
    this.title = title;
    // liga + lo invertido / premio (o AMISTOSO), como en la búsqueda contra el BOT
    // (20-11-2026, usuario) 2v2: la misma presentación con las MONEDAS 2V2 (lo invertido y el premio)
    const panel = duo ? doublesSearchPanelNow(this) : this.rk ? rankedSearchPanel(this, { bet: this.bet, unranked: !this.bet }, () => undefined, () => undefined) : [];
    const cancel = flatButton(this, W / 2, H * 0.84, 300, 86, 'CANCELAR', () => this.cancelSearch(), { fontSize: 34 }); // (21-11-2026, usuario) CANCELAR más grande

    const publicSingles = !duo && !this.duelKey;
    const deadline = this.time.now + SINGLES_SEARCH_MS;
    const startFallback = () => this.noRival('No se encontró rival');
    const startCountdown = (end: number) => {
      const tick = () => count.setText(`0:${String(Math.max(0, Math.ceil((end - this.time.now) / 1000))).padStart(2, '0')}`);
      tick();
      return this.time.addEvent({ delay: 100, loop: true, callback: tick });
    };
    let clock = publicSingles ? startCountdown(deadline) : null;
    let fallbackTimer = publicSingles ? this.time.delayedCall(SINGLES_SEARCH_MS, startFallback) : null;
    const searchFailed = (message: string) => {
      if (this.done || !this.scene.isActive()) return;
      if (!publicSingles) {
        this.noRival(message);
        return;
      }
      if (!fallbackTimer) fallbackTimer = this.time.delayedCall(Math.max(0, deadline - this.time.now), startFallback);
    };

    connect()
      .then((tr) => {
        if (this.done || !this.scene.isActive()) return;
        const onSearching = (m: SearchingMsg) => {
          if (this.done) return;
          // 2v2: "BUSCANDO PARTIDA n/4", que se va llenando de bots mientras se espera al compañero (el servidor espera 10 s)
          // (03-12-2026) 2v2 con un AMIGO invitado (sala privada): se le espera a él, sin llenar con bots
          if (duo && !this.duelKey) this.fill = doublesFill(this, title, m.timeoutMs);
          else if (duo) title.setText(`ESPERANDO A ${this.duelName.toUpperCase()}`);
          else title.setText(this.duelKey ? `ESPERANDO A ${this.duelName.toUpperCase()}` : 'BUSCANDO RIVAL 1/2'); // jugadores en la sala
          // La sala ya existe: el servidor decide entre emparejar y agotar la búsqueda.
          fallbackTimer?.remove();
          fallbackTimer = null;
          clock?.remove();
          clock = startCountdown(this.time.now + m.timeoutMs);
        };
        const onMatched = (m: MatchedMsg) => {
          if (this.done) return;
          this.done = true;
          fallbackTimer?.remove();
          clock?.remove();
          this.fill?.full(); // 2v2: llegó el compañero, 4/4
          cancel.destroy();
          this.versus(new MatchNet(tr, m.roomId, m.role, m.opponent, m.gamesToWin, m.token, m.mode ?? '1v1'), () => {
            if (panel.length) this.tweens.add({ targets: panel, alpha: 0, duration: 220, onComplete: () => panel.forEach((o) => o.destroy()) });
            this.tweens.add({ targets: c, alpha: 0, scale: 0.85, duration: 220 });
          }, m.ambiente);
        };
        const onTimeout = () => searchFailed('No se encontró rival');
        const onError = (e: ErrorMsg) => searchFailed(e.message);
        const onDisc = () => searchFailed('Se perdió la conexión con el servidor');
        tr.on(EV.SEARCHING, onSearching as (d: never) => void);
        tr.on(EV.MATCHED, onMatched as (d: never) => void);
        tr.on(EV.TIMEOUT, onTimeout as (d: never) => void);
        tr.on(EV.ERROR, onError as (d: never) => void);
        tr.on('disconnect', onDisc as (d: never) => void);
        this.cleanup.push(() => {
          tr.off(EV.SEARCHING, onSearching as (d: never) => void);
          tr.off(EV.MATCHED, onMatched as (d: never) => void);
          tr.off(EV.TIMEOUT, onTimeout as (d: never) => void);
          tr.off(EV.ERROR, onError as (d: never) => void);
          tr.off('disconnect', onDisc as (d: never) => void);
        });
        const p = getProfile();
        tr.emit(EV.FIND, { mode: this.mode, device: riskPlayerId(), ...(this.duelKey ? { key: this.duelKey } : {}), ...(this.mode === '1v1' ? { lastAmbiente: lastSinglesAmbiente() } : {}), ...(this.fallback.unranked ? { friendly: true } : {}), profile: { name: p.name, level: p.level, skin: p.skin, zoneStats: p.zoneStats, charge: p.charge, color: p.color, wins: totalWins(), masteredCharacters: completedMasteries(getPlayer().mastery), frame: equippedFrame(getPlayer() as PlayerState) ?? undefined, league: rankedView().league, zone: getPlayer().equipped.zone, mascota: getPlayer().equipped.mascota, ...(this.mode === '2v2' && loadBet2v2() === 2 ? { bet2v2: 2 } : {}) } }); // (cambio 839) la apuesta 2v2 la paga el servidor
        this.cleanup.push(() => {
          // salir de la escena sin emparejar = cancelar la búsqueda (no queda sala fantasma)
          if (!this.matched) tr.emit(EV.CANCEL);
        });
      })
      .catch(() => searchFailed('Servidor no disponible'));
  }

  private matched = false;
  /** 2v2: el contador n/4 de la búsqueda */
  private fill: ReturnType<typeof doublesFill> | null = null;
  private title: Phaser.GameObjects.Text | null = null;
  private toMatch = false;
  private ambiente = '';

  private cancelSearch() {
    if (this.done) return;
    this.done = true;
    this.scene.start('Menu'); // el SHUTDOWN envía mm:cancel
  }

  /** Sin rival: completa la partida pública o vuelve al menú tras un duelo privado. */
  private noRival(why: string) {
    if (this.done) return;
    this.done = true;
    // (27-11-2026) duelo: sin bot; avisa y vuelve al menú
    if (this.duelKey) {
      // (27-11-2026) duelo: sin bot; avisa un momento y vuelve al menú
      const msg = why === 'No se encontró rival' ? `${(this.duelName || 'Tu amigo').toUpperCase()} NO LLEGÓ` : why.toUpperCase();
      this.title?.setText(msg);
      if (this.title && this.title.width > this.scale.width - 40) this.title.setScale((this.scale.width - 40) / this.title.width);
      this.time.delayedCall(2200, () => this.scene.start('Menu'));
      return;
    }
    if (this.mode === '2v2') {
      // (20-11-2026, usuario) 2v2 sin compañero online: NO se pregunta; el lugar que falta se llena con un bot (4/4) y se juega contra bots
      // sin servidor (o error antes de buscar): un llenado corto con bots, para que igual se vea 1/4 → 4/4
      const quick = !this.fill && this.title ? 1500 : 0;
      if (quick && this.title) this.fill = doublesFill(this, this.title, quick);
      this.time.delayedCall(quick, () => this.fill?.full());
      this.time.delayedCall(quick + 450, () => this.scene.start('Matchmaking', { ...this.fallback, skipSearch: true }));
      return;
    }
    this.scene.start('Matchmaking', { ...this.fallback, skipSearch: true });
  }

  /** Emparejados: pantalla VS y partido en red. */
  private versus(net: MatchNet, dismissSearch: () => void, serverAmbiente?: string) {
    this.matched = true;
    markMatchStage('vs', `${net.mode} sala ${net.roomId.slice(0, 6)} yo ${getProfile().skin} vs ${net.opponent.skin}`); // (14-12-2026) debug/crashWatch
    let cancelled = false;
    let goingToMatch = false;
    let toMatch: Phaser.Time.TimerEvent | undefined;
    let musicIn: Phaser.Time.TimerEvent | undefined;
    const offEnd = net.onEnd((e) => {
      if (goingToMatch) return;
      cancelled = true;
      clearMatchStage();
      toMatch?.remove();
      musicIn?.remove();
      stopMatchMusic(this, false);
      offEnd();
      net.dispose();
      showConfirm(this, {
        title: 'PARTIDA CANCELADA',
        message: e.kind === 'disconnect' ? 'Se perdió la conexión con el servidor' : net.mode === '2v2' ? 'Tu compañero abandonó antes de empezar' : 'El rival abandonó antes de empezar',
        detail: '¿Buscar otra partida?',
        confirmLabel: 'BUSCAR',
        cancelLabel: 'MENÚ',
        onConfirm: () => (this.duelKey ? this.scene.start('Menu') : this.scene.restart({ fallback: this.fallback, mode: this.mode })),
        onCancel: () => this.scene.start('Menu'),
        depth: 9000,
      });
    });
    this.cleanup.push(() => {
      offEnd();
      if (!goingToMatch && !cancelled) net.dispose();
      if (!goingToMatch) clearMatchStage();
    });

    const present = () => {
      if (cancelled) return;
      dismissSearch();
      this.showMatchedVersus(net, serverAmbiente);
      musicIn = this.time.delayedCall(1000, () => playMatchMusic(this, this.ambiente));
      toMatch = this.time.delayedCall(2700 + (net.mode === '2v2' ? 200 : 0), () => {
        afterSceneLoad(this, () => {
          if (cancelled) return;
          goingToMatch = true;
          offEnd();
          this.toMatch = true;
          markMatchStage('carga');
          // La VS sigue encima hasta que ambos jugadores estén listos.
          this.scene.launch('Match', { botName: net.opponent.name, rivalLevel: net.opponent.level, net, ambiente: this.ambiente, cover: this.scene.key });
          this.scene.bringToTop();
        });
      });
    };
    if (net.mode === '2v2') {
      const bots = netDoublesSkinsFor(net.roomId, getProfile().skin, net.opponent.skin);
      queueVersusDuoArt(this, [net.opponent.skin, bots.rival1, bots.rival2]); // (06-12-2026) también los 2 bots de la sala
      afterSceneLoad(this, present);
    } else {
      present();
    }
  }

  private showMatchedVersus(net: MatchNet, serverAmbiente?: string) {
    stopIntroMusic(this, 400);
    const p = getProfile();
    const opp = net.opponent;
    // 2v2: opponent es tu COMPAÑERO; enfrente van 2 bots (nombres iguales en los dos teléfonos)
    const [b1, b2] = botNamesFor(net.roomId);
    const duo = net.mode === '2v2';
    // (06-12-2026, usuario) 2v2: los 2 bots salen de la sala (los mismos en los dos teléfonos y en el partido: MatchScene.duo)
    const bots = netDoublesSkinsFor(net.roomId, p.skin, opp.skin);
    const masteredCharacters = completedMasteries(getPlayer().mastery);
    showVersusScreen(
      this,
      { name: duo ? p.name + ' / ' + opp.name : p.name, level: p.level, look: playerLook(p.skin), portraitSkin: p.skin as SkinId, mascota: getPlayer().equipped.mascota, wins: totalWins(), masteredCharacters, color: p.color, frame: equippedFrame(getPlayer() as PlayerState), league: this.rk && !this.duelKey && !duo ? rankedView().league : null }, // (15-12-2026) LIGA: tu insignia
      // TEMPORAL: en online 1v1 mostrar NXO como personaje rival; el nombre y los datos siguen siendo los del oponente real.
      duo
        ? { name: b1 + ' / ' + b2, level: Math.round((p.level + opp.level) / 2), look: lookForSkin(bots.rival1, 'front', p.skin), portraitSkin: bots.rival1, wins: 0, frame: null }
        : { name: opp.name, level: opp.level, look: lookForSkin('nxo', 'front', p.skin), portraitSkin: 'nxo', color: 'classic', wins: opp.wins, masteredCharacters: opp.masteredCharacters, frame: isFrameId(opp.frame) ? opp.frame : null, mascota: isMascotaId(opp.mascota) ? opp.mascota : undefined, league: this.rk && !this.duelKey && RANKS.some((r) => r.id === opp.league) ? (opp.league as RankId) : null }, // TEMPORAL: avatar NXO para online 1v1
      // (19-11-2026) 2v2: abajo, tú y tu compañero en su entrada; arriba, los 2 bots del host (los mismos personajes que en el partido)
      duo
        ? {
            mySkin: p.skin,
            mateSkin: opp.skin,
            rivals: [bots.rival1, bots.rival2],
            // (19-11-2026, usuario) una card por persona: tú, tu compañero y los 2 bots del host
            cards: {
              me: { name: p.name, level: p.level, look: playerLook(p.skin), masteredCharacters },
              mate: { name: opp.name, level: opp.level, look: playerLook(opp.skin), masteredCharacters: opp.masteredCharacters },
              rival1: { name: b1, level: Math.round((p.level + opp.level) / 2), look: lookForSkin(bots.rival1, 'front', p.skin) },
              rival2: { name: b2, level: Math.round((p.level + opp.level) / 2), look: lookForSkin(bots.rival2, 'front', p.skin) },
            },
          }
        : undefined,
    );
    // Misma cancha y misma música en los dos teléfonos.
    const rival = duo ? bots.rival1 : 'nxo'; // TEMPORAL: cargar NXO para el avatar rival online
    queueNxoSpriteLoads(this.load, sheetsOf([[rival, 'front'], [opp.skin, duo ? 'back' : 'front'], ...(duo ? [[bots.rival2, 'front']] as [string, 'front'][] : [])]));
    this.ambiente = setRoomMatchMusic(this, net.roomId, net.mode === '2v2', serverAmbiente);
    queueAmbiente(this.load, this.ambiente);
    if (!this.load.isLoading() && this.load.list.size) this.load.start();
  }
}
