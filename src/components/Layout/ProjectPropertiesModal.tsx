import React, { useEffect, useState } from 'react';
import { FolderOpen, Plus, RefreshCw, Settings2, Trash2, X } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { PROJECT_TEMPLATES } from '../../data/projectTemplates';
import {
  createWireColorScheme,
  WIRE_COLOR_PALETTE,
  WIRE_COLOR_PRESET_LABELS,
} from '../../data/wireColorPresets';
import { WireColorDropdownItem, WireColorSelect } from './WireColorSelect';
import type {
  ProjectProperties,
  ProjectRevisionEntry,
  ProjectSettings,
  ProjectStructureSettings,
  ProjectTemplateId,
  StandardType,
  WireColorCodeEntry,
  WireColorStandardPreset,
  WireColorStandardPresetId,
} from '../../types/schema';

type PropsTab = 'properties' | 'structure' | 'settings' | 'revision' | 'wireColors';

const PALETTE_DROPDOWN_ITEMS: WireColorDropdownItem[] = WIRE_COLOR_PALETTE.map((p) => ({
  value: p.colorName,
  label: p.colorName,
  hex: p.hex,
  stripeHex: p.stripeHex,
}));

export const ProjectPropertiesModal: React.FC = () => {
  const {
    project,
    projectPropertiesModalOpen,
    setProjectPropertiesModalOpen,
    updateProjectFull,
    applyWireColorSchemeToAllWires,
  } = useProjectStore();

  const [tab, setTab] = useState<PropsTab>('properties');
  const [name, setName] = useState('');
  const [storagePath, setStoragePath] = useState('');
  const [templateId, setTemplateId] = useState<ProjectTemplateId>('IEC_tpl001');
  const [createdAt, setCreatedAt] = useState('');
  const [creator, setCreator] = useState('');
  const [standard, setStandard] = useState<StandardType>('IEC');
  const [props, setProps] = useState<ProjectProperties>({});
  const [structure, setStructure] = useState<ProjectStructureSettings>({
    higherLevelFunction: '=A1',
    higherLevelMode: 'Identifying',
    mountingLocation: '+CAB1',
    separator: '.',
    mandatoryStructure: false,
  });
  const [settings, setSettings] = useState<ProjectSettings>({
    units: 'metric',
    plotFrame: 'IEC_A3_Landscape',
    symbolLibraries: ['IEC_Sym_Ess', 'SPECIAL'],
    xrefFormat: 'Page.Column',
    deviceTagFormat: '-<Prefix><Counter>',
    wireNumberFormat: '<Page><Column>',
    primaryLanguage: 'en_US',
    secondaryLanguage: '',
  });
  const [revisions, setRevisions] = useState<ProjectRevisionEntry[]>([]);
  const [wireColorScheme, setWireColorScheme] = useState<WireColorStandardPreset>(() =>
    createWireColorScheme('INDIA_RYB')
  );
  const [appliedWiresBanner, setAppliedWiresBanner] = useState(false);

  useEffect(() => {
    if (!project || !projectPropertiesModalOpen) return;
    setName(project.name);
    setStoragePath(project.storagePath || '');
    setTemplateId(project.templateId || 'IEC_tpl001');
    setCreatedAt(project.createdAt ? project.createdAt.slice(0, 16) : '');
    setCreator(project.author || '');
    setStandard(project.standard);
    setProps({
      description: '',
      jobNumber: '',
      commissionNumber: '',
      customerCompany: project.client || '',
      customerAddress: '',
      customerCity: '',
      customerCountry: '',
      customerContact: '',
      customerPhoneEmail: '',
      manufacturerName: '',
      manufacturerAddress: '',
      manufacturerLogoPath: '',
      drawnBy: project.author || '',
      drawnDate: project.createdAt.slice(0, 10),
      checkedBy: '',
      checkedDate: '',
      approvedBy: '',
      approvedDate: '',
      revisionIndex: project.revision || 'R1.0',
      revisionDate: project.updatedAt.slice(0, 10),
      voltageSupply: project.standard === 'IEC' ? '3~ 400VAC 50Hz' : '3~ 480VAC 60Hz',
      controlVoltage: '24VDC',
      standardsApplied: '',
      notes: '',
      ...project.properties,
    });
    setStructure({
      higherLevelFunction: '=A1',
      higherLevelMode: 'Identifying',
      mountingLocation: '+CAB1',
      functionalAssignment: '',
      installationSite: '',
      documentType: '',
      userDefinedStructure: '',
      separator: '.',
      mandatoryStructure: false,
      ...project.structure,
    });
    setSettings({
      units: project.standard === 'IEC' ? 'metric' : 'imperial',
      plotFrame: project.standard === 'IEC' ? 'IEC_A3_Landscape' : 'NFPA_B_Landscape',
      symbolLibraries: ['IEC_Sym_Ess', 'SPECIAL'],
      xrefFormat: 'Page.Column',
      deviceTagFormat: '-<Prefix><Counter>',
      wireNumberFormat: '<Page><Column>',
      primaryLanguage: 'en_US',
      secondaryLanguage: '',
      ...project.settings,
    });
    setRevisions(project.revisionsHistory || []);
    setWireColorScheme(
      project.wireColorScheme
        ? {
            preset: project.wireColorScheme.preset,
            entries: project.wireColorScheme.entries.map((e) => ({ ...e })),
          }
        : createWireColorScheme('INDIA_RYB')
    );
    setAppliedWiresBanner(false);
  }, [project, projectPropertiesModalOpen]);

  if (!projectPropertiesModalOpen || !project) return null;

  const handleBrowseFolder = async () => {
    if (window.leowireAPI?.selectFolder) {
      const folder = await window.leowireAPI.selectFolder();
      if (folder) setStoragePath(folder);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProjectFull({
      name: name.trim() || project.name,
      storagePath: storagePath.trim() || undefined,
      templateId,
      createdAt: createdAt ? new Date(createdAt).toISOString() : project.createdAt,
      client: props.customerCompany ?? project.client,
      author: creator.trim() || props.drawnBy || project.author,
      revision: props.revisionIndex ?? project.revision,
      standard,
      properties: props,
      structure,
      settings,
      revisionsHistory: revisions,
      wireColorScheme,
    });
    setProjectPropertiesModalOpen(false);
  };

  const handlePresetChange = (nextPreset: WireColorStandardPresetId) => {
    setAppliedWiresBanner(false);
    if (nextPreset === 'CUSTOM') {
      setWireColorScheme((prev) => ({ ...prev, preset: 'CUSTOM' }));
    } else {
      setWireColorScheme(createWireColorScheme(nextPreset));
    }
  };

  const handleAddColorRow = () => {
    setAppliedWiresBanner(false);
    const newEntry: WireColorCodeEntry = {
      id: `wc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      netPattern: '',
      colorName: 'Violet',
      hex: '#8B5CF6',
      represents: '',
    };
    setWireColorScheme((prev) => ({
      preset: 'CUSTOM',
      entries: [...prev.entries, newEntry],
    }));
  };

  const handleUpdateColorRow = (id: string, patch: Partial<WireColorCodeEntry>) => {
    setAppliedWiresBanner(false);
    setWireColorScheme((prev) => ({
      preset: 'CUSTOM',
      entries: prev.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const handleDeleteColorRow = (id: string) => {
    setAppliedWiresBanner(false);
    setWireColorScheme((prev) => ({
      preset: 'CUSTOM',
      entries: prev.entries.filter((e) => e.id !== id),
    }));
  };

  const handleApplyToExistingWires = () => {
    updateProjectFull({ wireColorScheme });
    applyWireColorSchemeToAllWires();
    setAppliedWiresBanner(true);
  };

  const addRevision = () => {
    setRevisions((prev) => [
      ...prev,
      {
        index: `R${prev.length + 1}.0`,
        description: 'Revision update',
        date: new Date().toISOString().slice(0, 10),
        author: props.drawnBy || project.author || 'Engineer',
        approvalState: 'Draft',
      },
    ]);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={() => setProjectPropertiesModalOpen(false)}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-cad-panel border border-cad-border rounded-lg shadow-2xl text-xs"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-cad-border">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
            <Settings2 className="w-4 h-4 text-cyan-400" />
            <span>Project Properties — {name || project.name}</span>
          </div>
          <button
            type="button"
            onClick={() => setProjectPropertiesModalOpen(false)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap border-b border-cad-border px-4 bg-cad-surface/40">
          {(
            [
              { id: 'properties', label: '1. Properties' },
              { id: 'structure', label: '2. Structure (IEC 81346)' },
              { id: 'settings', label: '3. Data / Settings' },
              { id: 'revision', label: '4. Revision' },
              { id: 'wireColors', label: '5. Wire Color Coding' },
            ] as { id: PropsTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 font-medium border-b-2 transition ${
                tab === t.id
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === 'properties' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1 col-span-2">
                  <span className="text-slate-400">Project Name</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Standard</span>
                  <select
                    value={standard}
                    onChange={(e) => setStandard(e.target.value as StandardType)}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  >
                    <option value="IEC">IEC 60617 / 81346</option>
                    <option value="NFPA">NFPA / IEEE</option>
                  </select>
                </label>
                <div className="space-y-1 col-span-2">
                  <span className="text-slate-400">Storage Location</span>
                  <div className="flex gap-1.5">
                    <input
                      value={storagePath}
                      onChange={(e) => setStoragePath(e.target.value)}
                      placeholder="working directory"
                      className="flex-1 bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleBrowseFolder}
                      disabled={!window.leowireAPI?.selectFolder}
                      title="Select project folder"
                      className="px-2.5 py-1.5 rounded bg-cad-surface hover:bg-cad-hover border border-cad-border text-slate-200 flex items-center gap-1 disabled:opacity-40"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                      <span>Browse</span>
                    </button>
                  </div>
                </div>
                <label className="block space-y-1">
                  <span className="text-slate-400">Template</span>
                  <select
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value as ProjectTemplateId)}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  >
                    {PROJECT_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1 col-span-2">
                  <span className="text-slate-400">Creation Date</span>
                  <input
                    type="datetime-local"
                    value={createdAt}
                    onChange={(e) => setCreatedAt(e.target.value)}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Creator</span>
                  <input
                    value={creator}
                    onChange={(e) => setCreator(e.target.value)}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1 col-span-3">
                  <span className="text-slate-400">Project Description</span>
                  <input
                    value={props.description || ''}
                    onChange={(e) => setProps({ ...props, description: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Job / Order Number</span>
                  <input
                    value={props.jobNumber || ''}
                    onChange={(e) => setProps({ ...props, jobNumber: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Commission / Project #</span>
                  <input
                    value={props.commissionNumber || ''}
                    onChange={(e) => setProps({ ...props, commissionNumber: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Standards Applied</span>
                  <input
                    value={props.standardsApplied || ''}
                    onChange={(e) => setProps({ ...props, standardsApplied: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
              </div>

              <div className="pt-2 border-t border-cad-border grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-slate-400">Customer Company</span>
                  <input
                    value={props.customerCompany || ''}
                    onChange={(e) => setProps({ ...props, customerCompany: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Customer Address</span>
                  <input
                    value={props.customerAddress || ''}
                    onChange={(e) => setProps({ ...props, customerAddress: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">City / Country</span>
                  <input
                    value={`${props.customerCity || ''}${props.customerCountry ? `, ${props.customerCountry}` : ''}`}
                    onChange={(e) => {
                      const [city, ...rest] = e.target.value.split(',');
                      setProps({
                        ...props,
                        customerCity: city?.trim() || '',
                        customerCountry: rest.join(',').trim(),
                      });
                    }}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Customer Contact</span>
                  <input
                    value={props.customerContact || ''}
                    onChange={(e) => setProps({ ...props, customerContact: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1 col-span-2">
                  <span className="text-slate-400">Phone / Email</span>
                  <input
                    value={props.customerPhoneEmail || ''}
                    onChange={(e) => setProps({ ...props, customerPhoneEmail: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
              </div>

              <div className="pt-2 border-t border-cad-border grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-slate-400">Manufacturer Name</span>
                  <input
                    value={props.manufacturerName || ''}
                    onChange={(e) => setProps({ ...props, manufacturerName: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Manufacturer Address</span>
                  <input
                    value={props.manufacturerAddress || ''}
                    onChange={(e) => setProps({ ...props, manufacturerAddress: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Logo Path</span>
                  <input
                    value={props.manufacturerLogoPath || ''}
                    onChange={(e) => setProps({ ...props, manufacturerLogoPath: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
              </div>

              <div className="pt-2 border-t border-cad-border grid grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-slate-400">Drawn By</span>
                  <input
                    value={props.drawnBy || ''}
                    onChange={(e) => setProps({ ...props, drawnBy: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Drawn Date</span>
                  <input
                    type="date"
                    value={props.drawnDate || ''}
                    onChange={(e) => setProps({ ...props, drawnDate: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Checked By</span>
                  <input
                    value={props.checkedBy || ''}
                    onChange={(e) => setProps({ ...props, checkedBy: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Checked Date</span>
                  <input
                    type="date"
                    value={props.checkedDate || ''}
                    onChange={(e) => setProps({ ...props, checkedDate: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Approved By</span>
                  <input
                    value={props.approvedBy || ''}
                    onChange={(e) => setProps({ ...props, approvedBy: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Approved Date</span>
                  <input
                    type="date"
                    value={props.approvedDate || ''}
                    onChange={(e) => setProps({ ...props, approvedDate: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Voltage Supply</span>
                  <input
                    value={props.voltageSupply || ''}
                    onChange={(e) => setProps({ ...props, voltageSupply: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Control Voltage</span>
                  <input
                    value={props.controlVoltage || ''}
                    onChange={(e) => setProps({ ...props, controlVoltage: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-slate-400">Notes / Remarks</span>
                <textarea
                  rows={2}
                  value={props.notes || ''}
                  onChange={(e) => setProps({ ...props, notes: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                />
              </label>
            </div>
          )}

          {tab === 'structure' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-slate-400">Higher-Level Function (=)</span>
                <input
                  value={structure.higherLevelFunction}
                  onChange={(e) =>
                    setStructure({ ...structure, higherLevelFunction: e.target.value })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Higher-Level Mode</span>
                <select
                  value={structure.higherLevelMode}
                  onChange={(e) =>
                    setStructure({
                      ...structure,
                      higherLevelMode: e.target.value as 'Identifying' | 'Describing',
                    })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                >
                  <option value="Identifying">Identifying</option>
                  <option value="Describing">Describing</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Mounting Location (+)</span>
                <input
                  value={structure.mountingLocation}
                  onChange={(e) =>
                    setStructure({ ...structure, mountingLocation: e.target.value })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Higher-Level Function # (==)</span>
                <input
                  value={structure.functionalAssignment || ''}
                  onChange={(e) =>
                    setStructure({ ...structure, functionalAssignment: e.target.value })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Installation Site (++)</span>
                <input
                  value={structure.installationSite || ''}
                  onChange={(e) =>
                    setStructure({ ...structure, installationSite: e.target.value })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Document Type (&amp;)</span>
                <input
                  value={structure.documentType || ''}
                  onChange={(e) => setStructure({ ...structure, documentType: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">User-Defined (#)</span>
                <input
                  value={structure.userDefinedStructure || ''}
                  onChange={(e) =>
                    setStructure({ ...structure, userDefinedStructure: e.target.value })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Separator</span>
                <input
                  value={structure.separator}
                  onChange={(e) => setStructure({ ...structure, separator: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>

              <label className="col-span-2 flex items-center gap-2 pt-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={structure.mandatoryStructure}
                  onChange={(e) =>
                    setStructure({ ...structure, mandatoryStructure: e.target.checked })
                  }
                />
                <span>Mandatory IEC 81346 structure enforcement for new pages</span>
              </label>
            </div>
          )}

          {tab === 'settings' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-slate-400">Measurement Units</span>
                <select
                  value={settings.units}
                  onChange={(e) =>
                    setSettings({ ...settings, units: e.target.value as 'metric' | 'imperial' })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                >
                  <option value="metric">Metric (mm)</option>
                  <option value="imperial">Imperial (inch)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Default Plot Frame</span>
                <input
                  value={settings.plotFrame}
                  onChange={(e) => setSettings({ ...settings, plotFrame: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>

              <label className="block space-y-1 col-span-2">
                <span className="text-slate-400">Active Symbol Libraries (comma-separated)</span>
                <input
                  value={settings.symbolLibraries.join(', ')}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      symbolLibraries: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Cross-Reference Format</span>
                <select
                  value={settings.xrefFormat}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      xrefFormat: e.target.value as 'Page.Column' | 'Full.Zone',
                    })
                  }
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 text-slate-100"
                >
                  <option value="Page.Column">Page.Column (e.g. /2.4)</option>
                  <option value="Full.Zone">Full.Zone (e.g. =A1+CAB1/2.B4)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Device Tag Format</span>
                <input
                  value={settings.deviceTagFormat}
                  onChange={(e) => setSettings({ ...settings, deviceTagFormat: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Wire Number Format</span>
                <input
                  value={settings.wireNumberFormat}
                  onChange={(e) => setSettings({ ...settings, wireNumberFormat: e.target.value })}
                  className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-slate-400">Primary Lang</span>
                  <input
                    value={settings.primaryLanguage}
                    onChange={(e) => setSettings({ ...settings, primaryLanguage: e.target.value })}
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Secondary Lang</span>
                  <input
                    value={settings.secondaryLanguage || ''}
                    onChange={(e) =>
                      setSettings({ ...settings, secondaryLanguage: e.target.value })
                    }
                    className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'revision' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                  Revision History ({revisions.length})
                </span>
                <button
                  type="button"
                  onClick={addRevision}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Revision</span>
                </button>
              </div>

              <div className="space-y-2">
                {revisions.map((rev, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-cad-bg p-2 rounded border border-cad-border"
                  >
                    <input
                      value={rev.index}
                      onChange={(e) =>
                        setRevisions((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, index: e.target.value } : r))
                        )
                      }
                      className="col-span-2 bg-cad-panel border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                      placeholder="R1.0"
                    />
                    <input
                      value={rev.description}
                      onChange={(e) =>
                        setRevisions((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, description: e.target.value } : r
                          )
                        )
                      }
                      className="col-span-4 bg-cad-panel border border-cad-border rounded px-2 py-1 text-slate-100"
                      placeholder="Description"
                    />
                    <input
                      type="date"
                      value={rev.date}
                      onChange={(e) =>
                        setRevisions((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, date: e.target.value } : r))
                        )
                      }
                      className="col-span-2 bg-cad-panel border border-cad-border rounded px-1.5 py-1 font-mono text-slate-100"
                    />
                    <input
                      value={rev.author}
                      onChange={(e) =>
                        setRevisions((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, author: e.target.value } : r))
                        )
                      }
                      className="col-span-2 bg-cad-panel border border-cad-border rounded px-2 py-1 text-slate-100"
                      placeholder="Author"
                    />
                    <select
                      value={rev.approvalState}
                      onChange={(e) =>
                        setRevisions((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? {
                                  ...r,
                                  approvalState: e.target.value as ProjectRevisionEntry['approvalState'],
                                }
                              : r
                          )
                        )
                      }
                      className="col-span-1 bg-cad-panel border border-cad-border rounded px-1 py-1 text-slate-100"
                    >
                      <option value="Draft">Draft</option>
                      <option value="In Review">In Review</option>
                      <option value="Approved">Approved</option>
                      <option value="Released">Released</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setRevisions((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 flex justify-center text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'wireColors' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3 bg-cad-surface/40 border border-cad-border rounded p-3">
                <label className="block space-y-1 min-w-[260px] flex-1">
                  <span className="text-slate-400">Wire Color Standard Preset</span>
                  <select
                    value={wireColorScheme.preset}
                    onChange={(e) =>
                      handlePresetChange(e.target.value as WireColorStandardPresetId)
                    }
                    className="w-full bg-cad-bg border border-cad-border rounded px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="INDIA_RYB">
                      {WIRE_COLOR_PRESET_LABELS.INDIA_RYB}
                    </option>
                    <option value="BIS_IS11353_IEC">
                      {WIRE_COLOR_PRESET_LABELS.BIS_IS11353_IEC}
                    </option>
                    <option value="IEC_60204_1">
                      {WIRE_COLOR_PRESET_LABELS.IEC_60204_1}
                    </option>
                    <option value="CUSTOM">
                      {WIRE_COLOR_PRESET_LABELS.CUSTOM}
                    </option>
                  </select>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyToExistingWires}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-medium transition"
                    title="Re-color existing wires in all schematic pages based on Net Name rules"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Apply to Existing Wires</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddColorRow}
                    className="flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 font-medium transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Color Rule</span>
                  </button>
                </div>
              </div>

              {appliedWiresBanner && (
                <div className="px-3 py-1.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[11px]">
                  Wire color rules applied to all matching nets in the project.
                </div>
              )}

              <div className="border border-cad-border rounded overflow-visible">
                <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-cad-surface/60 border-b border-cad-border text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <div className="col-span-2">Net / Rule Key</div>
                  <div className="col-span-4">Wire Color</div>
                  <div className="col-span-5">Represents / Meaning</div>
                  <div className="col-span-1 text-center">Del</div>
                </div>

                <div className="divide-y divide-cad-border/60">
                  {wireColorScheme.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="grid grid-cols-12 gap-2 px-3 py-2 items-center bg-cad-bg/40 hover:bg-cad-hover/30"
                    >
                      <div className="col-span-2">
                        <input
                          value={entry.netPattern}
                          onChange={(e) =>
                            handleUpdateColorRow(entry.id, { netPattern: e.target.value })
                          }
                          placeholder="e.g. L1, PE"
                          className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 font-mono text-slate-100"
                        />
                      </div>

                      <div className="col-span-4">
                        <WireColorSelect
                          value={entry.colorName}
                          options={PALETTE_DROPDOWN_ITEMS}
                          onChange={(item) =>
                            handleUpdateColorRow(entry.id, {
                              colorName: item.label,
                              hex: item.hex,
                              stripeHex: item.stripeHex,
                            })
                          }
                        />
                      </div>

                      <div className="col-span-5">
                        <input
                          value={entry.represents}
                          onChange={(e) =>
                            handleUpdateColorRow(entry.id, { represents: e.target.value })
                          }
                          placeholder="Describe what this wire color represents..."
                          className="w-full bg-cad-bg border border-cad-border rounded px-2 py-1 text-slate-100"
                        />
                      </div>

                      <div className="col-span-1 flex justify-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteColorRow(entry.id)}
                          className="p-1 text-slate-400 hover:text-red-400 transition"
                          title="Delete color rule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {wireColorScheme.entries.length === 0 && (
                    <div className="p-4 text-center text-slate-500">
                      No wire color rules defined. Click &ldquo;Add Color Rule&rdquo; or select a preset above.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-cad-border">
          <button
            type="button"
            onClick={() => setProjectPropertiesModalOpen(false)}
            className="px-3 py-1.5 rounded border border-cad-border text-slate-300 hover:bg-cad-hover"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            Save Properties
          </button>
        </div>
      </form>
    </div>
  );
};
