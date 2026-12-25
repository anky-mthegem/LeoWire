import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Command,
  FileCode2,
  FilePlus,
  FileSpreadsheet,
  FileText,
  FlipHorizontal2,
  FolderOpen,
  Grid3x3,
  Hash,
  Info,
  Layers,
  LayoutGrid,
  Magnet,
  Maximize2,
  MessageSquare,
  Minus,
  Moon,
  MousePointer2,
  PackagePlus,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Search,
  Spline,
  Square,
  Sun,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { SHEET_DIMENSIONS } from '../../utils/geometry';
import {
  exportBOMToXLSX,
  exportPageToDXF,
  exportPageToSVG,
  exportProjectToPDF,
  exportWireListToCSV,
} from '../../utils/exporters';
import { parseLeopage } from '../../core/exporters/leopage';
import { CreatePartModal } from './CreatePartModal';
import { safeParseJson, type Project, type SchematicPage, type WorkspaceMode } from '../../types/schema';

type RibbonTabId = 'Home' | 'Insert' | 'ProjectData' | 'View' | 'Export' | 'Help';

const RibbonGroup: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="flex flex-col justify-between px-2.5 border-r border-cad-border last:border-r-0 shrink-0">
    <div className="flex items-center gap-1 pt-0.5">{children}</div>
    <div className="text-[9px] text-slate-400 text-center leading-none pb-0.5 select-none">
      {label}
    </div>
  </div>
);

const RibbonBtn: React.FC<{
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  icon: React.ReactNode;
  label: string;
}> = ({ onClick, active, disabled, title, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title || label}
    className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded text-[10px] min-w-[46px] transition disabled:opacity-35 ${
      active
        ? 'bg-blue-600/25 text-blue-400 border border-blue-500/40'
        : 'text-slate-200 hover:bg-cad-hover border border-transparent'
    }`}
  >
    {icon}
    <span className="leading-tight whitespace-nowrap">{label}</span>
  </button>
);

export const TopToolbar: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [createPartOpen, setCreatePartOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  const {
    project,
    currentFilePath,
    activePageId,
    activeTool,
    showGrid,
    snapEnabled,
    selectedIds,
    workspace,
    theme,
    ribbonTab,
    ribbonCollapsed,
    leftPanelOpen,
    rightPanelOpen,
    loadProject,
    setCurrentFilePath,
    markSaved,
    setActiveTool,
    setPendingSymbol,
    setWorkspace,
    setCommandPaletteOpen,
    setCreateMacroModalOpen,
    setCreateProjectModalOpen,
    setProjectPropertiesModalOpen,
    setFileBackstageOpen,
    setRibbonTab,
    toggleRibbon,
    toggleTheme,
    toggleLeftPanel,
    toggleRightPanel,
    toggleGrid,
    toggleSnap,
    setZoom,
    setPan,
    rotateSelected,
    mirrorSelected,
    deleteSelected,
    autoNumberWires,
    setBottomTab,
    addPage,
    importLeopart,
    importEplanMacro,
    jumpToElement,
  } = useProjectStore();

  const { undo, redo, pastStates, futureStates } = useProjectStore.temporal.getState();

  useEffect(() => {
    window.leowireAPI?.isWindowMaximized?.().then(setIsMaximized).catch(() => {});
  }, []);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const activePage = project
    ? project.pages.find((p) => p.id === activePageId) || project.pages[0]
    : undefined;

  const handleOpen = async () => {
    const MAX_BYTES = 25 * 1024 * 1024;
    if (window.leowireAPI) {
      const res = await window.leowireAPI.openProject();
      if (res) {
        try {
          const parsed = safeParseJson<Project>(res.content, MAX_BYTES);
          loadProject(parsed, res.filePath);
          notify(`Opened ${parsed.name}`);
        } catch (err) {
          alert((err as Error).message || 'Invalid .leowire project file.');
        }
      }
    } else {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.leowire,.json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        if (file.size > MAX_BYTES) {
          alert('Project file exceeds 25 MB limit.');
          return;
        }
        try {
          const text = await file.text();
          const parsed = safeParseJson<Project>(text, MAX_BYTES);
          loadProject(parsed, file.name);
          notify(`Opened ${file.name}`);
        } catch (err) {
          alert((err as Error).message || 'Invalid .leowire project file.');
        }
      };
      input.click();
    }
  };

  const handleSave = async () => {
    if (!project) return;
    const content = JSON.stringify(project, null, 2);
    const safeName = project.name.replace(/[^a-z0-9_-]/gi, '_');
    const sep = project.storagePath?.includes('\\') ? '\\' : '/';
    const defaultName =
      !currentFilePath && project.storagePath
        ? `${project.storagePath.replace(/[\\/]+$/, '')}${sep}${safeName}.leowire`
        : `${safeName}.leowire`;
    if (window.leowireAPI) {
      const res = await window.leowireAPI.saveProject({
        filePath: currentFilePath,
        content,
        defaultName,
      });
      if (res) {
        setCurrentFilePath(res.filePath);
        markSaved();
        notify('Saved .leowire project');
      }
    } else {
      const blob = new Blob([content], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.replace(/[^a-z0-9_-]/gi, '_')}.leowire`;
      a.click();
      URL.revokeObjectURL(url);
      markSaved();
      notify('Downloaded .leowire project');
    }
  };

  const handleZoomFit = () => {
    if (!activePage) return;
    const dims = SHEET_DIMENSIONS[activePage.sheetSize] || SHEET_DIMENSIONS.A3;
    const fitZoom = Math.min(860 / dims.width, 540 / dims.height);
    setZoom(Number(fitZoom.toFixed(2)));
    setPan({ x: 30, y: 16 });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return;
    for (const p of project.pages) {
      const sym = p.symbols.find(
        (s) =>
          s.deviceTag.toLowerCase().includes(q) ||
          s.functionText.toLowerCase().includes(q) ||
          s.partNumber.toLowerCase().includes(q)
      );
      if (sym) {
        jumpToElement(p.id, sym.x, sym.y, sym.id);
        notify(`Found ${sym.deviceTag} on Page ${p.pageNumber}`);
        return;
      }
    }
    notify(`No match for "${searchTerm}"`);
  };

  const handleImportLeopart = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.leopart,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        importLeopart(await file.text());
        notify(`Imported part ${file.name}`);
      } catch (err) {
        alert((err as Error).message || 'Invalid .leopart file.');
      }
    };
    input.click();
  };

  const handleImportEplan = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ema,.ems,.emp,.xml';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        importEplanMacro(await file.text(), file.name);
        notify(`Imported EPLAN macro ${file.name}`);
      } catch (err) {
        alert((err as Error).message || 'Invalid EPLAN macro file.');
      }
    };
    input.click();
  };

  const handleImportLeopage = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.leopage,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const imported = parseLeopage(await file.text());
        useProjectStore.setState((s) => {
          if (!s.project) return s;
          const hasCollision = s.project.pages.some((p) => p.pageNumber === imported.pageNumber);
          const maxNum = s.project.pages.reduce((m, p) => Math.max(m, p.pageNumber), 0);
          const finalPage: SchematicPage = {
            ...imported,
            pageNumber: hasCollision ? maxNum + 1 : imported.pageNumber,
          };
          return {
            project: {
              ...s.project,
              pages: [...s.project.pages, finalPage].sort((a, b) => a.pageNumber - b.pageNumber),
              updatedAt: new Date().toISOString(),
            },
            activePageId: finalPage.id,
            selectedIds: [],
          };
        });
        notify(`Imported page ${file.name}`);
      } catch (err) {
        alert((err as Error).message || 'Invalid .leopage file.');
      }
    };
    input.click();
  };

  const RIBBON_TABS: { id: RibbonTabId; label: string }[] = [
    { id: 'Home', label: 'Home' },
    { id: 'Insert', label: 'Insert' },
    { id: 'ProjectData', label: 'Project Data' },
    { id: 'View', label: 'View' },
    { id: 'Export', label: 'Export' },
    { id: 'Help', label: 'Help' },
  ];

  return (
    <header className="bg-cad-panel border-b border-cad-border flex flex-col shrink-0 select-none">
      {/* Row 1: 32px Custom Windows Title Bar & Quick Access Toolbar */}
      <div className="h-8 office-titlebar flex items-center justify-between px-2 border-b border-cad-border/70 titlebar-drag">
        {/* Left: Logo + Quick Access Toolbar */}
        <div className="flex items-center gap-1 titlebar-no-drag">
          <div className="flex items-center gap-1.5 pr-2 mr-1 border-r border-cad-border">
            <img src="./logo.png" alt="LeoWire" className="w-4 h-4 rounded-sm object-contain" />
            <span className="font-mono font-bold text-xs text-amber-400">LeoWire</span>
          </div>

          <button
            onClick={handleSave}
            title="Save (Ctrl+S)"
            className="p-1 rounded hover:bg-cad-hover text-slate-300"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => undo()}
            disabled={pastStates.length === 0}
            title="Undo (Ctrl+Z)"
            className="p-1 rounded hover:bg-cad-hover text-slate-300 disabled:opacity-30"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => redo()}
            disabled={futureStates.length === 0}
            title="Redo (Ctrl+Y)"
            className="p-1 rounded hover:bg-cad-hover text-slate-300 disabled:opacity-30"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleOpen}
            title="Open .leowire"
            className="p-1 rounded hover:bg-cad-hover text-slate-300"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>

          {statusMsg && (
            <span className="ml-2 text-[10px] px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/30">
              {statusMsg}
            </span>
          )}
        </div>

        {/* Center: Project Name + Find DT + Command Palette */}
        <div className="flex items-center gap-2 titlebar-no-drag">
          {project ? (
            <button
              type="button"
              onClick={() => setProjectPropertiesModalOpen(true)}
              title="Edit Project Properties"
              className="text-[11px] font-medium text-slate-300 hover:text-white px-2 py-0.5 rounded hover:bg-cad-hover hidden md:inline truncate max-w-[180px] transition"
            >
              {project.name}
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-400 hidden md:inline px-2">
              Home
            </span>
          )}
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Find DT (-K1, -Q1)..."
              className="w-40 sm:w-48 bg-cad-bg border border-cad-border rounded pl-6 pr-2 py-0.5 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </form>
          <button
            onClick={() => setCommandPaletteOpen(true)}
            title="Command Palette (Ctrl+Shift+P / F3)"
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-[10px] text-slate-300"
          >
            <Command className="w-3 h-3" />
            <span className="hidden lg:inline">Ctrl+Shift+P</span>
          </button>
        </div>

        {/* Right: Theme Toggle, About, Native Window Controls */}
        <div className="flex items-center gap-0.5 titlebar-no-drag">
          <button
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-1.5 rounded hover:bg-cad-hover text-slate-300"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => {
              if (window.leowireAPI?.openSOP) {
                void window.leowireAPI.openSOP();
              } else {
                window.open('./docs/sop/index.html', '_blank');
              }
            }}
            title="User Manual / SOP (F1)"
            className="flex items-center gap-1 px-1.5 py-1 rounded hover:bg-cad-hover text-[11px] text-slate-300"
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden xl:inline">Help / SOP</span>
          </button>
          <button
            onClick={() => setAboutOpen(true)}
            title="About LeoWire"
            className="p-1.5 rounded hover:bg-cad-hover text-slate-300"
          >
            <Info className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-cad-border mx-1" />

          <button
            onClick={() => window.leowireAPI?.minimizeWindow?.()}
            title="Minimize"
            className="w-8 h-7 flex items-center justify-center rounded hover:bg-cad-hover text-slate-300"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={async () => {
              const max = await window.leowireAPI?.maximizeWindow?.();
              if (typeof max === 'boolean') setIsMaximized(max);
            }}
            title={isMaximized ? 'Restore' : 'Maximize'}
            className="w-8 h-7 flex items-center justify-center rounded hover:bg-cad-hover text-slate-300"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            onClick={() => window.leowireAPI?.closeWindow?.()}
            title="Close"
            className="w-8 h-7 flex items-center justify-center rounded hover:bg-red-600 hover:text-white text-slate-300 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Row 2: Ribbon Tabs */}
      <div className="h-7 flex items-center justify-between px-2 bg-cad-panel border-b border-cad-border/70 text-[11px]">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setFileBackstageOpen(true)}
            className="px-3 py-0.5 rounded-t bg-blue-600 hover:bg-blue-500 text-white font-semibold tracking-wide transition"
          >
            File
          </button>

          {RIBBON_TABS.map((t) => {
            const active = ribbonTab === t.id && !ribbonCollapsed;
            return (
              <button
                key={t.id}
                onClick={() => {
                  if (ribbonCollapsed) toggleRibbon();
                  setRibbonTab(t.id);
                }}
                className={`px-3 py-0.5 rounded-t font-medium border-b-2 transition ${
                  active
                    ? 'border-blue-500 text-blue-400 bg-cad-surface/70'
                    : 'border-transparent text-slate-300 hover:text-white hover:bg-cad-hover'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={toggleRibbon}
          title={ribbonCollapsed ? 'Expand Ribbon (Ctrl+F1)' : 'Collapse Ribbon (Ctrl+F1)'}
          className="p-1 rounded hover:bg-cad-hover text-slate-400 hover:text-slate-200"
        >
          {ribbonCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Row 3: Ribbon Content */}
      {!ribbonCollapsed && (
        <div className="h-14 bg-cad-surface/40 flex items-stretch px-2 py-0.5 overflow-x-auto">
          {ribbonTab === 'Home' && (
            <>
              <RibbonGroup label="Tools">
                <RibbonBtn
                  label="Select"
                  active={activeTool === 'select'}
                  onClick={() => {
                    setPendingSymbol(null);
                    setActiveTool('select');
                  }}
                  icon={<MousePointer2 className="w-4 h-4" />}
                />
                <RibbonBtn
                  label="Wire"
                  active={activeTool === 'wire'}
                  onClick={() => {
                    setPendingSymbol(null);
                    setActiveTool('wire');
                  }}
                  icon={<Spline className="w-4 h-4 text-cyan-400" />}
                />
                <RibbonBtn
                  label="X-Ref"
                  active={activeTool === 'interruption'}
                  onClick={() => {
                    setPendingSymbol(null);
                    setActiveTool('interruption');
                  }}
                  icon={<ArrowRightLeft className="w-4 h-4 text-amber-400" />}
                />
                <RibbonBtn
                  label="Text"
                  active={activeTool === 'text'}
                  onClick={() => {
                    setPendingSymbol(null);
                    setActiveTool('text');
                  }}
                  icon={<Type className="w-4 h-4" />}
                />
              </RibbonGroup>

              <RibbonGroup label="Transform">
                <RibbonBtn
                  label="Rotate 90°"
                  disabled={selectedIds.length === 0}
                  onClick={rotateSelected}
                  icon={<RotateCw className="w-4 h-4" />}
                />
                <RibbonBtn
                  label="Mirror"
                  disabled={selectedIds.length === 0}
                  onClick={mirrorSelected}
                  icon={<FlipHorizontal2 className="w-4 h-4" />}
                />
                <RibbonBtn
                  label="Delete"
                  disabled={selectedIds.length === 0}
                  onClick={deleteSelected}
                  icon={<Trash2 className="w-4 h-4 text-red-400" />}
                />
              </RibbonGroup>

              <RibbonGroup label="Numbering">
                <RibbonBtn
                  label="Auto #"
                  onClick={() => {
                    autoNumberWires();
                    notify('Auto-numbered wires');
                  }}
                  icon={<Hash className="w-4 h-4 text-emerald-400" />}
                />
              </RibbonGroup>

              <RibbonGroup label="View">
                <RibbonBtn
                  label="Zoom Fit"
                  onClick={handleZoomFit}
                  icon={<Maximize2 className="w-4 h-4" />}
                />
              </RibbonGroup>
            </>
          )}

          {ribbonTab === 'Insert' && (
            <>
              <RibbonGroup label="Symbols & Parts">
                <RibbonBtn
                  label="+ New Part"
                  onClick={() => setCreatePartOpen(true)}
                  icon={<Plus className="w-4 h-4 text-emerald-400" />}
                />
                <RibbonBtn
                  label="Create Macro"
                  disabled={selectedIds.length === 0}
                  onClick={() => setCreateMacroModalOpen(true)}
                  icon={<Layers className="w-4 h-4 text-cyan-400" />}
                />
                <RibbonBtn
                  label=".leopart"
                  onClick={handleImportLeopart}
                  icon={<PackagePlus className="w-4 h-4 text-blue-400" />}
                />
                <RibbonBtn
                  label="EPLAN .ema"
                  onClick={handleImportEplan}
                  icon={<PackagePlus className="w-4 h-4 text-amber-400" />}
                />
              </RibbonGroup>

              <RibbonGroup label="Pages">
                <RibbonBtn
                  label="Add Page"
                  onClick={() => addPage()}
                  icon={<FilePlus className="w-4 h-4 text-emerald-400" />}
                />
                <RibbonBtn
                  label=".leopage"
                  onClick={handleImportLeopage}
                  icon={<FolderOpen className="w-4 h-4 text-cyan-400" />}
                />
              </RibbonGroup>

              <RibbonGroup label="Special &amp; Routing">
                <RibbonBtn
                  label="L-Corner"
                  onClick={() => setPendingSymbol('spec-corner-dr')}
                  icon={<Spline className="w-4 h-4 text-cyan-400" />}
                />
                <RibbonBtn
                  label="T-Node"
                  onClick={() => setPendingSymbol('spec-tnode-s')}
                  icon={<Spline className="w-4 h-4 text-amber-400" />}
                />
                <RibbonBtn
                  label="Crossing"
                  onClick={() => setPendingSymbol('spec-cross-nodot')}
                  icon={<ArrowRightLeft className="w-4 h-4 text-slate-300" />}
                />
                <RibbonBtn
                  label="Potential"
                  onClick={() => setPendingSymbol('spec-potential-def')}
                  icon={<Hash className="w-4 h-4 text-red-400" />}
                />
                <RibbonBtn
                  label="Conn Def"
                  onClick={() => setPendingSymbol('spec-conn-def')}
                  icon={<Type className="w-4 h-4 text-emerald-400" />}
                />
                <RibbonBtn
                  label="Black Box"
                  onClick={() => setPendingSymbol('spec-black-box')}
                  icon={<Square className="w-4 h-4 text-slate-300" />}
                />
                <RibbonBtn
                  label="PLC Box"
                  onClick={() => setPendingSymbol('spec-plc-box')}
                  icon={<Square className="w-4 h-4 text-cyan-400" />}
                />
                <RibbonBtn
                  label="Struct Box"
                  onClick={() => setPendingSymbol('spec-structure-box')}
                  icon={<Square className="w-4 h-4 text-amber-400" />}
                />
              </RibbonGroup>
            </>
          )}

          {ribbonTab === 'ProjectData' && (
            <>
              <RibbonGroup label="Project">
                <RibbonBtn
                  label="New Project"
                  onClick={() => setCreateProjectModalOpen(true)}
                  icon={<FilePlus className="w-4 h-4 text-blue-400" />}
                />
                <RibbonBtn
                  label="Properties"
                  disabled={!project}
                  onClick={() => setProjectPropertiesModalOpen(true)}
                  icon={<ClipboardList className="w-4 h-4 text-cyan-400" />}
                />
              </RibbonGroup>

              <RibbonGroup label="Workspaces">
                {(['Schematic', 'Panel2D', 'Reports', 'Review'] as WorkspaceMode[]).map((ws) => (
                  <RibbonBtn
                    key={ws}
                    label={ws === 'Panel2D' ? 'Panel 2D' : ws}
                    active={workspace === ws}
                    onClick={() => setWorkspace(ws)}
                    icon={
                      ws === 'Panel2D' ? (
                        <LayoutGrid className="w-4 h-4 text-amber-400" />
                      ) : ws === 'Reports' ? (
                        <ClipboardList className="w-4 h-4 text-emerald-400" />
                      ) : ws === 'Review' ? (
                        <MessageSquare className="w-4 h-4 text-purple-400" />
                      ) : (
                        <FileCode2 className="w-4 h-4 text-blue-400" />
                      )
                    }
                  />
                ))}
              </RibbonGroup>

              <RibbonGroup label="Diagnostics">
                <RibbonBtn
                  label="Run ERC"
                  onClick={() => setBottomTab('erc')}
                  icon={<AlertTriangle className="w-4 h-4 text-amber-400" />}
                />
                <RibbonBtn
                  label="BOM"
                  onClick={() => setBottomTab('bom')}
                  icon={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
                />
                <RibbonBtn
                  label="Wire List"
                  onClick={() => setBottomTab('wirelist')}
                  icon={<FileText className="w-4 h-4 text-cyan-400" />}
                />
              </RibbonGroup>
            </>
          )}

          {ribbonTab === 'View' && (
            <>
              <RibbonGroup label="Canvas Aids">
                <RibbonBtn
                  label="Grid"
                  active={showGrid}
                  onClick={toggleGrid}
                  icon={<Grid3x3 className="w-4 h-4" />}
                />
                <RibbonBtn
                  label="Snap"
                  active={snapEnabled}
                  onClick={toggleSnap}
                  icon={<Magnet className="w-4 h-4" />}
                />
              </RibbonGroup>

              <RibbonGroup label="Panels">
                <RibbonBtn
                  label="Left Panel"
                  active={leftPanelOpen}
                  onClick={toggleLeftPanel}
                  icon={<PanelLeft className="w-4 h-4" />}
                />
                <RibbonBtn
                  label="Right Panel"
                  active={rightPanelOpen}
                  onClick={toggleRightPanel}
                  icon={<PanelRight className="w-4 h-4" />}
                />
              </RibbonGroup>

              <RibbonGroup label="Appearance">
                <RibbonBtn
                  label={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                  onClick={toggleTheme}
                  icon={
                    theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4 text-blue-400" />
                    )
                  }
                />
              </RibbonGroup>
            </>
          )}

          {ribbonTab === 'Export' && (
            <RibbonGroup label="Documents & CAD">
              <RibbonBtn
                label="PDF"
                disabled={!project}
                onClick={() => {
                  if (!project) return;
                  exportProjectToPDF(project);
                  notify('Exported PDF');
                }}
                icon={<FileText className="w-4 h-4 text-red-400" />}
              />
              <RibbonBtn
                label="BOM (.xlsx)"
                disabled={!project}
                onClick={() => {
                  if (!project) return;
                  exportBOMToXLSX(project);
                  notify('Exported BOM');
                }}
                icon={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
              />
              <RibbonBtn
                label="Wires (.csv)"
                disabled={!project}
                onClick={() => {
                  if (!project) return;
                  exportWireListToCSV(project);
                  notify('Exported Wire List');
                }}
                icon={<FileText className="w-4 h-4 text-cyan-400" />}
              />
              <RibbonBtn
                label="SVG"
                disabled={!project || !activePage}
                onClick={() => {
                  if (project && activePage) {
                    exportPageToSVG(project, activePage);
                    notify('Exported SVG');
                  }
                }}
                icon={<FileCode2 className="w-4 h-4 text-purple-400" />}
              />
              <RibbonBtn
                label="AutoCAD DXF"
                disabled={!project || !activePage}
                onClick={() => {
                  if (project && activePage) {
                    exportPageToDXF(project, activePage);
                    notify('Exported DXF');
                  }
                }}
                icon={<FileCode2 className="w-4 h-4 text-amber-400" />}
              />
            </RibbonGroup>
          )}

          {ribbonTab === 'Help' && (
            <>
              <RibbonGroup label="Documentation">
                <RibbonBtn
                  label="User Manual (SOP)"
                  title="Open User Manual / SOP in default browser (F1)"
                  onClick={() => {
                    if (window.leowireAPI?.openSOP) {
                      void window.leowireAPI.openSOP();
                    } else {
                      window.open('./docs/sop/index.html', '_blank', 'noopener');
                    }
                  }}
                  icon={<BookOpen className="w-4 h-4 text-cyan-400" />}
                />
              </RibbonGroup>

              <RibbonGroup label="About">
                <RibbonBtn
                  label="About LeoWire"
                  title="About LeoWire & Collaboration Credits"
                  onClick={() => setAboutOpen(true)}
                  icon={<Info className="w-4 h-4 text-amber-400" />}
                />
                <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-cad-surface/70 border border-cad-border">
                  <img
                    src="./logo.png"
                    alt="LeoWire"
                    className="w-6 h-6 rounded object-contain shrink-0"
                  />
                  <div className="leading-tight">
                    <div className="text-[11px] font-semibold text-amber-400">LeoWire</div>
                    <div className="text-[10px] text-cyan-300">
                      Collaboration by Aman and Mangesh
                    </div>
                  </div>
                </div>
              </RibbonGroup>
            </>
          )}
        </div>
      )}

      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center"
          onClick={() => setAboutOpen(false)}
        >
          <div
            className="w-80 bg-cad-panel border border-cad-border rounded-lg p-5 shadow-2xl text-center space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src="./logo.png"
              alt="LeoWire Logo"
              className="w-16 h-16 mx-auto rounded-xl object-contain"
            />
            <div>
              <div className="font-mono font-bold text-lg text-amber-400">LeoWire v5.3.8</div>
              <div className="text-xs text-slate-400">
                Electrical CAD &amp; Schematic Engineering Suite
              </div>
            </div>
            <div className="py-2 px-3 rounded bg-cad-surface border border-cad-border text-xs text-cyan-300 font-medium">
              Collaboration by Aman and Mangesh
            </div>
            <button
              onClick={() => setAboutOpen(false)}
              className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <CreatePartModal open={createPartOpen} onClose={() => setCreatePartOpen(false)} />
    </header>
  );
};
