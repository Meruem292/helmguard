import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useTheme } from "@helmguard/ui";

export interface CharacterChapterMeta {
  index: number;
  code: string;
  label: string;
  telemetry: string;
  statusTone: "neutral" | "success" | "danger";
}

export const CHARACTER_CHAPTERS: CharacterChapterMeta[] = [
  {
    index: 0,
    code: "01",
    label: "Smart Helmet Ready",
    telemetry: "ESP32 · Buckle Idle · 98% Battery",
    statusTone: "neutral",
  },
  {
    index: 1,
    code: "02",
    label: "Buckle Attendance",
    telemetry: "Chin Strap Locked · TIME_IN Recorded",
    statusTone: "success",
  },
  {
    index: 2,
    code: "03",
    label: "GPS Geofence Orbit",
    telemetry: "14.5517° N, 121.0496° E · Inside Lot",
    statusTone: "success",
  },
  {
    index: 3,
    code: "04",
    label: "MPU6050 Fall Alert",
    telemetry: "4.12G Impact · Fall-Only SIM800L SMS",
    statusTone: "danger",
  },
  {
    index: 4,
    code: "05",
    label: "Site-Scoped Access",
    telemetry: "Claims Locked · site-alpha Verified",
    statusTone: "neutral",
  },
];

interface KeyframePose {
  rotY: number;
  tiltZ: number;
  tiltX: number;
  posY: number;
  headY: number;
  headX: number;
  rightArmZ: number;
  rightArmX: number;
  leftArmZ: number;
  leftArmX: number;
  camY: number;
  camZ: number;
  geofenceScale: number;
  sosStrength: number;
  buckleActive: number;
  ledMode: "neutral" | "success" | "info" | "danger";
}

const KEYFRAMES: KeyframePose[] = [
  // 0: Hero welcoming pose (open friendly wave)
  {
    rotY: -0.22,
    tiltZ: 0.0,
    tiltX: 0.0,
    posY: 0.0,
    headY: 0.12,
    headX: -0.05,
    rightArmZ: 2.35,
    rightArmX: 0.18,
    leftArmZ: -0.34,
    leftArmX: 0.06,
    camY: 1.55,
    camZ: 6.45,
    geofenceScale: 0.0,
    sosStrength: 0.0,
    buckleActive: 0.2,
    ledMode: "neutral",
  },
  // 1: Turn to inspect chin-strap buckle & side IMU pod
  {
    rotY: 0.72,
    tiltZ: 0.02,
    tiltX: 0.03,
    posY: 0.04,
    headY: -0.2,
    headX: 0.04,
    rightArmZ: 0.65,
    rightArmX: -0.45,
    leftArmZ: -0.42,
    leftArmX: 0.1,
    camY: 1.7,
    camZ: 5.75,
    geofenceScale: 0.0,
    sosStrength: 0.0,
    buckleActive: 1.0,
    ledMode: "success",
  },
  // 2: Elevated 360° GPS geofence survey
  {
    rotY: 2.1,
    tiltZ: 0.0,
    tiltX: 0.02,
    posY: 0.1,
    headY: 0.16,
    headX: -0.06,
    rightArmZ: 0.36,
    rightArmX: 0.12,
    leftArmZ: -0.36,
    leftArmX: -0.12,
    camY: 2.65,
    camZ: 7.25,
    geofenceScale: 1.0,
    sosStrength: 0.0,
    buckleActive: 0.9,
    ledMode: "info",
  },
  // 3: MPU6050 impact tilt test + SOS wave rings
  {
    rotY: -0.38,
    tiltZ: -0.28,
    tiltX: 0.08,
    posY: -0.06,
    headY: 0.1,
    headX: 0.08,
    rightArmZ: 1.48,
    rightArmX: -0.18,
    leftArmZ: -1.48,
    leftArmX: 0.18,
    camY: 1.65,
    camZ: 6.35,
    geofenceScale: 0.0,
    sosStrength: 1.0,
    buckleActive: 1.0,
    ledMode: "danger",
  },
  // 4: Upright recovery & friendly salute for launch CTA
  {
    rotY: 0.02,
    tiltZ: 0.0,
    tiltX: 0.0,
    posY: 0.02,
    headY: 0.0,
    headX: -0.04,
    rightArmZ: 2.48,
    rightArmX: 0.22,
    leftArmZ: -0.32,
    leftArmX: 0.05,
    camY: 1.55,
    camZ: 6.35,
    geofenceScale: 0.0,
    sosStrength: 0.0,
    buckleActive: 1.0,
    ledMode: "success",
  },
];

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function samplePose(progress: number): KeyframePose {
  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * (KEYFRAMES.length - 1);
  const idx = Math.min(KEYFRAMES.length - 2, Math.floor(scaled));
  const localT = smoothstep(scaled - idx);
  const a = KEYFRAMES[idx];
  const b = KEYFRAMES[idx + 1];

  return {
    rotY: lerpNum(a.rotY, b.rotY, localT),
    tiltZ: lerpNum(a.tiltZ, b.tiltZ, localT),
    tiltX: lerpNum(a.tiltX, b.tiltX, localT),
    posY: lerpNum(a.posY, b.posY, localT),
    headY: lerpNum(a.headY, b.headY, localT),
    headX: lerpNum(a.headX, b.headX, localT),
    rightArmZ: lerpNum(a.rightArmZ, b.rightArmZ, localT),
    rightArmX: lerpNum(a.rightArmX, b.rightArmX, localT),
    leftArmZ: lerpNum(a.leftArmZ, b.leftArmZ, localT),
    leftArmX: lerpNum(a.leftArmX, b.leftArmX, localT),
    camY: lerpNum(a.camY, b.camY, localT),
    camZ: lerpNum(a.camZ, b.camZ, localT),
    geofenceScale: lerpNum(a.geofenceScale, b.geofenceScale, localT),
    sosStrength: lerpNum(a.sosStrength, b.sosStrength, localT),
    buckleActive: lerpNum(a.buckleActive, b.buckleActive, localT),
    ledMode: localT < 0.5 ? a.ledMode : b.ledMode,
  };
}

interface CharacterRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  headPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  tailPivot: THREE.Group;
  geofenceGroup: THREE.Group;
  sosRings: THREE.Mesh[];
  ledMat: THREE.MeshStandardMaterial;
  buckleLedMat: THREE.MeshStandardMaterial;
  gpsBeaconMat: THREE.MeshStandardMaterial;
  plinthMat: THREE.MeshStandardMaterial;
  plinthRingMat: THREE.MeshStandardMaterial;
  geofenceMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
}

function createClayCharacterRig(isDark: boolean): CharacterRig {
  const root = new THREE.Group();

  // Soft studio clay materials
  const furClay = new THREE.MeshStandardMaterial({
    color: 0xa67c5c,
    roughness: 0.78,
    metalness: 0.02,
  });
  const muzzleClay = new THREE.MeshStandardMaterial({
    color: 0xeae4dc,
    roughness: 0.8,
    metalness: 0.01,
  });
  const darkClay = new THREE.MeshStandardMaterial({
    color: 0x26272c,
    roughness: 0.65,
    metalness: 0.06,
  });
  const vestClay = new THREE.MeshStandardMaterial({
    color: 0x35373e,
    roughness: 0.68,
    metalness: 0.05,
  });
  const reflectiveStripe = new THREE.MeshStandardMaterial({
    color: 0xf4f4f6,
    roughness: 0.35,
    metalness: 0.15,
    emissive: 0x222226,
    emissiveIntensity: 0.18,
  });
  const helmetOrange = new THREE.MeshPhysicalMaterial({
    color: 0xfb6f0b,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.28,
    clearcoatRoughness: 0.35,
  });
  const eyeGloss = new THREE.MeshStandardMaterial({
    color: 0x121215,
    roughness: 0.12,
    metalness: 0.1,
  });
  const whiteClay = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.0,
  });
  const cheekClay = new THREE.MeshStandardMaterial({
    color: 0xd99b88,
    roughness: 0.85,
  });
  const tailClay = new THREE.MeshStandardMaterial({
    color: 0x5c473c,
    roughness: 0.82,
  });

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const buckleLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });
  const gpsBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    emissive: 0xffffff,
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });

  // Monochromatic sculpted clay pedestal
  const plinthMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x232329 : 0xe9e9ec,
    roughness: 0.72,
    metalness: 0.02,
  });
  const plinthRingMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x34343d : 0xd4d4d9,
    roughness: 0.65,
    metalness: 0.04,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.54, 0.26, 48), plinthMat);
  plinth.position.y = -1.35;
  plinth.receiveShadow = true;
  root.add(plinth);

  const plinthTrim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.045, 16, 64), plinthRingMat);
  plinthTrim.rotation.x = Math.PI / 2;
  plinthTrim.position.y = -1.23;
  root.add(plinthTrim);

  // Soft radial contact shadow under boots
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: isDark ? 0.34 : 0.14,
  });
  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 36), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -1.215;
  root.add(contactShadow);

  // Geofence Orbit Ring Group (Chapter 3)
  const geofenceGroup = new THREE.Group();
  geofenceGroup.position.y = -1.16;
  const geofenceMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xa1a1aa : 0x52525b,
    emissive: 0xfb6f0b,
    emissiveIntensity: 0.28,
    roughness: 0.45,
  });
  const outerGeoRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.032, 14, 72), geofenceMat);
  outerGeoRing.rotation.x = Math.PI / 2;
  geofenceGroup.add(outerGeoRing);

  const pylonGeo = new THREE.CapsuleGeometry(0.055, 0.2, 8, 12);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const pylon = new THREE.Mesh(pylonGeo, i % 3 === 0 ? helmetOrange : plinthRingMat);
    pylon.position.set(Math.cos(angle) * 1.92, 0.12, Math.sin(angle) * 1.92);
    geofenceGroup.add(pylon);
  }
  geofenceGroup.scale.setScalar(0.001);
  root.add(geofenceGroup);

  // SOS Emergency Wave Rings (Chapter 4)
  const sosRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.74, 48), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.2;
    root.add(ring);
    sosRings.push(ring);
  }

  // Articulated Character Pivot (for fall-detection lean & bounce)
  const bodyTilt = new THREE.Group();
  bodyTilt.position.y = -1.2;
  root.add(bodyTilt);

  // Boots & Legs
  const bootGeo = new THREE.CapsuleGeometry(0.22, 0.16, 12, 16);
  const legGeo = new THREE.CapsuleGeometry(0.16, 0.24, 10, 14);
  for (const side of [-1, 1]) {
    const boot = new THREE.Mesh(bootGeo, darkClay);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(side * 0.34, 0.18, 0.08);
    boot.scale.set(1, 1.12, 0.85);
    bodyTilt.add(boot);

    const leg = new THREE.Mesh(legGeo, furClay);
    leg.position.set(side * 0.32, 0.42, 0);
    bodyTilt.add(leg);
  }

  // Plump Clay Torso + Monochromatic Safety Vest
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.52, 18, 28), vestClay);
  torso.position.set(0, 1.06, 0);
  torso.scale.set(1.04, 1.0, 0.94);
  bodyTilt.add(torso);

  // Two crisp horizontal reflective vest bands
  for (const bandY of [0.84, 1.12]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.575, 0.038, 12, 40), reflectiveStripe);
    band.rotation.x = Math.PI / 2;
    band.scale.set(1.03, 0.93, 1);
    band.position.y = bandY;
    bodyTilt.add(band);
  }

  // Vertical vest shoulder straps + chest ID badge
  for (const sx of [-0.26, 0.26]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.16), reflectiveStripe);
    strap.position.set(sx, 1.32, 0.44);
    strap.rotation.x = -0.24;
    bodyTilt.add(strap);
  }
  const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.06), whiteClay);
  chestBadge.position.set(0.24, 1.24, 0.52);
  chestBadge.rotation.y = 0.25;
  bodyTilt.add(chestBadge);

  // Sculpted Beaver Paddle Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.72, -0.46);
  const tailMesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), tailClay);
  tailMesh.scale.set(0.75, 0.22, 1.45);
  tailMesh.position.set(0, -0.08, -0.34);
  tailMesh.rotation.x = 0.28;
  tailPivot.add(tailMesh);
  bodyTilt.add(tailPivot);

  // Articulated Arms & Safety Gloves
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.64, 1.34, 0.02);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 12, 16), furClay);
    upper.position.set(0, -0.24, 0);
    pivot.add(upper);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), darkClay);
    glove.position.set(0, -0.5, 0.03);
    glove.scale.set(1, 0.92, 1.08);
    pivot.add(glove);

    return pivot;
  };

  const rightArmPivot = makeArm(1);
  const leftArmPivot = makeArm(-1);
  bodyTilt.add(rightArmPivot);
  bodyTilt.add(leftArmPivot);

  // Expressive Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.72, 0);
  bodyTilt.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.64, 32, 26), furClay);
  head.position.y = 0.36;
  head.scale.set(1.06, 0.96, 0.98);
  headPivot.add(head);

  // Cute round ears peeking beneath hard hat rim
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), furClay);
    ear.position.set(side * 0.58, 0.56, -0.05);
    ear.scale.set(0.85, 1, 0.65);
    headPivot.add(ear);
  }

  // Plump cream beaver muzzle
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), muzzleClay);
  muzzle.position.set(0, 0.22, 0.52);
  muzzle.scale.set(1.22, 0.78, 0.72);
  headPivot.add(muzzle);

  // Shiny dark nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 14), darkClay);
  nose.position.set(0, 0.32, 0.7);
  nose.scale.set(1.25, 0.82, 0.78);
  headPivot.add(nose);

  // Two adorable sculpted buck teeth
  for (const tx of [-0.055, 0.055]) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.045), whiteClay);
    tooth.position.set(tx, 0.09, 0.68);
    tooth.rotation.x = 0.1;
    headPivot.add(tooth);
  }

  // Glossy eyes with crisp white catchlights + rosy clay cheeks
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 16), eyeGloss);
    eye.position.set(side * 0.24, 0.41, 0.56);
    headPivot.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), whiteClay);
    glint.position.set(side * 0.24 + 0.03, 0.445, 0.635);
    headPivot.add(glint);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), cheekClay);
    cheek.position.set(side * 0.42, 0.24, 0.46);
    cheek.scale.set(1.1, 0.7, 0.45);
    headPivot.add(cheek);
  }

  // ========================================================
  // HERO SMART HELMET (Safety-Orange Clay + IoT Hardware)
  // ========================================================
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.63, -0.02);
  helmetGroup.rotation.x = -0.12;
  headPivot.add(helmetGroup);

  // Main helmet dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.71, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetOrange
  );
  dome.scale.set(1.04, 0.92, 1.05);
  helmetGroup.add(dome);

  // Raised hard-hat structural crown ridge
  const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.56, 10, 16), helmetOrange);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 0.58, 0.02);
  ridge.scale.set(1.05, 0.95, 0.85);
  helmetGroup.add(ridge);

  // Sculpted front hard-hat brim
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.78, 0.08, 36), helmetOrange);
  brim.position.set(0, -0.02, 0.06);
  brim.scale.set(1.03, 1, 1.16);
  helmetGroup.add(brim);

  // Front LED status visor pod
  const visorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.14), darkClay);
  visorHousing.position.set(0, 0.18, 0.71);
  visorHousing.rotation.x = -0.18;
  helmetGroup.add(visorHousing);

  const ledLens = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.16, 8, 12), ledMat);
  ledLens.rotation.z = Math.PI / 2;
  ledLens.position.set(0, 0.18, 0.78);
  helmetGroup.add(ledLens);

  // Crown GPS Receiver Dome
  const gpsDome = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.09, 24), darkClay);
  gpsDome.position.set(0, 0.67, -0.08);
  helmetGroup.add(gpsDome);

  const gpsBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), gpsBeaconMat);
  gpsBeacon.position.set(0, 0.73, -0.08);
  helmetGroup.add(gpsBeacon);

  // Side MPU6050 IMU Sensor Pod (left cheek / temple side)
  const imuPod = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.34), darkClay);
  imuPod.position.set(-0.72, 0.12, 0.02);
  imuPod.rotation.z = 0.14;
  helmetGroup.add(imuPod);

  const imuAccent = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.22), whiteClay);
  imuAccent.position.set(-0.78, 0.12, 0.02);
  helmetGroup.add(imuAccent);

  // Articulated Chin-Strap & Smart Buckle Clasp
  const chinStrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.038, 10, 32, Math.PI),
    darkClay
  );
  chinStrap.rotation.z = Math.PI;
  chinStrap.rotation.x = 0.34;
  chinStrap.position.set(0, -0.02, 0.16);
  helmetGroup.add(chinStrap);

  const buckleBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.12), darkClay);
  buckleBody.position.set(0, -0.54, 0.34);
  helmetGroup.add(buckleBody);

  const buckleLed = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), buckleLedMat);
  buckleLed.position.set(0, -0.54, 0.41);
  helmetGroup.add(buckleLed);

  return {
    root,
    bodyTilt,
    headPivot,
    rightArmPivot,
    leftArmPivot,
    tailPivot,
    geofenceGroup,
    sosRings,
    ledMat,
    buckleLedMat,
    gpsBeaconMat,
    plinthMat,
    plinthRingMat,
    geofenceMat,
    shadowMat,
  };
}

export function ScrollCharacter3D({
  progressRef,
  activeChapter,
  onSelectChapter,
}: {
  progressRef: React.MutableRefObject<number>;
  activeChapter: number;
  onSelectChapter?: (index: number) => void;
}) {
  const { resolved } = useTheme();
  const isDark = resolved === "dark";

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const rigRef = useRef<CharacterRig | null>(null);
  const dragOffsetRef = useRef({ rotY: 0, targetRotY: 0, dragging: false, lastX: 0 });
  const pointerTiltRef = useRef({ x: 0, y: 0 });

  // Live theme sync without rebuilding WebGL context
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    rig.plinthMat.color.setHex(isDark ? 0x232329 : 0xe9e9ec);
    rig.plinthRingMat.color.setHex(isDark ? 0x34343d : 0xd4d4d9);
    rig.geofenceMat.color.setHex(isDark ? 0xa1a1aa : 0x52525b);
    rig.shadowMat.opacity = isDark ? 0.34 : 0.14;
  }, [isDark]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "pan-y";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 1.55, 5.55);
    camera.lookAt(0, 0.12, 0);

    // Soft monochromatic 3-point claymation studio lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x71717a, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.75);
    keyLight.position.set(3.8, 5.6, 4.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe4e4e7, 0.8);
    fillLight.position.set(-4.2, 2.2, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.95);
    rimLight.position.set(0.5, 4.0, -4.5);
    scene.add(rimLight);

    const rig = createClayCharacterRig(isDarkRef.current);
    rigRef.current = rig;
    scene.add(rig.root);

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

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let smoothedProgress = progressRef.current;
    let clockTime = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const LED_COLORS: Record<KeyframePose["ledMode"], number> = {
      neutral: 0xf59e0b,
      success: 0x22c55e,
      info: 0x38bdf8,
      danger: 0xef4444,
    };

    const renderFrame = (ts: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const reduced = reducedMotionQuery.matches;
      const isStatic = pausedRef.current || reduced;

      if (!isStatic) {
        clockTime += dt;
      }

      // Smooth damped tracking of scroll progress (instant snap when reduced motion)
      const targetProgress = progressRef.current;
      smoothedProgress = reduced
        ? targetProgress
        : smoothedProgress + (targetProgress - smoothedProgress) * Math.min(1, dt * 8.5);

      // Smooth pointer drag rotation
      dragOffsetRef.current.rotY +=
        (dragOffsetRef.current.targetRotY - dragOffsetRef.current.rotY) * Math.min(1, dt * 10);

      const pose = samplePose(smoothedProgress);

      const idleBob = isStatic ? 0 : Math.sin(clockTime * 2.1) * 0.045;
      const idleWave =
        isStatic || (smoothedProgress > 0.16 && smoothedProgress < 0.84)
          ? 0
          : Math.sin(clockTime * 5.2) * 0.16;
      const tailWag = isStatic ? 0 : Math.sin(clockTime * 4.4) * 0.18;

      rig.root.rotation.y =
        pose.rotY + dragOffsetRef.current.rotY + (isStatic ? 0 : pointerTiltRef.current.x * 0.18);
      rig.root.position.y = pose.posY + idleBob;

      rig.bodyTilt.rotation.z = pose.tiltZ;
      rig.bodyTilt.rotation.x = pose.tiltX + (isStatic ? 0 : pointerTiltRef.current.y * 0.08);

      rig.headPivot.rotation.y = pose.headY;
      rig.headPivot.rotation.x = pose.headX + (isStatic ? 0 : Math.sin(clockTime * 1.6) * 0.03);

      rig.rightArmPivot.rotation.z = pose.rightArmZ + idleWave;
      rig.rightArmPivot.rotation.x = pose.rightArmX;
      rig.leftArmPivot.rotation.z = pose.leftArmZ;
      rig.leftArmPivot.rotation.x = pose.leftArmX;
      rig.tailPivot.rotation.y = tailWag;

      // Geofence ring scale & calm rotation
      const gf = Math.max(0.001, pose.geofenceScale);
      rig.geofenceGroup.scale.set(gf, gf, gf);
      rig.geofenceGroup.visible = pose.geofenceScale > 0.02;
      if (!isStatic && rig.geofenceGroup.visible) {
        rig.geofenceGroup.rotation.y += dt * 0.45;
      }

      // Helmet LED & buckle indicator updates (kept well below 3Hz flash threshold)
      rig.ledMat.emissive.setHex(LED_COLORS[pose.ledMode]);
      const ledPulse =
        pose.ledMode === "danger" && !isStatic
          ? 1.4 + Math.sin(clockTime * 4.5) * 0.55
          : 1.25;
      rig.ledMat.emissiveIntensity = ledPulse;

      rig.buckleLedMat.emissiveIntensity = 0.25 + pose.buckleActive * 1.45;
      rig.gpsBeaconMat.emissiveIntensity =
        0.25 + pose.geofenceScale * (isStatic ? 1.1 : 1.0 + Math.sin(clockTime * 3.0) * 0.4);

      // SOS Concentric Wave Rings (Chapter 4)
      rig.sosRings.forEach((ring, i) => {
        const mat = ring.material as THREE.MeshBasicMaterial;
        if (pose.sosStrength <= 0.05) {
          mat.opacity = 0;
          ring.visible = false;
          return;
        }
        ring.visible = true;
        const phase = isStatic ? (i + 1) / 3.4 : (clockTime * 0.55 + i / 3) % 1;
        const scale = 0.75 + phase * 2.15;
        ring.scale.set(scale, scale, 1);
        ring.position.y = -0.3 + phase * 1.15;
        mat.opacity = (1 - phase) * 0.55 * pose.sosStrength;
      });

      // Smooth camera tracking
      camera.position.y = pose.camY;
      camera.position.z = pose.camZ;
      camera.lookAt(0, 0.24, 0);

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      rigRef.current = null;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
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
  }, [progressRef]);

  const chapter = CHARACTER_CHAPTERS[activeChapter] ?? CHARACTER_CHAPTERS[0];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragOffsetRef.current.dragging = true;
    dragOffsetRef.current.lastX = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerTiltRef.current = {
      x: ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2,
      y: ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2,
    };
    if (dragOffsetRef.current.dragging) {
      const dx = e.clientX - dragOffsetRef.current.lastX;
      dragOffsetRef.current.lastX = e.clientX;
      dragOffsetRef.current.targetRotY += dx * 0.012;
    }
  };

  const handlePointerUp = () => {
    dragOffsetRef.current.dragging = false;
  };

  const handleResetView = () => {
    dragOffsetRef.current.targetRotY = 0;
  };

  const dotColor =
    chapter.statusTone === "danger"
      ? "var(--hg-danger)"
      : chapter.statusTone === "success"
        ? "var(--hg-success)"
        : "var(--hg-text-muted)";

  return (
    <div
      className="hg-clay-stage"
      data-testid="landing-3d-stage"
      aria-label="Interactive 3D Helmguard Claymation Safety Character"
    >
      {/* Top HUD bar inside 3D studio stage */}
      <div className="hg-clay-stage-hud">
        <div className="hg-clay-stage-pill">
          <span className="hg-dot" style={{ background: dotColor }} aria-hidden="true" />
          <span className="hg-tabular" style={{ fontWeight: 800 }}>
            {chapter.code}
          </span>
          <span>{chapter.label}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
          <button
            type="button"
            className="hg-stage-ctrl-btn"
            onClick={handleResetView}
            title="Reset 3D angle"
          >
            Reset
          </button>
          <button
            type="button"
            className="hg-stage-ctrl-btn"
            data-testid="toggle-3d-motion"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? "Play Motion" : "Pause Motion"}
          </button>
        </div>
      </div>

      {/* 3D WebGL Viewport (or Graceful Clay Fallback) */}
      <div
        ref={mountRef}
        className="hg-clay-stage-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          dragOffsetRef.current.dragging = false;
          pointerTiltRef.current = { x: 0, y: 0 };
        }}
      >
        {webglUnavailable && (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "grid",
              placeItems: "center",
              padding: "1.5rem",
            }}
          >
            <img
              src="/helmguard-beaver.png"
              alt="Helmguard Safety Guardian"
              style={{
                width: "min(62%, 15rem)",
                aspectRatio: "1",
                objectFit: "cover",
                borderRadius: "28%",
                border: "2px solid var(--hg-border-strong)",
                boxShadow: "var(--hg-shadow)",
              }}
            />
          </div>
        )}
      </div>

      {/* Bottom Telemetry Strip + Interactive Chapter Dots */}
      <div className="hg-clay-stage-footer">
        <span className="hg-clay-stage-telemetry">{chapter.telemetry}</span>

        <div className="hg-clay-stage-dots" role="tablist" aria-label="Scroll character chapters">
          {CHARACTER_CHAPTERS.map((ch) => {
            const active = ch.index === activeChapter;
            return (
              <button
                key={ch.code}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Jump to chapter ${ch.code}: ${ch.label}`}
                className="hg-stage-dot-btn"
                data-active={active ? "true" : "false"}
                onClick={() => onSelectChapter?.(ch.index)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
