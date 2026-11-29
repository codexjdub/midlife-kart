import { RACERS, RacerConfig, EngineClass } from '../data/racers';
import { TRACKS, TrackConfig } from '../data/tracks';
import { APP_VERSION, APP_BUILD_LABEL } from '../data/version';
import { RaceResultEntry } from '../core/GameEngine';
import { GameSettings, GraphicsQuality, loadSettings, saveSettings } from '../core/Settings';
import { formatTime, ordinalSuffix } from './HUD';

export type GameMode = 'grand_prix' | 'vs_race' | 'time_trial';

export interface SavedRecords {
  bestLaps: Record<string, number>;
  bestTotals: Record<string, number>;
  trophies: Record<string, 'gold' | 'silver' | 'bronze'>; // keyed by '50' | '100' | '150' | '200'
}

export function loadRecords(): SavedRecords {
  try {
    const raw = localStorage.getItem('midlife_kart_records_v2');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bestLaps: parsed.bestLaps ?? {},
        bestTotals: parsed.bestTotals ?? {},
        trophies: parsed.trophies ?? {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return { bestLaps: {}, bestTotals: {}, trophies: {} };
}

export function saveRecords(rec: SavedRecords) {
  try {
    localStorage.setItem('midlife_kart_records_v2', JSON.stringify(rec));
  } catch {
    // ignore
  }
}

export interface MenuCallbacks {
  onStartRace: (mode: GameMode, racer: RacerConfig, track: TrackConfig, cc: EngineClass) => void;
  onNextGrandPrixRace: () => void;
  onRestartCurrentRace: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => boolean;
  onIsMuted?: () => boolean;
  onUiClick?: () => void;
  onUiConfirm?: () => void;
  onPreviewRacer?: (racer: RacerConfig, playCheer: boolean) => void;
  onAttachSpotlight?: (canvas: HTMLCanvasElement, racer: RacerConfig, resetAngle: boolean) => void;
  onDetachSpotlight?: () => void;
  onSetSpotlightDragging?: (dragging: boolean) => void;
  onSpinPreview?: (deltaYaw: number) => void;
  onGetTrackPreviews?: (onReady?: (trackId: string, dataUrl: string) => void) => Map<string, string>;
  onGetSettings?: () => GameSettings;
  onUpdateSettings?: (settings: GameSettings) => void;
}

const TRACK_EMBLEMS: Record<string, string> = {
  mario_circuit: '🍄',
  koopa_beach: '🐢',
  bowsers_castle: '🔥',
  rainbow_road: '🌈',
  hoa_cul_de_sac: '🏡',
};

export class Menus {
  private readonly root: HTMLElement;
  private readonly settingsLayer: HTMLElement;
  private readonly callbacks: MenuCallbacks;

  private mode: GameMode = 'grand_prix';
  private selectedCC: EngineClass = 100;
  private selectedRacer: RacerConfig = RACERS[0];
  private selectedTrack: TrackConfig = TRACKS[0];

  constructor(container: HTMLElement, callbacks: MenuCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'menus-layer';
    this.root.className = 'menus-layer';
    container.appendChild(this.root);

    this.settingsLayer = document.createElement('div');
    this.settingsLayer.id = 'settings-modal-layer';
    this.settingsLayer.className = 'settings-modal-layer hidden';
    container.appendChild(this.settingsLayer);

    this.showTitle();
  }

  public isSettingsOpen(): boolean {
    return !this.settingsLayer.classList.contains('hidden');
  }

  public closeSettingsModal() {
    (document.activeElement as HTMLElement | null)?.blur();
    this.settingsLayer.classList.add('hidden');
    this.settingsLayer.innerHTML = '';
  }

  public syncMuteButton(muted: boolean) {
    const muteBtn = this.root.querySelector('#btn-title-mute');
    if (muteBtn) muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  }

  public openSettingsModal() {
    this.callbacks.onUiClick?.();
    const current = this.callbacks.onGetSettings?.() ?? loadSettings();
    let draft: GameSettings = { ...current };

    const render = () => {
      this.settingsLayer.classList.remove('hidden');
      this.settingsLayer.innerHTML = `
        <div class="settings-card" role="dialog" aria-label="Game Settings">
          <div class="settings-header">
            <h3>⚙ SETTINGS</h3>
            <button id="btn-settings-close" class="btn-ghost" tabindex="-1">✕ Close</button>
          </div>

          <div class="settings-group">
            <label class="settings-label">Graphics Quality</label>
            <div class="settings-pills">
              ${(['high', 'medium', 'low'] as GraphicsQuality[])
                .map(
                  (q) => `<button class="settings-pill ${draft.graphics === q ? 'active' : ''}" data-gfx="${q}" tabindex="-1">${
                    q === 'high' ? 'High (Shadows + HD)' : q === 'medium' ? 'Medium (Balanced)' : 'Low (Max FPS)'
                  }</button>`,
                )
                .join('')}
            </div>
          </div>

          <div class="settings-group">
            <label class="settings-label">Music Volume <span id="val-music-vol">${Math.round(draft.musicVolume * 100)}%</span></label>
            <input id="inp-music-vol" type="range" min="0" max="100" value="${Math.round(draft.musicVolume * 100)}" class="settings-slider" />
          </div>

          <div class="settings-group">
            <label class="settings-label">Sound Effects Volume <span id="val-sfx-vol">${Math.round(draft.sfxVolume * 100)}%</span></label>
            <input id="inp-sfx-vol" type="range" min="0" max="100" value="${Math.round(draft.sfxVolume * 100)}" class="settings-slider" />
          </div>

          <div class="settings-group settings-toggle-row">
            <div>
              <div class="settings-label">Dynamic Resolution Scaling</div>
              <small class="settings-hint">Automatically adjusts resolution if FPS drops below 50</small>
            </div>
            <input id="inp-dyn-res" type="checkbox" ${draft.dynamicResolution ? 'checked' : ''} class="settings-check" />
          </div>

          <div class="settings-footer">
            <button id="btn-settings-done" class="btn-primary full-w" tabindex="-1">Save &amp; Close</button>
          </div>
        </div>
      `;

      const applyDraft = () => {
        saveSettings(draft);
        this.callbacks.onUpdateSettings?.({ ...draft });
      };

      this.settingsLayer.querySelectorAll('[data-gfx]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          (e.currentTarget as HTMLElement | null)?.blur();
          this.callbacks.onUiClick?.();
          draft = { ...draft, graphics: (btn as HTMLElement).dataset.gfx as GraphicsQuality };
          applyDraft();
          render();
        });
      });

      const musicSlider = this.settingsLayer.querySelector('#inp-music-vol') as HTMLInputElement;
      const musicLabel = this.settingsLayer.querySelector('#val-music-vol')!;
      musicSlider.addEventListener('input', () => {
        const pct = Number(musicSlider.value);
        musicLabel.textContent = `${pct}%`;
        draft = { ...draft, musicVolume: pct / 100 };
        applyDraft();
      });

      const sfxSlider = this.settingsLayer.querySelector('#inp-sfx-vol') as HTMLInputElement;
      const sfxLabel = this.settingsLayer.querySelector('#val-sfx-vol')!;
      sfxSlider.addEventListener('input', () => {
        const pct = Number(sfxSlider.value);
        sfxLabel.textContent = `${pct}%`;
        draft = { ...draft, sfxVolume: pct / 100 };
        applyDraft();
      });

      const dynCheck = this.settingsLayer.querySelector('#inp-dyn-res') as HTMLInputElement;
      dynCheck.addEventListener('change', () => {
        this.callbacks.onUiClick?.();
        draft = { ...draft, dynamicResolution: dynCheck.checked };
        applyDraft();
      });

      const closeModal = () => {
        this.callbacks.onUiClick?.();
        this.closeSettingsModal();
      };

      this.settingsLayer.querySelector('#btn-settings-close')!.addEventListener('click', closeModal);
      this.settingsLayer.querySelector('#btn-settings-done')!.addEventListener('click', closeModal);
    };

    render();
  }

  public refreshRacerPortrait(racer: RacerConfig) {
    this.root.querySelectorAll(`img[data-racer-portrait="${racer.id}"]`).forEach((el) => {
      (el as HTMLImageElement).src = racer.portrait;
    });
  }

  public hide() {
    this.callbacks.onDetachSpotlight?.();
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
  }

  public showTitle() {
    this.callbacks.onDetachSpotlight?.();
    this.root.classList.remove('hidden');
    this.root.classList.remove('podium-mode');
    const records = loadRecords();
    const isMuted = this.callbacks.onIsMuted?.() ?? false;
    const trophyBadge = (cc: EngineClass) => {
      const t = records.trophies[String(cc)];
      if (t === 'gold') return '🏆';
      if (t === 'silver') return '🥈';
      if (t === 'bronze') return '🥉';
      return '';
    };

    this.root.innerHTML = `
      <div class="screen title-screen">
        <div class="title-card mk-title-card">
          <div class="title-top-row">
            <div class="checkered-ribbon">🍄 MUSHROOM CUP • ${TRACKS.length} COURSES • ARCADE KART</div>
            <span class="version-badge" id="app-version-badge" title="${APP_BUILD_LABEL}">${APP_VERSION}</span>
          </div>
          <h1 class="game-logo mk-logo">MIDLIFE <span>KART</span></h1>
          <p class="game-subtitle">Classic Mario Kart Tracks, Drift &amp; Items • Starring 8 Middle-Aged Legends</p>

          <div class="cc-selector cc-4" role="group" aria-label="Engine Class">
            ${([50, 100, 150, 200] as const)
              .map(
                (cc) => `
              <button class="cc-btn ${this.selectedCC === cc ? 'active' : ''} ${cc === 200 ? 'cc-200' : ''}" data-cc="${cc}">
                <span class="cc-val">${cc}cc</span>
                <span class="cc-desc">${
                  cc === 50 ? 'Cruisin’' : cc === 100 ? 'Classic' : cc === 150 ? 'Pro' : 'Frantic!'
                } ${trophyBadge(cc)}</span>
              </button>
            `,
              )
              .join('')}
          </div>

          <div class="title-actions">
            <button id="btn-mode-gp" class="btn-primary btn-lg">🏆 Grand Prix</button>
            <button id="btn-mode-vs" class="btn-secondary btn-lg">🏁 VS Race</button>
            <button id="btn-mode-tt" class="btn-secondary btn-lg">⏱ Time Trials</button>
          </div>

          <div class="roster-strip">
            ${RACERS.map((r) => `<img src="${r.portrait}" data-racer-portrait="${r.id}" alt="${r.name}" title="${r.name} — ${r.nickname}" />`).join('')}
          </div>

          <div class="title-footer">
            <span><strong>WASD/Arrows</strong> Drive • <strong>Space</strong> Drift &amp; Trick • <strong>E/Shift</strong> Item (Hold = Shield) • <strong>R</strong> Rear View • <strong>M</strong> Mute</span>
            <div class="title-footer-right">
              <span class="version-meta">${APP_VERSION} • ${APP_BUILD_LABEL}</span>
              <button id="btn-title-settings" class="btn-ghost">⚙ Settings</button>
              <button id="btn-title-mute" class="btn-ghost">${isMuted ? '🔇 Muted' : '🔊 Sound'}</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('.cc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        this.selectedCC = Number((btn as HTMLElement).dataset.cc) as EngineClass;
        this.showTitle();
      });
    });

    this.root.querySelector('#btn-mode-gp')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.mode = 'grand_prix';
      this.showCharacterSelect(false);
    });

    this.root.querySelector('#btn-mode-vs')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.mode = 'vs_race';
      this.showCharacterSelect(false);
    });

    this.root.querySelector('#btn-mode-tt')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.mode = 'time_trial';
      this.showCharacterSelect(false);
    });

    this.root.querySelector('#btn-title-settings')!.addEventListener('click', () => {
      this.openSettingsModal();
    });

    const muteBtn = this.root.querySelector('#btn-title-mute')!;
    muteBtn.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    });
  }

  public showCharacterSelect(userChangedRacer = false) {
    this.root.classList.remove('hidden');
    this.root.classList.remove('podium-mode');
    const r = this.selectedRacer;
    this.callbacks.onPreviewRacer?.(r, userChangedRacer);

    const modeTitle =
      this.mode === 'grand_prix'
        ? `Mushroom Cup Grand Prix (${TRACKS.length} Tracks)`
        : this.mode === 'time_trial'
          ? 'Time Trials (3 Starting Mushrooms)'
          : 'VS Race';

    const statBar = (label: string, val: number, col: string) => `
      <div class="stat-row">
        <span class="stat-label">${label}</span>
        <div class="stat-track">
          <div class="stat-fill" style="width:${(val / 5) * 100}%; background:${col}"></div>
        </div>
        <span class="stat-num">${val}/5</span>
      </div>
    `;

    this.root.innerHTML = `
      <div class="screen select-screen">
        <div class="panel-shell">
          <div class="panel-header">
            <button id="btn-back-title" class="btn-ghost">← Back</button>
            <div>
              <h2>SELECT DRIVER</h2>
              <p class="panel-sub">${modeTitle} • ${this.selectedCC}cc</p>
            </div>
            <div class="header-spacer"></div>
          </div>

          <div class="char-layout">
            <div class="char-grid">
              ${RACERS.map(
                (item) => `
                <button class="char-tile ${item.id === r.id ? 'selected' : ''}" data-id="${item.id}" style="--accent:${item.color}">
                  <img src="${item.portrait}" data-racer-portrait="${item.id}" alt="${item.name}" />
                  <div class="char-tile-info">
                    <span class="char-name">${item.name}</span>
                    <span class="char-class">${item.weightClass}</span>
                  </div>
                </button>
              `,
              ).join('')}
            </div>

            <div class="char-spotlight" style="--accent:${r.color}">
              <div class="spotlight-3d-stage" id="spotlight-spin-stage" title="Drag left or right to spin the live 3D kart!">
                <canvas id="spotlight-live-canvas" class="spotlight-live-canvas" aria-label="${r.name} live 3D kart"></canvas>
                <span class="class-badge spotlight-class-pill">${r.weightClass.toUpperCase()} CLASS • AGE ${r.age}</span>
                <span class="spotlight-drag-hint">⟳ Drag to spin 3D kart</span>
              </div>
              <div class="spotlight-title-row">
                <h3>${r.name}</h3>
                <div class="spotlight-nick">“${r.nickname}”</div>
              </div>
              <p class="spotlight-bio">${r.tagline}</p>

              <div class="stat-list">
                ${statBar('Top Speed', r.stats.speed, '#ef4444')}
                ${statBar('Acceleration', r.stats.accel, '#f59e0b')}
                ${statBar('Handling', r.stats.handling, '#10b981')}
                ${statBar('Weight', r.stats.weight, '#3b82f6')}
              </div>

              <button id="btn-confirm-racer" class="btn-primary btn-lg full-w">
                ${this.mode === 'grand_prix' ? '🍄 Start Mushroom Cup →' : 'Choose Course →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-back-title')!.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.showTitle();
    });

    // Attach live scissored 3D turntable spotlight inside the card!
    const liveCanvas = this.root.querySelector('#spotlight-live-canvas') as HTMLCanvasElement;
    this.callbacks.onAttachSpotlight?.(liveCanvas, r, !userChangedRacer);

    // Interactive drag-to-spin on spotlight stage (rotates live 3D kart inside the card!)
    const spinStage = this.root.querySelector('#spotlight-spin-stage') as HTMLElement;
    let dragging = false;
    let lastX = 0;
    spinStage.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      spinStage.classList.add('grabbing');
      this.callbacks.onSetSpotlightDragging?.(true);
      spinStage.setPointerCapture?.(e.pointerId);
    });
    spinStage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      this.callbacks.onSpinPreview?.(dx * 0.016);
    });
    const endDrag = () => {
      dragging = false;
      spinStage.classList.remove('grabbing');
      this.callbacks.onSetSpotlightDragging?.(false);
    };
    spinStage.addEventListener('pointerup', endDrag);
    spinStage.addEventListener('pointercancel', endDrag);

    this.root.querySelectorAll('.char-tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        const id = (tile as HTMLElement).dataset.id;
        const found = RACERS.find((x) => x.id === id);
        if (found && found.id !== this.selectedRacer.id) {
          this.selectedRacer = found;
          this.showCharacterSelect(true);
        }
      });
    });

    this.root.querySelector('#btn-confirm-racer')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      if (this.mode === 'grand_prix') {
        this.selectedTrack = TRACKS[0];
        this.callbacks.onStartRace('grand_prix', this.selectedRacer, TRACKS[0], this.selectedCC);
      } else {
        this.showTrackSelect();
      }
    });
  }

  public showTrackSelect() {
    this.callbacks.onDetachSpotlight?.();
    this.root.classList.remove('hidden');
    this.root.classList.remove('podium-mode');
    const records = loadRecords();
    const previews = this.callbacks.onGetTrackPreviews?.((trackId, dataUrl) => {
      const img = this.root.querySelector(`img[data-track-thumb="${trackId}"]`) as HTMLImageElement | null;
      if (img) {
        img.src = dataUrl;
        img.classList.add('loaded');
      }
    });

    this.root.innerHTML = `
      <div class="screen select-screen">
        <div class="panel-shell">
          <div class="panel-header">
            <button id="btn-back-char" class="btn-ghost">← Drivers</button>
            <div>
              <h2>MUSHROOM CUP COURSES</h2>
              <p class="panel-sub">${this.mode === 'time_trial' ? 'Time Trials' : 'VS Race'} • ${this.selectedRacer.name} (${this.selectedCC}cc)</p>
            </div>
            <div class="header-spacer"></div>
          </div>

          <div class="track-grid">
            ${TRACKS.map((t, idx) => {
              const bestLap = records.bestLaps[t.id];
              const bestTotal = records.bestTotals[t.id];
              const emblem = TRACK_EMBLEMS[t.id] ?? '🏁';
              const thumb = previews?.get(t.id) ?? '';
              const isNew = t.id === 'hoa_cul_de_sac';
              return `
                <button class="track-card ${t.id === this.selectedTrack.id ? 'selected' : ''}" data-track="${t.id}" style="--accent:${t.accentColor}">
                  <div class="track-thumb-wrap" style="background:linear-gradient(160deg, ${t.skyTop}, ${t.skyBottom})">
                    <img src="${thumb}" data-track-thumb="${t.id}" alt="${t.name} 3D Preview" class="track-thumb ${thumb ? 'loaded' : ''}" />
                    <span class="track-num-pill">${emblem} COURSE ${idx + 1}${isNew ? ' • NEW!' : ''}</span>
                    <span class="track-diff-pill">${t.difficulty}</span>
                  </div>
                  <div class="track-card-body">
                    <h3>${t.name}</h3>
                    <p>${t.subtitle}</p>
                    <div class="track-meta">
                      <span>${t.cupName} • ${t.laps} Laps</span>
                      <span>${
                        this.mode === 'time_trial'
                          ? `Record: ${bestTotal ? formatTime(bestTotal) : '--:--.--'}`
                          : `Best Lap: ${bestLap ? formatTime(bestLap) : '--:--.--'}`
                      }</span>
                    </div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="panel-footer-cta">
            <button id="btn-start-single" class="btn-primary btn-lg">🏁 Race ${this.selectedTrack.name}!</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-back-char')!.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.showCharacterSelect(false);
    });

    this.root.querySelectorAll('.track-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        const id = (card as HTMLElement).dataset.track;
        const found = TRACKS.find((t) => t.id === id);
        if (found) {
          this.selectedTrack = found;
          this.showTrackSelect();
        }
      });
    });

    this.root.querySelector('#btn-start-single')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.callbacks.onStartRace(this.mode, this.selectedRacer, this.selectedTrack, this.selectedCC);
    });
  }

  public showResults(params: {
    track: TrackConfig;
    results: RaceResultEntry[];
    mode: GameMode;
    gpRaceIndex: number;
    gpTotalRaces: number;
    gpScores: Map<string, number>;
    bestLap: number;
    totalTime: number;
  }) {
    this.callbacks.onDetachSpotlight?.();
    this.root.classList.remove('hidden');
    this.root.classList.remove('podium-mode');
    const playerRes = params.results.find((r) => r.isPlayer)!;
    const isFinalGpRace = params.mode === 'grand_prix' && params.gpRaceIndex + 1 >= params.gpTotalRaces;

    const playerQuote =
      params.mode === 'time_trial' || playerRes.rank <= 3
        ? playerRes.racer.winQuote
        : playerRes.racer.loseQuote;

    this.root.innerHTML = `
      <div class="screen results-screen">
        <div class="panel-shell results-shell">
          <div class="results-banner">
            <div class="results-place">${
              params.mode === 'time_trial'
                ? '⏱ TIME TRIAL'
                : `#${playerRes.rank}${ordinalSuffix(playerRes.rank).toUpperCase()} PLACE!`
            }</div>
            <div>
              <h2>${params.track.name} — Finish</h2>
              <p class="panel-sub">
                ${
                  params.mode === 'grand_prix'
                    ? `Mushroom Cup Race ${params.gpRaceIndex + 1} of ${params.gpTotalRaces}`
                    : params.mode === 'time_trial'
                      ? `Total Time: ${formatTime(params.totalTime)}`
                      : 'VS Race'
                }
                • Best Lap: ${formatTime(params.bestLap)}
              </p>
            </div>
          </div>

          <div class="racer-quote-bubble" style="--accent:${playerRes.racer.color}">
            <img src="${playerRes.racer.portrait}" data-racer-portrait="${playerRes.racer.id}" alt="${playerRes.racer.name}" />
            <div>
              <strong>${playerRes.racer.name} (“${playerRes.racer.nickname}”) says:</strong>
              <p>“${playerQuote}”</p>
            </div>
          </div>

          <div class="results-table">
            ${params.results
              .map((entry) => {
                const totalPts = params.gpScores.get(entry.racer.id) ?? entry.pointsAwarded;
                return `
                  <div class="result-row ${entry.isPlayer ? 'is-player' : ''}">
                    <span class="res-rank">${entry.rank}${ordinalSuffix(entry.rank)}</span>
                    <img src="${entry.racer.portrait}" data-racer-portrait="${entry.racer.id}" alt="${entry.racer.name}" class="res-avatar" />
                    <span class="res-name">${entry.racer.name} ${entry.isPlayer ? '<em class="you-tag">YOU</em>' : ''}</span>
                    <span class="res-time mono">${formatTime(entry.finishTime)}</span>
                    ${
                      params.mode === 'grand_prix'
                        ? `<span class="res-pts">+${entry.pointsAwarded} <strong>(${totalPts} pts)</strong></span>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="results-actions">
            ${
              params.mode === 'grand_prix'
                ? `<button id="btn-res-next" class="btn-primary btn-lg">${
                    isFinalGpRace ? '🏆 View Mushroom Cup Podium →' : '🏁 Next Course →'
                  }</button>`
                : `<button id="btn-res-again" class="btn-primary btn-lg">🔁 Race Again</button>`
            }
            <button id="btn-res-menu" class="btn-secondary">Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-res-next')?.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.callbacks.onNextGrandPrixRace();
    });
    this.root.querySelector('#btn-res-again')?.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.callbacks.onRestartCurrentRace();
    });
    this.root.querySelector('#btn-res-menu')!.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onReturnTitle();
    });
  }

  public showPodium(standings: { racer: RacerConfig; isPlayer: boolean; points: number }[], cc: EngineClass) {
    this.callbacks.onDetachSpotlight?.();
    this.root.classList.remove('hidden');
    this.root.classList.add('podium-mode');
    const top3 = standings.slice(0, 3);
    const playerIdx = standings.findIndex((s) => s.isPlayer);
    const playerPts = standings[playerIdx]?.points ?? 0;
    const maxGpPts = TRACKS.length * 15;
    const stars = playerPts >= maxGpPts ? '★★★' : playerPts >= maxGpPts - 6 ? '★★' : playerIdx === 0 ? '★' : '';
    const trophyText =
      playerIdx === 0
        ? `🏆 MUSHROOM CUP CHAMPION! ${stars}`
        : playerIdx === 1
          ? '🥈 SILVER TROPHY WINNER!'
          : playerIdx === 2
            ? '🥉 BRONZE TROPHY FINISH!'
            : `Finished #${playerIdx + 1} Overall — Rematch Time!`;

    this.root.innerHTML = `
      <div class="screen podium-overlay-screen">
        <div class="podium-top-banner">
          <div class="checkered-ribbon">🍄 MUSHROOM CUP • ${cc}CC LIVE AWARD CEREMONY</div>
          <h2 class="podium-headline-live">${trophyText}</h2>
          <p class="podium-quote-live">“${top3[0].racer.winQuote}” — <strong>${top3[0].racer.name}</strong></p>
        </div>

        <div class="panel-shell podium-bottom-bar">
          <div class="podium-mini-row">
            <div class="podium-mini second">
              <span class="podium-medal">🥈 2nd</span>
              <img src="${top3[1].racer.portrait}" data-racer-portrait="${top3[1].racer.id}" alt="${top3[1].racer.name}" />
              <div><strong>${top3[1].racer.name}</strong><small>${top3[1].points} pts</small></div>
            </div>
            <div class="podium-mini first">
              <span class="podium-medal">🏆 1st</span>
              <img src="${top3[0].racer.portrait}" data-racer-portrait="${top3[0].racer.id}" alt="${top3[0].racer.name}" />
              <div><strong>${top3[0].racer.name}</strong><small>${top3[0].points} pts</small></div>
            </div>
            <div class="podium-mini third">
              <span class="podium-medal">🥉 3rd</span>
              <img src="${top3[2].racer.portrait}" data-racer-portrait="${top3[2].racer.id}" alt="${top3[2].racer.name}" />
              <div><strong>${top3[2].racer.name}</strong><small>${top3[2].points} pts</small></div>
            </div>
          </div>

          <div class="results-actions">
            <button id="btn-podium-menu" class="btn-primary btn-lg">🏁 Back to Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-podium-menu')!.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onReturnTitle();
    });
  }
}
