import React, { useEffect } from 'react';
import { TopToolbar } from './components/Layout/TopToolbar';
import { FileBackstage } from './components/Layout/FileBackstage';
import { HomeScreen } from './components/Layout/HomeScreen';
import { CreateProjectModal } from './components/Layout/CreateProjectModal';
import { ProjectPropertiesModal } from './components/Layout/ProjectPropertiesModal';
import { CloseConfirmModal } from './components/Layout/CloseConfirmModal';
import { PageTabsBar } from './components/Layout/PageTabsBar';
import { StatusBar } from './components/Layout/StatusBar';
import { CommandPalette } from './components/Layout/CommandPalette';
import { CreateMacroModal } from './components/Layout/CreateMacroModal';
import { PageNavigator } from './components/Panels/PageNavigator';
import { SchematicCanvas } from './components/Canvas/SchematicCanvas';
import { RightUtilityDock } from './components/Panels/RightUtilityDock';
import { BottomDiagnosticsDrawer } from './components/Panels/BottomDiagnosticsDrawer';
import { PanelLayoutView } from './components/Workspaces/PanelLayoutView';
import { ReportsWorkspaceView } from './components/Workspaces/ReportsWorkspaceView';
import { ReviewWorkspaceView } from './components/Workspaces/ReviewWorkspaceView';
import { useProjectStore } from './store/useProjectStore';
import { SHEET_DIMENSIONS } from './utils/geometry';

export function App() {
  const {
    project,
    currentFilePath,
    activePageId,
    activeTool,
    workspace,
    pendingMacro,
    theme,
    leftPanelOpen,
    rightPanelOpen,
    setActiveTool,
    setPendingSymbol,
    setCommandPaletteOpen,
    toggleRibbon,
    cycleMacroVariant,
    cycleMacroRepresentation,
    rotateSelected,
    deleteSelected,
    setZoom,
    setPan,
    setCurrentFilePath,
    setCloseConfirmOpen,
    markSaved,
  } = useProjectStore();

  useEffect(() => {
    const unsub = window.leowireAPI?.onCloseRequested?.(() => {
      const state = useProjectStore.getState();
      if (!state.project || !state.isDirty) {
        window.leowireAPI?.confirmClose();
      } else {
        setCloseConfirmOpen(true);
      }
    });
    return () => {
      unsub?.();
    };
  }, [setCloseConfirmOpen]);

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
  }, [theme]);

  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (mod && e.key === 'F1') {
        e.preventDefault();
        toggleRibbon();
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        if (window.leowireAPI?.openSOP) {
          void window.leowireAPI.openSOP();
        } else {
          window.open('./docs/sop/index.html', '_blank');
        }
        return;
      }

      if (e.key === 'F3' || (mod && e.shiftKey && e.key.toLowerCase() === 'p') || (mod && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }

      if (e.key === 'Tab' && pendingMacro) {
        e.preventDefault();
        if (e.shiftKey) {
          cycleMacroRepresentation();
        } else {
          cycleMacroVariant();
        }
        return;
      }

      if (isInput) return;
        e.preventDefault();
        useProjectStore.temporal.getState().undo();
        return;
      }
      if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        if (mod && e.key === 'F1') {
        e.preventDefault();
        toggleRibbon();
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        if (window.leowireAPI?.openSOP) {
          void window.leowireAPI.openSOP();
        } else {
          window.open('./docs/sop/index.html', '_blank');
        }
        return;
      }

      if (e.key === 'F3' || (mod && e.shiftKey && e.key.toLowerCase() === 'p') || (mod && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }

      if (e.key === 'Tab' && pendingMacro) {
        e.preventDefault();
        if (e.shiftKey) {
          cycleMacroRepresentation();
        } else {
          cycleMacroVariant();
        }
        return;
      }

      if (isInput) return;
        e.preventDefault();
        useProjectStore.temporal.getState().redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!project) return;
        const content = JSON.stringify(project, null, 2);
        const safeName = project.name.replace(/[^a-z0-9_-]/gi, '_');
        const sep = project.storagePath?.includes('\\') ? '\\' : '/';
        const defaultName =
          !currentFilePath && project.storagePath
            ? `${project.storagePath.replace(/[\\/]+$/, '')}${sep}${safeName}.leowire`
            : `${safeName}.leowire`;
        if (window.leowireAPI) {
          const res = await window.leowireAPI.saveProject({
            filePath: currentFilePath,
            content,
            defaultName,
          });
          if (res) {
            setCurrentFilePath(res.filePath);
            markSaved();
          }
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        const el = document.getElementById('leowire-global-search');
        el?.focus();
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        if (!project) return;
        const page = project.pages.find((p) => p.id === activePageId) || project.pages[0];
        if (page) {
          const dims = SHEET_DIMENSIONS[page.sheetSize] || SHEET_DIMENSIONS.A3;
          setZoom(Number(Math.min(860 / dims.width, 540 / dims.height).toFixed(2)));
          setPan({ x: 30, y: 16 });
        }
        return;
      }

      if (mod && e.key === 'F1') {
        e.preventDefault();
        toggleRibbon();
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        if (window.leowireAPI?.openSOP) {
          void window.leowireAPI.openSOP();
        } else {
          window.open('./docs/sop/index.html', '_blank');
        }
        return;
      }

      if (e.key === 'F3' || (mod && e.shiftKey && e.key.toLowerCase() === 'p') || (mod && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }

      if (e.key === 'Tab' && pendingMacro) {
        e.preventDefault();
        if (e.shiftKey) {
          cycleMacroRepresentation();
        } else {
          cycleMacroVariant();
        }
        return;
      }

      if (isInput) return;

      const k = e.key.toLowerCase();
      if (k === 'v') {
        setPendingSymbol(null);
        setActiveTool('select');
      } else if (k === 'w') {
        setPendingSymbol(null);
        setActiveTool('wire');
      } else if (k === 'r') {
        rotateSelected();
      } else if (e.code === 'Space' && activeTool === 'place_symbol') {
        e.preventDefault();
        rotateSelected();
      } else if (k === 'f') {
        if (!project) return;
        const page = project.pages.find((p) => p.id === activePageId) || project.pages[0];
        if (page) {
          const dims = SHEET_DIMENSIONS[page.sheetSize] || SHEET_DIMENSIONS.A3;
          setZoom(Number(Math.min(860 / dims.width, 540 / dims.height).toFixed(2)));
          setPan({ x: 30, y: 16 });
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelected();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    project,
    currentFilePath,
    activePageId,
    activeTool,
    workspace,
    pendingMacro,
    theme,
    leftPanelOpen,
    rightPanelOpen,
    setActiveTool,
    setPendingSymbol,
    setCommandPaletteOpen,
    toggleRibbon,
    cycleMacroVariant,
    cycleMacroRepresentation,
    rotateSelected,
    deleteSelected,
    setZoom,
    setPan,
    setCurrentFilePath,
    toggleRibbon,
  ]);

  return (
    <div className="h-screen w-screen flex flex-col bg-cad-bg text-slate-200 overflow-hidden">
      <TopToolbar />
      <FileBackstage />
      <CommandPalette />
      <CreateMacroModal />
      <CreateProjectModal />
      <ProjectPropertiesModal />
      <CloseConfirmModal />
      {project === null ? (
        <HomeScreen />
      ) : (
        <>
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {leftPanelOpen && <PageNavigator />}
            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              <PageTabsBar />
              {workspace === 'Panel2D' ? (
                <PanelLayoutView />
              ) : workspace === 'Reports' ? (
                <ReportsWorkspaceView />
              ) : workspace === 'Review' ? (
                <ReviewWorkspaceView />
              ) : (
                <SchematicCanvas />
              )}
              <BottomDiagnosticsDrawer />
            </div>
            {rightPanelOpen && <RightUtilityDock />}
          </div>
          <StatusBar />
        </>
      )}
    </div>
  );
}

export default App;
