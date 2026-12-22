import { type InstagramEnv, videolariAl } from '../../_lib/instagram';

// GET /instagram/kapak/<video id>
// Instagram'ın kapak adresleri geçici olduğundan resim kendi adresimizden, önbelleğe alınarak verilir.
export const onRequestGet: PagesFunction<InstagramEnv, 'id'> = async ({ request, env, params, waitUntil }) => {
  const onbellekAnahtari = new URL(new URL(request.url).pathname, request.url).href;
  const eldeki = await caches.default.match(onbellekAnahtari);
  if (eldeki) return eldeki;

  const video = (await videolariAl(env)).find((v) => v.id === params.id);
  if (!video) return new Response('Bulunamadı', { status: 404 });
  const r = await fetch(video.kapak).catch(() => null);
  const tur = r?.headers.get('content-type') ?? '';
  if (!r?.ok || !tur.startsWith('image/')) return new Response('Kapak alınamadı', { status: 502 });

  const yanit = new Response(r.body, {
    headers: { 'content-type': tur, 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' },
  });
  waitUntil(caches.default.put(onbellekAnahtari, yanit.clone()));
  return yanit;
};
