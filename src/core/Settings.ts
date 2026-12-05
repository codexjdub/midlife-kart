export type GraphicsQuality = 'high' | 'medium' | 'low';
export type ControllerGlyphStyle = 'auto' | 'xbox' | 'playstation' | 'switch';

export interface GameSettings {
  graphics: GraphicsQuality;
  musicVolume: number; // 0..1
  sfxVolume: number;   // 0..1
  dynamicResolution: boolean;
  voiceAnnouncer: boolean;
  showFps: boolean;
  controllerRumble: boolean;
  controllerDeadzone: number; // 0.05..0.35
  controllerGlyphs: ControllerGlyphStyle;
  invertGliderPitch: boolean;
}

const STORAGE_KEY = 'midlife_kart_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  musicVolume: 0.85,
  sfxVolume: 0.9,
  dynamicResolution: true,
  voiceAnnouncer: false,
  showFps: true,
  controllerRumble: true,
  controllerDeadzone: 0.15,
  controllerGlyphs: 'auto',
  invertGliderPitch: false,
};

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
      return {
        graphics: p.graphics === 'low' || p.graphics === 'medium' || p.graphics === 'high' ? p.graphics : 'high',
        musicVolume: typeof p.musicVolume === 'number' ? Math.max(0, Math.min(1, p.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
        sfxVolume: typeof p.sfxVolume === 'number' ? Math.max(0, Math.min(1, p.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
        dynamicResolution: typeof p.dynamicResolution === 'boolean' ? p.dynamicResolution : DEFAULT_SETTINGS.dynamicResolution,
        voiceAnnouncer: typeof p.voiceAnnouncer === 'boolean' ? p.voiceAnnouncer : DEFAULT_SETTINGS.voiceAnnouncer,
        showFps: typeof p.showFps === 'boolean' ? p.showFps : DEFAULT_SETTINGS.showFps,
        controllerRumble: typeof p.controllerRumble === 'boolean' ? p.controllerRumble : DEFAULT_SETTINGS.controllerRumble,
        controllerDeadzone:
          typeof p.controllerDeadzone === 'number'
            ? Math.max(0.05, Math.min(0.35, Math.round(p.controllerDeadzone * 100) / 100))
            : DEFAULT_SETTINGS.controllerDeadzone,
        controllerGlyphs: validGlyph ? p.controllerGlyphs : DEFAULT_SETTINGS.controllerGlyphs,
        invertGliderPitch: typeof p.invertGliderPitch === 'boolean' ? p.invertGliderPitch : DEFAULT_SETTINGS.invertGliderPitch,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(s: GameSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}
