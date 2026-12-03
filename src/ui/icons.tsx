import type { ReactNode, SVGProps } from 'react';
import { cn } from './cn';

/**
 * One consistent icon family for the app chrome, drawn like SF Symbols at the "medium" weight: a 24px
 * grid, 2.1px rounded strokes, generous rounded corners and optically centred glyphs.
 * The app uses no emoji: every symbol (games, roles, status, actions) is one of these line icons.
 * Icons are decorative by default (aria-hidden) — the control around them carries the label.
 */
type IconProps = SVGProps<SVGSVGElement> & { size?: number; label?: string };

function make(name: string, body: ReactNode, opts: { flip?: boolean } = {}) {
  function Icon({ size = 20, label, className, ...rest }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden={label ? undefined : true}
        role={label ? 'img' : undefined}
        aria-label={label}
        className={cn('shrink-0', opts.flip && 'flip-rtl', className)}
        {...rest}
      >
        {body}
      </svg>
    );
  }
  Icon.displayName = `Icon${name}`;
  return Icon;
}

// arrows point "forward" in reading direction; flip ones that must mirror in RTL
export const IconBack = make('Back', <path d="M14.5 4.5 7 12l7.5 7.5" />, { flip: true });
export const IconForward = make('Forward', <path d="M9.5 4.5 17 12l-7.5 7.5" />, { flip: true });
export const IconChevronDown = make('ChevronDown', <path d="M5 9l7 7 7-7" />);
export const IconClose = make(
  'Close',
  <>
    <path d="M17.5 6.5l-11 11" />
    <path d="M6.5 6.5l11 11" />
  </>,
);
export const IconPlus = make(
  'Plus',
  <>
    <path d="M4.5 12h15" />
    <path d="M12 4.5v15" />
  </>,
);
export const IconMinus = make('Minus', <path d="M4.5 12h15" />);
export const IconCheck = make('Check', <path d="M4.5 12.5l5 5L19.5 7" />);
export const IconSettings = make(
  'Settings',
  <>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </>,
);
export const IconSliders = make(
  'Sliders',
  <>
    <path d="M4 21v-7" />
    <path d="M4 10V3" />
    <path d="M12 21v-9" />
    <path d="M12 8V3" />
    <path d="M20 21v-5" />
    <path d="M20 12V3" />
    <path d="M2 14h4" />
    <path d="M10 8h4" />
    <path d="M18 16h4" />
  </>,
);
export const IconHelp = make(
  'Help',
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
    <path d="M12 17h.01" />
  </>,
);
export const IconInfo = make(
  'Info',
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </>,
);
export const IconAlert = make(
  'Alert',
  <>
    <path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </>,
);
export const IconGlobe = make(
  'Globe',
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
    <path d="M2 12h20" />
  </>,
);
export const IconKey = make(
  'Key',
  <>
    <circle cx="7.5" cy="15.5" r="5.5" />
    <path d="m21 2-9.6 9.6" />
    <path d="m15.5 7.5 3 3L22 7l-3-3" />
  </>,
);
// a modern phone: a tall rounded body, a Dynamic-Island pill at the top and side buttons
export const IconPhone = make(
  'Phone',
  <>
    <rect width="12.5" height="20" x="5.75" y="2" rx="3.25" />
    <path d="M10.25 4.75h3.5" strokeWidth={2.4} />
    <path d="M18.25 7.5v2.5" strokeWidth={1.6} />
    <path d="M5.75 6.75v1.5M5.75 9.5v1.5" strokeWidth={1.6} />
  </>,
);
export const IconPencil = make(
  'Pencil',
  <>
    <path d="M21.2 6.8a2.8 2.8 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8l-1.3 4.3a.5.5 0 0 0 .6.6l4.3-1.3a2 2 0 0 0 .8-.5z" />
    <path d="m15 5 4 4" />
  </>,
);
export const IconShare = make(
  'Share',
  <>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4" />
    <path d="m15.4 6.5-6.8 4" />
  </>,
);
export const IconCopy = make(
  'Copy',
  <>
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </>,
);
export const IconQr = make(
  'Qr',
  <>
    <rect width="5" height="5" x="3" y="3" rx="1" />
    <rect width="5" height="5" x="16" y="3" rx="1" />
    <rect width="5" height="5" x="3" y="16" rx="1" />
    <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
    <path d="M21 21v.01" />
    <path d="M12 7v3a2 2 0 0 1-2 2H7" />
    <path d="M3 12h.01" />
    <path d="M12 3h.01" />
    <path d="M12 16v.01" />
    <path d="M16 12h1" />
    <path d="M21 12v.01" />
    <path d="M12 21v-1" />
  </>,
);
export const IconLock = make(
  'Lock',
  <>
    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </>,
);
export const IconCrown = make(
  'Crown',
  <>
    <path d="M11.6 3.3a.5.5 0 0 1 .9 0l2.9 5.6a1 1 0 0 0 1.5.3l4.3-3.7a.5.5 0 0 1 .8.5l-2.8 10.2a1 1 0 0 1-1 .7H5.8a1 1 0 0 1-1-.7L2 6a.5.5 0 0 1 .8-.5l4.3 3.7a1 1 0 0 0 1.5-.3z" />
    <path d="M5 21h14" />
  </>,
);
export const IconUsers = make(
  'Users',
  <>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.9" />
    <path d="M16 3.1a4 4 0 0 1 0 7.8" />
  </>,
);
export const IconUserPlus = make(
  'UserPlus',
  <>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M19 8v6" />
    <path d="M22 11h-6" />
  </>,
);
export const IconWifiOff = make(
  'WifiOff',
  <>
    <path d="M12 20h.01" />
    <path d="M8.5 16.4a5 5 0 0 1 7 0" />
    <path d="M2 8.8a15 15 0 0 1 4.2-2.6" />
    <path d="M22 8.8a15 15 0 0 0-11.3-3.8" />
    <path d="M5 12.9a10 10 0 0 1 5.2-2.7" />
    <path d="M19 12.9a10 10 0 0 0-2.3-1.6" />
    <path d="m2 2 20 20" />
  </>,
);
export const IconDoor = make(
  'Door',
  <>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </>,
  { flip: true },
);
// a media sign, not a direction: it points right in Persian too (like every player app)
export const IconPlay = make(
  'Play',
  <path d="M6 3.9v16.2a1 1 0 0 0 1.5.9l13-8.1a1 1 0 0 0 0-1.8l-13-8.1A1 1 0 0 0 6 3.9" />,
);
export const IconStop = make('Stop', <rect width="14" height="14" x="5" y="5" rx="2" />);
export const IconRepeat = make(
  'Repeat',
  <>
    <path d="m17 2 4 4-4 4" />
    <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
    <path d="m7 22-4-4 4-4" />
    <path d="M21 13v1a4 4 0 0 1-4 4H3" />
  </>,
);
export const IconHome = make(
  'Home',
  <>
    <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
    <path d="M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6a2 2 0 0 1 .7 1.5v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </>,
);
export const IconEye = make(
  'Eye',
  <>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12" />
    <circle cx="12" cy="12" r="3" />
  </>,
);
export const IconTrash = make(
  'Trash',
  <>
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </>,
);
export const IconDownload = make(
  'Download',
  <>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="m7 10 5 5 5-5" />
    <path d="M12 15V3" />
  </>,
);
export const IconUndo = make(
  'Undo',
  <>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </>,
  { flip: true },
);
export const IconTrophy = make(
  'Trophy',
  <>
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.7V17c0 .6-.5 1-1 1.2C7.8 18.8 7 20.2 7 22" />
    <path d="M14 14.7V17c0 .6.5 1 1 1.2 1.2.6 2 2 2 3.8" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0z" />
  </>,
);
export const IconSparkles = make(
  'Sparkles',
  <>
    <path d="M9.9 15.5a2 2 0 0 0-1.4-1.4L2.4 12.5a.5.5 0 0 1 0-1l6.1-1.6a2 2 0 0 0 1.4-1.4l1.6-6.1a.5.5 0 0 1 1 0l1.6 6.1a2 2 0 0 0 1.4 1.4l6.1 1.6a.5.5 0 0 1 0 1l-6.1 1.6a2 2 0 0 0-1.4 1.4l-1.6 6.1a.5.5 0 0 1-1 0z" />
    <path d="M20 3v4" />
    <path d="M22 5h-4" />
  </>,
);
export const IconMoon = make('Moon', <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9" />);
export const IconSun = make(
  'Sun',
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.9 4.9 1.4 1.4" />
    <path d="m17.7 17.7 1.4 1.4" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.3 17.7-1.4 1.4" />
    <path d="m19.1 4.9-1.4 1.4" />
  </>,
);
export const IconVolume = make(
  'Volume',
  <>
    <path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z" />
    <path d="M16 9a5 5 0 0 1 0 6" />
    <path d="M19.4 18.4a9 9 0 0 0 0-12.7" />
  </>,
);
export const IconVibrate = make(
  'Vibrate',
  <>
    <path d="m2 8 2 2-2 2 2 2-2 2" />
    <path d="m22 8-2 2 2 2-2 2 2 2" />
    <rect width="8" height="14" x="8" y="5" rx="1" />
  </>,
);
export const IconLanguage = make(
  'Language',
  <>
    <path d="m5 8 6 6" />
    <path d="m4 14 6-6 2-3" />
    <path d="M2 5h12" />
    <path d="M7 2h1" />
    <path d="m22 22-5-10-5 10" />
    <path d="M14 18h6" />
  </>,
);
export const IconGraduation = make(
  'Graduation',
  <>
    <path d="M21.4 10.9a1 1 0 0 0 0-1.8L12.8 5.2a2 2 0 0 0-1.7 0L2.6 9.1a1 1 0 0 0 0 1.8l8.6 3.9a2 2 0 0 0 1.7 0z" />
    <path d="M22 10v6" />
    <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
  </>,
);
export const IconGamepad = make(
  'Gamepad',
  <>
    <path d="M6 11h4" />
    <path d="M8 9v4" />
    <path d="M15 12h.01" />
    <path d="M18 10h.01" />
    <path d="M17.3 5H6.7a4 4 0 0 0-4 3.6L2 14.3A3 3 0 0 0 5 17.7a3 3 0 0 0 2.2-.9l1.4-1.4a2 2 0 0 1 1.4-.6h4a2 2 0 0 1 1.4.6l1.4 1.4a3 3 0 0 0 2.2.9 3 3 0 0 0 3-3.4l-.7-5.7A4 4 0 0 0 17.3 5" />
  </>,
);
export const IconWifi = make(
  'Wifi',
  <>
    <path d="M12 20h.01" />
    <path d="M2 8.8a15 15 0 0 1 20 0" />
    <path d="M5 12.9a10 10 0 0 1 14 0" />
    <path d="M8.5 16.4a5 5 0 0 1 7 0" />
  </>,
);
export const IconBan = make(
  'Ban',
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="m4.9 4.9 14.2 14.2" />
  </>,
);
export const IconGithub = make(
  'Github',
  <>
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.1-1.3-.3-2.5-1-3.5.3-1.2.3-2.4 0-3.5 0 0-1 0-3 1.5-2.6-.5-5.4-.5-8 0C6 2 5 2 5 2c-.3 1.2-.3 2.4 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.4.5-.7 1-.8 1.7s-.3 1.1-.2 1.8v4" />
    <path d="M9 18c-4.5 2-5-2-7-2" />
  </>,
);
export const IconMessage = make('Message', <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />, { flip: true });
export const IconGrid = make(
  'Grid',
  <>
    <rect width="7" height="7" x="3" y="3" rx="1.5" />
    <rect width="7" height="7" x="14" y="3" rx="1.5" />
    <rect width="7" height="7" x="3" y="14" rx="1.5" />
    <rect width="7" height="7" x="14" y="14" rx="1.5" />
  </>,
);
export const IconCards = make(
  'Cards',
  <>
    <rect width="12" height="17" x="9" y="5" rx="2" transform="rotate(8 15 13.5)" />
    <path d="M7.5 19.2 5.3 19A2 2 0 0 1 3.5 16.8L4.7 4.8A2 2 0 0 1 6.9 3l6 .6a2 2 0 0 1 1.7 1.4" />
  </>,
);
export const IconDice = make(
  'Dice',
  <>
    <rect width="18" height="18" x="3" y="3" rx="3" />
    <path d="M8 8h.01" />
    <path d="M16 8h.01" />
    <path d="M12 12h.01" />
    <path d="M8 16h.01" />
    <path d="M16 16h.01" />
  </>,
);
export const IconFlame = make(
  'Flame',
  <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4.1 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.2.3 1.7 1.3 2.7 2.5 2.7" />,
);
export const IconSkull = make(
  'Skull',
  <>
    <path d="M8 22v-3.3A7.9 7.9 0 0 1 4 12a8 8 0 0 1 16 0 7.9 7.9 0 0 1-4 6.7V22z" />
    <path d="M10 22v-2" />
    <path d="M14 22v-2" />
    <circle cx="9" cy="12" r="1.5" />
    <circle cx="15" cy="12" r="1.5" />
  </>,
);
export const IconClock = make(
  'Clock',
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </>,
);
export const IconX = make(
  'X',
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="m15 9-6 6" />
    <path d="m9 9 6 6" />
  </>,
);
export const IconThumbDown = make(
  'ThumbDown',
  <>
    <path d="M17 14V2" />
    <path d="M9 18.1 10 14H4.2a2 2 0 0 1-1.9-2.6l2.3-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.8a2 2 0 0 0-1.7 1L12 22a3.1 3.1 0 0 1-3-3.9" />
  </>,
);
export const IconScale = make(
  'Scale',
  <>
    <path d="m16 16 3-8 3 8c-.9.7-1.9 1-3 1s-2.1-.3-3-1" />
    <path d="m2 16 3-8 3 8c-.9.7-1.9 1-3 1s-2.1-.3-3-1" />
    <path d="M7 21h10" />
    <path d="M12 3v18" />
    <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
  </>,
);
export const IconHand = make(
  'Hand',
  <>
    <path d="M18 11V6a2 2 0 0 0-4 0v5" />
    <path d="M14 10V4a2 2 0 0 0-4 0v6" />
    <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15" />
  </>,
);
export const IconTarget = make(
  'Target',
  <>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </>,
);
