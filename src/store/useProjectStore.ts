import { create } from 'zustand';
import { temporal } from 'zundo';
import {
  ActiveTool,
  InterruptionPoint,
  MacroRepresentationType,
  migrateProject,
  PanelCutout,
  PanelDefinition,
  PanelDimension,
  PanelDuct,
  PanelLockedArea,
  PanelPlacement,
  PanelRail,
  PanelType,
  PlacedPanelComponent,
  PlacedSymbol,
  Project,
  ProjectTemplateId,
  ReviewComment,
  SchematicPage,
  TextAnnotation,
  Wire,
  WireColorCodeEntry,
  WireColorStandardPresetId,
  WirePoint,
  WorkspaceMode,
} from '../types/schema';
import { DEFAULT_PARTS_DATABASE, SYMBOL_MAP } from '../data/symbolLibrary';
import { createStarterProject } from '../data/starterProject';
import { createProjectFromTemplate } from '../data/projectTemplates';
import { createWireColorScheme } from '../data/wireColorPresets';
import { getAutoWireColorForNet, matchWireColorEntry } from '../core/routing/wireColor';
import {
  cycleRepresentationType,
  cycleVariantInRepresentation,
  resolveMacroPlacement,
} from '../core/macros/placement';
import { createMacroFromSelection as buildMacroFromSelection } from '../core/macros/createMacro';
import { parseLeopart } from '../core/exporters/leopart';
import { parseEplanMacroXml } from '../core/importers/eplanMacro';
import { alignComponents, PanelAlignMode } from '../core/panel/snapping';
import {
  getAllSymbolWorldPins,
  isPointOnSegment,
  simplifyOrthogonalPoints,
  snapToGrid,
} from '../utils/geometry';

function uid(prefix = 'id'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function getNextDeviceTag(project: Project, prefix: string): string {
  const existing = new Set<string>();
  for (const p of project.pages) {
    for (const s of p.symbols) {
      if (s.deviceTag) existing.add(s.deviceTag.toUpperCase());
    }
  }
  let idx = 1;
  while (existing.has(`-${prefix}${idx}`.toUpperCase())) {
    idx++;
  }
  return `-${prefix}${idx}`;
}

export interface RecentProjectEntry {
  id: string;
  name: string;
  path?: string;
  standard: 'IEC' | 'NFPA';
  updatedAt: string;
  templateId?: ProjectTemplateId;
}

const RECENT_PROJECTS_KEY = 'leowire_recent_projects';

function loadRecentProjects(): RecentProjectEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENT_PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentProjectEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.updatedAt === 'string'
    );
  } catch {
    return [];
  }
}

function saveRecentProject(entry: RecentProjectEntry): RecentProjectEntry[] {
  const existing = loadRecentProjects().filter(
    (e) => e.id !== entry.id && (!entry.path || e.path !== entry.path)
  );
  const next = [entry, ...existing].slice(0, 12);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
  return next;
}

export interface ProjectState {
  project: Project | null;
  currentFilePath?: string;
  activePageId: string;
  closedTabIds: string[];
  activeTool: ActiveTool;
  pendingSymbolDefId: string | null;
  pendingPartOverride: { partNumber: string; technicalData?: string } | null;
  pendingRotation: 0 | 90 | 180 | 270;
  selectedIds: string[];
  showGrid: boolean;
  snapEnabled: boolean;
  zoom: number;
  pan: { x: number; y: number };
  bottomDrawerOpen: boolean;
  bottomTab: 'erc' | 'bom' | 'wirelist';
  rightTab: 'library' | 'parts' | 'properties';
  searchQuery: string;
  pendingMacro: {
    macroId: string;
    variantId: string;
    partNumber?: string;
    deviceTag?: string;
  } | null;
  createMacroModalOpen: boolean;
  workspace: WorkspaceMode;
  commandPaletteOpen: boolean;
  theme: 'dark' | 'light';
  ribbonTab: 'Home' | 'Insert' | 'ProjectData' | 'View' | 'Export' | 'Help';
  ribbonCollapsed: boolean;
  fileBackstageOpen: boolean;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  cursorCoords: { x: number; y: number; zone: string };
  recentProjects: RecentProjectEntry[];
  createProjectModalOpen: boolean;
  projectPropertiesModalOpen: boolean;
  activePanelId: string;
  isDirty: boolean;
  closeConfirmOpen: boolean;

  // Workspace, Theme, Ribbon & Command Palette
  setWorkspace: (mode: WorkspaceMode) => void;
  setActivePanel: (id: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleTheme: () => void;
  setRibbonTab: (tab: 'Home' | 'Insert' | 'ProjectData' | 'View' | 'Export' | 'Help') => void;
  toggleRibbon: () => void;
  setFileBackstageOpen: (open: boolean) => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  setCursorCoords: (c: { x: number; y: number; zone: string }) => void;
  togglePageLock: (pageId: string) => void;
  addReviewComment: (pageId: string, text: string, x?: number, y?: number) => void;
  toggleReviewResolved: (commentId: string) => void;
  deleteReviewComment: (commentId: string) => void;
  updatePanelPlacement: (placement: PanelPlacement) => void;

  // Navigation & UI
  setActivePage: (pageId: string) => void;
  closePageTab: (pageId: string) => void;
  setActiveTool: (tool: ActiveTool) => void;
  setPendingSymbol: (
    symbolDefId: string | null,
    partOverride?: { partNumber: string; technicalData?: string } | null
  ) => void;
  cyclePendingRotation: () => void;
  setSelectedIds: (ids: string[]) => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  setBottomDrawerOpen: (open: boolean) => void;
  setBottomTab: (tab: 'erc' | 'bom' | 'wirelist') => void;
  setRightTab: (tab: 'library' | 'parts' | 'properties') => void;
  setSearchQuery: (q: string) => void;
  setPendingMacro: (
    macro: { macroId: string; variantId: string; partNumber?: string; deviceTag?: string } | null
  ) => void;
  setCreateMacroModalOpen: (open: boolean) => void;
  cycleMacroVariant: () => void;
  cycleMacroRepresentation: () => void;
  placeMacro: (
    macroId: string,
    variantId: string,
    x: number,
    y: number,
    deviceTag?: string,
    partNumber?: string
  ) => void;
  createMacroFromSelection: (opts: {
    name: string;
    category: string;
    manufacturer?: string;
    representationType: MacroRepresentationType;
    variantName?: string;
    linkPartNumber?: string;
  }) => void;
  importLeopart: (jsonText: string) => void;
  importEplanMacro: (xmlText: string, fileName?: string) => void;
  linkDeviceTag: (symbolId: string, newDeviceTag: string) => void;
  jumpToElement: (pageId: string, x?: number, y?: number, elementId?: string) => void;

  // Project I/O
  newProject: () => void;
  loadProject: (project: Project, filePath?: string) => void;
  setCurrentFilePath: (filePath: string) => void;
  updateProjectMeta: (patch: Partial<Pick<Project, 'name' | 'client' | 'author' | 'revision' | 'standard'>>) => void;
  setCreateProjectModalOpen: (open: boolean) => void;
  setProjectPropertiesModalOpen: (open: boolean) => void;
  setCloseConfirmOpen: (open: boolean) => void;
  markSaved: () => void;
  createProjectFromWizard: (opts: {
    name: string;
    storagePath?: string;
    templateId: ProjectTemplateId;
    createdAt?: string;
    creator?: string;
  }) => void;
  openSampleProject: () => void;
  closeProject: () => void;
  updateProjectFull: (patch: Partial<Project>) => void;

  // Wire color scheme operations
  setWireColorPreset: (preset: WireColorStandardPresetId) => void;
  addWireColorEntry: (entry?: Partial<WireColorCodeEntry>) => void;
  updateWireColorEntry: (id: string, patch: Partial<WireColorCodeEntry>) => void;
  deleteWireColorEntry: (id: string) => void;
  applyWireColorSchemeToAllWires: () => void;

  // Page operations
  addPage: (higherLevelFunction?: string, mountingLocation?: string) => void;
  duplicatePage: (pageId: string) => void;
  deletePage: (pageId: string) => void;
  updatePage: (pageId: string, patch: Partial<SchematicPage>) => void;

  // Schematic element operations
  placeSymbol: (
    symbolDefId: string,
    x: number,
    y: number,
    rotation?: 0 | 90 | 180 | 270,
    partNumberOverride?: string,
    technicalDataOverride?: string
  ) => void;
  moveSymbol: (symbolId: string, x: number, y: number) => void;
  updateSymbol: (symbolId: string, patch: Partial<PlacedSymbol>) => void;
  rotateSelected: () => void;
  mirrorSelected: () => void;

  addWire: (points: WirePoint[], netName?: string, color?: string, gauge?: string) => void;
  updateWire: (wireId: string, patch: Partial<Wire>) => void;

  addInterruptionPoint: (x: number, y: number, netName?: string, direction?: 'L' | 'R' | 'U' | 'D') => void;
  updateInterruptionPoint: (id: string, patch: Partial<InterruptionPoint>) => void;

  addAnnotation: (x: number, y: number, text: string) => void;
  updateAnnotation: (id: string, patch: Partial<TextAnnotation>) => void;

  deleteSelected: () => void;
  autoNumberWires: () => void;

  // 2D Panel Builder operations
  createPanel: (opts: {
    name: string;
    mountingLocation: string;
    panelType: PanelType;
    widthMm: number;
    heightMm: number;
    depthMm?: number;
    scale?: number;
    gridMm?: number;
  }) => void;
  updatePanel: (panelId: string, patch: Partial<PanelDefinition>) => void;
  deletePanel: (panelId: string) => void;
  duplicatePanel: (panelId: string) => void;
  addPanelRail: (panelId: string, rail: Omit<PanelRail, 'id'>) => void;
  updatePanelRail: (panelId: string, railId: string, patch: Partial<PanelRail>) => void;
  deletePanelRail: (panelId: string, railId: string) => void;
  addPanelDuct: (panelId: string, duct: Omit<PanelDuct, 'id'>) => void;
  updatePanelDuct: (panelId: string, ductId: string, patch: Partial<PanelDuct>) => void;
  deletePanelDuct: (panelId: string, ductId: string) => void;
  addLockedArea: (panelId: string, area: Omit<PanelLockedArea, 'id'>) => void;
  deleteLockedArea: (panelId: string, areaId: string) => void;
  addPanelCutout: (panelId: string, cutout: Omit<PanelCutout, 'id'>) => void;
  updatePanelCutout: (panelId: string, cutoutId: string, patch: Partial<PanelCutout>) => void;
  deletePanelCutout: (panelId: string, cutoutId: string) => void;
  alignPanelComponents: (panelId: string, compIds: string[], mode: PanelAlignMode) => void;
  placeComponentOnPanel: (panelId: string, comp: Omit<PlacedPanelComponent, 'id'>) => void;
  placeMultipleComponentsOnPanel: (panelId: string, comps: Omit<PlacedPanelComponent, 'id'>[]) => void;
  movePanelComponent: (
    panelId: string,
    compId: string,
    xMm: number,
    yMm: number,
    snappedRailId?: string
  ) => void;
  updatePanelComponent: (
    panelId: string,
    compId: string,
    patch: Partial<PlacedPanelComponent>
  ) => void;
  removeComponentFromPanel: (panelId: string, compId: string) => void;
  addPanelDimension: (panelId: string, dim: Omit<PanelDimension, 'id'>) => void;
  deletePanelDimension: (panelId: string, dimId: string) => void;
  regeneratePanelLegend: (panelId: string) => void;
}

let suppressNextDirty = false;

export const useProjectStore = create<ProjectState>()(
  temporal(
    (set) => ({
      project: null as Project | null,
      currentFilePath: undefined,
      activePageId: '',
      closedTabIds: [],
      activePanelId: '',
      activeTool: 'select',
      pendingSymbolDefId: null,
      pendingPartOverride: null,
      pendingRotation: 0,
      selectedIds: [],
      showGrid: true,
      snapEnabled: true,
      zoom: 0.72,
      pan: { x: 40, y: 20 },
      bottomDrawerOpen: true,
      bottomTab: 'erc',
      rightTab: 'library',
      searchQuery: '',
      pendingMacro: null,
      createMacroModalOpen: false,
      workspace: 'Schematic',
      commandPaletteOpen: false,
      theme: 'dark',
      ribbonTab: 'Home',
      ribbonCollapsed: false,
      fileBackstageOpen: false,
      leftPanelOpen: true,
      rightPanelOpen: true,
      cursorCoords: { x: 0, y: 0, zone: 'A1' },
      recentProjects: loadRecentProjects(),
      createProjectModalOpen: false,
      projectPropertiesModalOpen: false,
      isDirty: false,
      closeConfirmOpen: false,

      setWorkspace: (mode) => set({ workspace: mode }),
      setActivePanel: (id) => set({ activePanelId: id }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      toggleTheme: () =>
        set((s) => {
          const next = s.theme === 'dark' ? 'light' : 'dark';
          if (typeof document !== 'undefined') {
            document.documentElement.classList.toggle('light', next === 'light');
          }
          return { theme: next };
        }),
      setRibbonTab: (tab) => set({ ribbonTab: tab }),
      toggleRibbon: () => set((s) => ({ ribbonCollapsed: !s.ribbonCollapsed })),
      setFileBackstageOpen: (open) => set({ fileBackstageOpen: open }),
      toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen })),
      toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
      setCursorCoords: (c) => set({ cursorCoords: c }),

      togglePageLock: (pageId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === pageId ? { ...p, locked: !p.locked } : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addReviewComment: (pageId, text, x = 200, y = 200) =>
        set((s) => {
          if (!s.project) return s;
          const newComment: ReviewComment = {
            id: uid('rev'),
            pageId,
            author: s.project.author || 'Reviewer',
            text,
            zone: 'A1',
            x,
            y,
            resolved: false,
            createdAt: new Date().toISOString(),
          };
          return {
            project: {
              ...s.project,
              reviewComments: [...(s.project.reviewComments || []), newComment],
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      toggleReviewResolved: (commentId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              reviewComments: (s.project.reviewComments || []).map((c) =>
                c.id === commentId ? { ...c, resolved: !c.resolved } : c
              ),
            },
          };
        }),

      deleteReviewComment: (commentId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              reviewComments: (s.project.reviewComments || []).filter((c) => c.id !== commentId),
            },
          };
        }),

      updatePanelPlacement: (placement) =>
        set((s) => {
          if (!s.project) return s;
          const list = s.project.panelPlacements || [];
          const exists = list.some((p) => p.deviceTag === placement.deviceTag);
          return {
            project: {
              ...s.project,
              panelPlacements: exists
                ? list.map((p) => (p.deviceTag === placement.deviceTag ? placement : p))
                : [...list, placement],
            },
          };
        }),

      setActivePage: (pageId) =>
        set((s) => ({
          activePageId: pageId,
          closedTabIds: s.closedTabIds.filter((id) => id !== pageId),
          selectedIds: [],
        })),
      closePageTab: (pageId) =>
        set((s) => {
          if (!s.project) return s;
          const nextClosed = s.closedTabIds.includes(pageId)
            ? s.closedTabIds
            : [...s.closedTabIds, pageId];
          const openPages = s.project.pages.filter((p) => !nextClosed.includes(p.id));
          if (openPages.length === 0) return s;
          return {
            closedTabIds: nextClosed,
            activePageId:
              s.activePageId === pageId ? openPages[0].id : s.activePageId,
            selectedIds: [],
          };
        }),
      setActiveTool: (tool) =>
        set({
          activeTool: tool,
          ...(tool !== 'place_symbol' ? { pendingPartOverride: null } : {}),
        }),
      setPendingSymbol: (symbolDefId, partOverride = null) =>
        set({
          pendingSymbolDefId: symbolDefId,
          pendingPartOverride: symbolDefId ? partOverride : null,
          activeTool: symbolDefId ? 'place_symbol' : 'select',
        }),
      cyclePendingRotation: () =>
        set((s) => ({
          pendingRotation: (((s.pendingRotation + 90) % 360) as 0 | 90 | 180 | 270),
        })),
      setSelectedIds: (ids) =>
        set((s) => ({
          selectedIds: ids,
          rightTab: ids.length > 0 ? 'properties' : s.rightTab,
        })),
      toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
      toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
      setZoom: (zoom) => set({ zoom: Math.max(0.2, Math.min(3.0, zoom)) }),
      setPan: (pan) => set({ pan }),
      setBottomDrawerOpen: (open) => set({ bottomDrawerOpen: open }),
      setBottomTab: (tab) => set({ bottomTab: tab, bottomDrawerOpen: true }),
      setRightTab: (tab) => set({ rightTab: tab }),
      setSearchQuery: (q) => set({ searchQuery: q }),
      setPendingMacro: (pendingMacro) =>
        set({
          pendingMacro,
          pendingSymbolDefId: null,
          pendingPartOverride: null,
          activeTool: pendingMacro ? 'place_symbol' : 'select',
        }),
      setCreateMacroModalOpen: (open) => set({ createMacroModalOpen: open }),

      cycleMacroVariant: () =>
        set((s) => {
          if (!s.project || !s.pendingMacro) return s;
          const macro = (s.project.macros || []).find((m) => m.id === s.pendingMacro?.macroId);
          if (!macro) return s;
          const next = cycleVariantInRepresentation(macro, s.pendingMacro.variantId);
          if (!next) return s;
          return { pendingMacro: { ...s.pendingMacro, variantId: next.id } };
        }),

      cycleMacroRepresentation: () =>
        set((s) => {
          if (!s.project || !s.pendingMacro) return s;
          const macro = (s.project.macros || []).find((m) => m.id === s.pendingMacro?.macroId);
          if (!macro) return s;
          const next = cycleRepresentationType(macro, s.pendingMacro.variantId);
          if (!next) return s;
          return { pendingMacro: { ...s.pendingMacro, variantId: next.id } };
        }),

      placeMacro: (macroId, variantId, rawX, rawY, deviceTag, partNumber) =>
        set((s) => {
          if (!s.project) return s;
          const macro = (s.project.macros || []).find((m) => m.id === macroId);
          if (!macro) return s;
          const variant =
            macro.variants.find((v) => v.id === variantId) || macro.variants[0];
          if (!variant) return s;

          const resolvedTag =
            deviceTag?.trim() || getNextDeviceTag(s.project, macro.category === 'PLC I/O' ? 'A' : 'K');
          const resolvedPart =
            partNumber ||
            s.project.partsDatabase.find((p) => p.macroId === macro.id)?.partNumber ||
            '';

          const { symbols, wires } = resolveMacroPlacement(
            variant,
            rawX,
            rawY,
            resolvedTag,
            s.activePageId,
            resolvedPart
          );

          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      symbols: [...p.symbols, ...symbols],
                      wires: [...p.wires, ...wires],
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
            selectedIds: symbols.map((sym) => sym.id),
          };
        }),

      createMacroFromSelection: (opts) =>
        set((s) => {
          if (!s.project) return s;
          const page = s.project.pages.find((p) => p.id === s.activePageId);
          if (!page) return s;
          const selSet = new Set(s.selectedIds);
          const selSymbols = page.symbols.filter((sym) => selSet.has(sym.id));
          const selWires = page.wires.filter((w) => selSet.has(w.id));
          if (selSymbols.length === 0 && selWires.length === 0) return s;

          const macro = buildMacroFromSelection({
            name: opts.name,
            category: opts.category,
            manufacturer: opts.manufacturer,
            representationType: opts.representationType,
            variantName: opts.variantName,
            symbols: selSymbols,
            wires: selWires,
          });

          const nextParts = opts.linkPartNumber
            ? s.project.partsDatabase.map((p) =>
                p.partNumber === opts.linkPartNumber ? { ...p, macroId: macro.id } : p
              )
            : s.project.partsDatabase;

          return {
            project: {
              ...s.project,
              macros: [...(s.project.macros || []), macro],
              partsDatabase: nextParts,
              updatedAt: new Date().toISOString(),
            },
            createMacroModalOpen: false,
          };
        }),

      importLeopart: (jsonText) =>
        set((s) => {
          if (!s.project) return s;
          const bundle = parseLeopart(jsonText);
          const existingMacros = (s.project.macros || []).filter(
            (m) => m.id !== bundle.macro.id
          );
          const existingParts = s.project.partsDatabase.filter(
            (p) => p.partNumber !== bundle.part.partNumber
          );
          return {
            project: {
              ...s.project,
              macros: [...existingMacros, bundle.macro],
              partsDatabase: [...existingParts, bundle.part],
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      importEplanMacro: (xmlText, fileName) =>
        set((s) => {
          if (!s.project) return s;
          const macro = parseEplanMacroXml(xmlText, fileName);
          return {
            project: {
              ...s.project,
              macros: [...(s.project.macros || []), macro],
              updatedAt: new Date().toISOString(),
            },
            pendingMacro: {
              macroId: macro.id,
              variantId: macro.defaultVariantId,
            },
            activeTool: 'place_symbol',
          };
        }),

      linkDeviceTag: (symbolId, newDeviceTag) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      symbols: p.symbols.map((sym) =>
                        sym.id === symbolId ? { ...sym, deviceTag: newDeviceTag } : sym
                      ),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      jumpToElement: (pageId, x, y, elementId) => {
        const zoom = 1.1;
        set({
          activePageId: pageId,
          selectedIds: elementId ? [elementId] : [],
          zoom,
          ...(x !== undefined && y !== undefined
            ? { pan: { x: Math.round(450 - x * zoom), y: Math.round(280 - y * zoom) } }
            : {}),
        });
      },

      newProject: () => {
        const fresh: Project = {
          id: uid('proj'),
          name: 'Untitled Electrical Project',
          client: 'Client Name',
          author: 'Engineer',
          revision: 'R0.1',
          standard: 'IEC',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          partsDatabase: DEFAULT_PARTS_DATABASE,
          globalTags: [],
          pages: [
            {
              id: uid('page'),
              higherLevelFunction: '=A1',
              mountingLocation: '+CAB1',
              pageNumber: 1,
              title: 'Main Schematic',
              sheetSize: 'A3',
              orientation: 'landscape',
              gridSpacing: 20,
              type: 'MultiLine',
              symbols: [],
              wires: [],
              interruptionPoints: [],
              annotations: [],
            },
          ],
        };
        suppressNextDirty = true;
        set({
          project: fresh,
          currentFilePath: undefined,
          activePageId: fresh.pages[0].id,
          activePanelId: '',
          selectedIds: [],
          isDirty: false,
        });
      },

      loadProject: (project, filePath) => {
        const migrated = migrateProject(project);
        const recentProjects = saveRecentProject({
          id: migrated.id,
          name: migrated.name,
          path: filePath || migrated.storagePath,
          standard: migrated.standard,
          updatedAt: migrated.updatedAt,
          templateId: migrated.templateId,
        });
        suppressNextDirty = true;
        set({
          project: migrated,
          currentFilePath: filePath,
          activePageId: migrated.pages[0]?.id || '',
          activePanelId: migrated.panels?.[0]?.id || '',
          selectedIds: [],
          recentProjects,
          isDirty: false,
        });
      },

      setCurrentFilePath: (filePath) => set({ currentFilePath: filePath }),

      updateProjectMeta: (patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              ...patch,
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      setCreateProjectModalOpen: (open) => set({ createProjectModalOpen: open }),
      setProjectPropertiesModalOpen: (open) => set({ projectPropertiesModalOpen: open }),
      setCloseConfirmOpen: (open) => set({ closeConfirmOpen: open }),
      markSaved: () => set({ isDirty: false }),

      createProjectFromWizard: (opts) => {
        const proj = createProjectFromTemplate(opts);
        const recentProjects = saveRecentProject({
          id: proj.id,
          name: proj.name,
          path: proj.storagePath,
          standard: proj.standard,
          updatedAt: proj.updatedAt,
          templateId: proj.templateId,
        });
        suppressNextDirty = true;
        set({
          project: proj,
          currentFilePath: undefined,
          activePageId: proj.pages[0]?.id || '',
          activePanelId: proj.panels?.[0]?.id || '',
          selectedIds: [],
          createProjectModalOpen: false,
          projectPropertiesModalOpen: true,
          recentProjects,
          isDirty: false,
        });
      },

      openSampleProject: () => {
        const sample = migrateProject(createStarterProject());
        const recentProjects = saveRecentProject({
          id: sample.id,
          name: sample.name,
          standard: sample.standard,
          updatedAt: sample.updatedAt,
          templateId: sample.templateId,
        });
        suppressNextDirty = true;
        set({
          project: sample,
          currentFilePath: undefined,
          activePageId: sample.pages[0]?.id || '',
          activePanelId: sample.panels?.[0]?.id || '',
          selectedIds: [],
          recentProjects,
          isDirty: false,
        });
      },

      closeProject: () => {
        suppressNextDirty = true;
        set({
          project: null,
          currentFilePath: undefined,
          activePageId: '',
          activePanelId: '',
          selectedIds: [],
          pendingMacro: null,
          pendingSymbolDefId: null,
          isDirty: false,
        });
      },

      updateProjectFull: (patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              ...patch,
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      setWireColorPreset: (preset) =>
        set((s) => {
          if (!s.project) return s;
          const current = s.project.wireColorScheme || createWireColorScheme('INDIA_RYB');
          const nextScheme =
            preset === 'CUSTOM'
              ? { ...current, preset: 'CUSTOM' as const }
              : createWireColorScheme(preset);
          return {
            project: {
              ...s.project,
              wireColorScheme: nextScheme,
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addWireColorEntry: (entry) =>
        set((s) => {
          if (!s.project) return s;
          const current = s.project.wireColorScheme || createWireColorScheme('INDIA_RYB');
          const nextEntry: WireColorCodeEntry = {
            id: uid('wc'),
            netPattern: entry?.netPattern ?? '',
            colorName: entry?.colorName ?? 'Violet',
            hex: entry?.hex ?? '#8B5CF6',
            stripeHex: entry?.stripeHex,
            represents: entry?.represents ?? '',
          };
          return {
            project: {
              ...s.project,
              wireColorScheme: {
                preset: 'CUSTOM',
                entries: [...current.entries, nextEntry],
              },
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      updateWireColorEntry: (id, patch) =>
        set((s) => {
          if (!s.project) return s;
          const current = s.project.wireColorScheme || createWireColorScheme('INDIA_RYB');
          return {
            project: {
              ...s.project,
              wireColorScheme: {
                preset: 'CUSTOM',
                entries: current.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
              },
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      deleteWireColorEntry: (id) =>
        set((s) => {
          if (!s.project) return s;
          const current = s.project.wireColorScheme || createWireColorScheme('INDIA_RYB');
          return {
            project: {
              ...s.project,
              wireColorScheme: {
                preset: 'CUSTOM',
                entries: current.entries.filter((e) => e.id !== id),
              },
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      applyWireColorSchemeToAllWires: () =>
        set((s) => {
          if (!s.project) return s;
          const scheme = s.project.wireColorScheme || createWireColorScheme('INDIA_RYB');
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) => ({
                ...p,
                wires: p.wires.map((w) => {
                  const matched = matchWireColorEntry(w.netName, scheme);
                  if (!matched) return w;
                  return {
                    ...w,
                    color: matched.colorName,
                    stripeHex: matched.stripeHex,
                  };
                }),
              })),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addPage: (higherLevelFunction = '=A1', mountingLocation = '+CAB1') =>
        set((s) => {
          if (!s.project) return s;
          const maxNum = s.project.pages.reduce((m, p) => Math.max(m, p.pageNumber), 0);
          const newPage: SchematicPage = {
            id: uid('page'),
            higherLevelFunction,
            mountingLocation,
            pageNumber: maxNum + 1,
            title: `Schematic Sheet ${maxNum + 1}`,
            sheetSize: 'A3',
            orientation: 'landscape',
            gridSpacing: 20,
            type: 'MultiLine',
            symbols: [],
            wires: [],
            interruptionPoints: [],
            annotations: [],
          };
          return {
            project: {
              ...s.project,
              pages: [...s.project.pages, newPage],
              updatedAt: new Date().toISOString(),
            },
            activePageId: newPage.id,
            selectedIds: [],
          };
        }),

      duplicatePage: (pageId) =>
        set((s) => {
          if (!s.project) return s;
          const src = s.project.pages.find((p) => p.id === pageId);
          if (!src) return s;
          const maxNum = s.project.pages.reduce((m, p) => Math.max(m, p.pageNumber), 0);
          const newId = uid('page');
          const copy: SchematicPage = {
            ...structuredClone(src),
            id: newId,
            pageNumber: maxNum + 1,
            title: `${src.title} (Copy)`,
          };
          copy.symbols.forEach((sym) => {
            sym.id = uid('sym');
            sym.pageId = newId;
          });
          copy.wires.forEach((w) => {
            w.id = uid('wire');
            w.pageId = newId;
          });
          copy.interruptionPoints.forEach((ip) => {
            ip.id = uid('ip');
            ip.pageId = newId;
          });
          copy.annotations.forEach((a) => {
            a.id = uid('ann');
            a.pageId = newId;
          });
          return {
            project: {
              ...s.project,
              pages: [...s.project.pages, copy],
              updatedAt: new Date().toISOString(),
            },
            activePageId: newId,
          };
        }),

      deletePage: (pageId) =>
        set((s) => {
          if (!s.project || s.project.pages.length <= 1) return s;
          const remaining = s.project.pages.filter((p) => p.id !== pageId);
          return {
            project: {
              ...s.project,
              pages: remaining,
              updatedAt: new Date().toISOString(),
            },
            activePageId:
              s.activePageId === pageId ? remaining[0].id : s.activePageId,
            selectedIds: [],
          };
        }),

      updatePage: (pageId, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) => (p.id === pageId ? { ...p, ...patch } : p)),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      placeSymbol: (symbolDefId, rawX, rawY, rotation, partNumberOverride, technicalDataOverride) =>
        set((s) => {
          if (!s.project) return s;
          const def = SYMBOL_MAP[symbolDefId];
          if (!def) return s;
          const x = s.snapEnabled ? snapToGrid(rawX) : rawX;
          const y = s.snapEnabled ? snapToGrid(rawY) : rawY;
          const rot = rotation ?? s.pendingRotation;
          const deviceTag = getNextDeviceTag(s.project, def.prefix);
          const resolvedPartNumber =
            partNumberOverride ?? s.pendingPartOverride?.partNumber ?? def.defaultPartNumber ?? '';
          const resolvedTechnicalData =
            technicalDataOverride ??
            s.pendingPartOverride?.technicalData ??
            def.defaultTechnicalData ??
            '';

          const newSym: PlacedSymbol = {
            id: uid('sym'),
            symbolDefId,
            pageId: s.activePageId,
            x,
            y,
            rotation: rot,
            deviceTag,
            functionText: def.name,
            partNumber: resolvedPartNumber,
            technicalData: resolvedTechnicalData,
            pinLabels: {},
          };

          // Smart Wire Breaking & Insertion:
          // If the placed symbol has 2 pins and both land on an existing wire segment, split that wire!
          const worldPins = getAllSymbolWorldPins(newSym);

          const updatedPages = s.project.pages.map((page) => {
            if (page.id !== s.activePageId) return page;
            let nextWires = [...page.wires];

            if (worldPins.length === 2) {
              const pA = worldPins[0];
              const pB = worldPins[1];

              for (let wi = 0; wi < nextWires.length; wi++) {
                const w = nextWires[wi];
                let splitIdx = -1;
                for (let si = 0; si < w.points.length - 1; si++) {
                  const s1 = w.points[si];
                  const s2 = w.points[si + 1];
                  if (
                    isPointOnSegment(pA.worldX, pA.worldY, s1.x, s1.y, s2.x, s2.y, 4) &&
                    isPointOnSegment(pB.worldX, pB.worldY, s1.x, s1.y, s2.x, s2.y, 4)
                  ) {
                    splitIdx = si;
                    break;
                  }
                }

                if (splitIdx !== -1) {
                  const s1 = w.points[splitIdx];
                  const s2 = w.points[splitIdx + 1];
                  // Order pA and pB by distance from s1
                  const dA = Math.hypot(pA.worldX - s1.x, pA.worldY - s1.y);
                  const dB = Math.hypot(pB.worldX - s1.x, pB.worldY - s1.y);
                  const firstPin = dA <= dB ? pA : pB;
                  const secondPin = dA <= dB ? pB : pA;

                  const beforePts = simplifyOrthogonalPoints([
                    ...w.points.slice(0, splitIdx + 1),
                    { x: firstPin.worldX, y: firstPin.worldY },
                  ]);
                  const afterPts = simplifyOrthogonalPoints([
                    { x: secondPin.worldX, y: secondPin.worldY },
                    ...w.points.slice(splitIdx + 1),
                  ]);

                  const replacements: Wire[] = [];
                  if (beforePts.length >= 2) {
                    replacements.push({
                      ...w,
                      points: beforePts,
                    });
                  }
                  if (afterPts.length >= 2) {
                    replacements.push({
                      ...w,
                      id: uid('wire'),
                      wireNumber: w.wireNumber ? `${w.wireNumber}A` : '',
                      points: afterPts,
                    });
                  }
                  nextWires.splice(wi, 1, ...replacements);
                  break;
                }
              }
            }

            return {
              ...page,
              symbols: [...page.symbols, newSym],
              wires: nextWires,
            };
          });

          return {
            project: {
              ...s.project,
              pages: updatedPages,
              updatedAt: new Date().toISOString(),
            },
            selectedIds: [newSym.id],
          };
        }),

      moveSymbol: (symbolId, rawX, rawY) =>
        set((s) => {
          if (!s.project) return s;
          const x = s.snapEnabled ? snapToGrid(rawX) : rawX;
          const y = s.snapEnabled ? snapToGrid(rawY) : rawY;
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      symbols: p.symbols.map((sym) =>
                        sym.id === symbolId ? { ...sym, x, y } : sym
                      ),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      updateSymbol: (symbolId, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      symbols: p.symbols.map((sym) =>
                        sym.id === symbolId ? { ...sym, ...patch } : sym
                      ),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      rotateSelected: () =>
        set((s) => {
          if (s.activeTool === 'place_symbol') {
            return {
              pendingRotation: (((s.pendingRotation + 90) % 360) as 0 | 90 | 180 | 270),
            };
          }
          if (!s.project || s.selectedIds.length === 0) return s;
          const selSet = new Set(s.selectedIds);
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      symbols: p.symbols.map((sym) =>
                        selSet.has(sym.id)
                          ? {
                              ...sym,
                              rotation: (((sym.rotation + 90) % 360) as 0 | 90 | 180 | 270),
                            }
                          : sym
                      ),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      mirrorSelected: () =>
        set((s) => {
          if (!s.project || s.selectedIds.length === 0) return s;
          const selSet = new Set(s.selectedIds);
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      symbols: p.symbols.map((sym) =>
                        selSet.has(sym.id) ? { ...sym, mirrorX: !sym.mirrorX } : sym
                      ),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addWire: (points, netName = '', color, gauge = '1.5 mm²') =>
        set((s) => {
          if (!s.project) return s;
          const clean = simplifyOrthogonalPoints(points);
          if (clean.length < 2) return s;
          const auto = !color && netName ? getAutoWireColorForNet(netName, s.project.wireColorScheme) : null;
          const newWire: Wire = {
            id: uid('wire'),
            pageId: s.activePageId,
            netName,
            wireNumber: '',
            color: color ?? auto?.color ?? 'Black',
            stripeHex: auto?.stripeHex,
            gauge,
            points: clean,
            startConnection: null,
            endConnection: null,
          };
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId ? { ...p, wires: [...p.wires, newWire] } : p
              ),
              updatedAt: new Date().toISOString(),
            },
            selectedIds: [newWire.id],
          };
        }),

      updateWire: (wireId, patch) =>
        set((s) => {
          if (!s.project) return s;
          const auto =
            patch.netName !== undefined && patch.color === undefined
              ? getAutoWireColorForNet(patch.netName, s.project.wireColorScheme)
              : null;
          const effectivePatch: Partial<Wire> = auto
            ? { ...patch, color: auto.color, stripeHex: auto.stripeHex }
            : patch;
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      wires: p.wires.map((w) => (w.id === wireId ? { ...w, ...effectivePatch } : w)),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addInterruptionPoint: (rawX, rawY, netName = '+24VDC', direction = 'R') =>
        set((s) => {
          if (!s.project) return s;
          const x = s.snapEnabled ? snapToGrid(rawX) : rawX;
          const y = s.snapEnabled ? snapToGrid(rawY) : rawY;
          const ip: InterruptionPoint = {
            id: uid('ip'),
            pageId: s.activePageId,
            netName,
            x,
            y,
            direction,
          };
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? { ...p, interruptionPoints: [...p.interruptionPoints, ip] }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
            selectedIds: [ip.id],
          };
        }),

      updateInterruptionPoint: (id, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      interruptionPoints: p.interruptionPoints.map((ip) =>
                        ip.id === id ? { ...ip, ...patch } : ip
                      ),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addAnnotation: (rawX, rawY, text) =>
        set((s) => {
          if (!s.project) return s;
          const x = s.snapEnabled ? snapToGrid(rawX) : rawX;
          const y = s.snapEnabled ? snapToGrid(rawY) : rawY;
          const ann: TextAnnotation = {
            id: uid('ann'),
            pageId: s.activePageId,
            x,
            y,
            text,
            fontSize: 12,
            color: '#cbd5e1',
          };
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? { ...p, annotations: [...p.annotations, ann] }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
            selectedIds: [ann.id],
          };
        }),

      updateAnnotation: (id, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      annotations: p.annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      deleteSelected: () =>
        set((s) => {
          if (!s.project || s.selectedIds.length === 0) return s;
          const sel = new Set(s.selectedIds);
          return {
            project: {
              ...s.project,
              pages: s.project.pages.map((p) =>
                p.id === s.activePageId
                  ? {
                      ...p,
                      symbols: p.symbols.filter((sym) => !sel.has(sym.id)),
                      wires: p.wires.filter((w) => !sel.has(w.id)),
                      interruptionPoints: p.interruptionPoints.filter((ip) => !sel.has(ip.id)),
                      annotations: p.annotations.filter((a) => !sel.has(a.id)),
                    }
                  : p
              ),
              updatedAt: new Date().toISOString(),
            },
            selectedIds: [],
          };
        }),

      autoNumberWires: () =>
        set((s) => {
          if (!s.project) return s;
          const updatedPages = s.project.pages.map((page) => {
            // Group connected wires using simple union-find on shared/touching endpoints
            const n = page.wires.length;
            const parent = Array.from({ length: n }, (_, i) => i);
            const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
            const unite = (i: number, j: number) => {
              const ri = find(i);
              const rj = find(j);
              if (ri !== rj) parent[ri] = rj;
            };

            for (let i = 0; i < n; i++) {
              for (let j = i + 1; j < n; j++) {
                const wi = page.wires[i];
                const wj = page.wires[j];
                const ptsI = [wi.points[0], wi.points[wi.points.length - 1]];
                const ptsJ = [wj.points[0], wj.points[wj.points.length - 1]];
                let touches = false;
                for (const pi of ptsI) {
                  for (let k = 0; k < wj.points.length - 1; k++) {
                    if (isPointOnSegment(pi.x, pi.y, wj.points[k].x, wj.points[k].y, wj.points[k + 1].x, wj.points[k + 1].y, 4)) {
                      touches = true;
                      break;
                    }
                  }
                  if (touches) break;
                }
                if (!touches) {
                  for (const pj of ptsJ) {
                    for (let k = 0; k < wi.points.length - 1; k++) {
                      if (isPointOnSegment(pj.x, pj.y, wi.points[k].x, wi.points[k].y, wi.points[k + 1].x, wi.points[k + 1].y, 4)) {
                        touches = true;
                        break;
                      }
                    }
                    if (touches) break;
                  }
                }
                if (touches) unite(i, j);
              }
            }

            const rootToNum = new Map<number, string>();
            let seq = page.pageNumber * 100 + 1;
            const nextWires = page.wires.map((w, idx) => {
              if (w.netName === 'PE' || w.netName === 'N') {
                return { ...w, wireNumber: w.netName };
              }
              const r = find(idx);
              if (!rootToNum.has(r)) {
                rootToNum.set(r, String(seq++));
              }
              return {
                ...w,
                wireNumber: rootToNum.get(r)!,
              };
            });

            return { ...page, wires: nextWires };
          });

          return {
            project: {
              ...s.project,
              pages: updatedPages,
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      // 2D Panel Builder operations
      createPanel: (opts) =>
        set((s) => {
          if (!s.project) return s;
          const panel: PanelDefinition = {
            id: uid('panel'),
            name: opts.name.trim() || 'New Panel',
            mountingLocation: opts.mountingLocation.trim() || '+CAB1',
            panelType: opts.panelType,
            widthMm: opts.widthMm,
            heightMm: opts.heightMm,
            depthMm: opts.depthMm,
            scale: opts.scale ?? 5,
            gridMm: opts.gridMm ?? 10,
            rails: [],
            ducts: [],
            lockedAreas: [],
            placedComponents: [],
            dimensions: [],
          };
          return {
            project: {
              ...s.project,
              panels: [...(s.project.panels || []), panel],
              updatedAt: new Date().toISOString(),
            },
            activePanelId: panel.id,
          };
        }),

      updatePanel: (panelId, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId ? { ...pnl, ...patch } : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      deletePanel: (panelId) =>
        set((s) => {
          if (!s.project) return s;
          const remaining = (s.project.panels || []).filter((pnl) => pnl.id !== panelId);
          return {
            project: {
              ...s.project,
              panels: remaining,
              updatedAt: new Date().toISOString(),
            },
            activePanelId:
              s.activePanelId === panelId ? remaining[0]?.id || '' : s.activePanelId,
          };
        }),

      duplicatePanel: (panelId) =>
        set((s) => {
          if (!s.project) return s;
          const src = (s.project.panels || []).find((pnl) => pnl.id === panelId);
          if (!src) return s;
          const copy: PanelDefinition = {
            ...structuredClone(src),
            id: uid('panel'),
            name: `${src.name} (Copy)`,
          };
          copy.rails.forEach((r) => { r.id = uid('rail'); });
          copy.ducts.forEach((d) => { d.id = uid('duct'); });
          copy.lockedAreas.forEach((a) => { a.id = uid('lock'); });
          copy.placedComponents.forEach((c) => { c.id = uid('pcomp'); });
          copy.dimensions.forEach((d) => { d.id = uid('pdim'); });
          return {
            project: {
              ...s.project,
              panels: [...(s.project.panels || []), copy],
              updatedAt: new Date().toISOString(),
            },
            activePanelId: copy.id,
          };
        }),

      addPanelRail: (panelId, rail) =>
        set((s) => {
          if (!s.project) return s;
          const newRail: PanelRail = { ...rail, id: uid('rail') };
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId ? { ...pnl, rails: [...pnl.rails, newRail] } : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      updatePanelRail: (panelId, railId, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) => {
                if (pnl.id !== panelId) return pnl;
                const oldRail = pnl.rails.find((r) => r.id === railId);
                const dx = oldRail && patch.xMm !== undefined ? patch.xMm - oldRail.xMm : 0;
                const dy = oldRail && patch.yMm !== undefined ? patch.yMm - oldRail.yMm : 0;
                return {
                  ...pnl,
                  rails: pnl.rails.map((r) => (r.id === railId ? { ...r, ...patch } : r)),
                  placedComponents:
                    dx !== 0 || dy !== 0
                      ? pnl.placedComponents.map((c) =>
                          c.snappedRailId === railId
                            ? { ...c, xMm: c.xMm + dx, yMm: c.yMm + dy }
                            : c
                        )
                      : pnl.placedComponents,
                };
              }),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      deletePanelRail: (panelId, railId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? { ...pnl, rails: pnl.rails.filter((r) => r.id !== railId) }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addPanelDuct: (panelId, duct) =>
        set((s) => {
          if (!s.project) return s;
          const newDuct: PanelDuct = { ...duct, id: uid('duct') };
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId ? { ...pnl, ducts: [...pnl.ducts, newDuct] } : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      updatePanelDuct: (panelId, ductId, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      ducts: pnl.ducts.map((d) => (d.id === ductId ? { ...d, ...patch } : d)),
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      deletePanelDuct: (panelId, ductId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? { ...pnl, ducts: pnl.ducts.filter((d) => d.id !== ductId) }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addLockedArea: (panelId, area) =>
        set((s) => {
          if (!s.project) return s;
          const newArea: PanelLockedArea = { ...area, id: uid('lock') };
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? { ...pnl, lockedAreas: [...pnl.lockedAreas, newArea] }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      deleteLockedArea: (panelId, areaId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? { ...pnl, lockedAreas: pnl.lockedAreas.filter((a) => a.id !== areaId) }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addPanelCutout: (panelId, cutout) =>
        set((s) => {
          if (!s.project) return s;
          const newCutout: PanelCutout = { ...cutout, id: uid('cut') };
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? { ...pnl, cutouts: [...(pnl.cutouts || []), newCutout] }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      updatePanelCutout: (panelId, cutoutId, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      cutouts: (pnl.cutouts || []).map((c) =>
                        c.id === cutoutId ? { ...c, ...patch } : c
                      ),
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      deletePanelCutout: (panelId, cutoutId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      cutouts: (pnl.cutouts || []).filter((c) => c.id !== cutoutId),
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      alignPanelComponents: (panelId, compIds, mode) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      placedComponents: alignComponents(pnl.placedComponents, compIds, mode),
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      placeComponentOnPanel: (panelId, comp) =>
        set((s) => {
          if (!s.project) return s;
          const newComp: PlacedPanelComponent = { ...comp, id: uid('pcomp') };
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      placedComponents: [...pnl.placedComponents, newComp],
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      placeMultipleComponentsOnPanel: (panelId, comps) =>
        set((s) => {
          if (!s.project || comps.length === 0) return s;
          const newComps: PlacedPanelComponent[] = comps.map((c) => ({
            ...c,
            id: uid('pcomp'),
          }));
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      placedComponents: [...pnl.placedComponents, ...newComps],
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      movePanelComponent: (panelId, compId, xMm, yMm, snappedRailId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      placedComponents: pnl.placedComponents.map((c) =>
                        c.id === compId
                          ? { ...c, xMm, yMm, snappedRailId }
                          : c
                      ),
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      updatePanelComponent: (panelId, compId, patch) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      placedComponents: pnl.placedComponents.map((c) =>
                        c.id === compId ? { ...c, ...patch } : c
                      ),
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      removeComponentFromPanel: (panelId, compId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      placedComponents: pnl.placedComponents.filter((c) => c.id !== compId),
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      addPanelDimension: (panelId, dim) =>
        set((s) => {
          if (!s.project) return s;
          const newDim: PanelDimension = { ...dim, id: uid('pdim') };
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? { ...pnl, dimensions: [...pnl.dimensions, newDim] }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      deletePanelDimension: (panelId, dimId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) =>
                pnl.id === panelId
                  ? {
                      ...pnl,
                      dimensions: pnl.dimensions.filter((d) => d.id !== dimId),
                    }
                  : pnl
              ),
              updatedAt: new Date().toISOString(),
            },
          };
        }),

      regeneratePanelLegend: (panelId) =>
        set((s) => {
          if (!s.project) return s;
          return {
            project: {
              ...s.project,
              panels: (s.project.panels || []).map((pnl) => {
                if (pnl.id !== panelId) return pnl;
                const sorted = [...pnl.placedComponents].sort((a, b) =>
                  a.yMm !== b.yMm ? a.yMm - b.yMm : a.xMm - b.xMm
                );
                const numMap = new Map<string, number>();
                sorted.forEach((c, idx) => numMap.set(c.id, idx + 1));
                return {
                  ...pnl,
                  placedComponents: pnl.placedComponents.map((c) => ({
                    ...c,
                    legendItemNo: numMap.get(c.id),
                  })),
                };
              }),
              updatedAt: new Date().toISOString(),
            },
          };
        }),
    }),
    {
      partialize: (state) => ({ project: state.project }),
      limit: 50,
    }
  )
);

useProjectStore.subscribe((state, prevState) => {
  if (suppressNextDirty) {
    suppressNextDirty = false;
    return;
  }
  if (
    state.project !== prevState.project &&
    state.project !== null &&
    prevState.project !== null &&
    !state.isDirty
  ) {
    useProjectStore.setState({ isDirty: true });
  }
});
