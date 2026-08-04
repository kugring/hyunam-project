import { OAuthHttpClient } from './oauth-http-client';

describe('OAuthHttpClient', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('form credential을 URL이 아닌 body로 보내고 JSON을 파싱한다', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('{"access_token":"token"}', { status: 200 }));
    const client = new OAuthHttpClient();
    const form = new URLSearchParams({ code: 'secret-code' });

    await expect(
      client.request({ url: 'https://provider.example/token', method: 'POST', form }),
    ).resolves.toEqual({ status: 200, body: { access_token: 'token' } });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://provider.example/token',
      expect.objectContaining({
        method: 'POST',
        body: 'code=secret-code',
        redirect: 'error',
        headers: expect.objectContaining({
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
        }),
      }),
    );
  });

  it('빈 응답은 null body로 반환한다', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));

    await expect(
      new OAuthHttpClient().request({ url: 'https://provider.example/profile', method: 'GET' }),
    ).resolves.toEqual({ status: 204, body: null });
  });

  it('JSON이 아니면 provider 본문을 포함하지 않은 오류로 거부한다', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('credential=do-not-reflect', { status: 502 }));

    await expect(
      new OAuthHttpClient().request({ url: 'https://provider.example/token', method: 'POST' }),
    ).rejects.toThrow('OAUTH_RESPONSE_INVALID_JSON');
  });

  it('1 MiB를 넘는 JSON 응답을 파싱 전에 거부한다', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(`"${'a'.repeat(1024 * 1024)}"`, { status: 200 }));

    await expect(
      new OAuthHttpClient().request({ url: 'https://provider.example/profile', method: 'GET' }),
    ).rejects.toThrow('OAUTH_RESPONSE_TOO_LARGE');
  });
});
