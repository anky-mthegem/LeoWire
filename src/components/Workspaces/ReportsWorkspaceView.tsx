import React, { useMemo } from 'react';
import { Cable, FileSpreadsheet, Terminal } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { generateBOM, generateWireList } from '../../utils/engineering';
import { exportBOMToXLSX, exportWireListToCSV } from '../../utils/exporters';

export const ReportsWorkspaceView: React.FC = () => {
  const { project } = useProjectStore();
  const bom = useMemo(() => (project ? generateBOM(project) : []), [project]);
  const wires = useMemo(() => (project ? generateWireList(project) : []), [project]);

  // Group terminal blocks by deviceTag prefix (-X0, -X1, etc.)
  const terminals = useMemo(() => {
    const list: { tag: string; pin: string; pageRef: string; part: string; tech: string }[] = [];
    if (!project) return list;
    for (const p of project.pages) {
      for (const s of p.symbols) {
        if (s.symbolDefId.startsWith('term-') || s.deviceTag.startsWith('-X')) {
          list.push({
            tag: s.deviceTag,
            pin: s.pinLabels['1'] || '1',
            pageRef: `${p.higherLevelFunction}${p.mountingLocation}/${p.pageNumber}`,
            part: s.partNumber,
            tech: s.technicalData,
          });
        }
      }
    }
    return list;
  }, [project]);

  if (!project) return null;

  return (
    <div className="flex-1 flex flex-col bg-cad-bg overflow-y-auto p-5 space-y-6">
      {/* Graphical Terminal Strip Diagram */}
      <div className="bg-cad-panel border border-cad-border rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Terminal className="w-4 h-4 text-amber-400" />
            <span>Graphical Terminal Strip Diagram</span>
          </div>
          <span className="text-xs font-mono text-slate-400">{terminals.length} terminals</span>
        </div>

        <div className="flex flex-wrap gap-3">
          {terminals.map((t, i) => (
            <div
              key={`${t.tag}-${i}`}
              className="w-44 bg-cad-surface border border-cad-border rounded p-2.5 text-xs font-mono space-y-1"
            >
              <div className="flex items-center justify-between text-amber-400 font-bold">
                <span>{t.tag}</span>
                <span className="text-cyan-400">{t.pageRef}</span>
              </div>
              <div className="h-6 border border-slate-600 rounded bg-cad-bg flex items-center justify-center text-slate-200">
                Pin {t.pin}
              </div>
              <div className="text-[10px] text-slate-400 truncate">{t.part} • {t.tech}</div>
            </div>
          ))}
        </div>
      </div>

      {/* BOM Table */}
      <div className="bg-cad-panel border border-cad-border rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Bill of Materials (BOM)</span>
          </div>
          <button
            onClick={() => exportBOMToXLSX(project)}
            className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs text-emerald-300"
          >
            Export .xlsx
          </button>
        </div>

        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="text-slate-400 border-b border-cad-border">
              <th className="py-1.5 px-2">Part Number</th>
              <th className="py-1.5 px-2">Manufacturer</th>
              <th className="py-1.5 px-2">Description</th>
              <th className="py-1.5 px-2">Qty</th>
              <th className="py-1.5 px-2">Device Tags</th>
            </tr>
          </thead>
          <tbody>
            {bom.map((r) => (
              <tr key={r.partNumber} className="border-b border-cad-border/50">
                <td className="py-1.5 px-2 font-mono text-cyan-400">{r.partNumber}</td>
                <td className="py-1.5 px-2 text-slate-300">{r.manufacturer}</td>
                <td className="py-1.5 px-2 text-slate-200">{r.description}</td>
                <td className="py-1.5 px-2 font-mono font-bold text-white">{r.quantity}</td>
                <td className="py-1.5 px-2 font-mono text-amber-400">{r.deviceTags}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* From-To Wire List */}
      <div className="bg-cad-panel border border-cad-border rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Cable className="w-4 h-4 text-cyan-400" />
            <span>Connection / From–To Wire List</span>
          </div>
          <button
            onClick={() => exportWireListToCSV(project)}
            className="px-2.5 py-1 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-xs text-blue-300"
          >
            Export .csv
          </button>
        </div>

        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="text-slate-400 border-b border-cad-border">
              <th className="py-1.5 px-2">Wire #</th>
              <th className="py-1.5 px-2">Net</th>
              <th className="py-1.5 px-2">Color</th>
              <th className="py-1.5 px-2">Gauge</th>
              <th className="py-1.5 px-2">From</th>
              <th className="py-1.5 px-2">To</th>
              <th className="py-1.5 px-2">Page</th>
            </tr>
          </thead>
          <tbody>
            {wires.map((w, idx) => (
              <tr key={idx} className="border-b border-cad-border/50">
                <td className="py-1.5 px-2 font-mono text-white">{w.wireNumber}</td>
                <td className="py-1.5 px-2 font-mono text-cyan-400">{w.netName}</td>
                <td className="py-1.5 px-2 font-mono text-slate-300">{w.color}</td>
                <td className="py-1.5 px-2 font-mono text-slate-300">{w.gauge}</td>
                <td className="py-1.5 px-2 font-mono text-amber-300">{w.from}</td>
                <td className="py-1.5 px-2 font-mono text-amber-300">{w.to}</td>
                <td className="py-1.5 px-2 font-mono text-slate-400">{w.pageRef}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
