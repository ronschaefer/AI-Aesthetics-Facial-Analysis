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

      // Original deep dark slate-navy base
      const baseGrad = ctx.createLinearGradient(0, 0, width, height);
      baseGrad.addColorStop(0, '#0a1425');
      baseGrad.addColorStop(0.5, '#0f172a');
      baseGrad.addColorStop(1, '#091221');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle deep navy-blue radial horizon glows matching original theme
      const topGlow = ctx.createRadialGradient(
        width * 0.08,
        height * 0.36,
        20,
        width * 0.08,
        height * 0.36,
        Math.max(width, height) * 0.55
      );
      topGlow.addColorStop(0, 'rgba(16, 43, 73, 0.72)');
      topGlow.addColorStop(0.55, 'rgba(16, 42, 66, 0.25)');
      topGlow.addColorStop(1, 'rgba(10, 20, 37, 0)');
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, width, height);

      const centerGlow = ctx.createRadialGradient(
        width * 0.88,
        height * 0.84,
        20,
        width * 0.88,
        height * 0.84,
        Math.max(width, height) * 0.5
      );
      centerGlow.addColorStop(0, 'rgba(16, 42, 66, 0.65)');
      centerGlow.addColorStop(0.6, 'rgba(0, 245, 212, 0.04)');
      centerGlow.addColorStop(1, 'rgba(10, 20, 37, 0)');
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural HUD hairline grid
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.045)';
      ctx.lineWidth = 1;
      const step = 64;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Subtle cyan/blue telemetry motes along outer margins
      for (let i = 0; i < 14; i++) {
        const sideLeft = i % 2 === 0;
        const px = sideLeft
          ? width * (0.015 + ((i * 19) % 6) * 0.008)
          : width * (0.985 - ((i * 17) % 6) * 0.008);
        const py = ((height * ((i * 0.14 + seconds * 0.008) % 1)) + height) % height;
        const br = 6 + (i % 4) * 4;
        const bg = ctx.createRadialGradient(px, py, 0, px, py, br);
        bg.addColorStop(0, i % 3 === 0 ? 'rgba(96, 165, 250, 0.18)' : 'rgba(0, 245, 212, 0.14)');
        bg.addColorStop(1, 'rgba(0, 245, 212, 0)');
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
      className="fixed inset-0 w-full h-full pointer-events-none -z-10"
    />
  );
};

export default AmbientScanBackground;
