import { MacroDefinition, PartFunctionTemplate, PartRecord } from '../../types/schema';

export const SIEMENS_S7_1200_MACRO_ID = 'macro-siemens-6es7214-1ag40';

export const SIEMENS_S7_1200_FUNCTIONS: PartFunctionTemplate[] = [
  {
    id: 'fn-s7-pwr',
    functionType: 'Power',
    label: 'L+ / M',
    pinIds: ['L+', 'M'],
    description: '24VDC CPU Power Supply',
  },
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `fn-s7-di-${i}`,
    functionType: 'DI' as const,
    label: `I0.${i}`,
    address: `%I0.${i}`,
    pinIds: ['IN', 'M'],
    description: `Digital Input Channel ${i} (24VDC)`,
  })),
  ...Array.from({ length: 6 }, (_, i) => ({
    id: `fn-s7-dq-${i}`,
    functionType: 'DQ' as const,
    label: `Q0.${i}`,
    address: `%Q0.${i}`,
    pinIds: ['L+', 'OUT'],
    description: `Digital Output Channel ${i} (24VDC/0.5A)`,
  })),
];

export const SIEMENS_S7_1200_MACRO: MacroDefinition = {
  id: SIEMENS_S7_1200_MACRO_ID,
  name: 'SIMATIC S7-1200 CPU 1214C DC/DC/DC',
  manufacturer: 'Siemens',
  category: 'PLC I/O',
  defaultVariantId: 'var-s7-di-bank',
  variants: [
    {
      id: 'var-s7-di-bank',
      name: 'Power & DI Bank (I0.0–I0.7)',
      representationType: 'MultiLine',
      width: 6,
      height: 18,
      graphics: [
        { type: 'rect', x: 0, y: 0, width: 120, height: 360, color: '#38bdf8' },
        { type: 'text', x: 8, y: 6, text: 'S7-1200 CPU 1214C (DI)', color: '#38bdf8' },
      ],
      symbols: [
        {
          symbolDefId: 'term-1p',
          offsetX: 20,
          offsetY: 20,
          functionText: '24VDC Supply (L+/M)',
          technicalData: '24VDC',
          functionTemplateId: 'fn-s7-pwr',
          pinLabels: { '1': 'L+', '2': 'M' },
        },
        ...Array.from({ length: 4 }, (_, i) => ({
          symbolDefId: 'plc-di-card',
          offsetX: 20,
          offsetY: 80 + i * 60,
          functionText: `DI I0.${i}`,
          technicalData: `%I0.${i}`,
          functionTemplateId: `fn-s7-di-${i}`,
          pinLabels: { IN: `I0.${i}`, M: '1M' },
        })),
      ],
    },
    {
      id: 'var-s7-dq-bank',
      name: 'DQ Output Bank (Q0.0–Q0.5)',
      representationType: 'MultiLine',
      width: 6,
      height: 18,
      graphics: [
        { type: 'rect', x: 0, y: 0, width: 120, height: 360, color: '#f59e0b' },
        { type: 'text', x: 8, y: 6, text: 'S7-1200 CPU 1214C (DQ)', color: '#f59e0b' },
      ],
      symbols: Array.from({ length: 6 }, (_, i) => ({
        symbolDefId: 'plc-do-card',
        offsetX: 20,
        offsetY: 20 + i * 50,
        functionText: `DQ Q0.${i}`,
        technicalData: `%Q0.${i}`,
        functionTemplateId: `fn-s7-dq-${i}`,
        pinLabels: { 'L+': '3L+', OUT: `Q0.${i}` },
      })),
    },
    {
      id: 'var-s7-overview',
      name: 'Overview Block (CPU Summary)',
      representationType: 'Overview',
      width: 6,
      height: 4,
      graphics: [
        { type: 'rect', x: 0, y: 0, width: 120, height: 80, color: '#22d3ee' },
        { type: 'text', x: 10, y: 12, text: 'CPU 1214C DC/DC/DC', color: '#e2e8f0' },
        { type: 'text', x: 10, y: 30, text: '14 DI / 10 DQ / 2 AI', color: '#94a3b8' },
      ],
      symbols: [
        {
          symbolDefId: 'plc-di-card',
          offsetX: 20,
          offsetY: 40,
          functionText: 'CPU 1214C Overview',
          technicalData: '6ES7214-1AG40-0XB0',
          pinLabels: { IN: 'PROFINET', M: '24V' },
        },
      ],
    },
    {
      id: 'var-s7-panel',
      name: '2D Panel Footprint (110 × 100 mm)',
      representationType: 'PanelLayout',
      width: 6,
      height: 5,
      graphics: [
        { type: 'rect', x: 0, y: 0, width: 110, height: 100, color: '#22c55e' },
        { type: 'text', x: 8, y: 12, text: 'SIEMENS S7-1200', color: '#22c55e' },
        { type: 'text', x: 8, y: 28, text: '110 x 100 x 75 mm', color: '#94a3b8' },
      ],
      symbols: [
        {
          symbolDefId: 'plc-di-card',
          offsetX: 15,
          offsetY: 50,
          functionText: 'DIN Rail Footprint',
          technicalData: '110x100x75mm',
          pinLabels: { IN: 'L+', M: 'M' },
        },
      ],
    },
  ],
};

export const SIEMENS_S7_1200_PART: PartRecord = {
  partNumber: '6ES7214-1AG40-0XB0',
  manufacturer: 'Siemens',
  description: 'SIMATIC S7-1200, CPU 1214C, compact CPU, DC/DC/DC, 14 DI / 10 DQ / 2 AI',
  category: 'PLC I/O',
  voltageRating: '24VDC',
  currentRating: '1.5A',
  footprint: '110x100x75mm',
  macroId: SIEMENS_S7_1200_MACRO_ID,
  functionTemplates: SIEMENS_S7_1200_FUNCTIONS,
  dimensionsMm: { w: 110, h: 100, d: 75 },
};
