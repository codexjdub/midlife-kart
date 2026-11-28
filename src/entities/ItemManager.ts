import * as THREE from 'three';
import { TrackSpline } from '../track/TrackSpline';
import { Kart } from './KartPhysics';
import { ITEM_META, ItemType, rollItemForRank } from '../data/items';
import { ControlInput } from '../core/InputManager';

export interface ItemBoxEntity {
  position: THREE.Vector3;
  mesh: THREE.Group;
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

function createRainbowCrystalTexture(): THREE.CanvasTexture {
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
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(128, 0);
  ctx.lineTo(0, 128);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createQuestionSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = '900 94px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('?', 64, 68);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('?', 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ItemManager {
  public readonly boxes: ItemBoxEntity[] = [];
  public readonly projectiles: ProjectileEntity[] = [];
  public lightningFlash = 0;

  private readonly group = new THREE.Group();
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly shockwaves: ShockwaveVisual[] = [];
  private readonly orbitVisuals = new Map<number, OrbitVisualState>();
  private nextProjId = 1;
  private tickAccum = 0;

  private greenShellMat: THREE.MeshStandardMaterial;
  private redShellMat: THREE.MeshStandardMaterial;
  private blueShellMat: THREE.MeshStandardMaterial;
  private bananaMat: THREE.MeshStandardMaterial;
  private shellRimMat: THREE.MeshStandardMaterial;
  private bombMat: THREE.MeshStandardMaterial;
  private bombFuseMat: THREE.MeshBasicMaterial;
  private shellGeo: THREE.SphereGeometry;
  private bananaGeo: THREE.ConeGeometry;
  private bombGeo: THREE.SphereGeometry;

  constructor(spline: TrackSpline, scene: THREE.Scene, includeBoxes = true) {
    scene.add(this.group);

    // Iconic Mario Kart spinning translucent Rainbow Crystal `?` Item Boxes
    if (includeBoxes) {
      const crystalTex = createRainbowCrystalTexture();
      const qSpriteTex = createQuestionSpriteTexture();
      const boxGeo = new THREE.BoxGeometry(2.05, 2.05, 2.05);
      const boxMat = new THREE.MeshStandardMaterial({
        map: crystalTex,
        roughness: 0.12,
        metalness: 0.25,
        emissive: 0x3b1f6e,
        emissiveIntensity: 0.42,
        transparent: true,
        opacity: 0.78,
      });
      const qSpriteMat = new THREE.SpriteMaterial({ map: qSpriteTex, transparent: true });
      this.disposables.push(crystalTex, qSpriteTex, boxGeo, boxMat, qSpriteMat);

      for (const t of spline.config.itemBoxProgress) {
        const frame = spline.getFrameAtT(t);
        const cols = [-0.62, -0.31, 0, 0.31, 0.62];
        for (const frac of cols) {
          const pos = frame.position.clone().addScaledVector(frame.right, frac * frame.halfWidth);
          pos.y += 1.85;
          const wrap = new THREE.Group();
          wrap.position.copy(pos);

          const cube = new THREE.Mesh(boxGeo, boxMat);
          cube.rotation.set(Math.PI / 4, 0, Math.PI / 4); // Iconic tilted diamond orientation!
          wrap.add(cube);

          const qSprite = new THREE.Sprite(qSpriteMat);
          qSprite.scale.set(1.85, 1.85, 1);
          wrap.add(qSprite);

          this.group.add(wrap);
          this.boxes.push({ position: pos, mesh: wrap, active: true, respawnTimer: 0 });
        }
      }
    }

    // Shared projectile materials & geometries
    this.greenShellMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.25, metalness: 0.2 });
    this.redShellMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25, metalness: 0.2 });
    this.blueShellMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    this.bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    this.shellRimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });
    this.bombMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.45 });
    this.bombFuseMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    this.shellGeo = new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65);
    this.bananaGeo = new THREE.ConeGeometry(0.65, 1.35, 8);
    this.bombGeo = new THREE.SphereGeometry(0.9, 14, 12);
    this.disposables.push(
      this.greenShellMat,
      this.redShellMat,
      this.blueShellMat,
      this.bananaMat,
      this.shellRimMat,
      this.bombMat,
      this.bombFuseMat,
      this.shellGeo,
      this.bananaGeo,
      this.bombGeo,
    );
  }

  public getHazardPositions(): THREE.Vector3[] {
    return this.projectiles.map((p) => p.position);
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
    const g = new THREE.Group();
    const mat =
      type === 'green_shell' ? this.greenShellMat :
      type === 'red_shell' ? this.redShellMat : this.blueShellMat;
    const dome = new THREE.Mesh(this.shellGeo, mat);
    dome.position.y = 0.25;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.2, 8, 16), this.shellRimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.32;
    g.add(dome, rim);

    if (type === 'blue_shell') {
      const spikeGeo = new THREE.ConeGeometry(0.24, 0.72, 6);
      const wingGeo = new THREE.BoxGeometry(1.5, 0.14, 0.58);
      const wingL = new THREE.Mesh(wingGeo, this.shellRimMat);
      wingL.position.set(1.2, 0.85, 0);
      wingL.rotation.z = 0.35;
      const wingR = new THREE.Mesh(wingGeo, this.shellRimMat);
      wingR.position.set(-1.2, 0.85, 0);
      wingR.rotation.z = -0.35;
      const topSpike = new THREE.Mesh(spikeGeo, this.shellRimMat);
      topSpike.position.y = 1.28;
      g.add(wingL, wingR, topSpike);
    }
    if (scale !== 1) g.scale.setScalar(scale);
    return g;
  }

  private buildBananaMesh(scale = 1): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.bananaGeo, this.bananaMat);
    body.position.y = 0.65;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.28, 6),
      new THREE.MeshBasicMaterial({ color: 0x5c3a21 }),
    );
    stem.position.y = 1.32;
    g.add(body, stem);
    if (scale !== 1) g.scale.setScalar(scale);
    return g;
  }

  private buildBombMesh(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.bombGeo, this.bombMat);
    body.position.y = 0.9;
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), this.bombFuseMat);
    spark.position.set(0, 1.95, -0.15);
    const key = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 12), this.bananaMat);
    key.position.set(0, 1.0, -0.95);
    g.add(body, spark, key);
    return g;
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

    // Hold-to-trail rear shield for single Green Shell / Red Shell / Banana!
    if (kart.isPlayer && meta.canTrail) {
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
    }

    // Immediate use on press (Mushrooms, Star, Lightning, Super Horn, Bullet Bill, Bob-omb, Triple items, or AI)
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
          existing.meshes.forEach((m) => this.group.remove(m));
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
        if (existing) existing.meshes.forEach((m) => this.group.remove(m));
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

  public update(dt: number, time: number, karts: Kart[], spline: TrackSpline): ItemSystemEvent[] {
    const events: ItemSystemEvent[] = [];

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
          other.triggerSpinout(1.15, true);
          this.consumeShieldItem(owner);
          events.push({
            type: owner.heldItem?.type === 'triple_bananas' ? 'slip' : 'hit',
            isPlayer: other.isPlayer || owner.isPlayer,
            position: other.position.clone(),
            color: 0x22c55e,
          });
          break;
        }
      }
    }

    // Animate & check Rainbow Prism `?` Item Boxes
    for (const box of this.boxes) {
      if (!box.active) {
        box.respawnTimer -= dt;
        if (box.respawnTimer <= 0) {
          box.active = true;
          box.mesh.visible = true;
        }
        continue;
      }
      const cube = box.mesh.children[0];
      if (cube) {
        cube.rotation.y = time * 2.4;
      }
      box.mesh.position.y = box.position.y + Math.sin(time * 3.5 + box.position.x) * 0.25;

      for (const k of karts) {
        const dx = k.position.x - box.position.x;
        const dz = k.position.z - box.position.z;
        if (dx * dx + dz * dz < 6.8 && Math.abs(k.position.y - (box.position.y - 1.3)) < 3.5) {
          box.active = false;
          box.mesh.visible = false;
          box.respawnTimer = 4.2;
          if (!k.heldItem && k.rouletteTimer <= 0) {
            k.pendingItem = rollItemForRank(k.rank);
            k.rouletteTimer = 1.55;
            events.push({ type: 'pickup', isPlayer: k.isPlayer, position: box.position.clone() });
          }
          break;
        }
      }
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
        const proj = spline.project(p.position, p.splineIndex);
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
          this.spawnShockwave(p.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xf97316, 12.5, 0.52);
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
        const proj = spline.project(p.position, p.splineIndex);
        p.splineIndex = proj.index;
        p.position.y = proj.groundY;
        p.mesh.position.copy(p.position);
        p.mesh.rotation.y += dt * 14;

        const limit = proj.frame.halfWidth + 2.2;
        if (Math.abs(proj.lateral) > limit) {
          const normal = proj.frame.right.clone().multiplyScalar(Math.sign(proj.lateral));
          const vn = p.velocity.dot(normal);
          if (vn > 0) {
            p.velocity.addScaledVector(normal, -2 * vn);
            p.bounces--;
            if (p.bounces <= 0) {
              this.removeProjectile(i);
              continue;
            }
          }
        }
      } else if (p.type === 'red_shell') {
        const target = karts.find((k) => k.id === p.targetKartId);
        const proj = spline.project(p.position, p.splineIndex);
        p.splineIndex = proj.index;

        let desiredDir: THREE.Vector3;
        if (target && p.position.distanceToSquared(target.position) < 3200) {
          desiredDir = new THREE.Vector3().subVectors(target.position, p.position).setY(0).normalize();
        } else {
          const ahead = spline.frames[(proj.index + 8) % spline.sampleCount];
          desiredDir = new THREE.Vector3().subVectors(ahead.position, p.position).setY(0).normalize();
        }
        p.velocity.lerp(desiredDir.multiplyScalar(82), Math.min(1, dt * 8.5));
        p.position.addScaledVector(p.velocity, dt);
        p.position.y = proj.groundY;
        p.mesh.position.copy(p.position);
        p.mesh.rotation.y += dt * 16;
      } else if (p.type === 'blue_shell') {
        const leader = karts.find((k) => k.rank === 1) ?? karts[0];
        const proj = spline.project(p.position, p.splineIndex);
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
            this.spawnShockwave(leader.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x3b82f6, 15, 0.6);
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
          const desiredDir = new THREE.Vector3().subVectors(ahead.position, p.position).setY(0).normalize();
          p.velocity.lerp(desiredDir.multiplyScalar(96), Math.min(1, dt * 9));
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
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const a = this.projectiles[i];
      if (!a || a.type === 'blue_shell') continue;
      for (let j = i - 1; j >= 0; j--) {
        const b = this.projectiles[j];
        if (!b || b.type === 'blue_shell') continue;
        if (a.type === 'banana' && b.type === 'banana') continue;
        if (a.position.distanceToSquared(b.position) < 4.5) {
          events.push({ type: 'shield_block', isPlayer: false, position: a.position.clone(), color: 0xfacc15 });
          this.removeProjectile(i);
          this.removeProjectile(j);
          i--;
          break;
        }
      }
    }

    return events;
  }

  private removeProjectile(index: number) {
    const p = this.projectiles[index];
    if (!p) return;
    this.group.remove(p.mesh);
    this.projectiles.splice(index, 1);
  }

  public dispose() {
    this.group.parent?.remove(this.group);
    this.orbitVisuals.forEach((v) => v.meshes.forEach((m) => this.group.remove(m)));
    this.orbitVisuals.clear();
    this.disposables.forEach((d) => d.dispose());
  }
}
