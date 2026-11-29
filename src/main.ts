import './style.css';
import { GameEngine, RaceResultEntry } from './core/GameEngine';
import { HUD } from './ui/HUD';
import { Menus, GameMode, loadRecords, saveRecords } from './ui/Menus';
import { RACERS, RacerConfig, EngineClass } from './data/racers';
import { TRACKS, TrackConfig, TrackTheme } from './data/tracks';
import { ItemType } from './data/items';

const appRoot = document.getElementById('app')!;

let currentMode: GameMode = 'grand_prix';
let currentRacer: RacerConfig = RACERS[0];
let currentTrack: TrackConfig = TRACKS[0];
let currentCC: EngineClass = 100;
let gpRaceIndex = 0;
let gpScores = new Map<string, number>();

let menusRef: Menus | null = null;

const engine = new GameEngine(
  appRoot,
  (snap) => {
    hud.update(snap);
  },
  (results, bestLap, totalTime) => {
    handleRaceComplete(results, bestLap, totalTime);
  },
  (racer) => {
    menusRef?.refreshRacerPortrait(racer);
  },
);

const hud = new HUD(appRoot, {
  onTogglePause: () => {
    if (engine.getPhase() !== 'RACING' && engine.getPhase() !== 'COUNTDOWN') return;
    engine.audio.playUiClick();
    const next = !engine.isPaused();
    engine.setPaused(next);
    hud.setPausedUI(next);
  },
  onToggleMute: () => {
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    hud.setMutedUI(next);
    menusRef?.syncMuteButton(next);
    return next;
  },
  onRestartRace: () => {
    engine.audio.playUiConfirm();
    hud.setPausedUI(false);
    engine.startRace(currentTrack, currentRacer, currentCC, currentMode === 'time_trial');
  },
  onQuitToMenu: () => {
    engine.audio.playUiClick();
    hud.hide();
    engine.startDemoScene();
    menus.showTitle();
  },
  onOpenSettings: () => {
    menus.openSettingsModal();
  },
  onTouchInput: (partial) => {
    engine.input.setTouchState(partial);
  },
});

const menus = new Menus(appRoot, {
  onStartRace: (mode, racer, track, cc) => {
    currentMode = mode;
    currentRacer = racer;
    currentTrack = track;
    currentCC = cc;
    if (mode === 'grand_prix') {
      gpRaceIndex = 0;
      gpScores = new Map(RACERS.map((r) => [r.id, 0]));
    }
    menus.hide();
    hud.show();
    hud.setMutedUI(engine.audio.isMuted());
    engine.startRace(currentTrack, currentRacer, currentCC, mode === 'time_trial');
  },
  onNextGrandPrixRace: () => {
    if (gpRaceIndex + 1 < TRACKS.length) {
      gpRaceIndex++;
      currentTrack = TRACKS[gpRaceIndex];
      menus.hide();
      hud.show();
      hud.setMutedUI(engine.audio.isMuted());
      engine.startRace(currentTrack, currentRacer, currentCC, false);
    } else {
      const standings = RACERS.map((r) => ({
        racer: r,
        isPlayer: r.id === currentRacer.id,
        points: gpScores.get(r.id) ?? 0,
      })).sort((a, b) => b.points - a.points);

      const playerRank = standings.findIndex((s) => s.isPlayer);
      if (playerRank >= 0 && playerRank <= 2) {
        const rec = loadRecords();
        const trophy = playerRank === 0 ? 'gold' : playerRank === 1 ? 'silver' : 'bronze';
        const prev = rec.trophies[String(currentCC)];
        const rankVal = (t?: string) => (t === 'gold' ? 3 : t === 'silver' ? 2 : t === 'bronze' ? 1 : 0);
        if (rankVal(trophy) > rankVal(prev)) {
          rec.trophies[String(currentCC)] = trophy;
          saveRecords(rec);
        }
      }
      engine.startPodiumScene(standings.slice(0, 3).map((s) => s.racer));
      menus.showPodium(standings, currentCC);
    }
  },
  onRestartCurrentRace: () => {
    menus.hide();
    hud.show();
    hud.setMutedUI(engine.audio.isMuted());
    engine.startRace(currentTrack, currentRacer, currentCC, currentMode === 'time_trial');
  },
  onReturnTitle: () => {
    hud.hide();
    engine.startDemoScene();
    menus.showTitle();
  },
  onToggleMute: () => {
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    hud.setMutedUI(next);
    menus.syncMuteButton(next);
    return next;
  },
  onIsMuted: () => engine.audio.isMuted(),
  onUiClick: () => engine.audio.playUiClick(),
  onUiConfirm: () => engine.audio.playUiConfirm(),
  onPreviewRacer: (racer, playCheer) => {
    if (playCheer) engine.audio.unlock();
    engine.previewRacer(racer, playCheer);
  },
  onAttachSpotlight: (canvas, racer, resetAngle) => {
    engine.attachSpotlight(canvas, racer, resetAngle);
  },
  onDetachSpotlight: () => {
    engine.detachSpotlight();
  },
  onSetSpotlightDragging: (dragging) => {
    engine.setSpotlightDragging(dragging);
  },
  onSpinPreview: (deltaYaw) => {
    engine.spinPreview(deltaYaw);
  },
  onGetTrackPreviews: (onReady) => engine.getTrackPreviews(onReady),
  onGetSettings: () => engine.getSettings(),
  onUpdateSettings: (settings) => engine.applySettings(settings),
});
menusRef = menus;

function handleRaceComplete(results: RaceResultEntry[], bestLap: number, totalTime: number) {
  const rec = loadRecords();
  let changed = false;
  if (isFinite(bestLap) && bestLap > 5) {
    const prev = rec.bestLaps[currentTrack.id];
    if (!prev || bestLap < prev) {
      rec.bestLaps[currentTrack.id] = bestLap;
      changed = true;
    }
  }
  if (currentMode === 'time_trial' && isFinite(totalTime) && totalTime > 15) {
    const prevTotal = rec.bestTotals[currentTrack.id];
    if (!prevTotal || totalTime < prevTotal) {
      rec.bestTotals[currentTrack.id] = totalTime;
      changed = true;
    }
  }
  if (changed) saveRecords(rec);

  if (currentMode === 'grand_prix') {
    for (const entry of results) {
      gpScores.set(entry.racer.id, (gpScores.get(entry.racer.id) ?? 0) + entry.pointsAwarded);
    }
  }

  hud.hide();
  menus.showResults({
    track: currentTrack,
    results,
    mode: currentMode,
    gpRaceIndex,
    gpTotalRaces: TRACKS.length,
    gpScores,
    bestLap,
    totalTime,
  });
}

// Escape / P to pause/resume (closing Settings first if open), M to toggle mute!
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape' && menus.isSettingsOpen()) {
    menus.closeSettingsModal();
    return;
  }
  if ((e.code === 'Escape' || e.code === 'KeyP') && (engine.getPhase() === 'RACING' || engine.getPhase() === 'COUNTDOWN')) {
    (document.activeElement as HTMLElement | null)?.blur();
    engine.audio.playUiClick();
    const next = !engine.isPaused();
    engine.setPaused(next);
    hud.setPausedUI(next);
  } else if (e.code === 'KeyM') {
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    hud.setMutedUI(next);
    menus.syncMuteButton(next);
  }
});

// Auto-pause gracefully if the user switches browser tabs mid-race!
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (engine.getPhase() === 'RACING' || engine.getPhase() === 'COUNTDOWN') && !engine.isPaused()) {
    engine.setPaused(true);
    hud.setPausedUI(true);
  }
});

// Dev & verification hooks (enabled in dev builds or when ?debug=1 is present)
const isDevBuild = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
const enableDebugHooks = isDevBuild || new URLSearchParams(window.location.search).has('debug');
if (enableDebugHooks) {
  (window as unknown as Record<string, unknown>).__mk = {
    jumpToPodium: (racerIds?: string[]) => {
      hud.hide();
      const chosen = (racerIds?.length ? racerIds : ['barb', 'rick', 'brenda']).map(
        (id, idx) => RACERS.find((r) => r.id === id) ?? RACERS[idx],
      );
      const standings = chosen.map((racer, idx) => ({
        racer,
        isPlayer: idx === 0,
        points: 60 - idx * 10,
      }));
      engine.startPodiumScene(chosen);
      menus.showPodium(standings, currentCC);
    },
    startRace: (
      trackId: TrackTheme = 'mario_circuit',
      racerId = 'barb',
      cc: EngineClass = 100,
      skipCountdown = true,
      timeTrial = false,
    ) => {
      const track = TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
      const racer = RACERS.find((r) => r.id === racerId) ?? RACERS[0];
      currentTrack = track;
      currentRacer = racer;
      currentCC = cc;
      currentMode = timeTrial ? 'time_trial' : 'vs_race';
      menus.hide();
      hud.show();
      engine.startRace(track, racer, cc, timeTrial);
      if (skipCountdown) engine.debugSkipCountdown();
    },
    skipCountdown: () => engine.debugSkipCountdown(),
    teleport: (t: number, lateral = 0, speed?: number) => engine.debugTeleport(t, lateral, speed),
    giveItem: (type: ItemType, uses?: number, kartIndex?: number) => engine.debugGiveItem(type, uses, kartIndex),
    forceBrake: (active: boolean) => engine.debugForceBrake(active),
    triggerBoost: (duration = 2.0, strength = 1.45) => engine.debugTriggerBoost(duration, strength),
    forceTouchUI: (active: boolean) => hud.setForceTouchUI(active),
    setupAIShieldTest: () => engine.debugSetupAIShieldTest(),
    unlockAudio: () => engine.audio.unlock(),
    getState: () => engine.debugGetState(),
  };
}
