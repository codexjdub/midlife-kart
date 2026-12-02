export type GraphicsQuality = 'high' | 'medium' | 'low';

export interface GameSettings {
  graphics: GraphicsQuality;
  musicVolume: number; // 0..1
  sfxVolume: number;   // 0..1
  dynamicResolution: boolean;
  voiceAnnouncer: boolean;
  showFps: boolean;
}

const STORAGE_KEY = 'midlife_kart_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  musicVolume: 0.85,
  sfxVolume: 0.9,
  dynamicResolution: true,
  voiceAnnouncer: false,
  showFps: true,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        graphics: p.graphics === 'low' || p.graphics === 'medium' || p.graphics === 'high' ? p.graphics : 'high',
        musicVolume: typeof p.musicVolume === 'number' ? Math.max(0, Math.min(1, p.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
        sfxVolume: typeof p.sfxVolume === 'number' ? Math.max(0, Math.min(1, p.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
        dynamicResolution: typeof p.dynamicResolution === 'boolean' ? p.dynamicResolution : DEFAULT_SETTINGS.dynamicResolution,
        voiceAnnouncer: typeof p.voiceAnnouncer === 'boolean' ? p.voiceAnnouncer : DEFAULT_SETTINGS.voiceAnnouncer,
        showFps: typeof p.showFps === 'boolean' ? p.showFps : DEFAULT_SETTINGS.showFps,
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
