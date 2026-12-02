import * as THREE from 'three';
import { TrackSpline, TrackProjection } from '../track/TrackSpline';
import { Kart } from './KartPhysics';
import { ITEM_META, ItemType, rollItemForRank } from '../data/items';
import { ControlInput } from '../core/InputManager';
import { buildStudioShellMesh, buildStudioBananaMesh, buildStudioBombMesh } from './ItemModels';
import { disposeObjectTree, markShared } from '../utils/dispose';

const _tmpNormal = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpShockPos = new THREE.Vector3();
const _boxDummy = new THREE.Object3D();
const _itemProj = {} as TrackProjection;

/**
 * Pure helper that finds mutually colliding projectile index pairs without mutating
 * the input array mid-loop. Each projectile participates in at most one collision.
 */
export function findProjectileCollisions(
  projectiles: ReadonlyArray<{ type: ProjectileEntity['type']; position: THREE.Vector3 }>,
  distSqThreshold = 4.5,
): Array<[number, number]> {
  const matched = new Set<number>();
  const pairs: Array<[number, number]> = [];
  for (let i = projectiles.length - 1; i >= 0; i--) {
    if (matched.has(i)) continue;
    const a = projectiles[i];
    if (!a || a.type === 'blue_shell') continue;
    for (let j = i - 1; j >= 0; j--) {
      if (matched.has(j)) continue;
      const b = projectiles[j];
      if (!b || b.type === 'blue_shell') continue;
      if (a.type === 'banana' && b.type === 'banana') continue;
      if (a.position.distanceToSquared(b.position) < distSqThreshold) {
        matched.add(i);
        matched.add(j);
        pairs.push([i, j]);
        break;
      }
    }
  }
  return pairs;
}

export interface ItemBoxEntity {
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  instanceIndex: number;
  active: boolean;
  respawnTimer: number;
}

export interface ProjectileEntity {
  id: number;
  type: 'green_shell' | 'red_shell' | 'blue_shell' | 'banana' | 'bob_omb';
  ownerId: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  mesh: THREE.Object3D;
  life: number;
  graceTimer: number;
  bounces: number;
  splineIndex: number;
  targetKartId?: number;
  hoverPhase?: number;
  fuseTimer?: number;
}

interface ShockwaveVisual {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface OrbitVisualState {
  type: ItemType;
  count: number;
  isTrailingSingle: boolean;
  meshes: THREE.Object3D[];
}

export interface ItemSystemEvent {
  type:
    | 'pickup'
    | 'roulette_tick'
    | 'roulette_done'
    | 'shell_throw'
    | 'banana_drop'
    | 'hit'
    | 'slip'
    | 'shield_block'
    | 'lightning'
    | 'star'
    | 'blooper'
    | 'blue_explosion'
    | 'bomb_explosion'
    | 'super_horn'
    | 'bullet_bill';
  isPlayer: boolean;
  position?: THREE.Vector3;
  color?: number;
}

let cachedCrystalTex: THREE.CanvasTexture | null = null;
function createRainbowCrystalTexture(): THREE.CanvasTexture {
  if (cachedCrystalTex) return cachedCrystalTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, 'rgba(244, 63, 94, 0.85)');
  grad.addColorStop(0.25, 'rgba(250, 204, 21, 0.85)');
  grad.addColorStop(0.5, 'rgba(34, 197, 94, 0.85)');
  grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.85)');
  grad.addColorStop(1, 'rgba(192, 132, 252, 0.85)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Diagonal crystal shine
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(128, 0);
  ctx.lineTo(0, 128);
  ctx.closePath();
  ctx.fill();

  // Crisp bright beveled edge frame baked into texture (eliminates 25 LineSegments draw calls!)
  ctx.strokeStyle = 'rgba(255,255,255,0.98)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);

  cachedCrystalTex = markShared(new THREE.CanvasTexture(c));
  cachedCrystalTex.colorSpace = THREE.SRGBColorSpace;
  return cachedCrystalTex;
}

let cachedQSpriteTex: THREE.CanvasTexture | null = null;
function createQuestionSpriteTexture(): THREE.CanvasTexture {
  if (cachedQSpriteTex) return cachedQSpriteTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  // Soft baked radiant purple aura halo (eliminates 25 redundant second aura sprites!)
  const aura = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  aura.addColorStop(0, 'rgba(216, 180, 254, 0.62)');
  aura.addColorStop(0.55, 'rgba(192, 132, 252, 0.28)');
  aura.addColorStop(1, 'rgba(192, 132, 252, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 128, 128);
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('?', 64, 67);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('?', 64, 67);
  cachedQSpriteTex = markShared(new THREE.CanvasTexture(c));
  cachedQSpriteTex.colorSpace = THREE.SRGBColorSpace;
  return cachedQSpriteTex;
}

export class ItemManager {
  public readonly boxes: ItemBoxEntity[] = [];
  public readonly projectiles: ProjectileEntity[] = [];
  public lightningFlash = 0;

  private readonly group = new THREE.Group();
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly shockwaves: ShockwaveVisual[] = [];
  private readonly orbitVisuals = new Map<number, OrbitVisualState>();
  private boxInstMesh: THREE.InstancedMesh | null = null;
  private nextProjId = 1;
  private tickAccum = 0;

  constructor(spline: TrackSpline, scene: THREE.Scene, includeBoxes = true) {
    scene.add(this.group);

    // Iconic Mario Kart spinning translucent Rainbow Crystal `?` Item Boxes (instanced cubes = 1 draw call!)
    if (includeBoxes) {
      const crystalTex = createRainbowCrystalTexture();
      const qSpriteTex = createQuestionSpriteTexture();
      const boxGeo = new THREE.BoxGeometry(2.05, 2.05, 2.05);
      const boxMat = new THREE.MeshStandardMaterial({
        map: crystalTex,
        roughness: 0.1,
        metalness: 0.25,
        emissive: 0x4c1d95,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const qSpriteMat = new THREE.SpriteMaterial({ map: qSpriteTex, transparent: true, depthWrite: false });
      this.disposables.push(boxGeo, boxMat, qSpriteMat);

      const cols = [-0.62, -0.31, 0, 0.31, 0.62];
      const totalBoxes = spline.config.itemBoxProgress.length * cols.length;
      if (totalBoxes > 0) {
        this.boxInstMesh = new THREE.InstancedMesh(boxGeo, boxMat, totalBoxes);
        this.boxInstMesh.frustumCulled = false;
        this.boxInstMesh.renderOrder = 1;
        this.group.add(this.boxInstMesh);
        this.disposables.push(this.boxInstMesh);

        let idx = 0;
        for (const t of spline.config.itemBoxProgress) {
          const frame = spline.getFrameAtT(t);
          for (const frac of cols) {
            const pos = frame.position.clone().addScaledVector(frame.right, frac * frame.halfWidth);
            pos.y += 1.85;

            _boxDummy.position.copy(pos);
            _boxDummy.rotation.set(Math.PI / 4, 0, Math.PI / 4);
            _boxDummy.scale.set(1, 1, 1);
            _boxDummy.updateMatrix();
            this.boxInstMesh.setMatrixAt(idx, _boxDummy.matrix);

            const qSprite = new THREE.Sprite(qSpriteMat);
            qSprite.position.copy(pos);
            qSprite.scale.set(2.4, 2.4, 1);
            qSprite.renderOrder = 2;
            this.group.add(qSprite);

            this.boxes.push({ position: pos, mesh: qSprite, instanceIndex: idx, active: true, respawnTimer: 0 });
            idx++;
          }
        }
        this.boxInstMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  public getHazardPositions(): THREE.Vector3[] {
    return this.projectiles.map((p) => p.position);
  }

  public fillHazardPositions(out: THREE.Vector3[]): void {
    out.length = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      out.push(this.projectiles[i].position);
    }
  }

  public getIncomingThreat(playerKart: Kart): 'blue' | 'red' | null {
    for (const p of this.projectiles) {
      if (p.type === 'blue_shell' && playerKart.rank === 1) {
        return 'blue';
      }
      if (p.type === 'red_shell' && p.targetKartId === playerKart.id && p.ownerId !== playerKart.id) {
        if (p.position.distanceToSquared(playerKart.position) < 4200) {
          return 'red';
        }
      }
    }
    return null;
  }

  private buildShellMesh(type: 'green_shell' | 'red_shell' | 'blue_shell', scale = 1): THREE.Group {
    return buildStudioShellMesh(type, scale);
  }

  private buildBananaMesh(scale = 1): THREE.Group {
    return buildStudioBananaMesh(scale);
  }

  private buildBombMesh(): THREE.Group {
    return buildStudioBombMesh();
  }

  private spawnShockwave(pos: THREE.Vector3, colorHex: number, maxScale: number, maxLife = 0.55) {
    const geo = new THREE.SphereGeometry(1.0, 18, 14);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      wireframe: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(0.5);
    this.group.add(mesh);
    this.shockwaves.push({ mesh, life: maxLife, maxLife, maxScale });
  }

  public handleKartItemInput(
    kart: Kart,
    input: ControlInput,
    allKarts: Kart[],
    spline: TrackSpline,
  ): ItemSystemEvent[] {
    const events: ItemSystemEvent[] = [];

    // Quick-stop item roulette early on press
    if (input.useItemPressed && kart.rouletteTimer > 0 && kart.rouletteTimer < 1.15 && kart.pendingItem) {
      kart.rouletteTimer = 0;
      kart.heldItem = kart.pendingItem;
      kart.pendingItem = null;
      events.push({ type: 'roulette_done', isPlayer: kart.isPlayer });
      return events;
    }

    if (!kart.heldItem || kart.rouletteTimer > 0) {
      kart.isTrailing = false;
      return events;
    }

    const meta = ITEM_META[kart.heldItem.type];

    // Hold-to-trail rear shield for single Green Shell / Red Shell / Banana (Player + Smart AI!)
    if (meta.canTrail) {
      if (kart.isPlayer) {
        if (input.useItemPressed) {
          kart.isTrailing = true;
        }
        if (input.useItemHeld && kart.isTrailing) {
          return events; // Keep trailing as rear shield until released!
        }
        if (input.useItemReleased && kart.isTrailing) {
          kart.isTrailing = false;
          return this.fireCurrentItem(kart, allKarts, spline, input.brake);
        }
        return events;
      } else {
        if (input.useItemHeld) {
          kart.isTrailing = true;
          return events;
        }
        if (input.useItemReleased && kart.isTrailing) {
          kart.isTrailing = false;
          return this.fireCurrentItem(kart, allKarts, spline, true);
        }
        if (input.useItemPressed) {
          kart.isTrailing = false;
          return this.fireCurrentItem(kart, allKarts, spline, input.brake);
        }
        return events;
      }
    }

    // Immediate use on press (Mushrooms, Star, Lightning, Super Horn, Bullet Bill, Bob-omb, Triple items)
    if (input.useItemPressed) {
      kart.isTrailing = false;
      return this.fireCurrentItem(kart, allKarts, spline, input.brake);
    }

    return events;
  }

  public fireCurrentItem(
    kart: Kart,
    allKarts: Kart[],
    spline: TrackSpline,
    throwBackward = false,
  ): ItemSystemEvent[] {
    const events: ItemSystemEvent[] = [];
    if (!kart.heldItem || kart.rouletteTimer > 0) return events;

    const itemType: ItemType = kart.heldItem.type;

    // Golden Mushroom stays in slot while its 6s timer is active!
    if (itemType === 'golden_mushroom') {
      if (kart.goldenMushroomTimer <= 0) {
        kart.goldenMushroomTimer = 6.0;
      }
      kart.triggerBoost(0.95, 1.46);
      return events;
    }

    // Consume 1 use
    kart.heldItem.uses -= 1;
    if (kart.heldItem.uses <= 0) {
      kart.heldItem = null;
      kart.isTrailing = false;
    }

    const fwdX = Math.sin(kart.heading);
    const fwdZ = Math.cos(kart.heading);

    if (itemType === 'mushroom' || itemType === 'triple_mushroom') {
      kart.triggerBoost(1.35, 1.46);
    } else if (itemType === 'star') {
      kart.starTimer = 7.8;
      kart.shrinkTimer = 0;
      kart.blooperTimer = 0;
      kart.squishTimer = 0;
      events.push({ type: 'star', isPlayer: kart.isPlayer });
    } else if (itemType === 'bullet_bill') {
      kart.activateBulletBill(5.2);
      events.push({ type: 'bullet_bill', isPlayer: kart.isPlayer, position: kart.position.clone() });
    } else if (itemType === 'lightning') {
      this.lightningFlash = 0.72;
      for (const other of allKarts) {
        if (other.id !== kart.id) {
          other.triggerShrink(6.0);
        }
      }
      events.push({ type: 'lightning', isPlayer: kart.isPlayer });
    } else if (itemType === 'blooper') {
      for (const other of allKarts) {
        if (other.id !== kart.id && other.rank < kart.rank && !other.isInvincible()) {
          other.blooperTimer = 5.5;
        }
      }
      events.push({ type: 'blooper', isPlayer: kart.isPlayer });
    } else if (itemType === 'super_horn') {
      this.spawnShockwave(kart.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xfacc15, 14.5, 0.45);
      // Shatter ALL nearby shells/projectiles (even Blue Shells!!)
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.position.distanceToSquared(kart.position) < 240) {
          this.removeProjectile(i);
        }
      }
      // Spin out nearby rivals!
      for (const other of allKarts) {
        if (other.id !== kart.id && other.position.distanceToSquared(kart.position) < 210) {
          other.triggerSpinout(1.25, true);
        }
      }
      events.push({ type: 'super_horn', isPlayer: kart.isPlayer, position: kart.position.clone(), color: 0xfacc15 });
    } else if (itemType === 'banana' || itemType === 'triple_bananas') {
      const pos = kart.position.clone().add(new THREE.Vector3(-fwdX * 3.2, 0, -fwdZ * 3.2));
      const mesh = this.buildBananaMesh();
      mesh.position.copy(pos);
      this.group.add(mesh);
      this.projectiles.push({
        id: this.nextProjId++,
        type: 'banana',
        ownerId: kart.id,
        position: pos,
        velocity: new THREE.Vector3(),
        mesh,
        life: 34,
        graceTimer: 0.45,
        bounces: 0,
        splineIndex: kart.splineIndex,
      });
      events.push({ type: 'banana_drop', isPlayer: kart.isPlayer });
    } else if (itemType === 'bob_omb') {
      const dirSign = throwBackward ? -1 : 1;
      const pos = kart.position.clone().add(new THREE.Vector3(fwdX * 3.2 * dirSign, 1.2, fwdZ * 3.2 * dirSign));
      const mesh = this.buildBombMesh();
      mesh.position.copy(pos);
      this.group.add(mesh);
      const throwSpeed = throwBackward ? -10 : Math.max(46, kart.speed + 26);
      this.projectiles.push({
        id: this.nextProjId++,
        type: 'bob_omb',
        ownerId: kart.id,
        position: pos,
        velocity: new THREE.Vector3(fwdX * throwSpeed, throwBackward ? 2 : 12.5, fwdZ * throwSpeed),
        mesh,
        life: 5.5,
        graceTimer: 0.4,
        bounces: 2,
        splineIndex: kart.splineIndex,
        fuseTimer: 2.8,
      });
      events.push({ type: 'shell_throw', isPlayer: kart.isPlayer });
    } else if (
      itemType === 'green_shell' ||
      itemType === 'triple_green_shells' ||
      itemType === 'red_shell' ||
      itemType === 'triple_red_shells' ||
      itemType === 'blue_shell'
    ) {
      const shellType: 'green_shell' | 'red_shell' | 'blue_shell' =
        itemType === 'triple_green_shells'
          ? 'green_shell'
          : itemType === 'triple_red_shells'
            ? 'red_shell'
            : itemType;

      const back = throwBackward && shellType !== 'blue_shell';
      const dirSign = back ? -1 : 1;
      const pos = kart.position.clone().add(new THREE.Vector3(fwdX * 3.3 * dirSign, 0.2, fwdZ * 3.3 * dirSign));
      const shellSpeed =
        shellType === 'blue_shell' ? 96 : shellType === 'red_shell' ? (back ? 68 : 80) : 78;
      const mesh = this.buildShellMesh(shellType);
      mesh.position.copy(pos);
      this.group.add(mesh);

      let targetKartId: number | undefined;
      if (shellType === 'red_shell' && !back) {
        const target = allKarts.find((k) => k.rank === kart.rank - 1);
        targetKartId = target?.id;
      } else if (shellType === 'blue_shell') {
        const leader = allKarts.find((k) => k.rank === 1) ?? allKarts[0];
        if (leader.id !== kart.id) targetKartId = leader.id;
      }

      this.projectiles.push({
        id: this.nextProjId++,
        type: back ? 'green_shell' : shellType, // Backward-thrown red shell travels straight backward like MK!
        ownerId: kart.id,
        position: pos,
        velocity: new THREE.Vector3(fwdX * shellSpeed * dirSign, 0, fwdZ * shellSpeed * dirSign),
        mesh,
        life: shellType === 'blue_shell' ? 16 : 9.5,
        graceTimer: 0.3,
        bounces: 5,
        splineIndex: kart.splineIndex,
        targetKartId,
        hoverPhase: 0,
      });
      events.push({ type: 'shell_throw', isPlayer: kart.isPlayer });
    }

    return events;
  }

  private consumeShieldItem(kart: Kart): boolean {
    if (!kart.heldItem || kart.rouletteTimer > 0) return false;
    const meta = ITEM_META[kart.heldItem.type];
    if (meta.orbiting || (meta.canTrail && kart.isTrailing)) {
      kart.heldItem.uses -= 1;
      if (kart.heldItem.uses <= 0) {
        kart.heldItem = null;
        kart.isTrailing = false;
      }
      return true;
    }
    return false;
  }

  private syncOrbitAndTrailVisuals(karts: Kart[], time: number) {
    for (const k of karts) {
      const held = k.rouletteTimer <= 0 ? k.heldItem : null;
      const meta = held ? ITEM_META[held.type] : null;
      const shouldShowOrbit = Boolean(held && meta?.orbiting && k.bulletTimer <= 0 && k.towTimer <= 0);
      const shouldShowTrail = Boolean(held && meta?.canTrail && k.isTrailing && k.bulletTimer <= 0 && k.towTimer <= 0);

      const existing = this.orbitVisuals.get(k.id);
      const desiredCount = shouldShowOrbit ? held!.uses : shouldShowTrail ? 1 : 0;

      if (desiredCount === 0) {
        if (existing) {
          existing.meshes.forEach((m) => {
            this.group.remove(m);
            disposeObjectTree(m);
          });
          this.orbitVisuals.delete(k.id);
        }
        continue;
      }

      if (
        !existing ||
        existing.type !== held!.type ||
        existing.count !== desiredCount ||
        existing.isTrailingSingle !== shouldShowTrail
      ) {
        if (existing) {
          existing.meshes.forEach((m) => {
            this.group.remove(m);
            disposeObjectTree(m);
          });
        }
        const meshes: THREE.Object3D[] = [];
        for (let i = 0; i < desiredCount; i++) {
          let m: THREE.Object3D;
          if (held!.type === 'green_shell' || held!.type === 'triple_green_shells') {
            m = this.buildShellMesh('green_shell', 0.78);
          } else if (held!.type === 'red_shell' || held!.type === 'triple_red_shells') {
            m = this.buildShellMesh('red_shell', 0.78);
          } else {
            m = this.buildBananaMesh(0.85);
          }
          this.group.add(m);
          meshes.push(m);
        }
        this.orbitVisuals.set(k.id, {
          type: held!.type,
          count: desiredCount,
          isTrailingSingle: shouldShowTrail,
          meshes,
        });
      }

      const state = this.orbitVisuals.get(k.id)!;
      const fwdX = Math.sin(k.heading);
      const fwdZ = Math.cos(k.heading);

      if (state.isTrailingSingle) {
        const m = state.meshes[0];
        m.position.set(k.position.x - fwdX * 2.75, k.position.y + 0.35, k.position.z - fwdZ * 2.75);
        m.rotation.y = time * 4;
      } else {
        // Orbit around kart (like MK8 Triple Shells / Triple Bananas!)
        const radius = 2.65;
        state.meshes.forEach((m, idx) => {
          const ang = time * 3.4 + (idx / state.meshes.length) * Math.PI * 2;
          m.position.set(
            k.position.x + Math.cos(ang) * radius,
            k.position.y + 0.55,
            k.position.z + Math.sin(ang) * radius,
          );
          m.rotation.y = time * 6;
        });
      }
    }
  }

  /** Spawns a sky-falling Bob-omb for Chaos Cup Bob-omb Rain! */
  public spawnFallingBobomb(groundPos: THREE.Vector3, splineIndex: number) {
    const startPos = new THREE.Vector3(groundPos.x, groundPos.y + 28, groundPos.z);
    const mesh = this.buildBombMesh();
    mesh.position.copy(startPos);
    this.group.add(mesh);
    // Telegraph target ring on the ground
    this.spawnShockwave(new THREE.Vector3(groundPos.x, groundPos.y + 0.3, groundPos.z), 0xef4444, 5.2, 1.35);
    this.projectiles.push({
      id: this.nextProjId++,
      type: 'bob_omb',
      ownerId: -99,
      position: startPos,
      velocity: new THREE.Vector3(0, -14, 0),
      mesh,
      life: 4.5,
      graceTimer: 0.25,
      bounces: 1,
      splineIndex,
      fuseTimer: 2.05,
    });
  }

  public update(
    dt: number,
    time: number,
    karts: Kart[],
    spline: TrackSpline,
    opts?: { shellStorm?: boolean },
  ): ItemSystemEvent[] {
    const events: ItemSystemEvent[] = [];
    const shellStorm = Boolean(opts?.shellStorm);

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 1.4);
    }

    // Update 3D shockwave rings (Super Horn / Blue Shell / Bob-omb)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.group.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(0.5 + prog * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.7;
    }

    // Sync orbiting triple items & rear-trailed shields
    this.syncOrbitAndTrailVisuals(karts, time);

    // Orbiting Triple Items hit rival karts on contact!
    for (const owner of karts) {
      const vis = this.orbitVisuals.get(owner.id);
      if (!vis || vis.isTrailingSingle || !owner.heldItem) continue;
      for (const other of karts) {
        if (other.id === owner.id || other.isInvincible() || other.invulnTimer > 0) continue;
        if (owner.position.distanceToSquared(other.position) < 13.5 && Math.abs(owner.position.y - other.position.y) < 2.2) {
          const heldType = owner.heldItem.type;
          other.triggerSpinout(1.15, true);
          this.consumeShieldItem(owner);
          events.push({
            type: heldType === 'triple_bananas' ? 'slip' : 'hit',
            isPlayer: other.isPlayer || owner.isPlayer,
            position: other.position.clone(),
            color: 0x22c55e,
          });
          break;
        }
      }
    }

    // Animate & check Rainbow Prism `?` Item Boxes (single shared spin matrix computed ONCE per frame!)
    let boxMatricesDirty = false;
    const boxMatArr = this.boxInstMesh ? (this.boxInstMesh.instanceMatrix.array as Float32Array) : null;
    let r00 = 1, r01 = 0, r02 = 0, r10 = 0, r11 = 1, r12 = 0, r20 = 0, r21 = 0, r22 = 1;
    if (boxMatArr && this.boxes.length > 0) {
      _boxDummy.position.set(0, 0, 0);
      _boxDummy.rotation.set(Math.PI / 4, time * 2.4, Math.PI / 4);
      _boxDummy.scale.set(1, 1, 1);
      _boxDummy.updateMatrix();
      const e = _boxDummy.matrix.elements;
      r00 = e[0]; r01 = e[1]; r02 = e[2];
      r10 = e[4]; r11 = e[5]; r12 = e[6];
      r20 = e[8]; r21 = e[9]; r22 = e[10];
    }
    for (const box of this.boxes) {
      if (!box.active) {
        box.respawnTimer -= dt;
        if (box.respawnTimer <= 0) {
          box.active = true;
          box.mesh.visible = true;
        } else {
          continue;
        }
      }
      const bobY = box.position.y + Math.sin(time * 3.5 + box.position.x) * 0.25;
      box.mesh.position.y = bobY;

      let pickedUp = false;
      for (const k of karts) {
        const dx = k.position.x - box.position.x;
        const dz = k.position.z - box.position.z;
        if (dx * dx + dz * dz < 6.8 && Math.abs(k.position.y - (box.position.y - 1.3)) < 3.5) {
          box.active = false;
          box.mesh.visible = false;
          box.respawnTimer = 4.2;
          pickedUp = true;
          const rolled = shellStorm
            ? { type: (Math.random() < 0.5 ? 'triple_green_shells' : 'triple_red_shells') as ItemType, uses: 3 }
            : rollItemForRank(k.rank);
          if (!k.heldItem && k.rouletteTimer <= 0) {
            k.pendingItem = rolled;
            k.rouletteTimer = 1.55;
            events.push({ type: 'pickup', isPlayer: k.isPlayer, position: box.position.clone() });
          } else if (k.coPilot && !k.secondaryItem) {
            // Double Dash Tandem: co-pilot catches a reserve item in the rear seat!
            k.secondaryItem = rolled;
            events.push({ type: 'pickup', isPlayer: k.isPlayer, position: box.position.clone() });
          }
          break;
        }
      }

      if (boxMatArr) {
        const o = box.instanceIndex * 16;
        if (pickedUp) {
          boxMatArr[o] = 0; boxMatArr[o + 1] = 0; boxMatArr[o + 2] = 0; boxMatArr[o + 3] = 0;
          boxMatArr[o + 4] = 0; boxMatArr[o + 5] = 0; boxMatArr[o + 6] = 0; boxMatArr[o + 7] = 0;
          boxMatArr[o + 8] = 0; boxMatArr[o + 9] = 0; boxMatArr[o + 10] = 0; boxMatArr[o + 11] = 0;
          boxMatArr[o + 12] = 0; boxMatArr[o + 13] = -9999; boxMatArr[o + 14] = 0; boxMatArr[o + 15] = 1;
        } else {
          boxMatArr[o] = r00; boxMatArr[o + 1] = r01; boxMatArr[o + 2] = r02; boxMatArr[o + 3] = 0;
          boxMatArr[o + 4] = r10; boxMatArr[o + 5] = r11; boxMatArr[o + 6] = r12; boxMatArr[o + 7] = 0;
          boxMatArr[o + 8] = r20; boxMatArr[o + 9] = r21; boxMatArr[o + 10] = r22; boxMatArr[o + 11] = 0;
          boxMatArr[o + 12] = box.position.x; boxMatArr[o + 13] = bobY; boxMatArr[o + 14] = box.position.z; boxMatArr[o + 15] = 1;
        }
        boxMatricesDirty = true;
      }
    }
    if (boxMatricesDirty && this.boxInstMesh) {
      this.boxInstMesh.instanceMatrix.needsUpdate = true;
    }

    // Advance item roulette timers
    this.tickAccum += dt;
    const playTick = this.tickAccum > 0.1;
    if (playTick) this.tickAccum = 0;

    for (const k of karts) {
      if (k.rouletteTimer > 0) {
        k.rouletteTimer -= dt;
        if (playTick && k.isPlayer) {
          events.push({ type: 'roulette_tick', isPlayer: true });
        }
        if (k.rouletteTimer <= 0 && k.pendingItem) {
          k.rouletteTimer = 0;
          k.heldItem = k.pendingItem;
          k.pendingItem = null;
          events.push({ type: 'roulette_done', isPlayer: k.isPlayer });
        }
      }
    }

    // Update projectiles & hazards
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.graceTimer > 0) p.graceTimer -= dt;
      if (p.life <= 0) {
        this.removeProjectile(i);
        continue;
      }

      if (p.type === 'banana') {
        p.mesh.rotation.y = time * 1.4;
      } else if (p.type === 'bob_omb') {
        p.velocity.y -= 28 * dt;
        p.position.addScaledVector(p.velocity, dt);
        const proj = spline.projectInto(p.position, _itemProj, p.splineIndex);
        p.splineIndex = proj.index;
        if (p.position.y <= proj.groundY) {
          p.position.y = proj.groundY;
          p.velocity.y = Math.abs(p.velocity.y) * 0.4;
          p.velocity.x *= 0.72;
          p.velocity.z *= 0.72;
        }
        p.mesh.position.copy(p.position);
        p.mesh.rotation.y += dt * 5;
        p.fuseTimer = (p.fuseTimer ?? 2.5) - dt;
        // Flash faster as fuse runs out
        const s = 1 + Math.sin(time * 32) * 0.12;
        p.mesh.scale.setScalar(s);

        let explode = p.fuseTimer <= 0;
        if (!explode && p.graceTimer <= 0) {
          for (const k of karts) {
            if (k.position.distanceToSquared(p.position) < 9.5) {
              explode = true;
              break;
            }
          }
        }
        if (explode) {
          _tmpShockPos.set(p.position.x, p.position.y + 1.2, p.position.z);
          this.spawnShockwave(_tmpShockPos, 0xf97316, 12.5, 0.52);
          let hitPlayer = false;
          for (const k of karts) {
            if (k.position.distanceToSquared(p.position) < 135) {
              k.triggerSpinout(1.45, true);
              if (k.isPlayer) hitPlayer = true;
            }
          }
          events.push({
            type: 'bomb_explosion',
            isPlayer: hitPlayer || p.ownerId === karts.find((k) => k.isPlayer)?.id,
            position: p.position.clone(),
            color: 0xf97316,
          });
          this.removeProjectile(i);
          continue;
        }
      } else if (p.type === 'green_shell') {
        p.position.addScaledVector(p.velocity, dt);
        const proj = spline.projectInto(p.position, _itemProj, p.splineIndex);
        p.splineIndex = proj.index;
        p.position.y = proj.groundY;
        p.mesh.position.copy(p.position);
        p.mesh.rotation.y += dt * 14;

        const limit = proj.frame.halfWidth + 2.2;
        if (Math.abs(proj.lateral) > limit) {
          _tmpNormal.copy(proj.frame.right).multiplyScalar(Math.sign(proj.lateral));
          const vn = p.velocity.dot(_tmpNormal);
          if (vn > 0) {
            p.velocity.addScaledVector(_tmpNormal, -2 * vn);
            p.bounces--;
            if (p.bounces <= 0) {
              this.removeProjectile(i);
              continue;
            }
          }
        }
      } else if (p.type === 'red_shell') {
        const target = karts.find((k) => k.id === p.targetKartId);
        const proj = spline.projectInto(p.position, _itemProj, p.splineIndex);
        p.splineIndex = proj.index;

        if (target && p.position.distanceToSquared(target.position) < 3200) {
          _tmpDir.subVectors(target.position, p.position).setY(0).normalize();
        } else {
          const ahead = spline.frames[(proj.index + 8) % spline.sampleCount];
          _tmpDir.subVectors(ahead.position, p.position).setY(0).normalize();
        }
        p.velocity.lerp(_tmpDir.multiplyScalar(82), Math.min(1, dt * 8.5));
        p.position.addScaledVector(p.velocity, dt);
        p.position.y = proj.groundY;
        p.mesh.position.copy(p.position);
        p.mesh.rotation.y += dt * 16;
      } else if (p.type === 'blue_shell') {
        const leader = karts.find((k) => k.rank === 1) ?? karts[0];
        const proj = spline.projectInto(p.position, _itemProj, p.splineIndex);
        p.splineIndex = proj.index;

        const distSq = p.position.distanceToSquared(leader.position);
        if (distSq < 185) {
          p.hoverPhase = (p.hoverPhase ?? 0) + dt;
          const angle = p.hoverPhase * 11;
          const diveHeight = Math.max(0.2, 4.8 - p.hoverPhase * 5.0);
          p.position.set(
            leader.position.x + Math.cos(angle) * Math.max(0, 2.2 - p.hoverPhase * 2),
            leader.position.y + diveHeight,
            leader.position.z + Math.sin(angle) * Math.max(0, 2.2 - p.hoverPhase * 2),
          );
          p.mesh.position.copy(p.position);
          p.mesh.rotation.y += dt * 22;
          if (p.hoverPhase >= 0.9) {
            _tmpShockPos.set(leader.position.x, leader.position.y + 1.4, leader.position.z);
            this.spawnShockwave(_tmpShockPos, 0x3b82f6, 15, 0.6);
            for (const k of karts) {
              if (k.position.distanceToSquared(leader.position) < 125) {
                k.triggerSpinout(1.65, true);
              }
            }
            events.push({
              type: 'blue_explosion',
              isPlayer: leader.isPlayer,
              position: leader.position.clone(),
              color: 0x3b82f6,
            });
            this.removeProjectile(i);
            continue;
          }
        } else {
          const ahead = spline.frames[(proj.index + 12) % spline.sampleCount];
          _tmpDir.subVectors(ahead.position, p.position).setY(0).normalize();
          p.velocity.lerp(_tmpDir.multiplyScalar(96), Math.min(1, dt * 9));
          p.position.addScaledVector(p.velocity, dt);
          p.position.y = proj.groundY + 3.6 + Math.sin(time * 8) * 0.4;
          p.mesh.position.copy(p.position);
          p.mesh.rotation.y += dt * 18;
        }
      }

      // Check collisions with karts (includes Shield Block!)
      if (p.type !== 'blue_shell' && p.type !== 'bob_omb') {
        let hit = false;
        for (const k of karts) {
          if (k.id === p.ownerId && p.graceTimer > 0) continue;
          const dx = k.position.x - p.position.x;
          const dz = k.position.z - p.position.z;
          if (dx * dx + dz * dz < 6.0 && Math.abs(k.position.y - p.position.y) < 3.0) {
            // Gary's "FRESH CUT!" mower-blade aura shreds incoming shells & bananas!
            if (k.ultimateTimer > 0 && k.ultimateRacerId === 'gary') {
              events.push({
                type: 'shield_block',
                isPlayer: k.isPlayer,
                position: k.position.clone(),
                color: 0x22c55e,
              });
              hit = true;
              break;
            }
            // Check if victim has a trailing/orbiting shell or banana shield!
            if ((p.type === 'green_shell' || p.type === 'red_shell') && this.consumeShieldItem(k)) {
              events.push({
                type: 'shield_block',
                isPlayer: k.isPlayer,
                position: k.position.clone(),
                color: 0x38bdf8,
              });
              hit = true;
              break;
            }
            k.triggerSpinout(p.type === 'banana' ? 1.05 : 1.3, true);
            events.push({
              type: p.type === 'banana' ? 'slip' : 'hit',
              isPlayer: k.isPlayer,
              position: k.position.clone(),
              color: p.type === 'green_shell' ? 0x22c55e : p.type === 'red_shell' ? 0xef4444 : 0xfacc15,
            });
            hit = true;
            break;
          }
        }
        if (hit) {
          this.removeProjectile(i);
          continue;
        }
      }
    }

    // Projectile-vs-Projectile collisions (Shells shatter Bananas and other Shells!)
    const collidedPairs = findProjectileCollisions(this.projectiles);
    if (collidedPairs.length > 0) {
      const toRemove: number[] = [];
      for (const [i, j] of collidedPairs) {
        const a = this.projectiles[i];
        if (a) {
          events.push({ type: 'shield_block', isPlayer: false, position: a.position.clone(), color: 0xfacc15 });
        }
        toRemove.push(i, j);
      }
      toRemove.sort((a, b) => b - a);
      for (const idx of toRemove) {
        this.removeProjectile(idx);
      }
    }

    return events;
  }

  private removeProjectile(index: number) {
    const p = this.projectiles[index];
    if (!p) return;
    this.group.remove(p.mesh);
    disposeObjectTree(p.mesh);
    this.projectiles.splice(index, 1);
  }

  public dispose() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      this.removeProjectile(i);
    }
    for (const sw of this.shockwaves) {
      this.group.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves.length = 0;
    this.orbitVisuals.forEach((v) =>
      v.meshes.forEach((m) => {
        this.group.remove(m);
        disposeObjectTree(m);
      }),
    );
    this.orbitVisuals.clear();
    for (const box of this.boxes) {
      disposeObjectTree(box.mesh);
    }
    this.group.parent?.remove(this.group);
    this.disposables.forEach((d) => d.dispose());
  }
}
