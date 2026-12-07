import canonicalFace from './canonicalFace.json';
import {
  drawFeatureReadout,
  drawScanGauge,
  mixReadoutSeed,
  scanMetrics,
} from './featureReadout';

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface FeatureCurve {
  points: NormalizedPoint[];
  closed: boolean;
}

export interface ContourMesh {
  outline: NormalizedPoint[];
  nose: NormalizedPoint[];
  featureDetails: FeatureCurve[][];
  cells: NormalizedPoint[][];
  openings: NormalizedPoint[][];
  landmarks468?: NormalizedPoint[];
}

export type ScanView = 'overview' | 'eyes' | 'midface' | 'mouth' | 'forehead';

interface FaceMeshInstance {
  setOptions(options: Record<string, unknown>): void;
  onResults(cb: (results: { multiFaceLandmarks?: Array<Array<{ x: number; y: number; z?: number }>> }) => void): void;
  send(input: { image: HTMLImageElement }): Promise<void>;
  close?: () => Promise<void> | void;
}

declare global {
  interface Window {
    FaceMesh?: new (config: { locateFile: (file: string) => string }) => FaceMeshInstance;
  }
}

const LOCAL_FACE_MESH_FILES = new Set([
  'face_mesh.binarypb',
  'face_mesh.js',
  'face_mesh_solution_packed_assets.data',
  'face_mesh_solution_simd_wasm_bin.data',
  'face_mesh_solution_simd_wasm_bin.js',
  'face_mesh_solution_simd_wasm_bin.wasm',
  'face_mesh_solution_wasm_bin.js',
]);

const FACE_OVAL_IDX = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
  148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];
const LEFT_EYE_IDX = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
const RIGHT_EYE_IDX = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382];
const LEFT_BROW_IDX = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const RIGHT_BROW_IDX = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
const NOSE_BRIDGE_IDX = [168, 6, 197, 195, 5, 4, 1, 2];
const NOSE_OUTLINE_IDX = [168, 4, 1, 2, 327, 326, 2, 97, 98];
const LIPS_OUTER_IDX = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const LIPS_INNER_IDX = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];

const LEFT_EYE_SET = new Set(LEFT_EYE_IDX);
const RIGHT_EYE_SET = new Set(RIGHT_EYE_IDX);
const MOUTH_INNER_SET = new Set(LIPS_INNER_IDX);

let sharedFaceMeshPromise: Promise<FaceMeshInstance | null> | null = null;
let sharedFaceMeshQueue: Promise<unknown> = Promise.resolve();

async function getFaceMeshInstance(): Promise<FaceMeshInstance | null> {
  if (typeof window === 'undefined' || !window.FaceMesh) {
    return null;
  }
  if (!sharedFaceMeshPromise) {
    sharedFaceMeshPromise = (async () => {
      try {
        const instance = new window.FaceMesh({
          locateFile: (file: string) =>
            LOCAL_FACE_MESH_FILES.has(file)
              ? `/face-mesh/${file}`
              : `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`,
        });
        instance.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        return instance;
      } catch (err) {
        console.warn('MediaPipe FaceMesh unavailable, using 68-point fallback:', err);
        return null;
      }
    })();
  }
  return sharedFaceMeshPromise;
}

function buildMeshFrom468(rawLandmarks: Array<{ x: number; y: number }>): ContourMesh {
  const landmarks468: NormalizedPoint[] = rawLandmarks.map((pt) => ({ x: pt.x, y: pt.y }));
  const pick = (indices: number[]): NormalizedPoint[] =>
    indices.map((i) => landmarks468[i]).filter(Boolean);

  const cells: NormalizedPoint[][] = [];
  const triangles = (canonicalFace as { triangles?: number[][][] }).triangles ?? [];
  for (const tri of triangles) {
    if (!Array.isArray(tri) || tri.length !== 3) continue;
    const i0 = tri[0]?.[0];
    const i1 = tri[1]?.[0];
    const i2 = tri[2]?.[0];
    if (typeof i0 !== 'number' || typeof i1 !== 'number' || typeof i2 !== 'number') continue;
    if (
      (LEFT_EYE_SET.has(i0) && LEFT_EYE_SET.has(i1) && LEFT_EYE_SET.has(i2)) ||
      (RIGHT_EYE_SET.has(i0) && RIGHT_EYE_SET.has(i1) && RIGHT_EYE_SET.has(i2)) ||
      (MOUTH_INNER_SET.has(i0) && MOUTH_INNER_SET.has(i1) && MOUTH_INNER_SET.has(i2))
    ) {
      continue;
    }
    const a = landmarks468[i0];
    const b = landmarks468[i1];
    const c = landmarks468[i2];
    if (a && b && c) {
      cells.push([a, b, c]);
    }
  }

  return {
    outline: pick(FACE_OVAL_IDX),
    nose: pick(NOSE_OUTLINE_IDX),
    featureDetails: [
      [
        { points: pick(LEFT_BROW_IDX), closed: true },
        { points: pick(RIGHT_BROW_IDX), closed: true },
      ],
      [
        { points: pick(LEFT_EYE_IDX), closed: true },
        { points: pick(RIGHT_EYE_IDX), closed: true },
      ],
      [{ points: pick(NOSE_BRIDGE_IDX), closed: false }],
      [
        { points: pick(LIPS_OUTER_IDX), closed: true },
        { points: pick(LIPS_INNER_IDX), closed: true },
      ],
    ],
    cells,
    openings: [pick(LEFT_EYE_IDX), pick(RIGHT_EYE_IDX), pick(LIPS_INNER_IDX)],
    landmarks468,
  };
}

export async function fitContourMesh(image: HTMLImageElement): Promise<ContourMesh | null> {
  const run = async (): Promise<ContourMesh | null> => {
    const faceMesh = await getFaceMeshInstance();
    if (!faceMesh) return null;

    return new Promise<ContourMesh | null>((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, 4500);

      faceMesh.onResults((results) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const firstFace = results.multiFaceLandmarks?.[0];
        if (!firstFace || firstFace.length < 468) {
          resolve(null);
          return;
        }
        resolve(buildMeshFrom468(firstFace));
      });

      faceMesh.send({ image }).catch(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(null);
        }
      });
    });
  };

  const task = sharedFaceMeshQueue.then(run, run);
  sharedFaceMeshQueue = task.catch(() => null);
  return task;
}

const SCAN_STAGES: ReadonlyArray<{ view: ScanView; duration: number }> = [
  { view: 'overview', duration: 2800 },
  { view: 'forehead', duration: 2800 },
  { view: 'eyes', duration: 2800 },
  { view: 'midface', duration: 2800 },
  { view: 'mouth', duration: 2800 },
];

export function scanStage(elapsedMs: number): {
  view: ScanView;
  duration: number;
  phase: number;
  zoom: number;
} {
  const total = SCAN_STAGES.reduce((sum, s) => sum + s.duration, 0);
  let cursor = ((elapsedMs % total) + total) % total;
  for (const stage of SCAN_STAGES) {
    if (cursor < stage.duration) {
      // Keep zoom strictly at 1 so portrait size never jumps during loading or scanning
      return { view: stage.view, duration: stage.duration, phase: cursor, zoom: 1 };
    }
    cursor -= stage.duration;
  }
  return { view: 'overview', duration: 2800, phase: 0, zoom: 1 };
}

function averageNormalized(points: NormalizedPoint[]): NormalizedPoint {
  if (!points.length) return { x: 0.5, y: 0.48 };
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

export function scanPairTargets(
  mesh: ContourMesh,
  view: ScanView
): { left: NormalizedPoint; right: NormalizedPoint } {
  const outline = mesh.outline;
  const minX = outline.length ? Math.min(...outline.map((p) => p.x)) : 0.22;
  const maxX = outline.length ? Math.max(...outline.map((p) => p.x)) : 0.78;
  const minY = outline.length ? Math.min(...outline.map((p) => p.y)) : 0.14;
  const maxY = outline.length ? Math.max(...outline.map((p) => p.y)) : 0.88;
  const cx = (minX + maxX) / 2;
  const w = Math.max(0.12, maxX - minX);
  const h = Math.max(0.16, maxY - minY);

  let leftEye = { x: cx - w * 0.2, y: minY + h * 0.39 };
  let rightEye = { x: cx + w * 0.2, y: minY + h * 0.39 };
  if (mesh.openings.length >= 2 && mesh.openings[0].length && mesh.openings[1].length) {
    const e0 = averageNormalized(mesh.openings[0]);
    const e1 = averageNormalized(mesh.openings[1]);
    if (e0.x <= e1.x) {
      leftEye = e0;
      rightEye = e1;
    } else {
      leftEye = e1;
      rightEye = e0;
    }
  }

  let leftMouth = { x: cx - w * 0.16, y: minY + h * 0.74 };
  let rightMouth = { x: cx + w * 0.16, y: minY + h * 0.74 };
  if (mesh.openings.length >= 3 && mesh.openings[2].length) {
    const mouthPts = mesh.openings[2];
    leftMouth = mouthPts.reduce((best, p) => (p.x < best.x ? p : best), mouthPts[0]);
    rightMouth = mouthPts.reduce((best, p) => (p.x > best.x ? p : best), mouthPts[0]);
  }

  switch (view) {
    case 'forehead':
      return {
        left: { x: cx - w * 0.2, y: minY + h * 0.19 },
        right: { x: cx + w * 0.16, y: minY + h * 0.31 },
      };
    case 'eyes':
      return {
        left: { x: Math.max(minX + w * 0.06, leftEye.x - w * 0.08), y: leftEye.y },
        right: { x: rightEye.x + w * 0.01, y: rightEye.y + h * 0.068 },
      };
    case 'midface':
      return {
        left: { x: cx - w * 0.24, y: minY + h * 0.56 },
        right: { x: cx + w * 0.13, y: minY + h * 0.64 },
      };
    case 'mouth':
      return {
        left: { x: leftMouth.x, y: leftMouth.y },
        right: { x: cx + w * 0.18, y: minY + h * 0.85 },
      };
    case 'overview':
    default:
      return {
        left: { x: cx - w * 0.29, y: minY + h * 0.49 },
        right: { x: cx + w * 0.28, y: minY + h * 0.72 },
      };
  }
}

export function scanTarget(mesh: ContourMesh, view: ScanView): NormalizedPoint {
  if (view === 'eyes' && mesh.openings.length >= 2) {
    return averageNormalized([...mesh.openings[0], ...mesh.openings[1]]);
  }
  if (view === 'mouth' && mesh.openings.length >= 3) {
    return averageNormalized(mesh.openings[2]);
  }
  if (view === 'midface' && mesh.nose.length > 0) {
    return averageNormalized(mesh.nose);
  }
  if (view === 'forehead' && mesh.outline.length > 0) {
    const minY = Math.min(...mesh.outline.map((p) => p.y));
    const maxY = Math.max(...mesh.outline.map((p) => p.y));
    const center = averageNormalized(mesh.outline);
    return { x: center.x, y: minY + (maxY - minY) * 0.22 };
  }
  return averageNormalized(mesh.outline);
}

function drawPolyline(
  ctx: CanvasRenderingContext2D,
  pts: NormalizedPoint[],
  width: number,
  height: number,
  closed: boolean
) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * width, pts[0].y * height);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * width, pts[i].y * height);
  }
  if (closed) ctx.closePath();
  ctx.stroke();
}

const READOUT_ROWS: Record<ScanView, readonly [string, string]> = {
  overview: ['BIOMETRIC LOCK', 'Evaluating facial harmony & contour'],
  forehead: ['UPPER THIRD', 'Scanning dynamic frontalis & glabella'],
  eyes: ['PERIORBITAL', 'Measuring canthal tone & tear trough'],
  midface: ['DERMAL CANVAS', 'Mapping pigment uniformity & pore mesh'],
  mouth: ['LOWER THIRD', 'Tracing nasolabial & perioral vector'],
};

export interface StageImageBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function drawScanCallouts(
  ctx: CanvasRenderingContext2D,
  stageWidth: number,
  stageHeight: number,
  imageRect: StageImageBounds,
  mesh: ContourMesh,
  elapsed: number,
  reducedMotion: boolean
) {
  if (reducedMotion || stageWidth <= 0 || stageHeight <= 0 || imageRect.width <= 0 || imageRect.height <= 0) {
    return;
  }

  const stage = scanStage(elapsed);
  const cycleIdx = Math.floor(elapsed / 2800);
  const metric = scanMetrics[cycleIdx % scanMetrics.length];
  const phaseAlpha = Math.min(1, stage.phase / 350, (stage.duration - stage.phase) / 350);
  const pair = scanPairTargets(mesh, stage.view);

  const toStagePx = (pt: NormalizedPoint) => ({
    x: imageRect.x + pt.x * imageRect.width,
    y: imageRect.y + pt.y * imageRect.height,
  });

  // Alternate sides across cycles while keeping Gauge and Text on opposite sides & distinct facial spots
  const gaugeOnRight = cycleIdx % 2 === 1;
  const gaugeAtTop = cycleIdx % 4 < 2;
  const gaugeTargetPx = toStagePx(gaugeOnRight ? pair.right : pair.left);
  const textTargetPx = toStagePx(gaugeOnRight ? pair.left : pair.right);

  drawScanGauge(
    ctx,
    stageWidth,
    stageHeight,
    {
      target: gaugeTargetPx,
      age: stage.phase,
      opacity: Math.max(0, phaseAlpha),
      onRight: gaugeOnRight,
      atTop: gaugeAtTop,
      imageRect,
    },
    metric,
    mixReadoutSeed(cycleIdx + 17)
  );

  drawFeatureReadout(
    ctx,
    stageWidth,
    stageHeight,
    {
      target: textTargetPx,
      age: stage.phase,
      opacity: Math.max(0, phaseAlpha * 0.94),
      onRight: !gaugeOnRight,
      atTop: !gaugeAtTop,
      imageRect,
    },
    READOUT_ROWS[stage.view]
  );
}

export function drawContourMesh(
  ctx: CanvasRenderingContext2D,
  mesh: ContourMesh,
  width: number,
  height: number,
  elapsed: number,
  reducedMotion: boolean,
  showCallouts = true
) {
  const sweepY = reducedMotion ? 0.5 : (elapsed % 3200) / 3200;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Triangulated face surface wireframe
  ctx.lineWidth = Math.max(0.55, width * 0.00085);
  for (let i = 0; i < mesh.cells.length; i++) {
    const tri = mesh.cells[i];
    if (tri.length < 3) continue;
    const cy = (tri[0].y + tri[1].y + tri[2].y) / 3;
    const distFromSweep = Math.abs(cy - sweepY);
    const waveBoost = Math.max(0, 1 - distFromSweep / 0.14);
    ctx.strokeStyle =
      waveBoost > 0.05
        ? `rgba(0, 245, 212, ${(0.14 + waveBoost * 0.42).toFixed(3)})`
        : 'rgba(52, 211, 153, 0.13)';
    ctx.beginPath();
    ctx.moveTo(tri[0].x * width, tri[0].y * height);
    ctx.lineTo(tri[1].x * width, tri[1].y * height);
    ctx.lineTo(tri[2].x * width, tri[2].y * height);
    ctx.closePath();
    ctx.stroke();
  }

  // Outer silhouette & feature landmarks
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.52)';
  ctx.lineWidth = Math.max(1, width * 0.0014);
  drawPolyline(ctx, mesh.outline, width, height, true);

  ctx.strokeStyle = 'rgba(110, 231, 183, 0.58)';
  ctx.lineWidth = Math.max(0.9, width * 0.0012);
  drawPolyline(ctx, mesh.nose, width, height, false);

  for (const group of mesh.featureDetails) {
    for (const curve of group) {
      drawPolyline(ctx, curve.points, width, height, curve.closed);
    }
  }

  // Sweeping scan beam inside face bounds
  if (!reducedMotion && mesh.outline.length > 0) {
    const minY = Math.min(...mesh.outline.map((p) => p.y)) * height;
    const maxY = Math.max(...mesh.outline.map((p) => p.y)) * height;
    const minX = Math.min(...mesh.outline.map((p) => p.x)) * width;
    const maxX = Math.max(...mesh.outline.map((p) => p.x)) * width;
    const beamY = minY + (maxY - minY) * sweepY;
    const beamGrad = ctx.createLinearGradient(minX, beamY - 10, minX, beamY + 10);
    beamGrad.addColorStop(0, 'rgba(0, 245, 212, 0)');
    beamGrad.addColorStop(0.5, 'rgba(0, 245, 212, 0.42)');
    beamGrad.addColorStop(1, 'rgba(0, 245, 212, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(minX, beamY - 10, maxX - minX, 20);
  }

  ctx.restore();

  if (showCallouts && !reducedMotion) {
    drawScanCallouts(
      ctx,
      width,
      height,
      { x: 0, y: 0, width, height },
      mesh,
      elapsed,
      reducedMotion
    );
  }
}
