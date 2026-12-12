import * as THREE from 'three';

export type WalkthroughRoomFace = 'front' | 'back' | 'left' | 'right';

export interface WalkthroughRoomInfo {
  id: string;
  type: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  /** Closed face that has the doorway. Absent when the room has no partitions. */
  doorSide?: WalkthroughRoomFace | null;
  /** True when that face is the outer shell (no interior partition). */
  open?: Partial<Record<WalkthroughRoomFace, boolean>>;
  wallsVisible?: boolean;
}

export interface WalkthroughSaunaInfo {
  slotId: string;
  doorPos: { x: number; y: number; z: number };
  /** Horizontal unit vector pointing from inside the house into the sauna. */
  intoSaunaNormal: { x: number; z: number };
  saunaCenter: { x: number; z: number };
  saunaFloorY: number;
}

export interface WalkthroughPlanInput {
  doorPos: { x: number; y: number; z: number };
  outwardNormal: { x: number; y: number; z: number };
  shell: { x: number; z: number; widthM: number; depthM: number; heightM: number };
  hasLoft: boolean;
  loftWalkY: number | null;
  loftBounds?: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  rooms: WalkthroughRoomInfo[];
  /** Optional connected sauna accessed through a house wall door. */
  sauna?: WalkthroughSaunaInfo | null;
  /** Optional world-space loft staircase so the initial walkthrough climbs up & down the stairs. */
  stair?: WorldStairFlight | null;
}

export interface WalkthroughStage {
  id: string;
  labelKey: string;
  roomType?: string;
  durationMs: number;
  /** 0 = closed, 1 = fully open */
  doorOpen: number;
  /** Optional connected sauna door to animate during this stage. */
  saunaDoorSlotId?: string;
  /** 0 = closed, 1 = fully open for the connected sauna door. */
  saunaDoorOpen?: number;
  /** Optional stair-tread step count & bob amplitude for stair-climbing stages. */
  stepCount?: number;
  stepBobM?: number;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export interface WalkthroughSettings {
  /** Playback speed multiplier (0.4 .. 2.5, default 0.5) */
  speed: number;
  /** Interior wide-angle camera FOV in degrees (55 .. 92, default 74) */
  fov: number;
  /** Camera vertical level offset in metres (-0.3 .. +0.45, default 0) */
  eyeLevelOffset: number;
  /** Zoom-out overview mode: widens FOV and pulls camera back slightly */
  zoomOutMode: boolean;
}

export const DEFAULT_WALKTHROUGH_SETTINGS: WalkthroughSettings = {
  speed: 0.5,
  fov: 48,
  eyeLevelOffset: 0,
  zoomOutMode: false
};

export function clampWalkthroughSettings(
  patch: Partial<WalkthroughSettings>,
  base: WalkthroughSettings = DEFAULT_WALKTHROUGH_SETTINGS
): WalkthroughSettings {
  const speed = typeof patch.speed === 'number' && Number.isFinite(patch.speed)
    ? Math.min(2.5, Math.max(0.4, Math.round(patch.speed * 100) / 100))
    : base.speed;
  const fov = typeof patch.fov === 'number' && Number.isFinite(patch.fov)
    ? Math.min(68, Math.max(40, Math.round(patch.fov)))
    : base.fov;
  const eyeLevelOffset = typeof patch.eyeLevelOffset === 'number' && Number.isFinite(patch.eyeLevelOffset)
    ? Math.min(0.45, Math.max(-0.3, Math.round(patch.eyeLevelOffset * 100) / 100))
    : base.eyeLevelOffset;
  const zoomOutMode = typeof patch.zoomOutMode === 'boolean'
    ? patch.zoomOutMode
    : base.zoomOutMode;
  return { speed, fov, eyeLevelOffset, zoomOutMode };
}

export function effectiveWalkthroughFov(
  settings: WalkthroughSettings,
  enteredInterior: boolean,
  baseFov = 45
): number {
  if (!enteredInterior) return baseFov;
  return settings.zoomOutMode ? Math.min(72, settings.fov + 8) : settings.fov;
}

export function applyWalkthroughCameraModifiers(
  basePos: THREE.Vector3,
  lookAt: THREE.Vector3,
  settings: WalkthroughSettings,
  enteredInterior: boolean,
  maxCeilingY: number
): THREE.Vector3 {
  const out = basePos.clone();
  if (!enteredInterior) return out;

  out.y = Math.min(Math.max(0.75, out.y + settings.eyeLevelOffset), Math.max(1.4, maxCeilingY - 0.35));

  if (settings.zoomOutMode) {
    const back = out.clone().sub(lookAt);
    if (back.lengthSq() > 1e-4) {
      back.normalize();
      out.addScaledVector(back, 0.85);
      out.y = Math.min(Math.max(0.75, out.y), Math.max(1.4, maxCeilingY - 0.35));
    }
  }
  return out;
}

export interface WalkthroughState {
  active: boolean;
  paused: boolean;
  completed: boolean;
  enteredInterior: boolean;
  stageIndex: number;
  stageCount: number;
  stageId: string;
  labelKey: string;
  roomType?: string;
  progress: number;
  settings: WalkthroughSettings;
}

const FACE_OUT: Record<WalkthroughRoomFace, { x: number; z: number }> = {
  front: { x: 0, z: 1 },
  back: { x: 0, z: -1 },
  left: { x: -1, z: 0 },
  right: { x: 1, z: 0 }
};

/** Wall the living-area camera would be staring at (outward normal toward the house centre). */
function wallFacingCentre(dirToCenter: THREE.Vector2): WalkthroughRoomFace {
  if (Math.abs(dirToCenter.x) >= Math.abs(dirToCenter.y)) {
    return dirToCenter.x >= 0 ? 'right' : 'left';
  }
  return dirToCenter.y >= 0 ? 'front' : 'back';
}

/**
 * Open rooms (kitchen) stay framed from the living area.
 * A closed room whose centre-facing wall is blank (bathroom) is shot through its doorway
 * so the flyby shows the fixtures instead of the partition.
 */
function groundRoomShot(
  room: WalkthroughRoomInfo,
  shell: WalkthroughPlanInput['shell'],
  outward: THREE.Vector3
): { position: THREE.Vector3; lookAt: THREE.Vector3 } {
  const roomWorldX = shell.x + room.x;
  const roomWorldZ = shell.z + room.z;
  const dirToCenter = new THREE.Vector2(shell.x - roomWorldX, shell.z - roomWorldZ);
  if (dirToCenter.lengthSq() < 0.04) dirToCenter.set(outward.x, outward.z);
  dirToCenter.normalize();

  const door = room.doorSide;
  if (door && room.wallsVisible !== false) {
    return doorwayShot(room, shell, door, roomWorldX, roomWorldZ);
  }
  const facing = wallFacingCentre(dirToCenter);
  const facingIsWall = room.wallsVisible !== false && room.open?.[facing] === false;
  if (door && facingIsWall && facing !== door) {
    return doorwayShot(room, shell, door, roomWorldX, roomWorldZ);
  }

  const standDist = Math.max(1.0, Math.min(2.1, Math.max(room.w, room.d) * 0.65));
  const camXZ = clampInside(
    roomWorldX + dirToCenter.x * standDist,
    roomWorldZ + dirToCenter.y * standDist,
    shell,
    0.55
  );
  return {
    position: new THREE.Vector3(camXZ.x, 1.62, camXZ.z),
    lookAt: new THREE.Vector3(roomWorldX, 1.35, roomWorldZ)
  };
}

function doorwayShot(
  room: WalkthroughRoomInfo,
  shell: WalkthroughPlanInput['shell'],
  door: WalkthroughRoomFace,
  roomWorldX: number,
  roomWorldZ: number
): { position: THREE.Vector3; lookAt: THREE.Vector3 } {
  const out = FACE_OUT[door];
  const half = door === 'left' || door === 'right' ? room.w / 2 : room.d / 2;
  // Stand straight in front of the doorway (not at a diagonal angle into a blank wall)
  // close enough that the 0.8 m doorway frames the entire interior (shower, vanity, toilet).
  const outside = {
    x: roomWorldX + out.x * (half + 0.55),
    z: roomWorldZ + out.z * (half + 0.55)
  };
  const margin = 0.36;
  const insideShell = Math.abs(outside.x - shell.x) <= shell.widthM / 2 - margin
    && Math.abs(outside.z - shell.z) <= shell.depthM / 2 - margin;
  const cam = insideShell
    ? outside
    : {
      x: roomWorldX + out.x * Math.max(0.15, half - 0.15),
      z: roomWorldZ + out.z * Math.max(0.15, half - 0.15)
    };
  return {
    position: new THREE.Vector3(cam.x, 1.56, cam.z),
    lookAt: new THREE.Vector3(
      roomWorldX - out.x * half * 0.4,
      1.12,
      roomWorldZ - out.z * half * 0.4
    )
  };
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

/** Grounded architectural eye height above the standing floor surface (metres). */
export const HUMAN_EYE_HEIGHT_M = 1.52;

/** Very short orbit-target distance so OrbitControls pivots in-place like a person turning their head. */
export const FIRST_PERSON_PIVOT_M = 0.08;

export interface FirstPersonWalkPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  isOnLoft: boolean;
  turnAround: boolean;
}

/**
 * Compute the first-person standing camera position and look-around pivot target
 * when walking to a clicked floor or loft point inside the house.
 * When landing close to an exterior or interior wall while facing into it, turns
 * smoothly around to face back into the open room instead of staring into the wall.
 */
export function computeFirstPersonWalkPose(args: {
  clickedPoint: { x: number; y: number; z: number };
  currentPos: THREE.Vector3;
  currentLookDir: THREE.Vector3;
  shell: { x: number; z: number; widthM: number; depthM: number; heightM: number };
  interiorFloorY: number;
  loftWalkY: number | null;
  eyeLevelOffset: number;
  ceilingYAtPoint?: number | null;
  wallBoxes?: { minX: number; maxX: number; minZ: number; maxZ: number }[];
}): FirstPersonWalkPose {
  const {
    clickedPoint,
    currentPos,
    currentLookDir,
    shell,
    interiorFloorY,
    loftWalkY,
    eyeLevelOffset,
    ceilingYAtPoint,
    wallBoxes
  } = args;

  const clamped = clampInside(clickedPoint.x, clickedPoint.z, shell, 0.38);
  const isOnLoft = loftWalkY != null && clickedPoint.y >= loftWalkY - 0.35;
  const floorY = isOnLoft && loftWalkY != null ? loftWalkY : interiorFloorY;

  // Grounded standing eye height: 1.52 m above ground floor (or up to 1.32 m on loft),
  // strictly clamped below the actual ceiling so the camera never floats into rafters/loft joists.
  const nominalEyeOffset = isOnLoft ? Math.min(HUMAN_EYE_HEIGHT_M, 1.32) : HUMAN_EYE_HEIGHT_M;
  const ceilingCap = typeof ceilingYAtPoint === 'number' && Number.isFinite(ceilingYAtPoint)
    ? ceilingYAtPoint - 0.25
    : (isOnLoft
      ? Math.max(floorY + 0.8, shell.heightM - 0.75)
      : Math.max(floorY + 1.15, (loftWalkY != null ? loftWalkY - 0.45 : shell.heightM - 0.55)));
  const rawEyeY = floorY + nominalEyeOffset + eyeLevelOffset;
  const eyeY = Math.min(Math.max(floorY + 0.7, rawEyeY), Math.max(floorY + 0.7, ceilingCap));

  const position = new THREE.Vector3(clamped.x, eyeY, clamped.z);

  // Face horizontally in the direction of travel if moving more than 0.35 m; otherwise keep current gaze
  const travel = new THREE.Vector3(clamped.x - currentPos.x, 0, clamped.z - currentPos.z);
  const lookDir = travel.lengthSq() > 0.12
    ? travel.normalize()
    : new THREE.Vector3(currentLookDir.x, Math.max(-0.45, Math.min(0.45, currentLookDir.y)), currentLookDir.z).normalize();

  // If landing close to an exterior or interior wall while facing into it, turn around to face the room
  const wallProximity = 0.9;
  const away = new THREE.Vector3(0, 0, 0);
  const addAway = (nx: number, nz: number, dist: number) => {
    if (dist >= 0 && dist < wallProximity) {
      const weight = 1 - dist / wallProximity;
      away.x += nx * weight;
      away.z += nz * weight;
    }
  };
  const extMinX = shell.x - shell.widthM / 2 + 0.18;
  const extMaxX = shell.x + shell.widthM / 2 - 0.18;
  const extMinZ = shell.z - shell.depthM / 2 + 0.18;
  const extMaxZ = shell.z + shell.depthM / 2 - 0.18;
  addAway(1, 0, clamped.x - extMinX);
  addAway(-1, 0, extMaxX - clamped.x);
  addAway(0, 1, clamped.z - extMinZ);
  addAway(0, -1, extMaxZ - clamped.z);

  if (wallBoxes) {
    for (const b of wallBoxes) {
      const inside = clamped.x > b.minX && clamped.x < b.maxX && clamped.z > b.minZ && clamped.z < b.maxZ;
      if (inside) {
        addAway(1, 0, clamped.x - b.minX);
        addAway(-1, 0, b.maxX - clamped.x);
        addAway(0, 1, clamped.z - b.minZ);
        addAway(0, -1, b.maxZ - clamped.z);
      } else {
        if (clamped.x >= b.minX - 0.25 && clamped.x <= b.maxX + 0.25) {
          addAway(0, -1, b.minZ - clamped.z);
          addAway(0, 1, clamped.z - b.maxZ);
        }
        if (clamped.z >= b.minZ - 0.25 && clamped.z <= b.maxZ + 0.25) {
          addAway(-1, 0, b.minX - clamped.x);
          addAway(1, 0, clamped.x - b.maxX);
        }
      }
    }
  }

  let turnAround = false;
  if (away.lengthSq() > 1e-4) {
    away.normalize();
    const dot = lookDir.x * away.x + lookDir.z * away.z;
    if (dot < 0.25) {
      lookDir.set(away.x, 0, away.z);
      turnAround = true;
    }
  }

  const target = position.clone().addScaledVector(lookDir, FIRST_PERSON_PIVOT_M);
  return { position, target, isOnLoft, turnAround };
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

  const eyeY = 0.3 + HUMAN_EYE_HEIGHT_M;
  const stages: WalkthroughStage[] = [];

  // 1. Approach outside the door
  const approachPos = new THREE.Vector3(
    doorPos.x + n.x * 2.6,
    eyeY,
    doorPos.z + n.z * 2.6
  );
  const doorTarget = new THREE.Vector3(doorPos.x, eyeY - 0.12, doorPos.z);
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
    const shot = groundRoomShot(room, shell, n);
    stages.push({
      id: `room-${room.id}`,
      labelKey: 'walkthrough.viewingRoom',
      roomType: room.type,
      durationMs: 1900,
      doorOpen: 0.25,
      position: shot.position,
      lookAt: shot.lookAt
    });
  }

  // 4b. Open connected sauna door from inside the house and showcase the sauna interior
  if (input.sauna) {
    const { slotId, doorPos: sDoor, intoSaunaNormal, saunaCenter, saunaFloorY } = input.sauna;
    const sn = new THREE.Vector3(intoSaunaNormal.x, 0, intoSaunaNormal.z);
    if (sn.lengthSq() < 1e-6) sn.set(0, 0, -1);
    sn.normalize();
    const saunaEyeY = saunaFloorY + HUMAN_EYE_HEIGHT_M;
    const approachSaunaXZ = clampInside(
      sDoor.x - sn.x * 1.15,
      sDoor.z - sn.z * 1.15,
      shell,
      0.42
    );
    stages.push({
      id: 'sauna-open',
      labelKey: 'walkthrough.openingSauna',
      durationMs: 1500,
      doorOpen: 0,
      saunaDoorSlotId: slotId,
      saunaDoorOpen: 0.92,
      position: new THREE.Vector3(approachSaunaXZ.x, eyeY, approachSaunaXZ.z),
      lookAt: new THREE.Vector3(saunaCenter.x, saunaFloorY + 1.05, saunaCenter.z)
    });

    const insideSaunaPos = new THREE.Vector3(
      sDoor.x + sn.x * 0.42,
      saunaEyeY,
      sDoor.z + sn.z * 0.42
    );
    stages.push({
      id: 'sauna-view',
      labelKey: 'walkthrough.viewingSauna',
      durationMs: 2100,
      doorOpen: 0,
      saunaDoorSlotId: slotId,
      saunaDoorOpen: 0.92,
      position: insideSaunaPos,
      lookAt: new THREE.Vector3(saunaCenter.x, saunaFloorY + 1.0, saunaCenter.z)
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

    const openXZ = clampInside(
      shell.x + (shell.x - loftCenterX) * 0.65,
      shell.z + (shell.z - loftCenterZ) * 0.65,
      shell,
      0.6
    );

    const stair = input.stair;
    let stairFoot: THREE.Vector3 | null = null;
    let stairLanding: THREE.Vector3 | null = null;
    let stairTreads = 10;

    if (stair) {
      const sdx = stair.top.x - stair.bottom.x;
      const sdz = stair.top.z - stair.bottom.z;
      const sRun = Math.hypot(sdx, sdz) || 1;
      const climbX = sdx / sRun;
      const climbZ = sdz / sRun;
      const stairRise = Math.abs(stair.top.y - stair.bottom.y);
      stairTreads = Math.max(8, Math.min(15, Math.round(stairRise / 0.2)));

      const footClamped = clampInside(
        stair.bottom.x - climbX * 0.45,
        stair.bottom.z - climbZ * 0.45,
        shell,
        0.38
      );
      stairFoot = new THREE.Vector3(footClamped.x, eyeY, footClamped.z);

      let landX = stair.top.x + climbX * 0.48;
      let landZ = stair.top.z + climbZ * 0.48;
      if (loftBounds) {
        const minX = shell.x + loftBounds.minX + 0.35;
        const maxX = shell.x + loftBounds.maxX - 0.35;
        const minZ = shell.z + loftBounds.minZ + 0.35;
        const maxZ = shell.z + loftBounds.maxZ - 0.35;
        if (minX <= maxX) landX = Math.min(maxX, Math.max(minX, landX));
        if (minZ <= maxZ) landZ = Math.min(maxZ, Math.max(minZ, landZ));
      }
      stairLanding = new THREE.Vector3(landX, loftCamY, landZ);

      // 5a. Walk to the foot of the stairs looking up toward the loft
      stages.push({
        id: 'loft-stair-approach',
        labelKey: 'walkthrough.ascendingLoft',
        durationMs: 1200,
        doorOpen: 0,
        position: stairFoot.clone(),
        lookAt: new THREE.Vector3(stair.top.x + climbX * 0.35, loftCamY + 0.15, stair.top.z + climbZ * 0.35)
      });

      // 5b. Climb step-by-step up the staircase onto the loft landing
      stages.push({
        id: 'loft-ascent',
        labelKey: 'walkthrough.ascendingLoft',
        durationMs: Math.min(2200, Math.max(1450, stairTreads * 145)),
        doorOpen: 0,
        stepCount: stairTreads,
        stepBobM: 0.048,
        position: stairLanding.clone(),
        lookAt: new THREE.Vector3(loftCenterX, loftWalkY + 0.7, loftCenterZ)
      });
    } else {
      // Fallback when no staircase is present: rise from the open double-height area
      stages.push({
        id: 'loft-ascent',
        labelKey: 'walkthrough.ascendingLoft',
        durationMs: 2100,
        doorOpen: 0,
        position: new THREE.Vector3(openXZ.x, loftCamY, openXZ.z),
        lookAt: new THREE.Vector3(loftCenterX, loftWalkY + 0.65, loftCenterZ)
      });
    }

    // 5c. Sweep onto the loft deck and show loft rooms (or look back over the open room)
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

    // 5d. Walk back down the stairs to the ground floor before settling
    if (stairFoot && stairLanding) {
      stages.push({
        id: 'loft-stair-top',
        labelKey: 'walkthrough.onLoft',
        durationMs: 950,
        doorOpen: 0,
        position: stairLanding.clone(),
        lookAt: new THREE.Vector3(stairFoot.x, eyeY - 0.15, stairFoot.z)
      });
      stages.push({
        id: 'loft-descent',
        labelKey: 'walkthrough.tourComplete',
        durationMs: Math.min(1900, Math.max(1300, stairTreads * 130)),
        doorOpen: 0.2,
        stepCount: stairTreads,
        stepBobM: 0.042,
        position: stairFoot.clone(),
        lookAt: new THREE.Vector3(shell.x, 1.65, shell.z)
      });
    }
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

export interface WalkZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WalkObstacleCircle {
  x: number;
  z: number;
  radius: number;
}

export interface FirstPersonKeyboardMoveInput {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  shell: { x: number; z: number; widthM: number; depthM: number };
  wallMarginM: number;
  /** Optional extra walkable interior zones (e.g. an open connected sauna & doorway corridor). */
  extraWalkZones?: WalkZone[];
  blockedCircles?: WalkObstacleCircle[];
  /** +1 = forward (ArrowUp), -1 = backward (ArrowDown), 0 = stationary */
  forwardInput: number;
  /** +1 = turn left / CCW (ArrowLeft), -1 = turn right / CW (ArrowRight), 0 = straight */
  turnInput: number;
  dtSec: number;
  moveSpeedMps?: number;
  turnSpeedRadPerSec?: number;
  pivotDistance?: number;
}

function pointInWalkZone(x: number, z: number, zone: WalkZone): boolean {
  return x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ;
}

/**
 * Pure first-person keyboard navigation step for desktop arrow-key walking:
 * - ArrowUp / ArrowDown: move forward / backward along the horizontal look direction
 * - ArrowLeft / ArrowRight: turn left / right in place around the viewer's eye
 * Position stays clamped inside the house shell (plus any open connected sauna zones)
 * and preserves current floor/loft eye height.
 */
export function stepFirstPersonKeyboardMove(input: FirstPersonKeyboardMoveInput): {
  position: THREE.Vector3;
  target: THREE.Vector3;
} {
  const dt = Math.min(0.05, Math.max(0, input.dtSec));
  const moveSpeed = input.moveSpeedMps ?? 2.2;
  const turnSpeed = input.turnSpeedRadPerSec ?? 1.65;
  const pivot = input.pivotDistance ?? FIRST_PERSON_PIVOT_M;

  let dx = input.target.x - input.position.x;
  let dy = input.target.y - input.position.y;
  let dz = input.target.z - input.position.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) {
    dx = 0;
    dy = 0;
    dz = -1;
  } else {
    dx /= len;
    dy /= len;
    dz /= len;
  }

  if (input.turnInput !== 0 && dt > 0) {
    const yaw = input.turnInput * turnSpeed * dt;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const rx = dx * cos + dz * sin;
    const rz = -dx * sin + dz * cos;
    dx = rx;
    dz = rz;
  }

  let nextX = input.position.x;
  let nextZ = input.position.z;
  const horizLen = Math.hypot(dx, dz);
  if (input.forwardInput !== 0 && dt > 0 && horizLen > 1e-4) {
    const step = input.forwardInput * moveSpeed * dt;
    const maxX = Math.max(0.2, input.shell.widthM / 2 - input.wallMarginM);
    const maxZ = Math.max(0.2, input.shell.depthM / 2 - input.wallMarginM);
    const houseZone: WalkZone = {
      minX: input.shell.x - maxX,
      maxX: input.shell.x + maxX,
      minZ: input.shell.z - maxZ,
      maxZ: input.shell.z + maxZ
    };
    const propX = nextX + (dx / horizLen) * step;
    const propZ = nextZ + (dz / horizLen) * step;
    const extras = input.extraWalkZones;

    if (!extras || extras.length === 0) {
      nextX = Math.min(houseZone.maxX, Math.max(houseZone.minX, propX));
      nextZ = Math.min(houseZone.maxZ, Math.max(houseZone.minZ, propZ));
    } else {
      const zones = [houseZone, ...extras];
      const inAny = (x: number, z: number) => zones.some((zone) => pointInWalkZone(x, z, zone))
        && !(input.blockedCircles ?? []).some((circle) => Math.hypot(x - circle.x, z - circle.z) < circle.radius);
      if (inAny(propX, propZ)) {
        nextX = propX;
        nextZ = propZ;
      } else if (inAny(propX, nextZ)) {
        nextX = propX;
      } else if (inAny(nextX, propZ)) {
        nextZ = propZ;
      } else {
        const curZone = zones.find((zone) => pointInWalkZone(nextX, nextZ, zone)) ?? houseZone;
        const clampedX = Math.min(curZone.maxX, Math.max(curZone.minX, propX));
        const clampedZ = Math.min(curZone.maxZ, Math.max(curZone.minZ, propZ));
        if (inAny(clampedX, clampedZ)) {
          nextX = clampedX;
          nextZ = clampedZ;
        }
      }
    }
  }

  const nextPos = new THREE.Vector3(nextX, input.position.y, nextZ);
  const nextTarget = new THREE.Vector3(
    nextX + dx * pivot,
    input.position.y + dy * pivot,
    nextZ + dz * pivot
  );
  return { position: nextPos, target: nextTarget };
}

export interface WorldStairFlight {
  bottom: { x: number; y: number; z: number };
  top: { x: number; y: number; z: number };
  width: number;
}

export interface WalkFlightSegment {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromYaw: number;
  toYaw: number;
  fromPitch: number;
  toPitch: number;
  duration: number;
  stepCount: number;
  stepBobM: number;
  turnAround: boolean;
}

/**
 * Build a multi-segment first-person animation that walks to the stair entry,
 * climbs/descends step-by-step along the staircase slope with a realistic tread cadence,
 * and steps onto the destination floor/loft.
 */
export function buildStairClimbPath(args: {
  fromPos: { x: number; y: number; z: number };
  fromLookDir: { x: number; y: number; z: number };
  toPos: { x: number; y: number; z: number };
  finalLookDir?: { x: number; y: number; z: number };
  stair: WorldStairFlight;
  direction: 'up' | 'down';
  groundEyeY: number;
  loftEyeY: number;
  landingPoint?: { x: number; z: number };
  turnAroundAtEnd?: boolean;
}): WalkFlightSegment[] {
  const {
    fromPos,
    fromLookDir,
    toPos,
    finalLookDir,
    stair,
    direction,
    groundEyeY,
    loftEyeY,
    landingPoint,
    turnAroundAtEnd
  } = args;

  const dx = stair.top.x - stair.bottom.x;
  const dz = stair.top.z - stair.bottom.z;
  const horizRun = Math.hypot(dx, dz) || 1;
  const climbX = dx / horizRun;
  const climbZ = dz / horizRun;
  const climbYaw = Math.atan2(climbX, climbZ);
  const descendYaw = Math.atan2(-climbX, -climbZ);

  const footPos = new THREE.Vector3(
    stair.bottom.x - climbX * 0.42,
    groundEyeY,
    stair.bottom.z - climbZ * 0.42
  );
  const topPos = new THREE.Vector3(
    landingPoint ? landingPoint.x : stair.top.x + climbX * 0.45,
    loftEyeY,
    landingPoint ? landingPoint.z : stair.top.z + climbZ * 0.45
  );

  const startVec = new THREE.Vector3(fromPos.x, fromPos.y, fromPos.z);
  const endVec = new THREE.Vector3(toPos.x, toPos.y, toPos.z);
  let curPos = startVec.clone();
  let curYaw = Math.atan2(fromLookDir.x, fromLookDir.z);
  let curPitch = Math.atan2(fromLookDir.y, Math.hypot(fromLookDir.x, fromLookDir.z) || 1);

  const segments: WalkFlightSegment[] = [];
  const stairStart = direction === 'up' ? footPos : topPos;
  const stairEnd = direction === 'up' ? topPos : footPos;
  const stairYaw = direction === 'up' ? climbYaw : descendYaw;
  const stairStartPitch = direction === 'up' ? 0.22 : -0.22;

  // 1. Walk to the foot/top of the stairs if not already standing there
  const approachDist = Math.hypot(stairStart.x - curPos.x, stairStart.z - curPos.z);
  if (approachDist > 0.28) {
    const approachYaw = Math.atan2(stairStart.x - curPos.x, stairStart.z - curPos.z);
    segments.push({
      fromPos: curPos.clone(),
      toPos: stairStart.clone(),
      fromYaw: curYaw,
      toYaw: approachDist > 0.7 ? approachYaw : stairYaw,
      fromPitch: curPitch,
      toPitch: stairStartPitch * 0.5,
      duration: Math.min(1050, Math.max(360, approachDist * 300)),
      stepCount: Math.max(2, Math.round(approachDist / 0.6)),
      stepBobM: 0.028,
      turnAround: false
    });
    curPos = stairStart.clone();
    curYaw = approachDist > 0.7 ? approachYaw : stairYaw;
    curPitch = stairStartPitch * 0.5;
  }

  // 2. Step-by-step climb or descent along the staircase slope
  const rise = Math.abs(stair.top.y - stair.bottom.y);
  const treadSteps = Math.max(8, Math.min(15, Math.round(rise / 0.2)));
  const climbDuration = Math.min(2100, Math.max(1250, treadSteps * 135));
  segments.push({
    fromPos: curPos.clone(),
    toPos: stairEnd.clone(),
    fromYaw: curYaw,
    toYaw: stairYaw,
    fromPitch: curPitch,
    toPitch: stairStartPitch,
    duration: climbDuration,
    stepCount: treadSteps,
    stepBobM: 0.048,
    turnAround: false
  });
  curPos = stairEnd.clone();
  curYaw = stairYaw;
  curPitch = stairStartPitch;

  // 3. Step off the landing onto the destination point and settle gaze horizontally
  const exitDist = Math.hypot(endVec.x - curPos.x, endVec.z - curPos.z);
  const resolvedFinalYaw = finalLookDir && Math.hypot(finalLookDir.x, finalLookDir.z) > 1e-4
    ? Math.atan2(finalLookDir.x, finalLookDir.z)
    : (exitDist > 0.25 ? Math.atan2(endVec.x - curPos.x, endVec.z - curPos.z) : stairYaw);
  if (exitDist > 0.22) {
    segments.push({
      fromPos: curPos.clone(),
      toPos: endVec.clone(),
      fromYaw: curYaw,
      toYaw: resolvedFinalYaw,
      fromPitch: curPitch,
      toPitch: 0,
      duration: Math.min(1050, Math.max(360, exitDist * 280) + (turnAroundAtEnd ? 300 : 0)),
      stepCount: Math.max(2, Math.round(exitDist / 0.6)),
      stepBobM: 0.028,
      turnAround: Boolean(turnAroundAtEnd)
    });
  } else {
    // Short level-out settle onto the landing so pitch returns smoothly to eye level
    segments.push({
      fromPos: curPos.clone(),
      toPos: endVec.clone(),
      fromYaw: curYaw,
      toYaw: resolvedFinalYaw,
      fromPitch: curPitch,
      toPitch: 0,
      duration: 280,
      stepCount: 1,
      stepBobM: 0.015,
      turnAround: Boolean(turnAroundAtEnd)
    });
  }

  return segments;
}

/**
 * Detect when keyboard arrow-key walking approaches the foot or top of the loft stairs
 * while moving toward the stairs, returning 'up' or 'down' to trigger the stair animation.
 */
export function detectKeyboardStairTrigger(args: {
  position: { x: number; y: number; z: number };
  forwardDir: { x: number; z: number };
  forwardInput: number;
  stair: WorldStairFlight;
  isOnLoft: boolean;
}): 'up' | 'down' | null {
  const { position, forwardDir, forwardInput, stair, isOnLoft } = args;
  if (forwardInput === 0) return null;

  const fLen = Math.hypot(forwardDir.x, forwardDir.z);
  if (fLen < 1e-4) return null;
  const moveSign = forwardInput > 0 ? 1 : -1;
  const moveX = (forwardDir.x / fLen) * moveSign;
  const moveZ = (forwardDir.z / fLen) * moveSign;

  const dx = stair.top.x - stair.bottom.x;
  const dz = stair.top.z - stair.bottom.z;
  const run = Math.hypot(dx, dz);
  if (run < 0.4) return null;
  const climbX = dx / run;
  const climbZ = dz / run;
  // Perpendicular unit vector across stair width
  const sideX = -climbZ;
  const sideZ = climbX;
  const lateralLimit = stair.width * 0.75 + 0.35;

  if (!isOnLoft) {
    const relX = position.x - stair.bottom.x;
    const relZ = position.z - stair.bottom.z;
    const along = relX * climbX + relZ * climbZ;
    const lateral = Math.abs(relX * sideX + relZ * sideZ);
    const dot = moveX * climbX + moveZ * climbZ;
    if (along >= -0.85 && along <= 0.85 && lateral <= lateralLimit && dot > 0.35) {
      return 'up';
    }
    return null;
  }

  const relX = position.x - stair.top.x;
  const relZ = position.z - stair.top.z;
  const alongDown = relX * -climbX + relZ * -climbZ;
  const lateral = Math.abs(relX * sideX + relZ * sideZ);
  const dotDown = moveX * -climbX + moveZ * -climbZ;
  if (alongDown >= -0.85 && alongDown <= 0.85 && lateral <= lateralLimit && dotDown > 0.35) {
    return 'down';
  }
  return null;
}
