import * as THREE from 'three';
import { Kart } from '../entities/KartPhysics';

export class ChaseCamera {
  private readonly camera: THREE.PerspectiveCamera;
  private currentPos = new THREE.Vector3();
  private currentLook = new THREE.Vector3();
  private readonly desiredPosTmp = new THREE.Vector3();
  private readonly desiredLookTmp = new THREE.Vector3();
  private readonly finalPosTmp = new THREE.Vector3();
  private smoothHeading = Math.PI;
  private smoothBank = 0;
  private smoothDriftOffset = 0;
  private shakeTimer = 0;
  private shakeDuration = 0.35;
  private shakeIntensity = 0;
  private initialized = false;
  private previewSpinOffset = 0;
  private smoothOrbitOffset = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public addPreviewSpin(deltaYaw: number) {
    this.previewSpinOffset += deltaYaw;
  }

  public resetPreviewSpin() {
    this.previewSpinOffset = 0;
  }

  public snapPodium(center: THREE.Vector3) {
    const dist = 14.2;
    this.currentPos.set(center.x, center.y + 4.7, center.z + dist);
    this.currentLook.set(center.x, center.y + 3.35, center.z);
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
    this.camera.up.set(0, 1, 0);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.initialized = true;
  }

  public updatePodium(dt: number, center: THREE.Vector3, time: number) {
    const a = Math.sin(time * 0.45) * 0.42;
    const dist = 14.2;
    this.desiredPosTmp.set(
      center.x + Math.sin(a) * dist,
      center.y + 4.7 + Math.sin(time * 0.85) * 0.22,
      center.z + Math.cos(a) * dist,
    );
    this.desiredLookTmp.set(center.x, center.y + 3.35, center.z);
    this.currentPos.lerp(this.desiredPosTmp, Math.min(1, dt * 4.5));
    this.currentLook.lerp(this.desiredLookTmp, Math.min(1, dt * 5.5));
    if (Math.abs(this.camera.fov - 50) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 50, Math.min(1, dt * 5));
      this.camera.updateProjectionMatrix();
    }
    this.camera.up.set(0, 1, 0);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public reset(kart: Kart) {
    this.smoothHeading = kart.heading;
    this.smoothBank = 0;
    this.smoothDriftOffset = 0;
    this.smoothOrbitOffset = 0;
    this.shakeTimer = 0;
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
    this.shakeDuration = Math.max(this.shakeDuration, duration);
  }

  public update(
    dt: number,
    kart: Kart,
    rearView: boolean,
    orbitDemo = false,
    time = 0,
    countdownProgress?: number,
    orbitSideSplit = false,
  ) {
    if (!this.initialized) this.reset(kart);

    if (orbitDemo) {
      const a = time * 0.45 + this.previewSpinOffset;
      const targetOffset = orbitSideSplit ? 3.45 : 0;
      this.smoothOrbitOffset = THREE.MathUtils.lerp(this.smoothOrbitOffset, targetOffset, Math.min(1, dt * 5.2));
      // Camera screen-right vector on XZ plane: fwd=(-sin a, -cos a) => right=(cos a, -sin a)
      const camRightX = Math.cos(a);
      const camRightZ = -Math.sin(a);
      const radius = orbitSideSplit ? 11.4 : 12.2;

      this.desiredPosTmp.set(
        kart.position.x + Math.sin(a) * radius + camRightX * this.smoothOrbitOffset * 0.38,
        kart.position.y + 4.65,
        kart.position.z + Math.cos(a) * radius + camRightZ * this.smoothOrbitOffset * 0.38,
      );
      this.desiredLookTmp.set(
        kart.position.x + camRightX * this.smoothOrbitOffset,
        kart.position.y + 1.8,
        kart.position.z + camRightZ * this.smoothOrbitOffset,
      );
      this.currentPos.lerp(this.desiredPosTmp, Math.min(1, dt * 6));
      this.currentLook.lerp(this.desiredLookTmp, Math.min(1, dt * 7));
      if (Math.abs(this.camera.fov - 62) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 62, Math.min(1, dt * 5));
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.copy(this.currentPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.currentLook);
      return;
    }

    // Classic Mario Kart 8 starting-grid cinematic camera swoop (hero front-3/4 -> chase behind kart!)
    if (countdownProgress !== undefined && countdownProgress < 0.84) {
      const p = THREE.MathUtils.clamp(countdownProgress / 0.84, 0, 1);
      const ease = p * p * (3 - 2 * p);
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
      this.smoothDriftOffset = 0;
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
    this.smoothHeading += angleDiff * Math.min(1, dt * 7.6);

    const viewDir = rearView ? this.smoothHeading + Math.PI : this.smoothHeading;
    const fwdX = Math.sin(viewDir);
    const fwdZ = Math.cos(viewDir);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    // Mario Kart 8 Deluxe corner look-ahead: shift look target into the drift apex!
    const targetDriftLook = rearView ? 0 : kart.driftDir * 2.35;
    this.smoothDriftOffset = THREE.MathUtils.lerp(this.smoothDriftOffset, targetDriftLook, Math.min(1, dt * 5.8));

    const spinBoosting = kart.spinBoostTimer > 0;
    const boosting = kart.boostTimer > 0 || spinBoosting || kart.starTimer > 0 || kart.bulletTimer > 0 || kart.ultimateTimer > 0;
    const isGliding = kart.isGliding;
    const dist = kart.bulletTimer > 0 ? 13.6 : isGliding ? 12.8 : spinBoosting ? 12.6 : boosting ? 12.2 : 10.6;
    const height = kart.bulletTimer > 0 ? 5.2 : isGliding ? 5.75 : boosting ? 4.75 : 5.1;

    this.desiredPosTmp.set(
      kart.position.x - fwdX * dist - rightX * this.smoothDriftOffset * 0.42,
      kart.position.y + height,
      kart.position.z - fwdZ * dist - rightZ * this.smoothDriftOffset * 0.42,
    );
    this.desiredLookTmp.set(
      kart.position.x + fwdX * 8.6 + rightX * this.smoothDriftOffset,
      kart.position.y + (isGliding ? 1.4 : 2.0),
      kart.position.z + fwdZ * 8.6 + rightZ * this.smoothDriftOffset,
    );

    const xzLerp = rearView ? 1.0 : Math.min(1, dt * 11.8);
    const yLerp = rearView ? 1.0 : Math.min(1, dt * (kart.isGrounded ? 10.5 : isGliding ? 5.2 : 6.2));
    this.currentPos.x = THREE.MathUtils.lerp(this.currentPos.x, this.desiredPosTmp.x, xzLerp);
    this.currentPos.z = THREE.MathUtils.lerp(this.currentPos.z, this.desiredPosTmp.z, xzLerp);
    this.currentPos.y = THREE.MathUtils.lerp(this.currentPos.y, this.desiredPosTmp.y, yLerp);
    this.currentLook.lerp(this.desiredLookTmp, rearView ? 1.0 : Math.min(1, dt * 14));

    // Apply smooth decaying camera shake on hits/explosions
    this.finalPosTmp.copy(this.currentPos);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer / Math.max(0.05, this.shakeDuration);
      const s = this.shakeIntensity * decay * decay;
      this.finalPosTmp.x += (Math.random() - 0.5) * s;
      this.finalPosTmp.y += (Math.random() - 0.5) * s;
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    // Dynamic Mario Kart 8 Anti-Gravity horizon banking + kinetic drift roll!
    const antiGravBank = rearView ? 0 : kart.bankAngle * 0.65;
    const targetBank = rearView ? 0 : antiGravBank + kart.driftDir * 0.055;
    this.smoothBank = THREE.MathUtils.lerp(this.smoothBank, targetBank, Math.min(1, dt * 6.5));
    this.camera.up.set(rightX * Math.sin(this.smoothBank), Math.cos(this.smoothBank), rightZ * Math.sin(this.smoothBank)).normalize();

    // Dynamic Mario Kart speed FOV feel (extra punch on Spin-Boost & Glider!)
    const targetFov =
      kart.bulletTimer > 0
        ? 82
        : spinBoosting
          ? 79
          : isGliding
            ? 74
            : boosting
              ? 76
              : 64 + Math.min(11, Math.abs(kart.speed) * 0.1) + (kart.isAntiGrav ? 2.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 7.5));
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.finalPosTmp);
    this.camera.lookAt(this.currentLook);
  }

  /** Dramatic low side-angle finish-line broadcast sweep for Photo-Finish slow-mo! */
  public updatePhotoFinish(dt: number, kart: Kart, progress: number) {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const angle = kart.heading + Math.PI * 0.42 - p * 0.65;
    const dist = THREE.MathUtils.lerp(8.6, 10.4, p);
    const height = THREE.MathUtils.lerp(2.4, 3.2, p);

    this.desiredPosTmp.set(
      kart.position.x + Math.sin(angle) * dist,
      kart.position.y + height,
      kart.position.z + Math.cos(angle) * dist,
    );
    this.desiredLookTmp.set(kart.position.x, kart.position.y + 1.55, kart.position.z);

    this.currentPos.lerp(this.desiredPosTmp, Math.min(1, dt * 9));
    this.currentLook.lerp(this.desiredLookTmp, Math.min(1, dt * 12));
    if (Math.abs(this.camera.fov - 50) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 50, Math.min(1, dt * 8));
      this.camera.updateProjectionMatrix();
    }
    this.camera.up.set(0, 1, 0);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
}
