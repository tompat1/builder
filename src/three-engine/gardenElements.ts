import * as THREE from 'three';

export type GardenGroundSurface = 'grid' | 'lawn' | 'gravel' | 'stone';

export interface GardenPlotConfig {
  /** Total garden / plot width in metres (X axis). */
  widthM: number;
  /** Total garden / plot depth in metres (Z axis). */
  depthM: number;
  /** House center X offset inside the garden (negative = left, positive = right). */
  houseX: number;
  /** House center Z offset inside the garden (negative = back, positive = front). */
  houseZ: number;
}

export const DEFAULT_GARDEN_PLOT: GardenPlotConfig = {
  widthM: 16,
  depthM: 14,
  houseX: 0,
  houseZ: 0
};

export interface ClampedHouseInPlot {
  widthM: number;
  depthM: number;
  houseX: number;
  houseZ: number;
  /** Distance from house outer walls to each garden boundary in metres. */
  leftM: number;
  rightM: number;
  backM: number;
  frontM: number;
  /** Min/max house-local coordinates that stay inside the garden boundary. */
  minLocalX: number;
  maxLocalX: number;
  minLocalZ: number;
  maxLocalZ: number;
}

/**
 * Clamp garden plot size (at least 2 m wider/deeper than the house) and keep the
 * house footprint inside the plot with at least 0.5 m setback from each boundary.
 */
export function clampHouseInPlot(
  plot: Partial<GardenPlotConfig> | null | undefined,
  houseWidthM: number,
  houseDepthM: number
): ClampedHouseInPlot {
  const minW = Math.max(8, Math.ceil(houseWidthM + 2));
  const minD = Math.max(8, Math.ceil(houseDepthM + 2));
  const widthM = Math.round(
    Math.min(40, Math.max(minW, Number.isFinite(plot?.widthM) ? Number(plot!.widthM) : DEFAULT_GARDEN_PLOT.widthM)) * 10
  ) / 10;
  const depthM = Math.round(
    Math.min(40, Math.max(minD, Number.isFinite(plot?.depthM) ? Number(plot!.depthM) : DEFAULT_GARDEN_PLOT.depthM)) * 10
  ) / 10;

  const maxOffsetX = Math.max(0, widthM / 2 - houseWidthM / 2 - 0.5);
  const maxOffsetZ = Math.max(0, depthM / 2 - houseDepthM / 2 - 0.5);
  const rawX = Number.isFinite(plot?.houseX) ? Number(plot!.houseX) : 0;
  const rawZ = Number.isFinite(plot?.houseZ) ? Number(plot!.houseZ) : 0;
  const houseX = Math.round(Math.min(maxOffsetX, Math.max(-maxOffsetX, rawX)) * 10) / 10;
  const houseZ = Math.round(Math.min(maxOffsetZ, Math.max(-maxOffsetZ, rawZ)) * 10) / 10;

  const leftM = Math.max(0, Number((widthM / 2 + houseX - houseWidthM / 2).toFixed(1)));
  const rightM = Math.max(0, Number((widthM / 2 - houseX - houseWidthM / 2).toFixed(1)));
  const backM = Math.max(0, Number((depthM / 2 + houseZ - houseDepthM / 2).toFixed(1)));
  const frontM = Math.max(0, Number((depthM / 2 - houseZ - houseDepthM / 2).toFixed(1)));

  return {
    widthM,
    depthM,
    houseX,
    houseZ,
    leftM,
    rightM,
    backM,
    frontM,
    minLocalX: -widthM / 2 - houseX,
    maxLocalX: widthM / 2 - houseX,
    minLocalZ: -depthM / 2 - houseZ,
    maxLocalZ: depthM / 2 - houseZ
  };
}

export type GardenItemType =
  | 'birch'
  | 'pine'
  | 'apple_tree'
  | 'hedge'
  | 'planter_box'
  | 'hydrangea'
  | 'lavender_pot'
  | 'ornamental_grass'
  | 'vine_trellis'
  | 'scandi_fence';

export interface GardenItem {
  id: string;
  type: GardenItemType;
  x: number;
  z: number;
  yaw?: number;
  /** Length in metres for linear elements such as hedges (1.0 .. 6.0 m). */
  lengthM?: number;
}

export interface GardenCatalogEntry {
  type: GardenItemType;
  category: 'tree' | 'shrub' | 'planter' | 'hedge' | 'structure';
  /** Approximate botanical height at Year 1 (newly planted) in metres. */
  year1HeightM: number;
  /** Approximate botanical height at Year 5 (established) in metres. */
  year5HeightM: number;
  /** Swatch accent color used in the Garden palette UI. */
  swatch: string;
  /** Whether this item prefers terrace or yard when auto-placed. */
  prefersTerrace?: boolean;
  /** Whether large canopy casts shadows. */
  castsShadow: boolean;
}

export const GARDEN_CATALOG: readonly GardenCatalogEntry[] = [
  { type: 'birch', category: 'tree', year1HeightM: 2.3, year5HeightM: 4.1, swatch: '#7fa668', castsShadow: true },
  { type: 'pine', category: 'tree', year1HeightM: 2.1, year5HeightM: 3.6, swatch: '#3d5e45', castsShadow: true },
  { type: 'apple_tree', category: 'tree', year1HeightM: 1.9, year5HeightM: 3.2, swatch: '#e6b8c4', castsShadow: true },
  { type: 'hedge', category: 'hedge', year1HeightM: 1.35, year5HeightM: 2.2, swatch: '#4a6f44', castsShadow: true },
  { type: 'vine_trellis', category: 'structure', year1HeightM: 2.15, year5HeightM: 2.15, swatch: '#272a2e', castsShadow: true },
  { type: 'scandi_fence', category: 'structure', year1HeightM: 2.0, year5HeightM: 2.0, swatch: '#c9a67a', castsShadow: true },
  { type: 'planter_box', category: 'planter', year1HeightM: 0.68, year5HeightM: 1.05, swatch: '#9c5a3c', prefersTerrace: true, castsShadow: false },
  { type: 'hydrangea', category: 'shrub', year1HeightM: 0.62, year5HeightM: 1.25, swatch: '#d8e3ec', castsShadow: false },
  { type: 'lavender_pot', category: 'planter', year1HeightM: 0.52, year5HeightM: 0.85, swatch: '#8b73b8', prefersTerrace: true, castsShadow: false },
  { type: 'ornamental_grass', category: 'shrub', year1HeightM: 0.58, year5HeightM: 1.2, swatch: '#b9ad78', castsShadow: false }
] as const;

export const GARDEN_ITEM_TYPES = new Set<GardenItemType>(GARDEN_CATALOG.map((c) => c.type));
export const GARDEN_GROUND_SURFACES = new Set<GardenGroundSurface>(['grid', 'lawn', 'gravel', 'stone']);

export interface GardenGrowthMetrics {
  years: number;
  /** Normalized 0..1 progress from Year 1 to Year 5 (slightly fast early growth curve). */
  progress: number;
  heightScale: number;
  canopyScale: number;
  trunkScale: number;
  foliageScale: number;
  estimatedHeightM: number;
}

/**
 * Compute realistic Nordic botanical growth scaling from Year 1 (newly planted)
 * to Year 5 (mature garden) for each plant species.
 */
export function gardenGrowthMetrics(type: GardenItemType, rawYears: number): GardenGrowthMetrics {
  const years = Math.min(5, Math.max(1, Number.isFinite(rawYears) ? rawYears : 1));
  const linear = (years - 1) / 4;
  // Slightly front-loaded organic growth curve (roots establish then vigorous years 2-4)
  const progress = Math.pow(linear, 0.88);
  const entry = GARDEN_CATALOG.find((c) => c.type === type) ?? GARDEN_CATALOG[0];
  const estimatedHeightM = Number((entry.year1HeightM + (entry.year5HeightM - entry.year1HeightM) * progress).toFixed(2));
  const heightScale = estimatedHeightM / entry.year1HeightM;

  switch (type) {
    case 'birch':
      return {
        years,
        progress,
        heightScale,
        canopyScale: 1 + progress * 0.85,
        trunkScale: 1 + progress * 0.45,
        foliageScale: 1 + progress * 0.8,
        estimatedHeightM
      };
    case 'pine':
      return {
        years,
        progress,
        heightScale,
        canopyScale: 1 + progress * 0.65,
        trunkScale: 1 + progress * 0.4,
        foliageScale: 1 + progress * 0.68,
        estimatedHeightM
      };
    case 'apple_tree':
      return {
        years,
        progress,
        heightScale,
        canopyScale: 1 + progress * 0.8,
        trunkScale: 1 + progress * 0.4,
        foliageScale: 1 + progress * 0.78,
        estimatedHeightM
      };
    case 'hedge':
      return {
        years,
        progress,
        heightScale,
        canopyScale: 1 + progress * 0.42,
        trunkScale: 1,
        foliageScale: 1 + progress * 0.45,
        estimatedHeightM
      };
    case 'planter_box':
    case 'lavender_pot':
    case 'vine_trellis':
      return {
        years,
        progress,
        heightScale: 1,
        canopyScale: 1 + progress * 0.55,
        trunkScale: 1,
        foliageScale: 0.72 + progress * 0.88,
        estimatedHeightM
      };
    case 'scandi_fence':
      return {
        years,
        progress,
        heightScale: 1,
        canopyScale: 1,
        trunkScale: 1,
        foliageScale: 1,
        estimatedHeightM
      };
    default:
      return {
        years,
        progress,
        heightScale,
        canopyScale: 1 + progress * 0.65,
        trunkScale: 1,
        foliageScale: 1 + progress * 0.65,
        estimatedHeightM
      };
  }
}

// Shared low-overhead botanical material palette (reused across all placed plants)
const GARDEN_MATS = {
  birchBark: new THREE.MeshStandardMaterial({ color: '#e9e4d9', roughness: 0.88, metalness: 0.02 }),
  birchMark: new THREE.MeshStandardMaterial({ color: '#3b3732', roughness: 0.92, metalness: 0.02 }),
  pineBark: new THREE.MeshStandardMaterial({ color: '#6b4d38', roughness: 0.9, metalness: 0.02 }),
  appleBark: new THREE.MeshStandardMaterial({ color: '#5c4636', roughness: 0.9, metalness: 0.02 }),
  birchLeaf: new THREE.MeshStandardMaterial({ color: '#7ea863', roughness: 0.82, metalness: 0.01 }),
  birchLeafLight: new THREE.MeshStandardMaterial({ color: '#9ac079', roughness: 0.8, metalness: 0.01 }),
  pineNeedle: new THREE.MeshStandardMaterial({ color: '#3b5c43', roughness: 0.84, metalness: 0.02 }),
  pineNeedleDark: new THREE.MeshStandardMaterial({ color: '#2e4a35', roughness: 0.86, metalness: 0.02 }),
  appleLeaf: new THREE.MeshStandardMaterial({ color: '#648b52', roughness: 0.82, metalness: 0.01 }),
  blossom: new THREE.MeshStandardMaterial({ color: '#f3d5dd', roughness: 0.75, metalness: 0.0 }),
  hedgeLeaf: new THREE.MeshStandardMaterial({ color: '#466a40', roughness: 0.86, metalness: 0.01 }),
  hedgeLeafTop: new THREE.MeshStandardMaterial({ color: '#557d4d', roughness: 0.84, metalness: 0.01 }),
  corten: new THREE.MeshStandardMaterial({ color: '#9c5234', roughness: 0.78, metalness: 0.18 }),
  soil: new THREE.MeshStandardMaterial({ color: '#43352b', roughness: 0.96, metalness: 0.0 }),
  herbGreen: new THREE.MeshStandardMaterial({ color: '#6b9454', roughness: 0.82, metalness: 0.01 }),
  herbSage: new THREE.MeshStandardMaterial({ color: '#84a379', roughness: 0.82, metalness: 0.01 }),
  hydrangeaLeaf: new THREE.MeshStandardMaterial({ color: '#537a49', roughness: 0.82, metalness: 0.01 }),
  hydrangeaBloom: new THREE.MeshStandardMaterial({ color: '#e4edf5', roughness: 0.75, metalness: 0.0 }),
  hydrangeaBloomPink: new THREE.MeshStandardMaterial({ color: '#e8d7e4', roughness: 0.75, metalness: 0.0 }),
  stonePot: new THREE.MeshStandardMaterial({ color: '#706c66', roughness: 0.86, metalness: 0.05 }),
  lavenderStem: new THREE.MeshStandardMaterial({ color: '#6f8569', roughness: 0.85, metalness: 0.0 }),
  lavenderBloom: new THREE.MeshStandardMaterial({ color: '#846cb5', roughness: 0.78, metalness: 0.0 }),
  grassBase: new THREE.MeshStandardMaterial({ color: '#87985d', roughness: 0.86, metalness: 0.0 }),
  grassPlume: new THREE.MeshStandardMaterial({ color: '#c7bb8c', roughness: 0.82, metalness: 0.0 }),
  blackTimber: new THREE.MeshStandardMaterial({ color: '#232629', roughness: 0.72, metalness: 0.08 }),
  rebarRust: new THREE.MeshStandardMaterial({ color: '#8a4a2d', roughness: 0.82, metalness: 0.35 }),
  whiteGravel: new THREE.MeshStandardMaterial({ color: '#e4e2dc', roughness: 0.94, metalness: 0.01 }),
  vineLeaf: new THREE.MeshStandardMaterial({ color: '#5f8f41', roughness: 0.8, metalness: 0.01 }),
  vineLeafLight: new THREE.MeshStandardMaterial({ color: '#7db054', roughness: 0.78, metalness: 0.01 }),
  fenceSlat: new THREE.MeshStandardMaterial({ color: '#cfa97c', roughness: 0.78, metalness: 0.02 }),
  fenceSlatAlt: new THREE.MeshStandardMaterial({ color: '#c39c6f', roughness: 0.8, metalness: 0.02 })
};

function addShadowFlag(mesh: THREE.Mesh, cast: boolean) {
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Build a lightweight, low-poly stylized Nordic plant, tree, hedge, or planter group
 * scaled smoothly for the selected 1..5 year growth projection.
 */
export function buildGardenItemModel(item: GardenItem, growthYears: number): THREE.Group {
  const group = new THREE.Group();
  group.name = `garden_${item.type}`;
  group.userData.gardenItemId = item.id;
  group.userData.gardenItemType = item.type;

  const g = gardenGrowthMetrics(item.type, growthYears);

  if (item.type === 'birch') {
    const trunkH = 1.45 * g.heightScale;
    const rBot = 0.052 * g.trunkScale;
    const rTop = 0.026 * g.trunkScale;
    const trunk = addShadowFlag(
      new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, trunkH, 7), GARDEN_MATS.birchBark),
      true
    );
    trunk.position.y = trunkH / 2;
    group.add(trunk);

    // Subtle dark birch bark bands
    for (let i = 0; i < 3; i++) {
      const bandY = trunkH * (0.24 + i * 0.23);
      const bandR = rBot + (rTop - rBot) * (bandY / trunkH) + 0.002;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(bandR, bandR, 0.035, 7), GARDEN_MATS.birchMark);
      band.position.y = bandY;
      group.add(band);
    }

    // Airy multi-cluster silver birch canopy
    const canopyBaseY = trunkH * 0.88;
    const c = g.canopyScale;
    const clusters: [number, number, number, number, THREE.Material][] = [
      [0, canopyBaseY + 0.58 * g.heightScale, 0, 0.52 * c, GARDEN_MATS.birchLeaf],
      [-0.24 * c, canopyBaseY + 0.36 * g.heightScale, 0.16 * c, 0.36 * c, GARDEN_MATS.birchLeafLight],
      [0.25 * c, canopyBaseY + 0.42 * g.heightScale, -0.14 * c, 0.38 * c, GARDEN_MATS.birchLeaf],
      [0.05 * c, canopyBaseY + 0.82 * g.heightScale, 0.06 * c, 0.34 * c, GARDEN_MATS.birchLeafLight]
    ];
    for (const [cx, cy, cz, radius, mat] of clusters) {
      const puff = addShadowFlag(new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 1), mat), true);
      puff.scale.set(1, 1.15, 1);
      puff.position.set(cx, cy, cz);
      group.add(puff);
    }
  } else if (item.type === 'pine') {
    const trunkH = 1.05 * g.heightScale;
    const trunk = addShadowFlag(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.04 * g.trunkScale, 0.072 * g.trunkScale, trunkH, 7),
        GARDEN_MATS.pineBark
      ),
      true
    );
    trunk.position.y = trunkH / 2;
    group.add(trunk);

    // Tiered Nordic Scots pine / spruce cones
    const tiers = [
      { y: trunkH * 0.72, r: 0.62 * g.canopyScale, h: 0.82 * g.heightScale, mat: GARDEN_MATS.pineNeedleDark },
      { y: trunkH * 0.72 + 0.48 * g.heightScale, r: 0.48 * g.canopyScale, h: 0.72 * g.heightScale, mat: GARDEN_MATS.pineNeedle },
      { y: trunkH * 0.72 + 0.92 * g.heightScale, r: 0.32 * g.canopyScale, h: 0.6 * g.heightScale, mat: GARDEN_MATS.pineNeedleDark }
    ];
    for (const tier of tiers) {
      const cone = addShadowFlag(new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 7), tier.mat), true);
      cone.position.y = tier.y + tier.h / 2;
      group.add(cone);
    }
  } else if (item.type === 'apple_tree') {
    const trunkH = 1.1 * g.heightScale;
    const trunk = addShadowFlag(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.038 * g.trunkScale, 0.065 * g.trunkScale, trunkH, 7),
        GARDEN_MATS.appleBark
      ),
      true
    );
    trunk.position.y = trunkH / 2;
    group.add(trunk);

    const c = g.canopyScale;
    const crownY = trunkH + 0.38 * g.heightScale;
    const crown = addShadowFlag(
      new THREE.Mesh(new THREE.IcosahedronGeometry(0.56 * c, 1), GARDEN_MATS.appleLeaf),
      true
    );
    crown.scale.set(1.12, 0.88, 1.08);
    crown.position.y = crownY;
    group.add(crown);

    // Soft Nordic spring apple blossom accents
    const blossoms: [number, number, number, number][] = [
      [-0.32 * c, crownY + 0.14 * c, 0.24 * c, 0.21 * c],
      [0.3 * c, crownY + 0.08 * c, 0.22 * c, 0.19 * c],
      [0.08 * c, crownY + 0.28 * c, -0.25 * c, 0.22 * c],
      [-0.2 * c, crownY - 0.05 * c, -0.26 * c, 0.17 * c]
    ];
    for (const [bx, by, bz, br] of blossoms) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 1), GARDEN_MATS.blossom);
      puff.position.set(bx, by, bz);
      group.add(puff);
    }
  } else if (item.type === 'hedge') {
    const len = Math.min(6.0, Math.max(1.0, item.lengthM ?? 2.4));
    const h = g.estimatedHeightM;
    const depth = 0.54 + g.progress * 0.08;
    const bodyHeight = h * 0.88;
    const base = addShadowFlag(new THREE.Mesh(new THREE.BoxGeometry(len, bodyHeight, depth), GARDEN_MATS.hedgeLeaf), true);
    base.position.y = bodyHeight / 2;
    group.add(base);

    const crown = addShadowFlag(
      new THREE.Mesh(new THREE.BoxGeometry(len - 0.08, h * 0.14, depth * 0.9), GARDEN_MATS.hedgeLeafTop),
      true
    );
    crown.position.y = h * 0.93;
    group.add(crown);

    const columns = Math.max(3, Math.ceil(len / 0.4));
    const rows = Math.max(4, Math.ceil(h / 0.34));
    const foliage = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.18, 0),
      GARDEN_MATS.hedgeLeafTop,
      columns * rows * 2 + columns
    );
    const dummy = new THREE.Object3D();
    const tints = [0xffffff, 0xdce8d3, 0xc8d9bf, 0xe9eee3].map((hex) => new THREE.Color(hex));
    let instance = 0;
    for (let row = 0; row < rows; row++) {
      const y = 0.14 + (row / (rows - 1)) * (h - 0.18);
      for (let column = 0; column < columns; column++) {
        const x = -len / 2 + ((column + 0.5) / columns) * len;
        for (const [side, sign] of [-1, 1].entries()) {
          dummy.position.set(x + (row % 2 ? 0.06 : 0), y, sign * depth * 0.28);
          dummy.rotation.set(0, (column % 3) * 0.18, 0);
          dummy.scale.set(0.9 + (column % 2) * 0.18, 0.95 + (row % 2) * 0.12, 0.78);
          dummy.updateMatrix();
          foliage.setMatrixAt(instance, dummy.matrix);
          foliage.setColorAt(instance, tints[(column + row * 2 + side) % tints.length]);
          instance++;
        }
      }
    }
    for (let column = 0; column < columns; column++) {
      const x = -len / 2 + ((column + 0.5) / columns) * len;
      dummy.position.set(x, h - 0.02, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.1, 0.48 + (column % 2) * 0.12, 1.25);
      dummy.updateMatrix();
      foliage.setMatrixAt(instance, dummy.matrix);
      foliage.setColorAt(instance, tints[(column + 1) % tints.length]);
      instance++;
    }
    foliage.instanceMatrix.needsUpdate = true;
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    group.add(foliage);
  } else if (item.type === 'planter_box') {
    // Corten steel raised planter box (1.35 × 0.52 × 0.48 m) with growing herbs/greens inside
    const boxW = 1.35;
    const boxH = 0.48;
    const boxD = 0.52;
    const box = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), GARDEN_MATS.corten);
    box.position.y = boxH / 2;
    box.receiveShadow = true;
    group.add(box);

    const soil = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.06, 0.04, boxD - 0.06), GARDEN_MATS.soil);
    soil.position.y = boxH - 0.01;
    group.add(soil);

    const f = g.foliageScale;
    const tufts: [number, number, number, THREE.Material][] = [
      [-0.42, 0.04, 0.18, GARDEN_MATS.herbGreen],
      [-0.14, -0.05, 0.2, GARDEN_MATS.herbSage],
      [0.15, 0.05, 0.19, GARDEN_MATS.herbGreen],
      [0.43, -0.03, 0.17, GARDEN_MATS.herbSage]
    ];
    for (const [tx, tz, tr, mat] of tufts) {
      const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(tr * f, 1), mat);
      plant.scale.set(1.05, 1.25, 1.0);
      plant.position.set(tx, boxH + tr * f * 0.72, tz);
      group.add(plant);
    }
  } else if (item.type === 'hydrangea') {
    const f = g.foliageScale;
    const baseR = 0.34 * f;
    const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(baseR, 1), GARDEN_MATS.hydrangeaLeaf);
    foliage.scale.set(1.2, 0.85, 1.15);
    foliage.position.y = baseR * 0.75;
    group.add(foliage);

    const blooms: [number, number, number, THREE.Material][] = [
      [-0.18 * f, baseR * 1.18, 0.14 * f, GARDEN_MATS.hydrangeaBloom],
      [0.19 * f, baseR * 1.12, 0.12 * f, GARDEN_MATS.hydrangeaBloomPink],
      [0.02 * f, baseR * 1.32, -0.14 * f, GARDEN_MATS.hydrangeaBloom],
      [-0.14 * f, baseR * 0.96, -0.18 * f, GARDEN_MATS.hydrangeaBloomPink],
      [0.16 * f, baseR * 0.92, -0.15 * f, GARDEN_MATS.hydrangeaBloom]
    ];
    for (const [bx, by, bz, mat] of blooms) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115 * f, 1), mat);
      b.position.set(bx, by, bz);
      group.add(b);
    }
  } else if (item.type === 'lavender_pot') {
    const potH = 0.36;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.15, potH, 10), GARDEN_MATS.stonePot);
    pot.position.y = potH / 2;
    pot.receiveShadow = true;
    group.add(pot);

    const f = g.foliageScale;
    const mound = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 * f, 1), GARDEN_MATS.lavenderStem);
    mound.scale.set(1.1, 0.82, 1.1);
    mound.position.y = potH + 0.1 * f;
    group.add(mound);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = 0.085 * f;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032 * f, 0.22 * f, 5), GARDEN_MATS.lavenderBloom);
      spike.position.set(Math.cos(a) * r, potH + 0.22 * f, Math.sin(a) * r);
      spike.rotation.z = -Math.cos(a) * 0.22;
      spike.rotation.x = Math.sin(a) * 0.22;
      group.add(spike);
    }
  } else if (item.type === 'ornamental_grass') {
    const f = g.foliageScale;
    const base = new THREE.Mesh(new THREE.ConeGeometry(0.26 * f, 0.42 * f, 7), GARDEN_MATS.grassBase);
    base.position.y = 0.21 * f;
    group.add(base);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const r = 0.09 * f;
      const stalkH = (0.48 + (i % 2) * 0.14) * f;
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.042 * f, stalkH, 5), GARDEN_MATS.grassPlume);
      plume.position.set(Math.cos(a) * r, 0.28 * f + stalkH * 0.45, Math.sin(a) * r);
      plume.rotation.z = -Math.cos(a) * 0.28;
      plume.rotation.x = Math.sin(a) * 0.28;
      group.add(plume);
    }
  } else if (item.type === 'vine_trellis') {
    // Corten steel gravel bed (2.4 x 0.86 m) + matte-black timber portal (2.15 m tall)
    // with 4 rusted rebar trellis wires, climbing grapevine (grows Year 1..5), and end lavender tufts
    const bedW = 2.4;
    const bedD = 0.86;
    const bedH = 0.14;
    const rimT = 0.035;

    // 4 Corten edging rails + light-grey decorative gravel fill
    const frontRim = new THREE.Mesh(new THREE.BoxGeometry(bedW, bedH, rimT), GARDEN_MATS.corten);
    frontRim.position.set(0, bedH / 2, bedD / 2 - rimT / 2);
    const backRim = new THREE.Mesh(new THREE.BoxGeometry(bedW, bedH, rimT), GARDEN_MATS.corten);
    backRim.position.set(0, bedH / 2, -bedD / 2 + rimT / 2);
    const leftRim = new THREE.Mesh(new THREE.BoxGeometry(rimT, bedH, bedD - rimT * 2), GARDEN_MATS.corten);
    leftRim.position.set(-bedW / 2 + rimT / 2, bedH / 2, 0);
    const rightRim = new THREE.Mesh(new THREE.BoxGeometry(rimT, bedH, bedD - rimT * 2), GARDEN_MATS.corten);
    rightRim.position.set(bedW / 2 - rimT / 2, bedH / 2, 0);
    const gravel = new THREE.Mesh(
      new THREE.BoxGeometry(bedW - rimT * 2, bedH - 0.02, bedD - rimT * 2),
      GARDEN_MATS.whiteGravel
    );
    gravel.position.y = (bedH - 0.02) / 2;
    gravel.receiveShadow = true;
    group.add(frontRim, backRim, leftRim, rightRim, gravel);

    // Matte-black timber portal frame (two 95x95 mm posts + top header beam)
    const portalH = 2.15;
    const portalSpan = 1.66;
    const postSize = 0.095;
    for (const sign of [-1, 1]) {
      const post = addShadowFlag(
        new THREE.Mesh(new THREE.BoxGeometry(postSize, portalH, postSize), GARDEN_MATS.blackTimber),
        true
      );
      post.position.set(sign * (portalSpan / 2), portalH / 2, 0);
      group.add(post);
    }
    const lintel = addShadowFlag(
      new THREE.Mesh(new THREE.BoxGeometry(portalSpan + postSize, 0.11, postSize * 0.85), GARDEN_MATS.blackTimber),
      true
    );
    lintel.position.set(0, portalH - 0.055, 0);
    group.add(lintel);

    // 4 horizontal rusted iron rebar trellis bars
    const wireYs = [0.55, 0.96, 1.37, 1.78];
    for (const wy of wireYs) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, portalSpan - postSize * 0.4, 6),
        GARDEN_MATS.rebarRust
      );
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, wy, 0);
      group.add(bar);
    }

    // Climbing grapevine in the center — grows from low Year 1 shoots up to a full lush Year 5 trellis wall
    const vineReachY = 0.78 + g.progress * 1.18; // ~0.78 m at Year 1 -> ~1.96 m at Year 5
    const vineSpreadX = 0.45 + g.progress * 0.34;
    const mainStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.024, vineReachY * 0.85, 6),
      GARDEN_MATS.appleBark
    );
    mainStem.position.set(0, bedH + (vineReachY * 0.85) / 2, 0);
    group.add(mainStem);

    const clusterRows = 2 + Math.round(g.progress * 3); // 2 rows at Year 1 -> 5 rows at Year 5
    for (let r = 0; r < clusterRows; r++) {
      const frac = (r + 0.5) / clusterRows;
      const cy = bedH + 0.18 + frac * (vineReachY - 0.18);
      const cols = r === 0 ? 3 : 3 + Math.round(g.progress * 2);
      for (let c = 0; c < cols; c++) {
        const cx = ((c / Math.max(1, cols - 1)) - 0.5) * 2 * vineSpreadX * (0.85 + (r % 2) * 0.15);
        const cz = ((c + r) % 2 === 0 ? 1 : -1) * 0.06;
        const rad = (0.11 + g.progress * 0.055) * (0.85 + ((c * 7 + r * 3) % 4) * 0.09);
        const leaf = addShadowFlag(
          new THREE.Mesh(
            new THREE.IcosahedronGeometry(rad, 0),
            (c + r) % 2 === 0 ? GARDEN_MATS.vineLeaf : GARDEN_MATS.vineLeafLight
          ),
          g.progress > 0.3
        );
        leaf.scale.set(1.25, 0.95, 0.65);
        leaf.position.set(cx, cy, cz);
        group.add(leaf);
      }
    }

    // Lavender tufts tucked at both ends of the gravel bed (just like the reference photo)
    const lavScale = 0.72 + g.progress * 0.55;
    for (const endSign of [-1, 1]) {
      const lx = endSign * (portalSpan / 2 + 0.17);
      const mound = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 * lavScale, 1), GARDEN_MATS.lavenderStem);
      mound.scale.set(1.0, 0.75, 1.35);
      mound.position.set(lx, bedH + 0.07 * lavScale, 0);
      group.add(mound);
      for (let s = -1; s <= 1; s++) {
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.022 * lavScale, 0.18 * lavScale, 5),
          GARDEN_MATS.lavenderBloom
        );
        spike.position.set(lx + (s === 0 ? 0.02 : -0.02), bedH + 0.18 * lavScale, s * 0.09);
        group.add(spike);
      }
    }
  } else if (item.type === 'scandi_fence') {
    // 2.0 m high Scandinavian horizontal slatted privacy fence with matte-black posts & top cap
    const len = Math.min(6.0, Math.max(1.0, item.lengthM ?? 2.4));
    const fenceH = 2.0;
    const postSize = 0.085;
    const bayCount = Math.max(1, Math.ceil(len / 2.2));
    for (let i = 0; i <= bayCount; i++) {
      const px = -len / 2 + (len / bayCount) * i;
      const post = addShadowFlag(
        new THREE.Mesh(new THREE.BoxGeometry(postSize, fenceH, postSize), GARDEN_MATS.blackTimber),
        true
      );
      post.position.set(px, fenceH / 2, 0);
      group.add(post);
    }

    // Clean matte-black top cap rail
    const topCap = addShadowFlag(
      new THREE.Mesh(new THREE.BoxGeometry(len + postSize, 0.036, postSize + 0.015), GARDEN_MATS.blackTimber),
      true
    );
    topCap.position.set(0, fenceH + 0.018, 0);
    group.add(topCap);

    // Warm Nordic horizontal timber slats (68 mm slat + 22 mm shadow gap) from 0.08 m up to 1.96 m
    const slatH = 0.068;
    const slatPitch = 0.092;
    const slatStart = 0.08;
    const slatCount = Math.floor((fenceH - slatStart - 0.04) / slatPitch);
    const slatGeo = new THREE.BoxGeometry(len - 0.02, slatH, 0.024);
    for (let s = 0; s < slatCount; s++) {
      const sy = slatStart + s * slatPitch + slatH / 2;
      const slat = addShadowFlag(
        new THREE.Mesh(slatGeo, s % 2 === 0 ? GARDEN_MATS.fenceSlat : GARDEN_MATS.fenceSlatAlt),
        true
      );
      slat.position.set(0, sy, 0);
      group.add(slat);
    }
  }

  return group;
}

/** Nominal linear span along local X axis for end-to-end snapping. */
export function gardenItemSpanM(item: Pick<GardenItem, 'type' | 'lengthM'>): number {
  if (item.type === 'scandi_fence') return Math.min(6, Math.max(1, item.lengthM ?? 2.4));
  if (item.type === 'hedge') return Math.min(6, Math.max(1, item.lengthM ?? 2.4));
  if (item.type === 'vine_trellis') return 2.4;
  if (item.type === 'planter_box') return 1.35;
  return 0;
}

/**
 * Compute an auto-aligned placement for a newly added garden item when similar
 * items are already placed (e.g. extending a fence or hedge seamlessly end-to-end).
 * Returns null if no existing anchor applies so default yard/terrace placement is used.
 */
export function nextAlignedGardenPlacement(args: {
  type: GardenItemType;
  lengthM?: number;
  existing: readonly GardenItem[];
  selectedId?: string | null;
  plotBounds: ClampedHouseInPlot;
}): { x: number; z: number; yaw: number } | null {
  const { type, lengthM, existing, selectedId, plotBounds } = args;
  const newSpan = gardenItemSpanM({ type, lengthM });
  if (newSpan <= 0 || existing.length === 0) return null;

  // Prefer the selected item if it matches (or is another linear fence/hedge), else most recent matching item
  const isLinearBarrier = (t: GardenItemType) => t === 'scandi_fence' || t === 'hedge';
  const anchor =
    existing.find((it) => it.id === selectedId && (it.type === type || (isLinearBarrier(type) && isLinearBarrier(it.type))))
    ?? [...existing].reverse().find((it) => it.type === type)
    ?? (isLinearBarrier(type) ? [...existing].reverse().find((it) => isLinearBarrier(it.type)) : undefined);
  if (!anchor) return null;

  const anchorSpan = gardenItemSpanM(anchor);
  if (anchorSpan <= 0) return null;

  const yaw = anchor.yaw ?? 0;
  const dirX = Math.cos(yaw);
  const dirZ = -Math.sin(yaw);
  const gap = type === 'planter_box' || type === 'vine_trellis' ? 0.25 : 0;
  const step = anchorSpan / 2 + newSpan / 2 + gap;

  const inPlot = (cx: number, cz: number) =>
    cx >= plotBounds.minLocalX + 0.35
    && cx <= plotBounds.maxLocalX - 0.35
    && cz >= plotBounds.minLocalZ + 0.35
    && cz <= plotBounds.maxLocalZ - 0.35;

  const occupied = (cx: number, cz: number) =>
    existing.some((it) => Math.hypot(it.x - cx, it.z - cz) < 0.45);

  // Try continuing straight forward (+1), then opposite end (-1), then turning a 90° corner
  for (const sign of [1, -1]) {
    const cx = Math.round((anchor.x + dirX * step * sign) * 100) / 100;
    const cz = Math.round((anchor.z + dirZ * step * sign) * 100) / 100;
    if (inPlot(cx, cz) && !occupied(cx, cz)) {
      return { x: cx, z: cz, yaw };
    }
  }

  // Try a clean 90° corner off the forward end
  for (const turn of [Math.PI / 2, -Math.PI / 2]) {
    const cornerYaw = yaw + turn;
    const endX = anchor.x + dirX * (anchorSpan / 2);
    const endZ = anchor.z + dirZ * (anchorSpan / 2);
    const cx = Math.round((endX + Math.cos(cornerYaw) * (newSpan / 2)) * 100) / 100;
    const cz = Math.round((endZ - Math.sin(cornerYaw) * (newSpan / 2)) * 100) / 100;
    if (inPlot(cx, cz) && !occupied(cx, cz)) {
      return { x: cx, z: cz, yaw: cornerYaw };
    }
  }

  return null;
}

/**
 * Snap a dragged garden item cleanly to already-placed items:
 * - Linear items (fences, hedges, trellises, planters) snap end-to-end (straight or 90° corner).
 * - All items softly align along shared X or Z axes with nearby placed objects.
 */
export function snapGardenItemPosition(args: {
  moving: Pick<GardenItem, 'id' | 'type' | 'yaw' | 'lengthM'>;
  rawX: number;
  rawZ: number;
  others: readonly GardenItem[];
  endSnapDistM?: number;
  axisSnapDistM?: number;
}): { x: number; z: number; yaw: number; snapped: boolean } {
  const { moving, rawX, rawZ, others } = args;
  const endSnapDist = args.endSnapDistM ?? 0.55;
  const axisSnapDist = args.axisSnapDistM ?? 0.28;
  const curYaw = moving.yaw ?? 0;
  const mySpan = gardenItemSpanM(moving);

  // 1. End-to-end snapping for linear barriers/structures (fences, hedges, trellises, planter boxes)
  if (mySpan > 0) {
    let bestDist = endSnapDist;
    let bestSnap: { x: number; z: number; yaw: number } | null = null;
    const myDirX = Math.cos(curYaw);
    const myDirZ = -Math.sin(curYaw);

    for (const other of others) {
      if (other.id === moving.id) continue;
      const otherSpan = gardenItemSpanM(other);
      if (otherSpan <= 0) continue;

      const oYaw = other.yaw ?? 0;
      const oDirX = Math.cos(oYaw);
      const oDirZ = -Math.sin(oYaw);

      // Check whether moving item is roughly parallel or roughly perpendicular to `other`
      const parallelDot = Math.abs(myDirX * oDirX + myDirZ * oDirZ);
      const isPerp = parallelDot < 0.35;

      if (!isPerp) {
        // Straight end-to-end continuation aligning both position and yaw
        const step = otherSpan / 2 + mySpan / 2;
        for (const sign of [1, -1]) {
          const cx = other.x + oDirX * step * sign;
          const cz = other.z + oDirZ * step * sign;
          const d = Math.hypot(rawX - cx, rawZ - cz);
          if (d < bestDist) {
            bestDist = d;
            bestSnap = { x: cx, z: cz, yaw: oYaw };
          }
        }
      } else {
        // Clean 90° corner joint: snap either endpoint of `moving` to either endpoint of `other`
        const snapYaw = oYaw + (Math.sin(curYaw - oYaw) >= 0 ? Math.PI / 2 : -Math.PI / 2);
        const sDirX = Math.cos(snapYaw);
        const sDirZ = -Math.sin(snapYaw);
        for (const oSign of [1, -1]) {
          const jx = other.x + oDirX * (otherSpan / 2) * oSign;
          const jz = other.z + oDirZ * (otherSpan / 2) * oSign;
          for (const mSign of [1, -1]) {
            const cx = jx - sDirX * (mySpan / 2) * mSign;
            const cz = jz - sDirZ * (mySpan / 2) * mSign;
            const d = Math.hypot(rawX - cx, rawZ - cz);
            if (d < bestDist) {
              bestDist = d;
              bestSnap = { x: cx, z: cz, yaw: snapYaw };
            }
          }
        }
      }
    }

    if (bestSnap) {
      return {
        x: Math.round(bestSnap.x * 100) / 100,
        z: Math.round(bestSnap.z * 100) / 100,
        yaw: bestSnap.yaw,
        snapped: true
      };
    }
  }

  // 2. Soft X / Z axis alignment with any nearby placed garden object
  let bestDx = axisSnapDist;
  let bestDz = axisSnapDist;
  let snapX = rawX;
  let snapZ = rawZ;
  let snapped = false;

  for (const other of others) {
    if (other.id === moving.id) continue;
    const dx = Math.abs(rawX - other.x);
    if (dx < bestDx) {
      bestDx = dx;
      snapX = other.x;
      snapped = true;
    }
    const dz = Math.abs(rawZ - other.z);
    if (dz < bestDz) {
      bestDz = dz;
      snapZ = other.z;
      snapped = true;
    }
  }

  return {
    x: Math.round(snapX * 100) / 100,
    z: Math.round(snapZ * 100) / 100,
    yaw: curYaw,
    snapped
  };
}

/**
 * Build an optional ground plot surface (lawn, crushed gravel, or architectural stone)
 * sized to the configured garden plot. Returns null for 'grid' so the default grid remains visible.
 */
export function buildGardenGroundMesh(
  surface: GardenGroundSurface,
  houseWidthM: number,
  houseDepthM: number,
  plot?: Partial<GardenPlotConfig> | null
): THREE.Mesh | null {
  if (surface === 'grid') return null;

  const clamped = clampHouseInPlot(plot, houseWidthM, houseDepthM);
  const geo = new THREE.PlaneGeometry(clamped.widthM, clamped.depthM);
  geo.rotateX(-Math.PI / 2);

  let mat: THREE.MeshStandardMaterial;
  if (surface === 'lawn') {
    mat = new THREE.MeshStandardMaterial({
      color: '#739458',
      roughness: 0.94,
      metalness: 0.0
    });
  } else if (surface === 'gravel') {
    mat = new THREE.MeshStandardMaterial({
      color: '#c9c2b6',
      roughness: 0.96,
      metalness: 0.02
    });
  } else {
    mat = new THREE.MeshStandardMaterial({
      color: '#b7b9bc',
      roughness: 0.85,
      metalness: 0.04
    });
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(-clamped.houseX, -0.012, -clamped.houseZ);
  mesh.receiveShadow = true;
  mesh.name = `garden_ground_${surface}`;
  return mesh;
}

/**
 * Build the complete 3D garden plot (ground surface + crisp architectural property-line border)
 * positioned so the house sits at (plot.houseX, plot.houseZ) inside the garden.
 */
export function buildGardenPlotGroup(
  surface: GardenGroundSurface,
  houseWidthM: number,
  houseDepthM: number,
  plot?: Partial<GardenPlotConfig> | null,
  showBorder = true
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'garden_plot';
  const clamped = clampHouseInPlot(plot, houseWidthM, houseDepthM);

  const ground = buildGardenGroundMesh(surface, houseWidthM, houseDepthM, clamped);
  if (ground) {
    group.add(ground);
  }

  if (showBorder || surface !== 'grid') {
    const borderMat = new THREE.LineBasicMaterial({
      color: surface === 'lawn' ? '#3f5f32' : '#475569',
      transparent: true,
      opacity: 0.72
    });
    const hw = clamped.widthM / 2;
    const hd = clamped.depthM / 2;
    const pts = [
      new THREE.Vector3(-hw, 0.015, -hd),
      new THREE.Vector3(hw, 0.015, -hd),
      new THREE.Vector3(hw, 0.015, hd),
      new THREE.Vector3(-hw, 0.015, hd),
      new THREE.Vector3(-hw, 0.015, -hd)
    ];
    const borderGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const border = new THREE.Line(borderGeo, borderMat);
    border.position.set(-clamped.houseX, 0, -clamped.houseZ);
    border.name = 'garden_plot_border';
    group.add(border);
  }

  return group;
}
