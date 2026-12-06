import { AnalysisReport, LongevityEstimationResult, TreatmentRecommendationReport } from '../types';

export type AiProvider = 'gemini' | 'lmstudio';

export interface AiProviderConfig {
  aiProvider?: AiProvider;
  lmStudioUrl?: string;
  lmStudioModel?: string;
}

export interface AiProgressUpdate {
  label: string;
  text: string;
  isSnippet: boolean;
}

const SHORT_REQUEST_TIMEOUT_MS = 12000;
const LONGEVITY_REQUEST_TIMEOUT_MS = 45000;
const STREAM_INACTIVITY_TIMEOUT_MS = 90000;

async function fetchWithTimeout(url: string, body: unknown, timeoutMs: number = SHORT_REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The request timed out while waiting for the server. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function postSseStream<T>(
  url: string,
  body: Record<string, unknown>,
  onProgress?: (update: AiProgressUpdate) => void
): Promise<T> {
  const controller = new AbortController();
  let inactivityTimer = 0;

  const resetTimer = () => {
    window.clearTimeout(inactivityTimer);
    inactivityTimer = window.setTimeout(() => controller.abort(), STREAM_INACTIVITY_TIMEOUT_MS);
  };

  resetTimer();

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ ...body, stream: true }),
      signal: controller.signal,
    });

    resetTimer();

    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.includes('text/event-stream') || !response.body) {
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || `Server returned status ${response.status}`);
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      return data as T;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalResult: T | undefined;

    const processEventBlock = (block: string) => {
      const dataLines = block
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim());

      if (dataLines.length === 0) return;

      const payloadStr = dataLines.join('\n');
      let evt: { type?: string; label?: string; text?: string; data?: T; error?: string };
      try {
        evt = JSON.parse(payloadStr);
      } catch {
        return;
      }

      if (evt.type === 'status' && evt.text) {
        onProgress?.({ label: evt.label || 'AI Status', text: evt.text, isSnippet: false });
      } else if (evt.type === 'snippet' && evt.text) {
        onProgress?.({ label: evt.label || 'AI Observation', text: evt.text, isSnippet: true });
      } else if (evt.type === 'error') {
        throw new Error(evt.error || 'Analysis stream failed.');
      } else if (evt.type === 'result') {
        finalResult = evt.data;
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      resetTimer();
      buffer += decoder.decode(value, { stream: true });

      let sepIndex = buffer.search(/\r?\n\r?\n/);
      while (sepIndex !== -1) {
        const block = buffer.slice(0, sepIndex);
        const matchLen = buffer.slice(sepIndex).match(/^\r?\n\r?\n/)?.[0].length ?? 2;
        buffer = buffer.slice(sepIndex + matchLen);
        processEventBlock(block);
        sepIndex = buffer.search(/\r?\n\r?\n/);
      }
    }

    if (buffer.trim()) {
      processEventBlock(buffer);
    }

    if (finalResult === undefined) {
      throw new Error('The analysis stream ended before a complete report was received. Please try again.');
    }

    return finalResult;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The analysis stream paused for too long without a response. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(inactivityTimer);
  }
}

export const fetchLmStudioModels = async (
  baseUrl: string
): Promise<{ models: string[]; resolvedUrl: string }> => {
  const response = await fetchWithTimeout('/api/lmstudio/models', { baseUrl }, SHORT_REQUEST_TIMEOUT_MS);
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.error || `Server returned status ${response.status}`);
  }
  return {
    models: Array.isArray(data?.models) ? data.models : [],
    resolvedUrl: typeof data?.resolvedUrl === 'string' ? data.resolvedUrl : baseUrl,
  };
};

export const analyzeFace = async (
  imageBase64: string,
  config?: AiProviderConfig,
  onProgress?: (update: AiProgressUpdate) => void
): Promise<AnalysisReport> => {
  try {
    return await postSseStream<AnalysisReport>(
      '/api/analyze-face',
      {
        imageBase64,
        aiProvider: config?.aiProvider ?? 'gemini',
        lmStudioUrl: config?.lmStudioUrl,
        lmStudioModel: config?.lmStudioModel,
      },
      onProgress
    );
  } catch (error) {
    console.warn('Facial analysis API call failed:', error instanceof Error ? error.message : error);
    if (error instanceof Error) {
      throw new Error(
        error.message.startsWith('Failed to analyze image')
          ? error.message
          : `Failed to analyze image: ${error.message}`
      );
    }
    throw new Error('Failed to analyze image due to an unknown error.');
  }
};

export const getTreatmentRecommendations = async (
  analysisReport: AnalysisReport,
  config?: AiProviderConfig,
  onProgress?: (update: AiProgressUpdate) => void
): Promise<TreatmentRecommendationReport> => {
  if (!analysisReport) {
    throw new Error('Facial analysis report is required to get treatment recommendations.');
  }

  try {
    return await postSseStream<TreatmentRecommendationReport>(
      '/api/treatment-recommendations',
      {
        analysisReport,
        aiProvider: config?.aiProvider ?? 'gemini',
        lmStudioUrl: config?.lmStudioUrl,
        lmStudioModel: config?.lmStudioModel,
      },
      onProgress
    );
  } catch (error) {
    console.warn('Treatment recommendations API call failed:', error instanceof Error ? error.message : error);
    if (error instanceof Error) {
      throw new Error(
        error.message.startsWith('Failed to get treatment recommendations')
          ? error.message
          : `Failed to get treatment recommendations: ${error.message}`
      );
    }
    throw new Error('Failed to get treatment recommendations due to an unknown error.');
  }
};

export const estimateLongevity = async (
  analysisReport: AnalysisReport,
  config?: AiProviderConfig
): Promise<LongevityEstimationResult> => {
  const response = await fetchWithTimeout(
    '/api/estimate-longevity',
    {
      analysisReport,
      aiProvider: config?.aiProvider ?? 'gemini',
      lmStudioUrl: config?.lmStudioUrl,
      lmStudioModel: config?.lmStudioModel,
    },
    LONGEVITY_REQUEST_TIMEOUT_MS
  );
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `Longevity query failed with status ${response.status}`);
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data as LongevityEstimationResult;
};