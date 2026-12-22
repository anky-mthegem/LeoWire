import {
  MacroDefinition,
  MacroGraphic,
  MacroRepresentationType,
  MacroSymbolEntry,
  MacroVariant,
  MacroWireEntry,
} from '../../types/schema';
import { GRID_SIZE } from '../../data/symbolLibrary';
import { snapToGrid } from '../../utils/geometry';

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function mapEplanRepType(raw?: string | null): MacroRepresentationType {
  const v = (raw || '').toLowerCase();
  if (v.includes('single') || v === '1' || v === 'singleline') return 'SingleLine';
  if (v.includes('overview') || v === '2' || v === 'übersicht') return 'Overview';
  if (v.includes('panel') || v.includes('mounting') || v === '4' || v === 'layout') return 'PanelLayout';
  return 'MultiLine';
}

function mapEplanSymbolToLeoWire(symbolName: string, dtPrefix: string): string {
  const s = symbolName.toLowerCase();
  const p = dtPrefix.toUpperCase();
  if (s.includes('motor') || p.startsWith('-M') || p === 'M') return 'load-motor-3ph';
  if (s.includes('lamp') || s.includes('light') || p.startsWith('-H') || p === 'H') return 'load-pilot-lamp';
  if (s.includes('estop') || s.includes('emergency')) return 'sw-estop';
  if (s.includes('stop') || s.includes('nc_pb')) return 'sw-pb-nc';
  if (s.includes('start') || s.includes('pushbutton') || p.startsWith('-S') || p === 'S') return 'sw-pb-no';
  if (s.includes('overload') || s.includes('thermal')) return 'brk-overload-3p';
  if (s.includes('fuse') || p.startsWith('-F') || p === 'F') return 'brk-fuse-1p';
  if (s.includes('breaker') || s.includes('mcb') || p.startsWith('-Q') || p === 'Q') {
    return s.includes('3') ? 'brk-mcb-3p' : 'brk-mcb-1p';
  }
  if (s.includes('coil') || s.includes('contactor_coil')) return 'coil-contactor';
  if (s.includes('power_contact') || s.includes('3p_contact')) return 'cnt-power-3p';
  if (s.includes('nc') || s.includes('break')) return 'cnt-nc-1p';
  if (s.includes('no') || s.includes('make') || p.startsWith('-K') || p === 'K') return 'cnt-no-1p';
  if (s.includes('psu') || s.includes('24v') || p.startsWith('-G') || p === 'G') return 'pwr-24vdc-psu';
  if (s.includes('terminal') || p.startsWith('-X') || p === 'X') return 'term-1p';
  if (s.includes('plc') || s.includes('do') || s.includes('dq')) return 'plc-do-card';
  if (s.includes('di')) return 'plc-di-card';
  return 'coil-contactor';
}

const MAX_EPLAN_XML_BYTES = 5 * 1024 * 1024;

interface ScannedTag {
  name: string;
  attrs: Record<string, string>;
  isClosing: boolean;
  selfClosing: boolean;
  endIndex: number;
  startIndex: number;
}

function parseAttributesLinear(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  let i = 0;
  const len = attrText.length;

  while (i < len) {
    while (i < len && /\s/.test(attrText[i])) i++;
    if (i >= len) break;

    const nameStart = i;
    while (i < len && !/[\s=/>]/.test(attrText[i])) i++;
    const name = attrText.slice(nameStart, i).toLowerCase();
    if (!name) {
      i++;
      continue;
    }

    while (i < len && /\s/.test(attrText[i])) i++;
    if (attrText[i] !== '=') {
      attrs[name] = '';
      continue;
    }
    i++; // skip '='
    while (i < len && /\s/.test(attrText[i])) i++;

    const quote = attrText[i];
    if (quote === '"' || quote === "'") {
      i++;
      const valStart = i;
      const closeIdx = attrText.indexOf(quote, i);
      if (closeIdx === -1) {
        attrs[name] = attrText.slice(valStart);
        break;
      }
      attrs[name] = attrText.slice(valStart, closeIdx);
      i = closeIdx + 1;
    } else {
      const valStart = i;
      while (i < len && !/[\s/>]/.test(attrText[i])) i++;
      attrs[name] = attrText.slice(valStart, i);
    }
  }

  return attrs;
}

function scanXmlTagsLinear(xml: string): ScannedTag[] {
  const tags: ScannedTag[] = [];
  let pos = 0;
  const len = xml.length;

  while (pos < len) {
    const lt = xml.indexOf('<', pos);
    if (lt === -1) break;

    // Skip comments and processing instructions linearly
    if (xml.startsWith('<!--', lt)) {
      const endComment = xml.indexOf('-->', lt + 4);
      pos = endComment === -1 ? len : endComment + 3;
      continue;
    }
    if (xml.startsWith('<?', lt) || xml.startsWith('<!', lt)) {
      const endPi = xml.indexOf('>', lt + 2);
      pos = endPi === -1 ? len : endPi + 1;
      continue;
    }

    const gt = xml.indexOf('>', lt + 1);
    if (gt === -1) break;

    const rawInside = xml.slice(lt + 1, gt).trim();
    pos = gt + 1;
    if (!rawInside) continue;

    const isClosing = rawInside.startsWith('/');
    const selfClosing = !isClosing && rawInside.endsWith('/');
    const body = rawInside.slice(isClosing ? 1 : 0, selfClosing ? -1 : undefined).trim();
    if (!body) continue;

    let spaceIdx = -1;
    for (let k = 0; k < body.length; k++) {
      if (/\s/.test(body[k])) {
        spaceIdx = k;
        break;
      }
    }

    const name = (spaceIdx === -1 ? body : body.slice(0, spaceIdx)).toLowerCase();
    const attrText = spaceIdx === -1 ? '' : body.slice(spaceIdx + 1);
    tags.push({
      name,
      attrs: attrText ? parseAttributesLinear(attrText) : {},
      isClosing,
      selfClosing,
      startIndex: lt,
      endIndex: gt + 1,
    });
  }

  return tags;
}

function getAttr(attrs: Record<string, string>, name: string): string | undefined {
  return attrs[name.toLowerCase()];
}

/**
 * Parses an EPLAN P8 XML macro (.ema / .ems / .emp / .xml) into a LeoWire MacroDefinition.
 * Supports both EPLAN <MacroVariant> / <Function> / <SymbolReference> XML and simplified
 * <EplanP8Macro> XML exports. Uses linear tag scanning to prevent ReDoS.
 */
export function parseEplanMacroXml(xmlText: string, fileName = 'EPLAN_Macro.ema'): MacroDefinition {
  if (xmlText.length > MAX_EPLAN_XML_BYTES) {
    throw new Error('Invalid EPLAN macro: file exceeds 5 MB size limit.');
  }

  const trimmed = xmlText.trim();
  if (!trimmed.startsWith('<')) {
    throw new Error('Invalid EPLAN macro: expected XML content (.ema / .ems / .emp).');
  }

  const allTags = scanXmlTagsLinear(trimmed);
  const macroTag = allTags.find(
    (t) =>
      !t.isClosing &&
      (t.name === 'eplanp8macro' ||
        t.name === 'macro' ||
        t.name === 'windowmacro' ||
        t.name === 'symbolmacro')
  );
  const macroName =
    (macroTag && (getAttr(macroTag.attrs, 'Name') || getAttr(macroTag.attrs, 'Description'))) ||
    fileName.replace(/\.(ema|ems|emp|xml)$/i, '');
  const manufacturer = (macroTag && getAttr(macroTag.attrs, 'Manufacturer')) || 'EPLAN Import';
  const category = (macroTag && getAttr(macroTag.attrs, 'Category')) || 'EPLAN Macros';

  // Split into <MacroVariant ...>...</MacroVariant> blocks linearly, or treat whole doc as 1 variant
  const variantBlocks: { attrs: Record<string, string>; tags: ScannedTag[] }[] = [];
  for (let i = 0; i < allTags.length; i++) {
    const t = allTags[i];
    if (!t.isClosing && t.name === 'macrovariant') {
      const innerTags: ScannedTag[] = [];
      let j = i + 1;
      while (j < allTags.length && !(allTags[j].isClosing && allTags[j].name === 'macrovariant')) {
        innerTags.push(allTags[j]);
        j++;
      }
      variantBlocks.push({ attrs: t.attrs, tags: innerTags });
      i = j;
    }
  }
  if (variantBlocks.length === 0) {
    variantBlocks.push({ attrs: {}, tags: allTags });
  }

  const variants: MacroVariant[] = variantBlocks.map((blk, idx) => {
    const vName =
      getAttr(blk.attrs, 'Name') ||
      getAttr(blk.attrs, 'Variant') ||
      `Variant ${String.fromCharCode(65 + idx)}`;
    const repType = mapEplanRepType(
      getAttr(blk.attrs, 'RepresentationType') || getAttr(blk.attrs, 'Type')
    );

    const symbols: MacroSymbolEntry[] = [];
    const wires: MacroWireEntry[] = [];
    const graphics: MacroGraphic[] = [];

    for (const tag of blk.tags) {
      if (tag.isClosing) continue;

      if (tag.name === 'function' || tag.name === 'symbolreference' || tag.name === 'symbol') {
        const symName =
          getAttr(tag.attrs, 'SymbolName') ||
          getAttr(tag.attrs, 'Name') ||
          getAttr(tag.attrs, 'Type') ||
          '';
        const dt = getAttr(tag.attrs, 'DeviceTag') || getAttr(tag.attrs, 'DT') || '';
        const fnText = getAttr(tag.attrs, 'FunctionText') || getAttr(tag.attrs, 'Description') || symName;
        const rawX = Number(getAttr(tag.attrs, 'X') || getAttr(tag.attrs, 'PosX') || 0);
        const rawY = Number(getAttr(tag.attrs, 'Y') || getAttr(tag.attrs, 'PosY') || 0);
        const rotVal = Number(getAttr(tag.attrs, 'Rotation') || 0) % 360;
        const rotation = ([0, 90, 180, 270].includes(rotVal) ? rotVal : 0) as 0 | 90 | 180 | 270;

        const pxX = snapToGrid(Math.abs(rawX) < 15 ? rawX * GRID_SIZE : rawX, GRID_SIZE);
        const pxY = snapToGrid(Math.abs(rawY) < 15 ? rawY * GRID_SIZE : rawY, GRID_SIZE);

        symbols.push({
          symbolDefId: mapEplanSymbolToLeoWire(symName, dt),
          offsetX: pxX,
          offsetY: pxY,
          rotation,
          functionText: fnText || 'EPLAN Function',
          technicalData: getAttr(tag.attrs, 'TechnicalData') || '',
        });
      } else if (tag.name === 'line' || tag.name === 'wire') {
        const x1 = Number(getAttr(tag.attrs, 'X1') || 0);
        const y1 = Number(getAttr(tag.attrs, 'Y1') || 0);
        const x2 = Number(getAttr(tag.attrs, 'X2') || 0);
        const y2 = Number(getAttr(tag.attrs, 'Y2') || 0);
        wires.push({
          points: [
            { x: snapToGrid(x1, GRID_SIZE), y: snapToGrid(y1, GRID_SIZE) },
            { x: snapToGrid(x2, GRID_SIZE), y: snapToGrid(y2, GRID_SIZE) },
          ],
          netName: getAttr(tag.attrs, 'Net') || '',
          color: getAttr(tag.attrs, 'Color') || 'BK',
        });
      }
    }

    // Fallback: if EPLAN file had no explicit Function/Symbol tags, create a clean overview block
    if (symbols.length === 0) {
      symbols.push({
        symbolDefId: 'coil-contactor',
        offsetX: 20,
        offsetY: 20,
        functionText: macroName,
        technicalData: 'EPLAN Macro',
      });
      graphics.push({
        type: 'rect',
        x: 0,
        y: 0,
        width: 120,
        height: 100,
        color: '#38bdf8',
      });
    }

    // Normalize offsets so top-left is (0, 0)
    let minX = Infinity;
    let minY = Infinity;
    let maxX = 80;
    let maxY = 80;
    for (const s of symbols) {
      minX = Math.min(minX, s.offsetX);
      minY = Math.min(minY, s.offsetY);
      maxX = Math.max(maxX, s.offsetX + 60);
      maxY = Math.max(maxY, s.offsetY + 80);
    }
    if (Number.isFinite(minX) && (minX !== 0 || minY !== 0)) {
      for (const s of symbols) {
        s.offsetX = snapToGrid(s.offsetX - minX, GRID_SIZE);
        s.offsetY = snapToGrid(s.offsetY - minY, GRID_SIZE);
      }
      for (const w of wires) {
        w.points = w.points.map((pt) => ({
          x: snapToGrid(pt.x - minX, GRID_SIZE),
          y: snapToGrid(pt.y - minY, GRID_SIZE),
        }));
      }
      maxX -= minX;
      maxY -= minY;
    }

    return {
      id: makeId('eplan-var'),
      name: vName,
      representationType: repType,
      symbols,
      wires,
      graphics,
      width: Math.max(4, Math.ceil(maxX / GRID_SIZE)),
      height: Math.max(4, Math.ceil(maxY / GRID_SIZE)),
    };
  });

  return {
    id: makeId('eplan-macro'),
    name: macroName,
    manufacturer,
    category,
    variants,
    defaultVariantId: variants[0].id,
  };
}
