import { describe, expect, it } from 'vitest';
import { createStarterProject } from '../../data/starterProject';
import { PanelDefinition, PlacedPanelComponent } from '../../types/schema';
import { checkPanelRules, inferCollisionClass } from './checks';
import { estimatePanelDuctFill } from './ductFill';
import {
  buildPanelPDFBytes,
  formatPanelSVG,
  generateCutoutListCSV,
  generatePanelCutoutDXF,
} from './manufacturing';

function makeTestPanel(): PanelDefinition {
  return {
    id: 'pan-test',
    name: 'Test Backplate',
    mountingLocation: '+CAB1',
    panelType: 'Backplate',
    widthMm: 600,
    heightMm: 800,
    scale: 5,
    gridMm: 10,
    rails: [
      { id: 'r1', railType: 'TS35x7.5', xMm: 50, yMm: 150, lengthMm: 500, orientation: 'horizontal' },
    ],
    ducts: [
      { id: 'd1', xMm: 50, yMm: 60, lengthMm: 500, widthMm: 40, orientation: 'horizontal' },
    ],
    lockedAreas: [],
    cutouts: [
      { id: 'c1', shape: 'rect', label: 'HMI', xMm: 100, yMm: 100, widthMm: 120, heightMm: 90 },
      { id: 'c2', shape: 'circle', label: 'PB1', xMm: 260, yMm: 140, widthMm: 22.5, heightMm: 22.5, diameterMm: 22.5 },
    ],
    placedComponents: [
      {
        id: 'pc1',
        deviceTag: '-Q1',
        partNumber: '3RV2011-1JA10',
        xMm: 80,
        yMm: 110,
        widthMm: 45,
        heightMm: 90,
        rotation: 0,
        snappedRailId: 'r1',
      },
      {
        id: 'pc2',
        deviceTag: '-K1',
        partNumber: '3RT2015-1BB41',
        xMm: 140,
        yMm: 110,
        widthMm: 45,
        heightMm: 60,
        rotation: 0,
        snappedRailId: 'r1',
      },
    ],
    dimensions: [],
  };
}

describe('panel checks, ductFill & manufacturing', () => {
  it('infers collision classes and flags EMC drive-to-signal proximity', () => {
    const drive: PlacedPanelComponent = {
      id: 'vfd1',
      deviceTag: '-U1',
      partNumber: 'VFD-1',
      xMm: 50,
      yMm: 100,
      widthMm: 100,
      heightMm: 150,
      rotation: 0,
    };
    const plc: PlacedPanelComponent = {
      id: 'plc1',
      deviceTag: '-A1',
      partNumber: 'PLC-1',
      xMm: 165,
      yMm: 100,
      widthMm: 90,
      heightMm: 100,
      rotation: 0,
    };

    const vfdPart = {
      partNumber: 'VFD-1',
      manufacturer: 'ABB',
      description: 'VFD Inverter Drive',
      category: 'Drives',
    };
    expect(inferCollisionClass(drive, vfdPart)).toBe('drive');
    expect(inferCollisionClass(plc)).toBe('signal');

    const panel = { ...makeTestPanel(), placedComponents: [drive, plc] };
    const issues = checkPanelRules(panel, [vfdPart], 50);
    expect(issues.some((i) => i.code === 'EMC_SPACING')).toBe(true);
  });

  it('estimates duct fill and wire lengths for placed schematic components', () => {
    const proj = createStarterProject();
    const panel = makeTestPanel();
    const report = estimatePanelDuctFill(panel, proj);

    expect(report.ducts).toHaveLength(1);
    expect(report.wireEstimates.length).toBeGreaterThan(0);
    expect(report.totalWireLengthMm).toBeGreaterThan(0);
  });

  it('generates cutout CSV, DXF, SVG, and non-empty PDF bytes', () => {
    const panel = makeTestPanel();
    const csv = generateCutoutListCSV(panel);
    expect(csv).toContain('HMI');
    expect(csv).toContain('22.5');

    const dxf = generatePanelCutoutDXF(panel);
    expect(dxf).toContain('CIRCLE');
    expect(dxf).toContain('CUTOUTS');

    const svg = formatPanelSVG(panel, []);
    expect(svg).toContain('<svg');
    expect(svg).toContain('-Q1');

    const pdf = buildPanelPDFBytes(panel, []);
    expect(pdf.byteLength).toBeGreaterThan(500);
  });
});
