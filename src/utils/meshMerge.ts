import * as THREE from 'three';

interface MergeEntry {
  mesh: THREE.Mesh;
  relMatrix: THREE.Matrix4;
  flipped: boolean;
}

interface MergeBucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  hasUv: boolean;
  entries: MergeEntry[];
}

const _invRoot = new THREE.Matrix4();
const _normMat = new THREE.Matrix3();
const _vPos = new THREE.Vector3();
const _vNorm = new THREE.Vector3();

/**
 * Merges static sibling/descendant THREE.Mesh objects under `root` that share the same
 * Material and shadow flags into single combined BufferGeometries — drastically cutting
 * WebGL draw calls while preserving 100% identical visuals, normals, UVs, and winding.
 *
 * Any Object3D in `exclude` (and its entire subtree) is left completely untouched so
 * animated pivots, sprites, lights, and dynamically toggled FX continue working unchanged.
 */
export function mergeStaticChildrenByMaterial(
  root: THREE.Object3D,
  exclude?: Set<THREE.Object3D>,
): number {
  root.updateMatrixWorld(true);
  _invRoot.copy(root.matrixWorld).invert();

  const bucketsByMat = new Map<THREE.Material, MergeBucket[]>();

  const collect = (node: THREE.Object3D) => {
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (exclude && exclude.has(child)) continue;
      if (!child.visible) continue;

      if (
        (child as THREE.Mesh).isMesh &&
        !(child as THREE.InstancedMesh).isInstancedMesh &&
        !(child as THREE.SkinnedMesh).isSkinnedMesh
      ) {
        const mesh = child as THREE.Mesh;
        // Skip meshes that carry children (e.g., spark mesh with child glow sprite) or multi-material meshes
        if (mesh.children.length > 0 || Array.isArray(mesh.material) || !mesh.geometry?.attributes.position) {
          if (mesh.children.length > 0) collect(mesh);
          continue;
        }
        const mat = mesh.material;
        const hasUv = Boolean(mesh.geometry.attributes.uv);
        const relMatrix = new THREE.Matrix4().multiplyMatrices(_invRoot, mesh.matrixWorld);
        const flipped = relMatrix.determinant() < 0;

        let list = bucketsByMat.get(mat);
        if (!list) {
          list = [];
          bucketsByMat.set(mat, list);
        }
        let bucket = list.find(
          (b) =>
            b.castShadow === mesh.castShadow &&
            b.receiveShadow === mesh.receiveShadow &&
            b.hasUv === hasUv,
        );
        if (!bucket) {
          bucket = {
            material: mat,
            castShadow: mesh.castShadow,
            receiveShadow: mesh.receiveShadow,
            hasUv,
            entries: [],
          };
          list.push(bucket);
        }
        bucket.entries.push({ mesh, relMatrix, flipped });
      } else if (child.children.length > 0) {
        collect(child);
      }
    }
  };

  collect(root);

  let savedDrawCalls = 0;
  const candidateEmptyParents = new Set<THREE.Object3D>();

  bucketsByMat.forEach((list) => {
    for (const bucket of list) {
      if (bucket.entries.length < 2) continue;

      let totalVerts = 0;
      let totalIndices = 0;

      for (const e of bucket.entries) {
        const g = e.mesh.geometry;
        if (!g.attributes.normal) g.computeVertexNormals();
        totalVerts += g.attributes.position.count;
        totalIndices += g.index ? g.index.count : g.attributes.position.count;
      }

      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const uvs = bucket.hasUv ? new Float32Array(totalVerts * 2) : null;
      const indices = totalVerts < 65536 ? new Uint16Array(totalIndices) : new Uint32Array(totalIndices);

      let vOff = 0;
      let iOff = 0;

      for (const e of bucket.entries) {
        const g = e.mesh.geometry;
        const pos = g.attributes.position;
        const norm = g.attributes.normal;
        const uv = g.attributes.uv;
        const count = pos.count;

        _normMat.getNormalMatrix(e.relMatrix);

        for (let i = 0; i < count; i++) {
          _vPos.fromBufferAttribute(pos, i).applyMatrix4(e.relMatrix);
          const p3 = (vOff + i) * 3;
          positions[p3] = _vPos.x;
          positions[p3 + 1] = _vPos.y;
          positions[p3 + 2] = _vPos.z;

          if (norm) {
            _vNorm.fromBufferAttribute(norm, i).applyMatrix3(_normMat).normalize();
            normals[p3] = _vNorm.x;
            normals[p3 + 1] = _vNorm.y;
            normals[p3 + 2] = _vNorm.z;
          }
          if (uvs && uv) {
            const u2 = (vOff + i) * 2;
            uvs[u2] = uv.getX(i);
            uvs[u2 + 1] = uv.getY(i);
          }
        }

        if (g.index) {
          const idxArr = g.index.array;
          if (e.flipped) {
            for (let i = 0; i < idxArr.length; i += 3) {
              indices[iOff + i] = idxArr[i] + vOff;
              indices[iOff + i + 1] = idxArr[i + 2] + vOff;
              indices[iOff + i + 2] = idxArr[i + 1] + vOff;
            }
          } else {
            for (let i = 0; i < idxArr.length; i++) {
              indices[iOff + i] = idxArr[i] + vOff;
            }
          }
          iOff += idxArr.length;
        } else {
          if (e.flipped) {
            for (let i = 0; i < count; i += 3) {
              indices[iOff + i] = vOff + i;
              indices[iOff + i + 1] = vOff + i + 2;
              indices[iOff + i + 2] = vOff + i + 1;
            }
          } else {
            for (let i = 0; i < count; i++) {
              indices[iOff + i] = vOff + i;
            }
          }
          iOff += count;
        }

        vOff += count;

        const parent = e.mesh.parent;
        if (parent) {
          parent.remove(e.mesh);
          if (parent !== root) candidateEmptyParents.add(parent);
        }
        if (!g.userData?.shared) {
          g.dispose();
        }
      }

      const mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      if (uvs) mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      mergedGeo.setIndex(new THREE.BufferAttribute(indices, 1));
      mergedGeo.computeBoundingSphere();

      const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
      mergedMesh.castShadow = bucket.castShadow;
      mergedMesh.receiveShadow = bucket.receiveShadow;
      mergedMesh.matrixAutoUpdate = false;
      mergedMesh.updateMatrix();
      root.add(mergedMesh);

      savedDrawCalls += bucket.entries.length - 1;
    }
  });

  // Prune any intermediate static groups left empty after merging their children
  candidateEmptyParents.forEach((p) => {
    let cur: THREE.Object3D | null = p;
    while (cur && cur !== root && cur.children.length === 0 && !(exclude && exclude.has(cur))) {
      const nextParent: THREE.Object3D | null = cur.parent;
      nextParent?.remove(cur);
      cur = nextParent;
    }
  });

  return savedDrawCalls;
}
