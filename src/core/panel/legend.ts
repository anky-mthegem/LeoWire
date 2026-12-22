import { PanelDefinition, PartRecord, PlacedPanelComponent } from '../../types/schema';

export interface PanelLegendRow {
  itemNo: number;
  deviceTag: string;
  partNumber: string;
  description: string;
  sizeMm: string;
  qty: number;
}

export function assignSequentialLegend(
  components: PlacedPanelComponent[]
): PlacedPanelComponent[] {
  const sorted = [...components].sort((a, b) => {
    if (Math.abs(a.yMm - b.yMm) > 10) return a.yMm - b.yMm;
    return a.xMm - b.xMm;
  });

  const numberById = new Map<string, number>();
  sorted.forEach((c, idx) => {
    numberById.set(c.id, idx + 1);
  });

  return components.map((c) => ({
    ...c,
    legendItemNo: numberById.get(c.id) ?? c.legendItemNo,
  }));
}

export function generatePanelLegendRows(
  panel: PanelDefinition,
  partsDb: PartRecord[]
): PanelLegendRow[] {
  const partMap = new Map<string, PartRecord>();
  for (const p of partsDb) partMap.set(p.partNumber, p);

  const numbered = assignSequentialLegend(panel.placedComponents);
  const sorted = [...numbered].sort(
    (a, b) => (a.legendItemNo ?? 0) - (b.legendItemNo ?? 0)
  );

  return sorted.map((comp) => {
    const part = partMap.get(comp.partNumber);
    return {
      itemNo: comp.legendItemNo ?? 0,
      deviceTag: comp.deviceTag,
      partNumber: comp.partNumber,
      description: part?.description || 'Panel Component',
      sizeMm: `${comp.widthMm}x${comp.heightMm}mm`,
      qty: 1,
    };
  });
}
