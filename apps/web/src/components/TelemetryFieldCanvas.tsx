import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useTheme } from "@helmguard/ui";

const TERRAIN_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform float uVelocity;
  uniform vec2 uPointer;

  varying float vElevation;
  varying float vRadial;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 pos = position;

    // Flowing construction-site topographic elevation driven by scroll & time
    vec2 coord = pos.xz * 0.16 + vec2(uTime * 0.08, uScroll * 2.4);
    float n1 = noise(coord);
    float n2 = noise(coord * 2.1 - vec2(uTime * 0.06, 0.0)) * 0.45;
    float ridge = sin(pos.x * 0.24 + uScroll * 4.5 + uTime * 0.35) * cos(pos.z * 0.22 - uScroll * 2.8) * 0.85;

    // Subtle pointer magnetic ripple
    float pointerDist = length(pos.xz - uPointer * 9.0);
    float ripple = exp(-pointerDist * 0.22) * sin(pointerDist * 1.4 - uTime * 2.6) * 0.42;

    float velocityBoost = clamp(abs(uVelocity) * 0.012, 0.0, 0.75);
    float elev = (n1 + n2 - 0.75) * (2.2 + velocityBoost) + ridge + ripple;

    pos.y += elev;
    vElevation = elev;
    vRadial = length(pos.xz) / 18.0;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp((19.0 / -mvPosition.z) * (0.85 + smoothstep(-0.6, 1.8, elev) * 0.75), 1.4, 4.2);
  }
`;

const TERRAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uInkColor;
  uniform vec3 uPeakColor;
  uniform float uOpacity;
  uniform float uTime;

  varying float vElevation;
  varying float vRadial;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;

    float softDot = smoothstep(0.5, 0.14, d);
    float edgeFade = smoothstep(1.15, 0.28, vRadial);

    // Subtle concentric geofence LiDAR sweep
    float sweep = smoothstep(0.06, 0.0, abs(fract(vRadial * 1.6 - uTime * 0.14) - 0.5));
    vec3 col = mix(uInkColor, uPeakColor, smoothstep(-0.2, 1.6, vElevation) * 0.75 + sweep * 0.45);
    float alpha = softDot * edgeFade * (uOpacity + sweep * 0.26);

    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Architectural Three.js WebGL Topographic LiDAR Point-Cloud & Geofence Contour Asset.
 * Pure monochromatic studio field reactive to Lenis scroll progress, velocity, and cursor.
 */
export function TelemetryFieldCanvas({
  scrollProgressRef,
  scrollVelocityRef,
  paused,
}: {
  scrollProgressRef: React.MutableRefObject<number>;
  scrollVelocityRef: React.MutableRefObject<number>;
  paused: boolean;
}) {
  const { resolved } = useTheme();
  const isDark = resolved === "dark";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const uniformsRef = useRef<{
    uTime: { value: number };
    uScroll: { value: number };
    uVelocity: { value: number };
    uPointer: { value: THREE.Vector2 };
    uInkColor: { value: THREE.Color };
    uPeakColor: { value: THREE.Color };
    uOpacity: { value: number };
  } | null>(null);

  const ringMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const gridMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  useEffect(() => {
    const u = uniformsRef.current;
    if (u) {
      u.uInkColor.value.setHex(isDark ? 0x71717a : 0x71717a);
      u.uPeakColor.value.setHex(isDark ? 0xf4f4f5 : 0x18181b);
      u.uOpacity.value = isDark ? 0.56 : 0.42;
    }
    if (ringMatRef.current) {
      ringMatRef.current.color.setHex(isDark ? 0xe4e4e7 : 0x27272a);
      ringMatRef.current.opacity = isDark ? 0.22 : 0.16;
    }
    if (gridMatRef.current) {
      gridMatRef.current.color.setHex(isDark ? 0x3f3f46 : 0xa1a1aa);
      gridMatRef.current.opacity = isDark ? 0.14 : 0.12;
    }
  }, [isDark]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    camera.position.set(0, 10.5, 19.5);
    camera.lookAt(0, -1.2, 0);

    // 1. Custom GLSL Topographic LiDAR Point Cloud
    const segs = window.innerWidth < 768 ? 52 : 84;
    const terrainGeo = new THREE.PlaneGeometry(34, 34, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const uniforms = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uVelocity: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uInkColor: { value: new THREE.Color(isDarkRef.current ? 0x71717a : 0x71717a) },
      uPeakColor: { value: new THREE.Color(isDarkRef.current ? 0xf4f4f5 : 0x18181b) },
      uOpacity: { value: isDarkRef.current ? 0.56 : 0.42 },
    };
    uniformsRef.current = uniforms;

    const pointsMat = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VERTEX,
      fragmentShader: TERRAIN_FRAGMENT,
      uniforms,
      transparent: true,
      depthWrite: false,
    });

    const terrainPoints = new THREE.Points(terrainGeo, pointsMat);
    terrainPoints.position.y = -2.2;
    scene.add(terrainPoints);

    // 2. Subtle Architectural Wireframe Datum Grid underneath
    const datumGeo = new THREE.PlaneGeometry(32, 32, 20, 20);
    datumGeo.rotateX(-Math.PI / 2);
    const datumMat = new THREE.MeshBasicMaterial({
      color: isDarkRef.current ? 0x3f3f46 : 0xa1a1aa,
      wireframe: true,
      transparent: true,
      opacity: isDarkRef.current ? 0.14 : 0.12,
    });
    gridMatRef.current = datumMat;
    const datumGrid = new THREE.Mesh(datumGeo, datumMat);
    datumGrid.position.y = -4.2;
    scene.add(datumGrid);

    // 3. Concentric Site Geofence Perimeter Arcs
    const ringGroup = new THREE.Group();
    ringGroup.position.y = -1.6;
    const ringMat = new THREE.LineBasicMaterial({
      color: isDarkRef.current ? 0xe4e4e7 : 0x27272a,
      transparent: true,
      opacity: isDarkRef.current ? 0.22 : 0.16,
    });
    ringMatRef.current = ringMat;

    for (const radius of [5.2, 8.6, 12.2]) {
      const pts: THREE.Vector3[] = [];
      const steps = 96;
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(theta) * radius, 0, Math.sin(theta) * radius));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      ringGroup.add(new THREE.Line(lineGeo, ringMat));
    }
    scene.add(ringGroup);

    const resize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const targetPointer = new THREE.Vector2(0, 0);
    const onPointerMove = (e: PointerEvent) => {
      targetPointer.x = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      targetPointer.y = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let elapsed = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (ts: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const isStatic = pausedRef.current || reducedMotion.matches;
      if (!isStatic) {
        elapsed += dt;
      }

      uniforms.uTime.value = elapsed;
      uniforms.uScroll.value +=
        (scrollProgressRef.current - uniforms.uScroll.value) * Math.min(1, dt * 6);
      uniforms.uVelocity.value +=
        (scrollVelocityRef.current - uniforms.uVelocity.value) * Math.min(1, dt * 8);

      if (!isStatic) {
        uniforms.uPointer.value.lerp(targetPointer, Math.min(1, dt * 4));
      }

      const sp = uniforms.uScroll.value;
      camera.position.x = uniforms.uPointer.value.x * 2.2 + Math.sin(sp * Math.PI * 1.4) * 2.4;
      camera.position.y = 10.6 - sp * 2.8 - uniforms.uPointer.value.y * 1.1;
      camera.position.z = 19.5 - sp * 3.2;
      camera.lookAt(0, -1.5, 0);

      ringGroup.rotation.y = elapsed * 0.045 + sp * 1.6;
      datumGrid.rotation.y = -elapsed * 0.015 - sp * 0.4;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      ro.disconnect();
      uniformsRef.current = null;
      ringMatRef.current = null;
      gridMatRef.current = null;

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef, scrollVelocityRef]);

  return (
    <div
      ref={containerRef}
      className="hg-webgl-backdrop"
      data-testid="landing-webgl-field"
      aria-hidden="true"
    />
  );
}
