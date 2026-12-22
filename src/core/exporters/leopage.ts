import {
  InterruptionPoint,
  PlacedSymbol,
  SchematicPage,
  TextAnnotation,
  Wire,
  WireEndpoint,
} from '../../types/schema';

export interface LeoPageBundle {
  format: 'leopage-v1';
  exportedAt: string;
  page: SchematicPage;
}

function freshId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function remapEndpoint(
  endpoint: WireEndpoint,
  symbolIdMap: Map<string, string>,
  wireIdMap: Map<string, string>,
  interruptionIdMap: Map<string, string>
): WireEndpoint {
  if (!endpoint) return null;
  if (endpoint.kind === 'pin') {
    return {
      ...endpoint,
      symbolId: symbolIdMap.get(endpoint.symbolId) ?? endpoint.symbolId,
    };
  }
  if (endpoint.kind === 'wire') {
    return {
      ...endpoint,
      wireId: wireIdMap.get(endpoint.wireId) ?? endpoint.wireId,
    };
  }
  if (endpoint.kind === 'interruption') {
    return {
      ...endpoint,
      interruptionId: interruptionIdMap.get(endpoint.interruptionId) ?? endpoint.interruptionId,
    };
  }
  return endpoint;
}

export function serializeLeopage(page: SchematicPage): string {
  const bundle: LeoPageBundle = {
    format: 'leopage-v1',
    exportedAt: new Date().toISOString(),
    page: structuredClone(page),
  };
  return JSON.stringify(bundle, null, 2);
}

const MAX_LEOPAGE_BYTES = 10 * 1024 * 1024;

function stripUnsafeJsonKeys(key: string, value: unknown): unknown {
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
    return undefined;
  }
  return value;
}

export function parseLeopage(jsonText: string): SchematicPage {
  if (jsonText.length > MAX_LEOPAGE_BYTES) {
    throw new Error('Invalid .leopage file: file exceeds 10 MB size limit.');
  }
  let parsed: Partial<LeoPageBundle>;
  try {
    parsed = JSON.parse(jsonText, stripUnsafeJsonKeys) as Partial<LeoPageBundle>;
  } catch {
    throw new Error('Invalid .leopage file: malformed JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || parsed.format !== 'leopage-v1') {
    throw new Error('Invalid .leopage file: missing or unsupported format header.');
  }

  const raw = parsed.page as Partial<SchematicPage> | undefined;
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid .leopage file: missing page payload.');
  }
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    throw new Error('Invalid .leopage file: page.id must be a non-empty string.');
  }
  if (typeof raw.title !== 'string' || raw.title.trim().length === 0) {
    throw new Error('Invalid .leopage file: page.title must be a non-empty string.');
  }
  if (typeof raw.pageNumber !== 'number' || !Number.isFinite(raw.pageNumber)) {
    throw new Error('Invalid .leopage file: page.pageNumber must be a valid number.');
  }
  if (!Array.isArray(raw.symbols)) {
    throw new Error('Invalid .leopage file: page.symbols must be an array.');
  }
  if (!Array.isArray(raw.wires)) {
    throw new Error('Invalid .leopage file: page.wires must be an array.');
  }
  if (!Array.isArray(raw.interruptionPoints)) {
    throw new Error('Invalid .leopage file: page.interruptionPoints must be an array.');
  }
  if (!Array.isArray(raw.annotations)) {
    throw new Error('Invalid .leopage file: page.annotations must be an array.');
  }

  for (const sym of raw.symbols) {
    if (!sym || typeof sym !== 'object' || typeof sym.id !== 'string' || !Number.isFinite(sym.x) || !Number.isFinite(sym.y)) {
      throw new Error('Invalid .leopage file: malformed symbol entry.');
    }
  }
  for (const wire of raw.wires) {
    if (!wire || typeof wire !== 'object' || typeof wire.id !== 'string' || !Array.isArray(wire.points)) {
      throw new Error('Invalid .leopage file: malformed wire entry.');
    }
  }
  for (const ip of raw.interruptionPoints) {
    if (!ip || typeof ip !== 'object' || typeof ip.id !== 'string' || !Number.isFinite(ip.x) || !Number.isFinite(ip.y)) {
      throw new Error('Invalid .leopage file: malformed interruptionPoint entry.');
    }
  }
  for (const ann of raw.annotations) {
    if (!ann || typeof ann !== 'object' || typeof ann.id !== 'string' || !Number.isFinite(ann.x) || !Number.isFinite(ann.y)) {
      throw new Error('Invalid .leopage file: malformed annotation entry.');
    }
  }

  const newPageId = freshId('page');

  const symbolIdMap = new Map<string, string>();
  const wireIdMap = new Map<string, string>();
  const interruptionIdMap = new Map<string, string>();

  for (const sym of raw.symbols) {
    symbolIdMap.set(sym.id, freshId('sym'));
  }
  for (const wire of raw.wires) {
    wireIdMap.set(wire.id, freshId('wire'));
  }
  for (const ip of raw.interruptionPoints) {
    interruptionIdMap.set(ip.id, freshId('ip'));
  }

  const symbols: PlacedSymbol[] = raw.symbols.map((sym) => ({
    ...structuredClone(sym),
    id: symbolIdMap.get(sym.id) ?? freshId('sym'),
    pageId: newPageId,
  }));

  const wires: Wire[] = raw.wires.map((wire) => ({
    ...structuredClone(wire),
    id: wireIdMap.get(wire.id) ?? freshId('wire'),
    pageId: newPageId,
    startConnection: remapEndpoint(wire.startConnection, symbolIdMap, wireIdMap, interruptionIdMap),
    endConnection: remapEndpoint(wire.endConnection, symbolIdMap, wireIdMap, interruptionIdMap),
  }));

  const interruptionPoints: InterruptionPoint[] = raw.interruptionPoints.map((ip) => ({
    ...structuredClone(ip),
    id: interruptionIdMap.get(ip.id) ?? freshId('ip'),
    pageId: newPageId,
  }));

  const annotations: TextAnnotation[] = raw.annotations.map((ann) => ({
    ...structuredClone(ann),
    id: freshId('ann'),
    pageId: newPageId,
  }));

  return {
    id: newPageId,
    higherLevelFunction: typeof raw.higherLevelFunction === 'string' ? raw.higherLevelFunction : '=A1',
    mountingLocation: typeof raw.mountingLocation === 'string' ? raw.mountingLocation : '+CAB1',
    pageNumber: raw.pageNumber,
    title: raw.title,
    sheetSize: raw.sheetSize || 'A3',
    orientation: 'landscape',
    gridSpacing: typeof raw.gridSpacing === 'number' && raw.gridSpacing > 0 ? raw.gridSpacing : 20,
    type: raw.type || 'MultiLine',
    locked: Boolean(raw.locked),
    symbols,
    wires,
    interruptionPoints,
    annotations,
  };
}
