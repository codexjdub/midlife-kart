import { RACERS, RacerConfig, EngineClass } from '../data/racers';
import { CUPS, CupId, TRACKS, TrackConfig, getCupById } from '../data/tracks';
import {
  CHASSIS_PARTS,
  TIRE_PARTS,
  GLIDER_PARTS,
  PAINT_FINISHES,
  GarageLoadout,
  loadGarageLoadout,
  saveGarageLoadout,
  getCombinedStats,
} from '../data/garage';
import { APP_VERSION, APP_BUILD_LABEL } from '../data/version';
import { RaceResultEntry } from '../core/GameEngine';
import {
  BindableAction,
  ControllerGlyphStyle,
  DEFAULT_CONTROLLER_BINDINGS,
  GameSettings,
  GraphicsQuality,
  RaceWeather,
  RubberBandMode,
  loadSettings,
  saveSettings,
} from '../core/Settings';
import {
  GamepadLiveState,
  getButtonIndexLabel,
  getGlyphLabels,
  ResolvedGlyphStyle,
} from '../core/InputManager';
import {
  ACHIEVEMENTS,
  AchievementDef,
  TrophyRank,
  getTotalTrophyCount,
  isCarbonPaintUnlocked,
  isGoldPaintUnlocked,
  loadProgression,
} from '../core/Progression';
import { decodeGhostCode, encodeGhostCode, loadGhost, saveGhostDirect } from '../core/GhostRecorder';
import { getUltimateMeta } from '../entities/UltimateSystem';
import { PolaroidPhotoData } from '../effects/PhotoFinish';
import { formatTime, ordinalSuffix } from './HUD';

export type GameMode = 'grand_prix' | 'vs_race' | 'chaos_cup' | 'time_trial' | 'battle' | 'split_screen';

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
    opts?: {
      coPilot?: RacerConfig | null;
      cupId?: CupId;
      loadout?: GarageLoadout;
      weather?: RaceWeather;
      mirrorMode?: boolean;
      splitScreen?: boolean;
      player2Racer?: RacerConfig | null;
      battleMode?: boolean;
    },
  ) => void;
  onNextGrandPrixRace: () => void;
  onRestartCurrentRace: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => boolean;
  onIsMuted?: () => boolean;
  onUiClick?: () => void;
  onUiConfirm?: () => void;
  onPreviewRacer?: (racer: RacerConfig, playCheer: boolean, loadout?: GarageLoadout) => void;
  onAttachSpotlight?: (canvas: HTMLCanvasElement, racer: RacerConfig, resetAngle: boolean, loadout?: GarageLoadout) => void;
  onChangeLoadout?: (loadout: GarageLoadout, racer: RacerConfig) => void;
  onDetachSpotlight?: () => void;
  onSetSpotlightDragging?: (dragging: boolean) => void;
  onSpinPreview?: (deltaYaw: number) => void;
  onSetResultsSidebarOpen?: (open: boolean) => void;
  onGetTrackPreviews?: (onReady?: (trackId: string, dataUrl: string) => void) => Map<string, string>;
  onGetSettings?: () => GameSettings;
  onUpdateSettings?: (settings: GameSettings) => void;
  onGetGamepadInfo?: () => { connected: boolean; name: string; detectedStyle: ResolvedGlyphStyle };
  onPollGamepadLive?: () => GamepadLiveState;
  onPollFirstPressedButton?: () => number | null;
  onTestRumble?: () => boolean;
  onWatchReplay?: () => void;
  onHasReplayData?: () => boolean;
}

const TRACK_EMBLEMS: Record<string, string> = {
  mario_circuit: '🍄',
  koopa_beach: '🐢',
  bowsers_castle: '🔥',
  rainbow_road: '🌈',
  hoa_cul_de_sac: '🏡',
  mega_mart: '🛒',
  pickleball_club: '🏓',
  dmv_driftway: '🪪',
};

const REMAP_ROWS: { action: BindableAction; label: string }[] = [
  { action: 'accelerate', label: 'Accelerate' },
  { action: 'brake', label: 'Brake / Reverse' },
  { action: 'drift', label: 'Drift / Trick' },
  { action: 'item', label: 'Use / Hold Item' },
  { action: 'ultimate', label: 'Ultimate' },
  { action: 'swapSeat', label: 'Tandem Swap' },
  { action: 'horn', label: 'Midlife Horn' },
  { action: 'rearLook', label: 'Rear View' },
];

export class Menus {
  private readonly root: HTMLElement;
  private readonly settingsLayer: HTMLElement;
  private readonly callbacks: MenuCallbacks;
  private settingsCleanup: (() => void) | null = null;
  private settingsControllerTabActive = false;

  private mode: GameMode = 'grand_prix';
  private selectedCC: EngineClass = 100;
  private selectedCupId: CupId = 'all_cup';
  private selectedRacer: RacerConfig = RACERS[0];
  private selectedCoPilot: RacerConfig = RACERS[1];
  private selectedPlayer2: RacerConfig = RACERS[1];
  private tandemEnabled = false;
  private battleSplitEnabled = false;
  private selectedTrack: TrackConfig = TRACKS[0];
  private selectedWeather: RaceWeather = 'clear';
  private mirrorEnabled = false;
  private loadout: GarageLoadout = loadGarageLoadout();
  private ghostToastMsg = '';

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

  public isControllerTabOpen(): boolean {
    return this.isSettingsOpen() && this.settingsControllerTabActive;
  }

  public closeSettingsModal() {
    this.settingsCleanup?.();
    this.settingsCleanup = null;
    this.settingsControllerTabActive = false;
    (document.activeElement as HTMLElement | null)?.blur();
    this.settingsLayer.classList.add('hidden');
    this.settingsLayer.innerHTML = '';
  }

  public syncMuteButton(muted: boolean) {
    const muteBtn = this.root.querySelector('#btn-title-mute');
    if (muteBtn) muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  }

  public openTrophyCaseModal() {
    this.callbacks.onUiClick?.();
    this.settingsCleanup?.();
    this.settingsCleanup = null;
    this.settingsControllerTabActive = false;
    const prog = loadProgression();
    const totalTrophies = getTotalTrophyCount(prog);
    const carbonUnlocked = isCarbonPaintUnlocked(prog);
    const goldUnlocked = isGoldPaintUnlocked(prog);
    const medalIcon = (t?: TrophyRank) => (t === 'gold' ? '🏆' : t === 'silver' ? '🥈' : t === 'bronze' ? '🥉' : '·');

    this.settingsLayer.classList.remove('hidden');
    this.settingsLayer.innerHTML = `
      <div class="settings-card settings-card-wide trophy-modal-card" role="dialog" aria-label="Midlife Trophy Case">
        <div class="settings-header">
          <h3>🏆 MIDLIFE TROPHY CASE</h3>
          <button id="btn-trophy-close" class="btn-ghost" tabindex="-1">✕ Close</button>
        </div>

        <div class="trophy-summary-strip">
          <div class="trophy-stat"><strong>${totalTrophies}</strong><span>Cup Trophies</span></div>
          <div class="trophy-stat"><strong>${prog.achievements.length}/${ACHIEVEMENTS.length}</strong><span>Achievements</span></div>
          <div class="trophy-stat"><strong>${prog.racesCompleted}</strong><span>Races Logged</span></div>
          <div class="trophy-stat"><strong>${prog.battleWins}</strong><span>Battle Wins</span></div>
        </div>

        <div class="trophy-section-title">CUP CABINET</div>
        <div class="trophy-cup-grid">
          <div class="trophy-cup-head"><span>Cup</span><span>50cc</span><span>100cc</span><span>150cc</span><span>200cc</span></div>
          ${CUPS.map(
            (cup) => `
            <div class="trophy-cup-row">
              <span class="trophy-cup-name">${cup.icon} ${cup.name}</span>
              ${([50, 100, 150, 200] as const)
                .map((cc) => {
                  const t = prog.cupTrophies[`${cup.id}:${cc}`];
                  return `<span class="trophy-cell ${t ? `earned-${t}` : ''}">${medalIcon(t)}</span>`;
                })
                .join('')}
            </div>`,
          ).join('')}
        </div>

        <div class="trophy-section-title">GARAGE UNLOCKABLES</div>
        <div class="unlockables-row">
          <div class="unlock-chip ${carbonUnlocked ? 'unlocked' : ''}">
            <span>🖤 Executive Carbon Paint</span>
            <small>${carbonUnlocked ? 'UNLOCKED!' : 'Win 1 Cup or 2 Badges'}</small>
          </div>
          <div class="unlock-chip ${goldUnlocked ? 'unlocked' : ''}">
            <span>🏆 24K Midlife Gold Paint</span>
            <small>${goldUnlocked ? 'UNLOCKED!' : `${totalTrophies}/3 Cup Trophies`}</small>
          </div>
          <div class="unlock-chip unlocked">
            <span>🪞 Mirror Mode Courses</span>
            <small>READY IN COURSE SELECT!</small>
          </div>
        </div>

        <div class="trophy-section-title">MIDLIFE ACHIEVEMENTS</div>
        <div class="achievement-grid">
          ${ACHIEVEMENTS.map((a) => {
            const done = prog.achievements.includes(a.id);
            return `
              <div class="ach-card ${done ? 'unlocked' : ''}">
                <span class="ach-icon">${done ? a.icon : '🔒'}</span>
                <div class="ach-copy">
                  <strong>${a.title}</strong>
                  <small>${a.desc}</small>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="settings-footer">
          <button id="btn-trophy-done" class="btn-primary full-w" tabindex="-1">Done</button>
        </div>
      </div>
    `;

    const close = () => {
      this.callbacks.onUiClick?.();
      this.closeSettingsModal();
    };
    this.settingsLayer.querySelector('#btn-trophy-close')!.addEventListener('click', close);
    this.settingsLayer.querySelector('#btn-trophy-done')!.addEventListener('click', close);
  }

  public openSettingsModal(initialTab: 'general' | 'controller' = 'general') {
    this.callbacks.onUiClick?.();
    this.settingsCleanup?.();
    this.settingsCleanup = null;
    const current = this.callbacks.onGetSettings?.() ?? loadSettings();
    let draft: GameSettings = {
      ...current,
      controllerBindings: { ...current.controllerBindings },
    };
    let activeTab: 'general' | 'controller' = initialTab;
    let listeningAction: BindableAction | null = null;
    let listeningCooldownMs = 0;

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
          <label class="settings-label">🤖 AI Rubber-Banding</label>
          <div class="settings-pills">
            ${(['off', 'standard', 'spicy'] as RubberBandMode[])
              .map(
                (rb) => `<button class="settings-pill ${draft.rubberBanding === rb ? 'active' : ''}" data-rb="${rb}" tabindex="-1">${
                  rb === 'off' ? 'Off (Pure Pace)' : rb === 'standard' ? 'Standard' : '🌶️ Spicy Rivals'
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
            <div class="settings-label">✨ Post-FX Bloom (HDR Glow)</div>
            <small class="settings-hint">Selective Switch-style glow on Anti-Grav rails, boost pads, flames &amp; sparks</small>
          </div>
          <input id="inp-bloom" type="checkbox" ${draft.bloomEnabled ? 'checked' : ''} class="settings-check" />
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

      this.settingsControllerTabActive = activeTab === 'controller';

      const controllerBody = `
        <div class="controller-status-box ${padInfo.connected ? 'connected' : ''}" id="ctrl-status-box">
          <div class="ctrl-status-left">
            <span class="ctrl-status-dot"></span>
            <div class="ctrl-status-text">
              <div class="ctrl-status-title">${padInfo.connected ? escHtml(padInfo.name) : 'No Controller Detected'}</div>
              <small class="settings-hint">${
                padInfo.connected
                  ? `Live Test Active • ${
                      padInfo.detectedStyle === 'playstation'
                        ? 'PlayStation'
                        : padInfo.detectedStyle === 'switch'
                          ? 'Nintendo Switch'
                          : 'Xbox / 8BitDo X-Input'
                    }`
                  : 'Connect USB / Bluetooth gamepad & press any button (or hover diagram)'
              }</small>
            </div>
          </div>
          <button id="btn-test-rumble" class="btn-ghost ctrl-rumble-btn" tabindex="-1" ${padInfo.connected ? '' : 'disabled'}>
            📳 Test
          </button>
        </div>

        <div class="ctrl-tester-stage">
          <svg class="ctrl-svg" id="ctrl-diagram-svg" viewBox="0 0 380 176" role="img" aria-label="Interactive Game Controller Tester">
            <!-- Analog Triggers (LT / RT) with live pressure fill -->
            <g class="ctrl-part" id="svg-lt" data-part="lt" data-action="brake" data-desc="Brake / Reverse (${g.lt})">
              <rect class="ctrl-trigger-bg" x="44" y="4" width="66" height="17" rx="7" />
              <rect class="ctrl-trigger-fill" id="svg-lt-fill" x="44" y="4" width="0" height="17" rx="7" />
              <rect class="ctrl-trigger-stroke" x="44" y="4" width="66" height="17" rx="7" />
              <text class="ctrl-svg-lbl" x="77" y="16">${g.lt}</text>
            </g>
            <g class="ctrl-part" id="svg-rt" data-part="rt" data-action="gas" data-desc="Accelerate (${g.rt})">
              <rect class="ctrl-trigger-bg" x="270" y="4" width="66" height="17" rx="7" />
              <rect class="ctrl-trigger-fill ctrl-trigger-gas" id="svg-rt-fill" x="270" y="4" width="0" height="17" rx="7" />
              <rect class="ctrl-trigger-stroke" x="270" y="4" width="66" height="17" rx="7" />
              <text class="ctrl-svg-lbl" x="303" y="16">${g.rt}</text>
            </g>

            <!-- Shoulders / Bumpers (LB / RB) -->
            <g class="ctrl-part" id="svg-lb" data-part="lb" data-action="item" data-desc="Use / Hold Item (${g.lb})">
              <rect class="ctrl-btn-shape" x="36" y="24" width="84" height="17" rx="8" />
              <text class="ctrl-svg-lbl" x="78" y="36">${g.lb}</text>
            </g>
            <g class="ctrl-part" id="svg-rb" data-part="rb" data-action="drift" data-desc="Drift / Jump Trick (${g.rb})">
              <rect class="ctrl-btn-shape" x="260" y="24" width="84" height="17" rx="8" />
              <text class="ctrl-svg-lbl" x="302" y="36">${g.rb}</text>
            </g>

            <!-- Sculpted 8BitDo / Modern Ergonomic Wireless Shell -->
            <path class="ctrl-shell" d="M 96 42 L 284 42 C 322 42 346 66 350 106 L 354 142 C 356 160 342 172 324 170 C 308 168 296 154 282 138 C 272 128 258 124 242 124 L 138 124 C 122 124 108 128 98 138 C 84 154 72 168 56 170 C 38 172 24 160 26 142 L 30 106 C 34 66 58 42 96 42 Z" />
            <path class="ctrl-shell-accent" d="M 102 48 L 278 48 C 312 48 334 68 338 104 L 341 138 C 342 151 334 159 322 158 C 311 157 301 145 289 131 C 277 119 262 115 244 115 L 136 115 C 118 115 103 119 91 131 C 79 145 69 157 58 158 C 46 159 38 151 39 138 L 42 104 C 46 68 68 48 102 48 Z" />

            <!-- Left Analog Stick (Steer + Glider Pitch + L3 Horn) -->
            <g class="ctrl-part" id="svg-lstick" data-part="lstick" data-action="horn" data-desc="Steer / Glider Pitch • Click L3 for Midlife Horn">
              <circle class="ctrl-stick-well" cx="102" cy="80" r="22" />
              <circle class="ctrl-dz-ring" id="svg-dz-ring" cx="102" cy="80" r="${(22 * draft.controllerDeadzone).toFixed(1)}" />
              <circle class="ctrl-stick-knob" id="svg-lstick-knob" cx="102" cy="80" r="12" />
              <text class="ctrl-svg-tiny" id="svg-lstick-lbl" x="102" y="83">L</text>
            </g>

            <!-- D-Pad -->
            <g class="ctrl-dpad">
              <rect class="ctrl-dpad-hub" x="139" y="109" width="12" height="12" rx="2" />
              <g class="ctrl-part" id="svg-dup" data-part="dup" data-action="steer" data-desc="Glider Pitch (D-Pad Up)">
                <rect class="ctrl-btn-shape" x="139" y="95" width="12" height="15" rx="3" />
              </g>
              <g class="ctrl-part" id="svg-ddown" data-part="ddown" data-action="steer" data-desc="Glider Pitch (D-Pad Down)">
                <rect class="ctrl-btn-shape" x="139" y="120" width="12" height="15" rx="3" />
              </g>
              <g class="ctrl-part" id="svg-dleft" data-part="dleft" data-action="steer" data-desc="Steer Left (D-Pad Left)">
                <rect class="ctrl-btn-shape" x="125" y="109" width="15" height="12" rx="3" />
              </g>
              <g class="ctrl-part" id="svg-dright" data-part="dright" data-action="steer" data-desc="Steer Right (D-Pad Right)">
                <rect class="ctrl-btn-shape" x="150" y="109" width="15" height="12" rx="3" />
              </g>
            </g>

            <!-- Center Controls -->
            <g class="ctrl-part" id="svg-view" data-part="view" data-action="rearView" data-desc="Rear-View Mirror (${g.view})">
              <rect class="ctrl-btn-shape" x="154" y="72" width="26" height="13" rx="6.5" />
              <text class="ctrl-svg-micro" x="167" y="81">${g.view}</text>
            </g>
            <circle class="ctrl-home-led ${padInfo.connected ? 'connected' : ''}" cx="190" cy="78.5" r="5" />
            <g class="ctrl-part" id="svg-start" data-part="start" data-action="rearView" data-desc="Pause / Resume (${g.pause})">
              <rect class="ctrl-btn-shape" x="200" y="72" width="26" height="13" rx="6.5" />
              <text class="ctrl-svg-micro" x="213" y="81">${g.start}</text>
            </g>

            <!-- Right Analog Stick -->
            <g class="ctrl-part" id="svg-rstick" data-part="rstick" data-action="rstick" data-desc="Right Stick (Aux)">
              <circle class="ctrl-stick-well" cx="235" cy="115" r="19" />
              <circle class="ctrl-stick-knob" id="svg-rstick-knob" cx="235" cy="115" r="10.5" />
              <text class="ctrl-svg-tiny" id="svg-rstick-lbl" x="235" y="118">R</text>
            </g>

            <!-- Face Buttons Diamond -->
            <g class="ctrl-part" id="svg-ftop" data-part="ftop" data-action="ultimate" data-desc="Midlife Crisis Ultimate (${g.faceTop})">
              <circle class="ctrl-btn-shape ctrl-face-top" cx="278" cy="59" r="11.5" />
              <text class="ctrl-svg-face" x="278" y="63.5">${g.faceTop}</text>
            </g>
            <g class="ctrl-part" id="svg-fleft" data-part="fleft" data-action="swapSeat" data-desc="Tandem Seat Swap (${g.faceLeft})">
              <circle class="ctrl-btn-shape ctrl-face-left" cx="257" cy="80" r="11.5" />
              <text class="ctrl-svg-face" x="257" y="84.5">${g.faceLeft}</text>
            </g>
            <g class="ctrl-part" id="svg-fright" data-part="fright" data-action="brake" data-desc="Brake / Reverse (${g.faceRight})">
              <circle class="ctrl-btn-shape ctrl-face-right" cx="299" cy="80" r="11.5" />
              <text class="ctrl-svg-face" x="299" y="84.5">${g.faceRight}</text>
            </g>
            <g class="ctrl-part" id="svg-fbot" data-part="fbot" data-action="gas" data-desc="Accelerate (${g.faceBottom})">
              <circle class="ctrl-btn-shape ctrl-face-bot" cx="278" cy="101" r="11.5" />
              <text class="ctrl-svg-face" x="278" y="105.5">${g.faceBottom}</text>
            </g>
          </svg>

          <div class="ctrl-action-readout" id="ctrl-action-readout">
            Press any button or move stick to test • Click any binding below to remap!
          </div>
        </div>

        <div class="ctrl-controls-row">
          <div class="settings-group compact">
            <label class="settings-label">Prompt Icons</label>
            <div class="settings-pills settings-pills-4">
              ${(['auto', 'xbox', 'playstation', 'switch'] as ControllerGlyphStyle[])
                .map(
                  (st) => `<button class="settings-pill ${draft.controllerGlyphs === st ? 'active' : ''}" data-glyph="${st}" tabindex="-1">${
                    st === 'auto' ? 'Auto' : st === 'xbox' ? 'Xbox' : st === 'playstation' ? 'PS' : 'Switch'
                  }</button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="settings-group compact">
            <label class="settings-label">Stick Deadzone <span id="val-deadzone">${dzPct}%</span></label>
            <input id="inp-deadzone" type="range" min="5" max="35" step="1" value="${dzPct}" class="settings-slider" />
          </div>
        </div>

        <div class="ctrl-toggles-row">
          <label class="settings-toggle-row compact-toggle">
            <div>
              <div class="settings-label">📳 Rumble</div>
              <small class="settings-hint">Boost &amp; hit haptics</small>
            </div>
            <input id="inp-ctrl-rumble" type="checkbox" ${draft.controllerRumble ? 'checked' : ''} class="settings-check" />
          </label>
          <label class="settings-toggle-row compact-toggle">
            <div>
              <div class="settings-label">🪂 Invert Pitch</div>
              <small class="settings-hint">Flip Glider Up/Down</small>
            </div>
            <input id="inp-invert-pitch" type="checkbox" ${draft.invertGliderPitch ? 'checked' : ''} class="settings-check" />
          </label>
        </div>

        <div class="remap-header-row">
          <span class="settings-label">🎛 Remappable Controller Buttons (Click to Rebind)</span>
          <button id="btn-reset-binds" class="btn-ghost btn-xs" tabindex="-1">↺ Reset Defaults</button>
        </div>

        <div class="controller-bindings-grid" aria-label="Remappable Controller Button Mapping">
          ${REMAP_ROWS.map((row) => {
            const btnIdx = draft.controllerBindings[row.action];
            const isListening = listeningAction === row.action;
            const lbl = isListening ? 'PRESS BUTTON...' : getButtonIndexLabel(btnIdx, resolvedStyle);
            return `
              <button class="ctrl-bind-row ctrl-bind-btn ${isListening ? 'listening' : ''}" data-bind="${row.action}" data-remap="${row.action}" tabindex="-1">
                <span>${row.label}</span>
                <kbd>${lbl}</kbd>
              </button>
            `;
          }).join('')}
        </div>
      `;

      this.settingsLayer.innerHTML = `
        <div class="settings-card ${activeTab === 'controller' ? 'settings-card-wide' : ''}" role="dialog" aria-label="Game Settings">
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
        this.callbacks.onUpdateSettings?.({ ...draft, controllerBindings: { ...draft.controllerBindings } });
      };

      this.settingsLayer.querySelector('#tab-settings-general')!.addEventListener('click', () => {
        if (activeTab === 'general') return;
        this.callbacks.onUiClick?.();
        listeningAction = null;
        activeTab = 'general';
        render();
      });
      this.settingsLayer.querySelector('#tab-settings-controller')!.addEventListener('click', () => {
        if (activeTab === 'controller') return;
        this.callbacks.onUiClick?.();
        listeningAction = null;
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

        this.settingsLayer.querySelectorAll('[data-rb]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            (e.currentTarget as HTMLElement | null)?.blur();
            this.callbacks.onUiClick?.();
            draft = { ...draft, rubberBanding: (btn as HTMLElement).dataset.rb as RubberBandMode };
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

        const bloomCheck = this.settingsLayer.querySelector('#inp-bloom') as HTMLInputElement;
        bloomCheck.addEventListener('change', () => {
          this.callbacks.onUiClick?.();
          draft = { ...draft, bloomEnabled: bloomCheck.checked };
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

        this.settingsLayer.querySelectorAll<HTMLElement>('[data-remap]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.callbacks.onUiClick?.();
            const act = btn.dataset.remap as BindableAction;
            listeningAction = listeningAction === act ? null : act;
            listeningCooldownMs = performance.now() + 180;
            render();
          });
        });

        this.settingsLayer.querySelector('#btn-reset-binds')!.addEventListener('click', () => {
          this.callbacks.onUiClick?.();
          listeningAction = null;
          draft = { ...draft, controllerBindings: { ...DEFAULT_CONTROLLER_BINDINGS } };
          applyDraft();
          render();
        });

        const dzRingEl = this.settingsLayer.querySelector('#svg-dz-ring') as SVGCircleElement | null;
        const dzSlider = this.settingsLayer.querySelector('#inp-deadzone') as HTMLInputElement;
        const dzLabel = this.settingsLayer.querySelector('#val-deadzone')!;
        dzSlider.addEventListener('input', () => {
          const pct = Number(dzSlider.value);
          dzLabel.textContent = `${pct}%`;
          const dz = Math.round(pct) / 100;
          draft = { ...draft, controllerDeadzone: dz };
          if (dzRingEl) dzRingEl.setAttribute('r', (22 * dz).toFixed(1));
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

        const readoutEl = this.settingsLayer.querySelector('#ctrl-action-readout') as HTMLElement;
        const partEls = {
          lt: this.settingsLayer.querySelector('#svg-lt'),
          rt: this.settingsLayer.querySelector('#svg-rt'),
          lb: this.settingsLayer.querySelector('#svg-lb'),
          rb: this.settingsLayer.querySelector('#svg-rb'),
          lstick: this.settingsLayer.querySelector('#svg-lstick'),
          rstick: this.settingsLayer.querySelector('#svg-rstick'),
          dup: this.settingsLayer.querySelector('#svg-dup'),
          ddown: this.settingsLayer.querySelector('#svg-ddown'),
          dleft: this.settingsLayer.querySelector('#svg-dleft'),
          dright: this.settingsLayer.querySelector('#svg-dright'),
          view: this.settingsLayer.querySelector('#svg-view'),
          start: this.settingsLayer.querySelector('#svg-start'),
          ftop: this.settingsLayer.querySelector('#svg-ftop'),
          fleft: this.settingsLayer.querySelector('#svg-fleft'),
          fright: this.settingsLayer.querySelector('#svg-fright'),
          fbot: this.settingsLayer.querySelector('#svg-fbot'),
        };
        const ltFillEl = this.settingsLayer.querySelector('#svg-lt-fill') as SVGRectElement | null;
        const rtFillEl = this.settingsLayer.querySelector('#svg-rt-fill') as SVGRectElement | null;
        const lKnobEl = this.settingsLayer.querySelector('#svg-lstick-knob') as SVGCircleElement | null;
        const lLblEl = this.settingsLayer.querySelector('#svg-lstick-lbl') as SVGTextElement | null;
        const rKnobEl = this.settingsLayer.querySelector('#svg-rstick-knob') as SVGCircleElement | null;
        const rLblEl = this.settingsLayer.querySelector('#svg-rstick-lbl') as SVGTextElement | null;
        const bindRows = new Map<string, HTMLElement>();
        this.settingsLayer.querySelectorAll<HTMLElement>('[data-bind]').forEach((row) => {
          bindRows.set(row.dataset.bind!, row);
        });

        let hoveredDesc: string | null = null;
        let hoveredAction: string | null = null;
        this.settingsLayer.querySelectorAll<SVGElement>('.ctrl-part').forEach((el) => {
          el.addEventListener('mouseenter', () => {
            hoveredDesc = el.getAttribute('data-desc');
            hoveredAction = el.getAttribute('data-action');
          });
          el.addEventListener('mouseleave', () => {
            hoveredDesc = null;
            hoveredAction = null;
          });
        });

        let rafId = 0;
        let lastReadout = '';
        let lastConnectedKey = `${padInfo.connected}:${padInfo.name}`;
        let lastCheckMs = performance.now();

        const stepLiveTester = () => {
          const now = performance.now();
          if (now - lastCheckMs > 500) {
            lastCheckMs = now;
            const next = getPadInfo();
            const key = `${next.connected}:${next.name}`;
            if (key !== lastConnectedKey) {
              lastConnectedKey = key;
              render();
              return;
            }
          }

          // Interactive button remap capture
          if (listeningAction && now >= listeningCooldownMs) {
            const pressedBtn = this.callbacks.onPollFirstPressedButton?.() ?? null;
            if (pressedBtn !== null) {
              draft = {
                ...draft,
                controllerBindings: {
                  ...draft.controllerBindings,
                  [listeningAction]: pressedBtn,
                },
              };
              listeningAction = null;
              this.callbacks.onUiConfirm?.();
              applyDraft();
              render();
              return;
            }
          }

          const live = this.callbacks.onPollGamepadLive?.();
          const activeActions = new Set<string>();
          const callouts: string[] = [];

          if (live && live.connected) {
            const lxOff = Math.max(-1, Math.min(1, live.lx)) * 10;
            const lyOff = Math.max(-1, Math.min(1, live.ly)) * 10;
            if (lKnobEl) {
              lKnobEl.setAttribute('cx', (102 + lxOff).toFixed(1));
              lKnobEl.setAttribute('cy', (80 + lyOff).toFixed(1));
            }
            if (lLblEl) {
              lLblEl.setAttribute('x', (102 + lxOff).toFixed(1));
              lLblEl.setAttribute('y', (83 + lyOff).toFixed(1));
            }
            const rxOff = Math.max(-1, Math.min(1, live.rx)) * 9;
            const ryOff = Math.max(-1, Math.min(1, live.ry)) * 9;
            if (rKnobEl) {
              rKnobEl.setAttribute('cx', (235 + rxOff).toFixed(1));
              rKnobEl.setAttribute('cy', (115 + ryOff).toFixed(1));
            }
            if (rLblEl) {
              rLblEl.setAttribute('x', (235 + rxOff).toFixed(1));
              rLblEl.setAttribute('y', (118 + ryOff).toFixed(1));
            }

            if (ltFillEl) ltFillEl.setAttribute('width', (Math.max(0, Math.min(1, live.lt)) * 66).toFixed(1));
            if (rtFillEl) rtFillEl.setAttribute('width', (Math.max(0, Math.min(1, live.rt)) * 66).toFixed(1));

            const steerActive = Math.abs(live.lx) > live.deadzone;
            const pitchActive = Math.abs(live.ly) > Math.max(0.18, live.deadzone);
            const rStickActive = Math.abs(live.rx) > 0.25 || Math.abs(live.ry) > 0.25 || live.r3;

            partEls.lt?.classList.toggle('active', live.ltPressed);
            partEls.rt?.classList.toggle('active', live.rtPressed);
            partEls.lb?.classList.toggle('active', live.lb);
            partEls.rb?.classList.toggle('active', live.rb);
            partEls.lstick?.classList.toggle('active', steerActive || pitchActive || live.l3);
            partEls.rstick?.classList.toggle('active', rStickActive);
            partEls.dup?.classList.toggle('active', live.dUp);
            partEls.ddown?.classList.toggle('active', live.dDown);
            partEls.dleft?.classList.toggle('active', live.dLeft);
            partEls.dright?.classList.toggle('active', live.dRight);
            partEls.view?.classList.toggle('active', live.view);
            partEls.start?.classList.toggle('active', live.start);
            partEls.ftop?.classList.toggle('active', live.faceTop);
            partEls.fleft?.classList.toggle('active', live.faceLeft);
            partEls.fright?.classList.toggle('active', live.faceRight);
            partEls.fbot?.classList.toggle('active', live.faceBottom);

            if (live.faceBottom || live.rtPressed) {
              activeActions.add('accelerate');
              callouts.push(`ACCELERATE`);
            }
            if (live.faceRight || live.ltPressed) {
              activeActions.add('brake');
              callouts.push(`BRAKE`);
            }
            if (live.rb) {
              activeActions.add('drift');
              callouts.push(`DRIFT / TRICK`);
            }
            if (live.lb) {
              activeActions.add('item');
              callouts.push(`USE ITEM`);
            }
            if (live.faceTop) {
              activeActions.add('ultimate');
              callouts.push(`ULTIMATE`);
            }
            if (live.faceLeft) {
              activeActions.add('swapSeat');
              callouts.push(`TANDEM SWAP`);
            }
            if (live.l3) {
              activeActions.add('horn');
              callouts.push(`MIDLIFE HORN`);
            }
            if (live.view) {
              activeActions.add('rearLook');
              callouts.push(`REAR VIEW`);
            }
            if (live.start) {
              callouts.push(`PAUSE`);
            }
            if (steerActive || live.dLeft || live.dRight) {
              const dir = live.dLeft || live.lx < 0 ? '◄ LEFT' : 'RIGHT ►';
              callouts.push(`STEER ${dir}`);
            }
          }

          if (callouts.length === 0 && hoveredAction) {
            activeActions.add(hoveredAction);
          }

          bindRows.forEach((row, key) => {
            row.classList.toggle('active', activeActions.has(key));
          });

          const nextText = listeningAction
            ? `🎛 Press any controller button to bind [${listeningAction.toUpperCase()}]...`
            : callouts.length > 0
              ? callouts.join('  •  ')
              : hoveredDesc ?? 'Press any button or move stick to test • Click any binding below to remap!';
          if (nextText !== lastReadout) {
            lastReadout = nextText;
            readoutEl.textContent = nextText;
            readoutEl.classList.toggle('has-input', Boolean(listeningAction) || callouts.length > 0 || Boolean(hoveredDesc));
          }

          rafId = requestAnimationFrame(stepLiveTester);
        };

        const onPadEvent = () => {
          const next = getPadInfo();
          const key = `${next.connected}:${next.name}`;
          if (key !== lastConnectedKey) {
            lastConnectedKey = key;
            render();
          }
        };
        window.addEventListener('gamepadconnected', onPadEvent);
        window.addEventListener('gamepaddisconnected', onPadEvent);
        rafId = requestAnimationFrame(stepLiveTester);
        this.settingsCleanup = () => {
          cancelAnimationFrame(rafId);
          window.removeEventListener('gamepadconnected', onPadEvent);
          window.removeEventListener('gamepaddisconnected', onPadEvent);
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
    const prog = loadProgression();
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
            <div class="checkered-ribbon">🌀 ANTI-GRAV • ✨ HDR BLOOM • ⚡ SHORTCUTS • 8 COURSES • 2P SPLIT-SCREEN</div>
            <span class="version-badge" id="app-version-badge" title="${APP_BUILD_LABEL}">${APP_VERSION}</span>
          </div>
          <h1 class="game-logo mk-logo">MIDLIFE <span>KART</span></h1>
          <p class="game-subtitle">MK8 Overdrive • Banked Anti-Grav Hover-Wheels • Spin-Boosts • Selective Bloom • 8 Courses &amp; Battle!</p>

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

          <div class="title-actions title-actions-6">
            <button id="btn-mode-gp" class="btn-primary btn-lg">🏆 Grand Prix</button>
            <button id="btn-mode-vs" class="btn-secondary btn-lg">🏁 VS Race</button>
            <button id="btn-mode-battle" class="btn-battle btn-lg">🎈 Balloon Battle</button>
            <button id="btn-mode-split" class="btn-split btn-lg">👥 2P Split-Screen</button>
            <button id="btn-mode-chaos" class="btn-chaos btn-lg">🎲 Chaos Cup</button>
            <button id="btn-mode-tt" class="btn-secondary btn-lg">⏱ Time Trials</button>
          </div>

          <div class="roster-strip">
            ${RACERS.map((r) => `<img src="${r.portrait}" data-racer-portrait="${r.id}" alt="${r.name}" title="${r.name} — ${r.nickname}" />`).join('')}
          </div>

          <div class="title-footer">
            <span><strong>WASD</strong> Drive • <strong>Space</strong> Drift • <strong>E</strong> Item • <strong>Q</strong> Ult • <strong>H</strong> Horn • <strong>Esc</strong> Photo/Replay</span>
            <div class="title-footer-right">
              <button id="btn-title-trophies" class="btn-ghost">🏆 Trophies (${prog.achievements.length}/${ACHIEVEMENTS.length})</button>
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

    this.root.querySelector('#btn-mode-battle')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.mode = 'battle';
      this.tandemEnabled = false;
      this.showCharacterSelect(false);
    });

    this.root.querySelector('#btn-mode-split')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.mode = 'split_screen';
      this.tandemEnabled = false;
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

    this.root.querySelector('#btn-title-trophies')!.addEventListener('click', () => {
      this.openTrophyCaseModal();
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
    if (this.selectedPlayer2.id === r.id) {
      this.selectedPlayer2 = RACERS.find((x) => x.id !== r.id) ?? RACERS[1];
    }

    const prog = loadProgression();
    const carbonUnlocked = isCarbonPaintUnlocked(prog);
    const goldUnlocked = isGoldPaintUnlocked(prog);
    // Ensure locked paint isn't accidentally selected
    if (this.loadout.paint === 'carbon' && !carbonUnlocked) this.loadout.paint = 'racer';
    if (this.loadout.paint === 'gold24k' && !goldUnlocked) this.loadout.paint = 'racer';

    this.callbacks.onPreviewRacer?.(r, userChangedRacer, this.loadout);

    const combined = getCombinedStats(r, this.loadout);
    const ult = getUltimateMeta(r.id);
    const activeCup = getCupById(this.selectedCupId);
    const isSplitMode = this.mode === 'split_screen' || (this.mode === 'battle' && this.battleSplitEnabled);
    const allowTandem = this.mode !== 'time_trial' && this.mode !== 'battle' && this.mode !== 'split_screen';
    const modeTitle =
      this.mode === 'grand_prix'
        ? `${activeCup.icon} ${activeCup.name} (${activeCup.trackIds.length} Courses)`
        : this.mode === 'battle'
          ? '🎈 Balloon Pop Arena — 3 Balloons • 90s Mayhem!'
          : this.mode === 'split_screen'
            ? '👥 Local 2-Player Split-Screen (WASD+Pad1 vs IJKL+Pad2)'
            : this.mode === 'chaos_cup'
              ? '🎲 Chaos Cup — Live Lap-by-Lap Mutators!'
              : this.mode === 'time_trial'
                ? '⏱ Time Trials (Pure Solo + 3 Mushrooms)'
                : '🏁 VS Race';

    const curChassis = CHASSIS_PARTS.find((x) => x.id === this.loadout.chassis) ?? CHASSIS_PARTS[0];
    const curTires = TIRE_PARTS.find((x) => x.id === this.loadout.tires) ?? TIRE_PARTS[0];
    const curGlider = GLIDER_PARTS.find((x) => x.id === this.loadout.glider) ?? GLIDER_PARTS[0];
    const curPaint = PAINT_FINISHES.find((x) => x.id === this.loadout.paint) ?? PAINT_FINISHES[0];

    const statBar = (label: string, val: number, baseVal: number, col: string) => {
      const diff = Math.round((val - baseVal) * 10) / 10;
      const diffTag =
        diff > 0
          ? `<em class="stat-delta pos">+${diff.toFixed(1)}</em>`
          : diff < 0
            ? `<em class="stat-delta neg">${diff.toFixed(1)}</em>`
            : '';
      return `
        <div class="stat-row">
          <span class="stat-label">${label}</span>
          <div class="stat-track">
            <div class="stat-fill" style="width:${(val / 5) * 100}%; background:${col}"></div>
          </div>
          <span class="stat-num">${val.toFixed(1)} ${diffTag}</span>
        </div>
      `;
    };

    this.root.innerHTML = `
      <div class="screen select-screen">
        <div class="panel-shell">
          <div class="panel-header">
            <button id="btn-back-title" class="btn-ghost">← Back</button>
            <div>
              <h2>SELECT DRIVER &amp; GARAGE${isSplitMode ? ' (P1 &amp; P2)' : this.tandemEnabled && allowTandem ? ' &amp; CO-PILOT' : ''}</h2>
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
              this.mode === 'battle'
                ? `
              <div class="option-pill-group">
                <span class="option-group-label">PLAYERS:</span>
                <button class="opt-pill ${!this.battleSplitEnabled ? 'active' : ''}" data-bsplit="1p">🎮 1P vs 7 AI</button>
                <button class="opt-pill ${this.battleSplitEnabled ? 'active' : ''}" data-bsplit="2p">👥 2P Split-Screen</button>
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

              <div class="garage-panel" aria-label="Custom Kart Garage">
                <div class="garage-title">🔧 CUSTOM KART GARAGE (LIVE 3D BUILD)</div>
                <div class="garage-grid">
                  <button class="garage-slot" id="btn-garage-chassis" data-garage="chassis" title="${curChassis.desc}">
                    <span class="garage-k">CHASSIS</span>
                    <span class="garage-v">${curChassis.icon} ${curChassis.name}</span>
                  </button>
                  <button class="garage-slot" id="btn-garage-tires" data-garage="tires" title="${curTires.desc}">
                    <span class="garage-k">TIRES</span>
                    <span class="garage-v">${curTires.icon} ${curTires.name}</span>
                  </button>
                  <button class="garage-slot" id="btn-garage-glider" data-garage="glider" title="${curGlider.desc}">
                    <span class="garage-k">GLIDER</span>
                    <span class="garage-v">${curGlider.icon} ${curGlider.name}</span>
                  </button>
                  <button class="garage-slot" id="btn-garage-paint" data-garage="paint" title="${curPaint.desc}">
                    <span class="garage-k">PAINT ${goldUnlocked ? '🏆' : carbonUnlocked ? '🖤' : ''}</span>
                    <span class="garage-v">${curPaint.icon} ${curPaint.name}</span>
                  </button>
                </div>
              </div>

              ${
                isSplitMode
                  ? `
                <div class="copilot-picker-bar p2-picker-bar">
                  <span class="copilot-label">👥 PLAYER 2 DRIVER (IJKL / PAD 2): <strong>${this.selectedPlayer2.name}</strong></span>
                  <div class="copilot-strip">
                    ${RACERS.filter((x) => x.id !== r.id)
                      .map(
                        (p2) => `
                      <button class="copilot-chip ${p2.id === this.selectedPlayer2.id ? 'selected' : ''}" data-p2="${p2.id}" title="Player 2: ${p2.name}">
                        <img src="${p2.portrait}" data-racer-portrait="${p2.id}" alt="${p2.name}" />
                        <span>${p2.name.split(' ')[0]}</span>
                      </button>
                    `,
                      )
                      .join('')}
                  </div>
                </div>`
                  : allowTandem && this.tandemEnabled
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
                ${statBar('Top Speed', combined.speed, r.stats.speed, '#ef4444')}
                ${statBar('Acceleration', combined.accel, r.stats.accel, '#f59e0b')}
                ${statBar('Handling', combined.handling, r.stats.handling, '#10b981')}
                ${statBar('Weight', combined.weight, r.stats.weight, '#3b82f6')}
              </div>

              <button id="btn-confirm-racer" class="btn-primary btn-lg full-w">
                ${
                  this.mode === 'grand_prix'
                    ? `${activeCup.icon} Start ${activeCup.name} →`
                    : this.mode === 'battle'
                      ? '🎈 Enter Balloon Pop Arena →'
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

    this.root.querySelectorAll('[data-bsplit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        this.battleSplitEnabled = (btn as HTMLElement).dataset.bsplit === '2p';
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

    this.root.querySelectorAll('[data-p2]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        const id = (btn as HTMLElement).dataset.p2;
        const found = RACERS.find((x) => x.id === id);
        if (found) {
          this.selectedPlayer2 = found;
          this.showCharacterSelect(false);
        }
      });
    });

    // Garage Part Cyclers (instant live 3D kart rebuild + stat bar update!)
    const cyclePart = (kind: 'chassis' | 'tires' | 'glider' | 'paint') => {
      this.callbacks.onUiClick?.();
      if (kind === 'chassis') {
        const idx = CHASSIS_PARTS.findIndex((p) => p.id === this.loadout.chassis);
        this.loadout.chassis = CHASSIS_PARTS[(idx + 1) % CHASSIS_PARTS.length].id;
      } else if (kind === 'tires') {
        const idx = TIRE_PARTS.findIndex((p) => p.id === this.loadout.tires);
        this.loadout.tires = TIRE_PARTS[(idx + 1) % TIRE_PARTS.length].id;
      } else if (kind === 'glider') {
        const idx = GLIDER_PARTS.findIndex((p) => p.id === this.loadout.glider);
        this.loadout.glider = GLIDER_PARTS[(idx + 1) % GLIDER_PARTS.length].id;
      } else {
        const available = PAINT_FINISHES.filter(
          (p) =>
            p.id === 'racer' ||
            p.id === 'sunset_chrome' ||
            (p.id === 'carbon' && carbonUnlocked) ||
            (p.id === 'gold24k' && goldUnlocked),
        );
        const idx = available.findIndex((p) => p.id === this.loadout.paint);
        this.loadout.paint = available[(idx + 1) % available.length].id;
      }
      saveGarageLoadout(this.loadout);
      this.callbacks.onChangeLoadout?.({ ...this.loadout }, this.selectedRacer);
      this.showCharacterSelect(false);
    };
    this.root.querySelector('#btn-garage-chassis')!.addEventListener('click', () => cyclePart('chassis'));
    this.root.querySelector('#btn-garage-tires')!.addEventListener('click', () => cyclePart('tires'));
    this.root.querySelector('#btn-garage-glider')!.addEventListener('click', () => cyclePart('glider'));
    this.root.querySelector('#btn-garage-paint')!.addEventListener('click', () => cyclePart('paint'));

    // Attach live scissored 3D turntable spotlight inside the card!
    const liveCanvas = this.root.querySelector('#spotlight-live-canvas') as HTMLCanvasElement;
    this.callbacks.onAttachSpotlight?.(liveCanvas, r, !userChangedRacer, this.loadout);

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
          loadout: { ...this.loadout },
          weather: this.selectedWeather,
          mirrorMode: this.mirrorEnabled,
        });
      } else if (this.mode === 'battle') {
        this.callbacks.onStartRace('battle', this.selectedRacer, TRACKS[4], this.selectedCC, {
          loadout: { ...this.loadout },
          weather: this.selectedWeather,
          battleMode: true,
          splitScreen: this.battleSplitEnabled,
          player2Racer: this.battleSplitEnabled ? this.selectedPlayer2 : null,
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

    const isSplitMode = this.mode === 'split_screen';
    const allowTandem = this.mode !== 'time_trial' && !isSplitMode;
    const driverLabel = isSplitMode
      ? `${this.selectedRacer.name} vs ${this.selectedPlayer2.name}`
      : allowTandem && this.tandemEnabled
        ? `${this.selectedRacer.name} & ${this.selectedCoPilot.name}`
        : this.selectedRacer.name;
    const savedGhost = this.mode === 'time_trial' ? loadGhost(this.selectedTrack.id) : null;

    this.root.innerHTML = `
      <div class="screen select-screen">
        <div class="panel-shell">
          <div class="panel-header">
            <button id="btn-back-char" class="btn-ghost">← Drivers</button>
            <div>
              <h2>${
                this.mode === 'chaos_cup'
                  ? `🎲 CHAOS CUP COURSES (${TRACKS.length})`
                  : isSplitMode
                    ? `👥 2P SPLIT-SCREEN COURSES (${TRACKS.length})`
                    : `SELECT COURSE (${TRACKS.length} TRACKS)`
              }</h2>
              <p class="panel-sub">${
                this.mode === 'time_trial'
                  ? 'Time Trials'
                  : this.mode === 'chaos_cup'
                    ? 'Chaos Cup • Lap-by-Lap Mutators'
                    : isSplitMode
                      ? '2-Player Split-Screen'
                      : 'VS Race'
              } • ${driverLabel} (${this.selectedCC}cc)</p>
            </div>
            <div class="header-spacer"></div>
          </div>

          <div class="select-options-bar track-modifiers-bar">
            <div class="option-pill-group">
              <span class="option-group-label">WEATHER:</span>
              ${(
                [
                  ['clear', '☀️ Clear'],
                  ['sunset', '🌅 Sunset'],
                  ['night', '🌙 Night'],
                  ['rain', '🌧️ Rain'],
                ] as [RaceWeather, string][]
              )
                .map(
                  ([w, lbl]) =>
                    `<button class="opt-pill ${this.selectedWeather === w ? 'active' : ''}" data-weather="${w}">${lbl}</button>`,
                )
                .join('')}
            </div>

            <div class="option-pill-group">
              <button class="opt-pill ${this.mirrorEnabled ? 'active' : ''}" id="btn-toggle-mirror">
                🪞 Mirror Mode: ${this.mirrorEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            ${
              this.mode === 'time_trial'
                ? `
              <div class="option-pill-group">
                <button class="opt-pill" id="btn-copy-ghost" ${savedGhost ? '' : 'disabled'} title="${savedGhost ? 'Copy shareable MKG1 ghost code' : 'Finish a Time Trial on this track first'}">
                  📋 Copy Ghost${savedGhost ? ` (${formatTime(savedGhost.totalTime)})` : ''}
                </button>
                <button class="opt-pill" id="btn-import-ghost">📥 Import Ghost Code</button>
              </div>`
                : ''
            }
          </div>

          ${this.ghostToastMsg ? `<div class="ghost-toast-bar">${this.ghostToastMsg}</div>` : ''}

          <div class="track-grid track-grid-8">
            ${TRACKS.map((t, idx) => {
              const bestLap = records.bestLaps[t.id];
              const bestTotal = records.bestTotals[t.id];
              const emblem = TRACK_EMBLEMS[t.id] ?? '🏁';
              const thumb = previews?.get(t.id) ?? '';
              const isNew = t.id === 'pickleball_club' || t.id === 'dmv_driftway';
              return `
                <button class="track-card ${t.id === this.selectedTrack.id ? 'selected' : ''}" data-track="${t.id}" style="--accent:${t.accentColor}">
                  <div class="track-thumb-wrap" style="background:linear-gradient(160deg, ${t.skyTop}, ${t.skyBottom})">
                    <img src="${thumb}" data-track-thumb="${t.id}" alt="${t.name} 3D Preview" class="track-thumb ${thumb ? 'loaded' : ''}" />
                    <span class="track-num-pill">${emblem} #${idx + 1}${isNew ? ' • NEW!' : ''}</span>
                    <span class="track-diff-pill">${t.difficulty}</span>
                  </div>
                  <div class="track-card-body">
                    <h3>${t.name}</h3>
                    <p>${t.subtitle}</p>
                    <div class="track-meta">
                      <span>${t.cupName.replace(' Legends', '')} • ${t.laps}L</span>
                      <span class="track-best-meta">${
                        this.mode === 'time_trial'
                          ? `${bestTotal ? formatTime(bestTotal) : '--:--.--'}`
                          : `${bestLap ? formatTime(bestLap) : '--:--.--'}`
                      }</span>
                    </div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="panel-footer-cta">
            <button id="btn-start-single" class="btn-primary btn-lg">${
              this.mode === 'chaos_cup'
                ? '🎲 Launch Chaos on'
                : isSplitMode
                  ? '👥 Race 2P Split-Screen on'
                  : '🏁 Race'
            } ${this.selectedTrack.name}${this.mirrorEnabled ? ' (Mirror)' : ''}!</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-back-char')!.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.ghostToastMsg = '';
      this.showCharacterSelect(false);
    });

    this.root.querySelectorAll('[data-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        this.selectedWeather = (btn as HTMLElement).dataset.weather as RaceWeather;
        this.showTrackSelect();
      });
    });

    this.root.querySelector('#btn-toggle-mirror')!.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.mirrorEnabled = !this.mirrorEnabled;
      this.showTrackSelect();
    });

    this.root.querySelector('#btn-copy-ghost')?.addEventListener('click', () => {
      const g = loadGhost(this.selectedTrack.id);
      if (!g) return;
      const code = encodeGhostCode(g);
      this.callbacks.onUiConfirm?.();
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      this.ghostToastMsg = `📋 Copied Ghost Code (${code.slice(0, 26)}...) — share it with friends!`;
      this.showTrackSelect();
    });

    this.root.querySelector('#btn-import-ghost')?.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      const input = window.prompt('Paste a Midlife Kart Ghost Code (starts with MKG1:):');
      if (!input) return;
      const decoded = decodeGhostCode(input);
      if (decoded && saveGhostDirect(decoded)) {
        this.callbacks.onUiConfirm?.();
        const tMatch = TRACKS.find((x) => x.id === decoded.trackId);
        if (tMatch) this.selectedTrack = tMatch;
        this.ghostToastMsg = `👻 Imported ${decoded.racerId.toUpperCase()} ghost (${formatTime(decoded.totalTime)}) for ${tMatch?.name ?? decoded.trackId}!`;
      } else {
        this.ghostToastMsg = '⚠ Invalid Ghost Code — make sure you pasted the full MKG1:... string!';
      }
      this.showTrackSelect();
    });

    this.root.querySelectorAll('.track-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        const id = (card as HTMLElement).dataset.track;
        const found = TRACKS.find((t) => t.id === id);
        if (found) {
          this.selectedTrack = found;
          this.ghostToastMsg = '';
          this.showTrackSelect();
        }
      });
    });

    this.root.querySelector('#btn-start-single')!.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.ghostToastMsg = '';
      const coPilot = allowTandem && this.tandemEnabled ? this.selectedCoPilot : null;
      this.callbacks.onStartRace(this.mode, this.selectedRacer, this.selectedTrack, this.selectedCC, {
        coPilot,
        loadout: { ...this.loadout },
        weather: this.selectedWeather,
        mirrorMode: this.mirrorEnabled,
        splitScreen: isSplitMode,
        player2Racer: isSplitMode ? this.selectedPlayer2 : null,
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
    newAchievements?: AchievementDef[];
    newTrophy?: TrophyRank | null;
  }) {
    this.callbacks.onDetachSpotlight?.();
    this.root.classList.remove('hidden', 'podium-mode', 'results-watching');
    this.root.classList.add('results-split-mode');
    this.callbacks.onSetResultsSidebarOpen?.(true);

    const playerRes = params.results.find((r) => r.isPlayer)!;
    const isBattle = params.mode === 'battle';
    const isFinalGpRace = params.mode === 'grand_prix' && params.gpRaceIndex + 1 >= params.gpTotalRaces;
    const hasReplay = Boolean(this.callbacks.onHasReplayData?.());
    const savedGhost = params.mode === 'time_trial' ? loadGhost(params.track.id) : null;

    const playerQuote =
      params.mode === 'time_trial' || playerRes.rank <= 3
        ? playerRes.racer.winQuote
        : playerRes.racer.loseQuote;

    this.root.innerHTML = `
      <div class="results-orbit-stage" id="results-orbit-stage" title="Drag left or right to orbit the 3D victory-lap camera!"></div>

      <div class="results-float-controls">
        <button id="btn-toggle-results-view" class="results-watch-btn" tabindex="-1">👁 Watch Victory Lap</button>
        ${hasReplay ? `<button id="btn-results-replay" class="results-watch-btn" tabindex="-1">🎬 Watch 10s Replay</button>` : ''}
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
            <h2>${isBattle ? '🎈 Balloon Pop Arena' : params.track.name}</h2>
            <p class="panel-sub">
              ${
                params.mode === 'grand_prix'
                  ? `${params.cupName ?? 'Grand Prix'} • Race ${params.gpRaceIndex + 1}/${params.gpTotalRaces}`
                  : isBattle
                    ? `Balloon Battle • ${playerRes.battleScore ?? 0} Pops • ${playerRes.balloonsLeft ?? 0} Balloons Left`
                    : params.mode === 'chaos_cup'
                      ? '🎲 Chaos Cup'
                      : params.mode === 'split_screen'
                        ? '👥 2P Split-Screen'
                        : params.mode === 'time_trial'
                          ? `Total: ${formatTime(params.totalTime)}`
                          : 'VS Race'
              }
              ${!isBattle ? `• Best: ${formatTime(params.bestLap)}` : ''}
            </p>
          </div>
        </div>

        ${
          params.newAchievements && params.newAchievements.length > 0
            ? `
          <div class="awards-unlock-banner">
            <strong>🏆 NEW UNLOCK${params.newAchievements.length > 1 ? 'S' : ''}!</strong>
            ${params.newAchievements.map((a) => `<span>${a.icon} ${a.title}</span>`).join(' • ')}
          </div>`
            : ''
        }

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
                <div class="result-row ${entry.isPlayer ? 'is-player' : entry.isPlayer2 ? 'is-player2' : ''}">
                  <span class="res-rank">${entry.rank}${ordinalSuffix(entry.rank)}</span>
                  <img src="${entry.racer.portrait}" data-racer-portrait="${entry.racer.id}" alt="${entry.racer.name}" class="res-avatar" />
                  <span class="res-name">${entry.racer.name}${entry.coPilot ? ` &amp; ${entry.coPilot.name}` : ''} ${
                    entry.isPlayer ? '<em class="you-tag">P1</em>' : entry.isPlayer2 ? '<em class="p2-tag">P2</em>' : ''
                  }</span>
                  ${
                    isBattle
                      ? `<span class="res-time mono">💥 ${entry.battleScore ?? 0} • 🎈${entry.balloonsLeft ?? 0}</span>`
                      : `<span class="res-time mono">${formatTime(entry.finishTime)}</span>`
                  }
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
          savedGhost
            ? `
          <div class="results-ghost-share">
            <button id="btn-share-ghost-res" class="btn-secondary full-w">📋 Copy Shareable Time-Trial Ghost Code</button>
          </div>`
            : ''
        }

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
              : `<button id="btn-res-again" class="btn-primary btn-lg">🔁 ${isBattle ? 'Rematch Arena' : 'Race Again'}</button>`
          }
          <button id="btn-res-menu" class="btn-secondary">Main Menu</button>
        </div>
      </aside>
    `;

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

    this.root.querySelector('#btn-results-replay')?.addEventListener('click', () => {
      this.callbacks.onUiConfirm?.();
      this.callbacks.onWatchReplay?.();
    });

    this.root.querySelector('#btn-share-ghost-res')?.addEventListener('click', (e) => {
      if (!savedGhost) return;
      const code = encodeGhostCode(savedGhost);
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      this.callbacks.onUiConfirm?.();
      (e.currentTarget as HTMLButtonElement).textContent = '✅ Ghost Code Copied to Clipboard!';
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
