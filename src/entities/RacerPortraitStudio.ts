import * as THREE from 'three';
import { RACERS } from '../data/racers';
import { buildKartMesh } from './KartMesh';
import { createEnvCubeTexture } from '../effects/WorldShaders';

// Fast lookup table for linear -> sRGB gamma conversion on WebGLRenderTarget pixel readback
const LINEAR_TO_SRGB = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  const lin = i / 255;
  const srgb = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
  LINEAR_TO_SRGB[i] = Math.max(0, Math.min(255, Math.round(srgb * 255)));
}

function drawStudioBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, accentHex: string, fullKart: boolean) {
  // Vibrant Mario Kart 8-style character portrait backdrop with spotlight glow & subtle speed stripes
  const base = new THREE.Color(accentHex);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  const brightCol = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(0.68, hsl.l + 0.16)).getStyle();
  const midCol = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.max(0.28, hsl.l * 0.88)).getStyle();
  const darkCol = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.95), Math.max(0.11, hsl.l * 0.34)).getStyle();

  const rad = ctx.createRadialGradient(w * 0.5, h * (fullKart ? 0.45 : 0.42), w * 0.06, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  rad.addColorStop(0, brightCol);
  rad.addColorStop(0.55, midCol);
  rad.addColorStop(1, darkCol);
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal arcade racing sheen stripes
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.075)';
  for (let x = -h; x < w + h; x += Math.round(w * 0.18)) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + w * 0.075, 0);
    ctx.lineTo(x + w * 0.075 - h * 0.45, h);
    ctx.lineTo(x - h * 0.45, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Soft white top studio halo
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.25, 2, w * 0.5, h * 0.25, w * 0.48);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Grounded elliptical studio floor shadow for full kart preview
  if (fullKart) {
    const floor = ctx.createRadialGradient(w * 0.5, h * 0.80, w * 0.04, w * 0.5, h * 0.80, w * 0.38);
    floor.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
    floor.addColorStop(0.65, 'rgba(0, 0, 0, 0.16)');
    floor.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.56, w, h * 0.44);
  }
}

function renderTargetToDataUrl(
  renderer: THREE.WebGLRenderer,
  rt: THREE.WebGLRenderTarget,
  w: number,
  h: number,
  accentColor: string,
  fullKart: boolean,
): string {
  const pixels = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixels);

  // Convert linear WebGLRenderTarget pixels -> sRGB and flip Y (WebGL origin is bottom-left)
  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = w;
  tmpCanvas.height = h;
  const tmpCtx = tmpCanvas.getContext('2d')!;
  const imgData = tmpCtx.createImageData(w, h);
  const dst = imgData.data;

  for (let y = 0; y < h; y++) {
    const srcRow = (h - 1 - y) * w * 4;
    const dstRow = y * w * 4;
    for (let x = 0; x < w * 4; x += 4) {
      const a = pixels[srcRow + x + 3];
      if (a === 0) {
        dst[dstRow + x] = 0;
        dst[dstRow + x + 1] = 0;
        dst[dstRow + x + 2] = 0;
        dst[dstRow + x + 3] = 0;
      } else {
        // Un-premultiply if needed and convert to sRGB
        dst[dstRow + x] = LINEAR_TO_SRGB[pixels[srcRow + x]];
        dst[dstRow + x + 1] = LINEAR_TO_SRGB[pixels[srcRow + x + 1]];
        dst[dstRow + x + 2] = LINEAR_TO_SRGB[pixels[srcRow + x + 2]];
        dst[dstRow + x + 3] = a;
      }
    }
  }
  tmpCtx.putImageData(imgData, 0, 0);

  // Composite crisp transparent 3D character render onto studio backdrop
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  drawStudioBackdrop(outCtx, w, h, accentColor, fullKart);
  outCtx.drawImage(tmpCanvas, 0, 0);

  return outCanvas.toDataURL('image/png');
}

/**
 * Renders real 3D studio close-up portraits (`racer.portrait`) and full 3/4 Kart+Driver showcases
 * (`racer.kartPreview`) directly from each character's actual `buildKartMesh()` 3D model!
 * Reuses the existing WebGLRenderer so zero extra WebGL contexts are created and every UI icon
 * matches the in-game 3D character 100%.
 */
export function generate3DRacerPortraits(renderer: THREE.WebGLRenderer) {
  const bustSize = 256;
  const kartW = 420;
  const kartH = 290;

  const bustRT = new THREE.WebGLRenderTarget(bustSize, bustSize, {
    samples: 4,
    type: THREE.UnsignedByteType,
  });
  const kartRT = new THREE.WebGLRenderTarget(kartW, kartH, {
    samples: 4,
    type: THREE.UnsignedByteType,
  });

  const studioScene = new THREE.Scene();
  const studioEnv = createEnvCubeTexture('mario_circuit');

  // Hero 3-point Nintendo-style studio lighting
  const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x334155, 1.15);
  const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.85);
  keyLight.position.set(4.5, 6.5, 6.2);
  const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.72);
  fillLight.position.set(-5.2, 3.2, 4.0);
  const rimLight = new THREE.DirectionalLight(0xffffff, 1.1);
  rimLight.position.set(-2.5, 5.5, -6.0);
  studioScene.add(hemi, keyLight, fillLight, rimLight);

  const bustCam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  const kartCam = new THREE.PerspectiveCamera(34, kartW / kartH, 0.1, 60);

  const prevTarget = renderer.getRenderTarget();
  const prevClearColor = new THREE.Color();
  renderer.getClearColor(prevClearColor);
  const prevClearAlpha = renderer.getClearAlpha();
  const prevShadowEnabled = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;

  RACERS.forEach((racer, idx) => {
    const rig = buildKartMesh(racer, false, idx + 1, studioEnv);
    // Hide the flat ground contact shadow plane in transparent studio cutouts
    rig.root.children.forEach((ch) => {
      if (ch !== rig.bodyGroup && ch !== rig.bulletBillGroup) {
        ch.visible = false;
      }
    });
    // Slight heroic head turn toward the camera
    rig.headGroup.rotation.y = 0.12;
    studioScene.add(rig.root);

    // 1. Close-up 3D Character Bust Portrait (face, hair, glasses/visor/mustache, patterned outfit!)
    const headHeight = racer.id === 'barb' ? 2.52 : racer.id === 'debra' ? 2.42 : 2.26;
    const dist = racer.id === 'barb' || racer.id === 'debra' ? 3.85 : 3.32;
    bustCam.position.set(dist * 0.32, headHeight + 0.18, dist);
    bustCam.lookAt(0, headHeight - 0.10, 0.05);

    renderer.setRenderTarget(bustRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(studioScene, bustCam);
    racer.portrait = renderTargetToDataUrl(renderer, bustRT, bustSize, bustSize, racer.color, false);

    // 2. Full 3/4 3D Driver + Kart Studio Showcase for the Select Driver Spotlight!
    rig.bodyGroup.rotation.y = 0.0;
    rig.headGroup.rotation.y = 0.18;
    const kartDist = racer.id === 'barb' ? 1.12 : 1.04;
    kartCam.position.set(3.75 * kartDist, 2.75 * kartDist, 5.25 * kartDist);
    kartCam.lookAt(0, 1.54, -0.05);

    renderer.setRenderTarget(kartRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(studioScene, kartCam);
    racer.kartPreview = renderTargetToDataUrl(renderer, kartRT, kartW, kartH, racer.color, true);

    studioScene.remove(rig.root);
  });

  // Restore renderer state cleanly
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClearColor, prevClearAlpha);
  renderer.shadowMap.enabled = prevShadowEnabled;

  bustRT.dispose();
  kartRT.dispose();
  studioEnv.dispose();
}
