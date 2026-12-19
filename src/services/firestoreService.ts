import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getBannerForGame, getSlotUnitLabel } from '../data/mockData';
import type {
  Announcement,
  AnnouncementCategory,
  EntryType,
  GameTitle,
  MatchFormat,
  MatchMode,
  PointsRow,
  ProfileVerificationCheck,
  RegisteredTeam,
  Squad,
  SquadMember,
  Tournament,
  UserProfile,
  UserRole,
  VerificationRequest,
} from '../types/esports';
import { normalizeRole } from '../utils/roles';
import type { ScoredTeamRow } from '../utils/scoring';
import { db } from '../lib/firebase';
import {
  OperationType,
  handleFirestoreError,
  isPermissionDeniedError,
} from '../lib/firestoreErrors';

export type GameKey = 'bgmi' | 'freefire' | 'coc';

export const ADMIN_EMAIL = 'krishnagupta9411@gmail.com';
export const ROOM_REVEAL_LEAD_MS = 15 * 60 * 1000;

export function toGameKey(game: GameTitle): GameKey {
  if (game === 'BGMI') return 'bgmi';
  if (game === 'Free Fire MAX') return 'freefire';
  return 'coc';
}

export function fromGameKey(key: GameKey): GameTitle {
  if (key === 'bgmi') return 'BGMI';
  if (key === 'freefire') return 'Free Fire MAX';
  return 'Clash of Clans';
}

export function normalizeGameUid(uid: string): string {
  return uid
    .trim()
    .toUpperCase()
    .replace(/^#/, '')
    .replace(/[^A-Z0-9\-]/g, '');
}

export function makeSafeDocId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return `${fallbackPrefix}_${Date.now()}`;
  return cleaned.slice(0, 60);
}

export function makeBindingId(game: GameKey, rawUid: string): string {
  const norm = normalizeGameUid(rawUid);
  return `${game}_${norm}`.slice(0, 128);
}

export interface GameProfileDoc {
  id: string;
  userId: string;
  game: GameKey;
  gameUid: string;
  ign: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verificationCode: string;
  boundAt: Timestamp | null;
  townHallLevel: number | null;
  villageName: string | null;
  clanName: string | null;
  screenshotName: string | null;
  aiConfidence: 'high' | 'medium' | 'low' | null;
  aiFlags: string[];
  updatedAt: Timestamp | null;
}

export interface TournamentRoomCredentials {
  roomId: string;
  roomPassword: string;
  releasedByAdmin: boolean;
}

export interface RegistrationDoc {
  id: string;
  tournamentId: string;
  squadName: string;
  squadTag: string;
  captainId: string;
  captainName: string;
  memberGameUids: string[];
  slotNumber: number;
  createdAt: Timestamp | null;
}

export interface MatchResultDoc {
  id: string;
  tournamentId: string;
  matchId: string;
  isClashSquad: boolean;
  scoredTeams: {
    id: string;
    teamName: string;
    tag: string;
    rank: number | null;
    outcome: 'VICTORY' | 'DEFEAT' | null;
    roundScore: string | null;
    placementPts: number;
    killPts: number;
    totalPts: number;
    isPartial: boolean;
    players: { ign: string; kills: number; damage: number | null }[];
  }[];
  publishedBy: string;
  publishedAt: Timestamp | null;
}

// ---------- USERS ----------
const inFlightUserUpserts = new Map<string, Promise<UserProfile>>();

export function upsertUserProfile(
  firebaseUser: User,
  preferredDisplayName?: string
): Promise<UserProfile> {
  const existingPromise = inFlightUserUpserts.get(firebaseUser.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async (): Promise<UserProfile> => {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const path = `users/${firebaseUser.uid}`;
    try {
      // Ensure fresh auth token is attached before first Firestore call after sign-in
      await firebaseUser.getIdToken();

      const email = firebaseUser.email || '';
      const isBootstrapAdmin = Boolean(
        firebaseUser.emailVerified && email && email.toLowerCase() === ADMIN_EMAIL
      );

      const profile = await runTransaction(db, async (tx): Promise<UserProfile> => {
        const snap = await tx.get(userRef);

        if (!snap.exists()) {
          const fallbackName = email ? email.split('@')[0] : 'Player';
          const displayName = (
            preferredDisplayName?.trim() ||
            firebaseUser.displayName ||
            fallbackName
          ).slice(0, 80);
          const handle = (displayName.replace(/\s+/g, '').slice(0, 24) || 'Player').slice(0, 32);
          const role = isBootstrapAdmin ? 'admin' : 'player';
          const initialAvatar = firebaseUser.photoURL ? 'google' : '';

          tx.set(userRef, {
            uid: firebaseUser.uid,
            displayName,
            handle,
            email: email.slice(0, 160),
            role,
            avatarUrl: initialAvatar || null,
            region: 'Asia South',
            createdAt: serverTimestamp(),
          });

          return {
            id: firebaseUser.uid,
            name: displayName,
            handle,
            email,
            phone: firebaseUser.phoneNumber || '',
            authProvider: 'Google',
            role,
            isAdmin: role === 'admin',
            region: 'Asia South',
            gender: '',
            dob: '',
            bio: '',
            city: '',
            state: '',
            country: '',
            pincode: '',
            avatarUrl: initialAvatar,
            googlePhotoUrl: firebaseUser.photoURL || '',
          };
        }

        const data = snap.data();
        const role: UserRole = isBootstrapAdmin ? 'admin' : normalizeRole(data.role);
        const displayName = String(
          data.displayName || preferredDisplayName?.trim() || firebaseUser.displayName || 'Player'
        );
        const storedHandle =
          typeof data.handle === 'string' && data.handle.trim()
            ? data.handle.trim()
            : displayName.replace(/\s+/g, '').slice(0, 24) || 'Player';
        const storedEmail = typeof data.email === 'string' ? data.email : email;
        const storedPhone =
          typeof data.phoneNumber === 'string' ? data.phoneNumber : firebaseUser.phoneNumber || '';
        const storedGender = typeof data.gender === 'string' ? data.gender : '';
        const storedDob = typeof data.dob === 'string' ? data.dob : '';
        const storedBio = typeof data.bio === 'string' ? data.bio : '';
        const storedCity = typeof data.city === 'string' ? data.city : '';
        const storedState = typeof data.state === 'string' ? data.state : '';
        const storedCountry = typeof data.country === 'string' ? data.country : '';
        const storedPincode = typeof data.pincode === 'string' ? data.pincode : '';
        const storedRegion =
          typeof data.region === 'string' && data.region.trim() ? data.region : 'Asia South';
        const storedAvatar = typeof data.avatarUrl === 'string' ? data.avatarUrl : '';

        return {
          id: firebaseUser.uid,
          name: displayName,
          handle: storedHandle,
          email: storedEmail,
          phone: storedPhone,
          authProvider: 'Google',
          role,
          isAdmin: role === 'admin',
          region: storedRegion,
          gender: storedGender,
          dob: storedDob,
          bio: storedBio,
          city: storedCity,
          state: storedState,
          country: storedCountry,
          pincode: storedPincode,
          avatarUrl: storedAvatar,
          googlePhotoUrl: firebaseUser.photoURL || '',
        };
      });

      return profile;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      inFlightUserUpserts.delete(firebaseUser.uid);
    }
  })();

  inFlightUserUpserts.set(firebaseUser.uid, promise);
  return promise;
}

export interface UserProfileUpdateInput {
  displayName: string;
  handle: string;
  phone: string;
  gender: string;
  dob: string;
  bio: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  region: string;
  avatarUrl: string;
}

export async function updateUserProfileDetails(
  uid: string,
  updates: UserProfileUpdateInput
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const cleanName = updates.displayName.trim().slice(0, 80) || 'Player';
    const cleanHandle = updates.handle.trim().replace(/^@/, '').slice(0, 32) || cleanName.replace(/\s+/g, '').slice(0, 24);
    await updateDoc(userRef, {
      displayName: cleanName,
      handle: cleanHandle || 'Player',
      phoneNumber: updates.phone.trim().slice(0, 32) || null,
      gender: updates.gender.trim().slice(0, 32) || null,
      dob: updates.dob.trim().slice(0, 16) || null,
      bio: updates.bio.trim().slice(0, 280) || null,
      city: updates.city.trim().slice(0, 64) || null,
      state: updates.state.trim().slice(0, 64) || null,
      country: updates.country.trim().slice(0, 64) || null,
      pincode: updates.pincode.trim().slice(0, 16) || null,
      region: updates.region.trim().slice(0, 48) || 'Asia South',
      avatarUrl: updates.avatarUrl.trim() || null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface ManagedUserRecord {
  uid: string;
  displayName: string;
  handle: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
}

export function subscribeAllUsers(
  onChange: (users: ManagedUserRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ManagedUserRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const email = typeof data.email === 'string' ? data.email : '';
        const displayName = String(data.displayName || email.split('@')[0] || 'Player');
        const role: UserRole =
          email.toLowerCase() === ADMIN_EMAIL ? 'admin' : normalizeRole(data.role);
        return {
          uid: d.id,
          displayName,
          handle:
            typeof data.handle === 'string' && data.handle.trim()
              ? data.handle.trim()
              : displayName.replace(/\s+/g, '').slice(0, 24) || 'Player',
          email,
          role,
          avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : '',
        };
      });
      const rank: Record<UserRole, number> = { admin: 0, organizer: 1, guard: 2, player: 3 };
      list.sort((a, b) => rank[a.role] - rank[b.role] || a.displayName.localeCompare(b.displayName));
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

export async function updateUserRole(uid: string, role: UserRole): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function deleteUserRecordByAdmin(uid: string): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

// ---------- ORGANIZER SETTINGS (MASTER BYPASS SWITCH) ----------
export function subscribeOrganizerSettings(
  onChange: (settings: { masterBypass: boolean }) => void
): Unsubscribe {
  const ref = doc(db, 'settings', 'organizer');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onChange({ masterBypass: false });
        return;
      }
      onChange({ masterBypass: Boolean(snap.data().masterBypass) });
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        onChange({ masterBypass: false });
        return;
      }
      handleFirestoreError(error, OperationType.GET, 'settings/organizer');
    }
  );
}

export async function updateMasterBypassSetting(
  enabled: boolean,
  updatedBy: string
): Promise<void> {
  const ref = doc(db, 'settings', 'organizer');
  try {
    await setDoc(ref, {
      masterBypass: enabled,
      updatedBy: updatedBy.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/organizer');
  }
}

export async function approveAllPendingGameProfiles(profileIds: string[]): Promise<number> {
  const targets = profileIds.slice(0, 200);
  if (targets.length === 0) return 0;
  try {
    const batch = writeBatch(db);
    targets.forEach((id) => {
      batch.update(doc(db, 'gameProfiles', id), {
        verificationStatus: 'verified',
        boundAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return targets.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'gameProfiles');
  }
}

// ---------- GAME PROFILES & RULE 1 (UNIQUE UID BINDING) ----------
function mapGameProfileDoc(id: string, data: Record<string, unknown>): GameProfileDoc {
  return {
    id,
    userId: String(data.userId || ''),
    game: (data.game as GameKey) || 'bgmi',
    gameUid: String(data.gameUid || ''),
    ign: String(data.ign || ''),
    verificationStatus:
      (data.verificationStatus as 'pending' | 'verified' | 'rejected') || 'pending',
    verificationCode: String(data.verificationCode || ''),
    boundAt: data.boundAt instanceof Timestamp ? data.boundAt : null,
    townHallLevel: typeof data.townHallLevel === 'number' ? data.townHallLevel : null,
    villageName: typeof data.villageName === 'string' ? data.villageName : null,
    clanName: typeof data.clanName === 'string' ? data.clanName : null,
    screenshotName: typeof data.screenshotName === 'string' ? data.screenshotName : null,
    aiConfidence:
      data.aiConfidence === 'high' || data.aiConfidence === 'medium' || data.aiConfidence === 'low'
        ? data.aiConfidence
        : null,
    aiFlags: Array.isArray(data.aiFlags)
      ? data.aiFlags.filter((f): f is string => typeof f === 'string')
      : [],
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
  };
}

export function subscribeUserGameProfiles(
  userId: string,
  onChange: (profiles: GameProfileDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'gameProfiles'),
    where('userId', '==', userId),
    limit(10)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onChange(
        snapshot.docs.map((d) => mapGameProfileDoc(d.id, d.data() as Record<string, unknown>))
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'gameProfiles');
    }
  );
}

export function subscribePendingGameProfiles(
  onChange: (requests: VerificationRequest[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'gameProfiles'),
    where('verificationStatus', '==', 'pending'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: VerificationRequest[] = snapshot.docs
        .map((d) => mapGameProfileDoc(d.id, d.data() as Record<string, unknown>))
        .filter((p) => p.game !== 'coc')
        .map((p) => ({
          id: p.id,
          playerName: p.ign,
          handle: p.userId.slice(0, 10),
          game: p.game === 'bgmi' ? 'BGMI' : 'Free Fire MAX',
          numericUid: p.gameUid,
          ign: p.ign,
          bioCode: p.verificationCode,
          submittedAt: p.updatedAt
            ? p.updatedAt.toDate().toLocaleString()
            : 'Just now',
          method: 'Screenshot',
          status:
            p.verificationStatus === 'verified'
              ? 'Approved'
              : p.verificationStatus === 'rejected'
              ? 'Rejected'
              : 'Pending',
          aiCheck: p.aiConfidence
            ? {
                detected_game: p.game === 'bgmi' ? 'BGMI' : 'Free Fire',
                detected_uid: p.gameUid,
                detected_ign: p.ign,
                detected_bio_code: p.verificationCode,
                account_level: null,
                uid_matches: true,
                ign_matches: true,
                bio_code_matches: true,
                verified_match: p.aiConfidence === 'high' && p.aiFlags.length === 0,
                confidence: p.aiConfidence,
                flags: p.aiFlags,
              }
            : undefined,
        }));
      onChange(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'gameProfiles');
    }
  );
}

export async function submitGameProfileWithUniqueLock(params: {
  userId: string;
  isAdmin: boolean;
  masterBypass?: boolean;
  game: GameKey;
  gameUid: string;
  ign: string;
  verificationCode: string;
  townHallLevel?: number;
  villageName?: string;
  clanName?: string;
  screenshotName?: string;
  aiCheck?: ProfileVerificationCheck;
}): Promise<{ status: 'pending' | 'verified' }> {
  const normUid = normalizeGameUid(params.gameUid);
  if (normUid.length < 3) {
    throw new Error('Enter a valid game UID or player tag.');
  }

  const profileId = `${params.userId}_${params.game}`;
  const bindingId = makeBindingId(params.game, normUid);
  const profileRef = doc(db, 'gameProfiles', profileId);
  const bindingRef = doc(db, 'gameUidBindings', bindingId);

  const canAutoVerify =
    params.isAdmin ||
    Boolean(params.masterBypass) ||
    (params.game === 'coc' && typeof params.townHallLevel === 'number');
  const nextStatus: 'pending' | 'verified' = canAutoVerify ? 'verified' : 'pending';

  try {
    await runTransaction(db, async (tx) => {
      const bindingSnap = await tx.get(bindingRef);
      if (bindingSnap.exists()) {
        const owner = bindingSnap.data().userId as string;
        if (owner !== params.userId && !params.isAdmin) {
          throw new Error(
            `This ${fromGameKey(params.game)} UID (${params.gameUid.trim()}) is already bound to another player account.`
          );
        }
      }

      const existingProfileSnap = await tx.get(profileRef);
      if (existingProfileSnap.exists()) {
        const prevUid = String(existingProfileSnap.data().gameUid || '');
        const prevNorm = normalizeGameUid(prevUid);
        if (prevNorm && prevNorm !== normUid) {
          const oldBindingRef = doc(db, 'gameUidBindings', makeBindingId(params.game, prevNorm));
          const oldBindingSnap = await tx.get(oldBindingRef);
          if (
            oldBindingSnap.exists() &&
            (oldBindingSnap.data().userId === params.userId || params.isAdmin)
          ) {
            tx.delete(oldBindingRef);
          }
        }
      }

      if (!bindingSnap.exists() || (params.isAdmin && bindingSnap.data().userId !== params.userId)) {
        tx.set(bindingRef, {
          userId: params.userId,
          game: params.game,
          gameUid: params.gameUid.trim().slice(0, 40),
          createdAt: serverTimestamp(),
        });
      }

      tx.set(profileRef, {
        userId: params.userId,
        game: params.game,
        gameUid: params.gameUid.trim().slice(0, 40),
        ign: params.ign.trim().slice(0, 64),
        verificationStatus: nextStatus,
        verificationCode: params.verificationCode.trim().slice(0, 32),
        boundAt: nextStatus === 'verified' ? serverTimestamp() : null,
        townHallLevel:
          typeof params.townHallLevel === 'number' ? params.townHallLevel : null,
        villageName: params.villageName ? params.villageName.slice(0, 64) : null,
        clanName: params.clanName ? params.clanName.slice(0, 64) : null,
        screenshotName: params.screenshotName ? params.screenshotName.slice(0, 160) : null,
        aiConfidence: params.aiCheck?.confidence || null,
        aiFlags: (params.aiCheck?.flags || []).slice(0, 15).map((f) => String(f).slice(0, 200)),
        updatedAt: serverTimestamp(),
      });
    });

    return { status: nextStatus };
  } catch (error) {
    if (error instanceof Error && error.message.includes('already bound to another')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `gameProfiles/${profileId}`);
  }
}

export async function decideGameProfileVerification(
  profileId: string,
  decision: 'Approved' | 'Rejected'
): Promise<void> {
  const ref = doc(db, 'gameProfiles', profileId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Verification request not found.');
    }
    const status = decision === 'Approved' ? 'verified' : 'rejected';
    await updateDoc(ref, {
      verificationStatus: status,
      boundAt: decision === 'Approved' ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameProfiles/${profileId}`);
  }
}

export async function unlinkGameProfileWithLock(
  userId: string,
  game: GameKey,
  isAdmin = false
): Promise<void> {
  const profileId = `${userId}_${game}`;
  const profileRef = doc(db, 'gameProfiles', profileId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(profileRef);
      if (!snap.exists()) return;
      const data = snap.data();
      const prevUid = typeof data.gameUid === 'string' ? data.gameUid : '';
      const normUid = normalizeGameUid(prevUid);
      if (normUid) {
        const bindingRef = doc(db, 'gameUidBindings', makeBindingId(game, normUid));
        const bindingSnap = await tx.get(bindingRef);
        if (
          bindingSnap.exists() &&
          (bindingSnap.data().userId === userId || isAdmin)
        ) {
          tx.delete(bindingRef);
        }
      }
      tx.delete(profileRef);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gameProfiles/${profileId}`);
  }
}

// ---------- TOURNAMENTS & RULE 2 (PROTECTED ROOM CREDENTIALS) ----------
export function subscribeTournaments(
  onChange: (tournaments: Tournament[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'tournaments'),
    where('status', 'in', ['open', 'live', 'completed']),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Tournament[] = snapshot.docs.map((d) => {
        const data = d.data();
        const game = fromGameKey((data.game as GameKey) || 'freefire');
        const format = (data.format as MatchFormat) || 'Squad';
        const startTs =
          data.startTime instanceof Timestamp
            ? data.startTime.toMillis()
            : Date.now() + 60 * 60 * 1000;
        return {
          id: d.id,
          title: String(data.title || 'Untitled Tournament'),
          game,
          format,
          mode: (data.mode as MatchMode) || 'BR / Long Map',
          entryType: (data.entryType as EntryType) || 'Free',
          sponsor: typeof data.sponsor === 'string' ? data.sponsor : undefined,
          prizePool: String(data.prizePool || 'Practice Scrim'),
          filledSlots: Number(data.filledSlots || 0),
          maxSlots: Number(data.maxSlots || 48),
          slotUnit: getSlotUnitLabel(game, format),
          startTime: startTs,
          map: String(data.map || 'Bermuda'),
          server: String(data.server || 'India'),
          bannerImage: getBannerForGame(game),
          rules: Array.isArray(data.rules)
            ? data.rules.filter((r): r is string => typeof r === 'string')
            : [],
          // Secret credentials are never stored on the public tournament doc
          roomId: '',
          roomPassword: '',
          roomReleased: false,
          registeredTeams: [],
          pointsTable: [],
          usedMatchIds: [],
          status:
            data.status === 'live' || data.status === 'completed' || data.status === 'open'
              ? data.status
              : 'open',
        };
      });
      list.sort((a, b) => a.startTime - b.startTime);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tournaments');
    }
  );
}

export async function createTournamentRecord(params: {
  createdBy: string;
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
}): Promise<string> {
  const tournamentId = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const tRef = doc(db, 'tournaments', tournamentId);
  const secretRef = doc(db, 'tournaments', tournamentId, 'secrets', 'room');
  const safeSlots = Math.max(2, Math.min(500, Math.round(params.maxSlots)));
  const revealMs = Math.max(0, params.startTimeMs - ROOM_REVEAL_LEAD_MS);

  try {
    const batch = writeBatch(db);
    batch.set(tRef, {
      title: params.title.trim().slice(0, 120),
      game: toGameKey(params.game),
      format: params.format,
      mode: params.mode,
      entryType: params.entryType,
      sponsor: params.sponsor ? params.sponsor.trim().slice(0, 80) : null,
      prizePool: params.prizePool.trim().slice(0, 48),
      map: params.map.trim().slice(0, 80),
      server: params.server.trim().slice(0, 48),
      maxSlots: safeSlots,
      filledSlots: 0,
      startTime: Timestamp.fromMillis(params.startTimeMs),
      roomRevealAt: Timestamp.fromMillis(revealMs),
      status: 'open',
      rules: params.rules.slice(0, 20).map((r) => r.slice(0, 240)),
      createdBy: params.createdBy,
      createdAt: serverTimestamp(),
    });
    batch.set(secretRef, {
      roomId: params.roomId.trim().slice(0, 40) || String(Math.floor(1000000 + Math.random() * 8999999)),
      roomPassword: params.roomPassword.trim().slice(0, 40) || `FG${Math.floor(10 + Math.random() * 89)}`,
      releasedByAdmin: false,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return tournamentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tournaments/${tournamentId}`);
  }
}

export async function updateTournamentRecord(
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
): Promise<void> {
  const tRef = doc(db, 'tournaments', tournamentId);
  try {
    await updateDoc(tRef, {
      title: updates.title.trim().slice(0, 120),
      prizePool: updates.prizePool.trim().slice(0, 48),
      map: updates.map.trim().slice(0, 80),
      server: updates.server.trim().slice(0, 48),
      maxSlots: Math.max(2, Math.min(500, Math.round(updates.maxSlots))),
      status: updates.status,
      rules: updates.rules
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 20)
        .map((r) => r.slice(0, 240)),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tournaments/${tournamentId}`);
  }
}

export async function deleteTournamentRecord(tournamentId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'tournaments', tournamentId, 'secrets', 'room'));
    batch.delete(doc(db, 'tournaments', tournamentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tournaments/${tournamentId}`);
  }
}

export async function updateTournamentRoomSecret(
  tournamentId: string,
  roomId: string,
  roomPassword: string,
  releasedByAdmin: boolean
): Promise<void> {
  const secretRef = doc(db, 'tournaments', tournamentId, 'secrets', 'room');
  try {
    await setDoc(secretRef, {
      roomId: roomId.trim().slice(0, 40),
      roomPassword: roomPassword.trim().slice(0, 40),
      releasedByAdmin,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `tournaments/${tournamentId}/secrets/room`
    );
  }
}

export async function fetchRoomCredentials(
  tournamentId: string
): Promise<{ status: 'unlocked'; creds: TournamentRoomCredentials } | { status: 'locked' }> {
  const secretRef = doc(db, 'tournaments', tournamentId, 'secrets', 'room');
  try {
    const snap = await getDoc(secretRef);
    if (!snap.exists()) {
      return { status: 'locked' };
    }
    const data = snap.data();
    return {
      status: 'unlocked',
      creds: {
        roomId: String(data.roomId || ''),
        roomPassword: String(data.roomPassword || ''),
        releasedByAdmin: Boolean(data.releasedByAdmin),
      },
    };
  } catch (error) {
    // Expected when current user is unregistered or before roomRevealAt
    if (isPermissionDeniedError(error)) {
      return { status: 'locked' };
    }
    handleFirestoreError(
      error,
      OperationType.GET,
      `tournaments/${tournamentId}/secrets/room`
    );
  }
}

export async function seedSampleTournaments(adminUid: string): Promise<number> {
  const now = Date.now();
  const samples: {
    id: string;
    title: string;
    game: GameKey;
    format: MatchFormat;
    mode: MatchMode;
    entryType: EntryType;
    sponsor?: string;
    prizePool: string;
    map: string;
    server: string;
    maxSlots: number;
    startOffsetMs: number;
    rules: string[];
    roomId: string;
    roomPassword: string;
  }[] = [
    {
      id: 'ff_bermuda_squad_cup',
      title: 'Free Fire MAX Bermuda Squad Cup',
      game: 'freefire',
      format: 'Squad',
      mode: 'BR / Long Map',
      entryType: 'Sponsor-Funded',
      sponsor: 'HyperVolt Energy',
      prizePool: '₹35,000',
      map: 'Bermuda',
      server: 'India',
      maxSlots: 12,
      startOffsetMs: 2 * 60 * 60 * 1000,
      rules: [
        'Verified Free Fire MAX numeric UID required for all 4 squad members.',
        'Custom Room only — Ranked or Classic screenshots are rejected.',
        'Points: 1st=12, 2nd=9, 3rd=8, 4th=7, 5th=6, 6th=5, 7th=4, 8th=3, 9th=2, 10th=1 + 1 pt/kill.',
        'Room ID & Password unlock 15 minutes before start for registered squads.',
      ],
      roomId: '8841290',
      roomPassword: 'BERM',
    },
    {
      id: 'ff_solo_100_showdown',
      title: 'Bermuda Solo 100 Championship',
      game: 'freefire',
      format: 'Solo',
      mode: 'BR / Long Map',
      entryType: 'Free',
      prizePool: '₹20,000',
      map: 'Bermuda',
      server: 'India',
      maxSlots: 100,
      startOffsetMs: 4 * 60 * 60 * 1000,
      rules: [
        'Solo format: 1 verified player per slot, 100 slots total.',
        'Keep your bottom-left Match ID visible in result screenshots.',
        'Room credentials unlock 15 minutes before start time.',
      ],
      roomId: '4492013',
      roomPassword: 'SOLO',
    },
    {
      id: 'bgmi_erangel_scrims',
      title: 'BGMI Erangel Pro Scrims',
      game: 'bgmi',
      format: 'Squad',
      mode: 'BR / Long Map',
      entryType: 'Unpaid/Scrims',
      prizePool: 'Practice Scrim',
      map: 'Erangel (Long Map)',
      server: 'Asia South',
      maxSlots: 25,
      startOffsetMs: 12 * 60 * 1000, // Already inside 15-min reveal window for testing
      rules: [
        'Mobile devices only. No emulators or tablets.',
        'Upload full match result screenshot after each game.',
        'Room ID & Password unlock 15 minutes prior to match start.',
      ],
      roomId: '7310482',
      roomPassword: 'BGMI',
    },
    {
      id: 'ff_cs_4v4_knockout',
      title: 'Nexterra Clash Squad 4v4 Series',
      game: 'freefire',
      format: 'Squad',
      mode: 'CS (Clash Squad)',
      entryType: 'Free',
      prizePool: '₹15,000',
      map: 'Nexterra (CS)',
      server: 'India',
      maxSlots: 16,
      startOffsetMs: 6 * 60 * 60 * 1000,
      rules: [
        'Custom Clash Squad 4v4 room — 3 points for VICTORY, 0 for DEFEAT.',
        'No CS-Ranked screenshots or star protection banners allowed.',
      ],
      roomId: '5190821',
      roomPassword: 'CS4V',
    },
  ];

  try {
    const batch = writeBatch(db);
    for (const s of samples) {
      const startMs = now + s.startOffsetMs;
      batch.set(doc(db, 'tournaments', s.id), {
        title: s.title,
        game: s.game,
        format: s.format,
        mode: s.mode,
        entryType: s.entryType,
        sponsor: s.sponsor || null,
        prizePool: s.prizePool,
        map: s.map,
        server: s.server,
        maxSlots: s.maxSlots,
        filledSlots: 0,
        startTime: Timestamp.fromMillis(startMs),
        roomRevealAt: Timestamp.fromMillis(startMs - ROOM_REVEAL_LEAD_MS),
        status: 'open',
        rules: s.rules,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'tournaments', s.id, 'secrets', 'room'), {
        roomId: s.roomId,
        roomPassword: s.roomPassword,
        releasedByAdmin: false,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return samples.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'tournaments');
  }
}

// ---------- REGISTRATIONS ----------
export function subscribeRegistrationsForTournament(
  tournamentId: string,
  onChange: (teams: RegisteredTeam[], docs: RegistrationDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'registrations'),
    where('tournamentId', '==', tournamentId),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const docs: RegistrationDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tournamentId: String(data.tournamentId || ''),
          squadName: String(data.squadName || ''),
          squadTag: String(data.squadTag || ''),
          captainId: String(data.captainId || ''),
          captainName: String(data.captainName || ''),
          memberGameUids: Array.isArray(data.memberGameUids)
            ? data.memberGameUids.filter((u): u is string => typeof u === 'string')
            : [],
          slotNumber: Number(data.slotNumber || 1),
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
        };
      });
      docs.sort((a, b) => a.slotNumber - b.slotNumber);
      const teams: RegisteredTeam[] = docs.map((r) => ({
        id: r.id,
        slotNumber: r.slotNumber,
        teamName: r.squadName,
        tag: r.squadTag,
        captain: r.captainName,
        verifiedCount: r.memberGameUids.length,
        totalMembers: r.memberGameUids.length,
        registeredAt: r.createdAt ? r.createdAt.toDate().toLocaleString() : 'Just now',
      }));
      onChange(teams, docs);
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        onChange([], []);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'registrations');
    }
  );
}

export async function subscribeUserRegistrations(
  captainId: string,
  onChange: (tournamentIds: Set<string>, squadNames: Record<string, string>) => void
): Promise<Unsubscribe> {
  const q = query(
    collection(db, 'registrations'),
    where('captainId', '==', captainId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const names: Record<string, string> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const tid = String(data.tournamentId || '');
        if (tid) {
          ids.add(tid);
          names[tid] = String(data.squadName || 'Registered Squad');
        }
      });
      onChange(ids, names);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'registrations');
    }
  );
}

export async function registerSquadForTournament(params: {
  tournamentId: string;
  game: GameTitle;
  captainId: string;
  captainName: string;
  squadName: string;
  squadTag: string;
  memberGameUids: string[];
  isAdmin?: boolean;
}): Promise<number> {
  const isAdmin = Boolean(params.isAdmin);
  const gameKey = toGameKey(params.game);
  const regId = `${params.tournamentId}_${params.captainId}`;
  const tRef = doc(db, 'tournaments', params.tournamentId);
  const regRef = doc(db, 'registrations', regId);

  const rawUids = params.memberGameUids
    .map((u) => u.trim())
    .filter((u) => u.length >= 3)
    .slice(0, 4);
  const cleanUids = rawUids.length > 0 ? rawUids : isAdmin ? ['ADMIN-OVERRIDE'] : [];

  if (cleanUids.length === 0) {
    throw new Error('At least one valid game UID is required to register.');
  }

  try {
    // Rule 1 check: verify no UID in this registration is already bound to another user for the same game (bypassed for admins)
    if (!isAdmin) {
      for (const uid of cleanUids) {
        const bindingId = makeBindingId(gameKey, uid);
        const bindingSnap = await getDoc(doc(db, 'gameUidBindings', bindingId));
        if (bindingSnap.exists() && bindingSnap.data().userId !== params.captainId) {
          throw new Error(
            `Cannot register: ${params.game} UID "${uid}" is already bound to another player account.`
          );
        }
      }
    }

    const slotNumber = await runTransaction(db, async (tx) => {
      const tSnap = await tx.get(tRef);
      if (!tSnap.exists()) {
        throw new Error('Tournament no longer exists.');
      }
      const tData = tSnap.data();
      if (tData.status !== 'open' && !isAdmin) {
        throw new Error('Registration is closed for this tournament.');
      }
      const existingReg = await tx.get(regRef);
      if (existingReg.exists() && !isAdmin) {
        throw new Error('Your account is already registered in this tournament.');
      }
      const filled = Number(tData.filledSlots || 0);
      const maxSlots = Number(tData.maxSlots || 0);
      if (filled >= maxSlots && !isAdmin) {
        throw new Error('All slots for this tournament are already full.');
      }
      const isUpdate = existingReg.exists();
      const nextSlot = isUpdate
        ? Number(existingReg.data().slotNumber || filled + 1)
        : filled + 1;
      tx.set(regRef, {
        tournamentId: params.tournamentId,
        squadName: params.squadName.trim().slice(0, 80),
        squadTag: params.squadTag.trim().toUpperCase().slice(0, 8) || 'SQD',
        captainId: params.captainId,
        captainName: params.captainName.trim().slice(0, 80),
        memberGameUids: cleanUids,
        slotNumber: nextSlot,
        createdAt: isUpdate ? existingReg.data().createdAt || serverTimestamp() : serverTimestamp(),
      });
      if (!isUpdate) {
        const nextMax = Math.max(maxSlots, nextSlot);
        tx.update(
          tRef,
          nextMax > maxSlots ? { filledSlots: nextSlot, maxSlots: nextMax } : { filledSlots: nextSlot }
        );
      }
      return nextSlot;
    });

    return slotNumber;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('already bound') ||
        error.message.includes('already registered') ||
        error.message.includes('already full') ||
        error.message.includes('Registration is closed') ||
        error.message.includes('Tournament no longer exists'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `registrations/${regId}`);
  }
}

// ---------- MATCH RESULTS ----------
export function subscribeMatchResults(
  tournamentId: string,
  onChange: (pointsTable: PointsRow[], usedMatchIds: string[], docs: MatchResultDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'matchResults'),
    where('tournamentId', '==', tournamentId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const docs: MatchResultDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tournamentId: String(data.tournamentId || ''),
          matchId: String(data.matchId || ''),
          isClashSquad: Boolean(data.isClashSquad),
          scoredTeams: Array.isArray(data.scoredTeams)
            ? (data.scoredTeams as MatchResultDoc['scoredTeams'])
            : [],
          publishedBy: String(data.publishedBy || ''),
          publishedAt: data.publishedAt instanceof Timestamp ? data.publishedAt : null,
        };
      });

      const tableMap = new Map<string, PointsRow>();
      const usedIds: string[] = [];

      docs.forEach((result) => {
        if (result.matchId && !usedIds.includes(result.matchId)) {
          usedIds.push(result.matchId);
        }
        result.scoredTeams.forEach((row) => {
          const key = row.teamName.trim().toLowerCase();
          const isWin = result.isClashSquad ? row.outcome === 'VICTORY' : row.rank === 1;
          const existing = tableMap.get(key);
          if (existing) {
            existing.matches += 1;
            existing.wwcd += isWin ? 1 : 0;
            existing.placementPts += Number(row.placementPts || 0);
            existing.killPts += Number(row.killPts || 0);
            existing.totalPts = existing.placementPts + existing.killPts;
          } else {
            tableMap.set(key, {
              teamId: row.id || key,
              teamName: row.teamName,
              tag: row.tag || 'SQD',
              matches: 1,
              wwcd: isWin ? 1 : 0,
              placementPts: Number(row.placementPts || 0),
              killPts: Number(row.killPts || 0),
              totalPts: Number(row.totalPts || 0),
            });
          }
        });
      });

      const pointsTable = Array.from(tableMap.values()).sort((a, b) => {
        if (b.totalPts !== a.totalPts) return b.totalPts - a.totalPts;
        return b.killPts - a.killPts;
      });

      onChange(pointsTable, usedIds, docs);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'matchResults');
    }
  );
}

export async function publishMatchResultRecord(params: {
  tournamentId: string;
  matchId: string | null;
  rows: ScoredTeamRow[];
  isClashSquad: boolean;
  publishedBy: string;
  isAdmin?: boolean;
}): Promise<string> {
  const effectiveMatchId = (params.matchId || `manual_${Date.now()}`).trim().slice(0, 120);
  const safeMatchSuffix = makeSafeDocId(effectiveMatchId, 'match');
  const resultId = `${params.tournamentId}_${safeMatchSuffix}`.slice(0, 128);
  const ref = doc(db, 'matchResults', resultId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists() && !params.isAdmin) {
      throw new Error(
        `Match ID "${effectiveMatchId}" has already been published for this tournament.`
      );
    }

    await setDoc(ref, {
      tournamentId: params.tournamentId,
      matchId: effectiveMatchId,
      isClashSquad: params.isClashSquad,
      scoredTeams: params.rows.slice(0, 100).map((r) => ({
        id: r.id,
        teamName: r.teamName.slice(0, 80),
        tag: r.tag.slice(0, 8),
        rank: r.rank,
        outcome: r.outcome,
        roundScore: r.roundScore,
        placementPts: r.placementPts,
        killPts: r.killPts,
        totalPts: r.totalPts,
        isPartial: r.isPartial,
        players: r.players.slice(0, 6).map((p) => ({
          ign: p.ign.slice(0, 64),
          kills: Number(p.kills || 0),
          damage: p.damage,
        })),
      })),
      publishedBy: params.publishedBy,
      publishedAt: serverTimestamp(),
    });

    return resultId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already been published')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `matchResults/${resultId}`);
  }
}

export async function fetchUsedMatchIds(tournamentId: string): Promise<string[]> {
  try {
    const q = query(
      collection(db, 'matchResults'),
      where('tournamentId', '==', tournamentId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => String(d.data().matchId || ''))
      .filter(Boolean);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'matchResults');
  }
}

// ---------- SQUADS ----------
export function subscribeUserSquads(
  ownerId: string,
  onChange: (squads: Squad[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'squads'),
    where('ownerId', '==', ownerId),
    limit(20)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Squad[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          tag: String(data.tag || 'SQD'),
          primaryGame: fromGameKey((data.primaryGame as GameKey) || 'freefire'),
          members: Array.isArray(data.members)
            ? (data.members as SquadMember[])
            : [],
        };
      });
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'squads');
    }
  );
}

export async function createSquadRecord(
  ownerId: string,
  name: string,
  tag: string,
  primaryGame: GameTitle,
  initialMembers: SquadMember[]
): Promise<Squad> {
  const squadId = `sq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ref = doc(db, 'squads', squadId);
  const safeTag = tag.trim().toUpperCase().slice(0, 6) || 'SQD';
  const safeMembers = initialMembers.slice(0, 4);
  try {
    await setDoc(ref, {
      ownerId,
      name: name.trim().slice(0, 64),
      tag: safeTag,
      primaryGame: toGameKey(primaryGame),
      members: safeMembers,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: squadId,
      name: name.trim().slice(0, 64),
      tag: safeTag,
      primaryGame,
      members: safeMembers,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `squads/${squadId}`);
  }
}

export async function updateSquadMembersRecord(
  squadId: string,
  members: SquadMember[]
): Promise<void> {
  const ref = doc(db, 'squads', squadId);
  try {
    await updateDoc(ref, {
      members: members.slice(0, 4),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `squads/${squadId}`);
  }
}

export async function deleteSquadRecord(squadId: string): Promise<void> {
  const ref = doc(db, 'squads', squadId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `squads/${squadId}`);
  }
}

// ---------- ANNOUNCEMENTS / POSTS ----------
export function subscribeAnnouncements(
  onChange: (posts: Announcement[]) => void
): Unsubscribe {
  const q = query(collection(db, 'announcements'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const posts: Announcement[] = snapshot.docs.map((d) => {
        const data = d.data();
        const cat: AnnouncementCategory =
          data.category === 'rule' || data.category === 'event' || data.category === 'alert'
            ? data.category
            : 'update';
        return {
          id: d.id,
          title: String(data.title || ''),
          body: String(data.body || ''),
          category: cat,
          pinned: Boolean(data.pinned),
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || 'Staff'),
          authorRole: normalizeRole(data.authorRole),
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
          updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now(),
        };
      });
      posts.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);
      onChange(posts);
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        onChange([]);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'announcements');
    }
  );
}

export async function createAnnouncementRecord(params: {
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
}): Promise<string> {
  const id = `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ref = doc(db, 'announcements', id);
  try {
    await setDoc(ref, {
      title: params.title.trim().slice(0, 140),
      body: params.body.trim().slice(0, 2000),
      category: params.category,
      pinned: params.pinned,
      authorId: params.authorId,
      authorName: params.authorName.trim().slice(0, 80) || 'Staff',
      authorRole: params.authorRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function updateAnnouncementRecord(
  id: string,
  updates: {
    title: string;
    body: string;
    category: AnnouncementCategory;
    pinned: boolean;
  }
): Promise<void> {
  const ref = doc(db, 'announcements', id);
  try {
    await updateDoc(ref, {
      title: updates.title.trim().slice(0, 140),
      body: updates.body.trim().slice(0, 2000),
      category: updates.category,
      pinned: updates.pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `announcements/${id}`);
  }
}

export async function deleteAnnouncementRecord(id: string): Promise<void> {
  const ref = doc(db, 'announcements', id);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}
