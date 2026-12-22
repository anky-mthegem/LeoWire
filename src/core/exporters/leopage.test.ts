import { describe, expect, it } from 'vitest';
import { parseLeopage, serializeLeopage } from './leopage';
import { SchematicPage } from '../../types/schema';

function makeSamplePage(): SchematicPage {
  return {
    id: 'page-orig-1',
    higherLevelFunction: '=A1',
    mountingLocation: '+CAB1',
    pageNumber: 3,
    title: 'Control Circuit 24VDC',
    sheetSize: 'A3',
    orientation: 'landscape',
    gridSpacing: 20,
    type: 'MultiLine',
    locked: false,
    symbols: [
      {
        id: 'sym-orig-1',
        symbolDefId: 'coil-contactor',
        pageId: 'page-orig-1',
        x: 200,
        y: 300,
        rotation: 0,
        deviceTag: '-K1',
        functionText: 'Main Contactor',
        partNumber: '3RT2016-1BB41',
        technicalData: '24VDC',
        pinLabels: { A1: 'A1', A2: 'A2' },
      },
    ],
    wires: [
      {
        id: 'wire-orig-1',
        pageId: 'page-orig-1',
        netName: '24V+',
        wireNumber: 'W101',
        color: 'RD',
        gauge: '1.0mm²',
        points: [
          { x: 200, y: 260 },
          { x: 200, y: 280 },
        ],
        startConnection: { kind: 'interruption', interruptionId: 'ip-orig-1' },
        endConnection: { kind: 'pin', symbolId: 'sym-orig-1', pinId: 'A1' },
      },
    ],
    interruptionPoints: [
      {
        id: 'ip-orig-1',
        pageId: 'page-orig-1',
        netName: '24V+',
        x: 200,
        y: 260,
        direction: 'D',
      },
    ],
    annotations: [
      {
        id: 'ann-orig-1',
        pageId: 'page-orig-1',
        x: 120,
        y: 120,
        text: '24VDC Control Bus',
        fontSize: 12,
      },
    ],
  };
}

describe('.leopage import/export round-trip', () => {
  it('serializes and parses a page with fresh IDs and remapped references', () => {
    const original = makeSamplePage();
    const json = serializeLeopage(original);
    const imported = parseLeopage(json);

    expect(imported.id).not.toBe(original.id);
    expect(imported.title).toBe(original.title);
    expect(imported.pageNumber).toBe(original.pageNumber);
    expect(imported.higherLevelFunction).toBe(original.higherLevelFunction);
    expect(imported.mountingLocation).toBe(original.mountingLocation);

    expect(imported.symbols).toHaveLength(1);
    expect(imported.symbols[0].id).not.toBe(original.symbols[0].id);
    expect(imported.symbols[0].pageId).toBe(imported.id);
    expect(imported.symbols[0].deviceTag).toBe('-K1');

    expect(imported.interruptionPoints).toHaveLength(1);
    expect(imported.interruptionPoints[0].id).not.toBe(original.interruptionPoints[0].id);
    expect(imported.interruptionPoints[0].pageId).toBe(imported.id);

    expect(imported.wires).toHaveLength(1);
    expect(imported.wires[0].id).not.toBe(original.wires[0].id);
    expect(imported.wires[0].pageId).toBe(imported.id);
    expect(imported.wires[0].startConnection).toEqual({
      kind: 'interruption',
      interruptionId: imported.interruptionPoints[0].id,
    });
    expect(imported.wires[0].endConnection).toEqual({
      kind: 'pin',
      symbolId: imported.symbols[0].id,
      pinId: 'A1',
    });

    expect(imported.annotations).toHaveLength(1);
    expect(imported.annotations[0].id).not.toBe(original.annotations[0].id);
    expect(imported.annotations[0].pageId).toBe(imported.id);
  });

  it('rejects malformed JSON and invalid .leopage payloads', () => {
    expect(() => parseLeopage('not-json')).toThrow(/malformed JSON/i);
    expect(() => parseLeopage('{"format":"leopart-v1"}')).toThrow(/format header/i);
    expect(() =>
      parseLeopage(
        JSON.stringify({
          format: 'leopage-v1',
          page: { id: '', title: 'Test', pageNumber: 1, symbols: [], wires: [], interruptionPoints: [], annotations: [] },
        })
      )
    ).toThrow(/page\.id/i);
    expect(() =>
      parseLeopage(
        JSON.stringify({
          format: 'leopage-v1',
          page: { id: 'p1', title: '  ', pageNumber: 1, symbols: [], wires: [], interruptionPoints: [], annotations: [] },
        })
      )
    ).toThrow(/page\.title/i);
    expect(() =>
      parseLeopage(
        JSON.stringify({
          format: 'leopage-v1',
          page: { id: 'p1', title: 'Test', pageNumber: '1', symbols: [], wires: [], interruptionPoints: [], annotations: [] },
        })
      )
    ).toThrow(/page\.pageNumber/i);
    expect(() =>
      parseLeopage(
        JSON.stringify({
          format: 'leopage-v1',
          page: { id: 'p1', title: 'Test', pageNumber: 1, symbols: null, wires: [], interruptionPoints: [], annotations: [] },
        })
      )
    ).toThrow(/page\.symbols/i);
  });
});
