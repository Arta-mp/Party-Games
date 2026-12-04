import { ArrowCounterClockwiseIcon as ArrowCounterClockwise } from '@phosphor-icons/react/ArrowCounterClockwise';
import { ArrowsClockwiseIcon as ArrowsClockwise } from '@phosphor-icons/react/ArrowsClockwise';
import { CardsIcon as Cards } from '@phosphor-icons/react/Cards';
import { CaretDownIcon as CaretDown } from '@phosphor-icons/react/CaretDown';
import { CaretLeftIcon as CaretLeft } from '@phosphor-icons/react/CaretLeft';
import { CaretRightIcon as CaretRight } from '@phosphor-icons/react/CaretRight';
import { ChatCircleIcon as ChatCircle } from '@phosphor-icons/react/ChatCircle';
import { CheckIcon as Check } from '@phosphor-icons/react/Check';
import { ClockIcon as Clock } from '@phosphor-icons/react/Clock';
import { CopyIcon as Copy } from '@phosphor-icons/react/Copy';
import { CrosshairIcon as Crosshair } from '@phosphor-icons/react/Crosshair';
import { CrownIcon as Crown } from '@phosphor-icons/react/Crown';
import { DeviceMobileIcon as DeviceMobile } from '@phosphor-icons/react/DeviceMobile';
import { DiceFiveIcon as DiceFive } from '@phosphor-icons/react/DiceFive';
import { DownloadSimpleIcon as DownloadSimple } from '@phosphor-icons/react/DownloadSimple';
import { EyeIcon as Eye } from '@phosphor-icons/react/Eye';
import { FireIcon as Fire } from '@phosphor-icons/react/Fire';
import { GameControllerIcon as GameController } from '@phosphor-icons/react/GameController';
import { GearSixIcon as GearSix } from '@phosphor-icons/react/GearSix';
import { GithubLogoIcon as GithubLogo } from '@phosphor-icons/react/GithubLogo';
import { GlobeIcon as Globe } from '@phosphor-icons/react/Globe';
import { GraduationCapIcon as GraduationCap } from '@phosphor-icons/react/GraduationCap';
import { HandIcon as Hand } from '@phosphor-icons/react/Hand';
import { HouseIcon as House } from '@phosphor-icons/react/House';
import { InfoIcon as Info } from '@phosphor-icons/react/Info';
import { KeyIcon as Key } from '@phosphor-icons/react/Key';
import { LockIcon as Lock } from '@phosphor-icons/react/Lock';
import { MinusIcon as Minus } from '@phosphor-icons/react/Minus';
import { MoonIcon as Moon } from '@phosphor-icons/react/Moon';
import { PencilSimpleIcon as PencilSimple } from '@phosphor-icons/react/PencilSimple';
import { PlayIcon as Play } from '@phosphor-icons/react/Play';
import { PlusIcon as Plus } from '@phosphor-icons/react/Plus';
import { ProhibitIcon as Prohibit } from '@phosphor-icons/react/Prohibit';
import { QrCodeIcon as QrCode } from '@phosphor-icons/react/QrCode';
import { QuestionIcon as Question } from '@phosphor-icons/react/Question';
import { ScalesIcon as Scales } from '@phosphor-icons/react/Scales';
import { ShareNetworkIcon as ShareNetwork } from '@phosphor-icons/react/ShareNetwork';
import { SignOutIcon as SignOut } from '@phosphor-icons/react/SignOut';
import { SkullIcon as Skull } from '@phosphor-icons/react/Skull';
import { SlidersHorizontalIcon as SlidersHorizontal } from '@phosphor-icons/react/SlidersHorizontal';
import { SparkleIcon as Sparkle } from '@phosphor-icons/react/Sparkle';
import { SpeakerHighIcon as SpeakerHigh } from '@phosphor-icons/react/SpeakerHigh';
import { StopIcon as Stop } from '@phosphor-icons/react/Stop';
import { SquaresFourIcon as SquaresFour } from '@phosphor-icons/react/SquaresFour';
import { SunIcon as Sun } from '@phosphor-icons/react/Sun';
import { ThumbsDownIcon as ThumbsDown } from '@phosphor-icons/react/ThumbsDown';
import { TranslateIcon as Translate } from '@phosphor-icons/react/Translate';
import { TrashIcon as Trash } from '@phosphor-icons/react/Trash';
import { TrophyIcon as Trophy } from '@phosphor-icons/react/Trophy';
import { UserPlusIcon as UserPlus } from '@phosphor-icons/react/UserPlus';
import { UsersIcon as Users } from '@phosphor-icons/react/Users';
import { VibrateIcon as Vibrate } from '@phosphor-icons/react/Vibrate';
import { WarningIcon as Warning } from '@phosphor-icons/react/Warning';
import { WifiHighIcon as WifiHigh } from '@phosphor-icons/react/WifiHigh';
import { WifiSlashIcon as WifiSlash } from '@phosphor-icons/react/WifiSlash';
import { XIcon as X } from '@phosphor-icons/react/X';
import { XCircleIcon as XCircle } from '@phosphor-icons/react/XCircle';
import type { Icon as PhosphorIcon, IconWeight } from '@phosphor-icons/react/lib';
import type { SVGProps } from 'react';
import { cn } from './cn';

/**
 * The app's icons: one family, Phosphor (a maintained set, so every glyph shares one grid, stroke and
 * optical size; hand-drawn paths never quite match their neighbours). Chrome uses the bold weight;
 * small icons inside tinted tiles use `weight="fill"`, as Apple's Settings icons do (thin outlines go
 * wiry at that size). The app uses no emoji: every symbol is one of these.
 * Icons are decorative by default (aria-hidden): the control around them carries the label.
 */
export type IconProps = Omit<SVGProps<SVGSVGElement>, 'ref'> & {
  size?: number;
  label?: string;
  weight?: IconWeight;
};

function make(name: string, Glyph: PhosphorIcon, opts: { flip?: boolean } = {}) {
  function Icon({ size = 20, label, className, weight = 'bold', ...rest }: IconProps) {
    return (
      <Glyph
        size={size}
        weight={weight}
        aria-hidden={label ? undefined : true}
        role={label ? 'img' : undefined}
        aria-label={label}
        // .flip-rtl mirrors directional glyphs with a plain transform (works on old Android WebViews)
        className={cn('shrink-0', opts.flip && 'flip-rtl', className)}
        {...rest}
      />
    );
  }
  Icon.displayName = `Icon${name}`;
  return Icon;
}

// arrows point "forward" in reading direction; flip ones that must mirror in RTL
export const IconBack = make('Back', CaretLeft, { flip: true });
export const IconForward = make('Forward', CaretRight, { flip: true });
export const IconChevronDown = make('ChevronDown', CaretDown);
export const IconClose = make('Close', X);
export const IconPlus = make('Plus', Plus);
export const IconMinus = make('Minus', Minus);
export const IconCheck = make('Check', Check);
export const IconSettings = make('Settings', GearSix);
export const IconSliders = make('Sliders', SlidersHorizontal);
export const IconHelp = make('Help', Question);
export const IconInfo = make('Info', Info);
export const IconAlert = make('Alert', Warning);
export const IconGlobe = make('Globe', Globe);
export const IconKey = make('Key', Key);
export const IconPhone = make('Phone', DeviceMobile);
export const IconPencil = make('Pencil', PencilSimple);
export const IconShare = make('Share', ShareNetwork);
export const IconCopy = make('Copy', Copy);
export const IconQr = make('Qr', QrCode);
export const IconLock = make('Lock', Lock);
export const IconCrown = make('Crown', Crown);
export const IconUsers = make('Users', Users);
export const IconUserPlus = make('UserPlus', UserPlus);
export const IconWifiOff = make('WifiOff', WifiSlash);
export const IconDoor = make('Door', SignOut, { flip: true });
// a media sign, not a direction: it points right in Persian too (like every player app)
export const IconPlay = make('Play', Play);
export const IconStop = make('Stop', Stop);
export const IconRepeat = make('Repeat', ArrowsClockwise);
export const IconHome = make('Home', House);
export const IconEye = make('Eye', Eye);
export const IconTrash = make('Trash', Trash);
export const IconDownload = make('Download', DownloadSimple);
export const IconUndo = make('Undo', ArrowCounterClockwise, { flip: true });
export const IconTrophy = make('Trophy', Trophy);
export const IconSparkles = make('Sparkles', Sparkle);
export const IconMoon = make('Moon', Moon);
export const IconSun = make('Sun', Sun);
export const IconVolume = make('Volume', SpeakerHigh);
export const IconVibrate = make('Vibrate', Vibrate);
export const IconLanguage = make('Language', Translate);
export const IconGraduation = make('Graduation', GraduationCap);
export const IconGamepad = make('Gamepad', GameController);
export const IconWifi = make('Wifi', WifiHigh);
export const IconBan = make('Ban', Prohibit);
export const IconGithub = make('Github', GithubLogo);
export const IconMessage = make('Message', ChatCircle, { flip: true });
export const IconGrid = make('Grid', SquaresFour);
export const IconCards = make('Cards', Cards);
export const IconDice = make('Dice', DiceFive);
export const IconFlame = make('Flame', Fire);
export const IconSkull = make('Skull', Skull);
export const IconClock = make('Clock', Clock);
export const IconX = make('X', XCircle);
export const IconThumbDown = make('ThumbDown', ThumbsDown);
export const IconScale = make('Scale', Scales);
export const IconHand = make('Hand', Hand);
export const IconTarget = make('Target', Crosshair);
