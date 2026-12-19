import React, { useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import type { GameTitle } from '../../types/esports';

interface MediaFrameProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  gameHint?: GameTitle;
}

export const MediaFrame: React.FC<MediaFrameProps> = ({
  src,
  alt,
  className = '',
  imgClassName = '',
  gameHint,
}) => {
  const [failed, setFailed] = useState(false);

  const fallbackBg =
    gameHint === 'Clash of Clans'
      ? 'from-[#0d1f1b] via-[#0e1522] to-[#070b12]'
      : gameHint === 'Free Fire MAX'
      ? 'from-[#0d1b29] via-[#0e1522] to-[#070b12]'
      : 'from-[#101c2d] via-[#0e1522] to-[#070b12]';

  if (failed || !src) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${fallbackBg} flex items-center justify-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex flex-col items-center gap-2 text-slate-400">
          <Gamepad2 className="w-7 h-7 text-cyan-400/70" strokeWidth={1.5} />
          <span className="text-xs font-medium tracking-wide text-slate-400">
            {gameHint || 'Tournament Match'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0b111d] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
};
