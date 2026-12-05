import type { PulpetOrientation, RoofId } from '../store/roof';
import type { WallSide, WallSlot } from '../store/wallSlots';
import type { HouseTerrace } from '../outside/terrace';
import type { HouseLightsConfig } from '../outside/houseLights';
import type { PlacedRoom } from '../three-engine/roomWalls';

const INTERIOR_FLOOR_TOP = 0.3;
const WALL_BASE = 0.25;
const LOFT_MIN_ABOVE_FLOOR = 2.5;
const LOFT_JOIST = 0.195;
const LOFT_FLOORBOARD = 0.028;
const DOOR_CASING_HEAD = 0.1;
const GABLE_PITCH_DEG = 22;
const GABLE_EXTRA_PITCH_DEG = 14;
const PULPET_PITCH_DEG = 12;
const STUGAN_V4_ROOF_PITCH_DEG = 10;
const CONCRETE_FOUNDATION_HEIGHT_MM = 400;
const SHED_CLEARANCE_M = 0.16;
const GABLE_CLEARANCE_M = 0.24;

function isStuganV4(sizeId: string): boolean {
  return sizeId === 'size-stugan-v4';
}

function isGableRoof(id: string): boolean {
  return id === 'sadeltak' || id === 'sadeltak14';
}

function gablePitchDegrees(id: string): number {
  return id === 'sadeltak14' ? GABLE_EXTRA_PITCH_DEG : GABLE_PITCH_DEG;
}

function acceptPulpetOrientation(value: unknown, fallback: PulpetOrientation = 'south'): PulpetOrientation {
  if (value === 'south' || value === 'north' || value === 'east' || value === 'west') return value;
  return fallback;
}

function isWidthFallPulpet(orientation: PulpetOrientation): boolean {
  return orientation === 'east' || orientation === 'west';
}

function wallPlateHeightM(roofType: string, depthM: number, totalHeightM: number, flushRoof = false): number {
  if (isGableRoof(roofType)) {
    const angleRad = (gablePitchDegrees(roofType) * Math.PI) / 180;
    const rise = Math.tan(angleRad) * (depthM / 2);
    return Math.max(1.8, totalHeightM - rise - 0.085);
  }
  if (roofType === 'flackt') {
    return Math.max(2.0, totalHeightM - 0.08);
  }
  const angleRad = (PULPET_PITCH_DEG * Math.PI) / 180;
  const overhang = flushRoof ? 0.02 : 0.4;
  const roofThick = 0.1;
  const fasciaTop = roofThick / 2 + 0.008;
  const frontRise = overhang * Math.tan(angleRad) + (roofThick / 2) / Math.cos(angleRad) + fasciaTop * Math.cos(angleRad);
  return Math.max(1.8, totalHeightM - frontRise);
}

function isLoftRoom(y: number): boolean {
  return y > 1;
}

function loftJoistTop(wallHeight: number): number {
  const walk = INTERIOR_FLOOR_TOP + LOFT_MIN_ABOVE_FLOOR;
  const forDeck = walk - LOFT_FLOORBOARD;
  const fullH = Math.max(0, wallHeight - WALL_BASE);
  const belt = wallHeight >= 4.5 ? 2.7 - WALL_BASE : 2.15;
  const lowerH = Math.min(belt, fullH);
  const doorH = Math.min(2.1, Math.max(1.7, lowerH - 0.085 - 0.06));
  const forDoor = WALL_BASE + doorH + DOOR_CASING_HEAD + LOFT_JOIST;
  return Math.max(forDeck, forDoor);
}

function loftWalkY(wallHeight: number): number {
  return loftJoistTop(wallHeight) + LOFT_FLOORBOARD;
}

function loftDeckBounds(
  widthM: number,
  depthM: number,
  loftAreaSqMeters: number,
  placement: 'fram' | 'bak' | 'vanster' | 'hoger',
  isTwoLofts: boolean,
  isConcrete: boolean
) {
  const wt = 0.18;
  const hx = Math.max(widthM / 2 - wt, 0.5);
  const hz = Math.max(depthM / 2 - wt, 0.5);
  const endOn = !isTwoLofts && (placement === 'fram' || placement === 'bak');
  const w = endOn ? depthM : widthM;
  const interiorW = w - wt * 2;
  const houseAreaRef = isConcrete
    ? widthM * depthM
    : widthM === 4.8 ? 13.7 : widthM === 5.8 ? 22.8 : widthM === 8.0 ? 36.5 : 27.38;
  const areaFraction = Math.min(1.0, Math.max(0.25, loftAreaSqMeters / houseAreaRef));
  if (isTwoLofts) {
    return { minX: -hx, maxX: hx, minZ: -hz, maxZ: hz };
  }
  const loftW = interiorW * areaFraction;
  if (placement === 'fram') return { minX: -hx, maxX: hx, minZ: hz - loftW, maxZ: hz };
  if (placement === 'bak') return { minX: -hx, maxX: hx, minZ: -hz, maxZ: -hz + loftW };
  if (placement === 'hoger') return { minX: hx - loftW, maxX: hx, minZ: -hz, maxZ: hz };
  return { minX: -hx, maxX: -hx + loftW, minZ: -hz, maxZ: hz };
}

function shedOrGableCeilingY(
  kind: 'gable' | 'shed',
  degrees: number,
  depthM: number,
  wallTopM: number,
  z: number,
  anchor: 'front' | 'back' | 'centre' = 'front',
  minRear = 0
): number {
  const tan = Math.tan((degrees * Math.PI) / 180);
  if (kind === 'gable') {
    return wallTopM + tan * (depthM / 2 - Math.abs(z)) - GABLE_CLEARANCE_M;
  }
  if (anchor === 'centre') {
    return wallTopM + z * tan - SHED_CLEARANCE_M;
  }
  const rear = Math.max(wallTopM - tan * depthM, minRear);
  const yMid = (wallTopM + rear) / 2;
  const sign = anchor === 'back' ? -1 : 1;
  return yMid + sign * z * tan - SHED_CLEARANCE_M;
}

function bandSlotCountForWall(
  wallSide: WallSide,
  isUpper: boolean,
  widthMm: number,
  depthMm: number,
  slots?: Record<string, WallSlot>
): number {
  const span = wallSide === 'front' || wallSide === 'back' ? widthMm : depthMm;
  const fallback = span < 5300 ? 3 : 4;
  if (!slots) return fallback;
  for (const [id, slot] of Object.entries(slots)) {
    if (!slot || slot.wall !== wallSide) continue;
    const slotUpper = slot.isUpper === true || id.endsWith('u');
    if (slotUpper !== isUpper) continue;
    if (slot.bandSlots === 1 || slot.bandSlots === 2 || slot.bandSlots === 3 || slot.bandSlots === 4) {
      return slot.bandSlots;
    }
  }
  return fallback;
}

export type RagLang = 'sv' | 'en';

export interface HouseRagSnapshot {
  sizeId: string;
  sizeName: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  roofType: RoofId | string;
  roofName: string;
  roofCovering: string;
  pulpetOrientation: PulpetOrientation;
  flushRoof: boolean;
  roofEdge: string;
  hasLoft: boolean;
  loftName: string;
  loftCount: 'ett' | 'tva';
  loftPlacement: 'fram' | 'bak' | 'vanster' | 'hoger';
  loftAreaSqMeters: number;
  hasLoftStair: boolean;
  loftStairType: 'straight' | 'curved';
  loftStairPosition: 'front' | 'middle' | 'back';
  materialName: string;
  customPaintName?: string | null;
  customPaintHex?: string | null;
  panelOrientation: 'staende' | 'liggande';
  claddingSizeId: string;
  cornerColor: string;
  frameColor: string;
  fasciaTrimColor: string;
  concreteBase: boolean;
  concreteWidthMm: number;
  concreteDepthMm: number;
  concreteHeightMm: number;
  wallSlots: Record<string, WallSlot>;
  placedRooms: Record<string, PlacedRoom>;
  terraces: HouseTerrace[];
  houseLights: HouseLightsConfig;
  doorCanopy: boolean;
  totalPrice: number;
  catalogNames?: Record<string, string>;
}

export interface HouseWallOpeningsSummary {
  wall: WallSide;
  lowerSlotCount: number;
  upperSlotCount: number;
  doors: string[];
  gates: string[];
  lowerWindows: string[];
  upperWindows: string[];
}

export interface HouseRagMetrics {
  widthM: number;
  depthM: number;
  heightM: number;
  footprintSqM: number;
  interiorGroundSqM: number;
  hasLoft: boolean;
  loftAreaSqM: number;
  totalFootprintPlusLoftSqM: number;
  totalInteriorUsableSqM: number;
  terraceTotalSqM: number;
  roofType: string;
  roofPitchDeg: number;
  pulpetOrientation: PulpetOrientation;
  wallPlateM: number;
  highWallM: number;
  lowWallM: number;
  highWallSide: string;
  lowWallSide: string;
  ridgeHeightM: number;
  groundCeilingUnderLoftM: number | null;
  openCeilingMinM: number;
  openCeilingMaxM: number;
  loftWalkY: number | null;
  loftFloorAboveInteriorM: number | null;
  loftHeadroomMinM: number | null;
  loftHeadroomMaxM: number | null;
  doorsCount: number;
  windowsCount: number;
  gatesCount: number;
  openingsByWall: HouseWallOpeningsSummary[];
  groundRoomsCount: number;
  loftRoomsCount: number;
  enabledLights: string[];
  totalPrice: number;
}

export interface HouseRagChunk {
  id: string;
  topic: string;
  title: string;
  text: string;
  keywords: string[];
}

const EXTERIOR_WALL_THICK_M = 0.18;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function fmtM(n: number, lang: RagLang): string {
  const s = n.toFixed(2);
  return lang === 'sv' ? `${s.replace('.', ',')} m` : `${s} m`;
}

function fmtCm(n: number): string {
  return `${Math.round(n * 100)} cm`;
}

function fmtSqM(n: number, lang: RagLang): string {
  const s = n.toFixed(1);
  return lang === 'sv' ? `${s.replace('.', ',')} m²` : `${s} m²`;
}

function fmtPrice(n: number, lang: RagLang): string {
  const formatted = Math.round(n).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-US');
  return `${formatted} kr`;
}

function sideLabel(side: string, lang: RagLang): string {
  const mapSv: Record<string, string> = {
    front: 'framsida (söder)',
    back: 'baksida (norr)',
    left: 'vänster (väster)',
    right: 'höger (öster)',
    south: 'söder (framsida)',
    north: 'norr (baksida)',
    east: 'öster (höger)',
    west: 'väster (vänster)',
    center: 'mitten (nock)',
    fram: 'framsida',
    bak: 'baksida',
    vanster: 'vänster',
    hoger: 'höger'
  };
  const mapEn: Record<string, string> = {
    front: 'front (south)',
    back: 'back (north)',
    left: 'left (west)',
    right: 'right (east)',
    south: 'south (front)',
    north: 'north (back)',
    east: 'east (right)',
    west: 'west (left)',
    center: 'center ridge',
    fram: 'front',
    bak: 'back',
    vanster: 'left',
    hoger: 'right'
  };
  return (lang === 'sv' ? mapSv : mapEn)[side] ?? side;
}

function lightLabel(key: string, lang: RagLang): string {
  const mapSv: Record<string, string> = {
    facadeLights: 'Fasadbelysning',
    facadeUpDownLights: 'Upp/ner-fasadlampor',
    doorLight: 'Entrélampa vid dörr',
    ledStrips: 'LED-list under takfot',
    terraceLights: 'Altanspotlights',
    gardenLights: 'Trädgårdsbelysning'
  };
  const mapEn: Record<string, string> = {
    facadeLights: 'Facade sconces',
    facadeUpDownLights: 'Up/down facade lights',
    doorLight: 'Entry door light',
    ledStrips: 'Eave LED strips',
    terraceLights: 'Terrace deck lights',
    gardenLights: 'Garden bollard lights'
  };
  return (lang === 'sv' ? mapSv : mapEn)[key] ?? key;
}

function roomTypeLabel(type: string, lang: RagLang): string {
  const mapSv: Record<string, string> = {
    bedroom: 'Sovrum',
    bathroom: 'Badrum',
    kitchen: 'Kök / pentry',
    storage: 'Förråd'
  };
  const mapEn: Record<string, string> = {
    bedroom: 'Bedroom',
    bathroom: 'Bathroom',
    kitchen: 'Kitchen',
    storage: 'Storage'
  };
  return (lang === 'sv' ? mapSv : mapEn)[type] ?? type;
}

/**
 * Compute exact 3D house geometry, loft headroom (lowest to highest),
 * floor areas, openings, and totals matching HouseScene.ts.
 */
export function computeHouseRagMetrics(snapshot: HouseRagSnapshot): HouseRagMetrics {
  const widthM = snapshot.widthMm / 1000;
  const depthM = snapshot.depthMm / 1000;
  const heightM = snapshot.heightMm / 1000;
  const footprintSqM = round1(widthM * depthM);
  const interiorW = Math.max(0.5, widthM - EXTERIOR_WALL_THICK_M * 2);
  const interiorD = Math.max(0.5, depthM - EXTERIOR_WALL_THICK_M * 2);
  const interiorGroundSqM = round1(interiorW * interiorD);

  const roofType = snapshot.roofType || 'pulpettak';
  const orientation = acceptPulpetOrientation(
    snapshot.pulpetOrientation,
    isStuganV4(snapshot.sizeId) ? 'east' : 'south'
  );
  const widthFall = roofType === 'pulpettak' && isWidthFallPulpet(orientation);
  const fallSign: 1 | -1 = orientation === 'north' || orientation === 'west' ? -1 : 1;

  const pitchDeg = isGableRoof(roofType)
    ? gablePitchDegrees(roofType)
    : roofType === 'flackt'
      ? 2
      : isStuganV4(snapshot.sizeId)
        ? STUGAN_V4_ROOF_PITCH_DEG
        : PULPET_PITCH_DEG;
  const pitchRad = (pitchDeg * Math.PI) / 180;

  // Wall plate height matches HouseScene.wallTopM()
  const wallPlateM = isStuganV4(snapshot.sizeId)
    ? heightM
    : wallPlateHeightM(roofType, depthM, heightM, snapshot.flushRoof);

  let highWallM = wallPlateM;
  let lowWallM = wallPlateM;
  let ridgeHeightM = heightM;
  let highWallSide = 'center';
  let lowWallSide = 'front';

  if (isGableRoof(roofType)) {
    const rise = Math.tan(pitchRad) * (depthM / 2);
    highWallM = wallPlateM + rise;
    lowWallM = wallPlateM;
    ridgeHeightM = wallPlateM + rise;
    highWallSide = 'center';
    lowWallSide = 'front';
  } else if (roofType === 'flackt') {
    const drop = (depthM / 2) * Math.tan((2 * Math.PI) / 180);
    highWallM = wallPlateM + drop;
    lowWallM = wallPlateM - drop;
    ridgeHeightM = highWallM;
    highWallSide = 'south';
    lowWallSide = 'north';
  } else {
    // Pulpettak (mono-pitch)
    const span = widthFall ? widthM : depthM;
    highWallM = wallPlateM;
    lowWallM = Math.max(wallPlateM - Math.tan(pitchRad) * span, 2.4);
    ridgeHeightM = highWallM;
    highWallSide = orientation;
    lowWallSide = orientation === 'south'
      ? 'north'
      : orientation === 'north'
        ? 'south'
        : orientation === 'east'
          ? 'west'
          : 'east';
  }

  // Helper: underside ceiling Y at house-local (x, z)
  const ceilingYAt = (x: number, z: number): number => {
    if (isGableRoof(roofType)) {
      return shedOrGableCeilingY('gable', pitchDeg, depthM, wallPlateM, z);
    }
    if (roofType === 'flackt') {
      return shedOrGableCeilingY('shed', 2, depthM, wallPlateM, z, 'centre');
    }
    if (widthFall) {
      const yMid = (highWallM + lowWallM) / 2;
      const plateY = yMid + fallSign * x * Math.tan(pitchRad);
      return plateY - SHED_CLEARANCE_M;
    }
    const anchor = fallSign < 0 ? 'back' : 'front';
    return shedOrGableCeilingY('shed', pitchDeg, depthM, wallPlateM, z, anchor, 2.4);
  };

  // Sample interior ground floor ceiling heights (in open double-height area)
  const sampleXs = [-interiorW / 2, 0, interiorW / 2];
  const sampleZs = [-interiorD / 2, 0, interiorD / 2];
  let openCeilingMinM = Infinity;
  let openCeilingMaxM = -Infinity;
  for (const x of sampleXs) {
    for (const z of sampleZs) {
      const h = Math.max(0.5, ceilingYAt(x, z) - INTERIOR_FLOOR_TOP);
      if (h < openCeilingMinM) openCeilingMinM = h;
      if (h > openCeilingMaxM) openCeilingMaxM = h;
    }
  }

  // Loft geometry & exact headroom (lowest to highest)
  const isConcreteFull = snapshot.concreteBase && snapshot.concreteHeightMm > CONCRETE_FOUNDATION_HEIGHT_MM;
  const loftAreaSqM = snapshot.hasLoft ? round1(snapshot.loftAreaSqMeters) : 0;
  let loftWalkYM: number | null = null;
  let loftFloorAboveInteriorM: number | null = null;
  let groundCeilingUnderLoftM: number | null = null;
  let loftHeadroomMinM: number | null = null;
  let loftHeadroomMaxM: number | null = null;

  if (snapshot.hasLoft) {
    const joistTopY = isConcreteFull
      ? snapshot.concreteHeightMm / 1000 + LOFT_JOIST
      : loftJoistTop(wallPlateM);
    loftWalkYM = isConcreteFull ? joistTopY + LOFT_FLOORBOARD : loftWalkY(wallPlateM);
    loftFloorAboveInteriorM = round2(loftWalkYM - INTERIOR_FLOOR_TOP);
    groundCeilingUnderLoftM = round2(Math.max(1.8, (joistTopY - LOFT_JOIST) - INTERIOR_FLOOR_TOP));

    const isTwoLofts = snapshot.loftCount === 'tva';
    const bounds = loftDeckBounds(
      widthM,
      depthM,
      snapshot.loftAreaSqMeters,
      snapshot.loftPlacement,
      isTwoLofts,
      isConcreteFull
    );

    const loftXs = [bounds.minX, (bounds.minX + bounds.maxX) / 2, bounds.maxX];
    if (bounds.minX < 0 && bounds.maxX > 0) loftXs.push(0);
    const loftZs = [bounds.minZ, (bounds.minZ + bounds.maxZ) / 2, bounds.maxZ];
    if (bounds.minZ < 0 && bounds.maxZ > 0) loftZs.push(0);

    let minHead = Infinity;
    let maxHead = -Infinity;
    for (const lx of loftXs) {
      for (const lz of loftZs) {
        const clear = Math.max(0, ceilingYAt(lx, lz) - loftWalkYM);
        if (clear < minHead) minHead = clear;
        if (clear > maxHead) maxHead = clear;
      }
    }
    loftHeadroomMinM = round2(minHead);
    loftHeadroomMaxM = round2(maxHead);
  }

  // Terrace areas
  const terraceTotalSqM = round1(
    snapshot.terraces.reduce((sum, deck) => {
      const wallSpan = deck.side === 'front' || deck.side === 'back' ? widthM : depthM;
      const run = deck.span === 'door' ? Math.min(2.2, wallSpan) : wallSpan;
      return sum + run * deck.depth;
    }, 0)
  );

  // Openings summary per wall
  const walls: WallSide[] = ['front', 'back', 'left', 'right'];
  let doorsCount = 0;
  let windowsCount = 0;
  let gatesCount = 0;
  const labelFor = (id?: string) => (id ? snapshot.catalogNames?.[id] ?? id : '');

  const openingsByWall: HouseWallOpeningsSummary[] = walls.map((wall) => {
    const lowerSlotCount = bandSlotCountForWall(wall, false, snapshot.widthMm, snapshot.depthMm, snapshot.wallSlots);
    const upperSlotCount = bandSlotCountForWall(wall, true, snapshot.widthMm, snapshot.depthMm, snapshot.wallSlots);
    const doors: string[] = [];
    const gates: string[] = [];
    const lowerWindows: string[] = [];
    const upperWindows: string[] = [];

    for (let i = 0; i < lowerSlotCount; i += 1) {
      const slot = snapshot.wallSlots[`${wall}-${i}`];
      if (!slot || slot.type === 'empty') continue;
      if (slot.type === 'door') {
        doorsCount += 1;
        doors.push(labelFor(slot.itemId));
      } else if (slot.type === 'gate') {
        gatesCount += 1;
        gates.push(labelFor(slot.itemId));
      } else if (slot.type === 'window') {
        const count = slot.windowRhythm ?? 1;
        windowsCount += count;
        for (let k = 0; k < count; k += 1) lowerWindows.push(labelFor(slot.itemId));
      }
    }

    for (let i = 0; i < upperSlotCount; i += 1) {
      const slot = snapshot.wallSlots[`${wall}-${i}u`];
      if (!slot || slot.type !== 'window') continue;
      const count = slot.windowRhythm ?? 1;
      windowsCount += count;
      for (let k = 0; k < count; k += 1) upperWindows.push(labelFor(slot.itemId));
    }

    return { wall, lowerSlotCount, upperSlotCount, doors, gates, lowerWindows, upperWindows };
  });

  // Placed rooms
  const rooms = Object.values(snapshot.placedRooms ?? {});
  const loftRoomsCount = rooms.filter((r) => isLoftRoom(r.y)).length;
  const groundRoomsCount = rooms.length - loftRoomsCount;

  // Enabled exterior lights
  const enabledLights = Object.entries(snapshot.houseLights ?? {})
    .filter(([, on]) => Boolean(on))
    .map(([key]) => key);

  return {
    widthM: round2(widthM),
    depthM: round2(depthM),
    heightM: round2(heightM),
    footprintSqM,
    interiorGroundSqM,
    hasLoft: snapshot.hasLoft,
    loftAreaSqM,
    totalFootprintPlusLoftSqM: round1(footprintSqM + loftAreaSqM),
    totalInteriorUsableSqM: round1(interiorGroundSqM + loftAreaSqM),
    terraceTotalSqM,
    roofType,
    roofPitchDeg: pitchDeg,
    pulpetOrientation: orientation,
    wallPlateM: round2(wallPlateM),
    highWallM: round2(highWallM),
    lowWallM: round2(lowWallM),
    highWallSide,
    lowWallSide,
    ridgeHeightM: round2(ridgeHeightM),
    groundCeilingUnderLoftM,
    openCeilingMinM: round2(openCeilingMinM),
    openCeilingMaxM: round2(openCeilingMaxM),
    loftWalkY: loftWalkYM != null ? round2(loftWalkYM) : null,
    loftFloorAboveInteriorM,
    loftHeadroomMinM,
    loftHeadroomMaxM,
    doorsCount,
    windowsCount,
    gatesCount,
    openingsByWall,
    groundRoomsCount,
    loftRoomsCount,
    enabledLights,
    totalPrice: snapshot.totalPrice
  };
}

/**
 * Build structured, fact-dense RAG chunks from the live 3D house configuration.
 */
export function buildHouseRagChunks(
  snapshot: HouseRagSnapshot,
  metrics: HouseRagMetrics,
  lang: RagLang
): { chunks: HouseRagChunk[]; summary: string } {
  const sv = lang === 'sv';

  const areaText = sv
    ? `Husmodell: ${snapshot.sizeName}. Yttermått: bredd ${fmtM(metrics.widthM, lang)} (${snapshot.widthMm} mm), djup ${fmtM(metrics.depthM, lang)} (${snapshot.depthMm} mm), totalhöjd ${fmtM(metrics.heightM, lang)} (${snapshot.heightMm} mm). Byggnadsarea (BYA): ${fmtSqM(metrics.footprintSqM, lang)}. Invändig bottenvåningsyta (efter 180 mm ytterväggar): ca ${fmtSqM(metrics.interiorGroundSqM, lang)}. ${metrics.hasLoft ? `Loftyta: ${fmtSqM(metrics.loftAreaSqM, lang)}. Total yta (BYA + loft): ${fmtSqM(metrics.totalFootprintPlusLoftSqM, lang)}, eller invändig golvyta inkl. loft ca ${fmtSqM(metrics.totalInteriorUsableSqM, lang)}.` : 'Inget loft är valt, så total golvyta är bottenvåningen.'}${metrics.terraceTotalSqM > 0 ? ` Altan-/trädäcksarea: ${fmtSqM(metrics.terraceTotalSqM, lang)}.` : ''}`
    : `House model: ${snapshot.sizeName}. Exterior dimensions: width ${fmtM(metrics.widthM, lang)} (${snapshot.widthMm} mm), depth ${fmtM(metrics.depthM, lang)} (${snapshot.depthMm} mm), overall height ${fmtM(metrics.heightM, lang)} (${snapshot.heightMm} mm). Building footprint (BYA): ${fmtSqM(metrics.footprintSqM, lang)}. Estimated interior ground floor area (after 180 mm exterior walls): ${fmtSqM(metrics.interiorGroundSqM, lang)}. ${metrics.hasLoft ? `Loft area: ${fmtSqM(metrics.loftAreaSqM, lang)}. Total area (footprint + loft): ${fmtSqM(metrics.totalFootprintPlusLoftSqM, lang)}, or interior usable floor area including loft: ${fmtSqM(metrics.totalInteriorUsableSqM, lang)}.` : 'No loft is currently added, so total floor area is the ground floor only.'}${metrics.terraceTotalSqM > 0 ? ` Outdoor terrace/deck area: ${fmtSqM(metrics.terraceTotalSqM, lang)}.` : ''}`;

  const roofText = sv
    ? `Taktyp: ${snapshot.roofName} (${metrics.roofPitchDeg}° lutning), takbeklädnad: ${snapshot.roofCovering}. ${metrics.roofType === 'pulpettak' ? `Högsta vägg är ${sideLabel(metrics.highWallSide, lang)} (${fmtM(metrics.highWallM, lang)}) och lägsta vägg är ${sideLabel(metrics.lowWallSide, lang)} (${fmtM(metrics.lowWallM, lang)}).` : isGableRoof(metrics.roofType) ? `Nockhöjd i mitten är ca ${fmtM(metrics.ridgeHeightM, lang)} och takfotshöjd (väggliv) är ${fmtM(metrics.lowWallM, lang)}.` : `Taket sluttar svagt 2° från ${fmtM(metrics.highWallM, lang)} till ${fmtM(metrics.lowWallM, lang)}.`} Invändig takhöjd i den öppna delen (från golv till innertak): ${fmtM(metrics.openCeilingMinM, lang)} (${fmtCm(metrics.openCeilingMinM)}) som lägst upp till ${fmtM(metrics.openCeilingMaxM, lang)} (${fmtCm(metrics.openCeilingMaxM)}) som högst.`
    : `Roof type: ${snapshot.roofName} (${metrics.roofPitchDeg}° pitch), covering: ${snapshot.roofCovering}. ${metrics.roofType === 'pulpettak' ? `Highest wall is ${sideLabel(metrics.highWallSide, lang)} (${fmtM(metrics.highWallM, lang)}) and lowest wall is ${sideLabel(metrics.lowWallSide, lang)} (${fmtM(metrics.lowWallM, lang)}).` : isGableRoof(metrics.roofType) ? `Center ridge height is ${fmtM(metrics.ridgeHeightM, lang)} and eave wall-plate height is ${fmtM(metrics.lowWallM, lang)}.` : `Low-slope 2° roof falling from ${fmtM(metrics.highWallM, lang)} to ${fmtM(metrics.lowWallM, lang)}.`} Open-area interior ceiling height (floor to ceiling): ${fmtM(metrics.openCeilingMinM, lang)} (${fmtCm(metrics.openCeilingMinM)}) at the lowest point up to ${fmtM(metrics.openCeilingMaxM, lang)} (${fmtCm(metrics.openCeilingMaxM)}) at the highest point.`;

  const loftText = metrics.hasLoft
    ? (sv
      ? `Loft: ${snapshot.loftName} (${snapshot.loftCount === 'tva' ? '2 loft' : '1 loft'}, placering: ${sideLabel(snapshot.loftPlacement, lang)}). Loftyta: ${fmtSqM(metrics.loftAreaSqM, lang)}. Loftgolvet ligger ${fmtM(metrics.loftFloorAboveInteriorM ?? 2.5, lang)} över invändigt bottengolv (fri takhöjd under loftbjälklaget är ca ${fmtM(metrics.groundCeilingUnderLoftM ?? 2.28, lang)}). Invändig takhöjd uppe på loftet (från loftgolv till innertak): från ${fmtM(metrics.loftHeadroomMinM ?? 0, lang)} (${fmtCm(metrics.loftHeadroomMinM ?? 0)}) på lägsta stället upp till ${fmtM(metrics.loftHeadroomMaxM ?? 0, lang)} (${fmtCm(metrics.loftHeadroomMaxM ?? 0)}) på högsta stället. Trappa: ${snapshot.hasLoftStair ? `${snapshot.loftStairType === 'curved' ? 'svängd trappa' : 'rak trappa'} (${snapshot.loftStairPosition})` : 'ingen trappa vald'}.`
      : `Loft: ${snapshot.loftName} (${snapshot.loftCount === 'tva' ? '2 lofts' : '1 loft'}, placement: ${sideLabel(snapshot.loftPlacement, lang)}). Loft area: ${fmtSqM(metrics.loftAreaSqM, lang)}. The loft floor sits ${fmtM(metrics.loftFloorAboveInteriorM ?? 2.5, lang)} above the ground floor (clear headroom underneath the loft joists is ${fmtM(metrics.groundCeilingUnderLoftM ?? 2.28, lang)}). Interior ceiling height on the loft (from loft floor to ceiling): from ${fmtM(metrics.loftHeadroomMinM ?? 0, lang)} (${fmtCm(metrics.loftHeadroomMinM ?? 0)}) at the lowest point up to ${fmtM(metrics.loftHeadroomMaxM ?? 0, lang)} (${fmtCm(metrics.loftHeadroomMaxM ?? 0)}) at the highest point. Stair: ${snapshot.hasLoftStair ? `${snapshot.loftStairType} stair (${snapshot.loftStairPosition})` : 'none'}.`)
    : (sv
      ? 'Huset har inget loft just nu. Du kan lägga till ett sovloft eller våningsplan under fliken Loft.'
      : 'This house does not currently have a loft. You can add a sleeping loft or upper level under the Loft tab.');

  const openingsLines = metrics.openingsByWall.map((w) => {
    const parts: string[] = [];
    if (w.doors.length) parts.push(sv ? `dörrar: ${w.doors.join(', ')}` : `doors: ${w.doors.join(', ')}`);
    if (w.gates.length) parts.push(sv ? `portar: ${w.gates.join(', ')}` : `gates: ${w.gates.join(', ')}`);
    if (w.lowerWindows.length) parts.push(sv ? `nedre fönster (${w.lowerSlotCount} platser): ${w.lowerWindows.join(', ')}` : `ground windows (${w.lowerSlotCount} slots): ${w.lowerWindows.join(', ')}`);
    if (w.upperWindows.length) parts.push(sv ? `övre fönster (${w.upperSlotCount} platser): ${w.upperWindows.join(', ')}` : `upper windows (${w.upperSlotCount} slots): ${w.upperWindows.join(', ')}`);
    const detail = parts.length ? parts.join('; ') : (sv ? 'inga öppningar' : 'no openings');
    return `${sideLabel(w.wall, lang)}: ${detail}`;
  });
  const openingsText = sv
    ? `Totalt ${metrics.windowsCount} fönster, ${metrics.doorsCount} dörrar och ${metrics.gatesCount} garageportar. Per fasad — ${openingsLines.join(' | ')}.`
    : `Total of ${metrics.windowsCount} windows, ${metrics.doorsCount} doors, and ${metrics.gatesCount} garage gates. By facade — ${openingsLines.join(' | ')}.`;

  const paintDesc = snapshot.customPaintHex
    ? `${snapshot.customPaintName || snapshot.customPaintHex} (${snapshot.customPaintHex})`
    : snapshot.materialName;
  const materialsText = sv
    ? `Fasad: ${paintDesc}, ${snapshot.panelOrientation === 'liggande' ? 'liggande' : 'stående'} träpanel (${snapshot.claddingSizeId} mm). Knutbrädor: ${snapshot.cornerColor}. Fönsterfoder: ${snapshot.frameColor}. Vindskiva/takfot: ${snapshot.fasciaTrimColor}. Takutsprång: ${snapshot.roofEdge}.${snapshot.concreteBase ? ` Befintlig betongstomme: ${(snapshot.concreteWidthMm / 1000).toFixed(2)} × ${(snapshot.concreteDepthMm / 1000).toFixed(2)} m, höjd ${(snapshot.concreteHeightMm / 1000).toFixed(2)} m.` : ''}`
    : `Facade: ${paintDesc}, ${snapshot.panelOrientation === 'liggande' ? 'horizontal' : 'vertical'} timber cladding (${snapshot.claddingSizeId} mm). Corner trim: ${snapshot.cornerColor}. Window/door casing: ${snapshot.frameColor}. Fascia trim: ${snapshot.fasciaTrimColor}. Roof edge: ${snapshot.roofEdge}.${snapshot.concreteBase ? ` Concrete base: ${(snapshot.concreteWidthMm / 1000).toFixed(2)} × ${(snapshot.concreteDepthMm / 1000).toFixed(2)} m, height ${(snapshot.concreteHeightMm / 1000).toFixed(2)} m.` : ''}`;

  const roomEntries = Object.entries(snapshot.placedRooms ?? {});
  const roomsText = roomEntries.length
    ? (sv
      ? `Placerade rum (${roomEntries.length} st — ${metrics.groundRoomsCount} på entréplan, ${metrics.loftRoomsCount} på loft): ${roomEntries.map(([, r]) => `${roomTypeLabel(r.type, lang)} (${isLoftRoom(r.y) ? 'loft' : 'entréplan'}, ${r.w.toFixed(1)}×${r.d.toFixed(1)} m = ${round1(r.w * r.d)} m²)`).join(', ')}.`
      : `Placed rooms (${roomEntries.length} total — ${metrics.groundRoomsCount} on ground floor, ${metrics.loftRoomsCount} on loft): ${roomEntries.map(([, r]) => `${roomTypeLabel(r.type, lang)} (${isLoftRoom(r.y) ? 'loft' : 'ground'}, ${r.w.toFixed(1)}×${r.d.toFixed(1)} m = ${round1(r.w * r.d)} m²)`).join(', ')}.`)
    : (sv ? 'Inga invändiga rum är utplacerade ännu.' : 'No interior rooms have been placed yet.');

  const terraceDesc = snapshot.terraces.length
    ? snapshot.terraces.map((deck) => {
      const wallSpan = deck.side === 'front' || deck.side === 'back' ? metrics.widthM : metrics.depthM;
      const run = deck.span === 'door' ? Math.min(2.2, wallSpan) : wallSpan;
      const area = round1(run * deck.depth);
      const extras: string[] = [];
      if (deck.roof) extras.push(sv ? 'altantak' : 'terrace roof');
      if (deck.building === 'sauna') extras.push(sv ? 'bastu' : 'sauna');
      if (deck.building === 'shed') extras.push(sv ? 'förråd' : 'shed');
      if (deck.hotTub) extras.push(sv ? 'badtunna' : 'hot tub');
      return `${sideLabel(deck.side, lang)}: ${deck.depth.toFixed(1)} m ${sv ? 'djup' : 'deep'} (${fmtSqM(area, lang)})${extras.length ? ` [${extras.join(', ')}]` : ''}`;
    }).join('; ')
    : (sv ? 'Inga altaner valda.' : 'No terraces added.');
  const lightsDesc = metrics.enabledLights.length
    ? metrics.enabledLights.map((k) => lightLabel(k, lang)).join(', ')
    : (sv ? 'Ingen utebelysning aktiverad.' : 'No exterior lighting enabled.');
  const outsideText = sv
    ? `Altaner: ${terraceDesc}. Skärmtak över dörr: ${snapshot.doorCanopy ? 'ja' : 'nej'}. Belysning: ${lightsDesc}.`
    : `Terraces: ${terraceDesc}. Entry door canopy: ${snapshot.doorCanopy ? 'yes' : 'no'}. Lighting: ${lightsDesc}.`;

  const priceText = sv
    ? `Beräknat totalpris för nuvarande 3D-konfiguration: ${fmtPrice(metrics.totalPrice, lang)} (inkl. moms). Priset omfattar stomme (${snapshot.sizeName}), tak (${snapshot.roofName}), ${metrics.hasLoft ? `loft (${fmtSqM(metrics.loftAreaSqM, lang)}), ` : ''}${metrics.windowsCount} fönster, ${metrics.doorsCount} dörrar${snapshot.terraces.length ? ` och ${snapshot.terraces.length} altan(er)` : ''}.`
    : `Estimated total price for the current 3D configuration: ${fmtPrice(metrics.totalPrice, lang)} (incl. VAT). Includes shell (${snapshot.sizeName}), roof (${snapshot.roofName}), ${metrics.hasLoft ? `loft (${fmtSqM(metrics.loftAreaSqM, lang)}), ` : ''}${metrics.windowsCount} windows, ${metrics.doorsCount} doors${snapshot.terraces.length ? `, and ${snapshot.terraces.length} terrace(s)` : ''}.`;

  const chunks: HouseRagChunk[] = [
    {
      id: 'house-area',
      topic: 'area',
      title: sv ? 'Mått & totalyta' : 'Dimensions & Total Area',
      text: areaText,
      keywords: ['area', 'square', 'sqm', 'm2', 'yta', 'kvm', 'kvadratmeter', 'total', 'size', 'storlek', 'width', 'depth', 'bredd', 'djup', 'footprint', 'bya', 'floor']
    },
    {
      id: 'house-loft',
      topic: 'loft',
      title: sv ? 'Loft & takhöjd på loftet' : 'Loft & Loft Ceiling Height',
      text: loftText,
      keywords: ['loft', 'sovloft', 'headroom', 'height', 'high', 'low', 'lowest', 'highest', 'ceiling', 'roof', 'hojd', 'takhojd', 'stahojd', 'lagsta', 'hogsta', 'trappa', 'stair', 'overvaning', 'upper']
    },
    {
      id: 'house-roof',
      topic: 'roof',
      title: sv ? 'Tak, lutning & vägghöjder' : 'Roof, Pitch & Wall Heights',
      text: roofText,
      keywords: ['roof', 'tak', 'pitch', 'lutning', 'angle', 'vinkel', 'ridge', 'nock', 'eave', 'takfot', 'wall', 'vagg', 'height', 'hojd', 'pulpet', 'sadel', 'gable', 'pent', 'slope', 'ceiling', 'high', 'low']
    },
    {
      id: 'house-openings',
      topic: 'openings',
      title: sv ? 'Fönster, dörrar & fasadplatser' : 'Windows, Doors & Facade Slots',
      text: openingsText,
      keywords: ['window', 'windows', 'fonster', 'door', 'doors', 'dorr', 'dorrar', 'gate', 'port', 'slot', 'slots', 'fasad', 'facade', 'front', 'back', 'left', 'right', 'how many', 'hur manga']
    },
    {
      id: 'house-materials',
      topic: 'materials',
      title: sv ? 'Fasad, panel & kulörer' : 'Facade, Cladding & Colors',
      text: materialsText,
      keywords: ['color', 'colour', 'paint', 'farg', 'kulor', 'cladding', 'panel', 'facade', 'fasad', 'wood', 'timber', 'tra', 'concrete', 'betong', 'trim', 'foder', 'knut', 'overhang', 'utsprang']
    },
    {
      id: 'house-rooms',
      topic: 'rooms',
      title: sv ? 'Planlösning & placerade rum' : 'Floor Plan & Placed Rooms',
      text: roomsText,
      keywords: ['room', 'rooms', 'rum', 'bedroom', 'sovrum', 'bathroom', 'badrum', 'kitchen', 'kok', 'storage', 'forrad', 'planlosning', 'layout', 'interior', 'insida']
    },
    {
      id: 'house-outside',
      topic: 'outside',
      title: sv ? 'Altan, bastu & belysning' : 'Terrace, Sauna & Lighting',
      text: outsideText,
      keywords: ['terrace', 'deck', 'altan', 'tradack', 'sauna', 'bastu', 'shed', 'hot tub', 'badtunna', 'light', 'lights', 'lighting', 'belysning', 'lampa', 'lampor', 'canopy', 'skarmtak', 'outside', 'ute']
    },
    {
      id: 'house-price',
      topic: 'price',
      title: sv ? 'Totalpris & specifikation' : 'Total Price & Summary',
      text: priceText,
      keywords: ['price', 'cost', 'pris', 'kostar', 'kostnad', 'total', 'budget', 'sek', 'kr', 'vat', 'moms']
    }
  ];

  const summary = sv
    ? `${snapshot.sizeName} (${fmtM(metrics.widthM, lang)} × ${fmtM(metrics.depthM, lang)}, höjd ${fmtM(metrics.heightM, lang)}, BYA ${fmtSqM(metrics.footprintSqM, lang)}${metrics.hasLoft ? `, loft ${fmtSqM(metrics.loftAreaSqM, lang)} med takhöjd ${fmtM(metrics.loftHeadroomMinM ?? 0, lang)}–${fmtM(metrics.loftHeadroomMaxM ?? 0, lang)}` : ''}, ${snapshot.roofName} ${metrics.roofPitchDeg}°, ${metrics.windowsCount} fönster, ${metrics.doorsCount} dörrar, pris ${fmtPrice(metrics.totalPrice, lang)}).`
    : `${snapshot.sizeName} (${fmtM(metrics.widthM, lang)} × ${fmtM(metrics.depthM, lang)}, height ${fmtM(metrics.heightM, lang)}, footprint ${fmtSqM(metrics.footprintSqM, lang)}${metrics.hasLoft ? `, loft ${fmtSqM(metrics.loftAreaSqM, lang)} with ceiling height ${fmtM(metrics.loftHeadroomMinM ?? 0, lang)}–${fmtM(metrics.loftHeadroomMaxM ?? 0, lang)}` : ''}, ${snapshot.roofName} ${metrics.roofPitchDeg}°, ${metrics.windowsCount} windows, ${metrics.doorsCount} doors, price ${fmtPrice(metrics.totalPrice, lang)}).`;

  return { chunks, summary };
}

function fold(value: string): string {
  return value
    .toLowerCase()
    .replace(/å/g, 'a')
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9° ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'the', 'is', 'are', 'a', 'an', 'of', 'in', 'on', 'to', 'for', 'and', 'or', 'my', 'our', 'this', 'that', 'with', 'from', 'what', 'whats', 'how', 'can', 'does', 'do', 'about', 'house', 'building',
  'vad', 'hur', 'ar', 'en', 'ett', 'och', 'eller', 'i', 'pa', 'av', 'for', 'med', 'fran', 'till', 'om', 'mitt', 'det', 'den', 'som', 'har', 'hus', 'huset'
]);

/**
 * Retrieve the most relevant live 3D house chunks for a user question.
 */
export function retrieveHouseChunks(
  chunks: HouseRagChunk[],
  question: string,
  topK = 5
): HouseRagChunk[] {
  const folded = fold(question);
  const terms = folded.split(' ').filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  if (!terms.length) return chunks.slice(0, topK);

  const scored = chunks.map((chunk, index) => {
    const hay = fold(`${chunk.title} ${chunk.text}`);
    const kw = chunk.keywords.map(fold);
    let score = 0;
    for (const term of terms) {
      if (kw.some((k) => k === term || k.includes(term) || term.includes(k))) {
        score += 6;
      }
      if (hay.includes(term)) {
        score += Math.min(5, term.length);
      }
    }
    return { chunk, score, index };
  });

  const matched = scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, topK)
    .map((item) => item.chunk);

  return matched.length ? matched : chunks.slice(0, Math.min(3, topK));
}

/**
 * Deterministic local RAG answerer over the live 3D house metrics & chunks.
 * Used as an instant fallback if the Cloudflare Worker AI endpoint is unavailable.
 */
export function answerHouseQuestionLocally(
  metrics: HouseRagMetrics,
  chunks: HouseRagChunk[],
  question: string,
  lang: RagLang
): { answer: string; sources: { title: string; kind: 'house' }[] } {
  const q = fold(question);
  const sv = lang === 'sv';

  const asksLoft = /\b(loft|sovloft|overvaning|upper floor|mezzanine)\b/.test(q);
  const asksHeight = /\b(high|height|tall|ceiling|headroom|lowest|highest|hojd|takhojd|stahojd|hogt|hogsta|lagsta)\b/.test(q);
  const asksArea = /\b(area|square|sqm|m2|yta|kvm|kvadratmeter|footprint|bya|stor|size)\b/.test(q);
  const asksPrice = /\b(price|cost|pris|kostar|kostnad|budget|sek|kr)\b/.test(q);
  const asksOpenings = /\b(window|windows|fonster|door|doors|dorr|dorrar|gate|port)\b/.test(q);
  const asksRooms = /\b(room|rooms|rum|bedroom|sovrum|bathroom|badrum|kitchen|kok)\b/.test(q);
  const asksTerrace = /\b(terrace|deck|altan|tradack|sauna|bastu|hot tub|badtunna|light|belysning)\b/.test(q);
  const asksRoof = /\b(roof|tak|pitch|lutning|angle|vinkel|ridge|nock|pulpet|sadel|gable)\b/.test(q);

  const answers: string[] = [];
  const usedIds = new Set<string>();
  const addSource = (id: string) => usedIds.add(id);

  if (asksLoft && asksHeight) {
    addSource('house-loft');
    addSource('house-roof');
    if (metrics.hasLoft && metrics.loftHeadroomMinM != null && metrics.loftHeadroomMaxM != null) {
      answers.push(
        sv
          ? `På loftet är den invändiga takhöjden från ${fmtM(metrics.loftHeadroomMinM, lang)} (${fmtCm(metrics.loftHeadroomMinM)}) på det lägsta stället upp till ${fmtM(metrics.loftHeadroomMaxM, lang)} (${fmtCm(metrics.loftHeadroomMaxM)}) på det högsta stället (loftgolvet ligger ${fmtM(metrics.loftFloorAboveInteriorM ?? 2.5, lang)} över bottengolvet under ${metrics.roofPitchDeg}° taklutning).`
          : `On the loft, the interior roof height ranges from ${fmtM(metrics.loftHeadroomMinM, lang)} (${fmtCm(metrics.loftHeadroomMinM)}) at the lowest point up to ${fmtM(metrics.loftHeadroomMaxM, lang)} (${fmtCm(metrics.loftHeadroomMaxM)}) at the highest point (with the loft floor ${fmtM(metrics.loftFloorAboveInteriorM ?? 2.5, lang)} above the ground floor under the ${metrics.roofPitchDeg}° roof).`
      );
    } else {
      answers.push(
        sv
          ? 'Det finns inget loft aktiverat på huset just nu, så det finns ingen lofthöjd att mäta. Lägg till ett loft under fliken Loft för att se takhöjden där.'
          : 'There is no loft enabled on your house right now. Add a loft under the Loft tab to calculate its lowest-to-highest ceiling height.'
      );
    }
  } else if (asksHeight && asksRoof) {
    addSource('house-roof');
    answers.push(
      sv
        ? `Taket har ${metrics.roofPitchDeg}° lutning. Utvändigt går väggarna från ${fmtM(metrics.lowWallM, lang)} (lägst) till ${fmtM(metrics.highWallM, lang)} (högst). Invändigt i den öppna delen är takhöjden ${fmtM(metrics.openCeilingMinM, lang)}–${fmtM(metrics.openCeilingMaxM, lang)}.`
        : `The roof has a ${metrics.roofPitchDeg}° pitch. Exterior wall heights run from ${fmtM(metrics.lowWallM, lang)} (lowest) to ${fmtM(metrics.highWallM, lang)} (highest). Interior ceiling height in the open area is ${fmtM(metrics.openCeilingMinM, lang)}–${fmtM(metrics.openCeilingMaxM, lang)}.`
    );
  }

  if (asksArea) {
    addSource('house-area');
    if (metrics.hasLoft) {
      answers.push(
        sv
          ? `Byggnadsarean (BYA) är ${fmtSqM(metrics.footprintSqM, lang)} (${fmtM(metrics.widthM, lang)} × ${fmtM(metrics.depthM, lang)}) och loftet är ${fmtSqM(metrics.loftAreaSqM, lang)}, vilket ger ${fmtSqM(metrics.totalFootprintPlusLoftSqM, lang)} totalt (invändig golvyta inkl. loft ca ${fmtSqM(metrics.totalInteriorUsableSqM, lang)}).`
          : `The building footprint (BYA) is ${fmtSqM(metrics.footprintSqM, lang)} (${fmtM(metrics.widthM, lang)} × ${fmtM(metrics.depthM, lang)}) and the loft is ${fmtSqM(metrics.loftAreaSqM, lang)}, giving ${fmtSqM(metrics.totalFootprintPlusLoftSqM, lang)} total (or approx. ${fmtSqM(metrics.totalInteriorUsableSqM, lang)} interior usable floor area including the loft).`
      );
    } else {
      answers.push(
        sv
          ? `Husets byggnadsarea (BYA) är ${fmtSqM(metrics.footprintSqM, lang)} (${fmtM(metrics.widthM, lang)} × ${fmtM(metrics.depthM, lang)}), med ca ${fmtSqM(metrics.interiorGroundSqM, lang)} invändig golvyta.`
          : `The house footprint (BYA) is ${fmtSqM(metrics.footprintSqM, lang)} (${fmtM(metrics.widthM, lang)} × ${fmtM(metrics.depthM, lang)}), with approx. ${fmtSqM(metrics.interiorGroundSqM, lang)} of interior ground floor area.`
      );
    }
  }

  if (asksPrice) {
    addSource('house-price');
    const c = chunks.find((item) => item.id === 'house-price');
    if (c) answers.push(c.text);
  }
  if (asksOpenings) {
    addSource('house-openings');
    const c = chunks.find((item) => item.id === 'house-openings');
    if (c) answers.push(c.text);
  }
  if (asksRooms) {
    addSource('house-rooms');
    const c = chunks.find((item) => item.id === 'house-rooms');
    if (c) answers.push(c.text);
  }
  if (asksTerrace) {
    addSource('house-outside');
    const c = chunks.find((item) => item.id === 'house-outside');
    if (c) answers.push(c.text);
  }

  if (answers.length > 0) {
    const sources = chunks
      .filter((c) => usedIds.has(c.id))
      .map((c) => ({ title: c.title, kind: 'house' as const }));
    return { answer: answers.join('\n\n'), sources };
  }

  const retrieved = retrieveHouseChunks(chunks, question, 2);
  return {
    answer: retrieved.map((c) => c.text).join('\n\n'),
    sources: retrieved.map((c) => ({ title: c.title, kind: 'house' as const }))
  };
}
