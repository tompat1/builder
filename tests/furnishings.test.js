import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { centerFurnitureBoundsAtX, findWallFurniture, furnitureOverlap } from '../src/three-engine/furnishingLayout.ts';
import { bedModel, kitchenModel, modernArmchairModel, saunaGlassDoorModel, towelHeaterModel, toiletModel, underStairStorageModel } from '../src/three-engine/interiorFurnishings.ts';
import { acceptPlacedInteriorFurniture } from '../src/three-engine/placedInteriorFurniture.ts';

test('modern armchair keeps a compact footprint and dark upholstery with a steel frame', () => {
  const chair = modernArmchairModel();
  const size = new THREE.Box3().setFromObject(chair).getSize(new THREE.Vector3());
  assert.ok(size.x > 0.7 && size.x < 0.85);
  assert.ok(size.y > 0.9 && size.y < 1.2);
  assert.ok(size.z > 0.7 && size.z < 0.9);
  assert.ok(chair.children.length >= 2);
  assert.deepEqual(acceptPlacedInteriorFurniture([
    { id: 'chair-1', type: 'modern_armchair', x: 0.4, z: -0.2, yaw: 0 },
    { id: 'chair-1', type: 'modern_armchair', x: 1, z: 1 },
    { id: 'invalid', type: 'other', x: 0, z: 0 }
  ]), [{ id: 'chair-1', type: 'modern_armchair', x: 0.4, z: -0.2, yaw: 0 }]);
});
import { stuganV4PlacedRooms } from '../src/store/stuganV4.ts';

test('furniture placement searches past the doorway and keeps a working aisle', () => {
  const floor = { minX: -2, maxX: 2, minZ: -1.5, maxZ: 1.5 };
  const door = { minX: -0.5, maxX: 0.5, minZ: -1.5, maxZ: -0.5 };
  const placement = findWallFurniture(floor, [door], 1.3, 0.6, 0.7, ['back']);
  assert.ok(placement);
  assert.equal(placement.wall, 'back');
  assert.equal(furnitureOverlap(placement.footprint, door), false);
  assert.ok(placement.footprint.minX >= floor.minX && placement.footprint.maxX <= floor.maxX);
  assert.equal(findWallFurniture(floor, [door], 2.5, 0.6, 0.7, ['back']), null);
});

test('Stugan kitchen run aligns with the master-room wall instead of extending toward the bathroom', () => {
  const rooms = stuganV4PlacedRooms();
  const kitchenRoom = rooms.kitchen_1;
  const bathroom = rooms.bathroom_1;
  const masterRoom = rooms.bedroom_1;
  const inset = 0.125;
  const bounds = {
    minX: -kitchenRoom.w / 2 + inset,
    maxX: kitchenRoom.w / 2 - inset,
    minZ: -kitchenRoom.d / 2 + inset,
    maxZ: kitchenRoom.d / 2 - inset
  };
  const alignedBounds = centerFurnitureBoundsAtX(bounds, masterRoom.x - kitchenRoom.x);
  const placement = findWallFurniture(alignedBounds, [], masterRoom.w, 0.62, 0.06, ['back']);

  assert.ok(placement);
  assert.equal(kitchenRoom.x + placement.footprint.minX, masterRoom.x - masterRoom.w / 2);
  assert.equal(kitchenRoom.x + placement.footprint.maxX, masterRoom.x + masterRoom.w / 2);
  assert.ok(kitchenRoom.x + placement.footprint.minX > bathroom.x + bathroom.w / 2);
});

test('an open loft bed respects the stair opening and rotates to fit a side wall', () => {
  const deck = { minX: 0, maxX: 2.5, minZ: 0, maxZ: 1.45 };
  const stair = { minX: 0, maxX: 2.5, minZ: 0, maxZ: 0.34 };
  const placement = findWallFurniture(deck, [stair], 1, 1.8, 0.2, ['back', 'left']);
  assert.ok(placement);
  assert.equal(placement.wall, 'left');
  assert.equal(placement.yaw, Math.PI / 2);
  assert.equal(furnitureOverlap(placement.footprint, stair), false);
  assert.equal(findWallFurniture(deck, [stair], 1.2, 1.8, 0.2, ['left']), null);
});

test('the kitchen sink and toilet have a recessed bowl and the loft bed fits under low headroom', () => {
  const hitY = (group, x, z) => {
    group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 2.6, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(group, true)[0]?.point.y;
  };
  const kitchen = kitchenModel(2.7, 0.59, 2.18, false);
  const sinkX = -2.7 / 2 + 1.5 * (2.7 - 0.59) / 4;
  assert.ok(hitY(kitchen, sinkX, 0.06) < 0.85);
  assert.ok(hitY(kitchen, sinkX, 0.27) > 0.9);
  const toilet = toiletModel();
  assert.ok(hitY(toilet, 0, 0.09) < 0.3);
  assert.ok(hitY(toilet, 0.18, 0.09) > 0.39);
  const bed = new THREE.Box3().setFromObject(bedModel(1, 1.92, 0.6, true));
  assert.ok(bed.min.y >= -1e-6 && bed.max.y <= 0.6);
});

test('bathroom towel heater and sauna door are compact wall-mounted fixtures', () => {
  const heater = new THREE.Box3().setFromObject(towelHeaterModel());
  const heaterSize = heater.getSize(new THREE.Vector3());
  assert.ok(heaterSize.x <= 0.59 && heaterSize.x >= 0.57);
  assert.ok(heater.min.y >= 0.27 && heater.min.y <= 0.3);
  assert.ok(heaterSize.y >= 1.15 && heaterSize.y <= 1.2);
  assert.ok(heaterSize.z < 0.11);

  const doorModel = saunaGlassDoorModel();
  const door = new THREE.Box3().setFromObject(doorModel);
  const doorSize = door.getSize(new THREE.Vector3());
  assert.ok(Math.abs(doorSize.x - 0.74) < 0.01);
  assert.ok(Math.abs(doorSize.y - 2) < 0.01);
  assert.ok(doorSize.z < 0.1);
  const hasGlass = doorModel.children.some((child) => {
    const material = child.material;
    return Array.isArray(material) ? material.some((item) => item.transparent) : material.transparent;
  });
  assert.equal(hasGlass, true);
});

test('underStairStorageModel fills from the low stair steps flush through the tail extension to the adjacent wall', () => {
  const base = underStairStorageModel(2.4, 2.5, 0.85, 1, 0, 2.35);
  const extended = underStairStorageModel(2.4, 2.5, 0.85, 1, 1.1, 2.35);
  const baseBox = new THREE.Box3().setFromObject(base);
  const extBox = new THREE.Box3().setFromObject(extended);

  assert.ok(baseBox.min.y >= -1e-6, 'Sits flush on the interior floor');
  assert.ok(extBox.max.x > baseBox.max.x + 0.95, 'Extends full-height cabinets flush toward the bathroom wall');
  assert.ok(extBox.max.y <= 1.85 && extBox.max.y >= 1.4, 'Tall extension is lowered by 1/3 to leave overhead clearance for the stove flue');
  const woodLogs = base.getObjectByName('under_stair_wood_logs');
  assert.ok(woodLogs instanceof THREE.InstancedMesh);
  assert.ok(woodLogs.count >= 30, 'Logs fill the available depth and height of the firewood bay');
  const woodBounds = new THREE.Box3().setFromObject(woodLogs);
  const compartmentTop = 0.07 + 0.28 + 0.012;
  assert.ok(compartmentTop - woodBounds.max.y < 0.08, 'Logs reach close to the firewood compartment top');
});

test('living room furniture prefers solid outer side walls and supports movable overrides in interior mode', async () => {
  const { readFileSync } = await import('node:fs');
  const sceneSrc = readFileSync(new URL('../src/three-engine/HouseScene.ts', import.meta.url), 'utf8');
  const canvasSrc = readFileSync(new URL('../src/components/HouseCanvas.vue', import.meta.url), 'utf8');

  assert.match(sceneSrc, /findWallFurniture\(floorBounds, obstacles, 2\.75, 1\.95, 0\.35, \['right', 'left'\]\)/);
  assert.match(sceneSrc, /'living_sofa'/);
  assert.match(sceneSrc, /'living_table'/);
  assert.match(sceneSrc, /'living_chair'/);
  assert.match(sceneSrc, /'living_rug'/);
  assert.match(sceneSrc, /draggingFurniture/);
  assert.match(canvasSrc, /engine\.onFurnitureMove/);
});

test('kitchen placement falls back to its room layout and sauna doors ignore stale position overrides', async () => {
  const { readFileSync } = await import('node:fs');
  const sceneSrc = readFileSync(new URL('../src/three-engine/HouseScene.ts', import.meta.url), 'utf8');

  assert.match(sceneSrc, /kitchenRunAlignment && !placeKitchenRun\(kitchenBounds,\s*\[alignedWidth\],\s*\['back'\]\)/);
  assert.match(sceneSrc, /placeKitchenRun\(roomBounds,\s*\[maxWidth,\s*1\.8,\s*1\.2,\s*0\.7\]\)/);
  assert.match(sceneSrc, /fixtureType === 'sauna-door' \? undefined : overrides\[id\]/);
});

test('connected sauna doorways keep one door leaf and preserve the linked walk-through', async () => {
  const { readFileSync } = await import('node:fs');
  const sceneSrc = readFileSync(new URL('../src/three-engine/HouseScene.ts', import.meta.url), 'utf8');

  assert.match(sceneSrc, /fixtureType === 'sauna-door' && typeof linkedSaunaSlotId === 'string'\) continue/);
  assert.match(sceneSrc, /linkedSaunaDoorOpening\(saunaDoorWall,\s*wallRuns\[saunaDoorWall\],\s*place,\s*open\[saunaDoorWall\]\)/);
  assert.match(sceneSrc, /this\.refreshConnectedSaunaBathroomRooms\(\)/);
  assert.match(sceneSrc, /this\.markSelectable\(child,\s*\{\s*slotId,\s*connectedSaunaDoorLeaf: true\s*\}\)/);
  assert.match(sceneSrc, /connectedSaunaDoorCasing: kind === 'door'/);
  assert.match(sceneSrc, /for \(const casing of connectedDoorCasings\) casing\.visible = false/);
  assert.match(sceneSrc, /saunaDoorGroup\.visible = false;\s*saunaDoorGroup = null;/);
  assert.match(sceneSrc, /connectedDoorRig\.pivot\.add\(glassLeaf\)/);
  assert.match(sceneSrc, /if \(entry\.openAmount > 0\.45\) extraWalkZones\.push\(entry\.corridorZone\)/);
  assert.match(sceneSrc, /if \(entry\.openAmount > 0\.45 \|\| inSauna\) extraWalkZones\.push\(entry\.walkZone\)/);
});

test('bedModel always keeps head-to-foot length longer than headboard width with realistic proportions', () => {
  const swapped = new THREE.Box3().setFromObject(bedModel(2.0, 1.4, 0.6, true));
  const size = swapped.getSize(new THREE.Vector3());
  assert.ok(size.z > size.x, `Expected bed length (${size.z.toFixed(2)}) > width (${size.x.toFixed(2)})`);
  assert.ok(size.x <= size.z * 0.85, 'Bed width stays proportional to length');
});
