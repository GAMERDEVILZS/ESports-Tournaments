export type GameTitle = 'BGMI' | 'Free Fire MAX' | 'Clash of Clans';

export type EntryType = 'Free' | 'Sponsor-Funded' | 'Unpaid/Scrims';

export type MatchFormat = 'Solo' | 'Duo' | 'Trio' | 'Squad';

export type MatchMode =
  | 'BR / Long Map'
  | 'CS (Clash Squad)'
  | 'Clan War'
  | 'Legend Ladder';

export type MatchViewType = 'HOST_FULL_LOBBY' | 'SINGLE_SQUAD' | 'CLASH_SQUAD_4V4';

export type VerificationStatus = 'Unlinked' | 'Pending' | 'Verified & Bound' | 'Rejected';

export type AppView = 'feed' | 'lobby' | 'squads' | 'profile' | 'admin';

export type UserRole = 'player' | 'organizer' | 'guard' | 'admin';

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  email: string;
  phone: string;
  authProvider: 'Google' | 'Phone OTP';
  role?: UserRole;
  isAdmin: boolean;
  region: string;
  gender?: string;
  dob?: string;
  bio?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  avatarUrl?: string;
  googlePhotoUrl?: string;
}

export interface ProfileVerificationCheck {
  detected_game: 'BGMI' | 'Free Fire' | 'Unknown';
  detected_uid: string | null;
  detected_ign: string | null;
  detected_bio_code: string | null;
  account_level: number | null;
  uid_matches: boolean;
  ign_matches: boolean;
  bio_code_matches: boolean;
  verified_match: boolean;
  confidence: 'high' | 'medium' | 'low';
  flags: string[];
}

export interface LinkedGameAccounts {
  coc: {
    playerTag: string;
    apiToken: string;
    villageName: string;
    townHallLevel: number | null;
    clanName: string;
    status: VerificationStatus;
    verifiedAt?: string;
  };
  bgmi: {
    numericUid: string;
    ign: string;
    bioCode: string;
    screenshotName?: string;
    status: VerificationStatus;
    verifiedAt?: string;
    aiCheck?: ProfileVerificationCheck;
  };
  freeFire: {
    numericUid: string;
    ign: string;
    bioCode: string;
    screenshotName?: string;
    status: VerificationStatus;
    verifiedAt?: string;
    aiCheck?: ProfileVerificationCheck;
  };
}

export interface SquadMember {
  id: string;
  name: string;
  handle: string;
  role: 'IGL' | 'Fragger' | 'Support' | 'Sniper';
  linkedIds: Partial<Record<GameTitle, { idValue: string; ign: string; verified: boolean }>>;
}

export interface Squad {
  id: string;
  name: string;
  tag: string;
  primaryGame: GameTitle;
  members: SquadMember[];
}

export interface RegisteredTeam {
  id: string;
  slotNumber: number;
  teamName: string;
  tag: string;
  captain: string;
  verifiedCount: number;
  totalMembers: number;
  registeredAt: string;
}

export interface PointsRow {
  teamId: string;
  teamName: string;
  tag: string;
  matches: number;
  wwcd: number;
  placementPts: number;
  killPts: number;
  totalPts: number;
}

export interface Tournament {
  id: string;
  title: string;
  game: GameTitle;
  format: MatchFormat;
  mode: MatchMode;
  entryType: EntryType;
  sponsor?: string;
  prizePool: string;
  filledSlots: number;
  maxSlots: number;
  slotUnit: string;
  startTime: number;
  map: string;
  server: string;
  bannerImage: string;
  rules: string[];
  roomId: string;
  roomPassword: string;
  roomReleased: boolean;
  registeredTeams: RegisteredTeam[];
  pointsTable: PointsRow[];
  usedMatchIds?: string[];
  status?: 'open' | 'live' | 'completed';
  joinedByUser?: boolean;
  joinedSquadName?: string;
}

export type AnnouncementCategory = 'update' | 'rule' | 'event' | 'alert';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  createdAt: number;
  updatedAt: number;
}

export interface VerificationRequest {
  id: string;
  playerName: string;
  handle: string;
  game: 'BGMI' | 'Free Fire MAX';
  numericUid: string;
  ign: string;
  bioCode: string;
  submittedAt: string;
  method: 'Bio Code' | 'Screenshot';
  status: 'Pending' | 'Approved' | 'Rejected';
  screenshotUrl?: string;
  aiCheck?: ProfileVerificationCheck;
}

export interface ExtractedPlayerStat {
  ign: string;
  rating?: number;
  kills: number;
  deaths?: number;
  assists?: number;
  damage: number;
  revivals?: number;
  survivalTime?: string;
  side?: 'A' | 'B';
}

export interface ResultSubmission {
  id: string;
  tournamentId: string;
  tournamentTitle: string;
  game: GameTitle;
  mode: MatchMode;
  format: MatchFormat;
  submittedBy: string;
  submittedAt: string;
  screenshotUrl: string;
  matchLabel: string;
  placementLabel?: string;
  csScore?: {
    teamA: string;
    roundsA: number;
    teamB: string;
    roundsB: number;
  };
  playerStats?: ExtractedPlayerStat[];
  status: 'Pending Review' | 'Verified & Applied';
  suggestedScores: {
    teamId: string;
    teamName: string;
    tag: string;
    placementPts: number;
    killPts: number;
    wwcd: number;
  }[];
}

export interface ExtractedPlayer {
  ign: string;
  kills: number;
  damage: number | null;
}

export interface ExtractedTeam {
  rank: number | null;
  outcome: 'VICTORY' | 'DEFEAT' | null;
  round_score: string | null;
  team_total_kills: number;
  players: ExtractedPlayer[];
}

export interface ExtractedMatchPayload {
  game: 'Free Fire' | 'BGMI' | 'Unknown';
  match_type: 'CUSTOM' | 'RANKED' | 'CLASSIC' | 'UNKNOWN';
  view_type: MatchViewType;
  map: string | null;
  match_id: string | null;
  teams: ExtractedTeam[];
  confidence: 'high' | 'medium' | 'low';
  flags: string[];
}
