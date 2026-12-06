import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface HolographicHeadViewportProps {
  headGender?: 'female' | 'male';
}

interface CompactMeshJson {
  v: number;
  t: number;
  q: number;
  p: string;
  n: string;
  i: string;
}

const ZONE_ANCHORS: [number, number, number][] = [
  [0.02, 0.41, 0.50],
  [-0.25, 0.04, 0.48],
  [0.25, 0.04, 0.48],
  [-0.28, 0.22, 0.41],
  [0.08, -0.15, 0.48],
];

const MEASURE_ANCHORS = {
  crown: [0, 0.72, 0.14] as [number, number, number],
  chin: [0, -0.32, 0.40] as [number, number, number],
  leftCheek: [-0.30, 0.04, 0.44] as [number, number, number],
  rightCheek: [0.30, 0.04, 0.44] as [number, number, number],
  leftJaw: [-0.27, -0.18, 0.34] as [number, number, number],
  rightJaw: [0.27, -0.18, 0.34] as [number, number, number],
  leftEyeCorner: [-0.20, 0.21, 0.49] as [number, number, number],
  rightEyeCorner: [0.20, 0.21, 0.49] as [number, number, number],
  noseTip: [0, 0.07, 0.62] as [number, number, number],
  mouthCenter: [0, -0.13, 0.50] as [number, number, number],
};

function decodeBase64Bytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function buildGeometryFromCompactJson(data: CompactMeshJson): THREE.BufferGeometry {
  const pBytes = decodeBase64Bytes(data.p);
  const nBytes = decodeBase64Bytes(data.n);
  const iBytes = decodeBase64Bytes(data.i);

  const pInt16 = new Int16Array(pBytes.buffer, 0, data.v * 3);
  const nInt8 = new Int8Array(nBytes.buffer, 0, data.v * 3);

  const positions = new Float32Array(data.v * 3);
  const invQ = 1 / (data.q || 4000);
  for (let k = 0; k < positions.length; k++) {
    positions[k] = pInt16[k] * invQ;
  }

  const normals = new Float32Array(data.v * 3);
  const inv127 = 1 / 127;
  for (let k = 0; k < normals.length; k++) {
    normals[k] = nInt8[k] * inv127;
  }

  const isUint32 = iBytes.byteLength >= data.t * 3 * 4;
  const indices = isUint32
    ? new Uint32Array(iBytes.buffer, 0, data.t * 3)
    : new Uint16Array(iBytes.buffer, 0, data.t * 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

const HOLOGRAM_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying vec3 vPivotPos;

  uniform mat4 uPivotMatrixInv;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vPivotPos = (uPivotMatrixInv * worldPos).xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const HOLOGRAM_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying vec3 vPivotPos;

  uniform float uOpacity;
  uniform float uScanY1;
  uniform float uScanY2;
  uniform vec3 uZones[5];
  uniform float uZoneIntensities[5];

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

    float fresnel = pow(1.0 - ndotv, 2.3);
    vec3 keyLightDir = normalize(vec3(0.45, 0.55, 0.85));
    vec3 rimLightDir = normalize(vec3(-0.75, 0.25, 0.35));
    float keyDiffuse = clamp(dot(N, keyLightDir), 0.0, 1.0);
    float sideDiffuse = clamp(dot(N, rimLightDir), 0.0, 1.0);

    float hContour = pow(0.5 + 0.5 * cos(vPivotPos.y * 88.0), 15.0);
    float vContour = pow(0.5 + 0.5 * cos(vPivotPos.x * 70.0), 18.0);
    float contourGlow = max(hContour * 0.72, vContour * 0.36);

    float d1 = abs(vPivotPos.y - uScanY1);
    float d2 = abs(vPivotPos.y - uScanY2);
    float beam1 = exp(-d1 * d1 * 210.0) + 0.32 * exp(-d1 * d1 * 32.0);
    float beam2 = exp(-d2 * d2 * 260.0) * 0.75;
    float beamTotal = clamp(beam1 + beam2, 0.0, 1.25);

    vec3 zoneTint = vec3(0.0);
    float zonePower = 0.0;
    for (int i = 0; i < 5; i++) {
      float distZ = length(vPivotPos - uZones[i]);
      float falloff = exp(-distZ * distZ * 26.0) * uZoneIntensities[i];
      vec3 c = (i < 2)
        ? vec3(0.99, 0.75, 0.22)
        : (i == 2 ? vec3(0.97, 0.55, 0.22) : vec3(0.0, 0.96, 0.83));
      zoneTint += c * falloff;
      zonePower += falloff;
    }

    vec3 deepObsidian = vec3(0.015, 0.055, 0.115);
    vec3 cyanHologram = vec3(0.18, 0.76, 0.98);
    vec3 mintLaser = vec3(0.0, 0.96, 0.83);
    vec3 hotWhite = vec3(0.88, 0.97, 1.0);

    vec3 col = deepObsidian * (0.7 + 0.65 * keyDiffuse);
    col += cyanHologram * (0.28 * keyDiffuse + 0.22 * sideDiffuse + 0.82 * fresnel);
    col += mix(cyanHologram, mintLaser, 0.45) * contourGlow * (0.45 + 0.55 * beamTotal);
    col += mix(mintLaser, hotWhite, clamp(beam1 * 0.7, 0.0, 1.0)) * beamTotal * 0.95;
    col += zoneTint * 0.5;

    float neckFade = smoothstep(-0.96, -0.62, vPivotPos.y);
    float alpha = (0.36 + 0.48 * fresnel + 0.28 * contourGlow + 0.34 * beamTotal + min(0.24, zonePower * 0.18)) * neckFade;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94) * uOpacity);
  }
`;

const HolographicHeadViewport: React.FC<HolographicHeadViewportProps> = ({ headGender = 'female' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const webglMountRef = useRef<HTMLDivElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const targetGenderRef = useRef<number>(headGender === 'male' ? 1 : 0);

  useEffect(() => {
    targetGenderRef.current = headGender === 'male' ? 1 : 0;
  }, [headGender]);

  useEffect(() => {
    const container = containerRef.current;
    const webglMount = webglMountRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    const ctx = overlayCanvas?.getContext('2d');
    if (!container || !webglMount || !overlayCanvas || !ctx) return;

    const abortController = new AbortController();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const probeGl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const rStr = String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rStr);
        }
        probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      isSoftwareGl = false;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
      });
    } catch {
      renderer = null;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0.04, 3.35);
    camera.lookAt(0, 0.02, 0);

    if (renderer) {
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      webglMount.appendChild(renderer.domElement);
    }

    const bustPivot = new THREE.Group();
    scene.add(bustPivot);

    const femaleGroup = new THREE.Group();
    const maleGroup = new THREE.Group();
    maleGroup.position.set(0, -0.17, 0);
    maleGroup.scale.setScalar(0.95);
    femaleGroup.position.set(0, -0.02, 0);
    femaleGroup.scale.setScalar(1.0);
    bustPivot.add(femaleGroup);
    bustPivot.add(maleGroup);

    const pivotInvMatrix = new THREE.Matrix4();
    const zoneUniformVecs = ZONE_ANCHORS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const zoneUniformIntensities = new Float32Array(5).fill(0.8);

    const createHoloMaterial = () =>
      new THREE.ShaderMaterial({
        vertexShader: HOLOGRAM_VERTEX_SHADER,
        fragmentShader: HOLOGRAM_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
        uniforms: {
          uOpacity: { value: 1 },
          uScanY1: { value: 0.4 },
          uScanY2: { value: -0.2 },
          uPivotMatrixInv: { value: pivotInvMatrix },
          uZones: { value: zoneUniformVecs },
          uZoneIntensities: { value: zoneUniformIntensities },
        },
      });

    const femaleHoloMat = createHoloMaterial();
    const maleHoloMat = createHoloMaterial();
    maleHoloMat.uniforms.uOpacity.value = 0;

    const femaleWireMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const maleWireMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    const disposableGeometries: THREE.BufferGeometry[] = [];
    const attachMeshToGroup = (
      data: CompactMeshJson,
      group: THREE.Group,
      holoMat: THREE.ShaderMaterial,
      wireMat: THREE.LineBasicMaterial
    ) => {
      if (abortController.signal.aborted) return;
      const geo = buildGeometryFromCompactJson(data);
      const wireGeo = new THREE.WireframeGeometry(geo);
      disposableGeometries.push(geo, wireGeo);
      const solidMesh = new THREE.Mesh(geo, holoMat);
      const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
      wireMesh.scale.setScalar(1.0015);
      group.add(solidMesh);
      group.add(wireMesh);
    };

    fetch('/assets/meshes/female-head.json', { signal: abortController.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: CompactMeshJson | null) => {
        if (json) attachMeshToGroup(json, femaleGroup, femaleHoloMat, femaleWireMat);
      })
      .catch(() => {});

    fetch('/assets/meshes/male-head.json', { signal: abortController.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: CompactMeshJson | null) => {
        if (json) attachMeshToGroup(json, maleGroup, maleHoloMat, maleWireMat);
      })
      .catch(() => {});

    let width = 320;
    let height = 360;
    let dpr = 1;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(120, Math.round(rect.width));
      height = Math.max(180, Math.round(rect.height));
      dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      overlayCanvas.width = Math.max(1, Math.floor(width * dpr));
      overlayCanvas.height = Math.max(1, Math.floor(height * dpr));

      camera.aspect = width / Math.max(1, height);
      camera.position.z = width < height ? 3.55 : 3.25;
      camera.updateProjectionMatrix();

      if (renderer) {
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height, false);
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;
    let startTime: number | undefined;
    let lastFrameTime: number | undefined;
    let genderBlend = targetGenderRef.current;

    const tmpVec = new THREE.Vector3();
    const projectPivot = (ax: number, ay: number, az: number) => {
      tmpVec.set(ax, ay, az).applyMatrix4(bustPivot.matrixWorld);
      tmpVec.project(camera);
      return {
        x: (tmpVec.x * 0.5 + 0.5) * width,
        y: (-tmpVec.y * 0.5 + 0.5) * height,
      };
    };

    const afterDraw = (fn: (ts: number) => void) => {
      if (disposed || reducedMotion) return;
      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(fn);
        }, 48);
      } else {
        rafId = requestAnimationFrame(fn);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      startTime ??= now;
      lastFrameTime ??= now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      const seconds = (reducedMotion ? 1600 : now - startTime) / 1000;
      genderBlend = reducedMotion
        ? targetGenderRef.current
        : genderBlend + (targetGenderRef.current - genderBlend) * Math.min(1, dt * 2.4);

      // Gentle hypnotic scan rotation keeping face clearly visible
      const yaw = reducedMotion ? -0.22 : Math.sin(seconds * 0.42) * 0.55;
      const pitch = reducedMotion ? 0.04 : 0.03 + Math.cos(seconds * 0.55) * 0.045;
      bustPivot.rotation.set(pitch, yaw, 0);
      bustPivot.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      pivotInvMatrix.copy(bustPivot.matrixWorld).invert();

      const scanSpan = 1.66;
      const scanY1Pivot = 0.86 - (((seconds * 0.22) % 1) * scanSpan);
      const scanY2Pivot = 0.86 - ((((seconds * 0.22) + 0.44) % 1) * scanSpan);

      for (let z = 0; z < 5; z++) {
        const wave = Math.sin(seconds * 1.25 - z * 1.28);
        zoneUniformIntensities[z] = reducedMotion ? 0.72 : Math.max(0.15, Math.pow((wave + 1) * 0.5, 1.2));
      }

      const femVis = Math.max(0, 1 - genderBlend);
      const malVis = Math.max(0, genderBlend);
      femaleGroup.visible = femVis > 0.01;
      maleGroup.visible = malVis > 0.01;
      femaleHoloMat.uniforms.uOpacity.value = femVis;
      femaleHoloMat.uniforms.uScanY1.value = scanY1Pivot;
      femaleHoloMat.uniforms.uScanY2.value = scanY2Pivot;
      maleHoloMat.uniforms.uOpacity.value = malVis;
      maleHoloMat.uniforms.uScanY1.value = scanY1Pivot;
      maleHoloMat.uniforms.uScanY2.value = scanY2Pivot;
      femaleWireMat.opacity = 0.12 * femVis;
      maleWireMat.opacity = 0.12 * malVis;

      if (renderer) renderer.render(scene, camera);

      // 2D Overlay: Geometric Symmetry Triangles + Angle Readouts + Laser Beam Streaks
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const pCrown = projectPivot(...MEASURE_ANCHORS.crown);
      const pChin = projectPivot(...MEASURE_ANCHORS.chin);
      const pLeftCheek = projectPivot(...MEASURE_ANCHORS.leftCheek);
      const pRightCheek = projectPivot(...MEASURE_ANCHORS.rightCheek);
      const pLeftJaw = projectPivot(...MEASURE_ANCHORS.leftJaw);
      const pRightJaw = projectPivot(...MEASURE_ANCHORS.rightJaw);
      const pLeftEye = projectPivot(...MEASURE_ANCHORS.leftEyeCorner);
      const pRightEye = projectPivot(...MEASURE_ANCHORS.rightEyeCorner);
      const pNoseTip = projectPivot(...MEASURE_ANCHORS.noseTip);
      const pMouth = projectPivot(...MEASURE_ANCHORS.mouthCenter);

      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(pCrown.x, pCrown.y);
      ctx.lineTo(pLeftCheek.x, pLeftCheek.y);
      ctx.lineTo(pMouth.x, pMouth.y);
      ctx.lineTo(pLeftJaw.x, pLeftJaw.y);
      ctx.lineTo(pLeftEye.x, pLeftEye.y);
      ctx.lineTo(pNoseTip.x, pNoseTip.y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.beginPath();
      ctx.moveTo(pCrown.x, pCrown.y);
      ctx.lineTo(pRightCheek.x, pRightCheek.y);
      ctx.lineTo(pMouth.x, pMouth.y);
      ctx.lineTo(pRightJaw.x, pRightJaw.y);
      ctx.lineTo(pRightEye.x, pRightEye.y);
      ctx.lineTo(pNoseTip.x, pNoseTip.y);
      ctx.stroke();

      ctx.font = '600 10px Rajdhani, sans-serif';
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.fillText('56°', pLeftCheek.x - 28, pLeftCheek.y - 4);
      ctx.fillText('40°', pLeftEye.x + 10, pLeftEye.y - 20);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.76)';
      ctx.fillText('2.0°', pRightEye.x + 22, pRightEye.y - 10);
      ctx.fillText('60°', pRightJaw.x + 20, pRightJaw.y - 4);

      [pCrown, pChin, pNoseTip, pLeftEye, pRightEye, pLeftCheek, pRightCheek].forEach((pt, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? 'rgba(125, 211, 252, 0.85)' : 'rgba(251, 191, 36, 0.85)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.3, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!reducedMotion) {
        const b1 = projectPivot(0, scanY1Pivot, 0.42);
        const b2 = projectPivot(0, scanY2Pivot, 0.42);
        [
          { y: b1.y, alpha: 0.65, band: 22 },
          { y: b2.y, alpha: 0.42, band: 15 },
        ].forEach((beam) => {
          const bGrad = ctx.createLinearGradient(0, beam.y - beam.band, 0, beam.y + beam.band);
          bGrad.addColorStop(0, 'rgba(0, 245, 212, 0)');
          bGrad.addColorStop(0.5, `rgba(0, 245, 212, ${(beam.alpha * 0.25).toFixed(3)})`);
          bGrad.addColorStop(1, 'rgba(0, 245, 212, 0)');
          ctx.fillStyle = bGrad;
          ctx.fillRect(0, beam.y - beam.band, width, beam.band * 2);

          const cGrad = ctx.createLinearGradient(0, beam.y, width, beam.y);
          cGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          cGrad.addColorStop(0.2, `rgba(186, 230, 253, ${beam.alpha})`);
          cGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(0.95, beam.alpha + 0.25)})`);
          cGrad.addColorStop(0.8, `rgba(186, 230, 253, ${beam.alpha})`);
          cGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.strokeStyle = cGrad;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, beam.y);
          ctx.lineTo(width, beam.y);
          ctx.stroke();
        });
      }
      ctx.restore();

      afterDraw(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      abortController.abort();
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      ro.disconnect();

      disposableGeometries.forEach((g) => g.dispose());
      femaleHoloMat.dispose();
      maleHoloMat.dispose();
      femaleWireMat.dispose();
      maleWireMat.dispose();

      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[340px] sm:min-h-[420px]">
      <div ref={webglMountRef} className="absolute inset-0 pointer-events-none" />
      <canvas ref={overlayCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
    </div>
  );
};

export default HolographicHeadViewport;
