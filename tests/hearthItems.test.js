import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  acceptHearthItems,
  buildHearthItemModel,
  hearthFootprint,
  rotatedHearthFootprint
} from '../src/three-engine/hearthItems.ts';

test('saved chimney and wood burner items keep valid placement and bounded footprint', () => {
  const items = acceptHearthItems([
    { id: 'stack', type: 'chimney_stack', x: -0.5, z: 0.3, yaw: 0, widthM: 4, depthM: 0.2 },
    { id: 'burner', type: 'wood_burner', x: 0.4, z: 0.3, yaw: Math.PI / 2 },
    { id: 'stack', type: 'chimney_stack', x: 2, z: 2 },
    { id: 'invalid', type: 'wood_burner', x: Infinity, z: 0 }
  ]);
  assert.equal(items.length, 2);
  assert.deepEqual(hearthFootprint(items[0]), { widthM: 1.2, depthM: 0.4 });
  assert.deepEqual(hearthFootprint(items[1]), { widthM: 0.62, depthM: 0.62 });
  assert.ok(Math.abs(rotatedHearthFootprint({ ...items[0], yaw: Math.PI / 2 }).widthM - 0.4) < 1e-9);
});

test('chimney stack reaches above the roof and the burner has a selectable model', () => {
  const stack = buildHearthItemModel({ id: 'stack', type: 'chimney_stack', x: 0, z: 0, yaw: 0, widthM: 0.65, depthM: 0.65 }, 5);
  const burner = buildHearthItemModel({ id: 'burner', type: 'wood_burner', x: 0, z: 0, yaw: 0 }, 5);
  assert.equal(stack.userData.interiorItemId, 'stack');
  assert.equal(burner.userData.interiorItemId, 'burner');
  assert.ok(new THREE.Box3().setFromObject(stack).max.y > 5.5);
  assert.ok(new THREE.Box3().setFromObject(burner).max.y > 2);
});
