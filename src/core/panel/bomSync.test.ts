import { describe, expect, it } from 'vitest';
import { derivePanelBOM } from './bomSync';
import { Project } from '../../types/schema';

const makeProject = (): Project => ({
  id: 'p1',
  name: 'Test Project',
  client: 'ACME',
  author: 'Eng',
  revision: 'R1.0',
  standard: 'IEC',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  globalTags: [],
  partsDatabase: [
    {
      partNumber: '3RT2016-1BB41',
      manufacturer: 'Siemens',
      description: 'Power Contactor',
      category: 'Coils & Relays',
      dimensionsMm: { w: 45, h: 85, d: 97 },
    },
    {
      partNumber: '5SY6106-7',
      manufacturer: 'Siemens',
      description: 'MCB 1P 6A',
      category: 'Breakers & Fuses',
      dimensionsMm: { w: 18, h: 90, d: 70 },
    },
  ],
  pages: [
    {
      id: 'pg1',
      higherLevelFunction: '=A1',
      mountingLocation: '+CAB1',
      pageNumber: 1,
      title: 'Main',
      sheetSize: 'A3',
      orientation: 'landscape',
      gridSpacing: 20,
      type: 'MultiLine',
      wires: [],
      interruptionPoints: [],
      annotations: [],
      symbols: [
        {
          id: 's1',
          symbolDefId: 'coil-contactor',
          pageId: 'pg1',
          x: 100,
          y: 100,
          rotation: 0,
          deviceTag: '-K1',
          functionText: 'Contactor',
          partNumber: '3RT2016-1BB41',
          technicalData: '24VDC',
          pinLabels: {},
        },
        {
          id: 's2',
          symbolDefId: 'brk-mcb-1p',
          pageId: 'pg1',
          x: 200,
          y: 100,
          rotation: 0,
          deviceTag: '-Q1',
          functionText: 'Breaker',
          partNumber: '5SY6106-7',
          technicalData: '6A',
          pinLabels: {},
        },
      ],
    },
  ],
  panels: [
    {
      id: 'pan1',
      name: '+CAB1 Backplate',
      mountingLocation: '+CAB1',
      panelType: 'Backplate',
      widthMm: 600,
      heightMm: 800,
      scale: 5,
      gridMm: 10,
      rails: [],
      ducts: [],
      lockedAreas: [],
      dimensions: [],
      placedComponents: [
        {
          id: 'pc1',
          deviceTag: '-K1',
          partNumber: '3RT2016-1BB41',
          xMm: 100,
          yMm: 150,
          widthMm: 45,
          heightMm: 85,
          rotation: 0,
          legendItemNo: 1,
        },
        {
          id: 'pc2',
          deviceTag: '-K99',
          partNumber: '3RT2016-1BB41',
          xMm: 200,
          yMm: 150,
          widthMm: 45,
          heightMm: 85,
          rotation: 0,
          legendItemNo: 2,
        },
      ],
    },
  ],
});

describe('derivePanelBOM', () => {
  it('classifies placed, unplaced, and orphaned components accurately', () => {
    const items = derivePanelBOM(makeProject());
    const byTag = Object.fromEntries(items.map((i) => [i.deviceTag, i]));

    expect(byTag['-K1'].status).toBe('placed');
    expect(byTag['-K1'].placedPanelName).toBe('+CAB1 Backplate');
    expect(byTag['-K1'].legendItemNo).toBe(1);
    expect(byTag['-K1'].dimensionsMm).toEqual({ w: 45, h: 85, d: 97 });

    expect(byTag['-Q1'].status).toBe('unplaced');
    expect(byTag['-Q1'].schematicPageId).toBe('pg1');

    expect(byTag['-K99'].status).toBe('orphaned');
  });
});
