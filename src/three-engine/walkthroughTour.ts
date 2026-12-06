import * as THREE from 'three';

export interface WalkthroughRoomInfo {
  id: string;
  type: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
}

export interface WalkthroughPlanInput {
  doorPos: { x: number; y: number; z: number };
  outwardNormal: { x: number; y: number; z: number };
  shell: { x: number; z: number; widthM: number; depthM: number; heightM: number };
  hasLoft: boolean;
  loftWalkY: number | null;
  loftBounds?: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  rooms: WalkthroughRoomInfo[];
}

export interface WalkthroughStage {
  id: string;
  labelKey: string;
  roomType?: string;
  durationMs: number;
  /** 0 = closed, 1 = fully open */
  doorOpen: number;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export interface WalkthroughState {
  active: boolean;
  paused: boolean;
  completed: boolean;
  stageIndex: number;
  stageCount: number;
  stageId: string;
  labelKey: string;
  roomType?: string;
  progress: number;
}

function clampInside(
  x: number,
  z: number,
  shell: { x: number; z: number; widthM: number; depthM: number },
  margin = 0.55
): { x: number; z: number } {
  const halfW = Math.max(0.3, shell.widthM / 2 - margin);
  const halfD = Math.max(0.3, shell.depthM / 2 - margin);
  return {
    x: Math.min(shell.x + halfW, Math.max(shell.x - halfW, x)),
    z: Math.min(shell.z + halfD, Math.max(shell.z - halfD, z))
  };
}

export function easeInOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

/**
 * Build a cinematic, multi-stage interior walkthrough starting outside the clicked door,
 * swinging it open, flying through the doorway into the ground floor, visiting placed
 * ground rooms, ascending to showcase the loft (and loft rooms), and settling inside.
 */
export function buildWalkthroughStages(input: WalkthroughPlanInput): WalkthroughStage[] {
  const { doorPos, shell, hasLoft, loftWalkY, loftBounds, rooms } = input;
  const n = new THREE.Vector3(input.outwardNormal.x, 0, input.outwardNormal.z);
  if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
  n.normalize();

  const eyeY = 1.62;
  const stages: WalkthroughStage[] = [];

  // 1. Approach outside the door
  const approachPos = new THREE.Vector3(
    doorPos.x + n.x * 2.6,
    eyeY + 0.08,
    doorPos.z + n.z * 2.6
  );
  const doorTarget = new THREE.Vector3(doorPos.x, eyeY - 0.15, doorPos.z);
  stages.push({
    id: 'approach',
    labelKey: 'walkthrough.openingDoor',
    durationMs: 900,
    doorOpen: 0.35,
    position: approachPos,
    lookAt: doorTarget
  });

  // 2. Swing door wide open and fly straight through the doorway
  const entryInside = clampInside(
    doorPos.x - n.x * 1.15,
    doorPos.z - n.z * 1.15,
    shell,
    0.45
  );
  const centerLook = new THREE.Vector3(shell.x, 1.55, shell.z);
  stages.push({
    id: 'enter',
    labelKey: 'walkthrough.entering',
    durationMs: 1450,
    doorOpen: 1.0,
    position: new THREE.Vector3(entryInside.x, eyeY, entryInside.z),
    lookAt: centerLook
  });

  // 3. Glide into the open ground floor & look across the interior
  const interiorMid = clampInside(
    shell.x - n.x * (shell.depthM * 0.12),
    shell.z - n.z * (shell.depthM * 0.12),
    shell,
    0.65
  );
  const farLook = new THREE.Vector3(
    shell.x - n.x * (shell.depthM * 0.35),
    hasLoft ? 2.1 : 1.65,
    shell.z - n.z * (shell.depthM * 0.35)
  );
  stages.push({
    id: 'living',
    labelKey: 'walkthrough.livingArea',
    durationMs: 2100,
    doorOpen: 0.85,
    position: new THREE.Vector3(interiorMid.x, eyeY + 0.05, interiorMid.z),
    lookAt: farLook
  });

  // 4. Visit placed ground-floor rooms (up to 4)
  const groundRooms = rooms.filter((r) => r.y <= 1).slice(0, 4);
  for (let i = 0; i < groundRooms.length; i += 1) {
    const room = groundRooms[i];
    const roomWorldX = shell.x + room.x;
    const roomWorldZ = shell.z + room.z;
    // Stand slightly toward the house center from the room so we see inside it without clipping its walls
    const dirToCenter = new THREE.Vector2(shell.x - roomWorldX, shell.z - roomWorldZ);
    if (dirToCenter.lengthSq() < 0.04) dirToCenter.set(n.x, n.z);
    dirToCenter.normalize();
    const standDist = Math.max(1.0, Math.min(2.1, Math.max(room.w, room.d) * 0.65));
    const camXZ = clampInside(
      roomWorldX + dirToCenter.x * standDist,
      roomWorldZ + dirToCenter.y * standDist,
      shell,
      0.55
    );
    stages.push({
      id: `room-${room.id}`,
      labelKey: 'walkthrough.viewingRoom',
      roomType: room.type,
      durationMs: 1900,
      doorOpen: 0.25,
      position: new THREE.Vector3(camXZ.x, 1.62, camXZ.z),
      lookAt: new THREE.Vector3(roomWorldX, 1.35, roomWorldZ)
    });
  }

  // 5. Ascend to the loft (when house has a loft)
  if (hasLoft && loftWalkY != null) {
    const loftCenterX = loftBounds
      ? shell.x + (loftBounds.minX + loftBounds.maxX) / 2
      : shell.x;
    const loftCenterZ = loftBounds
      ? shell.z + (loftBounds.minZ + loftBounds.maxZ) / 2
      : shell.z;

    // Safe camera height on the loft: comfortably above loft floor but well below the roof peak
    const loftCamY = Math.min(
      Math.max(loftWalkY + 0.75, shell.heightM - 1.05),
      loftWalkY + 1.25
    );

    // First look up toward the loft from the open double-height area
    const openXZ = clampInside(
      shell.x + (shell.x - loftCenterX) * 0.65,
      shell.z + (shell.z - loftCenterZ) * 0.65,
      shell,
      0.6
    );
    stages.push({
      id: 'loft-ascent',
      labelKey: 'walkthrough.ascendingLoft',
      durationMs: 2100,
      doorOpen: 0,
      position: new THREE.Vector3(openXZ.x, loftCamY, openXZ.z),
      lookAt: new THREE.Vector3(loftCenterX, loftWalkY + 0.65, loftCenterZ)
    });

    // Sweep onto the loft deck and show loft rooms (or look back over the open room)
    const loftRooms = rooms.filter((r) => r.y > 1);
    const loftSpot = clampInside(
      loftCenterX + (openXZ.x - loftCenterX) * 0.25,
      loftCenterZ + (openXZ.z - loftCenterZ) * 0.25,
      shell,
      0.65
    );
    const loftTarget = loftRooms.length > 0
      ? new THREE.Vector3(shell.x + loftRooms[0].x, loftWalkY + 0.6, shell.z + loftRooms[0].z)
      : new THREE.Vector3(openXZ.x, 1.35, openXZ.z);

    stages.push({
      id: 'loft-view',
      labelKey: 'walkthrough.onLoft',
      roomType: loftRooms[0]?.type,
      durationMs: 2300,
      doorOpen: 0,
      position: new THREE.Vector3(loftSpot.x, loftCamY, loftSpot.z),
      lookAt: loftTarget
    });
  }

  // 6. Settle at a wide interior vantage so user can freely look around
  const settleXZ = clampInside(
    doorPos.x - n.x * 0.85,
    doorPos.z - n.z * 0.85,
    shell,
    0.55
  );
  stages.push({
    id: 'complete',
    labelKey: 'walkthrough.tourComplete',
    durationMs: 1700,
    doorOpen: 0.35,
    position: new THREE.Vector3(settleXZ.x, 1.72, settleXZ.z),
    lookAt: new THREE.Vector3(shell.x, hasLoft ? 2.0 : 1.5, shell.z)
  });

  return stages;
}
