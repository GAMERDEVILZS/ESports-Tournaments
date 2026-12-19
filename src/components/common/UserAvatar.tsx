import React, { useEffect, useState } from 'react';
import { getInitials, resolveAvatarSrc } from '../../data/avatars';

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  googlePhotoUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-xl',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatarUrl,
  googlePhotoUrl,
  size = 'md',
  className = '',
}) => {
  const src = resolveAvatarSrc(avatarUrl, googlePhotoUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !imgFailed;

  return (
    <div
      className={`rounded-full overflow-hidden shrink-0 border border-white/[0.12] bg-[#131d30] flex items-center justify-center font-display font-bold text-cyan-200 select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {showImage ? (
        <img
          src={src!}
          alt={`${name} avatar`}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
};
