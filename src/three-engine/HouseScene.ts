import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  PULPET_PITCH_DEG,
  type CameraView,
  type MaterialKey,
  type WallSlot,
  type LoftPlacement,
  type LoftCount,
  type LoftStairPosition,
  type LoftStairType,
  type PanelOrientation,
  type RoofCovering
} from '../store/useConfigStore';
import { STUGAN_V4_ROOF_PITCH_DEG } from '../store/stuganV4';
import { bandSlotCountForWall } from '../store/wallSlots';
import {
  normalizeBuildingRoof,
  terraceAdditionLayout,
  terraceBoardLayout,
  terraceRoofSpec,
  type HouseTerrace,
  type TerraceSide
} from '../outside/terrace';
import { addTerraceCabin } from './terraceBuilding';
import { buildTerracePergola } from './terracePergola';
import { addTerraceHotTub, hotTubPlacementFromWall } from './terraceHotTub';
import { connectedSaunaDoorOpenValue, saunaDoorOpeningOnWall } from './saunaFixtures';
import { computeDoorCanopyLayout, isDoorCoveredByAddition } from '../outside/canopy';
import {
  acceptFasciaTrimColor,
  acceptRoofOverhangVersion,
  cornerBoardRoofTrimDropM,
  fasciaEavesDropM,
  fasciaTrimMaterialProps,
  recessedSoffitLightCenterY,
  roofBeamsAlongDepthForOverhang,
  usesBlackFasciaCasing,
  usesOverhangSideWalls,
  usesPlankSoffitOverhang,
  usesSoffitCanopyFraming,
  usesTimberCanopyFraming,
  type FasciaTrimColor,
  type RoofOverhangVersion
} from '../outside/roofOverhang';
import { headingForFacing, type CompassFacing } from './sunPosition';
import {
  calculateCompassHeading,
  createSceneLighting,
  updateSunPosition
} from './lighting';
import {
  DEFAULT_HOUSE_LIGHTS,
  DEFAULT_FIXTURE_POWER_STEP,
  FIXTURE_CLEARANCE_M,
  LIGHTING_LAYER_INTERIOR,
  enableAllLightingLayers,
  facadeSconceCountForWall,
  fixtureEmissiveIntensity,
  fixtureLightIntensity,
  fixturePowerSpec,
  formatFixturePowerLabel,
  nextFixturePowerStep,
  parseHouseLightEdits,
  parseHouseLights,
  placeDoorSconceBeside,
  placeFacadeSconcesAlongWall,
  setExteriorOnlyLightingLayer,
  setInteriorLightingLayer,
  type DaylightMode,
  type FixturePowerKind,
  type FixturePowerStep,
  type HouseLightEdit,
  type HouseLightEdits,
  type HouseLightsConfig,
  type WallOpeningSpan
} from '../outside/houseLights';
import { cabinExteriorLightLocals, cabinHouseWallBlock } from '../outside/lights/cabin';
import { terraceDeckLightLocals } from '../outside/lights/terrace';
import {
  acceptPulpetOrientation,
  eaveLiftMm,
  gablePitchDegrees,
  isGableRoof,
  isWidthFallPulpet,
  wallPlateHeightM,
  type PulpetOrientation,
  type RoofId
} from '../store/roof';
import { inferNoteNormal, noteAxes, noteCameraTransform, noteSheetTransform, noteTiltRadians, stickFacing, NOTE_SURFACE_SCALE } from '../notes/surface';
import { paintBoards } from '../color/paint';
import {
  INTERIOR_FLOOR_TOP,
  LOFT_FLOORBOARD,
  LOFT_JOIST,
  curvedLoftStair,
  canSelectInteriorRoom,
  groundIsLockedInLoft,
  loftEndPoint,
  loftEndRotation,
  loftIsGhosted,
  loftIsLockedInInterior,
  loftJoistTop,
  loftStairOpening,
  loftStairRun,
  loftStairTreads,
  straightLoftStair,
  isLoftRoom,
  loftWallStudsVisible,
  loftDeckBounds,
  loftStairClearRect,
  maximizeLoftBedroom,
  loftRailBlockedSpans,
  loftSupportPostZs,
  subtractRailSpans,
  type LoftBounds
} from './loftLevel';
import { ceilingStations, loftCeilingY, sliceStations, type CeilingStation, type RoofSlope } from './roofClearance';
import {
  DOOR_CORNER_CLEARANCE_M,
  DOOR_OVERHANG_WALL_EXTRA_M,
  NARROW_TALL,
  OVERLIGHT,
  PORTRAIT_PANORAMA,
  clampRectHoleToSlopedRoof,
  containWindowInPanel,
  fittedDoorOpening,
  fittedWideDoorOpening,
  fittedWindowOpening,
  narrowTallPane,
  openingClearOfRoof,
  overlightHeight,
  portraitPane,
  rhythmOpeningsAlongRun,
  rhythmOpeningsForPanel,
  windowOpeningChanged,
  type CornerSide
} from './windowFit';
import { doorwayOffsetTowardLeft, fitRoom, innerHalf, leftWallFromDoorway, oppositeRoomWall, rightWallFromDoorway, roomDoorClearance, roomDoorSide, roomFootprint, roomWallRuns, shellSides, SHELL_TOUCH, bedroomBedPlacement, type RoomBox, type RoomDoorSide, type ShellSides, type RoomBounds } from './roomWalls';
import { bathroomTileModel, bedModel, coffeeTableModel, kitchenModel, modernArmchairModel, rugModel, saunaGlassDoorModel, seatingModel, showerModel, towelHeaterModel, toiletModel, underStairStorageModel, vanityModel } from './interiorFurnishings';
import type { PlacedInteriorFurniture } from './placedInteriorFurniture';
import { centerFurnitureBoundsAtX, findWallFurniture, type FurniturePlacement, type FurnitureWall } from './furnishingLayout';
import {
  CONCRETE_WALL_THICK_M,
  concreteCrownHeightM,
  isConcreteFoundationOnly,
  timberShellOnConcrete
} from '../store/paabyggnad';
import { MEASURE_CURSOR } from '../measure/length';
import {
  batchBoxMeshesInGroup,
  worldBoundsForTarget
} from './instancedBatch';
import { buildDimensionLines as buildDimensionLinesMesh } from './dimensionLines';
import {
  computeUnobstructedViewportCenter,
  computeViewportPanScalars
} from './viewportCenter';
import {
  buildGardenItemModel,
  buildGardenPlotGroup,
  clampHouseInPlot,
  snapGardenItemPosition,
  type GardenGroundSurface,
  type GardenItem,
  type GardenPlotConfig
} from './gardenElements';
import { buildHearthFlues, buildHearthItemModel, rotatedHearthFootprint, type HearthItem } from './hearthItems';
import {
  DEFAULT_WALKTHROUGH_SETTINGS,
  FIRST_PERSON_PIVOT_M,
  applyWalkthroughCameraModifiers,
  buildStairClimbPath,
  buildWalkthroughStages,
  clampWalkthroughSettings,
  computeFirstPersonWalkPose,
  detectKeyboardStairTrigger,
  effectiveWalkthroughFov,
  stepFirstPersonKeyboardMove,
  type WalkFlightSegment,
  type WalkZone,
  type WalkObstacleCircle,
  type WalkthroughRoomInfo,
  type WalkthroughSaunaInfo,
  type WalkthroughSettings,
  type WalkthroughStage,
  type WalkthroughState,
  type WorldStairFlight
} from './walkthroughTour';
import {
  applyCladdingRepeat,
  createCornerBoardBumpMap,
  createCornerBoardTexture,
  createPineFloorTexture,
  createRoofSurfaceMaterial,
  createVerticalPlankBumpMap,
  createVerticalPlankTexture,
  disposeGroupChildren,
  writeMetreUvs,
  writeSingleBoardUvs
} from './materials';
import {
  calculateFacingPose,
  calculateOverviewPose,
  captureCameraView,
  easeInOutCubic,
  motionReduced,
  stepCameraFlight,
  type CameraFlight
} from './cameraFlight';
import { terraceOverhangBySide } from '../services/siteHouseFacts';
const PULPET_PITCH_RAD = (PULPET_PITCH_DEG * Math.PI) / 180;
const STUGAN_PULPET_PITCH_RAD = (STUGAN_V4_ROOF_PITCH_DEG * Math.PI) / 180;
const MIN_CAMERA_GROUND_CLEARANCE_M = 0.15;
export { MEASURE_CURSOR };

interface LoftStairPlan {
  edgeX: number;
  openSign: number;
  endSign: number;
  stairZ: number;
  rise: number;
  run: number;
  opening: { width: number; depth: number };
}

export interface SceneConfig {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  /** Exterior timber wall thickness in millimetres (default 180 mm). */
  wallThicknessMm?: number;
  roofType: RoofId;
  roofCovering: RoofCovering;
  hasLoft: boolean;
  stageWalkthroughHome?: boolean;
  /** User-adjusted interior furniture placements (house-local x, z, yaw). */
  furnitureOverrides?: Record<string, { x: number; z: number; yaw: number }>;
  removedFurnitureIds?: string[];
  placedInteriorFurniture?: PlacedInteriorFurniture[];
  hearthItems?: HearthItem[];
  gardenPlot?: GardenPlotConfig;
  gardenGround?: GardenGroundSurface;
  gardenGrowthYears?: number;
  gardenItems?: GardenItem[];
  gardenTopDown?: boolean;
  cameraNavMode?: 'orbit' | 'pan';
  loftPlacement?: LoftPlacement;
  loftAreaSqMeters?: number;
  hasLoftStair?: boolean;
  loftStairType?: LoftStairType;
  loftStairPosition?: LoftStairPosition;
  loftCount?: LoftCount;
  interactionMode: 'default' | 'draw_wall' | 'place_utility' | 'place_room_bathroom' | 'place_room_bedroom' | 'place_room_kitchen' | 'place_room_storage';
  viewMode: 'utsida' | 'insida' | 'blueprint';
  /** Overhead cutaway used while the Loft category is open. */
  loftView: boolean;
  /** True when the Interior category is open. */
  interiorView: boolean;
  roofView: boolean;
  material: MaterialKey;
  /** Painted facade. When set, the boards use this colour instead of a catalog stain. */
  customHex: string | null;
  panelOrientation: PanelOrientation;
  /** Upright boards on the front door bay while the rest of the facade lies flat. */
  verticalDoorBay?: boolean;
  /** Visible board width, millimetres. 145 is the standard 22×145 board. */
  panelWidthMm: number;
  showDimensions: boolean;
  showInnerWalls?: boolean;
  selectedSlotId: string | null;
  wallSlots: Record<string, WallSlot>;
  isFullscreen?: boolean;
  /** Small roof over each exterior door. */
  doorCanopy?: boolean;
  /** Exterior try-out lights (facade / door / LED / garden). */
  houseLights?: HouseLightsConfig;
  /** Saved user offsets and removals for generated exterior fixtures. */
  houseLightEdits?: HouseLightEdits;
  /** Sun / moon / neutral sky presentation. */
  daylightMode?: DaylightMode;
  /** Roof sheet ends at the walls. A metal band covers the edge and the wall top. */
  flushRoof?: boolean;
  /** Decks around the house. At most one on each side. */
  terraces?: HouseTerrace[];
  /** Corner boards color ('same' | 'white' | 'falurod' | 'grey' | 'black' | 'wood' | hex) */
  cornerColor?: string | null;
  /** Window / door casing colour ('same' | 'white' | 'falurod' | 'grey' | 'black' | 'wood' | hex) */
  frameColor?: string | null;
  /** Metal roof outside corner trim / fascia / barge colour. */
  fasciaTrimColor?: FasciaTrimColor;
  /** Whether exterior corner boards (knutbrädor) are visible. */
  cornerBoards?: boolean;
  /** Existing concrete footprint; at 10 cm only its foundation curb remains. */
  concreteBase?: boolean;
  /** Concrete house plan, millimetres. Centered inside the timber shell. */
  concreteWidthMm?: number;
  concreteDepthMm?: number;
  /** Concrete wall height, or a 100 mm foundation-only curb. */
  concreteHeightMm?: number;
  /** Extra concrete walls inside the open shell. */
  concreteWalls?: { id: string; axis: 'x' | 'z'; offsetMm: number }[];
  /** Exterior color of the concrete walls (hex code). */
  concreteColor?: string | null;
  /** Isolated structural framing walkthrough mode */
  framingWalkthrough?: boolean;
  /** Current builder walkthrough step (1 to 7) */
  framingStep?: number;
  /** Frame steps vs outside→inside assembly peel */
  walkthroughMode?: 'frame' | 'layers';
  /** Current assembly layer peel step (1 to 6) */
  assemblyLayerStep?: number;
  /**
   * Stugan V4: pulpet falls east→west (along width). High eave on the right (+X)
   * when the south facade faces +Z.
   */
  roofFallAxis?: 'depth' | 'width';
  /** Cardinal side with the high wall on a mono-pitch (pulpettak) roof. */
  pulpetOrientation?: PulpetOrientation;
  /** Override mono-pitch degrees (Stugan V4 uses 10°). */
  pulpetPitchDeg?: number;
  /** Per-edge overhangs in metres. Defaults to the usual 0.4 m / flush 0.02 m. */
  roofOverhangs?: { front: number; back: number; left: number; right: number };
  /**
   * Deep south overhang style.
   * v1 = open timber canopy (posts, braces, header).
   * v2 = closed soffit + single post; roof beams run N–S into the eave.
   * v3 = black framed terrace bay; deep side walls; beams E–W.
   */
  roofOverhangVersion?: RoofOverhangVersion;
}

const MOVABLE_FURNITURE_LABEL_KEYS = {
  staged_kitchen: 'interior.furnitureKitchen',
  under_stair_storage: 'interior.furnitureUnderStairStorage',
  living_rug: 'interior.furnitureRug',
  living_sofa: 'interior.furnitureSofa',
  living_table: 'interior.furnitureCoffeeTable',
  living_chair: 'interior.furnitureArmchair',
  loft_bed: 'interior.furnitureLoftBed'
} as const;

type FurnitureInventoryItem = {
  id: string;
  labelKey: string;
  category: 'home' | 'bathroom';
  x: number;
  z: number;
  yaw: number;
};

type MovableFurnitureId = keyof typeof MOVABLE_FURNITURE_LABEL_KEYS;

interface OutsideAnchor {
  px: number;
  pz: number;
  rotY: number;
  doorX: number;
  width: number;
  head: number;
  wall: 'front' | 'back' | 'left' | 'right';
  slotId?: string;
  itemId?: string;
  cornerSide?: 'left' | 'right' | null;
  panelWidth?: number;
}

export interface FramingHoverItem {
  nameSv: string;
  nameEn: string;
  dimension?: string;
  step?: number;
  screenX: number;
  screenY: number;
}

export class HouseScene {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;

  // Groups
  private houseGroup: THREE.Group;
  private roofGroup: THREE.Group;
  private loftGroup: THREE.Group;
  private interiorDimensionsGroup: THREE.Group;
  private interiorDimAnchors: { id: string; kind: 'width' | 'depth' | 'highWall' | 'lowWall' | 'underLoft'; valueMm: number; pos: THREE.Vector3 }[] = [];
  private showWalkthroughDimensions = false;
  /** Pieces of a front or back loft go here so the whole deck can turn. */
  private loftBuildParent: THREE.Group | null = null;
  private loftMaterialState = new WeakMap<THREE.Material, {
    transparent: boolean;
    opacity: number;
    depthWrite: boolean;
  }>();
  private loftMeshState = new WeakMap<THREE.Mesh, {
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
  }>();
  private foundationGroup: THREE.Group;
  private wallsGroup: THREE.Group;
  private concreteGroup: THREE.Group;
  private framingGroup: THREE.Group;
  /** Exploded outside→inside wall/roof peel for the assembly-layers walkthrough. */
  private assemblyLayersGroup: THREE.Group;
  private innerWallsGroup: THREE.Group;
  private ceilingDrywallGroup: THREE.Group | null = null;
  private trussesGroup: THREE.Group;
  private dimensionsGroup: THREE.Group;
  private interiorGroup: THREE.Group;
  private readonly walkthroughFurniture = new THREE.Group();
  private readonly hearthGroup = new THREE.Group();
  private lastFireFlickerAt = 0;
  private readonly hearthFlueGroup = new THREE.Group();
  private readonly gardenGroup = new THREE.Group();
  private readonly gardenGroundGroup = new THREE.Group();
  private activeFramingMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#b45309',
    emissiveIntensity: 0.25,
    roughness: 0.45,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
  private builtFramingMat = new THREE.MeshStandardMaterial({
    color: '#eedec5',
    roughness: 0.65,
    metalness: 0.02,
    side: THREE.DoubleSide
  });
  private drywallMat!: THREE.MeshStandardMaterial;
  private highlightBox: THREE.LineSegments | null = null;
  private contactShadow: THREE.Mesh | null = null;
  private hoverBox: THREE.Object3D | null = null;
  private groundMesh: THREE.Mesh | null = null;
  private groundGrid: THREE.GridHelper | null = null;
  private gridHelper: THREE.GridHelper | null = null;
  private sunLight!: THREE.DirectionalLight;
  private skyFill!: THREE.DirectionalLight;
  private sunTarget!: THREE.Object3D;
  private hemisphereLight!: THREE.HemisphereLight;
  private ambientLight!: THREE.AmbientLight;
  private interiorFillLight!: THREE.PointLight;
  private starfield: THREE.Points | null = null;
  private fixtureLights: THREE.PointLight[] = [];
  /** Lens / LED meshes whose emissive tracks nightGain with the PointLights. */
  private fixtureGlows: { mesh: THREE.Mesh; base: number; fixtureId?: string }[] = [];
  /** Clickable fixture meshes (sconce body/lens, strips, bollards). */
  private fixturePickMeshes: THREE.Mesh[] = [];
  /** Every render object belonging to one movable fixture. */
  private fixtureObjects = new Map<string, THREE.Object3D[]>();
  private selectedFixtureId: string | null = null;
  private hoveredFixtureId: string | null = null;
  private fixtureSelectionBox: THREE.Box3Helper | null = null;
  private fixtureHoverBox: THREE.Group | null = null;
  private fixtureDragPlane = new THREE.Plane();
  private fixtureDragPoint = new THREE.Vector3();
  private draggingFixture: {
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    hasMoved: boolean;
    startPoint: THREE.Vector3;
    startEdit: HouseLightEdit;
    currentEdit: HouseLightEdit;
  } | null = null;
  /** Per-fixture LED step survives rebuilds while the scene lives. */
  private fixturePowerLevels = new Map<string, FixturePowerStep>();
  private fixturePowerKinds = new Map<string, FixturePowerKind>();
  private sunHour = 12;
  private facingDeg = 180;
  private daylightMode: DaylightMode = 'sun';
  private nightGain = 0;
  private sunUp = true;
  private compassSent = Number.NaN;
  private defaultView: CameraView | null = null;
  /** True once the opening frame has been placed, so later moves can ease. */
  private cameraReady = false;
  /** The camera is still on the framed pose, so a resize may ease it along. */
  private followFrame = true;
  private ghostShown = 0;
  /** Rebuilds that are not a view change should not fade the loft from scratch. */
  private ghostInstant = true;
  private ghostFlight: { from: number; to: number; started: number; duration: number } | null = null;
  private cameraFlight: CameraFlight | null = null;
  private shellFlight: { from: THREE.Vector3; started: number; duration: number } | null = null;
  private shellNow = new THREE.Vector3(1, 1, 1);

  private interactivePanels: THREE.Mesh[] = [];
  private selectedFurnitureId: string | null = null;
  private readonly furnitureSelectionBounds = new THREE.Box3();
  private readonly furnitureSelectionAnchor = new THREE.Vector3();
  private lastFurnitureScreenPos: { id: string; x: number; y: number; visible: boolean } | null = null;
  private draggingFurniture: {
    id: string;
    group: THREE.Group;
    pointerId: number;
    startX: number;
    startZ: number;
    currentX: number;
    currentZ: number;
    startY: number;
    startPt: { x: number; y: number; z: number };
    halfW: number;
    halfD: number;
    hasMoved: boolean;
  } | null = null;
  private selectedGardenItemId: string | null = null;
  private readonly gardenSelectionBounds = new THREE.Box3();
  private readonly gardenSelectionAnchor = new THREE.Vector3();
  private lastGardenScreenPos: { id: string; x: number; y: number; visible: boolean } | null = null;
  private draggingGardenItem: {
    id: string;
    group: THREE.Group;
    pointerId: number;
    startX: number;
    startZ: number;
    startY: number;
    currentX: number;
    currentZ: number;
    startPt: { x: number; y: number; z: number };
    hasMoved: boolean;
  } | null = null;
  private draggingHearthItem: {
    id: string;
    group: THREE.Group;
    pointerId: number;
    startX: number;
    startZ: number;
    currentX: number;
    currentZ: number;
    startPt: { x: number; y: number; z: number };
    halfW: number;
    halfD: number;
    hasMoved: boolean;
  } | null = null;
  private handClickDown: { x: number; y: number; pointerId: number } | null = null;
  private panelClickDown: { x: number; y: number; pointerId: number; slotId: string; hit: THREE.Mesh } | null = null;
  private fullscreenDoorClickDown: { x: number; y: number; pointerId: number; slotId: string } | null = null;
  private draggingRoom: {
    roomId: string;
    pointerId: number;
    startW: number;
    startD: number;
    startX: number;
    startZ: number;
    currentX: number;
    currentZ: number;
    startY: number;
    startPt: { x: number; y: number; z: number };
  } | null = null;
  /** A finger press becomes a panel selection only when it ends as a tap. */
  private panelTouchPress: {
    pointerId: number;
    slotId: string;
    x: number;
    y: number;
  } | null = null;
  private roomMovePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private roomMovePoint = new THREE.Vector3();
  private raycaster = new THREE.Raycaster();
  private labelRaycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();

  private animFrameId: number | null = null;
  private currentConfig: SceneConfig;

  // Callbacks for 3D interactions
  public onPanelClick?: (slotId: string, screenX: number, screenY: number) => void;
  public onPanelHover?: (slotId: string | null, screenX: number, screenY: number) => void;
  public onFramingItemHover?: (item: FramingHoverItem | null) => void;
  private framingHoverBox: THREE.LineSegments | null = null;
  public onSlotMove?: (fromSlotId: string, toSlotId: string) => boolean;
  public onDragStateChange?: (isDragging: boolean) => void;
  public onSlotScreenPositionUpdate?: (pos: { x: number; y: number; visible: boolean; slotId: string }) => void;
  /** Bays whose window still sticks out of the wall until the user fits it. */
  public onWindowFitOffers?: (slotIds: string[]) => void;
  private windowFitOfferIds: string[] = [];
  public onDimensionLabels?: (labels: Record<string, { x: number; y: number; visible: boolean }>) => void;
  public onNoteAnchors?: (anchors: Record<string, { x: number; y: number; visible: boolean }>) => void;
  public onNotePlanes?: (camera: string, planes: Record<string, { transform: string; visible: boolean }>) => void;
  /** Screen compass. Degrees clockwise from the top of the view to world north. */
  public onCompassDial?: (degrees: number) => void;
  public onMeasurePick?: (point: { x: number; y: number; z: number }) => void;
  /** Paint-brush hit: which house part was clicked. */
  public onPaintPick?: (target: 'facade' | 'frame' | 'corner') => void;
  /** Brief LED readout after clicking a fixture (W · lm · K). */
  public onFixturePowerReadout?: (info: {
    id: string;
    step: FixturePowerStep;
    label: string;
    x: number;
    y: number;
  }) => void;
  public onFixtureSelect?: (info: { id: string; label: string } | null) => void;
  public onFixtureHover?: (info: {
    id: string;
    label: string;
    powerLabel: string;
    x: number;
    y: number;
  } | null) => void;
  public onFixtureMove?: (id: string, edit: HouseLightEdit) => void;
  public onFurnitureMove?: (id: string, pos: { x: number; z: number; yaw: number }) => void;
  public onFurnitureSelect?: (id: string | null) => void;
  public onFurnitureInventoryChange?: (items: FurnitureInventoryItem[]) => void;
  public onFurnitureScreenPositionUpdate?: (pos: { id: string; x: number; y: number; visible: boolean } | null) => void;
  public onHearthItemMove?: (id: string, pos: { x: number; z: number; yaw: number }) => void;
  public onHearthItemSelect?: (id: string) => void;
  public onGardenItemMove?: (id: string, pos: { x: number; z: number; yaw: number }) => void;
  public onGardenItemSelect?: (id: string | null) => void;
  public onGardenItemScreenPositionUpdate?: (pos: { id: string; x: number; y: number; visible: boolean } | null) => void;
  public onFixtureDelete?: (id: string) => void;
  public onMeasureCursor?: (point: { x: number; y: number; z: number } | null) => void;
  public onMeasureScreen?: (screen: {
    start: { x: number; y: number; visible: boolean };
    end: { x: number; y: number; visible: boolean };
  } | null) => void;
  public onRoomPlaced?: (id: string, type: string, w: number, d: number, x: number, y: number, z: number) => void;
  public onRoomResize?: (id: string, w: number, d: number, x: number, y: number, z: number) => void;
  public onRoomSelect?: (id: string) => void;
  public onUtilityCoreChange?: (present: boolean) => void;
  public onWalkthroughState?: (state: WalkthroughState) => void;
  public onInteriorDimensions?: (items: {
    id: string;
    kind: 'width' | 'depth' | 'highWall' | 'lowWall' | 'underLoft';
    valueMm: number;
    x: number;
    y: number;
    visible: boolean;
  }[]) => void;
  private selectedRoomId: string | null = null;
  public onInteractionComplete?: () => void;
  private draggingSlot: {
    slotId: string;
    pointerId: number;
    startX: number;
    startY: number;
    hasMoved: boolean;
    hitMesh: THREE.Mesh;
  } | null = null;
  private dragTargetBox: THREE.Object3D | null = null;
  private hoveredTargetSlotId: string | null = null;
  private measuring = false;
  private painting = false;
  private measureDown: { x: number; y: number } | null = null;
  private measureFrom: THREE.Vector3 | null = null;
  private measureTo: THREE.Vector3 | null = null;
  private measureFromPoint = new THREE.Vector3();
  private measureToPoint = new THREE.Vector3();
  private dimensionAnchors = new Map<string, THREE.Vector3>();
  private noteTargets: string[] = [];
  private notePins: { id: string; x: number; y: number; z: number; nx?: number; ny?: number; nz?: number }[] = [];
  private notePose = new THREE.Object3D();
  private noteBasis = new THREE.Matrix4();
  private notePoint = new THREE.Vector3();
  private noteBox = new THREE.Box3();
  private pickMouse = new THREE.Vector2();
  private drawingWallPoints: THREE.Vector3[] = [];
  private drawingWallMesh: THREE.Mesh | null = null;
  private needsRender = true;
  private pendingPointerMove: PointerEvent | null = null;
  private framingPickCandidates: THREE.Mesh[] | null = null;
  private pendingRebuildState: {
    keepOrbit: boolean;
    viewChanged: boolean;
    heldPosition: THREE.Vector3;
    heldTarget: THREE.Vector3;
    visualScale: THREE.Vector3;
    prevW: number;
    prevD: number;
    prevH: number;
  } | null = null;
  private slotBoundsBox = new THREE.Box3();
  private slotCenterVec = new THREE.Vector3();
  private lastSlotScreenPos: { x: number; y: number; visible: boolean; slotId: string } | null = null;
  private doorRigs = new Map<string, {
    kind: 'hinged' | 'sliding';
    pivot: THREE.Object3D;
    closedValue: number;
    openValue: number;
    doorWidth: number;
    doorHeight: number;
    localCenter: THREE.Vector3;
    parent: THREE.Object3D;
  }>();
  private walkthroughSettings: WalkthroughSettings = { ...DEFAULT_WALKTHROUGH_SETTINGS };
  private walkMarker: THREE.Group | null = null;
  private walkClickDown: { x: number; y: number } | null = null;
  private navKeys = new Set<'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'>();
  private lastNavStepNow = 0;
  private saunaDoors = new Map<string, {
    slotId: string;
    openAmount: number;
    targetOpen: number;
    lastStepNow: number;
    saunaDoorGroup: THREE.Group | null;
    saunaFloorGroup: THREE.Object3D | null;
    floorY: number;
    walkZone: WalkZone;
    corridorZone: WalkZone;
  }>();
  private terraceWalks: {
    deckZone: WalkZone;
    deckSurface: THREE.Object3D;
    floorY: number;
    hotTub: WalkObstacleCircle | null;
    yardDoor: THREE.Object3D | null;
    yardDoorMeshes: THREE.Object3D[];
    yardDoorOpen: number;
    yardDoorTarget: number;
    lastDoorStepNow: number;
    yardCorridor: WalkZone | null;
    saunaSlotId: string | null;
    houseDoors: { slotId: string; corridor: WalkZone; open: number; target: number }[];
  }[] = [];
  private walkFlight: {
    segments: WalkFlightSegment[];
    index: number;
    started: number;
    isStairClimb: boolean;
  } | null = null;
  private lastStairClimbEndNow = 0;
  private walkthrough: {
    active: boolean;
    paused: boolean;
    completed: boolean;
    enteredInterior: boolean;
    slotId: string;
    stages: WalkthroughStage[];
    stageIndex: number;
    stageElapsedMs: number;
    lastStepNow: number;
    fromPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    fromDoorOpen: number;
    currentDoorOpen: number;
    basePos: THREE.Vector3;
    baseTarget: THREE.Vector3;
    shellHeightM: number;
    savedPos: THREE.Vector3;
    savedTarget: THREE.Vector3;
    savedMinDistance: number;
    savedMaxDistance: number;
    savedMaxPolarAngle: number;
    savedMinPolarAngle: number;
    savedEnablePan: boolean;
    savedEnableZoom: boolean;
    savedNear: number;
    savedFov: number;
    savedShowDimensions: boolean;
  } | null = null;

  public requestRender() {
    this.needsRender = true;
  }

  private onControlChange = () => {
    this.needsRender = true;
  };

  constructor(container: HTMLElement, initialConfig?: Partial<SceneConfig>) {
    this.container = container;
    this.currentConfig = {
      interactionMode: initialConfig?.interactionMode ?? 'default',
      widthMm: initialConfig?.widthMm ?? 6040,
      depthMm: initialConfig?.depthMm ?? 3503,
      heightMm: initialConfig?.heightMm ?? 5000,
      roofType: initialConfig?.roofType ?? 'pulpettak',
      pulpetOrientation: acceptPulpetOrientation(
        initialConfig?.pulpetOrientation,
        initialConfig?.roofFallAxis === 'width' ? 'east' : 'south'
      ),
      roofCovering: initialConfig?.roofCovering ?? 'felt',
      hasLoft: initialConfig?.hasLoft ?? false,
      stageWalkthroughHome: initialConfig?.stageWalkthroughHome ?? true,
      placedInteriorFurniture: initialConfig?.placedInteriorFurniture ?? [],
      hearthItems: initialConfig?.hearthItems ?? [],
      loftPlacement: initialConfig?.loftPlacement ?? 'vanster',
      loftAreaSqMeters: initialConfig?.loftAreaSqMeters ?? 10.95,
      hasLoftStair: initialConfig?.hasLoftStair ?? true,
      loftStairType: initialConfig?.loftStairType ?? 'straight',
      loftStairPosition: initialConfig?.loftStairPosition ?? 'front',
      loftCount: initialConfig?.loftCount ?? 'ett',
      viewMode: initialConfig?.viewMode ?? 'utsida',
      loftView: initialConfig?.loftView ?? false,
      interiorView: initialConfig?.interiorView ?? false,
      roofView: initialConfig?.roofView ?? false,
      material: initialConfig?.material ?? 'wood',
      customHex: initialConfig?.customHex ?? null,
      panelOrientation: initialConfig?.panelOrientation ?? 'staende',
      verticalDoorBay: initialConfig?.verticalDoorBay ?? false,
      panelWidthMm: initialConfig?.panelWidthMm ?? 145,
      showDimensions: initialConfig?.showDimensions ?? false,
      showInnerWalls: initialConfig?.showInnerWalls ?? true,
      selectedSlotId: initialConfig?.selectedSlotId ?? null,
      wallSlots: initialConfig?.wallSlots ?? {},
      doorCanopy: initialConfig?.doorCanopy ?? false,
      houseLights: parseHouseLights(initialConfig?.houseLights ?? DEFAULT_HOUSE_LIGHTS),
      daylightMode: initialConfig?.daylightMode === 'moon' || initialConfig?.daylightMode === 'neutral'
        ? initialConfig.daylightMode
        : 'sun',
      flushRoof: initialConfig?.flushRoof ?? false,
      roofOverhangVersion: acceptRoofOverhangVersion(initialConfig?.roofOverhangVersion),
      terraces: initialConfig?.terraces ?? [],
      cornerColor: initialConfig?.cornerColor ?? 'same',
      frameColor: initialConfig?.frameColor ?? 'white',
      fasciaTrimColor: acceptFasciaTrimColor(initialConfig?.fasciaTrimColor),
      cornerBoards: initialConfig?.cornerBoards ?? true,
      concreteBase: initialConfig?.concreteBase ?? false,
      concreteWidthMm: initialConfig?.concreteWidthMm ?? 5200,
      concreteDepthMm: initialConfig?.concreteDepthMm ?? 5200,
      concreteHeightMm: initialConfig?.concreteHeightMm ?? 2500,
      concreteWalls: initialConfig?.concreteWalls ?? [],
      concreteColor: initialConfig?.concreteColor ?? '#b7b3ac'
    };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f3f5f7');

    this.camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      1000
    );
    const narrowStart = container.clientWidth < 1180;
    this.camera.position.set(0, narrowStart ? 6.5 : 3.2, narrowStart ? 26 : 13.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 35;
    this.controls.target.set(0, narrowStart ? 0.4 : 2.2, 0);
    this.controls.addEventListener('start', this.onControlStart);
    this.controls.addEventListener('change', this.onControlChange);

    this.setupLighting();

    this.houseGroup = new THREE.Group();
    this.foundationGroup = new THREE.Group();
    this.concreteGroup = new THREE.Group();
    this.wallsGroup = new THREE.Group();
    this.framingGroup = new THREE.Group();
    this.assemblyLayersGroup = new THREE.Group();
    this.assemblyLayersGroup.visible = false;
    this.innerWallsGroup = new THREE.Group();
    this.trussesGroup = new THREE.Group();
    this.roofGroup = new THREE.Group();
    this.loftGroup = new THREE.Group();
    this.interiorDimensionsGroup = new THREE.Group();
    this.interiorDimensionsGroup.visible = false;
    this.dimensionsGroup = new THREE.Group();
    this.interiorGroup = new THREE.Group();
    this.drywallMat = new THREE.MeshStandardMaterial({
      color: '#f6f2eb',
      roughness: 0.86,
      metalness: 0.01,
      side: THREE.DoubleSide
    });

    this.houseGroup.add(this.foundationGroup);
    this.houseGroup.add(this.wallsGroup);
    this.houseGroup.add(this.framingGroup);
    this.houseGroup.add(this.assemblyLayersGroup);
    this.houseGroup.add(this.innerWallsGroup);
    this.houseGroup.add(this.trussesGroup);
    this.houseGroup.add(this.roofGroup);
    this.houseGroup.add(this.loftGroup);
    this.houseGroup.add(this.interiorDimensionsGroup);
    this.houseGroup.add(this.interiorGroup);
    this.houseGroup.add(this.hearthGroup);
    this.houseGroup.add(this.hearthFlueGroup);
    this.walkthroughFurniture.visible = false;
    this.houseGroup.add(this.walkthroughFurniture);
    this.houseGroup.add(this.gardenGroup);
    this.scene.add(this.gardenGroundGroup);
    this.scene.add(this.houseGroup);
    this.scene.add(this.concreteGroup);
    this.scene.add(this.dimensionsGroup);

    this.setupRaycasting();
    this.applyCameraNavMode();
    this.rebuildScene();
    this.cameraReady = true;
    this.animate();

    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onWalkthroughKeyDown);
    window.addEventListener('keyup', this.onWalkthroughKeyUp);
    window.addEventListener('blur', this.onWalkthroughWindowBlur);
  }

  // --- Procedural Canvas Textures for Authentic Scandinavian Timber ---
  private createVerticalPlankTexture(
    materialKey: MaterialKey,
    upright = false,
    overrideColor?: string | null
  ): THREE.CanvasTexture {
    return createVerticalPlankTexture(
      {
        material: materialKey,
        customHex: this.currentConfig.customHex,
        panelOrientation: this.currentConfig.panelOrientation,
        panelWidthMm: this.currentConfig.panelWidthMm
      },
      upright,
      overrideColor
    );
  }

  /** Four boards per tile. Repeat so each board is the chosen width. */
  private applyCladdingRepeat(texture: THREE.Texture, upright = false) {
    applyCladdingRepeat(
      texture,
      {
        panelOrientation: this.currentConfig.panelOrientation,
        panelWidthMm: this.currentConfig.panelWidthMm
      },
      upright
    );
  }

  /** Store UV axes in metres so the shared repeat matches the board size on every face. */
  private writeMetreUvs(geo: THREE.BufferGeometry, yShift: number) {
    writeMetreUvs(geo, yShift);
  }

  /** Single solid vertical corner board (knutbräda) texture without internal tiling seams or gaplines. */
  private createCornerBoardTexture(
    materialKey: MaterialKey,
    overrideColor?: string | null
  ): THREE.CanvasTexture {
    return createCornerBoardTexture(materialKey, this.currentConfig.customHex, overrideColor);
  }

  private createCornerBoardBumpMap(): THREE.CanvasTexture {
    return createCornerBoardBumpMap();
  }

  /** Map UVs across a single solid board without internal tiling seams or gaplines. */
  private writeSingleBoardUvs(geo: THREE.BufferGeometry, yShift: number) {
    writeSingleBoardUvs(geo, yShift);
  }

  private roofSurfaceMaterial(): THREE.MeshStandardMaterial {
    return createRoofSurfaceMaterial(this.currentConfig.roofCovering);
  }

  private createVerticalPlankBumpMap(upright = false): THREE.CanvasTexture {
    return createVerticalPlankBumpMap(
      {
        panelOrientation: this.currentConfig.panelOrientation,
        panelWidthMm: this.currentConfig.panelWidthMm
      },
      upright
    );
  }

  private createPineFloorTexture(): THREE.CanvasTexture {
    return createPineFloorTexture();
  }


  private setupLighting() {
    const {
      sunLight,
      skyFill,
      sunTarget,
      groundMesh,
      groundGrid,
      hemisphere,
      ambient,
      interiorFill,
      starfield
    } = createSceneLighting(this.scene);
    this.sunLight = sunLight;
    this.skyFill = skyFill;
    this.sunTarget = sunTarget;
    this.groundMesh = groundMesh;
    this.groundGrid = groundGrid;
    this.hemisphereLight = hemisphere;
    this.ambientLight = ambient;
    this.interiorFillLight = interiorFill;
    this.starfield = starfield;
    // Daylight reaches both shells; outdoor fixtures stay exterior-only.
    enableAllLightingLayers(this.camera);
    enableAllLightingLayers(this.sunLight);
    enableAllLightingLayers(this.skyFill);
    enableAllLightingLayers(this.hemisphereLight);
    enableAllLightingLayers(this.ambientLight);
    enableAllLightingLayers(this.interiorFillLight);
    this.raycaster.layers.enable(LIGHTING_LAYER_INTERIOR);
    this.labelRaycaster.layers.enable(LIGHTING_LAYER_INTERIOR);
    this.placeSun();
  }

  /** Keep indoor meshes off outdoor fixture PointLights. */
  private syncInteriorLightingLayers() {
    setInteriorLightingLayer(this.innerWallsGroup);
    setInteriorLightingLayer(this.interiorGroup);
    setInteriorLightingLayer(this.loftGroup);
  }

  /** Move the sun and its shadow. The house mesh stays put; the compass carries the bearing. */
  public setDaylight(
    hour: number,
    facing: CompassFacing,
    _labels?: { north: string; east: string; south: string; west: string },
    mode?: DaylightMode
  ) {
    this.sunHour = hour;
    this.facingDeg = headingForFacing(facing);
    if (mode) this.daylightMode = mode;
    this.placeSun();
    this.compassSent = Number.NaN;
    this.requestRender();
  }

  public setDaylightMode(mode: DaylightMode) {
    this.daylightMode = mode;
    this.placeSun();
    this.requestRender();
  }

  public setDefaultView(view: CameraView | null) {
    this.defaultView = view
      ? { x: view.x, y: view.y, z: view.z, tx: view.tx, ty: view.ty, tz: view.tz }
      : null;
  }

  public captureView(): CameraView {
    return captureCameraView(this.camera, this.controls);
  }

  private placeSun() {
    const result = updateSunPosition(
      this.sunLight,
      this.skyFill,
      this.sunTarget,
      this.sunHour,
      this.facingDeg,
      this.daylightMode,
      {
        hemisphere: this.hemisphereLight,
        ambient: this.ambientLight,
        interiorFill: this.interiorFillLight,
        groundMesh: this.groundMesh,
        scene: this.scene,
        starfield: this.starfield
      }
    );
    this.sunUp = result.sunUp;
    this.nightGain = result.nightGain;
    this.syncFixtureLightIntensity();
    if (this.daylightMode === 'moon') {
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);
    }
  }

  private fixturePowerKind(fixtureId?: string): FixturePowerKind {
    if (!fixtureId) return 'single';
    return this.fixturePowerKinds.get(fixtureId) ?? 'single';
  }

  private fixturePowerGain(fixtureId?: string): number {
    if (!fixtureId) return 1;
    const step = this.fixturePowerLevels.get(fixtureId) ?? DEFAULT_FIXTURE_POWER_STEP;
    return fixturePowerSpec(step, this.fixturePowerKind(fixtureId)).gain;
  }

  private syncFixtureLightIntensity() {
    for (const light of this.fixtureLights) {
      const base = typeof light.userData.baseIntensity === 'number' ? light.userData.baseIntensity : 0.6;
      const id = typeof light.userData.fixtureId === 'string' ? light.userData.fixtureId : undefined;
      const intensity = fixtureLightIntensity(base, this.nightGain, this.fixturePowerGain(id));
      light.intensity = intensity;
      // Exclude unlit daytime PointLights from Three.js PBR fragment shaders (massive desktop GPU speedup)
      light.visible = intensity > 0.005;
    }
    for (const glow of this.fixtureGlows) {
      const mat = glow.mesh.material;
      if (mat && !Array.isArray(mat) && 'emissiveIntensity' in mat) {
        const isHighlighted =
          Boolean(glow.fixtureId)
          && (glow.fixtureId === this.hoveredFixtureId || glow.fixtureId === this.selectedFixtureId);
        const effectiveNightGain = isHighlighted ? Math.max(this.nightGain, 0.75) : this.nightGain;
        (mat as THREE.MeshStandardMaterial).emissiveIntensity = fixtureEmissiveIntensity(
          glow.base,
          effectiveNightGain,
          this.fixturePowerGain(glow.fixtureId)
        );
      }
    }
  }

  private cycleFixturePower(fixtureId: string, clientX: number, clientY: number) {
    const prev = this.fixturePowerLevels.get(fixtureId) ?? DEFAULT_FIXTURE_POWER_STEP;
    const step = nextFixturePowerStep(prev);
    this.fixturePowerLevels.set(fixtureId, step);
    this.syncFixtureLightIntensity();
    const kind = this.fixturePowerKind(fixtureId);
    const rect = this.container.getBoundingClientRect();
    this.onFixturePowerReadout?.({
      id: fixtureId,
      step,
      label: formatFixturePowerLabel(step, kind),
      x: clientX - rect.left,
      y: clientY - rect.top
    });
  }

  private fixtureLabel(id: string) {
    if (id.startsWith('garden-')) return 'Garden light';
    if (id.startsWith('terrace-deck-')) return 'Terrace light';
    if (id.startsWith('terrace-rim-')) return 'Terrace rim light';
    if (id.startsWith('led-canopy-')) return 'Canopy light strip';
    if (id.startsWith('led-eave-')) return 'Eave light strip';
    if (id.startsWith('door-')) return 'Door light';
    if (id.startsWith('updown-')) return 'Up/down wall light';
    if (id.includes('-cabin-')) return 'Sauna wall light';
    return 'Facade light';
  }

  private clearFixtureSelectionBox() {
    if (!this.fixtureSelectionBox) return;
    this.scene.remove(this.fixtureSelectionBox);
    this.fixtureSelectionBox.geometry.dispose();
    const material = this.fixtureSelectionBox.material;
    if (Array.isArray(material)) material.forEach((item) => item.dispose());
    else material.dispose();
    this.fixtureSelectionBox = null;
  }

  private clearFixtureHoverBox() {
    if (!this.fixtureHoverBox) return;
    this.scene.remove(this.fixtureHoverBox);
    this.fixtureHoverBox.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        const material = child.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
      }
    });
    this.fixtureHoverBox = null;
  }

  private updateFixtureHoverBox() {
    this.clearFixtureHoverBox();
    const id = this.hoveredFixtureId;
    if (!id || id === this.selectedFixtureId) return;
    const objects = this.fixtureObjects.get(id)?.filter((item) => item.visible) ?? [];
    if (!objects.length) return;
    const box = new THREE.Box3();
    for (const object of objects) box.expandByObject(object);
    if (box.isEmpty()) return;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const pad = 0.08;
    const boxGeo = new THREE.BoxGeometry(
      Math.max(0.14, size.x + pad),
      Math.max(0.14, size.y + pad),
      Math.max(0.14, size.z + pad)
    );
    const edges = new THREE.EdgesGeometry(boxGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color: '#f59e0b',
      linewidth: 2,
      depthTest: false
    });
    const lineSegs = new THREE.LineSegments(edges, lineMat);
    lineSegs.renderOrder = 19;

    const glowMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.16,
      depthWrite: false
    });
    const glowMesh = new THREE.Mesh(boxGeo, glowMat);
    glowMesh.renderOrder = 18;

    const group = new THREE.Group();
    group.add(glowMesh);
    group.add(lineSegs);
    group.position.copy(center);
    this.fixtureHoverBox = group;
    this.scene.add(this.fixtureHoverBox);
  }

  private setHoveredFixture(id: string | null) {
    if (id && (!this.fixtureObjects.has(id) || id === this.selectedFixtureId)) {
      id = null;
    }
    const changed = this.hoveredFixtureId !== id;
    this.hoveredFixtureId = id;
    if (changed) {
      this.updateFixtureHoverBox();
      this.syncFixtureLightIntensity();
    }
    if (!id) {
      if (changed) this.onFixtureHover?.(null);
      return;
    }
    const objects = this.fixtureObjects.get(id)?.filter((item) => item.visible) ?? [];
    if (!objects.length) {
      this.onFixtureHover?.(null);
      return;
    }
    const box = new THREE.Box3();
    for (const object of objects) box.expandByObject(object);
    if (box.isEmpty()) {
      this.onFixtureHover?.(null);
      return;
    }
    const center = box.getCenter(new THREE.Vector3());
    const topAnchor = new THREE.Vector3(center.x, box.max.y + 0.08, center.z);
    const projected = topAnchor.project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const step = this.fixturePowerLevels.get(id) ?? DEFAULT_FIXTURE_POWER_STEP;
    const kind = this.fixturePowerKind(id);
    this.onFixtureHover?.({
      id,
      label: this.fixtureLabel(id),
      powerLabel: formatFixturePowerLabel(step, kind),
      x: ((projected.x + 1) * w) / 2,
      y: ((-projected.y + 1) * h) / 2
    });
  }

  private updateFixtureSelectionBox() {
    this.clearFixtureSelectionBox();
    if (!this.selectedFixtureId) return;
    const objects = this.fixtureObjects.get(this.selectedFixtureId)?.filter((item) => item.visible) ?? [];
    if (!objects.length) return;
    const box = new THREE.Box3();
    for (const object of objects) box.expandByObject(object);
    if (box.isEmpty()) return;
    box.expandByScalar(0.08);
    this.fixtureSelectionBox = new THREE.Box3Helper(box, 0xff5a1f);
    this.fixtureSelectionBox.renderOrder = 20;
    this.scene.add(this.fixtureSelectionBox);
  }

  private selectFixture(id: string | null) {
    if (id && !this.fixtureObjects.has(id)) id = null;
    this.selectedFixtureId = id;
    if (id && this.hoveredFixtureId === id) {
      this.setHoveredFixture(null);
    }
    this.updateFixtureSelectionBox();
    this.syncFixtureLightIntensity();
    this.onFixtureSelect?.(id ? { id, label: this.fixtureLabel(id) } : null);
  }

  public clearFixtureSelection() {
    this.selectFixture(null);
  }

  public cycleSelectedFixturePower() {
    const id = this.selectedFixtureId;
    if (!id) return;
    const box = this.fixtureSelectionBox?.box;
    const center = box && !box.isEmpty() ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3();
    const projected = center.clone().project(this.camera);
    const rect = this.container.getBoundingClientRect();
    this.cycleFixturePower(
      id,
      rect.left + ((projected.x + 1) * rect.width) / 2,
      rect.top + ((-projected.y + 1) * rect.height) / 2
    );
  }

  public deleteSelectedFixture() {
    const id = this.selectedFixtureId;
    if (!id) return;
    this.onFixtureDelete?.(id);
    this.selectFixture(null);
  }

  private fixtureEdit(id: string): HouseLightEdit {
    return this.currentConfig.houseLightEdits?.[id] ?? { x: 0, y: 0, z: 0 };
  }

  private applyHouseLightEdits(group: THREE.Group) {
    this.fixtureObjects.clear();
    const edits = parseHouseLightEdits(this.currentConfig.houseLightEdits);
    this.currentConfig.houseLightEdits = edits;
    group.traverse((object) => {
      const id = typeof object.userData.fixtureId === 'string' ? object.userData.fixtureId : null;
      if (!id) return;
      const objects = this.fixtureObjects.get(id) ?? [];
      objects.push(object);
      this.fixtureObjects.set(id, objects);
    });
    for (const [id, objects] of this.fixtureObjects) {
      const edit = edits[id];
      if (!edit) continue;
      for (const object of objects) {
        if (edit.deleted) object.visible = false;
        else object.position.add(new THREE.Vector3(edit.x, edit.y, edit.z));
      }
    }
    this.fixturePickMeshes = this.fixturePickMeshes.filter((mesh) => mesh.visible);
    this.fixtureLights = this.fixtureLights.filter((light) => light.visible);
    this.fixtureGlows = this.fixtureGlows.filter((glow) => glow.mesh.visible);
    if (this.selectedFixtureId && this.fixtureObjects.has(this.selectedFixtureId)) {
      this.updateFixtureSelectionBox();
    } else if (this.selectedFixtureId) {
      this.selectFixture(null);
    }
    if (this.hoveredFixtureId && this.fixtureObjects.has(this.hoveredFixtureId)) {
      this.updateFixtureHoverBox();
    } else if (this.hoveredFixtureId) {
      this.setHoveredFixture(null);
    }
  }

  private fixturePointAt(clientX: number, clientY: number) {
    const rect = this.container.getBoundingClientRect();
    this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const point = this.raycaster.ray.intersectPlane(this.fixtureDragPlane, this.fixtureDragPoint);
    return point ? point.clone() : null;
  }

  private moveFixtureDrag(clientX: number, clientY: number) {
    const drag = this.draggingFixture;
    if (!drag) return;
    const point = this.fixturePointAt(clientX, clientY);
    if (!point) return;
    const raw = point.sub(drag.startPoint);
    const next: HouseLightEdit = {
      x: Math.round((drag.startEdit.x + raw.x) * 20) / 20,
      y: Math.round((drag.startEdit.y + raw.y) * 20) / 20,
      z: Math.round((drag.startEdit.z + raw.z) * 20) / 20
    };
    const delta = new THREE.Vector3(
      next.x - drag.currentEdit.x,
      next.y - drag.currentEdit.y,
      next.z - drag.currentEdit.z
    );
    for (const object of this.fixtureObjects.get(drag.id) ?? []) object.position.add(delta);
    drag.currentEdit = next;
    this.updateFixtureSelectionBox();
  }

  /** Keep the corner compass pointing at world north as the camera orbits. */
  private publishCompassDial() {
    if (!this.onCompassDial || this.currentConfig.viewMode !== 'utsida') return;
    const degrees = calculateCompassHeading(this.camera, this.facingDeg);
    if (degrees === this.compassSent) return;
    this.compassSent = degrees;
    this.onCompassDial(degrees);
  }

  private roomPreviewGroup: THREE.Object3D | null = null;

  private shellLimits() {
    return innerHalf(this.currentConfig.widthMm / 1000, this.currentConfig.depthMm / 1000);
  }

  private loftLimits(): LoftBounds | null {
    if (!this.currentConfig.hasLoft) return null;
    return loftDeckBounds(
      this.currentConfig.widthMm / 1000,
      this.currentConfig.depthMm / 1000,
      this.currentConfig.loftAreaSqMeters ?? 10.95,
      this.currentConfig.loftPlacement ?? 'vanster',
      this.currentConfig.loftCount === 'tva',
      Boolean(this.currentConfig.concreteBase)
    );
  }

  /** Stair floor opening in house-local coords (null when the loft has no stair). */
  private loftStairClearInHouse() {
    if (!this.currentConfig.hasLoft || !this.currentConfig.hasLoftStair) return null;
    const shell = this.timberShell();
    const w = shell.widthM;
    const d = shell.depthM;
    const wt = this.exteriorWallThickM();
    const placement = this.currentConfig.loftPlacement ?? 'vanster';
    const isTwoLofts = this.currentConfig.loftCount === 'tva';
    const endOn = !isTwoLofts && (placement === 'fram' || placement === 'bak');
    const planW = endOn ? d : w;
    const planD = endOn ? w : d;
    const loftArea = this.currentConfig.loftAreaSqMeters ?? 10.95;
    const isConcrete = Boolean(this.currentConfig.concreteBase && !this.concreteFoundationOnly());
    const houseAreaRef = isConcrete
      ? (this.currentConfig.widthMm / 1000) * (this.currentConfig.depthMm / 1000)
      : (this.currentConfig.widthMm === 4800 ? 13.7
        : this.currentConfig.widthMm === 5800 ? 22.8
        : this.currentConfig.widthMm === 8000 ? 36.5
        : 27.38);
    const areaFraction = Math.min(1.0, Math.max(0.25, loftArea / houseAreaRef));
    const loftElev = isConcrete
      ? this.concreteCrownM() + 0.195
      : loftJoistTop(this.wallTopM());
    const side: LoftPlacement = endOn ? 'vanster' : placement;
    const plan = this.loftStairPlan(planW, planD, wt, loftElev, side, isTwoLofts, areaFraction);
    const clear = loftStairClearRect({
      edgeX: plan.edgeX,
      openSign: plan.openSign as 1 | -1,
      stairZ: plan.stairZ,
      opening: plan.opening
    });
    if (!endOn) return clear;
    // Front/back deck is built in a rotated host; map the opening back to house axes.
    const corners = [
      { x: clear.minX, z: clear.minZ },
      { x: clear.minX, z: clear.maxZ },
      { x: clear.maxX, z: clear.minZ },
      { x: clear.maxX, z: clear.maxZ }
    ].map((p) => loftEndPoint(placement, p.x, p.z));
    return {
      minX: Math.min(...corners.map((c) => c.x)),
      maxX: Math.max(...corners.map((c) => c.x)),
      minZ: Math.min(...corners.map((c) => c.z)),
      maxZ: Math.max(...corners.map((c) => c.z))
    };
  }

  private roomLimits(y?: number): { hx: number; hz: number; bounds?: RoomBounds } {
    const shell = this.shellLimits();
    const loft = y !== undefined && isLoftRoom(y) ? this.loftLimits() : null;
    return {
      hx: shell.hx,
      hz: shell.hz,
      bounds: loft ? { minX: loft.minX, maxX: loft.maxX, minZ: loft.minZ, maxZ: loft.maxZ } : undefined
    };
  }

  private getRoomShellSides(box: RoomBox, hx: number, hz: number, y = 0.3): ShellSides {
    const sides = shellSides(box, hx, hz);
    if (this.currentConfig.concreteBase && !isLoftRoom(y)) {
      const cw = (this.currentConfig.concreteWidthMm ?? 5200) / 1000;
      const cd = (this.currentConfig.concreteDepthMm ?? 5200) / 1000;
      const thick = CONCRETE_WALL_THICK_M;
      const shell = this.timberShell();
      const concreteLeft = -(cw / 2 - thick);
      const concreteRight = cw / 2 - thick;
      const concreteBack = -(cd / 2 - thick) - shell.z;
      if (box.x - box.w / 2 <= concreteLeft + SHELL_TOUCH) sides.left = true;
      if (box.x + box.w / 2 >= concreteRight - SHELL_TOUCH) sides.right = true;
      if (box.z - box.d / 2 <= concreteBack + SHELL_TOUCH) sides.back = true;
    }
    return sides;
  }

  /** Plan size stored on the room. The drag handles must not inflate it. */
  private roomPlan(group: THREE.Object3D) {
    const w = Number(group.userData.w);
    const d = Number(group.userData.d);
    if (Number.isFinite(w) && Number.isFinite(d) && w > 0 && d > 0) return { w, d };
    const box = new THREE.Box3().setFromObject(group);
    return { w: box.max.x - box.min.x, d: box.max.z - box.min.z };
  }

  /** Release geometries and materials owned by a room or its preview. */
  private disposeObject(object: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    object.traverse((child) => {
      const { geometry, material } = child as THREE.Mesh;
      if (geometry) geometries.add(geometry);
      if (!material) return;
      if (Array.isArray(material)) material.forEach((entry) => materials.add(entry));
      else materials.add(material);
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }

  private clearRoomPreview() {
    const preview = this.roomPreviewGroup;
    if (!preview) return;
    if (preview.parent) preview.parent.remove(preview);
    else this.scene.remove(preview);
    this.disposeObject(preview);
    this.roomPreviewGroup = null;
    this.syncLoftPresentation();
  }

  private updateRoomPreview(roomType: string | null, pt?: { x: number, y: number, z: number }) {
    if (!roomType || !pt) {
      this.clearRoomPreview();
      return;
    }

    const footprint = roomFootprint(roomType);
    const shell = this.timberShell();
    const localX = pt.x - shell.x;
    const localZ = pt.z - shell.z;
    const { hx, hz, bounds } = this.roomLimits(pt.y);
    let fitted = fitRoom({ x: localX, z: localZ, w: footprint.w, d: footprint.d }, hx, hz, bounds);
    const onLoft = isLoftRoom(pt.y);
    if (onLoft && roomType === 'bedroom' && bounds) {
      const loft = this.loftLimits();
      if (loft) {
        fitted = fitRoom(
          maximizeLoftBedroom({
            x: fitted.x,
            z: fitted.z,
            loft,
            stair: this.loftStairClearInHouse()
          }),
          hx,
          hz,
          bounds
        );
      }
    }

    if (onLoft) {
      this.clearRoomPreview();
      const group = this.createRoomGroup(
        roomType,
        fitted.w,
        fitted.d,
        this.getRoomShellSides(fitted, hx, hz, pt.y),
        { x: fitted.x, y: pt.y, z: fitted.z }
      );
      group.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const { material } = child;
        if (!(material instanceof THREE.MeshStandardMaterial)) return;
        material.color.set(0x3b82f6);
        material.transparent = true;
        material.opacity = 0.45;
        material.depthWrite = false;
      });
      group.position.set(fitted.x, pt.y, fitted.z);
      group.userData.onLoft = true;
      this.roomPreviewGroup = group;
      this.houseGroup.add(group);
      this.syncLoftPresentation();
      return;
    }

    if (!(this.roomPreviewGroup instanceof THREE.Mesh) || this.roomPreviewGroup.userData.roomType !== roomType) {
      this.clearRoomPreview();
      const geo = new THREE.BoxGeometry(footprint.w, 2.4, footprint.d);
      const mat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.5 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.roomType = roomType;
      this.roomPreviewGroup = mesh;
      this.houseGroup.add(mesh);
    }

    const preview = this.roomPreviewGroup;
    preview.visible = true;
    preview.scale.set(
      footprint.w > 0 ? fitted.w / footprint.w : 1,
      1,
      footprint.d > 0 ? fitted.d / footprint.d : 1
    );
    preview.position.set(fitted.x, 1.2, fitted.z);
  }

  private isGlobalListening = false;

  private attachGlobalDragListeners() {
    if (this.isGlobalListening || typeof window === 'undefined') return;
    this.isGlobalListening = true;
    window.addEventListener('pointermove', this.onGlobalPointerMove, { passive: true });
    window.addEventListener('pointerup', this.onGlobalPointerUp);
    window.addEventListener('keydown', this.onGlobalKeyDown);
  }

  private detachGlobalDragListeners() {
    if (!this.isGlobalListening || typeof window === 'undefined') return;
    this.isGlobalListening = false;
    window.removeEventListener('pointermove', this.onGlobalPointerMove);
    window.removeEventListener('pointerup', this.onGlobalPointerUp);
    window.removeEventListener('keydown', this.onGlobalKeyDown);
  }

  private onGlobalPointerMove = (e: PointerEvent) => {
    if (this.draggingSlot || this.draggingRoom || this.draggingFixture || this.draggingFurniture || this.draggingGardenItem || this.draggingHearthItem) {
      this.handlePointerMove(e);
    }
  };

  private onGlobalPointerUp = (e: PointerEvent) => {
    if (this.draggingSlot || this.draggingRoom || this.draggingFixture || this.draggingFurniture || this.draggingGardenItem || this.draggingHearthItem) {
      this.handlePointerUp(e);
    }
  };

  private onGlobalKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && (this.draggingSlot || this.draggingRoom || this.draggingFixture || this.draggingFurniture || this.draggingGardenItem || this.draggingHearthItem)) {
      this.cancelActiveDrag();
    }
  };

  private handlePointerMove(e: PointerEvent) {
    if (
      this.panelTouchPress?.pointerId === e.pointerId
      && Math.hypot(e.clientX - this.panelTouchPress.x, e.clientY - this.panelTouchPress.y) > 12
    ) {
      this.panelTouchPress = null;
    }

    if (this.measuring) {
      this.onMeasureCursor?.(this.housePointAt(e.clientX, e.clientY));
      this.container.style.cursor = MEASURE_CURSOR;
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = MEASURE_CURSOR;
      }
      this.setHoveredFixture(null);
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);
      this.updateRoomPreview(null);
      return;
    }
    if (this.painting) {
      this.container.style.cursor = 'crosshair';
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = 'crosshair';
      }
      this.setHoveredFixture(null);
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);
      this.updateRoomPreview(null);
      return;
    }
    if (this.handClickDown) {
      this.container.style.cursor = 'grabbing';
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }
    if (!this.draggingGardenItem && !this.draggingHearthItem && !this.draggingFurniture && !this.draggingRoom && !this.draggingFixture
      && this.currentConfig.cameraNavMode === 'pan' && this.currentConfig.interactionMode === 'default'
      && !this.walkthrough?.active && !this.measuring && !this.painting && !this.currentConfig.framingWalkthrough) {
      const cursor = this.currentConfig.isFullscreen && this.doorSlotAt(e.clientX, e.clientY) ? 'pointer' : 'grab';
      this.container.style.cursor = cursor;
      this.renderer.domElement.style.cursor = cursor;
      return;
    }
    if (this.draggingFixture) {
      this.setHoveredFixture(null);
      const distance = Math.hypot(
        e.clientX - this.draggingFixture.startX,
        e.clientY - this.draggingFixture.startY
      );
      if (!this.draggingFixture.hasMoved && distance > 5) {
        this.draggingFixture.hasMoved = true;
        this.onDragStateChange?.(true);
      }
      if (this.draggingFixture.hasMoved) this.moveFixtureDrag(e.clientX, e.clientY);
      this.container.style.cursor = 'grabbing';
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = 'grabbing';
      }
      return;
    }

    const fixtureRect = this.container.getBoundingClientRect();
    this.mouse.x = ((e.clientX - fixtureRect.left) / fixtureRect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - fixtureRect.top) / fixtureRect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const fixtureHover = this.raycaster.intersectObjects(this.fixturePickMeshes, false)[0];
    if (fixtureHover) {
      const hoveredId =
        typeof fixtureHover.object.userData.fixtureId === 'string'
          ? fixtureHover.object.userData.fixtureId
          : null;
      this.container.style.cursor = 'grab';
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = 'grab';
      }
      this.setHoveredFixture(hoveredId);
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);
      return;
    }
    this.setHoveredFixture(null);
    // Night / moon: no bay hover outline — keeps the facade clean for light try-out.
    if (this.daylightMode === 'moon') {
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);
      this.updateRoomPreview(null);
      return;
    }
    if (this.walkthrough?.active && this.walkthrough.enteredInterior) {
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);
      this.updateRoomPreview(null);
      const doorSlot = this.doorSlotAt(e.clientX, e.clientY);
      if (doorSlot || this.saunaYardDoorAt(e.clientX, e.clientY)) {
        this.updateWalkMarker(null);
        this.container.style.cursor = 'pointer';
        if (this.renderer?.domElement) {
          this.renderer.domElement.style.cursor = 'pointer';
        }
        return;
      }
      const walkable = this.walkablePointAt(e.clientX, e.clientY);
      this.updateWalkMarker(walkable);
      const cursor = walkable ? 'pointer' : 'grab';
      this.container.style.cursor = cursor;
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = cursor;
      }
      return;
    }
    this.updateWalkMarker(null);
    if (this.currentConfig.isFullscreen) {
      const doorSlot = this.doorSlotAt(e.clientX, e.clientY);
      const cursor = doorSlot ? 'pointer' : 'default';
      this.container.style.cursor = cursor;
      this.renderer.domElement.style.cursor = cursor;
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);
      this.updateRoomPreview(null);
      return;
    }

    if (this.currentConfig.interactionMode.startsWith('place_room_')) {
      if (this.outsideShell()) {
        this.updateRoomPreview(null);
        return;
      }
      const pt = this.housePointAt(e.clientX, e.clientY);
      if (pt) {
        const roomType = this.currentConfig.interactionMode.split('_').pop()!;
        this.updateRoomPreview(roomType, pt);
      } else {
        this.updateRoomPreview(null);
      }
      return;
    } else {
      this.updateRoomPreview(null);
    }
    const rect = this.container.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (this.draggingGardenItem) {
      const drag = this.draggingGardenItem;
      const pt = this.roomPointAt(e.clientX, e.clientY, 0);
      if (pt) {
        const dx = pt.x - drag.startPt.x;
        const dz = pt.z - drag.startPt.z;
        const rawX = Math.round((drag.startX + dx) * 20) / 20;
        const rawZ = Math.round((drag.startZ + dz) * 20) / 20;
        const shell = this.timberShell();
        const plotBounds = clampHouseInPlot(this.currentConfig.gardenPlot, shell.widthM, shell.depthM);
        const allItems = this.currentConfig.gardenItems ?? [];
        const movingMeta = allItems.find((it) => it.id === drag.id);
        const snapped = movingMeta
          ? snapGardenItemPosition({
              moving: { ...movingMeta, yaw: drag.group.rotation.y },
              rawX,
              rawZ,
              others: allItems
            })
          : { x: rawX, z: rawZ, yaw: drag.group.rotation.y, snapped: false };
        const clampedX = Math.max(plotBounds.minLocalX + 0.35, Math.min(plotBounds.maxLocalX - 0.35, snapped.x));
        const clampedZ = Math.max(plotBounds.minLocalZ + 0.35, Math.min(plotBounds.maxLocalZ - 0.35, snapped.z));
        const snapY = this.gardenSurfaceY(clampedX, clampedZ);
        drag.group.position.set(clampedX, snapY, clampedZ);
        if (snapped.snapped) {
          drag.group.rotation.y = snapped.yaw;
        }
        if (Math.abs(clampedX - drag.startX) > 0.01 || Math.abs(clampedZ - drag.startZ) > 0.01) {
          drag.hasMoved = true;
        }
        drag.currentX = clampedX;
        drag.currentZ = clampedZ;
        this.requestRender();
      }
      return;
    }

    if (this.draggingHearthItem) {
      const drag = this.draggingHearthItem;
      const point = this.roomPointAt(e.clientX, e.clientY, INTERIOR_FLOOR_TOP);
      if (point) {
        const { hx, hz } = this.roomLimits(INTERIOR_FLOOR_TOP);
        const x = Math.round(Math.max(-hx + drag.halfW, Math.min(hx - drag.halfW,
          drag.startX + point.x - drag.startPt.x)) * 20) / 20;
        const z = Math.round(Math.max(-hz + drag.halfD, Math.min(hz - drag.halfD,
          drag.startZ + point.z - drag.startPt.z)) * 20) / 20;
        drag.group.position.set(x, INTERIOR_FLOOR_TOP, z);
        drag.currentX = x;
        drag.currentZ = z;
        drag.hasMoved = Math.abs(x - drag.startX) > 0.01 || Math.abs(z - drag.startZ) > 0.01;
        this.requestRender();
      }
      return;
    }

    if (this.draggingFurniture && !this.outsideShell()) {
      const drag = this.draggingFurniture;
      const pt = this.roomPointAt(e.clientX, e.clientY, drag.startY);
      if (pt) {
        const dx = pt.x - drag.startPt.x;
        const dz = pt.z - drag.startPt.z;
        const rawX = Math.round((drag.startX + dx) * 20) / 20;
        const rawZ = Math.round((drag.startZ + dz) * 20) / 20;
        const { hx, hz, bounds } = this.roomLimits(drag.startY);
        const minX = bounds ? bounds.minX + drag.halfW : -hx + drag.halfW;
        const maxX = bounds ? bounds.maxX - drag.halfW : hx - drag.halfW;
        const minZ = bounds ? bounds.minZ + drag.halfD : -hz + drag.halfD;
        const maxZ = bounds ? bounds.maxZ - drag.halfD : hz - drag.halfD;
        const clampedX = minX <= maxX ? Math.max(minX, Math.min(maxX, rawX)) : (minX + maxX) / 2;
        const clampedZ = minZ <= maxZ ? Math.max(minZ, Math.min(maxZ, rawZ)) : (minZ + maxZ) / 2;
        drag.group.position.set(clampedX, drag.startY, clampedZ);
        if (Math.abs(clampedX - drag.startX) > 0.01 || Math.abs(clampedZ - drag.startZ) > 0.01) {
          drag.hasMoved = true;
        }
        drag.currentX = clampedX;
        drag.currentZ = clampedZ;
        this.requestRender();
      }
      return;
    }

    if (this.draggingRoom && !this.outsideShell()) {
      const pt = this.roomPointAt(e.clientX, e.clientY, this.draggingRoom.startY);
      if (pt) {
        const dx = pt.x - this.draggingRoom.startPt.x;
        const dz = pt.z - this.draggingRoom.startPt.z;
        const newX = Math.round((this.draggingRoom.startX + dx) * 20) / 20;
        const newZ = Math.round((this.draggingRoom.startZ + dz) * 20) / 20;
        const { hx, hz, bounds } = this.roomLimits(this.draggingRoom.startY);
        const fitted = fitRoom({
          x: newX,
          z: newZ,
          w: this.draggingRoom.startW,
          d: this.draggingRoom.startD
        }, hx, hz, bounds);
        const room = this.interiorGroup.children.find((child) => child.userData.roomId === this.draggingRoom?.roomId);
        if (room) room.position.set(fitted.x, this.draggingRoom.startY, fitted.z);
        this.draggingRoom.currentX = fitted.x;
        this.draggingRoom.currentZ = fitted.z;
        this.requestRender();
      }
      return;
    }

    this.raycaster.setFromCamera(this.mouse, this.camera);

    if (this.currentConfig.interactionMode === 'default' && !this.outsideShell() && this.interiorGroup.children.length > 0) {
      const roomMeshes: THREE.Mesh[] = [];
      this.interiorGroup.children.forEach(group => {
        if (
          group.userData.type === 'room_zone'
          && canSelectInteriorRoom(group.position.y, this.currentConfig.viewMode, this.currentConfig.loftView)
        ) {
          roomMeshes.push(...(group.children.filter(c => c instanceof THREE.Mesh) as THREE.Mesh[]));
        }
      });
      const roomIntersects = this.raycaster.intersectObjects(roomMeshes, false);
      if (roomIntersects.length > 0) {
        this.container.style.cursor = 'move';
        return;
      }
    }

    if (this.draggingSlot) {
      const dx = e.clientX - this.draggingSlot.startX;
      const dy = e.clientY - this.draggingSlot.startY;
      if (!this.draggingSlot.hasMoved && Math.hypot(dx, dy) > 8) {
        this.draggingSlot.hasMoved = true;
        this.container.style.cursor = 'grabbing';
        this.updateHoverBox(null);
        this.onPanelHover?.(null, 0, 0);
        this.onDragStateChange?.(true);
      }
      if (this.draggingSlot.hasMoved) {
        this.updateHoverBox(null);
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const hits = this.outsideShell()
          ? this.raycaster.intersectObjects(this.interactivePanels, false)
          : [];
        if (hits.length > 0) {
          const targetHit = hits[0].object as THREE.Mesh;
          const targetSlotId = targetHit.userData.slotId as string;
          const sourceSlot = this.currentConfig.wallSlots[this.draggingSlot.slotId];
          const targetSlot = this.currentConfig.wallSlots[targetSlotId];
          const isDoor = sourceSlot?.type === 'door' || sourceSlot?.type === 'gate';
          const isInvalidUpper = isDoor && targetSlot?.canAcceptDoor === false;
          const isValid = targetSlotId !== this.draggingSlot.slotId && !isInvalidUpper;
          this.hoveredTargetSlotId = targetSlotId;
          const hasCanopy = sourceSlot?.type === 'door' && Boolean(this.currentConfig.doorCanopy);
          this.updateDragTargetBox(targetHit, isValid, hasCanopy);
        } else {
          this.hoveredTargetSlotId = null;
          this.updateDragTargetBox(null, false);
        }
        return;
      }
    }

    if (this.currentConfig.framingWalkthrough) {
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);

      if (!this.framingPickCandidates) {
        const candidates: THREE.Mesh[] = [];
        const collectVisibleMeshes = (group: THREE.Group | undefined) => {
          if (!group || !group.visible) return;
          group.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.visible) {
              candidates.push(obj);
            }
          });
        };

        collectVisibleMeshes(this.framingGroup);
        collectVisibleMeshes(this.trussesGroup);
        collectVisibleMeshes(this.concreteGroup);
        collectVisibleMeshes(this.foundationGroup);
        this.framingPickCandidates = candidates;
      }

      const hits = this.raycaster.intersectObjects(this.framingPickCandidates, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        let targetObj: THREE.Object3D | null = hitMesh;
        while (
          targetObj &&
          !targetObj.userData?.framingNameSv &&
          targetObj !== this.framingGroup &&
          targetObj !== this.trussesGroup &&
          targetObj !== this.concreteGroup &&
          targetObj.parent
        ) {
          targetObj = targetObj.parent;
        }
        if (!targetObj || !targetObj.userData?.framingNameSv) {
          targetObj = hitMesh;
        }

        const nameSv = (targetObj.userData?.framingNameSv as string) || (targetObj.userData?.concrete ? 'Befintlig betongkonstruktion' : 'Byggkomponent');
        const nameEn = (targetObj.userData?.framingNameEn as string) || (targetObj.userData?.concrete ? 'Existing Concrete Structure' : 'Framing Component');
        const dimension = targetObj.userData?.dimension as string | undefined;
        const step = typeof targetObj.userData?.framingStep === 'number' ? targetObj.userData.framingStep : undefined;

        this.container.style.cursor = 'help';
        this.updateFramingHoverBox(targetObj, hits[0].instanceId);
        this.onFramingItemHover?.({
          nameSv,
          nameEn,
          dimension,
          step,
          screenX: e.clientX,
          screenY: e.clientY
        });
        return;
      } else {
        this.container.style.cursor = 'default';
        this.updateFramingHoverBox(null);
        this.onFramingItemHover?.(null);
        return;
      }
    }

    const intersects = this.outsideShell()
      ? this.raycaster.intersectObjects(this.interactivePanels, false)
      : [];

    if (intersects.length > 0) {
      const hit = intersects[0].object as THREE.Mesh;
      const slotId = hit.userData.slotId as string;
      if (slotId) {
        const slot = this.currentConfig.wallSlots[slotId];
        const hasItem = slot && slot.type !== 'empty';
        this.container.style.cursor = hasItem ? 'grab' : 'pointer';
        const bounds = this.boundsOf(hit);
        this.updateHoverBox(bounds);

        const center = new THREE.Vector3();
        new THREE.Box3().setFromObject(bounds).getCenter(center);
        const proj = center.clone().project(this.camera);
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        const screenX = ((proj.x + 1) * w) / 2;
        const screenY = ((-proj.y + 1) * h) / 2;

        this.onPanelHover?.(slotId, screenX, screenY);
        return;
      }
    }

    this.container.style.cursor = 'default';
    this.updateHoverBox(null);
    this.onPanelHover?.(null, 0, 0);
    this.updateFramingHoverBox(null);
    this.onFramingItemHover?.(null);
  }

  private handlePointerUp = (e: PointerEvent) => {
    if (this.handClickDown?.pointerId === e.pointerId) {
      const down = this.handClickDown;
      this.handClickDown = null;
      this.container.style.cursor = 'grab';
      this.renderer.domElement.style.cursor = 'grab';
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
        this.centerViewOnHandClick(e.clientX, e.clientY);
      }
      return;
    }
    if (this.fullscreenDoorClickDown?.pointerId === e.pointerId) {
      const down = this.fullscreenDoorClickDown;
      this.fullscreenDoorClickDown = null;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6
        && this.doorSlotAt(e.clientX, e.clientY) === down.slotId) {
        this.startDoorWalkthrough(down.slotId);
      }
      return;
    }
    if (this.panelClickDown?.pointerId === e.pointerId) {
      const down = this.panelClickDown;
      this.panelClickDown = null;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
        this.selectPanel(down.slotId, down.hit, e.clientX, e.clientY);
      }
      return;
    }
    if (this.walkClickDown) {
      const down = this.walkClickDown;
      this.walkClickDown = null;
      if (
        this.walkthrough?.active
        && this.walkthrough.enteredInterior
        && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6
      ) {
        const doorSlot = this.doorSlotAt(e.clientX, e.clientY);
        if (doorSlot) {
          if (this.saunaDoors.has(doorSlot)) {
            this.toggleSaunaDoor(doorSlot);
            return;
          }
          const terraceDoor = this.terraceWalks.flatMap((entry) => entry.houseDoors)
            .find((entry) => entry.slotId === doorSlot);
          if (terraceDoor) {
            terraceDoor.target = terraceDoor.target > 0.5 ? 0 : 0.92;
            this.requestRender();
            return;
          }
          this.exitWalkthrough();
          return;
        }
        const yardDoor = this.saunaYardDoorAt(e.clientX, e.clientY);
        if (yardDoor) {
          yardDoor.yardDoorTarget = yardDoor.yardDoorTarget > 0.5 ? 0 : 0.92;
          this.requestRender();
          return;
        }
        const hit = this.walkablePointAt(e.clientX, e.clientY);
        if (hit) {
          this.walkToFloorPoint(hit);
          return;
        }
      }
    }
    if (this.draggingFixture) {
      const drag = this.draggingFixture;
      this.draggingFixture = null;
      this.controls.enabled = true;
      this.container.style.cursor = 'grab';
      this.detachGlobalDragListeners();
      this.onDragStateChange?.(false);
      if (drag.hasMoved) this.onFixtureMove?.(drag.id, drag.currentEdit);
      return;
    }
    if (this.draggingGardenItem) {
      const drag = this.draggingGardenItem;
      this.draggingGardenItem = null;
      this.controls.enabled = true;
      this.container.style.cursor = 'grab';
      this.detachGlobalDragListeners();
      this.onDragStateChange?.(false);
      if (drag.hasMoved) {
        this.onGardenItemMove?.(drag.id, {
          x: drag.currentX,
          z: drag.currentZ,
          yaw: drag.group.rotation.y
        });
      }
      return;
    }
    if (this.draggingHearthItem) {
      const drag = this.draggingHearthItem;
      this.draggingHearthItem = null;
      this.controls.enabled = true;
      this.container.style.cursor = this.currentConfig.cameraNavMode === 'pan' ? 'grab' : 'default';
      this.detachGlobalDragListeners();
      this.onDragStateChange?.(false);
      if (drag.hasMoved) {
        this.onHearthItemMove?.(drag.id, {
          x: drag.currentX,
          z: drag.currentZ,
          yaw: drag.group.rotation.y
        });
      }
      return;
    }
    if (this.draggingFurniture) {
      const drag = this.draggingFurniture;
      this.draggingFurniture = null;
      this.controls.enabled = true;
      this.container.style.cursor = 'grab';
      this.detachGlobalDragListeners();
      this.onDragStateChange?.(false);
      if (drag.hasMoved) {
        this.onFurnitureMove?.(drag.id, {
          x: drag.currentX,
          z: drag.currentZ,
          yaw: drag.group.rotation.y
        });
        this.publishFurnitureInventory();
      }
      return;
    }
    if (this.draggingRoom) {
      this.finishRoomDrag(true);
      this.draggingRoom = null;
      this.controls.enabled = true;
      this.container.style.cursor = 'default';
      this.detachGlobalDragListeners();
      this.onDragStateChange?.(false);
      return;
    }
    if (this.draggingSlot) {
      const drag = this.draggingSlot;
      this.draggingSlot = null;
      this.controls.enabled = true;
      this.updateDragTargetBox(null, false);
      this.container.style.cursor = 'default';
      this.detachGlobalDragListeners();
      this.onDragStateChange?.(false);

      if (drag.hasMoved) {
        let targetId = this.hoveredTargetSlotId;
        if (!targetId && this.outsideShell()) {
          const rect = this.container.getBoundingClientRect();
          this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          this.raycaster.setFromCamera(this.mouse, this.camera);
          const hits = this.raycaster.intersectObjects(this.interactivePanels, false);
          if (hits.length > 0) {
            targetId = hits[0].object.userData.slotId as string;
          }
        }
        if (targetId && targetId !== drag.slotId) {
          this.onSlotMove?.(drag.slotId, targetId);
        }
        this.hoveredTargetSlotId = null;
        return;
      } else {
        this.selectPanel(drag.slotId, drag.hitMesh, e.clientX, e.clientY);
        return;
      }
    }
    if (this.panelTouchPress?.pointerId === e.pointerId) {
      const press = this.panelTouchPress;
      this.panelTouchPress = null;
      const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (moved <= 12) {
        const hit = this.interactivePanels.find((panel) => panel.userData.slotId === press.slotId);
        if (hit) this.selectPanel(press.slotId, hit, e.clientX, e.clientY);
      }
      return;
    }
    if (!this.measuring || e.button !== 0 || !this.measureDown) return;
    const moved = Math.hypot(e.clientX - this.measureDown.x, e.clientY - this.measureDown.y);
    this.measureDown = null;
    if (moved > 6) return;
    const point = this.housePointAt(e.clientX, e.clientY);
    if (point) this.onMeasurePick?.(point);
  };

  private cancelActiveDrag = () => {
    this.handClickDown = null;
    this.panelClickDown = null;
    this.fullscreenDoorClickDown = null;
    if (this.draggingFixture) {
      const drag = this.draggingFixture;
      const delta = new THREE.Vector3(
        drag.startEdit.x - drag.currentEdit.x,
        drag.startEdit.y - drag.currentEdit.y,
        drag.startEdit.z - drag.currentEdit.z
      );
      for (const object of this.fixtureObjects.get(drag.id) ?? []) object.position.add(delta);
      this.draggingFixture = null;
      this.controls.enabled = true;
      this.updateFixtureSelectionBox();
      this.container.style.cursor = 'grab';
    }
    if (this.draggingGardenItem) {
      const drag = this.draggingGardenItem;
      drag.group.position.set(drag.startX, drag.startY, drag.startZ);
      this.draggingGardenItem = null;
      this.controls.enabled = true;
      this.container.style.cursor = 'default';
    }
    if (this.draggingHearthItem) {
      const drag = this.draggingHearthItem;
      drag.group.position.set(drag.startX, INTERIOR_FLOOR_TOP, drag.startZ);
      this.draggingHearthItem = null;
      this.controls.enabled = true;
      this.container.style.cursor = 'default';
    }
    if (this.draggingFurniture) {
      const drag = this.draggingFurniture;
      drag.group.position.set(drag.startX, drag.startY, drag.startZ);
      this.draggingFurniture = null;
      this.controls.enabled = true;
      this.container.style.cursor = 'default';
    }
    if (this.draggingRoom) {
      this.finishRoomDrag(false);
      this.draggingRoom = null;
      this.controls.enabled = true;
      this.container.style.cursor = 'default';
    }
    if (this.draggingSlot) {
      this.draggingSlot = null;
      this.controls.enabled = true;
      this.updateDragTargetBox(null, false);
      this.hoveredTargetSlotId = null;
      this.container.style.cursor = 'default';
    }
    if (this.panelTouchPress) {
      this.panelTouchPress = null;
    }
    this.measureDown = null;
    this.detachGlobalDragListeners();
    this.onDragStateChange?.(false);
  };

  private tryStartGardenItemDrag(e: PointerEvent): boolean {
    if (!this.outsideShell() || this.currentConfig.interactionMode !== 'default' || this.gardenGroup.children.length === 0) {
      return false;
    }
    const rect = this.container.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const hit = this.raycaster.intersectObjects(this.gardenGroup.children, true)[0];
    let gardenGroup: THREE.Object3D | null = hit?.object ?? null;
    while (gardenGroup && gardenGroup.parent !== this.gardenGroup) gardenGroup = gardenGroup.parent;
    if (!gardenGroup || typeof gardenGroup.userData.gardenItemId !== 'string') return false;

    const gid = gardenGroup.userData.gardenItemId as string;
    this.setSelectedGardenItem(gid);
    this.onGardenItemSelect?.(gid);
    const pt = this.roomPointAt(e.clientX, e.clientY, 0);
    if (!pt) return false;
    this.draggingGardenItem = {
      id: gid,
      group: gardenGroup as THREE.Group,
      pointerId: e.pointerId,
      startX: gardenGroup.position.x,
      startZ: gardenGroup.position.z,
      startY: gardenGroup.position.y,
      currentX: gardenGroup.position.x,
      currentZ: gardenGroup.position.z,
      startPt: pt,
      hasMoved: false
    };
    this.container.style.cursor = 'grabbing';
    this.controls.enabled = false;
    this.attachGlobalDragListeners();
    this.onDragStateChange?.(true);
    e.stopPropagation();
    return true;
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (this.measuring) {
      this.measureDown = e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
      return;
    }
    if (!this.painting && this.fixturePickMeshes.length > 0 && e.button === 0) {
      const rect = this.container.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const fixtureHits = this.raycaster.intersectObjects(this.fixturePickMeshes, false);
      if (fixtureHits.length > 0) {
        const hit = fixtureHits[0].object as THREE.Mesh;
        const fixtureId = hit.userData.fixtureId as string | undefined;
        if (fixtureId) {
          this.selectFixture(fixtureId);
          const groundMounted = fixtureId.startsWith('garden-') || fixtureId.startsWith('terrace-deck-');
          const normal = groundMounted
            ? new THREE.Vector3(0, 1, 0)
            : new THREE.Vector3(Math.sin(hit.rotation.y), 0, Math.cos(hit.rotation.y)).normalize();
          this.fixtureDragPlane.setFromNormalAndCoplanarPoint(normal, hit.position);
          const startPoint = this.fixturePointAt(e.clientX, e.clientY);
          if (startPoint) {
            const startEdit = { ...this.fixtureEdit(fixtureId), deleted: undefined };
            this.draggingFixture = {
              id: fixtureId,
              pointerId: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              hasMoved: false,
              startPoint,
              startEdit,
              currentEdit: { ...startEdit }
            };
            this.controls.enabled = false;
            this.attachGlobalDragListeners();
          }
          e.stopPropagation();
          return;
        }
      } else {
        this.setSelectedFurniture(null);
      }
    }
    if (this.selectedFixtureId) this.selectFixture(null);
    if (this.painting) {
      if (e.button !== 0) return;
      const rect = this.container.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const paintHits = this.raycaster.intersectObjects(this.interactivePanels, false);
      if (paintHits.length > 0) {
        const hit = paintHits[0].object as THREE.Mesh;
        const target = (hit.userData.paintTarget as 'facade' | 'frame' | 'corner' | undefined) ?? 'facade';
        this.onPaintPick?.(target);
      }
      e.stopPropagation();
      return;
    }
    if (this.walkthrough?.active && this.walkthrough.enteredInterior && e.button === 0) {
      this.walkClickDown = { x: e.clientX, y: e.clientY };
      return;
    }
    if (this.currentConfig.isFullscreen) {
      const slotId = this.doorSlotAt(e.clientX, e.clientY);
      if (slotId) {
        this.fullscreenDoorClickDown = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, slotId };
      }
      return;
    }

    if (!this.outsideShell() && !this.groundLocked() && this.currentConfig.interactionMode === 'draw_wall') {
      const pt = this.housePointAt(e.clientX, e.clientY);
      if (pt) {
        const { hx, hz } = this.shellLimits();
        const vecPt = new THREE.Vector3(
          Math.min(hx - 0.05, Math.max(-hx + 0.05, pt.x)),
          0,
          Math.min(hz - 0.05, Math.max(-hz + 0.05, pt.z))
        );
        this.drawingWallPoints.push(vecPt);

        // Render a simple pillar at the click point
        const geo = new THREE.CylinderGeometry(0.05, 0.05, 2.4, 16);
        const mat = new THREE.MeshStandardMaterial({ color: 0x10b981, transparent: true, opacity: 0.8 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(vecPt);
        mesh.position.y = 1.2;
        this.interiorGroup.add(mesh);
        setInteriorLightingLayer(mesh);

        if (this.drawingWallPoints.length >= 2) {
          // Draw a wall segment between the last two points
          const p1 = this.drawingWallPoints[this.drawingWallPoints.length - 2];
          const p2 = this.drawingWallPoints[this.drawingWallPoints.length - 1];
          const dist = p1.distanceTo(p2);
          const wallGeo = new THREE.BoxGeometry(0.1, 2.4, dist);
          const wallMesh = new THREE.Mesh(wallGeo, mat);
          wallMesh.position.copy(p1).lerp(p2, 0.5);
          wallMesh.position.y = 1.2;
          wallMesh.lookAt(p2.x, 1.2, p2.z);
          wallMesh.userData.type = 'interior_wall';
          this.interiorGroup.add(wallMesh);
          setInteriorLightingLayer(wallMesh);
        }
      }
      return;
    }

    if (!this.outsideShell() && !this.groundLocked() && this.currentConfig.interactionMode === 'place_utility') {
      const existing = this.interiorGroup.children.find(c => c.userData.type === 'utility_core');
      if (existing && this.rayFromScreen(e.clientX, e.clientY)) {
        const coreHits = this.raycaster.intersectObject(existing, true);
        if (coreHits.length > 0) {
          this.removeUtilityCore();
          return;
        }
      }
      const pt = this.housePointAt(e.clientX, e.clientY);
      if (pt) {
        const vecPt = new THREE.Vector3(pt.x, 0, pt.z);

        const coreGeo = new THREE.BoxGeometry(0.6, 2.4, 0.6);
        const coreMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6 }); // Blue for HVAC/water
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        coreMesh.position.copy(vecPt);
        coreMesh.position.y = 1.2;
        coreMesh.userData.type = 'utility_core';

        if (this.isValidInteriorPlacement(coreMesh)) {
          // Clear any existing utility core (for MVP, allow only one)
          if (existing) this.interiorGroup.remove(existing);
          this.interiorGroup.add(coreMesh);
          setInteriorLightingLayer(coreMesh);
          this.onUtilityCoreChange?.(true);
        }
      }
      return;
    }

    if (!this.outsideShell() && this.currentConfig.interactionMode.startsWith('place_room_')) {
      const pt = this.housePointAt(e.clientX, e.clientY);
      if (pt) {
        const shell = this.timberShell();
        const localX = pt.x - shell.x;
        const localZ = pt.z - shell.z;
        const roomType = this.currentConfig.interactionMode.split('_').pop()!;
        const vecPt = new THREE.Vector3(
          Math.round(localX * 10) / 10,
          0,
          Math.round(localZ * 10) / 10
        );

        const footprint = roomFootprint(roomType);
        const baseY = isLoftRoom(pt.y) ? pt.y : 0.3;
        const { hx, hz, bounds } = this.roomLimits(baseY);
        let fitted = fitRoom({ x: vecPt.x, z: vecPt.z, w: footprint.w, d: footprint.d }, hx, hz, bounds);
        // Loft bedrooms with walls fill the deck zone and leave the stair clear.
        if (roomType === 'bedroom' && isLoftRoom(baseY) && bounds) {
          const loft = this.loftLimits();
          if (loft) {
            const maximized = maximizeLoftBedroom({
              x: fitted.x,
              z: fitted.z,
              loft,
              stair: this.loftStairClearInHouse()
            });
            fitted = fitRoom(maximized, hx, hz, bounds);
          }
        }
        const roomGroup = this.createRoomGroup(
          roomType,
          fitted.w,
          fitted.d,
          this.getRoomShellSides(fitted, hx, hz, baseY),
          { x: fitted.x, y: baseY, z: fitted.z },
          true
        );
        roomGroup.position.set(fitted.x, baseY, fitted.z);

        let existingCount = 1;
        let roomId = `${roomType}_${existingCount}`;
        while (this.interiorGroup.children.some(c => c.userData.roomId === roomId)) {
          existingCount++;
          roomId = `${roomType}_${existingCount}`;
        }
        roomGroup.userData.roomId = roomId;
        this.interiorGroup.add(roomGroup);
        setInteriorLightingLayer(roomGroup);
        this.onRoomPlaced?.(roomId, roomType, fitted.w, fitted.d, fitted.x, baseY, fitted.z);
        this.updateRoomPreview(null);
        this.onInteractionComplete?.();
      }
      return;
    }

    const rect = this.container.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    if (this.tryStartGardenItemDrag(e)) return;

    if (!this.outsideShell() && !this.currentConfig.loftView
      && this.currentConfig.interactionMode === 'default' && this.hearthGroup.children.length > 0) {
      const hit = this.raycaster.intersectObjects(this.hearthGroup.children, true)[0];
      let model: THREE.Object3D | null = hit?.object ?? null;
      while (model && model.parent !== this.hearthGroup) model = model.parent;
      if (model && typeof model.userData.interiorItemId === 'string') {
        const id = model.userData.interiorItemId as string;
        this.onHearthItemSelect?.(id);
        const point = this.roomPointAt(e.clientX, e.clientY, INTERIOR_FLOOR_TOP);
        const item = this.currentConfig.hearthItems?.find((entry) => entry.id === id);
        if (point && item) {
          const footprint = rotatedHearthFootprint(item);
          this.draggingHearthItem = {
            id,
            group: model as THREE.Group,
            pointerId: e.pointerId,
            startX: model.position.x,
            startZ: model.position.z,
            currentX: model.position.x,
            currentZ: model.position.z,
            startPt: point,
            halfW: footprint.widthM / 2,
            halfD: footprint.depthM / 2,
            hasMoved: false
          };
          this.controls.enabled = false;
          this.container.style.cursor = 'grabbing';
          this.attachGlobalDragListeners();
          this.onDragStateChange?.(true);
          e.stopPropagation();
          return;
        }
      }
    }

    // Movable staged furniture in Interior and Loft modes (click & drag to reposition, R to rotate)
    if (
      !this.outsideShell()
      && this.currentConfig.interactionMode === 'default'
      && this.walkthroughFurniture.visible
      && this.walkthroughFurniture.children.length > 0
    ) {
      const findMovableFurniture = (obj: THREE.Object3D): THREE.Group | null => {
        let cur: THREE.Object3D | null = obj;
        while (cur && cur !== this.walkthroughFurniture) {
          if (cur instanceof THREE.Group && typeof cur.userData?.furnitureId === 'string') {
            return cur;
          }
          cur = cur.parent;
        }
        return null;
      };
      const nonRug: THREE.Object3D[] = [];
      const rugs: THREE.Object3D[] = [];
      for (const child of this.walkthroughFurniture.children) {
        if (typeof child.userData?.furnitureId !== 'string') continue;
        if (!canSelectInteriorRoom(child.position.y, this.currentConfig.viewMode, this.currentConfig.loftView)) continue;
        if (child.userData.furnitureId === 'living_rug') rugs.push(child);
        else nonRug.push(child);
      }
      const furnHits = this.raycaster.intersectObjects(nonRug, true);
      const hitObj = furnHits[0]?.object ?? this.raycaster.intersectObjects(rugs, true)[0]?.object ?? null;
      const furnGroup = hitObj ? findMovableFurniture(hitObj) : null;
      if (furnGroup) {
        const fid = String(furnGroup.userData.furnitureId);
        this.setSelectedFurniture(fid);
        const size = (furnGroup.userData.furnitureSize as { w: number; d: number } | undefined) ?? { w: 0.8, d: 0.8 };
        const pt = this.roomPointAt(e.clientX, e.clientY, furnGroup.position.y);
        if (pt) {
          this.draggingFurniture = {
            id: fid,
            group: furnGroup,
            pointerId: e.pointerId,
            startX: furnGroup.position.x,
            startZ: furnGroup.position.z,
            currentX: furnGroup.position.x,
            currentZ: furnGroup.position.z,
            startY: furnGroup.position.y,
            startPt: pt,
            halfW: Math.min(0.6, size.w / 2),
            halfD: Math.min(0.6, size.d / 2),
            hasMoved: false
          };
          this.container.style.cursor = 'grabbing';
          this.controls.enabled = false;
          this.attachGlobalDragListeners();
          this.onDragStateChange?.(true);
          e.stopPropagation();
          return;
        }
      }
    }

    // A room surface (or any bed/fixture inside a wall-less room) always means move. Resizing lives in the placed-room list.
    if (!this.outsideShell() && this.currentConfig.interactionMode === 'default' && this.interiorGroup.children.length > 0) {
      const selectableRooms = this.interiorGroup.children.filter(
        (group) =>
          group.userData.type === 'room_zone'
          && canSelectInteriorRoom(group.position.y, this.currentConfig.viewMode, this.currentConfig.loftView)
      );
      const roomIntersects = this.raycaster.intersectObjects(selectableRooms, true);
      if (roomIntersects.length > 0) {
        let cur: THREE.Object3D | null = roomIntersects[0].object;
        while (cur && cur.userData?.type !== 'room_zone') {
          cur = cur.parent;
        }
        const roomGroup = cur as THREE.Group | null;
        if (roomGroup && roomGroup.userData.type === 'room_zone') {
          const { roomId } = roomGroup.userData;
          this.onRoomSelect?.(roomId);
          const plan = this.roomPlan(roomGroup);

          const pt = this.roomPointAt(e.clientX, e.clientY, roomGroup.position.y);
          if (pt) {
            this.draggingRoom = {
              roomId,
              pointerId: e.pointerId,
              startW: plan.w,
              startD: plan.d,
              startX: roomGroup.position.x,
              startZ: roomGroup.position.z,
              currentX: roomGroup.position.x,
              currentZ: roomGroup.position.z,
              startY: roomGroup.position.y,
              startPt: pt
            };
            this.container.style.cursor = 'grabbing';
            this.controls.enabled = false;
            this.syncLoftPresentation();
            this.attachGlobalDragListeners();
            this.onDragStateChange?.(true);
            e.stopPropagation();
            return;
          }
        }
      }
    }

    if (this.currentConfig.cameraNavMode === 'pan' && this.currentConfig.interactionMode === 'default'
      && !this.walkthrough?.active && !this.painting && !this.currentConfig.framingWalkthrough) {
      const doorSlot = this.currentConfig.isFullscreen ? this.doorSlotAt(e.clientX, e.clientY) : null;
      if (doorSlot) {
        this.fullscreenDoorClickDown = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, slotId: doorSlot };
        return;
      }
      if (e.pointerType === 'touch' && !e.isPrimary) {
        this.handClickDown = null;
        return;
      }
      this.handClickDown = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
      this.container.style.cursor = 'grabbing';
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    if (this.currentConfig.framingWalkthrough) {
      return;
    }

    const intersects = this.outsideShell()
      ? this.raycaster.intersectObjects(this.interactivePanels, false)
      : [];

    if (intersects.length > 0) {
      const hit = intersects[0].object as THREE.Mesh;
      const slotId = hit.userData.slotId as string;
      if (slotId) {
        const slot = this.currentConfig.wallSlots[slotId];
        const hasItem = slot && slot.type !== 'empty';
        if (hasItem && e.shiftKey) {
          this.draggingSlot = {
            slotId,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            hasMoved: false,
            hitMesh: hit
          };
          this.controls.enabled = false;
          this.attachGlobalDragListeners();
          e.stopPropagation();
          return;
        } else if (e.pointerType === 'touch') {
          this.panelTouchPress = {
            pointerId: e.pointerId,
            slotId,
            x: e.clientX,
            y: e.clientY
          };
        } else {
          this.panelClickDown = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, slotId, hit };
        }
        return;
      }
    }
  };

  private setupRaycasting() {
    this.container.addEventListener('pointermove', (e) => {
      this.pendingPointerMove = e;
    });

    this.container.addEventListener('pointerleave', () => {
      this.pendingPointerMove = null;
      if (this.measuring) return;
      if (!this.draggingSlot?.hasMoved && !this.draggingRoom) {
        this.container.style.cursor = this.currentConfig.cameraNavMode === 'pan' ? 'grab' : 'default';
        if (this.renderer?.domElement) {
          this.renderer.domElement.style.cursor = this.currentConfig.cameraNavMode === 'pan' ? 'grab' : 'default';
        }
      }
      this.setHoveredFixture(null);
      this.updateHoverBox(null);
      this.onPanelHover?.(null, 0, 0);
      this.updateFramingHoverBox(null);
      this.onFramingItemHover?.(null);
      this.updateRoomPreview(null);
      this.requestRender();
    });

    this.container.addEventListener('pointerdown', (e) => {
      this.pendingPointerMove = null;
      this.handlePointerDown(e);
      this.requestRender();
    }, { capture: true });
    this.container.addEventListener('pointerup', (e) => {
      this.handlePointerUp(e);
      this.requestRender();
    });
    this.container.addEventListener('pointercancel', (e) => {
      if (this.panelClickDown?.pointerId === e.pointerId) this.panelClickDown = null;
      if (this.fullscreenDoorClickDown?.pointerId === e.pointerId) this.fullscreenDoorClickDown = null;
      if (this.handClickDown?.pointerId === e.pointerId) {
        this.handClickDown = null;
        this.container.style.cursor = 'grab';
        this.renderer.domElement.style.cursor = 'grab';
      }
    });
  }

  /** Rhythm-covered bays select their host so the count control stays available. */
  private resolveSlotSelection(slotId: string): string {
    const slot = this.currentConfig.wallSlots[slotId];
    if (!slot?.coveredBy) return slotId;
    const host = this.currentConfig.wallSlots[slot.coveredBy];
    return host?.windowRhythm ? slot.coveredBy : slotId;
  }

  private selectPanel(slotId: string, hit: THREE.Mesh, screenX: number, screenY: number) {
    const id = this.resolveSlotSelection(slotId);
    this.currentConfig.selectedSlotId = id;
    this.updateHoverBox(null);
    this.updateHighlightBox(this.boundsOf(hit));
    this.onPanelClick?.(id, screenX, screenY);
  }

  /**
   * Return the vertical resting elevation for a garden item at house-local (x, z):
   * snaps to 0.28 m when placed over an active terrace deck, or 0 m on the yard ground.
   */
  private gardenSurfaceY(x: number, z: number): number {
    const shell = this.timberShell();
    const halfW = shell.widthM / 2;
    const halfD = shell.depthM / 2;
    const terraces = this.currentConfig.terraces ?? [];
    for (const terrace of terraces) {
      const depth = Math.max(0.6, terrace.depth);
      if (terrace.side === 'front' && z >= halfD - 0.05 && z <= halfD + depth + 0.05 && Math.abs(x) <= halfW + 0.1) {
        return 0.28;
      }
      if (terrace.side === 'back' && z <= -halfD + 0.05 && z >= -(halfD + depth + 0.05) && Math.abs(x) <= halfW + 0.1) {
        return 0.28;
      }
      if (terrace.side === 'left' && x <= -halfW + 0.05 && x >= -(halfW + depth + 0.05) && Math.abs(z) <= halfD + 0.1) {
        return 0.28;
      }
      if (terrace.side === 'right' && x >= halfW - 0.05 && x <= halfW + depth + 0.05 && Math.abs(z) <= halfD + 0.1) {
        return 0.28;
      }
    }
    // Check corner deck fills when two adjacent full terraces meet
    const fullBySide = new Map(terraces.filter((t) => t.span === 'full').map((t) => [t.side, t.depth]));
    const checkCorner = (
      sideA: 'front' | 'back',
      sideB: 'left' | 'right',
      xSign: -1 | 1,
      zSign: -1 | 1
    ) => {
      const dA = fullBySide.get(sideA);
      const dB = fullBySide.get(sideB);
      if (!dA || !dB) return false;
      const inX = xSign > 0 ? x >= halfW && x <= halfW + dB : x <= -halfW && x >= -(halfW + dB);
      const inZ = zSign > 0 ? z >= halfD && z <= halfD + dA : z <= -halfD && z >= -(halfD + dA);
      return inX && inZ;
    };
    if (
      checkCorner('front', 'left', -1, 1)
      || checkCorner('front', 'right', 1, 1)
      || checkCorner('back', 'left', -1, -1)
      || checkCorner('back', 'right', 1, -1)
    ) {
      return 0.28;
    }
    return 0;
  }

  /** Rebuild the yard ground surface and all placed 3D garden plants/trees/hedges/planters. */
  private rebuildGarden() {
    disposeGroupChildren(this.gardenGroup);
    disposeGroupChildren(this.gardenGroundGroup);

    const shell = this.timberShell();
    const surface = this.currentConfig.gardenGround ?? 'grid';
    const plot = this.currentConfig.gardenPlot;
    const items = this.currentConfig.gardenItems ?? [];
    const showBorder =
      surface !== 'grid'
      || items.length > 0
      || Boolean(plot && (plot.houseX !== 0 || plot.houseZ !== 0 || plot.widthM !== 16 || plot.depthM !== 14));
    const plotGroup = buildGardenPlotGroup(surface, shell.widthM, shell.depthM, plot, showBorder);
    if (plotGroup.children.length > 0) {
      plotGroup.position.set(shell.x, 0, shell.z);
      this.gardenGroundGroup.add(plotGroup);
    }

    const growthYears = this.currentConfig.gardenGrowthYears ?? 1;
    for (const item of items) {
      const model = buildGardenItemModel(item, growthYears);
      const y = this.gardenSurfaceY(item.x, item.z);
      model.position.set(item.x, y, item.z);
      model.rotation.y = item.yaw ?? 0;
      this.gardenGroup.add(model);
    }
  }

  private rebuildHearthItems() {
    disposeGroupChildren(this.hearthGroup);
    disposeGroupChildren(this.hearthFlueGroup);
    for (const item of this.currentConfig.hearthItems ?? []) {
      const model = buildHearthItemModel(item, this.currentConfig.heightMm / 1000);
      model.position.set(item.x, INTERIOR_FLOOR_TOP, item.z);
      model.rotation.y = item.yaw;
      if (item.type === 'wood_burner') setInteriorLightingLayer(model);
      this.hearthGroup.add(model);
    }
    const shell = this.timberShell();
    const flues = buildHearthFlues(this.currentConfig.hearthItems ?? [], this.currentConfig.heightMm / 1000, shell.widthM, shell.depthM);
    while (flues.children.length) this.hearthFlueGroup.add(flues.children[0]);
    setInteriorLightingLayer(this.hearthFlueGroup);
  }

  private stepWoodBurnerFire(now: number) {
    this.lastFireFlickerAt = now;
    const time = now / 1000;
    const flicker = 0.5 + 0.23 * Math.sin(time * 11) + 0.16 * Math.sin(time * 17.3) + 0.08 * Math.sin(time * 29);
    for (const model of this.hearthGroup.children) {
      if (model.userData.interiorItemType !== 'wood_burner') continue;
      const flame = model.getObjectByName('wood_burner_flame') as THREE.Mesh | undefined;
      if (flame) {
        flame.scale.y = 0.72 + flicker * 0.38;
        const material = flame.material as THREE.MeshStandardMaterial;
        material.emissiveIntensity = 1.8 + flicker * 1.25;
      }
      const light = model.getObjectByName('wood_burner_fire_light') as THREE.PointLight | undefined;
      if (light) light.intensity = 1.4 + flicker * 1.15;
      for (let index = 0; index < 3; index++) {
        const tip = model.getObjectByName(`wood_burner_flame_tip_${index}`);
        if (tip) tip.scale.y = 0.75 + flicker * (0.25 + index * 0.08);
      }
    }
  }

  public rebuildScene() {
    this.framingPickCandidates = null;
    this.lastSlotScreenPos = null;
    this.doorRigs.clear();
    this.saunaDoors.clear();
    this.terraceWalks = [];
    this.updateFramingHoverBox(null);
    this.onFramingItemHover?.(null);
    // Dispose and clear groups to avoid leaking GPU geometries, materials, and uncached textures
    disposeGroupChildren(this.foundationGroup);
    disposeGroupChildren(this.wallsGroup);
    disposeGroupChildren(this.concreteGroup);
    this.clearAssemblyLayersGroup();
    this.roofGroup.position.y = 0;
    disposeGroupChildren(this.framingGroup);
    disposeGroupChildren(this.innerWallsGroup);
    disposeGroupChildren(this.trussesGroup);
    disposeGroupChildren(this.roofGroup);
    disposeGroupChildren(this.loftGroup);
    disposeGroupChildren(this.walkthroughFurniture);
    disposeGroupChildren(this.interiorDimensionsGroup);
    this.interiorDimAnchors = [];
    // We preserve interiorGroup so rooms don't disappear when resizing the house or changing materials.
    disposeGroupChildren(this.dimensionsGroup);
    this.rebuildGarden();
    this.rebuildHearthItems();
    if (this.highlightBox) {
      this.scene.remove(this.highlightBox);
      this.highlightBox = null;
    }
    this.interactivePanels = [];
    this.requestRender();
    const shell = this.timberShell();
    const w = shell.widthM;
    const d = shell.depthM;
    this.houseGroup.position.set(shell.x, 0, shell.z);
    this.dimensionsGroup.position.set(shell.x, 0, shell.z);
    const h = this.wallTopM();
    const wallThick = this.exteriorWallThickM();

    // Materials - Authentic Scandinavian timber with tactile bump map
    const wallTexture = this.createVerticalPlankTexture(this.currentConfig.material);
    const wallBumpMap = this.createVerticalPlankBumpMap();
    const floorTexture = this.createPineFloorTexture();

    const exteriorMat = new THREE.MeshStandardMaterial({
      map: wallTexture,
      bumpMap: wallBumpMap,
      bumpScale: 0.07,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    const doorBayMat = exteriorMat.clone();
    if (this.currentConfig.verticalDoorBay && this.currentConfig.panelOrientation === 'liggande') {
      doorBayMat.map = this.createVerticalPlankTexture(this.currentConfig.material, true);
      doorBayMat.bumpMap = this.createVerticalPlankBumpMap(true);
    }

    const framingMat = new THREE.MeshStandardMaterial({
      color: '#eedec5',
      roughness: 0.65,
      metalness: 0.02,
      side: THREE.DoubleSide
    });

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTexture,
      roughness: 0.55
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.4
    });
    const casingMat = new THREE.MeshStandardMaterial({
      color: this.houseCasingHex(),
      roughness: 0.58,
      metalness: 0.02
    });

    const foundationMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.95
    });
    const concreteColor = this.currentConfig.concreteColor ?? '#b7b3ac';
    const concreteWallMat = new THREE.MeshStandardMaterial({
      color: concreteColor,
      roughness: 0.94,
      metalness: 0
    });
    const whiteConcreteMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.88,
      metalness: 0.02
    });

    // 1. Concrete slab foundation
    const slabGeo = new THREE.BoxGeometry(w + 0.35, 0.25, d + 0.35);
    const slab = new THREE.Mesh(slabGeo, foundationMat);
    slab.position.set(0, 0.125, 0);
    slab.receiveShadow = true;
    slab.castShadow = true;
    slab.userData.framingNameSv = 'Gjuten betongplatta';
    slab.userData.framingNameEn = 'Concrete Foundation Slab';
    slab.userData.dimension = 'Isolerad platta på mark';
    this.foundationGroup.add(slab);

    // 2. Interior Floor
    const floorW = Math.max(0.4, w - wallThick * 2 + 0.08);
    const floorD = Math.max(0.4, d - wallThick * 2 + 0.08);
    const floorGeo = new THREE.BoxGeometry(floorW, 0.05, floorD);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, 0.275, 0);
    floor.receiveShadow = true;
    this.foundationGroup.add(floor);

    // 3. Modular Exterior Walls Construction (outer wood siding, inside left open for beams)
    this.windowFitOfferIds = [];
    const frontCount = this.panelCountForWall('front', w, d);
    const backCount = this.panelCountForWall('back', w, d);
    const leftCount = this.panelCountForWall('left', w, d);
    const rightCount = this.panelCountForWall('right', w, d);
    this.buildModularWall('front', frontCount, w, d, h, wallThick, exteriorMat, doorBayMat, trimMat, casingMat, concreteWallMat);
    this.buildModularWall('back', backCount, w, d, h, wallThick, exteriorMat, doorBayMat, trimMat, casingMat, concreteWallMat);
    this.buildModularWall('left', leftCount, w, d, h, wallThick, exteriorMat, doorBayMat, trimMat, casingMat, concreteWallMat);
    this.buildModularWall('right', rightCount, w, d, h, wallThick, exteriorMat, doorBayMat, trimMat, casingMat, concreteWallMat);
    this.publishWindowFitOffers();
    this.addConcreteWalls(concreteWallMat, whiteConcreteMat);
    this.buildOutsideAdditions(w, d, h);
    this.buildHouseLights(w, d, h);
    if (!this.interiorCut() && this.currentConfig.panelOrientation !== 'liggande') {
      this.addBeltFlashing(w, d, h);
    }
    if (!this.interiorCut() && this.currentConfig.cornerBoards !== false) {
      const isPulpet = this.currentConfig.roofType === 'pulpettak';
      const isFlackt = this.currentConfig.roofType === 'flackt';
      const flacktDrop = isFlackt ? (d / 2) * Math.tan((2 * Math.PI) / 180) : 0;
      const widthFall = this.roofFallsAlongWidth();
      const edges = this.roofEdgeOverhangs(w, d);
      const overhangVersion = acceptRoofOverhangVersion(this.currentConfig.roofOverhangVersion);
      const blackCasing = usesBlackFasciaCasing(overhangVersion, edges.front);
      // Match fascia eaves drop so knutbrädor stop under the fascia, not through it.
      const roofTrimDrop = cornerBoardRoofTrimDropM({
        roofFallsAlongWidth: widthFall,
        roofType: this.currentConfig.roofType,
        blackFasciaCasing: blackCasing
      });
      const pitch = this.pulpetPitchRad();
      const fallSign = this.pulpetFallSign();
      const highTop = (isFlackt ? h + flacktDrop : h) - roofTrimDrop;
      const lowTop = (isPulpet
        ? Math.max(h - Math.tan(pitch) * (widthFall ? w : d), 2.4)
        : (isFlackt ? h - flacktDrop : h)) - roofTrimDrop;
      // Depth-fall: high south (fallSign > 0) or high north (fallSign < 0).
      // Width-fall: high east (fallSign > 0) or high west (fallSign < 0).
      const frontTop = widthFall ? highTop : (isPulpet && fallSign < 0 ? lowTop : highTop);
      const rearTop = widthFall ? highTop : (isPulpet && fallSign < 0 ? highTop : lowTop);
      const westTop = widthFall ? (fallSign > 0 ? lowTop : highTop) : undefined;
      const eastTop = widthFall ? (fallSign > 0 ? highTop : lowTop) : undefined;
      const cornerColor = this.currentConfig.cornerColor ?? 'same';
      const cornerMat = new THREE.MeshStandardMaterial({
        roughness: 0.64,
        metalness: 0.02,
        map: this.createCornerBoardTexture(this.currentConfig.material, cornerColor),
        bumpMap: this.createCornerBoardBumpMap(),
        bumpScale: 0.03
      });
      this.addCornerBoards(w, d, frontTop, rearTop, 0.25, cornerMat, westTop, eastTop);
    }
    if (isGableRoof(this.currentConfig.roofType) && this.currentConfig.viewMode === 'utsida') {
      this.addGableEnds(w, d, h, exteriorMat);
    }

    // 4. Proper Architectural Timber Framing (Syll, Hammarband, Reglar cc 600, Avväxlingar)
    this.buildTimberFraming(w, d, h, wallThick, framingMat);

    // 5. Roof Construction
    this.buildRoof(w, d, h);

    // 6. Exposed Roof Rafters (Taksparrar cc 600)
    this.buildRafters(w, d, h, wallThick);

    // 6b. Drywall Ceiling & Interior Baseboards (Gipstak och golvlister)
    this.ceilingDrywallGroup = this.buildDrywallCeiling(w, d, h);
    this.innerWallsGroup.add(this.ceilingDrywallGroup);
    this.buildInteriorBaseboards(w, d, wallThick);

    // 7. Loft Construction
    if (this.currentConfig.hasLoft) {
      this.buildLoft(w, d, h, wallThick);
    }

    // 7a. Interior Walkthrough Dimension Lines (shown when toggled on in walkthrough mode)
    this.buildInteriorDimensionLines(w, d, h, wallThick);

    // 7b. Collapse repeated untextured box members (studs, joists, rafters, terrace decking) into InstancedMesh draw calls
    batchBoxMeshesInGroup(this.framingGroup);
    batchBoxMeshesInGroup(this.trussesGroup);
    batchBoxMeshesInGroup(this.wallsGroup);

    // 8. 3D Architectural Dimensions
    this.buildDimensionLines(w, d, h);
    this.buildContactShadow(w, d);
    this.refreshConnectedSaunaBathroomRooms();
    this.refreshLoftRooms();

    // View mode visibility
    this.applyViewMode();
    this.syncInteriorLightingLayers();
  }

  /**
   * Rebuild loft deck, stair, and rails from current loft rooms (e.g. after bedroom walls toggle).
   * Interior rooms are preserved.
   */
  public rebuildLoftStructure() {
    while (this.loftGroup.children.length > 0) {
      const child = this.loftGroup.children[0];
      this.loftGroup.remove(child);
      this.disposeObject(child);
    }
    if (!this.currentConfig.hasLoft) {
      this.syncLoftStuds();
      this.syncLoftPresentation(true);
      this.requestRender();
      return;
    }
    const shell = this.timberShell();
    this.buildLoft(shell.widthM, shell.depthM, this.wallTopM(), this.exteriorWallThickM());
    this.syncInteriorLightingLayers();
    this.syncLoftPresentation(true);
    this.requestRender();
  }

  /** Exterior timber wall thickness in metres (defaults to 180 mm). */
  private exteriorWallThickM(): number {
    const mm = this.currentConfig.wallThicknessMm ?? 180;
    return Math.max(0.12, Math.min(0.45, mm / 1000));
  }

  /** Exterior structural stud/frame depth behind 25 mm cladding and 13 mm interior drywall. */
  private exteriorStudDepthM(): number {
    return Math.max(0.095, this.exteriorWallThickM() - 0.035);
  }

  /** Wall plate calculated so that the highest point on top of the roof equals heightMm. */
  private wallTopM() {
    return wallPlateHeightM(
      this.currentConfig.roofType,
      this.currentConfig.depthMm / 1000,
      this.currentConfig.heightMm / 1000,
      this.currentConfig.flushRoof
    );
  }

  private gablePitchRad() {
    return (gablePitchDegrees(this.currentConfig.roofType) * Math.PI) / 180;
  }

  /** The Outside tab. Facade panels are interactive; rooms stay visible for peek-in. */
  private outsideShell() {
    return this.currentConfig.viewMode === 'utsida' && !this.currentConfig.framingWalkthrough;
  }

  /** Empty decks stay outside the interior view. A sauna or shed stays, with its yard wall opened. */
  private syncOutsideAdditions() {
    const inside = this.currentConfig.viewMode === 'insida';
    this.wallsGroup.traverse((object) => {
      if (!object.userData.outsideAddition) return;
      object.visible = !inside || object.userData.keepInInterior === true;
    });
  }

  /** Waist-height cut used by the Insida tab. The loft cutaway keeps the shell intact. */
  private interiorCut() {
    return this.currentConfig.viewMode === 'insida' && !this.currentConfig.loftView;
  }

  private loftCutaway() {
    return this.currentConfig.loftView && this.currentConfig.viewMode === 'insida';
  }

  private ghostBeamMaterial() {
    return new THREE.MeshBasicMaterial({
      color: '#fffaf4',
      transparent: true,
      // Loft mode needs beams see-through so the deck and rooms stay readable.
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  }

  private sidePanelHeight(
    d: number,
    h: number,
    rearH: number,
    yMid: number,
    angleRad: number,
    pz: number,
    baseElev: number
  ) {
    if (this.interiorCut()) {
      const progress = Math.max(0, Math.min(1, (d / 2 - pz) / d));
      return 1.35 + progress * (rearH - 1.35) - baseElev;
    }
    if (this.currentConfig.roofType === 'pulpettak') {
      return yMid + pz * Math.tan(angleRad) - baseElev;
    }
    if (this.currentConfig.roofType === 'flackt') {
      const shallow = (2 * Math.PI) / 180;
      return h + pz * Math.tan(shallow) - baseElev;
    }
    return h - baseElev;
  }

  private addGableEnds(w: number, d: number, h: number, exteriorMat: THREE.MeshStandardMaterial) {
    const rise = Math.tan(this.gablePitchRad()) * (d / 2);
    const thick = 0.025;
    const shape = new THREE.Shape();
    shape.moveTo(-d / 2, -0.02);
    shape.lineTo(0, rise + 0.04);
    shape.lineTo(d / 2, -0.02);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    geo.translate(0, 0, -thick / 2);
    this.writeMetreUvs(geo, h);

    const gableMat = exteriorMat.clone();
    if (exteriorMat.map) {
      const map = exteriorMat.map.clone();
      this.applyCladdingRepeat(map);
      map.needsUpdate = true;
      gableMat.map = map;
    }
    if (exteriorMat.bumpMap) {
      const bump = exteriorMat.bumpMap.clone();
      this.applyCladdingRepeat(bump);
      bump.needsUpdate = true;
      gableMat.bumpMap = bump;
    }

    for (const sign of [-1, 1] as const) {
      const mesh = new THREE.Mesh(geo, gableMat);
      mesh.rotation.y = sign > 0 ? -Math.PI / 2 : Math.PI / 2;
      mesh.position.set(sign * (w / 2 - thick / 2), h, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.wallsGroup.add(mesh);
    }
  }

  private casingColor() {
    if (this.currentConfig.customHex) return paintBoards(this.currentConfig.customHex).base;
    switch (this.currentConfig.material) {
      case 'falurod':
        return '#9a2d28';
      case 'grey':
        return '#8b98a5';
      case 'white':
        return '#f7f4ee';
      case 'black':
        return '#3f4c5e';
      default:
        return '#f3e6d0';
    }
  }

  private panelCountForWall(
    wallSide: 'front' | 'back' | 'left' | 'right',
    wM: number,
    dM: number,
    isUpper = false
  ): number {
    return bandSlotCountForWall(
      wallSide,
      isUpper,
      Math.round(wM * 1000),
      Math.round(dM * 1000),
      this.currentConfig.wallSlots
    );
  }

  private buildModularWall(
    wallSide: 'front' | 'back' | 'left' | 'right',
    panelCount: number,
    w: number,
    d: number,
    h: number,
    wallThick: number,
    exteriorMat: THREE.Material,
    doorBayMat: THREE.Material,
    trimMat: THREE.Material,
    casingMat: THREE.Material,
    concreteWallMat: THREE.Material
  ) {
    const isPulpettak = this.currentConfig.roofType === 'pulpettak';
    const angleRad = this.pulpetPitchRad();
    const widthFall = this.roofFallsAlongWidth();
    const fallSign = this.pulpetFallSign();
    const isFlackt = this.currentConfig.roofType === 'flackt';
    const flacktDrop = isFlackt ? (d / 2) * Math.tan((2 * Math.PI) / 180) : 0;
    // Pulpet: high wall follows pulpetOrientation (south/north along depth, east/west along width).
    const highH = isFlackt ? h + flacktDrop : h;
    const lowH = isPulpettak
      ? Math.max(h - Math.tan(angleRad) * (widthFall ? w : d), 2.4)
      : (isFlackt ? h - flacktDrop : h);
    const frontH = widthFall ? (highH + lowH) / 2 : (isPulpettak && fallSign < 0 ? lowH : highH);
    const rearH = widthFall ? (highH + lowH) / 2 : (isPulpettak && fallSign < 0 ? highH : lowH);
    const westH = widthFall ? (fallSign > 0 ? lowH : highH) : (highH + lowH) / 2;
    const eastH = widthFall ? (fallSign > 0 ? highH : lowH) : (highH + lowH) / 2;
    const yMid = (highH + lowH) / 2;
    const baseElev = 0.25;

    const isFrontOrBack = wallSide === 'front' || wallSide === 'back';
    const claddingThick = 0.025;
    // Side cladding tucks into the front and back sheets so the corner has no hole.
    const endInset = claddingThick - 0.008;
    const wallLength = isFrontOrBack ? w : d - endInset * 2;
    const lowerCount = panelCount || this.panelCountForWall(wallSide, w, d, false);
    const upperCount = this.panelCountForWall(wallSide, w, d, true);
    const belt = this.beltRise(h);
    const slope = this.alongWallSlope(wallSide);
    const hasAnyUpperSlot = Array.from(
      { length: upperCount },
      (_, idx) => Boolean(this.currentConfig.wallSlots[`${wallSide}-${idx}u`])
    ).some(Boolean);

    const placePanel = (index: number, count: number) => {
      const panelWidth = wallLength / count;
      let px = 0;
      let pz = 0;
      let rotY = 0;
      let panelWallH = frontH - baseElev;

      if (wallSide === 'front') {
        px = -w / 2 + panelWidth / 2 + index * panelWidth;
        pz = d / 2 - claddingThick / 2;
        rotY = 0;
        if (this.interiorCut()) panelWallH = 1.35;
        else if (widthFall) panelWallH = this.sidePanelHeight(w, h, lowH, yMid, fallSign * angleRad, px, baseElev);
        else panelWallH = frontH - baseElev;
      } else if (wallSide === 'back') {
        px = w / 2 - panelWidth / 2 - index * panelWidth;
        pz = -d / 2 + claddingThick / 2;
        rotY = Math.PI;
        panelWallH = widthFall
          ? this.sidePanelHeight(w, h, lowH, yMid, fallSign * angleRad, px, baseElev)
          : rearH - baseElev;
      } else if (wallSide === 'left') {
        px = -w / 2 + claddingThick / 2;
        pz = d / 2 - endInset - panelWidth / 2 - index * panelWidth;
        rotY = -Math.PI / 2;
        panelWallH = widthFall
          ? westH - baseElev
          : this.sidePanelHeight(d, h, lowH, yMid, fallSign * angleRad, pz, baseElev);
      } else {
        px = w / 2 - claddingThick / 2;
        pz = -d / 2 + endInset + panelWidth / 2 + index * panelWidth;
        rotY = Math.PI / 2;
        panelWallH = widthFall
          ? eastH - baseElev
          : this.sidePanelHeight(d, h, lowH, yMid, fallSign * angleRad, pz, baseElev);
      }

      if (!this.interiorCut()) panelWallH += 0.04;
      return { panelWidth, px, pz, rotY, panelWallH };
    };

    // 1. Lower (ground floor) band across lowerCount equal slots
    for (let i = 0; i < lowerCount; i++) {
      const slotId = `${wallSide}-${i}`;
      const { panelWidth, px, pz, rotY, panelWallH } = placePanel(i, lowerCount);
      const upperSlotHere = lowerCount === upperCount
        ? Boolean(this.currentConfig.wallSlots[`${wallSide}-${i}u`])
        : hasAnyUpperSlot;
      const split = upperSlotHere && panelWallH > belt + 0.4 && !this.interiorCut();
      const lowerBand = split
        ? { slotId, height: belt, base: baseElev, upper: false, reachesRoof: false }
        : { slotId, height: panelWallH, base: baseElev, upper: false, reachesRoof: true };
      const bay = this.currentConfig.wallSlots[slotId];
      const uprightDoor = Boolean(
        this.currentConfig.verticalDoorBay
        && wallSide === 'front'
        && bay?.type === 'door'
        && bay.itemId !== 'SKJUTDORR'
        && bay.itemId !== 'SKJUTDORR3'
      );
      const faceMat = uprightDoor ? doorBayMat : exteriorMat;
      this.buildWallBand(
        lowerBand,
        px,
        pz,
        rotY,
        panelWidth,
        claddingThick,
        wallThick,
        wallSide,
        i,
        lowerCount,
        slope,
        faceMat,
        casingMat,
        concreteWallMat
      );
    }

    // 2. Upper floor band across upperCount equal slots (independent of lowerCount)
    if (!this.interiorCut() && hasAnyUpperSlot) {
      for (let j = 0; j < upperCount; j++) {
        const upperId = `${wallSide}-${j}u`;
        if (!this.currentConfig.wallSlots[upperId]) continue;
        const { panelWidth, px, pz, rotY, panelWallH } = placePanel(j, upperCount);
        if (panelWallH <= belt + 0.4) continue;
        const upperBand = {
          slotId: upperId,
          height: panelWallH - belt,
          base: baseElev + belt,
          upper: true,
          reachesRoof: true
        };
        this.buildWallBand(
          upperBand,
          px,
          pz,
          rotY,
          panelWidth,
          claddingThick,
          wallThick,
          wallSide,
          j,
          upperCount,
          slope,
          exteriorMat,
          casingMat,
          concreteWallMat
        );
      }
    }

    // Depth-fall pulpet/flackt: a metal band on the wall top. Width-fall (Stugan) already
    // has fascia/barge on the roof assembly — this band would sit at mid-height and look
    // like a white mid-rail on horizontal cladding, or float above the low eave.
    if (this.roofFallsAlongWidth()) {
      // no wall-top eaves trim
    } else if (!this.currentConfig.flushRoof && (wallSide === 'left' || wallSide === 'right')) {
      const roof = this.currentConfig.roofType;
      if (!this.interiorCut() && (roof === 'pulpettak' || roof === 'flackt')) {
        const pitch = this.alongWallSlope('left');
        const rise = Math.abs(pitch) * d;
        const slopeLen = Math.hypot(d + 0.08, rise);
        const slopeAngle = Math.atan2(rise, d);
        const eavesTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, slopeLen), trimMat);
        const trimX = wallSide === 'left' ? -w / 2 - 0.004 : w / 2 + 0.004;
        eavesTrim.position.set(trimX, yMid - 0.02, 0);
        eavesTrim.rotation.x = -(roof === 'pulpettak' ? fallSign : 1) * slopeAngle;
        eavesTrim.castShadow = true;
        this.wallsGroup.add(eavesTrim);
      }
    } else if (!this.currentConfig.flushRoof && wallSide === 'front') {
      if (!this.interiorCut()) {
        const frontTrimGeo = new THREE.BoxGeometry(w + 0.06, 0.14, 0.035);
        const frontTrim = new THREE.Mesh(frontTrimGeo, trimMat);
        frontTrim.position.set(0, frontH - 0.01, d / 2 + 0.012);
        frontTrim.castShadow = true;
        this.wallsGroup.add(frontTrim);
      }
    } else if (!this.currentConfig.flushRoof && wallSide === 'back') {
      const backTrimGeo = new THREE.BoxGeometry(w + 0.05, 0.12, 0.03);
      const backTrim = new THREE.Mesh(backTrimGeo, trimMat);
      backTrim.position.set(0, rearH - 0.02, -d / 2 - 0.01);
      backTrim.castShadow = true;
      this.wallsGroup.add(backTrim);
    }
  }

  /**
   * Lower cladding height, measured from the wall base.
   * On a facade about 5 m high the rail sits 2.7 m above the ground,
   * with the floor between the two storeys (the allowed band is 2.4–3.0 m).
   * Shorter houses keep the lower rail.
   * On the concrete house the rail is the top of the concrete walls, so the
   * timber storey starts where that wall ends.
   */
  private concreteFoundationOnly() {
    return Boolean(
      this.currentConfig.concreteBase
      && isConcreteFoundationOnly(this.currentConfig.concreteHeightMm ?? 2500)
    );
  }

  private concreteCrownM() {
    return concreteCrownHeightM(this.currentConfig.concreteHeightMm ?? 2500);
  }

  private beltRise(wallTop: number) {
    const wallBase = 0.25;
    if (this.currentConfig.concreteBase && !this.concreteFoundationOnly()) {
      return Math.max(0.4, this.concreteCrownM() - wallBase);
    }
    if (wallTop >= 4.5) return 2.7 - wallBase;
    return 2.15;
  }

  /**
   * Timber walls sit on the concrete outer faces. Extra floor area grows to
   * the right and the front, so the left and back facades stay in line.
   */
  private timberShell() {
    const widthM = this.currentConfig.widthMm / 1000;
    const depthM = this.currentConfig.depthMm / 1000;
    if (!this.currentConfig.concreteBase) return { widthM, depthM, x: 0, z: 0 };
    return timberShellOnConcrete(
      widthM,
      depthM,
      (this.currentConfig.concreteWidthMm ?? 5200) / 1000,
      (this.currentConfig.concreteDepthMm ?? 5200) / 1000
    );
  }

  /**
   * Local X interval of a panel that sits on the concrete outer wall.
   * The rest of a longer timber wall is the extension and stays full height.
   */
  private concreteSpanLocal(
    wallSide: 'front' | 'back' | 'left' | 'right',
    px: number,
    pz: number,
    panelWidth: number
  ) {
    const shell = this.timberShell();
    const half = panelWidth / 2;
    const cw = (this.currentConfig.concreteWidthMm ?? 5200) / 1000;
    const cd = (this.currentConfig.concreteDepthMm ?? 5200) / 1000;
    let from = -half;
    let to = half;
    if (wallSide === 'front' || wallSide === 'back') {
      const sign = wallSide === 'front' ? 1 : -1;
      const center = shell.x + px;
      const a = sign * (-cw / 2 - center);
      const b = sign * (cw / 2 - center);
      from = Math.max(-half, Math.min(a, b));
      to = Math.min(half, Math.max(a, b));
    } else {
      const sign = wallSide === 'left' ? 1 : -1;
      const center = shell.z + pz;
      const a = sign * (-cd / 2 - center);
      const b = sign * (cd / 2 - center);
      from = Math.max(-half, Math.min(a, b));
      to = Math.min(half, Math.max(a, b));
    }
    if (to - from < 0.02) return null;
    return { from, to };
  }

  /** This timber face is the concrete outer facade, so the wood above continues it. */
  private concreteFacade(wallSide: 'front' | 'back' | 'left' | 'right') {
    if (!this.currentConfig.concreteBase || this.concreteFoundationOnly()) return false;
    // Front wall of concrete house is removed to open up the whole house
    if (wallSide === 'front') return false;
    const shell = this.timberShell();
    const cw = (this.currentConfig.concreteWidthMm ?? 5200) / 1000;
    if (wallSide === 'left' || wallSide === 'back') return true;
    if (wallSide === 'right') return shell.widthM - cw < 0.02;
    return true;
  }

  /**
   * The old concrete house: three walls (left, right, back) and an open front.
   * Outer walls use concreteWidthMm, concreteDepthMm, concreteHeightMm.
   * Openings for doors and windows in the concrete walls are cut out cleanly.
   */
  private addConcreteWalls(material: THREE.Material, whiteInsideMat: THREE.Material) {
    if (!this.currentConfig.concreteBase) return;
    const cw = (this.currentConfig.concreteWidthMm ?? 5200) / 1000;
    const cd = (this.currentConfig.concreteDepthMm ?? 5200) / 1000;
    const base = 0.25;
    const foundationOnly = this.concreteFoundationOnly();
    const top = this.concreteCrownM();
    const height = Math.max(0.01, top - base);
    const thick = CONCRETE_WALL_THICK_M;
    const y = base + height / 2;

    const shell = this.timberShell();
    const w = shell.widthM;
    const d = shell.depthM;
    const h = this.wallTopM();
    const baseElevation = 0.25;

    const allBackOpenings = this.wallOpenings('back', w, d, h, baseElevation);
    const allLeftOpenings = this.wallOpenings('left', w, d, h, baseElevation);
    const allRightOpenings = this.wallOpenings('right', w, d, h, baseElevation);

    const isLower = (o: { sill: number; head: number }) => o.sill < top - 0.05;

    // 1. Back wall (width cw, along X at z = -(cd / 2 - thick / 2))
    const backOps = allBackOpenings
      .filter(isLower)
      .map((o) => ({ center: shell.x + o.x, winW: o.winW, winH: o.winH, sill: o.sill, head: o.head }));
    this.addConcreteBackWall(cw, height, thick, y, -(cd / 2 - thick / 2), base, top, material, whiteInsideMat, backOps);

    // 2. Left wall (length cd, along Z at x = -(cw / 2 - thick / 2))
    const leftOps = allLeftOpenings
      .filter(isLower)
      .map((o) => ({ center: shell.z + o.x, winW: o.winW, winH: o.winH, sill: o.sill, head: o.head }));
    this.addConcreteSideWall(-(cw / 2 - thick / 2), cd, height, thick, y, base, top, material, whiteInsideMat, leftOps);

    // 3. Right wall (length cd, along Z at x = cw / 2 - thick / 2)
    const rightOps = allRightOpenings
      .filter(isLower)
      .map((o) => ({ center: shell.z + o.x, winW: o.winW, winH: o.winH, sill: o.sill, head: o.head }));
    this.addConcreteSideWall(cw / 2 - thick / 2, cd, height, thick, y, base, top, material, whiteInsideMat, rightOps);

    // Foundation-only mode keeps the perimeter curb but removes every partition wall.
    if (foundationOnly) return;

    // 4. Interior concrete walls (white inside)
    const add = (size: [number, number, number], pos: [number, number, number]) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), whiteInsideMat);
      mesh.position.set(...pos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.concrete = true;
      mesh.userData.outsideAddition = true;
      mesh.userData.framingNameSv = 'Befintlig betongmellanvägg';
      mesh.userData.framingNameEn = 'Existing Concrete Partition Wall';
      mesh.userData.interiorPartition = true;
      mesh.userData.dimension = `${this.currentConfig.concreteHeightMm ?? 2500} mm · Massiv betong`;
      this.concreteGroup.add(mesh);
    };
    for (const wall of this.currentConfig.concreteWalls ?? []) {
      const offset = wall.offsetMm / 1000;
      if (wall.axis === 'z') add([thick, height, Math.max(0.4, cd - thick)], [offset, y, thick / 2]);
      else add([Math.max(0.4, cw - thick * 2), height, thick], [0, y, offset]);
    }
  }

  private addConcreteBackWall(
    cw: number,
    height: number,
    thick: number,
    y: number,
    zPos: number,
    base: number,
    top: number,
    material: THREE.Material,
    whiteInsideMat: THREE.Material,
    openings: { center: number; winW: number; winH: number; sill: number; head: number }[]
  ) {
    const halfW = cw / 2;
    const minLeft = -halfW + thick;
    const maxRight = halfW - thick;
    // BoxGeometry material array: [right(+X), left(-X), top(+Y), bottom(-Y), front(+Z, inside), back(-Z, outside)]
    const backMaterials = [material, material, material, material, whiteInsideMat, material];
    const add = (w: number, h: number, x: number, py: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), backMaterials);
      mesh.position.set(x, py, zPos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.concrete = true;
      mesh.userData.outsideAddition = true;
      mesh.userData.framingNameSv = 'Befintlig bakre betongvägg';
      mesh.userData.framingNameEn = 'Existing Concrete Rear Wall';
      mesh.userData.dimension = '500 mm massiv gjuten betong';
      this.concreteGroup.add(mesh);
    };

    const valid = openings
      .filter((o) => Math.min(maxRight, o.center + o.winW / 2) - Math.max(minLeft, o.center - o.winW / 2) > 0.05)
      .sort((a, b) => a.center - b.center);

    if (valid.length === 0) {
      add(cw, height, 0, y);
      return;
    }

    let cursor = -halfW;
    for (const op of valid) {
      const left = Math.max(minLeft, op.center - op.winW / 2);
      const right = Math.min(maxRight, op.center + op.winW / 2);
      const sillTop = Math.max(base, Math.min(top, op.sill));
      const lintelBottom = Math.max(base, Math.min(top, op.head));

      const leftW = left - cursor;
      if (leftW > 0.01) {
        add(leftW, height, cursor + leftW / 2, y);
      }

      const sillH = sillTop - base;
      const spanW = right - left;
      if (sillH > 0.01 && spanW > 0.01) {
        add(spanW, sillH, (left + right) / 2, base + sillH / 2);
      }

      const lintelH = top - lintelBottom;
      if (lintelH > 0.01 && spanW > 0.01) {
        add(spanW, lintelH, (left + right) / 2, lintelBottom + lintelH / 2);
      }

      cursor = right;
    }

    const endW = halfW - cursor;
    if (endW > 0.01) {
      add(endW, height, cursor + endW / 2, y);
    }
  }

  private addConcreteSideWall(
    xPos: number,
    cd: number,
    height: number,
    thick: number,
    y: number,
    base: number,
    top: number,
    material: THREE.Material,
    whiteInsideMat: THREE.Material,
    openings: { center: number; winW: number; winH: number; sill: number; head: number }[]
  ) {
    const halfD = cd / 2;
    const zStart = -halfD + thick;
    const zEnd = halfD;
    const isLeft = xPos < 0;
    // For left wall (xPos < 0): +X (inside) is whiteInsideMat, -X (outside) is material
    // For right wall (xPos > 0): -X (inside) is whiteInsideMat, +X (outside) is material
    const sideMaterials = isLeft
      ? [whiteInsideMat, material, material, material, material, material]
      : [material, whiteInsideMat, material, material, material, material];
    const add = (d: number, h: number, py: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, h, d), sideMaterials);
      mesh.position.set(xPos, py, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.concrete = true;
      mesh.userData.outsideAddition = true;
      mesh.userData.framingNameSv = isLeft ? 'Befintlig vänster betongvägg' : 'Befintlig höger betongvägg';
      mesh.userData.framingNameEn = isLeft ? 'Existing Concrete Left Wall' : 'Existing Concrete Right Wall';
      mesh.userData.dimension = '500 mm massiv gjuten betong';
      this.concreteGroup.add(mesh);
    };

    const valid = openings
      .filter((o) => Math.min(zEnd, o.center + o.winW / 2) - Math.max(zStart, o.center - o.winW / 2) > 0.05)
      .sort((a, b) => a.center - b.center);

    if (valid.length === 0) {
      add(zEnd - zStart, height, y, (zStart + zEnd) / 2);
      return;
    }

    let cursor = zStart;
    for (const op of valid) {
      const left = Math.max(zStart, op.center - op.winW / 2);
      const right = Math.min(zEnd, op.center + op.winW / 2);
      const sillTop = Math.max(base, Math.min(top, op.sill));
      const lintelBottom = Math.max(base, Math.min(top, op.head));

      const leftW = left - cursor;
      if (leftW > 0.01) {
        add(leftW, height, y, cursor + leftW / 2);
      }

      const sillH = sillTop - base;
      const spanW = right - left;
      if (sillH > 0.01 && spanW > 0.01) {
        add(spanW, sillH, base + sillH / 2, (left + right) / 2);
      }

      const lintelH = top - lintelBottom;
      if (lintelH > 0.01 && spanW > 0.01) {
        add(spanW, lintelH, lintelBottom + lintelH / 2, (left + right) / 2);
      }

      cursor = right;
    }

    const endW = zEnd - cursor;
    if (endW > 0.01) {
      add(endW, height, y, cursor + endW / 2);
    }
  }

  /** Rolled white metal: fine horizontal ribs, a bright top edge, a darker drip. */
  private createBeltMetalTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f7f8f9';
    ctx.fillRect(0, 0, 256, 64);
    for (let y = 2; y < 60; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(198, 206, 214, 0.45)' : 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(0, y, 256, 1);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 4);
    ctx.fillStyle = '#d8dee4';
    ctx.fillRect(0, 58, 256, 6);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.repeat.set(10, 1);
    texture.anisotropy = 8;
    return texture;
  }

  /**
   * White metal belt on each wall. It stands off the cladding like the reference
   * flashing: a tall ribbed face, a lit top edge, and a drip that shades the boards.
   * It stops against the vertical corner boards.
   * Omitted when panel orientation is liggande (horizontal).
   */
  private addBeltFlashing(w: number, d: number, wallTop: number) {
    if (this.currentConfig.panelOrientation === 'liggande') return;
    const faceH = 0.11;
    const rise = this.beltRise(wallTop);
    // The plate hangs from the concrete crown and laps the wall end.
    // Other houses keep the rail centred on the storey line.
    const y = this.currentConfig.concreteBase && !this.concreteFoundationOnly()
      ? 0.25 + rise - faceH / 2
      : 0.25 + rise;
    const proj = 0.036;
    const standOff = 0.008;
    const { face, thick } = this.cornerTrimSize();
    const inset = face - thick;
    const faceMat = new THREE.MeshStandardMaterial({
      map: this.createBeltMetalTexture(),
      color: '#ffffff',
      roughness: 0.46,
      metalness: 0.12
    });
    const lipMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.24,
      metalness: 0.2
    });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: '#1c1915',
      transparent: true,
      opacity: 0.22,
      roughness: 1,
      depthWrite: false
    });

    const add = (size: [number, number, number], pos: [number, number, number], material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...pos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.wallsGroup.add(mesh);
    };

    const place = (
      length: number,
      axis: 'x' | 'z',
      sign: number,
      claddingOuter: number,
      gaps: { center: number; half: number }[]
    ) => {
      const center = claddingOuter + sign * (standOff + proj / 2);
      const lip = center + sign * (proj / 2 + 0.006);
      const shade = claddingOuter + sign * 0.004;
      const start = -length / 2;
      const end = length / 2;
      const cuts = gaps
        .map((gap) => [Math.max(start, gap.center - gap.half), Math.min(end, gap.center + gap.half)] as [number, number])
        .filter(([from, to]) => to > from + 0.02)
        .sort((a, b) => a[0] - b[0]);
      const runs: [number, number][] = [];
      let cursor = start;
      for (const [from, to] of cuts) {
        if (from > cursor + 0.05) runs.push([cursor, from]);
        cursor = Math.max(cursor, to);
      }
      if (end > cursor + 0.05) runs.push([cursor, end]);

      for (const [from, to] of runs) {
        const seg = to - from;
        const mid = (from + to) / 2;
        if (axis === 'z') {
          add([seg, faceH, proj], [mid, y, center], faceMat);
          add([seg, 0.01, proj + 0.012], [mid, y + faceH / 2 - 0.004, center + sign * 0.006], lipMat);
          add([seg, 0.016, 0.018], [mid, y - faceH / 2 + 0.006, lip], lipMat);
          add([seg, 0.03, 0.004], [mid, y - faceH / 2 - 0.012, shade], shadeMat);
        } else {
          add([proj, faceH, seg], [center, y, mid], faceMat);
          add([proj + 0.012, 0.01, seg], [center + sign * 0.006, y + faceH / 2 - 0.004, 0], lipMat);
          add([0.018, 0.016, seg], [lip, y - faceH / 2 + 0.006, mid], lipMat);
          add([0.004, 0.03, seg], [shade, y - faceH / 2 - 0.012, mid], shadeMat);
        }
      }
    };

    place(w - inset * 2, 'z', 1, d / 2, []);
    place(w - inset * 2, 'z', -1, -d / 2, []);
    place(d - face * 2, 'x', -1, -w / 2, []);
    place(d - face * 2, 'x', 1, w / 2, []);
  }

  /** Timber left beside a concrete facade. Upper bays and full-timber panels have none. */
  private woodSpanBeside(
    panelWidth: number,
    facadeSpan: { from: number; to: number } | null,
    upper: boolean
  ) {
    if (!facadeSpan || upper) return null;
    const half = panelWidth / 2;
    if (facadeSpan.from > -half + 0.08) return { from: -half, to: facadeSpan.from };
    if (facadeSpan.to < half - 0.08) return { from: facadeSpan.to, to: half };
    return null;
  }

  /**
   * A window marked to fit the wall is moved and resized into the bay.
   * One that still sticks out is offered a fit button instead of being changed in place.
   */
  private resolveWindowOpening<T extends { winW: number; winH: number; winY: number; x?: number; sill?: number; head?: number; casingSide?: number }>(
    opening: T,
    slot: WallSlot | undefined,
    panelWidth: number,
    panelHeight: number,
    cornerSide: CornerSide | undefined,
    facadeSpan: { from: number; to: number } | null,
    upper: boolean,
    slope: number,
    recordOffer: boolean
  ): T {
    if (slot?.type !== 'window') return opening;
    const seated = containWindowInPanel(
      opening,
      panelWidth,
      panelHeight,
      cornerSide ?? null,
      this.woodSpanBeside(panelWidth, facadeSpan, upper),
      slope
    );
    if (recordOffer && !slot.fitToWall && windowOpeningChanged(opening, seated)) {
      this.windowFitOfferIds.push(slot.id);
    }
    // Always draw the seated opening. Showing the raw size while cladding/casing
    // clip to the bay produces half-frames and eave notches under a sloped roof.
    return seated;
  }

  publishWindowFitOffers() {
    this.onWindowFitOffers?.(this.windowFitOfferIds);
  }

  private pulpetOrientation(): PulpetOrientation {
    return acceptPulpetOrientation(
      this.currentConfig.pulpetOrientation,
      this.currentConfig.roofFallAxis === 'width' ? 'east' : 'south'
    );
  }

  /**
   * +1 when the high wall is on the positive axis (+Z south or +X east);
   * -1 when the high wall is on the negative axis (-Z north or -X west).
   */
  private pulpetFallSign(): 1 | -1 {
    if (this.currentConfig.roofType !== 'pulpettak') return 1;
    const dir = this.pulpetOrientation();
    return dir === 'north' || dir === 'west' ? -1 : 1;
  }

  private pulpetPitchRad() {
    const deg = this.currentConfig.pulpetPitchDeg;
    if (typeof deg === 'number' && Number.isFinite(deg)) {
      return (deg * Math.PI) / 180;
    }
    return this.roofFallsAlongWidth() ? STUGAN_PULPET_PITCH_RAD : PULPET_PITCH_RAD;
  }

  private roofFallsAlongWidth() {
    if (this.currentConfig.roofType !== 'pulpettak') return false;
    if (this.currentConfig.pulpetOrientation) {
      return isWidthFallPulpet(this.currentConfig.pulpetOrientation);
    }
    return this.currentConfig.roofFallAxis === 'width';
  }

  private roofEdgeOverhangs(w: number, d: number) {
    const custom = this.currentConfig.roofOverhangs;
    if (custom) return custom;
    const o = this.currentConfig.flushRoof ? 0.02 : 0.4;
    return { front: o, back: o, left: o, right: o };
  }

  /** Rise of the roof along a side wall, in metres of height per metre of local panel X. */
  private alongWallSlope(wallSide: 'front' | 'back' | 'left' | 'right') {
    if (this.interiorCut()) return 0;
    const roof = this.currentConfig.roofType;
    if (roof !== 'pulpettak' && roof !== 'flackt') return 0;
    const degrees =
      roof === 'pulpettak'
        ? (this.currentConfig.pulpetPitchDeg ?? (this.roofFallsAlongWidth() ? STUGAN_V4_ROOF_PITCH_DEG : PULPET_PITCH_DEG))
        : 2;
    const tan = Math.tan((degrees * Math.PI) / 180);
    const fallSign = roof === 'pulpettak' ? this.pulpetFallSign() : 1;
    if (this.roofFallsAlongWidth()) {
      // High at east (+X when fallSign > 0) or west (−X when fallSign < 0).
      if (wallSide === 'front') return fallSign * tan;
      if (wallSide === 'back') return -fallSign * tan;
      return 0;
    }
    if (wallSide !== 'left' && wallSide !== 'right') return 0;
    return (wallSide === 'left' ? 1 : -1) * fallSign * tan;
  }

  private buildWallBand(
    band: { slotId: string; height: number; base: number; upper: boolean; reachesRoof: boolean },
    px: number,
    pz: number,
    rotY: number,
    panelWidth: number,
    claddingThick: number,
    wallThick: number,
    wallSide: 'front' | 'back' | 'left' | 'right',
    index: number,
    panelCount: number,
    slope: number,
    exteriorMat: THREE.Material,
    casingMat: THREE.Material,
    concreteWallMat?: THREE.Material
  ) {
    const slot = this.currentConfig.wallSlots[band.slotId];
    const slotType = slot?.type ?? 'empty';
    const panelGroup = new THREE.Group();
    panelGroup.position.set(px, band.base + band.height / 2, pz);
    panelGroup.rotation.y = rotY;
    panelGroup.userData = { slotId: band.slotId, wall: wallSide, index };

    const rhythmPanes = this.windowRhythmOpeningsForPanel(
      wallSide,
      index,
      panelWidth,
      band.height,
      band.base,
      panelCount,
      band.upper
    );
    const rhythmHostId = rhythmPanes[0]?.hostId;
    const rhythmItemId = rhythmPanes[0]?.itemId;
    const wide = band.upper || rhythmPanes.length
      ? null
      : this.wideOpeningForPanel(wallSide, index, panelWidth, band.height, band.base);
    const lowerCount = this.panelCountForWall(
      wallSide,
      this.currentConfig.widthMm / 1000,
      this.currentConfig.depthMm / 1000,
      false
    );
    const lowerBay = panelCount === lowerCount
      ? this.currentConfig.wallSlots[`${wallSide}-${index}`]
      : undefined;
    const aboveDoor = Boolean(
      band.upper
      && (slot?.itemId === 'standard-single' || slot?.itemId === OVERLIGHT)
      && lowerBay?.type === 'door'
      && lowerBay.itemId !== 'SKJUTDORR'
      && lowerBay.itemId !== 'SKJUTDORR3'
    );
    const cornerSide = this.cornerSideForPanel(
      wallSide,
      index,
      panelCount
    );
    const facadeTop = this.concreteFacade(wallSide)
      ? (this.currentConfig.concreteHeightMm ?? 2500) / 1000
      : null;
    const facadeSpan = facadeTop == null ? null : this.concreteSpanLocal(wallSide, px, pz, panelWidth);
    const isConcreteLower = Boolean(facadeTop && facadeSpan && !band.upper);

    type Opening = { winW: number; winH: number; winY: number; x?: number; sill?: number; head?: number; casingSide?: number };
    const rhythmEntries = rhythmPanes.map((pane) => {
      const cleared = band.reachesRoof
        ? openingClearOfRoof(pane.opening, band.height, slope, { pinSill: false, minHeight: 0.28 })
        : pane.opening;
      // Seat to bay + roof so cladding holes and casing share the same rectangle.
      const seated = containWindowInPanel(
        cleared,
        panelWidth,
        band.height,
        cornerSide,
        this.woodSpanBeside(panelWidth, facadeSpan, band.upper),
        slope
      );
      return { pane, opening: seated as Opening };
    });
    const claddingOpenings: Opening[] = rhythmEntries.map((entry) => entry.opening);
    const fitted: Opening | null = claddingOpenings[0]
      ?? wide
      ?? ((slotType === 'window' || slotType === 'door')
        ? this.fittedOpening(slotType, slot?.itemId, band.upper, panelWidth, band.height, band.base, aboveDoor, cornerSide, facadeSpan)
        : null);
    const preferred = fitted && band.reachesRoof && !rhythmPanes.length
      ? openingClearOfRoof(fitted, band.height, slope, {
          pinSill: Boolean(wide) || slotType === 'door',
          minHeight: wide || slotType === 'door' ? 0.9 : 0.28
        })
      : fitted;
    const opening = preferred && !rhythmPanes.length
      ? this.resolveWindowOpening(preferred, slot, panelWidth, band.height, cornerSide, facadeSpan, band.upper, slope, true)
      : preferred;
    if (!rhythmPanes.length && opening) claddingOpenings.push(opening);
    const selectId = rhythmHostId ?? band.slotId;
    const userData = {
      slotId: selectId,
      wall: wallSide,
      index,
      panelGroup,
      paintTarget: 'facade' as const
    };

    const sloped = band.reachesRoof && Math.abs(slope) > 0.0001;

    if (sloped) {
      this.addSlopedCladding(panelGroup, panelWidth, band.height, slope, claddingThick, exteriorMat, userData, claddingOpenings, facadeTop);
    } else if (claddingOpenings.length) {
      this.addCladdingAroundOpenings(panelGroup, panelWidth, band.height, claddingThick, exteriorMat, claddingOpenings, userData, facadeTop, facadeSpan);
    } else {
      this.addSolidCladding(panelGroup, panelWidth, band.height, claddingThick, exteriorMat, userData, facadeTop, facadeSpan);
    }

    // Rhythm: only the panel that owns each pane centre draws casing/glass.
    // Seam-crossing panes keep full winW here so casing can span into the neighbour hole.
    const rhythmFeatures = rhythmEntries.filter((entry) => entry.pane.drawFeature);
    if (rhythmFeatures.length) {
      for (const entry of rhythmFeatures) {
        const feat = entry.opening;
        const casingSpan = Math.max(
          panelWidth,
          Math.abs(feat.x ?? 0) * 2 + feat.winW + 0.28
        );
        this.addOpeningCasing(
          panelGroup,
          feat,
          'window',
          casingMat,
          null,
          casingSpan,
          null,
          slope,
          band.height
        );
        this.addWindowFeature(panelGroup, feat, rhythmItemId ?? entry.pane.itemId, userData);
      }
    } else {
      const ownsOpening = wide ? wide.drawDoor : (slotType === 'door' || slotType === 'window');
      if (ownsOpening && opening) {
        const casingSpan = wide?.drawDoor
          ? Math.max(panelWidth, Math.abs(opening.x ?? 0) * 2 + opening.winW + 0.28)
          : panelWidth;
        this.addOpeningCasing(
          panelGroup,
          opening,
          wide || slotType === 'door' ? 'door' : 'window',
          casingMat,
          cornerSide,
          casingSpan,
          wide?.drawDoor ? null : facadeSpan,
          slope,
          band.height
        );
      }
      if (ownsOpening && opening && (wide || slotType === 'door')) {
        this.addDoorFeature(panelGroup, opening, slot?.itemId, userData);
      } else if (ownsOpening && opening && slotType === 'window') {
        this.addWindowFeature(panelGroup, opening, slot?.itemId, userData);
      } else if (slotType === 'gate') {
        this.addGateFeature(panelGroup, panelWidth, band.height, wallThick, slot?.itemId, userData);
      }
    }

    if (!isConcreteLower) {
      this.buildDrywallBand(
        band,
        px,
        pz,
        rotY,
        panelWidth,
        slope,
        claddingOpenings,
        Boolean(wide?.drawDoor || slotType === 'door') && !rhythmPanes.length,
        slotType === 'gate'
      );
    }

    this.wallsGroup.add(panelGroup);
    if (band.slotId === this.currentConfig.selectedSlotId) {
      this.updateHighlightBox(panelGroup);
    }
  }

  private addOpeningFrame(
    alongPos: number,
    fixed: number,
    opening: { winW: number; sill: number; head: number },
    studThick: number,
    studDepth: number,
    mat: THREE.Material,
    along: 'x' | 'z' = 'x'
  ) {
    const place = (
      sizeAlong: number,
      height: number,
      at: number,
      y: number,
      nameSv: string,
      nameEn: string,
      dimension: string
    ) => {
      const mesh = new THREE.Mesh(
        along === 'x'
          ? new THREE.BoxGeometry(sizeAlong, height, studDepth)
          : new THREE.BoxGeometry(studDepth, height, sizeAlong),
        mat
      );
      mesh.position.set(along === 'x' ? at : fixed, y, along === 'z' ? at : fixed);
      mesh.castShadow = true;
      mesh.userData.framingStep = 4;
      mesh.userData.framingNameSv = nameSv;
      mesh.userData.framingNameEn = nameEn;
      mesh.userData.dimension = dimension;
      this.framingGroup.add(mesh);
    };
    const bottom = opening.sill < 0.4 ? opening.sill + studThick : opening.sill;
    const trimmerH = opening.head - bottom;
    if (trimmerH > 0.05) {
      for (const side of [-1, 1]) {
        place(
          studThick,
          trimmerH,
          alongPos + side * (opening.winW / 2 + studThick / 2),
          bottom + trimmerH / 2,
          'Avväxlingsstolpe vid öppning',
          'Opening Jack Stud / Trimmer',
          '45×145 mm C24'
        );
      }
    }
    if (opening.sill > 0.4) {
      place(
        opening.winW + studThick * 2,
        studThick,
        alongPos,
        opening.sill - studThick / 2,
        'Bröstningsregel (fönster)',
        'Window Sill Plate / Cripple',
        '45×145 mm C24'
      );
    }
    place(
      opening.winW + studThick * 2,
      studThick * 2,
      alongPos,
      opening.head + studThick,
      'Överstycke / bärbalk (öppning)',
      'Opening Header / Lintel',
      '45×145 mm C24 dubbelregel'
    );
  }

  // --- Proper Architectural Timber Framing (Regelstomme 45x145 mm) ---
  private buildTimberFraming(w: number, d: number, h: number, wallThick: number, framingMat: THREE.Material) {
    const studThick = 0.045; // 45 mm
    const studDepth = this.exteriorStudDepthM();
    const baseElevation = 0.25; // on top of slab foundation
    const isPulpettak = this.currentConfig.roofType === 'pulpettak';
    const isFlackt = this.currentConfig.roofType === 'flackt';
    const widthFall = this.roofFallsAlongWidth();
    const fallSign = this.pulpetFallSign();
    const pitchRad = this.pulpetPitchRad();
    const flacktDrop = isFlackt ? (d / 2) * Math.tan((2 * Math.PI) / 180) : 0;
    const highH = isFlackt ? h + flacktDrop : h;
    const lowH = isPulpettak
      ? Math.max(h - Math.tan(pitchRad) * (widthFall ? w : d), 2.4)
      : (isFlackt ? h - flacktDrop : h);
    const frontH = widthFall ? (highH + lowH) / 2 : (isPulpettak && fallSign < 0 ? lowH : highH);
    const rearH = widthFall ? (highH + lowH) / 2 : (isPulpettak && fallSign < 0 ? highH : lowH);
    const westH = widthFall ? (fallSign > 0 ? lowH : highH) : (highH + lowH) / 2;
    const eastH = widthFall ? (fallSign > 0 ? highH : lowH) : (highH + lowH) / 2;
    const plateHAt = (x: number, z: number) => {
      if (!isPulpettak && !isFlackt) return h;
      if (widthFall) {
        const t = Math.min(1, Math.max(0, (x + w / 2) / w));
        return westH + t * (eastH - westH);
      }
      const progress = Math.min(1, Math.max(0, (d / 2 - z) / d));
      return frontH - progress * (frontH - rearH);
    };

    const isConcrete = Boolean(this.currentConfig.concreteBase && !this.concreteFoundationOnly());
    const concreteH = isConcrete ? this.concreteCrownM() : baseElevation;

    const framingFrontZ = d / 2 - 0.025 - studDepth / 2;
    const framingBackZ = -d / 2 + 0.025 + studDepth / 2;
    const framingLeftX = -w / 2 + 0.025 + studDepth / 2;
    const framingRightX = w / 2 - 0.025 - studDepth / 2;

    // 1. Bottom Sill Plates (Syll 45x145 mm)
    // For concrete house additions, sills follow existing concrete walls (2.5m) and ground slab extension
    const shell = this.timberShell();
    const cd = (this.currentConfig.concreteDepthMm ?? 5200) / 1000;
    const cw = (this.currentConfig.concreteWidthMm ?? 5200) / 1000;
    const concreteFrontZ = cd - d / 2; // front edge of concrete walls in houseGroup local coords
    const hasExtension = isConcrete && (d - cd > 0.05);

    if (isConcrete) {
      // --- CONCRETE WALL CROWN SILLS (Elevation: 2.5m atop solid 50cm concrete walls) ---
      // Back sill resting on back concrete wall
      const backSyll = new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, studThick, studDepth), framingMat);
      backSyll.position.set(0, concreteH + studThick / 2, framingBackZ);
      backSyll.castShadow = true;
      backSyll.userData.framingStep = 1;
      backSyll.userData.framingNameSv = 'Syll på murkrön (bakvägg)';
      backSyll.userData.framingNameEn = 'Crown Sill Plate (Rear)';
      backSyll.userData.dimension = '45×145 mm C24 · EPDM-tätning';
      this.framingGroup.add(backSyll);

      // Left sill strictly on concrete left wall (from back wall to concreteFrontZ)
      const concreteWallSpanZ = Math.max(0.1, concreteFrontZ - (framingBackZ + studDepth / 2));
      const concreteSideSillZ = (framingBackZ + studDepth / 2) + concreteWallSpanZ / 2;
      const leftSyll = new THREE.Mesh(new THREE.BoxGeometry(studDepth, studThick, concreteWallSpanZ), framingMat);
      leftSyll.position.set(framingLeftX, concreteH + studThick / 2, concreteSideSillZ);
      leftSyll.castShadow = true;
      leftSyll.userData.framingStep = 1;
      leftSyll.userData.framingNameSv = 'Syll på murkrön (vänstervägg)';
      leftSyll.userData.framingNameEn = 'Crown Sill Plate (Left)';
      leftSyll.userData.dimension = '45×145 mm C24 · EPDM-tätning';
      this.framingGroup.add(leftSyll);

      // Right sill on concrete right wall
      if (this.concreteFacade('right')) {
        const rightSyll = new THREE.Mesh(new THREE.BoxGeometry(studDepth, studThick, concreteWallSpanZ), framingMat);
        rightSyll.position.set(framingRightX, concreteH + studThick / 2, concreteSideSillZ);
        rightSyll.castShadow = true;
        rightSyll.userData.framingStep = 1;
        rightSyll.userData.framingNameSv = 'Syll på murkrön (högervägg)';
        rightSyll.userData.framingNameEn = 'Crown Sill Plate (Right)';
        rightSyll.userData.dimension = '45×145 mm C24 · EPDM-tätning';
        this.framingGroup.add(rightSyll);
      }

      // --- VERTICAL SILL PLATES ON CONCRETE WALL ENDS (Elevation: concreteH down to baseElevation) ---
      // Follows vertically on the concrete walls ends down to the foundation slab (NO horizontal sill across the open air!)
      const wallEndH = (concreteH + studThick) - baseElevation;
      const wallEndY = baseElevation + wallEndH / 2;
      const wallEndZ = concreteFrontZ + studThick / 2;

      const leftWallEndSyll = new THREE.Mesh(new THREE.BoxGeometry(studDepth, wallEndH, studThick), framingMat);
      leftWallEndSyll.position.set(framingLeftX, wallEndY, wallEndZ);
      leftWallEndSyll.castShadow = true;
      leftWallEndSyll.userData.framingStep = 1;
      leftWallEndSyll.userData.framingNameSv = 'Vertikal syll på murände (vänster)';
      leftWallEndSyll.userData.framingNameEn = 'Vertical Wall-End Sill Plate (Left)';
      leftWallEndSyll.userData.dimension = '45×145 mm C24 · Svällbandstätning';
      this.framingGroup.add(leftWallEndSyll);

      if (this.concreteFacade('right')) {
        const rightWallEndSyll = new THREE.Mesh(new THREE.BoxGeometry(studDepth, wallEndH, studThick), framingMat);
        rightWallEndSyll.position.set(framingRightX, wallEndY, wallEndZ);
        rightWallEndSyll.castShadow = true;
        rightWallEndSyll.userData.framingStep = 1;
        rightWallEndSyll.userData.framingNameSv = 'Vertikal syll på murände (höger)';
        rightWallEndSyll.userData.framingNameEn = 'Vertical Wall-End Sill Plate (Right)';
        rightWallEndSyll.userData.dimension = '45×145 mm C24 · Svällbandstätning';
        this.framingGroup.add(rightWallEndSyll);
      }

      // --- GROUND SLAB SILLS FOR EXTENSION (at baseElevation on ground) ---
      if (hasExtension) {
        // Front sill on ground slab
        const frontSyll = new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, studThick, studDepth), framingMat);
        frontSyll.position.set(0, baseElevation + studThick / 2, framingFrontZ);
        frontSyll.castShadow = true;
        frontSyll.userData.framingStep = 1;
        frontSyll.userData.framingNameSv = 'Syll på tillbyggnadsplatta (framvägg)';
        frontSyll.userData.framingNameEn = 'Extension Slab Sill Plate (Front)';
        frontSyll.userData.dimension = '45×145 mm C24 · Syllisolering';
        this.framingGroup.add(frontSyll);

        // Left extension sill on ground slab (from concreteFrontZ + studThick to front sill)
        const extSpanZ = Math.max(0.05, (framingFrontZ - studDepth / 2) - (concreteFrontZ + studThick));
        const extSideSillZ = (concreteFrontZ + studThick) + extSpanZ / 2;

        const leftExtSyll = new THREE.Mesh(new THREE.BoxGeometry(studDepth, studThick, extSpanZ), framingMat);
        leftExtSyll.position.set(framingLeftX, baseElevation + studThick / 2, extSideSillZ);
        leftExtSyll.castShadow = true;
        leftExtSyll.userData.framingStep = 1;
        leftExtSyll.userData.framingNameSv = 'Syll på tillbyggnadsplatta (vänster)';
        leftExtSyll.userData.framingNameEn = 'Extension Slab Sill Plate (Left)';
        leftExtSyll.userData.dimension = '45×145 mm C24 · Syllisolering';
        this.framingGroup.add(leftExtSyll);

        const rightExtSyll = new THREE.Mesh(new THREE.BoxGeometry(studDepth, studThick, extSpanZ), framingMat);
        rightExtSyll.position.set(framingRightX, baseElevation + studThick / 2, extSideSillZ);
        rightExtSyll.castShadow = true;
        rightExtSyll.userData.framingStep = 1;
        rightExtSyll.userData.framingNameSv = 'Syll på tillbyggnadsplatta (höger)';
        rightExtSyll.userData.framingNameEn = 'Extension Slab Sill Plate (Right)';
        rightExtSyll.userData.dimension = '45×145 mm C24 · Syllisolering';
        this.framingGroup.add(rightExtSyll);
      } else {
        const frontSyll = new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, studThick, studDepth), framingMat);
        frontSyll.position.set(0, baseElevation + studThick / 2, concreteFrontZ + studThick + studDepth / 2);
        frontSyll.castShadow = true;
        frontSyll.userData.framingStep = 1;
        frontSyll.userData.framingNameSv = 'Syll på betongplatta';
        frontSyll.userData.framingNameEn = 'Concrete Slab Sill Plate';
        frontSyll.userData.dimension = '45×145 mm C24 · Syllisolering';
        this.framingGroup.add(frontSyll);
      }

      // --- CROWN FASTENERS (Kemankare M12 gängstång cc 800 mm) ---
      // Steel square washers (45x45 mm) and M12 hex nuts spaced cc 800 mm along sills
      const fastenerMat = new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.25,
        metalness: 0.88
      });
      const washerGeo = new THREE.BoxGeometry(0.045, 0.005, 0.045);
      const nutGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.012, 6);

      const addCrownFastener = (x: number, y: number, z: number) => {
        const washer = new THREE.Mesh(washerGeo, fastenerMat);
        washer.position.set(x, y + 0.0025, z);
        washer.castShadow = true;
        washer.userData.framingStep = 1;
        washer.userData.ownMaterial = fastenerMat;
        washer.userData.isFastener = true;
        washer.userData.framingNameSv = 'Fyrkantsbricka för kemankare';
        washer.userData.framingNameEn = 'Square Washer for Chemical Anchor';
        washer.userData.dimension = '45×45×4 mm DIN 440 FZV';
        this.framingGroup.add(washer);

        const nut = new THREE.Mesh(nutGeo, fastenerMat);
        nut.position.set(x, y + 0.005 + 0.006, z);
        nut.castShadow = true;
        nut.userData.framingStep = 1;
        nut.userData.ownMaterial = fastenerMat;
        nut.userData.isFastener = true;
        nut.userData.framingNameSv = 'Kemankare M12 & sexkantsmutter';
        nut.userData.framingNameEn = 'M12 Chemical Anchor & Hex Nut';
        nut.userData.dimension = 'M12 syrafast/FZV cc 800 mm';
        this.framingGroup.add(nut);
      };

      // Fasteners along back crown sill (cc 800 mm)
      const backFastenerSpan = (framingRightX - 0.15) - (framingLeftX + 0.15);
      const backFastenerCount = Math.max(2, Math.round(backFastenerSpan / 0.8));
      const backFastenerSpacing = backFastenerSpan / backFastenerCount;
      for (let i = 0; i <= backFastenerCount; i++) {
        const bx = (framingLeftX + 0.15) + i * backFastenerSpacing;
        addCrownFastener(bx, concreteH + studThick, framingBackZ);
      }

      // Fasteners along left crown sill (cc 800 mm)
      const leftFastenerSpan = (concreteFrontZ - 0.15) - (framingBackZ + 0.15);
      const leftFastenerCount = Math.max(2, Math.round(leftFastenerSpan / 0.8));
      const leftFastenerSpacing = leftFastenerSpan / leftFastenerCount;
      for (let i = 0; i <= leftFastenerCount; i++) {
        const bz = (framingBackZ + 0.15) + i * leftFastenerSpacing;
        addCrownFastener(framingLeftX, concreteH + studThick, bz);
      }

      // Fasteners along right crown sill (cc 800 mm)
      if (this.concreteFacade('right')) {
        for (let i = 0; i <= leftFastenerCount; i++) {
          const bz = (framingBackZ + 0.15) + i * leftFastenerSpacing;
          addCrownFastener(framingRightX, concreteH + studThick, bz);
        }
      }

      // Fasteners along vertical concrete wall ends (screws facing forward at cc 600 mm)
      const vertSpan = (concreteH - 0.15) - (baseElevation + 0.25);
      const vertCount = Math.max(2, Math.round(vertSpan / 0.6));
      const vertSpacing = vertSpan / vertCount;
      for (let i = 0; i <= vertCount; i++) {
        const vy = (baseElevation + 0.25) + i * vertSpacing;
        const addVertFastener = (vx: number) => {
          const vWasher = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.004), fastenerMat);
          vWasher.position.set(vx, vy, concreteFrontZ + studThick + 0.002);
          vWasher.castShadow = true;
          vWasher.userData.framingStep = 1;
          vWasher.userData.ownMaterial = fastenerMat;
          vWasher.userData.isFastener = true;
          vWasher.userData.framingNameSv = 'Bricka för murändesinfästning';
          vWasher.userData.framingNameEn = 'Washer for Wall-End Fastener';
          vWasher.userData.dimension = '40×40 mm FZV';
          this.framingGroup.add(vWasher);

          const vScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 6), fastenerMat);
          vScrew.position.set(vx, vy, concreteFrontZ + studThick + 0.009);
          vScrew.rotation.x = Math.PI / 2;
          vScrew.castShadow = true;
          vScrew.userData.framingStep = 1;
          vScrew.userData.ownMaterial = fastenerMat;
          vScrew.userData.isFastener = true;
          vScrew.userData.framingNameSv = 'Murändesinfästning / betongskruv';
          vScrew.userData.framingNameEn = 'Wall-End Fastener / Concrete Screw';
          vScrew.userData.dimension = 'cc 600 mm i betonggavel';
          this.framingGroup.add(vScrew);
        };
        addVertFastener(framingLeftX);
        if (this.concreteFacade('right')) addVertFastener(framingRightX);
      }

      // Fasteners along ground extension sills (cc 800 mm)
      if (hasExtension) {
        const extFastenerSpan = (framingFrontZ - 0.15) - (concreteFrontZ + studThick + 0.15);
        if (extFastenerSpan > 0.3) {
          const extCount = Math.max(1, Math.round(extFastenerSpan / 0.8));
          const extSpacing = extFastenerSpan / extCount;
          for (let i = 0; i <= extCount; i++) {
            const ez = (concreteFrontZ + studThick + 0.15) + i * extSpacing;
            addCrownFastener(framingLeftX, baseElevation + studThick, ez);
            addCrownFastener(framingRightX, baseElevation + studThick, ez);
          }
        }
        for (let i = 0; i <= backFastenerCount; i++) {
          const fx = (framingLeftX + 0.15) + i * backFastenerSpacing;
          addCrownFastener(fx, baseElevation + studThick, framingFrontZ);
        }
      }
    } else {
      // Standard house (all sills on ground foundation)
      const frontSyllGeo = new THREE.BoxGeometry(w - 0.05, studThick, studDepth);
      const frontSyll = new THREE.Mesh(frontSyllGeo, framingMat);
      frontSyll.position.set(0, baseElevation + studThick / 2, framingFrontZ);
      frontSyll.castShadow = true;
      frontSyll.userData.framingStep = 1;
      frontSyll.userData.framingNameSv = 'Undersyll (framvägg)';
      frontSyll.userData.framingNameEn = 'Bottom Sill Plate (Front)';
      frontSyll.userData.dimension = '45×145 mm C24 · Syllisolering';
      this.framingGroup.add(frontSyll);

      const backSyll = new THREE.Mesh(frontSyllGeo, framingMat);
      backSyll.position.set(0, baseElevation + studThick / 2, framingBackZ);
      backSyll.castShadow = true;
      backSyll.userData.framingStep = 1;
      backSyll.userData.framingNameSv = 'Undersyll (bakvägg)';
      backSyll.userData.framingNameEn = 'Bottom Sill Plate (Rear)';
      backSyll.userData.dimension = '45×145 mm C24 · Syllisolering';
      this.framingGroup.add(backSyll);

      const sideSyllGeo = new THREE.BoxGeometry(studDepth, studThick, d - 0.05 - studDepth * 2);
      const leftSyll = new THREE.Mesh(sideSyllGeo, framingMat);
      leftSyll.position.set(framingLeftX, baseElevation + studThick / 2, 0);
      leftSyll.castShadow = true;
      leftSyll.userData.framingStep = 1;
      leftSyll.userData.framingNameSv = 'Undersyll (vänstervägg)';
      leftSyll.userData.framingNameEn = 'Bottom Sill Plate (Left)';
      leftSyll.userData.dimension = '45×145 mm C24 · Syllisolering';
      this.framingGroup.add(leftSyll);

      const rightSyll = new THREE.Mesh(sideSyllGeo, framingMat);
      rightSyll.position.set(framingRightX, baseElevation + studThick / 2, 0);
      rightSyll.castShadow = true;
      rightSyll.userData.framingStep = 1;
      rightSyll.userData.framingNameSv = 'Undersyll (högervägg)';
      rightSyll.userData.framingNameEn = 'Bottom Sill Plate (Right)';
      rightSyll.userData.dimension = '45×145 mm C24 · Syllisolering';
      this.framingGroup.add(rightSyll);
    }

    // 2. Top Header Plates (Hammarband / Toppsyll 45x145 mm)
    if (widthFall) {
      // Sloping front and back headers connecting west to east
      const fbSpan = w - 0.05;
      const fbSlopeLen = Math.hypot(fbSpan, eastH - westH);
      const fbSlopeAngle = Math.atan2(eastH - westH, fbSpan);
      const frontHeaderGeo = new THREE.BoxGeometry(fbSlopeLen, studThick, studDepth);

      const frontHeader = new THREE.Mesh(frontHeaderGeo, framingMat);
      frontHeader.position.set(0, (westH + eastH) / 2 - studThick / 2, framingFrontZ);
      frontHeader.rotation.z = fbSlopeAngle;
      frontHeader.castShadow = true;
      frontHeader.userData.framingStep = 5;
      frontHeader.userData.framingNameSv = 'Lutande hammarband (framvägg)';
      frontHeader.userData.framingNameEn = 'Sloping Top Header (Front)';
      frontHeader.userData.dimension = '45×145 mm C24';
      this.framingGroup.add(frontHeader);

      const backHeader = new THREE.Mesh(frontHeaderGeo, framingMat);
      backHeader.position.set(0, (westH + eastH) / 2 - studThick / 2, framingBackZ);
      backHeader.rotation.z = fbSlopeAngle;
      backHeader.castShadow = true;
      backHeader.userData.framingStep = 5;
      backHeader.userData.framingNameSv = 'Lutande hammarband (bakvägg)';
      backHeader.userData.framingNameEn = 'Sloping Top Header (Rear)';
      backHeader.userData.dimension = '45×145 mm C24';
      this.framingGroup.add(backHeader);

      const sideHeaderGeo = new THREE.BoxGeometry(studDepth, studThick, d - 0.05 - studDepth * 2);
      const leftHeader = new THREE.Mesh(sideHeaderGeo, framingMat);
      leftHeader.position.set(framingLeftX, westH - studThick / 2, 0);
      leftHeader.castShadow = true;
      leftHeader.userData.framingStep = 5;
      leftHeader.userData.framingNameSv = 'Hammarband (vänstervägg)';
      leftHeader.userData.framingNameEn = 'Top Header Plate (Left)';
      leftHeader.userData.dimension = '45×145 mm C24';
      this.framingGroup.add(leftHeader);

      const rightHeader = new THREE.Mesh(sideHeaderGeo, framingMat);
      rightHeader.position.set(framingRightX, eastH - studThick / 2, 0);
      rightHeader.castShadow = true;
      rightHeader.userData.framingStep = 5;
      rightHeader.userData.framingNameSv = 'Hammarband (högervägg)';
      rightHeader.userData.framingNameEn = 'Top Header Plate (Right)';
      rightHeader.userData.dimension = '45×145 mm C24';
      this.framingGroup.add(rightHeader);
    } else {
      // Front header
      const frontHeaderGeo = new THREE.BoxGeometry(w - 0.05, studThick, studDepth);
      const frontHeader = new THREE.Mesh(frontHeaderGeo, framingMat);
      frontHeader.position.set(0, frontH - studThick / 2, framingFrontZ);
      frontHeader.castShadow = true;
      frontHeader.userData.framingStep = 5;
      frontHeader.userData.framingNameSv = 'Hammarband (framvägg)';
      frontHeader.userData.framingNameEn = 'Top Header Plate (Front)';
      frontHeader.userData.dimension = '45×145 mm C24';
      this.framingGroup.add(frontHeader);

      // Back header (at rear slope height)
      const backHeader = new THREE.Mesh(frontHeaderGeo, framingMat);
      backHeader.position.set(0, rearH - studThick / 2, framingBackZ);
      backHeader.castShadow = true;
      backHeader.userData.framingStep = 5;
      backHeader.userData.framingNameSv = 'Hammarband (bakvägg)';
      backHeader.userData.framingNameEn = 'Top Header Plate (Rear)';
      backHeader.userData.dimension = '45×145 mm C24';
      this.framingGroup.add(backHeader);

      // Sloping side headers on left and right connecting front to rear
      const slopeLen = Math.sqrt(Math.pow(d - 0.05 - studDepth * 2, 2) + Math.pow(frontH - rearH, 2));
      const slopeAngle = Math.atan2(frontH - rearH, d - 0.05 - studDepth * 2);
      const sideHeaderGeo = new THREE.BoxGeometry(studDepth, studThick, slopeLen);

      const leftHeader = new THREE.Mesh(sideHeaderGeo, framingMat);
      leftHeader.position.set(framingLeftX, (frontH + rearH) / 2 - studThick / 2, 0);
      leftHeader.rotation.x = -slopeAngle;
      leftHeader.castShadow = true;
      leftHeader.userData.framingStep = 5;
      leftHeader.userData.framingNameSv = 'Lutande hammarband (vänster)';
      leftHeader.userData.framingNameEn = 'Sloping Top Header (Left)';
      leftHeader.userData.dimension = '45×145 mm C24';
      this.framingGroup.add(leftHeader);

      const rightHeader = new THREE.Mesh(sideHeaderGeo, framingMat);
      rightHeader.position.set(framingRightX, (frontH + rearH) / 2 - studThick / 2, 0);
      rightHeader.rotation.x = -slopeAngle;
      rightHeader.castShadow = true;
      rightHeader.userData.framingStep = 5;
      rightHeader.userData.framingNameSv = 'Lutande hammarband (höger)';
      rightHeader.userData.framingNameEn = 'Sloping Top Header (Right)';
      rightHeader.userData.dimension = '45×145 mm C24';
      this.framingGroup.add(rightHeader);
    }

    // 3. Vertical Wall Studs (Väggreglar cc 600 mm)
    // Corner Studs (dubbla hörnreglar)
    const cornerPositions = [
      { x: framingLeftX, z: framingFrontZ, height: plateHAt(framingLeftX, framingFrontZ), base: baseElevation, isJunction: false },
      { x: framingRightX, z: framingFrontZ, height: plateHAt(framingRightX, framingFrontZ), base: baseElevation, isJunction: false },
      { x: framingLeftX, z: framingBackZ, height: plateHAt(framingLeftX, framingBackZ), base: isConcrete ? concreteH : baseElevation, isJunction: false },
      { x: framingRightX, z: framingBackZ, height: plateHAt(framingRightX, framingBackZ), base: (isConcrete && this.concreteFacade('right')) ? concreteH : baseElevation, isJunction: false }
    ];

    // When concrete addition extends forward, add interface junction posts where timber meets concrete facade
    if (isConcrete && hasExtension) {
      const junctionZ = concreteFrontZ + studThick / 2;
      cornerPositions.push(
        { x: framingLeftX, z: junctionZ, height: plateHAt(framingLeftX, junctionZ), base: concreteH + studThick, isJunction: true },
        { x: framingRightX, z: junctionZ, height: plateHAt(framingRightX, junctionZ), base: concreteH + studThick, isJunction: true }
      );
    }

    cornerPositions.forEach((cp) => {
      const studH = cp.height - cp.base - studThick * 2;
      if (studH > 0.05) {
        const cGeo = new THREE.BoxGeometry(studThick, studH, studDepth);
        const cMesh = new THREE.Mesh(cGeo, framingMat);
        cMesh.position.set(cp.x, cp.base + studThick + studH / 2, cp.z);
        cMesh.castShadow = true;
        cMesh.userData.framingStep = 2;
        cMesh.userData.framingNameSv = cp.isJunction ? 'Anslutningsstolpe vid mur' : 'Dubbel hörnregel';
        cMesh.userData.framingNameEn = cp.isJunction ? 'Concrete Interface Post' : 'Double Corner Post';
        cMesh.userData.dimension = cp.isJunction ? '45×145 mm C24' : '2 st 45×145 mm C24';
        this.framingGroup.add(cMesh);
      }
    });

    // Front Wall Studs with framing around door and window openings
    const frontStudCount = Math.floor((w - 0.1) / 0.6);
    const frontSpacing = (w - 0.1) / frontStudCount;
    const frontStudBase = baseElevation;
    const frontOpenings = this.frontOpenings(w, h, baseElevation);

    if (Math.max(westH, eastH, frontH) - frontStudBase - studThick * 2 > 0.05) {
      for (let s = 1; s < frontStudCount; s++) {
        const sx = -w / 2 + 0.05 + s * frontSpacing;
        const curFrontH = plateHAt(sx, framingFrontZ);
        const frontStudH = curFrontH - frontStudBase - studThick * 2;
        if (frontStudH <= 0.05) continue;
        const blocked = frontOpenings.filter((opening) => Math.abs(sx - opening.x) < opening.winW / 2 - 0.02);
        if (blocked.length > 0) {
          this.fillStudGaps(sx, framingFrontZ, frontStudBase, curFrontH, blocked, studThick, studDepth, framingMat);
          continue;
        }

        const studMesh = new THREE.Mesh(new THREE.BoxGeometry(studThick, frontStudH, studDepth), framingMat);
        studMesh.position.set(sx, frontStudBase + studThick + frontStudH / 2, framingFrontZ);
        studMesh.castShadow = true;
        studMesh.userData.framingStep = 3;
        studMesh.userData.framingNameSv = 'Väggregel cc 600 mm (framvägg)';
        studMesh.userData.framingNameEn = 'Wall Stud cc 600 mm (Front Wall)';
        studMesh.userData.dimension = '45×145 mm C24';
        this.framingGroup.add(studMesh);
      }

      for (const opening of frontOpenings) {
        this.addOpeningFrame(opening.x, framingFrontZ, opening, studThick, studDepth, framingMat);
      }
    }

    // Rear, left, and right studs stop at doors and windows, the same way the front does.
    const allBackOpenings = this.wallOpenings('back', w, d, h, baseElevation);
    const allLeftOpenings = this.wallOpenings('left', w, d, h, baseElevation);
    const allRightOpenings = this.wallOpenings('right', w, d, h, baseElevation);
    const backOpenings = isConcrete
      ? allBackOpenings.filter((o) => o.sill >= concreteH - 0.1)
      : allBackOpenings;
    const leftOpenings = isConcrete
      ? allLeftOpenings.filter((o) => {
          const wz = shell.z + o.x;
          const overConcrete = wz >= -cd / 2 - 0.05 && wz <= cd / 2 + 0.05;
          return !overConcrete || o.sill >= concreteH - 0.1;
        })
      : allLeftOpenings;
    const rightOpenings = isConcrete
      ? allRightOpenings.filter((o) => {
          const wz = shell.z + o.x;
          const overConcrete = this.concreteFacade('right') && wz >= -cd / 2 - 0.05 && wz <= cd / 2 + 0.05;
          return !overConcrete || o.sill >= concreteH - 0.1;
        })
      : allRightOpenings;

    if (Math.max(westH, eastH, rearH) - concreteH - studThick * 2 > 0.05) {
      for (let s = 1; s < frontStudCount; s++) {
        const sx = -w / 2 + 0.05 + s * frontSpacing;
        const curRearH = plateHAt(sx, framingBackZ);
        const rearStudH = curRearH - concreteH - studThick * 2;
        if (rearStudH <= 0.05) continue;
        const blocked = backOpenings.filter((opening) => Math.abs(sx - opening.x) < opening.winW / 2 - 0.02);
        if (blocked.length > 0) {
          this.fillStudGaps(sx, framingBackZ, concreteH, curRearH, blocked, studThick, studDepth, framingMat);
          continue;
        }
        const studMesh = new THREE.Mesh(new THREE.BoxGeometry(studThick, rearStudH, studDepth), framingMat);
        studMesh.position.set(sx, concreteH + studThick + rearStudH / 2, framingBackZ);
        studMesh.castShadow = true;
        studMesh.userData.framingStep = 3;
        studMesh.userData.framingNameSv = 'Väggregel cc 600 mm (bakvägg)';
        studMesh.userData.framingNameEn = 'Wall Stud cc 600 mm (Rear Wall)';
        studMesh.userData.dimension = '45×145 mm C24';
        this.framingGroup.add(studMesh);
      }
      for (const opening of backOpenings) {
        this.addOpeningFrame(opening.x, framingBackZ, opening, studThick, studDepth, framingMat);
      }
    }

    // Left and Right Wall Studs (interpolating height along roof slope)
    const sideStudCount = Math.floor((d - 0.05 - studDepth * 2) / 0.6);
    const sideSpacing = (d - 0.05 - studDepth * 2) / sideStudCount;

    for (let s = 1; s < sideStudCount; s++) {
      const sz = d / 2 - 0.025 - studDepth - s * sideSpacing;
      const curLeftH = plateHAt(framingLeftX, sz);
      const curRightH = plateHAt(framingRightX, sz);
      const wz = shell.z + sz;
      const overConcrete = isConcrete && wz >= -cd / 2 - 0.05 && wz <= cd / 2 + 0.05;

      const leftBase = overConcrete ? concreteH : baseElevation;
      const leftStudH = curLeftH - leftBase - studThick * 2;
      if (leftStudH > 0.05) {
        const leftBlocked = leftOpenings.filter((opening) => Math.abs(sz - opening.x) < opening.winW / 2 - 0.02);
        if (leftBlocked.length > 0) {
          this.fillStudGaps(sz, framingLeftX, leftBase, curLeftH, leftBlocked, studThick, studDepth, framingMat, 'z');
        } else {
          const leftStud = new THREE.Mesh(new THREE.BoxGeometry(studDepth, leftStudH, studThick), framingMat);
          leftStud.position.set(framingLeftX, leftBase + studThick + leftStudH / 2, sz);
          leftStud.castShadow = true;
          leftStud.userData.framingStep = 3;
          leftStud.userData.framingNameSv = 'Väggregel cc 600 mm (vänstervägg)';
          leftStud.userData.framingNameEn = 'Wall Stud cc 600 mm (Left Wall)';
          leftStud.userData.dimension = '45×145 mm C24';
          this.framingGroup.add(leftStud);
        }
      }

      const rightBase = (overConcrete && this.concreteFacade('right')) ? concreteH : baseElevation;
      const rightStudH = curRightH - rightBase - studThick * 2;
      if (rightStudH > 0.05) {
        const rightBlocked = rightOpenings.filter((opening) => Math.abs(sz - opening.x) < opening.winW / 2 - 0.02);
        if (rightBlocked.length > 0) {
          this.fillStudGaps(sz, framingRightX, rightBase, curRightH, rightBlocked, studThick, studDepth, framingMat, 'z');
        } else {
          const rightStud = new THREE.Mesh(new THREE.BoxGeometry(studDepth, rightStudH, studThick), framingMat);
          rightStud.position.set(framingRightX, rightBase + studThick + rightStudH / 2, sz);
          rightStud.castShadow = true;
          rightStud.userData.framingStep = 3;
          rightStud.userData.framingNameSv = 'Väggregel cc 600 mm (högervägg)';
          rightStud.userData.framingNameEn = 'Wall Stud cc 600 mm (Right Wall)';
          rightStud.userData.dimension = '45×145 mm C24';
          this.framingGroup.add(rightStud);
        }
      }
    }
    for (const opening of leftOpenings) {
      this.addOpeningFrame(opening.x, framingLeftX, opening, studThick, studDepth, framingMat, 'z');
    }
    for (const opening of rightOpenings) {
      this.addOpeningFrame(opening.x, framingRightX, opening, studThick, studDepth, framingMat, 'z');
    }

    // 4. Noggings (kortlingar): 45×145 laid flat between the studs.
    // Alternate bays are staggered by one stud thickness so each end can be nailed through the stud.
    const halfStud = studThick / 2;
    const frontXs = [framingLeftX];
    for (let s = 1; s < frontStudCount; s++) frontXs.push(-w / 2 + 0.05 + s * frontSpacing);
    frontXs.push(framingRightX);
    const frontSolids = frontXs.map((x) => ({ from: x - halfStud, to: x + halfStud, top: plateHAt(x, framingFrontZ) - studThick }));
    const backSolids = frontXs.map((x) => ({ from: x - halfStud, to: x + halfStud, top: plateHAt(x, framingBackZ) - studThick }));
    const leftSolids: { from: number; to: number; top: number }[] = [
      { from: framingFrontZ - studDepth / 2, to: framingFrontZ + studDepth / 2, top: plateHAt(framingLeftX, framingFrontZ) - studThick }
    ];
    const rightSolids: { from: number; to: number; top: number }[] = [
      { from: framingFrontZ - studDepth / 2, to: framingFrontZ + studDepth / 2, top: plateHAt(framingRightX, framingFrontZ) - studThick }
    ];
    for (let s = 1; s < sideStudCount; s++) {
      const sz = d / 2 - 0.025 - studDepth - s * sideSpacing;
      leftSolids.push({ from: sz - halfStud, to: sz + halfStud, top: plateHAt(framingLeftX, sz) - studThick });
      rightSolids.push({ from: sz - halfStud, to: sz + halfStud, top: plateHAt(framingRightX, sz) - studThick });
    }
    leftSolids.push({
      from: framingBackZ - studDepth / 2,
      to: framingBackZ + studDepth / 2,
      top: plateHAt(framingLeftX, framingBackZ) - studThick
    });
    rightSolids.push({
      from: framingBackZ - studDepth / 2,
      to: framingBackZ + studDepth / 2,
      top: plateHAt(framingRightX, framingBackZ) - studThick
    });

    this.addNoggings(this.gapsBetween(frontSolids), 'x', framingFrontZ, baseElevation, studThick, studDepth, framingMat, frontOpenings);
    this.addNoggings(this.gapsBetween(backSolids), 'x', framingBackZ, concreteH, studThick, studDepth, framingMat, backOpenings);
    this.addNoggings(this.gapsBetween(leftSolids), 'z', framingLeftX, concreteH, studThick, studDepth, framingMat, leftOpenings);
    this.addNoggings(this.gapsBetween(rightSolids), 'z', framingRightX, concreteH, studThick, studDepth, framingMat, rightOpenings);

    if (isConcrete) {
      // Step 4: Heavy Glulam Transfer Beam & Front Loft Carrier Beam (90x220 mm GL28c)
      // Carries the big loft at 2.5m elevation: rear beam seats with min 100 mm direct bearing
      // on solid 50 cm concrete side walls at concreteFrontZ; front beam spans front posts under 500 cm roof.
      const transferBeamH = 0.22;
      const transferBeamW = 0.09;
      const transferBeam = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.05, transferBeamH, transferBeamW),
        framingMat
      );
      transferBeam.position.set(0, concreteH - transferBeamH / 2, concreteFrontZ - transferBeamW / 2);
      transferBeam.castShadow = true;
      transferBeam.userData.framingStep = 4;
      transferBeam.userData.framingNameSv = 'Bärande limträbalk (avväxling mot betong)';
      transferBeam.userData.framingNameEn = 'Glulam Transfer Beam (Concrete Bearing)';
      transferBeam.userData.dimension = '90×220 mm GL28c · 100 mm upplag på betong';
      this.framingGroup.add(transferBeam);

      // Främre bärlina för loftet under 500 cm tak (Front Carrier Beam at 2.5m elevation)
      const frontLoftBeam = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.05 - studDepth * 2, transferBeamH, transferBeamW),
        framingMat
      );
      frontLoftBeam.position.set(0, concreteH - transferBeamH / 2, framingFrontZ - studDepth / 2 - transferBeamW / 2);
      frontLoftBeam.castShadow = true;
      frontLoftBeam.userData.framingStep = 4;
      frontLoftBeam.userData.framingNameSv = 'Främre bärlina för loft under 500 cm tak';
      frontLoftBeam.userData.framingNameEn = 'Front Loft Carrier Beam under 500 cm Roof';
      frontLoftBeam.userData.dimension = '90×220 mm GL28c · Bär loftets framkant';
      this.framingGroup.add(frontLoftBeam);

      // Step 5: Big Loft Floor Joists (Stort loftbjälklag 45x220 mm cc 600 mm)
      // Placed at the HIGHEST point of the house under the 500 cm roofing (NOT at the low rear).
      // Spans atop the carrier beams and extends back onto the old 50 cm concrete walls for solid added support.
      const loftFrontZ = framingFrontZ - studDepth / 2;
      const loftRearZ = Math.max(framingBackZ + 1.2, concreteFrontZ - 1.5);
      const loftSpanZ = Math.max(0.6, loftFrontZ - loftRearZ);
      const joistCount = Math.max(3, Math.floor(loftSpanZ / 0.6) + 1);
      const joistSpacing = loftSpanZ / (joistCount - 1);
      const joistH = 0.22;
      const joistW = 0.045;
      const joistLenX = w - 0.05 - studDepth * 2;
      const joistGeo = new THREE.BoxGeometry(joistLenX, joistH, joistW);

      for (let j = 0; j < joistCount; j++) {
        const jz = loftFrontZ - j * joistSpacing;
        const joistMesh = new THREE.Mesh(joistGeo, framingMat);
        joistMesh.position.set(0, concreteH + studThick + joistH / 2, jz);
        joistMesh.castShadow = true;
        joistMesh.userData.framingStep = 5;
        const overConcrete = jz <= concreteFrontZ + 0.05;
        joistMesh.userData.framingNameSv = overConcrete
          ? 'Loftbjälke med stöd på betongvägg & bärbalk'
          : 'Loftbjälke under 500 cm tak cc 600 mm';
        joistMesh.userData.framingNameEn = overConcrete
          ? 'Loft Joist supported by Concrete Wall & Transfer Beam'
          : 'Loft Joist under 500 cm Roof cc 600 mm';
        joistMesh.userData.dimension = '45×220 mm C24 · Delvis upplag på betongstomme';
        this.framingGroup.add(joistMesh);
      }

      // Structural subfloor deck for the big loft under 500 cm roof (skivverkan)
      const deckThick = 0.022; // 22 mm tongue & groove floor panels
      const deckMat = new THREE.MeshStandardMaterial({
        color: '#dfcaa6',
        roughness: 0.6,
        metalness: 0.02
      });
      const deckMesh = new THREE.Mesh(
        new THREE.BoxGeometry(joistLenX, deckThick, loftSpanZ),
        deckMat
      );
      deckMesh.position.set(0, concreteH + studThick + joistH + deckThick / 2, (loftFrontZ + loftRearZ) / 2);
      deckMesh.castShadow = true;
      deckMesh.userData.framingStep = 5;
      deckMesh.userData.ownMaterial = deckMat;
      deckMesh.userData.framingNameSv = 'Loftgolv under 500 cm tak (skivverkan)';
      deckMesh.userData.framingNameEn = 'Loft Floor Deck under 500 cm Roof (Diaphragm)';
      deckMesh.userData.dimension = '22 mm golvspånskiva · Delvis stöd på betongvägg';
      this.framingGroup.add(deckMesh);

      // Step 6: Wind Uplift Tie-Down Straps (Dragband förankrade i betong)
      // Steel tension straps running vertically from rafters/studs anchored deep into concrete walls
      const strapMat = new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.35,
        metalness: 0.85
      });
      const strapGeo = new THREE.BoxGeometry(0.005, 0.45, 0.04);
      const strapPositions = [
        { x: framingLeftX - 0.005, z: framingBackZ + 0.3 },
        { x: framingLeftX - 0.005, z: concreteFrontZ - 0.3 },
        { x: framingRightX + 0.005, z: framingBackZ + 0.3 },
        { x: framingRightX + 0.005, z: concreteFrontZ - 0.3 }
      ];
      for (const sp of strapPositions) {
        const strap = new THREE.Mesh(strapGeo, strapMat);
        strap.position.set(sp.x, concreteH, sp.z);
        strap.castShadow = true;
        strap.userData.framingStep = 6;
        strap.userData.ownMaterial = strapMat;
        strap.userData.framingNameSv = 'Vinddragband i stål';
        strap.userData.framingNameEn = 'Steel Wind Uplift Strap';
        strap.userData.dimension = 'Förzinkat stål 2.0 mm förankrat i betong';
        this.framingGroup.add(strap);
      }

      // Step 7: Metal Base Flashing / Drip Edge (Sockelbleck)
      // Continuous sheet metal flashing shedding rainwater away from the concrete junction
      const flashMat = new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.4,
        metalness: 0.7
      });
      const flashThick = 0.015;
      const flashBack = new THREE.Mesh(new THREE.BoxGeometry(w, flashThick, 0.05), flashMat);
      flashBack.position.set(0, concreteH, framingBackZ - 0.02);
      flashBack.userData.framingStep = 7;
      flashBack.userData.ownMaterial = flashMat;
      flashBack.userData.framingNameSv = 'Sockelbleck vid betongkrön';
      flashBack.userData.framingNameEn = 'Base Drip Edge Flashing';
      flashBack.userData.dimension = 'Pulverlackad stålplåt';
      this.framingGroup.add(flashBack);

      const concreteSideWallSpanZ = Math.max(0.1, concreteFrontZ - framingBackZ);
      const flashLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, flashThick, concreteSideWallSpanZ), flashMat);
      flashLeft.position.set(framingLeftX - 0.02, concreteH, (framingBackZ + concreteFrontZ) / 2);
      flashLeft.userData.framingStep = 7;
      flashLeft.userData.ownMaterial = flashMat;
      flashLeft.userData.framingNameSv = 'Sockelbleck vid betongkrön';
      flashLeft.userData.framingNameEn = 'Base Drip Edge Flashing';
      flashLeft.userData.dimension = 'Pulverlackad stålplåt';
      this.framingGroup.add(flashLeft);

      if (this.concreteFacade('right')) {
        const flashRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, flashThick, concreteSideWallSpanZ), flashMat);
        flashRight.position.set(framingRightX + 0.02, concreteH, (framingBackZ + concreteFrontZ) / 2);
        flashRight.userData.framingStep = 7;
        flashRight.userData.ownMaterial = flashMat;
        flashRight.userData.framingNameSv = 'Sockelbleck vid betongkrön';
        flashRight.userData.framingNameEn = 'Base Drip Edge Flashing';
        flashRight.userData.dimension = 'Pulverlackad stålplåt';
        this.framingGroup.add(flashRight);
      }
    }
  }

  /** Clear spans between stud faces, limited by the lower of the two studs. */
  private gapsBetween(solids: { from: number; to: number; top: number }[]) {
    const sorted = [...solids].sort((a, b) => a.from - b.from);
    const gaps: { from: number; to: number; top: number }[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const from = sorted[i].to;
      const to = sorted[i + 1].from;
      if (to - from < 0.08) continue;
      gaps.push({ from, to, top: Math.min(sorted[i].top, sorted[i + 1].top) });
    }
    return gaps;
  }

  private addNoggings(
    gaps: { from: number; to: number; top: number }[],
    axis: 'x' | 'z',
    fixed: number,
    baseElevation: number,
    studThick: number,
    studDepth: number,
    mat: THREE.Material,
    openings: { x: number; winW: number; sill: number; head: number }[] = []
  ) {
    const rowPitch = 1.2;
    const isConcrete = Boolean(this.currentConfig.concreteBase && !this.concreteFoundationOnly());
    const concreteH = isConcrete ? this.concreteCrownM() : baseElevation;
    const cd = (this.currentConfig.concreteDepthMm ?? 5200) / 1000;
    const shell = this.timberShell();

    gaps.forEach((gap, bay) => {
      const length = gap.to - gap.from - 0.004;
      if (length < 0.08) return;
      let floor = baseElevation + studThick;
      if (axis === 'z' && isConcrete) {
        const midZ = (gap.from + gap.to) / 2;
        const wz = shell.z + midZ;
        const overConcrete = wz >= -cd / 2 - 0.05 && wz <= cd / 2 + 0.05;
        floor = (overConcrete ? concreteH : baseElevation) + studThick;
      }
      let row = 0;
      for (let y = floor + rowPitch; y + studThick / 2 < gap.top - 0.01; y += rowPitch, row += 1) {
        const stagger = (bay + row) % 2 === 1 ? studThick : 0;
        let centerY = y + stagger;
        if (centerY + studThick / 2 > gap.top - 0.008) centerY = y;
        if (centerY - studThick / 2 < floor + 0.02) continue;
        if (this.noggingHitsOpening(gap.from, gap.to, centerY, studThick, openings)) continue;
        const mesh = new THREE.Mesh(
          axis === 'x'
            ? new THREE.BoxGeometry(length, studThick, studDepth)
            : new THREE.BoxGeometry(studDepth, studThick, length),
          mat
        );
        const mid = (gap.from + gap.to) / 2;
        mesh.position.set(axis === 'x' ? mid : fixed, centerY, axis === 'z' ? mid : fixed);
        mesh.castShadow = true;
        mesh.userData.framingStep = 5;
        mesh.userData.framingNameSv = 'Kortling (väggsträva)';
        mesh.userData.framingNameEn = 'Mid-Wall Nogging / Blocking';
        mesh.userData.dimension = '45×145 mm C24';
        this.framingGroup.add(mesh);
      }
    });
  }

  private noggingHitsOpening(
    from: number,
    to: number,
    centerY: number,
    studThick: number,
    openings: { x: number; winW: number; sill: number; head: number }[]
  ) {
    const y0 = centerY - studThick / 2;
    const y1 = centerY + studThick / 2;
    return openings.some((opening) => {
      const left = opening.x - opening.winW / 2 - studThick;
      const right = opening.x + opening.winW / 2 + studThick;
      const frameBottom = opening.sill > 0.4 ? opening.sill - studThick : opening.sill;
      const frameTop = opening.head + studThick * 2;
      return to > left && from < right && y1 > frameBottom && y0 < frameTop;
    });
  }


  private boundsOf(hit: THREE.Object3D): THREE.Object3D {
    return (hit.userData.panelGroup as THREE.Object3D | undefined) ?? hit;
  }

  private isValidInteriorPlacement(mesh: THREE.Object3D, ignoredObject?: THREE.Object3D): boolean {
    mesh.updateMatrixWorld();
    const box = new THREE.Box3().setFromObject(mesh);

    const { hx, hz } = this.shellLimits();
    if (box.min.x < -hx - 1e-3 || box.max.x > hx + 1e-3 || box.min.z < -hz - 1e-3 || box.max.z > hz + 1e-3) {
      return false;
    }

    // Check collisions with other interior zones/cores
    for (const child of this.interiorGroup.children) {
      if (child !== mesh && child !== ignoredObject && (child.userData.type === 'room_zone' || child.userData.type === 'utility_core')) {
        const otherBox = new THREE.Box3().setFromObject(child);
        if (box.intersectsBox(otherBox)) {
          return false; // Collision
        }
      }
    }

    // Check collision with staircase. A front or back flight sits inside a turned group.
    let hitsStair = false;
    this.loftGroup.traverse((child) => {
      if (hitsStair || child.userData.type !== 'staircase') return;
      const stairBox = new THREE.Box3().setFromObject(child);
      if (box.intersectsBox(stairBox)) hitsStair = true;
    });
    if (hitsStair) return false;

    return true;
  }

  /**
   * Evenly spaced windows hosted on one slot and covering sibling bays (lower or upper).
   * Returns every opening that intersects this panel (seam-crossing panes appear twice).
   */
  private windowRhythmOpeningsForPanel(
    wall: 'front' | 'back' | 'left' | 'right',
    index: number,
    panelWidth: number,
    panelHeight: number,
    panelBase: number,
    panelCount: number,
    isUpper = false
  ): {
    hostId: string;
    itemId: string | undefined;
    drawFeature: boolean;
    opening: { winW: number; winH: number; winY: number; x: number; sill: number; head: number; casingSide?: number };
  }[] {
    const slots = this.currentConfig.wallSlots;
    const slotId = isUpper ? `${wall}-${index}u` : `${wall}-${index}`;
    const slot = slots[slotId];
    if (!slot) return [];
    let hostId: string | null = null;
    if (slot.windowRhythm) hostId = slot.id;
    else if (slot.coveredBy && slots[slot.coveredBy]?.windowRhythm) hostId = slot.coveredBy;
    if (!hostId) return [];
    const host = slots[hostId];
    if (!host?.windowRhythm) return [];

    const run: number[] = [];
    for (let i = 0; i < panelCount; i += 1) {
      const s = slots[isUpper ? `${wall}-${i}u` : `${wall}-${i}`];
      if (s && (s.id === hostId || s.coveredBy === hostId)) run.push(i);
    }
    if (run.length < 2) return [];

    const runStart = run[0]!;
    const runLength = run.length;
    const cornerSide = this.cornerSideForPanel(wall, index, panelCount);
    const fitted = this.fittedOpening(
      'window',
      host.itemId,
      isUpper,
      panelWidth,
      panelHeight,
      panelBase,
      false,
      null,
      null
    );
    const along = rhythmOpeningsAlongRun(
      runLength,
      host.windowRhythm,
      panelWidth,
      fitted.winW,
      runStart === 0 || runStart + runLength >= panelCount ? 0.32 : 0.2
    );
    return rhythmOpeningsForPanel(along, runStart, runLength, index, panelWidth).map((mine) => ({
      hostId,
      itemId: host.itemId,
      drawFeature: mine.drawFeature,
      opening: {
        winW: mine.winW,
        winH: fitted.winH,
        winY: fitted.winY,
        x: mine.x,
        sill: fitted.sill,
        head: fitted.head,
        casingSide: cornerSide ? 0.07 : fitted.casingSide
      }
    }));
  }

  /**
   * A sliding door occupies two bays. The host panel draws the leaves;
   * the neighbour only cuts the cladding where the opening crosses the joint.
   */
  private wideOpeningForPanel(
    wall: 'front' | 'back' | 'left' | 'right',
    index: number,
    panelWidth: number,
    panelHeight: number,
    panelBase: number
  ) {
    const count = this.panelCountForWall(
      wall,
      this.currentConfig.widthMm / 1000,
      this.currentConfig.depthMm / 1000
    );
    const slots = this.currentConfig.wallSlots;
    const slot = slots[`${wall}-${index}`];
    let host = index;
    let partner: number | null = null;
    const clear = panelWidth - 0.09 * 2 - 0.045 * 2;
    const reachesNeighbour = (itemId: string | undefined) =>
      itemId === 'SKJUTDORR3' ? clear < 2.4 : itemId === 'SKJUTDORR' && clear < 1.65;
    const partnerOf = (hostIndex: number) =>
      hostIndex + 1 < count ? hostIndex + 1 : hostIndex > 0 ? hostIndex - 1 : null;
    if (reachesNeighbour(slot?.itemId)) {
      partner = partnerOf(index);
    } else if (slot?.coveredBy) {
      const hostSlot = slots[slot.coveredBy];
      if ((hostSlot?.itemId === 'SKJUTDORR' || hostSlot?.itemId === 'SKJUTDORR3') && hostSlot.wall === wall) {
        host = hostSlot.index;
        partner = index;
      }
    } else {
      for (const candidate of [index - 1, index + 1]) {
        if (candidate < 0 || candidate >= count) continue;
        const hostSlot = slots[`${wall}-${candidate}`];
        if (!reachesNeighbour(hostSlot?.itemId) || partnerOf(candidate) !== index) continue;
        host = candidate;
        partner = index;
        break;
      }
    }
    if (partner == null) return null;

    const sign = wall === 'left' || wall === 'right' ? -1 : 1;
    const panelFromHost = (index - host) * sign * panelWidth;
    const headBoard = 0.085;
    const hostSlot = slots[`${wall}-${host}`];
    const leafSpan = hostSlot?.itemId === 'SKJUTDORR3' ? 3 : 2;
    const edges = this.roofEdgeOverhangs(
      this.currentConfig.widthMm / 1000,
      this.currentConfig.depthMm / 1000
    );
    const overhangVersion = acceptRoofOverhangVersion(this.currentConfig.roofOverhangVersion);
    const frontOverhangWalls =
      wall === 'front' && usesOverhangSideWalls(overhangVersion, edges.front);
    const cornerClearance = frontOverhangWalls
      ? DOOR_CORNER_CLEARANCE_M + DOOR_OVERHANG_WALL_EXTRA_M
      : DOOR_CORNER_CLEARANCE_M;
    const fitted = fittedWideDoorOpening({
      leafSpanM: leafSpan,
      panelWidth,
      hostIndex: host,
      partnerIndex: partner,
      panelCount: count,
      cornerClearanceM: cornerClearance
    });
    const doorH = Math.min(2.1, Math.max(1.7, panelHeight - headBoard - 0.06));
    const sill = panelBase;
    const head = sill + doorH;
    const centerY = panelBase + panelHeight / 2;
    return {
      winW: fitted.width,
      winH: doorH,
      winY: (sill + head) / 2 - centerY,
      x: fitted.xHost * sign - panelFromHost,
      sill,
      head,
      drawDoor: index === host
    };
  }

  /**
   * Opening size follows the panel it sits in.
   * An upper panel is a wide, low bay, so its window is a landscape rectangle.
   * A lower window fills the bay under the rail. A door stands on the floor.
   * Catalog type changes glass and mullions; it does not override the fit.
   */
  /** Returns which local side ('left' | 'right' | 'both') of this panel touches an exterior corner, or null if interior. */
  private cornerSideForPanel(
    wallSide: 'front' | 'back' | 'left' | 'right',
    index: number,
    panelCount: number
  ): CornerSide {
    if (panelCount <= 1) return 'both';
    if (index !== 0 && index !== panelCount - 1) return null;
    if (wallSide === 'front' || wallSide === 'back') {
      return index === 0 ? 'left' : 'right';
    }
    return index === 0 ? 'right' : 'left';
  }

  /**
   * Sizing windows and doors to fit inside modular wall panels.
   * A lower window fills the bay under the rail. A door stands on the floor.
   * Catalog type changes glass and mullions; it does not override the fit.
   */
  private fittedOpening(
    kind: 'door' | 'window',
    itemId: string | undefined,
    isUpper: boolean,
    panelWidth: number,
    panelHeight: number,
    panelBase: number,
    aboveDoor = false,
    cornerSide?: CornerSide,
    facadeSpan?: { from: number; to: number } | null
  ) {
    const half = panelWidth / 2;

    // Detect if this lower panel has a wooden extension overhang alongside a concrete facade
    let woodSpan: { from: number; to: number } | null = null;
    if (facadeSpan && !isUpper) {
      if (facadeSpan.from > -half + 0.08) {
        woodSpan = { from: -half, to: facadeSpan.from };
      } else if (facadeSpan.to < half - 0.08) {
        woodSpan = { from: facadeSpan.to, to: half };
      }
    }

    if (kind === 'door') {
      const headBoard = 0.085;
      const fitted = fittedDoorOpening(itemId, panelWidth, cornerSide);
      const doorH = Math.min(2.1, Math.max(1.7, panelHeight - headBoard - 0.06));
      const sill = panelBase;
      const head = sill + doorH;
      const centerY = panelBase + panelHeight / 2;
      return { winW: fitted.width, winH: doorH, winY: (sill + head) / 2 - centerY, sill, head, x: fitted.shift };
    }

    return fittedWindowOpening(
      itemId,
      panelWidth,
      panelHeight,
      panelBase,
      isUpper,
      aboveDoor,
      cornerSide,
      woodSpan
    );
  }

  /** Each wall group is rotated so its local +Z already points away from the house. */
  private outwardSign(wall: OutsideAnchor['wall']) {
    const facingOut: Record<OutsideAnchor['wall'], number> = {
      front: 1,
      back: 1,
      left: 1,
      right: 1
    };
    return facingOut[wall];
  }

  /** Exterior doors, one per opening. A wide slider is listed once, on its host bay. */
  private outsideAnchors(w: number, d: number, h: number): OutsideAnchor[] {
    const base = 0.25;
    const cladding = 0.025;
    const endInset = cladding - 0.008;
    const anchors: OutsideAnchor[] = [];
    const walls = ['front', 'back', 'left', 'right'] as const;
    for (const wall of walls) {
      const count = this.panelCountForWall(wall, w, d);
      const wallLength = wall === 'front' || wall === 'back' ? w : d - endInset * 2;
      const panelWidth = wallLength / count;
      const panelH = Math.max(1.8, h - base);
      for (let i = 0; i < count; i++) {
        const slot = this.currentConfig.wallSlots[`${wall}-${i}`];
        if (!slot || slot.type !== 'door') continue;
        const wide = slot.itemId === 'SKJUTDORR' || slot.itemId === 'SKJUTDORR3' || slot.coveredBy
          ? this.wideOpeningForPanel(wall, i, panelWidth, panelH, base)
          : null;
        if (wide && !wide.drawDoor) continue;
        if (slot.coveredBy && !wide) continue;
        const cornerSide = this.cornerSideForPanel(wall, i, count);
        const opening = wide ?? this.fittedOpening('door', slot.itemId, false, panelWidth, panelH, base, false, cornerSide);
        let px = 0;
        let pz = 0;
        let rotY = 0;
        if (wall === 'front') {
          px = -w / 2 + (i + 0.5) * panelWidth;
          pz = d / 2 - cladding / 2;
          rotY = 0;
        } else if (wall === 'back') {
          px = w / 2 - (i + 0.5) * panelWidth;
          pz = -d / 2 + cladding / 2;
          rotY = Math.PI;
        } else if (wall === 'left') {
          px = -w / 2 + cladding / 2;
          pz = d / 2 - endInset - (i + 0.5) * panelWidth;
          rotY = -Math.PI / 2;
        } else {
          px = w / 2 - cladding / 2;
          pz = -d / 2 + endInset + (i + 0.5) * panelWidth;
          rotY = Math.PI / 2;
        }
        anchors.push({
          px,
          pz,
          rotY,
          doorX: wide?.x ?? opening.x ?? 0,
          width: opening.winW,
          head: opening.head,
          wall,
          slotId: `${wall}-${i}`,
          itemId: slot.itemId,
          cornerSide: cornerSide === 'both' ? null : cornerSide,
          panelWidth
        });
      }
    }
    return anchors;
  }

  private fallbackDoor(d: number): OutsideAnchor {
    return {
      px: 0,
      pz: d / 2 - 0.0125,
      rotY: 0,
      doorX: 0,
      width: 1,
      head: 2.35,
      wall: 'front'
    };
  }

  /** Keep a deck centred on its door from running past the wall ends. */
  private terraceShift(door: OutsideAnchor, width: number, w: number, d: number) {
    const half = width / 2;
    if (door.wall === 'front' || door.wall === 'back') {
      const world = door.wall === 'front' ? door.px + door.doorX : door.px - door.doorX;
      const clamped = Math.max(-w / 2 + half, Math.min(w / 2 - half, world));
      return door.wall === 'front' ? clamped - door.px : door.px - clamped;
    }
    const worldZ = door.wall === 'left' ? door.pz - door.doorX : door.pz + door.doorX;
    const clamped = Math.max(-d / 2 + half, Math.min(d / 2 - half, worldZ));
    return door.wall === 'left' ? door.pz - clamped : clamped - door.pz;
  }

  private addDoorCanopy(door: OutsideAnchor, timber: THREE.Material, roofMat: THREE.Material) {
    const outward = this.outwardSign(door.wall);
    const projection = 0.92;
    const layout = computeDoorCanopyLayout({
      doorX: door.doorX,
      doorWidth: door.width,
      panelWidth: door.panelWidth,
      cornerSide: door.cornerSide
    });

    const pitch = (8 * Math.PI) / 180;
    const group = new THREE.Group();
    group.position.set(door.px, 0, door.pz);
    group.rotation.y = door.rotY;

    const y = door.head + 0.18;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(layout.width, 0.04, projection), roofMat);
    roof.position.set(layout.canopyX, y, outward * (projection / 2 + 0.02));
    roof.rotation.x = outward * pitch;
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(layout.fasciaWidth, 0.09, 0.022), timber);
    fascia.position.set(layout.canopyX, y - 0.06, outward * (projection + 0.03));
    fascia.castShadow = true;
    group.add(fascia);

    for (const bx of [layout.leftBracketX, layout.rightBracketX]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, projection * 0.78), timber);
      bracket.position.set(
        bx,
        y - 0.07,
        outward * (projection * 0.42)
      );
      bracket.castShadow = true;
      group.add(bracket);
    }

    group.userData.skipNote = true;
    group.userData.outsideAddition = true;
    this.wallsGroup.add(group);
  }

  /** Rafters, a wall plate, and separate roof boards, sized per Swedish timber standards (max 3.6 m span). */
  private addTerraceRoof(
    group: THREE.Group,
    door: OutsideAnchor,
    timber: THREE.Material,
    roofMat: THREE.Material,
    along: number,
    width: number,
    deckDepth: number,
    deckTop: number,
    outward: number
  ) {
    const spec = terraceRoofSpec(deckDepth, door.head, deckTop);
    const depth = spec.depth;
    const pitch = spec.pitchRad;
    const wallY = spec.wallY;
    const outerY = spec.outerY;
    const midY = (wallY + outerY) / 2;
    const midZ = outward * (depth / 2 + 0.04);
    const upY = Math.cos(pitch);
    const upZ = Math.sin(pitch) * outward;
    const roofW = width + 0.08;

    const plate = new THREE.Mesh(new THREE.BoxGeometry(roofW, spec.rafterHeight, 0.07), timber);
    plate.position.set(along, wallY - 0.02, outward * 0.06);
    plate.castShadow = true;
    group.add(plate);

    const rafterCount = Math.max(2, Math.ceil(width / 0.6) + 1);
    const rafterLen = depth + 0.12;
    for (let i = 0; i < rafterCount; i++) {
      const x = rafterCount === 1
        ? 0
        : -width / 2 + 0.06 + (i * (width - 0.12)) / (rafterCount - 1);
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.045, spec.rafterHeight, rafterLen), timber);
      rafter.position.set(along + x, midY, midZ);
      rafter.rotation.x = outward * pitch;
      rafter.castShadow = true;
      group.add(rafter);
    }

    // Roof boards start tight against the wall and extend to the outer eave
    const slopeTotal = (depth + 0.06) / Math.cos(pitch);
    const boardCount = Math.max(6, Math.round(slopeTotal / 0.13));
    const boardStep = slopeTotal / boardCount;
    const boardLift = spec.rafterHeight / 2 + 0.014;
    for (let i = 0; i < boardCount; i++) {
      const distAlong = boardStep * (i + 0.5);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(roofW - 0.02, 0.022, Math.max(0.04, boardStep - 0.006)),
        roofMat
      );
      board.position.set(
        along,
        wallY + upY * boardLift - Math.sin(pitch) * distAlong,
        outward * (Math.cos(pitch) * distAlong) + upZ * boardLift
      );
      board.rotation.x = outward * pitch;
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);
    }

    // Wall apron flashing (vägganslutningsplåt) seals the junction between wall and terrace roof
    const flashingMat = new THREE.MeshStandardMaterial({
      color: '#2a3036',
      roughness: 0.42,
      metalness: 0.65
    });
    const flashing = new THREE.Mesh(
      new THREE.BoxGeometry(roofW + 0.02, 0.12, 0.22),
      flashingMat
    );
    flashing.position.set(along, wallY + spec.rafterHeight * 0.4, outward * 0.09);
    flashing.rotation.x = outward * pitch;
    flashing.castShadow = true;
    group.add(flashing);

    const outerZ = outward * (depth - 0.02);
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.4, width - 0.16), spec.beamHeight, spec.beamWidth),
      timber
    );
    beam.position.set(along, outerY - spec.beamHeight * 0.55, outerZ);
    beam.castShadow = true;
    group.add(beam);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.02, spec.rafterHeight + 0.02, 0.022), timber);
    fascia.position.set(along, outerY + 0.02, outward * (depth + 0.06));
    fascia.castShadow = true;
    group.add(fascia);

    const postTopY = outerY - spec.beamHeight;
    const postH = Math.max(1.2, postTopY - deckTop);
    const postCount = Math.max(2, Math.ceil(width / 2.4) + 1);
    for (let i = 0; i < postCount; i++) {
      const x = -width / 2 + 0.1 + (i * (width - 0.2)) / (postCount - 1);
      const post = new THREE.Mesh(new THREE.BoxGeometry(spec.postWidth, postH, spec.postWidth), timber);
      post.position.set(along + x, deckTop + postH / 2, outerZ);
      post.castShadow = true;
      group.add(post);
    }
  }

  private houseExteriorHex(): string {
    if (this.currentConfig.customHex) return this.currentConfig.customHex;
    switch (this.currentConfig.material) {
      case 'falurod':
        return '#892622';
      case 'grey':
        return '#64748b';
      case 'white':
        return '#f8fafc';
      case 'black':
        return '#1a1c1b';
      default:
        return '#f6ead8';
    }
  }

  private houseCornerHex(): string {
    return this.resolveTrimHex(this.currentConfig.cornerColor, () => this.houseExteriorHex());
  }

  private resolveTrimHex(key: string | null | undefined, fallback: () => string): string {
    if (key && key !== 'same') {
      if (key === 'white') return '#f8fafc';
      if (key === 'falurod') return '#892622';
      if (key === 'grey') return '#64748b';
      if (key === 'black') return '#1a1c1b';
      if (key === 'wood') return '#f6ead8';
      if (key.startsWith('#')) return key;
    }
    return fallback();
  }

  private houseCasingHex(): string {
    return this.resolveTrimHex(this.currentConfig.frameColor, () => this.casingColor());
  }

  private addTerrace(
    door: OutsideAnchor,
    deckMat: THREE.Material,
    deckAlt: THREE.Material,
    timber: THREE.Material,
    roofMat: THREE.Material,
    terrace: HouseTerrace,
    w: number,
    d: number,
    openLeft = true,
    openRight = true
  ) {
    const outward = this.outwardSign(door.wall);
    const { depth, span } = terrace;
    const full = span === 'full';
    const wallSpan = door.wall === 'front' || door.wall === 'back' ? w : d;
    const width = full
      ? wallSpan
      : Math.min(Math.max(door.width + 1.5, 2.4), Math.max(1.6, wallSpan - 0.3));
    const along = full ? 0 : this.terraceShift(door, width, w, d);
    const deckTop = 0.28;
    const boardT = 0.028;
    const rimH = deckTop - boardT;
    const group = new THREE.Group();
    group.position.set(door.px, 0, door.pz);
    group.rotation.y = door.rotY;

    const boardLayout = terraceBoardLayout(depth);
    // Skirting ledger plate against the wall face seals any gap between the wall base and deck
    const skirtingH = Math.max(0.03, deckTop - 0.25);
    const skirting = new THREE.Mesh(
      new THREE.BoxGeometry(width, skirtingH, 0.045),
      timber
    );
    skirting.position.set(along, 0.25 + skirtingH / 2, outward * 0.022);
    skirting.castShadow = true;
    skirting.receiveShadow = true;
    group.add(skirting);

    for (let i = 0; i < boardLayout.count; i++) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(width, boardT, boardLayout.depth),
        i % 2 === 0 ? deckMat : deckAlt
      );
      board.position.set(along, deckTop - boardT / 2, outward * boardLayout.centers[i]);
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);
    }

    // Deck boards are instanced after scene construction. Keep one unrendered plane
    // attached to the terrace so walkthrough clicks raycast against live geometry.
    const walkSurface = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    walkSurface.rotation.x = -Math.PI / 2;
    walkSurface.position.set(along, deckTop + 0.006, outward * depth / 2);
    group.add(walkSurface);

    const joistCount = Math.max(3, Math.round(width / 0.55));
    const joistStart = 0.22;
    const joistLen = Math.max(0.4, depth - joistStart - 0.02);
    const joistH = Math.min(0.12, rimH);
    for (let i = 0; i < joistCount; i++) {
      const joist = new THREE.Mesh(new THREE.BoxGeometry(0.045, joistH, joistLen), timber);
      const x = -width / 2 + 0.08 + (i * (width - 0.16)) / Math.max(1, joistCount - 1);
      joist.position.set(along + x, deckTop - boardT - joistH / 2, outward * (joistStart + joistLen / 2));
      joist.castShadow = true;
      group.add(joist);
    }

    // Front rim extends from ground y = 0 up to the underside of the deck boards
    const rim = new THREE.Mesh(new THREE.BoxGeometry(width, rimH, 0.028), timber);
    rim.position.set(along, rimH / 2, outward * (depth - 0.014));
    rim.castShadow = true;
    group.add(rim);

    // Side rims extend from ground y = 0 up to deck boards on exposed outer ends
    if (openLeft) {
      const leftRim = new THREE.Mesh(new THREE.BoxGeometry(0.028, rimH, depth), timber);
      leftRim.position.set(along - width / 2 + 0.014, rimH / 2, outward * (depth / 2));
      leftRim.castShadow = true;
      group.add(leftRim);
    }
    if (openRight) {
      const rightRim = new THREE.Mesh(new THREE.BoxGeometry(0.028, rimH, depth), timber);
      rightRim.position.set(along + width / 2 - 0.014, rimH / 2, outward * (depth / 2));
      rightRim.castShadow = true;
      group.add(rightRim);
    }

    const layout = terraceAdditionLayout({
      along,
      width,
      depth,
      building: terrace.building,
      buildingSize: terrace.buildingSize,
      buildingPlacement: terrace.buildingPlacement,
      hotTub: terrace.hotTub
    });
    const { hasAddition } = layout;
    let cabinSlot = layout.cabin;
    let houseDoorSpec: { along: number; width?: number; head?: number; slotId?: string } | null = null;

    if (cabinSlot && terrace.building === 'sauna') {
      const h = this.wallTopM();
      const wallDoors = this.outsideAnchors(w, d, h).filter((a) => a.wall === door.wall);
      const cosR = Math.cos(-door.rotY);
      const sinR = Math.sin(-door.rotY);
      const doorsWithLocal = wallDoors.map((a) => {
        const dx = a.px + (a.doorX ?? 0) - door.px;
        const dz = a.pz - door.pz;
        const localAlong = dx * cosR - dz * sinR;
        return { anchor: a, localAlong };
      });
      if (doorsWithLocal.length > 0) {
        const initialBX = cabinSlot.bX;
        const matchingDoor = doorsWithLocal.reduce((closest, item) => {
          if (!closest) return item;
          return Math.abs(item.localAlong - initialBX) < Math.abs(closest.localAlong - initialBX)
            ? item
            : closest;
        }, null as { anchor: OutsideAnchor; localAlong: number } | null);

        if (matchingDoor && Math.abs(matchingDoor.localAlong - initialBX) <= width * 0.6) {
          const minBX = along - width / 2 + cabinSlot.bW / 2;
          const maxBX = along + width / 2 - cabinSlot.bW / 2;
          const bX = Math.min(maxBX, Math.max(minBX, matchingDoor.localAlong));
          cabinSlot = { ...cabinSlot, bX };
          houseDoorSpec = {
            along: matchingDoor.localAlong,
            width: matchingDoor.anchor.width,
            head: matchingDoor.anchor.head,
            slotId: matchingDoor.anchor.slotId
          };
        }
      }
    }

    // Recalculate open roof strip after sauna may have nudged along the wall.
    let roofW = layout.roofW;
    let roofAlong = layout.roofAlong;
    if (cabinSlot || layout.hotTub) {
      const leftRight = cabinSlot?.isLeft ? cabinSlot : layout.hotTub?.isLeft ? layout.hotTub : null;
      const rightSlot = cabinSlot && !cabinSlot.isLeft ? cabinSlot : layout.hotTub && !layout.hotTub.isLeft ? layout.hotTub : null;
      const freeLeft = leftRight ? leftRight.bX + leftRight.bW / 2 : along - width / 2;
      const freeRight = rightSlot ? rightSlot.bX - rightSlot.bW / 2 : along + width / 2;
      roofW = Math.max(0, freeRight - freeLeft);
      roofAlong = (freeLeft + freeRight) / 2;
    }

    if (terrace.roof && roofW >= 0.8) {
      if (terrace.roofStyle === 'pergola') {
        group.add(buildTerracePergola({ along: roofAlong, width: roofW, depth: terraceRoofSpec(depth, door.head, deckTop).depth, deckTop, doorHeadY: door.head, outward }));
      } else {
        this.addTerraceRoof(group, door, timber, roofMat, roofAlong, roofW, depth, deckTop, outward);
      }
    }

    if (cabinSlot && (terrace.building === 'sauna' || terrace.building === 'shed')) {
      addTerraceCabin(group, {
        bX: cabinSlot.bX,
        bW: cabinSlot.bW,
        bD: cabinSlot.bD,
        deckTop,
        outward,
        type: terrace.building,
        isLeft: cabinSlot.isLeft,
        turn: terrace.building === 'sauna' ? terrace.buildingTurn ?? 0 : 0,
        roof: normalizeBuildingRoof(terrace.buildingRoof),
        roofMat,
        openFront: this.interiorCut(),
        houseDoor: houseDoorSpec,
        doorId: terrace.buildingDoor,
        doorWall: terrace.buildingDoorWall,
        yardDoor: terrace.buildingYardDoor,
        windowId: terrace.buildingWindow,
        windowPlacement: terrace.buildingWindowPlacement,
        windowSize: terrace.buildingWindowSize,
        colorId: terrace.buildingColor,
        houseColorHex: this.houseExteriorHex(),
        houseCornerHex: this.houseCornerHex(),
        houseCasingHex: this.houseCasingHex()
      });

      if (terrace.building === 'sauna' && houseDoorSpec?.slotId) {
        const slotId = houseDoorSpec.slotId;
        const hostDoorPanel = this.wallsGroup.children.find((child) => child.userData.slotId === slotId);
        const connectedDoorCasings = hostDoorPanel?.children.filter(
          (child) => child.userData.connectedSaunaDoorCasing === true
        ) ?? [];
        for (const casing of connectedDoorCasings) casing.visible = false;
        if (connectedDoorCasings.length > 0) {
          const casingSet = new Set(connectedDoorCasings);
          this.interactivePanels = this.interactivePanels.filter((panel) => !casingSet.has(panel));
        }

        const connectedDoorRig = this.doorRigs.get(slotId);
        if (connectedDoorRig?.kind === 'hinged') {
          // Use the existing animated house-door pivot for the sole glass leaf.
          // The cabin and bathroom supply no additional leaves at this opening.
          for (const child of connectedDoorRig.pivot.children) child.visible = false;
          const glassLeaf = saunaGlassDoorModel(connectedDoorRig.doorWidth, connectedDoorRig.doorHeight);
          glassLeaf.userData.connectedSaunaDoorLeaf = true;
          glassLeaf.position.set(
            connectedDoorRig.doorWidth / 2,
            connectedDoorRig.localCenter.y - connectedDoorRig.doorHeight / 2,
            0
          );
          connectedDoorRig.pivot.add(glassLeaf);
          glassLeaf.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              this.markSelectable(child, { slotId, connectedSaunaDoorLeaf: true });
            }
          });
          connectedDoorRig.openValue = connectedSaunaDoorOpenValue(
            connectedDoorRig.closedValue,
            connectedDoorRig.openValue
          );
        }
        const shell = this.timberShell();
        const cosW = Math.cos(door.rotY);
        const sinW = Math.sin(door.rotY);
        const localRectToWorldZone = (lx0: number, lx1: number, lz0: number, lz1: number): WalkZone => {
          const pts = [
            [lx0, lz0],
            [lx1, lz1]
          ].map(([lx, lz]) => ({
            x: shell.x + door.px + lx * cosW + lz * sinW,
            z: shell.z + door.pz - lx * sinW + lz * cosW
          }));
          return {
            minX: Math.min(pts[0].x, pts[1].x),
            maxX: Math.max(pts[0].x, pts[1].x),
            minZ: Math.min(pts[0].z, pts[1].z),
            maxZ: Math.max(pts[0].z, pts[1].z)
          };
        };

        const inset = 0.24;
        const walkZone = localRectToWorldZone(
          cabinSlot.bX - cabinSlot.bW / 2 + inset,
          cabinSlot.bX + cabinSlot.bW / 2 - inset,
          outward * 0.14,
          outward * Math.max(0.4, cabinSlot.bD - inset)
        );
        const halfDoor = Math.max(0.24, (houseDoorSpec.width ?? 0.9) / 2 - 0.12);
        const corridorZone = localRectToWorldZone(
          houseDoorSpec.along - halfDoor,
          houseDoorSpec.along + halfDoor,
          -outward * (this.exteriorWallThickM() + 0.45),
          outward * 0.42
        );

        let saunaDoorGroup: THREE.Group | null = null;
        let saunaFloorGroup: THREE.Object3D | null = null;
        for (const child of group.children) {
          if (child instanceof THREE.Group && child.userData?.saunaHouseDoorSlotId === slotId) {
            saunaDoorGroup = child;
          }
          if (child.userData?.saunaWalkFloor === true) {
            saunaFloorGroup = child;
          }
        }

        // The house slot already has the animated glass door used by the walkthrough.
        // Keep the cabin's frame/opening, but do not draw a second leaf over it.
        if (saunaDoorGroup) {
          saunaDoorGroup.visible = false;
          saunaDoorGroup = null;
        }

        this.saunaDoors.set(slotId, {
          slotId,
          openAmount: 0,
          targetOpen: 0,
          lastStepNow: 0,
          saunaDoorGroup,
          saunaFloorGroup,
          floorY: deckTop + 0.034,
          walkZone,
          corridorZone
        });
      }
    }

    if (layout.hotTub) {
      addTerraceHotTub(group, {
        bX: layout.hotTub.bX,
        bW: layout.hotTub.bW,
        bD: layout.hotTub.bD,
        deckTop,
        outward,
        isLeft: layout.hotTub.isLeft
      });
    }

    group.userData.skipNote = true;
    group.userData.outsideAddition = true;
    group.userData.keepInInterior = hasAddition;
    this.wallsGroup.add(group);

    const shell = this.timberShell();
    const cos = Math.cos(door.rotY);
    const sin = Math.sin(door.rotY);
    const localZone = (x0: number, x1: number, z0: number, z1: number): WalkZone => {
      const corners = [[x0, z0], [x0, z1], [x1, z0], [x1, z1]].map(([x, z]) => ({
        x: shell.x + door.px + x * cos + z * sin,
        z: shell.z + door.pz - x * sin + z * cos
      }));
      return {
        minX: Math.min(...corners.map((point) => point.x)),
        maxX: Math.max(...corners.map((point) => point.x)),
        minZ: Math.min(...corners.map((point) => point.z)),
        maxZ: Math.max(...corners.map((point) => point.z))
      };
    };
    const yardDoor = group.getObjectByName('sauna-yard-door');
    const yardDoorMeshes: THREE.Object3D[] = [];
    yardDoor?.traverse((child) => {
      if (child instanceof THREE.Mesh) yardDoorMeshes.push(child);
    });
    const yardAlong = Number(yardDoor?.userData.doorAlong ?? 0);
    const yardFace = Number(yardDoor?.userData.doorFace ?? 0);
    const yardWidth = Number(yardDoor?.userData.doorWidth ?? 0);
    const yardCorridor = yardDoor
      ? localZone(yardAlong - yardWidth / 2 + 0.1, yardAlong + yardWidth / 2 - 0.1,
          yardFace - 0.42, yardFace + 0.42)
      : null;
    const houseDoors = (cabinSlot ? [] : this.outsideAnchors(w, d, this.wallTopM()))
      .filter((anchor) => anchor.wall === door.wall && anchor.slotId && !this.saunaDoors.has(anchor.slotId))
      .map((anchor) => ({
        anchor,
        localX: (anchor.px - door.px) * cos - (anchor.pz - door.pz) * sin + anchor.doorX
      }))
      .filter(({ anchor, localX }) => Math.abs(localX - along) < width / 2 - Math.min(0.15, anchor.width / 4))
      .map(({ anchor, localX }) => ({
        slotId: anchor.slotId!,
        corridor: localZone(localX - Math.max(0.2, anchor.width / 2 - 0.12),
          localX + Math.max(0.2, anchor.width / 2 - 0.12), -0.5, 0.46),
        open: 0,
        target: 0
      }));
    const tubPlacement = layout.hotTub
      ? hotTubPlacementFromWall(layout.hotTub.bW, layout.hotTub.bD)
      : null;
    const hotTub = layout.hotTub && tubPlacement
      ? (() => {
          const x = layout.hotTub.bX;
          const z = outward * tubPlacement.centreFromWall;
          return {
            x: shell.x + door.px + x * cos + z * sin,
            z: shell.z + door.pz - x * sin + z * cos,
            radius: tubPlacement.radius + 0.24
          };
        })()
      : null;
    this.terraceWalks.push({
      deckZone: localZone(along - width / 2 + 0.22, along + width / 2 - 0.22,
        cabinSlot ? Math.min(depth - 0.22, cabinSlot.bD + 0.1) : 0.12, depth - 0.22),
      deckSurface: walkSurface,
      floorY: deckTop,
      hotTub,
      yardDoor: yardDoor ?? null,
      yardDoorMeshes,
      yardDoorOpen: 0,
      yardDoorTarget: 0,
      lastDoorStepNow: 0,
      yardCorridor,
      saunaSlotId: houseDoorSpec?.slotId ?? null,
      houseDoors
    });
  }

  /** Fill the square outside a corner where two full-side decks meet. */
  private addTerraceCorners(
    terraces: HouseTerrace[],
    deckMat: THREE.Material,
    deckAlt: THREE.Material,
    timber: THREE.Material,
    w: number,
    d: number
  ) {
    const bySide = new Map(terraces.filter((item) => item.span === 'full').map((item) => [item.side, item]));
    const corners: { x: TerraceSide; z: TerraceSide; signX: 1 | -1; signZ: 1 | -1 }[] = [
      { x: 'right', z: 'front', signX: 1, signZ: 1 },
      { x: 'left', z: 'front', signX: -1, signZ: 1 },
      { x: 'right', z: 'back', signX: 1, signZ: -1 },
      { x: 'left', z: 'back', signX: -1, signZ: -1 }
    ];
    for (const corner of corners) {
      const alongX = bySide.get(corner.x);
      const alongZ = bySide.get(corner.z);
      if (!alongX || !alongZ) continue;
      this.addCornerDeck(corner.signX, corner.signZ, alongX.depth, alongZ.depth, w, d, deckMat, deckAlt, timber);
    }
  }

  private addCornerDeck(
    signX: 1 | -1,
    signZ: 1 | -1,
    depthX: number,
    depthZ: number,
    w: number,
    d: number,
    deckMat: THREE.Material,
    deckAlt: THREE.Material,
    timber: THREE.Material
  ) {
    const deckTop = 0.28;
    const boardT = 0.028;
    const rimH = deckTop - boardT;
    // Full terraces start at the middle of the 25 mm cladding. Subtracting
    // that half-thickness here makes the corner finish on their exact outer
    // edges while beginning flush at the building corner.
    const facadeAnchorInset = 0.025 / 2;
    const spanX = Math.max(0.3, depthX - facadeAnchorInset);
    const spanZ = Math.max(0.3, depthZ - facadeAnchorInset);
    const group = new THREE.Group();
    group.position.set(signX * (w / 2), 0, signZ * (d / 2));

    const boardLayout = terraceBoardLayout(spanZ);
    for (let i = 0; i < boardLayout.count; i += 1) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(spanX, boardT, boardLayout.depth),
        i % 2 === 0 ? deckMat : deckAlt
      );
      board.position.set(
        signX * (spanX / 2),
        deckTop - boardT / 2,
        signZ * boardLayout.centers[i]
      );
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);
    }

    // Outer rims extend from ground y = 0 up to deck boards so the deck is never floating
    const rimX = new THREE.Mesh(new THREE.BoxGeometry(0.028, rimH, spanZ), timber);
    rimX.position.set(signX * (spanX - 0.014), rimH / 2, signZ * (spanZ / 2));
    rimX.castShadow = true;
    group.add(rimX);
    const rimZ = new THREE.Mesh(new THREE.BoxGeometry(spanX, rimH, 0.028), timber);
    rimZ.position.set(signX * (spanX / 2), rimH / 2, signZ * (spanZ - 0.014));
    rimZ.castShadow = true;
    group.add(rimZ);

    group.userData.skipNote = true;
    group.userData.outsideAddition = true;
    this.wallsGroup.add(group);
  }

  private sideAnchor(
    wall: OutsideAnchor['wall'],
    w: number,
    d: number,
    h: number
  ): OutsideAnchor {
    const cladding = 0.025;
    const head = this.outsideAnchors(w, d, h)
      .filter((door) => door.wall === wall)
      .reduce((max, door) => Math.max(max, door.head), 2.2);
    const span = wall === 'front' || wall === 'back' ? w : d;
    if (wall === 'front') {
      return { px: 0, pz: d / 2 - cladding / 2, rotY: 0, doorX: 0, width: span, head, wall };
    }
    if (wall === 'back') {
      return { px: 0, pz: -d / 2 + cladding / 2, rotY: Math.PI, doorX: 0, width: span, head, wall };
    }
    if (wall === 'left') {
      return { px: -w / 2 + cladding / 2, pz: 0, rotY: -Math.PI / 2, doorX: 0, width: span, head, wall };
    }
    return { px: w / 2 - cladding / 2, pz: 0, rotY: Math.PI / 2, doorX: 0, width: span, head, wall };
  }

  /** Full terraces use the wall centre; smaller terraces follow their door. */
  private terraceAnchor(terrace: HouseTerrace, w: number, d: number, h: number): OutsideAnchor {
    const { side } = terrace;
    if (terrace.span === 'full') return this.sideAnchor(side, w, d, h);
    const door = this.outsideAnchors(w, d, h).find((item) => item.wall === side);
    if (door) return door;
    return { ...this.sideAnchor(side, w, d, h), width: 1 };
  }

  /** Deck size + cabin slot for a terrace (matches `addTerrace` placement, including sauna door nudge). */
  private terraceCabinPlacement(terrace: HouseTerrace, w: number, d: number, h: number) {
    if (terrace.building !== 'sauna' && terrace.building !== 'shed') return null;
    const door = this.terraceAnchor(terrace, w, d, h);
    const outward = this.outwardSign(door.wall);
    const full = terrace.span === 'full';
    const wallSpan = door.wall === 'front' || door.wall === 'back' ? w : d;
    const width = full
      ? wallSpan
      : Math.min(Math.max(door.width + 1.5, 2.4), Math.max(1.6, wallSpan - 0.3));
    const along = full ? 0 : this.terraceShift(door, width, w, d);
    const layout = terraceAdditionLayout({
      along,
      width,
      depth: terrace.depth,
      building: terrace.building,
      buildingSize: terrace.buildingSize,
      buildingPlacement: terrace.buildingPlacement,
      hotTub: terrace.hotTub
    });
    let cabin = layout.cabin;
    if (!cabin) return null;

    if (terrace.building === 'sauna') {
      const wallDoors = this.outsideAnchors(w, d, h).filter((a) => a.wall === door.wall);
      const cosR = Math.cos(-door.rotY);
      const sinR = Math.sin(-door.rotY);
      const doorsWithLocal = wallDoors.map((a) => {
        const dx = a.px + (a.doorX ?? 0) - door.px;
        const dz = a.pz - door.pz;
        const localAlong = dx * cosR - dz * sinR;
        return { localAlong };
      });
      if (doorsWithLocal.length > 0) {
        const initialBX = cabin.bX;
        const matching = doorsWithLocal.reduce((closest, item) => {
          if (!closest) return item;
          return Math.abs(item.localAlong - initialBX) < Math.abs(closest.localAlong - initialBX)
            ? item
            : closest;
        }, null as { localAlong: number } | null);
        if (matching && Math.abs(matching.localAlong - initialBX) <= width * 0.6) {
          const minBX = along - width / 2 + cabin.bW / 2;
          const maxBX = along + width / 2 - cabin.bW / 2;
          cabin = {
            ...cabin,
            bX: Math.min(maxBX, Math.max(minBX, matching.localAlong))
          };
        }
      }
    }

    return { door, outward, cabin, width, along };
  }

  /** Terrace local X/Z → house wall along-coordinate used by facade placement. */
  private terraceLocalToWallAlong(
    wall: OutsideAnchor['wall'],
    door: OutsideAnchor,
    localX: number,
    localZ = 0
  ) {
    const cos = Math.cos(door.rotY);
    const sin = Math.sin(door.rotY);
    const wx = door.px + localX * cos + localZ * sin;
    const wz = door.pz - localX * sin + localZ * cos;
    return wall === 'front' || wall === 'back' ? wx : wz;
  }

  /**
   * Exterior try-out lights: facade washers, door sconces, LED strips, garden bollards.
   * Fixture PointLights brighten as the sky goes dark (evening / moon mode).
   */
  private buildHouseLights(w: number, d: number, h: number) {
    this.fixtureLights = [];
    this.fixtureGlows = [];
    this.fixturePickMeshes = [];
    this.fixtureObjects.clear();
    const lights = parseHouseLights(this.currentConfig.houseLights ?? DEFAULT_HOUSE_LIGHTS);
    if (
      !lights.facadeLights
      && !lights.facadeUpDownLights
      && !lights.doorLight
      && !lights.ledStrips
      && !lights.terraceLights
      && !lights.gardenLights
    ) {
      if (this.selectedFixtureId) this.selectFixture(null);
      return;
    }

    const group = new THREE.Group();
    group.userData.outsideAddition = true;
    const housing = new THREE.MeshStandardMaterial({
      color: '#2a2a2a',
      roughness: 0.45,
      metalness: 0.35
    });
    const bollardMat = new THREE.MeshStandardMaterial({
      color: '#3f3f46',
      roughness: 0.55,
      metalness: 0.2
    });

    const ensureStep = (fixtureId: string, kind: FixturePowerKind = 'single') => {
      this.fixturePowerKinds.set(fixtureId, kind);
      if (!this.fixturePowerLevels.has(fixtureId)) {
        this.fixturePowerLevels.set(fixtureId, DEFAULT_FIXTURE_POWER_STEP);
      }
      return this.fixturePowerLevels.get(fixtureId)!;
    };

    const addGlow = (mesh: THREE.Mesh, base: number, fixtureId: string) => {
      this.fixtureGlows.push({ mesh, base, fixtureId });
    };

    const makeLensMat = (fixtureId: string, kind: FixturePowerKind = 'single') =>
      new THREE.MeshStandardMaterial({
        color: '#fff6e0',
        emissive: '#fff1c2',
        emissiveIntensity: fixtureEmissiveIntensity(
          0.55,
          this.nightGain,
          fixturePowerSpec(ensureStep(fixtureId, kind), kind).gain
        ),
        roughness: 0.35,
        metalness: 0.05
      });

    const makeLedMat = (fixtureId: string, kind: FixturePowerKind = 'single') =>
      new THREE.MeshStandardMaterial({
        color: '#f7fafc',
        emissive: '#ffe9a8',
        emissiveIntensity: fixtureEmissiveIntensity(
          0.9,
          this.nightGain,
          fixturePowerSpec(ensureStep(fixtureId, kind), kind).gain
        ),
        roughness: 0.4,
        metalness: 0.1
      });

    const clearSq = FIXTURE_CLEARANCE_M * FIXTURE_CLEARANCE_M;
    const placedWorld: { x: number; y: number; z: number }[] = [];
    const farFromFixtures = (x: number, y: number, z: number) =>
      placedWorld.every((p) => {
        const dx = p.x - x;
        const dy = p.y - y;
        const dz = p.z - z;
        return dx * dx + dy * dy + dz * dz >= clearSq;
      });
    const rememberFixture = (x: number, y: number, z: number) => {
      placedWorld.push({ x, y, z });
    };

    const markPickable = (mesh: THREE.Mesh, fixtureId: string) => {
      mesh.userData.fixtureId = fixtureId;
      mesh.userData.fixturePick = true;
      this.fixturePickMeshes.push(mesh);
    };

    const addFixtureLight = (
      x: number,
      y: number,
      z: number,
      base: number,
      fixtureId: string,
      distance = 5,
      powerKind: FixturePowerKind = 'single'
    ) => {
      const step = ensureStep(fixtureId, powerKind);
      const initialIntensity = fixtureLightIntensity(base, this.nightGain, fixturePowerSpec(step, powerKind).gain);
      const light = new THREE.PointLight(
        0xffe8b8,
        initialIntensity,
        // Keep the wash local so openings do not flood the floor plate.
        Math.min(distance, 4.2),
        2.2
      );
      light.visible = initialIntensity > 0.005;
      light.position.set(x, y, z);
      light.userData.baseIntensity = base;
      light.userData.fixtureId = fixtureId;
      light.userData.outsideAddition = true;
      setExteriorOnlyLightingLayer(light);
      group.add(light);
      this.fixtureLights.push(light);
    };

    let sconceSeq = 0;
    const addWallSconce = (
      x: number,
      y: number,
      z: number,
      rotY: number,
      outward: number,
      kind: string
    ) => {
      if (!farFromFixtures(x, y, z)) return false;
      const fixtureId = `${kind}-${sconceSeq++}`;
      ensureStep(fixtureId, 'single');
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.08), housing);
      body.position.set(x, y, z);
      body.rotation.y = rotY;
      body.castShadow = true;
      group.add(body);
      markPickable(body, fixtureId);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.05), makeLensMat(fixtureId));
      const ox = Math.sin(rotY) * outward * 0.05;
      const oz = Math.cos(rotY) * outward * 0.05;
      glass.position.set(x + ox, y, z + oz);
      glass.rotation.y = rotY;
      group.add(glass);
      markPickable(glass, fixtureId);
      addGlow(glass, 0.55, fixtureId);
      addFixtureLight(x + ox * 2, y - 0.02, z + oz * 2, 0.7, fixtureId, 6);
      rememberFixture(x, y, z);
      return true;
    };

    /** Compact up/down LED — two beams (default 2 × 8 W). */
    const addUpDownLed = (
      x: number,
      y: number,
      z: number,
      rotY: number,
      outward: number,
      kind: string
    ) => {
      if (!farFromFixtures(x, y, z)) return false;
      const fixtureId = `${kind}-${sconceSeq++}`;
      ensureStep(fixtureId, 'dual');
      const ox = Math.sin(rotY) * outward;
      const oz = Math.cos(rotY) * outward;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.07), housing);
      body.position.set(x, y, z);
      body.rotation.y = rotY;
      body.castShadow = true;
      group.add(body);
      markPickable(body, fixtureId);

      const lensGeo = new THREE.BoxGeometry(0.08, 0.035, 0.04);
      const topLens = new THREE.Mesh(lensGeo, makeLensMat(fixtureId, 'dual'));
      topLens.position.set(x + ox * 0.04, y + 0.07, z + oz * 0.04);
      topLens.rotation.y = rotY;
      group.add(topLens);
      markPickable(topLens, fixtureId);
      addGlow(topLens, 0.55, fixtureId);

      const botLens = new THREE.Mesh(lensGeo, makeLensMat(fixtureId, 'dual'));
      botLens.position.set(x + ox * 0.04, y - 0.07, z + oz * 0.04);
      botLens.rotation.y = rotY;
      group.add(botLens);
      markPickable(botLens, fixtureId);
      addGlow(botLens, 0.55, fixtureId);

      addFixtureLight(x + ox * 0.08, y + 0.14, z + oz * 0.08, 0.45, fixtureId, 5, 'dual');
      addFixtureLight(x + ox * 0.08, y - 0.14, z + oz * 0.08, 0.45, fixtureId, 5, 'dual');
      rememberFixture(x, y, z);
      return true;
    };

    const openingSpans = (wall: 'front' | 'back' | 'left' | 'right'): WallOpeningSpan[] =>
      this.wallOpenings(wall, w, d, h, 0.25).map((o) => ({ x: o.x, width: o.winW }));

    // Sauna/shed footprints block house-wall sconces; fixtures move onto cabin walls.
    const cabinSites: {
      site: NonNullable<ReturnType<HouseScene['terraceCabinPlacement']>>;
      terrace: HouseTerrace;
    }[] = [];
    const cabinBlocksByWall: Record<'front' | 'back' | 'left' | 'right', WallOpeningSpan[]> = {
      front: [],
      back: [],
      left: [],
      right: []
    };
    for (const terrace of this.currentConfig.terraces ?? []) {
      const site = this.terraceCabinPlacement(terrace, w, d, h);
      if (!site) continue;
      cabinSites.push({ site, terrace });
      const localBlock = cabinHouseWallBlock(site.cabin);
      cabinBlocksByWall[site.door.wall].push({
        x: this.terraceLocalToWallAlong(site.door.wall, site.door, localBlock.x),
        width: localBlock.width
      });
    }

    const placeFacadeFixtures = (
      addFn: (
        x: number,
        y: number,
        z: number,
        rotY: number,
        outward: number,
        kind: string
      ) => boolean,
      idPrefix: string
    ) => {
      const y = Math.min(h - 0.35, 2.15);
      const walls: {
        wall: 'front' | 'back' | 'left' | 'right';
        length: number;
        rotY: number;
        place: (along: number) => { x: number; z: number };
      }[] = [
        {
          wall: 'front',
          length: w,
          rotY: 0,
          place: (along) => ({ x: along, z: d / 2 + 0.04 })
        },
        {
          wall: 'back',
          length: w,
          rotY: Math.PI,
          place: (along) => ({ x: along, z: -d / 2 - 0.04 })
        },
        {
          wall: 'left',
          length: d,
          rotY: -Math.PI / 2,
          place: (along) => ({ x: -w / 2 - 0.04, z: along })
        },
        {
          wall: 'right',
          length: d,
          rotY: Math.PI / 2,
          place: (along) => ({ x: w / 2 + 0.04, z: along })
        }
      ];
      for (const side of walls) {
        const along = placeFacadeSconcesAlongWall({
          wallLength: side.length,
          openings: [...openingSpans(side.wall), ...cabinBlocksByWall[side.wall]],
          count: facadeSconceCountForWall(side.wall, side.length),
          clearance: FIXTURE_CLEARANCE_M,
          minSpacing: FIXTURE_CLEARANCE_M,
          endInset: FIXTURE_CLEARANCE_M
        });
        const outward = this.outwardSign(side.wall);
        for (const t of along) {
          const { x, z } = side.place(t);
          addFn(x, y, z, side.rotY, outward, `${idPrefix}-${side.wall}`);
        }
      }

      // Object-aware: put the blocked house-wall lights onto the cabin instead.
      const deckTop = 0.28;
      const cabinY = Math.min(h - 0.25, deckTop + 1.75);
      let cabinSeq = 0;
      for (const { site, terrace } of cabinSites) {
        const windowId = terrace.buildingWindow ?? 'standard';
        const windowPlacement = terrace.buildingWindowPlacement ?? 'yard';
        const hasWindow = windowId !== 'none' && windowPlacement !== 'none';
        const deckSideWall = site.cabin.isLeft ? 'right' : 'left';
        const deckSideBlocked =
          (hasWindow && (windowPlacement === 'side' || windowPlacement === 'both'))
          || terrace.buildingDoorWall === deckSideWall;
        const yardFaceBlocked =
          (hasWindow && (windowPlacement === 'yard' || windowPlacement === 'both'))
          || terrace.buildingDoorWall === 'yard'
          || terrace.buildingYardDoor === true;
        const locals = cabinExteriorLightLocals({
          bX: site.cabin.bX,
          bW: site.cabin.bW,
          bD: site.cabin.bD,
          outward: site.outward,
          isLeft: site.cabin.isLeft,
          deckSideBlocked,
          yardFaceBlocked
        });
        const cos = Math.cos(site.door.rotY);
        const sin = Math.sin(site.door.rotY);
        for (const local of locals) {
          const x = site.door.px + local.x * cos + local.z * sin;
          const z = site.door.pz - local.x * sin + local.z * cos;
          addFn(
            x,
            cabinY,
            z,
            site.door.rotY + local.rotYOffset,
            1,
            `${idPrefix}-cabin-${cabinSeq++}`
          );
        }
      }
    };

    if (lights.facadeUpDownLights) {
      placeFacadeFixtures(addUpDownLed, 'updown');
    } else if (lights.facadeLights) {
      placeFacadeFixtures(addWallSconce, 'facade');
    }

    if (lights.doorLight) {
      const doors = this.outsideAnchors(w, d, h);
      for (const door of doors) {
        const wallSpan = door.wall === 'front' || door.wall === 'back' ? w : d;
        const half = wallSpan / 2;
        const wallLo = -half + FIXTURE_CLEARANCE_M;
        const wallHi = half - FIXTURE_CLEARANCE_M;
        const spans = [...openingSpans(door.wall), ...cabinBlocksByWall[door.wall]];
        // World along-wall coord matching wallOpenings().
        const dx = door.doorX ?? 0;
        const doorAlong =
          door.wall === 'front' ? door.px + dx
            : door.wall === 'back' ? door.px - dx
              : door.wall === 'left' ? door.pz + dx
                : door.pz - dx;
        const beside = placeDoorSconceBeside(
          doorAlong,
          door.width,
          wallLo,
          wallHi,
          spans,
          FIXTURE_CLEARANCE_M
        );
        if (beside == null) continue;

        const outward = this.outwardSign(door.wall);
        const y = Math.min(Math.max((door.head ?? 2.2) - 0.35, 1.7), h - 0.25);
        let x = 0;
        let z = 0;
        if (door.wall === 'front') {
          x = beside;
          z = d / 2 + 0.04;
        } else if (door.wall === 'back') {
          x = beside;
          z = -d / 2 - 0.04;
        } else if (door.wall === 'left') {
          x = -w / 2 - 0.04;
          z = beside;
        } else {
          x = w / 2 + 0.04;
          z = beside;
        }
        addWallSconce(x, y, z, door.rotY, outward, `door-${door.wall}`);
      }
    }

    if (lights.ledStrips) {
      const stripY = Math.min(h - 0.08, 2.45);
      const eaveId = 'led-eave-0';
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(1.2, w * 0.55), 0.02, 0.04),
        makeLedMat(eaveId)
      );
      strip.position.set(0, stripY, d / 2 + 0.06);
      group.add(strip);
      markPickable(strip, eaveId);
      addGlow(strip, 0.9, eaveId);
      addFixtureLight(0, stripY - 0.05, d / 2 + 0.2, 0.45, eaveId, 7);
      if (this.currentConfig.doorCanopy) {
        const doors = this.outsideAnchors(w, d, h);
        let canopySeq = 0;
        for (const door of doors) {
          if (door.itemId === 'SKJUTDORR' || door.itemId === 'SKJUTDORR3') continue;
          const outward = this.outwardSign(door.wall);
          const cos = Math.cos(door.rotY);
          const sin = Math.sin(door.rotY);
          const along = door.doorX ?? 0;
          const cx = door.px + along * cos + sin * outward * 0.45;
          const cz = door.pz - along * sin + cos * outward * 0.45;
          const canopyId = `led-canopy-${canopySeq++}`;
          const canopyStrip = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.9, door.width + 0.3), 0.015, 0.03),
            makeLedMat(canopyId)
          );
          canopyStrip.position.set(cx, (door.head ?? 2.2) + 0.05, cz);
          canopyStrip.rotation.y = door.rotY;
          group.add(canopyStrip);
          markPickable(canopyStrip, canopyId);
          addGlow(canopyStrip, 0.9, canopyId);
          addFixtureLight(cx, (door.head ?? 2.2) - 0.05, cz, 0.35, canopyId, 4);
        }
      }
    }

    if (lights.terraceLights) {
      const terraces = this.currentConfig.terraces ?? [];
      const deckTop = 0.28;
      const boardT = 0.028;
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#c5c8cc',
        roughness: 0.35,
        metalness: 0.65
      });
      const fullSides = new Set(
        terraces.filter((item) => item.span === 'full').map((item) => item.side)
      );
      let deckSeq = 0;
      for (const terrace of terraces) {
        const door = this.terraceAnchor(terrace, w, d, h);
        const outward = this.outwardSign(door.wall);
        const full = terrace.span === 'full';
        const wallSpan = door.wall === 'front' || door.wall === 'back' ? w : d;
        const width = full
          ? wallSpan
          : Math.min(Math.max(door.width + 1.5, 2.4), Math.max(1.6, wallSpan - 0.3));
        const along = full ? 0 : this.terraceShift(door, width, w, d);
        let openLeft = true;
        let openRight = true;
        if (full) {
          if (terrace.side === 'front') {
            openLeft = !fullSides.has('left');
            openRight = !fullSides.has('right');
          } else if (terrace.side === 'back') {
            openLeft = !fullSides.has('right');
            openRight = !fullSides.has('left');
          } else if (terrace.side === 'left') {
            openLeft = !fullSides.has('back');
            openRight = !fullSides.has('front');
          } else if (terrace.side === 'right') {
            openLeft = !fullSides.has('front');
            openRight = !fullSides.has('back');
          }
        }
        const locals = terraceDeckLightLocals({
          width,
          depth: terrace.depth,
          along,
          outward,
          openLeft,
          openRight
        });
        const cos = Math.cos(door.rotY);
        const sin = Math.sin(door.rotY);
        const toWorld = (lx: number, lz: number) => ({
          x: door.px + lx * cos + lz * sin,
          z: door.pz - lx * sin + lz * cos
        });

        for (const local of locals) {
          const { x, z } = toWorld(local.x, local.z);
          const y = deckTop + 0.002;
          if (!farFromFixtures(x, y, z)) continue;
          const fixtureId = `terrace-deck-${deckSeq++}`;
          ensureStep(fixtureId, 'single');
          const ring = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20),
            ringMat
          );
          ring.position.set(x, y, z);
          ring.castShadow = true;
          group.add(ring);
          markPickable(ring, fixtureId);
          const lens = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 0.008, 20),
            makeLensMat(fixtureId)
          );
          lens.position.set(x, y + 0.004, z);
          group.add(lens);
          markPickable(lens, fixtureId);
          addGlow(lens, 0.7, fixtureId);
          // Emissive lens glows on every deck LED; pool hardware PointLights (1 per 4 LEDs) to keep night FPS high
          if (deckSeq % 4 === 1) {
            addFixtureLight(x, y + 0.08, z, 0.45, fixtureId, 4.2);
          }
          rememberFixture(x, y, z);
        }

        // Warm rim strip under the outer edge (like a lit terrace step).
        const rimId = `terrace-rim-${terrace.side}`;
        ensureStep(rimId, 'single');
        const rimLocalX = along;
        const rimLocalZ = outward * (terrace.depth - 0.02);
        const rimWorld = toWorld(rimLocalX, rimLocalZ);
        const rimStrip = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.8, width - 0.12), 0.012, 0.03),
          makeLedMat(rimId)
        );
        rimStrip.position.set(rimWorld.x, deckTop - boardT - 0.02, rimWorld.z);
        rimStrip.rotation.y = door.rotY;
        group.add(rimStrip);
        markPickable(rimStrip, rimId);
        addGlow(rimStrip, 0.9, rimId);
        addFixtureLight(rimWorld.x, deckTop - 0.05, rimWorld.z, 0.3, rimId, 4);
      }
    }

    if (lights.gardenLights) {
      const standOff = FIXTURE_CLEARANCE_M + 0.05;
      const posts = [
        { x: -w / 2 - standOff, z: d / 2 + standOff + 0.55 },
        { x: w / 2 + standOff, z: d / 2 + standOff + 0.55 },
        { x: -w / 2 + Math.max(standOff, 0.8), z: d / 2 + standOff + 1.55 },
        { x: w / 2 - Math.max(standOff, 0.8), z: d / 2 + standOff + 1.55 }
      ];
      let gardenSeq = 0;
      for (const post of posts) {
        if (!farFromFixtures(post.x, 0.72, post.z)) continue;
        const fixtureId = `garden-${gardenSeq++}`;
        ensureStep(fixtureId);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.7, 8), bollardMat);
        stem.position.set(post.x, 0.35, post.z);
        stem.castShadow = true;
        group.add(stem);
        markPickable(stem, fixtureId);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), makeLensMat(fixtureId));
        cap.position.set(post.x, 0.72, post.z);
        group.add(cap);
        markPickable(cap, fixtureId);
        addGlow(cap, 0.55, fixtureId);
        addFixtureLight(post.x, 0.75, post.z, 0.55, fixtureId, 5);
        rememberFixture(post.x, 0.72, post.z);
      }
    }

    this.applyHouseLightEdits(group);
    this.wallsGroup.add(group);
  }

  private buildOutsideAdditions(w: number, d: number, h: number) {
    const canopyOn = Boolean(this.currentConfig.doorCanopy);
    const terraces = this.currentConfig.terraces ?? [];
    if (!canopyOn && !terraces.length) return;

    const found = this.outsideAnchors(w, d, h);
    const doors = found.length ? found : [this.fallbackDoor(d)];
    const timber = new THREE.MeshStandardMaterial({ color: '#e7d3b0', roughness: 0.62, metalness: 0.02 });
    const roofMat = this.roofSurfaceMaterial();
    const deckMat = new THREE.MeshStandardMaterial({ color: '#b7b2a8', roughness: 0.78, metalness: 0.02 });
    const deckAlt = new THREE.MeshStandardMaterial({ color: '#a39e94', roughness: 0.82, metalness: 0.02 });
    if (canopyOn) {
      for (const door of doors) {
        if (door.itemId === 'SKJUTDORR' || door.itemId === 'SKJUTDORR3') continue;
        const wallAnchor = this.sideAnchor(door.wall, w, d, h);
        const cosR = Math.cos(-wallAnchor.rotY);
        const sinR = Math.sin(-wallAnchor.rotY);
        const dx = door.px + (door.doorX ?? 0) - wallAnchor.px;
        const dz = door.pz - wallAnchor.pz;
        const doorAlong = dx * cosR - dz * sinR;
        const wallSpan = door.wall === 'front' || door.wall === 'back' ? w : d;
        const wallDoorsAlong = doors
          .filter((dItem) => dItem.wall === door.wall)
          .map((dItem) => {
            const dX = dItem.px + (dItem.doorX ?? 0) - wallAnchor.px;
            const dZ = dItem.pz - wallAnchor.pz;
            return dX * cosR - dZ * sinR;
          });

        if (
          isDoorCoveredByAddition({
            doorWall: door.wall,
            doorAlong,
            doorWidth: door.width,
            wallSpan,
            terraces,
            wallDoorsAlong
          })
        ) {
          continue;
        }

        this.addDoorCanopy(door, timber, roofMat);
      }
    }
    const fullSides = new Set(terraces.filter((item) => item.span === 'full').map((item) => item.side));

    for (const terrace of terraces) {
      let openLeft = true;
      let openRight = true;
      if (terrace.span === 'full') {
        if (terrace.side === 'front') {
          openLeft = !fullSides.has('left');
          openRight = !fullSides.has('right');
        } else if (terrace.side === 'back') {
          openLeft = !fullSides.has('right');
          openRight = !fullSides.has('left');
        } else if (terrace.side === 'left') {
          openLeft = !fullSides.has('back');
          openRight = !fullSides.has('front');
        } else if (terrace.side === 'right') {
          openLeft = !fullSides.has('front');
          openRight = !fullSides.has('back');
        }
      }
      this.addTerrace(
        this.terraceAnchor(terrace, w, d, h),
        deckMat,
        deckAlt,
        timber,
        roofMat,
        terrace,
        w,
        d,
        openLeft,
        openRight
      );
    }
    this.addTerraceCorners(terraces, deckMat, deckAlt, timber, w, d);
  }

  private frontOpenings(w: number, h: number, base: number) {
    return this.wallOpenings('front', w, this.currentConfig.depthMm / 1000, h, base);
  }

  /** Openings along a wall. `x` is the position along that wall: world X on the front and back, world Z on the sides. */
  private wallOpenings(
    wall: 'front' | 'back' | 'left' | 'right',
    w: number,
    d: number,
    h: number,
    base: number
  ) {
    const isFrontBack = wall === 'front' || wall === 'back';
    const lowerCount = this.panelCountForWall(wall, w, d, false);
    const upperCount = this.panelCountForWall(wall, w, d, true);
    const endInset = 0.025 - 0.008;
    const length = isFrontBack ? w : d - endInset * 2;
    const isPulpet = this.currentConfig.roofType === 'pulpettak';
    const isFlackt = this.currentConfig.roofType === 'flackt';
    const widthFall = this.roofFallsAlongWidth();
    const fallSign = this.pulpetFallSign();
    const pitchRad = this.pulpetPitchRad();
    const flacktDrop = isFlackt ? (d / 2) * Math.tan((2 * Math.PI) / 180) : 0;
    const highH = isFlackt ? h + flacktDrop : h;
    const lowH = isPulpet
      ? Math.max(h - Math.tan(pitchRad) * (widthFall ? w : d), 2.4)
      : (isFlackt ? h - flacktDrop : h);
    const frontH = widthFall ? (highH + lowH) / 2 : (isPulpet && fallSign < 0 ? lowH : highH);
    const rearH = widthFall ? (highH + lowH) / 2 : (isPulpet && fallSign < 0 ? highH : lowH);
    const westH = widthFall ? (fallSign > 0 ? lowH : highH) : (highH + lowH) / 2;
    const eastH = widthFall ? (fallSign > 0 ? highH : lowH) : (highH + lowH) / 2;
    const yMid = (highH + lowH) / 2;
    const belt = this.beltRise(h);
    const hasAnyUpperSlot = Array.from(
      { length: upperCount },
      (_, idx) => Boolean(this.currentConfig.wallSlots[`${wall}-${idx}u`])
    ).some(Boolean);
    const openings: { x: number; winW: number; winH: number; winY: number; sill: number; head: number }[] = [];

    const centerAndHeight = (p: number, panelW: number) => {
      let center = 0;
      let panelWallH = frontH - base;
      if (wall === 'front') {
        center = -w / 2 + (p + 0.5) * panelW;
        panelWallH = widthFall
          ? this.sidePanelHeight(w, h, lowH, yMid, fallSign * pitchRad, center, base)
          : frontH - base;
      } else if (wall === 'back') {
        center = w / 2 - (p + 0.5) * panelW;
        panelWallH = widthFall
          ? this.sidePanelHeight(w, h, lowH, yMid, fallSign * pitchRad, center, base)
          : rearH - base;
      } else if (wall === 'left') {
        center = d / 2 - endInset - (p + 0.5) * panelW;
        panelWallH = widthFall
          ? westH - base
          : this.sidePanelHeight(d, h, lowH, yMid, fallSign * pitchRad, center, base);
      } else {
        center = -d / 2 + endInset + (p + 0.5) * panelW;
        panelWallH = widthFall
          ? eastH - base
          : this.sidePanelHeight(d, h, lowH, yMid, fallSign * pitchRad, center, base);
      }
      return { center, panelWallH };
    };

    const collectBandOpenings = (bandUpper: boolean, count: number) => {
      const panelW = length / count;
      for (let p = 0; p < count; p++) {
        const { center, panelWallH } = centerAndHeight(p, panelW);
        const lowerH = Math.min(belt, panelWallH);
        const upperExistsHere = lowerCount === upperCount
          ? Boolean(this.currentConfig.wallSlots[`${wall}-${p}u`])
          : hasAnyUpperSlot;
        const split = upperExistsHere && panelWallH > belt + 0.4 && !this.interiorCut();
        if (bandUpper && !split) continue;
        const band = bandUpper
          ? { id: `${wall}-${p}u`, upper: true, panelH: panelWallH - lowerH, panelBase: base + lowerH }
          : { id: `${wall}-${p}`, upper: false, panelH: split ? lowerH : panelWallH, panelBase: base };
        const slot = this.currentConfig.wallSlots[band.id];
        const rhythmPanes = this.windowRhythmOpeningsForPanel(
          wall,
          p,
          panelW,
          band.panelH,
          band.panelBase,
          count,
          band.upper
        );
        if (rhythmPanes.length) {
          const slope = this.alongWallSlope(wall);
          // One world opening per pane centre — skip cut-only halves so framing is not doubled.
          for (const pane of rhythmPanes) {
            if (!pane.drawFeature) continue;
            const fit = openingClearOfRoof(pane.opening, band.panelH, slope, {
              pinSill: false,
              minHeight: 0.28
            });
            const local = fit.x ?? 0;
            const x = wall === 'front' || wall === 'left' ? center + local : center - local;
            openings.push({
              x,
              winW: fit.winW,
              winH: fit.winH,
              winY: fit.winY,
              sill: fit.sill,
              head: fit.head
            });
          }
          continue;
        }
        if (slot?.coveredBy && this.currentConfig.wallSlots[slot.coveredBy]?.windowRhythm) {
          continue;
        }
        if (!slot || (slot.type !== 'door' && slot.type !== 'window')) continue;
        const wide = band.upper
          ? null
          : this.wideOpeningForPanel(wall, p, panelW, band.panelH, band.panelBase);
        if (wide) {
          if (wide.drawDoor) {
            const slope = this.alongWallSlope(wall);
            const fit = openingClearOfRoof(wide, band.panelH, slope, { pinSill: true, minHeight: 0.9 });
            const local = fit.x ?? 0;
            const x = wall === 'front' || wall === 'left' ? center + local : center - local;
            openings.push({ x, winW: fit.winW, winH: fit.winH, winY: fit.winY, sill: fit.sill, head: fit.head });
          }
          continue;
        }
        // Rhythm host alone would otherwise place a single centred pane — skip; rhythm branch above owns it.
        if (slot.windowRhythm) continue;
        const lower = lowerCount === upperCount ? this.currentConfig.wallSlots[`${wall}-${p}`] : undefined;
        const aboveDoor = Boolean(
          band.upper
          && (slot.itemId === 'standard-single' || slot.itemId === OVERLIGHT)
          && lower?.type === 'door'
          && lower.itemId !== 'SKJUTDORR'
          && lower.itemId !== 'SKJUTDORR3'
        );
        const cornerSide = this.cornerSideForPanel(wall, p, count);
        const facadeTop = this.concreteFacade(wall)
          ? (this.currentConfig.concreteHeightMm ?? 2500) / 1000
          : null;
        const px = (wall === 'front' || wall === 'back') ? center : 0;
        const pz = (wall === 'left' || wall === 'right') ? center : 0;
        const facadeSpan = facadeTop == null ? null : this.concreteSpanLocal(wall, px, pz, panelW);
        const fitted = this.fittedOpening(slot.type, slot.itemId, band.upper, panelW, band.panelH, band.panelBase, aboveDoor, cornerSide, facadeSpan);
        const slope = band.upper || !split ? this.alongWallSlope(wall) : 0;
        const cleared = openingClearOfRoof(fitted, band.panelH, slope, {
          pinSill: slot.type === 'door',
          minHeight: slot.type === 'door' ? 0.9 : 0.28
        });
        const fit = this.resolveWindowOpening(cleared, slot, panelW, band.panelH, cornerSide, facadeSpan, band.upper, slope, false);
        const ox = fit.x ?? 0;
        const worldX = (wall === 'front' || wall === 'left') ? center + ox : center - ox;
        openings.push({
          winW: fit.winW,
          winH: fit.winH,
          winY: fit.winY,
          sill: fit.sill,
          head: fit.head,
          x: worldX
        });
      }
    };

    collectBandOpenings(false, lowerCount);
    collectBandOpenings(true, upperCount);
    return openings;
  }

  private fillStudGaps(
    alongPos: number,
    fixed: number,
    base: number,
    wallTop: number,
    blocked: { sill: number; head: number }[],
    studThick: number,
    studDepth: number,
    mat: THREE.Material,
    along: 'x' | 'z' = 'x'
  ) {
    const place = (height: number, y: number) => {
      const stud = new THREE.Mesh(
        along === 'x'
          ? new THREE.BoxGeometry(studThick, height, studDepth)
          : new THREE.BoxGeometry(studDepth, height, studThick),
        mat
      );
      stud.position.set(along === 'x' ? alongPos : fixed, y, along === 'z' ? alongPos : fixed);
      stud.castShadow = true;
      stud.userData.framingStep = 4;
      stud.userData.framingNameSv = 'Kortregel / passregel';
      stud.userData.framingNameEn = 'Cripple Stud / Blocking';
      stud.userData.dimension = `${Math.round(studThick * 1000)}×${Math.round(studDepth * 1000)} mm C24`;
      this.framingGroup.add(stud);
    };
    const spans = [...blocked].sort((a, b) => a.sill - b.sill);
    let cursor = base + studThick;
    const top = wallTop - studThick;
    for (const span of spans) {
      const gap = Math.min(span.sill, top) - cursor;
      if (gap > 0.05) place(gap, cursor + gap / 2);
      cursor = Math.max(cursor, span.head);
    }
    const tail = top - cursor;
    if (tail > 0.05) place(tail, cursor + tail / 2);
  }

  private addOpeningCasing(
    parent: THREE.Group,
    opening: { winW: number; winH: number; winY: number; x?: number; casingSide?: number },
    kind: 'door' | 'window',
    material: THREE.Material,
    cornerSide?: CornerSide,
    panelWidth?: number,
    facadeSpan?: { from: number; to: number } | null,
    slope = 0,
    panelHeight?: number
  ) {
    const { winW, winH, winY } = opening;
    const shift = opening.x ?? 0;
    const customSide = opening.casingSide;
    const side = customSide ?? (kind === 'door' ? 0.1 : 0.09);
    const headH = kind === 'door' ? 0.1 : 0.085;
    const sillH = kind === 'door' ? 0 : 0.065;
    const sillEar = customSide ? 0.01 : 0.02;
    const depth = 0.038;
    const z = 0.032;
    const sideTop = winY + winH / 2;
    const sideBottom = winY - winH / 2 - sillH;
    const sideH = sideTop - sideBottom;
    const sideY = (sideTop + sideBottom) / 2;
    const boards: { x: number; y: number; w: number; h: number; d: number; z: number }[] = [
      { x: shift - (winW / 2 + side / 2), y: sideY, w: side, h: sideH, d: depth, z },
      { x: shift + winW / 2 + side / 2, y: sideY, w: side, h: sideH, d: depth, z },
      { x: shift, y: winY + winH / 2 + headH / 2, w: winW + side * 2, h: headH, d: depth, z }
    ];
    if (kind === 'window') {
      boards.push({
        x: shift,
        y: winY - winH / 2 - sillH / 2,
        w: winW + side * 2 + sillEar * 2,
        h: sillH,
        d: depth + 0.01,
        z: z + 0.004
      });
    }

    const pw = panelWidth ?? (winW + side * 2 + 0.1);
    const cornerClearance = 0.165;
    let minX = (cornerSide === 'left' || cornerSide === 'both') ? -pw / 2 + cornerClearance : -pw / 2 + 0.02;
    let maxX = (cornerSide === 'right' || cornerSide === 'both') ? pw / 2 - cornerClearance : pw / 2 - 0.02;

    if (facadeSpan) {
      const half = pw / 2;
      if (facadeSpan.from > -half + 0.08) {
        maxX = Math.min(maxX, facadeSpan.from - 0.01);
      } else if (facadeSpan.to < half - 0.08) {
        minX = Math.max(minX, facadeSpan.to + 0.01);
      }
    }

    const halfH = panelHeight != null && panelHeight > 0 ? panelHeight / 2 : null;
    const clampToRoof = halfH != null && Math.abs(slope) > 1e-6;

    for (const board of boards) {
      let bLeft = board.x - board.w / 2;
      let bRight = board.x + board.w / 2;
      if (bLeft < minX) bLeft = minX;
      if (bRight > maxX) bRight = maxX;
      const w = bRight - bLeft;
      if (w < 0.02) continue;
      const x = (bLeft + bRight) / 2;
      let bBottom = board.y - board.h / 2;
      let bTop = board.y + board.h / 2;
      if (clampToRoof) {
        const roofLimit = halfH! + Math.min(bLeft * slope, bRight * slope) - 0.02;
        if (bTop > roofLimit) bTop = roofLimit;
        if (bTop - bBottom < 0.02) continue;
      }
      const h = bTop - bBottom;
      const y = (bTop + bBottom) / 2;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, board.d), material);
      mesh.position.set(x, y, board.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = {
        ...parent.userData,
        panelGroup: parent,
        paintTarget: 'frame',
        connectedSaunaDoorCasing: kind === 'door'
      };
      parent.add(mesh);
      this.interactivePanels.push(mesh);
    }
  }

  private cornerTrimSize() {
    return { face: 0.145, thick: 0.042 };
  }

  /** Vertical wood boards covering each outside corner. The belt stops against them. */
  private addCornerBoards(
    w: number,
    d: number,
    frontH: number,
    rearH: number,
    baseElev: number,
    material: THREE.Material,
    westH?: number,
    eastH?: number
  ) {
    const { face, thick } = this.cornerTrimSize();
    const sideFace = Math.max(0.05, face - thick);
    const west = westH ?? null;
    const east = eastH ?? null;
    const corners = [
      { x: -1, z: 1, top: west ?? frontH },
      { x: 1, z: 1, top: east ?? frontH },
      { x: -1, z: -1, top: west ?? rearH },
      { x: 1, z: -1, top: east ?? rearH }
    ];
    for (const corner of corners) {
      const { top, x, z } = corner;
      const foot = baseElev;
      const height = top - foot;
      if (height < 0.05) continue;
      const y = foot + height / 2;
      const alongFront = new THREE.Mesh(new THREE.BoxGeometry(face, height, thick), material);
      alongFront.position.set(x * (w / 2 + thick - face / 2), y, z * (d / 2 + thick / 2));
      const alongSide = new THREE.Mesh(new THREE.BoxGeometry(thick, height, sideFace), material);
      alongSide.position.set(x * (w / 2 + thick / 2), y, z * (d / 2 - sideFace / 2));
      for (const board of [alongFront, alongSide]) {
        this.writeSingleBoardUvs(board.geometry, y);
        board.castShadow = true;
        board.receiveShadow = true;
        board.userData = { paintTarget: 'corner' };
        this.wallsGroup.add(board);
        this.interactivePanels.push(board);
      }
    }
  }

  private addSlopedCladding(
    parent: THREE.Group,
    panelWidth: number,
    panelHeight: number,
    slope: number,
    claddingThick: number,
    material: THREE.Material,
    userData: Record<string, unknown>,
    openings: { winW: number; winH: number; winY: number; x?: number }[] | { winW: number; winH: number; winY: number; x?: number } | null,
    facadeTop: number | null = null
  ) {
    const halfW = panelWidth / 2;
    const halfH = panelHeight / 2;
    const cut = facadeTop == null ? -halfH : facadeTop - parent.position.y;
    const bottomY = Math.max(-halfH, cut);
    if (halfH - bottomY < 0.01) return null;
    const topAt = (x: number) => halfH + x * slope;
    const shape = new THREE.Shape();
    shape.moveTo(-halfW, bottomY);
    shape.lineTo(halfW, bottomY);
    shape.lineTo(halfW, topAt(halfW));
    shape.lineTo(-halfW, topAt(-halfW));
    shape.closePath();
    const list = !openings ? [] : Array.isArray(openings) ? openings : [openings];
    for (const opening of list) {
      const cx = opening.x ?? 0;
      const left = Math.max(-halfW, cx - opening.winW / 2);
      const right = Math.min(halfW, cx + opening.winW / 2);
      if (right - left <= 0.02) continue;
      const clamped = clampRectHoleToSlopedRoof(
        left,
        right,
        Math.max(bottomY, opening.winY - opening.winH / 2),
        opening.winY + opening.winH / 2,
        panelHeight,
        slope
      );
      if (!clamped) continue;
      const hole = new THREE.Path();
      hole.moveTo(left, clamped.bottom);
      hole.lineTo(left, clamped.top);
      hole.lineTo(right, clamped.top);
      hole.lineTo(right, clamped.bottom);
      hole.closePath();
      shape.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: claddingThick, bevelEnabled: false });
    geo.translate(0, 0, -claddingThick / 2);
    this.writeMetreUvs(geo, parent.position.y);
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = userData;
    parent.add(mesh);
    this.interactivePanels.push(mesh);
    return mesh;
  }

  private addSolidCladding(
    parent: THREE.Group,
    panelWidth: number,
    panelHeight: number,
    claddingThick: number,
    material: THREE.Material,
    userData: Record<string, unknown>,
    facadeTop: number | null = null,
    facadeSpan: { from: number; to: number } | null = null
  ) {
    const halfW = panelWidth / 2;
    const halfH = panelHeight / 2;
    const cut = facadeTop == null || facadeSpan == null ? -halfH : facadeTop - parent.position.y;
    const pieces = this.facadeCladdingPieces(halfW, halfH, cut, facadeSpan);
    let first: THREE.Mesh | null = null;
    if (pieces.length === 0) {
      const hitGeo = new THREE.PlaneGeometry(panelWidth, panelHeight);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(0, 0, claddingThick / 2);
      hitMesh.userData = userData;
      parent.add(hitMesh);
      this.interactivePanels.push(hitMesh);
      return hitMesh;
    }
    for (const piece of pieces) {
      const panelGeo = new THREE.BoxGeometry(piece.w, piece.h, claddingThick);
      this.writeMetreUvs(panelGeo, parent.position.y + piece.y);
      const panelMesh = new THREE.Mesh(panelGeo, material);
      panelMesh.position.set(piece.x, piece.y, 0);
      panelMesh.castShadow = true;
      panelMesh.receiveShadow = true;
      panelMesh.userData = userData;
      parent.add(panelMesh);
      this.interactivePanels.push(panelMesh);
      first ??= panelMesh;
    }
    return first;
  }

  /** Cladding rectangles. On the concrete span, boards start at the concrete top. */
  private facadeCladdingPieces(
    halfW: number,
    halfH: number,
    cut: number,
    span: { from: number; to: number } | null
  ) {
    const along = span
      ? [
          { from: -halfW, to: span.from, clip: false },
          { from: span.from, to: span.to, clip: true },
          { from: span.to, to: halfW, clip: false }
        ]
      : [{ from: -halfW, to: halfW, clip: cut > -halfH }];
    const pieces: { x: number; y: number; w: number; h: number }[] = [];
    for (const part of along) {
      if (part.to - part.from < 0.01) continue;
      const bottom = part.clip ? Math.max(-halfH, cut) : -halfH;
      if (halfH - bottom < 0.01) continue;
      pieces.push({
        x: (part.from + part.to) / 2,
        y: (halfH + bottom) / 2,
        w: part.to - part.from,
        h: halfH - bottom
      });
    }
    return pieces;
  }

  private addCladdingAroundOpening(
    parent: THREE.Group,
    panelWidth: number,
    panelHeight: number,
    claddingThick: number,
    material: THREE.Material,
    opening: { winW: number; winH: number; winY: number; x?: number },
    userData: Record<string, unknown>,
    facadeTop: number | null = null,
    facadeSpan: { from: number; to: number } | null = null
  ) {
    return this.addCladdingAroundOpenings(
      parent,
      panelWidth,
      panelHeight,
      claddingThick,
      material,
      [opening],
      userData,
      facadeTop,
      facadeSpan
    );
  }

  /**
   * Punch every opening that intersects this bay. Seam-crossing rhythm panes
   * contribute a clipped hole on each neighbour so cladding does not fill the slit.
   */
  private addCladdingAroundOpenings(
    parent: THREE.Group,
    panelWidth: number,
    panelHeight: number,
    claddingThick: number,
    material: THREE.Material,
    openings: { winW: number; winH: number; winY: number; x?: number }[],
    userData: Record<string, unknown>,
    facadeTop: number | null = null,
    facadeSpan: { from: number; to: number } | null = null
  ) {
    const half = panelWidth / 2;
    const halfH = panelHeight / 2;
    type Hole = { left: number; right: number; bottom: number; top: number };
    const holes: Hole[] = [];
    for (const opening of openings) {
      const cx = opening.x ?? 0;
      const left = Math.max(-half, cx - opening.winW / 2);
      const right = Math.min(half, cx + opening.winW / 2);
      if (right - left < 0.01) continue;
      holes.push({
        left,
        right,
        bottom: opening.winY - opening.winH / 2,
        top: opening.winY + opening.winH / 2
      });
    }
    holes.sort((a, b) => a.left - b.left);

    const boards: { x: number; y: number; w: number; h: number }[] = [];
    if (holes.length === 0) {
      boards.push({ x: 0, y: 0, w: panelWidth, h: panelHeight });
    } else {
      const rawEdges = [-half, ...holes.flatMap((h) => [h.left, h.right]), half].sort((a, b) => a - b);
      const edges: number[] = [];
      for (const v of rawEdges) {
        if (!edges.length || Math.abs(v - edges[edges.length - 1]!) > 1e-6) edges.push(v);
      }
      for (let i = 0; i < edges.length - 1; i += 1) {
        const from = edges[i]!;
        const to = edges[i + 1]!;
        if (to - from < 0.01) continue;
        const mid = (from + to) / 2;
        const hole = holes.find((h) => mid > h.left - 1e-6 && mid < h.right + 1e-6);
        if (!hole) {
          boards.push({ x: mid, y: 0, w: to - from, h: panelHeight });
          continue;
        }
        const bottomH = hole.bottom + halfH;
        if (bottomH > 0.01) {
          boards.push({ x: mid, y: -halfH + bottomH / 2, w: to - from, h: bottomH });
        }
        const topH = halfH - hole.top;
        if (topH > 0.01) {
          boards.push({ x: mid, y: hole.top + topH / 2, w: to - from, h: topH });
        }
      }
    }

    const cut = facadeTop == null || facadeSpan == null ? null : facadeTop - parent.position.y;
    const visible = cut == null || facadeSpan == null ? boards : boards.flatMap((board) => {
      const top = board.y + board.h / 2;
      const boardLeft = board.x - board.w / 2;
      const boardRight = board.x + board.w / 2;
      const span = facadeSpan ?? { from: boardLeft, to: boardRight };
      const slices = [
        { from: boardLeft, to: Math.min(boardRight, span.from), clip: false },
        { from: Math.max(boardLeft, span.from), to: Math.min(boardRight, span.to), clip: true },
        { from: Math.max(boardLeft, span.to), to: boardRight, clip: false }
      ];
      return slices.flatMap((slice) => {
        if (slice.to - slice.from < 0.01) return [];
        const kept = slice.clip ? Math.max(board.y - board.h / 2, cut) : board.y - board.h / 2;
        if (top - kept < 0.01) return [];
        return [{ x: (slice.from + slice.to) / 2, y: (top + kept) / 2, w: slice.to - slice.from, h: top - kept }];
      });
    });

    let first: THREE.Mesh | null = null;
    if (visible.length === 0) {
      const hitGeo = new THREE.PlaneGeometry(panelWidth, panelHeight);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(0, 0, claddingThick / 2);
      hitMesh.userData = userData;
      parent.add(hitMesh);
      this.interactivePanels.push(hitMesh);
      return hitMesh;
    }
    for (const board of visible) {
      const piece = new THREE.BoxGeometry(board.w, board.h, claddingThick);
      this.writeMetreUvs(piece, parent.position.y + board.y);
      const mesh = new THREE.Mesh(piece, material);
      mesh.position.set(board.x, board.y, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = userData;
      parent.add(mesh);
      this.interactivePanels.push(mesh);
      first ??= mesh;
    }
    return first ?? this.addSolidCladding(parent, panelWidth, panelHeight, claddingThick, material, userData);
  }

  private buildDrywallBand(
    band: { slotId: string; height: number; base: number; upper: boolean; reachesRoof: boolean },
    px: number,
    pz: number,
    rotY: number,
    panelWidth: number,
    slope: number,
    openings: { winW: number; winH: number; winY: number; x?: number }[] | { winW: number; winH: number; winY: number; x?: number } | null,
    isDoor: boolean,
    isGate = false
  ) {
    const drywallGroup = new THREE.Group();
    drywallGroup.position.set(px, band.base + band.height / 2, pz);
    drywallGroup.rotation.y = rotY;

    const claddingThick = 0.025;
    const studDepth = this.exteriorStudDepthM();
    const drywallThick = 0.013;
    // Finished drywall face sits on the inside face of the 145mm timber studs
    const dz = -(claddingThick / 2 + studDepth + drywallThick / 2);

    const gateOpening = isGate
      ? { winW: panelWidth * 0.9, winH: band.height * 0.85, winY: -band.height / 2 + (band.height * 0.85) / 2 }
      : null;
    const list = !openings
      ? []
      : Array.isArray(openings)
        ? openings
        : [openings];
    const effectiveOpenings = list.length ? list : gateOpening ? [gateOpening] : [];
    const effectiveDoor = isDoor || isGate;

    const sloped = band.reachesRoof && Math.abs(slope) > 0.0001;
    if (sloped) {
      this.addSlopedDrywall(drywallGroup, panelWidth, band.height, slope, drywallThick, dz, this.drywallMat, effectiveOpenings, effectiveDoor);
    } else if (effectiveOpenings.length) {
      this.addDrywallAroundOpenings(drywallGroup, panelWidth, band.height, drywallThick, dz, this.drywallMat, effectiveOpenings, effectiveDoor);
    } else {
      this.addSolidDrywall(drywallGroup, panelWidth, band.height, drywallThick, dz, this.drywallMat);
    }

    this.innerWallsGroup.add(drywallGroup);
  }

  private addSolidDrywall(
    parent: THREE.Group,
    panelWidth: number,
    panelHeight: number,
    drywallThick: number,
    dz: number,
    material: THREE.Material
  ) {
    const geo = new THREE.BoxGeometry(panelWidth, panelHeight, drywallThick);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(0, 0, dz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private addDrywallAroundOpening(
    parent: THREE.Group,
    panelWidth: number,
    panelHeight: number,
    drywallThick: number,
    dz: number,
    material: THREE.Material,
    opening: { winW: number; winH: number; winY: number; x?: number },
    isDoor: boolean
  ) {
    this.addDrywallAroundOpenings(parent, panelWidth, panelHeight, drywallThick, dz, material, [opening], isDoor);
  }

  private addDrywallAroundOpenings(
    parent: THREE.Group,
    panelWidth: number,
    panelHeight: number,
    drywallThick: number,
    dz: number,
    material: THREE.Material,
    openings: { winW: number; winH: number; winY: number; x?: number }[],
    isDoor: boolean
  ) {
    const half = panelWidth / 2;
    const halfH = panelHeight / 2;
    type Hole = { left: number; right: number; bottom: number; top: number; source: (typeof openings)[number] };
    const holes: Hole[] = [];
    for (const opening of openings) {
      const cx = opening.x ?? 0;
      const left = Math.max(-half, cx - opening.winW / 2);
      const right = Math.min(half, cx + opening.winW / 2);
      if (right - left < 0.005) continue;
      holes.push({
        left,
        right,
        bottom: opening.winY - opening.winH / 2,
        top: opening.winY + opening.winH / 2,
        source: opening
      });
    }
    holes.sort((a, b) => a.left - b.left);

    const boards: { x: number; y: number; w: number; h: number }[] = [];
    if (holes.length === 0) {
      boards.push({ x: 0, y: 0, w: panelWidth, h: panelHeight });
    } else {
      const rawEdges = [-half, ...holes.flatMap((h) => [h.left, h.right]), half].sort((a, b) => a - b);
      const edges: number[] = [];
      for (const v of rawEdges) {
        if (!edges.length || Math.abs(v - edges[edges.length - 1]!) > 1e-6) edges.push(v);
      }
      for (let i = 0; i < edges.length - 1; i += 1) {
        const from = edges[i]!;
        const to = edges[i + 1]!;
        if (to - from < 0.005) continue;
        const mid = (from + to) / 2;
        const hole = holes.find((h) => mid > h.left - 1e-6 && mid < h.right + 1e-6);
        if (!hole) {
          boards.push({ x: mid, y: 0, w: to - from, h: panelHeight });
          continue;
        }
        const bottomH = hole.bottom + halfH;
        if (bottomH > 0.005) {
          boards.push({ x: mid, y: -halfH + bottomH / 2, w: to - from, h: bottomH });
        }
        const topH = halfH - hole.top;
        if (topH > 0.005) {
          boards.push({ x: mid, y: hole.top + topH / 2, w: to - from, h: topH });
        }
      }
    }

    for (const board of boards) {
      const piece = new THREE.BoxGeometry(board.w, board.h, drywallThick);
      const mesh = new THREE.Mesh(piece, material);
      mesh.position.set(board.x, board.y, dz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }

    for (const hole of holes) {
      this.addOpeningReveals(
        parent,
        hole.source,
        hole.left,
        hole.right,
        half,
        dz,
        drywallThick,
        material,
        isDoor
      );
    }
  }

  private addOpeningReveals(
    parent: THREE.Group,
    opening: { winW: number; winH: number; winY: number; x?: number },
    left: number,
    right: number,
    half: number,
    dz: number,
    drywallThick: number,
    material: THREE.Material,
    isDoor: boolean
  ) {
    const { winH, winY } = opening;
    const cx = opening.x ?? 0;
    const boardThick = 0.012;
    const revealDepth = Math.abs(dz) + drywallThick / 2;
    const revealZ = dz / 2;
    const span = right - left;

    if (Math.abs(left - (cx - opening.winW / 2)) < 0.01 && left >= -half - 0.005) {
      const leftGeo = new THREE.BoxGeometry(boardThick, winH, revealDepth);
      const leftMesh = new THREE.Mesh(leftGeo, material);
      leftMesh.position.set(left + boardThick / 2, winY, revealZ);
      leftMesh.castShadow = true;
      leftMesh.receiveShadow = true;
      parent.add(leftMesh);
    }

    if (Math.abs(right - (cx + opening.winW / 2)) < 0.01 && right <= half + 0.005) {
      const rightGeo = new THREE.BoxGeometry(boardThick, winH, revealDepth);
      const rightMesh = new THREE.Mesh(rightGeo, material);
      rightMesh.position.set(right - boardThick / 2, winY, revealZ);
      rightMesh.castShadow = true;
      rightMesh.receiveShadow = true;
      parent.add(rightMesh);
    }

    const topGeo = new THREE.BoxGeometry(span, boardThick, revealDepth);
    const topMesh = new THREE.Mesh(topGeo, material);
    topMesh.position.set((left + right) / 2, winY + winH / 2 - boardThick / 2, revealZ);
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    parent.add(topMesh);

    if (!isDoor) {
      const botMesh = new THREE.Mesh(topGeo, material);
      botMesh.position.set((left + right) / 2, winY - winH / 2 + boardThick / 2, revealZ);
      botMesh.castShadow = true;
      botMesh.receiveShadow = true;
      parent.add(botMesh);
    }
  }

  private addSlopedDrywall(
    parent: THREE.Group,
    panelWidth: number,
    panelHeight: number,
    slope: number,
    drywallThick: number,
    dz: number,
    material: THREE.Material,
    openings: { winW: number; winH: number; winY: number; x?: number }[] | { winW: number; winH: number; winY: number; x?: number } | null,
    isDoor: boolean
  ) {
    const halfW = panelWidth / 2;
    const halfH = panelHeight / 2;
    const topAt = (x: number) => halfH + x * slope;
    const shape = new THREE.Shape();
    shape.moveTo(-halfW, -halfH);
    shape.lineTo(halfW, -halfH);
    shape.lineTo(halfW, topAt(halfW));
    shape.lineTo(-halfW, topAt(-halfW));
    shape.closePath();

    const list = !openings ? [] : Array.isArray(openings) ? openings : [openings];
    const reveals: { opening: (typeof list)[number]; left: number; right: number }[] = [];
    for (const opening of list) {
      const cx = opening.x ?? 0;
      const left = Math.max(-halfW, cx - opening.winW / 2);
      const right = Math.min(halfW, cx + opening.winW / 2);
      if (right - left <= 0.02) continue;
      const clamped = clampRectHoleToSlopedRoof(
        left,
        right,
        opening.winY - opening.winH / 2,
        opening.winY + opening.winH / 2,
        panelHeight,
        slope
      );
      if (!clamped) continue;
      const hole = new THREE.Path();
      hole.moveTo(left, clamped.bottom);
      hole.lineTo(left, clamped.top);
      hole.lineTo(right, clamped.top);
      hole.lineTo(right, clamped.bottom);
      hole.closePath();
      shape.holes.push(hole);
      reveals.push({ opening, left, right });
    }

    const geo = new THREE.ExtrudeGeometry(shape, { depth: drywallThick, bevelEnabled: false });
    geo.translate(0, 0, dz - drywallThick / 2);
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    for (const reveal of reveals) {
      this.addOpeningReveals(
        parent,
        reveal.opening,
        reveal.left,
        reveal.right,
        halfW,
        dz,
        drywallThick,
        material,
        isDoor
      );
    }
    return mesh;
  }

  private buildDrywallCeiling(w: number, d: number, h: number): THREE.Group {
    const isPulpettak = this.currentConfig.roofType === 'pulpettak';
    const isFlackt = this.currentConfig.roofType === 'flackt';
    const drywallThick = 0.013;
    // Clear interior width with slight lap into the side wall stud cavity so there are no seams
    const ceilingW = w - 0.34;

    const ceilingGroup = new THREE.Group();

    if (isPulpettak && this.roofFallsAlongWidth()) {
      const angleRad = this.pulpetPitchRad();
      const fallSign = this.pulpetFallSign();
      const lowH = Math.max(h - Math.tan(angleRad) * w, 2.4);
      const slopeAngle = Math.atan2(h - lowH, w);
      const depth = 0.1;
      const midY = (h + lowH) / 2 - depth / 2 - 0.016;
      const ceilingSlopeLen = (w - 0.34) / Math.cos(slopeAngle);
      const ceilingD = d - 0.34;

      const slopeGroup = new THREE.Group();
      slopeGroup.position.set(0, midY, 0);
      slopeGroup.rotation.z = fallSign * slopeAngle;

      const ceilingMesh = new THREE.Mesh(
        new THREE.BoxGeometry(ceilingSlopeLen, drywallThick, ceilingD),
        this.drywallMat
      );
      ceilingMesh.position.set(0, -(depth / 2 + drywallThick / 2 + 0.002), 0);
      ceilingMesh.castShadow = true;
      ceilingMesh.receiveShadow = true;
      slopeGroup.add(ceilingMesh);
      ceilingGroup.add(slopeGroup);
    } else if (isPulpettak) {
      const angleRad = this.pulpetPitchRad();
      const fallSign = this.pulpetFallSign();
      const rearH = Math.max(h - Math.tan(angleRad) * d, 2.4);
      const slopeAngle = Math.atan2(h - rearH, d);
      const depth = 0.1; // Matches rafter depth in buildRafters
      const midY = (h + rearH) / 2 - depth / 2 - 0.016;
      const ceilingSlopeLen = (d - 0.34) / Math.cos(slopeAngle);

      const slopeGroup = new THREE.Group();
      slopeGroup.position.set(0, midY, 0);
      slopeGroup.rotation.x = -fallSign * slopeAngle;

      const ceilingMesh = new THREE.Mesh(
        new THREE.BoxGeometry(ceilingW, drywallThick, ceilingSlopeLen),
        this.drywallMat
      );
      ceilingMesh.position.set(0, -(depth / 2 + drywallThick / 2 + 0.002), 0);
      ceilingMesh.castShadow = true;
      ceilingMesh.receiveShadow = true;
      slopeGroup.add(ceilingMesh);
      ceilingGroup.add(slopeGroup);
    } else if (isFlackt) {
      const shallowAngle = (2 * Math.PI) / 180;
      const depth = 0.12; // Matches rafter depth in buildRafters
      const ceilingSlopeLen = (d - 0.34) / Math.cos(shallowAngle);

      const slopeGroup = new THREE.Group();
      slopeGroup.position.set(0, h - 0.12, 0);
      slopeGroup.rotation.x = -shallowAngle;

      const ceilingMesh = new THREE.Mesh(
        new THREE.BoxGeometry(ceilingW, drywallThick, ceilingSlopeLen),
        this.drywallMat
      );
      ceilingMesh.position.set(0, -(depth / 2 + drywallThick / 2 + 0.002), 0);
      ceilingMesh.castShadow = true;
      ceilingMesh.receiveShadow = true;
      slopeGroup.add(ceilingMesh);
      ceilingGroup.add(slopeGroup);
    } else {
      // Gable roofs (sadeltak, sadeltak14)
      const gableAngle = this.gablePitchRad();
      const rise = Math.tan(gableAngle) * (d / 2);
      const rafterH = 0.195;
      const y = h + rise / 2 - rafterH / 2 - 0.02;

      const slopeLen = (d / 2 - 0.17) / Math.cos(gableAngle);
      const centerZ = 0.085 / Math.cos(gableAngle);

      // Front slope ceiling (starts at ridge z = 0, reaches front wall)
      const frontSlope = new THREE.Group();
      frontSlope.position.set(0, y, d / 4);
      frontSlope.rotation.x = gableAngle;
      const frontMesh = new THREE.Mesh(
        new THREE.BoxGeometry(ceilingW, drywallThick, slopeLen),
        this.drywallMat
      );
      frontMesh.position.set(0, -(rafterH / 2 + drywallThick / 2 + 0.002), -centerZ);
      frontMesh.castShadow = true;
      frontMesh.receiveShadow = true;
      frontSlope.add(frontMesh);
      ceilingGroup.add(frontSlope);

      // Rear slope ceiling (starts at rear wall, reaches ridge z = 0)
      const rearSlope = new THREE.Group();
      rearSlope.position.set(0, y, -d / 4);
      rearSlope.rotation.x = -gableAngle;
      const rearMesh = new THREE.Mesh(
        new THREE.BoxGeometry(ceilingW, drywallThick, slopeLen),
        this.drywallMat
      );
      rearMesh.position.set(0, -(rafterH / 2 + drywallThick / 2 + 0.002), centerZ);
      rearMesh.castShadow = true;
      rearMesh.receiveShadow = true;
      rearSlope.add(rearMesh);
      ceilingGroup.add(rearSlope);

      // Interior triangular gable wall drywall on left and right walls above wall height h
      const halfD = d / 2 - 0.17;
      const peakH = rise * (halfD / (d / 2)) - 0.02;
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-halfD, -0.02);
      gableShape.lineTo(0, peakH);
      gableShape.lineTo(halfD, -0.02);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
        depth: drywallThick,
        bevelEnabled: false
      });
      gableGeo.translate(0, 0, -drywallThick / 2);

      for (const sign of [-1, 1] as const) {
        const gableDrywall = new THREE.Mesh(gableGeo, this.drywallMat);
        gableDrywall.rotation.y = sign > 0 ? -Math.PI / 2 : Math.PI / 2;
        gableDrywall.position.set(sign * (w / 2 - 0.1765), h, 0);
        gableDrywall.castShadow = true;
        gableDrywall.receiveShadow = true;
        ceilingGroup.add(gableDrywall);
      }
    }

    return ceilingGroup;
  }

  private addWindowFeature(
    parent: THREE.Group,
    opening: { winW: number; winH: number; winY: number; x?: number },
    windowId: string | undefined,
    userData: Record<string, unknown>
  ) {
    const { winW, winH, winY } = opening;
    const ox = opening.x ?? 0;
    const frameT = 0.032;
    const frameD = 0.026;
    const frameMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
    const members: { x: number; y: number; w: number; h: number }[] = [
      { x: ox - (winW / 2 - frameT / 2), y: winY, w: frameT, h: winH },
      { x: ox + winW / 2 - frameT / 2, y: winY, w: frameT, h: winH },
      { x: ox, y: winY + winH / 2 - frameT / 2, w: winW - frameT * 2, h: frameT },
      { x: ox, y: winY - winH / 2 + frameT / 2, w: winW - frameT * 2, h: frameT }
    ];
    for (const member of members) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(member.w, member.h, frameD), frameMat);
      frame.position.set(member.x, member.y, 0.02);
      frame.castShadow = true;
      parent.add(frame);
      this.markSelectable(frame, userData);
    }

    const frosted = windowId === 'frost';
    const glassW = Math.max(0.2, winW - frameT * 2);
    const glassH = Math.max(0.16, winH - frameT * 2);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(glassW, glassH),
      new THREE.MeshStandardMaterial({
        color: frosted ? '#f1f5f9' : '#c5d4e2',
        transparent: true,
        opacity: frosted ? 0.55 : 0.16,
        roughness: frosted ? 0.55 : 0.08,
        metalness: 0.06,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    glass.position.set(ox, winY, 0.012);
    glass.renderOrder = 2;
    parent.add(glass);
    this.markSelectable(glass, userData);

    if (windowId === PORTRAIT_PANORAMA && glassW > 0.7) {
      const mullionMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.028, glassH, 0.03), mullionMat);
      mullion.position.set(ox, winY, 0.02);
      parent.add(mullion);
      this.markSelectable(mullion, userData);
    }

    if (windowId === 'sprojat') {
      const mullionMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
      if (glassW >= 0.35) {
        const vertMullion = new THREE.Mesh(new THREE.BoxGeometry(0.028, glassH, 0.03), mullionMat);
        vertMullion.position.set(ox, winY, 0.02);
        parent.add(vertMullion);
        this.markSelectable(vertMullion, userData);
      }
      const horizMullion = new THREE.Mesh(new THREE.BoxGeometry(glassW, 0.028, 0.03), mullionMat);
      horizMullion.position.set(ox, winY, 0.02);
      parent.add(horizMullion);
      this.markSelectable(horizMullion, userData);
    }
  }

  private markSelectable(mesh: THREE.Mesh, userData: Record<string, unknown>) {
    mesh.userData = { ...userData, paintTarget: 'frame' };
    this.interactivePanels.push(mesh);
  }

  private addDoorFeature(
    parent: THREE.Group,
    opening: { winW: number; winH: number; winY: number; x?: number },
    doorId: string | undefined,
    userData: Record<string, unknown>
  ) {
    const doorW = opening.winW - 0.02;
    const doorH = opening.winH - 0.012;
    const doorY = opening.winY - 0.004;

    if (doorId === 'SKJUTDORR' || doorId === 'SKJUTDORR3') {
      const holder = new THREE.Group();
      holder.position.x = opening.x ?? 0;
      parent.add(holder);
      this.addSlidingDoor(holder, doorW, doorH, doorY, userData, doorId === 'SKJUTDORR3' ? 3 : 2);
      return;
    }

    if (doorId === 'BASTUDORR') {
      const ox = opening.x ?? 0;
      const leafZ = 0.02;
      const leafD = 0.045;
      const hingeX = ox - doorW / 2;
      const doorPivot = new THREE.Group();
      doorPivot.position.set(hingeX, 0, leafZ);
      parent.add(doorPivot);
      const frameThick = 0.055;
      const glassW = Math.max(0.2, doorW - frameThick * 2);
      const glassH = Math.max(0.4, doorH - frameThick * 2);
      const woodMat = new THREE.MeshStandardMaterial({
        color: '#c99b6d',
        roughness: 0.65,
        metalness: 0.02
      });

      const frameParts: { x: number; y: number; w: number; h: number }[] = [
        { x: ox, y: doorY + doorH / 2 - frameThick / 2, w: doorW, h: frameThick },
        { x: ox, y: doorY - doorH / 2 + frameThick / 2, w: doorW, h: frameThick },
        { x: ox - doorW / 2 + frameThick / 2, y: doorY, w: frameThick, h: doorH - frameThick * 2 },
        { x: ox + doorW / 2 - frameThick / 2, y: doorY, w: frameThick, h: doorH - frameThick * 2 }
      ];

      for (const part of frameParts) {
        if (part.w <= 0.01 || part.h <= 0.01) continue;
        const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(part.w, part.h, leafD), woodMat);
        frameMesh.position.set(part.x - hingeX, part.y, 0);
        frameMesh.castShadow = true;
        doorPivot.add(frameMesh);
        this.markSelectable(frameMesh, userData);
      }

      const glassMat = new THREE.MeshStandardMaterial({
        color: '#c9b08a',
        transparent: true,
        opacity: 0.18,
        roughness: 0.08,
        metalness: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(glassW, glassH), glassMat);
      glass.position.set(ox - hingeX, doorY, leafD / 2 + 0.004);
      glass.renderOrder = 2;
      doorPivot.add(glass);
      this.markSelectable(glass, userData);

      const handleH = Math.min(0.46, doorH * 0.24);
      const handleGeo = new THREE.CylinderGeometry(0.014, 0.014, handleH, 12);
      const handleMat = new THREE.MeshStandardMaterial({ color: '#af7e4f', roughness: 0.55, metalness: 0.02 });
      const handle = new THREE.Mesh(handleGeo, handleMat);
      handle.position.set(doorW - 0.10, doorY, leafD / 2 + 0.032);
      doorPivot.add(handle);
      this.markSelectable(handle, userData);

      for (const dy of [-handleH * 0.36, handleH * 0.36]) {
        const standGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.026, 8);
        const stand = new THREE.Mesh(standGeo, handleMat);
        stand.rotation.x = Math.PI / 2;
        stand.position.set(doorW - 0.10, doorY + dy, leafD / 2 + 0.016);
        doorPivot.add(stand);
        this.markSelectable(stand, userData);
      }
      if (typeof userData.slotId === 'string') {
        this.doorRigs.set(userData.slotId, {
          kind: 'hinged',
          pivot: doorPivot,
          closedValue: 0,
          openValue: -Math.PI * 0.56,
          doorWidth: doorW,
          doorHeight: doorH,
          localCenter: new THREE.Vector3(ox, doorY, leafZ),
          parent
        });
      }
      return;
    }

    // Door leaf, with a real opening behind the glass so the room shows through.
    const leafZ = 0.02;
    const leafD = 0.045;
    const liteW = doorId === 'SVANSHALL' ? doorW * 0.72 : Math.min(0.16, doorW * 0.22);
    const liteH = doorId === 'SVANSHALL' ? doorH * 0.72 : Math.min(0.9, doorH * 0.46);
    const liteY = doorY + doorH * 0.08;
    const leafMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
    const ox = opening.x ?? 0;
    const hingeX = ox - doorW / 2;
    const doorPivot = new THREE.Group();
    doorPivot.position.set(hingeX, 0, leafZ);
    parent.add(doorPivot);
    const leafParts: { x: number; y: number; w: number; h: number }[] = [
      { x: ox, y: (liteY + liteH / 2 + doorY + doorH / 2) / 2, w: doorW, h: doorY + doorH / 2 - (liteY + liteH / 2) },
      { x: ox, y: (doorY - doorH / 2 + liteY - liteH / 2) / 2, w: doorW, h: liteY - liteH / 2 - (doorY - doorH / 2) },
      { x: ox - (doorW + liteW) / 4, y: liteY, w: (doorW - liteW) / 2, h: liteH },
      { x: ox + (doorW + liteW) / 4, y: liteY, w: (doorW - liteW) / 2, h: liteH }
    ];
    for (const part of leafParts) {
      if (part.w <= 0.01 || part.h <= 0.01) continue;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(part.w, part.h, leafD), leafMat);
      leaf.position.set(part.x - hingeX, part.y, 0);
      leaf.castShadow = true;
      doorPivot.add(leaf);
      this.markSelectable(leaf, userData);
    }

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(liteW, liteH),
      new THREE.MeshStandardMaterial({
        color: '#dbeafe',
        transparent: true,
        opacity: 0.07,
        roughness: 0.04,
        metalness: 0.04,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    glass.position.set(ox - hingeX, liteY, leafD / 2 + 0.004);
    glass.renderOrder = 2;
    doorPivot.add(glass);
    this.markSelectable(glass, userData);

    // Handle
    const handleGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.12);
    const handleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.2 });
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(doorW - 0.12, doorY, leafD / 2 + 0.02);
    doorPivot.add(handle);
    this.markSelectable(handle, userData);

    if (typeof userData.slotId === 'string') {
      this.doorRigs.set(userData.slotId, {
        kind: 'hinged',
        pivot: doorPivot,
        closedValue: 0,
        openValue: -Math.PI * 0.56,
        doorWidth: doorW,
        doorHeight: doorH,
        localCenter: new THREE.Vector3(ox, doorY, leafZ),
        parent
      });
    }
  }

  /** Fully glazed aluminium slider. Two panes, or three with the centre sash in front. */
  private addSlidingDoor(
    parent: THREE.Group,
    doorW: number,
    doorH: number,
    doorY: number,
    userData: Record<string, unknown>,
    panes: 2 | 3
  ) {
    const aluminium = new THREE.MeshStandardMaterial({ color: '#b7bcc3', metalness: 0.74, roughness: 0.3 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#b8cce0',
      transparent: true,
      opacity: 0.14,
      roughness: 0.04,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const place = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      parent.add(mesh);
      this.markSelectable(mesh, userData);
    };

    const jamb = 0.04;
    const frameD = 0.05;
    const frameZ = 0.034;
    place(jamb, doorH, frameD, -doorW / 2 + jamb / 2, doorY, frameZ, aluminium);
    place(jamb, doorH, frameD, doorW / 2 - jamb / 2, doorY, frameZ, aluminium);
    place(doorW, jamb, frameD, 0, doorY + doorH / 2 - jamb / 2, frameZ, aluminium);
    place(doorW, 0.03, frameD, 0, doorY - doorH / 2 + 0.015, frameZ, aluminium);

    const innerW = doorW - jamb * 2;
    const sill = 0.03;
    const innerH = doorH - jamb - sill;
    const innerY = doorY + (sill - jamb) / 2;
    const leafW = innerW / 2 + 0.046;
    const stile = 0.034;
    const rail = 0.042;
    const sashD = 0.02;

    const addSash = (centerX: number, z: number, width: number, targetGroup: THREE.Group = parent) => {
      const top = innerY + innerH / 2;
      const bottom = innerY - innerH / 2;
      const addPart = (w: number, h: number, d: number, x: number, y: number, pz: number) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), aluminium);
        mesh.position.set(x, y, pz);
        mesh.castShadow = true;
        targetGroup.add(mesh);
        this.markSelectable(mesh, userData);
      };
      addPart(stile, innerH, sashD, centerX - width / 2 + stile / 2, innerY, z);
      addPart(stile, innerH, sashD, centerX + width / 2 - stile / 2, innerY, z);
      addPart(width, rail, sashD, centerX, top - rail / 2, z);
      addPart(width, rail, sashD, centerX, bottom + rail / 2, z);
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.max(0.12, width - stile * 2), Math.max(0.2, innerH - rail * 2)),
        glassMat
      );
      glass.position.set(centerX, innerY, z);
      glass.renderOrder = 2;
      targetGroup.add(glass);
      this.markSelectable(glass, userData);
    };

    const pullMat = new THREE.MeshStandardMaterial({ color: '#3a4148', metalness: 0.72, roughness: 0.24 });
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.32, 0.02), pullMat);
    const slidingLeafGroup = new THREE.Group();
    parent.add(slidingLeafGroup);
    let slideDistance = -innerW * 0.45;
    if (panes === 3) {
      const overlap = 0.04;
      const wideLeaf = (innerW + overlap * 2) / 3;
      const step = wideLeaf - overlap;
      const left = -innerW / 2 + wideLeaf / 2;
      const centre = left + step;
      addSash(left, frameZ - 0.012, wideLeaf);
      addSash(centre, frameZ + 0.016, wideLeaf, slidingLeafGroup);
      addSash(centre + step, frameZ - 0.012, wideLeaf);
      pull.position.set(centre, doorY - 0.08, frameZ + 0.016 + sashD / 2 + 0.012);
      slideDistance = -step * 0.92;
    } else {
      addSash(-innerW / 4, frameZ - 0.012, leafW);
      addSash(innerW / 4, frameZ + 0.016, leafW, slidingLeafGroup);
      const meetingX = innerW / 4 - leafW / 2 + stile + 0.01;
      pull.position.set(meetingX, doorY - 0.08, frameZ + 0.016 + sashD / 2 + 0.012);
      slideDistance = -(innerW / 2 - 0.08);
    }
    slidingLeafGroup.add(pull);
    this.markSelectable(pull, userData);
    if (typeof userData.slotId === 'string') {
      this.doorRigs.set(userData.slotId, {
        kind: 'sliding',
        pivot: slidingLeafGroup,
        closedValue: 0,
        openValue: slideDistance,
        doorWidth: doorW,
        doorHeight: doorH,
        localCenter: new THREE.Vector3(0, doorY, frameZ),
        parent
      });
    }
  }

  private addGateFeature(
    parent: THREE.Group,
    pw: number,
    ph: number,
    wt: number,
    gateId: string | undefined,
    userData: Record<string, unknown>
  ) {
    const gateW = pw * 0.9;
    const gateH = ph * 0.85;
    const gateY = -ph / 2 + gateH / 2;

    const gateGeo = new THREE.BoxGeometry(gateW, gateH, wt + 0.05);
    const isDark = gateId === 'overhead';
    const gateMat = new THREE.MeshStandardMaterial({
      color: isDark ? '#334155' : '#f8fafc',
      roughness: 0.4
    });
    const gateMesh = new THREE.Mesh(gateGeo, gateMat);
    gateMesh.position.set(0, gateY, 0);
    parent.add(gateMesh);
    this.markSelectable(gateMesh, userData);

    // Sectional horizontal ribs
    for (let r = -gateH / 2 + 0.4; r < gateH / 2; r += 0.45) {
      const ribGeo = new THREE.BoxGeometry(gateW, 0.02, wt + 0.07);
      const ribMat = new THREE.MeshStandardMaterial({ color: '#0f172a' });
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(0, gateY + r, 0);
      parent.add(rib);
      this.markSelectable(rib, userData);
    }
  }

  /**
   * Structural south canopy under a deep width-fall overhang.
   * Load path: roof → rafters → header on posts → deck. Knee braces only in the
   * eave plane (post ↔ header), with hangers / straps / blocking like a patio cover.
   */
  private addSouthCanopyFraming(
    w: number,
    d: number,
    _h: number,
    frontOverhang: number,
    angleRad: number,
    yMid: number
  ) {
    const timber = new THREE.MeshStandardMaterial({
      color: '#b8956a',
      roughness: 0.68,
      metalness: 0.04
    });
    const darkTimber = new THREE.MeshStandardMaterial({
      color: '#8f734f',
      roughness: 0.7,
      metalness: 0.05
    });
    const metal = new THREE.MeshStandardMaterial({
      color: '#9aa3af',
      roughness: 0.35,
      metalness: 0.85
    });

    // Nominal sizes (m): 150² posts, 90×225 header, 45×195 rafters, 90² braces.
    const postSize = 0.15;
    const beamH = 0.225;
    const beamD = 0.09;
    const ledgerH = 0.195;
    const ledgerD = 0.045;
    const rafterW = 0.045;
    const rafterH = 0.195;
    const braceSize = 0.09;
    const blockH = 0.145;
    const blockD = 0.045;
    const rafterClear = 0.012;
    const eavePast = 0.28;
    const postInset = eavePast + beamD / 2;
    const postZ = d / 2 + frontOverhang - postInset;
    const wallFaceZ = d / 2;
    const ledgerZ = wallFaceZ + ledgerD / 2 + 0.01;
    const deckTop = 0.32;
    const shoeH = 0.1;
    const braceReach = 0.5;

    const plateY = (x: number) => yMid + x * Math.tan(angleRad);
    // Rafters sit on the header; header underside is the post seat.
    const headerTop = (x: number) => plateY(x) - rafterClear - rafterH;
    const headerBottom = (x: number) => headerTop(x) - beamH;
    const headerCentreY = yMid - rafterClear - rafterH - beamH / 2;

    const mark = (mesh: THREE.Mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.outsideAddition = true;
      this.roofGroup.add(mesh);
    };

    /**
     * Knee brace in the eave plane (constant Z): long axis along X before rotation.z.
     * Ends overlap the post face and header underside so nothing floats.
     */
    const addEaveBrace = (x0: number, y0: number, x1: number, y1: number, z: number) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 0.1) return;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, braceSize, braceSize), timber);
      mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
      mesh.rotation.z = Math.atan2(dy, dx);
      mark(mesh);
    };

    const postMargin = Math.max(postSize, 0.3);
    const clearW = Math.max(postSize * 2, w - postMargin * 2);
    const postCount = Math.max(3, Math.ceil(clearW / 2.0) + 1);
    const postXs: number[] = [];
    for (let i = 0; i < postCount; i++) {
      postXs.push(-clearW / 2 + (i * clearW) / (postCount - 1));
    }

    // —— Header (pitched) ——
    const beamLen = (clearW + postSize * 1.4) / Math.cos(angleRad);
    const eaveBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen, beamH, beamD), darkTimber);
    eaveBeam.position.set(0, headerCentreY, postZ);
    eaveBeam.rotation.z = angleRad;
    mark(eaveBeam);

    // —— Wall ledger ——
    const ledgerLen = (w - 0.1) / Math.cos(angleRad);
    const ledgerCentreY = yMid - rafterClear - rafterH / 2 - ledgerH / 2;
    const ledger = new THREE.Mesh(new THREE.BoxGeometry(ledgerLen, ledgerH, ledgerD), darkTimber);
    ledger.position.set(0, ledgerCentreY, ledgerZ);
    ledger.rotation.z = angleRad;
    mark(ledger);

    // —— Posts, shoes, straps, knee braces ——
    for (let pi = 0; pi < postXs.length; pi++) {
      const x = postXs[pi]!;
      const seatY = headerBottom(x);
      const postBottom = deckTop + shoeH;
      const postH = Math.max(1.2, seatY - postBottom);

      // Galvanized post base
      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(postSize + 0.05, shoeH * 0.35, postSize + 0.05),
        metal
      );
      shoe.position.set(x, deckTop + shoeH * 0.2, postZ);
      mark(shoe);
      const shoePost = new THREE.Mesh(
        new THREE.BoxGeometry(postSize + 0.02, shoeH * 0.55, 0.008),
        metal
      );
      shoePost.position.set(x, deckTop + shoeH * 0.55, postZ + postSize / 2 + 0.004);
      mark(shoePost);

      const post = new THREE.Mesh(new THREE.BoxGeometry(postSize, postH, postSize), darkTimber);
      post.position.set(x, postBottom + postH / 2, postZ);
      mark(post);

      // Post–beam strap (ties uplift)
      for (const side of [-1, 1] as const) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.28, 0.04), metal);
        strap.position.set(
          x + side * (postSize / 2 + 0.003),
          seatY + beamH * 0.15,
          postZ
        );
        mark(strap);
      }
      // Through-bolts at the seat
      for (const by of [0.04, 0.14]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, postSize + 0.02, 8), metal);
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(x, seatY + by, postZ);
        mark(bolt);
      }

      // Y knee braces in the eave plane: ±X post face → header underside (with bite into both).
      for (const dir of [-1, 1] as const) {
        if (dir < 0 && pi === 0) continue;
        if (dir > 0 && pi === postXs.length - 1) continue;
        const bite = 0.025;
        const xPost = x + dir * (postSize / 2 - bite);
        const yPost = seatY - braceReach + bite;
        const xBeam = x + dir * braceReach;
        const yBeam = headerBottom(xBeam) + bite;
        // Same Z as header/post centreline so ends land in the timber, not beside it.
        addEaveBrace(xPost, yPost, xBeam, yBeam, postZ);
      }
    }

    // —— Rafters on ledger + header, past the eave ——
    const rafterMargin = 0.14;
    const rafterSpan = Math.max(rafterW * 2, w - rafterMargin * 2);
    const rafterCount = Math.max(5, Math.floor(rafterSpan / 0.6) + 1);
    const rafterInnerZ = ledgerZ + ledgerD / 2;
    const rafterOuterZ = postZ + beamD / 2 + eavePast;
    const rafterLen = Math.max(0.6, rafterOuterZ - rafterInnerZ);
    const rafterMidZ = (rafterInnerZ + rafterOuterZ) / 2;
    const rafterXs: number[] = [];
    for (let i = 0; i < rafterCount; i++) {
      rafterXs.push(
        rafterCount === 1 ? 0 : -rafterSpan / 2 + (i * rafterSpan) / (rafterCount - 1)
      );
    }

    for (const x of rafterXs) {
      const ry = plateY(x) - rafterClear - rafterH / 2;
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(rafterW, rafterH, rafterLen), timber);
      rafter.position.set(x, ry, rafterMidZ);
      mark(rafter);

      // Joist hanger at the ledger (U-clip)
      const hanger = new THREE.Mesh(
        new THREE.BoxGeometry(rafterW + 0.03, rafterH * 0.55, 0.012),
        metal
      );
      hanger.position.set(x, ry - rafterH * 0.12, rafterInnerZ + 0.01);
      mark(hanger);

      // Hurricane tie at the header crossing
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), metal);
      tie.position.set(x, headerTop(x) - 0.01, postZ);
      mark(tie);
    }

    // —— Blocking between rafters (wall bay + mid-span) ——
    const blockZs = [
      rafterInnerZ + 0.12,
      (rafterInnerZ + postZ) / 2,
      postZ - beamD / 2 - 0.08
    ];
    for (const bz of blockZs) {
      for (let i = 0; i < rafterXs.length - 1; i++) {
        const a = rafterXs[i]!;
        const b = rafterXs[i + 1]!;
        const gap = b - a - rafterW;
        if (gap < 0.08) continue;
        const midX = (a + b) / 2;
        const by = plateY(midX) - rafterClear - rafterH + blockH / 2 + 0.01;
        const block = new THREE.Mesh(new THREE.BoxGeometry(gap - 0.004, blockH, blockD), timber);
        block.position.set(midX, by, bz);
        mark(block);
      }
    }

    // —— Sub-fascia capping rafter tails ——
    const fasciaLen = rafterSpan + rafterW + 0.08;
    const fasciaX = 0;
    // Fascia follows the pitch: rotate like the header.
    const fasciaH = rafterH + 0.02;
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(fasciaLen / Math.cos(angleRad), fasciaH, 0.028), darkTimber);
    const fasciaY = yMid - rafterClear - rafterH / 2;
    fascia.position.set(fasciaX, fasciaY, rafterOuterZ + 0.012);
    fascia.rotation.z = angleRad;
    mark(fascia);
  }

  /**
   * v2 south overhang: closed soffit (drawn with the roof sheet) + one slender
   * outer post. No knee braces. Primary N–S roof beams (buildRafters) carry the eave.
   */
  private addSouthSoffitCanopyPost(
    w: number,
    d: number,
    _h: number,
    frontOverhang: number,
    angleRad: number,
    yMid: number
  ) {
    const timber = new THREE.MeshStandardMaterial({
      color: '#a9845c',
      roughness: 0.7,
      metalness: 0.04
    });
    const metal = new THREE.MeshStandardMaterial({
      color: '#9aa3af',
      roughness: 0.35,
      metalness: 0.85
    });
    const postSize = 0.12;
    const eavePast = 0.22;
    const postInset = eavePast + postSize / 2;
    const postZ = d / 2 + frontOverhang - postInset;
    // High side of the width-fall (+X when angleRad >= 0, −X when angleRad < 0) — matches the reference single corner post.
    const postX = (angleRad >= 0 ? 1 : -1) * Math.max(postSize, w / 2 - 0.35);
    const deckTop = 0.32;
    const shoeH = 0.08;
    const plateY = (x: number) => yMid + x * Math.tan(angleRad);
    // Seat under the soffit / beam line (beams are ~0.1 m deep).
    const seatY = plateY(postX) - 0.12;
    const postBottom = deckTop + shoeH;
    const postH = Math.max(1.2, seatY - postBottom);

    const mark = (mesh: THREE.Mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.outsideAddition = true;
      this.roofGroup.add(mesh);
    };

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(postSize + 0.04, shoeH * 0.4, postSize + 0.04),
      metal
    );
    shoe.position.set(postX, deckTop + shoeH * 0.22, postZ);
    mark(shoe);

    const post = new THREE.Mesh(new THREE.BoxGeometry(postSize, postH, postSize), timber);
    post.position.set(postX, postBottom + postH / 2, postZ);
    mark(post);

    // Slim cap plate where the post meets the soffit / beam.
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(postSize + 0.06, 0.03, postSize + 0.06),
      timber
    );
    cap.position.set(postX, seatY - 0.015, postZ);
    mark(cap);
  }

  /**
   * v3 south overhang: deep side walls turn the covered terrace into a framed
   * outdoor room and carry the east–west roof beams at both ends.
   */
  private addSouthOverhangSideWalls(
    w: number,
    d: number,
    frontOverhang: number,
    angleRad: number,
    yMid: number
  ) {
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#1a1a1a',
      roughness: 0.66,
      metalness: 0.04
    });
    const timberMat = new THREE.MeshStandardMaterial({
      color: '#c79a64',
      roughness: 0.72,
      metalness: 0.02
    });
    const grooveMat = new THREE.MeshStandardMaterial({
      color: '#71583d',
      roughness: 0.8,
      metalness: 0.01
    });
    const shellGrooveMat = new THREE.MeshStandardMaterial({
      color: '#34312d',
      roughness: 0.78,
      metalness: 0.02
    });

    const wallT = 0.16;
    const deckTop = 0.32;
    const soffitT = 0.018;
    const wallDepth = Math.max(0.6, frontOverhang - 0.08);
    const wallZ = d / 2 + 0.02 + wallDepth / 2;
    const linerT = 0.014;
    const linerInset = 0.055;
    const groovePitch = 0.16;

    const mark = (mesh: THREE.Mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.outsideAddition = true;
      this.roofGroup.add(mesh);
    };

    for (const sign of [-1, 1] as const) {
      const wallX = sign * (w / 2 - wallT / 2);
      const soffitUndersideY = yMid + wallX * Math.tan(angleRad) - soffitT / Math.cos(angleRad);
      const wallH = Math.max(1.8, soffitUndersideY - deckTop);
      const wallY = deckTop + wallH / 2;

      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(wallT, wallH, wallDepth),
        shellMat
      );
      wall.position.set(wallX, wallY, wallZ);
      mark(wall);

      // Warm timber lining on the terrace-facing side, inset to leave a black frame.
      const linerH = Math.max(0.5, wallH - linerInset * 2);
      const linerDepth = Math.max(0.4, wallDepth - linerInset * 2);
      const linerX = wallX - sign * (wallT / 2 + linerT / 2);
      const liner = new THREE.Mesh(
        new THREE.BoxGeometry(linerT, linerH, linerDepth),
        timberMat
      );
      liner.position.set(linerX, wallY, wallZ);
      mark(liner);

      // Fine vertical board joints keep the lining architectural rather than slab-like.
      const grooveCount = Math.max(1, Math.floor(linerDepth / groovePitch));
      const grooveStartZ = wallZ - ((grooveCount - 1) * groovePitch) / 2;
      for (let i = 0; i < grooveCount; i++) {
        const grooveZ = grooveStartZ + i * groovePitch;
        const groove = new THREE.Mesh(
          new THREE.BoxGeometry(0.004, linerH, 0.008),
          grooveMat
        );
        groove.position.set(
          linerX - sign * (linerT / 2 + 0.002),
          wallY,
          grooveZ
        );
        mark(groove);

        const shellGroove = new THREE.Mesh(
          new THREE.BoxGeometry(0.004, wallH - 0.02, 0.008),
          shellGrooveMat
        );
        shellGroove.position.set(
          wallX + sign * (wallT / 2 + 0.002),
          wallY,
          grooveZ
        );
        mark(shellGroove);
      }
    }
  }

  private buildRoof(w: number, d: number, h: number) {
    const { roofType } = this.currentConfig;
    const edges = this.roofEdgeOverhangs(w, d);
    const overhang = Math.max(edges.front, edges.back, edges.left, edges.right);
    const roofMat = this.roofSurfaceMaterial();

    const trimColor = acceptFasciaTrimColor(this.currentConfig.fasciaTrimColor);
    const roofEdgeTrimMat = new THREE.MeshStandardMaterial(fasciaTrimMaterialProps(trimColor));

    if (isGableRoof(roofType)) {
      this.addGableRoof(w, d, h, overhang, roofMat, roofEdgeTrimMat);
    } else if (roofType === 'flackt') {
      this.addShallowRoof(w, d, h, overhang, 2, roofMat, roofEdgeTrimMat);
    } else if (this.roofFallsAlongWidth()) {
      // Width-fall pulpet: high east (+X when fallSign > 0) or high west (−X when fallSign < 0).
      const angleRad = this.pulpetPitchRad();
      const fallSign = this.pulpetFallSign();
      const signedAngle = fallSign * angleRad;
      const tan = Math.tan(angleRad);
      const lowH = Math.max(h - tan * w, 1.8);
      const yMid = (h + lowH) / 2;
      const roofThick = 0.1;
      const slopeLen = (w + edges.left + edges.right) / Math.cos(angleRad);
      const roofDepth = d + edges.front + edges.back;
      const roofCenterY = yMid + (roofThick / 2) / Math.cos(angleRad);
      const zShift = (edges.front - edges.back) / 2;

      const assembly = new THREE.Group();
      assembly.position.set(0, roofCenterY, zShift);
      // Positive Z rotation lifts +X (east) and drops toward −X (west); negative Z rotation lifts −X (west).
      assembly.rotation.z = signedAngle;

      const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, roofThick, roofDepth), roofMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      assembly.add(roofMesh);

      const overhangVersion = acceptRoofOverhangVersion(this.currentConfig.roofOverhangVersion);
      const blackCasing = usesBlackFasciaCasing(overhangVersion, edges.front);
      const sideWallOverhang = usesOverhangSideWalls(overhangVersion, edges.front);
      // v3: deeper fascia band reads as a continuous outer casing around the eave.
      // Colour comes from fasciaTrimColor (white / black / metal).
      const fasciaT = blackCasing ? 0.04 : 0.022;
      const eavesDrop = fasciaEavesDropM(blackCasing);
      const fasciaBottom = -roofThick / 2 - eavesDrop;
      const fasciaTop = roofThick / 2 + 0.008;
      const fasciaH = fasciaTop - fasciaBottom;
      const fasciaY = (fasciaBottom + fasciaTop) / 2;
      const bargeT = blackCasing ? 0.05 : 0.032;
      // Flush side eaves: keep end fascias under the roof sheet so they meet the corner boards cleanly.
      const sideFlush = edges.left < 0.05 && edges.right < 0.05;
      const endFasciaOut = sideFlush ? -fasciaT / 2 : fasciaT / 2;

      const bargeGeo = new THREE.BoxGeometry(slopeLen + (sideFlush ? 0 : fasciaT * 2), fasciaH, bargeT);
      const frontBarge = new THREE.Mesh(bargeGeo, roofEdgeTrimMat);
      frontBarge.position.set(0, fasciaY, roofDepth / 2 + bargeT / 2);
      frontBarge.castShadow = true;
      assembly.add(frontBarge);
      const backBarge = new THREE.Mesh(bargeGeo, roofEdgeTrimMat);
      backBarge.position.set(0, fasciaY, -(roofDepth / 2 + bargeT / 2));
      backBarge.castShadow = true;
      assembly.add(backBarge);

      const fasciaGeo = new THREE.BoxGeometry(fasciaT, fasciaH, roofDepth + bargeT * 2);
      const westFascia = new THREE.Mesh(fasciaGeo, roofEdgeTrimMat);
      westFascia.position.set(-(slopeLen / 2) + endFasciaOut, fasciaY, 0);
      westFascia.castShadow = true;
      assembly.add(westFascia);
      const eastFascia = new THREE.Mesh(fasciaGeo, roofEdgeTrimMat);
      eastFascia.position.set(slopeLen / 2 - endFasciaOut, fasciaY, 0);
      eastFascia.castShadow = true;
      assembly.add(eastFascia);

      // Short eaves always get a closed soffit. Deep v1 timber canopies leave the
      // underside open; deep v2 gets a light soffit and v3 a timber-lined soffit.
      const closedPlank = usesPlankSoffitOverhang(overhangVersion, edges.front);
      if (edges.front > 0.05 && (edges.front < 1.5 || closedPlank)) {
        const soffitT = 0.018;
        const soffitMat = new THREE.MeshStandardMaterial({
          color: sideWallOverhang ? '#c79a64' : closedPlank ? '#e8dcc8' : '#f4f1ea',
          roughness: 0.72,
          emissive: sideWallOverhang ? '#5c432b' : '#efebe4',
          emissiveIntensity: sideWallOverhang ? 0.12 : closedPlank ? 0.22 : 0.35
        });
        const localWallFrontZ = d / 2 - zShift;
        const frontSoffitLen = Math.max(0.05, roofDepth / 2 - (localWallFrontZ - 0.02));
        const soffitY = -roofThick / 2 - soffitT / 2;
        if (closedPlank) {
          // Planks run parallel to the front facade (along X).
          const plankW = 0.12;
          const plankGap = 0.004;
          const plankCount = Math.max(2, Math.floor(frontSoffitLen / (plankW + plankGap)));
          const used = plankCount * plankW + (plankCount - 1) * plankGap;
          const z0 = roofDepth / 2 - frontSoffitLen / 2 - used / 2 + plankW / 2;
          for (let i = 0; i < plankCount; i++) {
            const plank = new THREE.Mesh(
              new THREE.BoxGeometry(slopeLen - 0.04, soffitT, plankW),
              soffitMat
            );
            plank.position.set(0, soffitY, z0 + i * (plankW + plankGap));
            plank.receiveShadow = true;
            assembly.add(plank);
          }

          if (usesSoffitCanopyFraming(overhangVersion, edges.front)) {
            const lightRadius = 0.045;
            const lightDepth = 0.012;
            const lightY = recessedSoffitLightCenterY(
              roofThick,
              soffitT,
              lightDepth
            );
            const lightMat = new THREE.MeshStandardMaterial({
              color: '#f8f4ea',
              emissive: '#fff6e0',
              emissiveIntensity: 0.85,
              roughness: 0.4
            });
            const lightXs = [-w * 0.22, 0, w * 0.22];
            const lightZs = [
              localWallFrontZ + edges.front * 0.35,
              localWallFrontZ + edges.front * 0.62,
              localWallFrontZ + edges.front * 0.85
            ];

            for (let i = 0; i < lightZs.length; i++) {
              const spot = new THREE.Mesh(
                new THREE.CylinderGeometry(lightRadius, lightRadius, lightDepth, 24),
                lightMat
              );
              spot.position.set(lightXs[i] ?? 0, lightY, lightZs[i]!);
              spot.userData.outsideAddition = true;
              assembly.add(spot);
            }
          }
        } else {
          const frontSoffit = new THREE.Mesh(
            new THREE.BoxGeometry(slopeLen - 0.02, soffitT, frontSoffitLen),
            soffitMat
          );
          frontSoffit.position.set(0, soffitY, roofDepth / 2 - frontSoffitLen / 2);
          frontSoffit.receiveShadow = true;
          assembly.add(frontSoffit);
        }
      }

      this.roofGroup.add(assembly);

      if (usesTimberCanopyFraming(overhangVersion, edges.front)) {
        // v1 — open timber canopy: posts + header + rafters + knee braces.
        this.addSouthCanopyFraming(w, d, h, edges.front, signedAngle, yMid);
      } else if (usesSoffitCanopyFraming(overhangVersion, edges.front)) {
        // v2 — single outer post under the closed soffit (beams cantilever from framing).
        this.addSouthSoffitCanopyPost(w, d, h, edges.front, signedAngle, yMid);
      } else if (sideWallOverhang) {
        // v3 — deep framed side walls carry east–west beams over the terrace.
        this.addSouthOverhangSideWalls(w, d, edges.front, signedAngle, yMid);
      }
    } else {
      // Pulpettak along depth (high south when fallSign > 0, high north when fallSign < 0).
      // The slab, barge boards, and fascia share one rotated assembly
      // so each board meets the next at an edge instead of occupying the same face.
      const angleRad = this.pulpetPitchRad();
      const fallSign = this.pulpetFallSign();
      const rearH = Math.max(h - Math.tan(angleRad) * d, 1.8);
      const yMid = (h + rearH) / 2;
      const roofThick = 0.1;
      const slopeLen = (d + edges.front + edges.back) / Math.cos(angleRad);
      const roofW = w + edges.left + edges.right;
      const zShift = (edges.front - edges.back) / 2;
      const roofCenterY = yMid + fallSign * zShift * Math.tan(angleRad) + (roofThick / 2) / Math.cos(angleRad);

      const assembly = new THREE.Group();
      assembly.position.set(0, roofCenterY, zShift);
      assembly.rotation.x = -fallSign * angleRad;

      const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(roofW, roofThick, slopeLen), roofMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      assembly.add(roofMesh);

      const overhangVersion = acceptRoofOverhangVersion(this.currentConfig.roofOverhangVersion);
      const blackCasing = usesBlackFasciaCasing(overhangVersion, edges.front);
      const fasciaT = blackCasing ? 0.04 : 0.022;
      const soffitT = 0.016;
      const eavesDrop = fasciaEavesDropM(blackCasing);
      const fasciaBottom = -roofThick / 2 - eavesDrop;
      const fasciaTop = roofThick / 2 + 0.008;
      const fasciaH = fasciaTop - fasciaBottom;
      const fasciaY = (fasciaBottom + fasciaTop) / 2;
      const bargeT = blackCasing ? 0.05 : 0.032;

      const bargeGeo = new THREE.BoxGeometry(bargeT, fasciaH, slopeLen + fasciaT * 2);
      const leftBarge = new THREE.Mesh(bargeGeo, roofEdgeTrimMat);
      leftBarge.position.set(-(roofW / 2 + bargeT / 2), fasciaY, 0);
      leftBarge.castShadow = true;
      assembly.add(leftBarge);
      const rightBarge = new THREE.Mesh(bargeGeo, roofEdgeTrimMat);
      rightBarge.position.set(roofW / 2 + bargeT / 2, fasciaY, 0);
      rightBarge.castShadow = true;
      assembly.add(rightBarge);

      const fasciaGeo = new THREE.BoxGeometry(roofW + bargeT * 2, fasciaH, fasciaT);
      const frontFascia = new THREE.Mesh(fasciaGeo, roofEdgeTrimMat);
      frontFascia.position.set(0, fasciaY, slopeLen / 2 + fasciaT / 2);
      frontFascia.castShadow = true;
      assembly.add(frontFascia);
      const rearFascia = new THREE.Mesh(fasciaGeo, roofEdgeTrimMat);
      rearFascia.position.set(0, fasciaY, -(slopeLen / 2 + fasciaT / 2));
      rearFascia.castShadow = true;
      assembly.add(rearFascia);

      // Continuous soffits close the underside of all overhangs so no interior framing or gaps are exposed
      const soffitMat = new THREE.MeshStandardMaterial({
        color: '#f7f5f1',
        roughness: 0.72,
        emissive: '#f3f0ea',
        emissiveIntensity: 0.45
      });
      const soffitY = fasciaBottom + soffitT / 2;
      const zWallFront = (d / 2 - zShift) / Math.cos(angleRad);
      const zWallRear = (-d / 2 - zShift) / Math.cos(angleRad);

      if (edges.front > 0.03) {
        const frontSoffitLen = Math.max(0.05, slopeLen / 2 - (zWallFront - 0.03));
        const frontSoffit = new THREE.Mesh(
          new THREE.BoxGeometry(roofW, soffitT, frontSoffitLen),
          soffitMat
        );
        frontSoffit.position.set(0, soffitY, slopeLen / 2 - frontSoffitLen / 2);
        frontSoffit.receiveShadow = true;
        assembly.add(frontSoffit);
      }

      if (edges.back > 0.03) {
        const rearSoffitLen = Math.max(0.05, (zWallRear + 0.03) - (-slopeLen / 2));
        const rearSoffit = new THREE.Mesh(
          new THREE.BoxGeometry(roofW, soffitT, rearSoffitLen),
          soffitMat
        );
        rearSoffit.position.set(0, soffitY, -slopeLen / 2 + rearSoffitLen / 2);
        rearSoffit.receiveShadow = true;
        assembly.add(rearSoffit);
      }

      const sideReach = Math.max(edges.left, edges.right);
      if (sideReach > 0.03) {
        const sideSoffitGeo = new THREE.BoxGeometry(sideReach, soffitT, slopeLen);
        for (const sign of [-1, 1]) {
          const sideSoffit = new THREE.Mesh(sideSoffitGeo, soffitMat);
          sideSoffit.position.set(sign * (w / 2 + sideReach / 2), soffitY, 0);
          sideSoffit.receiveShadow = true;
          assembly.add(sideSoffit);
        }
      }

      this.roofGroup.add(assembly);
    }
  }

  private addShallowRoof(
    w: number,
    d: number,
    h: number,
    overhang: number,
    pitchDeg: number,
    roofMat: THREE.Material,
    trimMat: THREE.Material
  ) {
    const angleRad = (pitchDeg * Math.PI) / 180;
    const roofThick = 0.07;
    const slopeLen = (d + overhang * 2) / Math.cos(angleRad);
    const roofW = w + overhang * 2;
    const yMid = h;
    const roofCenterY = yMid + (roofThick / 2) / Math.cos(angleRad);

    const assembly = new THREE.Group();
    assembly.position.set(0, roofCenterY, 0);
    assembly.rotation.x = -angleRad;

    const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(roofW, roofThick, slopeLen), roofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    assembly.add(roofMesh);

    const fasciaT = 0.028;
    const soffitT = 0.016;
    const drop = 0.14;
    const frameH = roofThick + drop;
    const frameY = -drop / 2 + 0.01;
    const band = (width: number, height: number, depth: number, x: number, z: number) => {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), trimMat);
      piece.position.set(x, frameY, z);
      piece.castShadow = true;
      assembly.add(piece);
    };

    band(roofW + fasciaT * 2, frameH, fasciaT, 0, slopeLen / 2 + fasciaT / 2);
    band(roofW + fasciaT * 2, frameH, fasciaT, 0, -(slopeLen / 2 + fasciaT / 2));
    band(fasciaT, frameH, slopeLen + fasciaT * 2, -(roofW / 2 + fasciaT / 2), 0);
    band(fasciaT, frameH, slopeLen + fasciaT * 2, roofW / 2 + fasciaT / 2, 0);

    // Perimeter coping capping strips (krönplåt / krönbeslag) seal the parapet top,
    // capping the fascia band and overlapping the roof surface by 6 cm to prevent any visible gap or exposed framing.
    const copingH = 0.014;
    const copingOverhang = 0.06;
    const copingY = frameY + frameH / 2 + copingH / 2;

    const frontCoping = new THREE.Mesh(
      new THREE.BoxGeometry(roofW + fasciaT * 2 + 0.008, copingH, fasciaT + copingOverhang),
      trimMat
    );
    frontCoping.position.set(0, copingY, slopeLen / 2 + fasciaT / 2 - copingOverhang / 2);
    frontCoping.castShadow = true;
    assembly.add(frontCoping);

    const rearCoping = new THREE.Mesh(
      new THREE.BoxGeometry(roofW + fasciaT * 2 + 0.008, copingH, fasciaT + copingOverhang),
      trimMat
    );
    rearCoping.position.set(0, copingY, -(slopeLen / 2 + fasciaT / 2 - copingOverhang / 2));
    rearCoping.castShadow = true;
    assembly.add(rearCoping);

    const sideCopingGeo = new THREE.BoxGeometry(fasciaT + copingOverhang, copingH, slopeLen + fasciaT * 2 + 0.008);
    const leftCoping = new THREE.Mesh(sideCopingGeo, trimMat);
    leftCoping.position.set(-(roofW / 2 + fasciaT / 2 - copingOverhang / 2), copingY, 0);
    leftCoping.castShadow = true;
    assembly.add(leftCoping);

    const rightCoping = new THREE.Mesh(sideCopingGeo, trimMat);
    rightCoping.position.set(roofW / 2 + fasciaT / 2 - copingOverhang / 2, copingY, 0);
    rightCoping.castShadow = true;
    assembly.add(rightCoping);

    if (overhang > 0.04) {
      const soffitMat = new THREE.MeshStandardMaterial({
        color: '#f7f5f1',
        roughness: 0.72,
        emissive: '#f3f0ea',
        emissiveIntensity: 0.45
      });
      const soffitY = frameY - frameH / 2 + soffitT / 2;
      const zWallFront = (d / 2) / Math.cos(angleRad);
      const zWallRear = -(d / 2) / Math.cos(angleRad);

      const frontSoffitLen = Math.max(0.04, slopeLen / 2 - (zWallFront - 0.02));
      const frontSoffit = new THREE.Mesh(new THREE.BoxGeometry(roofW, soffitT, frontSoffitLen), soffitMat);
      frontSoffit.position.set(0, soffitY, slopeLen / 2 - frontSoffitLen / 2);
      assembly.add(frontSoffit);

      const rearSoffitLen = Math.max(0.04, (zWallRear + 0.02) - (-slopeLen / 2));
      const rearSoffit = new THREE.Mesh(new THREE.BoxGeometry(roofW, soffitT, rearSoffitLen), soffitMat);
      rearSoffit.position.set(0, soffitY, -slopeLen / 2 + rearSoffitLen / 2);
      assembly.add(rearSoffit);

      const sideReach = overhang;
      const sideSoffitGeo = new THREE.BoxGeometry(sideReach, soffitT, slopeLen);
      for (const sign of [-1, 1]) {
        const sideSoffit = new THREE.Mesh(sideSoffitGeo, soffitMat);
        sideSoffit.position.set(sign * (w / 2 + sideReach / 2), soffitY, 0);
        assembly.add(sideSoffit);
      }
    } else {
      const closureT = 0.02;
      const closureY = frameY - frameH / 2 + closureT / 2;
      const bandClosureFront = new THREE.Mesh(new THREE.BoxGeometry(roofW, closureT, 0.04), trimMat);
      bandClosureFront.position.set(0, closureY, slopeLen / 2 - 0.02);
      assembly.add(bandClosureFront);
      const bandClosureRear = new THREE.Mesh(new THREE.BoxGeometry(roofW, closureT, 0.04), trimMat);
      bandClosureRear.position.set(0, closureY, -slopeLen / 2 + 0.02);
      assembly.add(bandClosureRear);
      const sideClosureGeo = new THREE.BoxGeometry(0.04, closureT, slopeLen);
      for (const sign of [-1, 1]) {
        const sideClosure = new THREE.Mesh(sideClosureGeo, trimMat);
        sideClosure.position.set(sign * (roofW / 2 - 0.02), closureY, 0);
        assembly.add(sideClosure);
      }
    }

    this.roofGroup.add(assembly);
  }

  private addGableRoof(
    w: number,
    d: number,
    h: number,
    overhang: number,
    roofMat: THREE.Material,
    trimMat: THREE.Material
  ) {
    const angleRad = this.gablePitchRad();
    const rise = Math.tan(angleRad) * (d / 2);
    const ridgeY = h + rise;
    const roofThick = 0.07;
    const roofW = w + overhang * 2;
    const slopeLen = (d / 2 + overhang) / Math.cos(angleRad) + 0.06;
    const bargeT = 0.028;
    // Inner end is local z = -bargeInset, which lands in the middle of the nockbalk after the slope rotation.
    const bargeLen = slopeLen + 0.12;
    const bargeInset = 0.02;

    const addSlope = (sign: 1 | -1) => {
      const slope = new THREE.Group();
      slope.position.set(0, ridgeY, 0);
      slope.rotation.x = sign * angleRad;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(roofW, roofThick, slopeLen), roofMat);
      mesh.position.set(0, roofThick / 2 + 0.012, sign * (slopeLen / 2 - 0.1));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      slope.add(mesh);

      const bargeGeo = new THREE.BoxGeometry(bargeT, roofThick + 0.02, bargeLen);
      const bargeZ = sign * (bargeLen / 2 - bargeInset);
      const bargeY = roofThick / 2 + 0.008;
      const leftBarge = new THREE.Mesh(bargeGeo, trimMat);
      leftBarge.position.set(-(roofW / 2 + bargeT / 2 + 0.001), bargeY, bargeZ);
      leftBarge.castShadow = true;
      slope.add(leftBarge);
      const rightBarge = new THREE.Mesh(bargeGeo, trimMat);
      rightBarge.position.set(roofW / 2 + bargeT / 2 + 0.001, bargeY, bargeZ);
      rightBarge.castShadow = true;
      slope.add(rightBarge);

      const fasciaT = 0.028;
      const fasciaH = roofThick + 0.06;
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(roofW + 0.02, fasciaH, fasciaT),
        trimMat
      );
      fascia.position.set(0, roofThick / 2 - 0.02, sign * (slopeLen - fasciaT / 2));
      fascia.castShadow = true;
      slope.add(fascia);

      // Close eave overhang underside with soffit meeting the wall plate
      if (overhang > 0.04) {
        const soffitMat = new THREE.MeshStandardMaterial({
          color: '#f7f5f1',
          roughness: 0.72,
          emissive: '#f3f0ea',
          emissiveIntensity: 0.45
        });
        const eaveSoffitLen = (overhang / Math.cos(angleRad)) + 0.05;
        const eaveSoffit = new THREE.Mesh(
          new THREE.BoxGeometry(roofW, 0.016, eaveSoffitLen),
          soffitMat
        );
        eaveSoffit.position.set(0, -0.01, sign * (slopeLen - eaveSoffitLen / 2));
        slope.add(eaveSoffit);
      }

      this.roofGroup.add(slope);
    };

    addSlope(1);
    addSlope(-1);

    // Nockbalk. Height matches the barge boards where they meet the beam, so the boards die into it flush.
    const beamH = 0.07;
    const beamD = 0.16;
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(roofW + bargeT * 2 + 0.004, beamH, beamD),
      new THREE.MeshStandardMaterial({ color: '#e4d2b4', roughness: 0.68 })
    );
    beam.position.set(0, ridgeY + 0.02, 0);
    beam.castShadow = true;
    this.roofGroup.add(beam);

    const ridge = new THREE.Mesh(
      new THREE.BoxGeometry(roofW + bargeT * 2 + 0.004, 0.035, beamD + 0.04),
      roofMat
    );
    ridge.position.set(0, ridgeY + 0.02 + beamH / 2 + 0.012, 0);
    ridge.castShadow = true;
    this.roofGroup.add(ridge);
  }

  private buildContactShadow(w: number, d: number) {
    if (this.contactShadow) {
      this.scene.remove(this.contactShadow);
      this.contactShadow.geometry.dispose();
      (this.contactShadow.material as THREE.Material).dispose();
      this.contactShadow = null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 18, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(30, 41, 59, 0.28)');
    gradient.addColorStop(1, 'rgba(30, 41, 59, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 2.4, d + 2.4),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    this.contactShadow = shadow;
    this.scene.add(shadow);
  }

  /** Angle bracket / hurricane seat at a rafter–plate junction (visible in framing guide). */
  private addRafterSeatClip(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    along: 'x' | 'z' = 'z'
  ) {
    const metal = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.35,
      metalness: 0.85
    });
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.04), metal);
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.012), metal);
    leg.position.set(x, y, z);
    upright.position.set(x, y + 0.025, z + (along === 'z' ? -0.014 : 0));
    if (along === 'x') {
      upright.position.set(x - 0.014, y + 0.025, z);
    }
    for (const mesh of [leg, upright]) {
      mesh.castShadow = true;
      mesh.userData.framingStep = 6;
      mesh.userData.ownMaterial = metal;
      mesh.userData.framingNameSv = 'Vinkelbeslag takfot (lyftförankring)';
      mesh.userData.framingNameEn = 'Rafter Seat Angle (Uplift Tie)';
      mesh.userData.dimension = '90×90×65 mm · ankarspik 4,0×40';
      parent.add(mesh);
    }
  }

  private buildRafters(w: number, d: number, h: number, _wt: number) {
    const ghost = this.loftCutaway();
    const rafterMat = ghost
      ? this.ghostBeamMaterial()
      : new THREE.MeshStandardMaterial({
          color: '#eedec5',
          roughness: 0.65,
          metalness: 0.02
        });

    const isPulpettak = this.currentConfig.roofType === 'pulpettak';
    const angleRad = this.pulpetPitchRad();
    const fallSign = this.pulpetFallSign();
    const rearH = isPulpettak ? Math.max(h - Math.tan(angleRad) * d, 2.4) : h;
    const beamParent = ghost ? this.trussesGroup : this.framingGroup;
    const showClips = !ghost && Boolean(this.currentConfig.framingWalkthrough || this.framingVisible());
    // Stamp ownMaterial so syncFramingWalkthrough does not replace ghost beams with opaque timber.
    const placeBeam = (mesh: THREE.Mesh) => {
      mesh.userData.ownMaterial = rafterMat;
      mesh.userData.framingStep = 6;
      mesh.castShadow = !ghost;
      beamParent.add(mesh);
    };

    const rafterW = 0.045;
    const rafterH = ghost ? 0.145 : 0.195;
    // Keep outer roof rafters strictly inside the exterior envelope/cladding on both sides
    const rafterInset = 0.09;
    const spanW = w - rafterInset * 2;
    const count = Math.max(2, Math.floor(spanW / 0.6) + 1); // cc 600 mm
    const spacing = spanW / (count - 1);

    if (isPulpettak && this.roofFallsAlongWidth()) {
      const lowH = Math.max(h - Math.tan(angleRad) * w, 2.4);
      const edges = this.roofEdgeOverhangs(w, d);
      const overhangVersion = acceptRoofOverhangVersion(this.currentConfig.roofOverhangVersion);
      const beamsAlongDepth = roofBeamsAlongDepthForOverhang(overhangVersion, true);
      const depth = ghost ? 0.145 : 0.1;
      const plateY = (x: number) => (h + lowH) / 2 + fallSign * x * Math.tan(angleRad);

      if (beamsAlongDepth) {
        // v2: beams run north→south and cantilever into the south overhang.
        const southTail = Math.max(ghost ? 0.2 : 0, edges.front);
        const z0 = -d / 2 + rafterInset;
        const z1 = d / 2 + southTail - (ghost ? 0 : 0.04);
        const beamLen = Math.max(0.8, z1 - z0);
        const midZ = (z0 + z1) / 2;
        const xCount = Math.max(2, Math.floor(spanW / 0.6) + 1);
        const xSpacing = spanW / (xCount - 1);
        const rafterGeo = new THREE.BoxGeometry(rafterW, depth, beamLen);

        for (let i = 0; i < xCount; i++) {
          const rx = -w / 2 + rafterInset + i * xSpacing;
          const rafter = new THREE.Mesh(rafterGeo, rafterMat);
          rafter.position.set(rx, plateY(rx) - depth / 2 - (ghost ? 0 : 0.016), midZ);
          rafter.userData.framingNameSv = 'Takbjälke (utsprång norr→söder)';
          rafter.userData.framingNameEn = 'Roof Beam (Overhang north→south)';
          rafter.userData.dimension = `${Math.round(rafterW * 1000)}×${Math.round(depth * 1000)} mm C24 cc 600 mm`;
          placeBeam(rafter);
          if (showClips) {
            this.addRafterSeatClip(beamParent, rx, plateY(rx) - 0.04, d / 2 - 0.1, 'z');
            this.addRafterSeatClip(beamParent, rx, plateY(rx) - 0.04, -(d / 2 - 0.1), 'z');
          }
        }
      } else {
        // v1 / v3: beams run east–west with the fall (high east → low west or high west → low east).
        const slopeAngle = Math.atan2(h - lowH, w);
        const span = Math.hypot(w, h - lowH);
        const sideWallOverhang = usesOverhangSideWalls(overhangVersion, edges.front);
        const southTail = sideWallOverhang
          ? edges.front
          : ghost
            ? Math.max(0.2, edges.front)
            : 0;
        const slopeLen = span - (ghost ? 0 : 0.1);
        const midY = (h + lowH) / 2 - depth / 2 - (ghost ? 0 : 0.016);
        const zSpan = d - rafterInset * 2 + southTail;
        const zCount = Math.max(2, Math.floor(zSpan / 0.6) + 1);
        const zSpacing = zSpan / (zCount - 1);
        const z0 = -d / 2 + rafterInset;
        const rafterGeo = new THREE.BoxGeometry(slopeLen, depth, rafterW);
        const eastClipY = (fallSign > 0 ? h : lowH) - 0.04;
        const westClipY = (fallSign > 0 ? lowH : h) - 0.04;

        for (let i = 0; i < zCount; i++) {
          const rz = z0 + i * zSpacing;
          const rafter = new THREE.Mesh(rafterGeo, rafterMat);
          rafter.position.set(0, midY, rz);
          // Lift +X (east) when fallSign > 0, or −X (west) when fallSign < 0.
          rafter.rotation.z = fallSign * slopeAngle;
          rafter.userData.framingNameSv = fallSign > 0
            ? 'Takstol / takbalk (pulpettak öst→väst)'
            : 'Takstol / takbalk (pulpettak väst→öst)';
          rafter.userData.framingNameEn = fallSign > 0
            ? 'Rafter / Roof Beam (Mono-pitch east→west)'
            : 'Rafter / Roof Beam (Mono-pitch west→east)';
          rafter.userData.dimension = `${Math.round(rafterW * 1000)}×${Math.round(depth * 1000)} mm C24 cc 600 mm`;
          placeBeam(rafter);
          if (showClips) {
            this.addRafterSeatClip(beamParent, w / 2 - 0.12, eastClipY, rz, 'x');
            this.addRafterSeatClip(beamParent, -(w / 2 - 0.12), westClipY, rz, 'x');
          }
        }
      }
    } else if (isPulpettak) {
      const slopeAngle = Math.atan2(h - rearH, d);
      const span = Math.hypot(d, h - rearH);
      // In ghost/cutaway mode rafter tails project for framing inspection. In exterior envelope mode they stay inside.
      const tail = ghost ? 0.45 : 0;
      const depth = ghost ? 0.145 : 0.1;
      const slopeLen = span + tail - (ghost ? 0 : 0.10);
      const rafterGeo = new THREE.BoxGeometry(rafterW, depth, slopeLen);
      const shift = tail / 2;
      const midY = (h + rearH) / 2 - depth / 2 - (ghost ? 0 : 0.016);
      const frontClipY = (fallSign > 0 ? h : rearH) - 0.04;
      const rearClipY = (fallSign > 0 ? rearH : h) - 0.04;

      for (let i = 0; i < count; i++) {
        const rx = -w / 2 + rafterInset + i * spacing;
        const rafter = new THREE.Mesh(rafterGeo, rafterMat);
        rafter.position.set(
          rx,
          midY + Math.sin(slopeAngle) * shift,
          fallSign * Math.cos(slopeAngle) * shift
        );
        rafter.rotation.x = -fallSign * slopeAngle;
        rafter.userData.framingNameSv = 'Takstol / takbalk (pulpettak)';
        rafter.userData.framingNameEn = 'Rafter / Roof Beam (Mono-pitch)';
        rafter.userData.dimension = `${Math.round(rafterW * 1000)}×${Math.round(depth * 1000)} mm C24 cc 600 mm`;
        placeBeam(rafter);
        if (showClips) {
          this.addRafterSeatClip(beamParent, rx, frontClipY, d / 2 - 0.1, 'z');
          this.addRafterSeatClip(beamParent, rx, rearClipY, -(d / 2 - 0.1), 'z');
        }
      }
    } else if (this.currentConfig.roofType === 'flackt') {
      const shallowAngle = (2 * Math.PI) / 180;
      const len = ghost ? d + 0.7 : d - 0.12;
      const depth = ghost ? rafterH : 0.12;
      const rafterGeo = new THREE.BoxGeometry(rafterW, depth, len);
      for (let i = 0; i < count; i++) {
        const rx = -w / 2 + rafterInset + i * spacing;
        const rafter = new THREE.Mesh(rafterGeo, rafterMat);
        rafter.position.set(rx, h - (ghost ? rafterH / 2 - 0.04 : 0.12), 0);
        rafter.rotation.x = -shallowAngle;
        rafter.userData.framingNameSv = 'Flack takbjälke';
        rafter.userData.framingNameEn = 'Flat Roof Joist';
        rafter.userData.dimension = `${Math.round(rafterW * 1000)}×${Math.round(depth * 1000)} mm C24 cc 600 mm`;
        placeBeam(rafter);
        if (showClips) {
          this.addRafterSeatClip(beamParent, rx, h - 0.08, d / 2 - 0.12, 'z');
          this.addRafterSeatClip(beamParent, rx, h - 0.08, -(d / 2 - 0.12), 'z');
        }
      }
    } else {
      const gableAngle = this.gablePitchRad();
      const rise = Math.tan(gableAngle) * (d / 2);
      const slopeLen = (d / 2) / Math.cos(gableAngle) + (ghost ? 0.25 : -0.05);
      const rafterGeo = new THREE.BoxGeometry(rafterW, rafterH, slopeLen);
      const y = h + rise / 2 - rafterH / 2 + (ghost ? 0.04 : -0.02);

      for (let i = 0; i < count; i++) {
        const rx = -w / 2 + rafterInset + i * spacing;
        const frontRafter = new THREE.Mesh(rafterGeo, rafterMat);
        frontRafter.position.set(rx, y, d / 4);
        frontRafter.rotation.x = gableAngle;
        frontRafter.userData.framingNameSv = 'Takstol / taksparre (fram)';
        frontRafter.userData.framingNameEn = 'Rafter / Truss Member (Front)';
        frontRafter.userData.dimension = `${Math.round(rafterW * 1000)}×${Math.round(rafterH * 1000)} mm C24 cc 600 mm`;
        placeBeam(frontRafter);

        const rearRafter = new THREE.Mesh(rafterGeo, rafterMat);
        rearRafter.position.set(rx, y, -d / 4);
        rearRafter.rotation.x = -gableAngle;
        rearRafter.userData.framingNameSv = 'Takstol / taksparre (bak)';
        rearRafter.userData.framingNameEn = 'Rafter / Truss Member (Rear)';
        rearRafter.userData.dimension = `${Math.round(rafterW * 1000)}×${Math.round(rafterH * 1000)} mm C24 cc 600 mm`;
        placeBeam(rearRafter);
        if (showClips) {
          this.addRafterSeatClip(beamParent, rx, h - 0.02, d / 2 - 0.08, 'z');
          this.addRafterSeatClip(beamParent, rx, h - 0.02, -(d / 2 - 0.08), 'z');
        }
      }
    }
  }

  private addLoftPiece(object: THREE.Object3D) {
    (this.loftBuildParent ?? this.loftGroup).add(object);
  }

  /** Whether architectural wall framing / studs should be shown. */
  private framingVisible(): boolean {
    return loftWallStudsVisible(
      this.currentConfig.showInnerWalls ?? true,
      this.currentConfig.viewMode,
      this.loftCutaway()
    );
  }

  /** Uprights along the loft railing. They share the inner-wall switch. */
  private loftStudGroup() {
    const group = new THREE.Group();
    group.userData.loftStuds = true;
    group.visible = this.currentConfig.showInnerWalls !== false;
    return group;
  }

  /** Loft framing studs inside the exterior walls. Only shown when viewing studs. */
  private loftWallStudGroup() {
    const group = new THREE.Group();
    group.userData.loftWallStuds = true;
    group.visible = this.framingVisible();
    return group;
  }

  private syncLoftStuds() {
    const showRailing = this.currentConfig.showInnerWalls !== false;
    const showWallStuds = this.framingVisible();
    this.loftGroup.traverse((object) => {
      if (object.userData.loftStuds) object.visible = showRailing;
      if (object.userData.loftWallStuds) object.visible = showWallStuds;
    });
  }

  // --- Loft Construction with side or end placement, area sizes and a 3D stair ---
  private buildLoft(width: number, depth: number, h: number, wt: number) {
    const loftArea = this.currentConfig.loftAreaSqMeters ?? 10.95;
    const placement = this.currentConfig.loftPlacement ?? 'vanster';
    const isTwoLofts = this.currentConfig.loftCount === 'tva';
    const endOn = !isTwoLofts && (placement === 'fram' || placement === 'bak');
    // A front or back deck is the left-hand loft, built with the axes swapped, then turned.
    const w = endOn ? depth : width;
    const d = endOn ? width : depth;
    const side: LoftPlacement = endOn ? 'vanster' : placement;
    this.loftBuildParent = this.loftGroup;
    if (endOn) {
      const host = new THREE.Group();
      host.rotation.y = loftEndRotation(placement);
      this.loftGroup.add(host);
      this.loftBuildParent = host;
    }

    const isConcrete = Boolean(this.currentConfig.concreteBase && !this.concreteFoundationOnly());
    const concreteH = isConcrete ? this.concreteCrownM() : 0.25;

    // Total house footprint reference for size-30 is 27.38 m2; for concrete base use actual plan area
    const houseAreaRef = isConcrete
      ? (this.currentConfig.widthMm / 1000) * (this.currentConfig.depthMm / 1000)
      : (this.currentConfig.widthMm === 4800 ? 13.7
        : this.currentConfig.widthMm === 5800 ? 22.8
        : this.currentConfig.widthMm === 8000 ? 36.5
        : 27.38);

    const areaFraction = Math.min(1.0, Math.max(0.25, loftArea / houseAreaRef));
    const interiorW = w - wt * 2;
    const interiorD = d - wt * 2;

    const loftD = interiorD;
    // A full concrete storey carries the deck; foundation-only mode uses the normal timber loft level.
    const joistH = 0.195; // 195 mm floor joists (45x195 mm bjälklag)
    const joistW = 0.045; // 45 mm joist thickness
    const floorboardThick = 0.028; // 28 mm massive granplank
    const loftElev = isConcrete ? concreteH + joistH : loftJoistTop(h);

    const timberMat = new THREE.MeshStandardMaterial({
      color: '#dfcaa6',
      roughness: 0.6,
      metalness: 0.02
    });

    const floorMat = new THREE.MeshStandardMaterial({
      color: '#e7d8c0',
      roughness: 0.45,
      metalness: 0.02
    });

    const walledLoftRooms = this.interiorGroup.children
      .filter((child) => child.userData.type === 'room_zone' && isLoftRoom(child.position.y))
      .map((child) => ({
        x: child.position.x,
        z: child.position.z,
        w: Number(child.userData.w) || 1,
        d: Number(child.userData.d) || 1,
        wallsVisible: child.userData.wallsVisible !== false
      }));
    const { hx: railHx, hz: railHz } = innerHalf(width, depth);
    const railBlockedHouse = (() => {
      if (isTwoLofts) {
        const eachW = Math.min(interiorW * 0.42, (interiorW * areaFraction) / 2);
        const leftDeck: LoftBounds = {
          minX: -railHx,
          maxX: -railHx + eachW,
          minZ: -railHz,
          maxZ: railHz,
          loftDepth: eachW
        };
        const rightDeck: LoftBounds = {
          minX: railHx - eachW,
          maxX: railHx,
          minZ: -railHz,
          maxZ: railHz,
          loftDepth: eachW
        };
        return [
          ...loftRailBlockedSpans(walledLoftRooms, leftDeck, 'vanster'),
          ...loftRailBlockedSpans(walledLoftRooms, rightDeck, 'hoger')
        ];
      }
      const deck = loftDeckBounds(width, depth, loftArea, placement, false, isConcrete);
      return loftRailBlockedSpans(walledLoftRooms, deck, placement);
    })();
    // Section-local Z along the open edge. Side lofts share house Z; front/back decks are rotated.
    const railBlockedAlong = (() => {
      if (!endOn) return railBlockedHouse;
      if (placement === 'fram') {
        return railBlockedHouse.map((s) => ({ min: -s.max, max: -s.min }));
      }
      return railBlockedHouse;
    })();

    const buildSingleLoftSection = (
      sectionW: number,
      startX: number,
      isLeftSection: boolean,
      stairAttached: boolean
    ) => {
      const sectionGroup = new THREE.Group();
      const edgeX = isLeftSection ? startX + sectionW : startX;
      const stairType = this.currentConfig.loftStairType ?? 'straight';
      const stairPos = this.currentConfig.loftStairPosition ?? 'front';
      const stairMiddle = stairPos === 'middle';
      const stairEndSign = stairPos === 'back' ? -1 : 1;
      const opening = stairAttached && this.currentConfig.hasLoftStair
        ? loftStairOpening(stairType, sectionW, loftD)
        : null;
      const openingInnerX = opening
        ? (isLeftSection ? edgeX - opening.width : edgeX + opening.width)
        : edgeX;

      // 1. Floor Joists (Loftbjälklag 45x195 mm cc 600 mm) - visible from below matching Image 4
      const joistCount = Math.max(3, Math.floor(sectionW / 0.6) + 1);
      const joistSpacing = sectionW / (joistCount - 1);

      for (let j = 0; j < joistCount; j++) {
        const jx = startX + j * joistSpacing;
        const crossesOpening = opening && (isLeftSection ? jx > openingInnerX : jx < openingInnerX);
        if (crossesOpening && stairMiddle && opening) {
          const halfRemain = (loftD - opening.depth) / 2;
          for (const sign of [-1, 1] as const) {
            const joistMesh = new THREE.Mesh(
              new THREE.BoxGeometry(joistW, joistH, halfRemain),
              timberMat
            );
            joistMesh.position.set(
              jx,
              loftElev - joistH / 2,
              sign * (opening.depth / 2 + halfRemain / 2)
            );
            joistMesh.castShadow = true;
            sectionGroup.add(joistMesh);
          }
          continue;
        }
        const joistDepth = crossesOpening ? loftD - opening!.depth : loftD;
        const joistGeo = new THREE.BoxGeometry(joistW, joistH, joistDepth);
        const joistMesh = new THREE.Mesh(joistGeo, timberMat);
        joistMesh.position.set(
          jx,
          loftElev - joistH / 2,
          crossesOpening ? -stairEndSign * opening!.depth / 2 : 0
        );
        joistMesh.castShadow = true;
        sectionGroup.add(joistMesh);
      }

      // Outer Edge Carrier Beam (Bärlina / Kantbjälke 45x195 mm) along the open room edge
      if (opening && stairMiddle) {
        const halfRemain = (loftD - opening.depth) / 2;
        for (const sign of [-1, 1] as const) {
          const rimBeam = new THREE.Mesh(
            new THREE.BoxGeometry(joistW * 1.5, joistH, halfRemain),
            timberMat
          );
          rimBeam.position.set(
            edgeX,
            loftElev - joistH / 2,
            sign * (opening.depth / 2 + halfRemain / 2)
          );
          rimBeam.castShadow = true;
          sectionGroup.add(rimBeam);
        }
      } else {
        const rimDepth = opening ? loftD - opening.depth : loftD;
        const rimBeamGeo = new THREE.BoxGeometry(joistW * 1.5, joistH, rimDepth);
        const rimBeam = new THREE.Mesh(rimBeamGeo, timberMat);
        rimBeam.position.set(
          edgeX,
          loftElev - joistH / 2,
          opening ? -stairEndSign * opening.depth / 2 : 0
        );
        rimBeam.castShadow = true;
        sectionGroup.add(rimBeam);
      }

      // 2. Top Floorboard Surface (Granplank 28x120 mm) matching Image 5
      const addFloorPanel = (panelW: number, panelD: number, x: number, z: number) => {
        if (panelW <= 0.01 || panelD <= 0.01) return;
        const floorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(panelW, floorboardThick, panelD),
          floorMat
        );
        floorMesh.position.set(x, loftElev + floorboardThick / 2, z);
        floorMesh.receiveShadow = true;
        floorMesh.castShadow = true;
        floorMesh.userData.loftFloorPanel = true;
        sectionGroup.add(floorMesh);
      };

      // First uncut full-length joist outside the stair opening so stairwell headers frame
      // flush into a continuous loft joist instead of terminating in mid-air.
      const trimmerX = (() => {
        if (!opening) return openingInnerX;
        let best = isLeftSection ? startX : startX + sectionW;
        for (let j = 0; j < joistCount; j++) {
          const jx = startX + j * joistSpacing;
          if (isLeftSection) {
            if (jx <= openingInnerX && jx > best) best = jx;
          } else {
            if (jx >= openingInnerX && jx < best) best = jx;
          }
        }
        return best;
      })();
      const headerWidth = opening ? Math.abs(edgeX - trimmerX) : 0;
      const headerCenterX = (edgeX + trimmerX) / 2;

      if (opening && stairMiddle) {
        const halfRemain = (loftD - opening.depth) / 2;
        for (const sign of [-1, 1] as const) {
          addFloorPanel(
            sectionW,
            halfRemain,
            startX + sectionW / 2,
            sign * (opening.depth / 2 + halfRemain / 2)
          );
        }
        const sideWidth = sectionW - opening.width;
        const sideX = isLeftSection
          ? startX + sideWidth / 2
          : startX + opening.width + sideWidth / 2;
        addFloorPanel(sideWidth, opening.depth, sideX, 0);
        for (const sign of [-1, 1] as const) {
          const header = new THREE.Mesh(
            new THREE.BoxGeometry(headerWidth, joistH, joistW * 1.5),
            timberMat
          );
          header.position.set(
            headerCenterX,
            loftElev - joistH / 2,
            sign * (opening.depth / 2)
          );
          header.castShadow = true;
          sectionGroup.add(header);
        }
      } else if (opening) {
        const remainingDepth = loftD - opening.depth;
        addFloorPanel(
          sectionW,
          remainingDepth,
          startX + sectionW / 2,
          -stairEndSign * opening.depth / 2
        );

        const sideWidth = sectionW - opening.width;
        const sideX = isLeftSection
          ? startX + sideWidth / 2
          : startX + opening.width + sideWidth / 2;
        addFloorPanel(
          sideWidth,
          opening.depth,
          sideX,
          stairEndSign * (loftD / 2 - opening.depth / 2)
        );

        // Header beam closes the cut joists and connects flush into the first uncut loft joist.
        const header = new THREE.Mesh(
          new THREE.BoxGeometry(headerWidth, joistH, joistW * 1.5),
          timberMat
        );
        header.position.set(
          headerCenterX,
          loftElev - joistH / 2,
          stairEndSign * (loftD / 2 - opening.depth)
        );
        header.castShadow = true;
        sectionGroup.add(header);
      } else {
        addFloorPanel(sectionW, loftD, startX + sectionW / 2, 0);
      }

      // 2b. Vertical Glulam Support Columns (Limträpelare 90×90 mm) carrying the open edge & stair corner down to the floor
      if (!isConcrete && sectionW < interiorW * 0.95) {
        const postW = 0.09;
        const postBottomY = INTERIOR_FLOOR_TOP;
        const postTopY = loftElev - joistH;
        const postH = Math.max(0.5, postTopY - postBottomY);
        const shoeMat = new THREE.MeshStandardMaterial({
          color: '#334155',
          roughness: 0.45,
          metalness: 0.65
        });
        const postZs = loftSupportPostZs({
          loftD,
          openingDepth: opening ? opening.depth : 0,
          stairPos,
          postW
        });
        for (const pz of postZs) {
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(postW, postH, postW),
            timberMat
          );
          post.position.set(edgeX, postBottomY + postH / 2, pz);
          post.castShadow = true;
          post.receiveShadow = true;
          sectionGroup.add(post);

          const shoe = new THREE.Mesh(
            new THREE.BoxGeometry(postW + 0.012, 0.06, postW + 0.012),
            shoeMat
          );
          shoe.position.set(edgeX, postBottomY + 0.03, pz);
          sectionGroup.add(shoe);
        }
      }

      // 3. Safety Railing (Skyddsräcke 850 mm) along the open inner edge.
      // Walled loft bedrooms replace the rail on their open-edge side; the stair gap stays open.
      if (sectionW < interiorW * 0.95) {
        const railH = 0.85;
        const stairGap = opening?.depth ?? 0;
        const studs = this.loftStudGroup();
        const addRail = (railLength: number, railCenterZ: number) => {
          if (railLength <= 0.05) return;
          const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, railLength), timberMat);
          handrail.position.set(edgeX, loftElev + railH, railCenterZ);
          studs.add(handrail);
          const balusterCount = Math.max(1, Math.floor(railLength / 0.12));
          for (let b = 0; b <= balusterCount; b++) {
            const bz = railCenterZ - railLength / 2 + (railLength / balusterCount) * b;
            const baluster = new THREE.Mesh(new THREE.BoxGeometry(0.025, railH, 0.025), timberMat);
            baluster.position.set(edgeX, loftElev + railH / 2, bz);
            studs.add(baluster);
          }
        };
        const addRailSegment = (segMin: number, segMax: number) => {
          const len = segMax - segMin;
          if (len <= 0.05) return;
          addRail(len, (segMin + segMax) / 2);
        };
        const railBlocked = railBlockedAlong;
        const rawSegments: { min: number; max: number }[] = [];
        if (stairMiddle && stairGap > 0) {
          const half = (loftD - stairGap) / 2;
          rawSegments.push(
            { min: -(stairGap / 2 + half), max: -stairGap / 2 },
            { min: stairGap / 2, max: stairGap / 2 + half }
          );
        } else {
          const center = -stairEndSign * stairGap / 2;
          const len = loftD - stairGap;
          rawSegments.push({ min: center - len / 2, max: center + len / 2 });
        }
        for (const seg of rawSegments) {
          for (const kept of subtractRailSpans(seg.min, seg.max, railBlocked)) {
            addRailSegment(kept.min, kept.max);
          }
        }
        // Continue the loft safety railing tightly along the side edge(s) of the stair opening
        // right up to the top step entrance so nobody can step sideways into the stairwell.
        if (opening && opening.width > 0.15) {
          const innerX = startX < edgeX ? edgeX - opening.width : edgeX + opening.width;
          const returnLen = Math.abs(innerX - edgeX);
          const returnMidX = (edgeX + innerX) / 2;
          const addReturnRail = (rz: number) => {
            const topRail = new THREE.Mesh(new THREE.BoxGeometry(returnLen, 0.04, 0.05), timberMat);
            topRail.position.set(returnMidX, loftElev + railH, rz);
            studs.add(topRail);
            const balusterCount = Math.max(1, Math.floor(returnLen / 0.12));
            for (let b = 0; b <= balusterCount; b++) {
              const bx = Math.min(edgeX, innerX) + (returnLen / balusterCount) * b;
              const baluster = new THREE.Mesh(new THREE.BoxGeometry(0.025, railH, 0.025), timberMat);
              baluster.position.set(bx, loftElev + railH / 2, rz);
              studs.add(baluster);
            }
          };
          if (stairMiddle) {
            addReturnRail(-opening.depth / 2);
            addReturnRail(opening.depth / 2);
          } else {
            addReturnRail(stairEndSign * (loftD / 2 - opening.depth));
          }
        }
        sectionGroup.add(studs);
      }

      // 4. Structural Support Framing for Concrete / Timber Combo:
      // When loft is placed partially on concrete walls and partially over the open front extension
      if (isConcrete && endOn) {
        const shell = this.timberShell();
        const cd = (this.currentConfig.concreteDepthMm ?? 5200) / 1000;
        // In world coordinates, front of concrete house is at cd / 2.
        // In houseGroup coordinates: z_hg = cd / 2 - shell.z.
        // In host coordinates (rotated by +PI/2, where z_hg = -x_host):
        const xConcreteFront = -(cd / 2 - shell.z);
        const slabBase = 0.25;

        // Post and stud dimensions
        const postW = 0.115; // 115x115 mm limträpelare
        const postD = 0.115;
        const studW = 0.045; // 45x145 mm reglar
        const studD = 0.145;

        // A. Carrier beam (Bärlina 90x195 mm) at the concrete front line
        // Spans the full width of the house from left to right concrete wall
        const carrierH = joistH;
        const carrierW = 0.09;
        const frontCarrier = new THREE.Mesh(
          new THREE.BoxGeometry(carrierW, carrierH, loftD),
          timberMat
        );
        frontCarrier.position.set(xConcreteFront, concreteH - carrierH / 2, 0);
        frontCarrier.castShadow = true;
        sectionGroup.add(frontCarrier);

        // B. Intermediate support columns under the front carrier beam (dividing into 3 bays)
        const frontPostH = (concreteH - carrierH) - slabBase;
        if (frontPostH > 0.1) {
          const postY = slabBase + frontPostH / 2;
          const leftCol = new THREE.Mesh(new THREE.BoxGeometry(postW, frontPostH, postD), timberMat);
          leftCol.position.set(xConcreteFront, postY, -loftD / 4);
          leftCol.castShadow = true;
          sectionGroup.add(leftCol);

          const rightCol = new THREE.Mesh(new THREE.BoxGeometry(postW, frontPostH, postD), timberMat);
          rightCol.position.set(xConcreteFront, postY, loftD / 4);
          rightCol.castShadow = true;
          sectionGroup.add(rightCol);
        }

        // C. Columns on top of the concrete front corners
        // Resting directly on the concrete wall ends at concreteH (2.5m)
        const wallStuds = this.loftWallStudGroup();
        const cornerStudH = (loftElev + 0.85) - concreteH;
        const leftCornerPost = new THREE.Mesh(new THREE.BoxGeometry(studD, cornerStudH, studW * 2), timberMat);
        leftCornerPost.position.set(xConcreteFront, concreteH + cornerStudH / 2, -loftD / 2 + studW);
        leftCornerPost.castShadow = true;
        wallStuds.add(leftCornerPost);

        const rightCornerPost = new THREE.Mesh(new THREE.BoxGeometry(studD, cornerStudH, studW * 2), timberMat);
        rightCornerPost.position.set(xConcreteFront, concreteH + cornerStudH / 2, loftD / 2 - studW);
        rightCornerPost.castShadow = true;
        wallStuds.add(rightCornerPost);

        // D. Supports under the inner rim beam (edgeX) inside the concrete room
        // Midpoint column down to the slab (pelare under carrier beam to prevent bounce/sag)
        const midColH = concreteH - slabBase;
        if (midColH > 0.1) {
          const midCol = new THREE.Mesh(new THREE.BoxGeometry(postW, midColH, postD), timberMat);
          midCol.position.set(edgeX, slabBase + midColH / 2, 0);
          midCol.castShadow = true;
          sectionGroup.add(midCol);
        }

        // Left and right bearing studs sitting on top of the concrete walls at edgeX
        const bearingStudH = joistH + 0.85;
        const leftBearingStud = new THREE.Mesh(new THREE.BoxGeometry(studD, bearingStudH, studW), timberMat);
        leftBearingStud.position.set(edgeX, concreteH + bearingStudH / 2, -loftD / 2 + studW / 2);
        leftBearingStud.castShadow = true;
        wallStuds.add(leftBearingStud);

        const rightBearingStud = new THREE.Mesh(new THREE.BoxGeometry(studD, bearingStudH, studW), timberMat);
        rightBearingStud.position.set(edgeX, concreteH + bearingStudH / 2, loftD / 2 - studW / 2);
        rightBearingStud.castShadow = true;
        wallStuds.add(rightBearingStud);

        // E. Wall studs along the side walls:
        // 1) Over the concrete walls (between xConcreteFront and edgeX):
        // Studs sit ON TOP OF the concrete walls at y = concreteH (2.5m)
        const concSpan = edgeX - xConcreteFront;
        if (concSpan > 0.2) {
          const nConc = Math.max(1, Math.round(concSpan / 0.6));
          const stepConc = concSpan / nConc;
          const studH = 0.85 + joistH;
          for (let i = 1; i < nConc; i++) {
            const sx = xConcreteFront + i * stepConc;
            const sGeo = new THREE.BoxGeometry(studW, studH, studD);
            const leftStud = new THREE.Mesh(sGeo, timberMat);
            leftStud.position.set(sx, concreteH + studH / 2, -loftD / 2 + studD / 2);
            leftStud.castShadow = true;
            wallStuds.add(leftStud);

            const rightStud = new THREE.Mesh(sGeo, timberMat);
            rightStud.position.set(sx, concreteH + studH / 2, loftD / 2 - studD / 2);
            rightStud.castShadow = true;
            wallStuds.add(rightStud);
          }
          // Horizontal sill plate on top of the concrete walls
          const sillGeo = new THREE.BoxGeometry(concSpan, 0.045, studD);
          const leftSill = new THREE.Mesh(sillGeo, timberMat);
          leftSill.position.set(xConcreteFront + concSpan / 2, concreteH + 0.045 / 2, -loftD / 2 + studD / 2);
          wallStuds.add(leftSill);

          const rightSill = new THREE.Mesh(sillGeo, timberMat);
          rightSill.position.set(xConcreteFront + concSpan / 2, concreteH + 0.045 / 2, loftD / 2 - studD / 2);
          wallStuds.add(rightSill);
        }

        // 2) Over the front timber extension (between startX and xConcreteFront):
        // Studs sit ON THE SLAB (y = 0.25m) and support the loft ledger beam
        const extSpan = xConcreteFront - startX;
        if (extSpan > 0.2) {
          const nExt = Math.max(1, Math.round(extSpan / 0.6));
          const stepExt = extSpan / nExt;
          const extStudH = concreteH - slabBase;
          for (let i = 0; i <= nExt; i++) {
            const sx = startX + i * stepExt;
            const sGeo = new THREE.BoxGeometry(studW, extStudH, studD);
            const leftStud = new THREE.Mesh(sGeo, timberMat);
            leftStud.position.set(sx, slabBase + extStudH / 2, -loftD / 2 + studD / 2);
            leftStud.castShadow = true;
            wallStuds.add(leftStud);

            const rightStud = new THREE.Mesh(sGeo, timberMat);
            rightStud.position.set(sx, slabBase + extStudH / 2, loftD / 2 - studD / 2);
            rightStud.castShadow = true;
            wallStuds.add(rightStud);
          }
          // Horizontal ledger beam carrying the joists in the extension
          const ledgerGeo = new THREE.BoxGeometry(extSpan, 0.145, 0.045);
          const leftLedger = new THREE.Mesh(ledgerGeo, timberMat);
          leftLedger.position.set(startX + extSpan / 2, concreteH - 0.145 / 2, -loftD / 2 + 0.045 / 2);
          wallStuds.add(leftLedger);

          const rightLedger = new THREE.Mesh(ledgerGeo, timberMat);
          rightLedger.position.set(startX + extSpan / 2, concreteH - 0.145 / 2, loftD / 2 - 0.045 / 2);
          wallStuds.add(rightLedger);
        }
        sectionGroup.add(wallStuds);
      }

      this.addLoftPiece(sectionGroup);
    };

    if (isTwoLofts) {
      // Two lofts: one left, one right, open center
      const eachW = Math.min((interiorW * 0.42), (interiorW * areaFraction) / 2);
      buildSingleLoftSection(eachW, -w / 2 + wt, true, true);
      buildSingleLoftSection(eachW, w / 2 - wt - eachW, false, false);
    } else {
      // Single loft: left, right, or a turned deck against the front or back
      const loftW = interiorW * areaFraction;
      if (side === 'vanster') {
        buildSingleLoftSection(loftW, -w / 2 + wt, true, true);
      } else {
        buildSingleLoftSection(loftW, w / 2 - wt - loftW, false, true);
      }
    }

    // 4. Loft Stair (Lofttrappa i massiv furu) in 3D
    if (this.currentConfig.hasLoftStair) {
      this.buildLoftStair(w, d, h, wt, loftElev, side, isTwoLofts, areaFraction);
    }
    this.syncLoftStuds();
    this.loftBuildParent = null;
  }

  // --- Solid Pine Loft Staircase / Ladder in 3D ---
  private buildLoftStair(
    w: number,
    d: number,
    _h: number,
    wt: number,
    loftElev: number,
    placement: LoftPlacement,
    isTwoLofts: boolean,
    areaFraction: number
  ) {
    const plan = this.loftStairPlan(w, d, wt, loftElev, placement, isTwoLofts, areaFraction);
    if (this.currentConfig.loftStairType === 'curved') {
      this.buildCurvedLoftStair(plan);
      return;
    }

    const pineMat = new THREE.MeshStandardMaterial({
      color: '#dfcaa6',
      roughness: 0.55,
      metalness: 0.02
    });
    const flight = straightLoftStair({
      edgeX: plan.edgeX,
      openSign: plan.openSign,
      stairZ: plan.stairZ,
      opening: plan.opening,
      run: plan.run,
      rise: plan.rise
    });
    const stairGroup = new THREE.Group();
    const stringerThick = 0.04;
    const stringerWidth = 0.16;
    const rise = flight.yTop - flight.yBottom;
    const run = Math.abs(flight.xBottom - flight.xTop);
    const stringerLen = Math.hypot(rise, run);
    const stairAngle = Math.atan2(rise, flight.xTop - flight.xBottom);
    const midX = (flight.xBottom + flight.xTop) / 2;
    const midY = (flight.yBottom + flight.yTop) / 2;

    const stringerGeo = new THREE.BoxGeometry(stringerLen, stringerWidth, stringerThick);
    for (const side of [-1, 1]) {
      const stringer = new THREE.Mesh(stringerGeo, pineMat);
      stringer.position.set(midX, midY, flight.z + side * flight.width / 2);
      stringer.rotation.z = stairAngle;
      stringer.castShadow = true;
      stairGroup.add(stringer);
    }

    // Closed treads + solid vertical risers (sättsteg) + underside soffit so the stair is never see-through.
    const risers = loftStairTreads(rise) + 1;
    const stepRise = rise / risers;
    const stepRun = (flight.xTop - flight.xBottom) / risers;
    const climbDir = Math.sign(stepRun) || 1;
    const treadW = flight.width - stringerThick * 2;
    const treadDepth = Math.max(0.22, Math.abs(stepRun) + 0.03);
    const riserMat = new THREE.MeshStandardMaterial({
      color: '#e8dec9',
      roughness: 0.65,
      metalness: 0.01
    });
    for (let step = 1; step < risers; step++) {
      const fraction = step / risers;
      const treadX = flight.xBottom + (flight.xTop - flight.xBottom) * fraction;
      const treadY = flight.yBottom + rise * fraction;
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(treadDepth, LOFT_FLOORBOARD, treadW),
        pineMat
      );
      tread.position.set(treadX, treadY - LOFT_FLOORBOARD / 2, flight.z);
      tread.castShadow = true;
      tread.receiveShadow = true;
      stairGroup.add(tread);

      // Vertical riser board closing the gap below this tread
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, stepRise, treadW),
        riserMat
      );
      riser.position.set(
        treadX - climbDir * (treadDepth / 2 - 0.014),
        treadY - stepRise / 2 - LOFT_FLOORBOARD / 2,
        flight.z
      );
      riser.castShadow = true;
      riser.receiveShadow = true;
      stairGroup.add(riser);
    }
    // Top riser closing the gap between the last tread and the loft landing deck
    const topRiser = new THREE.Mesh(new THREE.BoxGeometry(0.022, stepRise, treadW), riserMat);
    topRiser.position.set(
      flight.xTop - climbDir * (Math.abs(stepRun) / 2),
      flight.yTop - stepRise / 2,
      flight.z
    );
    topRiser.castShadow = true;
    topRiser.receiveShadow = true;
    stairGroup.add(topRiser);

    // Solid underside soffit panel between the stringers
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(stringerLen, 0.024, treadW + 0.02), riserMat);
    soffit.position.set(midX, midY - stringerWidth * 0.36, flight.z);
    soffit.rotation.z = stairAngle;
    soffit.receiveShadow = true;
    stairGroup.add(soffit);

    // Wall-mounted matte-black handrail (replaces freestanding open-side railing)
    const wallRailMat = new THREE.MeshStandardMaterial({
      color: '#1e2226',
      roughness: 0.38,
      metalness: 0.45
    });
    const wallSide = plan.endSign;
    const wallRailZ = flight.z + wallSide * (flight.width / 2 - 0.045);
    const railLen = stringerLen * 0.9;
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.032, 0.032), wallRailMat);
    handrail.position.set(midX, midY + 0.9, wallRailZ);
    handrail.rotation.z = stairAngle;
    handrail.castShadow = true;
    stairGroup.add(handrail);

    // Short horizontal return on the wall at the top of the stair (matching Nordic reference)
    const topReturnLen = 0.44;
    const topReturn = new THREE.Mesh(new THREE.BoxGeometry(topReturnLen, 0.032, 0.032), wallRailMat);
    topReturn.position.set(flight.xTop + climbDir * (topReturnLen / 2 - 0.02), flight.yTop + 0.9, wallRailZ);
    stairGroup.add(topReturn);

    // Wall standoff brackets anchoring the black handrail to the adjacent wall
    for (const frac of [0.16, 0.5, 0.84]) {
      const bx = flight.xBottom + (flight.xTop - flight.xBottom) * frac;
      const by = flight.yBottom + rise * frac + 0.9;
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.06), wallRailMat);
      bracket.position.set(bx, by, wallRailZ + wallSide * 0.03);
      stairGroup.add(bracket);
    }

    stairGroup.userData.type = 'staircase';
    stairGroup.userData.position = this.currentConfig.loftStairPosition ?? 'front';
    stairGroup.userData.flight = {
      xBottom: flight.xBottom,
      xTop: flight.xTop,
      yBottom: flight.yBottom,
      yTop: flight.yTop,
      z: flight.z,
      width: flight.width
    };
    this.addLoftPiece(stairGroup);
  }

  private loftStairPlan(
    w: number,
    d: number,
    wt: number,
    loftElev: number,
    placement: LoftPlacement,
    isTwoLofts: boolean,
    areaFraction: number
  ): LoftStairPlan {
    const interiorW = w - wt * 2;
    const interiorD = d - wt * 2;
    const left = isTwoLofts || placement === 'vanster';
    const sectionW = isTwoLofts
      ? Math.min(interiorW * 0.42, (interiorW * areaFraction) / 2)
      : interiorW * areaFraction;
    const edgeX = left ? -w / 2 + wt + sectionW : w / 2 - wt - sectionW;
    const rise = loftElev + LOFT_FLOORBOARD - INTERIOR_FLOOR_TOP;
    const openWidth = isTwoLofts ? interiorW - sectionW * 2 : interiorW - sectionW;
    const run = loftStairRun(rise, openWidth);
    const type = this.currentConfig.loftStairType === 'curved' ? 'curved' : 'straight';
    const position = this.currentConfig.loftStairPosition ?? 'front';
    const endSign = position === 'back' ? -1 : 1;
    const opening = loftStairOpening(type, sectionW, interiorD);
    const stairZ =
      position === 'middle' ? 0 : endSign * (interiorD / 2 - opening.depth / 2);
    return {
      edgeX,
      openSign: left ? 1 : -1,
      endSign,
      stairZ,
      rise,
      run,
      opening
    };
  }

  /** Spiral inside the selected end of the loft opening. */
  private buildCurvedLoftStair(plan: LoftStairPlan) {
    const pineMat = new THREE.MeshStandardMaterial({
      color: '#dfcaa6',
      roughness: 0.55,
      metalness: 0.02
    });
    const darkPineMat = new THREE.MeshStandardMaterial({
      color: '#b49368',
      roughness: 0.62,
      metalness: 0.01
    });
    const spiral = curvedLoftStair({
      edgeX: plan.edgeX,
      openSign: plan.openSign,
      stairZ: plan.stairZ,
      opening: plan.opening,
      rise: plan.rise
    });
    const innerRadius = 0.12;
    const treadRadius = (innerRadius + spiral.radius) / 2;
    const treadLength = spiral.radius - innerRadius;
    const stepCount = Math.max(12, loftStairTreads(plan.rise));
    const stairGroup = new THREE.Group();

    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, plan.rise, 16),
      darkPineMat
    );
    column.position.set(spiral.centerX, spiral.yBottom + plan.rise / 2, spiral.centerZ);
    column.castShadow = true;
    stairGroup.add(column);

    const railPoints: THREE.Vector3[] = [];
    // Last step is coplanar with the loft floor — skip that tread to avoid z-fighting.
    for (let step = 0; step < stepCount - 1; step++) {
      const fraction = (step + 1) / stepCount;
      const angle = spiral.topAngle - spiral.direction * spiral.sweep * (1 - fraction);
      const y = spiral.yBottom + plan.rise * fraction;
      const x = spiral.centerX + Math.cos(angle) * treadRadius;
      const z = spiral.centerZ + Math.sin(angle) * treadRadius;
      const arcWidth = Math.max(0.18, (spiral.radius * spiral.sweep * 0.72) / stepCount);
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(treadLength, LOFT_FLOORBOARD, arcWidth),
        pineMat
      );
      tread.position.set(x, y - LOFT_FLOORBOARD / 2, z);
      tread.rotation.y = -angle;
      tread.castShadow = true;
      stairGroup.add(tread);

      const outerX = spiral.centerX + Math.cos(angle) * (spiral.radius + 0.03);
      const outerZ = spiral.centerZ + Math.sin(angle) * (spiral.radius + 0.03);
      railPoints.push(new THREE.Vector3(outerX, y + 0.9, outerZ));

      if (step % 3 === 0 || step === stepCount - 2) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), pineMat);
        post.position.set(outerX, y + 0.45, outerZ);
        post.castShadow = true;
        stairGroup.add(post);
      }
    }
    // Cap rail/post at loft level even without a top tread.
    {
      const angle = spiral.topAngle;
      const y = spiral.yTop;
      const outerX = spiral.centerX + Math.cos(angle) * (spiral.radius + 0.03);
      const outerZ = spiral.centerZ + Math.sin(angle) * (spiral.radius + 0.03);
      railPoints.push(new THREE.Vector3(outerX, y + 0.9, outerZ));
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), pineMat);
      post.position.set(outerX, y + 0.45, outerZ);
      post.castShadow = true;
      stairGroup.add(post);
    }

    if (railPoints.length > 1) {
      const railCurve = new THREE.CatmullRomCurve3(railPoints);
      const handrail = new THREE.Mesh(
        new THREE.TubeGeometry(railCurve, stepCount * 3, 0.022, 8, false),
        pineMat
      );
      handrail.castShadow = true;
      stairGroup.add(handrail);
    }

    stairGroup.userData.type = 'staircase';
    stairGroup.userData.position = this.currentConfig.loftStairPosition ?? 'front';
    this.addLoftPiece(stairGroup);
  }

  // --- Dimension Lines with 3D/Screen Coordinate Projection ---
  /** Warm spruce baseboards (golvlist 14×75 mm) along the 4 interior walls to ground the room visually. */
  private buildInteriorBaseboards(w: number, d: number, wallThick: number) {
    const innerW = Math.max(0.4, w - wallThick * 2);
    const innerD = Math.max(0.4, d - wallThick * 2);
    const baseH = 0.075;
    const baseT = 0.016;
    const y = INTERIOR_FLOOR_TOP + baseH / 2;
    const baseboardMat = new THREE.MeshStandardMaterial({
      color: '#e6d8c3',
      roughness: 0.55,
      metalness: 0.02
    });

    const addRun = (rw: number, rd: number, x: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(rw, baseH, rd), baseboardMat);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      this.innerWallsGroup.add(mesh);
    };

    // Front, back, left, right interior wall bases
    addRun(innerW, baseT, 0, innerD / 2 - baseT / 2);
    addRun(innerW, baseT, 0, -innerD / 2 + baseT / 2);
    addRun(baseT, innerD, -innerW / 2 + baseT / 2, 0);
    addRun(baseT, innerD, innerW / 2 - baseT / 2, 0);
  }

  /** Interior width, length, wall height, and under-loft clearance lines for walkthrough mode. */
  private buildInteriorDimensionLines(w: number, d: number, h: number, wallThick: number) {
    disposeGroupChildren(this.interiorDimensionsGroup);
    this.interiorDimAnchors = [];

    const innerW = Math.max(0.4, w - wallThick * 2);
    const innerD = Math.max(0.4, d - wallThick * 2);
    const hx = innerW / 2;
    const hz = innerD / 2;
    const floorY = INTERIOR_FLOOR_TOP + 0.04;
    const inset = 0.14;

    const lineMat = new THREE.LineBasicMaterial({
      color: '#ff5a00',
      linewidth: 1.5
    });

    const addDimSegment = (a: THREE.Vector3, b: THREE.Vector3) => {
      const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
      this.interiorDimensionsGroup.add(new THREE.Line(geo, lineMat));
    };

    // Interior Width (front & back floor edges)
    const zW = hz - inset;
    addDimSegment(new THREE.Vector3(-hx + inset, floorY, zW), new THREE.Vector3(hx - inset, floorY, zW));
    addDimSegment(new THREE.Vector3(-hx + inset, floorY, -zW), new THREE.Vector3(hx - inset, floorY, -zW));
    this.interiorDimAnchors.push({
      id: 'int-width-front',
      kind: 'width',
      valueMm: Math.round(innerW * 1000),
      pos: new THREE.Vector3(0, floorY + 0.06, zW)
    });
    this.interiorDimAnchors.push({
      id: 'int-width-back',
      kind: 'width',
      valueMm: Math.round(innerW * 1000),
      pos: new THREE.Vector3(0, floorY + 0.06, -zW)
    });

    // Interior Length / Depth (left & right floor edges)
    const xD = hx - inset;
    addDimSegment(new THREE.Vector3(-xD, floorY, -hz + inset), new THREE.Vector3(-xD, floorY, hz - inset));
    addDimSegment(new THREE.Vector3(xD, floorY, -hz + inset), new THREE.Vector3(xD, floorY, hz - inset));
    this.interiorDimAnchors.push({
      id: 'int-depth-left',
      kind: 'depth',
      valueMm: Math.round(innerD * 1000),
      pos: new THREE.Vector3(-xD, floorY + 0.06, 0)
    });
    this.interiorDimAnchors.push({
      id: 'int-depth-right',
      kind: 'depth',
      valueMm: Math.round(innerD * 1000),
      pos: new THREE.Vector3(xD, floorY + 0.06, 0)
    });

    // Interior Wall Heights (high wall & low wall corners)
    const ceilingAt = (x: number, z: number) => {
      if (this.roofFallsAlongWidth()) {
        return Math.max(INTERIOR_FLOOR_TOP + 1.5, this.widthFallPlateY(x) - 0.16);
      }
      return Math.max(INTERIOR_FLOOR_TOP + 1.5, loftCeilingY(this.roofSlope(), d, h, z));
    };

    const cornerA = new THREE.Vector3(-hx + inset, 0, hz - inset);
    const cornerB = new THREE.Vector3(hx - inset, 0, -hz + inset);
    const ceilA = ceilingAt(cornerA.x, cornerA.z);
    const ceilB = ceilingAt(cornerB.x, cornerB.z);
    const highCorner = ceilA >= ceilB ? { x: cornerA.x, z: cornerA.z, top: ceilA } : { x: cornerB.x, z: cornerB.z, top: ceilB };
    const lowCorner = ceilA >= ceilB ? { x: cornerB.x, z: cornerB.z, top: ceilB } : { x: cornerA.x, z: cornerA.z, top: ceilA };

    addDimSegment(
      new THREE.Vector3(highCorner.x, INTERIOR_FLOOR_TOP, highCorner.z),
      new THREE.Vector3(highCorner.x, highCorner.top, highCorner.z)
    );
    this.interiorDimAnchors.push({
      id: 'int-height-high',
      kind: 'highWall',
      valueMm: Math.round((highCorner.top - INTERIOR_FLOOR_TOP) * 1000),
      pos: new THREE.Vector3(highCorner.x, (INTERIOR_FLOOR_TOP + highCorner.top) / 2, highCorner.z)
    });

    if (Math.abs(highCorner.top - lowCorner.top) > 0.12) {
      addDimSegment(
        new THREE.Vector3(lowCorner.x, INTERIOR_FLOOR_TOP, lowCorner.z),
        new THREE.Vector3(lowCorner.x, lowCorner.top, lowCorner.z)
      );
      this.interiorDimAnchors.push({
        id: 'int-height-low',
        kind: 'lowWall',
        valueMm: Math.round((lowCorner.top - INTERIOR_FLOOR_TOP) * 1000),
        pos: new THREE.Vector3(lowCorner.x, (INTERIOR_FLOOR_TOP + lowCorner.top) / 2, lowCorner.z)
      });
    }

    // Clear height under loft joists
    if (this.currentConfig.hasLoft) {
      const underLoftY = loftJoistTop(h) - LOFT_JOIST;
      const loftBounds = this.loftLimits();
      const lx = loftBounds ? (loftBounds.minX + loftBounds.maxX) / 2 : -hx / 2;
      const lz = loftBounds ? (loftBounds.minZ + loftBounds.maxZ) / 2 : 0;
      addDimSegment(
        new THREE.Vector3(lx, INTERIOR_FLOOR_TOP, lz),
        new THREE.Vector3(lx, underLoftY, lz)
      );
      this.interiorDimAnchors.push({
        id: 'int-under-loft',
        kind: 'underLoft',
        valueMm: Math.round((underLoftY - INTERIOR_FLOOR_TOP) * 1000),
        pos: new THREE.Vector3(lx, (INTERIOR_FLOOR_TOP + underLoftY) / 2, lz)
      });
    }

    this.interiorDimensionsGroup.visible = Boolean(this.walkthrough?.active && this.showWalkthroughDimensions);
  }

  public setWalkthroughDimensionsVisible(show: boolean) {
    this.showWalkthroughDimensions = show;
    this.interiorDimensionsGroup.visible = Boolean(this.walkthrough?.active && show);
    this.publishInteriorDimensions();
    this.requestRender();
  }

  private publishInteriorDimensions() {
    if (!this.onInteriorDimensions) return;
    if (!this.walkthrough?.active || !this.showWalkthroughDimensions) {
      this.onInteriorDimensions([]);
      return;
    }
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const shell = this.timberShell();
    const out = this.interiorDimAnchors.map((anchor) => {
      const world = new THREE.Vector3(
        shell.x + anchor.pos.x,
        anchor.pos.y,
        shell.z + anchor.pos.z
      );
      const proj = world.project(this.camera);
      const x = ((proj.x + 1) * width) / 2;
      const y = ((-proj.y + 1) * height) / 2;
      const visible = proj.z > -1 && proj.z < 1 && x > 24 && x < width - 24 && y > 24 && y < height - 24;
      return {
        id: anchor.id,
        kind: anchor.kind,
        valueMm: anchor.valueMm,
        x,
        y,
        visible
      };
    });
    this.onInteriorDimensions(out);
  }

  private buildDimensionLines(w: number, d: number, h: number) {
    buildDimensionLinesMesh({
      dimensionsGroup: this.dimensionsGroup,
      dimensionAnchors: this.dimensionAnchors,
      w,
      d,
      h,
      heightMm: this.currentConfig.heightMm,
      roofType: this.currentConfig.roofType,
      terraces: this.currentConfig.terraces ?? [],
      showDimensions: this.currentConfig.showDimensions,
      roofFallsAlongWidth: this.roofFallsAlongWidth(),
      pulpetFallSign: this.pulpetFallSign(),
      pulpetPitchRad: this.pulpetPitchRad()
    });
  }

  private projectAnchor(point: THREE.Vector3, occlude = true) {
    const placed = this.shellNow.x === 1 && this.shellNow.y === 1 && this.shellNow.z === 1
      ? point
      : point.clone().multiply(this.shellNow);
    const proj = placed.clone().project(this.camera);
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const x = ((proj.x + 1) * width) / 2;
    const y = ((-proj.y + 1) * height) / 2;
    let visible = proj.z < 1 && x > -60 && x < width + 60 && y > -30 && y < height + 30;

    if (visible && occlude) {
      // Analytic shell-box occlusion: excludes outsideAddition (terraces/saunas/canopies)
      // and avoids 11–15 recursive triangle raycasts per frame on desktop.
      const shell = this.timberShell();
      const hw = (shell.widthM * this.shellNow.x) / 2 - 0.04;
      const hd = (shell.depthM * this.shellNow.z) / 2 - 0.04;
      const topH = (this.currentConfig.heightMm / 1000) * this.shellNow.y;
      const shellBox = new THREE.Box3(
        new THREE.Vector3(shell.x - hw, 0.05, shell.z - hd),
        new THREE.Vector3(shell.x + hw, topH, shell.z + hd)
      );
      const direction = placed.clone().sub(this.camera.position);
      const distance = direction.length();
      direction.normalize();
      const ray = new THREE.Ray(this.camera.position, direction);
      const hitPt = ray.intersectBox(shellBox, new THREE.Vector3());
      if (hitPt && hitPt.distanceTo(this.camera.position) < Math.max(distance - 0.2, 0.01)) {
        visible = false;
      }
    }

    return { x, y, visible };
  }

  private bestVisibleAnchor(ids: string[]) {
    let best: { x: number; y: number; visible: boolean; id: string } | null = null;
    let bestDist = Infinity;
    for (const id of ids) {
      const point = this.dimensionAnchors.get(id);
      if (!point) continue;
      const projected = this.projectAnchor(point);
      if (!projected.visible) continue;
      const dist = this.camera.position.distanceToSquared(point);
      if (dist < bestDist) {
        bestDist = dist;
        best = { ...projected, id };
      }
    }
    return best ?? { x: 0, y: 0, visible: false, id: '' };
  }

  private publishDimensionLabels() {
    if (!this.onDimensionLabels) return;
    const hidden = { x: 0, y: 0, visible: false };
    if (!this.currentConfig.showDimensions || !this.outsideShell()) {
      const ceilingPoint = this.dimensionAnchors.get('ceiling');
      this.onDimensionLabels({
        width: hidden,
        depth: hidden,
        frontHeight: hidden,
        rearHeight: hidden,
        pitch: hidden,
        ceiling:
          this.currentConfig.showDimensions && this.currentConfig.viewMode === 'insida' && ceilingPoint
            ? this.projectAnchor(ceilingPoint, false)
            : hidden
      });
      return;
    }

    const width = this.bestVisibleAnchor(['widthFront', 'widthDeck', 'widthBack']);
    let depth = this.bestVisibleAnchor(['depthLeft', 'depthRight']);
    if (!depth.visible) {
      depth = this.bestVisibleAnchor([
        'depthLeftFront',
        'depthRightFront',
        'depthLeftBack',
        'depthRightBack'
      ]);
    }
    const front = this.bestVisibleAnchor(['frontHeightLeft', 'frontHeightRight']);
    const rear =
      this.currentConfig.roofType === 'pulpettak'
        ? this.bestVisibleAnchor(['rearHeightLeft', 'rearHeightRight'])
        : isGableRoof(this.currentConfig.roofType)
          ? this.bestVisibleAnchor(['ridgeHeightLeft', 'ridgeHeightRight'])
          : this.bestVisibleAnchor(
              front.id === 'frontHeightLeft' ? ['frontHeightRight'] : ['frontHeightLeft']
            );
    const pitch = this.bestVisibleAnchor(['pitchLeft', 'pitchRight']);
    const ceilingPoint = this.dimensionAnchors.get('ceiling');

    this.onDimensionLabels({
      width: { x: width.x, y: width.y, visible: width.visible },
      depth: { x: depth.x, y: depth.y, visible: depth.visible },
      frontHeight: { x: front.x, y: front.y, visible: front.visible },
      rearHeight: { x: rear.x, y: rear.y, visible: rear.visible },
      pitch: { x: pitch.x, y: pitch.y, visible: pitch.visible },
      ceiling:
        this.currentConfig.viewMode === 'insida' && ceilingPoint
          ? this.projectAnchor(ceilingPoint, false)
          : { x: 0, y: 0, visible: false }
    });
  }

  private updateHighlightBox(target: THREE.Object3D | null) {
    if (this.highlightBox) {
      this.scene.remove(this.highlightBox);
      this.highlightBox = null;
    }
    if (!target) return;

    const bbox = new THREE.Box3().setFromObject(target);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bbox.getSize(size);
    bbox.getCenter(center);

    // Green outline wireframe matching Skånska Byggvaror (#16a34a)
    const boxGeo = new THREE.BoxGeometry(size.x + 0.04, size.y + 0.04, size.z + 0.04);
    const edges = new THREE.EdgesGeometry(boxGeo);
    const lineMat = new THREE.LineBasicMaterial({ color: '#16a34a', linewidth: 3.5 });

    this.highlightBox = new THREE.LineSegments(edges, lineMat);
    this.highlightBox.position.copy(center);
    this.scene.add(this.highlightBox);
  }

  private updateHoverBox(target: THREE.Object3D | null) {
    if (this.hoverBox) {
      this.scene.remove(this.hoverBox);
      this.hoverBox = null;
    }
    if (!target) return;
    if (target.userData.slotId === this.currentConfig.selectedSlotId) return;

    const bbox = new THREE.Box3().setFromObject(target);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bbox.getSize(size);
    bbox.getCenter(center);

    const group = new THREE.Group();

    // Vibrant emerald outline for hover to make panel selection unmistakably obvious
    const boxGeo = new THREE.BoxGeometry(size.x + 0.04, size.y + 0.04, size.z + 0.04);
    const edges = new THREE.EdgesGeometry(boxGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color: '#10b981',
      linewidth: 3
    });
    group.add(new THREE.LineSegments(edges, lineMat));

    // Luminous emerald translucent face glow
    const glowMat = new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    });
    const faceMesh = new THREE.Mesh(boxGeo, glowMat);
    group.add(faceMesh);

    group.position.copy(center);
    this.hoverBox = group;
    this.scene.add(this.hoverBox);
  }

  private updateFramingHoverBox(target: THREE.Object3D | null, instanceId?: number) {
    if (this.framingHoverBox) {
      this.scene.remove(this.framingHoverBox);
      if (this.framingHoverBox instanceof THREE.LineSegments) {
        this.framingHoverBox.geometry.dispose();
        const mat = this.framingHoverBox.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
      this.framingHoverBox = null;
    }
    if (!target) return;

    const bbox = worldBoundsForTarget(target, instanceId);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bbox.getSize(size);
    bbox.getCenter(center);

    const pad = 0.01;
    const boxGeo = new THREE.BoxGeometry(
      Math.max(0.02, size.x + pad),
      Math.max(0.02, size.y + pad),
      Math.max(0.02, size.z + pad)
    );
    const edges = new THREE.EdgesGeometry(boxGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color: '#f59e0b',
      linewidth: 2,
      depthTest: false
    });
    const lineSegs = new THREE.LineSegments(edges, lineMat);
    lineSegs.renderOrder = 999;
    lineSegs.position.copy(center);
    this.framingHoverBox = lineSegs;
    this.scene.add(this.framingHoverBox);
  }

  private updateDragTargetBox(target: THREE.Object3D | null, valid: boolean, isDoorWithCanopy = false) {
    if (this.dragTargetBox) {
      this.scene.remove(this.dragTargetBox);
      this.dragTargetBox = null;
    }
    if (!target) return;

    const bbox = new THREE.Box3().setFromObject(target);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bbox.getSize(size);
    bbox.getCenter(center);

    const group = new THREE.Group();
    const color = valid ? '#10b981' : '#f43f5e';

    const boxGeo = new THREE.BoxGeometry(size.x + 0.05, size.y + 0.05, size.z + 0.05);
    const edges = new THREE.EdgesGeometry(boxGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color,
      linewidth: 3
    });
    group.add(new THREE.LineSegments(edges, lineMat));

    const glowMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: valid ? 0.22 : 0.32,
      depthWrite: false
    });
    group.add(new THREE.Mesh(boxGeo, glowMat));

    // If dragging a door and door roof is enabled, preview the door roof over the target bay
    if (isDoorWithCanopy && valid) {
      const pw = Math.max(size.x, size.z);
      const isXMajor = size.x > size.z;
      const wall = target.userData?.wall as 'front' | 'back' | 'left' | 'right' | undefined;
      const index = target.userData?.index as number | undefined;
      const count = wall
        ? this.panelCountForWall(wall, this.currentConfig.widthMm / 1000, this.currentConfig.depthMm / 1000)
        : 3;
      const cornerSide = (wall && typeof index === 'number')
        ? this.cornerSideForPanel(wall, index, count)
        : null;

      const layout = computeDoorCanopyLayout({
        doorX: 0,
        doorWidth: Math.min(1.0, pw - 0.2),
        panelWidth: pw,
        cornerSide: cornerSide === 'both' ? null : cornerSide
      });

      const canopyGeo = new THREE.BoxGeometry(
        isXMajor ? layout.width : 0.92,
        0.06,
        isXMajor ? 0.92 : layout.width
      );
      const canopyEdges = new THREE.EdgesGeometry(canopyGeo);
      const canopyWire = new THREE.LineSegments(canopyEdges, lineMat);
      const posX = isXMajor ? layout.canopyX : 0;
      const posZ = isXMajor ? 0 : layout.canopyX;
      canopyWire.position.set(posX, size.y / 2 + 0.22, posZ);
      group.add(canopyWire);

      const canopyMesh = new THREE.Mesh(canopyGeo, glowMat);
      canopyMesh.position.set(posX, size.y / 2 + 0.22, posZ);
      group.add(canopyMesh);
    }

    group.position.copy(center);
    this.dragTargetBox = group;
    this.scene.add(this.dragTargetBox);
  }

  public updateConfig(config: Partial<SceneConfig>) {
    const viewChanged =
      (config.viewMode !== undefined && config.viewMode !== this.currentConfig.viewMode) ||
      (config.loftView !== undefined && config.loftView !== this.currentConfig.loftView) ||
      (config.interiorView !== undefined && config.interiorView !== this.currentConfig.interiorView) ||
      (config.roofView !== undefined && config.roofView !== this.currentConfig.roofView);
    const heldPosition = this.camera.position.clone();
    const heldTarget = this.controls.target.clone();
    const keepOrbit = !viewChanged && !this.followFrame;
    const visualScale = this.houseGroup.scale.clone();
    const prevW = this.currentConfig.widthMm;
    const prevD = this.currentConfig.depthMm;
    const prevH = this.currentConfig.heightMm;
    this.ghostInstant = !viewChanged;
    const interactionChanged = config.interactionMode !== undefined && config.interactionMode !== this.currentConfig.interactionMode;
    if (
      (config.framingWalkthrough !== undefined ||
        config.framingStep !== undefined ||
        config.walkthroughMode !== undefined ||
        config.assemblyLayerStep !== undefined) &&
      config.widthMm === undefined &&
      config.depthMm === undefined &&
      config.heightMm === undefined &&
      config.roofType === undefined &&
      config.wallSlots === undefined
    ) {
      Object.assign(this.currentConfig, config);
      this.applyViewMode();
      return;
    }
    if (config.isFullscreen !== undefined && Object.keys(config).length === 1) {
      this.currentConfig.isFullscreen = config.isFullscreen;
      if (config.isFullscreen) {
        this.currentConfig.selectedSlotId = null;
        this.updateHighlightBox(null);
        this.updateHoverBox(null);
      }
      this.requestRender();
      return;
    }
    if (config.showInnerWalls !== undefined && Object.keys(config).length === 1) {
      this.currentConfig.showInnerWalls = config.showInnerWalls;
      this.innerWallsGroup.visible = this.currentConfig.viewMode === 'blueprint'
        ? false
        : Boolean(config.showInnerWalls);
      if (this.currentConfig.viewMode === 'insida' || this.loftCutaway()) {
        this.framingGroup.visible = !config.showInnerWalls;
      } else {
        this.framingGroup.visible = false;
      }
      this.syncLoftStuds();
      this.framingPickCandidates = null;
      this.requestRender();
      return;
    }
    if (config.cameraNavMode !== undefined && Object.keys(config).length === 1) {
      this.currentConfig.cameraNavMode = config.cameraNavMode;
      this.applyCameraNavMode();
      this.requestRender();
      return;
    }
    if (
      (config.furnitureOverrides !== undefined || config.removedFurnitureIds !== undefined || config.placedInteriorFurniture !== undefined)
      && Object.keys(config).every((key) => key === 'furnitureOverrides' || key === 'removedFurnitureIds' || key === 'placedInteriorFurniture')
    ) {
      if (config.furnitureOverrides !== undefined) this.currentConfig.furnitureOverrides = config.furnitureOverrides;
      if (config.removedFurnitureIds !== undefined) this.currentConfig.removedFurnitureIds = config.removedFurnitureIds;
      if (config.placedInteriorFurniture !== undefined) this.currentConfig.placedInteriorFurniture = config.placedInteriorFurniture;
      if (!this.draggingFurniture) this.stageWalkthroughFurniture();
      this.requestRender();
      return;
    }
    if (config.hearthItems !== undefined && Object.keys(config).length === 1) {
      this.currentConfig.hearthItems = config.hearthItems;
      if (!this.draggingHearthItem) this.rebuildHearthItems();
      this.requestRender();
      return;
    }
    const configKeys = Object.keys(config);
    if (
      configKeys.length > 0
      && configKeys.every(
        (k) => k === 'gardenPlot' || k === 'gardenGround' || k === 'gardenGrowthYears' || k === 'gardenItems' || k === 'gardenTopDown'
      )
    ) {
      const prevTopDown = Boolean(this.currentConfig.gardenTopDown);
      if (config.gardenPlot !== undefined) this.currentConfig.gardenPlot = config.gardenPlot;
      if (config.gardenGround !== undefined) this.currentConfig.gardenGround = config.gardenGround;
      if (config.gardenGrowthYears !== undefined) this.currentConfig.gardenGrowthYears = config.gardenGrowthYears;
      if (config.gardenItems !== undefined) this.currentConfig.gardenItems = config.gardenItems;
      if (config.gardenTopDown !== undefined) this.currentConfig.gardenTopDown = config.gardenTopDown;
      if (!this.draggingGardenItem) {
        this.rebuildGarden();
      }
      if (this.currentConfig.gardenTopDown && this.outsideShell()) {
        if (!prevTopDown || config.gardenPlot !== undefined) {
          this.frameGardenTopDown();
        }
      } else if (prevTopDown && !this.currentConfig.gardenTopDown && this.outsideShell()) {
        this.controls.maxDistance = 35;
        this.resetView();
      }
      this.requestRender();
      return;
    }
    Object.assign(this.currentConfig, config);
    if (config.daylightMode) {
      this.daylightMode = config.daylightMode;
    }
    if (config.houseLights) {
      this.currentConfig.houseLights = parseHouseLights(config.houseLights);
    }
    if (config.houseLightEdits) {
      this.currentConfig.houseLightEdits = parseHouseLightEdits(config.houseLightEdits);
    }
    if (interactionChanged) {
      this.drawingWallPoints = [];
      if (this.drawingWallMesh) {
        this.scene.remove(this.drawingWallMesh);
        this.drawingWallMesh = null;
      }
    }
    if (config.isFullscreen) {
      this.currentConfig.selectedSlotId = null;
      this.updateHighlightBox(null);
      this.updateHoverBox(null);
    }
    if (!this.pendingRebuildState) {
      this.pendingRebuildState = {
        keepOrbit,
        viewChanged,
        heldPosition,
        heldTarget,
        visualScale,
        prevW,
        prevD,
        prevH
      };
    } else {
      this.pendingRebuildState.viewChanged = this.pendingRebuildState.viewChanged || viewChanged;
      this.pendingRebuildState.keepOrbit = this.pendingRebuildState.keepOrbit && keepOrbit;
    }
    this.requestRender();
  }

  private flushPendingRebuild() {
    const state = this.pendingRebuildState;
    if (!state) return;
    this.pendingRebuildState = null;
    this.rebuildScene();
    if (state.keepOrbit) {
      if (this.cameraFlight) {
        this.controls.minDistance = this.cameraFlight.restoreMin;
        this.camera.near = this.cameraFlight.restoreNear;
        this.camera.updateProjectionMatrix();
        this.cameraFlight = null;
      }
      this.camera.position.copy(state.heldPosition);
      this.controls.target.copy(state.heldTarget);
      this.controls.update();
    } else if (state.viewChanged) {
      this.followFrame = true;
    }
    this.easeShell(state.visualScale, state.prevW, state.prevD, state.prevH);
    this.requestRender();
  }

  public generateStandardElectrical() {
    // Mock the generation of standard electrical outlets
    // We'll just scatter a few boxes along the interior walls
    const outGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const outMat = new THREE.MeshStandardMaterial({ color: 0xffffff });

    for (let i = 0; i < 4; i++) {
      const outlet = new THREE.Mesh(outGeo, outMat);
      outlet.position.set(
        (Math.random() - 0.5) * (this.currentConfig.widthMm / 1000 - 0.5),
        0.3, // 30cm above floor
        (Math.random() - 0.5) * (this.currentConfig.depthMm / 1000 - 0.5)
      );
      outlet.userData.type = 'electrical_outlet';
      this.interiorGroup.add(outlet);
      setInteriorLightingLayer(outlet);
    }
  }

  /** The slope the loft room ceiling has to follow. */
  private roofSlope(): RoofSlope {
    const roof = this.currentConfig.roofType;
    if (roof === 'pulpettak') {
      const deg = this.currentConfig.pulpetPitchDeg ?? PULPET_PITCH_DEG;
      return {
        kind: 'shed',
        degrees: deg,
        anchor: this.pulpetFallSign() < 0 ? 'back' : 'front',
        minRear: 2.4
      };
    }
    if (roof === 'flackt') return { kind: 'shed', degrees: 2, anchor: 'centre' };
    return { kind: 'gable', degrees: gablePitchDegrees(roof) };
  }

  /** Plate height for width-fall pulpet (high at +X / east when fallSign > 0, or −X / west when fallSign < 0). */
  private widthFallPlateY(worldX: number) {
    const w = this.currentConfig.widthMm / 1000;
    const h = this.wallTopM();
    const tan = Math.tan(this.pulpetPitchRad());
    const lowH = Math.max(h - tan * w, 1.8);
    const yMid = (h + lowH) / 2;
    return yMid + this.pulpetFallSign() * worldX * tan;
  }

  /**
   * Ceiling height in room-local Y above a loft floor.
   * Depth-fall roofs vary with local Z; width-fall (Stugan) varies with local X.
   */
  private loftCeiling(roomZ: number, baseY: number, roomX = 0, _roomW = 0) {
    const wallTop = this.wallTopM();
    if (this.roofFallsAlongWidth()) {
      // Caller samples along local X for width-fall; localZ argument is unused.
      return (localX: number) => {
        const clear = this.widthFallPlateY(roomX + localX) - 0.16 - baseY;
        return Math.max(0.6, clear);
      };
    }
    const depth = this.currentConfig.depthMm / 1000;
    const slope = this.roofSlope();
    return (localZ: number) => loftCeilingY(slope, depth, wallTop, roomZ + localZ) - baseY;
  }

  private ceilingProfile(roomZ: number, z0: number, z1: number, ceiling: (localZ: number) => number): CeilingStation[] {
    return ceilingStations(this.roofSlope(), z0, z1, roomZ).map((at) => ({
      at,
      top: ceiling(at)
    }));
  }

  /** Stations along local X for a width-fall (east–west) mono-pitch. */
  private widthFallCeilingProfile(
    roomX: number,
    x0: number,
    x1: number,
    ceiling: (localX: number) => number
  ): CeilingStation[] {
    const start = Math.min(x0, x1);
    const end = Math.max(x0, x1);
    const mid = (start + end) / 2;
    return [start, mid, end].map((at) => ({ at, top: ceiling(at) }));
  }

  /** A wall whose top follows the roof. The profile runs along Z and the thickness is along X. */
  private addProfileWall(
    group: THREE.Group,
    stations: CeilingStation[],
    base: number,
    thick: number,
    x: number,
    side: string,
    wallMat: THREE.Material,
    edgeMat: THREE.Material
  ) {
    if (stations.length < 2) return;
    if (!stations.some((station) => station.top - base > 0.02)) return;
    const shape = new THREE.Shape();
    shape.moveTo(stations[0].at, base);
    shape.lineTo(stations[stations.length - 1].at, base);
    for (let i = stations.length - 1; i >= 0; i--) {
      shape.lineTo(stations[i].at, Math.max(stations[i].top, base));
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    geo.translate(0, 0, -thick / 2);
    geo.rotateY(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.x = x;
    mesh.userData.partition = side;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    group.add(mesh);
  }

  /** Width-fall: profile runs along X; thickness is along Z (front/back partitions). */
  private addProfileWallAlongX(
    group: THREE.Group,
    stations: CeilingStation[],
    base: number,
    thick: number,
    z: number,
    side: string,
    wallMat: THREE.Material,
    edgeMat: THREE.Material
  ) {
    if (stations.length < 2) return;
    if (!stations.some((station) => station.top - base > 0.02)) return;
    const shape = new THREE.Shape();
    shape.moveTo(stations[0].at, base);
    shape.lineTo(stations[stations.length - 1].at, base);
    for (let i = stations.length - 1; i >= 0; i--) {
      shape.lineTo(stations[i].at, Math.max(stations[i].top, base));
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    geo.translate(0, 0, -thick / 2);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.z = z;
    mesh.userData.partition = side;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    group.add(mesh);
  }

  private addLoftSide(
    group: THREE.Group,
    side: 'left' | 'right',
    x: number,
    z0: number,
    z1: number,
    roomZ: number,
    ceiling: (localZ: number) => number,
    withDoor: boolean,
    wallThick: number,
    wallBase: number,
    wallMat: THREE.Material,
    edgeMat: THREE.Material
  ) {
    if (z1 - z0 < 0.02) return;
    const stations = this.ceilingProfile(roomZ, z0, z1, ceiling);
    const minTop = Math.min(...stations.map((station) => station.top));
    const doorW = 0.8;
    const doorClear = minTop - wallBase;
    if (!withDoor || z1 - z0 < doorW + 0.24 || doorClear < 1.35) {
      this.addProfileWall(group, stations, wallBase, wallThick, x, side, wallMat, edgeMat);
      return;
    }
    const head = wallBase + Math.min(2.0, doorClear - 0.05);
    const mid = (z0 + z1) / 2;
    this.addProfileWall(group, sliceStations(stations, z0, mid - doorW / 2), wallBase, wallThick, x, side, wallMat, edgeMat);
    this.addProfileWall(group, sliceStations(stations, mid + doorW / 2, z1), wallBase, wallThick, x, side, wallMat, edgeMat);
    this.addProfileWall(
      group,
      sliceStations(stations, mid - doorW / 2, mid + doorW / 2),
      head,
      wallThick,
      x,
      side,
      wallMat,
      edgeMat
    );
  }

  private addLoftCeiling(
    group: THREE.Group,
    w: number,
    roomZ: number,
    ceiling: (along: number) => number,
    wallMat: THREE.Material,
    edgeMat: THREE.Material,
    alongWidth = false,
    roomX = 0
  ) {
    if (alongWidth) {
      const half = Number(group.userData.w) / 2;
      const d = Number(group.userData.d);
      const stations = this.widthFallCeilingProfile(roomX, -half, half, ceiling);
      for (let i = 0; i < stations.length - 1; i++) {
        const from = stations[i];
        const to = stations[i + 1];
        const length = to.at - from.at;
        if (length < 0.02) continue;
        const rise = to.top - from.top;
        const geo = new THREE.BoxGeometry(Math.hypot(length, rise), 0.02, d);
        const mesh = new THREE.Mesh(geo, wallMat);
        mesh.position.set((from.at + to.at) / 2, (from.top + to.top) / 2 - 0.01, 0);
        mesh.rotation.z = Math.atan2(rise, length);
        mesh.userData.part = 'ceiling';
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
        group.add(mesh);
      }
      return;
    }
    const half = Number(group.userData.d) / 2;
    const stations = this.ceilingProfile(roomZ, -half, half, ceiling);
    for (let i = 0; i < stations.length - 1; i++) {
      const from = stations[i];
      const to = stations[i + 1];
      const length = to.at - from.at;
      if (length < 0.02) continue;
      const rise = to.top - from.top;
      const geo = new THREE.BoxGeometry(w, 0.02, Math.hypot(length, rise));
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(0, (from.top + to.top) / 2 - 0.01, (from.at + to.at) / 2);
      mesh.rotation.x = -Math.atan2(rise, length);
      mesh.userData.part = 'ceiling';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
      group.add(mesh);
    }
  }

  /** Width-fall front/back wall: top follows the mono-pitch along X. */
  private addLoftFrontBack(
    group: THREE.Group,
    side: 'front' | 'back',
    z: number,
    x0: number,
    x1: number,
    roomX: number,
    ceiling: (localX: number) => number,
    withDoor: boolean,
    wallThick: number,
    wallBase: number,
    wallMat: THREE.Material,
    edgeMat: THREE.Material
  ) {
    if (x1 - x0 < 0.02) return;
    const stations = this.widthFallCeilingProfile(roomX, x0, x1, ceiling);
    const minTop = Math.min(...stations.map((station) => station.top));
    const doorW = 0.8;
    const doorClear = minTop - wallBase;
    if (!withDoor || x1 - x0 < doorW + 0.24 || doorClear < 1.35) {
      this.addProfileWallAlongX(group, stations, wallBase, wallThick, z, side, wallMat, edgeMat);
      return;
    }
    const head = wallBase + Math.min(2.0, doorClear - 0.05);
    const mid = (x0 + x1) / 2;
    this.addProfileWallAlongX(
      group,
      this.widthFallCeilingProfile(roomX, x0, mid - doorW / 2, ceiling),
      wallBase,
      wallThick,
      z,
      side,
      wallMat,
      edgeMat
    );
    this.addProfileWallAlongX(
      group,
      this.widthFallCeilingProfile(roomX, mid + doorW / 2, x1, ceiling),
      wallBase,
      wallThick,
      z,
      side,
      wallMat,
      edgeMat
    );
    this.addProfileWallAlongX(
      group,
      this.widthFallCeilingProfile(roomX, mid - doorW / 2, mid + doorW / 2, ceiling),
      head,
      wallThick,
      z,
      side,
      wallMat,
      edgeMat
    );
  }

  /** Loft rooms keep their plan when the house is rebuilt, and take the new roof. */
  private refreshLoftRooms() {
    const rooms = this.interiorGroup.children
      .filter((child) => child.userData.type === 'room_zone' && isLoftRoom(child.position.y))
      .map((child) => ({
        id: child.userData.roomId as string,
        type: child.userData.roomType as string,
        w: Number(child.userData.w),
        d: Number(child.userData.d),
        x: child.position.x,
        y: child.position.y,
        z: child.position.z,
        wallsVisible: child.userData.wallsVisible !== false,
        doorSide: child.userData.doorSideOverride as RoomDoorSide | undefined
      }));
    const loft = this.loftLimits();
    // If multiple loft rooms got clamped on top of each other (e.g. after switching loft placement),
    // automatically separate them cleanly along the loft's longer axis so beds never stack together.
    if (loft && rooms.length >= 2) {
      const loftW = loft.maxX - loft.minX;
      const loftD = loft.maxZ - loft.minZ;
      const alongX = loftW >= loftD;
      const clampedPositions = rooms.map((room) => {
        const { hx, hz, bounds } = this.roomLimits(room.y);
        return fitRoom({ x: room.x, z: room.z, w: room.w, d: room.d }, hx, hz, bounds);
      });
      let hasStack = false;
      for (let i = 0; i < clampedPositions.length && !hasStack; i += 1) {
        for (let j = i + 1; j < clampedPositions.length; j += 1) {
          const a = clampedPositions[i];
          const b = clampedPositions[j];
          if (
            Math.abs(a.x - b.x) < (a.w + b.w) * 0.35
            && Math.abs(a.z - b.z) < (a.d + b.d) * 0.35
          ) {
            hasStack = true;
            break;
          }
        }
      }
      if (hasStack) {
        const count = rooms.length;
        for (let i = 0; i < count; i += 1) {
          const frac = (i + 0.5) / count;
          if (alongX) {
            rooms[i].x = loft.minX + loftW * frac;
            rooms[i].z = (loft.minZ + loft.maxZ) / 2;
            rooms[i].w = Math.min(rooms[i].w, Math.max(1.6, loftW / count - 0.25));
          } else {
            rooms[i].x = (loft.minX + loft.maxX) / 2;
            rooms[i].z = loft.minZ + loftD * frac;
            rooms[i].d = Math.min(rooms[i].d, Math.max(1.6, loftD / count - 0.25));
          }
        }
      }
    }
    for (const room of rooms) {
      if (!Number.isFinite(room.w) || !Number.isFinite(room.d)) continue;
      this.updateRoomSize(room.id, room.type, room.w, room.d, room.x, room.y, room.z, room.wallsVisible, room.doorSide);
    }
  }

  private refreshConnectedSaunaBathroomRooms() {
    if (this.saunaDoors.size === 0) return;
    const bathrooms = this.interiorGroup.children.filter(
      (child) => child.userData.type === 'room_zone'
        && child.userData.roomType === 'bathroom'
        && !isLoftRoom(child.position.y)
    );
    for (const room of bathrooms) {
      const roomId = room.userData.roomId;
      const width = Number(room.userData.w);
      const depth = Number(room.userData.d);
      if (typeof roomId !== 'string' || !roomId || !Number.isFinite(width) || !Number.isFinite(depth)) continue;
      this.updateRoomSize(
        roomId,
        'bathroom',
        width,
        depth,
        room.position.x,
        room.position.y,
        room.position.z,
        room.userData.wallsVisible !== false,
        room.userData.doorSideOverride as RoomDoorSide | undefined
      );
    }
  }

  private walkthroughDoorClearances(depth = 1.25): RoomBounds[] {
    return Array.from(this.doorRigs.values(), (rig) => {
      rig.parent.updateWorldMatrix(true, false);
      const door = this.houseGroup.worldToLocal(rig.localCenter.clone().applyMatrix4(rig.parent.matrixWorld));
      const normal = new THREE.Vector3(0, 0, 1).transformDirection(rig.parent.matrixWorld);
      // Sliding doors glide sideways rather than swinging inward, so they only need a walk-through threshold
      const effectiveDepth = rig.kind === 'sliding' ? Math.min(depth, 0.62) : depth;
      const insideX = door.x - normal.x * effectiveDepth;
      const insideZ = door.z - normal.z * effectiveDepth;
      const half = rig.doorWidth / 2 + 0.13;
      const marginX = Math.abs(normal.z) * half;
      const marginZ = Math.abs(normal.x) * half;
      return {
        minX: Math.min(door.x, insideX) - marginX, maxX: Math.max(door.x, insideX) + marginX,
        minZ: Math.min(door.z, insideZ) - marginZ, maxZ: Math.max(door.z, insideZ) + marginZ
      };
    });
  }

  private openingAboveFurniture(placement: FurniturePlacement, x = 0, z = 0) {
    const shell = this.timberShell();
    const { wall, footprint } = placement;
    const side = wall === 'left' || wall === 'right';
    const start = side ? footprint.minZ + z : footprint.minX + x;
    const end = side ? footprint.maxZ + z : footprint.maxX + x;
    return this.wallOpenings(wall, shell.widthM, shell.depthM, this.wallTopM(), INTERIOR_FLOOR_TOP)
      .some((opening) => opening.sill < 2.25 && opening.head > 0.75
        && opening.x + opening.winW / 2 > start && opening.x - opening.winW / 2 < end);
  }

  private stageWalkthroughFurniture() {
    disposeGroupChildren(this.walkthroughFurniture);
    if (!this.currentConfig.stageWalkthroughHome) {
      this.stageBathroomFurniture();
      this.stagePlacedInteriorFurniture();
      this.finishFurnitureStaging();
      return {};
    }

    this.houseGroup.updateWorldMatrix(true, true);
    const inverse = this.houseGroup.matrixWorld.clone().invert();
    const localBox = (object: THREE.Object3D) => new THREE.Box3().setFromObject(object).applyMatrix4(inverse);
    const rooms = this.interiorGroup.children.filter((child) => child.userData.type === 'room_zone');
    const roomBounds = (room: THREE.Object3D): RoomBounds => ({
      minX: room.position.x - Number(room.userData.w) / 2 - 0.04,
      maxX: room.position.x + Number(room.userData.w) / 2 + 0.04,
      minZ: room.position.z - Number(room.userData.d) / 2 - 0.04,
      maxZ: room.position.z + Number(room.userData.d) / 2 + 0.04
    });
    const obstacles = this.walkthroughDoorClearances();
    const boxBounds = (box: THREE.Box3, margin = 0): RoomBounds => ({
      minX: box.min.x - margin, maxX: box.max.x + margin, minZ: box.min.z - margin, maxZ: box.max.z + margin
    });
    obstacles.push(...rooms.filter((room) => !isLoftRoom(room.position.y)).map(roomBounds));
    for (const child of this.interiorGroup.children) {
      if (child.userData.type === 'utility_core' || child.userData.type === 'interior_wall') obstacles.push(boxBounds(localBox(child), 0.08));
    }
    for (const child of this.concreteGroup.children) {
      if (child.userData.interiorPartition) obstacles.push(boxBounds(localBox(child), 0.08));
    }
    const loftPanels: THREE.Box3[] = [];
    const stairFlights: {
      xBottom: number;
      xTop: number;
      yBottom: number;
      yTop: number;
      z: number;
      width: number;
      rotY: number;
    }[] = [];
    this.loftGroup.traverse((child) => {
      if (child.userData.type === 'staircase') {
        obstacles.push(boxBounds(localBox(child), 0.22));
        if (child.userData.flight) {
          stairFlights.push({
            ...child.userData.flight,
            rotY: child.parent ? child.parent.rotation.y : 0
          });
        }
      }
      if (child.userData.loftFloorPanel) loftPanels.push(localBox(child));
    });
    const shell = this.timberShell();
    const concrete = this.currentConfig.concreteBase && !this.concreteFoundationOnly();
    const inset = Math.max(this.exteriorWallThickM(), concrete ? CONCRETE_WALL_THICK_M : 0) + 0.04;
    const hx = shell.widthM / 2 - inset;
    const hz = shell.depthM / 2 - inset;
    const floorBounds = { minX: -hx, maxX: hx, minZ: -hz, maxZ: hz };
    const overrides = this.currentConfig.furnitureOverrides ?? {};
    const applyOverrideOrDefault = (
      model: THREE.Group,
      furnitureId: MovableFurnitureId,
      defaultX: number,
      y: number,
      defaultZ: number,
      defaultYaw: number,
      sizeW: number,
      sizeD: number
    ) => {
      const ov = overrides[furnitureId];
      model.userData.furnitureId = furnitureId;
      model.userData.furnitureLabelKey = MOVABLE_FURNITURE_LABEL_KEYS[furnitureId];
      model.userData.furnitureCategory = 'home';
      model.userData.furnitureSize = { w: sizeW, d: sizeD };
      model.position.set(ov ? ov.x : defaultX, y, ov ? ov.z : defaultZ);
      model.rotation.y = ov ? ov.yaw : defaultYaw;
      this.walkthroughFurniture.add(model);
      return model.position;
    };
    const place = (model: THREE.Group, placement: FurniturePlacement, y: number, furnitureId?: MovableFurnitureId) => {
      if (furnitureId) {
        const fw = Math.max(0.4, placement.footprint.maxX - placement.footprint.minX);
        const fd = Math.max(0.4, placement.footprint.maxZ - placement.footprint.minZ);
        return applyOverrideOrDefault(model, furnitureId, placement.x, y, placement.z, placement.yaw, fw, fd);
      }
      model.position.set(placement.x, y, placement.z);
      model.rotation.y = placement.yaw;
      this.walkthroughFurniture.add(model);
      return model.position;
    };

    if (!rooms.some((room) => room.userData.roomType === 'kitchen')) {
      const walls = ['back', 'left', 'right', 'front'] as const;
      for (const width of [2.7, 2.15, 1.55]) {
        const kitchen = findWallFurniture(floorBounds, obstacles, width, 0.62, 0.72, walls,
          (placement) => !this.openingAboveFurniture(placement))
          ?? findWallFurniture(floorBounds, obstacles, width, 0.62, 0.72, walls);
        if (!kitchen) continue;
        const underWindow = this.openingAboveFurniture(kitchen);
        place(kitchenModel(width, 0.59, underWindow ? 1.37 : 2.18, !underWindow), kitchen, INTERIOR_FLOOR_TOP, 'staged_kitchen');
        obstacles.push(kitchen.footprint);
        break;
      }
    }

    // Built-in stepped Scandinavian storage tucked cleanly under straight loft stairs,
    // extending flush to any adjacent room wall while staying strictly clear of room doorways (e.g. bathroom door)
    const groundRoomsForStair = rooms.filter((room) => !isLoftRoom(room.position.y));
    const groundRoomBoxes = groundRoomsForStair.map(roomBounds);
    const roomDoorClearances: RoomBounds[] = [];
    for (const room of groundRoomsForStair) {
      if (room.userData.wallsVisible === false) continue;
      const dSide = room.userData.doorSide as 'front' | 'back' | 'left' | 'right' | null | undefined;
      if (!dSide) continue;
      const rw = Number(room.userData.w);
      const rd = Number(room.userData.d);
      const rx = room.position.x;
      const rz = room.position.z;
      const halfDoor = 0.42; // 0.80 m door opening + 0.02 m jamb clearance each side
      const proj = 0.45;
      if (dSide === 'front') {
        roomDoorClearances.push({ minX: rx - halfDoor, maxX: rx + halfDoor, minZ: rz + rd / 2 - 0.1, maxZ: rz + rd / 2 + proj });
      } else if (dSide === 'back') {
        roomDoorClearances.push({ minX: rx - halfDoor, maxX: rx + halfDoor, minZ: rz - rd / 2 - proj, maxZ: rz - rd / 2 + 0.1 });
      } else if (dSide === 'left') {
        roomDoorClearances.push({ minX: rx - rw / 2 - proj, maxX: rx - rw / 2 + 0.1, minZ: rz - halfDoor, maxZ: rz + halfDoor });
      } else if (dSide === 'right') {
        roomDoorClearances.push({ minX: rx + rw / 2 - 0.1, maxX: rx + rw / 2 + proj, minZ: rz - halfDoor, maxZ: rz + halfDoor });
      }
    }
    for (const fl of stairFlights) {
      const run = Math.abs(fl.xTop - fl.xBottom);
      const rise = fl.yTop - fl.yBottom;
      if (run >= 1.15 && rise >= 1.4) {
        const climbSign = Math.sign(fl.xTop - fl.xBottom) || 1;
        const cosR = Math.cos(fl.rotY);
        const sinR = Math.sin(fl.rotY);
        // Transform a house-local AABB into stair-local coords (-fl.rotY)
        const toStairLocal = (b: RoomBounds): RoomBounds => {
          const corners = [
            [b.minX, b.minZ],
            [b.maxX, b.minZ],
            [b.minX, b.maxZ],
            [b.maxX, b.maxZ]
          ].map(([x, z]) => ({
            lx: x * cosR - z * sinR,
            lz: x * sinR + z * cosR
          }));
          return {
            minX: Math.min(...corners.map((c) => c.lx)),
            maxX: Math.max(...corners.map((c) => c.lx)),
            minZ: Math.min(...corners.map((c) => c.lz)),
            maxZ: Math.max(...corners.map((c) => c.lz))
          };
        };

        const localFloor = toStairLocal(floorBounds);
        // Identify which Z edge of the staircase sits against the outer wall
        const distToMinZ = Math.abs(fl.z - localFloor.minZ);
        const distToMaxZ = Math.abs(localFloor.maxZ - fl.z);
        const wallSideSign = distToMinZ <= distToMaxZ ? -1 : 1;
        const wallEdgeZ = fl.z + wallSideSign * (fl.width / 2);

        const stairZMin = fl.z - fl.width * 0.44;
        const stairZMax = fl.z + fl.width * 0.44;

        // 1. Measure distance from stair top flush to the solid adjacent room/bathroom wall
        let maxExtension = climbSign >= 0
          ? Math.max(0, localFloor.maxX - fl.xTop - 0.02)
          : Math.max(0, fl.xTop - localFloor.minX - 0.02);
        let hitRoomWall = false;
        for (const rb of groundRoomBoxes) {
          const lrb = toStairLocal(rb);
          if (lrb.maxZ <= stairZMin || lrb.minZ >= stairZMax) continue;
          const dist = climbSign >= 0
            ? lrb.minX - fl.xTop - 0.02
            : fl.xTop - lrb.maxX - 0.02;
          if (dist < maxExtension && dist > -0.6) {
            maxExtension = Math.max(0, dist);
            hitRoomWall = true;
          }
        }

        // 2. If a room doorway (e.g. bathroom door frame) falls along the extension span,
        // decrease cupboard depth tucked against the outer wall so the cupboard fronts align
        // cleanly with the door frame while the last tall cupboard still reaches flush to the wall.
        let cupboardDepth = fl.width;
        let cupboardCenterZ = fl.z;
        const extMinX = climbSign >= 0 ? fl.xTop - 0.05 : fl.xTop - maxExtension - 0.05;
        const extMaxX = climbSign >= 0 ? fl.xTop + maxExtension + 0.05 : fl.xTop + 0.05;
        for (const dc of roomDoorClearances) {
          const ldc = toStairLocal(dc);
          if (ldc.maxX <= extMinX || ldc.minX >= extMaxX) continue;
          if (ldc.maxZ <= stairZMin || ldc.minZ >= stairZMax) continue;
          const availDepth = wallSideSign < 0
            ? (ldc.minZ - 0.02) - wallEdgeZ
            : wallEdgeZ - (ldc.maxZ + 0.02);
          if (availDepth >= 0.34) {
            if (availDepth < cupboardDepth) {
              cupboardDepth = availDepth;
              cupboardCenterZ = wallEdgeZ - wallSideSign * (cupboardDepth / 2);
            }
          } else {
            // Doorway is flush against the outer wall itself: keep extension clear of the doorway
            const dist = climbSign >= 0
              ? ldc.minX - fl.xTop - 0.02
              : fl.xTop - ldc.maxX - 0.02;
            if (dist < maxExtension && dist > -0.6) {
              maxExtension = Math.max(0, dist);
              hitRoomWall = true;
            }
          }
        }

        // Extend all the way flush to an adjacent room/bathroom wall (up to 2.2 m),
        // or neatly fill up to 1.2 m under the loft landing if open to the outer wall
        const tailExt = hitRoomWall
          ? Math.min(2.2, maxExtension)
          : Math.min(1.2, maxExtension);
        const ceilingUnderLoft = Math.max(1.6, fl.yTop - LOFT_JOIST - INTERIOR_FLOOR_TOP);
        const storage = underStairStorageModel(run, rise, cupboardDepth, climbSign, tailExt, ceilingUnderLoft);
        const midX = (fl.xBottom + fl.xTop) / 2;
        applyOverrideOrDefault(
          storage,
          'under_stair_storage',
          midX * cosR + cupboardCenterZ * sinR,
          INTERIOR_FLOOR_TOP,
          -midX * sinR + cupboardCenterZ * cosR,
          fl.rotY,
          run + tailExt,
          cupboardDepth
        );
        obstacles.push(boxBounds(localBox(storage), 0.06));
      }
    }

    const groundRooms = rooms.filter((room) => !isLoftRoom(room.position.y));
    const closedGroundRoomBoxes = groundRooms
      .filter((room) => room.userData.wallsVisible !== false)
      .map(roomBounds);
    // Open-plan rooms without partition walls (e.g. an open kitchen zone) only physically occupy
    // their back/cabinet strip, leaving the rest of the floor open for living room seating.
    const openKitchenStripBoxes = groundRooms
      .filter((room) => room.userData.wallsVisible === false)
      .map((room): RoomBounds => {
        const b = roomBounds(room);
        const stripD = Math.min(0.85, b.maxZ - b.minZ);
        return room.position.z <= 0
          ? { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.minZ + stripD }
          : { minX: b.minX, maxX: b.maxX, minZ: b.maxZ - stripD, maxZ: b.maxZ };
      });

    const hardObstacles: RoomBounds[] = [
      ...this.walkthroughDoorClearances(0.45),
      ...closedGroundRoomBoxes,
      ...openKitchenStripBoxes
    ];
    for (const child of this.interiorGroup.children) {
      if (child.userData.type === 'utility_core' || child.userData.type === 'interior_wall') {
        hardObstacles.push(boxBounds(localBox(child), 0.06));
      }
    }
    for (const child of this.concreteGroup.children) {
      if (child.userData.interiorPartition) hardObstacles.push(boxBounds(localBox(child), 0.06));
    }
    for (const child of this.walkthroughFurniture.children) {
      hardObstacles.push(boxBounds(localBox(child), 0.06));
    }
    this.loftGroup.traverse((child) => {
      if (child.userData.type === 'staircase') hardObstacles.push(boxBounds(localBox(child), 0.14));
    });

    // Strongly prefer placing the living room sofa along the solid outer side walls ('right' / 'left')
    // so the seating faces into the room and stays clear of front sliding glass doors.
    const sideFullWall =
      findWallFurniture(floorBounds, obstacles, 2.75, 1.95, 0.35, ['right', 'left'])
      ?? findWallFurniture(floorBounds, hardObstacles, 2.75, 1.95, 0.22, ['right', 'left']);
    const sideCompactWall = sideFullWall
      ? null
      : (findWallFurniture(floorBounds, obstacles, 1.85, 1.55, 0.25, ['right', 'left'])
        ?? findWallFurniture(floorBounds, hardObstacles, 1.85, 1.55, 0.18, ['right', 'left']));
    const fullLounge = sideFullWall
      ?? findWallFurniture(floorBounds, obstacles, 2.83, 2.02, 0.43, ['back', 'front']);
    const overlapArea = (a: RoomBounds, b: RoomBounds) => {
      const ox = Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX));
      const oz = Math.max(0, Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ));
      return ox * oz;
    };
    const findOpenFloorLounge = (
      wM: number,
      dM: number,
      blockers: RoomBounds[],
      allowMinimalOverlap = false
    ): (FurniturePlacement & { isFull: boolean }) | null => {
      const step = 0.15;
      const orientations: { yaw: number; bw: number; bd: number }[] = [
        { yaw: -Math.PI / 2, bw: dM, bd: wM },
        { yaw: Math.PI / 2, bw: dM, bd: wM },
        { yaw: 0, bw: wM, bd: dM },
        { yaw: Math.PI, bw: wM, bd: dM }
      ];
      let best: { x: number; z: number; yaw: number; bw: number; bd: number; overlap: number; score: number } | null = null;
      for (const orient of orientations) {
        const hw = orient.bw / 2;
        const hd = orient.bd / 2;
        for (let x = floorBounds.minX + hw + 0.12; x <= floorBounds.maxX - hw - 0.12; x += step) {
          for (let z = floorBounds.minZ + hd + 0.12; z <= floorBounds.maxZ - hd - 0.12; z += step) {
            const box: RoomBounds = { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd };
            const totalOverlap = blockers.reduce((sum, o) => sum + overlapArea(box, o), 0);
            if (!allowMinimalOverlap && totalOverlap > 1e-4) continue;
            // Prefer facing toward the center of the house so the sofa opens into the room
            const fx = Math.sin(orient.yaw);
            const fz = Math.cos(orient.yaw);
            const toCenterDot = fx * -x + fz * -z;
            const score = toCenterDot - Math.hypot(x, z) * 0.65;
            if (
              !best
              || totalOverlap < best.overlap - 1e-4
              || (Math.abs(totalOverlap - best.overlap) <= 1e-4 && score > best.score)
            ) {
              best = { x, z, yaw: orient.yaw, bw: orient.bw, bd: orient.bd, overlap: totalOverlap, score };
            }
          }
        }
      }
      if (!best) return null;
      return {
        x: best.x,
        z: best.z,
        yaw: best.yaw,
        wall: 'back',
        footprint: {
          minX: best.x - best.bw / 2,
          maxX: best.x + best.bw / 2,
          minZ: best.z - best.bd / 2,
          maxZ: best.z + best.bd / 2
        },
        isFull: wM >= 2.45
      };
    };

    const wallCompact = fullLounge ? null : (sideCompactWall ?? findWallFurniture(floorBounds, obstacles, 1.67, 1.53, 0.32));
    const openLounge = fullLounge || wallCompact
      ? null
      : (findOpenFloorLounge(2.65, 1.9, obstacles)
        ?? findOpenFloorLounge(2.1, 1.55, obstacles)
        ?? findOpenFloorLounge(2.65, 1.9, hardObstacles)
        ?? findOpenFloorLounge(2.1, 1.55, hardObstacles)
        ?? findOpenFloorLounge(1.65, 1.38, hardObstacles)
        ?? findOpenFloorLounge(1.95, 1.5, hardObstacles, true));
    const lounge = fullLounge ?? wallCompact ?? openLounge;
    const useFullLounge = Boolean(fullLounge || openLounge?.isFull);
    let living: THREE.Vector3 | undefined;
    if (lounge) {
      // Transform local lounge piece offsets into house-local coords so every piece is individually movable
      const cosL = Math.cos(lounge.yaw);
      const sinL = Math.sin(lounge.yaw);
      const toHouse = (lx: number, lz: number, localYaw = 0) => ({
        x: lounge.x + lx * cosL + lz * sinL,
        z: lounge.z - lx * sinL + lz * cosL,
        yaw: lounge.yaw + localYaw
      });

      const rugW = useFullLounge ? 2.6 : 1.62;
      const rugD = useFullLounge ? 1.85 : 1.44;
      const rugAt = toHouse(0, 0);
      applyOverrideOrDefault(rugModel(rugW, rugD), 'living_rug', rugAt.x, INTERIOR_FLOOR_TOP, rugAt.z, rugAt.yaw, rugW, rugD);

      const sofaW = useFullLounge ? 1.83 : 1.61;
      const sofaAt = toHouse(useFullLounge ? -0.44 : 0, useFullLounge ? -0.58 : -0.37);
      const sofaPos = applyOverrideOrDefault(
        seatingModel(sofaW, 0.78),
        'living_sofa',
        sofaAt.x,
        INTERIOR_FLOOR_TOP,
        sofaAt.z,
        sofaAt.yaw,
        sofaW,
        0.78
      );

      const tableAt = toHouse(useFullLounge ? -0.34 : 0, useFullLounge ? 0.5 : 0.47);
      applyOverrideOrDefault(
        coffeeTableModel(),
        'living_table',
        tableAt.x,
        INTERIOR_FLOOR_TOP,
        tableAt.z,
        tableAt.yaw,
        0.75,
        0.46
      );

      if (useFullLounge) {
        const chairAt = toHouse(0.84, 0.36, -1.8);
        applyOverrideOrDefault(
          seatingModel(0.74, 0.76, true),
          'living_chair',
          chairAt.x,
          INTERIOR_FLOOR_TOP,
          chairAt.z,
          chairAt.yaw,
          0.74,
          0.76
        );
      }
      living = sofaPos;
    }

    let loftBed: THREE.Vector3 | undefined;
    if (!rooms.some((room) => isLoftRoom(room.position.y) && room.userData.roomType === 'bedroom')) {
      const loftObstacles = rooms.filter((room) => isLoftRoom(room.position.y)).map(roomBounds);
      const stairOpening = this.loftStairClearInHouse();
      if (stairOpening) loftObstacles.push(stairOpening);
      for (const panel of loftPanels) {
        const bounds = boxBounds(panel, -0.13);
        const clearance = this.loftCeiling(0, panel.max.y);
        const hasHeadroom = (bed: FurniturePlacement) => {
          const { minX, maxX, minZ, maxZ } = bed.footprint;
          return this.roofFallsAlongWidth()
            ? Math.min(clearance(minX), clearance(maxX)) >= 0.66
            : Math.min(clearance(minZ), clearance(maxZ)) >= 0.66;
        };
        const bedSizes: [number, number][] = [
          [1.6, 2.0],
          [1.4, 2.0],
          [1.2, 2.0],
          [1.0, 1.92]
        ];
        for (const [bw, bd] of bedSizes) {
          const bed = findWallFurniture(bounds, loftObstacles, bw, bd, 0.28, ['back', 'front', 'left', 'right'], hasHeadroom);
          if (!bed) continue;
          loftBed = place(bedModel(bw, bd, 0.6, true), bed, panel.max.y, 'loft_bed');
          break;
        }
        if (loftBed) break;
      }
    }
    this.stageBathroomFurniture();
    this.stagePlacedInteriorFurniture();
    this.finishFurnitureStaging();
    return { living, loftBed };
  }

  private stageBathroomFurniture() {
    const overrides = this.currentConfig.furnitureOverrides ?? {};
    for (const room of this.interiorGroup.children) {
      if (room.userData.type !== 'room_zone' || room.userData.roomType !== 'bathroom') continue;
      const roomId = room.userData.roomId;
      if (typeof roomId !== 'string' || !roomId) continue;
      for (const template of room.children) {
        const fixtureType = template.userData.bathroomFixtureType;
        const labelKey = template.userData.furnitureLabelKey;
        const size = template.userData.furnitureSize as { w: number; d: number } | undefined;
        if (
          template.userData.bathroomFixtureTemplate !== true
          || typeof fixtureType !== 'string'
          || typeof labelKey !== 'string'
          || !size
        ) continue;

        const linkedSaunaSlotId = room.userData.bathroomSaunaDoorSlotId;
        if (fixtureType === 'sauna-door' && typeof linkedSaunaSlotId === 'string') continue;

        const id = `bathroom:${roomId}:${fixtureType}`;
        const fixtureX = room.position.x + template.position.x;
        const fixtureZ = room.position.z + template.position.z;
        const model = template.clone(true) as THREE.Group;
        model.visible = true;
        model.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          child.geometry = child.geometry.clone();
          child.material = Array.isArray(child.material)
            ? child.material.map((material) => material.clone())
            : child.material.clone();
        });
        delete model.userData.bathroomFixtureTemplate;
        delete model.userData.bathroomFixtureType;
        model.userData.furnitureId = id;
        model.userData.furnitureLabelKey = labelKey;
        model.userData.furnitureCategory = 'bathroom';
        model.userData.furnitureSize = { ...size };
        const override = fixtureType === 'sauna-door' ? undefined : overrides[id];
        model.position.set(
          override?.x ?? fixtureX,
          room.position.y + template.position.y,
          override?.z ?? fixtureZ
        );
        model.rotation.y = override?.yaw ?? room.rotation.y + template.rotation.y;
        this.walkthroughFurniture.add(model);
      }
    }
  }

  private stagePlacedInteriorFurniture() {
    const overrides = this.currentConfig.furnitureOverrides ?? {};
    for (const item of this.currentConfig.placedInteriorFurniture ?? []) {
      if (item.type !== 'modern_armchair') continue;
      const model = modernArmchairModel();
      const override = overrides[item.id];
      model.userData.furnitureId = item.id;
      model.userData.furnitureLabelKey = 'interior.furnitureModernArmchair';
      model.userData.furnitureCategory = 'home';
      model.userData.furnitureSize = { w: 0.79, d: 0.82 };
      model.position.set(override?.x ?? item.x, INTERIOR_FLOOR_TOP, override?.z ?? item.z);
      model.rotation.y = override?.yaw ?? item.yaw;
      this.walkthroughFurniture.add(model);
    }
  }

  private linkedSaunaDoorOpening(
    wall: RoomDoorSide,
    run: { size: number; center: number },
    place: { x?: number; y: number; z: number } | undefined,
    wallIsOpen: boolean
  ) {
    if (!place || !wallIsOpen || isLoftRoom(place.y)) return null;

    this.houseGroup.updateWorldMatrix(true, true);
    for (const entry of this.saunaDoors.values()) {
      if (!entry.slotId.startsWith(`${wall}-`)) continue;
      const rig = this.doorRigs.get(entry.slotId);
      if (!rig || rig.kind !== 'hinged') continue;

      rig.parent.updateWorldMatrix(true, false);
      const doorPosition = rig.localCenter.clone().applyMatrix4(rig.parent.matrixWorld);
      this.houseGroup.worldToLocal(doorPosition);
      const along = wall === 'front' || wall === 'back'
        ? doorPosition.x - (place.x ?? 0)
        : doorPosition.z - place.z;
      const opening = saunaDoorOpeningOnWall(run, along, rig.doorWidth);
      if (opening) return { slotId: entry.slotId, ...opening };
    }
    return null;
  }

  private finishFurnitureStaging() {
    const removedFurnitureIds = new Set(this.currentConfig.removedFurnitureIds ?? []);
    for (const child of [...this.walkthroughFurniture.children]) {
      if (typeof child.userData.furnitureId !== 'string' || !removedFurnitureIds.has(child.userData.furnitureId)) continue;
      this.disposeObject(child);
      this.walkthroughFurniture.remove(child);
    }
    if (this.selectedFurnitureId && !this.walkthroughFurniture.children.some((child) => child.userData.furnitureId === this.selectedFurnitureId)) {
      this.setSelectedFurniture(null);
    }
    setInteriorLightingLayer(this.walkthroughFurniture);
    this.walkthroughFurniture.visible =
      this.currentConfig.viewMode !== 'blueprint' && !this.currentConfig.framingWalkthrough;
    this.publishFurnitureInventory();
  }

  private createRoomGroup(
    roomType: string,
    w: number,
    d: number,
    open: ShellSides,
    place?: { x?: number; y: number; z: number },
    wallsVisible = true,
    doorSideOverride?: RoomDoorSide,
    kitchenRunAlignment?: { width: number; centerX: number }
  ): THREE.Group {
    const group = new THREE.Group();
    group.userData.type = 'room_zone';
    group.userData.roomType = roomType;
    group.userData.w = w;
    group.userData.d = d;
    group.userData.wallsVisible = wallsVisible;
    group.userData.doorSideOverride = doorSideOverride ?? null;
    const loft = place && isLoftRoom(place.y) ? place : null;
    const ceiling = loft ? this.loftCeiling(loft.z, loft.y, loft.x ?? 0, w) : null;
    const widthFallLoft = Boolean(loft && this.roofFallsAlongWidth());

    const wallThick = 0.1;
    const wallH = 2.4;
    const wallBase = 0;
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x64748b });
    const wallRuns = roomWallRuns(w, d, open, wallThick);

    const addPartition = (
      side: keyof ShellSides,
      along: number,
      height: number,
      centerAlong: number,
      y: number,
      fixed: number,
      axis: 'x' | 'z'
    ) => {
      if (along < 0.02 || height < 0.02) return;
      const geo = axis === 'x'
        ? new THREE.BoxGeometry(along, height, wallThick)
        : new THREE.BoxGeometry(wallThick, height, along);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(axis === 'x' ? centerAlong : fixed, y, axis === 'x' ? fixed : centerAlong);
      mesh.userData.partition = side;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
      group.add(mesh);
    };

    const addRun = (
      side: keyof ShellSides,
      span: number,
      center: number,
      fixed: number,
      axis: 'x' | 'z',
      withDoor: boolean,
      height: number,
      doorOffset = 0,
      doorWidth = 0.8
    ) => {
      const doorW = doorWidth;
      const headerH = Math.min(0.3, Math.max(0.12, height * 0.2));
      if (!withDoor || span < doorW + 0.24 || height < headerH + 0.4) {
        addPartition(side, span, height, center, wallBase + height / 2, fixed, axis);
        return;
      }
      const jamb = (span - doorW) / 2;
      const offsetLimit = Math.max(0, jamb - 0.12);
      const safeOffset = Math.max(-offsetLimit, Math.min(offsetLimit, doorOffset));
      const openingCenter = center + safeOffset;
      const leftJamb = jamb + safeOffset;
      const rightJamb = jamb - safeOffset;
      addPartition(side, leftJamb, height, openingCenter - doorW / 2 - leftJamb / 2, wallBase + height / 2, fixed, axis);
      addPartition(side, rightJamb, height, openingCenter + doorW / 2 + rightJamb / 2, wallBase + height / 2, fixed, axis);
      addPartition(side, doorW, headerH, openingCenter, wallBase + height - headerH / 2, fixed, axis);
    };

    const doorSide = wallsVisible ? roomDoorSide(open, Boolean(ceiling), doorSideOverride) : undefined;
    const bathroomDoorSide = doorSide ?? doorSideOverride ?? 'front';
    const bathroomWindowWall = oppositeRoomWall(bathroomDoorSide);
    const saunaDoorWall = rightWallFromDoorway(bathroomDoorSide);
    const linkedSaunaDoor = roomType === 'bathroom'
      ? this.linkedSaunaDoorOpening(saunaDoorWall, wallRuns[saunaDoorWall], place, open[saunaDoorWall])
      : null;
    const saunaDoorCenter = linkedSaunaDoor?.center ?? wallRuns[saunaDoorWall].center;
    const saunaDoorOffset = linkedSaunaDoor?.offset ?? 0;
    const saunaDoorWidth = linkedSaunaDoor?.width ?? 0.8;
    const showerWall = leftWallFromDoorway(bathroomDoorSide);
    const entryDoorOffset = (side: RoomDoorSide) =>
      roomType === 'bathroom' && doorSide === side ? doorwayOffsetTowardLeft(bathroomDoorSide) : 0;
    const partitionDoorOffset = (side: RoomDoorSide) =>
      roomType === 'bathroom' && saunaDoorWall === side ? saunaDoorOffset : entryDoorOffset(side);
    const partitionDoorWidth = (side: RoomDoorSide) =>
      roomType === 'bathroom' && saunaDoorWall === side ? saunaDoorWidth : 0.8;
    group.userData.doorSide = doorSide ?? null;
    group.userData.openSides = { front: open.front, back: open.back, left: open.left, right: open.right };
    if (roomType === 'bathroom') {
      group.userData.bathroomWindowWall = bathroomWindowWall;
      group.userData.bathroomSaunaDoorWall = saunaDoorWall;
      group.userData.bathroomSaunaDoorSlotId = linkedSaunaDoor?.slotId ?? null;
      group.userData.bathroomSaunaDoorCenter = saunaDoorCenter;
      group.userData.bathroomSaunaDoorWidth = saunaDoorWidth;
      group.userData.bathroomDoorOffset = doorSide ? entryDoorOffset(doorSide) : 0;
    }
    const edgeHeight = (localAlong: number) => (ceiling ? ceiling(localAlong) - wallBase : wallH);
    if (wallsVisible && !open.back) {
      const { size, center } = wallRuns.back;
      const z = -d / 2 + wallThick / 2;
      if (ceiling && loft && widthFallLoft) {
        this.addLoftFrontBack(
          group,
          'back',
          z,
          center - size / 2,
          center + size / 2,
          loft.x ?? 0,
          ceiling,
          doorSide === 'back' || (roomType === 'bathroom' && saunaDoorWall === 'back'),
          wallThick,
          wallBase,
          wallMat,
          edgeMat
        );
      } else {
        const height = edgeHeight(z);
        if (height > 0.02) addRun('back', size, center, z, 'x', (doorSide === 'back' || (roomType === 'bathroom' && saunaDoorWall === 'back')) && height >= 1.35, height, partitionDoorOffset('back'), partitionDoorWidth('back'));
      }
    }
    if (wallsVisible && !open.front) {
      const { size, center } = wallRuns.front;
      const z = d / 2 - wallThick / 2;
      if (ceiling && loft && widthFallLoft) {
        this.addLoftFrontBack(
          group,
          'front',
          z,
          center - size / 2,
          center + size / 2,
          loft.x ?? 0,
          ceiling,
          doorSide === 'front' || (roomType === 'bathroom' && saunaDoorWall === 'front'),
          wallThick,
          wallBase,
          wallMat,
          edgeMat
        );
      } else {
        const height = edgeHeight(z);
        if (height > 0.02) addRun('front', size, center, z, 'x', (doorSide === 'front' || (roomType === 'bathroom' && saunaDoorWall === 'front')) && height >= 1.35, height, partitionDoorOffset('front'), partitionDoorWidth('front'));
      }
    }
    if (wallsVisible && !open.left) {
      if (ceiling && loft && !widthFallLoft) {
        this.addLoftSide(
          group, 'left', -w / 2 + wallThick / 2,
          wallRuns.left.center - wallRuns.left.size / 2, wallRuns.left.center + wallRuns.left.size / 2,
          loft.z, ceiling, doorSide === 'left' || (roomType === 'bathroom' && saunaDoorWall === 'left'), wallThick, wallBase, wallMat, edgeMat
        );
      } else if (ceiling && loft && widthFallLoft) {
        // Constant height at this X — mono-pitch falls along width, not depth.
        const { size, center } = wallRuns.left;
        const hLeft = Math.max(0.6, ceiling(-w / 2 + wallThick / 2) - wallBase);
        addRun('left', size, center, -w / 2 + wallThick / 2, 'z', doorSide === 'left' || (roomType === 'bathroom' && saunaDoorWall === 'left'), hLeft, partitionDoorOffset('left'), partitionDoorWidth('left'));
      } else {
        const { size, center } = wallRuns.left;
        const hLeft = ceiling ? Math.min(wallH, Math.max(0.6, ceiling(0))) : wallH;
        addRun('left', size, center, -w / 2 + wallThick / 2, 'z', doorSide === 'left' || (roomType === 'bathroom' && saunaDoorWall === 'left'), hLeft, partitionDoorOffset('left'), partitionDoorWidth('left'));
      }
    }
    if (wallsVisible && !open.right) {
      if (ceiling && loft && !widthFallLoft) {
        this.addLoftSide(
          group, 'right', w / 2 - wallThick / 2,
          wallRuns.right.center - wallRuns.right.size / 2, wallRuns.right.center + wallRuns.right.size / 2,
          loft.z, ceiling, doorSide === 'right' || (roomType === 'bathroom' && saunaDoorWall === 'right'), wallThick, wallBase, wallMat, edgeMat
        );
      } else if (ceiling && loft && widthFallLoft) {
        const { size, center } = wallRuns.right;
        const hRight = Math.max(0.6, ceiling(w / 2 - wallThick / 2) - wallBase);
        addRun('right', size, center, w / 2 - wallThick / 2, 'z', doorSide === 'right' || (roomType === 'bathroom' && saunaDoorWall === 'right'), hRight, partitionDoorOffset('right'), partitionDoorWidth('right'));
      } else {
        const { size, center } = wallRuns.right;
        const hRight = ceiling ? Math.min(wallH, Math.max(0.6, ceiling(0))) : wallH;
        addRun('right', size, center, w / 2 - wallThick / 2, 'z', doorSide === 'right' || (roomType === 'bathroom' && saunaDoorWall === 'right'), hRight, partitionDoorOffset('right'), partitionDoorWidth('right'));
      }
    }
    const addBathroomShellWall = (side: RoomDoorSide, withDoor: boolean) => {
      const horizontal = side === 'front' || side === 'back';
      const fixed = side === 'front'
        ? d / 2 - wallThick / 2
        : side === 'back'
          ? -d / 2 + wallThick / 2
          : side === 'right'
            ? w / 2 - wallThick / 2
            : -w / 2 + wallThick / 2;
      const run = wallRuns[side];
      const height = horizontal
        ? edgeHeight(fixed)
        : ceiling ? Math.min(wallH, Math.max(0.6, ceiling(0) - wallBase)) : wallH;
      const linkedDoor = side === saunaDoorWall ? linkedSaunaDoor : null;
      addRun(
        side,
        run.size,
        run.center,
        fixed,
        horizontal ? 'x' : 'z',
        withDoor,
        height,
        linkedDoor?.offset ?? 0,
        linkedDoor?.width ?? 0.8
      );
    };
    if (wallsVisible && roomType === 'bathroom') {
      if (open[bathroomWindowWall]) addBathroomShellWall(bathroomWindowWall, false);
      if (open[saunaDoorWall]) addBathroomShellWall(saunaDoorWall, true);
    }
    if (wallsVisible && ceiling && loft) {
      this.addLoftCeiling(group, w, loft.z, ceiling, wallMat, edgeMat, widthFallLoft, loft.x ?? 0);
    }

    const height = ceiling ? Math.min(...[-1, 0, 1].map((sign) => ceiling(sign * (widthFallLoft ? w : d) / 2))) - 0.06 : 2.26;
    const addFixture = (fixture: THREE.Group, x: number, z: number, yaw = 0) => {
      fixture.position.set(x, 0, z);
      fixture.rotation.y = yaw;
      group.add(fixture);
    };
    const addMovableBathroomFixture = (
      fixture: THREE.Group,
      fixtureType: 'shower' | 'vanity' | 'toilet' | 'towel-heater' | 'sauna-door',
      labelKey: string,
      width: number,
      depth: number,
      x: number,
      z: number,
      yaw: number
    ) => {
      fixture.userData.bathroomFixtureTemplate = true;
      fixture.userData.bathroomFixtureType = fixtureType;
      fixture.userData.furnitureLabelKey = labelKey;
      fixture.userData.furnitureSize = { w: width, d: depth };
      fixture.visible = false;
      addFixture(fixture, x, z, yaw);
    };
    const inset = wallThick + 0.025;
    const roomBounds = { minX: -w / 2 + inset, maxX: w / 2 - inset, minZ: -d / 2 + inset, maxZ: d / 2 - inset };
    const fixtureDoors: RoomBounds[] = [];
    if (wallsVisible && doorSide) {
      const offset = entryDoorOffset(doorSide);
      const doorBlock = {
        front: { minX: -0.46 + offset, maxX: 0.46 + offset, minZ: d / 2 - 0.6, maxZ: d / 2 },
        back: { minX: -0.46 + offset, maxX: 0.46 + offset, minZ: -d / 2, maxZ: -d / 2 + 0.6 },
        left: { minX: -w / 2, maxX: -w / 2 + 0.6, minZ: -0.46 + offset, maxZ: 0.46 + offset },
        right: { minX: w / 2 - 0.6, maxX: w / 2, minZ: -0.46 + offset, maxZ: 0.46 + offset }
      };
      fixtureDoors.push(doorBlock[doorSide]);
    }
    if (roomType === 'bathroom' && saunaDoorWall !== doorSide) {
      const saunaDoorBlock: Record<RoomDoorSide, RoomBounds> = {
        front: { minX: saunaDoorCenter - 0.46, maxX: saunaDoorCenter + 0.46, minZ: d / 2 - 0.62, maxZ: d / 2 },
        back: { minX: saunaDoorCenter - 0.46, maxX: saunaDoorCenter + 0.46, minZ: -d / 2, maxZ: -d / 2 + 0.62 },
        left: { minX: -w / 2, maxX: -w / 2 + 0.62, minZ: saunaDoorCenter - 0.46, maxZ: saunaDoorCenter + 0.46 },
        right: { minX: w / 2 - 0.62, maxX: w / 2, minZ: saunaDoorCenter - 0.46, maxZ: saunaDoorCenter + 0.46 }
      };
      fixtureDoors.push(saunaDoorBlock[saunaDoorWall]);
    }
    if (roomType === 'kitchen' && place) {
      for (const room of this.interiorGroup.children) {
        if (room.userData.type !== 'room_zone' || room.userData.roomType !== 'bathroom') continue;
        const side = room.userData.doorSide as RoomDoorSide | null;
        const roomW = Number(room.userData.w);
        const roomD = Number(room.userData.d);
        if (!side || !Number.isFinite(roomW) || !Number.isFinite(roomD)) continue;
        const offset = Number(room.userData.bathroomDoorOffset);
        const clearance = roomDoorClearance(
          { x: room.position.x, z: room.position.z, w: roomW, d: roomD },
          side,
          Number.isFinite(offset) ? offset : 0
        );
        const kitchenX = place.x ?? 0;
        fixtureDoors.push({
          minX: clearance.minX - kitchenX,
          maxX: clearance.maxX - kitchenX,
          minZ: clearance.minZ - place.z,
          maxZ: clearance.maxZ - place.z
        });
      }
    }
    const nearAdjacentWall = (placement: FurniturePlacement, wall: RoomDoorSide) => {
      const coordinate = wall === 'left' || wall === 'right' ? placement.x : placement.z;
      return wall === 'left' || wall === 'back' ? coordinate < 0 : coordinate > 0;
    };
    if (place && !loft && (roomType === 'bathroom' || roomType === 'kitchen')) {
      const x = place.x ?? 0;
      for (const door of this.walkthroughDoorClearances(0.83)) {
        fixtureDoors.push({ minX: door.minX - x, maxX: door.maxX - x, minZ: door.minZ - place.z, maxZ: door.maxZ - place.z });
      }
    }
    if (roomType === 'bathroom') {
      addFixture(bathroomTileModel(w - wallThick * 2, d - wallThick * 2), 0, 0);
      const saunaDoorHeight = Math.min(2, height - 0.1);
      if (saunaDoorHeight >= 1.35) {
        const saunaDoorPosition: Record<RoomDoorSide, { x: number; z: number; yaw: number }> = {
          front: { x: saunaDoorCenter, z: d / 2 - wallThick / 2, yaw: Math.PI },
          back: { x: saunaDoorCenter, z: -d / 2 + wallThick / 2, yaw: 0 },
          left: { x: -w / 2 + wallThick / 2, z: saunaDoorCenter, yaw: Math.PI / 2 },
          right: { x: w / 2 - wallThick / 2, z: saunaDoorCenter, yaw: -Math.PI / 2 }
        };
        const position = saunaDoorPosition[saunaDoorWall];
        addMovableBathroomFixture(
          saunaGlassDoorModel(0.74, saunaDoorHeight),
          'sauna-door',
          'interior.furnitureSaunaDoor',
          0.74,
          0.05,
          position.x,
          position.z,
          position.yaw
        );
      }
      const fixtureSize = Math.min(0.84, w - inset * 2, d - inset * 2);
      const showerWalls = [...new Set([showerWall, bathroomWindowWall, saunaDoorWall, bathroomDoorSide])];
      const shower = findWallFurniture(
        roomBounds,
        fixtureDoors,
        fixtureSize,
        fixtureSize,
        0.05,
        showerWalls,
        (placement) => nearAdjacentWall(placement, bathroomWindowWall)
      );
      if (shower && height >= 1.35) {
        addMovableBathroomFixture(showerModel(fixtureSize, fixtureSize, height), 'shower', 'interior.furnitureShower', fixtureSize, fixtureSize, shower.x, shower.z, shower.yaw);
        fixtureDoors.push(shower.footprint);
      }
      const towelHeater = findWallFurniture(
        roomBounds,
        fixtureDoors,
        0.58,
        0.11,
        0.02,
        [bathroomWindowWall],
        (placement) => nearAdjacentWall(placement, saunaDoorWall)
      );
      if (towelHeater && height >= 1.35) {
        addMovableBathroomFixture(towelHeaterModel(), 'towel-heater', 'interior.furnitureTowelHeater', 0.58, 0.11, towelHeater.x, towelHeater.z, towelHeater.yaw);
        fixtureDoors.push(towelHeater.footprint);
      }
      const vanityWalls = [...new Set<RoomDoorSide>([showerWall, 'right', 'back', 'left', 'front'])];
      const vanity = findWallFurniture(
        roomBounds,
        fixtureDoors,
        0.57,
        0.42,
        0.13,
        vanityWalls,
        (placement) => nearAdjacentWall(placement, bathroomDoorSide)
      );
      if (vanity && height >= 1.08) {
        addMovableBathroomFixture(vanityModel(0.56, 0.38, height), 'vanity', 'interior.furnitureVanity', 0.57, 0.42, vanity.x, vanity.z, vanity.yaw);
        fixtureDoors.push(vanity.footprint);
      }
      const toiletWalls = [...new Set<RoomDoorSide>([saunaDoorWall, 'back', 'right', 'left', 'front'])];
      const toilet = findWallFurniture(
        roomBounds,
        fixtureDoors,
        0.43,
        0.65,
        0.06,
        toiletWalls,
        (placement) => nearAdjacentWall(placement, bathroomDoorSide)
      );
      if (toilet && height >= 0.82) {
        addMovableBathroomFixture(toiletModel(), 'toilet', 'interior.furnitureToilet', 0.43, 0.65, toilet.x, toilet.z, toilet.yaw);
      }
    } else if (roomType === 'kitchen') {
      const depth = Math.min(0.59, Math.min(w, d) * 0.49);
      const maxWidth = Math.min(3.1, w - inset * 2);
      const alignedWidth = kitchenRunAlignment ? Math.min(kitchenRunAlignment.width, maxWidth) : maxWidth;
      const kitchenBounds = kitchenRunAlignment
        ? centerFurnitureBoundsAtX(roomBounds, kitchenRunAlignment.centerX)
        : roomBounds;
      const placeKitchenRun = (bounds: RoomBounds, widths: number[], walls?: readonly FurnitureWall[]) => {
        for (const width of widths) {
          const kitchen = findWallFurniture(bounds, fixtureDoors, width, depth + 0.03, 0.06, walls);
          if (!kitchen || height < 0.9) continue;
          const wallOnShell = open[kitchen.wall];
          const underWindow = wallOnShell && this.openingAboveFurniture(kitchen, place?.x, place?.z);
          addFixture(kitchenModel(width, depth, underWindow ? Math.min(1.38, height) : height, !underWindow && (wallsVisible || wallOnShell)), kitchen.x, kitchen.z, kitchen.yaw);
          return true;
        }
        return false;
      };
      if (kitchenRunAlignment && !placeKitchenRun(kitchenBounds, [alignedWidth], ['back'])) {
        placeKitchenRun(roomBounds, [maxWidth, 1.8, 1.2, 0.7]);
      } else if (!kitchenRunAlignment) {
        placeKitchenRun(roomBounds, [maxWidth, 1.8, 1.2, 0.7]);
      }
    } else if (roomType === 'bedroom') {
      const { bedW, bedD, bedX, bedZ } = bedroomBedPlacement(
        w,
        d,
        open,
        place,
        this.shellLimits()
      );
      const sideways = bedW > bedD;
      addFixture(bedModel(sideways ? bedD : bedW, sideways ? bedW : bedD, Math.max(0.37, height), Boolean(loft)), bedX, bedZ, sideways ? Math.PI / 2 : 0);
    }

    return group;
  }

  public updateRoomSize(
    roomId: string,
    expectedRoomType: string,
    w: number,
    d: number,
    x?: number,
    y?: number,
    z?: number,
    wallsVisible?: boolean,
    doorSideOverride?: RoomDoorSide,
    kitchenRunAlignment?: { width: number; centerX: number }
  ) {
    const existing = this.interiorGroup.children.find(c => c.userData.type === 'room_zone' && c.userData.roomId === roomId);
    let currentX = x ?? 0;
    let currentY = y ?? 0.3;
    let currentZ = z ?? 0;
    let roomType = expectedRoomType;
    let showWalls = wallsVisible ?? true;
    let preferredDoorSide = doorSideOverride;

    if (existing) {
      currentX = existing.position.x;
      currentY = existing.position.y;
      currentZ = existing.position.z;
      roomType = existing.userData.roomType;
      showWalls = wallsVisible ?? existing.userData.wallsVisible !== false;
      preferredDoorSide ??= existing.userData.doorSideOverride as RoomDoorSide | undefined;
      this.disposeObject(existing);
      this.interiorGroup.remove(existing);
    }

    const nextY = y ?? currentY;
    const { hx, hz, bounds } = this.roomLimits(nextY);
    const fitted = fitRoom({ x: x ?? currentX, z: z ?? currentZ, w, d }, hx, hz, bounds);
    const newRoom = this.createRoomGroup(
      roomType,
      fitted.w,
      fitted.d,
      this.getRoomShellSides(fitted, hx, hz, nextY),
      { x: fitted.x, y: nextY, z: fitted.z },
      showWalls,
      preferredDoorSide,
      kitchenRunAlignment
    );
    newRoom.userData.roomId = roomId;
    newRoom.position.set(fitted.x, nextY, fitted.z);

    this.interiorGroup.add(newRoom);
    setInteriorLightingLayer(newRoom);
    this.paintRoomSelection();
    this.syncLoftPresentation();
    this.refreshStagedFurniture();
    this.requestRender();
  }

  private refreshStagedFurniture() {
    if (
      this.currentConfig.viewMode === 'blueprint'
      || this.currentConfig.framingWalkthrough
    ) {
      this.walkthroughFurniture.visible = false;
      return;
    }
    this.stageWalkthroughFurniture();
    this.walkthroughFurniture.visible = true;
  }

  public removeRoom(roomId: string) {
    const existing = this.interiorGroup.children.find(c => c.userData.type === 'room_zone' && c.userData.roomId === roomId);
    if (existing) {
      this.disposeObject(existing);
      this.interiorGroup.remove(existing);
    }
    if (this.draggingRoom?.roomId === roomId) {
      this.cancelActiveDrag();
    }
    if (this.selectedRoomId === roomId) this.selectedRoomId = null;
    this.paintRoomSelection();
    this.refreshStagedFurniture();
    this.requestRender();
  }

  public pruneRooms(ids: string[]) {
    const keep = new Set(ids);
    const stale = this.interiorGroup.children
      .filter(child => child.userData.type === 'room_zone' && !keep.has(child.userData.roomId))
      .map(child => child.userData.roomId as string);
    for (const id of stale) this.removeRoom(id);
  }

  public setSelectedRoom(roomId: string | null) {
    this.selectedRoomId = roomId;
    this.paintRoomSelection();
    this.requestRender();
  }

  private paintRoomSelection() {
    for (const group of this.interiorGroup.children) {
      if (group.userData.type !== 'room_zone') continue;
      const selected = group.userData.roomId === this.selectedRoomId;
      const seen = new Set<THREE.Material>();
      group.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        if (child.userData.partition == null && child.userData.part !== 'ceiling') return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          if (!(material instanceof THREE.MeshStandardMaterial) || seen.has(material)) return;
          seen.add(material);
          material.color.set(selected ? 0xd6def8 : 0xf8fafc);
          material.emissive.set(selected ? 0x1e293b : 0x000000);
          material.emissiveIntensity = selected ? 0.18 : 0;
        });
      });
    }
  }

  /** Parts a paper note can follow. Stored without rebuilding the house. */
  public setNoteTargets(ids: string[]) {
    this.noteTargets = ids;
    this.requestRender();
  }

  /** World points a paper note sticks to. */
  public setNotePins(pins: { id: string; x: number; y: number; z: number; nx?: number; ny?: number; nz?: number }[]) {
    this.notePins = pins;
    this.requestRender();
  }

  /** Arm the ruler. Orbit stays available once both ends are chosen. */
  public setMeasureMode(active: boolean, allowOrbit: boolean) {
    this.measuring = active;
    if (active) this.painting = false;
    const placing = active && !allowOrbit;
    this.controls.mouseButtons.LEFT = placing || this.painting ? null : THREE.MOUSE.ROTATE;
    this.controls.touches.ONE = placing || this.painting ? null : THREE.TOUCH.ROTATE;
    if (active) {
      this.container.style.cursor = MEASURE_CURSOR;
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = MEASURE_CURSOR;
      }
    } else {
      this.measureDown = null;
      if (!this.painting) {
        this.container.style.cursor = 'default';
        if (this.renderer?.domElement) {
          this.renderer.domElement.style.cursor = 'default';
        }
      }
    }
  }

  /** Arm the colour brush — click facade, frames, or corners to apply the selected colour. */
  public setPaintMode(active: boolean) {
    this.painting = active;
    if (active) {
      this.measuring = false;
      this.measureDown = null;
      this.controls.mouseButtons.LEFT = null;
      this.controls.touches.ONE = null;
      this.container.style.cursor = 'crosshair';
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = 'crosshair';
      }
      return;
    }
    this.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    this.controls.touches.ONE = THREE.TOUCH.ROTATE;
    this.container.style.cursor = 'default';
    if (this.renderer?.domElement) {
      this.renderer.domElement.style.cursor = 'default';
    }
  }

  /** World ends of the ruler band. The second point can be the pointer while it stretches. */
  public setMeasureLine(
    from: { x: number; y: number; z: number } | null,
    to: { x: number; y: number; z: number } | null
  ) {
    if (!from || !to) {
      this.measureFrom = null;
      this.measureTo = null;
      return;
    }
    this.measureFrom = this.measureFromPoint.set(from.x, from.y, from.z);
    this.measureTo = this.measureToPoint.set(to.x, to.y, to.z);
  }

  private publishMeasure() {
    if (!this.onMeasureScreen) return;
    if (!this.measureFrom || !this.measureTo) {
      this.onMeasureScreen(null);
      return;
    }
    this.onMeasureScreen({
      start: this.projectAnchor(this.measureFrom, false),
      end: this.projectAnchor(this.measureTo, false)
    });
  }

  private rayFromScreen(clientX: number, clientY: number) {
    const rect = this.container.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    this.pickMouse.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.pickMouse, this.camera);
    return true;
  }

  /** Stable horizontal drag plane, independent of walls and furniture under the pointer. */
  private roomPointAt(clientX: number, clientY: number, y: number) {
    if (!this.rayFromScreen(clientX, clientY)) return null;
    this.roomMovePlane.constant = -y;
    const point = this.raycaster.ray.intersectPlane(this.roomMovePlane, this.roomMovePoint);
    return point ? { x: point.x, y, z: point.z } : null;
  }

  private finishRoomDrag(commit: boolean) {
    const drag = this.draggingRoom;
    if (!drag) return;
    const room = this.interiorGroup.children.find((child) => child.userData.roomId === drag.roomId);
    if (commit) {
      this.onRoomResize?.(
        drag.roomId,
        drag.startW,
        drag.startD,
        drag.currentX,
        drag.startY || 0.3,
        drag.currentZ
      );
    } else if (room) {
      room.position.set(drag.startX, drag.startY, drag.startZ);
    }
    this.draggingRoom = null;
    this.controls.enabled = true;
    this.container.style.cursor = 'default';
    this.syncLoftPresentation();
  }

  /** Keep the ground floor readable until a loft room needs the deck as context. */
  private syncLoftPresentation(instant = false) {
    const editingLoftRoom = this.roomPreviewGroup?.userData.onLoft === true
      || isLoftRoom(this.draggingRoom?.startY ?? 0);
    const goal = loftIsGhosted(this.currentConfig.viewMode, editingLoftRoom, this.loftCutaway()) ? 1 : 0;
    const arriving = this.ghostFlight?.to ?? this.ghostShown;
    if (instant || motionReduced()) {
      this.ghostShown = goal;
      this.ghostFlight = null;
    } else if (Math.abs(arriving - goal) > 0.001) {
      this.ghostFlight = {
        from: this.ghostShown,
        to: goal,
        started: performance.now(),
        duration: 760
      };
    }
    this.paintGhost();
  }

  private paintGhost() {
    this.presentGhost(this.loftGroup);
    this.interiorGroup.children.forEach((child) => {
      if (child.userData.type === 'room_zone' && isLoftRoom(child.position.y)) {
        this.presentGhost(child);
      }
    });
  }

  /** The same see-through treatment the loft deck uses in the interior overview. */
  private presentGhost(root: THREE.Object3D) {
    const blend = this.ghostShown;
    root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        const meshState = this.loftMeshState.get(object) ?? {
          castShadow: object.castShadow,
          receiveShadow: object.receiveShadow,
          renderOrder: object.renderOrder
        };
        if (!this.loftMeshState.has(object)) this.loftMeshState.set(object, meshState);
        object.castShadow = blend > 0.5 ? false : meshState.castShadow;
        object.receiveShadow = blend > 0.5 ? false : meshState.receiveShadow;
        object.renderOrder = blend > 0.5 ? 1 : meshState.renderOrder;
      }
      if (
        !(object instanceof THREE.Mesh)
        && !(object instanceof THREE.Line)
        && !(object instanceof THREE.Points)
      ) return;

      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        const materialState = this.loftMaterialState.get(material) ?? {
          transparent: material.transparent,
          opacity: material.opacity,
          depthWrite: material.depthWrite
        };
        if (!this.loftMaterialState.has(material)) this.loftMaterialState.set(material, materialState);
        material.transparent = blend > 0.02 ? true : materialState.transparent;
        material.opacity = THREE.MathUtils.lerp(
          materialState.opacity,
          Math.min(materialState.opacity, 0.14),
          blend
        );
        material.depthWrite = blend > 0.02 ? false : materialState.depthWrite;
        material.needsUpdate = true;
      });
    });
  }

  private hitIsVisible(item: THREE.Intersection) {
    let object: THREE.Object3D | null = item.object;
    while (object) {
      if (!object.visible) return false;
      object = object.parent;
    }
    return true;
  }

  /** Terrace, porch roof, and door canopy are not part of the house shell. */
  private skipsNotes(object: THREE.Object3D) {
    let current: THREE.Object3D | null = object;
    while (current) {
      if (current.userData.skipNote) return true;
      current = current.parent;
    }
    return false;
  }

  private facingOf(hit: THREE.Intersection) {
    const facing = { x: 0, y: 0, z: 1 };
    if (!hit.face) return facing;
    this.notePoint.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    if (this.notePoint.dot(this.raycaster.ray.direction) > 0) this.notePoint.negate();
    facing.x = this.notePoint.x;
    facing.y = this.notePoint.y;
    facing.z = this.notePoint.z;
    return facing;
  }

  private pointFromHit(hit: THREE.Intersection, snapFacing: boolean) {
    const point = hit.point.clone();
    const isGround = hit.object === this.groundMesh || Boolean(hit.object.userData?.isGround);
    if (isGround) {
      point.y = 0;
    }
    const raw = isGround ? { x: 0, y: 1, z: 0 } : this.facingOf(hit);
    const facing = snapFacing ? stickFacing(raw) : raw;
    return {
      x: Math.round(point.x * 1000) / 1000,
      y: Math.round(point.y * 1000) / 1000,
      z: Math.round(point.z * 1000) / 1000,
      nx: Math.round(facing.x * 1000) / 1000,
      ny: Math.round(facing.y * 1000) / 1000,
      nz: Math.round(facing.z * 1000) / 1000
    };
  }

  public removeUtilityCore(): boolean {
    const existing = this.interiorGroup.children.filter(c => c.userData.type === 'utility_core');
    if (existing.length === 0) return false;
    existing.forEach((core) => this.interiorGroup.remove(core));
    this.onUtilityCoreChange?.(false);
    this.requestRender();
    return true;
  }

  private loftLocked(): boolean {
    return loftIsLockedInInterior(this.currentConfig.viewMode, this.currentConfig.loftView);
  }

  private groundLocked(): boolean {
    return groundIsLockedInLoft(this.currentConfig.viewMode, this.currentConfig.loftView);
  }

  private isLoftObject(object: THREE.Object3D): boolean {
    let current: THREE.Object3D | null = object;
    while (current) {
      if (current === this.loftGroup) return true;
      if (current.userData?.type === 'room_zone' && isLoftRoom(current.position.y)) return true;
      current = current.parent;
    }
    return false;
  }

  /** The house surface under a screen point, or nothing when the point is on the empty canvas. */
  public housePointAt(clientX: number, clientY: number) {
    if (!this.rayFromScreen(clientX, clientY)) return null;
    const targets: THREE.Object3D[] = [this.houseGroup];
    if (this.concreteGroup) targets.push(this.concreteGroup);
    if (this.groundMesh) targets.push(this.groundMesh);
    const lockLoft = this.loftLocked();
    const lockGround = this.groundLocked();
    const hit = this.raycaster.intersectObjects(targets, true).find((item) => {
      if (!this.hitIsVisible(item)) return false;
      if (lockLoft && this.isLoftObject(item.object)) return false;
      if (lockGround && !this.isLoftObject(item.object)) return false;
      return true;
    });
    if (!hit) return null;
    return this.pointFromHit(hit, false);
  }

  /**
   * Where a post-it may stick. Porch decks, posts, and canopies are skipped
   * so the sheet lands on the wall or roof behind them.
   */
  public notePointAt(clientX: number, clientY: number) {
    if (!this.rayFromScreen(clientX, clientY)) return null;
    const hit = this.raycaster.intersectObjects([this.houseGroup], true).find((item) => {
      return this.hitIsVisible(item) && !this.skipsNotes(item.object);
    });
    if (!hit) return null;
    return {
      ...this.pointFromHit(hit, true),
      scope: this.outsideShell() ? 'outside' as const : 'inside' as const
    };
  }

  private anchorFor(id: string) {
    const shell = this.timberShell();
    const w = shell.widthM;
    const d = shell.depthM;
    const h = this.wallTopM();
    const mid = Math.max((h - 0.25) * 0.45, 0.8);
    if (id === 'roof') return this.notePoint.set(shell.x, (this.currentConfig.heightMm / 1000) + 0.1, shell.z);
    if (id === 'floor') return this.notePoint.set(shell.x, 0.4, shell.z);
    if (id === 'loft') {
      if (!this.currentConfig.hasLoft) return null;
      return this.notePoint.set(shell.x, h * 0.72, shell.z);
    }
    if (id === 'wall-front') return this.notePoint.set(shell.x, mid, shell.z + d / 2);
    if (id === 'wall-back') return this.notePoint.set(shell.x, mid, shell.z - d / 2);
    if (id === 'wall-left') return this.notePoint.set(shell.x - w / 2, mid, shell.z);
    if (id === 'wall-right') return this.notePoint.set(shell.x + w / 2, mid, shell.z);
    if (id.startsWith('slot:')) {
      const mesh = this.interactivePanels.find((item) => item.userData.slotId === id.slice(5));
      if (!mesh) return null;
      this.noteBox.setFromObject(mesh);
      if (this.noteBox.isEmpty()) return null;
      return this.noteBox.getCenter(this.notePoint);
    }
    return null;
  }

  private publishNoteAnchors() {
    if (!this.onNoteAnchors) return;
    const anchors: Record<string, { x: number; y: number; visible: boolean }> = {};
    for (const id of this.noteTargets) {
      const point = this.anchorFor(id);
      const occlude = id.startsWith('wall-') || id.startsWith('slot:');
      anchors[id] = point
        ? this.projectAnchor(point, occlude)
        : { x: 0, y: 0, visible: false };
    }
    for (const pin of this.notePins) {
      anchors[pin.id] = this.projectAnchor(this.notePoint.set(pin.x, pin.y, pin.z), true);
    }
    this.onNoteAnchors(anchors);
  }

  /** Lay each stuck note flat on its panel and match the WebGL camera. */
  private publishNotePlanes() {
    if (!this.onNotePlanes) return;
    if (!this.notePins.length) {
      this.onNotePlanes('', {});
      return;
    }
    this.camera.updateMatrixWorld();
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const fov = this.camera.projectionMatrix.elements[5] * (height / 2);
    const camera = noteCameraTransform(this.camera.matrixWorldInverse.elements, fov, width, height);
    const house = {
      widthM: this.currentConfig.widthMm / 1000,
      depthM: this.currentConfig.depthMm / 1000,
      heightM: this.wallTopM()
    };
    const planes: Record<string, { transform: string; visible: boolean }> = {};
    for (const pin of this.notePins) {
      const stored = pin.nx !== undefined && pin.ny !== undefined && pin.nz !== undefined
        ? { x: pin.nx, y: pin.ny, z: pin.nz }
        : inferNoteNormal(pin, house);
      const axes = noteAxes(stored);
      this.noteBasis.makeBasis(
        this.notePoint.set(axes.right.x, axes.right.y, axes.right.z),
        new THREE.Vector3(axes.up.x, axes.up.y, axes.up.z),
        new THREE.Vector3(axes.face.x, axes.face.y, axes.face.z)
      );
      this.notePose.position.set(pin.x, pin.y, pin.z).addScaledVector(
        new THREE.Vector3(axes.face.x, axes.face.y, axes.face.z),
        0.012
      );
      this.notePose.quaternion.setFromRotationMatrix(this.noteBasis);
      this.notePose.scale.setScalar(NOTE_SURFACE_SCALE);
      this.notePose.rotateZ(noteTiltRadians(pin.id));
      this.notePose.updateMatrixWorld(true);
      const towardCamera = this.camera.position.clone().sub(this.notePose.position);
      const facing = towardCamera.dot(new THREE.Vector3(axes.face.x, axes.face.y, axes.face.z)) > 0.15;
      const projected = this.notePose.position.clone().project(this.camera);
      planes[pin.id] = {
        transform: noteSheetTransform(this.notePose.matrixWorld.elements),
        visible: facing && projected.z < 1 && !this.noteBlocked(this.notePose.position)
      };
    }
    this.onNotePlanes(camera, planes);
  }

  /** A porch post is too thin to hide a whole sheet. The deck and roof still do. */
  private noteOccluder(object: THREE.Object3D) {
    let porch = false;
    let current: THREE.Object3D | null = object;
    while (current) {
      if (current.userData.skipNote) porch = true;
      current = current.parent;
    }
    if (!porch) return true;
    const { geometry } = object as THREE.Mesh;
    if (!geometry) return true;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box) return true;
    const size = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z];
    const thin = size.filter((item) => item < 0.2).length >= 2;
    return !thin;
  }

  private noteBlocked(point: THREE.Vector3) {
    const direction = point.clone().sub(this.camera.position);
    const distance = direction.length();
    if (distance < 0.2) return false;
    direction.normalize();
    this.labelRaycaster.set(this.camera.position, direction);
    this.labelRaycaster.far = Math.max(distance - 0.15, 0.01);
    return this.labelRaycaster.intersectObjects([this.wallsGroup, this.roofGroup], true)
      .some((hit) => this.noteOccluder(hit.object));
  }

  /** Move the green outline without rebuilding the house or moving the camera. */
  public setSelectedSlot(slotId: string | null) {
    this.currentConfig.selectedSlotId = slotId;
    if (!slotId || !this.outsideShell()) {
      this.updateHighlightBox(null);
      return;
    }
    const mesh = this.interactivePanels.find((item) => item.userData.slotId === slotId);
    this.updateHighlightBox(mesh ? this.boundsOf(mesh) : null);
  }

  public setSelectedFurniture(id: string | null) {
    const next = id && this.walkthroughFurniture.children.some((item) => item.userData.furnitureId === id) ? id : null;
    if (this.selectedFurnitureId === next) return;
    this.selectedFurnitureId = next;
    this.lastFurnitureScreenPos = null;
    this.onFurnitureScreenPositionUpdate?.(null);
    this.onFurnitureSelect?.(next);
    this.requestRender();
  }

  private currentFurnitureInventory(): FurnitureInventoryItem[] {
    return this.walkthroughFurniture.children.flatMap((model) => {
      const id = model.userData.furnitureId;
      const labelKey = model.userData.furnitureLabelKey;
      if (typeof id !== 'string' || typeof labelKey !== 'string') return [];
      return [{
        id,
        labelKey,
        category: model.userData.furnitureCategory === 'bathroom' ? 'bathroom' : 'home',
        x: model.position.x,
        z: model.position.z,
        yaw: model.rotation.y
      }];
    });
  }

  public publishFurnitureInventory() {
    this.onFurnitureInventoryChange?.(this.currentFurnitureInventory());
  }

  private publishSelectedFurnitureLabel() {
    const id = this.selectedFurnitureId;
    const model = id && this.walkthroughFurniture.children.find((item) => item.userData.furnitureId === id);
    if (!id || !model || !this.walkthroughFurniture.visible) {
      if (this.lastFurnitureScreenPos) {
        this.lastFurnitureScreenPos = null;
        this.onFurnitureScreenPositionUpdate?.(null);
      }
      return;
    }

    this.furnitureSelectionBounds.setFromObject(model);
    if (this.furnitureSelectionBounds.isEmpty()) return;
    this.furnitureSelectionBounds.getCenter(this.furnitureSelectionAnchor);
    this.furnitureSelectionAnchor.y = this.furnitureSelectionBounds.max.y + 0.12;
    const projected = this.furnitureSelectionAnchor.project(this.camera);
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const x = ((projected.x + 1) * width) / 2;
    const y = ((-projected.y + 1) * height) / 2;
    const visible = !this.outsideShell()
      && !this.walkthrough?.active
      && canSelectInteriorRoom(model.position.y, this.currentConfig.viewMode, this.currentConfig.loftView)
      && projected.z > -1 && projected.z < 1
      && x >= 0 && x <= width && y >= 0 && y <= height;
    const last = this.lastFurnitureScreenPos;
    if (last && last.id === id && last.visible === visible
      && Math.abs(last.x - x) < 0.5 && Math.abs(last.y - y) < 0.5) return;
    const position = { id, x, y, visible };
    this.lastFurnitureScreenPos = position;
    this.onFurnitureScreenPositionUpdate?.(position);
  }

  public setSelectedGardenItem(id: string | null) {
    const next = id && this.currentConfig.gardenItems?.some((item) => item.id === id) ? id : null;
    if (this.selectedGardenItemId === next) return;
    this.selectedGardenItemId = next;
    this.lastGardenScreenPos = null;
    this.onGardenItemScreenPositionUpdate?.(null);
    this.requestRender();
  }

  private publishSelectedGardenItemLabel() {
    const id = this.selectedGardenItemId;
    const model = id && this.gardenGroup.children.find((item) => item.userData.gardenItemId === id);
    if (!id || !model) {
      if (this.lastGardenScreenPos) {
        this.lastGardenScreenPos = null;
        this.onGardenItemScreenPositionUpdate?.(null);
      }
      return;
    }
    this.gardenSelectionBounds.setFromObject(model);
    if (this.gardenSelectionBounds.isEmpty()) return;
    this.gardenSelectionBounds.getCenter(this.gardenSelectionAnchor);
    this.gardenSelectionAnchor.y = this.gardenSelectionBounds.max.y + 0.12;
    const blocked = this.noteBlocked(this.gardenSelectionAnchor);
    const projected = this.gardenSelectionAnchor.project(this.camera);
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const x = ((projected.x + 1) * width) / 2;
    const y = ((-projected.y + 1) * height) / 2;
    const visible = this.outsideShell() && !this.walkthrough?.active && !blocked
      && projected.z > -1 && projected.z < 1
      && x >= 0 && x <= width && y >= 0 && y <= height;
    const last = this.lastGardenScreenPos;
    if (last && last.id === id && last.visible === visible
      && Math.abs(last.x - x) < 0.5 && Math.abs(last.y - y) < 0.5) return;
    const position = { id, x, y, visible };
    this.lastGardenScreenPos = position;
    this.onGardenItemScreenPositionUpdate?.(position);
  }

  public setViewMode(mode: 'utsida' | 'insida' | 'blueprint') {
    this.currentConfig.viewMode = mode;
    this.applyViewMode();
  }

  private syncFramingWalkthrough() {
    this.updateFramingHoverBox(null);
    this.onFramingItemHover?.(null);
    const isWalkthrough = Boolean(this.currentConfig.framingWalkthrough);
    const step = Math.max(1, Math.min(7, this.currentConfig.framingStep ?? 1));

    const loftGhost = this.loftCutaway();
    const processGroup = (group: THREE.Group) => {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.userData && typeof obj.userData.framingStep === 'number') {
          const meshStep = obj.userData.framingStep;
          let ownMat = (obj.userData.ownMaterial as THREE.Material | undefined) ?? this.builtFramingMat;
          // Loft mode: keep roof beams see-through even if ownMaterial was never stamped.
          if (loftGhost && group === this.trussesGroup && meshStep === 6) {
            if (!(ownMat instanceof THREE.MeshBasicMaterial) || !ownMat.transparent) {
              ownMat = this.ghostBeamMaterial();
              obj.userData.ownMaterial = ownMat;
            }
          }
          if (!isWalkthrough) {
            obj.visible = true;
            obj.material = ownMat;
          } else if (meshStep > step) {
            obj.visible = false;
          } else {
            obj.visible = true;
            if (step === 7) {
              obj.material = ownMat;
            } else if (meshStep === step) {
              obj.material = this.activeFramingMat;
            } else {
              obj.material = ownMat;
            }
          }
        }
      });
    };

    processGroup(this.framingGroup);
    processGroup(this.trussesGroup);
  }

  private applyViewMode() {
    this.framingPickCandidates = null;
    this.requestRender();
    if (this.contactShadow) this.contactShadow.visible = true;

    if (this.currentConfig.framingWalkthrough) {
      this.dimensionsGroup.visible = false;
      this.interiorGroup.visible = false;
      this.loftGroup.visible = false;
      this.walkthroughFurniture.visible = false;
      if (this.gridHelper) this.gridHelper.visible = false;
      if (this.currentConfig.walkthroughMode === 'layers') {
        this.applyAssemblyLayersView();
      } else {
        this.assemblyLayersGroup.visible = false;
        this.wallsGroup.visible = false;
        this.roofGroup.visible = false;
        this.innerWallsGroup.visible = false;
        this.framingGroup.visible = true;
        this.trussesGroup.visible = true;
        this.syncFramingWalkthrough();
      }
      return;
    }

    this.assemblyLayersGroup.visible = false;
    this.roofGroup.position.y = 0;
    this.wallsGroup.visible = true;
    this.syncFramingWalkthrough();

    const showInner = this.currentConfig.showInnerWalls ?? true;
    if (this.ceilingDrywallGroup) {
      this.ceilingDrywallGroup.visible = !this.interiorCut() && !this.loftCutaway();
    }
    if (this.currentConfig.viewMode === 'blueprint') {
      this.roofGroup.visible = false;
      this.trussesGroup.visible = false;
      this.framingGroup.visible = false;
      this.innerWallsGroup.visible = false;
      this.loftGroup.visible = this.currentConfig.hasLoft;
      this.walkthroughFurniture.visible = false;
      this.dimensionsGroup.visible = false;
      this.frameCamera(0, 14, 0, 0, 0, 0);

      if (!this.gridHelper) {
        this.gridHelper = new THREE.GridHelper(20, 40, 0x94a3b8, 0xe2e8f0);
        this.gridHelper.position.y = 0.01; // Slightly above floor
        this.scene.add(this.gridHelper);
      }
      this.gridHelper.visible = true;
    } else if (this.loftCutaway()) {
      this.roofGroup.visible = false;
      this.trussesGroup.visible = true;
      this.framingGroup.visible = !showInner;
      this.innerWallsGroup.visible = showInner;
      this.loftGroup.visible = true;
      this.dimensionsGroup.visible = false;
      this.frameCamera(3.4, 10.2, 6.4, 0, 1.55, -0.2);
      if (this.gridHelper) this.gridHelper.visible = false;
    } else if (this.currentConfig.viewMode === 'insida') {
      this.roofGroup.visible = false;
      this.trussesGroup.visible = false;
      this.framingGroup.visible = !showInner;
      this.innerWallsGroup.visible = showInner;
      this.loftGroup.visible = true;
      this.dimensionsGroup.visible = false;

      if (this.currentConfig.interiorView) this.frameInterior();
      else this.frameCamera(0, 7.5, 4.0, 0, 1.2, 0);
      if (this.gridHelper) this.gridHelper.visible = false;
    } else {
      this.roofGroup.visible = true;
      this.trussesGroup.visible = false;
      this.framingGroup.visible = false;
      this.innerWallsGroup.visible = showInner;
      this.loftGroup.visible = true;
      this.dimensionsGroup.visible = this.currentConfig.showDimensions;

      if (this.currentConfig.roofView) this.frameCamera(0, 10, 8, 0, 2.5, 0);
      else this.frameOutsideStart();

      if (this.gridHelper) this.gridHelper.visible = false;
    }
    // Keep rooms and staged furniture visible in Outside, Inside, and Loft modes so windows look lived-in.
    this.interiorGroup.visible = true;
    if (this.currentConfig.viewMode !== 'blueprint') {
      if (this.currentConfig.stageWalkthroughHome) {
        if (this.walkthroughFurniture.children.length === 0) {
          this.stageWalkthroughFurniture();
        }
        this.walkthroughFurniture.visible = true;
      } else {
        this.walkthroughFurniture.visible = false;
      }
    }
    this.syncOutsideAdditions();
    this.syncLoftPresentation(this.ghostInstant);
    this.syncLoftStuds();
    if (this.outsideShell()) {
      this.finishRoomDrag(false);
      this.clearRoomPreview();
      const slotId = this.currentConfig.selectedSlotId;
      if (slotId) {
        const mesh = this.interactivePanels.find((item) => item.userData.slotId === slotId);
        this.updateHighlightBox(mesh ? this.boundsOf(mesh) : null);
      }
    } else {
      this.updateHoverBox(null);
      this.updateHighlightBox(null);
      this.onPanelHover?.(null, 0, 0);
    }
  }

  /** The first outside view. A phone needs the whole house above the bottom sheet. */
  private frameOutsideStart() {
    const narrow = this.container.clientWidth < 1180;
    if (narrow) this.frameCamera(0, 6.5, 26, 0, 0.4, 0);
    else this.frameCamera(0, 3.2, 13.5, 0, 2.2, 0);
  }

  /** Ease the camera onto a framed pose. The first frame, and reduced motion, land at once. */
  private frameCamera(x: number, y: number, z: number, tx: number, ty: number, tz: number) {
    const inside = this.currentConfig.viewMode === 'insida';
    this.flyCamera(
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(tx, ty, tz),
      inside ? 0.4 : 3.5,
      inside ? 0.05 : 0.1
    );
  }

  private flyCamera(position: THREE.Vector3, target: THREE.Vector3, minDistance: number, near: number) {
    const restoreMin = this.controls.minDistance;
    const restoreNear = this.camera.near;
    const travel = this.camera.position.distanceTo(position) + this.controls.target.distanceTo(target);
    if (!this.cameraReady || motionReduced() || travel < 0.05) {
      this.cameraFlight = null;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.minDistance = minDistance;
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      return;
    }
    this.controls.minDistance = Math.min(restoreMin, minDistance);
    this.camera.near = Math.min(restoreNear, near);
    this.camera.updateProjectionMatrix();
    const distance = this.camera.position.distanceTo(position);
    this.cameraFlight = {
      fromPos: this.camera.position.clone(),
      toPos: position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      started: performance.now(),
      duration: Math.round(Math.min(1040, Math.max(520, 480 + distance * 48))),
      minDistance,
      near,
      restoreMin,
      restoreNear
    };
  }

  private onControlStart = () => {
    if (this.cameraFlight) {
      this.controls.minDistance = this.cameraFlight.minDistance;
      this.camera.near = this.cameraFlight.near;
      this.camera.updateProjectionMatrix();
      this.cameraFlight = null;
    }
    if (this.walkthrough?.active && !this.walkthrough.completed && !this.walkthrough.paused) {
      this.walkthrough.paused = true;
      this.walkthrough.basePos.copy(this.camera.position);
      this.walkthrough.baseTarget.copy(this.controls.target);
      if (this.walkthrough.enteredInterior) {
        this.enableFirstPersonLook();
      }
      this.emitWalkthroughState();
    }
    if (this.walkFlight) {
      this.walkFlight = null;
    }
    this.followFrame = false;
  };

  private stepCameraFlight() {
    if (!this.cameraFlight) return;
    const running = stepCameraFlight(this.cameraFlight, this.camera, this.controls);
    if (!running) this.cameraFlight = null;
  }

  private stepGhost() {
    const flight = this.ghostFlight;
    if (!flight) return;
    const t = Math.min(1, (performance.now() - flight.started) / flight.duration);
    this.ghostShown = flight.from + (flight.to - flight.from) * easeInOutCubic(t);
    this.paintGhost();
    if (t >= 1) {
      this.ghostShown = flight.to;
      this.ghostFlight = null;
    }
  }

  /** Grow or shrink the shell from the size it just had, instead of popping. */
  private easeShell(visual: THREE.Vector3, prevW: number, prevD: number, prevH: number) {
    const w = this.currentConfig.widthMm || 1;
    const d = this.currentConfig.depthMm || 1;
    const h = this.currentConfig.heightMm || 1;
    const from = new THREE.Vector3(
      visual.x * prevW / w,
      visual.y * prevH / h,
      visual.z * prevD / d
    );
    const settled = Math.abs(from.x - 1) < 0.004
      && Math.abs(from.y - 1) < 0.004
      && Math.abs(from.z - 1) < 0.004;
    if (settled || motionReduced()) {
      this.shellFlight = null;
      this.applyShellScale(1, 1, 1);
      return;
    }
    this.applyShellScale(from.x, from.y, from.z);
    this.shellFlight = { from, started: performance.now(), duration: 720 };
  }

  private applyShellScale(x: number, y: number, z: number) {
    this.shellNow.set(x, y, z);
    this.houseGroup.scale.copy(this.shellNow);
    this.dimensionsGroup.scale.copy(this.shellNow);
    if (this.contactShadow) this.contactShadow.scale.set(x, z, 1);
  }

  private stepShell() {
    const flight = this.shellFlight;
    if (!flight) return;
    const t = Math.min(1, (performance.now() - flight.started) / flight.duration);
    const eased = easeInOutCubic(t);
    this.shellNow.copy(flight.from).lerp(new THREE.Vector3(1, 1, 1), eased);
    this.applyShellScale(this.shellNow.x, this.shellNow.y, this.shellNow.z);
    if (t < 1) return;
    this.applyShellScale(1, 1, 1);
    this.shellFlight = null;
  }

  /** Top view of the interior floor plan, used when Interior is open. */
  private frameInterior() {
    const span = Math.max(this.currentConfig.widthMm || 5000, this.currentConfig.depthMm || 4000) / 1000;
    const height = Math.max(span * 1.6, 14);
    this.frameCamera(0, height, 0.001, 0, 0, 0);
  }

  public reframeInterior() {
    this.followFrame = true;
    this.frameInterior();
  }

  /** Switch left-drag between Arrow (orbit/rotate around axis) and Hand (free pan/drag stage). */
  private applyCameraNavMode() {
    if (this.walkthrough?.active) return;
    const isPan = this.currentConfig.cameraNavMode === 'pan';
    this.handClickDown = null;
    this.panelClickDown = null;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = isPan;
    this.controls.mouseButtons.LEFT = isPan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    this.controls.mouseButtons.RIGHT = isPan ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    this.controls.touches.ONE = isPan ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    if (!this.measuring) {
      const cursor = isPan ? 'grab' : 'default';
      this.container.style.cursor = cursor;
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = cursor;
      }
    }
  }

  /** Center the point under a hand click while keeping the camera angle and zoom. */
  private centerViewOnHandClick(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.mouse.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const surface = this.raycaster.intersectObjects([this.houseGroup, this.gardenGroup], true)[0];
    const ground = new THREE.Vector3();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const groundPoint = this.raycaster.ray.intersectPlane(groundPlane, ground);
    const point = surface && (!groundPoint || surface.distance < this.camera.position.distanceTo(groundPoint))
      ? surface.point : groundPoint;
    if (!point) return;
    const offset = point.clone().sub(this.controls.target);
    if (offset.length() < 0.08) return;
    this.followFrame = false;
    this.flyCamera(this.camera.position.clone().add(offset), point, this.controls.minDistance, this.camera.near);
  }

  /** Smoothly frame a bird's-eye top-down overview centered on the entire garden plot. */
  public frameGardenTopDown() {
    const shell = this.timberShell();
    const clamped = clampHouseInPlot(this.currentConfig.gardenPlot, shell.widthM, shell.depthM);
    const centerX = shell.x - clamped.houseX;
    const centerZ = shell.z - clamped.houseZ;
    const span = Math.max(clamped.widthM, clamped.depthM, shell.widthM + 4, shell.depthM + 4);
    const height = Math.max(16, span * 1.42);
    this.followFrame = false;
    this.controls.maxDistance = Math.max(45, height * 1.8);
    this.flyCamera(
      new THREE.Vector3(centerX, height, centerZ + 0.05),
      new THREE.Vector3(centerX, 0, centerZ),
      3.5,
      0.1
    );
  }

  /** Return the camera to the marked outside view, or the starting frame of this view. */
  public resetView() {
    if (this.currentConfig.framingWalkthrough) {
      this.frameFramingStep(this.currentConfig.framingStep ?? 1);
      return;
    }
    this.followFrame = true;
    const marked = this.defaultView;
    const outside = this.currentConfig.viewMode === 'utsida'
      && !this.currentConfig.roofView
      && !this.loftCutaway();
    if (marked && outside) {
      this.flyCamera(
        new THREE.Vector3(marked.x, marked.y, marked.z),
        new THREE.Vector3(marked.tx, marked.ty, marked.tz),
        3.5,
        0.1
      );
      return;
    }
    this.applyViewMode();
  }

  public zoomIn() {
    this.nudgeZoom(1.5);
  }

  public zoomOut() {
    this.nudgeZoom(-1.5);
  }

  /**
   * Shift (pan) the house position vertically or horizontally in the 3D view
   * without rotating the camera. Positive dx shifts the house right on screen;
   * positive dy shifts the house up on screen.
   */
  public panView(dx: number, dy: number) {
    if (!dx && !dy) return;
    this.followFrame = false;
    if (this.cameraFlight) {
      this.controls.minDistance = this.cameraFlight.minDistance;
      this.camera.near = this.cameraFlight.near;
      this.camera.updateProjectionMatrix();
      this.cameraFlight = null;
    }
    this.camera.updateMatrixWorld();
    const dist = this.camera.position.distanceTo(this.controls.target);
    const step = Math.max(0.2, dist * 0.055);
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    // Moving the camera opposite to (dx, dy) shifts the house in the (dx, dy) screen direction.
    const offset = new THREE.Vector3()
      .addScaledVector(right, -dx * step)
      .addScaledVector(up, -dy * step);
    this.flyCamera(
      this.camera.position.clone().add(offset),
      this.controls.target.clone().add(offset),
      this.controls.minDistance,
      this.camera.near
    );
    this.requestRender();
  }

  /**
   * Center the house inside the currently unobstructed 3D viewport (accounting for
   * the live desktop dashboard width / mobile bottom sheet and top header) while
   * keeping the current camera viewing angle and zoom distance.
   */
  public centerInViewport() {
    this.followFrame = false;
    if (this.cameraFlight) {
      this.controls.minDistance = this.cameraFlight.minDistance;
      this.camera.near = this.cameraFlight.near;
      this.camera.updateProjectionMatrix();
      this.cameraFlight = null;
    }

    const box = new THREE.Box3().setFromObject(this.houseGroup);
    const shell = this.timberShell();
    const houseCenter = !box.isEmpty()
      ? box.getCenter(new THREE.Vector3())
      : new THREE.Vector3(shell.x, (this.currentConfig.heightMm / 1000) * 0.45, shell.z);

    const camOffset = this.camera.position.clone().sub(this.controls.target);
    const distance = Math.max(0.5, camOffset.length());

    const canvasRect = this.container.getBoundingClientRect();
    const panelEl = typeof document !== 'undefined' ? document.getElementById('config-panel') : null;
    const headerEl = typeof document !== 'undefined' ? document.querySelector('header') : null;

    const { ndcX, ndcY } = computeUnobstructedViewportCenter({
      canvas: canvasRect,
      panel: panelEl ? panelEl.getBoundingClientRect() : null,
      header: headerEl ? headerEl.getBoundingClientRect() : null
    });

    const { rightShift, upShift } = computeViewportPanScalars({
      ndcX,
      ndcY,
      distance,
      fovDeg: this.camera.fov,
      aspect: this.camera.aspect
    });

    this.camera.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    const panOffset = new THREE.Vector3()
      .addScaledVector(right, rightShift)
      .addScaledVector(up, upShift);

    const nextTarget = houseCenter.clone().add(panOffset);
    const nextPosition = nextTarget.clone().add(camOffset);

    this.flyCamera(nextPosition, nextTarget, this.controls.minDistance, this.camera.near);
    this.requestRender();
  }

  private applyDoorOpen(slotId: string, openAmount: number) {
    const rig = this.doorRigs.get(slotId);
    if (!rig) return;
    const t = Math.min(1, Math.max(0, openAmount));
    const value = rig.closedValue + (rig.openValue - rig.closedValue) * t;
    if (rig.kind === 'hinged') {
      rig.pivot.rotation.y = value;
    } else {
      rig.pivot.position.x = value;
    }
  }

  private emitWalkthroughState() {
    if (!this.onWalkthroughState) return;
    const wt = this.walkthrough;
    if (!wt || !wt.active) {
      this.onWalkthroughState({
        active: false,
        paused: false,
        completed: false,
        enteredInterior: false,
        stageIndex: 0,
        stageCount: 0,
        stageId: '',
        labelKey: '',
        progress: 0,
        settings: { ...this.walkthroughSettings }
      });
      return;
    }
    const stage = wt.stages[Math.min(wt.stageIndex, wt.stages.length - 1)];
    const stageFraction = wt.completed
      ? 1
      : Math.min(1, Math.max(0, wt.stageElapsedMs / Math.max(1, stage.durationMs)));
    const progress = wt.stages.length > 0
      ? Math.min(1, (wt.stageIndex + stageFraction) / wt.stages.length)
      : 1;
    this.onWalkthroughState({
      active: true,
      paused: wt.paused,
      completed: wt.completed,
      enteredInterior: wt.enteredInterior,
      stageIndex: wt.stageIndex,
      stageCount: wt.stages.length,
      stageId: stage?.id ?? '',
      labelKey: stage?.labelKey ?? '',
      roomType: stage?.roomType,
      progress,
      settings: { ...this.walkthroughSettings }
    });
  }

  public setWalkthroughSettings(patch: Partial<WalkthroughSettings>) {
    this.walkthroughSettings = clampWalkthroughSettings(patch, this.walkthroughSettings);
    const wt = this.walkthrough;
    if (wt && wt.active) {
      const targetFov = effectiveWalkthroughFov(this.walkthroughSettings, wt.enteredInterior, wt.savedFov);
      if (wt.enteredInterior || wt.completed || wt.paused) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
      if ((wt.paused || wt.completed) && wt.enteredInterior) {
        const modPos = applyWalkthroughCameraModifiers(
          wt.basePos,
          wt.baseTarget,
          this.walkthroughSettings,
          true,
          wt.shellHeightM
        );
        this.camera.position.copy(modPos);
        this.controls.target.copy(wt.baseTarget);
        this.camera.lookAt(this.controls.target);
        this.controls.update();
      }
    }
    this.emitWalkthroughState();
    this.requestRender();
  }

  /**
   * Open the clicked door and fly the camera inside the house for a guided
   * walkthrough showing the ground floor, all placed rooms, and the loft.
   */
  public startDoorWalkthrough(slotId?: string): boolean {
    this.flushPendingRebuild();
    const resolvedSlotId = slotId && this.doorRigs.has(slotId)
      ? slotId
      : this.doorRigs.keys().next().value;
    if (!resolvedSlotId) return false;
    const rig = this.doorRigs.get(resolvedSlotId);
    if (!rig) return false;

    this.followFrame = false;
    this.cameraFlight = null;
    this.updateHoverBox(null);
    this.updateHighlightBox(null);

    rig.parent.updateMatrixWorld(true);
    const worldDoorPos = rig.localCenter.clone().applyMatrix4(rig.parent.matrixWorld);
    const outwardNormal = new THREE.Vector3(0, 0, 1)
      .transformDirection(rig.parent.matrixWorld)
      .setY(0);
    if (outwardNormal.lengthSq() < 1e-6) outwardNormal.set(0, 0, 1);
    outwardNormal.normalize();

    const shell = this.timberShell();
    const shellHeightM = this.currentConfig.heightMm / 1000;
    const rooms: WalkthroughRoomInfo[] = this.interiorGroup.children
      .filter((child) => child.userData?.type === 'room_zone')
      .map((child) => ({
        id: String(child.userData.roomId ?? ''),
        type: String(child.userData.roomType ?? 'room'),
        x: child.position.x,
        y: child.position.y,
        z: child.position.z,
        w: Number(child.userData.w ?? 2),
        d: Number(child.userData.d ?? 2),
        doorSide: child.userData.doorSide ?? null,
        open: child.userData.openSides,
        wallsVisible: child.userData.wallsVisible !== false
      }));

    const wallTop = this.wallTopM();
    const loftWalkY = this.currentConfig.hasLoft ? loftJoistTop(wallTop) + LOFT_FLOORBOARD : null;
    const loftBounds = this.currentConfig.hasLoft ? this.loftLimits() : null;

    const furnished = this.stageWalkthroughFurniture();
    let saunaTour: WalkthroughSaunaInfo | null = null;
    for (const entry of this.saunaDoors.values()) {
      if (entry.slotId === resolvedSlotId) continue;
      const sRig = this.doorRigs.get(entry.slotId);
      if (!sRig) continue;
      sRig.parent.updateMatrixWorld(true);
      const sDoorWorld = sRig.localCenter.clone().applyMatrix4(sRig.parent.matrixWorld);
      const sCenterX = (entry.walkZone.minX + entry.walkZone.maxX) / 2;
      const sCenterZ = (entry.walkZone.minZ + entry.walkZone.maxZ) / 2;
      const intoVec = new THREE.Vector3(sCenterX - sDoorWorld.x, 0, sCenterZ - sDoorWorld.z);
      if (intoVec.lengthSq() < 1e-4) {
        intoVec.set(0, 0, 1).transformDirection(sRig.parent.matrixWorld).setY(0);
      }
      intoVec.normalize();
      saunaTour = {
        slotId: entry.slotId,
        doorPos: { x: sDoorWorld.x, y: sDoorWorld.y, z: sDoorWorld.z },
        intoSaunaNormal: { x: intoVec.x, z: intoVec.z },
        saunaCenter: { x: sCenterX, z: sCenterZ },
        saunaFloorY: entry.floorY
      };
      break;
    }

    const stages = buildWalkthroughStages({
      doorPos: { x: worldDoorPos.x, y: worldDoorPos.y, z: worldDoorPos.z },
      outwardNormal: { x: outwardNormal.x, y: 0, z: outwardNormal.z },
      shell: {
        x: shell.x,
        z: shell.z,
        widthM: shell.widthM,
        depthM: shell.depthM,
        heightM: shellHeightM
      },
      hasLoft: Boolean(this.currentConfig.hasLoft),
      loftWalkY,
      loftBounds,
      rooms,
      sauna: saunaTour,
      stair: this.currentConfig.hasLoft ? this.getWorldStairFlight() : null
    });
    for (const [id, point] of [['living', furnished.living], ['loft-view', furnished.loftBed]] as const) {
      if (!point) continue;
      const stage = stages.find((item) => item.id === id);
      if (stage) stage.lookAt.set(shell.x + point.x, point.y + 0.49, shell.z + point.z);
    }

    const savedPos = this.walkthrough?.savedPos ?? this.camera.position.clone();
    const savedTarget = this.walkthrough?.savedTarget ?? this.controls.target.clone();
    const savedMinDistance = this.walkthrough?.savedMinDistance ?? this.controls.minDistance;
    const savedMaxDistance = this.walkthrough?.savedMaxDistance ?? this.controls.maxDistance;
    const savedMaxPolarAngle = this.walkthrough?.savedMaxPolarAngle ?? this.controls.maxPolarAngle;
    const savedMinPolarAngle = this.walkthrough?.savedMinPolarAngle ?? this.controls.minPolarAngle;
    const savedEnablePan = this.walkthrough?.savedEnablePan ?? this.controls.enablePan;
    const savedEnableZoom = this.walkthrough?.savedEnableZoom ?? this.controls.enableZoom;
    const savedNear = this.walkthrough?.savedNear ?? this.camera.near;
    const savedFov = this.walkthrough?.savedFov ?? this.camera.fov;
    const savedShowDimensions = this.walkthrough?.savedShowDimensions ?? this.dimensionsGroup.visible;

    // Close any previously opened door if switching doors
    if (this.walkthrough && this.walkthrough.slotId !== resolvedSlotId) {
      this.applyDoorOpen(this.walkthrough.slotId, 0);
    }

    this.walkFlight = null;
    this.walkClickDown = null;
    this.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    this.controls.touches.ONE = THREE.TOUCH.ROTATE;
    this.updateWalkMarker(null);
    this.dimensionsGroup.visible = false;
    this.roofGroup.visible = true;
    this.wallsGroup.visible = true;
    this.interiorGroup.visible = true;
    this.loftGroup.visible = Boolean(this.currentConfig.hasLoft);
    this.controls.minDistance = 0.05;
    this.controls.maxDistance = savedMaxDistance;
    this.controls.maxPolarAngle = Math.PI - 0.15;
    this.controls.minPolarAngle = 0.15;
    this.camera.near = 0.08;
    this.camera.fov = savedFov;
    this.camera.updateProjectionMatrix();

    const now = performance.now();
    this.walkthrough = {
      active: true,
      paused: false,
      completed: false,
      enteredInterior: false,
      slotId: resolvedSlotId,
      stages,
      stageIndex: 0,
      stageElapsedMs: 0,
      lastStepNow: now,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      fromDoorOpen: 0,
      currentDoorOpen: 0,
      basePos: this.camera.position.clone(),
      baseTarget: this.controls.target.clone(),
      shellHeightM,
      savedPos,
      savedTarget,
      savedMinDistance,
      savedMaxDistance,
      savedMaxPolarAngle,
      savedMinPolarAngle,
      savedEnablePan,
      savedEnableZoom,
      savedNear,
      savedFov,
      savedShowDimensions
    };

    this.emitWalkthroughState();
    this.requestRender();
    return true;
  }

  public toggleWalkthroughPause() {
    const wt = this.walkthrough;
    if (!wt || !wt.active || wt.completed) return;
    const now = performance.now();
    if (wt.paused) {
      this.walkFlight = null;
      this.controls.maxDistance = wt.savedMaxDistance;
      this.controls.enablePan = wt.savedEnablePan;
      wt.fromPos.copy(this.camera.position);
      wt.fromTarget.copy(this.controls.target);
      wt.fromDoorOpen = wt.currentDoorOpen;
      wt.stageElapsedMs = 0;
      wt.lastStepNow = now;
      wt.paused = false;
    } else {
      wt.paused = true;
      wt.basePos.copy(this.camera.position);
      wt.baseTarget.copy(this.controls.target);
      if (wt.enteredInterior) {
        this.enableFirstPersonLook();
      }
    }
    this.emitWalkthroughState();
    this.requestRender();
  }

  public replayWalkthrough() {
    const slotId = this.walkthrough?.slotId;
    if (!slotId) return;
    this.startDoorWalkthrough(slotId);
  }

  public exitWalkthrough() {
    const wt = this.walkthrough;
    if (!wt) return;
    this.walkFlight = null;
    this.walkClickDown = null;
    this.updateWalkMarker(null);
    this.applyDoorOpen(wt.slotId, 0);
    this.dimensionsGroup.visible = wt.savedShowDimensions;

    const shell = this.timberShell();
    const targetPos = wt.savedPos.clone();
    const targetLook = wt.savedTarget.clone();
    const isInsideShell =
      Math.abs(targetPos.x - shell.x) < shell.widthM / 2 + 1.0
      && Math.abs(targetPos.z - shell.z) < shell.depthM / 2 + 1.0;

    const restoreMin = Math.max(3.5, wt.savedMinDistance);
    const restoreMax = Math.max(35, wt.savedMaxDistance);
    const restoreNear = wt.savedNear;
    this.controls.minDistance = restoreMin;
    this.controls.maxDistance = restoreMax;
    this.controls.maxPolarAngle = wt.savedMaxPolarAngle;
    this.controls.minPolarAngle = wt.savedMinPolarAngle;
    this.controls.enablePan = wt.savedEnablePan;
    this.controls.enableZoom = wt.savedEnableZoom;
    this.camera.fov = wt.savedFov;
    this.camera.near = restoreNear;
    this.camera.updateProjectionMatrix();
    this.interiorDimensionsGroup.visible = false;
    this.publishInteriorDimensions();
    this.placeSun();
    this.walkthrough = null;
    this.applyCameraNavMode();
    this.walkthroughFurniture.visible = Boolean(this.currentConfig.stageWalkthroughHome);
    this.navKeys.clear();
    for (const entry of this.saunaDoors.values()) {
      entry.openAmount = 0;
      entry.targetOpen = 0;
      this.applyDoorOpen(entry.slotId, 0);
      if (entry.saunaDoorGroup) entry.saunaDoorGroup.visible = true;
    }
    for (const terrace of this.terraceWalks) {
      terrace.yardDoorOpen = 0;
      terrace.yardDoorTarget = 0;
      terrace.lastDoorStepNow = 0;
      if (terrace.yardDoor) terrace.yardDoor.rotation.y = 0;
      for (const door of terrace.houseDoors) {
        door.open = 0;
        door.target = 0;
        this.applyDoorOpen(door.slotId, 0);
      }
    }
    this.emitWalkthroughState();

    if (isInsideShell) {
      this.followFrame = true;
      this.frameOutsideStart();
    } else {
      this.camera.position.copy(targetPos);
      this.controls.target.copy(targetLook);
      this.controls.update();
    }
    this.requestRender();
  }

  /** Detect whether the user is pointing at an exterior door mesh from inside walkthrough mode. */
  private doorSlotAt(clientX: number, clientY: number): string | null {
    if (!this.rayFromScreen(clientX, clientY)) return null;
    const hits = this.raycaster.intersectObjects(this.interactivePanels, false);
    for (const hit of hits) {
      if (!this.hitIsVisible(hit)) continue;
      const slotId = hit.object.userData?.slotId;
      if (typeof slotId !== 'string') continue;
      const slot = this.currentConfig.wallSlots[slotId];
      if (slot?.type === 'door') return slotId;
    }
    return null;
  }

  private saunaYardDoorAt(clientX: number, clientY: number) {
    if (!this.rayFromScreen(clientX, clientY)) return null;
    for (const entry of this.terraceWalks) {
      if (!entry.yardDoor || entry.yardDoorMeshes.length === 0) continue;
      const hits = this.raycaster.intersectObjects(entry.yardDoorMeshes, false);
      if (hits.some((hit) => this.hitIsVisible(hit))) return entry;
    }
    return null;
  }

  private terraceWalkIsOpen(entry: (typeof this.terraceWalks)[number]) {
    return entry.yardDoorOpen > 0.45 || entry.houseDoors.some((door) => door.open > 0.45);
  }

  private terraceWalkIsAccessible(entry: (typeof this.terraceWalks)[number]) {
    const zone = entry.deckZone;
    return this.terraceWalkIsOpen(entry)
      || (this.camera.position.x >= zone.minX && this.camera.position.x <= zone.maxX
        && this.camera.position.z >= zone.minZ && this.camera.position.z <= zone.maxZ);
  }

  /** Configure OrbitControls as an in-place 360° head-look pivot at the person's eye position. */
  private enableFirstPersonLook() {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
    forward.normalize();
    this.controls.target.copy(this.camera.position).addScaledVector(forward, FIRST_PERSON_PIVOT_M);
    this.controls.minDistance = 0.05;
    this.controls.maxDistance = 0.15;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = Math.PI - 0.35;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.update();
    if (this.walkthrough) {
      this.walkthrough.basePos.copy(this.camera.position);
      this.walkthrough.baseTarget.copy(this.controls.target);
    }
  }

  /**
   * Raycast walkable interior floors (ground slab and loft deck) inside the house shell.
   * When pointing from below at the loft stairs, railing, front edge, or loft underside,
   * snaps the walk destination up onto the loft deck so the user can point-and-click up to the loft.
   */
  private walkablePointAt(clientX: number, clientY: number): {
    x: number;
    y: number;
    z: number;
    markerY?: number;
    inSauna?: boolean;
    inTerrace?: boolean;
  } | null {
    if (!this.rayFromScreen(clientX, clientY)) return null;
    const targets: THREE.Object3D[] = [this.foundationGroup];
    if (this.loftGroup.visible) targets.push(this.loftGroup);
    if (this.interiorGroup.visible) targets.push(this.interiorGroup);
    const openSaunas = Array.from(this.saunaDoors.values()).filter(
      (entry) => entry.saunaFloorGroup && (entry.openAmount > 0.45
        || (this.camera.position.x >= entry.walkZone.minX && this.camera.position.x <= entry.walkZone.maxX
          && this.camera.position.z >= entry.walkZone.minZ && this.camera.position.z <= entry.walkZone.maxZ)
        || this.terraceWalks.some((terrace) => terrace.saunaSlotId === entry.slotId && terrace.yardDoorOpen > 0.45))
    );
    for (const entry of openSaunas) {
      if (entry.saunaFloorGroup) targets.push(entry.saunaFloorGroup);
    }
    const openTerraces = this.terraceWalks.filter((entry) => this.terraceWalkIsAccessible(entry));
    for (const entry of openTerraces) targets.push(entry.deckSurface);
    const hits = this.raycaster.intersectObjects(targets, true);
    const shell = this.timberShell();
    const wallMargin = Math.max(0.2, this.exteriorWallThickM() + 0.06);
    const maxX = Math.max(0.2, shell.widthM / 2 - wallMargin);
    const maxZ = Math.max(0.2, shell.depthM / 2 - wallMargin);

    const isInsideLoftGroup = (obj: THREE.Object3D) => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur === this.loftGroup) return true;
        cur = cur.parent;
      }
      return false;
    };

    const matchingSaunaFor = (obj: THREE.Object3D) => {
      for (const entry of openSaunas) {
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          if (cur === entry.saunaFloorGroup) return entry;
          cur = cur.parent;
        }
      }
      return null;
    };

    for (const hit of hits) {
      if (!this.hitIsVisible(hit)) continue;

      const terraceEntry = openTerraces.find((entry) => entry.deckSurface === hit.object);
      if (terraceEntry) {
        const zone = terraceEntry.deckZone;
        if (hit.point.x >= zone.minX && hit.point.x <= zone.maxX
          && hit.point.z >= zone.minZ && hit.point.z <= zone.maxZ
          && (!terraceEntry.hotTub || Math.hypot(hit.point.x - terraceEntry.hotTub.x,
            hit.point.z - terraceEntry.hotTub.z) >= terraceEntry.hotTub.radius)) {
          return { x: hit.point.x, y: terraceEntry.floorY, z: hit.point.z,
            markerY: terraceEntry.floorY, inTerrace: true };
        }
        continue;
      }

      const saunaEntry = matchingSaunaFor(hit.object);
      if (saunaEntry) {
        const z = saunaEntry.walkZone;
        const sx = Math.min(z.maxX, Math.max(z.minX, hit.point.x));
        const sz = Math.min(z.maxZ, Math.max(z.minZ, hit.point.z));
        return {
          x: sx,
          y: saunaEntry.floorY,
          z: sz,
          markerY: saunaEntry.floorY + 0.01,
          inSauna: true
        };
      }

      if (this.currentConfig.hasLoft && isInsideLoftGroup(hit.object)) {
        const loftWalkY = loftJoistTop(this.wallTopM()) + LOFT_FLOORBOARD;
        const currentlyOnLoft = this.camera.position.y >= loftWalkY + 0.35;
        let isStairHit = false;
        let curObj: THREE.Object3D | null = hit.object;
        while (curObj && curObj !== this.loftGroup) {
          if (curObj.userData?.type === 'staircase') {
            isStairHit = true;
            break;
          }
          curObj = curObj.parent;
        }
        // Clicking the stairs while standing on the loft descends back to the ground floor
        if (isStairHit && currentlyOnLoft) {
          const stair = this.getWorldStairFlight();
          if (stair) {
            const dx = stair.top.x - stair.bottom.x;
            const dz = stair.top.z - stair.bottom.z;
            const run = Math.hypot(dx, dz) || 1;
            return {
              x: stair.bottom.x - (dx / run) * 0.45,
              y: INTERIOR_FLOOR_TOP,
              z: stair.bottom.z - (dz / run) * 0.45,
              markerY: Math.max(hit.point.y, INTERIOR_FLOOR_TOP)
            };
          }
        }
        const bounds = this.loftLimits();
        let targetX = hit.point.x;
        let targetZ = hit.point.z;
        if (bounds) {
          const minX = shell.x + bounds.minX + 0.35;
          const maxLoftX = shell.x + bounds.maxX - 0.35;
          const minZ = shell.z + bounds.minZ + 0.35;
          const maxLoftZ = shell.z + bounds.maxZ - 0.35;
          targetX = minX <= maxLoftX
            ? Math.min(maxLoftX, Math.max(minX, targetX))
            : shell.x + (bounds.minX + bounds.maxX) / 2;
          targetZ = minZ <= maxLoftZ
            ? Math.min(maxLoftZ, Math.max(minZ, targetZ))
            : shell.z + (bounds.minZ + bounds.maxZ) / 2;
        }
        return {
          x: targetX,
          y: loftWalkY,
          z: targetZ,
          markerY: Math.max(hit.point.y, INTERIOR_FLOOR_TOP)
        };
      }

      const normal = this.facingOf(hit);
      if (normal.y < 0.65) continue;
      if (
        Math.abs(hit.point.x - shell.x) <= maxX
        && Math.abs(hit.point.z - shell.z) <= maxZ
      ) {
        return { x: hit.point.x, y: hit.point.y, z: hit.point.z };
      }
    }
    return null;
  }

  /** Crisp architectural target ring on the floor/loft showing where a click will walk. */
  private updateWalkMarker(point: { x: number; y: number; z: number; markerY?: number } | null) {
    if (!point) {
      if (this.walkMarker) {
        this.walkMarker.visible = false;
        this.requestRender();
      }
      return;
    }
    if (!this.walkMarker) {
      const group = new THREE.Group();
      const ringGeo = new THREE.RingGeometry(0.14, 0.21, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#ff5a00',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 998;
      group.add(ring);

      const dotGeo = new THREE.CircleGeometry(0.055, 20);
      const dotMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.rotation.x = -Math.PI / 2;
      dot.position.y = 0.002;
      dot.renderOrder = 999;
      group.add(dot);

      this.walkMarker = group;
      this.scene.add(this.walkMarker);
    }
    this.walkMarker.position.set(point.x, (point.markerY ?? point.y) + 0.018, point.z);
    this.walkMarker.visible = true;
    this.requestRender();
  }

  /** Walk smoothly at human eye height to a clicked interior floor, loft, or open sauna spot. */
  private walkToFloorPoint(point: { x: number; y: number; z: number; inSauna?: boolean; inTerrace?: boolean }) {
    const wt = this.walkthrough;
    if (!wt || !wt.active) return;

    // Switch to manual explore mode (pause auto-tour)
    if (!wt.completed && !wt.paused) {
      wt.paused = true;
      this.emitWalkthroughState();
    }

    const shell = this.timberShell();
    const wallTop = this.wallTopM();
    const loftWalkY = this.currentConfig.hasLoft ? loftJoistTop(wallTop) + LOFT_FLOORBOARD : null;
    const isLoftTarget = !point.inSauna && !point.inTerrace && loftWalkY != null && point.y >= loftWalkY - 0.35;
    let ceilingYAtPoint: number | null = null;
    if (isLoftTarget && loftWalkY != null) {
      if (this.roofFallsAlongWidth()) {
        ceilingYAtPoint = this.widthFallPlateY(point.x - shell.x) - 0.16;
      } else {
        ceilingYAtPoint = loftCeilingY(this.roofSlope(), shell.depthM, wallTop, point.z - shell.z);
      }
    }
    const currentLookDir = new THREE.Vector3();
    this.camera.getWorldDirection(currentLookDir);

    let pose: { position: THREE.Vector3; target: THREE.Vector3; turnAround?: boolean };
    if (point.inSauna || point.inTerrace) {
      const eyeY = point.y + 1.52 + this.walkthroughSettings.eyeLevelOffset;
      const moveDir = new THREE.Vector3(
        point.x - this.camera.position.x,
        0,
        point.z - this.camera.position.z
      );
      if (moveDir.lengthSq() < 0.04) {
        moveDir.set(currentLookDir.x, 0, currentLookDir.z);
      }
      if (moveDir.lengthSq() < 1e-4) moveDir.set(0, 0, -1);
      moveDir.normalize();
      const position = new THREE.Vector3(point.x, eyeY, point.z);
      const target = position.clone().addScaledVector(moveDir, FIRST_PERSON_PIVOT_M);
      pose = { position, target, turnAround: false };
    } else {
      const wallBoxes = this.interiorGroup.children
        .filter((child) => {
          if (child.userData?.type !== 'room_zone') return false;
          if (child.userData.wallsVisible === false) return false;
          const onLoft = isLoftRoom(child.position.y);
          return isLoftTarget ? onLoft : !onLoft;
        })
        .map((child) => {
          const rw = Number(child.userData.w ?? 2);
          const rd = Number(child.userData.d ?? 2);
          return {
            minX: shell.x + child.position.x - rw / 2,
            maxX: shell.x + child.position.x + rw / 2,
            minZ: shell.z + child.position.z - rd / 2,
            maxZ: shell.z + child.position.z + rd / 2
          };
        });
      pose = computeFirstPersonWalkPose({
        clickedPoint: point,
        currentPos: this.camera.position,
        currentLookDir,
        shell: {
          x: shell.x,
          z: shell.z,
          widthM: shell.widthM,
          depthM: shell.depthM,
          heightM: wt.shellHeightM
        },
        interiorFloorY: INTERIOR_FLOOR_TOP,
        loftWalkY,
        eyeLevelOffset: this.walkthroughSettings.eyeLevelOffset,
        ceilingYAtPoint,
        wallBoxes
      });
    }

    this.controls.minDistance = 0.05;
    this.controls.maxDistance = 0.15;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = Math.PI - 0.35;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;

    const travelDist = this.camera.position.distanceTo(pose.position);
    const horizontalDist = Math.hypot(pose.position.x - this.camera.position.x, pose.position.z - this.camera.position.z);
    const turnAround = Boolean(pose.turnAround);
    const fromDir = this.controls.target.clone().sub(this.camera.position);
    const toDir = pose.target.clone().sub(pose.position);

    // When moving between ground floor and loft (or vice versa), animate climbing/descending the stairs
    const currentlyOnLoft = !point.inSauna && !point.inTerrace && loftWalkY != null && this.camera.position.y >= loftWalkY + 0.35;
    if (!point.inSauna && !point.inTerrace && loftWalkY != null && isLoftTarget !== currentlyOnLoft) {
      const startedClimb = this.startStairClimbAnimation(isLoftTarget ? 'up' : 'down', {
        pos: pose.position,
        lookDir: toDir,
        turnAround
      });
      if (startedClimb) return;
    }

    const duration = Math.min(1400, Math.max(420, travelDist * 270) + (turnAround ? 340 : 0));
    const stepCount = Math.abs(pose.position.y - this.camera.position.y) > 0.6
      ? 0
      : Math.max(2, Math.round(horizontalDist / 0.65));
    const fromYaw = Math.atan2(fromDir.x, fromDir.z);
    const toYaw = Math.atan2(toDir.x, toDir.z);
    const fromPitch = Math.atan2(fromDir.y, Math.hypot(fromDir.x, fromDir.z) || 1);
    const toPitch = Math.atan2(toDir.y, Math.hypot(toDir.x, toDir.z) || 1);
    this.walkFlight = {
      segments: [
        {
          fromPos: this.camera.position.clone(),
          toPos: pose.position,
          fromYaw,
          toYaw,
          fromPitch,
          toPitch,
          duration,
          stepCount,
          stepBobM: 0.028,
          turnAround
        }
      ],
      index: 0,
      started: performance.now(),
      isStairClimb: false
    };
    this.requestRender();
  }

  private getWorldStairFlight(): WorldStairFlight | null {
    let found: WorldStairFlight | null = null;
    this.loftGroup.traverse((child) => {
      if (found) return;
      if (child.userData?.type !== 'staircase' || !child.userData.flight) return;
      const fl = child.userData.flight as {
        xBottom: number;
        xTop: number;
        yBottom: number;
        yTop: number;
        z: number;
        width: number;
      };
      child.updateMatrixWorld(true);
      const bottom = new THREE.Vector3(fl.xBottom, fl.yBottom, fl.z).applyMatrix4(child.matrixWorld);
      const top = new THREE.Vector3(fl.xTop, fl.yTop, fl.z).applyMatrix4(child.matrixWorld);
      found = {
        bottom: { x: bottom.x, y: bottom.y, z: bottom.z },
        top: { x: top.x, y: top.y, z: top.z },
        width: fl.width
      };
    });
    return found;
  }

  private startStairClimbAnimation(
    direction: 'up' | 'down',
    dest?: { pos: THREE.Vector3; lookDir?: THREE.Vector3; turnAround?: boolean }
  ): boolean {
    const wt = this.walkthrough;
    if (!wt || !wt.active || !this.currentConfig.hasLoft) return false;
    const stair = this.getWorldStairFlight();
    if (!stair) return false;

    const shell = this.timberShell();
    const wallTop = this.wallTopM();
    const loftWalkY = loftJoistTop(wallTop) + LOFT_FLOORBOARD;
    const dx = stair.top.x - stair.bottom.x;
    const dz = stair.top.z - stair.bottom.z;
    const run = Math.hypot(dx, dz) || 1;
    const climbX = dx / run;
    const climbZ = dz / run;

    // Keep the loft landing point safely inside the loft deck bounds
    let landingX = stair.top.x + climbX * 0.48;
    let landingZ = stair.top.z + climbZ * 0.48;
    const bounds = this.loftLimits();
    if (bounds) {
      const minX = shell.x + bounds.minX + 0.35;
      const maxX = shell.x + bounds.maxX - 0.35;
      const minZ = shell.z + bounds.minZ + 0.35;
      const maxZ = shell.z + bounds.maxZ - 0.35;
      if (minX <= maxX) landingX = Math.min(maxX, Math.max(minX, landingX));
      if (minZ <= maxZ) landingZ = Math.min(maxZ, Math.max(minZ, landingZ));
    }

    const groundEyeY = Math.min(
      Math.max(INTERIOR_FLOOR_TOP + 0.7, INTERIOR_FLOOR_TOP + 1.52 + this.walkthroughSettings.eyeLevelOffset),
      Math.max(INTERIOR_FLOOR_TOP + 1.15, loftWalkY - 0.45)
    );
    const ceilingAtLanding = this.roofFallsAlongWidth()
      ? this.widthFallPlateY(landingX - shell.x) - 0.16
      : loftCeilingY(this.roofSlope(), shell.depthM, wallTop, landingZ - shell.z);
    const loftEyeY = Math.min(
      Math.max(loftWalkY + 0.7, loftWalkY + 1.32 + this.walkthroughSettings.eyeLevelOffset),
      Math.max(loftWalkY + 0.7, ceilingAtLanding - 0.25)
    );

    const defaultDest = direction === 'up'
      ? new THREE.Vector3(landingX, loftEyeY, landingZ)
      : new THREE.Vector3(stair.bottom.x - climbX * 0.55, groundEyeY, stair.bottom.z - climbZ * 0.55);
    const fromLookDir = this.controls.target.clone().sub(this.camera.position);
    const segments = buildStairClimbPath({
      fromPos: this.camera.position,
      fromLookDir,
      toPos: dest ? dest.pos : defaultDest,
      finalLookDir: dest?.lookDir,
      stair,
      direction,
      groundEyeY,
      loftEyeY,
      landingPoint: { x: landingX, z: landingZ },
      turnAroundAtEnd: dest?.turnAround
    });
    if (segments.length === 0) return false;

    this.controls.minDistance = 0.05;
    this.controls.maxDistance = 0.15;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = Math.PI - 0.35;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;

    this.walkFlight = {
      segments,
      index: 0,
      started: performance.now(),
      isStairClimb: true
    };
    this.requestRender();
    return true;
  }

  private stepWalkFlight() {
    const flight = this.walkFlight;
    if (!flight) return;
    const seg = flight.segments[flight.index];
    if (!seg) {
      this.walkFlight = null;
      this.enableFirstPersonLook();
      return;
    }
    const raw = (performance.now() - flight.started) / Math.max(1, seg.duration);
    const t = easeInOutCubic(raw);
    this.camera.position.lerpVectors(seg.fromPos, seg.toPos, t);
    if (seg.stepCount > 0 && raw < 1) {
      // Footstep / stair-tread cadence grounded on the floor or stairs, fading cleanly to 0 at start & stop
      const bob = Math.sin(t * Math.PI * seg.stepCount) * seg.stepBobM * Math.sin(t * Math.PI);
      this.camera.position.y += bob;
    }
    // Smooth angular yaw/pitch interpolation so turning around near a wall pivots cleanly
    // without ever passing controls.target through camera.position.
    const rotT = seg.turnAround
      ? easeInOutCubic(Math.max(0, (raw - 0.25) / 0.75))
      : t;
    const deltaYaw = Math.atan2(
      Math.sin(seg.toYaw - seg.fromYaw),
      Math.cos(seg.toYaw - seg.fromYaw)
    );
    const yaw = seg.fromYaw + deltaYaw * rotT;
    const pitch = seg.fromPitch + (seg.toPitch - seg.fromPitch) * rotT;
    const cosP = Math.cos(pitch);
    this.controls.target.set(
      this.camera.position.x + Math.sin(yaw) * cosP * FIRST_PERSON_PIVOT_M,
      this.camera.position.y + Math.sin(pitch) * FIRST_PERSON_PIVOT_M,
      this.camera.position.z + Math.cos(yaw) * cosP * FIRST_PERSON_PIVOT_M
    );
    this.camera.lookAt(this.controls.target);
    if (this.walkthrough) {
      this.walkthrough.basePos.copy(this.camera.position);
      this.walkthrough.baseTarget.copy(this.controls.target);
    }
    if (raw >= 1) {
      if (flight.index + 1 < flight.segments.length) {
        flight.index += 1;
        flight.started = performance.now();
      } else {
        const wasClimb = flight.isStairClimb;
        this.walkFlight = null;
        if (wasClimb) {
          this.lastStairClimbEndNow = performance.now();
        }
        this.enableFirstPersonLook();
      }
    }
  }

  private onWalkthroughKeyDown = (e: KeyboardEvent) => {
    // Allow rotating selected garden item with 'R' key in Outside mode
    if (
      !this.walkthrough?.active
      && this.outsideShell()
      && this.selectedGardenItemId
      && (e.key === 'r' || e.key === 'R')
      && !e.metaKey
      && !e.ctrlKey
      && !e.altKey
    ) {
      const target = e.target as HTMLElement | null;
      if (
        !target
        || (target.tagName !== 'INPUT'
          && target.tagName !== 'TEXTAREA'
          && target.tagName !== 'SELECT'
          && !target.isContentEditable)
      ) {
        const gItem = this.gardenGroup.children.find(
          (c) => c.userData?.gardenItemId === this.selectedGardenItemId
        );
        if (gItem) {
          e.preventDefault();
          gItem.rotation.y += Math.PI / 4;
          this.onGardenItemMove?.(this.selectedGardenItemId, {
            x: gItem.position.x,
            z: gItem.position.z,
            yaw: gItem.rotation.y
          });
          this.requestRender();
          return;
        }
      }
    }
    // Allow rotating selected interior furniture with 'R' key in Interior mode
    if (
      !this.walkthrough?.active
      && !this.outsideShell()
      && this.selectedFurnitureId
      && (e.key === 'r' || e.key === 'R')
      && !e.metaKey
      && !e.ctrlKey
      && !e.altKey
    ) {
      const target = e.target as HTMLElement | null;
      if (
        !target
        || (target.tagName !== 'INPUT'
          && target.tagName !== 'TEXTAREA'
          && target.tagName !== 'SELECT'
          && !target.isContentEditable)
      ) {
        const furn = this.walkthroughFurniture.children.find(
          (c) => c.userData?.furnitureId === this.selectedFurnitureId
        );
        if (furn) {
          e.preventDefault();
          furn.rotation.y += Math.PI / 4;
          this.onFurnitureMove?.(this.selectedFurnitureId, {
            x: furn.position.x,
            z: furn.position.z,
            yaw: furn.rotation.y
          });
          this.publishFurnitureInventory();
          this.requestRender();
          return;
        }
      }
    }
    // In outside mode (non-walkthrough), arrow keys shift the house left/right/up/down in view
    if (
      !this.walkthrough?.active
      && this.outsideShell()
      && !e.metaKey
      && !e.ctrlKey
      && !e.altKey
      && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown')
    ) {
      const target = e.target as HTMLElement | null;
      if (
        !target
        || (target.tagName !== 'INPUT'
          && target.tagName !== 'TEXTAREA'
          && target.tagName !== 'SELECT'
          && !target.isContentEditable)
      ) {
        e.preventDefault();
        if (e.key === 'ArrowLeft') this.panView(-1, 0);
        else if (e.key === 'ArrowRight') this.panView(1, 0);
        else if (e.key === 'ArrowUp') this.panView(0, 1);
        else if (e.key === 'ArrowDown') this.panView(0, -1);
        return;
      }
    }
    if (!this.walkthrough?.active || !this.walkthrough.enteredInterior) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (
      e.key !== 'ArrowUp'
      && e.key !== 'ArrowDown'
      && e.key !== 'ArrowLeft'
      && e.key !== 'ArrowRight'
    ) {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target
      && (target.tagName === 'INPUT'
        || target.tagName === 'TEXTAREA'
        || target.tagName === 'SELECT'
        || target.isContentEditable)
    ) {
      return;
    }
    e.preventDefault();
    const wasEmpty = this.navKeys.size === 0;
    this.navKeys.add(e.key);
    if (wasEmpty) {
      this.lastNavStepNow = performance.now();
    }
    if (!this.walkthrough.completed && !this.walkthrough.paused) {
      this.walkthrough.paused = true;
      this.enableFirstPersonLook();
      this.emitWalkthroughState();
    }
    if (this.walkFlight && !this.walkFlight.isStairClimb) {
      this.walkFlight = null;
      this.enableFirstPersonLook();
    }
    this.requestRender();
  };

  private onWalkthroughKeyUp = (e: KeyboardEvent) => {
    if (
      e.key === 'ArrowUp'
      || e.key === 'ArrowDown'
      || e.key === 'ArrowLeft'
      || e.key === 'ArrowRight'
    ) {
      this.navKeys.delete(e.key);
    }
  };

  private onWalkthroughWindowBlur = () => {
    this.navKeys.clear();
  };

  private toggleSaunaDoor(slotId: string) {
    const entry = this.saunaDoors.get(slotId);
    if (!entry) return;
    entry.targetOpen = entry.targetOpen > 0.5 ? 0 : 0.92;
    entry.lastStepNow = performance.now();
    this.requestRender();
  }

  private hasAnimatingSaunaDoor(): boolean {
    for (const entry of this.saunaDoors.values()) {
      if (Math.abs(entry.openAmount - entry.targetOpen) > 0.005) return true;
    }
    return false;
  }

  private hasAnimatingTerraceDoor(): boolean {
    return this.terraceWalks.some((entry) =>
      Math.abs(entry.yardDoorOpen - entry.yardDoorTarget) > 0.005
      || entry.houseDoors.some((door) => Math.abs(door.open - door.target) > 0.005));
  }

  private stepTerraceDoors() {
    const now = performance.now();
    for (const entry of this.terraceWalks) {
      const dt = entry.lastDoorStepNow > 0
        ? Math.min(0.25, Math.max(0.008, (now - entry.lastDoorStepNow) / 1000))
        : 1 / 60;
      entry.lastDoorStepNow = now;
      const maxStep = dt * 1.75;
      const yardDiff = entry.yardDoorTarget - entry.yardDoorOpen;
      if (Math.abs(yardDiff) > 0.005) {
        entry.yardDoorOpen += Math.sign(yardDiff) * Math.min(Math.abs(yardDiff), maxStep);
        if (entry.yardDoor) entry.yardDoor.rotation.y = entry.yardDoorOpen
          * Number(entry.yardDoor.userData.openSign ?? -1) * Math.PI * 0.48;
      } else if (entry.yardDoorOpen !== entry.yardDoorTarget) {
        entry.yardDoorOpen = entry.yardDoorTarget;
        if (entry.yardDoor) entry.yardDoor.rotation.y = entry.yardDoorOpen
          * Number(entry.yardDoor.userData.openSign ?? -1) * Math.PI * 0.48;
      }
      for (const door of entry.houseDoors) {
        const diff = door.target - door.open;
        if (Math.abs(diff) > 0.005) {
          door.open += Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
          this.applyDoorOpen(door.slotId, door.open);
        } else if (door.open !== door.target) {
          door.open = door.target;
          this.applyDoorOpen(door.slotId, door.open);
        }
      }
    }
  }

  private stepSaunaDoors() {
    const now = performance.now();
    for (const entry of this.saunaDoors.values()) {
      const diff = entry.targetOpen - entry.openAmount;
      if (Math.abs(diff) <= 0.005) {
        if (entry.openAmount !== entry.targetOpen) {
          entry.openAmount = entry.targetOpen;
          this.applyDoorOpen(entry.slotId, entry.openAmount);
          if (entry.saunaDoorGroup) entry.saunaDoorGroup.visible = entry.openAmount < 0.08;
        }
        continue;
      }
      const dt = entry.lastStepNow > 0 ? Math.min(0.05, Math.max(0.008, (now - entry.lastStepNow) / 1000)) : 1 / 60;
      entry.lastStepNow = now;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.75);
      entry.openAmount += step;
      this.applyDoorOpen(entry.slotId, entry.openAmount);
      if (entry.saunaDoorGroup) entry.saunaDoorGroup.visible = entry.openAmount < 0.08;
    }
  }

  private stepWalkthroughKeyboard() {
    const wt = this.walkthrough;
    if (!wt || !wt.active || !wt.enteredInterior || this.navKeys.size === 0) return;
    if (this.walkFlight?.isStairClimb) return;

    const now = performance.now();
    const dtSec = this.lastNavStepNow > 0 ? Math.min(0.05, Math.max(0, (now - this.lastNavStepNow) / 1000)) : 1 / 60;
    this.lastNavStepNow = now;

    const forwardInput = (this.navKeys.has('ArrowUp') ? 1 : 0) - (this.navKeys.has('ArrowDown') ? 1 : 0);
    const turnInput = (this.navKeys.has('ArrowLeft') ? 1 : 0) - (this.navKeys.has('ArrowRight') ? 1 : 0);
    if (forwardInput === 0 && turnInput === 0) return;

    // Trigger smooth stair-climbing animation when walking onto the stairs with arrow keys
    if (
      forwardInput !== 0
      && this.currentConfig.hasLoft
      && now - this.lastStairClimbEndNow > 650
    ) {
      const stair = this.getWorldStairFlight();
      if (stair) {
        const loftWalkY = loftJoistTop(this.wallTopM()) + LOFT_FLOORBOARD;
        const isOnLoft = this.camera.position.y >= loftWalkY + 0.35;
        const lookDir = this.controls.target.clone().sub(this.camera.position);
        const trigger = detectKeyboardStairTrigger({
          position: this.camera.position,
          forwardDir: { x: lookDir.x, z: lookDir.z },
          forwardInput,
          stair,
          isOnLoft
        });
        if (trigger && this.startStairClimbAnimation(trigger)) {
          return;
        }
      }
    }

    const shell = this.timberShell();
    const wallMarginM = Math.max(0.24, this.exteriorWallThickM() + 0.1);
    const extraWalkZones: WalkZone[] = [];
    const blockedCircles: WalkObstacleCircle[] = [];
    for (const entry of this.saunaDoors.values()) {
      const inSauna = this.camera.position.x >= entry.walkZone.minX
        && this.camera.position.x <= entry.walkZone.maxX
        && this.camera.position.z >= entry.walkZone.minZ
        && this.camera.position.z <= entry.walkZone.maxZ;
      if (entry.openAmount > 0.45) extraWalkZones.push(entry.corridorZone);
      if (entry.openAmount > 0.45 || inSauna) extraWalkZones.push(entry.walkZone);
    }
    for (const terrace of this.terraceWalks) {
      if (!this.terraceWalkIsAccessible(terrace)) continue;
      extraWalkZones.push(terrace.deckZone);
      if (terrace.yardDoorOpen > 0.45 && terrace.yardCorridor) {
        extraWalkZones.push(terrace.yardCorridor);
        const sauna = terrace.saunaSlotId ? this.saunaDoors.get(terrace.saunaSlotId) : null;
        if (sauna) extraWalkZones.push(sauna.walkZone);
      }
      for (const door of terrace.houseDoors) {
        if (door.open > 0.45) extraWalkZones.push(door.corridor);
      }
      if (terrace.hotTub) blockedCircles.push(terrace.hotTub);
    }
    const next = stepFirstPersonKeyboardMove({
      position: this.camera.position,
      target: this.controls.target,
      shell,
      wallMarginM,
      extraWalkZones,
      blockedCircles,
      forwardInput,
      turnInput,
      dtSec,
      moveSpeedMps: 2.2 * this.walkthroughSettings.speed,
      turnSpeedRadPerSec: 1.65,
      pivotDistance: FIRST_PERSON_PIVOT_M
    });

    this.camera.position.copy(next.position);
    this.controls.target.copy(next.target);
    this.controls.update();
    wt.basePos.copy(next.position);
    wt.baseTarget.copy(next.target);
  }

  private stepWalkthrough() {
    const wt = this.walkthrough;
    if (!wt || !wt.active || wt.paused || wt.completed) return;
    const stage = wt.stages[wt.stageIndex];
    if (!stage) {
      wt.completed = true;
      this.emitWalkthroughState();
      return;
    }

    const now = performance.now();
    const dt = Math.min(100, Math.max(0, now - wt.lastStepNow));
    wt.lastStepNow = now;
    wt.stageElapsedMs += dt * this.walkthroughSettings.speed;

    const raw = wt.stageElapsedMs / Math.max(1, stage.durationMs);
    const t = easeInOutCubic(raw);

    // Once entering the house (stage 'enter' or later), engage fullscreen + wide-angle FOV + warm interior bounce light
    if (stage.id !== 'approach' && !wt.enteredInterior) {
      wt.enteredInterior = true;
      this.walkthroughFurniture.visible = true;
      this.interiorDimensionsGroup.visible = this.showWalkthroughDimensions;
      if (this.interiorFillLight) {
        this.interiorFillLight.color.set(0xfff1dc);
        this.interiorFillLight.intensity = 1.65;
        this.interiorFillLight.distance = 18;
      }
    }

    wt.basePos.lerpVectors(wt.fromPos, stage.position, t);
    wt.baseTarget.lerpVectors(wt.fromTarget, stage.lookAt, t);
    if (stage.stepCount && stage.stepBobM && raw < 1) {
      const bob = Math.sin(t * Math.PI * stage.stepCount) * stage.stepBobM * Math.sin(t * Math.PI);
      wt.basePos.y += bob;
      wt.baseTarget.y += bob;
    }

    const interiorFov = effectiveWalkthroughFov(this.walkthroughSettings, true, wt.savedFov);
    const desiredFov = stage.id === 'approach'
      ? wt.savedFov
      : stage.id === 'enter'
        ? wt.savedFov + (interiorFov - wt.savedFov) * t
        : interiorFov;
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    const finalPos = applyWalkthroughCameraModifiers(
      wt.basePos,
      wt.baseTarget,
      this.walkthroughSettings,
      wt.enteredInterior && stage.id !== 'enter',
      wt.shellHeightM
    );

    this.camera.position.copy(finalPos);
    this.controls.target.copy(wt.baseTarget);
    this.camera.lookAt(this.controls.target);

    wt.currentDoorOpen = wt.fromDoorOpen + (stage.doorOpen - wt.fromDoorOpen) * t;
    this.applyDoorOpen(wt.slotId, wt.currentDoorOpen);

    // Animate connected sauna door during sauna showcase stages
    if (stage.saunaDoorSlotId && stage.saunaDoorOpen !== undefined) {
      const sEntry = this.saunaDoors.get(stage.saunaDoorSlotId);
      if (sEntry) {
        const nextOpen = stage.id === 'sauna-open'
          ? stage.saunaDoorOpen * t
          : stage.saunaDoorOpen;
        sEntry.openAmount = nextOpen;
        sEntry.targetOpen = nextOpen;
        this.applyDoorOpen(sEntry.slotId, nextOpen);
        if (sEntry.saunaDoorGroup) sEntry.saunaDoorGroup.visible = nextOpen < 0.08;
      }
    }

    if (raw >= 1) {
      wt.stageIndex += 1;
      if (wt.stageIndex >= wt.stages.length) {
        wt.stageIndex = wt.stages.length - 1;
        wt.completed = true;
        this.enableFirstPersonLook();
      } else {
        wt.fromPos.copy(wt.basePos);
        wt.fromTarget.copy(wt.baseTarget);
        wt.fromDoorOpen = wt.currentDoorOpen;
        wt.stageElapsedMs = 0;
      }
    }
    this.emitWalkthroughState();
  }

  private nudgeZoom(distance: number) {
    this.followFrame = false;
    if (this.cameraFlight) {
      this.controls.minDistance = this.cameraFlight.minDistance;
      this.camera.near = this.cameraFlight.near;
      this.camera.updateProjectionMatrix();
    }
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    this.flyCamera(
      this.camera.position.clone().addScaledVector(dir, distance),
      this.controls.target.clone(),
      this.controls.minDistance,
      this.camera.near
    );
  }

  /** Camera for the outside→inside assembly peel. */
  public frameAssemblyLayer(step: number) {
    const clamped = Math.max(1, Math.min(6, Math.round(step || 1)));
    const shell = this.timberShell();
    const w = shell.widthM;
    const d = shell.depthM;
    const h = this.wallTopM();
    const cx = shell.x;
    const cz = shell.z;
    const frontZ = cz + d / 2;
    let target = new THREE.Vector3(cx, h * 0.45, frontZ);
    let pos = new THREE.Vector3(cx + w * 0.55, h * 0.85, frontZ + Math.max(3.2, d * 0.55));
    if (clamped >= 6) {
      target = new THREE.Vector3(cx, h * 0.85, cz + d * 0.1);
      pos = new THREE.Vector3(cx + w * 0.9, h * 1.45, cz + d * 1.1);
    } else if (clamped >= 4) {
      target = new THREE.Vector3(cx, h * 0.5, frontZ - 0.2);
      pos = new THREE.Vector3(cx + w * 0.35, h * 0.7, frontZ + 2.8);
    }
    this.flyCamera(pos, target, 2.2, 0.08);
  }

  private clearAssemblyLayersGroup() {
    while (this.assemblyLayersGroup.children.length > 0) {
      this.assemblyLayersGroup.remove(this.assemblyLayersGroup.children[0]!);
    }
  }

  private applyAssemblyLayersView() {
    this.rebuildAssemblyLayersExploded();
    const step = Math.max(1, Math.min(6, this.currentConfig.assemblyLayerStep ?? 1));
    this.assemblyLayersGroup.visible = true;
    // Soften the finished house so the exploded bay reads clearly.
    this.wallsGroup.visible = step <= 2;
    this.wallsGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.visible = true;
        // Dim non-front walls slightly by keeping them; cladding peel is the hero.
      }
    });
    this.roofGroup.visible = step >= 5;
    this.roofGroup.position.y = step >= 6 ? 0.55 : 0;
    this.framingGroup.visible = step >= 3;
    this.trussesGroup.visible = step >= 5;
    this.innerWallsGroup.visible = false;
    this.syncFramingWalkthrough();

    this.assemblyLayersGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || typeof obj.userData.assemblyLayer !== 'number') return;
      const layer = obj.userData.assemblyLayer as number;
      // Progressive peel: show this layer and everything further in (higher step).
      // Outer layers that are already peeled stay visible but offset.
      obj.visible = layer <= step;
      if (layer === step) {
        obj.material = this.activeFramingMat;
      } else if (obj.userData.ownMaterial) {
        obj.material = obj.userData.ownMaterial as THREE.Material;
      }
    });
  }

  /**
   * Exploded front-bay build-up: cladding slid out, membrane, insulation batts,
   * studs/header, inner lining, and a lifted roof strip — like a modular assembly drawing.
   */
  private rebuildAssemblyLayersExploded() {
    this.clearAssemblyLayersGroup();
    const shell = this.timberShell();
    const w = Math.min(3.7, shell.widthM * 0.72);
    const h = Math.min(3.2, this.wallTopM());
    const d = shell.depthM;
    const z0 = shell.z + d / 2;
    const x0 = shell.x;
    const stud = 0.045;
    const studD = 0.145;
    const cladT = 0.022;
    const gap = 0.55; // how far cladding slides out

    const wood = new THREE.MeshStandardMaterial({ color: '#dfc39a', roughness: 0.62, metalness: 0.02 });
    const darkWood = new THREE.MeshStandardMaterial({ color: '#c4a574', roughness: 0.68, metalness: 0.04 });
    const wool = new THREE.MeshStandardMaterial({ color: '#f0d56a', roughness: 0.9, metalness: 0 });
    const membrane = new THREE.MeshStandardMaterial({
      color: '#3d4450',
      roughness: 0.55,
      metalness: 0.15,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide
    });
    const plaster = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.88, metalness: 0.02 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.45, metalness: 0.25 });

    const mark = (mesh: THREE.Mesh, layer: number, nameSv: string, nameEn: string, dim: string, mat: THREE.Material) => {
      mesh.userData.assemblyLayer = layer;
      mesh.userData.ownMaterial = mat;
      mesh.userData.framingNameSv = nameSv;
      mesh.userData.framingNameEn = nameEn;
      mesh.userData.dimension = dim;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.assemblyLayersGroup.add(mesh);
    };

    // —— 1 Cladding (slid south) ——
    const cladding = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.08, cladT), wood);
    cladding.position.set(x0, 0.04 + (h - 0.08) / 2, z0 + gap);
    mark(cladding, 1, 'Ytterpanel (utdragen)', 'Exterior cladding (slid out)', '22×145 mm', wood);
    // Door / window voids as darker insets on the panel
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.05, cladT + 0.01), plaster);
    door.position.set(x0 - w * 0.22, 0.04 + 2.05 / 2, z0 + gap);
    mark(door, 1, 'Dörr i panelfält', 'Door in cladding bay', '10×21', plaster);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, cladT + 0.01), new THREE.MeshStandardMaterial({
      color: '#93c5fd', roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.55
    }));
    win.position.set(x0 + w * 0.28, h * 0.55, z0 + gap);
    mark(win, 1, 'Fönster i panelfält', 'Window in cladding bay', 'Modul', win.material as THREE.Material);

    // —— 2 Wind membrane ——
    const mem = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.1, 0.008), membrane);
    mem.position.set(x0, 0.05 + (h - 0.1) / 2, z0 + gap * 0.45);
    mark(mem, 2, 'Vindskyddsduk', 'Wind barrier membrane', 'Ångöppen duk', membrane);

    // —— 4 Frame (studs) — build before insulation so batts sit in bays ——
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w, stud, studD), darkWood);
    sill.position.set(x0, stud / 2, z0 + studD / 2 + 0.02);
    mark(sill, 4, 'Syll 45×145 C24', 'Sill plate 45×145 C24', '45×145 mm C24', darkWood);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, stud, studD), darkWood);
    top.position.set(x0, h - stud / 2, z0 + studD / 2 + 0.02);
    mark(top, 4, 'Hammarband 45×145 C24', 'Top plate 45×145 C24', '45×145 mm C24', darkWood);

    const bay = 0.6;
    const studCount = Math.max(3, Math.floor((w - 0.1) / bay) + 1);
    const span = w - 0.12;
    const studXs: number[] = [];
    for (let i = 0; i < studCount; i++) {
      studXs.push(x0 - span / 2 + (i * span) / (studCount - 1));
    }
    const headerH = 0.195;
    const openingLeft = x0 - w * 0.22 - 0.45;
    const openingRight = x0 - w * 0.22 + 0.45;
    const openingTop = 2.1;

    for (const sx of studXs) {
      const inDoor = sx > openingLeft && sx < openingRight;
      const studH = inDoor ? Math.max(0.2, h - openingTop - stud * 2) : h - stud * 2;
      const studY = inDoor ? openingTop + stud + studH / 2 : stud + studH / 2;
      if (studH < 0.15) continue;
      const st = new THREE.Mesh(new THREE.BoxGeometry(stud, studH, studD), darkWood);
      st.position.set(sx, studY, z0 + studD / 2 + 0.02);
      mark(st, 4, 'Väggregel 45×145 C24 cc 600', 'Wall stud 45×145 C24 cc 600', '45×145 mm C24', darkWood);
    }
    // Header over door
    const header = new THREE.Mesh(new THREE.BoxGeometry(openingRight - openingLeft + 0.1, headerH, studD), darkWood);
    header.position.set((openingLeft + openingRight) / 2, openingTop + headerH / 2, z0 + studD / 2 + 0.02);
    mark(header, 4, 'Avväxling 2×(45×195) C24', 'Header 2×(45×195) C24', '2× 45×195 mm C24', darkWood);

    // —— 3 Insulation batts in bays ——
    for (let i = 0; i < studXs.length - 1; i++) {
      const a = studXs[i]!;
      const b = studXs[i + 1]!;
      const mid = (a + b) / 2;
      if (mid > openingLeft && mid < openingRight) continue;
      const bw = Math.max(0.08, b - a - stud - 0.01);
      const bh = h - stud * 2 - 0.04;
      const batt = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, studD - 0.02), wool);
      batt.position.set(mid, stud + 0.02 + bh / 2, z0 + studD / 2 + 0.02);
      mark(batt, 3, 'Mineralull 145 mm', 'Mineral wool 145 mm', '145 mm · cc 600', wool);
    }

    // —— 5 Inner lining (offset slightly into the room) ——
    const lining = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.12, 0.013), plaster);
    lining.position.set(x0, 0.06 + (h - 0.12) / 2, z0 - 0.04);
    mark(lining, 5, 'Innervägg gips', 'Interior plasterboard', '13 mm gips', plaster);

    // —— 6 Roof strip lifted ——
    const roofLift = 0.7;
    const rafterCount = Math.max(4, Math.floor(w / 0.6) + 1);
    const rafterLen = 1.6;
    for (let i = 0; i < rafterCount; i++) {
      const rx = x0 - (w - 0.2) / 2 + (i * (w - 0.2)) / (rafterCount - 1);
      const rf = new THREE.Mesh(new THREE.BoxGeometry(stud, 0.22, rafterLen), darkWood);
      rf.position.set(rx, h + 0.12 + roofLift, z0 - rafterLen / 2 + 0.35);
      rf.rotation.x = -0.12;
      mark(rf, 6, 'Takbjälke 45×220 C24', 'Roof rafter 45×220 C24', '45×220 mm C24 cc 600', darkWood);
      if (i < rafterCount - 1) {
        const mid = (rx + (x0 - (w - 0.2) / 2 + ((i + 1) * (w - 0.2)) / (rafterCount - 1))) / 2;
        const gapW = (w - 0.2) / (rafterCount - 1) - stud - 0.02;
        const ib = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.08, gapW), 0.18, rafterLen - 0.15), wool);
        ib.position.set(mid, h + 0.12 + roofLift, z0 - rafterLen / 2 + 0.35);
        ib.rotation.x = -0.12;
        mark(ib, 6, 'Takisolering 120–220 mm', 'Roof insulation 120–220 mm', 'Mineralull', wool);
      }
    }
    const roofSheet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.06, rafterLen + 0.25), roofMat);
    roofSheet.position.set(x0, h + 0.28 + roofLift, z0 - rafterLen / 2 + 0.35);
    roofSheet.rotation.x = -0.12;
    mark(roofSheet, 6, 'Tätskikt / takskiva', 'Roof covering', 'Underlag + plåt/papp', roofMat);
  }

  /** Smoothly glide camera and focus on the current timber framing construction step */
  public frameFramingStep(step: number) {
    const clamped = Math.max(1, Math.min(7, Math.round(step || 1)));
    const shell = this.timberShell();
    const w = shell.widthM;
    const d = shell.depthM;
    const h = this.wallTopM();
    const cx = shell.x;
    const cz = shell.z;

    const isConcrete = Boolean(this.currentConfig.concreteBase && !this.concreteFoundationOnly());
    const cd = (this.currentConfig.concreteDepthMm ?? 5200) / 1000;
    const concreteFrontZ = cd - d / 2;
    const concreteH = isConcrete ? this.concreteCrownM() : 0.25;

    let target = new THREE.Vector3(cx, h * 0.45, cz);
    let pos = new THREE.Vector3(cx + w * 1.15, h * 1.15, cz + d * 1.35);

    if (isConcrete) {
      if (clamped === 1) {
        // Step 1: Concrete wall crown sill and slab extension transition
        target = new THREE.Vector3(cx - w * 0.15, concreteH * 0.7, cz);
        pos = new THREE.Vector3(cx - w * 1.25, concreteH + 2.2, cz + d * 1.1);
      } else if (clamped === 2) {
        // Step 2: Corner posts on concrete crown + interface studs with svällband
        target = new THREE.Vector3(cx - w / 2, concreteH * 0.8, cz + concreteFrontZ);
        pos = new THREE.Vector3(cx - w / 2 - 2.8, concreteH + 1.2, cz + concreteFrontZ + 2.4);
      } else if (clamped === 3) {
        // Step 3: Full-height front wall studs (up to 500 cm roof) & side transition
        target = new THREE.Vector3(cx, h * 0.5, cz + d * 0.35);
        pos = new THREE.Vector3(cx - w * 0.85, h * 0.65, cz + d * 0.95);
      } else if (clamped === 4) {
        // Step 4: Carrier beams across concrete wall crowns and front loft opening
        const midBeamZ = (concreteFrontZ + (d / 2 - 0.05)) / 2;
        target = new THREE.Vector3(cx, concreteH + 0.2, cz + midBeamZ);
        pos = new THREE.Vector3(cx + w * 0.8, concreteH + 1.8, cz + d * 0.85);
      } else if (clamped === 5) {
        // Step 5: Big loft floor joists and deck under 500 cm roof with partial concrete support
        const loftMidZ = (d / 2 - 0.05 + Math.max(-d / 2 + 1.2, concreteFrontZ - 1.5)) / 2;
        target = new THREE.Vector3(cx, concreteH + 0.6, cz + loftMidZ);
        pos = new THREE.Vector3(cx - w * 0.85, concreteH + 2.5, cz + d * 0.8);
      } else if (clamped === 6) {
        pos = new THREE.Vector3(cx - w * 0.95, h * 1.25, cz + d * 0.85);
      } else {
        // Step 7: Complete frame audit with exterior drip flashing
        target = new THREE.Vector3(cx, h * 0.45, cz);
        pos = new THREE.Vector3(cx + w * 1.15, h * 1.15, cz + d * 1.35);
      }
    } else if (clamped === 1) {
      // Step 1: Sill detail looking down at front-left corner anchored to slab
      target = new THREE.Vector3(cx - w / 2 + 0.45, 0.35, cz + d / 2 - 0.45);
      pos = new THREE.Vector3(cx - w / 2 - 1.8, 1.45, cz + d / 2 + 2.0);
    } else if (clamped === 2) {
      // Step 2: Corner stud vertical plumb alignment
      target = new THREE.Vector3(cx - w / 2 + 0.1, h * 0.48, cz + d / 2 - 0.1);
      pos = new THREE.Vector3(cx - w / 2 - 2.2, h * 0.6, cz + d / 2 + 2.6);
    } else if (clamped === 3) {
      // Step 3: Regular wall studs cc 600 along front facade
      target = new THREE.Vector3(cx, h * 0.45, cz + d / 2);
      pos = new THREE.Vector3(cx - w * 0.45, h * 0.7, cz + d / 2 + 3.2);
    } else if (clamped === 4) {
      // Step 4: Window / door opening headers & trimmer jack studs
      const openings = this.frontOpenings(w, h, 0.25);
      const focusX = openings.length > 0 ? cx + openings[0].x : cx;
      target = new THREE.Vector3(focusX, 1.45, cz + d / 2);
      pos = new THREE.Vector3(focusX, 1.6, cz + d / 2 + 2.4);
    } else if (clamped === 5) {
      // Step 5: Hammarband (top plates) & staggered noggings
      target = new THREE.Vector3(cx, h * 0.75, cz + d * 0.1);
      pos = new THREE.Vector3(cx - w * 0.48, h * 1.35, cz + d / 2 + 3.2);
    } else if (clamped === 6) {
      // Step 6: Roof trusses and structural rafters
      target = new THREE.Vector3(cx, h + 0.3, cz);
      pos = new THREE.Vector3(cx - w * 0.65, h * 1.55, cz + d * 0.95);
    } else {
      // Step 7: Complete timber skeleton audit
      target = new THREE.Vector3(cx, h * 0.42, cz);
      pos = new THREE.Vector3(cx + w * 1.15, h * 1.15, cz + d * 1.35);
    }

    this.flyCamera(pos, target, 0.6, 0.05);
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  private beginStillCapture() {
    this.flushPendingRebuild();
    const position = this.camera.position.clone();
    const target = this.controls.target.clone();
    const { near } = this.camera;
    const { minDistance } = this.controls;
    const flight = this.cameraFlight;
    const roof = this.roofGroup.visible;
    const trusses = this.trussesGroup.visible;
    const framing = this.framingGroup.visible;
    this.cameraFlight = null;
    this.roofGroup.visible = true;
    this.trussesGroup.visible = false;
    this.framingGroup.visible = false;
    this.controls.minDistance = 0.1;
    this.camera.near = 0.1;

    return () => {
      this.roofGroup.visible = roof;
      this.trussesGroup.visible = trusses;
      this.framingGroup.visible = framing;
      this.camera.near = near;
      this.controls.minDistance = minDistance;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.camera.updateProjectionMatrix();
      this.cameraFlight = flight;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
  }

  private terraceCaptureOverhang() {
    return terraceOverhangBySide(this.currentConfig.terraces);
  }

  private aimStillCamera(cameraPosition: [number, number, number], targetY: number) {
    this.camera.position.set(...cameraPosition);
    this.controls.target.set(0, targetY, 0);
    this.camera.lookAt(0, targetY, 0);
    this.camera.updateProjectionMatrix();
  }

  /**
   * Point the camera at one exterior face and return a function that puts the
   * user's view back. The capture reads the canvas before that restore runs.
   */
  public prepareFacingCapture(facing: 'front' | 'back' | 'left' | 'right') {
    const restore = this.beginStillCapture();
    const { cameraPosition, targetY } = calculateFacingPose(
      facing,
      this.currentConfig.widthMm,
      this.currentConfig.depthMm,
      this.currentConfig.heightMm,
      this.terraceCaptureOverhang()
    );
    this.aimStillCamera(cameraPosition, targetY);
    return restore;
  }

  /**
   * Match a site-photo facade and temporarily render only the configured
   * building on a magenta key plate. The key is stripped to alpha before the
   * cutout is composited into the garden photo for the AI draft.
   */
  public prepareSiteCutoutCapture(facing: 'front' | 'back' | 'left' | 'right') {
    const restoreStill = this.beginStillCapture();
    const background = this.scene.background;
    const clearColor = this.renderer.getClearColor(new THREE.Color());
    const clearAlpha = this.renderer.getClearAlpha();
    const groundVisible = this.groundMesh?.visible;
    const groundGridVisible = this.groundGrid?.visible;
    const gridVisible = this.gridHelper?.visible;
    const shadowVisible = this.contactShadow?.visible;
    const starsVisible = this.starfield?.visible;
    const dimensionsVisible = this.dimensionsGroup.visible;
    // Magenta key — far from timber/green cladding, easy to strip to alpha.
    const chroma = new THREE.Color(0xff00ff);
    this.scene.background = chroma;
    this.renderer.setClearColor(chroma, 1);
    if (this.groundMesh) this.groundMesh.visible = false;
    if (this.groundGrid) this.groundGrid.visible = false;
    if (this.gridHelper) this.gridHelper.visible = false;
    if (this.contactShadow) this.contactShadow.visible = false;
    if (this.starfield) this.starfield.visible = false;
    this.dimensionsGroup.visible = false;

    const { cameraPosition, targetY } = calculateFacingPose(
      facing,
      this.currentConfig.widthMm,
      this.currentConfig.depthMm,
      this.currentConfig.heightMm,
      this.terraceCaptureOverhang()
    );
    this.aimStillCamera(cameraPosition, targetY);

    return () => {
      this.scene.background = background;
      this.renderer.setClearColor(clearColor, clearAlpha);
      if (this.groundMesh && groundVisible !== undefined) this.groundMesh.visible = groundVisible;
      if (this.groundGrid && groundGridVisible !== undefined) this.groundGrid.visible = groundGridVisible;
      if (this.gridHelper && gridVisible !== undefined) this.gridHelper.visible = gridVisible;
      if (this.contactShadow && shadowVisible !== undefined) this.contactShadow.visible = shadowVisible;
      if (this.starfield && starsVisible !== undefined) this.starfield.visible = starsVisible;
      this.dimensionsGroup.visible = dimensionsVisible;
      restoreStill();
    };
  }

  /**
   * Elevated 3/4 still that keeps terrace, sauna, and hot tub in frame for
   * the site-placement AI (paired with a matching facade still).
   */
  public prepareOverviewCapture() {
    const restore = this.beginStillCapture();
    const { cameraPosition, targetY } = calculateOverviewPose(
      this.currentConfig.widthMm,
      this.currentConfig.depthMm,
      this.currentConfig.heightMm,
      this.terraceCaptureOverhang()
    );
    this.aimStillCamera(cameraPosition, targetY);
    return restore;
  }

  /** Draw the current frame before a thumbnail read. The animation loop may not have painted yet. */
  public renderStill() {
    this.flushPendingRebuild();
    this.renderer.render(this.scene, this.camera);
  }

  private keepCameraAboveGround() {
    const lift = MIN_CAMERA_GROUND_CLEARANCE_M - this.camera.position.y;
    if (lift <= 0) return;
    this.camera.position.y += lift;
    this.controls.target.y += lift;
  }

  private animate = () => {
    this.animFrameId = requestAnimationFrame(this.animate);
    this.flushPendingRebuild();

    if (this.pendingPointerMove) {
      const moveEvent = this.pendingPointerMove;
      this.pendingPointerMove = null;
      this.handlePointerMove(moveEvent);
      this.needsRender = true;
    }

    const controlsMoved = this.controls.update();
    const walkthroughRunning = Boolean(
      this.walkthrough?.active && !this.walkthrough.paused && !this.walkthrough.completed
    );
    const keyboardWalking = Boolean(
      this.walkthrough?.active && this.walkthrough.enteredInterior && this.navKeys.size > 0
    );
    const saunaDoorMoving = this.hasAnimatingSaunaDoor() || this.hasAnimatingTerraceDoor();
    const fireFlickerDue = Boolean(
      this.walkthrough?.active && !this.walkthrough.paused
      && this.hearthGroup.children.some((item) => item.userData.interiorItemType === 'wood_burner')
      && performance.now() - this.lastFireFlickerAt >= 75
    );
    const animating = Boolean(
      this.cameraFlight || this.ghostFlight || this.shellFlight || walkthroughRunning || this.walkFlight || keyboardWalking || saunaDoorMoving
    );
    const activeInteraction = Boolean(
      this.draggingRoom || this.draggingSlot || this.draggingFixture || this.draggingFurniture || this.draggingGardenItem || this.draggingHearthItem || this.measuring
    );

    const cameraBelowGround = this.camera.position.y < MIN_CAMERA_GROUND_CLEARANCE_M;
    if (!controlsMoved && !animating && !activeInteraction && !fireFlickerDue && !this.needsRender && !cameraBelowGround) {
      return;
    }

    this.needsRender = false;
    this.stepWalkthrough();
    this.stepWalkFlight();
    this.stepSaunaDoors();
    this.stepTerraceDoors();
    this.stepWalkthroughKeyboard();
    this.stepCameraFlight();
    this.stepGhost();
    this.stepShell();
    if (fireFlickerDue) this.stepWoodBurnerFire(performance.now());
    this.keepCameraAboveGround();
    this.renderer.render(this.scene, this.camera);
    this.publishDimensionLabels();
    this.publishInteriorDimensions();
    this.publishNoteAnchors();
    this.publishNotePlanes();
    this.publishMeasure();
    this.publishCompassDial();
    this.publishSelectedGardenItemLabel();
    this.publishSelectedFurnitureLabel();

    // Update screen coordinates of selected panel for dynamic overlay tracking
    if (this.outsideShell() && this.currentConfig.selectedSlotId && this.onSlotScreenPositionUpdate) {
      const mesh = this.interactivePanels.find(
        (m) => m.userData.slotId === this.currentConfig.selectedSlotId
      );
      if (mesh) {
        this.slotBoundsBox.setFromObject(mesh).getCenter(this.slotCenterVec);
        const proj = this.slotCenterVec.project(this.camera);
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        const x = ((proj.x + 1) * w) / 2;
        const y = ((-proj.y + 1) * h) / 2;
        const visible = proj.z < 1;
        const slotId = this.currentConfig.selectedSlotId;
        const prev = this.lastSlotScreenPos;
        if (
          !prev
          || prev.slotId !== slotId
          || prev.visible !== visible
          || Math.abs(prev.x - x) >= 0.5
          || Math.abs(prev.y - y) >= 0.5
        ) {
          this.lastSlotScreenPos = { x, y, visible, slotId };
          this.onSlotScreenPositionUpdate({ x, y, visible, slotId });
        }
      }
    }
  };

  private onResize = () => {
    if (!this.container) return;
    this.camera.aspect = this.container.clientWidth / Math.max(this.container.clientHeight, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.requestRender();
  };

  public destroy() {
    this.cancelActiveDrag();
    this.pendingPointerMove = null;
    this.pendingRebuildState = null;
    this.framingPickCandidates = null;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onWalkthroughKeyDown);
    window.removeEventListener('keyup', this.onWalkthroughKeyUp);
    window.removeEventListener('blur', this.onWalkthroughWindowBlur);
    this.navKeys.clear();
    this.controls.removeEventListener('start', this.onControlStart);
    this.controls.removeEventListener('change', this.onControlChange);
    if (this.dragTargetBox) {
      this.scene.remove(this.dragTargetBox);
      this.dragTargetBox = null;
    }
    this.clearFixtureHoverBox();
    this.clearFixtureSelectionBox();
    this.updateFramingHoverBox(null);
    if (this.walkMarker) {
      disposeGroupChildren(this.walkMarker);
      this.scene.remove(this.walkMarker);
      this.walkMarker = null;
    }
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    disposeGroupChildren(this.foundationGroup);
    disposeGroupChildren(this.wallsGroup);
    disposeGroupChildren(this.concreteGroup);
    disposeGroupChildren(this.framingGroup);
    disposeGroupChildren(this.innerWallsGroup);
    disposeGroupChildren(this.trussesGroup);
    disposeGroupChildren(this.roofGroup);
    disposeGroupChildren(this.loftGroup);
    disposeGroupChildren(this.walkthroughFurniture);
    disposeGroupChildren(this.interiorDimensionsGroup);
    this.interiorDimAnchors = [];
    disposeGroupChildren(this.interiorDimensionsGroup);
    disposeGroupChildren(this.dimensionsGroup);
    this.rebuildGarden();
    disposeGroupChildren(this.interiorGroup);
    disposeGroupChildren(this.walkthroughFurniture);
    this.groundMesh = null;
    this.groundGrid = null;
    this.renderer.dispose();
  }
}
