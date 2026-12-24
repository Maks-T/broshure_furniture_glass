import test from 'node:test';
import assert from 'node:assert/strict';
import { HARDWARE_CATALOG } from '../data/hardwareCatalog';
import {
  CONSTRUCTION_TEMPLATES,
  INITIAL_DEMO_PROJECTS,
  getTemplateById,
} from '../data/constructionTemplates';
import {
  DEFAULT_CATALOG_FILTERS,
  autoBindConstructionNodes,
  compileSpecification,
  filterHardwareCatalog,
  validateProjectConfiguration,
} from './catalogLogic';
import {
  exportHardwareCutoutDxfString,
  exportHardwareCutoutSvg,
  exportProjectBlueprintDxfString,
} from './cadBlueprintGenerator';

test('Full 184-page Arabella catalog has 800 unique SKUs with valid pdfPage 1..184', () => {
  assert.equal(HARDWARE_CATALOG.length, 800);
  const ids = new Set(HARDWARE_CATALOG.map((item) => item.id));
  assert.equal(ids.size, HARDWARE_CATALOG.length);

  for (const item of HARDWARE_CATALOG) {
    assert.ok(
      typeof item.pdfPage === 'number' &&
        item.pdfPage >= 1 &&
        item.pdfPage <= 184,
      `Invalid pdfPage ${item.pdfPage} for ${item.sku}`,
    );
  }

  // Spot check flagship & page 184 SKUs
  const a301 = HARDWARE_CATALOG.find((i) => i.sku === 'A-301');
  assert.ok(a301, 'A-301 must exist');
  assert.equal(a301.pdfPage, 91);

  const lastPageItem = HARDWARE_CATALOG.find((i) => i.sku === 'PZ 20.106.0500');
  assert.ok(lastPageItem, 'PZ 20.106.0500 (page 184) must exist');
  assert.equal(lastPageItem.pdfPage, 184);
});

test('SKU search prioritizes exact and prefix matches (hyphen tolerant) and supports page lookup', () => {
  const results = filterHardwareCatalog(HARDWARE_CATALOG, {
    ...DEFAULT_CATALOG_FILTERS,
    query: 'A301',
  });
  assert.ok(results.length >= 1);
  assert.equal(results[0].sku, 'A-301');

  const pageResults = filterHardwareCatalog(HARDWARE_CATALOG, {
    ...DEFAULT_CATALOG_FILTERS,
    query: 'стр 184',
  });
  assert.ok(pageResults.length >= 1);
  assert.ok(pageResults.every((item) => item.pdfPage === 184));
});

test('Glass thickness and angle filters narrow Arabella catalog accurately', () => {
  const results = filterHardwareCatalog(HARDWARE_CATALOG, {
    ...DEFAULT_CATALOG_FILTERS,
    glassThickness: 10,
    angleDeg: 135,
    category: 'hinges',
  });
  assert.ok(results.length >= 1);
  assert.ok(results.some((i) => i.sku === 'A-302'));
  assert.ok(
    results.every(
      (i) =>
        i.angleDeg === 135 &&
        i.glassThicknessMin <= 10 &&
        i.glassThicknessMax >= 10,
    ),
  );
});

test('Auto-bind populates all required nodes for 135-degree pentagon template', () => {
  const template = getTemplateById('pentagon-135');
  const bindings = autoBindConstructionNodes(
    HARDWARE_CATALOG,
    template,
    8,
    'chrome',
  );
  for (const node of template.nodes) {
    assert.ok(bindings[node.id], `Node ${node.code} should be bound`);
  }
  const hingeBinding = bindings['p-hinges'];
  const boundItem = HARDWARE_CATALOG.find((i) => i.id === hingeBinding.hardwareId);
  assert.equal(boundItem?.sku, 'A-302');
});

test('Validation flags incompatible glass thickness and mixed finishes', () => {
  const demo = structuredClone(INITIAL_DEMO_PROJECTS[0]);
  demo.glassThicknessMm = 12; // A-303 supports 8-10mm
  demo.bindings['n-handle'].finish = 'chrome'; // mismatch with matte-black

  const template = getTemplateById(demo.templateId);
  const issues = validateProjectConfiguration(demo, template, HARDWARE_CATALOG);

  assert.ok(
    issues.some((i) => i.severity === 'error' && i.nodeCode === 'У1'),
    'Should flag glass thickness error on У1',
  );
  assert.ok(
    issues.some((i) => i.id === 'mixed-finishes'),
    'Should warn about mixed finishes',
  );
});

test('Compile specification deduplicates SKUs and generates glass machining checklist', () => {
  const demo = structuredClone(INITIAL_DEMO_PROJECTS[0]);
  const template = getTemplateById(demo.templateId);
  const spec = compileSpecification(demo, template, HARDWARE_CATALOG);

  assert.equal(spec.totalPositions, 8);
  assert.ok(spec.totalCostRub > 0);
  assert.ok(spec.machining.length >= 4);
  assert.ok(
    spec.machining.some((m) => m.sku === 'A-303' && m.clearanceMm > 0),
  );
});

test('All construction templates have valid recommended SKUs present in catalog', () => {
  const skus = new Set(HARDWARE_CATALOG.map((item) => item.sku));
  for (const tpl of CONSTRUCTION_TEMPLATES) {
    for (const node of tpl.nodes) {
      assert.ok(
        skus.has(node.recommendedSku),
        `Missing recommended SKU ${node.recommendedSku} in template ${tpl.id}`,
      );
    }
  }
});

test('cad-blueprint exports valid GOST SVG and AutoCAD DXF for cutouts and full construction blueprints', () => {
  const a303 = HARDWARE_CATALOG.find((i) => i.sku === 'A-303')!;
  const svg = exportHardwareCutoutSvg(a303);
  assert.ok(svg.includes('<svg'));

  const cutoutDxf = exportHardwareCutoutDxfString(a303);
  assert.ok(cutoutDxf.includes('SECTION'));
  assert.ok(cutoutDxf.includes('ENTITIES'));
  assert.ok(cutoutDxf.includes('A-303'));

  const demo = INITIAL_DEMO_PROJECTS[0];
  const template = getTemplateById(demo.templateId);
  const catalogById = new Map(HARDWARE_CATALOG.map((i) => [i.id, i]));
  const blueprintDxf = exportProjectBlueprintDxfString(
    template,
    demo,
    catalogById,
  );
  assert.ok(blueprintDxf.includes('SECTION'));
  assert.ok(blueprintDxf.includes('ENTITIES'));
  assert.ok(blueprintDxf.includes('A-303'));
});
