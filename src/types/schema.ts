import { createWireColorScheme } from '../data/wireColorPresets';

export type StandardType = 'IEC' | 'NFPA';
export type SheetSize = 'A4' | 'A3' | 'A2';
export type PageType = 'MultiLine' | 'SingleLine' | 'PanelLayout' | 'Report';
export type WorkspaceMode = 'Schematic' | 'Panel2D' | 'Reports' | 'Review';
export type MacroRepresentationType = 'MultiLine' | 'SingleLine' | 'Overview' | 'PanelLayout';
export type ProjectTemplateId = 'IEC_tpl001' | 'NFPA_tpl001' | 'Empty_IEC_tpl';

export interface ProjectProperties {
  description?: string;
  jobNumber?: string;
  commissionNumber?: string;
  customerCompany?: string;
  customerAddress?: string;
  customerCity?: string;
  customerCountry?: string;
  customerContact?: string;
  customerPhoneEmail?: string;
  manufacturerName?: string;
  manufacturerAddress?: string;
  manufacturerLogoPath?: string;
  drawnBy?: string;
  drawnDate?: string;
  checkedBy?: string;
  checkedDate?: string;
  approvedBy?: string;
  approvedDate?: string;
  revisionIndex?: string;
  revisionDate?: string;
  voltageSupply?: string;
  controlVoltage?: string;
  standardsApplied?: string;
  notes?: string;
}

export interface ProjectStructureSettings {
  higherLevelFunction: string;
  higherLevelMode: 'Identifying' | 'Describing';
  mountingLocation: string;
  functionalAssignment?: string;
  installationSite?: string;
  documentType?: string;
  userDefinedStructure?: string;
  separator: string;
  mandatoryStructure: boolean;
}

export interface ProjectSettings {
  units: 'metric' | 'imperial';
  plotFrame: string;
  symbolLibraries: string[];
  xrefFormat: 'Page.Column' | 'Full.Zone';
  deviceTagFormat: string;
  wireNumberFormat: string;
  primaryLanguage: string;
  secondaryLanguage?: string;
}

export interface WireColorCodeEntry {
  id: string;
  netPattern: string;
  colorName: string;
  hex: string;
  stripeHex?: string;
  represents: string;
}

export type WireColorStandardPresetId =
  | 'INDIA_RYB'
  | 'BIS_IS11353_IEC'
  | 'IEC_60204_1'
  | 'CUSTOM';

export interface WireColorStandardPreset {
  preset: WireColorStandardPresetId;
  entries: WireColorCodeEntry[];
}

export interface ProjectRevisionEntry {
  index: string;
  description: string;
  date: string;
  author: string;
  approvalState: 'Draft' | 'In Review' | 'Approved' | 'Released';
}

export type FunctionTemplateType =
  | 'DI'
  | 'DQ'
  | 'AI'
  | 'AQ'
  | 'Power'
  | 'Coil'
  | 'Contact'
  | 'Terminal';

export interface PartFunctionTemplate {
  id: string;
  functionType: FunctionTemplateType;
  label: string;
  address?: string;
  pinIds: string[];
  description: string;
}

export interface MacroSymbolEntry {
  symbolDefId: string;
  offsetX: number;
  offsetY: number;
  rotation?: 0 | 90 | 180 | 270;
  mirrorX?: boolean;
  functionText?: string;
  technicalData?: string;
  functionTemplateId?: string;
  pinLabels?: Record<string, string>;
}

export interface MacroWireEntry {
  points: { x: number; y: number }[];
  netName?: string;
  color?: string;
  gauge?: string;
}

export interface MacroGraphic {
  type: 'rect' | 'text';
  x: number;
  y: number;
  width?: number;
  height?: number;
  text?: string;
  color?: string;
}

export interface MacroVariant {
  id: string;
  name: string;
  representationType: MacroRepresentationType;
  symbols: MacroSymbolEntry[];
  wires?: MacroWireEntry[];
  graphics?: MacroGraphic[];
  width: number;  // in grid units
  height: number; // in grid units
}

export interface MacroDefinition {
  id: string;
  name: string;
  manufacturer: string;
  category: string;
  variants: MacroVariant[];
  defaultVariantId: string;
}

export type SymbolCategory =
  | 'Power'
  | 'Breakers & Fuses'
  | 'Coils & Relays'
  | 'Contacts'
  | 'Pushbuttons & Switches'
  | 'Motors'
  | 'Terminals'
  | 'PLC I/O'
  | 'Special & Routing'
  | 'Transformers & Drives'
  | 'Sensors & Safety'
  | 'Meters & Instruments'
  | 'Electronics & Logic'
  | 'Fluid & Building';

export type PinDirection = 'N' | 'S' | 'E' | 'W';
export type PinType = 'power' | 'control' | 'pe' | 'signal';

export type VectorPrimitive =
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; strokeWidth?: number; dash?: number[]; color?: string }
  | { type: 'rect'; x: number; y: number; width: number; height: number; strokeWidth?: number; dash?: number[]; fill?: string; color?: string }
  | { type: 'circle'; x: number; y: number; radius: number; strokeWidth?: number; fill?: string; color?: string }
  | { type: 'arc'; x: number; y: number; innerRadius: number; outerRadius: number; angle: number; rotation?: number; strokeWidth?: number; color?: string }
  | { type: 'polyline'; points: number[]; closed?: boolean; strokeWidth?: number; fill?: string; color?: string }
  | { type: 'text'; x: number; y: number; text: string; fontSize?: number; color?: string; align?: 'left' | 'center' | 'right' };

export interface ConnectionPoint {
  id: string;
  label: string;
  x: number;
  y: number;
  direction: PinDirection;
  type: PinType;
}

export interface SymbolDefinition {
  id: string;
  code: string;
  name: string;
  category: SymbolCategory;
  standard: StandardType;
  prefix: string;
  width: number;
  height: number;
  defaultPartNumber?: string;
  defaultTechnicalData?: string;
  primitives: VectorPrimitive[];
  connectionPoints: ConnectionPoint[];
}

export interface PlacedSymbol {
  id: string;
  symbolDefId: string;
  pageId: string;
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  mirrorX?: boolean;
  deviceTag: string;
  functionText: string;
  partNumber: string;
  technicalData: string;
  pinLabels: Record<string, string>;
  functionTemplateId?: string;
  representationType?: MacroRepresentationType;
}

export interface WirePoint {
  x: number;
  y: number;
}

export type WireEndpoint =
  | { kind: 'pin'; symbolId: string; pinId: string }
  | { kind: 'wire'; wireId: string; x: number; y: number }
  | { kind: 'interruption'; interruptionId: string }
  | null;

export interface Wire {
  id: string;
  pageId: string;
  netName: string;
  wireNumber: string;
  color: string;
  stripeHex?: string;
  gauge: string;
  points: WirePoint[];
  startConnection: WireEndpoint;
  endConnection: WireEndpoint;
}

export interface InterruptionPoint {
  id: string;
  pageId: string;
  netName: string;
  x: number;
  y: number;
  direction: 'L' | 'R' | 'U' | 'D';
  description?: string;
}

export interface TextAnnotation {
  id: string;
  pageId: string;
  x: number;
  y: number;
  text: string;
  fontSize: number;
  color?: string;
}

export interface SchematicPage {
  id: string;
  higherLevelFunction: string; // e.g. =A1
  mountingLocation: string;    // e.g. +CAB1
  pageNumber: number;
  title: string;
  sheetSize: SheetSize;
  orientation: 'landscape';
  gridSpacing: number; // px per grid unit (default 20px = 4mm scaled)
  type: PageType;
  locked?: boolean;
  symbols: PlacedSymbol[];
  wires: Wire[];
  interruptionPoints: InterruptionPoint[];
  annotations: TextAnnotation[];
}

export type PanelCollisionClass = 'power' | 'drive' | 'control' | 'signal' | 'terminal';

export interface PartRecord {
  partNumber: string;
  manufacturer: string;
  description: string;
  category: string;
  voltageRating?: string;
  currentRating?: string;
  footprint?: string;
  macroId?: string;
  functionTemplates?: PartFunctionTemplate[];
  dimensionsMm?: { w: number; h: number; d: number };
  clearanceMm?: { top: number; bottom: number; left: number; right: number };
  mountType?: 'DIN' | 'Plate' | 'Door';
  railClipOffsetMm?: number;
  collisionClass?: PanelCollisionClass;
}

export type PanelType = 'Backplate' | 'Door' | 'SubPanel' | 'JunctionBox';

export interface PanelRail {
  id: string;
  railType: 'TS35x7.5' | 'TS35x15' | 'TS15' | 'G-Rail';
  xMm: number;
  yMm: number;
  lengthMm: number;
  orientation: 'horizontal' | 'vertical';
}

export interface PanelDuct {
  id: string;
  xMm: number;
  yMm: number;
  lengthMm: number;
  widthMm: number;
  orientation: 'horizontal' | 'vertical';
}

export interface PanelLockedArea {
  id: string;
  label: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

export interface PanelDimension {
  id: string;
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
  label?: string;
}

export interface PlacedPanelComponent {
  id: string;
  deviceTag: string;
  partNumber: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotation: 0 | 90 | 180 | 270;
  snappedRailId?: string;
  legendItemNo?: number;
}

export interface PanelCutout {
  id: string;
  shape: 'rect' | 'circle';
  label: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  diameterMm?: number;
}

export interface PanelDefinition {
  id: string;
  name: string;
  mountingLocation: string;
  panelType: PanelType;
  widthMm: number;
  heightMm: number;
  depthMm?: number;
  scale: number;
  gridMm: number;
  rails: PanelRail[];
  ducts: PanelDuct[];
  lockedAreas: PanelLockedArea[];
  cutouts?: PanelCutout[];
  placedComponents: PlacedPanelComponent[];
  dimensions: PanelDimension[];
}

export interface ReviewComment {
  id: string;
  pageId: string;
  author: string;
  text: string;
  zone: string;
  x: number;
  y: number;
  resolved: boolean;
  createdAt: string;
}

export interface PanelPlacement {
  deviceTag: string;
  x: number;
  y: number;
  widthMm: number;
  heightMm: number;
  powerLossW: number;
}

export interface Project {
  schemaVersion?: number;
  id: string;
  name: string;
  client: string;
  author: string;
  revision: string;
  standard: StandardType;
  createdAt: string;
  updatedAt: string;
  storagePath?: string;
  templateId?: ProjectTemplateId;
  properties?: ProjectProperties;
  structure?: ProjectStructureSettings;
  settings?: ProjectSettings;
  revisionsHistory?: ProjectRevisionEntry[];
  pages: SchematicPage[];
  partsDatabase: PartRecord[];
  macros?: MacroDefinition[];
  globalTags: string[];
  reviewComments?: ReviewComment[];
  panelPlacements?: PanelPlacement[];
  panels?: PanelDefinition[];
  wireColorScheme?: WireColorStandardPreset;
}

export const CURRENT_SCHEMA_VERSION = 2;

const MAX_PROJECT_JSON_BYTES = 25 * 1024 * 1024;
const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function safeParseJson<T = unknown>(
  text: string,
  maxBytes = MAX_PROJECT_JSON_BYTES
): T {
  if (typeof text !== 'string') {
    throw new Error('Invalid JSON input: expected string.');
  }
  if (text.length > maxBytes) {
    throw new Error(`File exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`);
  }
  return JSON.parse(text, (key, value) => {
    if (FORBIDDEN_JSON_KEYS.has(key)) return undefined;
    return value;
  }) as T;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function migrateProject(raw: unknown): Project {
  if (!isPlainRecord(raw)) {
    throw new Error('Invalid .leowire project: expected a JSON object.');
  }
  if (!Array.isArray(raw.pages)) {
    throw new Error('Invalid .leowire project: missing or invalid "pages" array.');
  }

  const p = raw as unknown as Partial<Project>;
  const defaultStd: StandardType = p.standard === 'NFPA' ? 'NFPA' : 'IEC';
  const rawProps = isPlainRecord(p.properties) ? (p.properties as ProjectProperties) : {};
  const rawStruct = isPlainRecord(p.structure) ? (p.structure as ProjectStructureSettings) : undefined;
  const rawSettings = isPlainRecord(p.settings) ? (p.settings as ProjectSettings) : undefined;

  const sanitizedPages: SchematicPage[] = raw.pages
    .filter((pg): pg is SchematicPage => isPlainRecord(pg) && typeof pg.id === 'string')
    .map((pg, idx) => ({
      ...pg,
      higherLevelFunction: typeof pg.higherLevelFunction === 'string' ? pg.higherLevelFunction : '=A1',
      mountingLocation: typeof pg.mountingLocation === 'string' ? pg.mountingLocation : '+CAB1',
      pageNumber: typeof pg.pageNumber === 'number' ? pg.pageNumber : idx + 1,
      title: typeof pg.title === 'string' ? pg.title : `Page ${idx + 1}`,
      sheetSize: pg.sheetSize === 'A4' || pg.sheetSize === 'A2' ? pg.sheetSize : 'A3',
      orientation: 'landscape',
      gridSpacing: typeof pg.gridSpacing === 'number' && pg.gridSpacing > 0 ? pg.gridSpacing : 20,
      type: pg.type || 'MultiLine',
      symbols: Array.isArray(pg.symbols) ? pg.symbols : [],
      wires: Array.isArray(pg.wires) ? pg.wires : [],
      interruptionPoints: Array.isArray(pg.interruptionPoints) ? pg.interruptionPoints : [],
      annotations: Array.isArray(pg.annotations) ? pg.annotations : [],
    }));

  const projectName = typeof p.name === 'string' && p.name.trim() ? p.name : 'Untitled Project';
  const client = typeof p.client === 'string' ? p.client : '';
  const author = typeof p.author === 'string' ? p.author : 'Engineer';
  const revision = typeof p.revision === 'string' ? p.revision : 'R1.0';
  const createdAt = typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString();
  const updatedAt = typeof p.updatedAt === 'string' ? p.updatedAt : createdAt;

  return {
    id: typeof p.id === 'string' && p.id ? p.id : `proj-${Math.random().toString(36).slice(2, 9)}`,
    name: projectName,
    client,
    author,
    revision,
    standard: defaultStd,
    createdAt,
    updatedAt,
    storagePath: typeof p.storagePath === 'string' ? p.storagePath : undefined,
    templateId: p.templateId,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    pages: sanitizedPages,
    globalTags: Array.isArray(p.globalTags) ? p.globalTags : [],
    macros: Array.isArray(p.macros) ? p.macros : [],
    panels: Array.isArray(p.panels)
      ? p.panels.map((pn) => ({ ...pn, cutouts: Array.isArray(pn.cutouts) ? pn.cutouts : [] }))
      : [],
    reviewComments: Array.isArray(p.reviewComments) ? p.reviewComments : undefined,
    panelPlacements: Array.isArray(p.panelPlacements) ? p.panelPlacements : undefined,
    partsDatabase: (Array.isArray(p.partsDatabase) ? p.partsDatabase : []).map((part) => ({
      ...part,
      functionTemplates: Array.isArray(part.functionTemplates) ? part.functionTemplates : [],
    })),
    properties: {
      description: '',
      customerCompany: client,
      drawnBy: author,
      revisionIndex: revision,
      standardsApplied: defaultStd === 'IEC' ? 'IEC 81346 / EN 60204-1' : 'NFPA 79 / UL 508A',
      voltageSupply: defaultStd === 'IEC' ? '3~ 400VAC 50Hz' : '3~ 480VAC 60Hz',
      controlVoltage: '24VDC',
      ...rawProps,
    },
    structure: {
      higherLevelFunction: '=A1',
      higherLevelMode: 'Identifying',
      mountingLocation: '+CAB1',
      separator: '.',
      mandatoryStructure: false,
      ...rawStruct,
    },
    settings: {
      units: defaultStd === 'IEC' ? 'metric' : 'imperial',
      plotFrame: defaultStd === 'IEC' ? 'IEC_A3_Landscape' : 'NFPA_B_Landscape',
      symbolLibraries: defaultStd === 'IEC' ? ['IEC_Sym_Ess', 'SPECIAL'] : ['NFPA_Sym_Ess', 'SPECIAL'],
      xrefFormat: 'Page.Column',
      deviceTagFormat: '-<Prefix><Counter>',
      wireNumberFormat: '<Page><Column>',
      primaryLanguage: 'en_US',
      ...rawSettings,
    },
    revisionsHistory: Array.isArray(p.revisionsHistory)
      ? p.revisionsHistory
      : [
          {
            index: revision,
            description: 'Initial release',
            date: createdAt.slice(0, 10),
            author,
            approvalState: 'Draft',
          },
        ],
    wireColorScheme:
      isPlainRecord(p.wireColorScheme) && Array.isArray(p.wireColorScheme.entries)
        ? (p.wireColorScheme as unknown as WireColorStandardPreset)
        : createWireColorScheme('INDIA_RYB'),
  };
}

export interface ERCError {
  id: string;
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  pageId: string;
  elementId?: string;
  elementType?: 'symbol' | 'wire' | 'interruption';
  x?: number;
  y?: number;
}

export type ActiveTool = 'select' | 'wire' | 'place_symbol' | 'interruption' | 'text';
