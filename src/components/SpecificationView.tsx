import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Palette,
  Plus,
  Ruler,
  Trash2,
} from 'lucide-react';
import type {
  CompiledSpecification,
  ConstructionTemplate,
  FinishCode,
  HardwareItem,
  ProjectState,
  SpecRow,
} from '../types/hardware';
import {
  CATEGORY_LABELS,
  FINISH_LABELS,
  FINISH_SHORT_LABELS,
} from '../data/hardwareCatalog';
import { formatCurrencyRub } from '../utils/catalogLogic';
import {
  exportSpecificationToExcel,
  exportSpecificationToPdf,
} from '../utils/exporters';

interface SpecificationViewProps {
  project: ProjectState;
  template: ConstructionTemplate;
  catalog: HardwareItem[];
  spec: CompiledSpecification;
  onUpdateProjectField: (patch: Partial<ProjectState>) => void;
  onSyncAllFinishes: (finish: FinishCode) => void;
  onAdjustSpecRowQty: (row: SpecRow, delta: number) => void;
  onRemoveSpecRow: (row: SpecRow) => void;
  onAddManualItem: (item: HardwareItem, finish: FinishCode, qty: number) => void;
  onOpenDrawing: (item: HardwareItem) => void;
  onGoToBinder: () => void;
}

export function SpecificationView({
  project,
  template,
  catalog,
  spec,
  onUpdateProjectField,
  onSyncAllFinishes,
  onAdjustSpecRowQty,
  onRemoveSpecRow,
  onAddManualItem,
  onOpenDrawing,
  onGoToBinder,
}: SpecificationViewProps) {
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [quickAddId, setQuickAddId] = useState<string>(catalog[0]?.id ?? '');

  const handleExcelExport = () => {
    setExportError(null);
    try {
      const fileName = exportSpecificationToExcel(project, template, spec);
      setExportStatus(`Файл Excel сформирован и скачан: ${fileName}`);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Ошибка экспорта Excel: ${err.message}`
          : 'Не удалось сформировать Excel-файл.',
      );
    }
  };

  const handlePdfExport = async () => {
    setExportError(null);
    setIsExportingPdf(true);
    try {
      const fileName = await exportSpecificationToPdf(project, template, spec);
      setExportStatus(`Спецификация PDF сформирована и скачана: ${fileName}`);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Ошибка экспорта PDF: ${err.message}`
          : 'Не удалось сформировать PDF-файл.',
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleQuickAddManual = () => {
    const item = catalog.find((c) => c.id === quickAddId);
    if (!item) return;
    const finish = item.finishes.includes(project.defaultFinish)
      ? project.defaultFinish
      : item.finishes[0];
    onAddManualItem(item, finish, 1);
  };

  const hasErrors = spec.issues.some((i) => i.severity === 'error');

  return (
    <section className="space-y-5">
      {/* Header & Primary Export Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Спецификация фурнитуры и карта вырезов
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Сводная ведомость комплектующих, технологических зазоров и вырезов в закалённом стекле с выгрузкой в Excel и PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={spec.rows.length === 0}
            onClick={handleExcelExport}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-45"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Экспорт Excel (.xlsx)
          </button>

          <button
            type="button"
            disabled={spec.rows.length === 0 || isExportingPdf}
            onClick={handlePdfExport}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-45"
          >
            <FileText className="w-4 h-4" />
            {isExportingPdf ? 'Генерация PDF...' : 'Экспорт PDF (.pdf)'}
          </button>
        </div>
      </div>

      {exportStatus && (
        <div
          role="status"
          className="px-4 py-2.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{exportStatus}</span>
        </div>
      )}

      {exportError && (
        <div
          role="alert"
          className="px-4 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          {exportError}
        </div>
      )}

      {/* Editable Engineering Project Stamp */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="spec-proj-name" className="block text-[11px] font-medium text-slate-500 mb-1">
              Название проекта
            </label>
            <input
              id="spec-proj-name"
              type="text"
              value={project.name}
              onChange={(e) => onUpdateProjectField({ name: e.target.value })}
              className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="spec-proj-address" className="block text-[11px] font-medium text-slate-500 mb-1">
              Объект / Заказчик
            </label>
            <input
              id="spec-proj-address"
              type="text"
              value={project.objectAddress}
              onChange={(e) => onUpdateProjectField({ objectAddress: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="spec-proj-eng" className="block text-[11px] font-medium text-slate-500 mb-1">
              Инженер-проектировщик
            </label>
            <input
              id="spec-proj-eng"
              type="text"
              value={project.engineer}
              onChange={(e) => onUpdateProjectField({ engineer: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="spec-proj-date" className="block text-[11px] font-medium text-slate-500 mb-1">
              Дата спецификации
            </label>
            <input
              id="spec-proj-date"
              type="date"
              value={project.dateIso}
              onChange={(e) => onUpdateProjectField({ dateIso: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg text-slate-900"
            />
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
          <div>
            <span className="text-slate-500 block">Конструкция</span>
            <span className="font-semibold text-slate-900">{template.shortName}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Габариты и стекло</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {project.widthMm}×{project.heightMm} мм · {project.glassThicknessMm} мм
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Позиций / Единиц</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {spec.totalPositions} поз. · {spec.totalUnits} ед.
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Оценка комплекта</span>
            <span className="font-mono tabular-nums font-bold text-slate-900">
              {formatCurrencyRub(spec.totalCostRub)}
            </span>
          </div>
          <div className="flex items-center lg:justify-end">
            <button
              type="button"
              onClick={() => onSyncAllFinishes(project.defaultFinish)}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
              Единое покрытие: {FINISH_SHORT_LABELS[project.defaultFinish]}
            </button>
          </div>
        </div>
      </div>

      {/* Validation Status Bar */}
      <div
        className={`px-4 py-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
          spec.issues.length === 0
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            : hasErrors
              ? 'bg-red-50/70 border-red-200 text-red-900'
              : 'bg-amber-50/70 border-amber-200 text-amber-900'
        }`}
      >
        <div className="flex items-start gap-2">
          {spec.issues.length === 0 ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                hasErrors ? 'text-red-700' : 'text-amber-700'
              }`}
            />
          )}
          <div>
            {spec.issues.length === 0 ? (
              <span className="font-medium">
                Инженерная проверка пройдена: толщина стекла, узлы и покрытия согласованы.
              </span>
            ) : (
              <div>
                <span className="font-semibold">
                  Обнаружено замечаний: {spec.issues.length}.{' '}
                </span>
                <span>{spec.issues.map((i) => i.title).join(' · ')}</span>
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToBinder}
          className="font-medium underline whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
        >
          Проверить на чертеже
        </button>
      </div>

      {/* Main BOM Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            1. Ведомость фурнитуры ({spec.totalPositions} поз.)
          </h2>

          {/* Quick add extra catalog position */}
          <div className="flex items-center gap-2">
            <label htmlFor="spec-quick-add" className="sr-only">
              Добавить дополнительную позицию из каталога
            </label>
            <select
              id="spec-quick-add"
              value={quickAddId}
              onChange={(e) => setQuickAddId(e.target.value)}
              className="max-w-[260px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.sku} — {item.shortName}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleQuickAddManual}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Добавить
            </button>
          </div>
        </div>

        {spec.rows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Спецификация пока пуста
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Привяжите фурнитуру на вкладке «Узлы чертежа» или добавьте позиции из каталога.
            </p>
            <button
              type="button"
              onClick={onGoToBinder}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
            >
              Открыть конструктор узлов
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-3 text-center w-10">№</th>
                  <th className="py-2.5 px-3">Узлы</th>
                  <th className="py-2.5 px-3">Артикул</th>
                  <th className="py-2.5 px-3">Наименование и вырез</th>
                  <th className="py-2.5 px-3">Покрытие</th>
                  <th className="py-2.5 px-3 text-right">Зазор</th>
                  <th className="py-2.5 px-3 text-center">Кол-во</th>
                  <th className="py-2.5 px-3 text-right">Сумма</th>
                  <th className="py-2.5 px-3 text-right w-14">Удал.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {spec.rows.map((row, idx) => (
                  <tr key={row.rowKey} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                      {row.nodeCodes.length > 0 ? row.nodeCodes.join(', ') : 'Доп.'}
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-[#1D4ED8] whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenDrawing(row.hardware)}
                        className="hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        {row.hardware.sku}
                        <Ruler className="w-3 h-3 opacity-70" />
                      </button>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">
                        {row.hardware.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {CATEGORY_LABELS[row.hardware.category]} · Вырез{' '}
                        <span className="font-mono text-slate-700">
                          {row.hardware.cutoutSpec.code}
                        </span>
                        {row.notes.length > 0 ? ` · ${row.notes.join('; ')}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {FINISH_LABELS[row.finish]}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.hardware.clearanceMm} мм
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center border border-slate-300 rounded-md bg-white">
                        <button
                          type="button"
                          aria-label={`Уменьшить количество ${row.hardware.sku}`}
                          onClick={() => onAdjustSpecRowQty(row, -1)}
                          className="px-2 py-1 hover:bg-slate-50 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="px-2 font-mono tabular-nums font-semibold text-slate-900">
                          {row.quantity} {row.hardware.unit}
                        </span>
                        <button
                          type="button"
                          aria-label={`Увеличить количество ${row.hardware.sku}`}
                          onClick={() => onAdjustSpecRowQty(row, 1)}
                          className="px-2 py-1 hover:bg-slate-50 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrencyRub(row.lineTotalRub)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        aria-label={`Удалить ${row.hardware.sku} из спецификации`}
                        onClick={() => onRemoveSpecRow(row)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-900">
                  <td colSpan={6} className="py-3 px-3 text-right">
                    Итого по спецификации ({spec.totalPositions} поз.):
                  </td>
                  <td className="py-3 px-3 text-center font-mono tabular-nums">
                    {spec.totalUnits} ед.
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatCurrencyRub(spec.totalCostRub)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Glass Machining Cutouts Summary Table (for 3D CAD & Glass Tempering Plant) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-900">
            2. Карта вырезов и сверлений в закалённом стекле (для ЧПУ и 3D-модели)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Автоматически собрана по привязанной фурнитуре: все радиусы, диаметры отверстий и технологические зазоры в одном списке.
          </p>
        </div>

        {spec.machining.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            Текущий комплект не требует вырезов и сверлений в стекле (монтаж на кромку / в профиль).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-3">Код выреза</th>
                  <th className="py-2.5 px-3">Артикул</th>
                  <th className="py-2.5 px-3">Узлы</th>
                  <th className="py-2.5 px-3">Размеры обработки</th>
                  <th className="py-2.5 px-3 text-right">Зазор</th>
                  <th className="py-2.5 px-3 text-right">Кол-во</th>
                  <th className="py-2.5 px-3">Примечание для цеха стекла</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {spec.machining.map((m) => (
                  <tr key={`${m.cutoutCode}-${m.sku}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {m.cutoutCode}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#1D4ED8] whitespace-nowrap">
                      {m.sku}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                      {m.nodeCodes.join(', ') || 'Доп.'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-medium text-slate-900">
                      {m.dimensionsSummary}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#1D4ED8] whitespace-nowrap">
                      {m.clearanceMm} мм
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {m.count}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
