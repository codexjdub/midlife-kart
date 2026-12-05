import { RACERS, RacerConfig, EngineClass } from '../data/racers';
import { CUPS, CupId, TRACKS, TrackConfig, getCupById } from '../data/tracks';
import { APP_VERSION, APP_BUILD_LABEL } from '../data/version';
import { RaceResultEntry } from '../core/GameEngine';
import { ControllerGlyphStyle, GameSettings, GraphicsQuality, loadSettings, saveSettings } from '../core/Settings';
import { getGlyphLabels, ResolvedGlyphStyle } from '../core/InputManager';
import { getUltimateMeta } from '../entities/UltimateSystem';
import { PolaroidPhotoData } from '../effects/PhotoFinish';
import { formatTime, ordinalSuffix } from './HUD';

export type GameMode = 'grand_prix' | 'vs_race' | 'chaos_cup' | 'time_trial';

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
  onStartRace: (
    mode: GameMode,
    racer: RacerConfig,
    track: TrackConfig,
    cc: EngineClass,
    opts?: { coPilot?: RacerConfig | null; cupId?: CupId },
  ) => void;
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
  onSetResultsSidebarOpen?: (open: boolean) => void;
  onGetTrackPreviews?: (onReady?: (trackId: string, dataUrl: string) => void) => Map<string, string>;
  onGetSettings?: () => GameSettings;
  onUpdateSettings?: (settings: GameSettings) => void;
  onGetGamepadInfo?: () => { connected: boolean; name: string; detectedStyle: ResolvedGlyphStyle };
  onTestRumble?: () => boolean;
}

const TRACK_EMBLEMS: Record<string, string> = {
  mario_circuit: '🍄',
  koopa_beach: '🐢',
  bowsers_castle: '🔥',
  rainbow_road: '🌈',
  hoa_cul_de_sac: '🏡',
  mega_mart: '🛒',
};

export class Menus {
  private readonly root: HTMLElement;
  private readonly settingsLayer: HTMLElement;
  private readonly callbacks: MenuCallbacks;
  private settingsCleanup: (() => void) | null = null;

  private mode: GameMode = 'grand_prix';
  private selectedCC: EngineClass = 100;
  private selectedCupId: CupId = 'all_cup';
  private selectedRacer: RacerConfig = RACERS[0];
  private tandemEnabled = false;
  private selectedCoPilot: RacerConfig = RACERS[1];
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
    this.settingsCleanup?.();
    this.settingsCleanup = null;
    (document.activeElement as HTMLElement | null)?.blur();
    this.settingsLayer.classList.add('hidden');
    this.settingsLayer.innerHTML = '';
  }

  public syncMuteButton(muted: boolean) {
    const muteBtn = this.root.querySelector('#btn-title-mute');
    if (muteBtn) muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  }

  public openSettingsModal(initialTab: 'general' | 'controller' = 'general') {
    this.callbacks.onUiClick?.();
    this.settingsCleanup?.();
    this.settingsCleanup = null;
    const current = this.callbacks.onGetSettings?.() ?? loadSettings();
    let draft: GameSettings = { ...current };
    let activeTab: 'general' | 'controller' = initialTab;

    const getPadInfo = () =>
      this.callbacks.onGetGamepadInfo?.() ?? { connected: false, name: '', detectedStyle: 'xbox' as ResolvedGlyphStyle };

    const escHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const render = () => {
      this.settingsCleanup?.();
      this.settingsCleanup = null;
      this.settingsLayer.classList.remove('hidden');

      const padInfo = getPadInfo();
      const resolvedStyle: ResolvedGlyphStyle =
        draft.controllerGlyphs === 'auto' ? padInfo.detectedStyle : draft.controllerGlyphs;
      const g = getGlyphLabels(resolvedStyle);
      const dzPct = Math.round(draft.controllerDeadzone * 100);

      const generalBody = `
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

        <div class="settings-group settings-toggle-row">
          <div>
            <div class="settings-label">🎙 Broadcast Voice Announcer</div>
            <small class="settings-hint">Speaks big Ultimate, Mutation &amp; Photo-Finish callouts via browser TTS</small>
          </div>
          <input id="inp-voice-tts" type="checkbox" ${draft.voiceAnnouncer ? 'checked' : ''} class="settings-check" />
        </div>

        <div class="settings-group settings-toggle-row">
          <div>
            <div class="settings-label">📊 Show Live FPS Counter</div>
            <small class="settings-hint">Displays real measured frame rate &amp; frame time</small>
          </div>
          <input id="inp-show-fps" type="checkbox" ${draft.showFps ? 'checked' : ''} class="settings-check" />
        </div>
      `;

      const controllerBody = `
        <div class="controller-status-box ${padInfo.connected ? 'connected' : ''}" id="ctrl-status-box">
          <div class="ctrl-status-left">
            <span class="ctrl-status-dot"></span>
            <div class="ctrl-status-text">
              <div class="ctrl-status-title">${padInfo.connected ? escHtml(padInfo.name) : 'No Controller Detected'}</div>
              <small class="settings-hint">${
                padInfo.connected
                  ? `Connected • Auto layout: ${
                      padInfo.detectedStyle === 'playstation'
                        ? 'PlayStation'
                        : padInfo.detectedStyle === 'switch'
                          ? 'Nintendo Switch'
                          : 'Xbox / Standard'
                    }`
                  : 'Connect USB / Bluetooth gamepad & press any button'
              }</small>
            </div>
          </div>
          <button id="btn-test-rumble" class="btn-ghost ctrl-rumble-btn" tabindex="-1" ${padInfo.connected ? '' : 'disabled'}>
            📳 Test
          </button>
        </div>

        <div class="settings-group">
          <label class="settings-label">Button Prompt Icons</label>
          <div class="settings-pills settings-pills-4">
            ${(['auto', 'xbox', 'playstation', 'switch'] as ControllerGlyphStyle[])
              .map(
                (st) => `<button class="settings-pill ${draft.controllerGlyphs === st ? 'active' : ''}" data-glyph="${st}" tabindex="-1">${
                  st === 'auto' ? 'Auto' : st === 'xbox' ? 'Xbox' : st === 'playstation' ? 'PlayStation' : 'Switch'
                }</button>`,
              )
              .join('')}
          </div>
        </div>

        <div class="settings-group">
          <label class="settings-label">Left Stick Deadzone <span id="val-deadzone">${dzPct}%</span></label>
          <input id="inp-deadzone" type="range" min="5" max="35" step="1" value="${dzPct}" class="settings-slider" />
        </div>

        <div class="settings-group settings-toggle-row">
          <div>
            <div class="settings-label">📳 Vibration / Rumble</div>
            <small class="settings-hint">Tactile feedback on boosts, drifts, tricks &amp; hits</small>
          </div>
          <input id="inp-ctrl-rumble" type="checkbox" ${draft.controllerRumble ? 'checked' : ''} class="settings-check" />
        </div>

        <div class="settings-group settings-toggle-row">
          <div>
            <div class="settings-label">🪂 Invert Glider Pitch</div>
            <small class="settings-hint">Flip stick Up/Down when soaring off Glider Ramps</small>
          </div>
          <input id="inp-invert-pitch" type="checkbox" ${draft.invertGliderPitch ? 'checked' : ''} class="settings-check" />
        </div>

        <div class="controller-bindings-grid" aria-label="Controller Button Mapping">
          <div class="ctrl-bind-row"><span>Steer / Pitch</span><kbd>Stick / D-Pad</kbd></div>
          <div class="ctrl-bind-row"><span>Accelerate</span><kbd>${g.gas}</kbd></div>
          <div class="ctrl-bind-row"><span>Brake / Reverse</span><kbd>${g.brake}</kbd></div>
          <div class="ctrl-bind-row"><span>Drift / Trick</span><kbd>${g.drift}</kbd></div>
          <div class="ctrl-bind-row"><span>Use / Hold Item</span><kbd>${g.item}</kbd></div>
          <div class="ctrl-bind-row"><span>Ultimate</span><kbd>${g.ult}</kbd></div>
          <div class="ctrl-bind-row"><span>Tandem Swap</span><kbd>${g.swap}</kbd></div>
          <div class="ctrl-bind-row"><span>Rear / Pause</span><kbd>${g.rear} · ${g.pause}</kbd></div>
        </div>
      `;

      this.settingsLayer.innerHTML = `
        <div class="settings-card" role="dialog" aria-label="Game Settings">
          <div class="settings-header">
            <h3>⚙ SETTINGS</h3>
            <button id="btn-settings-close" class="btn-ghost" tabindex="-1">✕ Close</button>
          </div>

          <div class="settings-tabs" role="tablist">
            <button id="tab-settings-general" class="settings-tab ${activeTab === 'general' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'general'}" tabindex="-1">
              ⚙ General
            </button>
            <button id="tab-settings-controller" class="settings-tab ${activeTab === 'controller' ? 'active' : ''}" role="tab" aria-selected="${activeTab === 'controller'}" tabindex="-1">
              🎮 Controller${padInfo.connected ? ' <span class="tab-live-dot"></span>' : ''}
            </button>
          </div>

          ${activeTab === 'general' ? generalBody : controllerBody}

          <div class="settings-footer">
            <button id="btn-settings-done" class="btn-primary full-w" tabindex="-1">Save &amp; Close</button>
          </div>
        </div>
      `;

      const applyDraft = () => {
        saveSettings(draft);
        this.callbacks.onUpdateSettings?.({ ...draft });
      };

      this.settingsLayer.querySelector('#tab-settings-general')!.addEventListener('click', () => {
        if (activeTab === 'general') return;
        this.callbacks.onUiClick?.();
        activeTab = 'general';
        render();
      });
      this.settingsLayer.querySelector('#tab-settings-controller')!.addEventListener('click', () => {
        if (activeTab === 'controller') return;
        this.callbacks.onUiClick?.();
        activeTab = 'controller';
        render();
      });

      if (activeTab === 'general') {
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

        const voiceCheck = this.settingsLayer.querySelector('#inp-voice-tts') as HTMLInputElement;
        voiceCheck.addEventListener('change', () => {
          this.callbacks.onUiClick?.();
          draft = { ...draft, voiceAnnouncer: voiceCheck.checked };
          applyDraft();
        });

        const fpsCheck = this.settingsLayer.querySelector('#inp-show-fps') as HTMLInputElement;
        fpsCheck.addEventListener('change', () => {
          this.callbacks.onUiClick?.();
          draft = { ...draft, showFps: fpsCheck.checked };
          applyDraft();
        });
      } else {
        this.settingsLayer.querySelectorAll('[data-glyph]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            (e.currentTarget as HTMLElement | null)?.blur();
            this.callbacks.onUiClick?.();
            draft = { ...draft, controllerGlyphs: (btn as HTMLElement).dataset.glyph as ControllerGlyphStyle };
            applyDraft();
            render();
          });
        });

        const dzSlider = this.settingsLayer.querySelector('#inp-deadzone') as HTMLInputElement;
        const dzLabel = this.settingsLayer.querySelector('#val-deadzone')!;
        dzSlider.addEventListener('input', () => {
          const pct = Number(dzSlider.value);
          dzLabel.textContent = `${pct}%`;
          draft = { ...draft, controllerDeadzone: Math.round(pct) / 100 };
          applyDraft();
        });

        const rumbleCheck = this.settingsLayer.querySelector('#inp-ctrl-rumble') as HTMLInputElement;
        rumbleCheck.addEventListener('change', () => {
          this.callbacks.onUiClick?.();
          draft = { ...draft, controllerRumble: rumbleCheck.checked };
          applyDraft();
          if (rumbleCheck.checked) this.callbacks.onTestRumble?.();
        });

        const invertCheck = this.settingsLayer.querySelector('#inp-invert-pitch') as HTMLInputElement;
        invertCheck.addEventListener('change', () => {
          this.callbacks.onUiClick?.();
          draft = { ...draft, invertGliderPitch: invertCheck.checked };
          applyDraft();
        });

        const testBtn = this.settingsLayer.querySelector('#btn-test-rumble') as HTMLButtonElement;
        testBtn.addEventListener('click', () => {
          this.callbacks.onUiClick?.();
          this.callbacks.onTestRumble?.();
        });

        // Refresh status live if user connects/disconnects a controller while Controller tab is open
        let lastKey = `${padInfo.connected}:${padInfo.name}`;
        const checkPadChange = () => {
          const next = getPadInfo();
          const key = `${next.connected}:${next.name}`;
          if (key !== lastKey) {
            lastKey = key;
            render();
          }
        };
        const pollId = window.setInterval(checkPadChange, 600);
        window.addEventListener('gamepadconnected', checkPadChange);
        window.addEventListener('gamepaddisconnected', checkPadChange);
        this.settingsCleanup = () => {
          window.clearInterval(pollId);
          window.removeEventListener('gamepadconnected', checkPadChange);
          window.removeEventListener('gamepaddisconnected', checkPadChange);
        };
      }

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
    this.callbacks.onSetResultsSidebarOpen?.(false);
    this.root.classList.add('hidden');
    this.root.classList.remove('podium-mode', 'results-split-mode', 'results-watching');
    this.root.innerHTML = '';
  }

  public showTitle() {
    this.callbacks.onDetachSpotlight?.();
    this.callbacks.onSetResultsSidebarOpen?.(false);
    this.root.classList.remove('hidden', 'podium-mode', 'results-split-mode', 'results-watching');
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
            <div class="checkered-ribbon">🔥 ${TRACKS.length} COURSES • TANDEM • GLIDERS • ULTIMATES</div>
            <span class="version-badge" id="app-version-badge" title="${APP_BUILD_LABEL}">${APP_VERSION}</span>
          </div>
          <h1 class="game-logo mk-logo">MIDLIFE <span>KART</span></h1>
          <p class="game-subtitle">AAA Overdrive Arcade Kart Racer • 8 Middle&#8209;Aged Legends • Live Lap&#8209;3 Mutations &amp; Chaos Cup!</p>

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

          <div class="title-actions title-actions-4">
            <button id="btn-mode-gp" class="btn-primary btn-lg">🏆 Grand Prix</button>
            <button id="btn-mode-vs" class="btn-secondary btn-lg">🏁 VS Race</button>
            <button id="btn-mode-chaos" class="btn-chaos btn-lg">🎲 Chaos Cup</button>
            <button id="btn-mode-tt" class="btn-secondary btn-lg">⏱ Time Trials</button>
          </div>

          <div class="roster-strip">
            ${RACERS.map((r) => `<img src="${r.portrait}" data-racer-portrait="${r.id}" alt="${r.name}" title="${r.name} — ${r.nickname}" />`).join('')}
          </div>

          <div class="title-footer">
            <span><strong>WASD</strong> Drive • <strong>Space</strong> Drift/Trick • <strong>E</strong> Item • <strong>Q</strong> Ultimate • <strong>Tab</strong> Tandem Swap</span>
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

    this.root.querySelector('#btn-mode-chaos')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.mode = 'chaos_cup';
      this.showCharacterSelect(false);
    });

    this.root.querySelector('#btn-mode-tt')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.mode = 'time_trial';
      this.tandemEnabled = false;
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
    if (this.selectedCoPilot.id === r.id) {
      this.selectedCoPilot = RACERS.find((x) => x.id !== r.id) ?? RACERS[0];
    }
    this.callbacks.onPreviewRacer?.(r, userChangedRacer);

    const ult = getUltimateMeta(r.id);
    const activeCup = getCupById(this.selectedCupId);
    const allowTandem = this.mode !== 'time_trial';
    const modeTitle =
      this.mode === 'grand_prix'
        ? `${activeCup.icon} ${activeCup.name} (${activeCup.trackIds.length} Courses)`
        : this.mode === 'chaos_cup'
          ? '🎲 Chaos Cup — Live Lap-by-Lap Mutators!'
          : this.mode === 'time_trial'
            ? '⏱ Time Trials (Pure Solo + 3 Mushrooms)'
            : '🏁 VS Race';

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
              <h2>SELECT DRIVER${this.tandemEnabled && allowTandem ? ' &amp; CO-PILOT' : ''}</h2>
              <p class="panel-sub">${modeTitle} • ${this.selectedCC}cc</p>
            </div>
            <div class="header-spacer"></div>
          </div>

          <div class="select-options-bar">
            ${
              this.mode === 'grand_prix'
                ? `
              <div class="option-pill-group">
                <span class="option-group-label">CUP:</span>
                ${CUPS.map(
                  (c) => `<button class="opt-pill ${this.selectedCupId === c.id ? 'active' : ''}" data-cup="${c.id}">${c.icon} ${c.name} (${c.trackIds.length})</button>`,
                ).join('')}
              </div>`
                : ''
            }
            ${
              allowTandem
                ? `
              <div class="option-pill-group">
                <span class="option-group-label">FORMAT:</span>
                <button class="opt-pill ${!this.tandemEnabled ? 'active' : ''}" data-format="solo">🏎 Solo Kart</button>
                <button class="opt-pill opt-pill-tandem ${this.tandemEnabled ? 'active' : ''}" data-format="tandem">👯 Double Dash Tandem</button>
              </div>`
                : ''
            }
          </div>

          <div class="char-layout">
            <div class="char-left-col">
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

              ${
                allowTandem && this.tandemEnabled
                  ? `
                <div class="copilot-picker-bar">
                  <span class="copilot-label">👯 REAR CO-PILOT (SWAP WITH TAB): <strong>${this.selectedCoPilot.name}</strong></span>
                  <div class="copilot-strip">
                    ${RACERS.filter((x) => x.id !== r.id)
                      .map(
                        (cp) => `
                      <button class="copilot-chip ${cp.id === this.selectedCoPilot.id ? 'selected' : ''}" data-copilot="${cp.id}" title="${cp.name} — ${getUltimateMeta(cp.id).name}">
                        <img src="${cp.portrait}" data-racer-portrait="${cp.id}" alt="${cp.name}" />
                        <span>${cp.name.split(' ')[0]}</span>
                      </button>
                    `,
                      )
                      .join('')}
                  </div>
                </div>`
                  : ''
              }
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

              <div class="ultimate-badge-card" style="--ult-col:${ult.color}">
                <span class="ult-badge-icon">${ult.icon}</span>
                <div>
                  <div class="ult-badge-title">ULTIMATE [Q]: ${ult.name}</div>
                  <div class="ult-badge-desc">${ult.tagline}</div>
                </div>
              </div>

              <div class="stat-list">
                ${statBar('Top Speed', r.stats.speed, '#ef4444')}
                ${statBar('Acceleration', r.stats.accel, '#f59e0b')}
                ${statBar('Handling', r.stats.handling, '#10b981')}
                ${statBar('Weight', r.stats.weight, '#3b82f6')}
              </div>

              <button id="btn-confirm-racer" class="btn-primary btn-lg full-w">
                ${
                  this.mode === 'grand_prix'
                    ? `${activeCup.icon} Start ${activeCup.name} →`
                    : this.mode === 'chaos_cup'
                      ? '🎲 Pick Chaos Course →'
                      : 'Choose Course →'
                }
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

    this.root.querySelectorAll('[data-cup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        this.selectedCupId = (btn as HTMLElement).dataset.cup as CupId;
        this.showCharacterSelect(false);
      });
    });

    this.root.querySelectorAll('[data-format]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        this.tandemEnabled = (btn as HTMLElement).dataset.format === 'tandem';
        this.showCharacterSelect(false);
      });
    });

    this.root.querySelectorAll('[data-copilot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        const id = (btn as HTMLElement).dataset.copilot;
        const found = RACERS.find((x) => x.id === id);
        if (found) {
          this.selectedCoPilot = found;
          this.showCharacterSelect(false);
        }
      });
    });

    // Attach live scissored 3D turntable spotlight inside the card!
    const liveCanvas = this.root.querySelector('#spotlight-live-canvas') as HTMLCanvasElement;
    this.callbacks.onAttachSpotlight?.(liveCanvas, r, !userChangedRacer);

    // Interactive drag-to-spin on spotlight stage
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
      const coPilot = allowTandem && this.tandemEnabled ? this.selectedCoPilot : null;
      if (this.mode === 'grand_prix') {
        const cup = getCupById(this.selectedCupId);
        const firstTrack = TRACKS.find((t) => t.id === cup.trackIds[0]) ?? TRACKS[0];
        this.selectedTrack = firstTrack;
        this.callbacks.onStartRace('grand_prix', this.selectedRacer, firstTrack, this.selectedCC, {
          coPilot,
          cupId: this.selectedCupId,
        });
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

    const allowTandem = this.mode !== 'time_trial';
    const driverLabel =
      allowTandem && this.tandemEnabled
        ? `${this.selectedRacer.name} & ${this.selectedCoPilot.name}`
        : this.selectedRacer.name;

    this.root.innerHTML = `
      <div class="screen select-screen">
        <div class="panel-shell">
          <div class="panel-header">
            <button id="btn-back-char" class="btn-ghost">← Drivers</button>
            <div>
              <h2>${this.mode === 'chaos_cup' ? '🎲 CHAOS CUP COURSES' : 'SELECT COURSE (6 TRACKS)'}</h2>
              <p class="panel-sub">${
                this.mode === 'time_trial'
                  ? 'Time Trials'
                  : this.mode === 'chaos_cup'
                    ? 'Chaos Cup • Lap-by-Lap Mutators'
                    : 'VS Race'
              } • ${driverLabel} (${this.selectedCC}cc)</p>
            </div>
            <div class="header-spacer"></div>
          </div>

          <div class="track-grid track-grid-6">
            ${TRACKS.map((t, idx) => {
              const bestLap = records.bestLaps[t.id];
              const bestTotal = records.bestTotals[t.id];
              const emblem = TRACK_EMBLEMS[t.id] ?? '🏁';
              const thumb = previews?.get(t.id) ?? '';
              const isNew = t.id === 'mega_mart';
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
                      <span>${t.cupName.replace(' Legends', '')} • ${t.laps} Laps</span>
                      <span class="track-best-meta">${
                        this.mode === 'time_trial'
                          ? `Record: ${bestTotal ? formatTime(bestTotal) : '--:--.--'}`
                          : `Best: ${bestLap ? formatTime(bestLap) : '--:--.--'}`
                      }</span>
                    </div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="panel-footer-cta">
            <button id="btn-start-single" class="btn-primary btn-lg">${
              this.mode === 'chaos_cup' ? '🎲 Launch Chaos on' : '🏁 Race'
            } ${this.selectedTrack.name}!</button>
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
      const coPilot = allowTandem && this.tandemEnabled ? this.selectedCoPilot : null;
      this.callbacks.onStartRace(this.mode, this.selectedRacer, this.selectedTrack, this.selectedCC, {
        coPilot,
      });
    });
  }

  public showResults(params: {
    track: TrackConfig;
    results: RaceResultEntry[];
    mode: GameMode;
    cupName?: string;
    gpRaceIndex: number;
    gpTotalRaces: number;
    gpScores: Map<string, number>;
    bestLap: number;
    totalTime: number;
    polaroid?: PolaroidPhotoData | null;
  }) {
    this.callbacks.onDetachSpotlight?.();
    this.root.classList.remove('hidden', 'podium-mode', 'results-watching');
    this.root.classList.add('results-split-mode');
    this.callbacks.onSetResultsSidebarOpen?.(true);

    const playerRes = params.results.find((r) => r.isPlayer)!;
    const isFinalGpRace = params.mode === 'grand_prix' && params.gpRaceIndex + 1 >= params.gpTotalRaces;

    const playerQuote =
      params.mode === 'time_trial' || playerRes.rank <= 3
        ? playerRes.racer.winQuote
        : playerRes.racer.loseQuote;

    this.root.innerHTML = `
      <div class="results-orbit-stage" id="results-orbit-stage" title="Drag left or right to orbit the 3D victory-lap camera!"></div>

      <div class="results-float-controls">
        <button id="btn-toggle-results-view" class="results-watch-btn" tabindex="-1">👁 Watch Victory Lap</button>
        <span class="results-orbit-hint">⟳ Drag left side to orbit camera</span>
      </div>

      <aside class="panel-shell results-drawer" id="results-drawer">
        <div class="results-drawer-header">
          <div class="results-place results-place-compact">${
            params.mode === 'time_trial'
              ? '⏱ TIME TRIAL'
              : `${playerRes.rank}${ordinalSuffix(playerRes.rank).toUpperCase()}`
          }</div>
          <div class="results-header-copy">
            <h2>${params.track.name}</h2>
            <p class="panel-sub">
              ${
                params.mode === 'grand_prix'
                  ? `${params.cupName ?? 'Grand Prix'} • Race ${params.gpRaceIndex + 1}/${params.gpTotalRaces}`
                  : params.mode === 'chaos_cup'
                    ? '🎲 Chaos Cup'
                    : params.mode === 'time_trial'
                      ? `Total: ${formatTime(params.totalTime)}`
                      : 'VS Race'
              }
              • Best: ${formatTime(params.bestLap)}
            </p>
          </div>
        </div>

        <div class="racer-quote-bubble results-quote-compact" style="--accent:${playerRes.racer.color}">
          <img src="${playerRes.racer.portrait}" data-racer-portrait="${playerRes.racer.id}" alt="${playerRes.racer.name}" />
          <div>
            <strong>${playerRes.racer.name}${playerRes.coPilot ? ` &amp; ${playerRes.coPilot.name}` : ''}</strong>
            <p>“${playerQuote}”</p>
          </div>
        </div>

        <div class="results-table results-table-compact">
          ${params.results
            .map((entry) => {
              const totalPts = params.gpScores.get(entry.racer.id) ?? entry.pointsAwarded;
              return `
                <div class="result-row ${entry.isPlayer ? 'is-player' : ''}">
                  <span class="res-rank">${entry.rank}${ordinalSuffix(entry.rank)}</span>
                  <img src="${entry.racer.portrait}" data-racer-portrait="${entry.racer.id}" alt="${entry.racer.name}" class="res-avatar" />
                  <span class="res-name">${entry.racer.name}${entry.coPilot ? ` &amp; ${entry.coPilot.name}` : ''} ${entry.isPlayer ? '<em class="you-tag">YOU</em>' : ''}</span>
                  <span class="res-time mono">${formatTime(entry.finishTime)}</span>
                  ${
                    params.mode === 'grand_prix'
                      ? `<span class="res-pts">+${entry.pointsAwarded} <strong>(${totalPts})</strong></span>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>

        ${
          params.polaroid
            ? `
          <div class="polaroid-strip" id="results-polaroid-card">
            <img src="${params.polaroid.dataUrl}" alt="Race Finish Snapshot" class="polaroid-strip-img" />
            <div class="polaroid-strip-meta">
              <div class="polaroid-strip-caption">${params.polaroid.caption}</div>
              <button id="btn-save-polaroid" class="btn-secondary polaroid-save-btn">📸 Save Polaroid PNG</button>
            </div>
          </div>`
            : ''
        }

        <div class="results-actions results-drawer-actions">
          ${
            params.mode === 'grand_prix'
              ? `<button id="btn-res-next" class="btn-primary btn-lg">${
                  isFinalGpRace ? '🏆 View Podium →' : '🏁 Next Course →'
                }</button>`
              : `<button id="btn-res-again" class="btn-primary btn-lg">🔁 Race Again</button>`
          }
          <button id="btn-res-menu" class="btn-secondary">Main Menu</button>
        </div>
      </aside>
    `;

    // Drag anywhere on the open 3D viewport to orbit the victory-lap camera!
    const orbitStage = this.root.querySelector('#results-orbit-stage') as HTMLElement;
    let dragging = false;
    let lastX = 0;
    orbitStage.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      orbitStage.classList.add('grabbing');
      orbitStage.setPointerCapture?.(e.pointerId);
    });
    orbitStage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      this.callbacks.onSpinPreview?.(dx * 0.015);
    });
    const endDrag = () => {
      dragging = false;
      orbitStage.classList.remove('grabbing');
    };
    orbitStage.addEventListener('pointerup', endDrag);
    orbitStage.addEventListener('pointercancel', endDrag);

    // 1-click toggle: hide/show scoreboard for unobstructed fullscreen victory-lap viewing!
    let sidebarOpen = true;
    const toggleBtn = this.root.querySelector('#btn-toggle-results-view') as HTMLButtonElement;
    const hintEl = this.root.querySelector('.results-orbit-hint') as HTMLElement;
    toggleBtn.addEventListener('click', () => {
      toggleBtn.blur();
      this.callbacks.onUiClick?.();
      sidebarOpen = !sidebarOpen;
      this.root.classList.toggle('results-watching', !sidebarOpen);
      this.callbacks.onSetResultsSidebarOpen?.(sidebarOpen);
      toggleBtn.textContent = sidebarOpen ? '👁 Watch Victory Lap' : '📋 Show Scoreboard';
      hintEl.textContent = sidebarOpen ? '⟳ Drag left side to orbit camera' : '⟳ Drag anywhere to orbit camera';
    });

    this.root.querySelector('#btn-save-polaroid')?.addEventListener('click', () => {
      if (!params.polaroid) return;
      this.callbacks.onUiConfirm?.();
      const a = document.createElement('a');
      a.href = params.polaroid.dataUrl;
      a.download = `midlife-kart-${params.track.id}-finish.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });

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

  public showPodium(
    standings: { racer: RacerConfig; isPlayer: boolean; points: number }[],
    cc: EngineClass,
    cupName = 'GRAND PRIX',
    totalRaces = TRACKS.length,
  ) {
    this.callbacks.onDetachSpotlight?.();
    this.callbacks.onSetResultsSidebarOpen?.(false);
    this.root.classList.remove('hidden', 'results-split-mode', 'results-watching');
    this.root.classList.add('podium-mode');
    const top3 = standings.slice(0, 3);
    const playerIdx = standings.findIndex((s) => s.isPlayer);
    const playerPts = standings[playerIdx]?.points ?? 0;
    const maxGpPts = totalRaces * 15;
    const stars = playerPts >= maxGpPts ? '★★★' : playerPts >= maxGpPts - 6 ? '★★' : playerIdx === 0 ? '★' : '';
    const trophyText =
      playerIdx === 0
        ? `🏆 ${cupName.toUpperCase()} CHAMPION! ${stars}`
        : playerIdx === 1
          ? '🥈 SILVER TROPHY WINNER!'
          : playerIdx === 2
            ? '🥉 BRONZE TROPHY FINISH!'
            : `Finished #${playerIdx + 1} Overall — Rematch Time!`;

    this.root.innerHTML = `
      <div class="screen podium-overlay-screen">
        <div class="podium-top-banner">
          <div class="checkered-ribbon">🏆 ${cupName.toUpperCase()} • ${cc}CC LIVE AWARD CEREMONY</div>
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
