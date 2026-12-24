import type { HardwareItem } from '../types/hardware';

interface HardwareDrawingSvgProps {
  item: HardwareItem;
  mode: 'cutout' | 'dimensions';
  showGrid?: boolean;
}

/**
 * Precision CAD technical drawing SVG for glass cutouts & hardware overall dimensions.
 * Designed for 3D shower/partition engineers referencing notch radii, hole diameters, and clearances.
 */
export function HardwareDrawingSvg({
  item,
  mode,
  showGrid = true,
}: HardwareDrawingSvgProps) {
  const { cutoutType, cutoutSpec, dimensions } = item;

  const gridPatternId = `cad-grid-${item.id}-${mode}`;
  const glassHatchId = `glass-hatch-${item.id}-${mode}`;

  return (
    <svg
      viewBox="0 0 560 360"
      className="w-full h-auto block select-none"
      role="img"
      aria-label={
        mode === 'cutout'
          ? `Чертёж выреза в стекле для ${item.sku}`
          : `Габаритный чертёж ${item.sku}`
      }
    >
      <defs>
        <pattern
          id={gridPatternId}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="0.75"
          />
        </pattern>
        <pattern
          id={glassHatchId}
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="10"
            stroke="#93C5FD"
            strokeWidth="1"
            strokeOpacity="0.45"
          />
        </pattern>
        <marker
          id="arrow-start"
          viewBox="0 0 10 10"
          refX="2"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 10 2 L 2 5 L 10 8 z" fill="#1D4ED8" />
        </marker>
        <marker
          id="arrow-end"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 0 2 L 8 5 L 0 8 z" fill="#1D4ED8" />
        </marker>
      </defs>

      {/* Sheet background */}
      <rect width="560" height="360" fill="#FFFFFF" />
      {showGrid && <rect width="560" height="360" fill={`url(#${gridPatternId})`} />}

      {/* Technical border frame */}
      <rect
        x="10"
        y="10"
        width="540"
        height="340"
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="1"
      />

      {/* Drawing title block in bottom-right corner */}
      <g transform="translate(335, 304)">
        <rect
          width="215"
          height="46"
          fill="#F8FAFC"
          stroke="#94A3B8"
          strokeWidth="0.9"
        />
        <line x1="0" y1="22" x2="215" y2="22" stroke="#CBD5E1" strokeWidth="0.8" />
        <line x1="125" y1="0" x2="125" y2="46" stroke="#CBD5E1" strokeWidth="0.8" />
        <text
          x="8"
          y="15"
          fill="#0F172A"
          fontSize="10"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {item.sku}
        </text>
        <text
          x="132"
          y="15"
          fill="#1D4ED8"
          fontSize="9.5"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {cutoutSpec.code}
        </text>
        <text
          x="8"
          y="37"
          fill="#475569"
          fontSize="8.5"
          fontFamily="IBM Plex Sans, sans-serif"
        >
          Стекло {item.glassThicknessMin}–{item.glassThicknessMax} мм
        </text>
        <text
          x="132"
          y="37"
          fill="#475569"
          fontSize="8.5"
          fontFamily="JetBrains Mono, monospace"
        >
          Зазор {item.clearanceMm} мм
        </text>
      </g>

      {mode === 'cutout' ? (
        <g>
          {/* Sheet Header */}
          <text
            x="24"
            y="34"
            fill="#0F172A"
            fontSize="11"
            fontWeight="600"
            fontFamily="Manrope, sans-serif"
          >
            СХЕМА ОБРАБОТКИ СТЕКЛА (ВЫРЕЗ / СВЕРЛЕНИЕ) · РАЗМЕРЫ В ММ
          </text>

          {/* --- MOUSE-EAR HINGE CUTOUT --- */}
          {cutoutType === 'hinge-mouse-ear' && (
            <g>
              {/* Wall / adjacent plane reference */}
              <rect
                x="110"
                y="62"
                width="26"
                height="228"
                fill="#F1F5F9"
                stroke="#64748B"
                strokeWidth="1"
              />
              <text
                x="123"
                y="180"
                fill="#64748B"
                fontSize="9"
                textAnchor="middle"
                transform="rotate(-90, 123, 180)"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                {item.mountType === 'wall-glass' ? 'СТЕНА / ПРОЁМ' : 'СОСЕДНЕЕ СТЕКЛО'}
              </text>

              {/* Clearance gap indicator */}
              <line
                x1="136"
                y1="56"
                x2="136"
                y2="296"
                stroke="#1D4ED8"
                strokeWidth="0.7"
                strokeDasharray="3 3"
              />
              <line
                x1="152"
                y1="56"
                x2="152"
                y2="112"
                stroke="#1D4ED8"
                strokeWidth="0.7"
                strokeDasharray="3 3"
              />
              <text
                x="144"
                y="50"
                fill="#1D4ED8"
                fontSize="9.5"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {item.clearanceMm}
              </text>

              {/* Glass pane with mouse-ear notch on left edge */}
              <path
                d="M 152 68 L 410 68 L 410 284 L 152 284 L 152 238 L 224 238 A 14 14 0 0 0 238 224 L 238 206 L 210 206 A 8 8 0 0 1 202 198 L 202 154 A 8 8 0 0 1 210 146 L 238 146 L 238 128 A 14 14 0 0 0 224 114 L 152 114 Z"
                fill={`url(#${glassHatchId})`}
                stroke="#0F172A"
                strokeWidth="2"
              />

              {/* Centerline */}
              <line
                x1="120"
                y1="176"
                x2="425"
                y2="176"
                stroke="#94A3B8"
                strokeWidth="0.8"
                strokeDasharray="8 4 2 4"
              />

              {/* Dimension: Notch Height */}
              <line x1="238" y1="114" x2="298" y2="114" stroke="#1D4ED8" strokeWidth="0.8" />
              <line x1="238" y1="238" x2="298" y2="238" stroke="#1D4ED8" strokeWidth="0.8" />
              <line
                x1="286"
                y1="116"
                x2="286"
                y2="236"
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <rect x="292" y="166" width="44" height="20" fill="#FFFFFF" />
              <text
                x="296"
                y="180"
                fill="#1D4ED8"
                fontSize="11"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.notchHeightMm ?? 64}
              </text>

              {/* Dimension: Notch Depth */}
              <line x1="152" y1="238" x2="152" y2="306" stroke="#1D4ED8" strokeWidth="0.8" />
              <line x1="238" y1="238" x2="238" y2="306" stroke="#1D4ED8" strokeWidth="0.8" />
              <line
                x1="154"
                y1="296"
                x2="236"
                y2="296"
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <text
                x="195"
                y="312"
                fill="#1D4ED8"
                fontSize="11"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.notchWidthMm ?? 38}
              </text>

              {/* Radius callout */}
              <line x1="231" y1="121" x2="268" y2="88" stroke="#0F172A" strokeWidth="0.9" />
              <line x1="268" y1="88" x2="322" y2="88" stroke="#0F172A" strokeWidth="0.9" />
              <text
                x="272"
                y="84"
                fill="#0F172A"
                fontSize="10"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                R{cutoutSpec.cornerRadiusMm ?? 6} (4×)
              </text>
            </g>
          )}

          {/* --- RECTANGULAR HINGE OR CLAMP NOTCH --- */}
          {(cutoutType === 'hinge-rect' || cutoutType === 'clamp-notch') && (
            <g>
              <rect
                x="110"
                y="62"
                width="26"
                height="228"
                fill="#F1F5F9"
                stroke="#64748B"
                strokeWidth="1"
              />
              <text
                x="123"
                y="180"
                fill="#64748B"
                fontSize="9"
                textAnchor="middle"
                transform="rotate(-90, 123, 180)"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                ПЛОСКОСТЬ ОПОРЫ
              </text>

              <text
                x="144"
                y="54"
                fill="#1D4ED8"
                fontSize="9.5"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {item.clearanceMm}
              </text>

              {/* Glass pane with clean rounded rectangle cutout */}
              <path
                d={
                  cutoutType === 'hinge-rect'
                    ? 'M 152 68 L 410 68 L 410 284 L 152 284 L 152 240 L 234 240 A 10 10 0 0 0 244 230 L 244 122 A 10 10 0 0 0 234 112 L 152 112 Z'
                    : 'M 152 68 L 410 68 L 410 284 L 152 284 L 152 216 L 214 216 A 8 8 0 0 0 222 208 L 222 144 A 8 8 0 0 0 214 136 L 152 136 Z'
                }
                fill={`url(#${glassHatchId})`}
                stroke="#0F172A"
                strokeWidth="2"
              />

              <line
                x1="125"
                y1="176"
                x2="425"
                y2="176"
                stroke="#94A3B8"
                strokeWidth="0.8"
                strokeDasharray="8 4 2 4"
              />

              {/* Notch Height */}
              <line
                x1={cutoutType === 'hinge-rect' ? 244 : 222}
                y1={cutoutType === 'hinge-rect' ? 112 : 136}
                x2="296"
                y2={cutoutType === 'hinge-rect' ? 112 : 136}
                stroke="#1D4ED8"
                strokeWidth="0.8"
              />
              <line
                x1={cutoutType === 'hinge-rect' ? 244 : 222}
                y1={cutoutType === 'hinge-rect' ? 240 : 216}
                x2="296"
                y2={cutoutType === 'hinge-rect' ? 240 : 216}
                stroke="#1D4ED8"
                strokeWidth="0.8"
              />
              <line
                x1="286"
                y1={cutoutType === 'hinge-rect' ? 114 : 138}
                x2="286"
                y2={cutoutType === 'hinge-rect' ? 238 : 214}
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <text
                x="294"
                y="180"
                fill="#1D4ED8"
                fontSize="11"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.notchHeightMm ?? 38}
              </text>

              {/* Notch Width */}
              <line x1="152" y1="240" x2="152" y2="306" stroke="#1D4ED8" strokeWidth="0.8" />
              <line
                x1={cutoutType === 'hinge-rect' ? 244 : 222}
                y1="240"
                x2={cutoutType === 'hinge-rect' ? 244 : 222}
                y2="306"
                stroke="#1D4ED8"
                strokeWidth="0.8"
              />
              <line
                x1="154"
                y1="296"
                x2={cutoutType === 'hinge-rect' ? 242 : 220}
                y2="296"
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <text
                x={cutoutType === 'hinge-rect' ? 198 : 187}
                y="312"
                fill="#1D4ED8"
                fontSize="11"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.notchWidthMm ?? 26}
              </text>

              <text
                x="275"
                y="94"
                fill="#0F172A"
                fontSize="10"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                R{cutoutSpec.cornerRadiusMm ?? 4} (2×)
              </text>
            </g>
          )}

          {/* --- SINGLE HOLE (CLAMP HOLE OR KNOB) --- */}
          {(cutoutType === 'clamp-hole' || cutoutType === 'handle-single-hole') && (
            <g>
              <rect
                x="145"
                y="68"
                width="265"
                height="216"
                fill={`url(#${glassHatchId})`}
                stroke="#0F172A"
                strokeWidth="2"
              />

              {/* Drilled hole */}
              <circle
                cx="225"
                cy="176"
                r={cutoutType === 'clamp-hole' ? 22 : 15}
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2"
              />
              {/* Crosshair */}
              <line x1="185" y1="176" x2="265" y2="176" stroke="#1D4ED8" strokeWidth="0.8" strokeDasharray="6 3" />
              <line x1="225" y1="136" x2="225" y2="216" stroke="#1D4ED8" strokeWidth="0.8" strokeDasharray="6 3" />

              {/* Edge offset dimension */}
              <line x1="145" y1="216" x2="145" y2="306" stroke="#1D4ED8" strokeWidth="0.8" />
              <line x1="225" y1="216" x2="225" y2="306" stroke="#1D4ED8" strokeWidth="0.8" />
              <line
                x1="147"
                y1="296"
                x2="223"
                y2="296"
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <text
                x="185"
                y="312"
                fill="#1D4ED8"
                fontSize="11"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.edgeOffsetMm ?? 60}
              </text>

              {/* Hole diameter callout */}
              <line x1="238" y1="162" x2="295" y2="112" stroke="#0F172A" strokeWidth="1" />
              <line x1="295" y1="112" x2="380" y2="112" stroke="#0F172A" strokeWidth="1" />
              <text
                x="300"
                y="107"
                fill="#0F172A"
                fontSize="11"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                Ø{cutoutSpec.holeDiameterMm ?? 12} мм
              </text>
            </g>
          )}

          {/* --- TWO HOLES (PULL HANDLE) --- */}
          {cutoutType === 'handle-two-holes' && (
            <g>
              <rect
                x="145"
                y="56"
                width="265"
                height="232"
                fill={`url(#${glassHatchId})`}
                stroke="#0F172A"
                strokeWidth="2"
              />
              <circle cx="220" cy="112" r="11" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
              <circle cx="220" cy="234" r="11" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />

              {/* Center-to-center dimension */}
              <line x1="220" y1="112" x2="310" y2="112" stroke="#1D4ED8" strokeWidth="0.8" />
              <line x1="220" y1="234" x2="310" y2="234" stroke="#1D4ED8" strokeWidth="0.8" />
              <line
                x1="298"
                y1="114"
                x2="298"
                y2="232"
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <text
                x="308"
                y="177"
                fill="#1D4ED8"
                fontSize="11"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.holeSpacingMm ?? 300} мм
              </text>

              {/* Edge offset */}
              <line x1="145" y1="248" x2="145" y2="306" stroke="#1D4ED8" strokeWidth="0.8" />
              <line x1="220" y1="248" x2="220" y2="306" stroke="#1D4ED8" strokeWidth="0.8" />
              <line
                x1="147"
                y1="296"
                x2="218"
                y2="296"
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <text
                x="182"
                y="312"
                fill="#1D4ED8"
                fontSize="11"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.edgeOffsetMm ?? 65}
              </text>

              <text
                x="244"
                y="95"
                fill="#0F172A"
                fontSize="10.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                2 × Ø{cutoutSpec.holeDiameterMm ?? 12} мм
              </text>
            </g>
          )}

          {/* --- ROLLER TWO HOLES (TOP EDGE OF SLIDING DOOR) --- */}
          {cutoutType === 'roller-two-holes' && (
            <g>
              <rect
                x="80"
                y="88"
                width="400"
                height="194"
                fill={`url(#${glassHatchId})`}
                stroke="#0F172A"
                strokeWidth="2"
              />
              {/* Top track reference */}
              <line
                x1="60"
                y1="62"
                x2="500"
                y2="62"
                stroke="#64748B"
                strokeWidth="4"
                strokeDasharray="10 4"
              />
              <text
                x="280"
                y="54"
                fill="#64748B"
                fontSize="9"
                textAnchor="middle"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                ОСЬ НАПРАВЛЯЮЩЕЙ ТРУБЫ Ø25
              </text>

              <circle cx="170" cy="144" r="18" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
              <circle cx="390" cy="144" r="18" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />

              {/* Distance from top edge */}
              <line x1="418" y1="88" x2="495" y2="88" stroke="#1D4ED8" strokeWidth="0.8" />
              <line x1="390" y1="144" x2="495" y2="144" stroke="#1D4ED8" strokeWidth="0.8" />
              <line
                x1="485"
                y1="90"
                x2="485"
                y2="142"
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <text
                x="492"
                y="120"
                fill="#1D4ED8"
                fontSize="10.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.edgeOffsetMm ?? 55}
              </text>

              {/* Center-to-center spacing */}
              <line x1="170" y1="144" x2="170" y2="230" stroke="#1D4ED8" strokeWidth="0.8" />
              <line x1="390" y1="144" x2="390" y2="230" stroke="#1D4ED8" strokeWidth="0.8" />
              <line
                x1="172"
                y1="220"
                x2="388"
                y2="220"
                stroke="#1D4ED8"
                strokeWidth="1.2"
                markerStart="url(#arrow-start)"
                markerEnd="url(#arrow-end)"
              />
              <text
                x="280"
                y="214"
                fill="#1D4ED8"
                fontSize="11"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {cutoutSpec.holeSpacingMm ?? 540} (или W − 220)
              </text>

              <text
                x="170"
                y="182"
                fill="#0F172A"
                fontSize="10"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                2 × Ø{cutoutSpec.holeDiameterMm ?? 24} мм
              </text>
            </g>
          )}

          {/* --- NO CUTOUT (STABILIZERS / SEALS / PROFILES) --- */}
          {cutoutType === 'no-cutout' && (
            <g>
              <rect
                x="130"
                y="82"
                width="300"
                height="185"
                fill={`url(#${glassHatchId})`}
                stroke="#0F172A"
                strokeWidth="2"
              />
              {/* Clamping / seal profile overlay */}
              <rect
                x="126"
                y="74"
                width="308"
                height="24"
                rx="3"
                fill="#1E293B"
                fillOpacity="0.88"
              />
              <text
                x="280"
                y="90"
                fill="#FFFFFF"
                fontSize="9.5"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                ПОСАДКА НА КРОМКУ БЕЗ ВЫРЕЗА В СТЕКЛЕ
              </text>

              <text
                x="280"
                y="174"
                fill="#0F172A"
                fontSize="12"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="Manrope, sans-serif"
              >
                Сверление и вырезы не требуются
              </text>
              <text
                x="280"
                y="196"
                fill="#1D4ED8"
                fontSize="10.5"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                Учитывайте технологический зазор: {item.clearanceMm} мм
              </text>
            </g>
          )}
        </g>
      ) : (
        /* --- DIMENSIONS / ELEVATION MODE --- */
        <g>
          <text
            x="24"
            y="34"
            fill="#0F172A"
            fontSize="11"
            fontWeight="600"
            fontFamily="Manrope, sans-serif"
          >
            ГАБАРИТНЫЙ ЧЕРТЁЖ (ВИД СПЕРЕДИ / СЕЧЕНИЕ) · РАЗМЕРЫ В ММ
          </text>

          {/* Left view: Front elevation */}
          <g transform="translate(80, 76)">
            <text
              x="75"
              y="-10"
              fill="#64748B"
              fontSize="9.5"
              textAnchor="middle"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              Вид спереди
            </text>
            <rect
              x="18"
              y="10"
              width="114"
              height="168"
              rx="4"
              fill="#F8FAFC"
              stroke="#0F172A"
              strokeWidth="2"
            />
            {/* Inner mechanical detail */}
            <rect
              x="30"
              y="26"
              width="90"
              height="136"
              rx="2"
              fill="#FFFFFF"
              stroke="#64748B"
              strokeWidth="1"
            />
            <circle cx="54" cy="54" r="6" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.2" />
            <circle cx="54" cy="134" r="6" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.2" />
            <circle cx="96" cy="54" r="6" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.2" />
            <circle cx="96" cy="134" r="6" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.2" />

            {/* Width dimension */}
            <line x1="18" y1="182" x2="18" y2="212" stroke="#1D4ED8" strokeWidth="0.8" />
            <line x1="132" y1="182" x2="132" y2="212" stroke="#1D4ED8" strokeWidth="0.8" />
            <line
              x1="20"
              y1="202"
              x2="130"
              y2="202"
              stroke="#1D4ED8"
              strokeWidth="1.2"
              markerStart="url(#arrow-start)"
              markerEnd="url(#arrow-end)"
            />
            <text
              x="75"
              y="220"
              fill="#1D4ED8"
              fontSize="11"
              fontWeight="600"
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
            >
              W = {dimensions.widthMm} мм
            </text>

            {/* Height dimension */}
            <line x1="136" y1="10" x2="170" y2="10" stroke="#1D4ED8" strokeWidth="0.8" />
            <line x1="136" y1="178" x2="170" y2="178" stroke="#1D4ED8" strokeWidth="0.8" />
            <line
              x1="160"
              y1="12"
              x2="160"
              y2="176"
              stroke="#1D4ED8"
              strokeWidth="1.2"
              markerStart="url(#arrow-start)"
              markerEnd="url(#arrow-end)"
            />
            <text
              x="170"
              y="98"
              fill="#1D4ED8"
              fontSize="11"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              H = {dimensions.heightMm}
            </text>
          </g>

          {/* Right view: Cross-section clamping glass */}
          <g transform="translate(335, 76)">
            <text
              x="85"
              y="-10"
              fill="#64748B"
              fontSize="9.5"
              textAnchor="middle"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              Сечение А–А (зажим стекла)
            </text>
            {/* Glass cross-section */}
            <rect
              x="74"
              y="10"
              width="20"
              height="168"
              fill={`url(#${glassHatchId})`}
              stroke="#0F172A"
              strokeWidth="1.6"
            />
            {/* Clamping plates left & right */}
            <rect
              x="54"
              y="46"
              width="18"
              height="96"
              rx="2"
              fill="#E2E8F0"
              stroke="#0F172A"
              strokeWidth="1.6"
            />
            <rect
              x="96"
              y="46"
              width="18"
              height="96"
              rx="2"
              fill="#E2E8F0"
              stroke="#0F172A"
              strokeWidth="1.6"
            />
            {/* Fastener bolt */}
            <line
              x1="46"
              y1="94"
              x2="122"
              y2="94"
              stroke="#1D4ED8"
              strokeWidth="1.5"
              strokeDasharray="4 2"
            />

            {/* Depth dimension */}
            <line x1="54" y1="150" x2="54" y2="212" stroke="#1D4ED8" strokeWidth="0.8" />
            <line x1="114" y1="150" x2="114" y2="212" stroke="#1D4ED8" strokeWidth="0.8" />
            <line
              x1="56"
              y1="202"
              x2="112"
              y2="202"
              stroke="#1D4ED8"
              strokeWidth="1.2"
              markerStart="url(#arrow-start)"
              markerEnd="url(#arrow-end)"
            />
            <text
              x="84"
              y="220"
              fill="#1D4ED8"
              fontSize="11"
              fontWeight="600"
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
            >
              D = {dimensions.depthMm} мм
            </text>
            <text
              x="124"
              y="98"
              fill="#0F172A"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              t={item.glassThicknessMin}–{item.glassThicknessMax}
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}
