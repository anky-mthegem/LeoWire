import { PanelDefinition } from '../../types/schema';

export interface PanelCutListRow {
  panelName: string;
  mountingLocation: string;
  kind: 'DIN Rail' | 'Wire Duct';
  spec: string;
  lengthMm: number;
  orientation: 'horizontal' | 'vertical';
}

export function generatePanelCutList(panels: PanelDefinition[]): PanelCutListRow[] {
  const rows: PanelCutListRow[] = [];

  for (const panel of panels) {
    for (const rail of panel.rails) {
      rows.push({
        panelName: panel.name,
        mountingLocation: panel.mountingLocation,
        kind: 'DIN Rail',
        spec: rail.railType,
        lengthMm: rail.lengthMm,
        orientation: rail.orientation,
      });
    }
    for (const duct of panel.ducts) {
      rows.push({
        panelName: panel.name,
        mountingLocation: panel.mountingLocation,
        kind: 'Wire Duct',
        spec: `Slotted Duct ${duct.widthMm}mm`,
        lengthMm: duct.lengthMm,
        orientation: duct.orientation,
      });
    }
  }

  return rows;
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `="${str.replace(/"/g, '""')}"`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCutListCSV(rows: PanelCutListRow[]): string {
  const headers = ['Panel', 'Location', 'Type', 'Specification', 'Length (mm)', 'Orientation'];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [r.panelName, r.mountingLocation, r.kind, r.spec, r.lengthMm, r.orientation]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  return '\uFEFF' + lines.join('\r\n');
}
