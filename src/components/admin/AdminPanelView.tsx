import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Plus,
  ShieldAlert,
  Trash2,
  Unlock,
  XCircle,
} from 'lucide-react';
import { getSlotUnitLabel } from '../../data/mockData';
import {
  fetchRoomCredentials,
  type ManagedUserRecord,
} from '../../services/firestoreService';
import type {
  Announcement,
  AnnouncementCategory,
  EntryType,
  GameTitle,
  MatchFormat,
  MatchMode,
  ResultSubmission,
  Tournament,
  UserProfile,
  UserRole,
  VerificationRequest,
} from '../../types/esports';
import {
  ALL_ROLES,
  ROLE_META,
  canManageEvents,
  canVerifyUids,
  getRoleMeta,
  isStaffRole,
} from '../../utils/roles';
import type { ScoredTeamRow } from '../../utils/scoring';
import { MediaFrame } from '../common/MediaFrame';
import { UserAvatar } from '../common/UserAvatar';
import { PostsAndRulesTab } from './PostsAndRulesTab';
import { ScoreCustomMatchTab } from './ScoreCustomMatchTab';
import { SmartDecisionTab } from './SmartDecisionTab';

interface CreateTournamentInput {
  title: string;
  game: GameTitle;
  format: MatchFormat;
  mode: MatchMode;
  entryType: EntryType;
  sponsor?: string;
  prizePool: string;
  maxSlots: number;
  startTimeMs: number;
  map: string;
  server: string;
  rules: string[];
  roomId: string;
  roomPassword: string;
}

interface AdminPanelViewProps {
  user: UserProfile | null;
  allUsers?: ManagedUserRecord[];
  onUpdateUserRole?: (uid: string, role: UserRole) => Promise<void>;
  onDeleteUserRecord?: (uid: string) => Promise<void>;
  masterBypass: boolean;
  onToggleMasterBypass: (enabled: boolean) => Promise<void>;
  onApproveAllPending: () => Promise<number>;
  onOpenAuth: () => void;
  tournaments: Tournament[];
  announcements: Announcement[];
  onCreateAnnouncement: (input: {
    title: string;
    body: string;
    category: AnnouncementCategory;
    pinned: boolean;
  }) => Promise<void>;
  onUpdateAnnouncement: (
    id: string,
    updates: {
      title: string;
      body: string;
      category: AnnouncementCategory;
      pinned: boolean;
    }
  ) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onUpdateTournament: (
    tournamentId: string,
    updates: {
      title: string;
      prizePool: string;
      map: string;
      server: string;
      maxSlots: number;
      status: 'open' | 'live' | 'completed';
      rules: string[];
    }
  ) => Promise<void>;
  onDeleteTournament: (tournamentId: string) => Promise<void>;
  verificationRequests: VerificationRequest[];
  resultSubmissions: ResultSubmission[];
  onCreateTournament: (input: CreateTournamentInput) => Promise<void>;
  onDecideVerification: (requestId: string, decision: 'Approved' | 'Rejected') => Promise<void>;
  onAdminBypassBindPlayer?: (
    targetUid: string,
    game: 'bgmi' | 'freefire' | 'coc',
    gameUid: string,
    ign: string
  ) => Promise<void>;
  onAdminUnlinkPlayer?: (
    targetUid: string,
    game: 'bgmi' | 'freefire' | 'coc'
  ) => Promise<void>;
  onReleaseRoom: (tournamentId: string, roomId: string, roomPassword: string) => Promise<void>;
  onApproveResult: (submissionId: string) => void;
  onPublishScoredMatch: (
    tournamentId: string,
    matchId: string | null,
    rows: ScoredTeamRow[],
    isClashSquad: boolean
  ) => Promise<void>;
}

type AdminTab = 'score' | 'decide' | 'posts' | 'create' | 'verifications' | 'rooms' | 'results' | 'roles' | 'settings';

const SLOT_PRESETS = [12, 16, 25, 48, 50, 100];
const MAP_PRESETS: Record<GameTitle, string[]> = {
  BGMI: ['Erangel (Long Map)', 'Miramar', 'Sanhok', 'TDM / Arena'],
  'Free Fire MAX': ['Bermuda', 'Bermuda Remastered', 'Purgatory', 'Nexterra (CS)', 'Iron Cage (CS)'],
  'Clash of Clans': ['Friendly War 5v5', 'Legend Hit Format'],
};

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  user,
  allUsers = [],
  onUpdateUserRole,
  onDeleteUserRecord,
  masterBypass,
  onToggleMasterBypass,
  onApproveAllPending,
  onOpenAuth,
  tournaments,
  announcements,
  onCreateAnnouncement,
  onUpdateAnnouncement,
  onDeleteAnnouncement,
  onUpdateTournament,
  onDeleteTournament,
  verificationRequests,
  resultSubmissions,
  onCreateTournament,
  onDecideVerification,
  onAdminBypassBindPlayer,
  onAdminUnlinkPlayer,
  onReleaseRoom,
  onApproveResult,
  onPublishScoredMatch,
}) => {
  const effectiveRole: UserRole = user?.role || (user?.isAdmin ? 'admin' : 'player');
  const roleMeta = getRoleMeta(effectiveRole);
  const canEvents = canManageEvents(effectiveRole);
  const canGuards = canVerifyUids(effectiveRole);
  const isFullAdmin = effectiveRole === 'admin';
  const defaultTab: AdminTab = canEvents ? 'score' : 'verifications';

  const [tab, setTab] = useState<AdminTab>(defaultTab);
  const [bypassSaving, setBypassSaving] = useState(false);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsErr, setSettingsErr] = useState('');
  const [roleUpdatingUid, setRoleUpdatingUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [roleFeedback, setRoleFeedback] = useState('');
  const [roleError, setRoleError] = useState('');
  const [bypassTargetUid, setBypassTargetUid] = useState('');
  const [bypassGame, setBypassGame] = useState<'bgmi' | 'freefire' | 'coc'>('bgmi');
  const [bypassGameUid, setBypassGameUid] = useState('');
  const [bypassIgn, setBypassIgn] = useState('');
  const [bypassWorking, setBypassWorking] = useState(false);
  const [confirmUnlinkBypass, setConfirmUnlinkBypass] = useState(false);
  const [bypassFeedback, setBypassFeedback] = useState('');
  const [bypassError, setBypassError] = useState('');
  const [decisionWorkingId, setDecisionWorkingId] = useState<string | null>(null);
  const [decisionFeedback, setDecisionFeedback] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [deletingUserUid, setDeletingUserUid] = useState<string | null>(null);

  // Create tournament form
  const [title, setTitle] = useState('');
  const [game, setGame] = useState<GameTitle>('Free Fire MAX');
  const [format, setFormat] = useState<MatchFormat>('Solo');
  const [mode, setMode] = useState<MatchMode>('BR / Long Map');
  const [entryType, setEntryType] = useState<EntryType>('Free');
  const [sponsor, setSponsor] = useState('');
  const [prizePool, setPrizePool] = useState('₹25,000');
  const [maxSlots, setMaxSlots] = useState<number>(48);
  const [map, setMap] = useState('Bermuda');
  const [startsInMin, setStartsInMin] = useState(45);
  const [customRoomId, setCustomRoomId] = useState('');
  const [customRoomPassword, setCustomRoomPassword] = useState('');
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [createToast, setCreateToast] = useState('');
  const [createError, setCreateError] = useState('');

  // Room ID/Password draft state loaded lazily from protected subcollection
  const [roomDrafts, setRoomDrafts] = useState<Record<string, { id: string; pw: string; released?: boolean }>>({});
  const [roomSavingId, setRoomSavingId] = useState<string | null>(null);
  const [roomFeedback, setRoomFeedback] = useState('');
  const [roomError, setRoomError] = useState('');
  const fetchedRoomIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user || !isStaffRole(effectiveRole)) return;
    if (tab === 'decide') return;
    if (!canEvents && canGuards && tab !== 'verifications') {
      setTab('verifications');
    } else if (canEvents && !canGuards && tab === 'verifications') {
      setTab('score');
    } else if (!isFullAdmin && (tab === 'roles' || tab === 'settings')) {
      setTab(defaultTab);
    }
  }, [user, effectiveRole, canEvents, canGuards, isFullAdmin, tab, defaultTab]);

  useEffect(() => {
    if (tab !== 'rooms' || !canEvents) return;
    let active = true;
    tournaments.forEach((t) => {
      if (fetchedRoomIdsRef.current.has(t.id)) return;
      fetchedRoomIdsRef.current.add(t.id);
      fetchRoomCredentials(t.id)
        .then((res) => {
          if (!active || res.status !== 'unlocked') return;
          setRoomDrafts((prev) => ({
            ...prev,
            [t.id]: {
              id: res.creds.roomId,
              pw: res.creds.roomPassword,
              released: res.creds.releasedByAdmin,
            },
          }));
        })
        .catch(() => {
          // Keep ref marked so locked/missing docs don't spam repeated requests
        });
    });
    return () => {
      active = false;
    };
  }, [tab, tournaments, canEvents]);

  if (!user || !isStaffRole(effectiveRole)) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-10 text-center space-y-4 max-w-xl mx-auto mt-6">
        <Lock className="w-8 h-8 text-amber-400 mx-auto" />
        <h1 className="font-display text-3xl font-bold text-slate-100">Staff Access Only</h1>
        <p className="text-sm text-slate-400">
          {!user
            ? 'Sign in with an Admin, Organizer, or Guard Google account to manage tournaments, verify player UIDs, release room passwords, and score custom matches.'
            : `Signed in as ${user.email} (Player role). Only Admin, Organizer, or Guard accounts can open this console.`}
        </p>
        {!user && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="min-h-[44px] px-6 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            Sign In with Google
          </button>
        )}
      </div>
    );
  }

  const pendingVerifications = verificationRequests.filter((r) => r.status === 'Pending');
  const pendingResults = resultSubmissions.filter((r) => r.status === 'Pending Review');

  const handleGameChange = (nextGame: GameTitle) => {
    setGame(nextGame);
    if (nextGame === 'Clash of Clans') {
      setMode('Clan War');
      setMap('Friendly War 5v5');
    } else if (nextGame === 'Free Fire MAX') {
      setMode('BR / Long Map');
      setMap('Bermuda');
    } else {
      setMode('BR / Long Map');
      setMap('Erangel (Long Map)');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      setCreateError('Tournament title must be at least 3 characters.');
      return;
    }
    setCreateError('');
    setCreateToast('');
    setCreatingEvent(true);
    const safeSlots = Math.min(500, Math.max(2, Number(maxSlots) || 48));
    const unit = getSlotUnitLabel(game, format);
    try {
      await onCreateTournament({
        title: cleanTitle.slice(0, 120),
        game,
        format,
        mode,
        entryType,
        sponsor:
          entryType === 'Sponsor-Funded'
            ? sponsor.trim().slice(0, 80) || 'Community Partner'
            : undefined,
        prizePool:
          entryType === 'Unpaid/Scrims'
            ? 'Practice Scrim'
            : prizePool.trim().slice(0, 48) || '₹10,000',
        maxSlots: safeSlots,
        startTimeMs: Date.now() + Math.max(5, Math.min(43200, Number(startsInMin) || 30)) * 60 * 1000,
        map: map.trim().slice(0, 80) || (game === 'Clash of Clans' ? 'Friendly War 5v5' : 'Bermuda'),
        server: game === 'Clash of Clans' ? 'Global' : game === 'Free Fire MAX' ? 'India' : 'Asia South',
        rules: [
          `Verified ${game} player ID required for all ${format.toLowerCase()} participants.`,
          mode === 'CS (Clash Squad)'
            ? 'Clash Squad Custom Room: Upload final round score, K/D/A, and damage scoreboard.'
            : `${map} (${format}, ${safeSlots} slots): Upload final placement, kills, damage, and survival screenshot.`,
          'Room credentials unlock 15 minutes prior to start time.',
        ],
        roomId: customRoomId.trim().slice(0, 40) || String(Math.floor(1000000 + Math.random() * 8999999)),
        roomPassword: customRoomPassword.trim().slice(0, 40) || `FG${Math.floor(10 + Math.random() * 89)}`,
      });
      setTitle('');
      setSponsor('');
      setCustomRoomId('');
      setCustomRoomPassword('');
      setMaxSlots(safeSlots);
      setCreateToast(
        `Published "${cleanTitle}" (${format} · ${mode} · ${safeSlots} ${unit}).`
      );
      window.setTimeout(() => setCreateToast(''), 4500);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create tournament.');
    } finally {
      setCreatingEvent(false);
    }
  };

  const availableTabs: { id: AdminTab; label: string }[] = [
    ...(canEvents
      ? [
          { id: 'score' as const, label: 'Score Custom Match' },
          { id: 'results' as const, label: `Results (${pendingResults.length})` },
        ]
      : []),
    { id: 'decide' as const, label: 'Smart Check' },
    ...(canGuards
      ? [{ id: 'verifications' as const, label: `UID Queue (${pendingVerifications.length})` }]
      : []),
    ...(canEvents
      ? [
          { id: 'posts' as const, label: `Posts & Rules (${announcements.length})` },
          { id: 'rooms' as const, label: 'Room Release' },
          { id: 'create' as const, label: 'Create Event' },
        ]
      : []),
    ...(isFullAdmin
      ? [
          { id: 'roles' as const, label: `Roles (${allUsers.length})` },
          { id: 'settings' as const, label: masterBypass ? 'Settings · Bypass ON' : 'Settings' },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className={`inline-flex items-center gap-1.5 text-xs font-semibold ${roleMeta.textClass}`}>
            <span className={`w-2 h-2 rounded-full ${roleMeta.dotClass}`} />
            <span>{roleMeta.label} Console</span>
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-slate-100">
            {effectiveRole === 'organizer'
              ? 'Organizer Panel'
              : effectiveRole === 'guard'
              ? 'Guard Panel'
              : 'Admin Panel'}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {roleMeta.description}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          {canEvents && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0e1522] px-3.5 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Events</p>
              <p className="font-mono text-lg font-bold tabular-nums text-cyan-300 leading-tight">
                {tournaments.length}
              </p>
            </div>
          )}
          {canGuards && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0e1522] px-3.5 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Pending UIDs</p>
              <p className={`font-mono text-lg font-bold tabular-nums leading-tight ${pendingVerifications.length > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>
                {pendingVerifications.length}
              </p>
            </div>
          )}
          {canEvents && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0e1522] px-3.5 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Posts</p>
              <p className="font-mono text-lg font-bold tabular-nums text-slate-100 leading-tight">
                {announcements.length}
              </p>
            </div>
          )}
          {isFullAdmin && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0e1522] px-3.5 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Members</p>
              <p className="font-mono text-lg font-bold tabular-nums text-violet-300 leading-tight">
                {allUsers.length}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0e1522] border border-white/[0.08] overflow-x-auto no-scrollbar w-full sm:w-fit">
        {availableTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? item.id === 'settings' && masterBypass
                  ? 'bg-amber-400 text-slate-950'
                  : item.id === 'roles'
                  ? 'bg-violet-500 text-white'
                  : 'bg-cyan-400 text-slate-950'
                : item.id === 'settings' && masterBypass
                ? 'text-amber-300 hover:bg-amber-400/10'
                : 'text-slate-300 hover:text-slate-100 hover:bg-white/[0.05]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'score' && canEvents && (
        <ScoreCustomMatchTab
          tournaments={tournaments}
          masterBypass={masterBypass}
          onPublishToLeaderboard={onPublishScoredMatch}
        />
      )}

      {tab === 'decide' && <SmartDecisionTab />}

      {tab === 'posts' && canEvents && (
        <PostsAndRulesTab
          isFullAdmin={isFullAdmin}
          currentUserId={user.id}
          tournaments={tournaments}
          announcements={announcements}
          onCreateAnnouncement={onCreateAnnouncement}
          onUpdateAnnouncement={onUpdateAnnouncement}
          onDeleteAnnouncement={onDeleteAnnouncement}
          onUpdateTournament={onUpdateTournament}
          onDeleteTournament={onDeleteTournament}
        />
      )}

      {tab === 'roles' && isFullAdmin && (
        <section className="space-y-6">
          {/* Role color guide */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ALL_ROLES.map((r) => {
              const meta = ROLE_META[r];
              const count = allUsers.filter((u) => u.role === r).length;
              return (
                <div
                  key={r}
                  className={`rounded-2xl border ${meta.borderClass} ${meta.surfaceClass} p-4 space-y-1.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-2 text-sm font-bold ${meta.textClass}`}>
                      <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
                      <span>{meta.label}</span>
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-200">
                      {count}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300/85 leading-relaxed">
                    {meta.description}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-100">
                  Manage Member Roles
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  Assign Player, Guard, Organizer, or Admin roles directly—changes sync immediately to Firestore.
                </p>
              </div>
              {roleFeedback && (
                <p className="text-xs text-emerald-300 font-medium">{roleFeedback}</p>
              )}
              {roleError && (
                <p role="alert" className="text-xs text-rose-400 font-medium">{roleError}</p>
              )}
            </div>

            {allUsers.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                No signed-in user records found yet.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
                {allUsers.map((member) => {
                  const meta = getRoleMeta(member.role);
                  const isSelf = member.uid === user.id;
                  const isPrimaryAdmin = member.email.toLowerCase() === 'krishnagupta9411@gmail.com';
                  return (
                    <div
                      key={member.uid}
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <UserAvatar
                          name={member.displayName}
                          avatarUrl={member.avatarUrl}
                          size="md"
                          className={meta.borderClass}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center flex-wrap gap-2">
                            <p className="text-sm font-semibold text-slate-100 truncate">
                              {member.displayName}
                            </p>
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${meta.borderClass} ${meta.surfaceClass} ${meta.textClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                              <span>{meta.label}</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 truncate mt-0.5">
                            @{member.handle} · {member.email || member.uid}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {ALL_ROLES.map((targetRole) => {
                          const targetMeta = ROLE_META[targetRole];
                          const isCurrent = member.role === targetRole;
                          const disabled =
                            !onUpdateUserRole ||
                            roleUpdatingUid === member.uid ||
                            (isPrimaryAdmin && targetRole !== 'admin');
                          return (
                            <button
                              key={targetRole}
                              type="button"
                              disabled={disabled || isCurrent}
                              onClick={async () => {
                                if (!onUpdateUserRole) return;
                                setRoleError('');
                                setRoleFeedback('');
                                setRoleUpdatingUid(member.uid);
                                try {
                                  await onUpdateUserRole(member.uid, targetRole);
                                  setRoleFeedback(
                                    `Updated ${member.displayName} to ${targetMeta.label}.`
                                  );
                                } catch (err) {
                                  setRoleError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Unable to update role.'
                                  );
                                } finally {
                                  setRoleUpdatingUid(null);
                                }
                              }}
                              className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                                isCurrent
                                  ? targetMeta.activeButtonClass
                                  : 'bg-[#070b12] border-white/[0.1] text-slate-300 hover:border-white/[0.25] hover:text-slate-100 disabled:opacity-40'
                              }`}
                              title={
                                isPrimaryAdmin && targetRole !== 'admin'
                                  ? 'Primary bootstrap admin cannot be demoted'
                                  : isSelf
                                  ? `Change your role to ${targetMeta.label}`
                                  : `Set role to ${targetMeta.label}`
                              }
                            >
                              {targetMeta.label}
                            </button>
                          );
                        })}
                        {onDeleteUserRecord && !isPrimaryAdmin && !isSelf && (
                          confirmDeleteUid === member.uid ? (
                            <div className="flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                disabled={deletingUserUid === member.uid}
                                onClick={async () => {
                                  setRoleError('');
                                  setRoleFeedback('');
                                  setDeletingUserUid(member.uid);
                                  try {
                                    await onDeleteUserRecord(member.uid);
                                    setConfirmDeleteUid(null);
                                    setRoleFeedback(`Removed profile record for ${member.displayName}.`);
                                  } catch (err) {
                                    setRoleError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Unable to remove member record.'
                                    );
                                  } finally {
                                    setDeletingUserUid(null);
                                  }
                                }}
                                className="min-h-[34px] px-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                              >
                                {deletingUserUid === member.uid ? 'Removing…' : 'Remove'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUid(null)}
                                className="min-h-[34px] px-2 rounded-lg border border-white/[0.1] text-xs text-slate-300 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUid(member.uid)}
                              aria-label={`Remove ${member.displayName}`}
                              className="min-h-[34px] px-2.5 rounded-lg border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 ml-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'settings' && isFullAdmin && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6 sm:p-7 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100">
              Organizer Settings
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Control global approval rules saved directly in Firestore.
            </p>
          </div>

          <div
            className={`rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 transition-colors ${
              masterBypass
                ? 'border-amber-400/45 bg-amber-400/10'
                : 'border-white/[0.08] bg-[#070b12]'
            }`}
          >
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2">
                <ShieldAlert
                  className={`w-4 h-4 shrink-0 ${
                    masterBypass ? 'text-amber-300' : 'text-slate-400'
                  }`}
                />
                <h3 className="text-base font-semibold text-slate-100">
                  Master Admin Bypass
                </h3>
                <span
                  className={`text-xs font-mono font-semibold ${
                    masterBypass ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {masterBypass ? 'ENABLED' : 'OFF'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed">
                When enabled, squads, game UID submissions, and match score submissions are approved instantly without waiting for game ID verification checks. Turn off before public tournaments if you want manual checks enforced.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={masterBypass}
              disabled={bypassSaving}
              onClick={async () => {
                setSettingsErr('');
                setSettingsMsg('');
                setBypassSaving(true);
                try {
                  await onToggleMasterBypass(!masterBypass);
                  setSettingsMsg(
                    !masterBypass
                      ? 'Master Admin Bypass turned ON — squads, UIDs, and score submissions auto-approve.'
                      : 'Master Admin Bypass turned OFF — standard game ID verification is active.'
                  );
                } catch (err) {
                  setSettingsErr(
                    err instanceof Error ? err.message : 'Unable to update bypass switch.'
                  );
                } finally {
                  setBypassSaving(false);
                }
              }}
              className={`relative inline-flex h-10 w-20 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                masterBypass
                  ? 'bg-amber-400 border-amber-300'
                  : 'bg-[#131c2e] border-white/[0.15]'
              }`}
              aria-label="Toggle Master Admin Bypass"
            >
              <span
                className={`inline-block h-7 w-7 rounded-full transition-transform ${
                  masterBypass
                    ? 'translate-x-11 bg-slate-950'
                    : 'translate-x-1.5 bg-slate-300'
                }`}
              />
            </button>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#070b12] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Approve Pending UID Queue
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                {pendingVerifications.length > 0
                  ? `${pendingVerifications.length} pending game ID request(s) waiting in the queue.`
                  : 'No pending game ID requests right now.'}
              </p>
            </div>
            <button
              type="button"
              disabled={pendingVerifications.length === 0 || bulkApproving}
              onClick={async () => {
                setSettingsErr('');
                setSettingsMsg('');
                setBulkApproving(true);
                try {
                  const count = await onApproveAllPending();
                  setSettingsMsg(`Approved ${count} pending game ID request(s).`);
                } catch (err) {
                  setSettingsErr(
                    err instanceof Error ? err.message : 'Unable to approve pending requests.'
                  );
                } finally {
                  setBulkApproving(false);
                }
              }}
              className="min-h-[42px] px-5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {bulkApproving
                  ? 'Approving…'
                  : `Approve All Pending (${pendingVerifications.length})`}
              </span>
            </button>
          </div>

          {settingsErr && (
            <p role="alert" className="text-xs text-rose-400 font-medium">
              {settingsErr}
            </p>
          )}
          {settingsMsg && (
            <p className="text-xs text-emerald-300 font-medium">{settingsMsg}</p>
          )}
        </section>
      )}

      {tab === 'verifications' && canGuards && (
        <section className="space-y-5">
          {isFullAdmin && onAdminBypassBindPlayer && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-400/[0.05] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Admin Bypass — Any Player</span>
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Verify, overwrite, or unlink any member&apos;s BGMI, Free Fire MAX, or Clash of Clans account without screenshot, bio code, or API token checks.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={bypassTargetUid}
                  onChange={(e) => setBypassTargetUid(e.target.value)}
                  className="min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.12] px-3 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                >
                  <option value="">Select member…</option>
                  {allUsers.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.displayName} (@{m.handle}) — {ROLE_META[m.role].label}
                    </option>
                  ))}
                </select>

                <select
                  value={bypassGame}
                  onChange={(e) => setBypassGame(e.target.value as 'bgmi' | 'freefire' | 'coc')}
                  className="min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.12] px-3 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                >
                  <option value="bgmi">BGMI</option>
                  <option value="freefire">Free Fire MAX</option>
                  <option value="coc">Clash of Clans</option>
                </select>

                <input
                  type="text"
                  value={bypassGameUid}
                  onChange={(e) => setBypassGameUid(e.target.value)}
                  placeholder={bypassGame === 'coc' ? 'Player Tag (#9Q2L8VY4C)' : 'Game UID'}
                  className="min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.12] px-3 font-mono text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                />

                <input
                  type="text"
                  value={bypassIgn}
                  onChange={(e) => setBypassIgn(e.target.value)}
                  placeholder={bypassGame === 'coc' ? 'Village Name' : 'In-Game Name (IGN)'}
                  className="min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.12] px-3 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              {bypassError && <p className="text-xs text-rose-400">{bypassError}</p>}
              {bypassFeedback && <p className="text-xs text-emerald-300">{bypassFeedback}</p>}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={
                    bypassWorking ||
                    !bypassTargetUid ||
                    !bypassGameUid.trim() ||
                    !bypassIgn.trim()
                  }
                  onClick={async () => {
                    setBypassError('');
                    setBypassFeedback('');
                    setBypassWorking(true);
                    try {
                      await onAdminBypassBindPlayer(
                        bypassTargetUid,
                        bypassGame,
                        bypassGameUid.trim(),
                        bypassIgn.trim()
                      );
                      setBypassFeedback('Account bypassed, verified, and bound for this member.');
                      setBypassGameUid('');
                      setBypassIgn('');
                      setConfirmUnlinkBypass(false);
                    } catch (err) {
                      setBypassError(
                        err instanceof Error ? err.message : 'Unable to bypass account.'
                      );
                    } finally {
                      setBypassWorking(false);
                    }
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{bypassWorking ? 'Saving…' : 'Bypass & Force Verify'}</span>
                </button>

                {onAdminUnlinkPlayer && (
                  confirmUnlinkBypass ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={bypassWorking || !bypassTargetUid}
                        onClick={async () => {
                          setBypassError('');
                          setBypassFeedback('');
                          setBypassWorking(true);
                          try {
                            await onAdminUnlinkPlayer(bypassTargetUid, bypassGame);
                            setBypassFeedback('Selected member game account unlinked and UID lock freed.');
                            setConfirmUnlinkBypass(false);
                          } catch (err) {
                            setBypassError(
                              err instanceof Error ? err.message : 'Unable to unlink account.'
                            );
                          } finally {
                            setBypassWorking(false);
                          }
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-semibold text-xs cursor-pointer"
                      >
                        Confirm Unlink
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnlinkBypass(false)}
                        className="min-h-[40px] px-3 rounded-xl border border-white/[0.12] text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={bypassWorking || !bypassTargetUid}
                      onClick={() => setConfirmUnlinkBypass(true)}
                      className="min-h-[40px] px-4 rounded-xl border border-rose-400/35 bg-rose-400/10 hover:bg-rose-400/20 disabled:opacity-45 text-rose-300 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Force Unlink</span>
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {decisionError && (
            <p role="alert" className="text-xs text-rose-400 font-medium bg-rose-500/10 border border-rose-400/30 rounded-xl px-3.5 py-2.5">
              {decisionError}
            </p>
          )}
          {decisionFeedback && (
            <p className="text-xs text-emerald-300 font-medium bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3.5 py-2.5">
              {decisionFeedback}
            </p>
          )}

          {verificationRequests.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-8 text-center text-sm text-slate-400">
              All player verification requests have been processed.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {verificationRequests.map((req) => (
                <article
                  key={req.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 flex flex-col gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-cyan-300 font-medium">
                        {req.game} · {req.method} · {req.submittedAt}
                      </p>
                      <h3 className="mt-1 font-display text-2xl font-bold text-slate-100">
                        {req.playerName}
                      </h3>
                      <p className="text-xs text-slate-400">@{req.handle}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                        req.status === 'Approved'
                          ? 'text-emerald-400'
                          : req.status === 'Rejected'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 rounded-xl bg-[#070b12] border border-white/[0.06] p-3.5 text-xs">
                    <div>
                      <p className="text-slate-400">Numeric UID</p>
                      <p className="mt-0.5 font-mono tabular-nums font-medium text-slate-100">
                        {req.numericUid}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">IGN</p>
                      <p className="mt-0.5 font-medium text-slate-100 truncate">
                        {req.ign}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Bio Code</p>
                      <p className="mt-0.5 font-mono font-medium text-cyan-300">
                        {req.bioCode}
                      </p>
                    </div>
                  </div>

                  {req.screenshotUrl && (
                    <div className="aspect-[16/9] rounded-xl overflow-hidden border border-white/[0.08]">
                      <MediaFrame
                        src={req.screenshotUrl}
                        alt={`UID proof submitted by ${req.playerName}`}
                        className="w-full h-full"
                      />
                    </div>
                  )}

                  {req.aiCheck && (
                    <div
                      className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                        req.aiCheck.verified_match
                          ? 'border-emerald-400/30 bg-emerald-500/10'
                          : 'border-amber-400/35 bg-amber-500/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-semibold ${
                            req.aiCheck.verified_match ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {req.aiCheck.verified_match
                            ? 'AI Check: Account Matched'
                            : 'AI Check: Review Required'}
                        </span>
                        <span className="font-mono text-[11px] text-slate-300 capitalize">
                          {req.aiCheck.confidence}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Detected: {req.aiCheck.detected_game} · UID{' '}
                        <span className="font-mono">{req.aiCheck.detected_uid || '—'}</span> · IGN{' '}
                        <span>{req.aiCheck.detected_ign || '—'}</span>
                      </p>
                      {req.aiCheck.flags.length > 0 && (
                        <ul className="list-disc list-inside text-[11px] text-amber-100/90 space-y-0.5">
                          {req.aiCheck.flags.map((flag, i) => (
                            <li key={i}>{flag}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {(req.status === 'Pending' || isFullAdmin) && (
                    <div className="flex items-center gap-3 mt-auto">
                      {req.status !== 'Approved' && (
                        <button
                          type="button"
                          disabled={decisionWorkingId === req.id}
                          onClick={async () => {
                            setDecisionError('');
                            setDecisionFeedback('');
                            setDecisionWorkingId(req.id);
                            try {
                              await onDecideVerification(req.id, 'Approved');
                              setDecisionFeedback(`Approved ${req.playerName} (${req.game}).`);
                            } catch (err) {
                              setDecisionError(
                                err instanceof Error ? err.message : 'Unable to approve request.'
                              );
                            } finally {
                              setDecisionWorkingId(null);
                            }
                          }}
                          className="flex-1 min-h-[42px] rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {decisionWorkingId === req.id
                              ? 'Saving…'
                              : req.status === 'Rejected'
                                ? 'Override & Approve'
                                : 'Approve & Bind'}
                          </span>
                        </button>
                      )}
                      {req.status !== 'Rejected' && (
                        <button
                          type="button"
                          disabled={decisionWorkingId === req.id}
                          onClick={async () => {
                            setDecisionError('');
                            setDecisionFeedback('');
                            setDecisionWorkingId(req.id);
                            try {
                              await onDecideVerification(req.id, 'Rejected');
                              setDecisionFeedback(
                                req.status === 'Approved'
                                  ? `Revoked ${req.playerName} (${req.game}).`
                                  : `Rejected ${req.playerName} (${req.game}).`
                              );
                            } catch (err) {
                              setDecisionError(
                                err instanceof Error ? err.message : 'Unable to update request.'
                              );
                            } finally {
                              setDecisionWorkingId(null);
                            }
                          }}
                          className="flex-1 min-h-[42px] rounded-xl border border-rose-400/35 bg-rose-400/10 hover:bg-rose-400/20 disabled:opacity-50 text-rose-300 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>
                            {decisionWorkingId === req.id
                              ? 'Saving…'
                              : req.status === 'Approved'
                                ? 'Revoke'
                                : 'Reject'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'results' && canEvents && (
        <section className="space-y-5">
          {resultSubmissions.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-8 text-center space-y-4">
              <p className="text-sm text-slate-300">
                No queued player submissions right now.
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Upload final match screenshots in Score Custom Match to extract stats and publish straight to the live leaderboard.
              </p>
              <button
                type="button"
                onClick={() => setTab('score')}
                className="min-h-[40px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Open Score Custom Match
              </button>
            </div>
          ) : null}
          {resultSubmissions.map((sub) => {
            const isCs = sub.mode === 'CS (Clash Squad)';
            return (
              <article
                key={sub.id}
                className="rounded-2xl border border-white/[0.08] bg-[#0e1522] overflow-hidden grid grid-cols-1 lg:grid-cols-12"
              >
                <div className="lg:col-span-5 relative min-h-[220px] bg-[#070b12]">
                  <MediaFrame
                    src={sub.screenshotUrl}
                    alt={`Match result screenshot for ${sub.matchLabel}`}
                    className="w-full h-full lg:absolute lg:inset-0"
                    imgClassName="object-contain bg-[#070b12]"
                  />
                </div>

                <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-cyan-300">
                          {sub.game} · {isCs ? 'CS 4v4' : sub.mode} · {sub.format} · {sub.submittedAt}
                        </p>
                        <h3 className="mt-1 font-display text-2xl font-bold text-slate-100">
                          {sub.tournamentTitle}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {sub.matchLabel} · Uploaded by {sub.submittedBy}
                          {sub.placementLabel ? ` · ${sub.placementLabel}` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                          sub.status === 'Verified & Applied'
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>

                    {sub.csScore && (
                      <div className="rounded-xl bg-[#070b12] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3 text-sm">
                        <span className="font-semibold text-cyan-300">{sub.csScore.teamA}</span>
                        <span className="font-mono tabular-nums font-bold text-lg text-slate-100">
                          {sub.csScore.roundsA} — {sub.csScore.roundsB}
                        </span>
                        <span className="font-semibold text-emerald-400">{sub.csScore.teamB}</span>
                      </div>
                    )}

                    {sub.playerStats && sub.playerStats.length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#070b12]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-white/[0.06] text-slate-400">
                              <th className="py-2.5 px-3">Player</th>
                              {isCs && <th className="py-2.5 px-2.5">Team</th>}
                              <th className="py-2.5 px-2.5 text-right">Rating</th>
                              <th className="py-2.5 px-2.5 text-right">
                                {isCs ? 'K / D / A' : 'K / A'}
                              </th>
                              <th className="py-2.5 px-2.5 text-right">DMG</th>
                              {!isCs && (
                                <>
                                  <th className="py-2.5 px-2.5 text-right">Rev</th>
                                  <th className="py-2.5 px-3 text-right">Time</th>
                                </>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {sub.playerStats.map((ps, idx) => (
                              <tr key={`${ps.ign}-${idx}`}>
                                <td className="py-2 px-3 font-medium text-slate-100 whitespace-nowrap">
                                  {ps.ign}
                                </td>
                                {isCs && (
                                  <td className="py-2 px-2.5 text-slate-400 whitespace-nowrap">
                                    {ps.side === 'A' ? sub.csScore?.teamA : sub.csScore?.teamB}
                                  </td>
                                )}
                                <td className="py-2 px-2.5 text-right font-mono tabular-nums text-amber-300">
                                  {ps.rating?.toFixed(1) ?? '—'}
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                                  {isCs
                                    ? `${ps.kills}/${ps.deaths ?? 0}/${ps.assists ?? 0}`
                                    : `${ps.kills}/${ps.assists ?? 0}`}
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono tabular-nums text-cyan-300">
                                  {ps.damage}
                                </td>
                                {!isCs && (
                                  <>
                                    <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-300">
                                      {ps.revivals ?? 0}
                                    </td>
                                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-400">
                                      {ps.survivalTime ?? '—'}
                                    </td>
                                  </>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#070b12]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-white/[0.06] text-slate-400">
                            <th className="py-2 px-3.5">Points Update</th>
                            <th className="py-2 px-3.5 text-right">
                              {isCs ? 'Round Pts' : 'Place Pts'}
                            </th>
                            <th className="py-2 px-3.5 text-right">Kill Pts</th>
                            <th className="py-2 px-3.5 text-right">Match Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {sub.suggestedScores.map((row) => (
                            <tr key={row.teamId}>
                              <td className="py-2 px-3.5 font-medium text-slate-100">
                                {row.teamName}{' '}
                                <span className="font-mono text-slate-400">[{row.tag}]</span>
                              </td>
                              <td className="py-2 px-3.5 text-right font-mono tabular-nums text-slate-300">
                                +{row.placementPts}
                              </td>
                              <td className="py-2 px-3.5 text-right font-mono tabular-nums text-slate-300">
                                +{row.killPts}
                              </td>
                              <td className="py-2 px-3.5 text-right font-mono tabular-nums font-semibold text-cyan-300">
                                +{row.placementPts + row.killPts}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {sub.status === 'Pending Review' && (
                    <button
                      type="button"
                      onClick={() => onApproveResult(sub.id)}
                      className="w-full sm:w-fit min-h-[44px] px-5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approve & Update Live Points Table</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {tab === 'rooms' && canEvents && (
        <section className="space-y-3">
          {roomError && (
            <p role="alert" className="text-xs text-rose-400 font-medium bg-rose-500/10 border border-rose-400/30 rounded-xl px-3.5 py-2.5">
              {roomError}
            </p>
          )}
          {roomFeedback && (
            <p className="text-xs text-emerald-300 font-medium bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3.5 py-2.5">
              {roomFeedback}
            </p>
          )}

          {tournaments.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-8 text-center space-y-3">
              <p className="text-sm text-slate-300">No tournaments published yet.</p>
              <button
                type="button"
                onClick={() => setTab('create')}
                className="min-h-[40px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Create First Event
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] divide-y divide-white/[0.06]">
              {tournaments.map((t) => {
                const draft = roomDrafts[t.id] || { id: '', pw: '', released: false };
                const isReleased = Boolean(draft.released);
                const isSaving = roomSavingId === t.id;
                return (
                  <div
                    key={t.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-cyan-300 font-medium">
                        {t.game} · {t.format} · {t.mode === 'CS (Clash Squad)' ? 'CS 4v4' : t.mode} · {t.filledSlots}/{t.maxSlots} {t.slotUnit}
                      </p>
                      <h3 className="font-display text-xl font-bold text-slate-100 truncate">
                        {t.title}
                      </h3>
                      <p className="text-xs mt-0.5 text-slate-400">
                        Status:{' '}
                        <span className={isReleased ? 'text-emerald-400 font-medium' : 'text-amber-300 font-medium'}>
                          {isReleased ? 'Released early to registered squads' : 'Hidden until T-15'}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 w-full lg:w-auto">
                      <input
                        type="text"
                        maxLength={40}
                        value={draft.id}
                        onChange={(e) =>
                          setRoomDrafts((prev) => ({
                            ...prev,
                            [t.id]: { ...draft, id: e.target.value },
                          }))
                        }
                        aria-label={`Room ID for ${t.title}`}
                        placeholder="Room ID"
                        className="flex-1 sm:w-36 min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                      />
                      <input
                        type="text"
                        maxLength={40}
                        value={draft.pw}
                        onChange={(e) =>
                          setRoomDrafts((prev) => ({
                            ...prev,
                            [t.id]: { ...draft, pw: e.target.value },
                          }))
                        }
                        aria-label={`Password for ${t.title}`}
                        placeholder="Password"
                        className="flex-1 sm:w-28 min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={async () => {
                          setRoomError('');
                          setRoomFeedback('');
                          const cleanId = draft.id.trim();
                          const cleanPw = draft.pw.trim();
                          if (!cleanId || !cleanPw) {
                            setRoomError(`Enter both Room ID and Password for "${t.title}".`);
                            return;
                          }
                          setRoomSavingId(t.id);
                          try {
                            await onReleaseRoom(t.id, cleanId, cleanPw);
                            setRoomDrafts((prev) => ({
                              ...prev,
                              [t.id]: { id: cleanId, pw: cleanPw, released: true },
                            }));
                            setRoomFeedback(`Room keys released for "${t.title}".`);
                          } catch (err) {
                            setRoomError(
                              err instanceof Error ? err.message : 'Unable to release room credentials.'
                            );
                          } finally {
                            setRoomSavingId(null);
                          }
                        }}
                        className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                          isReleased
                            ? 'bg-emerald-400/15 border border-emerald-400/35 text-emerald-300 hover:bg-emerald-400/25'
                            : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                        }`}
                      >
                        {isReleased ? (
                          <>
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{isSaving ? 'Saving…' : 'Update Keys'}</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            <span>{isSaving ? 'Saving…' : 'Release Room'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'create' && canEvents && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6 max-w-3xl space-y-5"
        >
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100">
              Publish New Tournament
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Supports Solo (48, 100, or any custom slot count), Duo, Trio, Squad, Bermuda/Long Map BR, and CS 4v4 matches.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="sm:col-span-2 block">
              <span className="text-xs font-medium text-slate-300">Tournament Title</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Bermuda Solo 100 Championship"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Game</span>
              <select
                value={game}
                onChange={(e) => handleGameChange(e.target.value as GameTitle)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="Free Fire MAX" className="bg-[#0e1522]">Free Fire MAX</option>
                <option value="BGMI" className="bg-[#0e1522]">BGMI</option>
                <option value="Clash of Clans" className="bg-[#0e1522]">Clash of Clans</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Format</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as MatchFormat)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="Solo" className="bg-[#0e1522]">Solo (1 player / slot)</option>
                <option value="Duo" className="bg-[#0e1522]">Duo (2 players / slot)</option>
                <option value="Trio" className="bg-[#0e1522]">Trio (3 players / slot)</option>
                <option value="Squad" className="bg-[#0e1522]">Squad (4 players / slot)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Match Mode</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as MatchMode)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {game === 'Clash of Clans' ? (
                  <>
                    <option value="Clan War" className="bg-[#0e1522]">Clan War</option>
                    <option value="Legend Ladder" className="bg-[#0e1522]">Legend Ladder</option>
                  </>
                ) : (
                  <>
                    <option value="BR / Long Map" className="bg-[#0e1522]">BR / Long Map (Bermuda, Erangel)</option>
                    <option value="CS (Clash Squad)" className="bg-[#0e1522]">CS (Clash Squad)</option>
                  </>
                )}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Entry Type</span>
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as EntryType)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="Free" className="bg-[#0e1522]">Free</option>
                <option value="Sponsor-Funded" className="bg-[#0e1522]">Sponsor-Funded</option>
                <option value="Unpaid/Scrims" className="bg-[#0e1522]">Unpaid/Scrims</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Prize Pool</span>
              <input
                type="text"
                value={prizePool}
                onChange={(e) => setPrizePool(e.target.value)}
                disabled={entryType === 'Unpaid/Scrims'}
                placeholder="₹25,000"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 disabled:opacity-50 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Starts in (minutes)</span>
              <input
                type="number"
                min={5}
                value={startsInMin}
                onChange={(e) => setStartsInMin(Number(e.target.value))}
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono tabular-nums text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            {entryType === 'Sponsor-Funded' && (
              <label className="sm:col-span-2 block">
                <span className="text-xs font-medium text-slate-300">Sponsor Name</span>
                <input
                  type="text"
                  value={sponsor}
                  onChange={(e) => setSponsor(e.target.value)}
                  placeholder="HyperVolt Energy"
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>
            )}

            <div className="sm:col-span-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">
                  Max Slots ({getSlotUnitLabel(game, format)} — enter any number)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SLOT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMaxSlots(preset)}
                      className={`min-h-[30px] px-2.5 rounded-md font-mono text-xs transition-colors cursor-pointer ${
                        maxSlots === preset
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'bg-[#070b12] border border-white/[0.1] text-slate-300 hover:text-slate-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min={2}
                max={500}
                value={maxSlots}
                onChange={(e) => setMaxSlots(Number(e.target.value))}
                placeholder="48, 100, or any custom count (max 500)"
                className="w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono tabular-nums text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">Map / Mode Arena</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {MAP_PRESETS[game].map((presetMap) => (
                    <button
                      key={presetMap}
                      type="button"
                      onClick={() => setMap(presetMap)}
                      className={`min-h-[30px] px-2.5 rounded-md text-xs transition-colors cursor-pointer ${
                        map === presetMap
                          ? 'bg-[#182338] border border-cyan-400/50 text-cyan-300'
                          : 'bg-[#070b12] border border-white/[0.1] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {presetMap}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                maxLength={80}
                value={map}
                onChange={(e) => setMap(e.target.value)}
                placeholder="Bermuda / Erangel / Nexterra (CS)"
                className="w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">
                Custom Room ID <span className="text-slate-500">(optional)</span>
              </span>
              <input
                type="text"
                maxLength={40}
                value={customRoomId}
                onChange={(e) => setCustomRoomId(e.target.value)}
                placeholder="Auto-generated if blank"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">
                Room Password <span className="text-slate-500">(optional)</span>
              </span>
              <input
                type="text"
                maxLength={40}
                value={customRoomPassword}
                onChange={(e) => setCustomRoomPassword(e.target.value)}
                placeholder="Auto-generated if blank"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>
          </div>

          {createError && (
            <p role="alert" className="text-sm text-rose-400 font-medium">{createError}</p>
          )}
          {createToast && (
            <p className="text-sm text-emerald-400 font-medium">{createToast}</p>
          )}

          <button
            type="submit"
            disabled={creatingEvent}
            className="min-h-[46px] px-6 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{creatingEvent ? 'Publishing…' : 'Publish Tournament'}</span>
          </button>
        </form>
      )}
    </div>
  );
};
