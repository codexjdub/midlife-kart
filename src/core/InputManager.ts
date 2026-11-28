export interface ControlInput {
  accelerate: boolean;
  brake: boolean;
  steer: number; // -1 (right) to +1 (left)
  drift: boolean;
  useItemPressed: boolean;
  rearView: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private itemQueued = false;
  private lastGamepadItem = false;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }
    if (
      (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX' || code === 'Enter') &&
      !this.keys.has(code)
    ) {
      this.itemQueued = true;
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
  };

  public poll(): ControlInput {
    let accelerate =
      this.keys.has('KeyW') || this.keys.has('ArrowUp');
    let brake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown');
    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;
    let drift =
      this.keys.has('Space') || this.keys.has('KeyZ');
    let rearView =
      this.keys.has('KeyR') || this.keys.has('KeyC');
    let useItemPressed = this.itemQueued;
    this.itemQueued = false;

    // Optional Gamepad support
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (pad) {
      if (pad.buttons[0]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25) accelerate = true;
      if (pad.buttons[1]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25) brake = true;
      if (Math.abs(pad.axes[0] ?? 0) > 0.15) steer = -(pad.axes[0] ?? 0);
      if (pad.buttons[5]?.pressed) drift = true;
      if (pad.buttons[3]?.pressed) rearView = true;
      const itemBtn = Boolean(pad.buttons[4]?.pressed || pad.buttons[2]?.pressed);
      if (itemBtn && !this.lastGamepadItem) useItemPressed = true;
      this.lastGamepadItem = itemBtn;
    }

    return { accelerate, brake, steer, drift, useItemPressed, rearView };
  }

  public dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
