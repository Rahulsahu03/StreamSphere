import crypto from 'crypto';
import { config } from '../config';
import { logger } from './logger';

async function fetchWithTimeoutAndRetry(
  url: string,
  options: RequestInit,
  timeoutMs = 5000,
  maxRetries = 2
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok || res.status < 500) return res;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }
    if (attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
    }
  }
  throw lastError;
}

/**
 * Clearly labeled Sandbox Payment Provider Adapter (never processes real payments).
 */
export const sandboxPaymentAdapter = {
  providerName: 'sandbox-payments-mock',
  async createSandboxCheckout(userId: string, planId: string, amountCents: number, paymentMethodToken: string) {
    if (paymentMethodToken === 'fail_card') {
      return { success: false, error: 'Sandbox card declined (simulated)' };
    }
    return {
      success: true,
      transactionId: `sbx_tx_${crypto.randomUUID().slice(0, 12)}`,
      externalSubId: `sbx_sub_${userId.slice(0, 8)}_${planId.slice(0, 8)}_${Date.now()}`,
      amountCents,
      currency: 'USD',
      mode: 'SANDBOX_MOCK',
    };
  },
};

/**
 * Clearly labeled CDN Signed URL Mock (wraps Gateway URLs with HMAC signature).
 */
export const cdnSignedUrlMock = {
  providerName: 'cdn-signed-url-mock',
  signGatewayPath(gatewayPath: string, expiresAtUnix: number): string {
    const sig = crypto
      .createHmac('sha256', config.cdnSigningSecret)
      .update(`${gatewayPath}:${expiresAtUnix}`)
      .digest('hex')
      .slice(0, 16);
    const sep = gatewayPath.includes('?') ? '&' : '?';
    return `${gatewayPath}${sep}cdnExp=${expiresAtUnix}&cdnSig=${sig}`;
  },
};

/**
 * Clearly labeled Sandbox Email Adapter (logs structured sandbox delivery instead of SMTP).
 */
export const sandboxEmailAdapter = {
  providerName: 'sandbox-email-mock',
  async sendEmail(to: string, subject: string, body: string) {
    logger.info('SANDBOX_EMAIL_DISPATCHED', { to, subject, preview: body.slice(0, 80) });
    return { delivered: true, mode: 'SANDBOX_MOCK', messageId: `sbx_mail_${Date.now()}` };
  },
};

/**
 * Python Media Processing Service Client
 */
export const mediaProcessingClient = {
  async processAsset(payload: {
    job_id: string;
    idempotency_key: string;
    asset_id: string;
    source_relative_path: string;
    filename: string;
    mime_type: string;
    file_size_bytes: number;
    simulate_failure?: boolean;
  }) {
    const res = await fetchWithTimeoutAndRetry(
      `${config.mediaProcessingUrl}/api/v1/process`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Service-Key': config.internalServiceSecret,
        },
        body: JSON.stringify(payload),
      },
      10000,
      1
    );
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Media processing failed (${res.status}): ${txt}`);
    }
    return res.json();
  },
};

/**
 * Python Recommendations & Analytics Service Client
 */
export const recommendationsClient = {
  async getRecommendations(payload: {
    user_id: string;
    catalog: Array<{
      id: string;
      title: string;
      category: string;
      genres: string[];
      view_count: number;
      release_year: number;
      days_since_published: number;
    }>;
    history: Array<{
      content_id: string;
      genres: string[];
      category: string;
      watched_seconds: number;
      duration_seconds: number;
      completed: boolean;
    }>;
    limit?: number;
  }) {
    const res = await fetchWithTimeoutAndRetry(
      `${config.recommendationsUrl}/api/v1/recommendations`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Service-Key': config.internalServiceSecret,
        },
        body: JSON.stringify(payload),
      },
      4000,
      1
    );
    if (!res.ok) throw new Error(`Recommendations service error: ${res.status}`);
    return res.json();
  },

  async getViewingAnalytics(history: Array<{
    content_id: string;
    genres: string[];
    category: string;
    watched_seconds: number;
    duration_seconds: number;
    completed: boolean;
  }>) {
    const res = await fetchWithTimeoutAndRetry(
      `${config.recommendationsUrl}/api/v1/analytics/viewing`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Service-Key': config.internalServiceSecret,
        },
        body: JSON.stringify({ history }),
      },
      4000,
      1
    );
    if (!res.ok) throw new Error(`Analytics service error: ${res.status}`);
    return res.json();
  },
};
