import * as THREE from 'three';
import { makeGlowSprite } from './KartBody';
import { markShared } from '../utils/dispose';

// =====================================================================================
//  MIDLIFE KART v2.2 — Studio 3D Item Models
//  Painted hexagonal Koopa shells, sculpted peeled bananas with eyes, detailed Bob-ombs,
//  and beveled crystal `?` item boxes.
// =====================================================================================

const shellTexCache = new Map<string, THREE.CanvasTexture>();

function getKoopaShellTexture(type: 'green_shell' | 'red_shell' | 'blue_shell'): THREE.CanvasTexture {
  const cached = shellTexCache.get(type);
  if (cached) return cached;

  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const palette =
    type === 'green_shell'
      ? { base: '#15803d', hi: '#4ade80', dark: '#052e16', grout: '#f8fafc' }
      : type === 'red_shell'
        ? { base: '#dc2626', hi: '#f87171', dark: '#7f1d1d', grout: '#fffbeb' }
        : { base: '#1d4ed8', hi: '#60a5fa', dark: '#1e1b4b', grout: '#e0f2fe' };

  // Rich glossy base gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, palette.hi);
  bg.addColorStop(0.55, palette.base);
  bg.addColorStop(1, palette.dark);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Iconic white-grouted hexagonal Koopa shell scute plates!
  const hexR = 38;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);

  const drawHex = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  for (let col = -1; col < W / dx + 2; col++) {
    for (let row = -1; row < H / dy + 2; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);

      // Subtle raised bevel gradient per hexagon plate
      const hg = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, hexR);
      hg.addColorStop(0, palette.hi);
      hg.addColorStop(0.6, palette.base);
      hg.addColorStop(1, palette.dark);
      drawHex(cx, cy, hexR - 2.5);
      ctx.fillStyle = hg;
      ctx.fill();

      // Crisp white Koopa shell scute ridges!
      drawHex(cx, cy, hexR - 1);
      ctx.strokeStyle = palette.grout;
      ctx.lineWidth = 5.5;
      ctx.stroke();

      // Inner bevel highlight line
      drawHex(cx, cy, hexR - 6);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Bottom cream rim transition band
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, H - 14, W, 14);

  const tex = markShared(new THREE.CanvasTexture(c));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  shellTexCache.set(type, tex);
  return tex;
}

let bananaFaceTex: THREE.CanvasTexture | null = null;
function getBananaFaceTexture(): THREE.CanvasTexture {
  if (bananaFaceTex) return bananaFaceTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Warm golden banana skin gradient
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#78350f');
  g.addColorStop(0.12, '#fde047');
  g.addColorStop(0.7, '#facc15');
  g.addColorStop(1, '#ca8a04');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical peel ribs
  ctx.strokeStyle = 'rgba(180, 110, 0, 0.25)';
  ctx.lineWidth = 4;
  for (let x = 24; x < 256; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Iconic mischievous Mario Kart banana eyes on the front face!
  for (const ex of [108, 148]) {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(ex, 118, 10, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex - 2, 110, 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cute cheeky smile
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(128, 142, 16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  bananaFaceTex = markShared(new THREE.CanvasTexture(c));
  bananaFaceTex.colorSpace = THREE.SRGBColorSpace;
  return bananaFaceTex;
}

let bombTex: THREE.CanvasTexture | null = null;
function getBobombTexture(): THREE.CanvasTexture {
  if (bombTex) return bombTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Glossy dark midnight-navy iron shell
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#334155');
  g.addColorStop(0.45, '#0f172a');
  g.addColorStop(1, '#020617');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Iconic bright white oval Bob-omb eyes on the front hemisphere (x = 256)
  for (const ex of [230, 282]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, 122, 14, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  bombTex = markShared(new THREE.CanvasTexture(c));
  bombTex.colorSpace = THREE.SRGBColorSpace;
  return bombTex;
}

// Shared cached geometries & materials for ultra-fast runtime spawning
let cachedShellDomeGeo: THREE.BufferGeometry | null = null;
let cachedShellRimGeo: THREE.BufferGeometry | null = null;
let cachedShellBellyGeo: THREE.BufferGeometry | null = null;
let cachedSpikeGeo: THREE.BufferGeometry | null = null;
let cachedWingGeo: THREE.BufferGeometry | null = null;
let cachedBananaCoreGeo: THREE.BufferGeometry | null = null;
let cachedBananaPeelGeo: THREE.BufferGeometry | null = null;
let cachedBananaStemGeo: THREE.BufferGeometry | null = null;
let cachedBombBodyGeo: THREE.BufferGeometry | null = null;
let cachedBombFuseGeo: THREE.BufferGeometry | null = null;
let cachedBombFootGeo: THREE.BufferGeometry | null = null;
let cachedBombCollarGeo: THREE.BufferGeometry | null = null;
let cachedBombSparkGeo: THREE.BufferGeometry | null = null;
let cachedBombKeyStemGeo: THREE.BufferGeometry | null = null;
let cachedBombKeyLoopGeo: THREE.BufferGeometry | null = null;

function ensureGeos() {
  if (!cachedShellDomeGeo) {
    cachedShellDomeGeo = markShared(new THREE.SphereGeometry(0.98, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58));
  }
  if (!cachedShellRimGeo) {
    cachedShellRimGeo = markShared(new THREE.TorusGeometry(0.94, 0.21, 10, 24));
    cachedShellRimGeo.rotateX(Math.PI / 2);
  }
  if (!cachedShellBellyGeo) {
    cachedShellBellyGeo = markShared(new THREE.CylinderGeometry(0.86, 0.72, 0.28, 18));
  }
  if (!cachedSpikeGeo) {
    cachedSpikeGeo = markShared(new THREE.ConeGeometry(0.21, 0.66, 8));
  }
  if (!cachedWingGeo) {
    // Sculpted feathered wing silhouette for Blue Spiny Shell!
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.45, 0.45, 1.35, 0.68);
    s.quadraticCurveTo(1.52, 0.42, 1.15, 0.14);
    s.quadraticCurveTo(1.32, 0.0, 0.92, -0.14);
    s.quadraticCurveTo(1.05, -0.26, 0.62, -0.32);
    s.quadraticCurveTo(0.25, -0.22, 0, -0.1);
    s.closePath();
    cachedWingGeo = markShared(new THREE.ExtrudeGeometry(s, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    }));
    cachedWingGeo.translate(0, 0, -0.05);
    cachedWingGeo.computeVertexNormals();
  }
  if (!cachedBananaCoreGeo) {
    // Tapered banana body lathe
    const pts = [
      new THREE.Vector2(0.02, 0.0),
      new THREE.Vector2(0.46, 0.14),
      new THREE.Vector2(0.42, 0.56),
      new THREE.Vector2(0.32, 1.0),
      new THREE.Vector2(0.18, 1.34),
      new THREE.Vector2(0.08, 1.54),
      new THREE.Vector2(0.01, 1.58),
    ];
    cachedBananaCoreGeo = markShared(new THREE.LatheGeometry(pts, 20));
  }
  if (!cachedBananaPeelGeo) {
    // Curled splayed banana peel petal!
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.72, 0.18),
      new THREE.Vector3(0.0, 0.52, 0.52),
      new THREE.Vector3(0.0, 0.18, 0.84),
      new THREE.Vector3(0.0, 0.24, 1.12),
    ]);
    cachedBananaPeelGeo = markShared(new THREE.TubeGeometry(curve, 12, 0.16, 8, false));
    cachedBananaPeelGeo.scale(1.45, 0.48, 1.0);
  }
  if (!cachedBananaStemGeo) {
    cachedBananaStemGeo = markShared(new THREE.CylinderGeometry(0.06, 0.085, 0.24, 8));
  }
  if (!cachedBombBodyGeo) {
    cachedBombBodyGeo = markShared(new THREE.SphereGeometry(0.92, 20, 16));
    cachedBombBodyGeo.rotateY(-Math.PI / 2); // Align painted front eyes to +Z
  }
  if (!cachedBombFuseGeo) {
    const fuseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.72, 0),
      new THREE.Vector3(0.04, 2.02, -0.06),
      new THREE.Vector3(0.12, 2.26, -0.22),
    ]);
    cachedBombFuseGeo = markShared(new THREE.TubeGeometry(fuseCurve, 10, 0.07, 7, false));
  }
  if (!cachedBombFootGeo) {
    cachedBombFootGeo = markShared(new THREE.CapsuleGeometry(0.18, 0.24, 4, 8));
  }
  if (!cachedBombCollarGeo) {
    cachedBombCollarGeo = markShared(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 12));
  }
  if (!cachedBombSparkGeo) {
    cachedBombSparkGeo = markShared(new THREE.OctahedronGeometry(0.22, 0));
  }
  if (!cachedBombKeyStemGeo) {
    cachedBombKeyStemGeo = markShared(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 8));
  }
  if (!cachedBombKeyLoopGeo) {
    cachedBombKeyLoopGeo = markShared(new THREE.TorusGeometry(0.24, 0.065, 8, 16));
  }
}

const shellMatCache = new Map<string, THREE.MeshPhongMaterial>();
let creamMat: THREE.MeshStandardMaterial | null = null;
let whiteWingMat: THREE.MeshStandardMaterial | null = null;
let silverSpikeMat: THREE.MeshPhongMaterial | null = null;
let bananaCoreMat: THREE.MeshStandardMaterial | null = null;
let bananaPeelMat: THREE.MeshStandardMaterial | null = null;
let bananaStemMat: THREE.MeshStandardMaterial | null = null;
let bombBodyMat: THREE.MeshPhongMaterial | null = null;
let goldMetalMat: THREE.MeshPhongMaterial | null = null;
let fuseRopeMat: THREE.MeshStandardMaterial | null = null;
let fuseSparkMat: THREE.MeshBasicMaterial | null = null;

function ensureMats() {
  if (!creamMat) creamMat = markShared(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45, metalness: 0.05 }));
  if (!whiteWingMat) whiteWingMat = markShared(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.1 }));
  if (!silverSpikeMat) {
    silverSpikeMat = markShared(new THREE.MeshPhongMaterial({ color: 0xf8fafc, specular: 0xffffff, shininess: 140 }));
  }
  if (!bananaCoreMat) {
    bananaCoreMat = markShared(new THREE.MeshStandardMaterial({ map: getBananaFaceTexture(), roughness: 0.32, metalness: 0.04 }));
  }
  if (!bananaPeelMat) {
    bananaPeelMat = markShared(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.34, metalness: 0.04 }));
  }
  if (!bananaStemMat) {
    bananaStemMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 }));
  }
  if (!bombBodyMat) {
    bombBodyMat = markShared(new THREE.MeshPhongMaterial({ map: getBobombTexture(), specular: 0xe2e8f0, shininess: 110 }));
  }
  if (!goldMetalMat) {
    goldMetalMat = markShared(new THREE.MeshPhongMaterial({ color: 0xfacc15, specular: 0xffffff, shininess: 135 }));
  }
  if (!fuseRopeMat) {
    fuseRopeMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }));
  }
  if (!fuseSparkMat) {
    fuseSparkMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  }
}

export function buildStudioShellMesh(type: 'green_shell' | 'red_shell' | 'blue_shell', scale = 1): THREE.Group {
  ensureGeos();
  ensureMats();

  let mat = shellMatCache.get(type);
  if (!mat) {
    mat = markShared(new THREE.MeshPhongMaterial({
      map: getKoopaShellTexture(type),
      color: 0xffffff,
      emissive: type === 'blue_shell' ? 0x1d4ed8 : 0x000000,
      emissiveIntensity: type === 'blue_shell' ? 0.35 : 0,
      specular: 0xffffff,
      shininess: 130,
    }));
    shellMatCache.set(type, mat);
  }

  const g = new THREE.Group();
  const dome = new THREE.Mesh(cachedShellDomeGeo!, mat);
  dome.position.y = 0.28;
  const rim = new THREE.Mesh(cachedShellRimGeo!, creamMat!);
  rim.position.y = 0.36;
  const belly = new THREE.Mesh(cachedShellBellyGeo!, creamMat!);
  belly.position.y = 0.24;
  g.add(dome, rim, belly);

  if (type === 'blue_shell') {
    // 7 iconic Spiny Shell spikes (top crown + 6 perimeter spikes) + sculpted feathered wings + blue glow!
    const topSpike = new THREE.Mesh(cachedSpikeGeo!, silverSpikeMat!);
    topSpike.position.y = 1.42;
    g.add(topSpike);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(cachedSpikeGeo!, silverSpikeMat!);
      sp.position.set(Math.cos(a) * 0.66, 0.94, Math.sin(a) * 0.66);
      sp.lookAt(Math.cos(a) * 2.2, 2.2, Math.sin(a) * 2.2);
      sp.rotateX(Math.PI / 2);
      g.add(sp);
    }
    const wingL = new THREE.Mesh(cachedWingGeo!, whiteWingMat!);
    wingL.position.set(0.82, 0.72, -0.05);
    wingL.rotation.y = -0.25;
    const wingR = new THREE.Mesh(cachedWingGeo!, whiteWingMat!);
    wingR.scale.x = -1;
    wingR.position.set(-0.82, 0.72, -0.05);
    wingR.rotation.y = 0.25;
    const glow = makeGlowSprite(0x38bdf8, 3.6, 0.72);
    glow.position.y = 0.85;
    g.add(wingL, wingR, glow);
  }

  if (scale !== 1) g.scale.setScalar(scale);
  return g;
}

export function buildStudioBananaMesh(scale = 1): THREE.Group {
  ensureGeos();
  ensureMats();

  const g = new THREE.Group();
  // Tapered golden banana fruit with painted Mario Kart eyes
  const core = new THREE.Mesh(cachedBananaCoreGeo!, bananaCoreMat!);
  core.rotation.y = -Math.PI / 2;
  g.add(core);

  // 3 gracefully curved splayed banana peel petals resting on the track!
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
    const peel = new THREE.Mesh(cachedBananaPeelGeo!, bananaPeelMat!);
    peel.rotation.y = a;
    g.add(peel);
  }

  // Dark brown woody top stem
  const stem = new THREE.Mesh(cachedBananaStemGeo!, bananaStemMat!);
  stem.position.set(0, 1.62, 0);
  stem.rotation.z = 0.16;
  g.add(stem);

  if (scale !== 1) g.scale.setScalar(scale);
  return g;
}

export function buildStudioBombMesh(): THREE.Group {
  ensureGeos();
  ensureMats();

  const g = new THREE.Group();
  // Glossy iron sphere with painted glowing white Bob-omb eyes
  const body = new THREE.Mesh(cachedBombBodyGeo!, bombBodyMat!);
  body.position.y = 0.96;
  g.add(body);

  // Two cute golden walking boots!
  for (const s of [-1, 1]) {
    const foot = new THREE.Mesh(cachedBombFootGeo!, goldMetalMat!);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(s * 0.36, 0.2, 0.16);
    g.add(foot);
  }

  // Metallic top fuse cap + curved braided fuse + flickering spark halo
  const collar = new THREE.Mesh(cachedBombCollarGeo!, goldMetalMat!);
  collar.position.y = 1.84;
  const fuse = new THREE.Mesh(cachedBombFuseGeo!, fuseRopeMat!);
  const spark = new THREE.Mesh(cachedBombSparkGeo!, fuseSparkMat!);
  spark.position.set(0.12, 2.28, -0.22);
  const sparkGlow = makeGlowSprite(0xff7b00, 1.7, 0.88);
  sparkGlow.position.set(0.12, 2.28, -0.22);
  g.add(collar, fuse, spark, sparkGlow);

  // Iconic golden wind-up key on the back!
  const keyStem = new THREE.Mesh(cachedBombKeyStemGeo!, goldMetalMat!);
  keyStem.rotation.x = Math.PI / 2;
  keyStem.position.set(0, 1.0, -1.0);
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(cachedBombKeyLoopGeo!, goldMetalMat!);
    loop.position.set(s * 0.22, 1.0, -1.24);
    g.add(loop);
  }
  g.add(keyStem);

  return g;
}
