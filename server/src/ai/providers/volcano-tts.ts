import crypto from 'node:crypto';
import { config } from '../../config/index.js';
import { logger } from '../../utils/logger.js';

/**
 * 火山引擎 语音合成（TTS）Provider
 *
 * 真实实现走 WebSocket 二进制协议（HMAC-SHA256 签名接入）。
 * 当未配置 VOLCANO_TTS_ACCESS_KEY / SECRET_KEY 时，回退到纯 Node 生成的正弦音 WAV，
 * 保证「视频 + 配音」合成链路在无 key 环境也能跑通（用于演示与自测）。
 *
 * ⚠️ 真实 WebSocket 协议（签名消息格式、二进制帧结构、voice_type 等）需在你提供
 *    Key 后在本地联调验证，沙箱无 key 仅验证 mock 兜底路径。
 */

export interface SynthOptions {
  /** 期望配音时长（秒）。真实合成按文本长度决定，这里用于 mock 占位时长 */
  durationSec?: number;
  voiceType?: string;
  speedRatio?: number;
}

export interface SynthResult {
  /** WAV 二进制（16-bit PCM） */
  buffer: Buffer;
  /** 是否走了本地 mock 兜底 */
  mocked: boolean;
  durationSec: number;
}

const SAMPLE_RATE = 24000;
const DEFAULT_VOICE = 'zh_female_qingxin';

/** 估算中文配音时长（~4 字/秒），用于 mock 占位 */
function estimateDuration(text: string): number {
  const sec = Math.ceil(text.replace(/\s/g, '').length / 4);
  return Math.min(30, Math.max(3, sec));
}

/** 纯 Node 生成一段低音量正弦音 WAV（mock 配音占位） */
function makeToneWav(durationSec: number, sampleRate = SAMPLE_RATE): Buffer {
  const numSamples = Math.floor(durationSec * sampleRate);
  const bytesPerSample = 2;
  const dataSize = numSamples * bytesPerSample;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * bytesPerSample, 28);
  buf.writeUInt16LE(bytesPerSample, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t * 4) * Math.min(1, (durationSec - t) * 4); // 淡入淡出防爆音
    const s = Math.sin(2 * Math.PI * 220 * t) * 0.05 * env;
    buf.writeInt16LE(Math.max(-1, Math.min(1, s)) * 32767, 44 + i * bytesPerSample);
  }
  return buf;
}

/** 将 PCM（16-bit mono）包装为 WAV */
function pcmToWav(pcm: Buffer, sampleRate = SAMPLE_RATE): Buffer {
  const wav = Buffer.alloc(44 + pcm.length);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + pcm.length, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(pcm.length, 40);
  pcm.copy(wav, 44);
  return wav;
}

function buildToken(appId: string, secretKey: string, cluster: string): string {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const nonce = crypto.randomBytes(8).toString('hex');
  const message = `Gateway:${appId}:${cluster}:${expires}:${nonce}`;
  return crypto.createHmac('sha256', secretKey).update(message).digest('base64');
}

/**
 * 真实 WebSocket 合成（需 Key）。返回 WAV。
 * 采用火山引擎 TTS 二进制协议：提交(JSON) + flush，接收音频帧组装。
 */
async function synthViaWebSocket(text: string, opts: SynthOptions): Promise<Buffer> {
  const appId = config.ai.volcanoTtsAccessKey;
  const secretKey = config.ai.volcanoTtsSecretKey;
  const cluster = 'volcano_tts';
  const token = buildToken(appId, secretKey, cluster);
  const url = `wss://openspeech.bytedance.com/api/v1/tts/ws_binary?app_id=${appId}&token=${encodeURIComponent(token)}`;

  const ws = new WebSocket(url);
  const chunks: Buffer[] = [];
  let resolved = false;
  let rejectReason: Error | null = null;

  const result = await new Promise<Buffer>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        reject(new Error('火山 TTS WebSocket 超时'));
      }
    }, 60000);

    ws.onopen = () => {
      const header = Buffer.from([0x11, 0x10, 0x01, 0x00]); // version=1, header=1, type=audio_only, flags=0
      const payload = Buffer.from(
        JSON.stringify({
          app: { appid: appId, token, cluster },
          user: { uid: 'shopai-user' },
          audio: {
            voice_type: opts.voiceType ?? DEFAULT_VOICE,
            encoding: 'pcm',
            rate: SAMPLE_RATE,
            speed_ratio: opts.speedRatio ?? 1.0,
          },
          request: { reqid: crypto.randomUUID(), text, operation: 'submit' },
        }),
        'utf-8'
      );
      ws.send(Buffer.concat([header, payload]));

      const flush = Buffer.from([0x11, 0x10, 0x01, 0x02]); // flags=flush
      const flushPayload = Buffer.from(
        JSON.stringify({ request: { reqid: crypto.randomUUID(), operation: 'flush' } }),
        'utf-8'
      );
      ws.send(Buffer.concat([flush, flushPayload]));
    };

    ws.onmessage = (event: MessageEvent) => {
      const data = Buffer.from(event.data as ArrayBuffer);
      const flags = data[3];
      const payloadJson = data.subarray(4).toString('utf-8');
      try {
        const msg = JSON.parse(payloadJson);
        if (msg.code !== 1000 && msg.code !== 0) {
          throw new Error(`火山 TTS 错误 code=${msg.code} msg=${msg.message}`);
        }
        if (msg.data) chunks.push(Buffer.from(msg.data, 'base64'));
        if (flags & 0x02 || msg.is_last) {
          if (!resolved) {
            resolved = true;
            clearTimeout(timer);
            resolve(pcmToWav(Buffer.concat(chunks)));
          }
        }
      } catch (e) {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          reject(e as Error);
        }
      }
    };

    ws.onerror = (e: Event) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        const msg = (e as unknown as { message?: string }).message ?? 'unknown';
        reject(new Error(`火山 TTS WebSocket 错误: ${msg}`));
      }
    };
  });

  ws.close();
  if (rejectReason) throw rejectReason;
  return result;
}

/**
 * 合成配音 WAV。
 * 无 key / 调用失败时回退正弦音占位，保证链路不中断。
 */
export async function synthToWav(text: string, opts: SynthOptions = {}): Promise<SynthResult> {
  const durationSec = opts.durationSec ?? estimateDuration(text);

  const hasKey = Boolean(config.ai.volcanoTtsAccessKey && config.ai.volcanoTtsSecretKey);
  if (!hasKey) {
    logger.info({ durationSec }, '未配置火山 TTS Key，使用占位配音（正弦音 WAV）');
    return { buffer: makeToneWav(durationSec), mocked: true, durationSec };
  }

  try {
    logger.info({ len: text.length }, '调用火山 TTS 合成配音');
    const wav = await synthViaWebSocket(text, opts);
    return { buffer: wav, mocked: false, durationSec };
  } catch (e) {
    logger.error({ err: (e as Error).message }, '火山 TTS 失败，回退占位配音');
    return { buffer: makeToneWav(durationSec), mocked: true, durationSec };
  }
}
