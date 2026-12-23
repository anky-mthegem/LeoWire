import {
  PanelDefinition,
  PanelRail,
  PartRecord,
  PlacedPanelComponent,
} from '../../types/schema';

export function snapToGridMm(val: number, gridMm: number): number {
  const g = Math.max(1, gridMm);
  return Math.round(val / g) * g;
}

export function snapToDinRail(
  xMm: number,
  yMm: number,
  widthMm: number,
  heightMm: number,
  rails: PanelRail[],
  thresholdMm = 20,
  railClipOffsetMm?: number
): { xMm: number; yMm: number; snappedRailId?: string } {
  const clipOffsetY = railClipOffsetMm !== undefined && railClipOffsetMm > 0 ? railClipOffsetMm : heightMm / 2;
  const centerX = xMm + widthMm / 2;
  const centerY = yMm + clipOffsetY;

  let bestRail: PanelRail | null = null;
  let bestDist = Infinity;

  for (const rail of rails) {
    if (rail.orientation === 'horizontal') {
      const inXRange =
        centerX >= rail.xMm - thresholdMm &&
        centerX <= rail.xMm + rail.lengthMm + thresholdMm;
      if (!inXRange) continue;
      const dist = Math.abs(centerY - rail.yMm);
      if (dist <= thresholdMm && dist < bestDist) {
        bestDist = dist;
        bestRail = rail;
      }
    } else {
      const inYRange =
        centerY >= rail.yMm - thresholdMm &&
        centerY <= rail.yMm + rail.lengthMm + thresholdMm;
      if (!inYRange) continue;
      const dist = Math.abs(centerX - rail.xMm);
      if (dist <= thresholdMm && dist < bestDist) {
        bestDist = dist;
        bestRail = rail;
      }
    }
  }

  if (!bestRail) {
    return { xMm, yMm };
  }

  if (bestRail.orientation === 'horizontal') {
    const maxX = Math.max(bestRail.xMm, bestRail.xMm + bestRail.lengthMm - widthMm);
    const clampedX = Math.max(bestRail.xMm, Math.min(xMm, maxX));
    return {
      xMm: clampedX,
      yMm: bestRail.yMm - clipOffsetY,
      snappedRailId: bestRail.id,
    };
  }

  const maxY = Math.max(bestRail.yMm, bestRail.yMm + bestRail.lengthMm - heightMm);
  const clampedY = Math.max(bestRail.yMm, Math.min(yMm, maxY));
  return {
    xMm: bestRail.xMm - widthMm / 2,
    yMm: clampedY,
    snappedRailId: bestRail.id,
  };
}

export interface PackRailItem {
  deviceTag: string;
  partNumber: string;
  widthMm: number;
  heightMm: number;
  railClipOffsetMm?: number;
  clearanceMm?: { top: number; bottom: number; left: number; right: number };
}

export function packComponentsOnRail(
  items: PackRailItem[],
  rail: PanelRail,
  startXMm?: number
): Omit<PlacedPanelComponent, 'id'>[] {
  const result: Omit<PlacedPanelComponent, 'id'>[] = [];

  if (rail.orientation === 'horizontal') {
    let cursorX = startXMm ?? rail.xMm + 10;
    for (const item of items) {
      const leftClr = item.clearanceMm?.left ?? 0;
      const rightClr = item.clearanceMm?.right ?? 0;
      const clipY =
        item.railClipOffsetMm !== undefined && item.railClipOffsetMm > 0
          ? item.railClipOffsetMm
          : item.heightMm / 2;
      cursorX += leftClr;
      result.push({
        deviceTag: item.deviceTag,
        partNumber: item.partNumber,
        xMm: cursorX,
        yMm: rail.yMm - clipY,
        widthMm: item.widthMm,
        heightMm: item.heightMm,
        rotation: 0,
        snappedRailId: rail.id,
      });
      cursorX += item.widthMm + rightClr + 5;
    }
  } else {
    let cursorY = startXMm ?? rail.yMm + 10;
    for (const item of items) {
      const topClr = item.clearanceMm?.top ?? 0;
      const bottomClr = item.clearanceMm?.bottom ?? 0;
      cursorY += topClr;
      result.push({
        deviceTag: item.deviceTag,
        partNumber: item.partNumber,
        xMm: rail.xMm - item.widthMm / 2,
        yMm: cursorY,
        widthMm: item.widthMm,
        heightMm: item.heightMm,
        rotation: 0,
        snappedRailId: rail.id,
      });
      cursorY += item.heightMm + bottomClr + 5;
    }
  }

  return result;
}

export interface PanelPlacementValidation {
  outOfBounds: boolean;
  overlapsComponent: boolean;
  hitsLockedArea: boolean;
  warnings: string[];
}

function getEffectiveBox(comp: {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotation?: 0 | 90 | 180 | 270;
}) {
  const rotated = comp.rotation === 90 || comp.rotation === 270;
  const w = rotated ? comp.heightMm : comp.widthMm;
  const h = rotated ? comp.widthMm : comp.heightMm;
  return { x1: comp.xMm, y1: comp.yMm, x2: comp.xMm + w, y2: comp.yMm + h, w, h };
}

function boxesOverlap(
  a: { x1: number; y1: number; x2: number; y2: number },
  b: { x1: number; y1: number; x2: number; y2: number }
): boolean {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
}

export function validatePanelPlacement(
  comp: PlacedPanelComponent,
  panel: PanelDefinition,
  partsDb: PartRecord[] = []
): PanelPlacementValidation {
  const warnings: string[] = [];
  const box = getEffectiveBox(comp);
  const part = partsDb.find((p) => p.partNumber === comp.partNumber);
  const clr = part?.clearanceMm;

  const outOfBounds =
    box.x1 < 0 ||
    box.y1 < 0 ||
    box.x2 > panel.widthMm ||
    box.y2 > panel.heightMm;
  if (outOfBounds) {
    warnings.push(`${comp.deviceTag} extends outside ${panel.name} (${panel.widthMm}x${panel.heightMm}mm).`);
  }

  let overlapsComponent = false;
  const paddedBox = clr
    ? {
        x1: box.x1 - clr.left,
        y1: box.y1 - clr.top,
        x2: box.x2 + clr.right,
        y2: box.y2 + clr.bottom,
      }
    : box;

  for (const other of panel.placedComponents) {
    if (other.id === comp.id) continue;
    const otherBox = getEffectiveBox(other);
    if (boxesOverlap(paddedBox, otherBox)) {
      overlapsComponent = true;
      warnings.push(`${comp.deviceTag} overlaps or violates clearance with ${other.deviceTag}.`);
      break;
    }
  }

  let hitsLockedArea = false;
  for (const area of panel.lockedAreas) {
    const areaBox = {
      x1: area.xMm,
      y1: area.yMm,
      x2: area.xMm + area.widthMm,
      y2: area.yMm + area.heightMm,
    };
    if (boxesOverlap(box, areaBox)) {
      hitsLockedArea = true;
      warnings.push(`${comp.deviceTag} intrudes into locked keep-out zone "${area.label}".`);
      break;
    }
  }

  return { outOfBounds, overlapsComponent, hitsLockedArea, warnings };
}

/**
 * Snaps a component flush to a nearby neighbor's left/right edge (within 4 mm by default)
 * when they occupy a similar horizontal row.
 */
export function snapToNeighborEdge(
  xMm: number,
  yMm: number,
  widthMm: number,
  heightMm: number,
  compId: string,
  others: PlacedPanelComponent[],
  thresholdMm = 4
): number {
  let snappedX = xMm;
  let bestDist = thresholdMm + 0.001;

  for (const other of others) {
    if (other.id === compId) continue;
    const yOverlap = yMm < other.yMm + other.heightMm && yMm + heightMm > other.yMm;
    if (!yOverlap) continue;

    // Snap left edge of dragged comp to right edge of neighbor
    const distLeftToRight = Math.abs(xMm - (other.xMm + other.widthMm));
    if (distLeftToRight < bestDist) {
      bestDist = distLeftToRight;
      snappedX = other.xMm + other.widthMm;
    }

    // Snap right edge of dragged comp to left edge of neighbor
    const distRightToLeft = Math.abs(xMm + widthMm - other.xMm);
    if (distRightToLeft < bestDist) {
      bestDist = distRightToLeft;
      snappedX = other.xMm - widthMm;
    }
  }

  return snappedX;
}

export type PanelAlignMode =
  | 'left'
  | 'centerX'
  | 'right'
  | 'top'
  | 'centerY'
  | 'bottom'
  | 'distributeX';

export function alignComponents(
  components: PlacedPanelComponent[],
  selectedIds: string[],
  mode: PanelAlignMode
): PlacedPanelComponent[] {
  const selSet = new Set(selectedIds);
  const targets = components.filter((c) => selSet.has(c.id));
  if (targets.length < 2) return components;

  const minX = Math.min(...targets.map((c) => c.xMm));
  const maxX = Math.max(...targets.map((c) => c.xMm + c.widthMm));
  const minY = Math.min(...targets.map((c) => c.yMm));
  const maxY = Math.max(...targets.map((c) => c.yMm + c.heightMm));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  if (mode === 'distributeX' && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.xMm - b.xMm);
    const totalW = sorted.reduce((s, c) => s + c.widthMm, 0);
    const span = maxX - minX;
    const gap = (span - totalW) / (sorted.length - 1);
    const posMap = new Map<string, number>();
    let curX = minX;
    for (const c of sorted) {
      posMap.set(c.id, Math.round(curX));
      curX += c.widthMm + gap;
    }
    return components.map((c) => (posMap.has(c.id) ? { ...c, xMm: posMap.get(c.id)! } : c));
  }

  return components.map((c) => {
    if (!selSet.has(c.id)) return c;
    switch (mode) {
      case 'left':
        return { ...c, xMm: minX };
      case 'centerX':
        return { ...c, xMm: Math.round(midX - c.widthMm / 2) };
      case 'right':
        return { ...c, xMm: maxX - c.widthMm };
      case 'top':
        return { ...c, yMm: minY };
      case 'centerY':
        return { ...c, yMm: Math.round(midY - c.heightMm / 2) };
      case 'bottom':
        return { ...c, yMm: maxY - c.heightMm };
      default:
        return c;
    }
  });
}
