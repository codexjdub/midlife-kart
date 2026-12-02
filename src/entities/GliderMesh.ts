import * as THREE from 'three';
import { markShared } from '../utils/dispose';
import { mergeStaticChildrenByMaterial } from '../utils/meshMerge';

const gliderTexCache = new Map<string, THREE.CanvasTexture>();
let cachedWingGeo: THREE.BufferGeometry | null = null;
let cachedStrutGeo: THREE.BufferGeometry | null = null;
let cachedParasolGeo: THREE.BufferGeometry | null = null;

function getWingGeo(): THREE.BufferGeometry {
  if (cachedWingGeo) return cachedWingGeo;
  // Swept hang-glider delta wing with arched camber
  const geo = new THREE.PlaneGeometry(5.2, 2.55, 12, 4);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = Math.abs(x) / 2.6;
    // Sweep wingtips backward & arch canopy slightly upward in center
    const sweepZ = z - nx * nx * 0.95;
    const archY = (1 - nx * nx) * 0.42 - Math.abs(z) * 0.08;
    pos.setXYZ(i, x, archY, sweepZ);
  }
  geo.computeVertexNormals();
  cachedWingGeo = markShared(geo);
  return cachedWingGeo;
}

function getParasolGeo(): THREE.BufferGeometry {
  if (cachedParasolGeo) return cachedParasolGeo;
  const geo = new THREE.SphereGeometry(2.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42);
  geo.scale(1.18, 0.62, 1.05);
  cachedParasolGeo = markShared(geo);
  return cachedParasolGeo;
}

function getStrutGeo(): THREE.BufferGeometry {
  if (cachedStrutGeo) return cachedStrutGeo;
  cachedStrutGeo = markShared(new THREE.CylinderGeometry(0.045, 0.055, 1.95, 8));
  return cachedStrutGeo;
}

function getGliderCanopyTexture(racerId: string): THREE.CanvasTexture {
  const cached = gliderTexCache.get(racerId);
  if (cached) return cached;

  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  if (racerId === 'barb') {
    // Barb's leopard-print luxury patio parasol
    ctx.fillStyle = '#e5a94c';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 65; i++) {
      const x = (i * 53 + (i % 5) * 19) % W;
      const y = (i * 89 + (i % 7) * 11) % H;
      ctx.fillStyle = '#854d0e';
      ctx.beginPath();
      ctx.ellipse(x, y, 10, 7, (i % 4) * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0.3, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, W - 14, H - 14);
  } else if (racerId === 'rick') {
    // Big Rick's red-and-white checkered BBQ picnic canopy!
    const cell = 32;
    for (let y = 0; y < H; y += cell) {
      for (let x = 0; x < W; x += cell) {
        ctx.fillStyle = ((x / cell + y / cell) % 2 === 0) ? '#dc2626' : '#fef2f2';
        ctx.fillRect(x, y, cell, cell);
      }
    }
    ctx.fillStyle = '#facc15';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeText('BBQ AIR', 128, 128);
    ctx.fillText('BBQ AIR', 128, 128);
  } else if (racerId === 'gary') {
    // Gary's freshly mowed lawn-stripe turf kite!
    for (let x = 0; x < W; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#16a34a' : '#4ade80';
      ctx.fillRect(x, 0, 32, H);
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, W - 20, H - 20);
  } else if (racerId === 'brenda') {
    // Brenda's pleated coffee-filter chute with mocha swirl!
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 16) {
      ctx.fillStyle = 'rgba(120, 53, 15, 0.14)';
      ctx.fillRect(x, 0, 6, H);
    }
    ctx.fillStyle = '#7e22ce';
    ctx.fillRect(0, 96, W, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ESPRESSO', 128, 128);
  } else if (racerId === 'carl') {
    // Carl's folded Excel spreadsheet + bar-chart delta wing!
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, W, 38);
    // Ascending Q4 bar chart
    const bars = [50, 92, 130, 175];
    const cols = ['#22c55e', '#3b82f6', '#eab308', '#ef4444'];
    bars.forEach((h, i) => {
      ctx.fillStyle = cols[i];
      ctx.fillRect(36 + i * 48, H - 24 - h, 32, h);
    });
  } else if (racerId === 'debra') {
    // Debra's electric 80s neon-lime & hot-pink Zumba delta wing!
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ec4899');
    g.addColorStop(0.5, '#9333ea');
    g.addColorStop(1, '#a3e635');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    for (let y = 48; y <= 208; y += 64) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 32) {
        ctx.lineTo(x, y + ((x / 32) % 2 === 0 ? -16 : 16));
      }
      ctx.stroke();
    }
  } else if (racerId === 'vern') {
    // Uncle Vern's glossy burgundy & gold-flame V8 wing!
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7c2d12');
    g.addColorStop(0.5, '#ea580c');
    g.addColorStop(1, '#facc15');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, W - 20, H - 20);
  } else {
    // Linda's teal & hot-pink "50% OFF!" Extreme Couponer chute!
    ctx.fillStyle = '#0d9488';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(0, 0, W, 62);
    ctx.fillRect(0, H - 62, W, 62);
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.setLineDash([]);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('50% OFF!', 128, 128);
  }

  const tex = markShared(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  gliderTexCache.set(racerId, tex);
  return tex;
}

/**
 * Builds a character-themed 3D hang-glider rig mounted above the kart chassis.
 * Starts collapsed (`visible = false`, `scale = 0.01`) and springs open on Blue Glide Ramps.
 */
export function buildGliderMesh(racerId: string, envMap?: THREE.CubeTexture): THREE.Group {
  const root = new THREE.Group();
  root.position.set(0, 1.35, -0.42);
  root.visible = false;

  const strutMat = new THREE.MeshPhongMaterial({
    color: 0xe2e8f0,
    specular: 0xffffff,
    shininess: 120,
    envMap: envMap ?? null,
    reflectivity: envMap ? 0.25 : 0,
    combine: THREE.AddOperation,
  });

  // V-shaped mounting struts connecting kart roll-bar to canopy
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(getStrutGeo(), strutMat);
    strut.position.set(s * 0.42, 0.92, -0.05);
    strut.rotation.z = -s * 0.28;
    root.add(strut);
  }

  const canopyMat = new THREE.MeshPhongMaterial({
    map: getGliderCanopyTexture(racerId),
    color: 0xffffff,
    specular: 0xf8fafc,
    shininess: 65,
    side: THREE.DoubleSide,
  });

  const isParasol = racerId === 'barb' || racerId === 'brenda';
  const canopy = new THREE.Mesh(isParasol ? getParasolGeo() : getWingGeo(), canopyMat);
  canopy.position.set(0, isParasol ? 1.55 : 1.88, isParasol ? -0.1 : -0.15);
  root.add(canopy);

  mergeStaticChildrenByMaterial(root);
  return root;
}
