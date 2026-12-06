import * as THREE from 'three';
import { RacerConfig, PhysicsTuning, EngineClass, getRacerPhysics } from '../data/racers';
import { TrackSpline, TrackProjection } from '../track/TrackSpline';
import { BuiltTrack } from '../track/TrackBuilder';
import { ControlInput } from '../core/InputManager';
import { ItemType } from '../data/items';
import { KartVisualRig } from './KartMesh';
import { addCrisisCharge, CrisisChargeSource, getUltimateMeta } from './UltimateSystem';

const _towTarget = new THREE.Vector3();

export interface HeldItem {
  type: ItemType;
  uses: number;
}

export interface RacePhysicsModifiers {
  gravityMult?: number;
  speedMult?: number;
  kartScale?: number;
  mirrorSteer?: boolean;
  allowUltimates?: boolean;
  cameraFocusPos?: THREE.Vector3;
}

/** Pure MK8-style hang-glider vertical velocity & pitch solver (exported for unit tests). */
export function computeGlideVerticalStep(
  verticalVel: number,
  pitchInput: number,
  dt: number,
  gravityMult = 1.0,
): { verticalVel: number; targetPitch: number; speedDelta: number } {
  const clampedPitch = THREE.MathUtils.clamp(pitchInput, -1, 1);
  // Gentle glider gravity + aerodynamic auto-lift so holding gas glides level & far
  let vy = verticalVel - 8.2 * gravityMult * dt;
  if (vy < -4.2) {
    vy += 3.2 * dt;
  }
  // Pulling back (S / Down / Stick Down -> pitchInput > 0) climbs into Sky Rings!
  if (clampedPitch > 0.05) {
    vy += 6.2 * clampedPitch * dt;
  } else if (clampedPitch < -0.05) {
    // Diving (Gamepad Stick Up) trades altitude for extra airspeed
    vy += 5.5 * clampedPitch * dt;
  }
  vy = THREE.MathUtils.clamp(vy, -9.5, 13.5);
  const targetPitch = THREE.MathUtils.clamp(clampedPitch * 0.34 + vy * 0.018, -0.35, 0.38);
  const speedDelta = clampedPitch < -0.05 ? -clampedPitch * 9.5 * dt : clampedPitch > 0.05 ? -clampedPitch * 2.2 * dt : 0;
  return { verticalVel: vy, targetPitch, speedDelta };
}

/** Pure Double Dash Tandem swap helper (exported for unit tests). */
export function computeTandemSwap<TRacer, TItem>(
  driver: TRacer,
  coPilot: TRacer,
  primaryItem: TItem | null,
  secondaryItem: TItem | null,
): { driver: TRacer; coPilot: TRacer; primaryItem: TItem | null; secondaryItem: TItem | null } {
  return {
    driver: coPilot,
    coPilot: driver,
    primaryItem: secondaryItem,
    secondaryItem: primaryItem,
  };
}

/** Pure MK8-style drift carving & mini-turbo charge solver (exported for unit tests). */
export function computeDriftSteerAndCharge(
  steerInput: number,
  driftDir: -1 | 1,
  handling: number,
  driftTurnBonus: number,
  ultHandlingMult: number,
  isBraking: boolean,
  speedFactor: number,
): { turnRate: number; chargeRate: number } {
  const align = THREE.MathUtils.clamp(steerInput * driftDir, -1, 1);
  // Leaning into the apex (align > 0) carves sharper & charges mini-turbo 1.45x faster;
  // counter-steering outward (align < 0) smoothly widens arc without dropping drift!
  const steerArc = align >= 0 ? 0.66 + align * 0.78 : 0.66 + align * 0.50;
  const brakeTighten = isBraking ? 1.32 : 1.0;
  const turnRate =
    driftDir *
    steerArc *
    (handling + driftTurnBonus) *
    ultHandlingMult *
    brakeTighten *
    speedFactor;
  const chargeRate = align >= 0 ? 1.0 + align * 1.25 : Math.max(0.55, 1.0 + align * 0.38);
  return { turnRate, chargeRate };
}

export class Kart {
  public readonly id: number;
  public racer: RacerConfig;
  public coPilot: RacerConfig | null = null;
  public readonly isPlayer: boolean;
  public readonly cc: EngineClass;
  public tuning: PhysicsTuning;
  public readonly rig: KartVisualRig;

  public position = new THREE.Vector3();
  public heading = Math.PI; // radians, forward = (sin h, 0, cos h)
  public speed = 0;
  private prevSpeed = 0;
  public accelPitch = 0;
  public verticalVel = 0;
  public isGrounded = true;
  private readonly projA = {} as TrackProjection;
  private readonly projB = {} as TrackProjection;

  // MK8 Anti-Gravity, Spin-Boost, Shortcuts & Wall-Scrape (v6.0)
  public isAntiGrav = false;
  public bankAngle = 0;
  public spinBoostTimer = 0;
  public spinBoostCooldown = 0;
  private shortcutCooldown = 0;
  private wallScrapeTimer = 0;

  // Drift & Mini-Turbo
  public driftDir: -1 | 0 | 1 = 0; // +1 = left, -1 = right
  public driftCharge = 0;
  public driftTier: 0 | 1 | 2 | 3 = 0;
  private wasDriftPressed = false;
  private wasOnRamp = false;
  public trickDone = false;
  public trickTimer = 0;
  public landingSquashTimer = 0;
  public landingSquashAmp = 0;
  private sprinklerCooldown = 0;

  // Hang-Glider Wings & Sky Boost Rings (v4.0)
  public isGliding = false;
  public glideTimer = 0;
  public glidePitch = 0;
  private glideRampCooldown = 0;
  private skyRingCooldown = 0;

  // Midlife Crisis Ultimate Meter (v4.0)
  public crisisMeter = 0;
  public ultimateTimer = 0;
  public ultimateRacerId = '';
  public propaneTrailAccum = 0;
  public zumbaPulseCount = 0;

  // Drafting / Slipstream
  public slipstreamCharge = 0;
  public isDrafting = false;

  // Boosts & Status
  public boostTimer = 0;
  public boostStrength = 0;
  public spinoutTimer = 0;
  public squishTimer = 0;
  public starTimer = 0;
  public bulletTimer = 0;
  public goldenMushroomTimer = 0;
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
  public spilledCoinsPending = 0;
  public wrongWay = false;
  public finished = false;
  public finishTime = 0;
  public bestLapTime = Infinity;
  public currentLapStart = 0;

  // Items (primary + Double Dash Tandem secondary slot!)
  public heldItem: HeldItem | null = null;
  public secondaryItem: HeldItem | null = null;
  public swapCooldown = 0;
  public rouletteTimer = 0;
  public pendingItem: HeldItem | null = null;
  public isTrailing = false; // holding a single banana/shell behind kart as shield

  // Events triggered during step (read by GameEngine for SFX/particles)
  public events: string[] = [];

  constructor(
    id: number,
    racer: RacerConfig,
    isPlayer: boolean,
    cc: EngineClass,
    rig: KartVisualRig,
    coPilot: RacerConfig | null = null,
  ) {
    this.id = id;
    this.racer = racer;
    this.coPilot = coPilot;
    this.isPlayer = isPlayer;
    this.cc = cc;
    this.tuning = getRacerPhysics(racer, cc);
    this.rig = rig;
  }

  public addCrisis(source: CrisisChargeSource) {
    if (this.ultimateTimer > 0) return;
    this.crisisMeter = addCrisisCharge(this.crisisMeter, source);
  }

  public swapSeat(): boolean {
    if (!this.coPilot || this.swapCooldown > 0 || this.towTimer > 0 || this.bulletTimer > 0) {
      return false;
    }
    const swapped = computeTandemSwap(this.racer, this.coPilot, this.heldItem, this.secondaryItem);
    this.racer = swapped.driver;
    this.coPilot = swapped.coPilot;
    this.heldItem = swapped.primaryItem;
    this.secondaryItem = swapped.secondaryItem;
    this.isTrailing = false;
    this.tuning = getRacerPhysics(this.racer, this.cc);
    this.swapCooldown = 0.55;
    this.rig.swapTandemSeats();
    this.events.push('seat_swap');
    return true;
  }

  public placeAtStartGrid(spline: TrackSpline, gridIndex: number, startCoins = 0) {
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
    this.coins = startCoins;
    this.spilledCoinsPending = 0;
    this.heldItem = null;
    this.secondaryItem = null;
    this.swapCooldown = 0;
    this.pendingItem = null;
    this.rouletteTimer = 0;
    this.isTrailing = false;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    this.wasOnRamp = false;
    this.trickDone = false;
    this.trickTimer = 0;
    this.isGliding = false;
    this.glideTimer = 0;
    this.glidePitch = 0;
    this.glideRampCooldown = 0;
    this.skyRingCooldown = 0;
    this.crisisMeter = 0;
    this.ultimateTimer = 0;
    this.ultimateRacerId = '';
    this.propaneTrailAccum = 0;
    this.zumbaPulseCount = 0;
    this.slipstreamCharge = 0;
    this.isDrafting = false;
    this.boostTimer = 0;
    this.boostStrength = 0;
    this.spinoutTimer = 0;
    this.squishTimer = 0;
    this.starTimer = 0;
    this.bulletTimer = 0;
    this.goldenMushroomTimer = 0;
    this.shrinkTimer = 0;
    this.invulnTimer = 0;
    this.blooperTimer = 0;
    this.stallTimer = 0;
    this.towTimer = 0;
    this.isAntiGrav = false;
    this.bankAngle = 0;
    this.spinBoostTimer = 0;
    this.spinBoostCooldown = 0;
    this.shortcutCooldown = 0;
    this.wallScrapeTimer = 0;
    this.prevSpeed = 0;
    this.accelPitch = 0;
    this.syncMesh();
  }

  public getProgressScore(): number {
    const effectiveT =
      this.lap === 1 && this.maxSectorReached === 0 && this.trackT > 0.75
        ? this.trackT - 1
        : this.trackT;
    return (this.lap - 1) + effectiveT;
  }

  public isInvincible(): boolean {
    return this.starTimer > 0 || this.bulletTimer > 0;
  }

  public triggerBoost(duration: number, strength: number, emitEvent = true) {
    this.boostTimer = Math.max(this.boostTimer, duration);
    this.boostStrength = Math.max(this.boostStrength, strength);
    // Boosts clear Blooper ink in Mario Kart!
    if (this.blooperTimer > 0) this.blooperTimer = 0;
    if (emitEvent) this.events.push('boost');
  }

  /** MK8 Anti-Gravity Spin-Boost: 360° barrel-spin + instant cyan burst! */
  public triggerSpinBoost(allowUltimates = true): boolean {
    if (this.spinBoostCooldown > 0 || this.towTimer > 0 || this.spinoutTimer > 0 || this.squishTimer > 0) {
      return false;
    }
    this.spinBoostTimer = 0.55;
    this.spinBoostCooldown = 0.95;
    this.triggerBoost(0.95, 1.32, false);
    if (allowUltimates) this.addCrisis('trick');
    this.events.push('spin_boost');
    return true;
  }

  public triggerSpinout(duration = 1.15, dropCoins = true) {
    if (this.isInvincible() || this.invulnTimer > 0 || this.towTimer > 0) return;
    this.spinoutTimer = duration;
    this.invulnTimer = duration + 1.1;
    this.speed *= 0.25;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    this.isTrailing = false;
    if (dropCoins && this.coins > 0) {
      const lost = Math.min(3, this.coins);
      this.coins -= lost;
      this.spilledCoinsPending += lost;
    }
    this.events.push('hit');
  }

  public triggerSquish(duration = 1.75) {
    if (this.isInvincible() || this.invulnTimer > 0 || this.towTimer > 0) return;
    this.squishTimer = duration;
    this.invulnTimer = duration + 0.8;
    this.speed *= 0.32;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    if (this.coins > 0) {
      const lost = Math.min(3, this.coins);
      this.coins -= lost;
      this.spilledCoinsPending += lost;
    }
    this.events.push('squish');
  }

  public triggerShrink(duration = 5.5) {
    if (this.isInvincible()) return;
    this.shrinkTimer = duration;
    this.spinoutTimer = Math.max(this.spinoutTimer, 0.65);
    this.heldItem = null;
    this.pendingItem = null;
    this.rouletteTimer = 0;
    this.isTrailing = false;
    this.goldenMushroomTimer = 0;
    this.speed *= 0.45;
    if (this.coins > 0) {
      const lost = Math.min(3, this.coins);
      this.coins -= lost;
      this.spilledCoinsPending += lost;
    }
  }

  public activateBulletBill(duration = 5.2) {
    this.bulletTimer = duration;
    this.shrinkTimer = 0;
    this.blooperTimer = 0;
    this.spinoutTimer = 0;
    this.squishTimer = 0;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    this.invulnTimer = duration + 0.6;
  }

  public step(
    dt: number,
    raceTime: number,
    input: ControlInput,
    spline: TrackSpline,
    builtTrack: BuiltTrack,
    speedMultiplier = 1.0,
    allKarts?: Kart[],
    modifiers?: RacePhysicsModifiers,
  ): TrackProjection {
    this.events.length = 0;

    const allowUltimates = modifiers?.allowUltimates !== false;
    const modSpeedMult = modifiers?.speedMult ?? 1.0;
    const totalSpeedMult = speedMultiplier * modSpeedMult;
    const totalGravityMult =
      (modifiers?.gravityMult ?? 1.0) * (builtTrack.mutation.active ? builtTrack.mutation.meta.gravityMult : 1.0);
    const kartScale = modifiers?.kartScale ?? 1.0;
    const steerInput = modifiers?.mirrorSteer ? -input.steer : input.steer;

    // Timers
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.boostTimer === 0) this.boostStrength = 0;
    }
    if (this.spinoutTimer > 0) this.spinoutTimer = Math.max(0, this.spinoutTimer - dt);
    if (this.squishTimer > 0) this.squishTimer = Math.max(0, this.squishTimer - dt);
    if (this.starTimer > 0) this.starTimer = Math.max(0, this.starTimer - dt);
    if (this.bulletTimer > 0) this.bulletTimer = Math.max(0, this.bulletTimer - dt);
    if (this.goldenMushroomTimer > 0) {
      this.goldenMushroomTimer = Math.max(0, this.goldenMushroomTimer - dt);
      if (this.goldenMushroomTimer === 0 && this.heldItem?.type === 'golden_mushroom') {
        this.heldItem = null;
      }
    }
    if (this.shrinkTimer > 0) this.shrinkTimer = Math.max(0, this.shrinkTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.blooperTimer > 0) this.blooperTimer = Math.max(0, this.blooperTimer - dt);
    if (this.stallTimer > 0) this.stallTimer = Math.max(0, this.stallTimer - dt);
    if (this.trickTimer > 0) this.trickTimer = Math.max(0, this.trickTimer - dt);
    if (this.landingSquashTimer > 0) this.landingSquashTimer = Math.max(0, this.landingSquashTimer - dt);
    if (this.swapCooldown > 0) this.swapCooldown = Math.max(0, this.swapCooldown - dt);
    if (this.glideRampCooldown > 0) this.glideRampCooldown = Math.max(0, this.glideRampCooldown - dt);
    if (this.skyRingCooldown > 0) this.skyRingCooldown = Math.max(0, this.skyRingCooldown - dt);
    if (this.spinBoostTimer > 0) this.spinBoostTimer = Math.max(0, this.spinBoostTimer - dt);
    if (this.spinBoostCooldown > 0) this.spinBoostCooldown = Math.max(0, this.spinBoostCooldown - dt);
    if (this.shortcutCooldown > 0) this.shortcutCooldown = Math.max(0, this.shortcutCooldown - dt);
    if (this.wallScrapeTimer > 0) this.wallScrapeTimer = Math.max(0, this.wallScrapeTimer - dt);
    if (this.ultimateTimer > 0) {
      this.ultimateTimer = Math.max(0, this.ultimateTimer - dt);
      if (this.ultimateTimer === 0) {
        this.ultimateRacerId = '';
        this.propaneTrailAccum = 0;
        this.zumbaPulseCount = 0;
      }
    }

    // Double Dash Tandem: Seat Swap!
    if (input.swapSeatPressed && this.coPilot && this.swapCooldown <= 0) {
      this.swapSeat();
    }

    // Lakitu tow recovery (when fallen off Rainbow Road)
    if (this.towTimer > 0) {
      this.towTimer = Math.max(0, this.towTimer - dt);
      this.isGliding = false;
      this.isAntiGrav = false;
      this.bankAngle = 0;
      this.glidePitch = 0;
      const safeFrame = spline.frames[this.lastSafeIndex];
      _towTarget.set(safeFrame.position.x, safeFrame.position.y + 2.2 * this.towTimer, safeFrame.position.z);
      this.position.lerp(_towTarget, 0.16);
      this.heading = Math.atan2(safeFrame.tangent.x, safeFrame.tangent.z);
      this.speed = 0;
      this.verticalVel = 0;
      this.isGrounded = this.towTimer === 0;
      const proj = spline.projectInto(this.position, this.projB, this.lastSafeIndex);
      this.syncMesh();
      return proj;
    }

    const proj = spline.projectInto(this.position, this.projA, this.splineIndex);
    this.splineIndex = proj.index;
    this.trackT = proj.t;
    this.lateral = proj.lateral;

    const frame = proj.frame;
    const isBullet = this.bulletTimer > 0;
    const isStar = this.starTimer > 0;
    const activeUlt = this.ultimateTimer > 0 ? this.ultimateRacerId : '';
    const isWheelie = activeUlt === 'vern';
    const isBoosting =
      this.boostTimer > 0 ||
      this.spinBoostTimer > 0 ||
      isStar ||
      isBullet ||
      activeUlt === 'rick' ||
      activeUlt === 'vern' ||
      activeUlt === 'brenda';

    // MK8 Anti-Gravity Zone tracking & smooth road banking angle
    const wasAntiGrav = this.isAntiGrav;
    this.isAntiGrav = frame.isAntiGrav && !this.isGliding && !isBullet;
    if (this.isAntiGrav && !wasAntiGrav) {
      this.events.push('anti_grav_enter');
    }
    this.bankAngle = THREE.MathUtils.lerp(
      this.bankAngle,
      this.isGliding ? 0 : frame.bankAngle,
      Math.min(1, dt * 8.5),
    );

    // ==================== BULLET BILL AUTO-PILOT ====================
    if (isBullet) {
      this.isGliding = false;
      this.glidePitch = 0;
      const n = spline.sampleCount;
      const ahead = spline.frames[(proj.index + 12) % n];
      const desiredHeading = Math.atan2(
        ahead.position.x - this.position.x,
        ahead.position.z - this.position.z,
      );
      const diff = Math.atan2(
        Math.sin(desiredHeading - this.heading),
        Math.cos(desiredHeading - this.heading),
      );
      this.heading += diff * Math.min(1, dt * 10);
      const bulletSpeed = this.tuning.maxSpeed * 1.66 * modSpeedMult;
      this.speed = THREE.MathUtils.lerp(this.speed, bulletSpeed, Math.min(1, dt * 8));
      this.position.x += Math.sin(this.heading) * this.speed * dt;
      this.position.z += Math.cos(this.heading) * this.speed * dt;
      const bProj = spline.projectInto(this.position, this.projB, this.splineIndex);
      this.position.y = bProj.groundY + 0.35;
      this.verticalVel = 0;
      this.isGrounded = true;
      this.lastSafeIndex = bProj.index;
      this.splineIndex = bProj.index;
      this.trackT = bProj.t;
      this.lateral = bProj.lateral;
      this.advanceLapCheck(bProj, raceTime, spline);
      this.wrongWay = false;
      this.syncMesh();
      this.rig.updateAnimation({
        dt,
        time: raceTime,
        speed: this.speed,
        steer: THREE.MathUtils.clamp(diff * 2, -1, 1),
        driftDir: 0,
        driftTier: 0,
        isBoosting: true,
        isGrounded: true,
        starTimer: 0,
        shrinkTimer: 0,
        spinoutTimer: 0,
        squishTimer: 0,
        bulletTimer: this.bulletTimer,
        trickTimer: 0,
        slopePitch: -Math.asin(THREE.MathUtils.clamp(bProj.frame.tangent.y, -0.4, 0.4)),
        hitFlash: 0,
        scaleMult: kartScale,
      });
      return bProj;
    }

    const absLat = Math.abs(proj.lateral);
    const isOffRoad = !this.isGliding && absLat > frame.halfWidth + 1.0 && !frame.openEdge;

    // MK8 Off-Road Mushroom Shortcut Cut Detection!
    let inShortcutCut = false;
    if (spline.config.shortcuts && isBoosting) {
      for (const sc of spline.config.shortcuts) {
        if (proj.t >= sc.tStart && proj.t <= sc.tEnd && proj.lateral * sc.side > frame.halfWidth * 0.85) {
          inShortcutCut = true;
          if (this.shortcutCooldown <= 0) {
            this.shortcutCooldown = 4.5;
            this.triggerBoost(0.8, 1.35, false);
            if (allowUltimates) this.addCrisis('trick');
            this.events.push(`shortcut:${sc.label}`);
          }
          break;
        }
      }
    }

    // Coin top-speed bonus (+1% per coin up to +10%) & Midlife Crisis Ultimate Perks!
    const coinMult = 1 + this.coins * 0.01;
    const shrinkMult = this.shrinkTimer > 0 ? 0.72 : 1.0;
    const squishMult = this.squishTimer > 0 ? 0.52 : 1.0;
    const starMult = isStar ? 1.28 : 1.0;
    const antiGravMult = this.isAntiGrav ? 1.04 : 1.0;

    let ultSpeedMult = 1.0;
    let ultAccelMult = 1.0;
    let ultHandlingMult = 1.0;
    let offRoadMult = inShortcutCut ? 1.08 : isOffRoad && !isBoosting ? 0.62 : 1.0;

    if (activeUlt === 'gary') {
      // Fresh Cut!: zero off-road drag + grass turbo!
      offRoadMult = isOffRoad ? 1.26 : 1.12;
    } else if (activeUlt === 'brenda') {
      ultSpeedMult = 1.22;
      ultAccelMult = 1.38;
      ultHandlingMult = 1.46;
    } else if (activeUlt === 'rick') {
      ultSpeedMult = 1.34;
      ultAccelMult = 1.28;
    } else if (activeUlt === 'vern') {
      ultSpeedMult = 1.48;
      ultAccelMult = 1.35;
    } else if (activeUlt === 'debra') {
      ultSpeedMult = 1.18;
    } else if (activeUlt === 'barb') {
      ultSpeedMult = 1.12;
    }

    let effectiveMax =
      this.tuning.maxSpeed *
      coinMult *
      shrinkMult *
      squishMult *
      starMult *
      antiGravMult *
      ultSpeedMult *
      offRoadMult *
      totalSpeedMult;
    if (this.boostTimer > 0) {
      effectiveMax = Math.max(effectiveMax, this.tuning.maxSpeed * this.boostStrength * totalSpeedMult);
    }

    const canDrive = this.spinoutTimer <= 0 && this.stallTimer <= 0;

    // Acceleration / Braking (supports authentic Mario Kart Brake-Drifting & Glider airspeed!)
    if (canDrive) {
      if (this.boostTimer > 0 || isStar || activeUlt === 'vern' || activeUlt === 'rick') {
        this.speed = THREE.MathUtils.lerp(this.speed, effectiveMax, Math.min(1, dt * 6.8));
      } else if (this.isGliding) {
        // Maintain smooth soaring airspeed while gliding!
        const minAirSpeed = this.tuning.maxSpeed * 0.88 * totalSpeedMult;
        const targetAir = input.accelerate ? Math.max(minAirSpeed, effectiveMax * 1.06) : minAirSpeed;
        this.speed = THREE.MathUtils.lerp(this.speed, targetAir, Math.min(1, dt * 3.5));
      } else if (this.driftDir !== 0 && input.brake) {
        // Brake-drifting: bleed speed smoothly without stopping drift (essential for 200cc!)
        const targetBrakeDrift = effectiveMax * 0.62;
        this.speed = THREE.MathUtils.lerp(this.speed, targetBrakeDrift, Math.min(1, dt * 3.8));
      } else if (input.accelerate) {
        if (this.speed < effectiveMax) {
          this.speed = Math.min(effectiveMax, this.speed + this.tuning.accel * ultAccelMult * dt);
        } else {
          const drag = isOffRoad ? 30 : 18;
          this.speed = Math.max(effectiveMax, this.speed - drag * dt);
        }
      } else if (input.brake) {
        this.speed = Math.max(-14, this.speed - 44 * dt);
      } else {
        const fric = isOffRoad ? 26 : 16;
        if (Math.abs(this.speed) < fric * dt) this.speed = 0;
        else this.speed -= Math.sign(this.speed) * fric * dt;
      }
    } else {
      this.speed = Math.max(0, this.speed - 28 * dt);
    }

    // Hop & Drift initiation + Mid-air Ramp Trick Boost!
    const driftJustPressed = Boolean(input.driftPressed) || (input.drift && !this.wasDriftPressed);
    this.wasDriftPressed = input.drift;

    if (canDrive && driftJustPressed && !this.isGliding) {
      if (this.isGrounded) {
        this.verticalVel = 7.9;
        this.isGrounded = false;
        this.events.push('hop');
        if (this.speed > 17 && Math.abs(steerInput) > 0.14) {
          this.driftDir = steerInput > 0 ? 1 : -1;
          this.driftCharge = 0;
          this.driftTier = 0;
        }
      } else if (this.wasOnRamp && !this.trickDone) {
        // Authentic Mario Kart Ramp Trick Boost!
        this.trickDone = true;
        this.trickTimer = 0.55;
        this.verticalVel = Math.max(this.verticalVel, 5.8);
        if (allowUltimates) this.addCrisis('trick');
        this.events.push('trick');
      }
    }

    // Engage drift on landing if holding drift + steer
    if (
      canDrive &&
      !this.isGliding &&
      input.drift &&
      this.driftDir === 0 &&
      this.speed > 18 &&
      Math.abs(steerInput) > 0.22 &&
      this.isGrounded
    ) {
      this.driftDir = steerInput > 0 ? 1 : -1;
      this.driftCharge = 0;
      this.driftTier = 0;
    }

    // Drift steering & 3-stage Mini-Turbo charge (Blue -> Orange -> Purple Ultra!)
    let turnRate = 0;
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 22, 0.25, 1.0);
    const reverseSign = this.speed < -0.5 ? -1 : 1;

    if (this.isGliding) {
      this.driftDir = 0;
      this.driftCharge = 0;
      this.driftTier = 0;
      // Smooth aerodynamic bank-turn while gliding!
      if (canDrive) {
        turnRate = steerInput * this.tuning.handling * 0.72 * ultHandlingMult;
      }
    } else if (this.driftDir !== 0) {
      if (!input.drift || this.speed < 12 || !canDrive) {
        if (this.driftTier === 1) {
          this.triggerBoost(0.78, 1.26);
          if (allowUltimates) this.addCrisis('drift_1');
        } else if (this.driftTier === 2) {
          this.triggerBoost(1.35, 1.36);
          if (allowUltimates) this.addCrisis('drift_2');
        } else if (this.driftTier === 3) {
          this.triggerBoost(2.0, 1.48);
          if (allowUltimates) this.addCrisis('drift_3');
        }
        this.driftDir = 0;
        this.driftCharge = 0;
        this.driftTier = 0;
      } else {
        const driftStep = computeDriftSteerAndCharge(
          steerInput,
          this.driftDir,
          this.tuning.handling,
          this.tuning.driftTurnBonus,
          ultHandlingMult,
          input.brake,
          speedFactor,
        );
        turnRate = driftStep.turnRate;

        if (this.isGrounded) {
          this.driftCharge += dt * driftStep.chargeRate;
          const prevTier = this.driftTier;
          if (this.driftCharge >= 2.55) this.driftTier = 3;
          else if (this.driftCharge >= 1.45) this.driftTier = 2;
          else if (this.driftCharge >= 0.62) this.driftTier = 1;
          if (this.driftTier > prevTier) {
            this.events.push(`drift_tier_${this.driftTier}`);
          }
        }
      }
    } else if (canDrive) {
      const blooperSlip = this.blooperTimer > 0 ? 0.84 : 1.0;
      turnRate = steerInput * this.tuning.handling * ultHandlingMult * speedFactor * reverseSign * blooperSlip;
    }

    this.heading += turnRate * dt;

    // Move along heading
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    this.position.x += fwdX * this.speed * dt;
    this.position.z += fwdZ * this.speed * dt;

    // Drafting / Slipstream detection behind another kart!
    this.isDrafting = false;
    if (allKarts && canDrive && !this.isGliding && this.speed > this.tuning.maxSpeed * 0.7 && this.boostTimer <= 0) {
      for (const other of allKarts) {
        if (other.id === this.id || other.towTimer > 0) continue;
        const rx = other.position.x - this.position.x;
        const rz = other.position.z - this.position.z;
        const fwdDist = rx * fwdX + rz * fwdZ;
        if (fwdDist > 3.5 && fwdDist < 19.5) {
          const sideDist = Math.abs(rx * fwdZ - rz * fwdX);
          if (sideDist < 2.65 && Math.abs(other.position.y - this.position.y) < 2.5) {
            this.isDrafting = true;
            break;
          }
        }
      }
    }
    if (this.isDrafting) {
      this.slipstreamCharge += dt;
      if (this.slipstreamCharge >= 1.35) {
        this.slipstreamCharge = 0;
        this.triggerBoost(1.15, 1.34, false);
        if (allowUltimates) this.addCrisis('slipstream');
        this.events.push('slipstream');
      }
    } else {
      this.slipstreamCharge = Math.max(0, this.slipstreamCharge - dt * 1.4);
    }

    // Vertical physics (gravity, hops, ramps, hills, AND MK8 Hang-Glider flight!)
    const newProj = spline.projectInto(this.position, this.projB, this.splineIndex);
    const targetGroundY = newProj.groundY;

    if (this.isGliding) {
      this.glideTimer += dt;
      const gStep = computeGlideVerticalStep(this.verticalVel, input.pitchInput ?? 0, dt, totalGravityMult);
      this.verticalVel = gStep.verticalVel;
      this.glidePitch = THREE.MathUtils.lerp(this.glidePitch, gStep.targetPitch, Math.min(1, dt * 6));
      this.speed = Math.max(18, this.speed + gStep.speedDelta);
      this.position.y += this.verticalVel * dt;

      const overTrack = !newProj.frame.openEdge || Math.abs(newProj.lateral) <= newProj.frame.halfWidth + 1.4;
      if (overTrack && this.position.y <= targetGroundY && this.glideTimer > 0.35) {
        const landedAirTime = this.glideTimer;
        this.position.y = targetGroundY;
        this.verticalVel = 0;
        this.isGrounded = true;
        this.isGliding = false;
        this.glidePitch = 0;
        this.glideTimer = 0;
        this.landingSquashTimer = 0.24;
        this.landingSquashAmp = 0.65;
        if (landedAirTime > 1.0) {
          this.triggerBoost(0.75, 1.28);
        }
      } else if (this.glideTimer > 7.5) {
        // Safety cap so a player can't hover indefinitely in Moon Gravity
        this.isGliding = false;
        this.glidePitch = 0;
      }
    } else if (!this.isGrounded || this.position.y > targetGroundY + 0.08) {
      this.verticalVel -= 27 * totalGravityMult * dt;
      this.position.y += this.verticalVel * dt;
      if (!newProj.frame.openEdge || Math.abs(newProj.lateral) <= newProj.frame.halfWidth + 1.2) {
        if (this.position.y <= targetGroundY) {
          const impactSpeed = Math.abs(this.verticalVel);
          this.position.y = targetGroundY;
          if (impactSpeed > 4.5) {
            this.landingSquashTimer = 0.24;
            this.landingSquashAmp = THREE.MathUtils.clamp((impactSpeed - 4.0) / 14.0, 0.3, 1.0);
          }
          if (this.wasOnRamp) {
            this.wasOnRamp = false;
            if (this.trickDone) {
              this.trickDone = false;
              this.triggerBoost(1.25, 1.46);
            } else {
              this.triggerBoost(0.75, 1.26);
            }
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
    const maxLat =
      newProj.frame.halfWidth +
      (spline.config.id === 'rainbow_road'
        ? 0.8
        : spline.config.id === 'bowsers_castle'
          ? 3.8
          : spline.config.offroadWidth * 0.52);

    if (newProj.frame.openEdge) {
      if (Math.abs(newProj.lateral) > newProj.frame.halfWidth + 1.4) {
        this.isGrounded = false;
        if (this.position.y < targetGroundY - 12) {
          this.towTimer = 1.25;
          this.isGliding = false;
          this.glidePitch = 0;
          this.driftDir = 0;
          this.driftCharge = 0;
          this.driftTier = 0;
          this.wasOnRamp = false;
          this.trickDone = false;
          this.events.push('fall');
        }
      } else if (this.isGrounded) {
        this.lastSafeIndex = newProj.index;
      }
    } else {
      if (this.isGrounded) this.lastSafeIndex = newProj.index;
      const effectiveMaxLat = this.isGliding ? maxLat + 6.5 : maxLat;
      if (Math.abs(newProj.lateral) > effectiveMaxLat) {
        const clamped = Math.sign(newProj.lateral) * effectiveMaxLat;
        const pushBack = clamped - newProj.lateral;
        this.position.addScaledVector(newProj.frame.right, pushBack);
        if (!this.isGliding) {
          // Forgiving MK8 wall-scrape sliding along track tangent with bright metallic sparks!
          this.speed *= 0.94;
          const tangentYaw = Math.atan2(newProj.frame.tangent.x, newProj.frame.tangent.z);
          const diff = Math.atan2(Math.sin(tangentYaw - this.heading), Math.cos(tangentYaw - this.heading));
          this.heading += diff * 0.28;
          if (this.speed > 18 && this.wallScrapeTimer <= 0) {
            this.wallScrapeTimer = 0.24;
            this.events.push('wall_scrape');
          }
        }
      }
    }

    // MK8 Anti-Gravity Spin-Boost Bumpers (bump for 360° barrel-spin + instant cyan boost!)
    if (builtTrack.spinBumpers.length > 0 && !this.isGliding) {
      for (const sb of builtTrack.spinBumpers) {
        const dx = this.position.x - sb.position.x;
        const dz = this.position.z - sb.position.z;
        const minD = sb.radius + 1.15;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && Math.abs(this.position.y - sb.position.y) < 3.6) {
          const dist = Math.sqrt(Math.max(0.001, dSq));
          const push = (minD - dist) + 0.55;
          this.position.x += (dx / dist) * push;
          this.position.z += (dz / dist) * push;
          this.triggerSpinBoost(allowUltimates);
          break;
        }
      }
    }

    // Boost Pads (regular + Final-Lap Mutation Bonus Pads!)
    for (const bp of builtTrack.boostPads) {
      const dx = this.position.x - bp.position.x;
      const dz = this.position.z - bp.position.z;
      if (dx * dx + dz * dz < bp.radius * bp.radius && Math.abs(this.position.y - bp.position.y) < 3.0) {
        if (this.boostTimer < 0.75) {
          this.triggerBoost(1.2, 1.44);
        }
      }
    }
    if (builtTrack.mutation.active) {
      for (const mbp of builtTrack.mutation.bonusBoostPads) {
        const dx = this.position.x - mbp.position.x;
        const dz = this.position.z - mbp.position.z;
        if (dx * dx + dz * dz < mbp.radius * mbp.radius && Math.abs(this.position.y - mbp.position.y) < 3.4) {
          if (this.boostTimer < 0.85) {
            this.triggerBoost(1.4, 1.5);
          }
        }
      }
    }

    // Blue Hang-Glider Launch Ramps!
    if (this.glideRampCooldown <= 0) {
      for (const gr of builtTrack.glideRamps) {
        const dx = this.position.x - gr.position.x;
        const dz = this.position.z - gr.position.z;
        if (dx * dx + dz * dz < gr.radius * gr.radius && Math.abs(this.position.y - gr.position.y) < 3.2 && this.speed > 14) {
          this.isGliding = true;
          this.glideTimer = 0;
          this.glidePitch = 0.24;
          this.verticalVel = gr.lift;
          this.isGrounded = false;
          this.wasOnRamp = false;
          this.driftDir = 0;
          this.driftCharge = 0;
          this.driftTier = 0;
          this.glideRampCooldown = 1.25;
          this.triggerBoost(0.7, 1.22, false);
          this.events.push('glide_open');
          break;
        }
      }
    }

    // Sky Boost Rings (fly through in mid-air for huge boost + Crisis Meter!)
    if (this.skyRingCooldown <= 0 && !this.isGrounded) {
      const ringRadiusScale = builtTrack.mutation.active && spline.config.id === 'rainbow_road' ? 1.3 : 1.0;
      for (const sr of builtTrack.skyRings) {
        const dx = this.position.x - sr.position.x;
        const dy = this.position.y - sr.position.y;
        const dz = this.position.z - sr.position.z;
        const rad = sr.radius * ringRadiusScale + 1.2;
        if (dx * dx + dy * dy + dz * dz < rad * rad) {
          this.skyRingCooldown = 0.85;
          this.triggerBoost(1.3, 1.48, false);
          this.verticalVel = Math.max(this.verticalVel, 5.4);
          if (allowUltimates) this.addCrisis('sky_ring');
          this.events.push('sky_ring');
          break;
        }
      }
    }

    // Jump Trick Ramps
    for (const r of builtTrack.ramps) {
      const dx = this.position.x - r.position.x;
      const dz = this.position.z - r.position.z;
      if (dx * dx + dz * dz < r.radius * r.radius && this.isGrounded && this.speed > 18) {
        this.verticalVel = 16.5;
        this.isGrounded = false;
        this.wasOnRamp = true;
        this.trickDone = false;
        this.events.push('hop');
      }
    }

    // Bowser's Castle Thwomp Slam Collision!
    for (const th of builtTrack.thwomps) {
      if (!th.isSlammed) continue;
      const dx = this.position.x - th.basePos.x;
      const dz = this.position.z - th.basePos.z;
      if (dx * dx + dz * dz < th.radius * th.radius && Math.abs(this.position.y - th.basePos.y) < 4.5) {
        this.triggerSquish(1.75);
      }
    }

    // HOA Cul-de-Sac Rogue Patrolling Riding Lawnmower Collision!
    for (const mw of builtTrack.mowers) {
      const dx = this.position.x - mw.position.x;
      const dz = this.position.z - mw.position.z;
      const minD = mw.radius + 1.15;
      if (dx * dx + dz * dz < minD * minD && Math.abs(this.position.y - mw.position.y) < 3.0) {
        if (!this.isInvincible() && this.invulnTimer <= 0 && this.towTimer <= 0) {
          this.triggerSpinout(1.05, true);
          this.events.push('mower_hit');
        }
      }
    }

    // Final-Lap World Mutation Hazards (Garbage Truck, Floor-Scrubber, Eruption Fireballs!)
    if (builtTrack.mutation.active && !this.isInvincible() && this.invulnTimer <= 0 && this.towTimer <= 0) {
      for (const hz of builtTrack.mutation.hazards) {
        const dx = this.position.x - hz.position.x;
        const dy = this.position.y - hz.position.y;
        const dz = this.position.z - hz.position.z;
        const minD = hz.radius + 1.15;
        if (dx * dx + dz * dz < minD * minD && Math.abs(dy) < 3.6) {
          this.triggerSpinout(1.2, true);
          this.events.push(`mutation_hit:${hz.label}`);
          break;
        }
      }
    }

    // HOA Cul-de-Sac Oscillating Lawn Sprinkler Spray Splash (or Lap-3 Geyser Launch!)
    if (this.sprinklerCooldown > 0) this.sprinklerCooldown = Math.max(0, this.sprinklerCooldown - dt);
    if (this.sprinklerCooldown <= 0 && builtTrack.sprinklers.length > 0 && this.isGrounded) {
      for (const sp of builtTrack.sprinklers) {
        const dx = this.position.x - sp.sprayPos.x;
        const dz = this.position.z - sp.sprayPos.z;
        if (dx * dx + dz * dz < sp.sprayRadius * sp.sprayRadius && Math.abs(this.position.y - sp.basePos.y) < 3.5) {
          this.sprinklerCooldown = 0.85;
          if (builtTrack.mutation.active && builtTrack.mutation.meta.sprinklerGeyser) {
            this.verticalVel = 18.5;
            this.isGrounded = false;
            this.wasOnRamp = true;
            this.trickDone = false;
            this.events.push('geyser_launch');
          } else {
            this.events.push('splash');
          }
          break;
        }
      }
    }

    // Collectible Coins (permanent + spilled!)
    for (const c of builtTrack.coins) {
      if (!c.active) continue;
      if (c.temporary && (c.life ?? 0) > 9.3) continue;
      const dx = this.position.x - c.position.x;
      const dz = this.position.z - c.position.z;
      if (dx * dx + dz * dz < 6.4 && Math.abs(this.position.y - (c.position.y - 1.0)) < 3.5) {
        c.active = false;
        if (c.mesh) c.mesh.visible = false;
        c.respawnTimer = 8.0;
        if (this.coins < 10) this.coins++;
        if (allowUltimates) this.addCrisis('coin');
        this.events.push('coin');
      }
    }

    // Anti-cheat 4-sector lap tracking
    this.advanceLapCheck(newProj, raceTime, spline);

    // Wrong-way detection
    const dotFwd = fwdX * newProj.frame.tangent.x + fwdZ * newProj.frame.tangent.z;
    this.wrongWay = dotFwd < -0.35 && this.speed > 8;

    this.splineIndex = newProj.index;
    this.trackT = newProj.t;
    this.lateral = newProj.lateral;

    // Spring-damped longitudinal acceleration squat & brake nose-dive!
    const longAccel = (this.speed - this.prevSpeed) / Math.max(0.008, dt);
    this.prevSpeed = this.speed;
    const targetAccelPitch = input.brake
      ? 0.085
      : THREE.MathUtils.clamp(-longAccel * 0.0022, -0.09, 0.07);
    this.accelPitch = THREE.MathUtils.lerp(this.accelPitch, targetAccelPitch, Math.min(1, dt * 11));

    // Compute smooth road slope pitch relative to heading
    const slopeSin = THREE.MathUtils.clamp(newProj.frame.tangent.y * (dotFwd >= 0 ? 1 : -1), -0.4, 0.4);
    const slopePitch = this.isGliding
      ? -this.glidePitch
      : this.isGrounded
        ? -Math.asin(slopeSin)
        : THREE.MathUtils.clamp(-this.verticalVel * 0.025, -0.35, 0.35);

    const squashNorm = this.landingSquashTimer > 0
      ? Math.sin((this.landingSquashTimer / 0.24) * Math.PI) * this.landingSquashAmp
      : 0;

    const ultColorHex = activeUlt ? getUltimateMeta(activeUlt).hex : 0x38bdf8;
    const focusPos = modifiers?.cameraFocusPos;
    const distSq = !this.isPlayer && focusPos ? this.position.distanceToSquared(focusPos) : 0;
    this.rig.setCastShadow(this.isPlayer || !focusPos || distSq < 3364); // 58m shadow frustum cutoff
    const isDistant = !this.isPlayer && focusPos !== undefined && distSq > 7225; // 85m micro-anim LOD

    this.syncMesh();
    this.rig.updateAnimation({
      dt,
      time: raceTime,
      speed: this.speed,
      steer: steerInput,
      driftDir: this.driftDir,
      driftTier: this.driftTier,
      isBoosting,
      isGrounded: this.isGrounded,
      starTimer: this.starTimer,
      shrinkTimer: this.shrinkTimer,
      spinoutTimer: this.spinoutTimer,
      squishTimer: this.squishTimer,
      bulletTimer: this.bulletTimer,
      trickTimer: this.trickTimer,
      slopePitch,
      hitFlash: this.invulnTimer > 0 && this.spinoutTimer <= 0 && this.squishTimer <= 0 ? this.invulnTimer : 0,
      isBraking: input.brake,
      landingSquash: squashNorm,
      isGliding: this.isGliding,
      glidePitch: this.glidePitch,
      ultimateTimer: this.ultimateTimer,
      ultimateColorHex: ultColorHex,
      isWheelie,
      scaleMult: kartScale,
      isDistant,
      isAntiGrav: this.isAntiGrav,
      bankAngle: this.bankAngle,
      spinBoostTimer: this.spinBoostTimer,
      accelPitch: this.accelPitch,
    });

    return newProj;
  }

  private advanceLapCheck(newProj: TrackProjection, raceTime: number, spline: TrackSpline) {
    const res = stepLapCheckpoint(
      {
        lap: this.lap,
        maxSectorReached: this.maxSectorReached,
        currentLapStart: this.currentLapStart,
        bestLapTime: this.bestLapTime,
        finished: this.finished,
        finishTime: this.finishTime,
      },
      newProj.t,
      raceTime,
      spline.config.laps,
    );
    this.lap = res.state.lap;
    this.maxSectorReached = res.state.maxSectorReached;
    this.currentLapStart = res.state.currentLapStart;
    this.bestLapTime = res.state.bestLapTime;
    this.finished = res.state.finished;
    this.finishTime = res.state.finishTime;
    if (res.event) {
      this.events.push(res.event);
    }
  }

  public syncMesh() {
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.heading;
  }
}

export interface LapCheckpointState {
  lap: number;
  maxSectorReached: number;
  currentLapStart: number;
  bestLapTime: number;
  finished: boolean;
  finishTime: number;
}

export function stepLapCheckpoint(
  prev: LapCheckpointState,
  trackT: number,
  raceTime: number,
  totalLaps: number,
): { state: LapCheckpointState; event: 'lap' | 'final_lap' | 'finish' | null } {
  const state: LapCheckpointState = { ...prev };
  const sector = Math.floor((((trackT % 1) + 1) % 1) * 4) % 4;
  let event: 'lap' | 'final_lap' | 'finish' | null = null;

  if (sector === state.maxSectorReached + 1) {
    state.maxSectorReached = sector;
  } else if (sector === 0 && state.maxSectorReached === 3) {
    const lapDuration = raceTime - state.currentLapStart;
    if (lapDuration > 5 && lapDuration < state.bestLapTime) {
      state.bestLapTime = lapDuration;
    }
    state.currentLapStart = raceTime;
    state.maxSectorReached = 0;
    state.lap++;
    if (state.lap > totalLaps && !state.finished) {
      state.finished = true;
      state.finishTime = raceTime;
      event = 'finish';
    } else {
      event = state.lap === totalLaps ? 'final_lap' : 'lap';
    }
  }

  return { state, event };
}
