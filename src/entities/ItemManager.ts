import * as THREE from 'three';
import { TrackSpline } from '../track/TrackSpline';
import { Kart } from './KartPhysics';
import { ItemType, rollItemForRank } from '../data/items';

export interface ItemBoxEntity {
  position: THREE.Vector3;
  mesh: THREE.Group;
  active: boolean;
  respawnTimer: number;
}

export interface ProjectileEntity {
  id: number;
  type: 'green_shell' | 'red_shell' | 'blue_shell' | 'banana';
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
}

export interface ItemSystemEvent {
  type: 'pickup' | 'roulette_tick' | 'roulette_done' | 'shell_throw' | 'banana_drop' | 'hit' | 'slip' | 'lightning' | 'star' | 'blooper' | 'blue_explosion';
  isPlayer: boolean;
  position?: THREE.Vector3;
  color?: number;
}

function createQuestionTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#f43f5e');
  grad.addColorStop(0.35, '#facc15');
  grad.addColorStop(0.7, '#22c55e');
  grad.addColorStop(1, '#3b82f6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 116, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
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
  private nextProjId = 1;
  private tickAccum = 0;

  private greenShellMat: THREE.MeshStandardMaterial;
  private redShellMat: THREE.MeshStandardMaterial;
  private blueShellMat: THREE.MeshStandardMaterial;
  private bananaMat: THREE.MeshStandardMaterial;
  private shellRimMat: THREE.MeshStandardMaterial;
  private shellGeo: THREE.SphereGeometry;
  private bananaGeo: THREE.ConeGeometry;

  constructor(spline: TrackSpline, scene: THREE.Scene) {
    scene.add(this.group);

    // Build spinning rainbow `?` Item Boxes across each item row
    const qTex = createQuestionTexture();
    const boxGeo = new THREE.BoxGeometry(2.1, 2.1, 2.1);
    const boxMat = new THREE.MeshStandardMaterial({
      map: qTex,
      roughness: 0.2,
      metalness: 0.15,
      emissive: 0x332244,
      emissiveIntensity: 0.35,
    });
    this.disposables.push(qTex, boxGeo, boxMat);

    for (const t of spline.config.itemBoxProgress) {
      const frame = spline.getFrameAtT(t);
      const cols = [-0.62, -0.31, 0, 0.31, 0.62];
      for (const frac of cols) {
        const pos = frame.position.clone().addScaledVector(frame.right, frac * frame.halfWidth);
        pos.y += 1.65;
        const wrap = new THREE.Group();
        wrap.position.copy(pos);
        const cube = new THREE.Mesh(boxGeo, boxMat);
        wrap.add(cube);
        this.group.add(wrap);
        this.boxes.push({ position: pos, mesh: wrap, active: true, respawnTimer: 0 });
      }
    }

    // Shared projectile materials & geometries
    this.greenShellMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.25, metalness: 0.2 });
    this.redShellMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25, metalness: 0.2 });
    this.blueShellMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.5,
      roughness: 0.2,
    });
    this.bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    this.shellRimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });
    this.shellGeo = new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65);
    this.bananaGeo = new THREE.ConeGeometry(0.65, 1.3, 8);
    this.disposables.push(
      this.greenShellMat,
      this.redShellMat,
      this.blueShellMat,
      this.bananaMat,
      this.shellRimMat,
      this.shellGeo,
      this.bananaGeo,
    );
  }

  public getHazardPositions(): THREE.Vector3[] {
    return this.projectiles.map((p) => p.position);
  }

  private buildShellMesh(type: 'green_shell' | 'red_shell' | 'blue_shell'): THREE.Group {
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
      // Spikes + wings on Spiny Blue Shell!
      const spikeGeo = new THREE.ConeGeometry(0.22, 0.65, 6);
      const wingGeo = new THREE.BoxGeometry(1.4, 0.12, 0.55);
      const wingL = new THREE.Mesh(wingGeo, this.shellRimMat);
      wingL.position.set(1.15, 0.85, 0);
      wingL.rotation.z = 0.35;
      const wingR = new THREE.Mesh(wingGeo, this.shellRimMat);
      wingR.position.set(-1.15, 0.85, 0);
      wingR.rotation.z = -0.35;
      const topSpike = new THREE.Mesh(spikeGeo, this.shellRimMat);
      topSpike.position.y = 1.25;
      g.add(wingL, wingR, topSpike);
    }
    return g;
  }

  private buildBananaMesh(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.bananaGeo, this.bananaMat);
    body.position.y = 0.65;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.28, 6), new THREE.MeshBasicMaterial({ color: 0x5c3a21 }));
    stem.position.y = 1.32;
    g.add(body, stem);
    return g;
  }

  public useItem(kart: Kart, allKarts: Kart[], spline: TrackSpline): ItemSystemEvent[] {
    const events: ItemSystemEvent[] = [];

    // Allow quick-stopping the roulette after 0.6s
    if (kart.rouletteTimer > 0 && kart.rouletteTimer < 1.15 && kart.pendingItem) {
      kart.rouletteTimer = 0;
      kart.heldItem = kart.pendingItem;
      kart.pendingItem = null;
      events.push({ type: 'roulette_done', isPlayer: kart.isPlayer });
      return events;
    }

    if (!kart.heldItem || kart.rouletteTimer > 0) return events;

    const itemType: ItemType = kart.heldItem.type;
    kart.heldItem.uses -= 1;
    if (kart.heldItem.uses <= 0) {
      kart.heldItem = null;
    }

    const fwdX = Math.sin(kart.heading);
    const fwdZ = Math.cos(kart.heading);

    if (itemType === 'mushroom' || itemType === 'triple_mushroom') {
      kart.triggerBoost(1.35, 1.45);
    } else if (itemType === 'star') {
      kart.starTimer = 7.5;
      kart.shrinkTimer = 0;
      kart.blooperTimer = 0;
      events.push({ type: 'star', isPlayer: kart.isPlayer });
    } else if (itemType === 'lightning') {
      this.lightningFlash = 0.65;
      for (const other of allKarts) {
        if (other.id !== kart.id) {
          other.triggerShrink(6.0);
        }
      }
      events.push({ type: 'lightning', isPlayer: kart.isPlayer });
    } else if (itemType === 'blooper') {
      for (const other of allKarts) {
        if (other.id !== kart.id && other.rank < kart.rank && other.starTimer <= 0) {
          other.blooperTimer = 5.5;
        }
      }
      events.push({ type: 'blooper', isPlayer: kart.isPlayer });
    } else if (itemType === 'banana') {
      const pos = kart.position.clone().add(new THREE.Vector3(-fwdX * 3.1, 0, -fwdZ * 3.1));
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
        life: 32,
        graceTimer: 0.45,
        bounces: 0,
        splineIndex: kart.splineIndex,
      });
      events.push({ type: 'banana_drop', isPlayer: kart.isPlayer });
    } else if (itemType === 'green_shell' || itemType === 'red_shell' || itemType === 'blue_shell') {
      const pos = kart.position.clone().add(new THREE.Vector3(fwdX * 3.2, 0.2, fwdZ * 3.2));
      const shellSpeed = itemType === 'blue_shell' ? 92 : itemType === 'red_shell' ? 76 : 74;
      const mesh = this.buildShellMesh(itemType);
      mesh.position.copy(pos);
      this.group.add(mesh);

      // Red shell targets racer 1 place ahead; Blue shell targets 1st place
      let targetKartId: number | undefined;
      if (itemType === 'red_shell') {
        const target = allKarts.find((k) => k.rank === kart.rank - 1);
        targetKartId = target?.id;
      } else if (itemType === 'blue_shell') {
        const leader = allKarts.find((k) => k.rank === 1) ?? allKarts[0];
        if (leader.id !== kart.id) targetKartId = leader.id;
      }

      this.projectiles.push({
        id: this.nextProjId++,
        type: itemType,
        ownerId: kart.id,
        position: pos,
        velocity: new THREE.Vector3(fwdX * shellSpeed, 0, fwdZ * shellSpeed),
        mesh,
        life: itemType === 'blue_shell' ? 16 : 9,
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

  public update(dt: number, time: number, karts: Kart[], spline: TrackSpline): ItemSystemEvent[] {
    const events: ItemSystemEvent[] = [];

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 1.4);
    }

    // Animate & check Item Boxes
    for (const box of this.boxes) {
      if (!box.active) {
        box.respawnTimer -= dt;
        if (box.respawnTimer <= 0) {
          box.active = true;
          box.mesh.visible = true;
        }
        continue;
      }
      box.mesh.rotation.y = time * 2.2;
      box.mesh.rotation.x = Math.sin(time * 2.4) * 0.35;
      box.mesh.position.y = box.position.y + Math.sin(time * 3.5 + box.position.x) * 0.25;

      for (const k of karts) {
        const dx = k.position.x - box.position.x;
        const dz = k.position.z - box.position.z;
        if (dx * dx + dz * dz < 6.8 && Math.abs(k.position.y - (box.position.y - 1.3)) < 3.5) {
          box.active = false;
          box.mesh.visible = false;
          box.respawnTimer = 4.5;
          if (!k.heldItem && k.rouletteTimer <= 0) {
            k.pendingItem = rollItemForRank(k.rank);
            k.rouletteTimer = 1.65;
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
      } else if (p.type === 'green_shell') {
        p.position.addScaledVector(p.velocity, dt);
        const proj = spline.project(p.position, p.splineIndex);
        p.splineIndex = proj.index;
        p.position.y = proj.groundY;
        p.mesh.position.copy(p.position);
        p.mesh.rotation.y += dt * 14;

        // Bounce off track boundaries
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
        if (target && p.position.distanceToSquared(target.position) < 2800) {
          desiredDir = new THREE.Vector3().subVectors(target.position, p.position).setY(0).normalize();
        } else {
          // Follow centerline spline smoothly forward
          const ahead = spline.frames[(proj.index + 8) % spline.sampleCount];
          desiredDir = new THREE.Vector3().subVectors(ahead.position, p.position).setY(0).normalize();
        }
        p.velocity.lerp(desiredDir.multiplyScalar(78), Math.min(1, dt * 8));
        p.position.addScaledVector(p.velocity, dt);
        p.position.y = proj.groundY;
        p.mesh.position.copy(p.position);
        p.mesh.rotation.y += dt * 16;
      } else if (p.type === 'blue_shell') {
        const leader = karts.find((k) => k.rank === 1) ?? karts[0];
        const proj = spline.project(p.position, p.splineIndex);
        p.splineIndex = proj.index;

        const distSq = p.position.distanceToSquared(leader.position);
        if (distSq < 180) {
          // Hover and dive onto 1st place!
          p.hoverPhase = (p.hoverPhase ?? 0) + dt;
          const angle = p.hoverPhase * 10;
          const diveHeight = Math.max(0.2, 4.5 - p.hoverPhase * 4.8);
          p.position.set(
            leader.position.x + Math.cos(angle) * Math.max(0, 2.2 - p.hoverPhase * 2),
            leader.position.y + diveHeight,
            leader.position.z + Math.sin(angle) * Math.max(0, 2.2 - p.hoverPhase * 2),
          );
          p.mesh.position.copy(p.position);
          p.mesh.rotation.y += dt * 20;
          if (p.hoverPhase >= 0.9) {
            // HUGE BLUE SHELL EXPLOSION!
            for (const k of karts) {
              if (k.position.distanceToSquared(leader.position) < 110) {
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
          p.velocity.lerp(desiredDir.multiplyScalar(94), Math.min(1, dt * 9));
          p.position.addScaledVector(p.velocity, dt);
          p.position.y = proj.groundY + 3.6 + Math.sin(time * 8) * 0.4;
          p.mesh.position.copy(p.position);
          p.mesh.rotation.y += dt * 18;
        }
      }

      // Check collisions with karts (blue shell explodes via dive above)
      if (p.type !== 'blue_shell') {
        let hit = false;
        for (const k of karts) {
          if (k.id === p.ownerId && p.graceTimer > 0) continue;
          const dx = k.position.x - p.position.x;
          const dz = k.position.z - p.position.z;
          if (dx * dx + dz * dz < 5.6 && Math.abs(k.position.y - p.position.y) < 3.0) {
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
        }
      }
    }

    return events;
  }

  private removeProjectile(index: number) {
    const p = this.projectiles[index];
    this.group.remove(p.mesh);
    this.projectiles.splice(index, 1);
  }

  public dispose() {
    this.group.parent?.remove(this.group);
    this.disposables.forEach((d) => d.dispose());
  }
}
