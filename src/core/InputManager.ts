export interface ControlInput {
  accelerate: boolean;
  brake: boolean;
  steer: number; // -1 (right) to +1 (left)
  drift: boolean;
  driftPressed?: boolean;
  useItemPressed: boolean;
  useItemHeld?: boolean;
  useItemReleased?: boolean;
  rearView: boolean;
}

const ITEM_CODES = ['KeyE', 'ShiftLeft', 'ShiftRight', 'KeyX', 'Enter'];
const DRIFT_CODES = ['Space', 'KeyZ'];

export class InputManager {
  private keys = new Set<string>();
  private itemQueued = false;
  private itemReleasedQueued = false;
  private driftQueued = false;
  private lastGamepadItem = false;
  private lastGamepadDrift = false;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(code)) {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (code !== 'Enter' || tag === 'BODY' || tag === 'BUTTON') {
        e.preventDefault();
      }
    }
    if (ITEM_CODES.includes(code) && !this.keys.has(code)) {
      this.itemQueued = true;
    }
    if (DRIFT_CODES.includes(code) && !this.keys.has(code)) {
      this.driftQueued = true;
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
  };

  public poll(): ControlInput {
    let accelerate = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    let brake = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;
    let drift = DRIFT_CODES.some((c) => this.keys.has(c));
    let driftPressed = this.driftQueued;
    this.driftQueued = false;

    let rearView = this.keys.has('KeyR') || this.keys.has('KeyC');
    let useItemHeld = ITEM_CODES.some((c) => this.keys.has(c));
    let useItemPressed = this.itemQueued;
    let useItemReleased = this.itemReleasedQueued;
    this.itemQueued = false;
    this.itemReleasedQueued = false;

    // Gamepad support
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (pad) {
      if (pad.buttons[0]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25) accelerate = true;
      if (pad.buttons[1]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25) brake = true;
      if (Math.abs(pad.axes[0] ?? 0) > 0.15) steer = -(pad.axes[0] ?? 0);
      const padDrift = Boolean(pad.buttons[5]?.pressed);
      if (padDrift && !this.lastGamepadDrift) driftPressed = true;
      if (padDrift) drift = true;
      this.lastGamepadDrift = padDrift;

      if (pad.buttons[3]?.pressed) rearView = true;
      const itemBtn = Boolean(pad.buttons[4]?.pressed || pad.buttons[2]?.pressed);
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
      rearView,
    };
  }

  public dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
