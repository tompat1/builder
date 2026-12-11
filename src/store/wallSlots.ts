const OVERLIGHT = 'overlight';
const SLIDING_DOOR = new Set(['SKJUTDORR', 'SKJUTDORR3']);

export function overlightItem(
  itemId: string | undefined,
  aboveDoor: boolean,
  doorId: string | undefined
): string | undefined {
  if (itemId === 'standard-single' && aboveDoor && !SLIDING_DOOR.has(doorId ?? '')) return OVERLIGHT;
  return itemId;
}

export type WindowRhythmCount = 2 | 3 | 4;
export type BandSlotCount = 1 | 2 | 3 | 4;
export type WallSide = 'front' | 'back' | 'left' | 'right';

export interface WallSlot {
  id: string;
  wall: WallSide;
  index: number;
  type: 'empty' | 'door' | 'window' | 'gate';
  itemId?: string;
  canAcceptDoor?: boolean;
  isUpper?: boolean;
  /** Lower bay covered by a three-pane slider or a wall window rhythm hosted on another slot. */
  coveredBy?: string;
  /** Size and place the window inside the bay instead of letting it run past the wall. */
  fitToWall?: boolean;
  /**
   * Host of an evenly spaced window row on this wall band (lower or upper).
   * Sibling bays in the run use coveredBy pointing at this slot.
   */
  windowRhythm?: WindowRhythmCount;
  /**
   * Explicit number of equally spaced slots (1..4) configured on this wall band (lower or upper).
   */
  bandSlots?: BandSlotCount;
}

export function acceptBandSlotCount(value: unknown, fallback: BandSlotCount = 4): BandSlotCount {
  const n = typeof value === 'string' ? Number(value) : value;
  if (n === 1 || n === 2 || n === 3 || n === 4) return n;
  return fallback;
}

export function bandSlotId(wall: WallSlot['wall'], index: number, isUpper: boolean) {
  return isUpper ? `${wall}-${index}u` : `${wall}-${index}`;
}

/** Bays blocked for a window rhythm on the given band. */
export function bandBayBlockedForRhythm(
  slots: Record<string, WallSlot>,
  wall: WallSlot['wall'],
  index: number,
  isUpper: boolean
): boolean {
  const slot = slots[bandSlotId(wall, index, isUpper)];
  if (!slot) return true;
  if (isUpper) {
    // Upper bays are window-only; doors never live here.
    if (!slot.coveredBy) return false;
    const host = slots[slot.coveredBy];
    if (!host) return false;
    return !host.windowRhythm;
  }
  if (slot.isUpper) return true;
  if (slot.type === 'door' || slot.type === 'gate') return true;
  if (!slot.coveredBy) return false;
  const host = slots[slot.coveredBy];
  if (!host) return false;
  if (host.windowRhythm) return false;
  return host.type === 'door' || host.itemId === 'SKJUTDORR' || host.itemId === 'SKJUTDORR3';
}

/** @deprecated Use bandBayBlockedForRhythm(..., false). */
export function lowerBayBlockedForRhythm(
  slots: Record<string, WallSlot>,
  wall: WallSlot['wall'],
  index: number
): boolean {
  return bandBayBlockedForRhythm(slots, wall, index, false);
}

/**
 * Contiguous free bays around anchorIndex for a wall window rhythm (lower or upper).
 * Empty, window, and existing rhythm-covered bays are free; doors/gates are not.
 */
export function freeBandRunForRhythm(
  slots: Record<string, WallSlot>,
  wall: WallSlot['wall'],
  panelCount: number,
  anchorIndex: number,
  isUpper: boolean
): number[] {
  const anchor = Math.max(0, Math.min(panelCount - 1, anchorIndex));
  if (bandBayBlockedForRhythm(slots, wall, anchor, isUpper)) return [];
  let lo = anchor;
  let hi = anchor;
  while (lo > 0 && !bandBayBlockedForRhythm(slots, wall, lo - 1, isUpper)) lo -= 1;
  while (hi < panelCount - 1 && !bandBayBlockedForRhythm(slots, wall, hi + 1, isUpper)) hi += 1;
  const run: number[] = [];
  for (let i = lo; i <= hi; i += 1) run.push(i);
  return run;
}

/** @deprecated Use freeBandRunForRhythm(..., false). */
export function freeLowerRunForRhythm(
  slots: Record<string, WallSlot>,
  wall: WallSlot['wall'],
  panelCount: number,
  anchorIndex: number
): number[] {
  return freeBandRunForRhythm(slots, wall, panelCount, anchorIndex, false);
}

export interface WindowRowInfo {
  count: number;
  itemId: string | undefined;
  anchor: number;
  aligned: boolean;
  hostId: string | null;
}

/** Count windows on a wall band. A rhythm host counts as its pane count. */
export function windowRowOnBand(
  slots: Record<string, WallSlot>,
  wall: WallSlot['wall'],
  panelCount: number,
  isUpper: boolean
): WindowRowInfo {
  let count = 0;
  let itemId: string | undefined;
  let anchor = 0;
  for (let i = 0; i < panelCount; i += 1) {
    const s = slots[bandSlotId(wall, i, isUpper)];
    if (!s) continue;
    if (s.windowRhythm) {
      return {
        count: s.windowRhythm,
        itemId: s.itemId,
        anchor: s.index,
        aligned: true,
        hostId: s.id
      };
    }
    if (s.type === 'window' && s.itemId) {
      count += 1;
      if (!itemId) {
        itemId = s.itemId;
        anchor = s.index;
      }
    }
  }
  return { count, itemId, anchor, aligned: false, hostId: null };
}

/**
 * Clear every window and window-rhythm on this wall band (lower or upper).
 * Leaves doors, gates, and sliding-door coverage untouched.
 */
export function clearWindowsOnBand(
  slots: Record<string, WallSlot>,
  wall: WallSlot['wall'],
  panelCount: number,
  isUpper: boolean
) {
  for (let i = 0; i < panelCount; i += 1) {
    const id = bandSlotId(wall, i, isUpper);
    const s = slots[id];
    if (!s) continue;
    const coveredByRhythm = Boolean(s.coveredBy && slots[s.coveredBy]?.windowRhythm);
    if (!s.windowRhythm && s.type !== 'window' && !coveredByRhythm) continue;
    s.type = 'empty';
    s.itemId = undefined;
    s.coveredBy = undefined;
    s.fitToWall = undefined;
    s.windowRhythm = undefined;
  }
}

/**
 * Evenly space every window on this wall band into one rhythm host.
 * Single implementation used by the Align control — clears orphans first so
 * individual panes cannot draw on top of the rhythm.
 */
export function alignWindowsOnBand(
  slots: Record<string, WallSlot>,
  wall: WallSlot['wall'],
  panelCount: number,
  anchorIndex: number,
  isUpper: boolean
): { ok: boolean; hostId: string | null; count: number } {
  const row = windowRowOnBand(slots, wall, panelCount, isUpper);
  if (row.aligned || row.count < 2 || !row.itemId) {
    return { ok: false, hostId: row.hostId, count: row.count };
  }
  const itemId = row.itemId;
  const windowCount = row.count;

  // Wipe windows first so the free run is measured on a clean band (doors stay).
  clearWindowsOnBand(slots, wall, panelCount, isUpper);

  const run = freeBandRunForRhythm(slots, wall, panelCount, anchorIndex, isUpper);
  if (run.length < 2) return { ok: false, hostId: null, count: windowCount };

  const n = Math.min(4, Math.max(2, Math.min(windowCount, run.length))) as WindowRhythmCount;
  const hostIndex = run[0]!;
  const hostId = bandSlotId(wall, hostIndex, isUpper);
  for (const i of run) {
    const id = bandSlotId(wall, i, isUpper);
    const s = slots[id];
    if (!s) continue;
    if (i === hostIndex) {
      s.type = 'window';
      s.itemId = itemId;
      s.windowRhythm = n;
      s.coveredBy = undefined;
      s.fitToWall = true;
    } else {
      s.type = 'empty';
      s.itemId = undefined;
      s.windowRhythm = undefined;
      s.coveredBy = hostId;
      s.fitToWall = undefined;
    }
  }
  return { ok: true, hostId, count: n };
}

export const PANEL_COUNTS = { front: 4, back: 4, left: 3, right: 3 } as const;

export function panelCountForWall(
  wallSide: 'front' | 'back' | 'left' | 'right',
  widthMm: number,
  depthMm: number
): number {
  const span = (wallSide === 'front' || wallSide === 'back') ? widthMm : depthMm;
  return span < 5300 ? 3 : 4;
}

export function panelCountsForDimensions(
  widthMm: number,
  depthMm: number
): { front: number; back: number; left: number; right: number } {
  return {
    front: panelCountForWall('front', widthMm, depthMm),
    back: panelCountForWall('back', widthMm, depthMm),
    left: panelCountForWall('left', widthMm, depthMm),
    right: panelCountForWall('right', widthMm, depthMm)
  };
}

/**
 * Resolve the active number of equally spaced slots (1..4) on a given facade band (lower or upper).
 * Reads explicit `bandSlots` from any slot on that band, falling back to the wall's default panel count.
 */
export function bandSlotCountForWall(
  wallSide: WallSide,
  isUpper: boolean,
  widthMm: number,
  depthMm: number,
  slots?: Record<string, Pick<WallSlot, 'wall' | 'index' | 'isUpper' | 'bandSlots'>>
): BandSlotCount {
  const fallback = acceptBandSlotCount(panelCountForWall(wallSide, widthMm, depthMm));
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

/** Ordered list of active slots (0 .. bandSlotCount - 1) for a facade and floor band. */
export function slotsOnWallBand(
  slots: Record<string, WallSlot>,
  wallSide: WallSide,
  isUpper: boolean,
  widthMm: number,
  depthMm: number
): WallSlot[] {
  const count = bandSlotCountForWall(wallSide, isUpper, widthMm, depthMm, slots);
  const out: WallSlot[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = bandSlotId(wallSide, i, isUpper);
    const existing = slots[id];
    if (existing) {
      out.push(existing);
    } else {
      out.push({
        id,
        wall: wallSide,
        index: i,
        type: 'empty',
        canAcceptDoor: !isUpper,
        isUpper: isUpper || undefined,
        bandSlots: count
      });
    }
  }
  return out;
}

/**
 * Set the number of equally spaced slots (1..4) on a facade band (lower or upper).
 * Preserves existing openings in 0..nextCount-1 and carries any non-empty opening
 * from removed higher indices into free slots so placed windows are not lost.
 */
export function resizeWallBandSlots(
  slots: Record<string, WallSlot>,
  wallSide: WallSide,
  isUpper: boolean,
  nextCount: BandSlotCount,
  widthMm = 6040,
  depthMm = 4950
): { count: BandSlotCount; activeSlotId: string } {
  const count = acceptBandSlotCount(nextCount);
  const lowerCount = isUpper
    ? bandSlotCountForWall(wallSide, false, widthMm, depthMm, slots)
    : count;

  // Expand any active windowRhythm on this band into individual slot windows first.
  for (const [id, s] of Object.entries(slots)) {
    if (!s || s.wall !== wallSide) continue;
    const slotUpper = s.isUpper === true || id.endsWith('u');
    if (slotUpper !== isUpper) continue;
    if (s.windowRhythm && s.itemId) {
      const rhythmItem = s.itemId;
      const rhythmCount = s.windowRhythm;
      let placed = 0;
      for (let i = 0; i < 4; i += 1) {
        const target = slots[bandSlotId(wallSide, i, isUpper)];
        if (!target) continue;
        if (target.id === s.id || target.coveredBy === s.id) {
          if (placed < rhythmCount) {
            target.type = 'window';
            target.itemId = rhythmItem;
            target.fitToWall = true;
            placed += 1;
          } else {
            target.type = 'empty';
            target.itemId = undefined;
            target.fitToWall = undefined;
          }
          target.windowRhythm = undefined;
          target.coveredBy = undefined;
        }
      }
    }
  }

  // Collect any placed openings on indices >= count so we can carry them into free slots.
  const overflowItems: { type: WallSlot['type']; itemId?: string }[] = [];
  for (let i = count; i < 4; i += 1) {
    const id = bandSlotId(wallSide, i, isUpper);
    const s = slots[id];
    if (s && s.type !== 'empty' && s.itemId) {
      overflowItems.push({ type: s.type, itemId: s.itemId });
    }
  }

  // Ensure 0 .. count - 1 exist with bandSlots = count.
  for (let i = 0; i < count; i += 1) {
    const id = bandSlotId(wallSide, i, isUpper);
    const existing = slots[id];
    if (existing) {
      existing.index = i;
      existing.wall = wallSide;
      existing.isUpper = isUpper || undefined;
      existing.canAcceptDoor = !isUpper;
      existing.windowRhythm = undefined;
      existing.bandSlots = count;
      if (isUpper && existing.coveredBy) {
        existing.coveredBy = undefined;
      }
      if (existing.type === 'window') {
        existing.fitToWall = true;
      }
    } else {
      slots[id] = {
        id,
        wall: wallSide,
        index: i,
        type: 'empty',
        canAcceptDoor: !isUpper,
        isUpper: isUpper || undefined,
        bandSlots: count
      };
    }
  }

  // Delete slots on this band with index >= count.
  for (const [id, s] of Object.entries(slots)) {
    if (!s || s.wall !== wallSide) continue;
    const slotUpper = s.isUpper === true || id.endsWith('u');
    if (slotUpper === isUpper && s.index >= count) {
      delete slots[id];
    }
  }

  // Carry overflow items from removed higher slots into any empty slots in 0 .. count - 1.
  for (const item of overflowItems) {
    for (let i = count - 1; i >= 0; i -= 1) {
      const target = slots[bandSlotId(wallSide, i, isUpper)];
      if (target && target.type === 'empty' && !target.coveredBy) {
        target.type = item.type;
        target.itemId = item.itemId;
        target.fitToWall = item.type === 'window' ? true : undefined;
        break;
      }
    }
  }

  // When upper band slot count differs from lower band, an overlight in slot 0u that was
  // auto-converted from standard-single above a lower door should match sibling upper windows.
  if (isUpper) {
    const slot0u = slots[bandSlotId(wallSide, 0, true)];
    if (slot0u?.type === 'window' && slot0u.itemId === OVERLIGHT) {
      const lower0 = slots[bandSlotId(wallSide, 0, false)];
      const hasDoorBelow = count === lowerCount && lower0?.type === 'door' && !SLIDING_DOOR.has(lower0.itemId ?? '');
      const hasStandardSibling = Array.from({ length: count }, (_, idx) => slots[bandSlotId(wallSide, idx, true)])
        .some((s) => s && s.index !== 0 && s.type === 'window' && s.itemId === 'standard-single');
      if (!hasDoorBelow && (hasStandardSibling || count !== lowerCount)) {
        slot0u.itemId = 'standard-single';
      }
    }
  } else {
    // Reconcile wide sliding door partner coverage on the lower band.
    for (let i = 0; i < count; i += 1) {
      const s = slots[bandSlotId(wallSide, i, false)];
      if (!s) continue;
      if (s.coveredBy && !slots[s.coveredBy]) {
        s.coveredBy = undefined;
      }
      if (s.type === 'door' && SLIDING_DOOR.has(s.itemId ?? '')) {
        if (count === 1) {
          s.coveredBy = undefined;
        } else {
          const partnerIdx = i + 1 < count ? i + 1 : i - 1;
          const partner = slots[bandSlotId(wallSide, partnerIdx, false)];
          if (partner && partner.type === 'empty') {
            partner.coveredBy = s.id;
          }
        }
      }
    }
  }

  return { count, activeSlotId: bandSlotId(wallSide, 0, isUpper) };
}

/**
 * Fill all non-door/non-gate slots on a facade band (lower or upper) with the given window itemId.
 */
export function fillWindowsOnBand(
  slots: Record<string, WallSlot>,
  wallSide: WallSide,
  isUpper: boolean,
  itemId: string,
  widthMm = 6040,
  depthMm = 4950
) {
  const count = bandSlotCountForWall(wallSide, isUpper, widthMm, depthMm, slots);
  for (let i = 0; i < count; i += 1) {
    const id = bandSlotId(wallSide, i, isUpper);
    const s = slots[id];
    if (!s) continue;
    if (!isUpper && (s.type === 'door' || s.type === 'gate')) continue;
    if (!isUpper && s.coveredBy) {
      const host = slots[s.coveredBy];
      if (host && (host.type === 'door' || SLIDING_DOOR.has(host.itemId ?? ''))) continue;
    }
    s.type = 'window';
    s.itemId = itemId;
    s.windowRhythm = undefined;
    s.coveredBy = undefined;
    s.fitToWall = true;
    s.bandSlots = count;
  }
}

/** Lower bay plus a separate upper panel above the mid-rail. Upper panels take windows only. */
export function createWallSlots(
  widthMm = 6040,
  depthMm = 4950
): Record<string, WallSlot> {
  const counts = panelCountsForDimensions(widthMm, depthMm);
  const slots: Record<string, WallSlot> = {};
  (Object.keys(counts) as (keyof typeof counts)[]).forEach((wall) => {
    for (let index = 0; index < counts[wall]; index += 1) {
      const id = `${wall}-${index}`;
      slots[id] = { id, wall, index, type: 'empty', canAcceptDoor: true };
      const upperId = `${id}u`;
      slots[upperId] = {
        id: upperId,
        wall,
        index,
        type: 'empty',
        canAcceptDoor: false,
        isUpper: true
      };
    }
  });
  slots['front-0'] = { ...slots['front-0'], type: 'door', itemId: 'STEHAG', canAcceptDoor: true };
  for (let index = 0; index < counts.front; index += 1) {
    const upperId = `front-${index}u`;
    slots[upperId] = { ...slots[upperId], type: 'window', itemId: 'standard-single' };
  }
  slots['front-0u'] = { ...slots['front-0u'], type: 'window', itemId: 'overlight' };
  return slots;
}

export function clearedWallSlots(
  widthMm = 6040,
  depthMm = 4950
): Record<string, WallSlot> {
  const slots = createWallSlots(widthMm, depthMm);
  for (const slot of Object.values(slots)) {
    slot.type = 'empty';
    slot.itemId = undefined;
    slot.coveredBy = undefined;
  }
  return slots;
}

/** Empty bays, then the modern cube's openings. */
export function cubeWallSlots(): Record<string, WallSlot> {
  const slots = clearedWallSlots(6000, 6000);
  slots['front-0'] = { ...slots['front-0'], type: 'door', itemId: 'LERVIK' };
  slots['front-0u'] = { ...slots['front-0u'], type: 'window', itemId: 'overlight' };
  slots['front-3'] = { ...slots['front-3'], type: 'window', itemId: 'panorama' };
  slots['front-3u'] = { ...slots['front-3u'], type: 'window', itemId: 'panorama' };
  slots['left-1'] = { ...slots['left-1'], type: 'window', itemId: 'panorama-portrait' };
  slots['right-0'] = { ...slots['right-0'], type: 'door', itemId: 'SKJUTDORR' };
  slots['right-1'] = { ...slots['right-1'], type: 'window', itemId: 'standard-single' };
  slots['back-1'] = { ...slots['back-1'], type: 'door', itemId: 'SKJUTDORR' };
  slots['back-2'] = { ...slots['back-2'], type: 'empty', itemId: undefined, coveredBy: 'back-1' };
  return slots;
}

/** A low cabin: a door, a frosted window, and solid walls. */
export function saunaWallSlots(): Record<string, WallSlot> {
  const slots = clearedWallSlots(5200, 2800);
  slots['front-0'] = { ...slots['front-0'], type: 'door', itemId: 'LERVIK' };
  slots['front-2'] = { ...slots['front-2'], type: 'window', itemId: 'frost' };
  return slots;
}

/** A small shed: one door and one window on the front. */
export function shedWallSlots(): Record<string, WallSlot> {
  const slots = clearedWallSlots(4000, 2500);
  slots['front-0'] = { ...slots['front-0'], type: 'door', itemId: 'STEHAG' };
  slots['front-2'] = { ...slots['front-2'], type: 'window', itemId: 'standard-single' };
  return slots;
}

/** Garage: a sectional overhead gate on front, a side entry door and a window. */
export function garageWallSlots(): Record<string, WallSlot> {
  const slots = clearedWallSlots(6000, 6000);
  slots['front-0'] = { ...slots['front-0'], type: 'gate', itemId: 'overhead-white' };
  slots['right-1'] = { ...slots['right-1'], type: 'door', itemId: 'STEHAG' };
  slots['left-1'] = { ...slots['left-1'], type: 'window', itemId: 'standard-single' };
  return slots;
}

/**
 * Stugan V4 south wall: hinged entry then operable glazing. Loft windows on
 * north/south upper bands stay optional until bedroom walls lock.
 */
export function stuganV4WallSlots(): Record<string, WallSlot> {
  const slots = clearedWallSlots(6000, 6600);
  // Looking at the south (front): left ≈ west. Entry x≈350–1250, glass x≈1550–5550.
  if (slots['front-0']) slots['front-0'] = { ...slots['front-0'], type: 'door', itemId: 'LERVIK' };
  if (slots['front-1']) slots['front-1'] = { ...slots['front-1'], type: 'window', itemId: 'panorama' };
  if (slots['front-2']) slots['front-2'] = { ...slots['front-2'], type: 'door', itemId: 'SKJUTDORR' };
  if (slots['front-3']) {
    slots['front-3'] = { ...slots['front-3'], type: 'empty', itemId: undefined, coveredBy: 'front-2' };
  }
  if (slots['back-1']) slots['back-1'] = { ...slots['back-1'], type: 'window', itemId: 'standard-single' };
  if (slots['left-1']) slots['left-1'] = { ...slots['left-1'], type: 'window', itemId: 'standard-single' };
  if (slots['right-1']) slots['right-1'] = { ...slots['right-1'], type: 'window', itemId: 'panorama' };
  return slots;
}

export function defaultDimensionsForSize(sizeId?: string): { widthMm: number; depthMm: number } {
  if (sizeId === 'size-paabyggnad') return { widthMm: 5200, depthMm: 6731 };
  if (sizeId === 'size-stugan-v4') return { widthMm: 6000, depthMm: 6600 };
  if (sizeId === 'size-sauna') return { widthMm: 5200, depthMm: 2800 };
  if (sizeId === 'size-shed') return { widthMm: 4000, depthMm: 2500 };
  if (sizeId === 'size-garage') return { widthMm: 6000, depthMm: 6000 };
  if (sizeId === 'size-15') return { widthMm: 4800, depthMm: 3125 };
  if (sizeId === 'size-25') return { widthMm: 5800, depthMm: 4310 };
  if (sizeId === 'size-cube') return { widthMm: 6000, depthMm: 6000 };
  return { widthMm: 6040, depthMm: 4950 };
}

export function mergeWallSlots(
  saved: Record<string, WallSlot> | undefined,
  sizeId?: string,
  widthMm?: number,
  depthMm?: number
): Record<string, WallSlot> {
  const dims = defaultDimensionsForSize(sizeId);
  const w = widthMm ?? dims.widthMm;
  const d = depthMm ?? dims.depthMm;
  const isPaabyggnad = sizeId === 'size-paabyggnad';
  const slots = createWallSlots(w, d);
  if (isPaabyggnad) {
    if (slots['front-0']) {
      slots['front-0'] = {
        ...slots['front-0'],
        type: 'empty',
        itemId: undefined,
        canAcceptDoor: true
      };
    }
    if (slots['front-0u']) {
      slots['front-0u'] = {
        ...slots['front-0u'],
        type: 'window',
        itemId: 'standard-single'
      };
    }
  }
  if (!saved) return slots;
  const savedSlotIds = new Set<string>();
  for (const [id, slot] of Object.entries(saved)) {
    if (!slot || typeof slot !== 'object') continue;
    const wall = slot.wall;
    const upper = id.endsWith('u') || slot.isUpper === true;
    const explicitCount = slot.bandSlots === 1 || slot.bandSlots === 2 || slot.bandSlots === 3 || slot.bandSlots === 4
      ? slot.bandSlots
      : null;
    const maxCount = explicitCount ?? panelCountForWall(wall, w, d);
    if (slot.index >= maxCount) continue;
    if (slot.isUpper && !id.endsWith('u')) {
      const upperId = `${id}u`;
      if (slots[upperId] && slot.type === 'window') {
        savedSlotIds.add(upperId);
        slots[upperId] = {
          ...slots[upperId],
          type: 'window',
          itemId: slot.itemId,
          isUpper: true,
          canAcceptDoor: false
        };
      }
      savedSlotIds.add(id);
      slots[id] = {
        ...slots[id],
        type: slot.type === 'window' ? 'empty' : slot.type,
        itemId: slot.type === 'window' ? undefined : slot.itemId,
        isUpper: false,
        canAcceptDoor: true
      };
      continue;
    }
    savedSlotIds.add(id);
    slots[id] = {
      ...slot,
      id,
      isUpper: upper,
      canAcceptDoor: !upper
    };
  }
  const walls: WallSide[] = ['front', 'back', 'left', 'right'];
  for (const wall of walls) {
    for (const isUpper of [false, true]) {
      let bandCount: BandSlotCount | null = null;
      for (const [id, slot] of Object.entries(saved)) {
        if (!slot || slot.wall !== wall) continue;
        const slotUpper = id.endsWith('u') || slot.isUpper === true;
        if (slotUpper === isUpper && (slot.bandSlots === 1 || slot.bandSlots === 2 || slot.bandSlots === 3 || slot.bandSlots === 4)) {
          bandCount = slot.bandSlots;
          break;
        }
      }
      if (bandCount != null) {
        resizeWallBandSlots(slots, wall, isUpper, bandCount, w, d);
      }
    }
  }
  for (const [id, slot] of Object.entries(slots)) {
    if (savedSlotIds.has(id) || slot.type !== 'window' || !slot.isUpper) continue;
    const upperCount = bandSlotCountForWall(slot.wall, true, w, d, slots);
    const lowerCount = bandSlotCountForWall(slot.wall, false, w, d, slots);
    if (upperCount !== lowerCount) continue;
    const lower = slots[slot.id.replace(/u$/, '')];
    const aboveDoor = lower?.type === 'door';
    slot.itemId = overlightItem(slot.itemId, aboveDoor, lower?.itemId);
  }
  return slots;
}
