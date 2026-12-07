import React from 'react';
import type { AnalysisReport } from '../types';
import {
  buildWaveGradientCss,
  computeEstimatedAgeOfDeath,
  getScoreGradientStops,
  getScoreHexColor,
  getWrinkleProminenceColorHex,
  parseFacialAge,
  parseScoreValue,
  type ParsedScore,
} from '../utils';

interface HudLeftBiometricsProps {
  analysisReport: AnalysisReport | null;
  isScanning: boolean;
  isEstimatingLongevity?: boolean;
}

const SemiCircularArc: React.FC<{
  score: ParsedScore | null;
  label: string;
  size?: number;
}> = ({ score, label, size = 104 }) => {
  const gradId = React.useId().replace(/:/g, '');
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const startX = cx - radius;
  const endX = cx + radius;
  const arcPath = `M ${startX} ${cy} A ${radius} ${radius} 0 0 1 ${endX} ${cy}`;
  const arcLen = Math.PI * radius;

  const pct = score
    ? Math.max(0, Math.min(100, Math.round((score.value / (score.max || 1)) * 100)))
    : 0;
  const dashOffset = arcLen - (pct / 100) * arcLen;
  const baseHex = score ? getScoreHexColor(score) : '#00f5d4';
  const stops = getScoreGradientStops(baseHex);

  return (
    <div className="flex flex-col items-center text-center">
      <svg
        width={size}
        height={size * 0.68}
        viewBox={`0 0 ${size} ${size * 0.68}`}
        className="overflow-visible"
      >
        <defs>
          <linearGradient
            id={`arc-grad-${gradId}`}
            gradientUnits="userSpaceOnUse"
            x1={cx - radius}
            y1={cy}
            x2={cx + radius}
            y2={cy}
          >
            <stop offset="0%" stopColor={stops.from} />
            <stop offset="35%" stopColor={stops.mid} />
            <stop offset="70%" stopColor={stops.crest} />
            <stop offset="100%" stopColor={stops.to} />
            <animateTransform
              attributeName="gradientTransform"
              type="rotate"
              from={`0 ${cx} ${cy}`}
              to={`360 ${cx} ${cy}`}
              dur="4.4s"
              repeatCount="indefinite"
            />
          </linearGradient>
        </defs>
        <path
          d={arcPath}
          fill="none"
          stroke="rgba(51, 65, 85, 0.55)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <path
          d={arcPath}
          fill="none"
          stroke={`url(#arc-grad-${gradId})`}
          strokeWidth={strokeWidth}
          strokeDasharray={arcLen}
          strokeDashoffset={score ? dashOffset : arcLen}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.7s ease-out' }}
        />
        <text
          x={cx}
          y={cy - 10}
          textAnchor="middle"
          className="font-orbitron font-bold"
          style={{ fontSize: '15px', fill: '#f1f5f9' }}
        >
          {score ? `${pct}%` : '--'}
        </text>
      </svg>
      <span className="text-[10px] font-orbitron uppercase tracking-wider text-slate-300 -mt-1">
        {label}
      </span>
    </div>
  );
};

const CyberneticRadarSvg: React.FC<{
  axes: ReadonlyArray<{ label: string; valuePct: number }>;
}> = ({ axes }) => {
  const gradId = React.useId().replace(/:/g, '');
  const size = 186;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 58;
  const angleStep = (Math.PI * 2) / axes.length;

  const pointAt = (index: number, r: number) => {
    const angle = -Math.PI / 2 + index * angleStep;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const rings = [0.33, 0.66, 1];
  const polyPoints = axes
    .map((axis, i) => {
      const r = (Math.max(8, Math.min(100, axis.valuePct)) / 100) * maxR;
      const p = pointAt(i, r);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[196px] mx-auto block">
      <defs>
        <linearGradient
          id={`radar-stroke-${gradId}`}
          gradientUnits="userSpaceOnUse"
          x1={cx - maxR}
          y1={cy}
          x2={cx + maxR}
          y2={cy}
        >
          <stop offset="0%" stopColor="#0e7490" />
          <stop offset="35%" stopColor="#38bdf8" />
          <stop offset="70%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#00f5d4" />
          <animateTransform
            attributeName="gradientTransform"
            type="rotate"
            from={`0 ${cx} ${cy}`}
            to={`360 ${cx} ${cy}`}
            dur="4.8s"
            repeatCount="indefinite"
          />
        </linearGradient>
        <radialGradient id={`radar-fill-${gradId}`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="rgba(0, 245, 212, 0.34)">
            <animate attributeName="stop-color" values="rgba(0,245,212,0.22);rgba(0,245,212,0.42);rgba(0,245,212,0.22)" dur="3.6s" repeatCount="indefinite" />
          </stop>
          <stop offset="100%" stopColor="rgba(96, 165, 250, 0.14)" />
        </radialGradient>
      </defs>

      {rings.map((ratio) => {
        const ringPts = axes
          .map((_, i) => {
            const p = pointAt(i, maxR * ratio);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={ratio}
            points={ringPts}
            fill="none"
            stroke="rgba(96, 165, 250, 0.22)"
            strokeWidth="1"
          />
        );
      })}

      {axes.map((axis, i) => {
        const edge = pointAt(i, maxR);
        const lbl = pointAt(i, maxR + 17);
        return (
          <g key={axis.label}>
            <line
              x1={cx}
              y1={cy}
              x2={edge.x}
              y2={edge.y}
              stroke="rgba(96, 165, 250, 0.22)"
              strokeWidth="1"
            />
            <text
              x={lbl.x}
              y={lbl.y}
              textAnchor="middle"
              dominantBaseline="middle"
              style={{ fontSize: '8px', fill: '#94a3b8', fontFamily: 'Rajdhani, sans-serif', fontWeight: 600 }}
            >
              {axis.label}
            </text>
          </g>
        );
      })}

      <polygon
        points={polyPoints}
        fill={`url(#radar-fill-${gradId})`}
        stroke={`url(#radar-stroke-${gradId})`}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const HudLeftBiometrics: React.FC<HudLeftBiometricsProps> = ({
  analysisReport,
  isScanning,
  isEstimatingLongevity = false,
}) => {
  const aiScore = analysisReport?.overallSummary?.AIAestheticsScore
    ? parseScoreValue(analysisReport.overallSummary.AIAestheticsScore, 0, 100, 'AI Aesthetics Score')
    : null;
  const youthScore = analysisReport?.ageYouthfulness?.visualYouthfulnessIndex
    ? parseScoreValue(analysisReport.ageYouthfulness.visualYouthfulnessIndex, 0, 100, 'Visual Youthfulness Index')
    : null;
  const firmnessScore = analysisReport?.wrinklesFineLines?.visibleSkinLaxityScore
    ? parseScoreValue(analysisReport.wrinklesFineLines.visibleSkinLaxityScore, 0, 100, 'Visible Skin Firmness Score')
    : null;
  const smoothnessScore = analysisReport?.skinTextureSurfaceIrregularities?.overallSkinTextureSmoothnessScore
    ? parseScoreValue(
        analysisReport.skinTextureSurfaceIrregularities.overallSkinTextureSmoothnessScore,
        0,
        100,
        'Overall Skin Texture Smoothness Score'
      )
    : null;
  const pigmentScore = analysisReport?.pigmentationIrregularities?.overallPigmentationUniformityScore
    ? parseScoreValue(
        analysisReport.pigmentationIrregularities.overallPigmentationUniformityScore,
        0,
        100,
        'Overall Pigmentation Uniformity Score'
      )
    : null;
  const radianceScore = analysisReport?.ageYouthfulness?.skinLuminosityRadiance
    ? parseScoreValue(analysisReport.ageYouthfulness.skinLuminosityRadiance, 0, 5, 'Skin Luminosity/Radiance')
    : null;

  const facialAgeDisplay = analysisReport?.overallSummary?.estimatedFacialAge || '--';
  const facialAgeNum = parseFacialAge(analysisReport?.overallSummary?.estimatedFacialAge);
  const ageOfDeath = computeEstimatedAgeOfDeath(
    facialAgeNum,
    analysisReport?.additionalObservations?.estimatedLifeExpectancy
  );

  const metricBars = [
    { label: 'Youthfulness', score: youthScore },
    { label: 'Firmness', score: firmnessScore },
    { label: 'Smoothness', score: smoothnessScore },
    { label: 'Pigment Evenness', score: pigmentScore },
  ];

  const radarAxes = [
    { label: 'Youth', valuePct: youthScore ? (youthScore.value / (youthScore.max || 1)) * 100 : 18 },
    { label: 'Firmness', valuePct: firmnessScore ? (firmnessScore.value / (firmnessScore.max || 1)) * 100 : 18 },
    { label: 'Texture', valuePct: smoothnessScore ? (smoothnessScore.value / (smoothnessScore.max || 1)) * 100 : 18 },
    { label: 'Pigment', valuePct: pigmentScore ? (pigmentScore.value / (pigmentScore.max || 1)) * 100 : 18 },
    { label: 'Radiance', valuePct: radianceScore ? (radianceScore.value / (radianceScore.max || 1)) * 100 : 18 },
  ];

  const wrinkleItems = [
    { label: 'Forehead', val: analysisReport?.wrinklesFineLines?.foreheadLines?.prominence },
    { label: 'Glabella', val: analysisReport?.wrinklesFineLines?.glabellarLines?.prominence },
    { label: "Crow's Feet", val: analysisReport?.wrinklesFineLines?.crowsFeet?.prominence },
    { label: 'Nasolabial', val: analysisReport?.wrinklesFineLines?.nasolabialFolds?.prominence },
    { label: 'Perioral', val: analysisReport?.wrinklesFineLines?.perioralLines?.prominence },
  ];

  return (
    <aside className="flex flex-col gap-3">
      {/* Top Biometrics & Gauges Card */}
      <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-3.5 shadow-[0_0_24px_rgba(0,245,212,0.08)]">
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-2 mb-3">
          <h2 className="font-orbitron text-xs font-bold uppercase tracking-wider text-[#00f5d4]">
            Aesthetic Biometrics
          </h2>
          {isScanning && (
            <span className="text-[10px] font-mono text-amber-300 animate-pulse">SCANNING</span>
          )}
        </div>

        {/* Facial Age FIRST, then Est. Age of Death */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="rounded-lg bg-slate-800/80 border border-slate-700 px-2.5 py-2">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
              Facial Age
            </div>
            <div className="font-orbitron text-sm font-bold text-[#00f5d4] mt-0.5 truncate">
              {facialAgeDisplay}
            </div>
          </div>
          <div className="rounded-lg bg-slate-800/80 border border-slate-700 px-2.5 py-2">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
              Est. Age of Death
            </div>
            <div className="font-orbitron text-xs sm:text-sm font-bold text-slate-100 mt-0.5 truncate">
              {isEstimatingLongevity && !ageOfDeath ? (
                <span className="text-sky-300 animate-pulse">Estimating...</span>
              ) : ageOfDeath ? (
                ageOfDeath.formatted
              ) : (
                '--'
              )}
            </div>
          </div>
        </div>

        {/* Semi-circular animated gauges */}
        <div className="grid grid-cols-2 gap-2 py-1 mb-3">
          <SemiCircularArc score={aiScore} label="Aesthetic Rating" />
          <SemiCircularArc score={youthScore} label="Youth Index" />
        </div>

        {/* 4 Subtle Spectrum Wave Progress Bars */}
        <div className="space-y-2 mb-3">
          {metricBars.map(({ label, score }) => {
            const pct = score
              ? Math.max(0, Math.min(100, Math.round((score.value / (score.max || 1)) * 100)))
              : 0;
            const hex = score ? getScoreHexColor(score) : '#00f5d4';
            const waveCss = buildWaveGradientCss(getScoreGradientStops(hex));
            return (
              <div key={label} className="text-[11px]">
                <div className="flex justify-between items-baseline mb-0.5">
                  <span className="text-slate-300 font-medium">{label}</span>
                  <span className="font-orbitron text-[10px] font-bold text-slate-100">
                    {score ? `${pct}%` : '--'}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-950 border border-slate-700/80 overflow-hidden">
                  <div
                    className="h-full rounded-full gauge-color-pulse transition-all duration-700"
                    style={{
                      width: score ? `${Math.max(4, pct)}%` : '0%',
                      ...waveCss,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Radar Map */}
        <div className="rounded-lg bg-slate-800/60 border border-slate-700/80 pt-2 pb-1 px-2">
          <div className="text-[9.5px] font-orbitron uppercase tracking-wider text-sky-300 text-center mb-1">
            Dermal Balance Radar
          </div>
          <CyberneticRadarSvg axes={radarAxes} />
        </div>
      </div>

      {/* Bottom-Left Wrinkles & Fine Lines Panel */}
      <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-3.5 shadow-[0_0_24px_rgba(0,245,212,0.08)]">
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-2 mb-2.5">
          <h3 className="font-orbitron text-xs font-bold uppercase tracking-wider text-sky-300">
            Wrinkles &amp; Fine Lines
          </h3>
          <span className="text-[10px] font-semibold text-slate-300">
            {analysisReport?.wrinklesFineLines?.overallWrinkleProminenceIndex || '--'}
          </span>
        </div>

        <div className="space-y-2">
          {wrinkleItems.map((item) => {
            const parsed = item.val
              ? parseScoreValue(item.val, 0, 5, `${item.label} Prominence`)
              : null;
            const pct = parsed
              ? Math.max(0, Math.min(100, (parsed.value / (parsed.max || 5)) * 100))
              : 0;
            const barHex = parsed
              ? getWrinkleProminenceColorHex(parsed.value, parsed.max || 5)
              : '#3b82f6';
            const waveCss = buildWaveGradientCss(getScoreGradientStops(barHex));

            return (
              <div key={item.label} className="text-[11px]">
                <div className="flex justify-between items-baseline mb-0.5">
                  <span className="text-slate-300">{item.label}</span>
                  <span className="font-semibold text-slate-100 truncate max-w-[140px]">
                    {parsed ? `${parsed.value.toFixed(1)}/5` : '--'}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div
                    className="h-full rounded-full gauge-color-pulse transition-all duration-700"
                    style={{
                      width: parsed ? `${Math.max(4, pct)}%` : '0%',
                      ...waveCss,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};

export default HudLeftBiometrics;
