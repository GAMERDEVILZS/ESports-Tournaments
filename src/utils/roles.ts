import type { UserRole } from '../types/esports';

export interface RoleMeta {
  id: UserRole;
  label: string;
  description: string;
  textClass: string;
  surfaceClass: string;
  borderClass: string;
  dotClass: string;
  activeButtonClass: string;
}

export const ROLE_META: Record<UserRole, RoleMeta> = {
  admin: {
    id: 'admin',
    label: 'Admin',
    description: 'Full access, bypass & overwrite everywhere, role assignment, and global settings.',
    textClass: 'text-amber-300',
    surfaceClass: 'bg-amber-400/15',
    borderClass: 'border-amber-400/45',
    dotClass: 'bg-amber-400',
    activeButtonClass: 'bg-amber-400 text-slate-950 border-amber-300',
  },
  organizer: {
    id: 'organizer',
    label: 'Organizer',
    description: 'Create and edit tournaments, rules, posts, release room keys, score matches, and use Smart Check.',
    textClass: 'text-violet-300',
    surfaceClass: 'bg-violet-500/15',
    borderClass: 'border-violet-400/45',
    dotClass: 'bg-violet-400',
    activeButtonClass: 'bg-violet-500 text-white border-violet-400',
  },
  guard: {
    id: 'guard',
    label: 'Guard',
    description: 'Review pending player UID requests, approve or reject verifications, and run Smart Check integrity reviews.',
    textClass: 'text-emerald-300',
    surfaceClass: 'bg-emerald-500/15',
    borderClass: 'border-emerald-400/45',
    dotClass: 'bg-emerald-400',
    activeButtonClass: 'bg-emerald-400 text-slate-950 border-emerald-300',
  },
  player: {
    id: 'player',
    label: 'Player',
    description: 'Link verified game IDs with bio code proof, build squads, join open tournaments, and view lobby standings.',
    textClass: 'text-cyan-300',
    surfaceClass: 'bg-cyan-400/10',
    borderClass: 'border-cyan-400/30',
    dotClass: 'bg-cyan-400',
    activeButtonClass: 'bg-cyan-400 text-slate-950 border-cyan-300',
  },
};

export const ALL_ROLES: UserRole[] = ['player', 'guard', 'organizer', 'admin'];

export function normalizeRole(raw: unknown): UserRole {
  if (raw === 'admin' || raw === 'organizer' || raw === 'guard' || raw === 'player') {
    return raw;
  }
  return 'player';
}

export function getRoleMeta(role?: UserRole): RoleMeta {
  return ROLE_META[role || 'player'];
}

export function isStaffRole(role?: UserRole): boolean {
  return role === 'admin' || role === 'organizer' || role === 'guard';
}

export function canManageEvents(role?: UserRole): boolean {
  return role === 'admin' || role === 'organizer';
}

export function canVerifyUids(role?: UserRole): boolean {
  return role === 'admin' || role === 'guard';
}
