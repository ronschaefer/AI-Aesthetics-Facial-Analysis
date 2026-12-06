import React from 'react';
import { AnalysisReport, TreatmentRecommendationReport, PrimaryRecommendation } from '../types';
import { resolveRecommendationCost } from '../config/botoxOahuCatalog';
import { buildWaveGradientCss, getCertaintyLevelLabel, getScoreGradientStops, getScoreHexColor, parseScoreValue } from '../utils';

interface HudRightTreatmentsProps {
  recommendations: TreatmentRecommendationReport | null;
  analysisReport: AnalysisReport | null;
  isFetchingRecommendations: boolean;
  isScanningFace: boolean;
  selectedTreatmentIndex: number | null;
  onSelectTreatment: (index: number | null) => void;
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
  const stroke = active ? '#00f5d4' : '#6ee7b7';
  const fillBg = active ? '#041410' : '#061e18';
  const strokeBox = active ? 'rgba(0,245,212,0.42)' : 'rgba(16,185,129,0.28)';
  switch (index % 4) {
    case 0:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0">
          <rect x="2" y="2" width="32" height="32" rx="6" fill={fillBg} stroke={strokeBox} />
          <ellipse cx="18" cy="18" rx="8" ry="10.5" fill="none" stroke={stroke} strokeWidth="1.5" />
          <circle cx="15" cy="15" r="1.2" fill={stroke} />
          <circle cx="21" cy="15" r="1.2" fill={stroke} />
          <path d="M 15 22 Q 18 24 21 22" fill="none" stroke={stroke} strokeWidth="1.3" />
        </svg>
      );
    case 1:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0">
          <rect x="2" y="2" width="32" height="32" rx="6" fill={fillBg} stroke={strokeBox} />
          <path d="M 8 23 Q 18 15 28 23" fill="none" stroke={stroke} strokeWidth="1.5" />
          <circle cx="13" cy="14" r="1.3" fill={stroke} />
          <circle cx="19" cy="11" r="1.3" fill="#fbbf24" />
          <circle cx="24" cy="14" r="1.3" fill={stroke} />
        </svg>
      );
    case 2:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0">
          <rect x="2" y="2" width="32" height="32" rx="6" fill={fillBg} stroke={strokeBox} />
          <path d="M 12 9 L 24 9 L 26 25 Q 18 28 10 25 Z" fill="none" stroke={stroke} strokeWidth="1.4" />
          <line x1="14" y1="16" x2="22" y2="16" stroke="#fbbf24" strokeWidth="1.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0">
          <rect x="2" y="2" width="32" height="32" rx="6" fill={fillBg} stroke={strokeBox} />
          <path d="M 12 9 C 22 14, 14 22, 24 27" fill="none" stroke={stroke} strokeWidth="1.5" />
          <path d="M 24 9 C 14 14, 22 22, 12 27" fill="none" stroke="rgba(56,189,248,0.65)" strokeWidth="1.3" />
        </svg>
      );
  }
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
    recommendations?.treatmentRecommendationReport?.primaryRecommendations ?? [];

  const tierLabels = ['Recommended', 'Highly Recommended', 'Suggested', 'Optional', 'Complementary'];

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
      <div className="bg-[#061e18]/88 border border-emerald-500/30 rounded-xl overflow-hidden shadow-[0_0_24px_rgba(16,185,129,0.12)] backdrop-blur-md flex-1 flex flex-col">
        <div className="bg-[#092b22]/90 px-3.5 py-2 flex items-center justify-between border-b border-emerald-500/20">
          <h2 className="font-orbitron text-xs font-semibold tracking-wider text-white uppercase">
            Treatment Recommendations
          </h2>
          <span className="text-[10px] font-mono font-semibold text-[#00f5d4]">
            {recs.length > 0
              ? `${recs.length} PLANS`
              : isFetchingRecommendations
              ? 'GENERATING'
              : isScanningFace
              ? 'ANALYZING'
              : 'READY'}
          </span>
        </div>

        <div className="p-3.5 space-y-2.5 flex-1">
          {recs.length > 0
            ? recs.slice(0, 5).map((item, idx) => {
                const matchPct = Math.max(76, 94 - idx * 4);
                const tier = tierLabels[idx] || 'Suggested';
                const isSelected = selectedTreatmentIndex === idx;
                const barColor = getScoreHexColor({
                  value: matchPct,
                  max: 100,
                  label: `${matchPct}%`,
                  originalString: `${matchPct}%`,
                  isHigherBetter: true,
                });
                const barStops = getScoreGradientStops(barColor);
                const estimatedCost = resolveRecommendationCost(item);
                return (
                  <div
                    key={idx}
                    className={`rounded-lg p-2.5 transition-colors border ${
                      isSelected
                        ? 'bg-[#0b352a]/95 border-[#00f5d4] shadow-[0_0_16px_rgba(0,245,212,0.20)]'
                        : 'bg-[#07241d]/90 border-emerald-500/25 hover:border-emerald-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h3 className="text-xs font-semibold text-white truncate">
                        {item.serviceName}
                      </h3>
                      <span
                        className={`text-[10px] font-mono whitespace-nowrap shrink-0 ${
                          isSelected ? 'text-[#00f5d4] font-bold' : idx < 2 ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'
                        }`}
                      >
                        {isSelected ? 'Highlighted' : tier}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <ProtocolGlyph index={idx} active />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                          <span className="text-slate-400">Fit Score</span>
                          <span className="font-bold tabular-nums text-emerald-400">
                            {matchPct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#03120e] rounded-full overflow-hidden mb-1.5">
                          <div
                            className="h-full rounded-full gauge-color-pulse"
                            style={{
                              width: `${matchPct}%`,
                              ...buildWaveGradientCss(barStops),
                            }}
                          />
                        </div>
                        <p className="text-[11px] text-emerald-100/80 line-clamp-2 leading-snug">
                          {item.expectedOutcome || item.reasoning}
                        </p>
                      </div>
                    </div>

                    {isSelected && (
                      <div className="mt-2 pt-2 border-t border-emerald-500/20 text-[11px] text-emerald-50 space-y-1">
                        <p>
                          <span className="text-[#00f5d4] font-semibold">Reasoning:</span> {item.reasoning}
                        </p>
                        <p>
                          <span className="text-emerald-400 font-semibold">Outcome:</span> {item.expectedOutcome}
                        </p>
                        <p>
                          <span className="text-amber-300 font-semibold">Estimated Cost:</span> {estimatedCost}
                        </p>
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectTreatment(isSelected ? null : idx)}
                        className={`w-full py-1 px-2 text-[10px] font-orbitron tracking-wider uppercase rounded border transition whitespace-nowrap ${
                          isSelected
                            ? 'border-[#00f5d4] bg-[#00f5d4]/15 text-[#00f5d4] font-bold hover:bg-[#00f5d4]/25'
                            : 'border-emerald-500/35 bg-[#092b22] text-emerald-200 hover:bg-emerald-900/50 hover:border-emerald-400'
                        }`}
                      >
                        {isSelected ? 'Hide Zone Highlight' : 'Preview Treatment'}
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
                    className="bg-[#07241d]/90 border border-emerald-500/25 rounded-lg p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h3 className="text-xs font-semibold text-white truncate">{mod.title}</h3>
                      <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                        {pendingProgress ? 'Evaluating' : mod.tier}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ProtocolGlyph index={idx} active={false} />
                      <div className="flex-1 min-w-0">
                        <div className="w-full h-1.5 bg-[#03120e] rounded-full overflow-hidden mb-1.5">
                          <div
                            className={`h-full rounded-full ${
                              pendingProgress ? 'animate-pulse bg-[#00f5d4] w-2/3' : 'bg-emerald-500/40 w-1/6'
                            }`}
                          />
                        </div>
                        <p className="text-[11px] text-emerald-100/70 line-clamp-2 leading-snug">
                          {mod.reasoning}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
        </div>

        {/* Bottom-Right Deduction Certainty Matrix & Action Jump */}
        <div className="px-3.5 py-2.5 border-t border-emerald-500/20 bg-[#041410]/80 flex items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-emerald-100/85">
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
              className="px-2.5 py-1 text-[10px] font-orbitron uppercase tracking-wider rounded bg-[#092b22] border border-emerald-400/40 text-emerald-200 hover:bg-emerald-900/50 hover:text-white transition whitespace-nowrap shrink-0"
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
