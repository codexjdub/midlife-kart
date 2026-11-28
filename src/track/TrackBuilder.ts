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
  temporary?: boolean;
  life?: number;
  vel?: THREE.Vector3;
  groundY?: number;
}

export interface ThwompInstance {
  basePos: THREE.Vector3;
  currentY: number;
  phase: number;
  isSlammed: boolean;
  mesh: THREE.Group;
  eyeMat: THREE.MeshBasicMaterial;
  radius: number;
}

export interface LakituRig {
  group: THREE.Group;
  lights: THREE.MeshStandardMaterial[];
  setVisible: (v: boolean) => void;
}

export interface BuiltTrack {
  group: THREE.Group;
  boostPads: BoostPadInstance[];
  ramps: RampInstance[];
  coins: CoinInstance[];
  thwomps: ThwompInstance[];
  startLights: THREE.MeshStandardMaterial[];
  lakitu: LakituRig;
  spawnSpilledCoins: (origin: THREE.Vector3, groundY: number, count: number) => void;
  updateVisuals: (time: number, dt: number) => void;
  dispose: () => void;
}

function createSkyTexture(topHex: string, bottomHex: string, theme: TrackConfig['id']): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.68, bottomHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (theme === 'rainbow_road') {
    // Cosmic nebula wash
    const neb = ctx.createRadialGradient(320, 220, 20, 320, 220, 340);
    neb.addColorStop(0, 'rgba(236, 72, 153, 0.25)');
    neb.addColorStop(0.5, 'rgba(59, 130, 246, 0.14)');
    neb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 820; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 460;
      const r = Math.random() * 1.6 + 0.45;
      ctx.fillStyle = i % 6 === 0 ? '#fde047' : i % 9 === 0 ? '#f472b6' : i % 13 === 0 ? '#38bdf8' : '#ffffff';
      ctx.globalAlpha = Math.random() * 0.7 + 0.3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'bowsers_castle') {
    // Glowing volcanic ash clouds & embers
    for (let i = 0; i < 36; i++) {
      const cx = Math.random() * 1024;
      const cy = 120 + Math.random() * 260;
      const w = 65 + Math.random() * 90;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(153, 27, 27, 0.38)' : 'rgba(234, 88, 12, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, w * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Bright puffy Mario-world cartoon clouds
    for (let i = 0; i < 28; i++) {
      const cx = Math.random() * 1024;
      const cy = 75 + Math.random() * 180;
      const w = 42 + Math.random() * 52;
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, w * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - w * 0.45, cy + 5, w * 0.55, w * 0.28, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.45, cy + 4, w * 0.58, w * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const sq = 64;
  for (let y = 0; y < 256; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#4fc334' : '#3ea927';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 42);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLavaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 12 + Math.random() * 28;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.45, '#f97316');
    g.addColorStop(1, 'rgba(153, 27, 27, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture(config: TrackConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (config.id === 'rainbow_road') {
    const bands = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'];
    const bandW = 512 / bands.length;
    bands.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.fillRect(idx * bandW, 0, bandW + 1, 512);
    });
    // Translucent prism grid + sparkles
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(Math.random() * 480 + 16, Math.random() * 512, 6, 6);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(0, 0, 14, 512);
    ctx.fillRect(498, 0, 14, 512);
  } else if (config.id === 'koopa_beach') {
    ctx.fillStyle = '#e5c07b';
    ctx.fillRect(0, 0, 512, 512);
    // Warm beach track sand + subtle tire ruts
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(180,120,50,0.12)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
    }
    ctx.fillStyle = 'rgba(180, 130, 70, 0.18)';
    ctx.fillRect(96, 0, 48, 512);
    ctx.fillRect(368, 0, 48, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(10, 0, 10, 512);
    ctx.fillRect(492, 0, 10, 512);
  } else if (config.id === 'bowsers_castle') {
    // Dark castle stone blocks with fiery orange edge trim
    ctx.fillStyle = '#2d2936';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#18151f';
    ctx.lineWidth = 6;
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (row % 2) * 64;
      for (let x = offset; x < 512; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 64);
        ctx.stroke();
      }
    }
    // Glowing fiery edge trim & center brass studs
    ctx.fillStyle = '#f97316';
    ctx.fillRect(10, 0, 12, 512);
    ctx.fillRect(490, 0, 12, 512);
    ctx.fillStyle = '#fb923c';
    for (let y = 24; y < 512; y += 128) {
      ctx.fillRect(248, y, 16, 62);
    }
  } else {
    // Mario Circuit crisp race asphalt
    ctx.fillStyle = config.roadColor;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.065)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, 0, 12, 512);
    ctx.fillRect(486, 0, 12, 512);
    ctx.fillStyle = '#fde047';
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
  // Classic Mario Kart rainbow-fire chevron boost pad!
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.35, '#22c55e');
  grad.addColorStop(0.7, '#facc15');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 48; y <= 212; y += 76) {
    ctx.beginPath();
    ctx.moveTo(22, y + 26);
    ctx.lineTo(64, y - 18);
    ctx.lineTo(106, y + 26);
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
      ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#ffffff' : '#111827';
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
  grad.addColorStop(0, '#dc2626');
  grad.addColorStop(0.5, '#facc15');
  grad.addColorStop(1, '#2563eb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Checkered top/bottom borders
  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = (x / 16) % 2 === 0 ? '#ffffff' : '#0f172a';
    ctx.fillRect(x, 0, 16, 14);
    ctx.fillRect(x, 114, 16, 14);
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(title.toUpperCase(), 256, 66, 464);
  ctx.fillStyle = '#111827';
  ctx.fillText(title.toUpperCase(), 256, 66, 464);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createQBlockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.fillStyle = '#78350f';
  for (const [rx, ry] of [[18, 18], [110, 18], [18, 110], [110, 110]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fef9c3';
  ctx.font = '900 78px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildLakituRig(disposables: { dispose: () => void }[]): LakituRig {
  const group = new THREE.Group();

  // Puffy smiling cloud
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.3 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  const blackMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  disposables.push(cloudMat, shellMat, skinMat, blackMat, redMat);

  const puffGeo = new THREE.SphereGeometry(0.95, 10, 10);
  disposables.push(puffGeo);
  for (const [x, y, z, s] of [
    [0, 0, 0, 1.15],
    [-0.9, -0.05, 0.1, 0.85],
    [0.9, -0.05, 0.1, 0.85],
    [0, 0.15, -0.5, 0.85],
  ]) {
    const p = new THREE.Mesh(puffGeo, cloudMat);
    p.position.set(x, y, z);
    p.scale.setScalar(s);
    group.add(p);
  }

  // Lakitu body + shell + head + glasses
  const bodyGeo = new THREE.SphereGeometry(0.62, 10, 10);
  const headGeo = new THREE.SphereGeometry(0.54, 12, 10);
  const glassGeo = new THREE.TorusGeometry(0.18, 0.045, 8, 12);
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 4.4, 8);
  const lineGeo = new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6);
  const boxGeo = new THREE.BoxGeometry(0.75, 2.1, 0.75);
  const bulbGeo = new THREE.SphereGeometry(0.26, 10, 10);
  disposables.push(bodyGeo, headGeo, glassGeo, poleGeo, lineGeo, boxGeo, bulbGeo);

  const shell = new THREE.Mesh(bodyGeo, shellMat);
  shell.position.set(0, 0.75, -0.25);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.48, 0.15);
  const gL = new THREE.Mesh(glassGeo, blackMat);
  gL.position.set(-0.2, 1.54, 0.62);
  const gR = new THREE.Mesh(glassGeo, blackMat);
  gR.position.set(0.2, 1.54, 0.62);
  group.add(shell, head, gL, gR);

  // Fishing rod holding hanging 3-light traffic signal!
  const pole = new THREE.Mesh(poleGeo, redMat);
  pole.position.set(1.65, 2.1, 0.5);
  pole.rotation.z = -0.85;
  group.add(pole);

  const line = new THREE.Mesh(lineGeo, cloudMat);
  line.position.set(3.2, 2.1, 0.5);
  group.add(line);

  const signalHousing = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }));
  signalHousing.position.set(3.2, 0.15, 0.5);
  group.add(signalHousing);

  const lights: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    disposables.push(lMat);
    lights.push(lMat);
    const b1 = new THREE.Mesh(bulbGeo, lMat);
    b1.position.set(3.2, 0.75 - i * 0.6, 0.88);
    const b2 = new THREE.Mesh(bulbGeo, lMat);
    b2.position.set(3.2, 0.75 - i * 0.6, 0.12);
    group.add(b1, b2);
  }

  group.visible = false;
  return {
    group,
    lights,
    setVisible: (v: boolean) => {
      group.visible = v;
    },
  };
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
  const skyTex = createSkyTexture(config.skyTop, config.skyBottom, config.id);
  disposables.push(skyTex);
  const skyGeo = new THREE.SphereGeometry(980, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  disposables.push(skyGeo, skyMat);
  group.add(new THREE.Mesh(skyGeo, skyMat));

  scene.fog = new THREE.Fog(config.fogColor, config.fogNear, config.fogFar);

  let lavaTex: THREE.CanvasTexture | null = null;

  // Ground / ocean / lava plane
  if (config.id === 'mario_circuit') {
    const grassTex = createGrassTexture();
    const groundGeo = new THREE.PlaneGeometry(1900, 1900);
    const groundMat = new THREE.MeshLambertMaterial({ map: grassTex });
    disposables.push(grassTex, groundGeo, groundMat);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(110, -0.38, 0);
    ground.receiveShadow = true;
    group.add(ground);
  } else if (config.id === 'koopa_beach') {
    const groundGeo = new THREE.PlaneGeometry(1800, 1800);
    const groundMat = new THREE.MeshLambertMaterial({ color: config.groundColor });
    const seaGeo = new THREE.PlaneGeometry(2500, 2500);
    const seaMat = new THREE.MeshLambertMaterial({ color: 0x06b6d4 });
    disposables.push(groundGeo, groundMat, seaGeo, seaMat);

    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.scale.set(0.36, 0.36, 1);
    ground.position.set(110, -0.25, -20);
    ground.receiveShadow = true;
    group.add(ground);

    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(110, -1.2, 0);
    group.add(sea);
  } else if (config.id === 'bowsers_castle') {
    lavaTex = createLavaTexture();
    const lavaGeo = new THREE.PlaneGeometry(2200, 2200);
    const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex });
    disposables.push(lavaTex, lavaGeo, lavaMat);
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.set(110, -2.5, 0);
    group.add(lava);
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
    config.id === 'rainbow_road'
      ? new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.2,
          metalness: 0.25,
          emissive: 0x311455,
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: config.id === 'bowsers_castle' ? 0.65 : 0.85,
          metalness: config.id === 'bowsers_castle' ? 0.15 : 0.05,
        });
  disposables.push(roadGeo, roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Curbs on both edges
  const curbTex = createCurbTexture(config.curbA, config.curbB);
  disposables.push(curbTex);
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.65 });
  disposables.push(curbMat);
  const curbRepeat = Math.round(spline.totalLength / 6);
  const leftCurbGeo = buildRibbonGeometry(spline, (hw) => -hw - 1.6, (hw) => -hw, 0.12, curbRepeat);
  const rightCurbGeo = buildRibbonGeometry(spline, (hw) => hw, (hw) => hw + 1.6, 0.12, curbRepeat);
  disposables.push(leftCurbGeo, rightCurbGeo);
  group.add(new THREE.Mesh(leftCurbGeo, curbMat));
  group.add(new THREE.Mesh(rightCurbGeo, curbMat));

  // Off-road shoulder skirt (for elevated sections)
  if (config.id !== 'rainbow_road') {
    const skirtMat = new THREE.MeshLambertMaterial({ color: config.groundColor });
    disposables.push(skirtMat);
    const skirtW = config.id === 'bowsers_castle' ? 10 : 22;
    const leftSkirt = buildRibbonGeometry(spline, (hw) => -hw - skirtW, (hw) => -hw - 1.5, -0.05, 12);
    const rightSkirt = buildRibbonGeometry(spline, (hw) => hw + 1.5, (hw) => hw + skirtW, -0.05, 12);
    disposables.push(leftSkirt, rightSkirt);
    group.add(new THREE.Mesh(leftSkirt, skirtMat));
    group.add(new THREE.Mesh(rightSkirt, skirtMat));
  }

  // Guardrails / Parapet Posts
  const postGeo =
    config.id === 'bowsers_castle'
      ? new THREE.BoxGeometry(1.4, 2.2, 2.4)
      : new THREE.BoxGeometry(0.55, 1.6, 0.55);
  const postMat = new THREE.MeshStandardMaterial({
    color:
      config.id === 'rainbow_road'
        ? 0xfde047
        : config.id === 'bowsers_castle'
          ? 0x475569
          : 0xf8fafc,
    roughness: 0.45,
    metalness: 0.25,
  });
  disposables.push(postGeo, postMat);

  const guardPositions: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < spline.frames.length; i += 4) {
    const f = spline.frames[i];
    if (f.openEdge) continue;
    const wallDist =
      f.halfWidth +
      (config.id === 'rainbow_road' ? 1.6 : config.id === 'bowsers_castle' ? 4.5 : config.offroadWidth * 0.54);
    for (const side of [-1, 1]) {
      const p = f.position.clone().addScaledVector(f.right, side * wallDist);
      dummy.position.set(p.x, p.y + (config.id === 'bowsers_castle' ? 1.1 : 0.8), p.z);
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

  // Start/Finish Checkered Strip & Iconic Mario Kart Overhead Gantry
  const startFrame = spline.frames[0];
  const startYaw = Math.atan2(startFrame.tangent.x, startFrame.tangent.z);
  const checkerTex = createCheckerTexture();
  disposables.push(checkerTex);
  const startLineGeo = new THREE.PlaneGeometry(startFrame.halfWidth * 2, 5.4);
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

  const pillarGeo = new THREE.CylinderGeometry(0.75, 0.95, 13.5, 12);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: config.id === 'bowsers_castle' ? 0x334155 : 0xf1f5f9,
    metalness: 0.35,
    roughness: 0.4,
  });
  disposables.push(pillarGeo, pillarMat);
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-startFrame.halfWidth - 1.2, 6.75, 0);
  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(startFrame.halfWidth + 1.2, 6.75, 0);
  gantry.add(leftPillar, rightPillar);

  const bannerTex = createBannerTexture(config.name);
  disposables.push(bannerTex);
  const bannerGeo = new THREE.BoxGeometry(startFrame.halfWidth * 2 + 3.6, 3.4, 1.2);
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.3 });
  disposables.push(bannerGeo, bannerMat);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 12.6, 0);
  gantry.add(banner);

  // 3 Countdown Traffic Lights hanging under gantry
  const startLights: THREE.MeshStandardMaterial[] = [];
  const housingGeo = new THREE.BoxGeometry(6.8, 1.8, 1.3);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
  disposables.push(housingGeo, housingMat);
  const housing = new THREE.Mesh(housingGeo, housingMat);
  housing.position.set(0, 9.8, 0);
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
    bulbFront.position.set((1 - i) * 2.0, 9.8, -0.65);
    const bulbBack = new THREE.Mesh(bulbGeo, bulbMat);
    bulbBack.position.set((1 - i) * 2.0, 9.8, 0.65);
    gantry.add(bulbFront, bulbBack);
  }
  group.add(gantry);

  // 3D Lakitu for Countdown & Rainbow Road Rescue!
  const lakitu = buildLakituRig(disposables);
  group.add(lakitu.group);

  // Rainbow-Fire Boost Pads
  const boostTex = createBoostTexture();
  disposables.push(boostTex);
  const boostMat = new THREE.MeshBasicMaterial({ map: boostTex, side: THREE.DoubleSide });
  disposables.push(boostMat);
  const boostPads: BoostPadInstance[] = [];

  for (const bp of config.boostPads) {
    const frame = spline.getFrameAtT(bp.t);
    const lat = bp.lateral * frame.halfWidth;
    const pos = frame.position.clone().addScaledVector(frame.right, lat);
    const padGeo = new THREE.PlaneGeometry(4.8, bp.length ?? 10.0);
    disposables.push(padGeo);
    const mesh = new THREE.Mesh(padGeo, boostMat);
    mesh.position.copy(pos).add(new THREE.Vector3(0, 0.16, 0));
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);

    boostPads.push({ t: bp.t, lateral: lat, position: pos, radius: 4.8 });
  }

  // Mario Kart Jump Trick Ramps
  const ramps: RampInstance[] = [];
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const rampStripeMat = new THREE.MeshBasicMaterial({ map: boostTex });
  disposables.push(rampMat, rampStripeMat);

  for (const rDef of config.ramps) {
    const frame = spline.getFrameAtT(rDef.t);
    const lat = rDef.lateral * frame.halfWidth;
    const pos = frame.position.clone().addScaledVector(frame.right, lat);

    const rampGroup = new THREE.Group();
    rampGroup.position.copy(pos);
    rampGroup.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);

    const wedgeGeo = new THREE.BoxGeometry(7.6, 0.65, 7.8);
    disposables.push(wedgeGeo);
    const wedge = new THREE.Mesh(wedgeGeo, rampMat);
    wedge.position.set(0, 0.72, 0);
    wedge.rotation.x = -0.22;
    rampGroup.add(wedge);

    const topGeo = new THREE.PlaneGeometry(6.8, 7.2);
    disposables.push(topGeo);
    const topStrip = new THREE.Mesh(topGeo, rampStripeMat);
    topStrip.position.set(0, 1.08, 0);
    topStrip.rotation.x = -Math.PI / 2 - 0.22;
    rampGroup.add(topStrip);

    group.add(rampGroup);
    ramps.push({ t: rDef.t, lateral: lat, position: pos, radius: 4.8 });
  }

  // Slamming Thwomp Hazards (Bowser's Castle!)
  const thwomps: ThwompInstance[] = [];
  if (config.thwomps && config.thwomps.length > 0) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.1 });
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.35 });
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const bodyGeo = new THREE.BoxGeometry(4.4, 5.2, 3.0);
    const spikeGeo = new THREE.ConeGeometry(0.6, 1.3, 5);
    const eyeGeo = new THREE.BoxGeometry(0.9, 0.55, 0.25);
    const browGeo = new THREE.BoxGeometry(1.1, 0.25, 0.3);
    const mouthGeo = new THREE.BoxGeometry(2.2, 0.75, 0.2);
    disposables.push(stoneMat, spikeMat, mouthMat, bodyGeo, spikeGeo, eyeGeo, browGeo, mouthGeo);

    for (const td of config.thwomps) {
      const frame = spline.getFrameAtT(td.t);
      const basePos = frame.position.clone().addScaledVector(frame.right, td.lateral * frame.halfWidth);
      const tGroup = new THREE.Group();
      tGroup.position.set(basePos.x, basePos.y + 8.5, basePos.z);
      tGroup.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z) + Math.PI;

      const body = new THREE.Mesh(bodyGeo, stoneMat);
      tGroup.add(body);

      // Spikes around perimeter
      for (const sx of [-2.4, 2.4]) {
        for (const sy of [-1.6, 0, 1.6]) {
          const sp = new THREE.Mesh(spikeGeo, spikeMat);
          sp.position.set(sx, sy, 0);
          sp.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
          tGroup.add(sp);
        }
      }
      for (const sx of [-1.4, 0, 1.4]) {
        const spTop = new THREE.Mesh(spikeGeo, spikeMat);
        spTop.position.set(sx, 2.9, 0);
        tGroup.add(spTop);
      }

      // Angry glowing eyes & gritted teeth on both front and back
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      disposables.push(eyeMat);
      for (const zSign of [1, -1]) {
        const eL = new THREE.Mesh(eyeGeo, eyeMat);
        eL.position.set(-0.95, 0.7, zSign * 1.52);
        const eR = new THREE.Mesh(eyeGeo, eyeMat);
        eR.position.set(0.95, 0.7, zSign * 1.52);
        const bL = new THREE.Mesh(browGeo, mouthMat);
        bL.position.set(-0.95, 1.15, zSign * 1.54);
        bL.rotation.z = -0.35 * zSign;
        const bR = new THREE.Mesh(browGeo, mouthMat);
        bR.position.set(0.95, 1.15, zSign * 1.54);
        bR.rotation.z = 0.35 * zSign;
        const mouth = new THREE.Mesh(mouthGeo, mouthMat);
        mouth.position.set(0, -1.0, zSign * 1.52);
        tGroup.add(eL, eR, bL, bR, mouth);
      }

      group.add(tGroup);
      thwomps.push({
        basePos,
        currentY: basePos.y + 8.5,
        phase: td.phase,
        isSlammed: false,
        mesh: tGroup,
        eyeMat,
        radius: 3.3,
      });
    }
  }

  // Collectible Mario Coins
  const coins: CoinInstance[] = [];
  const coinGeo = new THREE.CylinderGeometry(0.88, 0.88, 0.24, 16);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    metalness: 0.75,
    roughness: 0.18,
  });
  disposables.push(coinGeo, coinMat);

  let coinId = 0;
  for (const line of config.coinLines) {
    for (let k = 0; k < line.count; k++) {
      const t = (line.tStart + k * 0.0085) % 1;
      const frame = spline.getFrameAtT(t);
      const pos = frame.position.clone().addScaledVector(frame.right, line.lateral * frame.halfWidth);
      pos.y += 1.25;
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.position.copy(pos);
      group.add(mesh);
      coins.push({ id: coinId++, position: pos, mesh, active: true, respawnTimer: 0 });
    }
  }

  const spawnSpilledCoins = (origin: THREE.Vector3, groundY: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const pos = origin.clone();
      pos.y += 1.4;
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.position.copy(pos);
      group.add(mesh);
      coins.push({
        id: coinId++,
        position: pos,
        mesh,
        active: true,
        respawnTimer: 0,
        temporary: true,
        life: 10.0,
        groundY,
        vel: new THREE.Vector3(Math.cos(ang) * 9, 10 + Math.random() * 3, Math.sin(ang) * 9),
      });
    }
  };

  // Track-specific Mario Kart Scenery Props
  const animatedProps: THREE.Object3D[] = [];
  const fireProps: THREE.Object3D[] = [];
  buildTrackScenery(spline, group, disposables, animatedProps, fireProps);

  scene.add(group);

  return {
    group,
    boostPads,
    ramps,
    coins,
    thwomps,
    startLights,
    lakitu,
    spawnSpilledCoins,
    updateVisuals: (time: number, dt: number) => {
      boostTex.offset.y = -(time * 2.4) % 1;
      if (config.id === 'rainbow_road') {
        roadTex.offset.y = -(time * 0.25) % 1;
      }
      if (lavaTex) {
        lavaTex.offset.x = (time * 0.04) % 1;
        lavaTex.offset.y = Math.sin(time * 0.4) * 0.05;
      }

      // Update coins (including spilled physics coins!)
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        if (c.temporary) {
          c.life = (c.life ?? 0) - dt;
          if (!c.active || c.life <= 0) {
            group.remove(c.mesh);
            coins.splice(i, 1);
            continue;
          }
          if (c.vel) {
            c.vel.y -= 26 * dt;
            c.position.addScaledVector(c.vel, dt);
            const floorY = (c.groundY ?? 0) + 1.1;
            if (c.position.y <= floorY) {
              c.position.y = floorY;
              c.vel.y = Math.abs(c.vel.y) * 0.42;
              c.vel.x *= 0.65;
              c.vel.z *= 0.65;
              if (c.vel.y < 1.2) c.vel.set(0, 0, 0);
            }
          }
          c.mesh.position.copy(c.position);
          c.mesh.rotation.y = time * 6 + c.id;
          continue;
        }

        if (!c.active) {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.active = true;
            c.mesh.visible = true;
          }
        } else {
          c.mesh.rotation.y = time * 3.4 + c.id * 0.5;
          c.mesh.position.y = c.position.y + Math.sin(time * 4 + c.id) * 0.2;
        }
      }

      // Animate Thwomps (3.8s cycle: hover -> shake -> SLAM -> rest -> rise)
      for (const th of thwomps) {
        const cycle = (time + th.phase) % 3.8;
        let heightOffset = 8.2;
        let shakeX = 0;
        th.isSlammed = false;
        if (cycle < 1.5) {
          heightOffset = 8.2 + Math.sin(time * 3 + th.phase) * 0.35;
          th.eyeMat.color.setHex(0xfacc15);
        } else if (cycle < 2.0) {
          // Warning telegraph shake!
          shakeX = Math.sin(time * 65) * 0.4;
          heightOffset = 8.4;
          th.eyeMat.color.setHex(0xef4444);
        } else if (cycle < 2.2) {
          // Slam down fast!
          const frac = (cycle - 2.0) / 0.2;
          heightOffset = THREE.MathUtils.lerp(8.4, 2.6, frac * frac);
          th.isSlammed = frac > 0.65;
          th.eyeMat.color.setHex(0xff2222);
        } else if (cycle < 2.95) {
          // Rest slammed on track
          heightOffset = 2.6;
          th.isSlammed = true;
          th.eyeMat.color.setHex(0xef4444);
        } else {
          // Rise back up
          const frac = (cycle - 2.95) / 0.85;
          heightOffset = THREE.MathUtils.lerp(2.6, 8.2, frac);
          th.eyeMat.color.setHex(0xf97316);
        }
        th.currentY = th.basePos.y + heightOffset;
        th.mesh.position.set(th.basePos.x + shakeX, th.currentY, th.basePos.z);
      }

      for (const p of animatedProps) {
        p.rotation.z += dt * 0.55;
      }
      for (const f of fireProps) {
        const s = 0.88 + Math.sin(time * 18 + f.position.x) * 0.22;
        f.scale.set(s, 0.95 + Math.cos(time * 22 + f.position.z) * 0.25, s);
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
  fireProps: THREE.Object3D[],
) {
  const theme = spline.config.id;
  const frames = spline.frames;

  if (theme === 'mario_circuit') {
    // Iconic Mario Kart Circuit: Green Warp Pipes, Piranha Plants, ?-Blocks, Mushroom Tents, Peach's Castle!
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.25, metalness: 0.15 });
    const pipeHoleMat = new THREE.MeshBasicMaterial({ color: 0x052e16 });
    const pipeBodyGeo = new THREE.CylinderGeometry(2.1, 2.1, 6.2, 14);
    const pipeRimGeo = new THREE.CylinderGeometry(2.55, 2.55, 1.5, 14);
    const pipeHoleGeo = new THREE.CircleGeometry(1.9, 14);
    pipeHoleGeo.rotateX(-Math.PI / 2);

    const piranhaMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const piranhaHeadGeo = new THREE.SphereGeometry(1.45, 12, 10);
    const qTex = createQBlockTexture();
    const qGeo = new THREE.BoxGeometry(2.6, 2.6, 2.6);
    const qMat = new THREE.MeshStandardMaterial({ map: qTex, roughness: 0.35 });

    const treeTrunkGeo = new THREE.CylinderGeometry(0.7, 1.0, 4.5, 8);
    const treeTrunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const treeTopGeo = new THREE.SphereGeometry(3.4, 10, 10);
    const treeTopMat = new THREE.MeshLambertMaterial({ color: 0x15803d });

    const tentCapGeo = new THREE.SphereGeometry(5.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const tentStemGeo = new THREE.CylinderGeometry(3.2, 3.6, 5, 12);
    const tentCapRed = new THREE.MeshLambertMaterial({ color: 0xef4444 });
    const tentCapBlue = new THREE.MeshLambertMaterial({ color: 0x2563eb });
    const tentStemMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });

    disposables.push(
      pipeMat, pipeHoleMat, pipeBodyGeo, pipeRimGeo, pipeHoleGeo,
      piranhaMat, whiteMat, piranhaHeadGeo, qTex, qGeo, qMat,
      treeTrunkGeo, treeTrunkMat, treeTopGeo, treeTopMat,
      tentCapGeo, tentStemGeo, tentCapRed, tentCapBlue, tentStemMat,
    );

    // Peach's Castle iconic landmark in the infield!
    const castle = new THREE.Group();
    castle.position.set(115, 0, -25);
    const castleWallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const castleRoofMat = new THREE.MeshStandardMaterial({ color: 0xe62429, roughness: 0.4 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2 });
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    disposables.push(castleWallMat, castleRoofMat, goldMat, glassMat);

    const keep = new THREE.Mesh(new THREE.BoxGeometry(34, 24, 26), castleWallMat);
    keep.position.y = 12;
    castle.add(keep);
    const centralTower = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.2, 42, 14), castleWallMat);
    centralTower.position.y = 21;
    const centralSpire = new THREE.Mesh(new THREE.ConeGeometry(8.5, 18, 14), castleRoofMat);
    centralSpire.position.y = 51;
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), goldMat);
    crown.position.y = 61;
    const windowDisc = new THREE.Mesh(new THREE.CircleGeometry(4.5, 16), glassMat);
    windowDisc.position.set(0, 22, 13.3);
    castle.add(centralTower, centralSpire, crown, windowDisc);

    for (const [tx, tz] of [[-17, 13], [17, 13], [-17, -13], [17, -13]]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 32, 12), castleWallMat);
      tw.position.set(tx, 16, tz);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(5.6, 12, 12), castleRoofMat);
      sp.position.set(tx, 38, tz);
      castle.add(tw, sp);
    }
    group.add(castle);

    // Checkered Grandstands with colorful spectators near Start/Finish
    const standCanvas = document.createElement('canvas');
    standCanvas.width = 256;
    standCanvas.height = 128;
    const sctx = standCanvas.getContext('2d')!;
    sctx.fillStyle = '#e2e8f0';
    sctx.fillRect(0, 0, 256, 128);
    const crowdColors = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#ec4899', '#f97316'];
    for (let row = 0; row < 5; row++) {
      const y = 16 + row * 22;
      sctx.fillStyle = '#94a3b8';
      sctx.fillRect(0, y + 12, 256, 4);
      for (let x = 10; x < 248; x += 14) {
        sctx.fillStyle = crowdColors[(x + row * 7) % crowdColors.length];
        sctx.beginPath();
        sctx.arc(x, y + 5, 5, 0, Math.PI * 2);
        sctx.fill();
      }
    }
    const standTex = new THREE.CanvasTexture(standCanvas);
    standTex.colorSpace = THREE.SRGBColorSpace;
    const standMat = new THREE.MeshLambertMaterial({ map: standTex });
    const standGeo = new THREE.BoxGeometry(8, 10, 38);
    const canopyGeo = new THREE.BoxGeometry(10, 1.2, 40);
    disposables.push(standTex, standMat, standGeo, canopyGeo);
    const startF = frames[0];
    const startYaw = Math.atan2(startF.tangent.x, startF.tangent.z);
    for (const side of [-1, 1]) {
      const stand = new THREE.Group();
      const sp = startF.position.clone().addScaledVector(startF.right, side * (startF.halfWidth + 24));
      stand.position.set(sp.x, sp.y + 5, sp.z);
      stand.rotation.y = startYaw;
      stand.add(new THREE.Mesh(standGeo, standMat));
      const roof = new THREE.Mesh(canopyGeo, side > 0 ? tentCapRed : tentCapBlue);
      roof.position.y = 6;
      stand.add(roof);
      group.add(stand);
    }

    for (let i = 10; i < frames.length; i += 14) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 16 + ((i * 5) % 12);
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

        const kind = (i + (side > 0 ? 1 : 0)) % 4;
        if (kind === 0) {
          // Green Warp Pipe (+ optional Piranha Plant!)
          const pipe = new THREE.Group();
          pipe.position.set(pos.x, pos.y, pos.z);
          const body = new THREE.Mesh(pipeBodyGeo, pipeMat);
          body.position.y = 3.1;
          const rim = new THREE.Mesh(pipeRimGeo, pipeMat);
          rim.position.y = 6.2;
          const hole = new THREE.Mesh(pipeHoleGeo, pipeHoleMat);
          hole.position.y = 6.97;
          pipe.add(body, rim, hole);
          if (i % 28 === 10) {
            const pHead = new THREE.Mesh(piranhaHeadGeo, piranhaMat);
            pHead.position.y = 8.4;
            const lip = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.24, 8, 12), whiteMat);
            lip.position.set(0, 8.7, 0.9);
            pipe.add(pHead, lip);
          }
          group.add(pipe);
        } else if (kind === 1) {
          // Mushroom House / Toad Tent
          const tent = new THREE.Group();
          tent.position.set(pos.x, pos.y, pos.z);
          const stem = new THREE.Mesh(tentStemGeo, tentStemMat);
          stem.position.y = 2.5;
          const cap = new THREE.Mesh(tentCapGeo, i % 2 === 0 ? tentCapRed : tentCapBlue);
          cap.position.y = 5.2;
          tent.add(stem, cap);
          group.add(tent);
        } else if (kind === 2) {
          // Floating Golden ?-Block Trio
          for (let b = -1; b <= 1; b++) {
            const qb = new THREE.Mesh(qGeo, qMat);
            qb.position.set(pos.x + b * 2.8, pos.y + 6.5, pos.z);
            group.add(qb);
          }
        } else {
          // Mario-style Rounded Trees
          const tree = new THREE.Group();
          tree.position.set(pos.x, pos.y, pos.z);
          const trunk = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
          trunk.position.y = 2.25;
          const top = new THREE.Mesh(treeTopGeo, treeTopMat);
          top.position.y = 6.4;
          tree.add(trunk, top);
          group.add(tree);
        }
      }
    }
  } else if (theme === 'koopa_beach') {
    // Giant Iconic Green Koopa Shell Rock Monument in the center of the island!
    const shellRock = new THREE.Group();
    shellRock.position.set(112, 0, -45);
    const rockGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
    const rockCream = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
    const rockHole = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    disposables.push(rockGreen, rockCream, rockHole);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(34, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      rockGreen,
    );
    dome.scale.set(1.15, 0.92, 1.35);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(36, 5.5, 10, 20), rockCream);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.12, 1.32, 1);
    rim.position.y = 4;
    const cave = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 6, 12), rockHole);
    cave.rotation.x = Math.PI / 2;
    cave.position.set(0, 6, 44);
    shellRock.add(dome, rim, cave);
    group.add(shellRock);

    // Palm Trees, Beach Umbrellas & Red/White Lighthouse
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.8, 11, 8);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x9c6644 });
    const frondGeo = new THREE.BoxGeometry(5.5, 0.25, 1.4);
    const frondMat = new THREE.MeshLambertMaterial({ color: 0x16a34a });
    const umbGeo = new THREE.ConeGeometry(3.8, 1.6, 8);
    const umbColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899];
    disposables.push(trunkGeo, trunkMat, frondGeo, frondMat, umbGeo);

    for (let i = 8; i < frames.length; i += 13) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 14 + ((i * 5) % 14);
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

        if (i % 2 === 0) {
          const palm = new THREE.Group();
          palm.position.set(pos.x, pos.y, pos.z);
          const trunk = new THREE.Mesh(trunkGeo, trunkMat);
          trunk.position.y = 5.5;
          trunk.rotation.z = side * 0.12;
          palm.add(trunk);
          for (let fr = 0; fr < 5; fr++) {
            const frond = new THREE.Mesh(frondGeo, frondMat);
            const ang = (fr / 5) * Math.PI * 2;
            frond.position.set(
              -side * 0.7 + Math.cos(ang) * 2.2,
              10.8,
              Math.sin(ang) * 2.2,
            );
            frond.rotation.y = -ang;
            frond.rotation.z = -0.3;
            palm.add(frond);
          }
          group.add(palm);
        } else {
          const uMat = new THREE.MeshLambertMaterial({ color: umbColors[i % umbColors.length] });
          disposables.push(uMat);
          const umb = new THREE.Mesh(umbGeo, uMat);
          umb.position.set(pos.x, pos.y + 3.4, pos.z);
          group.add(umb);
        }
      }
    }
  } else if (theme === 'bowsers_castle') {
    // Towering Obsidian Castle Pillars, Blazing Fire Braziers & Giant Bowser Fortress Spire!
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const pillarGeo = new THREE.BoxGeometry(4.5, 22, 4.5);
    const bowlGeo = new THREE.CylinderGeometry(2.6, 1.5, 1.8, 8);
    const flameGeo = new THREE.ConeGeometry(2.0, 5.2, 7);
    const coreGeo = new THREE.ConeGeometry(1.1, 3.4, 7);
    disposables.push(stoneMat, darkStoneMat, fireMat, fireCoreMat, pillarGeo, bowlGeo, flameGeo, coreGeo);

    // Central volcanic Bowser Fortress Spire in the middle of the lava lake
    const fortress = new THREE.Group();
    fortress.position.set(110, -2, 10);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(24, 34, 48, 8), darkStoneMat);
    base.position.y = 24;
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(24, 3, 8, 12), stoneMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 48;
    const megaFlame = new THREE.Mesh(new THREE.ConeGeometry(14, 28, 8), fireMat);
    megaFlame.position.y = 58;
    fortress.add(base, crownRing, megaFlame);
    fireProps.push(megaFlame);
    group.add(fortress);

    for (let i = 10; i < frames.length; i += 18) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 10.5;
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 5) continue;

        const brazier = new THREE.Group();
        brazier.position.set(pos.x, pos.y - 4, pos.z);
        const pil = new THREE.Mesh(pillarGeo, stoneMat);
        pil.position.y = 11;
        const bowl = new THREE.Mesh(bowlGeo, darkStoneMat);
        bowl.position.y = 22.8;
        const flame = new THREE.Mesh(flameGeo, fireMat);
        flame.position.y = 25.8;
        const core = new THREE.Mesh(coreGeo, fireCoreMat);
        core.position.y = 25.2;
        brazier.add(pil, bowl, flame, core);
        fireProps.push(flame, core);
        group.add(brazier);
      }
    }
  } else if (theme === 'rainbow_road') {
    // Giant glowing Rainbow Arch Rings, Neon Starman Constellations & Ringed Planets!
    const ringColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xa855f7, 0xec4899];
    const ringGeo = new THREE.TorusGeometry(19, 0.85, 10, 32);
    const starGeo = new THREE.OctahedronGeometry(3.6, 0);
    const planetGeo = new THREE.SphereGeometry(18, 16, 14);
    const planetRingGeo = new THREE.TorusGeometry(28, 2.2, 8, 28);
    disposables.push(ringGeo, starGeo, planetGeo, planetRingGeo);

    // Floating Saturn-like Cosmic Planet
    const planetMat = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const pRingMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    disposables.push(planetMat, pRingMat);
    const planet = new THREE.Group();
    planet.position.set(125, 42, -10);
    planet.add(new THREE.Mesh(planetGeo, planetMat));
    const pRing = new THREE.Mesh(planetRingGeo, pRingMat);
    pRing.rotation.x = 1.25;
    pRing.rotation.y = 0.4;
    planet.add(pRing);
    group.add(planet);

    for (let i = 18; i < frames.length; i += 40) {
      const f = frames[i];
      const rMat = new THREE.MeshBasicMaterial({ color: ringColors[(i / 4) % ringColors.length | 0] });
      disposables.push(rMat);
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.copy(f.position).add(new THREE.Vector3(0, 6.5, 0));
      ring.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
      group.add(ring);
      animatedProps.push(ring);
    }

    for (let i = 0; i < 54; i++) {
      const f = frames[(i * 9) % frames.length];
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
