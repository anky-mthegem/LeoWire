import { PanelDefinition, PanelDuct, PlacedPanelComponent, Project } from '../../types/schema';
import { generateWireList } from '../../utils/engineering';

export interface DuctFillSummary {
  ductId: string;
  label: string;
  capacityMm2: number;
  usedMm2: number;
  fillPercent: number;
  wireCount: number;
}

export interface WireLengthEstimate {
  wireNumber: string;
  fromTag: string;
  toTag: string;
  gauge: string;
  estimatedLengthMm: number;
}

export interface PanelDuctFillReport {
  ducts: DuctFillSummary[];
  wireEstimates: WireLengthEstimate[];
  totalWireLengthMm: number;
}

function extractTag(endpoint: string): string {
  const idx = endpoint.indexOf(':');
  return (idx > 0 ? endpoint.slice(0, idx) : endpoint).trim().toUpperCase();
}

function parseGaugeMm2(gauge: string): number {
  const m = gauge.match(/([\d.]+)/);
  const crossSection = m ? Number(m[1]) : 1.5;
  // Approximate outer insulated wire cross-section area (~3.5x copper cross-section)
  return Math.max(2.0, crossSection * 3.5);
}

function findNearestDuct(comp: PlacedPanelComponent, ducts: PanelDuct[]): PanelDuct | null {
  if (ducts.length === 0) return null;
  const cx = comp.xMm + comp.widthMm / 2;
  const cy = comp.yMm + comp.heightMm / 2;
  let best: PanelDuct | null = null;
  let bestDist = Infinity;
  for (const d of ducts) {
    const dx = d.orientation === 'horizontal' ? d.xMm + d.lengthMm / 2 : d.xMm + d.widthMm / 2;
    const dy = d.orientation === 'horizontal' ? d.yMm + d.widthMm / 2 : d.yMm + d.lengthMm / 2;
    const dist = Math.abs(cx - dx) * 0.2 + Math.abs(cy - dy);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

/**
 * Estimates Manhattan wire cut lengths (mm) routed through nearest wire ducts
 * and calculates per-duct fill % using a standard 40 mm duct depth.
 */
export function estimatePanelDuctFill(
  panel: PanelDefinition,
  project: Project,
  ductDepthMm = 40
): PanelDuctFillReport {
  const compByTag = new Map<string, PlacedPanelComponent>();
  for (const c of panel.placedComponents) {
    compByTag.set(c.deviceTag.trim().toUpperCase(), c);
  }

  const ductStats = new Map<string, { usedMm2: number; wireCount: number }>();
  for (const d of panel.ducts) {
    ductStats.set(d.id, { usedMm2: 0, wireCount: 0 });
  }

  const wireList = generateWireList(project);
  const wireEstimates: WireLengthEstimate[] = [];
  let totalWireLengthMm = 0;

  for (const row of wireList) {
    const fromTag = extractTag(row.from);
    const toTag = extractTag(row.to);
    const cA = compByTag.get(fromTag);
    const cB = compByTag.get(toTag);
    if (!cA || !cB || cA.id === cB.id) continue;

    const ax = cA.xMm + cA.widthMm / 2;
    const ay = cA.yMm + cA.heightMm / 2;
    const bx = cB.xMm + cB.widthMm / 2;
    const by = cB.yMm + cB.heightMm / 2;

    const dA = findNearestDuct(cA, panel.ducts);
    const dB = findNearestDuct(cB, panel.ducts);

    let manhattan = Math.abs(ax - bx) + Math.abs(ay - by);
    if (dA) {
      const ductY = dA.orientation === 'horizontal' ? dA.yMm + dA.widthMm / 2 : ay;
      manhattan = Math.abs(ay - ductY) + Math.abs(ax - bx) + Math.abs(by - ductY);
    }
    const estimatedLengthMm = Math.round(manhattan * 1.15 + 40); // 15% slack + terminations
    totalWireLengthMm += estimatedLengthMm;

    wireEstimates.push({
      wireNumber: row.wireNumber,
      fromTag,
      toTag,
      gauge: row.gauge,
      estimatedLengthMm,
    });

    const area = parseGaugeMm2(row.gauge);
    if (dA) {
      const st = ductStats.get(dA.id)!;
      st.usedMm2 += area;
      st.wireCount += 1;
    }
    if (dB && dB.id !== dA?.id) {
      const st = ductStats.get(dB.id)!;
      st.usedMm2 += area;
      st.wireCount += 1;
    }
  }

  const ducts: DuctFillSummary[] = panel.ducts.map((d, idx) => {
    const cap = Math.max(1, (d.widthMm - 4) * (ductDepthMm - 4));
    const st = ductStats.get(d.id) || { usedMm2: 0, wireCount: 0 };
    return {
      ductId: d.id,
      label: `Duct #${idx + 1} (${d.widthMm}×${d.lengthMm}mm)`,
      capacityMm2: Math.round(cap),
      usedMm2: Number(st.usedMm2.toFixed(1)),
      fillPercent: Number(Math.min(100, (st.usedMm2 / cap) * 100).toFixed(1)),
      wireCount: st.wireCount,
    };
  });

  return { ducts, wireEstimates, totalWireLengthMm };
}
