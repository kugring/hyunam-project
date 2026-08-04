import { Injectable } from '@nestjs/common';

const OAUTH_HTTP_TIMEOUT_MILLISECONDS = 5_000;
const OAUTH_JSON_MAX_BYTES = 1024 * 1024;

export interface OAuthHttpRequest {
  url: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  form?: URLSearchParams;
}

export interface OAuthHttpResponse {
  status: number;
  body: unknown;
}

@Injectable()
export class OAuthHttpClient {
  async request(request: OAuthHttpRequest): Promise<OAuthHttpResponse> {
    const response = await fetch(request.url, {
      method: request.method,
      headers: {
        Accept: 'application/json',
        ...(request.form === undefined
          ? {}
          : { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' }),
        ...request.headers,
      },
      body: request.form?.toString(),
      redirect: 'error',
      signal: AbortSignal.timeout(OAUTH_HTTP_TIMEOUT_MILLISECONDS),
    });
    const responseText = await this.readLimitedBody(response);

    if (responseText.length === 0) {
      return { status: response.status, body: null };
    }

    try {
      return { status: response.status, body: JSON.parse(responseText) as unknown };
    } catch {
      throw new Error('OAUTH_RESPONSE_INVALID_JSON');
    }
  }

  private async readLimitedBody(response: Response): Promise<string> {
    const declaredLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > OAUTH_JSON_MAX_BYTES) {
      throw new Error('OAUTH_RESPONSE_TOO_LARGE');
    }
    if (response.body === null) return '';

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    let chunk = await reader.read();
    while (!chunk.done) {
      totalBytes += chunk.value.byteLength;
      if (totalBytes > OAUTH_JSON_MAX_BYTES) {
        await reader.cancel();
        throw new Error('OAUTH_RESPONSE_TOO_LARGE');
      }
      chunks.push(chunk.value);
      chunk = await reader.read();
    }

    return Buffer.concat(chunks, totalBytes).toString('utf8');
  }
}
