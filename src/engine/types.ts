export type DataTier = 'public_fda' | 'enterprise_qms';

export type EvidenceGrade = 'A' | 'A-' | 'B+' | 'B' | 'C' | 'Blocked';

export type ProductVertical = 'LLZ' | 'FRN' | 'FDS' | 'GCJ';

export interface MechanismShare {
  label: string;
  key: 'design' | 'software_process' | 'surveillance';
  pct: number;
  ppContribution: number;
  description: string;
}

export interface LeverDiagnostics {
  maxWeightedSmd: number;
  effectiveSampleSizePct: number;
  tier1ExactLinkagePct: number;
  placeboTestPValue: number;
  negativeControlPassed: boolean;
  negativeControlDiffPp: number;
  temporalReplicationPassed: boolean;
  era1AtePp: number;
  era2AtePp: number;
  eValuePoint: number;
  eValueCiLower: number;
  knownLimitations: string[];
}

export interface CausalLever {
  id: string;
  estimandId: string;
  title: string;
  treatmentLever: string;
  comparator: string;
  estimator: string;
  riskDiffPp: number;
  ci95Pp: [number, number];
  baselineRisk: number;
  riskWithLever: number;
  relativeRisk: number;
  rmstLossDays36m: number;
  gradePublic: EvidenceGrade;
  gradeQms: EvidenceGrade;
  qmsCiNarrowingFactor: number;
  gateStatus: 'passed' | 'suppressed';
  suppressionReason?: string;
  mechanisms: MechanismShare[];
  diagnostics: LeverDiagnostics;
}

export interface DeviceProfile {
  kNumber: string;
  deviceName: string;
  manufacturerCanonical: string;
  manufacturerRawVariants: number;
  productCode: ProductVertical;
  productCategory: string;
  medicalSpecialty: string;
  modality: 'SaMD / AI' | 'Electromechanical' | 'Reusable Optical' | 'Surgical Instrument';
  decisionDate: string;
  predicateKNumber: string;
  predicateStatus: 'Design-Recalled Predicate' | 'Clean Predicate' | 'Multi-Predicate Mixed';
  predicateChainDepth: number;
  pathway: 'Traditional (Bench Only)' | 'Traditional + Clinical Data' | 'Special 510(k)';
  facilityBaseline: 'NAI / VAI Clean' | 'Prior OAI / Warning Letter';
  // Left Panel: Existing Predictive RP360 System (strictly separated)
  predictiveRiskScore: number; // 0-1000
  predictiveTier: 'Elevated' | 'Moderate' | 'Watch';
  maudeReports12m: number;
  maudeVelocityQoQ: number; // % change
  maudeSignalNote: string;
  // Baseline observed Class-II 24m hazard parameters
  base24mRisk: number;
  competingClass1Base24m: number;
  levers: CausalLever[];
}

export interface CounterfactualConfig {
  predicateType: 'recalled' | 'clean' | 'mixed';
  predicateChainDepth: number; // 1 to 6
  pathway: 'bench_only' | 'clinical_data' | 'special_510k';
  facilityOaiRemediated: boolean;
  capaCycleDays: number; // 15 to 120 (Enterprise QMS tier)
  regressionVvCoveragePct: number; // 60 to 100 (Enterprise QMS tier)
}

export interface SurvivalPoint {
  month: number;
  observedSurvival: number;
  observedLower: number;
  observedUpper: number;
  counterfactualSurvival: number;
  counterfactualLower: number;
  counterfactualUpper: number;
  observedCumIncClass2: number;
  counterfactualCumIncClass2: number;
  competingClass1CumInc: number;
}

export interface CounterfactualResult {
  observed24mRisk: number;
  counterfactual24mRisk: number;
  avoidableRiskReductionPp: number;
  ci95ReductionPp: [number, number];
  relativeRisk: number;
  rmstObservedDays36m: number;
  rmstCounterfactualDays36m: number;
  rmstGainDays36m: number;
  nni: number | null;
  evidenceGrade: EvidenceGrade;
  eValuePoint: number;
  eValueCiLower: number;
  curve: SurvivalPoint[];
}

export interface CausalEvidenceContract {
  estimand_id: string;
  target_population: string;
  data_tier: 'Public FDA Observational Tier' | 'Enterprise QMS-Fused Tier';
  treatment_lever: string;
  comparator: string;
  estimator: string;
  causal_effect: {
    baseline_risk_without_lever: number;
    risk_with_lever: number;
    risk_difference_pp: number;
    ci_95_pp: [number, number];
    relative_risk: number;
    rmst_loss_days_36m: number;
  };
  mechanism_decomposition: {
    direct_inherited_design_gap_pct: number;
    software_vv_change_control_pct: number;
    post_market_surveillance_acceleration_pct: number;
  };
  counterfactual_simulation: {
    device_id: string;
    observed_24m_risk: number;
    counterfactual_clean_predicate_risk: number;
    avoidable_risk_reduction_pp: number;
  };
  scientific_evidence_grade: string;
  diagnostics: {
    max_weighted_smd: number;
    effective_sample_size_pct: number;
    tier1_exact_linkage_pct: number;
    placebo_test_p_value: number;
    negative_control_passed: boolean;
    e_value_point_estimate: number;
    e_value_ci_lower: number;
    known_limitations: string[];
  };
}

export interface MonteCarloParams {
  nDevices: number;
  seed: number;
  fuzzyLinkageErrorRate: number; // 0 to 0.30
  baselineRecallRate: number; // 0.02 to 0.08
  includeBadControlMaude: boolean;
}

export interface MonteCarloEstimatorRow {
  id: string;
  label: string;
  estimatedAtePp: number;
  biasPp: number;
  relativeBiasPct: number;
  sePp: number;
  ci95Pp: [number, number];
  category: 'truth' | 'recommended' | 'baseline' | 'trap';
  note: string;
}

export interface MonteCarloRunResult {
  trueAtePp: number;
  observedRecallRatePct: number;
  nDevices: number;
  rows: MonteCarloEstimatorRow[];
}

export interface CohortRow {
  k_number: string;
  decision_year: number;
  product_code: string;
  manufacturer_raw: string;
  linkage_tier: 1 | 2 | 3;
  treated_recalled_predicate: 0 | 1;
  baseline_firm_recall_rate: number;
  modality_samd: 0 | 1;
  prior_oai: 0 | 1;
  recalled_class2_24m: 0 | 1;
  competing_class1: 0 | 1;
  post_maude_count: number;
  nco_admin_recall: 0 | 1;
  res_event_number: string;
}

export interface GateCheckResult {
  id: string;
  gateNumber: number;
  name: string;
  metricLabel: string;
  metricValue: string;
  threshold: string;
  passed: boolean;
  detail: string;
}

export interface CovariateBalanceItem {
  covariate: string;
  smdUnweighted: number;
  smdWeighted: number;
}

export interface CohortPipelineResult {
  nTotalRows: number;
  nParentEventsDeduped: number;
  nAnalyzed: number;
  nTreated: number;
  nControl: number;
  uniqueRawFirms: number;
  uniqueCanonicalFirms: number;
  tier1Pct: number;
  tier2Pct: number;
  tier3Pct: number;
  class2EventRatePct: number;
  competingClass1RatePct: number;
  tmleAtePp: number;
  tmleCi95Pp: [number, number];
  tmleSeClusteredPp: number;
  aipwAtePp: number;
  aipwCi95Pp: [number, number];
  unadjustedDiffPp: number;
  badControlAtePp: number;
  baselineRisk: number;
  treatedRisk: number;
  relativeRisk: number;
  propensityHistogram: Array<{ bin: string; treatedPct: number; controlPct: number }>;
  balanceItems: CovariateBalanceItem[];
  gates: GateCheckResult[];
  gatesPassedCount: number;
  overallGrade: EvidenceGrade;
  evidenceContract: CausalEvidenceContract;
}
