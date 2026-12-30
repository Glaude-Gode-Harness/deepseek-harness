import type { ColorSchemeMode } from '../../shared/uiShellTokens';
import type { UIStyleSheetControls } from '../../shared/uiShellSpec';
import {
  RALLY_SECTORS,
  TOTAL_EVIDENCE_SLOTS,
  evaluateSectorChecks,
  getSectorExposedCapabilities,
  isFlyingFinish,
  isGateEvidenceStale,
  isUpstreamCleared,
  type EvidenceSlotStatus,
  type EvidenceSlotValue,
  type GateRecord,
  type GateState,
} from '../../shared/rallyStageSpec';

/**
 * Shared single-representation capability scope indicator:
 * exposed count sets the cleared lane width as a fraction of THIS sector's declared scope;
 * withheld count fills the hatched shoulder.
 * Uses native meter semantics (role="meter" + aria-valuetext) for screen readers.
 */
export function CapabilityCorridorBar({
  exposedCount,
  declaredCount,
  isLocked = false,
}: {
  exposedCount: number;
  declaredCount: number;
  isLocked?: boolean;
}) {
  const safeDeclared = Math.max(1, declaredCount);
  const effectiveExposed = isLocked ? 0 : Math.min(exposedCount, safeDeclared);
  const withheldCount = safeDeclared - effectiveExposed;
  const lanePct = Math.round((effectiveExposed / safeDeclared) * 100);
  const ariaValueText = isLocked
    ? `Locked: 0 of ${safeDeclared} sector capabilities cleared, ${safeDeclared} withheld`
    : `${effectiveExposed} of ${safeDeclared} sector capabilities cleared (${lanePct}% lane), ${withheldCount} withheld`;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
        <span className="font-semibold text-[var(--aios-text-primary)]">
          {isLocked
            ? `No cleared lane (upstream locked)`
            : `${effectiveExposed} of ${safeDeclared} sector capabilities cleared`}
        </span>
        <span className="text-[var(--aios-text-muted)]">
          {withheldCount} of {safeDeclared} withheld
        </span>
      </div>
      <div
        role="meter"
        aria-label="Sector capability corridor width"
        aria-valuemin={0}
        aria-valuemax={safeDeclared}
        aria-valuenow={effectiveExposed}
        aria-valuetext={ariaValueText}
        className="relative h-5 w-full rounded border border-[var(--aios-border-subtle)] overflow-hidden flex"
      >
        {effectiveExposed > 0 && (
          <div
            className="h-full flex items-center justify-center text-[10px] font-mono font-bold whitespace-nowrap px-1.5"
            style={{
              width: `${Math.max(lanePct, 18)}%`,
              backgroundColor: 'var(--aios-accent-soft)',
              color: 'var(--aios-accent)',
              borderRight: '1.5px solid var(--aios-accent)',
            }}
          >
            lane ({effectiveExposed}/{safeDeclared})
          </div>
        )}
        <div
          className="flex-1 h-full flex items-center justify-center text-[10px] font-mono text-[var(--aios-text-muted)] whitespace-nowrap px-1"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(148,163,184,0.22) 4px, rgba(148,163,184,0.22) 7px)',
          }}
        >
          withheld ({withheldCount})
        </div>
      </div>
    </div>
  );
}

function getGateStateLabel(
  state: GateState,
  hasCheckError: boolean,
  upstreamReady: boolean
): string {
  if (hasCheckError && state === 'locked') return 'Check error';
  switch (state) {
    case 'cleared':
      return 'Cleared';
    case 'passed':
      return 'Passed';
    case 'failed':
      return 'Red flag';
    case 'locked':
    default:
      return upstreamReady ? 'Locked · collecting' : 'Locked';
  }
}

function getGateStateTextClass(state: GateState, hasCheckError: boolean): string {
  if (hasCheckError && state === 'locked') return 'text-red-600 dark:text-red-400';
  switch (state) {
    case 'passed':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'cleared':
      return 'text-amber-600 dark:text-amber-400';
    case 'failed':
      return 'text-red-600 dark:text-red-400';
    case 'locked':
    default:
      return 'text-[var(--aios-text-muted)]';
  }
}

function formatSlotValueCompact(value: EvidenceSlotValue): string {
  if (value === null) return 'unknown';
  if (Array.isArray(value)) return `${value.length} items`;
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  const str = String(value);
  return str.length > 18 ? `${str.slice(0, 16)}…` : str;
}

function getSlotDotClass(status: EvidenceSlotStatus): string {
  switch (status) {
    case 'stamped':
      return 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.55)]';
    case 'collected_valid':
      return 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.55)]';
    case 'collected_invalid':
      return 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.55)]';
    case 'unknown':
    default:
      return 'bg-slate-400/40 dark:bg-slate-600/70';
  }
}

function getSlotRowClass(status: EvidenceSlotStatus): string {
  switch (status) {
    case 'stamped':
      return 'border-emerald-500/30 bg-emerald-500/[0.06]';
    case 'collected_valid':
      return 'border-amber-500/35 bg-amber-500/[0.07]';
    case 'collected_invalid':
      return 'border-red-500/45 bg-red-500/[0.08]';
    case 'unknown':
    default:
      return 'border-[var(--aios-border-subtle)] bg-transparent opacity-70';
  }
}

interface RallyStageCanvasProps {
  gates: GateRecord[];
  scopeRevision: number;
  currentSectorIndex: number;
  selectedSectorIndex: number;
  colorScheme: ColorSchemeMode;
  styleControls: UIStyleSheetControls;
  isBlocked: boolean;
  onSelectSector: (index: number) => void;
  onRerunStaleSector: (index: number) => void;
}

export function RallyStageCanvas({
  gates,
  scopeRevision,
  currentSectorIndex,
  selectedSectorIndex,
  colorScheme,
  styleControls,
  isBlocked,
  onSelectSector,
  onRerunStaleSector,
}: RallyStageCanvasProps) {
  const isDark = colorScheme === 'dark';
  const stageFinished = isFlyingFinish(gates);
  const isCompact = styleControls.whiteSpace <= 3;
  const isSpacious = styleControls.whiteSpace >= 8;
  const isMinimalVerbosity = styleControls.verbosity <= 3;
  const isDiagnosticVerbosity = styleControls.verbosity >= 8;

  const stackGapClass = isCompact ? 'gap-2.5' : isSpacious ? 'gap-5' : 'gap-4';
  const cardPadClass = isCompact ? 'p-2.5' : isSpacious ? 'p-4' : 'p-3.5';

  // Orthographic SVG geometry constants (horizontal, left to right, 5 equal sectors)
  const SVG_W = 1000;
  const SVG_H = 304;
  const ROAD_LEFT = 36;
  const SECTOR_W = 176; // 5 * 176 = 880 -> right edge at 916
  const ROAD_RIGHT = ROAD_LEFT + SECTOR_W * RALLY_SECTORS.length; // 916
  const ROAD_TOP = 54;
  const ROAD_H = 192;
  const ROAD_MID_Y = ROAD_TOP + ROAD_H / 2; // 150

  // Theme-calibrated drafting palette
  const palette = isDark
    ? {
        canvasBg: '#0b1220',
        asphaltActive: '#1c2638',
        asphaltPassed: '#151c27',
        asphaltLocked: '#101724',
        roadBorder: '#334155',
        laneFillCleared: 'rgba(245, 158, 11, 0.16)',
        laneStrokeCleared: '#f59e0b',
        laneFillCollecting: 'rgba(56, 189, 248, 0.12)',
        laneStrokeCollecting: '#38bdf8',
        laneFillFailed: 'rgba(239, 68, 68, 0.14)',
        laneStrokeFailed: '#ef4444',
        laneFillPassed: 'rgba(16, 185, 129, 0.10)',
        laneStrokePassed: '#64748b',
        hatchStroke: 'rgba(148, 163, 184, 0.24)',
        hatchLockedStroke: 'rgba(100, 116, 139, 0.16)',
        textPrimary: '#e2e8f0',
        textMuted: '#94a3b8',
        pylonFill: '#475569',
        barLocked: '#64748b',
        barCleared: '#f59e0b',
        barPassed: '#10b981',
        barFailed: '#ef4444',
        carBody: '#f8fafc',
        carStroke: '#0f172a',
        carWindow: '#1e293b',
      }
    : {
        canvasBg: '#f1f5f9',
        asphaltActive: '#dbe3ee',
        asphaltPassed: '#e6ecf3',
        asphaltLocked: '#e2e8f0',
        roadBorder: '#94a3b8',
        laneFillCleared: 'rgba(217, 119, 6, 0.14)',
        laneStrokeCleared: '#b45309',
        laneFillCollecting: 'rgba(2, 132, 199, 0.11)',
        laneStrokeCollecting: '#0284c7',
        laneFillFailed: 'rgba(220, 38, 38, 0.12)',
        laneStrokeFailed: '#dc2626',
        laneFillPassed: 'rgba(5, 150, 105, 0.09)',
        laneStrokePassed: '#64748b',
        hatchStroke: 'rgba(71, 85, 105, 0.24)',
        hatchLockedStroke: 'rgba(100, 116, 139, 0.17)',
        textPrimary: '#0f172a',
        textMuted: '#475569',
        pylonFill: '#334155',
        barLocked: '#64748b',
        barCleared: '#d97706',
        barPassed: '#059669',
        barFailed: '#dc2626',
        carBody: '#0f172a',
        carStroke: '#ffffff',
        carWindow: '#94a3b8',
      };

  // Compute total lit slots across all 25 cells
  const totalLitSlots = RALLY_SECTORS.reduce((acc, sector, idx) => {
    const evalRes = evaluateSectorChecks(sector, gates[idx].slots);
    return acc + evalRes.litSlotCount;
  }, 0);

  // Vehicle discrete position: center of current sector, or past flying finish when all 5 gates passed
  const vehicleX = stageFinished
    ? ROAD_RIGHT + 42
    : ROAD_LEFT + currentSectorIndex * SECTOR_W + SECTOR_W * 0.44;

  const currentGate = gates[currentSectorIndex];
  const currentSector = RALLY_SECTORS[currentSectorIndex];
  const currentUpstreamReady = isUpstreamCleared(gates, currentSectorIndex);
  const currentDeclared = currentSector.declaredCapabilities.length;
  const currentExposed = currentUpstreamReady
    ? getSectorExposedCapabilities(currentSector).length
    : 0;
  const currentWithheld = currentDeclared - currentExposed;

  return (
    <div className={`flex flex-col ${stackGapClass}`}>
      {/* 1. TOP STRIP — THE ROUTE (Five Semantic Gate Post Buttons across Horizontal Road Ribbon) */}
      <div
        className={`rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-elevated)] ${cardPadClass}`}
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-bold text-[var(--aios-text-primary)]">
            Route &amp; Gate Posts
          </span>
          {!isMinimalVerbosity && (
            <span className="text-[11px] font-mono text-[var(--aios-text-muted)]">
              Bar down = locked / red flag · Bar up = cleared / passed
            </span>
          )}
        </div>

        <div className="relative">
          {/* Horizontal road connector line behind gate posts */}
          <div
            aria-hidden="true"
            className="hidden sm:block absolute left-8 right-8 top-[26px] h-[2px] bg-[var(--aios-border-subtle)]"
          />

          <div className="grid grid-cols-5 gap-2 relative z-10">
            {RALLY_SECTORS.map((sector, idx) => {
              const gate = gates[idx];
              const isSelected = idx === selectedSectorIndex;
              const isBarUp = gate.state === 'cleared' || gate.state === 'passed';
              const hasError = gate.checkError !== null;
              const isStale = isGateEvidenceStale(gate, scopeRevision);
              const upstreamReady = isUpstreamCleared(gates, idx);
              const evalRes = evaluateSectorChecks(sector, gate.slots);

              const barColor =
                gate.state === 'passed'
                  ? palette.barPassed
                  : gate.state === 'cleared'
                    ? palette.barCleared
                    : gate.state === 'failed' || hasError
                      ? palette.barFailed
                      : palette.barLocked;

              return (
                <button
                  key={sector.id}
                  type="button"
                  onClick={() => onSelectSector(idx)}
                  aria-current={isSelected ? 'step' : undefined}
                  className={`text-left rounded-lg border p-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aios-accent)] ${
                    isSelected
                      ? 'border-[var(--aios-accent)] bg-[var(--aios-accent-soft)]'
                      : 'border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] hover:bg-[var(--aios-surface-hover)]'
                  }`}
                >
                  {/* Gate Post Glyph: Two Pylons + Barrier Light Bar */}
                  <div className="flex justify-center mb-1.5">
                    <svg
                      viewBox="0 0 88 38"
                      className="w-[82px] h-[34px] overflow-visible"
                      aria-hidden="true"
                    >
                      <rect
                        x="2"
                        y="26"
                        width="84"
                        height="8"
                        rx="2"
                        fill={isDark ? '#1e293b' : '#cbd5e1'}
                      />
                      <rect
                        x="14"
                        y="16"
                        width="7"
                        height="18"
                        rx="1.5"
                        fill={palette.pylonFill}
                      />
                      <rect
                        x="67"
                        y="16"
                        width="7"
                        height="18"
                        rx="1.5"
                        fill={palette.pylonFill}
                      />
                      <circle cx="17.5" cy="19" r="2.5" fill={barColor} />
                      <g
                        transform={
                          isBarUp
                            ? 'translate(17.5, 19) rotate(-66)'
                            : 'translate(17.5, 19) rotate(0)'
                        }
                      >
                        <rect
                          x="0"
                          y="-2.5"
                          width="53"
                          height="5"
                          rx="2"
                          fill={barColor}
                        />
                        <rect
                          x="18"
                          y="-1.2"
                          width="17"
                          height="2.4"
                          rx="1"
                          fill="#ffffff"
                          opacity={gate.state === 'locked' && !hasError ? 0.28 : 0.92}
                        />
                      </g>
                    </svg>
                  </div>

                  {/* Labels strictly below post */}
                  <div className="space-y-0.5 text-center">
                    <div className="text-[11px] font-bold text-[var(--aios-text-primary)] truncate">
                      {sector.gateCode} · {sector.shortName}
                    </div>
                    <div
                      className={`text-[10px] font-mono font-semibold truncate ${getGateStateTextClass(
                        gate.state,
                        hasError
                      )}`}
                    >
                      {isStale
                        ? 'Stale evidence'
                        : getGateStateLabel(gate.state, hasError, upstreamReady)}
                    </div>
                    {/* "2/2 checks" ONLY while cleared; otherwise show slot illumination if active */}
                    {gate.state === 'cleared' ? (
                      <div className="text-[10px] font-mono tabular-nums text-[var(--aios-text-secondary)]">
                        {gate.checksPassedCount}/{gate.totalChecksCount} checks
                      </div>
                    ) : gate.state === 'passed' ? (
                      <div className="text-[10px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {evalRes.litSlotCount}/{sector.evidenceSchema.length} stamped
                      </div>
                    ) : evalRes.litSlotCount > 0 ? (
                      <div className="text-[10px] font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        {evalRes.litSlotCount}/{sector.evidenceSchema.length} slots lit
                      </div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. MAIN — ORTHOGRAPHIC TOP-DOWN STAGE RIBBON */}
      <div className="rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-elevated)] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--aios-border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-[var(--aios-text-primary)]">
              Top-Down Stage Ribbon
            </span>
            <span aria-hidden="true" className="text-[var(--aios-text-muted)]">
              ·
            </span>
            <span className="font-mono text-[11px] text-[var(--aios-text-muted)]">
              {stageFinished
                ? 'Flying finish reached — all 5 sectors cleared'
                : `Vehicle held in Sector ${currentSector.sectorNumber} (${currentSector.shortName})`}
            </span>
          </div>

          <div className="text-[11px] font-mono tabular-nums text-[var(--aios-text-secondary)]">
            {totalLitSlots}/{TOTAL_EVIDENCE_SLOTS} evidence slots lit ·{' '}
            {stageFinished
              ? 'Stage complete'
              : `Sector ${currentSector.sectorNumber} lane: ${currentExposed}/${currentDeclared} (${currentWithheld} withheld)`}
          </div>
        </div>

        <div className="p-3 sm:p-4" style={{ backgroundColor: palette.canvasBg }}>
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`Orthographic top-down rally stage with five sectors. ${totalLitSlots} of ${TOTAL_EVIDENCE_SLOTS} evidence slots illuminated. Vehicle is in ${
              stageFinished
                ? 'flying finish'
                : `Sector ${currentSector.sectorNumber} ${currentSector.shortName}`
            }.`}
          >
            <defs>
              <pattern
                id="withheldShoulderHatch"
                width="10"
                height="10"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="10"
                  stroke={palette.hatchStroke}
                  strokeWidth="2"
                />
              </pattern>

              <pattern
                id="lockedRoadHatch"
                width="12"
                height="12"
                patternTransform="rotate(-45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="12"
                  stroke={palette.hatchLockedStroke}
                  strokeWidth="1.5"
                />
              </pattern>
            </defs>

            {/* Start Line Marker (Left edge) */}
            <line
              x1={ROAD_LEFT}
              y1={ROAD_TOP - 10}
              x2={ROAD_LEFT}
              y2={ROAD_TOP + ROAD_H + 10}
              stroke={palette.roadBorder}
              strokeWidth="2"
            />
            <text
              x={ROAD_LEFT}
              y={ROAD_TOP - 18}
              fill={palette.textMuted}
              fontSize="10"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fontWeight="600"
            >
              START
            </text>

            {/* Five Horizontal Sectors (Pointer click selects sector; keyboard nav stays on semantic Route buttons) */}
            {RALLY_SECTORS.map((sector, idx) => {
              const gate = gates[idx];
              const sx = ROAD_LEFT + idx * SECTOR_W;
              const isSelected = idx === selectedSectorIndex;
              const isPassed = gate.state === 'passed';
              const isCleared = gate.state === 'cleared';
              const isFailed = gate.state === 'failed';
              const isLocked = gate.state === 'locked';
              const upstreamReady = isUpstreamCleared(gates, idx);
              const isStale = isGateEvidenceStale(gate, scopeRevision);
              const evalRes = evaluateSectorChecks(sector, gate.slots);

              // Per-sector lane math: exposed / sector.declaredCapabilities.length
              // Passed gates preserve their immutable stampedLaneSnapshot!
              const exposedCount =
                isPassed && gate.stampedLaneSnapshot
                  ? gate.stampedLaneSnapshot.exposedCount
                  : getSectorExposedCapabilities(sector).length;
              const declaredCount =
                isPassed && gate.stampedLaneSnapshot
                  ? gate.stampedLaneSnapshot.declaredCount
                  : sector.declaredCapabilities.length;
              const withheldCount = Math.max(0, declaredCount - exposedCount);

              const showAuthorizedLane = upstreamReady && gate.checkError === null;
              const laneHeight = Math.round((exposedCount / Math.max(1, declaredCount)) * ROAD_H);
              const laneTop = ROAD_MID_Y - laneHeight / 2;
              const laneBottom = ROAD_MID_Y + laneHeight / 2;
              const topShoulderH = laneTop - ROAD_TOP;
              const bottomShoulderH = ROAD_TOP + ROAD_H - laneBottom;

              const roadFill = isPassed
                ? palette.asphaltPassed
                : !showAuthorizedLane
                  ? palette.asphaltLocked
                  : palette.asphaltActive;

              const laneFill = isFailed
                ? palette.laneFillFailed
                : isCleared
                  ? palette.laneFillCleared
                  : isPassed
                    ? palette.laneFillPassed
                    : palette.laneFillCollecting;

              const laneStroke = isFailed
                ? palette.laneStrokeFailed
                : isCleared
                  ? palette.laneStrokeCleared
                  : isPassed
                    ? palette.laneStrokePassed
                    : palette.laneStrokeCollecting;

              return (
                <g
                  key={sector.id}
                  onClick={() => onSelectSector(idx)}
                  className="cursor-pointer"
                >
                  {/* Base Road Surface for this Sector */}
                  <rect
                    x={sx}
                    y={ROAD_TOP}
                    width={SECTOR_W}
                    height={ROAD_H}
                    fill={roadFill}
                    opacity={!showAuthorizedLane ? 0.58 : isPassed ? 0.78 : 1}
                  />

                  {/* Upstream Locked or Check Error: full-width restricted hatching */}
                  {!showAuthorizedLane && (
                    <>
                      <rect
                        x={sx}
                        y={ROAD_TOP}
                        width={SECTOR_W}
                        height={ROAD_H}
                        fill="url(#lockedRoadHatch)"
                      />
                      <text
                        x={sx + SECTOR_W / 2}
                        y={ROAD_MID_Y + 4}
                        textAnchor="middle"
                        fill={gate.checkError ? palette.barFailed : palette.textMuted}
                        fontSize="10"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        fontWeight={gate.checkError ? '700' : '500'}
                        opacity="0.9"
                      >
                        {gate.checkError ? 'CHECK ERROR · LOCKED' : 'LOCKED · WITHHELD'}
                      </text>
                    </>
                  )}

                  {/* Active / Cleared / Passed / Failed Sector: Hatched Withheld Shoulders + Per-Sector Lane */}
                  {showAuthorizedLane && (
                    <>
                      <rect
                        x={sx}
                        y={ROAD_TOP}
                        width={SECTOR_W}
                        height={topShoulderH}
                        fill="url(#withheldShoulderHatch)"
                        opacity={isPassed ? 0.45 : 0.92}
                      />
                      <rect
                        x={sx}
                        y={laneBottom}
                        width={SECTOR_W}
                        height={bottomShoulderH}
                        fill="url(#withheldShoulderHatch)"
                        opacity={isPassed ? 0.45 : 0.92}
                      />

                      <text
                        x={sx + SECTOR_W / 2}
                        y={ROAD_TOP + topShoulderH / 2 + 3.5}
                        textAnchor="middle"
                        fill={palette.textMuted}
                        fontSize="9.5"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        opacity={isPassed ? 0.55 : 0.95}
                      >
                        withheld ({withheldCount}/{declaredCount})
                      </text>
                      <text
                        x={sx + SECTOR_W / 2}
                        y={laneBottom + bottomShoulderH / 2 + 3.5}
                        textAnchor="middle"
                        fill={palette.textMuted}
                        fontSize="9.5"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        opacity={isPassed ? 0.55 : 0.95}
                      >
                        withheld
                      </text>

                      {/* Authorized Cleared Lane Corridor */}
                      <rect
                        x={sx}
                        y={laneTop}
                        width={SECTOR_W}
                        height={laneHeight}
                        fill={laneFill}
                      />
                      <line
                        x1={sx}
                        y1={laneTop}
                        x2={sx + SECTOR_W}
                        y2={laneTop}
                        stroke={laneStroke}
                        strokeWidth={isCleared || isFailed || isLocked ? 2 : 1.25}
                      />
                      <line
                        x1={sx}
                        y1={laneBottom}
                        x2={sx + SECTOR_W}
                        y2={laneBottom}
                        stroke={laneStroke}
                        strokeWidth={isCleared || isFailed || isLocked ? 2 : 1.25}
                      />
                      <line
                        x1={sx + 8}
                        y1={ROAD_MID_Y}
                        x2={sx + SECTOR_W - 14}
                        y2={ROAD_MID_Y}
                        stroke={laneStroke}
                        strokeWidth="1"
                        strokeDasharray="6 6"
                        opacity={isPassed ? 0.45 : 0.7}
                      />

                      {/* Passed desaturated stamp inside road */}
                      {isPassed && (
                        <text
                          x={sx + SECTOR_W / 2}
                          y={ROAD_MID_Y + 3.5}
                          textAnchor="middle"
                          fill={isStale ? palette.barCleared : palette.textMuted}
                          fontSize="9.5"
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          fontWeight="600"
                        >
                          {isStale ? 'STALE · RE-RUN' : 'PASSED'}
                        </text>
                      )}
                    </>
                  )}

                  {/* Top & Bottom Outer Road Kerbs */}
                  <line
                    x1={sx}
                    y1={ROAD_TOP}
                    x2={sx + SECTOR_W}
                    y2={ROAD_TOP}
                    stroke={palette.roadBorder}
                    strokeWidth="2"
                  />
                  <line
                    x1={sx}
                    y1={ROAD_TOP + ROAD_H}
                    x2={sx + SECTOR_W}
                    y2={ROAD_TOP + ROAD_H}
                    stroke={palette.roadBorder}
                    strokeWidth="2"
                  />

                  {/* Inspected Sector Highlight Frame */}
                  {isSelected && (
                    <rect
                      x={sx + 1}
                      y={ROAD_TOP - 4}
                      width={SECTOR_W - 2}
                      height={ROAD_H + 8}
                      fill="none"
                      stroke="var(--aios-accent)"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                  )}

                  {/* Gate Post Barrier at Sector Exit Boundary */}
                  {(() => {
                    const gx = sx + SECTOR_W;
                    const barDown = isLocked || isFailed;
                    const gateBarColor = isPassed
                      ? palette.barPassed
                      : isCleared
                        ? palette.barCleared
                        : isFailed || gate.checkError
                          ? palette.barFailed
                          : palette.barLocked;

                    return (
                      <g>
                        <line
                          x1={gx}
                          y1={ROAD_TOP}
                          x2={gx}
                          y2={ROAD_TOP + ROAD_H}
                          stroke={palette.roadBorder}
                          strokeWidth="1"
                          strokeDasharray="3 4"
                          opacity="0.7"
                        />
                        <rect
                          x={gx - 5}
                          y={ROAD_TOP - 8}
                          width="10"
                          height="10"
                          rx="1.5"
                          fill={palette.pylonFill}
                        />
                        <rect
                          x={gx - 5}
                          y={ROAD_TOP + ROAD_H - 2}
                          width="10"
                          height="10"
                          rx="1.5"
                          fill={palette.pylonFill}
                        />

                        {barDown ? (
                          <rect
                            x={gx - 2.5}
                            y={ROAD_TOP + 2}
                            width="5"
                            height={ROAD_H - 4}
                            rx="1.5"
                            fill={gateBarColor}
                            opacity={isFailed || gate.checkError ? 0.95 : 0.72}
                          />
                        ) : (
                          <rect
                            x={gx - 2.5}
                            y={ROAD_TOP - 16}
                            width="5"
                            height="12"
                            rx="1.5"
                            fill={gateBarColor}
                          />
                        )}

                        {isFailed && (
                          <g transform={`translate(${gx - 18}, ${ROAD_TOP - 28})`}>
                            <line
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="20"
                              stroke={palette.barFailed}
                              strokeWidth="2"
                            />
                            <polygon points="0,0 16,4 0,10" fill={palette.barFailed} />
                            <text
                              x="20"
                              y="8"
                              fill={palette.barFailed}
                              fontSize="9.5"
                              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                              fontWeight="700"
                            >
                              RED FLAG
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })()}

                  {/* Sector Header Label Above Ribbon */}
                  <text
                    x={sx + 10}
                    y={ROAD_TOP - 16}
                    fill={isSelected ? 'var(--aios-accent)' : palette.textPrimary}
                    fontSize="10.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fontWeight="700"
                  >
                    S{sector.sectorNumber} · {sector.shortName}
                  </text>

                  {/* Per-Sector Lane Width & Illumination Strip Below Ribbon */}
                  <text
                    x={sx + 10}
                    y={ROAD_TOP + ROAD_H + 22}
                    fill={palette.textMuted}
                    fontSize="9.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {!showAuthorizedLane
                      ? `0/${declaredCount} lane`
                      : `${exposedCount}/${declaredCount} lane · ${evalRes.litSlotCount}/${sector.evidenceSchema.length} lit`}
                  </text>

                  {/* 5 Mini Illumination Pip Cells directly under each sector in the ribbon */}
                  {sector.evidenceSchema.map((field, slotIdx) => {
                    const slotRec = gate.slots[field.key];
                    const pipColor =
                      slotRec?.status === 'stamped'
                        ? palette.barPassed
                        : slotRec?.status === 'collected_valid'
                          ? palette.barCleared
                          : slotRec?.status === 'collected_invalid'
                            ? palette.barFailed
                            : isDark
                              ? '#334155'
                              : '#cbd5e1';

                    return (
                      <rect
                        key={field.key}
                        x={sx + 10 + slotIdx * 24}
                        y={ROAD_TOP + ROAD_H + 31}
                        width="18"
                        height="5"
                        rx="2"
                        fill={pipColor}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* FLYING FINISH MARKER (Right edge after Sector 05 — no chequered flag) */}
            <g>
              <line
                x1={ROAD_RIGHT + 14}
                y1={ROAD_TOP - 12}
                x2={ROAD_RIGHT + 14}
                y2={ROAD_TOP + ROAD_H + 12}
                stroke={stageFinished ? palette.barPassed : palette.roadBorder}
                strokeWidth="2.5"
              />
              <line
                x1={ROAD_RIGHT + 20}
                y1={ROAD_TOP - 6}
                x2={ROAD_RIGHT + 20}
                y2={ROAD_TOP + ROAD_H + 6}
                stroke={stageFinished ? palette.barPassed : palette.roadBorder}
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <rect
                x={ROAD_RIGHT + 8}
                y={ROAD_TOP - 24}
                width="12"
                height="10"
                rx="1.5"
                fill={stageFinished ? palette.barPassed : '#ef4444'}
              />
              <text
                x={ROAD_RIGHT + 24}
                y={ROAD_TOP - 16}
                fill={stageFinished ? palette.barPassed : palette.textMuted}
                fontSize="9.5"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="700"
              >
                FLYING FINISH
              </text>
            </g>

            {/* TOP-DOWN ORTHOGRAPHIC VEHICLE MARKER (Discrete sector jumps only; never autonomous) */}
            <g transform={`translate(${vehicleX}, ${ROAD_MID_Y})`}>
              <rect
                x="-21"
                y="-11"
                width="42"
                height="22"
                rx="5"
                fill="#000000"
                opacity={isDark ? 0.4 : 0.16}
                transform="translate(1.5, 2)"
              />
              <rect
                x="-20"
                y="-10"
                width="40"
                height="20"
                rx="4.5"
                fill={palette.carBody}
                stroke={
                  currentGate.state === 'failed' || isBlocked
                    ? palette.barFailed
                    : stageFinished
                      ? palette.barPassed
                      : currentGate.state === 'cleared'
                        ? palette.barCleared
                        : palette.laneStrokeCollecting
                }
                strokeWidth="2"
              />
              <rect
                x="5"
                y="-7.5"
                width="6"
                height="15"
                rx="1.5"
                fill={palette.carWindow}
              />
              <rect
                x="-14"
                y="-6.5"
                width="4.5"
                height="13"
                rx="1"
                fill={palette.carWindow}
                opacity="0.85"
              />
              <rect x="18.5" y="-7.5" width="2.5" height="4" rx="1" fill="#fbbf24" />
              <rect x="18.5" y="3.5" width="2.5" height="4" rx="1" fill="#fbbf24" />
              <text
                x="-3"
                y="3"
                textAnchor="middle"
                fill={isDark ? '#0f172a' : '#f8fafc'}
                fontSize="8.5"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="800"
              >
                01
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* 3. BELOW RIBBON — 25-SLOT EVIDENCE ILLUMINATION MATRIX (5 Gates × 5 Typed Fields) */}
      <div
        className={`rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-elevated)] ${cardPadClass}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[var(--aios-text-primary)]">
              25-Slot Evidence Illumination Matrix
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[var(--aios-text-secondary)]">
              {totalLitSlots}/{TOTAL_EVIDENCE_SLOTS} lit
            </span>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-mono text-[var(--aios-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-400/50" />
              unknown
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              valid
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              invalid
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              stamped
            </span>
            <span className="hidden sm:inline tabular-nums">· rev {scopeRevision}</span>
          </div>
        </div>

        {/* Semantic <article> cards with sibling <button> controls — zero nested interactive elements */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          {RALLY_SECTORS.map((sector, idx) => {
            const gate = gates[idx];
            const isSelected = idx === selectedSectorIndex;
            const isStale = isGateEvidenceStale(gate, scopeRevision);
            const evalRes = evaluateSectorChecks(sector, gate.slots);
            const anyPopulated = sector.evidenceSchema.some(
              (f) => gate.slots[f.key]?.status !== 'unknown'
            );

            return (
              <article
                key={sector.id}
                className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-colors ${
                  isStale
                    ? 'border-amber-500/60 bg-amber-500/[0.07]'
                    : isSelected
                      ? 'border-[var(--aios-accent)] bg-[var(--aios-accent-soft)]'
                      : 'border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)]'
                }`}
              >
                <div className="space-y-2">
                  {/* Top Header Button (Selects sector in Roadbook) */}
                  <button
                    type="button"
                    onClick={() => onSelectSector(idx)}
                    className="w-full text-left flex items-center justify-between gap-1 text-[10px] font-mono rounded hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aios-accent)]"
                  >
                    <span className="font-bold text-[var(--aios-text-primary)] truncate">
                      {sector.gateCode} · {sector.shortName}
                    </span>
                    <span
                      className={
                        isStale
                          ? 'text-amber-600 dark:text-amber-400 font-semibold shrink-0'
                          : gate.state === 'passed'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold shrink-0'
                            : evalRes.litSlotCount > 0
                              ? 'text-amber-600 dark:text-amber-400 font-semibold shrink-0'
                              : 'text-[var(--aios-text-muted)] shrink-0'
                      }
                    >
                      {isStale
                        ? `Stale r${gate.stampedScopeRev}`
                        : gate.state === 'passed'
                          ? `5/5 r${gate.stampedScopeRev}`
                          : `${evalRes.litSlotCount}/${sector.evidenceSchema.length}`}
                    </span>
                  </button>

                  {/* 5 Individual Per-Field Illumination Cells */}
                  <div className="space-y-1">
                    {sector.evidenceSchema.map((field) => {
                      const rec = gate.slots[field.key];
                      const status: EvidenceSlotStatus = rec?.status ?? 'unknown';

                      return (
                        <div
                          key={field.key}
                          title={
                            rec?.validationError
                              ? `${field.key}: ${rec.validationError}`
                              : `${field.label} (${field.constraintLabel})`
                          }
                          className={`rounded border px-1.5 py-1 text-[10px] font-mono leading-tight ${getSlotRowClass(
                            status
                          )}`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${getSlotDotClass(
                                  status
                                )}`}
                              />
                              <span className="truncate text-[var(--aios-text-primary)] font-medium">
                                {field.key}
                              </span>
                            </span>
                            <span
                              className={`shrink-0 tabular-nums ${
                                status === 'collected_invalid'
                                  ? 'text-red-600 dark:text-red-400 font-semibold'
                                  : status === 'stamped'
                                    ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                                    : status === 'collected_valid'
                                      ? 'text-amber-700 dark:text-amber-300 font-semibold'
                                      : 'text-[var(--aios-text-muted)]'
                              }`}
                            >
                              {formatSlotValueCompact(rec?.value ?? null)}
                            </span>
                          </div>
                          {status === 'collected_invalid' && rec?.validationError && !isMinimalVerbosity && (
                            <div className="text-[9px] text-red-600 dark:text-red-400 mt-0.5 truncate">
                              {rec.validationError}
                            </div>
                          )}
                          {isDiagnosticVerbosity && rec?.source && (
                            <div className="text-[9px] text-[var(--aios-text-muted)] mt-0.5 truncate">
                              src: {rec.source}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Card Footer: Stamp attribution or honest empty state + sibling stale rerun button */}
                <div className="pt-1 border-t border-[var(--aios-border-subtle)] space-y-1.5">
                  {gate.state === 'passed' && gate.stampedAt ? (
                    <div className="text-[10px] font-mono tabular-nums text-[var(--aios-text-muted)] truncate">
                      {gate.stampedBy} · {gate.stampedAt}
                      {isDiagnosticVerbosity && gate.stampedLaneSnapshot
                        ? ` · lane ${gate.stampedLaneSnapshot.exposedCount}/${gate.stampedLaneSnapshot.declaredCount}`
                        : ''}
                    </div>
                  ) : !anyPopulated ? (
                    <div className="text-[10px] font-mono text-[var(--aios-text-muted)]">
                      No evidence yet
                    </div>
                  ) : (
                    <div className="text-[10px] font-mono text-[var(--aios-text-muted)] truncate">
                      {gate.state === 'cleared'
                        ? 'All 5 valid · awaiting pass'
                        : gate.state === 'failed'
                          ? 'Red-flagged · retry needed'
                          : 'Partial slots collected'}
                    </div>
                  )}

                  {isStale && (
                    <button
                      type="button"
                      onClick={() => onRerunStaleSector(idx)}
                      className="w-full py-1 px-2 rounded text-[10px] font-semibold bg-amber-600 hover:bg-amber-500 text-white transition-colors"
                    >
                      Re-run sector
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
