import React, { useEffect, useState } from 'react';
import { Layers, X } from 'lucide-react';
import { PanelDefinition, PanelType } from '../../types/schema';
import { useProjectStore } from '../../store/useProjectStore';

interface PanelModalProps {
  open: boolean;
  editingPanel?: PanelDefinition | null;
  onClose: () => void;
}

const PANEL_TYPES: { value: PanelType; label: string }[] = [
  { value: 'Backplate', label: 'Backplate (Mounting Plate)' },
  { value: 'Door', label: 'Enclosure Door' },
  { value: 'SubPanel', label: 'Sub-Panel' },
  { value: 'JunctionBox', label: 'Junction Box' },
];

export const PanelModal: React.FC<PanelModalProps> = ({ open, editingPanel, onClose }) => {
  const { createPanel, updatePanel, setWorkspace } = useProjectStore();

  const [name, setName] = useState('Main Control Panel Backplate');
  const [mountingLocation, setMountingLocation] = useState('+CAB1');
  const [panelType, setPanelType] = useState<PanelType>('Backplate');
  const [widthMm, setWidthMm] = useState(600);
  const [heightMm, setHeightMm] = useState(800);
  const [scale, setScale] = useState(5);
  const [gridMm, setGridMm] = useState(10);

  useEffect(() => {
    if (!open) return;
    if (editingPanel) {
      setName(editingPanel.name);
      setMountingLocation(editingPanel.mountingLocation);
      setPanelType(editingPanel.panelType);
      setWidthMm(editingPanel.widthMm);
      setHeightMm(editingPanel.heightMm);
      setScale(editingPanel.scale || 5);
      setGridMm(editingPanel.gridMm || 10);
    } else {
      setName('Main Control Panel Backplate');
      setMountingLocation('+CAB1');
      setPanelType('Backplate');
      setWidthMm(600);
      setHeightMm(800);
      setScale(5);
      setGridMm(10);
    }
  }, [open, editingPanel]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanW = Math.max(100, Number(widthMm) || 600);
    const cleanH = Math.max(100, Number(heightMm) || 800);
    const cleanGrid = Math.max(1, Number(gridMm) || 10);

    if (editingPanel) {
      updatePanel(editingPanel.id, {
        name: name.trim() || editingPanel.name,
        mountingLocation: mountingLocation.trim() || '+CAB1',
        panelType,
        widthMm: cleanW,
        heightMm: cleanH,
        scale,
        gridMm: cleanGrid,
      });
    } else {
      createPanel({
        name: name.trim() || 'New Panel',
        mountingLocation: mountingLocation.trim() || '+CAB1',
        panelType,
        widthMm: cleanW,
        heightMm: cleanH,
        scale,
        gridMm: cleanGrid,
      });
      setWorkspace('Panel2D');
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-cad-panel border border-cad-border rounded-lg shadow-2xl overflow-hidden text-xs"
      >
        <div className="px-4 py-3 border-b border-cad-border flex items-center justify-between bg-cad-surface/60">
          <div className="flex items-center gap-2 font-semibold text-slate-100">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>{editingPanel ? 'Edit 2D Panel' : 'New 2D Panel'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-cad-hover text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <label className="block space-y-1">
            <span className="text-slate-400">Panel Name</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-slate-400">Mounting Location</span>
              <input
                type="text"
                required
                value={mountingLocation}
                onChange={(e) => setMountingLocation(e.target.value)}
                placeholder="+CAB1"
                className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-slate-400">Panel Type</span>
              <select
                value={panelType}
                onChange={(e) => setPanelType(e.target.value as PanelType)}
                className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-blue-500"
              >
                {PANEL_TYPES.map((pt) => (
                  <option key={pt.value} value={pt.value}>
                    {pt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-slate-400">Width (mm)</span>
              <input
                type="number"
                min={100}
                step={10}
                value={widthMm}
                onChange={(e) => setWidthMm(Number(e.target.value))}
                className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-slate-400">Height (mm)</span>
              <input
                type="number"
                min={100}
                step={10}
                value={heightMm}
                onChange={(e) => setHeightMm(Number(e.target.value))}
                className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-slate-400">Drawing Scale (1:N)</span>
              <select
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value={2}>1:2</option>
                <option value={5}>1:5</option>
                <option value={10}>1:10</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-slate-400">Snap Grid (mm)</span>
              <input
                type="number"
                min={1}
                step={1}
                value={gridMm}
                onChange={(e) => setGridMm(Number(e.target.value))}
                className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 font-mono text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </label>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-cad-border flex justify-end gap-2 bg-cad-surface/40">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            {editingPanel ? 'Save Changes' : 'Create Panel'}
          </button>
        </div>
      </form>
    </div>
  );
};
