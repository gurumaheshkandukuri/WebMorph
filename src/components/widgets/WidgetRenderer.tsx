import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Pause,
  Pin,
  Play,
  ShieldAlert,
  Table,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatInr, getPlayheadSnapshot } from '../../data/mockDataset';
import { WIDGET_MAP } from '../../data/widgetRegistry';
import { useWebMorphStore } from '../../store/useWebMorphStore';
import type { DensityLevel, HypothesisId, SizeVariant } from '../../types/webmorph';
import { ConfirmActionModal } from '../ConfirmActionModal';
import { WidgetCardShell } from './WidgetCardShell';

interface WidgetRendererProps {
  widgetId: string;
  size: SizeVariant;
  density: DensityLevel;
  score: number;
  isPrimary?: boolean;
}

const HYPOTHESIS_PLAIN_NAMES: Record<HypothesisId, string> = {
  H1: 'Gateway degradation',
  H2: 'Release regression',
  H3: 'Issuer outage',
  H4: 'Risk rule over-blocking',
  H5: 'Merchant integration error',
};

const ACTION_PLAIN_LABELS: Record<string, string> = {
  'Retry batch*': 'Retry failed payments',
  'Reroute*': 'Reroute traffic',
  'Reroute traffic*': 'Reroute traffic',
  'Escalate*': 'Escalate incident',
  'Refund*': 'Issue refund',
  'Notify merchant*': 'Notify merchant',
  'Notify merchants*': 'Notify merchants',
  'Post status update*': 'Post status update',
  'Page on-call*': 'Page on-call',
  'Respond*': 'Respond',
  'Block*': 'Block',
};

function toPlainAction(raw: string): string {
  return ACTION_PLAIN_LABELS[raw] ?? raw.replace(/\*$/, '');
}

export const WidgetRenderer: React.FC<WidgetRendererProps> = React.memo(({
  widgetId,
  size,
  density,
  score,
  isPrimary,
}) => {
  const widget = WIDGET_MAP[widgetId];
  const {
    contextVector,
    investigationContext,
    plan,
    selectedTxnId,
    searchTextFilter,
    actionLog,
    setIntent,
    setTableViewW09,
    selectTransaction,
    addRefinementChip,
    clearClusterFilters,
    setSearchTextFilter,
    pinHypothesis,
    confirmDiagnosis,
    selectFocusEvent,
    executeMutatingAction,
  } = useWebMorphStore();

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    action: string;
    target: string;
    details: string;
  }>({ open: false, action: '', target: '', details: '' });

  const [streamPaused, setStreamPaused] = useState(false);
  const [w02Filter, setW02Filter] = useState<string>('ALL');
  const [w03GroupBy, setW03GroupBy] = useState<'code' | 'gateway' | 'issuer'>('code');
  const [w03SelectedBar, setW03SelectedBar] = useState<string | null>(null);
  const [w15Note, setW15Note] = useState<string>('');

  if (!widget) return null;

  const snapshot = getPlayheadSnapshot(contextVector.playhead);
  const eligibleControls = plan.density_controls.eligible_controls[widgetId] ?? [];
  const hasControl = (labelPrefix: string) =>
    eligibleControls.some((c) => c.label.toLowerCase().includes(labelPrefix.toLowerCase()));

  const minTargetPx = plan.density_controls.min_target_px;
  const rowHeightClass =
    density === 'compact' ? 'h-8 text-[13px]' : density === 'comfortable' ? 'h-10 text-[13px]' : 'h-14 text-[14px]';

  const triggerConfirm = (action: string, target: string, details: string) => {
    setConfirmState({ open: true, action: toPlainAction(action), target, details });
  };

  const renderContent = () => {
    switch (widgetId) {
      case 'W01': {
        const delta = (snapshot.successRatePct - (100 - snapshot.baselineFailRatePct)).toFixed(1);
        const isWarn = snapshot.failRatePct > 4;
        return (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-[28px] leading-tight font-semibold tracking-tight text-[#0F172A] tabular-nums">
                {snapshot.successRatePct}%
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium tabular-nums whitespace-nowrap ${
                  isWarn ? 'bg-[#FEE2E2] text-[#991B1B]' : 'bg-[#FEF3C7] text-[#92400E]'
                }`}
              >
                <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
                {delta}% vs baseline
              </span>
            </div>
            <div className="h-12 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={snapshot.sevenDayHistory} margin={{ top: 4, right: 4, left: 4, bottom: 2 }}>
                  <Line
                    type="monotone"
                    dataKey="successRate"
                    stroke="#0F62FE"
                    strokeWidth={1.75}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-between text-[12px] text-[#475569] tabular-nums">
              <span>{snapshot.totalTxns.toLocaleString('en-IN')} transactions</span>
              <span>{snapshot.failedTxns.toLocaleString('en-IN')} failed</span>
            </div>
            {size === 'M' && hasControl('drill') && (
              <button
                type="button"
                onClick={() => setIntent("Investigate today's failed transactions", 'w01_drill')}
                style={{ minHeight: `${minTargetPx}px` }}
                className="w-full rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-3 py-1.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#E3E6EB]"
              >
                Drill to failures
              </button>
            )}
          </div>
        );
      }

      case 'W02': {
        const cluster = investigationContext.cluster.value;
        const hasClusterScope = investigationContext.cluster.provenance !== 'default';
        const exactScoped = hasClusterScope
          ? snapshot.transactions.filter((t) => {
              const incGws = cluster.gateways?.length ? cluster.gateways : cluster.gateway ? [cluster.gateway] : [];
              const incIss = cluster.issuers?.length ? cluster.issuers : cluster.issuer ? [cluster.issuer] : [];
              const incErrs = cluster.error_codes?.length ? cluster.error_codes : cluster.error_code ? [cluster.error_code] : [];
              const incMers = cluster.merchants?.length ? cluster.merchants : cluster.merchant ? [cluster.merchant] : [];
              if (incGws.length > 0 && !incGws.includes(t.gateway)) return false;
              if (incIss.length > 0 && !incIss.includes(t.issuer)) return false;
              if (incErrs.length > 0 && !incErrs.includes(t.errorCode)) return false;
              if (incMers.length > 0 && !incMers.includes(t.merchantName)) return false;
              if (cluster.excluded_gateways?.includes(t.gateway)) return false;
              if (cluster.excluded_issuers?.includes(t.issuer)) return false;
              if (cluster.excluded_error_codes?.includes(t.errorCode)) return false;
              if (cluster.min_amount_inr !== undefined && t.amountInr < cluster.min_amount_inr) return false;
              if (cluster.min_latency_ms !== undefined && t.latencyMs < cluster.min_latency_ms) return false;
              return true;
            })
          : snapshot.transactions;
        const clusterScoped =
          hasClusterScope && exactScoped.length === 0
            ? snapshot.transactions.filter((t) => {
                if (cluster.excluded_gateways?.includes(t.gateway)) return false;
                if (cluster.excluded_issuers?.includes(t.issuer)) return false;
                if (cluster.excluded_error_codes?.includes(t.errorCode)) return false;
                return (
                  (cluster.gateway && t.gateway === cluster.gateway) ||
                  (cluster.issuer && t.issuer === cluster.issuer) ||
                  (cluster.error_code && t.errorCode === cluster.error_code) ||
                  (cluster.merchant && t.merchantName === cluster.merchant)
                );
              })
            : exactScoped;
        const searchQ = searchTextFilter.trim().toLowerCase();
        const scopedTxns = clusterScoped.filter((t) => {
          const matchesChip =
            w02Filter === 'ALL' || t.errorCode === w02Filter || t.gateway === w02Filter;
          if (!matchesChip) return false;
          if (!searchQ) return true;
          return (
            t.id.toLowerCase().includes(searchQ) ||
            t.merchantName.toLowerCase().includes(searchQ) ||
            t.gateway.toLowerCase().includes(searchQ) ||
            t.issuer.toLowerCase().includes(searchQ) ||
            t.errorCode.toLowerCase().includes(searchQ)
          );
        });
        const rows = scopedTxns.slice(0, size === 'L' ? 8 : 4);
        const scopedValueInr = scopedTxns.reduce((acc, t) => acc + t.amountInr, 0);
        return (
          <div className="space-y-2.5">
            {hasClusterScope && cluster.refinement_chips.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#0F62FE]/25 bg-[#0F62FE]/5 px-2.5 py-1.5 text-[12px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-[#0F172A]">Scoped:</span>
                  {cluster.refinement_chips.map((c) => (
                    <span
                      key={c}
                      className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#0F62FE] ring-1 ring-[#0F62FE]/30"
                    >
                      {c}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={clearClusterFilters}
                  className="text-[11px] font-medium text-[#475569] hover:text-[#0F172A]"
                >
                  Clear
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {['ALL', 'GW_TIMEOUT', '91', 'PayNova'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setW02Filter(f)}
                    className={`rounded-[4px] border px-2 py-0.5 text-[12px] font-medium ${
                      w02Filter === f
                        ? 'border-[#0F62FE] bg-[#0F62FE] text-[#FFFFFF]'
                        : 'border-[#E3E6EB] bg-[#F5F6F8] text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {f === 'ALL' ? 'All' : f}
                  </button>
                ))}
              </div>
              <span className="text-[12px] font-medium text-[#475569] tabular-nums whitespace-nowrap">
                {formatInr(hasClusterScope ? scopedValueInr : snapshot.failedValueInr)} at risk
              </span>
            </div>

            <input
              type="search"
              value={searchTextFilter}
              onChange={(e) => setSearchTextFilter(e.target.value)}
              placeholder="Filter rows by merchant, gateway, error code, or ID..."
              aria-label="Filter failed transactions"
              className="w-full rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-2.5 py-1.5 text-[12px] text-[#0F172A] placeholder:text-[#475569] focus:border-[#0F62FE] focus:bg-[#FFFFFF] focus:outline-none"
            />

            <div className="divide-y divide-[#E3E6EB] rounded-[4px] border border-[#E3E6EB] overflow-hidden">
              {rows.length === 0 ? (
                <div className="bg-[#FFFFFF] px-3 py-4 text-center text-[12px] text-[#475569]">
                  No matching failures in the current scope.
                </div>
              ) : null}
              {rows.map((txn) => {
                const selected = selectedTxnId === txn.id;
                return (
                  <button
                    key={txn.id}
                    type="button"
                    onClick={() => {
                      selectTransaction(selected ? null : txn.id);
                      addRefinementChip(
                        `${txn.gateway} (${txn.errorCode})`,
                        txn.gateway,
                        txn.issuer,
                        txn.errorCode
                      );
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 text-left transition-colors ${rowHeightClass} ${
                      selected
                        ? 'bg-[#0F62FE]/10 text-[#0F172A] ring-1 ring-inset ring-[#0F62FE]'
                        : 'bg-[#FFFFFF] hover:bg-[#F5F6F8] text-[#0F172A]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[12px] text-[#475569] shrink-0 tabular-nums">
                        {txn.time}
                      </span>
                      <span className="font-medium truncate">{txn.merchantName}</span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-medium text-[#991B1B] whitespace-nowrap">
                        {txn.errorCode}
                      </span>
                      <span className="text-[12px] text-[#475569] whitespace-nowrap">
                        {txn.gateway}
                      </span>
                      <span className="text-[13px] font-medium text-[#0F172A] tabular-nums whitespace-nowrap text-right min-w-[64px]">
                        {formatInr(txn.amountInr)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      case 'W03': {
        const cluster = investigationContext.cluster.value;
        const hasClusterScope = investigationContext.cluster.provenance !== 'default';
        const exactBreakdown = hasClusterScope
          ? snapshot.errorBreakdown.filter((item) => {
              if (cluster.gateway && item.gateway !== cluster.gateway) return false;
              if (cluster.issuer && item.issuer !== cluster.issuer) return false;
              if (cluster.error_code && item.code !== cluster.error_code) return false;
              return true;
            })
          : snapshot.errorBreakdown;
        const scopedBreakdown =
          hasClusterScope && exactBreakdown.length === 0
            ? snapshot.errorBreakdown.filter(
                (item) =>
                  (cluster.gateway && item.gateway === cluster.gateway) ||
                  (cluster.issuer && item.issuer === cluster.issuer) ||
                  (cluster.error_code && item.code === cluster.error_code)
              )
            : exactBreakdown;
        const effectiveBreakdown =
          scopedBreakdown.length > 0 ? scopedBreakdown : snapshot.errorBreakdown;
        const data = effectiveBreakdown.map((item) => ({
          name:
            w03GroupBy === 'code'
              ? item.code
              : w03GroupBy === 'gateway'
              ? item.gateway
              : item.issuer,
          share: item.sharePct,
          shareLabel: `${item.sharePct}%`,
          count: item.count,
        }));
        return (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] text-[#475569]">Click a bar to filter failures</span>
              <div className="inline-flex rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] p-0.5">
                {(['code', 'gateway', 'issuer'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setW03GroupBy(g)}
                    className={`rounded-[4px] px-2 py-0.5 text-[12px] font-medium capitalize ${
                      w03GroupBy === g ? 'bg-[#FFFFFF] text-[#0F172A] ring-1 ring-[#E3E6EB]' : 'text-[#475569]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data}
                  layout="vertical"
                  margin={{ top: 4, right: 36, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3E6EB" horizontal={false} />
                  <XAxis type="number" hide domain={[0, 100]} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={92}
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E3E6EB',
                      fontSize: '12px',
                      color: '#0F172A',
                      borderRadius: '4px',
                    }}
                  />
                  <Bar
                    dataKey="share"
                    radius={[0, 4, 4, 0]}
                    isAnimationActive={false}
                    onClick={(entry) => {
                      const payload = (entry as unknown as { payload?: { name?: string } })?.payload;
                      if (payload?.name) {
                        setW03SelectedBar(payload.name);
                        addRefinementChip(
                          `${w03GroupBy}: ${payload.name}`,
                          w03GroupBy === 'gateway' ? payload.name : undefined,
                          w03GroupBy === 'issuer' ? payload.name : undefined,
                          w03GroupBy === 'code' ? payload.name : undefined
                        );
                      }
                    }}
                  >
                    {data.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={w03SelectedBar === entry.name ? '#0353E9' : '#0F62FE'}
                        opacity={w03SelectedBar && w03SelectedBar !== entry.name ? 0.45 : 1}
                      />
                    ))}
                    <LabelList
                      dataKey="shareLabel"
                      position="right"
                      style={{ fill: '#0F172A', fontSize: 12, fontWeight: 500 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      }

      case 'W04': {
        const hyp = investigationContext.hypothesis.value;
        const prov = investigationContext.hypothesis.provenance;
        const isStale = investigationContext.hypothesis.stale;
        const allHyps: HypothesisId[] = ['H2', 'H1', 'H3', 'H4', 'H5'];
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded-full bg-[#0F62FE]/10 px-2.5 py-0.5 text-[12px] font-semibold text-[#0F62FE]">
                  {HYPOTHESIS_PLAIN_NAMES[hyp.id]}
                </span>
                <span className="rounded-full bg-[#F0F2F5] px-2 py-0.5 text-[12px] text-[#475569]">
                  {prov === 'user' ? 'Pinned by operator' : 'Auto-diagnosed'}
                  {investigationContext.step2_skipped && prov === 'auto' ? ' (unconfirmed)' : ''}
                </span>
                {isStale && (
                  <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[12px] font-medium text-[#92400E]">
                    Needs review
                  </span>
                )}
              </div>
              <span className="text-[13px] font-semibold text-[#166534] tabular-nums">
                {Math.round(hyp.confidence * 100)}% confidence
              </span>
            </div>

            <div className="text-[15px] font-semibold text-[#0F172A]">{hyp.title}</div>
            {investigationContext.cluster.provenance !== 'default' &&
              investigationContext.cluster.value.refinement_chips.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-[4px] border border-[#0F62FE]/25 bg-[#0F62FE]/5 px-2.5 py-1.5 text-[12px] text-[#0F172A]">
                  <span className="font-medium">Scoped to:</span>
                  {investigationContext.cluster.value.refinement_chips.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#0F62FE] ring-1 ring-[#0F62FE]/30"
                    >
                      {chip}
                    </span>
                  ))}
                  <span className="ml-auto text-[11px] text-[#475569] tabular-nums">
                    {investigationContext.cluster.value.failure_count} matching failures
                  </span>
                </div>
              )}
            {density !== 'compact' && (
              <p className="text-[14px] text-[#475569] leading-relaxed max-w-[68ch]">
                {hyp.description}
              </p>
            )}

            <ul className="space-y-1.5 text-[13px] text-[#0F172A]">
              {hyp.evidence.slice(0, size === 'L' ? 4 : 2).map((ev, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#166534] mt-0.5" strokeWidth={1.5} />
                  <span>{ev}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => pinHypothesis(hyp.id)}
                style={{ minHeight: `${minTargetPx}px` }}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0F62FE] px-3 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
              >
                <Pin className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Pin {HYPOTHESIS_PLAIN_NAMES[hyp.id]}</span>
              </button>
              {allHyps
                .filter((id) => id !== hyp.id)
                .slice(0, 2)
                .map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => pinHypothesis(id)}
                    style={{ minHeight: `${minTargetPx}px` }}
                    className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] font-medium text-[#475569] hover:bg-[#F5F6F8] hover:text-[#0F172A]"
                  >
                    Select {HYPOTHESIS_PLAIN_NAMES[id]}
                  </button>
                ))}
            </div>
          </div>
        );
      }

      case 'W05': {
        const cluster = investigationContext.cluster.value;
        const hasScope = investigationContext.cluster.provenance !== 'default';
        const sortedEvents = [...snapshot.events].reverse();
        const prioritized = hasScope
          ? [
              ...sortedEvents.filter(
                (ev) =>
                  (cluster.gateway && ev.entity === cluster.gateway) ||
                  (cluster.issuer && ev.entity === cluster.issuer) ||
                  (cluster.merchant && ev.entity === cluster.merchant)
              ),
              ...sortedEvents.filter(
                (ev) =>
                  !(
                    (cluster.gateway && ev.entity === cluster.gateway) ||
                    (cluster.issuer && ev.entity === cluster.issuer) ||
                    (cluster.merchant && ev.entity === cluster.merchant)
                  )
              ),
            ]
          : sortedEvents;
        const events = prioritized.slice(0, size === 'L' ? 8 : 4);
        const focusId = investigationContext.focus_event.value?.id;
        return (
          <div className="space-y-1.5">
            {events.map((ev) => {
              const isSuspected =
                !ev.isDecoy &&
                (ev.type === 'config_change' ||
                  (contextVector.playhead === '10:30' && ev.entity === 'Meridian Bank'));
              const focused = focusId === ev.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => selectFocusEvent({ id: ev.id, time: ev.time, title: ev.title })}
                  className={`w-full flex items-start justify-between gap-2 rounded-[4px] border px-3 py-2 text-left transition-colors ${
                    focused
                      ? 'border-[#0F62FE] bg-[#0F62FE]/5 text-[#0F172A] ring-1 ring-[#0F62FE]'
                      : ev.isDecoy
                      ? 'border-[#E3E6EB] bg-[#F5F6F8] opacity-65 hover:opacity-100 text-[#475569]'
                      : 'border-[#E3E6EB] bg-[#FFFFFF] hover:bg-[#F5F6F8] text-[#0F172A]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[12px] font-medium text-[#475569] tabular-nums">
                        {ev.time}
                      </span>
                      <span className="text-[13px] font-medium truncate">{ev.title}</span>
                    </div>
                    {density !== 'compact' && (
                      <p className="mt-0.5 text-[12px] text-[#475569]">{ev.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0 text-[11px]">
                    {isSuspected && (
                      <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 font-medium text-[#92400E] whitespace-nowrap">
                        Suspected trigger
                      </span>
                    )}
                    {ev.isDecoy && (
                      <span className="rounded-full bg-[#F0F2F5] px-2 py-0.5 text-[#475569] whitespace-nowrap">
                        Unrelated
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        );
      }

      case 'W06': {
        const dominantGw = investigationContext.hypothesis.value.dominant_entity.name;
        return (
          <div className={`grid gap-2 ${size === 'S' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
            {snapshot.gateways.map((gw) => {
              const isDominant = gw.name === dominantGw;
              return (
                <div
                  key={gw.id}
                  className={`rounded-[4px] border p-2.5 bg-[#FFFFFF] ${
                    gw.status === 'critical'
                      ? 'border-[#FECACA] bg-[#FEE2E2]/30'
                      : gw.status === 'degraded'
                      ? 'border-[#FDE68A] bg-[#FEF3C7]/30'
                      : 'border-[#E3E6EB]'
                  } ${isDominant ? 'ring-1 ring-[#92400E]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2 text-[13px] font-medium">
                    <span className="text-[#0F172A] truncate">{gw.name}</span>
                    <span
                      className={`shrink-0 tabular-nums whitespace-nowrap ${
                        gw.status === 'critical'
                          ? 'text-[#991B1B]'
                          : gw.status === 'degraded'
                          ? 'text-[#92400E]'
                          : 'text-[#166534]'
                      }`}
                    >
                      {gw.failRatePct}% fail
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-[#475569] tabular-nums">
                    <span className="whitespace-nowrap">p95 {gw.currentLatencyP95Ms} ms</span>
                    <span className="whitespace-nowrap">{gw.spareCapacityPct}% spare</span>
                  </div>
                  {size === 'M' && hasControl('Reroute*') && gw.name === 'PayNova' && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerConfirm(
                          'Reroute traffic',
                          'PayNova to BlueArc (35% spare headroom)',
                          'Shifts eligible merchant traffic away from PayNova. Pinned merchants (ZestBite) remain on PayNova.'
                        )
                      }
                      style={{ minHeight: `${minTargetPx}px` }}
                      className="mt-2 w-full rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-2.5 py-1 text-[12px] font-medium text-[#0F172A] hover:bg-[#E3E6EB]"
                    >
                      Reroute to BlueArc
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'W07': {
        const draft = investigationContext.resolution_draft.value;
        const blocked = Boolean(draft.blocked_reason);
        const hyp = investigationContext.hypothesis.value;
        return (
          <div className="space-y-3">
            <div className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] p-3 text-[13px] space-y-1">
              <div className="flex items-center justify-between text-[#475569]">
                <span>Recommended for {HYPOTHESIS_PLAIN_NAMES[hyp.id]}</span>
                <span className="font-medium text-[#0F172A]">
                  {draft.fallback_gateway
                    ? `${draft.target_gateway} to ${draft.fallback_gateway}`
                    : hyp.dominant_entity.name}
                </span>
              </div>
              <div className="font-medium text-[#0F172A]">
                Primary action: <span className="text-[#0F62FE]">{toPlainAction(draft.primary_action)}</span>
              </div>
              {draft.excluded_actions.length > 0 && (
                <div className="text-[12px] text-[#475569]">
                  Excluded: {draft.excluded_actions.map(toPlainAction).join(', ')}
                </div>
              )}
            </div>

            {blocked && (
              <div className="rounded-[4px] border border-[#FDE68A] bg-[#FEF3C7] p-3 text-[13px] text-[#92400E] space-y-2">
                <div className="flex items-start gap-2 font-medium">
                  <Lock className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>{draft.blocked_reason}</span>
                </div>
                {investigationContext.step2_skipped && !investigationContext.diagnosis_confirmed && (
                  <button
                    type="button"
                    onClick={confirmDiagnosis}
                    style={{ minHeight: `${minTargetPx}px` }}
                    className="rounded-[4px] bg-[#0F62FE] px-3 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
                  >
                    Confirm diagnosis
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={blocked}
                onClick={() =>
                  triggerConfirm(
                    draft.primary_action,
                    draft.fallback_gateway
                      ? `${draft.target_gateway} to ${draft.fallback_gateway}`
                      : hyp.dominant_entity.name,
                    draft.status_note_template
                  )
                }
                style={{ minHeight: `${Math.max(minTargetPx, 44)}px` }}
                className="flex-1 min-w-[150px] rounded-[4px] bg-[#0F62FE] px-3.5 py-2 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {toPlainAction(draft.primary_action)}
              </button>
              {draft.secondary_actions.map((act) => (
                <button
                  key={act}
                  type="button"
                  disabled={blocked}
                  onClick={() =>
                    triggerConfirm(
                      act,
                      hyp.dominant_entity.name,
                      `Execute ${toPlainAction(act)} for ${HYPOTHESIS_PLAIN_NAMES[hyp.id]}.`
                    )
                  }
                  style={{ minHeight: `${minTargetPx}px` }}
                  className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-1.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F6F8] disabled:opacity-40"
                >
                  {toPlainAction(act)}
                </button>
              ))}
            </div>

            {actionLog.length > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#DCFCE7] px-2.5 py-1 text-[12px] font-medium text-[#166534] tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>
                  Executed {toPlainAction(actionLog[0].action)} ({actionLog[0].target}) at {actionLog[0].time}
                </span>
              </div>
            )}
          </div>
        );
      }

      case 'W08': {
        const paused = streamPaused || contextVector.reduced_motion;
        return (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[#475569]">
                <span
                  className={`h-2 w-2 rounded-full ${paused ? 'bg-[#94A3B8]' : 'bg-[#166534]'}`}
                />
                {paused ? 'Stream paused' : 'Live authorization ticker'}
              </span>
              <button
                type="button"
                onClick={() => setStreamPaused(!streamPaused)}
                className="inline-flex items-center gap-1 rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-2 py-0.5 text-[12px] font-medium text-[#0F172A] hover:bg-[#E3E6EB]"
              >
                {paused ? <Play className="h-3 w-3" strokeWidth={1.5} /> : <Pause className="h-3 w-3" strokeWidth={1.5} />}
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {snapshot.transactions.slice(0, 5).map((t) => (
                <span
                  key={t.id}
                  className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-2 py-1 text-[12px] text-[#0F172A] tabular-nums whitespace-nowrap"
                >
                  {t.time} {t.gateway} <span className="text-[#991B1B] font-medium">{t.errorCode}</span>{' '}
                  {formatInr(t.amountInr)}
                </span>
              ))}
            </div>
          </div>
        );
      }

      case 'W09': {
        const showTable = contextVector.table_view_w09;
        return (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[#475569]">PayNova vs BlueArc p95 latency (ms)</span>
              <button
                type="button"
                onClick={() => setTableViewW09(!showTable)}
                className="inline-flex items-center gap-1 rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-2 py-0.5 text-[12px] font-medium text-[#0F172A] hover:bg-[#E3E6EB]"
              >
                <Table className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{showTable ? 'Chart view' : 'Table view'}</span>
              </button>
            </div>
            {showTable ? (
              <div className="overflow-x-auto rounded-[4px] border border-[#E3E6EB]">
                <table className="w-full text-left text-[13px] tabular-nums">
                  <thead className="bg-[#F5F6F8] text-[12px] font-medium text-[#475569] border-b border-[#E3E6EB]">
                    <tr>
                      <th className="px-3 py-1.5">Time</th>
                      <th className="px-3 py-1.5 text-right">PayNova</th>
                      <th className="px-3 py-1.5 text-right">BlueArc</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E6EB] bg-[#FFFFFF]">
                    {snapshot.latencySeries.map((pt) => (
                      <tr key={pt.time}>
                        <td className="px-3 py-1.5">{pt.time}</td>
                        <td className="px-3 py-1.5 text-right text-[#991B1B] whitespace-nowrap">{pt.paynovaP95} ms</td>
                        <td className="px-3 py-1.5 text-right text-[#166534] whitespace-nowrap">{pt.bluearcP95} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={size === 'L' ? 'h-48 w-full' : 'h-32 w-full'}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={snapshot.latencySeries} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3E6EB" />
                    <XAxis dataKey="time" tick={{ fill: '#475569', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#475569', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E3E6EB',
                        fontSize: '12px',
                        color: '#0F172A',
                        borderRadius: '4px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="paynovaP95"
                      stroke="#991B1B"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                      name="PayNova p95"
                    />
                    <Line
                      type="monotone"
                      dataKey="bluearcP95"
                      stroke="#0F62FE"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                      name="BlueArc p95"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        );
      }

      case 'W10':
        return (
          <div className="space-y-1.5">
            {snapshot.settlements.slice(0, size === 'S' ? 2 : 4).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-1.5 text-[13px]"
              >
                <div className="min-w-0 truncate">
                  <span className="font-medium text-[#0F172A]">{s.gateway}</span>
                  <span className="ml-2 text-[12px] text-[#475569]">{s.eta}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                    {formatInr(s.amountInr)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize whitespace-nowrap ${
                      s.status === 'delayed'
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : s.status === 'settled'
                        ? 'bg-[#DCFCE7] text-[#166534]'
                        : 'bg-[#F0F2F5] text-[#475569]'
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        );

      case 'W11':
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-[#475569] tabular-nums">
              <span>{snapshot.chargebacks.length} active disputes</span>
              <span>Top 5</span>
            </div>
            {snapshot.chargebacks.slice(0, size === 'S' ? 2 : 5).map((cb) => (
              <div
                key={cb.id}
                className="flex items-center justify-between gap-2 rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-1.5 text-[13px]"
              >
                <span className="truncate text-[#0F172A]">{cb.merchantName}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[#0F172A] tabular-nums whitespace-nowrap">{formatInr(cb.amountInr)}</span>
                  {hasControl('Respond*') && (
                    <button
                      type="button"
                      onClick={() => triggerConfirm('Respond', cb.id, `Submit evidence for ${cb.id}.`)}
                      className="rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-medium text-[#0F172A] hover:bg-[#E3E6EB]"
                    >
                      Respond
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        );

      case 'W12':
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-[#475569] tabular-nums">
              <span>{snapshot.fraudAlerts.length} open alerts</span>
              <ShieldAlert className="h-4 w-4 text-[#92400E]" strokeWidth={1.5} />
            </div>
            {snapshot.fraudAlerts.slice(0, size === 'S' ? 2 : 5).map((fa) => (
              <div
                key={fa.id}
                className="flex items-center justify-between gap-2 rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-1.5 text-[13px]"
              >
                <div className="min-w-0 truncate">
                  <span className="font-medium text-[#0F172A]">{fa.merchantName}</span>
                  <span className="ml-2 text-[12px] text-[#92400E] tabular-nums">
                    Risk {fa.riskScore}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {hasControl('Block*') && (
                    <button
                      type="button"
                      onClick={() => triggerConfirm('Block', fa.id, `Block BIN/merchant pattern for ${fa.id}.`)}
                      className="rounded-[4px] border border-[#FECACA] bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-medium text-[#991B1B]"
                    >
                      Block
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        );

      case 'W13':
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-[28px] leading-tight font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                {formatInr(snapshot.gmvInr)}
              </div>
              <span className="text-[12px] font-medium text-[#166534] tabular-nums whitespace-nowrap">
                +4.2% vs 7d avg
              </span>
            </div>
            <div className="text-[12px] text-[#475569] tabular-nums">
              Net take-rate: 1.85%, estimated fees {formatInr(Math.round(snapshot.gmvInr * 0.0185))}
            </div>
          </div>
        );

      case 'W14': {
        const allMerchants = [
          { name: 'ZestBite Food Delivery', val: 840_000, pin: 'Pinned to PayNova (no fallback)', gw: 'PayNova' },
          { name: 'SkyHop Travel', val: 760_000, pin: 'Fallback ready', gw: 'BlueArc' },
          { name: 'CartWave E-Commerce', val: 620_000, pin: 'Fallback ready', gw: 'PayNova' },
          { name: 'LearnSphere EdTech', val: 310_000, pin: 'Fallback ready', gw: 'Zephyr' },
          { name: 'GridPulse Utilities', val: 240_000, pin: 'Fallback ready', gw: 'Astra' },
        ];
        const cluster = investigationContext.cluster.value;
        const hasScope = investigationContext.cluster.provenance !== 'default';
        const filteredMerchants = hasScope
          ? allMerchants.filter((m) => {
              if (cluster.merchant && m.name !== cluster.merchant) return false;
              if (cluster.gateway && m.gw !== cluster.gateway) return false;
              return true;
            })
          : allMerchants;
        const merchants = filteredMerchants.length > 0 ? filteredMerchants : allMerchants;
        return (
          <div className="overflow-x-auto rounded-[4px] border border-[#E3E6EB]">
            <table className="w-full text-left text-[13px] tabular-nums">
              <thead className="bg-[#F5F6F8] text-[12px] font-medium text-[#475569] border-b border-[#E3E6EB]">
                <tr>
                  <th className="px-3 py-2">Merchant</th>
                  <th className="px-3 py-2 text-right">Failed value</th>
                  <th className="px-3 py-2">Routing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E6EB] bg-[#FFFFFF]">
                {merchants.slice(0, size === 'L' ? 5 : 3).map((m) => (
                  <tr key={m.name}>
                    <td className="px-3 py-2 font-medium text-[#0F172A]">{m.name}</td>
                    <td className="px-3 py-2 text-right font-medium text-[#991B1B] whitespace-nowrap">
                      {formatInr(m.val)}
                    </td>
                    <td className="px-3 py-2 text-[12px] text-[#475569]">{m.pin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      case 'W15': {
        const template = investigationContext.resolution_draft.value.status_note_template;
        return (
          <div className="space-y-2.5">
            <textarea
              rows={size === 'M' ? 3 : 2}
              value={w15Note || template}
              onChange={(e) => setW15Note(e.target.value)}
              aria-label="Incident status note draft"
              className="w-full rounded-[4px] border border-[#E3E6EB] bg-[#F5F6F8] p-2.5 text-[13px] text-[#0F172A] focus:border-[#0F62FE] focus:bg-[#FFFFFF] focus:outline-none"
            />
            {hasControl('Post status') && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerConfirm(
                      'Post status update',
                      'Public Status Page',
                      w15Note || template
                    )
                  }
                  style={{ minHeight: `${minTargetPx}px` }}
                  className="rounded-[4px] bg-[#0F62FE] px-3 py-1.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#0353E9]"
                >
                  Post status update
                </button>
                {hasControl('Page on-call') && (
                  <button
                    type="button"
                    onClick={() =>
                      triggerConfirm('Page on-call', 'Payments SRE Primary', 'Escalate INC-2041 to secondary and incident commander.')
                    }
                    style={{ minHeight: `${minTargetPx}px` }}
                    className="rounded-[4px] border border-[#E3E6EB] bg-[#FFFFFF] px-3 py-1.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F6F8]"
                  >
                    Page on-call
                  </button>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'W16':
        return <div className="text-[13px] text-[#475569] tabular-nums">99.4% delivered, 142 retries queued, 210 ms avg</div>;
      case 'W17':
        return <div className="text-[13px] text-[#475569] tabular-nums whitespace-nowrap">318 pending refunds (₹14.20 L), SLA under 4h</div>;
      case 'W18':
        return <div className="text-[13px] text-[#475569] tabular-nums">West 38%, South 31%, North 21%, East 10%</div>;
      case 'W19':
        return (
          <div className="text-[13px] text-[#475569] tabular-nums">
            30-day uptime: <span className="font-semibold text-[#166534]">99.96%</span> (target 99.95%)
          </div>
        );
      case 'W20':
        return (
          <div className="text-[13px] text-[#475569]">
            Primary: <span className="font-medium text-[#0F172A]">A. Sharma</span>, Secondary: R. Nair
          </div>
        );
      default:
        return <div className="text-[13px] text-[#475569]">{widget.description}</div>;
    }
  };

  return (
    <>
      <WidgetCardShell
        widget={widget}
        size={size}
        density={density}
        score={score}
        isPrimary={isPrimary}
      >
        {renderContent()}
      </WidgetCardShell>

      <ConfirmActionModal
        isOpen={confirmState.open}
        action={confirmState.action}
        target={confirmState.target}
        details={confirmState.details}
        minTargetPx={minTargetPx}
        requireBulkAckCount={
          investigationContext.cluster.provenance === 'default'
            ? investigationContext.cluster.value.failure_count
            : undefined
        }
        onCancel={() => setConfirmState({ ...confirmState, open: false })}
        onConfirm={() => {
          executeMutatingAction(confirmState.action, confirmState.target);
          setConfirmState({ ...confirmState, open: false });
        }}
      />
    </>
  );
});
