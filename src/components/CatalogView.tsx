import { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  X,
} from 'lucide-react';
import type {
  CatalogFilters,
  FinishCode,
  HardwareCategory,
  HardwareItem,
  MountType,
} from '../types/hardware';
import type { SplitPdfSlice } from '../types/pdfSplitter';
import {
  CATEGORY_LABELS,
  MOUNT_LABELS,
} from '../data/hardwareCatalog';
import {
  DEFAULT_CATALOG_FILTERS,
  filterHardwareCatalog,
  formatCurrencyRub,
  getPrimarySizeMm,
} from '../utils/catalogLogic';

interface CatalogViewProps {
  catalog: HardwareItem[];
  defaultFinish: FinishCode;
  pdfSlicesBySku: Map<string, SplitPdfSlice>;
  onOpenDrawing: (item: HardwareItem) => void;
  onQuickAddToSpec: (item: HardwareItem, finish: FinishCode) => void;
  onAddCustomItem: (item: HardwareItem) => void;
}

const CATEGORY_ORDER: Array<HardwareCategory | 'all'> = [
  'all',
  'hinges',
  'clamps',
  'stabilizers',
  'handles',
  'sliding',
  'seals',
  'profiles',
];

const QUICK_SKU_CHIPS = [
  'A-301',
  'A-303',
  'A-722',
  'A-Z-7X09',
  'A-B-S-2',
  'A-PS-10M',
  'A-40',
  'PZ 20.106.0500',
];

const PAGE_SIZE = 24;

export function CatalogView({
  catalog,
  defaultFinish,
  pdfSlicesBySku,
  onOpenDrawing,
  onQuickAddToSpec,
  onAddCustomItem,
}: CatalogViewProps) {
  const [filters, setFilters] = useState<CatalogFilters>(DEFAULT_CATALOG_FILTERS);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [addedFeedbackSku, setAddedFeedbackSku] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Custom item form state
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<HardwareCategory>('hinges');
  const [newMount, setNewMount] = useState<MountType>('wall-glass');
  const [newThicknessMin, setNewThicknessMin] = useState(8);
  const [newThicknessMax, setNewThicknessMax] = useState(10);
  const [newClearance, setNewClearance] = useState(4);
  const [newWidth, setNewWidth] = useState(55);
  const [newHeight, setNewHeight] = useState(90);
  const [newPrice, setNewPrice] = useState(3200);
  const [newCutoutLabel, setNewCutoutLabel] = useState('Вырез 64×38 мм (R6)');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredItems = useMemo(
    () => filterHardwareCatalog(catalog, filters),
    [catalog, filters],
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const updateFilters = (
    updater: (prev: CatalogFilters) => CatalogFilters,
  ) => {
    setPage(1);
    setFilters(updater);
  };

  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.category !== 'all' ||
    filters.glassThickness !== 'all' ||
    filters.angleDeg !== 'all' ||
    filters.mountType !== 'all' ||
    filters.minLoadKg !== 'all' ||
    filters.maxLengthMm !== 'all';

  const handleQuickAdd = (item: HardwareItem) => {
    const finish = item.finishes.includes(defaultFinish)
      ? defaultFinish
      : item.finishes[0];
    onQuickAddToSpec(item, finish);
    setAddedFeedbackSku(item.sku);
    setTimeout(() => {
      setAddedFeedbackSku((curr) => (curr === item.sku ? null : curr));
    }, 1500);
  };

  const handleCreateCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const skuTrimmed = newSku.trim().toUpperCase();
    const nameTrimmed = newName.trim();
    if (!skuTrimmed || !nameTrimmed) {
      setFormError('Заполните артикул и наименование фурнитуры.');
      return;
    }
    if (catalog.some((i) => i.sku.toLowerCase() === skuTrimmed.toLowerCase())) {
      setFormError(`Артикул ${skuTrimmed} уже существует в каталоге.`);
      return;
    }

    const customItem: HardwareItem = {
      id: `custom-${Date.now()}`,
      sku: skuTrimmed,
      name: nameTrimmed,
      shortName: nameTrimmed.slice(0, 32),
      series: 'Пользовательская',
      category: newCategory,
      mountType: newMount,
      angleDeg: newMount === 'wall-glass' ? 90 : null,
      glassThicknessMin: Math.min(newThicknessMin, newThicknessMax),
      glassThicknessMax: Math.max(newThicknessMin, newThicknessMax),
      maxLoadKg: newCategory === 'hinges' ? 45 : null,
      maxDoorWidthMm: newCategory === 'hinges' ? 850 : null,
      clearanceMm: newClearance,
      dimensions: { widthMm: newWidth, heightMm: newHeight, depthMm: 35 },
      material: 'Латунь / Нержавеющая сталь',
      finishes: ['chrome', 'matte-black', 'brushed-gold', 'satin-nickel'],
      cutoutType:
        newCategory === 'hinges'
          ? 'hinge-mouse-ear'
          : newCategory === 'clamps'
            ? 'clamp-notch'
            : newCategory === 'handles'
              ? 'handle-two-holes'
              : 'no-cutout',
      cutoutSpec: {
        code: `USR-${skuTrimmed.slice(0, 6)}`,
        label: newCutoutLabel.trim() || 'По чертежу производителя',
        notchWidthMm: 38,
        notchHeightMm: 64,
        cornerRadiusMm: 5,
        note: 'Пользовательская позиция каталога',
      },
      unit: 'шт',
      priceRub: Math.max(0, Number(newPrice) || 0),
      imageUrl: catalog[0]?.imageUrl ?? '',
      description: 'Пользовательская позиция, добавленная инженером в каталог.',
      mountingNotes: 'Проверьте допуски по паспорту изделия перед запуском стекла в закалку.',
      isCustom: true,
    };

    onAddCustomItem(customItem);
    setShowCustomModal(false);
    setNewSku('');
    setNewName('');
    setFormError(null);
  };

  return (
    <section className="space-y-5">
      {/* Page Header & Search Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Каталог фурнитуры и чертежей вырезов
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Нажмите на любую позицию, чтобы открыть чертёж выреза в стекле, габариты и привязать её к узлу конструкции.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Режим карточек"
              aria-pressed={viewMode === 'grid'}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Карточки
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Табличный справочник"
              aria-pressed={viewMode === 'table'}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Таблица
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomModal(true)}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Свой артикул
          </button>
        </div>
      </div>

      {/* Prominent SKU Search + Dimensional Filters Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        {/* Search Input */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1">
            <label htmlFor="catalog-sku-search" className="sr-only">
              Поиск по артикулу, названию или коду выреза
            </label>
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              ref={searchRef}
              id="catalog-sku-search"
              type="text"
              value={filters.query}
              onChange={(e) =>
                updateFilters((prev) => ({ ...prev, query: e.target.value }))
              }
              placeholder="Поиск по артикулу (например A-301, A-722, A-PS-10M, стр. 91), коду выреза или названию..."
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
            {filters.query && (
              <button
                type="button"
                onClick={() => {
                  updateFilters((prev) => ({ ...prev, query: '' }));
                  searchRef.current?.focus();
                }}
                aria-label="Очистить поиск"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick SKU lookup buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
            <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              Быстрый SKU:
            </span>
            {QUICK_SKU_CHIPS.map((sku) => (
              <button
                key={sku}
                type="button"
                onClick={() =>
                  updateFilters((prev) => ({
                    ...prev,
                    query: prev.query === sku ? '' : sku,
                  }))
                }
                className={`px-2 py-1 text-xs font-mono rounded-md border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filters.query.toUpperCase() === sku
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                {sku}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Категории фурнитуры"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-100"
        >
          {CATEGORY_ORDER.map((cat) => {
            const active = filters.category === cat;
            const count =
              cat === 'all'
                ? catalog.length
                : catalog.filter((i) => i.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => updateFilters((prev) => ({ ...prev, category: cat }))}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {cat === 'all' ? 'Все категории' : CATEGORY_LABELS[cat]}{' '}
                <span className={`font-mono tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dimensional & Engineering Filter Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-end">
          <div>
            <label
              htmlFor="filter-thickness"
              className="block text-[11px] font-medium text-slate-500 mb-1"
            >
              Толщина стекла
            </label>
            <select
              id="filter-thickness"
              value={String(filters.glassThickness)}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  glassThickness:
                    e.target.value === 'all' ? 'all' : Number(e.target.value),
                }))
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="all">Любая (6–12 мм)</option>
              <option value="6">6 мм</option>
              <option value="8">8 мм</option>
              <option value="10">10 мм</option>
              <option value="12">12 мм</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-angle"
              className="block text-[11px] font-medium text-slate-500 mb-1"
            >
              Угол крепления
            </label>
            <select
              id="filter-angle"
              value={String(filters.angleDeg)}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  angleDeg:
                    e.target.value === 'all'
                      ? 'all'
                      : (Number(e.target.value) as 90 | 135 | 180),
                }))
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="all">Любой угол</option>
              <option value="90">90° (прямой)</option>
              <option value="135">135° (трапеция)</option>
              <option value="180">180° (в плоскость)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-mount"
              className="block text-[11px] font-medium text-slate-500 mb-1"
            >
              Тип монтажа
            </label>
            <select
              id="filter-mount"
              value={filters.mountType}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  mountType: e.target.value as MountType | 'all',
                }))
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="all">Все типы</option>
              {Object.entries(MOUNT_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-load"
              className="block text-[11px] font-medium text-slate-500 mb-1"
            >
              Нагрузка от (кг)
            </label>
            <select
              id="filter-load"
              value={String(filters.minLoadKg)}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  minLoadKg:
                    e.target.value === 'all' ? 'all' : Number(e.target.value),
                }))
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="all">Без ограничения</option>
              <option value="35">От 35 кг</option>
              <option value="45">От 45 кг</option>
              <option value="55">От 55 кг (HD)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-size"
              className="block text-[11px] font-medium text-slate-500 mb-1"
            >
              Габарит / длина до
            </label>
            <select
              id="filter-size"
              value={String(filters.maxLengthMm)}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  maxLengthMm:
                    e.target.value === 'all' ? 'all' : Number(e.target.value),
                }))
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="all">Любой размер</option>
              <option value="120">До 120 мм (петли/зажимы)</option>
              <option value="500">До 500 мм (ручки/45°)</option>
              <option value="1200">До 1200 мм (штанги)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-sort"
              className="block text-[11px] font-medium text-slate-500 mb-1"
            >
              Сортировка
            </label>
            <select
              id="filter-sort"
              value={filters.sortBy}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  sortBy: e.target.value as CatalogFilters['sortBy'],
                }))
              }
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="featured">Популярные по разделам</option>
              <option value="sku">По артикулу (А–Я)</option>
              <option value="load-desc">По нагрузке (убыв.)</option>
              <option value="size-asc">По размеру (возр.)</option>
              <option value="price-asc">По цене (возр.)</option>
            </select>
          </div>
        </div>

        {/* Summary & Reset line */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>
            Найдено позиций:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {filteredItems.length}
            </strong>{' '}
            из <span className="font-mono tabular-nums">{catalog.length}</span>
            {totalPages > 1 && (
              <>
                {' '}
                · Страница{' '}
                <strong className="font-mono tabular-nums text-slate-700">
                  {safePage}
                </strong>{' '}
                из <span className="font-mono tabular-nums">{totalPages}</span>
              </>
            )}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => updateFilters(() => DEFAULT_CATALOG_FILTERS)}
              className="text-[#1D4ED8] hover:underline inline-flex items-center gap-1 font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Сбросить фильтры
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            Фурнитура по заданным параметрам не найдена
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Попробуйте изменить толщину стекла, угол крепления или очистить поисковый запрос по артикулу.
          </p>
          <button
            type="button"
            onClick={() => updateFilters(() => DEFAULT_CATALOG_FILTERS)}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
          >
            Сбросить все фильтры
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {paginatedItems.map((item) => {
            const pdfSlice = pdfSlicesBySku.get(item.sku.toUpperCase());
            const hasPdf = Boolean(item.pdfPage || pdfSlice);
            const isAdded = addedFeedbackSku === item.sku;
            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 hover:border-slate-400 rounded-xl overflow-hidden flex flex-col transition-colors"
              >
                {/* Clickable image & main info button opening CAD Drawing */}
                <button
                  type="button"
                  onClick={() => onOpenDrawing(item)}
                  className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1D4ED8]"
                >
                  <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden border-b border-slate-100">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-4 pb-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#1D4ED8]">
                        {item.sku}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {item.glassThicknessMin}–{item.glassThicknessMax} мм
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900 mt-1.5 leading-snug group-hover:text-[#1D4ED8] transition-colors line-clamp-2">
                      {item.name}
                    </h3>

                    {/* Clean unboxed metadata separated by typographic dots */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                      <span>{MOUNT_LABELS[item.mountType]}</span>
                      {item.angleDeg && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.angleDeg}°</span>
                        </>
                      )}
                      {item.maxLoadKg && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.maxLoadKg} кг</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        зазор {item.clearanceMm} мм
                      </span>
                      {item.pdfPage && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-600">
                            стр. {item.pdfPage}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                      <span className="truncate pr-2">
                        Вырез:{' '}
                        <strong className="font-mono text-slate-800">
                          {item.cutoutSpec.code}
                        </strong>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                        {formatCurrencyRub(item.priceRub)}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Card footer actions */}
                <div className="mt-auto px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDrawing(item)}
                    className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Чертёж выреза
                    {hasPdf && (
                      <span className="text-slate-500 inline-flex items-center gap-0.5">
                        <FileText className="w-3 h-3" /> PDF
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickAdd(item)}
                    aria-label={`Добавить ${item.sku} в спецификацию`}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap transition-colors cursor-pointer ${
                      isAdded
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    {isAdded ? 'Добавлено' : '+ В специф.'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* High-Density Engineering Datasheet Table View */
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-3">Артикул</th>
                <th className="py-2.5 px-3">Наименование</th>
                <th className="py-2.5 px-3">Монтаж / Угол</th>
                <th className="py-2.5 px-3 text-right">Стекло</th>
                <th className="py-2.5 px-3 text-right">Габарит</th>
                <th className="py-2.5 px-3 text-right">Зазор</th>
                <th className="py-2.5 px-3">Вырез в стекле</th>
                <th className="py-2.5 px-3 text-right">PDF</th>
                <th className="py-2.5 px-3 text-right">Цена</th>
                <th className="py-2.5 px-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenDrawing(item)}
                      className="hover:underline cursor-pointer"
                    >
                      {item.sku}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-slate-900 font-medium">
                    <button
                      type="button"
                      onClick={() => onOpenDrawing(item)}
                      className="text-left hover:text-[#1D4ED8] cursor-pointer"
                    >
                      {item.name}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {MOUNT_LABELS[item.mountType]}
                    {item.angleDeg ? ` · ${item.angleDeg}°` : ''}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {item.glassThicknessMin}–{item.glassThicknessMax} мм
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {getPrimarySizeMm(item)} мм
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                    {item.clearanceMm} мм
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    <span className="font-mono text-slate-900">{item.cutoutSpec.code}</span>{' '}
                    · {item.cutoutSpec.label}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {item.pdfPage ? `стр. ${item.pdfPage}` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                    {formatCurrencyRub(item.priceRub)}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDrawing(item)}
                        className="text-[#1D4ED8] hover:underline font-medium cursor-pointer"
                      >
                        Чертёж
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(item)}
                        className="px-2 py-1 border border-slate-300 rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {addedFeedbackSku === item.sku ? 'Ок' : '+'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Bar */}
      {filteredItems.length > 0 && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs">
          <span className="text-slate-600">
            Показаны позиции{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredItems.length)}
            </strong>{' '}
            из{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {filteredItems.length}
            </strong>
          </span>
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Назад
            </button>
            <span className="font-mono tabular-nums text-slate-700 px-2">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
            >
              Вперёд
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Modal: Add Custom Hardware Item */}
      {showCustomModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-sku-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setShowCustomModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2
                id="custom-sku-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Добавить свою позицию в каталог
              </h2>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                aria-label="Закрыть окно"
                className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomItem} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="custom-sku" className="block font-medium text-slate-700 mb-1">
                    Артикул (SKU) *
                  </label>
                  <input
                    id="custom-sku"
                    type="text"
                    required
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="TT-901"
                    className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="custom-name" className="block font-medium text-slate-700 mb-1">
                    Наименование *
                  </label>
                  <input
                    id="custom-name"
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Петля стена–стекло 90° Титан"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="custom-cat" className="block font-medium text-slate-700 mb-1">
                    Категория
                  </label>
                  <select
                    id="custom-cat"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as HardwareCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="custom-mount" className="block font-medium text-slate-700 mb-1">
                    Тип крепления
                  </label>
                  <select
                    id="custom-mount"
                    value={newMount}
                    onChange={(e) => setNewMount(e.target.value as MountType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(MOUNT_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="custom-tmin" className="block font-medium text-slate-700 mb-1">
                    Стекло от
                  </label>
                  <input
                    id="custom-tmin"
                    type="number"
                    min={4}
                    max={19}
                    value={newThicknessMin}
                    onChange={(e) => setNewThicknessMin(Number(e.target.value))}
                    className="w-full px-2.5 py-2 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="custom-tmax" className="block font-medium text-slate-700 mb-1">
                    Стекло до
                  </label>
                  <input
                    id="custom-tmax"
                    type="number"
                    min={4}
                    max={19}
                    value={newThicknessMax}
                    onChange={(e) => setNewThicknessMax(Number(e.target.value))}
                    className="w-full px-2.5 py-2 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="custom-clr" className="block font-medium text-slate-700 mb-1">
                    Зазор (мм)
                  </label>
                  <input
                    id="custom-clr"
                    type="number"
                    min={0}
                    max={30}
                    value={newClearance}
                    onChange={(e) => setNewClearance(Number(e.target.value))}
                    className="w-full px-2.5 py-2 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="custom-price" className="block font-medium text-slate-700 mb-1">
                    Цена (₽)
                  </label>
                  <input
                    id="custom-price"
                    type="number"
                    min={0}
                    value={newPrice}
                    onChange={(e) => setNewPrice(Number(e.target.value))}
                    className="w-full px-2.5 py-2 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="custom-w" className="block font-medium text-slate-700 mb-1">
                    Ширина (мм)
                  </label>
                  <input
                    id="custom-w"
                    type="number"
                    min={1}
                    value={newWidth}
                    onChange={(e) => setNewWidth(Number(e.target.value))}
                    className="w-full px-2.5 py-2 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="custom-h" className="block font-medium text-slate-700 mb-1">
                    Высота (мм)
                  </label>
                  <input
                    id="custom-h"
                    type="number"
                    min={1}
                    value={newHeight}
                    onChange={(e) => setNewHeight(Number(e.target.value))}
                    className="w-full px-2.5 py-2 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="custom-cut" className="block font-medium text-slate-700 mb-1">
                    Вырез в стекле
                  </label>
                  <input
                    id="custom-cut"
                    type="text"
                    value={newCutoutLabel}
                    onChange={(e) => setNewCutoutLabel(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {formError && <p className="text-red-600 font-medium">{formError}</p>}

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustomModal(false)}
                  className="px-3.5 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-medium rounded-lg cursor-pointer"
                >
                  Сохранить в каталог
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
