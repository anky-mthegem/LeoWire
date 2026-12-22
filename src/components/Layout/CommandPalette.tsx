import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Command, Search } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import {
  exportBOMToXLSX,
  exportPageToDXF,
  exportPageToSVG,
  exportProjectToPDF,
  exportWireListToCSV,
} from '../../utils/exporters';

interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  action: () => void;
}

export const CommandPalette: React.FC = () => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    project,
    activePageId,
    commandPaletteOpen,
    setCommandPaletteOpen,
    setWorkspace,
    setActiveTool,
    autoNumberWires,
    toggleGrid,
    toggleSnap,
    addPage,
    setBottomTab,
    jumpToElement,
  } = useProjectStore();

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const activePage = project
    ? project.pages.find((p) => p.id === activePageId) || project.pages[0]
    : undefined;

  const commands: CommandItem[] = useMemo(() => {
    if (!project) return [];
    const list: CommandItem[] = [
      { id: 'ws-sch', label: 'Workspace: Schematic Editor', category: 'Workspace', action: () => setWorkspace('Schematic') },
      { id: 'ws-pan', label: 'Workspace: 2D Panel Layout & Climate', category: 'Workspace', action: () => setWorkspace('Panel2D') },
      { id: 'ws-rep', label: 'Workspace: Graphical Terminal & Reports', category: 'Workspace', action: () => setWorkspace('Reports') },
      { id: 'ws-rev', label: 'Workspace: Review & Page Locks', category: 'Workspace', action: () => setWorkspace('Review') },
      { id: 'tool-sel', label: 'Tool: Select / Move', category: 'Tools', shortcut: 'V', action: () => setActiveTool('select') },
      { id: 'tool-wire', label: 'Tool: Draw Orthogonal Wire', category: 'Tools', shortcut: 'W', action: () => setActiveTool('wire') },
      { id: 'tool-xref', label: 'Tool: Insert Cross-Reference Point', category: 'Tools', action: () => setActiveTool('interruption') },
      { id: 'eng-num', label: 'Engineering: Auto-Number Wires', category: 'Engineering', action: () => autoNumberWires() },
      { id: 'eng-erc', label: 'Engineering: Open ERC Diagnostics', category: 'Engineering', action: () => setBottomTab('erc') },
      { id: 'view-grid', label: 'View: Toggle Grid', category: 'View', action: () => toggleGrid() },
      { id: 'view-snap', label: 'View: Toggle Snap', category: 'View', action: () => toggleSnap() },
      { id: 'page-add', label: 'Page: Add New Schematic Sheet', category: 'Project', action: () => addPage('=A1', '+CAB1') },
      { id: 'exp-pdf', label: 'Export: Multi-Page PDF', category: 'Export', action: () => exportProjectToPDF(project) },
      { id: 'exp-bom', label: 'Export: Bill of Materials (.xlsx)', category: 'Export', action: () => exportBOMToXLSX(project) },
      { id: 'exp-wire', label: 'Export: Wire List (.csv)', category: 'Export', action: () => exportWireListToCSV(project) },
      {
        id: 'help-sop',
        label: 'Help: User Manual (SOP)',
        category: 'Help',
        shortcut: 'F1',
        action: () => {
          if (window.leowireAPI?.openSOP) {
            void window.leowireAPI.openSOP();
          } else {
            window.open('./docs/sop/index.html', '_blank');
          }
        },
      },
    ];
    if (activePage) {
      list.push(
        { id: 'exp-svg', label: 'Export: Current Page SVG', category: 'Export', action: () => exportPageToSVG(project, activePage) },
        { id: 'exp-dxf', label: 'Export: Current Page AutoCAD DXF', category: 'Export', action: () => exportPageToDXF(project, activePage) }
      );
    }
    for (const p of project.pages) {
      for (const s of p.symbols) {
        list.push({
          id: `jump-${s.id}`,
          label: `Jump to ${s.deviceTag} (${s.functionText}) — ${p.higherLevelFunction}${p.mountingLocation}/${p.pageNumber}`,
          category: 'Devices',
          action: () => {
            setWorkspace('Schematic');
            jumpToElement(p.id, s.x, s.y, s.id);
          },
        });
      }
    }
    return list;
  }, [project, activePage, setWorkspace, setActiveTool, autoNumberWires, setBottomTab, toggleGrid, toggleSnap, addPage, jumpToElement]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 14);
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    ).slice(0, 18);
  }, [commands, query]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-20"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-cad-panel border border-cad-border rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-cad-border">
          <Command className="w-4 h-4 text-blue-400" />
          <Search className="w-4 h-4 text-slate-500" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommandPaletteOpen(false);
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].action();
                setCommandPaletteOpen(false);
              }
            }}
            placeholder="Type a command, workspace, export, or device tag (-K1)..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <span className="text-[10px] font-mono text-slate-500">ESC</span>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-cad-border/40">
          {filtered.map((cmd) => (
            <button
              key={cmd.id}
              onClick={() => {
                cmd.action();
                setCommandPaletteOpen(false);
              }}
              className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-cad-hover text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cad-surface text-cyan-400 shrink-0">
                  {cmd.category}
                </span>
                <span className="text-slate-200 truncate">{cmd.label}</span>
              </div>
              {cmd.shortcut && (
                <span className="font-mono text-[10px] text-slate-400 px-1.5 py-0.5 rounded border border-cad-border">
                  {cmd.shortcut}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
