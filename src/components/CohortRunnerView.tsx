import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, Upload, XCircle } from 'lucide-react';
import {
  COMMERCIAL_TIERS,
  FOUR_LAYER_STACK,
  ROADMAP_MILESTONES,
  SCIENTIFIC_BIBLIOGRAPHY,
} from '../data/rp360Data';
import {
  exportCohortToCsv,
  generateSampleCohort,
  parseCohortCsv,
  runCohortCausalPipeline,
} from '../engine/cohortEstimator';
import type { CohortRow } from '../engine/types';

type SubTab = 'cohort_runner' | 'architecture' | 'commercial_roadmap';

export function CohortRunnerView() {
  const [subTab, setSubTab] = useState<SubTab>('cohort_runner');
  const [activeVertical, setActiveVertical] = useState<'FRN' | 'LLZ' | 'FDS' | 'CUSTOM'>('FRN');
  const [cohortRows, setCohortRows] = useState<CohortRow[]>(() => generateSampleCohort('FRN', 540));
  const [restrictTier1Only, setRestrictTier1Only] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pipeline = useMemo(
    () => runCohortCausalPipeline(cohortRows, { restrictTier1Only }),
    [cohortRows, restrictTier1Only],
  );

  const loadSample = (vertical: 'FRN' | 'LLZ' | 'FDS') => {
    setUploadError(null);
    setUploadedFilename(null);
    setActiveVertical(vertical);
    setCohortRows(generateSampleCohort(vertical, 540));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = parseCohortCsv(text);
      if (parsed.error) {
        setUploadError(parsed.error);
        return;
      }
      setUploadError(null);
      setUploadedFilename(file.name);
      setActiveVertical('CUSTOM');
      setCohortRows(parsed.rows);
    };
    reader.readAsText(file);
  };

  const handleDownloadSampleCsv = () => {
    const csv = exportCohortToCsv(cohortRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rp360-clickhouse-cohort-${activeVertical.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadEvidenceJson = () => {
    const blob = new Blob([JSON.stringify(pipeline.evidenceContract, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rp360-live-causal-evidence-${activeVertical.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigation Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-blue-700">
            ClickHouse Cohort Execution · 4-Layer Polyglot Stack · M1–M4 Productization Blueprint
          </p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5">
            Live Cohort Estimator &amp; Production Blueprint
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Blueprint Sections"
          className="inline-flex max-w-full overflow-x-auto p-0.5 bg-slate-100 border border-slate-200 rounded-md self-start"
        >
          {(
            [
              { id: 'cohort_runner', label: 'Live Cohort Runner' },
              { id: 'architecture', label: '4-Layer Architecture' },
              { id: 'commercial_roadmap', label: 'Commercial & Roadmap' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={subTab === t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                subTab === t.id
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: LIVE CLICKHOUSE COHORT RUNNER */}
      {subTab === 'cohort_runner' && (
        <div className="space-y-6">
          {/* Cohort Ingestion & Sensitivity Controls */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 mr-1">
                  Load Class-II Vertical:
                </span>
                {(
                  [
                    { id: 'FRN', label: 'FRN · Infusion Pumps' },
                    { id: 'LLZ', label: 'LLZ · SaMD Imaging' },
                    { id: 'FDS', label: 'FDS · GI Endoscopes' },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={activeVertical === v.id}
                    onClick={() => loadSample(v.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      activeVertical === v.id
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                  aria-label="Upload ClickHouse Cohort CSV"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload ClickHouse CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export CSV Schema</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadEvidenceJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download Evidence JSON</span>
                </button>
              </div>
            </div>

            {uploadError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-md px-4 py-2.5 text-xs text-red-800"
              >
                <strong>CSV Validation Error:</strong> {uploadError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200 text-xs">
              <div className="text-slate-600">
                Active dataset:{' '}
                <strong className="text-slate-900 font-mono">
                  {uploadedFilename ?? `ClickHouse ${activeVertical} Synthetic Benchmark Cohort`}
                </strong>{' '}
                · {pipeline.nTotalRows} raw rows deduplicated to{' '}
                <strong className="text-slate-900 font-mono">{pipeline.nParentEventsDeduped}</strong>{' '}
                parent actions ({pipeline.uniqueRawFirms} raw firm strings →{' '}
                {pipeline.uniqueCanonicalFirms} canonical manufacturers).
              </div>

              <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={restrictTier1Only}
                  onChange={(e) => setRestrictTier1Only(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Tier-1 Exact Match Sensitivity ({pipeline.tier1Pct}% of cohort)</span>
              </label>
            </div>
          </section>

          {/* Live Estimation Output KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Cross-Fitted TMLE ATE</p>
              <p className="text-2xl font-mono font-semibold tabular-nums text-blue-700 mt-1">
                {pipeline.tmleAtePp > 0 ? '+' : ''}
                {pipeline.tmleAtePp.toFixed(2)}
                <span className="text-xs font-normal ml-1">pp</span>
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                95% CI [{pipeline.tmleCi95Pp[0].toFixed(1)}, {pipeline.tmleCi95Pp[1].toFixed(1)}]
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Cross-Fitted AIPW Check</p>
              <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {pipeline.aipwAtePp > 0 ? '+' : ''}
                {pipeline.aipwAtePp.toFixed(2)}
                <span className="text-xs font-normal ml-1">pp</span>
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                Firm-clustered SE ±{pipeline.tmleSeClusteredPp.toFixed(2)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Unadjusted vs. Bad Control</p>
              <p className="text-lg font-mono font-semibold tabular-nums text-slate-900 mt-1">
                +{pipeline.unadjustedDiffPp.toFixed(1)} /{' '}
                <span className="text-red-700">{pipeline.badControlAtePp.toFixed(1)}</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Raw diff vs. +MAUDE trap</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Event &amp; Competing Rate</p>
              <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {pipeline.class2EventRatePct}%
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                Class-I competing: {pipeline.competingClass1RatePct}%
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">7-Gate Release Verdict</p>
              <p
                className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${
                  pipeline.overallGrade === 'Blocked' ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {pipeline.overallGrade === 'Blocked' ? 'Blocked' : `Grade ${pipeline.overallGrade}`}
              </p>
              <p className="text-[11px] font-mono text-slate-500 mt-1">
                {pipeline.gatesPassedCount} / 7 Refutation Gates Passed
              </p>
            </div>
          </section>

          {/* Diagnostic Visuals: Love Plot (SMD) + Propensity Overlap Histogram + 7 Gates */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Covariate Balance Love Plot & Propensity Overlap */}
            <div className="lg:col-span-5 space-y-6">
              {/* Covariate Balance Love Plot */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Gate 3: Covariate Balance Love Plot (SMD &lt; 0.10)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hollow circle = Unweighted · Solid blue = Propensity-weighted
                  </p>
                </div>

                <div className="space-y-3">
                  {pipeline.balanceItems.map((item) => {
                    const maxAxis = 0.5;
                    const xUnw = Math.min(100, (item.smdUnweighted / maxAxis) * 100);
                    const xW = Math.min(100, (item.smdWeighted / maxAxis) * 100);
                    const xThresh = (0.1 / maxAxis) * 100;
                    return (
                      <div key={item.covariate} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700 font-medium">{item.covariate}</span>
                          <span className="font-mono tabular-nums text-slate-600">
                            {item.smdUnweighted.toFixed(3)} →{' '}
                            <strong
                              className={
                                item.smdWeighted < 0.1 ? 'text-emerald-700' : 'text-red-700'
                              }
                            >
                              {item.smdWeighted.toFixed(3)}
                            </strong>
                          </span>
                        </div>
                        <svg viewBox="0 0 240 16" className="w-full h-4">
                          <line x1="0" y1="8" x2="240" y2="8" stroke="#E2E8F0" strokeWidth="1" />
                          <line
                            x1={(xThresh / 100) * 240}
                            y1="1"
                            x2={(xThresh / 100) * 240}
                            y2="15"
                            stroke="#B91C1C"
                            strokeWidth="1"
                            strokeDasharray="2 2"
                          />
                          <line
                            x1={(xW / 100) * 240}
                            y1="8"
                            x2={(xUnw / 100) * 240}
                            y2="8"
                            stroke="#94A3B8"
                            strokeWidth="1.5"
                          />
                          <circle
                            cx={(xUnw / 100) * 240}
                            cy="8"
                            r="3.5"
                            fill="#FFFFFF"
                            stroke="#64748B"
                            strokeWidth="1.5"
                          />
                          <circle
                            cx={(xW / 100) * 240}
                            cy="8"
                            r="3.8"
                            fill={item.smdWeighted < 0.1 ? '#1D4ED8' : '#B91C1C'}
                          />
                        </svg>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Propensity Overlap Histogram */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Gate 2: Propensity Score Overlap — e(X)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Blue = Treated (Recalled Predicate) · Slate = Control (Clean Predicate)
                  </p>
                </div>

                <div className="grid grid-cols-5 gap-2 items-end h-32 pt-2">
                  {pipeline.propensityHistogram.map((b) => (
                    <div key={b.bin} className="flex flex-col items-center gap-1 h-full justify-end">
                      <div className="flex items-end gap-1 w-full justify-center h-24">
                        <div
                          className="w-3.5 bg-blue-700 rounded-t-xs"
                          style={{ height: `${Math.max(4, b.treatedPct * 1.35)}%` }}
                          title={`Treated: ${b.treatedPct}%`}
                        />
                        <div
                          className="w-3.5 bg-slate-400 rounded-t-xs"
                          style={{ height: `${Math.max(4, b.controlPct * 1.35)}%` }}
                          title={`Control: ${b.controlPct}%`}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">{b.bin}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Live 7-Gate Refutation Execution Log */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Live 7-Gate Refutation Execution Report
                </h2>
                <span className="text-xs font-mono text-slate-500">
                  Linkage Tier 1/2/3: {pipeline.tier1Pct}% / {pipeline.tier2Pct}% / {pipeline.tier3Pct}%
                </span>
              </div>

              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {pipeline.gates.map((gate) => (
                  <div
                    key={gate.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        {gate.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
                        )}
                        <span className="text-sm font-semibold text-slate-900">
                          0{gate.gateNumber}. {gate.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 pl-6">{gate.detail}</p>
                    </div>
                    <div className="sm:text-right pl-6 sm:pl-0 shrink-0">
                      <p
                        className={`text-xs font-mono font-semibold tabular-nums ${
                          gate.passed ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {gate.passed ? 'Passed' : 'Failed'} · {gate.metricValue}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">{gate.threshold}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 4-LAYER POLYGLOT ARCHITECTURE & BIBLIOGRAPHY */}
      {subTab === 'architecture' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                4-Layer Polyglot Causal Engine (Python + R Microservices)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ClickHouse Bulk Snapshots → Entity Resolution &amp; Point-in-Time Panel Builder →
                Python/R Estimation Workers → 7-Gate Refutation CI/CD → RP360 FastAPI
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-3">Layer</th>
                    <th className="py-2.5 px-3">Operational Question</th>
                    <th className="py-2.5 px-3">Primary Verified Model</th>
                    <th className="py-2.5 px-3">Peer-Reviewed Foundation</th>
                    <th className="py-2.5 px-3">Runtime Engine</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {FOUR_LAYER_STACK.map((row) => (
                    <tr key={row.layer} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 align-top">
                        <span className="font-mono font-semibold text-blue-800 block">
                          {row.layer}
                        </span>
                        <span className="text-slate-900 font-medium">{row.name}</span>
                      </td>
                      <td className="py-3 px-3 align-top text-slate-600 max-w-xs">{row.question}</td>
                      <td className="py-3 px-3 align-top font-medium text-slate-900">{row.model}</td>
                      <td className="py-3 px-3 align-top text-slate-600">{row.foundation}</td>
                      <td className="py-3 px-3 align-top font-mono text-slate-700">{row.runtime}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Verified Scientific &amp; Regulatory Bibliography (12 Core References)
            </h2>
            <ol className="space-y-2 text-xs text-slate-700 list-decimal pl-5">
              {SCIENTIFIC_BIBLIOGRAPHY.map((ref) => (
                <li key={ref} className="leading-relaxed">
                  {ref}
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      {/* TAB 3: COMMERCIAL TIERS & 16-WEEK ROADMAP */}
      {subTab === 'commercial_roadmap' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Commercial Productization: 4 High-Value B2B Tiers
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Public FDA data launches Tier 1 immediately; tenant-isolated Enterprise QMS Fusion
                eliminates denominator confounding and upgrades evidence from Grade B+ to Grade A.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {COMMERCIAL_TIERS.map((tier) => (
                <div
                  key={tier.tierName}
                  className="border border-slate-200 rounded-md p-4 space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono text-blue-700">
                      {tier.persona} · {tier.gradeTier}
                    </p>
                    <h3 className="text-base font-semibold text-slate-900">{tier.tierName}</h3>
                    <p className="text-xs text-slate-700 leading-relaxed">{tier.useCase}</p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      <strong className="text-slate-700">Why predictive ML fails:</strong>{' '}
                      {tier.whyPredictiveFails}
                    </p>
                  </div>
                  <p className="text-xs font-mono font-medium text-slate-800 pt-2 border-t border-slate-100">
                    Packaging: {tier.packaging}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                16-Week Execution Roadmap (Milestones M1–M4)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Staged Go / No-Go scientific exit gates from ClickHouse bulk ingestion to MedTech
                design-partner pilot.
              </p>
            </div>

            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {ROADMAP_MILESTONES.map((m) => (
                <div
                  key={m.id}
                  className="py-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start text-xs"
                >
                  <div className="lg:col-span-3">
                    <span className="font-mono font-semibold text-blue-700">
                      {m.id} · {m.timeline}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900 mt-0.5">{m.title}</h3>
                  </div>
                  <div className="lg:col-span-5 text-slate-600 leading-relaxed">
                    <strong className="text-slate-800 block mb-0.5">Deliverables</strong>
                    {m.deliverables}
                  </div>
                  <div className="lg:col-span-4 text-slate-700 leading-relaxed">
                    <strong className="text-emerald-800 block mb-0.5">Go / No-Go Exit Gate</strong>
                    {m.exitGate}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
