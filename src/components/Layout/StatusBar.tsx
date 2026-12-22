import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Grid3X3,
  Lock,
  Magnet,
  Maximize2,
  Minus,
  Plus,
  Unlock,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { runERC } from '../../utils/engineering';
import { SHEET_DIMENSIONS } from '../../utils/geometry';

export const StatusBar: React.FC = () => {
  const {
    project,
    activePageId,
    showGrid,
    snapEnabled,
    zoom,
    cursorCoords,
    toggleGrid,
    toggleSnap,
    setZoom,
    setPan,
    setBottomTab,
    setBottomDrawerOpen,
  } = useProjectStore();

  const activePage = useMemo(
    () => (project ? project.pages.find((p) => p.id === activePageId) || project.pages[0] : undefined),
    [project, activePageId]
  );

  const pageIndex = Math.max(
    0,
    project ? project.pages.findIndex((p) => p.id === activePage?.id) : 0
  );

  const ercCounts = useMemo(() => {
    if (!project) return { errors: 0, warnings: 0 };
    const items = runERC(project);
    let errors = 0;
    let warnings = 0;
    for (const item of items) {
      if (item.severity === 'error') errors += 1;
      else if (item.severity === 'warning') warnings += 1;
    }
    return { errors, warnings };
  }, [project]);

  if (!project) return null;

  const handleFit = () => {
    if (!activePage) return;
    const dims = SHEET_DIMENSIONS[activePage.sheetSize] || SHEET_DIMENSIONS.A3;
    setZoom(Number(Math.min(860 / dims.width, 540 / dims.height).toFixed(2)));
    setPan({ x: 30, y: 16 });
  };

  return (
    <footer className="office-statusbar h-[26px] bg-cad-panel border-t border-cad-border px-3 flex items-center justify-between text-[11px] font-mono text-slate-400 shrink-0 select-none">
      {/* Left: Page info, lock status, ERC summary */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-slate-300">
          Page {pageIndex + 1} of {project.pages.length}
        </span>

        {activePage?.locked ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 text-[10px] font-semibold">
            <Lock className="w-2.5 h-2.5" />
            Locked
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-semibold">
            <Unlock className="w-2.5 h-2.5" />
            Editable
          </span>
        )}

        <button
          onClick={() => {
            setBottomTab('erc');
            setBottomDrawerOpen(true);
          }}
          title="Open Electrical Rule Check (ERC)"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-cad-hover transition-colors"
        >
          <AlertTriangle
            className={`w-3 h-3 ${
              ercCounts.errors > 0
                ? 'text-red-400'
                : ercCounts.warnings > 0
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            }`}
          />
          <span className={ercCounts.errors > 0 ? 'text-red-400' : 'text-slate-300'}>
            {ercCounts.errors} Errors, {ercCounts.warnings} Warnings
          </span>
        </button>
      </div>

      {/* Center: Cursor Zone & Coordinates */}
      <div className="flex items-center gap-2 text-slate-300">
        <span className="text-cyan-400 font-semibold">Zone {cursorCoords.zone}</span>
        <span className="text-slate-500">|</span>
        <span>X: {cursorCoords.x}</span>
        <span>Y: {cursorCoords.y}</span>
      </div>

      {/* Right: Grid, Snap & Zoom Slider */}
      <div className="flex items-center gap-2">
        <button
          onClick={toggleGrid}
          title="Toggle Grid"
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
            showGrid
              ? 'bg-blue-600/20 text-blue-400'
              : 'text-slate-400 hover:bg-cad-hover hover:text-slate-200'
          }`}
        >
          <Grid3X3 className="w-3 h-3" />
          <span>Grid</span>
        </button>

        <button
          onClick={toggleSnap}
          title="Toggle Snap"
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
            snapEnabled
              ? 'bg-blue-600/20 text-blue-400'
              : 'text-slate-400 hover:bg-cad-hover hover:text-slate-200'
          }`}
        >
          <Magnet className="w-3 h-3" />
          <span>Snap</span>
        </button>

        <span className="text-slate-600">|</span>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setZoom(Number((zoom - 0.1).toFixed(2)))}
            title="Zoom Out"
            className="p-0.5 rounded hover:bg-cad-hover text-slate-300"
          >
            <Minus className="w-3 h-3" />
          </button>

          <input
            type="range"
            min={0.2}
            max={3.0}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            aria-label="Zoom Slider"
            className="w-24 h-1 accent-blue-500 cursor-pointer"
          />

          <button
            onClick={() => setZoom(Number((zoom + 0.1).toFixed(2)))}
            title="Zoom In"
            className="p-0.5 rounded hover:bg-cad-hover text-slate-300"
          >
            <Plus className="w-3 h-3" />
          </button>

          <span className="w-10 text-right text-slate-300">{Math.round(zoom * 100)}%</span>

          <button
            onClick={handleFit}
            title="Fit Page to View"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-cad-hover text-slate-300"
          >
            <Maximize2 className="w-2.5 h-2.5" />
            <span>Fit</span>
          </button>
        </div>
      </div>
    </footer>
  );
};
