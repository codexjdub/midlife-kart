export type GraphicsQuality = 'high' | 'medium' | 'low';
export type ControllerGlyphStyle = 'auto' | 'xbox' | 'playstation' | 'switch';
export type RubberBandMode = 'off' | 'standard' | 'spicy';
export type RaceWeather = 'clear' | 'sunset' | 'night' | 'rain';

export type BindableAction =
  | 'accelerate'
  | 'brake'
  | 'drift'
  | 'item'
  | 'ultimate'
  | 'rearLook'
  | 'swapSeat'
  | 'horn';

export type ControllerBindings = Record<BindableAction, number>;

export const DEFAULT_CONTROLLER_BINDINGS: ControllerBindings = {
  accelerate: 0, // A / Cross / B (also RT analog)
  brake: 1,      // B / Circle / A (also LT analog)
  drift: 5,      // RB / R1
  item: 4,       // LB / L1
  ultimate: 2,   // X / Square / Y
  rearLook: 3,   // Y / Triangle / X
  swapSeat: 8,   // Back / Select
  horn: 10,      // L3 (Left Stick Click)
};

export interface GameSettings {
  graphics: GraphicsQuality;
  musicVolume: number; // 0..1
  sfxVolume: number;   // 0..1
  dynamicResolution: boolean;
  bloomEnabled: boolean;
  voiceAnnouncer: boolean;
  showFps: boolean;
  controllerRumble: boolean;
  controllerDeadzone: number; // 0.05..0.35
  controllerGlyphs: ControllerGlyphStyle;
  invertGliderPitch: boolean;
  rubberBanding: RubberBandMode;
  controllerBindings: ControllerBindings;
}

const STORAGE_KEY = 'midlife_kart_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  musicVolume: 0.85,
  sfxVolume: 0.9,
  dynamicResolution: true,
  bloomEnabled: true,
  voiceAnnouncer: false,
  showFps: true,
  controllerRumble: true,
  controllerDeadzone: 0.15,
  controllerGlyphs: 'auto',
  invertGliderPitch: false,
  rubberBanding: 'standard',
  controllerBindings: { ...DEFAULT_CONTROLLER_BINDINGS },
};

function sanitizeBindings(raw: unknown): ControllerBindings {
  const out: ControllerBindings = { ...DEFAULT_CONTROLLER_BINDINGS };
  if (raw && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    for (const key of Object.keys(DEFAULT_CONTROLLER_BINDINGS) as BindableAction[]) {
      const v = rec[key];
      if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 16) {
        out[key] = v;
      }
    }
  }
  return out;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const validGlyph =
        p.controllerGlyphs === 'auto' ||
        p.controllerGlyphs === 'xbox' ||
        p.controllerGlyphs === 'playstation' ||
        p.controllerGlyphs === 'switch';
      const validRb = p.rubberBanding === 'off' || p.rubberBanding === 'standard' || p.rubberBanding === 'spicy';
      return {
        graphics: p.graphics === 'low' || p.graphics === 'medium' || p.graphics === 'high' ? p.graphics : 'high',
        musicVolume: typeof p.musicVolume === 'number' ? Math.max(0, Math.min(1, p.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
        sfxVolume: typeof p.sfxVolume === 'number' ? Math.max(0, Math.min(1, p.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
        dynamicResolution: typeof p.dynamicResolution === 'boolean' ? p.dynamicResolution : DEFAULT_SETTINGS.dynamicResolution,
        bloomEnabled: typeof p.bloomEnabled === 'boolean' ? p.bloomEnabled : DEFAULT_SETTINGS.bloomEnabled,
        voiceAnnouncer: typeof p.voiceAnnouncer === 'boolean' ? p.voiceAnnouncer : DEFAULT_SETTINGS.voiceAnnouncer,
        showFps: typeof p.showFps === 'boolean' ? p.showFps : DEFAULT_SETTINGS.showFps,
        controllerRumble: typeof p.controllerRumble === 'boolean' ? p.controllerRumble : DEFAULT_SETTINGS.controllerRumble,
        controllerDeadzone:
          typeof p.controllerDeadzone === 'number'
            ? Math.max(0.05, Math.min(0.35, Math.round(p.controllerDeadzone * 100) / 100))
            : DEFAULT_SETTINGS.controllerDeadzone,
        controllerGlyphs: validGlyph ? p.controllerGlyphs : DEFAULT_SETTINGS.controllerGlyphs,
        invertGliderPitch: typeof p.invertGliderPitch === 'boolean' ? p.invertGliderPitch : DEFAULT_SETTINGS.invertGliderPitch,
        rubberBanding: validRb ? p.rubberBanding : DEFAULT_SETTINGS.rubberBanding,
        controllerBindings: sanitizeBindings(p.controllerBindings),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    ...DEFAULT_SETTINGS,
    controllerBindings: { ...DEFAULT_CONTROLLER_BINDINGS },
  };
}

export function saveSettings(s: GameSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}
