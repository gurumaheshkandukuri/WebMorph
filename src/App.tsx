import { lazy, Suspense, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FooterBar } from './components/FooterBar';
import { LayoutRenderer } from './components/LayoutRenderer';
import { TopControlBar } from './components/TopControlBar';
import { useWebMorphStore } from './store/useWebMorphStore';

const BaselineCompareModal = lazy(() =>
  import('./components/BaselineCompareModal').then((m) => ({ default: m.BaselineCompareModal }))
);
const PlanInspectorDrawer = lazy(() =>
  import('./components/PlanInspectorDrawer').then((m) => ({ default: m.PlanInspectorDrawer }))
);
const SimulationDrawer = lazy(() =>
  import('./components/SimulationDrawer').then((m) => ({ default: m.SimulationDrawer }))
);
const QuickTourOverlay = lazy(() =>
  import('./components/QuickTourOverlay').then((m) => ({ default: m.QuickTourOverlay }))
);

export function App() {
  const reducedMotion = useWebMorphStore((s) => s.contextVector.reduced_motion);
  const resetDashboard = useWebMorphStore((s) => s.resetDashboard);
  const ariaAnnouncement = useWebMorphStore((s) => s.plan.aria_announcement);
  const intentText = useWebMorphStore((s) => s.intentText);
  const inspectorOpen = useWebMorphStore((s) => s.inspectorOpen);
  const compareModalOpen = useWebMorphStore((s) => s.compareModalOpen);

  const [draftIntent, setDraftIntent] = useState(intentText);
  const [simulationOpen, setSimulationOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#0F172A]">
        <div
          data-testid="wm-aria-live"
          className="sr-only"
          aria-live="polite"
          aria-atomic="true"
          role="status"
        >
          {ariaAnnouncement}
        </div>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[4px] focus:bg-[#FFFFFF] focus:px-3 focus:py-1.5 focus:text-[13px] focus:font-medium focus:text-[#0F172A] focus:ring-2 focus:ring-[#0F62FE]"
        >
          Skip to main content
        </a>
        <TopControlBar
          draftIntent={draftIntent}
          setDraftIntent={setDraftIntent}
          simulationOpen={simulationOpen}
          onToggleSimulation={() => setSimulationOpen((v) => !v)}
          onOpenTour={() => setTourOpen(true)}
        />
        <div className="flex-1">
          <ErrorBoundary onReset={resetDashboard}>
            <LayoutRenderer />
          </ErrorBoundary>
        </div>
        <FooterBar />
        <Suspense fallback={null}>
          {simulationOpen && (
            <SimulationDrawer
              isOpen={simulationOpen}
              onClose={() => setSimulationOpen(false)}
              onResetDraftIntent={() => setDraftIntent('')}
            />
          )}
          {inspectorOpen && <PlanInspectorDrawer />}
          {compareModalOpen && <BaselineCompareModal />}
          {tourOpen && (
            <QuickTourOverlay isOpen={tourOpen} onClose={() => setTourOpen(false)} />
          )}
        </Suspense>
      </div>
    </MotionConfig>
  );
}

export default App;
