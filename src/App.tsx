import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { CheckCircle2, Loader2, Lock, Pin, ShieldCheck } from 'lucide-react';
import { AdminPanelView } from './components/admin/AdminPanelView';
import { AuthModal } from './components/auth/AuthModal';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { FragGridGuide } from './components/guide/FragGridGuide';
import { BottomNav } from './components/layout/BottomNav';
import { Header } from './components/layout/Header';
import { MatchLobbyView } from './components/lobby/MatchLobbyView';
import { ProfileView } from './components/profile/ProfileView';
import { SquadRegistrationModal } from './components/squads/SquadRegistrationModal';
import { SquadsView } from './components/squads/SquadsView';
import { TournamentsFeed } from './components/tournaments/TournamentsFeed';
import { getRequiredPlayersForFormat, INITIAL_TOURNAMENTS } from './data/mockData';
import { authedFetch } from './lib/apiClient';
import { auth } from './lib/firebase';
import {
  approveAllPendingGameProfiles,
  createAnnouncementRecord,
  createSquadRecord,
  createTournamentRecord,
  decideGameProfileVerification,
  deleteAnnouncementRecord,
  deleteTournamentRecord,
  deleteUserRecordByAdmin,
  publishMatchResultRecord,
  registerSquadForTournament,
  seedSampleTournaments,
  submitGameProfileWithUniqueLock,
  subscribeAllUsers,
  subscribeAnnouncements,
  subscribeOrganizerSettings,
  subscribePendingGameProfiles,
  subscribeTournaments,
  subscribeUserGameProfiles,
  subscribeUserRegistrations,
  subscribeUserSquads,
  unlinkGameProfileWithLock,
  updateAnnouncementRecord,
  updateMasterBypassSetting,
  updateSquadMembersRecord,
  updateTournamentRecord,
  updateTournamentRoomSecret,
  updateUserProfileDetails,
  updateUserRole,
  upsertUserProfile,
  type GameProfileDoc,
  type ManagedUserRecord,
  type UserProfileUpdateInput,
} from './services/firestoreService';
import type {
  Announcement,
  AnnouncementCategory,
  AppView,
  EntryType,
  GameTitle,
  LinkedGameAccounts,
  MatchFormat,
  MatchMode,
  ProfileVerificationCheck,
  ResultSubmission,
  Squad,
  SquadMember,
  Tournament,
  UserProfile,
  UserRole,
  VerificationRequest,
  VerificationStatus,
} from './types/esports';
import { attachGlobalAudioListeners, audioEngine } from './utils/audioEngine';
import { canManageEvents, canVerifyUids, getRoleMeta, isStaffRole } from './utils/roles';
import type { ScoredTeamRow } from './utils/scoring';

function makeEmptyLinkedAccounts(seedSuffix = '1049'): LinkedGameAccounts {
  return {
    coc: {
      playerTag: '',
      apiToken: '',
      villageName: '',
      townHallLevel: 16,
      clanName: '',
      status: 'Unlinked',
    },
    bgmi: {
      numericUid: '',
      ign: '',
      bioCode: `FG-B${seedSuffix}`,
      status: 'Unlinked',
    },
    freeFire: {
      numericUid: '',
      ign: '',
      bioCode: `FG-F${seedSuffix}`,
      status: 'Unlinked',
    },
  };
}

function toVerificationStatus(
  status: 'pending' | 'verified' | 'rejected'
): VerificationStatus {
  if (status === 'verified') return 'Verified & Bound';
  if (status === 'rejected') return 'Rejected';
  return 'Pending';
}

function buildLinkedAccounts(
  docs: GameProfileDoc[],
  seedSuffix: string
): LinkedGameAccounts {
  const base = makeEmptyLinkedAccounts(seedSuffix);
  docs.forEach((docItem) => {
    if (docItem.game === 'coc') {
      base.coc = {
        playerTag: docItem.gameUid,
        apiToken: '',
        villageName: docItem.villageName || docItem.ign,
        townHallLevel: docItem.townHallLevel,
        clanName: docItem.clanName || 'Not synced',
        status: toVerificationStatus(docItem.verificationStatus),
        verifiedAt: docItem.boundAt
          ? docItem.boundAt.toDate().toLocaleDateString()
          : undefined,
      };
    } else if (docItem.game === 'bgmi') {
      base.bgmi = {
        numericUid: docItem.gameUid,
        ign: docItem.ign,
        bioCode: docItem.verificationCode || base.bgmi.bioCode,
        screenshotName: docItem.screenshotName || undefined,
        status: toVerificationStatus(docItem.verificationStatus),
        verifiedAt: docItem.boundAt
          ? docItem.boundAt.toDate().toLocaleDateString()
          : undefined,
        aiCheck: docItem.aiConfidence
          ? {
              detected_game: 'BGMI',
              detected_uid: docItem.gameUid,
              detected_ign: docItem.ign,
              detected_bio_code: docItem.aiFlags.some((f) => /missing_bio_code|bio_code_mismatch/i.test(f))
                ? null
                : docItem.verificationCode,
              account_level: null,
              uid_matches: true,
              ign_matches: true,
              bio_code_matches: !docItem.aiFlags.some((f) => /missing_bio_code|bio_code_mismatch/i.test(f)),
              verified_match:
                docItem.verificationStatus === 'verified' && docItem.aiFlags.length === 0,
              confidence: docItem.aiConfidence,
              flags: docItem.aiFlags,
            }
          : undefined,
      };
    } else if (docItem.game === 'freefire') {
      base.freeFire = {
        numericUid: docItem.gameUid,
        ign: docItem.ign,
        bioCode: docItem.verificationCode || base.freeFire.bioCode,
        screenshotName: docItem.screenshotName || undefined,
        status: toVerificationStatus(docItem.verificationStatus),
        verifiedAt: docItem.boundAt
          ? docItem.boundAt.toDate().toLocaleDateString()
          : undefined,
        aiCheck: docItem.aiConfidence
          ? {
              detected_game: 'Free Fire',
              detected_uid: docItem.gameUid,
              detected_ign: docItem.ign,
              detected_bio_code: docItem.aiFlags.some((f) => /missing_bio_code|bio_code_mismatch/i.test(f))
                ? null
                : docItem.verificationCode,
              account_level: null,
              uid_matches: true,
              ign_matches: true,
              bio_code_matches: !docItem.aiFlags.some((f) => /missing_bio_code|bio_code_mismatch/i.test(f)),
              verified_match:
                docItem.verificationStatus === 'verified' && docItem.aiFlags.length === 0,
              confidence: docItem.aiConfidence,
              flags: docItem.aiFlags,
            }
          : undefined,
      };
    }
  });
  return base;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('feed');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [rawTournaments, setRawTournaments] = useState<Tournament[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [tournamentsLoading, setTournamentsLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [joinedIds, setJoinedIds] = useState<Set<string>>(new Set());
  const [joinedSquadNames, setJoinedSquadNames] = useState<Record<string, string>>({});

  const [selectedLobbyId, setSelectedLobbyId] = useState<string>('');
  const [registrationTournament, setRegistrationTournament] = useState<Tournament | null>(null);

  const [gameProfileDocs, setGameProfileDocs] = useState<GameProfileDoc[]>([]);
  const [squads, setSquads] = useState<Squad[]>([]);
  const [verificationRequests, setVerificationRequests] = useState<VerificationRequest[]>([]);
  const [resultSubmissions] = useState<ResultSubmission[]>([]);
  const [masterBypass, setMasterBypass] = useState<boolean>(false);
  const [allUsers, setAllUsers] = useState<ManagedUserRecord[]>([]);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    audioEngine.playClick('confirm');
  }, []);

  useEffect(() => {
    return attachGlobalAudioListeners();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser || !firebaseUser.emailVerified) {
        setUser(null);
        setGameProfileDocs([]);
        setSquads([]);
        setJoinedIds(new Set());
        setJoinedSquadNames({});
        setVerificationRequests([]);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await upsertUserProfile(firebaseUser);
        setUser(profile);
      } catch (err) {
        console.error('Failed to load user profile:', err);
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // 2. Verified-member tournaments & announcements subscriptions
  useEffect(() => {
    if (!authReady || !user) {
      setRawTournaments([]);
      setAnnouncements([]);
      setTournamentsLoading(false);
      return;
    }
    setTournamentsLoading(true);
    const unsubTourneys = subscribeTournaments((list) => {
      setRawTournaments(list);
      setTournamentsLoading(false);
      setSelectedLobbyId((prev) =>
        prev && list.some((t) => t.id === prev) ? prev : list[0]?.id || ''
      );
    });
    const unsubAnnouncements = subscribeAnnouncements(setAnnouncements);
    return () => {
      unsubTourneys();
      unsubAnnouncements();
    };
  }, [authReady, user]);

  // 3. Authenticated user subscriptions (only when authReady and user signed in)
  useEffect(() => {
    if (!authReady || !user) return;
    const unsubProfiles = subscribeUserGameProfiles(user.id, setGameProfileDocs);
    const unsubSquads = subscribeUserSquads(user.id, setSquads);
    let unsubRegs: (() => void) | undefined;
    let active = true;
    subscribeUserRegistrations(user.id, (ids, names) => {
      if (!active) return;
      setJoinedIds(ids);
      setJoinedSquadNames(names);
    }).then((fn) => {
      if (active) {
        unsubRegs = fn;
      } else {
        fn();
      }
    });
    const unsubSettings = subscribeOrganizerSettings((cfg) => {
      setMasterBypass(cfg.masterBypass);
    });
    return () => {
      active = false;
      unsubProfiles();
      unsubSquads();
      unsubSettings();
      if (unsubRegs) unsubRegs();
    };
  }, [authReady, user]);

  // 4. Staff verification queue (Admin & Guard) and user directory (Admin only)
  const effectiveUserRole = user?.role || (user?.isAdmin ? 'admin' : 'player');
  const canAccessAdmin = Boolean(user && isStaffRole(effectiveUserRole));
  const allowVerifyQueue = canVerifyUids(effectiveUserRole);
  const allowManageEvents = canManageEvents(effectiveUserRole);

  useEffect(() => {
    if (!authReady || !user || !allowVerifyQueue) {
      setVerificationRequests([]);
      return;
    }
    const unsub = subscribePendingGameProfiles(setVerificationRequests);
    return () => unsub();
  }, [authReady, user, allowVerifyQueue]);

  useEffect(() => {
    if (!authReady || !user?.isAdmin) {
      setAllUsers([]);
      return;
    }
    const unsub = subscribeAllUsers(setAllUsers);
    return () => unsub();
  }, [authReady, user?.isAdmin]);

  const tournaments = useMemo(
    () =>
      rawTournaments.map((t) => ({
        ...t,
        joinedByUser: joinedIds.has(t.id),
        joinedSquadName: joinedSquadNames[t.id],
      })),
    [rawTournaments, joinedIds, joinedSquadNames]
  );

  // Sanitized read-only preview catalog for unverified/signed-out visitors (no room keys or member registrations)
  const previewTournaments = useMemo<Tournament[]>(
    () =>
      INITIAL_TOURNAMENTS.map((t) => ({
        ...t,
        roomId: '',
        roomPassword: '',
        roomReleased: false,
        joinedByUser: false,
        joinedSquadName: undefined,
        registeredTeams: [],
      })),
    []
  );

  const linkedAccounts = useMemo(() => {
    const suffix = user ? user.id.slice(0, 4).toUpperCase() : '1049';
    return buildLinkedAccounts(gameProfileDocs, suffix);
  }, [gameProfileDocs, user]);

  useEffect(() => {
    if (activeView === 'admin' && !canAccessAdmin) {
      setActiveView('feed');
    }
  }, [activeView, canAccessAdmin]);

  const handleNavigate = (view: AppView) => {
    if (view === 'admin' && !canAccessAdmin) {
      setActiveView('feed');
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLobby = (tournament: Tournament) => {
    if (!user) {
      showToast('Sign in with a verified Google account to enter match lobbies');
      setAuthModalOpen(true);
      return;
    }
    setSelectedLobbyId(tournament.id);
    handleNavigate('lobby');
  };

  const handleJoinClick = (tournament: Tournament) => {
    if (!user) {
      showToast('Sign in with a verified Google account to join tournaments');
      setAuthModalOpen(true);
      return;
    }
    setRegistrationTournament(tournament);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out of FragGrid');
  };

  const handleSeedTournaments = async () => {
    if (!user?.isAdmin) return;
    setSeeding(true);
    try {
      const count = await seedSampleTournaments(user.id);
      showToast(`Added ${count} sample tournaments to Firestore`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to seed tournaments');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateSquad = async (
    name: string,
    tag: string,
    primaryGame: GameTitle
  ): Promise<Squad | null> => {
    if (!user) {
      setAuthModalOpen(true);
      return null;
    }
    const ownLinks: SquadMember['linkedIds'] = {};
    if (linkedAccounts.bgmi.numericUid) {
      ownLinks.BGMI = {
        idValue: linkedAccounts.bgmi.numericUid,
        ign: linkedAccounts.bgmi.ign,
        verified: linkedAccounts.bgmi.status === 'Verified & Bound',
      };
    }
    if (linkedAccounts.freeFire.numericUid) {
      ownLinks['Free Fire MAX'] = {
        idValue: linkedAccounts.freeFire.numericUid,
        ign: linkedAccounts.freeFire.ign,
        verified: linkedAccounts.freeFire.status === 'Verified & Bound',
      };
    }
    if (linkedAccounts.coc.playerTag) {
      ownLinks['Clash of Clans'] = {
        idValue: linkedAccounts.coc.playerTag,
        ign: `${linkedAccounts.coc.villageName || user.handle} (TH${linkedAccounts.coc.townHallLevel})`,
        verified: linkedAccounts.coc.status === 'Verified & Bound',
      };
    }
    const captainMember: SquadMember = {
      id: `m-${user.id.slice(0, 6)}`,
      name: user.name,
      handle: user.handle,
      role: 'IGL',
      linkedIds: ownLinks,
    };
    const created = await createSquadRecord(user.id, name, tag, primaryGame, [captainMember]);
    showToast(`Created squad ${name} [${tag}]`);
    return created;
  };

  const handleAddMember = async (squadId: string, member: Omit<SquadMember, 'id'>) => {
    const target = squads.find((s) => s.id === squadId);
    if (!target || target.members.length >= 4) return;
    const nextMembers = [...target.members, { ...member, id: `m-${Date.now()}` }];
    await updateSquadMembersRecord(squadId, nextMembers);
    showToast(`Added ${member.handle} to squad`);
  };

  const handleRemoveMember = async (squadId: string, memberId: string) => {
    const target = squads.find((s) => s.id === squadId);
    if (!target) return;
    await updateSquadMembersRecord(
      squadId,
      target.members.filter((m) => m.id !== memberId)
    );
  };

  const handleVerifyMember = async (
    squadId: string,
    memberId: string,
    game: GameTitle
  ) => {
    const target = squads.find((s) => s.id === squadId);
    if (!target) return;
    const nextMembers = target.members.map((m) => {
      if (m.id !== memberId) return m;
      const existing = m.linkedIds[game];
      if (!existing?.idValue) return m;
      return {
        ...m,
        linkedIds: {
          ...m.linkedIds,
          [game]: {
            ...existing,
            verified: true,
          },
        },
      };
    });
    await updateSquadMembersRecord(squadId, nextMembers);
    showToast(`Marked ${game} UID verified for roster`);
  };

  const handleApproveSquadMembers = async (squadId: string, game: GameTitle) => {
    const target = squads.find((s) => s.id === squadId);
    if (!target) return;
    const nextMembers = target.members.map((m) => {
      const existing = m.linkedIds[game];
      if (!existing) return m;
      return {
        ...m,
        linkedIds: {
          ...m.linkedIds,
          [game]: { ...existing, verified: true },
        },
      };
    });
    await updateSquadMembersRecord(squadId, nextMembers);
    showToast(`Approved all ${game} members for ${target.name}`);
  };

  const handleConfirmRegistration = async (tournamentId: string, squad: Squad) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const target = tournaments.find((t) => t.id === tournamentId);
    if (!target) return;

    const requiredCount = getRequiredPlayersForFormat(target.format);
    const activeMembers = squad.members.slice(0, requiredCount);
    const memberGameUids = activeMembers
      .map((m) => m.linkedIds[target.game]?.idValue || '')
      .filter((uid) => uid.trim().length >= 3);

    const slotNumber = await registerSquadForTournament({
      tournamentId,
      game: target.game,
      captainId: user.id,
      captainName: user.handle,
      squadName: squad.name,
      squadTag: squad.tag,
      memberGameUids,
      isAdmin: user.isAdmin,
    });

    setRegistrationTournament(null);
    setSelectedLobbyId(tournamentId);
    setActiveView('lobby');
    showToast(`Slot #${slotNumber} locked for ${squad.name} in ${target.title}`);
  };

  const handleVerifyCoc = async (playerTag: string, apiToken: string): Promise<string> => {
    if (!user) {
      setAuthModalOpen(true);
      throw new Error('Sign in with Google first.');
    }
    const resp = await authedFetch('/api/coc/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerTag, apiToken, mode: 'verify' }),
    });
    const data = (await resp.json()) as {
      error?: string;
      notice?: string;
      adminBypass?: boolean;
      player?: {
        tag: string;
        villageName: string | null;
        townHallLevel: number | null;
        clanName: string | null;
      };
    };
    if (!resp.ok) {
      throw new Error(data.error || 'Clash of Clans verification failed.');
    }

    const resolvedTag = data.player?.tag || playerTag;
    const villageName = data.player?.villageName || undefined;
    const townHallLevel =
      typeof data.player?.townHallLevel === 'number' ? data.player.townHallLevel : undefined;
    const clanName = data.player?.clanName || undefined;

    await submitGameProfileWithUniqueLock({
      userId: user.id,
      isAdmin: user.isAdmin,
      masterBypass,
      game: 'coc',
      gameUid: resolvedTag,
      ign: villageName || user.handle,
      verificationCode: `COC-${resolvedTag.replace('#', '').slice(0, 6)}`,
      townHallLevel,
      villageName,
      clanName,
    });

    const msg =
      data.notice ||
      (villageName && townHallLevel
        ? `Verified ${villageName} (TH ${townHallLevel}) · ${resolvedTag}`
        : `Bound Clash of Clans tag ${resolvedTag}`);
    showToast(msg);
    return msg;
  };

  const handleRecheckCoc = async (playerTag: string): Promise<string> => {
    if (!user) {
      setAuthModalOpen(true);
      throw new Error('Sign in with Google first.');
    }
    const resp = await authedFetch('/api/coc/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerTag, mode: 'recheck' }),
    });
    const data = (await resp.json()) as {
      error?: string;
      notice?: string;
      player?: {
        tag: string;
        villageName: string | null;
        townHallLevel: number | null;
        clanName: string | null;
      };
    };
    if (!resp.ok) {
      throw new Error(data.error || 'Unable to recheck Clash of Clans village.');
    }

    const resolvedTag = data.player?.tag || playerTag;
    const villageName = data.player?.villageName || undefined;
    const townHallLevel =
      typeof data.player?.townHallLevel === 'number' ? data.player.townHallLevel : undefined;
    const clanName = data.player?.clanName || undefined;

    await submitGameProfileWithUniqueLock({
      userId: user.id,
      isAdmin: user.isAdmin,
      masterBypass,
      game: 'coc',
      gameUid: resolvedTag,
      ign: villageName || linkedAccounts.coc.villageName || user.handle,
      verificationCode: `COC-${resolvedTag.replace('#', '').slice(0, 6)}`,
      townHallLevel,
      villageName,
      clanName,
    });

    const msg =
      data.notice ||
      (villageName && townHallLevel
        ? `Refreshed ${villageName} (TH ${townHallLevel}) · ${clanName || 'No Clan'}`
        : `Re-checked Clash of Clans tag ${resolvedTag}`);
    showToast(msg);
    return msg;
  };

  const handleUnlinkGame = async (game: 'coc' | 'bgmi' | 'freefire') => {
    if (!user) {
      setAuthModalOpen(true);
      throw new Error('Sign in with Google first.');
    }
    await unlinkGameProfileWithLock(user.id, game, user.isAdmin);
    showToast(
      `Unlinked ${
        game === 'coc' ? 'Clash of Clans' : game === 'bgmi' ? 'BGMI' : 'Free Fire MAX'
      } account`
    );
  };

  const handleSubmitUidRequest = async (
    game: 'BGMI' | 'Free Fire MAX',
    numericUid: string,
    ign: string,
    screenshotName?: string,
    aiCheck?: ProfileVerificationCheck
  ): Promise<'pending' | 'verified'> => {
    if (!user) {
      setAuthModalOpen(true);
      throw new Error('Sign in with Google first.');
    }
    const gameKey = game === 'BGMI' ? 'bgmi' : 'freefire';
    const bioCode =
      game === 'BGMI' ? linkedAccounts.bgmi.bioCode : linkedAccounts.freeFire.bioCode;

    const result = await submitGameProfileWithUniqueLock({
      userId: user.id,
      isAdmin: user.isAdmin,
      masterBypass,
      game: gameKey,
      gameUid: numericUid,
      ign,
      verificationCode: bioCode,
      screenshotName,
      aiCheck,
    });

    showToast(
      result.status === 'verified'
        ? `${game} UID uniquely bound and verified`
        : `${game} UID reserved & sent to Admin queue`
    );
    return result.status;
  };

  const handleUpdateProfile = async (updates: UserProfileUpdateInput) => {
    if (!user) {
      setAuthModalOpen(true);
      throw new Error('Sign in with Google first.');
    }
    await updateUserProfileDetails(user.id, updates);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            name: updates.displayName,
            handle: updates.handle,
            phone: updates.phone,
            gender: updates.gender,
            dob: updates.dob,
            bio: updates.bio,
            city: updates.city,
            state: updates.state,
            country: updates.country,
            pincode: updates.pincode,
            region: updates.region,
            avatarUrl: updates.avatarUrl,
          }
        : prev
    );
    showToast('Profile details saved');
  };

  const handleToggleMasterBypass = async (enabled: boolean) => {
    if (!user?.isAdmin) {
      throw new Error('Only admins can update organizer settings.');
    }
    await updateMasterBypassSetting(enabled, user.id);
    setMasterBypass(enabled);
    showToast(
      enabled
        ? 'Master Admin Bypass enabled'
        : 'Master Admin Bypass disabled'
    );
  };

  const handleApproveAllPending = async (): Promise<number> => {
    if (!user?.isAdmin) {
      throw new Error('Only admins can approve pending UIDs.');
    }
    const pendingIds = verificationRequests
      .filter((r) => r.status === 'Pending')
      .map((r) => r.id);
    const count = await approveAllPendingGameProfiles(pendingIds);
    showToast(`Approved ${count} pending game ID request(s)`);
    return count;
  };

  const handleAdminBypassBindPlayer = async (
    targetUid: string,
    game: 'bgmi' | 'freefire' | 'coc',
    gameUid: string,
    ign: string
  ) => {
    if (!user?.isAdmin) {
      throw new Error('Only admins can bypass and bind accounts for other players.');
    }
    const cleanUid = gameUid.trim();
    const cleanIgn = ign.trim();
    if (!targetUid || cleanUid.length < 3 || !cleanIgn) {
      throw new Error('Select a player and enter a valid UID/Tag and IGN.');
    }
    await submitGameProfileWithUniqueLock({
      userId: targetUid,
      isAdmin: true,
      masterBypass: true,
      game,
      gameUid: game === 'coc' && !cleanUid.startsWith('#') ? `#${cleanUid.toUpperCase()}` : cleanUid,
      ign: cleanIgn,
      verificationCode: 'ADMIN-BYPASS',
      villageName: game === 'coc' ? cleanIgn : undefined,
    });
    const label = game === 'coc' ? 'Clash of Clans' : game === 'bgmi' ? 'BGMI' : 'Free Fire MAX';
    showToast(`Bypassed & verified ${label} for ${cleanIgn}`);
  };

  const handleAdminUnlinkPlayer = async (
    targetUid: string,
    game: 'bgmi' | 'freefire' | 'coc'
  ) => {
    if (!user?.isAdmin) {
      throw new Error('Only admins can unlink accounts for other players.');
    }
    if (!targetUid) {
      throw new Error('Select a player first.');
    }
    await unlinkGameProfileWithLock(targetUid, game, true);
    const label = game === 'coc' ? 'Clash of Clans' : game === 'bgmi' ? 'BGMI' : 'Free Fire MAX';
    showToast(`Force-unlinked ${label} account`);
  };

  const handleDecideVerification = async (
    requestId: string,
    decision: 'Approved' | 'Rejected'
  ) => {
    if (!allowVerifyQueue) {
      throw new Error('Only admins and guards can review player UID verifications.');
    }
    await decideGameProfileVerification(requestId, decision);
    showToast(
      decision === 'Approved'
        ? 'Approved and bound player game UID'
        : 'Rejected player UID verification'
    );
  };

  const handleUpdateUserRole = async (uid: string, nextRole: UserRole) => {
    if (!user?.isAdmin) {
      throw new Error('Only admins can update member roles.');
    }
    await updateUserRole(uid, nextRole);
    if (uid === user.id) {
      setUser((prev) =>
        prev ? { ...prev, role: nextRole, isAdmin: nextRole === 'admin' } : prev
      );
    }
    showToast(`Role updated to ${nextRole}`);
  };

  const handleCreateTournament = async (input: {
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
  }) => {
    if (!allowManageEvents) {
      throw new Error('Only admins and organizers can create tournaments.');
    }
    await createTournamentRecord({
      createdBy: user!.id,
      ...input,
    });
    showToast(`Published tournament: ${input.title}`);
  };

  const handleReleaseRoom = async (
    tournamentId: string,
    roomId: string,
    roomPassword: string
  ) => {
    if (!allowManageEvents) {
      throw new Error('Only admins and organizers can release room credentials.');
    }
    await updateTournamentRoomSecret(tournamentId, roomId, roomPassword, true);
    showToast('Room ID & Password updated and released for registered players');
  };

  const handlePublishScoredMatch = async (
    tournamentId: string,
    matchId: string | null,
    rows: ScoredTeamRow[],
    isClashSquad: boolean
  ) => {
    if (!allowManageEvents) {
      throw new Error('Only admins and organizers can publish match scores.');
    }
    await publishMatchResultRecord({
      tournamentId,
      matchId,
      rows,
      isClashSquad,
      publishedBy: user!.id,
      isAdmin: user!.isAdmin,
    });
    const target = tournaments.find((t) => t.id === tournamentId);
    showToast(
      `Published ${rows.length} teams to ${target?.title || 'tournament'} leaderboard`
    );
  };

  const handleUpdateTournament = async (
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
  ) => {
    if (!allowManageEvents) {
      throw new Error('Only admins and organizers can edit tournaments and rules.');
    }
    await updateTournamentRecord(tournamentId, updates);
    showToast(`Updated tournament: ${updates.title}`);
  };

  const handleDeleteTournament = async (tournamentId: string) => {
    if (!user?.isAdmin) {
      throw new Error('Only admins can delete tournaments.');
    }
    await deleteTournamentRecord(tournamentId);
    showToast('Tournament deleted');
  };

  const handleCreateAnnouncement = async (input: {
    title: string;
    body: string;
    category: AnnouncementCategory;
    pinned: boolean;
  }) => {
    if (!user || !allowManageEvents) {
      throw new Error('Only admins and organizers can publish official posts.');
    }
    await createAnnouncementRecord({
      ...input,
      authorId: user.id,
      authorName: user.name || user.handle,
      authorRole: effectiveUserRole,
    });
    showToast('Official post published');
  };

  const handleUpdateAnnouncement = async (
    id: string,
    updates: {
      title: string;
      body: string;
      category: AnnouncementCategory;
      pinned: boolean;
    }
  ) => {
    if (!allowManageEvents) {
      throw new Error('Only admins and organizers can edit official posts.');
    }
    await updateAnnouncementRecord(id, updates);
    showToast('Official post updated');
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!allowManageEvents) {
      throw new Error('Only admins and organizers can delete official posts.');
    }
    await deleteAnnouncementRecord(id);
    showToast('Official post deleted');
  };

  const handleDeleteUserRecord = async (uid: string) => {
    if (!user?.isAdmin) {
      throw new Error('Only admins can remove member records.');
    }
    await deleteUserRecordByAdmin(uid);
    showToast('Member record removed');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#070b12] text-slate-300 flex items-center justify-center gap-2.5 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-cyan-300" />
        <span>Loading FragGrid…</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#070b12] text-slate-100">
      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        user={user}
        showAdmin={canAccessAdmin}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-12">
        {!user ? (
          activeView === 'feed' ? (
            <TournamentsFeed
              tournaments={previewTournaments}
              loading={false}
              isAdmin={false}
              previewOnly
              onOpenAuth={() => setAuthModalOpen(true)}
              onJoin={handleJoinClick}
              onOpenLobby={handleOpenLobby}
              onGoToProfile={() => setAuthModalOpen(true)}
            />
          ) : (
            <section className="max-w-xl mx-auto mt-10 rounded-2xl border border-cyan-400/25 bg-[#0e1522] p-8 sm:p-10 text-center space-y-5 shadow-2xl">
              <div className="w-14 h-14 mx-auto rounded-2xl border border-cyan-400/35 bg-cyan-400/10 flex items-center justify-center">
                <Lock className="w-7 h-7 text-cyan-300" />
              </div>
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verified Members Only</span>
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-100">
                  Sign In to Unlock {activeView === 'lobby' ? 'Match Lobbies' : activeView === 'squads' ? 'Squads' : activeView === 'profile' ? 'Your Profile' : 'FragGrid'}
                </h1>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Unverified visitors can preview tournaments only. Sign in with a verified Google
                  account to join events, unlock room keys, use voice translate, manage squads, or
                  chat with the assistant.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="min-h-[46px] px-6 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Sign In with Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('feed')}
                  className="min-h-[46px] px-5 rounded-xl border border-white/[0.14] bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 font-medium text-sm inline-flex items-center justify-center cursor-pointer"
                >
                  <span>Preview Tournaments</span>
                </button>
              </div>
            </section>
          )
        ) : (
          <>
            {activeView === 'feed' && (
              <div className="space-y-6">
                {announcements.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Official Announcements
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {announcements.slice(0, 4).map((post) => {
                        const authorMeta = getRoleMeta(post.authorRole);
                        return (
                          <article
                            key={post.id}
                            className={`rounded-2xl border p-4 space-y-1.5 ${
                              post.pinned
                                ? 'border-amber-400/40 bg-amber-400/[0.06]'
                                : 'border-white/[0.08] bg-[#0e1522]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                                {post.pinned && <Pin className="w-3 h-3 text-amber-300" />}
                                <span className="uppercase tracking-wider text-cyan-300">
                                  {post.category}
                                </span>
                              </span>
                              <span className={authorMeta.textClass}>
                                {post.authorName} · {authorMeta.label}
                              </span>
                            </div>
                            <h3 className="text-sm font-semibold text-slate-100">{post.title}</h3>
                            <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                              {post.body}
                            </p>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}

                <TournamentsFeed
                  tournaments={tournaments}
                  loading={tournamentsLoading}
                  isAdmin={Boolean(user?.isAdmin)}
                  seeding={seeding}
                  onSeedTournaments={handleSeedTournaments}
                  onJoin={handleJoinClick}
                  onOpenLobby={handleOpenLobby}
                  onGoToProfile={() => handleNavigate('profile')}
                />
              </div>
            )}

            {activeView === 'lobby' && (
              <MatchLobbyView
                tournaments={tournaments}
                selectedTournamentId={selectedLobbyId}
                user={user}
                onOpenAuth={() => setAuthModalOpen(true)}
                onSelectTournament={setSelectedLobbyId}
                onJoinTournament={handleJoinClick}
                onGoToScoreMatch={() => handleNavigate('admin')}
              />
            )}

            {activeView === 'squads' && (
              <SquadsView
                isSignedIn={Boolean(user)}
                masterBypass={masterBypass}
                onOpenAuth={() => setAuthModalOpen(true)}
                squads={squads}
                onCreateSquad={handleCreateSquad}
                onAddMember={handleAddMember}
                onRemoveMember={handleRemoveMember}
                onVerifyMember={handleVerifyMember}
                onApproveSquadMembers={handleApproveSquadMembers}
              />
            )}

            {activeView === 'profile' && (
              <ProfileView
                user={user}
                linkedAccounts={linkedAccounts}
                onOpenAuth={() => setAuthModalOpen(true)}
                onSignOut={handleSignOut}
                onUpdateProfile={handleUpdateProfile}
                onVerifyCoc={handleVerifyCoc}
                onRecheckCoc={handleRecheckCoc}
                onUnlinkGame={handleUnlinkGame}
                onSubmitUidRequest={handleSubmitUidRequest}
              />
            )}

            {activeView === 'admin' && canAccessAdmin && (
              <AdminPanelView
                user={user}
                allUsers={allUsers}
                onUpdateUserRole={handleUpdateUserRole}
                onDeleteUserRecord={handleDeleteUserRecord}
                masterBypass={masterBypass}
                onToggleMasterBypass={handleToggleMasterBypass}
                onApproveAllPending={handleApproveAllPending}
                onOpenAuth={() => setAuthModalOpen(true)}
                tournaments={tournaments}
                announcements={announcements}
                onCreateAnnouncement={handleCreateAnnouncement}
                onUpdateAnnouncement={handleUpdateAnnouncement}
                onDeleteAnnouncement={handleDeleteAnnouncement}
                onUpdateTournament={handleUpdateTournament}
                onDeleteTournament={handleDeleteTournament}
                verificationRequests={verificationRequests}
                resultSubmissions={resultSubmissions}
                onCreateTournament={handleCreateTournament}
                onDecideVerification={handleDecideVerification}
                onAdminBypassBindPlayer={handleAdminBypassBindPlayer}
                onAdminUnlinkPlayer={handleAdminUnlinkPlayer}
                onReleaseRoom={handleReleaseRoom}
                onApproveResult={() => {}}
                onPublishScoredMatch={handlePublishScoredMatch}
              />
            )}
          </>
        )}
      </main>

      <footer className="hidden md:block border-t border-white/[0.06] py-6">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex items-center justify-between text-xs text-slate-500">
          <span>FragGrid Esports · Competitive Mobile Tournaments</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('feed')}
              className="hover:text-slate-300 transition-colors cursor-pointer"
            >
              Tournaments
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('lobby')}
              className="hover:text-slate-300 transition-colors cursor-pointer"
            >
              Match Lobby
            </button>
            {canAccessAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="hover:text-slate-300 transition-colors cursor-pointer"
              >
                Organizer Admin
              </button>
            )}
          </div>
        </div>
      </footer>

      <BottomNav
        activeView={activeView}
        onNavigate={handleNavigate}
        showAdmin={canAccessAdmin}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(profile) => {
          setUser(profile);
          showToast(`Welcome, ${profile.handle}`);
        }}
      />

      <SquadRegistrationModal
        tournament={registrationTournament}
        squads={squads}
        isAdmin={Boolean(user?.isAdmin)}
        masterBypass={masterBypass}
        onClose={() => setRegistrationTournament(null)}
        onConfirmRegistration={handleConfirmRegistration}
        onVerifyMemberQuick={handleVerifyMember}
        onCreateQuickSquad={handleCreateSquad}
      />

      <OfflineIndicator />

      {user && (
        <FragGridGuide
          user={user}
          activeView={activeView}
          linkedAccounts={linkedAccounts}
          squadCount={squads.length}
          joinedCount={joinedIds.size}
          onNavigate={handleNavigate}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 flex items-center gap-2.5 rounded-xl bg-[#0e1522] border border-emerald-400/35 px-4 py-3 text-xs font-medium text-slate-100 shadow-2xl max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
