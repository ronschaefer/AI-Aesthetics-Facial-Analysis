import React from 'react';
import { AnalysisReport } from '../types';
import {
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

const SemiCircularArc = ({
  pct,
  displayValue,
  label,
  subLeft,
  subRight,
  accentFrom = '#0ea5e9',
  accentMid = '#38bdf8',
  accentTo = '#00f5d4',
  size = 116,
}: {
  pct: number | null;
  displayValue: string;
  label: string;
  subLeft?: string;
  subRight?: string;
  accentFrom?: string;
  accentMid?: string;
  accentTo?: string;
  size?: number;
}) => {
  const id = React.useId().replace(/:/g, '');
  const r = size * 0.38;
  const cx = size / 2;
  const cy = size * 0.52;
  const startAngle = Math.PI * 0.85;
  const endAngle = Math.PI * 2.15;
  const totalAngle = endAngle - startAngle;
  const activeRatio = pct !== null ? Math.max(0.04, Math.min(1, pct / 100)) : 0.14;

  const arcPoint = (angle: number) => ({
    x: cx + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r,
  });

  const startPt = arcPoint(startAngle);
  const fullEndPt = arcPoint(endAngle);
  const activeEndPt = arcPoint(startAngle + totalAngle * activeRatio);

  const trackPath = `M ${startPt.x} ${startPt.y} A ${r} ${r} 0 1 1 ${fullEndPt.x} ${fullEndPt.y}`;
  const largeActive = totalAngle * activeRatio > Math.PI ? 1 : 0;
  const activePath = `M ${startPt.x} ${startPt.y} A ${r} ${r} 0 ${largeActive} 1 ${activeEndPt.x} ${activeEndPt.y}`;

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size * 0.72} viewBox={`0 0 ${size} ${size * 0.72}`} className="overflow-visible">
        <defs>
          <linearGradient id={`grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accentFrom}>
              <animate attributeName="stop-color" values={`${accentFrom};${accentTo};${accentFrom}`} dur="3.4s" repeatCount="indefinite" />
            </stop>
            <stop offset="50%" stopColor={accentMid}>
              <animate attributeName="stop-color" values={`${accentMid};${accentFrom};${accentMid}`} dur="3.4s" repeatCount="indefinite" />
            </stop>
            <stop offset="100%" stopColor={accentTo}>
              <animate attributeName="stop-color" values={`${accentTo};${accentMid};${accentTo}`} dur="3.4s" repeatCount="indefinite" />
            </stop>
          </linearGradient>
        </defs>
        <path
          d={trackPath}
          fill="none"
          stroke="rgba(51, 65, 85, 0.55)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d={activePath}
          fill="none"
          stroke={`url(#grad-${id})`}
          strokeWidth="7"
          strokeLinecap="round"
          className="transition-all duration-700 ease-out gauge-color-pulse"
        />
        <text
          x={cx}
          y={cy + 3}
          textAnchor="middle"
          className="fill-slate-100 font-orbitron font-bold tabular-nums"
          style={{ fontSize: '18px' }}
        >
          {displayValue}
        </text>
        <text
          x={cx}
          y={cy + 18}
          textAnchor="middle"
          className="fill-slate-400 font-rajdhani uppercase tracking-wider"
          style={{ fontSize: '10px' }}
        >
          {label}
        </text>
      </svg>
      {(subLeft || subRight) && (
        <div className="flex items-center justify-between w-full px-1 -mt-1 text-[10px] text-slate-400 font-mono">
          <span>{subLeft}</span>
          <span>{subRight}</span>
        </div>
      )}
    </div>
  );
};

const CyberneticRadarSvg: React.FC<{ values: number[]; hasData: boolean }> = ({ values, hasData }) => {
  const axes = ['Aesthetics', 'Youth', 'Smooth', 'Uniform', 'Firmness', 'Radiance'];
  const cx = 120;
  const cy = 96;
  const radius = 58;
  const n = axes.length;

  const polygonPoints = (scaleFactor: number) =>
    axes
      .map((_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
        return `${cx + Math.cos(a) * radius * scaleFactor},${cy + Math.sin(a) * radius * scaleFactor}`;
      })
      .join(' ');

  const dataCoords = axes.map((_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
    const v = Math.max(0.2, Math.min(0.98, values[i] ?? 0.55));
    return {
      x: cx + Math.cos(a) * radius * v,
      y: cy + Math.sin(a) * radius * v,
    };
  });

  return (
    <svg viewBox="0 0 240 192" className="w-full max-w-[235px] mx-auto block">
      {[0.33, 0.66, 1].map((ring) => (
        <polygon
          key={ring}
          points={polygonPoints(ring)}
          fill="none"
          stroke="rgba(56, 189, 248, 0.22)"
          strokeWidth="1"
        />
      ))}
      {axes.map((label, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
        const x2 = cx + Math.cos(a) * radius;
        const y2 = cy + Math.sin(a) * radius;
        const lx = cx + Math.cos(a) * (radius + 22);
        const ly = cy + Math.sin(a) * (radius + 15) + 3;
        return (
          <g key={label}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="rgba(56, 189, 248, 0.2)" strokeWidth="1" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              className="fill-slate-400 font-rajdhani font-semibold"
              style={{ fontSize: '9.5px' }}
            >
              {label}
            </text>
          </g>
        );
      })}
      <polygon
        points={dataCoords.map((p) => `${p.x},${p.y}`).join(' ')}
        fill={hasData ? 'rgba(0, 245, 212, 0.24)' : 'rgba(56, 189, 248, 0.14)'}
        stroke={hasData ? '#00f5d4' : '#38bdf8'}
        strokeWidth="1.75"
        className="transition-all duration-700 ease-out"
      />
      {dataCoords.map((p, idx) => (
        <circle
          key={idx}
          cx={p.x}
          cy={p.y}
          r="2.6"
          fill={hasData ? '#e0f2fe' : '#38bdf8'}
          className="transition-all duration-700 ease-out"
        />
      ))}
    </svg>
  );
};

function parseMetric(raw: string | undefined | null, hint: string, defaultMax = 100): { pct: number; parsed: ParsedScore } | null {
  if (!raw) return null;
  const parsed = parseScoreValue(raw, 0, defaultMax, hint);
  if (!Number.isFinite(parsed.value) || parsed.max <= 0) return null;
  return {
    pct: Math.max(5, Math.min(99, Math.round((parsed.value / parsed.max) * 100))),
    parsed,
  };
}

const HudLeftBiometrics: React.FC<HudLeftBiometricsProps> = ({
  analysisReport,
  isScanning,
  isEstimatingLongevity = false,
}) => {
  const aesMetric = parseMetric(analysisReport?.overallSummary?.AIAestheticsScore, 'AI Aesthetics Score');
  const youthMetric = parseMetric(analysisReport?.ageYouthfulness?.visualYouthfulnessIndex, 'Visual Youthfulness Index');
  const smoothMetric = parseMetric(
    analysisReport?.skinTextureSurfaceIrregularities?.overallSkinTextureSmoothnessScore,
    'Skin Texture Smoothness Score'
  );
  const toneMetric = parseMetric(
    analysisReport?.pigmentationIrregularities?.overallPigmentationUniformityScore,
    'Pigmentation Uniformity Score'
  );
  const firmnessMetric = parseMetric(
    analysisReport?.wrinklesFineLines?.visibleSkinLaxityScore,
    'Visible Skin Firmness Score'
  );
  const radianceMetric = parseMetric(
    analysisReport?.ageYouthfulness?.skinLuminosityRadiance,
    'Skin Luminosity Radiance',
    5
  );

  const aesPct = aesMetric?.pct ?? null;
  const youthPct = youthMetric?.pct ?? null;
  const aesColor = aesMetric ? getScoreHexColor(aesMetric.parsed) : '#38bdf8';
  const youthColor = youthMetric ? getScoreHexColor(youthMetric.parsed) : '#38bdf8';
  const aesStops = getScoreGradientStops(aesColor);
  const youthStops = getScoreGradientStops(youthColor);

  const facialAgeNum = parseFacialAge(analysisReport?.overallSummary?.estimatedFacialAge);
  const deathEstimate = computeEstimatedAgeOfDeath(
    facialAgeNum,
    analysisReport?.additionalObservations?.estimatedLifeExpectancy
  );

  const metricRows = [
    { label: 'Skin Smoothness', metric: smoothMetric },
    { label: 'Tone Uniformity', metric: toneMetric },
    { label: 'Skin Firmness', metric: firmnessMetric },
    { label: 'Skin Luminosity', metric: radianceMetric },
  ];

  const wrinkles = analysisReport?.wrinklesFineLines;
  const wrinkleOverallParsed = wrinkles?.overallWrinkleProminenceIndex
    ? parseScoreValue(wrinkles.overallWrinkleProminenceIndex, 0, 5, 'Overall Wrinkle Prominence Index')
    : null;

  const wrinkleZones = [
    { name: 'Forehead', detail: wrinkles?.foreheadLines, hint: 'Forehead Lines Prominence' },
    { name: 'Glabella', detail: wrinkles?.glabellarLines, hint: 'Glabellar Lines Prominence' },
    { name: "Crow's Feet", detail: wrinkles?.crowsFeet, hint: "Crow's Feet Prominence" },
    { name: 'Nasolabial', detail: wrinkles?.nasolabialFolds, hint: 'Nasolabial Folds Prominence' },
    { name: 'Perioral', detail: wrinkles?.perioralLines, hint: 'Perioral Lines Prominence' },
  ];

  const radarValues = [
    (aesPct ?? (isScanning ? 74 : 52)) / 100,
    (youthPct ?? (isScanning ? 68 : 48)) / 100,
    ((smoothMetric?.pct ?? (isScanning ? 78 : 54)) / 100),
    ((toneMetric?.pct ?? (isScanning ? 70 : 50)) / 100),
    ((firmnessMetric?.pct ?? (isScanning ? 66 : 46)) / 100),
    ((radianceMetric?.pct ?? (isScanning ? 76 : 55)) / 100),
  ];

  return (
    <aside className="flex flex-col gap-3">
      {/* Main Left Biometric Panel */}
      <div className="bg-[#070f1e]/90 border border-cyan-500/25 rounded-lg p-3.5 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2 mb-3">
          <h2 className="font-orbitron text-xs font-semibold tracking-wider text-slate-100 uppercase">
            Aesthetic Rating &amp; Parameters
          </h2>
          <span className="text-[10px] font-mono text-cyan-400">
            {analysisReport ? 'LOCKED' : isScanning ? 'SCANNING' : 'STANDBY'}
          </span>
        </div>

        <div className="text-[11px] font-rajdhani font-semibold tracking-wider text-cyan-300/90 uppercase mb-1.5">
          Biometric Rating
        </div>

        {/* Facial Age FIRST (left), Est. Age of Death / Longevity NEXT TO IT (right) */}
        <div className="grid grid-cols-2 gap-2 mb-3.5 items-end">
          <div className="flex flex-col gap-1.5">
            <div className="bg-slate-900/80 border border-teal-500/30 rounded px-2 py-1 text-center">
              <div className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
                Facial Age
              </div>
              <div className="font-orbitron text-xs font-bold text-teal-300 tabular-nums truncate">
                {analysisReport?.overallSummary?.estimatedFacialAge || (isScanning ? 'Scanning...' : '--')}
              </div>
            </div>
            <SemiCircularArc
              pct={aesPct}
              displayValue={aesPct !== null ? `${aesPct}%` : isScanning ? '...' : '--'}
              label="Aesthetics"
              subLeft="Score"
              subRight={aesPct !== null ? 'Verified' : 'Pending'}
              accentFrom={aesStops.from}
              accentMid={aesStops.mid}
              accentTo={aesStops.to}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="bg-slate-900/80 border border-amber-500/25 rounded px-2 py-1 text-center">
              <div className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
                Est. Age of Death
              </div>
              <div className="font-orbitron text-xs font-bold text-amber-300 tabular-nums truncate">
                {isEstimatingLongevity
                  ? 'Estimating...'
                  : deathEstimate
                  ? deathEstimate.formatted
                  : isScanning
                  ? 'Computing...'
                  : '--'}
              </div>
            </div>
            <SemiCircularArc
              pct={youthPct}
              displayValue={youthPct !== null ? `${youthPct}%` : isScanning ? '...' : '--'}
              label="Youth Index"
              subLeft="Vitality"
              subRight={youthPct !== null ? 'Verified' : 'Pending'}
              accentFrom={youthStops.from}
              accentMid={youthStops.mid}
              accentTo={youthStops.to}
            />
          </div>
        </div>

        <div className="space-y-2.5 mb-3.5">
          {metricRows.map((row) => {
            const pct = row.metric?.pct ?? null;
            const barColor = row.metric ? getScoreHexColor(row.metric.parsed) : '#38bdf8';
            const stops = getScoreGradientStops(barColor);
            return (
              <div key={row.label}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">{row.label}</span>
                  <span
                    className="font-orbitron font-bold tabular-nums"
                    style={{ color: pct !== null ? barColor : '#67e8f9' }}
                  >
                    {pct !== null ? `${pct}%` : isScanning ? 'Scanning' : '--'}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out gauge-color-pulse"
                    style={{
                      width: pct !== null ? `${pct}%` : isScanning ? '55%' : '8%',
                      backgroundImage: `linear-gradient(90deg, ${stops.from}, ${stops.mid}, ${stops.to}, ${stops.from})`,
                      backgroundSize: '220% 100%',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-cyan-500/20 pt-2.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-rajdhani font-semibold tracking-wider text-cyan-300/90 uppercase">
              Cybernetic Radar
            </span>
            <span className="text-[10px] font-mono text-slate-400">6-Axis Profile</span>
          </div>
          <CyberneticRadarSvg values={radarValues} hasData={!!analysisReport} />
        </div>
      </div>

      {/* Bottom Left Wrinkle & Fine Lines Profile Panel */}
      <div className="bg-[#070f1e]/90 border border-cyan-500/25 rounded-lg p-3.5 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2 mb-2.5 gap-2">
          <h3 className="font-orbitron text-[11px] font-semibold tracking-wider text-slate-100 uppercase">
            Wrinkles &amp; Fine Lines
          </h3>
          <span
            className="text-[10px] font-mono font-bold truncate"
            style={{
              color: wrinkleOverallParsed
                ? getScoreHexColor(wrinkleOverallParsed)
                : '#67e8f9',
            }}
          >
            {wrinkles?.overallWrinkleProminenceIndex || (isScanning ? 'SCANNING' : 'STANDBY')}
          </span>
        </div>

        <div className="space-y-2">
          {wrinkleZones.map((zone) => {
            const rawProminence = zone.detail?.prominence;
            const parsed = rawProminence ? parseScoreValue(rawProminence, 0, 5, zone.hint) : null;
            const hasScore = parsed && parsed.originalString.toLowerCase() !== 'n/a';
            const barPct = hasScore ? Math.max(4, Math.min(100, (parsed.value / (parsed.max || 5)) * 100)) : isScanning ? 40 : 6;
            const barHex = hasScore ? getWrinkleProminenceColorHex(parsed.value, parsed.max || 5) : '#38bdf8';
            const stops = getScoreGradientStops(barHex);
            return (
              <div key={zone.name} title={zone.detail?.visualDescription || zone.name}>
                <div className="flex items-center justify-between text-[11px] mb-0.5 gap-2">
                  <span className="text-slate-300 font-medium">{zone.name}</span>
                  <span
                    className="font-mono font-semibold truncate max-w-[155px]"
                    style={{ color: hasScore ? barHex : '#94a3b8' }}
                  >
                    {hasScore ? rawProminence : isScanning ? 'Scanning...' : '--'}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out gauge-color-pulse"
                    style={{
                      width: `${barPct}%`,
                      backgroundImage: `linear-gradient(90deg, ${stops.from}, ${stops.mid}, ${stops.to}, ${stops.from})`,
                      backgroundSize: '220% 100%',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2 pt-1.5 border-t border-cyan-500/15 flex items-center justify-between text-[10px] text-slate-400 font-mono">
          <span>Firmness: {wrinkles?.visibleSkinLaxityScore || '--'}</span>
          <span>Lower wrinkle bar is better</span>
        </div>
      </div>
    </aside>
  );
};

export default HudLeftBiometrics;

