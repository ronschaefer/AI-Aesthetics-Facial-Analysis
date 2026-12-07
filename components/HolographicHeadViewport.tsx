import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

interface HolographicHeadViewportProps {
  headGender?: 'female' | 'male';
}

const HolographicHeadViewport: React.FC<HolographicHeadViewportProps> = () => {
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

    // Subtle holographic studio lighting for the 3D head mesh
    const ambientLight = new THREE.AmbientLight(0x1e3a5f, 1.15);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x67e8f9, 1.4);
    keyLight.position.set(2.0, 2.5, 3.2);
    scene.add(keyLight);

    const rimLeft = new THREE.DirectionalLight(0x00f5d4, 1.15);
    rimLeft.position.set(-3.0, 0.8, -1.8);
    scene.add(rimLeft);

    const rimRight = new THREE.DirectionalLight(0x60a5fa, 0.95);
    rimRight.position.set(2.8, -0.6, -2.0);
    scene.add(rimRight);

    const headGroup = new THREE.Group();
    scene.add(headGroup);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const coreMat = new THREE.MeshPhongMaterial({
      color: 0x0b1a30,
      emissive: 0x061326,
      specular: 0x00f5d4,
      shininess: 38,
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
    const eyeCoreMat = new THREE.MeshPhongMaterial({
      color: 0x0f2744,
      emissive: 0x0b3954,
      specular: 0x67e8f9,
      shininess: 64,
      transparent: true,
      opacity: 0.88,
    });
    const eyeWireMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });
    disposableMats.push(coreMat, wireMat, eyeCoreMat, eyeWireMat);

    // Load head-only sculpted female 3D head mesh (facecap.glb) with no neck or shoulders
    let disposed = false;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      '/models/facecap.glb',
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              (obj as THREE.Mesh).geometry?.dispose();
            }
          });
          return;
        }

        const meshesToStyle: Array<{ mesh: THREE.Mesh; kind: 'head' | 'eye' | 'teeth' }> = [];
        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          let cur: THREE.Object3D | null = mesh;
          let kind: 'head' | 'eye' | 'teeth' = 'head';
          while (cur) {
            if (/teeth/i.test(cur.name)) {
              kind = 'teeth';
              break;
            }
            if (/eye/i.test(cur.name)) {
              kind = 'eye';
              break;
            }
            cur = cur.parent;
          }
          meshesToStyle.push({ mesh, kind });
        });

        for (const { mesh, kind } of meshesToStyle) {
          const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          origMats.forEach((m) => m?.dispose?.());

          if (kind === 'teeth') {
            mesh.visible = false;
            mesh.geometry.dispose();
            continue;
          }

          if (!mesh.geometry.attributes.normal) {
            mesh.geometry.computeVertexNormals();
          }
          disposableGeos.push(mesh.geometry);

          if (kind === 'eye') {
            mesh.material = eyeCoreMat;
            if (mesh.parent) {
              const eyeWire = new THREE.Mesh(mesh.geometry, eyeWireMat);
              eyeWire.position.copy(mesh.position);
              eyeWire.rotation.copy(mesh.rotation);
              eyeWire.scale.copy(mesh.scale).multiplyScalar(1.002);
              mesh.parent.add(eyeWire);
            }
          } else {
            mesh.material = coreMat;
            if (mesh.parent) {
              const wireMesh = new THREE.Mesh(mesh.geometry, wireMat);
              wireMesh.position.copy(mesh.position);
              wireMesh.rotation.copy(mesh.rotation);
              wireMesh.scale.copy(mesh.scale).multiplyScalar(1.0015);
              mesh.parent.add(wireMesh);
            }
          }
        }

        const modelRoot = new THREE.Group();
        modelRoot.add(gltf.scene);
        modelRoot.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(modelRoot);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const normScale = 1.85 / maxDim;
        const widthFactor = 0.95;

        modelRoot.scale.set(normScale * widthFactor, normScale, normScale);
        modelRoot.position.set(
          -center.x * normScale * widthFactor,
          -center.y * normScale + 0.04,
          -center.z * normScale
        );
        headGroup.add(modelRoot);
      },
      undefined,
      (err) => {
        console.warn('Unable to load 3D head mesh:', err);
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
  }, []);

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
