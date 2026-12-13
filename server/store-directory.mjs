import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const local = new URL('../.env.local', import.meta.url);
const env = process.env;
const preference = existsSync(local) ? parseEnv(readFileSync(local, 'utf8')).POS_TEST_STORE : undefined;
export const testStore = !env.POS_DATA_DIR && (env.POS_TEST_STORE ?? preference) === '1';
export const dataDir = env.POS_DATA_DIR || (testStore
  ? join(env.LOCALAPPDATA || homedir(), 'Retail-POS-Account-Preview')
  : join(homedir(), '.retail-pos'));
