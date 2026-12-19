import React, { useState } from 'react';
import { CheckCircle2, Clock, Plus, Trash2, UserPlus } from 'lucide-react';
import type { GameTitle, Squad, SquadMember } from '../../types/esports';

interface SquadsViewProps {
  isSignedIn: boolean;
  masterBypass?: boolean;
  onOpenAuth: () => void;
  squads: Squad[];
  onCreateSquad: (name: string, tag: string, game: GameTitle) => Promise<Squad | null>;
  onAddMember: (squadId: string, member: Omit<SquadMember, 'id'>) => Promise<void>;
  onRemoveMember: (squadId: string, memberId: string) => Promise<void>;
  onVerifyMember: (squadId: string, memberId: string, game: GameTitle) => Promise<void>;
  onApproveSquadMembers?: (squadId: string, game: GameTitle) => Promise<void>;
}

const GAMES: GameTitle[] = ['BGMI', 'Free Fire MAX', 'Clash of Clans'];
const ROLES: SquadMember['role'][] = ['IGL', 'Fragger', 'Support', 'Sniper'];

export const SquadsView: React.FC<SquadsViewProps> = ({
  isSignedIn,
  masterBypass = false,
  onOpenAuth,
  squads,
  onCreateSquad,
  onAddMember,
  onRemoveMember,
  onVerifyMember,
  onApproveSquadMembers,
}) => {
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [primaryGame, setPrimaryGame] = useState<GameTitle>('BGMI');

  const [addingToSquadId, setAddingToSquadId] = useState<string | null>(null);
  const [memberHandle, setMemberHandle] = useState('');
  const [memberUid, setMemberUid] = useState('');
  const [memberRole, setMemberRole] = useState<SquadMember['role']>('Fragger');

  const handleCreateSquad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenAuth();
      return;
    }
    if (!name.trim() || !tag.trim()) return;
    await onCreateSquad(name.trim(), tag.trim().toUpperCase().slice(0, 4), primaryGame);
    setName('');
    setTag('');
  };

  const handleAddMemberSubmit = (e: React.FormEvent, squad: Squad) => {
    e.preventDefault();
    if (!memberHandle.trim() || !memberUid.trim()) return;
    onAddMember(squad.id, {
      name: memberHandle.trim(),
      handle: memberHandle.trim(),
      role: memberRole,
      linkedIds: {
        [squad.primaryGame]: {
          idValue: memberUid.trim(),
          ign: memberHandle.trim(),
          verified: masterBypass,
        },
      },
    });
    setMemberHandle('');
    setMemberUid('');
    setAddingToSquadId(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-100">
          Squads & Rosters
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage up to 4 players per roster and confirm every game ID before entering a lobby.
        </p>
      </div>

      <form
        onSubmit={handleCreateSquad}
        className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 sm:p-6"
      >
        <h2 className="font-display text-xl font-bold text-slate-100 mb-4">
          Create New Squad
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-4 block">
            <span className="text-xs font-medium text-slate-300">Squad Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Phantom Vanguard"
              className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="sm:col-span-2 block">
            <span className="text-xs font-medium text-slate-300">Tag</span>
            <input
              type="text"
              maxLength={4}
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="PHV"
              className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono uppercase text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="sm:col-span-3 block">
            <span className="text-xs font-medium text-slate-300">Primary Game</span>
            <select
              value={primaryGame}
              onChange={(e) => setPrimaryGame(e.target.value as GameTitle)}
              className="mt-1.5 w-full min-h-[44px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            >
              {GAMES.map((g) => (
                <option key={g} value={g} className="bg-[#0e1522]">
                  {g}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Squad</span>
            </button>
          </div>
        </div>
      </form>

      {!isSignedIn ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-8 text-center space-y-3">
          <p className="text-sm text-slate-300">Sign in with Google to save and sync your squads.</p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="min-h-[42px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-sm font-semibold cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      ) : squads.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-8 text-center text-sm text-slate-400">
          No squads yet. Create your first squad above to register for Solo, Duo, Trio, or Squad events.
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {squads.map((squad) => {
          const verifiedCount = squad.members.filter(
            (m) => m.linkedIds[squad.primaryGame]?.verified
          ).length;

          return (
            <section
              key={squad.id}
              className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-6 flex flex-col"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-cyan-300">
                    {squad.primaryGame} · {squad.members.length}/4 players
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-slate-100">
                    {squad.name}{' '}
                    <span className="font-mono text-sm font-medium text-slate-400">
                      [{squad.tag}]
                    </span>
                  </h3>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                    {verifiedCount}/{squad.members.length} verified
                  </span>
                  {masterBypass && verifiedCount < squad.members.length && onApproveSquadMembers && (
                    <button
                      type="button"
                      onClick={() => onApproveSquadMembers(squad.id, squad.primaryGame)}
                      className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                    >
                      Approve All (Bypass)
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5 divide-y divide-white/[0.06] border-t border-white/[0.06]">
                {squad.members.map((member) => {
                  const link = member.linkedIds[squad.primaryGame];
                  return (
                    <div
                      key={member.id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-100 truncate">
                          {member.handle}{' '}
                          <span className="text-xs font-normal text-slate-400">
                            · {member.role}
                          </span>
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-400 truncate mt-0.5">
                          {link ? `${link.idValue} (${link.ign})` : 'No ID linked'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {link?.verified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onVerifyMember(squad.id, member.id, squad.primaryGame)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-amber-400/35 bg-amber-400/10 text-xs font-medium text-amber-300 hover:bg-amber-400/20 cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                        )}
                        {squad.members.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onRemoveMember(squad.id, member.id)}
                            className="min-w-[34px] min-h-[34px] rounded-lg text-slate-500 hover:text-rose-400 hover:bg-white/[0.05] flex items-center justify-center cursor-pointer"
                            aria-label={`Remove ${member.handle}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {squad.members.length < 4 && (
                <div className="mt-4 pt-3 border-t border-white/[0.06]">
                  {addingToSquadId === squad.id ? (
                    <form
                      onSubmit={(e) => handleAddMemberSubmit(e, squad)}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={memberHandle}
                          onChange={(e) => setMemberHandle(e.target.value)}
                          placeholder="Player handle"
                          className="min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                        />
                        <input
                          type="text"
                          value={memberUid}
                          onChange={(e) => setMemberUid(e.target.value)}
                          placeholder={squad.primaryGame === 'Clash of Clans' ? '#TAG' : 'Numeric UID'}
                          className="min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                        />
                        <select
                          value={memberRole}
                          onChange={(e) => setMemberRole(e.target.value as SquadMember['role'])}
                          className="min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r} className="bg-[#0e1522]">
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="min-h-[38px] px-4 rounded-lg bg-cyan-400 text-slate-950 text-xs font-semibold hover:bg-cyan-300 cursor-pointer"
                        >
                          Add Player
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingToSquadId(null)}
                          className="min-h-[38px] px-3 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingToSquadId(squad.id)}
                      className="min-h-[40px] px-3.5 rounded-lg border border-white/[0.1] bg-[#131c2e] hover:bg-[#182338] text-xs font-medium text-slate-200 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Add Teammate ({4 - squad.members.length} open)</span>
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
