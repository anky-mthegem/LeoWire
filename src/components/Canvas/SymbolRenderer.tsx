import React from 'react';
import { Arc, Circle, Group, Line, Rect, Text } from 'react-konva';
import { PlacedSymbol, SymbolDefinition, VectorPrimitive } from '../../types/schema';
import type { ContactImageEntry } from '../../utils/engineering';
import { useProjectStore } from '../../store/useProjectStore';

interface SymbolRendererProps {
  symbol?: PlacedSymbol;
  definition: SymbolDefinition;
  selected?: boolean;
  ghost?: boolean;
  contactImage?: ContactImageEntry[];
  x?: number;
  y?: number;
  rotation?: 0 | 90 | 180 | 270;
  mirrorX?: boolean;
  onSelect?: (e: any) => void;
  onDragEnd?: (x: number, y: number) => void;
  draggable?: boolean;
}

function renderPrimitive(p: VectorPrimitive, idx: number, defaultColor: string) {
  const stroke = p.color || defaultColor;
  const sw = p.type !== 'text' ? (p.strokeWidth ?? 1.5) : 1.5;

  switch (p.type) {
    case 'line':
      return (
        <Line
          key={idx}
          points={[p.x1, p.y1, p.x2, p.y2]}
          stroke={stroke}
          strokeWidth={sw}
          dash={p.dash}
          lineCap="round"
        />
      );
    case 'rect':
      return (
        <Rect
          key={idx}
          x={p.x}
          y={p.y}
          width={p.width}
          height={p.height}
          stroke={stroke}
          strokeWidth={sw}
          dash={p.dash}
          fill={p.fill}
        />
      );
    case 'circle':
      return (
        <Circle
          key={idx}
          x={p.x}
          y={p.y}
          radius={p.radius}
          stroke={stroke}
          strokeWidth={sw}
          fill={p.fill}
        />
      );
    case 'arc':
      return (
        <Arc
          key={idx}
          x={p.x}
          y={p.y}
          innerRadius={p.innerRadius}
          outerRadius={p.outerRadius}
          angle={p.angle}
          rotation={p.rotation || 0}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case 'polyline':
      return (
        <Line
          key={idx}
          points={p.points}
          stroke={stroke}
          strokeWidth={sw}
          closed={p.closed}
          fill={p.fill}
          lineJoin="round"
          lineCap="round"
        />
      );
    case 'text':
      return (
        <Text
          key={idx}
          x={p.align === 'center' ? p.x - 40 : p.x}
          y={p.y}
          width={p.align === 'center' ? 80 : undefined}
          align={p.align || 'left'}
          text={p.text}
          fontSize={p.fontSize || 11}
          fontFamily="JetBrains Mono, Consolas, monospace"
          fill={p.color || defaultColor}
        />
      );
  }
}

export const SymbolRenderer: React.FC<SymbolRendererProps> = ({
  symbol,
  definition,
  selected = false,
  ghost = false,
  contactImage = [],
  x,
  y,
  rotation,
  mirrorX,
  onSelect,
  onDragEnd,
  draggable = false,
}) => {
  const theme = useProjectStore((s) => s.theme);
  const isLight = theme === 'light';

  const posX = symbol ? symbol.x : x ?? 0;
  const posY = symbol ? symbol.y : y ?? 0;
  const rot = symbol ? symbol.rotation : rotation ?? 0;
  const mir = symbol ? !!symbol.mirrorX : !!mirrorX;

  const baseColor = ghost
    ? '#38bdf8'
    : selected
      ? isLight
        ? '#0284c7'
        : '#22d3ee'
      : isLight
        ? '#1e293b'
        : '#e2e8f0';

  return (
    <Group
      x={posX}
      y={posY}
      rotation={rot}
      scaleX={mir ? -1 : 1}
      offsetX={mir ? definition.width : 0}
      opacity={ghost ? 0.6 : 1}
      draggable={draggable}
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={(e) => {
        if (onDragEnd) {
          onDragEnd(e.target.x(), e.target.y());
        }
      }}
    >
      {/* Invisible hit box for easy selection */}
      <Rect
        x={0}
        y={0}
        width={definition.width}
        height={definition.height}
        fill="transparent"
        stroke={selected ? '#22d3ee' : undefined}
        strokeWidth={selected ? 1 : 0}
        dash={selected ? [4, 3] : undefined}
      />

      {/* Vector primitives */}
      {definition.primitives.map((p, idx) => renderPrimitive(p, idx, baseColor))}

      {/* Pin labels */}
      {definition.connectionPoints.map((pin) => {
        const label = symbol?.pinLabels[pin.id] || pin.label;
        return (
          <Group key={pin.id}>
            <Circle x={pin.x} y={pin.y} radius={2.2} fill={ghost ? '#38bdf8' : isLight ? '#475569' : '#64748b'} />
            <Text
              x={pin.x + (pin.direction === 'E' ? -18 : 4)}
              y={pin.y + (pin.direction === 'S' ? -12 : 2)}
              text={label}
              fontSize={9}
              fontFamily="JetBrains Mono, monospace"
              fill={isLight ? '#475569' : '#94a3b8'}
            />
          </Group>
        );
      })}

      {/* Device Tag & Technical Data (un-mirrored text) */}
      {symbol && (
        <Group scaleX={mir ? -1 : 1} x={mir ? definition.width : 0}>
          <Text
            x={definition.width + 4}
            y={8}
            text={symbol.deviceTag}
            fontSize={12}
            fontStyle="bold"
            fontFamily="JetBrains Mono, monospace"
            fill={selected ? (isLight ? '#0284c7' : '#22d3ee') : isLight ? '#b45309' : '#f59e0b'}
          />
          {symbol.technicalData && (
            <Text
              x={definition.width + 4}
              y={23}
              text={symbol.technicalData}
              fontSize={9}
              fontFamily="Inter, sans-serif"
              fill={isLight ? '#475569' : '#94a3b8'}
            />
          )}
          {symbol.functionText && (
            <Text
              x={definition.width + 4}
              y={35}
              text={symbol.functionText}
              fontSize={9}
              fontFamily="Inter, sans-serif"
              fill={isLight ? '#64748b' : '#64748b'}
            />
          )}
          {contactImage.length > 0 && (
            <Group x={definition.width + 4} y={48}>
              {contactImage.map((ci, idx) => (
                <Text
                  key={`${ci.pins}-${idx}`}
                  x={0}
                  y={idx * 11}
                  text={`${ci.pins} (${ci.type}) ${ci.location}`}
                  fontSize={8.5}
                  fontFamily="JetBrains Mono, monospace"
                  fill={isLight ? '#0284c7' : '#38bdf8'}
                />
              ))}
            </Group>
          )}
        </Group>
      )}
    </Group>
  );
};
