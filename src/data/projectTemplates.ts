import {
  CURRENT_SCHEMA_VERSION,
  Project,
  ProjectTemplateId,
  StandardType,
} from '../types/schema';
import { DEFAULT_PARTS_DATABASE } from './symbolLibrary';
import { SIEMENS_S7_1200_MACRO } from './parts/siemensS71200';
import { createWireColorScheme } from './wireColorPresets';

export interface ProjectTemplateMetadata {
  id: ProjectTemplateId;
  name: string;
  standard: StandardType;
  description: string;
  plotFrame: string;
  symbolLibraries: string[];
  units: 'metric' | 'imperial';
  voltageSupply: string;
  controlVoltage: string;
  standardsApplied: string;
}

export const PROJECT_TEMPLATES: ProjectTemplateMetadata[] = [
  {
    id: 'IEC_tpl001',
    name: 'IEC_tpl001 — IEC 81346 Standard Project',
    standard: 'IEC',
    description:
      'Metric IEC 81346 / EN 60204-1 template with A3 landscape plot frame, IEC symbol libraries, =A1+CAB1 structure, Cover Sheet & Multi-Line Schematic.',
    plotFrame: 'IEC_A3_Landscape',
    symbolLibraries: ['IEC_Sym_Ess', 'IEC_Power', 'IEC_PLC', 'SPECIAL'],
    units: 'metric',
    voltageSupply: '3~ 400VAC 50Hz',
    controlVoltage: '24VDC',
    standardsApplied: 'IEC 81346 / IEC 60617 / EN 60204-1',
  },
  {
    id: 'NFPA_tpl001',
    name: 'NFPA_tpl001 — NFPA 79 / UL 508A Project',
    standard: 'NFPA',
    description:
      'Imperial NFPA 79 / UL 508A ladder-style template with ANSI B plot frame, NFPA symbol libraries, 480VAC / 24VDC defaults.',
    plotFrame: 'NFPA_B_Landscape',
    symbolLibraries: ['NFPA_Sym_Ess', 'NFPA_Ladder', 'SPECIAL'],
    units: 'imperial',
    voltageSupply: '3~ 480VAC 60Hz',
    controlVoltage: '24VDC',
    standardsApplied: 'NFPA 79 / UL 508A / ANSI Y32.2',
  },
  {
    id: 'Empty_IEC_tpl',
    name: 'Empty_IEC_tpl — Minimal Blank IEC Project',
    standard: 'IEC',
    description:
      'Clean single-sheet IEC project with minimal defaults and empty schematic canvas ready for custom structure.',
    plotFrame: 'IEC_A3_Landscape',
    symbolLibraries: ['IEC_Sym_Ess', 'SPECIAL'],
    units: 'metric',
    voltageSupply: '3~ 400VAC 50Hz',
    controlVoltage: '24VDC',
    standardsApplied: 'IEC 81346',
  },
];

export interface CreateProjectFromTemplateOptions {
  name: string;
  storagePath?: string;
  templateId: ProjectTemplateId;
  createdAt?: string;
  creator?: string;
}

export function createProjectFromTemplate(opts: CreateProjectFromTemplateOptions): Project {
  const tpl =
    PROJECT_TEMPLATES.find((t) => t.id === opts.templateId) || PROJECT_TEMPLATES[0];
  const now = opts.createdAt || new Date().toISOString();
  const dateShort = now.slice(0, 10);
  const creator = opts.creator?.trim() || 'Engineer';
  const isEmpty = tpl.id === 'Empty_IEC_tpl';

  const pages: Project['pages'] = isEmpty
    ? [
        {
          id: `page-${Math.random().toString(36).slice(2, 9)}`,
          higherLevelFunction: '=A1',
          mountingLocation: '+CAB1',
          pageNumber: 1,
          title: 'Schematic Sheet 1',
          sheetSize: 'A3',
          orientation: 'landscape',
          gridSpacing: 20,
          type: 'MultiLine',
          symbols: [],
          wires: [],
          interruptionPoints: [],
          annotations: [],
        },
      ]
    : [
        {
          id: `page-cover-${Math.random().toString(36).slice(2, 9)}`,
          higherLevelFunction: '=A1',
          mountingLocation: '+DOC',
          pageNumber: 1,
          title: 'Title Page / Cover Sheet',
          sheetSize: 'A3',
          orientation: 'landscape',
          gridSpacing: 20,
          type: 'Report',
          symbols: [],
          wires: [],
          interruptionPoints: [],
          annotations: [
            {
              id: `ann-${Math.random().toString(36).slice(2, 9)}`,
              pageId: '',
              x: 160,
              y: 220,
              text: `${opts.name.trim() || 'Untitled Project'} — ${tpl.standardsApplied}`,
              fontSize: 20,
              color: '#e2e8f0',
            },
          ],
        },
        {
          id: `page-sch-${Math.random().toString(36).slice(2, 9)}`,
          higherLevelFunction: '=A1',
          mountingLocation: '+CAB1',
          pageNumber: 2,
          title:
            tpl.standard === 'NFPA'
              ? 'Main Power Distribution (480VAC)'
              : 'Main Power Supply & Feeder (400VAC)',
          sheetSize: 'A3',
          orientation: 'landscape',
          gridSpacing: 20,
          type: 'MultiLine',
          symbols: [],
          wires: [],
          interruptionPoints: [],
          annotations: [],
        },
      ];

  // Fix annotation pageId reference on cover sheet
  if (!isEmpty && pages[0]?.annotations[0]) {
    pages[0].annotations[0].pageId = pages[0].id;
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: `proj-${Math.random().toString(36).slice(2, 9)}`,
    name: opts.name.trim() || 'Untitled_Project',
    client: '',
    author: creator,
    revision: 'R1.0',
    standard: tpl.standard,
    createdAt: now,
    updatedAt: now,
    storagePath: opts.storagePath?.trim() || undefined,
    templateId: tpl.id,
    properties: {
      description: `${tpl.standard} Electrical Schematic Project`,
      jobNumber: '',
      commissionNumber: '',
      customerCompany: '',
      customerAddress: '',
      customerCity: '',
      customerCountry: '',
      customerContact: '',
      customerPhoneEmail: '',
      manufacturerName: '',
      manufacturerAddress: '',
      drawnBy: creator,
      drawnDate: dateShort,
      checkedBy: '',
      checkedDate: '',
      approvedBy: '',
      approvedDate: '',
      revisionIndex: 'R1.0',
      revisionDate: dateShort,
      voltageSupply: tpl.voltageSupply,
      controlVoltage: tpl.controlVoltage,
      standardsApplied: tpl.standardsApplied,
      notes: '',
    },
    structure: {
      higherLevelFunction: '=A1',
      higherLevelMode: 'Identifying',
      mountingLocation: '+CAB1',
      functionalAssignment: '',
      installationSite: '',
      documentType: 'E',
      userDefinedStructure: '',
      separator: '.',
      mandatoryStructure: false,
    },
    settings: {
      units: tpl.units,
      plotFrame: tpl.plotFrame,
      symbolLibraries: [...tpl.symbolLibraries],
      xrefFormat: 'Page.Column',
      deviceTagFormat: tpl.standard === 'NFPA' ? '<Prefix><Counter>' : '-<Prefix><Counter>',
      wireNumberFormat: '<Page><Column>',
      primaryLanguage: 'en_US',
      secondaryLanguage: '',
    },
    revisionsHistory: [
      {
        index: 'R1.0',
        description: `Created from ${tpl.id}`,
        date: dateShort,
        author: creator,
        approvalState: 'Draft',
      },
    ],
    pages,
    partsDatabase: DEFAULT_PARTS_DATABASE,
    macros: [SIEMENS_S7_1200_MACRO],
    wireColorScheme: createWireColorScheme(
      tpl.standard === 'NFPA' ? 'IEC_60204_1' : 'INDIA_RYB'
    ),
    globalTags: [],
    reviewComments: [],
    panelPlacements: [],
  };
}
