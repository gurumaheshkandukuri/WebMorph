import { MotionConfig } from 'framer-motion';
import { BaselineCompareModal } from './components/BaselineCompareModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FooterBar } from './components/FooterBar';
import { LayoutRenderer } from './components/LayoutRenderer';
import { PlanInspectorDrawer } from './components/PlanInspectorDrawer';
import { TopControlBar } from './components/TopControlBar';
import { useWebMorphStore } from './store/useWebMorphStore';

export function App() {
  const reducedMotion = useWebMorphStore((s) => s.contextVector.reduced_motion);
  const resetDashboard = useWebMorphStore((s) => s.resetDashboard);
  const ariaAnnouncement = useWebMorphStore((s) => s.plan.aria_announcement);

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#141413]">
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
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[2px] focus:border focus:border-[#141413] focus:bg-[#F6F5F1] focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-[#141413]"
        >
          Skip to main content
        </a>
        <TopControlBar />
        <div className="flex-1">
          <ErrorBoundary onReset={resetDashboard}>
            <LayoutRenderer />
          </ErrorBoundary>
        </div>
        <FooterBar />
        <PlanInspectorDrawer />
        <BaselineCompareModal />
      </div>
    </MotionConfig>
  );
}

export default App;
