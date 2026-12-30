import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  Database,
  Flag,
  Layers,
  Lock,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Terminal,
  X,
} from 'lucide-react';
import type { ColorSchemeMode } from '../../shared/uiShellTokens';
import type { UIStyleSheetControls } from '../../shared/uiShellSpec';
import {
  CONTROLLABLE_DIMENSIONS,
  RALLY_SECTORS,
  REQUIRED_ENTITLEMENT,
  TOTAL_EVIDENCE_SLOTS,
  buildSectorBoundedRequest,
  evaluateSectorChecks,
  extractGateEvidenceObject,
  getCurrentSectorIndex,
  getSectorExposedCapabilities,
  getSectorWithheldCapabilities,
  hasStageEntitlement,
  isFlyingFinish,
  isGateEvidenceStale,
  isUpstreamCleared,
  type PersistedStageState,
  type RallySectorSpec,
} from '../../shared/rallyStageSpec';
import {
  acknowledgeIgnoredStageBlock,
  advanceStageScopeRevision,
  failStageGate,
  fetchRallyStageState,
  ingestSectorResponse,
  notifyLeavingRallyStage,
  passStageGate,
  rerunStaleStageSector,
  resetRallyStage,
  retryStageSector,
  runServerSectorProbe,
  simulateStageCheckError,
  updateStageEntitlement,
} from '../lib/rallyStageApi';
import { getSurfaceClasses } from './ShellDrawersAndCanvas';
import {
  CapabilityCorridorBar,
  RallyStageCanvas,
} from './RallyStageCanvas';

type RightPanelTab = 'roadbook' | 'steward' | 'architecture';

interface RallyStageOverlayProps {
  colorScheme: ColorSchemeMode;
  operatorName: string;
  styleControls: UIStyleSheetControls;
  onClose: () => void;
}

function buildEditableDraftJson(sector: RallySectorSpec): string {
  const draft: Record<string, string | number | boolean | string[]> = {};
  for (const field of sector.evidenceSchema) {
    draft[field.key] = field.exampleValue;
  }
  return JSON.stringify(draft, null, 2);
}

function formatSavedTime(iso: string | null): string {
  if (!iso) return 'Not saved yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function RallyStageOverlay({
  colorScheme,
  operatorName,
  styleControls,
  onClose,
}: RallyStageOverlayProps) {
  const [stageState, setStageState] = useState<PersistedStageState | null>(null);
  const [selectedSectorIndex, setSelectedSectorIndex] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<RightPanelTab>('roadbook');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Fail-gate typed reason state
  const [isFailFormOpen, setIsFailFormOpen] = useState(false);
  const [failReasonInput, setFailReasonInput] = useState('');

  // Structured response collector state
  const [isIngestOpen, setIsIngestOpen] = useState(false);
  const [ingestJsonInput, setIngestJsonInput] = useState('');
  const [ingestParseError, setIngestParseError] = useState<string | null>(null);

  // Action budget overflow disclosure state
  const [showStewardOverflow, setShowStewardOverflow] = useState(false);

  const [copiedJson, setCopiedJson] = useState(false);

  const surfaceClass = getSurfaceClasses(styleControls.styleSheet);
  const isCompact = styleControls.whiteSpace <= 3;
  const isSpacious = styleControls.whiteSpace >= 8;
  const isMinimalVerbosity = styleControls.verbosity <= 3;
  const isDiagnosticVerbosity = styleControls.verbosity >= 8;

  const mainPadClass = isCompact ? 'p-3' : isSpacious ? 'p-6' : 'p-4 sm:p-5';
  const mainGapClass = isCompact ? 'space-y-2.5' : isSpacious ? 'space-y-5' : 'space-y-4';
  const panelPadClass = isCompact ? 'p-3' : isSpacious ? 'p-5' : 'p-4';

  // Core chrome controls = 4 header buttons + 5 route buttons + 3 right-panel tabs = 12
  const BASE_CHROME_ACTIONS = 12;
  const secondaryActionBudget = Math.max(
    1,
    styleControls.maxActionsPerScreen - BASE_CHROME_ACTIONS
  );

  // Load authoritative stage state from server disk on mount
  const loadState = useCallback(async () => {
    setIsLoading(true);
    setApiError(null);
    try {
      const snap = await fetchRallyStageState();
      setStageState(snap);
      setSelectedSectorIndex(getCurrentSectorIndex(snap.gates));
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Failed to load persisted stage state from server.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  // Helper to execute authoritative server mutations with error surfacing
  const runMutation = useCallback(
    async (
      fn: () => Promise<PersistedStageState>,
      afterUpdate?: (next: PersistedStageState) => void
    ) => {
      setIsMutating(true);
      setApiError(null);
      try {
        const next = await fn();
        setStageState(next);
        if (afterUpdate) afterUpdate(next);
      } catch (err) {
        setApiError(
          err instanceof Error ? err.message : 'Server rejected stage update.'
        );
      } finally {
        setIsMutating(false);
      }
    },
    []
  );

  const currentSectorIndex = useMemo(
    () => (stageState ? getCurrentSectorIndex(stageState.gates) : 0),
    [stageState]
  );

  const currentGate = stageState ? stageState.gates[currentSectorIndex] : null;
  const currentSector = RALLY_SECTORS[currentSectorIndex];

  const passedCount = useMemo(
    () => (stageState ? stageState.gates.filter((g) => g.state === 'passed').length : 0),
    [stageState]
  );

  const totalLitSlots = useMemo(() => {
    if (!stageState) return 0;
    return RALLY_SECTORS.reduce((acc, sector, idx) => {
      return acc + evaluateSectorChecks(sector, stageState.gates[idx].slots).litSlotCount;
    }, 0);
  }, [stageState]);

  const stageComplete = useMemo(
    () => (stageState ? isFlyingFinish(stageState.gates) : false),
    [stageState]
  );

  const staleSectorIndices = useMemo(() => {
    if (!stageState) return [];
    return stageState.gates
      .map((g, idx) => (isGateEvidenceStale(g, stageState.scopeRevision) ? idx : -1))
      .filter((idx) => idx !== -1);
  }, [stageState]);

  const erroredSectorIndex = useMemo(
    () => (stageState ? stageState.gates.findIndex((g) => g.checkError !== null) : -1),
    [stageState]
  );

  const isEntitled = stageState ? hasStageEntitlement(stageState) : true;
  const hasIgnoredBlock = Boolean(
    stageState &&
      stageState.ignoredUndecidedGateIndex !== null &&
      stageState.gates[stageState.ignoredUndecidedGateIndex]?.state === 'cleared'
  );
  const hasStaleBlock = staleSectorIndices.length > 0;
  const hasCheckErrorBlock = erroredSectorIndex !== -1;
  const hasFailedRedFlag = currentGate?.state === 'failed';
  const isStageBlocked =
    !isEntitled ||
    hasIgnoredBlock ||
    hasStaleBlock ||
    hasCheckErrorBlock ||
    hasFailedRedFlag;

  const canPassOrFailCurrent = Boolean(
    stageState &&
      !isMutating &&
      currentGate?.state === 'cleared' &&
      isEntitled &&
      !hasIgnoredBlock &&
      !hasStaleBlock &&
      !hasCheckErrorBlock
  );

  const inspectedSector = RALLY_SECTORS[selectedSectorIndex];
  const inspectedGate = stageState ? stageState.gates[selectedSectorIndex] : null;
  const inspectedUpstreamReady = stageState
    ? isUpstreamCleared(stageState.gates, selectedSectorIndex)
    : false;

  const inspectedExposedCaps = useMemo(
    () => getSectorExposedCapabilities(inspectedSector),
    [inspectedSector]
  );

  const inspectedWithheldCaps = useMemo(() => {
    if (!inspectedUpstreamReady) {
      return inspectedSector.declaredCapabilities;
    }
    return getSectorWithheldCapabilities(inspectedSector);
  }, [inspectedSector, inspectedUpstreamReady]);

  const boundedRequest = useMemo(() => {
    if (!stageState) return null;
    return buildSectorBoundedRequest(stageState, selectedSectorIndex);
  }, [stageState, selectedSectorIndex]);

  const upstreamPassedGates = useMemo(() => {
    if (!stageState) return [];
    return RALLY_SECTORS.slice(0, selectedSectorIndex)
      .map((s, idx) => ({ sector: s, gate: stageState.gates[idx] }))
      .filter((entry) => entry.gate.state === 'passed');
  }, [stageState, selectedSectorIndex]);

  const retainedUpstreamList = useMemo(() => {
    if (!stageState) return [];
    return RALLY_SECTORS.slice(0, currentSectorIndex)
      .filter((_, idx) => stageState.gates[idx].state === 'passed')
      .map((s) => `${s.gateCode} (${s.shortName})`);
  }, [stageState, currentSectorIndex]);

  // Handlers wired to authoritative server API
  const handleRunLiveProbe = (sectorIdx: number) => {
    void runMutation(
      () => runServerSectorProbe(sectorIdx, operatorName),
      () => setSelectedSectorIndex(sectorIdx)
    );
  };

  const handleSubmitStructuredIngest = () => {
    setIngestParseError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(ingestJsonInput);
    } catch (err) {
      setIngestParseError(
        err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON syntax.'
      );
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setIngestParseError('Payload must be a JSON object mapping slot keys to values.');
      return;
    }
    void runMutation(
      () =>
        ingestSectorResponse(
          selectedSectorIndex,
          parsed as Record<string, unknown>,
          operatorName
        ),
      () => {
        setIngestParseError(null);
      }
    );
  };

  const handlePassGate = () => {
    if (!canPassOrFailCurrent) return;
    const idx = currentSectorIndex;
    void runMutation(
      () => passStageGate(idx, operatorName),
      () => {
        setIsFailFormOpen(false);
        setFailReasonInput('');
        setIsIngestOpen(false);
        setIngestJsonInput('');
        setSelectedSectorIndex(Math.min(idx + 1, RALLY_SECTORS.length - 1));
      }
    );
  };

  const handleConfirmRedFlag = () => {
    const trimmed = failReasonInput.trim();
    if (!canPassOrFailCurrent || !trimmed) return;
    const idx = currentSectorIndex;
    void runMutation(
      () => failStageGate(idx, trimmed, operatorName),
      () => {
        setIsFailFormOpen(false);
        setFailReasonInput('');
        setSelectedSectorIndex(idx);
      }
    );
  };

  const handleRetrySectorChecks = (targetIdx: number) => {
    void runMutation(
      () => retryStageSector(targetIdx, operatorName),
      () => setSelectedSectorIndex(targetIdx)
    );
  };

  const handleRerunStaleSector = (targetIdx: number) => {
    void runMutation(
      () => rerunStaleStageSector(targetIdx, operatorName),
      () => {
        setSelectedSectorIndex(targetIdx);
        setIsIngestOpen(false);
        setIngestJsonInput('');
      }
    );
  };

  const handleResetStage = () => {
    void runMutation(
      () => resetRallyStage(operatorName),
      () => {
        setSelectedSectorIndex(0);
        setIsFailFormOpen(false);
        setFailReasonInput('');
        setIsIngestOpen(false);
        setIngestJsonInput('');
      }
    );
  };

  const handleCloseStage = () => {
    void notifyLeavingRallyStage();
    onClose();
  };

  const handleCopyAsJson = async () => {
    if (!boundedRequest) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(boundedRequest, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setApiError('Clipboard copy was blocked by the browser frame.');
    }
  };

  // Steward condition verification actions (strictly governed by maxActionsPerScreen)
  const stewardConditionControls = [
    {
      id: 'sim_check_error',
      label: 'Trigger check error (locks gate)',
      onClick: () =>
        void runMutation(
          () => simulateStageCheckError(operatorName),
          (next) => {
            setSelectedSectorIndex(getCurrentSectorIndex(next.gates));
            setIsFailFormOpen(false);
          }
        ),
    },
    {
      id: 'advance_scope_rev',
      label: 'Advance scope rev (stale evidence)',
      onClick: () => void runMutation(() => advanceStageScopeRevision(operatorName)),
    },
    {
      id: 'revoke_entitlement',
      label: 'Revoke entitlement (test 403)',
      onClick: () =>
        void runMutation(
          () => updateStageEntitlement(false, operatorName),
          () => setIsFailFormOpen(false)
        ),
    },
    {
      id: 'record_ignored_exit',
      label: 'Simulate ignored cleared gate',
      onClick: () =>
        void (async () => {
          setIsMutating(true);
          setApiError(null);
          try {
            await notifyLeavingRallyStage();
            const refreshed = await fetchRallyStageState();
            setStageState(refreshed);
            if (refreshed.ignoredUndecidedGateIndex === null) {
              setApiError(
                'No gate is currently cleared awaiting a decision. Collect all 5 valid slots on a sector first so the gate enters cleared state.'
              );
            }
          } catch (err) {
            setApiError(err instanceof Error ? err.message : 'Failed to record exit.');
          } finally {
            setIsMutating(false);
          }
        })(),
    },
  ];

  // Enforce maxActionsPerScreen strictly on secondary Steward controls
  const visibleStewardControls = showStewardOverflow
    ? stewardConditionControls
    : stewardConditionControls.slice(0, Math.min(stewardConditionControls.length, secondaryActionBudget));
  const hiddenStewardCount = Math.max(
    0,
    stewardConditionControls.length - visibleStewardControls.length
  );

  return (
    <div className={`fixed inset-0 z-40 pb-24 flex flex-col ${surfaceClass}`}>
      {/* TOP BAR: Stage name, "X/5 gates passed", Pass gate / Fail gate, Reset stage, Close */}
      <header className="px-4 sm:px-6 py-3 border-b border-[var(--aios-border-subtle)] flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-[var(--aios-text-primary)] font-display tracking-tight whitespace-nowrap truncate">
            {stageState?.stageName ?? 'Cloudflare OS Local Stage'}
          </h1>
          <span aria-hidden="true" className="text-[var(--aios-text-muted)]">
            ·
          </span>
          <span className="text-xs font-mono tabular-nums text-[var(--aios-text-secondary)] whitespace-nowrap">
            {passedCount}/{RALLY_SECTORS.length} gates passed
          </span>
          <span aria-hidden="true" className="text-[var(--aios-text-muted)] hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline text-xs font-mono tabular-nums text-[var(--aios-text-muted)] whitespace-nowrap">
            {totalLitSlots}/{TOTAL_EVIDENCE_SLOTS} slots lit
          </span>
          {hasFailedRedFlag && (
            <>
              <span aria-hidden="true" className="text-[var(--aios-text-muted)]">
                ·
              </span>
              <span className="text-xs font-mono font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                Red flag
              </span>
            </>
          )}
          {stageComplete && !hasStaleBlock && (
            <>
              <span aria-hidden="true" className="text-[var(--aios-text-muted)]">
                ·
              </span>
              <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                Flying finish
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            disabled={!canPassOrFailCurrent}
            onClick={handlePassGate}
            title={
              canPassOrFailCurrent
                ? `Pass ${currentSector.gateCode} and stamp validated slots`
                : 'Collect all 5 schema-valid evidence slots to clear this gate first'
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            Pass gate
          </button>

          <button
            type="button"
            disabled={!canPassOrFailCurrent}
            onClick={() => setIsFailFormOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Flag className="w-3.5 h-3.5" />
            Fail gate
          </button>

          <button
            type="button"
            disabled={isMutating || !stageState}
            onClick={handleResetStage}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] disabled:opacity-50 text-[var(--aios-text-primary)] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset stage
          </button>

          <button
            type="button"
            onClick={handleCloseStage}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] text-[var(--aios-text-primary)] transition-colors whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            Close
          </button>
        </div>
      </header>

      {/* EXPLICIT SERVER / PERSISTENCE ERROR BANNER (Never swallowed silently) */}
      {apiError && (
        <div
          role="alert"
          className="px-4 sm:px-6 py-2.5 bg-red-500/12 border-b border-red-500/40 flex items-center justify-between gap-3 text-xs text-red-700 dark:text-red-300 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertOctagon className="w-4 h-4 shrink-0" />
            <span className="truncate font-medium">{apiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setApiError(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* LOADING STATE */}
      {isLoading || !stageState || !currentGate || !inspectedGate ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 gap-3 text-xs font-mono text-[var(--aios-text-muted)]">
          <RefreshCw className="w-5 h-5 animate-spin" />
          <span>Loading persisted stage ledger from server...</span>
          {apiError && (
            <button
              type="button"
              onClick={() => void loadState()}
              className="px-3.5 py-2 rounded-lg text-xs font-bold aios-accent-button"
            >
              Retry load
            </button>
          )}
        </div>
      ) : !isEntitled ? (
        /* DENIED STATE: Real server-checked entitlement block (zero upgrade or purchase language) */
        <div className="flex-1 min-h-0 flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-elevated)] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
              <Lock className="w-5 h-5 shrink-0" />
              <h2 className="text-base font-bold font-display text-[var(--aios-text-primary)]">
                Stage access denied — entitlement required
              </h2>
            </div>

            <p className="text-sm text-[var(--aios-text-secondary)] leading-relaxed">
              Your current operator profile does not hold the required authorization to run{' '}
              <strong className="text-[var(--aios-text-primary)]">{stageState.stageName}</strong>.
              All five gates remain locked and server mutations return HTTP 403 until this role is
              assigned.
            </p>

            <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3.5 space-y-1.5 font-mono text-xs">
              <div className="text-[var(--aios-text-muted)]">Missing requirement</div>
              <div className="font-bold text-[var(--aios-text-primary)]">
                {REQUIRED_ENTITLEMENT}
              </div>
              <div className="text-[11px] text-[var(--aios-text-muted)] pt-1">
                Active operator entitlements:{' '}
                {stageState.operatorEntitlements.length > 0
                  ? stageState.operatorEntitlements.join(', ')
                  : 'none'}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseStage}
                className="px-4 py-2 rounded-lg text-xs font-semibold aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] text-[var(--aios-text-primary)]"
              >
                Close stage
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={() =>
                  void runMutation(() => updateStageEntitlement(true, operatorName))
                }
                className="px-4 py-2 rounded-lg text-xs font-bold aios-accent-button disabled:opacity-50"
              >
                Restore operator entitlement
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* MAIN WORKSPACE: CENTER STAGE + RIGHT PANEL (Roadbook / Steward / Architecture) */
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* CENTER COLUMN */}
          <main
            className={`lg:col-span-7 xl:col-span-8 min-h-0 overflow-y-auto ${mainPadClass} ${mainGapClass} border-b lg:border-b-0 lg:border-r border-[var(--aios-border-subtle)]`}
          >
            {/* IGNORED GATE DECISION BLOCKING BANNER */}
            {hasIgnoredBlock && stageState.ignoredUndecidedGateIndex !== null && (
              <div className="rounded-xl border border-amber-500/50 bg-amber-500/[0.08] p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>
                      Gate {RALLY_SECTORS[stageState.ignoredUndecidedGateIndex].gateCode} left
                      undecided — stage blocked
                    </span>
                  </div>
                  <p className="text-xs text-[var(--aios-text-secondary)] leading-relaxed">
                    You navigated away at {stageState.ignoredAt} while Gate{' '}
                    <span className="font-mono font-semibold">
                      {RALLY_SECTORS[stageState.ignoredUndecidedGateIndex].gateCode} (
                      {RALLY_SECTORS[stageState.ignoredUndecidedGateIndex].shortName})
                    </span>{' '}
                    was cleared and awaiting a decision. Nothing advances on silence: the gate
                    remains <strong className="text-[var(--aios-text-primary)]">cleared</strong> and
                    halted until you explicitly pass or fail it.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => {
                    const idx = stageState.ignoredUndecidedGateIndex ?? currentSectorIndex;
                    void runMutation(
                      () => acknowledgeIgnoredStageBlock(),
                      () => {
                        setSelectedSectorIndex(idx);
                        setActiveTab('roadbook');
                      }
                    );
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white whitespace-nowrap shrink-0"
                >
                  Review &amp; decide gate
                </button>
              </div>
            )}

            {/* CHECK ERROR BANNER (Gate stays locked) */}
            {hasCheckErrorBlock && erroredSectorIndex !== -1 && (
              <div className="rounded-xl border border-red-500/50 bg-red-500/[0.08] p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-300">
                    <AlertOctagon className="w-4 h-4 shrink-0" />
                    <span>
                      Gate check failed to run on {RALLY_SECTORS[erroredSectorIndex].gateCode} —
                      gate remains locked
                    </span>
                  </div>
                  <p className="text-xs text-[var(--aios-text-secondary)] leading-relaxed">
                    Failed check:{' '}
                    <span className="font-mono font-semibold text-[var(--aios-text-primary)]">
                      {stageState.gates[erroredSectorIndex].checkError?.checkId}
                    </span>{' '}
                    — {stageState.gates[erroredSectorIndex].checkError?.detail}. Gate{' '}
                    {RALLY_SECTORS[erroredSectorIndex].gateCode} stays{' '}
                    <strong className="text-[var(--aios-text-primary)]">locked</strong> until the
                    check error is cleared and all 5 slots validate.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => handleRetrySectorChecks(erroredSectorIndex)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Clear error &amp; re-collect
                </button>
              </div>
            )}

            {/* STALE EVIDENCE BANNER */}
            {hasStaleBlock && (
              <div className="rounded-xl border border-amber-500/50 bg-amber-500/[0.08] p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>
                      Stale evidence detected — authority scope advanced to rev{' '}
                      {stageState.scopeRevision}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--aios-text-secondary)] leading-relaxed">
                    Stamped evidence for{' '}
                    <span className="font-mono font-semibold text-[var(--aios-text-primary)]">
                      {staleSectorIndices.map((i) => RALLY_SECTORS[i].gateCode).join(', ')}
                    </span>{' '}
                    was recorded under an older authority scope revision. Re-run from the earliest
                    stale sector before advancing further.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => handleRerunStaleSector(staleSectorIndices[0])}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Re-run from {RALLY_SECTORS[staleSectorIndices[0]].gateCode}
                </button>
              </div>
            )}

            {/* RED FLAG (FAILED GATE) SUMMARY BANNER */}
            {hasFailedRedFlag && (
              <div className="rounded-xl border border-red-500/50 bg-red-500/[0.08] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-300">
                      <Flag className="w-4 h-4 shrink-0" />
                      <span>
                        Stage red-flagged at {currentSector.gateCode} · {currentSector.shortName}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--aios-text-secondary)]">
                      Recorded steward reason:{' '}
                      <strong className="text-[var(--aios-text-primary)]">
                        &ldquo;{currentGate.failReason}&rdquo;
                      </strong>{' '}
                      ({currentGate.failedAt})
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => handleRetrySectorChecks(currentSectorIndex)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold aios-accent-button whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Retry {currentSector.gateCode}
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={handleResetStage}
                      className="px-3 py-2 rounded-lg text-xs font-semibold aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] text-[var(--aios-text-primary)] whitespace-nowrap"
                    >
                      Reset stage
                    </button>
                  </div>
                </div>

                {!isMinimalVerbosity && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2.5 border-t border-red-500/25 text-[11px]">
                    <div>
                      <div className="font-bold text-[var(--aios-text-primary)]">Retained</div>
                      <div className="text-[var(--aios-text-secondary)] mt-0.5">
                        {retainedUpstreamList.length > 0
                          ? `Stamped evidence for ${retainedUpstreamList.join(', ')} and the Steward ledger.`
                          : 'Steward ledger history only (no upstream gates stamped yet).'}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-[var(--aios-text-primary)]">Discarded</div>
                      <div className="text-[var(--aios-text-secondary)] mt-0.5">
                        Pending {currentSector.gateCode} slot readings cleared on retry; downstream
                        gates stay locked.
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-[var(--aios-text-primary)]">Retry cost</div>
                      <div className="text-[var(--aios-text-secondary)] mt-0.5">
                        {currentSector.retryCostNote}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* FLYING FINISH BANNER */}
            {stageComplete && !hasStaleBlock && (
              <div className="rounded-xl border border-emerald-500/45 bg-emerald-500/[0.08] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Flying finish — all 5/5 gates passed &amp; 25/25 evidence slots stamped (rev{' '}
                    {stageState.scopeRevision})
                  </div>
                  <p className="text-xs text-[var(--aios-text-secondary)]">
                    Local Cloudflare OS installation is validated and all five evidence stamps are
                    persisted in the server Steward ledger (Run #{stageState.runNumber}).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={handleResetStage}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] text-[var(--aios-text-primary)] whitespace-nowrap"
                >
                  Run stage again
                </button>
              </div>
            )}

            {/* INLINE FAIL-GATE CONSEQUENCE & TYPED REASON PANEL */}
            {isFailFormOpen && canPassOrFailCurrent && (
              <div className="rounded-xl border border-red-500/50 bg-[var(--aios-surface-elevated)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold text-red-600 dark:text-red-400">
                    Red-flag Gate {currentSector.gateCode} · {currentSector.shortName}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setIsFailFormOpen(false);
                      setFailReasonInput('');
                    }}
                    className="text-xs text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)]"
                  >
                    Cancel
                  </button>
                </div>

                {/* Consequence copy shown BEFORE reason input */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 text-[11px]">
                  <div>
                    <div className="font-bold text-[var(--aios-text-primary)]">What is retained</div>
                    <p className="text-[var(--aios-text-secondary)] mt-0.5 leading-snug">
                      {retainedUpstreamList.length > 0
                        ? `Passed evidence stamps (${retainedUpstreamList.join(', ')}) and full Steward ledger.`
                        : 'Your Steward ledger history remains; no upstream evidence stamps exist yet.'}
                    </p>
                  </div>
                  <div>
                    <div className="font-bold text-[var(--aios-text-primary)]">What is discarded</div>
                    <p className="text-[var(--aios-text-secondary)] mt-0.5 leading-snug">
                      Current {currentSector.gateCode} clearance is halted; downstream sectors stay
                      locked.
                    </p>
                  </div>
                  <div>
                    <div className="font-bold text-[var(--aios-text-primary)]">What a retry costs</div>
                    <p className="text-[var(--aios-text-secondary)] mt-0.5 leading-snug">
                      {currentSector.retryCostNote}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="fail-gate-reason"
                    className="block text-xs font-semibold text-[var(--aios-text-primary)]"
                  >
                    Reason for red flag (required)
                  </label>
                  <textarea
                    id="fail-gate-reason"
                    rows={2}
                    value={failReasonInput}
                    onChange={(e) => setFailReasonInput(e.target.value)}
                    placeholder={`State why Gate ${currentSector.gateCode} (${currentSector.shortName}) failed...`}
                    className="w-full px-3 py-2 rounded-lg text-xs bg-[var(--aios-surface-subtle)] border border-[var(--aios-border-subtle)] text-[var(--aios-text-primary)] placeholder:text-[var(--aios-text-muted)] focus:outline-none focus:border-red-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFailFormOpen(false);
                      setFailReasonInput('');
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] text-[var(--aios-text-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={failReasonInput.trim().length === 0 || isMutating}
                    onClick={handleConfirmRedFlag}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white"
                  >
                    Confirm red flag
                  </button>
                </div>
              </div>
            )}

            {/* ROUTE STRIP + ORTHOGRAPHIC STAGE RIBBON + 25-SLOT ILLUMINATION MATRIX */}
            <RallyStageCanvas
              gates={stageState.gates}
              scopeRevision={stageState.scopeRevision}
              currentSectorIndex={currentSectorIndex}
              selectedSectorIndex={selectedSectorIndex}
              colorScheme={colorScheme}
              styleControls={styleControls}
              isBlocked={isStageBlocked}
              onSelectSector={(idx) => {
                setSelectedSectorIndex(idx);
                setIngestParseError(null);
              }}
              onRerunStaleSector={handleRerunStaleSector}
            />
          </main>

          {/* RIGHT PANEL: Max 3 Tabs — Roadbook (default), Steward, Architecture */}
          <aside className="lg:col-span-5 xl:col-span-4 min-h-0 flex flex-col bg-[var(--aios-surface-elevated)]">
            <div className="px-4 py-2.5 border-b border-[var(--aios-border-subtle)] flex items-center justify-between gap-2 shrink-0">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--aios-surface-subtle)] border border-[var(--aios-border-subtle)]">
                <button
                  type="button"
                  onClick={() => setActiveTab('roadbook')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'roadbook'
                      ? 'bg-[var(--aios-accent)] text-[var(--aios-accent-contrast)]'
                      : 'text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Roadbook
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('steward')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'steward'
                      ? 'bg-[var(--aios-accent)] text-[var(--aios-accent-contrast)]'
                      : 'text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Steward
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('architecture')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'architecture'
                      ? 'bg-[var(--aios-accent)] text-[var(--aios-accent-contrast)]'
                      : 'text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Architecture
                </button>
              </div>
              {isDiagnosticVerbosity && (
                <span className="text-[10px] font-mono tabular-nums text-[var(--aios-text-muted)]">
                  cap {styleControls.maxActionsPerScreen}
                </span>
              )}
            </div>

            <div className={`flex-1 min-h-0 overflow-y-auto ${panelPadClass} ${mainGapClass}`}>
              {/* TAB 1: ROADBOOK (Pace notes + real evidence slot collection) */}
              {activeTab === 'roadbook' && (
                <>
                  {/* Sector Header */}
                  <div className="pb-3 border-b border-[var(--aios-border-subtle)] space-y-1">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="font-bold text-[var(--aios-accent)]">
                        SECTOR {inspectedSector.sectorNumber} · {inspectedSector.gateCode}
                      </span>
                      <span className="text-[var(--aios-text-muted)]">
                        scope rev {stageState.scopeRevision} · Run #{stageState.runNumber}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                      {inspectedSector.title}
                    </h2>
                    {!isMinimalVerbosity && (
                      <p className="text-xs font-mono text-[var(--aios-text-muted)]">
                        {inspectedSector.paceNoteCallout}
                      </p>
                    )}
                  </div>

                  {/* UPSTREAM LOCKED EMPTY STATE */}
                  {!inspectedUpstreamReady ? (
                    <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-4 space-y-3">
                      <div className="text-xs font-bold text-[var(--aios-text-primary)]">
                        No pace notes issued for Sector {inspectedSector.sectorNumber} yet
                      </div>
                      <p className="text-xs text-[var(--aios-text-secondary)] leading-relaxed">
                        Gate {inspectedSector.gateCode} ({inspectedSector.shortName}) is locked
                        upstream. The gate controller withholds this sector&apos;s instructions and
                        capabilities until Sector {currentSector.sectorNumber} (
                        {currentSector.shortName}) is passed.
                      </p>

                      <CapabilityCorridorBar
                        exposedCount={0}
                        declaredCount={inspectedSector.declaredCapabilities.length}
                        isLocked
                      />

                      <button
                        type="button"
                        onClick={() => setSelectedSectorIndex(currentSectorIndex)}
                        className="px-3.5 py-2 rounded-lg text-xs font-bold aios-accent-button"
                      >
                        Go to current sector ({currentSector.gateCode})
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4 font-mono text-xs">
                      {/* 0. LIVE EVIDENCE COLLECTION & PER-SLOT VALIDATION */}
                      <section className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans text-[11px] font-bold text-[var(--aios-text-primary)]">
                            Evidence slots ({evaluateSectorChecks(inspectedSector, inspectedGate.slots).litSlotCount}/
                            {inspectedSector.evidenceSchema.length} valid)
                          </span>
                          <span className="text-[10px] text-[var(--aios-text-muted)]">
                            {inspectedGate.state === 'passed'
                              ? 'Stamped & immutable'
                              : inspectedGate.state === 'cleared'
                                ? 'Ready for Pass gate'
                                : 'Collect valid values to clear'}
                          </span>
                        </div>

                        {/* 5 Typed Slot Status Rows */}
                        <div className="space-y-1.5 text-[11px]">
                          {inspectedSector.evidenceSchema.map((field) => {
                            const rec = inspectedGate.slots[field.key];
                            const status = rec?.status ?? 'unknown';
                            return (
                              <div
                                key={field.key}
                                className="rounded border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-elevated)] px-2.5 py-1.5 space-y-0.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[var(--aios-text-primary)]">
                                    {field.key}
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold ${
                                      status === 'stamped'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : status === 'collected_valid'
                                          ? 'text-amber-600 dark:text-amber-400'
                                          : status === 'collected_invalid'
                                            ? 'text-red-600 dark:text-red-400'
                                            : 'text-[var(--aios-text-muted)]'
                                    }`}
                                  >
                                    {status === 'unknown'
                                      ? 'unknown'
                                      : Array.isArray(rec.value)
                                        ? rec.value.join(', ')
                                        : String(rec.value)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--aios-text-muted)]">
                                  <span>rule: {field.constraintLabel}</span>
                                  {rec?.source && <span>via {rec.source}</span>}
                                </div>
                                {rec?.validationError && (
                                  <div className="text-[10px] text-red-600 dark:text-red-400">
                                    Invalid: {rec.validationError}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Real Collection Controls (available while sector is not yet passed) */}
                        {inspectedGate.state !== 'passed' && !inspectedGate.checkError && (
                          <div className="space-y-2.5 pt-1 border-t border-[var(--aios-border-subtle)]">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={isMutating || inspectedGate.state === 'failed'}
                                onClick={() => handleRunLiveProbe(selectedSectorIndex)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-sans font-bold aios-accent-button disabled:opacity-45"
                              >
                                <Radio className="w-3.5 h-3.5" />
                                Run live host probe
                              </button>
                              <button
                                type="button"
                                disabled={isMutating || inspectedGate.state === 'failed'}
                                onClick={() => {
                                  setIsIngestOpen((prev) => !prev);
                                  setIngestParseError(null);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-sans font-semibold aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] disabled:opacity-45 text-[var(--aios-text-primary)]"
                              >
                                <Terminal className="w-3.5 h-3.5" />
                                {isIngestOpen ? 'Hide JSON collector' : 'Ingest structured JSON'}
                              </button>
                            </div>

                            {isIngestOpen && (
                              <div className="space-y-2 rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-elevated)] p-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <label
                                    htmlFor="structured-slot-json"
                                    className="font-sans text-[11px] font-bold text-[var(--aios-text-primary)]"
                                  >
                                    Structured response JSON (partial or complete)
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIngestJsonInput(buildEditableDraftJson(inspectedSector));
                                      setIngestParseError(null);
                                    }}
                                    className="font-sans text-[10px] font-semibold text-[var(--aios-accent)] hover:underline"
                                  >
                                    Load editable draft
                                  </button>
                                </div>
                                <textarea
                                  id="structured-slot-json"
                                  rows={6}
                                  value={ingestJsonInput}
                                  onChange={(e) => setIngestJsonInput(e.target.value)}
                                  placeholder={`{\n  "${inspectedSector.evidenceSchema[0].key}": ${JSON.stringify(
                                    inspectedSector.evidenceSchema[0].exampleValue
                                  )}\n}`}
                                  className="w-full p-2 rounded border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[11px] font-mono text-[var(--aios-text-primary)] focus:outline-none focus:border-[var(--aios-accent)]"
                                />
                                {ingestParseError && (
                                  <div className="text-[10px] text-red-600 dark:text-red-400">
                                    {ingestParseError}
                                  </div>
                                )}
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-sans text-[10px] text-[var(--aios-text-muted)]">
                                    Omit any key to leave its cell unlit; invalid values flag red.
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isMutating || ingestJsonInput.trim().length === 0}
                                    onClick={handleSubmitStructuredIngest}
                                    className="px-3 py-1.5 rounded-lg text-[11px] font-sans font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white whitespace-nowrap"
                                  >
                                    Validate &amp; collect
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </section>

                      {/* 1. AUTHORITY SCOPE */}
                      <section className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-sans font-bold text-[var(--aios-text-primary)]">
                            Authority scope
                          </span>
                          <span className="font-semibold text-[var(--aios-accent)]">
                            {inspectedSector.authority.scopeId}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-2 text-[11px]">
                          <div className="text-[var(--aios-text-secondary)]">
                            {inspectedSector.authority.summary}
                          </div>
                          {!isMinimalVerbosity && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 border-t border-[var(--aios-border-subtle)]">
                              <div className="space-y-1">
                                <div className="font-bold text-emerald-700 dark:text-emerald-400">
                                  Permitted
                                </div>
                                {inspectedSector.authority.permitted.map((item, i) => (
                                  <div key={i} className="text-[var(--aios-text-secondary)]">
                                    + {item}
                                  </div>
                                ))}
                              </div>
                              <div className="space-y-1">
                                <div className="font-bold text-red-700 dark:text-red-400">
                                  Denied
                                </div>
                                {inspectedSector.authority.denied.map((item, i) => (
                                  <div key={i} className="text-[var(--aios-text-secondary)]">
                                    - {item}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </section>

                      {/* 2. PER-SECTOR CAPABILITY CORRIDOR & EXPOSED / WITHHELD LISTS */}
                      <section className="space-y-2.5">
                        <div className="font-sans text-[11px] font-bold text-[var(--aios-text-primary)]">
                          Capability corridor &amp; withheld shoulder (this sector&apos;s declared scope)
                        </div>

                        <CapabilityCorridorBar
                          exposedCount={
                            inspectedGate.state === 'passed' && inspectedGate.stampedLaneSnapshot
                              ? inspectedGate.stampedLaneSnapshot.exposedCount
                              : inspectedExposedCaps.length
                          }
                          declaredCount={
                            inspectedGate.state === 'passed' && inspectedGate.stampedLaneSnapshot
                              ? inspectedGate.stampedLaneSnapshot.declaredCount
                              : inspectedSector.declaredCapabilities.length
                          }
                        />

                        <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-2.5 text-[11px]">
                          <div className="space-y-1.5">
                            <div className="font-bold text-[var(--aios-text-primary)]">
                              Exposed capabilities ({inspectedExposedCaps.length} of{' '}
                              {inspectedSector.declaredCapabilities.length})
                            </div>
                            {inspectedExposedCaps.map((cap) => (
                              <div
                                key={cap.name}
                                className="rounded border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-elevated)] px-2.5 py-1.5"
                              >
                                <div className="font-bold text-[var(--aios-accent)]">
                                  {cap.name}()
                                </div>
                                {!isMinimalVerbosity && (
                                  <div className="text-[var(--aios-text-secondary)] mt-0.5 leading-snug">
                                    {cap.description}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          <div className="pt-2 border-t border-[var(--aios-border-subtle)] space-y-1">
                            <div className="font-bold text-[var(--aios-text-muted)]">
                              Withheld from this sector ({inspectedWithheldCaps.length} of{' '}
                              {inspectedSector.declaredCapabilities.length})
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {inspectedWithheldCaps.map((cap) => (
                                <span
                                  key={cap.name}
                                  className="px-2 py-0.5 rounded border border-[var(--aios-border-subtle)] text-[10px] text-[var(--aios-text-muted)] line-through decoration-slate-500/60"
                                >
                                  {cap.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </section>

                      {/* 3. INSTRUCTIONS (Pace notes syntax) */}
                      <section className="space-y-1.5">
                        <div className="font-sans text-[11px] font-bold text-[var(--aios-text-primary)]">
                          Instructions
                        </div>
                        <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-1.5 text-[11px] text-[var(--aios-text-secondary)]">
                          {inspectedSector.instructions.map((line, i) => (
                            <div key={i} className="leading-snug">
                              <span className="font-bold text-[var(--aios-text-primary)]">
                                0{i + 1}.
                              </span>{' '}
                              {line}
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* 4. CONTEXT FROM UPSTREAM PASSED GATES */}
                      <section className="space-y-1.5">
                        <div className="font-sans text-[11px] font-bold text-[var(--aios-text-primary)]">
                          Context carried forward
                        </div>
                        <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-2 text-[11px]">
                          {!isMinimalVerbosity &&
                            inspectedSector.contextNotes.map((note, i) => (
                              <div key={i} className="text-[var(--aios-text-secondary)]">
                                &gt; {note}
                              </div>
                            ))}

                          {upstreamPassedGates.length > 0 ? (
                            <div className="pt-2 border-t border-[var(--aios-border-subtle)] space-y-1.5">
                              <div className="font-bold text-emerald-700 dark:text-emerald-400">
                                Upstream stamped evidence ({upstreamPassedGates.length})
                              </div>
                              {upstreamPassedGates.map(({ sector, gate }) => (
                                <div
                                  key={sector.id}
                                  className="text-[var(--aios-text-secondary)] leading-snug"
                                >
                                  <span className="font-bold text-[var(--aios-text-primary)]">
                                    {sector.gateCode}:
                                  </span>{' '}
                                  {gate.evidenceSummary ??
                                    JSON.stringify(extractGateEvidenceObject(gate))}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="pt-1 text-[var(--aios-text-muted)]">
                              No upstream stamped evidence yet (first sector).
                            </div>
                          )}
                        </div>
                      </section>

                      {/* 5. BOUNDED REQUEST PREVIEW (Strictly labelled + Copy as JSON) */}
                      {boundedRequest && (
                        <section className="space-y-1.5 pt-2 border-t border-[var(--aios-border-subtle)]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-[11px] font-bold text-[var(--aios-text-primary)]">
                              Bounded Request Preview (Responses API)
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyAsJson()}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-sans font-semibold aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] text-[var(--aios-text-primary)]"
                            >
                              {copiedJson ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  Copied JSON
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  Copy as JSON
                                </>
                              )}
                            </button>
                          </div>

                          <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-2 text-[11px]">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--aios-text-muted)]">
                              <span>{boundedRequest.endpoint}</span>
                              <span>
                                model={boundedRequest.model} · tools={boundedRequest.tools.length}/
                                {inspectedSector.declaredCapabilities.length} · strict=true
                              </span>
                            </div>
                            <div className="text-[var(--aios-text-secondary)]">
                              Proposed call:{' '}
                              <span className="font-bold text-[var(--aios-text-primary)]">
                                {inspectedSector.proposedNextCall.toolName}
                              </span>{' '}
                              ({JSON.stringify(inspectedSector.proposedNextCall.arguments)})
                            </div>
                          </div>
                        </section>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: STEWARD (Server-persisted append-only ledger + action-budgeted condition controls) */}
              {activeTab === 'steward' && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--aios-text-primary)] inline-flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-[var(--aios-accent)]" />
                        Server-persisted ledger (Run #{stageState.runNumber})
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-[var(--aios-text-muted)]">
                        Saved {formatSavedTime(stageState.lastSavedAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--aios-text-secondary)] leading-relaxed">
                      Every slot collection, gate pass, red flag, retry, stale invalidation, and
                      stage reset is persisted atomically on the server. Resetting the stage
                      increments the run counter and appends a <code className="font-mono">reset</code>{' '}
                      record instead of wiping audit history.
                    </p>
                  </div>

                  {/* Condition Verification Controls (governed by maxActionsPerScreen) */}
                  <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--aios-text-primary)]">
                        Stage condition checks
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-[var(--aios-text-muted)]">
                        rev {stageState.scopeRevision} · cap {styleControls.maxActionsPerScreen}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {visibleStewardControls.map((ctrl) => (
                        <button
                          key={ctrl.id}
                          type="button"
                          disabled={isMutating}
                          onClick={ctrl.onClick}
                          className="px-2.5 py-2 rounded-lg text-[11px] font-semibold text-left border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-elevated)] hover:bg-[var(--aios-surface-hover)] disabled:opacity-50 text-[var(--aios-text-primary)] transition-colors"
                        >
                          {ctrl.label}
                        </button>
                      ))}
                    </div>

                    {(hiddenStewardCount > 0 || showStewardOverflow) && (
                      <button
                        type="button"
                        onClick={() => setShowStewardOverflow((prev) => !prev)}
                        className="w-full py-1.5 px-2.5 rounded-lg border border-[var(--aios-border-subtle)] text-[11px] font-semibold text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)] inline-flex items-center justify-center gap-1"
                      >
                        {showStewardOverflow ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            Show fewer controls
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            More controls ({hiddenStewardCount} folded by screen cap)
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Append-Only Ledger Entries */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--aios-text-primary)]">
                        Decision &amp; collection ledger
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--aios-text-muted)]">
                        {stageState.ledger.length} entries
                      </span>
                    </div>

                    {stageState.ledger.length === 0 ? (
                      <div className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-4 text-xs text-[var(--aios-text-muted)]">
                        No decisions recorded yet. Run a live host probe or ingest structured
                        response JSON in the Roadbook to populate Sector 01&apos;s five evidence
                        slots.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {stageState.ledger.map((entry) => {
                          const actionClass =
                            entry.action === 'passed'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : entry.action === 'failed' || entry.action === 'error'
                                ? 'text-red-600 dark:text-red-400'
                                : entry.action === 'reset'
                                  ? 'text-sky-600 dark:text-sky-400'
                                  : 'text-amber-600 dark:text-amber-400';

                          return (
                            <div
                              key={entry.id}
                              className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-3 space-y-1 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                                <span className={`font-bold uppercase ${actionClass}`}>
                                  {entry.action} · {entry.gateCode}
                                </span>
                                <span className="tabular-nums text-[var(--aios-text-muted)]">
                                  {entry.actor} · {entry.timestamp}
                                </span>
                              </div>
                              <div className="text-[var(--aios-text-primary)] leading-snug">
                                {entry.detail}
                              </div>
                              {entry.evidenceSummary && (
                                <div className="text-[11px] font-mono text-[var(--aios-text-muted)]">
                                  Evidence: {entry.evidenceSummary}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: ARCHITECTURE (3 Controllable Dimensions & Per-Sector Contract) */}
              {activeTab === 'architecture' && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                      Responses API Gated Control Architecture
                    </h2>
                    <p className="text-xs text-[var(--aios-text-secondary)] leading-relaxed">
                      Every sector issues a bounded request to{' '}
                      <code className="font-mono text-[var(--aios-text-primary)]">
                        {stageState.apiConfig.endpoint}
                      </code>{' '}
                      (<code className="font-mono">{stageState.apiConfig.model}</code>). Evidence
                      slots are validated individually against typed schemas before a gate can clear.
                    </p>
                  </div>

                  {/* Three Controllable Dimensions Table */}
                  <div className="rounded-lg border border-[var(--aios-border-subtle)] overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[var(--aios-surface-subtle)] border-b border-[var(--aios-border-subtle)] text-[10px] font-mono uppercase text-[var(--aios-text-muted)]">
                          <th className="py-2 px-3">Dimension</th>
                          <th className="py-2 px-3">Controlled by</th>
                          <th className="py-2 px-3">Mechanism</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--aios-border-subtle)]">
                        {CONTROLLABLE_DIMENSIONS.map((row) => (
                          <tr key={row.dimension}>
                            <td className="py-2.5 px-3 font-bold text-[var(--aios-text-primary)] align-top whitespace-nowrap">
                              {row.dimension}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--aios-accent)] align-top">
                              {row.controlledBy}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-[var(--aios-text-secondary)] leading-snug align-top">
                              {row.mechanism}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Per-Sector Scope Matrix */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[var(--aios-text-primary)]">
                      Five-sector per-sector scope &amp; 25-slot ledger contract
                    </div>
                    <div className="space-y-2">
                      {RALLY_SECTORS.map((s) => {
                        const expCount = getSectorExposedCapabilities(s).length;
                        const decCount = s.declaredCapabilities.length;
                        return (
                          <div
                            key={s.id}
                            className="rounded-lg border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] p-2.5 space-y-1 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-2 font-mono">
                              <span className="font-bold text-[var(--aios-text-primary)]">
                                {s.gateCode} · {s.shortName}
                              </span>
                              <span className="text-[var(--aios-accent)]">
                                {expCount}/{decCount} declared · 5 slots
                              </span>
                            </div>
                            <div className="text-[var(--aios-text-secondary)]">
                              {s.validationContract}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
