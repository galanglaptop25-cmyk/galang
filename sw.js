// GALTECH SCADA - Service Worker (mode offline)
// Cara kerja: setelah dasbor dibuka sekali dengan internet, halaman dan semua library CDN-nya (Tailwind, Chart.js,
// MQTT.js, font) tersimpan di perangkat sehingga dasbor tetap tampil saat internet mati.
const CACHE = 'galtech-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('open-meteo.com')) return; // data cuaca/pencarian harus selalu segar

  // Halaman: ambil versi terbaru dari jaringan, jatuh ke salinan tersimpan bila offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Aset (lokal & CDN): pakai salinan tersimpan, perbarui di belakang layar
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req)
        .then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; })
        .catch(() => hit);
      return hit || net;
    })
  );
});
