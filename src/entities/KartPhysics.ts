import * as THREE from 'three';
import { RacerConfig, PhysicsTuning, getRacerPhysics } from '../data/racers';
import { TrackSpline, TrackProjection } from '../track/TrackSpline';
import { BuiltTrack } from '../track/TrackBuilder';
import { ControlInput } from '../core/InputManager';
import { ItemType } from '../data/items';
import { KartVisualRig } from './KartMesh';

export interface HeldItem {
  type: ItemType;
  uses: number;
}

export class Kart {
  public readonly id: number;
  public readonly racer: RacerConfig;
  public readonly isPlayer: boolean;
  public readonly tuning: PhysicsTuning;
  public readonly rig: KartVisualRig;

  public position = new THREE.Vector3();
  public heading = Math.PI; // radians, forward = (sin h, 0, cos h)
  public speed = 0;
  public verticalVel = 0;
  public isGrounded = true;

  // Drift & Mini-Turbo
  public driftDir: -1 | 0 | 1 = 0; // +1 = left, -1 = right
  public driftCharge = 0;
  public driftTier: 0 | 1 | 2 | 3 = 0;
  private wasDriftPressed = false;
  private wasOnRamp = false;

  // Boosts & Status
  public boostTimer = 0;
  public boostStrength = 0;
  public spinoutTimer = 0;
  public starTimer = 0;
  public shrinkTimer = 0;
  public invulnTimer = 0;
  public blooperTimer = 0;
  public stallTimer = 0;
  public towTimer = 0;

  // Progress & Race State
  public splineIndex = 0;
  public trackT = 0;
  public lateral = 0;
  public lastSafeIndex = 0;
  public lap = 1;
  public maxSectorReached = 0; // 0, 1, 2, 3 anti-cheat lap checkpoints
  public rank = 1;
  public coins = 0;
  public wrongWay = false;
  public finished = false;
  public finishTime = 0;
  public bestLapTime = Infinity;
  public currentLapStart = 0;

  // Items
  public heldItem: HeldItem | null = null;
  public rouletteTimer = 0;
  public pendingItem: HeldItem | null = null;

  // Events triggered during step (read by GameEngine for SFX/particles)
  public events: string[] = [];

  constructor(
    id: number,
    racer: RacerConfig,
    isPlayer: boolean,
    cc: 50 | 100 | 150,
    rig: KartVisualRig,
  ) {
    this.id = id;
    this.racer = racer;
    this.isPlayer = isPlayer;
    this.tuning = getRacerPhysics(racer, cc);
    this.rig = rig;
  }

  public placeAtStartGrid(spline: TrackSpline, gridIndex: number) {
    // 2 columns x 4 rows just behind start/finish line
    const row = Math.floor(gridIndex / 2);
    const col = gridIndex % 2 === 0 ? -1 : 1;
    const distBack = 9 + row * 7.5;
    const tStart = (((-distBack / spline.totalLength) % 1) + 1) % 1;
    const frame = spline.getFrameAtT(tStart);
    const latOffset = col * 3.6;

    this.position.copy(frame.position).addScaledVector(frame.right, latOffset);
    this.heading = Math.atan2(frame.tangent.x, frame.tangent.z);
    this.splineIndex = frame.index;
    this.lastSafeIndex = frame.index;
    this.trackT = tStart;
    this.lateral = latOffset;
    this.speed = 0;
    this.verticalVel = 0;
    this.isGrounded = true;
    this.lap = 1;
    this.maxSectorReached = 0;
    this.finished = false;
    this.finishTime = 0;
    this.bestLapTime = Infinity;
    this.currentLapStart = 0;
    this.coins = 0;
    this.heldItem = null;
    this.pendingItem = null;
    this.rouletteTimer = 0;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    this.boostTimer = 0;
    this.spinoutTimer = 0;
    this.starTimer = 0;
    this.shrinkTimer = 0;
    this.invulnTimer = 0;
    this.blooperTimer = 0;
    this.stallTimer = 0;
    this.towTimer = 0;
    this.syncMesh();
  }

  public getProgressScore(): number {
    // Handle karts still behind the start line on Lap 1 (t > 0.85 before crossing start)
    const effectiveT = this.lap === 1 && this.maxSectorReached === 0 && this.trackT > 0.75
      ? this.trackT - 1
      : this.trackT;
    return (this.lap - 1) + effectiveT;
  }

  public triggerBoost(duration: number, strength: number) {
    this.boostTimer = Math.max(this.boostTimer, duration);
    this.boostStrength = Math.max(this.boostStrength, strength);
    this.events.push('boost');
  }

  public triggerSpinout(duration = 1.15, dropCoins = true) {
    if (this.starTimer > 0 || this.invulnTimer > 0 || this.towTimer > 0) return;
    this.spinoutTimer = duration;
    this.invulnTimer = duration + 1.1;
    this.speed *= 0.25;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    if (dropCoins && this.coins > 0) {
      this.coins = Math.max(0, this.coins - 3);
    }
    this.events.push('hit');
  }

  public triggerShrink(duration = 5.5) {
    if (this.starTimer > 0) return;
    this.shrinkTimer = duration;
    this.spinoutTimer = Math.max(this.spinoutTimer, 0.65);
    this.heldItem = null;
    this.pendingItem = null;
    this.rouletteTimer = 0;
    this.speed *= 0.45;
  }

  public step(
    dt: number,
    raceTime: number,
    input: ControlInput,
    spline: TrackSpline,
    builtTrack: BuiltTrack,
    speedMultiplier = 1.0,
  ): TrackProjection {
    this.events.length = 0;

    // Timers
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.boostTimer === 0) this.boostStrength = 0;
    }
    if (this.spinoutTimer > 0) this.spinoutTimer = Math.max(0, this.spinoutTimer - dt);
    if (this.starTimer > 0) this.starTimer = Math.max(0, this.starTimer - dt);
    if (this.shrinkTimer > 0) this.shrinkTimer = Math.max(0, this.shrinkTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.blooperTimer > 0) this.blooperTimer = Math.max(0, this.blooperTimer - dt);
    if (this.stallTimer > 0) this.stallTimer = Math.max(0, this.stallTimer - dt);

    // Lakitu tow recovery (when fallen off Rainbow Road)
    if (this.towTimer > 0) {
      this.towTimer = Math.max(0, this.towTimer - dt);
      const safeFrame = spline.frames[this.lastSafeIndex];
      const targetPos = safeFrame.position.clone().add(new THREE.Vector3(0, 1.8 * this.towTimer, 0));
      this.position.lerp(targetPos, 0.16);
      this.heading = Math.atan2(safeFrame.tangent.x, safeFrame.tangent.z);
      this.speed = 0;
      this.verticalVel = 0;
      this.isGrounded = this.towTimer === 0;
      const proj = spline.project(this.position, this.lastSafeIndex);
      this.syncMesh();
      return proj;
    }

    const proj = spline.project(this.position, this.splineIndex);
    this.splineIndex = proj.index;
    this.trackT = proj.t;
    this.lateral = proj.lateral;

    const frame = proj.frame;
    const absLat = Math.abs(proj.lateral);
    const isOffRoad = absLat > frame.halfWidth + 1.0 && !frame.openEdge;
    const isStar = this.starTimer > 0;
    const isBoosting = this.boostTimer > 0 || isStar;

    // Coin top-speed bonus (classic Mario Kart: +1% per coin up to +10%)
    const coinMult = 1 + this.coins * 0.01;
    const shrinkMult = this.shrinkTimer > 0 ? 0.72 : 1.0;
    const starMult = isStar ? 1.28 : 1.0;
    const offRoadMult = isOffRoad && !isBoosting ? 0.56 : 1.0;

    let effectiveMax = this.tuning.maxSpeed * coinMult * shrinkMult * starMult * offRoadMult * speedMultiplier;
    if (this.boostTimer > 0) {
      effectiveMax = Math.max(effectiveMax, this.tuning.maxSpeed * this.boostStrength * speedMultiplier);
    }

    const canDrive = this.spinoutTimer <= 0 && this.stallTimer <= 0;

    // Acceleration / Braking
    if (canDrive) {
      if (this.boostTimer > 0 || isStar) {
        this.speed = THREE.MathUtils.lerp(this.speed, effectiveMax, Math.min(1, dt * 6.5));
      } else if (input.accelerate) {
        if (this.speed < effectiveMax) {
          this.speed = Math.min(effectiveMax, this.speed + this.tuning.accel * dt);
        } else {
          // Gentle coast down if over max speed (e.g. entering off-road or post-boost)
          const drag = isOffRoad ? 34 : 18;
          this.speed = Math.max(effectiveMax, this.speed - drag * dt);
        }
      } else if (input.brake) {
        this.speed = Math.max(-14, this.speed - 42 * dt);
      } else {
        // Natural friction
        const fric = isOffRoad ? 28 : 16;
        if (Math.abs(this.speed) < fric * dt) this.speed = 0;
        else this.speed -= Math.sign(this.speed) * fric * dt;
      }
    } else {
      // Spinout / stall deceleration
      this.speed = Math.max(0, this.speed - 28 * dt);
    }

    // Hop & Drift initiation
    const driftJustPressed = input.drift && !this.wasDriftPressed;
    this.wasDriftPressed = input.drift;

    if (canDrive && driftJustPressed && this.isGrounded) {
      this.verticalVel = 7.2;
      this.isGrounded = false;
      this.events.push('hop');
      if (this.speed > 18 && Math.abs(input.steer) > 0.15) {
        this.driftDir = input.steer > 0 ? 1 : -1;
        this.driftCharge = 0;
        this.driftTier = 0;
      }
    }

    // Engage drift mid-air/landing if holding drift + steer
    if (canDrive && input.drift && this.driftDir === 0 && this.speed > 20 && Math.abs(input.steer) > 0.25 && this.isGrounded) {
      this.driftDir = input.steer > 0 ? 1 : -1;
      this.driftCharge = 0;
      this.driftTier = 0;
    }

    // Drift steering & Mini-Turbo charge
    let turnRate = 0;
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 22, 0.25, 1.0);
    const reverseSign = this.speed < -0.5 ? -1 : 1;

    if (this.driftDir !== 0) {
      if (!input.drift || this.speed < 14 || !canDrive) {
        // Release drift -> award Mini-Turbo!
        if (this.driftTier === 1) this.triggerBoost(0.7, 1.24);
        else if (this.driftTier === 2) this.triggerBoost(1.25, 1.34);
        else if (this.driftTier === 3) this.triggerBoost(1.85, 1.44);
        this.driftDir = 0;
        this.driftCharge = 0;
        this.driftTier = 0;
      } else {
        // Steer modulation while drifting:
        // Pushing into driftDir = sharp carve; counter-steering = wide sweep
        const align = input.steer * this.driftDir; // -1 (counter) to +1 (deep)
        const driftTurn = this.driftDir * (0.72 + align * 0.58) * (this.tuning.handling + this.tuning.driftTurnBonus);
        turnRate = driftTurn * speedFactor;

        if (this.isGrounded) {
          const chargeSpeed = 0.85 + Math.max(0, align) * 0.9;
          this.driftCharge += dt * chargeSpeed;
          const prevTier = this.driftTier;
          if (this.driftCharge >= 2.8) this.driftTier = 3;
          else if (this.driftCharge >= 1.65) this.driftTier = 2;
          else if (this.driftCharge >= 0.75) this.driftTier = 1;
          if (this.driftTier > prevTier) this.events.push('drift_tier');
        }
      }
    } else if (canDrive) {
      const blooperSlip = this.blooperTimer > 0 ? 0.84 : 1.0;
      turnRate = input.steer * this.tuning.handling * speedFactor * reverseSign * blooperSlip;
    }

    this.heading += turnRate * dt;

    // Move along heading
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    this.position.x += fwdX * this.speed * dt;
    this.position.z += fwdZ * this.speed * dt;

    // Vertical physics (gravity, hops, ramps, hills)
    const newProj = spline.project(this.position, this.splineIndex);
    const targetGroundY = newProj.groundY;

    if (!this.isGrounded || this.position.y > targetGroundY + 0.08) {
      this.verticalVel -= 26 * dt;
      this.position.y += this.verticalVel * dt;
      if (!newProj.frame.openEdge || Math.abs(newProj.lateral) <= newProj.frame.halfWidth + 1.2) {
        if (this.position.y <= targetGroundY) {
          this.position.y = targetGroundY;
          if (this.wasOnRamp) {
            this.wasOnRamp = false;
            this.triggerBoost(0.85, 1.28);
          }
          this.verticalVel = 0;
          this.isGrounded = true;
        }
      }
    } else {
      this.position.y = targetGroundY;
      this.verticalVel = 0;
      this.isGrounded = true;
    }

    // Track bounds / Guardrail collision OR Open-Edge fall-off (Rainbow Road!)
    const maxLat = newProj.frame.halfWidth + (spline.config.id === 'rainbow' ? 0.8 : spline.config.offroadWidth * 0.52);
    if (newProj.frame.openEdge) {
      if (Math.abs(newProj.lateral) > newProj.frame.halfWidth + 1.4) {
        // Off the rainbow edge! Fall then Lakitu tow!
        this.isGrounded = false;
        if (this.position.y < targetGroundY - 12) {
          this.towTimer = 1.25;
          this.driftDir = 0;
          this.driftCharge = 0;
          this.driftTier = 0;
          this.events.push('fall');
        }
      } else if (this.isGrounded) {
        this.lastSafeIndex = newProj.index;
      }
    } else {
      if (this.isGrounded) this.lastSafeIndex = newProj.index;
      if (Math.abs(newProj.lateral) > maxLat) {
        const clamped = Math.sign(newProj.lateral) * maxLat;
        const pushBack = clamped - newProj.lateral;
        this.position.addScaledVector(newProj.frame.right, pushBack);
        this.speed *= 0.86;
        // Gently align heading away from wall
        const tangentYaw = Math.atan2(newProj.frame.tangent.x, newProj.frame.tangent.z);
        const diff = Math.atan2(Math.sin(tangentYaw - this.heading), Math.cos(tangentYaw - this.heading));
        this.heading += diff * 0.18;
      }
    }

    // Boost Pads
    for (const bp of builtTrack.boostPads) {
      const dx = this.position.x - bp.position.x;
      const dz = this.position.z - bp.position.z;
      if (dx * dx + dz * dz < bp.radius * bp.radius && Math.abs(this.position.y - bp.position.y) < 3.0) {
        if (this.boostTimer < 0.75) {
          this.triggerBoost(1.15, 1.42);
        }
      }
    }

    // Jump Ramps
    for (const r of builtTrack.ramps) {
      const dx = this.position.x - r.position.x;
      const dz = this.position.z - r.position.z;
      if (dx * dx + dz * dz < r.radius * r.radius && this.isGrounded && this.speed > 18) {
        this.verticalVel = 15.5;
        this.isGrounded = false;
        this.wasOnRamp = true;
        this.events.push('hop');
      }
    }

    // Collectible Coins
    for (const c of builtTrack.coins) {
      if (!c.active) continue;
      const dx = this.position.x - c.position.x;
      const dz = this.position.z - c.position.z;
      if (dx * dx + dz * dz < 6.2 && Math.abs(this.position.y - (c.position.y - 1.0)) < 3.5) {
        c.active = false;
        c.mesh.visible = false;
        c.respawnTimer = 8.0;
        if (this.coins < 10) this.coins++;
        this.events.push('coin');
      }
    }

    // Anti-cheat 4-sector lap tracking
    const sector = Math.floor(newProj.t * 4) % 4;
    if (sector === this.maxSectorReached + 1) {
      this.maxSectorReached = sector;
    } else if (sector === 0 && this.maxSectorReached === 3) {
      // Completed a valid lap!
      const lapDuration = raceTime - this.currentLapStart;
      if (lapDuration > 5 && lapDuration < this.bestLapTime) {
        this.bestLapTime = lapDuration;
      }
      this.currentLapStart = raceTime;
      this.maxSectorReached = 0;
      this.lap++;
      if (this.lap > spline.config.laps && !this.finished) {
        this.finished = true;
        this.finishTime = raceTime;
        this.events.push('finish');
      } else {
        this.events.push(this.lap === spline.config.laps ? 'final_lap' : 'lap');
      }
    }

    // Wrong-way detection
    const dotFwd = fwdX * newProj.frame.tangent.x + fwdZ * newProj.frame.tangent.z;
    this.wrongWay = dotFwd < -0.35 && this.speed > 8;

    this.splineIndex = newProj.index;
    this.trackT = newProj.t;
    this.lateral = newProj.lateral;

    // Update 3D visual rig
    this.syncMesh();
    this.rig.updateAnimation({
      dt,
      time: raceTime,
      speed: this.speed,
      steer: input.steer,
      driftDir: this.driftDir,
      driftTier: this.driftTier,
      isBoosting: isBoosting,
      isGrounded: this.isGrounded,
      starTimer: this.starTimer,
      shrinkTimer: this.shrinkTimer,
      spinoutTimer: this.spinoutTimer,
      hitFlash: this.invulnTimer > 0 && this.spinoutTimer <= 0 ? this.invulnTimer : 0,
    });

    return newProj;
  }

  public syncMesh() {
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.heading;
  }
}
