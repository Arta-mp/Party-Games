import { create } from 'zustand';
import { readJSON, writeJSON } from '@/lib/storage';

export type Lang = 'fa' | 'en';
export type TransportKind = 'nostr' | 'mqtt' | 'torrent' | 'broadcast';

/**
 * Colour themes (tokens in styles.css). `tone` picks the family accent set and the browser's
 * color-scheme; `bar` is the status-bar colour (meta theme-color); `swatch` previews it in settings.
 */
export const THEMES = {
  dark: { tone: 'dark', bar: '#0a0a0b', swatch: ['#0a0a0b', '#262629', '#f2b238'] },
  light: { tone: 'light', bar: '#f2f2f7', swatch: ['#f2f2f7', '#ffffff', '#a66800'] },
  amoled: { tone: 'dark', bar: '#000000', swatch: ['#000000', '#17171c', '#f2b238'] },
  ocean: { tone: 'dark', bar: '#061418', swatch: ['#061418', '#122c33', '#5cd6d6'] },
  forest: { tone: 'dark', bar: '#0a120d', swatch: ['#0a120d', '#1a2920', '#b0d65c'] },
  sunset: { tone: 'dark', bar: '#180c14', swatch: ['#180c14', '#321a29', '#f68c52'] },
  sand: { tone: 'light', bar: '#f5efe4', swatch: ['#f5efe4', '#fdfaf4', '#a84a20'] },
} as const satisfies Record<string, { tone: 'dark' | 'light'; bar: string; swatch: readonly string[] }>;
export type ThemeId = keyof typeof THEMES;
export const isTheme = (x: unknown): x is ThemeId => typeof x === 'string' && x in THEMES;

export interface Settings {
  theme: ThemeId;
  lang: Lang;
  sound: boolean;
  vibration: boolean;
  transport: TransportKind;
  /** optional TURN server for strict mobile NATs */
  turnUrl: string;
  turnUser: string;
  turnPass: string;
  tutorialSeen: boolean;
}

const KEY = 'pg:settings';
const DEFAULTS: Settings = {
  theme: 'dark',
  lang: 'fa',
  sound: true,
  vibration: true,
  transport: 'nostr',
  turnUrl: '',
  turnUser: '',
  turnPass: '',
  tutorialSeen: false,
};

/** `?transport=broadcast` lets tests/devs pick a transport without touching settings. */
function urlTransport(): TransportKind | null {
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? '');
    const t = q.get('transport');
    return t === 'nostr' || t === 'mqtt' || t === 'torrent' || t === 'broadcast' ? t : null;
  } catch {
    return null;
  }
}

const initial: Settings = { ...DEFAULTS, ...readJSON<Partial<Settings>>(KEY, {}) };
if (!isTheme(initial.theme)) initial.theme = DEFAULTS.theme;
const forced = urlTransport();
if (forced) initial.transport = forced;

export const useSettings = create<Settings & { set(p: Partial<Settings>): void }>((set, get) => ({
  ...initial,
  set(patch) {
    set(patch);
    const { set: _s, ...rest } = { ...get(), ...patch };
    writeJSON(KEY, rest);
  },
}));
