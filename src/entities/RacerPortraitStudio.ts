import * as THREE from 'three';
import { RACERS, RacerConfig } from '../data/racers';
import { buildKartMesh } from './KartMesh';
import { createEnvCubeTexture } from '../effects/WorldShaders';
import { getCachedPreview, setCachedPreview } from '../core/PreviewCache';

const BUST_SIZE = 256;

const loaded3DIds = new Set<string>();
const readyListeners = new Set<(racer: RacerConfig) => void>();
let portraitsStarted = false;
let pendingRacers: RacerConfig[] = [];
let portraitCooldownFrames = 0;

// Lazily allocated studio resources (disposed once all 8 portraits finish)
let studioScene: THREE.Scene | null = null;
let studioEnv: THREE.CubeTexture | null = null;
let studioCam: THREE.PerspectiveCamera | null = null;
let backdropMat: THREE.MeshBasicMaterial | null = null;
let backdropTex: THREE.CanvasTexture | null = null;
let outCanvas: HTMLCanvasElement | null = null;
let outCtx: CanvasRenderingContext2D | null = null;

export function getLoaded3DPortraitCount(): number {
  return loaded3DIds.size;
}

export function is3DPortraitReady(racerId: string): boolean {
  return loaded3DIds.has(racerId);
}

function makePlaceholderSvg(racer: RacerConfig): string {
  const initial = racer.name.charAt(0).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <defs>
      <radialGradient id="g" cx="50%" cy="38%" r="65%">
        <stop offset="0%" stop-color="${racer.color}"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </radialGradient>
    </defs>
    <rect width="128" height="128" fill="url(#g)"/>
    <circle cx="64" cy="48" r="22" fill="rgba(255,255,255,0.22)"/>
    <path d="M26 116 C28 84 44 74 64 74 C84 74 100 84 102 116 Z" fill="rgba(255,255,255,0.22)"/>
    <text x="64" y="76" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="44" fill="rgba(255,255,255,0.92)">${initial}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Populates crisp lightweight SVG placeholder silhouettes synchronously (<1ms)
 * so the Title Screen renders immediately with zero broken images.
 */
export function seedPortraitPlaceholders() {
  for (const r of RACERS) {
    if (!r.portrait) {
      r.portrait = makePlaceholderSvg(r);
    }
  }
}

function makeStudioBackdropTexture(accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const base = new THREE.Color(accentHex);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  const brightCol = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(0.68, hsl.l + 0.16)).getStyle();
  const midCol = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.max(0.28, hsl.l * 0.88)).getStyle();
  const darkCol = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.95), Math.max(0.11, hsl.l * 0.34)).getStyle();

  const rad = ctx.createRadialGradient(128, 108, 14, 128, 128, 175);
  rad.addColorStop(0, brightCol);
  rad.addColorStop(0.55, midCol);
  rad.addColorStop(1, darkCol);
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let x = -256; x < 512; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x - 95, 256);
    ctx.lineTo(x - 113, 256);
    ctx.closePath();
    ctx.fill();
  }

  const halo = ctx.createRadialGradient(128, 64, 4, 128, 64, 118);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ensureStudio() {
  if (studioScene) return;

  studioScene = new THREE.Scene();
  studioEnv = createEnvCubeTexture('mario_circuit');

  const hemi = new THREE.HemisphereLight(0xfff7ed, 0x3b4252, 1.15);
  const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.05);
  keyLight.position.set(3.8, 5.8, 6.4);
  const fillLight = new THREE.DirectionalLight(0xc7e9ff, 0.85);
  fillLight.position.set(-5.0, 2.8, 4.4);
  const rimLight = new THREE.DirectionalLight(0xffffff, 1.45);
  rimLight.position.set(-2.2, 5.4, -5.8);
  studioScene.add(hemi, keyLight, fillLight, rimLight);

  backdropMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false });
  const backdropPlane = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), backdropMat);
  backdropPlane.position.set(-1.5, 2.2, -5.5);
  backdropPlane.lookAt(1.5, 2.5, 5.0);
  studioScene.add(backdropPlane);

  studioCam = new THREE.PerspectiveCamera(32, 1, 0.1, 40);

  outCanvas = document.createElement('canvas');
  outCanvas.width = BUST_SIZE;
  outCanvas.height = BUST_SIZE;
  outCtx = outCanvas.getContext('2d')!;
}

function disposeStudio() {
  backdropTex?.dispose();
  backdropTex = null;
  studioEnv?.dispose();
  studioEnv = null;
  backdropMat?.dispose();
  backdropMat = null;
  studioScene = null;
  studioCam = null;
}

function notifyReady(racer: RacerConfig) {
  loaded3DIds.add(racer.id);
  readyListeners.forEach((fn) => fn(racer));
  window.dispatchEvent(new CustomEvent('mk-portrait-ready', { detail: racer.id }));
}

/**
 * Non-blocking, IndexedDB-cached 3D portrait initializer.
 * Restores cached portraits immediately and queues any misses to render
 * one-per-frame inside GameEngine's render loop (zero ReadPixels stall!).
 */
export function start3DRacerPortraits(onPortraitReady?: (racer: RacerConfig) => void) {
  seedPortraitPlaceholders();
  if (onPortraitReady) {
    readyListeners.add(onPortraitReady);
    // Replay any already-loaded 3D portraits
    RACERS.forEach((r) => {
      if (loaded3DIds.has(r.id)) onPortraitReady(r);
    });
  }
  if (portraitsStarted) return;
  portraitsStarted = true;

  Promise.all(
    RACERS.map(async (racer) => {
      const bust = await getCachedPreview('bust', racer.id);
      if (bust) {
        racer.portrait = bust;
        notifyReady(racer);
        return null;
      }
      return racer;
    }),
  ).then((results) => {
    const missing = results.filter((r): r is RacerConfig => r !== null);
    if (missing.length > 0) {
      window.setTimeout(() => {
        pendingRacers.push(...missing);
      }, 120);
    }
  });
}

/**
 * Renders at most one uncached 3D racer bust portrait per frame via scissored
 * framebuffer viewport + 2D canvas blit (full ACES tone mapping, zero ReadPixels stall).
 * Must be called BEFORE the main scene renders each frame.
 */
export function stepPendingRacerPortrait(renderer: THREE.WebGLRenderer): boolean {
  if (pendingRacers.length === 0) return false;
  if (portraitCooldownFrames > 0) {
    portraitCooldownFrames--;
    return false;
  }

  const racer = pendingRacers.shift()!;
  if (loaded3DIds.has(racer.id)) return false;
  portraitCooldownFrames = 2;

  ensureStudio();
  if (!studioScene || !studioEnv || !studioCam || !backdropMat || !outCanvas || !outCtx) return false;

  const racerNum = RACERS.findIndex((r) => r.id === racer.id) + 1;
  const rig = buildKartMesh(racer, false, racerNum, studioEnv);
  rig.root.children.forEach((ch) => {
    if (ch !== rig.bodyGroup && ch !== rig.bulletBillGroup) {
      ch.visible = false;
    }
  });
  rig.headGroup.rotation.y = 0.12;
  studioScene.add(rig.root);

  backdropTex?.dispose();
  backdropTex = makeStudioBackdropTexture(racer.color);
  backdropMat.map = backdropTex;
  backdropMat.needsUpdate = true;

  const headHeight = racer.id === 'barb' ? 2.58 : racer.id === 'debra' || racer.id === 'brenda' ? 2.40 : 2.28;
  const dist = racer.id === 'barb' ? 4.05 : racer.id === 'debra' || racer.id === 'carl' || racer.id === 'brenda' ? 3.72 : 3.22;
  studioCam.position.set(dist * 0.28, headHeight + 0.14, dist);
  studioCam.lookAt(0, headHeight - 0.12, 0.06);

  const dpr = renderer.getPixelRatio();
  const cssSize = Math.min(
    BUST_SIZE,
    Math.floor(renderer.domElement.width / dpr),
    Math.floor(renderer.domElement.height / dpr),
  );
  const physSize = Math.max(1, Math.round(cssSize * dpr));

  const prevTarget = renderer.getRenderTarget();
  const prevShadow = renderer.shadowMap.enabled;
  const prevScissorTest = renderer.getScissorTest();
  const prevViewport = new THREE.Vector4();
  const prevScissor = new THREE.Vector4();
  renderer.getViewport(prevViewport);
  renderer.getScissor(prevScissor);

  renderer.setRenderTarget(null);
  renderer.shadowMap.enabled = false;
  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, cssSize, cssSize);
  renderer.setScissor(0, 0, cssSize, cssSize);
  renderer.clear();
  renderer.render(studioScene, studioCam);

  const srcY = Math.max(0, renderer.domElement.height - physSize);
  outCtx.clearRect(0, 0, BUST_SIZE, BUST_SIZE);
  outCtx.drawImage(renderer.domElement, 0, srcY, physSize, physSize, 0, 0, BUST_SIZE, BUST_SIZE);

  const bustUrl = outCanvas.toDataURL('image/jpeg', 0.9);

  studioScene.remove(rig.root);
  rig.dispose();

  renderer.setViewport(prevViewport);
  renderer.setScissor(prevScissor);
  renderer.setScissorTest(prevScissorTest);
  renderer.shadowMap.enabled = prevShadow;
  renderer.setRenderTarget(prevTarget);

  racer.portrait = bustUrl;
  void setCachedPreview('bust', racer.id, bustUrl);
  notifyReady(racer);

  if (pendingRacers.length === 0) {
    disposeStudio();
  }
  return true;
}
