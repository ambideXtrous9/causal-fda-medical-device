import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { DEVICE_PROFILES } from '../data/rp360Data';
import { getObservedConfig, simulateCounterfactualSurvival } from '../engine/causalMath';
import type { CounterfactualConfig, DataTier, DeviceProfile } from '../engine/types';

interface CounterfactualSandboxProps {
  selectedDeviceK: string;
  onSelectDevice: (kNumber: string) => void;
  dataTier: DataTier;
  onChangeDataTier: (tier: DataTier) => void;
}

export function CounterfactualSandbox({
  selectedDeviceK,
  onSelectDevice,
  dataTier,
  onChangeDataTier,
}: CounterfactualSandboxProps) {
  const device: DeviceProfile =
    DEVICE_PROFILES.find((d) => d.kNumber === selectedDeviceK) ?? DEVICE_PROFILES[0];

  const [configByDevice, setConfigByDevice] = useState<Record<string, CounterfactualConfig>>(() => {
    const initial: Record<string, CounterfactualConfig> = {};
    for (const d of DEVICE_PROFILES) {
      const obs = getObservedConfig(d);
      // Default sandbox opens with an illustrative clean-predicate intervention for immediate visual contrast
      initial[d.kNumber] = {
        ...obs,
        predicateType: 'clean',
        predicateChainDepth: Math.max(1, obs.predicateChainDepth - 2),
      };
    }
    return initial;
  });

  const [probeMonth, setProbeMonth] = useState<number>(24);

  const config = configByDevice[device.kNumber] ?? getObservedConfig(device);
  const observedConfig = useMemo(() => getObservedConfig(device), [device]);

  const updateConfig = (patch: Partial<CounterfactualConfig>) => {
    setConfigByDevice((prev) => ({
      ...prev,
      [device.kNumber]: { ...(prev[device.kNumber] ?? observedConfig), ...patch },
    }));
  };

  const resetToObserved = () => {
    setConfigByDevice((prev) => ({
      ...prev,
      [device.kNumber]: { ...observedConfig },
    }));
  };

  const result = useMemo(
    () => simulateCounterfactualSurvival(device, config, dataTier),
    [device, config, dataTier],
  );

  const probePoint =
    result.curve.find((p) => p.month === probeMonth) ??
    result.curve.find((p) => p.month === 24) ??
    result.curve[0];

  // SVG chart geometry (viewBox 0 0 720 320)
  const W = 720;
  const H = 320;
  const padL = 56;
  const padR = 24;
  const padT = 20;
  const padB = 42;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const yMin = 0.72;
  const yMax = 1.0;

  const sx = (m: number) => padL + (m / 60) * innerW;
  const sy = (s: number) => padT + ((yMax - Math.max(yMin, Math.min(yMax, s))) / (yMax - yMin)) * innerH;

  const buildLinePath = (vals: Array<{ month: number; val: number }>) =>
    vals.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${sx(p.month).toFixed(1)} ${sy(p.val).toFixed(1)}`).join(' ');

  const buildRibbonPath = (
    upper: Array<{ month: number; val: number }>,
    lower: Array<{ month: number; val: number }>,
  ) => {
    const top = upper.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${sx(p.month).toFixed(1)} ${sy(p.val).toFixed(1)}`);
    const bot = [...lower]
      .reverse()
      .map((p) => `L ${sx(p.month).toFixed(1)} ${sy(p.val).toFixed(1)}`);
    return `${top.join(' ')} ${bot.join(' ')} Z`;
  };

  const obsLine = buildLinePath(result.curve.map((p) => ({ month: p.month, val: p.observedSurvival })));
  const cfLine = buildLinePath(result.curve.map((p) => ({ month: p.month, val: p.counterfactualSurvival })));
  const obsRibbon = buildRibbonPath(
    result.curve.map((p) => ({ month: p.month, val: p.observedUpper })),
    result.curve.map((p) => ({ month: p.month, val: p.observedLower })),
  );
  const cfRibbon = buildRibbonPath(
    result.curve.map((p) => ({ month: p.month, val: p.counterfactualUpper })),
    result.curve.map((p) => ({ month: p.month, val: p.counterfactualLower })),
  );

  const isRiskReduced = result.avoidableRiskReductionPp < -0.05;
  const isRiskElevated = result.avoidableRiskReductionPp > 0.05;

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="shrink-0">
          <p className="text-xs font-medium text-blue-700">
            Layer 4 Invertible SCM (DoWhy-GCM) · Causal Survival Forests (grf)
          </p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5">
            Unit-Level Counterfactual What-If Sandbox
          </h1>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2.5">
          <label htmlFor="cf-device-select" className="sr-only">
            Select Device
          </label>
          <select
            id="cf-device-select"
            value={device.kNumber}
            onChange={(e) => onSelectDevice(e.target.value)}
            className="w-full sm:w-64 bg-slate-50 border border-slate-300 rounded-md px-3 py-2 text-xs sm:text-sm font-medium text-slate-900"
          >
            {DEVICE_PROFILES.map((d) => (
              <option key={d.kNumber} value={d.kNumber}>
                {d.kNumber} · {d.productCode} — {d.deviceName}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md shrink-0">
            <button
              type="button"
              aria-pressed={dataTier === 'public_fda'}
              onClick={() => onChangeDataTier('public_fda')}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                dataTier === 'public_fda'
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Public FDA
            </button>
            <button
              type="button"
              aria-pressed={dataTier === 'enterprise_qms'}
              onClick={() => onChangeDataTier('enterprise_qms')}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                dataTier === 'enterprise_qms'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              QMS-Fused
            </button>
          </div>

          <button
            type="button"
            onClick={resetToObserved}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </section>

      {/* Main Asymmetric Split Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Intervention Parameter Rail */}
        <aside
          aria-label="Counterfactual Intervention Controls"
          className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200"
        >
          <div className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Pre-Market &amp; Facility Interventions (do(W = w&apos;))
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Observed baseline: {device.predicateStatus} · Depth {device.predicateChainDepth} ·{' '}
              {device.pathway}
            </p>
          </div>

          {/* Predicate Lineage Choice */}
          <div className="p-5 space-y-2.5">
            <span className="block text-xs font-semibold text-slate-700">
              1. 510(k) Predicate Lineage Selection
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'recalled', label: 'Recalled' },
                  { id: 'mixed', label: 'Mixed' },
                  { id: 'clean', label: 'Clean' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={config.predicateType === opt.id}
                  onClick={() => updateConfig({ predicateType: opt.id })}
                  className={`py-2 px-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    config.predicateType === opt.id
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Swapping from a design-recalled predicate eliminates inherited 820.30 design debt.
            </p>
          </div>

          {/* Predicate Chain Depth */}
          <div className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="chain-depth-slider" className="text-xs font-semibold text-slate-700">
                2. Ancestral Predicate Chain Depth
              </label>
              <span className="text-xs font-mono font-semibold tabular-nums text-slate-900">
                {config.predicateChainDepth} gen
              </span>
            </div>
            <input
              id="chain-depth-slider"
              type="range"
              min={1}
              max={6}
              step={1}
              value={config.predicateChainDepth}
              onChange={(e) => updateConfig({ predicateChainDepth: Number(e.target.value) })}
              className="w-full"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400">
              <span>1 (Direct)</span>
              <span>3</span>
              <span>6 (Deep legacy)</span>
            </div>
          </div>

          {/* 510(k) Clinical Evidence Pathway */}
          <div className="p-5 space-y-2.5">
            <span className="block text-xs font-semibold text-slate-700">
              3. Pre-Market Validation Pathway
            </span>
            <div className="space-y-1.5">
              {(
                [
                  { id: 'bench_only', label: 'Traditional 510(k) — Bench Only' },
                  { id: 'clinical_data', label: 'Traditional 510(k) + Clinical Validation' },
                  { id: 'special_510k', label: 'Special 510(k) Abbreviated' },
                ] as const
              ).map((pw) => (
                <button
                  key={pw.id}
                  type="button"
                  aria-pressed={config.pathway === pw.id}
                  onClick={() => updateConfig({ pathway: pw.id })}
                  className={`w-full text-left px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                    config.pathway === pw.id
                      ? 'bg-blue-50 text-blue-900 border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {pw.label}
                </button>
              ))}
            </div>
          </div>

          {/* Facility Compliance Remediation */}
          <div className="p-5 space-y-2">
            <span className="block text-xs font-semibold text-slate-700">
              4. Manufacturing Facility Compliance
            </span>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.facilityOaiRemediated}
                onChange={(e) => updateConfig({ facilityOaiRemediated: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                Facility cleared of prior OAI / Warning Letter (NAI or VAI compliant at Time Zero)
              </span>
            </label>
          </div>

          {/* Enterprise QMS-Fused Private Levers */}
          <div className="p-5 space-y-4 bg-slate-50/70 rounded-b-lg">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                5. Enterprise QMS-Fused Levers
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                {dataTier === 'enterprise_qms' ? 'Active (Grade A)' : 'Locked (Public Tier)'}
              </span>
            </div>

            {dataTier === 'public_fda' ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Private units-shipped denominators, CAPA closure velocity, and regression V&amp;V
                  coverage require tenant-isolated QMS Fusion.
                </p>
                <button
                  type="button"
                  onClick={() => onChangeDataTier('enterprise_qms')}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2"
                >
                  Enable Enterprise QMS-Fused Preview
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="capa-slider" className="text-slate-700 font-medium">
                      CAPA Closure Cycle Time
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {config.capaCycleDays} days
                    </span>
                  </div>
                  <input
                    id="capa-slider"
                    type="range"
                    min={15}
                    max={120}
                    step={5}
                    value={config.capaCycleDays}
                    onChange={(e) => updateConfig({ capaCycleDays: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="vv-slider" className="text-slate-700 font-medium">
                      Regression V&amp;V Test Coverage
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {config.regressionVvCoveragePct}%
                    </span>
                  </div>
                  <input
                    id="vv-slider"
                    type="range"
                    min={60}
                    max={100}
                    step={2}
                    value={config.regressionVvCoveragePct}
                    onChange={(e) =>
                      updateConfig({ regressionVvCoveragePct: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Right Main Stage: KPI Strip + Competing-Risk Survival Curve */}
        <section className="lg:col-span-8 space-y-6">
          {/* 4-Column Counterfactual Metric Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Observed 24m Risk</p>
              <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {(result.observed24mRisk * 100).toFixed(2)}
                <span className="text-xs font-normal text-slate-400 ml-1">%</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Factual clearance profile</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Counterfactual 24m Risk</p>
              <p className="text-2xl font-mono font-semibold tabular-nums text-blue-700 mt-1">
                {(result.counterfactual24mRisk * 100).toFixed(2)}
                <span className="text-xs font-normal text-slate-400 ml-1">%</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Under do(W = w&apos;)</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Avoidable Risk Shift</p>
              <p
                className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
                  isRiskReduced
                    ? 'text-emerald-700'
                    : isRiskElevated
                      ? 'text-red-700'
                      : 'text-slate-900'
                }`}
              >
                {result.avoidableRiskReductionPp > 0 ? '+' : ''}
                {result.avoidableRiskReductionPp.toFixed(2)}
                <span className="text-xs font-normal ml-1">pp</span>
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                95% CI [{result.ci95ReductionPp[0].toFixed(1)}, {result.ci95ReductionPp[1].toFixed(1)}]
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">RMST Gain (36m)</p>
              <p
                className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
                  result.rmstGainDays36m > 0.5
                    ? 'text-emerald-700'
                    : result.rmstGainDays36m < -0.5
                      ? 'text-red-700'
                      : 'text-slate-900'
                }`}
              >
                {result.rmstGainDays36m > 0 ? '+' : ''}
                {result.rmstGainDays36m.toFixed(1)}
                <span className="text-xs font-normal ml-1">days</span>
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                {result.nni ? `NNI: ${result.nni} clearances` : 'No shift from observed'}
              </p>
            </div>
          </div>

          {/* Competing-Risk Recall-Free Survival Curve */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Class-II Recall-Free Survival Trajectory (0–60 Months)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Competing Class-I &amp; Class-III recalls modeled explicitly · 95% firm-clustered
                  confidence ribbons
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-slate-500 inline-block border-t border-dashed border-slate-600" />
                  Observed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-blue-700 inline-block" />
                  Counterfactual
                </span>
              </div>
            </div>

            {/* Interactive SVG Survival Chart */}
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full h-auto min-w-[540px] cursor-crosshair select-none"
                role="img"
                aria-label="Class-II recall-free survival curve comparing observed and counterfactual trajectories over 60 months"
              >
                {/* Horizontal gridlines */}
                {[1.0, 0.95, 0.9, 0.85, 0.8, 0.75].map((tick) => (
                  <g key={tick}>
                    <line
                      x1={padL}
                      y1={sy(tick)}
                      x2={W - padR}
                      y2={sy(tick)}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={sy(tick) + 4}
                      textAnchor="end"
                      className="fill-slate-500 text-[11px] font-mono"
                    >
                      {(tick * 100).toFixed(0)}%
                    </text>
                  </g>
                ))}

                {/* Vertical Month Gridlines */}
                {[0, 12, 24, 36, 48, 60].map((m) => (
                  <g key={m}>
                    <line
                      x1={sx(m)}
                      y1={padT}
                      x2={sx(m)}
                      y2={H - padB}
                      stroke={m === 24 || m === 36 ? '#CBD5E1' : '#F1F5F9'}
                      strokeDasharray={m === 24 || m === 36 ? '3 3' : undefined}
                      strokeWidth="1"
                    />
                    <text
                      x={sx(m)}
                      y={H - padB + 18}
                      textAnchor="middle"
                      className="fill-slate-500 text-[11px] font-mono"
                    >
                      {m}m
                    </text>
                  </g>
                ))}

                {/* Axis Titles */}
                <text
                  x={padL + innerW / 2}
                  y={H - 6}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px]"
                >
                  Months Since 510(k) Decision Date (Time Zero t₀)
                </text>

                {/* Confidence Ribbons */}
                <path d={obsRibbon} fill="#64748B" fillOpacity="0.14" />
                <path d={cfRibbon} fill="#1D4ED8" fillOpacity="0.16" />

                {/* Survival Curves */}
                <path
                  d={obsLine}
                  fill="none"
                  stroke="#475569"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                <path d={cfLine} fill="none" stroke="#1D4ED8" strokeWidth="2.5" />

                {/* Interactive Probe Crosshair */}
                <line
                  x1={sx(probePoint.month)}
                  y1={padT}
                  x2={sx(probePoint.month)}
                  y2={H - padB}
                  stroke="#0F172A"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <circle
                  cx={sx(probePoint.month)}
                  cy={sy(probePoint.observedSurvival)}
                  r="4"
                  fill="#475569"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <circle
                  cx={sx(probePoint.month)}
                  cy={sy(probePoint.counterfactualSurvival)}
                  r="4.5"
                  fill="#1D4ED8"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />

                {/* Click/Hover hit zones per 3-month interval */}
                {result.curve.map((pt) => (
                  <rect
                    key={pt.month}
                    x={sx(pt.month) - innerW / 42}
                    y={padT}
                    width={innerW / 21}
                    height={innerH}
                    fill="transparent"
                    onMouseEnter={() => setProbeMonth(pt.month)}
                    onClick={() => setProbeMonth(pt.month)}
                  />
                ))}
              </svg>
            </div>

            {/* Interactive Month Scrubber + Exact Monospace Coordinate Readout */}
            <div className="pt-3 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label htmlFor="probe-month-slider" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                  Inspect Horizon
                </label>
                <input
                  id="probe-month-slider"
                  type="range"
                  min={0}
                  max={60}
                  step={3}
                  value={probeMonth}
                  onChange={(e) => setProbeMonth(Number(e.target.value))}
                  className="w-36"
                />
                <span className="text-xs font-mono font-semibold tabular-nums text-slate-900 w-16">
                  Month {probePoint.month}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums text-slate-700">
                <span>
                  Observed Surv:{' '}
                  <strong className="text-slate-900">
                    {(probePoint.observedSurvival * 100).toFixed(2)}%
                  </strong>
                </span>
                <span>
                  Counterfactual Surv:{' '}
                  <strong className="text-blue-700">
                    {(probePoint.counterfactualSurvival * 100).toFixed(2)}%
                  </strong>
                </span>
                <span>
                  Competing Class-I:{' '}
                  <strong className="text-slate-900">
                    {probePoint.competingClass1CumInc.toFixed(2)}%
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Sensitivity & Governance Footer */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-800">
                Evidence Grade {result.evidenceGrade} · E-Value Point {result.eValuePoint} / CI Lower{' '}
                {result.eValueCiLower}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {dataTier === 'enterprise_qms'
                  ? 'Enterprise QMS-Fused mode incorporates tenant-isolated installed-base units and CAPA cycle controls, tightening confidence intervals by ~44%.'
                  : 'Public FDA Tier simulation omits installed-base denominators; switch to Enterprise QMS-Fused to model private CAPA & V&V levers.'}
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
              RMST 36m: {result.rmstObservedDays36m}d → {result.rmstCounterfactualDays36m}d
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
