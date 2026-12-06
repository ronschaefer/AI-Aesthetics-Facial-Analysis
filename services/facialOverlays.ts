import type { FaceLandmarks68 } from 'face-api.js';
import type { PrimaryRecommendation } from '../types';
import type { ContourMesh } from './contourMesh';

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface FaceAnatomyPoints {
  foreheadTopY: number;
  browTopY: number;
  subnasaleY: number;
  chinBottom: NormalizedPoint;
  midlineX: number;
  headTiltAngle: number;
  leftBrow: NormalizedPoint[];
  rightBrow: NormalizedPoint[];
  leftEye: NormalizedPoint[];
  rightEye: NormalizedPoint[];
  noseBridge: NormalizedPoint[];
  noseLeftAlar: NormalizedPoint;
  noseRightAlar: NormalizedPoint;
  noseTip: NormalizedPoint;
  mouthOuter: NormalizedPoint[];
  mouthLeft: NormalizedPoint;
  mouthRight: NormalizedPoint;
  jawOutline: NormalizedPoint[];
  leftCheekCenter: NormalizedPoint;
  rightCheekCenter: NormalizedPoint;
  leftUnderEyeCenter: NormalizedPoint;
  rightUnderEyeCenter: NormalizedPoint;
  leftCrowsFeetCenter: NormalizedPoint;
  rightCrowsFeetCenter: NormalizedPoint;
  leftNasolabialMid: NormalizedPoint;
  rightNasolabialMid: NormalizedPoint;
  glabellaCenter: NormalizedPoint;
  foreheadCenter: NormalizedPoint;
  leftTemple: NormalizedPoint;
  rightTemple: NormalizedPoint;
}

export type TreatmentZoneId =
  | 'forehead'
  | 'glabella'
  | 'crowsFeet'
  | 'underEye'
  | 'cheeks'
  | 'nasolabial'
  | 'lips'
  | 'jawline'
  | 'hairline'
  | 'fullFace';

export interface TreatmentOverlayPlan {
  serviceName: string;
  zones: TreatmentZoneId[];
  zoneLabels: string[];
  effectSummary: string;
  accentColor: string;
}

export interface GoldenRatioMetrics {
  upperThirdPct: number;
  middleThirdPct: number;
  lowerThirdPct: number;
  symmetryScorePct: number;
  mouthToNoseRatio: number;
  faceLengthToWidthRatio: number;
  eyeWidthRatioBalancePct: number;
}

const avgPoint = (pts: NormalizedPoint[]): NormalizedPoint => {
  if (!pts.length) return { x: 0.5, y: 0.5 };
  const sum = pts.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / pts.length, y: sum.y / pts.length };
};

export function extractFaceAnatomy(
  image: HTMLImageElement,
  landmarks: FaceLandmarks68 | null,
  cropBox: { x: number; y: number; width: number; height: number } | null,
  mesh: ContourMesh | null
): FaceAnatomyPoints {
  // Priority 1: MediaPipe 468/478-point mesh landmarks (highest anatomical precision)
  if (mesh?.landmarks468 && mesh.landmarks468.length >= 468) {
    const mp = mesh.landmarks468;
    const pick = (indices: number[]): NormalizedPoint[] => indices.map((i) => mp[i]);

    const leftBrow = pick([70, 63, 105, 66, 107]);
    const rightBrow = pick([336, 296, 334, 293, 300]);
    const leftEye = pick([33, 160, 158, 133, 153, 144]);
    const rightEye = pick([362, 385, 387, 263, 373, 380]);
    const noseBridge = pick([168, 6, 197, 195, 5, 4]);
    const noseLeftAlar = mp[98];
    const noseRightAlar = mp[327];
    const noseTip = mp[1];
    const subnasaleY = mp[2].y;
    const mouthOuter = pick([61, 40, 37, 0, 267, 270, 291, 321, 314, 17, 84, 91]);
    const mouthLeft = mp[61];
    const mouthRight = mp[291];
    const jawOutline = pick([234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454]);
    const chinBottom = mp[152];
    const leftTemple = mp[234];
    const rightTemple = mp[454];

    const browTopY = Math.min(...leftBrow.map((p) => p.y), ...rightBrow.map((p) => p.y));
    const foreheadTopY = Math.min(mp[10].y, browTopY - 0.06);
    const faceH = Math.max(0.15, chinBottom.y - foreheadTopY);

    const lOuter = mp[33];
    const rOuter = mp[263];
    const headTiltAngle = Math.atan2(rOuter.y - lOuter.y, rOuter.x - lOuter.x);
    const midlineX = (mp[9].x + mp[168].x + mp[1].x + mp[152].x) / 4;

    // Exact MediaPipe infraorbital / tear trough landmarks directly below lower eyelids
    const leftUnderEyeCenter = avgPoint(pick([111, 117, 118, 119, 120, 121, 145]));
    const rightUnderEyeCenter = avgPoint(pick([340, 346, 347, 348, 349, 350, 374]));

    // Exact MediaPipe lateral canthal / crow's feet temple areas
    const leftCrowsFeetCenter = avgPoint([mp[33], mp[130], mp[143], mp[35], mp[226]]);
    const rightCrowsFeetCenter = avgPoint([mp[263], mp[359], mp[372], mp[265], mp[446]]);

    // Exact MediaPipe malar cheek apples
    const leftCheekCenter = avgPoint(pick([50, 101, 118, 123, 187, 205]));
    const rightCheekCenter = avgPoint(pick([280, 330, 347, 352, 411, 425]));

    // Exact MediaPipe nasolabial fold crease points
    const leftNasolabialMid = avgPoint(pick([98, 203, 206, 216, 142]));
    const rightNasolabialMid = avgPoint(pick([327, 423, 426, 436, 371]));

    // Glabella ("11s") and Forehead skin center
    const glabellaCenter = avgPoint(pick([9, 8, 168, 107, 336]));
    const foreheadCenter = {
      x: (mp[10].x + mp[9].x) / 2,
      y: Math.max(foreheadTopY + faceH * 0.06, (mp[10].y + mp[9].y) * 0.52),
    };

    return {
      foreheadTopY,
      browTopY,
      subnasaleY,
      chinBottom,
      midlineX,
      headTiltAngle,
      leftBrow,
      rightBrow,
      leftEye,
      rightEye,
      noseBridge,
      noseLeftAlar,
      noseRightAlar,
      noseTip,
      mouthOuter,
      mouthLeft,
      mouthRight,
      jawOutline,
      leftCheekCenter,
      rightCheekCenter,
      leftUnderEyeCenter,
      rightUnderEyeCenter,
      leftCrowsFeetCenter,
      rightCrowsFeetCenter,
      leftNasolabialMid,
      rightNasolabialMid,
      glabellaCenter,
      foreheadCenter,
      leftTemple,
      rightTemple,
    };
  }

  // Priority 2: face-api.js 68-point landmarks mapped cleanly into cropped image space
  if (landmarks && cropBox && image.naturalWidth > 0 && image.naturalHeight > 0) {
    const pt = (idx: number): NormalizedPoint => ({
      x: (landmarks.positions[idx].x - cropBox.x) / image.naturalWidth,
      y: (landmarks.positions[idx].y - cropBox.y) / image.naturalHeight,
    });

    const jawOutline = Array.from({ length: 17 }, (_, i) => pt(i));
    const leftBrow = Array.from({ length: 5 }, (_, i) => pt(17 + i));
    const rightBrow = Array.from({ length: 5 }, (_, i) => pt(22 + i));
    const noseBridge = Array.from({ length: 4 }, (_, i) => pt(27 + i));
    const leftEye = Array.from({ length: 6 }, (_, i) => pt(36 + i));
    const rightEye = Array.from({ length: 6 }, (_, i) => pt(42 + i));
    const mouthOuter = Array.from({ length: 12 }, (_, i) => pt(48 + i));

    const chinBottom = jawOutline[8];
    const leftTemple = jawOutline[0];
    const rightTemple = jawOutline[16];
    const noseTip = pt(30);
    const noseLeftAlar = pt(31);
    const noseRightAlar = pt(35);
    const subnasaleY = pt(33).y;

    const browTopY = Math.min(...leftBrow.map((p) => p.y), ...rightBrow.map((p) => p.y));
    const lowerTwoThirds = Math.max(0.18, chinBottom.y - browTopY);
    const foreheadTopY = Math.max(0.04, browTopY - lowerTwoThirds * 0.48);
    const faceW = Math.max(0.12, rightTemple.x - leftTemple.x);
    const faceH = Math.max(0.18, chinBottom.y - foreheadTopY);

    const headTiltAngle = Math.atan2(rightEye[3].y - leftEye[0].y, rightEye[3].x - leftEye[0].x);
    const perpX = -Math.sin(headTiltAngle);
    const perpY = Math.cos(headTiltAngle);

    const mouthLeft = mouthOuter[0];
    const mouthRight = mouthOuter[6];
    const midlineX = (noseBridge[0].x + noseTip.x + chinBottom.x + (mouthLeft.x + mouthRight.x) * 0.5) / 4;

    const lLowerLid = avgPoint([leftEye[4], leftEye[5]]);
    const rLowerLid = avgPoint([rightEye[4], rightEye[5]]);
    const leftUnderEyeCenter = { x: lLowerLid.x + perpX * faceH * 0.036, y: lLowerLid.y + perpY * faceH * 0.036 };
    const rightUnderEyeCenter = { x: rLowerLid.x + perpX * faceH * 0.036, y: rLowerLid.y + perpY * faceH * 0.036 };

    const leftCrowsFeetCenter = {
      x: leftEye[0].x * 0.65 + leftTemple.x * 0.35,
      y: leftEye[0].y * 0.8 + leftBrow[0].y * 0.2,
    };
    const rightCrowsFeetCenter = {
      x: rightEye[3].x * 0.65 + rightTemple.x * 0.35,
      y: rightEye[3].y * 0.8 + rightBrow[4].y * 0.2,
    };

    const leftCheekCenter = {
      x: leftUnderEyeCenter.x * 0.6 + jawOutline[3].x * 0.4,
      y: leftUnderEyeCenter.y * 0.45 + noseLeftAlar.y * 0.55,
    };
    const rightCheekCenter = {
      x: rightUnderEyeCenter.x * 0.6 + jawOutline[13].x * 0.4,
      y: rightUnderEyeCenter.y * 0.45 + noseRightAlar.y * 0.55,
    };

    const leftNasolabialMid = {
      x: (noseLeftAlar.x + mouthLeft.x) * 0.5 - faceW * 0.025,
      y: (noseLeftAlar.y + mouthLeft.y) * 0.5,
    };
    const rightNasolabialMid = {
      x: (noseRightAlar.x + mouthRight.x) * 0.5 + faceW * 0.025,
      y: (noseRightAlar.y + mouthRight.y) * 0.5,
    };

    const glabellaCenter = {
      x: (leftBrow[4].x + rightBrow[0].x) * 0.5,
      y: ((leftBrow[4].y + rightBrow[0].y) * 0.5) * 0.65 + noseBridge[0].y * 0.35,
    };

    const foreheadCenter = {
      x: midlineX - perpX * faceH * 0.13,
      y: browTopY - perpY * faceH * 0.11,
    };

    return {
      foreheadTopY,
      browTopY,
      subnasaleY,
      chinBottom,
      midlineX,
      headTiltAngle,
      leftBrow,
      rightBrow,
      leftEye,
      rightEye,
      noseBridge,
      noseLeftAlar,
      noseRightAlar,
      noseTip,
      mouthOuter,
      mouthLeft,
      mouthRight,
      jawOutline,
      leftCheekCenter,
      rightCheekCenter,
      leftUnderEyeCenter,
      rightUnderEyeCenter,
      leftCrowsFeetCenter,
      rightCrowsFeetCenter,
      leftNasolabialMid,
      rightNasolabialMid,
      glabellaCenter,
      foreheadCenter,
      leftTemple,
      rightTemple,
    };
  }

  // Fallback proportional portrait anatomy
  const outline = mesh?.outline ?? [];
  const minY = outline.length ? Math.min(...outline.map((p) => p.y)) : 0.14;
  const maxY = outline.length ? Math.max(...outline.map((p) => p.y)) : 0.88;
  const minX = outline.length ? Math.min(...outline.map((p) => p.x)) : 0.24;
  const maxX = outline.length ? Math.max(...outline.map((p) => p.x)) : 0.76;
  const cx = (minX + maxX) / 2;
  const w = maxX - minX;
  const h = maxY - minY;
  const eyeY = minY + h * 0.4;

  return {
    foreheadTopY: minY,
    browTopY: minY + h * 0.31,
    subnasaleY: minY + h * 0.65,
    chinBottom: { x: cx, y: maxY },
    midlineX: cx,
    headTiltAngle: 0,
    leftBrow: [
      { x: cx - w * 0.28, y: minY + h * 0.34 },
      { x: cx - w * 0.18, y: minY + h * 0.30 },
      { x: cx - w * 0.08, y: minY + h * 0.32 },
    ],
    rightBrow: [
      { x: cx + w * 0.08, y: minY + h * 0.32 },
      { x: cx + w * 0.18, y: minY + h * 0.30 },
      { x: cx + w * 0.28, y: minY + h * 0.34 },
    ],
    leftEye: [
      { x: cx - w * 0.26, y: eyeY },
      { x: cx - w * 0.18, y: eyeY - h * 0.02 },
      { x: cx - w * 0.10, y: eyeY },
      { x: cx - w * 0.18, y: eyeY + h * 0.02 },
    ],
    rightEye: [
      { x: cx + w * 0.10, y: eyeY },
      { x: cx + w * 0.18, y: eyeY - h * 0.02 },
      { x: cx + w * 0.26, y: eyeY },
      { x: cx + w * 0.18, y: eyeY + h * 0.02 },
    ],
    noseBridge: [
      { x: cx, y: eyeY },
      { x: cx, y: minY + h * 0.57 },
    ],
    noseLeftAlar: { x: cx - w * 0.09, y: minY + h * 0.63 },
    noseRightAlar: { x: cx + w * 0.09, y: minY + h * 0.63 },
    noseTip: { x: cx, y: minY + h * 0.60 },
    mouthOuter: [
      { x: cx - w * 0.15, y: minY + h * 0.76 },
      { x: cx, y: minY + h * 0.74 },
      { x: cx + w * 0.15, y: minY + h * 0.76 },
      { x: cx, y: minY + h * 0.80 },
    ],
    mouthLeft: { x: cx - w * 0.15, y: minY + h * 0.76 },
    mouthRight: { x: cx + w * 0.15, y: minY + h * 0.76 },
    jawOutline: [
      { x: minX, y: eyeY },
      { x: minX + w * 0.08, y: minY + h * 0.72 },
      { x: cx - w * 0.22, y: minY + h * 0.89 },
      { x: cx, y: maxY },
      { x: cx + w * 0.22, y: minY + h * 0.89 },
      { x: maxX - w * 0.08, y: minY + h * 0.72 },
      { x: maxX, y: eyeY },
    ],
    leftCheekCenter: { x: cx - w * 0.24, y: minY + h * 0.55 },
    rightCheekCenter: { x: cx + w * 0.24, y: minY + h * 0.55 },
    leftUnderEyeCenter: { x: cx - w * 0.18, y: eyeY + h * 0.05 },
    rightUnderEyeCenter: { x: cx + w * 0.18, y: eyeY + h * 0.05 },
    leftCrowsFeetCenter: { x: cx - w * 0.34, y: eyeY },
    rightCrowsFeetCenter: { x: cx + w * 0.34, y: eyeY },
    leftNasolabialMid: { x: cx - w * 0.14, y: minY + h * 0.70 },
    rightNasolabialMid: { x: cx + w * 0.14, y: minY + h * 0.70 },
    glabellaCenter: { x: cx, y: minY + h * 0.33 },
    foreheadCenter: { x: cx, y: minY + h * 0.18 },
    leftTemple: { x: minX, y: eyeY },
    rightTemple: { x: maxX, y: eyeY },
  };
}

export function resolveTreatmentOverlay(rec: PrimaryRecommendation): TreatmentOverlayPlan {
  const combined = `${rec.serviceName} ${rec.reasoning} ${rec.expectedOutcome}`.toLowerCase();
  const serviceLC = rec.serviceName.toLowerCase();
  const zones: TreatmentZoneId[] = [];
  const addZone = (z: TreatmentZoneId) => {
    if (!zones.includes(z)) zones.push(z);
  };

  if (/wharton|under[\s-]*eye|dark circle|tear trough|eye bag|puffiness|crepey/.test(combined)) {
    addZone('underEye');
  }
  if (/forehead|frontalis|horizontal line|brow lift|brow line/.test(combined)) {
    addZone('forehead');
  }
  if (/glabella|frown line|11s|between (?:the )?eyebrows/.test(combined)) {
    addZone('glabella');
  }
  if (/crow'?s?\s*feet|outer eye|lateral canth/.test(combined)) {
    addZone('crowsFeet');
  }
  if (/nasolabial|smile line|laugh line/.test(combined)) {
    addZone('nasolabial');
  }
  if (/cheek|mid[\s-]*face|malar|zygomatic/.test(combined)) {
    addZone('cheeks');
  }
  if (/\blip\b|lips|perioral|marionette|smoker'?s? line/.test(combined)) {
    addZone('lips');
  }
  if (/jawline|jaw|masseter|chin|jowl|neck|submental|laxity|firmness/.test(combined)) {
    addZone('jawline');
  }
  if (/hair restoration|hairline|scalp|alopecia/.test(combined)) {
    addZone('hairline');
  }

  if (/baby\s*face|pico\s*laser|rf\s*microneedling|microneedling|stem\s*cell\s*facial|co2|prp/.test(serviceLC)) {
    if (zones.length === 0 || /texture|tone|pore|sunspot|pigment|brighten|collagen|full face|overall/.test(combined)) {
      addZone('fullFace');
    }
  } else if (/botox|daxxify/.test(serviceLC) && zones.length === 0) {
    if (/lip\s*flip/.test(serviceLC)) {
      addZone('lips');
    } else {
      addZone('forehead');
      addZone('glabella');
      addZone('crowsFeet');
    }
  } else if (/filler|juv[eé]derm|\bversa\b/.test(serviceLC) && zones.length === 0) {
    addZone('cheeks');
    addZone('nasolabial');
  } else if (/ultherapy|hifu|pdo|thread/.test(serviceLC) && zones.length === 0) {
    addZone('jawline');
  } else if (/lip/.test(serviceLC) && zones.length === 0) {
    addZone('lips');
  } else if (/mole/.test(serviceLC) && zones.length === 0) {
    addZone('cheeks');
  } else if (zones.length === 0) {
    addZone('fullFace');
  }

  const labelMap: Record<TreatmentZoneId, string> = {
    forehead: 'Forehead',
    glabella: 'Glabella',
    crowsFeet: "Crow's Feet",
    underEye: 'Under-Eye',
    cheeks: 'Cheeks / Mid-Face',
    nasolabial: 'Nasolabial Folds',
    lips: 'Lips & Perioral',
    jawline: 'Jawline & Lower Contour',
    hairline: 'Hairline & Crown',
    fullFace: 'Full-Face Dermal Canvas',
  };

  let accentColor = '#00f5d4';
  if (/wharton|under[\s-]*eye/.test(serviceLC)) accentColor = '#38bdf8';
  else if (/botox|daxxify/.test(serviceLC)) accentColor = '#2dd4bf';
  else if (/filler|juv[eé]derm|\bversa\b|lip/.test(serviceLC)) accentColor = '#f59e0b';
  else if (/laser|pico|co2/.test(serviceLC)) accentColor = '#a78bfa';
  else if (/baby\s*face|stem|prp|microneedling|ultherapy|hifu|pdo/.test(serviceLC)) accentColor = '#34d399';

  return {
    serviceName: rec.serviceName,
    zones,
    zoneLabels: zones.map((z) => labelMap[z]),
    effectSummary: rec.expectedOutcome,
    accentColor,
  };
}

const hexToRgba = (hex: string, alpha: number): string => {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 245;
  const b = parseInt(clean.slice(4, 6), 16) || 212;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

function drawFeatheredGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
  colorHex: string,
  fadeFactor: number,
  coreAlpha = 0.42
) {
  if (rx <= 1 || ry <= 1) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(rx, ry);

  const grad = ctx.createRadialGradient(0, 0, 0.04, 0, 0, 1);
  grad.addColorStop(0, hexToRgba(colorHex, coreAlpha * fadeFactor));
  grad.addColorStop(0.38, hexToRgba(colorHex, coreAlpha * 0.65 * fadeFactor));
  grad.addColorStop(0.7, hexToRgba(colorHex, coreAlpha * 0.22 * fadeFactor));
  grad.addColorStop(1, hexToRgba(colorHex, 0));

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawTreatmentZoneOverlay(
  ctx: CanvasRenderingContext2D,
  anatomy: FaceAnatomyPoints,
  plan: TreatmentOverlayPlan,
  width: number,
  height: number,
  elapsed: number,
  reducedMotion: boolean
) {
  const toPx = (p: NormalizedPoint) => ({ x: p.x * width, y: p.y * height });
  const fadeFactor = reducedMotion ? 0.85 : 0.62 + 0.38 * Math.sin((elapsed / 1000) * 2.4);
  const faceW = Math.max(width * 0.25, (anatomy.rightTemple.x - anatomy.leftTemple.x) * width);
  const faceH = Math.max(height * 0.3, (anatomy.chinBottom.y - anatomy.foreheadTopY) * height);
  const tilt = anatomy.headTiltAngle;

  for (const zone of plan.zones) {
    if (zone === 'fullFace') {
      const cx = anatomy.midlineX * width;
      const cy = ((anatomy.foreheadTopY + anatomy.chinBottom.y) * 0.52) * height;
      drawFeatheredGlow(ctx, cx, cy, faceW * 0.48, faceH * 0.48, tilt, plan.accentColor, fadeFactor, 0.34);
    }

    if (zone === 'forehead') {
      const center = toPx(anatomy.foreheadCenter);
      const rx = faceW * 0.36;
      const ry = faceH * 0.12;
      drawFeatheredGlow(ctx, center.x, center.y, rx, ry, tilt, plan.accentColor, fadeFactor, 0.44);
    }

    if (zone === 'glabella') {
      const center = toPx(anatomy.glabellaCenter);
      drawFeatheredGlow(ctx, center.x, center.y, faceW * 0.11, faceH * 0.085, tilt, plan.accentColor, fadeFactor, 0.48);
    }

    if (zone === 'crowsFeet') {
      const lCenter = toPx(anatomy.leftCrowsFeetCenter);
      const rCenter = toPx(anatomy.rightCrowsFeetCenter);
      drawFeatheredGlow(ctx, lCenter.x, lCenter.y, faceW * 0.11, faceH * 0.085, tilt - 0.15, plan.accentColor, fadeFactor, 0.46);
      drawFeatheredGlow(ctx, rCenter.x, rCenter.y, faceW * 0.11, faceH * 0.085, tilt + 0.15, plan.accentColor, fadeFactor, 0.46);
    }

    if (zone === 'underEye') {
      const lCenter = toPx(anatomy.leftUnderEyeCenter);
      const rCenter = toPx(anatomy.rightUnderEyeCenter);
      const rx = faceW * 0.145;
      const ry = faceH * 0.068;
      drawFeatheredGlow(ctx, lCenter.x, lCenter.y, rx, ry, tilt + 0.06, plan.accentColor, fadeFactor, 0.48);
      drawFeatheredGlow(ctx, rCenter.x, rCenter.y, rx, ry, tilt - 0.06, plan.accentColor, fadeFactor, 0.48);
    }

    if (zone === 'cheeks') {
      const lCenter = toPx(anatomy.leftCheekCenter);
      const rCenter = toPx(anatomy.rightCheekCenter);
      const rx = faceW * 0.17;
      const ry = faceH * 0.135;
      drawFeatheredGlow(ctx, lCenter.x, lCenter.y, rx, ry, tilt - 0.25, plan.accentColor, fadeFactor, 0.42);
      drawFeatheredGlow(ctx, rCenter.x, rCenter.y, rx, ry, tilt + 0.25, plan.accentColor, fadeFactor, 0.42);
    }

    if (zone === 'nasolabial') {
      const lMid = toPx(anatomy.leftNasolabialMid);
      const rMid = toPx(anatomy.rightNasolabialMid);
      const lAlar = toPx(anatomy.noseLeftAlar);
      const rAlar = toPx(anatomy.noseRightAlar);
      const lMouth = toPx(anatomy.mouthLeft);
      const rMouth = toPx(anatomy.mouthRight);
      const lAngle = Math.atan2(lMouth.y - lAlar.y, lMouth.x - lAlar.x);
      const rAngle = Math.atan2(rMouth.y - rAlar.y, rMouth.x - rAlar.x);
      const len = Math.max(faceH * 0.11, Math.hypot(lMouth.x - lAlar.x, lMouth.y - lAlar.y) * 0.85);
      drawFeatheredGlow(ctx, lMid.x, lMid.y, len, faceW * 0.075, lAngle, plan.accentColor, fadeFactor, 0.46);
      drawFeatheredGlow(ctx, rMid.x, rMid.y, len, faceW * 0.075, rAngle, plan.accentColor, fadeFactor, 0.46);
    }

    if (zone === 'lips') {
      const mouthCenter = toPx(avgPoint(anatomy.mouthOuter));
      const mouthW = Math.max(faceW * 0.22, Math.abs(anatomy.mouthRight.x - anatomy.mouthLeft.x) * width);
      drawFeatheredGlow(ctx, mouthCenter.x, mouthCenter.y, mouthW * 0.78, faceH * 0.09, tilt, plan.accentColor, fadeFactor, 0.46);
    }

    if (zone === 'jawline') {
      const jawPts = anatomy.jawOutline;
      const sampleStart = Math.max(0, Math.floor(jawPts.length * 0.15));
      const sampleEnd = Math.min(jawPts.length, Math.ceil(jawPts.length * 0.85));
      for (let i = sampleStart; i < sampleEnd; i++) {
        const ptPx = toPx(jawPts[i]);
        drawFeatheredGlow(ctx, ptPx.x, ptPx.y, faceW * 0.11, faceH * 0.07, tilt, plan.accentColor, fadeFactor, 0.22);
      }
    }

    if (zone === 'hairline') {
      const cx = anatomy.midlineX * width;
      const topY = Math.max(12, anatomy.foreheadTopY * height);
      drawFeatheredGlow(ctx, cx, topY, faceW * 0.44, faceH * 0.1, tilt, plan.accentColor, fadeFactor, 0.42);
    }
  }
}

export function computeGoldenRatioMetrics(anatomy: FaceAnatomyPoints): GoldenRatioMetrics {
  const totalHeight = Math.max(0.05, anatomy.chinBottom.y - anatomy.foreheadTopY);
  const upperLen = Math.max(0.01, anatomy.browTopY - anatomy.foreheadTopY);
  const middleLen = Math.max(0.01, anatomy.subnasaleY - anatomy.browTopY);
  const lowerLen = Math.max(0.01, anatomy.chinBottom.y - anatomy.subnasaleY);
  const sumThirds = upperLen + middleLen + lowerLen;

  const upperThirdPct = Math.round((upperLen / sumThirds) * 100);
  const middleThirdPct = Math.round((middleLen / sumThirds) * 100);
  const lowerThirdPct = Math.max(1, 100 - upperThirdPct - middleThirdPct);

  const faceWidth = Math.max(0.05, anatomy.rightTemple.x - anatomy.leftTemple.x);
  const faceLengthToWidthRatio = Number((totalHeight / faceWidth).toFixed(2));

  const noseWidth = Math.max(0.015, Math.abs(anatomy.noseRightAlar.x - anatomy.noseLeftAlar.x));
  const mouthWidth = Math.max(0.02, Math.abs(anatomy.mouthRight.x - anatomy.mouthLeft.x));
  const mouthToNoseRatio = Number((mouthWidth / noseWidth).toFixed(2));

  const lEyeCenter = avgPoint(anatomy.leftEye);
  const rEyeCenter = avgPoint(anatomy.rightEye);
  const dLeftEye = Math.abs(anatomy.midlineX - lEyeCenter.x);
  const dRightEye = Math.abs(rEyeCenter.x - anatomy.midlineX);
  const dLeftJaw = Math.abs(anatomy.midlineX - anatomy.leftTemple.x);
  const dRightJaw = Math.abs(anatomy.rightTemple.x - anatomy.midlineX);
  const dLeftMouth = Math.abs(anatomy.midlineX - anatomy.mouthLeft.x);
  const dRightMouth = Math.abs(anatomy.mouthRight.x - anatomy.midlineX);

  const pairScore = (a: number, b: number) => {
    const m = Math.max(a, b, 0.001);
    return Math.max(0, 1 - Math.abs(a - b) / m);
  };

  const symmetryScorePct = Math.min(
    99,
    Math.max(
      72,
      Math.round(((pairScore(dLeftEye, dRightEye) + pairScore(dLeftJaw, dRightJaw) + pairScore(dLeftMouth, dRightMouth)) / 3) * 100)
    )
  );

  const lEyeSpan = Math.max(0.01, Math.abs((anatomy.leftEye[3]?.x ?? anatomy.leftEye[2].x) - anatomy.leftEye[0].x));
  const rEyeSpan = Math.max(0.01, Math.abs((anatomy.rightEye[3]?.x ?? anatomy.rightEye[2].x) - anatomy.rightEye[0].x));
  const eyeWidthRatioBalancePct = Math.round(pairScore(lEyeSpan, rEyeSpan) * 100);

  return {
    upperThirdPct,
    middleThirdPct,
    lowerThirdPct,
    symmetryScorePct,
    mouthToNoseRatio,
    faceLengthToWidthRatio,
    eyeWidthRatioBalancePct,
  };
}

export function drawGoldenRatioOverlay(
  ctx: CanvasRenderingContext2D,
  anatomy: FaceAnatomyPoints,
  metrics: GoldenRatioMetrics,
  width: number,
  height: number
) {
  const leftX = anatomy.leftTemple.x * width;
  const rightX = anatomy.rightTemple.x * width;
  const midX = anatomy.midlineX * width;
  const topY = anatomy.foreheadTopY * height;
  const browY = anatomy.browTopY * height;
  const noseY = anatomy.subnasaleY * height;
  const chinY = anatomy.chinBottom.y * height;

  const padSide = Math.max(18, (rightX - leftX) * 0.14);
  const lineLeft = Math.max(10, leftX - padSide);
  const lineRight = Math.min(width - 10, rightX + padSide);
  const fontSize = Math.max(10, Math.round(width * 0.016));

  ctx.save();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(midX, Math.max(6, topY - 14));
  ctx.lineTo(midX, Math.min(height - 6, chinY + 14));
  ctx.stroke();
  ctx.setLineDash([]);

  const thirdsLines = [
    { y: topY, label: 'Hairline' },
    { y: browY, label: 'Brow' },
    { y: noseY, label: 'Nose Base' },
    { y: chinY, label: 'Chin' },
  ];

  thirdsLines.forEach(({ y, label }) => {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(lineLeft, y);
    ctx.lineTo(lineRight, y);
    ctx.stroke();

    ctx.font = `600 ${fontSize}px Rajdhani, sans-serif`;
    const tagW = ctx.measureText(label).width + 8;
    ctx.fillStyle = 'rgba(5, 12, 25, 0.82)';
    ctx.fillRect(lineLeft, y - fontSize * 0.65, tagW, fontSize * 1.15);
    ctx.fillStyle = '#bae6fd';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lineLeft + 4, y - fontSize * 0.08);
  });

  const bracketX = Math.min(width - 42, lineRight + 4);
  const bracketSegments = [
    { y1: topY, y2: browY, pct: `${metrics.upperThirdPct}%` },
    { y1: browY, y2: noseY, pct: `${metrics.middleThirdPct}%` },
    { y1: noseY, y2: chinY, pct: `${metrics.lowerThirdPct}%` },
  ];

  bracketSegments.forEach(({ y1, y2, pct }) => {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bracketX - 6, y1 + 2);
    ctx.lineTo(bracketX, y1 + 2);
    ctx.lineTo(bracketX, y2 - 2);
    ctx.lineTo(bracketX - 6, y2 - 2);
    ctx.stroke();

    const midSegY = (y1 + y2) / 2;
    ctx.font = `700 ${fontSize}px Orbitron, sans-serif`;
    ctx.fillStyle = 'rgba(5, 12, 25, 0.84)';
    ctx.fillRect(bracketX + 3, midSegY - fontSize * 0.6, 36, fontSize * 1.2);
    ctx.fillStyle = '#fde68a';
    ctx.textBaseline = 'middle';
    ctx.fillText(pct, bracketX + 5, midSegY);
  });

  const lEyeOuterX = anatomy.leftEye[0].x * width;
  const lEyeInnerX = (anatomy.leftEye[3]?.x ?? anatomy.leftEye[2].x) * width;
  const rEyeInnerX = anatomy.rightEye[0].x * width;
  const rEyeOuterX = (anatomy.rightEye[3]?.x ?? anatomy.rightEye[2].x) * width;
  const fifthXs = [leftX, lEyeOuterX, lEyeInnerX, rEyeInnerX, rEyeOuterX, rightX];

  ctx.strokeStyle = 'rgba(0, 245, 212, 0.38)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  fifthXs.forEach((vx) => {
    ctx.beginPath();
    ctx.moveTo(vx, browY - 12);
    ctx.lineTo(vx, noseY + 12);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  const mouthY = ((anatomy.mouthLeft.y + anatomy.mouthRight.y) / 2) * height + 14;
  const nLeftX = anatomy.noseLeftAlar.x * width;
  const nRightX = anatomy.noseRightAlar.x * width;
  const mLeftX = anatomy.mouthLeft.x * width;
  const mRightX = anatomy.mouthRight.x * width;

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(nLeftX, noseY + 6);
  ctx.lineTo(nRightX, noseY + 6);
  ctx.moveTo(mLeftX, mouthY);
  ctx.lineTo(mRightX, mouthY);
  ctx.moveTo(mLeftX, mouthY - 4);
  ctx.lineTo(mLeftX, mouthY + 4);
  ctx.moveTo(mRightX, mouthY - 4);
  ctx.lineTo(mRightX, mouthY + 4);
  ctx.stroke();

  const phiText = `φ ${metrics.mouthToNoseRatio.toFixed(2)} (Ideal 1.62)`;
  ctx.font = `700 ${Math.max(9, fontSize - 1)}px Orbitron, sans-serif`;
  const phiW = ctx.measureText(phiText).width + 10;
  ctx.fillStyle = 'rgba(5, 12, 25, 0.88)';
  ctx.fillRect(midX - phiW / 2, mouthY + 7, phiW, fontSize * 1.3);
  ctx.fillStyle = '#fbbf24';
  ctx.textBaseline = 'middle';
  ctx.fillText(phiText, midX - phiW / 2 + 5, mouthY + 7 + fontSize * 0.65);

  ctx.restore();
}
