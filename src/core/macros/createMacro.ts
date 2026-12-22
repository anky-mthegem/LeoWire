import {
  MacroDefinition,
  MacroRepresentationType,
  MacroSymbolEntry,
  MacroVariant,
  MacroWireEntry,
  PlacedSymbol,
  Wire,
} from '../../types/schema';
import { GRID_SIZE, SYMBOL_MAP } from '../../data/symbolLibrary';
import { snapToGrid } from '../../utils/geometry';

export interface CreateMacroInput {
  name: string;
  manufacturer?: string;
  category?: string;
  variantName?: string;
  representationType: MacroRepresentationType;
  symbols: PlacedSymbol[];
  wires: Wire[];
  existingMacro?: MacroDefinition;
  gridSize?: number;
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createMacroFromSelection(input: CreateMacroInput): MacroDefinition {
  const gridSize = input.gridSize || GRID_SIZE;
  const { symbols, wires } = input;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of symbols) {
    const def = SYMBOL_MAP[s.symbolDefId];
    const w = def?.width || 40;
    const h = def?.height || 40;
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x + w);
    maxY = Math.max(maxY, s.y + h);
  }

  for (const w of wires) {
    for (const pt of w.points) {
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = gridSize * 2;
    maxY = gridSize * 2;
  }

  const anchorX = snapToGrid(minX, gridSize);
  const anchorY = snapToGrid(minY, gridSize);

  const macroSymbols: MacroSymbolEntry[] = symbols.map((s) => ({
    symbolDefId: s.symbolDefId,
    offsetX: snapToGrid(s.x - anchorX, gridSize),
    offsetY: snapToGrid(s.y - anchorY, gridSize),
    rotation: s.rotation,
    mirrorX: s.mirrorX,
    functionText: s.functionText,
    technicalData: s.technicalData,
    functionTemplateId: s.functionTemplateId,
    pinLabels: { ...s.pinLabels },
  }));

  const macroWires: MacroWireEntry[] = wires.map((w) => ({
    points: w.points.map((pt) => ({
      x: snapToGrid(pt.x - anchorX, gridSize),
      y: snapToGrid(pt.y - anchorY, gridSize),
    })),
    netName: w.netName,
    color: w.color,
    gauge: w.gauge,
  }));

  const variantId = makeId('var');
  const variant: MacroVariant = {
    id: variantId,
    name: input.variantName || `${input.representationType} View`,
    representationType: input.representationType,
    symbols: macroSymbols,
    wires: macroWires,
    width: Math.max(1, Math.ceil((maxX - anchorX) / gridSize)),
    height: Math.max(1, Math.ceil((maxY - anchorY) / gridSize)),
  };

  if (input.existingMacro) {
    return {
      ...input.existingMacro,
      variants: [...input.existingMacro.variants, variant],
    };
  }

  return {
    id: makeId('macro'),
    name: input.name,
    manufacturer: input.manufacturer || 'Custom',
    category: input.category || 'User Macros',
    variants: [variant],
    defaultVariantId: variantId,
  };
}
