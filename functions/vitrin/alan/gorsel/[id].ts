import type { UyeEnv } from '../../../_lib/uyelik';

// Reklam görseli. Kimlik değişmez, görsel değişince yeni kimlik alır.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, params }) => {
  const g = env.BELGELER ? await env.BELGELER.getWithMetadata<{ mime: string }>(`mecra:${params.id}`, { type: 'stream', cacheTtl: 3600 }) : null;
  if (!g?.value || !g.metadata) return new Response('Bulunamadı', { status: 404 });
  return new Response(g.value, { headers: { 'content-type': g.metadata.mime, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'public, max-age=86400' } });
};
