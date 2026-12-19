import React from 'react';
import type { AppView, UserProfile } from '../../types/esports';
import { getRoleMeta } from '../../utils/roles';
import { UserAvatar } from '../common/UserAvatar';
import { AudioControl } from './AudioControl';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: UserProfile | null;
  showAdmin?: boolean;
  onOpenAuth: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'feed', label: 'Tournaments' },
  { id: 'lobby', label: 'Lobby' },
  { id: 'squads', label: 'Squads' },
  { id: 'profile', label: 'Profile' },
  { id: 'admin', label: 'Admin' },
];

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  user,
  showAdmin = false,
  onOpenAuth,
}) => {
  const navItems = NAV_ITEMS.filter((item) => item.id !== 'admin' || showAdmin);

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#070b12]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        <button
          type="button"
          data-sfx="nav"
          onClick={() => onNavigate('feed')}
          className="font-display text-2xl font-bold tracking-tight text-slate-100 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
        >
          FragGrid
        </button>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-sfx="nav"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm ${
                  isActive
                    ? 'text-cyan-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-cyan-400" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <AudioControl />
          {user ? (() => {
            const roleMeta = getRoleMeta(user.role || (user.isAdmin ? 'admin' : 'player'));
            return (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className={`pl-1.5 pr-3.5 py-1.5 min-h-[40px] rounded-lg border ${roleMeta.borderClass} ${roleMeta.surfaceClass} hover:brightness-110 text-xs font-semibold text-slate-100 inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400`}
              >
                <UserAvatar
                  name={user.name || user.handle}
                  avatarUrl={user.avatarUrl}
                  googlePhotoUrl={user.googlePhotoUrl}
                  size="xs"
                  className={roleMeta.borderClass}
                />
                <span>{user.handle}</span>
                {roleMeta.id !== 'player' && (
                  <span className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold ${roleMeta.textClass}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${roleMeta.dotClass}`} />
                    <span>{roleMeta.label}</span>
                  </span>
                )}
              </button>
            );
          })() : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 min-h-[40px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
