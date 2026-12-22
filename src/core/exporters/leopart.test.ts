import { describe, expect, it } from 'vitest';
import { parseLeopart, serializeLeopart } from '../exporters/leopart';
import { SIEMENS_S7_1200_MACRO, SIEMENS_S7_1200_PART } from '../../data/parts/siemensS71200';

describe('.leopart import/export round-trip', () => {
  it('serializes and parses a part + macro bundle without data loss', () => {
    const json = serializeLeopart(SIEMENS_S7_1200_PART, SIEMENS_S7_1200_MACRO);
    const parsed = parseLeopart(json);

    expect(parsed.format).toBe('leopart-v1');
    expect(parsed.part.partNumber).toBe(SIEMENS_S7_1200_PART.partNumber);
    expect(parsed.part.functionTemplates?.length).toBe(SIEMENS_S7_1200_PART.functionTemplates?.length);
    expect(parsed.macro.id).toBe(SIEMENS_S7_1200_MACRO.id);
    expect(parsed.macro.variants).toHaveLength(4);
  });

  it('rejects malformed .leopart payloads', () => {
    expect(() => parseLeopart('{"format":"unknown"}')).toThrow();
  });
});
