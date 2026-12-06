import * as THREE from 'three';
import { RACERS, RacerConfig } from '../data/racers';
import { DEFAULT_LOADOUT, GarageLoadout } from '../data/garage';
import { buildKartMesh, KartVisualRig } from './KartMesh';
import { createEnvCubeTexture } from '../effects/WorldShaders';

function createBackdropTexture(accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(accentHex);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  const bright = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(0.64, hsl.l + 0.14)).getStyle();
  const mid = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.0), Math.max(0.26, hsl.l * 0.85)).getStyle();
  const dark = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.9), Math.max(0.11, hsl.l * 0.34)).getStyle();

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, dark);
  grad.addColorStop(0.42, mid);
  grad.addColorStop(0.68, bright);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle diagonal arcade racing sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let x = -256; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 20, 0);
    ctx.lineTo(x - 80, 256);
    ctx.lineTo(x - 100, 256);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Renders a live, interactive 3D turntable showcase of the selected racer + kart
 * inside the Select Driver `.spotlight-3d-stage` card using `renderer.setScissor` /
 * `renderer.setViewport` on the main WebGLRenderer (zero extra WebGL contexts!).
 */
export class SpotlightStudio {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 80);
  private readonly turntable = new THREE.Group();
  private readonly studioEnv: THREE.CubeTexture;
  private readonly backdropMat: THREE.MeshBasicMaterial;
  private readonly rimRingMat: THREE.MeshBasicMaterial;
  private readonly rigCache = new Map<string, KartVisualRig>();

  private activeRig: KartVisualRig | null = null;
  private activeRacerId = '';
  private targetCanvas: HTMLCanvasElement | null = null;
  private targetCtx: CanvasRenderingContext2D | null = null;
  private backdropTex: THREE.CanvasTexture | null = null;

  private yaw = 0.52;
  private spinVel = 0;
  private isDragging = false;
  private animTime = 0;
  private cheerTimer = 0;

  constructor() {
    this.studioEnv = createEnvCubeTexture('mario_circuit');

    // Hero 3-point Pixar-style studio lighting
    const hemi = new THREE.HemisphereLight(0xfff7ed, 0x3b4252, 1.15);
    const key = new THREE.DirectionalLight(0xfff4e0, 2.05);
    key.position.set(3.8, 6.2, 6.5);
    const fill = new THREE.DirectionalLight(0xc7e9ff, 0.85);
    fill.position.set(-5.0, 3.0, 4.2);
    const rim = new THREE.DirectionalLight(0xffffff, 1.45);
    rim.position.set(-2.2, 5.4, -6.0);
    this.scene.add(hemi, key, fill, rim);

    // Curved studio cyclorama dome
    this.backdropMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(28, 20, 14), this.backdropMat);
    this.scene.add(dome);

    // Glossy rotating showcase pedestal with glowing accent trim ring
    const baseMat = new THREE.MeshPhongMaterial({
      color: 0x1e293b,
      specular: 0xf8fafc,
      shininess: 110,
      envMap: this.studioEnv,
      reflectivity: 0.22,
      combine: THREE.AddOperation,
    });
    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.05, 0.36, 32), baseMat);
    baseDisc.position.y = -0.18;
    this.rimRingMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.065, 8, 36), this.rimRingMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.0;
    this.turntable.add(baseDisc, rimRing);
    this.scene.add(this.turntable);

    this.camera.position.set(0, 2.55, 6.5);
    this.camera.lookAt(0, 1.32, 0);
  }

  public attach(canvas: HTMLCanvasElement, racer: RacerConfig, resetAngle = false, loadout?: GarageLoadout) {
    this.targetCanvas = canvas;
    this.targetCtx = canvas.getContext('2d');
    this.setRacer(racer, resetAngle, loadout);
  }

  public detach() {
    this.targetCanvas = null;
    this.targetCtx = null;
    this.isDragging = false;
  }

  public isActive(): boolean {
    return Boolean(this.targetCanvas && this.targetCanvas.isConnected && this.activeRig);
  }

  public getYaw(): number {
    return this.yaw;
  }

  public setDragging(dragging: boolean) {
    this.isDragging = dragging;
  }

  public addSpin(deltaYaw: number) {
    this.yaw += deltaYaw;
    this.spinVel = deltaYaw * 18;
  }

  public triggerCheer() {
    this.cheerTimer = 0.65;
  }

  public setRacer(racer: RacerConfig, resetAngle = false, loadout: GarageLoadout = DEFAULT_LOADOUT) {
    const cacheKey = `${racer.id}:${loadout.chassis}:${loadout.tires}:${loadout.glider}:${loadout.paint}`;
    if (this.activeRacerId === cacheKey && this.activeRig) return;

    if (this.activeRig) {
      this.turntable.remove(this.activeRig.root);
    }

    let rig = this.rigCache.get(cacheKey);
    if (!rig) {
      const idx = Math.max(0, RACERS.findIndex((r) => r.id === racer.id));
      rig = buildKartMesh(racer, false, idx + 1, this.studioEnv, undefined, loadout);
      // Keep cache bounded (max 16 combinations)
      if (this.rigCache.size >= 16) {
        const firstKey = this.rigCache.keys().next().value;
        if (firstKey) {
          this.rigCache.get(firstKey)?.dispose();
          this.rigCache.delete(firstKey);
        }
      }
      this.rigCache.set(cacheKey, rig);
    }

    this.activeRig = rig;
    this.activeRacerId = cacheKey;
    rig.root.position.set(0, 0.02, 0);
    rig.root.rotation.set(0, 0, 0);
    this.turntable.add(rig.root);

    if (resetAngle) {
      this.yaw = 0.56;
      this.spinVel = 0;
    }

    // Update studio backdrop gradient & pedestal trim ring to match racer accent color
    this.backdropTex?.dispose();
    this.backdropTex = createBackdropTexture(racer.color);
    this.backdropMat.map = this.backdropTex;
    this.backdropMat.needsUpdate = true;
    this.rimRingMat.color.set(racer.color);

    // Adjust camera framing cleanly for Barb's tall perm / Debra's afro with crisp headroom
    const distScale = racer.id === 'barb' ? 1.24 : racer.id === 'debra' ? 1.2 : 1.07;
    this.camera.position.set(0, 2.58 * distScale, 6.55 * distScale);
    this.camera.lookAt(0, racer.id === 'barb' ? 1.54 : 1.44, 0);
  }

  /**
   * Renders the live 3D kart into a scissored viewport on the main WebGLRenderer
   * and blits it cleanly into the spotlight card's 2D canvas.
   * Must be called BEFORE the main scene renders each frame.
   */
  public renderToTarget(renderer: THREE.WebGLRenderer, dt: number) {
    if (!this.targetCanvas || !this.targetCtx || !this.targetCanvas.isConnected || !this.activeRig) {
      return;
    }

    this.animTime += dt;
    if (this.cheerTimer > 0) {
      this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    }

    if (!this.isDragging) {
      if (Math.abs(this.spinVel) > 0.02) {
        this.yaw += this.spinVel * dt;
        this.spinVel *= Math.pow(0.06, dt);
      } else {
        this.spinVel = 0;
        // Gentle showroom turntable drift so the card feels alive!
        this.yaw += dt * 0.34;
      }
    }

    this.turntable.rotation.y = this.yaw;

    this.activeRig.updateAnimation({
      dt,
      time: this.animTime,
      speed: 4.5,
      steer: Math.sin(this.animTime * 1.4) * 0.25,
      driftDir: 0,
      driftTier: 0,
      isBoosting: this.cheerTimer > 0.15,
      isGrounded: true,
      starTimer: 0,
      shrinkTimer: 0,
      spinoutTimer: 0,
      squishTimer: 0,
      bulletTimer: 0,
      trickTimer: this.cheerTimer > 0 ? this.cheerTimer * 0.8 : 0,
      slopePitch: 0,
      hitFlash: 0,
      isBraking: false,
    });

    const rect = this.targetCanvas.getBoundingClientRect();
    if (rect.width < 16 || rect.height < 16) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const outW = Math.round(rect.width * dpr);
    const outH = Math.round(rect.height * dpr);
    if (this.targetCanvas.width !== outW || this.targetCanvas.height !== outH) {
      this.targetCanvas.width = outW;
      this.targetCanvas.height = outH;
    }

    const rDpr = renderer.getPixelRatio();
    const maxCssW = Math.floor(renderer.domElement.width / rDpr);
    const maxCssH = Math.floor(renderer.domElement.height / rDpr);
    const vpCssW = Math.max(16, Math.min(Math.round(rect.width), maxCssW));
    const vpCssH = Math.max(16, Math.min(Math.round(rect.height), maxCssH));

    this.camera.aspect = vpCssW / vpCssH;
    this.camera.updateProjectionMatrix();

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
    renderer.setViewport(0, 0, vpCssW, vpCssH);
    renderer.setScissor(0, 0, vpCssW, vpCssH);
    renderer.clear();
    renderer.render(this.scene, this.camera);

    const physW = Math.max(1, Math.round(vpCssW * rDpr));
    const physH = Math.max(1, Math.round(vpCssH * rDpr));
    const srcY = Math.max(0, renderer.domElement.height - physH);
    this.targetCtx.clearRect(0, 0, outW, outH);
    this.targetCtx.drawImage(renderer.domElement, 0, srcY, physW, physH, 0, 0, outW, outH);

    renderer.setViewport(prevViewport);
    renderer.setScissor(prevScissor);
    renderer.setScissorTest(prevScissorTest);
    renderer.shadowMap.enabled = prevShadow;
    renderer.setRenderTarget(prevTarget);
  }

  public dispose() {
    this.detach();
    this.backdropTex?.dispose();
    this.studioEnv.dispose();
    this.rigCache.clear();
  }
}
