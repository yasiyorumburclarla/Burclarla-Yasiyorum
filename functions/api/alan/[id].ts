import { cakisan, gorselSil, gorselYaz, mecraOku, type MecraSatiri } from '../../_lib/mecra';
import { hata, json } from '../../_lib/ortak';
import { bagliMi, kayitYaz, type UyeEnv } from '../../_lib/uyelik';

type Islev = PagesFunction<UyeEnv, 'id', { kullanici?: string }>;
const bul = (env: UyeEnv, id: unknown) => env.DB.prepare('SELECT * FROM mecralar WHERE id = ?').bind(String(id)).first<MecraSatiri>();

export const onRequestPut: Islev = async ({ request, env, params, data }) => {
  if (!bagliMi(env)) return hata('Veritabanı bağlı değil', 503);
  const eski = await bul(env, params.id);
  if (!eski) return hata('Reklam bulunamadı', 404);
  const m = await mecraOku(request);
  if (typeof m === 'string') return hata(m);
  const c = await cakisan(env, m, eski.id);
  if (c) return hata(`Bu yer o günlerde dolu: ${c.marka}. Tarihi değiştir ya da taslak kaydet.`, 409);
  const gorsel = m.dosya ? await gorselYaz(env, m.dosya) : eski.gorsel;
  await env.DB.batch([
    env.DB.prepare('UPDATE mecralar SET marka = ?, yazi = ?, adres = ?, yer = ?, burc = ?, gorsel = ?, baslangic = ?, bitis = ?, ucret = ?, taslak = ? WHERE id = ?')
      .bind(m.marka, m.yazi, m.adres, m.yer, m.burc, gorsel, m.baslangic, m.bitis, m.ucret, m.taslak, eski.id),
    kayitYaz(env, String(data.kullanici || 'yönetici'), `Reklam alanı değişti: ${m.marka}`, eski.id),
  ]);
  if (m.dosya) await gorselSil(env, eski.gorsel);
  return json({ id: eski.id });
};
export const onRequestDelete: Islev = async ({ env, params, data }) => {
  if (!bagliMi(env)) return hata('Veritabanı bağlı değil', 503);
  const m = await bul(env, params.id);
  if (!m) return hata('Reklam bulunamadı', 404);
  await env.DB.batch([env.DB.prepare('DELETE FROM mecralar WHERE id = ?').bind(m.id), kayitYaz(env, String(data.kullanici || 'yönetici'), `Reklam alanı silindi: ${m.marka}`, m.id)]);
  await gorselSil(env, m.gorsel);
  return json({ tamam: true });
};
