import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { createServer } from 'vite';

async function renderServer(t) {
  const server = await createServer({
    configFile: false, appType: 'custom', esbuild: { jsx: 'automatic' },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  return server;
}

test('cashier stock lookup shows stock, pack equivalents and both prices without edit actions', async t => {
  const server = await renderServer(t);
  const { default: Inventory } = await server.ssrLoadModule('/src/modules/InventoryModule.tsx');
  const { authService } = await server.ssrLoadModule('/src/services/workspace.ts');
  const { POS_SEED_STATE } = await server.ssrLoadModule('/src/data/posSeedData.ts');
  const rice = { ...POS_SEED_STATE.products[0], sku: 'RIC-JAS-001', stockKg: 2500,
    sackWeightKg: 25, packSize: '25 kg sack', retailPrice: 53, wholesalePrice: 1325 };
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    session: { role: 'Cashier' },
    state: { ...POS_SEED_STATE, products: [rice, { ...rice, id: 'hidden', active: false, name: 'Hidden item' }] },
  }));
  await authService.refresh();
  const stream = await renderToReadableStream(createElement(Inventory));
  const html = await new Response(stream).text();
  assert.match(html, /<table aria-label="Stock lookup results"/);
  assert.match(html, /<th scope="row"[^>]*>.*Jasmine Fragrant Rice/);
  assert.match(html, />Available stock<.*>Retail<.*>Wholesale</);
  assert.match(html, /2,500 kg/);
  assert.match(html, /100 sacks/);
  assert.match(html, /₱53\.00/);
  assert.match(html, /₱1,325\.00/);
  assert.match(html, /Price check/);
  assert.doesNotMatch(html, />Adjust<|Adjust Stock|Hidden item|Stock vs Reorder/);
});

test('only the web client offers the landing page and a return link', async t => {
  const server = await renderServer(t);
  const { App } = await server.ssrLoadModule('/src/App.tsx');
  t.after(() => { delete globalThis.window; });
  async function render(hash, desktop = false) {
    globalThis.window = { location: { hash, pathname: '/' } };
    if (desktop) window.retailPosDesktop = true;
    const stream = await renderToReadableStream(createElement(App));
    await stream.allReady;
    return new Response(stream).text();
  }
  for (const hash of ['', '#/', '#/login', '#/unknown', '#/app']) {
    const html = await render(hash, true);
    assert.match(html, /id="login-email"/);
    assert.doesNotMatch(html, /Back to overview|id="top"/);
  }
  assert.match(await render(''), /id="top"/);
  assert.match(await render('#/login'), /Back to overview/);
});
