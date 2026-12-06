import * as THREE from 'three';
import { TRACKS, TrackConfig } from '../data/tracks';
import { TrackSpline } from './TrackSpline';
import { buildTrackScene } from './TrackBuilder';
import { createEnvCubeTexture } from '../effects/WorldShaders';
import { getCachedPreview, setCachedPreview } from '../core/PreviewCache';

const previewCache = new Map<string, string>();
const readyListeners = new Set<(trackId: string, dataUrl: string) => void>();
let cacheChecked = false;
let pendingQueue: TrackConfig[] = [];
let cooldownFrames = 0;

const THUMB_W = 320;
const THUMB_H = 180;

// Hand-tuned landmark cameras for each real 3D track scene
interface TrackCameraSpec {
  camPos: (spline: TrackSpline) => THREE.Vector3;
  lookAt: (spline: TrackSpline) => THREE.Vector3;
  fov: number;
  simTime: number;
}

const CAMERA_SPECS: Record<TrackConfig['id'], TrackCameraSpec> = {
  // Frames Start/Finish gantry, red-white curbs, green warp pipes, spotted toadstools & Peach's Castle!
  mario_circuit: {
    camPos: (s) => s.getWorldPoint(0.955, -14, 15),
    lookAt: () => new THREE.Vector3(58, 9, -58),
    fov: 54,
    simTime: 1.5,
  },
  // Frames the turquoise lagoon crossing, golden sandy road, palm trees, ramp & tropical sea!
  koopa_beach: {
    camPos: (s) => s.getWorldPoint(0.425, 6, 11.5),
    lookAt: (s) => s.getWorldPoint(0.54, -2, 2.2),
    fov: 54,
    simTime: 2.2,
  },
  // Frames dark stone bridge, fire braziers, BOTH slamming Thwomps & glowing molten lava!
  bowsers_castle: {
    camPos: (s) => s.getWorldPoint(0.165, 5.5, 9.5),
    lookAt: (s) => s.getWorldPoint(0.24, 0, 4.5),
    fov: 56,
    simTime: 1.8,
  },
  // Frames the glowing iridescent rainbow ribbon sweeping up into space with neon star rings!
  rainbow_road: {
    camPos: (s) => s.getWorldPoint(0.03, -6, 9.5),
    lookAt: (s) => s.getWorldPoint(0.155, 0, 4.5),
    fov: 58,
    simTime: 2.5,
  },
  // Frames Maple Drive suburban houses, white picket fences, HOA bylaw sign, lawn sprinkler & rogue riding mower!
  hoa_cul_de_sac: {
    camPos: (s) => s.getWorldPoint(0.025, 6.5, 9.5),
    lookAt: (s) => s.getWorldPoint(0.155, -2.0, 3.2),
    fov: 56,
    simTime: 1.4,
  },
  // Frames the Sunday parking lot, parked SUVs, and giant MEGA-MART Wholesale Club entrance!
  mega_mart: {
    camPos: (s) => s.getWorldPoint(0.08, 6.0, 10.5),
    lookAt: (s) => s.getWorldPoint(0.21, 0, 7.5),
    fov: 58,
    simTime: 1.2,
  },
  // Frames turquoise Pickleball courts, club nets, pergolas & bouncing neon pickleballs!
  pickleball_club: {
    camPos: (s) => s.getWorldPoint(0.05, 6.5, 10.0),
    lookAt: (s) => s.getWorldPoint(0.18, 0, 4.5),
    fov: 58,
    simTime: 1.4,
  },
  // Frames DMV "NOW SERVING #407" gantry, orange road-test cones & sliding waiting benches!
  dmv_driftway: {
    camPos: (s) => s.getWorldPoint(0.04, 6.0, 10.0),
    lookAt: (s) => s.getWorldPoint(0.17, 0, 4.5),
    fov: 58,
    simTime: 1.4,
  },
};

let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function ensureScratchCanvas() {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = THUMB_W;
    scratchCanvas.height = THUMB_H;
    scratchCtx = scratchCanvas.getContext('2d')!;
  }
  return { canvas: scratchCanvas, ctx: scratchCtx! };
}

function renderRealTrackThumbnail(renderer: THREE.WebGLRenderer, track: TrackConfig): string {
  const scene = new THREE.Scene();

  const hemi = new THREE.HemisphereLight(
    track.ambientLight,
    track.id === 'mario_circuit' || track.id === 'hoa_cul_de_sac' || track.id === 'pickleball_club'
      ? 0x5c7f5a
      : track.id === 'koopa_beach'
        ? 0xcbb892
        : track.id === 'bowsers_castle'
          ? 0x9a3412
          : track.id === 'mega_mart' || track.id === 'dmv_driftway'
            ? 0x94a3b8
            : 0x3b2f7a,
    track.id === 'bowsers_castle' ? 1.25 : 1.05,
  );
  const sun = new THREE.DirectionalLight(track.sunColor, track.sunIntensity * 1.18);
  sun.position.set(55, 90, 45);
  const rim = new THREE.DirectionalLight(
    track.id === 'bowsers_castle' ? 0xf97316 : track.id === 'rainbow_road' ? 0xf472b6 : 0xbae6fd,
    0.8,
  );
  rim.position.set(-70, 55, -60);
  scene.add(hemi, sun, rim);

  const envCube = createEnvCubeTexture(track.id);
  const spline = new TrackSpline(track, 180);
  const built = buildTrackScene(spline, scene, envCube);

  const spec = CAMERA_SPECS[track.id];
  built.updateVisuals(spec.simTime, 0.016);

  const cam = new THREE.PerspectiveCamera(spec.fov, THUMB_W / THUMB_H, 0.5, 1400);
  cam.position.copy(spec.camPos(spline));
  cam.lookAt(spec.lookAt(spline));

  // Render via main framebuffer scissor/viewport so ACESFilmicToneMapping + sRGB apply cleanly
  // (zero HDR washout on lava/rainbow and zero slow readRenderTargetPixels stall!)
  const dpr = renderer.getPixelRatio();
  const cssW = Math.min(THUMB_W, Math.floor(renderer.domElement.width / dpr));
  const cssH = Math.min(THUMB_H, Math.floor(renderer.domElement.height / dpr));
  const physW = Math.max(1, Math.round(cssW * dpr));
  const physH = Math.max(1, Math.round(cssH * dpr));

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
  renderer.setViewport(0, 0, cssW, cssH);
  renderer.setScissor(0, 0, cssW, cssH);
  renderer.clear();
  renderer.render(scene, cam);

  const { canvas, ctx } = ensureScratchCanvas();
  const srcY = Math.max(0, renderer.domElement.height - physH);
  ctx.clearRect(0, 0, THUMB_W, THUMB_H);
  ctx.drawImage(renderer.domElement, 0, srcY, physW, physH, 0, 0, THUMB_W, THUMB_H);

  // Subtle bottom readability gradient for card pills
  const vig = ctx.createLinearGradient(0, THUMB_H * 0.62, 0, THUMB_H);
  vig.addColorStop(0, 'rgba(15, 23, 42, 0)');
  vig.addColorStop(1, 'rgba(15, 23, 42, 0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, THUMB_H * 0.62, THUMB_W, THUMB_H * 0.38);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.88);

  // Restore renderer state completely (caller renders the real frame right after)
  renderer.setViewport(prevViewport);
  renderer.setScissor(prevScissor);
  renderer.setScissorTest(prevScissorTest);
  renderer.shadowMap.enabled = prevShadow;
  renderer.setRenderTarget(prevTarget);

  built.dispose();
  envCube.dispose();

  return dataUrl;
}

export function getLoadedTrackPreviewCount(): number {
  return previewCache.size;
}

export function hasPendingTrackPreviews(): boolean {
  return pendingQueue.length > 0;
}

/**
 * Requests real-geometry 3D course thumbnails.
 * Immediately restores any cached thumbnails from IndexedDB and queues missing ones
 * to render lazily (one per frame) inside the engine loop.
 */
export function request3DTrackPreviews(
  onReady?: (trackId: string, dataUrl: string) => void,
): Map<string, string> {
  if (onReady) {
    readyListeners.add(onReady);
    // Replay anything already in memory cache
    previewCache.forEach((url, id) => onReady(id, url));
  }

  if (cacheChecked) {
    return previewCache;
  }
  cacheChecked = true;

  Promise.all(
    TRACKS.map(async (track) => {
      if (previewCache.has(track.id)) return null;
      const cached = await getCachedPreview('track', track.id);
      if (cached) {
        previewCache.set(track.id, cached);
        readyListeners.forEach((fn) => fn(track.id, cached));
        return null;
      }
      return track;
    }),
  ).then((results) => {
    const missing = results.filter((t): t is TrackConfig => t !== null);
    if (missing.length > 0) {
      window.setTimeout(() => {
        pendingQueue.push(...missing);
      }, 140);
    }
  });

  return previewCache;
}

/**
 * Called at the start of GameEngine's render frame (before main scene draw)
 * so at most one uncached real-geometry track thumbnail renders per frame
 * without ever flickering on screen.
 */
export function stepPendingTrackPreview(renderer: THREE.WebGLRenderer): boolean {
  if (pendingQueue.length === 0) return false;
  if (cooldownFrames > 0) {
    cooldownFrames--;
    return false;
  }

  const track = pendingQueue.shift()!;
  if (previewCache.has(track.id)) return false;

  const url = renderRealTrackThumbnail(renderer, track);
  previewCache.set(track.id, url);
  void setCachedPreview('track', track.id, url);
  readyListeners.forEach((fn) => fn(track.id, url));
  cooldownFrames = 2;
  return true;
}
