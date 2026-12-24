import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Grid3x3,
  Link2,
  Plus,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BlueprintNode,
  FinishCode,
  HardwareItem,
} from '../types/hardware';
import type { SplitPdfSlice } from '../types/pdfSplitter';
import {
  CATEGORY_LABELS,
  FINISH_LABELS,
  FINISH_SHORT_LABELS,
  FINISH_SWATCHES,
  MOUNT_LABELS,
} from '../data/hardwareCatalog';
import { formatCurrencyRub } from '../utils/catalogLogic';
import {
  BUNDLED_CATALOG_PDF_URL,
  extractPdfRangeBytes,
} from '../utils/pdfSplitterLogic';
import { downloadHardwareCutoutDxf } from '../utils/cadBlueprintGenerator';
import { triggerBlobDownload } from '../utils/pdfMakeClient';
import { HardwareDrawingSvg } from './HardwareDrawingSvg';
import { PdfCanvasViewer } from './PdfCanvasViewer';

// Cache raw PDF bytes on first single-page download
let cachedCatalogPdfBytesPromise: Promise<Uint8Array> | null = null;
function loadBundledPdfBytes(): Promise<Uint8Array> {
  if (!cachedCatalogPdfBytesPromise) {
    cachedCatalogPdfBytesPromise = fetch(BUNDLED_CATALOG_PDF_URL)
      .then((res) => res.arrayBuffer())
      .then((buf) => new Uint8Array(buf))
      .catch((err) => {
        cachedCatalogPdfBytesPromise = null;
        throw err;
      });
  }
  return cachedCatalogPdfBytesPromise;
}

interface DrawingModalProps {
  item: HardwareItem | null;
  defaultFinish: FinishCode;
  availableNodes: BlueprintNode[];
  linkedPdfSlice?: SplitPdfSlice | null;
  onClose: () => void;
  onAddToSpec: (item: HardwareItem, finish: FinishCode, qty: number) => void;
  onBindToNode: (nodeId: string, item: HardwareItem, finish: FinishCode) => void;
}

export function DrawingModal({
  item,
  defaultFinish,
  availableNodes,
  linkedPdfSlice,
  onClose,
  onAddToSpec,
  onBindToNode,
}: DrawingModalProps) {
  const [drawingTab, setDrawingTab] = useState<'cutout' | 'dimensions' | 'pdf'>('cutout');
  const [showGrid, setShowGrid] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [selectedFinish, setSelectedFinish] = useState<FinishCode>(defaultFinish);
  const [qty, setQty] = useState(1);
  const [targetNodeId, setTargetNodeId] = useState('');
  const [copiedField, setCopiedField] = useState<'sku' | 'cutout' | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  useEffect(() => {
    if (!item) return;
    setDrawingTab('cutout');
    setZoomed(false);
    setSelectedFinish(
      item.finishes.includes(defaultFinish) ? defaultFinish : item.finishes[0],
    );
    setQty(item.category === 'hinges' ? 2 : 1);
    const compatibleNode = availableNodes.find((n) =>
      n.allowedCategories.includes(item.category),
    );
    setTargetNodeId(compatibleNode?.id ?? availableNodes[0]?.id ?? '');
    setActionFeedback(null);
  }, [item, defaultFinish, availableNodes]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const hasPdfSource = Boolean(
    item.pdfPage || linkedPdfSlice?.blobUrl || linkedPdfSlice?.sourceUrl,
  );
  const pdfPageStart = item.pdfPage ?? linkedPdfSlice?.pdfStart ?? 1;
  const pdfPageEnd = item.pdfPage ?? linkedPdfSlice?.pdfEnd ?? pdfPageStart;
  const pdfFileLabel = item.pdfPage
    ? `${item.sku.replace(/[^a-zA-Z0-9_-]/g, '_')}_стр${item.pdfPage}.pdf`
    : linkedPdfSlice?.fileName ?? `${item.sku}.pdf`;

  const handleDownloadLinkedPdf = async () => {
    if (linkedPdfSlice?.blobUrl && !item.pdfPage) {
      const a = document.createElement('a');
      a.href = linkedPdfSlice.blobUrl;
      a.download = linkedPdfSlice.fileName;
      a.click();
      return;
    }
    setIsDownloadingPdf(true);
    try {
      const bytes = await loadBundledPdfBytes();
      const sliceBytes = await extractPdfRangeBytes(bytes, pdfPageStart, pdfPageEnd);
      const blob = new Blob([sliceBytes.buffer as ArrayBuffer], {
        type: 'application/pdf',
      });
      triggerBlobDownload(blob, pdfFileLabel);
      setActionFeedback(`Скачана страница ${pdfPageStart} PDF (${pdfFileLabel})`);
    } catch {
      setActionFeedback('Не удалось выгрузить страницу PDF.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const copyText = (text: string, field: 'sku' | 'cutout') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const compatibleNodes = availableNodes.filter((n) =>
    n.allowedCategories.includes(item.category),
  );
  const nodesToShow = compatibleNodes.length > 0 ? compatibleNodes : availableNodes;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawing-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-[#1D4ED8]">{item.sku}</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[item.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{item.series}</span>
              {item.pdfPage && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    стр. {item.pdfPage} PDF
                  </span>
                </>
              )}
            </div>
            <h2
              id="drawing-modal-title"
              className="text-lg sm:text-xl font-bold text-slate-900 mt-1"
            >
              {item.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyText(item.sku, 'sku')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copiedField === 'sku' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" /> Скопировано
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Копировать SKU
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть чертёж"
              className="w-9 h-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Interactive CAD Drawing / Original PDF Page */}
          <div className="lg:col-span-7 p-5 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDrawingTab('cutout')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    drawingTab === 'cutout'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Вырез в стекле
                </button>
                <button
                  type="button"
                  onClick={() => setDrawingTab('dimensions')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    drawingTab === 'dimensions'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Габаритный чертёж
                </button>
                {hasPdfSource && (
                  <button
                    type="button"
                    onClick={() => setDrawingTab('pdf')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      drawingTab === 'pdf'
                        ? 'bg-white text-[#1D4ED8] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    PDF (стр. {pdfPageStart}
                    {pdfPageEnd !== pdfPageStart ? `–${pdfPageEnd}` : ''})
                  </button>
                )}
              </div>

              {drawingTab !== 'pdf' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      downloadHardwareCutoutDxf(item);
                      setActionFeedback(`Экспортирован чертёж DXF (${item.sku})`);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-[#1D4ED8] hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    DXF
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGrid((g) => !g)}
                    aria-label="Переключить сетку чертежа"
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border inline-flex items-center gap-1 cursor-pointer ${
                      showGrid
                        ? 'bg-white border-slate-300 text-slate-900'
                        : 'bg-transparent border-slate-200 text-slate-500'
                    }`}
                  >
                    <Grid3x3 className="w-3.5 h-3.5" />
                    Сетка
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    aria-label={zoomed ? 'Уменьшить масштаб' : 'Увеличить масштаб'}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {zoomed ? (
                      <>
                        <ZoomOut className="w-3.5 h-3.5" /> 100%
                      </>
                    ) : (
                      <>
                        <ZoomIn className="w-3.5 h-3.5" /> 135%
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {drawingTab === 'pdf' && hasPdfSource ? (
              <div className="flex-1 min-h-[360px] flex flex-col border border-slate-200 rounded-lg overflow-hidden bg-white">
                <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs gap-2">
                  <span className="font-medium text-slate-700 truncate">
                    {pdfFileLabel}
                  </span>
                  <button
                    type="button"
                    disabled={isDownloadingPdf}
                    onClick={handleDownloadLinkedPdf}
                    className="text-[#1D4ED8] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {isDownloadingPdf ? 'Подготовка...' : 'Скачать PDF'}
                  </button>
                </div>
                <div className="flex-1 min-h-[360px] max-h-[480px] flex flex-col">
                  <PdfCanvasViewer
                    blobUrl={
                      !item.pdfPage ? linkedPdfSlice?.blobUrl : undefined
                    }
                    pdfUrl={
                      item.pdfPage
                        ? BUNDLED_CATALOG_PDF_URL
                        : linkedPdfSlice?.sourceUrl
                    }
                    startPage={pdfPageStart}
                    endPage={pdfPageEnd}
                    title={`Каталог PDF — ${item.sku}`}
                    compact
                  />
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg bg-white overflow-auto">
                <div
                  className="transition-transform origin-top-left"
                  style={{ width: zoomed ? '135%' : '100%' }}
                >
                  <HardwareDrawingSvg
                    item={item}
                    mode={drawingTab === 'dimensions' ? 'dimensions' : 'cutout'}
                    showGrid={showGrid}
                  />
                </div>
              </div>
            )}

            {/* Cutout instruction bar for 3D CAD copy-paste */}
            <div className="mt-3 p-3.5 rounded-lg border border-slate-200 bg-white flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500">
                  Обработка стекла ·{' '}
                  <span className="font-mono text-slate-900">{item.cutoutSpec.code}</span>
                </div>
                <p className="text-sm font-medium text-slate-900 mt-0.5">
                  {item.cutoutSpec.label}
                </p>
                <p className="text-xs text-slate-600 mt-1">{item.cutoutSpec.note}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `${item.sku} | ${item.cutoutSpec.code}: ${item.cutoutSpec.label} | Зазор ${item.clearanceMm} мм | ${item.cutoutSpec.note}`,
                    'cutout',
                  )
                }
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedField === 'cutout' ? 'Скопировано' : 'Копировать ТЗ'}
              </button>
            </div>
          </div>

          {/* Right: Engineering Specifications & Binding Controls */}
          <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              {/* Product thumbnail & description */}
              <div className="flex gap-3.5 items-start">
                <img
                  src={item.imageUrl}
                  alt={item.shortName}
                  referrerPolicy="no-referrer"
                  className="w-24 h-18 object-cover rounded-lg border border-slate-200 shrink-0 bg-slate-100"
                />
                <p className="text-xs leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>

              {/* Spec table */}
              <dl className="divide-y divide-slate-100 border-t border-b border-slate-200 text-xs">
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Тип крепления</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {MOUNT_LABELS[item.mountType]}
                    {item.angleDeg ? ` (${item.angleDeg}°)` : ''}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Толщина стекла</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {item.glassThicknessMin}–{item.glassThicknessMax} мм
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Габариты (Ш × В × Г)</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {item.dimensions.widthMm} × {item.dimensions.heightMm} ×{' '}
                    {item.dimensions.depthMm} мм
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Зазор под фурнитуру</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[#1D4ED8]">
                    {item.clearanceMm} мм
                  </dd>
                </div>
                {item.maxLoadKg !== null && (
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-slate-500">Макс. нагрузка / створка</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {item.maxLoadKg} кг
                      {item.maxDoorWidthMm ? ` · до ${item.maxDoorWidthMm} мм` : ''}
                    </dd>
                  </div>
                )}
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Материал</dt>
                  <dd className="font-medium text-slate-900 text-right">{item.material}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Ориентировочная цена</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatCurrencyRub(item.priceRub)} / {item.unit}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-slate-600 leading-relaxed">
                <span className="font-medium text-slate-900">Монтаж: </span>
                {item.mountingNotes}
              </p>

              {/* Finish selector */}
              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">
                  Покрытие: {FINISH_LABELS[selectedFinish]}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.finishes.map((finish) => (
                    <button
                      key={finish}
                      type="button"
                      onClick={() => setSelectedFinish(finish)}
                      className={`px-2.5 py-1.5 text-xs rounded-lg border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        selectedFinish === finish
                          ? 'border-[#1D4ED8] bg-[#1D4ED8]/6 text-[#1D4ED8] font-medium'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full border border-slate-300"
                        style={{ backgroundColor: FINISH_SWATCHES[finish] }}
                      />
                      {FINISH_SHORT_LABELS[finish]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Action Panel: Bind to Node or Add directly to Spec */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              {nodesToShow.length > 0 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="bind-node-select" className="sr-only">
                    Узел чертежа
                  </label>
                  <select
                    id="bind-node-select"
                    value={targetNodeId}
                    onChange={(e) => setTargetNodeId(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    {nodesToShow.map((node) => (
                      <option key={node.id} value={node.id}>
                        {node.code}: {node.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!targetNodeId) return;
                      onBindToNode(targetNodeId, item, selectedFinish);
                      const chosen = nodesToShow.find((n) => n.id === targetNodeId);
                      setActionFeedback(
                        `Привязано к узлу ${chosen?.code ?? ''} (${FINISH_SHORT_LABELS[selectedFinish]})`,
                      );
                    }}
                    className="px-3 py-2 text-xs font-medium text-[#1D4ED8] bg-[#1D4ED8]/8 hover:bg-[#1D4ED8]/15 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    К узлу
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white">
                  <button
                    type="button"
                    aria-label="Уменьшить количество"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="px-2.5 text-xs font-mono tabular-nums font-semibold text-slate-900">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Увеличить количество"
                    onClick={() => setQty((q) => q + 1)}
                    className="px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAddToSpec(item, selectedFinish, qty);
                    setActionFeedback(
                      `Добавлено в спецификацию: ${item.sku} × ${qty} ${item.unit}`,
                    );
                  }}
                  className="flex-1 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Добавить в спецификацию
                </button>
              </div>

              {actionFeedback && (
                <p className="text-xs font-medium text-emerald-700" role="status">
                  {actionFeedback}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
