import {
  ArrowDown,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Download,
  ImagePlus,
  Maximize2,
  Mic,
  Plus,
  Quote,
  Reply,
  Square,
  Trash2,
  Feather,
  FileText,
  X
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PaneIconName } from '../types';

const PANE_ICONS: Record<PaneIconName, LucideIcon> = {
  previous: ChevronLeft,
  next: ChevronRight,
  expand: Maximize2,
  close: X,
  menu: ChevronDown,
  delete: Trash2,
  quote: Quote,
  reply: Reply,
  simplify: Feather,
  down: ArrowDown,
  image: ImagePlus,
  microphone: Mic,
  deeper: CornerDownRight,
  stop: Square,
  plus: Plus,
  camera: Camera,
  send: ArrowUp,
  download: Download,
  file: FileText
};

interface PaneIconProps {
  name: PaneIconName;
}

export const PaneIcon = ({ name }: PaneIconProps) => {
  const Icon = PANE_ICONS[name];
  return <Icon className="cpane-icon" size={16} strokeWidth={1.75} aria-hidden />;
};
