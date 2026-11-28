import React from 'react';
import { AVATARS, FrameId } from '../shared/catalog';

export const LudoLogo: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'lg' }) => {
  const dim = size === 'lg' ? 56 : 36;
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer Octagonal Crest */}
        <polygon
          points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20"
          fill="#18181b"
          stroke="#f59e0b"
          strokeWidth="2.5"
        />
        {/* 4 Ludo Quadrant Jewels */}
        <rect x="14" y="14" width="15" height="15" rx="3" fill="#ef4444" />
        <rect x="35" y="14" width="15" height="15" rx="3" fill="#10b981" />
        <rect x="14" y="35" width="15" height="15" rx="3" fill="#3b82f6" />
        <rect x="35" y="35" width="15" height="15" rx="3" fill="#f59e0b" />
        {/* Center Isometric Die Diamond */}
        <polygon points="32,18 46,32 32,46 18,32" fill="#fafaf9" stroke="#18181b" strokeWidth="2" />
        <circle cx="32" cy="32" r="4" fill="#d97706" />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-extrabold tracking-tight text-stone-900 dark:text-stone-50 ${
            size === 'lg' ? 'text-4xl sm:text-5xl' : 'text-xl'
          }`}
        >
          LUDO
        </span>
      </div>
    </div>
  );
};

interface PlayerAvatarProps {
  avatarId: string;
  frameId?: FrameId | string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatarId,
  frameId = 'none',
  name,
  size = 'md',
  online,
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  const avatar = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];

  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7 text-[10px]'
      : size === 'sm'
      ? 'w-9 h-9 text-xs'
      : size === 'lg'
      ? 'w-16 h-16 text-lg'
      : 'w-11 h-11 text-sm';

  const frameRing =
    frameId === 'gold_filigree'
      ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-zinc-950'
      : frameId === 'diamond_halo'
      ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-zinc-950'
      : frameId === 'emerald_crest'
      ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-zinc-950'
      : frameId === 'bronze_ring'
      ? 'ring-2 ring-amber-700'
      : 'ring-1 ring-zinc-300 dark:ring-zinc-700';

  return (
    <div className={`relative inline-flex shrink-0 rounded-full ${sizeClass} ${frameRing}`}>
      {avatar.imageUrl && !imgFailed ? (
        <img
          src={avatar.imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full rounded-full object-cover"
        />
      ) : (
        <div
          className={`w-full h-full rounded-full bg-gradient-to-br ${avatar.gradient} flex items-center justify-center font-bold text-white`}
        >
          {avatar.monogram}
        </div>
      )}
      {typeof online === 'boolean' && (
        <span
          title={online ? 'Online' : 'Offline'}
          className={`absolute -bottom-0.5 -end-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-zinc-950 ${
            online ? 'bg-emerald-500' : 'bg-zinc-500'
          }`}
        />
      )}
    </div>
  );
};
