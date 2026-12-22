import { type InstagramEnv, kuruluMu, listeyiAl } from '../_lib/instagram';
import { json } from '../_lib/ortak';

// Panelin Instagram bölümü: sitede görünen videolar ve bağlantının durumu. Anahtar asla dönmez.
async function durum(env: InstagramEnv, zorla: boolean) {
  const { liste, hata } = await listeyiAl(env, zorla);
  return json({
    baglanti: !kuruluMu(env) ? 'kurulmadi' : (hata ?? 'calisiyor'),
    zaman: liste?.zaman ?? null,
    videolar: (liste?.videolar ?? []).map(({ id, baslik, tarih, link, video }) => ({
      id, baslik, tarih, link, kapak: `/instagram/kapak/${id}`, oynar: Boolean(video),
    })),
  });
}

// GET /api/instagram -> liste bir saatten eskiyse yenilenir
export const onRequestGet: PagesFunction<InstagramEnv> = async ({ env }) => durum(env, false);
// POST /api/instagram -> hemen yenile
export const onRequestPost: PagesFunction<InstagramEnv> = async ({ env }) => durum(env, true);
