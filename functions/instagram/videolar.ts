import { type InstagramEnv, videolariAl } from '../_lib/instagram';

// GET /instagram/videolar -> [{ id, baslik, tarih, link, kapak, video? }]
export const onRequestGet: PagesFunction<InstagramEnv> = async ({ env }) => {
  const videolar = await videolariAl(env);
  return Response.json(
    videolar.map((v) => ({ ...v, kapak: v.kapak.startsWith('/') ? v.kapak : `/instagram/kapak/${v.id}` })),
    { headers: { 'cache-control': videolar.length ? 'public, max-age=300' : 'no-store' } },
  );
};
