export type HardwareCategory =
  | 'hinges'
  | 'clamps'
  | 'stabilizers'
  | 'handles'
  | 'sliding'
  | 'seals'
  | 'profiles';

export type MountType =
  | 'wall-glass'
  | 'glass-glass'
  | 'floor-glass'
  | 'ceiling-glass'
  | 'door-panel'
  | 'edge-profile';

export type FinishCode =
  | 'chrome'
  | 'matte-black'
  | 'brushed-gold'
  | 'satin-nickel'
  | 'bronze';

export type CutoutType =
  | 'hinge-mouse-ear'
  | 'hinge-rect'
  | 'clamp-notch'
  | 'clamp-hole'
  | 'handle-two-holes'
  | 'handle-single-hole'
  | 'roller-two-holes'
  | 'no-cutout';

export type HardwareUnit = 'шт' | 'компл' | 'м.п.' | 'пара';

export interface HardwareDimensions {
  widthMm: number;
  heightMm: number;
  depthMm: number;
  centerToCenterMm?: number;
  lengthMm?: number;
  diameterMm?: number;
}

export interface GlassCutoutSpec {
  code: string;
  label: string;
  notchWidthMm?: number;
  notchHeightMm?: number;
  holeDiameterMm?: number;
  edgeOffsetMm?: number;
  holeSpacingMm?: number;
  cornerRadiusMm?: number;
  note: string;
}

export interface HardwareItem {
  id: string;
  sku: string;
  name: string;
  shortName: string;
  series: string;
  category: HardwareCategory;
  mountType: MountType;
  angleDeg: 90 | 135 | 180 | null;
  glassThicknessMin: number;
  glassThicknessMax: number;
  maxLoadKg: number | null;
  maxDoorWidthMm: number | null;
  clearanceMm: number;
  dimensions: HardwareDimensions;
  material: string;
  finishes: FinishCode[];
  cutoutType: CutoutType;
  cutoutSpec: GlassCutoutSpec;
  unit: HardwareUnit;
  priceRub: number;
  imageUrl: string;
  description: string;
  mountingNotes: string;
  pdfPage?: number;
  printedPage?: number;
  catalogSection?: string;
  isCustom?: boolean;
}

export interface CatalogFilters {
  query: string;
  category: HardwareCategory | 'all';
  glassThickness: number | 'all';
  angleDeg: 90 | 135 | 180 | 'all';
  mountType: MountType | 'all';
  minLoadKg: number | 'all';
  maxLengthMm: number | 'all';
  sortBy: 'featured' | 'sku' | 'load-desc' | 'size-asc' | 'price-asc';
}

export type ConstructionTemplateId =
  | 'niche-swing'
  | 'corner-90'
  | 'pentagon-135'
  | 'sliding-niche'
  | 'walk-in';

export interface BlueprintNode {
  id: string;
  code: string;
  name: string;
  roleDescription: string;
  x: number;
  y: number;
  calloutX: number;
  calloutY: number;
  allowedCategories: HardwareCategory[];
  preferredMountType?: MountType;
  preferredAngleDeg?: 90 | 135 | 180;
  defaultQty: number;
  required: boolean;
  recommendedSku: string;
  mountingHeightHint: string;
}

export interface ConstructionTemplate {
  id: ConstructionTemplateId;
  name: string;
  shortName: string;
  summary: string;
  glassPanelsCount: number;
  doorType: 'Распашная' | 'Раздвижная' | 'Без двери (Walk-In)';
  defaultWidthMm: number;
  defaultHeightMm: number;
  defaultDepthMm: number;
  nodes: BlueprintNode[];
}

export interface NodeBinding {
  nodeId: string;
  hardwareId: string;
  quantity: number;
  finish: FinishCode;
  note: string;
}

export interface ManualSpecItem {
  id: string;
  hardwareId: string;
  quantity: number;
  finish: FinishCode;
  note: string;
}

export interface ProjectState {
  id: string;
  name: string;
  objectAddress: string;
  engineer: string;
  dateIso: string;
  templateId: ConstructionTemplateId;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  glassThicknessMm: 6 | 8 | 10 | 12;
  defaultFinish: FinishCode;
  bindings: Record<string, NodeBinding>;
  manualItems: ManualSpecItem[];
  updatedAt: number;
}

export interface SpecRow {
  rowKey: string;
  hardware: HardwareItem;
  finish: FinishCode;
  quantity: number;
  nodeCodes: string[];
  nodeNames: string[];
  notes: string[];
  lineTotalRub: number;
  source: 'node' | 'manual' | 'mixed';
}

export interface GlassMachiningItem {
  cutoutCode: string;
  cutoutLabel: string;
  sku: string;
  hardwareName: string;
  nodeCodes: string[];
  count: number;
  clearanceMm: number;
  dimensionsSummary: string;
  note: string;
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  nodeCode?: string;
  title: string;
  detail: string;
}

export interface CompiledSpecification {
  rows: SpecRow[];
  machining: GlassMachiningItem[];
  totalPositions: number;
  totalUnits: number;
  totalCostRub: number;
  issues: ValidationIssue[];
}
