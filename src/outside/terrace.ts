/** Decks around the house. One terrace per side, each with its own size and roof. */

export const TERRACE_SIDES = ['front', 'right', 'back', 'left'] as const;
export type TerraceSide = (typeof TERRACE_SIDES)[number];

/** How far the deck sticks out, in metres. Preset standard sizes. */
export const TERRACE_DEPTHS = [1.2, 1.8, 2.4, 3, 5] as const;
export type StandardTerraceDepth = (typeof TERRACE_DEPTHS)[number];

export const MIN_TERRACE_DEPTH = 0.8;
export const MAX_TERRACE_DEPTH = 6.0;

/**
 * Swedish structural timber standard for an open terrace roof (altantak):
 * max unsupported C24 rafter span is 3.6 m (45×170 mm @ cc 600 mm),
 * with minimum 2.10 m clear headroom under the outer carrier beam (BBR).
 */
export const MAX_TERRACE_ROOF_DEPTH_M = 3.6;
export const MIN_TERRACE_ROOF_HEADROOM_M = 2.1;
export const TERRACE_ROOF_PITCH_DEG = 5;

export interface TerraceRoofSpec {
  depth: number;
  pitchRad: number;
  wallY: number;
  outerY: number;
  rafterHeight: number;
  beamWidth: number;
  beamHeight: number;
  postWidth: number;
}

/**
 * Clamp terrace roof depth and size structural members (rafters, carrier beam,
 * posts) per Swedish timber building standards (Svenskt Trä / BBR).
 * Deeper sun decks (> 3.6 m) keep the roof over the inner covered zone and leave
 * the outer deck open.
 */
export function terraceRoofSpec(
  deckDepth: number,
  doorHeadY: number,
  deckTopY: number
): TerraceRoofSpec {
  const pitchRad = (TERRACE_ROOF_PITCH_DEG * Math.PI) / 180;
  const sinPitch = Math.sin(pitchRad);
  const clampedRaw = Math.min(Math.max(MIN_TERRACE_DEPTH, deckDepth), MAX_TERRACE_ROOF_DEPTH_M);
  const heavySpan = clampedRaw > 2.4;
  const rafterHeight = heavySpan ? 0.17 : 0.145;
  const beamHeight = heavySpan ? 0.17 : 0.145;
  const beamWidth = 0.09;
  const postWidth = heavySpan ? 0.115 : 0.095;

  // Anchor wall plate above the door head with enough height to keep >= 2.10 m clear headroom at the eave
  const wallY = Math.max(doorHeadY + 0.32, deckTopY + MIN_TERRACE_ROOF_HEADROOM_M + beamHeight * 0.65 + sinPitch * clampedRaw);
  const drop = sinPitch * clampedRaw;
  const outerY = wallY - drop;

  return {
    depth: Math.round(clampedRaw * 100) / 100,
    pitchRad,
    wallY,
    outerY,
    rafterHeight,
    beamWidth,
    beamHeight,
    postWidth
  };
}

/** Terrace depth in metres (standard preset or custom within [0.8, 6.0]). */
export type TerraceDepth = number;

/** By the door, or along the whole wall. */
export type TerraceSpan = 'door' | 'full';
export type TerraceRoofStyle = 'solid' | 'pergola';

/** Cabin on the terrace. Hot tub is a separate `hotTub` flag so both can coexist. */
export type TerraceBuilding = 'none' | 'sauna' | 'shed';
export const TERRACE_BUILDINGS = ['none', 'sauna', 'shed'] as const;

export type TerraceBuildingPlacement = 'left' | 'right';
export const TERRACE_BUILDING_PLACEMENTS = ['left', 'right'] as const;

/** Mono-pitch, a 3° low roof, or a gable. */
export type TerraceBuildingRoof = 'pulpet' | 'low' | 'gable';
export const TERRACE_BUILDING_ROOFS = ['pulpet', 'low', 'gable'] as const;

/** Quarter turns of the sauna room. 0 keeps the benches against the house. */
export const SAUNA_TURNS = [0, 1, 2, 3] as const;
export type SaunaTurn = (typeof SAUNA_TURNS)[number];
export type CabinWall = 'house' | 'yard' | 'left' | 'right';

export type SaunaColor = 'natural' | 'svart' | 'falurod' | 'gra' | 'vit' | 'match';
export const SAUNA_COLORS = ['natural', 'svart', 'falurod', 'gra', 'vit', 'match'] as const;

export type SaunaDoor = 'glass' | 'lervik' | 'stehag' | 'solid';
export const SAUNA_DOORS = ['glass', 'lervik', 'stehag', 'solid'] as const;

/** Which cabin wall gets the primary sauna door. */
export type SaunaDoorWall = 'house' | 'left' | 'right' | 'yard';
export const SAUNA_DOOR_WALLS = ['house', 'left', 'right', 'yard'] as const;

export type SaunaWindow = 'panorama' | 'standard' | 'sprojat' | 'frost' | 'none';
export const SAUNA_WINDOWS = ['panorama', 'standard', 'sprojat', 'frost', 'none'] as const;

export type SaunaWindowPlacement = 'yard' | 'side' | 'both' | 'none';
export const SAUNA_WINDOW_PLACEMENTS = ['yard', 'side', 'both', 'none'] as const;

export type SaunaSize = 'compact' | 'standard' | 'large';
export const SAUNA_SIZES = ['compact', 'standard', 'large'] as const;

export type SaunaWindowSize = 'compact' | 'standard' | 'large';
export const SAUNA_WINDOW_SIZES = ['compact', 'standard', 'large'] as const;

const SAUNA_WALLS: CabinWall[] = ['house', 'left', 'yard', 'right'];

/** Benches, window, and door stay one room and step clockwise together. */
export function saunaFacing(turn: number, doorOnRight: boolean): { bench: CabinWall; window: CabinWall; door: CabinWall } {
  const steps = ((Math.trunc(turn) % 4) + 4) % 4;
  return {
    bench: SAUNA_WALLS[steps],
    window: SAUNA_WALLS[(steps + 2) % 4],
    door: SAUNA_WALLS[(steps + (doorOnRight ? 3 : 1)) % 4]
  };
}

function oppositeCabinWall(wall: CabinWall): CabinWall {
  if (wall === 'house') return 'yard';
  if (wall === 'yard') return 'house';
  if (wall === 'left') return 'right';
  return 'left';
}

function wallsAdjacentTo(wall: CabinWall): CabinWall[] {
  if (wall === 'house' || wall === 'yard') return ['left', 'right'];
  return ['house', 'yard'];
}

/**
 * Heater UV in the cabin plan: u 0 = left … 1 = right, v 0 = house … 1 = yard.
 * Sits in the window-wall corner opposite the benches, never in front of the door.
 */
export function saunaHeaterUV(facing: {
  bench: CabinWall;
  window: CabinWall;
  door: CabinWall;
}): { u: number; v: number } {
  const inset = 0.16;
  const at = (wall: CabinWall): { u?: number; v?: number } => {
    if (wall === 'house') return { v: inset };
    if (wall === 'yard') return { v: 1 - inset };
    if (wall === 'left') return { u: inset };
    return { u: 1 - inset };
  };

  const adjacent = wallsAdjacentTo(facing.window);
  // Prefer opposite the benches; never pick the door wall when another edge exists.
  const side =
    adjacent.find((wall) => wall === oppositeCabinWall(facing.bench) && wall !== facing.door)
    ?? adjacent.find((wall) => wall !== facing.door)
    ?? adjacent[0]!;

  const windowEdge = at(facing.window);
  const sideEdge = at(side);
  return {
    u: windowEdge.u ?? sideEdge.u ?? 0.5,
    v: windowEdge.v ?? sideEdge.v ?? 0.5
  };
}

export interface HouseTerrace {
  side: TerraceSide;
  depth: TerraceDepth;
  span: TerraceSpan;
  roof: boolean;
  /** Open timber pergola or the existing covered terrace roof. */
  roofStyle?: TerraceRoofStyle;
  building?: TerraceBuilding;
  /** Round cedar hot tub on the deck; independent of sauna/shed. */
  hotTub?: boolean;
  buildingPlacement?: TerraceBuildingPlacement;
  buildingRoof?: TerraceBuildingRoof;
  /** Quarter turns of a sauna interior. Missing means the benches face the yard. */
  buildingTurn?: SaunaTurn;
  /** Exterior facade color/material of the sauna cabin */
  buildingColor?: SaunaColor;
  /** Door model choice for the sauna */
  buildingDoor?: SaunaDoor;
  /** Cabin wall for the primary sauna door. */
  buildingDoorWall?: SaunaDoorWall;
  /** Second door on the yard wall (when the primary door is elsewhere). */
  buildingYardDoor?: boolean;
  /** Window style choice for the sauna */
  buildingWindow?: SaunaWindow;
  /** Which wall(s) have windows */
  buildingWindowPlacement?: SaunaWindowPlacement;
  /** Overall footprint size of the sauna cabin */
  buildingSize?: SaunaSize;
  /** Size scaling of the sauna window */
  buildingWindowSize?: SaunaWindowSize;
}

export interface TerraceAdditionSlot {
  bX: number;
  bW: number;
  bD: number;
  isLeft: boolean;
}

export interface TerraceAdditionLayout {
  cabin: TerraceAdditionSlot | null;
  hotTub: TerraceAdditionSlot | null;
  roofW: number;
  roofAlong: number;
  hasAddition: boolean;
}

function cabinTargetSize(building: TerraceBuilding | undefined, size?: SaunaSize): { w: number; d: number } | null {
  if (building === 'sauna') {
    if (size === 'compact') return { w: 2.15, d: 1.75 };
    if (size === 'large') return { w: 3.05, d: 2.4 };
    return { w: 2.65, d: 2.15 };
  }
  if (building === 'shed') return { w: 2.2, d: 2.0 };
  return null;
}

/** Footprint deep enough for a 1 m wall gap plus a ~2 m tub. */
export const HOT_TUB_MIN_DEPTH_M = 3.2;
const HOT_TUB_TARGET = { w: 2.2, d: HOT_TUB_MIN_DEPTH_M };

function slotAlong(along: number, width: number, bW: number, isLeft: boolean): number {
  return isLeft ? along - width / 2 + bW / 2 : along + width / 2 - bW / 2;
}

function fitFootprint(
  width: number,
  depth: number,
  target: { w: number; d: number }
): { bW: number; bD: number } {
  return {
    bW: Math.min(width * 0.85, Math.max(1.3, target.w)),
    bD: Math.min(depth, Math.max(1.5, target.d))
  };
}

/**
 * Place cabin and/or hot tub on a terrace. Placement picks the cabin side when
 * a cabin is present; the tub takes the opposite end. Alone, the tub uses placement.
 */
export function terraceAdditionLayout(options: {
  along: number;
  width: number;
  depth: number;
  building?: TerraceBuilding;
  buildingSize?: SaunaSize;
  buildingPlacement?: TerraceBuildingPlacement;
  hotTub?: boolean;
}): TerraceAdditionLayout {
  const { along, width, depth } = options;
  const cabinTarget = cabinTargetSize(options.building, options.buildingSize);
  const hasCabin = cabinTarget != null;
  const hasHotTub = options.hotTub === true;
  const preferredLeft = options.buildingPlacement === 'left';

  let cabin: TerraceAdditionSlot | null = null;
  let hotTub: TerraceAdditionSlot | null = null;

  if (hasCabin && cabinTarget) {
    const cabinLeft = preferredLeft;
    const { bW, bD } = fitFootprint(width, depth, cabinTarget);
    cabin = { bX: slotAlong(along, width, bW, cabinLeft), bW, bD, isLeft: cabinLeft };
  }

  if (hasHotTub) {
    const tubLeft = hasCabin ? !preferredLeft : preferredLeft;
    const { bW, bD } = fitFootprint(width, depth, HOT_TUB_TARGET);
    hotTub = { bX: slotAlong(along, width, bW, tubLeft), bW, bD, isLeft: tubLeft };
  }

  const hasAddition = cabin != null || hotTub != null;
  if (!hasAddition) {
    return { cabin: null, hotTub: null, roofW: width, roofAlong: along, hasAddition: false };
  }

  const leftRight = cabin?.isLeft ? cabin : hotTub?.isLeft ? hotTub : null;
  const rightSlot = cabin && !cabin.isLeft ? cabin : hotTub && !hotTub.isLeft ? hotTub : null;
  const freeLeft = leftRight ? leftRight.bX + leftRight.bW / 2 : along - width / 2;
  const freeRight = rightSlot ? rightSlot.bX - rightSlot.bW / 2 : along + width / 2;
  const roofW = Math.max(0, freeRight - freeLeft);
  const roofAlong = (freeLeft + freeRight) / 2;

  return { cabin, hotTub, roofW, roofAlong, hasAddition: true };
}

const SAUNA_EAVE_M = 2.05;

export function normalizeBuildingRoof(value: unknown): TerraceBuildingRoof {
  return value === 'low' || value === 'gable' ? value : 'pulpet';
}

export function buildingRoofDegrees(roof: TerraceBuildingRoof): number {
  if (roof === 'low') return 3;
  if (roof === 'gable') return 22;
  return 12;
}

/**
 * Wall-top height above the deck. `t` is 0 against the house and 1 at the yard face.
 * The roof underside uses this same line, so the joint has no gap.
 */
export function buildingWallTop(roof: TerraceBuildingRoof, depth: number, t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  const pitch = (buildingRoofDegrees(roof) * Math.PI) / 180;
  if (roof === 'gable') {
    const rise = (depth / 2) * Math.tan(pitch);
    return SAUNA_EAVE_M + rise * (1 - Math.abs(clamped * 2 - 1));
  }
  return SAUNA_EAVE_M + depth * Math.tan(pitch) * (1 - clamped);
}

export interface TerraceBoardLayout {
  count: number;
  depth: number;
  centers: number[];
}

/**
 * Split a terrace depth into flush boards. A non-zero gap remains available
 * for other uses, but house terraces deliberately pass the zero-gap default so
 * there are no holes at the wall, between boards, at the rim, or at corners.
 */
export function terraceBoardLayout(depth: number, targetDepth = 0.16, gap = 0): TerraceBoardLayout {
  const count = Math.max(1, Math.round((depth + gap) / (targetDepth + gap)));
  const boardDepth = (depth - gap * (count - 1)) / count;
  return {
    count,
    depth: boardDepth,
    centers: Array.from({ length: count }, (_, index) => boardDepth / 2 + index * (boardDepth + gap))
  };
}

const DOOR_DEPTH = 1.8;
const FULL_DEPTH = 2.4;
const DOOR_DECK = 28400;
const ROOF = 14200;
/** Full side at 2.4 m with a roof is the existing 72 600 kr package. */
const FULL_DECK = 58400;

export const SAUNA_BUILDING_PRICE = 48000;
export const SHED_BUILDING_PRICE = 32000;
export const HOT_TUB_BUILDING_PRICE = 42000;

export function terraceBuildingPrice(building?: TerraceBuilding, size?: SaunaSize): number {
  if (building === 'sauna') {
    if (size === 'compact') return 42000;
    if (size === 'large') return 56000;
    return SAUNA_BUILDING_PRICE;
  }
  if (building === 'shed') return SHED_BUILDING_PRICE;
  return 0;
}

export function terracePrice(terrace: HouseTerrace): number {
  const depthScale = terrace.span === 'full' ? terrace.depth / FULL_DEPTH : terrace.depth / DOOR_DEPTH;
  const deck = terrace.span === 'full' ? FULL_DECK : DOOR_DECK;
  const roof = terrace.roof ? ROOF : 0;
  const building = terraceBuildingPrice(terrace.building, terrace.buildingSize);
  const tub = terrace.hotTub ? HOT_TUB_BUILDING_PRICE : 0;
  return Math.round(((deck + roof) * depthScale) / 100) * 100 + building + tub;
}

export function acceptTerraces(value: unknown): HouseTerrace[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const terraces: HouseTerrace[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Partial<HouseTerrace>;
    if (!TERRACE_SIDES.includes(row.side as TerraceSide) || seen.has(row.side as string)) continue;
    seen.add(row.side as string);
    // Legacy saves stored the tub as building: 'hot-tub'; migrate to hotTub.
    const legacyHotTub = (row as { building?: string }).building === 'hot-tub';
    const hotTub = row.hotTub === true || legacyHotTub;
    const building: TerraceBuilding | undefined =
      row.building === 'sauna' || row.building === 'shed'
        ? row.building
        : row.building === 'none'
          ? 'none'
          : undefined;
    const buildingPlacement: TerraceBuildingPlacement | undefined =
      row.buildingPlacement === 'left' || row.buildingPlacement === 'right'
        ? row.buildingPlacement
        : undefined;
    const buildingRoof: TerraceBuildingRoof | undefined =
      row.buildingRoof === 'pulpet' || row.buildingRoof === 'low' || row.buildingRoof === 'gable'
        ? row.buildingRoof
        : undefined;
    const buildingTurn: SaunaTurn | undefined =
      row.buildingTurn === 1 || row.buildingTurn === 2 || row.buildingTurn === 3
        ? row.buildingTurn
        : undefined;
    const buildingColor: SaunaColor | undefined =
      row.buildingColor && SAUNA_COLORS.includes(row.buildingColor as SaunaColor)
        ? (row.buildingColor as SaunaColor)
        : undefined;
    const buildingDoor: SaunaDoor | undefined =
      row.buildingDoor && SAUNA_DOORS.includes(row.buildingDoor as SaunaDoor)
        ? (row.buildingDoor as SaunaDoor)
        : undefined;
    const buildingDoorWall: SaunaDoorWall | undefined =
      row.buildingDoorWall && SAUNA_DOOR_WALLS.includes(row.buildingDoorWall as SaunaDoorWall)
        ? (row.buildingDoorWall as SaunaDoorWall)
        : undefined;
    const buildingYardDoor = row.buildingYardDoor === true;
    const buildingWindow: SaunaWindow | undefined =
      row.buildingWindow && SAUNA_WINDOWS.includes(row.buildingWindow as SaunaWindow)
        ? (row.buildingWindow as SaunaWindow)
        : undefined;
    const buildingWindowPlacement: SaunaWindowPlacement | undefined =
      row.buildingWindowPlacement && SAUNA_WINDOW_PLACEMENTS.includes(row.buildingWindowPlacement as SaunaWindowPlacement)
        ? (row.buildingWindowPlacement as SaunaWindowPlacement)
        : undefined;
    const buildingSize: SaunaSize | undefined =
      row.buildingSize && SAUNA_SIZES.includes(row.buildingSize as SaunaSize)
        ? (row.buildingSize as SaunaSize)
        : undefined;
    const buildingWindowSize: SaunaWindowSize | undefined =
      row.buildingWindowSize && SAUNA_WINDOW_SIZES.includes(row.buildingWindowSize as SaunaWindowSize)
        ? (row.buildingWindowSize as SaunaWindowSize)
        : undefined;
    const rawDepth = typeof row.depth === 'number' && !Number.isNaN(row.depth) ? row.depth : 1.8;
    const depth =
      rawDepth >= MIN_TERRACE_DEPTH && rawDepth <= MAX_TERRACE_DEPTH
        ? Math.round(rawDepth * 10) / 10
        : 1.8;
    terraces.push({
      side: row.side as TerraceSide,
      depth,
      span: row.span === 'full' ? 'full' : 'door',
      roof: row.roof === true,
      ...(row.roofStyle === 'pergola' ? { roofStyle: 'pergola' as const } : {}),
      ...(building ? { building } : {}),
      ...(hotTub ? { hotTub: true } : {}),
      ...(buildingPlacement ? { buildingPlacement } : {}),
      ...(buildingRoof ? { buildingRoof } : {}),
      ...(buildingTurn ? { buildingTurn } : {}),
      ...(buildingColor ? { buildingColor } : {}),
      ...(buildingDoor ? { buildingDoor } : {}),
      ...(buildingDoorWall ? { buildingDoorWall } : {}),
      ...(buildingYardDoor ? { buildingYardDoor: true } : {}),
      ...(buildingWindow ? { buildingWindow } : {}),
      ...(buildingWindowPlacement ? { buildingWindowPlacement } : {}),
      ...(buildingSize ? { buildingSize } : {}),
      ...(buildingWindowSize ? { buildingWindowSize } : {})
    });
    if (terraces.length >= TERRACE_SIDES.length) break;
  }
  return terraces;
}

/** Houses saved before a terrace was its own record. */
export function terracesFromLegacy(data: {
  terrace?: unknown;
  terraceCeiling?: unknown;
  bigTerrace?: unknown;
  terraceSide?: unknown;
}): HouseTerrace[] {
  if (data.bigTerrace === true) {
    const side = TERRACE_SIDES.includes(data.terraceSide as TerraceSide)
      ? (data.terraceSide as TerraceSide)
      : 'front';
    return [{ side, depth: 2.4, span: 'full', roof: true }];
  }
  if (data.terrace === true) {
    return [{ side: 'front', depth: 1.8, span: 'door', roof: data.terraceCeiling === true }];
  }
  return [];
}
