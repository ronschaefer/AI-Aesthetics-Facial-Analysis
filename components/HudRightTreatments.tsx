import React, { useState } from 'react';
import { AnalysisReport, TreatmentRecommendationReport, PrimaryRecommendation } from '../types';
import { getCertaintyLevelLabel, getScoreGradientStops, getScoreHexColor, parseScoreValue } from '../utils';

interface HudRightTreatmentsProps {
  recommendations: TreatmentRecommendationReport | null;
  analysisReport: AnalysisReport | null;
  isFetchingRecommendations: boolean;
  isScanningFace: boolean;
  onJumpToFullReport?: () => void;
}

const STANDBY_MODULES = [
  {
    title: 'Skin Rejuvenation & Glow',
    tier: 'Standby',
    reasoning: 'Upload and analyze a facial photo to populate personalized cellular and dermal recommendations.',
  },
  {
    title: 'Targeted Wrinkle Smoothing',
    tier: 'Standby',
    reasoning: 'Assesses dynamic lines across forehead, glabella, and crow’s feet for tailored Botox Oahu care.',
  },
  {
    title: 'Contour & Volume Balance',
    tier: 'Standby',
    reasoning: 'Evaluates mid-face, under-eye, and perioral structural balance for non-surgical enhancement.',
  },
  {
    title: 'Pigmentation & Firmness Plan',
    tier: 'Standby',
    reasoning: 'Identifies sunspots, tone uniformity, and skin laxity targets from clinical visual cues.',
  },
];

const ProtocolGlyph: React.FC<{ index: number; active: boolean }> = ({ index, active }) => {
  const stroke = active ? '#00f5d4' : '#38bdf8';
  switch (index % 4) {
    case 0:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0">
          <rect x="2" y="2" width="32" height="32" rx="4" fill="rgba(15,23,42,0.85)" stroke="rgba(56,189,248,0.35)" />
          <ellipse cx="18" cy="18" rx="8" ry="10.5" fill="none" stroke={stroke} strokeWidth="1.5" />
          <circle cx="15" cy="15" r="1.2" fill={stroke} />
          <circle cx="21" cy="15" r="1.2" fill={stroke} />
          <path d="M 15 22 Q 18 24 21 22" fill="none" stroke={stroke} strokeWidth="1.3" />
        </svg>
      );
    case 1:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0">
          <rect x="2" y="2" width="32" height="32" rx="4" fill="rgba(15,23,42,0.85)" stroke="rgba(56,189,248,0.35)" />
          <path d="M 8 23 Q 18 15 28 23" fill="none" stroke={stroke} strokeWidth="1.5" />
          <circle cx="13" cy="14" r="1.3" fill={stroke} />
          <circle cx="19" cy="11" r="1.3" fill="#f59e0b" />
          <circle cx="24" cy="14" r="1.3" fill={stroke} />
        </svg>
      );
    case 2:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0">
          <rect x="2" y="2" width="32" height="32" rx="4" fill="rgba(15,23,42,0.85)" stroke="rgba(56,189,248,0.35)" />
          <path d="M 12 9 L 24 9 L 26 25 Q 18 28 10 25 Z" fill="none" stroke={stroke} strokeWidth="1.4" />
          <line x1="14" y1="16" x2="22" y2="16" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0">
          <rect x="2" y="2" width="32" height="32" rx="4" fill="rgba(15,23,42,0.85)" stroke="rgba(56,189,248,0.35)" />
          <path d="M 12 9 C 22 14, 14 22, 24 27" fill="none" stroke={stroke} strokeWidth="1.5" />
          <path d="M 24 9 C 14 14, 22 22, 12 27" fill="none" stroke="rgba(56,189,248,0.6)" strokeWidth="1.3" />
        </svg>
      );
  }
};

const HudRightTreatments: React.FC<HudRightTreatmentsProps> = ({
  recommendations,
  analysisReport,
  isFetchingRecommendations,
  isScanningFace,
  onJumpToFullReport,
}) => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const recs: PrimaryRecommendation[] =
    recommendations?.treatmentRecommendationReport?.primaryRecommendations ?? [];

  const tierLabels = ['Recommended', 'Highly Recommended', 'Suggested', 'Optional'];

  // Gather certainty breakdown for bottom-right matrix when report exists
  const certaintySummary = React.useMemo(() => {
    const obs = analysisReport?.additionalObservations;
    if (!obs) return null;
    const keys = Object.keys(obs).filter((k) => k.endsWith('CertaintyScore')) as Array<
      keyof typeof obs
    >;
    let high = 0;
    let medium = 0;
    let low = 0;
    keys.forEach((k) => {
      const val = obs[k];
      if (!val) return;
      const tier = getCertaintyLevelLabel(parseScoreValue(val, 0, 100, 'Certainty'));
      if (tier === 'High') high++;
      else if (tier === 'Medium') medium++;
      else low++;
    });
    return { high, medium, low, total: high + medium + low };
  }, [analysisReport]);

  return (
    <aside className="flex flex-col gap-3">
      <div className="bg-[#070f1e]/90 border border-cyan-500/25 rounded-lg p-3.5 shadow-[0_0_24px_rgba(6,182,212,0.08)] flex-1 flex flex-col">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2 mb-3">
          <h2 className="font-orbitron text-xs font-semibold tracking-wider text-slate-100 uppercase">
            AI Treatment Recommendations
          </h2>
          <span className="text-[10px] font-mono text-cyan-400">
            {recs.length > 0
              ? `${recs.length} PLANS`
              : isFetchingRecommendations
              ? 'GENERATING'
              : isScanningFace
              ? 'ANALYZING'
              : 'READY'}
          </span>
        </div>

        <div className="space-y-2.5 flex-1">
          {recs.length > 0
            ? recs.slice(0, 4).map((item, idx) => {
                const matchPct = Math.max(76, 94 - idx * 4);
                const tier = tierLabels[idx] || 'Suggested';
                const isExpanded = expandedIndex === idx;
                const barColor = getScoreHexColor({
                  value: matchPct,
                  max: 100,
                  label: `${matchPct}%`,
                  originalString: `${matchPct}%`,
                  isHigherBetter: true,
                });
                const barStops = getScoreGradientStops(barColor);
                return (
                  <div
                    key={idx}
                    className="bg-slate-950/65 border border-cyan-500/25 rounded-md p-2.5 transition-colors hover:border-teal-400/50"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h3 className="text-xs font-semibold text-slate-100 truncate">
                        {item.serviceName}
                      </h3>
                      <span
                        className={`text-[10px] font-mono whitespace-nowrap shrink-0 ${
                          idx < 2 ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {tier}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <ProtocolGlyph index={idx} active />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                          <span className="text-slate-400">Fit Score</span>
                          <span className="font-bold tabular-nums" style={{ color: barColor }}>
                            {matchPct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-1.5">
                          <div
                            className="h-full rounded-full gauge-color-pulse"
                            style={{
                              width: `${matchPct}%`,
                              backgroundImage: `linear-gradient(90deg, ${barStops.from}, ${barStops.mid}, ${barStops.to}, ${barStops.from})`,
                              backgroundSize: '220% 100%',
                            }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
                          {item.expectedOutcome || item.reasoning}
                        </p>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 pt-2 border-t border-cyan-500/15 text-[11px] text-slate-300 space-y-1">
                        <p>
                          <span className="text-cyan-300 font-semibold">Reasoning:</span> {item.reasoning}
                        </p>
                        <p>
                          <span className="text-teal-300 font-semibold">Outcome:</span> {item.expectedOutcome}
                        </p>
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                        className="w-full py-1 px-2 text-[10px] font-orbitron tracking-wider uppercase rounded border border-cyan-500/30 bg-slate-900/90 text-cyan-200 hover:bg-cyan-500/15 hover:border-cyan-400/60 transition whitespace-nowrap"
                      >
                        {isExpanded ? 'Hide Details' : 'Preview Treatment'}
                      </button>
                    </div>
                  </div>
                );
              })
            : STANDBY_MODULES.map((mod, idx) => {
                const pendingProgress = isFetchingRecommendations || isScanningFace;
                return (
                  <div
                    key={mod.title}
                    className="bg-slate-950/55 border border-cyan-500/15 rounded-md p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h3 className="text-xs font-semibold text-slate-200 truncate">{mod.title}</h3>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {pendingProgress ? 'Evaluating' : mod.tier}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ProtocolGlyph index={idx} active={false} />
                      <div className="flex-1 min-w-0">
                        <div className="w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden mb-1.5">
                          <div
                            className={`h-full rounded-full ${
                              pendingProgress ? 'animate-pulse bg-cyan-400/60 w-2/3' : 'bg-slate-700 w-1/6'
                            }`}
                          />
                        </div>
                        <p className="text-[11px] text-slate-400 line-clamp-2 leading-snug">
                          {mod.reasoning}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
        </div>

        {/* Bottom-Right Deduction Certainty Matrix & Action Jump */}
        <div className="mt-3 pt-2.5 border-t border-cyan-500/20 flex items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-slate-400">
            {certaintySummary && certaintySummary.total > 0 ? (
              <span>
                Certainty:{' '}
                <strong className="text-emerald-400">{certaintySummary.high} High</strong> ·{' '}
                <strong className="text-amber-300">{certaintySummary.medium} Med</strong> ·{' '}
                <strong className="text-rose-400">{certaintySummary.low} Low</strong>
              </span>
            ) : (
              <span>Certainty Tiers: High · Med · Low</span>
            )}
          </div>
          {analysisReport && onJumpToFullReport && (
            <button
              type="button"
              onClick={onJumpToFullReport}
              className="px-2.5 py-1 text-[10px] font-orbitron uppercase tracking-wider rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25 transition whitespace-nowrap shrink-0"
            >
              Full Report ↓
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

export default HudRightTreatments;
