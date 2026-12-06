import React, { useEffect, useRef } from 'react';
import { getCanonicalFacePoints, getCanonicalTriangles } from '../services/faceSurface';

type Point = { x: number; y: number };
type Point3 = { x: number; y: number; z: number };

interface MeshTriangleData {
  indices: [number, number, number];
  side: 'left' | 'right';
  centerYNorm: number;
  baseLuminance: number;
  specular: number;
}

interface EdgeData {
  a: number;
  b: number;
  side: 'left' | 'right';
  midYNorm: number;
}

interface CircuitTrace {
  points: Point[];
  lengths: number[];
  totalLength: number;
  padRadius: number;
  speed: number;
  phaseOffset: number;
  tint: 'cyan' | 'cobalt' | 'silver';
}

const OUTLINE_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
  152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];

const LEFT_EYE_INDICES = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
const RIGHT_EYE_INDICES = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382];
const LIPS_INDICES = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const NOSE_BRIDGE_INDICES = [168, 6, 197, 195, 5, 4, 1, 2];

const AmbientScanBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const canonical = getCanonicalFacePoints();
    const rawTriangles = getCanonicalTriangles();

    const outline = OUTLINE_INDICES.map((i) => canonical[i]).filter(Boolean);
    const leftEyePts = LEFT_EYE_INDICES.map((i) => canonical[i]).filter(Boolean);
    const rightEyePts = RIGHT_EYE_INDICES.map((i) => canonical[i]).filter(Boolean);
    const lipsPts = LIPS_INDICES.map((i) => canonical[i]).filter(Boolean);
    const noseBridgePts = NOSE_BRIDGE_INDICES.map((i) => canonical[i]).filter(Boolean);

    const minX = Math.min(...outline.map((p) => p.x));
    const maxX = Math.max(...outline.map((p) => p.x));
    const minY = Math.min(...outline.map((p) => p.y));
    const maxY = Math.max(...outline.map((p) => p.y));
    const meshCenterX = (minX + maxX) / 2;
    const meshCenterY = (minY + maxY) / 2;
    const meshSpanX = Math.max(0.01, maxX - minX);
    const meshSpanY = Math.max(0.01, maxY - minY);

    // Pseudo-3D relief map over the canonical face UV to shade chrome facets realistically
    const estimateDepth = (pt: Point): number => {
      const dx = (pt.x - meshCenterX) / (meshSpanX * 0.5);
      const dy = (pt.y - meshCenterY) / (meshSpanY * 0.5);
      const radialSq = dx * dx * 1.04 + dy * dy * 0.88;
      const dome = Math.sqrt(Math.max(0, 1 - radialSq)) * 0.42;
      const nose =
        0.24 * Math.exp(-((dx / 0.14) ** 2) - (((dy - 0.02) / 0.25) ** 2)) +
        0.09 * Math.exp(-((dx / 0.19) ** 2) - (((dy - 0.17) / 0.09) ** 2));
      const brow = 0.065 * Math.exp(-(((Math.abs(dx) - 0.25) / 0.22) ** 2) - (((dy + 0.28) / 0.1) ** 2));
      const eyeSocket = -0.105 * Math.exp(-(((Math.abs(dx) - 0.34) / 0.14) ** 2) - (((dy + 0.16) / 0.11) ** 2));
      const cheek = 0.085 * Math.exp(-(((Math.abs(dx) - 0.44) / 0.22) ** 2) - (((dy - 0.06) / 0.18) ** 2));
      const lips = 0.065 * Math.exp(-((dx / 0.26) ** 2) - (((dy - 0.36) / 0.1) ** 2));
      const chin = 0.06 * Math.exp(-((dx / 0.22) ** 2) - (((dy - 0.72) / 0.16) ** 2));
      return dome + nose + brow + eyeSocket + cheek + lips + chin;
    };

    const points3D: Point3[] = canonical.map((pt) =>
      pt ? { x: pt.x, y: pt.y, z: estimateDepth(pt) } : { x: meshCenterX, y: meshCenterY, z: 0 }
    );

    // Light & half-vector for metallic silver-chrome shading on right half
    const normalize3 = (v: Point3): Point3 => {
      const len = Math.hypot(v.x, v.y, v.z) || 1;
      return { x: v.x / len, y: v.y / len, z: v.z / len };
    };
    const keyLight = normalize3({ x: -0.42, y: -0.46, z: 0.78 });
    const halfVec = normalize3({ x: keyLight.x, y: keyLight.y, z: keyLight.z + 1 });

    const meshTriangles: MeshTriangleData[] = [];
    const seenEdges = new Set<string>();
    const edges: EdgeData[] = [];
    const rightNodeSet = new Set<number>();

    for (const [i0, i1, i2] of rawTriangles) {
      const p0 = points3D[i0];
      const p1 = points3D[i1];
      const p2 = points3D[i2];
      if (!canonical[i0] || !canonical[i1] || !canonical[i2]) continue;

      const cx = (p0.x + p1.x + p2.x) / 3;
      const cy = (p0.y + p1.y + p2.y) / 3;
      const side: 'left' | 'right' = cx < meshCenterX ? 'left' : 'right';

      const ux = p1.x - p0.x;
      const uy = p1.y - p0.y;
      const uz = p1.z - p0.z;
      const vx = p2.x - p0.x;
      const vy = p2.y - p0.y;
      const vz = p2.z - p0.z;

      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      if (nz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const n = normalize3({ x: nx, y: ny, z: Math.max(0.0001, nz) });

      const diffuse = Math.max(0, n.x * keyLight.x + n.y * keyLight.y + n.z * keyLight.z);
      const specDot = Math.max(0, n.x * halfVec.x + n.y * halfVec.y + n.z * halfVec.z);
      const specular = Math.pow(specDot, 12);

      meshTriangles.push({
        indices: [i0, i1, i2],
        side,
        centerYNorm: (cy - minY) / meshSpanY,
        baseLuminance: 0.18 + diffuse * 0.74,
        specular,
      });

      const pairs: [number, number][] = [
        [i0, i1],
        [i1, i2],
        [i2, i0],
      ];
      for (const [a, b] of pairs) {
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (!seenEdges.has(key)) {
          seenEdges.add(key);
          const edgeMidX = (canonical[a].x + canonical[b].x) / 2;
          const edgeMidY = (canonical[a].y + canonical[b].y) / 2;
          const edgeSide: 'left' | 'right' = edgeMidX < meshCenterX ? 'left' : 'right';
          edges.push({
            a,
            b,
            side: edgeSide,
            midYNorm: (edgeMidY - minY) / meshSpanY,
          });
        }
      }

      if (side === 'right') {
        if ((i0 + i1) % 2 === 0) rightNodeSet.add(i0);
        if (i1 % 3 === 0) rightNodeSet.add(i1);
        if (i2 % 4 === 0) rightNodeSet.add(i2);
      }
    }

    const rightNodeIndices = Array.from(rightNodeSet);

    const avgPoint = (pts: Point[]): Point => ({
      x: pts.reduce((acc, p) => acc + p.x, 0) / Math.max(1, pts.length),
      y: pts.reduce((acc, p) => acc + p.y, 0) / Math.max(1, pts.length),
    });
    const leftEyeCenterCanonical = avgPoint(leftEyePts);
    const rightEyeCenterCanonical = avgPoint(rightEyePts);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let circuitTraces: CircuitTrace[] = [];

    const buildCircuitTraces = (w: number, h: number): CircuitTrace[] => {
      const faceScale = Math.min((w * 0.48) / meshSpanX, (h * 0.72) / meshSpanY);
      const faceHalfW = (meshSpanX * faceScale) / 2;
      const faceHalfH = (meshSpanY * faceScale) / 2;
      const cx = w * 0.5;
      const cy = h * 0.49;

      const startBaseX = cx + faceHalfW * 0.92;
      const rightMarginSpan = Math.max(80, w - startBaseX);
      const laneCount = w >= 900 ? 11 : 7;
      const traces: CircuitTrace[] = [];

      // Upper-right fanned PCB circuit bus traces terminating in glowing circular via pads
      for (let i = 0; i < laneCount; i++) {
        const laneFrac = i / Math.max(1, laneCount - 1);
        const startY = cy - faceHalfH * 0.34 + i * Math.max(7, Math.min(13, h * 0.015));
        const stubX = startBaseX + (i % 3) * (rightMarginSpan * 0.04);
        const bend1X = startBaseX + rightMarginSpan * (0.16 + laneFrac * 0.09);
        const dropY = startY - Math.min(h * 0.14, 34 + (i % 4) * 18);
        const bend2X = startBaseX + rightMarginSpan * (0.42 + laneFrac * 0.44);
        const padY = Math.max(h * 0.09, h * (0.11 + (i % 4) * 0.032));

        const pts: Point[] = [
          { x: stubX, y: startY },
          { x: bend1X, y: startY },
          { x: bend1X + Math.abs(startY - dropY) * 0.75, y: dropY },
          { x: bend2X - Math.abs(dropY - padY) * 0.28, y: dropY },
          { x: bend2X, y: dropY - Math.min(36, Math.abs(dropY - padY) * 0.55) },
          { x: bend2X, y: padY },
        ];

        const lengths: number[] = [];
        let total = 0;
        for (let k = 0; k < pts.length - 1; k++) {
          const seg = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].y - pts[k].y);
          lengths.push(seg);
          total += seg;
        }

        const tints: CircuitTrace['tint'][] = ['cyan', 'silver', 'cobalt'];
        traces.push({
          points: pts,
          lengths,
          totalLength: Math.max(1, total),
          padRadius: i % 3 === 0 ? 4.2 : 3.2,
          speed: 0.16 + (i % 5) * 0.032,
          phaseOffset: (i * 0.19) % 1,
          tint: tints[i % tints.length],
        });
      }

      // Subtle mid-right branch traces extending horizontally toward right edge
      for (let j = 0; j < 3; j++) {
        const y0 = cy + faceHalfH * (0.04 + j * 0.05);
        const x0 = cx + faceHalfW * 0.96;
        const xMid = x0 + rightMarginSpan * (0.28 + j * 0.12);
        const yEnd = y0 + (j - 1) * 26;
        const xEnd = w * 0.94 - j * 22;
        const pts: Point[] = [
          { x: x0, y: y0 },
          { x: xMid, y: y0 },
          { x: xMid + 24, y: yEnd },
          { x: xEnd, y: yEnd },
        ];
        const lengths: number[] = [];
        let total = 0;
        for (let k = 0; k < pts.length - 1; k++) {
          const seg = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].y - pts[k].y);
          lengths.push(seg);
          total += seg;
        }
        traces.push({
          points: pts,
          lengths,
          totalLength: Math.max(1, total),
          padRadius: 3.5,
          speed: 0.14 + j * 0.04,
          phaseOffset: 0.35 + j * 0.27,
          tint: j === 1 ? 'cyan' : 'silver',
        });
      }

      return traces;
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      circuitTraces = buildCircuitTraces(width, height);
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

    const samplePolyline = (trace: CircuitTrace, frac: number): Point => {
      let target = Math.max(0, Math.min(1, frac)) * trace.totalLength;
      for (let i = 0; i < trace.lengths.length; i++) {
        const segLen = trace.lengths[i];
        if (target <= segLen || i === trace.lengths.length - 1) {
          const t = segLen > 0 ? target / segLen : 0;
          const a = trace.points[i];
          const b = trace.points[i + 1];
          return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        }
        target -= segLen;
      }
      return trace.points[trace.points.length - 1];
    };

    // Draw chamfered octagonal scanner HUD module with procedural animated concentric ridge waves
    const drawBiometricScannerFrame = (
      fx: number,
      fy: number,
      fw: number,
      fh: number,
      seconds: number,
      seedOffset: number
    ) => {
      const chamfer = Math.min(fw, fh) * 0.12;
      const cx = fx + fw / 2;
      const cy = fy + fh / 2;

      ctx.save();
      // Subtle translucent dark backing
      ctx.beginPath();
      ctx.moveTo(fx + chamfer, fy);
      ctx.lineTo(fx + fw - chamfer, fy);
      ctx.lineTo(fx + fw, fy + chamfer);
      ctx.lineTo(fx + fw, fy + fh - chamfer);
      ctx.lineTo(fx + fw - chamfer, fy + fh);
      ctx.lineTo(fx + chamfer, fy + fh);
      ctx.lineTo(fx, fy + fh - chamfer);
      ctx.lineTo(fx, fy + chamfer);
      ctx.closePath();
      ctx.fillStyle = 'rgba(8, 15, 30, 0.42)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Highlighted L-chamfered corner brackets
      const arm = chamfer * 1.45;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 2;
      const corners = [
        [
          { x: fx, y: fy + arm },
          { x: fx, y: fy + chamfer },
          { x: fx + chamfer, y: fy },
          { x: fx + arm, y: fy },
        ],
        [
          { x: fx + fw - arm, y: fy },
          { x: fx + fw - chamfer, y: fy },
          { x: fx + fw, y: fy + chamfer },
          { x: fx + fw, y: fy + arm },
        ],
        [
          { x: fx + fw, y: fy + fh - arm },
          { x: fx + fw, y: fy + fh - chamfer },
          { x: fx + fw - chamfer, y: fy + fh },
          { x: fx + fw - arm, y: fy + fh },
        ],
        [
          { x: fx + arm, y: fy + fh },
          { x: fx + chamfer, y: fy + fh },
          { x: fx, y: fy + fh - chamfer },
          { x: fx, y: fy + fh - arm },
        ],
      ];
      corners.forEach((pts) => {
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      });

      // Faint inner crosshair
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx, fy + 8);
      ctx.lineTo(cx, fy + fh - 8);
      ctx.moveTo(fx + 8, cy);
      ctx.lineTo(fx + fw - 8, cy);
      ctx.stroke();

      // Procedural concentric biometric ridge contours inside elliptical zone
      const rx = fw * 0.36;
      const ry = fh * 0.39;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();

      const scanLineY = fy + fh * (0.14 + ((seconds * 0.28 + seedOffset * 0.4) % 1) * 0.72);
      const ringCount = 11;
      for (let r = 1; r <= ringCount; r++) {
        const frac = r / ringCount;
        const radX = rx * frac;
        const radY = ry * frac;
        ctx.beginPath();
        const steps = 42;
        for (let s = 0; s <= steps; s++) {
          const theta = (s / steps) * Math.PI * 2;
          const warp =
            Math.sin(theta * 3 + r * 0.8 + seedOffset) * 2.2 +
            Math.cos(theta * 5 - seconds * 0.6 + r) * 1.1;
          const px = cx + Math.cos(theta) * (radX + warp);
          const py = cy + Math.sin(theta) * (radY + warp * 0.8);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const distBeam = Math.abs(cy - scanLineY) / fh;
        const glow = 0.14 + (r % 3 === 0 ? 0.08 : 0) + Math.max(0, 0.12 - distBeam * 0.25);
        ctx.strokeStyle = `rgba(148, 197, 238, ${glow.toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Micro horizontal scan beam inside frame
      const microGrad = ctx.createLinearGradient(0, scanLineY - 12, 0, scanLineY + 12);
      microGrad.addColorStop(0, 'rgba(0, 245, 212, 0)');
      microGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
      microGrad.addColorStop(1, 'rgba(0, 245, 212, 0)');
      ctx.fillStyle = microGrad;
      ctx.fillRect(fx, scanLineY - 12, fw, 24);
      ctx.restore();
    };

    const drawEqualizerColumns = (
      ex: number,
      ey: number,
      colCount: number,
      rows: number,
      segW: number,
      segH: number,
      gapX: number,
      gapY: number,
      seconds: number,
      phaseBase: number
    ) => {
      for (let c = 0; c < colCount; c++) {
        const activeRatio = reducedMotion
          ? 0.65 - c * 0.08
          : 0.45 + 0.42 * Math.sin(seconds * (1.8 + c * 0.45) + phaseBase + c * 1.4);
        const litRows = Math.max(2, Math.round(activeRatio * rows));
        const x = ex + c * (segW + gapX);
        for (let r = 0; r < rows; r++) {
          const y = ey + (rows - 1 - r) * (segH + gapY);
          const isLit = r < litRows;
          if (isLit) {
            const topGlow = r > rows * 0.72 ? '186, 230, 253' : r > rows * 0.38 ? '56, 189, 248' : '37, 99, 235';
            const alpha = r === litRows - 1 ? 0.78 : 0.46;
            ctx.fillStyle = `rgba(${topGlow}, ${alpha})`;
          } else {
            ctx.fillStyle = 'rgba(30, 58, 138, 0.18)';
          }
          ctx.fillRect(x, y, segW, segH);
        }
      }
    };

    const drawTopLeftRadar = (rx: number, ry: number, radius: number, seconds: number) => {
      ctx.save();
      // Concentric dashed & solid precision rings
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx, ry, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating segmented outer arc ring
      const rot1 = reducedMotion ? 0.3 : seconds * 0.42;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = rot1 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(rx, ry, radius * 0.84, a + 0.14, a + Math.PI / 2 - 0.14);
        ctx.stroke();
      }

      // Counter-rotating dashed inner ring
      const rot2 = reducedMotion ? -0.4 : -seconds * 0.65;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rot2);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Radar sweep wedge
      if (!reducedMotion) {
        const sweepAngle = (seconds * 1.15) % (Math.PI * 2);
        const wedge = ctx.createRadialGradient(rx, ry, 2, rx, ry, radius * 0.96);
        wedge.addColorStop(0, 'rgba(0, 245, 212, 0.28)');
        wedge.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
        ctx.fillStyle = wedge;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.arc(rx, ry, radius * 0.96, sweepAngle - 0.55, sweepAngle);
        ctx.closePath();
        ctx.fill();
      }

      // Cardinal crosshair ticks
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx - radius * 1.14, ry);
      ctx.lineTo(rx - radius * 0.35, ry);
      ctx.moveTo(rx + radius * 0.35, ry);
      ctx.lineTo(rx + radius * 1.14, ry);
      ctx.moveTo(rx, ry - radius * 1.14);
      ctx.lineTo(rx, ry - radius * 0.35);
      ctx.moveTo(rx, ry + radius * 0.35);
      ctx.lineTo(rx, ry + radius * 1.14);
      ctx.stroke();

      // Glowing bullseye core
      const coreGlow = ctx.createRadialGradient(rx, ry, 0, rx, ry, radius * 0.38);
      coreGlow.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
      coreGlow.addColorStop(0.35, 'rgba(0, 245, 212, 0.38)');
      coreGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(rx, ry, radius * 0.38, 0, Math.PI * 2);
      ctx.fill();

      // Dual horizontal telemetry progress bars beside the reticle
      const barStartX = rx + radius * 1.24;
      const barMaxW = radius * 2.1;
      for (let b = 0; b < 2; b++) {
        const by = ry - radius * (0.48 - b * 0.36);
        const fillW = barMaxW * (reducedMotion ? 0.72 - b * 0.18 : 0.48 + 0.34 * Math.sin(seconds * 1.1 + b * 1.7));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.fillRect(barStartX, by, barMaxW, 8);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(barStartX, by, barMaxW, 8);

        const barGrad = ctx.createLinearGradient(barStartX, by, barStartX + fillW, by);
        barGrad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
        barGrad.addColorStop(1, 'rgba(224, 242, 254, 0.65)');
        ctx.fillStyle = barGrad;
        ctx.fillRect(barStartX + 1, by + 1, Math.max(0, fillW - 2), 6);
      }

      ctx.restore();
    };

    const draw = (now: number) => {
      startTime ??= now;
      const elapsed = reducedMotion ? 2400 : now - startTime;
      const seconds = elapsed / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. Deep dark obsidian slate base
      ctx.fillStyle = '#070c17';
      ctx.fillRect(0, 0, width, height);

      // Split color atmosphere: warm deep crimson-burgundy left aura -> cool teal-slate right aura
      const leftCrimson = ctx.createRadialGradient(
        width * 0.04,
        height * 0.38,
        10,
        width * 0.14,
        height * 0.45,
        Math.max(width * 0.44, height * 0.6)
      );
      leftCrimson.addColorStop(0, 'rgba(153, 27, 27, 0.28)');
      leftCrimson.addColorStop(0.55, 'rgba(127, 29, 29, 0.10)');
      leftCrimson.addColorStop(1, 'rgba(7, 12, 23, 0)');
      ctx.fillStyle = leftCrimson;
      ctx.fillRect(0, 0, width, height);

      const rightTeal = ctx.createRadialGradient(
        width * 0.88,
        height * 0.48,
        10,
        width * 0.82,
        height * 0.5,
        Math.max(width * 0.48, height * 0.68)
      );
      rightTeal.addColorStop(0, 'rgba(20, 83, 102, 0.24)');
      rightTeal.addColorStop(0.55, 'rgba(15, 41, 66, 0.12)');
      rightTeal.addColorStop(1, 'rgba(7, 12, 23, 0)');
      ctx.fillStyle = rightTeal;
      ctx.fillRect(0, 0, width, height);

      const centerAura = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        20,
        width * 0.5,
        height * 0.49,
        Math.min(width, height) * 0.58
      );
      centerAura.addColorStop(0, 'rgba(14, 165, 233, 0.16)');
      centerAura.addColorStop(0.55, 'rgba(37, 99, 235, 0.08)');
      centerAura.addColorStop(1, 'rgba(7, 12, 23, 0)');
      ctx.fillStyle = centerAura;
      ctx.fillRect(0, 0, width, height);

      // Fine HUD coordinate grid
      const gridStep = Math.max(30, Math.min(48, Math.round(Math.min(width, height) / 18)));
      const driftY = reducedMotion ? 0 : (seconds * 5) % gridStep;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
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

      // 2. Flanking Animated HUD Modules (sized & positioned cleanly in left/right wings)
      const isWide = width >= 860;
      if (isWide) {
        const wingPad = Math.max(22, width * 0.025);
        const radarR = Math.min(54, Math.max(34, width * 0.042));
        drawTopLeftRadar(wingPad + radarR + 8, Math.max(66, height * 0.115), radarR, seconds);

        // Middle-left large biometric contour frame
        const bigBoxW = Math.min(185, width * 0.155);
        const bigBoxH = bigBoxW * 1.28;
        drawBiometricScannerFrame(
          wingPad,
          height * 0.33,
          bigBoxW,
          bigBoxH,
          seconds,
          0.1
        );

        // Lower-left smaller biometric frame + segmented equalizer columns beside it
        const smallBoxW = Math.min(130, width * 0.11);
        const smallBoxH = smallBoxW * 1.28;
        const smallBoxY = Math.min(height - smallBoxH - 28, height * 0.67);
        drawBiometricScannerFrame(wingPad + 14, smallBoxY, smallBoxW, smallBoxH, seconds, 0.65);

        drawEqualizerColumns(
          wingPad + smallBoxW + 30,
          smallBoxY + smallBoxH * 0.08,
          2,
          12,
          12,
          Math.max(5, Math.floor((smallBoxH * 0.72) / 16)),
          5,
          3,
          seconds,
          0.4
        );

        // Bottom-right biometric frame + vertical gradient meters + segmented ring gauge
        const rightBoxW = Math.min(160, width * 0.13);
        const rightBoxH = rightBoxW * 1.24;
        const rightBoxX = width - wingPad - rightBoxW - 76;
        const rightBoxY = Math.min(height - rightBoxH - 28, height * 0.66);
        drawBiometricScannerFrame(rightBoxX, rightBoxY, rightBoxW, rightBoxH, seconds, 1.3);

        drawEqualizerColumns(
          rightBoxX + rightBoxW + 14,
          rightBoxY + 6,
          3,
          14,
          10,
          Math.max(5, Math.floor((rightBoxH * 0.68) / 18)),
          5,
          3,
          seconds,
          2.2
        );

        // Small segmented dial bottom-right
        const dialX = width - wingPad - 24;
        const dialY = rightBoxY + rightBoxH - 24;
        ctx.save();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 4;
        for (let k = 0; k < 4; k++) {
          const a = (reducedMotion ? 0 : seconds * 0.5) + (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(dialX, dialY, 17, a + 0.15, a + Math.PI / 2 - 0.15);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Right-Side Multi-Lane Animated Circuit Board Traces
      circuitTraces.forEach((trace, idx) => {
        ctx.save();
        const baseColor =
          trace.tint === 'cyan'
            ? 'rgba(56, 189, 248, 0.25)'
            : trace.tint === 'cobalt'
            ? 'rgba(96, 165, 250, 0.22)'
            : 'rgba(203, 213, 225, 0.22)';
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = idx % 3 === 0 ? 1.7 : 1.15;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        trace.points.forEach((pt, pIdx) => (pIdx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        // Traveling luminous data packet along trace
        const pulseCycle = reducedMotion ? 0.5 : (seconds * trace.speed + trace.phaseOffset) % 1.2;
        const headFrac = Math.min(1, pulseCycle);
        const tailFrac = Math.max(0, headFrac - 0.12);
        const headPt = samplePolyline(trace, headFrac);

        if (pulseCycle <= 1.05) {
          const tailPt = samplePolyline(trace, tailFrac);
          const packetGrad = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
          packetGrad.addColorStop(0, 'rgba(0, 245, 212, 0)');
          packetGrad.addColorStop(1, 'rgba(186, 230, 253, 0.82)');
          ctx.strokeStyle = packetGrad;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(tailPt.x, tailPt.y);
          ctx.lineTo(headPt.x, headPt.y);
          ctx.stroke();
        }

        // Circular terminal via pad at end of trace
        const endPt = trace.points[trace.points.length - 1];
        const arrivedGlow = pulseCycle > 0.88 && pulseCycle < 1.15 ? 0.72 : 0.28;
        ctx.strokeStyle = `rgba(186, 230, 253, ${arrivedGlow})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(endPt.x, endPt.y, trace.padRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(0, 245, 212, ${arrivedGlow * 0.45})`;
        ctx.fill();
        ctx.restore();
      });

      // 4. Centerpiece Split Wireframe / Chrome Polygon Biometric Face
      const baseScale = Math.min((width * (isWide ? 0.48 : 0.78)) / meshSpanX, (height * 0.72) / meshSpanY);
      const breath = reducedMotion ? 1 : 1 + 0.012 * Math.sin(seconds * 0.75);
      const scale = baseScale * breath;
      const cx = width * 0.5 + (reducedMotion ? 0 : Math.sin(seconds * 0.3) * 5);
      const cy = height * 0.49 + (reducedMotion ? 0 : Math.cos(seconds * 0.36) * 4);

      const faceHalfW = (meshSpanX * scale) / 2;
      const faceHalfH = (meshSpanY * scale) / 2;
      const faceTopY = cy - faceHalfH;
      const faceBottomY = cy + faceHalfH;

      // Animated horizontal laser scan beam position normalized (0..1 across face height)
      const scanNorm = reducedMotion ? 0.44 : (Math.sin(seconds * 0.55 - Math.PI / 2) + 1) / 2;
      const scanY = faceTopY - 12 + scanNorm * (faceHalfH * 2 + 24);

      // Project all canonical face points once per frame
      const screenPts: Point[] = canonical.map((pt) =>
        pt ? toScreen(pt, scale, cx, cy) : { x: cx, y: cy }
      );

      // --- 4A. LEFT HALF: Glowing Electric-Blue Wireframe Lattice ---
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, cx, height);
      ctx.clip();

      // Soft ambient left face glow
      const leftFaceGlow = ctx.createRadialGradient(
        cx - faceHalfW * 0.35,
        cy - faceHalfH * 0.12,
        10,
        cx - faceHalfW * 0.25,
        cy,
        faceHalfW * 1.15
      );
      leftFaceGlow.addColorStop(0, 'rgba(37, 99, 235, 0.22)');
      leftFaceGlow.addColorStop(0.65, 'rgba(14, 165, 233, 0.08)');
      leftFaceGlow.addColorStop(1, 'rgba(7, 12, 23, 0)');
      ctx.fillStyle = leftFaceGlow;
      ctx.beginPath();
      ctx.ellipse(cx, cy, faceHalfW * 1.05, faceHalfH * 1.06, 0, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.fill();

      // Wireframe canonical edges on left half
      const baseLeftPath = new Path2D();
      const hotLeftPath = new Path2D();
      for (const edge of edges) {
        if (edge.side !== 'left') continue;
        const pa = screenPts[edge.a];
        const pb = screenPts[edge.b];
        const distBeam = Math.abs(edge.midYNorm - scanNorm);
        if (distBeam < 0.12) {
          hotLeftPath.moveTo(pa.x, pa.y);
          hotLeftPath.lineTo(pb.x, pb.y);
        } else {
          baseLeftPath.moveTo(pa.x, pa.y);
          baseLeftPath.lineTo(pb.x, pb.y);
        }
      }

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
      ctx.lineWidth = 0.9;
      ctx.stroke(baseLeftPath);

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.68)';
      ctx.lineWidth = 1.35;
      ctx.stroke(hotLeftPath);

      // Stylized left ear wireframe silhouette matching cybernetic wireframe aesthetic
      const earX = cx - faceHalfW * 0.94;
      const earY = cy - faceHalfH * 0.04;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.1;
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        ctx.ellipse(
          earX - r * 2.5,
          earY + r * 3,
          faceHalfW * (0.12 - r * 0.025),
          faceHalfH * (0.24 - r * 0.05),
          -0.12,
          Math.PI * 0.48,
          Math.PI * 1.56
        );
        ctx.stroke();
      }

      // Highlighted wireframe contour features (outline, left eye, nose, lips)
      const drawPoly = (pts: Point[], closed: boolean) => {
        if (pts.length === 0) return;
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        if (closed) ctx.closePath();
        ctx.stroke();
      };
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.62)';
      ctx.lineWidth = 1.5;
      drawPoly(OUTLINE_INDICES.map((i) => screenPts[i]).filter(Boolean), true);

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.6)';
      ctx.lineWidth = 1.25;
      drawPoly(LEFT_EYE_INDICES.map((i) => screenPts[i]).filter(Boolean), true);
      drawPoly(NOSE_BRIDGE_INDICES.map((i) => screenPts[i]).filter(Boolean), false);
      drawPoly(LIPS_INDICES.map((i) => screenPts[i]).filter(Boolean), true);

      // Glowing Left Optical Cyan Eye Core
      const leftEyeScreen = toScreen(leftEyeCenterCanonical, scale, cx, cy);
      const eyeFlareR = Math.max(20, faceHalfW * 0.34);
      const eyeGlow = ctx.createRadialGradient(
        leftEyeScreen.x,
        leftEyeScreen.y,
        1,
        leftEyeScreen.x,
        leftEyeScreen.y,
        eyeFlareR
      );
      eyeGlow.addColorStop(0, 'rgba(240, 249, 255, 0.92)');
      eyeGlow.addColorStop(0.2, 'rgba(0, 245, 212, 0.68)');
      eyeGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.28)');
      eyeGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = eyeGlow;
      ctx.beginPath();
      ctx.arc(leftEyeScreen.x, leftEyeScreen.y, eyeFlareR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // --- 4B. RIGHT HALF: Sculpted Chrome / Silver Polygonal Facets + Nodal Mesh ---
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx, 0, width - cx, height);
      ctx.clip();

      // Render sculpted metallic faceted canonical triangles
      for (const tri of meshTriangles) {
        if (tri.side !== 'right') continue;
        const p0 = screenPts[tri.indices[0]];
        const p1 = screenPts[tri.indices[1]];
        const p2 = screenPts[tri.indices[2]];

        const scanBoost = Math.max(0, 1 - Math.abs(tri.centerYNorm - scanNorm) / 0.14) * 0.18;
        const shade = Math.min(1, tri.baseLuminance * 0.65 + tri.specular * 0.45 + scanBoost);
        const rCol = Math.round(18 + shade * 155);
        const gCol = Math.round(28 + shade * 170);
        const bCol = Math.round(44 + shade * 182);

        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();
        ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, 0.42)`;
        ctx.fill();
        ctx.strokeStyle = `rgba(186, 230, 253, ${(0.12 + scanBoost * 0.9).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Luminous right-half mesh edges along highlighted bands
      const rightOverlayPath = new Path2D();
      for (const edge of edges) {
        if (edge.side !== 'right') continue;
        if ((edge.a + edge.b) % 3 !== 0 && Math.abs(edge.midYNorm - scanNorm) > 0.11) continue;
        const pa = screenPts[edge.a];
        const pb = screenPts[edge.b];
        rightOverlayPath.moveTo(pa.x, pa.y);
        rightOverlayPath.lineTo(pb.x, pb.y);
      }
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.24)';
      ctx.lineWidth = 0.85;
      ctx.stroke(rightOverlayPath);

      // Detailed cybernetic Right Eye Iris
      const rightEyeScreen = toScreen(rightEyeCenterCanonical, scale, cx, cy);
      const irisR = Math.max(7, faceHalfW * 0.088);

      // Sclera highlight
      ctx.fillStyle = 'rgba(226, 232, 240, 0.38)';
      ctx.beginPath();
      RIGHT_EYE_INDICES.map((i) => screenPts[i])
        .filter(Boolean)
        .forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();

      const irisGrad = ctx.createRadialGradient(
        rightEyeScreen.x,
        rightEyeScreen.y,
        irisR * 0.25,
        rightEyeScreen.x,
        rightEyeScreen.y,
        irisR
      );
      irisGrad.addColorStop(0, 'rgba(56, 189, 248, 0.92)');
      irisGrad.addColorStop(0.65, 'rgba(2, 132, 199, 0.88)');
      irisGrad.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(rightEyeScreen.x, rightEyeScreen.y, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Pupil + crisp catchlight
      ctx.fillStyle = 'rgba(5, 10, 20, 0.95)';
      ctx.beginPath();
      ctx.arc(rightEyeScreen.x, rightEyeScreen.y, irisR * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
      ctx.beginPath();
      ctx.arc(rightEyeScreen.x + irisR * 0.28, rightEyeScreen.y - irisR * 0.26, Math.max(1.5, irisR * 0.16), 0, Math.PI * 2);
      ctx.fill();

      // Glowing nodal vertices across the polygonal mesh
      for (let i = 0; i < rightNodeIndices.length; i++) {
        const sp = screenPts[rightNodeIndices[i]];
        if (!sp) continue;
        const yNorm = (sp.y - faceTopY) / Math.max(1, faceHalfH * 2);
        const nearBeam = Math.max(0, 1 - Math.abs(yNorm - scanNorm) / 0.14);
        const pulse = reducedMotion ? 0.5 : 0.4 + 0.6 * Math.sin(seconds * 2.1 + i * 0.9);
        const radius = 1.2 + nearBeam * 1.6 + pulse * 0.55;
        ctx.fillStyle = `rgba(224, 242, 254, ${(0.28 + nearBeam * 0.55 + pulse * 0.15).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Signature cyan temple sensor node flare on upper-right orbital edge
      const templePt = screenPts[263] || rightEyeScreen;
      const templeGlow = ctx.createRadialGradient(
        templePt.x + 8,
        templePt.y,
        0,
        templePt.x + 8,
        templePt.y,
        faceHalfW * 0.24
      );
      templeGlow.addColorStop(0, 'rgba(240, 249, 255, 0.9)');
      templeGlow.addColorStop(0.25, 'rgba(0, 245, 212, 0.45)');
      templeGlow.addColorStop(1, 'rgba(0, 245, 212, 0)');
      ctx.fillStyle = templeGlow;
      ctx.beginPath();
      ctx.arc(templePt.x + 8, templePt.y, faceHalfW * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // --- 4C. Central Split Meridian Seam ---
      const seamGrad = ctx.createLinearGradient(cx, faceTopY - 24, cx, faceBottomY + 24);
      seamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      seamGrad.addColorStop(0.15, 'rgba(186, 230, 253, 0.45)');
      seamGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.65)');
      seamGrad.addColorStop(0.85, 'rgba(186, 230, 253, 0.45)');
      seamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = seamGrad;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx, faceTopY - 24);
      ctx.lineTo(cx, faceBottomY + 24);
      ctx.stroke();

      // --- 4D. Glowing Framing Corner Brackets [ ] around the Split Face ---
      const bPadX = faceHalfW * 1.16;
      const bPadY = faceHalfH * 1.08;
      const bLeft = cx - bPadX;
      const bRight = cx + bPadX;
      const bTop = cy - bPadY;
      const bBottom = cy + bPadY;
      const bArm = Math.min(bPadX * 0.46, 76);

      ctx.save();
      ctx.shadowColor = 'rgba(56, 189, 248, 0.72)';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'square';
      const drawCornerBracket = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.stroke();
      };
      drawCornerBracket(bLeft, bTop + bArm, bLeft, bTop, bLeft + bArm, bTop);
      drawCornerBracket(bRight - bArm, bTop, bRight, bTop, bRight, bTop + bArm);
      drawCornerBracket(bLeft, bBottom - bArm, bLeft, bBottom, bLeft + bArm, bBottom);
      drawCornerBracket(bRight - bArm, bBottom, bRight, bBottom, bRight, bBottom - bArm);
      ctx.restore();

      // --- 4E. Sweeping Horizontal Optical Laser Scan Beam & Lens Flare ---
      ctx.save();
      const beamBandH = 44;
      const beamGrad = ctx.createLinearGradient(0, scanY - beamBandH, 0, scanY + beamBandH);
      beamGrad.addColorStop(0, 'rgba(14, 165, 233, 0)');
      beamGrad.addColorStop(0.42, 'rgba(56, 189, 248, 0.14)');
      beamGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.55)');
      beamGrad.addColorStop(0.58, 'rgba(0, 245, 212, 0.16)');
      beamGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, scanY - beamBandH, width, beamBandH * 2);

      // Sharp laser core across the central bracket aperture
      const coreLineGrad = ctx.createLinearGradient(bLeft - 80, scanY, bRight + 80, scanY);
      coreLineGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      coreLineGrad.addColorStop(0.25, 'rgba(186, 230, 253, 0.68)');
      coreLineGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.85)');
      coreLineGrad.addColorStop(0.75, 'rgba(186, 230, 253, 0.68)');
      coreLineGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = coreLineGrad;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bLeft - 80, scanY);
      ctx.lineTo(bRight + 80, scanY);
      ctx.stroke();

      // Anamorphic cyan flare hotspot near the left wireframe edge along the beam
      const flareX = cx - faceHalfW * 0.78;
      const anamorphicGlow = ctx.createRadialGradient(flareX, scanY, 0, flareX, scanY, Math.max(48, faceHalfW * 0.45));
      anamorphicGlow.addColorStop(0, 'rgba(240, 249, 255, 0.85)');
      anamorphicGlow.addColorStop(0.25, 'rgba(56, 189, 248, 0.42)');
      anamorphicGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = anamorphicGlow;
      ctx.beginPath();
      ctx.arc(flareX, scanY, Math.max(48, faceHalfW * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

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
