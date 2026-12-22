import React, { useState } from 'react';
import { Layers, X } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import type { MacroRepresentationType } from '../../types/schema';

export const CreateMacroModal: React.FC = () => {
  const {
    project,
    createMacroModalOpen,
    setCreateMacroModalOpen,
    createMacroFromSelection,
  } = useProjectStore();

  const [name, setName] = useState('Custom Circuit Macro');
  const [manufacturer, setManufacturer] = useState('Custom');
  const [category, setCategory] = useState('User Macros');
  const [variantName, setVariantName] = useState('Main View');
  const [repType, setRepType] = useState<MacroRepresentationType>('MultiLine');
  const [linkPartNumber, setLinkPartNumber] = useState('');

  if (!createMacroModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createMacroFromSelection({
      name: name.trim(),
      manufacturer: manufacturer.trim() || 'Custom',
      category: category.trim() || 'User Macros',
      representationType: repType,
      variantName: variantName.trim() || `${repType} View`,
      linkPartNumber: linkPartNumber || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center"
      onClick={() => setCreateMacroModalOpen(false)}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-96 bg-cad-panel border border-cad-border rounded-lg p-4 shadow-2xl space-y-3 text-xs"
      >
        <div className="flex items-center justify-between border-b border-cad-border pb-2">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>Create Macro from Selection</span>
          </div>
          <button
            type="button"
            onClick={() => setCreateMacroModalOpen(false)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-slate-400">Macro Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-slate-400">Manufacturer</span>
            <input
              value={manufacturer}
              onChange={(e) => setManufacturer(e.target.value)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-400">Category</span>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-slate-400">Representation Type</span>
            <select
              value={repType}
              onChange={(e) => setRepType(e.target.value as MacroRepresentationType)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
            >
              <option value="MultiLine">MultiLine</option>
              <option value="SingleLine">SingleLine</option>
              <option value="Overview">Overview</option>
              <option value="PanelLayout">PanelLayout</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-slate-400">Variant Name</span>
            <input
              value={variantName}
              onChange={(e) => setVariantName(e.target.value)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-slate-400">Link to Part Record (Optional)</span>
          <select
            value={linkPartNumber}
            onChange={(e) => setLinkPartNumber(e.target.value)}
            className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
          >
            <option value="">— None —</option>
            {(project?.partsDatabase || []).map((p) => (
              <option key={p.partNumber} value={p.partNumber}>
                {p.manufacturer} {p.partNumber}
              </option>
            ))}
          </select>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-cad-border">
          <button
            type="button"
            onClick={() => setCreateMacroModalOpen(false)}
            className="px-3 py-1.5 rounded border border-cad-border text-slate-300 hover:bg-cad-hover"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            Save Macro
          </button>
        </div>
      </form>
    </div>
  );
};
