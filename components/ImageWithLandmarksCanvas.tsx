import { eyeRefiner } from '../services/eyeRefinement';
import React, { useEffect, useRef } from 'react';
import type { FaceLandmarks68 } from 'face-api.js';
import { projectSparseFaceCells } from '../services/faceSurface';
import type { AnalysisReport } from '../types';
import { fitContourMesh, drawContourMesh, scanStage, scanTarget, type ContourMesh } from '../services/contourMesh';

interface Props {
  image: HTMLImageElement;
  landmarks: FaceLandmarks68 | null;
  cropBox: { x: number; y: number; width: number; height: number } | null;
  startAnimation: boolean;
  landmarkDetector?: 'mediapipe' | 'face-api';
  analysisReport: AnalysisReport | null;
  appError: string | null;
  facialAnalysisCompleted: boolean;
}

function meshFromLandmarks(image: HTMLImageElement, landmarks: FaceLandmarks68, crop: NonNullable<Props['cropBox']>): ContourMesh {
  const point = ({x, y}: {x: number; y: number}) => ({
    x: (x - crop.x) / image.naturalWidth, y: (y - crop.y) / image.naturalHeight,
  });
  const jaw = landmarks.getJawOutline().map(point);
  const brow = [...landmarks.getLeftEyeBrow(), ...landmarks.getRightEyeBrow()].map(point);
  const browY = Math.min(...brow.map(p => p.y));
  const rise = Math.max(.05, (jaw[8].y - browY) * .49);
  const centerX = (jaw[0].x + jaw[16].x) / 2;
  const span = (jaw[16].x - jaw[0].x) / 2;
  const forehead = Array.from({length: 12}, (_, i) => {
    const angle = Math.PI * (i + 1) / 13;
    return {x: centerX + span * Math.cos(angle), y: browY - rise * Math.sin(angle)};
  });
  const refine = eyeRefiner(image);
  const leftEye = refine(landmarks.getLeftEye().map(point));
  const rightEye = refine(landmarks.getRightEye().map(point));
  const fitted = landmarks.positions.map(point);
  fitted.splice(36,12,...leftEye,...rightEye);
  return {
    outline: [...jaw, ...forehead],
    nose: [27, 30, 35, 34, 33, 32, 31].map(index => point(landmarks.positions[index])),
    featureDetails: [[], [],
      [{points: landmarks.positions.slice(27, 31).map(point), closed: false}],
      [{points: landmarks.getMouth().slice(12).map(point), closed: true}],
    ],
    cells: projectSparseFaceCells(fitted, forehead),
    openings: [leftEye, rightEye, landmarks.getMouth().slice(0, 12).map(point)],
  };
}

export default function ImageWithLandmarksCanvas({
  image, landmarks, cropBox, startAnimation, analysisReport, appError, facialAnalysisCompleted,
  landmarkDetector = 'mediapipe',
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fit = useRef<ContourMesh | null>(null);
  useEffect(() => {
    let current = true;
    fit.current = landmarks && cropBox ? meshFromLandmarks(image, landmarks, cropBox) : null;
    if (fit.current && landmarkDetector === 'mediapipe') {
      fitContourMesh(image).then(mesh => {
        if (current && mesh) fit.current = mesh;
      }).catch(error => console.warn('Using the initial landmark fit', error));
    }
    return () => { current = false; };
  }, [image, landmarks, cropBox, landmarkDetector]);

  const scanning = startAnimation && !facialAnalysisCompleted && !appError;
  const complete = facialAnalysisCompleted && !!analysisReport && !appError;
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const scale = Math.max(0.5, Math.min(4, 1000 / Math.max(image.naturalWidth, image.naturalHeight)));
    const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
          Math.max(size * (1 - zoom), Math.min(0, (size * .5 - position * size * maxZoom) * ease));
        ctx.translate(pan(target.x, width), pan(target.y, height));
        ctx.scale(zoom, zoom);
      }
      ctx.drawImage(image, 0, 0, width, height);
      if (scanning && mesh) drawContourMesh(ctx, mesh, width, height, elapsed, reducedMotion);
      ctx.restore();
      if (scanning) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [image, scanning]);

  return <div className="relative w-full h-full flex items-center justify-center">
    <canvas ref={canvasRef} className="w-full h-full object-contain block rounded"
      role="img" aria-label={scanning ? 'Facial scan animation with analysis preview gauges' : 'Facial photograph'}/>
    {complete && <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-950/85 border border-cyan-500/35 px-3 py-1 text-xs font-orbitron text-cyan-200">Analysis complete</span>}
  </div>;
}