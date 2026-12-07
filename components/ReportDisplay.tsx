


import React, { useState, useEffect, useRef } from 'react';
import { 
    AnalysisReport, 
    WrinklesFineLinesDetailed,
    FitzpatrickSunSafety,
    FacialFindings,
    AdditionalObservations,
    OverallSummary
} from '../types';
import { parseScoreValue, ParsedScore, parseFacialAge, parseLifeExpectancyRemaining, computeEstimatedAgeOfDeath, getCertaintyLevelLabel, getWrinkleProminenceColorHex, getScoreHexColor, getScoreGradientStops, buildWaveGradientCss, getFacialLesionsDisplay } from '../utils'; 

interface ReportDisplayProps {
  report: AnalysisReport;
}

const getScoreColorClass = (value: number, max: number, isHigherBetter: boolean, type: 'text' | 'bg' | 'border' = 'text'): string => {
  let percentage = (value / (max === 0 ? 1 : max)) * 100; 

  if (!isHigherBetter) {
    percentage = 100 - percentage; 
  }

  let colorPrefix = '';
  if (type === 'bg') colorPrefix = 'bg-';
  else if (type === 'border') colorPrefix = 'border-';

  if (percentage <= 25) return `${type === 'text' ? 'text-rose-400' : colorPrefix + 'rose-500'}`; 
  if (percentage <= 50) return `${type === 'text' ? 'text-amber-300' : colorPrefix + 'amber-500'}`; 
  if (percentage <= 75) return `${type === 'text' ? 'text-sky-400' : colorPrefix + 'sky-500'}`; 
  return `${type === 'text' ? 'text-emerald-400' : colorPrefix + 'emerald-500'}`; 
};

const getColorClassForAttribute = (value: string | undefined | null): string => {
    if (!value) return 'text-dashboard-accent-pink';
    const lowerValue = value.toLowerCase();
    if (lowerValue.includes('blue')) return 'text-sky-400';
    if (lowerValue.includes('brown')) return 'text-amber-400';
    if (lowerValue.includes('blonde')) return 'text-yellow-300';
    if (lowerValue.includes('red')) return 'text-rose-400';
    if (lowerValue.includes('black')) return 'text-slate-200';
    if (lowerValue.includes('hazel')) return 'text-lime-400';
    if (lowerValue.includes('green')) return 'text-emerald-400';
    if (lowerValue.includes('gray') || lowerValue.includes('grey')) return 'text-slate-400';
    return 'text-dashboard-accent-teal';
};

const Gauge: React.FC<{ 
    score: ParsedScore; 
    size?: number; 
    strokeWidth?: number; 
    title?: string; 
}> = ({
  score,
  size = 120,
  strokeWidth = 10,
  title,
}) => {
  const { value, max, label, isHigherBetter } = score; 
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  
  const [animatedValue, setAnimatedValue] = useState(0);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    let startTime: number | null = null;
    const animationDuration = 1000; 

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / animationDuration, 1);
      setAnimatedValue(progress * value);

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
      }
    };
    animationFrameRef.current = requestAnimationFrame(animate);
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [value]); 

  const currentOffset = circumference - (animatedValue / (max === 0 ? 1 : max)) * circumference; 
  const displayPercentage = Math.round((animatedValue / (max === 0 ? 1 : max)) * 100);
  const accentHex = getScoreHexColor(score);
  const accentStops = getScoreGradientStops(accentHex);
  const gradId = React.useId().replace(/:/g, '');
  const backgroundCircleRadius = size * 0.35; 
  
  return (
    <div className="flex flex-col items-center text-center" aria-label={`${title || 'Gauge'}: ${score.originalString}`}>
      {title && <h4 className="text-sm font-semibold text-dashboard-text-secondary mb-1 font-rajdhani uppercase">{title}</h4>}
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${size} ${size}`}>
          <defs>
            <linearGradient
              id={`rep-grad-${gradId}`}
              gradientUnits="userSpaceOnUse"
              x1={size / 2 - radius}
              y1={size / 2}
              x2={size / 2 + radius}
              y2={size / 2}
            >
              <stop offset="0%" stopColor={accentStops.from} />
              <stop offset="35%" stopColor={accentStops.mid} />
              <stop offset="70%" stopColor={accentStops.crest} />
              <stop offset="100%" stopColor={accentStops.to} />
              <animateTransform
                attributeName="gradientTransform"
                type="rotate"
                from={`0 ${size / 2} ${size / 2}`}
                to={`360 ${size / 2} ${size / 2}`}
                dur="4.2s"
                repeatCount="indefinite"
              />
            </linearGradient>
          </defs>
          <circle
            stroke="rgba(16, 185, 129, 0.28)"
            strokeWidth="1.2"
            strokeDasharray="2 4"
            fill="transparent"
            r={radius + strokeWidth * 0.72}
            cx={size / 2}
            cy={size / 2}
          />
          <circle
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth={strokeWidth}
            fill="transparent"
            r={radius}
            cx={size / 2}
            cy={size / 2}
          />
          <circle
            cx="50%"
            cy="50%"
            r={backgroundCircleRadius}
            fill="rgba(0, 245, 212, 0.08)"
          />
          <circle
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={currentOffset}
            strokeLinecap="round"
            stroke={`url(#rep-grad-${gradId})`}
            fill="transparent"
            r={radius}
            cx={size / 2}
            cy={size / 2}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset 0.3s ease-out' }} 
          />
           <text 
            x="50%" 
            y="50%" 
            dominantBaseline="middle" 
            textAnchor="middle" 
            className="gauge-text"
            style={{ 
                fontSize: size > 120 ? '1.5rem' : '1.25rem', 
                fontWeight: 'bold',
                fill: '#f8fafc' 
            }}
            >
            {displayPercentage}%
          </text>
          {max !== 100 && max !== 0 && (
             <text 
                x="50%" 
                y={`${size * 0.68}`} 
                dominantBaseline="middle" 
                textAnchor="middle" 
                className="gauge-text"
                style={{ 
                    fontSize: size > 120 ? '0.875rem' : '0.75rem',
                    fill: '#cbd5e1' 
                }}
             >
                {animatedValue.toFixed(1)}/{max}
            </text>
          )}
        </svg>
      </div>
      <span className="mt-2 text-xs text-dashboard-text-secondary font-medium capitalize">
        {label} 
      </span>
      <span className="text-xxs text-dashboard-text-secondary/80 mt-0.5">
        ({isHigherBetter ? "Higher" : "Lower"} is better)
      </span>
    </div>
  );
};

const MiniGauge: React.FC<{ score: ParsedScore; title: string; className?: string; barColorHexOverride?: string; tierLabel?: 'Low' | 'Medium' | 'High' }> = ({ score, title, className, barColorHexOverride, tierLabel }) => {
  const { value, max, isHigherBetter } = score;
  const percentage = max === 0 ? 0 : (value / max) * 100; 
  const baseHex = barColorHexOverride || getScoreHexColor(score);
  const stops = getScoreGradientStops(baseHex);
  const barStyle = buildWaveGradientCss(stops);
  const tierColorClass =
    tierLabel === 'High' ? 'text-emerald-400' : tierLabel === 'Medium' ? 'text-amber-300' : 'text-rose-400';
  
  return (
    <div className={`flex flex-col ${className}`}>
      <div className="flex justify-between items-baseline mb-1">
        <span className="text-xs font-semibold text-dashboard-text-secondary uppercase tracking-wider">
          {title}
          {tierLabel && <span className={`ml-1.5 font-bold ${tierColorClass}`}>({tierLabel})</span>}
        </span>
        <span className={`text-sm font-bold gauge-text text-dashboard-accent-teal`}>{score.label}</span> 
      </div>
      <div className="w-full bg-slate-950/90 border border-slate-700/70 rounded-full h-2.5 overflow-hidden">
        <div
          className="h-2.5 rounded-full transition-all duration-1000 ease-out gauge-color-pulse"
          style={{ width: `${Math.max(2,percentage)}%`, ...barStyle }} 
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-label={`${title} ${score.originalString}`}
        ></div>
      </div>
       <span className="text-xxs text-dashboard-text-secondary/80 mt-0.5 self-end">
        ({isHigherBetter ? "Higher" : "Lower"} is better)
      </span>
    </div>
  );
};


const InfoCard: React.FC<{ title: string; value: string | undefined | null; unit?: string; className?: string, accentColorClass?: string, subText?: string; subTextColorClass?: string, textClass?: string, titleClass?: string }> = 
    ({ title, value, unit, className, accentColorClass = 'text-dashboard-accent-teal', subText, subTextColorClass = 'text-dashboard-text-secondary', textClass="text-xl", titleClass="text-xs" }) => (
  <div className={`p-3 text-center ${className}`}> 
    <h4 className={`${titleClass} font-semibold text-dashboard-text-secondary mb-1 uppercase tracking-wider`}>{title}</h4>
    <p className={`${textClass} font-bold gauge-text ${accentColorClass}`}>
      {value || 'N/A'} {unit && value && value !== 'N/A' ? unit : ''}
    </p>
    {subText && <p className={`text-xxs ${subTextColorClass} mt-0.5`}>{subText}</p>}
  </div>
);


const WrinkleBarChart: React.FC<{ wrinkles: WrinklesFineLinesDetailed }> = ({ wrinkles }) => {
  const wrinkleData = [
    { name: "Forehead", score: parseScoreValue(wrinkles.foreheadLines?.prominence, 0, 5, "Forehead Lines Prominence") },
    { name: "Glabella", score: parseScoreValue(wrinkles.glabellarLines?.prominence, 0, 5, "Glabellar Lines Prominence") },
    { name: "Crow's Feet", score: parseScoreValue(wrinkles.crowsFeet?.prominence, 0, 5, "Crow's Feet Prominence") },
    { name: "Nasolabial", score: parseScoreValue(wrinkles.nasolabialFolds?.prominence, 0, 5, "Nasolabial Folds Prominence") },
    { name: "Perioral", score: parseScoreValue(wrinkles.perioralLines?.prominence, 0, 5, "Perioral Lines Prominence") },
  ].filter(w => w.score.value > 0 || w.score.originalString.toLowerCase() !== 'n/a'); 

  if(wrinkleData.length === 0) {
    return <p className="text-dashboard-text-secondary text-sm text-center py-4">No significant wrinkles detected for detailed charting.</p>
  }
  const maxValue = 5; 

  return (
    <div className="space-y-3">
      {wrinkleData.map((item) => {
        const barColorHex = getWrinkleProminenceColorHex(item.score.value, item.score.max);
        const stops = getScoreGradientStops(barColorHex);
        return (
            <div key={item.name} className="flex items-center" aria-label={`${item.name} prominence: ${item.score.originalString}`}>
            <span className="text-xs text-dashboard-text-secondary w-1/4 pr-2 text-right">{item.name}</span>
            <div className="w-3/4 bg-slate-950/90 border border-slate-700/70 rounded-sm h-4 flex items-center overflow-hidden">
                <div
                className="h-full rounded-sm transition-all duration-1000 ease-out flex items-center justify-center text-center w-full gauge-color-pulse"
                style={{
                  width: `${Math.max(2,(item.score.value / maxValue) * 100)}%`,
                  ...buildWaveGradientCss(stops),
                }} 
                >
                </div>
            </div>
            </div>
        );
    })}
    </div>
  );
};

const FitzpatrickScaleDisplay: React.FC<{ fitzpatrick: FitzpatrickSunSafety }> = ({ fitzpatrick }) => {
  const types = [
    { type: "I", bgColorHex: "#F5EFE4", textColorClass: "text-slate-800" },
    { type: "II", bgColorHex: "#EADDCF", textColorClass: "text-slate-800" },
    { type: "III", bgColorHex: "#DDC6AD", textColorClass: "text-slate-800" },
    { type: "IV", bgColorHex: "#B59A7F", textColorClass: "text-white" },
    { type: "V", bgColorHex: "#8C6D5A", textColorClass: "text-white" },
    { type: "VI", bgColorHex: "#523E37", textColorClass: "text-white" }
  ];
  const estimatedTypeCleaned = fitzpatrick.estimatedFitzpatrickType?.match(/Type\s*([IVX]+)/i)?.[1]?.toUpperCase() || "";
  
  return (
    <div className="mt-2">
      <div className="flex justify-around mb-2 gap-1">
        {types.map(item => (
          <div
            key={item.type}
            style={{ backgroundColor: item.bgColorHex }}
            className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border-2 transition-all duration-300
                        ${estimatedTypeCleaned === item.type ? 'border-fitzpatrick-selected-border ring-2 ring-fitzpatrick-selected-border scale-110' : 'border-transparent hover:opacity-80'}`}
            aria-selected={estimatedTypeCleaned === item.type}
            role="option"
          >
            <span className={`font-bold text-sm sm:text-base gauge-text ${item.textColorClass} ${estimatedTypeCleaned === item.type ? '' : 'opacity-75'}`}>{item.type}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-center text-dashboard-text-secondary mt-1">Estimated: {fitzpatrick.estimatedFitzpatrickType || "N/A"}</p>
      {fitzpatrick.skinColorObservations && <p className="text-xs text-center text-dashboard-text-secondary mt-1">Observation: {fitzpatrick.skinColorObservations}</p>}
      {fitzpatrick.recommendedSPF && <p className="text-xs text-center text-dashboard-text-secondary mt-1">Recommended SPF: {fitzpatrick.recommendedSPF}</p>}
      <div className="mt-4 space-y-3">
        {fitzpatrick.sunburnLikelihoodScore && (
            <MiniGauge 
                score={parseScoreValue(fitzpatrick.sunburnLikelihoodScore, 0, 5, "Sunburn Likelihood Score")}
                title="Sunburn Likelihood"
            />
        )}
      </div>
    </div>
  );
};

const LongevityBarGraph: React.FC<{ yearsLived: number; yearsRemaining: number; className?: string }> = ({
    yearsLived,
    yearsRemaining,
    className = "", 
  }) => {
    if (yearsLived < 0 || yearsRemaining < 0 || (yearsLived === 0 && yearsRemaining === 0)) {
      return <p className={`text-xs text-dashboard-text-secondary ${className}`}>Insufficient data for Longevity bar.</p>;
    }
  
    const totalProjected = yearsLived + yearsRemaining;
    const livedPercent = totalProjected > 0 ? (yearsLived / totalProjected) * 100 : 0;
    const leftPercent = totalProjected > 0 ? (yearsRemaining / totalProjected) * 100 : (yearsLived > 0 ? 0 : 100);
  
    return (
      <div className={`w-full mt-1 ${className}`}>
        <div className="flex h-4 text-xs rounded overflow-hidden bg-slate-950">
          {livedPercent > 0 && (
            <div
              style={{ width: `${livedPercent}%` }}
              className="bg-dashboard-accent-orange flex items-center justify-center text-white font-semibold transition-all duration-1000 ease-out"
              title={`Lived: ${yearsLived.toFixed(0)} yrs (${livedPercent.toFixed(0)}%)`}
              aria-label={`Lived: ${yearsLived.toFixed(0)} years, ${livedPercent.toFixed(0)} percent`}
            >
            </div>
          )}
          {leftPercent > 0 && (
            <div
              style={{ width: `${leftPercent}%` }}
              className="bg-emerald-500 flex items-center justify-center text-white font-semibold transition-all duration-1000 ease-out"
              title={`Est. Left: ${yearsRemaining.toFixed(0)} yrs (${leftPercent.toFixed(0)}%)`}
              aria-label={`Estimated Left: ${yearsRemaining.toFixed(0)} years, ${leftPercent.toFixed(0)} percent`}
            >
            </div>
          )}
        </div>
        <div className="flex justify-between text-xs mt-0.5 px-0.5">
          <span className="text-dashboard-accent-orange font-semibold">Lived: {yearsLived.toFixed(0)} yrs ({livedPercent.toFixed(0)}%)</span>
          <span className="text-emerald-400 font-semibold">Est. Left: {yearsRemaining.toFixed(0)} yrs ({leftPercent.toFixed(0)}%)</span>
        </div>
      </div>
    );
};


const Panel: React.FC<{title: string; children: React.ReactNode; className?: string; gridSpan?: string; titleColor?: string; shadowRGB?: string; icon?: React.ReactNode}> = 
    ({title, children, className, gridSpan = "md:col-span-1", titleColor = 'var(--dashboard-accent-teal)', shadowRGB = '0, 245, 212', icon}) => (
    <div 
        className={`dashboard-panel ${gridSpan} ${className}`}
        style={{ '--title-color': titleColor, '--shadow-color': shadowRGB } as React.CSSProperties}
    >
        <h3 className={`dashboard-panel-title flex items-center`}>
            {icon && <span className="mr-2 text-lg">{icon}</span>}
            {title}
        </h3>
        {children}
    </div>
);

const SpeculativeDeductionItem: React.FC<{ 
    label: string; 
    value: string; 
    certaintyScoreString?: string; 
    accentColorClass?: string;
}> = ({ label, value, certaintyScoreString, accentColorClass = 'text-dashboard-text' }) => {
    const certaintyScore = certaintyScoreString ? parseScoreValue(certaintyScoreString, 0, 100, `${label} Certainty`) : null;
    return (
        <div className="py-2 px-1 border-b border-dashboard-border/50">
            <div className="flex justify-between items-start">
                <div className="flex-grow">
                    <h5 className="text-xs font-semibold text-dashboard-text-secondary uppercase tracking-wider">{label}</h5>
                    <p className={`text-sm ${accentColorClass} mt-0.5`}>{value}</p>
                </div>
            </div>
            {certaintyScore && (
              <MiniGauge
                score={certaintyScore}
                title="Certainty"
                tierLabel={getCertaintyLevelLabel(certaintyScore)}
                className="mt-1"
              />
            )}
        </div>
    );
};


const ReportDisplay: React.FC<ReportDisplayProps> = ({ report }) => { 
  const {
    overallSummary,
    ageYouthfulness,
    wrinklesFineLines,
    pigmentationIrregularities,
    skinTextureSurfaceIrregularities,
    visibleRednessVascularity,
    fitzpatrickSunSafety,
    facialFindings, 
    additionalObservations,
  } = report;

  const aiScore = parseScoreValue(overallSummary?.AIAestheticsScore, 0, 100, "AI Aesthetics Score");

  const neutralAbsentPhrases = ["none observed", "unremarkable", "n/a", "not detected", "no significant findings", "not enough visual information"];
  const shouldDisplayFinding = (value: string | undefined | null): boolean => {
    if (!value) return false;
    const lowerValue = value.toLowerCase();
    if (lowerValue === 'n/a') return false;
    if (lowerValue.includes('not suitable for detailed facial analysis')) return true; // Always show if image is unsuitable
    return !neutralAbsentPhrases.some(phrase => lowerValue.includes(phrase));
  };
  
  const coreFindingAlwaysDisplay = (value: string | undefined | null): boolean => {
      return !!value && value.toLowerCase() !== 'n/a';
  };

  const formatObservationLabel = (key: string): string => {
    if (key === 'estimatedLifeExpectancy') return "Longevity";
    if (key === 'genderPresentationVisualScale') return "Gender";
    if (key === 'estimatedWeightVisual') return "Weight Estimate";
    return key
      .replace(/([A-Z])/g, ' $1') 
      .replace(/^./, (str) => str.toUpperCase()) 
      .replace(/Visual Cues$/, '(Visual Cues)') 
      .replace(/Visual$/, '(Visual)')
      .replace(/Certainty Score$/, 'Certainty')
      .trim();
  };

  const orderedSpeculativeDeductions: { 
      key: string; 
      value: string; 
      certaintyKey?: string; 
      certaintyValue?: string, 
      longevityData?: {lived: number, remaining: number} 
  }[] = [];
  let parsedFacialAgeNum: number | null = null;

  if (overallSummary?.estimatedFacialAge) {
    parsedFacialAgeNum = parseFacialAge(overallSummary.estimatedFacialAge);
  }

  if (additionalObservations) {
    if (shouldDisplayFinding(additionalObservations.estimatedLifeExpectancy)) {
      const remainingLifespan = parseLifeExpectancyRemaining(additionalObservations.estimatedLifeExpectancy);
      let longevityDataForBar;
      if (parsedFacialAgeNum !== null && remainingLifespan !== null) {
          longevityDataForBar = { lived: parsedFacialAgeNum, remaining: remainingLifespan.avg };
      }
      orderedSpeculativeDeductions.push({
        key: 'estimatedLifeExpectancy',
        value: additionalObservations.estimatedLifeExpectancy!,
        certaintyKey: 'estimatedLifeExpectancyCertaintyScore',
        certaintyValue: additionalObservations.estimatedLifeExpectancyCertaintyScore,
        longevityData: longevityDataForBar
      });
    }

    if (additionalObservations.genderPresentationVisualScale && additionalObservations.genderPresentationVisualScaleCertaintyScore) {
      const certainty = parseScoreValue(additionalObservations.genderPresentationVisualScaleCertaintyScore, 0, 100, "Certainty");
      if (certainty.value > 25) {
        orderedSpeculativeDeductions.push({
          key: 'genderPresentationVisualScale',
          value: additionalObservations.genderPresentationVisualScale,
          certaintyKey: 'genderPresentationVisualScaleCertaintyScore',
          certaintyValue: additionalObservations.genderPresentationVisualScaleCertaintyScore,
        });
      }
    }

    Object.entries(additionalObservations).forEach(([key, value]) => {
      if (key === 'estimatedLifeExpectancy' || key === 'estimatedLifeExpectancyCertaintyScore' ||
          key === 'genderPresentationVisualScale' || key === 'genderPresentationVisualScaleCertaintyScore' || 
          key.endsWith('CertaintyScore') || !shouldDisplayFinding(value as string)) {
        return;
      }
      const certaintyKey = `${key}CertaintyScore` as keyof AdditionalObservations;
      const certaintyValue = additionalObservations[certaintyKey];
      
      if (certaintyValue) {
          const certainty = parseScoreValue(certaintyValue, 0, 100, "Certainty");
          if (certainty.value > 25) {
              orderedSpeculativeDeductions.push({ key, value: value as string, certaintyKey, certaintyValue });
          }
      } else { 
           orderedSpeculativeDeductions.push({ key, value: value as string });
      }
    });
  }


  return (
    <div className="font-rajdhani text-dashboard-text space-y-6">
      {overallSummary && (
        <div className="dashboard-panel flex flex-col sm:flex-row items-center justify-around p-6 space-y-4 sm:space-y-0 sm:space-x-6" style={{'--shadow-color': '0, 245, 212'} as React.CSSProperties}>
          <Gauge 
            score={aiScore} 
            size={160} 
            strokeWidth={14} 
            title="AI Aesthetics Score"
          />
          <div className="text-center sm:text-left space-y-3">
            <InfoCard title="Estimated Facial Age" value={overallSummary.estimatedFacialAge} className="bg-transparent shadow-none border-none p-0 !text-center sm:!text-left" accentColorClass="text-dashboard-accent-teal"/>
            {overallSummary.keyStrengths && overallSummary.keyStrengths.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-dashboard-text-secondary mt-2 uppercase">Key Strengths:</h4>
                <ul className="list-disc list-inside text-xs text-dashboard-text-secondary pl-4">
                  {overallSummary.keyStrengths.slice(0,3).map((item, idx) => <li key={idx}>{item}</li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {facialFindings && (
        <Panel title="Facial Findings" gridSpan="md:col-span-2 lg:col-span-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3">
            {coreFindingAlwaysDisplay(facialFindings.eyeColor) && <InfoCard 
              title="Eye Color" 
              value={facialFindings.eyeColor} 
              subText={facialFindings.eyeColorPopulationPercentage}
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass={getColorClassForAttribute(facialFindings.eyeColor)}
              textClass="text-sm" titleClass="text-xxs"
            />}
            {coreFindingAlwaysDisplay(facialFindings.hairColor) && <InfoCard 
              title="Hair Color" 
              value={facialFindings.hairColor} 
              subText={facialFindings.hairColorPopulationPercentage}
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass={getColorClassForAttribute(facialFindings.hairColor)}
              textClass="text-sm" titleClass="text-xxs"
            />}
            {coreFindingAlwaysDisplay(facialFindings.generalFaceShape) && <InfoCard 
              title="General Face Shape" 
              value={facialFindings.generalFaceShape} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-dashboard-accent-green"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.imageRealismAssessment) && <InfoCard 
              title="Image Realism" 
              value={facialFindings.imageRealismAssessment} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass={facialFindings.imageRealismAssessment?.toLowerCase().includes("natural photograph") ? "text-emerald-400" : "text-purple-400"}
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.facialHair) && <InfoCard 
              title="Facial Hair" 
              value={facialFindings.facialHair} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-sky-400"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.hairlineRecessionBaldness) && <InfoCard 
              title="Hairline / Baldness" 
              value={facialFindings.hairlineRecessionBaldness} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-purple-400"
              textClass="text-sm" titleClass="text-xxs"
            />}
             {shouldDisplayFinding(facialFindings.visibleScarsOverview) && <InfoCard 
              title="Visible Scars Overview" 
              value={facialFindings.visibleScarsOverview} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-rose-400"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.visibleMolesOverview) && <InfoCard 
              title="Visible Moles Overview" 
              value={facialFindings.visibleMolesOverview} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-amber-300"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.visibleBruises) && <InfoCard 
              title="Visible Bruises" 
              value={facialFindings.visibleBruises} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-indigo-400"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.darkCirclesOverview) && <InfoCard 
              title="Dark Circles Overview" 
              value={facialFindings.darkCirclesOverview} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-slate-300"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.acnePresenceAndType) && <InfoCard 
              title="Acne Presence & Type" 
              value={facialFindings.acnePresenceAndType} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-amber-300"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.acneSeverityCount) && <InfoCard 
              title="Acne Severity & Count" 
              value={facialFindings.acneSeverityCount} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-orange-400"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {(() => {
              const lesionsText = getFacialLesionsDisplay(facialFindings);
              return (
                <InfoCard
                  title="Facial Lesions or Rashes"
                  value={lesionsText}
                  className="bg-transparent shadow-none border-none p-0 !text-left"
                  accentColorClass={lesionsText === 'None' ? 'text-emerald-400' : 'text-rose-400'}
                  textClass="text-sm"
                  titleClass="text-xxs"
                />
              );
            })()}
            {shouldDisplayFinding(facialFindings.visibleDehydrationSigns) && <InfoCard 
              title="Dehydration Signs" 
              value={facialFindings.visibleDehydrationSigns} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-sky-400"
              textClass="text-sm" titleClass="text-xxs"
            />}
            {shouldDisplayFinding(facialFindings.visualOiliness) && <InfoCard 
              title="Visual Oiliness" 
              value={facialFindings.visualOiliness} 
              className="bg-transparent shadow-none border-none p-0 !text-left" 
              accentColorClass="text-emerald-400"
              textClass="text-sm" titleClass="text-xxs"
            />}
          </div>
        </Panel>
      )}

      {ageYouthfulness && (
        <Panel title="Youthfulness">
          <InfoCard title="Visual Age Estimate" value={ageYouthfulness.estimatedFacialAgeVisual} className="mb-3 bg-transparent shadow-none border-none p-0 !text-left" accentColorClass="text-dashboard-accent-teal"/>
          <MiniGauge score={parseScoreValue(ageYouthfulness.visualYouthfulnessIndex, 0, 100, "Visual Youthfulness Index")} title="Youthfulness Index" className="mb-2"/>
          <MiniGauge 
            score={parseScoreValue(ageYouthfulness.skinLuminosityRadiance, 0, 5, "Skin Luminosity/Radiance")} 
            title="Luminosity/Radiance"
          />
          {ageYouthfulness.assessment && <p className="text-xs text-dashboard-text-secondary mt-3 block">{ageYouthfulness.assessment}</p>}
        </Panel>
      )}

      {wrinklesFineLines && (
        <Panel title="Wrinkles & Lines" gridSpan="md:col-span-1 lg:col-span-1"> 
            <div className="flex flex-col items-center space-y-4">
                <Gauge score={parseScoreValue(wrinklesFineLines.overallWrinkleProminenceIndex,0,5, "Overall Wrinkle Prominence Index")} size={100} strokeWidth={8} title="Overall Prominence"/>
                <MiniGauge 
                    score={parseScoreValue(wrinklesFineLines.visibleSkinLaxityScore, 0, 100, "Visible Skin Firmness Score")} 
                    title="Visible Skin Firmness" 
                    className="w-full"
                />
            </div>
            <div className="mt-4">
                <WrinkleBarChart wrinkles={wrinklesFineLines} />
            </div>
        </Panel>
      )}
      
      {pigmentationIrregularities && (
         <Panel title="Pigmentation">
            <Gauge score={parseScoreValue(pigmentationIrregularities.overallPigmentationUniformityScore,0,100, "Overall Pigmentation Uniformity Score")} size={100} strokeWidth={8} title="Uniformity Score"/>
            <MiniGauge score={parseScoreValue(pigmentationIrregularities.visibleDiscolorationSeverityIndex,0,5, "Visible Discoloration Severity Index")} title="Discoloration Severity" className="mt-4"/>
            <p className="text-xs text-dashboard-text-secondary mt-2">Sunspots: {pigmentationIrregularities.sunspotsLentigines || "None observed"}</p>
            <p className="text-xs text-dashboard-text-secondary mt-1">Melasma-like: {pigmentationIrregularities.melasmaLikePigmentation || "None observed"}</p>
            <p className="text-xs text-dashboard-text-secondary mt-1">PIH / Freckles: {pigmentationIrregularities.postInflammatoryHyperpigmentation || "None"} / {pigmentationIrregularities.freckles || "None"}</p>
         </Panel>
      )}

      {skinTextureSurfaceIrregularities && (
        <Panel title="Skin Texture">
            <Gauge score={parseScoreValue(skinTextureSurfaceIrregularities.overallSkinTextureSmoothnessScore, 0, 100, "Overall Skin Texture Smoothness Score")} size={100} strokeWidth={8} title="Smoothness Score"/>
            <MiniGauge score={parseScoreValue(skinTextureSurfaceIrregularities.surfaceRoughnessIndex, 0, 100, "Surface Roughness Index")} title="Roughness Index" className="mt-4"/>
            <p className="text-xs text-dashboard-text-secondary mt-2">Pore Visibility: {skinTextureSurfaceIrregularities.poreVisibility || "N/A"}</p>
            <p className="text-xs text-dashboard-text-secondary mt-1">Acne Scars: {skinTextureSurfaceIrregularities.visibleScars?.acneScars || "None observed"}</p>
            <p className="text-xs text-dashboard-text-secondary mt-1">Surgical/Traumatic Scars: {skinTextureSurfaceIrregularities.visibleScars?.surgicalTraumaticScars || "None observed"}</p>
        </Panel>
      )}
      
      {visibleRednessVascularity && (
        <Panel title="Redness & Vascularity">
            <Gauge score={parseScoreValue(visibleRednessVascularity.overallVisibleRednessIndex, 0, 5, "Overall Visible Redness Index")} size={100} strokeWidth={8} title="Overall Redness"/>
            <p className="text-xs text-dashboard-text-secondary mt-2">Generalized Erythema: {visibleRednessVascularity.generalizedErythema || "None observed"}</p>
            <p className="text-xs text-dashboard-text-secondary mt-1">Visible Capillaries: {visibleRednessVascularity.visibleCapillariesTelangiectasias || "None observed"}</p>
            <p className="text-xs text-dashboard-text-secondary mt-1">Inflammation Signs: {visibleRednessVascularity.inflammationIndicatorsVisible || "None observed"}</p>
        </Panel>
      )}

      {fitzpatrickSunSafety && (
        <Panel title="Fitzpatrick & Sun Safety" gridSpan="md:col-span-1 lg:col-span-1">
            <FitzpatrickScaleDisplay fitzpatrick={fitzpatrickSunSafety} />
            <MiniGauge 
                score={parseScoreValue(fitzpatrickSunSafety.observedPhotoagingLevel, 0, 4, "Photoaging Level")}
                title="Photoaging Level"
                className="mt-4"
            />
            <p className="text-xs text-dashboard-text-secondary mt-3">Advice: {fitzpatrickSunSafety.sunProtectionAdvice || "N/A"}</p>
        </Panel>
      )}

      {orderedSpeculativeDeductions.length > 0 && (
            <Panel 
                title="Speculative Deductions" 
                gridSpan="md:col-span-2 lg:col-span-3"
                titleColor="var(--dashboard-accent-orange)"
                shadowRGB="255, 140, 0"
                icon={
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                    </svg>
                }
            >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                    {orderedSpeculativeDeductions.map((obs) => {
                        if (obs.key === 'estimatedLifeExpectancy') {
                            const ageOfDeath = computeEstimatedAgeOfDeath(parsedFacialAgeNum, obs.value);
                            const certParsed = obs.certaintyValue
                              ? parseScoreValue(obs.certaintyValue, 0, 100, `${formatObservationLabel(obs.key)} Certainty`)
                              : null;
                            return (
                                <div key={obs.key} className="py-2 px-1 border-b border-dashboard-border/50 sm:col-span-1"> {/* Ensure it takes one column */}
                                    <div className="flex justify-between items-start">
                                        <div className="flex-grow">
                                            <h5 className="text-xs font-semibold text-dashboard-text-secondary uppercase tracking-wider">{formatObservationLabel(obs.key)}</h5>
                                            <p className={`text-sm ${obs.key === 'estimatedLifeExpectancy' ? 'text-dashboard-accent-blue' : 'text-dashboard-text'} mt-0.5`}>{obs.value}</p>
                                            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 mt-1">
                                              {parsedFacialAgeNum !== null && (
                                                <p className="text-xs text-dashboard-text-secondary">Facial Age: {parsedFacialAgeNum.toFixed(0)} yrs</p>
                                              )}
                                              {ageOfDeath && (
                                                <p className="text-sm font-bold text-dashboard-accent-teal gauge-text">
                                                  Est. Age of Death: {ageOfDeath.formatted}
                                                </p>
                                              )}
                                            </div>
                                        </div>
                                    </div>
                                    {obs.longevityData && (
                                        <div className="mt-1 w-full"> {/* Ensure LongevityBarGraph container is full width */}
                                            <LongevityBarGraph yearsLived={obs.longevityData.lived} yearsRemaining={obs.longevityData.remaining} className="w-full" />
                                        </div>
                                    )}
                                    {certParsed && (
                                        <MiniGauge 
                                            score={certParsed} 
                                            title="Certainty" 
                                            tierLabel={getCertaintyLevelLabel(certParsed)}
                                            className="mt-1" 
                                        />
                                    )}
                                </div>
                            );
                        } else {
                            return (
                                <SpeculativeDeductionItem 
                                    key={obs.key} 
                                    label={formatObservationLabel(obs.key)} 
                                    value={obs.value}
                                    certaintyScoreString={obs.certaintyValue}
                                />
                            );
                        }
                    })}
                </div>
            </Panel>
        )}
      
    </div>
    </div>
  );
};

export default ReportDisplay;