import React from 'react';
import { ArrowUpRight, CheckCircle2, Clock, Eye, Lock } from 'lucide-react';
import { useCountdown } from '../../hooks/useCountdown';
import type { Tournament } from '../../types/esports';
import { MediaFrame } from '../common/MediaFrame';

interface TournamentCardProps {
  tournament: Tournament;
  isAdmin?: boolean;
  previewOnly?: boolean;
  onJoin: (tournament: Tournament) => void;
  onOpenLobby: (tournament: Tournament) => void;
}

export const TournamentCard: React.FC<TournamentCardProps> = ({
  tournament,
  isAdmin = false,
  previewOnly = false,
  onJoin,
  onOpenLobby,
}) => {
  const countdown = useCountdown(tournament.startTime);
  const fillPct = Math.min(100, Math.round((tournament.filledSlots / tournament.maxSlots) * 100));
  const isFull = tournament.filledSlots >= tournament.maxSlots;

  const gameAccentClass =
    tournament.game === 'Clash of Clans'
      ? 'text-emerald-400'
      : tournament.game === 'Free Fire MAX'
      ? 'text-cyan-300'
      : 'text-sky-300';

  return (
    <article className="group flex flex-col rounded-2xl bg-[#0e1522] border border-white/[0.08] hover:border-white/[0.16] overflow-hidden transition-colors">
      <div className="relative aspect-[16/9] w-full overflow-hidden">
        <MediaFrame
          src={tournament.bannerImage}
          alt={`${tournament.title} — ${tournament.game}`}
          gameHint={tournament.game}
          className="w-full h-full"
          imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0e1522] via-[#0e1522]/35 to-transparent" />
        {previewOnly && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#09111f]/90 border border-cyan-400/35 text-[10px] font-semibold text-cyan-200 uppercase tracking-wider backdrop-blur-sm">
            <Eye className="w-3 h-3" />
            <span>Preview</span>
          </span>
        )}
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-xs font-medium">
          <span className={gameAccentClass}>{tournament.game}</span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-100">
            <Clock className="w-3.5 h-3.5 text-cyan-300" />
            <span>{countdown.formatted}</span>
          </span>
        </div>
      </div>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-400">
          <span className="text-slate-200 font-medium">{tournament.format}</span>
          <span aria-hidden="true">·</span>
          <span>{tournament.mode === 'CS (Clash Squad)' ? 'CS 4v4' : tournament.mode}</span>
          <span aria-hidden="true">·</span>
          <span>{tournament.entryType}</span>
          {tournament.sponsor && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300">{tournament.sponsor}</span>
            </>
          )}
        </div>

        <h3 className="mt-2 font-display text-[22px] font-bold leading-snug text-slate-100">
          {tournament.title}
        </h3>

        <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-white/[0.06] pt-4">
          <div>
            <p className="text-xs text-slate-400">Prize pool</p>
            <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-slate-100">
              {tournament.prizePool}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">Map</p>
            <p className="mt-0.5 text-xs font-medium text-slate-200 truncate max-w-[140px]">
              {tournament.map}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400">Filled slots</span>
            <span className="font-mono tabular-nums text-slate-200">
              {tournament.filledSlots}/{tournament.maxSlots} {tournament.slotUnit}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                fillPct >= 85 ? 'bg-emerald-400' : 'bg-cyan-400'
              }`}
              style={{ width: `${fillPct}%` }}
            />
          </div>
        </div>

        <div className="mt-5 pt-1 flex items-center gap-2.5 mt-auto">
          {previewOnly ? (
            <button
              type="button"
              onClick={() => onJoin(tournament)}
              className="flex-1 min-h-[44px] rounded-xl bg-white/[0.06] hover:bg-cyan-400/15 border border-white/[0.14] hover:border-cyan-400/40 text-slate-100 hover:text-cyan-200 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
              <span>Sign In to Join</span>
            </button>
          ) : tournament.joinedByUser ? (
            <button
              type="button"
              onClick={() => onOpenLobby(tournament)}
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-400/15 border border-emerald-400/35 text-emerald-300 hover:bg-emerald-400/25 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Enter Lobby</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isFull && !isAdmin}
              onClick={() => onJoin(tournament)}
              className="flex-1 min-h-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              {isFull ? (isAdmin ? 'Force Join (Admin)' : 'Slots Full') : 'Join Now'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenLobby(tournament)}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-white/[0.1] bg-[#131c2e] hover:bg-[#182338] text-slate-300 hover:text-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            aria-label={
              previewOnly
                ? `Sign in to open match lobby for ${tournament.title}`
                : `View match lobby for ${tournament.title}`
            }
            title={previewOnly ? 'Sign in to open match lobby' : 'View match lobby'}
          >
            {previewOnly ? <Lock className="w-4 h-4 text-slate-400" /> : <ArrowUpRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </article>
  );
};
