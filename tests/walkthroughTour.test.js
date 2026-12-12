import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  DEFAULT_WALKTHROUGH_SETTINGS,
  FIRST_PERSON_PIVOT_M,
  HUMAN_EYE_HEIGHT_M,
  applyWalkthroughCameraModifiers,
  buildStairClimbPath,
  buildWalkthroughStages,
  clampWalkthroughSettings,
  computeFirstPersonWalkPose,
  detectKeyboardStairTrigger,
  easeInOutCubic,
  effectiveWalkthroughFov,
  stepFirstPersonKeyboardMove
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

test('an enclosed bathroom is framed through its doorway instead of a blank partition', () => {
  const stages = buildWalkthroughStages({
    doorPos: { x: 0, y: 1.3, z: 2.4 },
    outwardNormal: { x: 0, y: 0, z: 1 },
    shell: { x: 0, z: 0, widthM: 6, depthM: 5, heightM: 4.2 },
    hasLoft: false,
    loftWalkY: null,
    rooms: [
      {
        id: 'bath',
        type: 'bathroom',
        x: -1.6,
        y: 0.3,
        z: -0.4,
        w: 1.8,
        d: 2.0,
        wallsVisible: true,
        // Door faces the living room; the wall toward the house centre is solid.
        doorSide: 'front',
        open: { front: false, back: false, left: false, right: false }
      }
    ]
  });
  const bath = stages.find((stage) => stage.id === 'room-bath');
  assert.ok(bath);
  const doorZ = -0.4 + 1;
  assert.ok(bath.position.z > doorZ, 'camera stands outside the bathroom door');
  assert.ok(Math.abs(bath.position.x - -1.6) < 0.35, 'camera lines up with the doorway, not the blank side wall');
  assert.ok(bath.lookAt.z < bath.position.z, 'camera looks through the door into the bathroom');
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
  assert.match(scene, /private doorSlotAt\(/);
  assert.match(scene, /const doorSlot = this\.doorSlotAt\(e\.clientX, e\.clientY\)/);
  assert.match(scene, /this\.doorRigs\.set\(/);
  assert.match(scene, /this\.stepWalkthrough\(\)/);
  assert.match(canvas, /id="door-walkthrough-hud"/);
  assert.match(canvas, /id="btn-walkthrough-measures"/);
  assert.match(canvas, /id="walkthrough-interior-dimensions"/);
  assert.match(canvas, /id="door-walkthrough-settings"/);
  assert.match(canvas, /store\.setIsFullscreen\(true\)/);
  assert.match(canvas, /engine\?\.startDoorWalkthrough\(slotId\)/);
  assert.match(canvas, /engine\?\.exitWalkthrough\(\)/);
});

test('walkthrough settings clamp bounds, widen interior FOV, apply camera level, and pull back in zoom-out mode', () => {
  const clamped = clampWalkthroughSettings({
    speed: 9,
    fov: 120,
    eyeLevelOffset: -2,
    zoomOutMode: true
  });
  assert.equal(clamped.speed, 2.5);
  assert.equal(clamped.fov, 68);
  assert.equal(clamped.eyeLevelOffset, -0.3);
  assert.equal(clamped.zoomOutMode, true);

  // Exterior approach stays at 45°; interior uses natural 48° vertical FOV (+8° in zoom-out mode)
  assert.equal(effectiveWalkthroughFov(DEFAULT_WALKTHROUGH_SETTINGS, false, 45), 45);
  assert.equal(effectiveWalkthroughFov(DEFAULT_WALKTHROUGH_SETTINGS, true, 45), 48);
  assert.equal(
    effectiveWalkthroughFov({ ...DEFAULT_WALKTHROUGH_SETTINGS, zoomOutMode: true }, true, 45),
    56
  );

  // Camera level shifts Y and zoom-out pulls camera back along view ray
  const base = new THREE.Vector3(0, 1.62, 1.5);
  const lookAt = new THREE.Vector3(0, 1.5, -1.0);
  const high = applyWalkthroughCameraModifiers(
    base,
    lookAt,
    { ...DEFAULT_WALKTHROUGH_SETTINGS, eyeLevelOffset: 0.35, zoomOutMode: false },
    true,
    4.5
  );
  assert.ok(Math.abs(high.y - 1.97) < 1e-4);

  const zoomed = applyWalkthroughCameraModifiers(
    base,
    lookAt,
    { ...DEFAULT_WALKTHROUGH_SETTINGS, zoomOutMode: true },
    true,
    4.5
  );
  assert.ok(zoomed.z > base.z + 0.7, 'Zoom-out mode pulls camera back from lookAt target');
});

test('computeFirstPersonWalkPose stands at average human eye height on ground or loft with a 360° head-look pivot', () => {
  const groundPose = computeFirstPersonWalkPose({
    clickedPoint: { x: 1.0, y: 0.3, z: -0.8 },
    currentPos: new THREE.Vector3(-1.0, 1.95, 1.2),
    currentLookDir: new THREE.Vector3(0, 0, -1),
    shell: { x: 0, z: 0, widthM: 6.0, depthM: 5.0, heightM: 5.0 },
    interiorFloorY: 0.3,
    loftWalkY: 2.8,
    eyeLevelOffset: 0
  });
  assert.equal(groundPose.isOnLoft, false);
  assert.ok(
    Math.abs(groundPose.position.y - (0.3 + HUMAN_EYE_HEIGHT_M)) < 1e-4,
    'Stands at grounded 1.52 m eye height above the ground floor'
  );
  assert.ok(
    Math.abs(groundPose.position.distanceTo(groundPose.target) - FIRST_PERSON_PIVOT_M) < 1e-4,
    'Places orbit target 0.08 m ahead for in-place 360° head-look rotation'
  );

  // Clicking on the loft deck steps up onto the loft and clamps strictly below the sloped roof ceiling
  const loftPose = computeFirstPersonWalkPose({
    clickedPoint: { x: -1.5, y: 2.82, z: 0.2 },
    currentPos: new THREE.Vector3(1.0, 1.82, -0.8),
    currentLookDir: new THREE.Vector3(-1, 0, 0),
    shell: { x: 0, z: 0, widthM: 6.0, depthM: 5.0, heightM: 4.6 },
    interiorFloorY: 0.3,
    loftWalkY: 2.8,
    eyeLevelOffset: 0,
    ceilingYAtPoint: 4.1
  });
  assert.equal(loftPose.isOnLoft, true);
  assert.ok(loftPose.position.y <= 3.85 + 1e-4 && loftPose.position.y >= 3.5, 'Clamps loft eye height strictly below the sloped roof ceiling');
});

test('stepFirstPersonKeyboardMove walks forward/backward, turns left/right, and stays inside walls', () => {
  const shell = { x: 0, z: 0, widthM: 6.0, depthM: 6.6 };
  const startPos = { x: 0, y: 1.82, z: 0 };
  const startTarget = { x: 0, y: 1.82, z: -FIRST_PERSON_PIVOT_M };

  // Forward (ArrowUp) moves along -Z and preserves eye height
  const fwd = stepFirstPersonKeyboardMove({
    position: startPos,
    target: startTarget,
    shell,
    wallMarginM: 0.3,
    forwardInput: 1,
    turnInput: 0,
    dtSec: 0.05,
    moveSpeedMps: 2.0
  });
  assert.ok(Math.abs(fwd.position.z - -0.1) < 1e-5);
  assert.equal(fwd.position.y, 1.82);

  // Backward (ArrowDown) moves along +Z
  const back = stepFirstPersonKeyboardMove({
    position: startPos,
    target: startTarget,
    shell,
    wallMarginM: 0.3,
    forwardInput: -1,
    turnInput: 0,
    dtSec: 0.05,
    moveSpeedMps: 2.0
  });
  assert.ok(Math.abs(back.position.z - 0.1) < 1e-5);

  // Turn left (ArrowLeft) from facing -Z rotates look direction toward -X
  const left = stepFirstPersonKeyboardMove({
    position: startPos,
    target: startTarget,
    shell,
    wallMarginM: 0.3,
    forwardInput: 0,
    turnInput: 1,
    dtSec: 0.05,
    turnSpeedRadPerSec: 2.0
  });
  assert.equal(left.position.x, 0);
  assert.equal(left.position.z, 0);
  assert.ok(left.target.x < -0.005, 'Turning left rotates look target toward -X');

  // Turn right (ArrowRight) from facing -Z rotates look direction toward +X
  const right = stepFirstPersonKeyboardMove({
    position: startPos,
    target: startTarget,
    shell,
    wallMarginM: 0.3,
    forwardInput: 0,
    turnInput: -1,
    dtSec: 0.05,
    turnSpeedRadPerSec: 2.0
  });
  assert.ok(right.target.x > 0.005, 'Turning right rotates look target toward +X');

  // Clamps strictly inside the house walls
  const clamped = stepFirstPersonKeyboardMove({
    position: { x: 0, y: 1.82, z: -2.99 },
    target: { x: 0, y: 1.82, z: -2.99 - FIRST_PERSON_PIVOT_M },
    shell,
    wallMarginM: 0.3,
    forwardInput: 1,
    turnInput: 0,
    dtSec: 0.05,
    moveSpeedMps: 2.0
  });
  assert.ok(clamped.position.z >= -3.0 - 1e-5);

  // Wired in HouseScene.ts
  const sceneSrc = readFileSync(new URL('../src/three-engine/HouseScene.ts', import.meta.url), 'utf8');
  assert.match(sceneSrc, /onWalkthroughKeyDown/);
  assert.match(sceneSrc, /stepWalkthroughKeyboard/);
});

test('open connected sauna door allows walking through the back wall into the sauna and clamps at sauna walls', () => {
  const shell = { x: 0, z: 0, widthM: 6.0, depthM: 6.6 };
  const corridorZone = { minX: -0.4, maxX: 0.4, minZ: -3.7, maxZ: -2.6 };
  const saunaZone = { minX: -1.1, maxX: 1.1, minZ: -5.2, maxZ: -3.4 };

  // Walk forward through the open back-wall doorway into the sauna corridor
  const throughDoor = stepFirstPersonKeyboardMove({
    position: { x: 0, y: 1.82, z: -2.95 },
    target: { x: 0, y: 1.82, z: -2.95 - FIRST_PERSON_PIVOT_M },
    shell,
    wallMarginM: 0.3,
    extraWalkZones: [corridorZone, saunaZone],
    forwardInput: 1,
    turnInput: 0,
    dtSec: 0.05,
    moveSpeedMps: 2.0
  });
  assert.ok(throughDoor.position.z < -3.0, 'Steps past the house back wall through the open sauna doorway');

  // Inside the sauna, walking past the sauna far wall clamps cleanly at saunaZone.minZ
  const saunaClamp = stepFirstPersonKeyboardMove({
    position: { x: 0, y: 1.82, z: -5.18 },
    target: { x: 0, y: 1.82, z: -5.18 - FIRST_PERSON_PIVOT_M },
    shell,
    wallMarginM: 0.3,
    extraWalkZones: [corridorZone, saunaZone],
    forwardInput: 1,
    turnInput: 0,
    dtSec: 0.05,
    moveSpeedMps: 2.0
  });
  assert.ok(saunaClamp.position.z >= saunaZone.minZ - 1e-5);

  const sceneSrc = readFileSync(new URL('../src/three-engine/HouseScene.ts', import.meta.url), 'utf8');
  const cabinSrc = readFileSync(new URL('../src/three-engine/terraceBuilding.ts', import.meta.url), 'utf8');
  assert.match(sceneSrc, /toggleSaunaDoor/);
  assert.match(sceneSrc, /stepSaunaDoors/);
  assert.match(cabinSrc, /saunaHouseDoorSlotId/);
  assert.match(cabinSrc, /saunaWalkFloor/);
});

test('open sauna yard door connects the sauna to the deck and avoids the hot tub', () => {
  const shell = { x: 0, z: 0, widthM: 6, depthM: 6.6 };
  const saunaZone = { minX: -1.1, maxX: 1.1, minZ: -5.2, maxZ: -3.4 };
  const yardCorridor = { minX: -0.4, maxX: 0.4, minZ: -5.65, maxZ: -4.95 };
  const deckZone = { minX: -2.5, maxX: 2.5, minZ: -7.3, maxZ: -5.3 };
  const step = (z, zones, blockedCircles = []) => stepFirstPersonKeyboardMove({
    position: { x: 0, y: 1.82, z },
    target: { x: 0, y: 1.82, z: z - FIRST_PERSON_PIVOT_M },
    shell,
    wallMarginM: 0.3,
    extraWalkZones: zones,
    blockedCircles,
    forwardInput: 1,
    turnInput: 0,
    dtSec: 0.05,
    moveSpeedMps: 2
  });
  assert.ok(step(-5.18, [saunaZone, yardCorridor, deckZone]).position.z < -5.2);
  assert.ok(step(-5.18, [saunaZone]).position.z >= -5.2);
  assert.ok(step(-5.5, [saunaZone, yardCorridor, deckZone], [
    { x: 0, z: -6, radius: 0.45 }
  ]).position.z > -5.6, 'Cannot step into the hot tub');
});

test('walkthrough always frames closed bathroom straight through its doorway and includes connected sauna tour stages', () => {
  const stages = buildWalkthroughStages({
    doorPos: { x: -1.5, y: 1.3, z: 3.3 },
    outwardNormal: { x: 0, y: 0, z: 1 },
    shell: { x: 0, z: 0, widthM: 6.0, depthM: 6.6, heightM: 6.0 },
    hasLoft: true,
    loftWalkY: 3.0,
    rooms: [
      {
        id: 'bathroom_1',
        type: 'bathroom',
        x: -1.8,
        y: 0.3,
        z: -2.1,
        w: 2.0,
        d: 2.0,
        doorSide: 'front',
        open: { left: true, back: true, front: false, right: false },
        wallsVisible: true
      }
    ],
    sauna: {
      slotId: 'back-1',
      doorPos: { x: 0.6, y: 1.3, z: -3.3 },
      intoSaunaNormal: { x: 0, z: -1 },
      saunaCenter: { x: 0.6, z: -4.4 },
      saunaFloorY: 0.314
    }
  });

  const bathStage = stages.find((s) => s.id === 'room-bathroom_1');
  assert.ok(bathStage, 'Includes bathroom stage');
  // Camera must align directly with the bathroom doorway X (-1.8), not diagonal toward house center (0)
  assert.ok(Math.abs(bathStage.position.x - -1.8) < 1e-4, 'Camera aligns straight in front of bathroom doorway');
  assert.ok(bathStage.position.z > -1.1, 'Camera stands on the front (doorway) side of the bathroom');
  assert.ok(bathStage.lookAt.z < -2.1, 'Camera looks through the doorway into the bathroom fixtures');

  const saunaOpen = stages.find((s) => s.id === 'sauna-open');
  const saunaView = stages.find((s) => s.id === 'sauna-view');
  assert.ok(saunaOpen && saunaView, 'Includes sauna-open and sauna-view stages');
  assert.equal(saunaOpen.saunaDoorSlotId, 'back-1');
  assert.ok((saunaOpen.saunaDoorOpen ?? 0) > 0.8);
  assert.ok(saunaView.position.z < -3.3, 'Sauna view steps through the open back wall into the sauna');
});

test('computeFirstPersonWalkPose turns around to face the room when clicking close to an exterior or interior wall', () => {
  const shell = { x: 0, z: 0, widthM: 6.0, depthM: 6.6, heightM: 5.5 };
  const bathroomWall = { minX: -2.0, maxX: 0.2, minZ: -3.1, maxZ: -1.0 };

  // Walking north (-Z) up against the interior bathroom front wall turns back toward +Z (the open room)
  const nearInteriorWall = computeFirstPersonWalkPose({
    clickedPoint: { x: -0.9, y: 0.314, z: -0.6 },
    currentPos: new THREE.Vector3(-0.9, 1.83, 1.4),
    currentLookDir: new THREE.Vector3(0, 0, -1),
    shell,
    interiorFloorY: 0.314,
    loftWalkY: null,
    eyeLevelOffset: 0,
    wallBoxes: [bathroomWall]
  });
  assert.equal(nearInteriorWall.turnAround, true);
  assert.ok(nearInteriorWall.target.z > nearInteriorWall.position.z, 'Turns to face away from the interior bathroom wall (+Z)');

  // Walking east (+X) up against the right exterior wall turns back toward -X
  const nearExteriorWall = computeFirstPersonWalkPose({
    clickedPoint: { x: 2.6, y: 0.314, z: 1.0 },
    currentPos: new THREE.Vector3(0.5, 1.83, 1.0),
    currentLookDir: new THREE.Vector3(1, 0, 0),
    shell,
    interiorFloorY: 0.314,
    loftWalkY: null,
    eyeLevelOffset: 0,
    wallBoxes: [bathroomWall]
  });
  assert.equal(nearExteriorWall.turnAround, true);
  assert.ok(nearExteriorWall.target.x < nearExteriorWall.position.x, 'Turns to face away from the right exterior wall (-X)');

  // Clicking in the middle of the room keeps facing the direction of travel
  const midRoom = computeFirstPersonWalkPose({
    clickedPoint: { x: 0.8, y: 0.314, z: 1.0 },
    currentPos: new THREE.Vector3(0.8, 1.83, 2.2),
    currentLookDir: new THREE.Vector3(0, 0, -1),
    shell,
    interiorFloorY: 0.314,
    loftWalkY: null,
    eyeLevelOffset: 0,
    wallBoxes: [bathroomWall]
  });
  assert.equal(midRoom.turnAround, false);
  assert.ok(midRoom.target.z < midRoom.position.z, 'Keeps facing travel direction (-Z) in open floor');
});

test('buildStairClimbPath animates walking up and down the stairs and detectKeyboardStairTrigger fires on arrow-key entry', () => {
  const stair = {
    bottom: { x: -2.4, y: 0.314, z: 1.0 },
    top: { x: -2.4, y: 2.95, z: -1.1 },
    width: 0.8
  };

  // Climbing from ground floor across the room up to the loft produces approach + climb + landing segments
  const upPath = buildStairClimbPath({
    fromPos: { x: 0.5, y: 1.83, z: 1.8 },
    fromLookDir: { x: -1, y: 0, z: 0 },
    toPos: { x: -0.5, y: 4.25, z: -2.0 },
    stair,
    direction: 'up',
    groundEyeY: 1.83,
    loftEyeY: 4.25
  });
  assert.equal(upPath.length, 3, 'Generates approach, stair-climb, and loft landing segments');
  assert.ok(upPath[1].stepCount >= 8, 'Climb segment uses multi-tread step cadence');
  assert.ok(upPath[1].fromPos.y < upPath[1].toPos.y, 'Climb segment ascends from ground eye height to loft eye height');
  assert.equal(upPath[2].toPos.y, 4.25, 'Ends at loft eye height');

  // Descending from loft to ground floor lowers elevation smoothly back to groundEyeY
  const downPath = buildStairClimbPath({
    fromPos: { x: -2.4, y: 4.25, z: -1.55 },
    fromLookDir: { x: 0, y: 0, z: 1 },
    toPos: { x: -2.4, y: 1.83, z: 1.5 },
    stair,
    direction: 'down',
    groundEyeY: 1.83,
    loftEyeY: 4.25
  });
  assert.ok(downPath.length >= 2, 'Generates descent and ground-floor settle segments');
  const climbSeg = downPath.find((s) => s.fromPos.y > s.toPos.y);
  assert.ok(climbSeg, 'Includes a descending stair segment');
  assert.equal(downPath[downPath.length - 1].toPos.y, 1.83, 'Ends at ground eye height');

  // ArrowUp near the stair foot facing up the stairs (-Z) triggers 'up'
  assert.equal(
    detectKeyboardStairTrigger({
      position: { x: -2.4, y: 1.83, z: 1.35 },
      forwardDir: { x: 0, z: -1 },
      forwardInput: 1,
      stair,
      isOnLoft: false
    }),
    'up'
  );

  // Facing away from the stairs at the foot does not trigger
  assert.equal(
    detectKeyboardStairTrigger({
      position: { x: -2.4, y: 1.83, z: 1.35 },
      forwardDir: { x: 0, z: 1 },
      forwardInput: 1,
      stair,
      isOnLoft: false
    }),
    null
  );

  // ArrowUp on the loft near the stair top facing down the stairs (+Z) triggers 'down'
  assert.equal(
    detectKeyboardStairTrigger({
      position: { x: -2.4, y: 4.25, z: -1.4 },
      forwardDir: { x: 0, z: 1 },
      forwardInput: 1,
      stair,
      isOnLoft: true
    }),
    'down'
  );

  // Initial walkthrough routes up and down the stairs when stair geometry is provided
  const tourStages = buildWalkthroughStages({
    doorPos: { x: -1.2, y: 1.3, z: 3.3 },
    outwardNormal: { x: 0, y: 0, z: 1 },
    shell: { x: 0, z: 0, widthM: 6.0, depthM: 6.6, heightM: 5.5 },
    hasLoft: true,
    loftWalkY: 2.95,
    loftBounds: { minX: -2.8, maxX: 2.8, minZ: -3.1, maxZ: -0.9 },
    rooms: [],
    stair
  });
  const ids = tourStages.map((s) => s.id);
  assert.ok(ids.includes('loft-stair-approach'), 'Walks to the foot of the stairs');
  assert.ok(ids.includes('loft-ascent'), 'Climbs up the stairs to the loft');
  assert.ok(ids.includes('loft-descent'), 'Walks back down the stairs to the ground floor');
  const ascentStage = tourStages.find((s) => s.id === 'loft-ascent');
  const descentStage = tourStages.find((s) => s.id === 'loft-descent');
  assert.ok((ascentStage?.stepCount ?? 0) >= 8, 'Initial walkthrough stair ascent uses step cadence');
  assert.ok((descentStage?.stepCount ?? 0) >= 8, 'Initial walkthrough stair descent uses step cadence');
});
