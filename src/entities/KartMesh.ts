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
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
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

function createPortraitBadgeSprite(racer: RacerConfig): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 196;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawBadge = (img?: HTMLImageElement) => {
    ctx.clearRect(0, 0, 160, 196);
    // Colored circular ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(80, 76, 66, 0, Math.PI * 2);
    ctx.fillStyle = racer.color;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Circular portrait clip
    ctx.beginPath();
    ctx.arc(80, 76, 58, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, 22, 18, 116, 116);
    } else {
      ctx.fillStyle = racer.color;
      ctx.fillRect(22, 18, 116, 116);
    }
    ctx.restore();

    // Name pill below portrait
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(14, 148, 132, 38, 18);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(racer.name, 80, 168, 116);
    tex.needsUpdate = true;
  };

  drawBadge();
  const img = new Image();
  img.onload = () => drawBadge(img);
  img.src = racer.portrait;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.05, 2.5, 1);
  sprite.position.set(0, 4.15, -0.1);
  return sprite;
}

export function buildKartMesh(racer: RacerConfig, showBadge = true): KartVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  if (showBadge) {
    root.add(createPortraitBadgeSprite(racer));
  }

  const starMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors = new Map<THREE.MeshStandardMaterial, THREE.Color>();

  const makeMat = (color: number, roughness = 0.45, metalness = 0.15) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    starMaterials.push(m);
    baseColors.set(m, new THREE.Color(color));
    return m;
  };

  const kartMat = makeMat(racer.kartHex, 0.3, 0.25);
  const accentMat = makeMat(racer.accentHex, 0.35, 0.2);
  const darkMat = makeMat(0x1e293b, 0.7, 0.1);
  const chromeMat = makeMat(0xe2e8f0, 0.2, 0.8);
  const seatMat = makeMat(0x111827, 0.85, 0.05);

  // Chassis base (faces +Z)
  const baseGeo = new THREE.BoxGeometry(1.75, 0.48, 3.1);
  const baseMesh = new THREE.Mesh(baseGeo, kartMat);
  baseMesh.position.set(0, 0.56, 0);
  baseMesh.castShadow = true;
  bodyGroup.add(baseMesh);

  // Tapered front nose
  const noseGeo = new THREE.BoxGeometry(1.3, 0.38, 1.0);
  const noseMesh = new THREE.Mesh(noseGeo, accentMat);
  noseMesh.position.set(0, 0.52, 1.55);
  noseMesh.rotation.x = 0.14;
  bodyGroup.add(noseMesh);

  // Front rounded bumper
  const bumperGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.9, 10);
  bumperGeo.rotateZ(Math.PI / 2);
  const bumper = new THREE.Mesh(bumperGeo, darkMat);
  bumper.position.set(0, 0.38, 2.02);
  bodyGroup.add(bumper);

  // Side pods
  const podGeo = new THREE.BoxGeometry(0.32, 0.36, 1.75);
  const podL = new THREE.Mesh(podGeo, accentMat);
  podL.position.set(0.96, 0.52, -0.05);
  const podR = new THREE.Mesh(podGeo, accentMat);
  podR.position.set(-0.96, 0.52, -0.05);
  bodyGroup.add(podL, podR);

  // Seat back
  const seatGeo = new THREE.BoxGeometry(1.15, 0.85, 0.28);
  const seat = new THREE.Mesh(seatGeo, seatMat);
  seat.position.set(0, 1.02, -0.78);
  seat.rotation.x = -0.18;
  bodyGroup.add(seat);

  // Rear spoiler
  const strutGeo = new THREE.BoxGeometry(0.14, 0.65, 0.3);
  const strutL = new THREE.Mesh(strutGeo, darkMat);
  strutL.position.set(0.65, 1.05, -1.42);
  const strutR = new THREE.Mesh(strutGeo, darkMat);
  strutR.position.set(-0.65, 1.05, -1.42);
  const wingGeo = new THREE.BoxGeometry(2.05, 0.14, 0.52);
  const wing = new THREE.Mesh(wingGeo, accentMat);
  wing.position.set(0, 1.38, -1.52);
  wing.rotation.x = 0.16;
  bodyGroup.add(strutL, strutR, wing);

  // Twin chrome exhaust pipes
  const pipeGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.85, 10);
  pipeGeo.rotateX(Math.PI / 2 - 0.3);
  const pipeL = new THREE.Mesh(pipeGeo, chromeMat);
  pipeL.position.set(0.45, 0.88, -1.62);
  const pipeR = new THREE.Mesh(pipeGeo, chromeMat);
  pipeR.position.set(-0.45, 0.88, -1.62);
  bodyGroup.add(pipeL, pipeR);

  // Exhaust boost flames
  const flameGeo = new THREE.ConeGeometry(0.24, 1.25, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  flameLeft.position.set(0.45, 0.96, -2.35);
  flameLeft.visible = false;
  const flameRight = new THREE.Mesh(flameGeo, flameMat);
  flameRight.position.set(-0.45, 0.96, -2.35);
  flameRight.visible = false;
  bodyGroup.add(flameLeft, flameRight);

  // Steering column + wheel
  const colGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.72, 8);
  const col = new THREE.Mesh(colGeo, darkMat);
  col.position.set(0, 1.0, 0.65);
  col.rotation.x = -0.45;
  const swGeo = new THREE.TorusGeometry(0.26, 0.055, 8, 16);
  const sw = new THREE.Mesh(swGeo, darkMat);
  sw.position.set(0, 1.28, 0.48);
  sw.rotation.x = -0.45;
  bodyGroup.add(col, sw);

  // 4 Wheels (chunky kart tires)
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.44, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.47, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.3 });

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const wheelDefs = [
    { x: 1.12, y: 0.42, z: 1.18, front: true, scale: 0.92 },
    { x: -1.12, y: 0.42, z: 1.18, front: true, scale: 0.92 },
    { x: 1.18, y: 0.48, z: -1.05, front: false, scale: 1.14 },
    { x: -1.18, y: 0.48, z: -1.05, front: false, scale: 1.14 },
  ];

  for (const wd of wheelDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(wd.x, wd.y, wd.z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.scale.setScalar(wd.scale);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.scale.setScalar(wd.scale);
    tire.add(rim);
    pivot.add(tire);
    bodyGroup.add(pivot);
    wheels.push(tire);
    if (wd.front) frontWheelPivots.push(pivot);
  }

  // Drift spark meshes behind rear tires
  const sparkGeo = new THREE.OctahedronGeometry(0.38, 0);
  const sparkMatL = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const sparkMatR = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const sparkLeft = new THREE.Mesh(sparkGeo, sparkMatL);
  sparkLeft.position.set(1.22, 0.32, -1.52);
  sparkLeft.visible = false;
  const sparkRight = new THREE.Mesh(sparkGeo, sparkMatR);
  sparkRight.position.set(-1.22, 0.32, -1.52);
  sparkRight.visible = false;
  bodyGroup.add(sparkLeft, sparkRight);

  // ==================== CRAZY MIDDLE-AGED DRIVER ====================
  const app = racer.appearance;
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.95, -0.15);
  bodyGroup.add(driverGroup);

  const skinMat = makeMat(app.skinColor, 0.65, 0.02);
  const outfitMat = makeMat(app.outfitColor, 0.7, 0.05);
  const outfitAccMat = makeMat(app.outfitAccent, 0.6, 0.08);
  const hairMat = makeMat(app.hairColor, 0.75, 0.05);

  // Torso (slightly pudgy dad/mom bod proportion!)
  const torsoScale = racer.weightClass === 'Heavy' ? 1.18 : racer.weightClass === 'Light' ? 0.92 : 1.04;
  const torsoGeo = new THREE.CylinderGeometry(0.42 * torsoScale, 0.52 * torsoScale, 0.92, 12);
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  torso.position.set(0, 0.44, 0);
  driverGroup.add(torso);

  // Outfit accents (collar / suspenders / gold chain / tie)
  const collarGeo = new THREE.TorusGeometry(0.32 * torsoScale, 0.09, 8, 14);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, outfitAccMat);
  collar.position.set(0, 0.86, 0);
  driverGroup.add(collar);

  if (app.goldChain) {
    const chainGeo = new THREE.TorusGeometry(0.28, 0.055, 8, 14);
    const chain = new THREE.Mesh(chainGeo, makeMat(0xfacc15, 0.2, 0.85));
    chain.position.set(0, 0.74, 0.34);
    driverGroup.add(chain);
  }
  if (app.tieColor) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.08), makeMat(app.tieColor, 0.5, 0.1));
    tie.position.set(0.05, 0.52, 0.42);
    tie.rotation.z = -0.18;
    driverGroup.add(tie);
  }

  // Arms reaching forward toward steering wheel
  const buildArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.5 * torsoScale, 0.72, 0.08);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.52, 8), outfitMat);
    sleeve.rotation.x = Math.PI / 2 - 0.35;
    sleeve.position.set(-side * 0.08, -0.12, 0.25);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), skinMat);
    hand.position.set(-side * 0.18, -0.26, 0.5);
    arm.add(sleeve, hand);
    return arm;
  };
  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);
  driverGroup.add(leftArm, rightArm);

  // Oversized expressive caricature head!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.32, 0.02);
  driverGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), skinMat);
  headMesh.scale.set(1.0, 1.08, 0.96);
  headGroup.add(headMesh);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.47, -0.02, 0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(-0.47, -0.02, 0);
  headGroup.add(earL, earR);

  if (app.earringColor) {
    const hoopGeo = new THREE.TorusGeometry(0.11, 0.028, 8, 12);
    const eMat = makeMat(app.earringColor, 0.2, 0.7);
    const eL = new THREE.Mesh(hoopGeo, eMat);
    eL.position.set(0.51, -0.17, 0.04);
    eL.rotation.y = Math.PI / 2;
    const eR = new THREE.Mesh(hoopGeo, eMat);
    eR.position.set(-0.51, -0.17, 0.04);
    eR.rotation.y = Math.PI / 2;
    headGroup.add(eL, eR);
  }

  // Nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), skinMat);
  nose.position.set(0, -0.04, 0.47);
  headGroup.add(nose);

  // Eyes (wide crazy eyes!)
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeGeo = new THREE.SphereGeometry(0.11, 10, 10);
  const pupilGeo = new THREE.SphereGeometry(0.055, 8, 8);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, whiteMat);
    eye.position.set(s * 0.18, 0.08, 0.41);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(s * 0.18, 0.08, 0.49);
    headGroup.add(eye, pupil);
  }

  // Big grin
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.08), whiteMat);
  mouth.position.set(0, -0.22, 0.41);
  headGroup.add(mouth);

  // Mustache (Big Rick!)
  if (app.mustache) {
    const stacheMat = makeMat(0x5c3a21, 0.8, 0.05);
    const stacheL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 8), stacheMat);
    stacheL.rotation.z = Math.PI / 2 + 0.25;
    stacheL.position.set(0.16, -0.12, 0.46);
    const stacheR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 8), stacheMat);
    stacheR.rotation.z = Math.PI / 2 - 0.25;
    stacheR.position.set(-0.16, -0.12, 0.46);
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

    const frameMat = makeMat(frameColor, 0.3, 0.4);
    const lensMat = new THREE.MeshStandardMaterial({
      color: lensColor,
      roughness: 0.1,
      metalness: app.glasses === 'mirror' ? 0.85 : 0.2,
      transparent: app.glasses !== 'mirror',
      opacity: app.glasses === 'thick' ? 0.55 : 0.72,
    });

    if (app.glasses === 'mirror') {
      const visorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.12), lensMat);
      visorGlass.position.set(0, 0.1, 0.46);
      headGroup.add(visorGlass);
    } else {
      const rimSize = app.glasses === 'thick' ? 0.19 : 0.16;
      const gY = app.glasses === 'aviator' ? 0.34 : 0.09; // Gary perches aviators on his forehead!
      const gZ = app.glasses === 'aviator' ? 0.38 : 0.47;
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rimSize, 0.032, 8, 14), frameMat);
        ring.position.set(s * 0.2, gY, gZ);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(rimSize * 0.88, 12), lensMat);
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
    // Barb's gigantic towering 80s curly blonde perm!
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
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), hairMat);
      puff.position.set(x, y, z);
      headGroup.add(puff);
    }
  } else if (app.hairStyle === 'combover') {
    // Gary's side hair + dramatic windblown comb-over wing!
    for (const s of [-1, 1]) {
      const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), hairMat);
      sideHair.scale.set(0.6, 0.8, 1.3);
      sideHair.position.set(s * 0.44, 0.12, -0.1);
      headGroup.add(sideHair);
    }
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), hairMat);
    backHair.position.set(0, 0.08, -0.26);
    headGroup.add(backHair);

    combOver = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 8), hairMat);
    combOver.rotation.z = -1.25;
    combOver.rotation.x = -0.35;
    combOver.position.set(0.18, 0.58, -0.04);
    headGroup.add(combOver);
  } else if (app.hairStyle === 'curlers') {
    // Brenda's messy hair + giant pink foam curlers!
    const baseHair = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), hairMat);
    baseHair.position.set(0, 0.12, -0.14);
    headGroup.add(baseHair);

    const curlerMat = makeMat(app.curlerColor ?? 0xff5ca8, 0.65, 0.05);
    const curlerGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.34, 10);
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
    // Big Rick's spiky salt-and-pepper hair
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.49, 12, 10), hairMat);
    cap.position.set(0, 0.14, -0.1);
    headGroup.add(cap);
    const spikeGeo = new THREE.ConeGeometry(0.14, 0.42, 6);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set(Math.sin(a) * 0.26, 0.54 + (i % 2) * 0.08, Math.cos(a) * 0.22 - 0.08);
      sp.rotation.z = -Math.sin(a) * 0.55;
      sp.rotation.x = Math.cos(a) * 0.35;
      headGroup.add(sp);
    }
  } else if (app.hairStyle === 'visor') {
    // Linda's spiky frosted tips + GIANT translucent hot-pink sun visor!
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.47, 12, 10), hairMat);
    cap.position.set(0, 0.16, -0.1);
    headGroup.add(cap);
    const spikeGeo = new THREE.ConeGeometry(0.12, 0.36, 6);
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
      roughness: 0.15,
      metalness: 0.1,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.075, 8, 18), visorMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.26, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 0.06, 16, 1, false, -0.9, 1.8), visorMat);
    brim.position.set(0, 0.24, 0.32);
    brim.rotation.x = 0.12;
    headGroup.add(band, brim);
  } else if (app.hairStyle === 'ponytail') {
    // Uncle Vern's balding crown + slicked back gray ponytail!
    const rimHair = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.13, 8, 16), hairMat);
    rimHair.rotation.x = Math.PI / 2;
    rimHair.position.set(0, 0.06, -0.05);
    headGroup.add(rimHair);

    ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 8), hairMat);
    ponytail.rotation.x = -Math.PI / 2 - 0.35;
    ponytail.position.set(0, -0.02, -0.68);
    headGroup.add(ponytail);
  } else if (app.hairStyle === 'afro') {
    // Debra's giant frizzy dark curly hair + neon lime-green sweatband!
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
      new THREE.TorusGeometry(0.47, 0.095, 8, 18),
      makeMat(app.sweatbandColor ?? 0x84cc16, 0.8, 0.02),
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.25, 0.04);
    headGroup.add(band);
  } else if (app.hairStyle === 'tufts') {
    // Carl's shiny bald head + wild frizzy Einstein side-tufts sticking out!
    const tuftGeo = new THREE.ConeGeometry(0.22, 0.56, 7);
    for (const s of [-1, 1]) {
      const t1 = new THREE.Mesh(tuftGeo, hairMat);
      t1.position.set(s * 0.58, 0.14, -0.06);
      t1.rotation.z = -s * 1.35;
      const t2 = new THREE.Mesh(tuftGeo, hairMat);
      t2.position.set(s * 0.54, 0.28, -0.16);
      t2.rotation.z = -s * 1.05;
      headGroup.add(t1, t2);
    }
    const backTuft = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), hairMat);
    backTuft.position.set(0, 0.04, -0.35);
    headGroup.add(backTuft);
  }

  // ==================== BULLET BILL TRANSFORMATION MESH ====================
  const bulletBillGroup = new THREE.Group();
  bulletBillGroup.visible = false;
  const bbBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.55 });
  const bbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const bbFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
  const bbCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const bbCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.6, 16), bbBodyMat);
  bbCyl.rotation.x = Math.PI / 2;
  bbCyl.position.set(0, 1.55, -0.1);
  const bbNose = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 12), bbBodyMat);
  bbNose.position.set(0, 1.55, 1.7);
  const bbTailRing = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.15, 0.5, 16), chromeMat);
  bbTailRing.rotation.x = Math.PI / 2;
  bbTailRing.position.set(0, 1.55, -1.95);
  const bbFlame = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.8, 10), bbFlameMat);
  bbFlame.rotation.x = -Math.PI / 2;
  bbFlame.position.set(0, 1.55, -3.9);
  const bbCore = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 8), bbCoreMat);
  bbCore.rotation.x = -Math.PI / 2;
  bbCore.position.set(0, 1.55, -3.1);

  // Angry white eyes & clenched fists on the sides of Bullet Bill
  for (const s of [-1, 1]) {
    const bEye = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), bbWhiteMat);
    bEye.scale.set(0.35, 0.85, 1.15);
    bEye.position.set(s * 1.26, 1.85, 1.1);
    const bPupil = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), pupilMat);
    bPupil.position.set(s * 1.37, 1.82, 1.25);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), bbWhiteMat);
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
      // Bullet Bill swap!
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

      // Wheel spin & front wheel steering
      wheelAngle += p.speed * p.dt * 2.0;
      for (const w of wheels) w.rotation.x = wheelAngle;
      for (const piv of frontWheelPivots) {
        piv.rotation.y = THREE.MathUtils.lerp(piv.rotation.y, p.steer * 0.42, 0.28);
      }

      // Visual drift slide yaw + spinout + Trick Jump 360° celebratory spin!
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

      // Pitch along hills/ramps + Trick Jump nose-up flair
      const targetPitch = p.trickTimer > 0 ? -0.35 * Math.sin((p.trickTimer / 0.55) * Math.PI) : p.slopePitch;
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetPitch, 0.2);

      // Driver lean, head bob & celebratory arms on jumps/boosts/tricks
      driverGroup.rotation.z = THREE.MathUtils.lerp(driverGroup.rotation.z, -p.steer * 0.22 - p.driftDir * 0.16, 0.2);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, p.steer * 0.35, 0.2);
      headGroup.position.y = 1.32 + Math.sin(p.time * 14) * Math.min(0.05, Math.abs(p.speed) * 0.0012);

      const armRaise = !p.isGrounded || p.isBoosting || p.spinoutTimer > 0 || p.trickTimer > 0 ? -1.15 : 0;
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, armRaise, 0.25);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, armRaise, 0.25);

      // Flapping comb-over / swaying ponytail!
      if (combOver) {
        combOver.rotation.z = -1.25 + Math.sin(p.time * 22) * Math.min(0.28, Math.abs(p.speed) * 0.006);
      }
      if (ponytail) {
        ponytail.rotation.y = Math.sin(p.time * 15) * Math.min(0.35, Math.abs(p.speed) * 0.008);
      }

      // Shrink scale (Lightning) & Flat Squish (Thwomp!)
      const targetXZ = p.shrinkTimer > 0 ? 0.54 : p.squishTimer > 0 ? 1.3 : 1.0;
      const targetY = p.squishTimer > 0 ? 0.28 : p.shrinkTimer > 0 ? 0.54 : 1.0;
      root.scale.x = THREE.MathUtils.lerp(root.scale.x, targetXZ, 0.2);
      root.scale.z = THREE.MathUtils.lerp(root.scale.z, targetXZ, 0.2);
      root.scale.y = THREE.MathUtils.lerp(root.scale.y, targetY, 0.24);

      // Drift sparks (Blue -> Orange -> Purple/Pink Ultra!)
      if (p.driftTier > 0 && p.isGrounded) {
        const sparkColor =
          p.driftTier === 1 ? 0x38bdf8 :
          p.driftTier === 2 ? 0xf97316 : 0xe879f9;
        (sparkLeft.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        (sparkRight.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        sparkLeft.visible = true;
        sparkRight.visible = true;
        const sc = 0.78 + p.driftTier * 0.3 + Math.sin(p.time * 42) * 0.22;
        sparkLeft.scale.setScalar(sc);
        sparkRight.scale.setScalar(sc);
        sparkLeft.rotation.y += p.dt * 14;
        sparkRight.rotation.y -= p.dt * 14;
      } else {
        sparkLeft.visible = false;
        sparkRight.visible = false;
      }

      // Boost exhaust flames
      flameLeft.visible = p.isBoosting;
      flameRight.visible = p.isBoosting;
      if (p.isBoosting) {
        const fScale = 0.95 + Math.sin(p.time * 58) * 0.3;
        flameLeft.scale.set(1, 1, fScale);
        flameRight.scale.set(1, 1, fScale);
      }

      // Super Star rainbow glow
      if (p.starTimer > 0) {
        const hue = (p.time * 2.8) % 1;
        for (const m of starMaterials) {
          m.emissive.setHSL(hue, 0.95, 0.45);
          m.emissiveIntensity = 0.88;
        }
      } else if (p.hitFlash > 0) {
        const flash = Math.sin(p.time * 45) > 0 ? 0.5 : 0;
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
