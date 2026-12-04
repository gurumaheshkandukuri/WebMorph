import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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

export const WidgetRenderer: React.FC<WidgetRendererProps> = ({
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
    actionLog,
    setIntent,
    setTableViewW09,
    selectTransaction,
    addRefinementChip,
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
  const [w15Note, setW15Note] = useState<string>('');

  if (!widget) return null;

  const snapshot = getPlayheadSnapshot(contextVector.playhead);
  const eligibleControls = plan.density_controls.eligible_controls[widgetId] ?? [];
  const hasControl = (labelPrefix: string) =>
    eligibleControls.some((c) => c.label.toLowerCase().includes(labelPrefix.toLowerCase()));

  const minTargetPx = plan.density_controls.min_target_px;
  const rowHeightClass =
    density === 'compact' ? 'h-8 text-xs' : density === 'comfortable' ? 'h-10 text-xs' : 'h-14 text-sm';

  const triggerConfirm = (action: string, target: string, details: string) => {
    setConfirmState({ open: true, action, target, details });
  };

  const renderContent = () => {
    switch (widgetId) {
      case 'W01': {
        const delta = (snapshot.successRatePct - (100 - snapshot.baselineFailRatePct)).toFixed(1);
        return (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <div className="font-mono text-2xl font-semibold tracking-tight text-[#141413] tabular-nums">
                {snapshot.successRatePct}%
              </div>
              <span
                className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                  snapshot.failRatePct > 4
                    ? 'border-[#A61C1C] bg-[#F6F5F1] text-[#A61C1C]'
                    : 'border-[#9A5B13] bg-[#F6F5F1] text-[#9A5B13]'
                }`}
              >
                {delta}% vs base
              </span>
            </div>
            <div className="flex items-center justify-between font-mono text-[11px] text-[#52504A] tabular-nums">
              <span>{snapshot.totalTxns.toLocaleString('en-IN')} txns</span>
              <span>{snapshot.failedTxns.toLocaleString('en-IN')} failed</span>
            </div>
            {size === 'M' && hasControl('drill') && (
              <button
                type="button"
                onClick={() => setIntent("Investigate today's failed transactions", 'w01_drill')}
                style={{ minHeight: `${minTargetPx}px` }}
                className="w-full rounded-[2px] border border-[#141413] bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#141413] hover:bg-[#E5E0D5]"
              >
                Drill to failures -&gt;
              </button>
            )}
          </div>
        );
      }

      case 'W02': {
        const rows = snapshot.transactions
          .filter((t) => w02Filter === 'ALL' || t.errorCode === w02Filter || t.gateway === w02Filter)
          .slice(0, size === 'L' ? 8 : 4);
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {['ALL', 'GW_TIMEOUT', '91', 'PayNova'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setW02Filter(f)}
                    className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-medium ${
                      w02Filter === f
                        ? 'border-[#141413] bg-[#141413] text-[#F6F5F1]'
                        : 'border-[#D6D2C8] bg-[#F6F5F1] text-[#52504A] hover:text-[#141413]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-[#52504A] tabular-nums">
                {formatInr(snapshot.failedValueInr)} at risk
              </span>
            </div>

            <div className="divide-y divide-[#D6D2C8] rounded-[2px] border border-[#D6D2C8] overflow-hidden">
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
                    className={`w-full flex items-center justify-between gap-2 px-2.5 text-left ${rowHeightClass} ${
                      selected
                        ? 'bg-[#141413] text-[#FAF9F6]'
                        : 'bg-[#F6F5F1] hover:bg-[#E5E0D5] text-[#141413]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-mono text-[11px] shrink-0 tabular-nums ${
                          selected ? 'text-[#F6F5F1]/80' : 'text-[#59564F]'
                        }`}
                      >
                        {txn.time}
                      </span>
                      <span className="font-medium truncate">{txn.merchantName}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] ${
                          selected
                            ? 'border-[#F6F5F1]/50 text-[#F6F5F1]'
                            : 'border-[#A61C1C] text-[#A61C1C]'
                        }`}
                      >
                        {txn.errorCode}
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          selected ? 'text-[#F6F5F1]/90' : 'text-[#52504A]'
                        }`}
                      >
                        {txn.gateway}
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums">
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
        const data = snapshot.errorBreakdown.map((item) => ({
          name:
            w03GroupBy === 'code'
              ? item.code
              : w03GroupBy === 'gateway'
              ? item.gateway
              : item.issuer,
          share: item.sharePct,
          count: item.count,
          raw: item,
        }));
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono text-[10px] text-[#59564F]">Click bar to filter (P1)</span>
              <div className="inline-flex rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1]">
                {(['code', 'gateway', 'issuer'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setW03GroupBy(g)}
                    className={`px-1.5 py-0.5 font-mono text-[10px] capitalize border-r last:border-r-0 border-[#D6D2C8] ${
                      w03GroupBy === g ? 'bg-[#141413] text-[#F6F5F1]' : 'text-[#52504A]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 4, right: 24, left: -18, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DFDBD2" />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={36}
                    tick={{ fill: '#52504A', fontSize: 9 }}
                  />
                  <YAxis tick={{ fill: '#52504A', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#F6F5F1',
                      borderColor: '#141413',
                      fontSize: '11px',
                      color: '#141413',
                      borderRadius: '2px',
                    }}
                  />
                  <Bar
                    dataKey="share"
                    fill="#141413"
                    radius={[0, 0, 0, 0]}
                    onClick={(entry) => {
                      const payload = (entry as unknown as { payload?: { name?: string } })?.payload;
                      if (payload?.name) {
                        addRefinementChip(
                          `${w03GroupBy}=${payload.name}`,
                          w03GroupBy === 'gateway' ? payload.name : undefined,
                          w03GroupBy === 'issuer' ? payload.name : undefined,
                          w03GroupBy === 'code' ? payload.name : undefined
                        );
                      }
                    }}
                  />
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
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="rounded-[2px] border border-[#141413] bg-[#141413] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FAF9F6]">
                  {hyp.label.replace('—', '-')}
                </span>
                <span className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-1.5 py-0.5 font-mono text-[10px] text-[#52504A]">
                  {prov}
                  {investigationContext.step2_skipped && prov === 'auto' ? ' (Unconfirmed)' : ''}
                </span>
                {isStale && (
                  <span className="rounded-[2px] border border-[#9A5B13] bg-[#F6F5F1] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#9A5B13]">
                    [STALE E2]
                  </span>
                )}
              </div>
              <span className="font-mono text-xs font-semibold text-[#1B5E3A] tabular-nums">
                {Math.round(hyp.confidence * 100)}% conf.
              </span>
            </div>

            <div className="text-sm font-semibold text-[#141413]">{hyp.title}</div>
            {density !== 'compact' && (
              <p className="text-xs text-[#52504A] leading-relaxed">{hyp.description}</p>
            )}

            <ul className="space-y-1 text-xs text-[#141413]">
              {hyp.evidence.slice(0, size === 'L' ? 4 : 2).map((ev, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="font-mono text-[10px] font-semibold text-[#1B5E3A] shrink-0 mt-0.5">
                    [OK]
                  </span>
                  <span>{ev}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => pinHypothesis(hyp.id)}
                style={{ minHeight: `${minTargetPx}px` }}
                className="rounded-[2px] border border-[#141413] bg-[#141413] px-3 py-1 text-xs font-medium text-[#F6F5F1] hover:bg-[#2A2A27]"
              >
                Pin {hyp.id} Hypothesis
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
                    className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413]"
                  >
                    Pin {id}
                  </button>
                ))}
            </div>
          </div>
        );
      }

      case 'W05': {
        const events = [...snapshot.events].reverse().slice(0, size === 'L' ? 8 : 4);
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
                  className={`w-full flex items-start justify-between gap-2 rounded-[2px] border px-2.5 py-1.5 text-left ${
                    focused
                      ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                      : ev.isDecoy
                      ? 'border-[#D6D2C8] bg-[#F6F5F1] opacity-60 hover:opacity-100 text-[#52504A]'
                      : 'border-[#D6D2C8] bg-[#F6F5F1] hover:border-[#141413] text-[#141413]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          focused ? 'text-[#F6F5F1]/80' : 'text-[#59564F]'
                        }`}
                      >
                        {ev.time}
                      </span>
                      <span className="text-xs font-medium truncate">{ev.title}</span>
                    </div>
                    {density !== 'compact' && (
                      <p
                        className={`mt-0.5 text-[11px] ${
                          focused ? 'text-[#F6F5F1]/85' : 'text-[#52504A]'
                        }`}
                      >
                        {ev.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                    {isSuspected && (
                      <span className="rounded-[2px] border border-[#9A5B13] bg-[#EFECE6] px-1.5 py-0.5 font-semibold text-[#9A5B13]">
                        Suspected Trigger
                      </span>
                    )}
                    {ev.isDecoy && (
                      <span className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] px-1.5 py-0.5 text-[#59564F]">
                        Decoy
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
                  className={`rounded-[2px] border p-2 bg-[#F6F5F1] ${
                    gw.status === 'critical'
                      ? 'border-[#A61C1C]'
                      : gw.status === 'degraded'
                      ? 'border-[#9A5B13]'
                      : 'border-[#D6D2C8]'
                  } ${isDominant ? 'outline outline-1 outline-[#9A5B13]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="text-[#141413] truncate">{gw.name}</span>
                    <span
                      className={`shrink-0 font-mono tabular-nums ${
                        gw.status === 'critical'
                          ? 'text-[#A61C1C]'
                          : gw.status === 'degraded'
                          ? 'text-[#9A5B13]'
                          : 'text-[#1B5E3A]'
                      }`}
                    >
                      {gw.failRatePct}% fail
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[11px] text-[#52504A] tabular-nums">
                    <span>p95 {gw.currentLatencyP95Ms}ms</span>
                    <span>{gw.spareCapacityPct}% spare</span>
                  </div>
                  {size === 'M' && hasControl('Reroute*') && gw.name === 'PayNova' && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerConfirm(
                          'Reroute traffic*',
                          'PayNova -> BlueArc (35% spare headroom)',
                          'Shifts eligible merchant traffic away from PayNova. Pinned merchants (ZestBite) remain on PayNova.'
                        )
                      }
                      style={{ minHeight: `${minTargetPx}px` }}
                      className="mt-2 w-full rounded-[2px] border border-[#9A5B13] bg-[#EFECE6] px-2 py-1 text-[11px] font-semibold text-[#9A5B13] hover:bg-[#E5E0D5]"
                    >
                      Reroute* -&gt; BlueArc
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
          <div className="space-y-2.5">
            <div className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] p-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between text-[#52504A]">
                <span>Pre-filled from {hyp.id} (P5)</span>
                <span className="font-mono font-medium text-[#141413]">
                  {draft.fallback_gateway
                    ? `${draft.target_gateway} -> ${draft.fallback_gateway}`
                    : hyp.dominant_entity.name}
                </span>
              </div>
              <div className="font-medium text-[#141413]">
                Recommended Primary: <span className="font-semibold text-[#9A5B13]">{draft.primary_action}</span>
              </div>
              {draft.excluded_actions.length > 0 && (
                <div className="font-mono text-[11px] text-[#59564F]">
                  Excluded: {draft.excluded_actions.join(', ')}
                </div>
              )}
            </div>

            {blocked && (
              <div className="rounded-[2px] border border-[#9A5B13] bg-[#F6F5F1] p-2.5 text-xs text-[#9A5B13] space-y-2">
                <div className="font-mono text-[11px] font-medium">
                  [LOCKED] {draft.blocked_reason}
                </div>
                {investigationContext.step2_skipped && !investigationContext.diagnosis_confirmed && (
                  <button
                    type="button"
                    onClick={confirmDiagnosis}
                    style={{ minHeight: `${minTargetPx}px` }}
                    className="rounded-[2px] border border-[#141413] bg-[#141413] px-3 py-1 text-xs font-semibold text-[#F6F5F1]"
                  >
                    Confirm diagnosis
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={blocked}
                onClick={() =>
                  triggerConfirm(
                    draft.primary_action,
                    draft.fallback_gateway
                      ? `${draft.target_gateway} -> ${draft.fallback_gateway}`
                      : hyp.dominant_entity.name,
                    draft.status_note_template
                  )
                }
                style={{ minHeight: `${Math.max(minTargetPx, 40)}px` }}
                className="flex-1 min-w-[140px] rounded-[2px] border border-[#141413] bg-[#141413] px-3 py-1.5 text-xs font-semibold text-[#F6F5F1] hover:bg-[#2A2A27] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {draft.primary_action}
              </button>
              {draft.secondary_actions.map((act) => (
                <button
                  key={act}
                  type="button"
                  disabled={blocked}
                  onClick={() =>
                    triggerConfirm(act, hyp.dominant_entity.name, `Execute ${act} for ${hyp.label}.`)
                  }
                  style={{ minHeight: `${minTargetPx}px` }}
                  className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-3 py-1.5 text-xs font-medium text-[#141413] hover:border-[#141413] disabled:opacity-40"
                >
                  {act}
                </button>
              ))}
            </div>

            {actionLog.length > 0 && (
              <div className="rounded-[2px] border border-[#1B5E3A] bg-[#F6F5F1] px-2 py-1 font-mono text-[11px] text-[#1B5E3A] tabular-nums">
                [OK] Last action: {actionLog[0].action} ({actionLog[0].target}) at {actionLog[0].time}
              </div>
            )}
          </div>
        );
      }

      case 'W08': {
        const paused = streamPaused || contextVector.reduced_motion;
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[11px] text-[#52504A]">
                {paused ? '[PAUSED] Stream paused (A1 / user)' : '[LIVE] Auth ticker'}
              </span>
              <button
                type="button"
                onClick={() => setStreamPaused(!streamPaused)}
                className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[11px] text-[#141413] hover:border-[#141413]"
              >
                {paused ? 'Resume' : 'Pause'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {snapshot.transactions.slice(0, 5).map((t) => (
                <span
                  key={t.id}
                  className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-1 font-mono text-[11px] text-[#141413] tabular-nums"
                >
                  {t.time} {t.gateway} <span className="text-[#A61C1C]">{t.errorCode}</span>{' '}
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
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-[#52504A]">PayNova vs BlueArc p95 (ms)</span>
              <button
                type="button"
                onClick={() => setTableViewW09(!showTable)}
                className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[11px] text-[#141413] hover:border-[#141413]"
              >
                {showTable ? 'Chart view' : 'Table view'}
              </button>
            </div>
            {showTable ? (
              <div className="overflow-x-auto rounded-[2px] border border-[#D6D2C8]">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="bg-[#EFECE6] text-[11px] uppercase tracking-wider text-[#59564F] border-b border-[#D6D2C8]">
                    <tr>
                      <th className="px-2 py-1">Time</th>
                      <th className="px-2 py-1 font-medium">PayNova</th>
                      <th className="px-2 py-1 font-medium">BlueArc</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6D2C8] bg-[#F6F5F1]">
                    {snapshot.latencySeries.map((pt) => (
                      <tr key={pt.time}>
                        <td className="px-2 py-1 font-mono">{pt.time}</td>
                        <td className="px-2 py-1 font-mono text-[#A61C1C]">{pt.paynovaP95}ms</td>
                        <td className="px-2 py-1 font-mono text-[#1B5E3A]">{pt.bluearcP95}ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={size === 'L' ? 'h-48 w-full' : 'h-32 w-full'}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={snapshot.latencySeries} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFDBD2" />
                    <XAxis dataKey="time" tick={{ fill: '#52504A', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#52504A', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#F6F5F1',
                        borderColor: '#141413',
                        fontSize: '11px',
                        color: '#141413',
                        borderRadius: '2px',
                      }}
                    />
                    <Line type="monotone" dataKey="paynovaP95" stroke="#A61C1C" strokeWidth={2} dot={false} name="PayNova p95" />
                    <Line type="monotone" dataKey="bluearcP95" stroke="#1B5E3A" strokeWidth={2} dot={false} name="BlueArc p95" />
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
                className="flex items-center justify-between gap-2 rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1.5 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-semibold text-[#141413]">{s.gateway}</span>
                  <span className="ml-2 text-[#52504A]">{s.eta}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-medium text-[#141413] tabular-nums">{formatInr(s.amountInr)}</span>
                  <span
                    className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                      s.status === 'delayed'
                        ? 'border-[#9A5B13] text-[#9A5B13]'
                        : s.status === 'settled'
                        ? 'border-[#1B5E3A] text-[#1B5E3A]'
                        : 'border-[#59564F] text-[#59564F]'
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
            <div className="flex items-center justify-between font-mono text-[11px] text-[#52504A] tabular-nums">
              <span>{snapshot.chargebacks.length} active disputes</span>
              <span>Top 5</span>
            </div>
            {snapshot.chargebacks.slice(0, size === 'S' ? 2 : 5).map((cb) => (
              <div
                key={cb.id}
                className="flex items-center justify-between gap-2 rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs"
              >
                <span className="truncate text-[#141413]">{cb.merchantName}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[#141413] tabular-nums">{formatInr(cb.amountInr)}</span>
                  {hasControl('Respond*') && (
                    <button
                      type="button"
                      onClick={() => triggerConfirm('Respond*', cb.id, `Submit evidence for ${cb.id}.`)}
                      className="rounded-[2px] border border-[#D6D2C8] bg-[#EFECE6] px-1.5 py-0.5 font-mono text-[10px] text-[#141413] hover:border-[#141413]"
                    >
                      Respond*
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
            <div className="flex items-center justify-between font-mono text-[11px] text-[#52504A] tabular-nums">
              <span>{snapshot.fraudAlerts.length} open alerts</span>
              <span className="text-[#9A5B13]">[RISK]</span>
            </div>
            {snapshot.fraudAlerts.slice(0, size === 'S' ? 2 : 5).map((fa) => (
              <div
                key={fa.id}
                className="flex items-center justify-between gap-2 rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-medium text-[#141413]">{fa.merchantName}</span>
                  <span className="ml-1.5 font-mono text-[10px] text-[#9A5B13] tabular-nums">
                    Score {fa.riskScore}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {hasControl('Block*') && (
                    <button
                      type="button"
                      onClick={() => triggerConfirm('Block*', fa.id, `Block BIN/merchant pattern for ${fa.id}.`)}
                      className="rounded-[2px] border border-[#A61C1C] bg-[#EFECE6] px-1.5 py-0.5 font-mono text-[10px] text-[#A61C1C] hover:bg-[#E5E0D5]"
                    >
                      Block*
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
            <div className="flex items-baseline justify-between gap-2">
              <div className="font-mono text-2xl font-semibold text-[#141413] tabular-nums">
                {formatInr(snapshot.gmvInr)}
              </div>
              <span className="font-mono text-xs font-medium text-[#1B5E3A] tabular-nums">
                +4.2% vs 7d avg
              </span>
            </div>
            <div className="font-mono text-[11px] text-[#52504A] tabular-nums">
              Net Take-Rate: 1.85% | Est. Fees: {formatInr(Math.round(snapshot.gmvInr * 0.0185))}
            </div>
          </div>
        );

      case 'W14': {
        const merchants = [
          { name: 'ZestBite Food Delivery', val: 840_000, pin: 'Pinned PayNova (No fallback)' },
          { name: 'SkyHop Travel', val: 760_000, pin: 'Fallback Ready' },
          { name: 'CartWave E-Commerce', val: 620_000, pin: 'Fallback Ready' },
          { name: 'LearnSphere EdTech', val: 310_000, pin: 'Fallback Ready' },
          { name: 'GridPulse Utilities', val: 240_000, pin: 'Fallback Ready' },
        ];
        return (
          <div className="overflow-x-auto rounded-[2px] border border-[#D6D2C8]">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#EFECE6] text-[11px] uppercase tracking-wider text-[#59564F] border-b border-[#D6D2C8]">
                <tr>
                  <th className="px-2 py-1.5 font-medium">Merchant</th>
                  <th className="px-2 py-1.5 font-medium">Failed</th>
                  <th className="px-2 py-1.5 font-medium">Routing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D2C8] bg-[#F6F5F1]">
                {merchants.slice(0, size === 'L' ? 5 : 3).map((m) => (
                  <tr key={m.name}>
                    <td className="px-2 py-1.5 font-medium text-[#141413]">{m.name}</td>
                    <td className="px-2 py-1.5 font-mono text-[#A61C1C]">{formatInr(m.val)}</td>
                    <td className="px-2 py-1.5 text-[11px] text-[#52504A]">{m.pin}</td>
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
          <div className="space-y-2">
            <textarea
              rows={size === 'M' ? 3 : 2}
              value={w15Note || template}
              onChange={(e) => setW15Note(e.target.value)}
              aria-label="Incident status note draft"
              className="w-full rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] p-2 font-mono text-[11px] text-[#141413] focus:border-[#141413] focus:outline-none"
            />
            {hasControl('Post status') && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    triggerConfirm(
                      'Post status update*',
                      'Public Status Page',
                      w15Note || template
                    )
                  }
                  style={{ minHeight: `${minTargetPx}px` }}
                  className="rounded-[2px] border border-[#141413] bg-[#141413] px-2.5 py-1 text-xs font-medium text-[#F6F5F1] hover:bg-[#2A2A27]"
                >
                  Post status update*
                </button>
                {hasControl('Page on-call') && (
                  <button
                    type="button"
                    onClick={() =>
                      triggerConfirm('Page on-call*', 'Payments SRE Primary', 'Escalate INC-2041 to secondary & IC.')
                    }
                    style={{ minHeight: `${minTargetPx}px` }}
                    className="rounded-[2px] border border-[#D6D2C8] bg-[#F6F5F1] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413]"
                  >
                    Page on-call*
                  </button>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'W16':
        return <div className="font-mono text-xs text-[#52504A] tabular-nums">99.4% delivered | 142 retries | 210ms avg</div>;
      case 'W17':
        return <div className="font-mono text-xs text-[#52504A] tabular-nums">318 pending refunds | ₹14.2 L | SLA &lt; 4h</div>;
      case 'W18':
        return <div className="font-mono text-xs text-[#52504A] tabular-nums">West 38% | South 31% | North 21% | East 10%</div>;
      case 'W19':
        return (
          <div className="font-mono text-xs text-[#52504A] tabular-nums">
            30d Uptime: <span className="font-semibold text-[#1B5E3A]">99.96%</span> (Target 99.95%)
          </div>
        );
      case 'W20':
        return (
          <div className="text-xs text-[#52504A]">
            Primary: <span className="font-semibold text-[#141413]">A. Sharma</span> | Secondary: R. Nair
          </div>
        );
      default:
        return <div className="text-xs text-[#52504A]">{widget.description}</div>;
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
};
