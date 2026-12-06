import * as THREE from 'three';
import { Kart } from './KartPhysics';
import { TrackSpline, TrackProjection } from '../track/TrackSpline';
import { ControlInput } from '../core/InputManager';
import { RubberBandMode } from '../core/Settings';
import { BattleArenaObstacle } from '../track/TrackBuilder';

const _targetPos = new THREE.Vector3();
const _aiProj = {} as TrackProjection;

export type AIPersonality = 'apexCutter' | 'bully' | 'precision' | 'chaotic';

export const RIVAL_PERSONALITIES: Record<string, AIPersonality> = {
  barb: 'apexCutter',
  gary: 'precision',
  brenda: 'chaotic',
  rick: 'bully',
  linda: 'apexCutter',
  vern: 'bully',
  debra: 'chaotic',
  carl: 'precision',
};

const TRASH_TALK_LINES: Record<string, { overtake: string[]; hit: string[]; battle: string[] }> = {
  barb: {
    overtake: ['HOA right-of-way, sweetie!', 'That’s a $50 slow-lane citation!'],
    hit: ['Check your mailbox for a fine!', 'Bylaw 4B: Move over!'],
    battle: ['Popped! Non-compliant balloon!'],
  },
  gary: {
    overtake: ['Stay off my freshly edged turf!', 'Aerodynamic bald dome advantage!'],
    hit: ['Should’ve worn the good New Balances!', 'Get off my lawn!'],
    battle: ['Trimmed that balloon right down!'],
  },
  brenda: {
    overtake: ['TRIPLE ESPRESSO COMING THROUGH!', 'I CAN SEE THROUGH TIME!'],
    hit: ['DON’T MAKE ME SPILL MY ICED LATTE!', 'OUTTA MY WAY, I’M LATE!'],
    battle: ['CAFFEINE POP!!'],
  },
  rick: {
    overtake: ['High heat, full throttle, baby!', 'Smoked ya medium-rare!'],
    hit: ['*CLACK CLACK* Seasoned & shelled!', 'You just got flipped on the grill!'],
    battle: ['Char-grilled your balloon!'],
  },
  linda: {
    overtake: ['Double-clipped that apex!', '50% off your lead!'],
    hit: ['Expired coupon—no refunds!', 'I’d like to speak to your crew chief!'],
    battle: ['Clearance markdown—POP!'],
  },
  vern: {
    overtake: ['Twin-pipe midlife turbo, baby!', 'Watch the clearcoat!'],
    hit: ['Still got it at 58!', 'Eat my convertible dust!'],
    battle: ['Smooth operator—balloon down!'],
  },
  debra: {
    overtake: ['190 BPM!! FEEL THE BURN!', 'CARDIO OVERDRIVE!'],
    hit: ['HYDRATE AND WATCH OUT!', 'ZUMBA SLAM!!'],
    battle: ['HIGH-IMPACT POP!'],
  },
  carl: {
    overtake: ['Optimal drift angle: 14.82°!', 'Updating pivot table—I’m ahead!'],
    hit: ['Statistically inevitable impact!', 'Logged as an outlier!'],
    battle: ['Balloon count decremented by 1!'],
  },
};

export function getRivalTrashTalk(racerId: string, kind: 'overtake' | 'hit' | 'battle'): string {
  const bank = TRASH_TALK_LINES[racerId] ?? TRASH_TALK_LINES.gary;
  const list = bank[kind];
  return list[Math.floor(Math.random() * list.length)];
}

export class AIController {
  private preferredLane: number;
  private laneShiftTimer = 0;
  private skillFactor: number;
  private itemCooldown = 1.5;
  private ultimateCooldown = 4.0;
  private isShielding = false;
  private shieldTimer = 0;
  private battleWanderAngle = 0;
  private battleWanderTimer = 0;

  constructor(seedIndex: number) {
    const lanes = [-0.52, -0.32, -0.14, 0.08, 0.28, 0.48, -0.22, 0.36];
    this.preferredLane = lanes[seedIndex % lanes.length];
    this.skillFactor = 0.91 + (seedIndex % 5) * 0.024;
    this.ultimateCooldown = 3.0 + (seedIndex % 4) * 1.4;
    this.battleWanderAngle = seedIndex * 0.8;
  }

  public computeInput(
    dt: number,
    kart: Kart,
    playerKart: Kart,
    allKarts: Kart[],
    hazards: THREE.Vector3[],
    spline: TrackSpline,
    rubberBandMode: RubberBandMode = 'standard',
  ): { input: ControlInput; rubberBandMult: number } {
    const personality = RIVAL_PERSONALITIES[kart.racer.id] ?? 'precision';
    this.laneShiftTimer -= dt;
    if (this.laneShiftTimer <= 0) {
      this.laneShiftTimer = personality === 'chaotic' ? 1.1 + Math.random() * 1.3 : 2.2 + Math.random() * 2.4;
      const spread = personality === 'precision' ? 0.45 : personality === 'chaotic' ? 1.25 : 0.9;
      this.preferredLane = (Math.random() - 0.5) * spread;
    }

    const n = spline.sampleCount;
    const lookAheadSteps = personality === 'precision' ? 14 : 12;
    const targetFrame = spline.frames[(kart.splineIndex + lookAheadSteps) % n];
    const apexFrame = spline.frames[(kart.splineIndex + 10) % n];

    // Personality-tuned apex aggression
    const apexMult = personality === 'apexCutter' ? 4.4 : personality === 'precision' ? 3.8 : 3.2;
    const apexBias = THREE.MathUtils.clamp(apexFrame.curvature * apexMult, -0.68, 0.68);
    const apexWeight = personality === 'apexCutter' ? 0.84 : personality === 'precision' ? 0.78 : 0.62;
    const laneFrac = Math.abs(apexFrame.curvature) > 0.07
      ? THREE.MathUtils.lerp(this.preferredLane * 0.4, apexBias, apexWeight)
      : this.preferredLane * 0.72;

    let targetLat = laneFrac * targetFrame.halfWidth;
    if (targetFrame.openEdge) {
      targetLat = THREE.MathUtils.clamp(targetLat, -targetFrame.halfWidth * 0.44, targetFrame.halfWidth * 0.44);
    }

    // Dodge nearby bananas/hazards/mutation obstacles
    for (const h of hazards) {
      const dx = h.x - kart.position.x;
      const dz = h.z - kart.position.z;
      if (dx * dx + dz * dz < 280) {
        const hProj = spline.projectInto(h, _aiProj, kart.splineIndex);
        if (Math.abs(hProj.lateral - kart.lateral) < 3.8) {
          targetLat += hProj.lateral > kart.lateral ? -4.8 : 4.8;
        }
      }
    }

    // Bully rivals crowd the player; other personalities cleanly overtake!
    for (const other of allKarts) {
      if (other.id === kart.id) continue;
      const dx = other.position.x - kart.position.x;
      const dz = other.position.z - kart.position.z;
      if (dx * dx + dz * dz < 64) {
        if (personality === 'bully' && other.isPlayer && Math.abs(other.lateral - kart.lateral) < 4.5) {
          targetLat = THREE.MathUtils.lerp(targetLat, other.lateral, 0.35);
        } else {
          targetLat += other.lateral > kart.lateral ? -3.0 : 3.0;
        }
      }
    }

    targetLat = THREE.MathUtils.clamp(targetLat, -targetFrame.halfWidth * 0.78, targetFrame.halfWidth * 0.78);

    _targetPos.copy(targetFrame.position).addScaledVector(targetFrame.right, targetLat);
    const desiredHeading = Math.atan2(_targetPos.x - kart.position.x, _targetPos.z - kart.position.z);
    const angleDiff = Math.atan2(
      Math.sin(desiredHeading - kart.heading),
      Math.cos(desiredHeading - kart.heading),
    );
    const steer = THREE.MathUtils.clamp(angleDiff * 2.15, -1, 1);

    const upcomingCurve = Math.abs(spline.frames[(kart.splineIndex + 8) % n].curvature);
    const driftThresh = personality === 'apexCutter' ? 0.11 : 0.13;
    const shouldDrift =
      !kart.isGliding &&
      upcomingCurve > driftThresh &&
      Math.abs(angleDiff) > 0.25 &&
      kart.speed > 26 &&
      !targetFrame.openEdge;

    let useItemPressed = false;
    let useItemHeld = false;
    let useItemReleased = false;
    let swapSeatPressed = false;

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
        return o.position.distanceToSquared(kart.position) < 676 && o.getProgressScore() < kart.getProgressScore();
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
              return o.position.distanceToSquared(kart.position) < 220 && o.getProgressScore() < kart.getProgressScore();
            });
            if (someoneBehind || Math.random() < 0.04) {
              useItemPressed = true;
              this.itemCooldown = 2.2;
            }
          } else if (Math.abs(angleDiff) < 0.3) {
            useItemPressed = true;
            this.itemCooldown = 1.7;
          }
        }
      }
    }

    let ultimatePressed = false;
    if (this.ultimateCooldown > 0) this.ultimateCooldown -= dt;
    if (kart.crisisMeter >= 100 && kart.ultimateTimer <= 0 && this.ultimateCooldown <= 0 && !kart.finished) {
      if (Math.abs(angleDiff) < 0.35 && Math.random() < 0.08) {
        ultimatePressed = true;
        this.ultimateCooldown = 8.0 + Math.random() * 4.0;
      }
    }

    // Configurable AI Rubber-Banding ('off' | 'standard' | 'spicy')
    const progressDelta = kart.getProgressScore() - playerKart.getProgressScore();
    let rubberBand = this.skillFactor;
    if (!playerKart.finished && rubberBandMode !== 'off') {
      const slowDown = rubberBandMode === 'spicy' ? 0.89 : 0.92;
      const catchUp = rubberBandMode === 'spicy' ? 1.12 : 1.06;
      if (progressDelta > 0.16) {
        rubberBand *= slowDown;
      } else if (progressDelta < -0.15) {
        rubberBand *= catchUp;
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
        hornPressed: false,
        pitchInput: kart.isGliding ? 0.35 : 0,
      },
      rubberBandMult: rubberBand,
    };
  }

  /** Autonomous Battle Arena AI: grabs item boxes when empty, hunts rivals with balloons, avoids pillars & walls! */
  public computeBattleInput(
    dt: number,
    kart: Kart,
    allKarts: Kart[],
    balloonsById: Map<number, number>,
    itemSpawns: THREE.Vector3[],
    arenaRadius: number,
    obstacles: BattleArenaObstacle[],
  ): ControlInput {
    this.battleWanderTimer -= dt;
    if (this.battleWanderTimer <= 0) {
      this.battleWanderTimer = 1.6 + Math.random() * 1.8;
      this.battleWanderAngle = Math.random() * Math.PI * 2;
    }

    let tx = Math.cos(this.battleWanderAngle) * 32;
    let tz = Math.sin(this.battleWanderAngle) * 32;
    let hasRivalTarget = false;

    if (!kart.heldItem && itemSpawns.length > 0) {
      // Seek nearest active item box!
      let bestD = Infinity;
      for (const sp of itemSpawns) {
        const d = sp.distanceToSquared(kart.position);
        if (d < bestD) {
          bestD = d;
          tx = sp.x;
          tz = sp.z;
        }
      }
    } else {
      // Hunt nearest rival that still has balloons!
      let bestD = Infinity;
      for (const o of allKarts) {
        if (o.id === kart.id) continue;
        if ((balloonsById.get(o.id) ?? 0) <= 0) continue;
        const d = o.position.distanceToSquared(kart.position);
        if (d < bestD) {
          bestD = d;
          tx = o.position.x;
          tz = o.position.z;
          hasRivalTarget = true;
        }
      }
    }

    // Steer away from perimeter wall or obstacle pillars
    const distFromCenter = Math.hypot(kart.position.x, kart.position.z);
    if (distFromCenter > arenaRadius - 12) {
      tx = 0;
      tz = 0;
    } else {
      for (const ob of obstacles) {
        const dx = kart.position.x - ob.position.x;
        const dz = kart.position.z - ob.position.z;
        const d = Math.hypot(dx, dz);
        if (d < ob.radius + 7 && d > 0.01) {
          tx = kart.position.x + (dx / d) * 16;
          tz = kart.position.z + (dz / d) * 16;
          break;
        }
      }
    }

    const desiredHeading = Math.atan2(tx - kart.position.x, tz - kart.position.z);
    const angleDiff = Math.atan2(
      Math.sin(desiredHeading - kart.heading),
      Math.cos(desiredHeading - kart.heading),
    );
    const steer = THREE.MathUtils.clamp(angleDiff * 2.1, -1, 1);

    let useItemPressed = false;
    this.itemCooldown -= dt;
    if (kart.heldItem && kart.rouletteTimer <= 0 && this.itemCooldown <= 0) {
      if (hasRivalTarget && Math.abs(angleDiff) < 0.42) {
        useItemPressed = true;
        this.itemCooldown = 1.4;
      } else if (Math.random() < 0.03) {
        useItemPressed = true;
        this.itemCooldown = 1.8;
      }
    }

    let ultimatePressed = false;
    if (this.ultimateCooldown > 0) this.ultimateCooldown -= dt;
    if (kart.crisisMeter >= 100 && kart.ultimateTimer <= 0 && this.ultimateCooldown <= 0) {
      ultimatePressed = true;
      this.ultimateCooldown = 8.0;
    }

    return {
      accelerate: true,
      brake: false,
      steer,
      drift: Math.abs(angleDiff) > 0.7 && kart.speed > 24,
      useItemPressed,
      useItemHeld: false,
      useItemReleased: false,
      rearView: false,
      ultimatePressed,
      swapSeatPressed: false,
      hornPressed: false,
      pitchInput: 0,
    };
  }
}
