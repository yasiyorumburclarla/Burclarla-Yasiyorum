import { json } from '../_lib/ortak';
import { sade, sadeSql } from '../_lib/rapor';
import { bagliMi, type UyeEnv } from '../_lib/uyelik';

// GET /api/ara?q= Üye adı, e-posta veya havale sipariş kodu
export const onRequestGet: PagesFunction<UyeEnv> = async ({ request, env }) => {
  const q = sade(new URL(request.url).searchParams.get('q'));
  if (!bagliMi(env) || q.length < 2) return json({ uyeler: [], siparisler: [] });
  const [u, h] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT u.id, u.ad, u.email, u.rol, p.ad AS vitrin, b.id AS basvuru FROM uyeler u LEFT JOIN profiller p ON p.uye_id = u.id LEFT JOIN basvurular b ON b.uye_id = u.id AND b.durum <> 'taslak'
      WHERE INSTR(${sadeSql('u.ad')}, ?1) OR INSTR(LOWER(u.email), ?1) OR INSTR(${sadeSql(`COALESCE(p.ad, '')`)}, ?1) ORDER BY u.olusturma DESC LIMIT 8`).bind(q),
    env.DB.prepare('SELECT id, kod, ad, tutar FROM havaleler WHERE INSTR(LOWER(kod), ?) ORDER BY olusturma DESC LIMIT 5').bind(q),
  ]);
  return json({ uyeler: u.results, siparisler: h.results });
};
