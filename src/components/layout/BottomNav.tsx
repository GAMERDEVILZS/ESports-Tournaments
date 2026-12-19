import React from 'react';
import {
  LayoutGrid,
  ShieldCheck,
  Swords,
  UserCircle2,
  Users,
} from 'lucide-react';
import type { AppView } from '../../types/esports';

interface BottomNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  showAdmin?: boolean;
}

const MOBILE_TABS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: 'feed', label: 'Events', icon: LayoutGrid },
  { id: 'lobby', label: 'Lobby', icon: Swords },
  { id: 'squads', label: 'Squads', icon: Users },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeView,
  onNavigate,
  showAdmin = false,
}) => {
  const tabs = MOBILE_TABS.filter((tab) => tab.id !== 'admin' || showAdmin);

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#070b12]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
    >
      <div className={`grid ${tabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'} h-16 items-center`}>
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-sfx="nav"
              onClick={() => onNavigate(tab.id)}
              className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.75} />
              <span className="text-[11px] font-medium tracking-tight mt-1 whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
