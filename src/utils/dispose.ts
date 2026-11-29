import * as THREE from 'three';

type SharedResource = THREE.BufferGeometry | THREE.Texture | THREE.Material;

/**
 * Tags a module-level cached geometry, texture, or material as shared so
 * `disposeObjectTree` will never dispose it when an individual entity is destroyed.
 */
export function markShared<T extends SharedResource>(resource: T): T {
  resource.userData.shared = true;
  return resource;
}

const TEXTURE_SLOTS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'emissiveMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
] as const;

/**
 * Safely disposes all non-shared geometries, materials, and owned textures
 * inside a Three.js Object3D subtree. Skips `envMap` (owned by the scene/studio)
 * and any resource marked with `markShared()`.
 */
export function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh | THREE.Line | THREE.Points | THREE.Sprite;
    if ('geometry' in mesh && mesh.geometry instanceof THREE.BufferGeometry) {
      if (!mesh.geometry.userData?.shared) {
        geometries.add(mesh.geometry);
      }
    }
    if ('material' in mesh && mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m || m.userData?.shared) continue;
        materials.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const slot of TEXTURE_SLOTS) {
          const tex = rec[slot];
          if (tex instanceof THREE.Texture && !tex.userData?.shared) {
            textures.add(tex);
          }
        }
      }
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}
