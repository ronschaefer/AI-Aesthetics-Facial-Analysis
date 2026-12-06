import express, { type Request, type Response } from 'express';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai';
import type {
  AnalysisReport,
  GeminiApiResponse,
  LongevityEstimationResult,
  TreatmentRecommendationReport,
} from './types.ts';
import {
  extractJsonObject,
  getAnalysisPrompt,
  getLongevityEstimationPrompt,
  getTreatmentRecommendationPrompt,
  validateAndNormalizeAnalysisReport,
  validateAndNormalizeLongevityEstimate,
  validateAndNormalizeTreatmentRecommendations,
} from './shared/prompts.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODELS = [PRIMARY_MODEL, 'gemini-3.1-flash-lite'] as const;
const PORT = Number(process.env.PORT) || 3000;

const modelQuotaCooldownUntil = new Map<string, number>();

const getGeminiClient = (): GoogleGenAI => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'PLACEHOLDER_API_KEY') {
    throw new Error('Gemini API Key is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

interface ParsedGeminiError {
  status: number;
  message: string;
  isDailyQuota: boolean;
  retryDelaySeconds?: number;
}

const parseGeminiError = (err: unknown): ParsedGeminiError => {
  let status = 500;
  let rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');

  if (typeof err === 'object' && err !== null && 'status' in err) {
    const s = (err as { status?: unknown }).status;
    if (typeof s === 'number' && s >= 400 && s < 600) {
      status = s;
    }
  }

  let apiStatus = '';
  let apiMessage = '';
  let retryDelaySeconds: number | undefined;
  let isDailyQuota = false;

  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
        error?: {
          code?: number;
          message?: string;
          status?: string;
          details?: Array<{
            '@type'?: string;
            retryDelay?: string;
            violations?: Array<{ quotaId?: string; description?: string }>;
          }>;
        };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') status = parsed.error.code;
        if (parsed.error.status) apiStatus = parsed.error.status;
        if (parsed.error.message) apiMessage = parsed.error.message;

        for (const detail of parsed.error.details ?? []) {
          if (detail.retryDelay) {
            const match = detail.retryDelay.match(/(\d+(?:\.\d+)?)s/);
            if (match) retryDelaySeconds = Math.ceil(Number(match[1]));
          }
          for (const v of detail.violations ?? []) {
            if (v.quotaId?.includes('PerDay') || v.description?.includes('per day')) {
              isDailyQuota = true;
            }
          }
        }
      }
    } catch {
      // Ignore JSON parse errors and fall back to string inspection
    }
  }

  if (/PerDay|per day|RESOURCE_EXHAUSTED/i.test(rawMessage) && (retryDelaySeconds ?? 0) > 120) {
    isDailyQuota = true;
  }

  if (status === 429 || apiStatus === 'RESOURCE_EXHAUSTED' || /quota exceeded|RESOURCE_EXHAUSTED/i.test(rawMessage)) {
    status = 429;
    return {
      status: 429,
      isDailyQuota,
      retryDelaySeconds,
      message:
        'Gemini API quota exceeded on the current free-tier key. Upgrade to a billing-enabled API key in Settings > Secrets for higher limits, or try again later.',
    };
  }

  if (status === 403 || apiStatus === 'PERMISSION_DENIED' || /API_KEY_INVALID|API key not valid/i.test(rawMessage)) {
    status = status === 403 ? 403 : 400;
    return {
      status,
      isDailyQuota: false,
      message: 'Gemini API key is invalid or lacks permission. Please check your API key in Settings > Secrets.',
    };
  }

  if (status === 404 || apiStatus === 'NOT_FOUND') {
    return {
      status: 404,
      isDailyQuota: false,
      message: 'The requested Gemini model is currently unavailable. Please try again shortly.',
    };
  }

  if (status === 503 || apiStatus === 'UNAVAILABLE' || /high demand|UNAVAILABLE/i.test(rawMessage)) {
    return {
      status: 503,
      isDailyQuota: false,
      message: 'The AI model is temporarily experiencing high demand. Please try again in a few moments.',
    };
  }

  return {
    status,
    isDailyQuota: false,
    message: apiMessage || rawMessage,
  };
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const generateContentWithFallback = async (
  ai: GoogleGenAI,
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents']
): Promise<GenerateContentResponse> => {
  const now = Date.now();
  const activeModels = FALLBACK_MODELS.filter((m) => (modelQuotaCooldownUntil.get(m) ?? 0) <= now);
  const modelsToTry = activeModels.length > 0 ? activeModels : [...FALLBACK_MODELS];

  let lastError: unknown;

  for (const model of modelsToTry) {
    const config =
      model === PRIMARY_MODEL
        ? {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }
        : {
            responseMimeType: 'application/json',
          };

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent({
          model,
          contents,
          config,
        });
      } catch (err) {
        lastError = err;
        const parsed = parseGeminiError(err);

        if (parsed.status === 429) {
          if (parsed.isDailyQuota) {
            modelQuotaCooldownUntil.set(model, Date.now() + 15 * 60 * 1000);
            console.warn(`Model ${model} hit daily free-tier quota; switching to fallback model.`);
            break;
          }
          if (attempt === 0) {
            await sleep(800);
            continue;
          }
          break;
        }

        if (parsed.status === 503) {
          if (attempt === 0) {
            await sleep(1000);
            continue;
          }
          console.warn(`Model ${model} returned 503 high demand; switching to fallback model.`);
          break;
        }

        if (parsed.status === 404) {
          break;
        }

        throw err;
      }
    }
  }

  throw lastError;
};

const STREAM_FIELD_LABELS: Record<string, string> = {
  estimatedFacialAge: 'Visual Age Estimate',
  AIAestheticsScore: 'Aesthetic Score',
  assessment: 'Youthfulness Assessment',
  visualYouthfulnessIndex: 'Youthfulness Index',
  skinLuminosityRadiance: 'Skin Radiance',
  overallWrinkleProminenceIndex: 'Wrinkle Prominence',
  visualDescription: 'Line & Contour Detail',
  visibleSkinLaxityScore: 'Skin Firmness',
  overallPigmentationUniformityScore: 'Pigment Uniformity',
  sunspotsLentigines: 'Pigmentation Check',
  overallSkinTextureSmoothnessScore: 'Texture Smoothness',
  poreVisibility: 'Pore Refinement',
  surfaceRoughnessIndex: 'Surface Smoothness',
  overallVisibleRednessIndex: 'Redness Index',
  estimatedFitzpatrickType: 'Fitzpatrick Skin Type',
  observedPhotoagingLevel: 'Photoaging Assessment',
  eyeColor: 'Eye Profile',
  generalFaceShape: 'Facial Structure',
  darkCirclesOverview: 'Under-Eye Evaluation',
  facialLesionsOrRashes: 'Facial Lesions & Rashes',
  serviceName: 'Treatment Match',
  expectedOutcome: 'Expected Outcome',
  overallStrategy: 'Consultation Plan',
};

const createLiveSnippetExtractor = (onSnippet: (label: string, text: string) => void) => {
  let buffer = '';
  const seen = new Set<string>();
  const pairRegex = /"([a-zA-Z0-9_]+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;

  return (chunk: string) => {
    buffer += chunk;
    pairRegex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pairRegex.exec(buffer)) !== null) {
      const [, key, rawVal] = match;
      const label = STREAM_FIELD_LABELS[key];
      if (!label) continue;

      const decoded = rawVal
        .replace(/\\"/g, '"')
        .replace(/\\n/g, ' ')
        .replace(/\\\\/g, '\\')
        .replace(/\s+/g, ' ')
        .trim();

      if (
        !decoded ||
        decoded.length < 3 ||
        /^(none observed|n\/a|not enough visual information|minimal shadowing|no clear)/i.test(decoded)
      ) {
        continue;
      }

      const dedupeKey = `${key}:${decoded}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const clipped = decoded.length > 115 ? `${decoded.slice(0, 112).trimEnd()}...` : decoded;
      onSnippet(label, clipped);
    }
  };
};

const streamContentWithFallback = async (
  ai: GoogleGenAI,
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'],
  onChunk: (chunkText: string) => void,
  onStatus: (statusText: string) => void
): Promise<string> => {
  const now = Date.now();
  const activeModels = FALLBACK_MODELS.filter((m) => (modelQuotaCooldownUntil.get(m) ?? 0) <= now);
  const modelsToTry = activeModels.length > 0 ? activeModels : [...FALLBACK_MODELS];

  let lastError: unknown;

  for (const model of modelsToTry) {
    const config =
      model === PRIMARY_MODEL
        ? {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }
        : {
            responseMimeType: 'application/json',
          };

    for (let attempt = 0; attempt < 2; attempt++) {
      let accumulated = '';
      try {
        onStatus(`Analyzing with ${model}...`);
        const stream = await ai.models.generateContentStream({
          model,
          contents,
          config,
        });

        for await (const chunk of stream) {
          const text = chunk.text;
          if (text) {
            accumulated += text;
            onChunk(text);
          }
        }

        if (!accumulated.trim()) {
          throw new Error('Empty response received from Gemini API.');
        }
        return accumulated;
      } catch (err) {
        lastError = err;
        const parsed = parseGeminiError(err);

        if (accumulated.trim().length > 0) {
          throw err;
        }

        if (parsed.status === 429) {
          if (parsed.isDailyQuota) {
            modelQuotaCooldownUntil.set(model, Date.now() + 15 * 60 * 1000);
            console.warn(`Model ${model} hit daily free-tier quota; switching to fallback model.`);
            onStatus('Primary model quota reached, switching to backup model...');
            break;
          }
          if (attempt === 0) {
            await sleep(800);
            continue;
          }
          break;
        }

        if (parsed.status === 503) {
          if (attempt === 0) {
            await sleep(1000);
            continue;
          }
          console.warn(`Model ${model} returned 503 high demand; switching to fallback model.`);
          onStatus('Primary model busy, switching to backup model...');
          break;
        }

        if (parsed.status === 404) {
          break;
        }

        throw err;
      }
    }
  }

  throw lastError;
};

const DEFAULT_LM_STUDIO_URL = (process.env.LM_STUDIO_URL || 'http://127.0.0.1:1234').replace(/\/+$/, '');
const LM_STUDIO_TIMEOUT_MS = 300000;

const normalizeLmStudioUrl = (rawUrl?: unknown): string => {
  const candidate = typeof rawUrl === 'string' && rawUrl.trim() ? rawUrl.trim() : DEFAULT_LM_STUDIO_URL;
  const withScheme = /^https?:\/\//i.test(candidate) ? candidate : `http://${candidate}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Invalid LM Studio server URL. Example: http://127.0.0.1:1234');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('LM Studio URL must use http:// or https://');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
};

const isLocalHostUrl = (urlStr: string): boolean => {
  try {
    const host = new URL(urlStr).hostname.toLowerCase();
    return (
      host === '127.0.0.1' ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    );
  } catch {
    return false;
  }
};

const formatLmStudioConnectionError = (err: unknown, baseUrl: string): string => {
  const raw = err instanceof Error ? err.message : String(err ?? 'Connection failed');
  if (/ECONNREFUSED|ENOTFOUND|ECONNRESET|fetch failed|TimeoutError|abort/i.test(raw)) {
    const localNote = isLocalHostUrl(baseUrl)
      ? ` Make sure LM Studio's Local Server is running on ${baseUrl} (if you are viewing this in the cloud preview rather than on your own PC, download and run this app locally with "npm run dev" or expose LM Studio via an https:// tunnel).`
      : '';
    return `Could not reach LM Studio at ${baseUrl}.${localNote}`;
  }
  return raw;
};

const fetchLmStudioModels = async (baseUrl: string): Promise<string[]> => {
  const res = await fetch(`${baseUrl}/v1/models`, {
    method: 'GET',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`LM Studio returned HTTP ${res.status} from /v1/models`);
  }
  const data = (await res.json()) as { data?: Array<{ id?: string }> };
  return (data.data ?? []).map((m) => m.id).filter((id): id is string => typeof id === 'string' && id.length > 0);
};

type LmStudioMessageContent =
  | string
  | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>;

const callLmStudioChatCompletion = async (
  baseUrl: string,
  model: string | undefined,
  content: LmStudioMessageContent
): Promise<string> => {
  let targetModel = typeof model === 'string' ? model.trim() : '';
  if (!targetModel) {
    const models = await fetchLmStudioModels(baseUrl);
    if (models.length === 0) {
      throw new Error(
        'No model is currently loaded in LM Studio. Load a vision-capable MedGemma model in LM Studio first.'
      );
    }
    targetModel = models[0];
  }

  const res = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: targetModel,
      temperature: 0.2,
      messages: [{ role: 'user', content }],
    }),
    signal: AbortSignal.timeout(LM_STUDIO_TIMEOUT_MS),
  });

  const rawBody = await res.text();
  if (!res.ok) {
    let detail = rawBody;
    try {
      const parsed = JSON.parse(rawBody) as { error?: { message?: string } | string };
      if (typeof parsed.error === 'string') detail = parsed.error;
      else if (parsed.error?.message) detail = parsed.error.message;
    } catch {
      // keep rawBody
    }
    throw new Error(`LM Studio error (${res.status}): ${detail}`);
  }

  const data = JSON.parse(rawBody) as {
    choices?: Array<{
      message?: {
        content?: string | Array<{ type?: string; text?: string }>;
      };
    }>;
  };

  const msgContent = data.choices?.[0]?.message?.content;
  if (typeof msgContent === 'string') {
    return msgContent;
  }
  if (Array.isArray(msgContent)) {
    return msgContent
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('\n')
      .trim();
  }
  throw new Error('Empty response received from LM Studio.');
};

const streamLmStudioChatCompletion = async (
  baseUrl: string,
  model: string | undefined,
  content: LmStudioMessageContent,
  onChunk: (chunkText: string) => void,
  onStatus: (statusText: string) => void
): Promise<string> => {
  let targetModel = typeof model === 'string' ? model.trim() : '';
  if (!targetModel) {
    onStatus('Checking loaded models in LM Studio...');
    const models = await fetchLmStudioModels(baseUrl);
    if (models.length === 0) {
      throw new Error(
        'No model is currently loaded in LM Studio. Load a vision-capable MedGemma model in LM Studio first.'
      );
    }
    targetModel = models[0];
  }

  onStatus(`Streaming from local model (${targetModel})...`);
  const res = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: targetModel,
      temperature: 0.2,
      stream: true,
      messages: [{ role: 'user', content }],
    }),
    signal: AbortSignal.timeout(LM_STUDIO_TIMEOUT_MS),
  });

  if (!res.ok || !res.body) {
    const rawBody = await res.text().catch(() => '');
    let detail = rawBody;
    try {
      const parsed = JSON.parse(rawBody) as { error?: { message?: string } | string };
      if (typeof parsed.error === 'string') detail = parsed.error;
      else if (parsed.error?.message) detail = parsed.error.message;
    } catch {
      // keep rawBody
    }
    throw new Error(`LM Studio error (${res.status}): ${detail || 'No stream body returned'}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let sseBuffer = '';
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    sseBuffer += decoder.decode(value, { stream: true });

    let lineEnd = sseBuffer.indexOf('\n');
    while (lineEnd !== -1) {
      const line = sseBuffer.slice(0, lineEnd).trim();
      sseBuffer = sseBuffer.slice(lineEnd + 1);
      if (line.startsWith('data:')) {
        const payload = line.slice(5).trim();
        if (payload && payload !== '[DONE]') {
          try {
            const parsed = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
            };
            const piece =
              parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '';
            if (piece) {
              accumulated += piece;
              onChunk(piece);
            }
          } catch {
            // ignore partial SSE JSON frames
          }
        }
      }
      lineEnd = sseBuffer.indexOf('\n');
    }
  }

  if (!accumulated.trim()) {
    throw new Error('Empty response received from LM Studio.');
  }
  return accumulated;
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.post('/api/lmstudio/models', async (req: Request, res: Response) => {
    let baseUrl = DEFAULT_LM_STUDIO_URL;
    try {
      baseUrl = normalizeLmStudioUrl(req.body?.baseUrl);
      const models = await fetchLmStudioModels(baseUrl);
      res.json({ models, resolvedUrl: baseUrl });
    } catch (error) {
      res.status(502).json({ error: formatLmStudioConnectionError(error, baseUrl) });
    }
  });

  const initSse = (res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 5000);

    const close = () => {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    };

    res.on('close', () => clearInterval(heartbeat));

    return {
      sendEvent,
      close,
    };
  };

  app.post('/api/analyze-face', async (req: Request, res: Response) => {
    const { imageBase64, aiProvider, lmStudioUrl, lmStudioModel, stream } = req.body ?? {};
    if (typeof imageBase64 !== 'string' || imageBase64.trim().length === 0) {
      res.status(400).json({ error: 'A valid base64 facial image is required.' });
      return;
    }

    const cleanBase64 = imageBase64.includes(',')
      ? imageBase64.slice(imageBase64.indexOf(',') + 1).trim()
      : imageBase64.trim();

    if (stream === true) {
      const sse = initSse(res);
      sse.sendEvent({ type: 'status', label: 'AI Vision', text: 'Connecting to facial analysis engine...' });
      const extractSnippet = createLiveSnippetExtractor((label, text) =>
        sse.sendEvent({ type: 'snippet', label, text })
      );

      if (aiProvider === 'lmstudio') {
        let baseUrl = DEFAULT_LM_STUDIO_URL;
        try {
          baseUrl = normalizeLmStudioUrl(lmStudioUrl);
          const responseText = await streamLmStudioChatCompletion(
            baseUrl,
            lmStudioModel,
            [
              { type: 'text', text: getAnalysisPrompt() },
              { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${cleanBase64}` } },
            ],
            extractSnippet,
            (text) => sse.sendEvent({ type: 'status', label: 'Local AI', text })
          );

          const jsonStr = extractJsonObject(responseText);
          const parsedData = JSON.parse(jsonStr) as GeminiApiResponse;
          if (parsedData.error) {
            sse.sendEvent({ type: 'error', error: parsedData.error });
            sse.close();
            return;
          }
          const validated = validateAndNormalizeAnalysisReport(parsedData, true);
          sse.sendEvent({ type: 'result', data: validated });
        } catch (error) {
          const message = formatLmStudioConnectionError(error, baseUrl);
          console.warn('LM Studio stream error in /api/analyze-face:', message);
          sse.sendEvent({ type: 'error', error: `Failed to analyze image via LM Studio: ${message}` });
        } finally {
          sse.close();
        }
        return;
      }

      try {
        const ai = getGeminiClient();
        const imagePart = {
          inlineData: {
            mimeType: 'image/jpeg',
            data: cleanBase64,
          },
        };
        const textPart = {
          text: getAnalysisPrompt(),
        };

        const responseText = await streamContentWithFallback(
          ai,
          { parts: [imagePart, textPart] },
          extractSnippet,
          (text) => sse.sendEvent({ type: 'status', label: 'Cloud AI', text })
        );

        const jsonStr = extractJsonObject(responseText);
        const parsedData = JSON.parse(jsonStr) as GeminiApiResponse;

        if (parsedData.error) {
          sse.sendEvent({ type: 'error', error: parsedData.error });
          sse.close();
          return;
        }

        const validated = validateAndNormalizeAnalysisReport(parsedData, false);
        sse.sendEvent({ type: 'result', data: validated });
      } catch (error) {
        const parsed = parseGeminiError(error);
        if (parsed.status === 429) {
          console.warn('Quota exhausted in /api/analyze-face:', parsed.message);
        } else {
          console.error('Error in /api/analyze-face:', parsed.message);
        }
        sse.sendEvent({ type: 'error', error: `Failed to analyze image: ${parsed.message}` });
      } finally {
        sse.close();
      }
      return;
    }

    if (aiProvider === 'lmstudio') {
      let baseUrl = DEFAULT_LM_STUDIO_URL;
      try {
        baseUrl = normalizeLmStudioUrl(lmStudioUrl);
        const responseText = await callLmStudioChatCompletion(baseUrl, lmStudioModel, [
          { type: 'text', text: getAnalysisPrompt() },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${cleanBase64}` } },
        ]);

        const jsonStr = extractJsonObject(responseText);
        const parsedData = JSON.parse(jsonStr) as GeminiApiResponse;

        if (parsedData.error) {
          res.status(400).json({ error: parsedData.error });
          return;
        }

        const validated = validateAndNormalizeAnalysisReport(parsedData, true);
        res.json(validated);
      } catch (error) {
        const message = formatLmStudioConnectionError(error, baseUrl);
        console.warn('LM Studio error in /api/analyze-face:', message);
        res.status(502).json({ error: `Failed to analyze image via LM Studio: ${message}` });
      }
      return;
    }

    try {
      const ai = getGeminiClient();

      const imagePart = {
        inlineData: {
          mimeType: 'image/jpeg',
          data: cleanBase64,
        },
      };

      const textPart = {
        text: getAnalysisPrompt(),
      };

      const response = await generateContentWithFallback(ai, { parts: [imagePart, textPart] });

      const responseText = response.text;
      if (!responseText) {
        throw new Error('Empty response received from Gemini API.');
      }

      const jsonStr = extractJsonObject(responseText);
      const parsedData = JSON.parse(jsonStr) as GeminiApiResponse;

      if (parsedData.error) {
        res.status(400).json({ error: parsedData.error });
        return;
      }

      const validated = validateAndNormalizeAnalysisReport(parsedData, false);
      res.json(validated);
    } catch (error) {
      const parsed = parseGeminiError(error);
      if (parsed.status === 429) {
        console.warn('Quota exhausted in /api/analyze-face:', parsed.message);
      } else {
        console.error('Error in /api/analyze-face:', parsed.message);
      }
      res.status(parsed.status).json({ error: `Failed to analyze image: ${parsed.message}` });
    }
  });

  app.post('/api/treatment-recommendations', async (req: Request, res: Response) => {
    const { analysisReport, aiProvider, lmStudioUrl, lmStudioModel, stream } = req.body ?? {};
    if (typeof analysisReport !== 'object' || analysisReport === null || Array.isArray(analysisReport)) {
      res.status(400).json({ error: 'Facial analysis report is required to get treatment recommendations.' });
      return;
    }

    if (stream === true) {
      const sse = initSse(res);
      sse.sendEvent({ type: 'status', label: 'Aesthetic Planner', text: 'Matching treatments to your analysis...' });
      const extractSnippet = createLiveSnippetExtractor((label, text) =>
        sse.sendEvent({ type: 'snippet', label, text })
      );
      const prompt = getTreatmentRecommendationPrompt(analysisReport as AnalysisReport);

      if (aiProvider === 'lmstudio') {
        let baseUrl = DEFAULT_LM_STUDIO_URL;
        try {
          baseUrl = normalizeLmStudioUrl(lmStudioUrl);
          const responseText = await streamLmStudioChatCompletion(
            baseUrl,
            lmStudioModel,
            prompt,
            extractSnippet,
            (text) => sse.sendEvent({ type: 'status', label: 'Local AI', text })
          );

          const jsonStr = extractJsonObject(responseText);
          const parsedData = JSON.parse(jsonStr) as TreatmentRecommendationReport;

          if (parsedData.error) {
            sse.sendEvent({ type: 'error', error: parsedData.error });
            sse.close();
            return;
          }

          const validated = validateAndNormalizeTreatmentRecommendations(parsedData, analysisReport as AnalysisReport);
          sse.sendEvent({ type: 'result', data: validated });
        } catch (error) {
          const message = formatLmStudioConnectionError(error, baseUrl);
          console.warn('LM Studio stream error in /api/treatment-recommendations:', message);
          sse.sendEvent({ type: 'error', error: `Failed to get treatment recommendations via LM Studio: ${message}` });
        } finally {
          sse.close();
        }
        return;
      }

      try {
        const ai = getGeminiClient();
        const responseText = await streamContentWithFallback(
          ai,
          prompt,
          extractSnippet,
          (text) => sse.sendEvent({ type: 'status', label: 'Cloud AI', text })
        );

        const jsonStr = extractJsonObject(responseText);
        const parsedData = JSON.parse(jsonStr) as TreatmentRecommendationReport;

        if (parsedData.error) {
          sse.sendEvent({ type: 'error', error: parsedData.error });
          sse.close();
          return;
        }

        const validated = validateAndNormalizeTreatmentRecommendations(parsedData, analysisReport as AnalysisReport);
        sse.sendEvent({ type: 'result', data: validated });
      } catch (error) {
        const parsed = parseGeminiError(error);
        if (parsed.status === 429) {
          console.warn('Quota exhausted in /api/treatment-recommendations:', parsed.message);
        } else {
          console.error('Error in /api/treatment-recommendations:', parsed.message);
        }
        sse.sendEvent({ type: 'error', error: `Failed to get treatment recommendations: ${parsed.message}` });
      } finally {
        sse.close();
      }
      return;
    }

    if (aiProvider === 'lmstudio') {
      let baseUrl = DEFAULT_LM_STUDIO_URL;
      try {
        baseUrl = normalizeLmStudioUrl(lmStudioUrl);
        const prompt = getTreatmentRecommendationPrompt(analysisReport as AnalysisReport);
        const responseText = await callLmStudioChatCompletion(baseUrl, lmStudioModel, prompt);

        const jsonStr = extractJsonObject(responseText);
        const parsedData = JSON.parse(jsonStr) as TreatmentRecommendationReport;

        if (parsedData.error) {
          res.status(400).json({ error: parsedData.error });
          return;
        }

        const validated = validateAndNormalizeTreatmentRecommendations(parsedData, analysisReport as AnalysisReport);
        res.json(validated);
      } catch (error) {
        const message = formatLmStudioConnectionError(error, baseUrl);
        console.warn('LM Studio error in /api/treatment-recommendations:', message);
        res.status(502).json({ error: `Failed to get treatment recommendations via LM Studio: ${message}` });
      }
      return;
    }

    try {
      const ai = getGeminiClient();
      const prompt = getTreatmentRecommendationPrompt(analysisReport as AnalysisReport);

      const response = await generateContentWithFallback(ai, prompt);

      const responseText = response.text;
      if (!responseText) {
        throw new Error('Empty response received from Gemini API.');
      }

      const jsonStr = extractJsonObject(responseText);
      const parsedData = JSON.parse(jsonStr) as TreatmentRecommendationReport;

      if (parsedData.error) {
        res.status(400).json({ error: parsedData.error });
        return;
      }

      const validated = validateAndNormalizeTreatmentRecommendations(parsedData, analysisReport as AnalysisReport);
      res.json(validated);
    } catch (error) {
      const parsed = parseGeminiError(error);
      if (parsed.status === 429) {
        console.warn('Quota exhausted in /api/treatment-recommendations:', parsed.message);
      } else {
        console.error('Error in /api/treatment-recommendations:', parsed.message);
      }
      res.status(parsed.status).json({ error: `Failed to get treatment recommendations: ${parsed.message}` });
    }
  });

  app.post('/api/estimate-longevity', async (req: Request, res: Response) => {
    const { analysisReport, aiProvider, lmStudioUrl, lmStudioModel } = req.body ?? {};
    if (typeof analysisReport !== 'object' || analysisReport === null || Array.isArray(analysisReport)) {
      res.status(400).json({ error: 'Facial analysis report is required to estimate longevity.' });
      return;
    }

    const report = analysisReport as AnalysisReport;
    const ageStr = report.overallSummary?.estimatedFacialAge || '';
    const ageMatch = ageStr.match(/(\d+)(?:-(\d+))?/);
    const facialAgeYears = ageMatch
      ? ageMatch[2]
        ? (parseInt(ageMatch[1], 10) + parseInt(ageMatch[2], 10)) / 2
        : parseInt(ageMatch[1], 10)
      : null;

    const prompt = getLongevityEstimationPrompt(report);

    if (aiProvider === 'lmstudio') {
      let baseUrl = DEFAULT_LM_STUDIO_URL;
      try {
        baseUrl = normalizeLmStudioUrl(lmStudioUrl);
        const responseText = await callLmStudioChatCompletion(baseUrl, lmStudioModel, prompt);
        const jsonStr = extractJsonObject(responseText);
        const parsedData = JSON.parse(jsonStr) as Partial<LongevityEstimationResult>;
        const validated = validateAndNormalizeLongevityEstimate(parsedData, facialAgeYears);
        res.json(validated);
      } catch (error) {
        const message = formatLmStudioConnectionError(error, baseUrl);
        console.warn('LM Studio error in /api/estimate-longevity:', message);
        res.status(502).json({ error: `Failed to estimate longevity via LM Studio: ${message}` });
      }
      return;
    }

    try {
      const ai = getGeminiClient();
      const response = await generateContentWithFallback(ai, prompt);
      const responseText = response.text;
      if (!responseText) {
        throw new Error('Empty response received from Gemini API.');
      }

      const jsonStr = extractJsonObject(responseText);
      const parsedData = JSON.parse(jsonStr) as Partial<LongevityEstimationResult>;
      const validated = validateAndNormalizeLongevityEstimate(parsedData, facialAgeYears);
      res.json(validated);
    } catch (error) {
      const parsed = parseGeminiError(error);
      res.status(parsed.status).json({ error: `Failed to estimate longevity: ${parsed.message}` });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
