import React from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Compass,
  Crown,
  Flag,
  Flame,
  Gift,
  Globe,
  Hammer,
  Heart,
  Layers,
  Lock,
  Medal,
  MessageSquare,
  Puzzle,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import type { AchievementDefinition, AchievementIconKey } from '../services/achievementsService';
import { SquareSoccerBallIcon } from './SquareSoccerBallIcon';

export const AchievementIcon: React.FC<{
  iconKey: AchievementIconKey;
  className?: string;
  color?: string;
  size?: number;
}> = ({ iconKey, className = 'w-6 h-6', color, size }) => {
  if (iconKey === 'soccer') {
    return <SquareSoccerBallIcon className={className} />;
  }
  const style = color ? { color } : undefined;
  const props = { className, style };
  switch (iconKey) {
    case 'hammer':
      return <Hammer {...props} />;
    case 'layers':
      return <Layers {...props} />;
    case 'trophy':
      return <Trophy {...props} />;
    case 'crown':
      return <Crown {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'gift':
      return <Gift {...props} />;
    case 'flag':
      return <Flag {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'globe':
      return <Globe {...props} />;
    case 'puzzle':
      return <Puzzle {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'medal':
      return <Medal {...props} />;
    case 'message':
      return <MessageSquare {...props} />;
    case 'coins':
      return <Coins {...props} />;
    case 'star':
      return <Star {...props} />;
    default:
      return <Award {...props} />;
  }
};

export const AchievementEmblem: React.FC<{
  achievement: AchievementDefinition;
  unlocked?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}> = ({ achievement, unlocked = true, size = 'md' }) => {
  const outer =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl border-2'
      : size === 'md'
      ? 'w-14 h-14 rounded-2xl border-2'
      : size === 'lg'
      ? 'w-20 h-20 rounded-2xl border-[3px]'
      : 'w-28 h-28 rounded-3xl border-4';

  const iconCls =
    size === 'sm'
      ? 'w-4 h-4'
      : size === 'md'
      ? 'w-7 h-7'
      : size === 'lg'
      ? 'w-10 h-10'
      : 'w-14 h-14';

  const soccerSize = size === 'sm' ? 20 : size === 'md' ? 30 : size === 'lg' ? 42 : 58;

  if (!unlocked) {
    return (
      <div
        className={`${outer} shrink-0 flex items-center justify-center bg-[#f2caa2] dark:bg-[#3d1c0a] border-[#8c4b1e] dark:border-[#783c14]`}
      >
        <Lock className={`${iconCls} text-[#7a3f18] dark:text-[#b87444]`} />
      </div>
    );
  }

  return (
    <div
      className={`${outer} shrink-0 flex items-center justify-center border-[#291002] dark:border-[#ffd2a3] outline outline-2 outline-offset-2`}
      style={{
        backgroundColor: achievement.badgeBg,
        outlineColor: achievement.badgeBg,
      }}
    >
      <AchievementIcon
        iconKey={achievement.iconKey}
        className={iconCls}
        color={achievement.badgeInk}
        size={soccerSize}
      />
    </div>
  );
};

export const AchievementProfileChip: React.FC<{
  achievement: AchievementDefinition;
  onClick?: () => void;
}> = ({ achievement, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title={`${achievement.title}: ${achievement.description}`}
    className="group flex items-center gap-1.5 px-2 py-1 rounded-xl border-2 border-[#291002] dark:border-[#ffd2a3] outline outline-1 outline-offset-1 cursor-pointer transition hover:scale-105"
    style={{
      backgroundColor: achievement.badgeBg,
      outlineColor: achievement.badgeBg,
      color: achievement.badgeInk,
    }}
  >
    <AchievementIcon
      iconKey={achievement.iconKey}
      className="w-3.5 h-3.5 shrink-0"
      color={achievement.badgeInk}
      size={15}
    />
    <span className="text-[10px] font-black leading-none whitespace-nowrap">
      {achievement.title}
    </span>
  </button>
);
