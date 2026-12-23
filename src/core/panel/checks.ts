import {
  PanelCollisionClass,
  PanelDefinition,
  PartRecord,
  PlacedPanelComponent,
} from '../../types/schema';
import { validatePanelPlacement } from './snapping';

export interface PanelRuleIssue {
  id: string;
  severity: 'error' | 'warning';
  code: 'OUT_OF_BOUNDS' | 'OVERLAP' | 'LOCKED_AREA' | 'EMC_SPACING' | 'CLEARANCE';
  componentId: string;
  deviceTag: string;
  message: string;
}

export function inferCollisionClass(
  comp: PlacedPanelComponent,
  part?: PartRecord
): PanelCollisionClass {
  if (part?.collisionClass) return part.collisionClass;
  const text = `${part?.category || ''} ${part?.description || ''} ${comp.deviceTag}`.toLowerCase();
  if (text.includes('vfd') || text.includes('inverter') || text.includes('drive')) return 'drive';
  if (text.includes('plc') || text.includes('analog') || text.includes('signal') || comp.deviceTag.startsWith('-A')) {
    return 'signal';
  }
  if (text.includes('terminal') || comp.deviceTag.startsWith('-X')) return 'terminal';
  if (
    text.includes('breaker') ||
    text.includes('motor') ||
    text.includes('psu') ||
    text.includes('power') ||
    comp.deviceTag.startsWith('-Q') ||
    comp.deviceTag.startsWith('-G')
  ) {
    return 'power';
  }
  return 'control';
}

function rectDistanceMm(
  a: { xMm: number; yMm: number; widthMm: number; heightMm: number },
  b: { xMm: number; yMm: number; widthMm: number; heightMm: number }
): number {
  const dx = Math.max(0, Math.max(a.xMm - (b.xMm + b.widthMm), b.xMm - (a.xMm + a.widthMm)));
  const dy = Math.max(0, Math.max(a.yMm - (b.yMm + b.heightMm), b.yMm - (a.yMm + a.heightMm)));
  return Math.hypot(dx, dy);
}

/**
 * Runs Tier-2 panel validation: boundary/overlap/keep-out checks plus
 * OpenECraft-style EMC separation (e.g., VFD/drive >= 50 mm from signal/PLC)
 * and part ventilation clearances.
 */
export function checkPanelRules(
  panel: PanelDefinition,
  partsDb: PartRecord[] = [],
  emcDriveSignalMinMm = 50
): PanelRuleIssue[] {
  const issues: PanelRuleIssue[] = [];
  const partMap = new Map(partsDb.map((p) => [p.partNumber, p]));

  for (const comp of panel.placedComponents) {
    const val = validatePanelPlacement(comp, panel, partsDb);
    if (val.outOfBounds) {
      issues.push({
        id: `bounds-${comp.id}`,
        severity: 'error',
        code: 'OUT_OF_BOUNDS',
        componentId: comp.id,
        deviceTag: comp.deviceTag,
        message: `${comp.deviceTag} extends outside ${panel.widthMm}×${panel.heightMm} mm panel.`,
      });
    }
    if (val.hitsLockedArea) {
      issues.push({
        id: `lock-${comp.id}`,
        severity: 'error',
        code: 'LOCKED_AREA',
        componentId: comp.id,
        deviceTag: comp.deviceTag,
        message: `${comp.deviceTag} enters a keep-out / locked area.`,
      });
    }
    if (val.overlapsComponent) {
      issues.push({
        id: `ovl-${comp.id}`,
        severity: 'warning',
        code: 'OVERLAP',
        componentId: comp.id,
        deviceTag: comp.deviceTag,
        message: `${comp.deviceTag} overlaps another component or clearance zone.`,
      });
    }
  }

  // Pairwise EMC checks: drive vs signal
  const comps = panel.placedComponents;
  for (let i = 0; i < comps.length; i++) {
    const a = comps[i];
    const clsA = inferCollisionClass(a, partMap.get(a.partNumber));
    for (let j = i + 1; j < comps.length; j++) {
      const b = comps[j];
      const clsB = inferCollisionClass(b, partMap.get(b.partNumber));
      const isDriveSignal =
        (clsA === 'drive' && clsB === 'signal') || (clsA === 'signal' && clsB === 'drive');
      if (isDriveSignal) {
        const dist = rectDistanceMm(a, b);
        if (dist < emcDriveSignalMinMm) {
          issues.push({
            id: `emc-${a.id}-${b.id}`,
            severity: 'warning',
            code: 'EMC_SPACING',
            componentId: a.id,
            deviceTag: `${a.deviceTag} / ${b.deviceTag}`,
            message: `EMC: ${a.deviceTag} (${clsA}) is ${Math.round(dist)} mm from ${b.deviceTag} (${clsB}); recommend ≥ ${emcDriveSignalMinMm} mm.`,
          });
        }
      }
    }
  }

  return issues;
}
