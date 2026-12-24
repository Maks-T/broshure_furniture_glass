import {
  CadDocument,
  CadPath,
  circle,
  dimLinear,
  exportDxf,
  leader,
  line,
  polygon,
  rect,
  renderSvg,
} from 'cad-blueprint';
import type {
  ConstructionTemplate,
  HardwareItem,
  ProjectState,
} from '../types/hardware';
import { triggerBlobDownload } from './pdfMakeClient';

/**
 * Builds a GOST-compliant parametric 2D CAD document for a hardware item's
 * glass machining cutout / drilling pattern using the user's `cad-blueprint` library.
 */
export function buildHardwareCutoutCadDocument(item: HardwareItem): CadDocument {
  const doc = new CadDocument({
    gost: true,
    settings: {
      units: 'mm',
      scale: '1:5',
      padding: 15,
    },
  });

  doc.layers.create('Стекло', { color: '#0f172a', lineWeight: 0.5 });
  doc.layers.create('Вырез', { color: '#1d4ed8', lineWeight: 0.35 });
  doc.layers.create('Оси', {
    color: '#64748b',
    lineWeight: 0.18,
    lineType: 'dashdot',
  });
  doc.layers.create('Размеры', { color: '#047857', lineWeight: 0.18 });

  const spec = item.cutoutSpec;
  type SheetEntity = NonNullable<Parameters<CadDocument['addSheet']>[1]>[number];
  const entities: SheetEntity[] = [];

  if (
    item.cutoutType === 'hinge-mouse-ear' ||
    item.cutoutType === 'hinge-rect' ||
    item.cutoutType === 'clamp-notch'
  ) {
    const w = 180;
    const h = 180;
    const nw = spec.notchWidthMm ?? (item.cutoutType === 'clamp-notch' ? 26 : 37);
    const nh = spec.notchHeightMm ?? (item.cutoutType === 'clamp-notch' ? 38 : 62);
    const yBottom = (h - nh) / 2;

    const glassContour = CadPath.start(0, 0)
      .right(w)
      .up(h)
      .left(w)
      .down(yBottom)
      .right(nw)
      .down(nh)
      .left(nw)
      .close()
      .build();

    entities.push(
      polygon(glassContour, { layer: 'Стекло' }),
      line([-15, h / 2], [w + 15, h / 2], { layer: 'Оси' }),
      dimLinear([0, yBottom], [nw, yBottom], {
        at: [0, -18],
        layer: 'Размеры',
      }),
      dimLinear([nw, yBottom], [nw, yBottom + nh], {
        at: [nw + 28, yBottom],
        layer: 'Размеры',
      }),
      leader(
        [
          [nw, yBottom + nh],
          [nw + 38, yBottom + nh + 24],
        ],
        `${item.sku} · Вырез ${nh}×${nw} R${spec.cornerRadiusMm ?? 6} (зазор ${item.clearanceMm} мм)`,
        { layer: 'Размеры' },
      ),
    );
  } else if (
    item.cutoutType === 'handle-single-hole' ||
    item.cutoutType === 'clamp-hole'
  ) {
    const w = 160;
    const h = 160;
    const d = spec.holeDiameterMm ?? 12;
    const edge = spec.edgeOffsetMm ?? 60;
    const cx = Math.min(edge, w - 30);
    const cy = h / 2;

    entities.push(
      rect(0, 0, w, h, { layer: 'Стекло' }),
      circle([cx, cy], d / 2, { layer: 'Вырез' }),
      line([cx - d, cy], [cx + d, cy], { layer: 'Оси' }),
      line([cx, cy - d], [cx, cy + d], { layer: 'Оси' }),
      dimLinear([0, 0], [cx, 0], { at: [0, -18], layer: 'Размеры' }),
      leader(
        [
          [cx + d / 2, cy + d / 2],
          [cx + 35, cy + 38],
        ],
        `${item.sku} · Отв. Ø${d} мм (отступ ${edge} мм)`,
        { layer: 'Размеры' },
      ),
    );
  } else if (
    item.cutoutType === 'handle-two-holes' ||
    item.cutoutType === 'roller-two-holes'
  ) {
    const d = spec.holeDiameterMm ?? (item.cutoutType === 'roller-two-holes' ? 20 : 12);
    const spacing = spec.holeSpacingMm ?? 300;
    const edge = spec.edgeOffsetMm ?? 60;

    if (item.cutoutType === 'roller-two-holes') {
      const w = spacing + 220;
      const h = 240;
      const yHole = h - edge;
      entities.push(
        rect(0, 0, w, h, { layer: 'Стекло' }),
        circle([110, yHole], d / 2, { layer: 'Вырез' }),
        circle([110 + spacing, yHole], d / 2, { layer: 'Вырез' }),
        dimLinear([110, yHole], [110 + spacing, yHole], {
          at: [110, yHole - 55],
          layer: 'Размеры',
        }),
        dimLinear([110 + spacing, yHole], [110 + spacing, h], {
          at: [w + 28, yHole],
          layer: 'Размеры',
        }),
        leader(
          [
            [110, yHole],
            [170, yHole - 40],
          ],
          `${item.sku} · 2×Ø${d} мм, от верха ${edge} мм`,
          { layer: 'Размеры' },
        ),
      );
    } else {
      const w = 220;
      const h = spacing + 160;
      const cx = Math.min(edge, 90);
      const y1 = 80;
      const y2 = 80 + spacing;
      entities.push(
        rect(0, 0, w, h, { layer: 'Стекло' }),
        circle([cx, y1], d / 2, { layer: 'Вырез' }),
        circle([cx, y2], d / 2, { layer: 'Вырез' }),
        dimLinear([cx, y1], [cx, y2], { at: [cx + 45, y1], layer: 'Размеры' }),
        dimLinear([0, 0], [cx, 0], { at: [0, -24], layer: 'Размеры' }),
        leader(
          [
            [cx, y2],
            [cx + 48, y2 + 28],
          ],
          `${item.sku} · 2×Ø${d} мм (межос. ${spacing} мм)`,
          { layer: 'Размеры' },
        ),
      );
    }
  } else {
    const w = 240;
    const h = 160;
    entities.push(
      rect(0, 0, w, h, { layer: 'Стекло' }),
      dimLinear([0, 0], [w, 0], { at: [0, -22], layer: 'Размеры' }),
      leader(
        [
          [w / 2, h],
          [w / 2 + 25, h + 28],
        ],
        `${item.sku} · Без выреза (зазор ${item.clearanceMm} мм, стекло ${item.glassThicknessMin}–${item.glassThicknessMax} мм)`,
        { layer: 'Размеры' },
      ),
    );
  }

  doc.addSheet(`Вырез_${item.sku}`, entities);
  return doc;
}

/**
 * Builds a GOST-compliant 2D elevation blueprint of the configured shower cabin / partition
 * with exact project dimensions (widthMm × heightMm) and bound node callouts.
 */
export function buildConstructionBlueprintCadDocument(
  template: ConstructionTemplate,
  project: ProjectState,
  catalogById: Map<string, HardwareItem>,
): CadDocument {
  const doc = new CadDocument({
    gost: true,
    settings: {
      units: 'mm',
      scale: '1:20',
      padding: 20,
    },
  });

  doc.layers.create('Стены', { color: '#475569', lineWeight: 0.5, hatch: 'steel-45' });
  doc.layers.create('Стекло', { color: '#0f172a', lineWeight: 0.5 });
  doc.layers.create('Дверь', { color: '#1d4ed8', lineWeight: 0.35 });
  doc.layers.create('Узлы', { color: '#047857', lineWeight: 0.18 });
  doc.layers.create('Размеры', { color: '#1d4ed8', lineWeight: 0.18 });

  const W = Math.max(600, project.widthMm);
  const H = Math.max(1500, project.heightMm);
  const wallT = 100;

  type SheetEntity = NonNullable<Parameters<CadDocument['addSheet']>[1]>[number];
  const entities: SheetEntity[] = [
    // Left wall + Floor line
    rect(-wallT, 0, wallT, H + 120, { layer: 'Стены' }),
    line([-wallT - 60, 0], [W + wallT + 60, 0], { layer: 'Стены' }),
  ];

  if (template.id !== 'walk-in') {
    entities.push(rect(W, 0, wallT, H + 120, { layer: 'Стены' }));
  }

  // Glass panels layout by template
  if (template.id === 'walk-in') {
    entities.push(rect(5, 5, W - 5, H - 5, { layer: 'Стекло' }));
  } else if (template.id === 'pentagon-135') {
    const sideW = Math.round(W * 0.28);
    const doorW = W - sideW * 2 - 20;
    entities.push(
      rect(5, 5, sideW, H - 5, { layer: 'Стекло' }),
      rect(sideW + 10, 10, doorW, H - 15, { layer: 'Дверь' }),
      rect(sideW + doorW + 15, 5, sideW, H - 5, { layer: 'Стекло' }),
    );
  } else {
    const fixedW = Math.round(W * 0.42);
    const doorW = W - fixedW - 15;
    entities.push(
      rect(5, 5, fixedW, H - 5, { layer: 'Стекло' }),
      rect(fixedW + 10, 10, doorW, H - 15, { layer: 'Дверь' }),
    );
  }

  // Overall dimensions
  entities.push(
    dimLinear([0, 0], [W, 0], { at: [0, -180], layer: 'Размеры' }),
    dimLinear([0, 0], [0, H], { at: [-wallT - 140, 0], layer: 'Размеры' }),
  );

  // Node leaders mapped proportionally into project W × H coordinates
  template.nodes.forEach((node) => {
    const binding = project.bindings[node.id];
    const hw = binding ? catalogById.get(binding.hardwareId) : undefined;
    const nx = Math.round(((node.x - 110) / 420) * W);
    const ny = Math.round(((350 - node.y) / 276) * H);
    const lx = nx < W / 2 ? nx - 140 : nx + 140;
    const ly = Math.min(H + 140, ny + 90);
    const label = hw
      ? `${node.code}: ${hw.sku} (${binding.quantity} ${hw.unit})`
      : `${node.code}: ${node.name}`;
    entities.push(
      circle([nx, ny], 18, { layer: 'Узлы' }),
      leader(
        [
          [nx, ny],
          [lx, ly],
        ],
        label,
        { layer: 'Узлы' },
      ),
    );
  });

  doc.addSheet(template.shortName, entities);
  return doc;
}

export function exportHardwareCutoutSvg(item: HardwareItem): string {
  return renderSvg(buildHardwareCutoutCadDocument(item));
}

export function exportHardwareCutoutDxfString(item: HardwareItem): string {
  return exportDxf(buildHardwareCutoutCadDocument(item));
}

export function exportProjectBlueprintDxfString(
  template: ConstructionTemplate,
  project: ProjectState,
  catalogById: Map<string, HardwareItem>,
): string {
  return exportDxf(
    buildConstructionBlueprintCadDocument(template, project, catalogById),
  );
}

export function downloadHardwareCutoutDxf(item: HardwareItem): void {
  const dxf = exportHardwareCutoutDxfString(item);
  const blob = new Blob([dxf], { type: 'application/dxf;charset=utf-8' });
  const safeSku = item.sku.replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerBlobDownload(blob, `Cutout_${safeSku}.dxf`);
}

export function downloadProjectBlueprintDxf(
  template: ConstructionTemplate,
  project: ProjectState,
  catalogById: Map<string, HardwareItem>,
): void {
  const dxf = exportProjectBlueprintDxfString(template, project, catalogById);
  const blob = new Blob([dxf], { type: 'application/dxf;charset=utf-8' });
  const safeName = (project.name || template.id)
    .replace(/[^a-zA-Zа-яА-ЯёЁ0-9_-]/g, '_')
    .slice(0, 42);
  triggerBlobDownload(blob, `Blueprint_${safeName}.dxf`);
}
