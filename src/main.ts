import './style.css';
import { GameEngine, RaceResultEntry } from './core/GameEngine';
import { HUD } from './ui/HUD';
import { Menus, GameMode, loadRecords, saveRecords } from './ui/Menus';
import { RACERS, RacerConfig, EngineClass } from './data/racers';
import { CupId, TRACKS, TrackConfig, TrackTheme, getCupById } from './data/tracks';
import { ItemType } from './data/items';
import { ChaosMutatorId } from './core/ChaosMutator';
import { PolaroidPhotoData } from './effects/PhotoFinish';

const appRoot = document.getElementById('app')!;

let currentMode: GameMode = 'grand_prix';
let currentRacer: RacerConfig = RACERS[0];
let currentCoPilot: RacerConfig | null = null;
let currentTrack: TrackConfig = TRACKS[0];
let currentCC: EngineClass = 100;
let currentCupId: CupId = 'all_cup';
let gpTracks: TrackConfig[] = [...TRACKS];
let gpRaceIndex = 0;
let gpScores = new Map<string, number>();

let menusRef: Menus | null = null;
let hudRef: HUD | null = null;

const engine = new GameEngine(
  appRoot,
  (snap) => {
    hudRef?.update(snap);
  },
  (results, bestLap, totalTime, polaroid) => {
    handleRaceComplete(results, bestLap, totalTime, polaroid);
  },
  (racer) => {
    menusRef?.refreshRacerPortrait(racer);
  },
  (payload) => {
    hudRef?.postBroadcast(payload);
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
    engine.startRace(currentTrack, currentRacer, currentCC, currentMode === 'time_trial', {
      coPilot: currentCoPilot,
      chaosMode: currentMode === 'chaos_cup',
    });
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
hudRef = hud;
hud.setVoiceAnnouncer(engine.getSettings().voiceAnnouncer);

// Live real-FPS telemetry badge (updated 2Hz from actual rendered frames; toggleable in Settings)
const fpsBadge = document.createElement('div');
fpsBadge.id = 'fps-badge';
fpsBadge.className = 'fps-badge';
fpsBadge.innerHTML = `<span class="fps-dot"></span><span class="fps-val">-- FPS</span><span class="fps-ms"></span>`;
appRoot.appendChild(fpsBadge);
const fpsValEl = fpsBadge.querySelector('.fps-val') as HTMLElement;
const fpsMsEl = fpsBadge.querySelector('.fps-ms') as HTMLElement;
let showFpsEnabled = engine.getSettings().showFps;
let lastFpsText = '';
let lastMsText = '';
let lastFpsTier = '';
const syncFpsVisibility = (enabled: boolean) => {
  showFpsEnabled = enabled;
  fpsBadge.classList.toggle('hidden', !enabled);
};
syncFpsVisibility(showFpsEnabled);
engine.setOnFpsUpdate((fps, frameMs) => {
  if (!showFpsEnabled) return;
  const valText = `${fps} FPS`;
  const msText = `${frameMs.toFixed(1)}ms`;
  const tier = fps >= 55 ? 'fps-good' : fps >= 35 ? 'fps-mid' : 'fps-low';
  if (valText !== lastFpsText) {
    lastFpsText = valText;
    fpsValEl.textContent = valText;
  }
  if (msText !== lastMsText) {
    lastMsText = msText;
    fpsMsEl.textContent = msText;
  }
  if (tier !== lastFpsTier) {
    if (lastFpsTier) fpsBadge.classList.remove(lastFpsTier);
    lastFpsTier = tier;
    fpsBadge.classList.add(tier);
  }
});

const menus = new Menus(appRoot, {
  onStartRace: (mode, racer, track, cc, opts) => {
    currentMode = mode;
    currentRacer = racer;
    currentCoPilot = mode === 'time_trial' ? null : (opts?.coPilot ?? null);
    currentTrack = track;
    currentCC = cc;
    if (mode === 'grand_prix') {
      currentCupId = opts?.cupId ?? 'all_cup';
      const cup = getCupById(currentCupId);
      gpTracks = cup.trackIds.map((id) => TRACKS.find((t) => t.id === id) ?? TRACKS[0]);
      gpRaceIndex = 0;
      currentTrack = gpTracks[0];
      gpScores = new Map(RACERS.map((r) => [r.id, 0]));
    }
    menus.hide();
    hud.show();
    hud.setMutedUI(engine.audio.isMuted());
    engine.startRace(currentTrack, currentRacer, currentCC, mode === 'time_trial', {
      coPilot: currentCoPilot,
      chaosMode: mode === 'chaos_cup',
    });
  },
  onNextGrandPrixRace: () => {
    if (gpRaceIndex + 1 < gpTracks.length) {
      gpRaceIndex++;
      currentTrack = gpTracks[gpRaceIndex];
      menus.hide();
      hud.show();
      hud.setMutedUI(engine.audio.isMuted());
      engine.startRace(currentTrack, currentRacer, currentCC, false, {
        coPilot: currentCoPilot,
        chaosMode: false,
      });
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
      const cup = getCupById(currentCupId);
      engine.startPodiumScene(standings.slice(0, 3).map((s) => s.racer));
      menus.showPodium(standings, currentCC, cup.name, gpTracks.length);
    }
  },
  onRestartCurrentRace: () => {
    menus.hide();
    hud.show();
    hud.setMutedUI(engine.audio.isMuted());
    engine.startRace(currentTrack, currentRacer, currentCC, currentMode === 'time_trial', {
      coPilot: currentCoPilot,
      chaosMode: currentMode === 'chaos_cup',
    });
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
  onSetResultsSidebarOpen: (open) => {
    engine.setResultsSidebarOpen(open);
  },
  onGetTrackPreviews: (onReady) => engine.getTrackPreviews(onReady),
  onGetSettings: () => engine.getSettings(),
  onUpdateSettings: (settings) => {
    engine.applySettings(settings);
    hud.setVoiceAnnouncer(settings.voiceAnnouncer);
    syncFpsVisibility(settings.showFps);
  },
  onGetGamepadInfo: () => engine.input.getGamepadInfo(),
  onPollGamepadLive: () => engine.input.pollRawGamepadState(),
  onTestRumble: () => engine.input.testRumble(),
});
menusRef = menus;

function handleRaceComplete(
  results: RaceResultEntry[],
  bestLap: number,
  totalTime: number,
  polaroid: PolaroidPhotoData | null,
) {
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

  const cup = getCupById(currentCupId);
  hud.hide();
  menus.showResults({
    track: currentTrack,
    results,
    mode: currentMode,
    cupName: cup.name,
    gpRaceIndex,
    gpTotalRaces: gpTracks.length,
    gpScores,
    bestLap,
    totalTime,
    polaroid,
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

// Console-grade controller navigation across Title, Driver Select, Course Select, Settings, Pause & Results!
let gpFocusedEl: HTMLElement | null = null;
const clearGpFocus = () => {
  if (gpFocusedEl) {
    gpFocusedEl.classList.remove('gp-focus');
    gpFocusedEl = null;
  }
};
const setGpFocus = (el: HTMLElement | null) => {
  if (gpFocusedEl && gpFocusedEl !== el) {
    gpFocusedEl.classList.remove('gp-focus');
  }
  gpFocusedEl = el;
  if (gpFocusedEl) {
    gpFocusedEl.classList.add('gp-focus');
    gpFocusedEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
};
const isLiveSelectCard = (el: HTMLElement): boolean =>
  el.classList.contains('char-tile') ||
  el.classList.contains('track-card') ||
  el.classList.contains('copilot-chip');

const getFocusRestoreSelector = (el: HTMLElement): string | null => {
  if (el.id) return `#${el.id}`;
  if (el.classList.contains('char-tile') && el.dataset.id) return `.char-tile[data-id="${el.dataset.id}"]`;
  if (el.classList.contains('track-card') && el.dataset.track) return `.track-card[data-track="${el.dataset.track}"]`;
  if (el.classList.contains('copilot-chip') && el.dataset.copilot) return `.copilot-chip[data-copilot="${el.dataset.copilot}"]`;
  if (el.dataset.cup) return `[data-cup="${el.dataset.cup}"]`;
  if (el.dataset.format) return `[data-format="${el.dataset.format}"]`;
  if (el.dataset.cc) return `[data-cc="${el.dataset.cc}"]`;
  if (el.dataset.tab) return `[data-tab="${el.dataset.tab}"]`;
  return null;
};
// Global browser audio unlock + controller autoplay notice:
// Browsers do not count W3C Gamepad API polling as a user gesture for Web Audio autoplay policy,
// so if a player navigates/races purely with a controller before any click/key, show a one-click pill
// and immediately unlock audio on the very first click, tap, or keypress anywhere on the page!
let audioUnlockPill: HTMLButtonElement | null = null;
let controllerTriedAudio = false;

const syncAudioUnlockPill = () => {
  const show = controllerTriedAudio && engine.audio.isAutoplayBlocked();
  if (show) {
    if (!audioUnlockPill) {
      audioUnlockPill = document.createElement('button');
      audioUnlockPill.id = 'audio-unlock-pill';
      audioUnlockPill.className = 'audio-unlock-pill';
      audioUnlockPill.type = 'button';
      audioUnlockPill.tabIndex = -1;
      audioUnlockPill.innerHTML =
        '<span class="audio-pill-icon">🔇</span><span>Sound paused by browser — <strong>click or press any key once</strong></span>';
      audioUnlockPill.addEventListener('click', () => {
        engine.audio.unlock();
      });
      document.body.appendChild(audioUnlockPill);
    }
    audioUnlockPill.classList.remove('hidden');
  } else if (audioUnlockPill) {
    audioUnlockPill.classList.add('hidden');
  }
};

const handleUserAudioGesture = () => {
  const wasBlocked = engine.audio.isAutoplayBlocked() || !engine.audio.isUnlocked();
  if (wasBlocked) {
    engine.audio.unlock();
    if (controllerTriedAudio) {
      window.setTimeout(() => {
        if (engine.audio.isUnlocked()) {
          controllerTriedAudio = false;
          engine.audio.playUiConfirm();
        }
        syncAudioUnlockPill();
      }, 30);
    }
  }
};

window.addEventListener('pointerdown', handleUserAudioGesture, { capture: true, passive: true });
window.addEventListener('touchstart', handleUserAudioGesture, { capture: true, passive: true });
window.addEventListener('keydown', handleUserAudioGesture, { capture: true, passive: true });
window.addEventListener('gamepadconnected', () => {
  engine.audio.unlock();
  syncAudioUnlockPill();
});
engine.audio.onUnlockStateChange(() => syncAudioUnlockPill());

window.addEventListener('pointerdown', clearGpFocus, { passive: true });

interface FocusItem {
  el: HTMLElement;
  rect: DOMRect;
  cx: number;
  cy: number;
}

function getVisibleMenuItems(): FocusItem[] {
  const settingsModal = document.querySelector('#settings-modal-layer:not(.hidden)');
  const pauseModal = document.querySelector('#hud-pause-modal:not(.hidden)');
  const menusLayer = document.getElementById('menus-layer');
  const scope =
    settingsModal ??
    pauseModal ??
    (menusLayer && !menusLayer.classList.contains('hidden') ? menusLayer : null);
  if (!scope) return [];
  const all = scope.querySelectorAll<HTMLElement>('button, input[type="range"], input[type="checkbox"]');
  const items: FocusItem[] = [];
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if ((el as HTMLButtonElement).disabled) continue;
    if (el.closest('.hidden')) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    items.push({
      el,
      rect,
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.5,
    });
  }
  return items;
}

function findSpatialNeighbor(
  cur: FocusItem,
  items: FocusItem[],
  dir: 'up' | 'down' | 'left' | 'right',
): HTMLElement {
  if (dir === 'left' || dir === 'right') {
    const isRight = dir === 'right';
    const sameRowBand = (cand: FocusItem) =>
      Math.abs(cand.cy - cur.cy) <= Math.max(cur.rect.height, cand.rect.height) * 0.65 + 10;

    // 1) Nearest item strictly left/right in the same visual row
    let best: FocusItem | null = null;
    let bestScore = Infinity;
    const sameRowPeers: FocusItem[] = [];
    for (const cand of items) {
      if (cand.el === cur.el) continue;
      if (sameRowBand(cand)) {
        sameRowPeers.push(cand);
        const dx = isRight ? cand.cx - cur.cx : cur.cx - cand.cx;
        if (dx > 4) {
          const score = dx + Math.abs(cand.cy - cur.cy) * 0.6;
          if (score < bestScore) {
            bestScore = score;
            best = cand;
          }
        }
      }
    }
    if (best) return best.el;

    // 2) Wrap horizontally within the same multi-item row
    if (sameRowPeers.length > 0) {
      let wrapItem = sameRowPeers[0];
      for (const cand of sameRowPeers) {
        if (isRight ? cand.cx < wrapItem.cx : cand.cx > wrapItem.cx) {
          wrapItem = cand;
        }
      }
      return wrapItem.el;
    }

    // 3) Broader cone for staggered side-by-side panels (e.g. Driver Select left grid <-> right card)
    let coneBest: FocusItem | null = null;
    let coneScore = Infinity;
    for (const cand of items) {
      if (cand.el === cur.el) continue;
      const dx = isRight ? cand.cx - cur.cx : cur.cx - cand.cx;
      const dy = Math.abs(cand.cy - cur.cy);
      if (dx > 16 && dy < dx * 0.85) {
        const score = dx + dy * 1.8;
        if (score < coneScore) {
          coneScore = score;
          coneBest = cand;
        }
      }
    }
    return coneBest ? coneBest.el : cur.el;
  }

  // Vertical navigation (up / down): strictly move across visual rows, preferring aligned columns
  const isDown = dir === 'down';
  const minVertGap = Math.min(cur.rect.height * 0.45, 16) + 4;
  let best: FocusItem | null = null;
  let bestScore = Infinity;
  for (const cand of items) {
    if (cand.el === cur.el) continue;
    const dy = isDown ? cand.cy - cur.cy : cur.cy - cand.cy;
    if (dy <= minVertGap) continue;
    const horizOverlap = Math.min(cur.rect.right, cand.rect.right) - Math.max(cur.rect.left, cand.rect.left);
    const horizGap = horizOverlap >= 0 ? 0 : -horizOverlap;
    const score = dy + horizGap * 2.4 + Math.abs(cand.cx - cur.cx) * 0.35;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  if (best) return best.el;

  // Wrap top <-> bottom preferring horizontal alignment
  let wrapBest: FocusItem | null = null;
  let wrapScore = Infinity;
  let extremeY = isDown ? Infinity : -Infinity;
  for (const cand of items) {
    if (isDown ? cand.cy < extremeY : cand.cy > extremeY) {
      extremeY = cand.cy;
    }
  }
  for (const cand of items) {
    if (cand.el === cur.el) continue;
    if (Math.abs(cand.cy - extremeY) <= Math.max(cur.rect.height, cand.rect.height) * 0.75 + 14) {
      const score = Math.abs(cand.cx - cur.cx);
      if (score < wrapScore) {
        wrapScore = score;
        wrapBest = cand;
      }
    }
  }
  return wrapBest ? wrapBest.el : cur.el;
}

function stepControllerMenus() {
  if (!document.hidden) {
    // While the Controller Tester tab is open, let every button (A, B, Start, Stick, D-pad) test freely without closing Settings!
    if (menus.isControllerTabOpen()) {
      engine.input.pollPausePressed();
      engine.input.pollMenuNav();
      clearGpFocus();
      requestAnimationFrame(stepControllerMenus);
      return;
    }

    // Start / Options button toggles pause mid-race (also refreshes gamepadConnected with zero DOM work)
    const pausePressed = engine.input.pollPausePressed();
    if (pausePressed) {
      if (menus.isSettingsOpen()) {
        menus.closeSettingsModal();
      } else if (engine.getPhase() === 'RACING' || engine.getPhase() === 'COUNTDOWN') {
        engine.audio.playUiClick();
        const next = !engine.isPaused();
        engine.setPaused(next);
        hud.setPausedUI(next);
        if (!next) clearGpFocus();
      }
    }

    if (engine.input.isGamepadConnected()) {
      if (gpFocusedEl && !document.contains(gpFocusedEl)) {
        clearGpFocus();
      }
      const nav = engine.input.pollMenuNav();
      if (nav.back || nav.dir || nav.confirm) {
        controllerTriedAudio = true;
        engine.audio.unlock();
        syncAudioUnlockPill();
        const items = getVisibleMenuItems();
        if (items.length > 0) {
          if (nav.back) {
            if (menus.isSettingsOpen()) {
              menus.closeSettingsModal();
            } else if (engine.isPaused()) {
              engine.audio.playUiClick();
              engine.setPaused(false);
              hud.setPausedUI(false);
              clearGpFocus();
            } else {
              const backItem = items.find(
                (it) => it.el.id.includes('back') || it.el.id.includes('close') || it.el.id.includes('menu'),
              );
              if (backItem) backItem.el.click();
            }
          } else if (nav.dir) {
            const curItem = gpFocusedEl ? items.find((it) => it.el === gpFocusedEl) ?? null : null;
            // Allow Left/Right on a focused range slider (Music/SFX Volume, Deadzone) to adjust its value!
            if (
              curItem &&
              curItem.el instanceof HTMLInputElement &&
              curItem.el.type === 'range' &&
              (nav.dir === 'left' || nav.dir === 'right')
            ) {
              const min = Number(curItem.el.min || 0);
              const max = Number(curItem.el.max || 100);
              const step = Number(curItem.el.step || 1);
              const delta = Math.max(step, Math.round((max - min) / 20)) * (nav.dir === 'right' ? 1 : -1);
              const nextVal = Math.max(min, Math.min(max, Number(curItem.el.value) + delta));
              if (nextVal !== Number(curItem.el.value)) {
                curItem.el.value = String(nextVal);
                curItem.el.dispatchEvent(new Event('input', { bubbles: true }));
                engine.audio.playUiClick();
              }
            } else {
              let nextEl: HTMLElement;
              if (!curItem) {
                // On Driver/Course Select, move directly from the currently selected card on the very first D-pad/stick tap!
                const selectedCard = items.find(
                  (it) => it.el.classList.contains('selected') && isLiveSelectCard(it.el),
                );
                if (selectedCard) {
                  nextEl = findSpatialNeighbor(selectedCard, items, nav.dir);
                } else {
                  const preferred =
                    items.find((it) => it.el.classList.contains('selected')) ??
                    items.find((it) => it.el.classList.contains('active')) ??
                    items.find((it) => it.el.classList.contains('btn-primary')) ??
                    items[0];
                  nextEl = preferred.el;
                }
              } else {
                nextEl = findSpatialNeighbor(curItem, items, nav.dir);
              }
              if (nextEl !== gpFocusedEl) {
                const autoSelect = isLiveSelectCard(nextEl) && !nextEl.classList.contains('selected');
                if (autoSelect) {
                  const restoreSel = getFocusRestoreSelector(nextEl);
                  const needsClickSfx = nextEl.classList.contains('char-tile');
                  nextEl.click();
                  const rebound = restoreSel ? document.querySelector<HTMLElement>(restoreSel) : null;
                  setGpFocus(rebound ?? (document.contains(nextEl) ? nextEl : null));
                  if (needsClickSfx) engine.audio.playUiClick();
                } else {
                  setGpFocus(nextEl);
                  engine.audio.playUiClick();
                }
              }
            }
          } else if (nav.confirm) {
            const curItem = gpFocusedEl ? items.find((it) => it.el === gpFocusedEl) ?? null : null;
            if (!curItem) {
              const preferred = items.find((it) => it.el.classList.contains('btn-primary')) ?? items[0];
              setGpFocus(preferred.el);
              preferred.el.click();
              if (!document.contains(preferred.el)) clearGpFocus();
            } else if (isLiveSelectCard(curItem.el) && curItem.el.classList.contains('selected')) {
              // Pressing A on the already-selected Driver / Co-Pilot / Course immediately confirms & advances!
              const confirmBtn =
                document.querySelector<HTMLElement>('#btn-confirm-racer') ??
                document.querySelector<HTMLElement>('#btn-start-single');
              if (confirmBtn) {
                clearGpFocus();
                confirmBtn.click();
              } else {
                curItem.el.click();
              }
            } else {
              const restoreSel = getFocusRestoreSelector(curItem.el);
              curItem.el.click();
              if (gpFocusedEl && !document.contains(gpFocusedEl)) {
                const rebound = restoreSel ? document.querySelector<HTMLElement>(restoreSel) : null;
                setGpFocus(rebound);
              }
            }
          }
        } else if (gpFocusedEl) {
          clearGpFocus();
        }
      }
    } else if (gpFocusedEl) {
      clearGpFocus();
    }
  }
  requestAnimationFrame(stepControllerMenus);
}
requestAnimationFrame(stepControllerMenus);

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
      coPilotId?: string | null,
      chaosMode = false,
    ) => {
      const track = TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
      const racer = RACERS.find((r) => r.id === racerId) ?? RACERS[0];
      const coPilot = coPilotId ? (RACERS.find((r) => r.id === coPilotId) ?? null) : null;
      currentTrack = track;
      currentRacer = racer;
      currentCoPilot = timeTrial ? null : coPilot;
      currentCC = cc;
      currentMode = timeTrial ? 'time_trial' : chaosMode ? 'chaos_cup' : 'vs_race';
      menus.hide();
      hud.show();
      engine.startRace(track, racer, cc, timeTrial, { coPilot: currentCoPilot, chaosMode });
      if (skipCountdown) engine.debugSkipCountdown();
    },
    skipCountdown: () => engine.debugSkipCountdown(),
    teleport: (t: number, lateral = 0, speed?: number) => engine.debugTeleport(t, lateral, speed),
    giveItem: (type: ItemType, uses?: number, kartIndex?: number) => engine.debugGiveItem(type, uses, kartIndex),
    forceBrake: (active: boolean) => engine.debugForceBrake(active),
    triggerBoost: (duration = 2.0, strength = 1.45) => engine.debugTriggerBoost(duration, strength),
    triggerUltimate: () => engine.debugTriggerUltimate(),
    swapSeat: () => engine.debugSwapSeat(),
    triggerMutation: () => engine.debugTriggerMutation(),
    setChaosMutator: (id: ChaosMutatorId) => engine.debugSetChaosMutator(id),
    teleportToGlideRamp: (index = 0) => engine.debugTeleportToGlideRamp(index),
    triggerPhotoFinish: (quickResults = false) => engine.debugTriggerPhotoFinish(quickResults),
    getPolaroid: () => engine.debugGetPolaroid(),
    forceTouchUI: (active: boolean) => hud.setForceTouchUI(active),
    setupAIShieldTest: () => engine.debugSetupAIShieldTest(),
    unlockAudio: () => engine.audio.unlock(),
    getState: () => engine.debugGetState(),
  };
}
