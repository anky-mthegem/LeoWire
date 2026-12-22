import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  FileCode2,
  FolderTree,
  Layers,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { SYMBOL_MAP } from '../../data/symbolLibrary';
import { parseLeopage, serializeLeopage } from '../../core/exporters/leopage';
import { PanelDefinition, SchematicPage } from '../../types/schema';
import { PanelModal } from './PanelModal';

export const PageNavigator: React.FC = () => {
  const [tab, setTab] = useState<'pages' | 'devices' | 'panels'>('pages');
  const [panelModalOpen, setPanelModalOpen] = useState(false);
  const [editingPanel, setEditingPanel] = useState<PanelDefinition | null>(null);
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNumber, setEditNumber] = useState('');
  const [ioError, setIoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    project,
    activePageId,
    activePanelId,
    workspace,
    setActivePage,
    setActivePanel,
    addPage,
    duplicatePage,
    deletePage,
    duplicatePanel,
    deletePanel,
    jumpToElement,
    setWorkspace,
    setPendingSymbol,
  } = useProjectStore();

  // Group pages by Higher-Level Function + Mounting Location
  const groups = useMemo(() => {
    const map = new Map<string, NonNullable<typeof project>['pages']>();
    if (!project) return [];
    for (const p of project.pages) {
      const key = `${p.higherLevelFunction}${p.mountingLocation}`;
      const list = map.get(key) || [];
      list.push(p);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [project]);

  const devicesByTag = useMemo(() => {
    if (!project) return [];
    const partMap = new Map(project.partsDatabase.map((p) => [p.partNumber, p]));
    const map = new Map<
      string,
      {
        tag: string;
        partNumber: string;
        items: { id: string; pageId: string; pageNum: number; name: string; x: number; y: number; fnId?: string }[];
      }
    >();
    for (const p of project.pages) {
      for (const s of p.symbols) {
        const key = s.deviceTag || s.id;
        const entry = map.get(key) || { tag: key, partNumber: s.partNumber, items: [] };
        if (!entry.partNumber && s.partNumber) entry.partNumber = s.partNumber;
        entry.items.push({
          id: s.id,
          pageId: p.id,
          pageNum: p.pageNumber,
          name: SYMBOL_MAP[s.symbolDefId]?.name || s.functionText,
          x: s.x,
          y: s.y,
          fnId: s.functionTemplateId,
        });
        map.set(key, entry);
      }
    }
    return Array.from(map.values())
      .map((entry) => {
        const part = partMap.get(entry.partNumber);
        const placedFns = new Set(entry.items.map((i) => i.fnId).filter(Boolean));
        const unplaced = (part?.functionTemplates || []).filter((fn) => !placedFns.has(fn.id));
        return { ...entry, unplaced };
      })
      .sort((a, b) => a.tag.localeCompare(b.tag));
  }, [project]);

  if (!project) return null;

  const startEditing = (page: SchematicPage) => {
    setEditingPageId(page.id);
    setEditTitle(page.title);
    setEditNumber(String(page.pageNumber));
    setIoError(null);
  };

  const commitEdit = (pageId: string) => {
    const trimmedTitle = editTitle.trim();
    const parsedNum = Number.parseInt(editNumber, 10);
    if (!trimmedTitle) {
      setIoError('Page title cannot be empty.');
      return;
    }
    if (!Number.isFinite(parsedNum) || parsedNum < 1) {
      setIoError('Page number must be a positive integer.');
      return;
    }

    useProjectStore.setState((s) => {
      if (!s.project) return s;
      return {
        project: {
          ...s.project,
          pages: s.project.pages
            .map((p) => (p.id === pageId ? { ...p, title: trimmedTitle, pageNumber: parsedNum } : p))
            .sort((a, b) => a.pageNumber - b.pageNumber),
          updatedAt: new Date().toISOString(),
        },
      };
    });
    setEditingPageId(null);
    setIoError(null);
  };

  const handleExportPage = async (page: SchematicPage) => {
    setIoError(null);
    const content = serializeLeopage(page);
    const safeTitle = page.title.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'sheet';
    const defaultName = `page-${page.pageNumber}-${safeTitle}.leopage`;

    if (window.leowireAPI) {
      await window.leowireAPI.saveText({
        defaultName,
        filters: [{ name: 'LeoWire Page', extensions: ['leopage', 'json'] }],
        content,
      });
    } else {
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultName;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleImportPageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const imported = parseLeopage(text);

      useProjectStore.setState((s) => {
        if (!s.project) return s;
        const hasCollision = s.project.pages.some((p) => p.pageNumber === imported.pageNumber);
        const maxNum = s.project.pages.reduce((m, p) => Math.max(m, p.pageNumber), 0);
        const finalPage: SchematicPage = {
          ...imported,
          pageNumber: hasCollision ? maxNum + 1 : imported.pageNumber,
        };
        return {
          project: {
            ...s.project,
            pages: [...s.project.pages, finalPage].sort((a, b) => a.pageNumber - b.pageNumber),
            updatedAt: new Date().toISOString(),
          },
          activePageId: finalPage.id,
          selectedIds: [],
        };
      });
      setIoError(null);
    } catch (err) {
      setIoError(err instanceof Error ? err.message : 'Failed to import .leopage file.');
    }
  };

  return (
    <aside className="w-60 bg-cad-panel border-r border-cad-border flex flex-col shrink-0">
      <div className="h-9 px-2 border-b border-cad-border flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setTab('pages')}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium ${
              tab === 'pages' ? 'bg-cad-surface text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5 text-blue-400" />
            <span>Pages</span>
          </button>
          <button
            onClick={() => setTab('devices')}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium ${
              tab === 'devices' ? 'bg-cad-surface text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            <span>Devices</span>
          </button>
          <button
            onClick={() => setTab('panels')}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium ${
              tab === 'panels' ? 'bg-cad-surface text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>Panels</span>
          </button>
        </div>
        {tab === 'panels' && (
          <button
            onClick={() => {
              setEditingPanel(null);
              setPanelModalOpen(true);
            }}
            title="New 2D Panel"
            className="p-1 rounded hover:bg-cad-hover text-slate-300 hover:text-white"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
        {tab === 'pages' && (
          <div className="flex items-center gap-0.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".leopage,.json"
              onChange={handleImportPageFile}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Import Page (.leopage)"
              className="p-1 rounded hover:bg-cad-hover text-slate-300 hover:text-white"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => addPage('=A1', '+CAB1')}
              title="Add Schematic Page"
              className="p-1 rounded hover:bg-cad-hover text-slate-300 hover:text-white"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="px-3 py-2 border-b border-cad-border bg-cad-surface/40">
        <div className="text-xs font-semibold text-slate-200 truncate">{project.name}</div>
        <div className="text-[11px] text-slate-400 truncate">
          {project.client} • {project.revision}
        </div>
      </div>

      {ioError && (
        <div className="mx-2 mt-2 px-2 py-1.5 rounded bg-red-500/15 border border-red-500/40 text-[11px] text-red-300 flex items-start justify-between gap-1">
          <span className="leading-tight">{ioError}</span>
          <button
            onClick={() => setIoError(null)}
            className="text-red-300 hover:text-white shrink-0"
            title="Dismiss"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {tab === 'panels' ? (
          <div className="space-y-1.5">
            {(project.panels || []).length === 0 ? (
              <div className="p-3 rounded border border-dashed border-cad-border text-center text-[11px] text-slate-400 space-y-2">
                <div>No 2D panels yet.</div>
                <button
                  onClick={() => {
                    setEditingPanel(null);
                    setPanelModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px]"
                >
                  + New Panel
                </button>
              </div>
            ) : (
              (project.panels || []).map((panel) => {
                const isActive = workspace === 'Panel2D' && panel.id === activePanelId;
                return (
                  <div
                    key={panel.id}
                    onClick={() => {
                      setActivePanel(panel.id);
                      setWorkspace('Panel2D');
                    }}
                    className={`group flex items-center justify-between px-2 py-1.5 rounded cursor-pointer text-xs border ${
                      isActive
                        ? 'bg-blue-600/20 border-blue-500/40 text-white'
                        : 'border-cad-border/50 bg-cad-surface/30 text-slate-300 hover:bg-cad-hover'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-semibold text-cyan-400 truncate">
                        {panel.mountingLocation} — {panel.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {panel.widthMm}×{panel.heightMm}mm • {panel.panelType} • {panel.placedComponents.length} items
                      </div>
                    </div>

                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0 ml-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingPanel(panel);
                          setPanelModalOpen(true);
                        }}
                        title="Edit Panel"
                        className="p-0.5 rounded hover:bg-cad-surface text-slate-400 hover:text-white"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicatePanel(panel.id);
                        }}
                        title="Duplicate Panel"
                        className="p-0.5 rounded hover:bg-cad-surface text-slate-400 hover:text-white"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePanel(panel.id);
                        }}
                        title="Delete Panel"
                        className="p-0.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : tab === 'devices' ? (
          <div className="space-y-1.5">
            {devicesByTag.map((dev) => (
              <div key={dev.tag} className="rounded border border-cad-border/60 bg-cad-surface/30 p-1.5 space-y-0.5">
                <div className="text-xs font-mono font-bold text-amber-400 px-1">{dev.tag}</div>
                {dev.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setWorkspace('Schematic');
                      jumpToElement(item.pageId, item.x, item.y, item.id);
                    }}
                    className="w-full text-left px-1.5 py-0.5 rounded hover:bg-cad-hover text-[11px] text-slate-300 flex items-center justify-between gap-1"
                  >
                    <span className="truncate">{item.name}</span>
                    <span className="font-mono text-[10px] text-cyan-400 shrink-0">/{item.pageNum}</span>
                  </button>
                ))}
                {dev.unplaced.length > 0 && (
                  <div className="pt-1 mt-1 border-t border-cad-border/50 space-y-0.5">
                    <div className="text-[10px] text-slate-500 px-1 uppercase tracking-wider">
                      Unplaced ({dev.unplaced.length})
                    </div>
                    {dev.unplaced.slice(0, 6).map((fn) => (
                      <button
                        key={fn.id}
                        onClick={() => {
                          setWorkspace('Schematic');
                          setPendingSymbol(
                            fn.functionType === 'DQ'
                              ? 'plc-do-card'
                              : fn.functionType === 'Power'
                                ? 'term-1p'
                                : 'plc-di-card'
                          );
                        }}
                        title={`Place ${fn.label} (${fn.description})`}
                        className="w-full text-left px-1.5 py-0.5 rounded hover:bg-cad-hover text-[10px] font-mono text-slate-400 hover:text-amber-300 flex items-center justify-between"
                      >
                        <span>+ {fn.label}</span>
                        <span className="text-[9px] text-slate-500">{fn.functionType}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
        groups.map(([groupKey, pages]) => (
          <div key={groupKey} className="space-y-0.5">
            <div className="flex items-center gap-1 px-1.5 py-1 text-[11px] font-mono font-semibold text-cyan-400">
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              <span>{groupKey}</span>
            </div>

            <div className="pl-3 space-y-0.5">
              {pages.map((page) => {
                const isActive = page.id === activePageId;
                const isEditing = editingPageId === page.id;

                if (isEditing) {
                  return (
                    <div
                      key={page.id}
                      onClick={(e) => e.stopPropagation()}
                      className="px-2 py-1.5 rounded border border-blue-500/60 bg-cad-surface space-y-1.5"
                    >
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          value={editNumber}
                          onChange={(e) => setEditNumber(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitEdit(page.id);
                            if (e.key === 'Escape') setEditingPageId(null);
                          }}
                          aria-label="Page Number"
                          className="w-12 px-1.5 py-0.5 rounded bg-cad-panel border border-cad-border text-[11px] font-mono text-white focus:outline-none focus:border-blue-500"
                        />
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitEdit(page.id);
                            if (e.key === 'Escape') setEditingPageId(null);
                          }}
                          aria-label="Page Title"
                          autoFocus
                          className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-cad-panel border border-cad-border text-[11px] text-white focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setEditingPageId(null)}
                          title="Cancel"
                          className="p-0.5 rounded hover:bg-cad-hover text-slate-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => commitEdit(page.id)}
                          title="Save Page Name & Number"
                          className="p-0.5 rounded bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 hover:text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={page.id}
                    onClick={() => setActivePage(page.id)}
                    className={`group flex items-center justify-between px-2 py-1.5 rounded cursor-pointer text-xs border ${
                      isActive
                        ? 'bg-blue-600/20 border-blue-500/40 text-white'
                        : 'border-transparent text-slate-300 hover:bg-cad-hover'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {page.locked ? (
                        <Lock className="w-3.5 h-3.5 shrink-0 text-red-400" />
                      ) : (
                        <FileCode2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-blue-400' : 'text-slate-500'
                          }`}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] leading-tight truncate">
                          /{page.pageNumber} — {page.title}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {page.sheetSize} • {page.symbols.length} sym • {page.wires.length} wires
                        </div>
                      </div>
                    </div>

                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0 ml-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditing(page);
                        }}
                        title="Edit Page Name & Number"
                        className="p-0.5 rounded hover:bg-cad-surface text-slate-400 hover:text-white"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExportPage(page);
                        }}
                        title="Export Page (.leopage)"
                        className="p-0.5 rounded hover:bg-cad-surface text-slate-400 hover:text-white"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicatePage(page.id);
                        }}
                        title="Duplicate Page"
                        className="p-0.5 rounded hover:bg-cad-surface text-slate-400 hover:text-white"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {project.pages.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deletePage(page.id);
                          }}
                          title="Delete Page"
                          className="p-0.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )))}
      </div>
      <PanelModal
        open={panelModalOpen}
        editingPanel={editingPanel}
        onClose={() => setPanelModalOpen(false)}
      />
    </aside>
  );
};
