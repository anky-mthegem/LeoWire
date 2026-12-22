import { Project } from '../../types/schema';
import { SYMBOL_MAP } from '../../data/symbolLibrary';

export interface AggregatedBOMRow {
  partNumber: string;
  manufacturer: string;
  description: string;
  category: string;
  quantity: number;
  deviceTags: string;
  pages: string[];
}

/**
 * Aggregates physical parts across all schematic pages.
 * Multiple placed symbols/channels sharing the SAME (deviceTag + partNumber)
 * — e.g. a 16-channel PLC or a contactor coil + 3 auxiliary contacts under `-K1` —
 * count as quantity 1 physical part, while listing all pages where that device appears.
 */
export function aggregateBOM(project: Project): AggregatedBOMRow[] {
  const partMeta = new Map(project.partsDatabase.map((p) => [p.partNumber, p]));

  const grouped = new Map<
    string,
    {
      partNumber: string;
      manufacturer: string;
      description: string;
      category: string;
      physicalUnits: Set<string>; // keyed by deviceTag (or symbol.id if untagged)
      displayTags: Set<string>;
      pages: Set<string>;
    }
  >();

  for (const page of project.pages) {
    const pageRef = `${page.higherLevelFunction}${page.mountingLocation}/${page.pageNumber}`;
    for (const sym of page.symbols) {
      const def = SYMBOL_MAP[sym.symbolDefId];
      const pn = (sym.partNumber || 'UNSPECIFIED').trim();
      const meta = partMeta.get(pn);
      const unitKey = sym.deviceTag.trim() ? sym.deviceTag.trim().toUpperCase() : sym.id;

      const existing = grouped.get(pn);
      if (existing) {
        existing.physicalUnits.add(unitKey);
        if (sym.deviceTag.trim()) existing.displayTags.add(sym.deviceTag.trim());
        existing.pages.add(pageRef);
      } else {
        const physicalUnits = new Set<string>([unitKey]);
        const displayTags = new Set<string>();
        if (sym.deviceTag.trim()) displayTags.add(sym.deviceTag.trim());
        grouped.set(pn, {
          partNumber: pn,
          manufacturer: meta?.manufacturer || 'Generic',
          description:
            meta?.description || sym.technicalData || def?.name || 'Electrical Component',
          category: meta?.category || def?.category || 'General',
          physicalUnits,
          displayTags,
          pages: new Set([pageRef]),
        });
      }
    }
  }

  return Array.from(grouped.values()).map((g) => ({
    partNumber: g.partNumber,
    manufacturer: g.manufacturer,
    description: g.description,
    category: g.category,
    quantity: g.physicalUnits.size,
    deviceTags: Array.from(g.displayTags).sort().join(', '),
    pages: Array.from(g.pages).sort(),
  }));
}
