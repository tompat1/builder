import * as THREE from 'three';

function hasTextureMap(mat: THREE.Material): boolean {
  const rec = mat as unknown as Record<string, unknown>;
  return Boolean(
    rec.map
    || rec.bumpMap
    || rec.normalMap
    || rec.roughnessMap
    || rec.metalnessMap
    || rec.alphaMap
  );
}

function batchKeyForMesh(mesh: THREE.Mesh, material: THREE.Material): string {
  const ud = mesh.userData ?? {};
  return [
    material.id,
    mesh.castShadow ? 1 : 0,
    mesh.receiveShadow ? 1 : 0,
    mesh.layers.mask,
    ud.framingStep ?? '',
    ud.framingNameSv ?? '',
    ud.framingNameEn ?? '',
    ud.dimension ?? '',
    ud.concrete ? 1 : 0,
    ud.outsideAddition ? 1 : 0,
    ud.keepInInterior ? 1 : 0,
    ud.skipNote ? 1 : 0
  ].join('|');
}

export interface BatchStats {
  originalMeshes: number;
  instancedMeshes: number;
  drawCallsSaved: number;
}

/**
 * Recursively collapses repeated untextured BoxGeometry meshes inside each Group
 * into shared THREE.InstancedMesh draw calls while preserving transforms, shadows,
 * lighting layers, and framing/walkthrough userData metadata.
 */
export function batchBoxMeshesInGroup(root: THREE.Group): BatchStats {
  const stats: BatchStats = {
    originalMeshes: 0,
    instancedMeshes: 0,
    drawCallsSaved: 0
  };

  const groups: THREE.Group[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Group) {
      groups.push(obj);
    }
  });

  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

  for (const group of groups) {
    const buckets = new Map<string, { material: THREE.Material; meshes: THREE.Mesh[] }>();

    for (const child of group.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      if (child instanceof THREE.InstancedMesh) continue;
      if (child.children.length > 0) continue;
      if (child.userData?.slotId || child.userData?.fixtureId || child.userData?.roomId) continue;
      if (!(child.geometry instanceof THREE.BoxGeometry)) continue;
      if (Array.isArray(child.material)) continue;
      const mat = child.material;
      if (!mat || hasTextureMap(mat)) continue;

      const key = batchKeyForMesh(child, mat);
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { material: mat, meshes: [] };
        buckets.set(key, bucket);
      }
      bucket.meshes.push(child);
    }

    for (const { material, meshes } of buckets.values()) {
      if (meshes.length < 2) continue;

      const unitGeo = new THREE.BoxGeometry(1, 1, 1);
      const instanced = new THREE.InstancedMesh(unitGeo, material, meshes.length);
      const template = meshes[0];
      instanced.castShadow = template.castShadow;
      instanced.receiveShadow = template.receiveShadow;
      instanced.layers.mask = template.layers.mask;
      instanced.userData = { ...(template.userData ?? {}), instancedBatch: true };

      const geometriesToDispose = new Set<THREE.BufferGeometry>();

      for (let i = 0; i < meshes.length; i += 1) {
        const mesh = meshes[i];
        const geo = mesh.geometry as THREE.BoxGeometry;
        const p = geo.parameters;
        pos.copy(mesh.position);
        quat.copy(mesh.quaternion);
        scale.set(
          mesh.scale.x * (p?.width ?? 1),
          mesh.scale.y * (p?.height ?? 1),
          mesh.scale.z * (p?.depth ?? 1)
        );
        matrix.compose(pos, quat, scale);
        instanced.setMatrixAt(i, matrix);
        geometriesToDispose.add(geo);
        group.remove(mesh);
      }

      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingBox();
      instanced.computeBoundingSphere();
      group.add(instanced);

      geometriesToDispose.forEach((g) => g.dispose());

      stats.originalMeshes += meshes.length;
      stats.instancedMeshes += 1;
      stats.drawCallsSaved += meshes.length - 1;
    }
  }

  return stats;
}

/**
 * Compute world-space Box3 for either a standard Object3D or a single instance
 * inside an InstancedMesh.
 */
export function worldBoundsForTarget(
  target: THREE.Object3D,
  instanceId?: number
): THREE.Box3 {
  if (target instanceof THREE.InstancedMesh && typeof instanceId === 'number') {
    const instanceMatrix = new THREE.Matrix4();
    const worldMatrix = new THREE.Matrix4();
    target.getMatrixAt(instanceId, instanceMatrix);
    target.updateMatrixWorld(true);
    worldMatrix.multiplyMatrices(target.matrixWorld, instanceMatrix);
    const localBox = new THREE.Box3(
      new THREE.Vector3(-0.5, -0.5, -0.5),
      new THREE.Vector3(0.5, 0.5, 0.5)
    );
    return localBox.applyMatrix4(worldMatrix);
  }
  return new THREE.Box3().setFromObject(target);
}
