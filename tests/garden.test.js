import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  GARDEN_CATALOG,
  buildGardenGroundMesh,
  buildGardenItemModel,
  buildGardenPlotGroup,
  clampHouseInPlot,
  gardenItemSpanM,
  gardenGrowthMetrics,
  nextAlignedGardenPlacement,
  snapGardenItemPosition
} from '../src/three-engine/gardenElements.ts';

test('gardenGrowthMetrics scales smoothly from Year 1 to Year 5 and clamps out-of-range years', () => {
  for (const entry of GARDEN_CATALOG) {
    const y1 = gardenGrowthMetrics(entry.type, 1);
    const y3 = gardenGrowthMetrics(entry.type, 3);
    const y5 = gardenGrowthMetrics(entry.type, 5);
    assert.equal(y1.years, 1);
    assert.equal(y5.years, 5);
    if (entry.category === 'structure') {
      assert.equal(y1.estimatedHeightM, entry.year1HeightM);
      assert.equal(y5.estimatedHeightM, entry.year5HeightM);
    } else {
      assert.ok(y1.estimatedHeightM < y3.estimatedHeightM, `${entry.type} grows between Year 1 and Year 3`);
      assert.ok(y3.estimatedHeightM < y5.estimatedHeightM, `${entry.type} grows between Year 3 and Year 5`);
      assert.ok(y5.foliageScale > y1.foliageScale, `${entry.type} foliage expands by Year 5`);
    }
  }
  assert.equal(gardenGrowthMetrics('birch', 0).years, 1);
  assert.equal(gardenGrowthMetrics('birch', 9).years, 5);
});

test('buildGardenItemModel builds all 10 Nordic items including vine trellis and 2m Scandi fence', () => {
  assert.equal(GARDEN_CATALOG.length, 10);
  for (const entry of GARDEN_CATALOG) {
    const young = buildGardenItemModel({ id: `g_${entry.type}`, type: entry.type, x: 0, z: 0, lengthM: 2.4 }, 1);
    const mature = buildGardenItemModel({ id: `g_${entry.type}`, type: entry.type, x: 0, z: 0, lengthM: 2.4 }, 5);
    assert.equal(young.userData.gardenItemId, `g_${entry.type}`);
    const youngBox = new THREE.Box3().setFromObject(young);
    const matureBox = new THREE.Box3().setFromObject(mature);
    const youngH = youngBox.max.y - youngBox.min.y;
    const matureH = matureBox.max.y - matureBox.min.y;
    assert.ok(youngH > 0.3, `${entry.type} has visible Year 1 height`);
    if (entry.category !== 'structure') {
      assert.ok(matureH > youngH * 1.15, `${entry.type} is noticeably taller at Year 5 than Year 1`);
    }
  }

  // Vine trellis grows noticeably more climbing vine clusters by Year 5
  const trellisY1 = buildGardenItemModel({ id: 't1', type: 'vine_trellis', x: 0, z: 0 }, 1);
  const trellisY5 = buildGardenItemModel({ id: 't5', type: 'vine_trellis', x: 0, z: 0 }, 5);
  assert.ok(trellisY5.children.length > trellisY1.children.length, 'Vine trellis fills with more climbing foliage by Year 5');

  // 2m Scandi fence maintains ~2.0 m height and scales width cleanly with lengthM
  const fenceShort = buildGardenItemModel({ id: 'f1', type: 'scandi_fence', x: 0, z: 0, lengthM: 1.8 }, 1);
  const fenceLong = buildGardenItemModel({ id: 'f2', type: 'scandi_fence', x: 0, z: 0, lengthM: 4.8 }, 1);
  const shortSize = new THREE.Box3().setFromObject(fenceShort).getSize(new THREE.Vector3());
  const longSize = new THREE.Box3().setFromObject(fenceLong).getSize(new THREE.Vector3());
  assert.ok(shortSize.y >= 1.98 && shortSize.y <= 2.1, 'Scandi fence is 2.0 m high');
  assert.ok(longSize.x > shortSize.x * 2.2, 'Scandi fence length resizes proportionally');
});

test('hedge model respects custom lengthM and buildGardenGroundMesh creates lawn/gravel/stone surfaces', () => {
  const shortHedge = buildGardenItemModel({ id: 'h1', type: 'hedge', x: 0, z: 0, lengthM: 1.4 }, 3);
  const longHedge = buildGardenItemModel({ id: 'h2', type: 'hedge', x: 0, z: 0, lengthM: 4.8 }, 3);
  const shortSpan = new THREE.Box3().setFromObject(shortHedge).getSize(new THREE.Vector3()).x;
  const longSpan = new THREE.Box3().setFromObject(longHedge).getSize(new THREE.Vector3()).x;
  assert.ok(longSpan > shortSpan * 2.5, 'Longer hedge spans proportionally wider in 3D');

  assert.equal(buildGardenGroundMesh('grid', 6, 6), null);
  for (const surface of ['lawn', 'gravel', 'stone']) {
    const mesh = buildGardenGroundMesh(surface, 6, 6.6);
    assert.ok(mesh, `${surface} ground surface builds a 3D mesh`);
    assert.equal(mesh.name, `garden_ground_${surface}`);
  }
});

test('privacy hedge matches fence length limits and grows to a tall, dense screen', () => {
  assert.equal(gardenItemSpanM({ type: 'hedge' }), 2.4);
  assert.equal(gardenItemSpanM({ type: 'hedge', lengthM: 0.8 }), 1);
  assert.equal(gardenItemSpanM({ type: 'hedge', lengthM: 7 }), 6);
  assert.equal(gardenGrowthMetrics('hedge', 5).estimatedHeightM, 2.2);

  const hedge = buildGardenItemModel({ id: 'h', type: 'hedge', x: 0, z: 0, lengthM: 2.4 }, 5);
  const box = new THREE.Box3().setFromObject(hedge);
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.y >= 2.2, `Mature hedge reaches about 2.2 m (${size.y.toFixed(2)} m)`);
  assert.ok(hedge.children.some((child) => child instanceof THREE.InstancedMesh), 'Dense foliage is instanced for efficiency');
});

test('clampHouseInPlot keeps house inside garden boundaries and buildGardenPlotGroup offsets the plot', () => {
  const centered = clampHouseInPlot({ widthM: 16, depthM: 14, houseX: 0, houseZ: 0 }, 6, 6);
  assert.equal(centered.leftM, 5);
  assert.equal(centered.rightM, 5);
  assert.equal(centered.backM, 4);
  assert.equal(centered.frontM, 4);

  // Trying to push house outside the garden clamps cleanly with 0.5 m setback
  const clamped = clampHouseInPlot({ widthM: 16, depthM: 14, houseX: -20, houseZ: -20 }, 6, 6);
  assert.equal(clamped.houseX, -4.5);
  assert.equal(clamped.houseZ, -3.5);
  assert.equal(clamped.leftM, 0.5);
  assert.equal(clamped.backM, 0.5);

  const plotGroup = buildGardenPlotGroup('lawn', 6, 6, { widthM: 20, depthM: 16, houseX: -3, houseZ: -2 }, true);
  const ground = plotGroup.getObjectByName('garden_ground_lawn');
  const border = plotGroup.getObjectByName('garden_plot_border');
  assert.ok(ground && border, 'Plot builds both ground surface and property-line border');
  assert.equal(ground.position.x, 3, 'Shifts plot +3 m when house is placed -3 m toward left of garden');
  assert.equal(ground.position.z, 2, 'Shifts plot +2 m when house is placed -2 m toward back of garden');
});

test('nextAlignedGardenPlacement extends fences end-to-end and snapGardenItemPosition snaps straight, 90° corners, and axes', () => {
  const plotBounds = clampHouseInPlot({ widthM: 16, depthM: 14, houseX: 0, houseZ: 0 }, 6, 6);
  const fence1 = { id: 'f1', type: 'scandi_fence', x: -4.5, z: 0, yaw: Math.PI / 2, lengthM: 2.4 };

  // Adding a second fence auto-aligns end-to-end along -Z with the exact same yaw
  const next = nextAlignedGardenPlacement({
    type: 'scandi_fence',
    lengthM: 2.4,
    existing: [fence1],
    selectedId: 'f1',
    plotBounds
  });
  assert.ok(next, 'Auto-aligns next fence onto existing fence');
  assert.equal(next.x, -4.5);
  assert.equal(next.z, -2.4);
  assert.equal(next.yaw, Math.PI / 2);

  const hedgeAfterFence = nextAlignedGardenPlacement({
    type: 'hedge',
    lengthM: 2.4,
    existing: [fence1],
    selectedId: 'f1',
    plotBounds
  });
  assert.deepEqual(hedgeAfterFence, next, 'A hedge extends a selected Scandi fence end-to-end');

  const fenceAfterHedge = nextAlignedGardenPlacement({
    type: 'scandi_fence',
    lengthM: 2.4,
    existing: [{ ...fence1, type: 'hedge' }],
    selectedId: 'f1',
    plotBounds
  });
  assert.deepEqual(fenceAfterHedge, next, 'A Scandi fence extends a selected hedge end-to-end');

  // Dragging a parallel fence close to fence1's end snaps flush end-to-end
  const snapStraight = snapGardenItemPosition({
    moving: { id: 'f2', type: 'scandi_fence', yaw: Math.PI / 2 + 0.08, lengthM: 2.4 },
    rawX: -4.3,
    rawZ: 2.6,
    others: [fence1]
  });
  assert.equal(snapStraight.snapped, true);
  assert.equal(snapStraight.x, -4.5);
  assert.equal(snapStraight.z, 2.4);
  assert.equal(snapStraight.yaw, Math.PI / 2);

  // Dragging a perpendicular fence near fence1's corner snaps cleanly into a 90° corner joint
  const snapCorner = snapGardenItemPosition({
    moving: { id: 'f3', type: 'scandi_fence', yaw: 0.05, lengthM: 2.4 },
    rawX: -3.2,
    rawZ: -1.1,
    others: [fence1]
  });
  assert.equal(snapCorner.snapped, true);
  assert.equal(snapCorner.x, -3.3);
  assert.equal(snapCorner.z, -1.2);

  // Dragging a birch tree near another birch tree's X axis aligns X cleanly
  const tree1 = { id: 'b1', type: 'birch', x: 3.5, z: -2.0, yaw: 0 };
  const snapAxis = snapGardenItemPosition({
    moving: { id: 'b2', type: 'birch', yaw: 0 },
    rawX: 3.65,
    rawZ: 2.0,
    others: [tree1]
  });
  assert.equal(snapAxis.snapped, true);
  assert.equal(snapAxis.x, 3.5);
  assert.equal(snapAxis.z, 2.0);
});
