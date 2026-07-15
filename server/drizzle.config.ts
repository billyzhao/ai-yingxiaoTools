import type { Config } from 'drizzle-kit';
import { config } from './src/config/index.js';

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: config.db.url,
  },
  verbose: true,
  strict: true,
} satisfies Config;
