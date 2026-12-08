import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Download, ShieldAlert, ShieldCheck } from 'lucide-react';
import { DEVICE_PROFILES } from '../data/rp360Data';
import { buildEvidenceContract, getObservedConfig, simulateCounterfactualSurvival } from '../engine/causalMath';
import type { CausalLever, DataTier, DeviceProfile } from '../engine/types';

interface DualPanelViewProps {
  selectedDeviceK: string;
  onSelectDevice: (kNumber: string) => void;
  dataTier: DataTier;
  onChangeDataTier: (tier: DataTier) => void;
  onOpenCounterfactuals: () => void;
}

function getGradeTone(grade: string): string {
  if (grade === 'A' || grade === 'A-') return 'text-emerald-700 font-semibold';
  if (grade === 'B+' || grade === 'B') return 'text-blue-700 font-semibold';
  if (grade === 'Blocked') return 'text-red-700 font-semibold';
  return 'text-amber-700 font-semibold';
}

export function DualPanelView({
  selectedDeviceK,
  onSelectDevice,
  dataTier,
  onChangeDataTier,
  onOpenCounterfactuals,
}: DualPanelViewProps) {
  const device: DeviceProfile =
    DEVICE_PROFILES.find((d) => d.kNumber === selectedDeviceK) ?? DEVICE_PROFILES[0];

  const [showSuppressed, setShowSuppressed] = useState(false);
  const [selectedLeverId, setSelectedLeverId] = useState<string>(device.levers[0]?.id ?? '');
  const [showJson, setShowJson] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const visibleLevers = useMemo(
    () => (showSuppressed ? device.levers : device.levers.filter((l) => l.gateStatus === 'passed')),
    [device, showSuppressed],
  );

  const activeLever: CausalLever =
    visibleLevers.find((l) => l.id === selectedLeverId) ??
    device.levers.find((l) => l.gateStatus === 'passed') ??
    device.levers[0];

  const suppressedCount = device.levers.filter((l) => l.gateStatus === 'suppressed').length;

  // Compute counterfactual clean-predicate preview for JSON contract
  const cleanPreview = useMemo(() => {
    const obs = getObservedConfig(device);
    return simulateCounterfactualSurvival(
      device,
      { ...obs, predicateType: 'clean', facilityOaiRemediated: true },
      dataTier,
    );
  }, [device, dataTier]);

  const evidenceContract = useMemo(
    () => buildEvidenceContract(device, activeLever, dataTier, cleanPreview),
    [device, activeLever, dataTier, cleanPreview],
  );

  const formattedJson = useMemo(() => JSON.stringify(evidenceContract, null, 2), [evidenceContract]);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setCopiedJson(false);
    }
  };

  const handleDownloadDossier = () => {
    const payload = {
      ...evidenceContract,
      regulatory_disclaimer:
        'RP360 Causal Intelligence provides observational causal decision-support analytics aligned with FDA RWE / ICH M14 transparency guidelines. It is not an automated regulatory compliance determination.',
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rp360-causal-dossier-${device.kNumber}-${activeLever.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Forest plot scale bounds (-2 pp to +8 pp)
  const scaleMin = -2;
  const scaleMax = 8;
  const toPctX = (val: number) => {
    const clamped = Math.max(scaleMin, Math.min(scaleMax, val));
    return ((clamped - scaleMin) / (scaleMax - scaleMin)) * 100;
  };
  const zeroX = toPctX(0);

  return (
    <div className="space-y-6">
      {/* Workspace Toolbar: Device Selector & Data Tier Switch */}
      <section
        aria-label="Cohort and Data Tier Controls"
        className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
          <div>
            <label
              htmlFor="device-select"
              className="block text-xs font-medium text-slate-500 mb-1"
            >
              Active Class-II 510(k) Device
            </label>
            <select
              id="device-select"
              value={device.kNumber}
              onChange={(e) => {
                const next = DEVICE_PROFILES.find((d) => d.kNumber === e.target.value);
                onSelectDevice(e.target.value);
                if (next && next.levers[0]) setSelectedLeverId(next.levers[0].id);
              }}
              className="w-full sm:w-80 bg-slate-50 border border-slate-300 rounded-md px-3 py-2 text-sm font-medium text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            >
              {DEVICE_PROFILES.map((d) => (
                <option key={d.kNumber} value={d.kNumber}>
                  {d.kNumber} · {d.productCode} ({d.productCategory}) — {d.deviceName}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden sm:block h-9 w-px bg-slate-200" aria-hidden="true" />

          <div className="w-full sm:w-auto">
            <span className="block text-xs font-medium text-slate-500 mb-1">
              Identification Data Tier
            </span>
            <div
              role="group"
              aria-label="Data Tier Selection"
              className="grid grid-cols-2 sm:inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md w-full sm:w-auto"
            >
              <button
                type="button"
                aria-pressed={dataTier === 'public_fda'}
                onClick={() => onChangeDataTier('public_fda')}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 truncate ${
                  dataTier === 'public_fda'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="sm:hidden">Public FDA (B+)</span>
                <span className="hidden sm:inline">Public FDA Tier (Grade B+)</span>
              </button>
              <button
                type="button"
                aria-pressed={dataTier === 'enterprise_qms'}
                onClick={() => onChangeDataTier('enterprise_qms')}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 truncate ${
                  dataTier === 'enterprise_qms'
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="sm:hidden">QMS-Fused (A)</span>
                <span className="hidden sm:inline">Enterprise QMS-Fused (Grade A)</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenCounterfactuals}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <span>Simulate What-If Interventions</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Dual-Panel Intelligence View (Strictly Separated Predictive vs. Causal) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANEL: Existing RP360 Predictive Monitoring */}
        <aside
          aria-label="Existing RP360 Predictive Recall Risk Monitoring"
          className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200"
        >
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">
              Existing RP360 · Predictive Triage
            </p>
            <h2 className="text-lg font-semibold text-slate-900 mt-1">
              Who is at risk right now?
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {device.manufacturerCanonical} · {device.productCode} · {device.medicalSpecialty}
            </p>
          </div>

          {/* 0-1000 Predictive Risk Score */}
          <div className="p-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-600">
                Predictive Recall Risk Score
              </span>
              <span
                className={`text-xs font-semibold ${
                  device.predictiveTier === 'Elevated'
                    ? 'text-red-700'
                    : device.predictiveTier === 'Moderate'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {device.predictiveTier} Triage
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-mono font-semibold tabular-nums text-slate-900">
                {device.predictiveRiskScore}
              </span>
              <span className="text-sm font-mono text-slate-400">/ 1000</span>
            </div>

            {/* Calibrated 0-1000 Bar */}
            <div>
              <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    device.predictiveRiskScore >= 700
                      ? 'bg-red-600'
                      : device.predictiveRiskScore >= 500
                        ? 'bg-amber-600'
                        : 'bg-emerald-600'
                  }`}
                  style={{ width: `${(device.predictiveRiskScore / 1000) * 100}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                <span>0</span>
                <span>350</span>
                <span>700</span>
                <span>1000</span>
              </div>
            </div>
          </div>

          {/* Early Warning MAUDE Velocity */}
          <div className="p-5 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700">
              Early-Warning MAUDE Velocity (Observational Signal)
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-500">12m MDR Reports</p>
                <p className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {device.maudeReports12m}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">QoQ Velocity</p>
                <p className="text-xl font-mono font-semibold tabular-nums text-amber-700 mt-0.5">
                  +{device.maudeVelocityQoQ}%
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{device.maudeSignalNote}</p>
          </div>

          {/* Baseline Clearance Freeze at t_0 */}
          <div className="p-5 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-700">
              Baseline Attributes Frozen at Time Zero (t₀)
            </h3>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">510(k) Clearance Date</dt>
                <dd className="font-mono tabular-nums text-slate-900">{device.decisionDate}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Primary Predicate</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {device.predicateKNumber} (Depth {device.predicateChainDepth})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Predicate Lineage</dt>
                <dd className="font-medium text-slate-900 text-right">{device.predicateStatus}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">510(k) Pathway</dt>
                <dd className="font-medium text-slate-900 text-right">{device.pathway}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Facility Baseline</dt>
                <dd className="font-medium text-slate-900 text-right">{device.facilityBaseline}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Resolved Firm Variants</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {device.manufacturerRawVariants} raw strings → 1 canonical ID
                </dd>
              </div>
            </dl>
          </div>

          {/* Strict Architectural Separation Guardrail */}
          <div className="p-5 bg-slate-50/80 rounded-b-lg">
            <p className="text-xs font-semibold text-slate-800">
              Architectural Boundary Enforced
            </p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Predictive risk scores (0–1000) conflate installed-base volume, surveillance intensity,
              and defect rates. Causal ATE/CATE estimates in the right panel are never mathematically
              blended into this triage score.
            </p>
          </div>
        </aside>

        {/* RIGHT PANEL: New RP360 Causal Intelligence */}
        <section
          aria-label="RP360 Causal Intelligence Decision Support"
          className="lg:col-span-8 space-y-6"
        >
          {/* 1. Causal Lever Scorecard */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-blue-700">
                  RP360 Causal Intelligence · Cross-Fitted TMLE &amp; Causal Survival Forests
                </p>
                <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
                  Causal Lever Scorecard (24-Month Class-II Risk Difference)
                </h2>
              </div>

              {suppressedCount > 0 && (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showSuppressed}
                    onChange={(e) => setShowSuppressed(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Show {suppressedCount} gate-suppressed lever</span>
                </label>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-5">Intervenable Lever</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Risk Diff (pp)</th>
                    <th className="py-3 px-4 w-48 hidden md:table-cell">95% Clustered CI</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">RMST (36m)</th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">Evidence Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {visibleLevers.map((lever) => {
                    const isSelected = activeLever.id === lever.id;
                    const isBlocked = lever.gateStatus === 'suppressed';
                    const halfW = (lever.ci95Pp[1] - lever.ci95Pp[0]) / 2;
                    const adjHalfW =
                      dataTier === 'enterprise_qms' && !isBlocked
                        ? halfW * lever.qmsCiNarrowingFactor
                        : halfW;
                    const ciLo = Number((lever.riskDiffPp - adjHalfW).toFixed(2));
                    const ciHi = Number((lever.riskDiffPp + adjHalfW).toFixed(2));
                    const grade =
                      dataTier === 'enterprise_qms' ? lever.gradeQms : lever.gradePublic;

                    return (
                      <tr
                        key={lever.id}
                        className={`transition-colors ${
                          isBlocked
                            ? 'bg-red-50/40'
                            : isSelected
                              ? 'bg-blue-50/50'
                              : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3.5 px-5 align-top">
                          <button
                            type="button"
                            onClick={() => setSelectedLeverId(lever.id)}
                            className="text-left group focus:outline-none"
                          >
                            <span
                              className={`block font-medium text-sm ${
                                isSelected
                                  ? 'text-blue-800'
                                  : isBlocked
                                    ? 'text-red-800'
                                    : 'text-slate-900 group-hover:text-blue-700'
                              }`}
                            >
                              {lever.title}
                            </span>
                            <span className="block text-xs text-slate-500 mt-0.5">
                              {lever.estimator}
                            </span>
                            {isBlocked && lever.suppressionReason && (
                              <span className="block text-xs text-red-700 mt-1.5 leading-relaxed">
                                {lever.suppressionReason}
                              </span>
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-3 text-right align-top font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              isBlocked
                                ? 'text-red-700 line-through'
                                : lever.riskDiffPp > 0
                                  ? 'text-slate-900'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {lever.riskDiffPp > 0 ? '+' : ''}
                            {lever.riskDiffPp.toFixed(2)} pp
                          </span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            [{ciLo.toFixed(1)}, {ciHi.toFixed(1)}]
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-middle hidden md:table-cell">
                          {isBlocked ? (
                            <span className="text-xs font-mono text-red-700">
                              Sign-Flip / Gate Fail
                            </span>
                          ) : (
                            <svg
                              viewBox="0 0 180 24"
                              className="w-full h-6 overflow-visible"
                              role="img"
                              aria-label={`95% CI from ${ciLo} to ${ciHi} percentage points`}
                            >
                              {/* Axis line */}
                              <line
                                x1="0"
                                y1="12"
                                x2="180"
                                y2="12"
                                stroke="#E2E8F0"
                                strokeWidth="1"
                              />
                              {/* Null line (0.0 pp) */}
                              <line
                                x1={`${zeroX * 1.8}`}
                                y1="3"
                                x2={`${zeroX * 1.8}`}
                                y2="21"
                                stroke="#94A3B8"
                                strokeWidth="1"
                                strokeDasharray="2 2"
                              />
                              {/* CI Whisker */}
                              <line
                                x1={`${toPctX(ciLo) * 1.8}`}
                                y1="12"
                                x2={`${toPctX(ciHi) * 1.8}`}
                                y2="12"
                                stroke={isSelected ? '#1D4ED8' : '#334155'}
                                strokeWidth="2"
                              />
                              <line
                                x1={`${toPctX(ciLo) * 1.8}`}
                                y1="8"
                                x2={`${toPctX(ciLo) * 1.8}`}
                                y2="16"
                                stroke={isSelected ? '#1D4ED8' : '#334155'}
                                strokeWidth="1.5"
                              />
                              <line
                                x1={`${toPctX(ciHi) * 1.8}`}
                                y1="8"
                                x2={`${toPctX(ciHi) * 1.8}`}
                                y2="16"
                                stroke={isSelected ? '#1D4ED8' : '#334155'}
                                strokeWidth="1.5"
                              />
                              {/* Point Estimate */}
                              <circle
                                cx={`${toPctX(lever.riskDiffPp) * 1.8}`}
                                cy="12"
                                r="3.5"
                                fill={isSelected ? '#1D4ED8' : '#0F172A'}
                              />
                            </svg>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right align-top font-mono tabular-nums whitespace-nowrap text-slate-700">
                          {isBlocked ? '—' : `${lever.rmstLossDays36m.toFixed(1)} d`}
                        </td>
                        <td className="py-3.5 px-5 text-right align-top whitespace-nowrap">
                          <span className={`font-mono text-sm ${getGradeTone(grade)}`}>
                            {grade === 'Blocked' ? 'Blocked' : `Grade ${grade}`}
                          </span>
                          <span className="block text-[11px] font-mono text-slate-500 mt-0.5">
                            RR {lever.relativeRisk.toFixed(2)}×
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Mechanism Decomposition Waterfall */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Causal Mechanism Decomposition (NDE + NIE)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Active lever: {activeLever.title}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                Total Causal Effect:{' '}
                <strong className="text-slate-900">
                  {activeLever.riskDiffPp > 0 ? '+' : ''}
                  {activeLever.riskDiffPp.toFixed(2)} pp
                </strong>
              </span>
            </div>

            {activeLever.gateStatus === 'suppressed' ? (
              <div className="py-6 flex items-start gap-3 text-sm text-red-800">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Mechanism Attribution Suppressed</p>
                  <p className="text-xs text-red-700 mt-1 leading-relaxed">
                    {activeLever.suppressionReason} Select any validated lever above to inspect
                    Shapley / DML mediation pathways.
                  </p>
                </div>
              </div>
            ) : (
              <div className="pt-4 space-y-5">
                {/* Horizontal Stacked Proportion Bar */}
                <div>
                  <div className="h-7 w-full flex rounded overflow-hidden border border-slate-200">
                    {activeLever.mechanisms.map((m) => {
                      const bg =
                        m.key === 'design'
                          ? 'bg-blue-700'
                          : m.key === 'software_process'
                            ? 'bg-slate-700'
                            : 'bg-amber-600';
                      return (
                        <div
                          key={m.key}
                          style={{ width: `${m.pct}%` }}
                          className={`${bg} flex items-center justify-center text-[11px] font-mono font-medium text-white truncate px-2`}
                          title={`${m.label}: ${m.pct}%`}
                        >
                          {m.pct >= 14 ? `${m.pct.toFixed(0)}%` : ''}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Waterfall Breakdown Rows */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {activeLever.mechanisms.map((m) => {
                    const swatch =
                      m.key === 'design'
                        ? 'bg-blue-700'
                        : m.key === 'software_process'
                          ? 'bg-slate-700'
                          : 'bg-amber-600';
                    const roleTag =
                      m.key === 'design'
                        ? 'Natural Direct Effect (Physical)'
                        : m.key === 'software_process'
                          ? 'Indirect Engineering Pathway'
                          : 'Surveillance / Detection Share';
                    return (
                      <div key={m.key} className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${swatch}`} />
                          <span className="text-xs font-medium text-slate-500">{roleTag}</span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{m.label}</p>
                        <p className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                          {m.pct.toFixed(1)}%{' '}
                          <span className="text-xs font-normal text-slate-500">
                            (+{m.ppContribution.toFixed(2)} pp)
                          </span>
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">{m.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 3. Diagnostics & /v1/causal/* Evidence Contract */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <h3 className="text-base font-semibold text-slate-900">
                  Identification Diagnostics &amp; API Evidence Contract
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowJson((s) => !s)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {showJson ? 'Hide JSON Contract' : 'Inspect /v1/causal JSON'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDossier}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export Audit Dossier</span>
                </button>
              </div>
            </div>

            {/* Key Diagnostics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 py-3 border-y border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Max Weighted SMD</p>
                <p className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {evidenceContract.diagnostics.max_weighted_smd.toFixed(3)}
                </p>
                <p className="text-[11px] text-slate-500">Target &lt; 0.100</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Effective Sample</p>
                <p className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {evidenceContract.diagnostics.effective_sample_size_pct}%
                </p>
                <p className="text-[11px] text-slate-500">Target &gt; 30%</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Tier-1 Exact Link</p>
                <p className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {evidenceContract.diagnostics.tier1_exact_linkage_pct}%
                </p>
                <p className="text-[11px] text-slate-500">K-num / UDI</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Placebo Refuter</p>
                <p className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  p = {evidenceContract.diagnostics.placebo_test_p_value.toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-500">Target p &gt; 0.05</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Negative Control</p>
                <p
                  className={`text-base font-mono font-semibold mt-0.5 ${
                    evidenceContract.diagnostics.negative_control_passed
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {evidenceContract.diagnostics.negative_control_passed ? 'Passed' : 'Failed'}
                </p>
                <p className="text-[11px] text-slate-500">Admin-typo NCO</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">E-Value (Pt / CI)</p>
                <p className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {evidenceContract.diagnostics.e_value_point_estimate} /{' '}
                  {evidenceContract.diagnostics.e_value_ci_lower}
                </p>
                <p className="text-[11px] text-slate-500">OVB robustness</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              <strong className="text-slate-800">Known Limitations &amp; ICH M14 Assumptions:</strong>{' '}
              {evidenceContract.diagnostics.known_limitations.join(' ')}
            </p>

            {showJson && (
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-slate-500">
                    GET /v1/causal/factors?k_number={device.kNumber}&amp;estimand=
                    {activeLever.estimandId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="bg-slate-900 text-slate-100 text-xs font-mono p-4 rounded-md overflow-x-auto leading-relaxed max-h-80">
                  {formattedJson}
                </pre>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
