import React from 'react';
import {
  FileCode2,
  Layers,
  Lock,
  MessageSquare,
  Plus,
  Table2,
  X,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { WorkspaceMode } from '../../types/schema';

const WORKSPACE_TABS: { mode: WorkspaceMode; label: string; icon: React.ReactNode }[] = [
  { mode: 'Panel2D', label: 'Panel 2D', icon: <Layers className="w-3.5 h-3.5" /> },
  { mode: 'Reports', label: 'Reports', icon: <Table2 className="w-3.5 h-3.5" /> },
  { mode: 'Review', label: 'Review', icon: <MessageSquare className="w-3.5 h-3.5" /> },
];

export const PageTabsBar: React.FC = () => {
  const {
    project,
    activePageId,
    closedTabIds,
    workspace,
    setActivePage,
    closePageTab,
    setWorkspace,
    addPage,
  } = useProjectStore();

  if (!project) return null;

  const openPages = project.pages.filter((p) => !closedTabIds.includes(p.id));
  const visiblePages = openPages.length > 0 ? openPages : project.pages.slice(0, 1);

  return (
    <div className="h-8 bg-cad-panel border-b border-cad-border px-2 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-1 overflow-x-auto min-w-0 py-1">
        {visiblePages.map((page) => {
          const isActive = workspace === 'Schematic' && page.id === activePageId;
          return (
            <div
              key={page.id}
              onClick={() => {
                setActivePage(page.id);
                setWorkspace('Schematic');
              }}
              onAuxClick={(e) => {
                if (e.button === 1 && visiblePages.length > 1) {
                  e.preventDefault();
                  closePageTab(page.id);
                }
              }}
              title={`${page.higherLevelFunction}${page.mountingLocation}/${page.pageNumber} — ${page.title}`}
              className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-t text-[11px] font-mono border-b-2 transition-colors shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-cad-surface border-blue-500 text-slate-100 font-semibold'
                  : 'border-transparent text-slate-400 hover:bg-cad-hover hover:text-slate-200'
              }`}
            >
              {page.locked ? (
                <Lock className="w-3 h-3 text-red-400 shrink-0" />
              ) : (
                <FileCode2
                  className={`w-3 h-3 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-500'}`}
                />
              )}
              <span className="truncate max-w-[180px]">
                {page.higherLevelFunction}
                {page.mountingLocation}/{page.pageNumber} — {page.title}
              </span>
              {visiblePages.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closePageTab(page.id);
                  }}
                  title="Close Tab"
                  className="ml-0.5 p-0.5 rounded opacity-60 group-hover:opacity-100 hover:bg-cad-bg text-slate-400 hover:text-red-400"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        <button
          onClick={() => {
            addPage('=A1', '+CAB1');
            setWorkspace('Schematic');
          }}
          title="Add Schematic Page"
          className="p-1 rounded hover:bg-cad-hover text-slate-400 hover:text-slate-200 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1 shrink-0 border-l border-cad-border pl-2">
        {WORKSPACE_TABS.map((wt) => {
          const isActive = workspace === wt.mode;
          return (
            <button
              key={wt.mode}
              onClick={() => setWorkspace(wt.mode)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                isActive
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40'
                  : 'text-slate-400 hover:bg-cad-hover hover:text-slate-200 border border-transparent'
              }`}
            >
              {wt.icon}
              <span>{wt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
