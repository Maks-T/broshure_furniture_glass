import type {
  ConstructionTemplate,
  HardwareItem,
  NodeBinding,
  ValidationIssue,
} from '../types/hardware';

interface BlueprintSvgProps {
  template: ConstructionTemplate;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  glassThicknessMm: number;
  bindings: Record<string, NodeBinding>;
  catalogById: Map<string, HardwareItem>;
  issues: ValidationIssue[];
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
}

/**
 * Interactive Architectural CAD Blueprint for shower enclosures & glass partitions.
 * Uses crisp vector elevation drawings with accessible HTML button markers for each node (У1..У7).
 */
export function BlueprintSvg({
  template,
  widthMm,
  heightMm,
  depthMm,
  glassThicknessMm,
  bindings,
  catalogById,
  issues,
  selectedNodeId,
  onSelectNode,
}: BlueprintSvgProps) {
  const issueByNodeCode = new Map<string, ValidationIssue>();
  issues.forEach((issue) => {
    if (issue.nodeCode && !issueByNodeCode.has(issue.nodeCode)) {
      issueByNodeCode.set(issue.nodeCode, issue);
    }
  });

  return (
    <div className="relative w-full bg-white border border-slate-200 rounded-xl overflow-hidden cad-grid-bg">
      <div className="relative w-full aspect-[640/420]">
        <svg
          viewBox="0 0 640 420"
          className="w-full h-full block select-none"
          role="img"
          aria-label={`Чертёж конструкции: ${template.name}`}
        >
          <defs>
            <pattern
              id="wall-hatch"
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="0" x2="0" y2="8" stroke="#94A3B8" strokeWidth="1" />
            </pattern>
            <linearGradient id="glass-fill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EFF6FF" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#DBEAFE" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0.88" />
            </linearGradient>
          </defs>

          {/* Floor line & tray */}
          <line x1="56" y1="352" x2="584" y2="352" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="86" y="352" width="468" height="10" fill="#E2E8F0" stroke="#64748B" strokeWidth="1" />

          {/* Left wall */}
          <rect
            x="86"
            y="62"
            width="24"
            height="290"
            fill="url(#wall-hatch)"
            stroke="#475569"
            strokeWidth="1.2"
          />

          {/* Right wall (hidden for walk-in free end) */}
          {template.id !== 'walk-in' && (
            <rect
              x="530"
              y="62"
              width="24"
              height="290"
              fill="url(#wall-hatch)"
              stroke="#475569"
              strokeWidth="1.2"
            />
          )}

          {/* --- TEMPLATE 1: NICHE SWING --- */}
          {template.id === 'niche-swing' && (
            <g>
              {/* Fixed panel left */}
              <rect
                x="114"
                y="76"
                width="154"
                height="274"
                fill="url(#glass-fill)"
                stroke="#0F172A"
                strokeWidth="1.8"
              />
              <text x="191" y="210" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600">
                Глухой экран
              </text>
              <text x="191" y="226" textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                ~{Math.round(widthMm * 0.42)} мм
              </text>

              {/* Swing door right */}
              <rect
                x="273"
                y="78"
                width="248"
                height="266"
                fill="url(#glass-fill)"
                stroke="#1D4ED8"
                strokeWidth="1.8"
              />
              {/* Swing opening dashed triangle */}
              <polyline
                points="273,78 521,212 273,344"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="1"
                strokeDasharray="5 4"
                strokeOpacity="0.65"
              />
              <text x="398" y="210" textAnchor="middle" fill="#1D4ED8" fontSize="11" fontWeight="600">
                Распашная дверь
              </text>
              <text x="398" y="226" textAnchor="middle" fill="#475569" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                ~{Math.round(widthMm * 0.58)} мм
              </text>

              {/* Stabilizer bar */}
              <line x1="110" y1="76" x2="245" y2="76" stroke="#334155" strokeWidth="3.5" />
            </g>
          )}

          {/* --- TEMPLATE 2: CORNER 90 --- */}
          {template.id === 'corner-90' && (
            <g>
              {/* Door on left wall */}
              <rect
                x="116"
                y="78"
                width="244"
                height="266"
                fill="url(#glass-fill)"
                stroke="#1D4ED8"
                strokeWidth="1.8"
              />
              <polyline
                points="116,78 360,212 116,344"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="1"
                strokeDasharray="5 4"
                strokeOpacity="0.65"
              />
              <text x="238" y="206" textAnchor="middle" fill="#1D4ED8" fontSize="11" fontWeight="600">
                Дверь 90° (фасад)
              </text>
              <text x="238" y="222" textAnchor="middle" fill="#475569" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Ш = {widthMm} мм
              </text>

              {/* 90-deg corner post / magnetic seam */}
              <line x1="365" y1="74" x2="365" y2="352" stroke="#1D4ED8" strokeWidth="2.5" strokeDasharray="3 2" />

              {/* Side fixed screen in perspective */}
              <polygon
                points="369,76 528,96 528,342 369,350"
                fill="url(#glass-fill)"
                stroke="#0F172A"
                strokeWidth="1.8"
              />
              <text x="448" y="216" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600">
                Боковой экран 90°
              </text>
              <text x="448" y="232" textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Г = {depthMm} мм
              </text>
              {/* Top stabilizer bar */}
              <line x1="369" y1="78" x2="530" y2="86" stroke="#334155" strokeWidth="3.5" />
            </g>
          )}

          {/* --- TEMPLATE 3: PENTAGON 135 --- */}
          {template.id === 'pentagon-135' && (
            <g>
              {/* Left side angled panel */}
              <polygon
                points="112,86 226,76 226,350 112,340"
                fill="url(#glass-fill)"
                stroke="#0F172A"
                strokeWidth="1.8"
              />
              <text x="169" y="218" textAnchor="middle" fill="#475569" fontSize="10" fontWeight="600">
                Глухарь Л
              </text>

              {/* Center swing door 135° */}
              <rect
                x="232"
                y="78"
                width="176"
                height="266"
                fill="url(#glass-fill)"
                stroke="#1D4ED8"
                strokeWidth="1.8"
              />
              <polyline
                points="232,78 408,212 232,344"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="1"
                strokeDasharray="5 4"
                strokeOpacity="0.65"
              />
              <text x="320" y="206" textAnchor="middle" fill="#1D4ED8" fontSize="11" fontWeight="600">
                Дверь 135°
              </text>
              <text x="320" y="222" textAnchor="middle" fill="#475569" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                ~680 мм
              </text>

              {/* Right side angled panel */}
              <polygon
                points="414,76 528,86 528,340 414,350"
                fill="url(#glass-fill)"
                stroke="#0F172A"
                strokeWidth="1.8"
              />
              <text x="471" y="218" textAnchor="middle" fill="#475569" fontSize="10" fontWeight="600">
                Глухарь П
              </text>
              <line x1="112" y1="86" x2="226" y2="76" stroke="#334155" strokeWidth="3" />
              <line x1="414" y1="76" x2="528" y2="86" stroke="#334155" strokeWidth="3" />
            </g>
          )}

          {/* --- TEMPLATE 4: SLIDING NICHE --- */}
          {template.id === 'sliding-niche' && (
            <g>
              {/* Fixed left screen */}
              <rect
                x="112"
                y="76"
                width="216"
                height="274"
                fill="url(#glass-fill)"
                stroke="#0F172A"
                strokeWidth="1.8"
              />
              <text x="210" y="216" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600">
                Глухое стекло
              </text>

              {/* Sliding right door overlapping */}
              <rect
                x="304"
                y="84"
                width="222"
                height="260"
                fill="url(#glass-fill)"
                fillOpacity="0.88"
                stroke="#1D4ED8"
                strokeWidth="1.8"
              />
              {/* Slide direction arrow */}
              <line x1="455" y1="248" x2="365" y2="248" stroke="#1D4ED8" strokeWidth="1.5" />
              <polyline points="375,242 365,248 375,254" fill="none" stroke="#1D4ED8" strokeWidth="1.5" />
              <text x="416" y="216" textAnchor="middle" fill="#1D4ED8" fontSize="11" fontWeight="600">
                Откатная дверь
              </text>
              <text x="416" y="232" textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="JetBrains Mono, monospace">
                Перехлёст 40 мм
              </text>

              {/* Top track bar Ø25 */}
              <rect x="110" y="90" width="420" height="8" rx="4" fill="#334155" />
              <circle cx="352" cy="94" r="9" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
              <circle cx="486" cy="94" r="9" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
            </g>
          )}

          {/* --- TEMPLATE 5: WALK-IN --- */}
          {template.id === 'walk-in' && (
            <g>
              <rect
                x="114"
                y="76"
                width="330"
                height="274"
                fill="url(#glass-fill)"
                stroke="#0F172A"
                strokeWidth="2"
              />
              {/* Wall U-profile */}
              <rect x="110" y="76" width="8" height="274" fill="#334155" />
              {/* Top stabilizer bar */}
              <line x1="110" y1="78" x2="444" y2="78" stroke="#334155" strokeWidth="3.5" />
              <text x="278" y="206" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="600">
                Перегородка Walk-In
              </text>
              <text x="278" y="224" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {widthMm} × {heightMm} × {glassThicknessMm} мм
              </text>
              {/* Open entry zone indicator */}
              <text x="524" y="216" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="500">
                Свободный вход
              </text>
              <line x1="450" y1="226" x2="572" y2="226" stroke="#94A3B8" strokeWidth="1" strokeDasharray="4 4" />
            </g>
          )}

          {/* Dimension labels: Height on left, Width on bottom */}
          <text
            x="32"
            y="214"
            textAnchor="middle"
            fill="#475569"
            fontSize="10"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
            transform="rotate(-90, 32, 214)"
          >
            H = {heightMm} мм
          </text>
          <text
            x="320"
            y="404"
            textAnchor="middle"
            fill="#475569"
            fontSize="10"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            Проём W = {widthMm} мм · Стекло {glassThicknessMm} мм
          </text>

          {/* Leader lines from exact attachment point to clickable node marker */}
          {template.nodes.map((node) => {
            const isSelected = node.id === selectedNodeId;
            const isBound = Boolean(bindings[node.id]);
            const hasError = issueByNodeCode.get(node.code)?.severity === 'error';
            const strokeColor = hasError
              ? '#DC2626'
              : isSelected
                ? '#1D4ED8'
                : isBound
                  ? '#0F172A'
                  : '#D97706';

            return (
              <g key={`leader-${node.id}`}>
                <line
                  x1={node.x}
                  y1={node.y}
                  x2={node.calloutX}
                  y2={node.calloutY}
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 1.8 : 1.1}
                  strokeDasharray={isBound ? undefined : '3 2'}
                />
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isSelected ? 5 : 3.5}
                  fill={strokeColor}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}
        </svg>

        {/* Accessible HTML interactive node marker buttons positioned over the blueprint */}
        {template.nodes.map((node) => {
          const binding = bindings[node.id];
          const boundItem = binding ? catalogById.get(binding.hardwareId) : undefined;
          const isSelected = node.id === selectedNodeId;
          const issue = issueByNodeCode.get(node.code);
          const leftPct = (node.calloutX / 640) * 100;
          const topPct = (node.calloutY / 420) * 100;

          let toneClass =
            'bg-white text-slate-900 border-slate-400 hover:border-[#1D4ED8]';
          if (issue?.severity === 'error') {
            toneClass = 'bg-red-600 text-white border-red-700';
          } else if (isSelected) {
            toneClass =
              'bg-[#1D4ED8] text-white border-[#1E40AF] ring-4 ring-[#1D4ED8]/20';
          } else if (boundItem) {
            toneClass =
              'bg-slate-900 text-white border-slate-900 hover:bg-[#1D4ED8] hover:border-[#1D4ED8]';
          } else if (node.required) {
            toneClass = 'bg-amber-50 text-amber-900 border-amber-500 hover:bg-amber-100';
          }

          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectNode(node.id)}
              aria-label={`Узел ${node.code}: ${node.name}${
                boundItem ? ` — ${boundItem.sku}` : ' — не выбран'
              }`}
              aria-pressed={isSelected}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute z-10 px-2 py-1 rounded-md border text-[11px] font-mono font-semibold leading-none whitespace-nowrap shadow-xs transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${toneClass}`}
            >
              <span>{node.code}</span>
              {boundItem && (
                <span className="hidden sm:inline font-normal opacity-85 ml-1">
                  {boundItem.sku}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Blueprint legend bar */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>Нажмите на узел на чертеже, чтобы привязать фурнитуру или открыть чертёж выреза</span>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" />
            Привязан
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-100 border border-amber-500 inline-block" />
            Обязательный (пуст)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
            Ошибка совместимости
          </span>
        </div>
      </div>
    </div>
  );
}
