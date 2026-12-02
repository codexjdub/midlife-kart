import * as THREE from 'three';

interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  gravityScale: number;
  color: THREE.Color;
}

export class ParticleSystem {
  private readonly maxParticles = 320;
  private readonly particles: Particle[] = [];
  private readonly mesh: THREE.InstancedMesh;
  private readonly burstVelTmp = new THREE.Vector3();
  private activeCount = 0;
  private replaceCursor = 0;
  private colorsDirty = false;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.DodecahedronGeometry(0.32, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();

    const defaultColor = new THREE.Color(0xffffff);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        gravityScale: 1,
        color: new THREE.Color(0xffffff),
      });
      this.mesh.setColorAt(i, defaultColor);
    }
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }

    scene.add(this.mesh);
  }

  public emit(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    size = 1,
    life = 0.45,
    gravityScale = 1.0,
  ) {
    let idx: number;
    if (this.activeCount < this.maxParticles) {
      idx = this.activeCount++;
    } else {
      idx = this.replaceCursor;
      this.replaceCursor = (this.replaceCursor + 1) % this.maxParticles;
    }
    const p = this.particles[idx];
    p.position.copy(pos);
    p.velocity.copy(vel);
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.gravityScale = gravityScale;
    p.color.setHex(colorHex);
    this.mesh.setColorAt(idx, p.color);
    this.colorsDirty = true;
    this.mesh.visible = true;
  }

  public burst(pos: THREE.Vector3, colorHex: number, count = 16, speed = 14, size = 1.4) {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.7;
      const s = speed * (0.4 + Math.random() * 0.7);
      this.burstVelTmp.set(
        Math.sin(phi) * Math.cos(theta) * s,
        Math.cos(phi) * s + 4,
        Math.sin(phi) * Math.sin(theta) * s,
      );
      this.emit(
        pos,
        this.burstVelTmp,
        colorHex,
        size * (0.6 + Math.random() * 0.6),
        0.4 + Math.random() * 0.35,
        1.0,
      );
    }
  }

  public update(dt: number) {
    if (this.activeCount <= 0) {
      if (this.mesh.visible) {
        this.mesh.count = 0;
        this.mesh.visible = false;
      }
      return;
    }

    const matArr = this.mesh.instanceMatrix.array as Float32Array;
    let i = 0;
    while (i < this.activeCount) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        const lastIdx = --this.activeCount;
        if (i !== lastIdx) {
          const last = this.particles[lastIdx];
          this.particles[i] = last;
          this.particles[lastIdx] = p;
          this.mesh.setColorAt(i, last.color);
          this.colorsDirty = true;
        }
        continue;
      }

      p.velocity.y -= 18 * p.gravityScale * dt;
      p.position.x += p.velocity.x * dt;
      p.position.y += p.velocity.y * dt;
      p.position.z += p.velocity.z * dt;

      const s = p.size * (p.life / p.maxLife);
      const ax = p.life * 6;
      const ay = p.life * 8;
      const cx = Math.cos(ax);
      const sx = Math.sin(ax);
      const cy = Math.cos(ay);
      const sy = Math.sin(ay);

      const o = i * 16;
      matArr[o] = cy * s;
      matArr[o + 1] = sx * sy * s;
      matArr[o + 2] = -cx * sy * s;
      matArr[o + 3] = 0;
      matArr[o + 4] = 0;
      matArr[o + 5] = cx * s;
      matArr[o + 6] = sx * s;
      matArr[o + 7] = 0;
      matArr[o + 8] = sy * s;
      matArr[o + 9] = -sx * cy * s;
      matArr[o + 10] = cx * cy * s;
      matArr[o + 11] = 0;
      matArr[o + 12] = p.position.x;
      matArr[o + 13] = p.position.y;
      matArr[o + 14] = p.position.z;
      matArr[o + 15] = 1;
      i++;
    }

    this.mesh.count = this.activeCount;
    this.mesh.visible = this.activeCount > 0;
    if (this.activeCount > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.colorsDirty && this.mesh.instanceColor) {
        this.mesh.instanceColor.needsUpdate = true;
        this.colorsDirty = false;
      }
    }
  }

  public dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
