import avatarPhantom from '../assets/images/avatar_phantom_1797690024674.jpg';
import avatarValkyrie from '../assets/images/avatar_valkyrie_1797690026035.jpg';
import avatarSniper from '../assets/images/avatar_sniper_1797690025912.jpg';
import avatarStriker from '../assets/images/avatar_striker_1797690024268.jpg';
import avatarCaptain from '../assets/images/avatar_captain_1797690024805.jpg';
import avatarRogue from '../assets/images/avatar_rogue_1797690024970.jpg';

export interface PresetAvatar {
  id: string;
  key: string;
  label: string;
  role: string;
  src: string;
}

export const MAX_AVATAR_URL_LENGTH = 1000;

export const PRESET_AVATARS: PresetAvatar[] = [
  { id: 'phantom', key: 'preset:phantom', label: 'Phantom', role: 'Tactical', src: avatarPhantom },
  { id: 'valkyrie', key: 'preset:valkyrie', label: 'Valkyrie', role: 'Support', src: avatarValkyrie },
  { id: 'sniper', key: 'preset:sniper', label: 'Overwatch', role: 'Sniper', src: avatarSniper },
  { id: 'striker', key: 'preset:striker', label: 'Striker', role: 'Fragger', src: avatarStriker },
  { id: 'captain', key: 'preset:captain', label: 'Vanguard', role: 'IGL', src: avatarCaptain },
  { id: 'rogue', key: 'preset:rogue', label: 'Cipher', role: 'Flanker', src: avatarRogue },
];

export function isSafeImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_AVATAR_URL_LENGTH) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeAvatarUrl(raw: string): string | null {
  let candidate = raw.trim();
  if (!candidate) return null;

  // Reject explicit non-http(s) schemes (javascript:, data:, blob:, etc.)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate) && !/^https?:\/\//i.test(candidate)) {
    return null;
  }

  // Add https:// when the user pastes a bare domain path like "i.imgur.com/abc.png"
  if (!/^https?:\/\//i.test(candidate)) {
    if (candidate.startsWith('//')) {
      candidate = `https:${candidate}`;
    } else if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/|$)/.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return null;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  // Convert Google Drive share links into direct high-res image thumbnails
  if (host === 'drive.google.com') {
    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    const idParam = parsed.searchParams.get('id');
    const fileId = fileMatch?.[1] || idParam;
    if (fileId && /^[a-zA-Z0-9_-]+$/.test(fileId)) {
      return `https://drive.google.com/thumbnail?id=${fileId}&sz=w512`;
    }
  }

  // Convert Dropbox share links into direct raw image links
  if (host === 'www.dropbox.com' || host === 'dropbox.com') {
    parsed.searchParams.delete('dl');
    parsed.searchParams.set('raw', '1');
    return parsed.toString();
  }

  // Convert Google Image redirect links (?imgurl=...) to the underlying direct image link
  if ((host === 'www.google.com' || host === 'google.com') && parsed.pathname === '/imgres') {
    const imgUrl = parsed.searchParams.get('imgurl');
    if (imgUrl && /^https?:\/\//i.test(imgUrl) && isSafeImageUrl(imgUrl)) {
      return imgUrl;
    }
  }

  return parsed.toString();
}

export function resolveAvatarSrc(
  avatarUrl?: string | null,
  googlePhotoUrl?: string | null
): string | null {
  const value = (avatarUrl || '').trim();
  if (!value) return null;
  if (value === 'google') {
    return googlePhotoUrl && isSafeImageUrl(googlePhotoUrl) ? googlePhotoUrl : null;
  }
  if (value.startsWith('preset:')) {
    const found = PRESET_AVATARS.find((a) => a.key === value);
    return found ? found.src : null;
  }
  const normalized = normalizeAvatarUrl(value);
  if (normalized && isSafeImageUrl(normalized)) {
    return normalized;
  }
  return null;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
