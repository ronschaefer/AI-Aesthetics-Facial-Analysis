import { eyeRefiner } from '../services/eyeRefinement';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { FaceLandmarks68 } from 'face-api.js';
import { projectSparseFaceCells } from '../services/faceSurface';
import type { AnalysisReport, PrimaryRecommendation } from '../types';
import {
  fitContourMesh,
  drawContourMesh,
  drawScanCallouts,
  scanStage,
  scanTarget,
  type ContourMesh,
  type StageImageBounds,
} from '../services/contourMesh';
import {
  computeGoldenRatioMetrics,
  drawGoldenRatioOverlay,
  drawTreatmentZoneOverlay,
  extractFaceAnatomy,
  resolveTreatmentOverlay,
  type FaceAnatomyPoints,
} from '../services/facialOverlays';

interface Props {
  image: HTMLImageElement;
  landmarks: FaceLandmarks68 | null;
  cropBox: { x: number; y: number; width: number; height: number } | null;
  startAnimation: boolean;
  landmarkDetector?: 'mediapipe' | 'face-api';
  analysisReport: AnalysisReport | null;
  appError: string | null;
  facialAnalysisCompleted: boolean;
  highlightedTreatment?: PrimaryRecommendation | null;
  showGoldenRatio?: boolean;
  onClearTreatmentPreview?: () => void;
}

function meshFromLandmarks(image: HTMLImageElement, landmarks: FaceLandmarks68, crop: NonNullable<Props['cropBox']>): ContourMesh {
  const point = ({ x, y }: { x: number; y: number }) => ({
    x: (x - crop.x) / image.naturalWidth,
    y: (y - crop.y) / image.naturalHeight,
  });
  const jaw = landmarks.getJawOutline().map(point);
  const brow = [...landmarks.getLeftEyeBrow(), ...landmarks.getRightEyeBrow()].map(point);
  const browY = Math.min(...brow.map((p) => p.y));
  const rise = Math.max(0.05, (jaw[8].y - browY) * 0.49);
  const centerX = (jaw[0].x + jaw[16].x) / 2;
  const span = (jaw[16].x - jaw[0].x) / 2;
  const forehead = Array.from({ length: 12 }, (_, i) => {
    const angle = (Math.PI * (i + 1)) / 13;
    return { x: centerX + span * Math.cos(angle), y: browY - rise * Math.sin(angle) };
  });
  const refine = eyeRefiner(image);
  const leftEye = refine(landmarks.getLeftEye().map(point));
  const rightEye = refine(landmarks.getRightEye().map(point));
  const fitted = landmarks.positions.map(point);
  fitted.splice(36, 12, ...leftEye, ...rightEye);
  return {
    outline: [...jaw, ...forehead],
    nose: [27, 30, 35, 34, 33, 32, 31].map((index) => point(landmarks.positions[index])),
    featureDetails: [
      [],
      [],
      [{ points: landmarks.positions.slice(27, 31).map(point), closed: false }],
      [{ points: landmarks.getMouth().slice(12).map(point), closed: true }],
    ],
    cells: projectSparseFaceCells(fitted, forehead),
    openings: [leftEye, rightEye, landmarks.getMouth().slice(0, 12).map(point)],
  };
}

function measureDrawnImageBounds(
  stageEl: HTMLDivElement,
  canvasEl: HTMLCanvasElement,
  image: HTMLImageElement
): StageImageBounds {
  const stageRect = stageEl.getBoundingClientRect();
  const canvasRect = canvasEl.getBoundingClientRect();
  const boxW = canvasRect.width;
  const boxH = canvasRect.height;
  const imgRatio = image.naturalWidth / Math.max(1, image.naturalHeight);
  const boxRatio = boxW / Math.max(1, boxH);

  let drawW = boxW;
  let drawH = boxH;
  if (imgRatio < boxRatio) {
    drawH = boxH;
    drawW = boxH * imgRatio;
  } else {
    drawW = boxW;
    drawH = boxW / imgRatio;
  }

  return {
    x: canvasRect.left - stageRect.left + (boxW - drawW) / 2,
    y: canvasRect.top - stageRect.top + (boxH - drawH) / 2,
    width: drawW,
    height: drawH,
  };
}

export default function ImageWithLandmarksCanvas({
  image,
  landmarks,
  cropBox,
  startAnimation,
  analysisReport,
  appError,
  facialAnalysisCompleted,
  landmarkDetector = 'mediapipe',
  highlightedTreatment = null,
  showGoldenRatio = false,
  onClearTreatmentPreview,
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement>(null);
  const fit = useRef<ContourMesh | null>(null);
  const [anatomyTick, setAnatomyTick] = useState(0);
  const [stageWidth, setStageWidth] = useState(0);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const updateWidth = () => setStageWidth(stageEl.clientWidth);
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let current = true;
    fit.current = landmarks && cropBox ? meshFromLandmarks(image, landmarks, cropBox) : null;
    setAnatomyTick((t) => t + 1);
    if (fit.current && landmarkDetector === 'mediapipe') {
      fitContourMesh(image)
        .then((mesh) => {
          if (current && mesh) {
            fit.current = mesh;
            setAnatomyTick((t) => t + 1);
          }
        })
        .catch((error) => console.warn('Using the initial landmark fit', error));
    }
    return () => {
      current = false;
    };
  }, [image, landmarks, cropBox, landmarkDetector]);

  const anatomy: FaceAnatomyPoints = useMemo(
    () => extractFaceAnatomy(image, landmarks, cropBox, fit.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [image, landmarks, cropBox, anatomyTick]
  );

  const goldenMetrics = useMemo(() => computeGoldenRatioMetrics(anatomy), [anatomy]);

  const treatmentPlan = useMemo(
    () => (highlightedTreatment ? resolveTreatmentOverlay(highlightedTreatment) : null),
    [highlightedTreatment]
  );

  const scanning = startAnimation && !facialAnalysisCompleted && !appError;
  const complete = facialAnalysisCompleted && !!analysisReport && !appError;

  const sideReserve =
    stageWidth >= 500 ? Math.round(Math.min(176, Math.max(132, stageWidth * 0.23))) : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const scale = Math.max(0.5, Math.min(4, 1000 / Math.max(image.naturalWidth, image.naturalHeight)));
    const width = (canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)));
    const height = (canvas.height = Math.max(1, Math.round(image.naturalHeight * scale)));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shouldAnimate = scanning || (!!treatmentPlan && !reducedMotion);
    let frame = 0;
    let start: number | undefined;

    const draw = (time: number) => {
      start ??= time;
      const elapsed = time - start;
      const mesh = fit.current;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      if (scanning && mesh && !reducedMotion) {
        const stage = scanStage(elapsed);
        const target = scanTarget(mesh, stage.view);
        const ramp = Math.max(0, Math.min(1, stage.phase / 1750, (stage.duration - stage.phase) / 1750));
        const ease = ramp * ramp * (3 - 2 * ramp);
        const maxZoom = stage.zoom;
        const zoom = 1 + (maxZoom - 1) * ease;
        const pan = (position: number, size: number) =>
          Math.max(size * (1 - zoom), Math.min(0, (size * 0.5 - position * size * maxZoom) * ease));
        ctx.translate(pan(target.x, width), pan(target.y, height));
        ctx.scale(zoom, zoom);
      }
      ctx.drawImage(image, 0, 0, width, height);
      if (scanning && mesh) {
        drawContourMesh(ctx, mesh, width, height, elapsed, reducedMotion, false);
      }
      if (showGoldenRatio) {
        drawGoldenRatioOverlay(ctx, anatomy, goldenMetrics, width, height);
      }
      if (treatmentPlan) {
        drawTreatmentZoneOverlay(ctx, anatomy, treatmentPlan, width, height, elapsed, reducedMotion);
      }
      ctx.restore();

      const stageEl = stageRef.current;
      const hudCanvas = hudCanvasRef.current;
      const hudCtx = hudCanvas?.getContext('2d');
      if (stageEl && hudCanvas && hudCtx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = Math.max(1, stageEl.clientWidth);
        const cssH = Math.max(1, stageEl.clientHeight);
        const targetHudW = Math.round(cssW * dpr);
        const targetHudH = Math.round(cssH * dpr);
        if (hudCanvas.width !== targetHudW || hudCanvas.height !== targetHudH) {
          hudCanvas.width = targetHudW;
          hudCanvas.height = targetHudH;
        }
        hudCtx.setTransform(1, 0, 0, 1, 0, 0);
        hudCtx.clearRect(0, 0, targetHudW, targetHudH);
        if (scanning && mesh && !reducedMotion) {
          hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const imageBounds = measureDrawnImageBounds(stageEl, canvas, image);
          drawScanCallouts(hudCtx, cssW, cssH, imageBounds, mesh, elapsed, reducedMotion);
        }
      }

      if (shouldAnimate) frame = requestAnimationFrame(draw);
    };

    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [image, scanning, showGoldenRatio, treatmentPlan, anatomy, goldenMetrics, stageWidth]);

  return (
    <div ref={stageRef} className="relative w-full h-full flex items-center justify-center">
      <div
        className="w-full h-full flex items-center justify-center"
        style={sideReserve > 0 ? { paddingLeft: sideReserve, paddingRight: sideReserve } : undefined}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain block rounded"
          role="img"
          aria-label={scanning ? 'Facial scan animation with analysis preview gauges' : 'Facial photograph'}
        />
      </div>
      <canvas
        ref={hudCanvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full z-[9]"
        aria-hidden="true"
      />

      {showGoldenRatio && (
        <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-lg border border-amber-400/45 bg-slate-900/92 px-2.5 py-1.5 text-[10px] font-mono text-slate-100 shadow-lg backdrop-blur-sm max-w-[215px]">
          <div className="font-orbitron text-[9px] uppercase tracking-wider text-amber-300 font-bold mb-1">
            Golden Ratio Telemetry
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
            <span className="text-slate-400">Symmetry:</span>
            <span className="text-[#00f5d4] font-bold text-right">{goldenMetrics.symmetryScorePct}%</span>
            <span className="text-slate-400">Thirds:</span>
            <span className="text-amber-300 font-semibold text-right">
              {goldenMetrics.upperThirdPct}/{goldenMetrics.middleThirdPct}/{goldenMetrics.lowerThirdPct}%
            </span>
            <span className="text-slate-400">Mouth:Nose:</span>
            <span className="text-sky-300 font-semibold text-right">{goldenMetrics.mouthToNoseRatio.toFixed(2)} φ</span>
            <span className="text-slate-400">H:W Ratio:</span>
            <span className="text-slate-100 font-semibold text-right">{goldenMetrics.faceLengthToWidthRatio.toFixed(2)}</span>
          </div>
        </div>
      )}

      {treatmentPlan && (
        <div className="absolute bottom-9 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-lg border border-[#00f5d4]/50 bg-slate-900/95 px-3 py-1.5 text-[11px] shadow-lg backdrop-blur-sm max-w-[92%]">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: treatmentPlan.accentColor }}
            aria-hidden="true"
          />
          <span className="text-slate-100 font-medium truncate">
            <strong className="text-[#00f5d4]">{treatmentPlan.serviceName}:</strong>{' '}
            {treatmentPlan.zoneLabels.join(', ')}
          </span>
          {onClearTreatmentPreview && (
            <button
              type="button"
              onClick={onClearTreatmentPreview}
              className="ml-1 px-1.5 py-0.5 text-[10px] font-orbitron uppercase rounded border border-slate-600 bg-slate-800 text-slate-200 hover:text-white hover:border-[#00f5d4] transition shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {complete && (
        <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900/92 border border-slate-600 px-3 py-1 text-xs font-orbitron font-semibold text-[#00f5d4] shadow-sm backdrop-blur-sm">
          Analysis complete
        </span>
      )}
    </div>
  );
}