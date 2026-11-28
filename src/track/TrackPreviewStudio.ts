import * as THREE from 'three';
import { TRACKS, TrackConfig } from '../data/tracks';
import { TrackSpline } from './TrackSpline';
import {
  createAtmosphericSkyMaterial,
  createTropicalWaterMaterial,
  createRainbowRoadShaderMaterial,
} from '../effects/WorldShaders';

const LINEAR_TO_SRGB = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  const lin = i / 255;
  const srgb = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
  LINEAR_TO_SRGB[i] = Math.max(0, Math.min(255, Math.round(srgb * 255)));
}

const previewCache = new Map<string, string>();
let renderInFlight = false;

function buildRibbonGeo(spline: TrackSpline, widthMult: number, yOff: number): THREE.BufferGeometry {
  const n = spline.sampleCount;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const f = spline.frames[i % n];
    const hw = f.halfWidth * widthMult;
    const lx = f.position.x - f.right.x * hw;
    const ly = f.position.y + yOff;
    const lz = f.position.z - f.right.z * hw;
    const rx = f.position.x + f.right.x * hw;
    const ry = f.position.y + yOff;
    const rz = f.position.z + f.right.z * hw;
    positions.push(lx, ly, lz, rx, ry, rz);
    const v = (i / n) * 28;
    uvs.push(0, v, 1, v);
    if (i < n) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeRoadPreviewTex(roadColor: string, curbA: string, curbB: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = roadColor;
  ctx.fillRect(0, 0, 128, 128);
  // Curbs
  for (let y = 0; y < 128; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? curbA : curbB;
    ctx.fillRect(0, y, 10, 32);
    ctx.fillRect(118, y, 10, 32);
  }
  // Center dashed line
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(61, 14, 6, 40);
  ctx.fillRect(61, 78, 6, 40);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const CAMERA_VIEWS: Record<
  TrackConfig['id'],
  { camT: number; camLat: number; camY: number; lookT: number; lookY: number }
> = {
  mario_circuit: { camT: 0.93, camLat: 18, camY: 16, lookT: 0.08, lookY: 5 },
  koopa_beach: { camT: 0.40, camLat: 20, camY: 16, lookT: 0.54, lookY: 3 },
  bowsers_castle: { camT: 0.12, camLat: -16, camY: 15, lookT: 0.25, lookY: 6 },
  rainbow_road: { camT: 0.14, camLat: 22, camY: 20, lookT: 0.31, lookY: 9 },
};

function renderSingleTrackPreview(
  renderer: THREE.WebGLRenderer,
  track: TrackConfig,
  rt: THREE.WebGLRenderTarget,
  w: number,
  h: number,
  pixels: Uint8Array,
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  imgData: ImageData,
): string {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(track.fogColor, track.fogNear * 0.65, track.fogFar * 0.85);

  const hemi = new THREE.HemisphereLight(track.ambientLight, 0x334155, 1.15);
  const sun = new THREE.DirectionalLight(track.sunColor, track.sunIntensity * 1.15);
  sun.position.set(60, 95, 50);
  scene.add(hemi, sun);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];

  // Sky dome
  const skyGeo = new THREE.SphereGeometry(620, 16, 12);
  const skyMat = createAtmosphericSkyMaterial(track.id);
  scene.add(new THREE.Mesh(skyGeo, skyMat));
  disposableGeos.push(skyGeo);
  disposableMats.push(skyMat);

  const spline = new TrackSpline(track, 130);

  // Road ribbon
  const roadGeo = buildRibbonGeo(spline, 1.0, 0.08);
  let roadMat: THREE.Material;
  if (track.id === 'rainbow_road') {
    roadMat = createRainbowRoadShaderMaterial();
    (roadMat as THREE.ShaderMaterial).uniforms.uTime.value = 1.8;
  } else {
    const rTex = makeRoadPreviewTex(track.roadColor, track.curbA, track.curbB);
    disposableTex.push(rTex);
    roadMat = new THREE.MeshStandardMaterial({ map: rTex, roughness: 0.72, metalness: 0.05 });
  }
  scene.add(new THREE.Mesh(roadGeo, roadMat));
  disposableGeos.push(roadGeo);
  disposableMats.push(roadMat);

  // Signature ground/sea/lava + iconic landmark per course
  if (track.id === 'mario_circuit') {
    const groundGeo = new THREE.PlaneGeometry(1000, 1000);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x4db834, roughness: 0.9 });
    const g = new THREE.Mesh(groundGeo, groundMat);
    g.position.y = -1.2;
    scene.add(g);
    disposableGeos.push(groundGeo);
    disposableMats.push(groundMat);

    // Rolling hills in background
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3da628, roughness: 0.88 });
    const hillGeo = new THREE.SphereGeometry(48, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const h1 = new THREE.Mesh(hillGeo, hillMat);
    h1.position.copy(spline.getWorldPoint(0.09, 52, -4));
    h1.scale.set(1.4, 0.72, 1.2);
    const h2 = new THREE.Mesh(hillGeo, hillMat);
    h2.position.copy(spline.getWorldPoint(0.14, -65, -4));
    h2.scale.set(1.6, 0.85, 1.3);
    scene.add(h1, h2);
    disposableGeos.push(hillGeo);
    disposableMats.push(hillMat);

    // Peach's Castle miniature silhouette + Warp Pipes + Red Toadstools
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff3df, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.25 });
    const castle = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 16), wallMat);
    body.position.y = 8;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(7, 14, 12), roofMat);
    spire.position.y = 22;
    const towerL = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 22, 10), wallMat);
    towerL.position.set(-12, 11, 0);
    const capL = new THREE.Mesh(new THREE.ConeGeometry(4.2, 8, 10), roofMat);
    capL.position.set(-12, 26, 0);
    const towerR = towerL.clone();
    towerR.position.x = 12;
    const capR = capL.clone();
    capR.position.x = 12;
    castle.add(body, spire, towerL, capL, towerR, capR);
    const cPos = spline.getWorldPoint(0.08, -30, -1);
    castle.position.copy(cPos);
    scene.add(castle);

    for (const pt of [0.02, 0.06, 0.11]) {
      const pPos = spline.getWorldPoint(pt, 18, 0);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 6, 12), pipeMat);
      pipe.position.set(pPos.x, pPos.y + 3, pPos.z);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1.4, 12), pipeMat);
      rim.position.set(pPos.x, pPos.y + 6.2, pPos.z);
      scene.add(pipe, rim);
    }
    for (const mt of [0.04, 0.09]) {
      const mPos = spline.getWorldPoint(mt, 28, -0.5);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 5, 10), wallMat);
      stem.position.set(mPos.x, mPos.y + 2.5, mPos.z);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(5.6, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), roofMat);
      cap.position.set(mPos.x, mPos.y + 4.8, mPos.z);
      scene.add(stem, cap);
    }
    disposableMats.push(wallMat, roofMat, pipeMat);
  } else if (track.id === 'koopa_beach') {
    const oceanGeo = new THREE.PlaneGeometry(1100, 1100);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = createTropicalWaterMaterial();
    oceanMat.uniforms.uTime.value = 1.5;
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.y = -0.3;
    scene.add(ocean);
    disposableGeos.push(oceanGeo);
    disposableMats.push(oceanMat);

    // Turquoise shallow lagoon highlight + Palm trees
    const lagoonGeo = buildRibbonGeo(spline, 1.38, 0.2);
    const lagoonMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.52,
      roughness: 0.15,
    });
    scene.add(new THREE.Mesh(lagoonGeo, lagoonMat));
    disposableGeos.push(lagoonGeo);
    disposableMats.push(lagoonMat);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
    for (const pt of [0.46, 0.50, 0.55, 0.58]) {
      const side = pt < 0.52 ? -18 : 18;
      const pPos = spline.getWorldPoint(pt, side, 0);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 10, 7), trunkMat);
      trunk.position.set(pPos.x, pPos.y + 5, pPos.z);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(4.5, 3.2, 7), leafMat);
      crown.position.set(pPos.x, pPos.y + 10.2, pPos.z);
      scene.add(trunk, crown);
    }
    disposableMats.push(trunkMat, leafMat);
  } else if (track.id === 'bowsers_castle') {
    // Rich dark basalt crust + glowing molten orange lava texture (avoids HDR white clipping in RT)
    const lavaC = document.createElement('canvas');
    lavaC.width = 256;
    lavaC.height = 256;
    const lctx = lavaC.getContext('2d')!;
    lctx.fillStyle = '#240908';
    lctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 38; i++) {
      const rx = (i * 73) % 256;
      const ry = (i * 137) % 256;
      const g = lctx.createRadialGradient(rx, ry, 4, rx, ry, 28 + (i % 24));
      g.addColorStop(0, '#ff8811');
      g.addColorStop(0.45, '#dc2626');
      g.addColorStop(1, 'rgba(36, 9, 8, 0)');
      lctx.fillStyle = g;
      lctx.fillRect(0, 0, 256, 256);
    }
    const lavaTex = new THREE.CanvasTexture(lavaC);
    lavaTex.wrapS = THREE.RepeatWrapping;
    lavaTex.wrapT = THREE.RepeatWrapping;
    lavaTex.repeat.set(16, 16);
    lavaTex.colorSpace = THREE.SRGBColorSpace;
    disposableTex.push(lavaTex);

    const lavaGeo = new THREE.PlaneGeometry(1100, 1100);
    lavaGeo.rotateX(-Math.PI / 2);
    const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex });
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.position.y = -2.2;
    scene.add(lava);
    disposableGeos.push(lavaGeo);
    disposableMats.push(lavaMat);

    // Stone pillars + glowing fire braziers + Thwomp block
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3f3a47, roughness: 0.85 });
    const fireMat = new THREE.MeshBasicMaterial({ color: 0xff922b });
    for (const pt of [0.18, 0.22, 0.26]) {
      for (const s of [-1, 1]) {
        const pPos = spline.getWorldPoint(pt, s * 14, 0);
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12, 2.6), stoneMat);
        pillar.position.set(pPos.x, pPos.y + 6, pPos.z);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.6, 8), fireMat);
        flame.position.set(pPos.x, pPos.y + 13.5, pPos.z);
        scene.add(pillar, flame);
      }
    }
    const thwompPos = spline.getWorldPoint(0.22, 0, 5.5);
    const thwomp = new THREE.Mesh(new THREE.BoxGeometry(5.5, 6.8, 4.2), stoneMat);
    thwomp.position.copy(thwompPos);
    scene.add(thwomp);
    disposableMats.push(stoneMat, fireMat);
  } else {
    // Rainbow Road starry backdrop + upright glowing cosmic rings
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (const pt of [0.22, 0.29, 0.36]) {
      const f = spline.getFrameAtT(pt);
      const center = f.position.clone().add(new THREE.Vector3(0, 8, 0));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(14, 0.75, 8, 24), ringMat);
      ring.position.copy(center);
      ring.lookAt(center.clone().add(f.tangent));
      scene.add(ring);
    }
    disposableMats.push(ringMat);
  }

  // Start / Finish Archway
  const sf = spline.frames[0];
  const archMat = new THREE.MeshStandardMaterial({ color: track.accentColor, roughness: 0.35 });
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 12, 8), archMat);
  postL.position.copy(sf.position).addScaledVector(sf.right, -sf.halfWidth - 1.5).add(new THREE.Vector3(0, 6, 0));
  const postR = postL.clone();
  postR.position.copy(sf.position).addScaledVector(sf.right, sf.halfWidth + 1.5).add(new THREE.Vector3(0, 6, 0));
  const bar = new THREE.Mesh(new THREE.BoxGeometry(sf.halfWidth * 2 + 4, 2.2, 1.5), archMat);
  bar.position.copy(sf.position).add(new THREE.Vector3(0, 11.5, 0));
  bar.rotation.y = Math.atan2(sf.tangent.x, sf.tangent.z);
  scene.add(postL, postR, bar);
  disposableMats.push(archMat);

  const cam = new THREE.PerspectiveCamera(56, w / h, 0.5, 1100);
  const v = CAMERA_VIEWS[track.id];
  cam.position.copy(spline.getWorldPoint(v.camT, v.camLat, v.camY));
  cam.lookAt(spline.getWorldPoint(v.lookT, 0, v.lookY));

  const prevTarget = renderer.getRenderTarget();
  const prevClearColor = new THREE.Color();
  renderer.getClearColor(prevClearColor);
  const prevClearAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;

  renderer.setRenderTarget(rt);
  renderer.setClearColor(track.fogColor, 1);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixels);

  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClearColor, prevClearAlpha);
  renderer.shadowMap.enabled = prevShadow;

  const dst = imgData.data;
  for (let y = 0; y < h; y++) {
    const srcRow = (h - 1 - y) * w * 4;
    const dstRow = y * w * 4;
    for (let x = 0; x < w * 4; x += 4) {
      dst[dstRow + x] = LINEAR_TO_SRGB[pixels[srcRow + x]];
      dst[dstRow + x + 1] = LINEAR_TO_SRGB[pixels[srcRow + x + 1]];
      dst[dstRow + x + 2] = LINEAR_TO_SRGB[pixels[srcRow + x + 2]];
      dst[dstRow + x + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const vig = ctx.createLinearGradient(0, h * 0.56, 0, h);
  vig.addColorStop(0, 'rgba(15, 23, 42, 0)');
  vig.addColorStop(1, 'rgba(15, 23, 42, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);

  disposableGeos.forEach((g) => g.dispose());
  disposableMats.forEach((m) => m.dispose());
  disposableTex.forEach((t) => t.dispose());

  return canvas.toDataURL('image/png');
}

/**
 * Returns cached 3D course previews immediately and asynchronously renders any
 * missing course previews one-per-frame so Course Select opens with zero stutter.
 */
export function request3DTrackPreviews(
  renderer: THREE.WebGLRenderer,
  onReady?: (trackId: string, dataUrl: string) => void,
): Map<string, string> {
  if (previewCache.size >= TRACKS.length || renderInFlight) {
    return previewCache;
  }

  renderInFlight = true;
  const w = 288;
  const h = 162;
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType });
  const pixels = new Uint8Array(w * h * 4);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(w, h);

  const pending = TRACKS.filter((t) => !previewCache.has(t.id));
  let idx = 0;

  const stepNext = () => {
    if (idx >= pending.length) {
      rt.dispose();
      renderInFlight = false;
      return;
    }
    const track = pending[idx++];
    const url = renderSingleTrackPreview(renderer, track, rt, w, h, pixels, canvas, ctx, imgData);
    previewCache.set(track.id, url);
    onReady?.(track.id, url);
    window.setTimeout(stepNext, 16);
  };

  window.setTimeout(stepNext, 16);
  return previewCache;
}
