import { useEffect, useMemo, useState } from 'react';
import type {
  ConstructionTemplateId,
  FinishCode,
  HardwareItem,
  NodeBinding,
  ProjectState,
  SpecRow,
} from './types/hardware';
import type { PdfSectionDefinition, SplitPdfSlice } from './types/pdfSplitter';
import { HARDWARE_CATALOG } from './data/hardwareCatalog';
import {
  INITIAL_DEMO_PROJECTS,
  getTemplateById,
} from './data/constructionTemplates';
import {
  autoBindConstructionNodes,
  compileSpecification,
} from './utils/catalogLogic';
import {
  ARABELLA_SECTIONS,
  BUNDLED_CATALOG_FILE_NAME,
  BUNDLED_CATALOG_PDF_URL,
  BUNDLED_CATALOG_TOTAL_PAGES,
  buildUrlBackedSlices,
} from './utils/pdfSplitterLogic';
import { TopBar, type AppTab } from './components/TopBar';
import { CatalogView } from './components/CatalogView';
import { PdfSplitterView } from './components/PdfSplitterView';
import { NodeBinderView } from './components/NodeBinderView';
import { SpecificationView } from './components/SpecificationView';
import { ProjectsView } from './components/ProjectsView';
import { DrawingModal } from './components/DrawingModal';

const STORAGE_PROJECTS_KEY = 'glassspec_projects_v2';
const STORAGE_CUSTOM_ITEMS_KEY = 'glassspec_custom_items_v1';

const VALID_CATALOG_IDS = new Set(HARDWARE_CATALOG.map((i) => i.id));

function loadSavedProjects(): ProjectState[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECTS_KEY);
    if (!raw) return INITIAL_DEMO_PROJECTS;
    const parsed = JSON.parse(raw) as ProjectState[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return INITIAL_DEMO_PROJECTS;
    }
    // Verify at least one binding matches current catalog IDs
    const hasValidIds = parsed.some((proj) =>
      Object.values(proj.bindings ?? {}).some((b) =>
        VALID_CATALOG_IDS.has(b.hardwareId),
      ),
    );
    return hasValidIds ? parsed : INITIAL_DEMO_PROJECTS;
  } catch {
    return INITIAL_DEMO_PROJECTS;
  }
}

function loadCustomItems(): HardwareItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_ITEMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HardwareItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const INITIAL_ARABELLA_SLICES: SplitPdfSlice[] = buildUrlBackedSlices(
  ARABELLA_SECTIONS,
  BUNDLED_CATALOG_PDF_URL,
  BUNDLED_CATALOG_TOTAL_PAGES,
  0,
);

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('catalog');
  const [customItems, setCustomItems] = useState<HardwareItem[]>(loadCustomItems);
  const [projects, setProjects] = useState<ProjectState[]>(loadSavedProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => loadSavedProjects()[0]?.id ?? INITIAL_DEMO_PROJECTS[0].id,
  );
  const [drawingModalItem, setDrawingModalItem] = useState<HardwareItem | null>(
    null,
  );

  // Full 184-page Arabella PDF catalog ready immediately on startup
  const [pdfFileName, setPdfFileName] = useState<string>(BUNDLED_CATALOG_FILE_NAME);
  const [pdfTotalPages, setPdfTotalPages] = useState<number>(BUNDLED_CATALOG_TOTAL_PAGES);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfSourceUrl, setPdfSourceUrl] = useState<string | null>(BUNDLED_CATALOG_PDF_URL);
  const [pdfOffset, setPdfOffset] = useState<number>(0);
  const [pdfSections, setPdfSections] =
    useState<PdfSectionDefinition[]>(ARABELLA_SECTIONS);
  const [pdfSlices, setPdfSlices] = useState<SplitPdfSlice[]>(INITIAL_ARABELLA_SLICES);

  const fullCatalog = useMemo(
    () => [...customItems, ...HARDWARE_CATALOG],
    [customItems],
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId],
  );

  const activeTemplate = useMemo(
    () => getTemplateById(activeProject.templateId),
    [activeProject.templateId],
  );

  const compiledSpec = useMemo(
    () => compileSpecification(activeProject, activeTemplate, fullCatalog),
    [activeProject, activeTemplate, fullCatalog],
  );

  const pdfSlicesBySku = useMemo(() => {
    const map = new Map<string, SplitPdfSlice>();
    pdfSlices.forEach((slice) => {
      if (slice.status !== 'ok') return;
      if (slice.linkedSku) {
        map.set(slice.linkedSku.toUpperCase(), slice);
      }
      (slice.skusOnPages ?? []).forEach((sku) => {
        const key = sku.toUpperCase();
        if (!map.has(key)) {
          map.set(key, slice);
        }
      });
    });
    return map;
  }, [pdfSlices]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(projects));
    } catch {
      // ignore quota errors
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_CUSTOM_ITEMS_KEY,
        JSON.stringify(customItems),
      );
    } catch {
      // ignore quota errors
    }
  }, [customItems]);

  const mutateActiveProject = (updater: (proj: ProjectState) => ProjectState) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id
          ? { ...updater(p), updatedAt: Date.now() }
          : p,
      ),
    );
  };

  const handleUpdateProjectField = (patch: Partial<ProjectState>) => {
    mutateActiveProject((p) => ({ ...p, ...patch }));
  };

  const handleChangeTemplate = (templateId: ConstructionTemplateId) => {
    const nextTpl = getTemplateById(templateId);
    mutateActiveProject((p) => {
      const nextBindings = autoBindConstructionNodes(
        fullCatalog,
        nextTpl,
        p.glassThicknessMm,
        p.defaultFinish,
      );
      return {
        ...p,
        templateId,
        widthMm: nextTpl.defaultWidthMm,
        heightMm: nextTpl.defaultHeightMm,
        depthMm: nextTpl.defaultDepthMm,
        bindings: nextBindings,
      };
    });
  };

  const handleAutoBindAll = () => {
    mutateActiveProject((p) => ({
      ...p,
      bindings: autoBindConstructionNodes(
        fullCatalog,
        activeTemplate,
        p.glassThicknessMm,
        p.defaultFinish,
      ),
    }));
  };

  const handleBindNode = (nodeId: string, binding: NodeBinding) => {
    mutateActiveProject((p) => ({
      ...p,
      bindings: { ...p.bindings, [nodeId]: binding },
    }));
  };

  const handleBindFromDrawingModal = (
    nodeId: string,
    item: HardwareItem,
    finish: FinishCode,
  ) => {
    const node = activeTemplate.nodes.find((n) => n.id === nodeId);
    mutateActiveProject((p) => ({
      ...p,
      bindings: {
        ...p.bindings,
        [nodeId]: {
          nodeId,
          hardwareId: item.id,
          quantity: p.bindings[nodeId]?.quantity ?? node?.defaultQty ?? 1,
          finish,
          note: p.bindings[nodeId]?.note || node?.mountingHeightHint || '',
        },
      },
    }));
  };

  const handleUnbindNode = (nodeId: string) => {
    mutateActiveProject((p) => {
      const next = { ...p.bindings };
      delete next[nodeId];
      return { ...p, bindings: next };
    });
  };

  const handleAddToSpec = (
    item: HardwareItem,
    finish: FinishCode,
    qty = 1,
  ) => {
    mutateActiveProject((p) => {
      const existing = p.manualItems.find(
        (m) => m.hardwareId === item.id && m.finish === finish,
      );
      if (existing) {
        return {
          ...p,
          manualItems: p.manualItems.map((m) =>
            m.id === existing.id ? { ...m, quantity: m.quantity + qty } : m,
          ),
        };
      }
      return {
        ...p,
        manualItems: [
          ...p.manualItems,
          {
            id: `man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            hardwareId: item.id,
            quantity: qty,
            finish,
            note: '',
          },
        ],
      };
    });
  };

  const handleSyncAllFinishes = (finish: FinishCode) => {
    const byId = new Map(fullCatalog.map((i) => [i.id, i]));
    mutateActiveProject((p) => {
      const nextBindings: Record<string, NodeBinding> = {};
      for (const [nodeId, b] of Object.entries(p.bindings)) {
        const hw = byId.get(b.hardwareId);
        const resolved =
          hw && hw.finishes.includes(finish) ? finish : b.finish;
        nextBindings[nodeId] = { ...b, finish: resolved };
      }
      const nextManual = p.manualItems.map((m) => {
        const hw = byId.get(m.hardwareId);
        const resolved =
          hw && hw.finishes.includes(finish) ? finish : m.finish;
        return { ...m, finish: resolved };
      });
      return { ...p, defaultFinish: finish, bindings: nextBindings, manualItems: nextManual };
    });
  };

  const handleAdjustSpecRowQty = (row: SpecRow, delta: number) => {
    mutateActiveProject((p) => {
      // Adjust manual item first if present, otherwise adjust first matching node binding
      const manualIdx = p.manualItems.findIndex(
        (m) => m.hardwareId === row.hardware.id && m.finish === row.finish,
      );
      if (manualIdx >= 0) {
        const nextQty = p.manualItems[manualIdx].quantity + delta;
        const nextManual =
          nextQty <= 0
            ? p.manualItems.filter((_, idx) => idx !== manualIdx)
            : p.manualItems.map((m, idx) =>
                idx === manualIdx ? { ...m, quantity: nextQty } : m,
              );
        return { ...p, manualItems: nextManual };
      }

      const matchingNodeEntry = Object.entries(p.bindings).find(
        ([, b]) => b.hardwareId === row.hardware.id && b.finish === row.finish,
      );
      if (matchingNodeEntry) {
        const [nodeId, binding] = matchingNodeEntry;
        const nextQty = binding.quantity + delta;
        const nextBindings = { ...p.bindings };
        if (nextQty <= 0) {
          delete nextBindings[nodeId];
        } else {
          nextBindings[nodeId] = { ...binding, quantity: nextQty };
        }
        return { ...p, bindings: nextBindings };
      }

      return p;
    });
  };

  const handleRemoveSpecRow = (row: SpecRow) => {
    mutateActiveProject((p) => {
      const nextBindings: Record<string, NodeBinding> = {};
      for (const [nodeId, b] of Object.entries(p.bindings)) {
        if (!(b.hardwareId === row.hardware.id && b.finish === row.finish)) {
          nextBindings[nodeId] = b;
        }
      }
      const nextManual = p.manualItems.filter(
        (m) => !(m.hardwareId === row.hardware.id && m.finish === row.finish),
      );
      return { ...p, bindings: nextBindings, manualItems: nextManual };
    });
  };

  const handleOneClickSpec = () => {
    // If active project has zero bound nodes, auto-populate compatible hardware in 1 click before opening Spec!
    if (Object.keys(activeProject.bindings).length === 0) {
      handleAutoBindAll();
    }
    setActiveTab('spec');
  };

  const handleCreateProject = (
    name: string,
    objectAddress: string,
    templateId: ConstructionTemplateId,
    glassThicknessMm: 6 | 8 | 10 | 12,
    finish: FinishCode,
  ) => {
    const tpl = getTemplateById(templateId);
    const bindings = autoBindConstructionNodes(
      fullCatalog,
      tpl,
      glassThicknessMm,
      finish,
    );
    const created: ProjectState = {
      id: `proj-${Date.now()}`,
      name,
      objectAddress,
      engineer: activeProject.engineer || 'Инженер',
      dateIso: new Date().toISOString().slice(0, 10),
      templateId,
      widthMm: tpl.defaultWidthMm,
      heightMm: tpl.defaultHeightMm,
      depthMm: tpl.defaultDepthMm,
      glassThicknessMm,
      defaultFinish: finish,
      bindings,
      manualItems: [],
      updatedAt: Date.now(),
    };
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setActiveTab('binder');
  };

  const handleDuplicateProject = (id: string) => {
    const source = projects.find((p) => p.id === id);
    if (!source) return;
    const copy: ProjectState = {
      ...structuredClone(source),
      id: `proj-${Date.now()}`,
      name: `${source.name} (копия)`,
      updatedAt: Date.now(),
    };
    setProjects((prev) => [copy, ...prev]);
    setActiveProjectId(copy.id);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return;
    const next = projects.filter((p) => p.id !== id);
    setProjects(next);
    if (activeProjectId === id) {
      setActiveProjectId(next[0].id);
    }
  };

  const handleOpenHardwareBySku = (sku: string) => {
    const found = fullCatalog.find(
      (i) => i.sku.toLowerCase() === sku.trim().toLowerCase(),
    );
    if (found) setDrawingModalItem(found);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        specCount={compiledSpec.totalPositions}
        pdfSliceCount={pdfSlices.filter((s) => s.status === 'ok').length}
        onOneClickSpec={handleOneClickSpec}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'catalog' && (
          <CatalogView
            catalog={fullCatalog}
            defaultFinish={activeProject.defaultFinish}
            pdfSlicesBySku={pdfSlicesBySku}
            onOpenDrawing={setDrawingModalItem}
            onQuickAddToSpec={(item, finish) => handleAddToSpec(item, finish, 1)}
            onAddCustomItem={(item) => setCustomItems((prev) => [item, ...prev])}
          />
        )}

        {activeTab === 'pdf-splitter' && (
          <PdfSplitterView
            catalog={fullCatalog}
            sourceFileName={pdfFileName}
            totalPages={pdfTotalPages}
            pdfBytes={pdfBytes}
            sourceUrl={pdfSourceUrl}
            offset={pdfOffset}
            sections={pdfSections}
            slices={pdfSlices}
            onLoadPdfSource={(fileName, bytes, pages, nextSections, nextSourceUrl) => {
              setPdfFileName(fileName);
              setPdfBytes(bytes);
              setPdfTotalPages(pages);
              setPdfSourceUrl(nextSourceUrl ?? null);
              if (nextSections) setPdfSections(nextSections);
            }}
            onUpdateSections={(nextSections, nextOffset) => {
              setPdfSections(nextSections);
              setPdfOffset(nextOffset);
            }}
            onSetSlices={setPdfSlices}
            onOpenHardwareBySku={handleOpenHardwareBySku}
          />
        )}

        {activeTab === 'binder' && (
          <NodeBinderView
            project={activeProject}
            template={activeTemplate}
            catalog={fullCatalog}
            compiledSpec={compiledSpec}
            onChangeTemplate={handleChangeTemplate}
            onUpdateProjectField={handleUpdateProjectField}
            onAutoBindAll={handleAutoBindAll}
            onBindNode={handleBindNode}
            onUnbindNode={handleUnbindNode}
            onOpenDrawing={setDrawingModalItem}
            onGenerateSpec={() => setActiveTab('spec')}
          />
        )}

        {activeTab === 'spec' && (
          <SpecificationView
            project={activeProject}
            template={activeTemplate}
            catalog={fullCatalog}
            spec={compiledSpec}
            onUpdateProjectField={handleUpdateProjectField}
            onSyncAllFinishes={handleSyncAllFinishes}
            onAdjustSpecRowQty={handleAdjustSpecRowQty}
            onRemoveSpecRow={handleRemoveSpecRow}
            onAddManualItem={handleAddToSpec}
            onOpenDrawing={setDrawingModalItem}
            onGoToBinder={() => setActiveTab('binder')}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectsView
            projects={projects}
            activeProjectId={activeProject.id}
            catalog={fullCatalog}
            onSelectProject={(id) => {
              setActiveProjectId(id);
              setActiveTab('binder');
            }}
            onCreateProject={handleCreateProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
          />
        )}
      </main>

      {/* Global Clickable Hardware Technical Drawing Modal */}
      <DrawingModal
        item={drawingModalItem}
        defaultFinish={activeProject.defaultFinish}
        availableNodes={activeTemplate.nodes}
        linkedPdfSlice={
          drawingModalItem
            ? pdfSlicesBySku.get(drawingModalItem.sku.toUpperCase()) ?? null
            : null
        }
        onClose={() => setDrawingModalItem(null)}
        onAddToSpec={handleAddToSpec}
        onBindToNode={handleBindFromDrawingModal}
      />
    </div>
  );
}
