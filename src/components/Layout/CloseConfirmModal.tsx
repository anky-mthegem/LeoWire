import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';

export const CloseConfirmModal: React.FC = () => {
  const {
    project,
    currentFilePath,
    closeConfirmOpen,
    setCloseConfirmOpen,
    setCurrentFilePath,
    markSaved,
  } = useProjectStore();

  const [saving, setSaving] = useState(false);

  if (!closeConfirmOpen) return null;

  const projectName = project?.name || 'Untitled Project';

  const handleSaveAndExit = async () => {
    if (!project) {
      setCloseConfirmOpen(false);
      window.leowireAPI?.confirmClose();
      return;
    }

    setSaving(true);
    try {
      const content = JSON.stringify(project, null, 2);
      if (window.leowireAPI) {
        const res = await window.leowireAPI.saveProject({
          filePath: currentFilePath,
          content,
          defaultName: `${project.name.replace(/[^a-z0-9_-]/gi, '_')}.leowire`,
        });
        if (!res) {
          // User cancelled Save As dialog — stay open
          setSaving(false);
          return;
        }
        setCurrentFilePath(res.filePath);
      } else {
        const blob = new Blob([content], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${project.name.replace(/[^a-z0-9_-]/gi, '_')}.leowire`;
        a.click();
        URL.revokeObjectURL(url);
      }

      markSaved();
      setCloseConfirmOpen(false);
      window.leowireAPI?.confirmClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDontSave = () => {
    setCloseConfirmOpen(false);
    window.leowireAPI?.confirmClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
      onClick={() => setCloseConfirmOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-cad-panel border border-cad-border rounded-lg p-5 shadow-2xl space-y-4 text-xs"
      >
        <div className="flex items-center justify-between border-b border-cad-border pb-2.5">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>Unsaved Changes</span>
          </div>
          <button
            type="button"
            onClick={() => setCloseConfirmOpen(false)}
            className="text-slate-400 hover:text-white"
            aria-label="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-slate-300 leading-relaxed text-[13px]">
          Save changes to <span className="font-semibold text-slate-100">&apos;{projectName}&apos;</span> before closing? Your unsaved progress will be lost if you don&apos;t save.
        </p>

        <div className="flex justify-end gap-2 pt-2 border-t border-cad-border">
          <button
            type="button"
            onClick={() => setCloseConfirmOpen(false)}
            disabled={saving}
            className="px-3 py-1.5 rounded border border-cad-border text-slate-300 hover:bg-cad-hover disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDontSave}
            disabled={saving}
            className="px-3 py-1.5 rounded border border-red-500/40 bg-red-600/15 hover:bg-red-600/25 text-red-300 font-medium disabled:opacity-40"
          >
            Don&apos;t Save
          </button>
          <button
            type="button"
            onClick={handleSaveAndExit}
            disabled={saving}
            className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Save & Exit'}
          </button>
        </div>
      </div>
    </div>
  );
};
