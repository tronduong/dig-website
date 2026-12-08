import { config } from 'dotenv';
import fs from 'fs';
import path from 'path';

let loaded = false;

export function loadServerEnv(): void {
  if (loaded) return;
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    config({ path: envPath });
  }
  loaded = true;
}
