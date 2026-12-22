import React from 'react';
import {
  FileCode2,
  Layers,
  Lock,
  MessageSquare,
  Plus,
  Table2,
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
    workspace,
    setActivePage,
    setWorkspace,
    addPage,
  } = useProjectStore();

  if (!project) return null;

  return (
    <div className="h-8 bg-cad-panel border-b border-cad-border px-2 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-1 overflow-x-auto min-w-0 py-1">
        {project.pages.map((page) => {
          const isActive = workspace === 'Schematic' && page.id === activePageId;
          return (
            <button
              key={page.id}
              onClick={() => {
                setActivePage(page.id);
                setWorkspace('Schematic');
              }}
              title={`${page.higherLevelFunction}${page.mountingLocation}/${page.pageNumber} — ${page.title}`}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-t text-[11px] font-mono border-b-2 transition-colors shrink-0 ${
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
            </button>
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
