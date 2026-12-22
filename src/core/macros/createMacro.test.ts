import { describe, expect, it } from 'vitest';
import { createMacroFromSelection } from './createMacro';
import { PlacedSymbol, Wire } from '../../types/schema';

describe('createMacroFromSelection', () => {
  it('normalizes selected symbol and wire coordinates relative to top-left grid anchor', () => {
    const symbols: PlacedSymbol[] = [
      {
        id: 's1',
        symbolDefId: 'coil-contactor',
        pageId: 'p1',
        x: 240,
        y: 160,
        rotation: 0,
        deviceTag: '-K1',
        functionText: 'Coil',
        partNumber: '3RT2016',
        technicalData: '24VDC',
        pinLabels: {},
      },
      {
        id: 's2',
        symbolDefId: 'cnt-no-1p',
        pageId: 'p1',
        x: 320,
        y: 160,
        rotation: 0,
        deviceTag: '-K1',
        functionText: 'Aux',
        partNumber: '3RT2016',
        technicalData: '13-14',
        pinLabels: {},
      },
    ];
    const wires: Wire[] = [
      {
        id: 'w1',
        pageId: 'p1',
        netName: '+24V',
        wireNumber: '101',
        color: 'RD',
        gauge: '1.0 mm²',
        points: [
          { x: 260, y: 160 },
          { x: 340, y: 160 },
        ],
        startConnection: null,
        endConnection: null,
      },
    ];

    const macro = createMacroFromSelection({
      name: 'Latching Relay Block',
      representationType: 'MultiLine',
      symbols,
      wires,
    });

    expect(macro.variants).toHaveLength(1);
    const v = macro.variants[0];
    expect(v.symbols[0].offsetX).toBe(0);
    expect(v.symbols[0].offsetY).toBe(0);
    expect(v.symbols[1].offsetX).toBe(80);
    expect(v.symbols[1].offsetY).toBe(0);
    expect(v.wires?.[0].points).toEqual([
      { x: 20, y: 0 },
      { x: 100, y: 0 },
    ]);
  });
});
