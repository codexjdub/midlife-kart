import { BroadcastPayload, RaceSnapshot } from '../core/GameEngine';
import { ALL_ITEMS, ITEM_META } from '../data/items';
import { TrackSpline } from '../track/TrackSpline';
import { getUltimateMeta } from '../entities/UltimateSystem';
import { BroadcastChyron } from './BroadcastChyron';
import { getGlyphLabels } from '../core/InputManager';

export function formatTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '--:--.--';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function ordinalSuffix(n: number): string {
  if (n === 1) return 'st';
  if (n === 2) return 'nd';
  if (n === 3) return 'rd';
  return 'th';
}

export interface HudCallbacks {
  onTogglePause: () => void;
  onToggleMute: () => boolean;
  onRestartRace: () => void;
  onQuitToMenu: () => void;
  onOpenSettings?: () => void;
  onTouchInput?: (partial: {
    steer?: number;
    accelerate?: boolean;
    brake?: boolean;
    drift?: boolean;
    itemHeld?: boolean;
    ultimatePressed?: boolean;
    swapSeatPressed?: boolean;
  }) => void;
}

export class HUD {
  private readonly root: HTMLElement;
  private readonly chyron: BroadcastChyron;
  private readonly itemBoxEl: HTMLElement;
  private readonly itemIconEl: HTMLElement;
  private readonly itemLabelEl: HTMLElement;
  private readonly itemUsesEl: HTMLElement;
  private readonly secondaryBoxEl: HTMLElement;
  private readonly secondaryIconEl: HTMLElement;
  private readonly secondaryLabelEl: HTMLElement;
  private readonly secondaryUsesEl: HTMLElement;
  private readonly coPilotAvatarEl: HTMLImageElement;
  private readonly chaosPillEl: HTMLElement;
  private readonly mutationPillEl: HTMLElement;
  private readonly crisisWrapEl: HTMLElement;
  private readonly crisisFillEl: HTMLElement;
  private readonly crisisLabelEl: HTMLElement;
  private readonly countdownEl: HTMLElement;
  private readonly rocketHintEl: HTMLElement;
  private readonly announceEl: HTMLElement;
  private readonly firstBannerEl: HTMLElement;
  private readonly warningEl: HTMLElement;
  private readonly threatEl: HTMLElement;
  private readonly speedLinesEl: HTMLElement;
  private readonly lapEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly coinsEl: HTMLElement;
  private readonly coinPillEl: HTMLElement;
  private readonly coinPopEl: HTMLElement;
  private readonly lapToastEl: HTMLElement;
  private readonly rankNumEl: HTMLElement;
  private readonly rankSuffixEl: HTMLElement;
  private readonly rankCardEl: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly speedArcEl: SVGPathElement;
  private readonly driftBarFillEl: HTMLElement;
  private readonly driftLabelEl: HTMLElement;
  private readonly minimapCanvas: HTMLCanvasElement;
  private readonly minimapCtx: CanvasRenderingContext2D;
  private readonly inkOverlayEl: HTMLElement;
  private readonly flashOverlayEl: HTMLElement;
  private readonly pauseOverlayEl: HTMLElement;
  private readonly muteBtnEl: HTMLButtonElement;
  private readonly trackBadgeEl: HTMLElement;
  private readonly playerAvatarEl: HTMLImageElement;
  private readonly touchControlsEl: HTMLElement;
  private readonly touchSwapBtnEl: HTMLElement;
  private readonly controlsStripEl: HTMLElement;
  private readonly callbacks: HudCallbacks;
  private cachedCtrlKey = '';

  private lastSpline: TrackSpline | null = null;
  private readonly minimapBaseCanvas: HTMLCanvasElement;
  private readonly minimapBaseCtx: CanvasRenderingContext2D;
  private minimapScale = 1;
  private minimapOffX = 0;
  private minimapOffZ = 0;
  private minimapMinX = 0;
  private minimapMinZ = 0;
  private lastMinimapMs = 0;

  private lastItemRenderKey = '';
  private lastSecondaryRenderKey = '';
  private rouletteTick = 0;
  private lastCoins = 0;
  private lastLap = 1;
  private lastRank = 0;
  private lastLapStartTime = 0;
  private coinPopTimer = 0;
  private lapToastTimer = 0;
  private lastFirstBurst = false;
  private lastCountdownShown = '';
  private lastAnnounceShown = '';
  private lastUpdateMs = 0;
  private touchAutoGas = true;

  // Dirty-check caches to eliminate redundant 60Hz DOM text/style mutations
  private cachedTrackBadge = '';
  private cachedLapText = '';
  private cachedTimerText = '';
  private cachedCoinsText = '';
  private cachedMph = -1;
  private cachedArcDash = -1;
  private cachedArcStroke = '';
  private cachedSpeedLines = false;
  private cachedDriftWidth = '';
  private cachedDriftTier = '';
  private cachedDriftLabel = '';
  private cachedCrisisWidth = '';
  private cachedCrisisBg = '';
  private cachedCrisisLabel = '';
  private cachedItemLabel = '';
  private cachedChaosKey = '';
  private cachedMutKey = '';
  private cachedRankKey = '';
  private cachedRocketKey = '';
  private cachedThreatKey = '';
  private cachedWrongWay = false;
  private cachedInkOpacity = -1;
  private cachedFlashOpacity = -1;
  private cachedHasCoPilot: boolean | null = null;
  private coinPillTargetX = 0;
  private coinPillTargetY = 0;
  private coinPillRectDirty = true;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.minimapBaseCanvas = document.createElement('canvas');
    this.minimapBaseCanvas.width = 176;
    this.minimapBaseCanvas.height = 176;
    this.minimapBaseCtx = this.minimapBaseCanvas.getContext('2d')!;
    this.root = document.createElement('div');
    this.root.id = 'race-hud';
    this.root.className = 'hud hidden';
    this.root.innerHTML = `
      <div class="hud-speedlines" id="hud-speedlines"></div>
      <div class="hud-flash" id="hud-flash"></div>
      <div class="hud-ink" id="hud-ink">
        <div class="ink-splat splat-1"></div>
        <div class="ink-splat splat-2"></div>
        <div class="ink-splat splat-3"></div>
        <div class="ink-splat splat-4"></div>
      </div>

      <div class="hud-top-left">
        <div class="item-duo-row">
          <div class="item-slot" id="hud-item-box">
            <div class="item-slot-inner">
              <span class="item-icon" id="hud-item-icon"></span>
              <span class="item-uses hidden" id="hud-item-uses">×3</span>
            </div>
            <div class="item-caption" id="hud-item-label">ITEM [E]</div>
          </div>
          <div class="item-slot item-slot-secondary hidden" id="hud-item-secondary" title="Co-Pilot Reserve (Press Tab to Swap!)">
            <div class="item-slot-inner">
              <span class="item-icon" id="hud-sec-icon"></span>
              <span class="item-uses hidden" id="hud-sec-uses">×3</span>
            </div>
            <div class="item-caption" id="hud-sec-label">SWAP [TAB]</div>
          </div>
        </div>
        <div class="player-pill">
          <img id="hud-player-avatar" src="" alt="Racer" />
          <img id="hud-copilot-avatar" class="copilot-mini hidden" src="" alt="Co-Pilot" />
          <span id="hud-track-badge">Mario Circuit</span>
        </div>
      </div>

      <div class="hud-top-center-pills">
        <div class="hud-chaos-pill hidden" id="hud-chaos-pill">🎲 CHAOS MUTATOR</div>
        <div class="hud-mutation-pill hidden" id="hud-mutation-pill">⚡ WORLD MUTATION</div>
      </div>

      <div class="hud-center-banners">
        <div class="countdown-banner hidden" id="hud-countdown">3</div>
        <div class="rocket-hint hidden" id="hud-rocket-hint">HOLD GAS ON 2 FOR ROCKET START!</div>
        <div class="first-place-banner hidden" id="hud-first-banner">🏆 1ST PLACE!</div>
        <div class="announce-banner hidden" id="hud-announce">ROCKET START!</div>
        <div class="warning-banner hidden" id="hud-warning">WRONG WAY!</div>
        <div class="lap-split-toast hidden" id="hud-lap-toast">LAP 1 • 00:34.12</div>
      </div>

      <div class="hud-threat-banner hidden" id="hud-threat">⚠ SHELL INCOMING! ⚠</div>

      <div class="hud-top-right">
        <div class="hud-stat-group">
          <div class="hud-pill"><span class="pill-k">LAP</span><span class="pill-v" id="hud-lap">1/3</span></div>
          <div class="hud-pill"><span class="pill-k">TIME</span><span class="pill-v mono" id="hud-timer">00:00.00</span></div>
          <div class="hud-pill coin-pill" id="hud-coin-pill">
            <span class="pill-k">🪙</span>
            <span class="pill-v" id="hud-coins">0</span>
            <span class="coin-pop hidden" id="hud-coin-pop">+1</span>
          </div>
        </div>
        <div class="hud-btn-row">
          <button id="btn-hud-mute" class="hud-icon-btn" tabindex="-1" title="Mute / Unmute">🔊</button>
          <button id="btn-hud-pause" class="hud-icon-btn" tabindex="-1" title="Pause (Esc)">⏸</button>
        </div>
      </div>

      <div class="hud-bottom-left">
        <canvas id="hud-minimap" width="176" height="176"></canvas>
      </div>

      <div class="hud-controls-strip" id="hud-controls-strip">
        <span><kbd>WASD</kbd> Drive</span>
        <span><kbd>Space</kbd> Drift</span>
        <span><kbd>E</kbd> Item</span>
        <span><kbd>Q</kbd> Ult</span>
        <span id="hud-ctrl-swap" class="hidden"><kbd>Tab</kbd> Swap</span>
        <span><kbd>R</kbd> Rear</span>
      </div>

      <div class="hud-bottom-right">
        <div class="crisis-meter" id="hud-crisis-wrap">
          <div class="crisis-label" id="hud-crisis-label">CRISIS METER 0%</div>
          <div class="crisis-track"><div class="crisis-fill" id="hud-crisis-fill"></div></div>
        </div>
        <div class="drift-meter">
          <div class="drift-label" id="hud-drift-label">DRIFT BOOST</div>
          <div class="drift-track"><div class="drift-fill" id="hud-drift-fill"></div></div>
        </div>
        <div class="rank-speed-row">
          <div class="speedo-gauge" aria-label="Speedometer">
            <svg viewBox="0 0 116 74" class="speedo-svg">
              <path d="M 14 62 A 44 44 0 1 1 102 62" class="speedo-bg" />
              <path d="M 14 62 A 44 44 0 1 1 102 62" class="speedo-arc" id="hud-speed-arc" />
            </svg>
            <div class="speedo-readout">
              <span id="hud-speed">0</span>
              <small>MPH</small>
            </div>
          </div>
          <div class="rank-badge" id="hud-rank-card">
            <span class="rank-num" id="hud-rank-num">1</span><span class="rank-suf" id="hud-rank-suf">st</span>
          </div>
        </div>
      </div>

      <div class="touch-controls" id="hud-touch-controls">
        <div class="touch-left-pad">
          <button class="touch-btn touch-steer" id="touch-left" tabindex="-1" aria-label="Steer Left">◀</button>
          <button class="touch-btn touch-steer" id="touch-right" tabindex="-1" aria-label="Steer Right">▶</button>
        </div>
        <div class="touch-right-pad">
          <button class="touch-btn touch-ult" id="touch-ult" tabindex="-1" aria-label="Ultimate">ULT</button>
          <button class="touch-btn touch-swap hidden" id="touch-swap" tabindex="-1" aria-label="Swap Seat">SWAP</button>
          <button class="touch-btn touch-gas active" id="touch-autogas" tabindex="-1" aria-label="Auto Gas">AUTO<br/>GAS</button>
          <button class="touch-btn touch-item" id="touch-item" tabindex="-1" aria-label="Use Item">ITEM</button>
          <button class="touch-btn touch-drift" id="touch-drift" tabindex="-1" aria-label="Drift">DRIFT</button>
        </div>
      </div>

      <div class="pause-modal hidden" id="hud-pause-modal">
        <div class="pause-card">
          <h2>RACE PAUSED</h2>
          <p class="pause-tip">
            Pro Tips: Fill your <strong>Crisis Meter</strong> via drifts, tricks &amp; Sky Rings, then press <strong>Q</strong> to unleash your <strong>Midlife Crisis Ultimate</strong>! In Tandem mode, press <strong>Tab</strong> to swap drivers &amp; items mid-race. Hold <strong>S</strong> while gliding to soar into Sky Boost Rings!
          </p>
          <div class="pause-actions">
            <button id="btn-pause-resume" class="btn-primary" tabindex="-1">Resume Race</button>
            <button id="btn-pause-settings" class="btn-secondary" tabindex="-1">⚙ Settings</button>
            <button id="btn-pause-restart" class="btn-secondary" tabindex="-1">Restart Track</button>
            <button id="btn-pause-quit" class="btn-danger" tabindex="-1">Quit to Menu</button>
          </div>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.chyron = new BroadcastChyron(this.root);
    this.itemBoxEl = this.root.querySelector('#hud-item-box')!;
    this.itemIconEl = this.root.querySelector('#hud-item-icon')!;
    this.itemLabelEl = this.root.querySelector('#hud-item-label')!;
    this.itemUsesEl = this.root.querySelector('#hud-item-uses')!;
    this.secondaryBoxEl = this.root.querySelector('#hud-item-secondary')!;
    this.secondaryIconEl = this.root.querySelector('#hud-sec-icon')!;
    this.secondaryLabelEl = this.root.querySelector('#hud-sec-label')!;
    this.secondaryUsesEl = this.root.querySelector('#hud-sec-uses')!;
    this.coPilotAvatarEl = this.root.querySelector('#hud-copilot-avatar') as HTMLImageElement;
    this.chaosPillEl = this.root.querySelector('#hud-chaos-pill')!;
    this.mutationPillEl = this.root.querySelector('#hud-mutation-pill')!;
    this.crisisWrapEl = this.root.querySelector('#hud-crisis-wrap')!;
    this.crisisFillEl = this.root.querySelector('#hud-crisis-fill')!;
    this.crisisLabelEl = this.root.querySelector('#hud-crisis-label')!;
    this.countdownEl = this.root.querySelector('#hud-countdown')!;
    this.rocketHintEl = this.root.querySelector('#hud-rocket-hint')!;
    this.announceEl = this.root.querySelector('#hud-announce')!;
    this.firstBannerEl = this.root.querySelector('#hud-first-banner')!;
    this.warningEl = this.root.querySelector('#hud-warning')!;
    this.threatEl = this.root.querySelector('#hud-threat')!;
    this.speedLinesEl = this.root.querySelector('#hud-speedlines')!;
    this.lapEl = this.root.querySelector('#hud-lap')!;
    this.timerEl = this.root.querySelector('#hud-timer')!;
    this.coinsEl = this.root.querySelector('#hud-coins')!;
    this.coinPillEl = this.root.querySelector('#hud-coin-pill')!;
    this.coinPopEl = this.root.querySelector('#hud-coin-pop')!;
    this.lapToastEl = this.root.querySelector('#hud-lap-toast')!;
    this.rankNumEl = this.root.querySelector('#hud-rank-num')!;
    this.rankSuffixEl = this.root.querySelector('#hud-rank-suf')!;
    this.rankCardEl = this.root.querySelector('#hud-rank-card')!;
    this.speedEl = this.root.querySelector('#hud-speed')!;
    this.speedArcEl = this.root.querySelector('#hud-speed-arc') as unknown as SVGPathElement;
    this.driftBarFillEl = this.root.querySelector('#hud-drift-fill')!;
    this.driftLabelEl = this.root.querySelector('#hud-drift-label')!;
    this.minimapCanvas = this.root.querySelector('#hud-minimap') as HTMLCanvasElement;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.inkOverlayEl = this.root.querySelector('#hud-ink')!;
    this.flashOverlayEl = this.root.querySelector('#hud-flash')!;
    this.pauseOverlayEl = this.root.querySelector('#hud-pause-modal')!;
    this.muteBtnEl = this.root.querySelector('#btn-hud-mute') as HTMLButtonElement;
    this.trackBadgeEl = this.root.querySelector('#hud-track-badge')!;
    this.playerAvatarEl = this.root.querySelector('#hud-player-avatar') as HTMLImageElement;
    this.touchControlsEl = this.root.querySelector('#hud-touch-controls')!;
    this.touchSwapBtnEl = this.root.querySelector('#touch-swap')!;
    this.controlsStripEl = this.root.querySelector('#hud-controls-strip')!;

    const blurClick = (fn: () => void) => (e: Event) => {
      (e.currentTarget as HTMLElement | null)?.blur();
      fn();
    };
    this.root.querySelector('#btn-hud-pause')!.addEventListener('click', blurClick(callbacks.onTogglePause));
    this.root.querySelector('#btn-pause-resume')!.addEventListener('click', blurClick(callbacks.onTogglePause));
    this.root.querySelector('#btn-pause-settings')!.addEventListener(
      'click',
      blurClick(() => callbacks.onOpenSettings?.()),
    );
    this.root.querySelector('#btn-pause-restart')!.addEventListener('click', blurClick(callbacks.onRestartRace));
    this.root.querySelector('#btn-pause-quit')!.addEventListener('click', blurClick(callbacks.onQuitToMenu));
    this.muteBtnEl.addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement | null)?.blur();
      const muted = callbacks.onToggleMute();
      this.muteBtnEl.textContent = muted ? '🔇' : '🔊';
    });

    this.bindTouchControls();
    window.addEventListener('resize', () => {
      this.coinPillRectDirty = true;
    });
  }

  public postBroadcast(payload: BroadcastPayload) {
    const prio = payload.priority && payload.priority >= 3 ? 'alert' : payload.priority === 2 ? 'hype' : 'normal';
    this.chyron.post(payload.tag, payload.text, prio, payload.color ?? '#38bdf8');
  }

  public setVoiceAnnouncer(enabled: boolean) {
    this.chyron.setVoiceEnabled(enabled);
  }

  private bindTouchControls() {
    let leftDown = false;
    let rightDown = false;

    const enableTouchUI = () => {
      if (!this.touchControlsEl.classList.contains('touch-active')) {
        this.touchControlsEl.classList.add('touch-active');
        if (this.touchAutoGas) this.callbacks.onTouchInput?.({ accelerate: true });
      }
    };
    window.addEventListener('touchstart', enableTouchUI, { passive: true, once: true });

    const syncSteer = () => {
      const steer = (leftDown ? 1 : 0) + (rightDown ? -1 : 0);
      this.callbacks.onTouchInput?.({ steer });
    };

    const bindHold = (el: HTMLElement, onChange: (down: boolean) => void) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        enableTouchUI();
        el.setPointerCapture?.(e.pointerId);
        el.classList.add('pressed');
        onChange(true);
      });
      const release = (e: Event) => {
        e.preventDefault();
        el.classList.remove('pressed');
        onChange(false);
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
    };

    bindHold(this.root.querySelector('#touch-left')!, (down) => {
      leftDown = down;
      syncSteer();
    });
    bindHold(this.root.querySelector('#touch-right')!, (down) => {
      rightDown = down;
      syncSteer();
    });
    bindHold(this.root.querySelector('#touch-drift')!, (down) => {
      this.callbacks.onTouchInput?.({ drift: down });
    });
    bindHold(this.root.querySelector('#touch-item')!, (down) => {
      this.callbacks.onTouchInput?.({ itemHeld: down });
    });

    const ultBtn = this.root.querySelector('#touch-ult')!;
    ultBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      enableTouchUI();
      this.callbacks.onTouchInput?.({ ultimatePressed: true });
    });

    this.touchSwapBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      enableTouchUI();
      this.callbacks.onTouchInput?.({ swapSeatPressed: true });
    });

    const autoGasBtn = this.root.querySelector('#touch-autogas')!;
    autoGasBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      enableTouchUI();
      this.touchAutoGas = !this.touchAutoGas;
      autoGasBtn.classList.toggle('active', this.touchAutoGas);
      this.callbacks.onTouchInput?.({ accelerate: this.touchAutoGas });
    });
  }

  public show() {
    this.root.classList.remove('hidden');
    this.root.parentElement?.classList.add('race-hud-visible');
    this.lastCoins = 0;
    this.lastLap = 1;
    this.lastRank = 0;
    this.lastLapStartTime = 0;
    this.coinPopTimer = 0;
    this.lapToastTimer = 0;
    this.lastUpdateMs = 0;
    this.lastMinimapMs = 0;
    this.coinPillRectDirty = true;
    // Reset dirty-check caches so fresh race state paints immediately
    this.cachedTrackBadge = '';
    this.cachedLapText = '';
    this.cachedTimerText = '';
    this.cachedCoinsText = '';
    this.cachedMph = -1;
    this.cachedArcDash = -1;
    this.cachedArcStroke = '';
    this.cachedSpeedLines = false;
    this.cachedDriftWidth = '';
    this.cachedDriftTier = '';
    this.cachedDriftLabel = '';
    this.cachedCrisisWidth = '';
    this.cachedCrisisBg = '';
    this.cachedCrisisLabel = '';
    this.cachedItemLabel = '';
    this.cachedChaosKey = '';
    this.cachedMutKey = '';
    this.cachedRankKey = '';
    this.cachedRocketKey = '';
    this.cachedThreatKey = '';
    this.cachedWrongWay = false;
    this.cachedInkOpacity = -1;
    this.cachedFlashOpacity = -1;
    this.cachedHasCoPilot = null;
    this.coinPopEl.classList.add('hidden');
    this.lapToastEl.classList.add('hidden');
    if (this.touchControlsEl.classList.contains('touch-active') && this.touchAutoGas) {
      this.callbacks.onTouchInput?.({ accelerate: true });
    }
  }

  public hide() {
    this.root.classList.add('hidden');
    this.root.parentElement?.classList.remove('race-hud-visible');
    this.pauseOverlayEl.classList.add('hidden');
    this.chyron.clear();
    this.callbacks.onTouchInput?.({ steer: 0, accelerate: false, brake: false, drift: false, itemHeld: false });
  }

  public setPausedUI(paused: boolean) {
    this.pauseOverlayEl.classList.toggle('hidden', !paused);
  }

  public setMutedUI(muted: boolean) {
    this.muteBtnEl.textContent = muted ? '🔇' : '🔊';
  }

  public setForceTouchUI(active: boolean) {
    this.touchControlsEl.classList.toggle('touch-active', active);
    if (active && this.touchAutoGas) {
      this.callbacks.onTouchInput?.({ accelerate: true });
    } else if (!active) {
      this.callbacks.onTouchInput?.({ steer: 0, accelerate: false, brake: false, drift: false, itemHeld: false });
    }
  }

  private spawnCoinMagnetArc() {
    if (this.coinPillRectDirty) {
      const pillRect = this.coinPillEl.getBoundingClientRect();
      this.coinPillTargetX = pillRect.left + pillRect.width * 0.45;
      this.coinPillTargetY = pillRect.top + pillRect.height * 0.5;
      this.coinPillRectDirty = false;
    }
    const coin = document.createElement('div');
    coin.className = 'hud-coin-fly';
    coin.textContent = '🪙';
    const startX = window.innerWidth * 0.5;
    const startY = window.innerHeight * 0.66;
    const dx = this.coinPillTargetX - startX;
    const dy = this.coinPillTargetY - startY;
    coin.style.left = `${startX}px`;
    coin.style.top = `${startY}px`;
    coin.style.setProperty('--dx', `${Math.round(dx)}px`);
    coin.style.setProperty('--dy', `${Math.round(dy)}px`);
    this.root.appendChild(coin);
    window.setTimeout(() => coin.remove(), 520);
  }

  public update(snap: RaceSnapshot) {
    const nowMs = performance.now();
    const dt = this.lastUpdateMs > 0 ? Math.min(0.1, Math.max(0.001, (nowMs - this.lastUpdateMs) / 1000)) : 1 / 60;
    this.lastUpdateMs = nowMs;
    this.chyron.update(dt);

    const p = snap.player;
    const badgeText = snap.timeTrial
      ? `${snap.track.name} • TT${snap.hasGhost ? ' 👻' : ''}`
      : p.coPilot
        ? `${snap.track.name} • TANDEM`
        : snap.track.name;
    if (badgeText !== this.cachedTrackBadge) {
      this.cachedTrackBadge = badgeText;
      this.trackBadgeEl.textContent = badgeText;
    }
    if (this.playerAvatarEl.getAttribute('src') !== p.racer.portrait) {
      this.playerAvatarEl.src = p.racer.portrait;
    }

    // Double Dash Tandem Co-Pilot avatar & secondary reserve item slot!
    const hasCoPilot = Boolean(p.coPilot);
    if (hasCoPilot !== this.cachedHasCoPilot) {
      this.cachedHasCoPilot = hasCoPilot;
      this.coPilotAvatarEl.classList.toggle('hidden', !hasCoPilot);
      this.secondaryBoxEl.classList.toggle('hidden', !hasCoPilot);
      this.touchSwapBtnEl.classList.toggle('hidden', !hasCoPilot);
    }
    const glyphStyle = snap.gamepadGlyphStyle ?? 'xbox';
    const glyphs = getGlyphLabels(glyphStyle);
    const ctrlKey = `${snap.gamepadConnected ? glyphStyle : 'kb'}:${hasCoPilot ? 1 : 0}`;
    if (ctrlKey !== this.cachedCtrlKey) {
      this.cachedCtrlKey = ctrlKey;
      if (snap.gamepadConnected) {
        this.secondaryLabelEl.textContent = `SWAP [${glyphs.swap}]`;
        this.controlsStripEl.innerHTML =
          `<span><kbd>${glyphs.gas}</kbd> Gas</span>` +
          `<span><kbd>${glyphs.drift}</kbd> Drift</span>` +
          `<span><kbd>${glyphs.item}</kbd> Item</span>` +
          `<span><kbd>${glyphs.ult}</kbd> Ult</span>` +
          (hasCoPilot ? `<span><kbd>${glyphs.swap}</kbd> Swap</span>` : '') +
          `<span><kbd>${glyphs.pause}</kbd> Pause</span>`;
      } else {
        this.secondaryLabelEl.textContent = 'SWAP [TAB]';
        this.controlsStripEl.innerHTML =
          `<span><kbd>WASD</kbd> Drive</span>` +
          `<span><kbd>Space</kbd> Drift</span>` +
          `<span><kbd>E</kbd> Item</span>` +
          `<span><kbd>Q</kbd> Ult</span>` +
          (hasCoPilot ? `<span><kbd>Tab</kbd> Swap</span>` : '') +
          `<span><kbd>R</kbd> Rear</span>`;
      }
    }
    if (p.coPilot) {
      if (this.coPilotAvatarEl.getAttribute('src') !== p.coPilot.portrait) {
        this.coPilotAvatarEl.src = p.coPilot.portrait;
      }
      if (p.secondaryItem) {
        const secMeta = ITEM_META[p.secondaryItem.type];
        const secKey = `sec:${p.secondaryItem.type}:${p.secondaryItem.uses}`;
        if (this.lastSecondaryRenderKey !== secKey) {
          this.lastSecondaryRenderKey = secKey;
          this.secondaryIconEl.innerHTML = secMeta.svg;
          this.secondaryBoxEl.classList.add('ready');
          if (p.secondaryItem.uses > 1) {
            this.secondaryUsesEl.textContent = `×${p.secondaryItem.uses}`;
            this.secondaryUsesEl.classList.remove('hidden');
          } else {
            this.secondaryUsesEl.classList.add('hidden');
          }
        }
      } else if (this.lastSecondaryRenderKey !== 'empty') {
        this.lastSecondaryRenderKey = 'empty';
        this.secondaryIconEl.innerHTML = '';
        this.secondaryBoxEl.classList.remove('ready');
        this.secondaryUsesEl.classList.add('hidden');
      }
    }

    // Chaos Cup Live Mutator Pill
    if (snap.chaosState.enabled && snap.chaosState.current) {
      const m = snap.chaosState.current;
      const spinning = snap.chaosState.spinTimer > 0;
      const chaosKey = `${m.id}:${spinning ? 1 : 0}`;
      if (chaosKey !== this.cachedChaosKey) {
        this.cachedChaosKey = chaosKey;
        this.chaosPillEl.textContent = `${m.icon} ${m.name} — ${m.shortDesc}`;
        this.chaosPillEl.style.setProperty('--pill-accent', m.color);
        this.chaosPillEl.classList.remove('hidden');
        this.chaosPillEl.classList.toggle('spinning', spinning);
      }
    } else if (this.cachedChaosKey !== 'off') {
      this.cachedChaosKey = 'off';
      this.chaosPillEl.classList.add('hidden');
    }

    // Final-Lap World Mutation Pill
    if (snap.mutationActive) {
      const mutKey = `${snap.mutationTitle}:${snap.mutationColor}`;
      if (mutKey !== this.cachedMutKey) {
        this.cachedMutKey = mutKey;
        this.mutationPillEl.textContent = `⚡ ${snap.mutationTitle}`;
        this.mutationPillEl.style.setProperty('--pill-accent', snap.mutationColor);
        this.mutationPillEl.classList.remove('hidden');
      }
    } else if (this.cachedMutKey !== 'off') {
      this.cachedMutKey = 'off';
      this.mutationPillEl.classList.add('hidden');
    }

    // Midlife Crisis Ultimate Meter (hidden in Time Trials)
    if (snap.allowUltimates) {
      this.crisisWrapEl.classList.remove('hidden');
      const ultMeta = getUltimateMeta(p.ultimateTimer > 0 ? p.ultimateRacerId : p.racer.id);
      if (p.ultimateTimer > 0) {
        const pct = Math.max(0, Math.min(100, Math.round((p.ultimateTimer / ultMeta.duration) * 100)));
        const wStr = `${pct}%`;
        const lbl = `${ultMeta.icon} ${ultMeta.name} (${p.ultimateTimer.toFixed(1)}s)`;
        if (wStr !== this.cachedCrisisWidth) {
          this.cachedCrisisWidth = wStr;
          this.crisisFillEl.style.width = wStr;
        }
        if (ultMeta.color !== this.cachedCrisisBg) {
          this.cachedCrisisBg = ultMeta.color;
          this.crisisFillEl.style.background = ultMeta.color;
        }
        if (lbl !== this.cachedCrisisLabel) {
          this.cachedCrisisLabel = lbl;
          this.crisisLabelEl.textContent = lbl;
        }
        this.crisisWrapEl.classList.add('active');
        this.crisisWrapEl.classList.remove('ready');
      } else {
        const pct = Math.round(p.crisisMeter);
        const wStr = `${pct}%`;
        const bgStr = pct >= 100 ? ultMeta.color : '';
        const ultKey = snap.gamepadConnected ? glyphs.ult : 'Q';
        const lbl = pct >= 100 ? `⚡ [${ultKey}] ${ultMeta.icon} ${ultMeta.name}` : `CRISIS METER ${pct}%`;
        if (wStr !== this.cachedCrisisWidth) {
          this.cachedCrisisWidth = wStr;
          this.crisisFillEl.style.width = wStr;
        }
        if (bgStr !== this.cachedCrisisBg) {
          this.cachedCrisisBg = bgStr;
          this.crisisFillEl.style.background = bgStr;
        }
        if (lbl !== this.cachedCrisisLabel) {
          this.cachedCrisisLabel = lbl;
          this.crisisLabelEl.textContent = lbl;
        }
        this.crisisWrapEl.classList.remove('active');
        this.crisisWrapEl.classList.toggle('ready', pct >= 100);
      }
    } else {
      this.crisisWrapEl.classList.add('hidden');
    }

    // Lap, Timer, Coins + juicy +1 COIN magnet arc and Lap-Split popups!
    const displayLap = Math.min(p.lap, snap.track.laps);
    const lapText = `${displayLap}/${snap.track.laps}`;
    if (lapText !== this.cachedLapText) {
      this.cachedLapText = lapText;
      this.lapEl.textContent = lapText;
    }
    const timerText = formatTime(snap.phase === 'COUNTDOWN' ? 0 : snap.raceTime);
    if (timerText !== this.cachedTimerText) {
      this.cachedTimerText = timerText;
      this.timerEl.textContent = timerText;
    }
    const coinsText = `${p.coins}/10`;
    if (coinsText !== this.cachedCoinsText) {
      this.cachedCoinsText = coinsText;
      this.coinsEl.textContent = coinsText;
    }

    if (p.coins > this.lastCoins && snap.phase === 'RACING') {
      this.coinPopTimer = 0.85;
      this.coinPopEl.classList.remove('hidden', 'pop-anim');
      void this.coinPopEl.offsetWidth;
      this.coinPopEl.classList.add('pop-anim');
      this.spawnCoinMagnetArc();
    }
    this.lastCoins = p.coins;
    if (this.coinPopTimer > 0) {
      this.coinPopTimer -= dt;
      if (this.coinPopTimer <= 0) this.coinPopEl.classList.add('hidden');
    }

    if (p.lap > this.lastLap && snap.phase === 'RACING') {
      const splitSec = Math.max(0.1, snap.raceTime - this.lastLapStartTime);
      this.lastLapStartTime = snap.raceTime;
      this.lapToastEl.textContent = `LAP ${this.lastLap} SPLIT • ${formatTime(splitSec)}`;
      this.lapToastEl.classList.remove('hidden', 'pop-anim');
      void this.lapToastEl.offsetWidth;
      this.lapToastEl.classList.add('pop-anim');
      this.lapToastTimer = 2.6;
    }
    this.lastLap = p.lap;
    if (this.lapToastTimer > 0) {
      this.lapToastTimer -= dt;
      if (this.lapToastTimer <= 0) this.lapToastEl.classList.add('hidden');
    }

    // Big animated "1ST PLACE!" overtake banner!
    if (snap.firstPlaceBurst) {
      if (!this.lastFirstBurst) {
        this.firstBannerEl.classList.remove('hidden', 'first-pop');
        void this.firstBannerEl.offsetWidth;
        this.firstBannerEl.classList.add('first-pop');
      }
    } else if (this.lastFirstBurst) {
      this.firstBannerEl.classList.add('hidden');
    }
    this.lastFirstBurst = snap.firstPlaceBurst;

    // Rank badge with pop animation on rank change (hide rank in Time Trials)
    if (snap.timeTrial) {
      if (this.cachedRankKey !== 'TT') {
        this.cachedRankKey = 'TT';
        this.rankNumEl.textContent = 'TT';
        this.rankSuffixEl.textContent = '';
        this.rankCardEl.dataset.rank = '1';
      }
    } else {
      if (this.lastRank !== 0 && p.rank !== this.lastRank && snap.phase === 'RACING') {
        this.rankCardEl.classList.remove('rank-pop');
        void this.rankCardEl.offsetWidth;
        this.rankCardEl.classList.add('rank-pop');
      }
      this.lastRank = p.rank;
      const rankKey = String(p.rank);
      if (rankKey !== this.cachedRankKey) {
        this.cachedRankKey = rankKey;
        this.rankNumEl.textContent = rankKey;
        this.rankSuffixEl.textContent = ordinalSuffix(p.rank);
        this.rankCardEl.dataset.rank = String(p.rank <= 3 ? p.rank : 'other');
      }
    }

    // Curved SVG Speedometer / RPM Arc (total path length ~184px)
    const mph = Math.round(Math.abs(p.speed) * 1.45);
    if (mph !== this.cachedMph) {
      this.cachedMph = mph;
      this.speedEl.textContent = String(mph);
    }
    const boosting = p.boostTimer > 0 || p.starTimer > 0 || p.bulletTimer > 0 || p.ultimateTimer > 0;
    const rpmFrac = Math.min(1, Math.abs(p.speed) / Math.max(35, p.tuning.maxSpeed * 1.22));
    const arcLen = 184;
    const arcDash = Math.round(arcLen * (1 - rpmFrac));
    if (arcDash !== this.cachedArcDash) {
      this.cachedArcDash = arcDash;
      this.speedArcEl.style.strokeDashoffset = String(arcDash);
    }
    const arcStroke = boosting ? '#f97316' : rpmFrac > 0.82 ? '#facc15' : '#38bdf8';
    if (arcStroke !== this.cachedArcStroke) {
      this.cachedArcStroke = arcStroke;
      this.speedArcEl.style.stroke = arcStroke;
    }

    // Dynamic boost/slipstream/glider speed lines around edges
    const speedLinesActive = boosting || p.isDrafting || p.isGliding;
    if (speedLinesActive !== this.cachedSpeedLines) {
      this.cachedSpeedLines = speedLinesActive;
      this.speedLinesEl.classList.toggle('active', speedLinesActive);
    }

    // Drift charge bar / Slipstream / Hang-Glider indicator!
    let dWidth = '0%';
    let dTier = '0';
    let dLabel = 'DRIFT / DRAFT';
    if (p.isGliding) {
      dWidth = '100%';
      dTier = '1';
      dLabel = '✈️ GLIDING • HOLD [S] CLIMB';
    } else if (p.driftDir !== 0 || p.driftCharge > 0) {
      const chargeFrac = Math.min(1, p.driftCharge / 2.75);
      dWidth = `${Math.round(chargeFrac * 100)}%`;
      dTier = String(p.driftTier);
      dLabel =
        p.driftTier === 3
          ? 'ULTRA MINI-TURBO!'
          : p.driftTier === 2
            ? 'SUPER MINI-TURBO!'
            : p.driftTier === 1
              ? 'MINI-TURBO READY'
              : 'DRIFTING...';
    } else if (p.isDrafting || p.slipstreamCharge > 0.05) {
      const draftFrac = Math.min(1, p.slipstreamCharge / 1.35);
      dWidth = `${Math.round(draftFrac * 100)}%`;
      dTier = '1';
      dLabel = 'SLIPSTREAMING...';
    }
    if (dWidth !== this.cachedDriftWidth) {
      this.cachedDriftWidth = dWidth;
      this.driftBarFillEl.style.width = dWidth;
    }
    if (dTier !== this.cachedDriftTier) {
      this.cachedDriftTier = dTier;
      this.driftBarFillEl.dataset.tier = dTier;
    }
    if (dLabel !== this.cachedDriftLabel) {
      this.cachedDriftLabel = dLabel;
      this.driftLabelEl.textContent = dLabel;
    }

    // Item Box Roulette with crisp Mario Kart SVGs!
    if (p.rouletteTimer > 0) {
      this.rouletteTick++;
      const cycleItem = ALL_ITEMS[Math.floor(this.rouletteTick / 4) % ALL_ITEMS.length];
      const renderKey = `roll:${cycleItem}`;
      if (this.lastItemRenderKey !== renderKey) {
        this.lastItemRenderKey = renderKey;
        this.itemIconEl.innerHTML = ITEM_META[cycleItem].svg;
      }
      if (this.cachedItemLabel !== 'ROLLING...') {
        this.cachedItemLabel = 'ROLLING...';
        this.itemLabelEl.textContent = 'ROLLING...';
      }
      this.itemUsesEl.classList.add('hidden');
      this.itemBoxEl.classList.add('rolling');
      this.itemBoxEl.classList.remove('ready', 'shielding');
    } else if (p.heldItem) {
      const meta = ITEM_META[p.heldItem.type];
      const renderKey = `held:${p.heldItem.type}:${p.heldItem.uses}`;
      if (this.lastItemRenderKey !== renderKey) {
        this.lastItemRenderKey = renderKey;
        this.itemIconEl.innerHTML = meta.svg;
        if (p.heldItem.uses > 1) {
          this.itemUsesEl.textContent = `×${p.heldItem.uses}`;
          this.itemUsesEl.classList.remove('hidden');
        } else {
          this.itemUsesEl.classList.add('hidden');
        }
      }
      const itemKey = snap.gamepadConnected ? glyphs.item : 'E';
      const lbl =
        p.goldenMushroomTimer > 0
          ? `MASH [${itemKey}] ${p.goldenMushroomTimer.toFixed(1)}s`
          : p.isTrailing
            ? '🛡 SHIELDING'
            : meta.canTrail
              ? `${meta.shortName} (HOLD)`
              : `${meta.shortName} [${itemKey}]`;
      if (lbl !== this.cachedItemLabel) {
        this.cachedItemLabel = lbl;
        this.itemLabelEl.textContent = lbl;
      }
      this.itemBoxEl.classList.remove('rolling');
      this.itemBoxEl.classList.add('ready');
      this.itemBoxEl.classList.toggle('shielding', p.isTrailing);
    } else {
      if (this.lastItemRenderKey !== 'empty') {
        this.lastItemRenderKey = 'empty';
        this.itemIconEl.innerHTML = '';
        this.itemUsesEl.classList.add('hidden');
        this.itemBoxEl.classList.remove('rolling', 'ready', 'shielding');
      }
      if (this.cachedItemLabel !== 'NO ITEM') {
        this.cachedItemLabel = 'NO ITEM';
        this.itemLabelEl.textContent = 'NO ITEM';
      }
    }

    // Countdown with bounce-pop per step + Rocket Start coaching badge!
    if (snap.countdownText) {
      if (snap.countdownText !== this.lastCountdownShown) {
        this.lastCountdownShown = snap.countdownText;
        this.countdownEl.textContent = snap.countdownText;
        this.countdownEl.classList.remove('hidden', 'cd-pop');
        void this.countdownEl.offsetWidth;
        this.countdownEl.classList.add('cd-pop');
      }
    } else if (this.lastCountdownShown !== '') {
      this.lastCountdownShown = '';
      this.countdownEl.classList.add('hidden');
    }

    if (snap.rocketStartState !== this.cachedRocketKey) {
      this.cachedRocketKey = snap.rocketStartState;
      if (snap.rocketStartState !== 'none') {
        this.rocketHintEl.dataset.state = snap.rocketStartState;
        this.rocketHintEl.textContent =
          snap.rocketStartState === 'early'
            ? '⚠ TOO EARLY — EASE OFF GAS!'
            : snap.rocketStartState === 'ready'
              ? '🔥 HOLD GAS NOW FOR ROCKET START!'
              : 'HOLD GAS ON 2 FOR ROCKET START!';
        this.rocketHintEl.classList.remove('hidden');
      } else {
        this.rocketHintEl.classList.add('hidden');
      }
    }

    // Punchy animated announcement banner whenever message updates
    if (snap.announcement) {
      if (snap.announcement !== this.lastAnnounceShown) {
        this.lastAnnounceShown = snap.announcement;
        this.announceEl.textContent = snap.announcement;
        this.announceEl.classList.remove('hidden', 'ann-pop');
        void this.announceEl.offsetWidth;
        this.announceEl.classList.add('ann-pop');
      }
    } else if (this.lastAnnounceShown !== '') {
      this.lastAnnounceShown = '';
      this.announceEl.classList.add('hidden');
    }

    if (p.wrongWay !== this.cachedWrongWay) {
      this.cachedWrongWay = p.wrongWay;
      if (p.wrongWay) {
        this.warningEl.textContent = '⚠ WRONG WAY! ⚠';
        this.warningEl.classList.remove('hidden');
      } else {
        this.warningEl.classList.add('hidden');
      }
    }

    // Mario Kart Bottom-Center Incoming Red / Blue Shell Threat Indicator!
    const threatKey = snap.incomingThreat ?? 'none';
    if (threatKey !== this.cachedThreatKey) {
      this.cachedThreatKey = threatKey;
      if (snap.incomingThreat === 'blue') {
        this.threatEl.textContent = '💠 SPINY BLUE SHELL INCOMING! 💠';
        this.threatEl.dataset.threat = 'blue';
        this.threatEl.classList.remove('hidden');
      } else if (snap.incomingThreat === 'red') {
        this.threatEl.textContent = '🔴 RED SHELL BEHIND YOU! 🔴';
        this.threatEl.dataset.threat = 'red';
        this.threatEl.classList.remove('hidden');
      } else {
        this.threatEl.classList.add('hidden');
      }
    }

    // Blooper Ink + Lightning / Photo-Finish Shutter Flash
    const inkOpacity = Math.round(Math.min(1, p.blooperTimer / 1.5) * 100) / 100;
    if (inkOpacity !== this.cachedInkOpacity) {
      this.cachedInkOpacity = inkOpacity;
      this.inkOverlayEl.style.opacity = String(inkOpacity);
    }
    const flashOpacity = Math.round(Math.max(snap.lightningFlash, snap.photoFinishFlash) * 100) / 100;
    if (flashOpacity !== this.cachedFlashOpacity) {
      this.cachedFlashOpacity = flashOpacity;
      this.flashOverlayEl.style.opacity = String(flashOpacity);
    }

    // Throttle minimap redraw to ~30Hz (33ms) while using cached offscreen track outline!
    if (snap.spline !== this.lastSpline || nowMs - this.lastMinimapMs >= 33) {
      this.lastMinimapMs = nowMs;
      this.drawMinimap(snap);
    }
  }

  private bakeMinimapBase(snap: RaceSnapshot) {
    const spline = snap.spline;
    this.lastSpline = spline;
    const w = this.minimapBaseCanvas.width;
    const h = this.minimapBaseCanvas.height;
    const bctx = this.minimapBaseCtx;
    bctx.clearRect(0, 0, w, h);

    const b = spline.bounds;
    const spanX = Math.max(1, b.maxX - b.minX);
    const spanZ = Math.max(1, b.maxZ - b.minZ);
    const pad = 16;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offX = (w - spanX * scale) * 0.5;
    const offZ = (h - spanZ * scale) * 0.5;

    this.minimapScale = scale;
    this.minimapOffX = offX;
    this.minimapOffZ = offZ;
    this.minimapMinX = b.minX;
    this.minimapMinZ = b.minZ;

    const mapX = (x: number) => offX + (x - b.minX) * scale;
    const mapY = (z: number) => offZ + (z - b.minZ) * scale;

    bctx.beginPath();
    for (let i = 0; i < spline.frames.length; i += 4) {
      const f = spline.frames[i];
      const px = mapX(f.position.x);
      const py = mapY(f.position.z);
      if (i === 0) bctx.moveTo(px, py);
      else bctx.lineTo(px, py);
    }
    bctx.closePath();
    bctx.lineWidth = 10;
    bctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    bctx.stroke();

    bctx.lineWidth = 6;
    bctx.strokeStyle =
      snap.track.id === 'rainbow_road'
        ? '#f472b6'
        : snap.track.id === 'bowsers_castle'
          ? '#f97316'
          : snap.track.id === 'hoa_cul_de_sac'
            ? '#86efac'
            : snap.track.id === 'mega_mart'
              ? '#fde047'
              : '#f8fafc';
    bctx.stroke();

    const sf = spline.frames[0];
    bctx.fillStyle = '#facc15';
    bctx.fillRect(mapX(sf.position.x) - 4, mapY(sf.position.z) - 4, 8, 8);
  }

  private drawMinimap(snap: RaceSnapshot) {
    if (snap.spline !== this.lastSpline) {
      this.bakeMinimapBase(snap);
    }

    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.minimapBaseCanvas, 0, 0);

    const scale = this.minimapScale;
    const offX = this.minimapOffX;
    const offZ = this.minimapOffZ;
    const minX = this.minimapMinX;
    const minZ = this.minimapMinZ;
    const mapX = (x: number) => offX + (x - minX) * scale;
    const mapY = (z: number) => offZ + (z - minZ) * scale;

    // Pulsing hazard pips for HOA Cul-de-Sac mowers + Final-Lap Mutation patrolling vehicles!
    if (snap.mowerPositions.length > 0) {
      const pulse = 3.2 + Math.sin(snap.raceTime * 8) * 0.8;
      for (const mp of snap.mowerPositions) {
        ctx.beginPath();
        ctx.arc(mapX(mp.x), mapY(mp.z), pulse, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();
      }
    }
    if (snap.mutationVehiclePositions.length > 0) {
      for (const vp of snap.mutationVehiclePositions) {
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.fillRect(mapX(vp.x) - 4.5, mapY(vp.z) - 4.5, 9, 9);
        ctx.strokeRect(mapX(vp.x) - 4.5, mapY(vp.z) - 4.5, 9, 9);
      }
    }

    // Time Trial Ghost hologram dot!
    if (snap.ghostPos) {
      ctx.beginPath();
      ctx.arc(mapX(snap.ghostPos.x), mapY(snap.ghostPos.z), 4.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    for (const k of snap.karts) {
      if (k.isPlayer) continue;
      ctx.beginPath();
      ctx.arc(mapX(k.position.x), mapY(k.position.z), 4.2, 0, Math.PI * 2);
      ctx.fillStyle = k.racer.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    // Crisp directional chevron arrow for the player kart!
    const pk = snap.player;
    const px = mapX(pk.position.x);
    const py = mapY(pk.position.z);
    const ang = Math.atan2(Math.cos(pk.heading), Math.sin(pk.heading));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(8.2, 0);
    ctx.lineTo(-5.6, -5.2);
    ctx.lineTo(-2.8, 0);
    ctx.lineTo(-5.6, 5.2);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    ctx.restore();
  }
}
