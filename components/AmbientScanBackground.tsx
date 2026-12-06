import React, { useEffect, useRef } from 'react';
import { getCanonicalFacePoints, projectFaceCells } from '../services/faceSurface';
import { meshWave } from '../services/contourMesh';

type Point = { x: number; y: number };

const OUTLINE_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
  152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];

const LEFT_EYE_INDICES = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
const RIGHT_EYE_INDICES = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382];
const LIPS_INDICES = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const NOSE_BRIDGE_INDICES = [168, 6, 197, 195, 5, 4, 1];
const KEY_NODE_INDICES = [
  10, 152, 234, 454, 33, 133, 362, 263, 1, 61, 291, 70, 300, 105, 334, 127, 356, 50, 280,
];

const AmbientScanBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const canonical = getCanonicalFacePoints();
    const cells = projectFaceCells(canonical);
    const outline = OUTLINE_INDICES.map((i) => canonical[i]).filter(Boolean);
    const leftEye = LEFT_EYE_INDICES.map((i) => canonical[i]).filter(Boolean);
    const rightEye = RIGHT_EYE_INDICES.map((i) => canonical[i]).filter(Boolean);
    const lips = LIPS_INDICES.map((i) => canonical[i]).filter(Boolean);
    const noseBridge = NOSE_BRIDGE_INDICES.map((i) => canonical[i]).filter(Boolean);
    const keyNodes = KEY_NODE_INDICES.map((i) => canonical[i]).filter(Boolean);

    const minX = Math.min(...outline.map((p) => p.x));
    const maxX = Math.max(...outline.map((p) => p.x));
    const minY = Math.min(...outline.map((p) => p.y));
    const maxY = Math.max(...outline.map((p) => p.y));
    const meshCenterX = (minX + maxX) / 2;
    const meshCenterY = (minY + maxY) / 2;
    const meshSpanX = Math.max(0.01, maxX - minX);
    const meshSpanY = Math.max(0.01, maxY - minY);

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
    };

    resize();
    window.addEventListener('resize', resize);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let startTime: number | undefined;

    const toScreen = (pt: Point, scale: number, cx: number, cy: number): Point => ({
      x: cx + (pt.x - meshCenterX) * scale,
      y: cy + (pt.y - meshCenterY) * scale,
    });

    const drawPolygon = (points: Point[], closed: boolean) => {
      if (points.length === 0) return;
      ctx.beginPath();
      points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      if (closed) ctx.closePath();
      ctx.stroke();
    };

    const draw = (now: number) => {
      startTime ??= now;
      const elapsed = reducedMotion ? 1800 : now - startTime;
      const seconds = elapsed / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Deep slate ambient backdrop with soft radial biometric glow
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, width, height);

      const glowPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(seconds * 0.65);
      const centerGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        Math.min(width, height) * 0.05,
        width * 0.5,
        height * 0.48,
        Math.max(width, height) * 0.68
      );
      centerGlow.addColorStop(0, `rgba(0, 245, 212, ${0.065 + glowPulse * 0.03})`);
      centerGlow.addColorStop(0.42, `rgba(96, 165, 250, ${0.045 + glowPulse * 0.02})`);
      centerGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural HUD coordinate grid
      const gridStep = Math.max(44, Math.min(72, Math.round(Math.min(width, height) / 14)));
      const driftY = reducedMotion ? 0 : (seconds * 8) % gridStep;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.04)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = (width % gridStep) / 2; gx < width; gx += gridStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = driftY - gridStep; gy < height; gy += gridStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Subtle horizontal scan sweep line across the canvas
      if (!reducedMotion) {
        const sweepY = ((seconds * 0.09) % 1.2 - 0.1) * height;
        const sweepGrad = ctx.createLinearGradient(0, sweepY - 50, 0, sweepY + 50);
        sweepGrad.addColorStop(0, 'rgba(0, 245, 212, 0)');
        sweepGrad.addColorStop(0.5, 'rgba(0, 245, 212, 0.075)');
        sweepGrad.addColorStop(1, 'rgba(0, 245, 212, 0)');
        ctx.fillStyle = sweepGrad;
        ctx.fillRect(0, sweepY - 50, width, 100);
      }

      // Scale and gently float the canonical facial contour mesh behind the UI
      const baseScale = Math.min(width * 0.72 / meshSpanX, height * 0.76 / meshSpanY);
      const breath = reducedMotion ? 1 : 1 + 0.015 * Math.sin(seconds * 0.7);
      const scale = baseScale * breath;
      const cx = width * 0.5 + (reducedMotion ? 0 : Math.sin(seconds * 0.28) * 14);
      const cy = height * 0.49 + (reducedMotion ? 0 : Math.cos(seconds * 0.35) * 10);

      // Progressive hexagonal surface cell ripple matching the facial scan animation
      const wave = meshWave(reducedMotion ? 1500 : elapsed);
      const envelope = reducedMotion ? 0.55 : Math.min(1, wave.phase * 12, (1 - wave.phase) * 8);
      const bands: Path2D[] = Array.from({ length: 7 }, () => new Path2D());

      for (const cell of cells) {
        const sample = cell.points[0];
        const nx = (sample.x - minX) / meshSpanX;
        const ny = (sample.y - minY) / meshSpanY;

        let strength: number;
        if (reducedMotion) {
          strength = 0.28;
        } else if (wave.pattern === 'downward') {
          const head = -0.08 + wave.phase * 1.18;
          strength = envelope * Math.exp(-(((ny - head) / 0.13) ** 2));
        } else if (wave.pattern === 'diagonal') {
          const diag = (wave.reverse ? 1 - nx : nx) * 0.72 + ny * 0.28;
          const head = -0.1 + wave.phase * 1.2;
          strength = envelope * Math.exp(-(((diag - head) / 0.115) ** 2));
        } else {
          const dist = Math.hypot(nx - 0.5, (ny - 0.48) * 1.05);
          const radius = wave.phase * 0.9;
          strength = envelope * Math.exp(-(((dist - radius) / 0.1) ** 2));
        }

        const band = Math.max(1, Math.min(6, Math.round(strength * 6)));
        const path = bands[band];
        cell.points.forEach((p, idx) => {
          const sp = toScreen(p, scale, cx, cy);
          if (idx === 0) path.moveTo(sp.x, sp.y);
          else path.lineTo(sp.x, sp.y);
        });
        path.closePath();
      }

      bands.forEach((path, index) => {
        if (index === 0) return;
        const baseAlpha = index === 1 ? 0.05 : 0.07 + index * 0.045;
        const rgb = wave.orange ? '255, 166, 66' : '96, 165, 250';
        ctx.strokeStyle = `rgba(${rgb}, ${baseAlpha})`;
        if (index > 2) {
          ctx.fillStyle = `rgba(${wave.orange ? '255, 140, 0' : '0, 245, 212'}, ${(index - 2) * 0.025})`;
          ctx.fill(path);
        }
        ctx.lineWidth = 0.7 + index * 0.14;
        ctx.stroke(path);
      });

      // Outer canonical contour and traveling highlight pulse arc
      const screenOutline = outline.map((p) => toScreen(p, scale, cx, cy));
      ctx.strokeStyle = wave.orange ? 'rgba(255, 171, 75, 0.22)' : 'rgba(0, 245, 212, 0.22)';
      ctx.lineWidth = 1.2;
      drawPolygon(screenOutline, true);

      if (!reducedMotion && screenOutline.length > 1) {
        const perimeter = screenOutline.reduce((sum, p, i) => {
          const next = screenOutline[(i + 1) % screenOutline.length];
          return sum + Math.hypot(next.x - p.x, next.y - p.y);
        }, 0);
        if (perimeter > 0) {
          const pulseArc = perimeter * 0.12;
          ctx.save();
          ctx.strokeStyle = wave.orange ? 'rgba(255, 192, 120, 0.48)' : 'rgba(180, 229, 255, 0.48)';
          ctx.lineWidth = 2;
          ctx.setLineDash([pulseArc, perimeter / 2 - pulseArc]);
          ctx.lineDashOffset = -((seconds * perimeter) / 8 % perimeter);
          drawPolygon(screenOutline, true);
          ctx.restore();
        }
      }

      // Feature contours (eyes, nose bridge, lips)
      ctx.strokeStyle = 'rgba(83, 255, 215, 0.24)';
      ctx.lineWidth = 1;
      drawPolygon(leftEye.map((p) => toScreen(p, scale, cx, cy)), true);
      drawPolygon(rightEye.map((p) => toScreen(p, scale, cx, cy)), true);
      ctx.strokeStyle = 'rgba(255, 134, 217, 0.18)';
      drawPolygon(lips.map((p) => toScreen(p, scale, cx, cy)), true);
      ctx.strokeStyle = 'rgba(255, 200, 116, 0.22)';
      drawPolygon(noseBridge.map((p) => toScreen(p, scale, cx, cy)), false);

      // Rotating biometric reticle arcs around the eye centers
      const eyeCenters = [leftEye, rightEye].map((eyePts) => {
        const sx = eyePts.reduce((acc, p) => acc + p.x, 0) / Math.max(1, eyePts.length);
        const sy = eyePts.reduce((acc, p) => acc + p.y, 0) / Math.max(1, eyePts.length);
        return toScreen({ x: sx, y: sy }, scale, cx, cy);
      });

      const reticleRadius = Math.max(18, scale * meshSpanX * 0.1);
      eyeCenters.forEach((ec, eyeIdx) => {
        const angleBase = reducedMotion ? 0 : seconds * (eyeIdx === 0 ? 0.55 : -0.55);
        ctx.strokeStyle = 'rgba(0, 245, 212, 0.2)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
          const start = angleBase + (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(ec.x, ec.y, reticleRadius, start, start + Math.PI * 0.26);
          ctx.stroke();
        }
      });

      // Glowing landmark vertices
      keyNodes.forEach((node, idx) => {
        const sp = toScreen(node, scale, cx, cy);
        const pulse = reducedMotion ? 0.6 : 0.45 + 0.55 * Math.sin(seconds * 2.2 + idx * 0.7);
        ctx.fillStyle = `rgba(0, 245, 212, ${0.18 + pulse * 0.28})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 1.8 + pulse * 1.1, 0, Math.PI * 2);
        ctx.fill();
      });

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
