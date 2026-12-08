import { useState } from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { DATA_PATHOLOGIES, OPENFDA_TABLES_AUDIT } from '../data/rp360Data';

interface DagNodeInfo {
  id: string;
  label: string;
  timing: string;
  role: string;
  variables: string[];
  rule: string;
}

const DAG_NODES: Record<string, DagNodeInfo> = {
  X: {
    id: 'X',
    label: 'Baseline Confounders X',
    timing: 'Frozen strictly at t <= t₀',
    role: 'Adjustment Set (Must Condition)',
    variables: [
      'Product code risk tier & specialty panel (raw_classification)',
      'Canonical manufacturer size, geography & prior recall rate',
      'Device modality (Hardware / Implantable / SaMD-AI) & clearance era',
      'Prior facility inspection / enforcement baseline (raw_enforcement)',
    ],
    rule: 'Every confounder is strictly frozen at or prior to 510(k) decision_date to prevent immortal-time bias and temporal leakage.',
  },
  W: {
    id: 'W',
    label: 'Intervenable Lever W',
    timing: 'Assigned at Time Zero (t₀)',
    role: 'Well-Defined Treatment Exposure',
    variables: [
      'Recalled predicate lineage (parsed from 510(k) Summary PDFs)',
      'Ancestral predicate chain depth & age',
      '510(k) pathway (Traditional / Special / Clinical vs. Bench)',
    ],
    rule: 'Must satisfy Causal Consistency (a concrete engineering or regulatory choice). Raw MAUDE count is strictly prohibited as W.',
  },
  U: {
    id: 'U',
    label: 'Unobserved Confounding U',
    timing: 'Latent (Unmeasured in Public FDA)',
    role: 'Sensitivity-Bounded Latent Factor',
    variables: [
      'Internal R&D engineering rigor & design culture',
      'Unreported pre-market design debt',
      'Supplier sub-tier material variance',
    ],
    rule: 'Cannot be conditioned on directly; quantified via VanderWeele E-values and Cinelli-Hazlett OVB bounds (Gate 7).',
  },
  Z: {
    id: 'Z',
    label: 'Exposure & Reporting Z',
    timing: 'Post-Market Latent Denominator',
    role: 'Missing Denominator & Reporting Propensity',
    variables: [
      'Installed base (units shipped / procedures performed)',
      'Hospital clinical-engineering reporting intensity',
      'Manufacturer late-reporting compliance propensity',
    ],
    rule: 'Observed MDR = True Failure Rate × Installed Base × Reporting Propensity. Resolved directly in Enterprise QMS-Fused Tier.',
  },
  M_phys: {
    id: 'M_phys',
    label: 'Latent Physical Defects',
    timing: 'Post-Clearance (t > t₀)',
    role: 'Physical Engineering Mediators',
    variables: [
      'Design control gaps (21 CFR 820.30)',
      'Manufacturing process control / material drift (820.70)',
      'Software change & V&V regression faults',
    ],
    rule: 'Decomposed via Layer 3 DML Causal Mediation and DoWhy-GCM Shapley attribution.',
  },
  M_obs: {
    id: 'M_obs',
    label: 'Post-Clearance MAUDE / 483',
    timing: 'Post-Clearance (t > t₀)',
    role: 'Surveillance Mediator & Collider Hazard',
    variables: [
      'Reported MAUDE malfunction / injury velocity',
      'Post-clearance FDA Form 483 / inspection escalation',
      'Internal HHE & investigation trigger latency',
    ],
    rule: 'NEVER condition on M_obs when estimating pre-market 510(k) causal effects! Conditioning opens collider W → M_obs ← Z/U → Y and flips causal sign (−320.8% bias).',
  },
  Y: {
    id: 'Y',
    label: 'Competing-Risk Outcome (T, Δ)',
    timing: 'Follow-Up (t₀ → 12/24/36/60m)',
    role: 'Parent res_event_number Survival Target',
    variables: [
      'Δ = 1: First Class-II Recall initiation date (Primary Target)',
      'Δ = 2: First Class-I Recall (Competing Risk)',
      'Δ = 3: First Class-III Recall (Competing Risk)',
      'Δ = 0: Right-Censored (Active at study end)',
    ],
    rule: 'Always modeled at deduplicated parent res_event_number grain using event_date_initiated—never SKU row grain or termination_date.',
  },
};

const SEVEN_GATES = [
  {
    num: 1,
    name: 'DAG Falsification (gcm.falsify_graph)',
    target: 'Implied conditional independencies hold',
    sampleResult: 'Passed · 0 temporal violations',
    purpose: 'Rejects graphs where observed data contradict d-separation or temporal ordering.',
  },
  {
    num: 2,
    name: 'Positivity & Overlap Audit',
    target: 'e(X) ∈ [0.05, 0.95] & ESS > 30%',
    sampleResult: 'Passed · 78.4% ESS retained',
    purpose: 'Prevents extrapolation where no comparable treated/control clearances exist.',
  },
  {
    num: 3,
    name: 'Covariate Balance Gate',
    target: 'Max Weighted SMD < 0.100',
    sampleResult: 'Passed · Max SMD 0.042',
    purpose: 'Confirms propensity weighting removes baseline manufacturer & modality imbalance.',
  },
  {
    num: 4,
    name: 'Placebo Treatment Refuter',
    target: 'Permuted W collapses τ → 0 (p > 0.05)',
    sampleResult: 'Passed · p = 0.68',
    purpose: 'Detects pipeline leakage, overfitting, or spurious finite-sample artifacts.',
  },
  {
    num: 5,
    name: 'Negative Control Outcome (NCO)',
    target: 'Null effect on admin / packaging-typo recalls',
    sampleResult: 'Passed · +0.14 pp (CI crosses 0)',
    purpose: 'Flags residual firm-level unmeasured confounding if design levers predict typos.',
  },
  {
    num: 6,
    name: 'Temporal Out-of-Time Replication',
    target: 'Stable causal sign (2015–2021 vs. 2022–2026)',
    sampleResult: 'Passed · +2.8 pp vs. +3.3 pp',
    purpose: 'Verifies estimates generalize across regulatory shifts and OpenFDA refreshes.',
  },
  {
    num: 7,
    name: 'Quantitative OVB Sensitivity',
    target: 'E-Value & Cinelli-Hazlett robustness bounds',
    sampleResult: 'Passed · E-Value 3.98 (CI 2.61)',
    purpose: 'Quantifies exact strength of unmeasured confounding required to nullify results.',
  },
];

const RED_LINES = [
  'Never select causal models using ROC-AUC or PR-AUC (predictive metrics reward confounding and post-treatment leakage).',
  'Never condition on post-treatment MAUDE or post-clearance inspections when estimating pre-market 510(k) effects.',
  'Never treat raw MAUDE counts as a causal device quality intervention (violates causal consistency).',
  'Never use recall termination_date as the event date (use event_date_initiated frozen at first classification timestamp).',
  'Never blend causal ATE/CATE numbers mathematically into RP360’s 0–1000 predictive risk score.',
  'Never deploy automated causal discovery (PC/NOTEARS) graphs directly to production without domain review.',
];

export function DagAndGatesView() {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('M_obs');
  const [simulateBadControl, setSimulateBadControl] = useState<boolean>(false);
  const [activeTrack, setActiveTrack] = useState<'track_a' | 'track_b'>('track_a');

  const activeNode = DAG_NODES[selectedNodeId] ?? DAG_NODES.W;

  return (
    <div className="space-y-6">
      {/* Interactive Time-Indexed Causal DAG */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-blue-700">
              21 CFR 820 &amp; 510(k) Temporal Identification · FDA RWE / ICH M14
            </p>
            <h1 className="text-xl font-semibold text-slate-900 mt-0.5">
              Time-Indexed Domain Causal DAG &amp; Collider Trap Proof
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-pressed={simulateBadControl}
              onClick={() => {
                setSimulateBadControl((v) => !v);
                setSelectedNodeId('M_obs');
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                simulateBadControl
                  ? 'bg-red-700 text-white border-red-700 hover:bg-red-800'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {simulateBadControl
                ? 'Bad Control Active: Conditioning on MAUDE'
                : 'Simulate Bad Control (+Post-Clearance MAUDE)'}
            </button>
          </div>
        </div>

        {/* Bad Control Warning Banner (when toggled) */}
        {simulateBadControl && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-red-900">
                  Collider Path Opened: Conditioning on Post-Clearance MAUDE Flips Causal Sign
                </p>
                <p className="text-xs text-red-800 mt-0.5">
                  Conditioning on M_obs opens spurious backdoor path W → M_obs ← Z / U → Outcome.
                  Simulated ATE flips from +3.144 pp to −6.943 pp (−320.8% bias).
                </p>
              </div>
            </div>
            <div className="font-mono tabular-nums text-right shrink-0">
              <p className="text-xs text-red-700">Estimated ATE</p>
              <p className="text-lg font-bold text-red-800">−6.943 pp</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive SVG DAG Canvas */}
          <div className="lg:col-span-8 overflow-x-auto bg-slate-50 border border-slate-200 rounded-md p-3">
            <svg
              viewBox="0 0 760 360"
              className="w-full h-auto min-w-[600px]"
              role="img"
              aria-label="Time-indexed causal directed acyclic graph for FDA Class-II medical device recalls"
            >
              <defs>
                <marker
                  id="arrow-slate"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
                </marker>
                <marker
                  id="arrow-blue"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#1D4ED8" />
                </marker>
                <marker
                  id="arrow-red"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#B91C1C" />
                </marker>
              </defs>

              {/* Time Zone Columns */}
              <rect x="8" y="10" width="218" height="340" rx="6" fill="#FFFFFF" stroke="#E2E8F0" />
              <text x="20" y="30" className="fill-slate-500 text-[10.5px] font-mono">
                TIME ZERO (t &lt;= t₀)
              </text>

              <rect x="238" y="10" width="286" height="340" rx="6" fill="#FFFFFF" stroke="#E2E8F0" />
              <text x="250" y="30" className="fill-slate-500 text-[10.5px] font-mono">
                POST-CLEARANCE MECHANISMS (t &gt; t₀)
              </text>

              <rect x="536" y="10" width="216" height="340" rx="6" fill="#FFFFFF" stroke="#E2E8F0" />
              <text x="548" y="30" className="fill-slate-500 text-[10.5px] font-mono">
                SURVIVAL OUTCOME (T, Δ)
              </text>

              {/* Causal Edges */}
              {/* X -> W */}
              <line
                x1="117"
                y1="110"
                x2="117"
                y2="160"
                stroke="#64748B"
                strokeWidth="1.6"
                markerEnd="url(#arrow-slate)"
              />
              {/* X -> M_phys */}
              <path
                d="M 214 82 C 236 82, 238 120, 258 120"
                fill="none"
                stroke="#64748B"
                strokeWidth="1.4"
                markerEnd="url(#arrow-slate)"
              />
              {/* X -> Y (top arc) */}
              <path
                d="M 214 64 C 345 24, 505 24, 635 128"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.3"
                strokeDasharray="4 3"
                markerEnd="url(#arrow-slate)"
              />
              {/* W -> M_phys */}
              <path
                d="M 214 186 C 236 186, 236 135, 258 135"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="2.2"
                markerEnd="url(#arrow-blue)"
              />
              {/* W -> M_obs */}
              <path
                d="M 214 202 C 238 202, 238 232, 258 232"
                fill="none"
                stroke={simulateBadControl ? '#B91C1C' : '#1D4ED8'}
                strokeWidth={simulateBadControl ? '2.8' : '2'}
                markerEnd={simulateBadControl ? 'url(#arrow-red)' : 'url(#arrow-blue)'}
              />
              {/* U -> W & U -> M_phys */}
              <line
                x1="117"
                y1="274"
                x2="117"
                y2="232"
                stroke="#94A3B8"
                strokeWidth="1.4"
                strokeDasharray="3 3"
                markerEnd="url(#arrow-slate)"
              />
              <path
                d="M 214 298 C 248 298, 248 155, 258 155"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.3"
                strokeDasharray="3 3"
                markerEnd="url(#arrow-slate)"
              />
              {/* Z -> M_obs (Collider Arm!) */}
              <line
                x1="380"
                y1="286"
                x2="380"
                y2="262"
                stroke={simulateBadControl ? '#B91C1C' : '#94A3B8'}
                strokeWidth={simulateBadControl ? '2.8' : '1.4'}
                strokeDasharray={simulateBadControl ? undefined : '3 3'}
                markerEnd={simulateBadControl ? 'url(#arrow-red)' : 'url(#arrow-slate)'}
              />
              {/* Z -> Y (Collider Arm to Outcome!) */}
              <path
                d="M 498 308 C 565 308, 610 265, 642 224"
                fill="none"
                stroke={simulateBadControl ? '#B91C1C' : '#94A3B8'}
                strokeWidth={simulateBadControl ? '2.8' : '1.4'}
                strokeDasharray={simulateBadControl ? undefined : '3 3'}
                markerEnd={simulateBadControl ? 'url(#arrow-red)' : 'url(#arrow-slate)'}
              />
              {/* M_phys -> M_obs */}
              <line
                x1="380"
                y1="164"
                x2="380"
                y2="196"
                stroke="#64748B"
                strokeWidth="1.6"
                markerEnd="url(#arrow-slate)"
              />
              {/* M_phys -> Y */}
              <path
                d="M 498 134 C 525 134, 525 160, 550 160"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="2.2"
                markerEnd="url(#arrow-blue)"
              />
              {/* M_obs -> Y */}
              <path
                d="M 498 228 C 525 228, 525 190, 550 190"
                fill="none"
                stroke={simulateBadControl ? '#B91C1C' : '#64748B'}
                strokeWidth={simulateBadControl ? '2.4' : '1.8'}
                markerEnd={simulateBadControl ? 'url(#arrow-red)' : 'url(#arrow-slate)'}
              />

              {/* Interactive Nodes */}
              {(
                [
                  { id: 'X', x: 20, y: 50, w: 194, h: 60, title: 'Baseline Confounders X', sub: 'Code · Firm · Era (t≤t₀)', dashed: false },
                  { id: 'W', x: 20, y: 164, w: 194, h: 64, title: 'Intervenable Lever W', sub: 'Predicate · 510(k) Pathway', dashed: false },
                  { id: 'U', x: 20, y: 276, w: 194, h: 52, title: 'Unobserved U (Latent)', sub: 'R&D Rigor · Design Debt', dashed: true },
                  { id: 'M_phys', x: 262, y: 102, w: 236, h: 62, title: 'Latent Physical Defects', sub: '820.30 Design · Process · SW V&V', dashed: true },
                  { id: 'M_obs', x: 262, y: 198, w: 236, h: 62, title: 'Post-Clearance MAUDE / 483', sub: simulateBadControl ? 'CONDITIONED (COLLIDER OPEN)' : 'Surveillance Mediator (No Control)', dashed: false },
                  { id: 'Z', x: 262, y: 288, w: 236, h: 48, title: 'Exposure / Reporting Z', sub: 'Installed Base · Reporting Rate', dashed: true },
                  { id: 'Y', x: 552, y: 132, w: 186, h: 90, title: 'Class-II Survival (T, Δ)', sub: 'Parent res_event_number\nClass I & III Competing', dashed: false },
                ] as const
              ).map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isColliderAlert = simulateBadControl && node.id === 'M_obs';
                const strokeColor = isColliderAlert
                  ? '#B91C1C'
                  : isSelected
                    ? '#1D4ED8'
                    : node.id === 'W' || node.id === 'Y'
                      ? '#334155'
                      : '#94A3B8';
                const fillColor = isColliderAlert
                  ? '#FEF2F2'
                  : isSelected
                    ? '#EFF6FF'
                    : '#FFFFFF';

                return (
                  <g
                    key={node.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Inspect DAG node ${node.title}`}
                    onClick={() => setSelectedNodeId(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedNodeId(node.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <rect
                      x={node.x}
                      y={node.y}
                      width={node.w}
                      height={node.h}
                      rx="6"
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth={isSelected || isColliderAlert ? '2.2' : '1.4'}
                      strokeDasharray={node.dashed ? '4 3' : undefined}
                    />
                    <text
                      x={node.x + 11}
                      y={node.y + 23}
                      className={`text-[11.5px] font-semibold ${
                        isColliderAlert ? 'fill-red-900' : 'fill-slate-900'
                      }`}
                    >
                      {node.title}
                    </text>
                    {node.sub.split('\n').map((line, li) => (
                      <text
                        key={li}
                        x={node.x + 11}
                        y={node.y + 41 + li * 15}
                        className={`text-[10px] font-mono ${
                          isColliderAlert ? 'fill-red-700 font-semibold' : 'fill-slate-500'
                        }`}
                      >
                        {line}
                      </text>
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Node Detail Inspector */}
          <div className="lg:col-span-4 bg-slate-50 border border-slate-200 rounded-md p-5 space-y-4">
            <div>
              <p className="text-xs font-mono text-blue-700">{activeNode.timing}</p>
              <h2 className="text-base font-semibold text-slate-900 mt-1">{activeNode.label}</h2>
              <p className="text-xs font-medium text-slate-600 mt-0.5">{activeNode.role}</p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">Key Variables</p>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {activeNode.variables.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-800">Identification Rule</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{activeNode.rule}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Target Trial Emulation Protocol + 7 Mandatory Refutation Gates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 7 Mandatory Refutation Gates */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              7 Mandatory CI/CD Refutation Gates (Release Blocker)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              No causal claim publishes to the RP360 API unless all seven automated verification gates pass.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-t border-slate-200">
            {SEVEN_GATES.map((g) => (
              <div key={g.num} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900">
                    {String(g.num).padStart(2, '0')}. {g.name}
                  </p>
                  <p className="text-xs text-slate-600">{g.purpose}</p>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {g.sampleResult}
                  </span>
                  <p className="text-[11px] font-mono text-slate-500">{g.target}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Target Trial Emulation & Hard Red Lines */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Target Trial Emulation Protocol
              </h2>
              <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-md">
                <button
                  type="button"
                  aria-pressed={activeTrack === 'track_a'}
                  onClick={() => setActiveTrack('track_a')}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                    activeTrack === 'track_a' ? 'bg-white text-slate-900 border border-slate-200' : 'text-slate-600'
                  }`}
                >
                  Track A: 510(k)
                </button>
                <button
                  type="button"
                  aria-pressed={activeTrack === 'track_b'}
                  onClick={() => setActiveTrack('track_b')}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                    activeTrack === 'track_b' ? 'bg-white text-slate-900 border border-slate-200' : 'text-slate-600'
                  }`}
                >
                  Track B: Post-Market
                </button>
              </div>
            </div>

            {activeTrack === 'track_a' ? (
              <dl className="space-y-3 text-xs border-t border-slate-200 pt-3">
                <div>
                  <dt className="font-semibold text-slate-800">Eligible Risk Set</dt>
                  <dd className="text-slate-600 mt-0.5">
                    All Class-II 510(k) clearances in raw_510k with no prior recall (complete ~90%+ non-recalled + recalled risk set).
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800">Well-Defined Treatment (W)</dt>
                  <dd className="text-slate-600 mt-0.5">
                    (A1) Recalled vs. clean predicate; (A2) Special/Abbreviated vs. Traditional 510(k); (A3) Bench-only vs. clinical data from Summary PDFs.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800">Time Zero (t₀) &amp; Estimand</dt>
                  <dd className="text-slate-600 mt-0.5">
                    Exact 510(k) decision_date. 24m &amp; 36m Risk Difference (pp), Risk Ratio, and RMST difference with Class-I/III competing risks.
                  </dd>
                </div>
              </dl>
            ) : (
              <dl className="space-y-3 text-xs border-t border-slate-200 pt-3">
                <div>
                  <dt className="font-semibold text-slate-800">Eligible Risk Set</dt>
                  <dd className="text-slate-600 mt-0.5">
                    Active Class-II devices at risk of first Class-II recall at rolling quarterly Time Zero q₀.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800">Well-Defined Treatment (W)</dt>
                  <dd className="text-slate-600 mt-0.5">
                    (B1) Facility prior OAI/Warning Letter; (B2) Exogenous FDA policy shock via DiD (Cybersecurity RTA, Endoscope 522); (B3) QMS CAPA acceleration.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800">Time Zero (q₀) &amp; Estimand</dt>
                  <dd className="text-slate-600 mt-0.5">
                    Start of rolling calendar quarter (eliminates immortal-time bias). LMTP cumulative incidence shift over 4–12 rolling quarters.
                  </dd>
                </div>
              </dl>
            )}
          </div>

          {/* Hard Never-Do Pitfalls */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Six Hard Engineering Red Lines
            </h2>
            <ul className="space-y-2.5 text-xs text-slate-700">
              {RED_LINES.map((rule) => (
                <li key={rule} className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Measured 2025-2026 OpenFDA 5-Table Audit & 5 Data Pathologies */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Empirical Reality of RP360 / OpenFDA Data (2025–2026 Audit)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Class-II recalls represent ~86% of classified FDA recalls (2,104 Class-II vs. 284 Class-I and 50 Class-III across 3,653 product codes).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-3">RP360 Table</th>
                <th className="py-2.5 px-3">Verified Scale (2026)</th>
                <th className="py-2.5 px-3">Analytical Role</th>
                <th className="py-2.5 px-3">Critical Engineering Trap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {OPENFDA_TABLES_AUDIT.map((t) => (
                <tr key={t.table} className="hover:bg-slate-50/70">
                  <td className="py-3 px-3 align-top">
                    <span className="font-mono font-semibold text-slate-900">{t.table}</span>
                    <span className="block font-mono text-[11px] text-slate-500 mt-0.5">
                      {t.endpoint}
                    </span>
                  </td>
                  <td className="py-3 px-3 align-top font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {t.scale}
                  </td>
                  <td className="py-3 px-3 align-top text-slate-600 max-w-xs">{t.role}</td>
                  <td className="py-3 px-3 align-top text-slate-700 max-w-sm">{t.trap}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 5 Verified Data Pathologies */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {DATA_PATHOLOGIES.map((p, idx) => (
            <div key={p.id} className="border border-slate-200 rounded-md p-4 space-y-1.5">
              <p className="text-xs font-mono text-slate-500">
                Pathology 0{idx + 1} · {p.metric}
              </p>
              <h3 className="text-sm font-semibold text-slate-900">{p.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{p.summary}</p>
              <p className="text-xs text-blue-800 font-medium pt-1">{p.remediation}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
