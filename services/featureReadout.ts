import { getScoreGradientStops, getScoreHexColor } from '../utils';

type Point = { x: number; y: number };

export const scanMetrics = [
  { label: 'Facial symmetry', max: 100, isHigherBetter: true },
  { label: 'Skin texture', max: 100, isHigherBetter: true },
  { label: 'Wrinkle prominence', max: 5, isHigherBetter: false },
  { label: 'Pigment uniformity', max: 100, isHigherBetter: true },
  { label: 'Facial harmony', max: 100, isHigherBetter: true },
  { label: 'AI Beauty Score', max: 100, isHigherBetter: true },
];
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function mixReadoutSeed(value: number) {
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return (value ^ (value >>> 16)) >>> 0;
}

export type Bounds = { x: number; y: number; width: number; height: number };
export type Popup = {
  target: Point;
  age: number;
  opacity: number;
  onRight: boolean;
  atTop: boolean;
  imageRect?: Bounds;
};

function pulseHslFromHex(hex: string, elapsedMs: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  const wave = Math.sin((elapsedMs / 4400) * Math.PI * 2);
  const hueDeg = (h * 360 + wave * 4 + 360) % 360;
  const satPct = Math.round(clamp(s * 100 + wave * 4, 30, 98));
  const lightPct = Math.round(clamp(l * 100 + wave * 4, 28, 78));
  return `hsl(${hueDeg.toFixed(1)}, ${satPct}%, ${lightPct}%)`;
}

function availableSideGutter(stageW: number, popup: Popup): number {
  if (!popup.imageRect) return 0;
  const edgePad = 10;
  const photoGap = 10;
  if (popup.onRight) {
    return Math.max(0, stageW - (popup.imageRect.x + popup.imageRect.width) - edgePad - photoGap);
  }
  return Math.max(0, popup.imageRect.x - edgePad - photoGap);
}

function drawPopup(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  popup: Popup,
  boxWidth: number,
  boxHeight: number,
  lineColor: string,
  bullseye: boolean,
  drawContents: (box: Bounds) => void
) {
  const { target, age, opacity, onRight, atTop, imageRect } = popup;
  if (opacity <= 0 || target.x < 0 || target.x > width || target.y < 0 || target.y > height) return;
  const size = Math.min(width, height);
  const edgePad = 10;
  const photoGap = 10;

  let x: number;
  if (imageRect) {
    const gutter = availableSideGutter(width, popup);
    if (onRight) {
      const gutterStart = imageRect.x + imageRect.width + photoGap;
      x =
        gutter >= boxWidth
          ? Math.round(gutterStart + (gutter - boxWidth) / 2)
          : Math.max(edgePad, Math.round(width - boxWidth - edgePad));
    } else {
      x =
        gutter >= boxWidth
          ? Math.round(edgePad + (gutter - boxWidth) / 2)
          : edgePad;
    }
  } else {
    const margin = size * 0.022;
    x = onRight ? width - boxWidth - margin : margin;
  }

  const topSafe = 44;
  const bottomSafe = 42;
  const maxY = Math.max(topSafe, height - boxHeight - bottomSafe);
  const anchorTop = (imageRect?.y ?? 0) + height * 0.1;
  const anchorBottom = (imageRect ? imageRect.y + imageRect.height : height) - boxHeight - height * 0.1;
  const y = Math.round(clamp(atTop ? anchorTop : anchorBottom, topSafe, maxY));

  const portX = onRight ? x : x + boxWidth;
  const portY = y + boxHeight / 2;
  const dx = Math.abs(portX - target.x);
  const elbowSpan = clamp(dx * 0.24, 12, Math.max(12, size * 0.045));
  const elbowX = onRight ? portX - elbowSpan : portX + elbowSpan;
  const trace = clamp((age - 120) / 230, 0, 1);
  const segment = Math.min(1, trace / 0.85);

  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.lineWidth = Math.max(1.25, size * 0.0026);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = lineColor;
  ctx.beginPath();
  ctx.moveTo(target.x, target.y);
  ctx.lineTo(target.x + (elbowX - target.x) * segment, target.y + (portY - target.y) * segment);
  if (trace > 0.85) ctx.lineTo(elbowX + ((portX - elbowX) * (trace - 0.85)) / 0.15, portY);
  ctx.stroke();

  const radius = Math.max(4.5, size * 0.011);
  ctx.fillStyle = bullseye ? '#00f5d4' : lineColor;
  ctx.beginPath();
  ctx.arc(target.x, target.y, radius * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (bullseye) {
    const sweep = clamp((age - 130) / 380, 0, 1);
    for (const scale of [1.4, 2.2]) {
      ctx.beginPath();
      ctx.arc(target.x, target.y, radius * scale, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * sweep);
      ctx.stroke();
    }
    const pulse = (Math.max(0, age - 130) % 980) / 980;
    ctx.save();
    ctx.globalAlpha *= (1 - pulse) * 0.75;
    ctx.beginPath();
    ctx.arc(target.x, target.y, radius * (2.2 + pulse * 1.8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    const ringSweep = clamp((age - 130) / 340, 0, 1);
    ctx.beginPath();
    ctx.arc(target.x, target.y, radius * 1.45, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * ringSweep);
    ctx.stroke();
  }

  ctx.globalAlpha *= clamp((age - 270) / 180, 0, 1);
  if (!bullseye) {
    const cardRadius = Math.max(7, size * 0.014);
    ctx.fillStyle = 'rgba(10, 20, 38, 0.88)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = Math.max(1.2, size * 0.0022);
    ctx.beginPath();
    ctx.roundRect(x, y, boxWidth, boxHeight, cardRadius);
    ctx.fill();
    ctx.stroke();

    // Small glowing docking node at leader port
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(portX, portY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawContents({ x, y, width: boxWidth, height: boxHeight });
  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        continue;
      }
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const head = lines.slice(0, maxLines - 1);
    const tail = lines.slice(maxLines - 1).join(' ');
    return [...head, tail];
  }
  return lines;
}

export function drawFeatureReadout(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  popup: Popup,
  rows: readonly [string, string]
) {
  const size = Math.min(width, height);
  const gutter = availableSideGutter(width, popup);
  const boxWidth =
    gutter >= 104
      ? Math.round(clamp(gutter - 2, 120, 188))
      : Math.round(clamp(size * 0.31, 134, 184));
  const titleSize = clamp(boxWidth * 0.072, 10, 12.5);
  const bodySize = clamp(boxWidth * 0.078, 11, 13.5);
  const padX = Math.max(9, Math.round(boxWidth * 0.068));
  const innerWidth = boxWidth - padX * 2;

  ctx.save();
  ctx.font = `500 ${bodySize}px Rajdhani, sans-serif`;
  const wrappedBody = wrapLines(ctx, rows[1], innerWidth, 3);
  ctx.restore();

  const lineH = bodySize * 1.22;
  const headerH = titleSize * 1.45;
  const padY = 10;
  const boxHeight = Math.round(padY * 2 + headerH + 4 + wrappedBody.length * lineH);

  drawPopup(ctx, width, height, popup, boxWidth, boxHeight, '#38bdf8', false, (box) => {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const titleTyped = Math.max(0, Math.min(rows[0].length, Math.floor((popup.age - 310) / 26)));
    if (titleTyped > 0) {
      const titleText = rows[0].slice(0, titleTyped);
      const titleY = box.y + padY + headerH * 0.45;
      ctx.fillStyle = '#67e8f9';
      ctx.font = `700 ${titleSize}px Orbitron, sans-serif`;
      ctx.fillText(titleText, box.x + padX, titleY, innerWidth);
      if (titleTyped < rows[0].length) {
        const cursorX = box.x + padX + Math.min(ctx.measureText(titleText).width + 2, innerWidth);
        ctx.fillStyle = '#00f5d4';
        ctx.fillRect(cursorX, titleY - titleSize * 0.4, 1.5, titleSize * 0.8);
      }
    }

    const bodyBudget = Math.max(0, Math.floor((popup.age - 510) / 22));
    if (bodyBudget > 0) {
      ctx.fillStyle = '#f1f5f9';
      ctx.font = `500 ${bodySize}px Rajdhani, sans-serif`;
      let remaining = bodyBudget;
      wrappedBody.forEach((line, idx) => {
        if (remaining <= 0) return;
        const shownCount = Math.min(line.length, remaining);
        const partial = line.slice(0, shownCount);
        const lineY = box.y + padY + headerH + 4 + idx * lineH + lineH * 0.5;
        ctx.fillText(partial, box.x + padX, lineY, innerWidth);
        remaining -= shownCount;
        if (remaining === 0 && shownCount < line.length) {
          const cursorX = box.x + padX + Math.min(ctx.measureText(partial).width + 2, innerWidth);
          ctx.fillStyle = '#00f5d4';
          ctx.fillRect(cursorX, lineY - bodySize * 0.36, 1.5, bodySize * 0.72);
          ctx.fillStyle = '#f1f5f9';
        }
      });
    }
  });
}

export function drawScanGauge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  popup: Popup,
  metric: typeof scanMetrics[number],
  seed: number
) {
  const size = Math.min(width, height);
  const gutter = availableSideGutter(width, popup);
  const panelWidth =
    gutter >= 96
      ? Math.round(clamp(gutter - 4, 108, 146))
      : Math.round(clamp(size * 0.24, 102, 142));
  const panelHeight = Math.round(panelWidth * 1.14);
  const { age } = popup;
  const scoreTime = Math.max(0, age - 350);
  const step = Math.floor(scoreTime / 720);
  const from = step ? 18 + (mixReadoutSeed(seed + step) % 78) : 0;
  const to = 18 + (mixReadoutSeed(seed + step + 1) % 78);
  const progress = Math.min(1, (scoreTime % 720) / 570);
  const fraction = (from + (to - from) * (progress * progress * (3 - 2 * progress))) / 100;
  const { max, isHigherBetter } = metric;
  const value = max === 5 ? Math.round(fraction * max * 10) / 10 : Math.round(fraction * max);
  const baseHex = getScoreHexColor({ value, max, isHigherBetter, label: metric.label, originalString: '' });
  const pulsedColor = pulseHslFromHex(baseHex, age);
  const displayPct = Math.round((value / (max === 0 ? 1 : max)) * 100);

  drawPopup(ctx, width, height, popup, panelWidth, panelHeight, pulsedColor, true, ({ x, y }) => {
    const centerX = x + panelWidth / 2;
    const ringRadius = panelWidth * 0.31;
    const centerY = y + panelHeight * 0.51;
    const strokeWidth = Math.max(3, panelWidth * 0.072);
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + Math.PI * 2 * (value / (max === 0 ? 1 : max));

    // Title matching ReportDisplay Gauge header
    ctx.save();
    ctx.shadowColor = 'rgba(2, 6, 23, 0.72)';
    ctx.shadowBlur = panelWidth * 0.04;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 ${Math.max(10, panelHeight * 0.088)}px Rajdhani, sans-serif`;
    ctx.fillText(metric.label.toUpperCase(), centerX, y + panelHeight * 0.115, panelWidth * 0.96);
    ctx.restore();

    // Outer dashed calibration halo rotating gently around dial
    ctx.save();
    const outerRot = ((age % 14000) / 14000) * Math.PI * 2;
    ctx.translate(centerX, centerY);
    ctx.rotate(outerRot);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.38)';
    ctx.lineWidth = Math.max(1, panelWidth * 0.012);
    ctx.setLineDash([panelWidth * 0.035, panelWidth * 0.045]);
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius * 1.19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Translucent track ring matching circular gauge
    ctx.save();
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Translucent teal inner disc (portrait remains visible underneath)
    const innerRadius = ringRadius * 0.72;
    ctx.fillStyle = 'rgba(13, 148, 136, 0.34)';
    ctx.beginPath();
    ctx.arc(centerX, centerY, innerRadius, 0, Math.PI * 2);
    ctx.fill();

    // Active progress arc with angular wave traveling around the circle circumference
    const stops = getScoreGradientStops(baseHex);
    const angularPhase = ((age % 3800) / 3800) * Math.PI * 2;
    let arcStrokeStyle: string | CanvasGradient = pulsedColor;
    if (typeof ctx.createConicGradient === 'function') {
      const conic = ctx.createConicGradient(startAngle + angularPhase, centerX, centerY);
      conic.addColorStop(0, stops.from);
      conic.addColorStop(0.22, stops.mid);
      conic.addColorStop(0.45, stops.crest);
      conic.addColorStop(0.72, stops.to);
      conic.addColorStop(1, stops.from);
      arcStrokeStyle = conic;
    }

    ctx.lineCap = 'round';
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = arcStrokeStyle;
    ctx.shadowColor = pulsedColor;
    ctx.shadowBlur = panelWidth * 0.03;
    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius, startAngle, endAngle);
    ctx.stroke();
    ctx.restore();

    // Crisp center percentage & optional X/5 sub-value
    ctx.save();
    ctx.shadowColor = 'rgba(2, 6, 23, 0.65)';
    ctx.shadowBlur = panelWidth * 0.03;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${panelHeight * 0.15}px Orbitron, sans-serif`;
    ctx.fillText(`${displayPct}%`, centerX, max !== 100 ? centerY - panelHeight * 0.032 : centerY, innerRadius * 1.8);
    if (max !== 100 && max !== 0) {
      ctx.font = `600 ${panelHeight * 0.08}px Orbitron, sans-serif`;
      ctx.fillText(`${value.toFixed(1)}/${max}`, centerX, centerY + panelHeight * 0.088, innerRadius * 1.7);
    }

    // Bottom caption matching ReportDisplay Gauge footer
    ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.font = `500 ${panelHeight * 0.07}px Rajdhani, sans-serif`;
    ctx.fillText(
      `(${isHigherBetter ? 'Higher' : 'Lower'} is better)`,
      centerX,
      y + panelHeight * 0.905,
      panelWidth * 0.94
    );
    ctx.restore();
  });
}
