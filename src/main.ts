import './style.css';
import { GameEngine, RaceResultEntry } from './core/GameEngine';
import { HUD } from './ui/HUD';
import { Menus, GameMode, loadRecords, saveRecords } from './ui/Menus';
import { RACERS, RacerConfig } from './data/racers';
import { TRACKS, TrackConfig } from './data/tracks';

const appRoot = document.getElementById('app')!;

let currentMode: GameMode = 'grand_prix';
let currentRacer: RacerConfig = RACERS[0];
let currentTrack: TrackConfig = TRACKS[0];
let currentCC: 50 | 100 | 150 = 100;
let gpRaceIndex = 0;
let gpScores = new Map<string, number>();

const engine = new GameEngine(
  appRoot,
  (snap) => {
    hud.update(snap);
  },
  (results, bestLap) => {
    handleRaceComplete(results, bestLap);
  },
);

const hud = new HUD(appRoot, {
  onTogglePause: () => {
    if (engine.getPhase() !== 'RACING' && engine.getPhase() !== 'COUNTDOWN') return;
    const next = !engine.isPaused();
    engine.setPaused(next);
    hud.setPausedUI(next);
  },
  onToggleMute: () => {
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    return next;
  },
  onRestartRace: () => {
    hud.setPausedUI(false);
    engine.startRace(currentTrack, currentRacer, currentCC);
  },
  onQuitToMenu: () => {
    hud.hide();
    engine.startDemoScene();
    menus.showTitle();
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
    engine.startRace(currentTrack, currentRacer, currentCC);
  },
  onNextGrandPrixRace: () => {
    if (gpRaceIndex + 1 < TRACKS.length) {
      gpRaceIndex++;
      currentTrack = TRACKS[gpRaceIndex];
      menus.hide();
      hud.show();
      engine.startRace(currentTrack, currentRacer, currentCC);
    } else {
      // Show Grand Prix Trophy Podium & save trophy!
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
      menus.showPodium(standings, currentCC);
    }
  },
  onRestartCurrentRace: () => {
    menus.hide();
    hud.show();
    engine.startRace(currentTrack, currentRacer, currentCC);
  },
  onReturnTitle: () => {
    hud.hide();
    engine.startDemoScene();
    menus.showTitle();
  },
  onToggleMute: () => {
    const next = !engine.audio.isMuted();
    engine.audio.setMuted(next);
    return next;
  },
});

function handleRaceComplete(results: RaceResultEntry[], bestLap: number) {
  // Save best lap record
  if (isFinite(bestLap) && bestLap > 5) {
    const rec = loadRecords();
    const prev = rec.bestLaps[currentTrack.id];
    if (!prev || bestLap < prev) {
      rec.bestLaps[currentTrack.id] = bestLap;
      saveRecords(rec);
    }
  }

  // Accumulate Grand Prix points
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
  });
}

// Escape key to pause/resume during active race
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && (engine.getPhase() === 'RACING' || engine.getPhase() === 'COUNTDOWN')) {
    const next = !engine.isPaused();
    engine.setPaused(next);
    hud.setPausedUI(next);
  }
});
