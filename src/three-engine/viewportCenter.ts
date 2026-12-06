export interface ViewportRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ViewportSafeNdc {
  /** Desired NDC X (-1..1) for the unobstructed viewport center. */
  ndcX: number;
  /** Desired NDC Y (-1..1) for the unobstructed viewport center. */
  ndcY: number;
  /** Unobstructed center in canvas-local pixels. */
  centerX: number;
  centerY: number;
}

/**
 * Compute the unobstructed 3D viewport center in canvas-local pixels and NDC,
 * accounting for a right-docked desktop dashboard, a mobile bottom sheet,
 * and an optional top header bar.
 */
export function computeUnobstructedViewportCenter(args: {
  canvas: ViewportRect;
  panel?: ViewportRect | null;
  header?: ViewportRect | null;
}): ViewportSafeNdc {
  const { canvas, panel, header } = args;
  const w = Math.max(1, canvas.width);
  const h = Math.max(1, canvas.height);

  let rightInset = 0;
  let bottomInset = 0;
  let topInset = 0;

  if (header && header.height > 0 && header.bottom > canvas.top && header.bottom < canvas.top + h * 0.35) {
    topInset = Math.max(0, header.bottom - canvas.top);
  }

  if (panel && panel.width > 0 && panel.height > 0) {
    const dockedRight = panel.left > canvas.left + w * 0.35 && panel.width < w * 0.85;
    const dockedBottom = !dockedRight && panel.top > canvas.top + h * 0.2;
    if (dockedRight) {
      rightInset = Math.min(w * 0.75, Math.max(0, canvas.right - panel.left));
    } else if (dockedBottom) {
      bottomInset = Math.min(h * 0.75, Math.max(0, canvas.bottom - panel.top));
    }
  }

  const safeW = Math.max(1, w - rightInset);
  const safeH = Math.max(1, h - topInset - bottomInset);
  const centerX = safeW / 2;
  const centerY = topInset + safeH / 2;

  const ndcX = (centerX - w / 2) / (w / 2);
  const ndcY = -((centerY - h / 2) / (h / 2));

  return { ndcX, ndcY, centerX, centerY };
}

/**
 * Convert an unobstructed NDC target into world-space camera/target pan scalars
 * along the camera's right and up axes at the given orbit distance.
 */
export function computeViewportPanScalars(args: {
  ndcX: number;
  ndcY: number;
  distance: number;
  fovDeg: number;
  aspect: number;
}): { rightShift: number; upShift: number } {
  const fovRad = (args.fovDeg * Math.PI) / 180;
  const halfH = args.distance * Math.tan(fovRad / 2);
  const halfW = halfH * args.aspect;
  return {
    rightShift: -args.ndcX * halfW,
    upShift: -args.ndcY * halfH
  };
}
