import * as THREE from 'three';
import { RacerConfig } from '../data/racers';
import { GarageLoadout, getPaintFinish } from '../data/garage';
import { buildDriver } from './DriverMesh';
import { buildGliderMesh } from './GliderMesh';
import { disposeObjectTree, markShared } from '../utils/dispose';
import { mergeStaticChildrenByMaterial } from '../utils/meshMerge';
import {
  MAIN_BODY,
  SIDE_POD,
  FRONT_WING,
  loftBody,
  createLiveryTexture,
  plateText,
  makeGlowSprite,
  buildAirfoilGeo,
  buildSweptEndplateGeo,
  getTyreGeometry,
  getRimPairGeometry,
  getTreadTexture,
  getRimTexture,
  getDashTexture,
} from './KartBody';

export interface KartVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bulletBillGroup: THREE.Group;
  gliderGroup: THREE.Group;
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
  swapTandemSeats: () => void;
  setBalloonCount: (count: number) => void;
  setHeadlights: (enabled: boolean) => void;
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
    isBraking?: boolean;
    landingSquash?: number;
    isGliding?: boolean;
    glidePitch?: number;
    ultimateTimer?: number;
    ultimateColorHex?: number;
    isWheelie?: boolean;
    scaleMult?: number;
    isDistant?: boolean;
    isAntiGrav?: boolean;
    bankAngle?: number;
    spinBoostTimer?: number;
    accelPitch?: number;
  }) => void;
  setCastShadow: (enabled: boolean) => void;
  dispose: () => void;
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
  sharedShadowTex = markShared(new THREE.CanvasTexture(c));
  return sharedShadowTex;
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
  sharedFabricTex = markShared(new THREE.CanvasTexture(c));
  sharedFabricTex.wrapS = THREE.RepeatWrapping;
  sharedFabricTex.wrapT = THREE.RepeatWrapping;
  sharedFabricTex.repeat.set(3, 3);
  sharedFabricTex.colorSpace = THREE.SRGBColorSpace;
  return sharedFabricTex;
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
  sharedEngineTex = markShared(new THREE.CanvasTexture(c));
  sharedEngineTex.colorSpace = THREE.SRGBColorSpace;
  return sharedEngineTex;
}

function createLicensePlateTexture(racer: RacerConfig): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fefce8';
  ctx.fillRect(0, 0, 160, 72);
  ctx.fillStyle = racer.color;
  ctx.fillRect(0, 0, 160, 18);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 156, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MIDLIFE GP', 80, 10);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(plateText(racer.id), 80, 46, 144);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sleek, unobtrusive Mario Kart 8 Online-style compact horizontal rival tag
function createPortraitBadgeSprite(racer: RacerConfig): { sprite: THREE.Sprite; dispose: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 220;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  let disposed = false;

  const drawBadge = (img?: HTMLImageElement) => {
    if (disposed) return;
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

  const loadPortrait = () => {
    if (disposed || !racer.portrait) return;
    const img = new Image();
    img.onload = () => drawBadge(img);
    img.src = racer.portrait;
  };

  drawBadge();
  loadPortrait();

  let onReady: ((ev: Event) => void) | null = null;
  if (!racer.portrait || !racer.portrait.startsWith('data:image/jpeg')) {
    onReady = (ev: Event) => {
      if ((ev as CustomEvent<string>).detail === racer.id) {
        loadPortrait();
        if (onReady) {
          window.removeEventListener('mk-portrait-ready', onReady);
          onReady = null;
        }
      }
    };
    window.addEventListener('mk-portrait-ready', onReady);
  }

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.77, 1);
  sprite.position.set(0, 3.65, -0.1);
  return {
    sprite,
    dispose: () => {
      disposed = true;
      if (onReady) {
        window.removeEventListener('mk-portrait-ready', onReady);
        onReady = null;
      }
    },
  };
}

// Cached v2.0 sculpted loft geometries
let cachedMainBodyGeo: THREE.BufferGeometry | null = null;
let cachedPodLeftGeo: THREE.BufferGeometry | null = null;
let cachedPodRightGeo: THREE.BufferGeometry | null = null;
let cachedFrontWingGeo: THREE.BufferGeometry | null = null;
let cachedMainAirfoilGeo: THREE.BufferGeometry | null = null;
let cachedFlapAirfoilGeo: THREE.BufferGeometry | null = null;
let cachedFrontEndplateGeo: THREE.BufferGeometry | null = null;
let cachedRearEndplateGeo: THREE.BufferGeometry | null = null;

function getSculptedBodyGeos() {
  if (!cachedMainBodyGeo) cachedMainBodyGeo = markShared(loftBody(MAIN_BODY, 3, 24));
  if (!cachedPodLeftGeo) cachedPodLeftGeo = markShared(loftBody(SIDE_POD(1), 3, 16));
  if (!cachedPodRightGeo) cachedPodRightGeo = markShared(loftBody(SIDE_POD(-1), 3, 16));
  if (!cachedFrontWingGeo) cachedFrontWingGeo = markShared(loftBody(FRONT_WING, 2, 16));
  if (!cachedMainAirfoilGeo) cachedMainAirfoilGeo = markShared(buildAirfoilGeo(2.22, 0.5, 0.14));
  if (!cachedFlapAirfoilGeo) cachedFlapAirfoilGeo = markShared(buildAirfoilGeo(2.18, 0.28, 0.12));
  if (!cachedFrontEndplateGeo) cachedFrontEndplateGeo = markShared(buildSweptEndplateGeo(0.56, 0.24, 0.048));
  if (!cachedRearEndplateGeo) cachedRearEndplateGeo = markShared(buildSweptEndplateGeo(0.76, 0.48, 0.055));
  return {
    mainBody: cachedMainBodyGeo,
    podLeft: cachedPodLeftGeo,
    podRight: cachedPodRightGeo,
    frontWing: cachedFrontWingGeo,
    mainAirfoil: cachedMainAirfoilGeo,
    flapAirfoil: cachedFlapAirfoilGeo,
    frontEndplate: cachedFrontEndplateGeo,
    rearEndplate: cachedRearEndplateGeo,
  };
}

function buildBoostFlameGroup(): THREE.Group {
  const g = new THREE.Group();
  const outerGeo = new THREE.ConeGeometry(0.28, 1.95, 10);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.z = -0.66;

  const innerGeo = new THREE.ConeGeometry(0.16, 1.2, 8);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.z = -0.32;

  const glow = makeGlowSprite(0x38bdf8, 1.45, 0.85);
  glow.position.z = -0.4;

  g.add(outer, inner, glow);
  g.visible = false;
  return g;
}

export function buildKartMesh(
  racer: RacerConfig,
  showBadge = true,
  racerNum = 1,
  envMap?: THREE.CubeTexture,
  coPilot?: RacerConfig,
  loadout?: GarageLoadout,
): KartVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  let disposeBadge: (() => void) | null = null;
  if (showBadge) {
    const badge = createPortraitBadgeSprite(racer);
    root.add(badge.sprite);
    disposeBadge = badge.dispose;
  }

  // Soft grounded contact shadow underneath kart
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.45, 4.7),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.08, 0.08);
  root.add(contactShadow);

  const starMaterials: (THREE.MeshStandardMaterial | THREE.MeshPhongMaterial)[] = [];
  const baseColors = new Map<THREE.MeshStandardMaterial | THREE.MeshPhongMaterial, THREE.Color>();
  const paintMatCache = new Map<string, THREE.MeshPhongMaterial>();
  const stdMatCache = new Map<string, THREE.MeshStandardMaterial>();

  const makePaintMat = (color: number, roughness = 0.16, metalness = 0.32, envIntensity = 1.15, unique = false) => {
    const key = `${color}:${Math.round(roughness * 100)}:${Math.round(metalness * 100)}:${Math.round(envIntensity * 100)}`;
    if (!unique) {
      const hit = paintMatCache.get(key);
      if (hit) return hit;
    }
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
    if (!unique) paintMatCache.set(key, m);
    return m;
  };

  const makeMat = (color: number, roughness = 0.55, metalness = 0.12, map?: THREE.Texture) => {
    const key = `${color}:${Math.round(roughness * 100)}:${Math.round(metalness * 100)}:${map ? map.id : 0}`;
    const hit = stdMatCache.get(key);
    if (hit) return hit;
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, map: map ?? null });
    starMaterials.push(m);
    baseColors.set(m, new THREE.Color(color));
    stdMatCache.set(key, m);
    return m;
  };

  const paintFinish = loadout ? getPaintFinish(loadout.paint) : null;
  const effKartHex = paintFinish?.bodyHex ?? racer.kartHex;
  const effAccentHex = paintFinish?.accentHex ?? racer.accentHex;
  const effRough = paintFinish?.roughness ?? 0.15;
  const effMetal = paintFinish?.metalness ?? 0.34;
  const paintedRacer =
    paintFinish && paintFinish.bodyHex !== undefined
      ? { ...racer, kartHex: effKartHex, accentHex: effAccentHex }
      : racer;

  const kartMat = makePaintMat(effKartHex, effRough, effMetal, paintFinish?.bodyHex ? 1.25 : 1.0);
  const accentMat = makePaintMat(effAccentHex, 0.2, 0.28, 0.9);
  const darkMetalMat = makePaintMat(0x1f2937, 0.35, 0.65, 0.65);
  const chromeMat = makePaintMat(0xf8fafc, 0.08, 0.95, 1.15);
  const heatTipMat = makePaintMat(0x60a5fa, 0.14, 0.9, 1.05, true);
  const seatMat = makeMat(0x14181f, 0.82, 0.05, getFabricTexture());
  const engineMat = makeMat(0x94a3b8, 0.38, 0.72, getEngineBlockTexture());

  const liveryMat = new THREE.MeshPhongMaterial({
    map: createLiveryTexture(paintedRacer, racerNum),
    color: 0xffffff,
    specular: 0xf8fafc,
    shininess: 140,
    envMap: envMap ?? null,
    reflectivity: envMap ? 0.1 : 0,
    combine: THREE.AddOperation,
  });
  starMaterials.push(liveryMat);
  baseColors.set(liveryMat, new THREE.Color(0xffffff));

  // ==================== v2.0 SCULPTED MARIO KART 8 MONOCOQUE CHASSIS ====================
  const geos = getSculptedBodyGeos();
  const chassisMesh = new THREE.Mesh(geos.mainBody, liveryMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // Sculpted aerodynamic front wing + swept endplates + nose mounting pylons
  const frontWing = new THREE.Mesh(geos.frontWing, accentMat);
  bodyGroup.add(frontWing);
  for (const s of [-1, 1]) {
    const fep = new THREE.Mesh(geos.frontEndplate, kartMat);
    fep.position.set(s * 1.24, 0.28, 2.08);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.24), darkMetalMat);
    pylon.position.set(s * 0.24, 0.34, 1.96);
    bodyGroup.add(fep, pylon);
  }

  // Sculpted curved side pods with dark metallic air-intake louvers
  const podL = new THREE.Mesh(geos.podLeft, accentMat);
  const podR = new THREE.Mesh(geos.podRight, accentMat);
  bodyGroup.add(podL, podR);
  for (const s of [-1, 1]) {
    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.08), darkMetalMat);
    ventFrame.position.set(s * 0.92, 0.4, 0.62);
    ventFrame.rotation.y = s * 0.22;
    bodyGroup.add(ventFrame);
  }

  // Sleek tinted curved cockpit mini windscreen + illuminated RPM tachometer dial!
  const windScreenMat = new THREE.MeshPhongMaterial({
    color: 0x0ea5e9,
    specular: 0xffffff,
    shininess: 160,
    envMap: envMap ?? null,
    reflectivity: 0.35,
    combine: THREE.AddOperation,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  const windScreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.64, 0.28, 20, 1, true, -0.78, 1.56),
    windScreenMat,
  );
  windScreen.position.set(0, 1.0, 0.58);
  windScreen.rotation.x = -0.35;
  const dashPod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.14, 16), darkMetalMat);
  dashPod.rotation.x = Math.PI / 2 - 0.45;
  dashPod.position.set(0, 1.05, 0.66);
  const dashFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 18),
    new THREE.MeshBasicMaterial({ map: getDashTexture() }),
  );
  dashFace.position.set(0, 1.08, 0.59);
  dashFace.rotation.y = Math.PI;
  dashFace.rotation.x = 0.45;
  bodyGroup.add(windScreen, dashPod, dashFace);

  // ==================== EXPOSED REAR ENGINE BAY & MECHANICALS ====================
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.62), engineMat);
  engineBlock.position.set(0, 0.9, -1.24);
  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.46), accentMat);
  valveCover.position.set(0, 1.22, -1.24);
  const airIntake = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 12), chromeMat);
  airIntake.rotation.x = Math.PI / 2;
  airIntake.position.set(0, 1.15, -0.98);
  bodyGroup.add(engineBlock, valveCover, airIntake);

  // Rear black carbon diffuser + aero strake fins + personalized license plate!
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.36), darkMetalMat);
  diffuser.position.set(0, 0.32, -1.58);
  for (const fx of [-0.56, -0.22, 0.22, 0.56]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.44), darkMetalMat);
    fin.position.set(fx, 0.28, -1.64);
    bodyGroup.add(fin);
  }
  const plateMat = new THREE.MeshStandardMaterial({
    map: createLicensePlateTexture(racer),
    roughness: 0.35,
  });
  const licensePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.34), plateMat);
  licensePlate.rotation.y = Math.PI;
  licensePlate.position.set(0, 0.6, -1.73);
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

  // Headlights & Sleek Dual-Bar LED Rear Taillights + Additive Glow Halos!
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.8,
    roughness: 0.08,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1a1a,
    emissive: 0xff2222,
    emissiveIntensity: 2.0,
    roughness: 0.1,
  });
  const tailGlows: THREE.Sprite[] = [];
  for (const s of [-1, 1]) {
    const hlHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 14), chromeMat);
    hlHousing.rotation.x = Math.PI / 2;
    hlHousing.position.set(s * 0.44, 0.56, 1.84);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), headLightMat);
    hl.scale.set(1, 0.88, 0.55);
    hl.position.set(s * 0.44, 0.56, 1.92);
    const hlGlow = makeGlowSprite(0xfef9c3, 0.72, 0.45);
    hlGlow.position.set(s * 0.44, 0.56, 1.98);

    const tlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.1), darkMetalMat);
    tlBezel.position.set(s * 0.6, 0.75, -1.66);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.085, 0.12), tailLightMat);
    tl.position.set(s * 0.6, 0.75, -1.67);
    const tlGlow = makeGlowSprite(0xff2222, 0.78, 0.55);
    tlGlow.position.set(s * 0.6, 0.75, -1.78);
    tailGlows.push(tlGlow);
    bodyGroup.add(hlHousing, hl, hlGlow, tlBezel, tl, tlGlow);
  }

  // Stitched Racing Bucket Seat with contoured bolster shoulders
  const seatBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.52, 6, 12), seatMat);
  seatBack.scale.set(1.32, 1.02, 0.42);
  seatBack.position.set(0, 1.12, -0.76);
  seatBack.rotation.x = -0.2;
  bodyGroup.add(seatBack);

  // Sculpted NACA Airfoil Dual-Plane Rear Wing + Swept Endplates + Swan-Neck Struts
  const strutGeo = new THREE.BoxGeometry(0.08, 0.68, 0.34);
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, darkMetalMat);
    strut.position.set(s * 0.62, 1.2, -1.48);
    strut.rotation.x = -0.22;
    const ep = new THREE.Mesh(geos.rearEndplate, kartMat);
    ep.position.set(s * 1.12, 1.56, -1.56);
    ep.rotation.x = 0.08;
    bodyGroup.add(strut, ep);
  }
  const wingMain = new THREE.Mesh(geos.mainAirfoil, accentMat);
  wingMain.position.set(0, 1.46, -1.5);
  wingMain.rotation.x = 0.14;
  const wingFlap = new THREE.Mesh(geos.flapAirfoil, kartMat);
  wingFlap.position.set(0, 1.62, -1.74);
  wingFlap.rotation.x = 0.32;
  bodyGroup.add(wingMain, wingFlap);

  // Curved Bent-Pipe Chrome Megaphone Twin Exhausts with Heat-Blued Titanium Tips & Hollow Bores!
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x05070c });
  const tipRingGeo = new THREE.TorusGeometry(0.165, 0.036, 8, 14);
  const boreGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.24, 10);
  boreGeo.rotateX(Math.PI / 2 - 0.34);

  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.34, 0.86, -1.24),
      new THREE.Vector3(s * 0.48, 0.9, -1.58),
      new THREE.Vector3(s * 0.52, 1.05, -1.94),
      new THREE.Vector3(s * 0.54, 1.17, -2.18),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.135, 10, false);
    const pipe = new THREE.Mesh(tubeGeo, chromeMat);
    const mufflerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.42, 12), chromeMat);
    mufflerCone.rotation.x = Math.PI / 2 - 0.34;
    mufflerCone.position.set(s * 0.53, 1.11, -2.02);
    const tip = new THREE.Mesh(tipRingGeo, heatTipMat);
    tip.position.set(s * 0.54, 1.18, -2.2);
    tip.rotation.x = -0.34;
    const bore = new THREE.Mesh(boreGeo, boreMat);
    bore.position.set(s * 0.54, 1.17, -2.16);
    bodyGroup.add(pipe, mufflerCone, tip, bore);
  }

  // ==================== PER-RACER SIGNATURE CUSTOM KART FLAIR ====================
  if (racer.id === 'rick') {
    // Big Rick's twin chrome BBQ smoker stacks behind the seat!
    for (const s of [-1, 1]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.92, 12), chromeMat);
      stack.position.set(s * 0.84, 1.32, -1.16);
      stack.rotation.z = -s * 0.12;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.07, 12), darkMetalMat);
      cap.position.set(s * 0.89, 1.79, -1.16);
      cap.rotation.z = -s * 0.3;
      bodyGroup.add(stack, cap);
    }
  } else if (racer.id === 'vern') {
    // Uncle Vern's gleaming chrome V8 supercharger blower scoop on the hood!
    const blower = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.62), chromeMat);
    blower.position.set(0, 0.92, 1.16);
    const scoop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.34, 12), chromeMat);
    scoop.rotation.x = Math.PI / 2;
    scoop.position.set(0, 1.07, 1.24);
    const butterfly = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.05), makePaintMat(0xdc2626, 0.15, 0.4, 0.9));
    butterfly.position.set(0, 1.07, 1.41);
    bodyGroup.add(blower, scoop, butterfly);
  } else if (racer.id === 'brenda') {
    // Brenda's jumbo 64oz iced-coffee tumbler + straw mounted right on the cockpit rail!
    const cupHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.14, 14), darkMetalMat);
    cupHolder.position.set(0.62, 0.86, 0.42);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.095, 0.44, 14), makePaintMat(0xc4b5fd, 0.16, 0.45, 1.0));
    cup.position.set(0.62, 1.06, 0.42);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 14), makeMat(0xf8fafc, 0.3, 0.05));
    lid.position.set(0.62, 1.29, 0.42);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), makeMat(0xff5ca8, 0.35, 0.05));
    straw.position.set(0.62, 1.4, 0.42);
    straw.rotation.z = -0.18;
    bodyGroup.add(cupHolder, cup, lid, straw);
  } else if (racer.id === 'debra') {
    // Debra's glowing neon-lime fitness chassis underglow strips!
    const neonMat = new THREE.MeshBasicMaterial({ color: 0xa3e635 });
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.65), neonMat);
      strip.position.set(s * 0.98, 0.2, -0.18);
      bodyGroup.add(strip);
    }
  } else if (racer.id === 'barb') {
    // Barb's golden HOA crest hood ornament!
    const goldMat = makePaintMat(0xfacc15, 0.08, 0.95, 1.4);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.08, 12), goldMat);
    pedestal.position.set(0, 0.72, 1.72);
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
    crown.position.set(0, 0.85, 1.72);
    bodyGroup.add(pedestal, crown);
  } else if (racer.id === 'gary') {
    // Gary's rear chrome turf-striper roller bar & twin green side roll hoops!
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.45, 14), chromeMat);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0, 0.22, -1.78);
    bodyGroup.add(roller);
  } else if (racer.id === 'carl') {
    // Carl's glowing green mini telemetry tablet on the cockpit dash!
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.03), darkMetalMat);
    stand.position.set(-0.46, 1.05, 0.56);
    stand.rotation.y = 0.35;
    stand.rotation.x = -0.25;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.16), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    screen.position.set(-0.45, 1.05, 0.54);
    screen.rotation.y = Math.PI + 0.35;
    screen.rotation.x = 0.25;
    bodyGroup.add(stand, screen);
  } else if (racer.id === 'linda') {
    // Linda's retro 80s neon-pink aero dorsal shark fin behind the seat!
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.65), makePaintMat(0xff4d94, 0.15, 0.3, 1.0));
    fin.position.set(0, 1.38, -1.18);
    fin.rotation.x = 0.24;
    bodyGroup.add(fin);
  }

  // Dual-layer plasma exhaust flames
  const flameLeft = buildBoostFlameGroup();
  flameLeft.position.set(0.54, 1.18, -2.24);
  const flameRight = buildBoostFlameGroup();
  flameRight.position.set(-0.54, 1.18, -2.24);
  bodyGroup.add(flameLeft, flameRight);

  // Steering column (DriverMesh owns the turning steering wheel at the top of the column!)
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.72, 10), darkMetalMat);
  col.position.set(0, 1.02, 0.66);
  col.rotation.x = -0.45;
  bodyGroup.add(col);

  // Visible front & rear metal axles
  const axleGeo = new THREE.CylinderGeometry(0.085, 0.085, 2.38, 10);
  axleGeo.rotateZ(Math.PI / 2);
  const frontAxle = new THREE.Mesh(axleGeo, darkMetalMat);
  frontAxle.position.set(0, 0.42, 1.2);
  const rearAxle = new THREE.Mesh(axleGeo, darkMetalMat);
  rearAxle.position.set(0, 0.48, -1.06);
  bodyGroup.add(frontAxle, rearAxle);

  // ==================== v2.0 BALLOON TIRES & 6-SPLIT-SPOKE ACCENT RIMS ====================
  const tireGeo = getTyreGeometry();
  const tireMat = new THREE.MeshStandardMaterial({
    map: getTreadTexture(),
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.08,
  });
  const rimMat = new THREE.MeshPhongMaterial({
    map: getRimTexture(racer.accentHex),
    specular: 0xf8fafc,
    shininess: 120,
    envMap: envMap ?? null,
    reflectivity: 0.18,
    combine: THREE.AddOperation,
  });
  const rimPairGeo = getRimPairGeometry();

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const allWheelPivots: THREE.Group[] = [];
  const wheelSigns: number[] = [];
  const hoverRings: THREE.Group[] = [];

  const hoverRingGeo = new THREE.TorusGeometry(0.42, 0.075, 8, 18);
  hoverRingGeo.rotateY(Math.PI / 2);
  const hoverRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.8,
    roughness: 0.1,
    metalness: 0.2,
  });

  const wheelDefs = [
    { x: 1.22, y: 0.45, z: 1.22, front: true, scale: 0.94 },
    { x: -1.22, y: 0.45, z: 1.22, front: true, scale: 0.94 },
    { x: 1.28, y: 0.52, z: -1.06, front: false, scale: 1.16 },
    { x: -1.28, y: 0.52, z: -1.06, front: false, scale: 1.16 },
  ];

  for (const wd of wheelDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(wd.x, wd.y, wd.z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.scale.setScalar(wd.scale);
    const rims = new THREE.Mesh(rimPairGeo, rimMat);
    tire.add(rims);

    // MK8 Anti-Gravity cyan hover thruster ring mounted on outer hub (faces down when folded 90°!)
    const sign = Math.sign(wd.x);
    const hGroup = new THREE.Group();
    hGroup.position.set(sign * 0.24 * wd.scale, 0, 0);
    hGroup.scale.setScalar(wd.scale);
    const hRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
    const hGlow = makeGlowSprite(0x38bdf8, 1.35, 0.85);
    hGlow.position.set(sign * 0.16, 0, 0);
    hGroup.add(hRing, hGlow);
    hGroup.visible = false;

    pivot.add(tire, hGroup);
    bodyGroup.add(pivot);
    wheels.push(tire);
    allWheelPivots.push(pivot);
    wheelSigns.push(sign);
    hoverRings.push(hGroup);
    if (wd.front) frontWheelPivots.push(pivot);
  }

  // Drift Spark Clusters behind rear tires with additive glow halos!
  const sparkGeo = new THREE.OctahedronGeometry(0.4, 0);
  const sparkLeft = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  sparkLeft.position.set(1.28, 0.34, -1.62);
  sparkLeft.add(makeGlowSprite(0x38bdf8, 1.55, 0.9));
  sparkLeft.visible = false;
  const sparkRight = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  sparkRight.position.set(-1.28, 0.34, -1.62);
  sparkRight.add(makeGlowSprite(0x38bdf8, 1.55, 0.9));
  sparkRight.visible = false;
  bodyGroup.add(sparkLeft, sparkRight);

  // ==================== v2.0 SCULPTED, EXPRESSIVE MIDDLE-AGED DRIVER ====================
  const driverBuildOpts = {
    makeMat,
    makePaintMat,
    register: (m: THREE.MeshStandardMaterial | THREE.MeshPhongMaterial) => {
      starMaterials.push(m);
      baseColors.set(m, m.color.clone());
    },
    envMap,
  };
  const driverA = buildDriver(racer, driverBuildOpts);
  const { driverGroup, headGroup, combOver, ponytail } = driverA;
  const leftArm = driverA.leftArm;
  const rightArm = driverA.rightArm;
  bodyGroup.add(driverGroup);

  // ==================== v4.0 DOUBLE DASH TANDEM CO-PILOT REAR DECK ====================
  let driverB: ReturnType<typeof buildDriver> | null = null;
  let tandemSwapped = false;
  let swapAnimTimer = 0;

  if (coPilot) {
    // Stretched chrome rear gunner footplate + twin safety grab-rails!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.92), darkMetalMat);
    deck.position.set(0, 0.56, -1.64);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.98), accentMat);
    trim.position.set(0, 0.64, -1.64);
    bodyGroup.add(deck, trim);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 8), chromeMat);
      rail.position.set(s * 0.56, 0.95, -1.96);
      bodyGroup.add(rail);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.14, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.3, -1.96);
    bodyGroup.add(bar);

    driverB = buildDriver(coPilot, driverBuildOpts);
    driverB.driverGroup.position.set(0, 0.42, -1.32);
    driverB.driverGroup.scale.setScalar(0.92);
    bodyGroup.add(driverB.driverGroup);
  }

  // ==================== v4.0 CHARACTER-THEMED 3D HANG-GLIDER WINGS ====================
  const gliderGroup = buildGliderMesh(racer.id, envMap);
  bodyGroup.add(gliderGroup);

  // ==================== v4.0 MIDLIFE CRISIS ULTIMATE AURA VFX ====================
  const ultimateAuraGroup = new THREE.Group();
  ultimateAuraGroup.visible = false;
  const ultRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const ultRingMesh = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.14, 8, 28), ultRingMat);
  ultRingMesh.rotation.x = Math.PI / 2;
  ultRingMesh.position.y = 0.72;
  const ultHalo = makeGlowSprite(0xfacc15, 5.2, 0.62);
  ultHalo.position.set(0, 1.25, 0);
  ultimateAuraGroup.add(ultRingMesh, ultHalo);
  bodyGroup.add(ultimateAuraGroup);

  // ==================== BULLET BILL TRANSFORMATION MESH ====================
  const bulletBillGroup = new THREE.Group();
  bulletBillGroup.visible = false;
  const bbBodyMat = makePaintMat(0x0f172a, 0.14, 0.82, 1.3);
  const bbWhiteMat = makePaintMat(0xf8fafc, 0.24, 0.15, 0.8);
  const bbFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
  const bbCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });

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

  // ---------------- Custom 3D Garage Chassis & Tire Kits ----------------
  if (loadout?.chassis === 'mower') {
    // Riding Lawnmower: wide side grass-discharge deck, chunky rollbar & rear grass catcher bag!
    const deckMat = makePaintMat(0x16a34a, 0.28, 0.35, 0.8);
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 1.25), darkMetalMat);
    chute.position.set(1.25, 0.38, 0.1);
    chute.rotation.z = -0.25;
    const deckL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 1.45), deckMat);
    deckL.position.set(-1.12, 0.36, 0.1);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.85), seatMat);
    bag.position.set(0, 0.88, -1.58);
    const bar = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 8, 18, Math.PI), darkMetalMat);
    bar.position.set(0, 1.28, -0.95);
    bodyGroup.add(chute, deckL, bag, bar);
  } else if (loadout?.chassis === 'minivan') {
    // Turbo Minivan: faux woodgrain side paneling + chrome family roof-rack luggage carrier!
    const woodMat = makeMat(0x92400e, 0.62, 0.06);
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 2.2), woodMat);
      panel.position.set(s * 1.14, 0.68, 0.05);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.45, 8), chromeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(s * 0.62, 1.65, -1.15);
      bodyGroup.add(panel, rail);
    }
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.38, 1.15), makePaintMat(0x334155, 0.25, 0.45, 0.9));
    cargo.position.set(0, 1.82, -1.18);
    bodyGroup.add(cargo);
  } else if (loadout?.chassis === 'convertible') {
    // Midlife Roadster: chrome-framed swept windshield + twin chrome roll-hoops!
    const glassMat = new THREE.MeshPhongMaterial({
      color: 0xbae6fd,
      specular: 0xffffff,
      shininess: 180,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 0.05), glassMat);
    shield.position.set(0, 1.24, 0.88);
    shield.rotation.x = -0.58;
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.06, 0.07), chromeMat);
    frameTop.position.set(0, 1.44, 0.74);
    bodyGroup.add(shield, frameTop);
    for (const s of [-1, 1]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 14, Math.PI), chromeMat);
      hoop.position.set(s * 0.42, 1.25, -0.82);
      bodyGroup.add(hoop);
    }
  }

  // Custom 3D Tire Kits (New Balance dad-sneaker bands, vintage Whitewalls, Monster Knobbies!)
  if (loadout?.tires === 'knobbies') {
    for (const w of wheels) w.scale.multiplyScalar(1.16);
  } else if (loadout?.tires === 'whitewalls' || loadout?.tires === 'newbalance') {
    const ringMat = makeMat(loadout.tires === 'whitewalls' ? 0xf8fafc : 0xe2e8f0, 0.45, 0.05);
    const accentRingMat = makeMat(0x1d4ed8, 0.5, 0.05);
    const ringGeo = new THREE.TorusGeometry(0.35, 0.045, 6, 18);
    ringGeo.rotateY(Math.PI / 2);
    for (const w of wheels) {
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.x = side * 0.24;
        w.add(ring);
        if (loadout.tires === 'newbalance') {
          const trim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 16), accentRingMat);
          trim.rotation.y = Math.PI / 2;
          trim.position.x = side * 0.255;
          w.add(trim);
        }
      }
    }
  }

  // Custom Glider tint / silhouette tweak
  if (loadout?.glider === 'hoa_canopy') {
    gliderGroup.scale.set(1.18, 1.0, 1.12);
  } else if (loadout?.glider === 'turbo_wing') {
    gliderGroup.scale.set(1.25, 0.85, 0.78);
  }

  // ---------------- 3 Floating 3D Battle Balloons (Balloon Battle Mode!) ----------------
  const balloonGroup = new THREE.Group();
  balloonGroup.position.set(0, 1.48, -1.18);
  balloonGroup.visible = false;
  const balloonPalette = [0xef4444, 0x38bdf8, 0xfacc15];
  const balloonNodes: THREE.Group[] = [];
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const balloonGeo = new THREE.SphereGeometry(0.42, 12, 10);
  balloonGeo.scale(1.0, 1.18, 1.0);
  const stringGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.05, 5);
  for (let i = 0; i < 3; i++) {
    const bPivot = new THREE.Group();
    const ox = (i - 1) * 0.52;
    const oy = i === 1 ? 0.22 : 0.0;
    const oz = i === 1 ? -0.22 : -0.04;
    bPivot.position.set(ox, 0, 0);
    const bMat = new THREE.MeshPhongMaterial({
      color: balloonPalette[i],
      specular: 0xffffff,
      shininess: 160,
      emissive: balloonPalette[i],
      emissiveIntensity: 0.14,
    });
    const bulb = new THREE.Mesh(balloonGeo, bMat);
    bulb.position.set(ox * 0.35, 1.15 + oy, oz);
    const str = new THREE.Mesh(stringGeo, stringMat);
    str.position.set(ox * 0.18, 0.56 + oy * 0.5, oz * 0.5);
    str.rotation.z = -ox * 0.24;
    bPivot.add(str, bulb);
    balloonGroup.add(bPivot);
    balloonNodes.push(bPivot);
  }
  bodyGroup.add(balloonGroup);

  // ---------------- Volumetric Night / Rain Headlight Cones ----------------
  const headlightGroup = new THREE.Group();
  headlightGroup.visible = false;
  const beamGeo = new THREE.ConeGeometry(1.85, 11.5, 12, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, 5.75);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const s of [-1, 1]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(s * 0.72, 0.72, 1.95);
    beam.rotation.x = 0.08;
    headlightGroup.add(beam);
  }
  bodyGroup.add(headlightGroup);

  // Dynamic nodes excluded from static mesh merge
  const dynamicBodyNodes = new Set<THREE.Object3D>([
    driverGroup,
    gliderGroup,
    ultimateAuraGroup,
    balloonGroup,
    headlightGroup,
    sparkLeft,
    sparkRight,
    flameLeft,
    flameRight,
    ...allWheelPivots,
    ...tailGlows,
  ]);
  if (driverB) dynamicBodyNodes.add(driverB.driverGroup);
  mergeStaticChildrenByMaterial(bodyGroup, dynamicBodyNodes);
  mergeStaticChildrenByMaterial(bulletBillGroup, new Set<THREE.Object3D>([bbFlame]));

  let wheelAngle = 0;
  let gliderDeploy = 0;
  let antiGravBlend = 0;
  let animTick = 0;
  let emissiveDirty = false;
  let currentCastShadow = true;
  let lastBrakeMode = -1;
  let lastHeatFlame: boolean | null = null;
  let activeBalloonCount = 0;

  const shadowCasters: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj.castShadow) {
      shadowCasters.push(obj as THREE.Mesh);
    }
  });

  const driverAnimParams = {
    dt: 1 / 60,
    time: 0,
    speed: 0,
    steer: 0,
    driftDir: 0,
    isBoosting: false,
    isGrounded: true,
    spinoutTimer: 0,
    trickTimer: 0,
    hitFlash: 0,
    squishTimer: 0,
  };

  return {
    root,
    bodyGroup,
    bulletBillGroup,
    gliderGroup,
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
    swapTandemSeats: () => {
      if (!driverB) return;
      tandemSwapped = !tandemSwapped;
      swapAnimTimer = 0.36;
    },
    setBalloonCount: (count: number) => {
      activeBalloonCount = Math.max(0, Math.min(3, count));
      balloonGroup.visible = activeBalloonCount > 0;
      for (let i = 0; i < balloonNodes.length; i++) {
        balloonNodes[i].visible = i < activeBalloonCount;
      }
    },
    setHeadlights: (enabled: boolean) => {
      headlightGroup.visible = enabled;
    },
    setCastShadow: (enabled: boolean) => {
      if (currentCastShadow === enabled) return;
      currentCastShadow = enabled;
      for (let i = 0; i < shadowCasters.length; i++) {
        shadowCasters[i].castShadow = enabled;
      }
    },
    updateAnimation: (p) => {
      animTick++;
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

      // Smooth MK8 Anti-Gravity 90° folding hover-wheels + magnetic cushion levitation!
      const agTarget = p.isAntiGrav && !p.isGliding ? 1 : 0;
      antiGravBlend = THREE.MathUtils.lerp(antiGravBlend, agTarget, Math.min(1, p.dt * 9.5));
      const agVisible = antiGravBlend > 0.08;
      wheelAngle += p.speed * p.dt * (2.0 + antiGravBlend * 1.6);
      for (let i = 0; i < allWheelPivots.length; i++) {
        const piv = allWheelPivots[i];
        wheels[i].rotation.x = wheelAngle;
        const targetFoldZ = -wheelSigns[i] * (Math.PI * 0.48) * antiGravBlend;
        piv.rotation.z = targetFoldZ;
        const hr = hoverRings[i];
        hr.visible = agVisible;
        if (agVisible) {
          const pulse = 0.88 + Math.sin(p.time * 18 + i * 1.2) * 0.14;
          hr.scale.setScalar((i >= 2 ? 1.16 : 0.94) * antiGravBlend * pulse);
        }
      }
      for (const piv of frontWheelPivots) {
        piv.rotation.y = THREE.MathUtils.lerp(piv.rotation.y, p.steer * 0.42 * (1 - antiGravBlend * 0.5), 0.28);
      }
      bodyGroup.position.y = antiGravBlend > 0.01 ? antiGravBlend * (0.34 + Math.sin(p.time * 10) * 0.06) : 0;

      const targetSlideYaw = p.driftDir !== 0 ? p.driftDir * 0.40 + p.steer * 0.16 : p.steer * 0.07;
      if (p.spinoutTimer > 0) {
        bodyGroup.rotation.y = p.spinoutTimer * 15;
      } else if ((p.spinBoostTimer ?? 0) > 0) {
        // Juicy MK8 360° Anti-Gravity Spin-Boost barrel spin!
        const prog = 1 - Math.min(1, (p.spinBoostTimer ?? 0) / 0.55);
        bodyGroup.rotation.y = prog * Math.PI * 2;
      } else if (p.trickTimer > 0) {
        bodyGroup.rotation.y = (1 - p.trickTimer / 0.55) * Math.PI * 2;
      } else {
        bodyGroup.rotation.y = THREE.MathUtils.lerp(bodyGroup.rotation.y, targetSlideYaw, 0.24);
      }

      const roadBankRoll = -(p.bankAngle ?? 0);
      const targetRoll = p.isGliding
        ? -p.steer * 0.34
        : roadBankRoll - (p.steer * 0.13 + p.driftDir * 0.16);
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, targetRoll, 0.22);

      const suspPitch = p.accelPitch ?? 0;
      const targetPitch = p.isWheelie
        ? -0.34
        : p.isGliding
          ? -(p.glidePitch ?? 0) * 0.28
          : p.trickTimer > 0
            ? -0.35 * Math.sin((p.trickTimer / 0.55) * Math.PI)
            : p.slopePitch + suspPitch;
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetPitch, 0.22);

      // Animate Hang-Glider smooth deploy/retract + flutter!
      const gliderTarget = p.isGliding ? 1 : 0;
      gliderDeploy = THREE.MathUtils.lerp(gliderDeploy, gliderTarget, Math.min(1, p.dt * 10));
      gliderGroup.visible = gliderDeploy > 0.03;
      if (gliderGroup.visible) {
        gliderGroup.scale.setScalar(Math.max(0.01, gliderDeploy));
        gliderGroup.rotation.z = Math.sin(p.time * 9) * 0.035 - p.steer * 0.12;
        gliderGroup.rotation.x = (p.glidePitch ?? 0) * 0.15;
      }

      if (activeBalloonCount > 0) {
        const sway = Math.min(0.45, Math.abs(p.speed) * 0.008);
        for (let i = 0; i < activeBalloonCount; i++) {
          const bn = balloonNodes[i];
          bn.rotation.x = -sway + Math.sin(p.time * 5.2 + i * 2.1) * 0.08;
          bn.rotation.z = Math.cos(p.time * 4.4 + i * 1.7) * 0.10 - p.steer * 0.14;
        }
      }

      // Animate Ultimate spinning neon energy aura!
      const ultActive = (p.ultimateTimer ?? 0) > 0;
      ultimateAuraGroup.visible = ultActive;
      if (ultActive) {
        const hex = p.ultimateColorHex ?? 0xfacc15;
        ultRingMat.color.setHex(hex);
        ultHalo.material.color.setHex(hex);
        ultRingMesh.rotation.z += p.dt * 12;
        const pulse = 1.0 + Math.sin(p.time * 24) * 0.12;
        ultRingMesh.scale.setScalar(pulse);
        ultHalo.scale.setScalar(4.8 + Math.sin(p.time * 18) * 0.65);
      }

      // Throttle fine driver limb/hair micro-animations to 30Hz for distant AI karts (>85m away)
      if (!p.isDistant || (animTick & 1) === 0 || swapAnimTimer > 0) {
        driverAnimParams.dt = p.isDistant ? p.dt * 2 : p.dt;
        driverAnimParams.time = p.time;
        driverAnimParams.speed = p.speed;
        driverAnimParams.steer = p.steer;
        driverAnimParams.driftDir = p.driftDir;
        driverAnimParams.isBoosting = p.isBoosting;
        driverAnimParams.isGrounded = p.isGrounded;
        driverAnimParams.spinoutTimer = p.spinoutTimer;
        driverAnimParams.trickTimer = p.trickTimer;
        driverAnimParams.hitFlash = p.hitFlash;
        driverAnimParams.squishTimer = p.squishTimer;
        driverA.update(driverAnimParams);
        if (driverB) {
          driverB.update(driverAnimParams);
          if (swapAnimTimer > 0) {
            swapAnimTimer = Math.max(0, swapAnimTimer - p.dt);
          }
          const prog = 1 - swapAnimTimer / 0.36;
          const hopY = swapAnimTimer > 0 ? Math.sin(prog * Math.PI) * 1.35 : 0;
          const frontDriver = tandemSwapped ? driverB.driverGroup : driverA.driverGroup;
          const rearDriver = tandemSwapped ? driverA.driverGroup : driverB.driverGroup;
          frontDriver.position.set(
            THREE.MathUtils.lerp(frontDriver.position.x, 0, 0.32),
            THREE.MathUtils.lerp(frontDriver.position.y, 0, 0.32) + hopY * 0.45,
            THREE.MathUtils.lerp(frontDriver.position.z, 0, 0.32),
          );
          frontDriver.scale.setScalar(1.0);
          rearDriver.position.set(
            THREE.MathUtils.lerp(rearDriver.position.x, 0, 0.32),
            THREE.MathUtils.lerp(rearDriver.position.y, 0.42, 0.32) + hopY * 0.45,
            THREE.MathUtils.lerp(rearDriver.position.z, -1.32, 0.32),
          );
          rearDriver.scale.setScalar(0.92);
        }
      }

      const baseScale = p.scaleMult ?? 1.0;
      let targetXZ = (p.shrinkTimer > 0 ? 0.54 : p.squishTimer > 0 ? 1.3 : 1.0) * baseScale;
      let targetY = (p.squishTimer > 0 ? 0.28 : p.shrinkTimer > 0 ? 0.54 : 1.0) * baseScale;
      if (p.landingSquash && p.landingSquash > 0.001 && p.squishTimer <= 0 && p.shrinkTimer <= 0) {
        // Elastic squash-and-stretch curve on ramp & hop landings!
        const s = p.landingSquash;
        targetY *= 1 - s * 0.28;
        targetXZ *= 1 + s * 0.18;
      }
      root.scale.x = THREE.MathUtils.lerp(root.scale.x, targetXZ, 0.28);
      root.scale.z = THREE.MathUtils.lerp(root.scale.z, targetXZ, 0.28);
      root.scale.y = THREE.MathUtils.lerp(root.scale.y, targetY, 0.32);

      if (p.driftTier > 0 && p.isGrounded) {
        // High-contrast Mario Kart 8 mini-turbo spark palette readable from chase camera!
        const sparkColor =
          p.driftTier === 1 ? 0x38bdf8 :
          p.driftTier === 2 ? 0xfb923c : 0xf0abfc;
        (sparkLeft.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        (sparkRight.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        const slGlow = sparkLeft.children[0] as THREE.Sprite | undefined;
        const srGlow = sparkRight.children[0] as THREE.Sprite | undefined;
        if (slGlow) {
          slGlow.material.color.setHex(sparkColor);
          slGlow.scale.setScalar(1.7 + p.driftTier * 0.55);
        }
        if (srGlow) {
          srGlow.material.color.setHex(sparkColor);
          srGlow.scale.setScalar(1.7 + p.driftTier * 0.55);
        }
        sparkLeft.visible = true;
        sparkRight.visible = true;
        const sc = 0.95 + p.driftTier * 0.42 + Math.sin(p.time * 48) * 0.26;
        sparkLeft.scale.setScalar(sc);
        sparkRight.scale.setScalar(sc);
        sparkLeft.rotation.y += p.dt * 16;
        sparkRight.rotation.y -= p.dt * 16;
      } else {
        sparkLeft.visible = false;
        sparkRight.visible = false;
      }

      const showFlame = p.isBoosting || ultActive;
      flameLeft.visible = showFlame;
      flameRight.visible = showFlame;
      if (showFlame) {
        const fScale = (ultActive ? 1.55 : 0.92) + Math.sin(p.time * 62) * 0.32;
        flameLeft.scale.set(ultActive ? 1.35 : 1, ultActive ? 1.35 : 1, fScale);
        flameRight.scale.set(ultActive ? 1.35 : 1, ultActive ? 1.35 : 1, fScale);
      }

      // Reactive rear LED brake/drift flare & incandescent exhaust heat glow (dirty-checked!)
      const brakeMode = p.isBraking ? 2 : p.driftDir !== 0 ? 1 : 0;
      if (brakeMode !== lastBrakeMode) {
        lastBrakeMode = brakeMode;
        tailLightMat.emissiveIntensity = brakeMode === 2 ? 4.8 : brakeMode === 1 ? 3.5 : 1.7;
        const gScale = brakeMode === 2 ? 1.62 : brakeMode === 1 ? 1.24 : 0.72;
        const gOpacity = brakeMode === 2 ? 0.95 : brakeMode === 1 ? 0.82 : 0.48;
        for (let i = 0; i < tailGlows.length; i++) {
          tailGlows[i].scale.setScalar(gScale);
          tailGlows[i].material.opacity = gOpacity;
        }
      }
      if (p.starTimer <= 0 && p.hitFlash <= 0) {
        if (showFlame !== lastHeatFlame) {
          lastHeatFlame = showFlame;
          heatTipMat.emissive.setHex(showFlame ? 0xff5500 : 0x000000);
          heatTipMat.emissiveIntensity = showFlame ? 1.2 : 0;
        }
      } else {
        lastHeatFlame = null;
      }

      if (p.starTimer > 0) {
        const hue = (p.time * 2.8) % 1;
        for (const m of starMaterials) {
          m.emissive.setHSL(hue, 0.95, 0.45);
          m.emissiveIntensity = 1.0;
        }
        emissiveDirty = true;
      } else if (p.hitFlash > 0) {
        const flash = Math.sin(p.time * 45) > 0 ? 0.55 : 0;
        for (const m of starMaterials) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = flash;
        }
        emissiveDirty = true;
      } else if (emissiveDirty) {
        for (const m of starMaterials) {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
        emissiveDirty = false;
      }
    },
    dispose: () => {
      disposeBadge?.();
      disposeBadge = null;
      disposeObjectTree(root);
    },
  };
}
