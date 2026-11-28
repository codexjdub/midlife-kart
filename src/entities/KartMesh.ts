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
  starMaterials: THREE.MeshStandardMaterial[];
  baseColors: Map<THREE.MeshStandardMaterial, THREE.Color>;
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

// Shared soft radial contact shadow texture (generated once)
let sharedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  sharedShadowTex = new THREE.CanvasTexture(c);
  return sharedShadowTex;
}

function createHoodDecalTexture(racer: RacerConfig, racerNum: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = `#${racer.kartHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 256, 256);

  // Twin racing stripes
  ctx.fillStyle = `#${racer.accentHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(92, 0, 26, 256);
  ctx.fillRect(138, 0, 26, 256);

  // White circular racing number badge
  ctx.beginPath();
  ctx.arc(128, 132, 62, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 76px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(racerNum), 128, 136);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPortraitBadgeSprite(racer: RacerConfig): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 196;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawBadge = (img?: HTMLImageElement) => {
    ctx.clearRect(0, 0, 160, 196);
    ctx.save();
    ctx.beginPath();
    ctx.arc(80, 76, 62, 0, Math.PI * 2);
    ctx.fillStyle = racer.color;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(80, 76, 54, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, 26, 22, 108, 108);
    } else {
      ctx.fillStyle = racer.color;
      ctx.fillRect(26, 22, 108, 108);
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(18, 146, 124, 34, 16);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(racer.name, 80, 164, 108);
    tex.needsUpdate = true;
  };

  drawBadge();
  const img = new Image();
  img.onload = () => drawBadge(img);
  img.src = racer.portrait;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.55, 1.9, 1);
  sprite.position.set(0, 3.85, -0.1);
  return sprite;
}

let cachedChassisGeo: THREE.ExtrudeGeometry | null = null;
function buildSculptedChassisGeo(): THREE.ExtrudeGeometry {
  if (cachedChassisGeo) return cachedChassisGeo;
  const shape = new THREE.Shape();
  shape.moveTo(-1.45, 0.28);
  shape.lineTo(1.35, 0.25);
  shape.quadraticCurveTo(1.98, 0.30, 2.02, 0.56);
  shape.quadraticCurveTo(1.88, 0.86, 0.95, 0.92);
  shape.lineTo(0.45, 0.86);
  shape.lineTo(0.32, 0.54);
  shape.lineTo(-0.72, 0.54);
  shape.lineTo(-0.85, 1.02);
  shape.quadraticCurveTo(-1.42, 1.02, -1.55, 0.68);
  shape.lineTo(-1.45, 0.28);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.75);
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
  shape.quadraticCurveTo(1.06, 0.05, 1.02, 0.24);
  shape.quadraticCurveTo(0.7, 0.38, -0.82, 0.36);
  shape.quadraticCurveTo(-1.05, 0.30, -0.92, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.16);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedSidePodGeo = geo;
  return geo;
}

function buildBoostFlameGroup(): THREE.Group {
  const g = new THREE.Group();
  const outerGeo = new THREE.ConeGeometry(0.28, 1.65, 10);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.z = -0.55;

  const innerGeo = new THREE.ConeGeometry(0.16, 1.05, 8);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.z = -0.25;

  g.add(outer, inner);
  g.visible = false;
  return g;
}

export function buildKartMesh(
  racer: RacerConfig,
  showBadge = true,
  racerNum = 1,
  envMap?: THREE.Texture,
): KartVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  if (showBadge) {
    root.add(createPortraitBadgeSprite(racer));
  }

  // Soft grounded contact shadow underneath kart
  const shadowGeo = new THREE.PlaneGeometry(3.2, 4.4);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.08, 0.05);
  root.add(contactShadow);

  const starMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors = new Map<THREE.MeshStandardMaterial, THREE.Color>();

  const makePaintMat = (color: number, useEnv = 1.0, roughness = 0.2, metalness = 0.28) => {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      envMap: useEnv > 0.5 ? envMap : null,
      envMapIntensity: useEnv > 0.5 ? 1.15 : 0,
    });
    starMaterials.push(m);
    baseColors.set(m, new THREE.Color(color));
    return m;
  };

  const makeMat = (color: number, roughness = 0.45, metalness = 0.15) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    starMaterials.push(m);
    baseColors.set(m, new THREE.Color(color));
    return m;
  };

  const kartMat = makePaintMat(racer.kartHex, 1.0, 0.18, 0.28);
  const accentMat = makePaintMat(racer.accentHex, 1.0, 0.22, 0.24);
  const darkMat = makeMat(0x1e293b, 0.55, 0.2);
  const chromeMat = makePaintMat(0xf1f5f9, 1.0, 0.12, 0.92);
  const seatMat = makeMat(0x111827, 0.8, 0.05);

  // ==================== SCULPTED MARIO KART STANDARD CHASSIS ====================
  const chassisMesh = new THREE.Mesh(buildSculptedChassisGeo(), kartMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // Hood racing number & stripes plate
  const hoodTex = createHoodDecalTexture(racer, racerNum);
  const hoodDecalMat = new THREE.MeshStandardMaterial({
    map: hoodTex,
    roughness: 0.2,
    metalness: 0.2,
    envMap: envMap ?? null,
    envMapIntensity: 1.0,
  });
  const hoodPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.08), hoodDecalMat);
  hoodPlate.rotation.x = -Math.PI / 2 + 0.12;
  hoodPlate.position.set(0, 0.97, 1.28);
  bodyGroup.add(hoodPlate);

  // Sculpted wrap-around front bumper bar
  const bumperTube = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.13, 10, 20, Math.PI), chromeMat);
  bumperTube.rotation.x = Math.PI / 2;
  bumperTube.position.set(0, 0.34, 1.48);
  bumperTube.scale.set(1.16, 0.82, 1);
  bodyGroup.add(bumperTube);

  // Sculpted side pods
  const podGeo = buildSidePodGeo();
  const podL = new THREE.Mesh(podGeo, accentMat);
  podL.position.set(0.95, 0.30, -0.05);
  
  const podR = new THREE.Mesh(podGeo, accentMat);
  podR.position.set(-0.95, 0.30, -0.05);
  
  bodyGroup.add(podL, podR);

  // Headlights (warm glowing lenses) & Rear LED Taillights
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.4,
    roughness: 0.1,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), headLightMat);
    hl.scale.set(1, 0.85, 0.6);
    hl.position.set(s * 0.64, 0.68, 1.88);
    bodyGroup.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.1), tailLightMat);
    tl.position.set(s * 0.56, 0.72, -1.62);
    bodyGroup.add(tl);
  }

  // Sculpted Racing Bucket Seat
  const seatBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 6, 12), seatMat);
  seatBack.scale.set(1.3, 1.0, 0.42);
  seatBack.position.set(0, 1.12, -0.78);
  seatBack.rotation.x = -0.2;
  bodyGroup.add(seatBack);

  // Curved aerodynamic rear spoiler wing + sculpted endplates
  const strutGeo = new THREE.BoxGeometry(0.12, 0.62, 0.34);
  const strutL = new THREE.Mesh(strutGeo, darkMat);
  strutL.position.set(0.62, 1.12, -1.42);
  strutL.rotation.x = -0.18;
  const strutR = new THREE.Mesh(strutGeo, darkMat);
  strutR.position.set(-0.62, 1.12, -1.42);
  strutR.rotation.x = -0.18;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.12, 0.54), accentMat);
  wing.position.set(0, 1.45, -1.52);
  wing.rotation.x = 0.16;
  

  const endPlateGeo = new THREE.BoxGeometry(0.08, 0.38, 0.62);
  const epL = new THREE.Mesh(endPlateGeo, kartMat);
  epL.position.set(1.08, 1.48, -1.52);
  const epR = new THREE.Mesh(endPlateGeo, kartMat);
  epR.position.set(-1.08, 1.48, -1.52);
  bodyGroup.add(strutL, strutR, wing, epL, epR);

  // Twin curved chrome exhaust pipes with dark hollow bores!
  const pipeOuterGeo = new THREE.CylinderGeometry(0.16, 0.20, 0.92, 14);
  pipeOuterGeo.rotateX(Math.PI / 2 - 0.32);
  const pipeBoreGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.25, 10);
  pipeBoreGeo.rotateX(Math.PI / 2 - 0.32);
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });

  for (const s of [-1, 1]) {
    const pipe = new THREE.Mesh(pipeOuterGeo, chromeMat);
    pipe.position.set(s * 0.48, 0.96, -1.68);
    const bore = new THREE.Mesh(pipeBoreGeo, boreMat);
    bore.position.set(s * 0.48, 1.10, -2.06);
    bodyGroup.add(pipe, bore);
  }

  // Dual-layer plasma exhaust flames
  const flameLeft = buildBoostFlameGroup();
  flameLeft.position.set(0.48, 1.10, -2.14);
  const flameRight = buildBoostFlameGroup();
  flameRight.position.set(-0.48, 1.10, -2.14);
  bodyGroup.add(flameLeft, flameRight);

  // Steering column + detailed sports steering wheel
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.72, 10), darkMat);
  col.position.set(0, 1.02, 0.66);
  col.rotation.x = -0.45;
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.058, 10, 20), darkMat);
  sw.position.set(0, 1.32, 0.48);
  sw.rotation.x = -0.45;
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), accentMat);
  swHub.position.set(0, 1.32, 0.48);
  swHub.rotation.x = Math.PI / 2 - 0.45;
  bodyGroup.add(col, sw, swHub);

  // Visible front & rear metal axles
  const axleGeo = new THREE.CylinderGeometry(0.09, 0.09, 2.35, 10);
  axleGeo.rotateZ(Math.PI / 2);
  const frontAxle = new THREE.Mesh(axleGeo, darkMat);
  frontAxle.position.set(0, 0.42, 1.2);
  const rearAxle = new THREE.Mesh(axleGeo, darkMat);
  rearAxle.position.set(0, 0.48, -1.06);
  bodyGroup.add(frontAxle, rearAxle);

  // 4 Detailed Mario Kart Slick Tires with 5-Spoke Metallic Rims!
  const tireGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.48, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const sideWallGeo = new THREE.TorusGeometry(0.32, 0.12, 8, 18);
  sideWallGeo.rotateY(Math.PI / 2);
  const rimDishGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.50, 14);
  rimDishGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.54, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.51, 0.42, 0.065);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.85, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.82, roughness: 0.18 });
  const hubMat = new THREE.MeshStandardMaterial({ color: racer.accentHex, metalness: 0.6, roughness: 0.25 });

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const wheelDefs = [
    { x: 1.18, y: 0.44, z: 1.2, front: true, scale: 0.94 },
    { x: -1.18, y: 0.44, z: 1.2, front: true, scale: 0.94 },
    { x: 1.24, y: 0.50, z: -1.06, front: false, scale: 1.16 },
    { x: -1.24, y: 0.50, z: -1.06, front: false, scale: 1.16 },
  ];

  for (const wd of wheelDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(wd.x, wd.y, wd.z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    
    tire.scale.setScalar(wd.scale);

    const rim = new THREE.Mesh(rimDishGeo, rimMat);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    tire.add(rim, hub);

    // 3 cross spokes (= 6 radial spokes) so wheel spin is super visible!
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Mesh(spokeGeo, darkMat);
      sp.rotation.x = (k / 3) * Math.PI;
      tire.add(sp);
    }

    pivot.add(tire);
    bodyGroup.add(pivot);
    wheels.push(tire);
    if (wd.front) frontWheelPivots.push(pivot);
  }

  // Bright Drift Spark Clusters behind rear tires
  const sparkGeo = new THREE.OctahedronGeometry(0.42, 0);
  const sparkMatL = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const sparkMatR = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const sparkLeft = new THREE.Mesh(sparkGeo, sparkMatL);
  sparkLeft.position.set(1.26, 0.34, -1.58);
  sparkLeft.visible = false;
  const sparkRight = new THREE.Mesh(sparkGeo, sparkMatR);
  sparkRight.position.set(-1.26, 0.34, -1.58);
  sparkRight.visible = false;
  bodyGroup.add(sparkLeft, sparkRight);

  // ==================== POLISHED CRAZY MIDDLE-AGED DRIVER ====================
  const app = racer.appearance;
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.95, -0.15);
  bodyGroup.add(driverGroup);

  const skinMat = makePaintMat(app.skinColor, 0.25, 0.52, 0.02);
  const outfitMat = makePaintMat(app.outfitColor, 0.2, 0.58, 0.04);
  const outfitAccMat = makePaintMat(app.outfitAccent, 0.3, 0.45, 0.08);
  const hairMat = makePaintMat(app.hairColor, 0.35, 0.55, 0.06);
  const gloveMat = makePaintMat(0xffffff, 0.3, 0.4, 0.05);

  const torsoScale = racer.weightClass === 'Heavy' ? 1.18 : racer.weightClass === 'Light' ? 0.92 : 1.04;
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.42 * torsoScale, 0.42, 8, 14),
    outfitMat,
  );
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
      makePaintMat(0xfacc15, 0.6, 0.18, 0.9),
    );
    chain.position.set(0, 0.74, 0.36);
    driverGroup.add(chain);
  }
  if (app.tieColor) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.08), makeMat(app.tieColor, 0.45, 0.1));
    tie.position.set(0.05, 0.52, 0.44);
    tie.rotation.z = -0.18;
    driverGroup.add(tie);
  }

  // Arms reaching forward with racing gloves!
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

  // Oversized expressive caricature head!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.36, 0.02);
  driverGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.49, 20, 16), skinMat);
  headMesh.scale.set(1.0, 1.08, 0.96);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.115, 10, 10);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.48, -0.02, 0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(-0.48, -0.02, 0);
  headGroup.add(earL, earR);

  if (app.earringColor) {
    const hoopGeo = new THREE.TorusGeometry(0.11, 0.028, 8, 14);
    const eMat = makePaintMat(app.earringColor, 0.6, 0.18, 0.85);
    const eL = new THREE.Mesh(hoopGeo, eMat);
    eL.position.set(0.52, -0.17, 0.04);
    eL.rotation.y = Math.PI / 2;
    const eR = new THREE.Mesh(hoopGeo, eMat);
    eR.position.set(-0.52, -0.17, 0.04);
    eR.rotation.y = Math.PI / 2;
    headGroup.add(eL, eR);
  }

  // Sculpted Nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), skinMat);
  nose.position.set(0, -0.04, 0.48);
  headGroup.add(nose);

  // Glossy Expressive Eyes with specular catchlights + eyebrows!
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

  // Big Grin
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 6, 8), whiteMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.22, 0.43);
  headGroup.add(mouth);

  if (app.mustache) {
    const stacheMat = makeMat(0x5c3a21, 0.7, 0.05);
    const stacheL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), stacheMat);
    stacheL.rotation.z = Math.PI / 2 + 0.25;
    stacheL.position.set(0.16, -0.12, 0.47);
    const stacheR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), stacheMat);
    stacheR.rotation.z = Math.PI / 2 - 0.25;
    stacheR.position.set(-0.16, -0.12, 0.47);
    headGroup.add(stacheL, stacheR);
  }

  // Glasses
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

    const frameMat = makePaintMat(frameColor, 0.8, 0.25, 0.45);
    const lensMat = new THREE.MeshStandardMaterial({
      color: lensColor,
      roughness: 0.08,
      metalness: app.glasses === 'mirror' ? 0.9 : 0.2,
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

  // Signature Crazy Middle-Aged Hairstyles!
  let combOver: THREE.Mesh | undefined;
  let ponytail: THREE.Mesh | undefined;

  if (app.hairStyle === 'perm') {
    const puffOffsets = [
      [0, 0.58, -0.02, 0.42],
      [0, 0.88, -0.05, 0.36],
      [0.36, 0.42, -0.08, 0.34],
      [-0.36, 0.42, -0.08, 0.34],
      [0.44, 0.12, -0.14, 0.3],
      [-0.44, 0.12, -0.14, 0.3],
      [0, 0.25, -0.36, 0.38],
      [0.24, 0.72, -0.18, 0.3],
      [-0.24, 0.72, -0.18, 0.3],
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

    const curlerMat = makePaintMat(app.curlerColor ?? 0xff5ca8, 0.4, 0.5, 0.05);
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
      roughness: 0.1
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
      makeMat(app.sweatbandColor ?? 0x84cc16, 0.75, 0.02),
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
  const bbBodyMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.18,
    metalness: 0.75
  });
  const bbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 });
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

      // Wheel spin & front steering
      wheelAngle += p.speed * p.dt * 2.0;
      for (const w of wheels) w.rotation.x = wheelAngle;
      for (const piv of frontWheelPivots) {
        piv.rotation.y = THREE.MathUtils.lerp(piv.rotation.y, p.steer * 0.42, 0.28);
      }

      // Drift slide yaw + spinout + Trick Jump 360° spin!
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

      // Driver lean, head bob & celebratory arms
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

      // Shrink (Lightning) & Flat Squish (Thwomp!)
      const targetXZ = p.shrinkTimer > 0 ? 0.54 : p.squishTimer > 0 ? 1.3 : 1.0;
      const targetY = p.squishTimer > 0 ? 0.28 : p.shrinkTimer > 0 ? 0.54 : 1.0;
      root.scale.x = THREE.MathUtils.lerp(root.scale.x, targetXZ, 0.2);
      root.scale.z = THREE.MathUtils.lerp(root.scale.z, targetXZ, 0.2);
      root.scale.y = THREE.MathUtils.lerp(root.scale.y, targetY, 0.24);

      // Drift sparks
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

      // Layered plasma boost exhaust flames
      flameLeft.visible = p.isBoosting;
      flameRight.visible = p.isBoosting;
      if (p.isBoosting) {
        const fScale = 0.92 + Math.sin(p.time * 62) * 0.32;
        flameLeft.scale.set(1, 1, fScale);
        flameRight.scale.set(1, 1, fScale);
      }

      // Super Star rainbow glow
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
