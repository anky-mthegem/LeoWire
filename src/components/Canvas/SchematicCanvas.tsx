import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Arc, Circle, Group, Layer, Line, Rect, Stage, Text } from 'react-konva';
import Konva from 'konva';
import { useProjectStore } from '../../store/useProjectStore';
import { SYMBOL_MAP } from '../../data/symbolLibrary';
import {
  dragWireSegment,
  findWireCrossings,
  getAllSymbolWorldPins,
  getZoneCoordinate,
  isPointOnSegment,
  orthogonalRoute,
  SHEET_DIMENSIONS,
  simplifyOrthogonalPoints,
  snapToGrid,
} from '../../utils/geometry';
import { resolveCanvasWireAppearance } from '../../core/routing/wireColor';
import { getCrossReferenceLabel, getDeviceContactImage } from '../../utils/engineering';
import { WirePoint } from '../../types/schema';
import { TitleBlockLayer } from './TitleBlockLayer';
import { SymbolRenderer } from './SymbolRenderer';

export const SchematicCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);

  const [size, setSize] = useState({ width: 900, height: 600 });
  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [snapTarget, setSnapTarget] = useState<{ x: number; y: number; label?: string } | null>(null);
  const [wireDraft, setWireDraft] = useState<WirePoint[]>([]);
  const [isPanning, setIsPanning] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [promptModal, setPromptModal] = useState<{
    kind: 'macroTag' | 'interruption' | 'text';
    x: number;
    y: number;
    value: string;
    macroData?: { macroId: string; variantId: string; partNumber?: string };
  } | null>(null);

  const {
    project,
    activePageId,
    activeTool,
    pendingSymbolDefId,
    pendingRotation,
    pendingMacro,
    selectedIds,
    showGrid,
    snapEnabled,
    zoom,
    pan,
    theme,
    setZoom,
    setPan,
    setCursorCoords,
    setSelectedIds,
    setActiveTool,
    setPendingSymbol,
    setPendingMacro,
    placeSymbol,
    placeMacro,
    moveSymbol,
    addWire,
    updateWire,
    addInterruptionPoint,
    updateInterruptionPoint,
    addAnnotation,
    updateAnnotation,
  } = useProjectStore();

  const page = useMemo(
    () => (project ? project.pages.find((p) => p.id === activePageId) || project.pages[0] : undefined),
    [project, activePageId]
  );

  const existingDeviceTags = useMemo(() => {
    if (!project) return [];
    return Array.from(
      new Set(project.pages.flatMap((pg) => pg.symbols.map((s) => s.deviceTag)).filter(Boolean))
    );
  }, [project]);

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setSize({
          width: Math.max(200, entry.contentRect.width),
          height: Math.max(200, entry.contentRect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Spacebar pan & Escape cancel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'Space' && activeTool !== 'place_symbol') {
        setSpaceDown(true);
      }
      if (e.key === 'Escape') {
        setWireDraft([]);
        setMarquee(null);
        setPendingSymbol(null);
        setPendingMacro(null);
        setActiveTool('select');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeTool, setActiveTool, setPendingSymbol]);

  // All snappable pins on current page
  const allPins = useMemo(() => {
    if (!page) return [];
    const pins: { x: number; y: number; label: string }[] = [];
    for (const sym of page.symbols) {
      for (const p of getAllSymbolWorldPins(sym)) {
        pins.push({ x: p.worldX, y: p.worldY, label: `${sym.deviceTag}:${p.label}` });
      }
    }
    for (const ip of page.interruptionPoints) {
      pins.push({ x: ip.x, y: ip.y, label: ip.netName });
    }
    return pins;
  }, [page]);

  // Compute T-junction dots automatically
  const tJunctions = useMemo(() => {
    if (!page) return [];
    const dots: { x: number; y: number; key: string }[] = [];
    const seen = new Set<string>();
    for (const w of page.wires) {
      if (w.points.length < 2) continue;
      const ends = [w.points[0], w.points[w.points.length - 1]];
      for (const pt of ends) {
        for (const other of page.wires) {
          if (other.id === w.id) continue;
          for (let i = 0; i < other.points.length - 1; i++) {
            const p1 = other.points[i];
            const p2 = other.points[i + 1];
            if (isPointOnSegment(pt.x, pt.y, p1.x, p1.y, p2.x, p2.y, 2)) {
              // Exclude exact endpoint-to-endpoint 1:1 continuation
              const atOtherEnd =
                (i === 0 && Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 2) ||
                (i === other.points.length - 2 && Math.hypot(pt.x - p2.x, pt.y - p2.y) <= 2);
              if (!atOtherEnd) {
                const key = `${pt.x},${pt.y}`;
                if (!seen.has(key)) {
                  seen.add(key);
                  dots.push({ x: pt.x, y: pt.y, key });
                }
              }
            }
          }
        }
      }
    }
    return dots;
  }, [page]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      if (!stage) return { x: 0, y: 0 };
      const rect = stage.container().getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - pan.x) / zoom,
        y: (sy - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  const resolveSnap = useCallback(
    (wx: number, wy: number) => {
      // Check pin proximity first (within 14px)
      let bestPin: { x: number; y: number; label: string } | null = null;
      let bestDist = 14;
      for (const p of allPins) {
        const d = Math.hypot(p.x - wx, p.y - wy);
        if (d < bestDist) {
          bestDist = d;
          bestPin = p;
        }
      }
      if (bestPin) {
        return { x: bestPin.x, y: bestPin.y, snap: bestPin };
      }
      const sx = snapEnabled ? snapToGrid(wx) : Math.round(wx);
      const sy = snapEnabled ? snapToGrid(wy) : Math.round(wy);
      return { x: sx, y: sy, snap: null };
    },
    [allPins, snapEnabled]
  );

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const scaleBy = 1.1;
    const oldScale = zoom;
    const newScale = Math.max(0.2, Math.min(3.0, e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy));

    const mousePointTo = {
      x: (pointer.x - pan.x) / oldScale,
      y: (pointer.y - pan.y) / oldScale,
    };

    setZoom(newScale);
    setPan({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const evt = e.evt;
    if (evt.button === 1 || (evt.button === 0 && spaceDown)) {
      setIsPanning(true);
      return;
    }

    if (evt.button === 2) {
      // Right-click cancels wire drawing
      if (wireDraft.length > 0) {
        setWireDraft([]);
      }
      return;
    }

    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const rawW = { x: (pointer.x - pan.x) / zoom, y: (pointer.y - pan.y) / zoom };
    const { x, y, snap } = resolveSnap(rawW.x, rawW.y);

    if (!page || page.locked) return;

    if (activeTool === 'place_symbol' && pendingMacro && project) {
      setPromptModal({
        kind: 'macroTag',
        x,
        y,
        value: pendingMacro.deviceTag || '-A1',
        macroData: {
          macroId: pendingMacro.macroId,
          variantId: pendingMacro.variantId,
          partNumber: pendingMacro.partNumber,
        },
      });
      return;
    }

    if (activeTool === 'place_symbol' && pendingSymbolDefId) {
      placeSymbol(pendingSymbolDefId, x, y, pendingRotation);
      return;
    }

    if (activeTool === 'interruption') {
      setPromptModal({
        kind: 'interruption',
        x,
        y,
        value: '+24VDC',
      });
      return;
    }

    if (activeTool === 'text') {
      setPromptModal({
        kind: 'text',
        x,
        y,
        value: 'Note',
      });
      return;
    }

    if (activeTool === 'wire') {
      if (wireDraft.length === 0) {
        setWireDraft([{ x, y }]);
      } else {
        const last = wireDraft[wireDraft.length - 1];
        const seg = orthogonalRoute(last.x, last.y, x, y, true);
        const nextPts = [...wireDraft, ...seg.slice(1)];

        // Finish wire if clicked on a pin, or on an existing wire segment, or double-click
        const hitsWire = page.wires.some((w) =>
          w.points.some((_, i) =>
            i < w.points.length - 1 &&
            isPointOnSegment(x, y, w.points[i].x, w.points[i].y, w.points[i + 1].x, w.points[i + 1].y, 6)
          )
        );
        if (snap || hitsWire || evt.detail >= 2) {
          const startPt = nextPts[0];
          const endPt = nextPts[nextPts.length - 1];
          const hitIp = page.interruptionPoints.find(
            (ip) =>
              (Math.abs(ip.x - startPt.x) <= 6 && Math.abs(ip.y - startPt.y) <= 6) ||
              (Math.abs(ip.x - endPt.x) <= 6 && Math.abs(ip.y - endPt.y) <= 6)
          );
          const hitExistingWire = page.wires.find((w) =>
            w.netName &&
            w.points.some(
              (_, i) =>
                i < w.points.length - 1 &&
                (isPointOnSegment(startPt.x, startPt.y, w.points[i].x, w.points[i].y, w.points[i + 1].x, w.points[i + 1].y, 6) ||
                  isPointOnSegment(endPt.x, endPt.y, w.points[i].x, w.points[i].y, w.points[i + 1].x, w.points[i + 1].y, 6))
            )
          );
          const pinNetCandidate = snap?.label?.split(':').pop()?.trim();
          const inferredNet =
            hitIp?.netName ||
            hitExistingWire?.netName ||
            (pinNetCandidate && /^(L1|L2|L3|N|PE|\+?24V(DC)?|0V(DC)?)$/i.test(pinNetCandidate)
              ? pinNetCandidate.toUpperCase()
              : '');
          addWire(nextPts, inferredNet);
          setWireDraft([]);
        } else {
          setWireDraft(nextPts);
        }
      }
      return;
    }

    // Select mode: if clicked empty stage, start marquee
    if (e.target === stage) {
      setSelectedIds([]);
      setMarquee({ x1: rawW.x, y1: rawW.y, x2: rawW.x, y2: rawW.y });
    }
  };

  const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const evt = e.evt;
    if (isPanning) {
      setPan({
        x: pan.x + evt.movementX,
        y: pan.y + evt.movementY,
      });
      return;
    }

    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const rawW = { x: (pointer.x - pan.x) / zoom, y: (pointer.y - pan.y) / zoom };
    const { x, y, snap } = resolveSnap(rawW.x, rawW.y);
    setCursorWorld({ x, y });
    setSnapTarget(snap);
    const nextZone = page ? getZoneCoordinate(page, x, y) : 'A1';
    setCursorCoords({ x, y, zone: nextZone });

    if (marquee) {
      setMarquee({ ...marquee, x2: rawW.x, y2: rawW.y });
    }
  };

  const handleMouseUp = () => {
    if (isPanning) {
      setIsPanning(false);
    }
    if (marquee) {
      const minX = Math.min(marquee.x1, marquee.x2);
      const maxX = Math.max(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const maxY = Math.max(marquee.y1, marquee.y2);

      if (page && (maxX - minX > 6 || maxY - minY > 6)) {
        const hits: string[] = [];
        for (const sym of page.symbols) {
          const def = SYMBOL_MAP[sym.symbolDefId];
          const w = def?.width || 40;
          const h = def?.height || 40;
          if (sym.x + w >= minX && sym.x <= maxX && sym.y + h >= minY && sym.y <= maxY) {
            hits.push(sym.id);
          }
        }
        for (const wire of page.wires) {
          if (wire.points.some((p) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY)) {
            hits.push(wire.id);
          }
        }
        for (const ip of page.interruptionPoints) {
          if (ip.x >= minX && ip.x <= maxX && ip.y >= minY && ip.y <= maxY) {
            hits.push(ip.id);
          }
        }
        setSelectedIds(hits);
      }
      setMarquee(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!page || page.locked) return;
    const macroJson = e.dataTransfer.getData('application/leowire-macro');
    if (macroJson) {
      try {
        const data = JSON.parse(macroJson) as { macroId: string; variantId: string; partNumber?: string };
        const world = screenToWorld(e.clientX, e.clientY);
        const { x, y } = resolveSnap(world.x, world.y);
        setPromptModal({
          kind: 'macroTag',
          x,
          y,
          value: '-A1',
          macroData: {
            macroId: data.macroId,
            variantId: data.variantId,
            partNumber: data.partNumber,
          },
        });
      } catch {
        // ignore malformed drag payload
      }
      return;
    }
    const partJson = e.dataTransfer.getData('application/leowire-part');
    if (partJson) {
      try {
        const data = JSON.parse(partJson) as {
          symbolDefId: string;
          partNumber?: string;
          technicalData?: string;
        };
        if (data.symbolDefId) {
          const world = screenToWorld(e.clientX, e.clientY);
          const { x, y } = resolveSnap(world.x, world.y);
          placeSymbol(data.symbolDefId, x, y, 0);
          const newId = useProjectStore.getState().selectedIds[0];
          if (newId && (data.partNumber || data.technicalData)) {
            useProjectStore.getState().updateSymbol(newId, {
              ...(data.partNumber ? { partNumber: data.partNumber } : {}),
              ...(data.technicalData ? { technicalData: data.technicalData } : {}),
            });
          }
        }
      } catch {
        // ignore malformed drag payload
      }
      return;
    }
    const symbolId = e.dataTransfer.getData('application/leowire-symbol');
    if (!symbolId) return;
    const world = screenToWorld(e.clientX, e.clientY);
    const { x, y } = resolveSnap(world.x, world.y);
    placeSymbol(symbolId, x, y, 0);
  };

  const pendingDef = pendingSymbolDefId ? SYMBOL_MAP[pendingSymbolDefId] : null;
  const activeMacroObj =
    pendingMacro && project
      ? (project.macros || []).find((m) => m.id === pendingMacro.macroId)
      : null;
  const activeMacroVariant = activeMacroObj
    ? activeMacroObj.variants.find((v) => v.id === pendingMacro?.variantId) ||
      activeMacroObj.variants[0]
    : null;
  const zone = page ? getZoneCoordinate(page, cursorWorld.x, cursorWorld.y) : 'A1';

  const wireCrossings = useMemo(
    () => (page ? findWireCrossings(page.wires) : []),
    [page]
  );

  // Wire preview points
  const previewWirePoints = useMemo(() => {
    if (wireDraft.length === 0) return [];
    const last = wireDraft[wireDraft.length - 1];
    const seg = orthogonalRoute(last.x, last.y, cursorWorld.x, cursorWorld.y, true);
    return [...wireDraft, ...seg.slice(1)].flatMap((p) => [p.x, p.y]);
  }, [wireDraft, cursorWorld]);

  if (!page) return null;

  if (!project || !page) return null;

  return (
    <div
      ref={containerRef}
      className={`relative flex-1 h-full overflow-hidden ${theme === 'light' ? 'bg-[#e8e6e3]' : 'bg-[#0d0f12]'}`}
      style={{
        cursor: isPanning || spaceDown ? 'grab' : activeTool === 'wire' || activeTool === 'place_symbol' ? 'crosshair' : 'default',
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        x={pan.x}
        y={pan.y}
        scaleX={zoom}
        scaleY={zoom}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        {/* 1. Sheet, Grid & Title Block Layer */}
        <Layer>
          <TitleBlockLayer project={project} page={page} showGrid={showGrid} />
        </Layer>

        {/* 2. Wires & T-Junctions Layer */}
        <Layer>
          {page.wires.map((wire) => {
            const isSel = selectedIds.includes(wire.id);
            const flatPts = wire.points.flatMap((p) => [p.x, p.y]);
            const appearance = resolveCanvasWireAppearance(wire, project.wireColorScheme, theme);
            const strokeColor = isSel ? '#22d3ee' : appearance.hex;
            const midIdx = Math.floor((wire.points.length - 1) / 2);
            const pA = wire.points[midIdx];
            const pB = wire.points[midIdx + 1] || pA;
            const mx = (pA.x + pB.x) / 2;
            const my = (pA.y + pB.y) / 2;

            return (
              <Group
                key={wire.id}
                onClick={(e) => {
                  e.cancelBubble = true;
                  if (e.evt.shiftKey) {
                    setSelectedIds(
                      isSel ? selectedIds.filter((id) => id !== wire.id) : [...selectedIds, wire.id]
                    );
                  } else {
                    setSelectedIds([wire.id]);
                  }
                }}
              >
                {/* Invisible wider hit line */}
                <Line points={flatPts} stroke="transparent" strokeWidth={10} />
                {!isSel && appearance.casingHex && (
                  <Line
                    points={flatPts}
                    stroke={appearance.casingHex}
                    strokeWidth={3.4}
                    lineJoin="round"
                    lineCap="round"
                  />
                )}
                <Line
                  points={flatPts}
                  stroke={strokeColor}
                  strokeWidth={isSel ? 2.6 : 1.8}
                  lineJoin="round"
                  lineCap="round"
                />
                {!isSel && appearance.stripeHex && (
                  <Line
                    points={flatPts}
                    stroke={appearance.stripeHex}
                    strokeWidth={1.8}
                    dash={[8, 8]}
                    lineJoin="round"
                    lineCap="butt"
                  />
                )}
                {(wire.wireNumber || wire.netName) && (
                  <Text
                    x={mx + 4}
                    y={my - 12}
                    text={wire.wireNumber || wire.netName}
                    fontSize={9}
                    fontFamily="JetBrains Mono, monospace"
                    fill={isSel ? '#22d3ee' : '#94a3b8'}
                  />
                )}
                {isSel &&
                  activeTool === 'select' &&
                  !page.locked &&
                  wire.points.slice(0, -1).map((a, segIdx) => {
                    const b = wire.points[segIdx + 1];
                    if (a.x === b.x && a.y === b.y) return null;
                    const isHoriz = a.y === b.y;
                    const sx = (a.x + b.x) / 2;
                    const sy = (a.y + b.y) / 2;
                    return (
                      <Rect
                        key={`seg-${wire.id}-${segIdx}`}
                        x={sx - 4}
                        y={sy - 4}
                        width={8}
                        height={8}
                        fill="#22d3ee"
                        stroke="#0f172a"
                        strokeWidth={1}
                        cornerRadius={1}
                        draggable
                        onClick={(e) => {
                          e.cancelBubble = true;
                        }}
                        onMouseEnter={(e) => {
                          const c = e.target.getStage()?.container();
                          if (c) c.style.cursor = isHoriz ? 'ns-resize' : 'ew-resize';
                        }}
                        onMouseLeave={(e) => {
                          const c = e.target.getStage()?.container();
                          if (c) c.style.cursor = '';
                        }}
                        onDragEnd={(e) => {
                          e.cancelBubble = true;
                          const dx = e.target.x() - (sx - 4);
                          const dy = e.target.y() - (sy - 4);
                          e.target.position({ x: sx - 4, y: sy - 4 });
                          const nextPoints = dragWireSegment(wire.points, segIdx, dx, dy);
                          updateWire(wire.id, { points: nextPoints });
                        }}
                      />
                    );
                  })}
                {isSel &&
                  activeTool === 'select' &&
                  !page.locked &&
                  wire.points.slice(1, -1).map((pt, idx) => {
                    const vIdx = idx + 1;
                    return (
                      <Circle
                        key={`vtx-${wire.id}-${vIdx}`}
                        x={pt.x}
                        y={pt.y}
                        radius={4.5}
                        fill="#f59e0b"
                        stroke="#0f172a"
                        strokeWidth={1}
                        draggable
                        onClick={(e) => {
                          e.cancelBubble = true;
                        }}
                        onMouseEnter={(e) => {
                          const c = e.target.getStage()?.container();
                          if (c) c.style.cursor = 'move';
                        }}
                        onMouseLeave={(e) => {
                          const c = e.target.getStage()?.container();
                          if (c) c.style.cursor = '';
                        }}
                        onDragEnd={(e) => {
                          e.cancelBubble = true;
                          const nx = snapToGrid(e.target.x());
                          const ny = snapToGrid(e.target.y());
                          e.target.position({ x: nx, y: ny });

                          const orig = wire.points;
                          const prev = orig[vIdx - 1];
                          const next = orig[vIdx + 1];
                          const out: WirePoint[] = [];

                          // Preserve start points up to prev
                          for (let k = 0; k < vIdx - 1; k++) out.push({ ...orig[k] });
                          if (prev.x === pt.x) {
                            if (vIdx - 1 > 0) {
                              out.push({ x: nx, y: prev.y });
                            } else {
                              out.push({ ...prev });
                              if (nx !== prev.x) out.push({ x: nx, y: prev.y });
                            }
                          } else {
                            if (vIdx - 1 > 0) {
                              out.push({ x: prev.x, y: ny });
                            } else {
                              out.push({ ...prev });
                              if (ny !== prev.y) out.push({ x: prev.x, y: ny });
                            }
                          }

                          out.push({ x: nx, y: ny });

                          if (next.x === pt.x) {
                            if (vIdx + 1 < orig.length - 1) {
                              out.push({ x: nx, y: next.y });
                            } else {
                              if (nx !== next.x) out.push({ x: nx, y: next.y });
                              out.push({ ...next });
                            }
                          } else {
                            if (vIdx + 1 < orig.length - 1) {
                              out.push({ x: next.x, y: ny });
                            } else {
                              if (ny !== next.y) out.push({ x: next.x, y: ny });
                              out.push({ ...next });
                            }
                          }
                          for (let k = vIdx + 2; k < orig.length; k++) out.push({ ...orig[k] });

                          updateWire(wire.id, { points: simplifyOrthogonalPoints(out) });
                        }}
                      />
                    );
                  })}
              </Group>
            );
          })}

          {/* Wire Crossover Jump Arcs */}
          {wireCrossings.map((crossing) => {
            const crossWire = page.wires.find((w) => w.id === crossing.wireId);
            const jumpColor = selectedIds.includes(crossing.wireId)
              ? '#22d3ee'
              : crossWire
              ? (() => {
                  const app = resolveCanvasWireAppearance(crossWire, project.wireColorScheme, theme);
                  return app.casingHex || app.hex;
                })()
              : '#e2e8f0';
            const sheetBg = theme === 'light' ? '#fcfbf9' : '#14171c';
            return (
              <Group
                key={`jump-${crossing.x}-${crossing.y}`}
                x={crossing.x}
                y={crossing.y}
                listening={false}
              >
                <Rect x={-6} y={-3} width={12} height={6} fill={sheetBg} />
                <Arc
                  innerRadius={5}
                  outerRadius={6.5}
                  angle={180}
                  rotation={180}
                  fill={jumpColor}
                />
              </Group>
            );
          })}

          {/* T-Node Junction Dots */}
          {tJunctions.map((dot) => (
            <Circle key={dot.key} x={dot.x} y={dot.y} radius={3.5} fill="#e2e8f0" listening={false} />
          ))}
        </Layer>

        {/* 3. Symbols Layer */}
        <Layer>
          {page.symbols.map((sym) => {
            const def = SYMBOL_MAP[sym.symbolDefId];
            if (!def) return null;
            const isSel = selectedIds.includes(sym.id);
            const contactImg = getDeviceContactImage(project, sym);

            return (
              <SymbolRenderer
                key={sym.id}
                symbol={sym}
                definition={def}
                selected={isSel}
                contactImage={contactImg}
                draggable={!page?.locked && activeTool === 'select'}
                onSelect={(e) => {
                  e.cancelBubble = true;
                  if (e.evt.shiftKey) {
                    setSelectedIds(
                      isSel ? selectedIds.filter((id) => id !== sym.id) : [...selectedIds, sym.id]
                    );
                  } else {
                    setSelectedIds([sym.id]);
                  }
                }}
                onDragEnd={(nx, ny) => moveSymbol(sym.id, nx, ny)}
              />
            );
          })}
        </Layer>

        {/* 4. Interruption Points & Text Annotations Layer */}
        <Layer>
          {page.interruptionPoints.map((ip) => {
            const isSel = selectedIds.includes(ip.id);
            const xref = getCrossReferenceLabel(project, page, ip);
            const color = isSel ? '#22d3ee' : '#f59e0b';
            return (
              <Group
                key={ip.id}
                x={ip.x}
                y={ip.y}
                draggable={!page?.locked && activeTool === 'select'}
                onClick={(e) => {
                  e.cancelBubble = true;
                  setSelectedIds([ip.id]);
                }}
                onDragEnd={(e) => {
                  const nx = snapEnabled ? snapToGrid(e.target.x()) : Math.round(e.target.x());
                  const ny = snapEnabled ? snapToGrid(e.target.y()) : Math.round(e.target.y());
                  e.target.position({ x: nx, y: ny });
                  updateInterruptionPoint(ip.id, { x: nx, y: ny });
                }}
              >
                <Line points={[-8, -6, 4, 0, -8, 6]} stroke={color} strokeWidth={1.8} />
                <Circle x={0} y={0} radius={2.5} fill={color} />
                <Text
                  x={10}
                  y={-12}
                  text={ip.netName}
                  fontSize={10}
                  fontStyle="bold"
                  fontFamily="JetBrains Mono, monospace"
                  fill={color}
                />
                <Text
                  x={10}
                  y={0}
                  text={xref}
                  fontSize={9}
                  fontFamily="JetBrains Mono, monospace"
                  fill="#94a3b8"
                />
              </Group>
            );
          })}

          {page.annotations.map((ann) => {
            const isSel = selectedIds.includes(ann.id);
            return (
              <Text
                key={ann.id}
                x={ann.x}
                y={ann.y}
                text={ann.text}
                fontSize={ann.fontSize}
                fontStyle="bold"
                fontFamily="Inter, sans-serif"
                fill={isSel ? '#22d3ee' : ann.color || '#cbd5e1'}
                draggable={!page?.locked && activeTool === 'select'}
                onClick={(e) => {
                  e.cancelBubble = true;
                  setSelectedIds([ann.id]);
                }}
                onDragEnd={(e) => {
                  const nx = snapEnabled ? snapToGrid(e.target.x()) : Math.round(e.target.x());
                  const ny = snapEnabled ? snapToGrid(e.target.y()) : Math.round(e.target.y());
                  e.target.position({ x: nx, y: ny });
                  updateAnnotation(ann.id, { x: nx, y: ny });
                }}
              />
            );
          })}
        </Layer>

        {/* 5. Interactive Overlay Layer (Snap Indicators, Wire Preview, Ghost Symbol, Marquee) */}
        <Layer listening={false}>
          {/* Snap square on connection points */}
          {snapTarget && (
            <Group x={snapTarget.x} y={snapTarget.y}>
              <Rect x={-5} y={-5} width={10} height={10} stroke="#22c55e" strokeWidth={1.5} />
            </Group>
          )}

          {/* Orthogonal Wire Preview */}
          {previewWirePoints.length >= 4 && (
            <Line
              points={previewWirePoints}
              stroke="#22d3ee"
              strokeWidth={1.8}
              dash={[5, 4]}
            />
          )}

          {/* Ghost Symbol Preview */}
          {activeTool === 'place_symbol' && pendingDef && (
            <SymbolRenderer
              definition={pendingDef}
              ghost
              x={cursorWorld.x}
              y={cursorWorld.y}
              rotation={pendingRotation}
            />
          )}

          {/* Ghost Macro Preview */}
          {activeTool === 'place_symbol' && activeMacroVariant && (
            <Group x={cursorWorld.x} y={cursorWorld.y} opacity={0.65}>
              <Rect
                x={0}
                y={0}
                width={activeMacroVariant.width * 20}
                height={activeMacroVariant.height * 20}
                stroke="#38bdf8"
                strokeWidth={1.5}
                dash={[6, 4]}
                fill="rgba(56, 189, 248, 0.08)"
              />
              {activeMacroVariant.symbols.map((entry, idx) => {
                const def = SYMBOL_MAP[entry.symbolDefId];
                if (!def) return null;
                return (
                  <SymbolRenderer
                    key={idx}
                    definition={def}
                    ghost
                    x={entry.offsetX}
                    y={entry.offsetY}
                    rotation={entry.rotation || 0}
                  />
                );
              })}
            </Group>
          )}

          {/* Rubber-band Selection Box */}
          {marquee && (
            <Rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="rgba(59, 130, 246, 0.12)"
              stroke="#3b82f6"
              strokeWidth={1}
              dash={[4, 3]}
            />
          )}
        </Layer>
      </Stage>

      {/* Minimal mode/lock pill (coordinates & zoom live in StatusBar) */}
      {(page?.locked || activeTool === 'wire' || (activeTool === 'place_symbol' && (activeMacroVariant || pendingDef))) && (
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 rounded border border-cad-border bg-cad-panel/90 px-2.5 py-1 text-[11px] font-mono text-slate-300 shadow">
          {page?.locked && (
            <span className="text-red-400 font-semibold">PAGE LOCKED (Released)</span>
          )}
          {activeTool === 'wire' && (
            <span className="text-emerald-400">WIRE MODE (Click pin/grid, Esc/Right-Click cancel)</span>
          )}
          {activeTool === 'place_symbol' && activeMacroVariant && (
            <span className="text-cyan-400">
              MACRO: {activeMacroVariant.name} [{activeMacroVariant.representationType}] (Tab: Variant • Shift+Tab: View • Esc: Cancel)
            </span>
          )}
          {activeTool === 'place_symbol' && pendingDef && (
            <span className="text-amber-400">PLACE: {pendingDef.name} (R = Rotate, Esc = Cancel)</span>
          )}
        </div>
      )}
      {/* In-app Prompt Modal (Electron-compatible replacement for window.prompt) */}
      {promptModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => {
            if (promptModal.kind !== 'macroTag') setActiveTool('select');
            setPromptModal(null);
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = promptModal.value.trim();
              if (promptModal.kind === 'macroTag' && promptModal.macroData) {
                placeMacro(
                  promptModal.macroData.macroId,
                  promptModal.macroData.variantId,
                  promptModal.x,
                  promptModal.y,
                  trimmed || undefined,
                  promptModal.macroData.partNumber
                );
              } else if (promptModal.kind === 'interruption') {
                if (trimmed) addInterruptionPoint(promptModal.x, promptModal.y, trimmed, 'R');
                setActiveTool('select');
              } else if (promptModal.kind === 'text') {
                if (trimmed) addAnnotation(promptModal.x, promptModal.y, trimmed);
                setActiveTool('select');
              }
              setPromptModal(null);
            }}
            className="w-80 bg-cad-panel border border-cad-border rounded-lg shadow-xl p-4 space-y-3 text-xs"
          >
            <div className="font-semibold text-slate-100">
              {promptModal.kind === 'macroTag'
                ? 'Assign Device Tag for Macro'
                : promptModal.kind === 'interruption'
                  ? 'Cross-Reference Net Name'
                  : 'Enter Annotation Text'}
            </div>

            {promptModal.kind === 'macroTag' && existingDeviceTags.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] text-slate-400">Existing Device Tags:</div>
                <div className="flex flex-wrap gap-1">
                  {existingDeviceTags.slice(0, 8).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setPromptModal({ ...promptModal, value: t })}
                      className="px-1.5 py-0.5 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border font-mono text-[10px] text-amber-400"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <input
              type="text"
              autoFocus
              value={promptModal.value}
              onChange={(e) => setPromptModal({ ...promptModal, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  if (promptModal.kind !== 'macroTag') setActiveTool('select');
                  setPromptModal(null);
                }
              }}
              placeholder={
                promptModal.kind === 'macroTag'
                  ? 'Leave blank for auto tag'
                  : promptModal.kind === 'interruption'
                    ? 'e.g. +24VDC, 0VDC, L1'
                    : 'Annotation text'
              }
              className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 text-slate-100 font-mono focus:outline-none focus:border-blue-500"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (promptModal.kind !== 'macroTag') setActiveTool('select');
                  setPromptModal(null);
                }}
                className="px-3 py-1 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
              >
                {promptModal.kind === 'macroTag' ? 'Place' : 'Insert'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
