/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { DualPanelView } from './components/DualPanelView';
import { CounterfactualSandbox } from './components/CounterfactualSandbox';
import { DagAndGatesView } from './components/DagAndGatesView';
import { BenchmarksView } from './components/BenchmarksView';
import { CohortRunnerView } from './components/CohortRunnerView';
import type { DataTier } from './engine/types';

type ActiveView = 'dual_panel' | 'counterfactuals' | 'dag_gates' | 'benchmarks' | 'cohort_runner';

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'dual_panel', label: 'Dual-Panel' },
  { id: 'counterfactuals', label: 'Counterfactuals' },
  { id: 'dag_gates', label: 'DAG & Gates' },
  { id: 'benchmarks', label: 'Benchmarks' },
  { id: 'cohort_runner', label: 'Live Cohort' },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('dual_panel');
  const [selectedDeviceK, setSelectedDeviceK] = useState<string>('K231042');
  const [dataTier, setDataTier] = useState<DataTier>('public_fda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const navigate = (view: ActiveView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('dual_panel')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            RP360 Causal Intelligence
          </button>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav
            aria-label="Primary Workspace Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigate(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-blue-700 border-blue-700 font-semibold'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('cohort_runner')}
              className="hidden sm:inline-flex px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Run Cohort Audit
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="md:hidden p-2 text-slate-700 hover:text-slate-900 rounded-md border border-slate-200"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigate(item.id)}
                  className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-md ${
                    active
                      ? 'bg-blue-50 text-blue-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeView === 'dual_panel' && (
          <DualPanelView
            selectedDeviceK={selectedDeviceK}
            onSelectDevice={setSelectedDeviceK}
            dataTier={dataTier}
            onChangeDataTier={setDataTier}
            onOpenCounterfactuals={() => navigate('counterfactuals')}
          />
        )}

        {activeView === 'counterfactuals' && (
          <CounterfactualSandbox
            selectedDeviceK={selectedDeviceK}
            onSelectDevice={setSelectedDeviceK}
            dataTier={dataTier}
            onChangeDataTier={setDataTier}
          />
        )}

        {activeView === 'dag_gates' && <DagAndGatesView />}

        {activeView === 'benchmarks' && <BenchmarksView />}

        {activeView === 'cohort_runner' && <CohortRunnerView />}
      </main>

      {/* Quiet Regulatory Decision-Support Footer (No Telemetry Tickers) */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            RP360 Causal Intelligence · Observational Causal Decision-Support Analytics aligned with
            FDA RWE &amp; ICH M14 guidelines (not an automated regulatory compliance determination).
          </p>
          <p className="font-mono shrink-0">FDA Class-II Recall Framework · Dec 2026</p>
        </div>
      </footer>
    </div>
  );
}
