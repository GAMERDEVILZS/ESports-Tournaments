import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  Unlink,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  MAX_AVATAR_URL_LENGTH,
  PRESET_AVATARS,
  isSafeImageUrl,
  normalizeAvatarUrl,
} from '../../data/avatars';
import { authedFetch } from '../../lib/apiClient';
import type { UserProfileUpdateInput } from '../../services/firestoreService';
import type {
  LinkedGameAccounts,
  ProfileVerificationCheck,
  UserProfile,
  VerificationStatus,
} from '../../types/esports';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { UserAvatar } from '../common/UserAvatar';
import { getRoleMeta } from '../../utils/roles';

interface ProfileViewProps {
  user: UserProfile | null;
  linkedAccounts: LinkedGameAccounts;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onUpdateProfile: (updates: UserProfileUpdateInput) => Promise<void>;
  onVerifyCoc: (playerTag: string, apiToken: string) => Promise<string | void>;
  onRecheckCoc: (playerTag: string) => Promise<string | void>;
  onUnlinkGame: (game: 'coc' | 'bgmi' | 'freefire') => Promise<void>;
  onSubmitUidRequest: (
    game: 'BGMI' | 'Free Fire MAX',
    numericUid: string,
    ign: string,
    screenshotName?: string,
    aiCheck?: ProfileVerificationCheck
  ) => Promise<'pending' | 'verified'>;
}

interface UploadedShot {
  name: string;
  mimeType: string;
  base64Data: string;
  previewUrl: string;
}

const GENDER_OPTIONS = [
  { value: '', label: 'Prefer not to say' },
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
  { value: 'Non-binary', label: 'Non-binary' },
  { value: 'Other', label: 'Other' },
];

const REGION_OPTIONS = [
  'Asia South',
  'India',
  'Southeast Asia',
  'Middle East',
  'Europe',
  'North America',
  'Global',
];

async function readScreenshot(file: File): Promise<UploadedShot> {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const mimeType = allowed.has(file.type) ? file.type : 'image/jpeg';

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}.`));
    reader.readAsDataURL(file);
  });

  const comma = dataUrl.indexOf(',');
  return {
    name: file.name,
    mimeType,
    base64Data: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
    previewUrl: dataUrl,
  };
}

const StatusInline: React.FC<{ status: VerificationStatus; labelOverride?: string }> = ({
  status,
  labelOverride,
}) => {
  if (status === 'Verified & Bound') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>{labelOverride || 'Verified & Bound'}</span>
      </span>
    );
  }
  if (status === 'Pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
        <Clock className="w-4 h-4 shrink-0" />
        <span>Pending</span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400 whitespace-nowrap shrink-0">
        <XCircle className="w-4 h-4 shrink-0" />
        <span>Rejected</span>
      </span>
    );
  }
  return <span className="text-xs font-medium text-slate-400">Unlinked</span>;
};

const AiCheckSummary: React.FC<{ check: ProfileVerificationCheck }> = ({ check }) => {
  return (
    <div
      className={`rounded-xl border p-3.5 text-xs space-y-2 ${
        check.verified_match
          ? 'border-emerald-400/30 bg-emerald-500/10'
          : 'border-amber-400/35 bg-amber-500/10'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`font-semibold inline-flex items-center gap-1.5 ${
            check.verified_match ? 'text-emerald-300' : 'text-amber-300'
          }`}
        >
          {check.verified_match ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{check.verified_match ? 'Profile Match Verified' : 'Needs Manual Review'}</span>
        </span>
        <span className="font-mono text-[11px] text-slate-300 capitalize">
          {check.confidence} confidence
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        <span className="text-slate-400">
          Game: <strong className="text-slate-200">{check.detected_game}</strong>
        </span>
        <span className="text-slate-400">
          Level:{' '}
          <strong className="font-mono text-slate-200">
            {check.account_level ?? '—'}
          </strong>
        </span>
        <span className="text-slate-400 truncate">
          UID:{' '}
          <strong className={`font-mono ${check.uid_matches ? 'text-emerald-300' : 'text-rose-300'}`}>
            {check.detected_uid || 'Not found'}
          </strong>
        </span>
        <span className="text-slate-400 truncate">
          IGN:{' '}
          <strong className={check.ign_matches ? 'text-emerald-300' : 'text-rose-300'}>
            {check.detected_ign || 'Not found'}
          </strong>
        </span>
        <span className="text-slate-400 truncate col-span-2">
          Bio Code:{' '}
          <strong
            className={`font-mono ${check.bio_code_matches ? 'text-emerald-300' : 'text-rose-300'}`}
          >
            {check.detected_bio_code || 'Missing from bio'}
          </strong>
          {!check.bio_code_matches && (
            <span className="text-rose-300 ml-1">(required)</span>
          )}
        </span>
      </div>

      {check.flags.length > 0 && (
        <ul className="space-y-0.5 text-[11px] text-amber-100/90 list-disc list-inside">
          {check.flags.map((f, idx) => (
            <li key={idx}>{f}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  linkedAccounts,
  onOpenAuth,
  onSignOut,
  onUpdateProfile,
  onVerifyCoc,
  onRecheckCoc,
  onUnlinkGame,
  onSubmitUidRequest,
}) => {
  const isAdmin = Boolean(user?.isAdmin);
  const roleMeta = getRoleMeta(user?.role || (user?.isAdmin ? 'admin' : 'player'));

  // Personal profile state
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [handle, setHandle] = useState(user?.handle || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [gender, setGender] = useState(user?.gender || '');
  const [dob, setDob] = useState(user?.dob || '');
  const [city, setCity] = useState(user?.city || '');
  const [stateName, setStateName] = useState(user?.state || '');
  const [country, setCountry] = useState(user?.country || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [region, setRegion] = useState(user?.region || 'Asia South');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [customUrlInput, setCustomUrlInput] = useState(
    user?.avatarUrl && isSafeImageUrl(user.avatarUrl) ? user.avatarUrl : ''
  );
  const [avatarLinkStatus, setAvatarLinkStatus] = useState<'idle' | 'checking' | 'loaded' | 'error'>('idle');
  const [avatarLinkMsg, setAvatarLinkMsg] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileFeedback, setProfileFeedback] = useState('');

  // Linked accounts state
  const [cocTag, setCocTag] = useState(linkedAccounts.coc.playerTag);
  const [cocToken, setCocToken] = useState(linkedAccounts.coc.apiToken);
  const [cocSaving, setCocSaving] = useState(false);
  const [cocRechecking, setCocRechecking] = useState(false);
  const [cocError, setCocError] = useState('');
  const [cocFeedback, setCocFeedback] = useState('');
  const [confirmUnlink, setConfirmUnlink] = useState<'coc' | 'bgmi' | 'freefire' | null>(null);
  const [unlinkingGame, setUnlinkingGame] = useState<'coc' | 'bgmi' | 'freefire' | null>(null);

  const bgmiInputRef = useRef<HTMLInputElement | null>(null);
  const [bgmiUid, setBgmiUid] = useState(linkedAccounts.bgmi.numericUid);
  const [bgmiIgn, setBgmiIgn] = useState(linkedAccounts.bgmi.ign);
  const [bgmiShot, setBgmiShot] = useState<UploadedShot | null>(null);
  const [bgmiChecking, setBgmiChecking] = useState(false);
  const [bgmiError, setBgmiError] = useState('');
  const [bgmiFeedback, setBgmiFeedback] = useState('');

  const ffInputRef = useRef<HTMLInputElement | null>(null);
  const [ffUid, setFfUid] = useState(linkedAccounts.freeFire.numericUid);
  const [ffIgn, setFfIgn] = useState(linkedAccounts.freeFire.ign);
  const [ffShot, setFfShot] = useState<UploadedShot | null>(null);
  const [ffChecking, setFfChecking] = useState(false);
  const [ffError, setFfError] = useState('');
  const [ffFeedback, setFfFeedback] = useState('');
  const [bgmiLastCheck, setBgmiLastCheck] = useState<ProfileVerificationCheck | null>(null);
  const [ffLastCheck, setFfLastCheck] = useState<ProfileVerificationCheck | null>(null);
  const [copiedBioKey, setCopiedBioKey] = useState<'bgmi' | 'ff' | null>(null);

  const handleCopyBioCode = (key: 'bgmi' | 'ff', code: string) => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopiedBioKey(key);
      window.setTimeout(() => setCopiedBioKey((prev) => (prev === key ? null : prev)), 1800);
    });
  };

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.name || '');
    setHandle(user.handle || '');
    setPhone(user.phone || '');
    setGender(user.gender || '');
    setDob(user.dob || '');
    setCity(user.city || '');
    setStateName(user.state || '');
    setCountry(user.country || '');
    setPincode(user.pincode || '');
    setRegion(user.region || 'Asia South');
    setBio(user.bio || '');
    setAvatarUrl(user.avatarUrl || '');
    setCustomUrlInput(
      user.avatarUrl && isSafeImageUrl(user.avatarUrl) ? user.avatarUrl : ''
    );
  }, [user]);

  useEffect(() => {
    if (linkedAccounts.coc.playerTag && !cocTag) setCocTag(linkedAccounts.coc.playerTag);
  }, [linkedAccounts.coc.playerTag, cocTag]);

  useEffect(() => {
    if (linkedAccounts.bgmi.numericUid && !bgmiUid) setBgmiUid(linkedAccounts.bgmi.numericUid);
    if (linkedAccounts.bgmi.ign && !bgmiIgn) setBgmiIgn(linkedAccounts.bgmi.ign);
  }, [linkedAccounts.bgmi.numericUid, linkedAccounts.bgmi.ign, bgmiUid, bgmiIgn]);

  useEffect(() => {
    if (linkedAccounts.freeFire.numericUid && !ffUid) setFfUid(linkedAccounts.freeFire.numericUid);
    if (linkedAccounts.freeFire.ign && !ffIgn) setFfIgn(linkedAccounts.freeFire.ign);
  }, [linkedAccounts.freeFire.numericUid, linkedAccounts.freeFire.ign, ffUid, ffIgn]);

  const testImageLoads = (url: string): Promise<boolean> =>
    new Promise((resolve) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve(false);
      }, 8000);
      img.onload = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(true);
      };
      img.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(false);
      };
      img.src = url;
    });

  const handleApplyCustomAvatarUrl = async () => {
    const trimmed = customUrlInput.trim();
    if (!trimmed) {
      setAvatarUrl('');
      setAvatarLinkStatus('idle');
      setAvatarLinkMsg('');
      setProfileError('');
      return;
    }
    const normalized = normalizeAvatarUrl(trimmed);
    if (!normalized || !isSafeImageUrl(normalized)) {
      const message =
        trimmed.length > MAX_AVATAR_URL_LENGTH
          ? `Image link must be under ${MAX_AVATAR_URL_LENGTH} characters.`
          : 'Enter a valid image link (https://..., Google Drive share link, or direct .jpg/.png/.webp URL).';
      setAvatarLinkStatus('error');
      setAvatarLinkMsg(message);
      setProfileError(message);
      return;
    }

    setProfileError('');
    setAvatarLinkStatus('checking');
    setAvatarLinkMsg('Checking image link…');
    const loads = await testImageLoads(normalized);
    if (!loads) {
      const message =
        'Could not load an image from that link. Make sure the link is public and points directly to an image (.jpg, .png, .webp).';
      setAvatarLinkStatus('error');
      setAvatarLinkMsg(message);
      setProfileError(message);
      return;
    }

    setCustomUrlInput(normalized);
    setAvatarUrl(normalized);
    setAvatarLinkStatus('loaded');
    setAvatarLinkMsg('Photo loaded! Click Save Profile below to keep it.');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!displayName.trim()) {
      setProfileError('Enter your display name.');
      setProfileFeedback('');
      return;
    }

    let cleanAvatar =
      avatarUrl && (avatarUrl === 'google' || avatarUrl.startsWith('preset:') || isSafeImageUrl(avatarUrl))
        ? avatarUrl
        : '';

    // If user pasted a custom link and hit Save Profile directly, normalize & apply it automatically
    const pendingCustomLink = customUrlInput.trim();
    if (
      pendingCustomLink &&
      pendingCustomLink !== avatarUrl &&
      avatarLinkStatus !== 'loaded' &&
      !(avatarUrl === 'google' || avatarUrl.startsWith('preset:'))
    ) {
      const normalized = normalizeAvatarUrl(pendingCustomLink);
      if (!normalized || !isSafeImageUrl(normalized)) {
        setProfileError(
          pendingCustomLink.length > MAX_AVATAR_URL_LENGTH
            ? `Image link must be under ${MAX_AVATAR_URL_LENGTH} characters.`
            : 'Enter a valid image link (https://..., Google Drive share link, or direct .jpg/.png/.webp URL).'
        );
        return;
      }
      cleanAvatar = normalized;
      setCustomUrlInput(normalized);
      setAvatarUrl(normalized);
    } else if (
      pendingCustomLink &&
      pendingCustomLink !== avatarUrl &&
      avatarUrl !== 'google' &&
      !avatarUrl.startsWith('preset:')
    ) {
      const normalized = normalizeAvatarUrl(pendingCustomLink);
      if (normalized && isSafeImageUrl(normalized)) {
        cleanAvatar = normalized;
        setCustomUrlInput(normalized);
        setAvatarUrl(normalized);
      }
    }

    setProfileError('');
    setProfileFeedback('');
    setProfileSaving(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim(),
        handle: handle.trim().replace(/^@/, '') || displayName.trim().replace(/\s+/g, ''),
        phone: phone.trim(),
        gender,
        dob,
        bio: bio.trim(),
        city: city.trim(),
        state: stateName.trim(),
        country: country.trim(),
        pincode: pincode.trim(),
        region,
        avatarUrl: cleanAvatar,
      });
      setProfileFeedback('Profile details and avatar saved to your account.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save profile details.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleCocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    const rawTag = cocTag.trim().toUpperCase();
    const cleaned = rawTag.startsWith('#') ? rawTag : `#${rawTag}`;
    if (cleaned.length < 4 || (!isAdmin && cocToken.trim().length < 4)) {
      setCocError(
        isAdmin
          ? 'Enter a Player Tag (at least 3 characters).'
          : 'Enter a valid #PlayerTag and API token.'
      );
      setCocFeedback('');
      return;
    }
    setCocError('');
    setCocFeedback('');
    setCocSaving(true);
    try {
      const notice = await onVerifyCoc(cleaned, cocToken.trim() || 'ADMIN-BYPASS');
      setCocFeedback(
        notice ||
          (isAdmin
            ? 'Village bound/overwritten with admin bypass.'
            : 'Village verified and bound to your account.')
      );
    } catch (err) {
      setCocError(err instanceof Error ? err.message : 'Unable to verify village tag.');
    } finally {
      setCocSaving(false);
    }
  };

  const handleCocRecheck = async () => {
    const targetTag = (cocTag.trim() || linkedAccounts.coc.playerTag).toUpperCase();
    if (!targetTag) return;
    setCocError('');
    setCocFeedback('');
    setCocRechecking(true);
    try {
      const notice = await onRecheckCoc(targetTag.startsWith('#') ? targetTag : `#${targetTag}`);
      setCocFeedback(notice || 'Re-checked live Clash of Clans player profile.');
    } catch (err) {
      setCocError(err instanceof Error ? err.message : 'Unable to recheck village.');
    } finally {
      setCocRechecking(false);
    }
  };

  const handleUnlink = async (game: 'coc' | 'bgmi' | 'freefire') => {
    setUnlinkingGame(game);
    try {
      await onUnlinkGame(game);
      if (game === 'coc') {
        setCocTag('');
        setCocToken('');
        setCocError('');
        setCocFeedback('Clash of Clans account unlinked. You can link a new player tag anytime.');
      } else if (game === 'bgmi') {
        setBgmiUid('');
        setBgmiIgn('');
        setBgmiShot(null);
        setBgmiError('');
        setBgmiFeedback('BGMI account unlinked. You can link a new UID anytime.');
      } else {
        setFfUid('');
        setFfIgn('');
        setFfShot(null);
        setFfError('');
        setFfFeedback('Free Fire MAX account unlinked. You can link a new UID anytime.');
      }
      setConfirmUnlink(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to unlink account.';
      if (game === 'coc') setCocError(msg);
      else if (game === 'bgmi') setBgmiError(msg);
      else setFfError(msg);
    } finally {
      setUnlinkingGame(null);
    }
  };

  const runProfileVerification = async (
    game: 'BGMI' | 'Free Fire MAX',
    uid: string,
    ign: string,
    bioCode: string,
    shot: UploadedShot | null,
    setChecking: (v: boolean) => void,
    setError: (v: string) => void,
    setFeedback: (v: string) => void,
    skipScreenshotCheck = false
  ) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    const cleanUid = isAdmin ? uid.trim() : uid.replace(/\D/g, '');
    if (cleanUid.length < (isAdmin ? 3 : 6) || !ign.trim()) {
      setError(`Enter a valid ${game} UID and IGN.`);
      return;
    }

    if (skipScreenshotCheck && isAdmin) {
      setError('');
      setFeedback('');
      setChecking(true);
      try {
        await onSubmitUidRequest(game, cleanUid, ign.trim());
        setFeedback(`${game} UID directly bound and verified with admin bypass.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to bind UID.');
      } finally {
        setChecking(false);
      }
      return;
    }

    if (!shot) {
      setError(
        `Upload a clear ${game} profile screenshot showing your UID, IGN, and bio code "${bioCode}".`
      );
      return;
    }

    if (!isAdmin && bioCode.trim().length < 4) {
      setError(`Required bio code is missing for ${game}. Reload the page and try again.`);
      return;
    }

    const setLastCheck = game === 'BGMI' ? setBgmiLastCheck : setFfLastCheck;
    setError('');
    setFeedback('');
    setLastCheck(null);
    setChecking(true);

    try {
      const response = await authedFetch('/api/gemini/verify-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game,
          expectedUid: cleanUid,
          expectedIgn: ign.trim(),
          expectedBioCode: bioCode,
          image: {
            name: shot.name,
            mimeType: shot.mimeType,
            data: shot.base64Data,
          },
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        result?: ProfileVerificationCheck;
      };

      if (!response.ok || !data.result) {
        throw new Error(data.error || `Profile verification failed (HTTP ${response.status}).`);
      }

      const check = data.result;
      setLastCheck(check);

      if (!isAdmin && !check.bio_code_matches) {
        setError(
          `Bio code "${bioCode}" was not found in your screenshot bio/signature. Put "${bioCode}" in your ${game} profile bio, take a fresh screenshot showing it, and retry.`
        );
        return;
      }

      const savedStatus = await onSubmitUidRequest(
        game,
        cleanUid,
        ign.trim(),
        shot.name,
        check
      );

      if (savedStatus === 'verified') {
        setFeedback('UID & bio code verified and uniquely bound on your account.');
      } else {
        setFeedback('UID & bio code received and sent to Guard/Admin queue for final approval.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify profile screenshot.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Player Identity Banner */}
      <section className={`rounded-2xl border ${user ? roleMeta.borderClass : 'border-white/[0.08]'} bg-[#0e1522] p-6 sm:p-7`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <UserAvatar
              name={user ? displayName || user.name : 'Guest Player'}
              avatarUrl={user ? avatarUrl : ''}
              googlePhotoUrl={user?.googlePhotoUrl}
              size="xl"
              className={user ? roleMeta.borderClass : 'border-cyan-400/30'}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${user ? roleMeta.textClass : 'text-cyan-300'}`}>
                  {user && <span className={`w-2 h-2 rounded-full ${roleMeta.dotClass}`} />}
                  <span>{user ? roleMeta.label : 'Guest Identity'}</span>
                </span>
              </div>
              <h1 className="mt-0.5 font-display text-3xl sm:text-4xl font-bold text-slate-100 truncate">
                {user ? displayName || user.name : 'Guest Player'}
              </h1>
              {user ? (
                <p className="mt-1 text-xs sm:text-sm text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-slate-200 font-medium">@{handle || user.handle}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {[city, stateName, country].filter(Boolean).join(', ') || region || user.region}
                  </span>
                  {user.email && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{user.email}</span>
                    </>
                  )}
                </p>
              ) : (
                <p className="mt-1.5 text-sm text-slate-400">
                  Sign in with Google to save your profile details, avatar, and verified game IDs.
                </p>
              )}
              {user && bio && (
                <p className="mt-2 text-xs text-slate-300/90 max-w-xl leading-relaxed line-clamp-2">
                  {bio}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <PWAInstallButton compact />
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[42px] px-4 rounded-xl border border-white/[0.12] hover:bg-white/[0.06] text-xs font-semibold text-slate-300 hover:text-slate-100 inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[42px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-sm font-semibold cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Complete Profile Details & Avatar Picker */}
      {user && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6 sm:p-7 space-y-7"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/[0.06] pb-5">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-100">
                Profile Details
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                All personal fields and profile photos are optional—update your player card anytime.
              </p>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {user.isAdmin ? 'Admin access enabled' : 'Synced with your Google account'}
            </span>
          </div>

          {/* Avatar Picker */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                <span>Profile Picture (Optional)</span>
              </p>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarUrl('');
                    setCustomUrlInput('');
                    setAvatarLinkStatus('idle');
                    setAvatarLinkMsg('');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Use Initials Instead
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-8 gap-3">
              {/* Initials fallback option */}
              <button
                type="button"
                onClick={() => {
                  setAvatarUrl('');
                  setAvatarLinkStatus('idle');
                  setAvatarLinkMsg('');
                }}
                className={`group flex flex-col items-center gap-2 rounded-xl border p-2.5 transition-colors cursor-pointer ${
                  avatarUrl === ''
                    ? 'border-cyan-400 bg-cyan-400/10'
                    : 'border-white/[0.08] bg-[#070b12] hover:border-white/[0.2]'
                }`}
              >
                <UserAvatar name={displayName || user.name} size="md" />
                <span className="text-[11px] font-medium text-slate-300 truncate max-w-full">
                  Initials
                </span>
              </button>

              {/* Direct Google Account Photo */}
              {user.googlePhotoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarUrl('google');
                    setAvatarLinkStatus('idle');
                    setAvatarLinkMsg('');
                  }}
                  className={`group relative flex flex-col items-center gap-2 rounded-xl border p-2.5 transition-colors cursor-pointer ${
                    avatarUrl === 'google'
                      ? 'border-cyan-400 bg-cyan-400/10'
                      : 'border-white/[0.08] bg-[#070b12] hover:border-white/[0.2]'
                  }`}
                >
                  <UserAvatar
                    name={displayName || user.name}
                    avatarUrl="google"
                    googlePhotoUrl={user.googlePhotoUrl}
                    size="md"
                  />
                  <span className="text-[11px] font-medium text-slate-300 truncate max-w-full">
                    Google
                  </span>
                  {avatarUrl === 'google' && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              )}

              {/* Ready in-app esports avatars */}
              {PRESET_AVATARS.map((preset) => {
                const selected = avatarUrl === preset.key;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setAvatarUrl(preset.key);
                      setAvatarLinkStatus('idle');
                      setAvatarLinkMsg('');
                    }}
                    className={`group relative flex flex-col items-center gap-2 rounded-xl border p-2.5 transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-400 bg-cyan-400/10'
                        : 'border-white/[0.08] bg-[#070b12] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-full overflow-hidden border border-white/[0.12] bg-[#131d30] shrink-0">
                      <img
                        src={preset.src}
                        alt={preset.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-300 truncate max-w-full">
                      {preset.label}
                    </span>
                    {selected && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Optional Custom Photo URL */}
            <div className="space-y-2 max-w-xl">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Link2 className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    inputMode="url"
                    value={customUrlInput}
                    onChange={(e) => {
                      setCustomUrlInput(e.target.value);
                      if (avatarLinkStatus !== 'idle') {
                        setAvatarLinkStatus('idle');
                        setAvatarLinkMsg('');
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleApplyCustomAvatarUrl();
                      }
                    }}
                    placeholder="Paste image link (https://..., Imgur, Google Drive, Dropbox)"
                    className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <button
                  type="button"
                  disabled={avatarLinkStatus === 'checking'}
                  onClick={() => void handleApplyCustomAvatarUrl()}
                  className="min-h-[42px] px-4 rounded-lg border border-white/[0.14] bg-[#131c2e] hover:bg-[#1a263e] disabled:opacity-60 text-xs font-medium text-slate-200 whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {avatarLinkStatus === 'checking' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{avatarLinkStatus === 'checking' ? 'Checking…' : 'Use Link'}</span>
                </button>
              </div>
              {avatarLinkMsg && (
                <p
                  className={`text-[11px] flex items-center gap-1.5 ${
                    avatarLinkStatus === 'error'
                      ? 'text-rose-300'
                      : avatarLinkStatus === 'loaded'
                        ? 'text-emerald-300'
                        : 'text-slate-400'
                  }`}
                >
                  {avatarLinkStatus === 'loaded' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  {avatarLinkStatus === 'error' && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                  <span>{avatarLinkMsg}</span>
                </p>
              )}
              <p className="text-[11px] text-slate-500">
                Supports direct image URLs (.jpg, .png, .webp), Google Drive share links, and Dropbox links.
              </p>
            </div>
          </div>

          {/* Personal Info Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t border-white/[0.06] pt-6">
            <label className="block">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Full Name</span>
              </span>
              <input
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Krishna Gupta"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Player Handle / Tag</span>
              <input
                type="text"
                maxLength={32}
                value={handle}
                onChange={(e) => setHandle(e.target.value.replace(/^@/, ''))}
                placeholder="GAMERDEVILZS"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Phone Number (Optional)</span>
              <input
                type="tel"
                maxLength={32}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Gender (Optional)</span>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {GENDER_OPTIONS.map((opt) => (
                  <option key={opt.value || 'unset'} value={opt.value} className="bg-[#0e1522]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Date of Birth (Optional)</span>
              </span>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400 [color-scheme:dark]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">City (Optional)</span>
              <input
                type="text"
                maxLength={64}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="New Delhi"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">State / Province (Optional)</span>
              <input
                type="text"
                maxLength={64}
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="Delhi"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Country (Optional)</span>
              <input
                type="text"
                maxLength={64}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Postal / PIN Code (Optional)</span>
              <input
                type="text"
                maxLength={16}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="110001"
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Server Region</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {REGION_OPTIONS.map((r) => (
                  <option key={r} value={r} className="bg-[#0e1522]">
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <label className="block sm:col-span-2 lg:col-span-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Bio / Details (Optional)</span>
                <span className="font-mono text-slate-500">{bio.length}/280</span>
              </div>
              <textarea
                rows={3}
                maxLength={280}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your preferred role (IGL, Fragger, Sniper), device, tournament history, or contact notes."
                className="mt-1.5 w-full rounded-lg bg-[#070b12] border border-white/[0.1] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 resize-none"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/[0.06] pt-5">
            <div className="space-y-1">
              {profileError && (
                <p role="alert" className="text-xs text-rose-400">
                  {profileError}
                </p>
              )}
              {profileFeedback && (
                <p className="text-xs text-emerald-300">{profileFeedback}</p>
              )}
              {!profileError && !profileFeedback && (
                <p className="text-xs text-slate-500">
                  Signed in email: <span className="text-slate-300">{user.email || '—'}</span>
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={profileSaving}
              className="min-h-[44px] px-6 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              {profileSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Profile</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Linked Game IDs */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-100">
            Linked Game IDs
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {isAdmin
              ? 'Admin bypass active: you can bind or overwrite any game ID directly without a screenshot or API token.'
              : 'BGMI and Free Fire MAX require a profile screenshot so your numeric UID, IGN, and bio code are checked automatically before binding.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Clash of Clans */}
          <form
            onSubmit={handleCocSubmit}
            className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6 flex flex-col"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-slate-100">
                  Clash of Clans
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isAdmin ? 'Admin direct bind enabled' : 'Instant API token verification'}
                </p>
              </div>
              <StatusInline
                status={linkedAccounts.coc.status}
                labelOverride="Verified Village"
              />
            </div>

            {linkedAccounts.coc.status === 'Verified & Bound' && (
              <div className="mt-4 rounded-xl bg-[#070b12] border border-emerald-400/25 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {linkedAccounts.coc.villageName}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {linkedAccounts.coc.clanName} ·{' '}
                    <span className="font-mono text-slate-300">
                      {linkedAccounts.coc.playerTag}
                    </span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-slate-400">Town Hall</p>
                  <p className="font-display text-2xl font-bold text-emerald-400 leading-none">
                    {linkedAccounts.coc.townHallLevel ? `TH ${linkedAccounts.coc.townHallLevel}` : 'Bound'}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-4 space-y-3.5 flex-1">
              <label className="block">
                <span className="text-xs font-medium text-slate-300">Player Tag</span>
                <input
                  type="text"
                  value={cocTag}
                  onChange={(e) => setCocTag(e.target.value)}
                  placeholder="#9Q2L8VY4C"
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-400"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">
                  In-Game API Token {isAdmin && '(Optional for Admin)'}
                </span>
                <input
                  type="text"
                  value={cocToken}
                  onChange={(e) => setCocToken(e.target.value)}
                  placeholder="Settings → More Settings → API Token"
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 focus:outline-none focus:border-emerald-400"
                />
              </label>

              {cocError && (
                <p role="alert" className="text-xs text-rose-400">{cocError}</p>
              )}
              {cocFeedback && (
                <p className="text-xs text-emerald-300">{cocFeedback}</p>
              )}
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="submit"
                disabled={cocSaving}
                className="w-full min-h-[44px] rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {cocSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <Shield className="w-4 h-4" />
                    <span>{isAdmin ? 'Bind / Overwrite Village' : 'Verify Village'}</span>
                  </>
                )}
              </button>

              {linkedAccounts.coc.status !== 'Unlinked' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={cocRechecking}
                    onClick={handleCocRecheck}
                    className="flex-1 min-h-[38px] px-3 rounded-lg border border-emerald-400/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-medium text-emerald-200 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {cocRechecking ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>Recheck ID</span>
                  </button>

                  {confirmUnlink === 'coc' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={unlinkingGame === 'coc'}
                        onClick={() => handleUnlink('coc')}
                        className="min-h-[38px] px-3 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                      >
                        {unlinkingGame === 'coc' ? 'Unlinking…' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnlink(null)}
                        className="min-h-[38px] px-2.5 rounded-lg border border-white/[0.12] text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmUnlink('coc')}
                      className="min-h-[38px] px-3 rounded-lg border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>Unlink</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </form>

          {/* BGMI */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runProfileVerification(
                'BGMI',
                bgmiUid,
                bgmiIgn,
                linkedAccounts.bgmi.bioCode,
                bgmiShot,
                setBgmiChecking,
                setBgmiError,
                setBgmiFeedback,
                isAdmin && !bgmiShot
              );
            }}
            className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6 flex flex-col"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-slate-100">
                  BGMI
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isAdmin ? 'Screenshot optional for Admin' : 'Required profile screenshot check'}
                </p>
              </div>
              <StatusInline status={linkedAccounts.bgmi.status} />
            </div>

            <div className="mt-4 rounded-xl bg-[#070b12] border border-cyan-400/25 px-4 py-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-slate-300 font-medium block">
                  Required bio code (put in profile bio)
                </span>
                <span className="font-mono font-bold text-cyan-300">
                  {linkedAccounts.bgmi.bioCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyBioCode('bgmi', linkedAccounts.bgmi.bioCode)}
                className="min-h-[34px] px-2.5 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedBioKey === 'bgmi' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 space-y-3.5 flex-1">
              <label className="block">
                <span className="text-xs font-medium text-slate-300">Numeric UID</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={bgmiUid}
                  onChange={(e) =>
                    setBgmiUid(isAdmin ? e.target.value : e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="5491827364"
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono tabular-nums text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">In-Game Name (IGN)</span>
                <input
                  type="text"
                  value={bgmiIgn}
                  onChange={(e) => setBgmiIgn(e.target.value)}
                  placeholder="VexorOP"
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>

              <div>
                <span className="text-xs font-medium text-slate-300 block mb-1.5">
                  Profile Screenshot {isAdmin ? '(Optional for Admin)' : '(Required)'}
                </span>
                <input
                  ref={bgmiInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setBgmiShot(await readScreenshot(file));
                      setBgmiError('');
                    } catch (err) {
                      setBgmiError(err instanceof Error ? err.message : 'Failed to load file.');
                    } finally {
                      if (bgmiInputRef.current) bgmiInputRef.current.value = '';
                    }
                  }}
                />
                {bgmiShot ? (
                  <div className="rounded-xl border border-white/[0.1] bg-[#070b12] overflow-hidden">
                    <img
                      src={bgmiShot.previewUrl}
                      alt="BGMI profile preview"
                      className="w-full h-28 object-cover"
                    />
                    <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-slate-300">
                      <span className="truncate">{bgmiShot.name}</span>
                      <button
                        type="button"
                        onClick={() => setBgmiShot(null)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        aria-label="Remove BGMI screenshot"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => bgmiInputRef.current?.click()}
                    className="w-full min-h-[44px] rounded-lg border border-dashed border-white/[0.18] hover:border-cyan-400/50 bg-[#070b12] px-3 text-xs text-slate-300 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Upload BGMI Profile Screenshot</span>
                  </button>
                )}
              </div>

              {(bgmiLastCheck || linkedAccounts.bgmi.aiCheck) && (
                <AiCheckSummary check={(bgmiLastCheck || linkedAccounts.bgmi.aiCheck)!} />
              )}

              {bgmiError && <p className="text-xs text-rose-400">{bgmiError}</p>}
              {bgmiFeedback && <p className="text-xs text-cyan-300">{bgmiFeedback}</p>}
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="submit"
                disabled={bgmiChecking}
                className="w-full min-h-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {bgmiChecking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>
                    {isAdmin && !bgmiShot ? 'Direct Bind BGMI (Admin)' : 'Verify & Bind BGMI'}
                  </span>
                )}
              </button>

              {linkedAccounts.bgmi.status !== 'Unlinked' && (
                <div className="flex items-center justify-end gap-2">
                  {confirmUnlink === 'bgmi' ? (
                    <>
                      <button
                        type="button"
                        disabled={unlinkingGame === 'bgmi'}
                        onClick={() => handleUnlink('bgmi')}
                        className="min-h-[36px] px-3 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                      >
                        {unlinkingGame === 'bgmi' ? 'Unlinking…' : 'Confirm Unlink'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnlink(null)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-white/[0.12] text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmUnlink('bgmi')}
                      className="min-h-[36px] px-3 rounded-lg border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>Unlink BGMI</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </form>

          {/* Free Fire MAX */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runProfileVerification(
                'Free Fire MAX',
                ffUid,
                ffIgn,
                linkedAccounts.freeFire.bioCode,
                ffShot,
                setFfChecking,
                setFfError,
                setFfFeedback,
                isAdmin && !ffShot
              );
            }}
            className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6 flex flex-col"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-slate-100">
                  Free Fire MAX
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isAdmin ? 'Screenshot optional for Admin' : 'Required profile screenshot check'}
                </p>
              </div>
              <StatusInline status={linkedAccounts.freeFire.status} />
            </div>

            <div className="mt-4 rounded-xl bg-[#070b12] border border-cyan-400/25 px-4 py-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-slate-300 font-medium block">
                  Required bio code (put in profile bio)
                </span>
                <span className="font-mono font-bold text-cyan-300">
                  {linkedAccounts.freeFire.bioCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyBioCode('ff', linkedAccounts.freeFire.bioCode)}
                className="min-h-[34px] px-2.5 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedBioKey === 'ff' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 space-y-3.5 flex-1">
              <label className="block">
                <span className="text-xs font-medium text-slate-300">Numeric UID</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={ffUid}
                  onChange={(e) =>
                    setFfUid(isAdmin ? e.target.value : e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="2847193055"
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono tabular-nums text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">In-Game Name (IGN)</span>
                <input
                  type="text"
                  value={ffIgn}
                  onChange={(e) => setFfIgn(e.target.value)}
                  placeholder="VexorFF"
                  className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>

              <div>
                <span className="text-xs font-medium text-slate-300 block mb-1.5">
                  Profile Screenshot {isAdmin ? '(Optional for Admin)' : '(Required)'}
                </span>
                <input
                  ref={ffInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setFfShot(await readScreenshot(file));
                      setFfError('');
                    } catch (err) {
                      setFfError(err instanceof Error ? err.message : 'Failed to load file.');
                    } finally {
                      if (ffInputRef.current) ffInputRef.current.value = '';
                    }
                  }}
                />
                {ffShot ? (
                  <div className="rounded-xl border border-white/[0.1] bg-[#070b12] overflow-hidden">
                    <img
                      src={ffShot.previewUrl}
                      alt="Free Fire profile preview"
                      className="w-full h-28 object-cover"
                    />
                    <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-slate-300">
                      <span className="truncate">{ffShot.name}</span>
                      <button
                        type="button"
                        onClick={() => setFfShot(null)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        aria-label="Remove Free Fire screenshot"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => ffInputRef.current?.click()}
                    className="w-full min-h-[44px] rounded-lg border border-dashed border-white/[0.18] hover:border-cyan-400/50 bg-[#070b12] px-3 text-xs text-slate-300 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Upload Free Fire Profile Screenshot</span>
                  </button>
                )}
              </div>

              {(ffLastCheck || linkedAccounts.freeFire.aiCheck) && (
                <AiCheckSummary check={(ffLastCheck || linkedAccounts.freeFire.aiCheck)!} />
              )}

              {ffError && <p className="text-xs text-rose-400">{ffError}</p>}
              {ffFeedback && <p className="text-xs text-cyan-300">{ffFeedback}</p>}
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="submit"
                disabled={ffChecking}
                className="w-full min-h-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {ffChecking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>
                    {isAdmin && !ffShot
                      ? 'Direct Bind Free Fire (Admin)'
                      : 'Verify & Bind Free Fire'}
                  </span>
                )}
              </button>

              {linkedAccounts.freeFire.status !== 'Unlinked' && (
                <div className="flex items-center justify-end gap-2">
                  {confirmUnlink === 'freefire' ? (
                    <>
                      <button
                        type="button"
                        disabled={unlinkingGame === 'freefire'}
                        onClick={() => handleUnlink('freefire')}
                        className="min-h-[36px] px-3 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                      >
                        {unlinkingGame === 'freefire' ? 'Unlinking…' : 'Confirm Unlink'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnlink(null)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-white/[0.12] text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmUnlink('freefire')}
                      className="min-h-[36px] px-3 rounded-lg border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>Unlink Free Fire</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};
