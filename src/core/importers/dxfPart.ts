import { VectorPrimitive } from '../../types/schema';
import { GRID_SIZE } from '../../data/symbolLibrary';

export interface DxfParseResult {
  primitives: VectorPrimitive[];
  width: number;
  height: number;
}

export interface DxfParseOptions {
  /** Explicit scale factor (px per DXF unit). If omitted, auto-scales to LeoWire grid units. */
  scale?: number;
  /** Grid size in pixels (default: GRID_SIZE = 20). */
  gridSize?: number;
}

interface RawPoint {
  x: number;
  y: number;
}

type RawEntity =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; color?: string }
  | { kind: 'polyline'; points: RawPoint[]; closed: boolean; color?: string }
  | { kind: 'circle'; cx: number; cy: number; r: number; color?: string }
  | { kind: 'arc'; cx: number; cy: number; r: number; startAngle: number; endAngle: number; color?: string }
  | { kind: 'text'; x: number; y: number; height: number; text: string; align: 'left' | 'center' | 'right'; color?: string };

const ACI_COLORS: Record<number, string> = {
  1: '#ef4444', // Red
  2: '#eab308', // Yellow
  3: '#22c55e', // Green
  4: '#06b6d4', // Cyan
  5: '#3b82f6', // Blue
  6: '#d946ef', // Magenta
  7: '#e2e8f0', // White/Light
  8: '#94a3b8', // Gray
};

function aciToColor(codeStr?: string): string | undefined {
  if (!codeStr) return undefined;
  const code = parseInt(codeStr, 10);
  if (Number.isNaN(code)) return undefined;
  return ACI_COLORS[code];
}

interface DxfPair {
  code: number;
  value: string;
}

function tokenizeDxf(dxfText: string): DxfPair[] {
  const lines = dxfText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const pairs: DxfPair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const codeStr = lines[i].trim();
    if (codeStr === '' && lines[i + 1].trim() === '') continue;
    const code = parseInt(codeStr, 10);
    if (Number.isNaN(code)) continue;
    pairs.push({ code, value: lines[i + 1].trim() });
  }
  return pairs;
}

function extractEntityPairs(pairs: DxfPair[]): DxfPair[] {
  // Look for SECTION -> ENTITIES ... ENDSEC
  let inSection = false;
  let inEntities = false;
  const entitiesSlice: DxfPair[] = [];
  let foundEntitiesSection = false;

  for (let i = 0; i < pairs.length; i++) {
    const { code, value } = pairs[i];
    const upper = value.toUpperCase();
    if (code === 0 && upper === 'SECTION') {
      inSection = true;
      inEntities = false;
      continue;
    }
    if (inSection && code === 2 && upper === 'ENTITIES') {
      inEntities = true;
      foundEntitiesSection = true;
      continue;
    }
    if (code === 0 && upper === 'ENDSEC') {
      if (inEntities) break;
      inSection = false;
      inEntities = false;
      continue;
    }
    if (inEntities) {
      entitiesSlice.push(pairs[i]);
    }
  }

  return foundEntitiesSection ? entitiesSlice : pairs;
}

const MAX_DXF_BYTES = 10 * 1024 * 1024;
const MAX_DXF_ENTITIES = 50_000;

function parseRawEntities(pairs: DxfPair[]): RawEntity[] {
  const entities: RawEntity[] = [];

  // Split into entity blocks starting with code 0
  const blocks: { type: string; props: DxfPair[] }[] = [];
  let current: { type: string; props: DxfPair[] } | null = null;

  for (const pair of pairs) {
    if (pair.code === 0) {
      if (current) blocks.push(current);
      if (blocks.length >= MAX_DXF_ENTITIES) {
        throw new Error(`Invalid DXF file: entity count exceeds limit (${MAX_DXF_ENTITIES}).`);
      }
      current = { type: pair.value.toUpperCase(), props: [] };
    } else if (current) {
      current.props.push(pair);
    }
  }
  if (current) blocks.push(current);

  let i = 0;
  while (i < blocks.length) {
    const blk = blocks[i];
    const getFirst = (code: number): string | undefined =>
      blk.props.find((p) => p.code === code)?.value;
    const getNum = (code: number, fallback = 0): number => {
      const v = getFirst(code);
      if (v === undefined) return fallback;
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : fallback;
    };

    if (blk.type === 'LINE') {
      entities.push({
        kind: 'line',
        x1: getNum(10),
        y1: getNum(20),
        x2: getNum(11),
        y2: getNum(21),
        color: aciToColor(getFirst(62)),
      });
    } else if (blk.type === 'LWPOLYLINE') {
      const points: RawPoint[] = [];
      let pendingX: number | null = null;
      for (const p of blk.props) {
        if (p.code === 10) {
          if (pendingX !== null) {
            points.push({ x: pendingX, y: 0 });
          }
          pendingX = parseFloat(p.value) || 0;
        } else if (p.code === 20) {
          const y = parseFloat(p.value) || 0;
          points.push({ x: pendingX ?? 0, y });
          pendingX = null;
        }
      }
      if (pendingX !== null) {
        points.push({ x: pendingX, y: 0 });
      }
      const flags = Math.trunc(getNum(70, 0));
      if (points.length >= 2) {
        entities.push({
          kind: 'polyline',
          points,
          closed: (flags & 1) === 1,
          color: aciToColor(getFirst(62)),
        });
      }
    } else if (blk.type === 'POLYLINE') {
      const flags = Math.trunc(getNum(70, 0));
      const color = aciToColor(getFirst(62));
      const points: RawPoint[] = [];
      i++;
      while (i < blocks.length && blocks[i].type !== 'SEQEND') {
        if (blocks[i].type === 'VERTEX') {
          const vx = parseFloat(blocks[i].props.find((p) => p.code === 10)?.value || '0') || 0;
          const vy = parseFloat(blocks[i].props.find((p) => p.code === 20)?.value || '0') || 0;
          points.push({ x: vx, y: vy });
        }
        i++;
      }
      if (points.length >= 2) {
        entities.push({
          kind: 'polyline',
          points,
          closed: (flags & 1) === 1,
          color,
        });
      }
    } else if (blk.type === 'CIRCLE') {
      const r = Math.abs(getNum(40, 0));
      if (r > 0) {
        entities.push({
          kind: 'circle',
          cx: getNum(10),
          cy: getNum(20),
          r,
          color: aciToColor(getFirst(62)),
        });
      }
    } else if (blk.type === 'ARC') {
      const r = Math.abs(getNum(40, 0));
      if (r > 0) {
        entities.push({
          kind: 'arc',
          cx: getNum(10),
          cy: getNum(20),
          r,
          startAngle: getNum(50, 0),
          endAngle: getNum(51, 360),
          color: aciToColor(getFirst(62)),
        });
      }
    } else if (blk.type === 'TEXT' || blk.type === 'MTEXT') {
      const rawText = getFirst(1) || '';
      const cleanText = rawText.replace(/\\P/g, ' ').replace(/\{|\}/g, '').trim();
      if (cleanText) {
        const hAlign = Math.trunc(getNum(72, 0));
        const align: 'left' | 'center' | 'right' =
          hAlign === 1 || hAlign === 4 ? 'center' : hAlign === 2 ? 'right' : 'left';
        entities.push({
          kind: 'text',
          x: getNum(10),
          y: getNum(20),
          height: Math.max(1, getNum(40, 2.5)),
          text: cleanText,
          align,
          color: aciToColor(getFirst(62)),
        });
      }
    }

    i++;
  }

  return entities;
}

function computeBounds(entities: RawEntity[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  for (const e of entities) {
    if (e.kind === 'line') {
      include(e.x1, e.y1);
      include(e.x2, e.y2);
    } else if (e.kind === 'polyline') {
      for (const pt of e.points) include(pt.x, pt.y);
    } else if (e.kind === 'circle' || e.kind === 'arc') {
      include(e.cx - e.r, e.cy - e.r);
      include(e.cx + e.r, e.cy + e.r);
    } else if (e.kind === 'text') {
      include(e.x, e.y);
      include(e.x, e.y + e.height);
    }
  }

  return { minX, minY, maxX, maxY };
}

/**
 * Parses an ASCII DXF string, extracts LINE, LWPOLYLINE/POLYLINE, CIRCLE, ARC,
 * and TEXT/MTEXT entities, normalizes them to top-left (0,0) with Y-down screen
 * coordinates, and scales them to LeoWire grid units.
 */
export function parseDxfToPrimitives(
  dxfText: string,
  options: DxfParseOptions = {}
): DxfParseResult {
  if (!dxfText || !dxfText.trim()) {
    return { primitives: [], width: 0, height: 0 };
  }
  if (dxfText.length > MAX_DXF_BYTES) {
    throw new Error('Invalid DXF file: file exceeds 10 MB size limit.');
  }

  const gridSize = options.gridSize ?? GRID_SIZE;
  const pairs = tokenizeDxf(dxfText);
  const entityPairs = extractEntityPairs(pairs);
  const rawEntities = parseRawEntities(entityPairs);

  if (rawEntities.length === 0) {
    return { primitives: [], width: 0, height: 0 };
  }

  const { minX, minY, maxX, maxY } = computeBounds(rawEntities);
  const rawW = Math.max(0, maxX - minX);
  const rawH = Math.max(0, maxY - minY);
  const maxRaw = Math.max(rawW, rawH);

  let scale = options.scale;
  if (scale === undefined) {
    const mmScale = gridSize / 4; // 5px per mm (1 grid unit = 20px = 4mm)
    if (maxRaw === 0) {
      scale = 1;
    } else {
      const naturalMax = maxRaw * mmScale;
      if (naturalMax < gridSize * 2) {
        scale = (gridSize * 6) / maxRaw;
      } else if (naturalMax > gridSize * 12) {
        scale = (gridSize * 8) / maxRaw;
      } else {
        scale = mmScale;
      }
    }
  }

  const tx = (x: number) => Math.round((x - minX) * scale! * 100) / 100;
  // Flip Y from DXF Y-up to LeoWire Y-down, with top at 0
  const ty = (y: number) => Math.round((maxY - y) * scale! * 100) / 100;

  const primitives: VectorPrimitive[] = [];

  for (const e of rawEntities) {
    if (e.kind === 'line') {
      primitives.push({
        type: 'line',
        x1: tx(e.x1),
        y1: ty(e.y1),
        x2: tx(e.x2),
        y2: ty(e.y2),
        strokeWidth: 1.5,
        color: e.color,
      });
    } else if (e.kind === 'polyline') {
      const flat: number[] = [];
      for (const pt of e.points) {
        flat.push(tx(pt.x), ty(pt.y));
      }
      primitives.push({
        type: 'polyline',
        points: flat,
        closed: e.closed,
        strokeWidth: 1.5,
        color: e.color,
      });
    } else if (e.kind === 'circle') {
      const r = Math.round(e.r * scale * 100) / 100;
      primitives.push({
        type: 'circle',
        x: tx(e.cx),
        y: ty(e.cy),
        radius: r,
        strokeWidth: 1.5,
        color: e.color,
      });
    } else if (e.kind === 'arc') {
      const r = Math.round(e.r * scale * 100) / 100;
      const sweep = (((e.endAngle - e.startAngle) % 360) + 360) % 360 || 360;
      const rotation = (((360 - e.endAngle) % 360) + 360) % 360;
      primitives.push({
        type: 'arc',
        x: tx(e.cx),
        y: ty(e.cy),
        innerRadius: r,
        outerRadius: r,
        angle: Math.round(sweep * 100) / 100,
        rotation: Math.round(rotation * 100) / 100,
        strokeWidth: 1.5,
        color: e.color,
      });
    } else if (e.kind === 'text') {
      const fontSize = Math.max(8, Math.min(20, Math.round(e.height * scale)));
      primitives.push({
        type: 'text',
        x: tx(e.x),
        y: Math.max(0, ty(e.y) - fontSize),
        text: e.text,
        fontSize,
        align: e.align,
        color: e.color,
      });
    }
  }

  const width = Math.max(gridSize, Math.ceil((rawW * scale) / gridSize) * gridSize);
  const height = Math.max(gridSize, Math.ceil((rawH * scale) / gridSize) * gridSize);

  return { primitives, width, height };
}
