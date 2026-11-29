import * as THREE from 'three';

interface Particle {
  active: boolean;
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
  private readonly dummy = new THREE.Object3D();
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.DodecahedronGeometry(0.32, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        position: new THREE.Vector3(0, -999, 0),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        gravityScale: 1,
        color: new THREE.Color(0xffffff),
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    }

    scene.add(this.mesh);
  }

  private readonly burstVelTmp = new THREE.Vector3();
  private activeCount = 0;

  public emit(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    size = 1,
    life = 0.45,
    gravityScale = 1.0,
  ) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxParticles;
    if (!p.active) this.activeCount++;
    p.active = true;
    p.position.copy(pos);
    p.velocity.copy(vel);
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.gravityScale = gravityScale;
    p.color.setHex(colorHex);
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
    if (this.activeCount <= 0) return;
    let anyUpdated = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.activeCount = Math.max(0, this.activeCount - 1);
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.velocity.y -= 18 * p.gravityScale * dt;
      p.position.addScaledVector(p.velocity, dt);
      const frac = p.life / p.maxLife;
      this.dummy.position.copy(p.position);
      this.dummy.scale.setScalar(p.size * frac);
      this.dummy.rotation.set(p.life * 6, p.life * 8, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, p.color);
    }
    if (anyUpdated) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
