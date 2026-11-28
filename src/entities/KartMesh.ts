import * as THREE from 'three';
import { RacerConfig } from '../data/racers';

export interface KartVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bulletBillGroup: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheels: THREE.Mesh[];
  driverGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  combOver?: THREE.Mesh;
  ponytail?: THREE.Mesh;
  sparkLeft: THREE.Mesh;
  sparkRight: THREE.Mesh;
  flameLeft: THREE.Group;
  flameRight: THREE.Group;
  starMaterials: (THREE.MeshStandardMaterial | THREE.MeshPhongMaterial)[];
  baseColors: Map<THREE.MeshStandardMaterial | THREE.MeshPhongMaterial, THREE.Color>;
  updateAnimation: (params: {
    dt: number;
    time: number;
    speed: number;
    steer: number;
    driftDir: number;
    driftTier: number;
    isBoosting: boolean;
    isGrounded: boolean;
    starTimer: number;
    shrinkTimer: number;
    spinoutTimer: number;
    squishTimer: number;
    bulletTimer: number;
    trickTimer: number;
    slopePitch: number;
    hitFlash: number;
  }) => void;
}

// ==================== SHARED REALISTIC PROCEDURAL TEXTURES ====================

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  sharedShadowTex = new THREE.CanvasTexture(c);
  return sharedShadowTex;
}

let sharedTireTex: THREE.CanvasTexture | null = null;
function getTireTreadTexture(): THREE.CanvasTexture {
  if (sharedTireTex) return sharedTireTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, 256, 128);
  // Realistic chevron rubber tread blocks & center rain channels
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 44, 256, 8);
  ctx.fillRect(0, 76, 256, 8);
  ctx.strokeStyle = '#0d0f13';
  ctx.lineWidth = 6;
  for (let x = 0; x < 256; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x + 12, 44);
    ctx.moveTo(x + 12, 84);
    ctx.lineTo(x, 122);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 400; i++) {
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
  }
  sharedTireTex = new THREE.CanvasTexture(c);
  sharedTireTex.wrapS = THREE.RepeatWrapping;
  sharedTireTex.wrapT = THREE.RepeatWrapping;
  sharedTireTex.repeat.set(3, 1);
  sharedTireTex.colorSpace = THREE.SRGBColorSpace;
  return sharedTireTex;
}

let sharedWheelSideTex: THREE.CanvasTexture | null = null;
function getAlloyWheelSideTexture(): THREE.CanvasTexture {
  if (sharedWheelSideTex) return sharedWheelSideTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Rubber tire sidewall with subtle tread shoulder
  ctx.fillStyle = '#181b20';
  ctx.fillRect(0, 0, 256, 256);
  const swGrad = ctx.createRadialGradient(cx, cy, 78, cx, cy, 128);
  swGrad.addColorStop(0, '#111318');
  swGrad.addColorStop(0.35, '#262b33');
  swGrad.addColorStop(0.85, '#191c22');
  swGrad.addColorStop(1, '#0e1014');
  ctx.fillStyle = swGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 128, 0, Math.PI * 2);
  ctx.fill();

  // Outer machined alloy rim lip
  const rimGrad = ctx.createRadialGradient(cx, cy, 56, cx, cy, 84);
  rimGrad.addColorStop(0, '#334155');
  rimGrad.addColorStop(0.7, '#cbd5e1');
  rimGrad.addColorStop(0.88, '#f8fafc');
  rimGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.fill();

  // Dark inner barrel + drilled metallic brake rotor
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx, cy, 69, 0, Math.PI * 2);
  ctx.fill();

  const rotorGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 58);
  rotorGrad.addColorStop(0, '#475569');
  rotorGrad.addColorStop(0.55, '#94a3b8');
  rotorGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = rotorGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();

  // Red performance brake caliper
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, 58, -0.55, 0.55);
  ctx.arc(cx, cy, 38, 0.55, -0.55, true);
  ctx.closePath();
  ctx.fill();

  // 5 sculpted concave brushed-alloy racing spokes
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i / 5) * Math.PI * 2);
    const spGrad = ctx.createLinearGradient(-12, 0, 12, 0);
    spGrad.addColorStop(0, '#94a3b8');
    spGrad.addColorStop(0.45, '#f8fafc');
    spGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = spGrad;
    ctx.beginPath();
    ctx.moveTo(-10, 18);
    ctx.lineTo(-14, 72);
    ctx.lineTo(14, 72);
    ctx.lineTo(10, 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Center racing hub + 5 chrome lug nuts
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.31;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  sharedWheelSideTex = new THREE.CanvasTexture(c);
  sharedWheelSideTex.colorSpace = THREE.SRGBColorSpace;
  return sharedWheelSideTex;
}

let sharedFabricTex: THREE.CanvasTexture | null = null;
function getFabricTexture(): THREE.CanvasTexture {
  if (sharedFabricTex) return sharedFabricTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1);
  for (let x = 0; x < 128; x += 4) ctx.fillRect(x, 0, 1, 128);
  sharedFabricTex = new THREE.CanvasTexture(c);
  sharedFabricTex.wrapS = THREE.RepeatWrapping;
  sharedFabricTex.wrapT = THREE.RepeatWrapping;
  sharedFabricTex.repeat.set(3, 3);
  sharedFabricTex.colorSpace = THREE.SRGBColorSpace;
  return sharedFabricTex;
}

let sharedHairTex: THREE.CanvasTexture | null = null;
function getHairStrandTexture(): THREE.CanvasTexture {
  if (sharedHairTex) return sharedHairTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 64; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i * 2, 0);
    ctx.bezierCurveTo(i * 2 + 6, 42, i * 2 - 6, 84, i * 2, 128);
    ctx.stroke();
  }
  sharedHairTex = new THREE.CanvasTexture(c);
  sharedHairTex.wrapS = THREE.RepeatWrapping;
  sharedHairTex.wrapT = THREE.RepeatWrapping;
  sharedHairTex.repeat.set(2, 2);
  sharedHairTex.colorSpace = THREE.SRGBColorSpace;
  return sharedHairTex;
}

let sharedEngineTex: THREE.CanvasTexture | null = null;
function getEngineBlockTexture(): THREE.CanvasTexture {
  if (sharedEngineTex) return sharedEngineTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 128, 128);
  // Cooling fins
  for (let y = 8; y < 120; y += 10) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(6, y, 116, 4);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(6, y + 4, 116, 3);
  }
  sharedEngineTex = new THREE.CanvasTexture(c);
  sharedEngineTex.colorSpace = THREE.SRGBColorSpace;
  return sharedEngineTex;
}

function createHoodDecalTexture(racer: RacerConfig, racerNum: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = `#${racer.kartHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = `#${racer.accentHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(92, 0, 24, 256);
  ctx.fillRect(140, 0, 24, 256);

  // Subtle hood panel crease lines
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.beginPath();
  ctx.arc(128, 132, 60, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 74px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(racerNum), 128, 136);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLicensePlateTexture(racerNum: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 128, 14);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 60);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`MK-0${racerNum}`, 64, 41);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sleek, unobtrusive Mario Kart 8 Online-style compact horizontal rival tag
function createPortraitBadgeSprite(racer: RacerConfig): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 220;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawBadge = (img?: HTMLImageElement) => {
    ctx.clearRect(0, 0, 220, 72);
    // Sleek dark translucent pill
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(8, 12, 204, 48, 24);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = racer.color;
    ctx.stroke();

    // Mini circular avatar on left
    ctx.save();
    ctx.beginPath();
    ctx.arc(36, 36, 22, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, 14, 14, 44, 44);
    } else {
      ctx.fillStyle = racer.color;
      ctx.fillRect(14, 14, 44, 44);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(36, 36, 22, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Crisp driver name
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(racer.name, 68, 37, 134);
    tex.needsUpdate = true;
  };

  drawBadge();
  const img = new Image();
  img.onload = () => drawBadge(img);
  img.src = racer.portrait;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.77, 1);
  sprite.position.set(0, 3.65, -0.1);
  return sprite;
}

let cachedChassisGeo: THREE.ExtrudeGeometry | null = null;
function buildSculptedChassisGeo(): THREE.ExtrudeGeometry {
  if (cachedChassisGeo) return cachedChassisGeo;
  const shape = new THREE.Shape();
  shape.moveTo(-1.42, 0.28);
  shape.lineTo(1.38, 0.25);
  shape.quadraticCurveTo(2.02, 0.30, 2.04, 0.56);
  shape.quadraticCurveTo(1.88, 0.88, 0.96, 0.94);
  shape.lineTo(0.45, 0.88);
  shape.lineTo(0.32, 0.54);
  shape.lineTo(-0.70, 0.54);
  shape.lineTo(-0.84, 0.96);
  shape.quadraticCurveTo(-1.35, 0.94, -1.52, 0.62);
  shape.lineTo(-1.42, 0.28);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.52,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.76);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedChassisGeo = geo;
  return geo;
}

let cachedSidePodGeo: THREE.ExtrudeGeometry | null = null;
function buildSidePodGeo(): THREE.ExtrudeGeometry {
  if (cachedSidePodGeo) return cachedSidePodGeo;
  const shape = new THREE.Shape();
  shape.moveTo(-0.92, 0.0);
  shape.lineTo(0.85, 0.0);
  shape.quadraticCurveTo(1.08, 0.06, 1.02, 0.26);
  shape.quadraticCurveTo(0.68, 0.40, -0.82, 0.38);
  shape.quadraticCurveTo(-1.05, 0.30, -0.92, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.17);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedSidePodGeo = geo;
  return geo;
}

function buildBoostFlameGroup(): THREE.Group {
  const g = new THREE.Group();
  const outerGeo = new THREE.ConeGeometry(0.28, 1.85, 10);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.z = -0.62;

  const innerGeo = new THREE.ConeGeometry(0.16, 1.15, 8);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.z = -0.28;

  g.add(outer, inner);
  g.visible = false;
  return g;
}

export function buildKartMesh(
  racer: RacerConfig,
  showBadge = true,
  racerNum = 1,
  envMap?: THREE.CubeTexture,
): KartVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  if (showBadge) {
    root.add(createPortraitBadgeSprite(racer));
  }

  // Soft grounded contact shadow underneath kart
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 4.5),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.08, 0.05);
  root.add(contactShadow);

  const starMaterials: (THREE.MeshStandardMaterial | THREE.MeshPhongMaterial)[] = [];
  const baseColors = new Map<THREE.MeshStandardMaterial | THREE.MeshPhongMaterial, THREE.Color>();

  const makePaintMat = (color: number, roughness = 0.16, metalness = 0.32, envIntensity = 1.15) => {
    const c = new THREE.Color(color);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    if (hsl.s > 0.25 && hsl.l > 0.32) {
      c.setHSL(hsl.h, Math.min(1, hsl.s * 1.18), hsl.l * 0.74);
    }
    const m = new THREE.MeshPhongMaterial({
      color: c,
      specular: new THREE.Color(metalness > 0.7 ? 0xffffff : 0xf1f5f9),
      shininess: Math.round(150 - roughness * 135),
      envMap: envMap ?? null,
      reflectivity: envMap ? Math.min(0.42, (0.07 + metalness * 0.32) * envIntensity) : 0,
      combine: THREE.AddOperation,
    });
    starMaterials.push(m);
    baseColors.set(m, c.clone());
    return m;
  };

  const makeMat = (color: number, roughness = 0.55, metalness = 0.12, map?: THREE.Texture) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, map: map ?? null });
    starMaterials.push(m);
    baseColors.set(m, new THREE.Color(color));
    return m;
  };

  const kartMat = makePaintMat(racer.kartHex, 0.15, 0.34, 1.0);
  const accentMat = makePaintMat(racer.accentHex, 0.2, 0.28, 0.9);
  const darkMetalMat = makePaintMat(0x1f2937, 0.35, 0.65, 0.65);
  const chromeMat = makePaintMat(0xf8fafc, 0.08, 0.95, 1.15);
  const heatTipMat = makePaintMat(0x60a5fa, 0.14, 0.9, 1.05);
  const seatMat = makeMat(0x14181f, 0.82, 0.05, getFabricTexture());
  const engineMat = makeMat(0x94a3b8, 0.38, 0.72, getEngineBlockTexture());

  // ==================== REALISTIC MARIO KART 8 STANDARD CHASSIS ====================
  const chassisMesh = new THREE.Mesh(buildSculptedChassisGeo(), kartMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // Hood racing number & stripes plate
  const hoodDecalMat = new THREE.MeshPhongMaterial({
    map: createHoodDecalTexture(racer, racerNum),
    specular: 0xe2e8f0,
    shininess: 110,
    envMap: envMap ?? null,
    reflectivity: 0.14,
    combine: THREE.AddOperation,
  });
  const hoodPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.08), hoodDecalMat);
  hoodPlate.rotation.x = -Math.PI / 2 + 0.12;
  hoodPlate.position.set(0, 0.99, 1.28);
  bodyGroup.add(hoodPlate);

  // Tubular chrome wrap-around front bumper
  const bumperTube = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.12, 10, 20, Math.PI), chromeMat);
  bumperTube.rotation.x = Math.PI / 2;
  bumperTube.position.set(0, 0.34, 1.48);
  bumperTube.scale.set(1.16, 0.84, 1);
  bodyGroup.add(bumperTube);

  // Sculpted side pods with air-intake vents
  const podGeo = buildSidePodGeo();
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(podGeo, accentMat);
    pod.position.set(s * 0.96, 0.30, -0.05);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.08), darkMetalMat);
    vent.position.set(s * 0.98, 0.48, 0.88);
    bodyGroup.add(pod, vent);
  }

  // ==================== EXPOSED REAR ENGINE BAY & MECHANICALS ====================
  // Finned twin-cylinder engine block nestled behind seat
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.62), engineMat);
  engineBlock.position.set(0, 0.86, -1.24);
  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.44), accentMat);
  valveCover.position.set(0, 1.18, -1.24);
  const airIntake = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 12), darkMetalMat);
  airIntake.rotation.x = Math.PI / 2;
  airIntake.position.set(0, 1.12, -0.98);
  bodyGroup.add(engineBlock, valveCover, airIntake);

  // Rear black carbon diffuser + aero strake fins + racing license plate!
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.36), darkMetalMat);
  diffuser.position.set(0, 0.32, -1.56);
  for (const fx of [-0.56, -0.22, 0.22, 0.56]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.42), darkMetalMat);
    fin.position.set(fx, 0.28, -1.62);
    bodyGroup.add(fin);
  }
  const plateMat = new THREE.MeshStandardMaterial({
    map: createLicensePlateTexture(racerNum),
    roughness: 0.35,
  });
  const licensePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.30), plateMat);
  licensePlate.rotation.y = Math.PI;
  licensePlate.position.set(0, 0.59, -1.70);
  bodyGroup.add(diffuser, licensePlate);

  // Rear suspension coilover shock absorbers (red springs!) + differential box
  const diffBox = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), darkMetalMat);
  diffBox.position.set(0, 0.48, -1.08);
  bodyGroup.add(diffBox);
  const shockMat = makePaintMat(0xdc2626, 0.25, 0.35, 0.8);
  for (const s of [-1, 1]) {
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.54, 8), shockMat);
    shock.position.set(s * 0.72, 0.66, -1.08);
    shock.rotation.z = s * 0.35;
    bodyGroup.add(shock);
  }

  // Headlights & Sleek Dual-Bar LED Rear Taillights
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.6,
    roughness: 0.1,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1a1a,
    emissive: 0xff2222,
    emissiveIntensity: 1.9,
    roughness: 0.12,
  });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), headLightMat);
    hl.scale.set(1, 0.85, 0.6);
    hl.position.set(s * 0.64, 0.68, 1.9);
    const tlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.10), darkMetalMat);
    tlBezel.position.set(s * 0.60, 0.73, -1.64);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.09, 0.12), tailLightMat);
    tl.position.set(s * 0.60, 0.73, -1.65);
    bodyGroup.add(hl, tlBezel, tl);
  }

  // Stitched Racing Bucket Seat with contoured bolster shoulders
  const seatBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.52, 6, 12), seatMat);
  seatBack.scale.set(1.32, 1.02, 0.42);
  seatBack.position.set(0, 1.12, -0.76);
  seatBack.rotation.x = -0.2;
  bodyGroup.add(seatBack);

  // Sculpted Dual-Plane Aerodynamic Rear Wing Spoiler + Swept Endplates + Swan-Neck Struts
  const strutGeo = new THREE.BoxGeometry(0.09, 0.66, 0.34);
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, darkMetalMat);
    strut.position.set(s * 0.64, 1.18, -1.46);
    strut.rotation.x = -0.22;
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.68), kartMat);
    ep.position.set(s * 1.12, 1.54, -1.56);
    ep.rotation.x = 0.08;
    bodyGroup.add(strut, ep);
  }
  const wingMain = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.09, 0.48), accentMat);
  wingMain.position.set(0, 1.46, -1.52);
  wingMain.rotation.x = 0.14;
  const wingFlap = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.07, 0.24), kartMat);
  wingFlap.position.set(0, 1.60, -1.72);
  wingFlap.rotation.x = 0.34;
  bodyGroup.add(wingMain, wingFlap);

  // Curved Bent-Pipe Chrome Megaphone Twin Exhausts with Heat-Blued Titanium Tips & Hollow Bores!
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x05070c });
  const tipRingGeo = new THREE.TorusGeometry(0.165, 0.036, 8, 14);
  const boreGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.24, 10);
  boreGeo.rotateX(Math.PI / 2 - 0.34);

  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.34, 0.84, -1.24),
      new THREE.Vector3(s * 0.48, 0.88, -1.58),
      new THREE.Vector3(s * 0.52, 1.04, -1.94),
      new THREE.Vector3(s * 0.54, 1.16, -2.18),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.135, 10, false);
    const pipe = new THREE.Mesh(tubeGeo, chromeMat);
    const mufflerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.42, 12), chromeMat);
    mufflerCone.rotation.x = Math.PI / 2 - 0.34;
    mufflerCone.position.set(s * 0.53, 1.10, -2.02);
    const tip = new THREE.Mesh(tipRingGeo, heatTipMat);
    tip.position.set(s * 0.54, 1.17, -2.20);
    tip.rotation.x = -0.34;
    const bore = new THREE.Mesh(boreGeo, boreMat);
    bore.position.set(s * 0.54, 1.16, -2.16);
    bodyGroup.add(pipe, mufflerCone, tip, bore);
  }

  // Dual-layer plasma exhaust flames
  const flameLeft = buildBoostFlameGroup();
  flameLeft.position.set(0.54, 1.17, -2.24);
  const flameRight = buildBoostFlameGroup();
  flameRight.position.set(-0.54, 1.17, -2.24);
  bodyGroup.add(flameLeft, flameRight);

  // Steering column + sports steering wheel
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.72, 10), darkMetalMat);
  col.position.set(0, 1.02, 0.66);
  col.rotation.x = -0.45;
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.056, 10, 20), seatMat);
  sw.position.set(0, 1.32, 0.48);
  sw.rotation.x = -0.45;
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), accentMat);
  swHub.position.set(0, 1.32, 0.48);
  swHub.rotation.x = Math.PI / 2 - 0.45;
  bodyGroup.add(col, sw, swHub);

  // Visible front & rear metal axles
  const axleGeo = new THREE.CylinderGeometry(0.085, 0.085, 2.38, 10);
  axleGeo.rotateZ(Math.PI / 2);
  const frontAxle = new THREE.Mesh(axleGeo, darkMetalMat);
  frontAxle.position.set(0, 0.42, 1.2);
  const rearAxle = new THREE.Mesh(axleGeo, darkMetalMat);
  rearAxle.position.set(0, 0.48, -1.06);
  bodyGroup.add(frontAxle, rearAxle);

  // ==================== TREADED TIRES & BRUSHED 5-SPOKE ALLOY RIMS ====================
  const tireGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.50, 18);
  tireGeo.rotateZ(Math.PI / 2);

  const tireMat = new THREE.MeshStandardMaterial({
    map: getTireTreadTexture(),
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.08,
  });
  const wheelSideMat = new THREE.MeshPhongMaterial({
    map: getAlloyWheelSideTexture(),
    specular: 0xe2e8f0,
    shininess: 95,
    envMap: envMap ?? null,
    reflectivity: 0.14,
    combine: THREE.AddOperation,
  });
  const wheelMats = [tireMat, wheelSideMat, wheelSideMat];

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const wheelDefs = [
    { x: 1.20, y: 0.45, z: 1.20, front: true, scale: 0.94 },
    { x: -1.20, y: 0.45, z: 1.20, front: true, scale: 0.94 },
    { x: 1.26, y: 0.51, z: -1.06, front: false, scale: 1.18 },
    { x: -1.26, y: 0.51, z: -1.06, front: false, scale: 1.18 },
  ];

  for (const wd of wheelDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(wd.x, wd.y, wd.z);
    const tire = new THREE.Mesh(tireGeo, wheelMats);
    tire.scale.setScalar(wd.scale);

    pivot.add(tire);
    bodyGroup.add(pivot);
    wheels.push(tire);
    if (wd.front) frontWheelPivots.push(pivot);
  }

  // Drift Spark Clusters behind rear tires
  const sparkGeo = new THREE.OctahedronGeometry(0.42, 0);
  const sparkLeft = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  sparkLeft.position.set(1.28, 0.34, -1.60);
  sparkLeft.visible = false;
  const sparkRight = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  sparkRight.position.set(-1.28, 0.34, -1.60);
  sparkRight.visible = false;
  bodyGroup.add(sparkLeft, sparkRight);

  // ==================== TEXTURED MIDDLE-AGED DRIVER ====================
  const app = racer.appearance;
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.95, -0.15);
  bodyGroup.add(driverGroup);

  const skinMat = makeMat(app.skinColor, 0.58, 0.02);
  const outfitMat = makeMat(app.outfitColor, 0.78, 0.04, getFabricTexture());
  const outfitAccMat = makeMat(app.outfitAccent, 0.62, 0.06, getFabricTexture());
  const hairMat = makeMat(app.hairColor, 0.52, 0.08, getHairStrandTexture());
  const gloveMat = makeMat(0xf8fafc, 0.5, 0.04, getFabricTexture());

  const torsoScale = racer.weightClass === 'Heavy' ? 1.18 : racer.weightClass === 'Light' ? 0.92 : 1.04;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42 * torsoScale, 0.42, 8, 14), outfitMat);
  torso.position.set(0, 0.48, 0);
  driverGroup.add(torso);

  const collarGeo = new THREE.TorusGeometry(0.32 * torsoScale, 0.095, 10, 16);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, outfitAccMat);
  collar.position.set(0, 0.88, 0);
  driverGroup.add(collar);

  if (app.goldChain) {
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.055, 8, 16),
      makePaintMat(0xfacc15, 0.14, 0.92, 1.3),
    );
    chain.position.set(0, 0.74, 0.36);
    driverGroup.add(chain);
  }
  if (app.tieColor) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.08), makeMat(app.tieColor, 0.5, 0.08));
    tie.position.set(0.05, 0.52, 0.44);
    tie.rotation.z = -0.18;
    driverGroup.add(tie);
  }

  const buildArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.48 * torsoScale, 0.74, 0.08);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.36, 6, 10), outfitMat);
    sleeve.rotation.x = Math.PI / 2 - 0.35;
    sleeve.position.set(-side * 0.08, -0.12, 0.26);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), gloveMat);
    hand.position.set(-side * 0.18, -0.24, 0.52);
    arm.add(sleeve, hand);
    return arm;
  };
  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);
  driverGroup.add(leftArm, rightArm);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.36, 0.02);
  driverGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.49, 20, 16), skinMat);
  headMesh.scale.set(1.0, 1.08, 0.96);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const earGeo = new THREE.SphereGeometry(0.115, 10, 10);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.48, -0.02, 0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(-0.48, -0.02, 0);
  headGroup.add(earL, earR);

  if (app.earringColor) {
    const hoopGeo = new THREE.TorusGeometry(0.11, 0.028, 8, 14);
    const eMat = makePaintMat(app.earringColor, 0.16, 0.88, 1.2);
    const eL = new THREE.Mesh(hoopGeo, eMat);
    eL.position.set(0.52, -0.17, 0.04);
    eL.rotation.y = Math.PI / 2;
    const eR = new THREE.Mesh(hoopGeo, eMat);
    eR.position.set(-0.52, -0.17, 0.04);
    eR.rotation.y = Math.PI / 2;
    headGroup.add(eL, eR);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), skinMat);
  nose.position.set(0, -0.04, 0.48);
  headGroup.add(nose);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeGeo = new THREE.SphereGeometry(0.115, 12, 12);
  const pupilGeo = new THREE.SphereGeometry(0.058, 10, 10);
  const catchGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const browGeo = new THREE.BoxGeometry(0.18, 0.045, 0.06);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, whiteMat);
    eye.position.set(s * 0.18, 0.08, 0.42);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(s * 0.18, 0.08, 0.50);
    const catchLight = new THREE.Mesh(catchGeo, catchMat);
    catchLight.position.set(s * 0.18 + 0.025, 0.105, 0.545);
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(s * 0.18, 0.23, 0.45);
    brow.rotation.z = s * 0.12;
    headGroup.add(eye, pupil, catchLight, brow);
  }

  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 6, 8), whiteMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.22, 0.43);
  headGroup.add(mouth);

  if (app.mustache) {
    const stacheMat = makeMat(0x5c3a21, 0.7, 0.05, getHairStrandTexture());
    const stacheL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), stacheMat);
    stacheL.rotation.z = Math.PI / 2 + 0.25;
    stacheL.position.set(0.16, -0.12, 0.47);
    const stacheR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), stacheMat);
    stacheR.rotation.z = Math.PI / 2 - 0.25;
    stacheR.position.set(-0.16, -0.12, 0.47);
    headGroup.add(stacheL, stacheR);
  }

  if (app.glasses !== 'none') {
    const frameColor =
      app.glasses === 'cateye' ? 0xf43f5e :
      app.glasses === 'mirror' ? 0x0f172a :
      app.glasses === 'amber' ? 0xd97706 :
      app.glasses === 'aviator' ? 0x92400e : 0x1e293b;
    const lensColor =
      app.glasses === 'mirror' ? 0x38bdf8 :
      app.glasses === 'amber' ? 0xf59e0b :
      app.glasses === 'cateye' ? 0xfda4af :
      app.glasses === 'aviator' ? 0x14532d : 0xe0f2fe;

    const frameMat = makePaintMat(frameColor, 0.22, 0.48, 0.9);
    const lensMat = new THREE.MeshStandardMaterial({
      color: lensColor,
      roughness: 0.08,
      metalness: app.glasses === 'mirror' ? 0.92 : 0.25,
      transparent: app.glasses !== 'mirror',
      opacity: app.glasses === 'thick' ? 0.55 : 0.72,
    });

    if (app.glasses === 'mirror') {
      const visorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.12), lensMat);
      visorGlass.position.set(0, 0.1, 0.47);
      headGroup.add(visorGlass);
    } else {
      const rimSize = app.glasses === 'thick' ? 0.19 : 0.16;
      const gY = app.glasses === 'aviator' ? 0.34 : 0.09;
      const gZ = app.glasses === 'aviator' ? 0.39 : 0.48;
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rimSize, 0.032, 8, 16), frameMat);
        ring.position.set(s * 0.2, gY, gZ);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(rimSize * 0.88, 14), lensMat);
        lens.position.set(s * 0.2, gY, gZ + 0.01);
        headGroup.add(ring, lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), frameMat);
      bridge.position.set(0, gY + 0.04, gZ);
      headGroup.add(bridge);
    }
  }

  let combOver: THREE.Mesh | undefined;
  let ponytail: THREE.Mesh | undefined;

  if (app.hairStyle === 'perm') {
    const puffOffsets = [
      [0, 0.56, -0.02, 0.42],
      [0, 0.84, -0.06, 0.35],
      [0.36, 0.42, -0.08, 0.34],
      [-0.36, 0.42, -0.08, 0.34],
      [0.44, 0.12, -0.14, 0.3],
      [-0.44, 0.12, -0.14, 0.3],
      [0, 0.25, -0.36, 0.38],
      [0.24, 0.70, -0.18, 0.3],
      [-0.24, 0.70, -0.18, 0.3],
    ];
    for (const [x, y, z, r] of puffOffsets) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), hairMat);
      puff.position.set(x, y, z);
      headGroup.add(puff);
    }
  } else if (app.hairStyle === 'combover') {
    for (const s of [-1, 1]) {
      const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), hairMat);
      sideHair.scale.set(0.6, 0.8, 1.3);
      sideHair.position.set(s * 0.44, 0.12, -0.1);
      headGroup.add(sideHair);
    }
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), hairMat);
    backHair.position.set(0, 0.08, -0.26);
    headGroup.add(backHair);

    combOver = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 10), hairMat);
    combOver.rotation.z = -1.25;
    combOver.rotation.x = -0.35;
    combOver.position.set(0.18, 0.58, -0.04);
    headGroup.add(combOver);
  } else if (app.hairStyle === 'curlers') {
    const baseHair = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 12), hairMat);
    baseHair.position.set(0, 0.12, -0.14);
    headGroup.add(baseHair);

    const curlerMat = makeMat(app.curlerColor ?? 0xff5ca8, 0.5, 0.05);
    const curlerGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.34, 12);
    const curlerPos: [number, number, number, number, number][] = [
      [0, 0.62, 0.14, 0, Math.PI / 2],
      [0, 0.64, -0.18, 0, Math.PI / 2],
      [0.44, 0.44, -0.02, 0.3, 0.4],
      [-0.44, 0.44, -0.02, 0.3, -0.4],
      [0.48, 0.14, -0.12, 0.1, 0.2],
      [-0.48, 0.14, -0.12, 0.1, -0.2],
      [0.24, 0.44, -0.42, 0.5, Math.PI / 2],
      [-0.24, 0.44, -0.42, 0.5, Math.PI / 2],
    ];
    for (const [x, y, z, rx, rz] of curlerPos) {
      const c = new THREE.Mesh(curlerGeo, curlerMat);
      c.position.set(x, y, z);
      c.rotation.set(rx, 0, rz);
      headGroup.add(c);
    }
  } else if (app.hairStyle === 'spiky') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.49, 14, 12), hairMat);
    cap.position.set(0, 0.14, -0.1);
    headGroup.add(cap);
    const spikeGeo = new THREE.ConeGeometry(0.14, 0.42, 8);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set(Math.sin(a) * 0.26, 0.54 + (i % 2) * 0.08, Math.cos(a) * 0.22 - 0.08);
      sp.rotation.z = -Math.sin(a) * 0.55;
      sp.rotation.x = Math.cos(a) * 0.35;
      headGroup.add(sp);
    }
  } else if (app.hairStyle === 'visor') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.47, 14, 12), hairMat);
    cap.position.set(0, 0.16, -0.1);
    headGroup.add(cap);
    const spikeGeo = new THREE.ConeGeometry(0.12, 0.36, 8);
    for (let i = 0; i < 7; i++) {
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set((i - 3) * 0.13, 0.6, -0.12);
      sp.rotation.x = -0.3;
      headGroup.add(sp);
    }
    const visorMat = new THREE.MeshStandardMaterial({
      color: app.visorColor ?? 0xff4d94,
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.075, 10, 20), visorMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.26, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 0.06, 18, 1, false, -0.9, 1.8), visorMat);
    brim.position.set(0, 0.24, 0.32);
    brim.rotation.x = 0.12;
    headGroup.add(band, brim);
  } else if (app.hairStyle === 'ponytail') {
    const rimHair = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.13, 10, 18), hairMat);
    rimHair.rotation.x = Math.PI / 2;
    rimHair.position.set(0, 0.06, -0.05);
    headGroup.add(rimHair);

    ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 10), hairMat);
    ponytail.rotation.x = -Math.PI / 2 - 0.35;
    ponytail.position.set(0, -0.02, -0.68);
    headGroup.add(ponytail);
  } else if (app.hairStyle === 'afro') {
    const puffs = [
      [0, 0.44, -0.12, 0.48],
      [0.42, 0.34, -0.12, 0.38],
      [-0.42, 0.34, -0.12, 0.38],
      [0.48, 0.04, -0.16, 0.34],
      [-0.48, 0.04, -0.16, 0.34],
      [0, 0.16, -0.4, 0.44],
      [0.24, 0.62, -0.16, 0.36],
      [-0.24, 0.62, -0.16, 0.36],
    ];
    for (const [x, y, z, r] of puffs) {
      const pf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), hairMat);
      pf.position.set(x, y, z);
      headGroup.add(pf);
    }
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.47, 0.095, 10, 20),
      makeMat(app.sweatbandColor ?? 0x84cc16, 0.75, 0.02, getFabricTexture()),
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.25, 0.04);
    headGroup.add(band);
  } else if (app.hairStyle === 'tufts') {
    const tuftGeo = new THREE.ConeGeometry(0.22, 0.56, 8);
    for (const s of [-1, 1]) {
      const t1 = new THREE.Mesh(tuftGeo, hairMat);
      t1.position.set(s * 0.58, 0.14, -0.06);
      t1.rotation.z = -s * 1.35;
      const t2 = new THREE.Mesh(tuftGeo, hairMat);
      t2.position.set(s * 0.54, 0.28, -0.16);
      t2.rotation.z = -s * 1.05;
      headGroup.add(t1, t2);
    }
    const backTuft = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), hairMat);
    backTuft.position.set(0, 0.04, -0.35);
    headGroup.add(backTuft);
  }

  // ==================== BULLET BILL TRANSFORMATION MESH ====================
  const bulletBillGroup = new THREE.Group();
  bulletBillGroup.visible = false;
  const bbBodyMat = makePaintMat(0x0f172a, 0.14, 0.82, 1.3);
  const bbWhiteMat = makePaintMat(0xf8fafc, 0.24, 0.15, 0.8);
  const bbFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
  const bbCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const bbCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.6, 20), bbBodyMat);
  bbCyl.rotation.x = Math.PI / 2;
  bbCyl.position.set(0, 1.55, -0.1);
  const bbNose = new THREE.Mesh(new THREE.SphereGeometry(1.35, 20, 14), bbBodyMat);
  bbNose.position.set(0, 1.55, 1.7);
  const bbTailRing = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.15, 0.5, 18), chromeMat);
  bbTailRing.rotation.x = Math.PI / 2;
  bbTailRing.position.set(0, 1.55, -1.95);
  const bbFlame = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.8, 12), bbFlameMat);
  bbFlame.rotation.x = -Math.PI / 2;
  bbFlame.position.set(0, 1.55, -3.9);
  const bbCore = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 10), bbCoreMat);
  bbCore.rotation.x = -Math.PI / 2;
  bbCore.position.set(0, 1.55, -3.1);

  for (const s of [-1, 1]) {
    const bEye = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bbWhiteMat);
    bEye.scale.set(0.35, 0.85, 1.15);
    bEye.position.set(s * 1.26, 1.85, 1.1);
    const bPupil = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), pupilMat);
    bPupil.position.set(s * 1.37, 1.82, 1.25);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), bbWhiteMat);
    fist.position.set(s * 1.48, 1.15, -0.35);
    bulletBillGroup.add(bEye, bPupil, fist);
  }
  bulletBillGroup.add(bbCyl, bbNose, bbTailRing, bbFlame, bbCore);
  root.add(bulletBillGroup);

  let wheelAngle = 0;

  return {
    root,
    bodyGroup,
    bulletBillGroup,
    frontWheelPivots,
    wheels,
    driverGroup,
    headGroup,
    leftArm,
    rightArm,
    combOver,
    ponytail,
    sparkLeft,
    sparkRight,
    flameLeft,
    flameRight,
    starMaterials,
    baseColors,
    updateAnimation: (p) => {
      const isBullet = p.bulletTimer > 0;
      bulletBillGroup.visible = isBullet;
      bodyGroup.visible = !isBullet;
      if (isBullet) {
        const fScale = 0.85 + Math.sin(p.time * 65) * 0.25;
        bbFlame.scale.set(1, 1, fScale);
        bulletBillGroup.position.y = Math.sin(p.time * 16) * 0.14;
        bulletBillGroup.rotation.z = -p.steer * 0.18;
        bulletBillGroup.rotation.x = THREE.MathUtils.lerp(bulletBillGroup.rotation.x, p.slopePitch, 0.2);
        return;
      }

      wheelAngle += p.speed * p.dt * 2.0;
      for (const w of wheels) w.rotation.x = wheelAngle;
      for (const piv of frontWheelPivots) {
        piv.rotation.y = THREE.MathUtils.lerp(piv.rotation.y, p.steer * 0.42, 0.28);
      }

      const targetSlideYaw = p.driftDir !== 0 ? p.driftDir * 0.36 + p.steer * 0.14 : p.steer * 0.06;
      if (p.spinoutTimer > 0) {
        bodyGroup.rotation.y = p.spinoutTimer * 15;
      } else if (p.trickTimer > 0) {
        bodyGroup.rotation.y = (1 - p.trickTimer / 0.55) * Math.PI * 2;
      } else {
        bodyGroup.rotation.y = THREE.MathUtils.lerp(bodyGroup.rotation.y, targetSlideYaw, 0.22);
      }

      const targetRoll = -(p.steer * 0.11 + p.driftDir * 0.13);
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, targetRoll, 0.2);

      const targetPitch = p.trickTimer > 0 ? -0.35 * Math.sin((p.trickTimer / 0.55) * Math.PI) : p.slopePitch;
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetPitch, 0.2);

      driverGroup.rotation.z = THREE.MathUtils.lerp(driverGroup.rotation.z, -p.steer * 0.22 - p.driftDir * 0.16, 0.2);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, p.steer * 0.35, 0.2);
      headGroup.position.y = 1.36 + Math.sin(p.time * 14) * Math.min(0.05, Math.abs(p.speed) * 0.0012);

      const armRaise = !p.isGrounded || p.isBoosting || p.spinoutTimer > 0 || p.trickTimer > 0 ? -1.15 : 0;
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, armRaise, 0.25);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, armRaise, 0.25);

      if (combOver) {
        combOver.rotation.z = -1.25 + Math.sin(p.time * 22) * Math.min(0.28, Math.abs(p.speed) * 0.006);
      }
      if (ponytail) {
        ponytail.rotation.y = Math.sin(p.time * 15) * Math.min(0.35, Math.abs(p.speed) * 0.008);
      }

      const targetXZ = p.shrinkTimer > 0 ? 0.54 : p.squishTimer > 0 ? 1.3 : 1.0;
      const targetY = p.squishTimer > 0 ? 0.28 : p.shrinkTimer > 0 ? 0.54 : 1.0;
      root.scale.x = THREE.MathUtils.lerp(root.scale.x, targetXZ, 0.2);
      root.scale.z = THREE.MathUtils.lerp(root.scale.z, targetXZ, 0.2);
      root.scale.y = THREE.MathUtils.lerp(root.scale.y, targetY, 0.24);

      if (p.driftTier > 0 && p.isGrounded) {
        const sparkColor =
          p.driftTier === 1 ? 0x38bdf8 :
          p.driftTier === 2 ? 0xf97316 : 0xe879f9;
        (sparkLeft.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        (sparkRight.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        sparkLeft.visible = true;
        sparkRight.visible = true;
        const sc = 0.8 + p.driftTier * 0.32 + Math.sin(p.time * 42) * 0.22;
        sparkLeft.scale.setScalar(sc);
        sparkRight.scale.setScalar(sc);
        sparkLeft.rotation.y += p.dt * 14;
        sparkRight.rotation.y -= p.dt * 14;
      } else {
        sparkLeft.visible = false;
        sparkRight.visible = false;
      }

      flameLeft.visible = p.isBoosting;
      flameRight.visible = p.isBoosting;
      if (p.isBoosting) {
        const fScale = 0.92 + Math.sin(p.time * 62) * 0.32;
        flameLeft.scale.set(1, 1, fScale);
        flameRight.scale.set(1, 1, fScale);
      }

      if (p.starTimer > 0) {
        const hue = (p.time * 2.8) % 1;
        for (const m of starMaterials) {
          m.emissive.setHSL(hue, 0.95, 0.45);
          m.emissiveIntensity = 1.0;
        }
      } else if (p.hitFlash > 0) {
        const flash = Math.sin(p.time * 45) > 0 ? 0.55 : 0;
        for (const m of starMaterials) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = flash;
        }
      } else {
        for (const m of starMaterials) {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
    },
  };
}
