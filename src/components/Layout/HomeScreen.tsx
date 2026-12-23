import React from 'react';
import { Clock, Cpu, FilePlus, FolderOpen, Layers } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';

export const HomeScreen: React.FC = () => {
  const {
    project,
    recentProjects,
    setCreateProjectModalOpen,
    loadProject,
    openSampleProject,
  } = useProjectStore();

  if (project !== null) return null;

  const handleOpenProject = async () => {
    if (window.leowireAPI) {
      const res = await window.leowireAPI.openProject();
      if (res) {
        try {
          const parsed = JSON.parse(res.content);
          loadProject(parsed, res.filePath);
        } catch {
          alert('Invalid .leowire project file.');
        }
      }
    } else {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.leowire,.json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          loadProject(JSON.parse(text), file.name);
        } catch {
          alert('Invalid .leowire project file.');
        }
      };
      input.click();
    }
  };

  return (
    <div className="flex-1 min-h-0 bg-cad-bg overflow-y-auto flex justify-center items-start p-6 sm:p-8">
      <div className="w-full max-w-4xl space-y-6 my-auto">
        {/* Header */}
        <div className="flex items-center gap-4 border-b border-cad-border pb-6">
          <img
            src="./logo.png"
            alt="LeoWire Logo"
            className="w-16 h-16 rounded-xl object-contain bg-cad-panel p-1.5 border border-cad-border shadow"
          />
          <div>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
              LeoWire — Electrical CAD &amp; Schematic Engineering
            </h1>
            <p className="text-sm text-cyan-400 font-medium mt-0.5">
              Collaboration by Aman and Mangesh
            </p>
            <p className="text-xs text-slate-400 mt-1">
              IEC 81346 / NFPA 79 schematic capture, 2D panel layout, BOM &amp; DXF/PDF engineering suite
            </p>
          </div>
        </div>

        {/* Primary Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => setCreateProjectModalOpen(true)}
            className="group p-5 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/40 text-left transition space-y-3"
          >
            <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow">
              <FilePlus className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm text-slate-100 group-hover:text-blue-300">
                Create New Project
              </div>
              <div className="text-xs text-slate-400 mt-1">
                2-stage EPLAN-style wizard with templates, IEC 81346 structure, and title-block properties.
              </div>
            </div>
          </button>

          <button
            onClick={handleOpenProject}
            className="group p-5 rounded-xl bg-cad-panel hover:bg-cad-hover border border-cad-border text-left transition space-y-3"
          >
            <div className="w-10 h-10 rounded-lg bg-cad-surface border border-cad-border text-amber-400 flex items-center justify-center">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm text-slate-100 group-hover:text-amber-300">
                Open Project (.leowire)
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Browse and load an existing LeoWire schematic &amp; panel project file from disk.
              </div>
            </div>
          </button>

          <button
            onClick={openSampleProject}
            className="group p-5 rounded-xl bg-cad-panel hover:bg-cad-hover border border-cad-border text-left transition space-y-3"
          >
            <div className="w-10 h-10 rounded-lg bg-cad-surface border border-cad-border text-emerald-400 flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm text-slate-100 group-hover:text-emerald-300">
                Open Sample Project
              </div>
              <div className="text-xs text-slate-400 mt-1">
                3-Phase DOL Starter with Siemens S7-1200 PLC, contactor interlocking, and 2D panel layout.
              </div>
            </div>
          </button>
        </div>

        {/* Recent Projects */}
        <div className="bg-cad-panel border border-cad-border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Clock className="w-3.5 h-3.5" />
              <span>Recent Projects</span>
            </div>
            <span className="text-[11px] text-slate-500">
              {recentProjects.length} {recentProjects.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {recentProjects.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 flex flex-col items-center gap-1.5">
              <Layers className="w-5 h-5 text-slate-600" />
              <span>No recent projects yet. Create a new project or open the sample project above.</span>
            </div>
          ) : (
            <div className="divide-y divide-cad-border">
              {recentProjects.map((rp) => (
                <button
                  key={`${rp.id}-${rp.path || ''}`}
                  onClick={handleOpenProject}
                  className="w-full py-2.5 px-2 flex items-center justify-between hover:bg-cad-hover rounded text-left transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">{rp.name}</div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      {rp.path || 'Unsaved / Browser workspace'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 ml-4">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cad-surface border border-cad-border text-cyan-400">
                      {rp.standard}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {new Date(rp.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
