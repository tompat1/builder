import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { disposeGroupChildren } from '../src/three-engine/disposeGroup.ts';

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

  // Render-on-demand gate + coalesced rebuilds + throttled pointermove + cached framing candidates
  assert.match(sceneSrc, /if \(!controlsMoved && !animating && !activeInteraction && !this\.needsRender\)/);
  assert.match(sceneSrc, /this\.flushPendingRebuild\(\)/);
  assert.match(sceneSrc, /this\.pendingPointerMove = e/);
  assert.match(sceneSrc, /if \(!this\.framingPickCandidates\)/);
});
