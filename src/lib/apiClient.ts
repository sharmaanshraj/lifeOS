export interface SafeApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  rawText: string;
  isNonJson: boolean;
  errorCode?: string;
  errorMessage?: string;
}

function looksLikeHtmlOrPlainTextError(text: string): boolean {
  const trimmed = text.trim().toLowerCase();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<body') ||
    trimmed.startsWith('the page ') ||
    (!trimmed.startsWith('{') && !trimmed.startsWith('['))
  );
}

export async function safeFetchJson<T>(
  url: string,
  options?: RequestInit
): Promise<SafeApiResult<T>> {
  try {
    const headers = new Headers(options?.headers);
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (options?.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const rawText = await response.text();
    const trimmed = rawText.trim();

    if (!trimmed) {
      return {
        ok: false,
        status: response.status,
        data: null,
        rawText,
        isNonJson: true,
        errorCode: 'EMPTY_RESPONSE',
        errorMessage: `Server returned an empty response (HTTP ${response.status}).`,
      };
    }

    const expectsJson =
      contentType.includes('application/json') ||
      trimmed.startsWith('{') ||
      trimmed.startsWith('[');

    if (!expectsJson || looksLikeHtmlOrPlainTextError(trimmed)) {
      return {
        ok: false,
        status: response.status,
        data: null,
        rawText,
        isNonJson: true,
        errorCode: 'NON_JSON_RESPONSE',
        errorMessage: `Backend endpoint returned a non-JSON response (HTTP ${response.status}).`,
      };
    }

    let parsed: T & { error?: string; message?: string };
    try {
      parsed = JSON.parse(trimmed) as T & { error?: string; message?: string };
    } catch {
      return {
        ok: false,
        status: response.status,
        data: null,
        rawText,
        isNonJson: true,
        errorCode: 'INVALID_JSON',
        errorMessage: `Server returned malformed JSON (HTTP ${response.status}).`,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: parsed,
        rawText,
        isNonJson: false,
        errorCode: parsed?.error || `HTTP_${response.status}`,
        errorMessage: parsed?.message || `Request failed with status ${response.status}.`,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: parsed,
      rawText,
      isNonJson: false,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      rawText: '',
      isNonJson: true,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : 'Unable to reach the backend server.',
    };
  }
}

export interface HealthApiResponse {
  status: string;
  geminiConfigured: boolean;
  model: string;
}

export async function checkApiHealthWithRetry(): Promise<SafeApiResult<HealthApiResponse>> {
  const first = await safeFetchJson<HealthApiResponse>('/api/health', { method: 'GET' });
  if (first.ok) {
    return first;
  }
  // Brief retry in case backend server was still finishing startup
  await new Promise((resolve) => setTimeout(resolve, 600));
  return safeFetchJson<HealthApiResponse>('/api/health', { method: 'GET' });
}
