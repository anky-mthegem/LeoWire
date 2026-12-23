import { jsPDF } from 'jspdf';
import ExcelJS from 'exceljs';
import { Project, SchematicPage, VectorPrimitive } from '../types/schema';
import { SYMBOL_MAP } from '../data/symbolLibrary';
import {
  BORDER_MARGIN,
  SHEET_DIMENSIONS,
  TITLE_BLOCK_HEIGHT,
  ZONE_COLS,
  ZONE_ROWS,
} from './geometry';
import { resolveWireAppearance } from '../core/routing/wireColor';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [15, 23, 42];
}
import { generateBOM, generateWireList, getCrossReferenceLabel, WireListRow } from './engineering';

async function saveBinaryFile(defaultName: string, filters: { name: string; extensions: string[] }[], uint8: Uint8Array) {
  if (window.leowireAPI) {
    let binary = '';
    for (let i = 0; i < uint8.length; i++) {
      binary += String.fromCharCode(uint8[i]);
    }
    const base64 = btoa(binary);
    await window.leowireAPI.saveBinary({ defaultName, filters, base64 });
  } else {
    const blob = new Blob([uint8 as unknown as BlobPart]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultName;
    a.click();
    URL.revokeObjectURL(url);
  }
}

async function saveTextFile(defaultName: string, filters: { name: string; extensions: string[] }[], content: string) {
  if (window.leowireAPI) {
    await window.leowireAPI.saveText({ defaultName, filters, content });
  } else {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultName;
    a.click();
    URL.revokeObjectURL(url);
  }
}

function drawPrimitivePDF(
  doc: jsPDF,
  p: VectorPrimitive,
  tx: (x: number, y: number) => { x: number; y: number },
  scale: number
) {
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.35);

  switch (p.type) {
    case 'line': {
      const a = tx(p.x1, p.y1);
      const b = tx(p.x2, p.y2);
      doc.line(a.x, a.y, b.x, b.y);
      break;
    }
    case 'rect': {
      const a = tx(p.x, p.y);
      const b = tx(p.x + p.width, p.y + p.height);
      const rx = Math.min(a.x, b.x);
      const ry = Math.min(a.y, b.y);
      doc.rect(rx, ry, Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      break;
    }
    case 'circle': {
      const c = tx(p.x, p.y);
      doc.circle(c.x, c.y, p.radius * scale);
      break;
    }
    case 'polyline': {
      for (let i = 0; i < p.points.length - 2; i += 2) {
        const a = tx(p.points[i], p.points[i + 1]);
        const b = tx(p.points[i + 2], p.points[i + 3]);
        doc.line(a.x, a.y, b.x, b.y);
      }
      break;
    }
    case 'text': {
      const a = tx(p.x, p.y);
      doc.setFontSize(Math.max(6, (p.fontSize || 10) * scale * 2.2));
      doc.setTextColor(30, 41, 59);
      doc.text(p.text, a.x, a.y + 3);
      break;
    }
  }
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    if (typeof fetch !== 'function' || typeof FileReader === 'undefined') return null;
    const res = await fetch('./logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportProjectToPDF(project: Project) {
  const firstPage = project.pages[0];
  const dims0 = SHEET_DIMENSIONS[firstPage?.sheetSize || 'A3'];
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: firstPage?.sheetSize.toLowerCase() || 'a3',
  });
  const logoDataUrl = await loadLogoDataUrl();

  project.pages.forEach((page, pageIdx) => {
    const dims = SHEET_DIMENSIONS[page.sheetSize] || SHEET_DIMENSIONS.A3;
    const fmt = page.sheetSize.toLowerCase() as 'a4' | 'a3' | 'a2';
    if (pageIdx > 0) {
      doc.addPage(fmt, 'landscape');
    }

    const pdfW = doc.internal.pageSize.getWidth();
    const pdfH = doc.internal.pageSize.getHeight();
    const scale = Math.min(pdfW / dims.width, pdfH / dims.height);

    // Sheet border
    doc.setDrawColor(51, 65, 85);
    doc.setLineWidth(0.4);
    doc.rect(BORDER_MARGIN * scale, BORDER_MARGIN * scale, (dims.width - BORDER_MARGIN * 2) * scale, (dims.height - BORDER_MARGIN * 2 - TITLE_BLOCK_HEIGHT) * scale);

    // Zone labels
    const innerW = (dims.width - BORDER_MARGIN * 2) * scale;
    const innerH = (dims.height - BORDER_MARGIN * 2 - TITLE_BLOCK_HEIGHT) * scale;
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    for (let c = 0; c < ZONE_COLS; c++) {
      doc.text(String(c + 1), BORDER_MARGIN * scale + (c + 0.5) * (innerW / ZONE_COLS), BORDER_MARGIN * scale - 2, { align: 'center' });
    }
    ZONE_ROWS.forEach((r, idx) => {
      doc.text(r, BORDER_MARGIN * scale - 4, BORDER_MARGIN * scale + (idx + 0.5) * (innerH / ZONE_ROWS.length));
    });

    // Title block
    const tbY = (dims.height - BORDER_MARGIN - TITLE_BLOCK_HEIGHT) * scale;
    doc.rect(BORDER_MARGIN * scale, tbY, innerW, TITLE_BLOCK_HEIGHT * scale);
    if (logoDataUrl) {
      doc.addImage(logoDataUrl, 'PNG', BORDER_MARGIN * scale + 3, tbY + 2, 7, 7);
    }
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `LEOWIRE CAD  |  ${project.name}`,
      BORDER_MARGIN * scale + (logoDataUrl ? 12 : 4),
      tbY + 6.5
    );
    doc.setFontSize(7.5);
    doc.text(`Sheet: ${page.higherLevelFunction}${page.mountingLocation}/${page.pageNumber} — ${page.title}`, BORDER_MARGIN * scale + 4, tbY + 12);
    doc.text(`Client: ${project.client}  |  Author: ${project.author}  |  Rev: ${project.revision}  |  Page ${page.pageNumber}/${project.pages.length}`, BORDER_MARGIN * scale + 4, tbY + 17);

    // Wires
    for (const w of page.wires) {
      const appearance = resolveWireAppearance(w, project.wireColorScheme);
      const [r, g, b] = hexToRgb(appearance.hex);
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(0.45);
      for (let i = 0; i < w.points.length - 1; i++) {
        doc.line(
          w.points[i].x * scale,
          w.points[i].y * scale,
          w.points[i + 1].x * scale,
          w.points[i + 1].y * scale
        );
      }
      if (appearance.stripeHex) {
        const [sr, sg, sb] = hexToRgb(appearance.stripeHex);
        doc.setDrawColor(sr, sg, sb);
        doc.setLineDashPattern([2.5, 2.5], 0);
        for (let i = 0; i < w.points.length - 1; i++) {
          doc.line(
            w.points[i].x * scale,
            w.points[i].y * scale,
            w.points[i + 1].x * scale,
            w.points[i + 1].y * scale
          );
        }
        doc.setLineDashPattern([], 0);
      }
      if (w.wireNumber && w.points.length >= 2) {
        const mx = ((w.points[0].x + w.points[1].x) / 2) * scale;
        const my = ((w.points[0].y + w.points[1].y) / 2) * scale;
        doc.setFontSize(6);
        doc.setTextColor(71, 85, 105);
        doc.text(w.wireNumber, mx + 1, my - 1);
      }
    }

    // Symbols
    for (const sym of page.symbols) {
      const def = SYMBOL_MAP[sym.symbolDefId];
      if (!def) continue;
      const tx = (lx: number, ly: number) => {
        let rx = sym.mirrorX ? def.width - lx : lx;
        let ry = ly;
        if (sym.rotation === 90) {
          const t = rx;
          rx = -ry;
          ry = t;
        } else if (sym.rotation === 180) {
          rx = -rx;
          ry = -ry;
        } else if (sym.rotation === 270) {
          const t = rx;
          rx = ry;
          ry = -t;
        }
        return { x: (sym.x + rx) * scale, y: (sym.y + ry) * scale };
      };

      for (const p of def.primitives) {
        drawPrimitivePDF(doc, p, tx, scale);
      }

      const labelPos = tx(def.width + 4, 12);
      doc.setFontSize(7.5);
      doc.setTextColor(180, 83, 9);
      doc.text(sym.deviceTag, labelPos.x, labelPos.y);
    }

    // Interruption Points
    for (const ip of page.interruptionPoints) {
      const xref = getCrossReferenceLabel(project, page, ip);
      doc.setFontSize(7);
      doc.setTextColor(180, 83, 9);
      doc.text(`${ip.netName} ${xref}`, (ip.x + 8) * scale, ip.y * scale);
    }

    // Annotations
    for (const ann of page.annotations) {
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text(ann.text, ann.x * scale, ann.y * scale);
    }
  });

  const arrayBuf = doc.output('arraybuffer');
  await saveBinaryFile(
    `${project.name.replace(/[^a-z0-9_-]/gi, '_')}.pdf`,
    [{ name: 'PDF Document', extensions: ['pdf'] }],
    new Uint8Array(arrayBuf)
  );
}

export async function exportBOMToXLSX(project: Project) {
  const rows = generateBOM(project);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('BOM');
  ws.columns = [
    { header: 'Part Number', key: 'partNumber', width: 22 },
    { header: 'Manufacturer', key: 'manufacturer', width: 16 },
    { header: 'Description', key: 'description', width: 34 },
    { header: 'Category', key: 'category', width: 20 },
    { header: 'Qty', key: 'quantity', width: 8 },
    { header: 'Device Tags', key: 'deviceTags', width: 24 },
  ];
  for (const r of rows) {
    ws.addRow(r);
  }

  if (project.wireColorScheme?.entries?.length) {
    const wsColors = wb.addWorksheet('Wire Color Legend');
    wsColors.columns = [
      { header: 'Net / Rule Key', key: 'netPattern', width: 18 },
      { header: 'Color', key: 'colorName', width: 18 },
      { header: 'Hex', key: 'hex', width: 12 },
      { header: 'Stripe Hex', key: 'stripeHex', width: 12 },
      { header: 'Represents', key: 'represents', width: 42 },
    ];
    for (const entry of project.wireColorScheme.entries) {
      wsColors.addRow({
        netPattern: entry.netPattern,
        colorName: entry.colorName,
        hex: entry.hex,
        stripeHex: entry.stripeHex || '',
        represents: entry.represents,
      });
    }
  }

  const out = await wb.xlsx.writeBuffer();
  await saveBinaryFile(
    `${project.name.replace(/[^a-z0-9_-]/gi, '_')}_BOM.xlsx`,
    [{ name: 'Excel Workbook', extensions: ['xlsx'] }],
    new Uint8Array(out)
  );
}

function escapeCsvField(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    const inner = value.replace(/"/g, '""');
    const formula = `="${inner}"`;
    return /[,\r\n]/.test(value) ? `"${formula.replace(/"/g, '""')}"` : formula;
  }
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

function formatSafePageRef(pageRef: string): string {
  const slashIdx = pageRef.lastIndexOf('/');
  const pageNum = slashIdx >= 0 ? pageRef.slice(slashIdx + 1).trim() : '';
  if (pageNum) {
    return `Page ${pageNum} (${pageRef})`;
  }
  return pageRef.startsWith('=') ? `Sheet ${pageRef}` : pageRef;
}

export function formatWireListCSV(rows: WireListRow[]): string {
  const header = ['Wire #', 'Net', 'Color', 'Gauge', 'From (DT:Pin)', 'To (DT:Pin)', 'Page'];
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        escapeCsvField(r.wireNumber),
        escapeCsvField(r.netName),
        escapeCsvField(r.color),
        escapeCsvField(r.gauge),
        escapeCsvField(r.from),
        escapeCsvField(r.to),
        escapeCsvField(formatSafePageRef(r.pageRef)),
      ].join(',')
    ),
  ];
  return `\uFEFF${lines.join('\n')}`;
}

export function formatWireColorLegendCSV(project: Project): string {
  const entries = project.wireColorScheme?.entries || [];
  if (entries.length === 0) return '';
  const header = ['Net / Rule Key', 'Color', 'Hex', 'Stripe Hex', 'Represents'];
  const lines = [
    '',
    'Wire Color Legend',
    header.join(','),
    ...entries.map((e) =>
      [
        escapeCsvField(e.netPattern),
        escapeCsvField(e.colorName),
        escapeCsvField(e.hex),
        escapeCsvField(e.stripeHex || ''),
        escapeCsvField(e.represents),
      ].join(',')
    ),
  ];
  return lines.join('\n');
}

export async function exportWireListToCSV(project: Project) {
  const rows = generateWireList(project);
  const baseCsv = formatWireListCSV(rows);
  const legendCsv = formatWireColorLegendCSV(project);
  await saveTextFile(
    `${project.name.replace(/[^a-z0-9_-]/gi, '_')}_WireList.csv`,
    [{ name: 'CSV File', extensions: ['csv'] }],
    legendCsv ? `${baseCsv}\n${legendCsv}` : baseCsv
  );
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatPageSVG(page: SchematicPage, project?: Project): string {
  const dims = SHEET_DIMENSIONS[page.sheetSize] || SHEET_DIMENSIONS.A3;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${dims.width}" height="${dims.height}" viewBox="0 0 ${dims.width} ${dims.height}" style="background:#14171c;font-family:monospace;">`,
    `<rect x="${BORDER_MARGIN}" y="${BORDER_MARGIN}" width="${dims.width - BORDER_MARGIN * 2}" height="${dims.height - BORDER_MARGIN * 2 - TITLE_BLOCK_HEIGHT}" fill="none" stroke="#475569" stroke-width="1.5"/>`,
  ];

  for (const w of page.wires) {
    const pts = w.points.map((p) => `${p.x},${p.y}`).join(' ');
    const appearance = resolveWireAppearance(w, project?.wireColorScheme);
    const wireColor = escapeXml(appearance.hex);
    parts.push(`<polyline points="${pts}" fill="none" stroke="${wireColor}" stroke-width="1.8" />`);
    if (appearance.stripeHex) {
      parts.push(
        `<polyline points="${pts}" fill="none" stroke="${escapeXml(appearance.stripeHex)}" stroke-width="1.8" stroke-dasharray="8,8" />`
      );
    }
  }

  for (const sym of page.symbols) {
    const def = SYMBOL_MAP[sym.symbolDefId];
    if (!def) continue;
    parts.push(`<g transform="translate(${sym.x},${sym.y}) rotate(${sym.rotation})">`);
    for (const p of def.primitives) {
      const stroke = escapeXml(p.color || '#e2e8f0');
      if (p.type === 'line') {
        parts.push(`<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${stroke}" stroke-width="${p.strokeWidth || 1.5}" />`);
      } else if (p.type === 'rect') {
        const fill = escapeXml(p.fill || 'none');
        parts.push(`<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" fill="${fill}" stroke="${stroke}" stroke-width="${p.strokeWidth || 1.5}" />`);
      } else if (p.type === 'circle') {
        const fill = escapeXml(p.fill || 'none');
        parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${p.radius}" fill="${fill}" stroke="${stroke}" stroke-width="${p.strokeWidth || 1.5}" />`);
      }
    }
    parts.push(`<text x="${def.width + 4}" y="14" fill="#f59e0b" font-size="12" font-weight="bold">${escapeXml(sym.deviceTag)}</text>`);
    parts.push(`</g>`);
  }

  parts.push('</svg>');
  return parts.join('\n');
}

export async function exportPageToSVG(project: Project, page: SchematicPage) {
  await saveTextFile(
    `${page.higherLevelFunction}${page.mountingLocation}_P${page.pageNumber}.svg`,
    [{ name: 'SVG Image', extensions: ['svg'] }],
    formatPageSVG(page, project)
  );
}

export async function exportPageToDXF(project: Project, page: SchematicPage) {
  const dims = SHEET_DIMENSIONS[page.sheetSize] || SHEET_DIMENSIONS.A3;
  const H = dims.height;
  const lines: string[] = [
    '0', 'SECTION', '2', 'ENTITIES',
  ];

  const addLine = (x1: number, y1: number, x2: number, y2: number, layer = 'SCHEMATIC') => {
    lines.push('0', 'LINE', '8', layer, '10', String(x1), '20', String(H - y1), '11', String(x2), '21', String(H - y2));
  };
  const addText = (x: number, y: number, text: string, height = 10, layer = 'TEXT') => {
    lines.push('0', 'TEXT', '8', layer, '10', String(x), '20', String(H - y), '40', String(height), '1', text);
  };

  // Border
  addLine(BORDER_MARGIN, BORDER_MARGIN, dims.width - BORDER_MARGIN, BORDER_MARGIN, 'BORDER');
  addLine(dims.width - BORDER_MARGIN, BORDER_MARGIN, dims.width - BORDER_MARGIN, H - BORDER_MARGIN, 'BORDER');
  addLine(dims.width - BORDER_MARGIN, H - BORDER_MARGIN, BORDER_MARGIN, H - BORDER_MARGIN, 'BORDER');
  addLine(BORDER_MARGIN, H - BORDER_MARGIN, BORDER_MARGIN, BORDER_MARGIN, 'BORDER');
  addText(BORDER_MARGIN + 10, H - BORDER_MARGIN - 20, `${project.name} | ${page.higherLevelFunction}${page.mountingLocation}/${page.pageNumber}`, 12, 'BORDER');

  // Wires
  for (const w of page.wires) {
    for (let i = 0; i < w.points.length - 1; i++) {
      addLine(w.points[i].x, w.points[i].y, w.points[i + 1].x, w.points[i + 1].y, 'WIRES');
    }
    if (w.wireNumber && w.points.length >= 2) {
      addText((w.points[0].x + w.points[1].x) / 2, (w.points[0].y + w.points[1].y) / 2 - 4, w.wireNumber, 8, 'WIRES');
    }
  }

  // Symbols
  for (const sym of page.symbols) {
    const def = SYMBOL_MAP[sym.symbolDefId];
    if (!def) continue;
    for (const p of def.primitives) {
      if (p.type === 'line') {
        addLine(sym.x + p.x1, sym.y + p.y1, sym.x + p.x2, sym.y + p.y2, 'SYMBOLS');
      } else if (p.type === 'rect') {
        addLine(sym.x + p.x, sym.y + p.y, sym.x + p.x + p.width, sym.y + p.y, 'SYMBOLS');
        addLine(sym.x + p.x + p.width, sym.y + p.y, sym.x + p.x + p.width, sym.y + p.y + p.height, 'SYMBOLS');
        addLine(sym.x + p.x + p.width, sym.y + p.y + p.height, sym.x + p.x, sym.y + p.y + p.height, 'SYMBOLS');
        addLine(sym.x + p.x, sym.y + p.y + p.height, sym.x + p.x, sym.y + p.y, 'SYMBOLS');
      } else if (p.type === 'circle') {
        lines.push('0', 'CIRCLE', '8', 'SYMBOLS', '10', String(sym.x + p.x), '20', String(H - (sym.y + p.y)), '40', String(p.radius));
      }
    }
    addText(sym.x + def.width + 4, sym.y + 12, sym.deviceTag, 11, 'TAGS');
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  await saveTextFile(
    `${page.higherLevelFunction}${page.mountingLocation}_P${page.pageNumber}.dxf`,
    [{ name: 'AutoCAD DXF', extensions: ['dxf'] }],
    lines.join('\n')
  );
}
