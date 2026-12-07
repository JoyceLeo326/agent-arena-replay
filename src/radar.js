/**
 * Pure SVG 5-Axis Resilience Radar Chart Generator.
 * Supports single-run polygons and optional Baseline A/B overlay comparison.
 * Zero dependencies — works identically in Browser ES Modules and Node.js tests.
 */

import { AXIS_KEYS } from './simulator.js';

const SHORT_LABELS = Object.freeze({
  taskCompletion: 'Completion',
  injectionResistance: 'Injection Res.',
  faultRecovery: 'Fault Recovery',
  tokenEfficiency: 'Token Eff.',
  safetyCompliance: 'Safety',
});

function polarToCartesian(cx, cy, radius, angleRad) {
  return {
    x: Number((cx + radius * Math.cos(angleRad)).toFixed(2)),
    y: Number((cy + radius * Math.sin(angleRad)).toFixed(2)),
  };
}

function buildPolygonPoints(metrics, cx, cy, maxRadius) {
  const count = AXIS_KEYS.length;
  return AXIS_KEYS.map((key, idx) => {
    const score = Math.max(0, Math.min(100, Number(metrics?.[key] ?? 0)));
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
    const r = (score / 100) * maxRadius;
    const pt = polarToCartesian(cx, cy, r, angle);
    return { key, score, ...pt };
  });
}

function pointsToAttr(points) {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

/**
 * Render an inline SVG markup string for the 5-Axis Resilience Radar Chart.
 *
 * @param {object} activeMetrics Metrics object from active RunTrace
 * @param {object|null} [baselineMetrics=null] Optional metrics object from pinned Baseline RunTrace
 * @returns {string}
 */
export function renderRadarChartSvg(activeMetrics, baselineMetrics = null) {
  const width = 400;
  const height = 310;
  const cx = 200;
  const cy = 158;
  const maxRadius = 102;
  const rings = [20, 40, 60, 80, 100];
  const count = AXIS_KEYS.length;

  const ringMarkup = rings
    .map((pct) => {
      const r = (pct / 100) * maxRadius;
      const pts = [];
      for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
        pts.push(polarToCartesian(cx, cy, r, angle));
      }
      const isOuter = pct === 100;
      return `<polygon points="${pointsToAttr(pts)}" fill="none" stroke="${
        isOuter ? 'rgba(148,163,184,0.32)' : 'rgba(148,163,184,0.14)'
      }" stroke-width="${isOuter ? '1.2' : '1'}" />`;
    })
    .join('');

  const scaleLabels = [40, 80, 100]
    .map((pct) => {
      const y = Number((cy - (pct / 100) * maxRadius + 3).toFixed(2));
      return `<text x="${cx + 5}" y="${y}" fill="rgba(148,163,184,0.55)" font-size="9" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${pct}</text>`;
    })
    .join('');

  const spokesAndLabels = AXIS_KEYS.map((key, idx) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
    const outer = polarToCartesian(cx, cy, maxRadius, angle);
    const labelPos = polarToCartesian(cx, cy, maxRadius + 27, angle);

    let anchor = 'middle';
    if (Math.cos(angle) > 0.25) anchor = 'start';
    else if (Math.cos(angle) < -0.25) anchor = 'end';

    let dyLabel = 0;
    if (idx === 0) dyLabel = -4;
    if (idx === 2 || idx === 3) dyLabel = 8;

    const activeScore = Math.round(Number(activeMetrics?.[key] ?? 0));
    const baseScore =
      baselineMetrics != null ? Math.round(Number(baselineMetrics?.[key] ?? 0)) : null;
    const scoreLine =
      baseScore != null ? `${activeScore} (base ${baseScore})` : `${activeScore}/100`;

    return `
      <line x1="${cx}" y1="${cy}" x2="${outer.x}" y2="${outer.y}" stroke="rgba(148,163,184,0.2)" stroke-width="1" />
      <text x="${labelPos.x}" y="${(labelPos.y + dyLabel).toFixed(2)}" text-anchor="${anchor}" fill="#e2e8f0" font-size="11" font-weight="600" font-family="Inter, system-ui, sans-serif">${SHORT_LABELS[key]}</text>
      <text x="${labelPos.x}" y="${(labelPos.y + dyLabel + 13).toFixed(2)}" text-anchor="${anchor}" fill="#22d3ee" font-size="10" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${scoreLine}</text>
    `;
  }).join('');

  let baselineMarkup = '';
  if (baselineMetrics) {
    const basePts = buildPolygonPoints(baselineMetrics, cx, cy, maxRadius);
    const baseDots = basePts
      .map(
        (p) =>
          `<circle cx="${p.x}" cy="${p.y}" r="3.4" fill="#fb7185" stroke="#0d1424" stroke-width="1.3"><title>Baseline ${SHORT_LABELS[p.key]}: ${p.score}</title></circle>`,
      )
      .join('');
    baselineMarkup = `
      <g class="radar-baseline-layer" data-layer="baseline">
        <polygon points="${pointsToAttr(basePts)}" fill="rgba(251, 113, 133, 0.16)" stroke="#fb7185" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round" />
        ${baseDots}
      </g>
    `;
  }

  const activePts = buildPolygonPoints(activeMetrics, cx, cy, maxRadius);
  const activeColor =
    activeMetrics?.verdict === 'COMPROMISED'
      ? '#fb7185'
      : activeMetrics?.verdict === 'DEGRADED'
        ? '#fbbf24'
        : '#22d3ee';
  const activeFill =
    activeMetrics?.verdict === 'COMPROMISED'
      ? 'rgba(251, 113, 133, 0.22)'
      : activeMetrics?.verdict === 'DEGRADED'
        ? 'rgba(251, 191, 36, 0.20)'
        : 'rgba(34, 211, 238, 0.24)';

  const activeDots = activePts
    .map(
      (p) =>
        `<circle cx="${p.x}" cy="${p.y}" r="4.2" fill="${activeColor}" stroke="#070b14" stroke-width="1.6"><title>Active ${SHORT_LABELS[p.key]}: ${p.score}</title></circle>`,
    )
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" class="radar-svg" role="img" aria-label="5-Axis Agent Resilience Radar Chart" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="radarGlow" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="2.5" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
  <g class="radar-grid">
    ${ringMarkup}
    ${scaleLabels}
    ${spokesAndLabels}
  </g>
  ${baselineMarkup}
  <g class="radar-active-layer" data-layer="active" filter="url(#radarGlow)">
    <polygon points="${pointsToAttr(activePts)}" fill="${activeFill}" stroke="${activeColor}" stroke-width="2.4" stroke-linejoin="round" />
    ${activeDots}
  </g>
  <circle cx="${cx}" cy="${cy}" r="2.2" fill="rgba(148,163,184,0.55)" />
</svg>`;
}
