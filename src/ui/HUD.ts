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
  private rouletteTick = 0;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.id = 'race-hud';
    this.root.className = 'hud hidden';
    this.root.innerHTML = `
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
            <span class="item-icon" id="hud-item-icon">?</span>
            <span class="item-uses hidden" id="hud-item-uses">x3</span>
          </div>
          <div class="item-caption" id="hud-item-label">ITEM [E / SHIFT]</div>
        </div>
        <div class="player-pill">
          <img id="hud-player-avatar" src="" alt="Racer" />
          <span id="hud-track-badge">Suburbia Circuit</span>
        </div>
      </div>

      <div class="hud-center-banners">
        <div class="countdown-banner hidden" id="hud-countdown">3</div>
        <div class="announce-banner hidden" id="hud-announce">ROCKET START!</div>
        <div class="warning-banner hidden" id="hud-warning">WRONG WAY!</div>
      </div>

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
        <span><kbd>W A S D</kbd> / <kbd>Arrows</kbd> Drive</span>
        <span><kbd>Space</kbd> Hop &amp; Drift</span>
        <span><kbd>E</kbd> / <kbd>Shift</kbd> Item</span>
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
          <p class="pause-tip">Tip: Hold <strong>Space</strong> while turning to drift and charge Blue → Orange → Pink Mini-Turbos!</p>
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

    this.root.querySelector('#btn-hud-pause')!.addEventListener('click', callbacks.onTogglePause);
    this.root.querySelector('#btn-pause-resume')!.addEventListener('click', callbacks.onTogglePause);
    this.root.querySelector('#btn-pause-restart')!.addEventListener('click', callbacks.onRestartRace);
    this.root.querySelector('#btn-pause-quit')!.addEventListener('click', callbacks.onQuitToMenu);
    this.muteBtnEl.addEventListener('click', () => {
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
    this.trackBadgeEl.textContent = snap.track.name;
    if (this.playerAvatarEl.getAttribute('src') !== p.racer.portrait) {
      this.playerAvatarEl.src = p.racer.portrait;
    }

    // Lap, Timer, Coins
    const displayLap = Math.min(p.lap, snap.track.laps);
    this.lapEl.textContent = `${displayLap}/${snap.track.laps}`;
    this.timerEl.textContent = formatTime(snap.phase === 'COUNTDOWN' ? 0 : snap.raceTime);
    this.coinsEl.textContent = String(p.coins);

    // Rank badge
    this.rankNumEl.textContent = String(p.rank);
    this.rankSuffixEl.textContent = ordinalSuffix(p.rank);
    this.rankCardEl.dataset.rank = String(p.rank <= 3 ? p.rank : 'other');

    // Speedometer (scaled to arcade MPH)
    const mph = Math.round(Math.abs(p.speed) * 1.45);
    this.speedEl.textContent = String(mph);

    // Drift charge bar
    const chargeFrac = Math.min(1, p.driftCharge / 2.8);
    this.driftBarFillEl.style.width = `${Math.round(chargeFrac * 100)}%`;
    this.driftBarFillEl.dataset.tier = String(p.driftTier);
    this.driftLabelEl.textContent =
      p.driftTier === 3 ? 'ULTRA MINI-TURBO!' :
      p.driftTier === 2 ? 'SUPER MINI-TURBO!' :
      p.driftTier === 1 ? 'MINI-TURBO READY' :
      p.driftDir !== 0 ? 'DRIFTING...' : 'DRIFT BOOST';

    // Item Box Roulette
    if (p.rouletteTimer > 0) {
      this.rouletteTick++;
      const cycleItem = ALL_ITEMS[Math.floor(this.rouletteTick / 4) % ALL_ITEMS.length];
      const meta = ITEM_META[cycleItem];
      this.itemIconEl.textContent = meta.icon;
      this.itemLabelEl.textContent = 'ROLLING...';
      this.itemUsesEl.classList.add('hidden');
      this.itemBoxEl.classList.add('rolling');
      this.itemBoxEl.classList.remove('ready');
    } else if (p.heldItem) {
      const meta = ITEM_META[p.heldItem.type];
      this.itemIconEl.textContent = meta.icon;
      this.itemLabelEl.textContent = `${meta.shortName} [E]`;
      this.itemBoxEl.classList.remove('rolling');
      this.itemBoxEl.classList.add('ready');
      if (p.heldItem.uses > 1) {
        this.itemUsesEl.textContent = `×${p.heldItem.uses}`;
        this.itemUsesEl.classList.remove('hidden');
      } else {
        this.itemUsesEl.classList.add('hidden');
      }
    } else {
      this.itemIconEl.textContent = '';
      this.itemLabelEl.textContent = 'NO ITEM';
      this.itemUsesEl.classList.add('hidden');
      this.itemBoxEl.classList.remove('rolling', 'ready');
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
    } else if (snap.blueShellWarning) {
      this.warningEl.textContent = '💠 BLUE SHELL INCOMING! 💠';
      this.warningEl.classList.remove('hidden');
    } else {
      this.warningEl.classList.add('hidden');
    }

    // Blooper Ink & Lightning Flash
    const inkOpacity = Math.min(1, p.blooperTimer / 1.5);
    this.inkOverlayEl.style.opacity = String(inkOpacity);
    this.flashOverlayEl.style.opacity = String(snap.lightningFlash);

    // Minimap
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

    // Draw track outline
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
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.strokeStyle = snap.track.id === 'rainbow' ? '#f472b6' : '#f8fafc';
    ctx.stroke();

    // Start line marker
    const sf = spline.frames[0];
    ctx.fillStyle = '#facc15';
    ctx.fillRect(mapX(sf.position.x) - 4, mapY(sf.position.z) - 4, 8, 8);

    // Racer dots (draw AI first, player on top)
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
