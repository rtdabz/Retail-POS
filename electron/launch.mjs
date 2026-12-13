import { spawn } from 'node:child_process';
import electron from 'electron';

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const args = process.argv.slice(2);
const testStore = args.includes('--test-store');
if (testStore) {
  delete env.POS_DATA_DIR;
  env.PORT = '0';
  env.POS_TEST_STORE = '1';
}

const child = spawn(electron, ['.', ...args.filter(arg => arg !== '--test-store')], { env, stdio: 'inherit' });
child.once('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.once('exit', (code) => {
  process.exitCode = code ?? 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => child.kill());
}
