import { RaceSnapshot } from '../core/GameEngine';
import { ALL_ITEMS, ITEM_META } from '../data/items';
import { TrackSpline } from '../track/TrackSpline';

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
}

export class HUD {
  private readonly root: HTMLElement;
  private readonly itemBoxEl: HTMLElement;
  private readonly itemIconEl: HTMLElement;
  private readonly itemLabelEl: HTMLElement;
  private readonly itemUsesEl: HTMLElement;
  private readonly countdownEl: HTMLElement;
  private readonly announceEl: HTMLElement;
  private readonly warningEl: HTMLElement;
  private readonly threatEl: HTMLElement;
  private readonly speedLinesEl: HTMLElement;
  private readonly lapEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly coinsEl: HTMLElement;
  private readonly rankNumEl: HTMLElement;
  private readonly rankSuffixEl: HTMLElement;
  private readonly rankCardEl: HTMLElement;
  private readonly speedEl: HTMLElement;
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

  private lastSpline: TrackSpline | null = null;
  private lastItemRenderKey = '';
  private rouletteTick = 0;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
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
        <div class="item-slot" id="hud-item-box">
          <div class="item-slot-inner">
            <span class="item-icon" id="hud-item-icon"></span>
            <span class="item-uses hidden" id="hud-item-uses">×3</span>
          </div>
          <div class="item-caption" id="hud-item-label">ITEM [E]</div>
        </div>
        <div class="player-pill">
          <img id="hud-player-avatar" src="" alt="Racer" />
          <span id="hud-track-badge">Mario Circuit</span>
        </div>
      </div>

      <div class="hud-center-banners">
        <div class="countdown-banner hidden" id="hud-countdown">3</div>
        <div class="announce-banner hidden" id="hud-announce">ROCKET START!</div>
        <div class="warning-banner hidden" id="hud-warning">WRONG WAY!</div>
      </div>

      <div class="hud-threat-banner hidden" id="hud-threat">⚠ SHELL INCOMING! ⚠</div>

      <div class="hud-top-right">
        <div class="hud-stat-group">
          <div class="hud-pill"><span class="pill-k">LAP</span><span class="pill-v" id="hud-lap">1/3</span></div>
          <div class="hud-pill"><span class="pill-k">TIME</span><span class="pill-v mono" id="hud-timer">00:00.00</span></div>
          <div class="hud-pill coin-pill"><span class="pill-k">🪙</span><span class="pill-v" id="hud-coins">0</span></div>
        </div>
        <div class="hud-btn-row">
          <button id="btn-hud-mute" class="hud-icon-btn" title="Mute / Unmute">🔊</button>
          <button id="btn-hud-pause" class="hud-icon-btn" title="Pause (Esc)">⏸</button>
        </div>
      </div>

      <div class="hud-bottom-left">
        <canvas id="hud-minimap" width="176" height="176"></canvas>
      </div>

      <div class="hud-controls-strip">
        <span><kbd>WASD</kbd> / <kbd>Arrows</kbd> Drive</span>
        <span><kbd>Space</kbd> Drift &amp; Ramp Trick</span>
        <span><kbd>E</kbd> / <kbd>Shift</kbd> Item (Hold = Shield)</span>
        <span><kbd>S</kbd>+<kbd>E</kbd> Throw Back</span>
        <span><kbd>R</kbd> Rear View</span>
      </div>

      <div class="hud-bottom-right">
        <div class="drift-meter">
          <div class="drift-label" id="hud-drift-label">DRIFT BOOST</div>
          <div class="drift-track"><div class="drift-fill" id="hud-drift-fill"></div></div>
        </div>
        <div class="rank-speed-row">
          <div class="speed-badge"><span id="hud-speed">0</span><small>MPH</small></div>
          <div class="rank-badge" id="hud-rank-card">
            <span class="rank-num" id="hud-rank-num">1</span><span class="rank-suf" id="hud-rank-suf">st</span>
          </div>
        </div>
      </div>

      <div class="pause-modal hidden" id="hud-pause-modal">
        <div class="pause-card">
          <h2>RACE PAUSED</h2>
          <p class="pause-tip">
            Pro Tips: Hold <strong>Space</strong> to drift (Blue → Orange → Purple Ultra Mini-Turbo), tap <strong>Space</strong> on jump ramps for a <strong>Trick Boost</strong>, and hold <strong>E</strong> to trail a Shell or Banana behind you as a shield!
          </p>
          <div class="pause-actions">
            <button id="btn-pause-resume" class="btn-primary">Resume Race</button>
            <button id="btn-pause-restart" class="btn-secondary">Restart Track</button>
            <button id="btn-pause-quit" class="btn-danger">Quit to Menu</button>
          </div>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.itemBoxEl = this.root.querySelector('#hud-item-box')!;
    this.itemIconEl = this.root.querySelector('#hud-item-icon')!;
    this.itemLabelEl = this.root.querySelector('#hud-item-label')!;
    this.itemUsesEl = this.root.querySelector('#hud-item-uses')!;
    this.countdownEl = this.root.querySelector('#hud-countdown')!;
    this.announceEl = this.root.querySelector('#hud-announce')!;
    this.warningEl = this.root.querySelector('#hud-warning')!;
    this.threatEl = this.root.querySelector('#hud-threat')!;
    this.speedLinesEl = this.root.querySelector('#hud-speedlines')!;
    this.lapEl = this.root.querySelector('#hud-lap')!;
    this.timerEl = this.root.querySelector('#hud-timer')!;
    this.coinsEl = this.root.querySelector('#hud-coins')!;
    this.rankNumEl = this.root.querySelector('#hud-rank-num')!;
    this.rankSuffixEl = this.root.querySelector('#hud-rank-suf')!;
    this.rankCardEl = this.root.querySelector('#hud-rank-card')!;
    this.speedEl = this.root.querySelector('#hud-speed')!;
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

    const blurClick = (fn: () => void) => (e: Event) => {
      (e.currentTarget as HTMLElement | null)?.blur();
      fn();
    };
    this.root.querySelector('#btn-hud-pause')!.addEventListener('click', blurClick(callbacks.onTogglePause));
    this.root.querySelector('#btn-pause-resume')!.addEventListener('click', blurClick(callbacks.onTogglePause));
    this.root.querySelector('#btn-pause-restart')!.addEventListener('click', blurClick(callbacks.onRestartRace));
    this.root.querySelector('#btn-pause-quit')!.addEventListener('click', blurClick(callbacks.onQuitToMenu));
    this.muteBtnEl.addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement | null)?.blur();
      const muted = callbacks.onToggleMute();
      this.muteBtnEl.textContent = muted ? '🔇' : '🔊';
    });
  }

  public show() {
    this.root.classList.remove('hidden');
  }

  public hide() {
    this.root.classList.add('hidden');
    this.pauseOverlayEl.classList.add('hidden');
  }

  public setPausedUI(paused: boolean) {
    this.pauseOverlayEl.classList.toggle('hidden', !paused);
  }

  public update(snap: RaceSnapshot) {
    const p = snap.player;
    this.trackBadgeEl.textContent = snap.timeTrial ? `${snap.track.name} • TT` : snap.track.name;
    if (this.playerAvatarEl.getAttribute('src') !== p.racer.portrait) {
      this.playerAvatarEl.src = p.racer.portrait;
    }

    // Lap, Timer, Coins
    const displayLap = Math.min(p.lap, snap.track.laps);
    this.lapEl.textContent = `${displayLap}/${snap.track.laps}`;
    this.timerEl.textContent = formatTime(snap.phase === 'COUNTDOWN' ? 0 : snap.raceTime);
    this.coinsEl.textContent = `${p.coins}/10`;

    // Rank badge (hide rank in Time Trials)
    if (snap.timeTrial) {
      this.rankNumEl.textContent = 'TT';
      this.rankSuffixEl.textContent = '';
      this.rankCardEl.dataset.rank = '1';
    } else {
      this.rankNumEl.textContent = String(p.rank);
      this.rankSuffixEl.textContent = ordinalSuffix(p.rank);
      this.rankCardEl.dataset.rank = String(p.rank <= 3 ? p.rank : 'other');
    }

    // Speedometer
    const mph = Math.round(Math.abs(p.speed) * 1.45);
    this.speedEl.textContent = String(mph);

    // Dynamic boost/slipstream speed lines around edges
    const boosting = p.boostTimer > 0 || p.starTimer > 0 || p.bulletTimer > 0;
    this.speedLinesEl.classList.toggle('active', boosting || p.isDrafting);

    // Drift charge bar (or Slipstream meter when drafting!)
    if (p.driftDir !== 0 || p.driftCharge > 0) {
      const chargeFrac = Math.min(1, p.driftCharge / 2.75);
      this.driftBarFillEl.style.width = `${Math.round(chargeFrac * 100)}%`;
      this.driftBarFillEl.dataset.tier = String(p.driftTier);
      this.driftLabelEl.textContent =
        p.driftTier === 3
          ? 'ULTRA MINI-TURBO!'
          : p.driftTier === 2
            ? 'SUPER MINI-TURBO!'
            : p.driftTier === 1
              ? 'MINI-TURBO READY'
              : 'DRIFTING...';
    } else if (p.isDrafting || p.slipstreamCharge > 0.05) {
      const draftFrac = Math.min(1, p.slipstreamCharge / 1.35);
      this.driftBarFillEl.style.width = `${Math.round(draftFrac * 100)}%`;
      this.driftBarFillEl.dataset.tier = '1';
      this.driftLabelEl.textContent = 'SLIPSTREAMING...';
    } else {
      this.driftBarFillEl.style.width = '0%';
      this.driftBarFillEl.dataset.tier = '0';
      this.driftLabelEl.textContent = 'DRIFT / DRAFT';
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
      this.itemLabelEl.textContent = 'ROLLING...';
      this.itemUsesEl.classList.add('hidden');
      this.itemBoxEl.classList.add('rolling');
      this.itemBoxEl.classList.remove('ready', 'shielding');
    } else if (p.heldItem) {
      const meta = ITEM_META[p.heldItem.type];
      const renderKey = `held:${p.heldItem.type}`;
      if (this.lastItemRenderKey !== renderKey) {
        this.lastItemRenderKey = renderKey;
        this.itemIconEl.innerHTML = meta.svg;
      }
      if (p.goldenMushroomTimer > 0) {
        this.itemLabelEl.textContent = `MASH [E] ${p.goldenMushroomTimer.toFixed(1)}s`;
      } else if (p.isTrailing) {
        this.itemLabelEl.textContent = '🛡 SHIELDING';
      } else if (meta.canTrail) {
        this.itemLabelEl.textContent = `${meta.shortName} (HOLD)`;
      } else {
        this.itemLabelEl.textContent = `${meta.shortName} [E]`;
      }
      this.itemBoxEl.classList.remove('rolling');
      this.itemBoxEl.classList.add('ready');
      this.itemBoxEl.classList.toggle('shielding', p.isTrailing);
      if (p.heldItem.uses > 1) {
        this.itemUsesEl.textContent = `×${p.heldItem.uses}`;
        this.itemUsesEl.classList.remove('hidden');
      } else {
        this.itemUsesEl.classList.add('hidden');
      }
    } else {
      if (this.lastItemRenderKey !== 'empty') {
        this.lastItemRenderKey = 'empty';
        this.itemIconEl.innerHTML = '';
      }
      this.itemLabelEl.textContent = 'NO ITEM';
      this.itemUsesEl.classList.add('hidden');
      this.itemBoxEl.classList.remove('rolling', 'ready', 'shielding');
    }

    // Countdown & Announcements
    if (snap.countdownText) {
      this.countdownEl.textContent = snap.countdownText;
      this.countdownEl.classList.remove('hidden');
    } else {
      this.countdownEl.classList.add('hidden');
    }

    if (snap.announcement) {
      this.announceEl.textContent = snap.announcement;
      this.announceEl.classList.remove('hidden');
    } else {
      this.announceEl.classList.add('hidden');
    }

    if (p.wrongWay) {
      this.warningEl.textContent = '⚠ WRONG WAY! ⚠';
      this.warningEl.classList.remove('hidden');
    } else {
      this.warningEl.classList.add('hidden');
    }

    // Mario Kart Bottom-Center Incoming Red / Blue Shell Threat Indicator!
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

    // Blooper Ink & Lightning Flash
    const inkOpacity = Math.min(1, p.blooperTimer / 1.5);
    this.inkOverlayEl.style.opacity = String(inkOpacity);
    this.flashOverlayEl.style.opacity = String(snap.lightningFlash);

    this.drawMinimap(snap);
  }

  private drawMinimap(snap: RaceSnapshot) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const spline = snap.spline;
    this.lastSpline = spline;
    const b = spline.bounds;
    const spanX = Math.max(1, b.maxX - b.minX);
    const spanZ = Math.max(1, b.maxZ - b.minZ);
    const pad = 16;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offX = (w - spanX * scale) * 0.5;
    const offZ = (h - spanZ * scale) * 0.5;

    const mapX = (x: number) => offX + (x - b.minX) * scale;
    const mapY = (z: number) => offZ + (z - b.minZ) * scale;

    ctx.beginPath();
    for (let i = 0; i < spline.frames.length; i += 4) {
      const f = spline.frames[i];
      const px = mapX(f.position.x);
      const py = mapY(f.position.z);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.strokeStyle =
      snap.track.id === 'rainbow_road'
        ? '#f472b6'
        : snap.track.id === 'bowsers_castle'
          ? '#f97316'
          : '#f8fafc';
    ctx.stroke();

    const sf = spline.frames[0];
    ctx.fillStyle = '#facc15';
    ctx.fillRect(mapX(sf.position.x) - 4, mapY(sf.position.z) - 4, 8, 8);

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

    const pk = snap.player;
    ctx.beginPath();
    ctx.arc(mapX(pk.position.x), mapY(pk.position.z), 6.2, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111827';
    ctx.stroke();
  }
}
