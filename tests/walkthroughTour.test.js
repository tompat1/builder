import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildWalkthroughStages,
  easeInOutCubic
} from '../src/three-engine/walkthroughTour.ts';

test('buildWalkthroughStages opens the door, flies inside, visits placed ground rooms, and ascends to the loft', () => {
  const stages = buildWalkthroughStages({
    doorPos: { x: -1.2, y: 1.3, z: 2.48 },
    outwardNormal: { x: 0, y: 0, z: 1 },
    shell: { x: 0, z: 0, widthM: 6.04, depthM: 4.95, heightM: 5.0 },
    hasLoft: true,
    loftWalkY: 2.8,
    loftBounds: { minX: -2.84, maxX: 0.2, minZ: -2.29, maxZ: 2.29 },
    rooms: [
      { id: 'r1', type: 'kitchen', x: 1.2, y: 0.3, z: -1.1, w: 2.2, d: 1.8 },
      { id: 'r2', type: 'bathroom', x: -1.5, y: 0.3, z: -1.2, w: 1.8, d: 1.8 },
      { id: 'r3', type: 'bedroom', x: -1.4, y: 2.8, z: 0, w: 2.4, d: 3.2 }
    ]
  });

  // Approach -> Enter -> Living -> 2 ground rooms -> Loft ascent -> Loft view -> Settle
  assert.equal(stages[0].id, 'approach');
  assert.ok(stages[0].position.z > 2.48, 'Approach starts outside the door');
  assert.ok(stages[0].doorOpen > 0 && stages[0].doorOpen < 1);

  assert.equal(stages[1].id, 'enter');
  assert.ok(stages[1].position.z < 2.48, 'Enter flies inside past the doorway');
  assert.equal(stages[1].doorOpen, 1, 'Door swings fully open when entering');

  const roomStages = stages.filter((s) => s.id.startsWith('room-'));
  assert.equal(roomStages.length, 2, 'Visits both placed ground-floor rooms');
  assert.equal(roomStages[0].roomType, 'kitchen');
  assert.equal(roomStages[1].roomType, 'bathroom');

  const loftAscent = stages.find((s) => s.id === 'loft-ascent');
  const loftView = stages.find((s) => s.id === 'loft-view');
  assert.ok(loftAscent && loftView, 'Includes loft ascent and loft deck stages when house has a loft');
  assert.ok(loftView.position.y > 3.4 && loftView.position.y < 4.5, 'Loft camera stays above loft floor and below roof');
  assert.equal(loftView.roomType, 'bedroom');

  assert.equal(stages[stages.length - 1].id, 'complete');
});

test('buildWalkthroughStages omits loft stages when house has no loft and eases cleanly', () => {
  const stages = buildWalkthroughStages({
    doorPos: { x: 0, y: 1.3, z: 2.0 },
    outwardNormal: { x: 0, y: 0, z: 1 },
    shell: { x: 0, z: 0, widthM: 4.8, depthM: 3.125, heightM: 3.2 },
    hasLoft: false,
    loftWalkY: null,
    loftBounds: null,
    rooms: []
  });

  assert.equal(stages.some((s) => s.id === 'loft-ascent'), false);
  assert.equal(stages.some((s) => s.id === 'loft-view'), false);
  assert.equal(stages[0].id, 'approach');
  assert.equal(stages[1].id, 'enter');
  assert.equal(stages[stages.length - 1].id, 'complete');

  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
});

test('Door-click walkthrough is wired end-to-end in HouseScene and HouseCanvas', () => {
  const scene = readFileSync(new URL('../src/three-engine/HouseScene.ts', import.meta.url), 'utf8');
  const canvas = readFileSync(new URL('../src/components/HouseCanvas.vue', import.meta.url), 'utf8');

  assert.match(scene, /public startDoorWalkthrough\(/);
  assert.match(scene, /public exitWalkthrough\(/);
  assert.match(scene, /this\.doorRigs\.set\(/);
  assert.match(scene, /this\.stepWalkthrough\(\)/);
  assert.match(canvas, /id="door-walkthrough-hud"/);
  assert.match(canvas, /engine\?\.startDoorWalkthrough\(slotId\)/);
  assert.match(canvas, /engine\?\.exitWalkthrough\(\)/);
});
