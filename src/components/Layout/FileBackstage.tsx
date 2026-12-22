import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileCode2,
  FilePlus,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Info,
  PackagePlus,
  Save,
  Settings2,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import {
  exportBOMToXLSX,
  exportPageToDXF,
  exportPageToSVG,
  exportProjectToPDF,
  exportWireListToCSV,
} from '../../utils/exporters';
import { parseLeopage } from '../../core/exporters/leopage';
import { safeParseJson, type Project, type SchematicPage, type StandardType } from '../../types/schema';

type BackstageSection = 'info' | 'import' | 'export' | 'about';

export const FileBackstage: React.FC = () => {
  const {
    project,
    currentFilePath,
    activePageId,
    fileBackstageOpen,
    setFileBackstageOpen,
    setCreateProjectModalOpen,
    setProjectPropertiesModalOpen,
    closeProject,
    loadProject,
    setCurrentFilePath,
    markSaved,
    updateProjectMeta,
    importLeopart,
    importEplanMacro,
  } = useProjectStore();

  const [section, setSection] = useState<BackstageSection>('info');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!fileBackstageOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setFileBackstageOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fileBackstageOpen, setFileBackstageOpen]);

  if (!fileBackstageOpen) return null;

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const activePage = project
    ? project.pages.find((p) => p.id === activePageId) || project.pages[0]
    : undefined;

  const handleNew = () => {
    setFileBackstageOpen(false);
    setCreateProjectModalOpen(true);
  };

  const handleOpen = async () => {
    const MAX_BYTES = 25 * 1024 * 1024;
    if (window.leowireAPI) {
      const res = await window.leowireAPI.openProject();
      if (res) {
        try {
          const parsed = safeParseJson<Project>(res.content, MAX_BYTES);
          loadProject(parsed, res.filePath);
          setFileBackstageOpen(false);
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
          setFileBackstageOpen(false);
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
        setFileBackstageOpen(false);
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
        setFileBackstageOpen(false);
      } catch (err) {
        alert((err as Error).message || 'Invalid .leopage file.');
      }
    };
    input.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex bg-cad-bg text-xs">
      {/* Left Office-style Blue/Slate Sidebar */}
      <aside className="w-60 bg-blue-700 text-white flex flex-col shrink-0 select-none">
        <div className="p-4 flex items-center gap-3 border-b border-blue-600">
          <button
            onClick={() => setFileBackstageOpen(false)}
            className="w-8 h-8 rounded-full border border-white/40 hover:bg-white/15 flex items-center justify-center transition"
            title="Back (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="font-mono font-bold text-sm">LeoWire</div>
            <div className="text-[10px] text-blue-100">File Backstage</div>
          </div>
        </div>

        <nav className="flex-1 py-2 space-y-0.5">
          <button
            onClick={handleNew}
            className="w-full px-5 py-2.5 flex items-center gap-3 hover:bg-blue-600 text-left transition"
          >
            <FilePlus className="w-4 h-4" />
            <span>New Project</span>
          </button>
          <button
            onClick={handleOpen}
            className="w-full px-5 py-2.5 flex items-center gap-3 hover:bg-blue-600 text-left transition"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Open .leowire</span>
          </button>
          <button
            onClick={handleSave}
            disabled={!project}
            className="w-full px-5 py-2.5 flex items-center gap-3 hover:bg-blue-600 text-left transition disabled:opacity-40"
          >
            <Save className="w-4 h-4" />
            <span>Save Project</span>
          </button>

          {project && (
            <button
              onClick={() => {
                closeProject();
                setFileBackstageOpen(false);
              }}
              className="w-full px-5 py-2.5 flex items-center gap-3 hover:bg-blue-600 text-left transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Close Project</span>
            </button>
          )}

          <div className="my-2 border-t border-blue-600" />

          <button
            onClick={() => setSection('info')}
            className={`w-full px-5 py-2.5 flex items-center gap-3 text-left transition ${
              section === 'info' ? 'bg-blue-800 font-semibold' : 'hover:bg-blue-600'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            <span>Project Info</span>
          </button>
          <button
            onClick={() => setSection('import')}
            className={`w-full px-5 py-2.5 flex items-center gap-3 text-left transition ${
              section === 'import' ? 'bg-blue-800 font-semibold' : 'hover:bg-blue-600'
            }`}
          >
            <PackagePlus className="w-4 h-4" />
            <span>Import</span>
          </button>
          <button
            onClick={() => setSection('export')}
            className={`w-full px-5 py-2.5 flex items-center gap-3 text-left transition ${
              section === 'export' ? 'bg-blue-800 font-semibold' : 'hover:bg-blue-600'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
          <button
            onClick={() => setSection('about')}
            className={`w-full px-5 py-2.5 flex items-center gap-3 text-left transition ${
              section === 'about' ? 'bg-blue-800 font-semibold' : 'hover:bg-blue-600'
            }`}
          >
            <Info className="w-4 h-4" />
            <span>About</span>
          </button>
        </nav>

        <div className="p-4 border-t border-blue-600 text-[10px] text-blue-100">
          Press <kbd className="px-1 py-0.5 rounded bg-blue-800">Esc</kbd> to return to editor
        </div>
      </aside>

      {/* Right Detail Pane */}
      <main className="flex-1 bg-cad-panel p-8 overflow-y-auto">
        <div className="max-w-2xl space-y-6">
          {statusMsg && (
            <div className="px-3 py-2 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 font-medium">
              {statusMsg}
            </div>
          )}

          {section === 'info' && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-100">Project Information</h2>
                  <p className="text-slate-400 mt-0.5">
                    Configure title-block metadata and engineering standard for this project.
                  </p>
                </div>
                {project && (
                  <button
                    onClick={() => {
                      setFileBackstageOpen(false);
                      setProjectPropertiesModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium shrink-0"
                  >
                    Project Properties...
                  </button>
                )}
              </div>

              {!project ? (
                <div className="bg-cad-surface p-4 rounded-lg border border-cad-border text-slate-400">
                  No project is currently open. Create a new project or open an existing `.leowire` file.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4 bg-cad-surface p-4 rounded-lg border border-cad-border">
                    <label className="block space-y-1 col-span-2">
                      <span className="text-slate-400">Project Name</span>
                      <input
                        value={project.name}
                        onChange={(e) => updateProjectMeta({ name: e.target.value })}
                        className="w-full bg-cad-bg border border-cad-border rounded px-3 py-2 text-slate-100"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-slate-400">Client</span>
                      <input
                        value={project.client}
                        onChange={(e) => updateProjectMeta({ client: e.target.value })}
                        className="w-full bg-cad-bg border border-cad-border rounded px-3 py-2 text-slate-100"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-slate-400">Author / Engineer</span>
                      <input
                        value={project.author}
                        onChange={(e) => updateProjectMeta({ author: e.target.value })}
                        className="w-full bg-cad-bg border border-cad-border rounded px-3 py-2 text-slate-100"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-slate-400">Revision</span>
                      <input
                        value={project.revision}
                        onChange={(e) => updateProjectMeta({ revision: e.target.value })}
                        className="w-full bg-cad-bg border border-cad-border rounded px-3 py-2 font-mono text-slate-100"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-slate-400">Standard</span>
                      <select
                        value={project.standard}
                        onChange={(e) =>
                          updateProjectMeta({ standard: e.target.value as StandardType })
                        }
                        className="w-full bg-cad-bg border border-cad-border rounded px-3 py-2 text-slate-100"
                      >
                        <option value="IEC">IEC 60617 / 81346</option>
                        <option value="NFPA">NFPA / IEEE</option>
                      </select>
                    </label>
                  </div>

                  <div className="text-[11px] text-slate-400 space-y-1">
                    <div>Pages: {project.pages.length}</div>
                    <div>Parts in Catalog: {project.partsDatabase.length}</div>
                    {currentFilePath && <div className="font-mono">File: {currentFilePath}</div>}
                  </div>
                </>
              )}
            </div>
          )}

          {section === 'import' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-100">Import Assets</h2>
                <p className="text-slate-400 mt-0.5">
                  Import parts, EPLAN P8 macros, or schematic pages into the current project.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <button
                  onClick={handleImportLeopart}
                  className="p-4 rounded-lg bg-cad-surface hover:bg-cad-hover border border-cad-border flex items-center gap-3 text-left transition"
                >
                  <PackagePlus className="w-5 h-5 text-blue-400 shrink-0" />
                  <div>
                    <div className="font-semibold text-slate-100">Import LeoWire Part (.leopart)</div>
                    <div className="text-slate-400">
                      Adds a PartRecord and its MacroDefinition into the Parts catalog.
                    </div>
                  </div>
                </button>

                <button
                  onClick={handleImportEplan}
                  className="p-4 rounded-lg bg-cad-surface hover:bg-cad-hover border border-cad-border flex items-center gap-3 text-left transition"
                >
                  <PackagePlus className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-semibold text-slate-100">
                      Import EPLAN P8 Macro (.ema / .ems / .emp)
                    </div>
                    <div className="text-slate-400">
                      Converts EPLAN XML window/symbol macros into LeoWire macros.
                    </div>
                  </div>
                </button>

                <button
                  onClick={handleImportLeopage}
                  className="p-4 rounded-lg bg-cad-surface hover:bg-cad-hover border border-cad-border flex items-center gap-3 text-left transition"
                >
                  <FilePlus className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-semibold text-slate-100">Import Schematic Page (.leopage)</div>
                    <div className="text-slate-400">
                      Appends an exported schematic page with symbols, wires, and annotations.
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {section === 'export' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-100">Export Deliverables</h2>
                <p className="text-slate-400 mt-0.5">
                  Generate manufacturing documentation and CAD interchange files.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <button
                  disabled={!project}
                  onClick={() => {
                    if (!project) return;
                    exportProjectToPDF(project);
                    notify('Exported PDF');
                  }}
                  className="p-3.5 rounded-lg bg-cad-surface hover:bg-cad-hover border border-cad-border flex items-center gap-3 text-left disabled:opacity-40"
                >
                  <FileText className="w-5 h-5 text-red-400" />
                  <div>
                    <div className="font-semibold text-slate-100">Project Schematics (.pdf)</div>
                    <div className="text-slate-400">Multi-page vector PDF with title blocks</div>
                  </div>
                </button>

                <button
                  disabled={!project}
                  onClick={() => {
                    if (!project) return;
                    exportBOMToXLSX(project);
                    notify('Exported BOM (.xlsx)');
                  }}
                  className="p-3.5 rounded-lg bg-cad-surface hover:bg-cad-hover border border-cad-border flex items-center gap-3 text-left disabled:opacity-40"
                >
                  <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                  <div>
                    <div className="font-semibold text-slate-100">Bill of Materials (.xlsx)</div>
                    <div className="text-slate-400">Aggregated parts list with quantities</div>
                  </div>
                </button>

                <button
                  disabled={!project}
                  onClick={() => {
                    if (!project) return;
                    exportWireListToCSV(project);
                    notify('Exported Wire List (.csv)');
                  }}
                  className="p-3.5 rounded-lg bg-cad-surface hover:bg-cad-hover border border-cad-border flex items-center gap-3 text-left disabled:opacity-40"
                >
                  <FileText className="w-5 h-5 text-cyan-400" />
                  <div>
                    <div className="font-semibold text-slate-100">Wire / Connection List (.csv)</div>
                    <div className="text-slate-400">From/To terminal wiring schedule</div>
                  </div>
                </button>

                <button
                  disabled={!project || !activePage}
                  onClick={() => {
                    if (project && activePage) {
                      exportPageToSVG(project, activePage);
                      notify('Exported SVG');
                    }
                  }}
                  className="p-3.5 rounded-lg bg-cad-surface hover:bg-cad-hover border border-cad-border flex items-center gap-3 text-left disabled:opacity-40"
                >
                  <FileCode2 className="w-5 h-5 text-purple-400" />
                  <div>
                    <div className="font-semibold text-slate-100">Active Page Vector (.svg)</div>
                    <div className="text-slate-400">Scalable vector graphic of current sheet</div>
                  </div>
                </button>

                <button
                  disabled={!project || !activePage}
                  onClick={() => {
                    if (project && activePage) {
                      exportPageToDXF(project, activePage);
                      notify('Exported AutoCAD DXF');
                    }
                  }}
                  className="p-3.5 rounded-lg bg-cad-surface hover:bg-cad-hover border border-cad-border flex items-center gap-3 text-left disabled:opacity-40"
                >
                  <FileCode2 className="w-5 h-5 text-amber-400" />
                  <div>
                    <div className="font-semibold text-slate-100">AutoCAD Drawing (.dxf)</div>
                    <div className="text-slate-400">ASCII DXF R12/2000 compatible export</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {section === 'about' && (
            <div className="bg-cad-surface border border-cad-border rounded-lg p-6 text-center space-y-4">
              <img
                src="./logo.png"
                alt="LeoWire Logo"
                className="w-16 h-16 mx-auto rounded-xl object-contain"
              />
              <div>
                <div className="font-mono font-bold text-xl text-amber-400">LeoWire v1.0.0</div>
                <div className="text-slate-400 mt-1">
                  Desktop Electrical CAD &amp; Schematic Engineering Suite
                </div>
              </div>
              <div className="py-2.5 px-4 rounded bg-cad-panel border border-cad-border text-sm text-cyan-400 font-medium inline-block">
                Collaboration by Aman and Mangesh
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
