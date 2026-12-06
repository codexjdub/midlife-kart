import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GraphicsQuality } from '../core/Settings';

/**
 * MK8 Overdrive Selective HDR Bloom Post-Processing Pipeline.
 * Uses a HalfFloat render target so high-emissive surfaces (Anti-Gravity rails,
 * cyan hover-wheels, Spin-Boost Bumpers, Boost Pads, exhaust flames, drift sparks,
 * lava, headlights, and Ultimate shockwaves) glow cleanly while bright daytime
 * skies and tarmac remain razor-sharp.
 */
export class PostFXPipeline {
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly outputPass: OutputPass;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private enabled = true;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    const size = new THREE.Vector2();
    renderer.getSize(size);
    const w = Math.max(1, size.x);
    const h = Math.max(1, size.y);

    this.renderTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: 0,
    });

    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(w, h);

    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.42, 1.05);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
  }

  public setCamera(camera: THREE.Camera) {
    this.renderPass.camera = camera;
  }

  public setQuality(graphics: GraphicsQuality, bloomEnabled: boolean) {
    this.enabled = bloomEnabled && graphics !== 'low';
    if (graphics === 'high') {
      this.bloomPass.strength = 0.34;
      this.bloomPass.radius = 0.42;
      this.bloomPass.threshold = 1.05;
    } else {
      this.bloomPass.strength = 0.22;
      this.bloomPass.radius = 0.32;
      this.bloomPass.threshold = 1.10;
    }
  }

  public isActive(): boolean {
    return this.enabled;
  }

  public setSize(width: number, height: number, pixelRatio: number) {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  }

  public render() {
    this.composer.render();
  }

  public dispose() {
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.renderTarget.dispose();
    this.composer.dispose();
  }
}
