import { getScoreHexColor } from '../utils';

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

type Bounds = { x: number; y: number; width: number; height: number };
type Popup = {
  target: Point; age: number; opacity: number; onRight: boolean; atTop: boolean;
};

function drawPopup(ctx: CanvasRenderingContext2D, width: number, height: number,
  popup: Popup, boxWidth: number, boxHeight: number, color: string, bullseye: boolean,
  drawContents: (box: Bounds) => void) {
  const { target, age, opacity, onRight, atTop } = popup;
  if (opacity <= 0 || target.x < 0 || target.x > width || target.y < 0 || target.y > height) return;
  const size = Math.min(width, height);
  const margin = size * .022;
  const x = onRight ? width - boxWidth - margin : margin;
  const y = atTop ? margin : height - boxHeight - margin;
  const portX = onRight ? x : x + boxWidth;
  const portY = y + boxHeight / 2;
  const elbowX = portX + size * (onRight ? -.024 : .024);
  const trace = clamp((age - 120) / 230, 0, 1);
  const segment = Math.min(1, trace / .85);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= opacity;
  ctx.lineWidth = Math.max(1, size * .0024);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(target.x, target.y);
  ctx.lineTo(target.x + (elbowX - target.x) * segment, target.y + (portY - target.y) * segment);
  if (trace > .85) ctx.lineTo(elbowX + (portX - elbowX) * (trace - .85) / .15, portY);
  ctx.stroke();

  const radius = size * .012;
  ctx.fillStyle = '#fff7e9';
  ctx.beginPath();
  ctx.arc(target.x, target.y, radius * .48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (bullseye) {
    const sweep = clamp((age - 130) / 380, 0, 1);
    for (const scale of [1.4, 2.35]) {
      ctx.beginPath();
      ctx.arc(target.x, target.y, radius * scale, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * sweep);
      ctx.stroke();
    }
    const pulse = (Math.max(0, age - 130) % 980) / 980;
    ctx.save();
    ctx.globalAlpha *= (1 - pulse) * .85;
    ctx.beginPath();
    ctx.arc(target.x, target.y, radius * (2.35 + pulse * 2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.globalAlpha *= clamp((age - 270) / 180, 0, 1);
  if (!bullseye) {
    ctx.beginPath();
    ctx.roundRect(x, y, boxWidth, boxHeight, size * .009);
    ctx.fill();
    ctx.stroke();
  }
  drawContents({ x, y, width: boxWidth, height: boxHeight });
  ctx.restore();
}

export function drawFeatureReadout(ctx: CanvasRenderingContext2D, width: number, height: number,
  popup: Popup, rows: readonly [string, string]) {
  const size = Math.min(width, height);
  const fontSize = Math.min(clamp(size * .027, 10, 25), size * .033);
  const pad = fontSize * .62;
  drawPopup(ctx, width, height, popup, size * .34, fontSize * 2.85, '#ff9f50', false, box => {
    ctx.fillStyle = '#af440e';
    ctx.font = `600 ${fontSize}px "Cascadia Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    rows.forEach((row, index) => {
      const typed = Math.max(0, Math.min(row.length, Math.floor((popup.age - 310 - index * 215) / 32)));
      if (typed === 0) return;
      const textY = box.y + box.height * (index === 0 ? .29 : .72);
      const content = row.slice(0, typed);
      const textWidth = box.width - 2 * pad;
      ctx.fillText(content, box.x + pad, textY, textWidth);
      if (typed < row.length) {
        const cursorX = box.x + pad + Math.min(ctx.measureText(content).width + 2, textWidth);
        ctx.fillRect(cursorX, textY - fontSize * .36, Math.max(1, fontSize * .08), fontSize * .72);
      }
    });
  });
}

export function drawScanGauge(ctx: CanvasRenderingContext2D, width: number, height: number,
  popup: Popup, metric: typeof scanMetrics[number], seed: number) {
  const panelWidth = Math.min(width, height) * .28;
  const panelHeight = panelWidth * .88;
  const { age } = popup;
  const scoreTime = Math.max(0, age - 350);
  const step = Math.floor(scoreTime / 720);
  const from = step ? 12 + mixReadoutSeed(seed + step) % 85 : 0;
  const to = 12 + mixReadoutSeed(seed + step + 1) % 85;
  const progress = Math.min(1, scoreTime % 720 / 570);
  const fraction = (from + (to - from) * (progress * progress * (3 - 2 * progress))) / 100;
  const { max, isHigherBetter } = metric;
  const value = max === 5 ? Math.round(fraction * max * 10) / 10 : Math.round(fraction * max);
  const color = getScoreHexColor({ value, max, isHigherBetter, label: metric.label, originalString: '' });

  drawPopup(ctx, width, height, popup, panelWidth, panelHeight, color, true, ({x, y}) => {
    const centerX = x + panelWidth / 2;
    const centerY = y + panelHeight * .53;
    const radius = panelHeight * .265;
    const start = Math.PI * .75;
    const range = Math.PI * 1.5;
    const end = start + range * value / max;
    const edge = popup.onRight ? x : x + panelWidth;
    const bracket = panelWidth * .083;
    const inset = panelWidth * .028;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, panelHeight * .009);
    ctx.beginPath();
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const px = dx === 1 ? x + inset : x + panelWidth - inset;
      const py = dy === 1 ? y + inset : y + panelHeight - inset;
      ctx.moveTo(px + bracket * dx, py);
      ctx.lineTo(px, py);
      ctx.lineTo(px, py + bracket * dy);
    }
    ctx.moveTo(edge, y + panelHeight / 2);
    ctx.lineTo(edge + (popup.onRight ? bracket : -bracket), y + panelHeight / 2);
    ctx.stroke();

    ctx.save();
    ctx.lineWidth = Math.max(1, panelHeight * .035);
    ctx.strokeStyle = 'rgba(6,18,37,.78)';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, start, start + range);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, panelHeight * .019);
    for (let tick = 0; tick < 31; tick++) {
      const angle = start + range * tick / 30;
      const inner = radius * (tick % 5 === 0 ? 1.09 : 1.16);
      const outer = radius * 1.26;
      ctx.strokeStyle = angle <= end ? color : '#b4d1eb';
      ctx.beginPath();
      ctx.moveTo(centerX + inner * Math.cos(angle), centerY + inner * Math.sin(angle));
      ctx.lineTo(centerX + outer * Math.cos(angle), centerY + outer * Math.sin(angle));
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, panelHeight * .026);
    ctx.shadowColor = color;
    ctx.shadowBlur = panelHeight * .095;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, start, end);
    ctx.stroke();
    ctx.fillStyle = '#edffff';
    ctx.beginPath();
    ctx.arc(centerX + radius * Math.cos(end), centerY + radius * Math.sin(end), panelHeight * .022, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#071320';
    ctx.lineWidth = Math.max(2, panelHeight * .027);
    ctx.fillStyle = '#e8f7ff';
    const drawLabel = (label: string, atY: number, maxWidth: number) => {
      ctx.strokeText(label, centerX, atY, maxWidth);
      ctx.fillText(label, centerX, atY, maxWidth);
    };
    ctx.font = `700 ${panelHeight * .115}px Orbitron, monospace`;
    drawLabel(metric.label.toUpperCase(), y + panelHeight * .137, panelWidth * .88);
    ctx.font = `700 ${panelHeight * .17}px Orbitron, monospace`;
    drawLabel(`${value}/${max}`, centerY, radius * 1.77);
    ctx.font = `600 ${panelHeight * .082}px monospace`;
    drawLabel('PREVIEW', y + panelHeight * .875, panelWidth * .84);
  });
}
