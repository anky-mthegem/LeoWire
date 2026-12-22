import React, { useEffect, useState } from 'react';
import { Group, Image as KonvaImage, Line, Rect, Text } from 'react-konva';
import { Project, SchematicPage } from '../../types/schema';
import { useProjectStore } from '../../store/useProjectStore';
import {
  BORDER_MARGIN,
  SHEET_DIMENSIONS,
  TITLE_BLOCK_HEIGHT,
  ZONE_COLS,
  ZONE_ROWS,
} from '../../utils/geometry';
import { GRID_SIZE } from '../../data/symbolLibrary';

interface TitleBlockLayerProps {
  project: Project;
  page: SchematicPage;
  showGrid: boolean;
}

export const TitleBlockLayer: React.FC<TitleBlockLayerProps> = ({
  project,
  page,
  showGrid,
}) => {
  const theme = useProjectStore((s) => s.theme);
  const isLight = theme === 'light';
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let active = true;
    const img = new window.Image();
    img.onload = () => {
      if (active) setLogoImg(img);
    };
    img.src = './logo.png';
    return () => {
      active = false;
    };
  }, []);

  const sheetFill = isLight ? '#fcfbf9' : '#14171c';
  const sheetStroke = isLight ? '#d2d0ce' : '#2b313c';
  const gridMajor = isLight ? '#dedbd6' : '#1f2630';
  const gridMinor = isLight ? '#eceae6' : '#181c23';
  const frameStroke = isLight ? '#605e5c' : '#3b4252';
  const innerFrameStroke = isLight ? '#323130' : '#475569';
  const zoneTextFill = isLight ? '#605e5c' : '#64748b';
  const tbFill = isLight ? '#f3f2f1' : '#161a21';
  const tbPrimaryText = isLight ? '#201f1e' : '#e2e8f0';
  const tbSecondaryText = isLight ? '#323130' : '#cbd5e1';
  const tbMutedText = isLight ? '#605e5c' : '#94a3b8';
  const tbLabelText = isLight ? '#605e5c' : '#64748b';
  const tbBrandFill = isLight ? '#2b579a' : '#3b82f6';
  const tbDesignationFill = isLight ? '#0369a1' : '#22d3ee';

  const dims = SHEET_DIMENSIONS[page.sheetSize] || SHEET_DIMENSIONS.A3;
  const W = dims.width;
  const H = dims.height;
  const innerX = BORDER_MARGIN;
  const innerY = BORDER_MARGIN;
  const innerW = W - BORDER_MARGIN * 2;
  const innerH = H - BORDER_MARGIN * 2 - TITLE_BLOCK_HEIGHT;

  const colW = innerW / ZONE_COLS;
  const rowH = innerH / ZONE_ROWS.length;

  const gridLines: React.ReactNode[] = [];
  if (showGrid) {
    for (let x = innerX; x <= innerX + innerW; x += GRID_SIZE) {
      const isMajor = (x - innerX) % (GRID_SIZE * 5) === 0;
      gridLines.push(
        <Line
          key={`gx-${x}`}
          points={[x, innerY, x, innerY + innerH]}
          stroke={isMajor ? gridMajor : gridMinor}
          strokeWidth={1}
          listening={false}
        />
      );
    }
    for (let y = innerY; y <= innerY + innerH; y += GRID_SIZE) {
      const isMajor = (y - innerY) % (GRID_SIZE * 5) === 0;
      gridLines.push(
        <Line
          key={`gy-${y}`}
          points={[innerX, y, innerX + innerW, y]}
          stroke={isMajor ? gridMajor : gridMinor}
          strokeWidth={1}
          listening={false}
        />
      );
    }
  }

  const props = project.properties;
  const plotFrame = project.settings?.plotFrame;
  const clientDisplay = props?.customerCompany || project.client;
  const drawnDisplay = props?.drawnBy || project.author;
  const revDisplay = props?.revisionIndex || project.revision;
  const projectDisplay = props?.jobNumber ? `${project.name} [${props.jobNumber}]` : project.name;
  const sheetSubtitle = page.title || props?.description || '';
  const stdDisplay = props?.standardsApplied || `${project.standard} 60617`;
  const voltageParts = [props?.voltageSupply, props?.controlVoltage].filter(Boolean).join(' / ');
  const signOffs = [
    props?.checkedBy ? `CHK: ${props.checkedBy}` : '',
    props?.approvedBy ? `APP: ${props.approvedBy}` : '',
  ]
    .filter(Boolean)
    .join('  ');

  const tbY = H - BORDER_MARGIN - TITLE_BLOCK_HEIGHT;

  return (
    <Group listening={false}>
      {/* Sheet Background */}
      <Rect x={0} y={0} width={W} height={H} fill={sheetFill} stroke={sheetStroke} strokeWidth={2} />

      {/* Grid */}
      {gridLines}

      {/* Outer Frame */}
      <Rect
        x={16}
        y={16}
        width={W - 32}
        height={H - 32}
        stroke={frameStroke}
        strokeWidth={1.5}
      />

      {/* Drawing Area Frame */}
      <Rect
        x={innerX}
        y={innerY}
        width={innerW}
        height={innerH}
        stroke={innerFrameStroke}
        strokeWidth={1.5}
      />

      {/* Column Zone Markers (1..8) */}
      {Array.from({ length: ZONE_COLS }, (_, i) => {
        const cx = innerX + i * colW;
        return (
          <Group key={`col-${i}`}>
            {i > 0 && (
              <>
                <Line points={[cx, 16, cx, innerY]} stroke={frameStroke} strokeWidth={1} />
                <Line points={[cx, innerY + innerH, cx, innerY + innerH + 16]} stroke={frameStroke} strokeWidth={1} />
              </>
            )}
            <Text
              x={cx}
              y={21}
              width={colW}
              align="center"
              text={String(i + 1)}
              fontSize={11}
              fontFamily="JetBrains Mono, monospace"
              fill={zoneTextFill}
            />
          </Group>
        );
      })}

      {/* Row Zone Markers (A..F) */}
      {ZONE_ROWS.map((label, i) => {
        const ry = innerY + i * rowH;
        return (
          <Group key={`row-${label}`}>
            {i > 0 && (
              <>
                <Line points={[16, ry, innerX, ry]} stroke={frameStroke} strokeWidth={1} />
                <Line points={[innerX + innerW, ry, W - 16, ry]} stroke={frameStroke} strokeWidth={1} />
              </>
            )}
            <Text
              x={16}
              y={ry + rowH / 2 - 6}
              width={24}
              align="center"
              text={label}
              fontSize={11}
              fontFamily="JetBrains Mono, monospace"
              fill={zoneTextFill}
            />
            <Text
              x={W - 40}
              y={ry + rowH / 2 - 6}
              width={24}
              align="center"
              text={label}
              fontSize={11}
              fontFamily="JetBrains Mono, monospace"
              fill={zoneTextFill}
            />
          </Group>
        );
      })}

      {/* EPLAN-style Title Block */}
      <Rect
        x={innerX}
        y={tbY}
        width={innerW}
        height={TITLE_BLOCK_HEIGHT}
        fill={tbFill}
        stroke={innerFrameStroke}
        strokeWidth={1.5}
      />

      {/* Title block vertical dividers */}
      <Line points={[innerX + 260, tbY, innerX + 260, tbY + TITLE_BLOCK_HEIGHT]} stroke={frameStroke} strokeWidth={1} />
      <Line points={[innerX + 680, tbY, innerX + 680, tbY + TITLE_BLOCK_HEIGHT]} stroke={frameStroke} strokeWidth={1} />
      <Line points={[innerX + innerW - 260, tbY, innerX + innerW - 260, tbY + TITLE_BLOCK_HEIGHT]} stroke={frameStroke} strokeWidth={1} />
      <Line points={[innerX + 260, tbY + 40, innerX + innerW, tbY + 40]} stroke={frameStroke} strokeWidth={1} />

      {/* Title block contents */}
      {logoImg && (
        <KonvaImage image={logoImg} x={innerX + 10} y={tbY + 8} width={26} height={26} />
      )}
      <Text x={innerX + (logoImg ? 42 : 12)} y={tbY + 13} text="LEOWIRE CAD" fontSize={14} fontStyle="bold" fontFamily="JetBrains Mono, monospace" fill={tbBrandFill} />
      <Text x={innerX + 12} y={tbY + 38} text={`CLIENT: ${clientDisplay}`} fontSize={10} fill={tbMutedText} />
      <Text x={innerX + 12} y={tbY + 52} text={`DRAWN: ${drawnDisplay}   REV: ${revDisplay}`} fontSize={10} fill={tbLabelText} />
      {signOffs && (
        <Text x={innerX + 12} y={tbY + 65} text={signOffs} fontSize={9} fill={tbLabelText} />
      )}

      <Text x={innerX + 274} y={tbY + 10} text="PROJECT" fontSize={9} fill={tbLabelText} />
      <Text x={innerX + 274} y={tbY + 22} text={projectDisplay} fontSize={12} fontStyle="bold" fill={tbPrimaryText} />
      <Text x={innerX + 274} y={tbY + 46} text="SHEET TITLE" fontSize={9} fill={tbLabelText} />
      <Text x={innerX + 274} y={tbY + 58} text={sheetSubtitle} fontSize={11} fill={tbSecondaryText} />

      <Text x={innerX + 694} y={tbY + 10} text="DESIGNATION (EPLAN)" fontSize={9} fill={tbLabelText} />
      <Text x={innerX + 694} y={tbY + 22} text={`${page.higherLevelFunction}${page.mountingLocation}`} fontSize={12} fontStyle="bold" fontFamily="JetBrains Mono, monospace" fill={tbDesignationFill} />
      <Text x={innerX + 694} y={tbY + 46} text="STANDARD / VOLTAGE" fontSize={9} fill={tbLabelText} />
      <Text x={innerX + 694} y={tbY + 58} text={`${stdDisplay}${voltageParts ? ` • ${voltageParts}` : ''} • ${page.type}`} fontSize={10} fill={tbMutedText} />

      <Text x={innerX + innerW - 246} y={tbY + 10} text="SHEET" fontSize={9} fill={tbLabelText} />
      <Text x={innerX + innerW - 246} y={tbY + 22} text={`Page ${page.pageNumber} of ${project.pages.length}`} fontSize={12} fontStyle="bold" fill={tbPrimaryText} />
      <Text x={innerX + innerW - 246} y={tbY + 46} text="FORMAT / PLOT FRAME" fontSize={9} fill={tbLabelText} />
      <Text x={innerX + innerW - 246} y={tbY + 58} text={`${page.sheetSize}${plotFrame ? ` (${plotFrame})` : ` (${page.gridSpacing}px grid)`}`} fontSize={10} fill={tbMutedText} />
    </Group>
  );
};
