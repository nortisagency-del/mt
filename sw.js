const V = '2146b0ed21ae', APP = 'treinos-app-' + V, CASCA = 'treinos-casca-' + V;
const FORA = ['./', 'd.bin', 'manifest.webmanifest', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'];

const banco = () => new Promise((ok, no) => { const r = indexedDB.open('treinos-chave', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const lerChave = async () => { const b = await banco(); return new Promise((ok, no) => { const r = b.transaction('c').objectStore('c').get('k'); r.onsuccess = () => { b.close(); ok(r.result); }; r.onerror = () => no(r.error); }); };
const guardarChave = async (k) => { const b = await banco(); return new Promise((ok, no) => { const t = b.transaction('c', 'readwrite'); t.objectStore('c').put(k, 'k'); t.oncomplete = () => { b.close(); ok(); }; t.onerror = () => no(t.error); }); };
async function abrir(dados, chave) {
  const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dados.slice(16, 28) }, chave, dados.slice(28));
  const n = new DataView(claro).getUint32(0, true), lista = JSON.parse(new TextDecoder().decode(new Uint8Array(claro, 4, n)));
  let p = 4 + n; return lista.map((a) => { const b = claro.slice(p, p + a.s); p += a.s; return { n: a.n, t: a.t, b }; });
}
async function instalar(arquivos, nome) {
  const c = await caches.open(nome), base = new URL('./', location.href);
  // A página principal entra por último: só abre o app se todo o resto já estiver guardado.
  for (const a of [...arquivos.filter((x) => x.n !== 'index.html'), arquivos.find((x) => x.n === 'index.html')]) await c.put(new URL('app/' + a.n, base), new Response(a.b, { headers: { 'Content-Type': a.t } }));
}
self.addEventListener('install', (ev) => ev.waitUntil((async () => {
  const c = await caches.open(CASCA); await c.addAll(FORA.map((a) => new Request(a, { cache: 'reload' })));
  try { const k = await lerChave(); if (k) await instalar(await abrir(await (await c.match('d.bin')).arrayBuffer(), k), APP); } catch (e) { /* senha nova: a tela pede */ }
  await self.skipWaiting();
})()));
self.addEventListener('activate', (ev) => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('treinos-') && k !== APP && k !== CASCA) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (ev) => { if (ev.data === 'versao' && ev.ports[0]) ev.ports[0].postMessage(APP); });
self.addEventListener('fetch', (ev) => {
  const u = new URL(ev.request.url), base = new URL('./', self.location.href);
  if (ev.request.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  ev.respondWith((async () => {
    const nome = u.pathname.slice(base.pathname.length) || 'index.html', app = await caches.open(APP), casca = await caches.open(CASCA);
    const pag = ev.request.mode === 'navigate';
    return (await app.match(new URL('app/' + (pag ? 'index.html' : nome), base))) || (await casca.match(pag ? './' : ev.request, { ignoreSearch: true })) || fetch(ev.request);
  })());
});
