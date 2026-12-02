import { create } from 'zustand';
import { readJSON, writeJSON } from '@/lib/storage';

export type Lang = 'fa' | 'en';
export type TransportKind = 'nostr' | 'mqtt' | 'torrent' | 'broadcast';

/**
 * Colour themes (tokens in styles.css). `tone` picks the family accent set and the browser's
 * color-scheme; `bar` is the status-bar colour (meta theme-color); `swatch` previews it in settings.
 */
export const THEMES = {
  dark: { tone: 'dark', bar: '#000000', swatch: ['#000000', '#1c1c1e', '#0a84ff'] },
  light: { tone: 'light', bar: '#f2f2f7', swatch: ['#f2f2f7', '#ffffff', '#007aff'] },
  amoled: { tone: 'dark', bar: '#000000', swatch: ['#000000', '#101012', '#0a84ff'] },
  ocean: { tone: 'dark', bar: '#041016', swatch: ['#041016', '#142e39', '#64d2ff'] },
  forest: { tone: 'dark', bar: '#08100b', swatch: ['#08100b', '#1b2b21', '#30d158'] },
  sunset: { tone: 'dark', bar: '#160a12', swatch: ['#160a12', '#341b2a', '#ff9f0a'] },
  sand: { tone: 'light', bar: '#f4efe5', swatch: ['#f4efe5', '#fdfbf6', '#a2845e'] },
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
