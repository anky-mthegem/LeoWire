import { PartRecord, Project } from '../../types/schema';

export type PanelBOMStatus = 'unplaced' | 'placed' | 'orphaned';

export interface PanelBOMItem {
  deviceTag: string;
  partNumber: string;
  manufacturer: string;
  description: string;
  dimensionsMm: { w: number; h: number; d: number };
  status: PanelBOMStatus;
  placedPanelId?: string;
  placedPanelName?: string;
  legendItemNo?: number;
  schematicPageId?: string;
  schematicX?: number;
  schematicY?: number;
}

const DEFAULT_DIMS = { w: 45, h: 80, d: 70 };

export function derivePanelBOM(project: Project): PanelBOMItem[] {
  const partMap = new Map<string, PartRecord>();
  for (const p of project.partsDatabase || []) {
    partMap.set(p.partNumber, p);
  }

  // Index placed panel components by deviceTag
  const placedMap = new Map<
    string,
    { panelId: string; panelName: string; legendItemNo?: number; partNumber: string; widthMm: number; heightMm: number }
  >();
  for (const panel of project.panels || []) {
    for (const comp of panel.placedComponents) {
      if (!comp.deviceTag) continue;
      placedMap.set(comp.deviceTag.toUpperCase(), {
        panelId: panel.id,
        panelName: panel.name,
        legendItemNo: comp.legendItemNo,
        partNumber: comp.partNumber,
        widthMm: comp.widthMm,
        heightMm: comp.heightMm,
      });
    }
  }

  const seenKeys = new Set<string>();
  const seenTags = new Set<string>();
  const items: PanelBOMItem[] = [];

  for (const page of project.pages || []) {
    for (const sym of page.symbols || []) {
      const dt = (sym.deviceTag || '').trim();
      const pn = (sym.partNumber || '').trim();
      if (!dt && !pn) continue;

      const key = `${dt.toUpperCase()}::${pn}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      if (dt) seenTags.add(dt.toUpperCase());

      const part = pn ? partMap.get(pn) : undefined;
      const placed = dt ? placedMap.get(dt.toUpperCase()) : undefined;

      items.push({
        deviceTag: dt || pn,
        partNumber: pn || 'UNSPECIFIED',
        manufacturer: part?.manufacturer || 'Generic',
        description: part?.description || sym.functionText || sym.technicalData || 'Component',
        dimensionsMm: part?.dimensionsMm || DEFAULT_DIMS,
        status: placed ? 'placed' : 'unplaced',
        placedPanelId: placed?.panelId,
        placedPanelName: placed?.panelName,
        legendItemNo: placed?.legendItemNo,
        schematicPageId: page.id,
        schematicX: sym.x,
        schematicY: sym.y,
      });
    }
  }

  // Detect orphaned components on panels that are no longer on any schematic page
  for (const panel of project.panels || []) {
    for (const comp of panel.placedComponents) {
      const dtUpper = (comp.deviceTag || '').trim().toUpperCase();
      if (!dtUpper || seenTags.has(dtUpper)) continue;
      seenTags.add(dtUpper);

      const part = comp.partNumber ? partMap.get(comp.partNumber) : undefined;
      items.push({
        deviceTag: comp.deviceTag,
        partNumber: comp.partNumber || 'UNSPECIFIED',
        manufacturer: part?.manufacturer || 'Generic',
        description: part?.description || 'Orphaned panel component',
        dimensionsMm: part?.dimensionsMm || { w: comp.widthMm, h: comp.heightMm, d: 70 },
        status: 'orphaned',
        placedPanelId: panel.id,
        placedPanelName: panel.name,
        legendItemNo: comp.legendItemNo,
      });
    }
  }

  return items;
}
