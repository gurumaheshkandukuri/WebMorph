import { z } from 'zod';
import {
  TaskTypeSchema,
  UrgencyBandSchema,
  type ExtractedFilters,
  type IntentObject,
  type PlaybookId,
} from '../types/webmorph';

export const CloudLLMIntentSchema = z.object({
  task_type: TaskTypeSchema,
  entities: z.array(
    z.enum(['transactions', 'gateway', 'issuer', 'merchant', 'incident', 'board', 'error_code', 'risk'])
  ),
  time_scope: z.enum(['today', 'weekly', 'live', 'custom']),
  urgency_level: UrgencyBandSchema,
  confidence: z.number().min(0).max(1),
});

export type CloudLLMIntent = z.infer<typeof CloudLLMIntentSchema>;

export interface CloudParseResult {
  usedCloudLLM: boolean;
  provider: 'proxy' | 'none';
  intent: IntentObject | null;
  fallbackReason?: string;
}

function mapTaskTypeToPlaybook(taskType: CloudLLMIntent['task_type']): PlaybookId {
  switch (taskType) {
    case 'report':
    case 'compare':
      return 'C';
    case 'monitor':
      return 'B';
    case 'investigate':
    case 'resolve':
      return 'A';
    default:
      return 'AMBIGUOUS';
  }
}

const SYSTEM_PROMPT = `You are a strict JSON intent classifier for WebMorph payment operations.
Return ONLY valid JSON matching this schema:
{
  "task_type": "investigate" | "monitor" | "report" | "resolve" | "compare" | "default",
  "entities": array of ["transactions", "gateway", "issuer", "merchant", "incident", "board", "error_code", "risk"],
  "time_scope": "today" | "weekly" | "live" | "custom",
  "urgency_level": "calm" | "elevated" | "high" | "critical",
  "confidence": number between 0 and 1
}`;

export async function parseIntentWithCloudLLM(
  rawText: string,
  entityHints?: ExtractedFilters
): Promise<CloudParseResult> {
  // Never call LLM APIs directly with client-side keys; route strictly through /api/parse-intent or VITE_LLM_PROXY_URL
  const proxyEndpoint =
    (import.meta.env.VITE_LLM_PROXY_URL as string | undefined) || '/api/parse-intent';

  // Skip network call in non-browser unit-test environments unless explicit proxy URL is set
  if (typeof window === 'undefined' && !import.meta.env.VITE_LLM_PROXY_URL) {
    return {
      usedCloudLLM: false,
      provider: 'none',
      intent: null,
      fallbackReason: 'Offline test environment without proxy URL; falling back to chooser.',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const resp = await fetch(proxyEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ intent: rawText, systemPrompt: SYSTEM_PROMPT, entityHints }),
    });

    if (!resp.ok) {
      return {
        usedCloudLLM: false,
        provider: 'none',
        intent: null,
        fallbackReason: `Proxy returned HTTP ${resp.status}; falling back to chooser.`,
      };
    }

    const parsedJson = await resp.json();
    const validated = CloudLLMIntentSchema.parse(parsedJson);
    const playbookId = mapTaskTypeToPlaybook(validated.task_type);

    if (playbookId === 'AMBIGUOUS' || validated.confidence < 0.5) {
      return {
        usedCloudLLM: true,
        provider: 'proxy',
        intent: null,
        fallbackReason: 'Cloud LLM returned low confidence or default task_type.',
      };
    }

    const intent: IntentObject = {
      raw_text: rawText,
      normalized_text: rawText.trim().toLowerCase().replace(/\s+/g, ' '),
      task_type: validated.task_type,
      entities: validated.entities,
      time_scope: validated.time_scope,
      urgency_level: validated.urgency_level,
      confidence: Number(validated.confidence.toFixed(2)),
      matched_keywords: ['llm:proxy', `task:${validated.task_type}`],
      playbook_id: playbookId,
      extracted_filters: entityHints,
    };

    return {
      usedCloudLLM: true,
      provider: 'proxy',
      intent,
    };
  } catch (err) {
    return {
      usedCloudLLM: false,
      provider: 'none',
      intent: null,
      fallbackReason: err instanceof Error ? err.message : 'Cloud LLM proxy/validation failed',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
