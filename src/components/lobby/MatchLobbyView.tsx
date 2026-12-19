import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Upload,
} from 'lucide-react';
import { useCountdown } from '../../hooks/useCountdown';
import {
  fetchRoomCredentials,
  subscribeMatchResults,
  subscribeRegistrationsForTournament,
  type TournamentRoomCredentials,
} from '../../services/firestoreService';
import type { PointsRow, RegisteredTeam, Tournament, UserProfile } from '../../types/esports';
import { canManageEvents } from '../../utils/roles';
import { MediaFrame } from '../common/MediaFrame';
import { LiveTranslatorPanel } from './LiveTranslatorPanel';

interface MatchLobbyViewProps {
  tournaments: Tournament[];
  selectedTournamentId: string;
  user: UserProfile | null;
  onOpenAuth: () => void;
  onSelectTournament: (id: string) => void;
  onJoinTournament: (tournament: Tournament) => void;
  onGoToScoreMatch: () => void;
}

export const MatchLobbyView: React.FC<MatchLobbyViewProps> = ({
  tournaments,
  selectedTournamentId,
  user,
  onOpenAuth,
  onSelectTournament,
  onJoinTournament,
  onGoToScoreMatch,
}) => {
  const tournament =
    tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0] || null;

  const countdown = useCountdown(tournament ? tournament.startTime : Date.now() + 60 * 60 * 1000);

  const [registeredTeams, setRegisteredTeams] = useState<RegisteredTeam[]>([]);
  const [pointsTable, setPointsTable] = useState<PointsRow[]>([]);
  const [roomState, setRoomState] = useState<
    | { status: 'loading' }
    | { status: 'locked' }
    | { status: 'unlocked'; creds: TournamentRoomCredentials }
  >({ status: 'locked' });
  const [refreshTick, setRefreshTick] = useState(0);
  const [copiedField, setCopiedField] = useState<'id' | 'pw' | null>(null);
  const [activeTab, setActiveTab] = useState<'teams' | 'standings' | 'rules' | 'translate'>('teams');

  const tournamentId = tournament?.id || '';
  const isRegistered = Boolean(tournament?.joinedByUser);
  const effectiveRole = user?.role || (user?.isAdmin ? 'admin' : 'player');
  const isAdmin = canManageEvents(effectiveRole);
  const isRevealWindowReached = countdown.isUnlockWindow;

  useEffect(() => {
    if (!tournamentId) {
      setRegisteredTeams([]);
      return;
    }
    if (!user) {
      setRegisteredTeams([]);
      return;
    }
    const unsub = subscribeRegistrationsForTournament(tournamentId, (teams) => {
      setRegisteredTeams(teams);
    });
    return () => unsub();
  }, [tournamentId, user]);

  useEffect(() => {
    if (!tournamentId) {
      setPointsTable([]);
      return;
    }
    const unsub = subscribeMatchResults(tournamentId, (table) => {
      setPointsTable(table);
    });
    return () => unsub();
  }, [tournamentId]);

  useEffect(() => {
    if (!tournamentId || !user) {
      setRoomState({ status: 'locked' });
      return;
    }
    let active = true;
    setRoomState({ status: 'loading' });
    fetchRoomCredentials(tournamentId)
      .then((res) => {
        if (!active) return;
        setRoomState(res);
      })
      .catch(() => {
        if (!active) return;
        setRoomState({ status: 'locked' });
      });
    return () => {
      active = false;
    };
  }, [tournamentId, user, isRegistered, isRevealWindowReached, refreshTick]);

  if (!tournament) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-10 text-center space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-100">Match Lobby</h1>
        <p className="text-sm text-slate-400">
          No tournaments are available yet. Create or seed an event to inspect its lobby.
        </p>
      </div>
    );
  }

  const handleCopy = (value: string, field: 'id' | 'pw') => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  const lockReason = !user
    ? 'Sign in with Google and register to access room credentials.'
    : !isRegistered && !isAdmin
    ? 'Only registered players in this tournament can view room credentials.'
    : !isRevealWindowReached && !isAdmin
    ? 'Credentials stay locked by database security rules until 15 minutes before match start.'
    : 'Room credentials are not released yet.';

  const isUnlocked = roomState.status === 'unlocked';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-100">
            Match Lobby
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Protected room credentials, registered roster slots, rules, and live standings.
          </p>
        </div>

        <label className="block sm:min-w-[280px]">
          <span className="sr-only">Select tournament lobby</span>
          <select
            value={tournament.id}
            onChange={(e) => onSelectTournament(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#0e1522] border border-white/[0.12] px-3.5 text-sm font-medium text-slate-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
          >
            {tournaments.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#0e1522]">
                {t.game} — {t.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0e1522]">
        <div className="relative h-44 sm:h-52 w-full">
          <MediaFrame
            src={tournament.bannerImage}
            alt={tournament.title}
            gameHint={tournament.game}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e1522] via-[#0e1522]/60 to-[#0e1522]/20" />
          <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center flex-wrap gap-2 text-xs text-slate-300">
                <span className="text-cyan-300 font-medium">{tournament.game}</span>
                <span aria-hidden="true">·</span>
                <span>{tournament.format}</span>
                <span aria-hidden="true">·</span>
                <span>{tournament.mode === 'CS (Clash Squad)' ? 'CS 4v4' : tournament.mode}</span>
                <span aria-hidden="true">·</span>
                <span>{tournament.map}</span>
                <span aria-hidden="true">·</span>
                <span>{tournament.server}</span>
              </div>
              <h2 className="mt-1.5 font-display text-2xl sm:text-4xl font-bold text-slate-100 leading-tight">
                {tournament.title}
              </h2>
            </div>

            {!user ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[44px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In to Join
              </button>
            ) : !tournament.joinedByUser ? (
              <button
                type="button"
                onClick={() => onJoinTournament(tournament)}
                className="min-h-[44px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Join Lobby
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2 rounded-xl whitespace-nowrap">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Slot Registered</span>
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onJoinTournament(tournament)}
                    className="min-h-[38px] px-3.5 rounded-xl border border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/20 text-xs font-semibold text-amber-200 whitespace-nowrap cursor-pointer"
                  >
                    Overwrite Slot (Admin)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08] border-t border-white/[0.08]">
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                  {isUnlocked ? (
                    <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>Room ID & Password</span>
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-100">
                  {roomState.status === 'loading'
                    ? 'Checking access…'
                    : isUnlocked
                    ? 'Unlocked for your account'
                    : 'Locked until T-minus 15 minutes'}
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs text-cyan-300 whitespace-nowrap shrink-0">
                <Clock className="w-3.5 h-3.5" />
                <span>{countdown.formatted}</span>
              </span>
            </div>

            {roomState.status === 'loading' ? (
              <div className="rounded-xl bg-[#070b12] border border-white/[0.08] p-4 flex items-center gap-2.5 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
                <span>Verifying registration & reveal window…</span>
              </div>
            ) : roomState.status === 'unlocked' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#070b12] border border-emerald-400/25 p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-400">Room ID</p>
                    <p className="font-mono tabular-nums text-lg font-semibold text-slate-100">
                      {roomState.creds.roomId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(roomState.creds.roomId, 'id')}
                    className="min-w-[38px] min-h-[38px] rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-200 cursor-pointer"
                    aria-label="Copy room ID"
                  >
                    {copiedField === 'id' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div className="rounded-xl bg-[#070b12] border border-emerald-400/25 p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-400">Password</p>
                    <p className="font-mono tabular-nums text-lg font-semibold text-emerald-300">
                      {roomState.creds.roomPassword}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(roomState.creds.roomPassword, 'pw')}
                    className="min-w-[38px] min-h-[38px] rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-200 cursor-pointer"
                    aria-label="Copy room password"
                  >
                    {copiedField === 'pw' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#070b12] border border-white/[0.08] p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-sm text-slate-500 tracking-widest">
                    ••••••• / ••••
                  </p>
                  <p className="mt-1 text-xs text-slate-400">{lockReason}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {user && (
                <button
                  type="button"
                  onClick={() => setRefreshTick((t) => t + 1)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg border border-white/[0.12] bg-[#131c2e] hover:bg-[#182338] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Check Room Access</span>
                </button>
              )}

              {roomState.status === 'unlocked' && roomState.creds.releasedByAdmin && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Released by organizer</span>
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-400">Prize pool</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-100">
                  {tournament.prizePool}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Slots locked</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-cyan-300">
                  {tournament.filledSlots}/{tournament.maxSlots}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Entry type</p>
                <p className="mt-1 text-sm font-semibold text-slate-200">
                  {tournament.entryType}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/[0.06]">
              <div>
                <p className="text-xs font-medium text-slate-200">
                  {isAdmin ? 'Ready to score this match?' : 'Match results verified by organizer'}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isAdmin
                    ? 'Open Score Custom Match to upload 1–3 screenshots and publish standings.'
                    : 'Live standings update automatically once the organizer publishes verified screenshots.'}
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onGoToScoreMatch}
                  className="min-h-[42px] px-4 rounded-xl border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-300 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Score Custom Match</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0e1522] border border-white/[0.08] overflow-x-auto no-scrollbar w-full sm:w-fit">
        {(
          [
            { id: 'teams', label: `Registered (${registeredTeams.length})` },
            { id: 'standings', label: `Points Table (${pointsTable.length})` },
            { id: 'rules', label: 'Rules' },
            { id: 'translate', label: 'Voice Translate' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? tab.id === 'translate'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-cyan-400 text-slate-950'
                : 'text-slate-300 hover:text-slate-100 hover:bg-white/[0.05]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'teams' && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#0e1522] overflow-hidden">
          {!user ? (
            <div className="p-8 text-center text-sm text-slate-400">
              Sign in with Google to view registered teams and slot assignments.
            </div>
          ) : registeredTeams.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No teams have locked a slot yet. Be the first to register!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                    <th className="py-3.5 px-5">Slot</th>
                    <th className="py-3.5 px-5">Team / Squad</th>
                    <th className="py-3.5 px-5">Captain</th>
                    <th className="py-3.5 px-5">Roster UIDs</th>
                    <th className="py-3.5 px-5 text-right">Checked In</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {registeredTeams.map((team) => (
                    <tr key={team.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 font-mono tabular-nums text-cyan-300">
                        #{String(team.slotNumber).padStart(2, '0')}
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-slate-100">
                        {team.teamName}{' '}
                        <span className="font-mono text-xs font-normal text-slate-400">
                          [{team.tag}]
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-slate-300">{team.captain}</td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-emerald-400 text-xs">
                        {team.verifiedCount}/{team.totalMembers} bound
                      </td>
                      <td className="py-3.5 px-5 text-right text-xs text-slate-400">
                        {team.registeredAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'standings' && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#0e1522] overflow-hidden">
          {pointsTable.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No match results have been published for this tournament yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                    <th className="py-3.5 px-5">Rank</th>
                    <th className="py-3.5 px-5">Team</th>
                    <th className="py-3.5 px-5 text-right">Matches</th>
                    <th className="py-3.5 px-5 text-right">
                      {tournament.mode === 'CS (Clash Squad)' ? 'Series Wins' : 'Wins'}
                    </th>
                    <th className="py-3.5 px-5 text-right">
                      {tournament.mode === 'CS (Clash Squad)' ? 'Round Pts' : 'Place Pts'}
                    </th>
                    <th className="py-3.5 px-5 text-right">Kill Pts</th>
                    <th className="py-3.5 px-5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {pointsTable.map((row, idx) => (
                    <tr key={`${row.teamId}-${idx}`} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 font-mono tabular-nums text-slate-300">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-slate-100">
                        {row.teamName}{' '}
                        <span className="font-mono text-xs font-normal text-slate-400">
                          [{row.tag}]
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-300">
                        {row.matches}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-emerald-400">
                        {row.wwcd}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-300">
                        {row.placementPts}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-300">
                        {row.killPts}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-cyan-300">
                        {row.totalPts}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'rules' && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6">
          <h3 className="font-display text-2xl font-bold text-slate-100">
            Tournament Format & Rules
          </h3>
          <ol className="mt-4 space-y-3 text-sm text-slate-300 leading-relaxed list-decimal list-inside">
            {tournament.rules.map((rule, i) => (
              <li key={i}>{rule}</li>
            ))}
          </ol>
        </section>
      )}

      {activeTab === 'translate' && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 sm:p-6">
          <LiveTranslatorPanel />
        </section>
      )}
    </div>
  );
};
