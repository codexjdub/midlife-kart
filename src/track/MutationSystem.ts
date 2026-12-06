import * as THREE from 'three';
import { TrackTheme } from '../data/tracks';
import { TrackSpline } from './TrackSpline';
import { makeGlowSprite } from '../entities/KartBody';

export interface MutationMeta {
  title: string;
  subtitle: string;
  color: string;
  gravityMult: number;
  sprinklerGeyser: boolean;
}

export const MUTATION_META: Record<TrackTheme, MutationMeta> = {
  mario_circuit: {
    title: 'TWILIGHT GRAND PRIX!',
    subtitle: 'Stadium Floodlights ON + Grandstand Turbo Shortcut Open!',
    color: '#f59e0b',
    gravityMult: 1.0,
    sprinklerGeyser: false,
  },
  koopa_beach: {
    title: 'LOW TIDE!',
    subtitle: 'Ocean Recedes — Sunken Shipwreck Shortcut Revealed!',
    color: '#06b6d4',
    gravityMult: 1.0,
    sprinklerGeyser: false,
  },
  bowsers_castle: {
    title: 'FULL ERUPTION!',
    subtitle: 'Lava Rising + Molten Fireball Rain Across the Bridge!',
    color: '#ef4444',
    gravityMult: 1.0,
    sprinklerGeyser: false,
  },
  rainbow_road: {
    title: 'SUPERNOVA!',
    subtitle: '50% Cosmic Low-Gravity + Meteor Shower Overdrive!',
    color: '#ec4899',
    gravityMult: 0.52,
    sprinklerGeyser: false,
  },
  hoa_cul_de_sac: {
    title: 'TRASH DAY!',
    subtitle: 'Rogue Garbage Truck + Geyser Sprinklers + Inflatable Dinos!',
    color: '#22c55e',
    gravityMult: 1.0,
    sprinklerGeyser: true,
  },
  mega_mart: {
    title: 'CLEANUP ON AISLE 5!',
    subtitle: 'Giant Floor-Scrubber Patrol + Supercharged Free Samples!',
    color: '#ef4444',
    gravityMult: 1.0,
    sprinklerGeyser: false,
  },
  pickleball_club: {
    title: 'MATCH POINT OVERDRIVE!',
    subtitle: 'Rogue Ball-Launcher Cart + Turbo Kitchen-Line Boost Pads!',
    color: '#06b6d4',
    gravityMult: 1.0,
    sprinklerGeyser: true,
  },
  dmv_driftway: {
    title: 'NOW SERVING #999!',
    subtitle: 'Runaway Road-Test Cone Truck + Express Renewal Shortcut!',
    color: '#f59e0b',
    gravityMult: 1.0,
    sprinklerGeyser: false,
  },
};

export interface MutationHazard {
  position: THREE.Vector3;
  radius: number;
  label: string;
}

export interface MutationBoostPad {
  position: THREE.Vector3;
  radius: number;
}

interface PatrolVehicle {
  group: THREE.Group;
  t: number;
  speedT: number; // spline progress per second (can be negative!)
  lateralFrac: number;
  hazard: MutationHazard;
}

interface ArcingFireball {
  mesh: THREE.Object3D;
  baseT: number;
  phase: number;
  speed: number;
  hazard: MutationHazard;
}

interface MeteorStreak {
  mesh: THREE.Object3D;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  phase: number;
  speed: number;
}

export class TrackMutationController {
  public readonly meta: MutationMeta;
  public active = false;
  public readonly hazards: MutationHazard[] = [];
  public readonly bonusBoostPads: MutationBoostPad[] = [];

  private readonly spline: TrackSpline;
  private readonly group = new THREE.Group();
  private readonly oceanOrLavaMesh: THREE.Mesh | null;
  private readonly oceanBaseY: number;
  private readonly vehicles: PatrolVehicle[] = [];
  private readonly fireballs: ArcingFireball[] = [];
  private readonly meteors: MeteorStreak[] = [];
  private readonly dinos: THREE.Object3D[] = [];
  private activateTime = 0;

  constructor(spline: TrackSpline, parentGroup: THREE.Group, oceanOrLavaMesh: THREE.Mesh | null = null) {
    this.spline = spline;
    this.meta = MUTATION_META[spline.config.id];
    this.oceanOrLavaMesh = oceanOrLavaMesh;
    this.oceanBaseY = oceanOrLavaMesh ? oceanOrLavaMesh.position.y : 0;
    this.group.visible = false;
    parentGroup.add(this.group);
  }

  private addGlowingBonusPad(t: number, lateralFrac: number, colorHex: number) {
    const f = this.spline.getFrameAtT(t);
    const pos = f.position.clone().addScaledVector(f.right, lateralFrac * f.halfWidth);
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 10.5),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(pos.x, pos.y + 0.24, pos.z);
    pad.rotation.z = -Math.atan2(f.tangent.x, f.tangent.z);
    const glow = makeGlowSprite(colorHex, 6.5, 0.55);
    glow.position.set(pos.x, pos.y + 1.0, pos.z);
    this.group.add(pad, glow);
    this.bonusBoostPads.push({ position: pos, radius: 5.4 });
  }

  public activate(nowTime = 0) {
    if (this.active) return;
    this.active = true;
    this.activateTime = nowTime;
    this.group.visible = true;

    const theme = this.spline.config.id;

    if (theme === 'mario_circuit') {
      // Stadium floodlight beams + 3 glowing golden grandstand shortcut boost pads!
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beamGeo = new THREE.ConeGeometry(8.5, 34, 12, 1, true);
      for (const t of [0.02, 0.14, 0.36, 0.62, 0.84, 0.94]) {
        const f = this.spline.getFrameAtT(t);
        const side = t < 0.5 ? 1 : -1;
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(
          f.position.x + f.right.x * side * (f.halfWidth + 10),
          f.position.y + 16,
          f.position.z + f.right.z * side * (f.halfWidth + 10),
        );
        beam.rotation.z = side * 0.45;
        this.group.add(beam);
      }
      for (const t of [0.16, 0.52, 0.82]) {
        this.addGlowingBonusPad(t, -0.35, 0xfacc15);
      }
    } else if (theme === 'koopa_beach') {
      // Sunken Wooden Pirate Shipwreck rising from the low-tide lagoon + 4 chain boost pads!
      const f = this.spline.getFrameAtT(0.49);
      const ship = new THREE.Group();
      ship.position.set(f.position.x - f.right.x * 22, f.position.y - 0.8, f.position.z - f.right.z * 22);
      ship.rotation.y = Math.atan2(f.tangent.x, f.tangent.z) + 0.35;
      ship.rotation.z = 0.22;
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      const sailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7, side: THREE.DoubleSide });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(9, 4.5, 22), woodMat);
      hull.position.y = 2.0;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 16, 8), woodMat);
      mast.position.set(0, 9.5, 0);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.5), sailMat);
      sail.position.set(0, 11.5, 0.4);
      ship.add(hull, mast, sail);
      this.group.add(ship);

      for (const t of [0.44, 0.48, 0.52, 0.56]) {
        this.addGlowingBonusPad(t, -0.42, 0x22d3ee);
      }
    } else if (theme === 'bowsers_castle') {
      // Arcing Molten Fireballs across the bridge + volcanic boost pads!
      const fbGeo = new THREE.SphereGeometry(1.7, 12, 10);
      const fbMat = new THREE.MeshBasicMaterial({ color: 0xff6b00 });
      for (let i = 0; i < 6; i++) {
        const wrap = new THREE.Group();
        const ball = new THREE.Mesh(fbGeo, fbMat);
        const glow = makeGlowSprite(0xf97316, 6.5, 0.85);
        wrap.add(ball, glow);
        const baseT = 0.14 + i * 0.14;
        const f = this.spline.getFrameAtT(baseT);
        wrap.position.copy(f.position);
        this.group.add(wrap);
        const hazard: MutationHazard = {
          position: wrap.position.clone(),
          radius: 2.8,
          label: 'SCORCHED BY LAVA FIREBALL!',
        };
        this.hazards.push(hazard);
        this.fireballs.push({
          mesh: wrap,
          baseT,
          phase: i * 1.15,
          speed: 1.55 + (i % 3) * 0.28,
          hazard,
        });
      }
      for (const t of [0.29, 0.64, 0.88]) {
        this.addGlowingBonusPad(t, 0, 0xf97316);
      }
    } else if (theme === 'rainbow_road') {
      // Cosmic Supernova Meteor Shower streaking overhead!
      const metGeo = new THREE.OctahedronGeometry(1.6, 0);
      const metMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Group();
        m.add(new THREE.Mesh(metGeo, metMat), makeGlowSprite(0xf472b6, 8.0, 0.85));
        const f = this.spline.getFrameAtT(i / 10);
        const origin = new THREE.Vector3(f.position.x + (i % 2 ? 70 : -70), f.position.y + 85, f.position.z - 50);
        const dir = new THREE.Vector3((i % 2 ? -1 : 1) * 0.65, -0.55, 0.52).normalize();
        m.position.copy(origin);
        this.group.add(m);
        this.meteors.push({ mesh: m, origin, dir, phase: i * 0.7, speed: 62 + (i % 3) * 14 });
      }
      for (const t of [0.18, 0.46, 0.78]) {
        this.addGlowingBonusPad(t, 0, 0xf0abfc);
      }
    } else if (theme === 'hoa_cul_de_sac') {
      // TRASH DAY: Massive patrolling 3D Garbage Truck + 3 giant inflatable yard dinosaurs!
      const truck = new THREE.Group();
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, metalness: 0.25 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
      const cab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 3.6), whiteMat);
      cab.position.set(0, 2.4, 3.6);
      const compactor = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.6, 8.8), greenMat);
      compactor.position.set(0, 2.9, -2.5);
      const beacon = makeGlowSprite(0xf59e0b, 3.8, 0.9);
      beacon.position.set(0, 5.4, 3.6);
      truck.add(cab, compactor, beacon);
      for (const wx of [-2.3, 2.3]) {
        for (const wz of [-4.6, -1.2, 3.6]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.7, 12), darkMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, 0.95, wz);
          truck.add(w);
        }
      }
      this.group.add(truck);
      const hazard: MutationHazard = {
        position: new THREE.Vector3(),
        radius: 4.1,
        label: 'BLOCKED BY TRASH DAY TRUCK!',
      };
      this.hazards.push(hazard);
      this.vehicles.push({ group: truck, t: 0.25, speedT: -0.042, lateralFrac: 0.22, hazard });

      // 3 Giant Inflatable Lawn Dinosaurs popping up in yards!
      const dinoColors = [0x22c55e, 0xa855f7, 0xf97316];
      const dinoTs = [0.14, 0.46, 0.78];
      dinoTs.forEach((dtVal, idx) => {
        const f = this.spline.getFrameAtT(dtVal);
        const side = idx % 2 === 0 ? 1 : -1;
        const dino = new THREE.Group();
        const dm = new THREE.MeshPhongMaterial({ color: dinoColors[idx], specular: 0xffffff, shininess: 110 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 12), dm);
        body.scale.set(0.85, 1.25, 1.1);
        body.position.y = 4.0;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 4.5, 10), dm);
        neck.position.set(0, 7.6, 1.4);
        neck.rotation.x = 0.28;
        const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, 3.4), dm);
        head.position.set(0, 9.8, 2.6);
        dino.add(body, neck, head);
        dino.position.set(
          f.position.x + f.right.x * side * (f.halfWidth + 13),
          f.position.y,
          f.position.z + f.right.z * side * (f.halfWidth + 13),
        );
        dino.lookAt(f.position.x, f.position.y + 4, f.position.z);
        this.group.add(dino);
        this.dinos.push(dino);
      });
    } else if (theme === 'mega_mart') {
      // CLEANUP ON AISLE 5: Giant Patrolling 3D Floor-Scrubber Zamboni + supercharged Free Samples!
      const scrubber = new THREE.Group();
      const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.3 });
      const blueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
      const brushMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.8, 6.2), yellowMat);
      body.position.y = 1.9;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.6, 14), blueMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(0, 3.1, -0.8);
      const brushL = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.55, 14), brushMat);
      brushL.position.set(-1.3, 0.3, 2.6);
      const brushR = brushL.clone();
      brushR.position.x = 1.3;
      const beacon = makeGlowSprite(0xef4444, 4.2, 0.92);
      beacon.position.set(0, 4.4, 0);
      scrubber.add(body, tank, brushL, brushR, beacon);
      this.group.add(scrubber);
      const hazard: MutationHazard = {
        position: new THREE.Vector3(),
        radius: 3.9,
        label: 'SWEPT BY FLOOR SCRUBBER!',
      };
      this.hazards.push(hazard);
      this.vehicles.push({ group: scrubber, t: 0.42, speedT: -0.048, lateralFrac: 0.0, hazard });

      for (const t of [0.31, 0.37, 0.52]) {
        this.addGlowingBonusPad(t, 0, 0x38bdf8);
      }
    } else if (theme === 'pickleball_club' || theme === 'dmv_driftway') {
      const isPb = theme === 'pickleball_club';
      const cart = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: isPb ? 0x06b6d4 : 0xf59e0b, roughness: 0.35, metalness: 0.25 });
      const topMat = new THREE.MeshStandardMaterial({ color: isPb ? 0xa3e635 : 0x1e293b, roughness: 0.4 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 5.6), bodyMat);
      body.position.y = 1.6;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 2.4, 12), topMat);
      top.position.set(0, 3.4, -0.4);
      const beacon = makeGlowSprite(isPb ? 0xa3e635 : 0xf97316, 4.0, 0.9);
      beacon.position.set(0, 4.9, 0);
      cart.add(body, top, beacon);
      this.group.add(cart);
      const hazard: MutationHazard = {
        position: new THREE.Vector3(),
        radius: 3.6,
        label: isPb ? 'ACE’D BY BALL LAUNCHER!' : 'FAILED DMV ROAD TEST!',
      };
      this.hazards.push(hazard);
      this.vehicles.push({ group: cart, t: 0.48, speedT: -0.052, lateralFrac: 0.0, hazard });
      for (const t of [0.22, 0.56, 0.82]) {
        this.addGlowingBonusPad(t, 0, isPb ? 0xa3e635 : 0xf59e0b);
      }
    }
  }

  public update(time: number, dt: number) {
    if (!this.active) return;

    const elapsed = Math.max(0, time - this.activateTime);
    const blend = Math.min(1, elapsed / 2.2);

    // Smoothly shift ocean (Low Tide) or lava (Full Eruption)
    if (this.oceanOrLavaMesh) {
      if (this.spline.config.id === 'koopa_beach') {
        this.oceanOrLavaMesh.position.y = THREE.MathUtils.lerp(this.oceanBaseY, this.oceanBaseY - 2.6, blend);
      } else if (this.spline.config.id === 'bowsers_castle') {
        this.oceanOrLavaMesh.position.y = THREE.MathUtils.lerp(this.oceanBaseY, this.oceanBaseY + 2.2, blend);
      }
    }

    // Patrol vehicles (Garbage Truck / Floor Scrubber)
    for (const v of this.vehicles) {
      v.t = ((v.t + v.speedT * dt) % 1 + 1) % 1;
      const f = this.spline.getFrameAtT(v.t);
      const lat = Math.sin(time * 0.9) * v.lateralFrac * f.halfWidth;
      v.group.position.copy(f.position).addScaledVector(f.right, lat);
      const dirSign = v.speedT >= 0 ? 1 : -1;
      v.group.rotation.y = Math.atan2(f.tangent.x * dirSign, f.tangent.z * dirSign);
      v.hazard.position.copy(v.group.position);
    }

    // Bowser's Castle arcing lava fireballs
    for (const fb of this.fireballs) {
      const f = this.spline.getFrameAtT(fb.baseT);
      const u = ((time * fb.speed + fb.phase) % 3.2) / 3.2; // 0..1 arc
      const lat = (u * 2 - 1) * (f.halfWidth + 6);
      const arcY = Math.sin(u * Math.PI) * 16 - 2;
      fb.mesh.position.copy(f.position).addScaledVector(f.right, lat);
      fb.mesh.position.y += arcY;
      fb.mesh.rotation.y += dt * 8;
      fb.hazard.position.copy(fb.mesh.position);
    }

    // Rainbow Road Supernova meteors
    for (const met of this.meteors) {
      const dist = ((time * met.speed + met.phase * 40) % 240);
      met.mesh.position.copy(met.origin).addScaledVector(met.dir, dist);
      met.mesh.rotation.x += dt * 5;
      met.mesh.rotation.y += dt * 4;
    }

    // HOA Inflatable Dinosaurs bouncing in the breeze!
    for (let i = 0; i < this.dinos.length; i++) {
      const d = this.dinos[i];
      const wobble = 1 + Math.sin(time * 3.8 + i * 1.4) * 0.08;
      d.scale.set(1 / Math.sqrt(wobble), wobble, 1 / Math.sqrt(wobble));
    }
  }

  public getVehiclePositions(): THREE.Vector3[] {
    if (!this.active) return [];
    return this.vehicles.map((v) => v.group.position);
  }

  public fillVehiclePositions(out: THREE.Vector3[]): void {
    out.length = 0;
    if (!this.active) return;
    for (let i = 0; i < this.vehicles.length; i++) {
      out.push(this.vehicles[i].group.position);
    }
  }
}
