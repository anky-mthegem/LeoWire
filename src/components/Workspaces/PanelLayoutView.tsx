import React, { useMemo, useRef, useState } from 'react';
import { Circle, Group, Layer, Line, Rect, Stage, Text } from 'react-konva';
import Konva from 'konva';
import {
  AlertTriangle,
  CheckCircle2,
  Circle as CircleIcon,
  Download,
  ExternalLink,
  Eye,
  Hash,
  Layers,
  Lock,
  Minus,
  MousePointer2,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { PanelDefinition, PlacedPanelComponent } from '../../types/schema';
import { derivePanelBOM, PanelBOMItem, PanelBOMStatus } from '../../core/panel/bomSync';
import {
  packComponentsOnRail,
  PanelAlignMode,
  snapToDinRail,
  snapToGridMm,
  snapToNeighborEdge,
  validatePanelPlacement,
} from '../../core/panel/snapping';
import { checkPanelRules } from '../../core/panel/checks';
import { estimatePanelDuctFill } from '../../core/panel/ductFill';
import {
  buildPanelPDFBytes,
  formatPanelSVG,
  generateCutoutListCSV,
  generatePanelCutoutDXF,
} from '../../core/panel/manufacturing';
import { generatePanelLegendRows } from '../../core/panel/legend';
import { formatCutListCSV, generatePanelCutList } from '../../core/panel/cutList';
import { PanelModal } from '../Panels/PanelModal';

type PanelTool = 'select' | 'rail' | 'duct' | 'locked' | 'cutout_rect' | 'cutout_circle' | 'dimension';

const RULER_MARGIN = 36;

export const PanelLayoutView: React.FC = () => {
  const {
    project,
    activePanelId,
    theme,
    setActivePanel,
    setWorkspace,
    jumpToElement,
    addPanelRail,
    updatePanelRail,
    deletePanelRail,
    addPanelDuct,
    updatePanelDuct,
    deletePanelDuct,
    addLockedArea,
    deleteLockedArea,
    addPanelCutout,
    updatePanelCutout,
    deletePanelCutout,
    alignPanelComponents,
    placeComponentOnPanel,
    placeMultipleComponentsOnPanel,
    movePanelComponent,
    updatePanelComponent,
    removeComponentFromPanel,
    addPanelDimension,
    deletePanelDimension,
    regeneratePanelLegend,
  } = useProjectStore();

  const stageRef = useRef<Konva.Stage>(null);

  const [tool, setTool] = useState<PanelTool>('select');
  const [viewZoom, setViewZoom] = useState(1);
  const [showClearances, setShowClearances] = useState(true);
  const [showBalloons, setShowBalloons] = useState(true);
  const [showLegendTable, setShowLegendTable] = useState(true);
  const [hoverMm, setHoverMm] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dimStartMm, setDimStartMm] = useState<{ x: number; y: number } | null>(null);
  const [selectedItem, setSelectedItem] = useState<{
    kind: 'comp' | 'rail' | 'duct' | 'locked' | 'cutout' | 'dim';
    id: string;
  } | null>(null);
  const [multiCompIds, setMultiCompIds] = useState<string[]>([]);

  const [panelModalOpen, setPanelModalOpen] = useState(false);
  const [editingPanel, setEditingPanel] = useState<PanelDefinition | null>(null);

  // BOM Window state
  const [bomFilter, setBomFilter] = useState<'all' | PanelBOMStatus>('all');
  const [bomSearch, setBomSearch] = useState('');
  const [selectedBomKeys, setSelectedBomKeys] = useState<Set<string>>(new Set());

  const panels = project?.panels || [];
  const activePanel = useMemo(
    () => panels.find((p) => p.id === activePanelId) || panels[0] || null,
    [panels, activePanelId]
  );

  const bomItems = useMemo(() => (project ? derivePanelBOM(project) : []), [project]);

  const filteredBom = useMemo(() => {
    const q = bomSearch.trim().toLowerCase();
    return bomItems.filter((item) => {
      if (bomFilter !== 'all' && item.status !== bomFilter) return false;
      if (!q) return true;
      return (
        item.deviceTag.toLowerCase().includes(q) ||
        item.partNumber.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [bomItems, bomFilter, bomSearch]);

  const legendRows = useMemo(
    () => (activePanel && project ? generatePanelLegendRows(activePanel, project.partsDatabase) : []),
    [activePanel, project]
  );

  const panelIssues = useMemo(
    () => (activePanel && project ? checkPanelRules(activePanel, project.partsDatabase) : []),
    [activePanel, project]
  );

  const ductFillReport = useMemo(
    () => (activePanel && project ? estimatePanelDuctFill(activePanel, project) : null),
    [activePanel, project]
  );

  if (!project) return null;

  const isLight = theme === 'light';
  const pxPerMm = (activePanel ? Math.min(0.85, 580 / Math.max(activePanel.widthMm, 400)) : 0.85) * viewZoom;

  const toPx = (mm: number) => mm * pxPerMm;
  const toMm = (px: number) => px / pxPerMm;

  const getBomKey = (item: PanelBOMItem) => `${item.deviceTag}::${item.partNumber}`;

  const toggleBomCheck = (item: PanelBOMItem) => {
    const key = getBomKey(item);
    setSelectedBomKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleAutoPackSelected = () => {
    if (!activePanel) return;
    const targetRail = activePanel.rails[0];
    if (!targetRail) {
      alert('Add at least one DIN Rail first before auto-packing.');
      return;
    }
    const chosen = bomItems.filter(
      (item) => selectedBomKeys.has(getBomKey(item)) && item.status === 'unplaced'
    );
    const itemsToPack =
      chosen.length > 0 ? chosen : bomItems.filter((item) => item.status === 'unplaced');
    if (itemsToPack.length === 0) return;

    const partMap = new Map(project.partsDatabase.map((p) => [p.partNumber, p]));
    const packed = packComponentsOnRail(
      itemsToPack.map((i) => ({
        deviceTag: i.deviceTag,
        partNumber: i.partNumber,
        widthMm: i.dimensionsMm.w,
        heightMm: i.dimensionsMm.h,
        clearanceMm: partMap.get(i.partNumber)?.clearanceMm,
      })),
      targetRail
    );
    placeMultipleComponentsOnPanel(activePanel.id, packed);
    setSelectedBomKeys(new Set());
  };

  const handleExportText = async (defaultName: string, ext: string, label: string, content: string) => {
    if (window.leowireAPI) {
      await window.leowireAPI.saveText({
        defaultName,
        filters: [{ name: label, extensions: [ext] }],
        content,
      });
    } else {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultName;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleExportCutList = async () => {
    const rows = generatePanelCutList(panels);
    const csv = formatCutListCSV(rows);
    const defaultName = `${project.name.replace(/[^a-z0-9_-]/gi, '_')}_PanelCutList.csv`;
    await handleExportText(defaultName, 'csv', 'CSV File', csv);
  };

  const handleExportPanelPDF = async () => {
    if (!activePanel) return;
    const bytes = buildPanelPDFBytes(activePanel, project.partsDatabase);
    const defaultName = `${activePanel.mountingLocation}_${activePanel.name.replace(/[^a-z0-9_-]/gi, '_')}.pdf`;
    if (window.leowireAPI) {
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      await window.leowireAPI.saveBinary({
        defaultName,
        filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
        base64: btoa(binary),
      });
    } else {
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultName;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleDeleteSelected = () => {
    if (!activePanel || !selectedItem) return;
    if (selectedItem.kind === 'comp') removeComponentFromPanel(activePanel.id, selectedItem.id);
    if (selectedItem.kind === 'rail') deletePanelRail(activePanel.id, selectedItem.id);
    if (selectedItem.kind === 'duct') deletePanelDuct(activePanel.id, selectedItem.id);
    if (selectedItem.kind === 'locked') deleteLockedArea(activePanel.id, selectedItem.id);
    if (selectedItem.kind === 'cutout') deletePanelCutout(activePanel.id, selectedItem.id);
    if (selectedItem.kind === 'dim') deletePanelDimension(activePanel.id, selectedItem.id);
    setSelectedItem(null);
    setMultiCompIds([]);
  };

  const handleStageMouseMove = () => {
    const stage = stageRef.current;
    if (!stage || !activePanel) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    const xMm = Math.round(toMm(pos.x - RULER_MARGIN));
    const yMm = Math.round(toMm(pos.y - RULER_MARGIN));
    setHoverMm({ x: xMm, y: yMm });
  };

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!activePanel) return;
    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;

    const rawX = snapToGridMm(toMm(pos.x - RULER_MARGIN), activePanel.gridMm);
    const rawY = snapToGridMm(toMm(pos.y - RULER_MARGIN), activePanel.gridMm);
    const xMm = Math.max(0, Math.min(rawX, activePanel.widthMm));
    const yMm = Math.max(0, Math.min(rawY, activePanel.heightMm));

    if (tool === 'select') {
      if (e.target === stage) {
        setSelectedItem(null);
        setMultiCompIds([]);
      }
      return;
    }

    if (tool === 'rail') {
      const len = Math.min(400, Math.max(100, activePanel.widthMm - xMm - 20));
      addPanelRail(activePanel.id, {
        railType: 'TS35x7.5',
        xMm: Math.min(xMm, Math.max(20, activePanel.widthMm - len - 20)),
        yMm,
        lengthMm: len,
        orientation: 'horizontal',
      });
      setTool('select');
      return;
    }

    if (tool === 'duct') {
      const len = Math.min(400, Math.max(100, activePanel.widthMm - xMm - 20));
      addPanelDuct(activePanel.id, {
        xMm: Math.min(xMm, Math.max(20, activePanel.widthMm - len - 20)),
        yMm,
        lengthMm: len,
        widthMm: 40,
        orientation: 'horizontal',
      });
      setTool('select');
      return;
    }

    if (tool === 'locked') {
      addLockedArea(activePanel.id, {
        label: 'Keep-Out Zone',
        xMm: Math.min(xMm, Math.max(0, activePanel.widthMm - 120)),
        yMm: Math.min(yMm, Math.max(0, activePanel.heightMm - 80)),
        widthMm: 120,
        heightMm: 80,
      });
      setTool('select');
      return;
    }

    if (tool === 'cutout_rect') {
      addPanelCutout(activePanel.id, {
        shape: 'rect',
        label: 'HMI / Meter Cutout',
        xMm: Math.min(xMm, Math.max(0, activePanel.widthMm - 92)),
        yMm: Math.min(yMm, Math.max(0, activePanel.heightMm - 92)),
        widthMm: 92,
        heightMm: 92,
      });
      setTool('select');
      return;
    }

    if (tool === 'cutout_circle') {
      addPanelCutout(activePanel.id, {
        shape: 'circle',
        label: '22.5mm Pushbutton Hole',
        xMm: Math.min(xMm, Math.max(0, activePanel.widthMm - 23)),
        yMm: Math.min(yMm, Math.max(0, activePanel.heightMm - 23)),
        widthMm: 23,
        heightMm: 23,
        diameterMm: 22.5,
      });
      setTool('select');
      return;
    }

    if (tool === 'dimension') {
      if (!dimStartMm) {
        setDimStartMm({ x: xMm, y: yMm });
      } else {
        addPanelDimension(activePanel.id, {
          x1Mm: dimStartMm.x,
          y1Mm: dimStartMm.y,
          x2Mm: xMm,
          y2Mm: yMm,
        });
        setDimStartMm(null);
        setTool('select');
      }
    }
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!activePanel) return;
    const raw = e.dataTransfer.getData('application/leowire-panel-bom');
    if (!raw) return;

    try {
      const payload = JSON.parse(raw) as PanelBOMItem | PanelBOMItem[];
      const items = Array.isArray(payload) ? payload : [payload];
      if (items.length === 0) return;

      const stage = stageRef.current;
      const rect = stage?.container().getBoundingClientRect();
      const dropXMm = rect
        ? snapToGridMm(toMm(e.clientX - rect.left - RULER_MARGIN), activePanel.gridMm)
        : 60;
      const dropYMm = rect
        ? snapToGridMm(toMm(e.clientY - rect.top - RULER_MARGIN), activePanel.gridMm)
        : 100;

      const partMap = new Map(project.partsDatabase.map((p) => [p.partNumber, p]));

      if (items.length > 1) {
        // Multi-drop onto nearest or first rail
        let bestRail = activePanel.rails[0];
        let bestDist = Infinity;
        for (const r of activePanel.rails) {
          const d = r.orientation === 'horizontal' ? Math.abs(dropYMm - r.yMm) : Math.abs(dropXMm - r.xMm);
          if (d < bestDist) {
            bestDist = d;
            bestRail = r;
          }
        }
        if (bestRail) {
          const packed = packComponentsOnRail(
            items.map((i) => ({
              deviceTag: i.deviceTag,
              partNumber: i.partNumber,
              widthMm: i.dimensionsMm.w,
              heightMm: i.dimensionsMm.h,
              clearanceMm: partMap.get(i.partNumber)?.clearanceMm,
            })),
            bestRail,
            bestRail.orientation === 'horizontal' ? Math.max(bestRail.xMm, dropXMm) : undefined
          );
          placeMultipleComponentsOnPanel(activePanel.id, packed);
        } else {
          let curX = dropXMm;
          placeMultipleComponentsOnPanel(
            activePanel.id,
            items.map((i) => {
              const comp = {
                deviceTag: i.deviceTag,
                partNumber: i.partNumber,
                xMm: curX,
                yMm: dropYMm,
                widthMm: i.dimensionsMm.w,
                heightMm: i.dimensionsMm.h,
                rotation: 0 as const,
              };
              curX += i.dimensionsMm.w + 10;
              return comp;
            })
          );
        }
        setSelectedBomKeys(new Set());
        return;
      }

      const item = items[0];
      const snapped = snapToDinRail(
        dropXMm - item.dimensionsMm.w / 2,
        dropYMm - item.dimensionsMm.h / 2,
        item.dimensionsMm.w,
        item.dimensionsMm.h,
        activePanel.rails,
        24
      );

      placeComponentOnPanel(activePanel.id, {
        deviceTag: item.deviceTag,
        partNumber: item.partNumber,
        xMm: snapped.snappedRailId ? snapped.xMm : snapToGridMm(snapped.xMm, activePanel.gridMm),
        yMm: snapped.snappedRailId ? snapped.yMm : snapToGridMm(snapped.yMm, activePanel.gridMm),
        widthMm: item.dimensionsMm.w,
        heightMm: item.dimensionsMm.h,
        rotation: 0,
        snappedRailId: snapped.snappedRailId,
      });
    } catch {
      // ignore malformed drop
    }
  };

  if (!activePanel) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-cad-bg text-slate-300 p-8 space-y-4">
        <Layers className="w-10 h-10 text-cyan-400" />
        <div className="text-base font-semibold">No 2D Panels Defined</div>
        <p className="text-xs text-slate-400 max-w-md text-center">
          Create a 2D Panel Backplate, Door, or Sub-Panel to lay out DIN rails, wire ducts, and components synced live with your schematic BOM.
        </p>
        <button
          onClick={() => {
            setEditingPanel(null);
            setPanelModalOpen(true);
          }}
          className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
        >
          + Create First 2D Panel
        </button>
        <PanelModal
          open={panelModalOpen}
          editingPanel={editingPanel}
          onClose={() => setPanelModalOpen(false)}
        />
      </div>
    );
  }

  const stageWidth = Math.ceil(RULER_MARGIN * 2 + toPx(activePanel.widthMm));
  const stageHeight = Math.ceil(RULER_MARGIN * 2 + toPx(activePanel.heightMm));
  const partMap = new Map(project.partsDatabase.map((p) => [p.partNumber, p]));

  const xTicks: number[] = [];
  for (let mm = 0; mm <= activePanel.widthMm; mm += 10) xTicks.push(mm);
  const yTicks: number[] = [];
  for (let mm = 0; mm <= activePanel.heightMm; mm += 10) yTicks.push(mm);

  return (
    <div className="flex-1 flex flex-col bg-cad-bg overflow-hidden">
      {/* Top Panel Builder Toolbar */}
      <div className="min-h-10 px-3 py-1.5 border-b border-cad-border bg-cad-panel flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-cyan-400" />
            <select
              value={activePanel.id}
              onChange={(e) => setActivePanel(e.target.value)}
              className="bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-200 focus:outline-none focus:border-blue-500"
            >
              {panels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.mountingLocation} — {p.name} ({p.widthMm}×{p.heightMm}mm)
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                setEditingPanel(activePanel);
                setPanelModalOpen(true);
              }}
              title="Edit Panel Settings"
              className="p-1 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setEditingPanel(null);
                setPanelModalOpen(true);
              }}
              title="New Panel"
              className="p-1 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="text-slate-600">|</span>

          {/* Drawing Tools */}
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'select', label: 'Select', icon: <MousePointer2 className="w-3.5 h-3.5" /> },
                { id: 'rail', label: '+ DIN Rail', icon: <Minus className="w-3.5 h-3.5" /> },
                { id: 'duct', label: '+ Duct', icon: <Hash className="w-3.5 h-3.5" /> },
                { id: 'locked', label: '+ Keep-Out', icon: <Lock className="w-3.5 h-3.5" /> },
                { id: 'cutout_rect', label: '+ Rect Cutout', icon: <Layers className="w-3.5 h-3.5" /> },
                { id: 'cutout_circle', label: '+ Hole', icon: <CircleIcon className="w-3.5 h-3.5" /> },
                { id: 'dimension', label: '+ Dim', icon: <Ruler className="w-3.5 h-3.5" /> },
              ] as { id: PanelTool; label: string; icon: React.ReactNode }[]
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTool(t.id);
                  setDimStartMm(null);
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded border transition-colors ${
                  tool === t.id
                    ? 'bg-blue-600/25 border-blue-500/60 text-blue-300 font-medium'
                    : 'bg-cad-surface border-cad-border text-slate-300 hover:bg-cad-hover'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {selectedItem && (
            <button
              onClick={handleDeleteSelected}
              title="Delete Selected Item"
              className="flex items-center gap-1 px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={handleAutoPackSelected}
            title="Auto-Pack Selected (or Unplaced) Items onto DIN Rail"
            className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300"
          >
            <PackageCheck className="w-3.5 h-3.5" />
            <span>Auto-Pack Rail</span>
          </button>

          <button
            onClick={() => setShowClearances((v) => !v)}
            className={`flex items-center gap-1 px-2 py-1 rounded border ${
              showClearances
                ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                : 'bg-cad-surface border-cad-border text-slate-400'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Clearances</span>
          </button>

          <button
            onClick={() => setShowBalloons((v) => !v)}
            className={`flex items-center gap-1 px-2 py-1 rounded border ${
              showBalloons
                ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                : 'bg-cad-surface border-cad-border text-slate-400'
            }`}
          >
            <span>Balloons</span>
          </button>

          <button
            onClick={() => setShowLegendTable((v) => !v)}
            className={`flex items-center gap-1 px-2 py-1 rounded border ${
              showLegendTable
                ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                : 'bg-cad-surface border-cad-border text-slate-400'
            }`}
          >
            <Table2 className="w-3 h-3" />
            <span>Legend</span>
          </button>

          <button
            onClick={() => regeneratePanelLegend(activePanel.id)}
            title="Renumber Legend Balloons Top-to-Bottom, Left-to-Right"
            className="flex items-center gap-1 px-2 py-1 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Renumber</span>
          </button>

          <button
            onClick={handleExportCutList}
            title="Export DIN Rail & Duct Cut List (CSV)"
            className="flex items-center gap-1 px-2 py-1 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
          >
            <Download className="w-3 h-3" />
            <span>Cut List</span>
          </button>

          <button
            onClick={() =>
              handleExportText(
                `${activePanel.mountingLocation}_Cutouts.csv`,
                'csv',
                'CSV File',
                generateCutoutListCSV(activePanel)
              )
            }
            title="Export Cutout & Drilling Coordinates (CSV)"
            className="px-2 py-1 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
          >
            Cutouts CSV
          </button>

          <button
            onClick={() =>
              handleExportText(
                `${activePanel.mountingLocation}_Drilling.dxf`,
                'dxf',
                'AutoCAD DXF',
                generatePanelCutoutDXF(activePanel)
              )
            }
            title="Export Panel Drilling & Cutouts (DXF)"
            className="px-2 py-1 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
          >
            DXF
          </button>

          <button
            onClick={() =>
              handleExportText(
                `${activePanel.mountingLocation}_Panel.svg`,
                'svg',
                'SVG Image',
                formatPanelSVG(activePanel, project.partsDatabase)
              )
            }
            title="Export 2D Panel + Legend (SVG)"
            className="px-2 py-1 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
          >
            SVG
          </button>

          <button
            onClick={handleExportPanelPDF}
            title="Export 2D Panel + Legend (PDF)"
            className="px-2 py-1 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300"
          >
            Panel PDF
          </button>

          {multiCompIds.length >= 2 && (
            <div className="flex items-center gap-0.5 pl-1 border-l border-cad-border">
              {(
                [
                  ['left', 'L'],
                  ['centerX', 'CX'],
                  ['right', 'R'],
                  ['top', 'T'],
                  ['distributeX', 'Dist'],
                ] as [PanelAlignMode, string][]
              ).map(([mode, lbl]) => (
                <button
                  key={mode}
                  onClick={() => alignPanelComponents(activePanel.id, multiCompIds, mode)}
                  title={`Align ${lbl}`}
                  className="px-1.5 py-0.5 rounded bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 text-[10px]"
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          {/* Tier-2: Panel EMC / Clearance Rules & Duct Fill % */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="bg-cad-panel border border-cad-border rounded-lg p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-200">
                <span>Panel Layout &amp; EMC Checks</span>
                <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${panelIssues.length === 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                  {panelIssues.length === 0 ? 'OK' : `${panelIssues.length} issue(s)`}
                </span>
              </div>
              {panelIssues.length === 0 ? (
                <div className="text-[11px] text-slate-400">
                  No boundary, overlap, keep-out, or EMC spacing issues detected.
                </div>
              ) : (
                <ul className="space-y-1 max-h-28 overflow-y-auto text-[11px]">
                  {panelIssues.map((iss) => (
                    <li key={iss.id} className={iss.severity === 'error' ? 'text-red-400' : 'text-amber-300'}>
                      • [{iss.code}] {iss.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-cad-panel border border-cad-border rounded-lg p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-200">
                <span>2D Duct Fill &amp; Wire Length Estimate</span>
                <span className="font-mono text-[10px] text-cyan-400">
                  Total: {((ductFillReport?.totalWireLengthMm || 0) / 1000).toFixed(2)} m
                </span>
              </div>
              {!ductFillReport || ductFillReport.ducts.length === 0 ? (
                <div className="text-[11px] text-slate-400">No wire ducts on this panel.</div>
              ) : (
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {ductFillReport.ducts.map((d) => (
                    <div key={d.ductId} className="space-y-0.5 text-[11px]">
                      <div className="flex justify-between font-mono text-slate-300">
                        <span>{d.label}</span>
                        <span className={d.fillPercent > 70 ? 'text-red-400' : 'text-emerald-400'}>
                          {d.fillPercent}% ({d.wireCount} wires)
                        </span>
                      </div>
                      <div className="h-1.5 bg-cad-bg rounded overflow-hidden">
                        <div
                          className={`h-full ${d.fillPercent > 70 ? 'bg-red-500' : 'bg-cyan-500'}`}
                          style={{ width: `${Math.min(100, d.fillPercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Body: Center Canvas + Right Live BOM Window */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Center Canvas + Legend Table */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-auto p-4 space-y-4">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <div>
              {activePanel.mountingLocation} • {activePanel.widthMm} × {activePanel.heightMm} mm • Scale 1:{activePanel.scale} • Grid {activePanel.gridMm} mm
              {tool !== 'select' && (
                <span className="ml-3 text-cyan-400 font-semibold">
                  {tool === 'dimension'
                    ? dimStartMm
                      ? 'Click second point for dimension...'
                      : 'Click first point for dimension...'
                    : `Click on plate to place ${tool.toUpperCase()}`}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span>
                X: {hoverMm.x} mm, Y: {hoverMm.y} mm
              </span>
              <button
                onClick={() => setViewZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                className="px-1.5 py-0.5 rounded bg-cad-surface border border-cad-border hover:bg-cad-hover"
              >
                -
              </button>
              <span>{Math.round(viewZoom * 100)}%</span>
              <button
                onClick={() => setViewZoom((z) => Math.min(2.0, Number((z + 0.1).toFixed(2))))}
                className="px-1.5 py-0.5 rounded bg-cad-surface border border-cad-border hover:bg-cad-hover"
              >
                +
              </button>
            </div>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleCanvasDrop}
            className={`self-start rounded border border-cad-border shadow-inner ${
              isLight ? 'bg-[#e8e6e3]' : 'bg-[#0d0f12]'
            }`}
          >
            <Stage
              ref={stageRef}
              width={stageWidth}
              height={stageHeight}
              onMouseMove={handleStageMouseMove}
              onClick={handleStageClick}
            >
              <Layer>
                {/* Mounting Plate */}
                <Rect
                  x={RULER_MARGIN}
                  y={RULER_MARGIN}
                  width={toPx(activePanel.widthMm)}
                  height={toPx(activePanel.heightMm)}
                  fill={isLight ? '#fcfbf9' : '#1b2028'}
                  stroke={isLight ? '#323130' : '#64748b'}
                  strokeWidth={1.5}
                />

                {/* Top Ruler */}
                <Line
                  points={[RULER_MARGIN, RULER_MARGIN - 6, RULER_MARGIN + toPx(activePanel.widthMm), RULER_MARGIN - 6]}
                  stroke="#64748b"
                  strokeWidth={1}
                />
                {xTicks.map((mm) => {
                  const tx = RULER_MARGIN + toPx(mm);
                  const isMajor = mm % 50 === 0;
                  return (
                    <React.Fragment key={`rx-${mm}`}>
                      <Line
                        points={[tx, RULER_MARGIN - 6, tx, RULER_MARGIN - (isMajor ? 14 : 9)]}
                        stroke={isMajor ? '#94a3b8' : '#475569'}
                        strokeWidth={1}
                      />
                      {isMajor && (
                        <Text
                          x={tx - 10}
                          y={8}
                          text={`${mm}`}
                          fontSize={8}
                          fontFamily="JetBrains Mono, monospace"
                          fill="#94a3b8"
                        />
                      )}
                    </React.Fragment>
                  );
                })}

                {/* Left Ruler */}
                <Line
                  points={[RULER_MARGIN - 6, RULER_MARGIN, RULER_MARGIN - 6, RULER_MARGIN + toPx(activePanel.heightMm)]}
                  stroke="#64748b"
                  strokeWidth={1}
                />
                {yTicks.map((mm) => {
                  const ty = RULER_MARGIN + toPx(mm);
                  const isMajor = mm % 50 === 0;
                  return (
                    <React.Fragment key={`ry-${mm}`}>
                      <Line
                        points={[RULER_MARGIN - 6, ty, RULER_MARGIN - (isMajor ? 14 : 9), ty]}
                        stroke={isMajor ? '#94a3b8' : '#475569'}
                        strokeWidth={1}
                      />
                      {isMajor && (
                        <Text
                          x={4}
                          y={ty - 4}
                          text={`${mm}`}
                          fontSize={8}
                          fontFamily="JetBrains Mono, monospace"
                          fill="#94a3b8"
                        />
                      )}
                    </React.Fragment>
                  );
                })}

                {/* Locked Keep-Out Areas */}
                {activePanel.lockedAreas.map((area) => {
                  const isSel = selectedItem?.kind === 'locked' && selectedItem.id === area.id;
                  return (
                    <Group
                      key={area.id}
                      x={RULER_MARGIN + toPx(area.xMm)}
                      y={RULER_MARGIN + toPx(area.yMm)}
                      onClick={(e) => {
                        e.cancelBubble = true;
                        setSelectedItem({ kind: 'locked', id: area.id });
                      }}
                    >
                      <Rect
                        width={toPx(area.widthMm)}
                        height={toPx(area.heightMm)}
                        fill="rgba(239, 68, 68, 0.16)"
                        stroke={isSel ? '#22d3ee' : '#ef4444'}
                        strokeWidth={isSel ? 2 : 1}
                        dash={[5, 4]}
                      />
                      <Text
                        x={4}
                        y={4}
                        text={`KEEP-OUT: ${area.label}`}
                        fontSize={8}
                        fontFamily="JetBrains Mono, monospace"
                        fill="#f87171"
                      />
                    </Group>
                  );
                })}

                {/* Slotted Wire Ducts */}
                {activePanel.ducts.map((duct) => {
                  const isSel = selectedItem?.kind === 'duct' && selectedItem.id === duct.id;
                  const w = duct.orientation === 'horizontal' ? duct.lengthMm : duct.widthMm;
                  const h = duct.orientation === 'horizontal' ? duct.widthMm : duct.lengthMm;
                  return (
                    <Group
                      key={duct.id}
                      x={RULER_MARGIN + toPx(duct.xMm)}
                      y={RULER_MARGIN + toPx(duct.yMm)}
                      draggable={tool === 'select'}
                      onClick={(e) => {
                        e.cancelBubble = true;
                        setSelectedItem({ kind: 'duct', id: duct.id });
                      }}
                      onDragEnd={(e) => {
                        const nx = snapToGridMm(toMm(e.target.x() - RULER_MARGIN), activePanel.gridMm);
                        const ny = snapToGridMm(toMm(e.target.y() - RULER_MARGIN), activePanel.gridMm);
                        e.target.position({ x: RULER_MARGIN + toPx(nx), y: RULER_MARGIN + toPx(ny) });
                        updatePanelDuct(activePanel.id, duct.id, { xMm: nx, yMm: ny });
                      }}
                    >
                      <Rect
                        width={toPx(w)}
                        height={toPx(h)}
                        fill={isLight ? '#e2e8f0' : '#111827'}
                        stroke={isSel ? '#22d3ee' : '#475569'}
                        strokeWidth={isSel ? 1.8 : 1}
                        dash={[4, 3]}
                      />
                      <Text
                        x={4}
                        y={4}
                        text={`DUCT ${duct.widthMm}mm (${duct.lengthMm}mm)`}
                        fontSize={8}
                        fontFamily="JetBrains Mono, monospace"
                        fill="#64748b"
                      />
                      {isSel && tool === 'select' && (
                        <Circle
                          x={duct.orientation === 'horizontal' ? toPx(w) : toPx(w / 2)}
                          y={duct.orientation === 'horizontal' ? toPx(h / 2) : toPx(h)}
                          radius={5}
                          fill="#22d3ee"
                          stroke="#0f172a"
                          strokeWidth={1.2}
                          draggable
                          onClick={(e) => {
                            e.cancelBubble = true;
                          }}
                          onDragEnd={(e) => {
                            e.cancelBubble = true;
                            const rawLen =
                              duct.orientation === 'horizontal'
                                ? toMm(e.target.x())
                                : toMm(e.target.y());
                            const nextLen = Math.max(40, snapToGridMm(rawLen, activePanel.gridMm));
                            e.target.position({
                              x: duct.orientation === 'horizontal' ? toPx(nextLen) : toPx(w / 2),
                              y: duct.orientation === 'horizontal' ? toPx(h / 2) : toPx(nextLen),
                            });
                            updatePanelDuct(activePanel.id, duct.id, { lengthMm: nextLen });
                          }}
                        />
                      )}
                    </Group>
                  );
                })}

                {/* DIN Rails */}
                {activePanel.rails.map((rail) => {
                  const isSel = selectedItem?.kind === 'rail' && selectedItem.id === rail.id;
                  const w = rail.orientation === 'horizontal' ? rail.lengthMm : 35;
                  const h = rail.orientation === 'horizontal' ? 35 : rail.lengthMm;
                  const xPx = RULER_MARGIN + toPx(rail.orientation === 'horizontal' ? rail.xMm : rail.xMm - 17.5);
                  const yPx = RULER_MARGIN + toPx(rail.orientation === 'horizontal' ? rail.yMm - 17.5 : rail.yMm);
                  return (
                    <Group
                      key={rail.id}
                      x={xPx}
                      y={yPx}
                      draggable={tool === 'select'}
                      onClick={(e) => {
                        e.cancelBubble = true;
                        setSelectedItem({ kind: 'rail', id: rail.id });
                      }}
                      onDragEnd={(e) => {
                        const rawXMm = toMm(e.target.x() - RULER_MARGIN);
                        const rawYMm = toMm(e.target.y() - RULER_MARGIN);
                        const nextX = snapToGridMm(
                          rail.orientation === 'horizontal' ? rawXMm : rawXMm + 17.5,
                          activePanel.gridMm
                        );
                        const nextY = snapToGridMm(
                          rail.orientation === 'horizontal' ? rawYMm + 17.5 : rawYMm,
                          activePanel.gridMm
                        );
                        e.target.position({
                          x: RULER_MARGIN + toPx(rail.orientation === 'horizontal' ? nextX : nextX - 17.5),
                          y: RULER_MARGIN + toPx(rail.orientation === 'horizontal' ? nextY - 17.5 : nextY),
                        });
                        updatePanelRail(activePanel.id, rail.id, { xMm: nextX, yMm: nextY });
                      }}
                    >
                      <Rect
                        width={toPx(w)}
                        height={toPx(h)}
                        fill={isLight ? '#cbd5e1' : '#334155'}
                        stroke={isSel ? '#22d3ee' : '#64748b'}
                        strokeWidth={isSel ? 2 : 1}
                      />
                      <Line
                        points={
                          rail.orientation === 'horizontal'
                            ? [0, toPx(h / 2), toPx(w), toPx(h / 2)]
                            : [toPx(w / 2), 0, toPx(w / 2), toPx(h)]
                        }
                        stroke="#94a3b8"
                        strokeWidth={1}
                        dash={[6, 4]}
                      />
                      {isSel && tool === 'select' && (
                        <Circle
                          x={rail.orientation === 'horizontal' ? toPx(w) : toPx(w / 2)}
                          y={rail.orientation === 'horizontal' ? toPx(h / 2) : toPx(h)}
                          radius={5}
                          fill="#22d3ee"
                          stroke="#0f172a"
                          strokeWidth={1.2}
                          draggable
                          onClick={(e) => {
                            e.cancelBubble = true;
                          }}
                          onDragEnd={(e) => {
                            e.cancelBubble = true;
                            const rawLen =
                              rail.orientation === 'horizontal'
                                ? toMm(e.target.x())
                                : toMm(e.target.y());
                            const nextLen = Math.max(40, snapToGridMm(rawLen, activePanel.gridMm));
                            e.target.position({
                              x: rail.orientation === 'horizontal' ? toPx(nextLen) : toPx(w / 2),
                              y: rail.orientation === 'horizontal' ? toPx(h / 2) : toPx(nextLen),
                            });
                            updatePanelRail(activePanel.id, rail.id, { lengthMm: nextLen });
                          }}
                        />
                      )}
                    </Group>
                  );
                })}

                {/* Cutouts (Rect & Circle Holes) */}
                {(activePanel.cutouts || []).map((cut) => {
                  const isSel = selectedItem?.kind === 'cutout' && selectedItem.id === cut.id;
                  const cxPx = RULER_MARGIN + toPx(cut.xMm);
                  const cyPx = RULER_MARGIN + toPx(cut.yMm);
                  const dia = cut.diameterMm || cut.widthMm;
                  const cwPx = toPx(cut.shape === 'circle' ? dia : cut.widthMm);
                  const chPx = toPx(cut.shape === 'circle' ? dia : cut.heightMm);
                  return (
                    <Group
                      key={cut.id}
                      x={cxPx}
                      y={cyPx}
                      draggable={tool === 'select'}
                      onClick={(e) => {
                        e.cancelBubble = true;
                        setSelectedItem({ kind: 'cutout', id: cut.id });
                      }}
                      onDragEnd={(e) => {
                        const nx = Math.max(0, snapToGridMm(toMm(e.target.x() - RULER_MARGIN), activePanel.gridMm));
                        const ny = Math.max(0, snapToGridMm(toMm(e.target.y() - RULER_MARGIN), activePanel.gridMm));
                        e.target.position({ x: RULER_MARGIN + toPx(nx), y: RULER_MARGIN + toPx(ny) });
                        updatePanelCutout(activePanel.id, cut.id, { xMm: nx, yMm: ny });
                      }}
                    >
                      {cut.shape === 'circle' ? (
                        <Circle
                          x={cwPx / 2}
                          y={cwPx / 2}
                          radius={Math.max(4, cwPx / 2)}
                          stroke={isSel ? '#22d3ee' : '#f43f5e'}
                          strokeWidth={isSel ? 2 : 1.4}
                          dash={[4, 2]}
                        />
                      ) : (
                        <Rect
                          width={cwPx}
                          height={chPx}
                          stroke={isSel ? '#22d3ee' : '#f43f5e'}
                          strokeWidth={isSel ? 2 : 1.4}
                          dash={[4, 2]}
                        />
                      )}
                      <Text
                        x={2}
                        y={-11}
                        text={cut.label}
                        fontSize={8}
                        fontFamily="JetBrains Mono, monospace"
                        fill={isSel ? '#22d3ee' : '#fda4af'}
                      />
                    </Group>
                  );
                })}

                {/* Placed Components */}
                {activePanel.placedComponents.map((comp: PlacedPanelComponent) => {
                  const isSel =
                    (selectedItem?.kind === 'comp' && selectedItem.id === comp.id) ||
                    multiCompIds.includes(comp.id);
                  const validation = validatePanelPlacement(comp, activePanel, project.partsDatabase);
                  const hasWarning = validation.warnings.length > 0;
                  const part = partMap.get(comp.partNumber);
                  const clr = part?.clearanceMm;

                  const xPx = RULER_MARGIN + toPx(comp.xMm);
                  const yPx = RULER_MARGIN + toPx(comp.yMm);
                  const wPx = Math.max(12, toPx(comp.widthMm));
                  const hPx = Math.max(14, toPx(comp.heightMm));

                  return (
                    <Group
                      key={comp.id}
                      x={xPx}
                      y={yPx}
                      draggable={tool === 'select'}
                      onClick={(e) => {
                        e.cancelBubble = true;
                        setSelectedItem({ kind: 'comp', id: comp.id });
                        if (e.evt.shiftKey) {
                          setMultiCompIds((prev) =>
                            prev.includes(comp.id) ? prev.filter((id) => id !== comp.id) : [...prev, comp.id]
                          );
                        } else {
                          setMultiCompIds([comp.id]);
                        }
                      }}
                      onDragEnd={(e) => {
                        const rawXMm = toMm(e.target.x() - RULER_MARGIN);
                        const rawYMm = toMm(e.target.y() - RULER_MARGIN);
                        const snapped = snapToDinRail(
                          rawXMm,
                          rawYMm,
                          comp.widthMm,
                          comp.heightMm,
                          activePanel.rails,
                          20,
                          part?.railClipOffsetMm
                        );
                        const baseX = snapped.snappedRailId
                          ? snapped.xMm
                          : snapToGridMm(snapped.xMm, activePanel.gridMm);
                        const finalY = snapped.snappedRailId
                          ? snapped.yMm
                          : snapToGridMm(snapped.yMm, activePanel.gridMm);
                        // 4mm flush neighbor edge snap
                        const finalX = snapToNeighborEdge(
                          baseX,
                          finalY,
                          comp.widthMm,
                          comp.heightMm,
                          comp.id,
                          activePanel.placedComponents,
                          4
                        );

                        e.target.position({
                          x: RULER_MARGIN + toPx(finalX),
                          y: RULER_MARGIN + toPx(finalY),
                        });
                        movePanelComponent(
                          activePanel.id,
                          comp.id,
                          finalX,
                          finalY,
                          snapped.snappedRailId
                        );
                      }}
                    >
                      {/* Clearance Envelope */}
                      {showClearances && clr && (
                        <Rect
                          x={-toPx(clr.left)}
                          y={-toPx(clr.top)}
                          width={wPx + toPx(clr.left + clr.right)}
                          height={hPx + toPx(clr.top + clr.bottom)}
                          stroke="#f59e0b"
                          strokeWidth={0.8}
                          dash={[3, 3]}
                          listening={false}
                        />
                      )}

                      <Rect
                        width={wPx}
                        height={hPx}
                        fill={isLight ? '#f1f5f9' : '#0f172a'}
                        stroke={
                          hasWarning ? '#ef4444' : isSel ? '#22d3ee' : isLight ? '#0369a1' : '#38bdf8'
                        }
                        strokeWidth={isSel || hasWarning ? 2 : 1.3}
                        cornerRadius={2}
                      />

                      <Text
                        x={3}
                        y={4}
                        width={Math.max(8, wPx - 6)}
                        text={comp.deviceTag}
                        fontSize={9}
                        fontStyle="bold"
                        fontFamily="JetBrains Mono, monospace"
                        fill={isLight ? '#b45309' : '#f59e0b'}
                        wrap="none"
                        ellipsis
                      />

                      <Text
                        x={3}
                        y={Math.max(14, hPx - 12)}
                        width={Math.max(8, wPx - 6)}
                        text={`${comp.widthMm}×${comp.heightMm}`}
                        fontSize={7}
                        fontFamily="JetBrains Mono, monospace"
                        fill={isLight ? '#475569' : '#38bdf8'}
                        wrap="none"
                        ellipsis
                      />

                      {/* Legend Balloon Badge */}
                      {showBalloons && comp.legendItemNo && (
                        <Group x={wPx - 2} y={-2}>
                          <Circle radius={8} fill="#2563eb" stroke="#ffffff" strokeWidth={1} />
                          <Text
                            x={-8}
                            y={-4.5}
                            width={16}
                            align="center"
                            text={String(comp.legendItemNo)}
                            fontSize={8}
                            fontStyle="bold"
                            fontFamily="JetBrains Mono, monospace"
                            fill="#ffffff"
                          />
                        </Group>
                      )}

                      {/* Corner Resize Handle */}
                      {isSel && tool === 'select' && (
                        <Rect
                          x={wPx - 4}
                          y={hPx - 4}
                          width={8}
                          height={8}
                          fill="#22d3ee"
                          stroke="#0f172a"
                          strokeWidth={1}
                          cornerRadius={1}
                          draggable
                          onClick={(e) => {
                            e.cancelBubble = true;
                          }}
                          onDragEnd={(e) => {
                            e.cancelBubble = true;
                            const nextW = Math.max(
                              10,
                              snapToGridMm(toMm(e.target.x() + 4), activePanel.gridMm)
                            );
                            const nextH = Math.max(
                              10,
                              snapToGridMm(toMm(e.target.y() + 4), activePanel.gridMm)
                            );
                            e.target.position({ x: toPx(nextW) - 4, y: toPx(nextH) - 4 });
                            updatePanelComponent(activePanel.id, comp.id, {
                              widthMm: nextW,
                              heightMm: nextH,
                            });
                          }}
                        />
                      )}
                    </Group>
                  );
                })}

                {/* Linear Dimensions */}
                {activePanel.dimensions.map((dim) => {
                  const isSel = selectedItem?.kind === 'dim' && selectedItem.id === dim.id;
                  const x1 = RULER_MARGIN + toPx(dim.x1Mm);
                  const y1 = RULER_MARGIN + toPx(dim.y1Mm);
                  const x2 = RULER_MARGIN + toPx(dim.x2Mm);
                  const y2 = RULER_MARGIN + toPx(dim.y2Mm);
                  const distMm = Math.round(
                    Math.hypot(dim.x2Mm - dim.x1Mm, dim.y2Mm - dim.y1Mm)
                  );
                  return (
                    <Group
                      key={dim.id}
                      onClick={(e) => {
                        e.cancelBubble = true;
                        setSelectedItem({ kind: 'dim', id: dim.id });
                      }}
                    >
                      <Line
                        points={[x1, y1, x2, y2]}
                        stroke={isSel ? '#22d3ee' : '#22c55e'}
                        strokeWidth={1.4}
                      />
                      <Circle x={x1} y={y1} radius={2.5} fill="#22c55e" />
                      <Circle x={x2} y={y2} radius={2.5} fill="#22c55e" />
                      <Text
                        x={(x1 + x2) / 2 - 18}
                        y={(y1 + y2) / 2 - 12}
                        text={dim.label || `${distMm} mm`}
                        fontSize={9}
                        fontStyle="bold"
                        fontFamily="JetBrains Mono, monospace"
                        fill="#22c55e"
                      />
                    </Group>
                  );
                })}
              </Layer>
            </Stage>
          </div>

          {/* Toggleable Item Legend Table */}
          {showLegendTable && (
            <div className="bg-cad-panel border border-cad-border rounded-lg overflow-hidden">
              <div className="px-3 py-2 border-b border-cad-border flex items-center justify-between text-xs font-semibold text-slate-200">
                <span>Item Legend Table ({legendRows.length} items)</span>
                <span className="font-mono text-[10px] text-slate-400">
                  {activePanel.mountingLocation} — {activePanel.name}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] font-mono">
                  <thead className="bg-cad-surface/60 text-slate-400 border-b border-cad-border">
                    <tr>
                      <th className="px-3 py-1.5">Item #</th>
                      <th className="px-3 py-1.5">Device Tag</th>
                      <th className="px-3 py-1.5">Part Number</th>
                      <th className="px-3 py-1.5">Description</th>
                      <th className="px-3 py-1.5">Size (mm)</th>
                      <th className="px-3 py-1.5">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cad-border/50">
                    {legendRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-3 text-center text-slate-500">
                          Drag components from the Live Panel BOM Window onto the plate.
                        </td>
                      </tr>
                    ) : (
                      legendRows.map((row) => (
                        <tr key={`${row.itemNo}-${row.deviceTag}`} className="hover:bg-cad-hover/40">
                          <td className="px-3 py-1.5 font-bold text-blue-400">{row.itemNo}</td>
                          <td className="px-3 py-1.5 font-semibold text-amber-400">{row.deviceTag}</td>
                          <td className="px-3 py-1.5 text-slate-300">{row.partNumber}</td>
                          <td className="px-3 py-1.5 text-slate-400 font-sans">{row.description}</td>
                          <td className="px-3 py-1.5 text-cyan-400">{row.sizeMm}</td>
                          <td className="px-3 py-1.5 text-slate-300">{row.qty}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tier-2: Panel EMC / Clearance Rules & Duct Fill % */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="bg-cad-panel border border-cad-border rounded-lg p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-200">
                <span>Panel Layout &amp; EMC Checks</span>
                <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${panelIssues.length === 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                  {panelIssues.length === 0 ? 'OK' : `${panelIssues.length} issue(s)`}
                </span>
              </div>
              {panelIssues.length === 0 ? (
                <div className="text-[11px] text-slate-400">
                  No boundary, overlap, keep-out, or EMC spacing issues detected.
                </div>
              ) : (
                <ul className="space-y-1 max-h-28 overflow-y-auto text-[11px]">
                  {panelIssues.map((iss) => (
                    <li key={iss.id} className={iss.severity === 'error' ? 'text-red-400' : 'text-amber-300'}>
                      • [{iss.code}] {iss.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-cad-panel border border-cad-border rounded-lg p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-200">
                <span>2D Duct Fill &amp; Wire Length Estimate</span>
                <span className="font-mono text-[10px] text-cyan-400">
                  Total: {((ductFillReport?.totalWireLengthMm || 0) / 1000).toFixed(2)} m
                </span>
              </div>
              {!ductFillReport || ductFillReport.ducts.length === 0 ? (
                <div className="text-[11px] text-slate-400">No wire ducts on this panel.</div>
              ) : (
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {ductFillReport.ducts.map((d) => (
                    <div key={d.ductId} className="space-y-0.5 text-[11px]">
                      <div className="flex justify-between font-mono text-slate-300">
                        <span>{d.label}</span>
                        <span className={d.fillPercent > 70 ? 'text-red-400' : 'text-emerald-400'}>
                          {d.fillPercent}% ({d.wireCount} wires)
                        </span>
                      </div>
                      <div className="h-1.5 bg-cad-bg rounded overflow-hidden">
                        <div
                          className={`h-full ${d.fillPercent > 70 ? 'bg-red-500' : 'bg-cyan-500'}`}
                          style={{ width: `${Math.min(100, d.fillPercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Split Panel: Selected Item Inspector + Live 2D Panel BOM Window */}
        <aside className="w-80 bg-cad-panel border-l border-cad-border flex flex-col shrink-0">
          {(() => {
            const selRail =
              selectedItem?.kind === 'rail'
                ? activePanel.rails.find((r) => r.id === selectedItem.id)
                : undefined;
            const selDuct =
              selectedItem?.kind === 'duct'
                ? activePanel.ducts.find((d) => d.id === selectedItem.id)
                : undefined;
            const selComp =
              selectedItem?.kind === 'comp'
                ? activePanel.placedComponents.find((c) => c.id === selectedItem.id)
                : undefined;
            const selCutout =
              selectedItem?.kind === 'cutout'
                ? (activePanel.cutouts || []).find((c) => c.id === selectedItem.id)
                : undefined;

            if (selCutout) {
              return (
                <div className="p-3 border-b border-cad-border bg-cad-surface/50 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-rose-400">Cutout Properties</span>
                    <button
                      onClick={handleDeleteSelected}
                      className="px-2 py-0.5 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 text-[10px]"
                    >
                      Delete
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-0.5 col-span-2">
                      <span className="text-[10px] text-slate-400">Label</span>
                      <input
                        value={selCutout.label}
                        onChange={(e) =>
                          updatePanelCutout(activePanel.id, selCutout.id, { label: e.target.value })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">X (mm)</span>
                      <input
                        type="number"
                        value={selCutout.xMm}
                        onChange={(e) =>
                          updatePanelCutout(activePanel.id, selCutout.id, { xMm: Number(e.target.value) })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Y (mm)</span>
                      <input
                        type="number"
                        value={selCutout.yMm}
                        onChange={(e) =>
                          updatePanelCutout(activePanel.id, selCutout.id, { yMm: Number(e.target.value) })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    {selCutout.shape === 'circle' ? (
                      <label className="space-y-0.5 col-span-2">
                        <span className="text-[10px] text-slate-400">Diameter (mm)</span>
                        <input
                          type="number"
                          min={5}
                          value={selCutout.diameterMm || selCutout.widthMm}
                          onChange={(e) => {
                            const d = Math.max(5, Number(e.target.value) || 22.5);
                            updatePanelCutout(activePanel.id, selCutout.id, {
                              diameterMm: d,
                              widthMm: d,
                              heightMm: d,
                            });
                          }}
                          className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                        />
                      </label>
                    ) : (
                      <>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-slate-400">Width (mm)</span>
                          <input
                            type="number"
                            min={5}
                            value={selCutout.widthMm}
                            onChange={(e) =>
                              updatePanelCutout(activePanel.id, selCutout.id, {
                                widthMm: Math.max(5, Number(e.target.value) || 10),
                              })
                            }
                            className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-slate-400">Height (mm)</span>
                          <input
                            type="number"
                            min={5}
                            value={selCutout.heightMm}
                            onChange={(e) =>
                              updatePanelCutout(activePanel.id, selCutout.id, {
                                heightMm: Math.max(5, Number(e.target.value) || 10),
                              })
                            }
                            className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>
              );
            }

            if (selRail) {
              return (
                <div className="p-3 border-b border-cad-border bg-cad-surface/50 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-cyan-400">DIN Rail Properties</span>
                    <button
                      onClick={handleDeleteSelected}
                      className="px-2 py-0.5 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 text-[10px]"
                    >
                      Delete
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Rail Type</span>
                      <select
                        value={selRail.railType}
                        onChange={(e) =>
                          updatePanelRail(activePanel.id, selRail.id, {
                            railType: e.target.value as typeof selRail.railType,
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      >
                        <option value="TS35x7.5">TS35x7.5</option>
                        <option value="TS35x15">TS35x15</option>
                        <option value="TS15">TS15</option>
                        <option value="G-Rail">G-Rail</option>
                      </select>
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Orientation</span>
                      <select
                        value={selRail.orientation}
                        onChange={(e) =>
                          updatePanelRail(activePanel.id, selRail.id, {
                            orientation: e.target.value as 'horizontal' | 'vertical',
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      >
                        <option value="horizontal">Horizontal</option>
                        <option value="vertical">Vertical</option>
                      </select>
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">X (mm)</span>
                      <input
                        type="number"
                        value={selRail.xMm}
                        onChange={(e) =>
                          updatePanelRail(activePanel.id, selRail.id, { xMm: Number(e.target.value) })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Y (mm)</span>
                      <input
                        type="number"
                        value={selRail.yMm}
                        onChange={(e) =>
                          updatePanelRail(activePanel.id, selRail.id, { yMm: Number(e.target.value) })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5 col-span-2">
                      <span className="text-[10px] text-slate-400">Length (mm)</span>
                      <input
                        type="number"
                        min={40}
                        step={10}
                        value={selRail.lengthMm}
                        onChange={(e) =>
                          updatePanelRail(activePanel.id, selRail.id, {
                            lengthMm: Math.max(40, Number(e.target.value) || 40),
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                  </div>
                </div>
              );
            }

            if (selDuct) {
              return (
                <div className="p-3 border-b border-cad-border bg-cad-surface/50 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-cyan-400">Wire Duct Properties</span>
                    <button
                      onClick={handleDeleteSelected}
                      className="px-2 py-0.5 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 text-[10px]"
                    >
                      Delete
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Duct Width (mm)</span>
                      <input
                        type="number"
                        min={15}
                        step={5}
                        value={selDuct.widthMm}
                        onChange={(e) =>
                          updatePanelDuct(activePanel.id, selDuct.id, {
                            widthMm: Math.max(15, Number(e.target.value) || 25),
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Orientation</span>
                      <select
                        value={selDuct.orientation}
                        onChange={(e) =>
                          updatePanelDuct(activePanel.id, selDuct.id, {
                            orientation: e.target.value as 'horizontal' | 'vertical',
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      >
                        <option value="horizontal">Horizontal</option>
                        <option value="vertical">Vertical</option>
                      </select>
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">X (mm)</span>
                      <input
                        type="number"
                        value={selDuct.xMm}
                        onChange={(e) =>
                          updatePanelDuct(activePanel.id, selDuct.id, { xMm: Number(e.target.value) })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Y (mm)</span>
                      <input
                        type="number"
                        value={selDuct.yMm}
                        onChange={(e) =>
                          updatePanelDuct(activePanel.id, selDuct.id, { yMm: Number(e.target.value) })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5 col-span-2">
                      <span className="text-[10px] text-slate-400">Length (mm)</span>
                      <input
                        type="number"
                        min={40}
                        step={10}
                        value={selDuct.lengthMm}
                        onChange={(e) =>
                          updatePanelDuct(activePanel.id, selDuct.id, {
                            lengthMm: Math.max(40, Number(e.target.value) || 40),
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                  </div>
                </div>
              );
            }

            if (selComp) {
              return (
                <div className="p-3 border-b border-cad-border bg-cad-surface/50 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-400 font-mono">{selComp.deviceTag}</span>
                    <button
                      onClick={handleDeleteSelected}
                      className="px-2 py-0.5 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 text-[10px]"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Width (mm)</span>
                      <input
                        type="number"
                        min={10}
                        value={selComp.widthMm}
                        onChange={(e) =>
                          updatePanelComponent(activePanel.id, selComp.id, {
                            widthMm: Math.max(10, Number(e.target.value) || 10),
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Height (mm)</span>
                      <input
                        type="number"
                        min={10}
                        value={selComp.heightMm}
                        onChange={(e) =>
                          updatePanelComponent(activePanel.id, selComp.id, {
                            heightMm: Math.max(10, Number(e.target.value) || 10),
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">X (mm)</span>
                      <input
                        type="number"
                        value={selComp.xMm}
                        onChange={(e) =>
                          updatePanelComponent(activePanel.id, selComp.id, {
                            xMm: Number(e.target.value),
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-slate-400">Y (mm)</span>
                      <input
                        type="number"
                        value={selComp.yMm}
                        onChange={(e) =>
                          updatePanelComponent(activePanel.id, selComp.id, {
                            yMm: Number(e.target.value),
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5 col-span-2">
                      <span className="text-[10px] text-slate-400">Rotation</span>
                      <select
                        value={selComp.rotation}
                        onChange={(e) =>
                          updatePanelComponent(activePanel.id, selComp.id, {
                            rotation: Number(e.target.value) as 0 | 90 | 180 | 270,
                          })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-200 font-mono"
                      >
                        <option value={0}>0°</option>
                        <option value={90}>90°</option>
                        <option value={180}>180°</option>
                        <option value={270}>270°</option>
                      </select>
                    </label>
                  </div>
                </div>
              );
            }

            return null;
          })()}

          <div className="px-3 py-2 border-b border-cad-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">Live Panel BOM</span>
              <span className="text-[10px] font-mono text-slate-400">
                {bomItems.filter((i) => i.status === 'placed').length}/{bomItems.length} placed
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                value={bomSearch}
                onChange={(e) => setBomSearch(e.target.value)}
                placeholder="Search DT, part #, desc..."
                className="w-full bg-cad-bg border border-cad-border rounded pl-7 pr-2 py-1 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex gap-1 text-[10px]">
              {(['all', 'unplaced', 'placed', 'orphaned'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setBomFilter(f)}
                  className={`flex-1 py-1 rounded capitalize border ${
                    bomFilter === f
                      ? 'bg-blue-600/20 border-blue-500/40 text-blue-300 font-semibold'
                      : 'bg-cad-surface/40 border-cad-border text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredBom.length === 0 ? (
              <div className="p-4 text-center text-[11px] text-slate-500">
                No matching BOM items.
              </div>
            ) : (
              filteredBom.map((item) => {
                const key = getBomKey(item);
                const checked = selectedBomKeys.has(key);
                return (
                  <div
                    key={key}
                    draggable
                    onDragStart={(e) => {
                      const payload =
                        checked && selectedBomKeys.size > 1
                          ? bomItems.filter((i) => selectedBomKeys.has(getBomKey(i)))
                          : item;
                      e.dataTransfer.setData('application/leowire-panel-bom', JSON.stringify(payload));
                    }}
                    onClick={() => {
                      if (item.status === 'placed' && item.placedPanelId) {
                        setActivePanel(item.placedPanelId);
                        const targetPanel = panels.find((p) => p.id === item.placedPanelId);
                        const comp = targetPanel?.placedComponents.find(
                          (c) => c.deviceTag.toUpperCase() === item.deviceTag.toUpperCase()
                        );
                        if (comp) setSelectedItem({ kind: 'comp', id: comp.id });
                      }
                    }}
                    className="p-2 rounded border border-cad-border/70 bg-cad-surface/40 hover:bg-cad-hover/60 cursor-grab text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBomCheck(item)}
                          onClick={(e) => e.stopPropagation()}
                          className="accent-blue-500"
                        />
                        {item.status === 'placed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : item.status === 'orphaned' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        ) : (
                          <CircleIcon className="w-3 h-3 text-slate-500 shrink-0" />
                        )}
                        <span className="font-mono font-bold text-amber-400 truncate">
                          {item.deviceTag}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="font-mono text-[10px] text-cyan-400">
                          {item.dimensionsMm.w}×{item.dimensionsMm.h}
                        </span>
                        {item.schematicPageId && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setWorkspace('Schematic');
                              jumpToElement(
                                item.schematicPageId!,
                                item.schematicX,
                                item.schematicY
                              );
                            }}
                            title="Jump to Schematic"
                            className="p-0.5 rounded hover:bg-cad-surface text-slate-400 hover:text-white"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="pl-5 text-[10px] text-slate-300 truncate font-mono">
                      {item.partNumber}
                    </div>
                    <div className="pl-5 text-[10px] text-slate-400 truncate">
                      {item.description}
                    </div>
                    {item.status === 'placed' && item.placedPanelName && (
                      <div className="pl-5 text-[10px] text-emerald-400 font-mono truncate">
                        Placed: {item.placedPanelName}
                        {item.legendItemNo ? ` (#${item.legendItemNo})` : ''}
                      </div>
                    )}
                    {item.status === 'orphaned' && (
                      <div className="pl-5 text-[10px] text-amber-400 font-mono">
                        Orphaned (removed from schematic)
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      <PanelModal
        open={panelModalOpen}
        editingPanel={editingPanel}
        onClose={() => setPanelModalOpen(false)}
      />
    </div>
  );
};
