import React, { useMemo, useState } from 'react';
import { MEDIA_ASSETS } from '../../data/mockData';
import type { EntryType, GameTitle, MatchFormat, MatchMode, Tournament } from '../../types/esports';
import { MediaFrame } from '../common/MediaFrame';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { TournamentCard } from './TournamentCard';

interface TournamentsFeedProps {
  tournaments: Tournament[];
  loading?: boolean;
  isAdmin?: boolean;
  previewOnly?: boolean;
  seeding?: boolean;
  onSeedTournaments?: () => void;
  onOpenAuth?: () => void;
  onJoin: (tournament: Tournament) => void;
  onOpenLobby: (tournament: Tournament) => void;
  onGoToProfile: () => void;
}

const GAME_FILTERS: ('All' | GameTitle)[] = ['All', 'BGMI', 'Free Fire MAX', 'Clash of Clans'];
const FORMAT_FILTERS: ('All' | MatchFormat)[] = ['All', 'Solo', 'Duo', 'Trio', 'Squad'];
const MODE_FILTERS: ('All' | MatchMode)[] = ['All', 'BR / Long Map', 'CS (Clash Squad)', 'Clan War'];
const ENTRY_FILTERS: ('All' | EntryType)[] = ['All', 'Free', 'Sponsor-Funded', 'Unpaid/Scrims'];

export const TournamentsFeed: React.FC<TournamentsFeedProps> = ({
  tournaments,
  loading = false,
  isAdmin = false,
  previewOnly = false,
  seeding = false,
  onSeedTournaments,
  onOpenAuth,
  onJoin,
  onOpenLobby,
  onGoToProfile,
}) => {
  const [gameFilter, setGameFilter] = useState<'All' | GameTitle>('All');
  const [formatFilter, setFormatFilter] = useState<'All' | MatchFormat>('All');
  const [modeFilter, setModeFilter] = useState<'All' | MatchMode>('All');
  const [entryFilter, setEntryFilter] = useState<'All' | EntryType>('All');

  const filtered = useMemo(() => {
    return tournaments.filter((t) => {
      const matchGame = gameFilter === 'All' || t.game === gameFilter;
      const matchFormat = formatFilter === 'All' || t.format === formatFilter;
      const matchMode = modeFilter === 'All' || t.mode === modeFilter;
      const matchEntry = entryFilter === 'All' || t.entryType === entryFilter;
      return matchGame && matchFormat && matchMode && matchEntry;
    });
  }, [tournaments, gameFilter, formatFilter, modeFilter, entryFilter]);

  const totalPrizeNumeric = tournaments.reduce((sum, t) => {
    const digits = t.prizePool.replace(/[^\d]/g, '');
    return sum + (digits ? Number(digits) : 0);
  }, 0);
  const totalPrizeValue = `₹${totalPrizeNumeric.toLocaleString('en-IN')}`;
  const totalOpenSlots = tournaments.reduce(
    (sum, t) => sum + Math.max(0, t.maxSlots - t.filledSlots),
    0
  );
  const joinedCount = tournaments.filter((t) => t.joinedByUser).length;

  const hasFilters =
    gameFilter !== 'All' ||
    formatFilter !== 'All' ||
    modeFilter !== 'All' ||
    entryFilter !== 'All';

  const resetFilters = () => {
    setGameFilter('All');
    setFormatFilter('All');
    setModeFilter('All');
    setEntryFilter('All');
  };

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0e1522]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <p className="text-xs font-medium text-cyan-300 tracking-wide">
              Solo · Duo · Trio · Squad · CS 4v4 · Bermuda & Long Map
            </p>
            <h1 className="mt-2.5 font-display text-4xl sm:text-5xl font-bold leading-[1.06] text-slate-100 max-w-xl">
              Verified mobile tournaments built for every lobby size
            </h1>
            <p className="mt-3.5 text-sm sm:text-base text-slate-300/90 leading-relaxed max-w-lg">
              Host 48-player or 100-player Solo rooms, Duo, Trio, Squad Bermuda/Long Map series, and Clash Squad knockouts with verified UIDs and locked room keys.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#tournament-list"
                className="min-h-[44px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-sm font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap"
              >
                Browse Tournaments
              </a>
              <button
                type="button"
                onClick={previewOnly && onOpenAuth ? onOpenAuth : onGoToProfile}
                className="min-h-[44px] px-5 rounded-xl border border-white/[0.14] bg-white/[0.03] hover:bg-white/[0.08] text-slate-100 text-sm font-medium inline-flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer"
              >
                {previewOnly ? 'Sign In to Unlock' : 'Link Game IDs'}
              </button>
              <PWAInstallButton compact />
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-full">
            <MediaFrame
              src={MEDIA_ASSETS.heroArena}
              alt="Competitive mobile esports tournament main stage"
              className="w-full h-full lg:absolute lg:inset-0"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0e1522] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0e1522] lg:via-[#0e1522]/30 lg:to-transparent" />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-white/[0.08] divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-white/[0.08] bg-[#0b111d]/60 rounded-xl overflow-hidden">
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Active prize pools</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-100">
            {totalPrizeValue}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Live tournaments</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-100">
            {tournaments.length}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Open slots left</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold tabular-nums text-cyan-300">
            {totalOpenSlots}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">
            {previewOnly ? 'Access mode' : 'Your registered lobbies'}
          </p>
          <p
            className={`mt-1 font-display text-2xl sm:text-3xl font-bold tabular-nums ${
              previewOnly ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {previewOnly ? 'Preview Only' : joinedCount}
          </p>
        </div>
      </section>

      {previewOnly && (
        <section className="rounded-2xl border border-cyan-400/30 bg-cyan-400/[0.07] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-cyan-100">
              Preview Mode — Verified Members Only for Full Access
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              Browse sample tournaments and formats below. Sign in with a verified Google account to join matches, unlock lobbies, create squads, or chat with the assistant.
            </p>
          </div>
          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[40px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs shrink-0 transition-colors cursor-pointer"
            >
              Sign In with Google
            </button>
          )}
        </section>
      )}

      <section id="tournament-list" className="scroll-mt-24 space-y-5">
        <div className="space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0e1522] border border-white/[0.08] overflow-x-auto no-scrollbar">
              {GAME_FILTERS.map((g) => {
                const active = gameFilter === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGameFilter(g)}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-300 hover:text-slate-100 hover:bg-white/[0.05]'
                    }`}
                  >
                    {g === 'Free Fire MAX' ? 'Free Fire' : g === 'Clash of Clans' ? 'CoC' : g}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0e1522] border border-white/[0.08] overflow-x-auto no-scrollbar">
              {ENTRY_FILTERS.map((entry) => {
                const active = entryFilter === entry;
                return (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setEntryFilter(entry)}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#182338] text-emerald-300'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    {entry === 'All' ? 'All Entries' : entry}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0e1522] border border-white/[0.08] overflow-x-auto no-scrollbar">
              {FORMAT_FILTERS.map((fmt) => {
                const active = formatFilter === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormatFilter(fmt)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#182338] text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    {fmt === 'All' ? 'All Formats' : fmt}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0e1522] border border-white/[0.08] overflow-x-auto no-scrollbar">
              {MODE_FILTERS.map((mode) => {
                const active = modeFilter === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setModeFilter(mode)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#182338] text-emerald-300'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    {mode === 'All'
                      ? 'All Modes'
                      : mode === 'CS (Clash Squad)'
                      ? 'CS 4v4'
                      : mode}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-10 text-center">
            <p className="text-sm text-slate-400">Loading tournaments from database…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-10 text-center">
            <p className="font-display text-2xl font-bold text-slate-200">
              {tournaments.length === 0 ? 'No tournaments published yet' : 'No matching tournaments'}
            </p>
            <p className="mt-1.5 text-sm text-slate-400">
              {tournaments.length === 0
                ? 'Admins can create a tournament in the Admin Panel or add sample events below.'
                : 'Reset your filters to view open Solo, Duo, Trio, Squad, and CS lobbies.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[44px] px-5 rounded-xl bg-cyan-400 text-slate-950 text-sm font-semibold hover:bg-cyan-300 transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              {tournaments.length === 0 && isAdmin && onSeedTournaments && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={onSeedTournaments}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                >
                  {seeding ? 'Adding Sample Events…' : 'Seed Sample Tournaments'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((tournament) => (
              <TournamentCard
                key={tournament.id}
                tournament={tournament}
                isAdmin={isAdmin}
                previewOnly={previewOnly}
                onJoin={onJoin}
                onOpenLobby={onOpenLobby}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
