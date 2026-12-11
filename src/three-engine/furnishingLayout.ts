import type { RoomBounds } from './roomWalls';

export type FurnitureWall = 'back' | 'left' | 'right' | 'front';
export type FurniturePlacement = {
  x: number;
  z: number;
  yaw: number;
  wall: FurnitureWall;
  footprint: RoomBounds;
};

export const furnitureOverlap = (a: RoomBounds, b: RoomBounds) =>
  a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

export function centerFurnitureBoundsAtX(bounds: RoomBounds, centerX: number): RoomBounds {
  const offset = centerX - (bounds.minX + bounds.maxX) / 2;
  return {
    ...bounds,
    minX: bounds.minX + offset,
    maxX: bounds.maxX + offset
  };
}

/** Search along the walls for a real furniture footprint and a clear aisle in front. */
export function findWallFurniture(
  bounds: RoomBounds,
  obstacles: RoomBounds[],
  width: number,
  depth: number,
  aisle: number,
  walls: readonly FurnitureWall[] = ['back', 'left', 'right', 'front'],
  fits?: (placement: FurniturePlacement) => boolean
): FurniturePlacement | null {
  for (const wall of walls) {
    const side = wall === 'left' || wall === 'right';
    const alongMin = side ? bounds.minZ : bounds.minX;
    const alongMax = side ? bounds.maxZ : bounds.maxX;
    const intoMin = side ? bounds.minX : bounds.minZ;
    const intoMax = side ? bounds.maxX : bounds.maxZ;
    if (alongMax - alongMin < width || intoMax - intoMin < depth + aisle) continue;

    const from = alongMin + width / 2;
    const to = alongMax - width / 2;
    const steps = Math.ceil((to - from) / 0.1);
    const positions = [(from + to) / 2];
    for (let i = 0; i <= steps; i++) positions.push(from + (to - from) * i / Math.max(1, steps));
    const forward = wall === 'back' || wall === 'left';
    const into = forward ? intoMin + depth / 2 : intoMax - depth / 2;
    const yaw = wall === 'left' ? Math.PI / 2 : wall === 'right' ? -Math.PI / 2 : wall === 'front' ? Math.PI : 0;
    for (const along of positions) {
      const x = side ? into : along;
      const z = side ? along : into;
      const hx = (side ? depth : width) / 2;
      const hz = (side ? width : depth) / 2;
      const footprint = { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz };
      const clearance = { ...footprint };
      if (wall === 'left') clearance.maxX += aisle;
      if (wall === 'right') clearance.minX -= aisle;
      if (wall === 'back') clearance.maxZ += aisle;
      if (wall === 'front') clearance.minZ -= aisle;
      const placement = { x, z, yaw, wall, footprint };
      if (obstacles.every((obstacle) => !furnitureOverlap(clearance, obstacle)) && (!fits || fits(placement))) return placement;
    }
  }
  return null;
}
