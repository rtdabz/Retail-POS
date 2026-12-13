import type { Connect } from 'vite';
export function createApi(directory?: string): {middleware: Connect.NextHandleFunction; close(): void};
