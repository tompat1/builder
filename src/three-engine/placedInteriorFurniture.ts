export interface PlacedInteriorFurniture {
  id: string;
  type: 'modern_armchair';
  x: number;
  z: number;
  yaw: number;
}

export function acceptPlacedInteriorFurniture(value: unknown): PlacedInteriorFurniture[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((raw): PlacedInteriorFurniture[] => {
    if (!raw || typeof raw !== 'object') return [];
    const item = raw as Partial<PlacedInteriorFurniture>;
    if (typeof item.id !== 'string' || seen.has(item.id) || item.type !== 'modern_armchair'
      || !Number.isFinite(item.x) || !Number.isFinite(item.z)) return [];
    seen.add(item.id);
    return [{ id: item.id, type: 'modern_armchair', x: Number(item.x), z: Number(item.z), yaw: Number.isFinite(item.yaw) ? Number(item.yaw) : 0 }];
  });
}
