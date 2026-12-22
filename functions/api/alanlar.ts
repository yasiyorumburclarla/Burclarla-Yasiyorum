import { cakisan, gorselYaz, mecraOku, type MecraSatiri } from '../_lib/mecra';
import { hata, json } from '../_lib/ortak';
import { bagliMi, kayitYaz, simdi, type UyeEnv } from '../_lib/uyelik';

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [] });
  const r = await env.DB.prepare('SELECT * FROM mecralar ORDER BY bitis DESC LIMIT 200').all<MecraSatiri>();
  return json({ bagli: true, simdi: simdi(), liste: r.results });
};
// POST: yeni reklam. Görsel aynı istekte base64 olarak gelir.
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, data }) => {
  if (!bagliMi(env)) return hata('Veritabanı bağlı değil', 503);
  const m = await mecraOku(request);
  if (typeof m === 'string') return hata(m);
  if (!m.dosya) return hata('Görsel seç');
  const c = await cakisan(env, m);
  if (c) return hata(`Bu yer o günlerde dolu: ${c.marka}. Tarihi değiştir ya da taslak kaydet.`, 409);
  const id = crypto.randomUUID(), gorsel = await gorselYaz(env, m.dosya);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO mecralar (id, marka, yazi, adres, yer, burc, gorsel, baslangic, bitis, ucret, taslak, olusturma) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, m.marka, m.yazi, m.adres, m.yer, m.burc, gorsel, m.baslangic, m.bitis, m.ucret, m.taslak, simdi()),
    kayitYaz(env, String(data.kullanici || 'yönetici'), `Reklam alanı eklendi: ${m.marka}`, id),
  ]);
  return json({ id }, 201);
};
