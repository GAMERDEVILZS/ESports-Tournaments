import React, { useEffect, useState } from 'react';
import {
  FileText,
  Loader2,
  Pencil,
  Pin,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Announcement,
  AnnouncementCategory,
  Tournament,
} from '../../types/esports';
import { getRoleMeta } from '../../utils/roles';

interface PostsAndRulesTabProps {
  isFullAdmin: boolean;
  currentUserId: string;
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
}

const CATEGORY_OPTIONS: { value: AnnouncementCategory; label: string; badge: string }[] = [
  { value: 'update', label: 'Update', badge: 'text-cyan-300 bg-cyan-400/10 border-cyan-400/35' },
  { value: 'rule', label: 'Rule Change', badge: 'text-violet-300 bg-violet-500/15 border-violet-400/35' },
  { value: 'event', label: 'Event Notice', badge: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/35' },
  { value: 'alert', label: 'Alert', badge: 'text-amber-300 bg-amber-400/15 border-amber-400/40' },
];

export const PostsAndRulesTab: React.FC<PostsAndRulesTabProps> = ({
  isFullAdmin,
  currentUserId,
  tournaments,
  announcements,
  onCreateAnnouncement,
  onUpdateAnnouncement,
  onDeleteAnnouncement,
  onUpdateTournament,
  onDeleteTournament,
}) => {
  // Announcements state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postCategory, setPostCategory] = useState<AnnouncementCategory>('update');
  const [postPinned, setPostPinned] = useState(false);
  const [postSaving, setPostSaving] = useState(false);
  const [postFeedback, setPostFeedback] = useState('');
  const [postError, setPostError] = useState('');
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);

  // Tournament edit & rules state
  const [selectedTournamentId, setSelectedTournamentId] = useState(tournaments[0]?.id || '');
  const selectedTournament =
    tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0] || null;

  const [editTitle, setEditTitle] = useState(selectedTournament?.title || '');
  const [editPrizePool, setEditPrizePool] = useState(selectedTournament?.prizePool || '');
  const [editMap, setEditMap] = useState(selectedTournament?.map || '');
  const [editServer, setEditServer] = useState(selectedTournament?.server || '');
  const [editMaxSlots, setEditMaxSlots] = useState(selectedTournament?.maxSlots || 48);
  const [editStatus, setEditStatus] = useState<'open' | 'live' | 'completed'>(
    selectedTournament?.status || 'open'
  );
  const [editRulesText, setEditRulesText] = useState(
    (selectedTournament?.rules || []).join('\n')
  );
  const [tourneySaving, setTourneySaving] = useState(false);
  const [tourneyFeedback, setTourneyFeedback] = useState('');
  const [tourneyError, setTourneyError] = useState('');
  const [confirmDeleteTourney, setConfirmDeleteTourney] = useState(false);

  const loadTournamentIntoForm = (t: Tournament | null) => {
    setSelectedTournamentId(t?.id || '');
    setEditTitle(t?.title || '');
    setEditPrizePool(t?.prizePool || '');
    setEditMap(t?.map || '');
    setEditServer(t?.server || '');
    setEditMaxSlots(t?.maxSlots || 48);
    setEditStatus(t?.status || 'open');
    setEditRulesText((t?.rules || []).join('\n'));
    setConfirmDeleteTourney(false);
    setTourneyFeedback('');
    setTourneyError('');
  };

  // Sync form automatically if tournaments load after mount or selected event is deleted
  const activeTourneyId = selectedTournament?.id || '';
  useEffect(() => {
    if (!selectedTournament) {
      setSelectedTournamentId('');
      setEditTitle('');
      setEditPrizePool('');
      setEditMap('');
      setEditServer('');
      setEditMaxSlots(48);
      setEditStatus('open');
      setEditRulesText('');
      return;
    }
    setSelectedTournamentId(selectedTournament.id);
    setEditTitle(selectedTournament.title);
    setEditPrizePool(selectedTournament.prizePool);
    setEditMap(selectedTournament.map);
    setEditServer(selectedTournament.server);
    setEditMaxSlots(selectedTournament.maxSlots);
    setEditStatus(selectedTournament.status || 'open');
    setEditRulesText((selectedTournament.rules || []).join('\n'));
  }, [activeTourneyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetPostForm = () => {
    setEditingPostId(null);
    setPostTitle('');
    setPostBody('');
    setPostCategory('update');
    setPostPinned(false);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (postTitle.trim().length < 3 || !postBody.trim()) {
      setPostError('Enter a post title (min 3 characters) and body message.');
      return;
    }
    setPostError('');
    setPostFeedback('');
    setPostSaving(true);
    try {
      if (editingPostId) {
        await onUpdateAnnouncement(editingPostId, {
          title: postTitle.trim(),
          body: postBody.trim(),
          category: postCategory,
          pinned: postPinned,
        });
        setPostFeedback('Post updated.');
      } else {
        await onCreateAnnouncement({
          title: postTitle.trim(),
          body: postBody.trim(),
          category: postCategory,
          pinned: postPinned,
        });
        setPostFeedback('Official post published for verified members.');
      }
      resetPostForm();
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Unable to save post.');
    } finally {
      setPostSaving(false);
    }
  };

  const handleSaveTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournament) return;
    if (editTitle.trim().length < 3) {
      setTourneyError('Tournament title must be at least 3 characters.');
      return;
    }
    setTourneyError('');
    setTourneyFeedback('');
    setTourneySaving(true);
    try {
      const rulesArray = editRulesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      if (rulesArray.length > 20) {
        setTourneyError('Maximum 20 rules allowed per tournament.');
        return;
      }
      const minAllowedSlots = Math.max(2, selectedTournament.filledSlots || 0);
      const clampedSlots = Math.min(500, Math.max(minAllowedSlots, Number(editMaxSlots) || minAllowedSlots));
      await onUpdateTournament(selectedTournament.id, {
        title: editTitle.trim(),
        prizePool: editPrizePool.trim().slice(0, 48) || 'Practice Scrim',
        map: editMap.trim().slice(0, 80) || 'Bermuda',
        server: editServer.trim().slice(0, 48) || 'India',
        maxSlots: clampedSlots,
        status: editStatus,
        rules: rulesArray,
      });
      setEditMaxSlots(clampedSlots);
      setTourneyFeedback('Tournament details and rules updated.');
    } catch (err) {
      setTourneyError(err instanceof Error ? err.message : 'Unable to update tournament.');
    } finally {
      setTourneySaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Official Posts & Announcements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSavePost}
          className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 sm:p-6 space-y-4 h-fit"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                {editingPostId ? 'Edit Post' : 'Publish Official Post'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Announcements are visible only to signed-in verified members on the Events feed.
              </p>
            </div>
            {editingPostId && (
              <button
                type="button"
                onClick={resetPostForm}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Cancel edit"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Title</span>
            <input
              type="text"
              maxLength={140}
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Updated Scrim Rules & Reporting Window"
              className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Category</span>
              <select
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value as AnnouncementCategory)}
                className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#0e1522]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end">
              <label className="w-full min-h-[42px] px-3 rounded-lg bg-[#070b12] border border-white/[0.1] flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <Pin className="w-3.5 h-3.5 text-amber-300" />
                  <span>Pin to top</span>
                </span>
                <input
                  type="checkbox"
                  checked={postPinned}
                  onChange={(e) => setPostPinned(e.target.checked)}
                  className="accent-amber-400 w-4 h-4 cursor-pointer"
                />
              </label>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Post Body</span>
            <textarea
              rows={4}
              maxLength={2000}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="Write official rule updates, lobby reminders, or schedule changes…"
              className="w-full rounded-lg bg-[#070b12] border border-white/[0.1] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 resize-none"
            />
          </label>

          {postError && <p role="alert" className="text-xs text-rose-400">{postError}</p>}
          {postFeedback && <p className="text-xs text-emerald-300">{postFeedback}</p>}

          <button
            type="submit"
            disabled={postSaving}
            className="w-full min-h-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {postSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : editingPostId ? (
              <Save className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{editingPostId ? 'Save Changes' : 'Publish Post'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyan-400" />
              <span>Published Posts ({announcements.length})</span>
            </h3>
          </div>

          {announcements.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No posts yet. Publish your first official update or rule announcement.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {announcements.map((post) => {
                const catMeta =
                  CATEGORY_OPTIONS.find((c) => c.value === post.category) || CATEGORY_OPTIONS[0];
                const authorMeta = getRoleMeta(post.authorRole);
                return (
                  <article key={post.id} className="py-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {post.pinned && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 bg-amber-400/15 border border-amber-400/35 px-2 py-0.5 rounded">
                            <Pin className="w-3 h-3" />
                            <span>Pinned</span>
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${catMeta.badge}`}
                        >
                          {catMeta.label}
                        </span>
                        <span className={`text-[11px] font-medium ${authorMeta.textClass}`}>
                          {post.authorName} · {authorMeta.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPostId(post.id);
                            setPostTitle(post.title);
                            setPostBody(post.body);
                            setPostCategory(post.category);
                            setPostPinned(post.pinned);
                            setPostError('');
                            setPostFeedback('');
                          }}
                          className="min-h-[30px] px-2.5 rounded-lg border border-white/[0.1] bg-[#070b12] hover:border-cyan-400/45 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>

                        {(isFullAdmin || post.authorId === currentUserId) && (
                          confirmDeletePostId === post.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  setPostError('');
                                  setPostFeedback('');
                                  try {
                                    await onDeleteAnnouncement(post.id);
                                    setConfirmDeletePostId(null);
                                    setPostFeedback('Post deleted.');
                                  } catch (err) {
                                    setPostError(err instanceof Error ? err.message : 'Unable to delete post.');
                                  }
                                }}
                                className="min-h-[30px] px-2.5 rounded-lg bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePostId(null)}
                                className="min-h-[30px] px-2 rounded-lg border border-white/[0.1] text-xs text-slate-300 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePostId(post.id)}
                              className="min-h-[30px] px-2.5 rounded-lg border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <h4 className="text-sm font-semibold text-slate-100">{post.title}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                      {post.body}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Edit Tournament & Rules */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100">
              Edit Tournament &amp; Rules
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Modify event status, prize pool, slots, map, server, and custom rule lines (one rule per line).
            </p>
          </div>

          {tournaments.length > 0 && (
            <select
              value={selectedTournament?.id || ''}
              onChange={(e) => {
                const found = tournaments.find((t) => t.id === e.target.value) || null;
                loadTournamentIntoForm(found);
              }}
              className="min-h-[42px] sm:min-w-[280px] rounded-xl bg-[#070b12] border border-white/[0.12] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            >
              {tournaments.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0e1522]">
                  {t.game} — {t.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {!selectedTournament ? (
          <p className="text-sm text-slate-400 py-6">No tournaments available to edit.</p>
        ) : (
          <form onSubmit={handleSaveTournament} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="sm:col-span-2 block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Tournament Title</span>
                <input
                  type="text"
                  maxLength={120}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Status</span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as 'open' | 'live' | 'completed')}
                  className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                >
                  <option value="open" className="bg-[#0e1522]">Open</option>
                  <option value="live" className="bg-[#0e1522]">Live</option>
                  <option value="completed" className="bg-[#0e1522]">Completed</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Prize Pool</span>
                <input
                  type="text"
                  maxLength={48}
                  value={editPrizePool}
                  onChange={(e) => setEditPrizePool(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Map</span>
                <input
                  type="text"
                  maxLength={80}
                  value={editMap}
                  onChange={(e) => setEditMap(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Server &amp; Max Slots</span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={48}
                    value={editServer}
                    onChange={(e) => setEditServer(e.target.value)}
                    placeholder="India"
                    className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                  <input
                    type="number"
                    min={Math.max(2, selectedTournament.filledSlots || 0)}
                    max={500}
                    value={editMaxSlots}
                    onChange={(e) => setEditMaxSlots(Number(e.target.value))}
                    className="w-full min-h-[42px] rounded-lg bg-[#070b12] border border-white/[0.1] px-3 font-mono text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </label>

              <label className="sm:col-span-2 lg:col-span-3 block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Tournament Rules (one rule per line, max 20)
                </span>
                <textarea
                  rows={5}
                  value={editRulesText}
                  onChange={(e) => setEditRulesText(e.target.value)}
                  className="w-full rounded-lg bg-[#070b12] border border-white/[0.1] p-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>
            </div>

            {tourneyError && <p role="alert" className="text-xs text-rose-400">{tourneyError}</p>}
            {tourneyFeedback && <p className="text-xs text-emerald-300">{tourneyFeedback}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={tourneySaving}
                className="min-h-[44px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                {tourneySaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Tournament &amp; Rules</span>
              </button>

              {isFullAdmin && (
                <div>
                  {confirmDeleteTourney ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setTourneyError('');
                          setTourneyFeedback('');
                          try {
                            await onDeleteTournament(selectedTournament.id);
                            setConfirmDeleteTourney(false);
                            const next = tournaments.find((t) => t.id !== selectedTournament.id) || null;
                            loadTournamentIntoForm(next);
                          } catch (err) {
                            setTourneyError(err instanceof Error ? err.message : 'Unable to delete tournament.');
                          }
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer"
                      >
                        Confirm Delete Event
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTourney(false)}
                        className="min-h-[40px] px-3 rounded-xl border border-white/[0.12] text-xs text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTourney(true)}
                      className="min-h-[40px] px-4 rounded-xl border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Tournament (Admin)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
