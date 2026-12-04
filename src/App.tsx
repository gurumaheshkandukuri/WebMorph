import { useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { BaselineCompareModal } from './components/BaselineCompareModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FooterBar } from './components/FooterBar';
import { LayoutRenderer } from './components/LayoutRenderer';
import { PlanInspectorDrawer } from './components/PlanInspectorDrawer';
import { SimulationDrawer } from './components/SimulationDrawer';
import { TopControlBar } from './components/TopControlBar';
import { useWebMorphStore } from './store/useWebMorphStore';

export function App() {
  const reducedMotion = useWebMorphStore((s) => s.contextVector.reduced_motion);
  const resetDashboard = useWebMorphStore((s) => s.resetDashboard);
  const ariaAnnouncement = useWebMorphStore((s) => s.plan.aria_announcement);
  const intentText = useWebMorphStore((s) => s.intentText);

  const [draftIntent, setDraftIntent] = useState(intentText);
  const [simulationOpen, setSimulationOpen] = useState(false);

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
        />
        <div className="flex-1">
          <ErrorBoundary onReset={resetDashboard}>
            <LayoutRenderer />
          </ErrorBoundary>
        </div>
        <FooterBar />
        <SimulationDrawer
          isOpen={simulationOpen}
          onClose={() => setSimulationOpen(false)}
          onResetDraftIntent={() => setDraftIntent('')}
        />
        <PlanInspectorDrawer />
        <BaselineCompareModal />
      </div>
    </MotionConfig>
  );
}

export default App;
