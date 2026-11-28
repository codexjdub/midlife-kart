import * as THREE from 'three';
import { TrackSpline } from './TrackSpline';
import { TrackConfig } from '../data/tracks';

export interface BoostPadInstance {
  t: number;
  lateral: number; // world units
  position: THREE.Vector3;
  radius: number;
}

export interface RampInstance {
  t: number;
  lateral: number;
  position: THREE.Vector3;
  radius: number;
}

export interface CoinInstance {
  id: number;
  position: THREE.Vector3;
  mesh: THREE.Mesh;
  active: boolean;
  respawnTimer: number;
}

export interface BuiltTrack {
  group: THREE.Group;
  boostPads: BoostPadInstance[];
  ramps: RampInstance[];
  coins: CoinInstance[];
  startLights: THREE.MeshStandardMaterial[];
  updateVisuals: (time: number, dt: number) => void;
  dispose: () => void;
}

function createSkyTexture(topHex: string, bottomHex: string, stars = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.65, bottomHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (stars) {
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 440;
      const r = Math.random() * 1.4 + 0.5;
      ctx.fillStyle = i % 7 === 0 ? '#fde047' : i % 11 === 0 ? '#f472b6' : '#ffffff';
      ctx.globalAlpha = Math.random() * 0.7 + 0.3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Stylized fluffy cartoon clouds
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 24; i++) {
      const cx = Math.random() * 1024;
      const cy = 70 + Math.random() * 190;
      const w = 44 + Math.random() * 55;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, w * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture(config: TrackConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (config.id === 'rainbow') {
    const bands = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#ec4899'];
    const bandW = 512 / bands.length;
    bands.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.fillRect(idx * bandW, 0, bandW + 1, 512);
    });
    // Translucent neon grid + disco tiles
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    // Edge glow lines
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(0, 0, 14, 512);
    ctx.fillRect(498, 0, 14, 512);
  } else if (config.id === 'beach') {
    ctx.fillStyle = '#c89f74';
    ctx.fillRect(0, 0, 512, 512);
    // Boardwalk planks
    ctx.strokeStyle = 'rgba(92, 60, 32, 0.35)';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(10, 0, 10, 512);
    ctx.fillRect(492, 0, 10, 512);
  } else {
    ctx.fillStyle = config.roadColor;
    ctx.fillRect(0, 0, 512, 512);
    // Subtle asphalt speckle
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    // Shoulder lines
    ctx.fillStyle = config.id === 'superstore' ? '#facc15' : '#f8fafc';
    ctx.fillRect(12, 0, 10, 512);
    ctx.fillRect(490, 0, 10, 512);
    // Dashed center line
    ctx.fillStyle = config.id === 'superstore' ? '#facc15' : '#fde047';
    for (let y = 20; y < 512; y += 128) {
      ctx.fillRect(250, y, 12, 68);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurbTexture(colA: string, colB: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = colA;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = colB;
  ctx.fillRect(0, 64, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBoostTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#facc15');
  grad.addColorStop(0.5, '#f97316');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 50; y <= 210; y += 75) {
    ctx.beginPath();
    ctx.moveTo(24, y + 26);
    ctx.lineTo(64, y - 16);
    ctx.lineTo(104, y + 26);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#111827';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(title: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#e63946');
  grad.addColorStop(0.5, '#f77f00');
  grad.addColorStop(1, '#e63946');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 66, 464);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRibbonGeometry(
  spline: TrackSpline,
  leftOffsetFn: (halfWidth: number) => number,
  rightOffsetFn: (halfWidth: number) => number,
  yOffset: number,
  vRepeatTotal: number,
): THREE.BufferGeometry {
  const frames = spline.frames;
  const n = frames.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const f = frames[i % n];
    const lOff = leftOffsetFn(f.halfWidth);
    const rOff = rightOffsetFn(f.halfWidth);
    const v = (i / n) * vRepeatTotal;

    const pL = f.position.clone().addScaledVector(f.right, lOff);
    const pR = f.position.clone().addScaledVector(f.right, rOff);
    pL.y += yOffset;
    pR.y += yOffset;

    positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
    normals.push(f.normal.x, f.normal.y, f.normal.z, f.normal.x, f.normal.y, f.normal.z);
    uvs.push(0, v, 1, v);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Counter-clockwise winding when viewed from +Y (upward-facing road & curbs)
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildTrackScene(spline: TrackSpline, scene: THREE.Scene): BuiltTrack {
  const config = spline.config;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // Sky dome
  const skyTex = createSkyTexture(config.skyTop, config.skyBottom, config.id === 'rainbow');
  disposables.push(skyTex);
  const skyGeo = new THREE.SphereGeometry(950, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  disposables.push(skyGeo, skyMat);
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  scene.fog = new THREE.Fog(config.fogColor, config.fogNear, config.fogFar);

  // Ground / ocean plane (skip for Rainbow Road floating in space)
  if (config.id !== 'rainbow') {
    const groundGeo = new THREE.PlaneGeometry(1800, 1800);
    const groundMat = new THREE.MeshLambertMaterial({ color: config.groundColor });
    disposables.push(groundGeo, groundMat);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(110, -0.35, 0);
    ground.receiveShadow = true;
    group.add(ground);

    if (config.id === 'beach') {
      const seaGeo = new THREE.PlaneGeometry(2400, 2400);
      const seaMat = new THREE.MeshLambertMaterial({ color: 0x0ea5e9 });
      disposables.push(seaGeo, seaMat);
      const sea = new THREE.Mesh(seaGeo, seaMat);
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(110, -1.2, 0);
      group.add(sea);
      // Shrink sand island so ocean surrounds the beach
      ground.scale.set(0.36, 0.36, 1);
      ground.position.set(110, -0.25, -20);
    }
  }

  // Main road ribbon
  const roadTex = createRoadTexture(config);
  disposables.push(roadTex);
  const roadGeo = buildRibbonGeometry(
    spline,
    (hw) => -hw,
    (hw) => hw,
    0.05,
    Math.round(spline.totalLength / 18),
  );
  const roadMat =
    config.id === 'rainbow'
      ? new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.25,
          metalness: 0.2,
          emissive: 0x221133,
          emissiveIntensity: 0.45,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.85,
          metalness: 0.05,
        });
  disposables.push(roadGeo, roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Curbs on both edges
  const curbTex = createCurbTexture(config.curbA, config.curbB);
  disposables.push(curbTex);
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.7 });
  disposables.push(curbMat);
  const curbRepeat = Math.round(spline.totalLength / 6);
  const leftCurbGeo = buildRibbonGeometry(spline, (hw) => -hw - 1.5, (hw) => -hw, 0.12, curbRepeat);
  const rightCurbGeo = buildRibbonGeometry(spline, (hw) => hw, (hw) => hw + 1.5, 0.12, curbRepeat);
  disposables.push(leftCurbGeo, rightCurbGeo);
  group.add(new THREE.Mesh(leftCurbGeo, curbMat));
  group.add(new THREE.Mesh(rightCurbGeo, curbMat));

  // Off-road shoulder skirt (for elevated non-rainbow sections)
  if (config.id !== 'rainbow') {
    const skirtMat = new THREE.MeshLambertMaterial({ color: config.groundColor });
    disposables.push(skirtMat);
    const leftSkirt = buildRibbonGeometry(spline, (hw) => -hw - 22, (hw) => -hw - 1.4, -0.05, 12);
    const rightSkirt = buildRibbonGeometry(spline, (hw) => hw + 1.4, (hw) => hw + 22, -0.05, 12);
    disposables.push(leftSkirt, rightSkirt);
    group.add(new THREE.Mesh(leftSkirt, skirtMat));
    group.add(new THREE.Mesh(rightSkirt, skirtMat));
  }

  // Guardrails (posts + rail bars on closed sections)
  const postGeo = new THREE.BoxGeometry(0.45, 1.5, 0.45);
  const postMat = new THREE.MeshStandardMaterial({
    color: config.id === 'rainbow' ? 0xfde047 : 0xe2e8f0,
    roughness: 0.4,
    metalness: 0.3,
  });
  disposables.push(postGeo, postMat);

  const guardPositions: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < spline.frames.length; i += 4) {
    const f = spline.frames[i];
    if (f.openEdge) continue;
    const wallDist = f.halfWidth + (config.id === 'rainbow' ? 1.5 : config.offroadWidth * 0.55);
    for (const side of [-1, 1]) {
      const p = f.position.clone().addScaledVector(f.right, side * wallDist);
      dummy.position.set(p.x, p.y + 0.75, p.z);
      dummy.rotation.set(0, Math.atan2(f.tangent.x, f.tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      guardPositions.push(dummy.matrix.clone());
    }
  }
  if (guardPositions.length > 0) {
    const postInst = new THREE.InstancedMesh(postGeo, postMat, guardPositions.length);
    guardPositions.forEach((m, idx) => postInst.setMatrixAt(idx, m));
    postInst.instanceMatrix.needsUpdate = true;
    group.add(postInst);
  }

  // Start/Finish Checker Strip & Overhead Gantry with Countdown Lights
  const startFrame = spline.frames[0];
  const startYaw = Math.atan2(startFrame.tangent.x, startFrame.tangent.z);
  const checkerTex = createCheckerTexture();
  disposables.push(checkerTex);
  const startLineGeo = new THREE.PlaneGeometry(startFrame.halfWidth * 2, 5.2);
  const startLineMat = new THREE.MeshBasicMaterial({ map: checkerTex });
  disposables.push(startLineGeo, startLineMat);
  const startLine = new THREE.Mesh(startLineGeo, startLineMat);
  startLine.position.copy(startFrame.position).add(new THREE.Vector3(0, 0.14, 0));
  startLine.rotation.order = 'YXZ';
  startLine.rotation.y = startYaw;
  startLine.rotation.x = -Math.PI / 2;
  group.add(startLine);

  const gantry = new THREE.Group();
  gantry.position.copy(startFrame.position);
  gantry.rotation.y = startYaw;

  const pillarGeo = new THREE.CylinderGeometry(0.65, 0.85, 13, 12);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.3, roughness: 0.4 });
  disposables.push(pillarGeo, pillarMat);
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-startFrame.halfWidth - 1.2, 6.5, 0);
  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(startFrame.halfWidth + 1.2, 6.5, 0);
  gantry.add(leftPillar, rightPillar);

  const bannerTex = createBannerTexture(config.name);
  disposables.push(bannerTex);
  const bannerGeo = new THREE.BoxGeometry(startFrame.halfWidth * 2 + 3.4, 3.2, 1.1);
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.35 });
  disposables.push(bannerGeo, bannerMat);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 12.2, 0);
  gantry.add(banner);

  // 3 Countdown Traffic Lights hanging under gantry
  const startLights: THREE.MeshStandardMaterial[] = [];
  const housingGeo = new THREE.BoxGeometry(6.8, 1.8, 1.3);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
  disposables.push(housingGeo, housingMat);
  const housing = new THREE.Mesh(housingGeo, housingMat);
  housing.position.set(0, 9.6, 0);
  gantry.add(housing);

  const bulbGeo = new THREE.SphereGeometry(0.55, 14, 14);
  disposables.push(bulbGeo);
  for (let i = 0; i < 3; i++) {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    disposables.push(bulbMat);
    startLights.push(bulbMat);
    const bulbFront = new THREE.Mesh(bulbGeo, bulbMat);
    bulbFront.position.set((1 - i) * 2.0, 9.6, -0.65);
    const bulbBack = new THREE.Mesh(bulbGeo, bulbMat);
    bulbBack.position.set((1 - i) * 2.0, 9.6, 0.65);
    gantry.add(bulbFront, bulbBack);
  }
  group.add(gantry);

  // Boost Pads
  const boostTex = createBoostTexture();
  disposables.push(boostTex);
  const boostMat = new THREE.MeshBasicMaterial({ map: boostTex, side: THREE.DoubleSide });
  disposables.push(boostMat);
  const boostPads: BoostPadInstance[] = [];

  for (const bp of config.boostPads) {
    const frame = spline.getFrameAtT(bp.t);
    const lat = bp.lateral * frame.halfWidth;
    const pos = frame.position.clone().addScaledVector(frame.right, lat);
    const padGeo = new THREE.PlaneGeometry(4.4, bp.length ?? 9.5);
    disposables.push(padGeo);
    const mesh = new THREE.Mesh(padGeo, boostMat);
    mesh.position.copy(pos).add(new THREE.Vector3(0, 0.16, 0));
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);

    boostPads.push({ t: bp.t, lateral: lat, position: pos, radius: 4.5 });
  }

  // Jump Ramps
  const ramps: RampInstance[] = [];
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const rampStripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  disposables.push(rampMat, rampStripeMat);

  for (const rDef of config.ramps) {
    const frame = spline.getFrameAtT(rDef.t);
    const lat = rDef.lateral * frame.halfWidth;
    const pos = frame.position.clone().addScaledVector(frame.right, lat);

    const rampGroup = new THREE.Group();
    rampGroup.position.copy(pos);
    rampGroup.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);

    // Wedge box tilted upward along +Z (forward)
    const wedgeGeo = new THREE.BoxGeometry(7.2, 0.6, 7.5);
    disposables.push(wedgeGeo);
    const wedge = new THREE.Mesh(wedgeGeo, rampMat);
    wedge.position.set(0, 0.7, 0);
    wedge.rotation.x = -0.22;
    rampGroup.add(wedge);

    const stripeGeo = new THREE.BoxGeometry(6.6, 0.12, 1.0);
    disposables.push(stripeGeo);
    const stripe = new THREE.Mesh(stripeGeo, rampStripeMat);
    stripe.position.set(0, 1.5, 2.5);
    stripe.rotation.x = -0.22;
    rampGroup.add(stripe);

    group.add(rampGroup);
    ramps.push({ t: rDef.t, lateral: lat, position: pos, radius: 4.6 });
  }

  // Collectible Coins
  const coins: CoinInstance[] = [];
  const coinGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.25, 16);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.4,
    metalness: 0.7,
    roughness: 0.2,
  });
  disposables.push(coinGeo, coinMat);

  let coinId = 0;
  for (const line of config.coinLines) {
    for (let k = 0; k < line.count; k++) {
      const t = (line.tStart + k * 0.0085) % 1;
      const frame = spline.getFrameAtT(t);
      const pos = frame.position
        .clone()
        .addScaledVector(frame.right, line.lateral * frame.halfWidth);
      pos.y += 1.25;
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.position.copy(pos);
      group.add(mesh);
      coins.push({ id: coinId++, position: pos, mesh, active: true, respawnTimer: 0 });
    }
  }

  // Track-specific scenery props
  const animatedProps: THREE.Object3D[] = [];
  buildTrackScenery(spline, group, disposables, animatedProps);

  scene.add(group);

  return {
    group,
    boostPads,
    ramps,
    coins,
    startLights,
    updateVisuals: (time: number, dt: number) => {
      boostTex.offset.y = -(time * 2.2) % 1;
      for (const c of coins) {
        if (!c.active) {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.active = true;
            c.mesh.visible = true;
          }
        } else {
          c.mesh.rotation.y = time * 3.2 + c.id * 0.5;
          c.mesh.position.y = c.position.y + Math.sin(time * 4 + c.id) * 0.2;
        }
      }
      for (const p of animatedProps) {
        p.rotation.z += dt * 0.5;
      }
    },
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}

function buildTrackScenery(
  spline: TrackSpline,
  group: THREE.Group,
  disposables: { dispose: () => void }[],
  animatedProps: THREE.Object3D[],
) {
  const theme = spline.config.id;
  const frames = spline.frames;

  if (theme === 'suburbia') {
    // Stylized trees, suburban houses, and pink lawn flamingos!
    const trunkGeo = new THREE.CylinderGeometry(0.6, 0.9, 5, 7);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7c4a2d });
    const leafGeo = new THREE.ConeGeometry(3.5, 7.5, 7);
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x2d8a39 });
    const houseGeo = new THREE.BoxGeometry(11, 8, 9);
    const roofGeo = new THREE.ConeGeometry(8.5, 4.5, 4);
    const flamingoGeo = new THREE.ConeGeometry(0.65, 2.2, 6);
    const flamingoMat = new THREE.MeshStandardMaterial({ color: 0xff5ca8, roughness: 0.4 });
    disposables.push(trunkGeo, trunkMat, leafGeo, leafMat, houseGeo, roofGeo, flamingoGeo, flamingoMat);

    const houseColors = [0xfef3c7, 0xdbeafe, 0xfce7f3, 0xe2e8f0];
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x991b1b });
    disposables.push(roofMat);

    for (let i = 6; i < frames.length; i += 14) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 16 + ((i * 7) % 14);
        const pos = f.position.clone().addScaledVector(f.right, side * dist);

        // Make sure prop isn't on another part of the road
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

        if ((i + (side > 0 ? 1 : 0)) % 3 === 0) {
          // Suburban house
          const hMat = new THREE.MeshLambertMaterial({ color: houseColors[i % houseColors.length] });
          disposables.push(hMat);
          const house = new THREE.Group();
          house.position.set(pos.x, pos.y + 4, pos.z);
          house.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
          const body = new THREE.Mesh(houseGeo, hMat);
          const roof = new THREE.Mesh(roofGeo, roofMat);
          roof.position.y = 6.2;
          roof.rotation.y = Math.PI / 4;
          house.add(body, roof);
          group.add(house);
        } else {
          // Tree + pink lawn flamingo
          const tree = new THREE.Group();
          tree.position.set(pos.x, pos.y, pos.z);
          const trunk = new THREE.Mesh(trunkGeo, trunkMat);
          trunk.position.y = 2.5;
          const leaves = new THREE.Mesh(leafGeo, leafMat);
          leaves.position.y = 7.5;
          tree.add(trunk, leaves);
          group.add(tree);

          if (i % 2 === 0) {
            const fl = new THREE.Mesh(flamingoGeo, flamingoMat);
            const fp = f.position.clone().addScaledVector(f.right, side * (f.halfWidth + 5.5));
            fl.position.set(fp.x, fp.y + 1.1, fp.z);
            group.add(fl);
          }
        }
      }
    }
  } else if (theme === 'superstore') {
    // Parking lot light poles, warehouse buildings & shopping cart corrals
    const poleGeo = new THREE.CylinderGeometry(0.28, 0.38, 16, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 });
    const lampGeo = new THREE.BoxGeometry(2.8, 0.6, 1.2);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const storeGeo = new THREE.BoxGeometry(26, 14, 18);
    const storeMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const stripeGeo = new THREE.BoxGeometry(26.4, 2.2, 18.4);
    disposables.push(poleGeo, poleMat, lampGeo, lampMat, storeGeo, storeMat, stripeMat, stripeGeo);

    for (let i = 10; i < frames.length; i += 18) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 14;
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 7) continue;

        const poleGroup = new THREE.Group();
        poleGroup.position.set(pos.x, pos.y, pos.z);
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.y = 8;
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.y = 16;
        poleGroup.add(pole, lamp);
        group.add(poleGroup);

        if (i % 36 === 10 && side === 1) {
          const storePos = f.position.clone().addScaledVector(f.right, side * (f.halfWidth + 32));
          const p2 = spline.project(storePos);
          if (Math.abs(p2.lateral) > p2.frame.halfWidth + 16) {
            const store = new THREE.Group();
            store.position.set(storePos.x, storePos.y + 7, storePos.z);
            store.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
            store.add(new THREE.Mesh(storeGeo, storeMat));
            const st = new THREE.Mesh(stripeGeo, stripeMat);
            st.position.y = 4.5;
            store.add(st);
            group.add(store);
          }
        }
      }
    }
  } else if (theme === 'beach') {
    // Palm trees & colorful beach umbrellas
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.75, 10, 7);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x9c6644 });
    const frondGeo = new THREE.ConeGeometry(4.5, 2.2, 6);
    const frondMat = new THREE.MeshLambertMaterial({ color: 0x16a34a });
    const umbGeo = new THREE.ConeGeometry(3.5, 1.6, 8);
    const umbColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899];
    disposables.push(trunkGeo, trunkMat, frondGeo, frondMat, umbGeo);

    for (let i = 8; i < frames.length; i += 14) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 14 + ((i * 5) % 12);
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

        if (i % 2 === 0) {
          const palm = new THREE.Group();
          palm.position.set(pos.x, pos.y, pos.z);
          const trunk = new THREE.Mesh(trunkGeo, trunkMat);
          trunk.position.y = 5;
          trunk.rotation.z = side * 0.14;
          const fronds = new THREE.Mesh(frondGeo, frondMat);
          fronds.position.set(-side * 0.8, 10.2, 0);
          palm.add(trunk, fronds);
          group.add(palm);
        } else {
          const uMat = new THREE.MeshLambertMaterial({ color: umbColors[i % umbColors.length] });
          disposables.push(uMat);
          const umb = new THREE.Mesh(umbGeo, uMat);
          umb.position.set(pos.x, pos.y + 3.2, pos.z);
          group.add(umb);
        }
      }
    }
  } else if (theme === 'rainbow') {
    // Giant glowing neon rings arching over Rainbow Road + floating disco stars!
    const ringColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xec4899];
    const ringGeo = new THREE.TorusGeometry(18, 0.75, 10, 32);
    const starGeo = new THREE.OctahedronGeometry(3.2, 0);
    disposables.push(ringGeo, starGeo);

    for (let i = 20; i < frames.length; i += 44) {
      const f = frames[i];
      const rMat = new THREE.MeshBasicMaterial({ color: ringColors[(i / 4) % ringColors.length | 0] });
      disposables.push(rMat);
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.copy(f.position).add(new THREE.Vector3(0, 6, 0));
      ring.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
      group.add(ring);
      animatedProps.push(ring);
    }

    for (let i = 0; i < 45; i++) {
      const f = frames[(i * 11) % frames.length];
      const sMat = new THREE.MeshBasicMaterial({ color: ringColors[i % ringColors.length] });
      disposables.push(sMat);
      const star = new THREE.Mesh(starGeo, sMat);
      const side = i % 2 === 0 ? 1 : -1;
      const dist = f.halfWidth + 28 + (i % 5) * 14;
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      star.position.set(pos.x, pos.y + ((i % 7) - 3) * 8, pos.z);
      group.add(star);
      animatedProps.push(star);
    }
  }
}
