import { describe, expect, it } from 'vitest';
import {
  alignComponents,
  snapToDinRail,
  snapToNeighborEdge,
} from './snapping';
import { checkPanelRules } from './checks';
import { estimatePanelDuctFill } from './ductFill';
import {
  formatPanelSVG,
  generateCutoutListCSV,
  generatePanelCutoutDXF,
} from './manufacturing';
import { createStarterProject } from '../../data/starterProject';
import { PanelDefinition, PlacedPanelComponent } from '../../types/schema';

describe('2D Panel Builder Tier 1 & Tier 2', () => {
  it('supports asymmetric railClipOffsetMm and 4mm flush neighbor snapping', () => {
    const rails = [
      { id: 'r1', railType: 'TS35x7.5' as const, xMm: 50, yMm: 150, lengthMm: 500, orientation: 'horizontal' as const },
    ];
    const snapped = snapToDinRail(100, 90, 40, 100, rails, 20, 64);
    expect(snapped.snappedRailId).toBe('r1');
    expect(snapped.yMm).toBe(150 - 64);

    const neighbor: PlacedPanelComponent = {
      id: 'c1',
      deviceTag: '-Q1',
      partNumber: '3RV2011',
      xMm: 100,
      yMm: 100,
      widthMm: 45,
      heightMm: 90,
      rotation: 0,
    };
    const snappedX = snapToNeighborEdge(148, 100, 40, 90, 'c2', [neighbor], 4);
    expect(snappedX).toBe(145);
  });

  it('aligns and distributes components', () => {
    const comps: PlacedPanelComponent[] = [
      { id: 'a', deviceTag: '-Q1', partNumber: 'P1', xMm: 50, yMm: 100, widthMm: 40, heightMm: 80, rotation: 0 },
      { id: 'b', deviceTag: '-K1', partNumber: 'P2', xMm: 200, yMm: 120, widthMm: 40, heightMm: 80, rotation: 0 },
    ];
    const aligned = alignComponents(comps, ['a', 'b'], 'top');
    expect(aligned[0].yMm).toBe(100);
    expect(aligned[1].yMm).toBe(100);
  });

  it('flags EMC spacing violations between drive and signal devices', () => {
    const panel: PanelDefinition = {
      id: 'p1',
      name: 'Main',
      mountingLocation: '+CAB1',
      panelType: 'Backplate',
      widthMm: 600,
      heightMm: 800,
      scale: 5,
      gridMm: 10,
      rails: [],
      ducts: [],
      lockedAreas: [],
      cutouts: [],
      dimensions: [],
      placedComponents: [
        { id: 'c1', deviceTag: '-U1', partNumber: 'VFD-1', xMm: 100, yMm: 100, widthMm: 80, heightMm: 120, rotation: 0 },
        { id: 'c2', deviceTag: '-A1', partNumber: '6ES7214-1AG40-0XB0', xMm: 200, yMm: 100, widthMm: 110, heightMm: 100, rotation: 0 },
      ],
    };
    const issues = checkPanelRules(panel, [
      { partNumber: 'VFD-1', manufacturer: 'Siemens', description: 'VFD Drive', category: 'Drives', collisionClass: 'drive' },
      { partNumber: '6ES7214-1AG40-0XB0', manufacturer: 'Siemens', description: 'PLC', category: 'PLC I/O', collisionClass: 'signal' },
    ]);
    expect(issues.some((i) => i.code === 'EMC_SPACING')).toBe(true);
  });

  it('estimates duct fill % and wire cut lengths from schematic', () => {
    const project = createStarterProject();
    const panel = project.panels![0];
    panel.placedComponents = [
      { id: 'c1', deviceTag: '-Q1', partNumber: '3RV2011-1JA10', xMm: 80, yMm: 140, widthMm: 45, heightMm: 90, rotation: 0 },
      { id: 'c2', deviceTag: '-K1', partNumber: '3RT2016-1BB41', xMm: 160, yMm: 140, widthMm: 45, heightMm: 85, rotation: 0 },
    ];
    const report = estimatePanelDuctFill(panel, project);
    expect(report.wireEstimates.length).toBeGreaterThan(0);
    expect(report.totalWireLengthMm).toBeGreaterThan(0);
    expect(report.ducts[0].fillPercent).toBeGreaterThan(0);
  });

  it('exports cutouts CSV, DXF, and XML-escaped Panel SVG', () => {
    const panel: PanelDefinition = {
      id: 'p1',
      name: 'Door <Main>',
      mountingLocation: '+CAB1',
      panelType: 'Door',
      widthMm: 500,
      heightMm: 700,
      scale: 5,
      gridMm: 10,
      rails: [],
      ducts: [],
      lockedAreas: [],
      cutouts: [
        { id: 'cut1', shape: 'circle', label: 'E-Stop', xMm: 100, yMm: 200, widthMm: 23, heightMm: 23, diameterMm: 22.5 },
      ],
      dimensions: [],
      placedComponents: [],
    };
    const csv = generateCutoutListCSV(panel);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('E-Stop');

    const dxf = generatePanelCutoutDXF(panel);
    expect(dxf).toContain('CIRCLE');
    expect(dxf).toContain('CUTOUTS');

    const svg = formatPanelSVG(panel, []);
    expect(svg).toContain('Door &lt;Main&gt;');
  });
});
