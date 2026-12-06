import { AnalysisReport, TreatmentRecommendationReport } from '../types';

export type AiProvider = 'gemini' | 'lmstudio';

export interface AiProviderConfig {
  aiProvider?: AiProvider;
  lmStudioUrl?: string;
  lmStudioModel?: string;
}

const REQUEST_TIMEOUT_MS = 120000;

async function fetchWithTimeout(url: string, body: unknown, timeoutMs: number = REQUEST_TIMEOUT_MS): Promise<Response> {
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
      throw new Error('The request timed out while waiting for the analysis server. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export const fetchLmStudioModels = async (
  baseUrl: string
): Promise<{ models: string[]; resolvedUrl: string }> => {
  const response = await fetchWithTimeout('/api/lmstudio/models', { baseUrl }, 12000);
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
  config?: AiProviderConfig
): Promise<AnalysisReport> => {
  try {
    const response = await fetchWithTimeout('/api/analyze-face', {
      imageBase64,
      aiProvider: config?.aiProvider ?? 'gemini',
      lmStudioUrl: config?.lmStudioUrl,
      lmStudioModel: config?.lmStudioModel,
    });
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMessage = data?.error || `Server returned status ${response.status}`;
      throw new Error(errorMessage);
    }

    if (data?.error) {
      throw new Error(data.error);
    }

    return data as AnalysisReport;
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
  config?: AiProviderConfig
): Promise<TreatmentRecommendationReport> => {
  if (!analysisReport) {
    throw new Error('Facial analysis report is required to get treatment recommendations.');
  }

  try {
    const response = await fetchWithTimeout('/api/treatment-recommendations', {
      analysisReport,
      aiProvider: config?.aiProvider ?? 'gemini',
      lmStudioUrl: config?.lmStudioUrl,
      lmStudioModel: config?.lmStudioModel,
    });
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMessage = data?.error || `Server returned status ${response.status}`;
      throw new Error(errorMessage);
    }

    if (data?.error) {
      throw new Error(data.error);
    }

    return data as TreatmentRecommendationReport;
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