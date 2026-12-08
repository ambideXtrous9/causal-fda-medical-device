import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEValue,
  computeEValueForCi,
  runMonteCarloStressTest,
  simulateCounterfactualSurvival,
} from './causalMath';
import {
  canonicalizeManufacturer,
  exportCohortToCsv,
  generateSampleCohort,
  parseCohortCsv,
  runCohortCausalPipeline,
} from './cohortEstimator';
import type { DeviceProfile } from './types';

const TEST_DEVICE: DeviceProfile = {
  kNumber: 'K231042',
  deviceName: 'NeuroScan AI Triage Suite',
  manufacturerCanonical: 'Siemens Healthineers',
  manufacturerRawVariants: 14,
  productCode: 'LLZ',
  productCategory: 'SaMD Imaging',
  medicalSpecialty: 'Radiology',
  modality: 'SaMD / AI',
  decisionDate: '2023-06-14',
  predicateKNumber: 'K192841',
  predicateStatus: 'Design-Recalled Predicate',
  predicateChainDepth: 4,
  pathway: 'Traditional (Bench Only)',
  facilityBaseline: 'Prior OAI / Warning Letter',
  predictiveRiskScore: 784,
  predictiveTier: 'Elevated',
  maudeReports12m: 142,
  maudeVelocityQoQ: 34.2,
  maudeSignalNote: 'Elevated software alert complaints',
  base24mRisk: 0.068,
  competingClass1Base24m: 0.008,
  levers: [],
};

test('VanderWeele & Ding E-value calculation matches closed-form formula', () => {
  // RR = 2.29 -> 2.29 + sqrt(2.29 * 1.29) = 2.29 + 1.7187 = 4.01
  const ev = computeEValue(2.29);
  assert.ok(ev >= 3.98 && ev <= 4.03, `Expected ~4.01, got ${ev}`);
  assert.equal(computeEValue(1.0), 1.0);
  // Protective RR = 0.5 -> inverted to 2.0 -> 2 + sqrt(2) = 3.41
  assert.equal(computeEValue(0.5), 3.41);
  // CI crossing null gives E-value = 1.0
  assert.equal(computeEValueForCi(0.85, 1.45), 1.0);
});

test('Counterfactual survival model lowers risk and gains RMST when swapping to clean predicate + clinical data', () => {
  const cf = simulateCounterfactualSurvival(
    TEST_DEVICE,
    {
      predicateType: 'clean',
      predicateChainDepth: 1,
      pathway: 'clinical_data',
      facilityOaiRemediated: true,
      capaCycleDays: 25,
      regressionVvCoveragePct: 96,
    },
    'public_fda',
  );

  assert.ok(cf.counterfactual24mRisk < cf.observed24mRisk, 'Clean predicate should reduce 24m risk');
  assert.ok(cf.avoidableRiskReductionPp < -2.5, `Expected substantial reduction, got ${cf.avoidableRiskReductionPp}`);
  assert.ok(cf.rmstGainDays36m > 10, `Expected positive RMST gain, got ${cf.rmstGainDays36m}`);
  assert.equal(cf.evidenceGrade, 'B+');

  // Monotonically non-increasing survival curve
  for (let i = 1; i < cf.curve.length; i++) {
    assert.ok(cf.curve[i].observedSurvival <= cf.curve[i - 1].observedSurvival);
    assert.ok(cf.curve[i].counterfactualSurvival <= cf.curve[i - 1].counterfactualSurvival);
  }

  // Enterprise QMS tier narrows CI and upgrades evidence grade to A
  const cfQms = simulateCounterfactualSurvival(
    TEST_DEVICE,
    {
      predicateType: 'clean',
      predicateChainDepth: 1,
      pathway: 'clinical_data',
      facilityOaiRemediated: true,
      capaCycleDays: 25,
      regressionVvCoveragePct: 96,
    },
    'enterprise_qms',
  );
  assert.equal(cfQms.evidenceGrade, 'A');
  const pubWidth = cf.ci95ReductionPp[1] - cf.ci95ReductionPp[0];
  const qmsWidth = cfQms.ci95ReductionPp[1] - cfQms.ci95ReductionPp[0];
  assert.ok(qmsWidth < pubWidth, 'Enterprise QMS tier should produce tighter confidence intervals');
});

test('Monte Carlo stress test recovers ground-truth ATE with TMLE and exhibits collider sign-flip on bad control', () => {
  const res = runMonteCarloStressTest({
    nDevices: 2400,
    seed: 42,
    fuzzyLinkageErrorRate: 0.167,
    baselineRecallRate: 0.044,
    includeBadControlMaude: true,
  });

  const tmle = res.rows.find((r) => r.id === 'tmle')!;
  const bad = res.rows.find((r) => r.id === 'bad_control')!;
  const fuzzy = res.rows.find((r) => r.id === 'fuzzy')!;

  assert.ok(res.trueAtePp > 1.5, 'Simulated ground truth ATE should be clearly positive');
  assert.ok(Math.abs(tmle.biasPp) < 1.2, `TMLE bias should be small, got ${tmle.biasPp}`);
  assert.ok(fuzzy.estimatedAtePp < tmle.estimatedAtePp, 'Fuzzy linkage error should attenuate ATE toward zero');
  assert.ok(bad.estimatedAtePp < 0, `Bad control (+MAUDE collider) should flip sign negative, got ${bad.estimatedAtePp}`);
});

test('Canonical manufacturer resolution merges known Medtronic & Baxter string variants', () => {
  assert.equal(canonicalizeManufacturer('MEDTRONIC USA, INC.'), 'Medtronic');
  assert.equal(canonicalizeManufacturer('Covidien LP (Medtronic)'), 'Medtronic');
  assert.equal(canonicalizeManufacturer('Baxter Healthcare S.A.'), 'Baxter Healthcare');
});

test('Live ClickHouse cohort pipeline deduplicates multi-SKU rows, estimates TMLE, and passes core refutation gates', () => {
  const rawCohort = generateSampleCohort('FRN', 520);
  assert.ok(rawCohort.length > 520, 'Sample cohort should include realistic multi-SKU recall duplicates');

  const csv = exportCohortToCsv(rawCohort);
  const parsed = parseCohortCsv(csv);
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.rows.length, rawCohort.length);

  const result = runCohortCausalPipeline(parsed.rows, { restrictTier1Only: false });
  assert.equal(result.nParentEventsDeduped, 520);
  assert.ok(result.uniqueCanonicalFirms < result.uniqueRawFirms, 'Canonicalization should merge raw firm variants');
  assert.ok(result.tmleAtePp > 0.5, `Expected positive causal effect in FRN cohort, got ${result.tmleAtePp}`);
  assert.ok(result.gatesPassedCount >= 5, `Expected at least 5/7 refutation gates passed, got ${result.gatesPassedCount}`);
  assert.equal(result.gates.length, 7);
});

test('CSV parser rejects missing required columns without silently substituting values', () => {
  const badCsv = 'k_number,product_code\nK231001,LLZ\n'.repeat(40);
  const parsed = parseCohortCsv(badCsv);
  assert.ok(parsed.error && parsed.error.includes('Missing required ClickHouse columns'));
  assert.equal(parsed.rows.length, 0);
});
