import { json } from '../_lib/ortak';
import { bagliMi, belgeleriAl, belgeSil, type UyeEnv } from '../_lib/uyelik';

const SAKLAMA_MS = 180 * 86400_000; // Reddedilen ve yarım bırakılan başvuruların belgeleri 6 ay sonra silinir.

// GET /api/basvurular -> gönderilmiş başvurular ve yayındaki profiller (taslaklar yöneticiye görünmez)
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, waitUntil }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [], profiller: [], uyeSayisi: 0 });
  const [b, p, u] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT id, uye_id, durum, alanlar, degisiklik, gonderme, guncelleme FROM basvurular WHERE durum <> 'taslak' ORDER BY guncelleme DESC LIMIT 200`),
    env.DB.prepare('SELECT p.uye_id, p.slug, p.ad, p.alan, p.foto, p.goster, b.id AS basvuru, b.durum FROM profiller p JOIN basvurular b ON b.uye_id = p.uye_id ORDER BY p.olusturma DESC'),
    env.DB.prepare('SELECT COUNT(*) AS n FROM uyeler'),
  ]);
  waitUntil((async () => {
    const eski = await env.DB.prepare(`SELECT uye_id FROM basvurular WHERE durum IN ('reddedildi', 'taslak') AND guncelleme < ? AND EXISTS (SELECT 1 FROM belgeler WHERE belgeler.uye_id = basvurular.uye_id) LIMIT 3`).bind(Date.now() - SAKLAMA_MS).all<{ uye_id: string }>();
    for (const e of eski.results) for (const d of await belgeleriAl(env, e.uye_id)) await belgeSil(env, d);
  })());
  return json({
    bagli: true, uyeSayisi: u.results[0].n, profiller: p.results,
    liste: b.results.map(({ alanlar, uye_id, ...x }) => { const a = JSON.parse(alanlar); return { ...x, adSoyad: a.adSoyad, kategori: a.kategori }; }),
  });
};
