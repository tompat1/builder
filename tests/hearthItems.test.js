import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  acceptHearthItems,
  buildHearthFlues,
  buildHearthItemModel,
  chimneyShaftHeight,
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
  assert.equal(items[0].heightMode, 'full');
  assert.equal(items[0].flueExit, 'roof');
});

test('chimney stack reaches above the roof and the burner has a selectable model', () => {
  const stack = buildHearthItemModel({ id: 'stack', type: 'chimney_stack', x: 0, z: 0, yaw: 0, widthM: 0.65, depthM: 0.65 }, 5);
  const burner = buildHearthItemModel({ id: 'burner', type: 'wood_burner', x: 0, z: 0, yaw: 0 }, 5);
  assert.equal(stack.userData.interiorItemId, 'stack');
  assert.equal(burner.userData.interiorItemId, 'burner');
  assert.ok(new THREE.Box3().setFromObject(stack).max.y > 5.1);
  assert.ok(new THREE.Box3().setFromObject(burner).max.y > 1);
  assert.ok(burner.getObjectByName('wood_burner_flame'));
  assert.ok(burner.getObjectByName('wood_burner_flame_tip_0'));
  const fireLight = burner.getObjectByName('wood_burner_fire_light');
  assert.ok(fireLight instanceof THREE.PointLight);
  assert.ok(fireLight.intensity > 0);
  const brickCourses = stack.getObjectByName('chimney_brick_courses');
  assert.ok(brickCourses instanceof THREE.InstancedMesh);
  assert.ok(brickCourses.count > 0);
});

test('custom chimney height is bounded and its smoke pipe reaches the chosen exit', () => {
  const [stack] = acceptHearthItems([
    { id: 'stack', type: 'chimney_stack', x: 1.8, z: 0.2, heightMode: 'custom', customHeightM: 12, flueExit: 'wall' }
  ]);
  assert.equal(chimneyShaftHeight(stack, 5), 8);
  const wallFlues = buildHearthFlues([stack], 5, 5, 6);
  const outlet = wallFlues.getObjectByName('chimney_wall_exit_stack');
  assert.ok(outlet);
  assert.ok(new THREE.Box3().setFromObject(outlet).max.x > 2.5);
  const roofFlues = buildHearthFlues([{ ...stack, flueExit: 'roof' }], 5, 5, 6);
  assert.ok(new THREE.Box3().setFromObject(roofFlues).max.y > 8);
  const roofTerminal = roofFlues.getObjectByName('chimney_silver_roof_terminal_stack');
  assert.ok(roofTerminal);
  assert.ok(roofTerminal.getObjectByName('silver_pipe_sleeve'));
  assert.ok(roofTerminal.getObjectByName('silver_rain_cap'));
  assert.ok(Math.abs(
    new THREE.Box3().setFromObject(roofTerminal).max.y
      - new THREE.Box3().setFromObject(roofFlues.getObjectByName('chimney_roof_exit_stack')).max.y
  ) < 0.001);
  assert.equal(wallFlues.getObjectByName('chimney_silver_roof_terminal_stack'), undefined);
});

test('wood burner automatically gets a pipe to the nearest chimney', () => {
  const flues = buildHearthFlues([
    { id: 'near', type: 'chimney_stack', x: 0, z: 0, yaw: 0 },
    { id: 'far', type: 'chimney_stack', x: -2, z: 0, yaw: 0 },
    { id: 'fire', type: 'wood_burner', x: 0.8, z: 0, yaw: 0 }
  ], 5, 5, 5);
  const elbow = flues.getObjectByName('burner_elbow_fire');
  const connection = flues.getObjectByName('burner_to_chimney_fire');
  assert.ok(elbow);
  assert.ok(elbow.geometry instanceof THREE.TubeGeometry);
  const path = elbow.geometry.parameters.path;
  const start = path.getPoint(0);
  const middle = path.getPoint(0.5);
  const end = path.getPoint(1);
  assert.ok(start.y < middle.y && middle.y < end.y);
  assert.ok(middle.x < start.x && middle.x > end.x);
  assert.ok(connection);
  assert.ok(connection.position.x > 0 && connection.position.x < 0.8);
});

test('full-height roof outlet ends one metre above the roof peak including its silver cap', () => {
  const flues = buildHearthFlues([
    { id: 'stack', type: 'chimney_stack', x: 0, z: 0, yaw: 0, heightMode: 'full', flueExit: 'roof' }
  ], 5, 5, 5);
  const pipe = flues.getObjectByName('chimney_roof_exit_stack');
  const cap = flues.getObjectByName('chimney_silver_roof_terminal_stack');
  assert.ok(pipe && cap);
  assert.ok(Math.abs(new THREE.Box3().setFromObject(pipe).max.y - 6) < 0.001);
  assert.ok(Math.abs(new THREE.Box3().setFromObject(cap).max.y - 6) < 0.001);
});
