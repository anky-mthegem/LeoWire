import React, { useEffect, useState } from 'react';
import { FilePlus, FolderOpen, X } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { PROJECT_TEMPLATES } from '../../data/projectTemplates';
import type { ProjectTemplateId } from '../../types/schema';

export const CreateProjectModal: React.FC = () => {
  const {
    createProjectModalOpen,
    setCreateProjectModalOpen,
    createProjectFromWizard,
  } = useProjectStore();

  const [name, setName] = useState('Conveyor_Line_01');
  const [storagePath, setStoragePath] = useState('');
  const [templateId, setTemplateId] = useState<ProjectTemplateId>('IEC_tpl001');
  const [createdAt, setCreatedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [creator, setCreator] = useState('Engineer');

  useEffect(() => {
    if (!createProjectModalOpen || storagePath) return;
    if (window.leowireAPI?.getDefaultWorkingDir) {
      window.leowireAPI
        .getDefaultWorkingDir()
        .then((dir) => {
          if (dir) setStoragePath((prev) => prev || dir);
        })
        .catch(() => {
          setStoragePath((prev) => prev || 'working directory');
        });
    } else {
      setStoragePath('working directory');
    }
  }, [createProjectModalOpen, storagePath]);

  if (!createProjectModalOpen) return null;

  const selectedTemplate =
    PROJECT_TEMPLATES.find((t) => t.id === templateId) || PROJECT_TEMPLATES[0];

  const handleBrowseFolder = async () => {
    if (window.leowireAPI?.selectFolder) {
      const folder = await window.leowireAPI.selectFolder();
      if (folder) setStoragePath(folder);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createProjectFromWizard({
      name: name.trim(),
      storagePath: storagePath.trim() || undefined,
      templateId,
      createdAt: createdAt ? new Date(createdAt).toISOString() : new Date().toISOString(),
      creator: creator.trim() || 'Engineer',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={() => setCreateProjectModalOpen(false)}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-cad-panel border border-cad-border rounded-lg p-5 shadow-2xl space-y-4 text-xs"
      >
        <div className="flex items-center justify-between border-b border-cad-border pb-2.5">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
            <FilePlus className="w-4 h-4 text-blue-400" />
            <span>Create Project (Stage 1 of 2)</span>
          </div>
          <button
            type="button"
            onClick={() => setCreateProjectModalOpen(false)}
            className="text-slate-400 hover:text-white"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-slate-400">Project Name *</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Conveyor_Line_01"
            className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </label>

        <div className="space-y-1">
          <span className="text-slate-400">Storage Location</span>
          <div className="flex gap-2">
            <input
              value={storagePath}
              onChange={(e) => setStoragePath(e.target.value)}
              placeholder="working directory"
              className="flex-1 bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleBrowseFolder}
              disabled={!window.leowireAPI?.selectFolder}
              title={
                window.leowireAPI?.selectFolder
                  ? 'Select project folder'
                  : 'Folder picker available in desktop Electron app'
              }
              className="px-3 py-1.5 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-200 flex items-center gap-1.5 disabled:opacity-40"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Browse</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-slate-400">Template (.ept / .zw9)</span>
          <select
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value as ProjectTemplateId)}
            className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 text-slate-100 focus:border-blue-500 focus:outline-none"
          >
            {PROJECT_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>

          <div className="p-2.5 rounded bg-cad-bg border border-cad-border space-y-1 text-[11px]">
            <div className="text-slate-300">{selectedTemplate.description}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-400 font-mono pt-1">
              <span>Plot Frame: {selectedTemplate.plotFrame}</span>
              <span>Units: {selectedTemplate.units}</span>
              <span>Supply: {selectedTemplate.voltageSupply}</span>
            </div>
            <div className="text-slate-400 font-mono">
              Libraries: {selectedTemplate.symbolLibraries.join(', ')}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-slate-400">Creation Date</span>
            <input
              type="datetime-local"
              value={createdAt}
              onChange={(e) => setCreatedAt(e.target.value)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 font-mono text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-400">Creator</span>
            <input
              value={creator}
              onChange={(e) => setCreator(e.target.value)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 text-slate-100"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-cad-border">
          <button
            type="button"
            onClick={() => setCreateProjectModalOpen(false)}
            className="px-3 py-1.5 rounded border border-cad-border text-slate-300 hover:bg-cad-hover"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            Create &amp; Configure Properties →
          </button>
        </div>
      </form>
    </div>
  );
};
