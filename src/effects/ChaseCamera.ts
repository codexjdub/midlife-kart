import * as THREE from 'three';
import { Kart } from '../entities/KartPhysics';

export class ChaseCamera {
  private readonly camera: THREE.PerspectiveCamera;
  private currentPos = new THREE.Vector3();
  private currentLook = new THREE.Vector3();
  private smoothHeading = Math.PI;
  private smoothBank = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private initialized = false;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public reset(kart: Kart) {
    this.smoothHeading = kart.heading;
    this.smoothBank = 0;
    const fwdX = Math.sin(kart.heading);
    const fwdZ = Math.cos(kart.heading);
    this.currentPos.set(
      kart.position.x - fwdX * 11,
      kart.position.y + 5.0,
      kart.position.z - fwdZ * 11,
    );
    this.currentLook.set(
      kart.position.x + fwdX * 7,
      kart.position.y + 2.0,
      kart.position.z + fwdZ * 7,
    );
    this.camera.position.copy(this.currentPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.currentLook);
    this.camera.fov = 64;
    this.camera.updateProjectionMatrix();
    this.initialized = true;
  }

  public addShake(intensity = 0.6, duration = 0.35) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  public update(dt: number, kart: Kart, rearView: boolean, orbitDemo = false, time = 0, countdownProgress?: number) {
    if (!this.initialized) this.reset(kart);

    if (orbitDemo) {
      const a = time * 0.45;
      const desired = new THREE.Vector3(
        kart.position.x + Math.sin(a) * 14,
        kart.position.y + 5.8,
        kart.position.z + Math.cos(a) * 14,
      );
      this.currentPos.lerp(desired, Math.min(1, dt * 4));
      this.currentLook.lerp(new THREE.Vector3(kart.position.x, kart.position.y + 1.8, kart.position.z), Math.min(1, dt * 6));
      this.camera.position.copy(this.currentPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.currentLook);
      return;
    }

    // Classic Mario Kart 8 starting-grid cinematic camera swoop (hero front-3/4 -> chase behind kart!)
    if (countdownProgress !== undefined && countdownProgress < 0.84) {
      const p = THREE.MathUtils.clamp(countdownProgress / 0.84, 0, 1);
      // Smooth ease-in-out curve
      const ease = p * p * (3 - 2 * p);
      // Sweep from front-right (+2.15 rad) cleanly around to behind (PI rad -> behind is -fwd)
      const relAngle = THREE.MathUtils.lerp(0.85, Math.PI, ease);
      const worldAngle = kart.heading + relAngle;
      const dist = THREE.MathUtils.lerp(8.2, 10.6, ease);
      const height = THREE.MathUtils.lerp(3.1, 5.1, ease);
      const fwdX = Math.sin(kart.heading);
      const fwdZ = Math.cos(kart.heading);

      this.currentPos.set(
        kart.position.x + Math.sin(worldAngle) * dist,
        kart.position.y + height,
        kart.position.z + Math.cos(worldAngle) * dist,
      );
      this.currentLook.set(
        kart.position.x + fwdX * THREE.MathUtils.lerp(0.4, 8.5, ease * ease),
        kart.position.y + THREE.MathUtils.lerp(1.75, 2.0, ease),
        kart.position.z + fwdZ * THREE.MathUtils.lerp(0.4, 8.5, ease * ease),
      );
      this.smoothHeading = kart.heading;
      this.smoothBank = 0;
      this.camera.up.set(0, 1, 0);
      this.camera.fov = THREE.MathUtils.lerp(52, 64, ease);
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      return;
    }

    // Smoothly track kart heading (shortest angle interpolation)
    const angleDiff = Math.atan2(
      Math.sin(kart.heading - this.smoothHeading),
      Math.cos(kart.heading - this.smoothHeading),
    );
    this.smoothHeading += angleDiff * Math.min(1, dt * 7.2);

    const viewDir = rearView ? this.smoothHeading + Math.PI : this.smoothHeading;
    const fwdX = Math.sin(viewDir);
    const fwdZ = Math.cos(viewDir);

    const boosting = kart.boostTimer > 0 || kart.starTimer > 0 || kart.bulletTimer > 0;
    const dist = kart.bulletTimer > 0 ? 13.6 : boosting ? 12.2 : 10.6;
    const height = kart.bulletTimer > 0 ? 5.2 : boosting ? 4.7 : 5.1;

    const desiredPos = new THREE.Vector3(
      kart.position.x - fwdX * dist,
      kart.position.y + height,
      kart.position.z - fwdZ * dist,
    );
    const desiredLook = new THREE.Vector3(
      kart.position.x + fwdX * 8.5,
      kart.position.y + 2.0,
      kart.position.z + fwdZ * 8.5,
    );

    const posLerp = rearView ? 1.0 : Math.min(1, dt * 11.5);
    this.currentPos.lerp(desiredPos, posLerp);
    this.currentLook.lerp(desiredLook, Math.min(1, dt * 14));

    // Apply subtle camera shake on explosions/hits
    const finalPos = this.currentPos.clone();
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const s = this.shakeIntensity * (this.shakeTimer / 0.35);
      finalPos.x += (Math.random() - 0.5) * s;
      finalPos.y += (Math.random() - 0.5) * s;
    }

    // Dynamic Mario Kart 8 drift horizon banking (subtle kinetic lean into corners!)
    const targetBank = rearView ? 0 : kart.driftDir * 0.042;
    this.smoothBank = THREE.MathUtils.lerp(this.smoothBank, targetBank, Math.min(1, dt * 6));
    const rightX = -fwdZ;
    const rightZ = fwdX;
    this.camera.up.set(rightX * Math.sin(this.smoothBank), Math.cos(this.smoothBank), rightZ * Math.sin(this.smoothBank)).normalize();

    // Dynamic Mario Kart speed FOV feel
    const targetFov = kart.bulletTimer > 0 ? 82 : boosting ? 76 : 64 + Math.min(6, Math.abs(kart.speed) * 0.08);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 7));
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(finalPos);
    this.camera.lookAt(this.currentLook);
  }
}
