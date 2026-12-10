import type { Icon } from '@phosphor-icons/react/lib';
import { ArrowsLeftRightIcon } from '@phosphor-icons/react/ArrowsLeftRight';
import { BankIcon } from '@phosphor-icons/react/Bank';
import { BinocularsIcon } from '@phosphor-icons/react/Binoculars';
import { BriefcaseIcon } from '@phosphor-icons/react/Briefcase';
import { CompassIcon } from '@phosphor-icons/react/Compass';
import { CrosshairIcon } from '@phosphor-icons/react/Crosshair';
import { CrownIcon } from '@phosphor-icons/react/Crown';
import { CrownSimpleIcon } from '@phosphor-icons/react/CrownSimple';
import { DetectiveIcon } from '@phosphor-icons/react/Detective';
import { EyeIcon } from '@phosphor-icons/react/Eye';
import { FingerprintIcon } from '@phosphor-icons/react/Fingerprint';
import { FirstAidIcon } from '@phosphor-icons/react/FirstAid';
import { FlaskIcon } from '@phosphor-icons/react/Flask';
import { HandGrabbingIcon } from '@phosphor-icons/react/HandGrabbing';
import { HandHeartIcon } from '@phosphor-icons/react/HandHeart';
import { HandshakeIcon } from '@phosphor-icons/react/Handshake';
import { HouseIcon } from '@phosphor-icons/react/House';
import { KnifeIcon } from '@phosphor-icons/react/Knife';
import { LightningIcon } from '@phosphor-icons/react/Lightning';
import { LockKeyIcon } from '@phosphor-icons/react/LockKey';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/MagnifyingGlass';
import { MaskHappyIcon } from '@phosphor-icons/react/MaskHappy';
import { MoonStarsIcon } from '@phosphor-icons/react/MoonStars';
import { PawPrintIcon } from '@phosphor-icons/react/PawPrint';
import { QuestionIcon } from '@phosphor-icons/react/Question';
import { ScrollIcon } from '@phosphor-icons/react/Scroll';
import { ShieldIcon } from '@phosphor-icons/react/Shield';
import { ShieldCheckIcon } from '@phosphor-icons/react/ShieldCheck';
import { SparkleIcon } from '@phosphor-icons/react/Sparkle';
import { SpeakerSlashIcon } from '@phosphor-icons/react/SpeakerSlash';
import { StethoscopeIcon } from '@phosphor-icons/react/Stethoscope';
import { SwordIcon } from '@phosphor-icons/react/Sword';
import { SyringeIcon } from '@phosphor-icons/react/Syringe';
import { TargetIcon } from '@phosphor-icons/react/Target';
import { UserIcon } from '@phosphor-icons/react/User';
import { UserSwitchIcon } from '@phosphor-icons/react/UserSwitch';

/**
 * One line icon per built-in role (spy, insider, mafia, werewolf), from the app's icon family so roles
 * read like the rest of the UI. Ids are the roles' own ids; a role without an entry (a custom role)
 * keeps its first letter on the card.
 */
export const ROLE_ICONS: Record<string, Icon> = {
  // spy
  spy: DetectiveIcon,
  citizen: UserIcon,
  infiltrator: UserSwitchIcon,
  blank: QuestionIcon,
  witness: EyeIcon,
  // insider
  guide: CompassIcon,
  insider: FingerprintIcon,
  common: MagnifyingGlassIcon,
  // mafia: town
  doctor: FirstAidIcon,
  detective: MagnifyingGlassIcon,
  sniper: BinocularsIcon,
  professional: TargetIcon,
  bodyguard: ShieldCheckIcon,
  mayor: BankIcon,
  watson: StethoscopeIcon,
  leon: CrosshairIcon,
  kane: ScrollIcon,
  constantine: HandHeartIcon,
  commando: ShieldIcon,
  guard: LockKeyIcon,
  gunner: LightningIcon,
  // mafia: mafia
  godfather: CrownIcon,
  'dr-lecter': SyringeIcon,
  mafia: KnifeIcon,
  silencer: SpeakerSlashIcon,
  negotiator: HandshakeIcon,
  matador: SwordIcon,
  'saul-goodman': BriefcaseIcon,
  boss: CrownSimpleIcon,
  'hostage-taker': HandGrabbingIcon,
  // independents
  jester: MaskHappyIcon,
  nostradamus: SparkleIcon,
  zodiac: MoonStarsIcon,
  // werewolf
  villager: HouseIcon,
  seer: EyeIcon,
  witch: FlaskIcon,
  hunter: CrosshairIcon,
  werewolf: PawPrintIcon,
  swapper: ArrowsLeftRightIcon,
};

export const roleIcon = (id: string | null | undefined): Icon | null =>
  id ? (ROLE_ICONS[id] ?? null) : null;
