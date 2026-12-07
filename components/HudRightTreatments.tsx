import React from 'react';
import type { AnalysisReport, PrimaryRecommendation, TreatmentRecommendationReport } from '../types';
import { resolveRecommendationCost } from '../config/botoxOahuCatalog';
import { buildWaveGradientCss, getCertaintyLevelLabel, getScoreGradientStops, parseScoreValue } from '../utils';

interface HudRightTreatmentsProps {
  recommendations: TreatmentRecommendationReport | null;
  analysisReport: AnalysisReport | null;
  isFetchingRecommendations: boolean;
  isScanningFace: boolean;
  selectedTreatmentIndex: number | null;
  onSelectTreatment: (index: number | null) => void;
  onJumpToFullReport?: () => void;
}

const ProtocolGlyph: React.FC<{ serviceName: string }> = ({ serviceName }) => {
  const lower = serviceName.toLowerCase();
  if (/laser|pico|co2|co₂/.test(lower)) {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#00f5d4]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1m0-12.8l-2.1 2.1m-8.6 8.6l-2.1 2.1" />
      </svg>
    );
  }
  if (/wharton|baby\s*face|stem|amniotic|microneedling/.test(lower)) {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c3.5 4.5 5.5 7.7 5.5 11a5.5 5.5 0 11-11 0c0-3.3 2-6.5 5.5-11z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 text-teal-300" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
};

const HudRightTreatments: React.FC<HudRightTreatmentsProps> = ({
  recommendations,
  analysisReport,
  isFetchingRecommendations,
  isScanningFace,
  selectedTreatmentIndex,
  onSelectTreatment,
  onJumpToFullReport,
}) => {
  const recs: PrimaryRecommendation[] =
    recommendations?.treatmentRecommendationReport?.primaryRecommendations?.slice(0, 5) ?? [];

  // Tally Deduction Certainty Matrix (High / Medium / Low) across speculative observations
  const certaintyCounts = React.useMemo(() => {
    const counts = { High: 0, Medium: 0, Low: 0 };
    const obs = analysisReport?.additionalObservations;
    if (!obs) return counts;
    Object.entries(obs).forEach(([key, val]) => {
      if (!key.endsWith('CertaintyScore') || typeof val !== 'string') return;
      const parsed = parseScoreValue(val, 0, 100, 'Certainty');
      const tier = getCertaintyLevelLabel(parsed);
      counts[tier] += 1;
    });
    return counts;
  }, [analysisReport]);

  return (
    <aside className="flex flex-col gap-3">
      {/* Top Treatment Recommendations Wing */}
      <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-3.5 shadow-[0_0_24px_rgba(0,245,212,0.08)]">
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-2 mb-3">
          <h2 className="font-orbitron text-xs font-bold uppercase tracking-wider text-[#00f5d4]">
            Botox Oahu Protocols
          </h2>
          {isFetchingRecommendations || isScanningFace ? (
            <span className="text-[10px] font-mono text-amber-300 animate-pulse">MATCHING</span>
          ) : recs.length > 0 ? (
            <span className="text-[10px] font-mono text-sky-300">{recs.length} MATCHED</span>
          ) : null}
        </div>

        {recs.length > 0 ? (
          <div className="space-y-2.5">
            {recs.map((rec, idx) => {
              const isSelected = selectedTreatmentIndex === idx;
              const fitPct = Math.max(76, 97 - idx * 5);
              const waveCss = buildWaveGradientCss(getScoreGradientStops('#22c55e'));
              const estimatedCost = resolveRecommendationCost(rec);

              return (
                <div
                  key={`${rec.serviceName}-${idx}`}
                  className={`rounded-lg border p-2.5 transition ${
                    isSelected
                      ? 'bg-slate-800/95 border-[#00f5d4]/75 shadow-[0_0_16px_rgba(0,245,212,0.18)]'
                      : 'bg-slate-800/75 border-slate-700 hover:border-sky-400/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-md bg-slate-950 border border-slate-700 shrink-0">
                        <ProtocolGlyph serviceName={rec.serviceName} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-orbitron text-[11px] font-bold text-slate-100 leading-tight truncate">
                          {idx + 1}. {rec.serviceName}
                        </div>
                        <div className="text-[10px] text-amber-300 font-medium truncate">
                          {estimatedCost}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-orbitron font-bold text-[#00f5d4] shrink-0">
                      {fitPct}% Fit
                    </span>
                  </div>

                  {/* Subtle green priority fit bar */}
                  <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden mb-2">
                    <div
                      className="h-full rounded-full gauge-color-pulse"
                      style={{ width: `${fitPct}%`, ...waveCss }}
                    />
                  </div>

                  {isSelected && (
                    <div className="text-[11px] text-slate-200 space-y-1.5 mb-2 border-t border-slate-700/80 pt-2">
                      <p className="leading-snug">
                        <strong className="text-sky-300">Rationale:</strong> {rec.reasoning}
                      </p>
                      <p className="leading-snug">
                        <strong className="text-[#00f5d4]">Expected Outcome:</strong> {rec.expectedOutcome}
                      </p>
                      <p className="leading-snug">
                        <strong className="text-amber-300">Estimated Cost:</strong> {estimatedCost}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectTreatment(isSelected ? null : idx)}
                    className={`w-full py-1.5 px-2.5 rounded-md text-[10px] font-orbitron font-semibold uppercase tracking-wider border transition ${
                      isSelected
                        ? 'bg-[#00f5d4] text-slate-950 border-[#00f5d4]'
                        : 'bg-slate-900/90 text-slate-200 border-slate-600 hover:border-[#00f5d4]/70 hover:text-[#00f5d4]'
                    }`}
                  >
                    {isSelected ? 'Hide Zone Highlight' : 'Preview Treatment'}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg bg-slate-800/60 border border-slate-700/75 p-4 text-center text-xs text-slate-300">
            {isFetchingRecommendations
              ? 'Generating personalized Botox Oahu treatment matches...'
              : isScanningFace
              ? 'Analyzing facial features before matching procedures...'
              : 'Upload a portrait and run Analyze & Recommend to view tailored clinic procedures.'}
          </div>
        )}
      </div>

      {/* Bottom-Right Deduction Certainty Matrix + Jump to Full Report */}
      <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-3.5 shadow-[0_0_24px_rgba(0,245,212,0.08)]">
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-2 mb-2.5">
          <h3 className="font-orbitron text-xs font-bold uppercase tracking-wider text-sky-300">
            Deduction Certainty Matrix
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3 text-center">
          <div className="rounded-lg bg-slate-800/80 border border-slate-700 py-1.5 px-1">
            <div className="text-[9px] uppercase tracking-wider text-slate-300 font-semibold">High</div>
            <div className="font-orbitron text-sm font-bold text-emerald-400">{certaintyCounts.High}</div>
          </div>
          <div className="rounded-lg bg-slate-800/80 border border-slate-700 py-1.5 px-1">
            <div className="text-[9px] uppercase tracking-wider text-amber-200/80 font-semibold">Med</div>
            <div className="font-orbitron text-sm font-bold text-amber-300">{certaintyCounts.Medium}</div>
          </div>
          <div className="rounded-lg bg-slate-800/80 border border-slate-700 py-1.5 px-1">
            <div className="text-[9px] uppercase tracking-wider text-rose-200/80 font-semibold">Low</div>
            <div className="font-orbitron text-sm font-bold text-rose-400">{certaintyCounts.Low}</div>
          </div>
        </div>

        {onJumpToFullReport && (
          <button
            type="button"
            onClick={onJumpToFullReport}
            disabled={!analysisReport}
            className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-orbitron text-[11px] font-semibold uppercase tracking-wider transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Full Report ↓
          </button>
        )}
      </div>
    </aside>
  );
};

export default HudRightTreatments;
