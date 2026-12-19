import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Plus, Users, X } from 'lucide-react';
import { getRequiredPlayersForFormat } from '../../data/mockData';
import type { Squad, Tournament } from '../../types/esports';

interface SquadRegistrationModalProps {
  tournament: Tournament | null;
  squads: Squad[];
  isAdmin?: boolean;
  masterBypass?: boolean;
  onClose: () => void;
  onConfirmRegistration: (tournamentId: string, squad: Squad) => Promise<void>;
  onVerifyMemberQuick: (squadId: string, memberId: string, game: Tournament['game']) => Promise<void>;
  onCreateQuickSquad: (name: string, tag: string, game: Tournament['game']) => Promise<Squad | null>;
}

export const SquadRegistrationModal: React.FC<SquadRegistrationModalProps> = ({
  tournament,
  squads,
  isAdmin = false,
  masterBypass = false,
  onClose,
  onConfirmRegistration,
  onVerifyMemberQuick,
  onCreateQuickSquad,
}) => {
  const canBypass = isAdmin || masterBypass;
  const [selectedSquadId, setSelectedSquadId] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTag, setNewTag] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [regError, setRegError] = useState('');

  const effectiveSquad = useMemo(() => {
    if (!tournament) return null;
    if (selectedSquadId) {
      return squads.find((s) => s.id === selectedSquadId) || squads[0] || null;
    }
    return squads.find((s) => s.primaryGame === tournament.game) || squads[0] || null;
  }, [squads, selectedSquadId, tournament]);

  if (!tournament) return null;

  const requiredCount = getRequiredPlayersForFormat(tournament.format);

  const activeMembers = effectiveSquad
    ? effectiveSquad.members.slice(0, requiredCount)
    : [];

  const checkMember = (member: Squad['members'][number]) => {
    const linked = member.linkedIds[tournament.game];
    if (!linked) return { ok: false, label: 'No UID linked', idValue: '' };
    if (!linked.verified) return { ok: false, label: 'Pending verification', idValue: linked.idValue };
    return { ok: true, label: 'Verified & Bound', idValue: linked.idValue };
  };

  const allVerified =
    activeMembers.length === requiredCount &&
    activeMembers.every((m) => checkMember(m).ok);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newTag.trim()) return;
    setRegError('');
    try {
      const created = await onCreateQuickSquad(
        newName.trim(),
        newTag.trim().toUpperCase().slice(0, 4),
        tournament.game
      );
      if (created) {
        setSelectedSquadId(created.id);
      }
      setNewName('');
      setNewTag('');
      setCreating(false);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Unable to create squad.');
    }
  };

  const handleConfirm = async () => {
    if (!effectiveSquad || (!allVerified && !canBypass)) return;
    setRegError('');
    setSubmitting(true);
    try {
      await onConfirmRegistration(tournament.id, effectiveSquad);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Unable to register squad.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-modal-title"
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#0e1522] border border-white/[0.1] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-cyan-300">
              {tournament.game} · {tournament.format} · Slot #{tournament.filledSlots + 1}
            </p>
            <h2 id="reg-modal-title" className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-100 leading-tight">
              Lock Your Slot
            </h2>
            <p className="mt-1 text-xs text-slate-400">{tournament.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close registration"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-300">Select Squad</span>
            <button
              type="button"
              onClick={() => setCreating((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{creating ? 'Cancel' : 'New Squad'}</span>
            </button>
          </div>

          {creating ? (
            <form onSubmit={handleCreate} className="rounded-xl bg-[#070b12] border border-white/[0.08] p-4 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <label className="col-span-2 block">
                  <span className="text-xs text-slate-400">Squad Name</span>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Shadow Strikers"
                    className="mt-1 w-full min-h-[42px] rounded-lg bg-[#0e1522] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-400">Tag</span>
                  <input
                    type="text"
                    maxLength={4}
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="SHD"
                    className="mt-1 w-full min-h-[42px] rounded-lg bg-[#0e1522] border border-white/[0.1] px-3 font-mono text-sm uppercase text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-lg bg-cyan-400 text-slate-950 text-xs font-semibold hover:bg-cyan-300 cursor-pointer"
              >
                Create & Select Squad
              </button>
            </form>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {squads.map((sq) => {
                const isSelected = effectiveSquad?.id === sq.id;
                return (
                  <button
                    key={sq.id}
                    type="button"
                    onClick={() => setSelectedSquadId(sq.id)}
                    className={`w-full min-h-[52px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-cyan-400/60 bg-cyan-400/10'
                        : 'border-white/[0.08] bg-[#070b12] hover:border-white/[0.16]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Users className={`w-4 h-4 shrink-0 ${isSelected ? 'text-cyan-300' : 'text-slate-400'}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-100 truncate">
                          {sq.name} <span className="font-mono text-xs text-slate-400">[{sq.tag}]</span>
                        </p>
                        <p className="text-xs text-slate-400">
                          {sq.primaryGame} · {sq.members.length}/4 members
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {effectiveSquad && (
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-300">
                {tournament.game} UID Verification Check ({requiredCount} required)
              </span>
            </div>

            <div className="divide-y divide-white/[0.06] rounded-xl bg-[#070b12] border border-white/[0.08]">
              {activeMembers.map((member) => {
                const status = checkMember(member);
                return (
                  <div
                    key={member.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {member.handle}{' '}
                        <span className="text-xs text-slate-400">· {member.role}</span>
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-400 truncate mt-0.5">
                        {status.idValue || 'No game ID connected'}
                      </p>
                    </div>
                    {status.ok ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onVerifyMemberQuick(effectiveSquad.id, member.id, tournament.game)
                        }
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg border border-amber-400/35 bg-amber-400/10 text-xs font-medium text-amber-300 hover:bg-amber-400/20 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Verify Now</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {!allVerified && (
              <p className="mt-3 text-xs text-amber-300/90 leading-relaxed">
                {canBypass
                  ? 'Master bypass enabled: you can confirm and lock this slot instantly without waiting for all roster UIDs.'
                  : `Every required roster slot needs a verified ${tournament.game} UID before you can lock this lobby slot. Use Verify Now above to simulate instant binding.`}
              </p>
            )}
          </div>
        )}

        {regError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            {regError}
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-xl border border-white/[0.12] text-sm font-medium text-slate-300 hover:text-slate-100 hover:bg-white/[0.05] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!effectiveSquad || (!allVerified && !canBypass) || submitting}
            onClick={handleConfirm}
            className="flex-1 min-h-[46px] rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Lock className="w-4 h-4" />
            <span>
              {submitting
                ? 'Locking Slot…'
                : canBypass && !allVerified
                ? 'Instant Approve & Lock Slot'
                : 'Confirm & Lock Slot'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
