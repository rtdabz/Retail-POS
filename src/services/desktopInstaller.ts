import { authService } from './authService';

export async function downloadInstaller() {
  const session = authService.getSession();
  if (session?.role !== 'Owner') throw new Error('Sign in as the Owner to download the installer.');

  const response = await fetch('/api/pos', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'downloadInstaller', binding: session.binding }),
  });
  if (!response.ok) {
    if (response.status === 401 && session.binding === authService.getSession()?.binding) {
      await authService.refresh();
    }
    throw new Error((await response.json()).error);
  }
  if (response.headers.get('content-type') !== 'application/octet-stream') {
    throw new Error('Installer unavailable. Refresh the register and try again.');
  }
  const file = await response.blob();
  if (session.binding !== authService.getSession()?.binding) {
    throw new Error('Operator changed. Sign in again.');
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'Retail-POS-Setup-x64.exe';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
