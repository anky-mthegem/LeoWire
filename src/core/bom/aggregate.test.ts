import { describe, expect, it } from 'vitest';
import { aggregateBOM } from './aggregate';
import { createStarterProject } from '../../data/starterProject';
import { resolveMacroPlacement } from '../macros/placement';
import { SIEMENS_S7_1200_MACRO, SIEMENS_S7_1200_PART } from '../../data/parts/siemensS71200';

describe('aggregateBOM', () => {
  it('counts a Siemens S7-1200 PLC split across 2 pages under -A1 as quantity 1', () => {
    const project = createStarterProject();
    const diPlacement = resolveMacroPlacement(
      SIEMENS_S7_1200_MACRO.variants[0],
      100,
      100,
      '-A1',
      project.pages[0].id,
      SIEMENS_S7_1200_PART.partNumber
    );
    const dqPlacement = resolveMacroPlacement(
      SIEMENS_S7_1200_MACRO.variants[1],
      100,
      100,
      '-A1',
      project.pages[1].id,
      SIEMENS_S7_1200_PART.partNumber
    );

    project.pages[0].symbols.push(...diPlacement.symbols);
    project.pages[1].symbols.push(...dqPlacement.symbols);

    const bom = aggregateBOM(project);
    const plcRow = bom.find((r) => r.partNumber === SIEMENS_S7_1200_PART.partNumber);

    expect(plcRow).toBeDefined();
    expect(plcRow?.quantity).toBe(1);
    expect(plcRow?.deviceTags).toBe('-A1');
    expect(plcRow?.pages).toHaveLength(2);
  });
});
