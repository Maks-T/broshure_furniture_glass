import type {
  BlueprintNode,
  CatalogFilters,
  CompiledSpecification,
  ConstructionTemplate,
  FinishCode,
  GlassMachiningItem,
  HardwareItem,
  NodeBinding,
  ProjectState,
  SpecRow,
  ValidationIssue,
} from '../types/hardware';
import { FINISH_SHORT_LABELS } from '../data/hardwareCatalog';

export const DEFAULT_CATALOG_FILTERS: CatalogFilters = {
  query: '',
  category: 'all',
  glassThickness: 'all',
  angleDeg: 'all',
  mountType: 'all',
  minLoadKg: 'all',
  maxLengthMm: 'all',
  sortBy: 'featured',
};

const FEATURED_SKU_ORDER = [
  'A-301',
  'A-303',
  'A-302',
  'A-SHT-C',
  'A-Z-7X09',
  'A-721',
  'A-722',
  'A-725',
  'A-SC-2A-19',
  'A-DH-800E',
  'A-SK-04',
  'A-B-S-2',
  'A-PS-10M',
  'A-S-100',
  'A-40',
  'AR-86',
  'A-BX-3100',
  'PZ 20.106.0500',
];

export function getPrimarySizeMm(item: HardwareItem): number {
  return (
    item.dimensions.lengthMm ??
    item.dimensions.centerToCenterMm ??
    Math.max(item.dimensions.widthMm, item.dimensions.heightMm)
  );
}

/**
 * Search and filter catalog items with SKU-priority matching.
 * Supports exact/partial SKU lookup (case-insensitive, hyphen-tolerant),
 * Russian names, cutout codes, catalog sections, PDF page numbers, materials, and dimensional/load filters.
 */
export function filterHardwareCatalog(
  catalog: HardwareItem[],
  filters: CatalogFilters,
): HardwareItem[] {
  const rawQuery = filters.query.trim().toLowerCase();
  const compactQuery = rawQuery.replace(/[\s\-_]/g, '');

  const matched = catalog.filter((item) => {
    if (filters.category !== 'all' && item.category !== filters.category) {
      return false;
    }

    if (
      filters.glassThickness !== 'all' &&
      (filters.glassThickness < item.glassThicknessMin ||
        filters.glassThickness > item.glassThicknessMax)
    ) {
      return false;
    }

    if (filters.angleDeg !== 'all' && item.angleDeg !== filters.angleDeg) {
      return false;
    }

    if (filters.mountType !== 'all' && item.mountType !== filters.mountType) {
      return false;
    }

    if (filters.minLoadKg !== 'all') {
      if (item.maxLoadKg === null || item.maxLoadKg < filters.minLoadKg) {
        return false;
      }
    }

    if (filters.maxLengthMm !== 'all') {
      const size = getPrimarySizeMm(item);
      if (size > filters.maxLengthMm) {
        return false;
      }
    }

    if (rawQuery.length > 0) {
      const skuLower = item.sku.toLowerCase();
      const skuCompact = skuLower.replace(/[\s\-_]/g, '');
      const pageTokens = item.pdfPage
        ? `стр ${item.pdfPage} стр.${item.pdfPage} p${item.pdfPage}`
        : '';
      const searchable = [
        skuLower,
        item.name.toLowerCase(),
        item.shortName.toLowerCase(),
        item.series.toLowerCase(),
        item.material.toLowerCase(),
        item.cutoutSpec.code.toLowerCase(),
        item.cutoutSpec.label.toLowerCase(),
        (item.catalogSection ?? '').toLowerCase(),
        pageTokens,
        item.description.toLowerCase(),
      ].join(' ');

      const hitsText = searchable.includes(rawQuery);
      const hitsCompactSku =
        compactQuery.length > 0 && skuCompact.includes(compactQuery);

      if (!hitsText && !hitsCompactSku) {
        return false;
      }
    }

    return true;
  });

  const scoreSkuMatch = (item: HardwareItem): number => {
    if (!rawQuery) return 0;
    const skuLower = item.sku.toLowerCase();
    const skuCompact = skuLower.replace(/[\s\-_]/g, '');
    if (skuLower === rawQuery || skuCompact === compactQuery) return 3;
    if (skuLower.startsWith(rawQuery) || skuCompact.startsWith(compactQuery)) return 2;
    if (skuLower.includes(rawQuery) || skuCompact.includes(compactQuery)) return 1;
    return 0;
  };

  return [...matched].sort((a, b) => {
    const scoreDiff = scoreSkuMatch(b) - scoreSkuMatch(a);
    if (scoreDiff !== 0) return scoreDiff;

    switch (filters.sortBy) {
      case 'featured': {
        const idxA = FEATURED_SKU_ORDER.indexOf(a.sku);
        const idxB = FEATURED_SKU_ORDER.indexOf(b.sku);
        const rankA = idxA === -1 ? 999 : idxA;
        const rankB = idxB === -1 ? 999 : idxB;
        if (rankA !== rankB) return rankA - rankB;
        return a.sku.localeCompare(b.sku, 'ru');
      }
      case 'load-desc':
        return (b.maxLoadKg ?? -1) - (a.maxLoadKg ?? -1);
      case 'size-asc':
        return getPrimarySizeMm(a) - getPrimarySizeMm(b);
      case 'price-asc':
        return a.priceRub - b.priceRub;
      case 'sku':
      default:
        return a.sku.localeCompare(b.sku, 'ru');
    }
  });
}

export function isGlassThicknessCompatible(
  item: HardwareItem,
  glassThicknessMm: number,
): boolean {
  return (
    glassThicknessMm >= item.glassThicknessMin &&
    glassThicknessMm <= item.glassThicknessMax
  );
}

export function getRecommendedHardwareForNode(
  catalog: HardwareItem[],
  node: BlueprintNode,
  glassThicknessMm: number,
): HardwareItem[] {
  const candidates = catalog.filter((item) =>
    node.allowedCategories.includes(item.category),
  );

  const scoreItem = (item: HardwareItem): number => {
    let score = 0;
    if (item.sku === node.recommendedSku) score += 100;
    if (isGlassThicknessCompatible(item, glassThicknessMm)) score += 50;
    if (node.preferredMountType && item.mountType === node.preferredMountType) {
      score += 25;
    }
    if (node.preferredAngleDeg && item.angleDeg === node.preferredAngleDeg) {
      score += 20;
    }
    return score;
  };

  return [...candidates].sort((a, b) => scoreItem(b) - scoreItem(a));
}

/**
 * 1-click auto-population of all construction nodes with compatible hardware
 * matching the selected glass thickness and preferred finish.
 */
export function autoBindConstructionNodes(
  catalog: HardwareItem[],
  template: ConstructionTemplate,
  glassThicknessMm: number,
  finish: FinishCode,
): Record<string, NodeBinding> {
  const bindings: Record<string, NodeBinding> = {};

  for (const node of template.nodes) {
    const ranked = getRecommendedHardwareForNode(catalog, node, glassThicknessMm);
    const compatible =
      ranked.find((item) => isGlassThicknessCompatible(item, glassThicknessMm)) ??
      ranked[0];

    if (!compatible) continue;

    const resolvedFinish = compatible.finishes.includes(finish)
      ? finish
      : compatible.finishes[0];

    bindings[node.id] = {
      nodeId: node.id,
      hardwareId: compatible.id,
      quantity: node.defaultQty,
      finish: resolvedFinish,
      note: node.mountingHeightHint,
    };
  }

  return bindings;
}

/**
 * Engineering validation checks designed to prevent costly 3D modeling & glass-cutting mistakes:
 * 1. Required nodes missing hardware
 * 2. Glass thickness incompatibility
 * 3. Finish mismatch across project components
 * 4. High door weight vs hinge capacity (estimated 2.5 kg/m2 per mm of glass thickness)
 */
export function validateProjectConfiguration(
  project: ProjectState,
  template: ConstructionTemplate,
  catalog: HardwareItem[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const catalogById = new Map(catalog.map((item) => [item.id, item]));

  // Estimated single door leaf weight (assuming door width ~ 55% of width or 750mm max)
  const estDoorWidthM = Math.min(project.widthMm * 0.58, 900) / 1000;
  const estDoorHeightM = project.heightMm / 1000;
  const estDoorWeightKg = Math.round(
    estDoorWidthM * estDoorHeightM * project.glassThicknessMm * 2.5,
  );

  const usedFinishes = new Set<FinishCode>();

  for (const node of template.nodes) {
    const binding = project.bindings[node.id];

    if (!binding) {
      if (node.required) {
        issues.push({
          id: `missing-${node.id}`,
          severity: 'error',
          nodeCode: node.code,
          title: `Узел ${node.code} не укомплектован`,
          detail: `Обязательный узел «${node.name}» не имеет привязанной фурнитуры.`,
        });
      }
      continue;
    }

    const item = catalogById.get(binding.hardwareId);
    if (!item) continue;

    usedFinishes.add(binding.finish);

    if (!isGlassThicknessCompatible(item, project.glassThicknessMm)) {
      issues.push({
        id: `thickness-${node.id}`,
        severity: 'error',
        nodeCode: node.code,
        title: `Несовместимая толщина стекла в узле ${node.code}`,
        detail: `${item.sku} рассчитан на ${item.glassThicknessMin}–${item.glassThicknessMax} мм, а в проекте задано стекло ${project.glassThicknessMm} мм.`,
      });
    }

    if (
      item.category === 'hinges' &&
      item.maxLoadKg !== null &&
      binding.quantity <= 2 &&
      estDoorWeightKg > item.maxLoadKg
    ) {
      issues.push({
        id: `load-${node.id}`,
        severity: 'warning',
        nodeCode: node.code,
        title: `Превышение расчётной нагрузки на петли (${node.code})`,
        detail: `Ориентировочный вес створки ~${estDoorWeightKg} кг превышает нагрузку пары ${item.sku} (${item.maxLoadKg} кг). Добавьте 3-ю петлю или выберите усиленную серию HD.`,
      });
    }

    if (
      node.preferredAngleDeg &&
      item.angleDeg !== null &&
      item.angleDeg !== node.preferredAngleDeg &&
      item.category !== 'stabilizers'
    ) {
      issues.push({
        id: `angle-${node.id}`,
        severity: 'warning',
        nodeCode: node.code,
        title: `Угол фурнитуры отличается от угла узла ${node.code}`,
        detail: `Узел рассчитан на ${node.preferredAngleDeg}°, выбрана позиция ${item.sku} (${item.angleDeg}°). Проверьте геометрию примыкания в 3D.`,
      });
    }
  }

  for (const manual of project.manualItems) {
    const item = catalogById.get(manual.hardwareId);
    if (!item) continue;
    usedFinishes.add(manual.finish);
    if (!isGlassThicknessCompatible(item, project.glassThicknessMm)) {
      issues.push({
        id: `manual-thickness-${manual.id}`,
        severity: 'error',
        title: `Доп. позиция ${item.sku} не подходит под стекло ${project.glassThicknessMm} мм`,
        detail: `Допустимый диапазон ${item.sku}: ${item.glassThicknessMin}–${item.glassThicknessMax} мм.`,
      });
    }
  }

  if (usedFinishes.size > 1) {
    const finishNames = Array.from(usedFinishes)
      .map((f) => FINISH_SHORT_LABELS[f])
      .join(', ');
    issues.push({
      id: 'mixed-finishes',
      severity: 'warning',
      title: 'Разные покрытия фурнитуры в одном проекте',
      detail: `В спецификации смешаны покрытия: ${finishNames}. Убедитесь, что это соответствует дизайн-проекту.`,
    });
  }

  return issues;
}

/**
 * Compiles all bound blueprint nodes and manual additions into a clean,
 * deduplicated BOM specification and a glass-factory cutout machining sheet.
 */
export function compileSpecification(
  project: ProjectState,
  template: ConstructionTemplate,
  catalog: HardwareItem[],
): CompiledSpecification {
  const catalogById = new Map(catalog.map((item) => [item.id, item]));
  const rowMap = new Map<string, SpecRow>();

  const addEntry = (
    hardware: HardwareItem,
    finish: FinishCode,
    quantity: number,
    nodeCode: string | null,
    nodeName: string | null,
    note: string,
    source: 'node' | 'manual',
  ) => {
    if (quantity <= 0) return;
    const rowKey = `${hardware.id}__${finish}`;
    const existing = rowMap.get(rowKey);

    if (existing) {
      existing.quantity += quantity;
      if (nodeCode && !existing.nodeCodes.includes(nodeCode)) {
        existing.nodeCodes.push(nodeCode);
      }
      if (nodeName && !existing.nodeNames.includes(nodeName)) {
        existing.nodeNames.push(nodeName);
      }
      if (note.trim() && !existing.notes.includes(note.trim())) {
        existing.notes.push(note.trim());
      }
      if (existing.source !== source) {
        existing.source = 'mixed';
      }
      existing.lineTotalRub = existing.quantity * hardware.priceRub;
    } else {
      rowMap.set(rowKey, {
        rowKey,
        hardware,
        finish,
        quantity,
        nodeCodes: nodeCode ? [nodeCode] : [],
        nodeNames: nodeName ? [nodeName] : [],
        notes: note.trim() ? [note.trim()] : [],
        lineTotalRub: quantity * hardware.priceRub,
        source,
      });
    }
  };

  for (const node of template.nodes) {
    const binding = project.bindings[node.id];
    if (!binding) continue;
    const item = catalogById.get(binding.hardwareId);
    if (!item) continue;
    addEntry(
      item,
      binding.finish,
      binding.quantity,
      node.code,
      node.name,
      binding.note,
      'node',
    );
  }

  for (const manual of project.manualItems) {
    const item = catalogById.get(manual.hardwareId);
    if (!item) continue;
    addEntry(
      item,
      manual.finish,
      manual.quantity,
      null,
      'Доп. позиция из каталога',
      manual.note,
      'manual',
    );
  }

  const rows = Array.from(rowMap.values());

  const machining: GlassMachiningItem[] = rows
    .filter((row) => row.hardware.cutoutType !== 'no-cutout')
    .map((row) => {
      const spec = row.hardware.cutoutSpec;
      const dimParts: string[] = [];
      if (spec.notchHeightMm && spec.notchWidthMm) {
        dimParts.push(`${spec.notchHeightMm}×${spec.notchWidthMm} мм`);
      }
      if (spec.cornerRadiusMm) {
        dimParts.push(`R${spec.cornerRadiusMm}`);
      }
      if (spec.holeDiameterMm) {
        dimParts.push(`Ø${spec.holeDiameterMm} мм`);
      }
      if (spec.holeSpacingMm) {
        dimParts.push(`межос. ${spec.holeSpacingMm} мм`);
      }
      if (spec.edgeOffsetMm) {
        dimParts.push(`отступ ${spec.edgeOffsetMm} мм`);
      }

      return {
        cutoutCode: spec.code,
        cutoutLabel: spec.label,
        sku: row.hardware.sku,
        hardwareName: row.hardware.shortName,
        nodeCodes: row.nodeCodes,
        count: row.quantity,
        clearanceMm: row.hardware.clearanceMm,
        dimensionsSummary: dimParts.join(' · ') || 'По чертежу',
        note: spec.note,
      };
    });

  const totalUnits = rows.reduce((sum, r) => sum + r.quantity, 0);
  const totalCostRub = rows.reduce((sum, r) => sum + r.lineTotalRub, 0);
  const issues = validateProjectConfiguration(project, template, catalog);

  return {
    rows,
    machining,
    totalPositions: rows.length,
    totalUnits,
    totalCostRub,
    issues,
  };
}

export function formatCurrencyRub(amount: number): string {
  return `${new Intl.NumberFormat('ru-RU').format(Math.round(amount))} ₽`;
}
