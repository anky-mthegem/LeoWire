import { describe, expect, it } from 'vitest';
import { assignSequentialLegend, generatePanelLegendRows } from './legend';
import { formatCutListCSV, generatePanelCutList } from './cutList';
import { PanelDefinition, PlacedPanelComponent } from '../../types/schema';

describe('panel legend & cutList', () => {
  it('assigns sequential legend numbers top-to-bottom, left-to-right', () => {
    const comps: PlacedPanelComponent[] = [
      { id: 'c3', deviceTag: '-M1', partNumber: 'P3', xMm: 200, yMm: 250, widthMm: 40, heightMm: 40, rotation: 0 },
      { id: 'c2', deviceTag: '-K1', partNumber: 'P2', xMm: 180, yMm: 100, widthMm: 45, heightMm: 80, rotation: 0 },
      { id: 'c1', deviceTag: '-Q1', partNumber: 'P1', xMm: 60, yMm: 100, widthMm: 54, heightMm: 90, rotation: 0 },
    ];

    const numbered = assignSequentialLegend(comps);
    const byId = Object.fromEntries(numbered.map((c) => [c.id, c.legendItemNo]));
    expect(byId['c1']).toBe(1);
    expect(byId['c2']).toBe(2);
    expect(byId['c3']).toBe(3);

    const panel: PanelDefinition = {
      id: 'pan1',
      name: '+CAB1 Main',
      mountingLocation: '+CAB1',
      panelType: 'Backplate',
      widthMm: 600,
      heightMm: 800,
      scale: 5,
      gridMm: 10,
      rails: [],
      ducts: [],
      lockedAreas: [],
      placedComponents: numbered,
      dimensions: [],
    };
    const rows = generatePanelLegendRows(panel, [
      { partNumber: 'P1', manufacturer: 'Siemens', description: 'MCB', category: 'Breakers & Fuses' },
    ]);
    expect(rows.map((r) => r.deviceTag)).toEqual(['-Q1', '-K1', '-M1']);
    expect(rows[0].description).toBe('MCB');
  });

  it('generates cut list and Excel-safe UTF-8 BOM CSV', () => {
    const panel: PanelDefinition = {
      id: 'pan1',
      name: '+CAB1 Main',
      mountingLocation: '+CAB1',
      panelType: 'Backplate',
      widthMm: 600,
      heightMm: 800,
      scale: 5,
      gridMm: 10,
      rails: [{ id: 'r1', railType: 'TS35x7.5', xMm: 50, yMm: 150, lengthMm: 500, orientation: 'horizontal' }],
      ducts: [{ id: 'd1', xMm: 50, yMm: 60, lengthMm: 500, widthMm: 40, orientation: 'horizontal' }],
      lockedAreas: [],
      placedComponents: [],
      dimensions: [],
    };

    const cutRows = generatePanelCutList([panel]);
    expect(cutRows).toHaveLength(2);
    expect(cutRows[0]).toMatchObject({ kind: 'DIN Rail', spec: 'TS35x7.5', lengthMm: 500 });
    expect(cutRows[1]).toMatchObject({ kind: 'Wire Duct', spec: 'Slotted Duct 40mm', lengthMm: 500 });

    const csv = formatCutListCSV(cutRows);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('="+CAB1 Main"');
    expect(csv).toContain('="+CAB1"');
  });
});
