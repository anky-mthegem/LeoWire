import { describe, expect, it } from 'vitest';
import {
  cycleRepresentationType,
  cycleVariantInRepresentation,
  resolveMacroPlacement,
} from './placement';
import { SIEMENS_S7_1200_MACRO } from '../../data/parts/siemensS71200';

describe('macro placement and variant cycling', () => {
  it('places a macro variant snapped to grid and assigns shared deviceTag', () => {
    const variant = SIEMENS_S7_1200_MACRO.variants[0];
    const res = resolveMacroPlacement(
      variant,
      204,
      118,
      '-A1',
      'page-2',
      '6ES7214-1AG40-0XB0'
    );

    expect(res.symbols.length).toBeGreaterThan(0);
    // 204 snaps to 200, 118 snaps to 120; first symbol has offset (20, 20)
    expect(res.symbols[0].x).toBe(220);
    expect(res.symbols[0].y).toBe(140);
    expect(res.symbols.every((s) => s.deviceTag === '-A1')).toBe(true);
    expect(res.symbols.every((s) => s.partNumber === '6ES7214-1AG40-0XB0')).toBe(true);
  });

  it('cycles between variants of the same representation on Tab', () => {
    const v1 = SIEMENS_S7_1200_MACRO.variants[0]; // MultiLine DI
    const v2 = cycleVariantInRepresentation(SIEMENS_S7_1200_MACRO, v1.id);
    expect(v2?.id).toBe('var-s7-dq-bank');
    const v3 = cycleVariantInRepresentation(SIEMENS_S7_1200_MACRO, v2!.id);
    expect(v3?.id).toBe(v1.id);
  });

  it('cycles representation types on Shift+Tab', () => {
    const v1 = SIEMENS_S7_1200_MACRO.variants[0]; // MultiLine
    const ov = cycleRepresentationType(SIEMENS_S7_1200_MACRO, v1.id);
    expect(ov?.representationType).toBe('Overview');
    const pan = cycleRepresentationType(SIEMENS_S7_1200_MACRO, ov!.id);
    expect(pan?.representationType).toBe('PanelLayout');
  });
});
