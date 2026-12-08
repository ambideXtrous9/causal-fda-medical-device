import { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { PUBLISHED_ESS_COLLAPSE, PUBLISHED_MONTE_CARLO_SHOOTOUT } from '../data/rp360Data';
import { runMonteCarloStressTest } from '../engine/causalMath';
import type { MonteCarloParams } from '../engine/types';

export function BenchmarksView() {
  const [params, setParams] = useState<MonteCarloParams>({
    nDevices: 2000,
    seed: 2026,
    fuzzyLinkageErrorRate: 0.167,
    baselineRecallRate: 0.044,
    includeBadControlMaude: true,
  });

  const [runCount, setRunCount] = useState<number>(1);

  const liveSim = useMemo(() => runMonteCarloStressTest(params), [params, runCount]);

  // Scale helper for live bias bar (-12 pp to +12 pp)
  const barMin = -10;
  const barMax = 10;
  const xPos = (val: number) => {
    const c = Math.max(barMin, Math.min(barMax, val));
    return ((c - barMin) / (barMax - barMin)) * 100;
  };
  const zeroLine = xPos(0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <p className="text-xs font-medium text-blue-700">
          Section 6 · Mathematical &amp; Semi-Synthetic Monte Carlo Proofs
        </p>
        <h1 className="text-xl font-semibold text-slate-900 mt-0.5">
          Estimator Validation Shootout &amp; Longitudinal ESS Collapse
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Calibrated to real FDA Class-II conditions (4.37% 24-month recall rate, nonlinear
          confounding, heterogeneous SaMD vs. Hardware effects, and the 16.7% fuzzy linkage error
          measured in Nov 2026). Data engineering traps dominate model choice by 6× to 60×.
        </p>
      </section>

      {/* Interactive In-Browser Monte Carlo Stress Tester */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live In-Browser Monte Carlo Stress Tester
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Executes a live seeded FDA DGP with 2-fold Cross-Fitted TMLE, Cross-Fitted AIPW, Linear
              IPW, OLS, Fuzzy Linkage Attenuation, and Collider Bad Control.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setParams((prev) => ({ ...prev, seed: prev.seed + 17 }));
              setRunCount((c) => c + 1);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Re-Run New Monte Carlo Seed (#{params.seed})</span>
          </button>
        </div>

        {/* Interactive Parameter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 bg-slate-50 border border-slate-200 rounded-md p-4">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="mc-fuzzy" className="font-medium text-slate-700">
                Fuzzy Linkage Error Rate
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {(params.fuzzyLinkageErrorRate * 100).toFixed(1)}%
              </span>
            </div>
            <input
              id="mc-fuzzy"
              type="range"
              min={0}
              max={0.3}
              step={0.01}
              value={params.fuzzyLinkageErrorRate}
              onChange={(e) =>
                setParams((p) => ({ ...p, fuzzyLinkageErrorRate: Number(e.target.value) }))
              }
              className="w-full"
            />
            <p className="text-[11px] text-slate-500 mt-0.5">Nov 2026 audit default: 16.7%</p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="mc-n" className="font-medium text-slate-700">
                Simulated Cohort Size (N)
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {params.nDevices.toLocaleString()}
              </span>
            </div>
            <input
              id="mc-n"
              type="range"
              min={800}
              max={4000}
              step={400}
              value={params.nDevices}
              onChange={(e) => setParams((p) => ({ ...p, nDevices: Number(e.target.value) }))}
              className="w-full"
            />
            <p className="text-[11px] text-slate-500 mt-0.5">Devices per Monte Carlo draw</p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="mc-rate" className="font-medium text-slate-700">
                Baseline 24m Recall Rate
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {(params.baselineRecallRate * 100).toFixed(1)}%
              </span>
            </div>
            <input
              id="mc-rate"
              type="range"
              min={0.025}
              max={0.08}
              step={0.005}
              value={params.baselineRecallRate}
              onChange={(e) =>
                setParams((p) => ({ ...p, baselineRecallRate: Number(e.target.value) }))
              }
              className="w-full"
            />
            <p className="text-[11px] text-slate-500 mt-0.5">
              Realized rate: {liveSim.observedRecallRatePct}%
            </p>
          </div>

          <div className="flex flex-col justify-center">
            <label className="inline-flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={params.includeBadControlMaude}
                onChange={(e) =>
                  setParams((p) => ({ ...p, includeBadControlMaude: e.target.checked }))
                }
                className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span className="text-xs font-medium text-slate-700 leading-snug">
                Include Bad Control (+Post-Clearance MAUDE Collider)
              </span>
            </label>
          </div>
        </div>

        {/* Live Estimator Results Table + Bias Whisker Plot */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-3">Estimator / Failure Mode</th>
                <th className="py-2.5 px-3 text-right">Est. ATE (pp)</th>
                <th className="py-2.5 px-3 text-right">Bias (pp)</th>
                <th className="py-2.5 px-3 text-right">Rel. Bias</th>
                <th className="py-2.5 px-4 w-56 hidden md:table-cell">ATE Recovery Scale (−10 to +10 pp)</th>
                <th className="py-2.5 px-3">Diagnostic Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {liveSim.rows.map((row) => {
                const isTruth = row.category === 'truth';
                const isRec = row.category === 'recommended';
                const isTrap = row.category === 'trap';
                const truthX = xPos(liveSim.trueAtePp);
                const estX = xPos(row.estimatedAtePp);

                return (
                  <tr
                    key={row.id}
                    className={
                      isTruth
                        ? 'bg-slate-50 font-semibold'
                        : isTrap
                          ? 'bg-red-50/35'
                          : isRec
                            ? 'bg-blue-50/30'
                            : ''
                    }
                  >
                    <td className="py-2.5 px-3 font-medium text-slate-900">{row.label}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                        row.estimatedAtePp < 0
                          ? 'text-red-700'
                          : isRec
                            ? 'text-blue-800'
                            : 'text-slate-900'
                      }`}
                    >
                      {row.estimatedAtePp > 0 ? '+' : ''}
                      {row.estimatedAtePp.toFixed(3)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                        Math.abs(row.biasPp) > 1.5 ? 'text-red-700 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      {row.biasPp > 0 ? '+' : ''}
                      {row.biasPp.toFixed(3)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                        Math.abs(row.relativeBiasPct) > 25 ? 'text-red-700 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      {row.relativeBiasPct > 0 ? '+' : ''}
                      {row.relativeBiasPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-4 hidden md:table-cell">
                      <svg viewBox="0 0 200 20" className="w-full h-5">
                        <line x1="0" y1="10" x2="200" y2="10" stroke="#E2E8F0" strokeWidth="1" />
                        {/* Zero reference */}
                        <line
                          x1={zeroLine * 2}
                          y1="2"
                          x2={zeroLine * 2}
                          y2="18"
                          stroke="#94A3B8"
                          strokeWidth="1"
                        />
                        {/* Ground truth target reference */}
                        <line
                          x1={truthX * 2}
                          y1="2"
                          x2={truthX * 2}
                          y2="18"
                          stroke="#15803D"
                          strokeWidth="1.2"
                          strokeDasharray="2 2"
                        />
                        {/* Bias span bar from truth to estimate */}
                        {!isTruth && (
                          <line
                            x1={truthX * 2}
                            y1="10"
                            x2={estX * 2}
                            y2="10"
                            stroke={isTrap ? '#B91C1C' : isRec ? '#1D4ED8' : '#64748B'}
                            strokeWidth="3"
                            strokeOpacity="0.65"
                          />
                        )}
                        <circle
                          cx={estX * 2}
                          cy="10"
                          r="3.5"
                          fill={isTruth ? '#15803D' : isTrap ? '#B91C1C' : isRec ? '#1D4ED8' : '#334155'}
                        />
                      </svg>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{row.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Published 10-Seed Master Proof + Longitudinal Monthly IPW-MSM Weight Collapse */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Proof 1: Published 10-Seed Shootout (N=12,000) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Executed Proof 1: 10-Seed Master Benchmark (N = 12,000 / run)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              250 clustered manufacturers · 4.37% Class-II recall rate · True ATE = +3.144 pp
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  <th className="py-2.5 px-3">Estimator / Trap</th>
                  <th className="py-2.5 px-2 text-right">Est (pp)</th>
                  <th className="py-2.5 px-2 text-right">Bias</th>
                  <th className="py-2.5 px-2 text-right">RMSE</th>
                  <th className="py-2.5 px-3 text-right">Rel. Bias</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {PUBLISHED_MONTE_CARLO_SHOOTOUT.map((r) => (
                  <tr
                    key={r.id}
                    className={
                      r.category === 'recommended'
                        ? 'bg-blue-50/40'
                        : r.category === 'trap'
                          ? 'bg-red-50/35'
                          : ''
                    }
                  >
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-slate-900 block">{r.estimator}</span>
                      <span className="text-[11px] text-slate-500">{r.takeaway}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {r.meanEstPp > 0 ? '+' : ''}
                      {r.meanEstPp.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {r.meanBiasPp > 0 ? '+' : ''}
                      {r.meanBiasPp.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {r.rmsePp.toFixed(3)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        r.category === 'trap'
                          ? 'text-red-700'
                          : r.category === 'recommended'
                            ? 'text-emerald-700'
                            : 'text-slate-700'
                      }`}
                    >
                      {r.relBiasPct > 0 ? '+' : ''}
                      {r.relBiasPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Proof 2: Longitudinal Monthly IPW-MSM Weight Collapse */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Executed Proof 2: Monthly IPW-MSM Weight Collapse
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Simulated N = 10,000 devices with time-varying treatment-confounder feedback. Proves why
              RP360 uses Quarterly LMTP instead of monthly IPW.
            </p>
          </div>

          {/* Crisp SVG ESS Retention Bar Chart */}
          <div className="space-y-3 pt-1">
            {PUBLISHED_ESS_COLLAPSE.map((row) => (
              <div key={row.horizon} className="space-y-1">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-900">{row.horizon}</span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      row.viable ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {row.retainedPct.toFixed(1)}% retained (ESS {row.ess.toLocaleString()})
                  </span>
                </div>
                <div className="h-3 w-full bg-slate-100 rounded-xs overflow-hidden">
                  <div
                    className={`h-full ${row.viable ? 'bg-blue-700' : 'bg-red-600'}`}
                    style={{ width: `${Math.max(1.8, row.retainedPct)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono text-slate-500">
                  <span>{row.verdict}</span>
                  <span>
                    Max W: {row.maxWeight} · P99: {row.p99Weight}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
            <strong className="text-slate-800">Architectural Consequence:</strong> Multiplying monthly
            inverse probability weights over 24 months destroys{' '}
            <span className="font-mono font-semibold text-red-700">98.6%</span> of effective sample
            size (ESS = 142.4 / 10,000). RP360 Layer 2 exclusively deploys{' '}
            <strong className="text-slate-800">Quarterly Sequential TTE &amp; Doubly Robust LMTP</strong>.
          </div>
        </section>
      </div>
    </div>
  );
}
