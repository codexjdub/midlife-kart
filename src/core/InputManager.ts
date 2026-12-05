import { ControllerGlyphStyle } from './Settings';

export type ResolvedGlyphStyle = 'xbox' | 'playstation' | 'switch';

export interface GamepadGlyphLabels {
  gas: string;
  brake: string;
  drift: string;
  item: string;
  ult: string;
  swap: string;
  rear: string;
  pause: string;
  confirm: string;
  back: string;
}

const GLYPH_TABLES: Record<ResolvedGlyphStyle, GamepadGlyphLabels> = {
  xbox: {
    gas: 'A/RT',
    brake: 'B/LT',
    drift: 'RB',
    item: 'LB',
    ult: 'Y',
    swap: 'X',
    rear: 'L3',
    pause: 'Start',
    confirm: 'A',
    back: 'B',
  },
  playstation: {
    gas: '×/R2',
    brake: '○/L2',
    drift: 'R1',
    item: 'L1',
    ult: '△',
    swap: '□',
    rear: 'L3',
    pause: 'Options',
    confirm: '×',
    back: '○',
  },
  switch: {
    gas: 'B/ZR',
    brake: 'A/ZL',
    drift: 'R',
    item: 'L',
    ult: 'X',
    swap: 'Y',
    rear: 'L3',
    pause: '+',
    confirm: 'B',
    back: 'A',
  },
};

export function getGlyphLabels(style: ResolvedGlyphStyle): GamepadGlyphLabels {
  return GLYPH_TABLES[style];
}

export function detectGamepadGlyphStyle(id: string): ResolvedGlyphStyle {
  const lower = id.toLowerCase();
  if (
    lower.includes('dualsense') ||
    lower.includes('dualshock') ||
    lower.includes('playstation') ||
    lower.includes('054c') ||
    lower.includes('sony') ||
    lower.includes('wireless controller')
  ) {
    return 'playstation';
  }
  if (
    lower.includes('nintendo') ||
    lower.includes('switch') ||
    lower.includes('pro controller') ||
    lower.includes('joy-con') ||
    lower.includes('057e')
  ) {
    return 'switch';
  }
  return 'xbox';
}

export interface ControlInput {
  accelerate: boolean;
  brake: boolean;
  steer: number; // -1 (right) to +1 (left)
  drift: boolean;
  driftPressed?: boolean;
  useItemPressed: boolean;
  useItemHeld?: boolean;
  useItemReleased?: boolean;
  ultimatePressed?: boolean;
  swapSeatPressed?: boolean;
  pitchInput?: number; // +1 pull up (climb/float), -1 nose dive (speed), 0 neutral
  rearView: boolean;
}

const ITEM_CODES = ['KeyE', 'ShiftLeft', 'ShiftRight', 'KeyX', 'Enter'];
const DRIFT_CODES = ['Space', 'KeyZ'];
const ULTIMATE_CODES = ['KeyQ', 'KeyF'];
const SWAP_CODES = ['Tab'];

export class InputManager {
  private keys = new Set<string>();
  private itemQueued = false;
  private itemReleasedQueued = false;
  private driftQueued = false;
  private ultimateQueued = false;
  private swapSeatQueued = false;
  private lastGamepadItem = false;
  private lastGamepadDrift = false;
  private lastGamepadUlt = false;
  private lastGamepadSwap = false;
  private lastGamepadPause = false;
  private gamepadConnected = false;
  private detectedGlyphStyle: ResolvedGlyphStyle = 'xbox';
  private lastMenuDir = '';
  private lastMenuRepeatMs = 0;
  private lastMenuConfirm = false;
  private lastMenuBack = false;

  // User-configurable controller settings
  private rumbleEnabled = true;
  private deadzone = 0.15;
  private glyphStylePref: ControllerGlyphStyle = 'auto';
  private invertGliderPitch = false;

  // Mobile / touch overlay input state
  private touchSteer = 0;
  private touchAccelerate = false;
  private touchBrake = false;
  private touchDrift = false;
  private touchItemHeld = false;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public applyControllerSettings(opts: {
    rumble: boolean;
    deadzone: number;
    glyphStyle: ControllerGlyphStyle;
    invertGliderPitch: boolean;
  }) {
    this.rumbleEnabled = opts.rumble;
    this.deadzone = Math.max(0.05, Math.min(0.35, opts.deadzone));
    this.glyphStylePref = opts.glyphStyle;
    this.invertGliderPitch = opts.invertGliderPitch;
  }

  private getActiveGamepad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        this.gamepadConnected = true;
        this.detectedGlyphStyle = detectGamepadGlyphStyle(p.id || '');
        return p;
      }
    }
    this.gamepadConnected = false;
    return null;
  }

  public isGamepadConnected(): boolean {
    return this.gamepadConnected;
  }

  public getResolvedGlyphStyle(): ResolvedGlyphStyle {
    return this.glyphStylePref === 'auto' ? this.detectedGlyphStyle : this.glyphStylePref;
  }

  public getGamepadInfo(): { connected: boolean; name: string; detectedStyle: ResolvedGlyphStyle } {
    const pad = this.getActiveGamepad();
    if (!pad) {
      return { connected: false, name: '', detectedStyle: 'xbox' };
    }
    const cleanName = (pad.id || 'Standard Gamepad').replace(/\s*\([^)]*STANDARD GAMEPAD[^)]*\)/i, '').trim();
    return {
      connected: true,
      name: cleanName || 'Game Controller',
      detectedStyle: this.detectedGlyphStyle,
    };
  }

  public rumble(strong = 0.45, weak = 0.3, durationMs = 140, force = false) {
    if (!force && !this.rumbleEnabled) return;
    const pad = this.getActiveGamepad();
    if (!pad) return;
    const act = (pad as Gamepad & {
      vibrationActuator?: { playEffect?: (type: string, params: Record<string, number>) => Promise<unknown> };
    }).vibrationActuator;
    if (act && typeof act.playEffect === 'function') {
      act
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          strongMagnitude: Math.max(0, Math.min(1, strong)),
          weakMagnitude: Math.max(0, Math.min(1, weak)),
        })
        .catch(() => {});
    }
  }

  /** Plays a short confirmation pulse from Settings → Test Rumble. */
  public testRumble(): boolean {
    const pad = this.getActiveGamepad();
    if (!pad) return false;
    this.rumble(0.7, 0.5, 220, true);
    return true;
  }

  /** Polls Start/Options pause button even when paused (so Start also resumes!). */
  public pollPausePressed(): boolean {
    const pad = this.getActiveGamepad();
    const pressed = Boolean(pad?.buttons[9]?.pressed);
    const edge = pressed && !this.lastGamepadPause;
    this.lastGamepadPause = pressed;
    return edge;
  }

  /** Polls D-pad / Left Stick + A/B for menu navigation when menus or pause modal are open. */
  public pollMenuNav(): { dir: 'up' | 'down' | 'left' | 'right' | null; confirm: boolean; back: boolean } {
    const pad = this.getActiveGamepad();
    if (!pad) {
      this.lastMenuDir = '';
      this.lastMenuConfirm = false;
      this.lastMenuBack = false;
      return { dir: null, confirm: false, back: false };
    }

    const axX = pad.axes[0] ?? 0;
    const axY = pad.axes[1] ?? 0;
    let rawDir: 'up' | 'down' | 'left' | 'right' | '' = '';
    if (pad.buttons[12]?.pressed || axY < -0.55) rawDir = 'up';
    else if (pad.buttons[13]?.pressed || axY > 0.55) rawDir = 'down';
    else if (pad.buttons[14]?.pressed || axX < -0.55) rawDir = 'left';
    else if (pad.buttons[15]?.pressed || axX > 0.55) rawDir = 'right';

    const now = performance.now();
    let dir: 'up' | 'down' | 'left' | 'right' | null = null;
    if (rawDir) {
      if (rawDir !== this.lastMenuDir || now - this.lastMenuRepeatMs > 230) {
        dir = rawDir;
        this.lastMenuRepeatMs = now;
      }
    }
    this.lastMenuDir = rawDir;

    const aBtn = Boolean(pad.buttons[0]?.pressed);
    const bBtn = Boolean(pad.buttons[1]?.pressed);
    const confirm = aBtn && !this.lastMenuConfirm;
    const back = bBtn && !this.lastMenuBack;
    this.lastMenuConfirm = aBtn;
    this.lastMenuBack = bBtn;

    return { dir, confirm, back };
  }

  public setTouchState(partial: {
    steer?: number;
    accelerate?: boolean;
    brake?: boolean;
    drift?: boolean;
    itemHeld?: boolean;
    ultimatePressed?: boolean;
    swapSeatPressed?: boolean;
  }) {
    if (partial.steer !== undefined) this.touchSteer = partial.steer;
    if (partial.accelerate !== undefined) this.touchAccelerate = partial.accelerate;
    if (partial.brake !== undefined) this.touchBrake = partial.brake;
    if (partial.drift !== undefined) {
      if (partial.drift && !this.touchDrift) this.driftQueued = true;
      this.touchDrift = partial.drift;
    }
    if (partial.itemHeld !== undefined) {
      if (partial.itemHeld && !this.touchItemHeld) this.itemQueued = true;
      if (!partial.itemHeld && this.touchItemHeld) this.itemReleasedQueued = true;
      this.touchItemHeld = partial.itemHeld;
    }
    if (partial.ultimatePressed) this.ultimateQueued = true;
    if (partial.swapSeatPressed) this.swapSeatQueued = true;
  }

  public clearTouchState() {
    this.touchSteer = 0;
    this.touchAccelerate = false;
    this.touchBrake = false;
    this.touchDrift = false;
    this.touchItemHeld = false;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Tab'].includes(code)) {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (code === 'Tab') {
        // Prevent browser focus cycling during gameplay when HUD is visible
        const hudVisible = !document.getElementById('race-hud')?.classList.contains('hidden');
        if (hudVisible) e.preventDefault();
      } else if (code !== 'Enter' || tag === 'BODY') {
        e.preventDefault();
      }
    }
    if (ITEM_CODES.includes(code) && !this.keys.has(code)) {
      this.itemQueued = true;
    }
    if (DRIFT_CODES.includes(code) && !this.keys.has(code)) {
      this.driftQueued = true;
    }
    if (ULTIMATE_CODES.includes(code) && !this.keys.has(code)) {
      this.ultimateQueued = true;
    }
    if (SWAP_CODES.includes(code) && !this.keys.has(code)) {
      this.swapSeatQueued = true;
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    const wasItemHeld = ITEM_CODES.some((c) => this.keys.has(c));
    this.keys.delete(code);
    const isItemStillHeld = ITEM_CODES.some((c) => this.keys.has(c));
    if (wasItemHeld && !isItemStillHeld) {
      this.itemReleasedQueued = true;
    }
  };

  private onBlur = () => {
    this.keys.clear();
    this.clearTouchState();
  };

  public poll(): ControlInput {
    let accelerate = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchAccelerate;
    let brake = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchBrake;
    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;
    if (this.touchSteer !== 0) steer = Math.max(-1, Math.min(1, steer + this.touchSteer));

    // Keyboard glider pitch: S/Down pulls up (+1 for altitude/Sky Rings), W/Up glides fast & level (0)
    let pitchInput = brake ? 1 : 0;

    let drift = DRIFT_CODES.some((c) => this.keys.has(c)) || this.touchDrift;
    let driftPressed = this.driftQueued;
    this.driftQueued = false;

    let rearView = this.keys.has('KeyR') || this.keys.has('KeyC');
    let useItemHeld = ITEM_CODES.some((c) => this.keys.has(c)) || this.touchItemHeld;
    let useItemPressed = this.itemQueued;
    let useItemReleased = this.itemReleasedQueued;
    let ultimatePressed = this.ultimateQueued;
    let swapSeatPressed = this.swapSeatQueued;
    this.itemQueued = false;
    this.itemReleasedQueued = false;
    this.ultimateQueued = false;
    this.swapSeatQueued = false;

    // Gamepad support (auto-detects first active slot + D-pad steering & glider pitch)
    const pad = this.getActiveGamepad();
    if (pad) {
      if (pad.buttons[0]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25) accelerate = true;
      if (pad.buttons[1]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25) brake = true;
      const axX = pad.axes[0] ?? 0;
      const absX = Math.abs(axX);
      if (absX > this.deadzone) {
        const rescaled = (absX - this.deadzone) / (1 - this.deadzone);
        steer = -Math.sign(axX) * Math.min(1, rescaled);
      }
      if (pad.buttons[14]?.pressed) steer = 1;
      if (pad.buttons[15]?.pressed) steer = -1;
      const axY = pad.axes[1] ?? 0;
      const pitchDz = Math.max(0.18, this.deadzone);
      let padPitch = 0;
      if (Math.abs(axY) > pitchDz) {
        padPitch = Math.sign(axY) * Math.min(1, (Math.abs(axY) - pitchDz) / (1 - pitchDz));
      }
      if (pad.buttons[13]?.pressed) padPitch = 1;
      if (pad.buttons[12]?.pressed) padPitch = -1;
      if (padPitch !== 0) {
        pitchInput = this.invertGliderPitch ? -padPitch : padPitch;
      }

      const padDrift = Boolean(pad.buttons[5]?.pressed);
      if (padDrift && !this.lastGamepadDrift) driftPressed = true;
      if (padDrift) drift = true;
      this.lastGamepadDrift = padDrift;

      const padUlt = Boolean(pad.buttons[3]?.pressed);
      if (padUlt && !this.lastGamepadUlt) ultimatePressed = true;
      this.lastGamepadUlt = padUlt;

      const padSwap = Boolean(pad.buttons[2]?.pressed);
      if (padSwap && !this.lastGamepadSwap) swapSeatPressed = true;
      this.lastGamepadSwap = padSwap;

      if (pad.buttons[8]?.pressed || pad.buttons[10]?.pressed) rearView = true;
      const itemBtn = Boolean(pad.buttons[4]?.pressed);
      if (itemBtn) useItemHeld = true;
      if (itemBtn && !this.lastGamepadItem) useItemPressed = true;
      if (!itemBtn && this.lastGamepadItem) useItemReleased = true;
      this.lastGamepadItem = itemBtn;
    }

    return {
      accelerate,
      brake,
      steer,
      drift,
      driftPressed,
      useItemPressed,
      useItemHeld,
      useItemReleased,
      ultimatePressed,
      swapSeatPressed,
      pitchInput,
      rearView,
    };
  }

  public dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
