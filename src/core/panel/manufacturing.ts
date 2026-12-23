import { jsPDF } from 'jspdf';
import { PanelDefinition, PartRecord } from '../../types/schema';
import { generatePanelLegendRows } from './legend';

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    return `="${s.replace(/"/g, '""')}"`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateCutoutListCSV(panel: PanelDefinition): string {
  const cutouts = panel.cutouts || [];
  const header = ['Panel', 'Label', 'Shape', 'Center X (mm)', 'Center Y (mm)', 'Width / Dia (mm)', 'Height (mm)'];
  const lines = [
    header.map(escapeCsvCell).join(','),
    ...cutouts.map((c) => {
      const w = c.shape === 'circle' ? c.diameterMm || c.widthMm : c.widthMm;
      const h = c.shape === 'circle' ? c.diameterMm || c.widthMm : c.heightMm;
      const cx = Math.round(c.xMm + w / 2);
      const cy = Math.round(c.yMm + h / 2);
      return [
        `${panel.mountingLocation} ${panel.name}`,
        c.label,
        c.shape,
        cx,
        cy,
        w,
        h,
      ]
        .map(escapeCsvCell)
        .join(',');
    }),
  ];
  return '\uFEFF' + lines.join('\n');
}

export function generatePanelCutoutDXF(panel: PanelDefinition): string {
  const H = panel.heightMm;
  const lines: string[] = ['0', 'SECTION', '2', 'ENTITIES'];

  const addLine = (x1: number, y1: number, x2: number, y2: number, layer: string) => {
    lines.push('0', 'LINE', '8', layer, '10', String(x1), '20', String(H - y1), '11', String(x2), '21', String(H - y2));
  };
  const addRect = (x: number, y: number, w: number, h: number, layer: string) => {
    addLine(x, y, x + w, y, layer);
    addLine(x + w, y, x + w, y + h, layer);
    addLine(x + w, y + h, x, y + h, layer);
    addLine(x, y + h, x, y, layer);
  };

  // Panel plate outline
  addRect(0, 0, panel.widthMm, panel.heightMm, 'PANEL_OUTLINE');

  // DIN Rails
  for (const r of panel.rails) {
    const rw = r.orientation === 'horizontal' ? r.lengthMm : 35;
    const rh = r.orientation === 'horizontal' ? 35 : r.lengthMm;
    const ry = r.orientation === 'horizontal' ? r.yMm - 17.5 : r.yMm;
    const rx = r.orientation === 'horizontal' ? r.xMm : r.xMm - 17.5;
    addRect(rx, ry, rw, rh, 'DIN_RAILS');
  }

  // Cutouts
  for (const c of panel.cutouts || []) {
    if (c.shape === 'circle') {
      const dia = c.diameterMm || c.widthMm;
      const cx = c.xMm + dia / 2;
      const cy = c.yMm + dia / 2;
      lines.push('0', 'CIRCLE', '8', 'CUTOUTS', '10', String(cx), '20', String(H - cy), '40', String(dia / 2));
    } else {
      addRect(c.xMm, c.yMm, c.widthMm, c.heightMm, 'CUTOUTS');
    }
    lines.push('0', 'TEXT', '8', 'CUTOUT_LABELS', '10', String(c.xMm), '20', String(H - c.yMm + 4), '40', '8', '1', c.label);
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

export function formatPanelSVG(panel: PanelDefinition, partsDb: PartRecord[]): string {
  const pad = 40;
  const legendW = 340;
  const svgW = panel.widthMm + pad * 2 + legendW;
  const svgH = Math.max(panel.heightMm + pad * 2, 420);
  const legendRows = generatePanelLegendRows(panel, partsDb);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" style="background:#0f172a;font-family:monospace;">`,
    `<text x="${pad}" y="24" fill="#e2e8f0" font-size="14" font-weight="bold">${escapeXml(panel.mountingLocation)} ${escapeXml(panel.name)} (${panel.widthMm}x${panel.heightMm} mm)</text>`,
    `<rect x="${pad}" y="${pad}" width="${panel.widthMm}" height="${panel.heightMm}" fill="#1e293b" stroke="#94a3b8" stroke-width="2" />`,
  ];

  for (const r of panel.rails) {
    const x = pad + (r.orientation === 'horizontal' ? r.xMm : r.xMm - 17.5);
    const y = pad + (r.orientation === 'horizontal' ? r.yMm - 17.5 : r.yMm);
    const w = r.orientation === 'horizontal' ? r.lengthMm : 35;
    const h = r.orientation === 'horizontal' ? 35 : r.lengthMm;
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#334155" stroke="#64748b" />`);
  }

  for (const d of panel.ducts) {
    const w = d.orientation === 'horizontal' ? d.lengthMm : d.widthMm;
    const h = d.orientation === 'horizontal' ? d.widthMm : d.lengthMm;
    parts.push(`<rect x="${pad + d.xMm}" y="${pad + d.yMm}" width="${w}" height="${h}" fill="#0f172a" stroke="#475569" stroke-dasharray="4 3" />`);
  }

  for (const c of panel.cutouts || []) {
    if (c.shape === 'circle') {
      const dia = c.diameterMm || c.widthMm;
      parts.push(`<circle cx="${pad + c.xMm + dia / 2}" cy="${pad + c.yMm + dia / 2}" r="${dia / 2}" fill="none" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="4 2" />`);
    } else {
      parts.push(`<rect x="${pad + c.xMm}" y="${pad + c.yMm}" width="${c.widthMm}" height="${c.heightMm}" fill="none" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="4 2" />`);
    }
  }

  for (const comp of panel.placedComponents) {
    parts.push(`<rect x="${pad + comp.xMm}" y="${pad + comp.yMm}" width="${comp.widthMm}" height="${comp.heightMm}" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5" />`);
    parts.push(`<text x="${pad + comp.xMm + 4}" y="${pad + comp.yMm + 14}" fill="#f59e0b" font-size="11" font-weight="bold">${escapeXml(comp.deviceTag)}</text>`);
    if (comp.legendItemNo) {
      parts.push(`<circle cx="${pad + comp.xMm + comp.widthMm - 8}" cy="${pad + comp.yMm + 8}" r="8" fill="#2563eb" />`);
      parts.push(`<text x="${pad + comp.xMm + comp.widthMm - 11}" y="${pad + comp.yMm + 11}" fill="#ffffff" font-size="9" font-weight="bold">${comp.legendItemNo}</text>`);
    }
  }

  // Legend table
  const lx = pad * 2 + panel.widthMm;
  parts.push(`<text x="${lx}" y="${pad + 14}" fill="#38bdf8" font-size="12" font-weight="bold">ITEM LEGEND</text>`);
  legendRows.forEach((row, idx) => {
    const ry = pad + 34 + idx * 18;
    parts.push(`<text x="${lx}" y="${ry}" fill="#e2e8f0" font-size="10">${row.itemNo}. ${escapeXml(row.deviceTag)} — ${escapeXml(row.partNumber)} (${escapeXml(row.sizeMm)})</text>`);
  });

  parts.push('</svg>');
  return parts.join('\n');
}

export function buildPanelPDFBytes(panel: PanelDefinition, partsDb: PartRecord[]): Uint8Array {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  const scale = Math.min(260 / panel.widthMm, 230 / panel.heightMm);
  const ox = 20;
  const oy = 25;

  doc.setFontSize(12);
  doc.text(`${panel.mountingLocation} ${panel.name} (${panel.widthMm} x ${panel.heightMm} mm)`, ox, 15);
  doc.setDrawColor(51, 65, 85);
  doc.rect(ox, oy, panel.widthMm * scale, panel.heightMm * scale);

  for (const r of panel.rails) {
    const rx = ox + (r.orientation === 'horizontal' ? r.xMm : r.xMm - 17.5) * scale;
    const ry = oy + (r.orientation === 'horizontal' ? r.yMm - 17.5 : r.yMm) * scale;
    const rw = (r.orientation === 'horizontal' ? r.lengthMm : 35) * scale;
    const rh = (r.orientation === 'horizontal' ? 35 : r.lengthMm) * scale;
    doc.setDrawColor(100, 116, 139);
    doc.rect(rx, ry, rw, rh);
  }

  for (const comp of panel.placedComponents) {
    doc.setDrawColor(2, 132, 199);
    doc.rect(ox + comp.xMm * scale, oy + comp.yMm * scale, comp.widthMm * scale, comp.heightMm * scale);
    doc.setFontSize(7);
    doc.text(`${comp.legendItemNo ? `[${comp.legendItemNo}] ` : ''}${comp.deviceTag}`, ox + comp.xMm * scale + 1, oy + comp.yMm * scale + 4);
  }

  // Legend table on right side of A3 sheet
  const lx = ox + panel.widthMm * scale + 15;
  doc.setFontSize(9);
  doc.text('ITEM LEGEND', lx, oy + 4);
  doc.setFontSize(7.5);
  const rows = generatePanelLegendRows(panel, partsDb);
  rows.forEach((row, idx) => {
    doc.text(`${row.itemNo}. ${row.deviceTag} | ${row.partNumber} | ${row.sizeMm}`, lx, oy + 12 + idx * 5.5);
  });

  return new Uint8Array(doc.output('arraybuffer'));
}
