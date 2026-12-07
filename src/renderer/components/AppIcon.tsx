import React from 'react';
import {
  ArrowUp,
  Bell,
  Calendar,
  ChevronRight,
  FileText,
  GraduationCap,
  Home,
  Layers,
  MessageSquarePlus,
  Play,
  Plus,
  Search,
  Sparkles,
  SquarePen,
  Trash2,
  User,
  X,
  Pause,
  Pin,
  Check,
  RotateCcw,
  KeyRound,
  AlertCircle,
  Loader2,
  Mic,
  Volume2,
  VolumeX,
  Settings,
  Square,
} from 'lucide-react';

export type StitchIconName =
  | 'home'
  | 'calendar_today'
  | 'layers'
  | 'auto_awesome'
  | 'school'
  | 'description'
  | 'person'
  | 'add'
  | 'notifications'
  | 'chevron_right'
  | 'play_arrow'
  | 'pause'
  | 'reset'
  | 'add_comment'
  | 'arrow_upward'
  | 'edit_square'
  | 'search'
  | 'trash'
  | 'close'
  | 'check'
  | 'key'
  | 'alert'
  | 'spinner'
  | 'mic'
  | 'volume_up'
  | 'volume_off'
  | 'pin'
  | 'settings'
  | 'stop';

interface AppIconProps {
  name: StitchIconName;
  size?: number;
  filled?: boolean;
  className?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 20,
  filled = false,
  className = '',
}) => {
  const strokeWidth = 1.9;
  const fillColor = filled ? 'currentColor' : 'none';

  switch (name) {
    case 'home':
      return <Home size={size} strokeWidth={strokeWidth} fill={fillColor} className={className} />;
    case 'calendar_today':
      return <Calendar size={size} strokeWidth={strokeWidth} className={className} />;
    case 'layers':
      return <Layers size={size} strokeWidth={strokeWidth} fill={fillColor} className={className} />;
    case 'auto_awesome':
      return <Sparkles size={size} strokeWidth={strokeWidth} fill={fillColor} className={className} />;
    case 'school':
      return <GraduationCap size={size} strokeWidth={strokeWidth} fill={fillColor} className={className} />;
    case 'description':
      return <FileText size={size} strokeWidth={strokeWidth} className={className} />;
    case 'person':
      return <User size={size} strokeWidth={strokeWidth} fill={fillColor} className={className} />;
    case 'add':
      return <Plus size={size} strokeWidth={2.2} className={className} />;
    case 'notifications':
      return <Bell size={size} strokeWidth={strokeWidth} className={className} />;
    case 'chevron_right':
      return <ChevronRight size={size} strokeWidth={strokeWidth} className={className} />;
    case 'play_arrow':
      return <Play size={size} strokeWidth={strokeWidth} fill="currentColor" className={className} />;
    case 'pause':
      return <Pause size={size} strokeWidth={strokeWidth} fill="currentColor" className={className} />;
    case 'reset':
      return <RotateCcw size={size} strokeWidth={strokeWidth} className={className} />;
    case 'add_comment':
      return <MessageSquarePlus size={size} strokeWidth={strokeWidth} className={className} />;
    case 'arrow_upward':
      return <ArrowUp size={size} strokeWidth={2.2} className={className} />;
    case 'edit_square':
      return <SquarePen size={size} strokeWidth={strokeWidth} className={className} />;
    case 'search':
      return <Search size={size} strokeWidth={strokeWidth} className={className} />;
    case 'trash':
      return <Trash2 size={size} strokeWidth={strokeWidth} className={className} />;
    case 'close':
      return <X size={size} strokeWidth={strokeWidth} className={className} />;
    case 'check':
      return <Check size={size} strokeWidth={2.2} className={className} />;
    case 'key':
      return <KeyRound size={size} strokeWidth={strokeWidth} className={className} />;
    case 'alert':
      return <AlertCircle size={size} strokeWidth={strokeWidth} className={className} />;
    case 'spinner':
      return <Loader2 size={size} strokeWidth={strokeWidth} className={`animate-spin ${className}`} />;
    case 'mic':
      return <Mic size={size} strokeWidth={strokeWidth} className={className} />;
    case 'volume_up':
      return <Volume2 size={size} strokeWidth={strokeWidth} className={className} />;
    case 'volume_off':
      return <VolumeX size={size} strokeWidth={strokeWidth} className={className} />;
    case 'pin':
      return <Pin size={size} strokeWidth={strokeWidth} fill={fillColor} className={className} />;
    case 'settings':
      return <Settings size={size} strokeWidth={strokeWidth} className={className} />;
    case 'stop':
      return <Square size={size} strokeWidth={strokeWidth} fill="currentColor" className={className} />;
  }
};
