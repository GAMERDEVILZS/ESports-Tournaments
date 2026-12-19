import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Scale,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { authedFetch } from '../../lib/apiClient';
import type { GameTitle } from '../../types/esports';

type DecisionMode = 'triage' | 'eligibility' | 'integrity';

interface NoulAnswer {
  type: 'noul';
  noul: number;
  confidence: number;
}

interface ChoiceAnswer {
  type: 'choice';
  choice: string;
  probabilities: Record<string, number>;
  confidence: number;
}

interface ScoreAnswer {
  type: 'score';
  score: number;
  legend: Record<string, string>;
  probabilities: Record<string, number>;
  confidence: number;
}

type DecisionAnswer = NoulAnswer | ChoiceAnswer | ScoreAnswer;

interface DecisionApiResponse {
  mode: DecisionMode;
  model: string;
  answers: Record<string, DecisionAnswer>;
  usage?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
  } | null;
}

const MODE_OPTIONS: { id: DecisionMode; label: string; desc: string }[] = [
  {
    id: 'triage',
    label: 'Dispute Triage',
    desc: 'Classify player reports, action urgency, and severity.',
  },
  {
    id: 'eligibility',
    label: 'Rule & Eligibility',
    desc: 'Check registration notes against custom room rules.',
  },
  {
    id: 'integrity',
    label: 'Integrity Check',
    desc: 'Audit match/profile text + optional screenshot for fraud risk.',
  },
];

const QUICK_SAMPLES: Record<DecisionMode, { label: string; text: string }> = {
  triage: {
    label: 'Load sample hack report',
    text: 'Slot #7 squad wiped our full team through smoke in Bermuda Custom Match #8841 with instant headshots. Replay shows enemy snapping across walls. Please review before finalizing points.',
  },
  eligibility: {
    label: 'Load sample squad note',
    text: 'Squad NOVA (Tag: NVA), all 4 mobile players on Android. UIDs verified with bio code FG-7421. Requesting slot in Free Fire MAX Bermuda Cup.',
  },
  integrity: {
    label: 'Load sample ranked flag',
    text: 'Submitting screenshot for Match #429. Bottom shows Star Protection active and +28 CS-Ranked points. Match ID corner is cropped.',
  },
};

function formatKeyLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function pct(val: number): string {
  return `${Math.round(Math.max(0, Math.min(1, val)) * 100)}%`;
}

export const SmartDecisionTab: React.FC = () => {
  const [mode, setMode] = useState<DecisionMode>('triage');
  const [game, setGame] = useState<GameTitle>('Free Fire MAX');
  const [inputText, setInputText] = useState('');
  const [imageFile, setImageFile] = useState<{
    name: string;
    mimeType: string;
    data: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<DecisionApiResponse | null>(null);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Use a JPEG, PNG, or WebP screenshot.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Screenshot must be 10 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      if (base64) {
        setImageFile({ name: file.name, mimeType: file.type, data: base64 });
        setErrorMsg('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() && !imageFile) {
      setErrorMsg('Enter submission text or attach a screenshot to evaluate.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setResult(null);

    try {
      const response = await authedFetch('/api/gemini/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          game,
          text: inputText.trim(),
          ...(imageFile
            ? { image: { name: imageFile.name, mimeType: imageFile.mimeType, data: imageFile.data } }
            : {}),
        }),
      });
      const payload = (await response.json()) as DecisionApiResponse & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to evaluate submission.');
      }
      setResult(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to run decision check.');
    } finally {
      setLoading(false);
    }
  };

  const answerEntries = result ? Object.entries(result.answers) : [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-cyan-400" />
              <span>Smart Check — Sort, Score &amp; Decide</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Run fast, calibrated yes/no gates, category routing, and rubric scoring for disputes,
              registrations, and screenshot integrity.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-violet-200 bg-violet-500/15 border border-violet-400/35 px-3 py-1 rounded-lg shrink-0 self-start">
            <Scale className="w-3.5 h-3.5" />
            <span>Calibrated Probabilities</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {MODE_OPTIONS.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setMode(opt.id);
                  setResult(null);
                  setErrorMsg('');
                }}
                className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-400/60 bg-cyan-400/10'
                    : 'border-white/[0.08] bg-[#070b12] hover:border-white/[0.18]'
                }`}
              >
                <p className={`text-sm font-semibold ${active ? 'text-cyan-200' : 'text-slate-100'}`}>
                  {opt.label}
                </p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleEvaluate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-400">Game Context</span>
              <select
                value={game}
                onChange={(e) => setGame(e.target.value as GameTitle)}
                className="w-full min-h-[42px] rounded-xl bg-[#070b12] border border-white/[0.12] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="Free Fire MAX" className="bg-[#0e1522]">Free Fire MAX</option>
                <option value="BGMI" className="bg-[#0e1522]">BGMI</option>
                <option value="Clash of Clans" className="bg-[#0e1522]">Clash of Clans</option>
              </select>
            </label>

            <div className="sm:col-span-2 flex items-end gap-2">
              <button
                type="button"
                onClick={() => setInputText(QUICK_SAMPLES[mode].text)}
                className="min-h-[42px] px-3.5 rounded-xl border border-white/[0.12] bg-[#070b12] hover:border-cyan-400/45 text-xs font-medium text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{QUICK_SAMPLES[mode].label}</span>
              </button>

              {mode === 'integrity' && (
                <label className="min-h-[42px] px-3.5 rounded-xl border border-white/[0.12] bg-[#070b12] hover:border-cyan-400/45 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-300" />
                  <span>{imageFile ? 'Replace Screenshot' : 'Attach Screenshot'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {imageFile && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs text-cyan-100">
              <span className="truncate max-w-[260px]">{imageFile.name}</span>
              <button
                type="button"
                onClick={() => setImageFile(null)}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label="Remove screenshot"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-400">
              Submission / Report / Registration Note
            </span>
            <textarea
              rows={4}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Paste a player dispute, squad eligibility note, or referee summary to score and route…"
              className="w-full rounded-xl bg-[#070b12] border border-white/[0.12] p-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </label>

          {errorMsg && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardCheck className="w-4 h-4" />}
            <span>{loading ? 'Evaluating…' : 'Run Calibrated Check'}</span>
          </button>
        </form>
      </div>

      {result && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h3 className="text-sm font-semibold text-slate-100">Decision Breakdown</h3>
            <span className="text-[11px] font-mono text-slate-400">
              Model: {result.model}
              {typeof result.usage?.total_input_tokens === 'number'
                ? ` · ${result.usage.total_input_tokens} in / ${result.usage.total_output_tokens ?? 0} out tokens`
                : ''}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {answerEntries.map(([key, answer]) => {
              if (answer.type === 'noul') {
                const isYes = answer.noul >= 0.5;
                return (
                  <div
                    key={key}
                    className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-slate-400">
                          Yes / No Gate
                        </p>
                        <h4 className="text-sm font-semibold text-slate-100 mt-0.5">
                          {formatKeyLabel(key)}
                        </h4>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                          isYes
                            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-500/40 bg-slate-500/15 text-slate-300'
                        }`}
                      >
                        {isYes ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                        <span>{isYes ? 'YES' : 'NO'} · {pct(answer.noul)}</span>
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="h-2.5 rounded-full bg-[#070b12] border border-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            isYes ? 'bg-emerald-400' : 'bg-slate-400'
                          }`}
                          style={{ width: pct(answer.noul) }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>P(yes) = {answer.noul.toFixed(2)}</span>
                        <span>Confidence: {pct(answer.confidence)}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              if (answer.type === 'choice') {
                const sorted = Object.entries(answer.probabilities).sort(([, a], [, b]) => b - a);
                return (
                  <div
                    key={key}
                    className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-slate-400">
                          Category Routing
                        </p>
                        <h4 className="text-sm font-semibold text-slate-100 mt-0.5">
                          {formatKeyLabel(key)}
                        </h4>
                      </div>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-cyan-400/40 bg-cyan-400/15 text-cyan-200">
                        {formatKeyLabel(answer.choice)} ({pct(answer.confidence)})
                      </span>
                    </div>

                    <div className="space-y-2">
                      {sorted.map(([option, prob]) => {
                        const isTop = option === answer.choice;
                        return (
                          <div key={option} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className={isTop ? 'text-cyan-200 font-medium' : 'text-slate-400'}>
                                {formatKeyLabel(option)}
                              </span>
                              <span className="font-mono tabular-nums text-slate-300">
                                {pct(prob)}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#070b12] overflow-hidden">
                              <div
                                className={`h-full ${isTop ? 'bg-cyan-400' : 'bg-slate-600'}`}
                                style={{ width: pct(prob) }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              const levelKeys = Object.keys(answer.legend).sort((a, b) => Number(a) - Number(b));
              const maxIndex = Math.max(1, levelKeys.length - 1);
              const normalized = answer.score / maxIndex;
              const topLevelEntry = Object.entries(answer.probabilities).sort(
                ([, a], [, b]) => b - a
              )[0];
              const topLabel = topLevelEntry ? answer.legend[topLevelEntry[0]] : '';
              const maxSingleProb = topLevelEntry ? topLevelEntry[1] : 0;

              return (
                <div
                  key={key}
                  className="rounded-2xl border border-white/[0.08] bg-[#0e1522] p-4 space-y-3 lg:col-span-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-slate-400">
                        Rubric Score
                      </p>
                      <h4 className="text-sm font-semibold text-slate-100 mt-0.5">
                        {formatKeyLabel(key)}
                      </h4>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-lg font-bold text-amber-300">
                        {answer.score.toFixed(2)} / {maxIndex}
                      </span>
                      <p className="text-[11px] text-slate-400">
                        Clustering confidence {pct(answer.confidence)} · Top level {pct(maxSingleProb)}
                      </p>
                    </div>
                  </div>

                  <div className="h-2.5 rounded-full bg-[#070b12] border border-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-400"
                      style={{ width: pct(normalized) }}
                    />
                  </div>

                  {topLabel && (
                    <p className="text-xs text-slate-200 bg-[#070b12] border border-white/[0.08] rounded-lg px-3 py-2">
                      Most likely level: <span className="text-amber-200 font-medium">{topLabel}</span>
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {levelKeys.map((idx) => {
                      const prob = answer.probabilities[idx] ?? 0;
                      const isTop = topLevelEntry?.[0] === idx;
                      return (
                        <div
                          key={idx}
                          className={`rounded-lg border p-2.5 text-[11px] space-y-1 ${
                            isTop
                              ? 'border-amber-400/45 bg-amber-400/10 text-amber-100'
                              : 'border-white/[0.06] bg-[#070b12] text-slate-400'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono font-semibold">
                            <span>L{idx}</span>
                            <span>{pct(prob)}</span>
                          </div>
                          <p className="leading-snug">{answer.legend[idx]}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
