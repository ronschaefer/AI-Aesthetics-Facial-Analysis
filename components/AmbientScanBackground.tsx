import React, { useEffect, useRef } from 'react';
import { AnalysisReport, TreatmentRecommendationReport } from '../types';

export interface AmbientScanBackgroundProps {
  headGender?: 'female' | 'male';
  analysisReport?: AnalysisReport | null;
  treatmentRecommendations?: TreatmentRecommendationReport | null;
}

const AmbientScanBackground: React.FC<AmbientScanBackgroundProps> = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let startTime: number | undefined;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      startTime ??= now;
      const seconds = (reducedMotion ? 1500 : now - startTime) / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Deep obsidian base with radial cyan clinical glow
      ctx.fillStyle = '#040914';
      ctx.fillRect(0, 0, width, height);

      const radial = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        30,
        width * 0.5,
        height * 0.45,
        Math.max(width, height) * 0.65
      );
      radial.addColorStop(0, 'rgba(14, 116, 144, 0.16)');
      radial.addColorStop(0.55, 'rgba(15, 23, 42, 0.12)');
      radial.addColorStop(1, 'rgba(4, 9, 20, 0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural blueprint grid
      const gridStep = Math.max(36, Math.min(52, Math.round(Math.min(width, height) / 18)));
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.032)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = (width % gridStep) / 2; gx < width; gx += gridStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = (height % gridStep) / 2; gy < height; gy += gridStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Subtle animated outer-margin bokeh particles matching diagnostic reference
      for (let i = 0; i < 16; i++) {
        const sideLeft = i % 2 === 0;
        const px = sideLeft
          ? width * (0.014 + ((i * 19) % 7) * 0.008)
          : width * (0.986 - ((i * 17) % 7) * 0.008);
        const py = ((height * ((i * 0.137 + seconds * 0.011) % 1)) + height) % height;
        const br = 7 + (i % 4) * 5;
        const bg = ctx.createRadialGradient(px, py, 0, px, py, br);
        bg.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
        bg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(px, py, br, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none -z-20"
    />
  );
};

export default AmbientScanBackground;
