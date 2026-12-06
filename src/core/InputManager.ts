import { BindableAction, ControllerBindings, ControllerGlyphStyle, DEFAULT_CONTROLLER_BINDINGS } from './Settings';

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
  // Individual physical button labels (standard Gamepad API indices 0..9)
  faceBottom: string; // buttons[0]
  faceRight: string;  // buttons[1]
  faceLeft: string;   // buttons[2]
  faceTop: string;    // buttons[3]
  lb: string;         // buttons[4]
  rb: string;         // buttons[5]
  lt: string;         // buttons[6]
  rt: string;         // buttons[7]
  view: string;       // buttons[8]
  start: string;      // buttons[9]
}

export interface GamepadLiveState {
  connected: boolean;
  deadzone: number;
  invertGliderPitch: boolean;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  lt: number;
  rt: number;
  faceBottom: boolean;
  faceRight: boolean;
  faceLeft: boolean;
  faceTop: boolean;
  lb: boolean;
  rb: boolean;
  ltPressed: boolean;
  rtPressed: boolean;
  view: boolean;
  start: boolean;
  l3: boolean;
  r3: boolean;
  dUp: boolean;
  dDown: boolean;
  dLeft: boolean;
  dRight: boolean;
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
    faceBottom: 'A',
    faceRight: 'B',
    faceLeft: 'X',
    faceTop: 'Y',
    lb: 'LB',
    rb: 'RB',
    lt: 'LT',
    rt: 'RT',
    view: 'VIEW',
    start: 'MENU',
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
    faceBottom: '×',
    faceRight: '○',
    faceLeft: '□',
    faceTop: '△',
    lb: 'L1',
    rb: 'R1',
    lt: 'L2',
    rt: 'R2',
    view: 'SHARE',
    start: 'OPT',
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
    faceBottom: 'B',
    faceRight: 'A',
    faceLeft: 'Y',
    faceTop: 'X',
    lb: 'L',
    rb: 'R',
    lt: 'ZL',
    rt: 'ZR',
    view: '−',
    start: '+',
  },
};

export function getGlyphLabels(style: ResolvedGlyphStyle): GamepadGlyphLabels {
  return GLYPH_TABLES[style];
}

export function detectGamepadGlyphStyle(id: string): ResolvedGlyphStyle {
  const lower = id.toLowerCase();
  if (
    lower.includes('nintendo') ||
    lower.includes('switch') ||
    lower.includes('pro controller') ||
    lower.includes('joy-con') ||
    lower.includes('057e')
  ) {
    return 'switch';
  }
  if (
    lower.includes('dualsense') ||
    lower.includes('dualshock') ||
    lower.includes('playstation') ||
    lower.includes('054c') ||
    lower.includes('sony') ||
    (lower.startsWith('wireless controller') && !lower.includes('8bitdo') && !lower.includes('xbox'))
  ) {
    return 'playstation';
  }
  return 'xbox';
}

export function getButtonIndexLabel(btnIndex: number, style: ResolvedGlyphStyle): string {
  const g = GLYPH_TABLES[style];
  switch (btnIndex) {
    case 0: return g.faceBottom;
    case 1: return g.faceRight;
    case 2: return g.faceLeft;
    case 3: return g.faceTop;
    case 4: return g.lb;
    case 5: return g.rb;
    case 6: return g.lt;
    case 7: return g.rt;
    case 8: return g.view;
    case 9: return g.start;
    case 10: return 'L3';
    case 11: return 'R3';
    case 12: return 'D-Up';
    case 13: return 'D-Down';
    case 14: return 'D-Left';
    case 15: return 'D-Right';
    default: return `BTN ${btnIndex}`;
  }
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
  hornPressed?: boolean;
  pitchInput?: number; // +1 pull up (climb/float), -1 nose dive (speed), 0 neutral
  rearView: boolean;
}

const ITEM_CODES = ['KeyE', 'ShiftLeft', 'ShiftRight', 'KeyX', 'Enter'];
const DRIFT_CODES = ['Space', 'KeyZ'];
const ULTIMATE_CODES = ['KeyQ', 'KeyF'];
const SWAP_CODES = ['Tab'];
const HORN_CODES = ['KeyH'];

export class InputManager {
  private keys = new Set<string>();
  private itemQueued = false;
  private itemReleasedQueued = false;
  private driftQueued = false;
  private ultimateQueued = false;
  private swapSeatQueued = false;
  private hornQueued = false;

  // Player 2 keyboard edge queues (IJKL + U/O/N/Slash for Split-Screen)
  private p2ItemQueued = false;
  private p2DriftQueued = false;
  private p2UltQueued = false;
  private p2HornQueued = false;

  private lastGamepadItem = false;
  private lastGamepadDrift = false;
  private lastGamepadUlt = false;
  private lastGamepadSwap = false;
  private lastGamepadHorn = false;
  private lastGamepadPause = false;

  // Player 2 gamepad edge states
  private p2LastItem = false;
  private p2LastDrift = false;
  private p2LastUlt = false;
  private p2LastHorn = false;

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
  private bindings: ControllerBindings = { ...DEFAULT_CONTROLLER_BINDINGS };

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
    bindings?: ControllerBindings;
  }) {
    this.rumbleEnabled = opts.rumble;
    this.deadzone = Math.max(0.05, Math.min(0.35, opts.deadzone));
    this.glyphStylePref = opts.glyphStyle;
    this.invertGliderPitch = opts.invertGliderPitch;
    if (opts.bindings) this.bindings = { ...opts.bindings };
  }

  public getBindings(): ControllerBindings {
    return { ...this.bindings };
  }

  public getActionLabel(action: BindableAction): string {
    return getButtonIndexLabel(this.bindings[action], this.getResolvedGlyphStyle());
  }

  public pollFirstPressedButton(): number | null {
    const pad = this.getActiveGamepad();
    if (!pad) return null;
    for (let i = 0; i < Math.min(16, pad.buttons.length); i++) {
      if (pad.buttons[i]?.pressed && i !== 9) return i;
    }
    return null;
  }

  public getConnectedGamepadCount(): number {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let c = 0;
    for (let i = 0; i < pads.length; i++) if (pads[i]?.connected) c++;
    return c;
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

  private readonly rawLiveBuf: GamepadLiveState = {
    connected: false,
    deadzone: 0.15,
    invertGliderPitch: false,
    lx: 0,
    ly: 0,
    rx: 0,
    ry: 0,
    lt: 0,
    rt: 0,
    faceBottom: false,
    faceRight: false,
    faceLeft: false,
    faceTop: false,
    lb: false,
    rb: false,
    ltPressed: false,
    rtPressed: false,
    view: false,
    start: false,
    l3: false,
    r3: false,
    dUp: false,
    dDown: false,
    dLeft: false,
    dRight: false,
  };

  /** Zero-allocation snapshot of raw axes & button states for the live Settings Controller tester. */
  public pollRawGamepadState(): GamepadLiveState {
    const pad = this.getActiveGamepad();
    const s = this.rawLiveBuf;
    s.deadzone = this.deadzone;
    s.invertGliderPitch = this.invertGliderPitch;
    if (!pad) {
      s.connected = false;
      s.lx = s.ly = s.rx = s.ry = s.lt = s.rt = 0;
      s.faceBottom = s.faceRight = s.faceLeft = s.faceTop = false;
      s.lb = s.rb = s.ltPressed = s.rtPressed = false;
      s.view = s.start = s.l3 = s.r3 = false;
      s.dUp = s.dDown = s.dLeft = s.dRight = false;
      return s;
    }
    const b = pad.buttons;
    s.connected = true;
    s.lx = pad.axes[0] ?? 0;
    s.ly = pad.axes[1] ?? 0;
    s.rx = pad.axes[2] ?? 0;
    s.ry = pad.axes[3] ?? 0;
    s.lt = b[6]?.value ?? (b[6]?.pressed ? 1 : 0);
    s.rt = b[7]?.value ?? (b[7]?.pressed ? 1 : 0);
    s.faceBottom = Boolean(b[0]?.pressed);
    s.faceRight = Boolean(b[1]?.pressed);
    s.faceLeft = Boolean(b[2]?.pressed);
    s.faceTop = Boolean(b[3]?.pressed);
    s.lb = Boolean(b[4]?.pressed);
    s.rb = Boolean(b[5]?.pressed);
    s.ltPressed = s.lt > 0.25 || Boolean(b[6]?.pressed);
    s.rtPressed = s.rt > 0.25 || Boolean(b[7]?.pressed);
    s.view = Boolean(b[8]?.pressed);
    s.start = Boolean(b[9]?.pressed);
    s.l3 = Boolean(b[10]?.pressed);
    s.r3 = Boolean(b[11]?.pressed);
    s.dUp = Boolean(b[12]?.pressed);
    s.dDown = Boolean(b[13]?.pressed);
    s.dLeft = Boolean(b[14]?.pressed);
    s.dRight = Boolean(b[15]?.pressed);
    return s;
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
    if (pad.buttons[12]?.pressed) rawDir = 'up';
    else if (pad.buttons[13]?.pressed) rawDir = 'down';
    else if (pad.buttons[14]?.pressed) rawDir = 'left';
    else if (pad.buttons[15]?.pressed) rawDir = 'right';
    else if (Math.abs(axX) > 0.55 || Math.abs(axY) > 0.55) {
      if (Math.abs(axX) >= Math.abs(axY)) {
        rawDir = axX < 0 ? 'left' : 'right';
      } else {
        rawDir = axY < 0 ? 'up' : 'down';
      }
    }

    const now = performance.now();
    let dir: 'up' | 'down' | 'left' | 'right' | null = null;
    if (rawDir) {
      if (rawDir !== this.lastMenuDir) {
        dir = rawDir;
        this.lastMenuRepeatMs = now + 200; // 360ms initial hold delay before auto-repeat
      } else if (now - this.lastMenuRepeatMs > 160) {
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
    if (HORN_CODES.includes(code) && !this.keys.has(code)) {
      this.hornQueued = true;
    }
    // Player 2 Split-Screen secondary keyboard triggers (IJKL + U/O/N/Slash)
    if (code === 'KeyU' && !this.keys.has(code)) this.p2ItemQueued = true;
    if (code === 'Slash' && !this.keys.has(code)) this.p2DriftQueued = true;
    if (code === 'KeyO' && !this.keys.has(code)) this.p2UltQueued = true;
    if (code === 'KeyN' && !this.keys.has(code)) this.p2HornQueued = true;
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

  private getGamepadAtSlot(slot: number): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let found = 0;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        if (found === slot) return p;
        found++;
      }
    }
    return null;
  }

  public poll(splitScreen = false): ControlInput {
    // In 2P Split-Screen with only 1 controller connected, let P1 drive on WASD/Space and P2 use the controller!
    const usePadForP1 = !splitScreen || this.getConnectedGamepadCount() >= 2;
    let accelerate = this.keys.has('KeyW') || (!splitScreen && this.keys.has('ArrowUp')) || this.touchAccelerate;
    let brake = this.keys.has('KeyS') || (!splitScreen && this.keys.has('ArrowDown')) || this.touchBrake;
    let steer = 0;
    if (this.keys.has('KeyA') || (!splitScreen && this.keys.has('ArrowLeft'))) steer += 1;
    if (this.keys.has('KeyD') || (!splitScreen && this.keys.has('ArrowRight'))) steer -= 1;
    if (this.touchSteer !== 0) steer = Math.max(-1, Math.min(1, steer + this.touchSteer));

    let pitchInput = brake ? 1 : 0;
    let drift = (this.keys.has('Space') || this.keys.has('ShiftLeft') || (!splitScreen && this.keys.has('ShiftRight'))) || this.touchDrift;
    let driftPressed = this.driftQueued;
    this.driftQueued = false;

    let rearView = this.keys.has('KeyR') || this.keys.has('KeyC');
    let useItemHeld = ITEM_CODES.some((c) => this.keys.has(c)) || this.touchItemHeld;
    let useItemPressed = this.itemQueued;
    let useItemReleased = this.itemReleasedQueued;
    let ultimatePressed = this.ultimateQueued;
    let swapSeatPressed = this.swapSeatQueued;
    let hornPressed = this.hornQueued;
    this.itemQueued = false;
    this.itemReleasedQueued = false;
    this.ultimateQueued = false;
    this.swapSeatQueued = false;
    this.hornQueued = false;

    const pad = usePadForP1 ? this.getActiveGamepad() : null;
    if (pad) {
      const b = this.bindings;
      if (pad.buttons[b.accelerate]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25) accelerate = true;
      if (pad.buttons[b.brake]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25) brake = true;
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

      const padDrift = Boolean(pad.buttons[b.drift]?.pressed);
      if (padDrift && !this.lastGamepadDrift) driftPressed = true;
      if (padDrift) drift = true;
      this.lastGamepadDrift = padDrift;

      const padUlt = Boolean(pad.buttons[b.ultimate]?.pressed);
      if (padUlt && !this.lastGamepadUlt) ultimatePressed = true;
      this.lastGamepadUlt = padUlt;

      const padSwap = Boolean(pad.buttons[b.swapSeat]?.pressed);
      if (padSwap && !this.lastGamepadSwap) swapSeatPressed = true;
      this.lastGamepadSwap = padSwap;

      const padHorn = Boolean(pad.buttons[b.horn]?.pressed);
      if (padHorn && !this.lastGamepadHorn) hornPressed = true;
      this.lastGamepadHorn = padHorn;

      if (pad.buttons[b.rearLook]?.pressed) rearView = true;

      const itemBtn = Boolean(pad.buttons[b.item]?.pressed);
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
      hornPressed,
      pitchInput,
      rearView,
    };
  }

  /** Polls Player 2 for Local 2-Player Split-Screen (Gamepad #2, or Gamepad #1 if only 1 pad connected, + IJKL/Arrows keyboard!). */
  public pollPlayer2(): ControlInput {
    let accelerate = this.keys.has('KeyI') || this.keys.has('ArrowUp');
    let brake = this.keys.has('KeyK') || this.keys.has('ArrowDown');
    let steer = 0;
    if (this.keys.has('KeyJ') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyL') || this.keys.has('ArrowRight')) steer -= 1;

    let drift = this.keys.has('Slash') || this.keys.has('ShiftRight');
    let driftPressed = this.p2DriftQueued;
    this.p2DriftQueued = false;

    let useItemPressed = this.p2ItemQueued;
    let useItemHeld = this.keys.has('KeyU');
    let useItemReleased = false;
    let ultimatePressed = this.p2UltQueued;
    let hornPressed = this.p2HornQueued;
    let rearView = this.keys.has('KeyM');
    this.p2ItemQueued = false;
    this.p2UltQueued = false;
    this.p2HornQueued = false;

    const padCount = this.getConnectedGamepadCount();
    const pad = padCount >= 2 ? this.getGamepadAtSlot(1) : padCount === 1 ? this.getGamepadAtSlot(0) : null;
    if (pad) {
      const b = this.bindings;
      if (pad.buttons[b.accelerate]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25) accelerate = true;
      if (pad.buttons[b.brake]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25) brake = true;
      const axX = pad.axes[0] ?? 0;
      const absX = Math.abs(axX);
      if (absX > this.deadzone) {
        const rescaled = (absX - this.deadzone) / (1 - this.deadzone);
        steer = -Math.sign(axX) * Math.min(1, rescaled);
      }
      if (pad.buttons[14]?.pressed) steer = 1;
      if (pad.buttons[15]?.pressed) steer = -1;

      const padDrift = Boolean(pad.buttons[b.drift]?.pressed);
      if (padDrift && !this.p2LastDrift) driftPressed = true;
      if (padDrift) drift = true;
      this.p2LastDrift = padDrift;

      const padUlt = Boolean(pad.buttons[b.ultimate]?.pressed);
      if (padUlt && !this.p2LastUlt) ultimatePressed = true;
      this.p2LastUlt = padUlt;

      const padHorn = Boolean(pad.buttons[b.horn]?.pressed);
      if (padHorn && !this.p2LastHorn) hornPressed = true;
      this.p2LastHorn = padHorn;

      if (pad.buttons[b.rearLook]?.pressed) rearView = true;

      const itemBtn = Boolean(pad.buttons[b.item]?.pressed);
      if (itemBtn) useItemHeld = true;
      if (itemBtn && !this.p2LastItem) useItemPressed = true;
      if (!itemBtn && this.p2LastItem) useItemReleased = true;
      this.p2LastItem = itemBtn;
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
      swapSeatPressed: false,
      hornPressed,
      pitchInput: brake ? 1 : 0,
      rearView,
    };
  }

  public dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
