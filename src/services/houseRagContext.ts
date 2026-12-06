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
  isConcrete: boolean,
  wallThickM = 0.18
) {
  const wt = wallThickM;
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
  wallThicknessMm?: number;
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

export interface HouseMaterialTakeoff {
  facadeWood: {
    grossWallSqM: number;
    openingsDeductSqM: number;
    concreteDeductSqM: number;
    netFacadeSqM: number;
    withWasteSqM: number;
    boardSizeId: string;
    claddingLm: number;
    coverBattenLm: number;
    furringBattenLm: number;
  };
  framingAndScaffolding: {
    wallStudCount: number;
    wallStudLm: number;
    floorJoistCount: number;
    floorJoistLm: number;
    loftJoistCount: number;
    loftJoistLm: number;
    roofRafterCount: number;
    roofRafterLm: number;
    totalStructuralBeamsCount: number;
    scaffoldingAreaSqM: number;
    scaffoldingBaysCount: number;
    scaffoldingLevels: number;
  };
  plasterboards: {
    interiorWallSqM: number;
    interiorCeilingSqM: number;
    totalDrywallSqM: number;
    boards1200x2400: number;
    boards900x2400: number;
  };
  flooringAndCellplastic: {
    groundFloorSqM: number;
    floorChipboardSqM: number;
    floorChipboardSheets: number;
    finishedFloorSqM: number;
    loftFloorboardLm: number;
    cellplasticSqM: number;
    cellplasticThicknessMm: number;
    cellplasticVolumeM3: number;
    cellplasticSheets100mm: number;
  };
  insulation: {
    wallInsulationSqM: number;
    wallInsulationVolumeM3: number;
    roofInsulationSqM: number;
    roofInsulationVolumeM3: number;
    floorWoolSqM: number;
    floorWoolVolumeM3: number;
    totalMineralWoolSqM: number;
    totalMineralWoolVolumeM3: number;
    vapourBarrierSqM: number;
    windBarrierSqM: number;
  };
  terraceAndSauna: {
    terraceAreaSqM: number;
    deckingBoardsLm: number;
    terraceJoistCount: number;
    terraceJoistLm: number;
    terraceScrewsCount: number;
    terraceRoofSqM: number;
    hasSauna: boolean;
    saunaFootprintSqM: number;
    saunaExteriorCladdingSqM: number;
    saunaExteriorCladdingLm: number;
    saunaInteriorPanelSqM: number;
    saunaFoilBarrierSqM: number;
    saunaInsulationSqM: number;
    saunaBenchTimberLm: number;
    hasShed: boolean;
    shedFootprintSqM: number;
    shedCladdingSqM: number;
  };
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
  bom: HouseMaterialTakeoff;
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

function fmtM3(n: number, lang: RagLang): string {
  const s = n.toFixed(1);
  return lang === 'sv' ? `${s.replace('.', ',')} m³` : `${s} m³`;
}

function fmtLm(n: number, lang: RagLang): string {
  return lang === 'sv' ? `${Math.round(n)} lpm` : `${Math.round(n)} lm`;
}

function claddingEffectiveCoverM(sizeId: string): number {
  switch (sizeId) {
    case '22x95': return 0.085;
    case '22x120': return 0.11;
    case '22x170': return 0.16;
    case '22x145':
    default: return 0.135;
  }
}

function saunaCabinTarget(size?: string): { w: number; d: number } {
  if (size === 'compact') return { w: 1.8, d: 1.6 };
  if (size === 'large') return { w: 2.6, d: 2.2 };
  return { w: 2.2, d: 2.0 };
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
  const wallThickM = Math.max(
    0.12,
    Math.min(0.45, (snapshot.wallThicknessMm ?? EXTERIOR_WALL_THICK_M * 1000) / 1000)
  );
  const footprintSqM = round1(widthM * depthM);
  const interiorW = Math.max(0.5, widthM - wallThickM * 2);
  const interiorD = Math.max(0.5, depthM - wallThickM * 2);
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
      isConcreteFull,
      wallThickM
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

  // ── Live Bill of Materials (BOM) takeoff ──────────────────────────────
  const perimeterM = 2 * (widthM + depthM);
  const cosPitch = Math.max(0.5, Math.cos(pitchRad));
  const avgWallTopM = isGableRoof(roofType)
    ? (widthM * wallPlateM + depthM * ((wallPlateM + ridgeHeightM) / 2)) / (widthM + depthM)
    : (highWallM + lowWallM) / 2;
  const avgFramedWallH = Math.max(2.0, avgWallTopM - WALL_BASE);
  const grossWallSqM = round1(perimeterM * avgFramedWallH);
  const openingsDeductSqM = round1(windowsCount * 1.15 + doorsCount * 1.95 + gatesCount * 5.2);
  const concreteDeductSqM = snapshot.concreteBase
    ? round1(2 * ((snapshot.concreteWidthMm + snapshot.concreteDepthMm) / 1000) * (snapshot.concreteHeightMm / 1000))
    : 0;
  const netFacadeSqM = round1(Math.max(0, grossWallSqM - concreteDeductSqM - openingsDeductSqM));
  const withWasteSqM = round1(netFacadeSqM * 1.1);
  const coverM = claddingEffectiveCoverM(snapshot.claddingSizeId);
  const claddingLm = Math.ceil(withWasteSqM / coverM);
  const coverBattenLm = snapshot.panelOrientation === 'staende' ? claddingLm : 0;
  const furringBattenLm = Math.ceil(withWasteSqM / 0.6);

  // Framing beams & scaffolding
  const wallStudCount = Math.ceil(perimeterM / 0.6) + 8 + (doorsCount + windowsCount + gatesCount) * 2;
  const wallStudLm = Math.ceil((wallStudCount * avgFramedWallH + perimeterM * 3) * 1.1);
  const floorJoistCount = Math.ceil(widthM / 0.6) + 1;
  const floorJoistLm = Math.ceil((floorJoistCount * depthM + perimeterM) * 1.08);

  let loftJoistCount = 0;
  let loftJoistLm = 0;
  if (snapshot.hasLoft && loftAreaSqM > 0) {
    const bounds = loftDeckBounds(
      widthM,
      depthM,
      loftAreaSqM,
      snapshot.loftPlacement,
      snapshot.loftCount === 'tva',
      snapshot.concreteBase
    );
    const lW = Math.max(0.8, bounds.maxX - bounds.minX);
    const lD = Math.max(0.8, bounds.maxZ - bounds.minZ);
    const joistSpan = Math.min(lW, lD);
    const joistRun = Math.max(lW, lD);
    loftJoistCount = Math.ceil(joistRun / 0.6) + 1;
    loftJoistLm = Math.ceil((loftJoistCount * joistSpan + joistRun * 2) * 1.08);
  }

  const overhangM = snapshot.flushRoof ? 0.05 : 0.45;
  const rafterSpan = roofType === 'pulpettak' && widthFall ? widthM : depthM;
  const rafterRun = roofType === 'pulpettak' && widthFall ? depthM : widthM;
  const rafterLengthM = rafterSpan / cosPitch + overhangM * 2;
  const roofRafterCount = Math.ceil(rafterRun / 0.6) + 1;
  const roofRafterLm = Math.ceil(roofRafterCount * rafterLengthM * 1.08);
  const totalStructuralBeamsCount = wallStudCount + floorJoistCount + loftJoistCount + roofRafterCount;

  const scaffoldingBaysCount =
    Math.ceil((widthM + 1.4) / 3.07) * 2 + Math.ceil((depthM + 1.4) / 3.07) * 2;
  const scaffoldingLevels = Math.max(1, Math.ceil((heightM - 1.2) / 2.0));
  const scaffoldingAreaSqM = round1((perimeterM + 4 * 1.4) * Math.max(2.5, heightM));

  // Plasterboards (interior drywall)
  const interiorPerimeterM = 2 * (interiorW + interiorD);
  const exteriorInnerWallSqM = Math.max(0, interiorPerimeterM * Math.max(2.0, avgFramedWallH - 0.15) - openingsDeductSqM);
  const partitionWallSqM = rooms.reduce((sum, r) => sum + (r.w + r.d) * 2.4 * 2, 0);
  const interiorWallSqM = round1(exteriorInnerWallSqM + partitionWallSqM);
  const interiorCeilingSqM = round1(interiorGroundSqM / cosPitch + (snapshot.hasLoft ? loftAreaSqM : 0));
  const totalDrywallSqM = round1((interiorWallSqM + interiorCeilingSqM) * 1.1);
  const boards1200x2400 = Math.ceil(totalDrywallSqM / 2.88);
  const boards900x2400 = Math.ceil(totalDrywallSqM / 2.16);

  // Flooring panels & EPS cellplastic
  const floorChipboardSqM = round1(interiorGroundSqM * 1.1);
  const floorChipboardSheets = Math.ceil(floorChipboardSqM / 1.488);
  const finishedFloorSqM = round1((interiorGroundSqM + loftAreaSqM) * 1.1);
  const loftFloorboardLm = snapshot.hasLoft && loftAreaSqM > 0 ? Math.ceil((loftAreaSqM * 1.1) / 0.112) : 0;
  const cellplasticSqM = round1(footprintSqM * 1.05);
  const cellplasticThicknessMm = 300;
  const cellplasticVolumeM3 = round1(cellplasticSqM * (cellplasticThicknessMm / 1000));
  const cellplasticSheets100mm = Math.ceil((cellplasticSqM * 3) / 0.72);

  // Mineral wool insulation & barriers
  const wallInsulationSqM = round1(netFacadeSqM * 1.08);
  const wallInsulationThickM = Math.max(0.145, wallThickM - 0.035);
  const wallInsulationVolumeM3 = round1(wallInsulationSqM * wallInsulationThickM);
  const roofInsulationSqM = round1((footprintSqM / cosPitch) * 1.08);
  const roofInsulationVolumeM3 = round1(roofInsulationSqM * 0.22);
  const floorWoolSqM = round1((interiorGroundSqM + loftAreaSqM) * 1.08);
  const floorWoolVolumeM3 = round1(interiorGroundSqM * 1.08 * 0.195 + loftAreaSqM * 1.08 * 0.095);
  const totalMineralWoolSqM = round1(wallInsulationSqM + roofInsulationSqM + floorWoolSqM);
  const totalMineralWoolVolumeM3 = round1(wallInsulationVolumeM3 + roofInsulationVolumeM3 + floorWoolVolumeM3);
  const vapourBarrierSqM = round1((wallInsulationSqM + roofInsulationSqM) * 1.15);
  const windBarrierSqM = round1((wallInsulationSqM + roofInsulationSqM) * 1.15);

  // Terrace, Sauna & Shed takeoff
  let terraceJoistCount = 0;
  let terraceJoistLmRaw = 0;
  let terraceRoofSqMRaw = 0;
  let hasSauna = snapshot.sizeId === 'size-sauna';
  let saunaFootprintSqMRaw = 0;
  let saunaExtWallSqMRaw = 0;
  let saunaIntAreaSqMRaw = 0;
  let saunaBenchLmRaw = 0;
  let hasShed = false;
  let shedFootprintSqMRaw = 0;
  let shedCladdingSqMRaw = 0;

  for (const deck of snapshot.terraces ?? []) {
    const wallSpan = deck.side === 'front' || deck.side === 'back' ? widthM : depthM;
    const run = deck.span === 'door' ? Math.min(2.2, wallSpan) : wallSpan;
    const area = run * deck.depth;
    const joists = Math.ceil(run / 0.6) + 1;
    terraceJoistCount += joists;
    terraceJoistLmRaw += (joists * deck.depth + run * 2) * 1.1;
    if (deck.roof) terraceRoofSqMRaw += run * Math.min(deck.depth, 3.6) * 1.1;

    if (deck.building === 'sauna') {
      hasSauna = true;
      const target = saunaCabinTarget(deck.buildingSize);
      const bW = Math.min(run * 0.85, Math.max(1.3, target.w));
      const bD = Math.min(deck.depth, Math.max(1.5, target.d));
      const cabinH = 2.35;
      const intH = 2.1;
      saunaFootprintSqMRaw += bW * bD;
      saunaExtWallSqMRaw += Math.max(4, 2 * (bW + bD) * cabinH - 1.8);
      saunaIntAreaSqMRaw += 2 * (Math.max(0.8, bW - 0.24) + Math.max(0.8, bD - 0.24)) * intH + bW * bD;
      saunaBenchLmRaw += Math.max(bW, bD) * 2 * 6 * 1.1;
    } else if (deck.building === 'shed') {
      hasShed = true;
      const bW = Math.min(run * 0.85, 2.2);
      const bD = Math.min(deck.depth, 2.0);
      shedFootprintSqMRaw += bW * bD;
      shedCladdingSqMRaw += Math.max(4, 2 * (bW + bD) * 2.35 - 1.8) * 1.1;
    }
  }

  if (snapshot.sizeId === 'size-sauna' && saunaFootprintSqMRaw === 0) {
    const sW = Math.max(1.8, interiorW * 0.55);
    const sD = Math.max(1.6, interiorD);
    saunaFootprintSqMRaw = sW * sD;
    saunaExtWallSqMRaw = netFacadeSqM;
    saunaIntAreaSqMRaw = 2 * (sW + sD) * 2.15 + sW * sD;
    saunaBenchLmRaw = Math.max(sW, sD) * 2 * 6 * 1.1;
  }

  const deckingBoardsLm = terraceTotalSqM > 0 ? Math.ceil(terraceTotalSqM * 1.1 * 8.0) : 0;
  const terraceJoistLm = Math.ceil(terraceJoistLmRaw);
  const terraceScrewsCount = terraceTotalSqM > 0 ? Math.ceil(terraceTotalSqM * 38) : 0;
  const terraceRoofSqM = round1(terraceRoofSqMRaw);

  const saunaFootprintSqM = round1(saunaFootprintSqMRaw);
  const saunaExteriorCladdingSqM = round1(saunaExtWallSqMRaw * 1.1);
  const saunaExteriorCladdingLm = Math.ceil(saunaExteriorCladdingSqM / coverM);
  const saunaInteriorPanelSqM = round1(saunaIntAreaSqMRaw * 1.1);
  const saunaFoilBarrierSqM = round1(saunaIntAreaSqMRaw * 1.15);
  const saunaInsulationSqM = round1(saunaIntAreaSqMRaw * 1.08);
  const saunaBenchTimberLm = Math.ceil(saunaBenchLmRaw);

  const bom: HouseMaterialTakeoff = {
    facadeWood: {
      grossWallSqM,
      openingsDeductSqM,
      concreteDeductSqM,
      netFacadeSqM,
      withWasteSqM,
      boardSizeId: snapshot.claddingSizeId,
      claddingLm,
      coverBattenLm,
      furringBattenLm
    },
    framingAndScaffolding: {
      wallStudCount,
      wallStudLm,
      floorJoistCount,
      floorJoistLm,
      loftJoistCount,
      loftJoistLm,
      roofRafterCount,
      roofRafterLm,
      totalStructuralBeamsCount,
      scaffoldingAreaSqM,
      scaffoldingBaysCount,
      scaffoldingLevels
    },
    plasterboards: {
      interiorWallSqM,
      interiorCeilingSqM,
      totalDrywallSqM,
      boards1200x2400,
      boards900x2400
    },
    flooringAndCellplastic: {
      groundFloorSqM: interiorGroundSqM,
      floorChipboardSqM,
      floorChipboardSheets,
      finishedFloorSqM,
      loftFloorboardLm,
      cellplasticSqM,
      cellplasticThicknessMm,
      cellplasticVolumeM3,
      cellplasticSheets100mm
    },
    insulation: {
      wallInsulationSqM,
      wallInsulationVolumeM3,
      roofInsulationSqM,
      roofInsulationVolumeM3,
      floorWoolSqM,
      floorWoolVolumeM3,
      totalMineralWoolSqM,
      totalMineralWoolVolumeM3,
      vapourBarrierSqM,
      windBarrierSqM
    },
    terraceAndSauna: {
      terraceAreaSqM: terraceTotalSqM,
      deckingBoardsLm,
      terraceJoistCount,
      terraceJoistLm,
      terraceScrewsCount,
      terraceRoofSqM,
      hasSauna,
      saunaFootprintSqM,
      saunaExteriorCladdingSqM,
      saunaExteriorCladdingLm,
      saunaInteriorPanelSqM,
      saunaFoilBarrierSqM,
      saunaInsulationSqM,
      saunaBenchTimberLm,
      hasShed,
      shedFootprintSqM: round1(shedFootprintSqMRaw),
      shedCladdingSqM: round1(shedCladdingSqMRaw)
    }
  };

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
    totalPrice: snapshot.totalPrice,
    bom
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

  const { bom } = metrics;

  const bomFacadeText = sv
    ? `Fasadpanel & yttervirke (inkl. 10 % spill): brutto väggyta ${fmtSqM(bom.facadeWood.grossWallSqM, lang)}, avdrag öppningar ${fmtSqM(bom.facadeWood.openingsDeductSqM, lang)}${bom.facadeWood.concreteDeductSqM > 0 ? ` och betongstomme ${fmtSqM(bom.facadeWood.concreteDeductSqM, lang)}` : ''}, netto fasadyta ${fmtSqM(bom.facadeWood.netFacadeSqM, lang)}. Att köpa (${bom.facadeWood.boardSizeId} mm ${snapshot.panelOrientation === 'liggande' ? 'liggande' : 'stående'} panel): ca ${fmtSqM(bom.facadeWood.withWasteSqM, lang)} ≈ ${fmtLm(bom.facadeWood.claddingLm, lang)}.${bom.facadeWood.coverBattenLm > 0 ? ` Lockläkt (22×45 mm): ca ${fmtLm(bom.facadeWood.coverBattenLm, lang)}.` : ''} Spikläkt (28×70 mm cc 600): ca ${fmtLm(bom.facadeWood.furringBattenLm, lang)}.`
    : `Facade wood & cladding (incl. 10% waste): gross wall area ${fmtSqM(bom.facadeWood.grossWallSqM, lang)}, minus openings ${fmtSqM(bom.facadeWood.openingsDeductSqM, lang)}${bom.facadeWood.concreteDeductSqM > 0 ? ` and concrete base ${fmtSqM(bom.facadeWood.concreteDeductSqM, lang)}` : ''}, net timber facade ${fmtSqM(bom.facadeWood.netFacadeSqM, lang)}. To buy (${bom.facadeWood.boardSizeId} mm ${snapshot.panelOrientation === 'liggande' ? 'horizontal' : 'vertical'} cladding): approx. ${fmtSqM(bom.facadeWood.withWasteSqM, lang)} ≈ ${fmtLm(bom.facadeWood.claddingLm, lang)}.${bom.facadeWood.coverBattenLm > 0 ? ` Cover battens (22×45 mm): approx. ${fmtLm(bom.facadeWood.coverBattenLm, lang)}.` : ''} Furring battens (28×70 mm @ cc 600 mm): approx. ${fmtLm(bom.facadeWood.furringBattenLm, lang)}.`;

  const bomFramingText = sv
    ? `Stomvirke, reglar & byggställning: totalt ca ${bom.framingAndScaffolding.totalStructuralBeamsCount} st huvudreglar/bjälkar (C24 cc 600 mm) — ytterväggsreglar 45×145 mm: ${bom.framingAndScaffolding.wallStudCount} st (${fmtLm(bom.framingAndScaffolding.wallStudLm, lang)} inkl. syll/hammarband); golvbjälklag 45×195 mm: ${bom.framingAndScaffolding.floorJoistCount} st (${fmtLm(bom.framingAndScaffolding.floorJoistLm, lang)}); ${bom.framingAndScaffolding.loftJoistCount > 0 ? `loftbjälklag 45×195 mm: ${bom.framingAndScaffolding.loftJoistCount} st (${fmtLm(bom.framingAndScaffolding.loftJoistLm, lang)}); ` : ''}takbjälkar/takstolar 45×195–220 mm: ${bom.framingAndScaffolding.roofRafterCount} st (${fmtLm(bom.framingAndScaffolding.roofRafterLm, lang)}). Byggställning runt hela huset: ca ${fmtSqM(bom.framingAndScaffolding.scaffoldingAreaSqM, lang)} fasadställning (${bom.framingAndScaffolding.scaffoldingBaysCount} st 3,07 m-fack i ${bom.framingAndScaffolding.scaffoldingLevels} bomlag/nivåer).`
    : `Structural framing beams & scaffolding: approx. ${bom.framingAndScaffolding.totalStructuralBeamsCount} main structural members (C24 @ cc 600 mm) — wall studs 45×145 mm: ${bom.framingAndScaffolding.wallStudCount} pcs (${fmtLm(bom.framingAndScaffolding.wallStudLm, lang)} incl. sill & double top plate); floor joists 45×195 mm: ${bom.framingAndScaffolding.floorJoistCount} pcs (${fmtLm(bom.framingAndScaffolding.floorJoistLm, lang)}); ${bom.framingAndScaffolding.loftJoistCount > 0 ? `loft joists 45×195 mm: ${bom.framingAndScaffolding.loftJoistCount} pcs (${fmtLm(bom.framingAndScaffolding.loftJoistLm, lang)}); ` : ''}roof rafters 45×195–220 mm: ${bom.framingAndScaffolding.roofRafterCount} pcs (${fmtLm(bom.framingAndScaffolding.roofRafterLm, lang)}). Facade scaffolding around the full perimeter: approx. ${fmtSqM(bom.framingAndScaffolding.scaffoldingAreaSqM, lang)} (${bom.framingAndScaffolding.scaffoldingBaysCount} modular 3.07 m bays across ${bom.framingAndScaffolding.scaffoldingLevels} working level(s)).`;

  const bomDrywallFloorText = sv
    ? `Gipsskivor, golvskivor & cellplast (inkl. spill): invändiga väggar ${fmtSqM(bom.plasterboards.interiorWallSqM, lang)} + innertak ${fmtSqM(bom.plasterboards.interiorCeilingSqM, lang)} = ${fmtSqM(bom.plasterboards.totalDrywallSqM, lang)} gips (13 mm), dvs ca ${bom.plasterboards.boards1200x2400} st standard gipsskivor (1200×2400 mm) eller ${bom.plasterboards.boards900x2400} st ergoskivor (900×2400 mm). Golvspånskivor 22 mm (620×2400 mm): ca ${fmtSqM(bom.flooringAndCellplastic.floorChipboardSqM, lang)} = ${bom.flooringAndCellplastic.floorChipboardSheets} skivor. Ytgolv (parkett/trägolv inkl. loft): ca ${fmtSqM(bom.flooringAndCellplastic.finishedFloorSqM, lang)}.${bom.flooringAndCellplastic.loftFloorboardLm > 0 ? ` Loftgolv 28×120 mm spontat: ca ${fmtLm(bom.flooringAndCellplastic.loftFloorboardLm, lang)}.` : ''} Cellplast (EPS S80/S100 i golv/platta, ${bom.flooringAndCellplastic.cellplasticThicknessMm} mm = 3×100 mm): ${fmtSqM(bom.flooringAndCellplastic.cellplasticSqM, lang)} yta = ${fmtM3(bom.flooringAndCellplastic.cellplasticVolumeM3, lang)} ≈ ${bom.flooringAndCellplastic.cellplasticSheets100mm} st 100 mm-skivor (600×1200 mm).`
    : `Plasterboards, flooring panels & EPS cellplastic (incl. waste): interior walls ${fmtSqM(bom.plasterboards.interiorWallSqM, lang)} + ceilings ${fmtSqM(bom.plasterboards.interiorCeilingSqM, lang)} = ${fmtSqM(bom.plasterboards.totalDrywallSqM, lang)} drywall (13 mm) — approx. ${bom.plasterboards.boards1200x2400} standard plasterboards (1200×2400 mm) or ${bom.plasterboards.boards900x2400} ergonomic boards (900×2400 mm). Flooring subfloor chipboard panels (22×620×2400 mm): approx. ${fmtSqM(bom.flooringAndCellplastic.floorChipboardSqM, lang)} = ${bom.flooringAndCellplastic.floorChipboardSheets} panels. Finished flooring (ground + loft): approx. ${fmtSqM(bom.flooringAndCellplastic.finishedFloorSqM, lang)}.${bom.flooringAndCellplastic.loftFloorboardLm > 0 ? ` Loft floorboards (28×120 mm): approx. ${fmtLm(bom.flooringAndCellplastic.loftFloorboardLm, lang)}.` : ''} Floor EPS cellplastic insulation (${bom.flooringAndCellplastic.cellplasticThicknessMm} mm = 3×100 mm layers): ${fmtSqM(bom.flooringAndCellplastic.cellplasticSqM, lang)} area = ${fmtM3(bom.flooringAndCellplastic.cellplasticVolumeM3, lang)} ≈ ${bom.flooringAndCellplastic.cellplasticSheets100mm} sheets of 100×600×1200 mm EPS.`;

  const bomInsulationText = sv
    ? `Isolering (mineralull) & tätskikt (inkl. 8 % spill): ytterväggar (145+45 = 190 mm): ${fmtSqM(bom.insulation.wallInsulationSqM, lang)} (${fmtM3(bom.insulation.wallInsulationVolumeM3, lang)}); tak/snedtak (220 mm): ${fmtSqM(bom.insulation.roofInsulationSqM, lang)} (${fmtM3(bom.insulation.roofInsulationVolumeM3, lang)}); träbjälklag/golv (195 mm + 95 mm loft): ${fmtSqM(bom.insulation.floorWoolSqM, lang)} (${fmtM3(bom.insulation.floorWoolVolumeM3, lang)}). Totalt mineralull: ${fmtSqM(bom.insulation.totalMineralWoolSqM, lang)} (${fmtM3(bom.insulation.totalMineralWoolVolumeM3, lang)}). Ångspärr/byggfolie (inkl. 15 % överlapp): ca ${fmtSqM(bom.insulation.vapourBarrierSqM, lang)}. Vindskyddsduk: ca ${fmtSqM(bom.insulation.windBarrierSqM, lang)}.`
    : `Mineral wool insulation & membranes (incl. 8% waste): exterior walls (145+45 = 190 mm): ${fmtSqM(bom.insulation.wallInsulationSqM, lang)} (${fmtM3(bom.insulation.wallInsulationVolumeM3, lang)}); roof/ceiling (220 mm): ${fmtSqM(bom.insulation.roofInsulationSqM, lang)} (${fmtM3(bom.insulation.roofInsulationVolumeM3, lang)}); timber floor/loft joists (195 mm + 95 mm loft): ${fmtSqM(bom.insulation.floorWoolSqM, lang)} (${fmtM3(bom.insulation.floorWoolVolumeM3, lang)}). Total mineral wool: ${fmtSqM(bom.insulation.totalMineralWoolSqM, lang)} (${fmtM3(bom.insulation.totalMineralWoolVolumeM3, lang)}). Vapour barrier film (incl. 15% overlap): approx. ${fmtSqM(bom.insulation.vapourBarrierSqM, lang)}. Wind barrier membrane: approx. ${fmtSqM(bom.insulation.windBarrierSqM, lang)}.`;

  const terraceBomPart = bom.terraceAndSauna.terraceAreaSqM > 0
    ? (sv
      ? `Altan (${fmtSqM(bom.terraceAndSauna.terraceAreaSqM, lang)}): trallvirke 28×120 mm NTR-AB ca ${fmtLm(bom.terraceAndSauna.deckingBoardsLm, lang)} (inkl. 10 % spill), altanreglar 45×145 mm cc 600 + bärlinor: ${bom.terraceAndSauna.terraceJoistCount} reglar (totalt ca ${fmtLm(bom.terraceAndSauna.terraceJoistLm, lang)}), trallskruv ca ${bom.terraceAndSauna.terraceScrewsCount} st.${bom.terraceAndSauna.terraceRoofSqM > 0 ? ` Altantak: ca ${fmtSqM(bom.terraceAndSauna.terraceRoofSqM, lang)}.` : ''}`
      : `Terrace (${fmtSqM(bom.terraceAndSauna.terraceAreaSqM, lang)}): 28×120 mm decking boards approx. ${fmtLm(bom.terraceAndSauna.deckingBoardsLm, lang)} (incl. 10% waste), 45×145 mm joists @ cc 600 mm + carrier beams: ${bom.terraceAndSauna.terraceJoistCount} joists (approx. ${fmtLm(bom.terraceAndSauna.terraceJoistLm, lang)} total), decking screws approx. ${bom.terraceAndSauna.terraceScrewsCount} pcs.${bom.terraceAndSauna.terraceRoofSqM > 0 ? ` Terrace roof area: approx. ${fmtSqM(bom.terraceAndSauna.terraceRoofSqM, lang)}.` : ''}`)
    : (sv ? 'Ingen altan är tillagd just nu.' : 'No terrace is currently added.');

  const saunaBomPart = bom.terraceAndSauna.hasSauna
    ? (sv
      ? ` Bastu (ca ${fmtSqM(bom.terraceAndSauna.saunaFootprintSqM, lang)}): ytterpanel ca ${fmtSqM(bom.terraceAndSauna.saunaExteriorCladdingSqM, lang)} (${fmtLm(bom.terraceAndSauna.saunaExteriorCladdingLm, lang)}), invändig bastupanel i asp/al ca ${fmtSqM(bom.terraceAndSauna.saunaInteriorPanelSqM, lang)}, bastufolie (aluminium) ca ${fmtSqM(bom.terraceAndSauna.saunaFoilBarrierSqM, lang)}, bastuisolering (70–95 mm) ca ${fmtSqM(bom.terraceAndSauna.saunaInsulationSqM, lang)}, lavvirke i asp (28×90 mm, 2 nivåer) ca ${fmtLm(bom.terraceAndSauna.saunaBenchTimberLm, lang)}.`
      : ` Sauna (approx. ${fmtSqM(bom.terraceAndSauna.saunaFootprintSqM, lang)}): exterior cladding approx. ${fmtSqM(bom.terraceAndSauna.saunaExteriorCladdingSqM, lang)} (${fmtLm(bom.terraceAndSauna.saunaExteriorCladdingLm, lang)}), interior aspen/alder sauna panelling approx. ${fmtSqM(bom.terraceAndSauna.saunaInteriorPanelSqM, lang)}, aluminium foil vapour barrier approx. ${fmtSqM(bom.terraceAndSauna.saunaFoilBarrierSqM, lang)}, sauna mineral wool insulation (70–95 mm) approx. ${fmtSqM(bom.terraceAndSauna.saunaInsulationSqM, lang)}, aspen bench timber (28×90 mm, 2 tiers) approx. ${fmtLm(bom.terraceAndSauna.saunaBenchTimberLm, lang)}.`)
    : (sv ? ' Ingen bastu är vald just nu (kan läggas till på altanen under fliken Altan eller via husmodellen Bastu).' : ' No sauna is currently added (you can add one on a terrace under the Terrace tab or choose the Sauna model).');

  const shedBomPart = bom.terraceAndSauna.hasShed
    ? (sv
      ? ` Förråd på altan (${fmtSqM(bom.terraceAndSauna.shedFootprintSqM, lang)}): ytterpanel ca ${fmtSqM(bom.terraceAndSauna.shedCladdingSqM, lang)}.`
      : ` Terrace shed (${fmtSqM(bom.terraceAndSauna.shedFootprintSqM, lang)}): exterior cladding approx. ${fmtSqM(bom.terraceAndSauna.shedCladdingSqM, lang)}.`)
    : '';

  const bomTerraceSaunaText = `${terraceBomPart}${saunaBomPart}${shedBomPart}`;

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
    },
    {
      id: 'bom-facade-cladding',
      topic: 'bom-facade',
      title: sv ? 'Materialåtgång: Fasadpanel & läkt' : 'Materials: Facade Wood & Cladding',
      text: bomFacadeText,
      keywords: ['facade', 'fasad', 'fasadpanel', 'cladding', 'panel', 'wood', 'virke', 'tra', 'lakt', 'locklakt', 'spiklakt', 'batten', 'buy', 'kopa', 'material', 'bom', 'takeoff', 'how much', 'hur mycket']
    },
    {
      id: 'bom-framing-scaffolding',
      topic: 'bom-framing',
      title: sv ? 'Materialåtgång: Reglar, stomme & byggställning' : 'Materials: Framing Beams & Scaffolding',
      text: bomFramingText,
      keywords: ['beam', 'beams', 'stud', 'studs', 'joist', 'joists', 'rafter', 'rafters', 'framing', 'scaffold', 'scaffolding', 'byggstallning', 'stallning', 'reglar', 'regel', 'bjalklag', 'takstol', 'takstolar', 'stomme', 'c24', 'virke', 'material', 'bom']
    },
    {
      id: 'bom-drywall-flooring-eps',
      topic: 'bom-drywall-flooring',
      title: sv ? 'Materialåtgång: Gipsskivor, golv & cellplast' : 'Materials: Plasterboards, Flooring & EPS Cellplastic',
      text: bomDrywallFloorText,
      keywords: ['plaster', 'plasterboard', 'plasterboards', 'drywall', 'gypsum', 'gips', 'gipsskivor', 'gipsskiva', 'floor', 'flooring', 'chipboard', 'golv', 'golvskivor', 'golvspanskivor', 'parkett', 'cellplast', 'cellplastic', 'eps', 'frigolit', 'slab', 'platta', 'panels', 'skivor', 'material', 'bom']
    },
    {
      id: 'bom-insulation',
      topic: 'bom-insulation',
      title: sv ? 'Materialåtgång: Isolering & tätskikt' : 'Materials: Insulation & Vapour Barrier',
      text: bomInsulationText,
      keywords: ['insulation', 'insulate', 'isolering', 'isolera', 'mineral', 'wool', 'ull', 'mineralull', 'rockwool', 'glasull', 'vapour', 'vapor', 'angsparr', 'byggfolie', 'wind', 'vindskydd', 'vindskyddsduk', 'material', 'bom']
    },
    {
      id: 'bom-terrace-sauna',
      topic: 'bom-terrace-sauna',
      title: sv ? 'Materialåtgång: Altan & bastu' : 'Materials: Terrace & Sauna Takeoff',
      text: bomTerraceSaunaText,
      keywords: ['terrace', 'deck', 'decking', 'altan', 'trall', 'trallvirke', 'trallskruv', 'altanreglar', 'sauna', 'bastu', 'bastupanel', 'bastufolie', 'lavvirke', 'aspen', 'asp', 'shed', 'forrad', 'material', 'bom']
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
  const asksTerrace = /\b(terrace|deck|decking|altan|tradack|trall|sauna|bastu|hot tub|badtunna|light|belysning)\b/.test(q);
  const asksRoof = /\b(roof|tak|pitch|lutning|angle|vinkel|ridge|nock|pulpet|sadel|gable)\b/.test(q);
  const asksFacadeBom = /\b(facade|fasad|fasadpanel|cladding|panel|wood|virke|locklakt|spiklakt|batten)\b/.test(q);
  const asksFramingBom = /\b(beam|beams|stud|studs|joist|joists|rafter|rafters|framing|scaffold|scaffolding|byggstallning|stallning|reglar|regel|bjalklag|takstol|takstolar)\b/.test(q);
  const asksDrywallFloorBom = /\b(plaster|plasterboard|plasterboards|drywall|gypsum|gips|gipsskivor|gipsskiva|flooring|chipboard|golvskivor|golvspanskivor|cellplast|cellplastic|eps|frigolit)\b/.test(q);
  const asksInsulationBom = /\b(insulation|insulate|isolering|isolera|mineralull|rockwool|glasull|angsparr|vapour|vapor|vindskydd)\b/.test(q);
  const asksGeneralBom = /\b(bom|takeoff|material|materials|materialatgang|shopping list|inkopslista|how much.*buy|hur mycket.*kopa)\b/.test(q);

  const answers: string[] = [];
  const usedIds = new Set<string>();
  const addSource = (id: string) => usedIds.add(id);
  const pushChunk = (id: string) => {
    if (usedIds.has(id)) return;
    const c = chunks.find((item) => item.id === id);
    if (c) {
      addSource(id);
      answers.push(c.text);
    }
  };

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

  if (asksPrice) pushChunk('house-price');
  if (asksOpenings) pushChunk('house-openings');
  if (asksRooms) pushChunk('house-rooms');
  if (asksFacadeBom) pushChunk('bom-facade-cladding');
  if (asksFramingBom) pushChunk('bom-framing-scaffolding');
  if (asksDrywallFloorBom) pushChunk('bom-drywall-flooring-eps');
  if (asksInsulationBom) pushChunk('bom-insulation');
  if (asksTerrace) {
    if (asksGeneralBom || asksFacadeBom || asksFramingBom || asksDrywallFloorBom || asksInsulationBom || /\b(trall|decking|bastupanel|lavvirke|material|buy|kopa|need|behover|how much|hur mycket)\b/.test(q)) {
      pushChunk('bom-terrace-sauna');
    } else {
      pushChunk('house-outside');
      if (metrics.bom.terraceAndSauna.terraceAreaSqM > 0 || metrics.bom.terraceAndSauna.hasSauna) {
        pushChunk('bom-terrace-sauna');
      }
    }
  }
  if (asksGeneralBom && !asksFacadeBom && !asksFramingBom && !asksDrywallFloorBom && !asksInsulationBom && !asksTerrace) {
    pushChunk('bom-facade-cladding');
    pushChunk('bom-framing-scaffolding');
    pushChunk('bom-drywall-flooring-eps');
    pushChunk('bom-insulation');
    pushChunk('bom-terrace-sauna');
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
