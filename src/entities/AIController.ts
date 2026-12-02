import * as THREE from 'three';
import { Kart } from './KartPhysics';
import { TrackSpline, TrackProjection } from '../track/TrackSpline';
import { ControlInput } from '../core/InputManager';

const _targetPos = new THREE.Vector3();
const _aiProj = {} as TrackProjection;

export class AIController {
  private preferredLane: number;
  private laneShiftTimer = 0;
  private skillFactor: number;
  private itemCooldown = 1.5;
  private ultimateCooldown = 4.0;
  private isShielding = false;
  private shieldTimer = 0;

  constructor(seedIndex: number) {
    // Spread AI preferred racing lines naturally across road width
    const lanes = [-0.52, -0.32, -0.14, 0.08, 0.28, 0.48, -0.22, 0.36];
    this.preferredLane = lanes[seedIndex % lanes.length];
    this.skillFactor = 0.91 + (seedIndex % 5) * 0.024;
    this.ultimateCooldown = 3.0 + (seedIndex % 4) * 1.4;
  }

  public computeInput(
    dt: number,
    kart: Kart,
    playerKart: Kart,
    allKarts: Kart[],
    hazards: THREE.Vector3[],
    spline: TrackSpline,
  ): { input: ControlInput; rubberBandMult: number } {
    this.laneShiftTimer -= dt;
    if (this.laneShiftTimer <= 0) {
      this.laneShiftTimer = 2.0 + Math.random() * 2.5;
      this.preferredLane = (Math.random() - 0.5) * 0.95;
    }

    const n = spline.sampleCount;
    const lookAheadSteps = 13;
    const targetFrame = spline.frames[(kart.splineIndex + lookAheadSteps) % n];

    // Apex-hugging racing line: lean toward the inside of upcoming turns (+curvature => curve right)
    const apexFrame = spline.frames[(kart.splineIndex + 10) % n];
    const apexBias = THREE.MathUtils.clamp(apexFrame.curvature * 3.6, -0.62, 0.62);
    const laneFrac = Math.abs(apexFrame.curvature) > 0.08
      ? THREE.MathUtils.lerp(this.preferredLane * 0.45, apexBias, 0.72)
      : this.preferredLane * 0.72;

    // Calculate desired lateral lane with hazard & kart avoidance
    let targetLat = laneFrac * targetFrame.halfWidth;
    if (targetFrame.openEdge) {
      // Play it safer on open Rainbow Road edges
      targetLat = THREE.MathUtils.clamp(targetLat, -targetFrame.halfWidth * 0.44, targetFrame.halfWidth * 0.44);
    }

    // Dodge nearby bananas/hazards/mutation obstacles
    for (const h of hazards) {
      const dx = h.x - kart.position.x;
      const dz = h.z - kart.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < 280) {
        const hProj = spline.projectInto(h, _aiProj, kart.splineIndex);
        if (Math.abs(hProj.lateral - kart.lateral) < 3.8) {
          targetLat += hProj.lateral > kart.lateral ? -4.8 : 4.8;
        }
      }
    }

    // Overtake slower kart directly ahead
    for (const other of allKarts) {
      if (other.id === kart.id) continue;
      const dx = other.position.x - kart.position.x;
      const dz = other.position.z - kart.position.z;
      if (dx * dx + dz * dz < 64) {
        targetLat += other.lateral > kart.lateral ? -3.0 : 3.0;
      }
    }

    targetLat = THREE.MathUtils.clamp(targetLat, -targetFrame.halfWidth * 0.78, targetFrame.halfWidth * 0.78);

    _targetPos.copy(targetFrame.position).addScaledVector(targetFrame.right, targetLat);
    const toTargetX = _targetPos.x - kart.position.x;
    const toTargetZ = _targetPos.z - kart.position.z;
    const desiredHeading = Math.atan2(toTargetX, toTargetZ);
    const angleDiff = Math.atan2(
      Math.sin(desiredHeading - kart.heading),
      Math.cos(desiredHeading - kart.heading),
    );

    const steer = THREE.MathUtils.clamp(angleDiff * 2.15, -1, 1);

    // Drift on tight corners (never drift while gliding)
    const upcomingCurve = Math.abs(spline.frames[(kart.splineIndex + 8) % n].curvature);
    const shouldDrift =
      !kart.isGliding &&
      upcomingCurve > 0.13 &&
      Math.abs(angleDiff) > 0.26 &&
      kart.speed > 26 &&
      !targetFrame.openEdge;

    // Smart Mario Kart item usage + defensive rear-shell/banana shielding for top-3 leaders
    let useItemPressed = false;
    let useItemHeld = false;
    let useItemReleased = false;
    let swapSeatPressed = false;

    // Double Dash Tandem: AI swaps seats when active slot is empty and reserve has an item!
    if (kart.coPilot && !kart.heldItem && kart.secondaryItem && kart.rouletteTimer <= 0 && kart.swapCooldown <= 0) {
      swapSeatPressed = true;
    }

    if (!kart.heldItem || kart.rouletteTimer > 0) {
      this.isShielding = false;
      this.shieldTimer = 0;
    } else {
      const item = kart.heldItem.type;
      const canShield = item === 'green_shell' || item === 'red_shell' || item === 'banana';
      const rivalBehindClose = allKarts.some((o) => {
        if (o.id === kart.id) return false;
        const dSq = o.position.distanceToSquared(kart.position);
        return dSq < 676 && o.getProgressScore() < kart.getProgressScore();
      });

      if (this.isShielding) {
        this.shieldTimer -= dt;
        if (canShield && (rivalBehindClose || this.shieldTimer > 0)) {
          useItemHeld = true;
        } else {
          this.isShielding = false;
          useItemReleased = true;
          this.itemCooldown = 1.6;
        }
      } else if (canShield && kart.rank <= 3 && rivalBehindClose && Math.random() < 0.14) {
        this.isShielding = true;
        this.shieldTimer = 2.4 + Math.random() * 1.8;
        useItemHeld = true;
      } else {
        this.itemCooldown -= dt;
        if (this.itemCooldown <= 0) {
          if (
            item === 'star' ||
            item === 'lightning' ||
            item === 'blooper' ||
            item === 'blue_shell' ||
            item === 'bullet_bill'
          ) {
            useItemPressed = true;
            this.itemCooldown = 1.8;
          } else if (item === 'golden_mushroom') {
            useItemPressed = true;
            this.itemCooldown = 0.7;
          } else if (item === 'mushroom' || item === 'triple_mushroom') {
            if (Math.abs(angleDiff) < 0.25) {
              useItemPressed = true;
              this.itemCooldown = 1.5;
            }
          } else if (item === 'super_horn') {
            const threatClose = allKarts.some(
              (o) => o.id !== kart.id && o.position.distanceToSquared(kart.position) < 180,
            );
            if (threatClose || Math.random() < 0.03) {
              useItemPressed = true;
              this.itemCooldown = 2.0;
            }
          } else if (item === 'banana' || item === 'triple_bananas') {
            const someoneBehind = allKarts.some((o) => {
              if (o.id === kart.id) return false;
              const dSq = o.position.distanceToSquared(kart.position);
              return dSq < 220 && o.getProgressScore() < kart.getProgressScore();
            });
            if (someoneBehind || Math.random() < 0.04) {
              useItemPressed = true;
              this.itemCooldown = 2.2;
            }
          } else {
            if (Math.abs(angleDiff) < 0.3) {
              useItemPressed = true;
              this.itemCooldown = 1.7;
            }
          }
        }
      }
    }

    // AI Midlife Crisis Ultimate firing (fair cadence so races feel epic!)
    let ultimatePressed = false;
    if (this.ultimateCooldown > 0) this.ultimateCooldown -= dt;
    if (kart.crisisMeter >= 100 && kart.ultimateTimer <= 0 && this.ultimateCooldown <= 0 && !kart.finished) {
      if (Math.abs(angleDiff) < 0.35 && Math.random() < 0.08) {
        ultimatePressed = true;
        this.ultimateCooldown = 8.0 + Math.random() * 4.0;
      }
    }

    // Subtle classic Mario Kart rubber-banding relative to player
    const progressDelta = kart.getProgressScore() - playerKart.getProgressScore();
    let rubberBand = this.skillFactor;
    if (!playerKart.finished) {
      if (progressDelta > 0.16) {
        rubberBand *= 0.92;
      } else if (progressDelta < -0.15) {
        rubberBand *= 1.06;
      }
    }

    return {
      input: {
        accelerate: true,
        brake: false,
        steer,
        drift: shouldDrift,
        useItemPressed,
        useItemHeld,
        useItemReleased,
        rearView: false,
        ultimatePressed,
        swapSeatPressed,
        pitchInput: kart.isGliding ? 0.35 : 0,
      },
      rubberBandMult: rubberBand,
    };
  }
}
