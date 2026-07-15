import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// 从 server/src/config 上溯三级到项目根目录加载 .env
dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });
const serverRoot = path.resolve(__dirname, '..', '..');

function str(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

function int(name: string, fallback: number): number {
  const v = process.env[name];
  if (v == null || v.trim() === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function bool(name: string, fallback: boolean): boolean {
  const v = process.env[name];
  if (v == null) return fallback;
  return v === 'true' || v === '1';
}

function resolveDir(value: string): string {
  return path.isAbsolute(value) ? value : path.resolve(serverRoot, value);
}

export const config = {
  env: str('NODE_ENV', 'development'),
  port: int('PORT', 3000),
  clientPort: int('CLIENT_PORT', 5173),

  db: {
    host: str('DB_HOST', 'localhost'),
    port: int('DB_PORT', 5432),
    user: str('DB_USER', 'shopai'),
    password: str('DB_PASSWORD', 'shopai123'),
    name: str('DB_NAME', 'shopai'),
    url: str(
      'DATABASE_URL',
      `postgres://${str('DB_USER', 'shopai')}:${str('DB_PASSWORD', 'shopai123')}@${str('DB_HOST', 'localhost')}:${int('DB_PORT', 5432)}/${str('DB_NAME', 'shopai')}`
    ),
  },

  redis: {
    host: str('REDIS_HOST', 'localhost'),
    port: int('REDIS_PORT', 6379),
    password: str('REDIS_PASSWORD', ''),
  },

  storage: {
    uploadDir: resolveDir(str('UPLOAD_DIR', 'uploads')),
    outputDir: resolveDir(str('OUTPUT_DIR', 'outputs')),
    assetBaseUrl: str('ASSET_BASE_URL', 'http://localhost:3000/materials'),
  },

  ai: {
    openaiApiKey: str('OPENAI_API_KEY', ''),
    openaiBaseUrl: str('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
    gptImageModel: str('GPT_IMAGE_MODEL', 'gpt-image-1'),
    seedanceApiKey: str('SEEDANCE_API_KEY', ''),
    seedanceBaseUrl: str('SEEDANCE_BASE_URL', ''),
    volcanoTtsAccessKey: str('VOLCANO_TTS_ACCESS_KEY', ''),
    volcanoTtsSecretKey: str('VOLCANO_TTS_SECRET_KEY', ''),
  },

  sessionSecret: str('SESSION_SECRET', 'change-me-in-production'),
  corsOrigin: str('CORS_ORIGIN', '*'),
  isProd: bool('NODE_ENV', false) && process.env.NODE_ENV === 'production',
};

export type AppConfig = typeof config;
