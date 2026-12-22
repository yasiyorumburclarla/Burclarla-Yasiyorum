import { dogumOku } from '../../src/uye/ortak';
import { hata, json } from '../_lib/ortak';
import { belgeleriAl, cerez, COK_DENEME, cokDeneme, govde, kayitYaz, sifreDogru, type UyeIslev } from '../_lib/uyelik';

// Üyenin sistemdeki tüm verisi (KVKK başvurusu gerektirmeden indirilebilir)
export const onRequestGet: UyeIslev = async ({ env, data }) => {
  const { tuz, sifre, ...uye } = data.uye!;
  const b = await env.DB.prepare('SELECT durum, alanlar, mesaj, gonderme, guncelleme FROM basvurular WHERE uye_id = ?').bind(uye.id).first<any>();
  const profil = await env.DB.prepare('SELECT * FROM profiller WHERE uye_id = ?').bind(uye.id).first();
  return json({ uye, basvuru: b && { ...b, alanlar: JSON.parse(b.alanlar) }, profil, belgeler: await belgeleriAl(env, uye.id) }, 200, { 'content-disposition': 'attachment; filename="burclarla-yasiyorum-verilerim.json"' });
};

export const onRequestPut: UyeIslev = async ({ request, env, data }) => {
  const g = await govde(request);
  const ad = String(g.ad ?? '').trim().slice(0, 60);
  if (!ad) return hata('Adını yaz');
  // Astrolog doğum bilgisi girmeyebilir; danışan için hepsi zorunludur.
  const bos = data.uye!.rol === 'astrolog' && !g.dogumTarihi && !g.dogumSaati && !g.dogumYeri;
  const dogum = bos ? null : dogumOku(g);
  if (typeof dogum === 'string') return hata(dogum);
  await env.DB.prepare('UPDATE uyeler SET ad = ?, dogum_tarihi = ?, dogum_saati = ?, dogum_yeri = ? WHERE id = ?').bind(ad, dogum?.tarih ?? null, dogum?.saat ?? null, dogum?.yer ?? null, data.uye!.id).run();
  return json({ tamam: true });
};

// Hesabı, başvuruyu, profili ve belgeleri kalıcı olarak siler.
export const onRequestDelete: UyeIslev = async ({ request, env, data }) => {
  const id = data.uye!.id;
  if (await cokDeneme(env, `sifre:${id}`, 8, 900)) return COK_DENEME();
  if (!(await sifreDogru(data.uye, (await govde(request)).anahtar))) return hata('Şifren hatalı', 403);
  await Promise.all((await belgeleriAl(env, id)).map((b) => env.BELGELER.delete(b.id)));
  await env.DB.batch([
    ...['belgeler', 'profiller', 'basvurular', 'oturumlar', 'jetonlar'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE uye_id = ?`).bind(id)),
    env.DB.prepare('DELETE FROM uyeler WHERE id = ?').bind(id),
    kayitYaz(env, 'üye', 'Hesap silindi', id),
  ]);
  return json({ tamam: true }, 200, { 'set-cookie': cerez('', 0) });
};
