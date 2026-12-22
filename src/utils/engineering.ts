import {
  ERCError,
  InterruptionPoint,
  PlacedSymbol,
  Project,
  SchematicPage,
  Wire,
} from '../types/schema';
import { SYMBOL_MAP } from '../data/symbolLibrary';
import { getAllSymbolWorldPins, getZoneCoordinate, isPointOnSegment } from './geometry';
import { aggregateBOM, AggregatedBOMRow } from '../core/bom/aggregate';

export type BOMRow = AggregatedBOMRow;

export interface WireListRow {
  wireNumber: string;
  netName: string;
  color: string;
  gauge: string;
  from: string;
  to: string;
  pageRef: string;
}

export interface ContactImageEntry {
  pins: string;
  location: string;
  type: 'NO' | 'NC' | 'PWR';
}

export function getDeviceContactImage(
  project: Project,
  coilSymbol: PlacedSymbol
): ContactImageEntry[] {
  const def = SYMBOL_MAP[coilSymbol.symbolDefId];
  if (!def || (def.category !== 'Coils & Relays' && coilSymbol.symbolDefId !== 'brk-overload-3p')) {
    return [];
  }
  const tag = coilSymbol.deviceTag.trim().toUpperCase();
  if (!tag) return [];

  const entries: ContactImageEntry[] = [];
  for (const page of project.pages) {
    for (const sym of page.symbols) {
      if (sym.id === coilSymbol.id) continue;
      if (sym.deviceTag.trim().toUpperCase() !== tag) continue;
      const sDef = SYMBOL_MAP[sym.symbolDefId];
      if (!sDef || sDef.category !== 'Contacts') continue;

      const zone = getZoneCoordinate(page, sym.x, sym.y);
      const loc = `/${page.pageNumber}.${zone}`;
      if (sym.symbolDefId === 'cnt-power-3p') {
        entries.push({ pins: '1-6', location: loc, type: 'PWR' });
      } else if (sym.symbolDefId === 'cnt-nc-1p' || sym.symbolDefId === 'cnt-ol-nc') {
        const p1 = sym.pinLabels[sDef.connectionPoints[0]?.id] || sDef.connectionPoints[0]?.label || '21';
        const p2 = sym.pinLabels[sDef.connectionPoints[1]?.id] || sDef.connectionPoints[1]?.label || '22';
        entries.push({ pins: `${p1}-${p2}`, location: loc, type: 'NC' });
      } else {
        const p1 = sym.pinLabels[sDef.connectionPoints[0]?.id] || sDef.connectionPoints[0]?.label || '13';
        const p2 = sym.pinLabels[sDef.connectionPoints[1]?.id] || sDef.connectionPoints[1]?.label || '14';
        entries.push({ pins: `${p1}-${p2}`, location: loc, type: 'NO' });
      }
    }
  }
  return entries;
}

export function formatPageRef(page: SchematicPage): string {
  return `${page.higherLevelFunction}${page.mountingLocation}/${page.pageNumber}`;
}

export function getCrossReferenceLabel(
  project: Project,
  currentPage: SchematicPage,
  ip: InterruptionPoint
): string {
  const matches: string[] = [];
  for (const page of project.pages) {
    for (const other of page.interruptionPoints) {
      if (other.id === ip.id) continue;
      if (other.netName.trim().toUpperCase() === ip.netName.trim().toUpperCase()) {
        const zone = getZoneCoordinate(page, other.x, other.y);
        if (
          page.higherLevelFunction === currentPage.higherLevelFunction &&
          page.mountingLocation === currentPage.mountingLocation
        ) {
          matches.push(`/${page.pageNumber}.${zone}`);
        } else {
          matches.push(`${page.higherLevelFunction}${page.mountingLocation}/${page.pageNumber}.${zone}`);
        }
      }
    }
  }
  if (matches.length === 0) return '→ ?';
  return `→ ${matches.slice(0, 2).join(', ')}`;
}

function isPointConnectedToAnyWire(
  x: number,
  y: number,
  wires: Wire[],
  tolerance = 6
): boolean {
  for (const w of wires) {
    for (let i = 0; i < w.points.length - 1; i++) {
      if (
        isPointOnSegment(
          x,
          y,
          w.points[i].x,
          w.points[i].y,
          w.points[i + 1].x,
          w.points[i + 1].y,
          tolerance
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

export function runERC(project: Project): ERCError[] {
  const errors: ERCError[] = [];

  // Track coil/primary device tags to detect collisions on same-type main devices
  const primaryDeviceMap = new Map<string, { pageId: string; sym: PlacedSymbol }[]>();
  const ipNetCount = new Map<string, number>();

  for (const page of project.pages) {
    for (const ip of page.interruptionPoints) {
      const key = ip.netName.trim().toUpperCase();
      ipNetCount.set(key, (ipNetCount.get(key) || 0) + 1);
    }
  }

  for (const page of project.pages) {
    // 1. Check symbols
    for (const sym of page.symbols) {
      const def = SYMBOL_MAP[sym.symbolDefId];
      if (!def) continue;

      // Track non-contact/non-terminal main devices for duplicate DT check
      const isAux = def.category === 'Contacts' || def.category === 'Terminals';
      if (!isAux && sym.deviceTag.trim()) {
        const key = `${sym.deviceTag.trim()}::${def.category}`;
        const list = primaryDeviceMap.get(key) || [];
        list.push({ pageId: page.id, sym });
        primaryDeviceMap.set(key, list);
      }

      // Missing part number
      if (!sym.partNumber || !sym.partNumber.trim()) {
        errors.push({
          id: `erc-part-${sym.id}`,
          severity: 'warning',
          code: 'MISSING_PART',
          message: `${sym.deviceTag || def.name} is missing a Part Number.`,
          pageId: page.id,
          elementId: sym.id,
          elementType: 'symbol',
          x: sym.x,
          y: sym.y,
        });
      }

      // Unconnected pins
      const worldPins = getAllSymbolWorldPins(sym);
      for (const pin of worldPins) {
        const connected = isPointConnectedToAnyWire(pin.worldX, pin.worldY, page.wires, 6);
        if (!connected) {
          errors.push({
            id: `erc-pin-${sym.id}-${pin.id}`,
            severity: 'warning',
            code: 'FLOATING_PIN',
            message: `Unconnected pin ${sym.deviceTag || def.code}:${sym.pinLabels[pin.id] || pin.label}`,
            pageId: page.id,
            elementId: sym.id,
            elementType: 'symbol',
            x: pin.worldX,
            y: pin.worldY,
          });
        }
      }
    }

    // 2. Check Interruption Points
    for (const ip of page.interruptionPoints) {
      const key = ip.netName.trim().toUpperCase();
      if ((ipNetCount.get(key) || 0) < 2) {
        errors.push({
          id: `erc-ip-${ip.id}`,
          severity: 'warning',
          code: 'UNPAIRED_XREF',
          message: `Interruption point "${ip.netName}" has no matching cross-reference target.`,
          pageId: page.id,
          elementId: ip.id,
          elementType: 'interruption',
          x: ip.x,
          y: ip.y,
        });
      }
    }

    // 3. Check Wires for zero-length or missing net
    for (const wire of page.wires) {
      if (wire.points.length < 2) {
        errors.push({
          id: `erc-wire-deg-${wire.id}`,
          severity: 'error',
          code: 'INVALID_WIRE',
          message: `Wire ${wire.wireNumber || wire.id} has fewer than 2 vertices.`,
          pageId: page.id,
          elementId: wire.id,
          elementType: 'wire',
          x: wire.points[0]?.x,
          y: wire.points[0]?.y,
        });
      }
    }
  }

  // 4. Duplicate Device Tag errors
  for (const [, entries] of primaryDeviceMap.entries()) {
    if (entries.length > 1) {
      for (const entry of entries) {
        errors.push({
          id: `erc-dup-${entry.sym.id}`,
          severity: 'error',
          code: 'DUPLICATE_DT',
          message: `Duplicate Device Tag "${entry.sym.deviceTag}" in same category.`,
          pageId: entry.pageId,
          elementId: entry.sym.id,
          elementType: 'symbol',
          x: entry.sym.x,
          y: entry.sym.y,
        });
      }
    }
  }

  return errors;
}

export function generateBOM(project: Project): BOMRow[] {
  return aggregateBOM(project);
}

function resolveEndpointLabel(
  page: SchematicPage,
  x: number,
  y: number
): string {
  for (const sym of page.symbols) {
    const pins = getAllSymbolWorldPins(sym);
    for (const pin of pins) {
      if (Math.hypot(pin.worldX - x, pin.worldY - y) <= 6) {
        const label = sym.pinLabels[pin.id] || pin.label;
        return `${sym.deviceTag || sym.id}:${label}`;
      }
    }
  }
  for (const ip of page.interruptionPoints) {
    if (Math.hypot(ip.x - x, ip.y - y) <= 8) {
      return `XREF:${ip.netName}`;
    }
  }
  // Check if it lands on another wire (T-junction)
  for (const w of page.wires) {
    for (let i = 0; i < w.points.length - 1; i++) {
      const p1 = w.points[i];
      const p2 = w.points[i + 1];
      if (isPointOnSegment(x, y, p1.x, p1.y, p2.x, p2.y, 4)) {
        // Only if not an endpoint of that same segment
        const isEnd =
          (Math.hypot(p1.x - x, p1.y - y) <= 2 && i === 0) ||
          (Math.hypot(p2.x - x, p2.y - y) <= 2 && i === w.points.length - 2);
        if (!isEnd) {
          return `TEE(${w.wireNumber || w.netName || 'NET'})`;
        }
      }
    }
  }
  return `(${x},${y})`;
}

export function generateWireList(project: Project): WireListRow[] {
  const rows: WireListRow[] = [];
  for (const page of project.pages) {
    const pageRef = formatPageRef(page);
    for (const wire of page.wires) {
      if (wire.points.length < 2) continue;
      const start = wire.points[0];
      const end = wire.points[wire.points.length - 1];
      rows.push({
        wireNumber: wire.wireNumber || '-',
        netName: wire.netName || '-',
        color: wire.color || 'BK',
        gauge: wire.gauge || '1.5 mm²',
        from: resolveEndpointLabel(page, start.x, start.y),
        to: resolveEndpointLabel(page, end.x, end.y),
        pageRef,
      });
    }
  }
  return rows;
}
