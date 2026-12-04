// Vercel / Serverless Proxy for Tier 2 Cloud LLM Intent Parsing
// Keeps GEMINI_API_KEY / GROQ_API_KEY strictly server-side (never in client bundle).

interface ServerlessRequest {
  method?: string;
  body?: { intent?: string; systemPrompt?: string };
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }

  const intentText = typeof req.body?.intent === 'string' ? req.body.intent.slice(0, 500) : '';
  const systemPrompt =
    typeof req.body?.systemPrompt === 'string'
      ? req.body.systemPrompt
      : 'Classify payment ops intent into closed JSON enums.';

  if (!intentText.trim()) {
    return res.status(400).json({ error: 'EMPTY_INTENT' });
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  if (!geminiKey && !groqKey) {
    return res.status(503).json({ error: 'LLM_NOT_CONFIGURED' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    let rawJsonText = '';
    if (geminiKey) {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nUser intent: "${intentText}"` }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0 },
          }),
        }
      );
      if (!resp.ok) return res.status(502).json({ error: `GEMINI_HTTP_${resp.status}` });
      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } else if (groqKey) {
      const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: intentText },
          ],
        }),
      });
      if (!resp.ok) return res.status(502).json({ error: `GROQ_HTTP_${resp.status}` });
      const data = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawJsonText = data?.choices?.[0]?.message?.content ?? '';
    }

    const parsed = JSON.parse(rawJsonText);
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'LLM_PROXY_FAILED',
    });
  } finally {
    clearTimeout(timeout);
  }
}
