import { installerDirectory, installerName } from '../server/installer.mjs';
import { copyFile, rename } from 'node:fs/promises';
import { join } from 'node:path';

const output = join(installerDirectory, 'build');

export default {
  appId: 'com.retailpos.register',
  productName: 'Retail POS',
  directories: { output },
  electronDist: 'node_modules/electron/dist',
  files: [
    'dist/**/*',
    'electron/main.mjs',
    'electron/preload.cjs',
    'server/*.mjs',
    'src/**/*.ts',
    'src/data/default-*.json',
    '!node_modules/**/*',
    { from: 'node_modules/node-forge', to: 'node_modules/node-forge', filter: ['lib/**/*', 'package.json', 'LICENSE'] },
  ],
  win: { target: 'nsis', artifactName: installerName },
  nsis: { oneClick: false, perMachine: false, runAfterFinish: false },
  async afterAllArtifactBuild() {
    // Keep the previous download available until the new installer is complete.
    const release = join(installerDirectory, installerName);
    await copyFile(join(output, installerName), release + '.tmp');
    await rename(release + '.tmp', release);
  },
};
