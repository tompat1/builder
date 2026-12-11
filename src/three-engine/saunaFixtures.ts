export interface SaunaBenchSlat {
  centre: number;
  depth: number;
}

export function saunaBenchSlatLayout(
  innerEdge: number,
  depth: number,
  preferredPlankDepth = 0.075,
  gap = 0.012
): SaunaBenchSlat[] {
  const count = Math.max(4, Math.floor((depth + gap) / (preferredPlankDepth + gap)));
  const plankDepth = (depth - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, index) => ({
    centre: innerEdge + plankDepth / 2 + index * (plankDepth + gap),
    depth: plankDepth
  }));
}

export type SaunaDoorNormal = 'x' | 'z';

/**
 * House wall doors normally swing toward local +Z (outside). A sauna attached
 * to that wall occupies the outside space, so its connecting door must use the
 * opposite sweep and open back into the house instead of across the sauna.
 */
export function connectedSaunaDoorOpenValue(closedValue: number, openValue: number): number {
  return closedValue + Math.abs(openValue - closedValue);
}

export interface SaunaDoorFrameRail {
  size: [number, number, number];
  yOffset: number;
  alongOffset: number;
}

export function saunaDoorOpeningOnWall(
  run: { size: number; center: number },
  hostCenter: number,
  width: number,
  clearance = 0.12
): { center: number; offset: number; width: number } | null {
  const start = run.center - run.size / 2;
  const end = run.center + run.size / 2;
  const halfWidth = width / 2;
  if (
    !Number.isFinite(hostCenter)
    || !Number.isFinite(width)
    || width <= 0
    || hostCenter - halfWidth < start + clearance
    || hostCenter + halfWidth > end - clearance
  ) return null;

  return { center: hostCenter, offset: hostCenter - run.center, width };
}

export function saunaDoorFrameLayout(
  normal: SaunaDoorNormal,
  width: number,
  height: number,
  railWidth = 0.045,
  frameDepth = 0.04
): SaunaDoorFrameRail[] {
  const verticalSize: [number, number, number] = normal === 'x'
    ? [frameDepth, height + railWidth * 2, railWidth]
    : [railWidth, height + railWidth * 2, frameDepth];
  const horizontalSize: [number, number, number] = normal === 'x'
    ? [frameDepth, railWidth, width + railWidth * 2]
    : [width + railWidth * 2, railWidth, frameDepth];

  return [
    { size: verticalSize, yOffset: 0, alongOffset: -(width + railWidth) / 2 },
    { size: verticalSize, yOffset: 0, alongOffset: (width + railWidth) / 2 },
    { size: horizontalSize, yOffset: -(height + railWidth) / 2, alongOffset: 0 },
    { size: horizontalSize, yOffset: (height + railWidth) / 2, alongOffset: 0 }
  ];
}
