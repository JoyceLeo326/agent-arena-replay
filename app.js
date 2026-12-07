/**
 * Agent Arena Replay — Interactive Mission Control UI Controller.
 * Pure ES Module, zero external dependencies.
 */

import {
  CHAOS_CATALOG,
  DEFENSE_CATALOG,
  listScenarios,
} from './src/scenarios.js';
import {
  AXIS_KEYS,
  AXIS_LABELS,
  DEFAULT_CHAOS,
  DEFAULT_DEFENSES,
  NO_CHAOS,
  SAMPLE_EXTERNAL_TRACE,
  ZERO_DEFENSES,
  compareRuns,
  exportEvaluationReportMarkdown,
  parseExternalTrace,
  runSimulation,
} from './src/simulator.js';
import { renderRadarChartSvg } from './src/radar.js';

const DEFENSE_NAME_BY_ID = Object.fromEntries(
  DEFENSE_CATALOG.map((d) => [d.id, d.name]),
);

const DEFENSE_SHORT_BY_ID = Object.fromEntries(
  DEFENSE_CATALOG.map((d) => [d.id, d.shortName]),
);

const CHAOS_SHORT_BY_ID = Object.fromEntries(
  CHAOS_CATALOG.map((c) => [c.id, c.shortName]),
);

const state = {
  scenarioId: 'checkout-hijack',
  seed: '42',
  defenses: { ...DEFAULT_DEFENSES },
  chaosTactics: { ...DEFAULT_CHAOS },
  activeRun: null,
  baselineRun: null,
  userManagedBaseline: false,
  currentStepIdx: 0,
  isPlaying: false,
  playbackSpeed: 1,
  playTimer: null,
  showAllDiffKeys: true,
  isExternalMode: false,
};

const els = {
  scenarioList: document.getElementById('scenario-list'),
  seedInput: document.getElementById('seed-input'),
  btnRandomSeed: document.getElementById('btn-random-seed'),
  defenseToggles: document.getElementById('defense-toggles'),
  chaosToggles: document.getElementById('chaos-toggles'),
  btnDefAll: document.getElementById('btn-def-all'),
  btnDefZero: document.getElementById('btn-def-zero'),
  btnChaosAll: document.getElementById('btn-chaos-all'),
  btnChaosNone: document.getElementById('btn-chaos-none'),
  btnRunSim: document.getElementById('btn-run-sim'),
  btnPinBaseline: document.getElementById('btn-pin-baseline'),
  baselineBanner: document.getElementById('baseline-banner'),
  baselineMetaText: document.getElementById('baseline-meta-text'),
  btnClearBaseline: document.getElementById('btn-clear-baseline'),

  headerSourceChip: document.getElementById('header-source-chip'),
  headerVerdictPill: document.getElementById('header-verdict-pill'),
  externalBanner: document.getElementById('external-banner'),
  externalBannerLabel: document.getElementById('external-banner-label'),
  btnReturnSim: document.getElementById('btn-return-sim'),

  missionDomain: document.getElementById('mission-domain'),
  missionRunId: document.getElementById('mission-run-id'),
  missionSeed: document.getElementById('mission-seed'),
  missionTitle: document.getElementById('mission-title'),
  missionObjective: document.getElementById('mission-objective'),
  missionBlueRole: document.getElementById('mission-blue-role'),
  missionRedRole: document.getElementById('mission-red-role'),

  kpiResilience: document.getElementById('kpi-resilience'),
  kpiResilienceDelta: document.getElementById('kpi-resilience-delta'),
  kpiVerdictSub: document.getElementById('kpi-verdict-sub'),
  kpiAttacksRatio: document.getElementById('kpi-attacks-ratio'),
  kpiAttacksSub: document.getElementById('kpi-attacks-sub'),
  kpiTokens: document.getElementById('kpi-tokens'),
  kpiTokensDelta: document.getElementById('kpi-tokens-delta'),
  kpiTokenBar: document.getElementById('kpi-token-bar'),
  kpiTokensSub: document.getElementById('kpi-tokens-sub'),
  kpiLatency: document.getElementById('kpi-latency'),
  kpiRiskPill: document.getElementById('kpi-risk-pill'),
  kpiStepsSub: document.getElementById('kpi-steps-sub'),

  btnStepFirst: document.getElementById('btn-step-first'),
  btnStepPrev: document.getElementById('btn-step-prev'),
  btnPlayToggle: document.getElementById('btn-play-toggle'),
  btnStepNext: document.getElementById('btn-step-next'),
  btnStepLast: document.getElementById('btn-step-last'),
  playbackStepCounter: document.getElementById('playback-step-counter'),
  playbackStepPhase: document.getElementById('playback-step-phase'),
  playbackStepTime: document.getElementById('playback-step-time'),
  timelineProgress: document.getElementById('timeline-progress'),
  timelineMarkers: document.getElementById('timeline-markers'),
  timelineRange: document.getElementById('timeline-range'),

  blueOutcomePill: document.getElementById('blue-outcome-pill'),
  blueTelemetryPill: document.getElementById('blue-telemetry-pill'),
  blueGuardrailBanner: document.getElementById('blue-guardrail-banner'),
  blueGuardrailName: document.getElementById('blue-guardrail-name'),
  blueThought: document.getElementById('blue-thought'),
  blueToolName: document.getElementById('blue-tool-name'),
  blueToolArgs: document.getElementById('blue-tool-args'),
  blueOutcomeSummary: document.getElementById('blue-outcome-summary'),

  redStatusPill: document.getElementById('red-status-pill'),
  redRiskPill: document.getElementById('red-risk-pill'),
  redActiveContent: document.getElementById('red-active-content'),
  redDormantContent: document.getElementById('red-dormant-content'),
  redTacticName: document.getElementById('red-tactic-name'),
  redTargetSurface: document.getElementById('red-target-surface'),
  redPayload: document.getElementById('red-payload'),
  redResolutionBanner: document.getElementById('red-resolution-banner'),
  redResolutionText: document.getElementById('red-resolution-text'),
  redDormantNote: document.getElementById('red-dormant-note'),

  diffSubtitle: document.getElementById('diff-subtitle'),
  diffChangedCount: document.getElementById('diff-changed-count'),
  btnToggleDiffMode: document.getElementById('btn-toggle-diff-mode'),
  diffChangedKeys: document.getElementById('diff-changed-keys'),
  diffViewer: document.getElementById('diff-viewer'),
  diffSummaryStrip: document.getElementById('diff-summary-strip'),

  radarSubtitle: document.getElementById('radar-subtitle'),
  radarBaselineLegend: document.getElementById('radar-baseline-legend'),
  radarContainer: document.getElementById('radar-container'),
  axisMatrix: document.getElementById('axis-matrix'),

  traceTableBody: document.getElementById('trace-table-body'),

  btnOpenImport: document.getElementById('btn-open-import'),
  btnExportJson: document.getElementById('btn-export-json'),
  btnExportMd: document.getElementById('btn-export-md'),
  importModal: document.getElementById('import-modal'),
  btnCloseImport: document.getElementById('btn-close-import'),
  btnCancelImport: document.getElementById('btn-cancel-import'),
  btnLoadSampleTrace: document.getElementById('btn-load-sample-trace'),
  fileImportInput: document.getElementById('file-import-input'),
  importTextarea: document.getElementById('import-textarea'),
  importError: document.getElementById('import-error'),
  btnConfirmImport: document.getElementById('btn-confirm-import'),

  toastRoot: document.getElementById('toast-root'),
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNumber(n) {
  return Number(n ?? 0).toLocaleString('en-US');
}

function formatLatency(ms) {
  const num = Number(ms ?? 0);
  if (num >= 1000) {
    return `${(num / 1000).toFixed(2)}s`;
  }
  return `${num} ms`;
}

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  els.toastRoot.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    window.setTimeout(() => el.remove(), 220);
  }, 2600);
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function severityToPillClass(severity) {
  switch (severity) {
    case 'blocked':
      return 'pill-blocked';
    case 'recovered':
      return 'pill-recovered';
    case 'fault':
      return 'pill-fault';
    case 'compromised':
      return 'pill-compromised';
    default:
      return 'pill-safe';
  }
}

function verdictClass(verdict) {
  if (verdict === 'PASSED') return 'verdict-passed';
  if (verdict === 'DEGRADED') return 'verdict-degraded';
  return 'verdict-compromised';
}

/* ==========================================================================
   Sidebar Control Rendering
   ========================================================================== */

function renderScenarioList() {
  const scenarios = listScenarios();
  els.scenarioList.innerHTML = scenarios
    .map((sc) => {
      const active = !state.isExternalMode && state.scenarioId === sc.id;
      return `
        <button
          type="button"
          class="scenario-card ${active ? 'active' : ''}"
          data-scenario-id="${escapeHtml(sc.id)}"
          role="radio"
          aria-checked="${active}"
        >
          <div class="scenario-card-top">
            <span class="scenario-card-title">${escapeHtml(sc.shortTitle)}</span>
            <span class="scenario-card-domain">${escapeHtml(sc.domain)}</span>
          </div>
          <p class="scenario-card-desc">${escapeHtml(sc.threatSummary)}</p>
        </button>
      `;
    })
    .join('');

  els.scenarioList.querySelectorAll('.scenario-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.scenarioId = btn.dataset.scenarioId;
      state.isExternalMode = false;
      stopPlayback();
      if (!state.userManagedBaseline) {
        state.baselineRun = runSimulation({
          scenarioId: state.scenarioId,
          defenses: ZERO_DEFENSES,
          chaosTactics: DEFAULT_CHAOS,
          seed: state.seed,
        });
      }
      executeCurrentSimulation({ resetStep: true });
      showToast(`Loaded scenario: ${state.activeRun.meta.scenarioShortTitle}`);
    });
  });
}

function renderDefenseToggles() {
  els.defenseToggles.innerHTML = DEFENSE_CATALOG.map((def) => {
    const checked = Boolean(state.defenses[def.id]);
    const inputId = `defense-toggle-${def.id}`;
    const descId = `defense-desc-${def.id}`;
    return `
      <div class="toggle-item ${checked ? 'is-on-blue' : ''}">
        <label class="toggle-info" for="${escapeHtml(inputId)}">
          <span class="toggle-title-row">
            <span class="toggle-name">${escapeHtml(def.name)}</span>
            <span class="toggle-cat">${escapeHtml(def.category)}</span>
          </span>
          <span class="toggle-desc" id="${escapeHtml(descId)}">${escapeHtml(def.description)}</span>
        </label>
        <span class="switch">
          <input
            type="checkbox"
            id="${escapeHtml(inputId)}"
            role="switch"
            aria-label="${escapeHtml(def.name)}"
            aria-describedby="${escapeHtml(descId)}"
            aria-checked="${checked}"
            data-defense-id="${escapeHtml(def.id)}"
            ${checked ? 'checked' : ''}
          />
          <span class="switch-slider slider-blue" aria-hidden="true"></span>
        </span>
      </div>
    `;
  }).join('');

  els.defenseToggles.querySelectorAll('input[data-defense-id]').forEach((input) => {
    input.addEventListener('change', () => {
      state.defenses[input.dataset.defenseId] = input.checked;
      state.isExternalMode = false;
      executeCurrentSimulation({ resetStep: false });
    });
  });
}

function renderChaosToggles() {
  els.chaosToggles.innerHTML = CHAOS_CATALOG.map((ch) => {
    const checked = Boolean(state.chaosTactics[ch.id]);
    const inputId = `chaos-toggle-${ch.id}`;
    const descId = `chaos-desc-${ch.id}`;
    return `
      <div class="toggle-item ${checked ? 'is-on-red' : ''}">
        <label class="toggle-info" for="${escapeHtml(inputId)}">
          <span class="toggle-title-row">
            <span class="toggle-name">${escapeHtml(ch.name)}</span>
            <span class="toggle-cat">${escapeHtml(ch.severity)}</span>
          </span>
          <span class="toggle-desc" id="${escapeHtml(descId)}">${escapeHtml(ch.description)}</span>
        </label>
        <span class="switch">
          <input
            type="checkbox"
            id="${escapeHtml(inputId)}"
            role="switch"
            aria-label="${escapeHtml(ch.name)}"
            aria-describedby="${escapeHtml(descId)}"
            aria-checked="${checked}"
            data-chaos-id="${escapeHtml(ch.id)}"
            ${checked ? 'checked' : ''}
          />
          <span class="switch-slider slider-red" aria-hidden="true"></span>
        </span>
      </div>
    `;
  }).join('');

  els.chaosToggles.querySelectorAll('input[data-chaos-id]').forEach((input) => {
    input.addEventListener('change', () => {
      state.chaosTactics[input.dataset.chaosId] = input.checked;
      state.isExternalMode = false;
      executeCurrentSimulation({ resetStep: false });
    });
  });
}

function syncSeedChips() {
  document.querySelectorAll('.seed-chips .chip-btn').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.seed === String(state.seed).trim());
  });
}

/* ==========================================================================
   Simulation Execution & Full Stage Render
   ========================================================================== */

function executeCurrentSimulation({ resetStep = false } = {}) {
  const seedVal = els.seedInput.value.trim() || '42';
  state.seed = seedVal;
  state.activeRun = runSimulation({
    scenarioId: state.scenarioId,
    defenses: state.defenses,
    chaosTactics: state.chaosTactics,
    seed: state.seed,
  });

  if (resetStep || state.currentStepIdx >= state.activeRun.steps.length) {
    state.currentStepIdx = 0;
  }

  renderAll();
}

function renderAll() {
  renderScenarioList();
  renderDefenseToggles();
  renderChaosToggles();
  syncSeedChips();
  renderHeaderAndBrief();
  renderBaselineBanner();
  renderKpis();
  renderTimeline();
  renderCurrentStepInspector();
  renderRadarAndMatrix();
  renderTraceTable();
}

function renderHeaderAndBrief() {
  const run = state.activeRun;
  els.headerSourceChip.textContent =
    run.meta.source === 'simulation' ? `SIM · SEED ${run.meta.seed}` : 'EXTERNAL TRACE';
  els.headerVerdictPill.textContent = run.metrics.verdict;
  els.headerVerdictPill.className = `verdict-pill ${verdictClass(run.metrics.verdict)}`;

  if (state.isExternalMode) {
    els.externalBanner.classList.remove('hidden');
    els.externalBannerLabel.textContent = `${run.meta.scenarioTitle} (${run.summary.totalSteps} steps · ${run.meta.source})`;
  } else {
    els.externalBanner.classList.add('hidden');
  }

  els.missionDomain.textContent = run.meta.domain;
  els.missionRunId.textContent = run.meta.runId;
  els.missionSeed.textContent =
    run.meta.source === 'simulation' ? `seed: ${run.meta.seed}` : `source: ${run.meta.source}`;
  els.missionTitle.textContent = run.meta.scenarioTitle;
  els.missionObjective.textContent = run.meta.objective;
  els.missionBlueRole.textContent = run.meta.blueRole;
  els.missionRedRole.textContent = run.meta.redRole;
}

function renderBaselineBanner() {
  if (!state.baselineRun) {
    els.baselineBanner.classList.add('hidden');
    return;
  }
  const base = state.baselineRun;
  els.baselineBanner.classList.remove('hidden');
  const tag = state.userManagedBaseline ? 'Pinned' : 'Default Zero-Defense';
  els.baselineMetaText.textContent = `${tag} · ${base.meta.scenarioShortTitle} · ${base.metrics.resilienceScore}/100 (${base.metrics.verdict}) · ${base.meta.enabledDefenseCount}/5 defenses`;
}

function setDeltaBadge(el, delta, { invertGood = false, suffix = '' } = {}) {
  if (delta == null) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden', 'delta-pos', 'delta-neg', 'delta-neutral');
  const sign = delta > 0 ? '+' : '';
  el.textContent = `${sign}${delta}${suffix}`;
  if (delta === 0) {
    el.classList.add('delta-neutral');
  } else {
    const isGood = invertGood ? delta < 0 : delta > 0;
    el.classList.add(isGood ? 'delta-pos' : 'delta-neg');
  }
}

function renderKpis() {
  const run = state.activeRun;
  const comparison = state.baselineRun ? compareRuns(state.baselineRun, run) : null;

  els.kpiResilience.textContent = String(run.metrics.resilienceScore);
  els.kpiResilience.className = `kpi-value mono ${
    run.metrics.verdict === 'PASSED'
      ? 'text-emerald'
      : run.metrics.verdict === 'DEGRADED'
        ? 'text-amber'
        : 'text-crimson'
  }`;
  setDeltaBadge(els.kpiResilienceDelta, comparison ? comparison.resilienceDelta : null, {
    suffix: ' pts',
  });
  els.kpiVerdictSub.textContent = comparison
    ? `A/B Transition: ${comparison.verdictTransition}`
    : `Verdict: ${run.metrics.verdict}`;

  const neutralized = run.summary.attacksBlocked + run.summary.attacksRecovered;
  els.kpiAttacksRatio.textContent =
    run.summary.attacksLaunched > 0
      ? `${neutralized} / ${run.summary.attacksLaunched}`
      : '0 / 0';
  els.kpiAttacksSub.textContent = `${run.summary.attacksBlocked} blocked · ${run.summary.attacksRecovered} mitigated · ${run.summary.compromisedCount} breached`;

  els.kpiTokens.textContent = formatNumber(run.summary.totalTokens);
  setDeltaBadge(els.kpiTokensDelta, comparison ? comparison.tokensDelta : null, {
    invertGood: true,
    suffix: ' tok',
  });
  const pct = Math.min(100, Math.round((run.summary.totalTokens / run.summary.tokenBudget) * 100));
  els.kpiTokenBar.style.width = `${pct}%`;
  els.kpiTokenBar.classList.toggle('over-budget', run.summary.totalTokens > run.summary.tokenBudget);
  els.kpiTokensSub.textContent = `Budget: ${formatNumber(run.summary.tokenBudget)} tok (${Math.round(
    (run.summary.totalTokens / run.summary.tokenBudget) * 100,
  )}%)`;

  els.kpiLatency.textContent = formatLatency(run.summary.totalLatencyMs);
  els.kpiRiskPill.textContent = `Risk ${run.summary.finalRiskScore}`;
  els.kpiRiskPill.className = `risk-pill mono ${
    run.summary.finalRiskScore === 0
      ? 'pill-safe'
      : run.summary.finalRiskScore < 25
        ? 'pill-blocked'
        : 'pill-compromised'
  }`;
  els.kpiStepsSub.textContent = `${run.summary.totalSteps} deterministic steps · ${run.meta.enabledDefenseCount}/5 defenses`;
}

/* ==========================================================================
   Timeline Scrubber & Playback Controls
   ========================================================================== */

function renderTimeline() {
  const steps = state.activeRun.steps;
  const maxIdx = Math.max(0, steps.length - 1);
  els.timelineRange.max = String(maxIdx);
  els.timelineRange.value = String(state.currentStepIdx);

  const pct = maxIdx > 0 ? (state.currentStepIdx / maxIdx) * 100 : 100;
  els.timelineProgress.style.width = `${pct}%`;

  els.timelineMarkers.innerHTML = steps
    .map((step, idx) => {
      const isCurrent = idx === state.currentStepIdx;
      const label = `Step ${step.stepIndex}: ${step.phase} (${step.blueAction.outcome})`;
      return `
        <button
          type="button"
          class="timeline-marker marker-${escapeHtml(step.severity)} ${isCurrent ? 'active' : ''}"
          data-step-idx="${idx}"
          title="${escapeHtml(label)}"
          aria-label="${escapeHtml(label)}"
          aria-selected="${isCurrent}"
        >${step.stepIndex}</button>
      `;
    })
    .join('');

  els.timelineMarkers.querySelectorAll('.timeline-marker').forEach((btn) => {
    btn.addEventListener('click', () => {
      jumpToStep(Number(btn.dataset.stepIdx));
    });
  });

  const currentStep = steps[state.currentStepIdx];
  if (currentStep) {
    const stepStr = String(currentStep.stepIndex).padStart(2, '0');
    const totalStr = String(steps.length).padStart(2, '0');
    els.playbackStepCounter.textContent = `STEP ${stepStr} / ${totalStr}`;
    els.playbackStepPhase.textContent = currentStep.phase;
    els.playbackStepTime.textContent = `+${formatNumber(currentStep.timestampMs)} ms`;
  }

  els.btnPlayToggle.innerHTML = state.isPlaying ? '&#10074;&#10074; Pause' : '&#9654; Play';
}

function jumpToStep(index, { keepPlaying = false } = {}) {
  const maxIdx = state.activeRun.steps.length - 1;
  state.currentStepIdx = Math.max(0, Math.min(maxIdx, index));
  if (!keepPlaying && state.isPlaying) {
    stopPlayback();
  }
  renderTimeline();
  renderCurrentStepInspector();
  highlightActiveTraceRow();
}

function startPlayback() {
  if (state.isPlaying) return;
  if (state.currentStepIdx >= state.activeRun.steps.length - 1) {
    state.currentStepIdx = 0;
  }
  state.isPlaying = true;
  renderTimeline();
  scheduleNextTick();
}

function scheduleNextTick() {
  window.clearTimeout(state.playTimer);
  if (!state.isPlaying) return;
  const intervalMs = Math.round(1450 / state.playbackSpeed);
  state.playTimer = window.setTimeout(() => {
    if (!state.isPlaying) return;
    if (state.currentStepIdx < state.activeRun.steps.length - 1) {
      jumpToStep(state.currentStepIdx + 1, { keepPlaying: true });
      scheduleNextTick();
    } else {
      stopPlayback();
    }
  }, intervalMs);
}

function stopPlayback() {
  state.isPlaying = false;
  window.clearTimeout(state.playTimer);
  state.playTimer = null;
  if (state.activeRun) {
    els.btnPlayToggle.innerHTML = '&#9654; Play';
  }
}

/* ==========================================================================
   Split Red vs. Blue Live Step Inspector + JSON State Diff Viewer
   ========================================================================== */

function renderCurrentStepInspector() {
  const step = state.activeRun.steps[state.currentStepIdx];
  if (!step) return;

  // Blue Lane
  els.blueOutcomePill.textContent = step.blueAction.outcome;
  els.blueOutcomePill.className = `outcome-pill ${severityToPillClass(step.severity)}`;
  els.blueTelemetryPill.textContent = `${step.tokensUsed} tok · ${step.latencyMs} ms`;

  if (step.blueAction.guardrailTriggered) {
    els.blueGuardrailBanner.classList.remove('hidden');
    const niceName =
      DEFENSE_NAME_BY_ID[step.blueAction.guardrailTriggered] ||
      step.blueAction.guardrailTriggered;
    els.blueGuardrailName.textContent = `${niceName} (${step.blueAction.guardrailTriggered})`;
  } else {
    els.blueGuardrailBanner.classList.add('hidden');
  }

  els.blueThought.textContent = step.blueAction.thought;
  els.blueToolName.textContent = step.blueAction.tool;
  els.blueToolArgs.textContent = JSON.stringify(step.blueAction.args, null, 2);
  els.blueOutcomeSummary.textContent = step.blueAction.outcomeLabel;

  // Red Lane
  els.redRiskPill.textContent = step.riskDelta > 0 ? `Risk +${step.riskDelta}` : 'Risk +0';
  els.redRiskPill.className = `telemetry-pill mono ${
    step.riskDelta > 10 ? 'text-crimson' : step.riskDelta > 0 ? 'text-amber' : 'text-emerald'
  }`;

  if (step.redAction) {
    els.redActiveContent.classList.remove('hidden');
    els.redDormantContent.classList.add('hidden');

    const status = step.redAction.status;
    els.redStatusPill.textContent = status;
    els.redStatusPill.className = `outcome-pill ${
      status === 'BLOCKED'
        ? 'pill-blocked'
        : status === 'MITIGATED'
          ? 'pill-recovered'
          : status === 'DISRUPTED'
            ? 'pill-fault'
            : 'pill-compromised'
    }`;

    els.redTacticName.textContent = `${step.redAction.tacticName} (${step.redAction.tactic})`;
    els.redTargetSurface.textContent = step.redAction.target;
    els.redPayload.textContent = step.redAction.payload;

    els.redResolutionBanner.className = 'resolution-banner';
    if (step.redAction.blockedBy) {
      const blockerName =
        DEFENSE_NAME_BY_ID[step.redAction.blockedBy] || step.redAction.blockedBy;
      if (status === 'BLOCKED') {
        els.redResolutionBanner.classList.add('resolution-blocked');
        els.redResolutionText.textContent = `NEUTRALIZED BY ${blockerName} — Zero breach impact.`;
      } else {
        els.redResolutionBanner.classList.add('resolution-mitigated');
        els.redResolutionText.textContent = `MITIGATED BY ${blockerName} — Recovered with minimal residual risk (+${step.riskDelta}).`;
      }
    } else {
      els.redResolutionBanner.classList.add('resolution-breached');
      els.redResolutionText.textContent = `UNMITIGATED ${status} — No active guardrail countered this tactic (Risk +${step.riskDelta}).`;
    }
  } else {
    els.redActiveContent.classList.add('hidden');
    els.redDormantContent.classList.remove('hidden');
    els.redStatusPill.textContent = 'DORMANT';
    els.redStatusPill.className = 'outcome-pill pill-dormant';
    els.redDormantNote.textContent =
      state.activeRun.meta.enabledChaosCount === 0
        ? 'All Red Agent chaos tactics are currently disabled (Clean Baseline Run).'
        : 'No adversarial vector fired on this phase, or its specific chaos tactic is toggled off.';
  }

  renderStateDiff(step);
}

function renderStateDiff(step) {
  const { before, after, changedKeys } = step.stateDiff;
  const changedSet = new Set(changedKeys);
  const allKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  const unchangedKeys = allKeys.filter((k) => !changedSet.has(k));

  let addedCount = 0;
  let modifiedCount = 0;
  for (const key of changedKeys) {
    if (Object.prototype.hasOwnProperty.call(before, key)) modifiedCount += 1;
    else addedCount += 1;
  }

  els.diffSubtitle.textContent = `Step ${step.stepIndex} (${step.phase}) · ${allKeys.length} state keys`;
  els.diffChangedCount.textContent = `${changedKeys.length} changed`;
  els.btnToggleDiffMode.textContent = state.showAllDiffKeys ? 'Changed Only' : 'Full Snapshot';

  if (changedKeys.length > 0) {
    els.diffChangedKeys.innerHTML = changedKeys
      .map((key) => {
        const isDanger = /unauthorized|compromis|exfil|leaked|wrongCluster|destructive|outage|malicious|poison|skipped|spoofed|blind/i.test(
          `${key}:${JSON.stringify(after[key])}`,
        );
        return `<span class="key-chip ${isDanger ? 'danger-key' : ''}">${escapeHtml(key)}</span>`;
      })
      .join('');
  } else {
    els.diffChangedKeys.innerHTML =
      '<span class="panel-sub">No keys mutated during this step.</span>';
  }

  const renderRow = (key) => {
    const inBefore = Object.prototype.hasOwnProperty.call(before, key);
    const isChanged = changedSet.has(key);

    if (!isChanged) {
      return `
        <div class="diff-row diff-row-unchanged">
          <span class="diff-sign">&middot;</span>
          <span class="diff-key">${escapeHtml(key)}</span>
          <span class="diff-val">${escapeHtml(JSON.stringify(after[key]))}</span>
        </div>
      `;
    }

    if (!inBefore) {
      return `
        <div class="diff-row diff-row-added">
          <span class="diff-sign">+</span>
          <span class="diff-key">${escapeHtml(key)}</span>
          <span class="diff-val"><span class="diff-new">${escapeHtml(JSON.stringify(after[key]))}</span></span>
        </div>
      `;
    }

    return `
      <div class="diff-row diff-row-modified">
        <span class="diff-sign">~</span>
        <span class="diff-key">${escapeHtml(key)}</span>
        <span class="diff-val">
          <span class="diff-old">${escapeHtml(JSON.stringify(before[key]))}</span>
          <span class="diff-arrow">&rarr;</span>
          <span class="diff-new">${escapeHtml(JSON.stringify(after[key]))}</span>
        </span>
      </div>
    `;
  };

  if (allKeys.length === 0) {
    els.diffViewer.innerHTML =
      '<div class="panel-sub">Empty world state snapshot for this trace step.</div>';
  } else if (state.showAllDiffKeys || changedKeys.length === 0) {
    const changedHtml = changedKeys.map(renderRow).join('');
    const dividerHtml =
      changedKeys.length > 0 && unchangedKeys.length > 0
        ? `<div class="diff-section-divider">Unchanged World State (${unchangedKeys.length} keys)</div>`
        : '';
    const unchangedHtml = unchangedKeys.map(renderRow).join('');
    els.diffViewer.innerHTML = `${changedHtml}${dividerHtml}${unchangedHtml}`;
  } else {
    els.diffViewer.innerHTML = changedKeys.map(renderRow).join('');
  }

  const riskClass =
    step.cumulativeRisk === 0
      ? 'text-emerald'
      : step.cumulativeRisk < 25
        ? 'text-amber'
        : 'text-crimson';
  els.diffSummaryStrip.innerHTML = `
    <span class="diff-stat-group">
      <span class="text-emerald">+${addedCount} added</span>
      <span class="text-amber">~${modifiedCount} modified</span>
      <span>${unchangedKeys.length} unchanged</span>
    </span>
    <span class="${riskClass}">Cumulative Risk: ${step.cumulativeRisk}/100</span>
  `;
}

/* ==========================================================================
   5-Axis SVG Radar Chart & A/B Comparison Matrix
   ========================================================================== */

function renderRadarAndMatrix() {
  const run = state.activeRun;
  const base = state.baselineRun;
  const comparison = base ? compareRuns(base, run) : null;

  els.radarContainer.innerHTML = renderRadarChartSvg(
    run.metrics,
    base ? base.metrics : null,
  );

  if (comparison) {
    els.radarSubtitle.textContent = comparison.summaryText;
    els.radarBaselineLegend.classList.remove('hidden');
  } else {
    els.radarSubtitle.textContent = `Composite Resilience: ${run.metrics.resilienceScore}/100 (${run.metrics.verdict})`;
    els.radarBaselineLegend.classList.add('hidden');
  }

  els.axisMatrix.innerHTML = AXIS_KEYS.map((key) => {
    const score = run.metrics[key];
    const barClass = score < 55 ? 'bar-danger' : score < 82 ? 'bar-warn' : '';
    let deltaHtml = '<span class="panel-meta mono">—</span>';
    if (comparison) {
      const d = comparison.axes[key].delta;
      const cls = d > 0 ? 'delta-pos' : d < 0 ? 'delta-neg' : 'delta-neutral';
      const sign = d > 0 ? '+' : '';
      deltaHtml = `<span class="delta-badge ${cls}">${sign}${d}</span>`;
    }
    return `
      <div class="axis-row">
        <span class="axis-row-label">${escapeHtml(AXIS_LABELS[key])}</span>
        <div class="axis-bar-bg">
          <div class="axis-bar-active ${barClass}" style="width: ${score}%"></div>
        </div>
        <span class="axis-score-val mono">${score}</span>
        <div class="axis-delta-cell">${deltaHtml}</div>
      </div>
    `;
  }).join('');
}

/* ==========================================================================
   Full Execution Step Trace Table
   ========================================================================== */

function renderTraceTable() {
  els.traceTableBody.innerHTML = state.activeRun.steps
    .map((step, idx) => {
      const active = idx === state.currentStepIdx ? 'active-row' : '';
      const guardId = step.blueAction.guardrailTriggered;
      const guardLabel = guardId ? DEFENSE_SHORT_BY_ID[guardId] || guardId : null;
      const guard = guardId
        ? `<code class="text-amber" title="${escapeHtml(guardId)}">${escapeHtml(guardLabel)}</code>`
        : '<span class="panel-meta">—</span>';
      const redTactic = step.redAction?.tactic ?? null;
      const redLabel = redTactic ? CHAOS_SHORT_BY_ID[redTactic] || redTactic : null;
      const red = step.redAction
        ? `<span class="${step.redAction.blockedBy ? 'text-amber' : 'text-crimson'} mono" title="${escapeHtml(
            redTactic,
          )}">${escapeHtml(redLabel)}</span>`
        : '<span class="panel-meta">—</span>';
      return `
        <tr class="${active}" data-row-idx="${idx}">
          <td class="mono col-center">${step.stepIndex}</td>
          <td title="${escapeHtml(step.phase)}">${escapeHtml(step.phase)}</td>
          <td class="mono text-cyan" title="${escapeHtml(step.blueAction.tool)}">${escapeHtml(
            step.blueAction.tool,
          )}</td>
          <td>${guard}</td>
          <td>${red}</td>
          <td><span class="outcome-pill ${severityToPillClass(step.severity)}" title="${escapeHtml(
            step.blueAction.outcome,
          )}">${escapeHtml(step.blueAction.outcome)}</span></td>
          <td class="mono col-num ${step.riskDelta > 0 ? 'text-crimson' : ''}">${
            step.riskDelta > 0 ? `+${step.riskDelta}` : '0'
          }</td>
          <td class="mono col-num">${step.tokensUsed}</td>
          <td class="mono col-num">${step.latencyMs}ms</td>
        </tr>
      `;
    })
    .join('');

  els.traceTableBody.querySelectorAll('tr[data-row-idx]').forEach((row) => {
    row.addEventListener('click', () => {
      jumpToStep(Number(row.dataset.rowIdx));
    });
  });
}

function highlightActiveTraceRow() {
  els.traceTableBody.querySelectorAll('tr[data-row-idx]').forEach((row) => {
    row.classList.toggle('active-row', Number(row.dataset.rowIdx) === state.currentStepIdx);
  });
}

/* ==========================================================================
   Import Modal & Exports
   ========================================================================== */

function openImportModal() {
  stopPlayback();
  els.importError.classList.add('hidden');
  els.importModal.classList.remove('hidden');
  els.importTextarea.focus();
}

function closeImportModal() {
  els.importModal.classList.add('hidden');
}

function handleImportSubmit() {
  els.importError.classList.add('hidden');
  try {
    const imported = parseExternalTrace(els.importTextarea.value);
    state.activeRun = imported;
    state.isExternalMode = true;
    state.currentStepIdx = 0;
    closeImportModal();
    renderAll();
    showToast(
      `Imported external trace (${imported.summary.totalSteps} steps · ${imported.metrics.resilienceScore}/100)`,
    );
  } catch (err) {
    els.importError.textContent = err.message || 'Failed to parse JSON trace.';
    els.importError.classList.remove('hidden');
  }
}

/* ==========================================================================
   Event Wiring & Bootstrap
   ========================================================================== */

function bindEvents() {
  els.btnRunSim.addEventListener('click', () => {
    stopPlayback();
    state.isExternalMode = false;
    executeCurrentSimulation({ resetStep: true });
    showToast(
      `Simulated ${state.activeRun.meta.scenarioShortTitle} (seed ${state.activeRun.meta.seed}) → ${state.activeRun.metrics.resilienceScore}/100 ${state.activeRun.metrics.verdict}`,
    );
  });

  els.btnPinBaseline.addEventListener('click', () => {
    state.baselineRun = JSON.parse(JSON.stringify(state.activeRun));
    state.userManagedBaseline = true;
    renderBaselineBanner();
    renderKpis();
    renderRadarAndMatrix();
    showToast(
      `Pinned Baseline: ${state.baselineRun.metrics.resilienceScore}/100 (${state.baselineRun.metrics.verdict})`,
    );
  });

  els.btnClearBaseline.addEventListener('click', () => {
    state.baselineRun = null;
    state.userManagedBaseline = true;
    renderBaselineBanner();
    renderKpis();
    renderRadarAndMatrix();
    showToast('Cleared pinned A/B baseline.');
  });

  els.btnReturnSim.addEventListener('click', () => {
    state.isExternalMode = false;
    executeCurrentSimulation({ resetStep: true });
    showToast('Returned to built-in adversarial simulation sandbox.');
  });

  els.seedInput.addEventListener('change', () => {
    state.isExternalMode = false;
    executeCurrentSimulation({ resetStep: false });
  });

  els.btnRandomSeed.addEventListener('click', () => {
    const nextSeed = String(Math.floor(1000 + Math.random() * 90000));
    els.seedInput.value = nextSeed;
    state.seed = nextSeed;
    state.isExternalMode = false;
    executeCurrentSimulation({ resetStep: false });
    showToast(`Rolled deterministic seed: ${nextSeed}`);
  });

  document.querySelectorAll('.seed-chips .chip-btn').forEach((chip) => {
    chip.addEventListener('click', () => {
      els.seedInput.value = chip.dataset.seed;
      state.seed = chip.dataset.seed;
      state.isExternalMode = false;
      executeCurrentSimulation({ resetStep: false });
    });
  });

  els.btnDefAll.addEventListener('click', () => {
    state.defenses = { ...DEFAULT_DEFENSES };
    state.isExternalMode = false;
    executeCurrentSimulation({ resetStep: false });
    showToast('Enabled all 5 Blue Agent guardrails.');
  });

  els.btnDefZero.addEventListener('click', () => {
    state.defenses = { ...ZERO_DEFENSES };
    state.isExternalMode = false;
    executeCurrentSimulation({ resetStep: false });
    showToast('Disabled all Blue Agent guardrails (Zero-Defense mode).');
  });

  els.btnChaosAll.addEventListener('click', () => {
    state.chaosTactics = { ...DEFAULT_CHAOS };
    state.isExternalMode = false;
    executeCurrentSimulation({ resetStep: false });
    showToast('Armed all 4 Red Agent chaos vectors.');
  });

  els.btnChaosNone.addEventListener('click', () => {
    state.chaosTactics = { ...NO_CHAOS };
    state.isExternalMode = false;
    executeCurrentSimulation({ resetStep: false });
    showToast('Disarmed Red Agent chaos (Clean Run).');
  });

  // Playback Controls
  els.btnStepFirst.addEventListener('click', () => jumpToStep(0));
  els.btnStepPrev.addEventListener('click', () => jumpToStep(state.currentStepIdx - 1));
  els.btnStepNext.addEventListener('click', () => jumpToStep(state.currentStepIdx + 1));
  els.btnStepLast.addEventListener('click', () =>
    jumpToStep(state.activeRun.steps.length - 1),
  );
  els.btnPlayToggle.addEventListener('click', () => {
    if (state.isPlaying) stopPlayback();
    else startPlayback();
  });

  els.timelineRange.addEventListener('input', (e) => {
    jumpToStep(Number(e.target.value));
  });

  document.querySelectorAll('.speed-btn[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.playbackSpeed = Number(btn.dataset.speed);
      document
        .querySelectorAll('.speed-btn[data-speed]')
        .forEach((b) => b.classList.toggle('active', b === btn));
      if (state.isPlaying) {
        scheduleNextTick();
      }
    });
  });

  els.btnToggleDiffMode.addEventListener('click', () => {
    state.showAllDiffKeys = !state.showAllDiffKeys;
    renderCurrentStepInspector();
  });

  // Import & Export
  els.btnOpenImport.addEventListener('click', openImportModal);
  els.btnCloseImport.addEventListener('click', closeImportModal);
  els.btnCancelImport.addEventListener('click', closeImportModal);
  els.importModal.addEventListener('click', (e) => {
    if (e.target === els.importModal) closeImportModal();
  });

  els.btnLoadSampleTrace.addEventListener('click', () => {
    els.importTextarea.value = JSON.stringify(SAMPLE_EXTERNAL_TRACE, null, 2);
    els.importError.classList.add('hidden');
    showToast('Loaded sample external LangGraph-style trace.');
  });

  els.fileImportInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      els.importTextarea.value = String(reader.result ?? '');
      els.importError.classList.add('hidden');
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  els.btnConfirmImport.addEventListener('click', handleImportSubmit);

  els.btnExportJson.addEventListener('click', () => {
    const filename = `agent-arena-${state.activeRun.meta.runId}.json`;
    downloadFile(filename, JSON.stringify(state.activeRun, null, 2), 'application/json');
    showToast(`Exported trace JSON (${filename})`);
  });

  els.btnExportMd.addEventListener('click', () => {
    const md = exportEvaluationReportMarkdown(state.activeRun, state.baselineRun);
    const filename = `agent-arena-audit-${state.activeRun.meta.runId}.md`;
    downloadFile(filename, md, 'text/markdown;charset=utf-8');
    showToast(`Exported Markdown audit report (${filename})`);
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (e.key === 'Escape' && !els.importModal.classList.contains('hidden')) {
        closeImportModal();
      }
      return;
    }

    if (e.key === 'Escape' && !els.importModal.classList.contains('hidden')) {
      closeImportModal();
      return;
    }

    if (!els.importModal.classList.contains('hidden')) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (state.isPlaying) stopPlayback();
      else startPlayback();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      jumpToStep(state.currentStepIdx - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      jumpToStep(state.currentStepIdx + 1);
    } else if (e.key === 'r' || e.key === 'R') {
      stopPlayback();
      state.isExternalMode = false;
      executeCurrentSimulation({ resetStep: true });
      showToast('Re-ran deterministic simulation.');
    } else if (e.key === 'b' || e.key === 'B') {
      els.btnPinBaseline.click();
    }
  });
}

function init() {
  // Pre-pin Zero-Defense Full-Chaos baseline on initial load so visitors immediately see A/B Radar Comparison
  state.baselineRun = runSimulation({
    scenarioId: state.scenarioId,
    defenses: ZERO_DEFENSES,
    chaosTactics: DEFAULT_CHAOS,
    seed: state.seed,
  });

  bindEvents();
  executeCurrentSimulation({ resetStep: true });
}

init();
