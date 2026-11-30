/* eslint-disable import/no-duplicates -- Lucide's distinct per-icon modules share one TypeScript declaration, so the resolver incorrectly treats them as duplicates. */
import House from 'lucide-react/icons/house';
import Store from 'lucide-react/icons/store';
import CalendarDays from 'lucide-react/icons/calendar-days';
import CalendarCheck from 'lucide-react/icons/calendar-check';
import MapPin from 'lucide-react/icons/map-pin';
import Zap from 'lucide-react/icons/zap';
import ArrowRight from 'lucide-react/icons/arrow-right';
import Menu from 'lucide-react/icons/menu';
import UserRound from 'lucide-react/icons/user-round';
import UsersRound from 'lucide-react/icons/users-round';
import Mail from 'lucide-react/icons/mail';
import LogOut from 'lucide-react/icons/log-out';
import ChevronRight from 'lucide-react/icons/chevron-right';
import Search from 'lucide-react/icons/search';
import Scissors from 'lucide-react/icons/scissors';
import Phone from 'lucide-react/icons/phone';
import Check from 'lucide-react/icons/check';
import CircleCheck from 'lucide-react/icons/circle-check';
import CircleX from 'lucide-react/icons/circle-x';
import ShieldCheck from 'lucide-react/icons/shield-check';
import History from 'lucide-react/icons/history';
import Info from 'lucide-react/icons/info';
import CreditCard from 'lucide-react/icons/credit-card';
import ArrowLeftRight from 'lucide-react/icons/arrow-left-right';
import Layers from 'lucide-react/icons/layers';
import Coffee from 'lucide-react/icons/coffee';
import Megaphone from 'lucide-react/icons/megaphone';
import Pause from 'lucide-react/icons/pause';
import Play from 'lucide-react/icons/play';
import Trash2 from 'lucide-react/icons/trash-2';
import Save from 'lucide-react/icons/save';
import RefreshCw from 'lucide-react/icons/refresh-cw';
import Image from 'lucide-react/icons/image';
import Pencil from 'lucide-react/icons/pencil';
import Crown from 'lucide-react/icons/crown';
import UserRoundPlus from 'lucide-react/icons/user-round-plus';
import EllipsisVertical from 'lucide-react/icons/ellipsis-vertical';
import Ellipsis from 'lucide-react/icons/ellipsis';
import Clock from 'lucide-react/icons/clock';
import Eye from 'lucide-react/icons/eye';
import EyeOff from 'lucide-react/icons/eye-off';
import LockKeyhole from 'lucide-react/icons/lock-keyhole';
import Flag from 'lucide-react/icons/flag';
import Coins from 'lucide-react/icons/coins';
import Star from 'lucide-react/icons/star';
import Heart from 'lucide-react/icons/heart';
import ChevronDown from 'lucide-react/icons/chevron-down';
import ChevronUp from 'lucide-react/icons/chevron-up';
import ChevronLeft from 'lucide-react/icons/chevron-left';
import X from 'lucide-react/icons/x';
import CircleAlert from 'lucide-react/icons/circle-alert';
import CircleHelp from 'lucide-react/icons/circle-help';
import Banknote from 'lucide-react/icons/banknote';
import CalendarClock from 'lucide-react/icons/calendar-clock';
import ExternalLink from 'lucide-react/icons/external-link';
import Wallet from 'lucide-react/icons/wallet';
import Upload from 'lucide-react/icons/upload';
import Camera from 'lucide-react/icons/camera';
import MapPinned from 'lucide-react/icons/map-pinned';
import Navigation from 'lucide-react/icons/navigation';
import LocateFixed from 'lucide-react/icons/locate-fixed';
import GripVertical from 'lucide-react/icons/grip-vertical';
import ZoomIn from 'lucide-react/icons/zoom-in';
import Undo2 from 'lucide-react/icons/undo-2';
import SlidersHorizontal from 'lucide-react/icons/sliders-horizontal';
import FileText from 'lucide-react/icons/file-text';
import Copy from 'lucide-react/icons/copy';
import MessageCircle from 'lucide-react/icons/message-circle';
import UserRoundX from 'lucide-react/icons/user-round-x';
import Plus from 'lucide-react/icons/plus';
import Minus from 'lucide-react/icons/minus';
import ChartNoAxesColumn from 'lucide-react/icons/chart-no-axes-column';
import List from 'lucide-react/icons/list';
import Database from 'lucide-react/icons/database';
import Share2 from 'lucide-react/icons/share-2';
import Bell from 'lucide-react/icons/bell';
import QrCode from 'lucide-react/icons/qr-code';
import Settings2 from 'lucide-react/icons/settings-2';
import type { LucideProps } from 'lucide-react/types';
/* eslint-enable import/no-duplicates */

const icons = {
  home: House,
  shop: Store,
  calendar: CalendarDays,
  reservations: CalendarCheck,
  pin: MapPin,
  bolt: Zap,
  arrow: ArrowRight,
  menu: Menu,
  user: UserRound,
  users: UsersRound,
  mail: Mail,
  logout: LogOut,
  chevron: ChevronRight,
  search: Search,
  scissors: Scissors,
  phone: Phone,
  check: Check,
  success: CircleCheck,
  cancel: CircleX,
  shield: ShieldCheck,
  history: History,
  info: Info,
  card: CreditCard,
  switch: ArrowLeftRight,
  layers: Layers,
  coffee: Coffee,
  publish: Megaphone,
  pause: Pause,
  play: Play,
  trash: Trash2,
  save: Save,
  refresh: RefreshCw,
  image: Image,
  pencil: Pencil,
  crown: Crown,
  add: UserRoundPlus,
  more: EllipsisVertical,
  dots: Ellipsis,
  clock: Clock,
  eye: Eye,
  'eye-off': EyeOff,
  lock: LockKeyhole,
  flag: Flag,
  coins: Coins,
  star: Star,
  heart: Heart,
  down: ChevronDown,
  up: ChevronUp,
  previous: ChevronLeft,
  next: ChevronRight,
  close: X,
  warning: CircleAlert,
  help: CircleHelp,
  cash: Banknote,
  reschedule: CalendarClock,
  external: ExternalLink,
  wallet: Wallet,
  upload: Upload,
  camera: Camera,
  map: MapPinned,
  navigation: Navigation,
  locate: LocateFixed,
  grip: GripVertical,
  zoom: ZoomIn,
  refund: Undo2,
  filter: SlidersHorizontal,
  document: FileText,
  copy: Copy,
  message: MessageCircle,
  'no-show': UserRoundX,
  plus: Plus,
  minus: Minus,
  chart: ChartNoAxesColumn,
  list: List,
  database: Database,
  share: Share2,
  bell: Bell,
  qr: QrCode,
  settings: Settings2,
} as const;
export type UiIconName = keyof typeof icons;
export const uiIconNames = Object.keys(icons) as UiIconName[];

// One Web-only icon family. Labels remain on the enclosing accessible control.
export function UiIcon({
  name,
  size = 20,
  ...props
}: Omit<LucideProps, 'name' | 'strokeWidth'> & { name: UiIconName }) {
  const Icon = icons[name];
  return (
    <Icon
      {...props}
      size={size}
      strokeWidth={1.8}
      aria-hidden="true"
      focusable="false"
      data-bx-icon={name}
    />
  );
}
