import {
  MacroDefinition,
  MacroRepresentationType,
  MacroVariant,
  PlacedSymbol,
  Wire,
} from '../../types/schema';
import { GRID_SIZE } from '../../data/symbolLibrary';
import { snapToGrid } from '../../utils/geometry';

export interface MacroPlacementResult {
  symbols: PlacedSymbol[];
  wires: Wire[];
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function resolveMacroPlacement(
  variant: MacroVariant,
  rawX: number,
  rawY: number,
  deviceTag: string,
  pageId: string,
  partNumber = '',
  gridSize = GRID_SIZE
): MacroPlacementResult {
  const anchorX = snapToGrid(rawX, gridSize);
  const anchorY = snapToGrid(rawY, gridSize);

  const symbols: PlacedSymbol[] = variant.symbols.map((entry) => ({
    id: makeId('sym'),
    symbolDefId: entry.symbolDefId,
    pageId,
    x: snapToGrid(anchorX + entry.offsetX, gridSize),
    y: snapToGrid(anchorY + entry.offsetY, gridSize),
    rotation: entry.rotation ?? 0,
    mirrorX: entry.mirrorX,
    deviceTag,
    functionText: entry.functionText || variant.name,
    partNumber,
    technicalData: entry.technicalData || '',
    pinLabels: { ...(entry.pinLabels || {}) },
    functionTemplateId: entry.functionTemplateId,
    representationType: variant.representationType,
  }));

  const wires: Wire[] = (variant.wires || []).map((w) => ({
    id: makeId('wire'),
    pageId,
    netName: w.netName || '',
    wireNumber: '',
    color: w.color || 'BK',
    gauge: w.gauge || '1.0 mm²',
    points: w.points.map((pt) => ({
      x: snapToGrid(anchorX + pt.x, gridSize),
      y: snapToGrid(anchorY + pt.y, gridSize),
    })),
    startConnection: null,
    endConnection: null,
  }));

  return { symbols, wires };
}

export function cycleVariantInRepresentation(
  macro: MacroDefinition,
  currentVariantId: string
): MacroVariant | null {
  if (macro.variants.length === 0) return null;
  const current =
    macro.variants.find((v) => v.id === currentVariantId) || macro.variants[0];
  const sameRep = macro.variants.filter(
    (v) => v.representationType === current.representationType
  );
  if (sameRep.length <= 1) return current;
  const idx = sameRep.findIndex((v) => v.id === current.id);
  return sameRep[(idx + 1) % sameRep.length];
}

const REP_ORDER: MacroRepresentationType[] = [
  'MultiLine',
  'SingleLine',
  'Overview',
  'PanelLayout',
];

export function cycleRepresentationType(
  macro: MacroDefinition,
  currentVariantId: string
): MacroVariant | null {
  if (macro.variants.length === 0) return null;
  const current =
    macro.variants.find((v) => v.id === currentVariantId) || macro.variants[0];
  const availableReps = REP_ORDER.filter((rep) =>
    macro.variants.some((v) => v.representationType === rep)
  );
  if (availableReps.length <= 1) return current;
  const idx = availableReps.indexOf(current.representationType);
  const nextRep = availableReps[(idx + 1) % availableReps.length];
  return macro.variants.find((v) => v.representationType === nextRep) || current;
}
