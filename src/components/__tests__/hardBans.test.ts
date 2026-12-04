import { describe, expect, it } from 'vitest';
import indexHtmlRaw from '../../../index.html?raw';
import indexCssRaw from '../../index.css?raw';
import appRaw from '../../App.tsx?raw';
import baselineModalRaw from '../BaselineCompareModal.tsx?raw';
import confirmModalRaw from '../ConfirmActionModal.tsx?raw';
import errorBoundaryRaw from '../ErrorBoundary.tsx?raw';
import footerBarRaw from '../FooterBar.tsx?raw';
import layoutRendererRaw from '../LayoutRenderer.tsx?raw';
import planInspectorRaw from '../PlanInspectorDrawer.tsx?raw';
import quickTourRaw from '../QuickTourOverlay.tsx?raw';
import simulationDrawerRaw from '../SimulationDrawer.tsx?raw';
import tooltipRaw from '../Tooltip.tsx?raw';
import topControlBarRaw from '../TopControlBar.tsx?raw';
import widgetCardShellRaw from '../widgets/WidgetCardShell.tsx?raw';
import widgetRendererRaw from '../widgets/WidgetRenderer.tsx?raw';

const ALL_UI_FILES = [
  indexHtmlRaw,
  indexCssRaw,
  appRaw,
  baselineModalRaw,
  confirmModalRaw,
  errorBoundaryRaw,
  footerBarRaw,
  layoutRendererRaw,
  planInspectorRaw,
  quickTourRaw,
  simulationDrawerRaw,
  tooltipRaw,
  topControlBarRaw,
  widgetCardShellRaw,
  widgetRendererRaw,
];

const USER_FACING_COMPONENTS = [
  appRaw,
  baselineModalRaw,
  confirmModalRaw,
  errorBoundaryRaw,
  footerBarRaw,
  layoutRendererRaw,
  simulationDrawerRaw,
  topControlBarRaw,
  widgetCardShellRaw,
  widgetRendererRaw,
];

describe('Presentation Layer Hard Bans', () => {
  it('bans gradients, shimmer, shadows, cream/beige, purple/indigo, and external fonts everywhere', () => {
    for (const content of ALL_UI_FILES) {
      expect(content).not.toMatch(
        /linear-gradient|radial-gradient|conic-gradient|bg-gradient-|shimmer|shadow-(sm|md|lg|xl|2xl)/i
      );
      expect(content).not.toMatch(/#F6F5F1|#EFECE6|#FAF9F6|indigo-|purple-|violet-|fonts\.googleapis\.com/i);
    }
  });

  it('bans ALL-CAPS classes, [OK] text badges, and raw -> / <- arrows in user-facing UI', () => {
    for (const content of USER_FACING_COMPONENTS) {
      expect(content).not.toMatch(/\buppercase\b|\btracking-wider\b|text-transform:\s*uppercase/);
      expect(content).not.toMatch(/\[OK\]|\[ERR\]|\[ALERT\]|\[LOCKED\]|\[RISK\]/);
      expect(content).not.toMatch(/&lt;-|-&gt;/);
    }
  });
});
