'use client';

import * as React from 'react';
import { cn } from '../lib/utils.js';
import {
  type LucideIcon,
  Activity,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bell,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  Clock3,
  CodeXml,
  Copy,
  Droplets,
  Ellipsis,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Headphones,
  House,
  Image,
  Infinity,
  Languages,
  Link,
  MapPin,
  Mic,
  Minus,
  Monitor,
  Moon,
  MoveHorizontal,
  Palette,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shapes,
  SignalHigh,
  SignalLow,
  SignalMedium,
  SlidersHorizontal,
  Smartphone,
  Sparkle,
  Sparkles,
  Sun,
  Table2,
  TextCursorInput,
  TriangleAlert,
  Volume2,
  X,
} from 'lucide-react';

// Named imports keep the icon set finite in both Git installs and the single-file CDN build.
const defineIcons = <K extends string>(icons: Record<K, LucideIcon>) => icons;
const glyphs = defineIcons({
  activity: Activity,
  'arrow-right': ArrowRight,
  'arrow-up': ArrowUp,
  'arrow-up-right': ArrowUpRight,
  bell: Bell,
  bookmark: Bookmark,
  'calendar-days': CalendarDays,
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  'chevrons-up-down': ChevronsUpDown,
  'circle-alert': CircleAlert,
  'circle-check': CircleCheck,
  'circle-x': CircleX,
  clock: Clock,
  'clock-3': Clock3,
  'code-xml': CodeXml,
  copy: Copy,
  droplets: Droplets,
  ellipsis: Ellipsis,
  eye: Eye,
  'eye-off': EyeOff,
  'file-text': FileText,
  'grip-vertical': GripVertical,
  headphones: Headphones,
  house: House,
  image: Image,
  infinity: Infinity,
  languages: Languages,
  link: Link,
  'map-pin': MapPin,
  mic: Mic,
  minus: Minus,
  monitor: Monitor,
  moon: Moon,
  'move-horizontal': MoveHorizontal,
  palette: Palette,
  pencil: Pencil,
  play: Play,
  plus: Plus,
  'refresh-cw': RefreshCw,
  'rotate-ccw': RotateCcw,
  search: Search,
  settings: Settings,
  shapes: Shapes,
  'signal-high': SignalHigh,
  'signal-low': SignalLow,
  'signal-medium': SignalMedium,
  'sliders-horizontal': SlidersHorizontal,
  smartphone: Smartphone,
  sparkle: Sparkle,
  sparkles: Sparkles,
  sun: Sun,
  'table-2': Table2,
  'text-cursor-input': TextCursorInput,
  'triangle-alert': TriangleAlert,
  'volume-2': Volume2,
  x: X,
});

/** Lucide names included with Morphic. */
export type IconName = keyof typeof glyphs;
/** Names supported by Icon, in alphabetical order. */
export const iconNames: readonly IconName[] = Object.freeze(Object.keys(glyphs) as IconName[]);

export interface IconProps extends Omit<React.SVGProps<SVGSVGElement>, 'name' | 'ref' | 'children'> {
  name: IconName;
  /** Width and height in CSS pixels or a length such as "1em". Defaults to 18. */
  size?: number | string;
  /** Supply only when the image carries meaning on its own. Name an icon button on the button. */
  label?: string;
}

/** A decorative icon by default. Give it a label to expose a standalone image. */
export const Icon = React.forwardRef<SVGSVGElement, IconProps>(function Icon(
  {
    name,
    size = 18,
    label,
    className,
    'aria-label': ariaLabel = label,
    'aria-labelledby': labelledBy,
    ...props
  },
  ref,
) {
  const Glyph = glyphs[name];
  const labelled = Boolean(ariaLabel || labelledBy);
  return (
    <Glyph
      ref={ref}
      size={size}
      className={cn('mp-icon', className)}
      strokeWidth={1.9}
      focusable="false"
      role={labelled ? 'img' : undefined}
      aria-hidden={labelled ? undefined : true}
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
      data-slot="icon"
      {...props}
    />
  );
});
