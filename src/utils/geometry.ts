import {
  PlacedSymbol,
  SchematicPage,
  SheetSize,
  SymbolDefinition,
  Wire,
  WirePoint,
} from '../types/schema';
import { GRID_SIZE, SYMBOL_MAP } from '../data/symbolLibrary';

export const SHEET_DIMENSIONS: Record<SheetSize, { width: number; height: number }> = {
  A4: { width: 1200, height: 840 },
  A3: { width: 1600, height: 1080 },
  A2: { width: 2000, height: 1360 },
};

export const BORDER_MARGIN = 40;
export const TITLE_BLOCK_HEIGHT = 80;
export const ZONE_COLS = 8; // 1..8
export const ZONE_ROWS = ['A', 'B', 'C', 'D', 'E', 'F']; // A..F

export function snapToGrid(val: number, gridSize = GRID_SIZE): number {
  return Math.round(val / gridSize) * gridSize;
}

export function getSymbolWorldPin(
  symbol: PlacedSymbol,
  pinId: string,
  def?: SymbolDefinition
): { x: number; y: number } | null {
  const symDef = def || SYMBOL_MAP[symbol.symbolDefId];
  if (!symDef) return null;
  const pin = symDef.connectionPoints.find((p) => p.id === pinId);
  if (!pin) return null;

  let lx = pin.x;
  let ly = pin.y;

  if (symbol.mirrorX) {
    lx = symDef.width - lx;
  }

  // Rotate around (0, 0) or center? Let's rotate around (width/2, height/2) or (0,0) snapped.
  // Rotating around (0,0) in Konva when offset is (0,0) is predictable if we adjust,
  // OR rotate around center (w/2, h/2) snapped to grid. Let's rotate around (0, 0) for simplicity & exact grid alignment!
  let rx = lx;
  let ry = ly;
  switch (symbol.rotation) {
    case 90:
      rx = -ly;
      ry = lx;
      break;
    case 180:
      rx = -lx;
      ry = -ly;
      break;
    case 270:
      rx = ly;
      ry = -lx;
      break;
    default:
      break;
  }

  return {
    x: snapToGrid(symbol.x + rx),
    y: snapToGrid(symbol.y + ry),
  };
}

export function getAllSymbolWorldPins(symbol: PlacedSymbol) {
  const def = SYMBOL_MAP[symbol.symbolDefId];
  if (!def) return [];
  return def.connectionPoints.map((pin) => {
    const pos = getSymbolWorldPin(symbol, pin.id, def)!;
    return {
      ...pin,
      worldX: pos.x,
      worldY: pos.y,
    };
  });
}

export function getZoneCoordinate(page: SchematicPage, x: number, y: number): string {
  const dims = SHEET_DIMENSIONS[page.sheetSize] || SHEET_DIMENSIONS.A3;
  const innerW = dims.width - BORDER_MARGIN * 2;
  const innerH = dims.height - BORDER_MARGIN * 2 - TITLE_BLOCK_HEIGHT;

  const relX = Math.max(0, Math.min(innerW - 1, x - BORDER_MARGIN));
  const relY = Math.max(0, Math.min(innerH - 1, y - BORDER_MARGIN));

  const col = Math.floor((relX / innerW) * ZONE_COLS) + 1;
  const rowIdx = Math.floor((relY / innerH) * ZONE_ROWS.length);
  const row = ZONE_ROWS[Math.min(ZONE_ROWS.length - 1, Math.max(0, rowIdx))];

  return `${row}${col}`;
}

export function isPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tolerance = 6
): boolean {
  const minX = Math.min(x1, x2) - tolerance;
  const maxX = Math.max(x1, x2) + tolerance;
  const minY = Math.min(y1, y2) - tolerance;
  const maxY = Math.max(y1, y2) + tolerance;
  if (px < minX || px > maxX || py < minY || py > maxY) return false;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1) <= tolerance;

  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY) <= tolerance;
}

export function findWireSegmentAtPoint(
  wires: Wire[],
  x: number,
  y: number,
  tolerance = 8
): { wire: Wire; segmentIndex: number } | null {
  for (const wire of wires) {
    for (let i = 0; i < wire.points.length - 1; i++) {
      const p1 = wire.points[i];
      const p2 = wire.points[i + 1];
      if (isPointOnSegment(x, y, p1.x, p1.y, p2.x, p2.y, tolerance)) {
        return { wire, segmentIndex: i };
      }
    }
  }
  return null;
}

export function orthogonalRoute(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  horizontalFirst = true
): WirePoint[] {
  const sx1 = snapToGrid(x1);
  const sy1 = snapToGrid(y1);
  const sx2 = snapToGrid(x2);
  const sy2 = snapToGrid(y2);

  if (sx1 === sx2 && sy1 === sy2) {
    return [{ x: sx1, y: sy1 }];
  }
  if (sx1 === sx2 || sy1 === sy2) {
    return [
      { x: sx1, y: sy1 },
      { x: sx2, y: sy2 },
    ];
  }
  if (horizontalFirst) {
    return [
      { x: sx1, y: sy1 },
      { x: sx2, y: sy1 },
      { x: sx2, y: sy2 },
    ];
  }
  return [
    { x: sx1, y: sy1 },
    { x: sx1, y: sy2 },
    { x: sx2, y: sy2 },
  ];
}

export function simplifyOrthogonalPoints(pts: WirePoint[]): WirePoint[] {
  if (pts.length <= 2) return pts;
  const out: WirePoint[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    if (curr.x === prev.x && curr.y === prev.y) continue;
    const collinearX = prev.x === curr.x && curr.x === next.x;
    const collinearY = prev.y === curr.y && curr.y === next.y;
    if (!collinearX && !collinearY) {
      out.push(curr);
    }
  }
  const last = pts[pts.length - 1];
  const prev = out[out.length - 1];
  if (last.x !== prev.x || last.y !== prev.y) {
    out.push(last);
  }
  return out;
}

export function getWireColorHex(colorName: string): string {
  const c = colorName.toLowerCase();
  if (c.includes('red') || c.includes('rd')) return '#ef4444';
  if (c.includes('blue') || c.includes('bu')) return '#38bdf8';
  if (c.includes('green') || c.includes('gn') || c.includes('pe')) return '#22c55e';
  if (c.includes('brown') || c.includes('bn')) return '#d97706';
  if (c.includes('black') || c.includes('bk')) return '#e2e8f0';
  if (c.includes('gray') || c.includes('gy')) return '#94a3b8';
  if (c.includes('orange') || c.includes('og')) return '#f97316';
  if (c.includes('white') || c.includes('wh')) return '#f8fafc';
  if (c.includes('yellow') || c.includes('ye')) return '#eab308';
  if (c.startsWith('#')) return c;
  return '#e2e8f0';
}

export interface WireCrossing {
  x: number;
  y: number;
  wireId: string;
  orientation: 'H' | 'V';
}

export function findWireCrossings(wires: Wire[]): WireCrossing[] {
  const hSegs: { wireId: string; x1: number; x2: number; y: number }[] = [];
  const vSegs: { wireId: string; x: number; y1: number; y2: number }[] = [];

  for (const wire of wires) {
    for (let i = 0; i < wire.points.length - 1; i++) {
      const a = wire.points[i];
      const b = wire.points[i + 1];
      if (a.y === b.y && a.x !== b.x) {
        hSegs.push({
          wireId: wire.id,
          x1: Math.min(a.x, b.x),
          x2: Math.max(a.x, b.x),
          y: a.y,
        });
      } else if (a.x === b.x && a.y !== b.y) {
        vSegs.push({
          wireId: wire.id,
          x: a.x,
          y1: Math.min(a.y, b.y),
          y2: Math.max(a.y, b.y),
        });
      }
    }
  }

  const crossings: WireCrossing[] = [];
  const seen = new Set<string>();

  for (const h of hSegs) {
    for (const v of vSegs) {
      if (h.wireId === v.wireId) continue;
      if (v.x > h.x1 && v.x < h.x2 && h.y > v.y1 && h.y < v.y2) {
        const key = `${v.x},${h.y}`;
        if (!seen.has(key)) {
          seen.add(key);
          crossings.push({
            x: v.x,
            y: h.y,
            wireId: h.wireId,
            orientation: 'H',
          });
        }
      }
    }
  }

  return crossings;
}

export function dragWireSegment(
  points: WirePoint[],
  segIdx: number,
  deltaX: number,
  deltaY: number,
  gridSize = GRID_SIZE
): WirePoint[] {
  if (segIdx < 0 || segIdx >= points.length - 1) return points;

  const a = points[segIdx];
  const b = points[segIdx + 1];
  const isHorizontal = a.y === b.y;
  const isVertical = a.x === b.x;

  if (!isHorizontal && !isVertical) return points;

  const isFirst = segIdx === 0;
  const isLast = segIdx === points.length - 2;

  if (isHorizontal) {
    const dy = snapToGrid(deltaY, gridSize);
    if (dy === 0) return points;
    const newY = a.y + dy;

    if (isFirst && isLast) {
      return simplifyOrthogonalPoints([
        { ...a },
        { x: a.x, y: newY },
        { x: b.x, y: newY },
        { ...b },
      ]);
    }
    if (isFirst) {
      return simplifyOrthogonalPoints([
        { ...a },
        { x: a.x, y: newY },
        { x: b.x, y: newY },
        ...points.slice(2).map((p) => ({ ...p })),
      ]);
    }
    if (isLast) {
      return simplifyOrthogonalPoints([
        ...points.slice(0, segIdx).map((p) => ({ ...p })),
        { x: a.x, y: newY },
        { x: b.x, y: newY },
        { ...b },
      ]);
    }

    const next = points.map((p) => ({ ...p }));
    next[segIdx].y = newY;
    next[segIdx + 1].y = newY;
    return simplifyOrthogonalPoints(next);
  }

  // Vertical segment
  const dx = snapToGrid(deltaX, gridSize);
  if (dx === 0) return points;
  const newX = a.x + dx;

  if (isFirst && isLast) {
    return simplifyOrthogonalPoints([
      { ...a },
      { x: newX, y: a.y },
      { x: newX, y: b.y },
      { ...b },
    ]);
  }
  if (isFirst) {
    return simplifyOrthogonalPoints([
      { ...a },
      { x: newX, y: a.y },
      { x: newX, y: b.y },
      ...points.slice(2).map((p) => ({ ...p })),
    ]);
  }
  if (isLast) {
    return simplifyOrthogonalPoints([
      ...points.slice(0, segIdx).map((p) => ({ ...p })),
      { x: newX, y: a.y },
      { x: newX, y: b.y },
      { ...b },
    ]);
  }

  const next = points.map((p) => ({ ...p }));
  next[segIdx].x = newX;
  next[segIdx + 1].x = newX;
  return simplifyOrthogonalPoints(next);
}
