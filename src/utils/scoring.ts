import type { ExtractedMatchPayload, ExtractedTeam, MatchViewType } from '../types/esports';

export const BR_PLACEMENT_POINTS: Record<number, number> = {
  1: 12,
  2: 9,
  3: 8,
  4: 7,
  5: 6,
  6: 5,
  7: 4,
  8: 3,
  9: 2,
  10: 1,
};

export function getPlacementPoints(rank: number | null, viewType: MatchViewType, outcome: 'VICTORY' | 'DEFEAT' | null): number {
  if (viewType === 'CLASH_SQUAD_4V4') {
    return outcome === 'VICTORY' ? 3 : 0;
  }
  if (rank === null || rank < 1) return 0;
  return BR_PLACEMENT_POINTS[rank] ?? 0;
}

export interface ScoredTeamRow {
  id: string;
  teamName: string;
  tag: string;
  rank: number | null;
  outcome: 'VICTORY' | 'DEFEAT' | null;
  roundScore: string | null;
  placementPts: number;
  killPts: number;
  totalPts: number;
  players: { ign: string; kills: number; damage: number | null }[];
  isPartial: boolean;
  sourceFile: string;
}

export interface MergedExtractionResult {
  game: ExtractedMatchPayload['game'];
  matchType: ExtractedMatchPayload['match_type'];
  viewType: ExtractedMatchPayload['view_type'];
  map: string | null;
  matchId: string | null;
  matchIdsByFile: { fileName: string; matchId: string | null }[];
  matchIdMismatch: boolean;
  confidence: ExtractedMatchPayload['confidence'];
  flags: string[];
  hasRankedRejection: boolean;
  rejectionReasons: string[];
  rows: ScoredTeamRow[];
}

function deriveTeamName(team: ExtractedTeam, index: number): { name: string; tag: string } {
  const firstIgn = team.players[0]?.ign?.trim();
  if (firstIgn) {
    const cleanAlpha = firstIgn.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const prefix = cleanAlpha.slice(0, 3) || `T${index + 1}`;
    const label = team.rank ? `Rank #${team.rank} · ${firstIgn}` : firstIgn;
    return { name: label, tag: prefix };
  }
  const fallbackRank = team.rank ?? index + 1;
  return { name: `Squad #${fallbackRank}`, tag: `S${String(fallbackRank).padStart(2, '0')}` };
}

function isRankFlaggedPartial(rank: number | null, flags: string[]): boolean {
  if (rank === null) return false;
  return flags.some((flag) => {
    const upper = flag.toUpperCase();
    return upper.includes('PARTIAL_ROW') && (upper.includes(`#${rank}`) || upper.includes(`RANK ${rank}`));
  });
}

function hasNotCustomFlag(flags: string[]): boolean {
  return flags.some((f) => {
    const u = f.toUpperCase();
    return (
      u.includes('NOT_CUSTOM_ROOM') ||
      u.includes('RANKED') ||
      u.includes('RANK-PROTECTION') ||
      u.includes('RANK PROTECTION') ||
      u.includes('STAR PROTECTION')
    );
  });
}

export function mergeExtractedScreenshots(
  items: { fileName: string; extraction: ExtractedMatchPayload }[],
  existingMatchIds: string[] = []
): MergedExtractionResult {
  const primary = items[0].extraction;
  const allFlags: string[] = [];
  const matchIdsByFile = items.map((item) => ({
    fileName: item.fileName,
    matchId: item.extraction.match_id ? item.extraction.match_id.trim() : null,
  }));

  const normalizedIds = Array.from(
    new Set(
      matchIdsByFile
        .map((m) => m.matchId?.toUpperCase())
        .filter((id): id is string => Boolean(id))
    )
  );
  const matchIdMismatch = normalizedIds.length > 1;
  const resolvedMatchId =
    normalizedIds.length === 1
      ? matchIdsByFile.find((m) => m.matchId)?.matchId || null
      : null;

  let lowestConfidence: ExtractedMatchPayload['confidence'] = 'high';
  const confidenceScore = { high: 3, medium: 2, low: 1 };

  let hasRanked = false;
  for (const item of items) {
    const ext = item.extraction;
    if (confidenceScore[ext.confidence] < confidenceScore[lowestConfidence]) {
      lowestConfidence = ext.confidence;
    }
    if (ext.match_type !== 'CUSTOM' || hasNotCustomFlag(ext.flags)) {
      hasRanked = true;
    }
    for (const flag of ext.flags) {
      const tagged = items.length > 1 ? `[${item.fileName}] ${flag}` : flag;
      if (!allFlags.includes(tagged)) allFlags.push(tagged);
    }
  }

  // Merge teams by rank (deduplicating overlapping ranks, preferring complete rows with more players)
  const mergedMap = new Map<string, ScoredTeamRow>();
  let fallbackCounter = 0;

  for (const item of items) {
    const ext = item.extraction;
    for (const team of ext.teams) {
      const isCs = ext.view_type === 'CLASH_SQUAD_4V4';
      const partial =
        isRankFlaggedPartial(team.rank, ext.flags) ||
        (ext.view_type === 'HOST_FULL_LOBBY' && team.players.length > 0 && team.players.length < 3);

      const dedupeKey = isCs
        ? `cs-${team.outcome || 'TEAM'}-${team.players[0]?.ign || fallbackCounter++}`
        : team.rank !== null
        ? `rank-${team.rank}`
        : `norank-${fallbackCounter++}`;

      const killsFromPlayers = team.players.reduce((s, p) => s + (Number(p.kills) || 0), 0);
      const teamKills = Math.max(Number(team.team_total_kills) || 0, killsFromPlayers);
      const placementPts = getPlacementPoints(team.rank, ext.view_type, team.outcome);
      const killPts = isCs ? 0 : teamKills;
      const derived = deriveTeamName(team, mergedMap.size);

      const candidate: ScoredTeamRow = {
        id: `ext-${dedupeKey}-${mergedMap.size}`,
        teamName: derived.name,
        tag: derived.tag,
        rank: team.rank,
        outcome: team.outcome,
        roundScore: team.round_score,
        placementPts,
        killPts,
        totalPts: placementPts + killPts,
        players: team.players.map((p) => ({
          ign: p.ign,
          kills: Number(p.kills) || 0,
          damage: typeof p.damage === 'number' ? p.damage : null,
        })),
        isPartial: partial,
        sourceFile: item.fileName,
      };

      const existing = mergedMap.get(dedupeKey);
      if (!existing) {
        mergedMap.set(dedupeKey, candidate);
      } else {
        // Prefer the less partial row or the row with more player detail
        const preferCandidate =
          (existing.isPartial && !candidate.isPartial) ||
          candidate.players.length > existing.players.length ||
          (candidate.players.length === existing.players.length &&
            candidate.killPts > existing.killPts);
        if (preferCandidate) {
          mergedMap.set(dedupeKey, candidate);
        }
      }
    }
  }

  const rows = Array.from(mergedMap.values()).sort((a, b) => {
    if (b.totalPts !== a.totalPts) return b.totalPts - a.totalPts;
    if (b.killPts !== a.killPts) return b.killPts - a.killPts;
    return (a.rank ?? 999) - (b.rank ?? 999);
  });

  const rejectionReasons: string[] = [];
  if (hasRanked) {
    rejectionReasons.push(
      `Rejected: Match is not verified as a Custom Room (detected ${primary.match_type} or Ranked / rank-protection UI).`
    );
  }
  if (matchIdMismatch) {
    rejectionReasons.push(
      `Rejected: Uploaded screenshots have mismatched Match IDs (${normalizedIds.join(' vs ')}). All images must belong to the same match.`
    );
  }
  if (
    resolvedMatchId &&
    existingMatchIds.some((id) => id.trim().toUpperCase() === resolvedMatchId.toUpperCase())
  ) {
    rejectionReasons.push(
      `Rejected: Duplicate Match ID "${resolvedMatchId}" has already been scored in this tournament.`
    );
  }

  return {
    game: primary.game,
    matchType: hasRanked && primary.match_type === 'CUSTOM' ? 'RANKED' : primary.match_type,
    viewType: primary.view_type,
    map: items.find((i) => i.extraction.map)?.extraction.map ?? null,
    matchId: resolvedMatchId,
    matchIdsByFile,
    matchIdMismatch,
    confidence: lowestConfidence,
    flags: allFlags,
    hasRankedRejection: hasRanked,
    rejectionReasons,
    rows,
  };
}
