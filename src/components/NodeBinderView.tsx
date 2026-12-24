import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Ruler,
  Search,
  Sparkles,
  Unlink,
} from 'lucide-react';
import type {
  CompiledSpecification,
  ConstructionTemplate,
  ConstructionTemplateId,
  FinishCode,
  HardwareItem,
  NodeBinding,
  ProjectState,
} from '../types/hardware';
import {
  CONSTRUCTION_TEMPLATES,
} from '../data/constructionTemplates';
import {
  FINISH_LABELS,
  FINISH_SHORT_LABELS,
  MOUNT_LABELS,
} from '../data/hardwareCatalog';
import {
  formatCurrencyRub,
  getRecommendedHardwareForNode,
  isGlassThicknessCompatible,
} from '../utils/catalogLogic';
import { BlueprintSvg } from './BlueprintSvg';
import { downloadProjectBlueprintDxf } from '../utils/cadBlueprintGenerator';

interface NodeBinderViewProps {
  project: ProjectState;
  template: ConstructionTemplate;
  catalog: HardwareItem[];
  compiledSpec: CompiledSpecification;
  onChangeTemplate: (templateId: ConstructionTemplateId) => void;
  onUpdateProjectField: (patch: Partial<ProjectState>) => void;
  onAutoBindAll: () => void;
  onBindNode: (nodeId: string, binding: NodeBinding) => void;
  onUnbindNode: (nodeId: string) => void;
  onOpenDrawing: (item: HardwareItem) => void;
  onGenerateSpec: () => void;
}

export function NodeBinderView({
  project,
  template,
  catalog,
  compiledSpec,
  onChangeTemplate,
  onUpdateProjectField,
  onAutoBindAll,
  onBindNode,
  onUnbindNode,
  onOpenDrawing,
  onGenerateSpec,
}: NodeBinderViewProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    template.nodes[0]?.id ?? '',
  );
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  useEffect(() => {
    if (!template.nodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(template.nodes[0]?.id ?? '');
    }
  }, [template, selectedNodeId]);

  useEffect(() => {
    setPickerQuery('');
  }, [selectedNodeId]);

  const catalogById = useMemo(
    () => new Map(catalog.map((item) => [item.id, item])),
    [catalog],
  );

  const selectedNode =
    template.nodes.find((n) => n.id === selectedNodeId) ?? template.nodes[0];

  const activeBinding = selectedNode
    ? project.bindings[selectedNode.id]
    : undefined;
  const boundHardware = activeBinding
    ? catalogById.get(activeBinding.hardwareId)
    : undefined;

  const candidateItems = useMemo(() => {
    if (!selectedNode) return [];
    const base = showAllCategories
      ? [...catalog].sort((a, b) => a.sku.localeCompare(b.sku, 'ru'))
      : getRecommendedHardwareForNode(
          catalog,
          selectedNode,
          project.glassThicknessMm,
        );
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return base;
    const qCompact = q.replace(/[\s\-_/]/g, '');
    return base.filter((item) => {
      const skuNorm = item.sku.toLowerCase();
      const skuCompact = skuNorm.replace(/[\s\-_/]/g, '');
      return (
        skuNorm.includes(q) ||
        skuCompact.includes(qCompact) ||
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q)
      );
    });
  }, [catalog, selectedNode, project.glassThicknessMm, showAllCategories, pickerQuery]);

  const visibleCandidates = useMemo(
    () => candidateItems.slice(0, 40),
    [candidateItems],
  );

  const boundCount = template.nodes.filter((n) => Boolean(project.bindings[n.id])).length;
  const errorCount = compiledSpec.issues.filter((i) => i.severity === 'error').length;

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Привязка фурнитуры к узлам чертежа
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Выберите схему душевой конструкции, задайте толщину стекла и привяжите фурнитуру к каждому узлу крепления.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => downloadProjectBlueprintDxf(template, project, catalogById)}
            title="Экспорт 2D-чертежа конструкции с узлами и размерами в AutoCAD DXF (cad-blueprint)"
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Скачать DXF
          </button>
          <button
            type="button"
            onClick={onAutoBindAll}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Автоподбор комплекта
          </button>
          <button
            type="button"
            onClick={onGenerateSpec}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            Перейти к спецификации
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Construction Template Selector + Project Geometry Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div
          role="tablist"
          aria-label="Тип конструкции"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-100"
        >
          {CONSTRUCTION_TEMPLATES.map((tpl) => {
            const active = tpl.id === template.id;
            return (
              <button
                key={tpl.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTemplate(tpl.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tpl.shortName}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label htmlFor="proj-width" className="block text-[11px] font-medium text-slate-500 mb-1">
              Ширина проёма (мм)
            </label>
            <input
              id="proj-width"
              type="number"
              min={600}
              max={3000}
              step={10}
              value={project.widthMm}
              onChange={(e) =>
                onUpdateProjectField({ widthMm: Math.max(600, Number(e.target.value) || 1000) })
              }
              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="proj-height" className="block text-[11px] font-medium text-slate-500 mb-1">
              Высота стекла (мм)
            </label>
            <input
              id="proj-height"
              type="number"
              min={1600}
              max={2800}
              step={10}
              value={project.heightMm}
              onChange={(e) =>
                onUpdateProjectField({ heightMm: Math.max(1600, Number(e.target.value) || 2000) })
              }
              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="proj-depth" className="block text-[11px] font-medium text-slate-500 mb-1">
              Глубина (мм)
            </label>
            <input
              id="proj-depth"
              type="number"
              min={700}
              max={2000}
              step={10}
              value={project.depthMm}
              onChange={(e) =>
                onUpdateProjectField({ depthMm: Math.max(700, Number(e.target.value) || 900) })
              }
              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="proj-thickness" className="block text-[11px] font-medium text-slate-500 mb-1">
              Толщина стекла
            </label>
            <select
              id="proj-thickness"
              value={project.glassThicknessMm}
              onChange={(e) =>
                onUpdateProjectField({
                  glassThicknessMm: Number(e.target.value) as 6 | 8 | 10 | 12,
                })
              }
              className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
            >
              <option value={6}>6 мм</option>
              <option value={8}>8 мм (стандарт)</option>
              <option value={10}>10 мм (усиленное)</option>
              <option value={12}>12 мм (высокое)</option>
            </select>
          </div>
          <div>
            <label htmlFor="proj-finish" className="block text-[11px] font-medium text-slate-500 mb-1">
              Базовое покрытие
            </label>
            <select
              id="proj-finish"
              value={project.defaultFinish}
              onChange={(e) =>
                onUpdateProjectField({
                  defaultFinish: e.target.value as FinishCode,
                })
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {Object.entries(FINISH_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-right">
            <div className="text-slate-500">Укомплектовано узлов</div>
            <div className="font-mono tabular-nums text-base font-bold text-slate-900">
              {boundCount} / {template.nodes.length}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Blueprint Canvas (7 cols) + Selected Node Inspector (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <BlueprintSvg
            template={template}
            widthMm={project.widthMm}
            heightMm={project.heightMm}
            depthMm={project.depthMm}
            glassThicknessMm={project.glassThicknessMm}
            bindings={project.bindings}
            catalogById={catalogById}
            issues={compiledSpec.issues}
            selectedNodeId={selectedNode?.id ?? ''}
            onSelectNode={setSelectedNodeId}
          />

          {/* Engineering Validation Summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Инженерная проверка узлов
              </h2>
              {compiledSpec.issues.length === 0 ? (
                <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Ошибок не найдено
                </span>
              ) : (
                <span
                  className={`text-xs font-medium inline-flex items-center gap-1 ${
                    errorCount > 0 ? 'text-red-700' : 'text-amber-700'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                  Замечаний: {compiledSpec.issues.length}
                </span>
              )}
            </div>

            {compiledSpec.issues.length === 0 ? (
              <p className="text-xs text-slate-600">
                Все обязательные узлы укомплектованы, толщина стекла {project.glassThicknessMm} мм и покрытия согласованы. Можно выгружать спецификацию.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {compiledSpec.issues.map((issue) => (
                  <li key={issue.id} className="py-2 flex items-start justify-between gap-3">
                    <div>
                      <span
                        className={`font-semibold ${
                          issue.severity === 'error' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {issue.severity === 'error' ? 'Ошибка: ' : 'Проверить: '}
                      </span>
                      <span className="font-medium text-slate-900">{issue.title}</span>
                      <p className="text-slate-600 mt-0.5">{issue.detail}</p>
                    </div>
                    {issue.nodeCode && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = template.nodes.find(
                            (n) => n.code === issue.nodeCode,
                          );
                          if (target) setSelectedNodeId(target.id);
                        }}
                        className="text-[#1D4ED8] hover:underline font-mono shrink-0 cursor-pointer"
                      >
                        Узел {issue.nodeCode}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Node Inspector & Compatible Hardware Picker */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          {selectedNode && (
            <>
              <div className="pb-3 border-b border-slate-200">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#1D4ED8]">
                    Узел {selectedNode.code} ·{' '}
                    {selectedNode.required ? 'Обязательный' : 'Опциональный'}
                  </span>
                  <span className="text-slate-500">
                    Реком. SKU: <strong className="font-mono">{selectedNode.recommendedSku}</strong>
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900 mt-1">
                  {selectedNode.name}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {selectedNode.roleDescription}
                </p>
                <p className="text-[11px] text-slate-500 mt-1.5 font-mono">
                  Монтаж: {selectedNode.mountingHeightHint}
                </p>
              </div>

              {/* Currently Bound Hardware Block */}
              {boundHardware && activeBinding ? (
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={boundHardware.imageUrl}
                      alt={boundHardware.shortName}
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 object-cover rounded border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                          {boundHardware.sku}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                          {formatCurrencyRub(boundHardware.priceRub * activeBinding.quantity)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-900 mt-0.5 leading-snug">
                        {boundHardware.name}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Вырез {boundHardware.cutoutSpec.code} · Зазор{' '}
                        {boundHardware.clearanceMm} мм
                      </p>
                    </div>
                  </div>

                  {/* Qty, Finish, Note controls */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-1">
                        Количество ({boundHardware.unit})
                      </span>
                      <div className="inline-flex items-center border border-slate-300 rounded-md bg-white">
                        <button
                          type="button"
                          aria-label="Уменьшить количество в узле"
                          onClick={() =>
                            onBindNode(selectedNode.id, {
                              ...activeBinding,
                              quantity: Math.max(1, activeBinding.quantity - 1),
                            })
                          }
                          className="px-2.5 py-1 hover:bg-slate-50 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="px-2.5 font-mono tabular-nums font-semibold">
                          {activeBinding.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Увеличить количество в узле"
                          onClick={() =>
                            onBindNode(selectedNode.id, {
                              ...activeBinding,
                              quantity: activeBinding.quantity + 1,
                            })
                          }
                          className="px-2.5 py-1 hover:bg-slate-50 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="node-finish-select"
                        className="block text-[11px] text-slate-500 mb-1"
                      >
                        Покрытие
                      </label>
                      <select
                        id="node-finish-select"
                        value={activeBinding.finish}
                        onChange={(e) =>
                          onBindNode(selectedNode.id, {
                            ...activeBinding,
                            finish: e.target.value as FinishCode,
                          })
                        }
                        className="w-full px-2 py-1 border border-slate-300 rounded-md bg-white text-xs"
                      >
                        {boundHardware.finishes.map((f) => (
                          <option key={f} value={f}>
                            {FINISH_SHORT_LABELS[f]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="node-note-input"
                      className="block text-[11px] text-slate-500 mb-1"
                    >
                      Примечание для 3D-модели / монтажа
                    </label>
                    <input
                      id="node-note-input"
                      type="text"
                      value={activeBinding.note}
                      onChange={(e) =>
                        onBindNode(selectedNode.id, {
                          ...activeBinding,
                          note: e.target.value,
                        })
                      }
                      placeholder="Например: H=250 мм от пола"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenDrawing(boundHardware)}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      Открыть чертёж выреза
                    </button>
                    <button
                      type="button"
                      onClick={() => onUnbindNode(selectedNode.id)}
                      className="text-xs font-medium text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      Отвязать
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50/70 text-xs text-amber-900">
                  Узел <strong>{selectedNode.code}</strong> пока не привязан. Выберите подходящую позицию из списка ниже.
                </div>
              )}

              {/* Compatible Catalog Picker */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">
                    {showAllCategories
                      ? 'Весь каталог фурнитуры'
                      : `Совместимая фурнитура для ${selectedNode.code}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllCategories((v) => !v)}
                    className="text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    {showAllCategories ? 'Только для узла' : 'Показать весь каталог'}
                  </button>
                </div>

                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder={`Поиск по SKU или названию (${candidateItems.length} поз.)...`}
                    aria-label="Поиск фурнитуры для узла"
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                  />
                </div>

                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {visibleCandidates.map((item) => {
                    const isSelectedItem = activeBinding?.hardwareId === item.id;
                    const compatibleGlass = isGlassThicknessCompatible(
                      item,
                      project.glassThicknessMm,
                    );
                    const finishToUse = item.finishes.includes(project.defaultFinish)
                      ? project.defaultFinish
                      : item.finishes[0];

                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-lg border text-xs flex items-start justify-between gap-3 transition-colors ${
                          isSelectedItem
                            ? 'border-[#1D4ED8] bg-[#1D4ED8]/5'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenDrawing(item)}
                              className="font-mono font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                            >
                              {item.sku}
                            </button>
                            <span className="text-slate-400">·</span>
                            <span
                              className={`font-mono tabular-nums ${
                                compatibleGlass ? 'text-slate-600' : 'text-red-600 font-semibold'
                              }`}
                            >
                              {item.glassThicknessMin}–{item.glassThicknessMax} мм
                            </span>
                            {item.pdfPage && (
                              <>
                                <span className="text-slate-400">·</span>
                                <span className="font-mono tabular-nums text-slate-500">
                                  стр. {item.pdfPage}
                                </span>
                              </>
                            )}
                          </div>
                          <p className="font-medium text-slate-900 mt-0.5 leading-snug">
                            {item.shortName}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {MOUNT_LABELS[item.mountType]}
                            {item.angleDeg ? ` ${item.angleDeg}°` : ''} · Зазор {item.clearanceMm} мм ·{' '}
                            {formatCurrencyRub(item.priceRub)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onBindNode(selectedNode.id, {
                              nodeId: selectedNode.id,
                              hardwareId: item.id,
                              quantity: activeBinding?.quantity ?? selectedNode.defaultQty,
                              finish: finishToUse,
                              note: activeBinding?.note || selectedNode.mountingHeightHint,
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                            isSelectedItem
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-800 hover:bg-[#1D4ED8] hover:text-white'
                          }`}
                        >
                          {isSelectedItem ? 'Выбрано' : 'Привязать'}
                        </button>
                      </div>
                    );
                  })}
                  {candidateItems.length > visibleCandidates.length && (
                    <p className="text-[11px] text-slate-500 text-center py-1.5">
                      Показаны первые {visibleCandidates.length} из {candidateItems.length} позиций — уточните артикул в поиске выше.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
