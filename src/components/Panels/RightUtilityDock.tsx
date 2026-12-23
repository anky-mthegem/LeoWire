import React, { useMemo, useState } from 'react';
import { BookOpen, Cpu, Download, PackagePlus, Plus, Search, Sliders } from 'lucide-react';
import { SYMBOL_LIBRARY, SYMBOL_MAP } from '../../data/symbolLibrary';
import { PartRecord, SymbolCategory, SymbolDefinition } from '../../types/schema';
import { useProjectStore } from '../../store/useProjectStore';
import { serializeLeopart } from '../../core/exporters/leopart';
import { CreatePartModal } from '../Layout/CreatePartModal';
import { WireColorDropdownItem, WireColorSelect } from '../Layout/WireColorSelect';
import { WIRE_COLOR_PALETTE } from '../../data/wireColorPresets';
import { resolveWireAppearance } from '../../core/routing/wireColor';

const CATEGORIES: ('All' | SymbolCategory)[] = [
  'All',
  'Power',
  'Breakers & Fuses',
  'Coils & Relays',
  'Contacts',
  'Pushbuttons & Switches',
  'Motors',
  'Terminals',
  'PLC I/O',
  'Special & Routing',
  'Transformers & Drives',
  'Sensors & Safety',
  'Meters & Instruments',
  'Electronics & Logic',
  'Fluid & Building',
];

const CATEGORY_FALLBACK_SYMBOL: Record<string, string> = {
  Power: 'pwr-24vdc-psu',
  'Breakers & Fuses': 'brk-mcb-3p',
  'Coils & Relays': 'coil-contactor',
  Contacts: 'cnt-no-1p',
  'Pushbuttons & Switches': 'sw-pb-no',
  Motors: 'load-motor-3ph',
  Terminals: 'term-1p',
  'PLC I/O': 'plc-di-card',
};

function resolveSymbolForPart(part: PartRecord): SymbolDefinition | undefined {
  const byPart = SYMBOL_LIBRARY.find((s) => s.defaultPartNumber === part.partNumber);
  if (byPart) return byPart;
  const fallbackId = CATEGORY_FALLBACK_SYMBOL[part.category];
  if (fallbackId && SYMBOL_MAP[fallbackId]) return SYMBOL_MAP[fallbackId];
  return SYMBOL_LIBRARY.find((s) => s.category === part.category) || SYMBOL_MAP['coil-contactor'];
}

const SymbolPreviewSVG: React.FC<{ def: SymbolDefinition }> = ({ def }) => {
  return (
    <svg
      viewBox={`-6 -6 ${def.width + 12} ${def.height + 12}`}
      className="w-11 h-11 shrink-0 bg-cad-bg rounded border border-cad-border p-1"
    >
      {def.primitives.map((p, idx) => {
        const stroke = p.color || '#cbd5e1';
        if (p.type === 'line') {
          return (
            <line
              key={idx}
              x1={p.x1}
              y1={p.y1}
              x2={p.x2}
              y2={p.y2}
              stroke={stroke}
              strokeWidth={2}
            />
          );
        }
        if (p.type === 'rect') {
          return (
            <rect
              key={idx}
              x={p.x}
              y={p.y}
              width={p.width}
              height={p.height}
              stroke={stroke}
              strokeWidth={2}
              fill="none"
            />
          );
        }
        if (p.type === 'circle') {
          return (
            <circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r={p.radius}
              stroke={stroke}
              strokeWidth={2}
              fill="none"
            />
          );
        }
        if (p.type === 'polyline') {
          const pts: string[] = [];
          for (let i = 0; i < p.points.length; i += 2) {
            pts.push(`${p.points[i]},${p.points[i + 1]}`);
          }
          return (
            <polyline
              key={idx}
              points={pts.join(' ')}
              stroke={stroke}
              strokeWidth={2}
              fill="none"
            />
          );
        }
        return null;
      })}
    </svg>
  );
};

export const RightUtilityDock: React.FC = () => {
  const [cat, setCat] = useState<'All' | SymbolCategory>('All');
  const [libSearch, setLibSearch] = useState('');
  const [partSearch, setPartSearch] = useState('');
  const [createPartOpen, setCreatePartOpen] = useState(false);

  const {
    project,
    activePageId,
    rightTab,
    selectedIds,
    pendingSymbolDefId,
    pendingPartOverride,
    pendingMacro,
    setRightTab,
    setPendingSymbol,
    setPendingMacro,
    importLeopart,
    importEplanMacro,
    updateSymbol,
    updateWire,
    updateInterruptionPoint,
    updatePage,
  } = useProjectStore();

  const filteredSymbols = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return SYMBOL_LIBRARY.filter((s) => {
      if (cat !== 'All' && s.category !== cat) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.prefix.toLowerCase().includes(q)
      );
    });
  }, [cat, libSearch]);

  const page = project
    ? project.pages.find((p) => p.id === activePageId) || project.pages[0]
    : undefined;
  const primaryId = selectedIds[0];
  const selectedSym = page?.symbols.find((s) => s.id === primaryId);
  const selectedWire = page?.wires.find((w) => w.id === primaryId);
  const selectedIP = page?.interruptionPoints.find((ip) => ip.id === primaryId);

  const handleImportLeopart = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.leopart,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        importLeopart(text);
      } catch (err) {
        alert((err as Error).message || 'Invalid .leopart file.');
      }
    };
    input.click();
  };

  const handleImportEplanMacro = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ema,.ems,.emp,.xml';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        importEplanMacro(text, file.name);
      } catch (err) {
        alert((err as Error).message || 'Invalid EPLAN macro file.');
      }
    };
    input.click();
  };

  const handleExportLeopart = async (partNumber: string, macroId: string) => {
    if (!project) return;
    const part = project.partsDatabase.find((p) => p.partNumber === partNumber);
    const macro = (project.macros || []).find((m) => m.id === macroId);
    if (!part || !macro) return;
    const content = serializeLeopart(part, macro);
    if (window.leowireAPI) {
      await window.leowireAPI.saveText({
        defaultName: `${part.partNumber}.leopart`,
        filters: [{ name: 'LeoWire Part Bundle', extensions: ['leopart'] }],
        content,
      });
    } else {
      const blob = new Blob([content], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${part.partNumber}.leopart`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const filteredParts = useMemo(() => {
    if (!project) return [];
    const q = partSearch.trim().toLowerCase();
    return project.partsDatabase.filter((p) => {
      if (!q) return true;
      return (
        p.partNumber.toLowerCase().includes(q) ||
        p.manufacturer.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [project, partSearch]);

  const placedFnIds = useMemo(() => {
    const set = new Set<string>();
    if (!project) return set;
    for (const pg of project.pages) {
      for (const s of pg.symbols) {
        if (s.functionTemplateId) set.add(s.functionTemplateId);
      }
    }
    return set;
  }, [project]);

  if (!project) return null;

  return (
    <aside className="w-72 bg-cad-panel border-l border-cad-border flex flex-col shrink-0">
      {/* Tabs */}
      <div className="h-9 border-b border-cad-border flex">
        <button
          onClick={() => setRightTab('library')}
          className={`flex-1 flex items-center justify-center gap-1 text-xs font-medium border-b-2 ${
            rightTab === 'library'
              ? 'border-blue-500 text-white bg-cad-surface/50'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Symbols</span>
        </button>
        <button
          onClick={() => setRightTab('parts')}
          className={`flex-1 flex items-center justify-center gap-1 text-xs font-medium border-b-2 ${
            rightTab === 'parts'
              ? 'border-blue-500 text-white bg-cad-surface/50'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Parts</span>
        </button>
        <button
          onClick={() => setRightTab('properties')}
          className={`flex-1 flex items-center justify-center gap-1 text-xs font-medium border-b-2 ${
            rightTab === 'properties'
              ? 'border-blue-500 text-white bg-cad-surface/50'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Props</span>
        </button>
      </div>

      {rightTab === 'library' ? (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2.5 space-y-2 border-b border-cad-border">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder="Search IEC symbols..."
                className="w-full bg-cad-bg border border-cad-border rounded pl-8 pr-2 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <select
              value={cat}
              onChange={(e) => setCat(e.target.value as 'All' | SymbolCategory)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredSymbols.map((sym) => {
              const isPlacing = pendingSymbolDefId === sym.id;
              return (
                <div
                  key={sym.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/leowire-symbol', sym.id);
                  }}
                  onClick={() => setPendingSymbol(isPlacing ? null : sym.id)}
                  className={`flex items-center gap-2.5 p-2 rounded border cursor-pointer transition ${
                    isPlacing
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-cad-surface/50 border-cad-border hover:border-slate-500 text-slate-200'
                  }`}
                >
                  <SymbolPreviewSVG def={sym} />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">{sym.name}</div>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between">
                      <span>{sym.code}</span>
                      <span className="text-amber-400">-{sym.prefix}?</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : rightTab === 'parts' ? (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2.5 space-y-2 border-b border-cad-border">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={partSearch}
                onChange={(e) => setPartSearch(e.target.value)}
                placeholder="Search parts / PLC..."
                className="w-full bg-cad-bg border border-cad-border rounded pl-8 pr-2 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={handleImportLeopart}
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-[11px] text-blue-300 font-medium"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>.leopart</span>
              </button>
              <button
                onClick={handleImportEplanMacro}
                title="Import EPLAN P8 Macro (.ema / .ems / .emp)"
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-[11px] text-amber-300 font-medium"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>EPLAN .ema</span>
              </button>
            </div>
            <button
              onClick={() => setCreatePartOpen(true)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-[11px] text-emerald-300 font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ New Part</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {(project.macros || []).length > 0 && (
              <div className="space-y-1.5 pb-2 border-b border-cad-border">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">
                  Macros ({(project.macros || []).length})
                </div>
                {(project.macros || []).map((macro) => {
                  const isActive = pendingMacro?.macroId === macro.id;
                  return (
                    <div
                      key={macro.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/leowire-macro',
                          JSON.stringify({ macroId: macro.id, variantId: macro.defaultVariantId })
                        );
                      }}
                      onClick={() =>
                        setPendingMacro(
                          isActive
                            ? null
                            : { macroId: macro.id, variantId: macro.defaultVariantId }
                        )
                      }
                      className={`p-2 rounded border text-xs cursor-pointer transition ${
                        isActive
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-cad-surface/40 border-cad-border hover:border-slate-500 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium truncate">{macro.name}</span>
                        <span className="text-[10px] font-mono text-amber-400 shrink-0">
                          {macro.variants.length}v
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {macro.manufacturer} • {macro.category}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">
              Parts Catalog
            </div>
            {filteredParts.map((part) => {
              const macro = (project.macros || []).find((m) => m.id === part.macroId);
              const resolvedSym = !macro ? resolveSymbolForPart(part) : undefined;
              const partTechData =
                [part.voltageRating, part.currentRating].filter(Boolean).join(' ') ||
                part.description;
              const totalFns = part.functionTemplates?.length || 0;
              const unplacedCount = (part.functionTemplates || []).filter(
                (fn) => !placedFnIds.has(fn.id)
              ).length;
              const isMacroActive = !!(pendingMacro && pendingMacro.macroId === macro?.id);
              const isPartActive = !!(
                !macro &&
                resolvedSym &&
                pendingSymbolDefId === resolvedSym.id &&
                pendingPartOverride?.partNumber === part.partNumber
              );
              const isActive = isMacroActive || isPartActive;
              const canPlace = !!(macro || resolvedSym);

              return (
                <div
                  key={part.partNumber}
                  draggable={canPlace}
                  onDragStart={(e) => {
                    if (macro) {
                      e.dataTransfer.setData(
                        'application/leowire-macro',
                        JSON.stringify({
                          macroId: macro.id,
                          variantId: macro.defaultVariantId,
                          partNumber: part.partNumber,
                        })
                      );
                    } else if (resolvedSym) {
                      e.dataTransfer.setData(
                        'application/leowire-part',
                        JSON.stringify({
                          symbolDefId: resolvedSym.id,
                          partNumber: part.partNumber,
                          technicalData: partTechData,
                        })
                      );
                    }
                  }}
                  onClick={() => {
                    if (macro) {
                      setPendingMacro(
                        isMacroActive
                          ? null
                          : {
                              macroId: macro.id,
                              variantId: macro.defaultVariantId,
                              partNumber: part.partNumber,
                            }
                      );
                    } else if (resolvedSym) {
                      setPendingSymbol(
                        isPartActive ? null : resolvedSym.id,
                        isPartActive
                          ? null
                          : { partNumber: part.partNumber, technicalData: partTechData }
                      );
                    }
                  }}
                  className={`p-2 rounded border text-xs space-y-1 transition ${
                    canPlace ? 'cursor-pointer' : 'opacity-80'
                  } ${
                    isActive
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-cad-surface/50 border-cad-border hover:border-slate-500 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-semibold text-cyan-400 truncate">
                      {part.partNumber}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-cad-bg text-slate-300 shrink-0">
                      {part.manufacturer}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 line-clamp-2">
                    {part.description}
                  </div>
                  <div className="flex items-center justify-between text-[10px] pt-0.5">
                    {totalFns > 0 ? (
                      <span className="text-amber-400 font-mono">
                        {unplacedCount}/{totalFns} functions unplaced
                      </span>
                    ) : (
                      <span className="text-slate-500">{part.category}</span>
                    )}
                    {macro && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExportLeopart(part.partNumber, macro.id);
                        }}
                        title="Export .leopart bundle"
                        className="flex items-center gap-0.5 text-slate-400 hover:text-white"
                      >
                        <Download className="w-3 h-3" />
                        <span>.leopart</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
          {selectedSym ? (
            <>
              <div className="pb-2 border-b border-cad-border">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  Selected Component
                </div>
                <div className="font-semibold text-sm text-amber-400 font-mono">
                  {selectedSym.deviceTag}
                </div>
                <div className="text-[11px] text-slate-400">
                  {SYMBOL_MAP[selectedSym.symbolDefId]?.name}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-slate-400">Device Tag (DT)</span>
                <input
                  value={selectedSym.deviceTag}
                  onChange={(e) => updateSymbol(selectedSym.id, { deviceTag: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Function Text</span>
                <input
                  value={selectedSym.functionText}
                  onChange={(e) => updateSymbol(selectedSym.id, { functionText: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Part Number</span>
                <input
                  value={selectedSym.partNumber}
                  onChange={(e) => updateSymbol(selectedSym.id, { partNumber: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Technical Data</span>
                <input
                  value={selectedSym.technicalData}
                  onChange={(e) => updateSymbol(selectedSym.id, { technicalData: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </label>

              <div className="pt-2 border-t border-cad-border space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">Pin Designations</div>
                {SYMBOL_MAP[selectedSym.symbolDefId]?.connectionPoints.map((pin) => (
                  <div key={pin.id} className="flex items-center gap-2">
                    <span className="w-10 font-mono text-slate-400">{pin.id}:</span>
                    <input
                      value={selectedSym.pinLabels[pin.id] ?? pin.label}
                      onChange={(e) =>
                        updateSymbol(selectedSym.id, {
                          pinLabels: { ...selectedSym.pinLabels, [pin.id]: e.target.value },
                        })
                      }
                      className="flex-1 bg-cad-bg border border-cad-border rounded px-2 py-0.5 font-mono text-slate-200"
                    />
                  </div>
                ))}
              </div>
            </>
          ) : selectedWire ? (
            <>
              <div className="pb-2 border-b border-cad-border">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  Selected Wire
                </div>
                <div className="font-semibold text-sm text-cyan-400 font-mono">
                  #{selectedWire.wireNumber || 'Unnumbered'} ({selectedWire.netName || 'No Net'})
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-slate-400">Wire Number</span>
                <input
                  value={selectedWire.wireNumber}
                  onChange={(e) => updateWire(selectedWire.id, { wireNumber: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Net Name</span>
                <input
                  value={selectedWire.netName}
                  onChange={(e) => updateWire(selectedWire.id, { netName: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                />
              </label>

              <div className="block space-y-1">
                <span className="text-slate-400">Wire Color</span>
                <WireColorSelect
                  value={selectedWire.color}
                  options={(() => {
                    const items: WireColorDropdownItem[] = [];
                    const seen = new Set<string>();
                    for (const entry of project.wireColorScheme?.entries || []) {
                      const key = `${entry.colorName.toLowerCase()}::${entry.netPattern.toLowerCase()}`;
                      if (seen.has(key)) continue;
                      seen.add(key);
                      items.push({
                        value: entry.colorName,
                        label: entry.colorName,
                        hex: entry.hex,
                        stripeHex: entry.stripeHex,
                        sublabel: [entry.netPattern, entry.represents].filter(Boolean).join(' — '),
                      });
                    }
                    for (const p of WIRE_COLOR_PALETTE) {
                      if (!items.some((i) => i.label.toLowerCase() === p.colorName.toLowerCase())) {
                        items.push({
                          value: p.colorName,
                          label: p.colorName,
                          hex: p.hex,
                          stripeHex: p.stripeHex,
                        });
                      }
                    }
                    if (
                      selectedWire.color &&
                      !items.some(
                        (i) =>
                          i.value.toLowerCase() === selectedWire.color.toLowerCase() ||
                          i.label.toLowerCase() === selectedWire.color.toLowerCase()
                      )
                    ) {
                      const resolved = resolveWireAppearance(selectedWire, project.wireColorScheme);
                      items.unshift({
                        value: selectedWire.color,
                        label: selectedWire.color,
                        hex: resolved.hex,
                        stripeHex: resolved.stripeHex,
                      });
                    }
                    return items;
                  })()}
                  onChange={(item) =>
                    updateWire(selectedWire.id, {
                      color: item.value,
                      stripeHex: item.stripeHex,
                    })
                  }
                />
              </div>

              <label className="block space-y-1">
                <span className="text-slate-400">Cross Section / Gauge</span>
                <select
                  value={selectedWire.gauge}
                  onChange={(e) => updateWire(selectedWire.id, { gauge: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 text-slate-100"
                >
                  <option value="0.75 mm²">0.75 mm²</option>
                  <option value="1.0 mm²">1.0 mm²</option>
                  <option value="1.5 mm²">1.5 mm²</option>
                  <option value="2.5 mm²">2.5 mm²</option>
                  <option value="4.0 mm²">4.0 mm²</option>
                  <option value="6.0 mm²">6.0 mm²</option>
                </select>
              </label>
            </>
          ) : selectedIP ? (
            <>
              <div className="pb-2 border-b border-cad-border">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  Interruption Point (X-Ref)
                </div>
                <div className="font-semibold text-sm text-amber-400 font-mono">
                  {selectedIP.netName}
                </div>
              </div>
              <label className="block space-y-1">
                <span className="text-slate-400">Signal / Net Name</span>
                <input
                  value={selectedIP.netName}
                  onChange={(e) =>
                    updateInterruptionPoint(selectedIP.id, { netName: e.target.value })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                />
              </label>
            </>
          ) : page ? (
            <>
              <div className="pb-2 border-b border-cad-border">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  Page Properties
                </div>
                <div className="font-semibold text-sm text-cyan-400 font-mono">
                  {page.higherLevelFunction}
                  {page.mountingLocation}/{page.pageNumber}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-slate-400">Page Title</span>
                <input
                  value={page.title}
                  onChange={(e) => updatePage(page.id, { title: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 text-slate-100"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-slate-400">Function (=)</span>
                  <input
                    value={page.higherLevelFunction}
                    onChange={(e) =>
                      updatePage(page.id, { higherLevelFunction: e.target.value })
                    }
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Location (+)</span>
                  <input
                    value={page.mountingLocation}
                    onChange={(e) =>
                      updatePage(page.id, { mountingLocation: e.target.value })
                    }
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-slate-400">Sheet Size</span>
                <select
                  value={page.sheetSize}
                  onChange={(e) =>
                    updatePage(page.id, { sheetSize: e.target.value as 'A4' | 'A3' | 'A2' })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 text-slate-100"
                >
                  <option value="A4">A4 Landscape</option>
                  <option value="A3">A3 Landscape</option>
                  <option value="A2">A2 Landscape</option>
                </select>
              </label>
            </>
          ) : null}
        </div>
      )}
      <CreatePartModal open={createPartOpen} onClose={() => setCreatePartOpen(false)} />
    </aside>
  );
};
