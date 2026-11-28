import * as THREE from 'three';

export class SkidMarkSystem {
  private readonly maxMarks = 280;
  private readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private cursor = 0;

  constructor(scene: THREE.Scene, isNeon = false) {
    const geo = new THREE.PlaneGeometry(0.55, 1.35);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: isNeon ? 0x38bdf8 : 0x0f172a,
      transparent: true,
      opacity: isNeon ? 0.55 : 0.34,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxMarks);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < this.maxMarks; i++) {
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    scene.add(this.mesh);
  }

  public stampPair(pos: THREE.Vector3, heading: number, groundY: number) {
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = fwdZ;
    const rightZ = -fwdX;

    for (const side of [-1, 1]) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxMarks;
      this.dummy.position.set(
        pos.x - fwdX * 1.05 + rightX * side * 1.15,
        groundY + 0.13,
        pos.z - fwdZ * 1.05 + rightZ * side * 1.15,
      );
      this.dummy.rotation.set(0, heading, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(idx, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
