import { homedir } from 'node:os';
import { join } from 'node:path';

// Keep executables outside both Vite's project root and the public web build.
export const installerDirectory = join(homedir(), '.retail-pos-installers');
export const installerName = 'Retail-POS-Setup-x64.exe';
