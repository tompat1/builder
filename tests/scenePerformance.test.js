import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { disposeGroupChildren } from '../src/three-engine/disposeGroup.ts';
import {
  batchBoxMeshesInGroup,
  worldBoundsForTarget
} from '../src/three-engine/instancedBatch.ts';
import {
  computeUnobstructedViewportCenter,
  computeViewportPanScalars
} from '../src/three-engine/viewportCenter.ts';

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
  assert.match(sceneSrc, /if \(!controlsMoved && !animating && !activeInteraction && !fireFlickerDue && !this\.needsRender && !cameraBelowGround\)/);
  assert.match(sceneSrc, /performance\.now\(\) - this\.lastFireFlickerAt >= 75/);
  assert.match(sceneSrc, /keepCameraAboveGround\(\)/);
  assert.match(sceneSrc, /this\.flushPendingRebuild\(\)/);
  assert.match(sceneSrc, /this\.pendingPointerMove = e/);
  assert.match(sceneSrc, /if \(!this\.framingPickCandidates\)/);
  assert.match(sceneSrc, /batchBoxMeshesInGroup\(this\.framingGroup\)/);
  assert.match(sceneSrc, /batchBoxMeshesInGroup\(this\.trussesGroup\)/);
  assert.match(sceneSrc, /batchBoxMeshesInGroup\(this\.wallsGroup\)/);
  assert.match(sceneSrc, /buildDimensionLinesMesh\(/);
  assert.match(sceneSrc, /light\.visible = intensity > 0\.005/);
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

test('computeUnobstructedViewportCenter centers house inside remaining 3D viewport beside desktop dashboard or above mobile sheet', () => {
  // Desktop: 1400×900 canvas, 72px header, 400px right dashboard at right edge
  const desktop = computeUnobstructedViewportCenter({
    canvas: { left: 0, top: 0, right: 1400, bottom: 900, width: 1400, height: 900 },
    panel: { left: 976, top: 96, right: 1376, bottom: 876, width: 400, height: 780 },
    header: { left: 0, top: 0, right: 1400, bottom: 72, width: 1400, height: 72 }
  });
  // Right inset = 1400 - 976 = 424 => safeW = 976 => centerX = 488
  assert.equal(desktop.centerX, 488);
  // Top inset = 72 => safeH = 828 => centerY = 72 + 414 = 486
  assert.equal(desktop.centerY, 486);
  assert.ok(desktop.ndcX < 0, 'Desktop right dashboard shifts target center left of raw canvas center');

  const scalars = computeViewportPanScalars({
    ndcX: desktop.ndcX,
    ndcY: desktop.ndcY,
    distance: 10,
    fovDeg: 45,
    aspect: 1400 / 900
  });
  assert.ok(scalars.rightShift > 0, 'Camera shifts right so the house moves left into unobstructed area');

  // Mobile: 390×844 canvas, 64px header, 320px bottom sheet
  const mobile = computeUnobstructedViewportCenter({
    canvas: { left: 0, top: 0, right: 390, bottom: 844, width: 390, height: 844 },
    panel: { left: 0, top: 524, right: 390, bottom: 844, width: 390, height: 320 },
    header: { left: 0, top: 0, right: 390, bottom: 64, width: 390, height: 64 }
  });
  assert.equal(mobile.centerX, 195);
  assert.equal(mobile.centerY, 64 + (844 - 64 - 320) / 2);
  assert.ok(mobile.ndcY > 0, 'Mobile bottom sheet shifts target center upward into unobstructed sky area');
});
