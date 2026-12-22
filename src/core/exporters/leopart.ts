import { MacroDefinition, PartRecord } from '../../types/schema';

export interface LeoPartBundle {
  format: 'leopart-v1';
  exportedAt: string;
  part: PartRecord;
  macro: MacroDefinition;
}

export function serializeLeopart(part: PartRecord, macro: MacroDefinition): string {
  const bundle: LeoPartBundle = {
    format: 'leopart-v1',
    exportedAt: new Date().toISOString(),
    part: {
      ...part,
      macroId: macro.id,
    },
    macro,
  };
  return JSON.stringify(bundle, null, 2);
}

const MAX_LEOPART_BYTES = 10 * 1024 * 1024;

function stripUnsafeJsonKeys(key: string, value: unknown): unknown {
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
    return undefined;
  }
  return value;
}

export function parseLeopart(jsonText: string): LeoPartBundle {
  if (jsonText.length > MAX_LEOPART_BYTES) {
    throw new Error('Invalid .leopart file: file exceeds 10 MB size limit.');
  }
  let parsed: Partial<LeoPartBundle>;
  try {
    parsed = JSON.parse(jsonText, stripUnsafeJsonKeys) as Partial<LeoPartBundle>;
  } catch {
    throw new Error('Invalid .leopart file: malformed JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || parsed.format !== 'leopart-v1') {
    throw new Error('Invalid .leopart file: missing or unsupported format header.');
  }
  if (
    !parsed.part ||
    typeof parsed.part !== 'object' ||
    typeof parsed.part.partNumber !== 'string' ||
    !parsed.part.partNumber.trim() ||
    typeof parsed.part.manufacturer !== 'string' ||
    !parsed.part.manufacturer.trim()
  ) {
    throw new Error('Invalid .leopart file: missing required part metadata.');
  }
  if (parsed.part.dimensionsMm !== undefined) {
    const d = parsed.part.dimensionsMm;
    if (
      !d ||
      typeof d !== 'object' ||
      !Number.isFinite(d.w) ||
      !Number.isFinite(d.h) ||
      !Number.isFinite(d.d)
    ) {
      throw new Error('Invalid .leopart file: invalid part.dimensionsMm.');
    }
  }
  if (
    !parsed.macro ||
    typeof parsed.macro !== 'object' ||
    !Array.isArray(parsed.macro.variants) ||
    parsed.macro.variants.length === 0
  ) {
    throw new Error('Invalid .leopart file: macro must contain at least one variant.');
  }
  for (const variant of parsed.macro.variants) {
    if (!variant || typeof variant.id !== 'string' || !Array.isArray(variant.symbols)) {
      throw new Error('Invalid .leopart file: macro variant is malformed.');
    }
  }
  return parsed as LeoPartBundle;
}
