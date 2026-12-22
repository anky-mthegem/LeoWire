import { describe, expect, it } from 'vitest';
import { formatPageSVG, formatWireListCSV } from './exporters';
import { WireListRow } from './engineering';
import { SchematicPage } from '../types/schema';

describe('formatWireListCSV', () => {
  it('prepends UTF-8 BOM and escapes =/+/-/@/tab/CR cells as Excel-safe text formulas', () => {
    const rows: WireListRow[] = [
      {
        wireNumber: 'W101',
        netName: 'L1',
        color: 'BK',
        gauge: '2.5mm²',
        from: '-X0:L1',
        to: '-M1:U1',
        pageRef: '=A1+CAB1/1',
      },
      {
        wireNumber: 'W102',
        netName: '24V, "Main"',
        color: 'RD',
        gauge: '1.0mm²',
        from: '+24VDC',
        to: '\t=CMD()',
        pageRef: '=A1+CAB1/2',
      },
    ];

    const csv = formatWireListCSV(rows);
    expect(csv.startsWith('\uFEFF')).toBe(true);

    const lines = csv.slice(1).split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe('Wire #,Net,Color,Gauge,From (DT:Pin),To (DT:Pin),Page');
    expect(lines[1]).toBe('"W101","L1","BK","2.5mm²",="-X0:L1",="-M1:U1","Page 1 (=A1+CAB1/1)"');
    expect(lines[2]).toBe('"W102","24V, ""Main""","RD","1.0mm²",="+24VDC",="\t=CMD()","Page 2 (=A1+CAB1/2)"');
  });
});

describe('formatPageSVG', () => {
  it('escapes XML special characters in deviceTag and wire color attributes', () => {
    const page: SchematicPage = {
      id: 'p1',
      higherLevelFunction: '=A1',
      mountingLocation: '+CAB1',
      pageNumber: 1,
      title: 'Test',
      sheetSize: 'A3',
      orientation: 'landscape',
      gridSpacing: 20,
      type: 'MultiLine',
      symbols: [
        {
          id: 's1',
          symbolDefId: 'coil-contactor',
          pageId: 'p1',
          x: 100,
          y: 100,
          rotation: 0,
          deviceTag: '</text><script>alert(1)</script>',
          functionText: '',
          partNumber: '',
          technicalData: '',
          pinLabels: {},
        },
      ],
      wires: [
        {
          id: 'w1',
          pageId: 'p1',
          netName: 'L1',
          wireNumber: 'W1',
          color: '#ff0000" onclick="alert(1)',
          gauge: '1.5mm²',
          points: [
            { x: 100, y: 100 },
            { x: 120, y: 100 },
          ],
          startConnection: null,
          endConnection: null,
        },
      ],
      interruptionPoints: [],
      annotations: [],
    };

    const svg = formatPageSVG(page);
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;/text&gt;&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(svg).toContain('#ff0000&quot; onclick=&quot;alert(1)');
  });
});
