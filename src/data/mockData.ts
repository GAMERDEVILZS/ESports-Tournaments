import type {
  GameTitle,
  LinkedGameAccounts,
  MatchFormat,
  ResultSubmission,
  Squad,
  Tournament,
  UserProfile,
  VerificationRequest,
} from '../types/esports';

export const MEDIA_ASSETS = {
  heroArena: '/src/assets/images/hero_esports_arena_1797677132332.jpg',
  bgmiBanner: '/src/assets/images/banner_bgmi_match_1797677133991.jpg',
  freeFireBanner: '/src/assets/images/banner_freefire_match_1797677134621.jpg',
  cocBanner: '/src/assets/images/banner_coc_war_1797677133596.jpg',
  resultScreenshot: '/src/assets/images/result_screenshot_sample_1797677132995.jpg',
  ffBrSquadShot: '/assets/aistudio/1000045404_bfadd130.jpg',
  ffCsShot: '/assets/aistudio/1000045405_2664470a.jpg',
  ffBrDuoShot: '/assets/aistudio/1000045406_ff034135.jpg',
  ffHostLobbyShot: '/assets/aistudio/Screenshot_20261219-165526_YouTube_Pro_31d5e639.jpg',
};

export function getBannerForGame(game: GameTitle): string {
  switch (game) {
    case 'BGMI':
      return MEDIA_ASSETS.bgmiBanner;
    case 'Free Fire MAX':
      return MEDIA_ASSETS.freeFireBanner;
    case 'Clash of Clans':
      return MEDIA_ASSETS.cocBanner;
  }
}

export function getRequiredPlayersForFormat(format: MatchFormat): number {
  switch (format) {
    case 'Solo':
      return 1;
    case 'Duo':
      return 2;
    case 'Trio':
      return 3;
    case 'Squad':
      return 4;
  }
}

export function getSlotUnitLabel(game: GameTitle, format: MatchFormat): string {
  if (game === 'Clash of Clans') {
    return format === 'Solo' ? 'players' : 'clans';
  }
  switch (format) {
    case 'Solo':
      return 'players';
    case 'Duo':
      return 'duos';
    case 'Trio':
      return 'trios';
    case 'Squad':
      return 'squads';
  }
}

export const DEFAULT_USER: UserProfile = {
  id: 'usr-001',
  name: 'Rohan Kulkarni',
  handle: 'VexorFPS',
  email: 'rohan.k@fraggrid.gg',
  phone: '+91 98204 51920',
  authProvider: 'Google',
  isAdmin: true,
  region: 'Asia South (Mumbai)',
};

export const INITIAL_LINKED_ACCOUNTS: LinkedGameAccounts = {
  coc: {
    playerTag: '#9Q2L8VY4C',
    apiToken: 'a9K2x7pQ',
    villageName: 'IronCitadel',
    townHallLevel: 16,
    clanName: 'Vortex Legends',
    status: 'Verified & Bound',
    verifiedAt: '2 days ago',
  },
  bgmi: {
    numericUid: '5491827364',
    ign: 'VexorOP',
    bioCode: 'FG-8842',
    screenshotName: 'bgmi_profile_549182.png',
    status: 'Verified & Bound',
    verifiedAt: '5 days ago',
  },
  freeFire: {
    numericUid: '2847193055',
    ign: 'VexorFF',
    bioCode: 'FG-4419',
    screenshotName: 'ff_lobby_uid_proof.png',
    status: 'Pending',
  },
};

export const INITIAL_SQUADS: Squad[] = [
  {
    id: 'sq-01',
    name: 'Apex Syndicate',
    tag: 'APX',
    primaryGame: 'BGMI',
    members: [
      {
        id: 'm-1',
        name: 'Rohan Kulkarni',
        handle: 'VexorFPS',
        role: 'IGL',
        linkedIds: {
          BGMI: { idValue: '5491827364', ign: 'VexorOP', verified: true },
          'Free Fire MAX': { idValue: '2847193055', ign: 'VexorFF', verified: false },
          'Clash of Clans': { idValue: '#9Q2L8VY4C', ign: 'IronCitadel (TH16)', verified: true },
        },
      },
      {
        id: 'm-2',
        name: 'Kabir Mehta',
        handle: 'KuroShot',
        role: 'Fragger',
        linkedIds: {
          BGMI: { idValue: '5810293841', ign: 'KuroClutch', verified: true },
          'Free Fire MAX': { idValue: '2918273645', ign: 'KuroFF', verified: true },
          'Clash of Clans': { idValue: '#2LP09Q8Y1', ign: 'NightBlade (TH15)', verified: true },
        },
      },
      {
        id: 'm-3',
        name: 'Aarav Nair',
        handle: 'DriftX',
        role: 'Support',
        linkedIds: {
          BGMI: { idValue: '5129384756', ign: 'DriftSupport', verified: true },
          'Free Fire MAX': { idValue: '2746519820', ign: 'DriftMax', verified: true },
          'Clash of Clans': { idValue: '#8PLQ2M7V9', ign: 'AaravBase (TH16)', verified: true },
        },
      },
      {
        id: 'm-4',
        name: 'Siddharth Rao',
        handle: 'ZeroRecoil',
        role: 'Sniper',
        linkedIds: {
          BGMI: { idValue: '5674839201', ign: 'ZeroR', verified: true },
        },
      },
    ],
  },
  {
    id: 'sq-02',
    name: 'Nova Pulse',
    tag: 'NVP',
    primaryGame: 'Free Fire MAX',
    members: [
      {
        id: 'm-5',
        name: 'Rohan Kulkarni',
        handle: 'VexorFPS',
        role: 'IGL',
        linkedIds: {
          BGMI: { idValue: '5491827364', ign: 'VexorOP', verified: true },
          'Free Fire MAX': { idValue: '2847193055', ign: 'VexorFF', verified: false },
        },
      },
      {
        id: 'm-6',
        name: 'Tanmay Verma',
        handle: 'BlazeFF',
        role: 'Fragger',
        linkedIds: {
          'Free Fire MAX': { idValue: '2193847560', ign: 'BlazeOneTap', verified: true },
        },
      },
      {
        id: 'm-7',
        name: 'Ishaan Joshi',
        handle: 'FrostByte',
        role: 'Support',
        linkedIds: {
          'Free Fire MAX': { idValue: '2456789123', ign: 'FrostGG', verified: true },
        },
      },
      {
        id: 'm-8',
        name: 'Dev Patel',
        handle: 'PulseAim',
        role: 'Sniper',
        linkedIds: {
          'Free Fire MAX': { idValue: '2987654321', ign: 'PulseAWM', verified: true },
        },
      },
    ],
  },
  {
    id: 'sq-03',
    name: 'Citadel Warlords',
    tag: 'CWL',
    primaryGame: 'Clash of Clans',
    members: [
      {
        id: 'm-9',
        name: 'Rohan Kulkarni',
        handle: 'VexorFPS',
        role: 'IGL',
        linkedIds: {
          'Clash of Clans': { idValue: '#9Q2L8VY4C', ign: 'IronCitadel (TH16)', verified: true },
        },
      },
      {
        id: 'm-10',
        name: 'Nikhil Sharma',
        handle: 'QueenWalk',
        role: 'Fragger',
        linkedIds: {
          'Clash of Clans': { idValue: '#8YU76T5R4', ign: 'NikhilTH16', verified: true },
        },
      },
      {
        id: 'm-11',
        name: 'Pranav Desai',
        handle: 'LavaLoon',
        role: 'Support',
        linkedIds: {
          'Clash of Clans': { idValue: '#3QW98E7R6', ign: 'PranavWar', verified: true },
        },
      },
      {
        id: 'm-12',
        name: 'Vikram Menon',
        handle: 'RootRider',
        role: 'Sniper',
        linkedIds: {
          'Clash of Clans': { idValue: '#7TY54U3I2', ign: 'VikramApex', verified: true },
        },
      },
    ],
  },
];

const now = Date.now();
const min = 60 * 1000;
const hr = 60 * min;

export const INITIAL_TOURNAMENTS: Tournament[] = [
  {
    id: 't-bgmi-01',
    title: 'Mumbai Nightfall Cup — Season 4',
    game: 'BGMI',
    format: 'Squad',
    mode: 'BR / Long Map',
    entryType: 'Sponsor-Funded',
    sponsor: 'HyperVolt Energy',
    prizePool: '₹50,000',
    filledSlots: 18,
    maxSlots: 25,
    slotUnit: 'squads',
    startTime: now + 42 * min,
    map: 'Erangel / Miramar',
    server: 'Asia South',
    bannerImage: MEDIA_ASSETS.bgmiBanner,
    rules: [
      'Every squad member must hold a Verified & Bound BGMI numeric UID prior to check-in.',
      'No emulators, iPad view configs, or third-party GFX modifiers allowed.',
      'Room ID & Password unlock automatically 15 minutes before scheduled drop.',
      'Screenshots of match standings must be submitted by the IGL within 10 minutes of elimination.',
      'Scoring: 1st = 10 pts, 2nd = 6 pts, 3rd = 5 pts, 4th = 4 pts, 5th = 3 pts, 6th = 2 pts, 7th–8th = 1 pt, plus 1 pt per finish.',
    ],
    roomId: '8492014',
    roomPassword: 'FG24',
    roomReleased: false,
    joinedByUser: true,
    joinedSquadName: 'Apex Syndicate',
    registeredTeams: [
      { id: 'rt-1', slotNumber: 1, teamName: 'Apex Syndicate', tag: 'APX', captain: 'VexorFPS', verifiedCount: 4, totalMembers: 4, registeredAt: '12m ago' },
      { id: 'rt-2', slotNumber: 2, teamName: 'Iron Reapers', tag: 'IRP', captain: 'SniperK', verifiedCount: 4, totalMembers: 4, registeredAt: '19m ago' },
      { id: 'rt-3', slotNumber: 3, teamName: 'Obsidian Five', tag: 'OB5', captain: 'Kairo', verifiedCount: 4, totalMembers: 4, registeredAt: '26m ago' },
      { id: 'rt-4', slotNumber: 4, teamName: 'Vector Storm', tag: 'VCS', captain: 'RazeIN', verifiedCount: 4, totalMembers: 4, registeredAt: '31m ago' },
      { id: 'rt-5', slotNumber: 5, teamName: 'Delta Protocol', tag: 'DPT', captain: 'ArjunX', verifiedCount: 4, totalMembers: 4, registeredAt: '44m ago' },
      { id: 'rt-6', slotNumber: 6, teamName: 'Crimson Horizon', tag: 'CRH', captain: 'Maverick', verifiedCount: 4, totalMembers: 4, registeredAt: '52m ago' },
    ],
    pointsTable: [
      { teamId: 'rt-2', teamName: 'Iron Reapers', tag: 'IRP', matches: 2, wwcd: 1, placementPts: 16, killPts: 21, totalPts: 37 },
      { teamId: 'rt-1', teamName: 'Apex Syndicate', tag: 'APX', matches: 2, wwcd: 1, placementPts: 14, killPts: 19, totalPts: 33 },
      { teamId: 'rt-4', teamName: 'Vector Storm', tag: 'VCS', matches: 2, wwcd: 0, placementPts: 12, killPts: 16, totalPts: 28 },
      { teamId: 'rt-3', teamName: 'Obsidian Five', tag: 'OB5', matches: 2, wwcd: 0, placementPts: 10, killPts: 14, totalPts: 24 },
      { teamId: 'rt-5', teamName: 'Delta Protocol', tag: 'DPT', matches: 2, wwcd: 0, placementPts: 7, killPts: 11, totalPts: 18 },
      { teamId: 'rt-6', teamName: 'Crimson Horizon', tag: 'CRH', matches: 2, wwcd: 0, placementPts: 5, killPts: 9, totalPts: 14 },
    ],
  },
  {
    id: 't-ff-cs-01',
    title: 'Free Fire MAX CS 4v4 Nexterra Cup',
    game: 'Free Fire MAX',
    format: 'Squad',
    mode: 'CS (Clash Squad)',
    entryType: 'Sponsor-Funded',
    sponsor: 'VoltMax Mobile',
    prizePool: '₹20,000',
    filledSlots: 12,
    maxSlots: 16,
    slotUnit: 'squads',
    startTime: now + 54 * min,
    map: 'Nexterra (CS)',
    server: 'India',
    bannerImage: MEDIA_ASSETS.freeFireBanner,
    rules: [
      'Clash Squad Custom Room — 13 rounds, Best of 7 wins.',
      'Default coin economy, limited ammo ON, gun attributes OFF.',
      'Upload the end-of-match CS scoreboard showing K/D/A, damage, and round score (e.g. 4–0).',
      'Character skills enabled; strictly no roof glitching or grenade spam exploits.',
    ],
    roomId: '7421098',
    roomPassword: 'CS44',
    roomReleased: false,
    registeredTeams: [
      { id: 'rt-cs-1', slotNumber: 1, teamName: 'Howlers', tag: 'HWL', captain: 'NxT DEVIL', verifiedCount: 4, totalMembers: 4, registeredAt: '14m ago' },
      { id: 'rt-cs-2', slotNumber: 2, teamName: 'Warbringers', tag: 'WRB', captain: 'saifzz0630B', verifiedCount: 4, totalMembers: 4, registeredAt: '20m ago' },
      { id: 'rt-cs-3', slotNumber: 3, teamName: 'Skyline Rush', tag: 'SKR', captain: 'BlazeOP', verifiedCount: 4, totalMembers: 4, registeredAt: '31m ago' },
    ],
    pointsTable: [
      { teamId: 'rt-cs-2', teamName: 'Warbringers', tag: 'WRB', matches: 1, wwcd: 1, placementPts: 4, killPts: 16, totalPts: 20 },
      { teamId: 'rt-cs-3', teamName: 'Skyline Rush', tag: 'SKR', matches: 1, wwcd: 1, placementPts: 4, killPts: 11, totalPts: 15 },
      { teamId: 'rt-cs-1', teamName: 'Howlers', tag: 'HWL', matches: 1, wwcd: 0, placementPts: 0, killPts: 3, totalPts: 3 },
    ],
  },
  {
    id: 't-ff-solo-48',
    title: 'Bermuda Solo 48 Survival Series',
    game: 'Free Fire MAX',
    format: 'Solo',
    mode: 'BR / Long Map',
    entryType: 'Free',
    prizePool: '₹12,000',
    filledSlots: 36,
    maxSlots: 48,
    slotUnit: 'players',
    startTime: now + 1 * hr + 12 * min,
    map: 'Bermuda',
    server: 'India',
    bannerImage: MEDIA_ASSETS.freeFireBanner,
    rules: [
      '48-player solo full-map lobby on Bermuda.',
      'Solo players must verify their Free Fire MAX numeric UID before taking a slot.',
      'Teaming in solo matches results in permanent account ban and point forfeiture.',
      'Scoring uses final placement (#1–#48) plus 1 pt per elimination and damage tie-breaker.',
    ],
    roomId: '6190442',
    roomPassword: 'SOLO',
    roomReleased: false,
    registeredTeams: [
      { id: 'rt-s48-1', slotNumber: 1, teamName: 'NxT DEVIL', tag: 'NXT', captain: 'NxT DEVIL', verifiedCount: 1, totalMembers: 1, registeredAt: '6m ago' },
      { id: 'rt-s48-2', slotNumber: 2, teamName: 'BlazeOneTap', tag: 'BLZ', captain: 'BlazeFF', verifiedCount: 1, totalMembers: 1, registeredAt: '11m ago' },
      { id: 'rt-s48-3', slotNumber: 3, teamName: 'KuroFF', tag: 'KUR', captain: 'KuroShot', verifiedCount: 1, totalMembers: 1, registeredAt: '18m ago' },
    ],
    pointsTable: [
      { teamId: 'rt-s48-1', teamName: 'NxT DEVIL', tag: 'NXT', matches: 1, wwcd: 1, placementPts: 12, killPts: 8, totalPts: 20 },
      { teamId: 'rt-s48-2', teamName: 'BlazeOneTap', tag: 'BLZ', matches: 1, wwcd: 0, placementPts: 9, killPts: 6, totalPts: 15 },
      { teamId: 'rt-s48-3', teamName: 'KuroFF', tag: 'KUR', matches: 1, wwcd: 0, placementPts: 7, killPts: 5, totalPts: 12 },
    ],
  },
  {
    id: 't-bgmi-solo-100',
    title: 'Erangel 100-Player Solo Royale',
    game: 'BGMI',
    format: 'Solo',
    mode: 'BR / Long Map',
    entryType: 'Sponsor-Funded',
    sponsor: 'HyperVolt Energy',
    prizePool: '₹30,000',
    filledSlots: 78,
    maxSlots: 100,
    slotUnit: 'players',
    startTime: now + 2 * hr + 5 * min,
    map: 'Erangel (Long Map)',
    server: 'Asia South',
    bannerImage: MEDIA_ASSETS.bgmiBanner,
    rules: [
      'Full 100-player classic Erangel solo lobby.',
      'Verified BGMI numeric UID required; no cross-account play.',
      'End-of-match screenshot with survival rank, finishes, and damage required for top 10.',
    ],
    roomId: '9031520',
    roomPassword: 'E100',
    roomReleased: false,
    registeredTeams: [
      { id: 'rt-b100-1', slotNumber: 1, teamName: 'VexorOP', tag: 'VXR', captain: 'VexorFPS', verifiedCount: 1, totalMembers: 1, registeredAt: '9m ago' },
      { id: 'rt-b100-2', slotNumber: 2, teamName: 'ZeroR', tag: 'ZRO', captain: 'ZeroRecoil', verifiedCount: 1, totalMembers: 1, registeredAt: '16m ago' },
    ],
    pointsTable: [
      { teamId: 'rt-b100-1', teamName: 'VexorOP', tag: 'VXR', matches: 1, wwcd: 1, placementPts: 15, killPts: 9, totalPts: 24 },
      { teamId: 'rt-b100-2', teamName: 'ZeroR', tag: 'ZRO', matches: 1, wwcd: 0, placementPts: 10, killPts: 7, totalPts: 17 },
    ],
  },
  {
    id: 't-ff-trio-01',
    title: 'Bermuda Trio Blitz (3v3v3)',
    game: 'Free Fire MAX',
    format: 'Trio',
    mode: 'BR / Long Map',
    entryType: 'Free',
    prizePool: '₹14,000',
    filledSlots: 14,
    maxSlots: 16,
    slotUnit: 'trios',
    startTime: now + 1 * hr + 48 * min,
    map: 'Bermuda',
    server: 'India',
    bannerImage: MEDIA_ASSETS.freeFireBanner,
    rules: [
      '3-player Trio format (16 trios = 48 players total on Bermuda).',
      'All 3 trio members must hold verified Free Fire MAX UIDs before slot lock.',
      'Submit end-of-match BR scoreboard displaying Rank, K, A, DMG, Revival, and Survival Time.',
    ],
    roomId: '6304912',
    roomPassword: 'TRI3',
    roomReleased: false,
    registeredTeams: [
      { id: 'rt-trio-1', slotNumber: 1, teamName: 'PG Boys', tag: 'PGB', captain: 'PG JASSI', verifiedCount: 3, totalMembers: 3, registeredAt: '15m ago' },
      { id: 'rt-trio-2', slotNumber: 2, teamName: 'Viper Elite', tag: 'VPR', captain: 'Ryder', verifiedCount: 3, totalMembers: 3, registeredAt: '27m ago' },
    ],
    pointsTable: [
      { teamId: 'rt-trio-1', teamName: 'PG Boys', tag: 'PGB', matches: 1, wwcd: 0, placementPts: 6, killPts: 4, totalPts: 10 },
      { teamId: 'rt-trio-2', teamName: 'Viper Elite', tag: 'VPR', matches: 1, wwcd: 1, placementPts: 12, killPts: 7, totalPts: 19 },
    ],
  },
  {
    id: 't-ff-duo-01',
    title: 'Free Fire MAX Bermuda Duo Showdown',
    game: 'Free Fire MAX',
    format: 'Duo',
    mode: 'BR / Long Map',
    entryType: 'Free',
    prizePool: '₹8,000',
    filledSlots: 19,
    maxSlots: 25,
    slotUnit: 'duos',
    startTime: now + 3 * hr + 15 * min,
    map: 'Bermuda',
    server: 'India',
    bannerImage: MEDIA_ASSETS.freeFireBanner,
    rules: [
      '25 duos (50 players) on classic Bermuda.',
      'Both duo players require verified Free Fire MAX UIDs.',
      'Placement plus kills and damage tie-breaker decide series winners.',
    ],
    roomId: '9912405',
    roomPassword: 'DUO8',
    roomReleased: false,
    registeredTeams: [
      { id: 'rt-d1', slotNumber: 1, teamName: 'NxT Duo', tag: 'NXT', captain: 'NxT DEVIL', verifiedCount: 2, totalMembers: 2, registeredAt: '22m ago' },
      { id: 'rt-d2', slotNumber: 2, teamName: 'Echo Twin', tag: 'ECT', captain: 'FlashIN', verifiedCount: 2, totalMembers: 2, registeredAt: '40m ago' },
    ],
    pointsTable: [
      { teamId: 'rt-d2', teamName: 'Echo Twin', tag: 'ECT', matches: 1, wwcd: 1, placementPts: 12, killPts: 10, totalPts: 22 },
      { teamId: 'rt-d1', teamName: 'NxT Duo', tag: 'NXT', matches: 1, wwcd: 0, placementPts: 2, killPts: 9, totalPts: 11 },
    ],
  },
  {
    id: 't-coc-01',
    title: 'TH16 Grand War Invitational',
    game: 'Clash of Clans',
    format: 'Squad',
    mode: 'Clan War',
    entryType: 'Sponsor-Funded',
    sponsor: 'GridGear Peripherals',
    prizePool: '₹35,000',
    filledSlots: 14,
    maxSlots: 16,
    slotUnit: 'clans',
    startTime: now + 3 * hr + 5 * min,
    map: 'Friendly War 5v5',
    server: 'Global',
    bannerImage: MEDIA_ASSETS.cocBanner,
    rules: [
      'Every participating village must be verified via #PlayerTag and In-Game API Token.',
      'Town Hall 16 only; Super Troops allowed with no ban restrictions.',
      '15-minute prep phase followed by 45-minute live attack window.',
      'Tie-breakers decided by total destruction percentage, then average attack time.',
    ],
    roomId: 'WAR-7741',
    roomPassword: 'TH16',
    roomReleased: false,
    registeredTeams: [
      { id: 'rt-21', slotNumber: 1, teamName: 'Vortex Legends', tag: 'VTL', captain: 'IronCitadel', verifiedCount: 4, totalMembers: 4, registeredAt: '1h ago' },
      { id: 'rt-22', slotNumber: 2, teamName: 'Emerald Siege', tag: 'EMS', captain: 'PekkaKing', verifiedCount: 4, totalMembers: 4, registeredAt: '2h ago' },
    ],
    pointsTable: [
      { teamId: 'rt-21', teamName: 'Vortex Legends', tag: 'VTL', matches: 3, wwcd: 3, placementPts: 45, killPts: 12, totalPts: 57 },
      { teamId: 'rt-22', teamName: 'Emerald Siege', tag: 'EMS', matches: 3, wwcd: 2, placementPts: 41, killPts: 10, totalPts: 51 },
    ],
  },
  {
    id: 't-bgmi-02',
    title: 'Midnight Tier-2 Scrims Lobby B',
    game: 'BGMI',
    format: 'Squad',
    mode: 'BR / Long Map',
    entryType: 'Unpaid/Scrims',
    prizePool: 'Practice Scrim',
    filledSlots: 21,
    maxSlots: 25,
    slotUnit: 'squads',
    startTime: now + 11 * min,
    map: 'Erangel / Sanhok',
    server: 'Asia South',
    bannerImage: MEDIA_ASSETS.bgmiBanner,
    rules: [
      'Daily high-intensity rotation practice lobby. Zero tolerance for stream sniping.',
      'Must occupy assigned slot number before T-minus 5 minutes.',
      'No teaming or intentional griefing during early drop phase.',
    ],
    roomId: '5190823',
    roomPassword: 'SCRIM',
    roomReleased: true,
    registeredTeams: [
      { id: 'rt-31', slotNumber: 1, teamName: 'Silent Strike', tag: 'SST', captain: 'Noctis', verifiedCount: 4, totalMembers: 4, registeredAt: '5m ago' },
      { id: 'rt-32', slotNumber: 2, teamName: 'Pulse Zero', tag: 'PZR', captain: 'Vayu', verifiedCount: 4, totalMembers: 4, registeredAt: '9m ago' },
      { id: 'rt-33', slotNumber: 3, teamName: 'Kodiak Nine', tag: 'KD9', captain: 'Stormy', verifiedCount: 4, totalMembers: 4, registeredAt: '14m ago' },
    ],
    pointsTable: [
      { teamId: 'rt-31', teamName: 'Silent Strike', tag: 'SST', matches: 1, wwcd: 1, placementPts: 10, killPts: 13, totalPts: 23 },
      { teamId: 'rt-32', teamName: 'Pulse Zero', tag: 'PZR', matches: 1, wwcd: 0, placementPts: 6, killPts: 9, totalPts: 15 },
    ],
  },
];

export const INITIAL_VERIFICATION_REQUESTS: VerificationRequest[] = [
  {
    id: 'vr-101',
    playerName: 'Rohan Kulkarni',
    handle: 'VexorFPS',
    game: 'Free Fire MAX',
    numericUid: '2847193055',
    ign: 'VexorFF',
    bioCode: 'FG-4419',
    submittedAt: '4m ago',
    method: 'Bio Code',
    status: 'Pending',
  },
  {
    id: 'vr-102',
    playerName: 'Meera Iyer',
    handle: 'ValkyrieM',
    game: 'BGMI',
    numericUid: '5392018472',
    ign: 'ValkyrieOP',
    bioCode: 'FG-9201',
    submittedAt: '11m ago',
    method: 'Screenshot',
    status: 'Pending',
    screenshotUrl: MEDIA_ASSETS.resultScreenshot,
  },
  {
    id: 'vr-103',
    playerName: 'Zaid Khan',
    handle: 'ReaperFF',
    game: 'Free Fire MAX',
    numericUid: '2619048371',
    ign: 'ReaperMAX',
    bioCode: 'FG-3175',
    submittedAt: '27m ago',
    method: 'Bio Code',
    status: 'Pending',
  },
];

export const INITIAL_RESULT_SUBMISSIONS: ResultSubmission[] = [
  {
    id: 'res-ff-cs-01',
    tournamentId: 't-ff-cs-01',
    tournamentTitle: 'Free Fire MAX CS 4v4 Nexterra Cup',
    game: 'Free Fire MAX',
    mode: 'CS (Clash Squad)',
    format: 'Squad',
    submittedBy: 'NxT DEVIL (Howlers vs Warbringers)',
    submittedAt: '3m ago',
    screenshotUrl: MEDIA_ASSETS.ffCsShot,
    matchLabel: 'CS-Ranked — Nexterra',
    placementLabel: 'DEFEAT (0 – 4)',
    csScore: {
      teamA: 'HOWLERS',
      roundsA: 0,
      teamB: 'WARBRINGERS',
      roundsB: 4,
    },
    playerStats: [
      { ign: 'NxT DEVIL', rating: 8.4, kills: 2, deaths: 4, assists: 0, damage: 1898, side: 'A' },
      { ign: 'aaaad143@@@@', rating: 3.8, kills: 1, deaths: 4, assists: 0, damage: 463, side: 'A' },
      { ign: 'FaieQzw0304B', rating: 3.5, kills: 0, deaths: 4, assists: 1, damage: 460, side: 'A' },
      { ign: 'Myst5I2x9JD', rating: 3.0, kills: 0, deaths: 4, assists: 0, damage: 22, side: 'A' },
      { ign: 'saifzz0630B', rating: 12.9, kills: 5, deaths: 1, assists: 6, damage: 2052, side: 'B' },
      { ign: 'Dart4o0W4', rating: 12.6, kills: 6, deaths: 1, assists: 1, damage: 2259, side: 'B' },
      { ign: '!!Rachit Ж', rating: 10.7, kills: 4, deaths: 1, assists: 3, damage: 1411, side: 'B' },
      { ign: 'Raunak', rating: 5.7, kills: 1, deaths: 1, assists: 3, damage: 667, side: 'B' },
    ],
    status: 'Pending Review',
    suggestedScores: [
      { teamId: 'rt-cs-2', teamName: 'Warbringers', tag: 'WRB', placementPts: 4, killPts: 16, wwcd: 1 },
      { teamId: 'rt-cs-1', teamName: 'Howlers', tag: 'HWL', placementPts: 0, killPts: 3, wwcd: 0 },
    ],
  },
  {
    id: 'res-ff-br-squad-01',
    tournamentId: 't-ff-trio-01',
    tournamentTitle: 'Bermuda Trio Blitz (3v3v3)',
    game: 'Free Fire MAX',
    mode: 'BR / Long Map',
    format: 'Squad',
    submittedBy: 'PG JASSI (Squad — Bermuda)',
    submittedAt: '9m ago',
    screenshotUrl: MEDIA_ASSETS.ffBrSquadShot,
    matchLabel: 'BR Squad — Bermuda',
    placementLabel: '#10 / 14',
    playerStats: [
      { ign: 'PG JASSI', rating: 6.7, kills: 1, assists: 1, damage: 926, revivals: 2, survivalTime: '04:32' },
      { ign: '?ROLEX AHIR', rating: 5.7, kills: 2, assists: 0, damage: 1013, revivals: 0, survivalTime: '02:22' },
      { ign: 'BrewerE017D', rating: 5.7, kills: 1, assists: 0, damage: 466, revivals: 2, survivalTime: '03:11' },
      { ign: 'NxT DEVIL', rating: 4.4, kills: 0, assists: 0, damage: 602, revivals: 0, survivalTime: '04:19' },
    ],
    status: 'Pending Review',
    suggestedScores: [
      { teamId: 'rt-trio-1', teamName: 'PG Boys', tag: 'PGB', placementPts: 1, killPts: 4, wwcd: 0 },
    ],
  },
  {
    id: 'res-ff-br-duo-01',
    tournamentId: 't-ff-duo-01',
    tournamentTitle: 'Free Fire MAX Bermuda Duo Showdown',
    game: 'Free Fire MAX',
    mode: 'BR / Long Map',
    format: 'Duo',
    submittedBy: 'NxT DEVIL (Duo — Bermuda)',
    submittedAt: '16m ago',
    screenshotUrl: MEDIA_ASSETS.ffBrDuoShot,
    matchLabel: 'BR Duo — Bermuda',
    placementLabel: '#13 / 25',
    playerStats: [
      { ign: 'NxT DEVIL', rating: 10.6, kills: 5, assists: 0, damage: 1557, revivals: 1, survivalTime: '03:36' },
      { ign: 'IMB ODEVIL', rating: 9.7, kills: 4, assists: 0, damage: 1355, revivals: 0, survivalTime: '03:52' },
    ],
    status: 'Pending Review',
    suggestedScores: [
      { teamId: 'rt-d1', teamName: 'NxT Duo', tag: 'NXT', placementPts: 1, killPts: 9, wwcd: 0 },
    ],
  },
];
