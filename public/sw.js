// Telefon uygulamasının arka plan betiği: bağlantı yokken okuma ve bildirimler.
// Yalnızca aşağıda sayılan herkese açık sayfalar saklanır. Üyelik, ödeme, randevu, görüşme ve yönetim adresleri hiç saklanmaz.
const SURUM = 'by-1'; // Saklanan her şeyi sıfırlamak için artır.
const TEMEL = `${SURUM}-temel`, SAYFA = `${SURUM}-sayfa`, DOSYA = `${SURUM}-dosya`;
const CEVRIMDISI = '/cevrimdisi/';
const HAZIR = [CEVRIMDISI, '/burcum/', '/favicon.svg', '/manifest.webmanifest', '/uygulama/simge-192.png'];
const ACIK_SAYFA = /^\/($|(haftalik|burclar|burc-uyumu|blog|hizmetler|burcum|hakkimizda|sss|uygulama)(\/|$))/;
const DOKUNMA = /^\/(api|uye|vitrin|instagram|bildirim|admin)(\/|$)/;

self.addEventListener('install', (e) => {
  // Hazır sayfaların stil ve betik dosyaları da alınır, yoksa ilk çevrimdışı açılışta sayfa çıplak görünür.
  e.waitUntil((async () => {
    const temel = await caches.open(TEMEL), dosya = await caches.open(DOSYA);
    await temel.addAll(HAZIR.map((y) => new Request(y, { cache: 'reload' })));
    const metin = (await Promise.all([CEVRIMDISI, '/burcum/'].map(async (y) => (await temel.match(y)).text()))).join('');
    await Promise.all([...new Set(metin.match(/\/_astro\/[^"'\s)]+/g) || [])].map((y) => dosya.add(y).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const ad of await caches.keys()) if (ad.startsWith('by-') && !ad.startsWith(`${SURUM}-`)) await caches.delete(ad);
    await self.clients.claim();
  })());
});

const buda = async (ad, enCok) => {
  const c = await caches.open(ad), l = await c.keys();
  await Promise.all(l.slice(0, Math.max(0, l.length - enCok)).map((k) => c.delete(k)));
};
const sakla = async (ad, istek, yanit, enCok) => {
  const c = await caches.open(ad);
  await c.delete(istek); // yeniden eklenince listenin sonuna geçer, en eski kullanılan silinir
  await c.put(istek, yanit);
  await buda(ad, enCok);
};

self.addEventListener('fetch', (e) => {
  const { request: istek } = e, url = new URL(istek.url);
  if (istek.method !== 'GET' || url.origin !== location.origin || DOKUNMA.test(url.pathname)) return;
  if (istek.mode === 'navigate') return e.respondWith(sayfa(e, istek, url));
  if (url.pathname.startsWith('/_astro/')) e.respondWith(dosya(e, istek));
  else if (HAZIR.includes(url.pathname)) e.respondWith(fetch(istek).catch(async () => (await caches.match(istek)) || Response.error()));
});
async function sayfa(e, istek, url) {
  const acik = ACIK_SAYFA.test(url.pathname), anahtar = url.origin + url.pathname;
  try {
    const yanit = await fetch(istek);
    if (acik && yanit.ok && !yanit.redirected) e.waitUntil(sakla(SAYFA, anahtar, yanit.clone(), 40));
    return yanit;
  } catch {
    return (acik && ((await caches.match(anahtar, { cacheName: SAYFA })) || (await caches.match(anahtar, { cacheName: TEMEL })))) || (await caches.match(CEVRIMDISI)) || Response.error();
  }
}
async function dosya(e, istek) {
  const eski = await caches.match(istek);
  if (eski) return eski;
  const yanit = await fetch(istek);
  if (yanit.ok) e.waitUntil(sakla(DOSYA, istek, yanit.clone(), 80));
  return yanit;
}

// ---------- bildirimler ----------
self.addEventListener('push', (e) => {
  let v = {};
  try { v = e.data.json(); } catch { /* iPhone her itmede bildirim ister, genel metin gösterilir */ }
  e.waitUntil(self.registration.showNotification(v.baslik || 'Burçlarla Yaşıyorum', {
    body: v.metin || 'Yeni bir bildirimin var.', lang: 'tr', icon: '/uygulama/simge-192.png', badge: '/uygulama/rozet.png',
    tag: v.etiket || undefined, renotify: Boolean(v.etiket), data: { adres: v.adres || '/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const hedef = new URL(e.notification.data?.adres || '/', location.origin);
  if (hedef.origin !== location.origin) return;
  e.waitUntil((async () => {
    const acik = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => c.url === hedef.href);
    return acik ? acik.focus() : self.clients.openWindow(hedef.href);
  })());
});
