import { drawFeatureReadout, drawScanGauge, mixReadoutSeed, scanMetrics } from './featureReadout';
import { eyeRefiner } from './eyeRefinement';
import { projectFaceCells } from './faceSurface';
import type { FaceMesh as Detector, NormalizedLandmarkList } from '@mediapipe/face_mesh';

type Point = { x: number; y: number };
const runtime = window as typeof window & {
  FaceMesh?: new (options: {locateFile: (file: string) => string}) => Detector;
};
export interface ContourMesh {
  outline: Point[];
  openings: Point[][];
  cells: ReturnType<typeof projectFaceCells>;
  nose: Point[];
  featureDetails?: {points: Point[]; closed: boolean}[][];
  landmarks468?: Point[];
}

export async function fitContourMesh(image: HTMLImageElement): Promise<ContourMesh | null> {
  if (typeof runtime.FaceMesh !== 'function') {
    return null;
  }
  const detector = new runtime.FaceMesh({locateFile: file => '/face-mesh/' + file});
  let points: NormalizedLandmarkList | undefined;
  try {
    detector.setOptions({maxNumFaces: 1, refineLandmarks: true, selfieMode: false });
    detector.onResults(result => { points = result.multiFaceLandmarks?.[0]; });
    await detector.send({image});
    if (!points) {
      detector.setOptions({refineLandmarks: false});
      await detector.send({image});
    }
    const first = points as NormalizedLandmarkList | undefined;
    if (!first || first.length < 468) return null;
    const width = image.naturalWidth, height = image.naturalHeight;
    const left = Math.min(...first.map(p => p.x));
    const right = Math.max(...first.map(p => p.x));
    const top = Math.min(...first.map(p => p.y));
    const bottom = Math.max(...first.map(p => p.y));
    const x = Math.max(0, Math.floor((left - (right - left) * .13) * width));
    const y = Math.max(0, Math.floor((top - (bottom - top) * .13) * height));
    const w = Math.min(width - x, Math.ceil((right + (right - left) * .13) * width) - x);
    const h = Math.min(height - y, Math.ceil((bottom + (bottom - top) * .13) * height) - y);
    let details = first;
    if (w > 30 && h > 30) {
      const crop = document.createElement('canvas');
      const scale = 768 / Math.max(w, h);
      crop.width = Math.round(w * scale);
      crop.height = Math.round(h * scale);
      const ctx = crop.getContext('2d');
      if (ctx) {
        ctx.drawImage(image, x, y, w, h, 0, 0, crop.width, crop.height);
        points = undefined;
        try {
          await detector.send({image: crop});
          const refined = (points as NormalizedLandmarkList | undefined)?.map(p => ({
            ...p, x: (x + p.x * w) / width, y: (y + p.y * h) / height
          }));
          if (refined && refined.length >= first.length && [33, 133, 362, 263, 61, 291, 17, 1].every(i =>
            Math.hypot(refined[i].x - first[i].x, refined[i].y - first[i].y) < .022)) {
            details = refined.map((p, i) => ({
              ...p, x: first[i].x * .4 + p.x * .6, y: first[i].y * .4 + p.y * .6,
            }));
          }
        } catch (error) {
          console.warn('Close-up landmark refinement unavailable', error);
        }
      }
    }
    const select = (source: NormalizedLandmarkList, indices: number[]) => indices.map(i => source[i]);
    const eyeIndices = [
      [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7],
      [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382],
    ];
    const refine = eyeRefiner(image);
    const eyeContours = eyeIndices.map(indices => refine(select(details, indices)));
    const fitted = details.slice();
    eyeIndices.forEach((indices, eye) => indices.forEach((index, i) => {
      fitted[index] = {...fitted[index], ...eyeContours[eye][i]};
    }));
    const openings = [
      ...eyeContours,
      select(details, [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]),
    ];
    return {
      outline: select(details, [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]),
      openings,
      nose: select(details, [168, 193, 122, 196, 209, 129, 64, 98, 2, 327, 294, 358, 429, 419, 351, 417]),
      featureDetails: [
        details.length >= 478 ? [{points: select(details, [469, 470, 471, 472]), closed: true}] : [],
        details.length >= 478 ? [{points: select(details, [474, 475, 476, 477]), closed: true}] : [],
        [{points: select(details, [168, 6, 197, 195, 5, 4, 1]), closed: false}],
        [{points: select(details, [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]), closed: true}],
      ],
      cells: projectFaceCells(fitted),
      landmarks468: fitted.map(({ x, y }) => ({ x, y })),
    };
  } finally {
    await detector.close();
  }
}

function tracePolygon(ctx: CanvasRenderingContext2D, points: Point[]) {
  points.forEach(({x, y}, index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}

const scanStages = [
  { duration: 7500, view: 'overview', zoom: 1 },
  { duration: 6000, view: 'eyes', zoom: 1.62 },
  { duration: 7500, view: 'overview', zoom: 1 },
  { duration: 6000, view: 'leftCheek', zoom: 1.78 },
  { duration: 7500, view: 'overview', zoom: 1 },
  { duration: 6000, view: 'nose', zoom: 1.92 },
  { duration: 7500, view: 'overview', zoom: 1 },
  { duration: 6000, view: 'rightCheek', zoom: 1.78 },
  { duration: 7500, view: 'overview', zoom: 1 },
  { duration: 6000, view: 'mouth', zoom: 1.95 },
  { duration: 6000, view: 'pullback', zoom: 1 },
] as const;

export function meshWave(elapsed: number) {
  const waveDuration = 6000;
  const pass = Math.floor(elapsed / waveDuration);
  const patterns = ['downward', 'diagonal', 'outward', 'diagonal', 'scattered', 'diagonal'] as const;
  return {pattern: patterns[pass % patterns.length], phase: (elapsed % waveDuration) / waveDuration,
    orange: pass % 2 === 1, reverse: pass % 4 === 3};
}

function burstIndex(seed: number, count: number) {
  // Stable within each burst and different on the next pass.
  const noise = Math.sin((seed + 1) * 127.1) * 43758.5453;
  return Math.floor((noise - Math.floor(noise)) * count);
}

export function scanStage(elapsed: number) {
  let phase = elapsed;
  for (const stage of scanStages) {
    if (phase < stage.duration) return {...stage, phase};
    phase -= stage.duration;
  }
  return {view: 'ambient' as const, duration: Infinity, phase, zoom: 1};
}

function centerOf(points: Point[]): Point {
  const {left, right, top, bottom} = featureBounds(points);
  return {x: (left + right) / 2, y: (top + bottom) / 2};
}

export function scanTarget(mesh: ContourMesh, view: ReturnType<typeof scanStage>['view']): Point {
  const [leftEye, rightEye, mouth] = mesh.openings;
  if (view === 'eyes') return centerOf([...leftEye, ...rightEye]);
  if (view === 'nose') return centerOf(mesh.nose);
  if (view === 'mouth') return centerOf(mouth);
  if (view === 'leftCheek' || view === 'rightCheek') {
    const eye = centerOf(view === 'leftCheek' ? leftEye : rightEye);
    const lips = centerOf(mouth);
    return {x: eye.x + (eye.x - lips.x) * .19, y: eye.y + (lips.y - eye.y) * .54};
  }
  return centerOf(mesh.outline);
}

function scanFeature(mesh: ContourMesh, index: number, phase: number) {
  return {contour: [mesh.openings[0], mesh.openings[1], mesh.nose, mesh.openings[2]][index],
    index, detail: mesh.featureDetails?.[index] ?? [], phase};
}

function featureBounds(points: Point[]) {
  return {left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)),
    top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y))};
}

function expandOpening(points: Point[], eye: boolean): Point[] {
  const {left, right, top, bottom} = featureBounds(points);
  const centerX = (left + right) / 2, centerY = (top + bottom) / 2;
  const span = right - left, height = bottom - top;
  const scaleY = Math.max(eye ? 1.65 : 1.44, 1 + span * (eye ? .24 : .13) / Math.max(height, .001));
  return points.map(({x,y}) => ({
    x:centerX + (x-centerX) * (eye ? 1.28 : 1.21),
    y:centerY + (y-centerY) * scaleY,
  }));
}

// Interpolate through the detected points so magnification does not turn eyelids into polygons.
function traceContour(ctx: CanvasRenderingContext2D, points: Point[], closed: boolean) {
  ctx.moveTo(points[0].x, points[0].y);
  const at = (index: number) => closed ? points[(index + points.length) % points.length]
    : points[Math.max(0, Math.min(index, points.length - 1))];
  const segments = closed ? points.length : points.length - 1;
  for (let i = 0; i < segments; i++) {
    const previous = at(i - 1), start = at(i), end = at(i + 1), next = at(i + 2);
    ctx.bezierCurveTo(
      start.x + (end.x - previous.x) * .14, start.y + (end.y - previous.y) * .14,
      end.x - (next.x - start.x) * .14, end.y - (next.y - start.y) * .14,
      end.x, end.y,
    );
  }
  if (closed) ctx.closePath();
}

function drawFeatureLock(ctx: CanvasRenderingContext2D, feature: ReturnType<typeof scanFeature>,
  width: number, height: number, strength: number) {
  if (strength <= 0) return;
  const points = feature.contour.map(({x,y}) => ({x:x*width,y:y*height}));
  const color = ['#53ffd7', '#53ffd7', '#ffc874', '#ff86d9'][feature.index];
  const {left, right, top, bottom} = featureBounds(points);
  const span = right - left;
  const line = Math.max(.65, width / 630);
  ctx.save();
  ctx.globalAlpha *= strength;
  ctx.strokeStyle = color;
  ctx.lineWidth = line * .72;
  ctx.globalAlpha *= .70;
  ctx.lineJoin = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.max(3, span * .09);
  ctx.beginPath();
  traceContour(ctx, points, true);
  ctx.stroke();
  const perimeter = points.reduce((sum, p, i) => {
    const next = points[(i + 1) % points.length];
    return sum + Math.hypot(next.x - p.x, next.y - p.y);
  }, 0);
  if (perimeter > 0) {
    ctx.setLineDash([perimeter * .13, perimeter * .87]);
    ctx.lineDashOffset = -perimeter * feature.phase / 1800;
    ctx.lineWidth = line * 2;
    ctx.strokeStyle = '#edffff';
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.lineWidth = line * .72;
  ctx.strokeStyle = color;
  for (const detail of feature.detail) {
    ctx.beginPath();
    ctx.setLineDash([line * 2, line * 2.6]);
    ctx.lineDashOffset = -feature.phase / 90;
    traceContour(ctx, detail.points.map(({x,y}) => ({x:x*width,y:y*height})), detail.closed);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.globalAlpha = strength;
  const eye = feature.index < 2;
  const padX = Math.max(4, span * (.22 + .07 * (1 - strength)));
  const padY = Math.max(4, span * (eye ? .23 : .17));
  const centerX = (left + right) / 2, centerY = (top + bottom) / 2;
  const radiusX = (right - left) * .64 + padX * .65;
  const radiusY = (bottom - top) * .65 + padY * .65;
  ctx.strokeStyle = color;
  ctx.lineWidth = line * .92;
  ctx.shadowBlur = 0;
  const angle = feature.phase / 1150;
  for (let i = 0; i < 4; i++) {
    const start = angle + i * Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, start, start + Math.PI * .29);
    ctx.stroke();
  }

  const corner = Math.max(2, span * .095);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = line * .68;
  ctx.beginPath();
  for (const [x, y, dx, dy] of [
    [left-padX, top-padY, 1, 1], [right+padX, top-padY, -1, 1],
    [right+padX, bottom+padY, -1, -1], [left-padX, bottom+padY, 1, -1],
  ]) {
    ctx.moveTo(x + dx * corner, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * corner);
  }
  ctx.stroke();
  ctx.restore();
}

function drawFaceOutline(ctx: CanvasRenderingContext2D, outline: Point[], center: Point,
  span: number, elapsed: number, reducedMotion: boolean, orange: boolean) {
  const lineWidth = Math.max(.7, span / 450);
  const seconds = elapsed / 1000;
  const glow = reducedMotion ? .35 : .5 + .5 * Math.sin(seconds * 2.1);
  const outer = outline.map(({x,y}) => ({
    x: center.x + (x - center.x) * (1.036 + .012 * glow),
    y: center.y + (y - center.y) * (1.03 + .012 * glow),
  }));
  const lengths = outer.map((p, i) => {
    const next = outer[(i + 1) % outer.length];
    return Math.hypot(next.x - p.x, next.y - p.y);
  });
  const perimeter = lengths.reduce((sum, length) => sum + length, 0);
  const pulseArc = perimeter * .105;

  ctx.save();
  ctx.strokeStyle = `rgba(${orange ? "255,171,75" : "131,196,250"},${.36 + .22 * glow})`;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  tracePolygon(ctx, outline);
  ctx.stroke();
  ctx.strokeStyle = orange ? 'rgba(255,151,58,.29)' : 'rgba(97,178,248,.29)';
  ctx.beginPath();
  tracePolygon(ctx, outer);
  ctx.stroke();

  if (!reducedMotion && perimeter > 0) {
    ctx.strokeStyle = orange ? '#ffc078' : '#b4e5ff';
    ctx.shadowColor = orange ? '#ff8a36' : '#559df5';
    ctx.shadowBlur = Math.max(2, span / 95);
    ctx.lineWidth = lineWidth * 1.75;
    ctx.setLineDash([pulseArc, perimeter / 2 - pulseArc]);
    ctx.lineDashOffset = -(seconds * perimeter / 7 % perimeter);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

const featureReadouts = [
  { metric: 0, title: 'Eye alignment', details: ['Comparing eye spacing', 'Checking facial balance', 'Mapping eyelid contours'] },
  { metric: 3, title: 'Cheek pigmentation', details: ['Checking tone uniformity', 'Mapping visible spots', 'Reviewing color variation'] },
  { metric: 4, title: 'Nose proportions', details: ['Tracing the nasal bridge', 'Comparing facial midline', 'Checking nose width'] },
  { metric: 2, title: 'Outer eye area', details: ['Reviewing visible lines', 'Tracing eye contours', 'Checking fine line detail'] },
  { metric: 1, title: 'Cheek texture', details: ['Reviewing skin smoothness', 'Checking pore visibility', 'Mapping surface texture'] },
  { metric: 5, title: 'Lip contour', details: ['Tracing the lip border', 'Checking shape and balance', 'Reviewing visible lip lines'] },
];

function drawScanReadout(ctx: CanvasRenderingContext2D, mesh: ContourMesh, stage: ReturnType<typeof scanStage>,
  width: number, height: number, elapsed: number) {
  const features = [
    centerOf(mesh.openings[0]),
    scanTarget(mesh, 'rightCheek'),
    scanTarget(mesh, 'nose'),
    centerOf(mesh.openings[1]),
    scanTarget(mesh, 'leftCheek'),
    scanTarget(mesh, 'mouth'),
  ];
  const interval = stage.view === 'overview' || stage.view === 'ambient' || stage.view === 'pullback' ? 2500 : 3000;
  const slot = Math.floor(stage.phase / interval);
  const startTime = Math.round(elapsed - stage.phase + slot * interval);
  const age = elapsed - startTime;
  const duration = Math.min(interval, stage.duration - slot * interval);
  const opacity = Math.min(1, (age - 120) / 220, (duration - age - 70) / 420);
  if (opacity <= 0) return;
  const focus: Partial<Record<ReturnType<typeof scanStage>['view'], number>> = { leftCheek: 4, rightCheek: 1, nose: 2, mouth: 5 };
  const feature = stage.view === 'eyes' ? (slot === 0 ? 0 : 3)
    : (focus[stage.view] ?? (mixReadoutSeed(startTime) % 3) * 2 + (slot % 2));
  const transform = ctx.getTransform();
  const project = ({x, y}: Point) => transform.transformPoint({x: x * width, y: y * height});
  const target = project(features[feature]);
  const corner = Math.floor(startTime / 1900) % 4;
  const onRight = corner % 2 === 1;
  const atTop = corner < 2;
  drawScanGauge(ctx, width, height, {target, age, opacity, onRight, atTop},
    scanMetrics[featureReadouts[feature].metric], startTime);

  const secondary = [3, 4, 5, 0, 1, 2][feature];
  const notes = featureReadouts[secondary];
  const detail = notes.details[mixReadoutSeed(startTime + 19) % notes.details.length];
  drawFeatureReadout(ctx, width, height, {
    target: project(features[secondary]), age: age - 170, opacity, onRight: !onRight, atTop: !atTop,
  }, [notes.title, detail]);
}

export function drawContourMesh(ctx: CanvasRenderingContext2D, mesh: ContourMesh,
  width: number, height: number, elapsed: number, reducedMotion: boolean) {
  const pixels = ({x, y}: Point) => ({x: x * width, y: y * height});
  const outline = mesh.outline.map(pixels);
  const left = Math.min(...outline.map(p => p.x)), right = Math.max(...outline.map(p => p.x));
  const top = Math.min(...outline.map(p => p.y)), bottom = Math.max(...outline.map(p => p.y));
  const span = right - left;
  if (span < 2 || bottom - top < 2) return;
  const center = {x: (left + right) / 2, y: (top + bottom) / 2};

  ctx.save();
  ctx.beginPath();
  tracePolygon(ctx, outline);
  mesh.openings.forEach((opening, index) => traceContour(ctx, expandOpening(opening, index < 2).map(pixels), true));
  ctx.clip('evenodd');

  const bands: Path2D[] = Array.from({length: 7}, () => new Path2D());
  const faceHeight = bottom - top;
  const stage = scanStage(elapsed);
  const wave = meshWave(reducedMotion ? 0 : elapsed);
  const passStart = Math.floor(elapsed / 6000);
  const origin = wave.pattern === 'scattered' && mesh.cells.length
    ? mesh.cells[burstIndex(passStart, mesh.cells.length)].points[0] : null;
  const envelope = Math.min(1, wave.phase * 12, (1 - wave.phase) * 8);
  function addCell(path: Path2D, points: Point[]) {
    points.forEach(({x, y}, index) => index ? path.lineTo(x * width, y * height) : path.moveTo(x * width, y * height));
    path.closePath();
  }
  for (const cell of mesh.cells) {
    const sample = cell.points[0];
    const x = (sample.x * width - left) / span;
    const y = (sample.y * height - top) / faceHeight;
    let strength: number;
    if (reducedMotion) {
      strength = .32;
    } else if (wave.pattern === 'downward') {
      const head = -.08 + wave.phase * 1.18;
      strength = envelope * Math.exp(-(((y - head) / .125) ** 2));
    } else if (wave.pattern === 'diagonal') {
      const diagonal = (wave.reverse ? 1 - x : x) * .72 + y * .28;
      const head = -.10 + wave.phase * 1.20;
      strength = envelope * Math.exp(-(((diagonal - head) / .11) ** 2));
    } else {
      const distance = origin
        ? Math.hypot((sample.x - origin.x) * width / span, (sample.y - origin.y) * height / span)
        : Math.hypot(x - .5, (y - .48) * 1.05);
      const radius = wave.phase * (origin ? 1.55 : .84);
      strength = envelope * Math.exp(-(((distance - radius) / .09) ** 2));
    }
    const band = Math.round(strength * 6);
    if (band) addCell(bands[band], cell.points);
  }
  bands.forEach((path, index) => {
    if (index === 0) return;
    const color = wave.orange ? '255,166,66' : '124,202,255';
    ctx.strokeStyle = `rgba(${color},${.13 + index * .14})`;
    if (index > 2) {
      ctx.fillStyle = `rgba(${wave.orange ? '255,127,40' : '78,175,255'},${(index - 2) * .091})`;
      ctx.fill(path);
    }
    ctx.lineWidth = Math.max(.48, span / 500 * (1 + index * .14));
    ctx.shadowColor = wave.orange ? 'rgba(255,132,56,.65)' : 'rgba(73,154,255,.55)';
    ctx.shadowBlur = index >= 5 ? span / 95 : 0;
    ctx.stroke(path);
    if (index === 6) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = wave.orange ? 'rgba(255,229,194,.85)' : 'rgba(221,247,255,.85)';
      ctx.lineWidth *= .48;
      ctx.stroke(path);
    }
  });
  ctx.restore();

  drawFaceOutline(ctx, outline, center, span, elapsed, reducedMotion, wave.orange);
  if (!reducedMotion) {
    const indices = stage.view === 'eyes' ? [0, 1] : stage.view === 'nose' ? [2]
      : stage.view === 'mouth' ? [3] : [];
    const strength = Math.max(0, Math.min(1, (stage.phase - 650) / 520,
      (stage.duration - stage.phase - 680) / 660));
    for (const index of indices) {
      const localPhase = stage.phase + (index === 1 ? 480 : 0);
      drawFeatureLock(ctx, scanFeature(mesh, index, localPhase), width, height, strength);
    }
    drawScanReadout(ctx, mesh, stage, width, height, elapsed);
  }
}
