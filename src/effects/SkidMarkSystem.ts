import * as THREE from 'three';

export class SkidMarkSystem {
  private readonly maxMarks = 280;
  private readonly mesh: THREE.InstancedMesh;
  private cursor = 0;
  private usedCount = 0;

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
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();
    scene.add(this.mesh);
  }

  public stampPair(pos: THREE.Vector3, heading: number, groundY: number) {
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = fwdZ;
    const rightZ = -fwdX;
    const y = groundY + 0.13;
    const arr = this.mesh.instanceMatrix.array as Float32Array;

    for (let s = -1; s <= 1; s += 2) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxMarks;
      if (this.usedCount < this.maxMarks) this.usedCount++;
      const o = idx * 16;
      arr[o] = fwdZ;
      arr[o + 1] = 0;
      arr[o + 2] = -fwdX;
      arr[o + 3] = 0;
      arr[o + 4] = 0;
      arr[o + 5] = 1;
      arr[o + 6] = 0;
      arr[o + 7] = 0;
      arr[o + 8] = fwdX;
      arr[o + 9] = 0;
      arr[o + 10] = fwdZ;
      arr[o + 11] = 0;
      arr[o + 12] = pos.x - fwdX * 1.05 + rightX * s * 1.15;
      arr[o + 13] = y;
      arr[o + 14] = pos.z - fwdZ * 1.05 + rightZ * s * 1.15;
      arr[o + 15] = 1;
    }
    this.mesh.count = this.usedCount;
    this.mesh.visible = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
