import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { disposeGroupChildren } from '../src/three-engine/disposeGroup.ts';
import {
  batchBoxMeshesInGroup,
  worldBoundsForTarget
} from '../src/three-engine/instancedBatch.ts';

test('disposeGroupChildren frees geometries, materials, and uncached textures while keeping cached textures', () => {
  const group = new THREE.Group();
  let geoDisposed = 0;
  let matDisposed = 0;
  let cachedTexDisposed = 0;
  let uncachedTexDisposed = 0;

  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.dispose = () => { geoDisposed += 1; };

  const cachedTex = new THREE.Texture();
  cachedTex.userData = { cachedTexture: true };
  cachedTex.dispose = () => { cachedTexDisposed += 1; };

  const uncachedTex = new THREE.Texture();
  uncachedTex.dispose = () => { uncachedTexDisposed += 1; };

  const mat = new THREE.MeshStandardMaterial({ map: cachedTex, bumpMap: uncachedTex });
  mat.dispose = () => { matDisposed += 1; };

  const mesh = new THREE.Mesh(geo, mat);
  const nested = new THREE.Group();
  nested.add(mesh);
  group.add(nested);

  disposeGroupChildren(group);

  assert.equal(group.children.length, 0);
  assert.equal(geoDisposed, 1);
  assert.equal(matDisposed, 1);
  assert.equal(cachedTexDisposed, 0);
  assert.equal(uncachedTexDisposed, 1);
});

test('HouseScene wires Phase 1 performance optimizations (GPU disposal, render-on-demand, coalesced rebuilds, throttled raycasting)', () => {
  const sceneSrc = readFileSync(new URL('../src/three-engine/HouseScene.ts', import.meta.url), 'utf8');
  const matSrc = readFileSync(new URL('../src/three-engine/materials.ts', import.meta.url), 'utf8');

  // Texture caching in materials.ts
  assert.match(matSrc, /const MAX_CACHED_TEXTURES = 32/);
  assert.match(matSrc, /cachedTexture: true/);
  assert.match(matSrc, /export \{ disposeGroupChildren \}/);

  // GPU disposal in rebuildScene & destroy
  assert.match(sceneSrc, /disposeGroupChildren\(this\.wallsGroup\)/);
  assert.match(sceneSrc, /disposeGroupChildren\(this\.framingGroup\)/);
  assert.match(sceneSrc, /disposeGroupChildren\(this\.roofGroup\)/);

  // Render-on-demand gate + coalesced rebuilds + throttled pointermove + cached framing candidates + instanced batching + modular extraction
  assert.match(sceneSrc, /if \(!controlsMoved && !animating && !activeInteraction && !this\.needsRender\)/);
  assert.match(sceneSrc, /this\.flushPendingRebuild\(\)/);
  assert.match(sceneSrc, /this\.pendingPointerMove = e/);
  assert.match(sceneSrc, /if \(!this\.framingPickCandidates\)/);
  assert.match(sceneSrc, /batchBoxMeshesInGroup\(this\.framingGroup\)/);
  assert.match(sceneSrc, /batchBoxMeshesInGroup\(this\.trussesGroup\)/);
  assert.match(sceneSrc, /batchBoxMeshesInGroup\(this\.wallsGroup\)/);
  assert.match(sceneSrc, /buildDimensionLinesMesh\(/);
});

test('batchBoxMeshesInGroup collapses repeated untextured box meshes into InstancedMesh while skipping textured or slot meshes', () => {
  const group = new THREE.Group();
  const studMat = new THREE.MeshStandardMaterial({ color: 0xeedec5 });
  const texturedMat = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });

  // 4 framing studs sharing material + step metadata → should collapse to 1 InstancedMesh
  for (let i = 0; i < 4; i += 1) {
    const stud = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.4, 0.145), studMat);
    stud.position.set(i * 0.6, 1.2, 0);
    stud.userData = { framingStep: 2, framingNameSv: 'Väggregel', dimension: '45×145 mm' };
    group.add(stud);
  }

  // 2 textured cladding meshes → must NOT be batched
  for (let i = 0; i < 2; i += 1) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.4, 0.022), texturedMat);
    plank.position.set(i, 1.2, 1);
    group.add(plank);
  }

  // 2 interactive slot panels → must NOT be batched
  for (let i = 0; i < 2; i += 1) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.05), studMat);
    slot.position.set(i * 1.2, 1.05, 2);
    slot.userData = { slotId: `front-${i}` };
    group.add(slot);
  }

  const stats = batchBoxMeshesInGroup(group);
  assert.equal(stats.originalMeshes, 4);
  assert.equal(stats.instancedMeshes, 1);
  assert.equal(stats.drawCallsSaved, 3);

  const instanced = group.children.find((c) => c instanceof THREE.InstancedMesh);
  assert.ok(instanced);
  assert.equal(instanced.count, 4);
  assert.equal(instanced.userData.framingStep, 2);
  assert.equal(instanced.userData.framingNameSv, 'Väggregel');

  // Verify worldBoundsForTarget returns exact single-instance bounds for instance 2 (x = 1.2)
  const bounds = worldBoundsForTarget(instanced, 2);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  bounds.getCenter(center);
  bounds.getSize(size);
  assert.ok(Math.abs(center.x - 1.2) < 1e-4);
  assert.ok(Math.abs(size.y - 2.4) < 1e-4);
  assert.ok(Math.abs(size.x - 0.045) < 1e-4);

  // Textured meshes + slot meshes remain intact (4 untouched + 1 instanced = 5 children)
  assert.equal(group.children.length, 5);
});
