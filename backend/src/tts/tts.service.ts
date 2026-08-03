import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildAnnounceText, buildOrderSsml, TtsOrderInput } from './ssml.builder';

export interface TtsResult {
  text: string; // 화면 폴백 문구
  audioBase64: string | null; // MP3 base64 (크레덴셜 없거나 실패 시 null)
}

/**
 * Google Cloud TTS — SSML→MP3 (레거시 voice ko-KR-Neural2-A 이식).
 * GOOGLE_APPLICATION_CREDENTIALS가 없으면 오디오는 생략하고 텍스트만 반환 →
 * 크레덴셜 없이도 골격이 부팅·동작하고, 주문 흐름은 문구 폴백으로 진행(정책 §2.5).
 * @google-cloud/text-to-speech는 지연 로드(설치돼 있으면 사용).
 */
@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);
  private client: unknown | null = null;
  private readonly voiceName: string;
  private readonly lang: string;
  private readonly credsPath: string;

  constructor(private readonly config: ConfigService) {
    this.voiceName = this.config.get<string>('TTS_VOICE_NAME', 'ko-KR-Neural2-A');
    this.lang = this.config.get<string>('TTS_LANG', 'ko-KR');
    this.credsPath = this.config.get<string>('GOOGLE_APPLICATION_CREDENTIALS', '');
  }

  private async getClient(): Promise<any | null> {
    if (!this.credsPath) return null;
    if (this.client) return this.client;
    try {
      // 지연 import — 크레덴셜 없는 환경에서도 부팅 문제 없게.
      const mod = await import('@google-cloud/text-to-speech');
      const TextToSpeechClient = (mod as any).TextToSpeechClient ?? (mod as any).default?.TextToSpeechClient;
      this.client = new TextToSpeechClient();
      return this.client;
    } catch (e) {
      this.logger.warn(`TTS 클라이언트 초기화 실패 — 텍스트 폴백: ${(e as Error).message}`);
      return null;
    }
  }

  async generateOrderAudio(order: TtsOrderInput): Promise<TtsResult> {
    const text = buildAnnounceText(order);
    const client = await this.getClient();
    if (!client) return { text, audioBase64: null };

    try {
      const ssml = buildOrderSsml(order);
      const [response] = await client.synthesizeSpeech({
        input: { ssml },
        voice: { languageCode: this.lang, name: this.voiceName },
        audioConfig: { audioEncoding: 'MP3', pitch: 1.5, volumeGainDb: 16.0 },
      });
      const audio: Buffer | undefined = response?.audioContent as Buffer;
      return { text, audioBase64: audio ? Buffer.from(audio).toString('base64') : null };
    } catch (e) {
      this.logger.warn(`TTS 합성 실패 — 텍스트 폴백: ${(e as Error).message}`);
      return { text, audioBase64: null };
    }
  }
}
