import React, { useMemo, useState } from 'react';
import { Box, FileUp, Plus, Trash2, X } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { GRID_SIZE, SYMBOL_MAP } from '../../data/symbolLibrary';
import { parseDxfToPrimitives } from '../../core/importers/dxfPart';
import type {
  ConnectionPoint,
  MacroDefinition,
  PartRecord,
  PinDirection,
  PinType,
  SymbolCategory,
  SymbolDefinition,
  VectorPrimitive,
} from '../../types/schema';

export interface CreatePartModalProps {
  open: boolean;
  onClose: () => void;
}

interface PinDraft {
  id: string;
  label: string;
  side: PinDirection;
  type: PinType;
}

const PART_CATEGORIES: SymbolCategory[] = [
  'Coils & Relays',
  'Breakers & Fuses',
  'Power',
  'Contacts',
  'Pushbuttons & Switches',
  'Motors',
  'Terminals',
  'PLC I/O',
];

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function distributePositions(count: number, spanGrid: number): number[] {
  if (count <= 0) return [];
  const positions: number[] = [];
  for (let i = 0; i < count; i++) {
    const gridIdx = Math.round(((i + 1) / (count + 1)) * spanGrid);
    positions.push(gridIdx * GRID_SIZE);
  }
  return positions;
}

function buildCustomSymbolGeometry(opts: {
  partNumber: string;
  widthGrid: number;
  heightGrid: number;
  pins: PinDraft[];
  dxfGeometry: { primitives: VectorPrimitive[]; width: number; height: number } | null;
}): {
  primitives: VectorPrimitive[];
  connectionPoints: ConnectionPoint[];
  width: number;
  height: number;
} {
  const { partNumber, widthGrid, heightGrid, pins, dxfGeometry } = opts;

  const pinsN = pins.filter((p) => p.side === 'N');
  const pinsS = pins.filter((p) => p.side === 'S');
  const pinsE = pins.filter((p) => p.side === 'E');
  const pinsW = pins.filter((p) => p.side === 'W');

  const connectionPoints: ConnectionPoint[] = [];

  if (dxfGeometry) {
    const primitives: VectorPrimitive[] = [...dxfGeometry.primitives];
    const w = Math.max(GRID_SIZE * 2, dxfGeometry.width);
    const h = Math.max(GRID_SIZE * 2, dxfGeometry.height);
    const wGrid = Math.max(2, Math.round(w / GRID_SIZE));
    const hGrid = Math.max(2, Math.round(h / GRID_SIZE));

    const posN = distributePositions(pinsN.length, wGrid);
    pinsN.forEach((p, idx) => {
      connectionPoints.push({
        id: p.id,
        label: p.label || `P${idx + 1}`,
        x: posN[idx],
        y: 0,
        direction: 'N',
        type: p.type,
      });
    });

    const posS = distributePositions(pinsS.length, wGrid);
    pinsS.forEach((p, idx) => {
      connectionPoints.push({
        id: p.id,
        label: p.label || `P${idx + 1}`,
        x: posS[idx],
        y: h,
        direction: 'S',
        type: p.type,
      });
    });

    const posW = distributePositions(pinsW.length, hGrid);
    pinsW.forEach((p, idx) => {
      connectionPoints.push({
        id: p.id,
        label: p.label || `P${idx + 1}`,
        x: 0,
        y: posW[idx],
        direction: 'W',
        type: p.type,
      });
    });

    const posE = distributePositions(pinsE.length, hGrid);
    pinsE.forEach((p, idx) => {
      connectionPoints.push({
        id: p.id,
        label: p.label || `P${idx + 1}`,
        x: w,
        y: posE[idx],
        direction: 'E',
        type: p.type,
      });
    });

    return { primitives, connectionPoints, width: w, height: h };
  }

  // Rectangular box generator
  const effWGrid = Math.max(2, widthGrid, pinsN.length + 1, pinsS.length + 1);
  const effHGrid = Math.max(2, heightGrid, pinsE.length + 1, pinsW.length + 1);

  const padL = pinsW.length > 0 ? GRID_SIZE : 0;
  const padR = pinsE.length > 0 ? GRID_SIZE : 0;
  const padT = pinsN.length > 0 ? GRID_SIZE : 0;
  const padB = pinsS.length > 0 ? GRID_SIZE : 0;

  const boxW = effWGrid * GRID_SIZE;
  const boxH = effHGrid * GRID_SIZE;
  const totalW = boxW + padL + padR;
  const totalH = boxH + padT + padB;

  const primitives: VectorPrimitive[] = [
    {
      type: 'rect',
      x: padL,
      y: padT,
      width: boxW,
      height: boxH,
      strokeWidth: 1.5,
      fill: '#1e293b',
    },
    {
      type: 'text',
      x: padL + boxW / 2,
      y: padT + boxH / 2 - 5,
      text: (partNumber || 'CUSTOM').slice(0, 16),
      fontSize: 10,
      align: 'center',
      color: '#e2e8f0',
    },
  ];

  const pinColor = (t: PinType) => (t === 'pe' ? '#22c55e' : undefined);

  const posN = distributePositions(pinsN.length, effWGrid);
  pinsN.forEach((p, idx) => {
    const px = padL + posN[idx];
    const lbl = p.label || `N${idx + 1}`;
    primitives.push({
      type: 'line',
      x1: px,
      y1: 0,
      x2: px,
      y2: padT,
      strokeWidth: 1.5,
      color: pinColor(p.type),
    });
    primitives.push({
      type: 'text',
      x: px,
      y: padT + 4,
      text: lbl,
      fontSize: 8,
      align: 'center',
      color: '#94a3b8',
    });
    connectionPoints.push({
      id: p.id,
      label: lbl,
      x: px,
      y: 0,
      direction: 'N',
      type: p.type,
    });
  });

  const posS = distributePositions(pinsS.length, effWGrid);
  pinsS.forEach((p, idx) => {
    const px = padL + posS[idx];
    const lbl = p.label || `S${idx + 1}`;
    primitives.push({
      type: 'line',
      x1: px,
      y1: padT + boxH,
      x2: px,
      y2: totalH,
      strokeWidth: 1.5,
      color: pinColor(p.type),
    });
    primitives.push({
      type: 'text',
      x: px,
      y: padT + boxH - 12,
      text: lbl,
      fontSize: 8,
      align: 'center',
      color: '#94a3b8',
    });
    connectionPoints.push({
      id: p.id,
      label: lbl,
      x: px,
      y: totalH,
      direction: 'S',
      type: p.type,
    });
  });

  const posW = distributePositions(pinsW.length, effHGrid);
  pinsW.forEach((p, idx) => {
    const py = padT + posW[idx];
    const lbl = p.label || `W${idx + 1}`;
    primitives.push({
      type: 'line',
      x1: 0,
      y1: py,
      x2: padL,
      y2: py,
      strokeWidth: 1.5,
      color: pinColor(p.type),
    });
    primitives.push({
      type: 'text',
      x: padL + 4,
      y: py - 4,
      text: lbl,
      fontSize: 8,
      align: 'left',
      color: '#94a3b8',
    });
    connectionPoints.push({
      id: p.id,
      label: lbl,
      x: 0,
      y: py,
      direction: 'W',
      type: p.type,
    });
  });

  const posE = distributePositions(pinsE.length, effHGrid);
  pinsE.forEach((p, idx) => {
    const py = padT + posE[idx];
    const lbl = p.label || `E${idx + 1}`;
    primitives.push({
      type: 'line',
      x1: padL + boxW,
      y1: py,
      x2: totalW,
      y2: py,
      strokeWidth: 1.5,
      color: pinColor(p.type),
    });
    primitives.push({
      type: 'text',
      x: padL + boxW - 4,
      y: py - 4,
      text: lbl,
      fontSize: 8,
      align: 'right',
      color: '#94a3b8',
    });
    connectionPoints.push({
      id: p.id,
      label: lbl,
      x: totalW,
      y: py,
      direction: 'E',
      type: p.type,
    });
  });

  return { primitives, connectionPoints, width: totalW, height: totalH };
}

export const CreatePartModal: React.FC<CreatePartModalProps> = ({ open, onClose }) => {
  const projectStandard = useProjectStore((s) => s.project?.standard || 'IEC');

  const [partNumber, setPartNumber] = useState('CUSTOM-001');
  const [manufacturer, setManufacturer] = useState('Custom');
  const [description, setDescription] = useState('Custom Control Module 24VDC');
  const [category, setCategory] = useState<SymbolCategory>('Coils & Relays');
  const [widthMm, setWidthMm] = useState(45);
  const [heightMm, setHeightMm] = useState(80);
  const [depthMm, setDepthMm] = useState(70);

  const [widthGrid, setWidthGrid] = useState(4);
  const [heightGrid, setHeightGrid] = useState(4);
  const [pins, setPins] = useState<PinDraft[]>([
    { id: 'pin-1', label: 'A1', side: 'N', type: 'control' },
    { id: 'pin-2', label: 'A2', side: 'S', type: 'control' },
  ]);

  const [dxfGeometry, setDxfGeometry] = useState<{
    primitives: VectorPrimitive[];
    width: number;
    height: number;
    fileName: string;
  } | null>(null);
  const [dxfError, setDxfError] = useState<string | null>(null);

  const preview = useMemo(
    () =>
      buildCustomSymbolGeometry({
        partNumber,
        widthGrid,
        heightGrid,
        pins,
        dxfGeometry,
      }),
    [partNumber, widthGrid, heightGrid, pins, dxfGeometry]
  );

  if (!open) return null;

  const handleAddPin = () => {
    const nextNum = pins.length + 1;
    setPins((prev) => [
      ...prev,
      { id: uid('pin'), label: String(nextNum), side: 'S', type: 'signal' },
    ]);
  };

  const handleRemovePin = (id: string) => {
    setPins((prev) => prev.filter((p) => p.id !== id));
  };

  const handleUpdatePin = (id: string, patch: Partial<PinDraft>) => {
    setPins((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleDxfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDxfError(null);
    try {
      const text = await file.text();
      const parsed = parseDxfToPrimitives(text);
      if (parsed.primitives.length === 0) {
        setDxfError('No supported entities (LINE, LWPOLYLINE, POLYLINE, CIRCLE, ARC, TEXT) found in DXF.');
        return;
      }
      setDxfGeometry({
        primitives: parsed.primitives,
        width: parsed.width,
        height: parsed.height,
        fileName: file.name,
      });
    } catch (err) {
      setDxfError((err as Error).message || 'Failed to parse DXF file.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pn = partNumber.trim();
    if (!pn) return;

    const slug = pn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'part';
    const suffix = Math.random().toString(36).slice(2, 6);
    const symbolDefId = `custom-sym-${slug}-${suffix}`;
    const macroId = `macro-custom-${slug}-${suffix}`;

    const prefix =
      category === 'Power'
        ? 'G'
        : category === 'Breakers & Fuses'
        ? 'Q'
        : category === 'Motors'
        ? 'M'
        : category === 'Terminals'
        ? 'X'
        : category === 'PLC I/O'
        ? 'A'
        : 'K';

    const symbolDef: SymbolDefinition = {
      id: symbolDefId,
      code: `CUSTOM-${pn.toUpperCase()}`,
      name: description.trim() || pn,
      category,
      standard: projectStandard,
      prefix,
      width: preview.width,
      height: preview.height,
      defaultPartNumber: pn,
      defaultTechnicalData: `${widthMm}x${heightMm}x${depthMm}mm`,
      primitives: preview.primitives,
      connectionPoints: preview.connectionPoints,
    };

    SYMBOL_MAP[symbolDef.id] = symbolDef;

    const macro: MacroDefinition = {
      id: macroId,
      name: `${pn} — ${description.trim() || 'Custom Part'}`,
      manufacturer: manufacturer.trim() || 'Custom',
      category,
      defaultVariantId: 'var-main',
      variants: [
        {
          id: 'var-main',
          name: dxfGeometry ? 'DXF Custom View' : 'Custom Box View',
          representationType: 'MultiLine',
          width: Math.max(1, Math.round(preview.width / GRID_SIZE)),
          height: Math.max(1, Math.round(preview.height / GRID_SIZE)),
          symbols: [
            {
              symbolDefId: symbolDef.id,
              offsetX: 0,
              offsetY: 0,
              functionText: description.trim() || pn,
              technicalData: `${widthMm}x${heightMm}x${depthMm}mm`,
            },
          ],
        },
      ],
    };

    const partRecord: PartRecord = {
      partNumber: pn,
      manufacturer: manufacturer.trim() || 'Custom',
      description: description.trim() || pn,
      category,
      macroId: macro.id,
      dimensionsMm: {
        w: Number(widthMm) || 45,
        h: Number(heightMm) || 80,
        d: Number(depthMm) || 70,
      },
    };

    useProjectStore.setState((s) => {
      if (!s.project) return s;
      const existingParts = s.project.partsDatabase.filter(
        (p) => p.partNumber !== partRecord.partNumber
      );
      const existingMacros = (s.project.macros || []).filter((m) => m.id !== macro.id);
      return {
        project: {
          ...s.project,
          partsDatabase: [partRecord, ...existingParts],
          macros: [macro, ...existingMacros],
          updatedAt: new Date().toISOString(),
        },
        pendingMacro: {
          macroId: macro.id,
          variantId: macro.defaultVariantId,
          partNumber: partRecord.partNumber,
        },
        activeTool: 'place_symbol',
      };
    });

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-cad-panel border border-cad-border rounded-lg p-4 shadow-2xl space-y-4 text-xs"
      >
        <div className="flex items-center justify-between border-b border-cad-border pb-2">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
            <Box className="w-4 h-4 text-cyan-400" />
            <span>Create Custom Part &amp; Symbol</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Metadata */}
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-slate-400">Part Number *</span>
            <input
              value={partNumber}
              onChange={(e) => setPartNumber(e.target.value)}
              required
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-400">Manufacturer</span>
            <input
              value={manufacturer}
              onChange={(e) => setManufacturer(e.target.value)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-slate-400">Description</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-400">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SymbolCategory)}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
            >
              {PART_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Dimensions */}
        <div className="grid grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-slate-400">Width (mm)</span>
            <input
              type="number"
              min={1}
              value={widthMm}
              onChange={(e) => setWidthMm(Number(e.target.value))}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-400">Height (mm)</span>
            <input
              type="number"
              min={1}
              value={heightMm}
              onChange={(e) => setHeightMm(Number(e.target.value))}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-400">Depth (mm)</span>
            <input
              type="number"
              min={1}
              value={depthMm}
              onChange={(e) => setDepthMm(Number(e.target.value))}
              className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
            />
          </label>
        </div>

        {/* Drawing & Preview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-cad-border">
          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Symbol Drawing
            </div>

            {/* DXF Import */}
            <div className="p-2 rounded bg-cad-bg border border-cad-border space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 cursor-pointer font-medium">
                  <FileUp className="w-3.5 h-3.5" />
                  <span>Import DXF for Part Drawing</span>
                  <input
                    type="file"
                    accept=".dxf"
                    onChange={handleDxfUpload}
                    className="hidden"
                  />
                </label>
                {dxfGeometry && (
                  <button
                    type="button"
                    onClick={() => {
                      setDxfGeometry(null);
                      setDxfError(null);
                    }}
                    className="text-[10px] text-slate-400 hover:text-red-400"
                  >
                    Use Box
                  </button>
                )}
              </div>
              {dxfGeometry && (
                <div className="text-[10px] text-emerald-400 font-mono truncate">
                  DXF: {dxfGeometry.fileName} ({dxfGeometry.primitives.length} entities)
                </div>
              )}
              {dxfError && <div className="text-[10px] text-red-400">{dxfError}</div>}
            </div>

            {!dxfGeometry && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-slate-400">Box Width (grid)</span>
                  <input
                    type="number"
                    min={2}
                    max={16}
                    value={widthGrid}
                    onChange={(e) => setWidthGrid(Math.max(2, Number(e.target.value)))}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Box Height (grid)</span>
                  <input
                    type="number"
                    min={2}
                    max={16}
                    value={heightGrid}
                    onChange={(e) => setHeightGrid(Math.max(2, Number(e.target.value)))}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Live SVG Preview */}
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Preview ({preview.width}x{preview.height}px)
            </div>
            <div className="h-36 bg-cad-bg border border-cad-border rounded flex items-center justify-center p-2">
              <svg
                viewBox={`-10 -10 ${preview.width + 20} ${preview.height + 20}`}
                className="max-w-full max-h-full"
              >
                {preview.primitives.map((p, idx) => {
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
                        strokeWidth={p.strokeWidth ?? 1.5}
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
                        strokeWidth={p.strokeWidth ?? 1.5}
                        fill={p.fill || 'none'}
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
                        strokeWidth={p.strokeWidth ?? 1.5}
                        fill={p.fill || 'none'}
                      />
                    );
                  }
                  if (p.type === 'polyline') {
                    const pts: string[] = [];
                    for (let i = 0; i < p.points.length; i += 2) {
                      pts.push(`${p.points[i]},${p.points[i + 1]}`);
                    }
                    return p.closed ? (
                      <polygon
                        key={idx}
                        points={pts.join(' ')}
                        stroke={stroke}
                        strokeWidth={p.strokeWidth ?? 1.5}
                        fill={p.fill || 'none'}
                      />
                    ) : (
                      <polyline
                        key={idx}
                        points={pts.join(' ')}
                        stroke={stroke}
                        strokeWidth={p.strokeWidth ?? 1.5}
                        fill="none"
                      />
                    );
                  }
                  if (p.type === 'text') {
                    return (
                      <text
                        key={idx}
                        x={p.x}
                        y={p.y + (p.fontSize || 10)}
                        fontSize={p.fontSize || 10}
                        fill={p.color || '#e2e8f0'}
                        textAnchor={
                          p.align === 'center' ? 'middle' : p.align === 'right' ? 'end' : 'start'
                        }
                      >
                        {p.text}
                      </text>
                    );
                  }
                  return null;
                })}
                {preview.connectionPoints.map((cp) => (
                  <circle
                    key={cp.id}
                    cx={cp.x}
                    cy={cp.y}
                    r={2.5}
                    fill={cp.type === 'pe' ? '#22c55e' : '#38bdf8'}
                  />
                ))}
              </svg>
            </div>
          </div>
        </div>

        {/* Dynamic Pin Editor */}
        <div className="space-y-2 pt-2 border-t border-cad-border">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pins ({pins.length})
            </span>
            <button
              type="button"
              onClick={handleAddPin}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-[11px]"
            >
              <Plus className="w-3 h-3" />
              <span>Add Pin</span>
            </button>
          </div>

          <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
            {pins.map((pin) => (
              <div key={pin.id} className="grid grid-cols-12 gap-1.5 items-center">
                <input
                  value={pin.label}
                  onChange={(e) => handleUpdatePin(pin.id, { label: e.target.value })}
                  placeholder="Label (1, A1...)"
                  className="col-span-5 bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                />
                <select
                  value={pin.side}
                  onChange={(e) =>
                    handleUpdatePin(pin.id, { side: e.target.value as PinDirection })
                  }
                  className="col-span-3 bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-100"
                >
                  <option value="N">Top (N)</option>
                  <option value="S">Bottom (S)</option>
                  <option value="W">Left (W)</option>
                  <option value="E">Right (E)</option>
                </select>
                <select
                  value={pin.type}
                  onChange={(e) => handleUpdatePin(pin.id, { type: e.target.value as PinType })}
                  className="col-span-3 bg-cad-bg border border-cad-border rounded px-1.5 py-1 text-slate-100"
                >
                  <option value="power">power</option>
                  <option value="control">control</option>
                  <option value="signal">signal</option>
                  <option value="pe">pe</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleRemovePin(pin.id)}
                  className="col-span-1 flex items-center justify-center p-1 text-slate-400 hover:text-red-400"
                  title="Remove pin"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-cad-border">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-cad-border text-slate-300 hover:bg-cad-hover"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            Save Custom Part
          </button>
        </div>
      </form>
    </div>
  );
};
