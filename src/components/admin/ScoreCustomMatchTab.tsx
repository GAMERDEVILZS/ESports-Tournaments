import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Plus,
  ScanSearch,
  Trash2,
  X,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../../data/mockData';
import { authedFetch } from '../../lib/apiClient';
import { fetchUsedMatchIds } from '../../services/firestoreService';
import type { ExtractedMatchPayload, Tournament } from '../../types/esports';
import {
  getPlacementPoints,
  mergeExtractedScreenshots,
  type MergedExtractionResult,
  type ScoredTeamRow,
} from '../../utils/scoring';

interface QueuedImage {
  id: string;
  name: string;
  mimeType: string;
  base64Data: string;
  previewUrl: string;
}

interface ScoreCustomMatchTabProps {
  tournaments: Tournament[];
  masterBypass?: boolean;
  onPublishToLeaderboard: (
    tournamentId: string,
    matchId: string | null,
    rows: ScoredTeamRow[],
    isClashSquad: boolean
  ) => Promise<void>;
}

const MAX_IMAGES = 3;

function sortRows(rows: ScoredTeamRow[]): ScoredTeamRow[] {
  return [...rows].sort((a, b) => {
    if (b.totalPts !== a.totalPts) return b.totalPts - a.totalPts;
    if (b.killPts !== a.killPts) return b.killPts - a.killPts;
    return (a.rank ?? 999) - (b.rank ?? 999);
  });
}

async function fileToQueuedImage(file: File): Promise<QueuedImage> {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const mimeType = allowed.has(file.type) ? file.type : 'image/jpeg';

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });

  const commaIdx = dataUrl.indexOf(',');
  const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    mimeType,
    base64Data,
    previewUrl: dataUrl,
  };
}

export const ScoreCustomMatchTab: React.FC<ScoreCustomMatchTabProps> = ({
  tournaments,
  masterBypass = false,
  onPublishToLeaderboard,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>(
    tournaments.find((t) => t.game === 'Free Fire MAX')?.id || tournaments[0]?.id || ''
  );
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [merged, setMerged] = useState<MergedExtractionResult | null>(null);
  const [editableRows, setEditableRows] = useState<ScoredTeamRow[]>([]);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [publishedBanner, setPublishedBanner] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [usedMatchIds, setUsedMatchIds] = useState<string[]>([]);

  const tournament =
    tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0];
  const existingMatchIds = usedMatchIds;

  useEffect(() => {
    const tid = tournament?.id;
    if (!tid) {
      setUsedMatchIds([]);
      return;
    }
    let active = true;
    fetchUsedMatchIds(tid)
      .then((ids) => {
        if (active) setUsedMatchIds(ids);
      })
      .catch(() => {
        if (active) setUsedMatchIds([]);
      });
    return () => {
      active = false;
    };
  }, [tournament?.id]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setApiError(null);
    setPublishedBanner(null);

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setApiError(`You can upload up to ${MAX_IMAGES} screenshots per match.`);
      return;
    }

    const chosen = Array.from(fileList).slice(0, remaining);
    try {
      const converted = await Promise.all(chosen.map(fileToQueuedImage));
      setImages((prev) => [...prev, ...converted]);
      setMerged(null);
      setEditableRows([]);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to load image files.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLoadSample = async (url: string, label: string) => {
    if (images.length >= MAX_IMAGES) {
      setApiError(`Remove an image first (maximum ${MAX_IMAGES} screenshots per match).`);
      return;
    }
    setApiError(null);
    setPublishedBanner(null);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Could not load sample screenshot (${res.status}).`);
      const blob = await res.blob();
      const file = new File([blob], label, { type: blob.type || 'image/jpeg' });
      const queued = await fileToQueuedImage(file);
      setImages((prev) => [...prev, queued]);
      setMerged(null);
      setEditableRows([]);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to load sample screenshot.');
    }
  };

  const handleRemoveImage = (id: string) => {
    setImages((prev) => prev.filter((i) => i.id !== id));
    setMerged(null);
    setEditableRows([]);
    setApiError(null);
  };

  const handleAnalyze = async () => {
    if (images.length === 0) {
      setApiError('Upload 1 to 3 end-of-match screenshots first.');
      return;
    }
    setAnalyzing(true);
    setApiError(null);
    setPublishedBanner(null);

    try {
      const response = await authedFetch('/api/gemini/extract-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: images.map((img) => ({
            name: img.name,
            mimeType: img.mimeType,
            data: img.base64Data,
          })),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        results?: { fileName: string; extraction: ExtractedMatchPayload }[];
      };

      if (!response.ok || !data.results) {
        throw new Error(data.error || `Extraction failed (HTTP ${response.status}).`);
      }

      const combined = mergeExtractedScreenshots(data.results, existingMatchIds);
      setMerged(combined);
      setEditableRows(sortRows(combined.rows));
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Extraction request failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const isClashSquad = merged?.viewType === 'CLASH_SQUAD_4V4';

  const handleRowFieldChange = (
    rowId: string,
    patch: Partial<Pick<ScoredTeamRow, 'teamName' | 'tag' | 'rank' | 'killPts' | 'outcome' | 'roundScore'>>
  ) => {
    setEditableRows((prev) => {
      const updated = prev.map((row) => {
        if (row.id !== rowId) return row;
        const next: ScoredTeamRow = { ...row, ...patch };
        if (merged) {
          next.placementPts = getPlacementPoints(
            next.rank,
            merged.viewType,
            next.outcome
          );
          next.totalPts = next.placementPts + (isClashSquad ? 0 : Math.max(0, next.killPts));
        }
        return next;
      });
      return sortRows(updated);
    });
  };

  const handlePlayerEdit = (
    rowId: string,
    playerIdx: number,
    patch: Partial<{ ign: string; kills: number; damage: number | null }>
  ) => {
    setEditableRows((prev) => {
      const updated = prev.map((row) => {
        if (row.id !== rowId) return row;
        const nextPlayers = row.players.map((p, idx) =>
          idx === playerIdx ? { ...p, ...patch } : p
        );
        const sumKills = nextPlayers.reduce((s, p) => s + (Number(p.kills) || 0), 0);
        const killPts = isClashSquad ? 0 : sumKills;
        return {
          ...row,
          players: nextPlayers,
          killPts,
          totalPts: row.placementPts + killPts,
        };
      });
      return sortRows(updated);
    });
  };

  const handleAddBlankRow = () => {
    const nextRank =
      editableRows.reduce((max, r) => Math.max(max, r.rank ?? 0), 0) + 1;
    const newRow: ScoredTeamRow = {
      id: `manual-${Date.now()}`,
      teamName: isClashSquad ? 'New Squad' : `Rank #${nextRank} · Squad`,
      tag: `T${String(nextRank).padStart(2, '0')}`,
      rank: isClashSquad ? null : nextRank,
      outcome: isClashSquad ? 'DEFEAT' : null,
      roundScore: null,
      placementPts: merged
        ? getPlacementPoints(isClashSquad ? null : nextRank, merged.viewType, 'DEFEAT')
        : 0,
      killPts: 0,
      totalPts: 0,
      players: [],
      isPartial: false,
      sourceFile: 'Manual Entry',
    };
    setEditableRows((prev) => sortRows([...prev, newRow]));
  };

  const handleDeleteRow = (rowId: string) => {
    setEditableRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const hasWarnings = Boolean(merged) && merged!.rejectionReasons.length > 0;
  const canPublish = Boolean(merged) && editableRows.length > 0;

  const handlePublish = async () => {
    if (!canPublish || !merged || !tournament) return;
    setApiError(null);
    setPublishing(true);
    try {
      await onPublishToLeaderboard(
        tournament.id,
        merged.matchId,
        editableRows,
        isClashSquad
      );
      if (merged.matchId) {
        setUsedMatchIds((prev) =>
          prev.includes(merged.matchId!) ? prev : [...prev, merged.matchId!]
        );
      }
      setPublishedBanner(
        `Published ${editableRows.length} teams to "${tournament.title}"${
          merged.matchId ? ` (Match ID: ${merged.matchId} locked against duplicates)` : ''
        }.`
      );
      setImages([]);
      setMerged(null);
      setEditableRows([]);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to publish match results.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100">
              Score Custom Match
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Upload 1 to 3 Free Fire MAX or BGMI end-of-match screenshots (including 2-column Host Spectator top & scrolled bottom views) to extract, validate, and publish standings.
            </p>
          </div>

          <label className="block lg:min-w-[300px]">
            <span className="text-xs font-medium text-slate-300">Target Tournament</span>
            <select
              value={selectedTournamentId}
              onChange={(e) => {
                setSelectedTournamentId(e.target.value);
                setPublishedBanner(null);
              }}
              className="mt-1.5 w-full min-h-[44px] rounded-xl bg-[#070b12] border border-white/[0.12] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            >
              {tournaments.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0e1522]">
                  {t.game} — {t.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        {existingMatchIds.length > 0 && (
          <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
            <span>Already scored Match IDs:</span>
            {existingMatchIds.map((id) => (
              <span key={id} className="font-mono text-emerald-400">
                {id}
              </span>
            ))}
          </div>
        )}

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelected(e.dataTransfer.files);
          }}
          className="rounded-2xl border border-dashed border-white/[0.18] hover:border-cyan-400/50 bg-[#070b12] p-6 text-center transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => handleFilesSelected(e.target.files)}
          />
          <ImagePlus className="w-7 h-7 text-cyan-300 mx-auto" strokeWidth={1.6} />
          <p className="mt-2.5 text-sm font-medium text-slate-100">
            Drop 1–3 screenshots here or choose files
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Supports JPEG, PNG, or WebP · Host Full-Lobby (#1–#10 + scrolled #11–#12), Single Squad, or Clash Squad 4v4
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={images.length >= MAX_IMAGES}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
            >
              Choose Screenshots ({images.length}/{MAX_IMAGES})
            </button>

            <button
              type="button"
              disabled={images.length >= MAX_IMAGES}
              onClick={() =>
                handleLoadSample(MEDIA_ASSETS.ffHostLobbyShot, 'host_lobby_ranks_1_to_11.jpg')
              }
              className="min-h-[42px] px-3.5 rounded-xl border border-white/[0.12] bg-[#0e1522] hover:bg-[#182338] disabled:opacity-50 text-slate-200 text-xs font-medium cursor-pointer"
            >
              Load Sample Host Lobby
            </button>

            <button
              type="button"
              disabled={images.length >= MAX_IMAGES}
              onClick={() =>
                handleLoadSample(MEDIA_ASSETS.ffCsShot, 'cs_ranked_nexterra_sample.jpg')
              }
              className="min-h-[42px] px-3.5 rounded-xl border border-white/[0.12] bg-[#0e1522] hover:bg-[#182338] disabled:opacity-50 text-slate-200 text-xs font-medium cursor-pointer"
            >
              Load Sample CS-Ranked
            </button>
          </div>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {images.map((img, idx) => (
              <div
                key={img.id}
                className="relative rounded-xl border border-white/[0.1] bg-[#070b12] overflow-hidden"
              >
                <div className="aspect-[16/9] w-full bg-[#070b12]">
                  <img
                    src={img.previewUrl}
                    alt={`Screenshot ${idx + 1}: ${img.name}`}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-2 border-t border-white/[0.06]">
                  <span className="text-xs text-slate-300 truncate">
                    #{idx + 1} · {img.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(img.id)}
                    className="min-w-[30px] min-h-[30px] rounded-md text-slate-400 hover:text-rose-400 hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                    aria-label={`Remove ${img.name}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-400">
            BR Scoring: 1st=12, 2nd=9, 3rd=8, 4th=7, 5th=6, 6th=5, 7th=4, 8th=3, 9th=2, 10th=1 · +1 pt/kill · CS: 3 pts win, 0 loss
          </div>
          <button
            type="button"
            disabled={images.length === 0 || analyzing}
            onClick={handleAnalyze}
            className="min-h-[46px] px-5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing {images.length} Screenshot{images.length > 1 ? 's' : ''}...</span>
              </>
            ) : (
              <>
                <ScanSearch className="w-4 h-4" />
                <span>Analyze Screenshot{images.length > 1 ? 's' : ''}</span>
              </>
            )}
          </button>
        </div>

        {apiError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-4 flex items-start gap-3 text-sm text-rose-200"
          >
            <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{apiError}</span>
          </div>
        )}

        {publishedBanner && (
          <div
            role="status"
            className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 flex items-start gap-3 text-sm text-emerald-200"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <span>{publishedBanner}</span>
          </div>
        )}
      </section>

      {merged && (
        <section className="space-y-4">
          {merged.rejectionReasons.length > 0 && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-400/50 bg-rose-500/12 p-5 space-y-2"
            >
              <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm">
                <AlertOctagon className="w-5 h-5 shrink-0" />
                <span>Screenshot Rejected — Cannot Publish to Leaderboard</span>
              </div>
              <ul className="space-y-1 text-xs sm:text-sm text-rose-100 list-disc list-inside">
                {merged.rejectionReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 text-xs">
            <div>
              <p className="text-slate-400">Game</p>
              <p className="mt-1 text-sm font-semibold text-slate-100">{merged.game}</p>
            </div>
            <div>
              <p className="text-slate-400">Match Type</p>
              <p
                className={`mt-1 text-sm font-semibold ${
                  merged.matchType === 'CUSTOM' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {merged.matchType}
              </p>
            </div>
            <div>
              <p className="text-slate-400">View Type</p>
              <p className="mt-1 text-sm font-semibold text-cyan-300">{merged.viewType}</p>
            </div>
            <div>
              <p className="text-slate-400">Confidence</p>
              <p
                className={`mt-1 text-sm font-semibold capitalize ${
                  merged.confidence === 'high'
                    ? 'text-emerald-400'
                    : merged.confidence === 'medium'
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }`}
              >
                {merged.confidence}
              </p>
            </div>
            <div className="col-span-2 md:col-span-1">
              <p className="text-slate-400">Match ID</p>
              <p className="mt-1 font-mono text-xs text-slate-100 break-all">
                {merged.matchId || (merged.matchIdMismatch ? 'MISMATCH' : 'Not detected')}
              </p>
            </div>
          </div>

          {merged.flags.length > 0 && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Referee Flags & Warnings ({merged.flags.length})</span>
              </div>
              <ul className="space-y-1 text-xs text-amber-100/90 list-disc list-inside">
                {merged.flags.map((flag, i) => (
                  <li key={i}>{flag}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] overflow-hidden">
            <div className="p-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08]">
              <div>
                <h3 className="font-display text-2xl font-bold text-slate-100">
                  Editable Score Preview ({editableRows.length} teams)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Sorted by total points (tie-breaker: total eliminations). Adjust any value directly before publishing.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddBlankRow}
                className="min-h-[38px] px-3.5 rounded-lg border border-white/[0.12] bg-[#131c2e] hover:bg-[#182338] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-cyan-300" />
                <span>Add Row</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-slate-400">
                    <th className="py-3 px-4">Team / Label</th>
                    {isClashSquad ? (
                      <>
                        <th className="py-3 px-3">Outcome</th>
                        <th className="py-3 px-3">Score</th>
                      </>
                    ) : (
                      <th className="py-3 px-3 text-right">Rank</th>
                    )}
                    <th className="py-3 px-3 text-right">
                      {isClashSquad ? 'Match Pts' : 'Place Pts'}
                    </th>
                    {!isClashSquad && <th className="py-3 px-3 text-right">Kills</th>}
                    <th className="py-3 px-3 text-right">Total Pts</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {editableRows.map((row) => {
                    const isExpanded = expandedRowId === row.id;
                    return (
                      <React.Fragment key={row.id}>
                        <tr className={row.isPartial ? 'bg-amber-500/[0.05]' : ''}>
                          <td className="py-2.5 px-4">
                            <div className="flex flex-col gap-1 min-w-[180px]">
                              <input
                                type="text"
                                value={row.teamName}
                                onChange={(e) =>
                                  handleRowFieldChange(row.id, { teamName: e.target.value })
                                }
                                className="min-h-[34px] rounded-md bg-[#070b12] border border-white/[0.1] px-2.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-cyan-400"
                              />
                              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                                <span>{row.players.length} players</span>
                                {row.isPartial && (
                                  <span className="text-amber-300 font-medium">
                                    · PARTIAL_ROW
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {isClashSquad ? (
                            <>
                              <td className="py-2.5 px-3">
                                <select
                                  value={row.outcome || 'DEFEAT'}
                                  onChange={(e) =>
                                    handleRowFieldChange(row.id, {
                                      outcome: e.target.value as 'VICTORY' | 'DEFEAT',
                                    })
                                  }
                                  className="min-h-[34px] rounded-md bg-[#070b12] border border-white/[0.1] px-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                                >
                                  <option value="VICTORY" className="bg-[#0e1522]">VICTORY</option>
                                  <option value="DEFEAT" className="bg-[#0e1522]">DEFEAT</option>
                                </select>
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={row.roundScore || ''}
                                  onChange={(e) =>
                                    handleRowFieldChange(row.id, { roundScore: e.target.value })
                                  }
                                  placeholder="4-0"
                                  className="w-16 min-h-[34px] rounded-md bg-[#070b12] border border-white/[0.1] px-2 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                                />
                              </td>
                            </>
                          ) : (
                            <td className="py-2.5 px-3 text-right">
                              <input
                                type="number"
                                min={1}
                                value={row.rank ?? ''}
                                onChange={(e) =>
                                  handleRowFieldChange(row.id, {
                                    rank: e.target.value ? Number(e.target.value) : null,
                                  })
                                }
                                className="w-16 min-h-[34px] rounded-md bg-[#070b12] border border-white/[0.1] px-2 text-right font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                              />
                            </td>
                          )}

                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                            {row.placementPts}
                          </td>

                          {!isClashSquad && (
                            <td className="py-2.5 px-3 text-right">
                              <input
                                type="number"
                                min={0}
                                value={row.killPts}
                                onChange={(e) =>
                                  handleRowFieldChange(row.id, {
                                    killPts: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-16 min-h-[34px] rounded-md bg-[#070b12] border border-white/[0.1] px-2 text-right font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                              />
                            </td>
                          )}

                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sm font-semibold text-cyan-300">
                            {row.totalPts}
                          </td>

                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {row.players.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedRowId(isExpanded ? null : row.id)
                                  }
                                  className="min-w-[32px] min-h-[32px] rounded-md text-slate-400 hover:text-cyan-300 hover:bg-white/[0.06] inline-flex items-center justify-center cursor-pointer"
                                  aria-label="Toggle player breakdown"
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="w-4 h-4" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(row.id)}
                                className="min-w-[32px] min-h-[32px] rounded-md text-slate-500 hover:text-rose-400 hover:bg-white/[0.06] inline-flex items-center justify-center cursor-pointer"
                                aria-label="Remove team row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isExpanded && row.players.length > 0 && (
                          <tr className="bg-[#070b12]">
                            <td colSpan={isClashSquad ? 6 : 6} className="px-4 py-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                {row.players.map((p, pIdx) => (
                                  <div
                                    key={`${row.id}-p-${pIdx}`}
                                    className="rounded-lg border border-white/[0.08] bg-[#0e1522] p-2.5 flex flex-col gap-1.5"
                                  >
                                    <input
                                      type="text"
                                      value={p.ign}
                                      onChange={(e) =>
                                        handlePlayerEdit(row.id, pIdx, { ign: e.target.value })
                                      }
                                      className="min-h-[30px] rounded bg-[#070b12] border border-white/[0.08] px-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                                    />
                                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                                      <label className="flex items-center gap-1">
                                        <span>K:</span>
                                        <input
                                          type="number"
                                          min={0}
                                          value={p.kills}
                                          onChange={(e) =>
                                            handlePlayerEdit(row.id, pIdx, {
                                              kills: Math.max(0, Number(e.target.value) || 0),
                                            })
                                          }
                                          className="w-12 min-h-[26px] rounded bg-[#070b12] border border-white/[0.08] px-1.5 font-mono tabular-nums text-xs text-cyan-300"
                                        />
                                      </label>
                                      {p.damage !== null && (
                                        <span className="font-mono tabular-nums">
                                          DMG {p.damage}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-400">
                {!canPublish
                  ? 'Add at least one team row before publishing.'
                  : hasWarnings || masterBypass
                  ? masterBypass
                    ? 'Master Admin Bypass ON: scores publish instantly without waiting for ID or warning checks.'
                    : `Admin override enabled: ${merged!.rejectionReasons.length} warning(s) above — publishing will overwrite existing scores for this Match ID.`
                  : `Ready to publish ${editableRows.length} teams to ${tournament?.title}.`}
              </p>
              <button
                type="button"
                disabled={!canPublish || publishing}
                onClick={handlePublish}
                className={`min-h-[46px] px-6 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed ${
                  hasWarnings
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                }`}
              >
                {publishing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Publishing…</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {hasWarnings ? 'Override & Publish (Admin)' : 'Publish to Leaderboard'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
