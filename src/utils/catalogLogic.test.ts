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

test('SKU search prioritizes exact and prefix matches (hyphen tolerant)', () => {
  const results = filterHardwareCatalog(HARDWARE_CATALOG, {
    ...DEFAULT_CATALOG_FILTERS,
    query: 'SH90W',
  });
  assert.ok(results.length >= 2);
  assert.equal(results[0].sku, 'SH-90W');
});

test('Glass thickness and angle filters narrow catalog accurately', () => {
  const results = filterHardwareCatalog(HARDWARE_CATALOG, {
    ...DEFAULT_CATALOG_FILTERS,
    glassThickness: 12,
    angleDeg: 90,
    category: 'hinges',
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].sku, 'SH-90W-HD');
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
  assert.equal(hingeBinding.hardwareId, 'hw-sh-135g');
});

test('Validation flags incompatible glass thickness and mixed finishes', () => {
  const demo = structuredClone(INITIAL_DEMO_PROJECTS[0]);
  demo.glassThicknessMm = 12; // SH-180G only supports 8-10mm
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
  // Hinges, clamps, handle require cutouts; stabilizer/seals/threshold do not
  assert.ok(spec.machining.length >= 4);
  assert.ok(
    spec.machining.some((m) => m.sku === 'SH-180G' && m.clearanceMm === 5),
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
