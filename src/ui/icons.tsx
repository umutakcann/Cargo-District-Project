/* OTOMATİK ÜRETİLDİ — tools/ui-icons.mjs. 3.40.0 arayüz ikonları: lucide-react ile aynı adlar ve özellikler. */
import { createElement, forwardRef, type SVGProps } from 'react';
import { UI_ICONS } from './uiIcons.generated';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> { size?: number | string; strokeWidth?: number | string; absoluteStrokeWidth?: boolean }
export type LucideIcon = ReturnType<typeof make>;

function make(name: string) {
  const C = forwardRef<SVGSVGElement, IconProps>(({ size = 24, strokeWidth = 2, absoluteStrokeWidth: _a, className, ...rest }, ref) => (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className ? 'ui-icon ' + className : 'ui-icon'}
      aria-hidden={rest['aria-label'] ? undefined : true} data-icon={name} {...rest}>
      {UI_ICONS[name].map(([tag, a], i) => createElement(tag, { key: i, ...a }))}
    </svg>
  ));
  C.displayName = name;
  return C;
}

export const ArrowBigUpDash = make('ArrowBigUpDash');
export const ArrowLeft = make('ArrowLeft');
export const ArrowRight = make('ArrowRight');
export const ArrowUpCircle = make('ArrowUpCircle');
export const ArrowUpRight = make('ArrowUpRight');
export const BadgeCheck = make('BadgeCheck');
export const Banknote = make('Banknote');
export const Building2 = make('Building2');
export const Camera = make('Camera');
export const Check = make('Check');
export const ChevronDown = make('ChevronDown');
export const CircleAlert = make('CircleAlert');
export const CircleCheck = make('CircleCheck');
export const CircleX = make('CircleX');
export const Clock = make('Clock');
export const Cloud = make('Cloud');
export const CloudRain = make('CloudRain');
export const Coins = make('Coins');
export const Compass = make('Compass');
export const Copy = make('Copy');
export const CornerDownRight = make('CornerDownRight');
export const Crosshair = make('Crosshair');
export const Download = make('Download');
export const Eraser = make('Eraser');
export const Eye = make('Eye');
export const EyeOff = make('EyeOff');
export const Factory = make('Factory');
export const FerrisWheel = make('FerrisWheel');
export const FileText = make('FileText');
export const Flame = make('Flame');
export const FlaskConical = make('FlaskConical');
export const Flower2 = make('Flower2');
export const FolderOpen = make('FolderOpen');
export const Gift = make('Gift');
export const GraduationCap = make('GraduationCap');
export const Hammer = make('Hammer');
export const Hand = make('Hand');
export const HardDrive = make('HardDrive');
export const HeartPulse = make('HeartPulse');
export const History = make('History');
export const Home = make('Home');
export const House = make('House');
export const Info = make('Info');
export const Landmark = make('Landmark');
export const Languages = make('Languages');
export const ListChecks = make('ListChecks');
export const Loader2 = make('Loader2');
export const LocateFixed = make('LocateFixed');
export const Lock = make('Lock');
export const Mail = make('Mail');
export const Map = make('Map');
export const MapPin = make('MapPin');
export const Menu = make('Menu');
export const MessageCircle = make('MessageCircle');
export const Milestone = make('Milestone');
export const Moon = make('Moon');
export const MoreHorizontal = make('MoreHorizontal');
export const Move = make('Move');
export const Navigation2 = make('Navigation2');
export const OctagonAlert = make('OctagonAlert');
export const Package = make('Package');
export const Paintbrush = make('Paintbrush');
export const Pause = make('Pause');
export const Pencil = make('Pencil');
export const Plane = make('Plane');
export const Play = make('Play');
export const Plus = make('Plus');
export const Recycle = make('Recycle');
export const RefreshCw = make('RefreshCw');
export const Repeat2 = make('Repeat2');
export const RotateCcw = make('RotateCcw');
export const RotateCw = make('RotateCw');
export const Route = make('Route');
export const Save = make('Save');
export const Settings = make('Settings');
export const Shield = make('Shield');
export const ShieldCheck = make('ShieldCheck');
export const Ship = make('Ship');
export const ShoppingBag = make('ShoppingBag');
export const ShoppingBasket = make('ShoppingBasket');
export const Smartphone = make('Smartphone');
export const Smile = make('Smile');
export const Sprout = make('Sprout');
export const Star = make('Star');
export const Sun = make('Sun');
export const Target = make('Target');
export const Ticket = make('Ticket');
export const Trash2 = make('Trash2');
export const Trees = make('Trees');
export const Truck = make('Truck');
export const Undo2 = make('Undo2');
export const Upload = make('Upload');
export const Users = make('Users');
export const UtensilsCrossed = make('UtensilsCrossed');
export const Volume2 = make('Volume2');
export const VolumeX = make('VolumeX');
export const Wand2 = make('Wand2');
export const Warehouse = make('Warehouse');
export const Wrench = make('Wrench');
export const X = make('X');
export const Zap = make('Zap');
