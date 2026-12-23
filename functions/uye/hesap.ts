import { dogumOku } from '../../src/uye/ortak';
import { hesapSil } from '../_lib/hesap';
import { hata, json } from '../_lib/ortak';
import { belgeleriAl, cerez, COK_DENEME, cokDeneme, govde, sifreDogru, type UyeIslev } from '../_lib/uyelik';

// Üyenin sistemdeki tüm verisi (KVKK başvurusu gerektirmeden indirilebilir)
export const onRequestGet: UyeIslev = async ({ env, data }) => {
  const { tuz, sifre, ...uye } = data.uye!;
  const b = await env.DB.prepare('SELECT durum, alanlar, mesaj, gonderme, guncelleme FROM basvurular WHERE uye_id = ?').bind(uye.id).first<any>();
  const profil = await env.DB.prepare('SELECT * FROM profiller WHERE uye_id = ?').bind(uye.id).first();
  const randevular = await env.DB.prepare(`SELECT CASE WHEN astrolog_id = ?1 THEN 'astrolog' ELSE 'danışan' END AS rol, tur, sure, baslangic, durum, tutar, iade, deneme, olusturma,
    CASE WHEN danisan_id = ?1 THEN konu ELSE '' END AS konu, CASE WHEN (sorun_kim = 'astrolog') = (astrolog_id = ?1) THEN sorun ELSE '' END AS sorun FROM randevular WHERE danisan_id = ?1 OR astrolog_id = ?1 ORDER BY baslangic`).bind(uye.id).all();
  const mesajlar = await env.DB.prepare(`SELECT m.randevu_id, m.metin, m.zaman FROM mesajlar m JOIN randevular r ON r.id = m.randevu_id WHERE (r.danisan_id = ?1 AND m.kim = 'danisan') OR (r.astrolog_id = ?1 AND m.kim = 'astrolog') ORDER BY m.id`).bind(uye.id).all();
  const yorumlar = await env.DB.prepare('SELECT puan, metin, zaman FROM yorumlar WHERE danisan_id = ?').bind(uye.id).all();
  const havaleler = await env.DB.prepare('SELECT kod, tur, tutar, durum, bildirim, onay, iade_gonderilen, deneme, olusturma FROM havaleler WHERE uye_id = ?').bind(uye.id).all();
  const iban = await env.DB.prepare('SELECT iban, ad FROM ibanlar WHERE uye_id = ?').bind(uye.id).first();
  const bildirimler = await env.DB.prepare('SELECT randevu, mesaj, haftalik, tanitim, burc, olusturma FROM aboneler WHERE uye_id = ?').bind(uye.id).all();
  const siteTalebi = await env.DB.prepare('SELECT telefon, alan_adi, mesaj, fiyat, durum, olusturma FROM site_talepleri WHERE uye_id = ?').bind(uye.id).first();
  const reklamlar = await env.DB.prepare('SELECT site, baglantilar, durum, tutar, iade, gun, baslangic, bitis, mesaj, olusturma FROM reklamlar WHERE uye_id = ?').bind(uye.id).all();
  return json({ uye, basvuru: b && { ...b, alanlar: JSON.parse(b.alanlar) }, profil, belgeler: await belgeleriAl(env, uye.id), randevular: randevular.results, mesajlarim: mesajlar.results, reklamlar: reklamlar.results, degerlendirmelerim: yorumlar.results, havaleler: havaleler.results, iban, siteTalebi, bildirimIzinleri: bildirimler.results }, 200, { 'content-disposition': 'attachment; filename="burclarla-yasiyorum-verilerim.json"' });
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
  const engel = await hesapSil(env, id, 'üye');
  if (engel) return hata(engel, 409);
  return json({ tamam: true }, 200, { 'set-cookie': cerez('', 0) });
};
