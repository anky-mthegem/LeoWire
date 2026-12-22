import { describe, expect, it } from 'vitest';
import { parseEplanMacroXml } from './eplanMacro';

describe('parseEplanMacroXml', () => {
  it('parses multi-variant EPLAN .ema XML into a MacroDefinition', () => {
    const sampleXml = `
      <EplanP8Macro Name="DOL_Feeder" Manufacturer="Siemens" Category="Motor Starters">
        <MacroVariant Name="Variant A (MultiLine)" RepresentationType="MultiLine">
          <Function SymbolName="3P_Circuit_Breaker" DeviceTag="-Q1" X="100" Y="100" FunctionText="MCB" />
          <Function SymbolName="3P_Power_Contact" DeviceTag="-K1" X="100" Y="200" FunctionText="Contactor" />
          <Function SymbolName="3P_Motor" DeviceTag="-M1" X="100" Y="300" FunctionText="Motor" />
          <Wire X1="120" Y1="180" X2="120" Y2="200" Net="L1" Color="BK" />
        </MacroVariant>
        <MacroVariant Name="Variant B (Overview)" RepresentationType="Overview">
          <Function SymbolName="3P_Motor" DeviceTag="-M1" X="100" Y="100" FunctionText="Motor Overview" />
        </MacroVariant>
      </EplanP8Macro>
    `;

    const macro = parseEplanMacroXml(sampleXml, 'DOL_Feeder.ema');
    expect(macro.name).toBe('DOL_Feeder');
    expect(macro.manufacturer).toBe('Siemens');
    expect(macro.variants).toHaveLength(2);
    expect(macro.variants[0].representationType).toBe('MultiLine');
    expect(macro.variants[0].symbols).toHaveLength(3);
    expect(macro.variants[0].symbols[0].symbolDefId).toBe('brk-mcb-3p');
    expect(macro.variants[0].symbols[2].symbolDefId).toBe('load-motor-3ph');
    expect(macro.variants[1].representationType).toBe('Overview');
  });

  it('throws on non-XML input', () => {
    expect(() => parseEplanMacroXml('not xml')).toThrow();
  });
});
