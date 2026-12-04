import type { PlayheadId } from '../types/webmorph';

// Deterministic Mulberry32 PRNG
function createRng(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GatewayInfo {
  id: string;
  name: string;
  trafficShare: number;
  baselineLatencyMs: number;
  spareCapacityPct: number;
  currentLatencyP95Ms: number;
  failRatePct: number;
  status: 'healthy' | 'degraded' | 'critical';
  poolSize: string;
}

export interface IssuerInfo {
  id: string;
  name: string;
  volumeShare: number;
  failRatePct: number;
  baselineFailRatePct: number;
  status: 'healthy' | 'degraded' | 'maintenance';
}

export interface ErrorCodeInfo {
  code: string;
  label: string;
  category: 'issuer' | 'gateway' | 'risk' | 'card' | 'merchant';
  hardDecline: boolean;
}

export interface MerchantInfo {
  id: string;
  name: string;
  category: string;
  isHero: boolean;
  pinnedGateway: string | null;
  hasFallback: boolean;
  dailyGmvInr: number;
  failedCount: number;
  failedValueInr: number;
  failRatePct: number;
}

export interface StoryEvent {
  id: string;
  time: string;
  minutesFromStart: number; // minutes from 09:00
  type: 'provider_notice' | 'alert' | 'config_change' | 'deploy' | 'incident' | 'decoy';
  title: string;
  description: string;
  entity: string;
  entityType: 'gateway' | 'issuer' | 'risk' | 'merchant' | 'incident';
  isDecoy: boolean;
  severity: 'info' | 'warn' | 'critical';
}

export interface FailedTransaction {
  id: string;
  time: string;
  merchantId: string;
  merchantName: string;
  gateway: string;
  issuer: string;
  errorCode: string;
  amountInr: number;
  latencyMs: number;
  clusterId: string;
}

export interface SettlementBatch {
  id: string;
  gateway: string;
  amountInr: number;
  status: 'settled' | 'delayed' | 'processing';
  eta: string;
  txnCount: number;
}

export interface ChargebackItem {
  id: string;
  merchantName: string;
  amountInr: number;
  reason: string;
  dueDate: string;
  dueWithin48h: boolean;
  status: 'open' | 'responded' | 'under_review';
}

export interface FraudAlertItem {
  id: string;
  merchantName: string;
  rule: string;
  riskScore: number;
  amountInr: number;
  status: 'open' | 'blocked' | 'dismissed';
}

export interface PlayheadSnapshot {
  playhead: PlayheadId;
  label: string;
  timeLabel: string;
  x_data: number;
  p1Open: boolean;
  incidentId: string | null;
  totalTxns: number;
  failedTxns: number;
  failRatePct: number;
  baselineFailRatePct: number;
  successRatePct: number;
  failedValueInr: number;
  gmvInr: number;
  gateways: GatewayInfo[];
  issuers: IssuerInfo[];
  events: StoryEvent[];
  transactions: FailedTransaction[];
  settlements: SettlementBatch[];
  chargebacks: ChargebackItem[];
  fraudAlerts: FraudAlertItem[];
  latencySeries: Array<{ time: string; paynovaP95: number; bluearcP95: number; baseline: number }>;
  sevenDayHistory: Array<{ day: string; gmvCr: number; successRate: number; failRate: number }>;
  errorBreakdown: Array<{ code: string; count: number; sharePct: number; gateway: string; issuer: string }>;
}

export const ERROR_CODES: ErrorCodeInfo[] = [
  { code: '05', label: 'Do Not Honor', category: 'issuer', hardDecline: false },
  { code: '51', label: 'Insufficient Funds', category: 'card', hardDecline: true },
  { code: '91', label: 'Issuer Unavailable', category: 'issuer', hardDecline: false },
  { code: '96', label: 'System Malfunction', category: 'issuer', hardDecline: false },
  { code: 'GW_TIMEOUT', label: 'Gateway Timeout', category: 'gateway', hardDecline: false },
  { code: 'GW_5XX', label: 'Gateway 5xx Error', category: 'gateway', hardDecline: false },
  { code: '3DS_FAIL', label: '3DS Auth Failed', category: 'card', hardDecline: false },
  { code: 'RISK_DECLINE', label: 'Risk Rule Decline', category: 'risk', hardDecline: true },
  { code: 'INVALID_CVV', label: 'Invalid CVV', category: 'card', hardDecline: true },
  { code: 'EXPIRED_CARD', label: 'Expired Card', category: 'card', hardDecline: true },
  { code: 'DUPLICATE', label: 'Duplicate Txn', category: 'merchant', hardDecline: true },
  { code: 'CONFIG_AUTH_ERR', label: 'Merchant Config Auth Error', category: 'merchant', hardDecline: true },
];

export const STORY_EVENTS: StoryEvent[] = [
  {
    id: 'EV-01',
    time: '09:58',
    minutesFromStart: 58,
    type: 'provider_notice',
    title: 'Meridian Bank maintenance 10:00–11:30',
    description: 'Scheduled core banking maintenance window announced by Meridian Bank.',
    entity: 'Meridian Bank',
    entityType: 'issuer',
    isDecoy: false,
    severity: 'info',
  },
  {
    id: 'EV-02',
    time: '10:02',
    minutesFromStart: 62,
    type: 'alert',
    title: 'Meridian decline rate (code 91) rising',
    description: 'Issuer unavailable (91) crossed 4.2x baseline for Meridian Bank BINs.',
    entity: 'Meridian Bank',
    entityType: 'issuer',
    isDecoy: false,
    severity: 'warn',
  },
  {
    id: 'EV-03',
    time: '11:05',
    minutesFromStart: 125,
    type: 'decoy',
    title: 'Fraud rule velocity threshold updated',
    description: 'Routine velocity rule adjustment (v2.14) deployed to staging & prod.',
    entity: 'Risk Engine',
    entityType: 'risk',
    isDecoy: true,
    severity: 'info',
  },
  {
    id: 'EV-04',
    time: '11:20',
    minutesFromStart: 140,
    type: 'decoy',
    title: 'Merchant-dashboard UI v4.8.2 released',
    description: 'Unrelated frontend release for merchant self-serve reporting.',
    entity: 'Dashboard UI',
    entityType: 'merchant',
    isDecoy: true,
    severity: 'info',
  },
  {
    id: 'EV-05',
    time: '11:31',
    minutesFromStart: 151,
    type: 'provider_notice',
    title: 'Meridian Bank maintenance ends',
    description: 'Meridian Bank auth rates normalized to 98.1%.',
    entity: 'Meridian Bank',
    entityType: 'issuer',
    isDecoy: false,
    severity: 'info',
  },
  {
    id: 'EV-06',
    time: '11:39',
    minutesFromStart: 159,
    type: 'config_change',
    title: 'PayNova connection pool reduced (400 -> 120)',
    description: 'Config PR #4821 reduced max concurrent PayNova worker connections.',
    entity: 'PayNova',
    entityType: 'gateway',
    isDecoy: false,
    severity: 'critical',
  },
  {
    id: 'EV-07',
    time: '11:44',
    minutesFromStart: 164,
    type: 'alert',
    title: 'PayNova p95 latency > 2,000ms',
    description: 'PayNova p95 spiked from 640ms baseline to 2,480ms.',
    entity: 'PayNova',
    entityType: 'gateway',
    isDecoy: false,
    severity: 'warn',
  },
  {
    id: 'EV-08',
    time: '11:47',
    minutesFromStart: 167,
    type: 'alert',
    title: 'GW_TIMEOUT > 5% on PayNova',
    description: 'Gateway timeout rate on PayNova breached 5% SLO threshold.',
    entity: 'PayNova',
    entityType: 'gateway',
    isDecoy: false,
    severity: 'critical',
  },
  {
    id: 'EV-09',
    time: '11:52',
    minutesFromStart: 172,
    type: 'alert',
    title: 'BlueArc at 82% load after partial failover',
    description: 'Auto-balancer shifted 14% traffic to BlueArc; 35% spare headroom remaining.',
    entity: 'BlueArc',
    entityType: 'gateway',
    isDecoy: false,
    severity: 'warn',
  },
  {
    id: 'EV-10',
    time: '12:05',
    minutesFromStart: 185,
    type: 'incident',
    title: 'P1 incident INC-2041 opened',
    description: 'Severity-1 checkout degradation declared; PayNova pool exhaustion suspected.',
    entity: 'PayNova',
    entityType: 'incident',
    isDecoy: false,
    severity: 'critical',
  },
];

const ISSUER_NAMES = [
  { id: 'ISS-01', name: 'Meridian Bank', volumeShare: 0.14 },
  { id: 'ISS-02', name: 'HDFC Retail', volumeShare: 0.22 },
  { id: 'ISS-03', name: 'ICICI Prime', volumeShare: 0.18 },
  { id: 'ISS-04', name: 'SBI Cards', volumeShare: 0.16 },
  { id: 'ISS-05', name: 'Axis Corp', volumeShare: 0.11 },
  { id: 'ISS-06', name: 'Kotak Crest', volumeShare: 0.08 },
  { id: 'ISS-07', name: 'IndusPay', volumeShare: 0.06 },
  { id: 'ISS-08', name: 'YesNet', volumeShare: 0.05 },
];

function buildMerchants(playhead: PlayheadId): MerchantInfo[] {
  const rng = createRng(2041 + (playhead === '10:30' ? 1 : playhead === '11:50' ? 2 : 3));
  const heroes: Omit<MerchantInfo, 'failedCount' | 'failedValueInr' | 'failRatePct'>[] = [
    {
      id: 'M-01',
      name: 'ZestBite Food Delivery',
      category: 'Food Delivery',
      isHero: true,
      pinnedGateway: 'PayNova',
      hasFallback: false,
      dailyGmvInr: 18_500_000,
    },
    {
      id: 'M-02',
      name: 'SkyHop Travel',
      category: 'Travel',
      isHero: true,
      pinnedGateway: null,
      hasFallback: true,
      dailyGmvInr: 16_200_000,
    },
    {
      id: 'M-03',
      name: 'CartWave E-Commerce',
      category: 'E-Commerce',
      isHero: true,
      pinnedGateway: null,
      hasFallback: true,
      dailyGmvInr: 14_800_000,
    },
    {
      id: 'M-04',
      name: 'LearnSphere EdTech',
      category: 'EdTech',
      isHero: true,
      pinnedGateway: null,
      hasFallback: true,
      dailyGmvInr: 7_400_000,
    },
    {
      id: 'M-05',
      name: 'GridPulse Utilities',
      category: 'Utilities',
      isHero: true,
      pinnedGateway: null,
      hasFallback: true,
      dailyGmvInr: 6_100_000,
    },
    {
      id: 'M-06',
      name: 'CloudStack SaaS',
      category: 'SaaS',
      isHero: true,
      pinnedGateway: null,
      hasFallback: true,
      dailyGmvInr: 5_200_000,
    },
  ];

  const stdCategories = ['Retail', 'D2C', 'Gaming', 'HealthTech', 'Logistics', 'Fintech'];
  const all: MerchantInfo[] = [];

  for (let i = 0; i < 40; i++) {
    const base =
      i < heroes.length
        ? heroes[i]
        : {
            id: `M-${String(i + 1).padStart(2, '0')}`,
            name: `Merchant ${stdCategories[i % stdCategories.length]} #${i + 1}`,
            category: stdCategories[i % stdCategories.length],
            isHero: false,
            pinnedGateway: null,
            hasFallback: true,
            dailyGmvInr: Math.round(150_000 + rng() * 650_000),
          };

    const mult = playhead === '10:30' ? 0.38 : playhead === '11:50' ? 0.78 : 1.0;
    const baseFailRate =
      playhead === '10:30'
        ? 2.8 + rng() * 0.9
        : playhead === '11:50'
        ? base.pinnedGateway === 'PayNova'
          ? 9.2
          : 4.5 + rng() * 1.8
        : base.pinnedGateway === 'PayNova'
        ? 14.2
        : 5.4 + rng() * 2.5;

    const failedCount = Math.max(
      2,
      Math.round((base.isHero ? 65 + rng() * 140 : 8 + rng() * 26) * mult)
    );
    const avgTicket = base.category === 'Travel' ? 4200 : base.category === 'Food Delivery' ? 480 : 1850;
    all.push({
      ...base,
      failedCount,
      failedValueInr: Math.round(failedCount * avgTicket),
      failRatePct: Number(baseFailRate.toFixed(1)),
    });
  }

  return all.sort((a, b) => b.failedValueInr - a.failedValueInr);
}

const SNAPSHOT_CACHE: Partial<Record<PlayheadId, PlayheadSnapshot>> = {};

export function getPlayheadSnapshot(playhead: PlayheadId): PlayheadSnapshot {
  if (SNAPSHOT_CACHE[playhead]) {
    return SNAPSHOT_CACHE[playhead]!;
  }

  const rng = createRng(playhead === '10:30' ? 1030 : playhead === '11:50' ? 1150 : 1215);
  const merchants = buildMerchants(playhead);

  const baselineFailRatePct = 2.1;
  const failRatePct = playhead === '10:30' ? 3.0 : playhead === '11:50' ? 5.4 : 6.8;
  // x_data = clamp((fail_rate / baseline - 1) / 2, 0, 1); open P1 forces 1.0
  const p1Open = playhead === '12:15';
  const rawXData = Math.max(0, Math.min(1, (failRatePct / baselineFailRatePct - 1) / 2));
  const x_data = p1Open ? 1.0 : Number(rawXData.toFixed(2));

  const gateways: GatewayInfo[] =
    playhead === '10:30'
      ? [
          { id: 'GW-1', name: 'PayNova', trafficShare: 46, baselineLatencyMs: 640, spareCapacityPct: 28, currentLatencyP95Ms: 660, failRatePct: 2.8, status: 'healthy', poolSize: '400/400' },
          { id: 'GW-2', name: 'BlueArc', trafficShare: 28, baselineLatencyMs: 720, spareCapacityPct: 35, currentLatencyP95Ms: 735, failRatePct: 2.6, status: 'healthy', poolSize: '300/300' },
          { id: 'GW-3', name: 'Zephyr', trafficShare: 18, baselineLatencyMs: 610, spareCapacityPct: 30, currentLatencyP95Ms: 620, failRatePct: 2.5, status: 'healthy', poolSize: '200/200' },
          { id: 'GW-4', name: 'Astra', trafficShare: 8, baselineLatencyMs: 950, spareCapacityPct: 40, currentLatencyP95Ms: 960, failRatePct: 2.9, status: 'healthy', poolSize: '120/120' },
        ]
      : playhead === '11:50'
      ? [
          { id: 'GW-1', name: 'PayNova', trafficShare: 46, baselineLatencyMs: 640, spareCapacityPct: 4, currentLatencyP95Ms: 2650, failRatePct: 8.6, status: 'critical', poolSize: '120/120 (capped)' },
          { id: 'GW-2', name: 'BlueArc', trafficShare: 28, baselineLatencyMs: 720, spareCapacityPct: 35, currentLatencyP95Ms: 840, failRatePct: 2.4, status: 'healthy', poolSize: '300/300' },
          { id: 'GW-3', name: 'Zephyr', trafficShare: 18, baselineLatencyMs: 610, spareCapacityPct: 25, currentLatencyP95Ms: 650, failRatePct: 2.2, status: 'healthy', poolSize: '200/200' },
          { id: 'GW-4', name: 'Astra', trafficShare: 8, baselineLatencyMs: 950, spareCapacityPct: 38, currentLatencyP95Ms: 980, failRatePct: 2.5, status: 'healthy', poolSize: '120/120' },
        ]
      : [
          { id: 'GW-1', name: 'PayNova', trafficShare: 46, baselineLatencyMs: 640, spareCapacityPct: 0, currentLatencyP95Ms: 3980, failRatePct: 11.4, status: 'critical', poolSize: '120/120 (exhausted)' },
          { id: 'GW-2', name: 'BlueArc', trafficShare: 28, baselineLatencyMs: 720, spareCapacityPct: 35, currentLatencyP95Ms: 910, failRatePct: 2.5, status: 'degraded', poolSize: '300/300 (82% load)' },
          { id: 'GW-3', name: 'Zephyr', trafficShare: 18, baselineLatencyMs: 610, spareCapacityPct: 22, currentLatencyP95Ms: 660, failRatePct: 2.1, status: 'healthy', poolSize: '200/200' },
          { id: 'GW-4', name: 'Astra', trafficShare: 8, baselineLatencyMs: 950, spareCapacityPct: 36, currentLatencyP95Ms: 990, failRatePct: 2.4, status: 'healthy', poolSize: '120/120' },
        ];

  const issuers: IssuerInfo[] = ISSUER_NAMES.map((iss) => {
    const isMeridian = iss.name === 'Meridian Bank';
    const fail =
      playhead === '10:30' && isMeridian
        ? 9.8
        : isMeridian
        ? 2.3
        : Number((1.8 + rng() * 0.7).toFixed(1));
    return {
      id: iss.id,
      name: iss.name,
      volumeShare: iss.volumeShare,
      failRatePct: fail,
      baselineFailRatePct: 2.1,
      status: playhead === '10:30' && isMeridian ? 'maintenance' : 'healthy',
    };
  });

  const cutoffMinutes = playhead === '10:30' ? 90 : playhead === '11:50' ? 170 : 200;
  const events = STORY_EVENTS.filter((e) => e.minutesFromStart <= cutoffMinutes);

  const errorBreakdown =
    playhead === '10:30'
      ? [
          { code: '91', count: 248, sharePct: 46, gateway: 'PayNova', issuer: 'Meridian Bank' },
          { code: '05', count: 108, sharePct: 20, gateway: 'PayNova', issuer: 'HDFC Retail' },
          { code: '51', count: 76, sharePct: 14, gateway: 'BlueArc', issuer: 'ICICI Prime' },
          { code: '3DS_FAIL', count: 65, sharePct: 12, gateway: 'Zephyr', issuer: 'SBI Cards' },
          { code: 'RISK_DECLINE', count: 43, sharePct: 8, gateway: 'Astra', issuer: 'Axis Corp' },
        ]
      : playhead === '11:50'
      ? [
          { code: 'GW_TIMEOUT', count: 557, sharePct: 58, gateway: 'PayNova', issuer: 'HDFC Retail' },
          { code: 'GW_5XX', count: 144, sharePct: 15, gateway: 'PayNova', issuer: 'ICICI Prime' },
          { code: '05', count: 115, sharePct: 12, gateway: 'BlueArc', issuer: 'SBI Cards' },
          { code: '91', count: 86, sharePct: 9, gateway: 'Zephyr', issuer: 'Meridian Bank' },
          { code: 'RISK_DECLINE', count: 58, sharePct: 6, gateway: 'Astra', issuer: 'Axis Corp' },
        ]
      : [
          { code: 'GW_TIMEOUT', count: 915, sharePct: 61, gateway: 'PayNova', issuer: 'HDFC Retail' },
          { code: 'GW_5XX', count: 195, sharePct: 13, gateway: 'PayNova', issuer: 'ICICI Prime' },
          { code: '05', count: 165, sharePct: 11, gateway: 'BlueArc', issuer: 'SBI Cards' },
          { code: '91', count: 120, sharePct: 8, gateway: 'Zephyr', issuer: 'Meridian Bank' },
          { code: 'RISK_DECLINE', count: 105, sharePct: 7, gateway: 'Astra', issuer: 'Axis Corp' },
        ];

  const transactions: FailedTransaction[] = Array.from({ length: 18 }, (_, idx) => {
    const m = merchants[idx % 12];
    const dominantGateway = playhead === '10:30' ? gateways[idx % 3].name : idx < 13 ? 'PayNova' : 'BlueArc';
    const dominantIssuer =
      playhead === '10:30' && idx < 8
        ? 'Meridian Bank'
        : issuers[(idx + 1) % issuers.length].name;
    const code =
      playhead === '10:30'
        ? idx < 8
          ? '91'
          : ERROR_CODES[idx % 6].code
        : idx < 11
        ? 'GW_TIMEOUT'
        : idx < 14
        ? 'GW_5XX'
        : '05';
    return {
      id: `TXN-${90410 + idx}`,
      time: playhead === '10:30' ? `10:${29 - idx}` : playhead === '11:50' ? `11:${49 - idx}` : `12:${14 - (idx % 14)}`,
      merchantId: m.id,
      merchantName: m.name,
      gateway: dominantGateway,
      issuer: dominantIssuer,
      errorCode: code,
      amountInr: Math.round(450 + rng() * 14500),
      latencyMs: dominantGateway === 'PayNova' && playhead !== '10:30' ? Math.round(2800 + rng() * 1800) : Math.round(580 + rng() * 350),
      clusterId: playhead === '10:30' ? 'CLU-MERIDIAN-91' : 'CLU-PAYNOVA-TIMEOUT',
    };
  });

  const settlements: SettlementBatch[] = [
    { id: 'STL-881', gateway: 'PayNova', amountInr: 18_500_000, status: 'settled', eta: 'Settled 08:30', txnCount: 9820 },
    { id: 'STL-882', gateway: 'BlueArc', amountInr: 32_000_000, status: 'delayed', eta: 'Delayed +2h (NEFT queue)', txnCount: 11240 },
    { id: 'STL-883', gateway: 'Zephyr', amountInr: 8_400_000, status: 'settled', eta: 'Settled 09:15', txnCount: 4210 },
    { id: 'STL-884', gateway: 'Astra', amountInr: 4_100_000, status: 'processing', eta: 'ETA 14:30', txnCount: 2180 },
    { id: 'STL-885', gateway: 'PayNova', amountInr: 9_200_000, status: 'settled', eta: 'Settled 09:45', txnCount: 4890 },
    { id: 'STL-886', gateway: 'BlueArc', amountInr: 5_400_000, status: 'settled', eta: 'Settled 10:00', txnCount: 2910 },
    { id: 'STL-887', gateway: 'Zephyr', amountInr: 3_600_000, status: 'settled', eta: 'Settled 10:30', txnCount: 1940 },
    { id: 'STL-888', gateway: 'PayNova', amountInr: 6_800_000, status: 'settled', eta: 'Settled 11:00', txnCount: 3710 },
    { id: 'STL-889', gateway: 'Astra', amountInr: 2_000_000, status: 'settled', eta: 'Settled 11:15', txnCount: 1100 },
    { id: 'STL-890', gateway: 'Zephyr', amountInr: 1_800_000, status: 'processing', eta: 'ETA 15:00', txnCount: 980 },
  ];

  const chargebacks: ChargebackItem[] = Array.from({ length: 26 }, (_, i) => ({
    id: `CB-${401 + i}`,
    merchantName: merchants[i % 8].name,
    amountInr: Math.round(1200 + rng() * 18500),
    reason: i % 3 === 0 ? 'Product Not Received' : i % 3 === 1 ? 'Duplicate Processing' : 'Unrecognized Charge',
    dueDate: `Dec ${10 + (i % 8)}`,
    dueWithin48h: i < 7,
    status: i < 16 ? 'open' : i < 22 ? 'under_review' : 'responded',
  }));

  const fraudAlerts: FraudAlertItem[] = Array.from({ length: 12 }, (_, i) => ({
    id: `FRD-${701 + i}`,
    merchantName: merchants[(i * 2) % 10].name,
    rule: i % 2 === 0 ? 'BIN Velocity Spike' : 'Geo-IP Mismatch',
    riskScore: Math.round(74 + rng() * 24),
    amountInr: Math.round(8500 + rng() * 45000),
    status: 'open',
  }));

  const latencySeries = [
    { time: '09:30', paynovaP95: 630, bluearcP95: 710, baseline: 650 },
    { time: '10:00', paynovaP95: 650, bluearcP95: 720, baseline: 650 },
    { time: '10:30', paynovaP95: 660, bluearcP95: 735, baseline: 650 },
    ...(playhead !== '10:30'
      ? [
          { time: '11:00', paynovaP95: 645, bluearcP95: 715, baseline: 650 },
          { time: '11:30', paynovaP95: 660, bluearcP95: 725, baseline: 650 },
          { time: '11:45', paynovaP95: 2480, bluearcP95: 790, baseline: 650 },
          { time: '11:50', paynovaP95: 2650, bluearcP95: 840, baseline: 650 },
        ]
      : []),
    ...(playhead === '12:15'
      ? [
          { time: '12:00', paynovaP95: 3420, bluearcP95: 890, baseline: 650 },
          { time: '12:15', paynovaP95: 3980, bluearcP95: 910, baseline: 650 },
        ]
      : []),
  ];

  const sevenDayHistory = [
    { day: 'Thu', gmvCr: 7.1, successRate: 97.9, failRate: 2.1 },
    { day: 'Fri', gmvCr: 7.8, successRate: 97.8, failRate: 2.2 },
    { day: 'Sat', gmvCr: 8.4, successRate: 98.1, failRate: 1.9 },
    { day: 'Sun', gmvCr: 8.1, successRate: 98.0, failRate: 2.0 },
    { day: 'Mon', gmvCr: 7.3, successRate: 97.9, failRate: 2.1 },
    { day: 'Tue', gmvCr: 7.5, successRate: 97.8, failRate: 2.2 },
    {
      day: 'Today',
      gmvCr: playhead === '10:30' ? 2.8 : playhead === '11:50' ? 5.9 : 7.6,
      successRate: Number((100 - failRatePct).toFixed(1)),
      failRate: failRatePct,
    },
  ];

  const snapshot: PlayheadSnapshot = {
    playhead,
    label: playhead === '10:30' ? '10:30 Mild' : playhead === '11:50' ? '11:50 High' : '12:15 Critical',
    timeLabel: playhead === '10:30' ? '10:30 IST' : playhead === '11:50' ? '11:50 IST' : '12:15 IST',
    x_data,
    p1Open,
    incidentId: p1Open ? 'INC-2041' : null,
    totalTxns: playhead === '10:30' ? 18_200 : playhead === '11:50' ? 32_400 : 41_120,
    failedTxns: playhead === '10:30' ? 540 : playhead === '11:50' ? 960 : 1_500,
    failRatePct,
    baselineFailRatePct,
    successRatePct: Number((100 - failRatePct).toFixed(1)),
    failedValueInr: playhead === '10:30' ? 980_000 : playhead === '11:50' ? 1_940_000 : 3_180_000,
    gmvInr: playhead === '10:30' ? 28_000_000 : playhead === '11:50' ? 59_000_000 : 76_200_000,
    gateways,
    issuers,
    events,
    transactions,
    settlements,
    chargebacks,
    fraudAlerts,
    latencySeries,
    sevenDayHistory,
    errorBreakdown,
  };

  SNAPSHOT_CACHE[playhead] = snapshot;
  return snapshot;
}

export function formatInr(amount: number): string {
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(2)} L`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}
