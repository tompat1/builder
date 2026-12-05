import * as THREE from 'three';

const TEXTURE_SLOTS = [
  'map',
  'bumpMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'alphaMap',
  'aoMap',
  'emissiveMap'
] as const;

/**
 * Remove and dispose all children of a Three.js group, freeing GPU geometries,
 * materials, and uncached textures while preserving shared cached textures.
 */
export function disposeGroupChildren(group: THREE.Group): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  group.traverse((obj) => {
    if (obj === group) return;
    if (
      obj instanceof THREE.Mesh
      || obj instanceof THREE.Line
      || obj instanceof THREE.LineSegments
      || obj instanceof THREE.Points
    ) {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        const rec = mat as unknown as Record<string, unknown>;
        for (const slot of TEXTURE_SLOTS) {
          const tex = rec[slot];
          if (tex instanceof THREE.Texture && !tex.userData?.cachedTexture) {
            textures.add(tex);
          }
        }
      }
    }
  });

  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
}
