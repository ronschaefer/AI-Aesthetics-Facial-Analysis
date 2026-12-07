import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface HolographicHeadViewportProps {
  headGender?: 'female' | 'male';
}

// Clip geometry cleanly along an anatomical jawline / skull-base plane so only the head renders (no neck or shoulders)
function clipHeadAboveJawPlane(srcGeo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  const posAttr = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
  let normAttr = nonIndexed.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (!normAttr) {
    nonIndexed.computeVertexNormals();
    normAttr = nonIndexed.getAttribute('normal') as THREE.BufferAttribute;
  }

  // Plane: y - (-0.58 - 0.215 * z) >= 0 (keeps full chin at z>1.2, trims neck column & shoulders underneath)
  const signedDist = (y: number, z: number) => y - (-0.58 - 0.215 * z);

  type Vert = { x: number; y: number; z: number; nx: number; ny: number; nz: number; d: number };
  const outPos: number[] = [];
  const outNorm: number[] = [];

  const pushTri = (a: Vert, b: Vert, c: Vert) => {
    outPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    outNorm.push(a.nx, a.ny, a.nz, b.nx, b.ny, b.nz, c.nx, c.ny, c.nz);
  };

  const interp = (a: Vert, b: Vert): Vert => {
    const t = a.d / (a.d - b.d || 1e-6);
    const nx = a.nx + (b.nx - a.nx) * t;
    const ny = a.ny + (b.ny - a.ny) * t;
    const nz = a.nz + (b.nz - a.nz) * t;
    const len = Math.hypot(nx, ny, nz) || 1;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      nx: nx / len,
      ny: ny / len,
      nz: nz / len,
      d: 0,
    };
  };

  for (let i = 0; i + 2 < posAttr.count; i += 3) {
    const verts: Vert[] = [0, 1, 2].map((k) => {
      const idx = i + k;
      const x = posAttr.getX(idx);
      const y = posAttr.getY(idx);
      const z = posAttr.getZ(idx);
      return {
        x,
        y,
        z,
        nx: normAttr.getX(idx),
        ny: normAttr.getY(idx),
        nz: normAttr.getZ(idx),
        d: signedDist(y, z),
      };
    });

    const inside = verts.filter((v) => v.d >= 0);
    if (inside.length === 0) continue;
    if (inside.length === 3) {
      pushTri(verts[0], verts[1], verts[2]);
      continue;
    }

    // Sutherland-Hodgman polygon clip against plane d >= 0 -> 3 or 4 vertices
    const poly: Vert[] = [];
    for (let k = 0; k < 3; k++) {
      const curr = verts[k];
      const next = verts[(k + 1) % 3];
      if (curr.d >= 0) poly.push(curr);
      if ((curr.d >= 0) !== (next.d >= 0)) {
        poly.push(interp(curr, next));
      }
    }
    if (poly.length >= 3) {
      pushTri(poly[0], poly[1], poly[2]);
      if (poly.length === 4) {
        pushTri(poly[0], poly[2], poly[3]);
      }
    }
  }

  nonIndexed.dispose();

  const clipped = new THREE.BufferGeometry();
  clipped.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  clipped.setAttribute('normal', new THREE.Float32BufferAttribute(outNorm, 3));
  clipped.computeBoundingBox();
  clipped.computeBoundingSphere();
  return clipped;
}

const HolographicHeadViewport: React.FC<HolographicHeadViewportProps> = ({
  headGender = 'female',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const gl = renderer.getContext();
    let isSoftwareGl = false;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);
      }
    } catch {
      isSoftwareGl = false;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(0, 0.02, 3.85);
    camera.lookAt(0, 0, 0);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    renderer.setClearColor(0x0a1425, 0);
    container.appendChild(renderer.domElement);

    // Subtle holographic studio lighting for the scanned 3D head mesh
    const ambientLight = new THREE.AmbientLight(0x1e3a5f, 1.05);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x67e8f9, 1.35);
    keyLight.position.set(2.0, 2.5, 3.2);
    scene.add(keyLight);

    const rimLeft = new THREE.DirectionalLight(0x00f5d4, 1.15);
    rimLeft.position.set(-3.0, 0.8, -1.8);
    scene.add(rimLeft);

    const rimRight = new THREE.DirectionalLight(0x60a5fa, 0.9);
    rimRight.position.set(2.8, -0.6, -2.0);
    scene.add(rimRight);

    const headGroup = new THREE.Group();
    scene.add(headGroup);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const coreMat = new THREE.MeshPhongMaterial({
      color: 0x0b1a30,
      emissive: 0x051020,
      specular: 0x00f5d4,
      shininess: 36,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x00f5d4,
      wireframe: true,
      transparent: true,
      opacity: 0.25,
    });
    disposableMats.push(coreMat, wireMat);

    // Load real 3D laser-scanned human head mesh (LeePerrySmith.glb) & crop cleanly to head only
    let disposed = false;
    const loader = new GLTFLoader();
    loader.load(
      '/models/LeePerrySmith.glb',
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              (obj as THREE.Mesh).geometry?.dispose();
            }
          });
          return;
        }

        const modelRoot = new THREE.Group();
        const genderWidthFactor = headGender === 'male' ? 1.02 : 0.96;

        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;

          const headGeo = clipHeadAboveJawPlane(mesh.geometry);
          mesh.geometry.dispose();
          disposableGeos.push(headGeo);

          const coreMesh = new THREE.Mesh(headGeo, coreMat);
          coreMesh.position.copy(mesh.position);
          coreMesh.rotation.copy(mesh.rotation);
          coreMesh.scale.copy(mesh.scale);
          modelRoot.add(coreMesh);

          const wireMesh = new THREE.Mesh(headGeo, wireMat);
          wireMesh.position.copy(mesh.position);
          wireMesh.rotation.copy(mesh.rotation);
          wireMesh.scale.copy(mesh.scale).multiplyScalar(1.0015);
          modelRoot.add(wireMesh);
        });

        modelRoot.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(modelRoot);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const normScale = 1.85 / maxDim;

        modelRoot.scale.set(normScale * genderWidthFactor, normScale, normScale);
        modelRoot.position.set(
          -center.x * normScale * genderWidthFactor,
          -center.y * normScale + 0.04,
          -center.z * normScale
        );
        headGroup.add(modelRoot);
      },
      undefined,
      (err) => {
        console.warn('Unable to load LeePerrySmith 3D head mesh:', err);
        if (!disposed) setWebglUnavailable(true);
      }
    );

    // Sweeping horizontal laser scan ring
    const ringGeo = new THREE.RingGeometry(0.92, 0.96, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00f5d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
    });
    const scanTorusGeo = new THREE.TorusGeometry(0.94, 0.007, 8, 72);
    const scanTorusMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.72,
    });
    disposableGeos.push(ringGeo, scanTorusGeo);
    disposableMats.push(ringMat, scanTorusMat);

    const scanGroup = new THREE.Group();
    const scanRing = new THREE.Mesh(ringGeo, ringMat);
    scanRing.rotation.x = Math.PI / 2;
    const scanTorus = new THREE.Mesh(scanTorusGeo, scanTorusMat);
    scanTorus.rotation.x = Math.PI / 2;
    scanGroup.add(scanRing);
    scanGroup.add(scanTorus);
    scene.add(scanGroup);

    let dragActive = false;
    let lastX = 0;
    let lastY = 0;
    let userYaw = 0;
    let userPitch = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragActive = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragActive) return;
      userYaw += (e.clientX - lastX) * 0.0085;
      userPitch = Math.max(-0.28, Math.min(0.28, userPitch + (e.clientY - lastY) * 0.005));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerUp = () => {
      dragActive = false;
    };

    const domElem = renderer.domElement;
    domElem.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || !renderer) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    const start = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      const t = (now - start) / 1000;

      headGroup.rotation.y = (reducedMotion ? 0.25 : Math.sin(t * 0.45) * 0.45) + userYaw;
      headGroup.rotation.x = (reducedMotion ? 0 : Math.sin(t * 0.32) * 0.04) + userPitch;

      const scanY = reducedMotion ? 0.1 : Math.sin(t * 1.05) * 0.92;
      scanGroup.position.y = scanY;
      const ringRadiusScale = Math.sqrt(Math.max(0.32, 1 - Math.pow(scanY / 1.25, 2)));
      scanGroup.scale.setScalar(ringRadiusScale);

      renderer?.render(scene, camera);

      if (!reducedMotion && !disposed) {
        if (isSoftwareGl) {
          setTimeout(() => {
            if (!disposed) rafId = requestAnimationFrame(animate);
          }, 33);
        } else {
          rafId = requestAnimationFrame(animate);
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      domElem.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();

      renderer?.dispose();
      if (domElem.parentNode === container) {
        container.removeChild(domElem);
      }
    };
  }, [headGender]);

  if (webglUnavailable) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <svg viewBox="0 0 220 260" className="w-56 h-64 text-[#00f5d4]" aria-hidden="true">
          <ellipse
            cx="110"
            cy="120"
            rx="56"
            ry="76"
            fill="rgba(0,245,212,0.05)"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeDasharray="5 3"
          />
          <line x1="110" y1="36" x2="110" y2="205" stroke="rgba(96,165,250,0.45)" strokeWidth="1" strokeDasharray="3 4" />
          <line x1="48" y1="108" x2="172" y2="108" stroke="rgba(96,165,250,0.45)" strokeWidth="1" strokeDasharray="3 4" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      aria-label="3D Holographic Facial Telemetry Viewport"
    />
  );
};

export default HolographicHeadViewport;
