import React, { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Cable,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Package,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { generateBOM, generateWireList, runERC } from '../../utils/engineering';

export const BottomDiagnosticsDrawer: React.FC = () => {
  const {
    project,
    bottomDrawerOpen,
    bottomTab,
    setBottomDrawerOpen,
    setBottomTab,
    jumpToElement,
  } = useProjectStore();

  const ercErrors = useMemo(() => (project ? runERC(project) : []), [project]);
  const bomRows = useMemo(() => (project ? generateBOM(project) : []), [project]);
  const wireRows = useMemo(() => (project ? generateWireList(project) : []), [project]);

  if (!project) return null;

  const errorCount = ercErrors.filter((e) => e.severity === 'error').length;
  const warnCount = ercErrors.filter((e) => e.severity === 'warning').length;

  return (
    <section
      className={`bg-cad-panel border-t border-cad-border flex flex-col shrink-0 transition-all ${
        bottomDrawerOpen ? 'h-48' : 'h-8'
      }`}
    >
      {/* Tab Header */}
      <div className="h-8 px-3 border-b border-cad-border flex items-center justify-between bg-cad-surface/40 shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setBottomTab('erc')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium ${
              bottomTab === 'erc' && bottomDrawerOpen
                ? 'bg-cad-bg text-white border border-cad-border'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {errorCount > 0 ? (
              <AlertCircle className="w-3.5 h-3.5 text-red-400" />
            ) : warnCount > 0 ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>ERC Diagnostics</span>
            <span className="text-[10px] font-mono px-1.5 rounded bg-cad-surface text-slate-300">
              {ercErrors.length}
            </span>
          </button>

          <button
            onClick={() => setBottomTab('bom')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium ${
              bottomTab === 'bom' && bottomDrawerOpen
                ? 'bg-cad-bg text-white border border-cad-border'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Package className="w-3.5 h-3.5 text-blue-400" />
            <span>Bill of Materials (BOM)</span>
            <span className="text-[10px] font-mono px-1.5 rounded bg-cad-surface text-slate-300">
              {bomRows.length}
            </span>
          </button>

          <button
            onClick={() => setBottomTab('wirelist')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium ${
              bottomTab === 'wirelist' && bottomDrawerOpen
                ? 'bg-cad-bg text-white border border-cad-border'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cable className="w-3.5 h-3.5 text-cyan-400" />
            <span>Wire List (From–To)</span>
            <span className="text-[10px] font-mono px-1.5 rounded bg-cad-surface text-slate-300">
              {wireRows.length}
            </span>
          </button>
        </div>

        <button
          onClick={() => setBottomDrawerOpen(!bottomDrawerOpen)}
          className="p-1 rounded hover:bg-cad-hover text-slate-400 hover:text-white"
          title={bottomDrawerOpen ? 'Collapse Drawer' : 'Expand Drawer'}
        >
          {bottomDrawerOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {/* Tab Body */}
      {bottomDrawerOpen && (
        <div className="flex-1 overflow-auto p-2 text-xs">
          {bottomTab === 'erc' && (
            ercErrors.length === 0 ? (
              <div className="h-full flex items-center justify-center gap-2 text-emerald-400 font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>All Electrical Rule Checks passed! No floating pins or tag collisions.</span>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] text-slate-400 border-b border-cad-border">
                    <th className="py-1 px-2">Severity</th>
                    <th className="py-1 px-2">Code</th>
                    <th className="py-1 px-2">Message</th>
                    <th className="py-1 px-2">Sheet</th>
                  </tr>
                </thead>
                <tbody>
                  {ercErrors.map((err) => {
                    const p = project.pages.find((pg) => pg.id === err.pageId);
                    return (
                      <tr
                        key={err.id}
                        onClick={() => jumpToElement(err.pageId, err.x, err.y, err.elementId)}
                        className="border-b border-cad-border/50 hover:bg-cad-hover cursor-pointer"
                      >
                        <td className="py-1 px-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase ${
                              err.severity === 'error'
                                ? 'bg-red-500/20 text-red-400'
                                : 'bg-amber-500/20 text-amber-400'
                            }`}
                          >
                            {err.severity}
                          </span>
                        </td>
                        <td className="py-1 px-2 font-mono text-slate-400">{err.code}</td>
                        <td className="py-1 px-2 text-slate-200">{err.message}</td>
                        <td className="py-1 px-2 font-mono text-cyan-400">
                          {p ? `${p.higherLevelFunction}${p.mountingLocation}/${p.pageNumber}` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}

          {bottomTab === 'bom' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[11px] text-slate-400 border-b border-cad-border">
                  <th className="py-1 px-2">Part Number</th>
                  <th className="py-1 px-2">Manufacturer</th>
                  <th className="py-1 px-2">Description</th>
                  <th className="py-1 px-2">Qty</th>
                  <th className="py-1 px-2">Device Tags</th>
                </tr>
              </thead>
              <tbody>
                {bomRows.map((row) => (
                  <tr key={row.partNumber} className="border-b border-cad-border/50 hover:bg-cad-hover">
                    <td className="py-1 px-2 font-mono text-cyan-400">{row.partNumber}</td>
                    <td className="py-1 px-2 text-slate-300">{row.manufacturer}</td>
                    <td className="py-1 px-2 text-slate-200">{row.description}</td>
                    <td className="py-1 px-2 font-mono font-bold text-white">{row.quantity}</td>
                    <td className="py-1 px-2 font-mono text-amber-400">{row.deviceTags}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {bottomTab === 'wirelist' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[11px] text-slate-400 border-b border-cad-border">
                  <th className="py-1 px-2">Wire #</th>
                  <th className="py-1 px-2">Net</th>
                  <th className="py-1 px-2">Color</th>
                  <th className="py-1 px-2">Gauge</th>
                  <th className="py-1 px-2">From (DT:Pin)</th>
                  <th className="py-1 px-2">To (DT:Pin)</th>
                  <th className="py-1 px-2">Page</th>
                </tr>
              </thead>
              <tbody>
                {wireRows.map((row, idx) => (
                  <tr key={idx} className="border-b border-cad-border/50 hover:bg-cad-hover">
                    <td className="py-1 px-2 font-mono text-white">{row.wireNumber}</td>
                    <td className="py-1 px-2 font-mono text-cyan-400">{row.netName}</td>
                    <td className="py-1 px-2 font-mono text-slate-300">{row.color}</td>
                    <td className="py-1 px-2 font-mono text-slate-300">{row.gauge}</td>
                    <td className="py-1 px-2 font-mono text-amber-300">{row.from}</td>
                    <td className="py-1 px-2 font-mono text-amber-300">{row.to}</td>
                    <td className="py-1 px-2 font-mono text-slate-400">{row.pageRef}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
};
