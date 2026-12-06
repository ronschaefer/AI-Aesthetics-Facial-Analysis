
// utils.ts

import { WrinklesFineLinesDetailed, WrinkleAreaDetail, FitzpatrickSunSafety, FacialFindings } from './types';


export interface ParsedScore {
  value: number;
  max: number;
  label: string;
  originalString: string;
  isHigherBetter: boolean;
}

export const parseFacialAge = (ageString: string | undefined | null): number | null => {
    if (!ageString) return null;
    // Try "X-Y Years" or "X Years"
    let match = ageString.match(/(\d+)(?:-(\d+))?\s*Years/i);
    if (match) {
        const age1 = parseInt(match[1], 10);
        const age2 = match[2] ? parseInt(match[2], 10) : null;
        return age2 ? (age1 + age2) / 2 : age1;
    }
    // Try "Around X"
    match = ageString.match(/Around\s*(\d+)/i);
    if (match) {
        return parseInt(match[1], 10);
    }
    // Try just a number
    match = ageString.match(/^(\d+)$/);
    if (match) {
        return parseInt(match[1], 10);
    }
    // Try "Late 20s", "Mid 30s", etc.
    match = ageString.match(/(Early|Mid|Late)\s*(\d+)s/i);
    if (match) {
        const baseAge = parseInt(match[2], 10);
        if (match[1].toLowerCase() === 'early') return baseAge + 2; // e.g., Early 20s -> 22
        if (match[1].toLowerCase() === 'mid') return baseAge + 5;   // e.g., Mid 20s -> 25
        if (match[1].toLowerCase() === 'late') return baseAge + 8;  // e.g., Late 20s -> 28
    }
    return null;
};

export const parseLifeExpectancyRemaining = (expectancyString: string | undefined | null): {min: number, max: number, avg: number} | null => {
    if (!expectancyString) return null;

    // Priority 1: Look for "Est. Lifespan Remaining: X-Y Years" (visual cues)
    const estRemainingRangeMatch = expectancyString.match(/Est\. Lifespan Remaining:\s*(\d+)-(\d+)\s*Years/i);
    if (estRemainingRangeMatch) {
        const min = parseInt(estRemainingRangeMatch[1], 10);
        const max = parseInt(estRemainingRangeMatch[2], 10);
        return { min, max, avg: (min + max) / 2 };
    }

    // Priority 2: Look for "conditional remaining life expectancy of ~XX years" (actuarial)
    const conditionalMatch = expectancyString.match(/conditional remaining life expectancy of\s*~\s*(\d+(?:\.\d+)?)\s*years/i);
    if (conditionalMatch && conditionalMatch[1]) {
        const val = parseFloat(conditionalMatch[1]);
        return { min: val, max: val, avg: val };
    }
    
    // Priority 3: Look for a general "X-Y Years" (might be part of the visual adjustment without the prefix or the primary way it's stated if others missing)
    const rangeMatch = expectancyString.match(/(\d+)-(\d+)\s*Years/i);
    if (rangeMatch) {
        const min = parseInt(rangeMatch[1], 10);
        const max = parseInt(rangeMatch[2], 10);
        return { min, max, avg: (min + max) / 2 };
    }

    // Priority 4: Look for a general "X Years" (could be a fallback for conditional or visual adjustment if only one number is given)
    const singleMatch = expectancyString.match(/(\d+(?:\.\d+)?)\s*Years/i); // Allow float for cases like "23.3 years"
     if (singleMatch && singleMatch[1]) {
        const val = parseFloat(singleMatch[1]);
        return { min: val, max: val, avg: val };
    }

    return null;
};

export interface EstimatedAgeOfDeath {
  avgAge: number;
  margin: number;
  minAge: number;
  maxAge: number;
  formatted: string;
}

export const computeEstimatedAgeOfDeath = (
  facialAgeYears: number | null,
  expectancyString: string | undefined | null
): EstimatedAgeOfDeath | null => {
  if (facialAgeYears === null || !Number.isFinite(facialAgeYears) || facialAgeYears <= 0) {
    return null;
  }

  // Priority 1: Explicit "Est. Age of/at Death: XX +/- Y years" or "XX ± Y years"
  const explicitDeathMatch = expectancyString?.match(/Est\.?\s*Age\s*(?:of|at)\s*Death:\s*(\d+(?:\.\d+)?)\s*(?:\+\/-|±)\s*(\d+(?:\.\d+)?)/i);
  if (explicitDeathMatch) {
    const avgAge = Math.round(parseFloat(explicitDeathMatch[1]));
    const margin = Math.max(1, Math.round(parseFloat(explicitDeathMatch[2])));
    return {
      avgAge,
      margin,
      minAge: avgAge - margin,
      maxAge: avgAge + margin,
      formatted: `${avgAge} +/- ${margin} years`,
    };
  }

  // Priority 2: Explicit "Est. Age of/at Death: MIN-MAX years" range
  const explicitRangeMatch = expectancyString?.match(/Est\.?\s*Age\s*(?:of|at)\s*Death:\s*(\d+(?:\.\d+)?)\s*[-–to]+\s*(\d+(?:\.\d+)?)/i);
  if (explicitRangeMatch) {
    const minVal = parseFloat(explicitRangeMatch[1]);
    const maxVal = parseFloat(explicitRangeMatch[2]);
    const avgAge = Math.round((minVal + maxVal) / 2);
    const margin = Math.max(1, Math.round(Math.abs(maxVal - minVal) / 2));
    return {
      avgAge,
      margin,
      minAge: avgAge - margin,
      maxAge: avgAge + margin,
      formatted: `${avgAge} +/- ${margin} years`,
    };
  }

  const remaining = parseLifeExpectancyRemaining(expectancyString);
  if (!remaining) return null;

  const avgAge = Math.round(facialAgeYears + remaining.avg);
  const minRaw = Math.round(facialAgeYears + remaining.min);
  const maxRaw = Math.round(facialAgeYears + remaining.max);
  const halfSpan = Math.round((maxRaw - minRaw) / 2);

  // Check if any +/- margin was mentioned anywhere else in the string
  const anyMarginMatch = expectancyString?.match(/(?:\+\/-|±)\s*(\d+(?:\.\d+)?)/);
  const parsedAnyMargin = anyMarginMatch ? Math.max(1, Math.round(parseFloat(anyMarginMatch[1]))) : null;
  const margin = halfSpan > 0 ? halfSpan : parsedAnyMargin ?? Math.max(2, Math.round(remaining.avg * 0.12));

  return {
    avgAge,
    margin,
    minAge: avgAge - margin,
    maxAge: avgAge + margin,
    formatted: `${avgAge} +/- ${margin} years`,
  };
};

export const getCertaintyLevelLabel = (score: ParsedScore | null | undefined): 'Low' | 'Medium' | 'High' => {
  if (!score || !Number.isFinite(score.value)) return 'Low';
  const pct = score.max > 0 ? (score.value / score.max) * 100 : score.value;
  if (pct >= 70) return 'High';
  if (pct >= 40) return 'Medium';
  return 'Low';
};


export const parseScoreValue = (scoreString: string | undefined | null, defaultVal = 0, defaultMax = 100, scoreTitleHint?: string): ParsedScore => {
  if (!scoreString) return { value: defaultVal, max: defaultMax, label: 'N/A', originalString: 'N/A', isHigherBetter: defaultMax === 100 };

  let value = defaultVal;
  let max = defaultMax;
  let label = scoreString;
  let isHigherBetter = true; 
  const originalInputString = scoreString;
  const scoreStringLC = scoreString.toLowerCase();

  const scoreRegex = /(?:([\w\s-]+)\s*\()?(\d+(?:\.\d+)?)(?:\s*[\/%]\s*(\d+(?:\.\d+)?)?)?\)?/i;
  const match = scoreString.match(scoreRegex);

  if (match) {
    const matchedLabel = match[1]?.trim();
    const matchedValue = parseFloat(match[2]);
    const matchedMax = match[3] ? parseFloat(match[3]) : (scoreString.includes('%') ? 100 : null);

    value = matchedValue;
    if (matchedMax !== null) {
      max = matchedMax;
    } else if (scoreStringLC.includes('/5')) { 
        max = 5;
    } else if (scoreStringLC.includes('/4')) { 
        max = 4;
    }
    
    label = matchedLabel || scoreString.split('(')[0].trim() || (max === 100 ? `${value}%` : `${value}/${max}`);
     if (matchedLabel && (max === 100 || max === 5 || max === 4)) { 
        label = matchedLabel;
    } else if (max === 100 && !label.includes('%')) {
        label = `${value}%`;
    } else if (!label.includes('/') && max !==0 && max !== 100) { 
        label = `${value}/${max}`;
    }
  } else {
    label = originalInputString; 

    if (scoreTitleHint?.toLowerCase().includes("luminosity") || scoreTitleHint?.toLowerCase().includes("radiance")) {
        max = 5; 
        isHigherBetter = true;
        if (scoreStringLC.includes("excellent") || scoreStringLC.includes("very radiant") || scoreStringLC.includes("very luminous")) value = 4.5;
        else if (scoreStringLC.includes("good") || scoreStringLC.includes("radiant") || scoreStringLC.includes("luminous")) value = 3.5;
        else if (scoreStringLC.includes("fair") || scoreStringLC.includes("average")) value = 2.5;
        else if (scoreStringLC.includes("dull") || scoreStringLC.includes("lackluster") || scoreStringLC.includes("poor")) value = 1.5;
        else value = 2; 
    } else if (scoreTitleHint?.toLowerCase().includes("surface roughness index")) {
        max = 100; 
        isHigherBetter = true;
        if (scoreStringLC.includes("very smooth") || scoreStringLC.includes("excellent smoothness")) value = 90;
        else if (scoreStringLC.includes("smooth") || scoreStringLC.includes("good smoothness")) value = 75;
        else if (scoreStringLC.includes("slightly rough") || scoreStringLC.includes("somewhat rough") || scoreStringLC.includes("minor irregularities")) value = 50;
        else if (scoreStringLC.includes("rough") || scoreStringLC.includes("significant roughness") || scoreStringLC.includes("flakiness")) value = 25;
        else value = 60; 
    } else if (scoreTitleHint?.toLowerCase().includes("photoaging level") || scoreTitleHint?.toLowerCase().includes("melanoma risk") || scoreTitleHint?.toLowerCase().includes("sunburn likelihood")) {
        isHigherBetter = false; 
        if (scoreTitleHint?.toLowerCase().includes("photoaging level")) max = 4;
        else max = 5; 

        if (scoreStringLC.includes("severe") || scoreStringLC.includes("very high")) value = max;
        else if (scoreStringLC.includes("significant") || scoreStringLC.includes("high")) value = max * 0.8;
        else if (scoreStringLC.includes("moderate")) value = max * 0.6;
        else if (scoreStringLC.includes("mild") || scoreStringLC.includes("low-moderate")) value = max * 0.4;
        else if (scoreStringLC.includes("none") || scoreStringLC.includes("very low") || scoreStringLC.includes("low")) value = max * 0.2;
        else value = max * 0.4; 
        label = scoreString; 
    } else if (scoreTitleHint?.toLowerCase().includes("visible skin firmness score")) {
        max = 100;
        isHigherBetter = true; 
        if (scoreStringLC.includes("very firm") || scoreStringLC.includes("excellent firmness")) value = 90;
        else if (scoreStringLC.includes("good") || scoreStringLC.includes("firm") || scoreStringLC.includes("well-maintained")) value = 75;
        else if (scoreStringLC.includes("moderate firmness") || scoreStringLC.includes("average firmness")) value = 60;
        else if (scoreStringLC.includes("some signs of reduced firmness") || scoreStringLC.includes("mild laxity")) value = 45;
        else if (scoreStringLC.includes("reduced firmness") || scoreStringLC.includes("laxity") || scoreStringLC.includes("sagging") || scoreStringLC.includes("loose")) value = 30;
        else value = 50; 
        label = scoreString;
    } else if (scoreTitleHint?.toLowerCase().includes("visible discoloration severity index")) {
        max = 5;
        isHigherBetter = false; 
        if (scoreStringLC.includes("severe") || scoreStringLC.includes("high") || scoreStringLC.includes("significant")) value = 4.5;
        else if (scoreStringLC.includes("moderate") || scoreStringLC.includes("noticeable")) value = 3;
        else if (scoreStringLC.includes("mild") || scoreStringLC.includes("low") || scoreStringLC.includes("faint")) value = 1.5;
        else if (scoreStringLC.includes("none observed") || scoreStringLC.includes("very low") || scoreStringLC.includes("minimal")) value = 0.5;
        else value = 1; 
        label = scoreString;
    } else if (scoreStringLC === 'low') {
      value = 1; max = 5; 
    } else if (scoreStringLC === 'mild') {
      value = 2; max = 5; 
    } else if (scoreStringLC === 'moderate') {
      value = 3; max = 5; 
    } else if (scoreStringLC === 'high' || scoreStringLC === 'severe') {
      value = 4.5; max = 5; 
    } else {
      value = defaultVal; 
      max = defaultMax;
    }
  }
  
  value = isNaN(value) ? defaultVal : value;
  max = isNaN(max) ? defaultMax : max;
  
  if (scoreTitleHint) {
    const hintLC = scoreTitleHint.toLowerCase();
    if (hintLC.includes("luminosity") || hintLC.includes("radiance") || hintLC.includes("firmness score") || hintLC.includes("aesthetics score") || hintLC.includes("youthfulness index") || hintLC.includes("uniformity score") || hintLC.includes("smoothness score") || hintLC.includes("surface roughness index") ) {
        isHigherBetter = true;
    } else if (hintLC.includes("prominence index") || hintLC.includes("severity index") || hintLC.includes("redness index") || hintLC.includes("photoaging level") || hintLC.includes("melanoma risk") || hintLC.includes("sunburn likelihood")) {
        isHigherBetter = false;
    }
  } else { 
      if (max === 5 || max === 4) isHigherBetter = false; 
      else if (max === 100) isHigherBetter = true;
  }

  let cleanLabel = label.split('(')[0].trim();
  if (cleanLabel === String(value) || cleanLabel === `${value}%` || cleanLabel === `${value}/${max}` || cleanLabel === `${value.toFixed(1)}/${max}`) {
    if (scoreTitleHint?.toLowerCase().includes("photoaging level") || scoreTitleHint?.toLowerCase().includes("melanoma risk") || scoreTitleHint?.toLowerCase().includes("sunburn likelihood")) cleanLabel = originalInputString;
    else if (max === 5 || max === 4) cleanLabel = "Level";
    else cleanLabel = "Score";
  }


  return { value, max, label: cleanLabel, originalString: scoreString, isHigherBetter };
};

export const getScoreHexColor = (parsedScore: ParsedScore): string => {
    let percentage = (parsedScore.value / (parsedScore.max === 0 ? 1 : parsedScore.max)) * 100;
    if (!parsedScore.isHigherBetter) {
      percentage = 100 - percentage;
    }
  
    if (percentage <= 25) return '#ef4444'; // Red-500
    if (percentage <= 50) return '#eab308'; // Yellow-500
    if (percentage <= 75) return '#60a5fa'; // dashboard-accent-blue
    return '#22c55e'; // Green-500
};

export const getWrinkleProminenceColorHex = (value: number, max: number): string => {
  if (max === 0) return '#22c55e'; 
  const normalizedValue = (value / max) * 5; 

  if (normalizedValue <= 1.5) return '#22c55e'; 
  if (normalizedValue <= 2.5) return '#60a5fa'; 
  if (normalizedValue <= 3.5) return '#ff8c00'; 
  return '#ef4444'; 
};

export const getScoreGradientStops = (
  hex: string
): { from: string; mid: string; crest: string; to: string } => {
  switch (hex.toLowerCase()) {
    case '#22c55e':
    case '#16a34a':
      return { from: '#15803d', mid: '#16a34a', crest: '#4ade80', to: '#22c55e' };
    case '#60a5fa':
    case '#0284c7':
    case '#2563eb':
      return { from: '#1d4ed8', mid: '#2563eb', crest: '#93c5fd', to: '#3b82f6' };
    case '#eab308':
    case '#ca8a04':
      return { from: '#a16207', mid: '#ca8a04', crest: '#fde047', to: '#eab308' };
    case '#ff8c00':
    case '#ea580c':
      return { from: '#c2410c', mid: '#ea580c', crest: '#fdba74', to: '#f97316' };
    case '#ef4444':
    case '#dc2626':
      return { from: '#991b1b', mid: '#dc2626', crest: '#fca5a5', to: '#ef4444' };
    default:
      return { from: '#0f766e', mid: '#0d9488', crest: '#5eead4', to: '#14b8a6' };
  }
};

export const buildWaveGradientCss = (stops: {
  from: string;
  mid: string;
  crest: string;
  to: string;
}): { backgroundImage: string; backgroundSize: string } => ({
  backgroundImage: `linear-gradient(90deg, ${stops.from} 0%, ${stops.mid} 12.5%, ${stops.crest} 25%, ${stops.to} 37.5%, ${stops.from} 50%, ${stops.mid} 62.5%, ${stops.crest} 75%, ${stops.to} 87.5%, ${stops.from} 100%)`,
  backgroundSize: '200% 100%',
});

export const getFacialLesionsDisplay = (findings?: FacialFindings | null): string => {
  if (!findings) return 'None';
  const neutralPattern =
    /^(?:none|none observed|unremarkable|n\/a|not detected|no significant findings|not enough visual information|no clear rosacea-like patterns detected\.?|no clear lesions(?: or rashes)?(?: detected| observed)?\.?)$/i;

  const primaryRaw = (findings.facialLesionsOrRashes || findings.rosaceaLikePatterns || '').trim();
  if (primaryRaw && !neutralPattern.test(primaryRaw)) {
    return primaryRaw;
  }

  const supplemental: string[] = [];
  const checkAndAdd = (label: string, val?: string) => {
    const clean = val?.trim();
    if (clean && !neutralPattern.test(clean) && !/^(?:none|no )/i.test(clean)) {
      supplemental.push(`${label}: ${clean}`);
    }
  };
  checkAndAdd('Acne', findings.acnePresenceAndType);
  checkAndAdd('Scars', findings.visibleScarsOverview);
  checkAndAdd('Moles', findings.visibleMolesOverview);
  checkAndAdd('Bruises', findings.visibleBruises);

  if (supplemental.length > 0) {
    return supplemental.join('; ');
  }
  return 'None';
};


export const generateHtmlMiniGauge = (
  title: string,
  score: ParsedScore,
  valueTextColor?: string,
  barColorHexOverride?: string,
  tierLabel?: 'Low' | 'Medium' | 'High'
): string => {
    const percentage = score.max === 0 ? 0 : (score.value / score.max) * 100;
    const barColorHex = barColorHexOverride || getScoreHexColor(score);
    const finalValueTextColor = valueTextColor || '#00f5d4'; 
    const tierBadgeColor =
      tierLabel === 'High' ? '#22c55e' : tierLabel === 'Medium' ? '#eab308' : '#f87171';
    const tierMarkup = tierLabel
      ? ` <span style="color: ${tierBadgeColor}; font-weight: 700;">(${tierLabel.toUpperCase()})</span>`
      : '';

    return `
      <div style="margin-bottom: 8px;">
        <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px;">
          <span style="font-size: 0.75rem; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em;">${title}${tierMarkup}</span>
          <span style="font-size: 0.875rem; font-weight: bold; color: ${finalValueTextColor}; font-family: 'Orbitron', sans-serif;">${score.label}</span>
        </div>
        <div style="width: 100%; background-color: #334155; border-radius: 9999px; height: 0.625rem;">
          <div style="background-color: ${barColorHex}; height: 0.625rem; border-radius: 9999px; width: ${Math.max(2,percentage)}%; transition: width 1s ease-out;"></div>
        </div>
        <span style="font-size: 0.65rem; color: #94a3b8; opacity:0.8; margin-top: 2px; display: block; text-align: right;">
          (${score.isHigherBetter ? "Higher" : "Lower"} is better)
        </span>
      </div>
    `;
};

export const generateHtmlWrinkleBarChart = (wrinkles: WrinklesFineLinesDetailed): string => {
    const wrinkleData = [
      { name: "Forehead", score: parseScoreValue(wrinkles.foreheadLines?.prominence, 0, 5, "Forehead Lines Prominence") },
      { name: "Glabella", score: parseScoreValue(wrinkles.glabellarLines?.prominence, 0, 5, "Glabellar Lines Prominence") },
      { name: "Crow's Feet", score: parseScoreValue(wrinkles.crowsFeet?.prominence, 0, 5, "Crow's Feet Prominence") },
      { name: "Nasolabial", score: parseScoreValue(wrinkles.nasolabialFolds?.prominence, 0, 5, "Nasolabial Folds Prominence") },
      { name: "Perioral", score: parseScoreValue(wrinkles.perioralLines?.prominence, 0, 5, "Perioral Lines Prominence") },
    ].filter(w => w.score.value > 0 || w.score.originalString.toLowerCase() !== 'n/a');
  
    if (wrinkleData.length === 0) {
      return `<p style="color: #94a3b8; font-size: 0.875rem; text-align: center; padding: 1rem 0;">No significant wrinkles detected for detailed charting.</p>`;
    }
    const maxValue = 5;
    let chartHtml = `<div style="space-y: 0.75rem;">`;
    wrinkleData.forEach(item => {
      const barColorHex = getWrinkleProminenceColorHex(item.score.value, item.score.max);
      const percentage = (item.score.value / maxValue) * 100;
      chartHtml += `
        <div style="display: flex; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 0.75rem; color: #94a3b8; width: 25%; padding-right: 0.5rem; text-align: right;">${item.name}</span>
          <div style="width: 75%; background-color: #334155; border-radius: 0.125rem; height: 1rem; display: flex; align-items: center;">
            <div style="background-color: ${barColorHex}; height: 100%; border-radius: 0.125rem; width: ${Math.max(2,percentage)}%; transition: width 1s ease-out;"></div>
          </div>
        </div>
      `;
    });
    chartHtml += `</div>`;
    return chartHtml;
};

export const generateHtmlFitzpatrickScale = (fitzpatrick: FitzpatrickSunSafety): string => {
    const types = [
      { type: "I", bgColorHex: "#F5EFE4", textColorHex: "#334155" },
      { type: "II", bgColorHex: "#EADDCF", textColorHex: "#334155" },
      { type: "III", bgColorHex: "#DDC6AD", textColorHex: "#334155" },
      { type: "IV", bgColorHex: "#B59A7F", textColorHex: "#FFFFFF" },
      { type: "V", bgColorHex: "#8C6D5A", textColorHex: "#FFFFFF" },
      { type: "VI", bgColorHex: "#523E37", textColorHex: "#FFFFFF" }
    ];
    const estimatedTypeCleaned = fitzpatrick.estimatedFitzpatrickType?.match(/Type\s*([IVX]+)/i)?.[1]?.toUpperCase() || "";
    
    let scaleHtml = `<div style="margin-top: 0.5rem;">
      <div style="display: flex; justify-content: space-around; margin-bottom: 0.5rem; gap: 0.25rem;">`;
    
    types.forEach(item => {
      const isSelected = estimatedTypeCleaned === item.type;
      const borderStyle = isSelected ? 'border: 2px solid #00f5d4; box-shadow: 0 0 0 2px #00f5d4;' : 'border: 2px solid transparent;';
      const scaleStyle = isSelected ? 'transform: scale(1.1);' : '';
      scaleHtml += `
        <div style="width: 2.5rem; height: 2.5rem; border-radius: 9999px; display: flex; align-items: center; justify-content: center; background-color: ${item.bgColorHex}; ${borderStyle} ${scaleStyle} transition: all 0.3s ease;">
          <span style="font-weight: bold; font-size: 0.875rem; color: ${item.textColorHex}; font-family: 'Orbitron', sans-serif; opacity: ${isSelected ? 1 : 0.75};">${item.type}</span>
        </div>
      `;
    });
    scaleHtml += `</div>`;
    scaleHtml += `<p style="font-size: 0.75rem; text-align: center; color: #94a3b8; margin-top: 0.25rem;">Estimated: ${fitzpatrick.estimatedFitzpatrickType || "N/A"}</p>`;
    if (fitzpatrick.skinColorObservations) {
      scaleHtml += `<p style="font-size: 0.75rem; text-align: center; color: #94a3b8; margin-top: 0.25rem;">Observation: ${fitzpatrick.skinColorObservations}</p>`;
    }
     if (fitzpatrick.recommendedSPF) {
      scaleHtml += `<p style="font-size: 0.75rem; text-align: center; color: #94a3b8; margin-top: 0.25rem;">Recommended SPF: ${fitzpatrick.recommendedSPF}</p>`;
    }
    scaleHtml += `</div>`;

    if (fitzpatrick.sunburnLikelihoodScore) {
        scaleHtml += generateHtmlMiniGauge("Sunburn Likelihood", parseScoreValue(fitzpatrick.sunburnLikelihoodScore, 0, 5, "Sunburn Likelihood Score"));
    }

    return scaleHtml;
};
