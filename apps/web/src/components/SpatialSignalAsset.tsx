import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useTheme } from "@helmguard/ui";

/**
 * Monochromatic Three.js Industrial CAD Asset:
 * 3-Axis MPU6050 Gyroscopic Gimbal + Geodesic Telemetry Core + Orbital GPS Node.
 * Zero cartoon primitives — pure Swiss/architectural precision hardware geometry.
 */
export function SpatialSignalAsset({
  scrollProgressRef,
  paused,
}: {
  scrollProgressRef: React.MutableRefObject<number>;
  paused: boolean;
}) {
  const { resolved } = useTheme();
  const isDark = resolved === "dark";

  const hostRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const matsRef = useRef<{
    wire: THREE.LineBasicMaterial;
    ringPrimary: THREE.MeshStandardMaterial;
    ringSecondary: THREE.MeshStandardMaterial;
    core: THREE.MeshStandardMaterial;
    dot: THREE.MeshBasicMaterial;
  } | null>(null);

  useEffect(() => {
    const m = matsRef.current;
    if (!m) return;
    m.wire.color.setHex(isDark ? 0xe4e4e7 : 0x27272a);
    m.wire.opacity = isDark ? 0.32 : 0.24;
    m.ringPrimary.color.setHex(isDark ? 0xd4d4d8 : 0x27272a);
    m.ringSecondary.color.setHex(isDark ? 0x71717a : 0x71717a);
    m.core.color.setHex(isDark ? 0x18181b : 0xf4f4f5);
    m.dot.color.setHex(isDark ? 0xffffff : 0x18181b);
  }, [isDark]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.4, 6.2);
    camera.lookAt(0, 0, 0);

    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(4, 5, 5);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xd4d4d8, 1.1);
    rim.position.set(-4, -2, -4);
    scene.add(rim);

    const amb = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(amb);

    const root = new THREE.Group();
    scene.add(root);

    // Core faceted icosahedron (matte ceramic core + sharp CAD wireframe)
    const coreGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: isDarkRef.current ? 0x18181b : 0xf4f4f5,
      roughness: 0.42,
      metalness: 0.18,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    const edgesGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.02, 1));
    const wireMat = new THREE.LineBasicMaterial({
      color: isDarkRef.current ? 0xe4e4e7 : 0x27272a,
      transparent: true,
      opacity: isDarkRef.current ? 0.32 : 0.24,
    });
    const coreWire = new THREE.LineSegments(edgesGeo, wireMat);
    root.add(coreWire);

    // 3-Axis MPU6050 Machined Gyroscopic Gimbal Rings
    const ringPrimary = new THREE.MeshStandardMaterial({
      color: isDarkRef.current ? 0xd4d4d8 : 0x27272a,
      roughness: 0.28,
      metalness: 0.65,
    });
    const ringSecondary = new THREE.MeshStandardMaterial({
      color: 0x71717a,
      roughness: 0.35,
      metalness: 0.5,
    });

    const gimbalX = new THREE.Group();
    const torusX = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.018, 16, 96), ringPrimary);
    gimbalX.add(torusX);
    root.add(gimbalX);

    const gimbalY = new THREE.Group();
    const torusY = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.014, 16, 96), ringSecondary);
    torusY.rotation.x = Math.PI / 2;
    gimbalY.add(torusY);
    root.add(gimbalY);

    const gimbalZ = new THREE.Group();
    const torusZ = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.011, 14, 112), ringSecondary);
    torusZ.rotation.y = Math.PI / 2;
    gimbalZ.add(torusZ);

    // Orbiting telemetry nodes (GPS Satellite / Server 1 & Server 2 relay markers)
    const dotMat = new THREE.MeshBasicMaterial({
      color: isDarkRef.current ? 0xffffff : 0x18181b,
    });
    const accentDotMat = new THREE.MeshBasicMaterial({ color: 0xfb6f0b });

    const node1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), accentDotMat);
    node1.position.set(1.42, 0, 0);
    gimbalX.add(node1);

    const node2 = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 16), dotMat);
    node2.position.set(0, 0, 1.72);
    gimbalY.add(node2);

    const node3 = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 16), dotMat);
    node3.position.set(0, 2.02, 0);
    gimbalZ.add(node3);

    root.add(gimbalZ);

    matsRef.current = {
      wire: wireMat,
      ringPrimary,
      ringSecondary,
      core: coreMat,
      dot: dotMat,
    };

    const resize = () => {
      const w = Math.max(host.clientWidth, 1);
      const h = Math.max(host.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.tx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
      pointer.ty = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    };
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", () => {
      pointer.tx = 0;
      pointer.ty = 0;
    });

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

      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 5);
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 5);

      const sp = scrollProgressRef.current;

      root.rotation.y = elapsed * 0.16 + sp * 2.4 + pointer.x * 0.45;
      root.rotation.x = 0.24 + pointer.y * 0.28 + Math.sin(sp * Math.PI) * 0.25;

      coreMesh.rotation.y = -elapsed * 0.28;
      coreWire.rotation.y = -elapsed * 0.28;
      coreWire.rotation.x = elapsed * 0.12;

      gimbalX.rotation.z = elapsed * 0.42 + sp * 3.1;
      gimbalX.rotation.x = 0.48 + Math.sin(elapsed * 0.5) * 0.12;

      gimbalY.rotation.y = -elapsed * 0.34 - sp * 2.2;
      gimbalY.rotation.z = -0.35;

      gimbalZ.rotation.x = elapsed * 0.24 + sp * 1.8;
      gimbalZ.rotation.y = 0.55;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      host.removeEventListener("pointermove", onMove);
      ro.disconnect();
      matsRef.current = null;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  return <div ref={hostRef} className="hg-cad-canvas" aria-hidden="true" />;
}
