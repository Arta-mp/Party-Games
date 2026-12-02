import { create } from 'zustand';
import { readJSON, writeJSON } from '@/lib/storage';

export type Lang = 'fa' | 'en';
export type TransportKind = 'nostr' | 'mqtt' | 'torrent' | 'broadcast';

/**
 * Colour themes (tokens in styles.css). 	one picks the family accent set and the browser's
 * color-scheme; ar is the status-bar colour (meta theme-color); swatch previews it in settings.
 */
export const THEMES = {
  dark: { tone: 'dark', bar: '#141311', swatch: ['#141311', '#252320', '#f0b654'] },
  light: { tone: 'light', bar: '#f7f6f3', swatch: ['#f7f6f3', '#ffffff', '#b07000'] },
  amoled: { tone: 'dark', bar: '#000000', swatch: ['#000000', '#17171c', '#f0b654'] },
  ocean: { tone: 'dark', bar: '#060d19', swatch: ['#060d19', '#15253d', '#48d6ff'] },
  forest: { tone: 'dark', bar: '#080f0b', swatch: ['#080f0b', '#19291f', '#aae846'] },
  sunset: { tone: 'dark', bar: '#150911', swatch: ['#150911', '#34182a', '#ff914d'] },
  sand: { tone: 'light', bar: '#f7f1e6', swatch: ['#f7f1e6', '#fffcf6', '#b04e23'] },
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
